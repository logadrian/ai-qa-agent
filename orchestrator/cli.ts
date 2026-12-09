import { spawn } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline/promises';

import {
  createApproval,
  invalidateApprovals,
  isApprovalValid,
} from './approval-manager.ts';
import { calculateArtifactHash, verifyArtifactHash } from './artifact-hash.ts';
import {
  assertExecutionAllowed,
  buildManifest,
  verifyManifest,
} from './execution-guard.ts';
import type { ExecutionManifest, Suite } from './execution-guard.ts';
import { getNextState } from './state-machine.ts';
import { createWorkflow, loadWorkflow, saveWorkflow } from './state-store.ts';
import type {
  ArtifactReference,
  WorkflowData,
  WorkflowEvent,
} from './types.ts';

export interface Counts {
  passed: number;
  failed: number;
  flaky: number;
  skipped: number;
  didNotRun: number;
  interrupted: number;
}

export interface RunResult {
  outcome: 'PASSED' | 'FAILED' | 'INCOMPLETE' | 'UNAVAILABLE';
  // Null when the reporter output could not be read. Never derived from exitCode.
  counts: Counts | null;
  failedTests: string[];
  exitCode: number | null;
  note: string | null;
}

export interface ProcessOutput {
  exitCode: number | null;
  stdout: string;
}

export interface Dependencies {
  root: string;
  // Resolves to the approver name, or throws when the human does not confirm.
  confirm(summary: string, code: string): Promise<string>;
  execute(args: string[], env: NodeJS.ProcessEnv): Promise<ProcessOutput>;
  log(message: string): void;
}

const usage = `Usage: node orchestrator/cli.ts <command>
  init
  status  <id>
  submit  <id> plan <test-plans/file.md>
  submit  <id> proposal <test-plans/file.md>
  submit  <id> execution <ui|api> [test directory or spec ...]
  submit  <id> report <reports/file.md>
  approve <id>            (human only, interactive terminal)
  reject  <id>
  run     <id>
  rerun   <id>`;

const workflowDirectory = (root: string, id: string) =>
  join(root, 'reports', 'workflows', id);
const stateFile = (root: string, id: string) =>
  join(workflowDirectory(root, id), 'workflow.json');

function isInside(directory: string, path: string): boolean {
  return resolve(path).startsWith(resolve(directory) + sep);
}

function load(root: string, id: string): WorkflowData {
  if (!/^[0-9a-f-]{36}$/.test(id ?? '')) {
    throw new Error('A valid workflow ID is required');
  }
  const workflow = loadWorkflow(stateFile(root, id));
  const { testPlan, implementationProposal, executionManifest, report } =
    workflow.artifacts;
  const plans = join(root, 'test-plans');

  if (
    workflow.workflowId !== id ||
    (testPlan && !isInside(plans, testPlan.path)) ||
    (implementationProposal &&
      !isInside(plans, implementationProposal.path)) ||
    (executionManifest &&
      resolve(executionManifest.path) !==
        resolve(workflowDirectory(root, id), 'manifest.json')) ||
    (report && !isInside(join(root, 'reports'), report.path))
  ) {
    throw new Error('Invalid workflow state: unexpected ID or artifact path');
  }
  return workflow;
}

const save = (root: string, workflow: WorkflowData) =>
  saveWorkflow(stateFile(root, workflow.workflowId), workflow);

function advance(workflow: WorkflowData, event: WorkflowEvent): void {
  workflow.currentState = getNextState(workflow.currentState, event);
}

const isTerminal = (workflow: WorkflowData) =>
  ['COMPLETED', 'BLOCKED', 'FAILED'].includes(workflow.currentState);

// Persists the invalidation of any approval whose artifact no longer matches.
function refreshApprovals(
  root: string,
  workflow: WorkflowData,
  log: Dependencies['log']
): void {
  if (isTerminal(workflow)) {
    return;
  }
  const { approvals, artifacts, workflowId } = workflow;
  const gates = [
    ['TEST_PLAN', approvals.testPlan, artifacts.testPlan],
    ['IMPLEMENTATION', approvals.implementation, artifacts.implementationProposal],
    ['EXECUTION', approvals.execution, artifacts.executionManifest],
  ] as const;

  for (const [type, approval, artifact] of gates) {
    if (!approval) {
      continue;
    }
    let valid =
      !!artifact && isApprovalValid(approval, workflowId, type, artifact);
    if (valid && type === 'EXECUTION') {
      try {
        verifyManifest(root, artifact!.path);
      } catch {
        valid = false;
      }
    }
    if (!valid) {
      invalidateApprovals(workflow, type);
      save(root, workflow);
      log(`${type} approval invalidated: the approved content changed.`);
      return;
    }
  }
}

