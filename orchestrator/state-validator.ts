import type { WorkflowData, WorkflowState } from './types.ts';

const validStates: readonly WorkflowState[] = [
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
  'COMPLETED',
  'BLOCKED',
  'FAILED',
];

export function isValidWorkflowState(
  value: unknown
): value is WorkflowState {
  return validStates.some(state => state === value);
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const sha256 = /^[a-f0-9]{64}$/;

function hasExactKeys(
  value: unknown,
  keys: string[]
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).sort().join() === [...keys].sort().join()
  );
}

const matches = (value: unknown, pattern: RegExp) =>
  typeof value === 'string' && pattern.test(value);
const isText = (value: unknown) =>
  typeof value === 'string' && value.trim().length > 0;
const isDate = (value: unknown) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));
const isVersion = (value: unknown) =>
  Number.isInteger(value) && (value as number) > 0;

function isArtifact(value: unknown): boolean {
  return (
    value === null ||
    (hasExactKeys(value, ['path', 'version', 'hash']) &&
      isText(value.path) &&
      isVersion(value.version) &&
      matches(value.hash, sha256))
  );
}

function isApproval(
  value: unknown,
  type: string,
  workflowId: unknown
): boolean {
  return (
    value === null ||
    (hasExactKeys(value, [
      'approvalId', 'approvalType', 'workflowId', 'artifactVersion',
      'artifactHash', 'approvedBy', 'approvedAt', 'status',
    ]) &&
      matches(value.approvalId, uuid) &&
      value.approvalType === type &&
      value.workflowId === workflowId &&
      isVersion(value.artifactVersion) &&
      matches(value.artifactHash, sha256) &&
      isText(value.approvedBy) &&
      isDate(value.approvedAt) &&
      ['APPROVED', 'REJECTED', 'INVALIDATED'].includes(value.status as string))
  );
}

export function isValidWorkflow(data: unknown): data is WorkflowData {
  if (
    !hasExactKeys(data, [
      'workflowId', 'currentState', 'approvals', 'artifacts',
      'createdAt', 'lastUpdated', 'blockingReason',
    ])
  ) {
    return false;
  }

  const { workflowId, currentState: state, approvals, artifacts } = data;

  if (
    !matches(workflowId, uuid) ||
    !isValidWorkflowState(state) ||
    !isDate(data.createdAt) ||
    !isDate(data.lastUpdated) ||
    !(data.blockingReason === null || typeof data.blockingReason === 'string') ||
    !hasExactKeys(approvals, ['testPlan', 'implementation', 'execution']) ||
    !hasExactKeys(artifacts, [
      'testPlan', 'implementationProposal', 'executionManifest', 'report',
    ]) ||
    !Object.values(artifacts).every(isArtifact) ||
    !isApproval(approvals.testPlan, 'TEST_PLAN', workflowId) ||
    !isApproval(approvals.implementation, 'IMPLEMENTATION', workflowId) ||
    !isApproval(approvals.execution, 'EXECUTION', workflowId)
  ) {
    return false;
  }

  // A state may only be claimed when the approvals leading to it are recorded.
  if (state === 'BLOCKED' || state === 'FAILED') {
    return true;
  }
  const position = validStates.indexOf(state);
  const reached = (from: WorkflowState) => position >= validStates.indexOf(from);

  return !(
    (reached('IMPLEMENTATION_PROPOSAL') &&
      (!approvals.testPlan || !artifacts.testPlan)) ||
    (reached('IMPLEMENTING') &&
      (!approvals.implementation || !artifacts.implementationProposal)) ||
    (state === 'EXECUTING' &&
      (!approvals.execution || !artifacts.executionManifest))
  );
}
