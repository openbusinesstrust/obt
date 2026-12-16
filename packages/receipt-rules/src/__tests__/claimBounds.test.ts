/**
 * OBT Part 6 OBT-CHK-5.2-04: a checker bounds what it reads. Beside the count of values, the claims of one document
 * hold at most 1,024 entries in one list, 1,024 members in one object, 1,048,576 characters in all their texts and
 * member names together, and 64 objects and lists one in another (Part 0 clause 9.1). A larger input is refused
 * before the schema runs, with the bound's words alone. This file holds three things:
 *   1. Each bound at its edge, and each check that bounds its claims.
 *   2. No value ends the receipt check or the key check with an error ("Never throws").
 *   3. The worst receipts inside the bounds are answered in under three seconds, on a slow machine too.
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
import {
  MAX_CLAIM_CHARACTERS, MAX_CLAIM_DEPTH, MAX_CLAIM_VALUES, MAX_LIST_ENTRIES, MAX_OBJECT_MEMBERS, MAX_RECEIPT_CLAIM_VALUES,
  TOO_DEEP, TOO_MANY_CHARACTERS, TOO_MANY_ENTRIES, TOO_MANY_MEMBERS, TOO_MANY_RECEIPT_VALUES, TOO_MANY_VALUES, tooLargeToRead,
} from '../claimSize.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
function specDir(name: string): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) { const d = path.join(dir, 'spec', name); if (fs.existsSync(path.join(d, 'vectors.json'))) return d; }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules').map((e) => path.join(dir, e.name)));
  }
  throw new Error(`no spec/${name}/vectors.json under the repository`);
}
type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
interface Decision { [k: string]: Json }
interface Receipt { [k: string]: Json; obt: { [k: string]: Json; decisions: Decision[]; checks: Json[]; document: { [k: string]: Json }; pt: { [k: string]: Json } } }
const RECEIPT = (JSON.parse(fs.readFileSync(path.join(specDir('receipt-v0'), 'vectors.json'), 'utf8')) as { valid: Array<{ claims: Receipt }> }).valid[0].claims;
const KEY = (JSON.parse(fs.readFileSync(path.join(specDir('business-key-v0'), 'vectors.json'), 'utf8')) as { valid: Array<{ claims: { [k: string]: Json } }> }).valid[0].claims;
const receipt = (): Receipt => structuredClone(RECEIPT);
const fill = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
/** A list in a list, `levels` deep around a 0 (the outer list is level 1). */
function nested(levels: number): Json {
  let v: Json = 0;
  for (let i = 0; i < levels; i += 1) v = [v];
  return v;
}
/** The time of the fastest of three runs, in milliseconds: one slow run on a busy machine says nothing. */
function fastestOf3<T>(run: () => T): { ms: number; value: T } {
  let best = Infinity;
  let value = run();
  for (let i = 0; i < 3; i += 1) {
    const start = performance.now();
    value = run();
    best = Math.min(best, performance.now() - start);
  }
  return { ms: best, value };
}

