/**
 * DRAFT. The got note (src/got.mjs: the signed word of a step's receiver on when it got the step) on its vectors
 * (fixtures/got-vectors.json): one good note and one broken note for each code.
 * Each expectation is written by hand in the generator of the vectors (not published).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as got from '../src/got.mjs';
import { runCodeTable, runGotThrow, runGotVector } from './dealRunners.mjs';
import type { GotThrow, GotVector } from './dealRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/got-vectors.json'), 'utf8')) as { codes: Record<string, string | null>; vectors: GotVector[]; throws: GotThrow[] };

describe('🔴 DRAFT, the got note: each vector gets its code', () => {
  it('each name once; every code of the check has a vector', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const codes = new Set(file.vectors.map((v) => v.expect.code));
    for (const code of Object.keys(got.GOT_CODES)) expect(codes, code).toContain(code);
  });
  it('the codes with their rows are the ones the vectors were written for', () => {
    expect(runCodeTable(got.GOT_CODES, file.codes, 'GOT_CODES')).toEqual([]);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runGotVector(v, got)).toEqual([]);
  });
  it.each(file.throws.map((t) => [t.name, t] as const))('the checker\'s own error, never an answer: %s', async (_name, t) => {
    expect(await runGotThrow(t, got)).toEqual([]);
  });
});
