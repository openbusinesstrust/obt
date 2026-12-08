/**
 * DRAFT. Where a token payment of a deal may go (src/payTo.mjs: only to an account that the seller's holder key
 * signed) on its vectors (fixtures/pay-to-vectors.json): whole deals as the buyer's record.
 * Each expectation is written by hand in the generator of the vectors (not published).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as deal from '../src/deal.mjs';
import * as payTo from '../src/payTo.mjs';
import { runPayToVector, runBankPayToVector, runAccountDigest } from './dealRunners.mjs';
import type { BankPayToVector, AccountDigestRow } from './dealRunners.mjs';
import type { PayToVector } from './dealRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/pay-to-vectors.json'), 'utf8')) as { vectors: PayToVector[] };

describe('🔴 DRAFT, the pay-to check: each vector gets its answer', () => {
  it('each name once; every code of the check has a vector', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const codes = new Set(file.vectors.map((v) => v.expect.code));
    for (const code of payTo.PAY_TO_CODES) expect(codes, code).toContain(code);
  });
  it('an answer that pays is of an agreement that the record shows as made, never of one it cannot decide (7-12)', () => {
    const paid = file.vectors.filter((v) => v.expect.code === 'ok');
    expect(paid.length).toBeGreaterThan(5);
    expect(paid.filter((v) => v.expect.agreement !== 'made').map((v) => v.name)).toEqual([]);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runPayToVector(v, { ...deal, ...payTo })).toEqual([]);
  });
});

describe('🔴 DRAFT, the pay-to check: a bank account that the agreed terms name by its digest (Part 11 OBT-TRM-8.3-10)', () => {
  const more = file as unknown as { bank: BankPayToVector[]; account_digests: AccountDigestRow[]; account_digest_throws: AccountDigestRow[] };
  it('each name once; every code of the check has a vector', () => {
    expect(new Set(more.bank.map((v) => v.name)).size).toBe(more.bank.length);
    const codes = new Set(more.bank.map((v) => v.expect.code));
    for (const code of payTo.BANK_PAY_TO_CODES) expect(codes, code).toContain(code);
  });
  it('the lists of codes are frozen: no caller changes them', () => {
    expect(Object.isFrozen(payTo.BANK_PAY_TO_CODES)).toBe(true);
    expect(Object.isFrozen(payTo.PAY_TO_CODES)).toBe(true);
  });
  it.each(more.bank.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runBankPayToVector(v, { ...deal, ...payTo })).toEqual([]);
  });
  it.each(more.account_digests.map((r) => [r.name, r] as const))('the account digest: %s', async (_name, r) => {
    expect(await runAccountDigest(r, payTo)).toEqual([]);
  });
  it.each(more.account_digest_throws.map((r) => [r.name, r] as const))('the account digest, the caller\'s own error: %s', async (_name, r) => {
    expect(await runAccountDigest({ ...r, throws: true }, payTo)).toEqual([]);
  });
});
