/**
 * OBT Part 7, Annex DE (obt-part7-de-annex.md): the rules of the German annex, OBT-DE-1-02 to 4-01. The example is
 * Germany's example receipt (`receipt-v0/example-claims-de.json`, Annex E): a German seller, a French business buyer, a
 * service whose customer is liable in France (UStG § 3a Abs. 2 Satz 1, with its `ref`; Directive Arts. 44 and 196), the
 * words of UStG § 14a Abs. 5, no report. Each broken copy changes one thing and is refused by its rule; each other form
 * the law allows is taken. Every tax number here fails its check: `DE123456789` its check digit, and `DE2199099912345`
 * names the tax office district 999, which ELSTER refuses.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims, RECEIPT_ANNEXES } from '../receiptCheck.js';
import { dePathOfArticle, DE_ACT_KEYS } from '../lawEntryRefDe.js';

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
const SPEC = specReceiptDir();
const DIRECTIVE = 'http://data.europa.eu/eli/dir/2006/112/oj';
type Law = { act: string; article: string; reading?: string; ref?: string };
type Decision = Record<string, unknown> & { law: Law[]; de?: Record<string, unknown>; place_of_supply: Record<string, unknown> };
type Obt = Record<string, unknown> & {
  seller: Record<string, unknown>;
  buyer: Record<string, unknown>;
  document: Record<string, unknown>;
  decisions: Decision[];
  checks: Array<Record<string, unknown>>;
  withholding: Record<string, unknown>;
  de?: Record<string, unknown>;
};
type Claims = Record<string, unknown> & { exp: number; obt: Obt };
const EXAMPLE = JSON.parse(fs.readFileSync(path.join(SPEC, 'example-claims-de.json'), 'utf8')) as Claims;
const SPANISH = JSON.parse(fs.readFileSync(path.join(SPEC, 'example-claims-es.json'), 'utf8')) as Claims;

/** Germany's example receipt, a fresh copy for each test. */
function german(): Claims {
  return structuredClone(EXAMPLE);
}
/** A service to a consumer in Germany at the general 19 %: the document states the seller's tax number (OBT-DE-2-04). */
function domestic(c: Claims): void {
  Object.assign(c.obt.seller, { vat_id_on_document: false, tax_id: 'DE2199099912345' });
  c.obt.buyer = { country: 'DE', is_business: false, vat_id_on_document: false };
  c.obt.checks = c.obt.checks.filter((k) => k.what !== 'buyer_vat_number');
  const d = c.obt.decisions[0];
  delete d.vatex; delete d.de;
  Object.assign(d, { place_of_supply: { country: 'DE', rule: 'general_service' }, treatment: 'taxable', liability: { who: 'supplier' }, rate: '19', vat: '190.00', vat_category: 'S',
    law: [{ act: DIRECTIVE, article: '45' }, { act: 'DE-USTG', article: '3a Abs. 1 Satz 1' }, { act: 'DE-USTG', article: '12 Abs. 1' }],
    basis: { rate: 'standard_default', facts: [{ kind: 'seller_establishment', source: 'seller_stated' }, { kind: 'buyer_taxable_status', source: 'seller_stated' }, { kind: 'buyer_location', source: 'seller_stated' }, { kind: 'supply_nature', source: 'seller_stated' }] } });
  Object.assign(c.obt.document, { vat: '190.00', gross: '1190.00' });
}
/** A book at 7 % (UStG § 12 Abs. 2 Nr. 1, Anlage 2 Nr. 49 Buchst. a), brought to a consumer in Germany, `law` holding the German articles given. */
function book(c: Claims, deLaw: Law[]): void {
  domestic(c);
  Object.assign(c.obt.decisions[0], { place_of_supply: { country: 'DE', rule: 'goods' }, rate: '7', vat: '70.00',
    law: [{ act: DIRECTIVE, article: '32' }, { act: DIRECTIVE, article: '98' }, { act: DIRECTIVE, article: 'Annex III(6)' }, { act: 'DE-USTG', article: '3 Abs. 6 Satz 1' }, ...deLaw],
    basis: { rate: 'national_list_item', facts: [{ kind: 'seller_establishment', source: 'seller_stated' }, { kind: 'buyer_taxable_status', source: 'seller_stated' }, { kind: 'supply_location', source: 'seller_stated' }, { kind: 'supply_nature', source: 'seller_stated' }] } });
  Object.assign(c.obt.document, { vat: '70.00', gross: '1070.00' });
}

