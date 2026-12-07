import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  createWorkflow,
  saveWorkflow,
  loadWorkflow,
} from './state-store.ts';

test('creates a workflow with default values', () => {
  const workflow = createWorkflow();

  assert.equal(workflow.currentState, 'INITIALIZED');
  assert.equal(workflow.approvals.testPlan, null);
  assert.equal(workflow.artifacts.testPlan, null);
  assert.ok(workflow.workflowId);
});

test('saves and restores workflow state', () => {
  const directory = mkdtempSync(join(tmpdir(), 'qa-workflow-'));
  const filePath = join(directory, 'workflow.json');

  try {
    const workflow = createWorkflow();
    workflow.currentState = 'PLANNING';

    saveWorkflow(filePath, workflow);

    const restored = loadWorkflow(filePath);

    assert.equal(restored.workflowId, workflow.workflowId);
    assert.equal(restored.currentState, 'PLANNING');
    assert.deepEqual(restored.approvals, workflow.approvals);
    assert.deepEqual(restored.artifacts, workflow.artifacts);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('rejects an invalid persisted workflow state', () => {
  const directory = mkdtempSync(join(tmpdir(), 'qa-workflow-'));
  const filePath = join(directory, 'workflow.json');

  try {
    const invalidWorkflow = {
      ...createWorkflow(),
      currentState: 'AUTO_APPROVED',
    };

    writeFileSync(
      filePath,
      JSON.stringify(invalidWorkflow),
      'utf8'
    );

    assert.throws(
      () => loadWorkflow(filePath),
      /Invalid workflow state/
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});