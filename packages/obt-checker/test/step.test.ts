/**
 * The check of a deal step (OBT Part 11 clause 9) on its vectors (fixtures/step-vectors.json: the steps of Part 11
 * Annex A signed with test keys whose private keys were thrown away), and the cleaner of the clean text form (Annex C)
 * on its own.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as stepModule from '../src/step.mjs';
import { checkStep, cleanText, stepClaimsOf, stepDigestOf, stepMembersOf, version1OnlyOf, STEP_CODES, STEP_TOP, STEP_TYPS } from '../src/step.mjs';
import { runAgainCheck } from './dealRunners.mjs';
import type { StepCheckOptions } from '../src/step.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
interface Vector { name: string; about: string; step: unknown; options: StepCheckOptions & { terms_b64url?: string }; expect: { code: string; rule?: string; digest?: string; complete?: boolean; notChecked?: string[]; /** Version 1 (draft), 8.9-04: for a step with `follows`. */ followsHeld?: boolean } }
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
  it('🔴 each vector\'s code is a code of the list, and its row is a row the list names for that code', () => {
    for (const v of file.vectors) {
      expect(Object.keys(STEP_CODES), v.name).toContain(v.expect.code);
      if (v.expect.code === 'ok') continue;
      const rows = (STEP_CODES[v.expect.code as keyof typeof STEP_CODES] ?? '').split(/, | or /).map((r) => `OBT-TRM-${r}`);
      expect(rows, v.name).toContain(v.expect.rule);
    }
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
      // 8.9-04: only a step with `follows` gets `followsHeld`; every other answer names none.
      expect(got.followsHeld, v.about).toBe(v.expect.followsHeld);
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
  it('🔴 DRAFT, 6.1-06: a step that passes names the version of its typ, and both versions have steps that pass', async () => {
    const seen = [0, 0];
    for (const v of file.vectors.filter((x) => x.expect.code === 'ok')) {
      const { typ } = JSON.parse(Buffer.from((v.step as string).split('.')[0], 'base64url').toString('utf8')) as { typ: keyof typeof STEP_TYPS };
      expect(await checkStep(v.step, inputsOf(v)), v.name).toMatchObject({ ok: true, version: STEP_TYPS[typ] });
      seen[STEP_TYPS[typ]] += 1;
    }
    expect(seen[0]).toBeGreaterThanOrEqual(23);
    expect(seen[1]).toBeGreaterThanOrEqual(23);
  });
  it('🔴 DRAFT, version 0 stays: a version 0 vector that is no "version 0:" vector gives the check none of the three facts of version 1', () => {
    // The three facts are inputs of the rules of version 1. A version 0 vector (its header names the `typ` of version
    // 0) with one of them is a vector that says so in its name: the step of a version 1 rule as a version 0 step,
    // which gets the answer of version 0. A step with a `typ` that no version has is refused before any fact is read.
    const facts = ['dealDeclined', 'otherSealed', 'answeredSignerValid'];
    const typOf = (step: unknown) => { try { return (JSON.parse(Buffer.from((step as string).split('.')[0], 'base64url').toString('utf8')) as { typ: unknown }).typ; } catch { return undefined; } };
    const withFact = file.vectors.filter((v) => typOf(v.step) === 'obt-step+jwt' && facts.some((f) => Object.hasOwn(v.options.record ?? {}, f)));
    expect(withFact.length).toBeGreaterThan(0);
    for (const v of withFact) expect(v.name).toMatch(/^version 0: /);
  });
  it('🔴 DRAFT: no option sets the 300 seconds between two clocks: a checker that names a tolerance gets its own error, never an answer', async () => {
    expect(stepModule.IAT_TOLERANCE).toBe(300);
    for (const v of [file.vectors.find((x) => x.expect.code === 'ok')!, file.vectors.find((x) => x.expect.code === 'iat_in_future')!]) {
      for (const tolerance of [0, 300, 3600, -1, 1.5, Number.NaN, '300']) await expect(checkStep(v.step, { ...inputsOf(v), tolerance } as never)).rejects.toThrow(TypeError);
      expect((await checkStep(v.step, inputsOf(v))).code).toBe(v.expect.code);
    }
  });
  it('🔴 an `own` that is no list, or a `sameBusiness` that is no list of lists, is the caller\'s error, never a third party', async () => {
    const v = file.vectors.find((x) => x.expect.code === 'ok' && typeof x.step === 'string' && x.options.own !== undefined)!;
    const own = v.options.own!;
    await expect(checkStep(v.step, { ...inputsOf(v), own: own[0] as unknown as string[] })).rejects.toThrow(TypeError);
    await expect(checkStep(v.step, { ...inputsOf(v), record: { ...v.options.record, sameBusiness: [own[0]] as unknown as string[][] } })).rejects.toThrow(TypeError);
  });
  it('🔴 DRAFT, Part 4 6-06: seven codes are refusals that are not final; the vectors show that their bytes pass with more knowledge or a later clock, and that no other code\'s do, but for an opening before the close', () => {
    expect(runAgainCheck(file.vectors, stepModule)).toEqual([]);
  });
});