/** The document's and its one decision's amounts. */
function amounts(c: Claims, net: string, vat: string, gross: string): void {
  Object.assign(c.obt.document, { net, vat, gross });
  Object.assign(c.obt.decisions[0], { net, vat });
}
/** A German small business's service to a consumer in Germany, exempt under UStG § 19 Abs. 1 (Directive Art. 284(1); Part 3 OBT-RCP-5.5-16). */
function smallBusiness(c: Claims): void {
  domestic(c);
  const d = c.obt.decisions[0];
  // The words of the exemption: «steuerfreier Kleinunternehmer» is enough (UStAE 14.7a Abs. 1 Satz 4; UStDV § 34a Nr. 5).
  Object.assign(d, { scheme: 'sme', vat_category: 'E', treatment: 'exempt_no_credit', rate: '0', vat: '0.00', liability: { who: 'supplier' }, de: { mention: 'steuerfreier Kleinunternehmer' },
    law: [{ act: DIRECTIVE, article: '45' }, { act: DIRECTIVE, article: '284(1)' }, { act: 'DE-USTG', article: '3a Abs. 1 Satz 1' }, { act: 'DE-USTG', article: '19 Abs. 1 Satz 1' }] });
  delete (d.basis as Record<string, unknown>).rate;
  Object.assign(c.obt.document, { vat: '0.00', gross: '1000.00' });
}
/**
 * A German travel agency's trip whose travel services bought in are all supplied outside the Community, to a consumer:
 * placed where the agency has its business (UStG § 25 Abs. 1 Satz 4 with § 3a Abs. 1; Directive Art. 307), exempt with
 * the right to deduct (§ 25 Abs. 2 Satz 1, § 15 Abs. 3 Nr. 1 Buchst. a; Directive Arts. 309, 153, 169(b)). Part 3
 * OBT-RCP-5.5-15 makes it a `margin_scheme` decision, `zero_rated_credit` with VATEX-EU-309.
 */
function travelOutsideTheUnion(c: Claims): void {
  domestic(c);
  const d = c.obt.decisions[0];
  Object.assign(d, { place_of_supply: { country: 'DE', rule: 'travel_agent_margin' }, scheme: 'margin_scheme', vat_category: 'E', vatex: 'VATEX-EU-309', treatment: 'zero_rated_credit', rate: '0', vat: '0.00',
    law: [{ act: DIRECTIVE, article: '306' }, { act: DIRECTIVE, article: '307' }, { act: DIRECTIVE, article: '309' }, { act: 'DE-USTG', article: '25 Abs. 1 Satz 4' }, { act: 'DE-USTG', article: '25 Abs. 2 Satz 1' }],
    de: { mention: 'Sonderregelung für Reisebüros' } });
  delete (d.basis as Record<string, unknown>).rate;
  Object.assign(c.obt.document, { vat: '0.00', gross: '1000.00' });
}

/** The failures of a changed example: the schema takes it (OBT-RCP-5.1-12: no rule reads what it refuses). */
function failuresOf(change: (c: Claims) => void, prefix = 'OBT-DE-'): string[] {
  const c = german();
  change(c);
  const failures = checkReceiptClaims(c).failures;
  expect(failures.filter((f) => f.startsWith('schema'))).toEqual([]);
  return failures.filter((f) => f.startsWith(prefix));
}
const ids = (failures: string[]): string[] => [...new Set(failures.map((f) => f.slice(0, f.indexOf(':'))))];

describe('Annex DE: the annex, its twin and the example', () => {
  it('Germany\'s annex is in the checker, keyed by its own country, and its twin is the spec\'s file byte for byte', () => {
    expect(RECEIPT_ANNEXES.DE.country).toBe('DE');
    expect(fs.readFileSync(path.join(HERE, '../data/de-annex-v0.json')).equals(fs.readFileSync(path.join(SPEC, 'de-annex-v0.json')))).toBe(true);
  });
  it('the German example passes every rule', () => {
    expect(checkReceiptClaims(german()).failures).toEqual([]);
  });
  it('the keeping period is 8 calendar years after the year of the document (OBT-DE-1-02): exp is 1 January of year + 9', () => {
    expect(german().exp).toBe(Date.UTC(2036, 0, 1) / 1000);
    expect(failuresOf((c) => { c.exp = Date.UTC(2038, 0, 1) / 1000; }, 'OBT-RCP-5.2-05')).toHaveLength(1);
  });
  it('the general rate\'s article is UStG § 12 Abs. 1, and the twin holds the words of § 14a Abs. 5 and Abs. 6', () => {
    const annex = RECEIPT_ANNEXES.DE;
    expect(annex.general_rate_article).toBe('12 Abs. 1');
    expect(annex.customer_liable_mention).toBe('Steuerschuldnerschaft des Leistungsempfängers');
    expect(annex.margin_scheme_mentions['VATEX-EU-F']).toBe('Gebrauchtgegenstände/Sonderregelung');
    expect(annex.exemption_codes).toEqual({});
  });
});

