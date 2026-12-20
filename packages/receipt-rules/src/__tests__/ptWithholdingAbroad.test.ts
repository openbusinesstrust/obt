/**
 * OBT Part 7, Annex PT, clause 4 for a seller not established in Portugal (OBT-PT-4-02 to 4-07): the rates of a final
 * withholding (CIRC Art. 94.º n.º 3 b), n.º 5, Art. 87.º n.º 4), the reliefs in part (CIRC Art. 98.º n.º 1, CIRS Art.
 * 101.º-C n.º 1) and the twin that holds them. The vectors hold the cases a checker must agree on; this file holds what
 * the annex leaves open (the list of territories of Art. 87.º n.º 4 i) is not read) and the twin's own consistency.
 * The example is the Portuguese example receipt, its seller moved to Italy (a State with no annex): a service to a
 * Portuguese business, the place Portugal (Directive Art. 44), the customer liable (Art. 196), Italy governing the
 * invoice (Art. 219a(2)(a)(i)). IT12345678901 is a placeholder of the form of an Italian VAT number.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims, RECEIPT_ANNEXES } from '../receiptCheck.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
/** The spec's `receipt-v0` folder: the first `spec/receipt-v0` with a vectors file, at most three folders down (the repository and the public tree lay it out differently). */
function specReceiptDir(): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) {
      const candidate = path.join(dir, 'spec', 'receipt-v0');
      if (fs.existsSync(path.join(candidate, 'vectors.json'))) return candidate;
    }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
      .map((e) => path.join(dir, e.name)));
  }
  throw new Error('no spec/receipt-v0/vectors.json under the repository');
}
const EXAMPLE = JSON.parse(fs.readFileSync(path.join(specReceiptDir(), 'example-claims.json'), 'utf8')) as Claims;
const DIRECTIVE = 'http://data.europa.eu/eli/dir/2006/112/oj';
type Members = Record<string, unknown>;
type Claims = Members & { iss_reg_id: string; obt: Members & { seller: Members; buyer: Members; checks: Members[]; decisions: Array<Members & { law: Members[] }> } };

/** The example with an Italian seller and a Portuguese business buyer, withholding at `rate` % under `pt`. */
function abroad(rate: string | null, pt: Members, sellerCountry: 'IT' | 'PT' = 'IT'): Claims {
  const c = structuredClone(EXAMPLE);
  const o = c.obt;
  if (sellerCountry === 'IT') {
    o.governing_state = 'IT';
    Object.assign(o.seller, { country: 'IT', tax_id: 'IT12345678901' });
    delete o.pt; delete o.report; delete o.decisions[0].pt;
    c.iss_reg_id = 'VATIT-12345678901';
    for (const ch of o.checks) ch.by = 'VATIT-12345678901';
    o.decisions[0].law = o.decisions[0].law.filter((l) => l.act === DIRECTIVE);
    o.decisions[0].place_of_supply = { country: 'PT', region: 'mainland', rule: 'general_service' };
    Object.assign(o.buyer, { country: 'PT', tax_id: 'PT500000001' });
  } else {
    // A Portuguese company's service to a Portuguese business at 23 %.
    Object.assign(o.seller, { tax_id: 'PT500000002' });
    Object.assign(o.buyer, { country: 'PT', tax_id: 'PT500000001' });
    Object.assign(o.decisions[0], { place_of_supply: { country: 'PT', region: 'mainland', rule: 'general_service' }, liability: { who: 'supplier' },
      rate: '23', vat: '230.00', vat_category: 'S', vatex: undefined, law: [{ act: 'PT-CIVA', article: '18.º n.º 1 c)' }], pt: undefined });
    delete o.decisions[0].vatex; delete o.decisions[0].pt;
    Object.assign(o.document as Members, { vat: '230.00', gross: '1230.00', chargeable_date: (o.document as Members).issue_date });
  }
  o.withholding = rate === null
    ? { applies: false, known_at: 'issue', ...(Object.keys(pt).length > 0 ? { pt } : {}) }
    : { applies: true, known_at: 'issue', rate, base: '1000.00', amount: (Number(rate) * 10).toFixed(2), by: 'customer', pt };
  return c;
}
const ptFailures = (c: Claims): string[] => checkReceiptClaims(c).failures.filter((f) => f.startsWith('OBT-PT-4-'));

