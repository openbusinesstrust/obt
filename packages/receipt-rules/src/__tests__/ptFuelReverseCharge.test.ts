/**
 * OBT Part 7, Annex PT, OBT-PT-3-15: the fuel chain of CIVA Art. 75.º-A (Lei n.º 65/2026), whose customer is liable
 * under a measure of Directive Art. 395. The vectors hold the cases a checker must agree on while the twin's
 * `national.fuel_reverse_charge_from` is null (the first day the article applies is not known, Annex B, so every such
 * sale is refused).
 * This file holds what they cannot: the rule with a day in that slot, and the words of Art. 75.º-B n.º 1 a) as a
 * mention (3-08). AT's table has no code for the chain yet; M33 (also AE, also a measure of Art. 395) stands in for it
 * where the mention is read. The example is the Portuguese example receipt, sold to a Portuguese business; 000123 is a
 * placeholder e-DIC number.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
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
type Members = Record<string, unknown>;
type Claims = Members & { obt: Members & { buyer: Members; document: Members; decisions: Array<Members & { pt?: Members }> } };

const NATIONAL = RECEIPT_ANNEXES.PT.national as Record<string, unknown>;
const FUEL_WORDS = NATIONAL.fuel_reverse_charge_mention as string;

/** Diesel sold to a Portuguese business in the fuel chain, the customer liable (CIVA Art. 75.º-A n.º 1), with its e-DIC. */
function fuel(): Claims {
  const c = structuredClone(EXAMPLE);
  const o = c.obt;
  Object.assign(o.buyer, { country: 'PT', tax_id: 'PT500000001' });
  Object.assign(o.decisions[0], {
    place_of_supply: { country: 'PT', region: 'mainland', rule: 'goods' },
    liability: { who: 'customer', basis: 'art_395' },
    law: [{ act: 'PT-CIVA', article: '75.º-A n.º 1' }],
    pt: { mention: FUEL_WORDS, edic: '000123', edic_date: '2027-01-12' },
  });
  // The tax point is the invoice's (CIVA Art. 8.º n.º 1 a)).
  if (o.document.supply_date !== undefined && o.document.issue_date !== o.document.supply_date) o.document.chargeable_date = o.document.issue_date;
  return c;
}
const failuresOf = (c: Claims): string[] => checkReceiptClaims(c).failures;

/**
 * The last operator's own sale of the fuel (CIVA Art. 75.º-A n.º 3 and 4): a filling station that bought the fuel to
 * resell it, not for resale again. It does not deduct the tax on its purchases of the fuel, and it charges the tax on
 * its sales under the resellers' regime («devendo nas respetivas transmissões aplicar o regime previsto nesta
 * subsecção», n.º 3): the seller is liable, at the rate of Art. 18.º n.º 1 c) on its margin (Art. 70.º; here the net).
 */
function lastOperator(article: string): Claims {
  const c = fuel();
  const o = c.obt;
  Object.assign(o.decisions[0], { liability: { who: 'supplier' }, rate: '23', vat: '230.00', vat_category: 'S',
    law: [{ act: 'PT-CIVA', article: '18.º n.º 1 c)' }, { act: 'PT-CIVA', article }],
    basis: { ...(o.decisions[0].basis as Members), rate: 'standard_default' } });
  delete o.decisions[0].vatex; delete o.decisions[0].pt;
  Object.assign(o.document, { vat: '230.00', gross: '1230.00' });
  return c;
}

/** A sale of the fuel chain on a receipt that Italy governs (OBT-RCP-4-02): Italy has no annex, so only Portugal's rules on every receipt run. */
function fuelAbroad(): Claims {
  const c = fuel();
  const o = c.obt as Claims['obt'] & { checks: Members[] };
  o.governing_state = 'IT';
  Object.assign(o.seller as Members, { country: 'IT', tax_id: 'IT12345678901' });
  delete o.pt; delete o.report; delete o.decisions[0].pt;
  c.iss_reg_id = 'VATIT-12345678901';
  for (const ch of o.checks) ch.by = 'VATIT-12345678901';
  return c;
}

afterEach(() => { NATIONAL.fuel_reverse_charge_from = null; });

