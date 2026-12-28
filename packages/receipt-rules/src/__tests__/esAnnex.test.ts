/**
 * OBT Part 7, Annex ES (obt-part7-es-annex.md): the rules of the Spanish annex, OBT-ES-2-01 to 4-08. The example is
 * Spain's example receipt (`receipt-v0/example-claims-es.json`, Annex E): a Spanish seller, a German business buyer, a
 * service whose customer is liable in Germany (LIVA art. 69.Uno.1.º read a contrario, with its `ref`; Directive Arts. 44
 * and 196), the AEAT's code N2, an F1 reported to the AEAT under VERI*FACTU. Each broken copy changes one thing and is refused by its rule; each other form the law
 * allows is taken.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims, RECEIPT_ANNEXES } from '../receiptCheck.js';
import { esPathOfArticle, ES_ACT_KEYS } from '../lawEntryRefEs.js';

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
type Law = { act: string; article: string; reading?: string; ref?: string };
type Decision = Record<string, unknown> & { law: Law[]; es?: Record<string, unknown>; place_of_supply: Record<string, unknown> };
type Obt = Record<string, unknown> & {
  seller: Record<string, unknown>;
  document: Record<string, unknown>;
  decisions: Decision[];
  report: Array<Record<string, unknown>>;
  withholding: Record<string, unknown>;
  es?: Record<string, unknown>;
  pt?: Record<string, unknown>;
};
type Claims = Record<string, unknown> & { exp: number; obt: Obt };
const vectors = JSON.parse(fs.readFileSync(path.join(SPEC, 'vectors.json'), 'utf8')) as { valid: Array<{ claims: Claims }> };
const EXAMPLE = JSON.parse(fs.readFileSync(path.join(SPEC, 'example-claims-es.json'), 'utf8')) as Claims;

/** Spain's example receipt, a fresh copy for each test. */
function spanish(): Claims {
  return structuredClone(EXAMPLE);
}

/** The failures of a changed example: the schema takes it (OBT-RCP-5.1-12: no rule reads what it refuses). */
function failuresOf(change: (c: Claims) => void, prefix = 'OBT-ES-', base: () => Claims = spanish): string[] {
  const c = base();
  change(c);
  const failures = checkReceiptClaims(c).failures;
  expect(failures.filter((f) => f.startsWith('schema'))).toEqual([]);
  return failures.filter((f) => f.startsWith(prefix));
}
const ids = (failures: string[]): string[] => [...new Set(failures.map((f) => f.slice(0, f.indexOf(':'))))];

describe('Annex ES: the annex, its twin and the example', () => {
  it('Spain\'s annex is in the checker, keyed by its own country, and its twin is the spec\'s file byte for byte', () => {
    expect(RECEIPT_ANNEXES.ES.country).toBe('ES');
    expect(fs.readFileSync(path.join(HERE, '../data/es-annex-v0.json')).equals(fs.readFileSync(path.join(SPEC, 'es-annex-v0.json')))).toBe(true);
  });
  it('the Spanish example passes every rule', () => {
    expect(checkReceiptClaims(spanish()).failures).toEqual([]);
  });
  it('the keeping period is 5 calendar years after the year of the document (OBT-ES-1-02)', () => {
    expect(failuresOf((c) => { c.exp = Date.UTC(2027 + 10 + 1, 0, 1) / 1000; }, 'OBT-RCP-5.2-05')).not.toEqual([]);
  });
  it('the keeping period counts from the tax point\'s year when it is later than the document\'s (OBT-ES-1-02, 1-06)', () => {
    const in2034 = Date.UTC(2034, 0, 1) / 1000;
    // An invoice issued before the supply: the tax point is the supply, in the next year (LIVA art. 75.Uno.2.º).
    const early = (c: Claims): void => { c.obt.document.issue_date = '2027-01-14'; c.obt.document.supply_date = '2028-01-11'; };
    expect(failuresOf((c) => { early(c); }, 'OBT-RCP-5.2-05')).toEqual(['OBT-RCP-5.2-05: exp 1988150400, want 2019686400 (1 January 2034)']);
    expect(failuresOf((c) => { early(c); c.exp = in2034; }, 'OBT-RCP-5.2-05')).toEqual([]);
    // The end of a supply period, and a tax point the document states.
    expect(failuresOf((c) => { delete c.obt.document.supply_date; c.obt.document.supply_period = { start: '2027-12-01', end: '2028-01-31' }; c.exp = in2034; }, 'OBT-RCP-5.2-05')).toEqual([]);
    expect(failuresOf((c) => { c.obt.document.chargeable_date = '2028-02-01'; c.exp = in2034; }, 'OBT-RCP-5.2-05')).toEqual([]);
    // A tax point before the issue year changes nothing: the document's year counts.
    expect(failuresOf((c) => { c.obt.document.supply_date = '2026-12-30'; }, 'OBT-RCP-5.2-05')).toEqual([]);
  });
  it('under the cash accounting scheme with no tax point stated, the year after the supply counts (OBT-ES-1-02; LIVA art. 163 terdecies.Uno)', () => {
    expect(failuresOf((c) => { c.obt.document.cash_accounting = true; }, 'OBT-RCP-5.2-05')).toEqual(['OBT-RCP-5.2-05: exp 1988150400, want 2019686400 (1 January 2034)']);
    expect(failuresOf((c) => { c.obt.document.cash_accounting = true; c.exp = Date.UTC(2034, 0, 1) / 1000; }, 'OBT-RCP-5.2-05')).toEqual([]);
    // The payment came before the receipt was sealed: the document states it.
    expect(failuresOf((c) => { c.obt.document.cash_accounting = true; c.obt.document.chargeable_date = '2027-01-20'; }, 'OBT-RCP-5.2-05')).toEqual([]);
  });
  it('another State\'s keeping period still counts from the document\'s year', () => {
    const c = structuredClone(vectors.valid[0].claims);
    const year = Number(String(c.obt.document.issue_date).slice(0, 4));
    c.obt.document.chargeable_date = `${year + 1}-01-05`;
    expect(checkReceiptClaims(c).failures.filter((f) => f.startsWith('OBT-RCP-5.2-05'))).toEqual([]);
  });
});

