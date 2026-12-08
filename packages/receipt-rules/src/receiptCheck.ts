/**
 * THE OBT COMPLIANCE RECEIPT'S DATA RULES, IN ONE PLACE.
 *
 * Checks a receipt's claims (after disclosure processing) against OBT Part 3
 * (`spec/obt-part3-compliance-receipt.md`): the JSON Schema of Annex A.1, then the cross-member
 * rules of clause 5 that a schema cannot state, then the governing State's annex (Part 7; v0: Portugal,
 * obt-part7-pt-annex.md). It checks the DATA rules only; the signature, the certificate chain, the status list and the
 * time stamp are clause 8 steps 1 to 6, done by a full checker (Part 6).
 *
 * The spec's own checker (`spec/receipt-v0/check.mjs`) and its broken-copy cases (`check-negatives.mjs`) run THIS
 * module, so the rules exist once. An issuer refuses to sign claims that fail it. The schema and the annex in `data/` are
 * byte-equal copies of the spec's files; the code lists are a copy of the EN 16931 genericode files (the first issuer's
 * tests hold both).
 *
 * Pure: no I/O, no clock. Every failure is one line `<rule id>: <text>`.
 */
import { receiptSchemaValidator } from './receiptSchemaValidator.js';
import { lawEntryRefProblem } from './lawEntryRef.js';
import { PT_LAW_REF_FORM } from './lawEntryRefPt.js';
import ptAnnexJson from './data/pt-annex-v0.json' with { type: 'json' };
import codeListsJson from './data/en16931-code-lists.json' with { type: 'json' };

export interface ReceiptCheckResult {
  ok: boolean;
  failures: string[];
}

/** One exemption code of a country annex: AT's mention(s), the category each goes with (and its VATEX, or null). */
export interface AnnexExemptionCode {
  mentions: string[];
  categories: Record<string, string | null>;
  applies_from?: string;
}

/** A country annex (Part 7), machine-readable. v0 has Portugal's. */
export interface ReceiptAnnex {
  country: string;
  national_currency: string;
  keeping_period: { calendar_years: number };
  report_authority: string;
  /** The national reporting regimes of `report[].regime` (OBT-RCP-5.8-06), each with what it is. */
  report_regimes: Record<string, string>;
  document_kinds: Record<string, string[]>;
  simplified_kinds: string[];
  regions: string[];
  national_acts: Record<string, string>;
  exemption_codes: Record<string, AnnexExemptionCode>;
  withholding_bases: Record<string, string>;
  /** A waiver of CIRS Art. 101.º-B n.º 1, with AT's words where AT gives some (null where it gives none). */
  withholding_waivers: Record<string, string | null>;
  patterns: Record<string, string>;
  /** The members of the country block at the top level, in a decision and in `withholding` (OBT-PT-2-01, 3-01, 4-01). */
  block_members: { top: string[]; decision: string[]; withholding: string[] };
  /** How the governing State writes one of its own articles in `law` (OBT-PT-3-10 for Portugal). */
  national_article_pattern: string;
  /** The act and the form of an item of the State's rate lists (OBT-PT-3-11 for Portugal; OBT-RCP-5.5-19). */
  list_item_act: string;
  list_item_pattern: string;
}

/**
 * The country annexes, by country. The governing State's annex (the seller's country in v0, OBT-RCP-4-02) applies
 * its document rules; a place-of-supply State's annex applies its place rules to the decisions placed in it (4-04).
 */
export const RECEIPT_ANNEXES: Readonly<Record<string, ReceiptAnnex>> = { PT: ptAnnexJson };

interface CodeLists { vatex: string[]; currency: string[]; country: string[] }
const CODE_LISTS: Readonly<Record<string, CodeLists>> = codeListsJson;

// --- the claims, as far as the cross-member rules read them (the schema decides the rest) -----------------------

interface Party {
  country?: string;
  establishment_country?: string;
  vat_id_on_document?: boolean;
  is_business?: boolean;
}
interface Decision {
  vat_category?: string;
  rate?: string;
  net?: string;
  vat?: string;
  vatex?: string;
  lines?: 'all' | Array<[number, number]>;
  charge?: unknown;
  allowance?: unknown;
  liability?: { who?: string; basis?: string };
  scheme?: string;
  basis?: { rate?: string; facts?: Array<{ kind: string; source: string }> };
  place_of_supply?: { country?: string; region?: string; rule?: string; location_evidence?: unknown };
  law?: Array<{ act: string; article: string; reading?: string; consolidation?: string; ref?: string }>;
  conditions?: string[];
  pt?: Record<string, unknown> & { saft_exemption_code?: string; mention?: string };
}
interface Claims {
  iat?: number;
  nbf?: number;
  exp?: number;
  iss_reg_id?: string;
  code_lists?: { en16931?: string };
  seller?: Party;
  buyer?: Party;
  document?: {
    type?: string;
    simplified?: boolean;
    currency?: string;
    issue_date?: string;
    supply_date?: string;
    supply_period?: { start: string; end: string };
    chargeable_date?: string;
    net?: string;
    vat?: string;
    gross?: string;
    line_count?: number;
    deliver_to_country?: string;
    einvoices?: Array<{ sha256?: string; syntax?: string; specification?: string; process?: string }>;
    vat_national?: { currency?: string; amount?: string; fx_rate_date?: string };
    preceding?: Array<{ issue_date?: string }>;
  };
  decisions?: Decision[];
  checks?: Array<{ what?: string; by?: string; result?: unknown }>;
  report?: Array<{ to?: string; regime?: string }>;
  assurance?: { treatment?: string };
  withholding?: { applies?: boolean; rate?: string; pt?: Record<string, unknown> & { basis?: string; waiver?: string } };
  pt?: Record<string, unknown> & { kind?: string };
}

