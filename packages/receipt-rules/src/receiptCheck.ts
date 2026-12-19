/**
 * THE OBT COMPLIANCE RECEIPT'S DATA RULES, IN ONE PLACE.
 *
 * Checks a receipt's claims (after disclosure processing) against OBT Part 3
 * (`spec/obt-part3-compliance-receipt.md`): the JSON Schema of Annex A.1, then the cross-member
 * rules of clause 5 that a schema cannot state, then the governing State's annex (Part 7; v0: Portugal,
 * obt-part7-pt-annex.md, and Spain, obt-part7-es-annex.md). A rule reads a member only in its form (OBT-RCP-5.1-12): what the schema refused, no rule
 * reads. It checks the DATA rules only; the signature, the certificate chain, the status list and the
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
import { formGateOf, pointerPart, type InForm } from './formGate.js';
import { lawEntryRefProblem, type NationalLawRefForm } from './lawEntryRef.js';
import { PT_LAW_REF_FORM } from './lawEntryRefPt.js';
import { ES_DISPOSICION, ES_LAW_REF_FORM } from './lawEntryRefEs.js';
import receiptSchema from './data/receipt-v0.schema.json' with { type: 'json' };
import ptAnnexJson from './data/pt-annex-v0.json' with { type: 'json' };
import esAnnexJson from './data/es-annex-v0.json' with { type: 'json' };
import codeListsJson from './data/en16931-code-lists.json' with { type: 'json' };
import { say } from './shownValue.js';
import { utcSecondsOf } from './utcTime.js';
import { isLineNumber, lineCoverageFailures } from './lineCoverage.js';
import { MAX_RECEIPT_CLAIM_VALUES, listedFailures, tooLargeToRead } from './claimSize.js';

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

/** A country annex (Part 7), machine-readable. v0 has Portugal's and Spain's. */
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
  /** An act of `national_acts` that another approves and prints in its annex: its code -> the approving act's code. */
  approving_acts?: Record<string, string>;
  exemption_codes: Record<string, AnnexExemptionCode>;
  withholding_bases: Record<string, string>;
  /** A waiver of the withholding (Portugal: CIRS Art. 101.º-B n.º 1), with the words the law gives for it (null where it gives none). */
  withholding_waivers: Record<string, string | null>;
  patterns: Record<string, string>;
  /** The members of the country block at the top level, in a decision and in `withholding` (OBT-PT-2-01, 3-01, 4-01). */
  block_members: { top: string[]; decision: string[]; withholding: string[] };
  /** How the governing State writes one of its own articles in `law` (OBT-PT-3-10 for Portugal). */
  national_article_pattern: string;
  /** The act and the form of an item of the State's rate lists (OBT-PT-3-11 for Portugal; OBT-RCP-5.5-19). */
  list_item_act: string;
  list_item_pattern: string;
  /**
   * The words a document carries for a decision whose customer is liable (Part 7 clause 5; Directive Art. 226 point
   * (11a); Portugal: «IVA - autoliquidação», CIVA Art. 36.º n.º 13, OBT-PT-3-08), whatever its code.
   */
  customer_liable_mention: string;
  /** The members only this State has (Part 7 OBT-ANX-4-03): data to a checker that does not know the State. */
  national?: Record<string, unknown>;
}

/**
 * The country annexes, by country. The governing State's annex (the seller's country in v0, OBT-RCP-4-02) applies
 * its document rules; a place-of-supply State's annex applies its place rules to the decisions placed in it (4-04).
 */
export const RECEIPT_ANNEXES: Readonly<Record<string, ReceiptAnnex>> = { PT: ptAnnexJson, ES: esAnnexJson };

/**
 * Each annex's written form for the place of a `law` entry's `ref` (OBT-RCP-5.5-37; Part 10 OBT-REF-7-03, 7-04), by the
 * country of the entry's act code (Spain's: OBT-ES-3-10). An entry of any other act (an EU act, a code of no annex) is
 * read with Portugal's, as before.
 */
const LAW_REF_FORMS: Readonly<Record<string, NationalLawRefForm>> = { PT: PT_LAW_REF_FORM, ES: ES_LAW_REF_FORM };

interface CodeLists { vatex: string[]; currency: string[]; country: string[] }
const CODE_LISTS: Readonly<Record<string, CodeLists>> = codeListsJson;

// --- the claims, as far as the cross-member rules read them (the schema decides the rest) -----------------------