/** A German business draws up the invoice of its German supplier's 19 % service: a «Gutschrift» (UStG § 14 Abs. 2 Satz 5), with its agreement (Part 3 OBT-RCP-5.7-20). */
function selfBilled(c: Claims): void {
  domestic(c);
  Object.assign(c.obt.buyer, { is_business: true, business_proof: 'other_proof' });
  c.obt.de!.kind = 'GS';
  c.obt.document.self_billed = true;
  c.obt.checks.push({ what: 'self_billing_agreement', source: 'ISSUER', result: 'valid', time: '2027-01-14T10:00:20Z', by: 'VATPT-000000000' });
}

describe('clause 2: the top `de` block', () => {
  it('OBT-DE-2-01: no member but kind', () => {
    expect(ids(failuresOf((c) => { c.obt.de!.rectification = 'I'; }))).toEqual(['OBT-DE-2-01']);
  });
  it('OBT-DE-2-02: a German kind of document that fits document.type', () => {
    expect(ids(failuresOf((c) => { c.obt.de!.kind = 'KO'; }))).toEqual(['OBT-DE-2-02']);
    expect(ids(failuresOf((c) => { c.obt.de!.kind = 'BE'; }))).toEqual(['OBT-DE-2-02']);
    expect(failuresOf((c) => { selfBilled(c); }, 'OBT-DE-2-02')).toEqual([]);
    expect(failuresOf((c) => { c.obt.de!.kind = 'BE'; c.obt.document.type = '381'; c.obt.document.preceding = [{ number: '2027-B/117', issue_date: '2027-01-10' }]; })).toEqual([]);
    expect(failuresOf((c) => { c.obt.document.type = '386'; })).toEqual([]);
  });
  it('OBT-DE-2-03: a simplified invoice is a KB or an FA, and a KB need not be simplified', () => {
    expect(ids(failuresOf((c) => { domestic(c); c.obt.document.simplified = true; }))).toEqual(['OBT-DE-2-03']);
    expect(failuresOf((c) => { domestic(c); amounts(c, '200.00', '38.00', '238.00'); c.obt.de!.kind = 'KB'; c.obt.document.simplified = true; })).toEqual([]);
    expect(failuresOf((c) => { domestic(c); amounts(c, '200.00', '38.00', '238.00'); c.obt.de!.kind = 'KB'; })).toEqual([]);
  });
  it('OBT-DE-2-03: a small business may issue a simplified invoice of any kind and amount (UStAE 14.7a Abs. 1 Satz 1; Directive Art. 220a(1)(c))', () => {
    expect(failuresOf((c) => { smallBusiness(c); c.obt.document.simplified = true; }, 'OBT-')).toEqual([]);
    expect(failuresOf((c) => { smallBusiness(c); c.obt.document.simplified = true; c.obt.document.type = '386'; }, 'OBT-DE-2-03')).toEqual([]);
  });
  it('OBT-DE-2-03: a KB is at most €250.00 in all (UStDV § 33 Satz 1), read when the document is in euro', () => {
    expect(failuresOf((c) => { domestic(c); c.obt.de!.kind = 'KB'; }, 'OBT-DE-2-03')).toEqual(['OBT-DE-2-03: a KB is an invoice whose gross is at most €250.00 (UStDV § 33 Satz 1), not €1190.00']);
    expect(failuresOf((c) => { domestic(c); amounts(c, '210.08', '39.92', '250.00'); c.obt.de!.kind = 'KB'; c.obt.document.simplified = true; }, 'OBT-DE-2-03')).toEqual([]);
    expect(ids(failuresOf((c) => { domestic(c); amounts(c, '210.93', '40.08', '251.01'); c.obt.de!.kind = 'KB'; c.obt.document.simplified = true; }, 'OBT-DE-2-03'))).toEqual(['OBT-DE-2-03']);
    // In another currency the receipt does not hold the gross in euro, so the rule does not read it.
    expect(failuresOf((c) => { domestic(c); c.obt.de!.kind = 'KB'; c.obt.document.currency = 'USD'; }, 'OBT-DE-2-03')).toEqual([]);
  });
  it('OBT-DE-2-03: a simplified invoice is never for a supply of § 3c, § 6a or § 13b (UStDV § 33 Satz 3; Directive Art. 220a(2))', () => {
    // The example: a service whose customer is liable in France (AE).
    expect(failuresOf((c) => { amounts(c, '200.00', '0.00', '200.00'); c.obt.de!.kind = 'KB'; c.obt.document.simplified = true; }, 'OBT-DE-2-03'))
      .toEqual(['OBT-DE-2-03: decision 0: a supply whose customer is liable (AE, § 13b) is never on a simplified invoice (UStDV § 33 Satz 3; Directive Art. 220a(2))']);
    // An intra-Community supply (K, § 6a).
    expect(failuresOf((c) => {
      amounts(c, '200.00', '0.00', '200.00'); c.obt.de!.kind = 'KB'; c.obt.document.simplified = true;
      delete c.obt.decisions[0].de;
      Object.assign(c.obt.decisions[0], { vat_category: 'K', vatex: 'VATEX-EU-IC', treatment: 'zero_rated_credit', liability: { who: 'none' }, place_of_supply: { country: 'DE', rule: 'goods_transport_intra_eu' } });
    }, 'OBT-DE-2-03')).toEqual(['OBT-DE-2-03: decision 0: an intra-Community supply (K, § 6a) is never on a simplified invoice (UStDV § 33 Satz 3; Directive Art. 220a(2))']);
    // A distance sale that § 3c places in France, and the same sale under the threshold, which § 3c does not place.
    const distanceSale = (place: Record<string, unknown>) => (c: Claims): void => {
      smallBusiness(c); amounts(c, '200.00', '0.00', '200.00'); c.obt.de!.kind = 'KB'; c.obt.document.simplified = true;
      delete c.obt.decisions[0].scheme; delete c.obt.decisions[0].de;
      Object.assign(c.obt.decisions[0], { vat_category: 'S', treatment: 'taxable', rate: '19', vat: '38.00', place_of_supply: place });
      Object.assign(c.obt.document, { vat: '38.00', gross: '238.00' });
    };
    expect(failuresOf(distanceSale({ country: 'FR', region: 'mainland', rule: 'goods_distance_sale_intra_eu' }), 'OBT-DE-2-03'))
      .toEqual(['OBT-DE-2-03: decision 0: a distance sale that § 3c places is never on a simplified invoice (UStDV § 33 Satz 3; Directive Art. 220a(2))']);
    expect(failuresOf(distanceSale({ country: 'DE', rule: 'goods_distance_sale_intra_eu', below_union_threshold: true }), 'OBT-DE-2-03')).toEqual([]);
  });
  it('OBT-DE-2-04: a document that does not state the seller\'s VAT number has its tax number, in ELSTER\'s 13 digits', () => {
    expect(failuresOf((c) => { domestic(c); })).toEqual([]);
    expect(ids(failuresOf((c) => { domestic(c); c.obt.seller.tax_id = 'DE123456789'; }))).toEqual(['OBT-DE-2-04']);
    // Berlin's printed form FF/BBB/UUUUP, its slashes left out: 10 digits, not the 13 of ELSTER's form.
    expect(ids(failuresOf((c) => { domestic(c); c.obt.seller.tax_id = 'DE2199912345'; }))).toEqual(['OBT-DE-2-04']);
    // The fifth digit of ELSTER's form is always 0.
    expect(ids(failuresOf((c) => { domestic(c); c.obt.seller.tax_id = 'DE2199199912345'; }))).toEqual(['OBT-DE-2-04']);
    // A document that states the VAT number: no rule of this annex on its form.
    expect(failuresOf(() => {})).toEqual([]);
  });
  it('OBT-DE-2-06: de.kind GS if and only if the document is self-billed; a correction the customer issues is GS too, a seller\'s credit note a BE', () => {
    const preceding = [{ number: '2027-G/117', issue_date: '2027-01-10' }];
    expect(checkReceiptClaims((() => { const c = german(); selfBilled(c); return c; })()).failures).toEqual([]);
    for (const type of ['381', '383']) expect(failuresOf((c) => { selfBilled(c); c.obt.document.type = type; c.obt.document.preceding = preceding; }), type).toEqual([]);
    expect(failuresOf((c) => { selfBilled(c); c.obt.document.type = '386'; })).toEqual([]);
    expect(ids(failuresOf((c) => { selfBilled(c); c.obt.de!.kind = 'RE'; }))).toEqual(['OBT-DE-2-06']);
    expect(ids(failuresOf((c) => { selfBilled(c); c.obt.de!.kind = 'BE'; c.obt.document.type = '381'; c.obt.document.preceding = preceding; }))).toEqual(['OBT-DE-2-06']);
    expect(ids(failuresOf((c) => { domestic(c); c.obt.de!.kind = 'GS'; }))).toEqual(['OBT-DE-2-06']);
    // The seller's own credit note, which people also call «Gutschrift» (UStAE 14.3 Abs. 2 Satz 5): a BE, not self-billed.
    expect(failuresOf((c) => { domestic(c); c.obt.de!.kind = 'BE'; c.obt.document.type = '381'; c.obt.document.preceding = preceding; })).toEqual([]);
  });
  it('OBT-DE-2-05: a receipt that names a tax representative makes no taxable supply in Germany (UStG § 22a Abs. 1)', () => {
    const swissWithRepresentative = (c: Claims): void => { domestic(c); c.obt.seller.country = 'CH'; c.obt.seller.tax_representative = { tax_id: 'DE123456789' }; };
    // A taxable supply at 19 % in Germany: no Fiskalvertreter.
    expect(ids(failuresOf(swissWithRepresentative))).toEqual(['OBT-DE-2-05']);
    // An exempt supply (UStG § 4 Nr. 14 Buchst. a, a doctor's care) leaves it standing.
    const exempt = (c: Claims): void => {
      swissWithRepresentative(c);
      Object.assign(c.obt.decisions[0], { vat_category: 'E', vatex: 'VATEX-EU-132-1C', treatment: 'exempt_no_credit', rate: '0', vat: '0.00',
        law: [{ act: DIRECTIVE, article: '132(1)(c)' }, { act: 'DE-USTG', article: '4 Nr. 14 Buchst. a' }] });
      delete (c.obt.decisions[0].basis as Record<string, unknown>).rate;
      Object.assign(c.obt.document, { vat: '0.00', gross: '1000.00' });
    };
    expect(checkReceiptClaims((() => { const c = german(); exempt(c); return c; })()).failures).toEqual([]);
    // A margin scheme is written E with its VATEX code, yet it taxes the margin (§ 25a Abs. 3): a taxable supply.
    expect(ids(failuresOf((c) => {
      swissWithRepresentative(c);
      Object.assign(c.obt.decisions[0], { place_of_supply: { country: 'DE', rule: 'goods' }, vat_category: 'E', vatex: 'VATEX-EU-F', treatment: 'taxable', scheme: 'margin_scheme', rate: '0', vat: '0.00',
        law: [{ act: DIRECTIVE, article: '313' }, { act: DIRECTIVE, article: '314' }, { act: 'DE-USTG', article: '3 Abs. 6 Satz 1' }, { act: 'DE-USTG', article: '25a Abs. 1' }], de: { mention: 'Gebrauchtgegenstände/Sonderregelung' },
        basis: { facts: [{ kind: 'seller_establishment', source: 'seller_stated' }, { kind: 'buyer_taxable_status', source: 'seller_stated' }, { kind: 'supply_location', source: 'seller_stated' }, { kind: 'supply_nature', source: 'seller_stated' }] } });
      Object.assign(c.obt.document, { vat: '0.00', gross: '1000.00' });
    }))).toEqual(['OBT-DE-2-05']);
    // The travel agent's share for travel services bought in outside the Community is a margin decision too (Part 3
    // OBT-RCP-5.5-15), and it is exempt (§ 25 Abs. 2; Directive Art. 309): category E, `zero_rated_credit`, so it
    // leaves the Fiskalvertretung standing as the doctor's care does.
    expect(failuresOf((c) => { swissWithRepresentative(c); travelOutsideTheUnion(c); }, 'OBT-DE-2-05')).toEqual([]);
    // A decision placed in another State does not count: Germany's example is a service placed in France.
    expect(failuresOf((c) => { c.obt.seller.country = 'CH'; c.obt.seller.tax_representative = { tax_id: 'DE123456789' }; }, 'OBT-DE-2-05')).toEqual([]);
  });
});