/**
 * The EU digital reporting at issue (OBT-RCP-5.8-06, 5.8-07): Directive 2006/112/EC Arts. 262 and 263 as Directive (EU)
 * 2025/516 Art. 5 replaces them, "with effect from 1 July 2030"; its Art. 6(5): "They shall apply those measures from
 * 1 July 2030." (CELEX 32025L0516).
 */
export const EU_DIGITAL_REPORTING = 'EU-DRR';
export const EU_DIGITAL_REPORTING_FROM = '2030-07-01';

/**
 * The facilitation service of Directive 2006/112/EC Art. 46a (OBT-RCP-5.5-38). Directive (EU) 2025/516 Art. 3 point
 * (2) inserts the article, under "Amendments to Directive 2006/112/EC with effect from 1 July 2028"; its Art. 6(3):
 * "They shall apply those measures from 1 July 2028." (CELEX 32025L0516). This is the ONE place the day is written;
 * Part 3's rule and its Annex D name the same day. If an amending act moves it, this line changes.
 */
export const FACILITATION_SERVICE_FROM = '2028-07-01';
/** The place-of-supply rule word of Annex A.3 and the Directive article it cites (OBT-RCP-5.5-38). */
const FACILITATION_SERVICE_RULE = 'facilitation_service';
const FACILITATION_SERVICE_ARTICLE = '46a';

/**
 * The end of call-off stock, Directive 2006/112/EC Art. 17a (OBT-RCP-5.5-39). Directive (EU) 2025/516 Art. 2 point
 * (2)(b) adds Art. 17a(8): "This Article shall cease to apply on 30 June 2029."; its Art. 6(2): "They shall apply those
 * measures from 1 January 2027." (CELEX 32025L0516). This is the ONE place the day is written; Part 3's rule and its
 * Annex D name the same day.
 */
export const CALL_OFF_STOCK_UNTIL = '2029-06-30';
const CALL_OFF_STOCK_ARTICLE = '17a';
/** A Directive citation's article, without its paragraph and point: `17a(3)` is Art. 17a (Part 3's written form). */
const articleOfCitation = (article: string): string => article.split('(')[0];

const MONEY = /^-?\d+\.\d{2}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isMoney = (m: unknown): m is string => typeof m === 'string' && MONEY.test(m);
function cents(m: string): bigint {
  const neg = m.startsWith('-');
  const [i, f] = (neg ? m.slice(1) : m).split('.');
  return (neg ? -1n : 1n) * (BigInt(i) * 100n + BigInt(f));
}
/** The EN 16931 categories that carry no VAT (OBT-RCP-5.5-05). One list: the claims builder reads it too. */
export const ZERO_VAT_CATEGORIES: ReadonlySet<string> = new Set(['Z', 'E', 'AE', 'K', 'G', 'O']);
const ZERO_VAT = ZERO_VAT_CATEGORIES;
/** The special schemes of Title XII Chapter 6 (OSS union, non-union, import): the seller's identification State governs (Art. 219a(2)(b)). */
const SPECIAL_SCHEMES: ReadonlySet<string> = new Set(['oss_union', 'oss_non_union', 'ioss']);
/**
 * The cross-border exemption for small enterprises (Directive Art. 284(2)): by its own words a supply in a Member State
 * other than the one where the seller is established. Art. 219a(2) has no derogation for it (its point (b) names only
 * the special schemes of Title XII Chapter 6; this exemption is Chapter 1), so the invoicing rules of the State of
 * supply govern the document (Art. 219a(1)), and version 0 does not cover it (OBT-RCP-4-02).
 */
const SME_CROSS_BORDER_SCHEME = 'sme_cross_border';
const NEEDS_REASON = new Set(['E', 'AE', 'K', 'G', 'O']);
const signOf = (d: Decision): bigint => (d.allowance !== undefined ? -1n : 1n);
const blockOf = (d: Decision, block: string): { mention?: unknown } | undefined =>
  (d as Record<string, unknown>)[block] as { mention?: unknown } | undefined;
const has = (o: object, k: unknown): boolean => typeof k === 'string' && Object.hasOwn(o, k);

/** Checks a receipt's claims. Never throws: claims too broken to read past the schema fail as such. */
export function checkReceiptClaims(input: unknown): ReceiptCheckResult {
  const failures: string[] = [];
  const validate = receiptSchemaValidator();
  if (!validate(input)) for (const e of validate.errors ?? []) failures.push(`schema: ${e.instancePath || '/'} ${e.message}`);
  const claims: Claims = input !== null && typeof input === 'object' && !Array.isArray(input) ? input as Claims : {};
  try {
    crossMemberRules(claims, (id, text) => failures.push(`${id}: ${text}`));
  } catch (err) {
    failures.push(`OBT-RCP-5: the claims cannot be read past the schema (${err instanceof Error ? err.message : String(err)})`);
  }
  return { ok: failures.length === 0, failures };
}

