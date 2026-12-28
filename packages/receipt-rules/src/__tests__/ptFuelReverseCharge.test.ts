/**
 * OBT Part 7, Annex PT, OBT-PT-3-15: the fuel chain of CIVA Art. 75.º-A (Lei n.º 65/2026), whose customer is liable
 * with the basis `art_395` (Annex B). The vectors hold the cases a checker must agree on while the twin's
 * `national.fuel_reverse_charge_from` is null (the first day the article applies is not known, Annex B, so every such
 * sale is refused).
 * This file holds what they cannot: the rule with a day in that slot, AT's code for the chain in
 * `national.fuel_reverse_charge_code` (AT's table has none yet, so the tests add a stand-in, M90, to a copy of the table
 * and name it there), and the words of Art. 75.º-B n.º 1 a) as a mention (3-08). The example is the Portuguese example
 * receipt, sold to a Portuguese business; 000123 and 000124 are placeholder e-DIC numbers.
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
const CODES = RECEIPT_ANNEXES.PT.exemption_codes as Record<string, unknown>;
const FUEL_WORDS = NATIONAL.fuel_reverse_charge_mention as string;
/** A stand-in for the code AT will add for the chain: in the table (3-05) and named as the chain's code (3-15). */
function withStandInCode(): void {
  CODES.M90 = { mentions: ['IVA - autoliquidação'], legal_basis: 'Artigo 75.º-A do CIVA (stand-in)', categories: { AE: 'VATEX-EU-AE' }, category_source: 'law' };
  NATIONAL.fuel_reverse_charge_code = 'M90';
}

