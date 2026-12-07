import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getNextState } from './state-machine.ts';

test('allows a valid workflow transition', () => {
  assert.equal(
    getNextState('INITIALIZED', 'START_PLANNING'),
    'PLANNING'
  );
});

test('rejects an invalid workflow transition', () => {
  assert.throws(
    () => getNextState('PLANNING', 'EXECUTION_APPROVED'),
    /Invalid transition/
  );
});

test('blocks workflow when a safety violation occurs', () => {
  assert.equal(
    getNextState('AWAITING_EXECUTION_APPROVAL', 'SAFETY_VIOLATION'),
    'BLOCKED'
  );
});

test('handles an unrecoverable workflow error', () => {
  assert.equal(
    getNextState('EXECUTING', 'WORKFLOW_ERROR'),
    'FAILED'
  );
});

test('rejects transitions from terminal states', () => {
  const terminalStates = [
    'COMPLETED',
    'BLOCKED',
    'FAILED',
  ] as const;

  for (const state of terminalStates) {
    assert.throws(
      () => getNextState(state, 'START_PLANNING'),
      /Invalid transition/
    );
  }
});