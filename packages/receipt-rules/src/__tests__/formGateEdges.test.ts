/**
 * Part 3 OBT-RCP-5.1-12 (and Part 1 OBT-KEY-5.1-05, by 5.1-01): a rule reads a member only in its form. The edges of
 * the shared gate (formGate.ts): each claims set below already fails, and the lines
 * beside the one its form owns were said by rules that read a member out of its form.
 * - Claims that are no object, or an `obt` that is not there or is no object: no member of `obt` is read as absent.
 * - A date that 5.1-07 refuses in a decision: no later rule reads that decision (the decisions read as a whole and
 *   5.1-06 are taken after 5.1-07).
 * - A key's `checked`: an entry is read at its own place; a date that 5.1-04 refuses puts its entry out of its form,
 *   and the other entries are still read.
 * - A key's name or tax number that the schema refuses: no rule of the key reads it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkKeyClaims } from '../keyCheck.js';
import { checkReceiptClaims } from '../receiptCheck.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
/** The spec's folder `spec/<name>`: the first one with a vectors file, at most three folders down from the repository root. */
function specDir(name: string): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) {
      const candidate = path.join(dir, 'spec', name);
      if (fs.existsSync(path.join(candidate, 'vectors.json'))) return candidate;
    }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
      .map((e) => path.join(dir, e.name)));
  }
  throw new Error(`no spec/${name}/vectors.json under the repository`);
}
type Claims = { obt: Record<string, any> } & Record<string, unknown>;
const read = (name: string): Claims => JSON.parse(fs.readFileSync(path.join(specDir(name), 'example-claims.json'), 'utf8')) as Claims;
const KEY = read('business-key-v0');
const RECEIPT = read('receipt-v0');
const copy = <T>(value: T): T => structuredClone(value);
const onlySchema = (failures: string[]): void => {
  expect(failures.length).toBeGreaterThan(0);
  expect(failures.filter((f) => !f.startsWith('schema: '))).toEqual([]);
};

describe('claims, or an obt, that are not there or are no object: no member of obt is read as absent', () => {
  const noObt = (): unknown => { const k: Record<string, unknown> = copy(KEY); delete k.obt; return k; };
  it.each([
    ['{}', () => ({})], ['null', () => null], ['[]', () => []], ['5', () => 5], ['a key with no obt', noObt],
    ['obt 5', () => ({ ...copy(KEY), obt: 5 })], ['obt []', () => ({ ...copy(KEY), obt: [] })],
  ] as Array<[string, () => unknown]>)('%s: the schema alone speaks, issued or not', (_, claims) => {
    onlySchema(checkKeyClaims(claims(), { issued: true }).failures);
    onlySchema(checkKeyClaims(claims()).failures);
  });

  it('a receipt with no obt: the schema alone speaks', () => {
    const r: Record<string, unknown> = copy(RECEIPT);
    delete r.obt;
    onlySchema(checkReceiptClaims(r).failures);
  });

  it('a key with no obt: the top level is still read (a date out of order is still said)', () => {
    const k: Record<string, unknown> = copy(KEY);
    delete k.obt;
    k.nbf = (k.iat as number) + 1;
    expect(checkKeyClaims(k).failures).toContain('OBT-KEY-5.2-03: nbf must equal iat');
  });
});

describe('a decision with a day 5.1-07 refuses: no later rule reads it', () => {
  const LINE = 'OBT-RCP-5.1-07: 2025-13-45 is not a calendar date';
  const withBadDay = (): Claims => {
    const r = copy(RECEIPT);
    r.obt.decisions[0].law[0].consolidation = '02006L0112-20251345';
    return r;
  };
  it('the example is a receipt, and the day alone is said', () => {
    expect(checkReceiptClaims(RECEIPT)).toEqual({ ok: true, failures: [] });
    expect(checkReceiptClaims(withBadDay()).failures).toEqual([LINE]);
  });
  it.each([
    ['the sums (5.5-03)', (r: Claims) => { r.obt.document.net = '999.00'; r.obt.document.gross = '999.00'; }],
    ['the VAT number on the document (5.4-04)', (r: Claims) => { r.obt.seller.vat_id_on_document = false; }],
    ['the lines (5.5-02)', (r: Claims) => { r.obt.decisions[0].lines = [[1, 1]]; r.obt.document.line_count = 2; }],
    ['the code list (5.1-06)', (r: Claims) => { r.obt.decisions[0].vatex = 'VATEX-EU-ZZ'; }],
  ] as Array<[string, (r: Claims) => void]>)('%s: not read', (_, change) => {
    const r = withBadDay();
    change(r);
    expect(checkReceiptClaims(r).failures).toEqual([LINE]);
  });
});

