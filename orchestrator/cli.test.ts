import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import {
  executionEnvironment, parseJsonReport, parseListOutput,
  playwrightArguments, runCommand,
} from './cli.ts';
import type { Dependencies, ProcessOutput } from './cli.ts';
import { invalidateApprovals } from './approval-manager.ts';
import { buildManifest } from './execution-guard.ts';
import { createWorkflow, loadWorkflow } from './state-store.ts';

const passing: ProcessOutput = {
  exitCode: 0,
  stdout: 'Running 2 tests using 1 worker\n\n  2 passed (1.5s)\n',
};

function createProject() {
  const root = mkdtempSync(join(tmpdir(), 'qa-cli-'));
  const write = (path: string, content: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  };
  for (const file of [
    'playwright.config.ts', 'playwright.api.config.ts', 'package.json',
    'package-lock.json',
  ]) {
    write(file, '{}');
  }
  write('tests/cart/cart.spec.ts', 'export {};');
  write('api-tests/cart/cart.api.spec.ts', 'export {};');
  write('test-plans/plan.md', 'Plan');
  write('test-plans/proposal.md', 'Proposal');

  // The runner is stubbed: these tests never start Playwright.
  const calls: string[][] = [];
  const messages: string[] = [];
  const deps: Dependencies = {
    root,
    confirm: async () => 'Human QA',
    execute: async args => {
      calls.push(args);
      return passing;
    },
    log: message => messages.push(message),
  };
  const cli = (...argv: string[]) => runCommand(argv, deps);

  return { root, write, deps, cli, calls, messages };
}

type Project = ReturnType<typeof createProject>;

async function withProject(
  body: (project: Project, id: string) => Promise<void>
) {
  const project = createProject();
  const saved = { ...process.env };
  delete process.env.DEBUG;
  delete process.env.PWDEBUG;
  delete process.env.NODE_DEBUG;
  try {
    await project.cli('init');
    await body(project, project.messages[0]);
  } finally {
    Object.assign(process.env, saved);
    rmSync(project.root, { recursive: true, force: true });
  }
}

async function approveThroughExecution({ cli }: Project, id: string) {
  await cli('submit', id, 'plan', 'test-plans/plan.md');
  await cli('approve', id);
  await cli('submit', id, 'proposal', 'test-plans/proposal.md');
  await cli('approve', id);
  await cli('submit', id, 'execution', 'api');
  await cli('approve', id);
}

const stateOf = ({ root }: Project, id: string) =>
  loadWorkflow(join(root, 'reports', 'workflows', id, 'workflow.json'));

test('runs once per approval and allows a newly approved rerun', () =>
  withProject(async (project, id) => {
    const { cli, calls } = project;
    await approveThroughExecution(project, id);
    await cli('run', id);
    assert.equal(stateOf(project, id).currentState, 'ANALYZING');
    assert.equal(stateOf(project, id).approvals.execution, null);
    await assert.rejects(cli('run', id), /Invalid workflow state for execution/);

    await cli('rerun', id);
    await assert.rejects(cli('run', id), /Valid execution approval required/);
    await cli('approve', id);
    await cli('run', id);
    assert.equal(calls.length, 2);
  }));

test('completes the workflow after report review', () =>
  withProject(async (project, id) => {
    const { cli, write } = project;
    await approveThroughExecution(project, id);
    await cli('run', id);
    write('reports/report.md', 'Report');
    await cli('submit', id, 'report', 'reports/report.md');
    await cli('approve', id);
    assert.equal(stateOf(project, id).currentState, 'COMPLETED');
    await assert.rejects(cli('rerun', id), /Invalid transition/);
    await assert.rejects(cli('submit', id, 'plan', 'test-plans/plan.md'));
  }));

test('does not run without all approvals', () =>
  withProject(async ({ cli, calls }, id) => {
    await assert.rejects(cli('run', id));
    await cli('submit', id, 'plan', 'test-plans/plan.md');
    await assert.rejects(cli('run', id));
    await assert.rejects(cli('submit', id, 'execution', 'api'));
    assert.equal(calls.length, 0);
  }));

test('returns from execution approval to a fresh implementation approval', () =>
  withProject(async (project, id) => {
    const { cli, write, calls } = project;
    await approveThroughExecution(project, id);
    const plan = stateOf(project, id).approvals.testPlan;

    write('test-plans/proposal.md', 'Corrected proposal');
    await cli('submit', id, 'proposal', 'test-plans/proposal.md');
    let workflow = stateOf(project, id);
    assert.equal(workflow.workflowId, id);
    assert.equal(workflow.currentState, 'AWAITING_IMPLEMENTATION_APPROVAL');
    assert.deepEqual(workflow.approvals.testPlan, plan);
    assert.equal(workflow.approvals.implementation, null);
    assert.equal(workflow.approvals.execution, null);
    assert.equal(workflow.artifacts.executionManifest, null);
    await assert.rejects(cli('run', id));

    await cli('approve', id);
    await assert.rejects(cli('run', id));
    await cli('submit', id, 'execution', 'api');
    await assert.rejects(cli('run', id), /Valid execution approval required/);
    await cli('approve', id);
    await cli('run', id);
    workflow = stateOf(project, id);
    assert.equal(workflow.currentState, 'ANALYZING');
    assert.equal(calls.length, 1);
  }));

