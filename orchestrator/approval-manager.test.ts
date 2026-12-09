import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createWorkflow } from './state-store.ts';
import { calculateArtifactHash } from './artifact-hash.ts';
import {
  createApproval,
  isApprovalValid,
  invalidateApprovals,
} from './approval-manager.ts';

test('validates approval and rejects modified artifacts', () => {
  const directory = mkdtempSync(join(tmpdir(), 'qa-approval-'));
  const filePath = join(directory, 'test-plan.md');

  try {
    writeFileSync(filePath, 'Original test plan');

    const workflow = createWorkflow();
    const artifact = {
      path: filePath,
      version: 1,
      hash: calculateArtifactHash(filePath),
    };

    const approval = createApproval(
      workflow.workflowId,
      'TEST_PLAN',
      artifact,
      'Human QA'
    );

    assert.equal(
      isApprovalValid(
        approval, workflow.workflowId, 'TEST_PLAN', artifact
      ),
      true
    );

    assert.equal(
      isApprovalValid(
        null, workflow.workflowId, 'TEST_PLAN', artifact
      ),
      false
    );

    writeFileSync(filePath, 'Modified test plan');

    assert.equal(
      isApprovalValid(
        approval, workflow.workflowId, 'TEST_PLAN', artifact
      ),
      false
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('invalidates dependent approvals when plan changes', () => {
  const directory = mkdtempSync(join(tmpdir(), 'qa-invalidation-'));
  const filePath = join(directory, 'artifact.md');

  try {
    writeFileSync(filePath, 'Approved content');

    const workflow = createWorkflow();
    const artifact = {
      path: filePath,
      version: 1,
      hash: calculateArtifactHash(filePath),
    };

    workflow.approvals.testPlan = createApproval(
      workflow.workflowId, 'TEST_PLAN', artifact, 'Human QA'
    );

    workflow.approvals.implementation = createApproval(
      workflow.workflowId, 'IMPLEMENTATION', artifact, 'Human QA'
    );

    workflow.approvals.execution = createApproval(
      workflow.workflowId, 'EXECUTION', artifact, 'Human QA'
    );

    workflow.artifacts.executionManifest = artifact;
    workflow.currentState = 'AWAITING_EXECUTION_APPROVAL';

    invalidateApprovals(workflow, 'TEST_PLAN');

    assert.equal(workflow.artifacts.executionManifest, null);
    assert.equal(workflow.approvals.testPlan, null);
    assert.equal(workflow.approvals.implementation, null);
    assert.equal(workflow.approvals.execution, null);
    assert.equal(workflow.currentState, 'PLANNING');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});