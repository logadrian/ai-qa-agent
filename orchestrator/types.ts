export type WorkflowState =
  | 'INITIALIZED'
  | 'PLANNING'
  | 'AWAITING_PLAN_APPROVAL'
  | 'IMPLEMENTATION_PROPOSAL'
  | 'AWAITING_IMPLEMENTATION_APPROVAL'
  | 'IMPLEMENTING'
  | 'AWAITING_EXECUTION_APPROVAL'
  | 'EXECUTING'
  | 'ANALYZING'
  | 'AWAITING_REPORT_REVIEW'
  | 'COMPLETED'
  | 'BLOCKED'
  | 'FAILED';

  export type ApprovalType =
  | 'TEST_PLAN'
  | 'IMPLEMENTATION'
  | 'EXECUTION';

export type ApprovalStatus =
  | 'APPROVED'
  | 'REJECTED'
  | 'INVALIDATED';

  export interface ApprovalRecord {
  approvalId: string;
  approvalType: ApprovalType;
  workflowId: string;
  artifactVersion: number;
  artifactHash: string;
  approvedBy: string;
  approvedAt: string;
  status: ApprovalStatus;
}

export interface ArtifactReference {
  path: string;
  version: number;
  hash: string;
}

export interface WorkflowArtifacts {
  testPlan: ArtifactReference | null;
  implementationProposal: ArtifactReference | null;
  executionManifest: ArtifactReference | null;
  report: ArtifactReference | null;
}

export interface WorkflowApprovals {
  testPlan: ApprovalRecord | null;
  implementation: ApprovalRecord | null;
  execution: ApprovalRecord | null;
}

export interface WorkflowData {
  workflowId: string;
  currentState: WorkflowState;
  approvals: WorkflowApprovals;
  artifacts: WorkflowArtifacts;
  createdAt: string;
  lastUpdated: string;
  blockingReason: string | null;
}

export type WorkflowEvent =
  | 'START_PLANNING'
  | 'PLAN_READY'
  | 'PLAN_APPROVED'
  | 'PLAN_REJECTED'
  | 'IMPLEMENTATION_PROPOSAL_READY'
  | 'IMPLEMENTATION_APPROVED'
  | 'IMPLEMENTATION_REJECTED'
  | 'IMPLEMENTATION_COMPLETED'
  | 'EXECUTION_APPROVED'
  | 'EXECUTION_COMPLETED'
  | 'ANALYSIS_COMPLETED'
  | 'REPORT_APPROVED'
  | 'REPORT_REJECTED'
  | 'RERUN_REQUESTED'
  | 'ARTIFACT_CHANGED'
  | 'SAFETY_VIOLATION'
  | 'WORKFLOW_ERROR';