describe('OBT-CHK-5.2-04: the bounds of what a check reads of the claims', () => {
  it('each bound at its edge: what is at the bound is read, one more is not', () => {
    expect([MAX_LIST_ENTRIES, MAX_OBJECT_MEMBERS, MAX_CLAIM_CHARACTERS, MAX_CLAIM_DEPTH, MAX_CLAIM_VALUES, MAX_RECEIPT_CLAIM_VALUES]).toEqual([1_024, 1_024, 1_048_576, 64, 10_000, 100_000]);
    // The entries of one list; the members of one object.
    expect(tooLargeToRead({ a: fill(MAX_LIST_ENTRIES, () => 0) })).toBeNull();
    expect(tooLargeToRead({ a: fill(MAX_LIST_ENTRIES + 1, () => 0) })).toBe(TOO_MANY_ENTRIES);
    expect(tooLargeToRead({ a: Object.fromEntries(fill(MAX_OBJECT_MEMBERS, (i) => [`m${i}`, 0])) })).toBeNull();
    expect(tooLargeToRead({ a: Object.fromEntries(fill(MAX_OBJECT_MEMBERS + 1, (i) => [`m${i}`, 0])) })).toBe(TOO_MANY_MEMBERS);
    // The characters of all texts and member names together: one text, many texts, a name.
    expect(tooLargeToRead({ a: 'x'.repeat(MAX_CLAIM_CHARACTERS - 1) })).toBeNull(); // the name `a` is one character
    expect(tooLargeToRead({ a: 'x'.repeat(MAX_CLAIM_CHARACTERS) })).toBe(TOO_MANY_CHARACTERS);
    expect(tooLargeToRead(fill(1_024, () => 'x'.repeat(1_024)))).toBeNull();
    expect(tooLargeToRead([...fill(1_023, () => 'x'.repeat(1_024)), 'x'.repeat(1_025)])).toBe(TOO_MANY_CHARACTERS);
    expect(tooLargeToRead({ ['n'.repeat(MAX_CLAIM_CHARACTERS)]: 0 })).toBeNull();
    expect(tooLargeToRead({ ['n'.repeat(MAX_CLAIM_CHARACTERS + 1)]: 0 })).toBe(TOO_MANY_CHARACTERS);
    // The depth: 64 objects and lists one in another (the outer value is 1), as Part 0 clause 9.1 has it.
    expect(tooLargeToRead(nested(MAX_CLAIM_DEPTH))).toBeNull();
    expect(tooLargeToRead(nested(MAX_CLAIM_DEPTH + 1))).toBe(TOO_DEEP);
    expect(tooLargeToRead({ a: { b: nested(MAX_CLAIM_DEPTH - 2) } })).toBeNull();
    expect(tooLargeToRead({ a: { b: nested(MAX_CLAIM_DEPTH - 1) } })).toBe(TOO_DEEP);
    expect(tooLargeToRead(nested(20_000))).toBe(TOO_DEEP);
    // The count of values, with its own number for a receipt: 10 lists of 1,000 values are 10,011 values.
    const many = (lists: number): Json => fill(lists, () => fill(1_000, () => 0));
    expect(tooLargeToRead(many(9))).toBeNull();
    expect(tooLargeToRead(many(10))).toBe(TOO_MANY_VALUES);
    expect(tooLargeToRead(many(10), MAX_RECEIPT_CLAIM_VALUES)).toBeNull();
    expect(tooLargeToRead(fill(100, () => many(1)), MAX_RECEIPT_CLAIM_VALUES)).toBe(TOO_MANY_RECEIPT_VALUES);
    // What is no object, list or text is one value: it meets no bound.
    for (const v of [null, true, 7, 0.5, undefined]) expect(tooLargeToRead(v)).toBeNull();
  });

  it('each check that bounds its claims refuses a larger input with the bound\'s words alone, at once', () => {
    const inputs: Array<[string, unknown]> = [
      [TOO_MANY_ENTRIES, { obt: { a: fill(MAX_LIST_ENTRIES + 1, () => ({})) } }],
      [TOO_MANY_MEMBERS, { obt: Object.fromEntries(fill(40_000, (i) => [`zz${i}`, 0])) }],
      [TOO_MANY_CHARACTERS, { obt: { a: 'x'.repeat(2_400_000) } }],
      [TOO_DEEP, { obt: nested(20_000) }],
    ];
    const start = performance.now();
    for (const [line, input] of inputs) {
      for (const check of [checkReceiptClaims, checkKeyClaims, checkPermitClaims, checkStepClaims, checkPartNoteClaims, checkPartsFile]) {
        expect(check(input), `${check.name}: ${line}`).toEqual({ ok: false, failures: [line] });
      }
    }
    expect(performance.now() - start).toBeLessThan(2_500);
  });

  it('no value ends the receipt check or the key check with an error', () => {
    // Two entries that an equality of the schema's own code cannot compare (a list that holds no two equal entries).
    for (const member of ['toString', 'valueOf']) {
      for (const where of ['conditions', 'kinds'] as const) {
        const claims = receipt();
        const two: Json[] = [{ [member]: 0 }, { [member]: 0 }];
        if (where === 'conditions') claims.obt.decisions[0].conditions = two;
        else claims.obt.decisions[0].place_of_supply = { ...(claims.obt.decisions[0].place_of_supply as { [k: string]: Json }), location_evidence: { kinds: two } };
        const r = checkReceiptClaims(claims);
        expect(r.ok, `${where}: ${member}`).toBe(false);
        expect(r.failures.every((f) => f.startsWith('schema:') || f === 'OBT-RCP-5.1-01: the claims cannot be read by the schema'), `${where}: ${member}`).toBe(true);
      }
    }
    // A value nested ten thousand deep; a text of millions of characters, at each place of a text.
    const deep = receipt();
    deep.obt.decisions[0].conditions = [nested(20_000), nested(20_000)];
    expect(checkReceiptClaims(deep)).toEqual({ ok: false, failures: [TOO_DEEP] });
    for (const place of [['obt', 'document', 'address'], ['obt', 'document', 'number'], ['obt', 'assurance', 'terms'], ['status', 'status_list', 'uri'], ['iss']]) {
      const long = receipt();
      let at = long as unknown as { [k: string]: Json };
      for (const name of place.slice(0, -1)) at = (at[name] ??= {}) as { [k: string]: Json };
      at[place.at(-1) as string] = 'x'.repeat(2_396_750);
      expect(checkReceiptClaims(long), place.join('/')).toEqual({ ok: false, failures: [TOO_MANY_CHARACTERS] });
    }
    // Values that are no JSON text, and names that an object of a program has of its own: an answer, never an error.
    const odd: unknown[] = [undefined, () => 0, Symbol('s'), 10n, new Date(0), new Map(), /x/, Object.create({ obt: {} }), { obt: undefined }, { obt: [undefined, , 1] },
      { obt: { constructor: 0, __proto__: null, hasOwnProperty: 1, toString: 0, valueOf: 0 } }, { toString: 0, valueOf: 0 }, [{ toString: 0 }, { toString: 0 }]];
    for (const value of odd) {
      for (const check of [checkReceiptClaims, checkKeyClaims]) {
        const r = check(value);
        expect(r.ok, `${check.name}: ${String(typeof value)}`).toBe(false);
        expect(r.failures.length).toBeGreaterThan(0);
      }
    }
    const key = structuredClone(KEY) as { [k: string]: Json };
    (key.obt as { [k: string]: Json }).business = { toString: 0, valueOf: 0 };
    expect(checkKeyClaims(key).ok).toBe(false);
  });

  it('no value ends the permit check or the step check with an error: the same two entries in each list that holds no two equal ones', () => {
    // As JSON.parse gives them: a member named toString is the object's own, and the schema's equality cannot compare them.
    const two = (): Json => JSON.parse('[{"toString":0},{"toString":0}]') as Json;
    const cases: Array<[string, (v: unknown) => { ok: boolean; failures: string[] }, unknown, string]> = [
      ['permit acts', checkPermitClaims as (v: unknown) => { ok: boolean; failures: string[] }, { obt: { acts: two() } }, 'OBT-PMT-5.1-01'],
      ['step payment_methods', checkStepClaims as (v: unknown) => { ok: boolean; failures: string[] }, { obt: { payment_methods: two() } }, 'OBT-TRM-9-02'],
      ['step settles', checkStepClaims as (v: unknown) => { ok: boolean; failures: string[] }, { obt: { settles: two() } }, 'OBT-TRM-9-02'],
      ['step parts', checkStepClaims as (v: unknown) => { ok: boolean; failures: string[] }, { obt: { parts: two() } }, 'OBT-TRM-9-02'],
    ];
    for (const [where, check, value, code] of cases) {
      const r = check(value);
      expect(r.ok, where).toBe(false);
      expect(r.failures.every((f) => f.startsWith('schema:') || f === `${code}: the claims cannot be read by the schema`), `${where}: ${r.failures.join(' | ')}`).toBe(true);
    }
  });

  it('the worst receipts inside the bounds are answered in under three seconds', () => {
    const decision = (): Decision => structuredClone(RECEIPT.obt.decisions[0]);
    const worst: Array<[string, () => Receipt]> = [
      ['as many decisions as one list holds, none an object of a decision', () => { const c = receipt(); c.obt.decisions = fill(MAX_LIST_ENTRIES, () => ({})); return c; }],
      ['the same, and as many checks', () => { const c = receipt(); c.obt.decisions = fill(MAX_LIST_ENTRIES, () => ({})); c.obt.checks = fill(MAX_LIST_ENTRIES, () => ({})); return c; }],
      ['as many decisions as one list holds, each with a law of 90 numbers', () => { const c = receipt(); c.obt.decisions = fill(MAX_LIST_ENTRIES, () => ({ law: fill(90, () => 7) })); return c; }],
      ['90 decisions, each with as many different conditions as one list holds', () => { const c = receipt(); c.obt.decisions = fill(90, (d) => ({ ...decision(), conditions: fill(MAX_LIST_ENTRIES, (i) => d * 100_000 + i) })); return c; }],
      ['40 decisions, each with as many different kinds of evidence as one list holds, each an object', () => {
        const c = receipt();
        c.obt.decisions = fill(40, (d) => ({ ...decision(), place_of_supply: { ...(decision().place_of_supply as { [k: string]: Json }), location_evidence: { kinds: fill(MAX_LIST_ENTRIES, (i) => ({ a: d * 100_000 + i })) } } }));
        return c;
      }],
      ['as many checks as one list holds, each with every member out of its form', () => { const c = receipt(); c.obt.checks = fill(MAX_LIST_ENTRIES, () => ({ what: 7, by: 7, time: 7, result: {}, source: 7, x: 1, y: 2, z: 3 })); return c; }],
      ['a country block with as many members as one object holds, each name out of its form', () => { const c = receipt(); for (let i = 0; c.obt.pt && Object.keys(c.obt.pt).length < MAX_OBJECT_MEMBERS; i += 1) c.obt.pt[`Member-${i}`] = 1; return c; }],
      ['as much text as the claims hold, in one text of the document', () => { const c = receipt(); c.obt.document.address = 'a '.repeat((MAX_CLAIM_CHARACTERS - 40_000) / 2); return c; }],
    ];
    for (const [name, make] of worst) {
      const claims = make();
      expect(tooLargeToRead(claims, MAX_RECEIPT_CLAIM_VALUES), name).toBeNull(); // inside every bound: the schema reads it
      const run = fastestOf3(() => checkReceiptClaims(claims));
      expect(run.value.ok, name).toBe(false);
      expect(run.value.failures[0], name).toMatch(/^schema: /);
      // The slowest, 40 lists of 1,024 different objects (the schema compares each pair of a list), took 0.44 s on the
      // editors' machine and 1.02 s on GitHub's runner (16 December 2026), where a limit of one second failed. A check
      // that grew faster than these bounds allow would take far longer than three seconds.
      expect(run.ms, name).toBeLessThan(3_000);
    }
  }, 120_000);
});