describe('Annex PT, OBT-PT-3-15: the fuel chain of CIVA Art. 75.º-A', () => {
  it('the twin holds no day yet: the first day the article applies is not known (Annex B), so every sale of the chain is refused (and 3-04 asks for AT\'s code, which AT has not made yet)', () => {
    expect(NATIONAL.fuel_reverse_charge_from).toBeNull();
    expect(failuresOf(fuel())).toEqual(['OBT-PT-3-15: decision 0: the first day CIVA Art. 75.º-A applies is not known (national.fuel_reverse_charge_from, Annex B)', 'OBT-PT-3-04: decision 0: a decision with no VAT needs pt.saft_exemption_code']);
  });

  it('with a day, a tax point before it is refused, and one from it is not (AT\'s table has no code for the chain yet: 3-04 still asks for one)', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-04-01';
    expect(failuresOf(fuel())).toEqual(['OBT-PT-3-15: decision 0: CIVA Art. 75.º-A applies to a tax point from 2027-04-01; this one is 2027-01-14', 'OBT-PT-3-04: decision 0: a decision with no VAT needs pt.saft_exemption_code']);
    NATIONAL.fuel_reverse_charge_from = '2027-01-14';
    expect(failuresOf(fuel())).toEqual(['OBT-PT-3-04: decision 0: a decision with no VAT needs pt.saft_exemption_code']);
  });

  it('with a day and a code of AT\'s table, the sale passes, its mention the words of CIVA Art. 75.º-B n.º 1 a) or «IVA - autoliquidação» (Art. 36.º n.º 13)', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-01-01';
    const c = fuel();
    c.obt.decisions[0].pt!.saft_exemption_code = 'M33';
    expect(failuresOf(c)).toEqual([]);
    c.obt.decisions[0].pt!.mention = 'IVA - autoliquidação';
    expect(failuresOf(c)).toEqual([]);
  });

  it('the words of Art. 75.º-B n.º 1 a) are no mention of a decision outside the chain (OBT-PT-3-08)', () => {
    const c = fuel();
    Object.assign(c.obt.decisions[0], { law: [{ act: 'PT-CIVA', article: '2.º n.º 1 m)' }], pt: { saft_exemption_code: 'M33', mention: FUEL_WORDS } });
    expect(failuresOf(c).map((f) => f.slice(0, 11))).toEqual(['OBT-PT-3-08']);
  });

  it('a citation of Art. 75.º-A without its número, or with its n.º 2, is of the chain too', () => {
    for (const article of ['75.º-A', '75.º-A n.º 2']) {
      expect(failuresOf(lastOperator(article))).toContain('OBT-PT-3-15: decision 0: a sale of the fuel chain (CIVA Art. 75.º-A) has vat_category AE and its customer liable under a measure of Directive Art. 395 (liability.basis art_395)');
    }
  });

  it('the last operator\'s own sale, citing Art. 75.º-A n.º 3 or n.º 4, is not of the chain: its seller charges the tax, and the receipt passes', () => {
    for (const article of ['75.º-A n.º 3', '75.º-A n.º 4']) expect(failuresOf(lastOperator(article))).toEqual([]);
  });

  it('the e-DIC members hold only on a receipt that Portugal governs: on a receipt another State governs, the decision carries no pt block (Part 3 OBT-RCP-5.5-35)', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-01-01';
    const c = fuelAbroad();
    expect(failuresOf(c)).toEqual([]);
    c.obt.decisions[0].pt = { edic: '000123', edic_date: '2027-01-12' };
    expect(failuresOf(c)).toEqual(['OBT-PT-3-15: decision 0: pt.edic and pt.edic_date hold only on a receipt that Portugal governs; this receipt\'s governing_state is IT']);
  });

  it('the e-DIC is a date and a number; a malformed date is refused', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-01-01';
    const c = fuel();
    c.obt.decisions[0].pt!.saft_exemption_code = 'M33';
    c.obt.decisions[0].pt!.edic_date = '12-01-2027';
    expect(failuresOf(c)).toEqual(['OBT-PT-3-15: decision 0: an invoice of the fuel chain names the number and date of the e-DIC (CIVA Art. 75.º-B n.º 1 b)), so the decision\'s pt.edic and pt.edic_date (YYYY-MM-DD) hold them']);
  });
});