test('does not keep the return path when the plan approval is invalidated', () =>
  withProject(async (project, id) => {
    const { cli, write } = project;
    await approveThroughExecution(project, id);
    write('test-plans/plan.md', 'Changed plan');
    await assert.rejects(
      cli('submit', id, 'proposal', 'test-plans/proposal.md'),
      /Valid test plan approval required/
    );
    const workflow = stateOf(project, id);
    assert.equal(workflow.currentState, 'PLANNING');
    assert.deepEqual(Object.values(workflow.approvals), [null, null, null]);
    assert.equal(workflow.artifacts.executionManifest, null);
  }));

test('refuses a new proposal after a run and in terminal states', () =>
  withProject(async (project, id) => {
    const { cli, write } = project;
    await approveThroughExecution(project, id);
    await cli('run', id);
    await assert.rejects(
      cli('submit', id, 'proposal', 'test-plans/proposal.md'),
      /Cannot submit a proposal in state ANALYZING/
    );
    assert.equal(stateOf(project, id).currentState, 'ANALYZING');

    write('reports/report.md', 'Report');
    await cli('submit', id, 'report', 'reports/report.md');
    await cli('approve', id);
    await assert.rejects(
      cli('submit', id, 'proposal', 'test-plans/proposal.md'),
      /Cannot submit a proposal in state COMPLETED/
    );
    assert.equal(stateOf(project, id).currentState, 'COMPLETED');
  }));

test('records no approval when the human does not confirm', () =>
  withProject(async (project, id) => {
    await project.cli('submit', id, 'plan', 'test-plans/plan.md');
    project.deps.confirm = async () => {
      throw new Error('Approval not confirmed');
    };
    await assert.rejects(project.cli('approve', id), /not confirmed/);
    assert.equal(stateOf(project, id).approvals.testPlan, null);
  }));

test('refuses approval without an interactive terminal', () => {
  const result = spawnSync(
    process.execPath,
    [join(import.meta.dirname, 'cli.ts'), 'approve', 'any'],
    { input: 'APPROVE\n', encoding: 'utf8' }
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /interactive terminal/);
});

const changes: [string, (project: Project) => void][] = [
  ['a changed spec', p => p.write('tests/cart/cart.spec.ts', 'export {}; //')],
  ['an added helper', p => p.write('api-tests/cart/new.ts', 'export {};')],
  ['a removed spec', p => rmSync(join(p.root, 'tests/cart/cart.spec.ts'))],
  ['a changed config', p => p.write('playwright.api.config.ts', '{ }')],
];

for (const [change, apply] of changes) {
  test(`invalidates the execution approval after ${change}`, () =>
    withProject(async (project, id) => {
      await approveThroughExecution(project, id);
      apply(project);
      await assert.rejects(
        project.cli('run', id), /Valid execution approval required/
      );
      assert.equal(stateOf(project, id).approvals.execution, null);
      assert.equal(project.calls.length, 0);
    }));
}

test('invalidates every approval when the plan disappears', () =>
  withProject(async (project, id) => {
    await approveThroughExecution(project, id);
    rmSync(join(project.root, 'test-plans/plan.md'));
    await assert.rejects(project.cli('run', id));
    const workflow = stateOf(project, id);
    assert.equal(workflow.currentState, 'PLANNING');
    assert.deepEqual(Object.values(workflow.approvals), [null, null, null]);
  }));

test('never reopens terminal states or moves a workflow forward', () => {
  for (const state of ['COMPLETED', 'BLOCKED', 'FAILED'] as const) {
    const workflow = { ...createWorkflow(), currentState: state };
    assert.throws(() => invalidateApprovals(workflow, 'TEST_PLAN'), /terminal/);
    assert.equal(workflow.currentState, state);
  }
  const workflow = createWorkflow();
  invalidateApprovals(workflow, 'EXECUTION');
  assert.equal(workflow.currentState, 'INITIALIZED');
});