describe('clause 2: the top `es` block', () => {
  it('OBT-ES-2-01: no member but kind and rectification', () => {
    expect(ids(failuresOf((c) => { c.obt.es = { kind: 'F1', atcud: 'X' }; }))).toEqual(['OBT-ES-2-01']);
  });
  it('OBT-ES-2-02: an AEAT invoice type that fits document.type', () => {
    expect(ids(failuresOf((c) => { c.obt.es = { kind: 'FT' }; }))).toEqual(['OBT-ES-2-02']);
    expect(ids(failuresOf((c) => { c.obt.es = { kind: 'R1', rectification: 'I' }; }))).toEqual(['OBT-ES-2-02']);
    expect(failuresOf((c) => { c.obt.document.type = '386'; })).toEqual([]);
  });
  it('OBT-ES-2-02: no kind maps to payment_document, so a payment document Spain governs is refused (OBT-RCP-5.3-25; the case in receipt-v0/cases.mjs)', () => {
    const types = Object.values(RECEIPT_ANNEXES.ES.document_kinds).flat();
    expect(types.length).toBeGreaterThan(0);
    expect(types).not.toContain('payment_document');
  });
  it('OBT-ES-2-03: a simplified invoice is an F2 or an R5, and an F2 need not be simplified', () => {
    expect(ids(failuresOf((c) => { c.obt.document.simplified = true; }))).toEqual(['OBT-ES-2-03']);
    expect(failuresOf((c) => { c.obt.document.simplified = true; c.obt.es = { kind: 'F2' }; })).toEqual([]);
    expect(failuresOf((c) => { c.obt.es = { kind: 'F2' }; })).toEqual([]);
  });
  it('OBT-ES-2-04: a rectificativa names its rectification, I (por diferencias), and only it does', () => {
    const credit = (c: Claims, es: Record<string, unknown>): void => {
      c.obt.document.type = '381';
      c.obt.document.preceding = [{ number: 'F1 2027/101', issue_date: '2027-01-10' }];
      c.obt.es = es;
    };
    expect(failuresOf((c) => credit(c, { kind: 'R1', rectification: 'I' }))).toEqual([]);
    expect(failuresOf((c) => credit(c, { kind: 'R5', rectification: 'I' }))).toEqual([]);
    expect(ids(failuresOf((c) => credit(c, { kind: 'R1' })))).toEqual(['OBT-ES-2-04']);
    expect(ids(failuresOf((c) => credit(c, { kind: 'R1', rectification: 'S' })))).toEqual(['OBT-ES-2-04']);
    expect(ids(failuresOf((c) => { c.obt.es = { kind: 'F1', rectification: 'I' }; }))).toEqual(['OBT-ES-2-04']);
  });
  it('OBT-ES-2-05: each report goes to an authority of its regime', () => {
    const report = (to: string, regime: string) => (c: Claims): void => { c.obt.report[0].to = to; c.obt.report[0].regime = regime; };
    expect(failuresOf(report('ES-AEAT', 'ES-SII'))).toEqual([]);
    expect(failuresOf(report('ES-DFB', 'ES-TICKETBAI'))).toEqual([]);
    expect(failuresOf(report('ES-HTN', 'ES-NAVARRA'))).toEqual([]);
    expect(ids(failuresOf(report('ES-AEAT', 'ES-TICKETBAI')))).toEqual(['OBT-ES-2-05']);
    expect(ids(failuresOf(report('ES-DFA', 'ES-VERIFACTU')))).toEqual(['OBT-ES-2-05']);
    expect(ids(failuresOf(report('PT-AT', 'ES-SII')))).toEqual(['OBT-ES-2-05']);
  });
  it('OBT-ES-2-05: a regime the annex does not list is refused once, by OBT-RCP-5.8-06', () => {
    const c = spanish();
    c.obt.report[0].regime = 'PT-SAFT';
    const failures = checkReceiptClaims(c).failures;
    expect(ids(failures)).toEqual(['OBT-RCP-5.8-06']);
  });
  it('OBT-ES-2-06: a self-billed document («facturación por el destinatario») has a receipt, under the prior agreement', () => {
    const named = (start: string) => {
      const v = vectors.valid.find((x) => (x as { name?: string }).name?.startsWith(start));
      if (!v) throw new Error(`no vector: ${start}`);
      return structuredClone(v.claims);
    };
    for (const start of ['a Spanish self-billed invoice («facturación por el destinatario»)', 'a Spanish self-billed invoice with the seller\'s acceptance held at issue']) {
      const c = named(start);
      expect(c.obt.governing_state).toBe('ES');
      expect(c.obt.document.self_billed).toBe(true);
      expect(checkReceiptClaims(c).failures).toEqual([]);
    }
    // Without the agreement (invoicing regulation art. 5.2 a)), Part 3 refuses it.
    const c = named('a Spanish self-billed invoice («facturación por el destinatario»)');
    c.obt.checks = (c.obt.checks as Array<{ what: string }>).filter((k) => k.what !== 'self_billing_agreement');
    expect(ids(checkReceiptClaims(c).failures)).toEqual(['OBT-RCP-5.7-20']);
  });
});

