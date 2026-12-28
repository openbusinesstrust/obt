/**
 * OBT Part 7, Annex FR (obt-part7-fr-annex.md): the rules of the French annex, OBT-FR-1-02 to 4-01, and 1-07 with Part
 * 3's 5.4-09. France has no example receipt yet (its Annex E is open), so the receipt here is Spain's example (`receipt-v0/example-claims-es.json`) with a
 * French seller: a service to a German business, placed in Germany (Directive Art. 44; CIBS art. L. 211-92, with its
 * `ref`), whose customer is liable (Art. 196), reported to the DGFiP by the e-reporting, kept 10 calendar years. Each
 * broken copy changes one thing and is refused by its rule; each other form the law allows is taken.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims, RECEIPT_ANNEXES } from '../receiptCheck.js';
import { frPathOfArticle, FR_ACT_KEYS } from '../lawEntryRefFr.js';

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
type Decision = Record<string, unknown> & { law: Law[]; fr?: Record<string, unknown>; place_of_supply: Record<string, unknown> };
type Obt = Record<string, unknown> & {
  seller: Record<string, unknown>;
  buyer: Record<string, unknown>;
  document: Record<string, unknown>;
  decisions: Decision[];
  report?: Array<Record<string, unknown>>;
  withholding: Record<string, unknown>;
  fr?: Record<string, unknown>;
  es?: Record<string, unknown>;
};
type Claims = Record<string, unknown> & { exp: number; obt: Obt };
const SPANISH = JSON.parse(fs.readFileSync(path.join(SPEC, 'example-claims-es.json'), 'utf8')) as Claims;

/** A receipt France governs, a fresh copy for each test. */
function french(): Claims {
  const c = structuredClone(SPANISH);
  delete c.obt.es;
  for (const d of c.obt.decisions) delete d.es;
  Object.assign(c.obt.seller, { country: 'FR', tax_id: 'FR00123456789' });
  // The customer owes the VAT in Germany, so the seller's State governs (OBT-RCP-4-02, Directive Art. 219a(2)(a)(i)).
  c.obt.governing_state = 'FR';
  c.exp = Date.UTC(2027 + 10 + 1, 0, 1) / 1000;
  c.obt.report = [{ to: 'FR-DGFIP', regime: 'FR-EREPORTING', by: 'issuer', result: 'accepted', time: '2027-01-14T10:01:58Z' }];
  c.obt.decisions[0].law = [{ act: DIRECTIVE, article: '44' }, { act: DIRECTIVE, article: '196' },
    { act: 'FR-CIBS', article: 'L. 211-92', ref: 'fr:cibs@2027-01-01/art_l211-92' }];
  return c;
}

/** The failures of a changed receipt: the schema takes it (OBT-RCP-5.1-12: no rule reads what it refuses). */
function failuresOf(change: (c: Claims) => void, prefix = 'OBT-FR-'): string[] {
  const c = french();
  change(c);
  const failures = checkReceiptClaims(c).failures;
  expect(failures.filter((f) => f.startsWith('schema'))).toEqual([]);
  return failures.filter((f) => f.startsWith(prefix));
}
/** The invoice a credit or debit note corrects (Part 3: a 381 or a 383 names it). */
const PRECEDING = [{ number: '2027-A/117', issue_date: '2027-01-10' }];
const ids = (failures: string[]): string[] => [...new Set(failures.map((f) => f.slice(0, f.indexOf(':'))))];
/** The same receipt with its tax point (the supply) on 13 December 2026, when the CGI's VAT articles are still in force. */
const in2026 = (c: Claims): void => { Object.assign(c.obt.document, { issue_date: '2026-12-14', supply_date: '2026-12-13' }); };

