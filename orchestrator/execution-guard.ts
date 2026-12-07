import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';

import { calculateArtifactHash } from './artifact-hash.ts';
import { isApprovalValid } from './approval-manager.ts';
import type { WorkflowData } from './types.ts';

export function assertExecutionAllowed(
  workflow: WorkflowData
): void {
  if (workflow.currentState !== 'AWAITING_EXECUTION_APPROVAL') {
    throw new Error('Invalid workflow state for execution');
  }

  const { artifacts, approvals, workflowId } = workflow;

  if (
    !artifacts.testPlan ||
    !isApprovalValid(
      approvals.testPlan,
      workflowId,
      'TEST_PLAN',
      artifacts.testPlan
    )
  ) {
    throw new Error('Valid test plan approval required');
  }

  if (
    !artifacts.implementationProposal ||
    !isApprovalValid(
      approvals.implementation,
      workflowId,
      'IMPLEMENTATION',
      artifacts.implementationProposal
    )
  ) {
    throw new Error('Valid implementation approval required');
  }

  if (
    !artifacts.executionManifest ||
    !isApprovalValid(
      approvals.execution,
      workflowId,
      'EXECUTION',
      artifacts.executionManifest
    )
  ) {
    throw new Error('Valid execution approval required');
  }
}
export type Suite = 'ui' | 'api';

export interface ExecutionManifest {
  suite: Suite;
  targets: string[];
  files: Record<string, string>;
}

const suiteRoots: Record<Suite, string> = { ui: 'tests', api: 'api-tests' };
// Both test trees are hashed for every run because suites share data files.
const testTrees = ['tests', 'api-tests'];
const projectFiles = [
  'playwright.config.ts',
  'playwright.api.config.ts',
  'package.json',
  'package-lock.json',
];
const authorizedHosts = [
  'practicesoftwaretesting.com',
  'api.practicesoftwaretesting.com',
];

function listFiles(root: string, directory: string): string[] {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap(
    entry => {
      const path = `${directory}/${entry.name}`;
      if (entry.isSymbolicLink()) {
        throw new Error(`Links are not allowed in test directories: ${path}`);
      }
      return entry.isDirectory() ? listFiles(root, path) : [path];
    }
  );
}

// Static checks only: URLs or imports built at runtime are not detected.
function assertAuthorizedContent(path: string, content: string): void {
  for (const [, authority] of content.matchAll(
    /\b(?:https?|wss?):\/\/([^\s'"`/?#)]+)/gi
  )) {
    const host = authority.toLowerCase().replace(/:\d+$/, '');
    if (!authorizedHosts.includes(host)) {
      throw new Error(`Unauthorized target in ${path}: ${authority}`);
    }
  }

  for (const [, specifier] of content.matchAll(
    /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"](\.[^'"]*)['"]/g
  )) {
    const imported = posix.join(posix.dirname(path), specifier);
    if (!testTrees.some(tree => imported.startsWith(`${tree}/`))) {
      throw new Error(`Import outside the test directories in ${path}`);
    }
  }
}

function normalizeTarget(root: string, suite: Suite, target: string): string {
  const base = suiteRoots[suite];
  const path = posix.normalize(target.replaceAll('\\', '/')).replace(/\/$/, '');
  const spec = suite === 'api' ? /\.api\.spec\.ts$/ : /\.spec\.ts$/;

  if (
    (path !== base && !path.startsWith(`${base}/`)) ||
    !existsSync(join(root, path)) ||
    !(statSync(join(root, path)).isDirectory() || spec.test(path))
  ) {
    throw new Error(`Target is not an authorized ${suite} test: ${target}`);
  }
  return path;
}

export function buildManifest(
  root: string,
  suite: Suite,
  targets: string[]
): ExecutionManifest {
  if (!Object.hasOwn(suiteRoots, suite)) {
    throw new Error('Suite must be "ui" or "api"');
  }

  const paths = [
    ...testTrees
      .filter(tree => existsSync(join(root, tree)))
      .flatMap(tree => listFiles(root, tree)),
    ...projectFiles,
    // Playwright applies a root tsconfig to module resolution.
    ...['tsconfig.json'].filter(file => existsSync(join(root, file))),
  ].sort();

  const files: Record<string, string> = {};
  for (const path of paths) {
    if (/\.([cm]?[jt]sx?|json)$/.test(path) && path !== 'package-lock.json') {
      assertAuthorizedContent(path, readFileSync(join(root, path), 'utf8'));
    }
    files[path] = calculateArtifactHash(join(root, path));
  }

  return {
    suite,
    targets: (targets.length ? targets : [suiteRoots[suite]]).map(target =>
      normalizeTarget(root, suite, target)
    ),
    files,
  };
}

// Rebuilds the manifest so that changed, added and removed files are all caught.
export function verifyManifest(
  root: string,
  manifestPath: string
): ExecutionManifest {
  const stored = JSON.parse(readFileSync(manifestPath, 'utf8'));

  if (
    !Array.isArray(stored?.targets) ||
    !stored.targets.every((target: unknown) => typeof target === 'string')
  ) {
    throw new Error('Invalid execution manifest');
  }

  const current = buildManifest(root, stored.suite, stored.targets);

  if (JSON.stringify(current) !== JSON.stringify(stored)) {
    throw new Error('Project files differ from the execution manifest');
  }
  return current;
}