function reference(
  root: string,
  directory: string,
  file: string | undefined,
  previous: ArtifactReference | null
): ArtifactReference {
  const path = resolve(root, file ?? '');
  if (!file || !isInside(join(root, directory), path) || !existsSync(path)) {
    throw new Error(`An existing file under ${directory}/ is required`);
  }
  return {
    path,
    version: (previous?.version ?? 0) + 1,
    hash: calculateArtifactHash(path),
  };
}

function submit(root: string, workflow: WorkflowData, args: string[]): void {
  const [kind, ...rest] = args;
  const { artifacts } = workflow;

  if (kind === 'plan') {
    const plan = reference(root, 'test-plans', rest[0], artifacts.testPlan);
    if (workflow.currentState === 'INITIALIZED') {
      advance(workflow, 'START_PLANNING');
    } else {
      invalidateApprovals(workflow, 'TEST_PLAN');
    }
    advance(workflow, 'PLAN_READY');
    artifacts.testPlan = plan;
  } else if (kind === 'proposal') {
    const proposal = reference(
      root, 'test-plans', rest[0], artifacts.implementationProposal
    );
    if (!workflow.approvals.testPlan) {
      throw new Error('Valid test plan approval required');
    }
    // Also the return path from AWAITING_EXECUTION_APPROVAL; never after a run.
    if (
      ![
        'IMPLEMENTATION_PROPOSAL',
        'AWAITING_IMPLEMENTATION_APPROVAL',
        'IMPLEMENTING',
        'AWAITING_EXECUTION_APPROVAL',
      ].includes(workflow.currentState)
    ) {
      throw new Error(
        `Cannot submit a proposal in state ${workflow.currentState}`
      );
    }
    invalidateApprovals(workflow, 'IMPLEMENTATION');
    advance(workflow, 'IMPLEMENTATION_PROPOSAL_READY');
    artifacts.implementationProposal = proposal;
  } else if (kind === 'execution') {
    if (
      workflow.currentState !== 'IMPLEMENTING' &&
      workflow.currentState !== 'AWAITING_EXECUTION_APPROVAL'
    ) {
      throw new Error(
        `Cannot submit an execution in state ${workflow.currentState}`
      );
    }
    const manifest = buildManifest(root, rest[0] as Suite, rest.slice(1));
    const path = join(
      workflowDirectory(root, workflow.workflowId), 'manifest.json'
    );
    writeFileSync(path, JSON.stringify(manifest, null, 2));
    if (workflow.currentState === 'IMPLEMENTING') {
      advance(workflow, 'IMPLEMENTATION_COMPLETED');
    }
    invalidateApprovals(workflow, 'EXECUTION');
    artifacts.executionManifest = reference(
      root, 'reports', path, artifacts.executionManifest
    );
  } else if (kind === 'report') {
    const report = reference(root, 'reports', rest[0], artifacts.report);
    advance(workflow, 'ANALYSIS_COMPLETED');
    artifacts.report = report;
  } else {
    throw new Error(usage);
  }
}

function latestRun(root: string, id: string): { number: number; result: string } {
  const directory = workflowDirectory(root, id);
  const number = Math.max(
    0,
    ...readdirSync(directory).map(name =>
      Number(/^run-(\d+)$/.exec(name)?.[1] ?? 0)
    )
  );
  const file = join(directory, `run-${number}`, 'result.json');
  return {
    number,
    result: existsSync(file) ? readFileSync(file, 'utf8') : 'unavailable',
  };
}