describe('Annex PT clause 4: a seller not established in Portugal', () => {
  it('the Italian seller\'s receipt with no withholding passes every rule', () => {
    expect(checkReceiptClaims(abroad(null, {})).failures).toEqual([]);
  });

  it('35 % on capital income is taken from a seller abroad: the annex does not read the list of CIRC Art. 87.º n.º 4 i) [open]', () => {
    for (const basis of ['circ_94_1_a', 'circ_94_1_b', 'circ_94_1_c_capital']) expect(ptFailures(abroad('35', { basis })), basis).toEqual([]);
  });

  it('35 % on a person\'s income paid into an account for third parties not identified, whatever the establishment: no member states the account (CIRS Art. 71.º n.º 17 a)) [open]', () => {
    for (const basis of ['cirs_71_4_a', 'cirs_71_4_b', 'cirs_71_4_d']) {
      expect(ptFailures(abroad('35', { basis })), basis).toEqual([]);
      expect(ptFailures(abroad('35', { basis }, 'PT')), `${basis}, seller.country PT`).toEqual([]);
    }
  });

  it('35 % is refused where the head is no capital income, and from a seller whose establishment in Portugal makes the supply (OBT-PT-4-02)', () => {
    for (const basis of ['circ_94_1_d', 'circ_94_1_f', 'circ_94_1_g']) expect(ptFailures(abroad('35', { basis })).map((f) => f.slice(0, 11)), basis).toEqual(['OBT-PT-4-02']);
    expect(ptFailures(abroad('35', { basis: 'circ_94_1_a' }, 'PT'))).toEqual(['OBT-PT-4-02: circ_94_1_a is 25 %, not 35 %']);
  });

  it('the income of a performer or sportsperson is an entity\'s not resident in Portugal, never that of a seller whose establishment there makes the supply (OBT-PT-4-07)', () => {
    expect(ptFailures(abroad('25', { basis: 'circ_94_1_f' }))).toEqual([]);
    expect(ptFailures(abroad('25', { basis: 'circ_94_1_f' }, 'PT'))).toEqual(['OBT-PT-4-07: circ_94_1_f is the income of an entity not resident in Portugal (CIRC Art. 94.º n.º 1 f)), not of a seller whose establishment in Portugal makes the supply']);
  });

  it('a relief in part is above 0 % and below the lowest rate the basis allows (OBT-PT-4-03)', () => {
    expect(ptFailures(abroad('12', { basis: 'circ_94_1_a', waiver: 'circ_98_1' }))).toEqual([]);
    expect(ptFailures(abroad('0', { basis: 'circ_94_1_a', waiver: 'circ_98_1' }))).toEqual(['OBT-PT-4-03: a withholding that circ_98_1 relieves in part is above 0 % and below 25 %, not 0 %']);
    expect(ptFailures(abroad('25', { basis: 'cirs_71_4_a', waiver: 'cirs_101c_1' }))).toEqual(['OBT-PT-4-03: a withholding that cirs_101c_1 relieves in part is above 0 % and below 25 %, not 25 %']);
    // A resident's withholding (CIRS Art. 101.º) is no income of Art. 71.º, which is all that Art. 101.º-C n.º 1 relieves.
    expect(ptFailures(abroad('10', { basis: 'cirs_101_1_b', waiver: 'cirs_101c_1' }))).toEqual(['OBT-PT-4-03: cirs_101c_1 does not relieve a withholding under cirs_101_1_b']);
  });

  it('no waiver but these two relieves in part (OBT-PT-4-03)', () => {
    for (const waiver of Object.keys(RECEIPT_ANNEXES.PT.withholding_waivers).filter((w) => !['circ_98_1', 'cirs_101c_1'].includes(w))) {
      expect(ptFailures(abroad('25', { basis: 'cirs_71_4_a', waiver })), waiver).toEqual(['OBT-PT-4-03: a withholding that applies has no waiver']);
    }
  });

  it('the twin: each rate of a seller abroad, and each base a relief reaches, is a basis; each relief is a waiver', () => {
    const pt = RECEIPT_ANNEXES.PT;
    const rates = pt.national?.non_resident_withholding_rates as Record<string, string[]>;
    const relief = pt.national?.withholding_relief_bases as Record<string, string[]>;
    for (const basis of Object.keys(rates)) expect(Object.hasOwn(pt.withholding_bases, basis), basis).toBe(true);
    for (const [waiver, bases] of Object.entries(relief)) {
      expect(Object.hasOwn(pt.withholding_waivers, waiver), waiver).toBe(true);
      for (const basis of bases) expect(Object.hasOwn(pt.withholding_bases, basis), basis).toBe(true);
    }
    // The rent of a seller abroad is no final withholding (CIRC Art. 94.º n.º 3 b): «não se tratando de rendimentos prediais»).
    expect(Object.hasOwn(rates, 'circ_94_1_c_property')).toBe(false);
  });
});
