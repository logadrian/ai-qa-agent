import {
  writeFileSync,
  mkdirSync,
  renameSync,
  readFileSync,
} from 'node:fs';

import { dirname } from 'node:path';

import { randomUUID } from 'node:crypto';
import type { WorkflowData } from './types.ts';

import { isValidWorkflow } from './state-validator.ts';

export function createWorkflow(): WorkflowData {
  const now = new Date().toISOString();

  return {
    workflowId: randomUUID(),
    currentState: 'INITIALIZED',
    approvals: {
      testPlan: null,
      implementation: null,
      execution: null,
    },
    artifacts: {
      testPlan: null,
      implementationProposal: null,
      executionManifest: null,
      report: null,
    },
    createdAt: now,
    lastUpdated: now,
    blockingReason: null,
  };
}

export function saveWorkflow(
  filePath: string,
  workflow: WorkflowData
): void {
  mkdirSync(dirname(filePath), { recursive: true });

  const updatedWorkflow = {
    ...workflow,
    lastUpdated: new Date().toISOString(),
  };

  const temporaryPath = `${filePath}.tmp`;

  writeFileSync(
    temporaryPath,
    JSON.stringify(updatedWorkflow, null, 2),
    'utf8'
  );

  renameSync(temporaryPath, filePath);
}

export function loadWorkflow(filePath: string): WorkflowData {
  const content = readFileSync(filePath, 'utf8');
  const data = JSON.parse(content);

  if (!isValidWorkflow(data)) {
    throw new Error('Invalid workflow state');
  }

  return data;
}