test('rejects malformed or inconsistent persisted data', () =>
  withProject(async (project, id) => {
    await approveThroughExecution(project, id);
    const file = join(project.root, 'reports', 'workflows', id, 'workflow.json');
    const original = readFileSync(file, 'utf8');
    const corruptions: ((data: any) => void)[] = [
      data => { data.extra = true; },
      data => { delete data.artifacts.report; },
      data => { data.artifacts.testPlan.hash = 'abc'; },
      data => { data.approvals.execution.approvalType = 'TEST_PLAN'; },
      data => { data.approvals.testPlan = null; },
      data => {
        data.artifacts.testPlan.path = join(project.root, 'package.json');
      },
    ];
    for (const corrupt of corruptions) {
      const data = JSON.parse(original);
      corrupt(data);
      writeFileSync(file, JSON.stringify(data));
      await assert.rejects(project.cli('run', id), /Invalid workflow state/);
    }
    assert.equal(project.calls.length, 0);
  }));

test('limits execution to authorized tests and targets', () =>
  withProject(async ({ root, write }) => {
    assert.deepEqual(
      buildManifest(root, 'ui', ['tests/cart']).targets, ['tests/cart']
    );
    for (const target of [
      'api-tests', 'tests/../test-plans', '--reporter=html', 'tests/none',
    ]) {
      assert.throws(
        () => buildManifest(root, 'ui', [target]), /not an authorized/
      );
    }
    write('tests/cart/cart.spec.ts', "page.goto('https://playwright.dev/');");
    assert.throws(() => buildManifest(root, 'ui', []), /Unauthorized target/);
    write('tests/cart/cart.spec.ts', "import x from '../../outside';");
    assert.throws(() => buildManifest(root, 'ui', []), /Import outside/);
  }));

test('builds fixed commands without API overrides', () => {
  const api = playwrightArguments(
    resolve('project'), { suite: 'api', targets: ['api-tests'], files: {} }
  );
  assert.deepEqual(api.slice(0, 3), ['test', '-c', 'playwright.api.config.ts']);
  assert.equal(api.some(argument => argument.startsWith('--')), false);

  const root = resolve('project');
  const filter = playwrightArguments(
    root, { suite: 'ui', targets: ['tests/cart'], files: {} }
  ).at(-1)!;
  assert.match(join(root, 'tests', 'cart', 'a.spec.ts'), new RegExp(filter));
  assert.doesNotMatch(
    join(root, 'tests', 'cart2', 'a.spec.ts'), new RegExp(filter)
  );
});

test('refuses debug logging and removes run overrides', () => {
  for (const name of ['DEBUG', 'PWDEBUG', 'NODE_DEBUG']) {
    assert.throws(() => executionEnvironment({ [name]: '1' }), /Unsafe debug/);
  }
  assert.deepEqual(
    executionEnvironment({
      CI: '1', PLAYWRIGHT_JSON_OUTPUT_NAME: 'x', PATH: 'p',
    }),
    { PATH: 'p', FORCE_COLOR: '0' }
  );
});

test('reports API results only from a consistent summary', () => {
  const failed = parseListOutput({
    exitCode: 1,
    stdout: [
      'Running 3 tests using 1 worker',
      '  1 failed',
      '    [api] › cart\\a.api.spec.ts:1:1 › API-01: x ───────',
      '  1 skipped',
      '  1 passed (2s)',
    ].join('\n'),
  });
  assert.equal(failed.outcome, 'FAILED');
  assert.deepEqual(
    [failed.counts?.passed, failed.counts?.failed, failed.counts?.skipped],
    [1, 1, 1]
  );
  assert.deepEqual(
    failed.failedTests, ['[api] › cart\\a.api.spec.ts:1:1 › API-01: x']
  );

  for (const stdout of [
    '', 'Running 3 tests using 1 worker\n  1 passed (1s)',
  ]) {
    const result = parseListOutput({ exitCode: 0, stdout });
    assert.equal(result.outcome, 'UNAVAILABLE');
    assert.equal(result.counts, null);
  }
});

test('reads UI results only from a fresh JSON report', () =>
  withProject(async ({ root, write }) => {
    const file = join(root, 'report.json');
    write('report.json', JSON.stringify({
      stats: {
        expected: 3, unexpected: 0, flaky: 1, skipped: 0,
        startTime: new Date().toISOString(),
      },
    }));
    assert.equal(parseJsonReport(file, Date.now(), 0).outcome, 'INCOMPLETE');
    assert.equal(parseJsonReport(file, Date.now() + 60_000, 0).counts, null);
    assert.equal(
      parseJsonReport(join(root, 'none.json'), 0, 0).outcome, 'UNAVAILABLE'
    );
  }));

test('fails the workflow when results are unavailable', () =>
  withProject(async (project, id) => {
    await approveThroughExecution(project, id);
    project.deps.execute = async () => ({ exitCode: 0, stdout: '' });
    await project.cli('run', id);
    assert.equal(stateOf(project, id).currentState, 'FAILED');
    await assert.rejects(project.cli('rerun', id), /Invalid transition/);
  }));