/** A decision placed in France that charges French VAT at 20 %, its seller liable. */
function frenchVat(c: Claims, place: Record<string, unknown> = { country: 'FR', region: 'mainland', rule: 'general_service' }): void {
  Object.assign(c.obt.buyer, { country: 'FR', tax_id: 'FR00987654321' });
  const d = c.obt.decisions[0];
  delete d.vatex;
  Object.assign(d, { place_of_supply: place, liability: { who: 'supplier' }, vat_category: 'S', rate: '20', vat: '200.00',
    law: [{ act: DIRECTIVE, article: '45' }, { act: 'FR-CGI', article: '278' }] });
  Object.assign(c.obt.document, { vat: '200.00', gross: '1200.00' });
}

/**
 * A German seller's receipt through the Union OSS, its decision placed in France: Germany, the State of identification,
 * governs it (OBT-RCP-4-02, Directive Art. 219a(2)(b)), so it meets only the French rules that hold on every receipt.
 */
function germanSeller(c: Claims, frLaw: Law[], basisRate?: string): void {
  frenchVat(c);
  Object.assign(c.obt.seller, { country: 'DE', tax_id: 'DE123456789' });
  c.obt.governing_state = 'DE';
  delete c.obt.report;
  c.obt.decisions[0].scheme = 'oss_union';
  c.obt.decisions[0].law = [{ act: DIRECTIVE, article: '45' }, ...frLaw];
  if (basisRate) c.obt.decisions[0].basis = { ...(c.obt.decisions[0].basis as Record<string, unknown>), rate: basisRate };
}

describe('Annex FR: the annex, its twin and the receipt', () => {
  it('France\'s annex is in the checker, keyed by its own country, and its twin is the spec\'s file byte for byte', () => {
    expect(RECEIPT_ANNEXES.FR.country).toBe('FR');
    expect(fs.readFileSync(path.join(HERE, '../data/fr-annex-v0.json')).equals(fs.readFileSync(path.join(SPEC, 'fr-annex-v0.json')))).toBe(true);
  });
  it('the French receipt passes every rule', () => {
    expect(checkReceiptClaims(french()).failures).toEqual([]);
  });
  it('the keeping period is 10 calendar years after the year of the document (OBT-FR-1-02)', () => {
    expect(failuresOf((c) => { c.exp = Date.UTC(2027 + 6 + 1, 0, 1) / 1000; }, 'OBT-RCP-5.2-05')).toEqual(['OBT-RCP-5.2-05: exp 2019686400, want 2145916800 (1 January 2038)']);
  });
  it('a French place\'s act key and path (OBT-FR-3-10)', () => {
    expect(FR_ACT_KEYS).toEqual({ 'FR-CGI': 'fr:cgi', 'FR-CIBS': 'fr:cibs' });
    expect(frPathOfArticle('FR-CIBS', 'L. 211-92')?.map((s) => `${s.kind}_${s.label}`)).toEqual(['art_l211-92']);
  });
  it('no place is in both term_places and places_without_path, or under a place with no path (Annex C)', () => {
    const twin = JSON.parse(fs.readFileSync(path.join(SPEC, 'fr-annex-v0.json'), 'utf8')) as {
      national: { term_places: Record<string, string[]>; places_without_path: Record<string, string[]> };
    };
    const { term_places: terms, places_without_path: noPath } = twin.national;
    expect(Object.values(terms).flat().length).toBeGreaterThan(0);
    expect(Object.values(noPath).flat().length).toBeGreaterThan(0);
    const clash = Object.entries(terms).flatMap(([act, places]) => places
      .filter((p) => (noPath[act] ?? []).some((q) => p === q || p.startsWith(`${q}, `)))
      .map((p) => `${act} ${p}`));
    expect(clash).toEqual([]);
  });
});