interface Party {
  country?: string;
  /** Its tax number with the country's prefix (`ESB12345678`): Spain's OBT-ES-4-06 reads the seller's. */
  tax_id?: string;
  establishment_country?: string;
  vat_id_on_document?: boolean;
  is_business?: boolean;
  /** The buyer's: how its business status was established (Annex A.1); `vies_number_valid` names a checked VAT number. */
  business_proof?: string;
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
  es?: Record<string, unknown> & { aeat_code?: string; mention?: string };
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
    cash_accounting?: boolean;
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
  checks?: Array<{ what?: string; by?: string; result?: unknown; time?: unknown }>;
  report?: Array<{ to?: string; regime?: string; time?: unknown }>;
  assurance?: { treatment?: string };
  withholding?: { applies?: boolean; rate?: string; pt?: Record<string, unknown> & { basis?: string; waiver?: string }; es?: Record<string, unknown> & { basis?: string; waiver?: string } };
  pt?: Record<string, unknown> & { kind?: string };
  es?: Record<string, unknown> & { kind?: string; rectification?: string };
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
/** The day of a consolidation (a CELEX number, a hyphen, the day as YYYYMMDD) as a date YYYY-MM-DD; undefined for any other value. */
const CONSOLIDATION_DAY = /-(\d{4})(\d{2})(\d{2})$/;
function consolidationDayOf(id: unknown): string | undefined {
  const day = typeof id === 'string' ? CONSOLIDATION_DAY.exec(id) : null;
  return day ? `${day[1]}-${day[2]}-${day[3]}` : undefined;
}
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
/**
 * The liability bases of AE whose customer need not be a taxable person (OBT-RCP-5.4-04), in the Directive's own words:
 * Art. 194 "the person to whom the goods or services are supplied"; Art. 195 "any person who is identified for VAT
 * purposes"; Art. 197(1)(b) "another taxable person, or a non-taxable legal person, identified for VAT purposes";
 * Art. 198(2) "Member States may designate the customer"; Art. 199b(1) lets a Member State "designate the recipient as
 * the person liable"; Art. 395, a derogation of its own terms. Arts. 196 (Art. 43(2) treats an identified non-taxable
 * legal person as a taxable person), 199 and 199a name "the taxable person to whom" the supply is made.
 * Exported so that an issuer can refuse before it signs, by the same list as the check.
 */
export const ANY_CUSTOMER_BASES: ReadonlySet<string> = new Set(['art_194', 'art_195', 'art_197', 'art_198', 'art_199b', 'art_395']);
/**
 * The liability bases whose customer is identified for VAT, so the document states its number (Art. 226(4)): Arts. 195
 * and 197 name "any person who is identified" and a person "identified for VAT purposes"; Art. 214(1)(d) identifies
 * "every taxable person who within their respective territory receives services for which he is liable to pay VAT
 * pursuant to Article 196", and Art. 196 names the "non-taxable legal person identified". Not Arts. 199 and 199a: their
 * customer is a taxable person, and Art. 214(1)(a) identifies only one that "carries out supplies of goods or services
 * in respect of which VAT is deductible", never an Art. 9(2) person. Under them, a checked VAT number brings the rule in.
 */
const IDENTIFIED_CUSTOMER_BASES: ReadonlySet<string> = new Set(['art_195', 'art_196', 'art_197']);
const signOf = (d: Decision): bigint => (d.allowance !== undefined ? -1n : 1n);
const blockOf = (d: Decision, block: string): { mention?: unknown } | undefined =>
  (d as Record<string, unknown>)[block] as { mention?: unknown } | undefined;
const has = (o: object, k: unknown): boolean => typeof k === 'string' && Object.hasOwn(o, k);
/** The names Annex A.1 defines at the top level of a receipt's claims (5.1-10): every other member is `obt`'s. */
const RECEIPT_TOP_NAMES: ReadonlySet<string> = new Set(Object.keys(receiptSchema.properties).filter((name) => name !== 'obt'));

/** Checks a receipt's claims. Never throws: claims too large to read, or too broken for the schema or the rules to read, fail as such. */
export function checkReceiptClaims(input: unknown): ReceiptCheckResult {
  const tooLarge = tooLargeToRead(input, MAX_RECEIPT_CLAIM_VALUES);
  if (tooLarge !== null) return { ok: false, failures: [tooLarge] };
  const validate = receiptSchemaValidator();
  // The schema's own code can end with an error on a hostile value (two entries `{"toString": 0}` of a list that
  // holds no two equal ones): the claims are then refused with fixed words, never the engine's message.
  let inSchema: boolean;
  try {
    inSchema = validate(input);
  } catch {
    return { ok: false, failures: ['OBT-RCP-5.1-01: the claims cannot be read by the schema'] };
  }
  // 5.1-12: a rule reads a member only in its form (formGate.ts, the gate the key check shares). The claims as signed,
  // in two levels (Part 0 clause 9.1: the registered and ETSI TS 119 472-1 names at the top, OBT's own in `obt`), are
  // read by the cross-member rules as one flat object.
  const gate = formGateOf(input, inSchema ? null : validate.errors, RECEIPT_TOP_NAMES);
  const failures: string[] = [...gate.schemaFailures];
  try {
    crossMemberRules(gate.claims as Claims, gate.inForm, gate.refuse, (id, text) => failures.push(`${id}: ${text}`));
  } catch {
    failures.push('OBT-RCP-5.1-01: the claims cannot be read past the schema'); // fixed words: never the engine's message (it names the bundle's own code)
  }
  return { ok: failures.length === 0, failures: listedFailures(failures) };
}

function crossMemberRules(claims: Claims, inForm: InForm, refuse: (pointer: string) => void, fail: (id: string, text: string) => void): void {
  const doc = claims.document ?? {};
  const decisions = Array.isArray(claims.decisions) ? claims.decisions : [];
  // 5.1-12. An entry of a list (a decision, a report, a check, an e-invoice entry, a preceding document) is read as a
  // whole: a rule about one decision passes over a decision that the schema refused, at its own place or inside it,
  // and a rule that needs all of them (their sums, their lines, the breakdown) runs only when the schema refused none.
  // Of `document`, the parties, the withholding, the country block and the top level, a rule reads single members:
  // `ok` says that each one is in its form, and `val` gives a member's value only then.
  const whole = (i: number): boolean => inForm(`/decisions/${i}`);
  const ok = (...members: string[]): boolean => members.every(inForm);
  const val = <T>(value: T, member: string): T | undefined => (inForm(member) ? value : undefined);

  // 5.1-07: every date is a real calendar date (the times follow the dates).
  const dates: Array<[unknown, string]> = [[doc.issue_date, '/document/issue_date'], [doc.supply_date, '/document/supply_date'],
    [doc.supply_period?.start, '/document/supply_period/start'], [doc.supply_period?.end, '/document/supply_period/end'],
    [doc.chargeable_date, '/document/chargeable_date'], [doc.vat_national?.fx_rate_date, '/document/vat_national/fx_rate_date'],
    ...(Array.isArray(doc.preceding) ? doc.preceding : []).map((p, i): [unknown, string] => [inForm(`/document/preceding/${i}`) ? p.issue_date : undefined, `/document/preceding/${i}/issue_date`]),
    // The day of a consolidation of a law entry, of each decision that the schema did not refuse.
    ...decisions.flatMap((d, i) => (whole(i) && Array.isArray(d.law) ? d.law : []).map((l, j): [unknown, string] => [consolidationDayOf(l?.consolidation), `/decisions/${i}/law/${j}/consolidation`]))];
  for (const [d, at] of dates) {
    // One calendar for a date and a time: the first second of a day that the calendar holds is a real UTC time.
    if (typeof d === 'string' && inForm(at) && DATE.test(d) && utcSecondsOf(`${d}T00:00:00Z`) === null) {
      fail('OBT-RCP-5.1-07', say`${d} is not a calendar date`);
      // 5.1-12: a date that no calendar holds is out of its form, and no later rule reads it.
      refuse(at);
    }
  }
  // 5.1-07: every time is a real UTC time of a calendar date. An entry that the schema refused is passed over.
  const times: Array<[unknown, string]> = [
    ...(Array.isArray(claims.report) ? claims.report : []).map((r, i): [unknown, string] => [inForm(`/report/${i}`) ? r.time : undefined, `/report/${i}/time`]),
    ...(Array.isArray(claims.checks) ? claims.checks : []).map((c, i): [unknown, string] => [inForm(`/checks/${i}`) ? c.time : undefined, `/checks/${i}/time`]),
  ];
  for (const [t, at] of times) {
    if (typeof t === 'string' && utcSecondsOf(t) === null) {
      fail('OBT-RCP-5.1-07', say`${t} is not a UTC calendar time`);
      // 5.1-12: out of its form, as a date that no calendar holds: no later rule reads the entry.
      refuse(at);
    }
  }
  // 5.1-12: what 5.1-07 refused above is out of its form from here on: the decisions read as a whole, and every rule
  // below (5.1-06 too), are taken after it.
  const everyDecision = inForm('/decisions');
  const formed = decisions.filter((_, i) => whole(i));
  // 5.1-06: codes are members of the code-list edition the receipt names.
  const edition = claims.code_lists?.en16931;
  const lists = edition !== undefined && has(CODE_LISTS, edition) ? CODE_LISTS[edition] : undefined;
  if (claims.code_lists && ok('/code_lists/en16931') && !lists) fail('OBT-RCP-5.1-06', say`unknown code-list edition ${edition}`);
  if (lists) {
    const vatex = new Set(lists.vatex);
    const currency = new Set(lists.currency);
    const country = new Set(lists.country);
    for (const [i, d] of decisions.entries()) {
      if (!whole(i)) continue;
      if (d.vatex !== undefined && !vatex.has(d.vatex)) fail('OBT-RCP-5.1-06', say`decision ${i}: ${d.vatex} is not in VATEX ${edition}`);
      if (d.place_of_supply?.country && !country.has(d.place_of_supply.country)) fail('OBT-RCP-5.1-06', say`decision ${i}: country ${d.place_of_supply.country}`);
    }
    for (const c of [val(doc.currency, '/document/currency'), val(doc.vat_national?.currency, '/document/vat_national/currency')]) if (c && !currency.has(c)) fail('OBT-RCP-5.1-06', say`currency ${c}`);
    for (const c of [val(claims.seller?.country, '/seller/country'), val(claims.buyer?.country, '/buyer/country'),
      val(claims.buyer?.establishment_country, '/buyer/establishment_country'), val(doc.deliver_to_country, '/document/deliver_to_country')]) {
      if (c && !country.has(c)) fail('OBT-RCP-5.1-06', say`country ${c}`);
    }
  }
  // 5.2-04: nbf equals iat.
  if (ok('/nbf', '/iat') && typeof claims.nbf === 'number' && typeof claims.iat === 'number' && claims.nbf !== claims.iat) fail('OBT-RCP-5.2-04', 'nbf must equal iat');
  // 5.2-05 with the country annex's keeping period (Portugal: 10 calendar years, CIVA Art. 52.º n.º 1):
  // exp = 1 January of the year after the period, 00:00 UTC. The period counts from the document's year; Spain's from
  // the later of that and its tax point's year (OBT-ES-1-02).
  const sellerCountry = val(claims.seller?.country, '/seller/country');
  const annex = has(RECEIPT_ANNEXES, sellerCountry) ? RECEIPT_ANNEXES[sellerCountry as string] : undefined;
  if (typeof doc.issue_date === 'string' && annex && ok('/document/issue_date', '/exp') && typeof claims.exp === 'number') {
    const y = annex.country === 'ES' ? esKeepingYear(doc, inForm) : Number(doc.issue_date.slice(0, 4));
    const next = y === undefined ? undefined : y + annex.keeping_period.calendar_years + 1;
    const want = next === undefined ? undefined : Date.UTC(next, 0, 1) / 1000;
    if (want !== undefined && claims.exp !== want) fail('OBT-RCP-5.2-05', say`exp ${claims.exp}, want ${want} (1 January ${next})`);
  }
  // 5.3-07: a supply period ends on or after its start.
  if (doc.supply_period && ok('/document/supply_period') && doc.supply_period.end < doc.supply_period.start) fail('OBT-RCP-5.3-07', 'supply_period ends before it starts');
  // 5.3-08: gross = net + vat.
  if (ok('/document/net', '/document/vat', '/document/gross') && isMoney(doc.net) && isMoney(doc.vat) && isMoney(doc.gross) && cents(doc.gross) !== cents(doc.net) + cents(doc.vat)) {
    fail('OBT-RCP-5.3-08', say`gross ${doc.gross} is not net ${doc.net} + vat ${doc.vat}`);
  }
  // 5.3-09: VAT in the national currency, when the document's currency is another one and VAT is due.
  const national = annex?.national_currency;
  // Each check of 5.3-09 asks for the members that it reads. `vat_national` is absent only when it is not there at
  // all: a value of another type (null, a number) is there, out of its form.
  if (doc.vat_national !== undefined) {
    if (ok('/document/vat_national/currency', '/document/currency') && doc.vat_national.currency === doc.currency) fail('OBT-RCP-5.3-09', 'vat_national is in the document currency');
    if (national && ok('/document/vat_national/currency') && doc.vat_national.currency !== national) fail('OBT-RCP-5.3-09', say`vat_national must be in ${national}`);
    if (ok('/document/vat', '/document/vat_national/amount') && isMoney(doc.vat) && isMoney(doc.vat_national.amount)) {
      const a = cents(doc.vat);
      const b = cents(doc.vat_national.amount);
      if (a !== 0n && b !== 0n && (a < 0n) !== (b < 0n)) fail('OBT-RCP-5.3-09', 'vat_national has the opposite sign of vat');
    }
  } else if (national && ok('/document/currency', '/document/vat') && doc.currency && doc.currency !== national && isMoney(doc.vat) && cents(doc.vat) !== 0n) {
    fail('OBT-RCP-5.3-09', say`the document is in ${doc.currency} with VAT: vat_national in ${national} is required`);
  }
  // 5.3-10: an intra-Community supply of goods names the country the goods go to.
  if (formed.some((d) => d.vat_category === 'K') && !doc.deliver_to_country && ok('/document/deliver_to_country')) fail('OBT-RCP-5.3-10', 'a K decision needs document.deliver_to_country');
  // 5.3-18: each e-invoice entry is one XML instance, so no two entries share a hash.
  const einvoices = Array.isArray(doc.einvoices) ? doc.einvoices : [];
  if (inForm('/document/einvoices') && new Set(einvoices.map((e) => e.sha256)).size !== einvoices.length) fail('OBT-RCP-5.3-18', 'two einvoices entries with the same sha256');
  // 5.8-06 to 5.8-08: each report names its regime, the EU digital reporting or one of the governing State's annex;
  // the EU one only for a document issued from 1 July 2030; one entry per authority and regime.
  const reports = Array.isArray(claims.report) ? claims.report : [];
  const reported = new Set<string>();
  // One entry for each authority and regime (5.8-08) is a rule about all entries: it runs when the schema refused none.
  const everyReport = inForm('/report');
  for (const [i, r] of reports.entries()) {
    if (!inForm(`/report/${i}`)) continue;
    if (r.regime === EU_DIGITAL_REPORTING) {
      if (ok('/document/issue_date') && typeof doc.issue_date === 'string' && doc.issue_date < EU_DIGITAL_REPORTING_FROM) {
        fail('OBT-RCP-5.8-07', say`report ${i}: ${EU_DIGITAL_REPORTING} is for a document issued from ${EU_DIGITAL_REPORTING_FROM}`);
      }
    } else if (annex && !has(annex.report_regimes, r.regime)) {
      fail('OBT-RCP-5.8-06', say`report ${i}: ${r.regime} is neither ${EU_DIGITAL_REPORTING} nor a regime of the ${annex.country} annex`);
    }
    const key = `${r.to}|${r.regime}`;
    if (everyReport && reported.has(key)) fail('OBT-RCP-5.8-08', say`report ${i}: a second entry for ${r.to} under ${r.regime}`);
    reported.add(key);
  }
  // 5.4-04: the VAT identifiers the Directive requires on the document (Art. 226(3) and (4)).
  const cats = new Set(formed.map((d) => d.vat_category));
  if ((cats.has('G') || cats.has('K') || cats.has('AE')) && ok('/seller/vat_id_on_document') && claims.seller?.vat_id_on_document !== true) {
    fail('OBT-RCP-5.4-04', 'G, K and AE need the seller\'s VAT identifier on the document');
  }
  // Art. 226(4): the number under which the customer received a supply it is liable for. Under Arts. 195, 196 and 197
  // the customer is identified. Under Art. 196 alone, one that has only applied for its number (`other_proof`, Reg.
  // 282/2011 Art. 18(1)(b), a rule on the place of supply of services, Directive Arts. 43 to 59) has none to state; Arts.
  // 195 and 197 are supplies of goods, and their customer is "identified for VAT purposes". Under another basis, a buyer
  // whose VAT number the issuer checked (VIES confirmed it, with or without its name and address) received it under
  // that number.
  const checkedVatNumber = ok('/buyer/business_proof') && (claims.buyer?.business_proof === 'vies_confirmed' || claims.buyer?.business_proof === 'vies_number_valid');
  // Read only when `business_proof` is in its form (5.1-12): out of it, whether a number exists is not known.
  const buyerHasANumber = ok('/buyer/business_proof') && claims.buyer?.business_proof !== 'other_proof';
  const statesTheBuyerNumber = (d: Decision): boolean => IDENTIFIED_CUSTOMER_BASES.has(d.liability?.basis as string) && (d.liability?.basis !== 'art_196' || buyerHasANumber);
  if ((cats.has('K') || formed.some((d) => statesTheBuyerNumber(d) || (d.vat_category === 'AE' && checkedVatNumber))) && ok('/buyer/vat_id_on_document') && claims.buyer?.vat_id_on_document !== true) {
    fail('OBT-RCP-5.4-04', 'K, a liability under Art. 195, 196 or 197, and AE for a buyer whose VAT number was checked need the buyer\'s VAT identifier on the document');
  }
  // A customer liable under one of ANY_CUSTOMER_BASES need not be a taxable person; Arts. 196, 199 and 199a name one.
  if (formed.some((d) => d.vat_category === 'AE' && !ANY_CUSTOMER_BASES.has(d.liability?.basis as string)) && ok('/buyer/is_business') && claims.buyer?.is_business !== true) {
    fail('OBT-RCP-5.4-04', 'AE needs a business buyer');
  }
  // 5.3-15: a credit or debit note states no chargeable date; its VAT corrects the document it names (5.3-14). A date
  // equal to the supply date reads as no change, so as none.
  if (ok('/document/type') && (doc.type === '381' || doc.type === '383') && ok('/document/chargeable_date', '/document/supply_date')
    && doc.chargeable_date !== undefined && doc.chargeable_date !== doc.supply_date) {
    fail('OBT-RCP-5.3-15', say`a ${doc.type === '381' ? 'credit' : 'debit'} note states no chargeable date, it has ${doc.chargeable_date}`);
  }
  // 5.5-02: each line is covered by exactly one decision.
  const lineEntries = everyDecision ? decisions.filter((d) => d.lines !== undefined) : [];
  const allEntries = lineEntries.filter((d) => d.lines === 'all');
  if (allEntries.length > 1 || (allEntries.length === 1 && lineEntries.length > 1)) fail('OBT-RCP-5.5-02', '"all" must be the only line entry');
  // The walk runs only when the count and every decision are in their form (5.1-12). Its work is in the number of
  // ranges, never of lines (lineCoverage.ts).
  if (everyDecision && allEntries.length === 0 && ok('/document/line_count') && isLineNumber(doc.line_count)) {
    for (const text of lineCoverageFailures(lineEntries.map((d) => d.lines as unknown[]), doc.line_count)) fail('OBT-RCP-5.5-02', text);
  }
  // 5.5-03 and 5.5-04: the decisions' net and VAT add up to the document's (allowances counted negative).
  if (everyDecision && decisions.every((d) => isMoney(d.net) && isMoney(d.vat))) {
    const net = (d: Decision): bigint => cents(d.net as string);
    const vat = (d: Decision): bigint => cents(d.vat as string);
    const sumNet = decisions.reduce((s, d) => s + signOf(d) * net(d), 0n);
    const sumVat = decisions.reduce((s, d) => s + signOf(d) * vat(d), 0n);
    if (ok('/document/net') && isMoney(doc.net) && sumNet !== cents(doc.net)) fail('OBT-RCP-5.5-03', say`decisions' net ${sumNet} cents, document.net ${cents(doc.net)}`);
    if (ok('/document/vat') && isMoney(doc.vat) && sumVat !== cents(doc.vat)) fail('OBT-RCP-5.5-04', say`decisions' vat ${sumVat} cents, document.vat ${cents(doc.vat)}`);
    // 5.5-05: a zero-VAT category carries no VAT.
    for (const [i, d] of decisions.entries()) {
      if (ZERO_VAT.has(d.vat_category as string) && vat(d) !== 0n) fail('OBT-RCP-5.5-05', say`decision ${i} (${d.vat_category}) has VAT`);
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
      if (diff >= 100n || diff <= -100n) fail('OBT-RCP-5.5-06', say`${k}: vat ${g.vat} cents, net x rate is ${want}`);
    }
  }
  // 5.5-07: an exempt, reverse-charged, intra-Community, export or out-of-scope decision names its reason:
  // a VATEX code, or the mention of the governing State's country block.
  const block = (sellerCountry ?? '').toLowerCase();
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    if (NEEDS_REASON.has(d.vat_category as string) && ok('/seller/country') && d.vatex === undefined && blockOf(d, block)?.mention === undefined) {
      fail('OBT-RCP-5.5-07', say`decision ${i} (${d.vat_category}) has neither vatex nor ${block}.mention`);
    }
    // 5.5-08: a charge or an allowance is never negative; its sign comes from its kind.
    if ((d.charge !== undefined || d.allowance !== undefined) && isMoney(d.net) && cents(d.net) < 0n) fail('OBT-RCP-5.5-08', say`decision ${i}: a charge or allowance with a negative net`);
    // 5.5-09: a French national code only between French parties (a VATEX code, from the list, by its family prefix).
    if (typeof d.vatex === 'string' && d.vatex.startsWith('VATEX-FR-') && ok('/seller/country', '/buyer/country') && !(sellerCountry === 'FR' && claims.buyer?.country === 'FR')) {
      fail('OBT-RCP-5.5-09', say`decision ${i}: ${d.vatex} needs a French seller and a French buyer`);
    }
  }
  // 5.5-10: when the document is an EN 16931 invoice, its breakdown rules hold too.
  if (einvoices.length > 0 && everyDecision && ok('/document/einvoices')) {
    for (const c of ZERO_VAT) {
      const ds = decisions.filter((d) => d.vat_category === c);
      const reasons = new Set(ds.map((d) => `${d.vatex ?? ''}|${blockOf(d, block)?.mention ?? ''}`));
      if (reasons.size > 1) fail('OBT-RCP-5.5-10', say`category ${c} has ${reasons.size} different reasons (EN 16931 allows one: BR-${c === 'K' ? 'IC' : c}-01)`);
    }
    if (cats.has('O') && cats.size > 1) fail('OBT-RCP-5.5-10', 'O cannot be mixed with another category (BR-O-11 to BR-O-14)');
    if (cats.has('O') && (val(claims.seller?.vat_id_on_document, '/seller/vat_id_on_document') || val(claims.buyer?.vat_id_on_document, '/buyer/vat_id_on_document'))) fail('OBT-RCP-5.5-10', 'O allows no VAT identifier on the document (BR-O-02)');
  }
  // 5.5-17: every decision names the governing State's own law too, by a national act code of its annex - a receipt
  // with only EU articles states no national basis (strict rules for the national reference).
  if (annex) {
    for (const [i, d] of decisions.entries()) {
      if (!whole(i)) continue;
      if (!(d.law ?? []).some((l) => has(annex.national_acts, l.act))) {
        fail('OBT-RCP-5.5-17', say`decision ${i}: no article of ${annex.country} law (a national act code of its annex)`);
      }
    }
  }
  // 4-02: v0 covers a document only when the seller's State governs it. A decision that charges another State's VAT
  // with the seller owing it outside a special scheme puts the document under that State's invoicing rules
  // (Directive Art. 219a(1); none of the derogations of 219a(2) applies), which v0 does not cover. The cross-border
  // small-business exemption is the same case with no VAT charged, so the category cannot find it: the scheme does.
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    const place = d.place_of_supply?.country;
    if (d.scheme === SME_CROSS_BORDER_SCHEME) {
      fail('OBT-RCP-4-02', say`decision ${i}: the cross-border small-business exemption (Art. 284(2)) is for a supply in a Member State other than the seller's, so that State's invoicing rules govern the document (Art. 219a(1)), which version 0 does not cover`);
      continue;
    }
    if (place && ok('/seller/country') && place !== sellerCountry && !ZERO_VAT.has(d.vat_category as string) && d.liability?.who === 'supplier'
      && !SPECIAL_SCHEMES.has(d.scheme as string)) {
      fail('OBT-RCP-4-02', say`decision ${i}: the seller owes ${place}'s VAT outside a special scheme, so ${place}'s invoicing rules govern the document (Art. 219a(1)), which version 0 does not cover`);
    }
  }
  // 5.5-18: a decision that charges the VAT of a State other than the governing one (an OSS supply) names that State's
  // own article too, when that State has an annex: the rate is that State's, so its article is the rate's basis.
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    const place = d.place_of_supply?.country;
    const placeAnnex = ok('/seller/country') && place !== sellerCountry && has(RECEIPT_ANNEXES, place) ? RECEIPT_ANNEXES[place as string] : undefined;
    if (placeAnnex && !ZERO_VAT.has(d.vat_category as string) && !(d.law ?? []).some((l) => has(placeAnnex.national_acts, l.act))) {
      fail('OBT-RCP-5.5-18', say`decision ${i}: the VAT is ${placeAnnex.country}'s, so it names an article of ${placeAnnex.country} law (a national act code of its annex)`);
    }
  }
  // 5.5-37: a law entry's optional legal reference is the same provision in its other spelling, and names its edition
  // (OBT Part 10, OBT-REF-7-02 to 7-06). It reads no text, so every checker runs it; whether the place exists in that
  // edition (7-07) needs the law on disk, which this package does not carry. A national entry is read with its own
  // annex's form (Portugal's, Spain's: OBT-ES-3-10).
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    for (const [j, l] of (d.law ?? []).entries()) {
      if (typeof l.ref !== 'string') continue;
      const country = typeof l.act === 'string' ? /^([A-Z]{2})-/.exec(l.act)?.[1] : undefined;
      const form = country !== undefined && has(LAW_REF_FORMS, country) ? LAW_REF_FORMS[country] : PT_LAW_REF_FORM;
      const problem = lawEntryRefProblem(l, l.ref, form);
      if (problem !== null) fail('OBT-RCP-5.5-37', say`decision ${i}, law ${j}: ${problem}`);
    }
  }
  // 5.5-38: the facilitation service rule is Directive Art. 46a, which applies from 1 July 2028. The day it is held to
  // is the receipt's own tax point (chargeable_date, else supply_date, else the end of supply_period), never a clock:
  // the same receipt gets the same answer on any day.
  // The first of the three that is there decides. One that is there out of its form leaves the tax point unknown, and
  // a rule that needs the tax point is silent then.
  const taxPoint = ((): string | undefined => {
    for (const [day, at] of [[doc.chargeable_date, '/document/chargeable_date'], [doc.supply_date, '/document/supply_date'], [doc.supply_period?.end, '/document/supply_period/end']] as const) {
      if (!inForm(at)) return undefined;
      if (typeof day === 'string') return day;
    }
    return undefined;
  })();
  for (const [i, d] of decisions.entries()) {
    if (!whole(i) || d.place_of_supply?.rule !== FACILITATION_SERVICE_RULE) continue;
    if (taxPoint !== undefined && taxPoint < FACILITATION_SERVICE_FROM) {
      fail('OBT-RCP-5.5-38', say`decision ${i}: ${FACILITATION_SERVICE_RULE} is for a tax point from ${FACILITATION_SERVICE_FROM} (Directive Art. ${FACILITATION_SERVICE_ARTICLE}); this one is ${taxPoint}`);
    }
    if (!(d.law ?? []).some((l) => l.act === VAT_DIRECTIVE_ELI && l.article === FACILITATION_SERVICE_ARTICLE)) {
      fail('OBT-RCP-5.5-38', say`decision ${i}: ${FACILITATION_SERVICE_RULE} cites Directive Art. ${FACILITATION_SERVICE_ARTICLE} in law`);
    }
  }
  // 5.5-39: call-off stock ends with Art. 17a(8). A decision citing Art. 17a, any paragraph, is refused for a tax point
  // after that day, read as 5.5-38 reads it.
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    const callOff = (d.law ?? []).find((l) => l.act === VAT_DIRECTIVE_ELI && typeof l.article === 'string' && articleOfCitation(l.article) === CALL_OFF_STOCK_ARTICLE);
    if (callOff && taxPoint !== undefined && taxPoint > CALL_OFF_STOCK_UNTIL) {
      fail('OBT-RCP-5.5-39', say`decision ${i}: Directive Art. ${callOff.article} (call-off stock) ceases to apply on ${CALL_OFF_STOCK_UNTIL}; this tax point is ${taxPoint}`);
    }
  }
  // 5.5-28: the exemption of Directive Art. 138(1) rests on the supplier's recapitulative statement, which comes after
  // issue (Art. 138(1a), in force). A decision that cites Art. 138(1) carries the condition; no other decision does.
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    const owes = owesRecapitulativeStatement(d.law ?? []);
    const says = Array.isArray(d.conditions) && d.conditions.includes(RECAPITULATIVE_STATEMENT_PENDING);
    if (owes && !says) fail('OBT-RCP-5.5-28', say`decision ${i}: Directive Art. ${RECAPITULATIVE_STATEMENT_ARTICLE} rests on the recapitulative statement (Art. 138(1a)), so conditions holds ${RECAPITULATIVE_STATEMENT_PENDING}`);
    if (!owes && says) fail('OBT-RCP-5.5-28', say`decision ${i}: ${RECAPITULATIVE_STATEMENT_PENDING} is only for a decision that cites Directive Art. ${RECAPITULATIVE_STATEMENT_ARTICLE}`);
  }
  // 5.7-05: in v0 every check was made by the issuer.
  // (iss_reg_id is absent when x5c carries a qualified certificate, EAA-5.2.4.1-11; the full checker then compares
  // with the certificate's organizationIdentifier.)
  if (claims.iss_reg_id && ok('/iss_reg_id')) for (const [i, c] of (Array.isArray(claims.checks) ? claims.checks : []).entries()) if (inForm(`/checks/${i}`) && c.by !== claims.iss_reg_id) fail('OBT-RCP-5.7-05', say`check ${c.what} by ${c.by}, not the issuer`);

  if (annex && annex.country === 'PT') ptAnnexRules(claims, annex, decisions, inForm, fail);
  if (annex && annex.country === 'ES') esAnnexRules(claims, annex, decisions, inForm, fail);
  // 4-04: a State's place rules and the form of its articles hold on every receipt, whatever State governs it (an OSS
  // supply into the Azores still names its region, and cites Portuguese law in Portugal's form). Its other rules need it
  // to govern.
  ptRulesOnEveryReceipt(claims, RECEIPT_ANNEXES.PT, decisions, inForm, fail);
  esRulesOnEveryReceipt(RECEIPT_ANNEXES.ES, sellerCountry, decisions, inForm, fail);
  basisRules(claims, decisions, inForm, fail);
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
 * from. Run last, so a receipt broken in an older way keeps its first reason. A decision that the schema refused is
 * passed over (5.1-12). Every shape is still read defensively: a member of the wrong type never throws.
 */
