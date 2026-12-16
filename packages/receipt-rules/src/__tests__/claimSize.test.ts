/**
 * OBT Part 6 OBT-CHK-5.2-04: the rules read at most MAX_CLAIM_VALUES values of one document's claims. A larger input,
 * which anyone can make (thousands of names in one object the schema refuses), is refused before the schema runs: the
 * schema's check of such an object costs about the square of its members (40,000 names: seconds). Under the bound,
 * the key rules ask "is this member in its form" in one lookup, so a key near the bound is answered at once too.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkKeyClaims } from '../keyCheck.js';
import { checkReceiptClaims } from '../receiptCheck.js';
import { checkPermitClaims } from '../permitCheck.js';
import { checkStepClaims } from '../stepCheck.js';
import { checkPartNoteClaims, checkPartsFile } from '../partCheck.js';
import { checkRecordEntryData } from '../mandateCheck.js';
import { MAX_CLAIM_VALUES, MAX_OBJECT_MEMBERS, MAX_FAILURES_LISTED, MAX_RECEIPT_CLAIM_VALUES, TOO_MANY_RECEIPT_VALUES, TOO_MANY_VALUES, listedFailures, tooManyValues } from '../claimSize.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
/** The spec's `business-key-v0` folder: the first `spec/business-key-v0` with a vectors file, at most three folders down. */
function keySpecDir(): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) {
      const candidate = path.join(dir, 'spec', 'business-key-v0');
      if (fs.existsSync(path.join(candidate, 'vectors.json'))) return candidate;
    }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
      .map((e) => path.join(dir, e.name)));
  }
  throw new Error('no spec/business-key-v0/vectors.json under the repository');
}
const receipts = JSON.parse(fs.readFileSync(path.join(keySpecDir(), '../receipt-v0/vectors.json'), 'utf8')) as { valid: { claims: unknown }[] };
const keys = JSON.parse(fs.readFileSync(path.join(keySpecDir(), 'vectors.json'), 'utf8')) as { valid: { claims: { obt: { checked: Record<string, unknown> } } }[] };
const countOf = (v: unknown): number => (v !== null && typeof v === 'object' ? 1 + Object.values(v as object).reduce((n: number, c) => n + countOf(c), 0) : 1);

describe('the rules read at most MAX_CLAIM_VALUES values of one document', () => {
  it('tooManyValues counts every value, the outer one too, and says so only past the bound', () => {
    expect(MAX_CLAIM_VALUES).toBe(10_000);
    expect([tooManyValues(1, 1), tooManyValues([1], 1), tooManyValues([1], 2), tooManyValues({ a: [1, { b: null }] }, 5), tooManyValues({ a: [1, { b: null }] }, 4)])
      .toEqual([false, true, false, false, true]);
    expect(tooManyValues(new Array(MAX_CLAIM_VALUES - 1).fill(0))).toBe(false);
    expect(tooManyValues(new Array(MAX_CLAIM_VALUES).fill(0))).toBe(true);
  });

  it('each check refuses a larger input with the bound\'s words alone, before the schema runs, at once', () => {
    // More values than the bound, in objects that each stay under the bound of an object's members (1,024).
    const wide = (objects: number): unknown => ({ obt: Object.fromEntries(Array.from({ length: objects }, (_, o) => [`zz${o}`, Object.fromEntries(Array.from({ length: 1_000 }, (_unused, i) => [`m${i}`, 0]))])) });
    const big = wide(40);
    const t0 = performance.now();
    for (const r of [checkKeyClaims(big), checkPermitClaims(big), checkStepClaims(big), checkPartNoteClaims(big), checkPartsFile(big)]) {
      expect(r).toEqual({ ok: false, failures: [TOO_MANY_VALUES] });
    }
    // A receipt has its own bound: 40,000 values are read (the schema refuses them), more than 100,000 are not.
    expect(MAX_RECEIPT_CLAIM_VALUES).toBe(100_000);
    expect(checkReceiptClaims(big).failures).not.toContain(TOO_MANY_RECEIPT_VALUES);
    const huge = wide(120);
    expect(checkReceiptClaims(huge)).toEqual({ ok: false, failures: [TOO_MANY_RECEIPT_VALUES] });
    expect(performance.now() - t0).toBeLessThan(2500);
  });

  it('an answer lists at most MAX_FAILURES_LISTED failures, in their order, then how many more there were', () => {
    expect(MAX_FAILURES_LISTED).toBe(64);
    expect(listedFailures(['R: one'])).toEqual(['R: one']);
    const many = Array.from({ length: 100 }, (_, i) => `R: ${i}`);
    expect(listedFailures(many)).toEqual([...many.slice(0, 64), 'OBT-CHK-5.2-04: 36 more failures, not listed']);
    expect(listedFailures(many.slice(0, 65)).at(-1)).toBe('OBT-CHK-5.2-04: 1 more failure, not listed');
    // A record entry (no value bound: a mandate export may hold a whole log) with 5,000 members the schema refuses.
    const entry = Object.fromEntries(Array.from({ length: 5_000 }, (_, i) => [`zz${i}`, 0]));
    const r = checkRecordEntryData(entry);
    expect(r.ok).toBe(false);
    expect(r.failures).toHaveLength(MAX_FAILURES_LISTED + 1);
    expect(r.failures.at(-1)).toMatch(/^OBT-CHK-5\.2-04: \d+ more failures, not listed$/);
  });

  it('a receipt of a few values that claims a billion lines, or a million with none covered, is answered at once and in few lines', () => {
    const receipt = (lineCount: number, lines: unknown) => {
      const c = structuredClone(receipts.valid[0].claims) as { obt: { document: { line_count: number }; decisions: Array<{ lines: unknown }> } };
      c.obt.document.line_count = lineCount;
      for (const d of c.obt.decisions) d.lines = lines;
      return c;
    };
    for (const [count, lines] of [[1e9, [[1, 1]]], [1e6, [[1, 1]]], [5, [[1, 1e9]]]] as const) {
      const t0 = performance.now();
      const r = checkReceiptClaims(receipt(count, lines));
      expect(performance.now() - t0, `${count}`).toBeLessThan(2500);
      expect(r.ok).toBe(false);
      expect(r.failures.length, `${count}`).toBeLessThanOrEqual(MAX_FAILURES_LISTED + 1);
    }
    // The million lines with none covered: the first lines named, then one line that counts the rest.
    expect(checkReceiptClaims(receipt(1e6, [[1, 1]])).failures.join(' ')).toMatch(/more lines have no decision|more failures?, not listed/);
  });

  it('a key with as many names in checked as one object may hold, all refused by the schema, is read and answered in time', () => {
    const claims = structuredClone(keys.valid[0].claims);
    const room = MAX_OBJECT_MEMBERS - Object.keys(claims.obt.checked).length;
    for (let i = 0; i < room; i += 1) claims.obt.checked[`zz${i}`] = 0;
    expect(Object.keys(claims.obt.checked)).toHaveLength(MAX_OBJECT_MEMBERS);
    expect(countOf(claims)).toBeLessThan(MAX_CLAIM_VALUES);
    const t0 = performance.now();
    const r = checkKeyClaims(claims);
    expect(performance.now() - t0).toBeLessThan(2500);
    expect(r.ok).toBe(false);
    expect(r.failures).not.toContain(TOO_MANY_VALUES);
  });
});
