/**
 * The replay of a mandate export (OBT Part 2 clause 11.3; Part 6 clause 6.10, OBT-CHK-6.10-02), on its vectors:
 * fixtures/mandate-replay-vectors.json. The vectors were written from the spec's text; the runner is
 * test/mandateRunners.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { REPLAY_STEP_CODES, REPLAY_EXPORT_CODES } from '../src/mandateReplay.mjs';
import { runReplayVector } from './mandateRunners.mjs';
import type { ReplayVector } from './mandateRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/mandate-replay-vectors.json'), 'utf8')) as { format: string; vectors: ReplayVector[] };

describe('🔴 OBT-PMT-11.3-08 to 11.3-10: each replay vector gets its verdict and the code of each signed step', () => {
  it('the file is the v0 format, each name once, every code of the replay reached', () => {
    expect(file.format).toBe('obt-mandate-replay-vectors/v0');
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const stepCodes = new Set(file.vectors.flatMap((v) => (v.expect.steps ?? []).map((s) => s.code)));
    for (const code of REPLAY_STEP_CODES) expect(stepCodes, code).toContain(code);
    const verdicts = new Set(file.vectors.map((v) => v.expect.verdict));
    for (const code of REPLAY_EXPORT_CODES) expect(verdicts, code).toContain(code);
    for (const verdict of ['ok', 'not_checked', 'breach']) expect(verdicts, verdict).toContain(verdict);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const { got, expected } = await runReplayVector(v, file);
    expect(got, v.about).toEqual(expected);
  });
});
