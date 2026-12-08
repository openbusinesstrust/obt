/**
 * DRAFT. The payment note (src/payment.mjs: one side's signed word on money of a deal; Part 11 clause 7.3, version 1,
 * draft) on its vectors (fixtures/payment-vectors.json): good notes, and broken notes for each code. Each expectation
 * is written by hand in the generator of the vectors (not published).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as payment from '../src/payment.mjs';
import * as got from '../src/got.mjs';
import { runCodeTable, runPaymentThrow, runPaymentVector } from './dealRunners.mjs';
import type { PaymentVector } from './dealRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/payment-vectors.json'), 'utf8')) as {
  codes: Record<string, string | null>; vectors: PaymentVector[]; throws: Array<{ name: string; note: unknown; options: unknown }>;
};

describe('🔴 DRAFT, the payment note: each vector gets its code', () => {
  it('each name once; every code of the check has a vector', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const codes = new Set(file.vectors.map((v) => v.expect.code));
    for (const code of Object.keys(payment.PAYMENT_CODES)) expect(codes, code).toContain(code);
  });
  it('the codes with their rows are the ones the vectors were written for: those of a got note for its form and its signer, and no_agreement and wrong_side (7-23)', () => {
    expect(runCodeTable(payment.PAYMENT_CODES, file.codes, 'PAYMENT_CODES')).toEqual([]);
    // Each code of the form and of the signer is a code of a got note. A got note's own rows (its step, its time) are not here.
    const ofGot = Object.keys(got.GOT_CODES).filter((c) => !['step_missing', 'note_of_another', 'wrong_parties', 'at_outside_call'].includes(c));
    expect(Object.keys(payment.PAYMENT_CODES).filter((c) => c !== 'no_agreement' && c !== 'wrong_side').sort()).toEqual(ofGot.sort());
    // 7-22: a `sent` note takes the act `pay` of a permit, a `taken` note the act `got`.
    expect([payment.PAY_ACT, got.GOT_ACT]).toEqual(['pay', 'got']);
    expect(Object.isFrozen(payment.PAYMENT_CODES)).toBe(true);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runPaymentVector(v, payment)).toEqual([]);
  });
  it.each(file.throws.map((t) => [t.name, t] as const))('the checker\'s own error, never an answer: %s', async (_name, t) => {
    expect(await runPaymentThrow(t, payment)).toEqual([]);
  });
  it('the types: a note that passes names its payload', async () => {
    const v = file.vectors[0]!;
    const r: payment.PaymentCheckResult = await payment.checkPayment(v.note, v.options as payment.PaymentCheckOptions);
    expect(r.ok && [r.payload.said, r.payload.means]).toEqual(['sent', 'bank_transfer']);
    const typ: 'obt-payment+jwt' = payment.PAYMENT_TYP;
    expect(typ).toBe('obt-payment+jwt');
  });
});