function crossMemberRules(claims: Claims, fail: (id: string, text: string) => void): void {
  const doc = claims.document ?? {};
  const decisions = Array.isArray(claims.decisions) ? claims.decisions : [];

  // 5.1-06: codes are members of the code-list edition the receipt names.
  const edition = claims.code_lists?.en16931;
  const lists = edition !== undefined && has(CODE_LISTS, edition) ? CODE_LISTS[edition] : undefined;
  if (claims.code_lists && !lists) fail('OBT-RCP-5.1-06', `unknown code-list edition ${edition}`);
  if (lists) {
    const vatex = new Set(lists.vatex);
    const currency = new Set(lists.currency);
    const country = new Set(lists.country);
    for (const [i, d] of decisions.entries()) {
      if (d.vatex !== undefined && !vatex.has(d.vatex)) fail('OBT-RCP-5.1-06', `decision ${i}: ${d.vatex} is not in VATEX ${edition}`);
      if (d.place_of_supply?.country && !country.has(d.place_of_supply.country)) fail('OBT-RCP-5.1-06', `decision ${i}: country ${d.place_of_supply.country}`);
    }
    for (const c of [doc.currency, doc.vat_national?.currency]) if (c && !currency.has(c)) fail('OBT-RCP-5.1-06', `currency ${c}`);
    for (const c of [claims.seller?.country, claims.buyer?.country, claims.buyer?.establishment_country, doc.deliver_to_country]) {
      if (c && !country.has(c)) fail('OBT-RCP-5.1-06', `country ${c}`);
    }
  }
  // 5.1-07: every date is a real calendar date.
  const dates = [doc.issue_date, doc.supply_date, doc.supply_period?.start, doc.supply_period?.end, doc.chargeable_date,
    doc.vat_national?.fx_rate_date, ...(doc.preceding ?? []).map((p) => p.issue_date)];
  for (const d of dates) {
    if (typeof d === 'string' && DATE.test(d) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) !== d) {
      fail('OBT-RCP-5.1-07', `${d} is not a calendar date`);
    }
  }
  // 5.2-04: nbf equals iat.
  if (claims.nbf !== claims.iat) fail('OBT-RCP-5.2-04', 'nbf must equal iat');
  // 5.2-05 with the country annex's keeping period (Portugal: 10 calendar years, CIVA Art. 52.º n.º 1):
  // exp = 1 January of the year after the period, 00:00 UTC.
  const sellerCountry = claims.seller?.country;
  const annex = has(RECEIPT_ANNEXES, sellerCountry) ? RECEIPT_ANNEXES[sellerCountry as string] : undefined;
  if (typeof doc.issue_date === 'string' && annex) {
    const y = Number(doc.issue_date.slice(0, 4));
    const next = y + annex.keeping_period.calendar_years + 1;
    const want = Date.UTC(next, 0, 1) / 1000;
    if (claims.exp !== want) fail('OBT-RCP-5.2-05', `exp ${claims.exp}, want ${want} (1 January ${next})`);
  }
  // 5.3-07: a supply period ends on or after its start.
  if (doc.supply_period && doc.supply_period.end < doc.supply_period.start) fail('OBT-RCP-5.3-07', 'supply_period ends before it starts');
  // 5.3-08: gross = net + vat.
  if (isMoney(doc.net) && isMoney(doc.vat) && isMoney(doc.gross) && cents(doc.gross) !== cents(doc.net) + cents(doc.vat)) {
    fail('OBT-RCP-5.3-08', `gross ${doc.gross} is not net ${doc.net} + vat ${doc.vat}`);
  }
  // 5.3-09: VAT in the national currency, when the document's currency is another one and VAT is due.
  const national = annex?.national_currency;
  if (doc.vat_national) {
    if (doc.vat_national.currency === doc.currency) fail('OBT-RCP-5.3-09', 'vat_national is in the document currency');
    if (national && doc.vat_national.currency !== national) fail('OBT-RCP-5.3-09', `vat_national must be in ${national}`);
    if (isMoney(doc.vat) && isMoney(doc.vat_national.amount)) {
      const a = cents(doc.vat);
      const b = cents(doc.vat_national.amount);
      if (a !== 0n && b !== 0n && (a < 0n) !== (b < 0n)) fail('OBT-RCP-5.3-09', 'vat_national has the opposite sign of vat');
    }
  } else if (national && doc.currency && doc.currency !== national && isMoney(doc.vat) && cents(doc.vat) !== 0n) {
    fail('OBT-RCP-5.3-09', `the document is in ${doc.currency} with VAT: vat_national in ${national} is required`);
  }
  // 5.3-10: an intra-Community supply of goods names the country the goods go to.
  if (decisions.some((d) => d.vat_category === 'K') && !doc.deliver_to_country) fail('OBT-RCP-5.3-10', 'a K decision needs document.deliver_to_country');
  // 5.3-18: each e-invoice entry is one XML instance, so no two entries share a hash.
  const einvoices = Array.isArray(doc.einvoices) ? doc.einvoices : [];
  if (new Set(einvoices.map((e) => e.sha256)).size !== einvoices.length) fail('OBT-RCP-5.3-18', 'two einvoices entries with the same sha256');
  // 5.8-06 to 5.8-08: each report names its regime, the EU digital reporting or one of the governing State's annex;
  // the EU one only for a document issued from 1 July 2030; one entry per authority and regime.
  const reports = Array.isArray(claims.report) ? claims.report : [];
  const reported = new Set<string>();
  for (const [i, r] of reports.entries()) {
    if (r.regime === EU_DIGITAL_REPORTING) {
      if (typeof doc.issue_date === 'string' && doc.issue_date < EU_DIGITAL_REPORTING_FROM) {
        fail('OBT-RCP-5.8-07', `report ${i}: ${EU_DIGITAL_REPORTING} is for a document issued from ${EU_DIGITAL_REPORTING_FROM}`);
      }
    } else if (annex && !has(annex.report_regimes, r.regime)) {
      fail('OBT-RCP-5.8-06', `report ${i}: ${r.regime} is neither ${EU_DIGITAL_REPORTING} nor a regime of the ${annex.country} annex`);
    }
    const key = `${r.to}|${r.regime}`;
    if (reported.has(key)) fail('OBT-RCP-5.8-08', `report ${i}: a second entry for ${r.to} under ${r.regime}`);
    reported.add(key);
  }
  // 5.4-04: the VAT identifiers the Directive requires on the document (Art. 226(3) and (4)).
  const cats = new Set(decisions.map((d) => d.vat_category));
  if ((cats.has('G') || cats.has('K') || cats.has('AE')) && claims.seller?.vat_id_on_document !== true) {
    fail('OBT-RCP-5.4-04', 'G, K and AE need the seller\'s VAT identifier on the document');
  }
  if ((cats.has('K') || decisions.some((d) => d.liability?.basis === 'art_196')) && claims.buyer?.vat_id_on_document !== true) {
    fail('OBT-RCP-5.4-04', 'K and an Art. 196 reverse charge need the buyer\'s VAT identifier on the document');
  }
  if (cats.has('AE') && claims.buyer?.is_business !== true) fail('OBT-RCP-5.4-04', 'AE needs a business buyer');
  // 5.5-02: each line is covered by exactly one decision.
  const lineEntries = decisions.filter((d) => d.lines !== undefined);
  const allEntries = lineEntries.filter((d) => d.lines === 'all');
  if (allEntries.length > 1 || (allEntries.length === 1 && lineEntries.length > 1)) fail('OBT-RCP-5.5-02', '"all" must be the only line entry');
  if (allEntries.length === 0 && Number.isInteger(doc.line_count)) {
    const lineCount = doc.line_count as number;
    const seen = new Set<number>();
    for (const d of lineEntries) {
      let last = 0;
      for (const [a, b] of d.lines as Array<[number, number]>) {
        if (a > b || a <= last) fail('OBT-RCP-5.5-02', `range [${a}, ${b}] is not ascending`);
        last = b;
        for (let n = a; n <= b; n++) {
          if (seen.has(n)) fail('OBT-RCP-5.5-02', `line ${n} is in two decisions`);
          seen.add(n);
        }
      }
    }
    for (let n = 1; n <= lineCount; n++) if (!seen.has(n)) fail('OBT-RCP-5.5-02', `line ${n} has no decision`);
    for (const n of seen) if (n > lineCount) fail('OBT-RCP-5.5-02', `line ${n} does not exist`);
  }
  // 5.5-03 and 5.5-04: the decisions' net and VAT add up to the document's (allowances counted negative).
  if (decisions.every((d) => isMoney(d.net) && isMoney(d.vat))) {
    const net = (d: Decision): bigint => cents(d.net as string);
    const vat = (d: Decision): bigint => cents(d.vat as string);
    const sumNet = decisions.reduce((s, d) => s + signOf(d) * net(d), 0n);
    const sumVat = decisions.reduce((s, d) => s + signOf(d) * vat(d), 0n);
    if (isMoney(doc.net) && sumNet !== cents(doc.net)) fail('OBT-RCP-5.5-03', `decisions' net ${sumNet} cents, document.net ${cents(doc.net)}`);
    if (isMoney(doc.vat) && sumVat !== cents(doc.vat)) fail('OBT-RCP-5.5-04', `decisions' vat ${sumVat} cents, document.vat ${cents(doc.vat)}`);
    // 5.5-05: a zero-VAT category carries no VAT.
    for (const [i, d] of decisions.entries()) {
      if (ZERO_VAT.has(d.vat_category as string) && vat(d) !== 0n) fail('OBT-RCP-5.5-05', `decision ${i} (${d.vat_category}) has VAT`);
    }
    // 5.5-06: per category and rate, the VAT is the net times the rate, within the EN 16931 tolerance (BR-CO-17).
    const groups = new Map<string, { net: bigint; vat: bigint; rate: string }>();
    for (const d of decisions) {
      if (d.rate === undefined || ZERO_VAT.has(d.vat_category as string)) continue;
      const k = `${d.vat_category}|${d.rate}`;
      const g = groups.get(k) ?? { net: 0n, vat: 0n, rate: d.rate };
      g.net += signOf(d) * net(d);
      g.vat += signOf(d) * vat(d);
      groups.set(k, g);
    }
    for (const [k, g] of groups) {
      const [ri, rf = ''] = g.rate.split('.');
      const rate1000 = BigInt(ri) * 1000n + BigInt((rf + '000').slice(0, 3)); // rate in thousandths of a percent
      const want = (g.net * rate1000 * 2n + 100000n * (g.net < 0n ? -1n : 1n)) / 200000n; // rounded half away from zero
      const diff = g.vat - want;
      if (diff >= 100n || diff <= -100n) fail('OBT-RCP-5.5-06', `${k}: vat ${g.vat} cents, net x rate is ${want}`);
    }
  }
  // 5.5-07: an exempt, reverse-charged, intra-Community, export or out-of-scope decision names its reason:
  // a VATEX code, or the mention of the governing State's country block.
  const block = (sellerCountry ?? '').toLowerCase();
  for (const [i, d] of decisions.entries()) {
    if (NEEDS_REASON.has(d.vat_category as string) && d.vatex === undefined && blockOf(d, block)?.mention === undefined) {
      fail('OBT-RCP-5.5-07', `decision ${i} (${d.vat_category}) has neither vatex nor ${block}.mention`);
    }
    // 5.5-08: a charge or an allowance is never negative; its sign comes from its kind.
    if ((d.charge !== undefined || d.allowance !== undefined) && isMoney(d.net) && cents(d.net) < 0n) fail('OBT-RCP-5.5-08', `decision ${i}: a charge or allowance with a negative net`);
    // 5.5-09: a French national code only between French parties (a VATEX code, from the list, by its family prefix).
    if (typeof d.vatex === 'string' && d.vatex.startsWith('VATEX-FR-') && !(sellerCountry === 'FR' && claims.buyer?.country === 'FR')) {
      fail('OBT-RCP-5.5-09', `decision ${i}: ${d.vatex} needs a French seller and a French buyer`);
    }
  }
  // 5.5-10: when the document is an EN 16931 invoice, its breakdown rules hold too.
  if (einvoices.length > 0) {
    for (const c of ZERO_VAT) {
      const ds = decisions.filter((d) => d.vat_category === c);
      const reasons = new Set(ds.map((d) => `${d.vatex ?? ''}|${blockOf(d, block)?.mention ?? ''}`));
      if (reasons.size > 1) fail('OBT-RCP-5.5-10', `category ${c} has ${reasons.size} different reasons (EN 16931 allows one: BR-${c === 'K' ? 'IC' : c}-01)`);
    }
    if (cats.has('O') && cats.size > 1) fail('OBT-RCP-5.5-10', 'O cannot be mixed with another category (BR-O-11 to BR-O-14)');
    if (cats.has('O') && (claims.seller?.vat_id_on_document || claims.buyer?.vat_id_on_document)) fail('OBT-RCP-5.5-10', 'O allows no VAT identifier on the document (BR-O-02)');
  }
  // 5.5-17: every decision names the governing State's own law too, by a national act code of its annex - a receipt
  // with only EU articles states no national basis (strict rules for the national reference).
  if (annex) {
    for (const [i, d] of decisions.entries()) {
      if (!(d.law ?? []).some((l) => has(annex.national_acts, l.act))) {
        fail('OBT-RCP-5.5-17', `decision ${i}: no article of ${annex.country} law (a national act code of its annex)`);
      }
    }
  }
  // 4-02: v0 covers a document only when the seller's State governs it. A decision that charges another State's VAT
  // with the seller owing it outside a special scheme puts the document under that State's invoicing rules
  // (Directive Art. 219a(1); none of the derogations of 219a(2) applies), which v0 does not cover. The cross-border
  // small-business exemption is the same case with no VAT charged, so the category cannot find it: the scheme does.
  for (const [i, d] of decisions.entries()) {
    const place = d.place_of_supply?.country;
    if (d.scheme === SME_CROSS_BORDER_SCHEME) {
      fail('OBT-RCP-4-02', `decision ${i}: the cross-border small-business exemption (Art. 284(2)) is for a supply in a Member State other than the seller's, so that State's invoicing rules govern the document (Art. 219a(1)), which version 0 does not cover`);
      continue;
    }
    if (place && place !== sellerCountry && !ZERO_VAT.has(d.vat_category as string) && d.liability?.who === 'supplier'
      && !SPECIAL_SCHEMES.has(d.scheme as string)) {
      fail('OBT-RCP-4-02', `decision ${i}: the seller owes ${place}'s VAT outside a special scheme, so ${place}'s invoicing rules govern the document (Art. 219a(1)), which version 0 does not cover`);
    }
  }
  // 5.5-18: a decision that charges the VAT of a State other than the governing one (an OSS supply) names that State's
  // own article too, when that State has an annex: the rate is that State's, so its article is the rate's basis.
  for (const [i, d] of decisions.entries()) {
    const place = d.place_of_supply?.country;
    const placeAnnex = place !== sellerCountry && has(RECEIPT_ANNEXES, place) ? RECEIPT_ANNEXES[place as string] : undefined;
    if (placeAnnex && !ZERO_VAT.has(d.vat_category as string) && !(d.law ?? []).some((l) => has(placeAnnex.national_acts, l.act))) {
      fail('OBT-RCP-5.5-18', `decision ${i}: the VAT is ${placeAnnex.country}'s, so it names an article of ${placeAnnex.country} law (a national act code of its annex)`);
    }
  }
  // 5.5-37: a law entry's optional legal reference is the same provision in its other spelling, and names its edition
  // (OBT Part 10, OBT-REF-7-02 to 7-06). It reads no text, so every checker runs it; whether the place exists in that
  // edition (7-07) needs the law on disk, which this package does not carry. In version 0 only Portugal's annex gives a
  // national form.
  for (const [i, d] of decisions.entries()) {
    for (const [j, l] of (d.law ?? []).entries()) {
      if (typeof l.ref !== 'string') continue;
      const problem = lawEntryRefProblem(l, l.ref, PT_LAW_REF_FORM);
      if (problem !== null) fail('OBT-RCP-5.5-37', `decision ${i}, law ${j}: ${problem}`);
    }
  }
  // 5.5-38: the facilitation service rule is Directive Art. 46a, which applies from 1 July 2028. The day it is held to
  // is the receipt's own tax point (chargeable_date, else supply_date, else the end of supply_period), never a clock:
  // the same receipt gets the same answer on any day.
  const taxPoint = [doc.chargeable_date, doc.supply_date, doc.supply_period?.end].find((day) => typeof day === 'string');
  for (const [i, d] of decisions.entries()) {
    if (d.place_of_supply?.rule !== FACILITATION_SERVICE_RULE) continue;
    if (taxPoint !== undefined && taxPoint < FACILITATION_SERVICE_FROM) {
      fail('OBT-RCP-5.5-38', `decision ${i}: ${FACILITATION_SERVICE_RULE} is for a tax point from ${FACILITATION_SERVICE_FROM} (Directive Art. ${FACILITATION_SERVICE_ARTICLE}); this one is ${taxPoint}`);
    }
    if (!(d.law ?? []).some((l) => l.act === VAT_DIRECTIVE_ELI && l.article === FACILITATION_SERVICE_ARTICLE)) {
      fail('OBT-RCP-5.5-38', `decision ${i}: ${FACILITATION_SERVICE_RULE} cites Directive Art. ${FACILITATION_SERVICE_ARTICLE} in law`);
    }
  }
  // 5.5-39: call-off stock ends with Art. 17a(8). A decision citing Art. 17a, any paragraph, is refused for a tax point
  // after that day, read as 5.5-38 reads it.
  for (const [i, d] of decisions.entries()) {
    const callOff = (d.law ?? []).find((l) => l.act === VAT_DIRECTIVE_ELI && typeof l.article === 'string' && articleOfCitation(l.article) === CALL_OFF_STOCK_ARTICLE);
    if (callOff && taxPoint !== undefined && taxPoint > CALL_OFF_STOCK_UNTIL) {
      fail('OBT-RCP-5.5-39', `decision ${i}: Directive Art. ${callOff.article} (call-off stock) ceases to apply on ${CALL_OFF_STOCK_UNTIL}; this tax point is ${taxPoint}`);
    }
  }
  // 5.5-28: the exemption of Directive Art. 138(1) rests on the supplier's recapitulative statement, which comes after
  // issue (Art. 138(1a), in force). A decision that cites Art. 138(1) carries the condition; no other decision does.
  for (const [i, d] of decisions.entries()) {
    const owes = owesRecapitulativeStatement(d.law ?? []);
    const says = Array.isArray(d.conditions) && d.conditions.includes(RECAPITULATIVE_STATEMENT_PENDING);
    if (owes && !says) fail('OBT-RCP-5.5-28', `decision ${i}: Directive Art. ${RECAPITULATIVE_STATEMENT_ARTICLE} rests on the recapitulative statement (Art. 138(1a)), so conditions holds ${RECAPITULATIVE_STATEMENT_PENDING}`);
    if (!owes && says) fail('OBT-RCP-5.5-28', `decision ${i}: ${RECAPITULATIVE_STATEMENT_PENDING} is only for a decision that cites Directive Art. ${RECAPITULATIVE_STATEMENT_ARTICLE}`);
  }
  // 5.7-05: in v0 every check was made by the issuer.
  // (iss_reg_id is absent when x5c carries a qualified certificate, EAA-5.2.4.1-11; the full checker then compares
  // with the certificate's organizationIdentifier.)
  if (claims.iss_reg_id) for (const c of claims.checks ?? []) if (c.by !== claims.iss_reg_id) fail('OBT-RCP-5.7-05', `check ${c.what} by ${c.by}, not the issuer`);

  if (annex && annex.country === 'PT') ptAnnexRules(claims, annex, decisions, fail);
  // 4-04: a State's place rules and the form of its articles hold on every receipt, whatever State governs it (an OSS
  // supply into the Azores still names its region, and cites Portuguese law in Portugal's form). Its other rules need it
  // to govern.
  ptRulesOnEveryReceipt(RECEIPT_ANNEXES.PT, decisions, fail);
  basisRules(claims, decisions, fail);
}

