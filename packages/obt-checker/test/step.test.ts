/**
 * The check of a deal step (OBT Part 11 clause 9) on its vectors (fixtures/step-vectors.json: the steps of Part 11
 * Annex A signed with test keys whose private keys were thrown away), and the cleaner of the clean text form (Annex C)
 * on its own.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkStep, cleanText, stepDigestOf, STEP_CODES } from '../src/step.mjs';
import type { StepCheckOptions } from '../src/step.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
interface Vector { name: string; about: string; step: unknown; options: StepCheckOptions & { terms_b64url?: string }; expect: { code: string; rule?: string; digest?: string; complete?: boolean; notChecked?: string[] } }
interface CleanVector { name: string; step: number; in_b64url: string; out_b64url: string | null }
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/step-vectors.json'), 'utf8')) as { vectors: Vector[]; clean_text: CleanVector[] };
const inputsOf = (v: Vector): StepCheckOptions => {
  const { terms_b64url: t, ...options } = v.options;
  return t === undefined ? options : { ...options, terms: Uint8Array.from(Buffer.from(t, 'base64url')) };
};

describe('🔴 OBT-TRM-9-12: each step vector gets its code and its row', () => {
  it('each name once; every code of the check has a vector; valid and refused both there', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const codes = new Set(file.vectors.map((v) => v.expect.code));
    for (const code of Object.keys(STEP_CODES)) expect(codes, code).toContain(code);
    expect(file.vectors.filter((v) => v.expect.code === 'ok').length).toBeGreaterThanOrEqual(23);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const got = await checkStep(v.step, inputsOf(v));
    expect(got.code, v.about).toBe(v.expect.code);
    if (v.expect.rule !== undefined && !got.ok) expect(got.rule).toBe(v.expect.rule);
    if (v.expect.digest !== undefined && got.ok) expect(got.digest).toBe(v.expect.digest);
    // A step that passes says which rows it did not make (9-12): the third party's 9-05 and 9-07, a step whose terms
    // document the checker does not hold (9-08).
    if (got.ok) {
      expect(got.notChecked, v.about).toEqual(v.expect.notChecked);
      expect(got.complete, v.about).toBe(v.expect.complete);
    }
  });
  it('a valid step changed in one byte of its signature fails; its digest is over the signing input only', async () => {
    const v = file.vectors.find((x) => x.expect.code === 'ok' && typeof x.step === 'string')!;
    const step = v.step as string;
    const sig = Buffer.from(step.slice(step.lastIndexOf('.') + 1), 'base64url');
    sig[10] ^= 1;
    const changed = `${step.slice(0, step.lastIndexOf('.'))}.${sig.toString('base64url')}`;
    expect((await checkStep(changed, inputsOf(v))).code).toBe('bad_signature');
    expect(await stepDigestOf(changed)).toBe(await stepDigestOf(step));
  });
  it('receivedAt is required: a check with no receive time is the caller\'s error', async () => {
    const v = file.vectors.find((x) => x.expect.code === 'ok')!;
    await expect(checkStep(v.step, { ...inputsOf(v), receivedAt: undefined as unknown as number })).rejects.toThrow(/receivedAt/);
  });
  it('🔴 an `own` that is no list, or a `sameBusiness` that is no list of lists, is the caller\'s error, never a third party', async () => {
    const v = file.vectors.find((x) => x.expect.code === 'ok' && typeof x.step === 'string' && x.options.own !== undefined)!;
    const own = v.options.own!;
    await expect(checkStep(v.step, { ...inputsOf(v), own: own[0] as unknown as string[] })).rejects.toThrow(TypeError);
    await expect(checkStep(v.step, { ...inputsOf(v), record: { ...v.options.record, sameBusiness: [own[0]] as unknown as string[][] } })).rejects.toThrow(TypeError);
  });
});

describe('🔴 OBT-TRM-C-01: the cleaner of obt-text-1, step by step', () => {
  it.each(file.clean_text.map((v) => [v.name, v] as const))('%s', (_name, v) => {
    const out = cleanText(Uint8Array.from(Buffer.from(v.in_b64url, 'base64url')));
    expect(out === null ? null : Buffer.from(out).toString('base64url')).toBe(v.out_b64url);
  });
  it('every one of the seven steps has a vector', () => {
    for (const step of [1, 2, 3, 4, 5, 6, 7]) expect(file.clean_text.some((v) => v.step === step), `step ${step}`).toBe(true);
  });
});