async function approve(
  deps: Dependencies,
  workflow: WorkflowData
): Promise<void> {
  const { root } = deps;
  const { artifacts, approvals, workflowId, currentState } = workflow;
  const gates = {
    AWAITING_PLAN_APPROVAL: {
      type: 'TEST_PLAN', slot: 'testPlan',
      artifact: artifacts.testPlan, event: 'PLAN_APPROVED',
    },
    AWAITING_IMPLEMENTATION_APPROVAL: {
      type: 'IMPLEMENTATION', slot: 'implementation',
      artifact: artifacts.implementationProposal,
      event: 'IMPLEMENTATION_APPROVED',
    },
    // The execution transition happens in `run`.
    AWAITING_EXECUTION_APPROVAL: {
      type: 'EXECUTION', slot: 'execution',
      artifact: artifacts.executionManifest, event: null,
    },
    AWAITING_REPORT_REVIEW: {
      type: 'REPORT', slot: null,
      artifact: artifacts.report, event: 'REPORT_APPROVED',
    },
  } as const;
  const gate = gates[currentState as keyof typeof gates];

  if (!gate?.artifact) {
    throw new Error(`Nothing to approve in state ${currentState}`);
  }
  const { type, slot, artifact, event } = gate;
  let summary =
    `Workflow ${workflowId}\nApproving: ${type} (version ${artifact.version})\n` +
    `File: ${relative(root, artifact.path)}\nSHA-256: ${artifact.hash}`;

  if (type === 'EXECUTION') {
    const manifest = verifyManifest(root, artifact.path);
    summary +=
      `\nSuite: ${manifest.suite}\nTargets: ${manifest.targets.join(', ')}` +
      `\nHashed files:\n  ${Object.keys(manifest.files).join('\n  ')}`;
  }
  if (type === 'REPORT') {
    summary += `\nLatest recorded result:\n${latestRun(root, workflowId).result}`;
  }

  const approver = await deps.confirm(summary, artifact.hash.slice(0, 8));

  // Re-checked because the file can change while the human is reading.
  if (!verifyArtifactHash(artifact.path, artifact.hash)) {
    throw new Error('Artifact integrity check failed');
  }
  if (type !== 'REPORT') {
    approvals[slot] = createApproval(workflowId, type, artifact, approver);
  }
  if (event) {
    advance(workflow, event);
  }
}

const escapePattern = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Playwright treats positional arguments as regular expressions.
export function playwrightArguments(
  root: string,
  manifest: ExecutionManifest
): string[] {
  const filters = manifest.targets.map(target => {
    const pattern = resolve(root, target)
      .split(sep)
      .map(escapePattern)
      .join('[\\\\/]');
    return `^${pattern}${target.endsWith('.ts') ? '$' : '[\\\\/]'}`;
  });

  return manifest.suite === 'api'
    ? ['test', '-c', 'playwright.api.config.ts', ...filters]
    : ['test', '-c', 'playwright.config.ts', '--forbid-only', ...filters];
}

export function executionEnvironment(
  source: NodeJS.ProcessEnv
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};

  for (const [name, value] of Object.entries(source)) {
    const key = name.toUpperCase();
    if (['DEBUG', 'PWDEBUG', 'NODE_DEBUG'].includes(key) && value) {
      throw new Error(
        'Unsafe debug logging: unset DEBUG, PWDEBUG and NODE_DEBUG.'
      );
    }
    // CI enables retries in the UI config; the others can override a run.
    const override =
      ['CI', 'NODE_OPTIONS', 'FORCE_COLOR'].includes(key) ||
      (/^(PW_|PWTEST_|PLAYWRIGHT_)/.test(key) &&
        key !== 'PLAYWRIGHT_BROWSERS_PATH');
    if (!override) {
      env[name] = value;
    }
  }
  return { ...env, FORCE_COLOR: '0' };
}

function unavailable(exitCode: number | null, note: string): RunResult {
  return {
    outcome: 'UNAVAILABLE', counts: null, failedTests: [], exitCode, note,
  };
}

function conclude(
  counts: Counts,
  failedTests: string[],
  exitCode: number | null,
  hasRunErrors: boolean
): RunResult {
  if (Object.values(counts).every(count => count === 0)) {
    return unavailable(exitCode, 'No tests were reported');
  }
  const incomplete =
    hasRunErrors ||
    exitCode !== 0 ||
    counts.flaky + counts.skipped + counts.didNotRun + counts.interrupted > 0;

  return {
    outcome: counts.failed ? 'FAILED' : incomplete ? 'INCOMPLETE' : 'PASSED',
    counts,
    failedTests,
    exitCode,
    note: hasRunErrors ? 'The reporter recorded errors outside tests' : null,
  };
}