/** The categories whose rate is read from a tier (OBT-RCP-5.5-19): every other one takes its zero from the treatment. */
const RATED_CATEGORIES: ReadonlySet<string> = new Set(['S', 'L', 'M']);

/** The VAT Directive by the ELI naming the act as a whole (OBT-RCP-5.5-32). */
const VAT_DIRECTIVE_ELI = 'http://data.europa.eu/eli/dir/2006/112/oj';
/**
 * OBT-RCP-5.5-28 and clause 5.4: Directive 2006/112/EC Art. 138(1a), in force since 1 January 2020 (Directive (EU)
 * 2018/1910): "The exemption provided for in paragraph 1 shall not apply where the supplier has not complied with the
 * obligation provided for in Articles 262 and 263 to submit a recapitulative statement or the recapitulative statement
 * submitted by him does not set out the correct information concerning this supply as required under Article 264,
 * unless the supplier can duly justify his shortcoming to the satisfaction of the competent authorities." The statement
 * is filed after issue, so a decision under Art. 138(1) states it as a condition.
 */
export const RECAPITULATIVE_STATEMENT_PENDING = 'recapitulative_statement_pending';
/** The Directive provision whose exemption Art. 138(1a) conditions, as a receipt's `law` writes it. */
export const RECAPITULATIVE_STATEMENT_ARTICLE = '138(1)';
/** Whether a decision's `law` cites Directive Art. 138(1), so its exemption rests on the recapitulative statement (5.5-28). The issuer and the check read this one function. */
export function owesRecapitulativeStatement(law: ReadonlyArray<{ act: string; article: string }>): boolean {
  return law.some((l) => l.act === VAT_DIRECTIVE_ELI && l.article === RECAPITULATIVE_STATEMENT_ARTICLE);
}
/**
 * OBT-RCP-5.5-36: the points of Directive Annex III, the only supplies a State's reduced rates may cover (Art. 98(1)
 * and (2)), in the Annex's order, as in force since Directive (EU) 2022/542 (point 14 deleted), as the Directive's text
 * lists them.
 */
