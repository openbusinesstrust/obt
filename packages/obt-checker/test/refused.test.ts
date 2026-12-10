/**
 * DRAFT. The refusal note (src/refused.mjs: the signed word of a step's receiver that it refused the step, with the
 * code and the time the step arrived; Part 11 clause 7.2) on its vectors (fixtures/refused-vectors.json): good notes,
 * and one broken note for each code. Each expectation is written by hand in the generator of the vectors (not published).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as refused from '../src/refused.mjs';
import * as got from '../src/got.mjs';
import { STEP_CODES, STEP_AGAIN } from '../src/step.mjs';
import { runCodeTable, runRefusalWords, runRefusedThrow, runRefusedVector } from './dealRunners.mjs';
import type { GotThrow, RefusedVector } from './dealRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/refused-vectors.json'), 'utf8')) as { codes: Record<string, string | null>; again: string[]; vectors: RefusedVector[]; throws: GotThrow[] };

describe('🔴 DRAFT, the refusal note: each vector gets its code', () => {
  it('each name once; every code of the check has a vector', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const codes = new Set(file.vectors.map((v) => v.expect.code));
    for (const code of Object.keys(refused.REFUSED_CODES)) expect(codes, code).toContain(code);
  });
  it('the codes with their rows are the ones the vectors were written for: those of a got note, and bad_code', () => {
    expect(runCodeTable(refused.REFUSED_CODES, file.codes, 'REFUSED_CODES')).toEqual([]);
    expect(refused.REFUSED_CODES).toEqual({ ...got.GOT_CODES, bad_code: '7-18' });
  });
  it('the word of each code a note may carry: again for the codes the file lists, final for every other', () => {
    expect([...file.again].sort()).toEqual([...STEP_AGAIN].sort());
    expect(runRefusalWords(file.again, refused, STEP_CODES)).toEqual([]);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runRefusedVector(v, refused)).toEqual([]);
  });
  it.each(file.throws.map((t) => [t.name, t] as const))('the checker\'s own error, never an answer: %s', async (_name, t) => {
    expect(await runRefusedThrow(t, refused)).toEqual([]);
  });
  it('🔴 the form of a refusal note alone (refusedFormOf) is the form that the check holds, with its code (7-18)', () => {
    const FORM = ['not_compact', 'bad_base64url', 'not_json', 'bad_header', 'bad_payload', 'bad_code'];
    let refusedByForm = 0;
    for (const v of file.vectors) {
      const form = refused.refusedFormOf(v.note);
      if (FORM.includes(v.expect.code)) { refusedByForm += 1; expect([form.ok, form.ok ? null : form.code], v.name).toEqual([false, v.expect.code]); }
      else expect([form.ok, form.ok ? typeof form.payload.code : null], v.name).toEqual([true, 'string']);
    }
    expect(refusedByForm).toBeGreaterThanOrEqual(6);
    // A got note is no refusal note in its form, and the other way.
    const gotNote = file.vectors.find((v) => v.expect.code === 'ok')!.note;
    expect(got.gotFormOf(gotNote).ok).toBe(false);
  });
  it('the types: a note that passes names the code it carries and its word', async () => {
    const v = file.vectors[0]!;
    const r: refused.RefusedCheckResult = await refused.checkRefused(v.note, v.options as refused.RefusedCheckOptions);
    expect(r.ok && [r.stepCode, r.word]).toEqual(['answered_expired', 'final']);
    const typ: 'obt-refused+jwt' = refused.REFUSED_TYP;
    expect(typ).toBe('obt-refused+jwt');
  });
});