describe('🔴 the one reader of a step\'s payload (OBT Part 0, the naming rule)', () => {
  const b64 = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString('base64url');
  const H = b64({ alg: 'ES256', typ: 'obt-step+jwt' });

  it('the data rules get the payload as signed, and a payload that they take is read as one flat object', () => {
    expect([...STEP_TOP]).toEqual(['iat', 'status']);
    const signed = { iat: 1, status: { a: 1 }, obt: { kind: 'quote', from: 'x' } };
    const seen: unknown[] = [];
    const read = stepClaimsOf(signed, (p) => { seen.push(p); return { ok: true, failures: [] }; });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toBe(signed);
    expect(read).toEqual({ ok: true, claims: { iat: 1, status: { a: 1 }, kind: 'quote', from: 'x' } });
    // What the rules refuse is not read: their words come back as they are.
    expect(stepClaimsOf(signed, () => ({ ok: false, failures: ['OBT-TRM-5.3-01: x'] }))).toEqual({ ok: false, failures: ['OBT-TRM-5.3-01: x'] });
  });

  it('rules that take anything still give no step outside the two levels: the checker reads none', () => {
    const lax = (): { ok: boolean; failures: string[] } => ({ ok: true, failures: [] });
    const outside = [
      { iat: 1, kind: 'quote' }, { iat: 1, exp: 2, obt: { kind: 'quote' } }, { iat: 1, obt: { kind: 'quote', iat: 2 } },
      { iat: 1, obt: { kind: 'quote', obt: {} } }, { iat: 1, obt: [] }, { iat: 1, obt: null }, null, 'x', [],
    ];
    for (const bad of outside) {
      const r = stepClaimsOf(bad, lax);
      expect(r.ok, JSON.stringify(bad)).toBe(false);
      expect(!r.ok && r.failures.length, JSON.stringify(bad)).toBe(1);
    }
  });

  it('the rules of the step bundle are the default: a step of Annex A passes them as signed, and its flat form does not', () => {
    // The first vector: the standing step of deal A.1, which passes. Its payload as signed, from its second part.
    const first = file.vectors[0];
    expect(first.expect.code).toBe('ok');
    const signed = JSON.parse(Buffer.from(String(first.step).split('.')[1], 'base64url').toString('utf8')) as Record<string, unknown>;
    expect(Object.keys(signed).sort()).toEqual(['iat', 'obt', 'status']);
    const read = stepClaimsOf(signed);
    expect(read.ok).toBe(true);
    const flat = read.ok ? read.claims : {};
    expect(flat).toEqual({ ...(signed.obt as object), iat: signed.iat, ...(signed.status === undefined ? {} : { status: signed.status }) });
    expect(stepClaimsOf(flat).ok).toBe(false);
  });

  it('🔴 version1OnlyOf reads the flat members: the payload as signed gets no answer (a TypeError), never "nothing of version 1"', () => {
    const members = { iat: 1, kind: 'quote', document: 'sha256:x' };
    expect(typeof version1OnlyOf(members)).toBe('string');
    expect(() => version1OnlyOf({ iat: 1, obt: { kind: 'quote', document: 'sha256:x' } })).toThrow(TypeError);
    expect(version1OnlyOf({ iat: 1, kind: 'quote' })).toBeNull();
  });

  it('stepMembersOf only looks: the flat members of a step that a reader holds, with no rule and no signature; else null', () => {
    expect(stepMembersOf(`${H}.${b64({ iat: 1, obt: { kind: 'no kind of the list' } })}.AAAA`)).toEqual({ iat: 1, kind: 'no kind of the list' });
    for (const bad of [`${H}.${b64({ iat: 1, kind: 'quote' })}.AAAA`, `${H}.${b64({ iat: 1, nbf: 1, obt: {} })}.AAAA`, `${H}.${b64([])}.AAAA`, `${H}.e30=.AAAA`, H, '', 7, null, undefined]) {
      expect(stepMembersOf(bad), String(bad)).toBeNull();
    }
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