export const ANNEX_III_POINTS: readonly string[] = Object.freeze([
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '10a', '10b', '10c', '11', '11a', '12', '12a', '13',
  '15', '16', '17', '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29',
]);
/**
 * OBT-RCP-5.5-36: the Directive's articles that let a State reduce the rate of a supply outside Annex III: Portugal's
 * Lisbon bridge tolls (Art. 104(4)), the rates applied on 1 January 2021 (Art. 105a(1), (2) and (3)), and housing not part
 * of a social policy (Art. 105b).
 */
export const REDUCED_RATE_ARTICLES: readonly string[] = Object.freeze(['104(4)', '105a(1)', '105a(2)', '105a(3)', '105b']);
const ANNEX_III_POINT_FORM = /^Annex III\(([0-9]{1,2}[a-z]?)\)$/;
/** Whether a Directive article names a provision that lets a State reduce a rate (OBT-RCP-5.5-36). */
export function isReducedRateBasis(article: string): boolean {
  const point = ANNEX_III_POINT_FORM.exec(article);
  return point ? ANNEX_III_POINTS.includes(point[1]) : REDUCED_RATE_ARTICLES.includes(article);
}

/**
 * OBT-RCP-5.5-19 to 5.5-22: what each decision was made
 * from. Run last, so a receipt broken in an older way keeps its first reason. Every shape is read defensively: these
 * rules also run on claims the schema refused (a member of the wrong type never throws).
 */