describe('Annex FR, clause 2: the receipt\'s fr block and the document', () => {
  it('the fr block holds no member (OBT-FR-2-01)', () => {
    expect(ids(failuresOf((c) => { c.obt.fr = { kind: 'F1' }; }))).toEqual(['OBT-FR-2-01']);
  });
  it('the document is a 380, a 381 or a 386; a 383 is not a French type (OBT-FR-2-02)', () => {
    expect(ids(failuresOf((c) => { c.obt.document.type = '383'; c.obt.document.preceding = PRECEDING; }))).toEqual(['OBT-FR-2-02']);
    expect(ids(failuresOf((c) => { c.obt.document.type = '386'; }))).not.toContain('OBT-FR-2-02');
  });
  it('a simplified invoice is a 380 or a 381 of at most €150 net in euro, or of the franchise en base (OBT-FR-2-03)', () => {
    const simplified = (net: string) => (c: Claims): void => {
      Object.assign(c.obt.document, { simplified: true, net, gross: net });
      c.obt.decisions[0].net = net;
    };
    expect(failuresOf(simplified('150.00'))).toEqual([]);
    expect(ids(failuresOf(simplified('150.01')))).toEqual(['OBT-FR-2-03']);
    expect(ids(failuresOf((c) => { c.obt.document.simplified = true; }))).toEqual(['OBT-FR-2-03']);
    // In another currency the net in euro is not on the receipt: only the franchise makes it simplified.
    expect(ids(failuresOf((c) => { simplified('100.00')(c); c.obt.document.currency = 'USD'; }))).toEqual(['OBT-FR-2-03']);
    // A prepayment invoice is an invoice too: at most €150 net, it may be simplified.
    expect(failuresOf((c) => { simplified('100.00')(c); c.obt.document.type = '386'; })).toEqual([]);
    expect(ids(failuresOf((c) => { simplified('150.01')(c); c.obt.document.type = '386'; }))).toEqual(['OBT-FR-2-03']);
  });
  it('a credit note that names the invoice it changes may be simplified at any amount (OBT-FR-2-03; CGI art. 289, I, 5)', () => {
    expect(failuresOf((c) => { Object.assign(c.obt.document, { type: '381', preceding: PRECEDING, simplified: true }); })).toEqual([]);
    expect(failuresOf((c) => { Object.assign(c.obt.document, { type: '381', preceding: PRECEDING, simplified: true, currency: 'USD' }); }, 'OBT-FR-2-03')).toEqual([]);
    // Never of an intra-Community supply (art. 242 nonies A, II, b).
    expect(ids(failuresOf((c) => {
      Object.assign(c.obt.document, { type: '381', preceding: PRECEDING, simplified: true });
      Object.assign(c.obt.decisions[0], { vat_category: 'K', vatex: 'VATEX-EU-IC', liability: { who: 'supplier' } });
    }, 'OBT-FR-2-03'))).toEqual(['OBT-FR-2-03']);
  });
  it('a simplified invoice of the franchise en base may be over €150, but never of an intra-Community supply (OBT-FR-2-03)', () => {
    expect(ids(failuresOf((c) => {
      c.obt.document.simplified = true;
      Object.assign(c.obt.decisions[0], { scheme: 'sme', vat_category: 'E', treatment: 'exempt_no_credit', vatex: 'VATEX-FR-FRANCHISE', liability: { who: 'supplier' } });
    }))).not.toContain('OBT-FR-2-03');
    expect(failuresOf((c) => {
      Object.assign(c.obt.document, { simplified: true, net: '100.00', gross: '100.00' });
      Object.assign(c.obt.decisions[0], { net: '100.00', vat_category: 'K', vatex: 'VATEX-EU-IC', liability: { who: 'supplier' } });
    }, 'OBT-FR-2-03')).toEqual(['OBT-FR-2-03: decision 0: an intra-Community supply (VATEX-EU-IC) is never on a simplified invoice (CGI annexe II, art. 242 nonies A, II, b)']);
  });
  it('each report goes to the DGFiP (OBT-FR-2-04)', () => {
    expect(failuresOf((c) => { c.obt.report![0].to = 'ES-AEAT'; }, 'OBT-FR-2-04')).toEqual(['OBT-FR-2-04: report 0: to must be FR-DGFIP']);
  });
});

