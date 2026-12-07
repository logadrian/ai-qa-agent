import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export function calculateArtifactHash(filePath: string): string {
  const content = readFileSync(filePath);

  return createHash('sha256')
    .update(content)
    .digest('hex');
}

export function verifyArtifactHash(
  filePath: string,
  expectedHash: string
): boolean {
  return calculateArtifactHash(filePath) === expectedHash;
}