function basisRules(claims: Claims, decisions: Decision[], fail: (id: string, text: string) => void): void {
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  // 5.5-21: in v0 the only check that backs a fact is the buyer's VAT number, found valid.
  const viesValid = (Array.isArray(claims.checks) ? claims.checks : []).some((c) => isObj(c) && c.what === 'buyer_vat_number'
    && isObj(c.result) && c.result.number === 'valid');
  let assumed = false;
  for (const [i, d] of decisions.entries()) {
    if (!isObj(d)) continue;
    const b: unknown = d.basis;
    if (!isObj(b)) continue; // the schema requires it, as an object
    const rated = RATED_CATEGORIES.has(d.vat_category as string);
    if (rated && b.rate === undefined) fail('OBT-RCP-5.5-19', `decision ${i}: a ${d.vat_category} rate names where its tier came from (basis.rate)`);
    if (!rated && b.rate !== undefined) fail('OBT-RCP-5.5-19', `decision ${i}: basis.rate is only for a rated category (S, L, M), not ${d.vat_category}`);
    const evidence = isObj(d.place_of_supply) && d.place_of_supply.location_evidence !== undefined;
    const seen = new Set<string>();
    for (const f of Array.isArray(b.facts) ? b.facts as unknown[] : []) {
      if (!isObj(f) || typeof f.kind !== 'string') continue;
      if (seen.has(f.kind)) fail('OBT-RCP-5.5-20', `decision ${i}: ${f.kind} is named twice`);
      seen.add(f.kind);
      if (f.source === 'checked' && !(f.kind === 'buyer_taxable_status' && viesValid)) fail('OBT-RCP-5.5-21', `decision ${i}: ${f.kind} is "checked" but no check of the receipt backs it`);
      if (f.source === 'evidenced' && !(f.kind === 'buyer_location' && evidence)) fail('OBT-RCP-5.5-21', `decision ${i}: ${f.kind} is "evidenced" but the decision holds no location evidence for it`);
      if (f.source === 'assumed') assumed = true;
    }
    if (b.rate === 'assumed_default') assumed = true;
    // 5.5-36: a rate from a State's list also cites the Directive provision that lets the State reduce it.
    if (b.rate === 'national_list_item' && !(Array.isArray(d.law) ? d.law as unknown[] : []).some((l) => isObj(l)
      && l.act === VAT_DIRECTIVE_ELI && typeof l.article === 'string' && isReducedRateBasis(l.article))) {
      fail('OBT-RCP-5.5-36', `decision ${i}: a rate from a national list cites, in law, the Directive point that allows it (e.g. "Annex III(3)", "105a(3)")`);
    }
  }
  if (assumed && claims.assurance?.treatment !== 'provisional') fail('OBT-RCP-5.5-22', 'a decision rests on an assumed fact or a stand-in rate, so assurance.treatment is provisional');
}