function basisRules(claims: Claims, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  // 5.5-21: in v0 the only check that backs a fact is the buyer's VAT number, found valid.
  const viesValid = (Array.isArray(claims.checks) ? claims.checks : []).some((c) => isObj(c) && c.what === 'buyer_vat_number'
    && isObj(c.result) && c.result.number === 'valid');
  // A check that is there out of its form may be the one that backs a fact: then 5.5-21 does not say that none does.
  const checksInForm = inForm('/checks');
  let assumed = false;
  for (const [i, d] of decisions.entries()) {
    if (!isObj(d) || !inForm(`/decisions/${i}`)) continue;
    const b: unknown = d.basis;
    if (!isObj(b)) continue; // the schema requires it, as an object
    const rated = RATED_CATEGORIES.has(d.vat_category as string);
    if (rated && b.rate === undefined) fail('OBT-RCP-5.5-19', say`decision ${i}: a ${d.vat_category} rate names where its tier came from (basis.rate)`);
    if (!rated && b.rate !== undefined) fail('OBT-RCP-5.5-19', say`decision ${i}: basis.rate is only for a rated category (S, L, M), not ${d.vat_category}`);
    const evidence = isObj(d.place_of_supply) && d.place_of_supply.location_evidence !== undefined;
    const seen = new Set<string>();
    for (const f of Array.isArray(b.facts) ? b.facts as unknown[] : []) {
      if (!isObj(f) || typeof f.kind !== 'string') continue;
      if (seen.has(f.kind)) fail('OBT-RCP-5.5-20', say`decision ${i}: ${f.kind} is named twice`);
      seen.add(f.kind);
      if (f.source === 'checked' && checksInForm && !(f.kind === 'buyer_taxable_status' && viesValid)) fail('OBT-RCP-5.5-21', say`decision ${i}: ${f.kind} is "checked" but no check of the receipt backs it`);
      if (f.source === 'evidenced' && !(f.kind === 'buyer_location' && evidence)) fail('OBT-RCP-5.5-21', say`decision ${i}: ${f.kind} is "evidenced" but the decision holds no location evidence for it`);
      if (f.source === 'assumed') assumed = true;
    }
    if (b.rate === 'assumed_default') assumed = true;
    // 5.5-36: a rate from a State's list also cites the Directive provision that lets the State reduce it.
    if (b.rate === 'national_list_item' && !(Array.isArray(d.law) ? d.law as unknown[] : []).some((l) => isObj(l)
      && l.act === VAT_DIRECTIVE_ELI && typeof l.article === 'string' && isReducedRateBasis(l.article))) {
      fail('OBT-RCP-5.5-36', say`decision ${i}: a rate from a national list cites, in law, the Directive point that allows it (e.g. "Annex III(3)", "105a(3)")`);
    }
  }
  if (assumed && inForm('/assurance/treatment') && claims.assurance?.treatment !== 'provisional') fail('OBT-RCP-5.5-22', 'a decision rests on an assumed fact or a stand-in rate, so assurance.treatment is provisional');
}