describe('clause 3: the `de` block of a decision, and German law', () => {
  it('OBT-DE-3-01: no member but mention', () => {
    expect(ids(failuresOf((c) => { c.obt.decisions[0].de!.aeat_code = 'N2'; }))).toEqual(['OBT-DE-3-01']);
  });
  it('OBT-DE-3-02: a decision placed in Germany names no region', () => {
    expect(ids(failuresOf((c) => { domestic(c); c.obt.decisions[0].place_of_supply.region = 'helgoland'; }))).toEqual(['OBT-DE-3-02']);
  });
  it('OBT-DE-3-03: a German act is a code of Annex A', () => {
    expect(ids(failuresOf((c) => { c.obt.decisions[0].law.push({ act: 'DE-USTDV', article: '33' }); }))).toEqual(['OBT-DE-3-03']);
  });
  it('OBT-DE-3-06: the share of § 25 Abs. 2 (Directive Art. 309) is a margin decision, zero_rated_credit with VATEX-EU-309 (Part 3 OBT-RCP-5.5-15)', () => {
    expect(checkReceiptClaims((() => { const c = german(); travelOutsideTheUnion(c); return c; })()).failures).toEqual([]);
    // Written with no scheme, or as taxable, it is refused by Part 3's own rule, before any rule of this annex reads it.
    for (const change of [(d: Record<string, unknown>) => { delete d.scheme; }, (d: Record<string, unknown>) => { d.treatment = 'taxable'; }]) {
      const c = german(); travelOutsideTheUnion(c); change(c.obt.decisions[0] as unknown as Record<string, unknown>);
      expect(checkReceiptClaims(c).failures.some((f) => f.startsWith('schema'))).toBe(true);
    }
  });
  it('OBT-DE-3-07: a mention holds «Steuerschuldnerschaft des Leistungsempfängers» for a customer who is liable, capital letters aside', () => {
    expect(ids(failuresOf((c) => { c.obt.decisions[0].de!.mention = 'Reverse charge'; }))).toEqual(['OBT-DE-3-07']);
    expect(failuresOf((c) => { c.obt.decisions[0].de!.mention = 'STEUERSCHULDNERSCHAFT DES LEISTUNGSEMPFÄNGERS (reverse charge)'; })).toEqual([]);
    expect(failuresOf((c) => { delete c.obt.decisions[0].de; })).toEqual([]);
  });
  it('OBT-DE-3-07: a mention on the share of § 25 Abs. 2 (VATEX-EU-309) holds the travel agents\' words of VATEX-EU-D (§ 14a Abs. 6 Satz 1; Directive Art. 226(13))', () => {
    expect(failuresOf(travelOutsideTheUnion)).toEqual([]);
    expect(ids(failuresOf((c) => { travelOutsideTheUnion(c); c.obt.decisions[0].de!.mention = 'Steuerfreie Reiseleistung'; }))).toEqual(['OBT-DE-3-07']);
    expect(failuresOf((c) => { travelOutsideTheUnion(c); c.obt.decisions[0].de!.mention = 'SONDERREGELUNG FÜR REISEBÜROS (Rundreise Marokko)'; })).toEqual([]);
    expect(failuresOf((c) => { travelOutsideTheUnion(c); delete c.obt.decisions[0].de; })).toEqual([]);
  });
  it('OBT-DE-3-08: a German article in the annex\'s one form', () => {
    // '4 Nr. 1 a': a Buchstabe without its word. A Nummer with a letter is in the form: § 4 Nr. 4a to 4d are Nummern.
    for (const bad of ['3a Absatz 2 Satz 1', '3a Abs. 2 S. 1', '3a II 1', '4 Nr. 1 a']) {
      expect(ids(failuresOf((c) => { c.obt.decisions[0].law[2] = { act: 'DE-USTG', article: bad }; })), bad).toEqual(['OBT-DE-3-08']);
    }
    for (const good of ['3a Abs. 2', '3a Abs. 2 Satz 1', '4 Nr. 1 Buchst. b', '4 Nr. 4a', '13b Abs. 2 Nr. 10', 'Anlage 3 Nr. 1']) {
      expect(failuresOf((c) => { c.obt.decisions[0].law[2] = { act: 'DE-USTG', article: good }; }), good).toEqual([]);
    }
  });
  it('OBT-DE-3-09: a rate from the list of UStG § 12 Abs. 2 cites its item, and only an item', () => {
    expect(failuresOf((c) => { book(c, [{ act: 'DE-USTG', article: '12 Abs. 2 Nr. 1' }, { act: 'DE-USTG', article: 'Anlage 2 Nr. 49 Buchst. a' }]); })).toEqual([]);
    expect(ids(failuresOf((c) => { book(c, [{ act: 'DE-USTG', article: '12 Abs. 2 Nr. 1' }]); }))).toEqual(['OBT-DE-3-09']);
    expect(ids(failuresOf((c) => { book(c, [{ act: 'DE-USTG', article: 'Anlage 2 Nr. 49' }]); }))).toEqual(['OBT-DE-3-09']);
  });
});