/**
 * The Portuguese annex's rules that hold on every receipt (OBT-RCP-4-04): a decision placed in Portugal names its
 * region (OBT-PT-3-02), and a Portuguese act is one of the annex's codes (3-03), its article in the annex's form (3-10);
 * a rate read from one of CIVA's lists cites its item (3-11).
 */
function ptRulesOnEveryReceipt(annex: ReceiptAnnex, decisions: Decision[], fail: (id: string, text: string) => void): void {
  const articleForm = new RegExp(annex.national_article_pattern, 'u');
  const listItem = new RegExp(annex.list_item_pattern, 'u');
  for (const [i, d] of decisions.entries()) {
    if (d.place_of_supply?.country === 'PT' && !annex.regions.includes(d.place_of_supply?.region as string)) fail('OBT-PT-3-02', `decision ${i}: a Portuguese place needs its region (mainland, azores, madeira)`);
    for (const l of d.law ?? []) if (/^[A-Z]{2}-/.test(l.act) && l.act.startsWith('PT-') && !has(annex.national_acts, l.act)) fail('OBT-PT-3-03', `decision ${i}: ${l.act} is not a Portuguese act code`);
    // 3-10: a Portuguese article in one written form only: never a word ("Artigo", "alínea"), a degree sign or a comma.
    for (const l of d.law ?? []) {
      if (has(annex.national_acts, l.act) && !articleForm.test(l.article)) fail('OBT-PT-3-10', `decision ${i}: ${l.act} "${l.article}" is not in the annex's form (e.g. "18.º n.º 1 c)")`);
    }
    // 3-11: a rate read from one of CIVA's lists cites its item (OBT-RCP-5.5-19).
    const basis = d.basis as { rate?: unknown } | undefined;
    if (d.place_of_supply?.country === 'PT' && typeof basis === 'object' && basis !== null && basis.rate === 'national_list_item'
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && listItem.test(String(l.article)))) {
      fail('OBT-PT-3-11', `decision ${i}: a rate from one of CIVA's lists cites its item in law (e.g. "Lista I verba 2.27")`);
    }
  }
}

