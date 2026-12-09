import { randomUUID } from 'node:crypto';
import { verifyArtifactHash } from './artifact-hash.ts';

import type { WorkflowData, WorkflowState } from './types.ts';

const order: readonly WorkflowState[] = [
  'INITIALIZED',
  'PLANNING',
  'AWAITING_PLAN_APPROVAL',
  'IMPLEMENTATION_PROPOSAL',
  'AWAITING_IMPLEMENTATION_APPROVAL',
  'IMPLEMENTING',
  'AWAITING_EXECUTION_APPROVAL',
  'EXECUTING',
  'ANALYZING',
  'AWAITING_REPORT_REVIEW',
];

import type {
  ApprovalRecord,
  ApprovalType,
  ArtifactReference,
} from './types.ts';

export function createApproval(
  workflowId: string,
  approvalType: ApprovalType,
  artifact: ArtifactReference,
  approvedBy: string
): ApprovalRecord {
  if (!approvedBy.trim()) {
    throw new Error('Approver is required');
  }

  if (!verifyArtifactHash(artifact.path, artifact.hash)) {
    throw new Error('Artifact integrity check failed');
  }

  return {
    approvalId: randomUUID(),
    approvalType,
    workflowId,
    artifactVersion: artifact.version,
    artifactHash: artifact.hash,
    approvedBy,
    approvedAt: new Date().toISOString(),
    status: 'APPROVED',
  };
}

export function isApprovalValid(
  approval: ApprovalRecord | null,
  workflowId: string,
  approvalType: ApprovalType,
  artifact: ArtifactReference
): boolean {
  return (
    approval !== null &&
    approval.status === 'APPROVED' &&
    approval.workflowId === workflowId &&
    approval.approvalType === approvalType &&
    approval.artifactVersion === artifact.version &&
    approval.artifactHash === artifact.hash &&
    isUnchanged(artifact)
  );
}

// A missing or unreadable artifact is invalid, not an error.
function isUnchanged(artifact: ArtifactReference): boolean {
  try {
    return verifyArtifactHash(artifact.path, artifact.hash);
  } catch {
    return false;
  }
}

export function invalidateApprovals(
  workflow: WorkflowData,
  changedArtifact: ApprovalType
): void {
  const approvals = workflow.approvals;
  const state = workflow.currentState;

  if (state === 'COMPLETED' || state === 'BLOCKED' || state === 'FAILED') {
    throw new Error(`Cannot invalidate approvals in terminal state ${state}`);
  }

  // Invalidation only ever moves a workflow backwards.
  const rollBackTo = (target: WorkflowState) => {
    if (order.indexOf(state) > order.indexOf(target)) {
      workflow.currentState = target;
    }
  };

  if (changedArtifact === 'TEST_PLAN') {
    approvals.testPlan = null;
    approvals.implementation = null;
    approvals.execution = null;
    workflow.artifacts.executionManifest = null;
    rollBackTo('PLANNING');
  }

  if (changedArtifact === 'IMPLEMENTATION') {
    approvals.implementation = null;
    approvals.execution = null;
    workflow.artifacts.executionManifest = null;
    rollBackTo('IMPLEMENTATION_PROPOSAL');
  }

  if (changedArtifact === 'EXECUTION') {
    approvals.execution = null;
    rollBackTo('AWAITING_EXECUTION_APPROVAL');
  }
}