describe('a key\'s checked: each entry at its own place', () => {
  const entries = Object.keys(KEY.obt.checked);
  // The entry is out of its form, so 5.5-01 does not read it. Its source and evidence are in their form, and the rules
  // on them still read them (5.1-12: of a member refused only inside, a rule reads a member in its form): the copied
  // entry is a country's, so its source and kind are not an LEI's.
  it('an entry the schema refuses inside, for a member the key does not state: 5.5-01 does not read it', () => {
    const k = copy(KEY);
    k.obt.checked['business.lei'] = { ...copy(k.obt.checked[entries[0]]), as_of: 'x' };
    expect(k.obt.business.lei).toBeUndefined();
    const { failures } = checkKeyClaims(k, { issued: true });
    expect(failures.some((f) => f.startsWith('schema: /obt/checked/business.lei/as_of '))).toBe(true);
    expect(failures.filter((f) => f.startsWith('OBT-KEY-5.5-01'))).toEqual([]);
  });
  it('a date 5.1-04 refuses: its line alone, and the entry is not read (5.5-01, 5.5-02)', () => {
    const k = copy(KEY);
    k.obt.checked[entries[0]].as_of = '2027-02-31';
    expect(checkKeyClaims(k, { issued: true }).failures).toEqual([`OBT-KEY-5.1-04: ${entries[0]}: as_of 2027-02-31 is not a real date`]);
  });
  it('a date 5.1-04 refuses hides no other entry\'s line', () => {
    const k = copy(KEY);
    k.obt.checked[entries[0]].as_of = '2027-02-31';
    delete k.obt.checked[entries[1]];
    expect(checkKeyClaims(k, { issued: true }).failures).toEqual([
      `OBT-KEY-5.1-04: ${entries[0]}: as_of 2027-02-31 is not a real date`, `OBT-KEY-5.5-01: ${entries[1]} has no entry in checked`,
    ]);
  });
  it('an entry the schema refuses inside hides no other entry\'s line', () => {
    const k = copy(KEY);
    k.obt.checked[entries[0]].as_of = 'x';
    delete k.obt.checked[entries[1]];
    const { failures } = checkKeyClaims(k, { issued: true });
    expect(failures.filter((f) => !f.startsWith('schema: '))).toEqual([`OBT-KEY-5.5-01: ${entries[1]} has no entry in checked`]);
  });
});

describe('a member of the key that the schema refuses: no rule of the key reads it', () => {
  it('a name with a control character, or a long name not in NFC: the schema alone speaks', () => {
    for (const name of ['\u0001Marta', `${'é'.repeat(101)}`]) {
      const k = copy(KEY);
      k.obt.business.name = name;
      onlySchema(checkKeyClaims(k, { issued: true }).failures);
    }
  });
  it('a company\'s tax number out of its form: its EUID is not held to it (Part 7 OBT-PT-6-02)', () => {
    const k = copy(KEY);
    Object.assign(k.obt.business, { legal_form: 'company', tax_id: 'PT500000001-', euid: 'PTIRNMJ.500000001' });
    const { failures } = checkKeyClaims(k, { issued: true });
    expect(failures.some((f) => f.startsWith('schema: /obt/business/tax_id'))).toBe(true);
    expect(failures.filter((f) => f.startsWith('OBT-PT-6-02'))).toEqual([]);
  });
});