/**
 * The Portuguese annex's rules that hold on every receipt (OBT-RCP-4-04): a decision placed in Portugal names its
 * region (OBT-PT-3-02), and a Portuguese act is one of the annex's codes (3-03), its article in the annex's form (3-10);
 * a rate read from one of CIVA's lists cites its item (3-11); Portugal makes the customer liable for gold, or for a
 * supply by a seller not established in Portugal, only when it is a taxable person (3-12).
 */
function ptRulesOnEveryReceipt(claims: Claims, annex: ReceiptAnnex, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const articleForm = new RegExp(annex.national_article_pattern, 'u');
  const listItem = new RegExp(annex.list_item_pattern, 'u');
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    if (d.place_of_supply?.country === 'PT' && !annex.regions.includes(d.place_of_supply?.region as string)) fail('OBT-PT-3-02', say`decision ${i}: a Portuguese place needs its region (mainland, azores, madeira)`);
    for (const l of d.law ?? []) if (/^[A-Z]{2}-/.test(l.act) && l.act.startsWith('PT-') && !has(annex.national_acts, l.act)) fail('OBT-PT-3-03', say`decision ${i}: ${l.act} is not a Portuguese act code`);
    // 3-10: a Portuguese article in one written form only: never a word ("Artigo", "alínea"), a degree sign or a comma.
    for (const l of d.law ?? []) {
      if (has(annex.national_acts, l.act) && !articleForm.test(l.article)) fail('OBT-PT-3-10', say`decision ${i}: ${l.act} "${l.article}" is not in the annex's form (e.g. "18.º n.º 1 c)")`);
    }
    // 3-11: a rate read from one of CIVA's lists cites its item (OBT-RCP-5.5-19).
    const basis = d.basis as { rate?: unknown } | undefined;
    if (d.place_of_supply?.country === 'PT' && typeof basis === 'object' && basis !== null && basis.rate === 'national_list_item'
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && listItem.test(String(l.article)))) {
      fail('OBT-PT-3-11', say`decision ${i}: a rate from one of CIVA's lists cites its item in law (e.g. "Lista I verba 2.27")`);
    }
    // 3-12: gold (Directive Art. 198) placed in Portugal makes the customer liable only when it is a taxable person with a
    // right to deduct (DL 362/99, anexo, Art. 10.º n.º 1: "quando este seja um sujeito passivo [...] que tenha direito à
    // dedução total ou parcial do imposto").
    if (d.place_of_supply?.country === 'PT' && d.liability?.basis === 'art_198' && inForm('/buyer/is_business') && claims.buyer?.is_business !== true) {
      fail('OBT-PT-3-12', say`decision ${i}: Portugal makes the customer liable for gold only when it is a taxable person (DL 362/99, anexo, Art. 10.º n.º 1)`);
    }
    // 3-12: a supply placed in Portugal by a seller not established there (Directive Art. 194) makes the customer liable
    // only when it is a taxable person (CIVA Art. 2.º n.º 1 g): «As pessoas singulares ou colectivas referidas na alínea
    // a), que sejam adquirentes [...]»), and only for a seller «que aqui não tenham sede, estabelecimento estável ou
    // domicílio»: a seller of `PT` has its seat there.
    if (d.place_of_supply?.country === 'PT' && d.liability?.basis === 'art_194' && inForm('/buyer/is_business') && claims.buyer?.is_business !== true) {
      fail('OBT-PT-3-12', say`decision ${i}: Portugal makes the customer liable for a supply by a seller not established there only when it is a taxable person (CIVA Art. 2.º n.º 1 g))`);
    }
    if (d.place_of_supply?.country === 'PT' && d.liability?.basis === 'art_194' && inForm('/seller/country') && claims.seller?.country === 'PT') {
      fail('OBT-PT-3-12', say`decision ${i}: Portugal makes the customer liable under Art. 194 only for a seller with no seat, establishment or domicile there (CIVA Art. 2.º n.º 1 g)), and this seller is of PT`);
    }
    // 3-12: gas or electricity through a network (Directive Art. 195) and the goods of Portugal's own rules (Art. 395)
    // make the customer liable only when it is a taxable person: CIVA Art. 2.º n.º 1 h), m) and Art. 75.º-A n.º 1 name
    // the persons of Art. 2.º n.º 1 a), and Art. 2.º n.º 1 n) a dealer of Art. 1.º n.º 2 i)
    // («Sujeito passivo revendedor de gás, de electricidade, de calor ou de frio»). Art. 2.º n.º 5 widens only e) and g).
    const ptTaxableCustomerRule: Partial<Record<string, readonly [string, string]>> = { art_195: ['Art. 195', 'CIVA Art. 2.º n.º 1 h)'], art_395: ['Art. 395', 'CIVA Art. 2.º n.º 1 m) and n), Art. 75.º-A n.º 1'] };
    const ptRule = ptTaxableCustomerRule[d.liability?.basis as string];
    if (d.place_of_supply?.country === 'PT' && ptRule !== undefined && inForm('/buyer/is_business') && claims.buyer?.is_business !== true) {
      fail('OBT-PT-3-12', say`decision ${i}: Portugal makes the customer liable under ${ptRule[0]} only when it is a taxable person (${ptRule[1]})`);
    }
  }
}