describe('Annex FR, clause 2: no payment document (OBT-FR-2-02)', () => {
  it('no French kind maps to payment_document, so a payment document France governs is refused (Part 3 OBT-RCP-5.3-25)', () => {
    expect(Object.values(RECEIPT_ANNEXES.FR.document_kinds).flat()).not.toContain('payment_document');
    expect(Object.values(RECEIPT_ANNEXES.PT.document_kinds).flat()).toContain('payment_document');
  });
});

describe('Annex FR, clause 2: a self-billed document (OBT-FR-2-05)', () => {
  /** The customer drew up the invoice under the seller's mandate (CGI art. 289, I, 2); `withAgreement`: the check of 5.7-20. */
  const selfBilled = (c: Claims, withAgreement = true): void => {
    frenchVat(c);
    c.obt.document.self_billed = true;
    const checks = c.obt.checks as Array<Record<string, unknown>>;
    if (withAgreement) checks.push({ what: 'self_billing_agreement', source: 'ISSUER', result: 'valid', time: '2027-01-14T10:00:20Z', by: checks[0].by });
  };
  it('a French invoice may be self-billed: with its agreement checked, it fails no rule more than the same invoice', () => {
    expect(failuresOf((c) => { selfBilled(c); }, 'OBT-')).toEqual(failuresOf((c) => { frenchVat(c); }, 'OBT-'));
  });
  it('with no agreement checked, it fails Part 3 OBT-RCP-5.7-20', () => {
    expect(ids(failuresOf((c) => { selfBilled(c, false); }, 'OBT-RCP-5.7-'))).toEqual(['OBT-RCP-5.7-20']);
  });
});

