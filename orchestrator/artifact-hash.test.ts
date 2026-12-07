import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  calculateArtifactHash,
  verifyArtifactHash,
} from './artifact-hash.ts';

test('verifies artifact integrity and detects changes', () => {
  const directory = mkdtempSync(join(tmpdir(), 'qa-hash-'));
  const filePath = join(directory, 'test-plan.md');

  try {
    writeFileSync(filePath, 'Original test plan');

    const originalHash = calculateArtifactHash(filePath);

    assert.match(originalHash, /^[a-f0-9]{64}$/);
    assert.equal(verifyArtifactHash(filePath, originalHash), true);

    writeFileSync(filePath, 'Modified test plan');

    assert.notEqual(calculateArtifactHash(filePath), originalHash);
    assert.equal(verifyArtifactHash(filePath, originalHash), false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});