describe('clause 3: the `es` block of a decision, and Spanish law', () => {
  const first = (change: (d: Decision) => void) => (c: Claims): void => change(c.obt.decisions[0]);
  it('OBT-ES-3-01: no member but aeat_code and mention', () => {
    expect(ids(failuresOf(first((d) => { d.es = { aeat_code: 'N2', saft_exemption_code: 'M40' }; })))).toEqual(['OBT-ES-3-01']);
  });
  it('OBT-ES-3-02: a decision placed in Spain names no region', () => {
    expect(ids(failuresOf(first((d) => { d.place_of_supply = { country: 'ES', rule: 'general_service', region: 'canarias' }; })))).toContain('OBT-ES-3-02');
  });
  it('OBT-ES-3-03: a Spanish act is a code of Annex A', () => {
    expect(ids(failuresOf(first((d) => { d.law.push({ act: 'ES-RIF', article: '6.1 m)' }); })))).toEqual(['OBT-ES-3-03']);
  });
  it('OBT-ES-3-04: a decision with no VAT carries an AEAT code', () => {
    expect(ids(failuresOf(first((d) => { d.es = { mention: 'Inversión del sujeto pasivo' }; })))).toEqual(['OBT-ES-3-04']);
  });
  it('OBT-ES-3-05: the code is one of lists L9 and L10 (E7 and E8 are of the IGIC)', () => {
    expect(ids(failuresOf(first((d) => { d.es = { aeat_code: 'E7' }; })))).toEqual(['OBT-ES-3-05']);
  });
  it('OBT-ES-3-06: the code goes with the category and its VATEX code', () => {
    expect(ids(failuresOf(first((d) => { d.es = { aeat_code: 'N1', mention: 'Inversión del sujeto pasivo' }; })))).toEqual(['OBT-ES-3-06']);
    expect(failuresOf(first((d) => { d.es = { aeat_code: 'S2', mention: 'Inversión del sujeto pasivo' }; }))).toEqual([]);
  });
  it('OBT-ES-3-06: E5 takes K, or E for a new means of transport to a buyer with no VAT number (LIVA art. 25.Dos; Directive Art. 138(2)(a))', () => {
    const e5 = (category: string, vatex?: string) => first((d) => {
      Object.assign(d, { vat_category: category, liability: { who: 'none' } });
      if (vatex === undefined) delete d.vatex; else d.vatex = vatex;
      d.es = { aeat_code: 'E5', mention: 'Exenta por el artículo 25' };
    });
    expect(failuresOf(e5('K', 'VATEX-EU-IC'))).toEqual([]);
    expect(failuresOf(e5('E'))).toEqual([]);
    expect(ids(failuresOf(e5('G', 'VATEX-EU-G')))).toEqual(['OBT-ES-3-06']);
  });
  it('OBT-ES-3-06: S1 with category E is a margin scheme, so it carries scheme margin_scheme and VATEX-EU-D, F, I or J (the share LIVA art. 143 exempts is E6)', () => {
    const marginSale = (vatex: string, scheme?: string) => first((d) => {
      Object.assign(d, { vat_category: 'E', vatex, liability: { who: 'supplier' } });
      if (scheme !== undefined) d.scheme = scheme;
      d.es = { aeat_code: 'S1', mention: 'Régimen especial de los bienes usados' };
    });
    // A margin VATEX code with no scheme stops at the schema (Part 3 OBT-RCP-5.5-15: an entry with VATEX-EU-D, -F, -I,
    // -J or -309 is a margin_scheme entry). S1 with E and another code passes the schema, and this rule refuses it.
    expect(ids(failuresOf(marginSale('VATEX-EU-132-1C')))).toEqual(['OBT-ES-3-06']);
    expect(failuresOf(marginSale('VATEX-EU-F', 'margin_scheme'))).toEqual([]);
    // Part 3 also takes VATEX-EU-309 in a margin scheme, with zero_rated_credit: the share of a travel agent's service
    // that relates to supplies outside the Community (Directive Arts. 309, 153). Spain exempts it (LIVA art. 143), and
    // art. 94.Uno.1.º d) gives the deduction, so its code is E6, never S1, a supply «Sujeta y No exenta».
    const outsideShare = (aeat_code: string) => first((d) => {
      Object.assign(d, { vat_category: 'E', vatex: 'VATEX-EU-309', scheme: 'margin_scheme', treatment: 'zero_rated_credit', liability: { who: 'supplier' } });
      d.es = { aeat_code };
    });
    expect(ids(failuresOf(outsideShare('S1')))).toEqual(['OBT-ES-3-06']);
    expect(failuresOf(outsideShare('E6'))).toEqual([]);
    // VATEX-EU-309 goes with E6 only, and the margin the scheme taxes with S1 only (Annex B).
    for (const code of ['E1', 'E2', 'E3', 'E4', 'E5']) expect(ids(failuresOf(outsideShare(code))), code).toEqual(['OBT-ES-3-06']);
    expect(ids(failuresOf(first((d) => {
      Object.assign(d, { vat_category: 'E', vatex: 'VATEX-EU-D', scheme: 'margin_scheme', treatment: 'taxable', liability: { who: 'supplier' } });
      d.es = { aeat_code: 'E6' };
    })))).toEqual(['OBT-ES-3-06']);
  });
  it('OBT-ES-3-07: the share LIVA art. 143 exempts carries the words of the travel agents\' scheme (invoicing regulation art. 6.1 n))', () => {
    const outside = (mention: string) => first((d) => {
      Object.assign(d, { vat_category: 'E', vatex: 'VATEX-EU-309', scheme: 'margin_scheme', treatment: 'zero_rated_credit', liability: { who: 'supplier' } });
      d.es = { aeat_code: 'E6', mention };
    });
    expect(failuresOf(outside('Régimen especial de las agencias de viajes - exenta, artículo 143'))).toEqual([]);
    expect(ids(failuresOf(outside('Exenta por otros, artículo 143')))).toEqual(['OBT-ES-3-07']);
  });
  it('OBT-ES-3-07: a mention holds «inversión del sujeto pasivo» for a customer who is liable, capital letters aside', () => {
    expect(failuresOf(first((d) => { d.es = { aeat_code: 'N2', mention: 'Operación con inversión del sujeto pasivo - artículo 84.Uno.2.º' }; }))).toEqual([]);
    expect(failuresOf(first((d) => { d.es = { aeat_code: 'N2', mention: 'INVERSIÓN DEL SUJETO PASIVO' }; }))).toEqual([]);
    expect(failuresOf(first((d) => { d.es = { aeat_code: 'N2' }; }))).toEqual([]);
    expect(ids(failuresOf(first((d) => { d.es = { aeat_code: 'N2', mention: 'Operación No Sujeta por Reglas de localización.' }; })))).toEqual(['OBT-ES-3-07']);
  });
  it('OBT-ES-3-08: a Spanish article in the annex\'s one form', () => {
    for (const article of ['84.Uno.2.º a)', '20.Uno.13.º b)', '163 duovicies.Uno.c)', 'disposición adicional sexta', '91.Uno.2.1.º']) {
      expect(failuresOf(first((d) => { d.law.push({ act: 'ES-LIVA', article }); })), article).toEqual([]);
    }
    expect(failuresOf(first((d) => { d.law.push({ act: 'ES-RIVA', article: '24.2 a)' }); }))).toEqual([]);
    // A disposición adicional has its form for the Ley del IVA only.
    expect(ids(failuresOf(first((d) => { d.law.push({ act: 'ES-RIVA', article: 'disposición adicional sexta' }); })))).toEqual(['OBT-ES-3-08']);
    for (const article of ['art. 84', '84.uno.2', '84.Uno.2 a)x', '84.Uno.2.º a) a)b', 'Artículo 84']) {
      expect(ids(failuresOf(first((d) => { d.law.push({ act: 'ES-LIVA', article }); }))), article).toEqual(['OBT-ES-3-08']);
    }
  });
  it('OBT-ES-3-09: a rate from the lists of LIVA art. 91 cites its item, and only an item', () => {
    const listed = (article: string) => first((d) => {
      d.place_of_supply = { country: 'ES', rule: 'general_service' };
      d.basis = { ...(d.basis as Record<string, unknown>), rate: 'national_list_item' };
      d.law.push({ act: 'ES-LIVA', article });
    });
    // An item, with its letra where its letras are items; 91.Uno.4 alone or one of its two números.
    for (const article of ['91.Uno.2.1.º', '91.Dos.1.1.º a)', '91.Uno.1.6.º c)', '91.Uno.4', '91.Uno.4.1.º', '91.Uno.2.10.º']) {
      expect(failuresOf(listed(article)), article).toEqual([]);
    }
    // Letras that exclude (91.Uno.1.1.º) or set conditions (91.Uno.2.10.º), a número whose letras are the items, a
    // repealed letra, a whole apartado, the 0 % rate (a provision, not an item).
    for (const article of ['91.Uno.1.1.º a)', '91.Uno.2.10.º a)', '91.Dos.1.1.º', '91.Uno.1.6.º b)', '91.Uno.1', '91.Cuatro']) {
      expect(ids(failuresOf(listed(article))), article).toEqual(['OBT-ES-3-09']);
    }
  });
});

