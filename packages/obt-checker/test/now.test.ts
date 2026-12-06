/**
 * The time of a check (`options.now`) is a Date that holds a time, or it is left out for the clock.
 *
 * `new Date(undefined)`, `new Date('no date')` and `new Date(NaN)` are Dates that hold no time: a caller that reads a
 * missing field ("when did we get this step?") makes one. Every comparison with such a Date is false. Without the
 * guard a receipt whose seal was revoked, a permit with an expired status list and a permit before its `nbf` each
 * read `valid`. With it each check throws a TypeError: an input the check needs and does not get is never a verdict.
 *
 * Nothing is mocked: the vectors of the three checks go through the real checks.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { checkKey, checkReceipt, checkSignerNow, nowOf } from '../src/index.mjs';
import { checkPermit } from '../src/permit.mjs';
import type { PermitCheckOptions } from '../src/permit.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { checkPermitClaims } from '../rules/permit-rules.mjs';
import { readVectors, optionsOf, receiptOf, readKeyVectors, keyOptionsOf, keyOf, FIXTURES } from './vectorOptions.mjs';

/** A value a caller may hand in as `now` by mistake. The checks take a Date only. */
const asNow = (value: unknown): Date => value as Date;
const NO_TIME: Array<[string, Date]> = [
  ['new Date(NaN)', new Date(NaN)],
  ['new Date(undefined)', new Date(undefined as unknown as number)],
  ['new Date("no date")', new Date('no date')],
];
const NO_DATE: Array<[string, Date]> = [
  ['a number of seconds', asNow(1801483200)],
  ['a number of milliseconds', asNow(1801483200000)],
  ['an ISO text', asNow('2027-02-01T12:00:00Z')],
  ['an object with getTime', asNow({ getTime: () => 1801483200000 })],
  ['NaN', asNow(Number.NaN)],
  ['false', asNow(false)],
];

interface ReceiptVector { name: string; receipt: string; expect: { verdict: string } }
interface KeyVector { name: string; key: string; expect: { verdict: string } }
interface PermitVector {
  name: string; permit: string; expect: { verdict: string };
  options: { now: string; key?: PermitCheckOptions['key']; type_metadata_b64url?: string; status_lists: Record<string, string | null>; no_claims_rules?: boolean; act?: string };
}
const receipts = readVectors() as { defaults: Record<string, unknown>; vectors: ReceiptVector[] };
const keys = readKeyVectors() as { defaults: Record<string, unknown>; vectors: KeyVector[] };
const permits = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'permit-vectors.json'), 'utf8')) as { vectors: PermitVector[] };
const named = <V extends { name: string }>(vectors: V[], name: string): V => {
  const v = vectors.find((x) => x.name === name);
  if (!v) throw new Error(`no vector "${name}"`);
  return v;
};
const receiptOptions = (v: ReceiptVector) => optionsOf(v, receipts.defaults, checkReceiptClaims);
const keyOptions = (v: KeyVector) => keyOptionsOf(v, keys.defaults, checkKeyClaims);
function permitOptions(v: PermitVector): PermitCheckOptions {
  const o = v.options;
  const options: PermitCheckOptions = { now: new Date(o.now), key: o.key, act: o.act, fetchStatusList: async (uri: string) => o.status_lists[uri] ?? null };
  if (!o.no_claims_rules) options.checkClaims = checkPermitClaims;
  if (o.type_metadata_b64url !== undefined) options.typeMetadata = Uint8Array.from(Buffer.from(o.type_metadata_b64url, 'base64url'));
  return options;
}

describe('🔴 the time of a check is a Date that holds a time: a Date of no time is a TypeError, never a verdict', () => {
  const revoked = named(receipts.vectors, 'a key compromise from before the stamp');
  const expiredList = named(permits.vectors, 'an expired status list');
  const beforeNbf = named(permits.vectors, 'before nbf');
  const validKey = named(keys.vectors, keys.vectors.find((v) => v.expect.verdict === 'valid')!.name);

  it('the three vectors this test is about are refused at their own time', async () => {
    expect((await checkReceipt(receiptOf(revoked), receiptOptions(revoked))).verdict).toBe('not_valid');
    expect((await checkPermit(expiredList.permit, permitOptions(expiredList))).verdict).toBe('do_not_rely');
    expect((await checkPermit(beforeNbf.permit, permitOptions(beforeNbf))).verdict).toBe('not_valid');
  });

  it.each(NO_TIME)('%s: a receipt whose seal was revoked, a permit with an expired list and a permit before its nbf do not read valid', async (_what, now) => {
    await expect(checkReceipt(receiptOf(revoked), { ...receiptOptions(revoked), now })).rejects.toThrow(TypeError);
    await expect(checkPermit(expiredList.permit, { ...permitOptions(expiredList), now })).rejects.toThrow(TypeError);
    await expect(checkPermit(beforeNbf.permit, { ...permitOptions(beforeNbf), now })).rejects.toThrow(TypeError);
    await expect(checkKey(keyOf(validKey), { ...keyOptions(validKey), now })).rejects.toThrow(TypeError);
    await expect(checkSignerNow(['MIIB'], { now })).rejects.toThrow(TypeError);
  });

  it.each(NO_DATE)('%s is no Date: each check throws a TypeError', async (_what, now) => {
    await expect(checkReceipt(receiptOf(revoked), { ...receiptOptions(revoked), now })).rejects.toThrow(TypeError);
    await expect(checkPermit(expiredList.permit, { ...permitOptions(expiredList), now })).rejects.toThrow(TypeError);
    await expect(checkKey(keyOf(validKey), { ...keyOptions(validKey), now })).rejects.toThrow(TypeError);
    await expect(checkSignerNow(['MIIB'], { now })).rejects.toThrow(TypeError);
  });

  it('no vector of the three files reads valid with a Date of no time: each call throws', async () => {
    const now = new Date(NaN);
    const answers: string[] = [];
    const run = async (name: string, call: () => Promise<{ verdict: string }>): Promise<void> => {
      try { answers.push(`${name}: ${(await call()).verdict}`); } catch (e) { if (!(e instanceof TypeError)) answers.push(`${name}: threw ${String(e)}`); }
    };
    for (const v of receipts.vectors) await run(v.name, () => checkReceipt(receiptOf(v), { ...receiptOptions(v), now }));
    for (const v of keys.vectors) await run(v.name, () => checkKey(keyOf(v), { ...keyOptions(v), now }));
    for (const v of permits.vectors) await run(v.name, () => checkPermit(v.permit, { ...permitOptions(v), now }));
    expect(answers).toEqual([]);
  });

  it('a Date that holds a time is given back as it is, and no `now` is the clock', () => {
    const at = new Date('2027-02-01T12:00:00Z');
    expect(nowOf({ now: at })).toBe(at);
    expect(nowOf({ now: new Date(0) }).getTime()).toBe(0);
    const before = Date.now();
    const clock = nowOf({}).getTime();
    expect(clock).toBeGreaterThanOrEqual(before);
    expect(clock).toBeLessThanOrEqual(Date.now());
  });
});