/** The Portuguese annex (obt-part7-pt-annex.md): OBT-PT-*. */
function ptAnnexRules(claims: Claims, annex: ReceiptAnnex, decisions: Decision[], fail: (id: string, text: string) => void): void {
  const doc = claims.document ?? {};
  const norm = (x: unknown): string => String(x).replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
  const pt = claims.pt ?? {};
  const kinds = annex.document_kinds;
  for (const k of Object.keys(pt)) if (!annex.block_members.top.includes(k)) fail('OBT-PT-2-01', `pt.${k} is not a member of the Portuguese block`);
  if (!pt.kind || !has(kinds, pt.kind)) fail('OBT-PT-2-02', `pt.kind ${pt.kind} is not FT, FR, FS, NC or ND`);
  else if (!kinds[pt.kind].includes(doc.type as string)) fail('OBT-PT-2-02', `pt.kind ${pt.kind} does not fit document.type ${doc.type}`);
  if (Boolean(pt.kind && annex.simplified_kinds.includes(pt.kind)) !== (doc.simplified === true)) fail('OBT-PT-2-03', 'document.simplified is true exactly for an FS');
  // One rule per stamp (OBT-GOV-7-02: an id names one rule). A stamp the annex gives no pattern for is malformed.
  const malformed = (m: string): boolean => pt[m] === undefined || annex.patterns[m] === undefined || !new RegExp(annex.patterns[m]).test(String(pt[m]));
  if (malformed('atcud')) fail('OBT-PT-2-04', 'pt.atcud is missing or malformed');
  if (malformed('hash_chars')) fail('OBT-PT-2-06', 'pt.hash_chars is missing or malformed');
  if (malformed('certified_program')) fail('OBT-PT-2-07', 'pt.certified_program is missing or malformed');
  for (const [i, r] of (Array.isArray(claims.report) ? claims.report : []).entries()) {
    if (r.to !== annex.report_authority) fail('OBT-PT-2-05', `report ${i}: to must be ${annex.report_authority}`);
  }
  for (const [i, d] of decisions.entries()) {
    const dp = d.pt ?? {};
    for (const k of Object.keys(dp)) if (!annex.block_members.decision.includes(k)) fail('OBT-PT-3-01', `decision ${i}: pt.${k} is not a member`);
    const zero = ZERO_VAT.has(d.vat_category as string);
    if (zero && !dp.saft_exemption_code) fail('OBT-PT-3-04', `decision ${i}: a decision with no VAT needs pt.saft_exemption_code`);
    if (!zero && dp.saft_exemption_code) fail('OBT-PT-3-04', `decision ${i}: a decision with VAT carries no exemption code`);
    if (dp.saft_exemption_code) {
      const code = dp.saft_exemption_code;
      const c = has(annex.exemption_codes, code) ? annex.exemption_codes[code] : undefined;
      if (!c) { fail('OBT-PT-3-05', `decision ${i}: ${code} is not in AT's table`); continue; }
      const category = d.vat_category as string;
      if (!has(c.categories, category)) fail('OBT-PT-3-06', `decision ${i}: ${code} goes with ${Object.keys(c.categories).join('/')}, not ${d.vat_category}`);
      else if (c.categories[category] && d.vatex !== undefined && d.vatex !== c.categories[category]) fail('OBT-PT-3-06', `decision ${i}: ${code} with ${category} goes with ${c.categories[category]}, not ${d.vatex}`);
      if (c.applies_from && (doc.issue_date as string) < c.applies_from) fail('OBT-PT-3-07', `decision ${i}: ${code} applies from ${c.applies_from}`);
      if (!dp.mention || !c.mentions.map(norm).includes(norm(dp.mention))) fail('OBT-PT-3-08', `decision ${i}: the mention of ${code} must be AT's (${c.mentions.join(' / ')})`);
    }
  }
  const w = claims.withholding;
  if (w) {
    const wp = w.pt ?? {};
    for (const k of Object.keys(wp)) if (!annex.block_members.withholding.includes(k)) fail('OBT-PT-4-01', `withholding.pt.${k} is not a member`);
    if (w.applies === true) {
      if (!has(annex.withholding_bases, wp.basis)) fail('OBT-PT-4-02', 'a withholding that applies names its basis (CIRS Art. 101.º n.º 1 a) to d))');
      else if (annex.withholding_bases[wp.basis as string] !== w.rate) fail('OBT-PT-4-02', `${wp.basis} is ${annex.withholding_bases[wp.basis as string]} %, not ${w.rate} %`);
      if (wp.waiver) fail('OBT-PT-4-03', 'a withholding that applies has no waiver');
    } else if (wp.waiver !== undefined && !has(annex.withholding_waivers, wp.waiver)) fail('OBT-PT-4-03', `${wp.waiver} is not a waiver of CIRS Art. 101.º-B n.º 1`);
    if (w.applies === false && wp.basis) fail('OBT-PT-4-02', 'no withholding, no basis');
  }
}