// For the API suite, whose only permitted reporter is `list`. Only counts and
// test titles are kept; raw output is never stored.
export function parseListOutput({
  stdout,
  exitCode,
}: ProcessOutput): RunResult {
  const lines = stdout.replace(/\x1b\[[0-9;]*[A-Za-z]/g, '').split(/\r?\n/);
  const header = lines
    .map(line => /^Running (\d+) tests? using \d+ workers?/.exec(line))
    .find(Boolean);
  const counts: Counts = {
    passed: 0, failed: 0, flaky: 0, skipped: 0, didNotRun: 0, interrupted: 0,
  };
  const failedTests: string[] = [];
  let section = '';

  for (const line of lines) {
    const summary =
      /^ {2}(\d+) (passed|failed|flaky|skipped|did not run|interrupted)(?: \([\d.]+m?[smh]\))?$/
        .exec(line);
    if (summary) {
      section = summary[2];
      const key = section === 'did not run' ? 'didNotRun' : section;
      counts[key as keyof Counts] = Number(summary[1]);
    } else if (
      /^ {4}\[api\] › /.test(line) &&
      ['failed', 'flaky', 'interrupted'].includes(section)
    ) {
      failedTests.push(line.trim().replace(/[ ─]+$/, ''));
    } else {
      section = '';
    }
  }

  const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
  if (!header || total !== Number(header[1])) {
    return unavailable(
      exitCode, 'The list reporter summary is missing or inconsistent'
    );
  }
  const hasRunErrors = lines.some(line => /not a part of any test/.test(line));
  return conclude(counts, failedTests, exitCode, hasRunErrors);
}

export function parseJsonReport(
  file: string,
  startedAt: number,
  exitCode: number | null
): RunResult {
  try {
    const report = JSON.parse(readFileSync(file, 'utf8'));
    const { stats } = report;

    if (!(Date.parse(stats.startTime) >= startedAt - 1000)) {
      return unavailable(exitCode, 'The JSON report is not from this run');
    }
    const values = [
      stats.expected, stats.unexpected, stats.flaky, stats.skipped,
    ];
    if (!values.every(Number.isInteger)) {
      return unavailable(exitCode, 'The JSON report has no usable statistics');
    }

    const failedTests: string[] = [];
    const visit = (suite: any) => {
      for (const spec of suite.specs ?? []) {
        for (const test of spec.tests ?? []) {
          if (test.status === 'unexpected' || test.status === 'flaky') {
            failedTests.push(
              `[${test.projectName}] ${spec.file}: ${spec.title} (${test.status})`
            );
          }
        }
      }
      (suite.suites ?? []).forEach(visit);
    };
    (report.suites ?? []).forEach(visit);

    const [passed, failed, flaky, skipped] = values;
    return conclude(
      { passed, failed, flaky, skipped, didNotRun: 0, interrupted: 0 },
      failedTests,
      exitCode,
      (report.errors ?? []).length > 0
    );
  } catch {
    return unavailable(exitCode, 'The JSON report is missing or unreadable');
  }
}

async function run(
  deps: Dependencies,
  workflow: WorkflowData
): Promise<RunResult> {
  const { root } = deps;
  assertExecutionAllowed(workflow);
  const manifestPath = workflow.artifacts.executionManifest!.path;
  const manifest = verifyManifest(root, manifestPath);
  const env = executionEnvironment(process.env);
  const id = workflow.workflowId;
  const directory = join(
    workflowDirectory(root, id), `run-${latestRun(root, id).number + 1}`
  );

  mkdirSync(directory);
  advance(workflow, 'EXECUTION_APPROVED');
  save(root, workflow);

  const startedAt = Date.now();
  let result: RunResult;
  try {
    const output = await deps.execute(
      playwrightArguments(root, manifest), env
    );
    if (manifest.suite === 'api') {
      result = parseListOutput(output);
    } else {
      const report = join(root, 'reports', 'test-results.json');
      result = parseJsonReport(report, startedAt, output.exitCode);
      if (result.counts) {
        copyFileSync(report, join(directory, 'playwright-report.json'));
      }
    }
  } catch {
    result = unavailable(null, 'Playwright could not be run or read');
  }

  try {
    verifyManifest(root, manifestPath);
  } catch {
    result.note = 'Project files changed during the run';
    if (result.outcome === 'PASSED') {
      result.outcome = 'INCOMPLETE';
    }
  }

  writeFileSync(
    join(directory, 'result.json'),
    JSON.stringify(
      {
        suite: manifest.suite,
        targets: manifest.targets,
        startedAt: new Date(startedAt).toISOString(),
        approval: workflow.approvals.execution,
        ...result,
      },
      null,
      2
    )
  );

  advance(workflow, result.counts ? 'EXECUTION_COMPLETED' : 'WORKFLOW_ERROR');
  if (!result.counts) {
    workflow.blockingReason = result.note;
  }
  // Each execution approval allows exactly one run.
  workflow.approvals.execution = null;
  return result;
}

export async function runCommand(
  argv: string[],
  deps: Dependencies
): Promise<void> {
  const [command, id, ...rest] = argv;
  const { root, log } = deps;

  if (command === 'init') {
    const workflow = createWorkflow();
    save(root, workflow);
    log(workflow.workflowId);
    return;
  }
  if (
    !['status', 'submit', 'approve', 'reject', 'run', 'rerun'].includes(command)
  ) {
    throw new Error(usage);
  }

  const workflow = load(root, id);
  refreshApprovals(root, workflow, log);

  if (command === 'status') {
    const approved = Object.entries(workflow.approvals)
      .filter(([, approval]) => approval)
      .map(([name]) => name);
    log(
      `State: ${workflow.currentState}\n` +
      `Approvals: ${approved.join(', ') || 'none'}`
    );
    if (workflow.blockingReason) {
      log(`Reason: ${workflow.blockingReason}`);
    }
    const latest = latestRun(root, id);
    if (latest.number) {
      log(`Run ${latest.number}: ${latest.result}`);
    }
    return;
  }

  if (command === 'submit') {
    submit(root, workflow, rest);
  } else if (command === 'approve') {
    await approve(deps, workflow);
  } else if (command === 'reject') {
    const events: Partial<
      Record<WorkflowData['currentState'], WorkflowEvent>
    > = {
      AWAITING_PLAN_APPROVAL: 'PLAN_REJECTED',
      AWAITING_IMPLEMENTATION_APPROVAL: 'IMPLEMENTATION_REJECTED',
      AWAITING_REPORT_REVIEW: 'REPORT_REJECTED',
    };
    const event = events[workflow.currentState];
    if (!event) {
      throw new Error(`Nothing to reject in state ${workflow.currentState}`);
    }
    advance(workflow, event);
  } else if (command === 'rerun') {
    advance(workflow, 'RERUN_REQUESTED');
    workflow.approvals.execution = null;
  } else {
    const result = await run(deps, workflow);
    log(JSON.stringify(result, null, 2));
  }

  save(root, workflow);
  log(`State: ${workflow.currentState}`);
}

async function confirmInTerminal(
  summary: string,
  code: string
): Promise<string> {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    console.log(summary);
    const approver = (await terminal.question('Your name: ')).trim();
    const answer = await terminal.question(
      `Type "APPROVE ${code}" to approve: `
    );
    if (!approver || answer.trim() !== `APPROVE ${code}`) {
      throw new Error('Approval not confirmed');
    }
    return approver;
  } finally {
    terminal.close();
  }
}

function executePlaywright(root: string): Dependencies['execute'] {
  return (args, env) =>
    new Promise((done, fail) => {
      const child = spawn(
        process.execPath,
        [join(root, 'node_modules', '@playwright', 'test', 'cli.js'), ...args],
        { cwd: root, env, shell: false, stdio: ['ignore', 'pipe', 'inherit'] }
      );
      let stdout = '';
      child.stdout.setEncoding('utf8').on('data', chunk => {
        stdout += chunk;
        process.stdout.write(chunk);
      });
      child.on('error', fail);
      child.on('close', exitCode => done({ exitCode, stdout }));
    });
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, '..');
  const argv = process.argv.slice(2);
  try {
    if (
      argv[0] === 'approve' &&
      !(process.stdin.isTTY && process.stdout.isTTY)
    ) {
      throw new Error('Approval requires a human at an interactive terminal');
    }
    await runCommand(argv, {
      root,
      confirm: confirmInTerminal,
      execute: executePlaywright(root),
      log: message => console.log(message),
    });
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
