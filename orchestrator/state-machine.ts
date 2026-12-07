import type { WorkflowState, WorkflowEvent } from './types.ts';

const transitions: Partial<
  Record<WorkflowState, Partial<Record<WorkflowEvent, WorkflowState>>>
> = {
  INITIALIZED: {
    START_PLANNING: 'PLANNING',
  },
  PLANNING: {
    PLAN_READY: 'AWAITING_PLAN_APPROVAL',
  },
  AWAITING_PLAN_APPROVAL: {
    PLAN_APPROVED: 'IMPLEMENTATION_PROPOSAL',
    PLAN_REJECTED: 'PLANNING',
  },
  IMPLEMENTATION_PROPOSAL: {
    IMPLEMENTATION_PROPOSAL_READY: 'AWAITING_IMPLEMENTATION_APPROVAL',
  },
  AWAITING_IMPLEMENTATION_APPROVAL: {
    IMPLEMENTATION_APPROVED: 'IMPLEMENTING',
    IMPLEMENTATION_REJECTED: 'IMPLEMENTATION_PROPOSAL',
  },
  IMPLEMENTING: {
    IMPLEMENTATION_COMPLETED: 'AWAITING_EXECUTION_APPROVAL',
  },
  AWAITING_EXECUTION_APPROVAL: {
    EXECUTION_APPROVED: 'EXECUTING',
  },
  EXECUTING: {
    EXECUTION_COMPLETED: 'ANALYZING',
  },
  ANALYZING: {
    ANALYSIS_COMPLETED: 'AWAITING_REPORT_REVIEW',
    RERUN_REQUESTED: 'AWAITING_EXECUTION_APPROVAL',
  },
  AWAITING_REPORT_REVIEW: {
    REPORT_APPROVED: 'COMPLETED',
    REPORT_REJECTED: 'ANALYZING',
    RERUN_REQUESTED: 'AWAITING_EXECUTION_APPROVAL',
  },
};

export function getNextState(
  currentState: WorkflowState,
  event: WorkflowEvent
): WorkflowState {
    if (
  currentState !== 'COMPLETED' &&
  currentState !== 'BLOCKED' &&
  currentState !== 'FAILED'
) {
  if (event === 'SAFETY_VIOLATION') {
    return 'BLOCKED';
  }

  if (event === 'WORKFLOW_ERROR') {
    return 'FAILED';
  }
}
  const nextState = transitions[currentState]?.[event];

  if (!nextState) {
    throw new Error(
      `Invalid transition: ${currentState} -> ${event}`
    );
  }

  return nextState;
}