/** Diesel sold to a Portuguese business in the fuel chain, the customer liable (CIVA Art. 75.º-A n.º 1), with its e-DIC. */
function fuel(): Claims {
  const c = structuredClone(EXAMPLE);
  const o = c.obt;
  Object.assign(o.buyer, { country: 'PT', tax_id: 'PT500000001' });
  Object.assign(o.decisions[0], {
    place_of_supply: { country: 'PT', region: 'mainland', rule: 'goods' },
    liability: { who: 'customer', basis: 'art_395' },
    law: [{ act: 'PT-CIVA', article: '75.º-A n.º 1' }],
    pt: { mention: FUEL_WORDS, edic: '000123 2027-01-12' },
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

afterEach(() => { NATIONAL.fuel_reverse_charge_from = null; NATIONAL.fuel_reverse_charge_code = null; delete CODES.M90; });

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

  it('with a day and AT\'s code for the chain, the sale passes, its mention the words of CIVA Art. 75.º-B n.º 1 a) or «IVA - autoliquidação» (Art. 36.º n.º 13)', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-01-01';
    withStandInCode();
    const c = fuel();
    c.obt.decisions[0].pt!.saft_exemption_code = 'M90';
    expect(failuresOf(c)).toEqual([]);
    c.obt.decisions[0].pt!.mention = 'IVA - autoliquidação';
    expect(failuresOf(c)).toEqual([]);
  });

  it('while AT\'s table has no code for the chain, a sale of the chain that carries a code is refused; once it has one, any other code is', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-01-01';
    expect(NATIONAL.fuel_reverse_charge_code).toBeNull();
    const c = fuel();
    c.obt.decisions[0].pt!.saft_exemption_code = 'M33';
    expect(failuresOf(c)).toEqual(['OBT-PT-3-15: decision 0: AT\'s table has no code for a sale of the fuel chain yet (national.fuel_reverse_charge_code, Annex B)']);
    withStandInCode();
    expect(failuresOf(c)).toEqual(['OBT-PT-3-15: decision 0: a sale of the fuel chain carries AT\'s code for it, M90 (national.fuel_reverse_charge_code); this decision carries M33']);
  });

  it('a decision placed in Portugal with the basis art_395 cites a rule of the Code that the twin names for it (national.art_395_articles)', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-01-01';
    withStandInCode();
    const c = fuel();
    // A rule of the Code that is no measure of Art. 395: Art. 2.º n.º 1 j), construction work (Directive Art. 199).
    Object.assign(c.obt.decisions[0], { law: [{ act: 'http://data.europa.eu/eli/dir/2006/112/oj', article: '395' }, { act: 'PT-CIVA', article: '2.º n.º 1 j)' }], pt: { saft_exemption_code: 'M90', mention: 'IVA - autoliquidação' } });
    expect(failuresOf(c)).toEqual(['OBT-PT-3-15: decision 0: the basis art_395 is for the rules of the Code that national.art_395_articles names (Annex B), and this decision cites none of them under PT-CIVA']);
    // Cork, wood, pine cones and pine nuts in the shell: CIVA Art. 2.º n.º 1 m), AT's M33.
    Object.assign(c.obt.decisions[0], { law: [{ act: 'PT-CIVA', article: '2.º n.º 1 m)' }], pt: { saft_exemption_code: 'M33', mention: 'IVA - autoliquidação' } });
    expect(failuresOf(c)).toEqual([]);
  });

  it('the words of Art. 75.º-B n.º 1 a) are no mention of a decision outside the chain (OBT-PT-3-08)', () => {
    const c = fuel();
    Object.assign(c.obt.decisions[0], { law: [{ act: 'PT-CIVA', article: '2.º n.º 1 m)' }], pt: { saft_exemption_code: 'M33', mention: FUEL_WORDS } });
    expect(failuresOf(c).map((f) => f.slice(0, 11))).toEqual(['OBT-PT-3-08']);
  });

  it('a citation of Art. 75.º-A without its número, or with its n.º 2, is of the chain too', () => {
    for (const article of ['75.º-A', '75.º-A n.º 2']) {
      expect(failuresOf(lastOperator(article))).toContain('OBT-PT-3-15: decision 0: a sale of the fuel chain (CIVA Art. 75.º-A) has vat_category AE and its customer liable with liability.basis art_395 (Annex B)');
    }
  });

  it('the last operator\'s own sale, citing Art. 75.º-A n.º 3 or n.º 4, is not of the chain: its seller charges the tax, and the receipt passes', () => {
    for (const article of ['75.º-A n.º 3', '75.º-A n.º 4']) expect(failuresOf(lastOperator(article))).toEqual([]);
  });

  it('pt.edic holds only on a receipt that Portugal governs: on a receipt another State governs, the decision carries no pt block (Part 3 OBT-RCP-5.5-35)', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-01-01';
    const c = fuelAbroad();
    expect(failuresOf(c)).toEqual([]);
    c.obt.decisions[0].pt = { edic: '000123 2027-01-12' };
    expect(failuresOf(c)).toEqual(['OBT-PT-3-15: decision 0: pt.edic holds only on a receipt that Portugal governs; this receipt\'s governing_state is IT']);
  });

  it('pt.edic lists in one text each e-DIC whose fuel the lines hold, its number and its date; two e-DICs on one line pass, and every other form is refused', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-01-01';
    withStandInCode();
    const c = fuel();
    const dp = c.obt.decisions[0].pt!;
    dp.saft_exemption_code = 'M90';
    // A reseller's tank holds fuel of more than one release for consumption (Art. 75.º-B n.º 2: «a correspondência entre a e-DIC e as faturas»).
    // No act fixes the form of the number: one with inner spaces passes, its date the last word of its entry.
    for (const edic of ['000123 2027-01-12; 000124 2027-01-13', 'PT000100 2027 000123 2027-01-12']) {
      dp.edic = edic;
      expect(failuresOf(c)).toEqual([]);
    }
    const refusal = 'OBT-PT-3-15: decision 0: an invoice of the fuel chain names the number and date of the e-DIC (CIVA Art. 75.º-B n.º 1 b)), so the decision\'s pt.edic lists each e-DIC of its lines as its number, a space and its date (YYYY-MM-DD), two joined by "; " (patterns.edic), and no word of a number has the form of a date';
    // No date; a date in another order; a day the calendar does not hold (in the second entry); a space at the start;
    // two spaces before the date; another separator; a separator at the end; a ";" in a number; a number whose last
    // word is a date (two dates); a number with a date inside it (two e-DICs with no "; " between them).
    for (const edic of ['000123', '000123 12-01-2027', '000123 2027-01-12; 000124 2027-02-30', ' 000123 2027-01-12', '000123  2027-01-12', '000123 2027-01-12;000124 2027-01-13', '000123 2027-01-12; ', '0001;23 2027-01-12',
      '000123 2027-01-12 2027-01-13', '000123 2027-01-12 000124 2027-01-13']) {
      dp.edic = edic;
      expect(failuresOf(c)).toEqual([refusal]);
    }
    // The twin's pattern alone holds the form: no white space in a number but the space (U+0020). Part 3's text of a
    // country block (Annex A.1) refuses a tab or a no-break space too, but a checker that reads only patterns.edic must
    // not take one as a word of the number (the words split at a space).
    const edicPattern = new RegExp(RECEIPT_ANNEXES.PT.patterns.edic, 'u');
    for (const edic of ['000123 2027-01-12', 'PT000100 2027 000123 2027-01-12; 000124 2027-01-13']) expect(edicPattern.test(edic)).toBe(true);
    for (const edic of ['000123\t2027-01-12 000124 2027-01-13', '000123\u00a02027-01-12 000124 2027-01-13', 'PT000100\t2027 000123 2027-01-12']) {
      expect(edicPattern.test(edic)).toBe(false);
    }
    // A country block holds only flat members (Part 3, Annex A.1): the schema refuses a list or an object.
    for (const edic of [['000123 2027-01-12'], { number: '000123', date: '2027-01-12' }]) {
      dp.edic = edic;
      expect(failuresOf(c).some((f) => f.startsWith('schema: /obt/decisions/0/pt/edic'))).toBe(true);
    }
  });

  it('the e-DIC\'s date is a part of the text pt.edic, never a member of its own (OBT-PT-3-01)', () => {
    NATIONAL.fuel_reverse_charge_from = '2027-01-01';
    withStandInCode();
    const c = fuel();
    Object.assign(c.obt.decisions[0].pt!, { saft_exemption_code: 'M90', edic_date: '2027-01-12' });
    expect(failuresOf(c)).toEqual(['OBT-PT-3-01: decision 0: pt.edic_date is not a member']);
  });
});