/** The Portuguese annex (obt-part7-pt-annex.md): OBT-PT-*. */
function ptAnnexRules(claims: Claims, annex: ReceiptAnnex, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const doc = claims.document ?? {};
  const norm = (x: unknown): string => String(x).replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
  // OBT-PT-3-08: a mention is, in the comparison's form (long dashes as "-", runs of spaces as one), AT's words for the
  // code alone; or those words, " - " and a citation; or "Isento de IVA ao abrigo do " or "Isento " and a citation
  // (the per-número sentence an invoice prints for an Art. 9.º line). A citation names a provision the decision cites,
  // and nothing follows it: an article (artigo, Artigo, art.º or Art.º; its number with its inserted-article letter; then, each optional, its número, its alínea,
  // a list item and the act: CIVA, RITI or the act's title) whose number is the whole number of the article of one of
  // its `law` entries of that act ("6.º" is never read inside "16.º"); or the title of an act it cites as Annex A names
  // it, or of the act that approves that act and prints it in its annex (`approving_acts`), with its date or not.
  const ACT_SHORT: Readonly<Record<string, string>> = { CIVA: 'PT-CIVA', RITI: 'PT-RITI' };
  const ARTICLE_CITATION = /^(?:[Aa]rtigo|[Aa]rt\.º) (\d+)\.º(?:-([A-Z]))?(?:,? n\.º \d+)?(?:(?:,? alínea|,? al\.) [a-z]{1,2}\))?(?: - verba \d+(?:\.\d+)*)?(?: d[oa] (.+))?$/u;
  const titleOf = (act: string | undefined): string => (act !== undefined && has(annex.national_acts, act) ? norm(annex.national_acts[act]) : '');
  const actOfWords = (words: string): string | undefined => (has(ACT_SHORT, words) ? ACT_SHORT[words]
    : Object.keys(annex.national_acts).find((k) => norm(annex.national_acts[k]) === words));
  const citationNamesACitedProvision = (citation: string, d: Decision): boolean => {
    const law = Array.isArray(d.law) ? d.law : [];
    const article = ARTICLE_CITATION.exec(citation);
    if (article) {
      const act = article[3] === undefined ? undefined : actOfWords(article[3]);
      if (article[3] !== undefined && act === undefined) return false;
      // The article's whole number and its inserted-article letter (`36.º-A` is not `36.º`).
      return law.some((l) => {
        const cited = /^(\d+)\.º(?:-([A-Z]))?/u.exec(norm(l.article));
        return (act === undefined || l.act === act) && cited !== null && cited[1] === article[1] && cited[2] === article[2];
      });
    }
    const title = citation.replace(/, de \d{1,2} de [a-zç]+(?: de \d{4})?$/u, '');
    return law.some((l) => {
      const approving = annex.approving_acts && has(annex.approving_acts, l.act) ? annex.approving_acts[l.act] : undefined;
      return [titleOf(l.act), titleOf(approving)].some((t) => t !== '' && t === title);
    });
  };
  // AT's table ends a text with «(ou expressão similar)» (M21, "or a similar expression"): with it AT accepts similar
  // wording, and an invoice does not print the phrase. The words before it are AT's words too; a checker never judges
  // whether other wording is similar.
  const withoutLeave = (w: string): string => w.replace(/\s*\(ou (?:expressão )?similar\)$/, '');
  const SENTENCE_HEADS = ['Isento de IVA ao abrigo do ', 'Isento '];
  // `sentences`: whether the exemption sentence may stand for the words; never for a customer who is liable (its
  // expression is required, CIVA Art. 36.º n.º 13).
  const mentionHolds = (mention: unknown, words: readonly string[], d: Decision, sentences: boolean): boolean => {
    if (typeof mention !== 'string' || mention.trim() === '') return false;
    const m = norm(mention);
    const ats = [...new Set(words.flatMap((w) => [norm(w), withoutLeave(norm(w))]))];
    if (ats.some((w) => m === w || (m.startsWith(`${w} - `) && citationNamesACitedProvision(m.slice(w.length + 3), d)))) return true;
    return sentences && SENTENCE_HEADS.some((head) => m.startsWith(head) && citationNamesACitedProvision(m.slice(head.length), d));
  };
  const pt = claims.pt ?? {};
  const kinds = annex.document_kinds;
  for (const k of Object.keys(pt)) if (!annex.block_members.top.includes(k) && inForm(`/pt/${pointerPart(k)}`)) fail('OBT-PT-2-01', say`pt.${k} is not a member of the Portuguese block`);
  if (!inForm('/pt/kind')) { /* 5.1-12: the schema refused it */ } else if (!pt.kind || !has(kinds, pt.kind)) fail('OBT-PT-2-02', say`pt.kind ${pt.kind} is not FT, FR, FS, NC or ND`);
  else if (inForm('/document/type') && !kinds[pt.kind].includes(doc.type as string)) fail('OBT-PT-2-02', say`pt.kind ${pt.kind} does not fit document.type ${doc.type}`);
  if (inForm('/pt/kind') && inForm('/document/simplified') && Boolean(pt.kind && annex.simplified_kinds.includes(pt.kind)) !== (doc.simplified === true)) fail('OBT-PT-2-03', 'document.simplified is true exactly for an FS');
  // One rule per stamp (OBT-GOV-7-02: an id names one rule). A stamp the annex gives no pattern for is malformed.
  const malformed = (m: string): boolean => inForm(`/pt/${m}`) && (pt[m] === undefined || annex.patterns[m] === undefined || !new RegExp(annex.patterns[m]).test(String(pt[m])));
  if (malformed('atcud')) fail('OBT-PT-2-04', 'pt.atcud is missing or malformed');
  if (malformed('hash_chars')) fail('OBT-PT-2-06', 'pt.hash_chars is missing or malformed');
  if (malformed('certified_program')) fail('OBT-PT-2-07', 'pt.certified_program is missing or malformed');
  for (const [i, r] of (Array.isArray(claims.report) ? claims.report : []).entries()) {
    if (inForm(`/report/${i}`) && r.to !== annex.report_authority) fail('OBT-PT-2-05', say`report ${i}: to must be ${annex.report_authority}`);
  }
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const dp = d.pt ?? {};
    for (const k of Object.keys(dp)) if (!annex.block_members.decision.includes(k)) fail('OBT-PT-3-01', say`decision ${i}: pt.${k} is not a member`);
    const zero = ZERO_VAT.has(d.vat_category as string);
    if (zero && !dp.saft_exemption_code) fail('OBT-PT-3-04', say`decision ${i}: a decision with no VAT needs pt.saft_exemption_code`);
    if (!zero && dp.saft_exemption_code) fail('OBT-PT-3-04', say`decision ${i}: a decision with VAT carries no exemption code`);
    if (dp.saft_exemption_code) {
      const code = dp.saft_exemption_code;
      const c = has(annex.exemption_codes, code) ? annex.exemption_codes[code] : undefined;
      if (!c) { fail('OBT-PT-3-05', say`decision ${i}: ${code} is not in AT's table`); continue; }
      const category = d.vat_category as string;
      if (!has(c.categories, category)) fail('OBT-PT-3-06', say`decision ${i}: ${code} goes with ${Object.keys(c.categories).join('/')}, not ${d.vat_category}`);
      else if (c.categories[category] && d.vatex !== undefined && d.vatex !== c.categories[category]) fail('OBT-PT-3-06', say`decision ${i}: ${code} with ${category} goes with ${c.categories[category]}, not ${d.vatex}`);
      if (c.applies_from && inForm('/document/issue_date') && typeof doc.issue_date === 'string' && doc.issue_date < c.applies_from) fail('OBT-PT-3-07', say`decision ${i}: ${code} applies from ${c.applies_from}`);
      // A decision whose customer is liable carries the words for it, whatever the code (CIVA Art. 36.º n.º 13).
      const liable = d.vat_category === 'AE' ? annex.customer_liable_mention : undefined;
      const words = liable !== undefined ? [liable] : c.mentions;
      const whose = liable !== undefined && !c.mentions.includes(liable) ? 'the words for a customer who is liable' : 'AT\'s';
      if (!mentionHolds(dp.mention, words, d, liable === undefined)) fail('OBT-PT-3-08', say`decision ${i}: the mention of ${code} must be ${whose} (${words.join(' / ')}) ${liable === undefined ? 'alone, or followed by " - " and a citation, or a sentence "Isento ..." with a citation' : 'alone, or followed by " - " and a citation'}, of a provision the decision cites and nothing after it`);
    }
  }
  const w = claims.withholding;
  if (w) {
    const wp = w.pt ?? {};
    for (const k of Object.keys(wp)) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/pt/${pointerPart(k)}`)) fail('OBT-PT-4-01', say`withholding.pt.${k} is not a member`);
    if (!inForm('/withholding/applies')) { /* 5.1-12: whether it applies is not known */ } else if (w.applies === true) {
      if (!inForm('/withholding/pt/basis')) { /* 5.1-12 */ } else if (!has(annex.withholding_bases, wp.basis)) fail('OBT-PT-4-02', 'a withholding that applies names its basis (CIRS Art. 101.º n.º 1 a) to d), or CIRC Art. 94.º n.º 1 a) to d) or g))');
      else if (inForm('/withholding/rate') && annex.withholding_bases[wp.basis as string] !== w.rate) fail('OBT-PT-4-02', say`${wp.basis} is ${annex.withholding_bases[wp.basis as string]} %, not ${w.rate} %`);
      if (wp.waiver && inForm('/withholding/pt/waiver')) fail('OBT-PT-4-03', 'a withholding that applies has no waiver');
    } else if (wp.waiver !== undefined && inForm('/withholding/pt/waiver') && !has(annex.withholding_waivers, wp.waiver)) fail('OBT-PT-4-03', say`${wp.waiver} is not a waiver of CIRS Art. 101.º-B n.º 1 or CIRC Art. 97.º`);
    if (inForm('/withholding/applies') && w.applies === false && wp.basis && inForm('/withholding/pt/basis')) fail('OBT-PT-4-02', 'no withholding, no basis');
    // 4-05: only a payer in Portugal withholds: its seat (`country`) or the establishment that receives the supply is there
    // (LGT Art. 13.º n.º 1; for a CIRC basis, CIRC Art. 94.º n.º 2 with Art. 4.º n.º 3 c)). Not read for
    // circ_94_1_c_property: its debtor is an IRC or IRS taxpayer, which a payer abroad can be through income of its own
    // obtained in Portugal, and no member states that, so the checker cannot tell.
    const payerCountry = claims.buyer?.establishment_country ?? claims.buyer?.country;
    const payerInPortugal = claims.buyer?.country === 'PT' || claims.buyer?.establishment_country === 'PT';
    if (inForm('/withholding/applies') && w.applies === true && inForm('/withholding/pt/basis') && wp.basis !== 'circ_94_1_c_property'
      && inForm('/buyer/country') && inForm('/buyer/establishment_country') && !payerInPortugal) {
      fail('OBT-PT-4-05', say`a withholding needs a payer in Portugal, not in ${payerCountry}`);
    }
  }
}

/** OBT-ES-3-08: the act whose disposiciones adicionales the annex's form covers (the Ley del IVA). */
const ES_DISPOSICION_ACT = 'ES-LIVA';
/** OBT-ES-3-06, Annex B: the AEAT code that, with category E, is a margin scheme. */
const ES_MARGIN_SCHEME_CODE = 'S1';

/**
 * OBT-ES-1-02: the year Spain's keeping period counts from, the later of the document's year and its tax point's year
 * (OBT-ES-1-06). The tax point is `chargeable_date`, else the supply date (or the end of its period). Under the cash
 * accounting scheme with no `chargeable_date`, the payment is not known when the receipt is sealed, so the latest tax
 * point counts: 31 December of the year after the supply (LIVA art. 163 terdecies.Uno).
 */
function esKeepingYear(doc: NonNullable<Claims['document']>, inForm: InForm): number | undefined {
  // The first of the three that is there decides, as for 5.5-38; one that is there out of its form, or a cash
  // accounting flag out of its form, leaves the year unknown, and the rule is silent then (OBT-RCP-5.1-12).
  if (!inForm('/document/cash_accounting')) return undefined;
  const issue = Number(String(doc.issue_date).slice(0, 4));
  for (const [day, at] of [[doc.chargeable_date, '/document/chargeable_date'], [doc.supply_date, '/document/supply_date'], [doc.supply_period?.end, '/document/supply_period/end']] as const) {
    if (!inForm(at)) return undefined;
    if (typeof day !== 'string') continue;
    const point = Number(day.slice(0, 4)) + (at !== '/document/chargeable_date' && doc.cash_accounting === true ? 1 : 0);
    return Math.max(issue, point);
  }
  return issue;
}

/**
 * The Spanish annex's rules that hold on every receipt (OBT-RCP-4-04; obt-part7-es-annex.md): a decision placed in Spain
 * names no region (OBT-ES-3-02); a Spanish act is one of the annex's codes (3-03), its article in the annex's form (3-08);
 * a rate read from the lists of LIVA art. 91 cites its item (3-09); a seller of another State that charges Spain's VAT
 * cites the article that sets the rate (3-11). A Spanish entry's `ref` is 5.5-37's, read with Spain's form of a place
 * (3-10).
 */
function esRulesOnEveryReceipt(annex: ReceiptAnnex, sellerCountry: string | undefined, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const articleForm = new RegExp(annex.national_article_pattern, 'u');
  const listItem = new RegExp(annex.list_item_pattern, 'u');
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const region = d.place_of_supply?.region;
    if (d.place_of_supply?.country === 'ES' && region !== undefined && !annex.regions.includes(region)) fail('OBT-ES-3-02', say`decision ${i}: Spain has no region with rates of its own, so a Spanish place names none (not ${region})`);
    for (const l of d.law ?? []) {
      if (typeof l.act === 'string' && l.act.startsWith('ES-') && !has(annex.national_acts, l.act)) fail('OBT-ES-3-03', say`decision ${i}: ${l.act} is not a Spanish act code`);
      if (!has(annex.national_acts, l.act)) continue;
      // 3-08: a Spanish article in one written form only, the form in which the acts cite their own articles.
      if (!articleForm.test(l.article)) fail('OBT-ES-3-08', say`decision ${i}: ${l.act} "${l.article}" is not in the annex's form (e.g. "84.Uno.2.º a)")`);
      // The pattern is one for every act; only the Ley del IVA's disposiciones adicionales have their form in it.
      else if (ES_DISPOSICION.test(l.article) && l.act !== ES_DISPOSICION_ACT) fail('OBT-ES-3-08', say`decision ${i}: a disposición adicional is cited under ${ES_DISPOSICION_ACT}, not ${l.act}`);
    }
    // 3-09: a rate read from the lists of LIVA art. 91 cites its item (OBT-RCP-5.5-19).
    const basis = d.basis as { rate?: unknown } | undefined;
    if (d.place_of_supply?.country === 'ES' && typeof basis === 'object' && basis !== null && basis.rate === 'national_list_item'
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && listItem.test(String(l.article)))) {
      fail('OBT-ES-3-09', say`decision ${i}: a rate from the lists of LIVA art. 91 cites its item in law (e.g. "91.Uno.2.1.º")`);
    }
    // 3-11: on the receipt of a seller of another State, Spain's VAT cites the Ley del IVA's article that sets its rate
    // (OBT-RCP-5.5-18): the general rate's article, or an item of art. 91. Another Spanish article does not replace it.
    const generalRate = annex.national?.general_rate_article;
    if (d.place_of_supply?.country === 'ES' && sellerCountry !== undefined && sellerCountry !== 'ES' && !ZERO_VAT.has(d.vat_category as string)
      && typeof generalRate === 'string'
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && (l.article === generalRate || listItem.test(String(l.article))))) {
      fail('OBT-ES-3-11', say`decision ${i}: Spain's VAT on the receipt of a seller of ${sellerCountry} cites the Spanish article that sets the rate (LIVA art. ${generalRate}, or the item of art. 91)`);
    }
  }
}