describe('OBT-DE-3-10: Germany\'s form of a place, for a law entry\'s ref (OBT-RCP-5.5-37)', () => {
  it('the article reads into its path, level by level; an Anlage\'s row is in it, each level `pnt`', () => {
    expect(dePathOfArticle('DE-USTG', '3a Abs. 2 Satz 1')).toEqual([{ kind: 'art', label: '3a' }, { kind: 'par', label: '2' }, { kind: 'snt', label: '1' }]);
    expect(dePathOfArticle('DE-USTG', '4 Nr. 1 Buchst. a')).toEqual([{ kind: 'art', label: '4' }, { kind: 'pnt', label: '1' }, { kind: 'pnt', label: 'a' }]);
    expect(dePathOfArticle('DE-USTG', 'Anlage 2 Nr. 32')).toEqual([{ kind: 'anx', label: '2' }, { kind: 'pnt', label: '32' }]);
    expect(dePathOfArticle('DE-USTG', 'Anlage 2 Nr. 54 Buchst. c Doppelbuchst. bb')).toEqual([
      { kind: 'anx', label: '2' }, { kind: 'pnt', label: '54' }, { kind: 'pnt', label: 'c' }, { kind: 'pnt', label: 'bb' },
    ]);
    expect(dePathOfArticle('DE-USTG', 'Anlage 2')).toEqual([{ kind: 'anx', label: '2' }]);
    expect(dePathOfArticle('DE-USTG', 'Anlage 2 Abs. 1')).toBeNull();
    expect(dePathOfArticle('DE-USTG', '3a Absatz 2')).toBeNull();
  });
  it('a ref naming the place the article prints passes', () => {
    expect(checkReceiptClaims(german()).failures).toEqual([]);
  });
  it('a ref naming another place or another act is refused by 5.5-37, with both paths named', () => {
    const other = failuresOf((c) => { c.obt.decisions[0].law[2].ref = 'de:ustg@2026-09-01/art_3a/par_2'; }, 'OBT-RCP-5.5-37');
    expect(other).toHaveLength(1);
    expect(other[0]).toContain('art_3a/par_2/snt_1');
    expect(failuresOf((c) => { c.obt.decisions[0].law[2].ref = 'de:ustdv@2026-09-01/art_3a/par_2/snt_1'; }, 'OBT-RCP-5.5-37')).toHaveLength(1);
  });
  it('the act keys are Annex A\'s', () => {
    expect(DE_ACT_KEYS).toEqual({ 'DE-USTG': 'de:ustg' });
    expect(Object.keys(RECEIPT_ANNEXES.DE.national_acts)).toEqual(Object.keys(DE_ACT_KEYS));
  });
});

