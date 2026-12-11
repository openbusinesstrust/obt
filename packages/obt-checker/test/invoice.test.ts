/**
 * DRAFT. An invoice held against the agreement of a deal (src/invoice.mjs) on its vectors
 * (fixtures/invoice-vectors.json): one good case and one broken case for each code.
 * Each expectation is written by hand in the generator of the vectors (not published).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as invoice from '../src/invoice.mjs';
import type { InvoiceMatchOptions } from '../src/invoice.mjs';
import { runInvoiceVector } from './dealRunners.mjs';
import type { InvoiceVector } from './dealRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/invoice-vectors.json'), 'utf8')) as { vectors: InvoiceVector[] };

describe('🔴 DRAFT, the invoice of a deal: each vector gets its code', () => {
  it('each name once; every code of the check has a vector', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const codes = new Set(file.vectors.map((v) => v.expect.code));
    for (const code of invoice.INVOICE_CODES) expect(codes, code).toContain(code);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', (_name, v) => {
    expect(runInvoiceVector(v, invoice)).toEqual([]);
  });
  it('🔴 the agreed terms given as a payload as signed get no answer (a TypeError), never "ok" for an invoice that differs', () => {
    const v = file.vectors.find((x) => x.expect.code === 'wrong_currency');
    if (!v) throw new Error('the file has an invoice in another currency');
    const o = v.options as unknown as InvoiceMatchOptions;
    expect(invoice.matchInvoice(o).code).toBe('wrong_currency');
    const { iat, ...own } = o.terms;
    expect(() => invoice.matchInvoice({ ...o, terms: { iat, obt: own } })).toThrow(TypeError);
  });
  it('🔴 a seller that renewed its key is the deal\'s seller only when the record names the two keys as one business (8.7-06)', () => {
    const named = (name: string) => { const v = file.vectors.find((x) => x.name === name); if (!v) throw new Error(`no vector "${name}"`); return v; };
    // A vector's options are a record of JSON: the cases below hold it as the function's options.
    const renewed = { options: named('the seller renewed its key, and the record names the two keys as one business').options as unknown as InvoiceMatchOptions };
    expect(invoice.matchInvoice(renewed.options).code).toBe('ok');
    expect(invoice.matchInvoice({ ...renewed.options, sameBusiness: undefined }).code).toBe('key_of_another');
    expect(invoice.matchInvoice({ ...renewed.options, sameBusiness: [] }).code).toBe('key_of_another');
    // The groups are the caller's record: a form that is no list of groups is the caller's fault.
    for (const bad of ['x', [renewed.options.seller], [[7]], null]) expect(() => invoice.matchInvoice({ ...renewed.options, sameBusiness: bad as never }), JSON.stringify(bad)).toThrow(TypeError);
    // 🔴 A group joins key digests only. A key digest left out, or a text that is none, is no key of the seller's
    // business: not by a hole in a group (`includes(undefined)` finds a hole), not by an empty text in it.
    const o = renewed.options;
    const holed = [o.seller, 'x']; delete holed[1];
    expect(() => invoice.matchInvoice({ ...o, keyDigest: undefined, sameBusiness: [holed] }), 'a group with a hole').toThrow(TypeError);
    expect(invoice.matchInvoice({ ...o, keyDigest: undefined, sameBusiness: [[o.seller, 'undefined']] }).code).toBe('key_of_another');
    expect(invoice.matchInvoice({ ...o, keyDigest: '', sameBusiness: [['', o.seller]] }).code).toBe('key_of_another');
  });
  it('🔴 DRAFT, 8.3-07, 8.3-09: the caller\'s own words of the account and of the buyer are in their form; only `bound: true` says that the binding passed', () => {
    const v = file.vectors.find((x) => x.name === 'an invoice of the deal\'s seller that names the agreement');
    if (!v) throw new Error('no base vector');
    const o = v.options as unknown as InvoiceMatchOptions;
    // Whether a person approves rests on these two: a value that is no true or false is the caller's fault.
    for (const bad of ['yes', 'true', 1, 0, null]) {
      expect(() => invoice.matchInvoice({ ...o, paidBefore: bad as never }), `paidBefore ${JSON.stringify(bad)}`).toThrow(TypeError);
      expect(() => invoice.matchInvoice({ ...o, accountByHolder: bad as never }), `accountByHolder ${JSON.stringify(bad)}`).toThrow(TypeError);
    }
    // `buyer` is the key digest of the deal's buyer, or it is left out.
    for (const bad of ['the buyer', '', 7, null]) expect(() => invoice.matchInvoice({ ...o, buyer: bad as never }), `buyer ${JSON.stringify(bad)}`).toThrow(TypeError);
    // `bound`: no value throws, and only `true` passes.
    for (const notBound of [false, undefined, null, 1, 'true', {}]) expect(invoice.matchInvoice({ ...o, bound: notBound as never }).code, `bound ${JSON.stringify(notBound)}`).toBe('not_bound');
    expect(invoice.matchInvoice({ ...o, bound: true }).code).toBe('ok');
  });
  it('🔴 named is one text or a list of 1 to 2 texts (BT-12, BT-13 as read); the receipt\'s deal_steps is read only as a list of texts (8.3-09)', () => {
    const named = (name: string) => { const v = file.vectors.find((x) => x.name === name); if (!v) throw new Error(`no vector "${name}"`); return v.options as unknown as InvoiceMatchOptions; };
    const o = named('an invoice of the deal\'s seller that names the agreement');
    const other = `sha256:${'b'.repeat(43)}`;
    // What the caller read is the caller's own value: a form that is none of the three is the caller's fault.
    const holed = [o.agreement, 'x']; delete holed[1];
    for (const bad of [[], [o.agreement, 'PO-1', 'C-2'], [o.agreement, 7], holed, 7, null, { 0: o.agreement }]) {
      expect(() => invoice.matchInvoice({ ...o, named: bad as never }), JSON.stringify(bad)).toThrow(TypeError);
    }
    expect(invoice.matchInvoice({ ...o, named: [o.agreement] }).code).toBe('ok');
    // The receipt's list is the issuer's sealed claim: one that is no list of texts is not read, and never throws.
    const withList = (deal_steps: unknown, read?: string | string[]) => invoice.matchInvoice({ ...o, named: read, receipt: { ...o.receipt, document: { ...o.receipt?.document, deal_steps: deal_steps as never } } }).code;
    const holedList = [o.agreement, 'x']; delete holedList[1];
    for (const notRead of ['x', 7, null, { 0: o.agreement }, [o.agreement, 7], holedList]) {
      expect(withList(notRead), JSON.stringify(notRead)).toBe('names_no_agreement');
      expect(withList(notRead, o.agreement), JSON.stringify(notRead)).toBe('ok');
    }
    // A step digest the invoice names is in the receipt's list; a text that is no step digest is not held to it.
    expect(withList([o.agreement], other)).toBe('names_differ');
    expect(withList([o.agreement], [o.agreement, other])).toBe('names_differ');
    expect(withList([o.agreement], ['PO-2027-0042', 'C-77'])).toBe('ok');
    expect(withList([o.agreement, other], [other, o.agreement])).toBe('ok');
    expect(withList([other])).toBe('names_another');
    // The other checks come after it as before: the seller, the currency.
    expect(invoice.matchInvoice({ ...o, named: undefined, receipt: { document: { ...o.receipt?.document, deal_steps: [o.agreement], currency: 'USD' }, seller: o.receipt?.seller } }).code).toBe('wrong_currency');
  });
});