/** The Spanish annex (obt-part7-es-annex.md): OBT-ES-*, when Spain governs the receipt. */
function esAnnexRules(claims: Claims, annex: ReceiptAnnex, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const doc = claims.document ?? {};
  const es = claims.es ?? {};
  const kinds = annex.document_kinds;
  // Clause 2: the top block.
  for (const k of Object.keys(es)) if (!annex.block_members.top.includes(k) && inForm(`/es/${pointerPart(k)}`)) fail('OBT-ES-2-01', say`es.${k} is not a member of the Spanish block`);
  const kindKnown = inForm('/es/kind') && has(kinds, es.kind);
  if (!inForm('/es/kind')) { /* 5.1-12: the schema refused it */ } else if (!kindKnown) fail('OBT-ES-2-02', say`es.kind ${es.kind} is not an AEAT invoice type (F1, F2, F3, R1 to R5)`);
  else if (inForm('/document/type') && !kinds[es.kind as string].includes(doc.type as string)) fail('OBT-ES-2-02', say`es.kind ${es.kind} does not fit document.type ${doc.type}`);
  // 2-03: one way only. A simplified invoice is an F2 or an R5; an F2 may also be a full invoice that names no buyer.
  if (inForm('/es/kind') && inForm('/document/simplified') && doc.simplified === true && !(typeof es.kind === 'string' && annex.simplified_kinds.includes(es.kind))) fail('OBT-ES-2-03', 'document.simplified true goes with an F2 or an R5');
  // 2-04: a rectificativa (a kind of the credit and debit note codes) names its kind of rectification, and only it does.
  if (kindKnown) {
    const rectifying = kinds[es.kind as string].some((c) => c === '381' || c === '383');
    if (rectifying && es.rectification === undefined) fail('OBT-ES-2-04', say`es.kind ${es.kind} is a rectificativa, so es.rectification is I (por diferencias)`);
    if (!rectifying && es.rectification !== undefined && inForm('/es/rectification')) fail('OBT-ES-2-04', say`es.rectification is only for a rectificativa (R1 to R5), not ${es.kind}`);
  }
  const rectification = annex.patterns.rectification;
  if (es.rectification !== undefined && inForm('/es/rectification') && (rectification === undefined || !new RegExp(rectification).test(String(es.rectification)))) {
    fail('OBT-ES-2-04', say`es.rectification is I (por diferencias), not ${es.rectification}: a rectificativa por sustitución gets no receipt in version 0`);
  }
  // 2-05: each report goes to an authority of its regime (Annex C, national.regime_authorities); a report of the EU's
  // digital reporting to one of them all.
  const map = annex.national?.regime_authorities;
  const byRegime = (typeof map === 'object' && map !== null ? map : {}) as Record<string, string[]>;
  const every = [...new Set(Object.values(byRegime).flat())];
  for (const [i, r] of (Array.isArray(claims.report) ? claims.report : []).entries()) {
    if (!inForm(`/report/${i}`)) continue;
    // A regime that is neither Spain's nor the EU's has no authority here: 5.8-06 refuses it.
    const allowed = has(byRegime, r.regime) ? byRegime[r.regime as string] : r.regime === EU_DIGITAL_REPORTING ? every : undefined;
    if (allowed !== undefined && !allowed.includes(r.to as string)) fail('OBT-ES-2-05', say`report ${i}: ${r.regime} goes to ${allowed.join(' or ')}, not ${r.to}`);
  }
  // Clause 3: the block of a decision.
  const fold = (x: string): string => x.normalize('NFC').toLocaleLowerCase('es').replace(/\s+/g, ' ').trim();
  const margins = annex.national?.margin_scheme_mentions;
  const marginWords = (typeof margins === 'object' && margins !== null ? margins : {}) as Record<string, string>;
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const de = d.es ?? {};
    for (const k of Object.keys(de)) if (!annex.block_members.decision.includes(k)) fail('OBT-ES-3-01', say`decision ${i}: es.${k} is not a member`);
    const zero = ZERO_VAT.has(d.vat_category as string);
    if (zero && !de.aeat_code) fail('OBT-ES-3-04', say`decision ${i}: a decision with no VAT needs es.aeat_code`);
    if (!zero && de.aeat_code) fail('OBT-ES-3-04', say`decision ${i}: a decision with VAT carries no AEAT code`);
    if (de.aeat_code) {
      const code = de.aeat_code;
      const c = has(annex.exemption_codes, code) ? annex.exemption_codes[code] : undefined;
      if (!c) fail('OBT-ES-3-05', say`decision ${i}: ${code} is not in the AEAT's lists L9 and L10`);
      else {
        const category = d.vat_category as string;
        if (!has(c.categories, category)) fail('OBT-ES-3-06', say`decision ${i}: ${code} goes with ${Object.keys(c.categories).join('/')}, not ${d.vat_category}`);
        else if (c.categories[category] && d.vatex !== undefined && d.vatex !== c.categories[category]) fail('OBT-ES-3-06', say`decision ${i}: ${code} with ${category} goes with ${c.categories[category]}, not ${d.vatex}`);
        // S1 with E is a margin scheme (Annex B): the twin holds one VATEX code per category, so it says E: null, and
        // the scheme member, with Part 3's 5.5-15 (scheme margin_scheme → VATEX-EU-D, F, I or J), holds the rest.
        else if (code === ES_MARGIN_SCHEME_CODE && category === 'E' && d.scheme !== 'margin_scheme') fail('OBT-ES-3-06', say`decision ${i}: ${code} with E is a margin scheme, so it carries scheme margin_scheme`);
      }
    }
    // 3-07: a mention holds the words the law fixes, capital letters aside: a customer who is liable (invoicing
    // regulation art. 6.1 m)), a margin scheme by its VATEX code (6.1 n) and o)). An exemption has no fixed words (6.1 j)).
    if (typeof de.mention === 'string') {
      const fixed = [
        ...(d.vat_category === 'AE' ? [annex.customer_liable_mention] : []),
        ...(typeof d.vatex === 'string' && has(marginWords, d.vatex) ? [marginWords[d.vatex]] : []),
      ];
      for (const words of fixed) if (!fold(de.mention).includes(fold(words))) fail('OBT-ES-3-07', say`decision ${i}: the mention holds "${words}"`);
    }
  }
  // Clause 4: the block of `withholding` (an individual seller's IRPF, RIRPF arts. 95, 100 and 101; a seller that pays
  // the corporate income tax, RIS art. 66).
  const w = claims.withholding;
  if (w) {
    const we = w.es ?? {};
    for (const k of Object.keys(we)) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/es/${pointerPart(k)}`)) fail('OBT-ES-4-01', say`withholding.es.${k} is not a member`);
    if (!inForm('/withholding/applies')) { /* 5.1-12: whether it applies is not known */ } else if (w.applies === true) {
      if (!inForm('/withholding/es/basis')) { /* 5.1-12 */ } else if (!has(annex.withholding_bases, we.basis)) fail('OBT-ES-4-02', 'a withholding that applies names its basis (RIRPF arts. 95, 100 and 101; RIS art. 66)');
      else if (inForm('/withholding/rate') && annex.withholding_bases[we.basis as string] !== w.rate) fail('OBT-ES-4-02', say`${we.basis} is ${annex.withholding_bases[we.basis as string]} %, not ${w.rate} %`);
      if (we.waiver && inForm('/withholding/es/waiver')) fail('OBT-ES-4-04', 'a withholding that applies has no exception');
      // 4-06: a seller whose Spanish NIF starts with a letter of a company that pays the corporate income tax (A, B:
      // Orden EHA/451/2008 art. 3; LIS art. 7.1 a)) names no head of the RIRPF (Annex C). No number, another country's,
      // another letter: no rule.
      const taxId = inForm('/seller/tax_id') ? claims.seller?.tax_id : undefined;
      const letters = annex.national?.corporate_tax_nif_letters;
      const rirpf = annex.national?.rirpf_withholding_bases;
      if (typeof taxId === 'string' && taxId.slice(0, 2) === 'ES' && Array.isArray(letters) && letters.includes(taxId.charAt(2))
        && inForm('/withholding/es/basis') && Array.isArray(rirpf) && rirpf.includes(we.basis)) {
        fail('OBT-ES-4-06', say`a seller whose NIF starts with ${taxId.charAt(2)} pays the corporate income tax, so ${we.basis} of the RIRPF is not its basis (Orden EHA/451/2008 art. 3; LIS art. 7.1 a))`);
      }
    } else if (we.waiver !== undefined && inForm('/withholding/es/waiver') && !has(annex.withholding_waivers, we.waiver)) fail('OBT-ES-4-04', say`${we.waiver} is not an exception of the annex (RIRPF art. 75.3, art. 95.6.3.º; LIRPF art. 99.2; RIS art. 61)`);
    if (inForm('/withholding/applies') && w.applies === false && we.basis && inForm('/withholding/es/basis')) fail('OBT-ES-4-02', 'no withholding, no basis');
  }
}