describe('clause 3: the rules of a German place on a receipt that Germany does not govern (OBT-RCP-4-04)', () => {
  /** A Spanish seller's online course to a consumer in Germany under the Union OSS (Directive Art. 58; LIVA art. 70.Uno.8.º read a contrario). */
  function spainOssIntoGermany(deLaw: Law[], change?: (c: Claims) => void): string[] {
    const c = structuredClone(SPANISH);
    Object.assign(c.obt.buyer, { country: 'DE', is_business: false, vat_id_on_document: false });
    delete c.obt.buyer.business_proof; delete c.obt.buyer.tax_id;
    c.obt.checks = c.obt.checks.filter((k) => k.what !== 'buyer_vat_number');
    const d = c.obt.decisions[0];
    delete d.vatex; delete d.es;
    Object.assign(d, { place_of_supply: { country: 'DE', rule: 'electronic_service' }, vat_category: 'S', rate: '19', vat: '190.00', treatment: 'taxable', liability: { who: 'supplier' }, scheme: 'oss_union',
      law: [{ act: DIRECTIVE, article: '58' }, { act: 'ES-LIVA', article: '70.Uno.8.º', reading: 'a_contrario' }, ...deLaw],
      basis: { rate: 'standard_default', facts: [{ kind: 'seller_establishment', source: 'seller_stated' }, { kind: 'seller_registration', source: 'seller_stated' }, { kind: 'buyer_taxable_status', source: 'seller_stated' }, { kind: 'buyer_location', source: 'seller_stated' }, { kind: 'supply_nature', source: 'seller_stated' }] } });
    Object.assign(c.obt.document, { vat: '190.00', gross: '1190.00' });
    change?.(c);
    return checkReceiptClaims(c).failures;
  }
  it('OBT-DE-3-11: a receipt another State governs (an OSS supply) that charges Germany\'s VAT cites the article that sets its rate', () => {
    expect(ids(spainOssIntoGermany([{ act: 'DE-USTG', article: '3a Abs. 5 Satz 1' }]))).toEqual(['OBT-DE-3-11']);
    expect(spainOssIntoGermany([{ act: 'DE-USTG', article: '3a Abs. 5 Satz 1' }, { act: 'DE-USTG', article: '12 Abs. 1' }])).toEqual([]);
  });
  it('OBT-DE-3-11 skips a rate that another provision sets (`national_provision`): that decision cites the provision (Part 3 OBT-RCP-5.5-19), such as UStG § 24 Abs. 1 Satz 1', () => {
    // A probe of what the rule reads, as PT-3-14 does: the average rate of 7,8 Prozent of § 24 Abs. 1 Satz 1 Nr. 3 (a farm's
    // supply), with the rate basis `national_provision`, needs no § 12 article. Read as the standard rate, it still does.
    const farmRate = (c: Claims): void => {
      Object.assign(c.obt.decisions[0], { rate: '7.8', vat: '78.00' });
      (c.obt.decisions[0].basis as Record<string, unknown>).rate = 'national_provision';
      Object.assign(c.obt.document, { vat: '78.00', gross: '1078.00' });
    };
    expect(spainOssIntoGermany([{ act: 'DE-USTG', article: '24 Abs. 1 Satz 1 Nr. 3' }], farmRate)).toEqual([]);
    expect(ids(spainOssIntoGermany([{ act: 'DE-USTG', article: '24 Abs. 1 Satz 1 Nr. 3' }]))).toEqual(['OBT-DE-3-11']);
  });
  it('OBT-DE-3-11 reads the governing State, not the seller\'s: an Austrian seller that owes Germany\'s VAT outside the OSS is on a receipt Germany governs (Art. 219a(1))', () => {
    const c = german(); domestic(c);
    c.obt.seller.country = 'AT';
    c.obt.decisions[0].law = c.obt.decisions[0].law.filter((l) => l.article !== '12 Abs. 1');
    expect(c.obt.governing_state).toBe('DE');
    expect(checkReceiptClaims(c).failures).toEqual([]);
  });
  it('a Spanish receipt citing German law is held to Germany\'s form', () => {
    expect(ids(spainOssIntoGermany([{ act: 'DE-USTG', article: '12 Absatz 1' }]))).toContain('OBT-DE-3-08');
  });
  it('a Spanish receipt is read by Spain\'s annex only: no rule of Germany\'s top block', () => {
    expect(spainOssIntoGermany([{ act: 'DE-USTG', article: '12 Abs. 1' }]).filter((f) => /^OBT-DE-[12]-/.test(f))).toEqual([]);
  });
});

describe('clause 4: the `de` block of `withholding`', () => {
  it('OBT-DE-4-01: no member in version 0', () => {
    expect(ids(failuresOf((c) => { c.obt.withholding.de = { basis: 'estg_48' }; }))).toEqual(['OBT-DE-4-01']);
    expect(RECEIPT_ANNEXES.DE.withholding_bases).toEqual({});
  });
});