describe('Annex FR, clause 3: a decision', () => {
  it('the block holds only mention (OBT-FR-3-01)', () => {
    expect(ids(failuresOf((c) => { c.obt.decisions[0].fr = { aeat_code: 'N2' }; }))).toEqual(['OBT-FR-3-01']);
    expect(failuresOf((c) => { c.obt.decisions[0].fr = { mention: 'Autoliquidation' }; })).toEqual([]);
  });
  it('a French place that charges French VAT names mainland or corsica; with no VAT a region is optional (OBT-FR-3-02)', () => {
    expect(failuresOf((c) => { frenchVat(c); }, 'OBT-FR-3-02')).toEqual([]);
    expect(failuresOf((c) => { frenchVat(c, { country: 'FR', region: 'corsica', rule: 'general_service' }); }, 'OBT-FR-3-02')).toEqual([]);
    expect(ids(failuresOf((c) => { frenchVat(c, { country: 'FR', rule: 'general_service' }); }, 'OBT-FR-3-02'))).toEqual(['OBT-FR-3-02']);
    expect(ids(failuresOf((c) => { frenchVat(c, { country: 'FR', region: 'azores', rule: 'general_service' }); }, 'OBT-FR-3-02'))).toEqual(['OBT-FR-3-02']);
    // AE, the buyer liable: no French VAT on the document, so no rate and no region asked.
    const ae = (region?: string) => (c: Claims): void => {
      c.obt.decisions[0].place_of_supply = { country: 'FR', ...(region ? { region } : {}), rule: 'general_service' };
    };
    expect(failuresOf(ae(), 'OBT-FR-3-02')).toEqual([]);
    expect(failuresOf(ae('mainland'), 'OBT-FR-3-02')).toEqual([]);
    expect(ids(failuresOf(ae('azores'), 'OBT-FR-3-02'))).toEqual(['OBT-FR-3-02']);
  });
  it('a French act is FR-CGI or FR-CIBS (OBT-FR-3-03)', () => {
    expect(failuresOf((c) => { c.obt.decisions[0].law.push({ act: 'FR-LPF', article: 'L. 102 B' }); }, 'OBT-FR-3-03')).toEqual(['OBT-FR-3-03: decision 0: FR-LPF is not a French act code']);
  });
  it('a credit note net of tax (VATEX-FR-CNWVAT) is a 381 (OBT-FR-3-05)', () => {
    expect(ids(failuresOf((c) => { c.obt.decisions[0].vatex = 'VATEX-FR-CNWVAT'; }, 'OBT-FR-3-05'))).toEqual(['OBT-FR-3-05']);
    expect(failuresOf((c) => { c.obt.decisions[0].vatex = 'VATEX-FR-CNWVAT'; c.obt.document.type = '381'; c.obt.document.preceding = PRECEDING; }, 'OBT-FR-3-05')).toEqual([]);
  });
  it('a mention holds the words the law fixes, capital letters aside (OBT-FR-3-07)', () => {
    const mention = (m: string, vatex?: string) => (c: Claims): void => {
      c.obt.decisions[0].fr = { mention: m };
      if (vatex) c.obt.decisions[0].vatex = vatex;
    };
    expect(failuresOf(mention('TVA due par le preneur'), 'OBT-FR-3-07')).toEqual(['OBT-FR-3-07: decision 0: the mention holds "Autoliquidation"']);
    expect(failuresOf(mention('AUTOLIQUIDATION - TVA due par le preneur'), 'OBT-FR-3-07')).toEqual([]);
    expect(failuresOf(mention('autoliquidation'), 'OBT-FR-3-07')).toEqual([]);
    // A margin scheme, by its VATEX code (CGI annexe II, art. 242 nonies A, I, 15° and 16°): its category is E, its
    // treatment `taxable` and its scheme `margin_scheme` (Part 3 OBT-RCP-5.5-15).
    const margin = (m: string) => (c: Claims): void => {
      mention(m, 'VATEX-EU-F')(c);
      Object.assign(c.obt.decisions[0], { vat_category: 'E', treatment: 'taxable', scheme: 'margin_scheme', liability: { who: 'supplier' } });
    };
    expect(failuresOf(margin('Biens d\'occasion'), 'OBT-FR-3-07')).toEqual(['OBT-FR-3-07: decision 0: the mention holds "Régime particulier-Biens d\'occasion"']);
    expect(failuresOf(margin('régime particulier-biens d\'occasion'), 'OBT-FR-3-07')).toEqual([]);
    // The share a travel agents' scheme exempts outside the Union (VATEX-EU-309, CGI art. 262 bis) takes the travel
    // agents' words: 15° asks for them whenever the scheme applies.
    const outsideTheUnion = (m: string) => (c: Claims): void => {
      mention(m, 'VATEX-EU-309')(c);
      Object.assign(c.obt.decisions[0], { vat_category: 'E', treatment: 'zero_rated_credit', scheme: 'margin_scheme', liability: { who: 'supplier' } });
    };
    expect(failuresOf(outsideTheUnion('Régime particulier-Biens d\'occasion'), 'OBT-FR-3-07')).toEqual(['OBT-FR-3-07: decision 0: the mention holds "Régime particulier-Agences de voyages"']);
    expect(failuresOf(outsideTheUnion('Régime particulier-Agences de voyages'), 'OBT-FR-3-07')).toEqual([]);
    // A typographic apostrophe (U+2019): Part 3's text form takes the straight one only, so the schema refuses the
    // mention before the rule reads it (OBT-RCP-5.1-12). The rule folds U+2019 to the straight apostrophe all the same.
    const curly = french();
    margin('Régime particulier-Biens d\u2019occasion')(curly);
    expect(checkReceiptClaims(curly).failures.filter((f) => f.startsWith('schema')).length).toBeGreaterThan(0);
  });
  it('a French article is in the annex\'s form (OBT-FR-3-08)', () => {
    for (const article of ['art. L211-92', 'L211-92', 'L.211-92', '259 D I 2', '259 D, I, 2.']) {
      expect(ids(failuresOf((c) => { c.obt.decisions[0].law[2] = { act: 'FR-CIBS', article }; }, 'OBT-FR-3-08')), article).toEqual(['OBT-FR-3-08']);
    }
    for (const article of ['259 D, I, 2', '278-0 bis, A, 1°, a', '297, I, 1, 5°, b', '279, b quater']) {
      expect(failuresOf((c) => { c.obt.decisions[0].law[2] = { act: 'FR-CGI', article }; }, 'OBT-FR-3-08'), article).toEqual([]);
    }
  });
  it('a French entry\'s ref names the place its article reads into (OBT-FR-3-10)', () => {
    expect(failuresOf((c) => { c.obt.decisions[0].law[2].ref = 'fr:cibs@2027-01-01/art_l211-93'; }, 'OBT-RCP-5.5-37')).not.toEqual([]);
  });
  it('a rate from the reduced-rate articles cites its item: the CGI\'s to 31 December 2026 (OBT-FR-3-09)', () => {
    expect(ids(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CGI', article: '278' }], 'national_list_item'); in2026(c); }, 'OBT-FR-3-09'))).toEqual(['OBT-FR-3-09']);
    expect(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CGI', article: '279, b quater' }], 'national_list_item'); in2026(c); }, 'OBT-FR-3-09')).toEqual([]);
  });
  it('from 1 January 2027 the CGI\'s rate articles are repealed, and the item is a place of the CIBS (OBT-FR-3-09)', () => {
    expect(ids(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CGI', article: '279, b quater' }], 'national_list_item'); }, 'OBT-FR-3-09'))).toEqual(['OBT-FR-3-09']);
    expect(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CIBS', article: 'L. 213-219' }], 'national_list_item'); }, 'OBT-FR-3-09')).toEqual([]);
    expect(ids(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CIBS', article: 'L. 213-219' }], 'national_list_item'); in2026(c); }, 'OBT-FR-3-09'))).toEqual(['OBT-FR-3-09']);
  });
  it('on a receipt another State governs (an OSS supply), France\'s VAT cites the article that sets its rate: to 31 December 2026 the CGI\'s (OBT-FR-3-11)', () => {
    expect(ids(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CGI', article: '259 D, I, 1' }]); in2026(c); }, 'OBT-FR-3-11'))).toEqual(['OBT-FR-3-11']);
    expect(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CGI', article: '259 D, I, 1' }, { act: 'FR-CGI', article: '278' }]); in2026(c); }, 'OBT-FR-3-11')).toEqual([]);
    expect(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CGI', article: '279, b quater' }]); in2026(c); }, 'OBT-FR-3-11')).toEqual([]);
    expect(ids(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CIBS', article: 'L. 213-151' }]); in2026(c); }, 'OBT-FR-3-11'))).toEqual(['OBT-FR-3-11']);
  });
  it('from 1 January 2027 the general rate is CIBS art. L. 213-151, and CGI art. 278 is repealed (OBT-FR-3-11)', () => {
    expect(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CIBS', article: 'L. 211-146' }, { act: 'FR-CIBS', article: 'L. 213-151' }]); }, 'OBT-FR-3-11')).toEqual([]);
    expect(ids(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CGI', article: '278' }]); }, 'OBT-FR-3-11'))).toEqual(['OBT-FR-3-11']);
    expect(ids(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CIBS', article: 'L. 211-146' }]); }, 'OBT-FR-3-11'))).toEqual(['OBT-FR-3-11']);
    // A reduced rate: its item, a place of the CIBS (OBT-FR-3-09).
    expect(failuresOf((c) => { germanSeller(c, [{ act: 'FR-CIBS', article: 'L. 213-219' }], 'national_list_item'); }, 'OBT-FR-3-11')).toEqual([]);
    // France's own seller: the rule is not France's to ask on its own receipt (OBT-RCP-5.5-18).
    expect(failuresOf((c) => { frenchVat(c); c.obt.decisions[0].law = [{ act: DIRECTIVE, article: '45' }]; }, 'OBT-FR-3-11')).toEqual([]);
  });
  it('a rate another provision sets (national_provision) is not read: from 1 January 2027 Corsica\'s particular rates are set by the CIBS\'s own rows, not by L. 213-151 (OBT-FR-3-11)', () => {
    // CIBS art. L. 213-151: «Les niveaux des taux particuliers mentionnés au 2° du même article L. 213-150 ... sont ceux
    // prévus par les dispositions des sous-sections 2 à 7 de la présente section»; L. 213-230 gives 0,9 % in Corsica
    // for the first 140 performances of a play (L. 213-231). Part 3 OBT-RCP-5.5-19 makes the decision cite them.
    const corsica = (c: Claims, basisRate: string): void => {
      germanSeller(c, [{ act: 'FR-CIBS', article: 'L. 213-230' }, { act: 'FR-CIBS', article: 'L. 213-231' }], basisRate);
      Object.assign(c.obt.decisions[0], { place_of_supply: { country: 'FR', region: 'corsica', rule: 'cultural_activity' }, rate: '0.9' });
    };
    expect(failuresOf((c) => { corsica(c, 'national_provision'); }, 'OBT-FR-3-11')).toEqual([]);
    // A standard_default rate still cites the general rate's article.
    expect(ids(failuresOf((c) => { corsica(c, 'standard_default'); }, 'OBT-FR-3-11'))).toEqual(['OBT-FR-3-11']);
  });
  it('OBT-FR-3-11 reads the governing State, not the seller\'s: a German seller that owes France\'s VAT outside the OSS is on a receipt France governs (Art. 219a(1))', () => {
    expect(failuresOf((c) => {
      germanSeller(c, [{ act: 'FR-CGI', article: '259 D, I, 1' }]);
      c.obt.governing_state = 'FR';
      delete c.obt.decisions[0].scheme;
    }, 'OBT-FR-3-11')).toEqual([]);
  });
});

describe('Annex FR, clause 4: withholding', () => {
  it('the fr block of withholding holds no member (OBT-FR-4-01)', () => {
    expect(ids(failuresOf((c) => { c.obt.withholding.fr = { basis: 'cgi_182_b' }; }))).toEqual(['OBT-FR-4-01']);
  });

  it('a fr block is France\'s on a receipt another State governs (OBT-RCP-5.6-05)', () => {
    const c = structuredClone(SPANISH);
    c.obt.withholding.fr = { basis: 'cgi_182_b' };
    expect(ids(checkReceiptClaims(c).failures.filter((f) => f.startsWith('OBT-FR-')))).toEqual(['OBT-FR-4-01']);
  });
});

describe('Annex FR, clause 1: the tax representative (OBT-FR-1-07)', () => {
  it('the twin: a seller established outside the Union shall have one, and the invoice names it', () => {
    expect(RECEIPT_ANNEXES.FR.tax_representative).toMatchObject({ required_for: 'non_union_sellers', on_document: true });
    // The States of the arrêté du 15 mai 2013 are not read yet (open).
    expect(RECEIPT_ANNEXES.FR.tax_representative.except).toEqual([]);
  });

  /** A seller established outside the Union that owes French VAT itself: no special scheme, the supplier liable. */
  const nonUnionSeller = (c: Claims): void => {
    frenchVat(c);
    c.obt.seller.country = 'US';
  };
  it('such a seller that charges French VAT names its representative (OBT-RCP-5.4-09)', () => {
    expect(ids(failuresOf(nonUnionSeller, 'OBT-RCP-5.4-'))).toEqual(['OBT-RCP-5.4-09']);
    expect(failuresOf((c) => { nonUnionSeller(c); c.obt.seller.tax_representative = { tax_id: 'FR00999999999' }; }, 'OBT-RCP-5.4-')).toEqual([]);
  });
});