describe('OBT-ES-3-10: Spain\'s form of a place, for a law entry\'s ref (OBT-RCP-5.5-37)', () => {
  const refFailures = (ref: string, article?: string): string[] => {
    const c = spanish();
    c.obt.decisions[0].law[2].ref = ref;
    if (article !== undefined) c.obt.decisions[0].law[2].article = article;
    return checkReceiptClaims(c).failures;
  };
  it('a ref naming the place the article prints passes', () => {
    expect(refFailures('es:l.1992.37@2026-11-25/art_69/par_uno/pnt_1!a-contrario')).toEqual([]);
  });
  it('a ref naming another place, another kind or another act is refused by 5.5-37, with both paths named', () => {
    const other = refFailures('es:l.1992.37@2026-11-25/art_69/par_uno/pnt_2!a-contrario');
    expect(ids(other)).toEqual(['OBT-RCP-5.5-37']);
    expect(other[0]).toContain('names art_69/par_uno/pnt_2, and the entry\'s article "69.Uno.1.º" is art_69/par_uno/pnt_1');
    expect(ids(refFailures('es:l.1992.37@2026-11-25/art_69/pnt_uno/pnt_1!a-contrario'))).toEqual(['OBT-RCP-5.5-37']);
    expect(ids(refFailures('es:riva@2026-11-25/art_69/par_uno/pnt_1!a-contrario'))).toEqual(['OBT-RCP-5.5-37']);
  });
  it('a disposición adicional is `dsp`, and a ref beside one names it and its levels', () => {
    expect(refFailures('es:l.1992.37@2026-11-25/dsp_adicional-sexta!a-contrario', 'disposición adicional sexta')).toEqual([]);
    expect(refFailures('es:l.1992.37@2026-11-25/dsp_adicional-sexta/pnt_2!a-contrario', 'disposición adicional sexta.2.º')).toEqual([]);
    expect(ids(refFailures('es:l.1992.37@2026-11-25/dsp_adicional-sexta/par_2!a-contrario', 'disposición adicional sexta.2.º'))).toEqual(['OBT-RCP-5.5-37']);
    expect(ids(refFailures('es:l.1992.37@2026-11-25/art_1!a-contrario', 'disposición adicional sexta'))).toEqual(['OBT-RCP-5.5-37']);
  });
  it.each([
    ['84.Uno.2.º a)', 'art_84/par_uno/pnt_2/pnt_a'], // LexPin's own example for Spain
    ['20.Uno.1.º', 'art_20/par_uno/pnt_1'],
    ['91.Uno.2.1.º', 'art_91/par_uno/pnt_2/pnt_1'], // «número 2 del apartado uno del artículo 91»: a número, printed 2
    ['24.2 a)', 'art_24/par_2/pnt_a'], // the RIVA's apartado in a number
    ['7.1.º', 'art_7/pnt_1'], // a número right under the article
    ['13.1.ª a)', 'art_13/pnt_1/pnt_a'],
    ['6.1 a) 1.º', 'art_6/par_1/pnt_a/pnt_1'],
    ['163 duovicies.Uno.c)', 'art_163-duovicies/par_uno/pnt_c'],
    ['20 bis', 'art_20-bis'],
    ['75.Uno.2.º bis', 'art_75/par_uno/pnt_2-bis'],
    ['22.Dieciséis', 'art_22/par_dieciseis'],
    ['22.Uno.3.º.Primero.a)', 'art_22/par_uno/pnt_3/pnt_primero/pnt_a'], // a word under a número is an item
    ['20.Uno.18.º ñ)', 'art_20/par_uno/pnt_18/pnt_n-tilde'],
    ['70.Uno.5.º A) b)', 'art_70/par_uno/pnt_5/pnt_a/pnt_b'],
    // A párrafo where the LexPin path has a `sub` level (LEXPIN-4-14): lists of letras in two or more párrafos.
    ['79.Cinco, párrafo segundo, a)', 'art_79/par_cinco/sub_2/pnt_a'],
    ['79.Cinco, párrafo quinto, b)', 'art_79/par_cinco/sub_5/pnt_b'],
    ['48.Uno.2.º, párrafo primero, a)', 'art_48/par_uno/pnt_2/sub_1/pnt_a'],
    ['20.Uno.22.º B) 2.º, párrafo tercero, c)', 'art_20/par_uno/pnt_22/pnt_b/pnt_2/sub_3/pnt_c'],
    // RIVA art. 20: its first apartado has no number, so its números are in the article's first párrafo.
    ['20, párrafo primero, 1.º', 'art_20/sub_1/pnt_1'],
    ['20.2', 'art_20/par_2'],
    // A disposición adicional and its levels (LEXPIN-4-12), read as an article's.
    ['disposición adicional sexta', 'dsp_adicional-sexta'],
    ['disposición adicional séptima', 'dsp_adicional-septima'],
    ['disposición adicional sexta.2.º', 'dsp_adicional-sexta/pnt_2'],
    ['disposición adicional primera.1', 'dsp_adicional-primera/par_1'],
  ])('%s is %s', (article, place) => {
    expect(esPathOfArticle('ES-LIVA', article)?.map((s) => `${s.kind}_${s.label}`).join('/')).toBe(place);
  });
  it.each(['disposición adicional novena', 'disposición transitoria primera', 'art. 84', "84.Uno.2.º a) a')", '20.uno', '', '79.Cinco, párrafo undécimo, a)',
    '79.Cinco, párrafo segundo a)', '79.Cinco,párrafo segundo, a)'])('"%s" names no place', (article) => {
    expect(esPathOfArticle('ES-LIVA', article)).toBeNull();
  });
  it('the act keys are Annex A\'s', () => {
    const annex = fs.readFileSync(path.resolve(SPEC, '../obt-part7-es-annex.md'), 'utf8');
    const rows = [...annex.matchAll(/^\| `(ES-[A-Z0-9-]+)` \| [^|]+ \| `(es:[^`]+)` \|$/gmu)].map((m) => [m[1], m[2]]);
    expect(Object.fromEntries(rows)).toEqual(ES_ACT_KEYS);
  });
});

describe('clause 3: the rules of a Spanish place on a receipt that Spain does not govern (OBT-RCP-4-04)', () => {
  /** A German seller's electronic service to a consumer in Spain, through the Union OSS, at Spain's general 21 %. */
  const ossIntoSpain = (): Claims => {
    const v = vectors.valid.find((x) => (x as { name?: string }).name?.startsWith('an OSS sale into Spain by a German seller, citing the Spanish rate article'));
    if (!v) throw new Error('no vector of an OSS sale into Spain');
    return structuredClone(v.claims);
  };
  const withSpanishLaw = (articles: string[]): string[] => {
    const c = ossIntoSpain();
    const d = c.obt.decisions[0];
    d.law = [...d.law.filter((l) => l.act !== 'ES-LIVA'), ...articles.map((article) => ({ act: 'ES-LIVA', article }))];
    return ids(checkReceiptClaims(c).failures);
  };
  it('OBT-ES-3-11: Spain\'s VAT on a receipt that another State governs cites the article that sets its rate', () => {
    expect(withSpanishLaw(['90.Uno'])).toEqual([]);
    expect(withSpanishLaw(['70.Uno.4.º a)', '90.Uno'])).toEqual([]);
    expect(withSpanishLaw(['70.Uno.4.º a)'])).toEqual(['OBT-ES-3-11']);
    expect(RECEIPT_ANNEXES.ES.general_rate_article).toBe('90.Uno');
    // The governing State decides, not the seller's: the same receipt with a seller of Spain, Germany governing, fails.
    const c = ossIntoSpain();
    c.obt.decisions[0].law = c.obt.decisions[0].law.filter((l) => !(l.act === 'ES-LIVA' && l.article === '90.Uno'));
    c.obt.seller.country = 'ES';
    expect(ids(checkReceiptClaims(c).failures).filter((f) => f.startsWith('OBT-ES-'))).toEqual(['OBT-ES-3-11']);
    // A rate that another provision sets (a Real Decreto-ley's temporary rate, such as Real Decreto-ley 4/2024 art. 1)
    // cites that provision (OBT-RCP-5.5-19): 3-11 asks no article of the Ley del IVA for it.
    const decree = ossIntoSpain();
    decree.obt.decisions[0].law = decree.obt.decisions[0].law.filter((l) => !(l.act === 'ES-LIVA' && l.article === '90.Uno'));
    decree.obt.decisions[0].basis.rate = 'national_provision';
    expect(ids(checkReceiptClaims(decree).failures).filter((f) => f.startsWith('OBT-ES-'))).toEqual([]);
    // A seller established outside the Union, on a receipt Spain governs: no rate article is asked.
    const nonUnion = vectors.valid.find((x) => (x as { name?: string }).name?.startsWith('an office in Spain let by a seller established outside the Union'));
    if (!nonUnion) throw new Error('no vector of a seller established outside the Union');
    expect(nonUnion.claims.obt.governing_state).toBe('ES');
    expect(nonUnion.claims.obt.decisions[0].law.some((l) => l.article === '90.Uno')).toBe(false);
    expect(checkReceiptClaims(nonUnion.claims).failures).toEqual([]);
  });

  it('OBT-ES-3-13: a decision placed in Spain never waits for the buyer to acknowledge a correction, on any receipt', () => {
    // Spain governs: its rectificativa that lowers Spanish VAT is valid as it is, and refused with the condition alone.
    const note = vectors.valid.find((x) => (x as { name?: string }).name?.startsWith('a rectificativa that lowers Spanish VAT'));
    if (!note) throw new Error('no vector of a Spanish rectificativa');
    const c = structuredClone(note.claims);
    expect(ids(checkReceiptClaims(c).failures)).toEqual([]);
    c.obt.decisions[0].conditions = ['buyer_acknowledgement_pending'];
    expect(ids(checkReceiptClaims(c).failures)).toEqual(['OBT-ES-3-13']);
    // Germany governs an OSS sale into Spain: the Spanish rule holds there too.
    const oss = ossIntoSpain();
    oss.obt.decisions[0].conditions = ['buyer_acknowledgement_pending'];
    expect(ids(checkReceiptClaims(oss).failures).filter((f) => f.startsWith('OBT-ES-'))).toEqual(['OBT-ES-3-13']);
  });

  it('a Portuguese receipt citing Spanish law is held to Spain\'s form', () => {
    const c = structuredClone(vectors.valid[0].claims);
    c.obt.decisions[0].law.push({ act: 'ES-LIVA', article: 'art. 84' });
    expect(ids(checkReceiptClaims(c).failures.filter((f) => f.startsWith('OBT-ES-')))).toEqual(['OBT-ES-3-08']);
    expect(checkReceiptClaims(vectors.valid[0].claims).failures).toEqual([]);
  });
  it('a Portuguese receipt is read by Portugal\'s annex only', () => {
    for (const v of vectors.valid) expect(checkReceiptClaims(v.claims).failures.filter((f) => f.startsWith('OBT-ES-'))).toEqual([]);
  });
});

describe('clause 4: the `es` block of `withholding`', () => {
  // The payer is a business in Spain (OBT-ES-4-07): Spain's office rent, a Spanish business renting the office of a
  // Spanish seller (`receipt-v0/cases.mjs`), whose withholding and seller's number each test sets.
  const rentVector = vectors.valid.find((x) => (x as { name?: string }).name?.startsWith('a Spanish sociedad limitada\'s office rent, withheld at 19 % under the corporate income tax'));
  if (!rentVector) throw new Error('no vector of a Spanish office rent');
  const rent = (): Claims => structuredClone(rentVector.claims);
  const fails = (change: (c: Claims) => void): string[] => failuresOf(change, 'OBT-ES-', rent);
  // A withholding that applies states its base, amount and who withholds (the schema); on the example's 1000.00. The
  // seller is an individual unless a test names its tax number (OBT-ES-4-06 reads it); null leaves it out. Each number
  // fails its check: ES12345678A (DNI 12345678 gives Z), ES?12345675 (1234567 gives 4), PT123456780 (gives 9).
  const PERSON = 'ES12345678A';
  const withholding = (w: Record<string, unknown>, sellerTaxId: string | null = PERSON) => (c: Claims): void => {
    const applied = w.applies === true && typeof w.rate === 'string'
      ? { base: '1000.00', amount: (Number(w.rate) * 10).toFixed(2), by: 'customer' } : {};
    c.obt.withholding = { known_at: 'issue', ...applied, ...w };
    const seller = c.obt.seller as Record<string, unknown>;
    if (sellerTaxId === null) delete seller.tax_id; else seller.tax_id = sellerTaxId;
  };
  it('OBT-ES-4-02: a withholding that applies names its basis, at its rate', () => {
    expect(fails(withholding({ applies: true, rate: '15', es: { basis: 'rirpf_95_1_professional' } }))).toEqual([]);
    expect(fails(withholding({ applies: true, rate: '2.8', es: { basis: 'rirpf_95_1_reduced_ceuta_melilla' } }))).toEqual([]);
    expect(ids(fails(withholding({ applies: true, rate: '7', es: { basis: 'rirpf_95_1_professional' } })))).toEqual(['OBT-ES-4-02']);
    expect(ids(fails(withholding({ applies: true, rate: '23', es: { basis: 'cirs_101_1_b' } })))).toEqual(['OBT-ES-4-02']);
    // Navarra's 20 % on image rights fails under the State's head; it passes only under Navarra's own (OBT-ES-4-08).
    expect(ids(fails(withholding({ applies: true, rate: '20', es: { basis: 'rirpf_101_1_image_rights' } })))).toEqual(['OBT-ES-4-02']);
    // A seller that pays the corporate income tax (RIS art. 66): each head at the RIRPF's rate for the same income.
    expect(fails(withholding({ applies: true, rate: '19', es: { basis: 'ris_66_a_urban_lease' } }))).toEqual([]);
    expect(fails(withholding({ applies: true, rate: '24', es: { basis: 'ris_66_b_image_rights' } }))).toEqual([]);
    expect(fails(withholding({ applies: true, rate: '19', es: { basis: 'ris_66_a_other' } }))).toEqual([]);
    expect(ids(fails(withholding({ applies: true, rate: '15', es: { basis: 'ris_66_a_other' } })))).toEqual(['OBT-ES-4-02']);
    expect(ids(fails(withholding({ applies: true, rate: '19', es: { basis: 'ris_66_b_image_rights' } })))).toEqual(['OBT-ES-4-02']);
    // OBT-ES-4-05: a RIS head of its own where its rate differs from the RIRPF's. A company's Ceuta lease (RIS art. 66 a);
    // LIS art. 128.6 a)) is 9.5 % under its own head and under no other urban-lease head; a non-author's intellectual
    // property and a company's fees as director of another (RIS art. 60.1 a) and c)) are 19 %, not the RIRPF's 15 %.
    expect(fails(withholding({ applies: true, rate: '9.5', es: { basis: 'ris_66_a_urban_lease_ceuta_melilla' } }, 'ESB12345675'))).toEqual([]);
    for (const basis of ['ris_66_a_urban_lease', 'rirpf_100_urban_lease', 'rirpf_100_urban_lease_ceuta_melilla']) {
      expect(ids(fails(withholding({ applies: true, rate: '9.5', es: { basis } })))).toEqual(['OBT-ES-4-02']);
    }
    for (const basis of ['ris_66_a_intellectual_property', 'ris_66_a_director_fees']) {
      expect(fails(withholding({ applies: true, rate: '19', es: { basis } }, 'ESB12345675'))).toEqual([]);
      expect(ids(fails(withholding({ applies: true, rate: '15', es: { basis } }, 'ESB12345675')))).toEqual(['OBT-ES-4-02']);
    }
    expect(ids(fails(withholding({ applies: false, es: { basis: 'rirpf_95_1_professional' } })))).toEqual(['OBT-ES-4-02']);
  });
  it('OBT-ES-4-04: an exception is one of the annex\'s, and only where no withholding applies', () => {
    expect(fails(withholding({ applies: false, es: { waiver: 'lirpf_99_2_diplomatic_mission' } }))).toEqual([]);
    // The exceptions of RIS art. 61, from a seller that pays the corporate income tax (a sociedad limitada), each where no
    // withholding applies. OBT-ES-4-06 refuses an exception of the IRPF from such a seller. No rule ties a RIS exception
    // to the seller's tax (a limit OBT-ES-4-04 names), so no test runs one from an individual.
    for (const waiver of ['ris_61_i_1_employee_housing', 'ris_61_i_2_lease_max_900', 'ris_61_i_3_lessor_without_zero_quota', 'ris_61_i_4_financial_lease',
      'ris_61_j_aie_ute_members', 'ris_61_m_treaty_exempt_entity', 'ris_61_n_tax_group', 'ris_61_o_exempt_entity']) {
      expect(fails(withholding({ applies: false, es: { waiver } }, 'ESB12345675'))).toEqual([]);
    }
    expect(ids(fails(withholding({ applies: true, rate: '19', es: { basis: 'ris_66_a_urban_lease', waiver: 'ris_61_i_2_lease_max_900' } })))).toEqual(['OBT-ES-4-04']);
    expect(ids(fails(withholding({ applies: false, es: { waiver: 'dispensa_101_b' } })))).toEqual(['OBT-ES-4-04']);
    expect(ids(fails(withholding({ applies: true, rate: '15', es: { basis: 'rirpf_95_1_professional', waiver: 'rirpf_75_3_a_exempt_income' } })))).toEqual(['OBT-ES-4-04']);
  });
  it('OBT-ES-4-06: a sociedad anónima or limitada (NIF A or B) names no head of the RIRPF and no exception of the IRPF', () => {
    const professional = { applies: true, rate: '15', es: { basis: 'rirpf_95_1_professional' } };
    expect(ids(fails(withholding(professional, 'ESB12345675')))).toEqual(['OBT-ES-4-06']);
    expect(ids(fails(withholding(professional, 'ESA12345675')))).toEqual(['OBT-ES-4-06']);
    expect(ids(fails(withholding({ applies: true, rate: '19', es: { basis: 'rirpf_100_urban_lease' } }, 'ESB12345675')))).toEqual(['OBT-ES-4-06']);
    // The company's own heads, and its own waiver, pass.
    expect(fails(withholding({ applies: true, rate: '19', es: { basis: 'ris_66_a_urban_lease' } }, 'ESB12345675'))).toEqual([]);
    expect(fails(withholding({ applies: false, es: { waiver: 'ris_61_i_2_lease_max_900' } }, 'ESB12345675'))).toEqual([]);
    // Every exception of the IRPF is refused from such a seller, the diplomatic mission's included (LIRPF art. 99.2), and
    // Navarra's with its administration (OBT-ES-4-08).
    for (const waiver of RECEIPT_ANNEXES.ES.national?.irpf_withholding_waivers as string[]) {
      const es = waiver.startsWith('nav_') ? { waiver, administration: 'ES-HTN' } : { waiver };
      expect(ids(fails(withholding({ applies: false, es }, 'ESB12345675'))), waiver).toEqual(['OBT-ES-4-06']);
      expect(ids(fails(withholding({ applies: false, es }, 'ESA12345675'))), waiver).toEqual(['OBT-ES-4-06']);
    }
    // A company with no withholding and no exception passes (a buyer who is not a withholder, OBT-ES-4-04).
    expect(fails(withholding({ applies: false }, 'ESB12345675'))).toEqual([]);
    // An exception that is not the annex's stays OBT-ES-4-04's, from any seller.
    expect(ids(fails(withholding({ applies: false, es: { waiver: 'dispensa_101_b' } }, 'ESB12345675')))).toEqual(['OBT-ES-4-04']);
    // No rule: an individual, a sociedad civil (J, in attribution of income), no number, another country's number.
    for (const seller of [PERSON, 'ESJ12345675', null, 'PT123456780']) {
      expect(fails(withholding(professional, seller)), String(seller)).toEqual([]);
      expect(fails(withholding({ applies: false, es: { waiver: 'rirpf_75_3_g_2_lease_max_900' } }, seller)), String(seller)).toEqual([]);
    }
  });
  it('Annex C: the RIRPF heads and the RIS heads split withholding_bases, with no head in both or in neither', () => {
    const bases = Object.keys(RECEIPT_ANNEXES.ES.withholding_bases);
    const rirpf = RECEIPT_ANNEXES.ES.national?.rirpf_withholding_bases as string[];
    // The heads of the corporate income tax: the RIS's (art. 66) and Navarra's (Decreto Foral 114/2017 art. 47.2; Ley
    // Foral 26/2016, disposición adicional decimoquinta). Navarra's IRPF heads are in the IRPF's list.
    const ris = ['ris_66_a_urban_lease', 'ris_66_a_other', 'ris_66_b_image_rights', 'ris_66_a_urban_lease_ceuta_melilla',
      'ris_66_a_intellectual_property', 'ris_66_a_director_fees', 'nav_ris_47_2_image_rights', 'nav_lfis_da15_rural_lease'];
    expect(rirpf).toEqual(expect.arrayContaining(['nav_rirpf_84_1_image_rights', 'nav_lfirpf_da50_rural_lease']));
    expect(new Set(rirpf).size).toBe(rirpf.length);
    expect(rirpf.filter((k) => !bases.includes(k))).toEqual([]);
    expect(rirpf.filter((k) => ris.includes(k))).toEqual([]);
    expect([...rirpf, ...ris].sort()).toEqual([...bases].sort());
    expect(RECEIPT_ANNEXES.ES.national?.corporate_tax_nif_letters).toEqual(['A', 'B']);
  });
  it('Annex C: the exceptions of the IRPF are every exception of withholding_waivers but the RIS\'s', () => {
    expect(RECEIPT_ANNEXES.ES.national?.irpf_withholding_waivers).toEqual(['rirpf_75_3_a_exempt_income', 'rirpf_75_3_g_1_employee_housing',
      'rirpf_75_3_g_2_lease_max_900', 'rirpf_75_3_g_3_lessor_without_zero_quota', 'rirpf_95_6_3_direct_estimation', 'lirpf_99_2_diplomatic_mission',
      'nav_lfirpf_da56_intermediated_housing']);
    const ris = ['ris_61_i_1_employee_housing', 'ris_61_i_2_lease_max_900', 'ris_61_i_3_lessor_without_zero_quota', 'ris_61_i_4_financial_lease',
      'ris_61_j_aie_ute_members', 'ris_61_m_treaty_exempt_entity', 'ris_61_n_tax_group', 'ris_61_o_exempt_entity', 'nav_lfis_da18_intermediated_housing'];
    const irpf = RECEIPT_ANNEXES.ES.national?.irpf_withholding_waivers as string[];
    expect([...irpf, ...ris].sort()).toEqual(Object.keys(RECEIPT_ANNEXES.ES.withholding_waivers).sort());
  });
  it('OBT-ES-4-01: no member but basis, waiver, payer_case and administration', () => {
    expect(ids(fails(withholding({ applies: false, es: { base: '1000.00' } })))).toEqual(['OBT-ES-4-01']);
  });
  it('OBT-ES-4-07: a Spanish withholding needs a payer with its seat or its establishment in Spain', () => {
    const lease = { applies: true, rate: '19', es: { basis: 'ris_66_a_urban_lease' } };
    expect(fails(withholding(lease, 'ESB12345675'))).toEqual([]);
    // A Portuguese business with no establishment in Spain: no payer of RIRPF art. 76.1 a) to c) or RIS art. 62.1.
    const abroad = (establishment?: string) => (c: Claims): void => {
      withholding(lease, 'ESB12345675')(c);
      const buyer = c.obt.buyer as Record<string, unknown>;
      Object.assign(buyer, { country: 'PT', tax_id: 'PT123456780' });
      if (establishment) buyer.establishment_country = establishment;
    };
    expect(ids(fails(abroad()))).toEqual(['OBT-ES-4-07']);
    expect(ids(fails(abroad('FR')))).toEqual(['OBT-ES-4-07']);
    // Its establishment in Spain receives the supply: RIRPF art. 76.1 c).
    expect(fails(abroad('ES'))).toEqual([]);
    // No withholding, or an exception: no payer to name.
    expect(fails((c) => { abroad()(c); c.obt.withholding = { known_at: 'issue', applies: false }; })).toEqual([]);
    expect(fails((c) => { abroad()(c); c.obt.withholding = { known_at: 'issue', applies: false, es: { waiver: 'ris_61_i_2_lease_max_900' } }; })).toEqual([]);
  });
  it('OBT-ES-4-07: a payer with neither its seat nor its establishment in Spain states the case of the law that makes it withhold', () => {
    // A German payer: RIRPF art. 76.1 d) reaches an individual seller's IRPF only; an EEA insurer under the freedom to
    // provide services both taxes (RIRPF art. 76.2 e); RIS art. 62.8; LIS art. 128.1).
    const german = (es: Record<string, unknown>, rate: string, sellerTaxId: string | null = PERSON, applies = true) => (c: Claims): void => {
      withholding(applies ? { applies: true, rate, es } : { applies: false, es }, sellerTaxId)(c);
      Object.assign(c.obt.buyer as Record<string, unknown>, { country: 'DE', tax_id: 'DE123456789' });
    };
    const professional = { basis: 'rirpf_95_1_professional' };
    const lease = { basis: 'ris_66_a_urban_lease' };
    expect(ids(fails(german(professional, '15')))).toEqual(['OBT-ES-4-07']);
    expect(fails(german({ ...professional, payer_case: 'rirpf_76_1_d' }, '15'))).toEqual([]);
    expect(fails(german({ ...professional, payer_case: 'eea_insurer_free_services' }, '15'))).toEqual([]);
    expect(fails(german({ ...lease, payer_case: 'eea_insurer_free_services' }, '19', 'ESB12345675'))).toEqual([]);
    // The foral regulations of the IRPF list both cases (Navarra: Decreto Foral 174/1999 art. 65.1 d) and 65.2 e);
    // Bizkaia: Decreto Foral 47/2014 art. 83.1 d) and 83.2 e)), so for the IRPF a case names the same case with any
    // administration.
    expect(fails(german({ ...professional, payer_case: 'rirpf_76_1_d', administration: 'ES-DFB' }, '15'))).toEqual([]);
    expect(fails(german({ basis: 'nav_rirpf_84_1_image_rights', payer_case: 'eea_insurer_free_services', administration: 'ES-HTN' }, '20'))).toEqual([]);
    // For the corporate income tax, Navarra has the insurer's case (Ley Foral 26/2016 art. 79.1; Decreto Foral 114/2017
    // art. 43.8). The Basque rules of that tax are not read, so with a Diputación Foral the check takes the State's case,
    // as it takes the RIS heads (OBT-ES-4-05).
    expect(fails(german({ basis: 'nav_ris_47_2_image_rights', payer_case: 'eea_insurer_free_services', administration: 'ES-HTN' }, '20', 'ESB12345675'))).toEqual([]);
    expect(fails(german({ ...lease, payer_case: 'eea_insurer_free_services', administration: 'ES-DFB' }, '19', 'ESB12345675'))).toEqual([]);
    // RIS art. 62.1 has no case d): a payer abroad does not withhold the corporate income tax under it.
    expect(fails(german({ ...lease, payer_case: 'rirpf_76_1_d' }, '19', 'ESB12345675'))).toEqual([
      'OBT-ES-4-07: rirpf_76_1_d is a case of the IRPF only (RIS art. 62.1 has none), and ris_66_a_urban_lease is a head of the corporate income tax']);
    // A case the annex does not have, or a value that is no case (the schema takes a number in a country block).
    for (const payerCase of ['rirpf_76_1_c', 7]) expect(ids(fails(german({ ...professional, payer_case: payerCase }, '15')))).toEqual(['OBT-ES-4-07']);
    // No withholding: no case to state.
    expect(fails(german({ waiver: 'rirpf_75_3_a_exempt_income', payer_case: 'rirpf_76_1_d' }, '0', PERSON, false))).toEqual(['OBT-ES-4-07: no withholding, no payer case']);
    // A payer in Spain, by its seat or by the establishment that receives the supply, states no case.
    expect(ids(fails((c) => { withholding({ applies: true, rate: '15', es: { ...professional, payer_case: 'rirpf_76_1_d' } })(c); }))).toEqual(['OBT-ES-4-07']);
    expect(ids(fails((c) => { german({ ...professional, payer_case: 'rirpf_76_1_d' }, '15')(c); (c.obt.buyer as Record<string, unknown>).establishment_country = 'ES'; }))).toEqual(['OBT-ES-4-07']);
  });
  it('Annex C: each payer case names the taxes it reaches', () => {
    expect(RECEIPT_ANNEXES.ES.national?.withholding_payer_cases).toEqual({ rirpf_76_1_d: ['irpf'], eea_insurer_free_services: ['irpf', 'corporate_income_tax'] });
    expect(RECEIPT_ANNEXES.ES.block_members.withholding).toEqual(['basis', 'waiver', 'payer_case', 'administration']);
  });
  it('OBT-ES-4-08: the administration whose law governs the withholding, and the heads and exceptions of that law', () => {
    const at = (es: Record<string, unknown>, rate: string | null, sellerTaxId: string = PERSON) =>
      withholding(rate === null ? { applies: false, es } : { applies: true, rate, es }, sellerTaxId);
    // No administration: today's receipt, the State's heads (OBT-ES-4-02).
    expect(fails(at({ basis: 'rirpf_95_1_professional' }, '15'))).toEqual([]);
    // Each administration of the annex takes the State's heads that its law has: a Diputación Foral applies the State's
    // rates (Concierto Económico arts. 8.Uno and 9.Dos), and Navarra has the State's 15 %.
    for (const administration of ['ES-AEAT', 'ES-DFA', 'ES-DFB', 'ES-DFG', 'ES-HTN']) {
      expect(fails(at({ basis: 'rirpf_95_1_professional', administration }, '15')), administration).toEqual([]);
    }
    // Navarra's own heads and exceptions, with Navarra: image rights 20 % (Decreto Foral 174/1999 art. 84.1; Decreto Foral
    // 114/2017 art. 47.2), a rural lease 5 % (Ley Foral del IRPF, disposición adicional quincuagésima; Ley Foral 26/2016,
    // disposición adicional decimoquinta), a home let through the public company (quincuagésima sexta; decimoctava).
    expect(fails(at({ basis: 'nav_rirpf_84_1_image_rights', administration: 'ES-HTN' }, '20'))).toEqual([]);
    expect(fails(at({ basis: 'nav_lfirpf_da50_rural_lease', administration: 'ES-HTN' }, '5'))).toEqual([]);
    expect(fails(at({ basis: 'nav_ris_47_2_image_rights', administration: 'ES-HTN' }, '20', 'ESB12345675'))).toEqual([]);
    expect(fails(at({ basis: 'nav_lfis_da15_rural_lease', administration: 'ES-HTN' }, '5', 'ESB12345675'))).toEqual([]);
    expect(fails(at({ waiver: 'nav_lfirpf_da56_intermediated_housing', administration: 'ES-HTN' }, null))).toEqual([]);
    expect(fails(at({ waiver: 'nav_lfis_da18_intermediated_housing', administration: 'ES-HTN' }, null, 'ESB12345675'))).toEqual([]);
    // ... and without it: no administration, or another.
    expect(fails(at({ basis: 'nav_rirpf_84_1_image_rights' }, '20'))).toEqual([
      'OBT-ES-4-08: nav_rirpf_84_1_image_rights is in the law of ES-HTN only, so the withholding names ES-HTN as its administration']);
    expect(ids(fails(at({ basis: 'nav_lfis_da15_rural_lease', administration: 'ES-DFB' }, '5', 'ESB12345675')))).toEqual(['OBT-ES-4-08']);
    expect(ids(fails(at({ waiver: 'nav_lfirpf_da56_intermediated_housing', administration: 'ES-AEAT' }, null)))).toEqual(['OBT-ES-4-08']);
    // The State's heads and exceptions Navarra's law lacks, with Navarra: each refused.
    const navarra = (RECEIPT_ANNEXES.ES.national?.withholding_administrations as Record<string, { own: string[]; lacks: string[] }>)['ES-HTN'];
    for (const code of navarra.lacks) {
      const rate = RECEIPT_ANNEXES.ES.withholding_bases[code];
      const change = rate === undefined ? at({ waiver: code, administration: 'ES-HTN' }, null, code.startsWith('ris_') ? 'ESB12345675' : PERSON)
        : at({ basis: code, administration: 'ES-HTN' }, rate, code.startsWith('ris_') ? 'ESB12345675' : PERSON);
      expect(fails(change), code).toEqual([`OBT-ES-4-08: the law of ES-HTN has no ${code}`]);
      // ... and each taken where the State's law governs the withholding.
      const asState = rate === undefined ? at({ waiver: code, administration: 'ES-AEAT' }, null, code.startsWith('ris_') ? 'ESB12345675' : PERSON)
        : at({ basis: code, administration: 'ES-AEAT' }, rate, code.startsWith('ris_') ? 'ESB12345675' : PERSON);
      expect(fails(asState), code).toEqual([]);
    }
    // An administration the annex does not know, or no administration to name.
    expect(fails(at({ basis: 'rirpf_95_1_professional', administration: 'ES-ATC' }, '15'))).toEqual([
      'OBT-ES-4-08: ES-ATC is not an administration of the annex (ES-AEAT, ES-DFA, ES-DFB, ES-DFG, ES-HTN)']);
    expect(fails(at({ administration: 'ES-AEAT' }, null))).toEqual(['OBT-ES-4-08: no withholding and no exception, no administration']);
    // Navarra's IRPF head from a sociedad limitada is OBT-ES-4-06's: a company pays the corporate income tax.
    expect(ids(fails(at({ basis: 'nav_rirpf_84_1_image_rights', administration: 'ES-HTN' }, '20', 'ESB12345675')))).toEqual(['OBT-ES-4-06']);
  });
  it('Annex C: each administration\'s own heads and lacks are heads or exceptions of the annex, and one is in no two lists', () => {
    const administrations = RECEIPT_ANNEXES.ES.national?.withholding_administrations as Record<string, { own: string[]; lacks: string[] }>;
    expect(Object.keys(administrations)).toEqual(['ES-AEAT', 'ES-DFA', 'ES-DFB', 'ES-DFG', 'ES-HTN']);
    const codes = [...Object.keys(RECEIPT_ANNEXES.ES.withholding_bases), ...Object.keys(RECEIPT_ANNEXES.ES.withholding_waivers)];
    const owned = Object.values(administrations).flatMap((a) => a.own);
    expect(new Set(owned).size).toBe(owned.length);
    for (const a of Object.values(administrations)) {
      expect([...a.own, ...a.lacks].filter((c) => !codes.includes(c))).toEqual([]);
      expect(a.lacks.filter((c) => owned.includes(c))).toEqual([]);
    }
    // Every head and exception of an administration's own is Navarra's (`nav_`), and every Navarra code is Navarra's own.
    expect(owned.every((c) => c.startsWith('nav_'))).toBe(true);
    expect(codes.filter((c) => c.startsWith('nav_')).sort()).toEqual([...owned].sort());
  });
});
