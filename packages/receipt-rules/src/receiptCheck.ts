/**
 * THE OBT COMPLIANCE RECEIPT'S DATA RULES, IN ONE PLACE.
 *
 * Checks a receipt's claims (after disclosure processing) against OBT Part 3
 * (`spec/obt-part3-compliance-receipt.md`): the JSON Schema of Annex A.1, then the cross-member
 * rules of clause 5 that a schema cannot state, then the annex of the governing State (`governing_state`, OBT-RCP-4-02;
 * Part 7). A rule reads a member only in its form (OBT-RCP-5.1-12): what the schema refused, no rule reads. It checks the
 * DATA rules only; the signature, the certificate chain, the status list and the time stamp are clause 8 steps 1 to 6,
 * done by a full checker (Part 6).
 *
 * The spec's own checker (`spec/receipt-v0/check.mjs`) and its broken-copy cases (`check-negatives.mjs`) run THIS
 * module, so the rules exist once. An issuer refuses to sign claims that fail it. The schema and the annex in `data/` are
 * byte-equal copies of the spec's files; the code lists are a copy of the EN 16931 genericode files (the first issuer's
 * tests hold both).
 *
 * This file holds the shared rules only. Each country's rules are in that country's own file, `countries/<cc>.ts`, and
 * this file calls every country the same way (`countries/countryRules.ts`). It names a country in two places only, both
 * rules of Part 3 itself: the codes that France registered in the Union's VATEX list (5.5-09), and Greece's VAT prefix.
 *
 * Pure: no I/O, no clock. Every failure is one line `<rule id>: <text>`.
 */
import { receiptSchemaValidator } from './receiptSchemaValidator.js';
import { formGateOf, type InForm } from './formGate.js';
import { lawEntryRefProblem } from './lawEntryRef.js';
import { COUNTRIES, LAW_REF_FORM_OF_OTHER_ACTS } from './countries/index.js';
import type { RuleInput } from './countries/countryRules.js';
import {
  BUYER_ACKNOWLEDGED_CORRECTION, BUYER_ACKNOWLEDGEMENT_PENDING, EU_DIGITAL_REPORTING, EU_DIGITAL_REPORTING_FROM, NORTHERN_IRELAND, PAYMENT_DOCUMENT, RATED_CATEGORIES,
  UNION_MEMBER_STATES, ZERO_VAT,
  cents, correctionMayWaitForTheBuyer, has, isMoney, isUnionState, readTaxPoint, type Claims, type Decision, type ReceiptAnnex,
} from './receiptCommon.js';
import receiptSchema from './data/receipt-v0.schema.json' with { type: 'json' };
import codeListsJson from './data/en16931-code-lists.json' with { type: 'json' };
import { say } from './shownValue.js';
import { utcSecondsOf } from './utcTime.js';
import { isLineNumber, lineCoverageFailures } from './lineCoverage.js';
import { MAX_RECEIPT_CLAIM_VALUES, listedFailures, tooLargeToRead } from './claimSize.js';

export {
  BUYER_ACKNOWLEDGED_CORRECTION, BUYER_ACKNOWLEDGEMENT_PENDING, EU_DIGITAL_REPORTING, EU_DIGITAL_REPORTING_FROM, NORTHERN_IRELAND, PAYMENT_DOCUMENT, UNION_MEMBER_STATES,
  ZERO_VAT_CATEGORIES, correctionMayWaitForTheBuyer, isUnionState, type AnnexExemptionCode, type ReceiptAnnex,
} from './receiptCommon.js';

export interface ReceiptCheckResult {
  ok: boolean;
  failures: string[];
}

/**
 * The country annexes, by country. The governing State's annex (`governing_state`, OBT-RCP-4-02) applies its
 * document rules; a place-of-supply State's annex applies its place rules to the decisions placed in it, and the
 * payer's State's annex its withholding rules (4-04, 5.6-05).
 */
export const RECEIPT_ANNEXES: Readonly<Record<string, ReceiptAnnex>> =
  Object.fromEntries(Object.entries(COUNTRIES).map(([country, rules]) => [country, rules.annex]));

interface CodeLists { vatex: string[]; currency: string[]; country: string[] }
const CODE_LISTS: Readonly<Record<string, CodeLists>> = codeListsJson;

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

const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** The day of a consolidation (a CELEX number, a hyphen, the day as YYYYMMDD) as a date YYYY-MM-DD; undefined for any other value. */
const CONSOLIDATION_DAY = /-(\d{4})(\d{2})(\d{2})$/;
function consolidationDayOf(id: unknown): string | undefined {
  const day = typeof id === 'string' ? CONSOLIDATION_DAY.exec(id) : null;
  return day ? `${day[1]}-${day[2]}-${day[3]}` : undefined;
}
/** The special schemes of Title XII Chapter 6 (OSS union, non-union, import): the seller's identification State governs (Art. 219a(2)(b)). */
const SPECIAL_SCHEMES: ReadonlySet<string> = new Set(['oss_union', 'oss_non_union', 'ioss']);
/**
 * The cross-border exemption for small enterprises (Directive Art. 284(2)): by its own words a supply in a Member State
 * other than the one where the seller is established. Art. 219a(2) has no derogation for it (its point (b) names only
 * the special schemes of Title XII Chapter 6; this exemption is Chapter 1), so the invoicing rules of the State of
 * supply govern the document (Art. 219a(1); OBT-RCP-4-02).
 */
const SME_CROSS_BORDER_SCHEME = 'sme_cross_border';
/**
 * The place rules of Directive Title V Chapter 1, the place of supply of goods (Arts. 31 to 39; a transfer of immovable
 * property is placed by Art. 31): the decisions for which Northern Ireland is in the Union (Annex A.4).
 */
const GOODS_PLACE_RULES: ReadonlySet<string> = new Set(['goods', 'goods_chain_transport', 'goods_distance_sale_imported', 'goods_distance_sale_intra_eu',
  'goods_installed', 'goods_on_board', 'energy_via_network', 'immovable_property_transfer']);
/**
 * Annex A.4: whether a country is in the Union for one decision. A Member State always; Northern Ireland only for goods
 * (the Protocol on Ireland/Northern Ireland, Art. 8): for a service it is part of GB, outside the Union.
 */
const isUnionStateFor = (country: unknown, d: GoverningDecision): boolean =>
  typeof country === 'string' && (UNION_MEMBER_STATES.has(country) || (country === NORTHERN_IRELAND && GOODS_PLACE_RULES.has(d.place_of_supply?.rule as string)));
/**
 * The categories of the Canary Islands' IGIC (L) and of Ceuta and Melilla's IPSI (M): taxes of places that the
 * Directive leaves out of the Union's VAT territory (Art. 6(1)(b), 6(2)(c) and (d)), so a decision of either is placed
 * outside the Union whatever its country code.
 */
const OUTSIDE_VAT_TERRITORY_CATEGORIES: ReadonlySet<string> = new Set(['L', 'M']);
/** The prefix a State's VAT numbers carry (Directive Art. 215): its ISO code, except Greece's EL. */
const vatPrefixOf = (country: string): string => (country === 'GR' ? 'EL' : country);

/** What 4-02 reads of a decision. */
export interface GoverningDecision {
  vat_category?: string;
  treatment?: string;
  scheme?: string;
  liability?: { who?: string };
  place_of_supply?: { country?: string; rule?: string };
}
/**
 * OBT-RCP-4-02: the State whose invoicing rules govern a decision (Directive Art. 219a), and why; undefined for a
 * decision under a special scheme of Title XII Chapter 6, whose State is the State of identification (Art. 219a(2)(b)),
 * which the receipt states and the decision does not show. `sellerCountry` is where the seller is established, or has
 * the fixed establishment that makes the supply (OBT-RCP-5.4-01). `selfBilled`: the customer drew up the document
 * (OBT-RCP-5.3-23), so a customer that owes the VAT does not move the document to the seller's State: Art. 219a(2)(a)(i)
 * moves it "unless the customer issues the invoice (self-billing)". Nor does it for a seller established outside the
 * Union (Annex A.4; Northern Ireland for a service): Art. 219a(2)(a) names "the Member State in which the supplier has
 * established his business", which such a seller does not have. The Commission's explanatory notes on invoicing (2013):
 * "For suppliers not established in the EU making taxable supplies of goods or services in the EU, the exceptions do not
 * apply and the basic invoicing rule always applies, that being the Member State where the supply takes place."
 */
export function governingStateOfDecision(sellerCountry: string, d: GoverningDecision, selfBilled = false): { state: string; why: string } | undefined {
  if (SPECIAL_SCHEMES.has(d.scheme as string)) return undefined;
  const place = d.place_of_supply?.country;
  if (typeof place !== 'string') return undefined;
  if (place === sellerCountry) return { state: place, why: `it is placed in ${place}, where the seller is established (Art. 219a(1))` };
  if (!isUnionStateFor(place, d) || OUTSIDE_VAT_TERRITORY_CATEGORIES.has(d.vat_category as string)) {
    return { state: sellerCountry, why: 'it is placed outside the Union (Art. 219a(2)(a)(ii))' };
  }
  // Out of the scope of the VAT in another Member State (damages, late interest: Directive Art. 73 reads them as pay for
  // no supply): Art. 219a speaks of where a supply is made, so it names no State.
  if (d.treatment === 'out_of_scope') return undefined;
  if (d.liability?.who === 'customer') {
    if (selfBilled) return { state: place, why: `the customer owes ${place}'s VAT and issues the invoice itself (self-billing, Art. 219a(2)(a)(i), so Art. 219a(1))` };
    if (!isUnionStateFor(sellerCountry, d)) {
      return { state: place, why: `the customer owes ${place}'s VAT, and the seller is established outside the Union, so Art. 219a(2)(a) names no Member State of its own (Art. 219a(1))` };
    }
    return { state: sellerCountry, why: `the customer owes ${place}'s VAT (Art. 219a(2)(a)(i))` };
  }
  if (d.scheme === SME_CROSS_BORDER_SCHEME) return { state: place, why: `it is the cross-border small-business exemption in ${place} (Art. 284(2)), with no derogation in Art. 219a(2) (Art. 219a(1))` };
  return { state: place, why: `it is placed in ${place}, and no customer owes the VAT there (Art. 219a(1))` };
}
/** OBT-RCP-4-02: the States whose invoicing rules the decisions name, each once, in their order. One document has one. */
export function governingStatesOf(sellerCountry: string, decisions: readonly GoverningDecision[], selfBilled = false): string[] {
  const states: string[] = [];
  for (const d of decisions) {
    const g = governingStateOfDecision(sellerCountry, d, selfBilled)?.state;
    if (g !== undefined && !states.includes(g)) states.push(g);
  }
  return states;
}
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
/** The names Annex A.1 defines at the top level of a receipt's claims (5.1-10): every other member is `obt`'s. */
const RECEIPT_TOP_NAMES: ReadonlySet<string> = new Set(Object.keys(receiptSchema.properties).filter((name) => name !== 'obt'));

function taxPointOf(doc: NonNullable<Claims['document']>, inForm: InForm): string | undefined {
  return readTaxPoint(doc, inForm).day;
}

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
    for (const c of [val(claims.governing_state, '/governing_state'), val(claims.seller?.country, '/seller/country'), val(claims.buyer?.country, '/buyer/country'),
      val(claims.buyer?.establishment_country, '/buyer/establishment_country'), val(doc.deliver_to_country, '/document/deliver_to_country')]) {
      if (c && !country.has(c)) fail('OBT-RCP-5.1-06', say`country ${c}`);
    }
  }
  // 5.2-04: nbf equals iat.
  if (ok('/nbf', '/iat') && typeof claims.nbf === 'number' && typeof claims.iat === 'number' && claims.nbf !== claims.iat) fail('OBT-RCP-5.2-04', 'nbf must equal iat');
  // 5.2-05 with the country annex's keeping period (Portugal: 10 calendar years, CIVA Art. 52.º n.º 1):
  // exp = 1 January of the year after the period, 00:00 UTC. The period counts from the document's year, or
  // from the year the State's own rule gives (`keepingYear`).
  const sellerCountry = val(claims.seller?.country, '/seller/country');
  // 4-02: the State whose invoicing rules govern the document, as the receipt states it. Its annex rules the document.
  const governing = val(claims.governing_state, '/governing_state');
  // 5.3-23: the customer drew up the document (Directive Art. 224). Rules that read it wait for it in its form.
  const selfBilled = ok('/document/self_billed') && doc.self_billed === true;
  const governingRules = has(COUNTRIES, governing) ? COUNTRIES[governing as string] : undefined;
  const annex = governingRules?.annex;
  if (typeof doc.issue_date === 'string' && annex && ok('/document/issue_date', '/exp') && typeof claims.exp === 'number') {
    const y = governingRules?.keepingYear ? governingRules.keepingYear(doc, inForm) : Number(doc.issue_date.slice(0, 4));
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
  // 5.3-25: a payment document is a document of the governing State's own invoicing rules, not of the Directive's (its
  // invoicing rules, Arts. 217 to 240, know only invoices; a document that bills a supply is an invoice whatever its
  // name): the State's annex maps a kind to it, or the receipt is refused. A State with no annex maps none.
  if (ok('/document/type', '/governing_state') && doc.type === PAYMENT_DOCUMENT
    && !Object.values(annex?.document_kinds ?? {}).some((types) => types.includes(PAYMENT_DOCUMENT))) {
    fail('OBT-RCP-5.3-25', say`${governing}'s invoicing rules have no payment document: ${annex ? 'its annex maps no kind' : 'no annex maps a kind'} to ${PAYMENT_DOCUMENT}`);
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
  // A payment document with no cash accounting holds no decisions (5.3-24): the VAT was decided on the documents it
  // pays, so its lines and amounts are not the decisions' (5.5-02 to 5.5-04 read the decisions only when there are some).
  const decided = claims.decisions !== undefined;
  // 5.5-02: each line is covered by exactly one decision.
  const lineEntries = everyDecision ? decisions.filter((d) => d.lines !== undefined) : [];
  const allEntries = lineEntries.filter((d) => d.lines === 'all');
  if (allEntries.length > 1 || (allEntries.length === 1 && lineEntries.length > 1)) fail('OBT-RCP-5.5-02', '"all" must be the only line entry');
  // The walk runs only when the count and every decision are in their form (5.1-12). Its work is in the number of
  // ranges, never of lines (lineCoverage.ts).
  if (decided && everyDecision && allEntries.length === 0 && ok('/document/line_count') && isLineNumber(doc.line_count)) {
    for (const text of lineCoverageFailures(lineEntries.map((d) => d.lines as unknown[]), doc.line_count)) fail('OBT-RCP-5.5-02', text);
  }
  // 5.5-03 and 5.5-04: the decisions' net and VAT add up to the document's (allowances counted negative).
  if (decided && everyDecision && decisions.every((d) => isMoney(d.net) && isMoney(d.vat))) {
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
  const block = (governing ?? '').toLowerCase();
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    if (NEEDS_REASON.has(d.vat_category as string) && ok('/governing_state') && d.vatex === undefined && blockOf(d, block)?.mention === undefined) {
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
  // 4-02: the governing State is the one Directive Art. 219a names, and every decision names the same one. A decision
  // under a special scheme names none: its State is the State of identification, a Member State (Art. 219a(2)(b)),
  // which only the receipt states. The verdict reads every decision, so it waits for all of them in their form (5.1-12).
  if (ok('/seller/country', '/document/self_billed') && typeof sellerCountry === 'string' && everyDecision) {
    const named = new Map<string, { i: number; why: string }>();
    for (const [i, d] of decisions.entries()) {
      if (!whole(i)) continue;
      const g = governingStateOfDecision(sellerCountry, d, selfBilled);
      if (g !== undefined && !named.has(g.state)) named.set(g.state, { i, why: g.why });
    }
    if (named.size > 1) {
      const [[a, x], [b, y]] = [...named];
      fail('OBT-RCP-4-02', say`decision ${x.i} is under ${a}'s invoicing rules (${x.why}) and decision ${y.i} under ${b}'s (${y.why}): one document has the invoicing rules of one State`);
    } else if (named.size === 1 && typeof governing === 'string') {
      const [[g, x]] = [...named];
      if (g !== governing) fail('OBT-RCP-4-02', say`governing_state is ${governing}, but ${g}'s invoicing rules govern the document: decision ${x.i}, because ${x.why}`);
    }
    if (typeof governing === 'string' && !isUnionState(governing)) {
      for (const [i, d] of decisions.entries()) {
        if (whole(i) && SPECIAL_SCHEMES.has(d.scheme as string)) {
          fail('OBT-RCP-4-02', say`decision ${i}: under ${d.scheme} the State of identification governs the document (Art. 219a(2)(b)), a Member State, not ${governing}`);
          break;
        }
      }
    }
  }
  // 5.5-18: a decision that charges the VAT of a State other than the governing one (an OSS supply) names that State's
  // own article too, when that State has an annex: the rate is that State's, so its article is the rate's basis.
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    const place = d.place_of_supply?.country;
    const placeAnnex = ok('/governing_state') && place !== governing && has(COUNTRIES, place) ? COUNTRIES[place as string].annex : undefined;
    if (placeAnnex && !ZERO_VAT.has(d.vat_category as string) && !(d.law ?? []).some((l) => has(placeAnnex.national_acts, l.act))) {
      fail('OBT-RCP-5.5-18', say`decision ${i}: the VAT is ${placeAnnex.country}'s, so it names an article of ${placeAnnex.country} law (a national act code of its annex)`);
    }
  }
  // 5.5-37: a law entry's optional legal reference is the same provision in its other spelling, and names its edition
  // (OBT Part 10, OBT-REF-7-02 to 7-06). It reads no text, so every checker runs it; whether the place exists in that
  // edition (7-07) needs the law on disk, which this package does not carry. A national entry is read with its own
  // annex's form (`lawRefForm`, by the country of its act code).
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    for (const [j, l] of (d.law ?? []).entries()) {
      if (typeof l.ref !== 'string') continue;
      const country = typeof l.act === 'string' ? /^([A-Z]{2})-/.exec(l.act)?.[1] : undefined;
      const form = country !== undefined && has(COUNTRIES, country) ? COUNTRIES[country].lawRefForm : LAW_REF_FORM_OF_OTHER_ACTS;
      const problem = lawEntryRefProblem(l, l.ref, form);
      if (problem !== null) fail('OBT-RCP-5.5-37', say`decision ${i}, law ${j}: ${problem}`);
    }
  }
  // 5.5-38: the facilitation service rule is Directive Art. 46a, which applies from 1 July 2028. The day it is held to
  // is the receipt's own tax point (chargeable_date, else supply_date, else the end of supply_period), never a clock:
  // the same receipt gets the same answer on any day.
  // The first of the three that is there decides. One that is there out of its form leaves the tax point unknown, and
  // a rule that needs the tax point is silent then.
  const taxPoint = taxPointOf(doc, inForm);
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
    if (owes && !says) fail('OBT-RCP-5.5-28', say`decision ${i}: Directive Art. ${RECAPITULATIVE_STATEMENT_ARTICLE} or ${OWN_GOODS_TRANSFER_EXEMPTION_ARTICLE} rests on the recapitulative statement (Art. 138(1a)), so conditions holds ${RECAPITULATIVE_STATEMENT_PENDING}`);
    if (!owes && says) fail('OBT-RCP-5.5-28', say`decision ${i}: ${RECAPITULATIVE_STATEMENT_PENDING} is only for a decision that cites Directive Art. ${RECAPITULATIVE_STATEMENT_ARTICLE} or ${OWN_GOODS_TRANSFER_EXEMPTION_ARTICLE}`);
  }
  // 5.5-28: buyer_acknowledgement_pending waits for proof that the buyer knew of a correction or was paid back its tax
  // (Directive Art. 90(1) leaves those conditions to each State; a country annex says when it asks for the proof). Only
  // a credit note's decision with VAT, the supplier liable, may carry it, and only when no check says the proof was in
  // hand at issue (5.7-19). A self-billed note waits for nothing: the buyer drew it up (5.3-23).
  const checkList = Array.isArray(claims.checks) ? claims.checks : [];
  const acknowledgedAtIssue = checkList.some((c, i) => inForm(`/checks/${i}`) && c.what === BUYER_ACKNOWLEDGED_CORRECTION);
  for (const [i, d] of decisions.entries()) {
    if (!whole(i) || !(Array.isArray(d.conditions) && d.conditions.includes(BUYER_ACKNOWLEDGEMENT_PENDING))) continue;
    if (!ok('/document/type', '/document/self_billed')) continue;
    if (selfBilled) fail('OBT-RCP-5.5-28', say`decision ${i}: ${BUYER_ACKNOWLEDGEMENT_PENDING} is not for a self-billed document: the buyer drew it up, so it knows of it`);
    else if (!correctionMayWaitForTheBuyer(doc.type, d)) fail('OBT-RCP-5.5-28', say`decision ${i}: ${BUYER_ACKNOWLEDGEMENT_PENDING} is only for a credit note (381) whose decision has VAT that the supplier owes; this is a ${String(doc.type)} with VAT ${String(d.vat)} owed by ${String(d.liability?.who)}`);
    else if (acknowledgedAtIssue) fail('OBT-RCP-5.5-28', say`decision ${i}: checks holds ${BUYER_ACKNOWLEDGED_CORRECTION}, so the proof was in hand at issue and nothing waits for it`);
  }
  // 5.4-07: the buyer is the seller itself, in another Member State: a transfer of its own goods (Directive Art. 17(1),
  // and the transfer Art. 17a(4) or (7) deems). Every decision cites Art. 17(1); an exempt one is K under Art. 138(2)(c),
  // never 138(1); and a decision citing 17(1) or 138(2)(c) is one only on such a receipt.
  const citesDirective = (d: Decision, article: string): boolean => (d.law ?? []).some((l) => l.act === VAT_DIRECTIVE_ELI && l.article === article);
  const isSeller = ok('/buyer/is_seller') && claims.buyer?.is_seller === true;
  if (isSeller && ok('/buyer/country', '/seller/country') && claims.buyer?.country === claims.seller?.country) {
    fail('OBT-RCP-5.4-07', say`a transfer of own goods goes to another Member State, and buyer.country is seller.country (${claims.seller?.country})`);
  }
  if (isSeller && ok('/buyer/is_business') && claims.buyer?.is_business !== true) fail('OBT-RCP-5.4-07', 'the buyer is the seller itself, a taxable person, so buyer.is_business is true');
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    const transfer = citesDirective(d, OWN_GOODS_TRANSFER_ARTICLE);
    const exemptTransfer = citesDirective(d, OWN_GOODS_TRANSFER_EXEMPTION_ARTICLE);
    if (isSeller && !transfer) fail('OBT-RCP-5.4-07', say`decision ${i}: the buyer is the seller, so law cites Directive Art. ${OWN_GOODS_TRANSFER_ARTICLE} (a transfer of own goods)`);
    if (isSeller && d.vat_category === 'K' && !exemptTransfer) fail('OBT-RCP-5.4-07', say`decision ${i}: an exempt transfer of own goods is K under Directive Art. ${OWN_GOODS_TRANSFER_EXEMPTION_ARTICLE}, cited in law`);
    if (isSeller && citesDirective(d, RECAPITULATIVE_STATEMENT_ARTICLE)) fail('OBT-RCP-5.4-07', say`decision ${i}: a transfer of own goods is exempt under Directive Art. ${OWN_GOODS_TRANSFER_EXEMPTION_ARTICLE}, not ${RECAPITULATIVE_STATEMENT_ARTICLE}`);
    if (!isSeller && ok('/buyer/is_seller') && (transfer || exemptTransfer)) {
      fail('OBT-RCP-5.4-07', say`decision ${i}: Directive Art. ${transfer ? OWN_GOODS_TRANSFER_ARTICLE : OWN_GOODS_TRANSFER_EXEMPTION_ARTICLE} is a transfer of own goods, so buyer.is_seller is true`);
    }
  }
  // 5.5-40, 5.5-41: a new means of transport sent to another Member State (Art. 138(1) or (2)(a)) states its
  // characteristics (Art. 226(12)); under 138(2)(a) it must. They make it new on the day of the supply (Art. 2(2)(b)).
  const supplyDay = ((): string | undefined => {
    if (!inForm('/document/supply_date')) return undefined;
    if (typeof doc.supply_date === 'string') return doc.supply_date;
    return inForm('/document/issue_date') && typeof doc.issue_date === 'string' ? doc.issue_date : undefined;
  })();
  for (const [i, d] of decisions.entries()) {
    if (!whole(i)) continue;
    const m = d.means_of_transport;
    const underArt138_2a = citesDirective(d, NEW_MEANS_OF_TRANSPORT_EXEMPTION_ARTICLE);
    if (underArt138_2a && m === undefined) fail('OBT-RCP-5.5-40', say`decision ${i}: Directive Art. ${NEW_MEANS_OF_TRANSPORT_EXEMPTION_ARTICLE} is a new means of transport, so means_of_transport states it (Art. 226(12))`);
    if (m !== undefined && !underArt138_2a && !citesDirective(d, RECAPITULATIVE_STATEMENT_ARTICLE)) {
      fail('OBT-RCP-5.5-40', say`decision ${i}: means_of_transport is for a supply under Directive Art. ${RECAPITULATIVE_STATEMENT_ARTICLE} or ${NEW_MEANS_OF_TRANSPORT_EXEMPTION_ARTICLE}`);
    }
    if (m === undefined || supplyDay === undefined) continue;
    const reading = newMeansOfTransportReading(m, supplyDay);
    if (reading !== null && !reading.isNew) {
      fail('OBT-RCP-5.5-41', say`decision ${i}: the ${m.kind} is not new on ${supplyDay} (Directive Art. 2(2)(b)): its ${reading.months} months from first entry into service ended ${reading.periodEnds ?? ''}, and its use ${String(reading.use)} ${reading.unit} is over ${String(reading.limit)}`);
    }
  }
  // 5.7-05: in v0 every check was made by the issuer.
  // (iss_reg_id is absent when x5c carries a qualified certificate, EAA-5.2.4.1-11; the full checker then compares
  // with the certificate's organizationIdentifier.)
  if (claims.iss_reg_id && ok('/iss_reg_id')) for (const [i, c] of (Array.isArray(claims.checks) ? claims.checks : []).entries()) if (inForm(`/checks/${i}`) && c.by !== claims.iss_reg_id) fail('OBT-RCP-5.7-05', say`check ${c.what} by ${c.by}, not the issuer`);

  // 5.7-19: the proof that a buyer knew of a correction, or was paid back its tax, is only on a credit note's receipt,
  // and never on a self-billed one: the buyer drew it up (5.3-23).
  if (ok('/document/type', '/document/self_billed') && (doc.type !== '381' || selfBilled)) for (const [i, c] of checkList.entries()) {
    if (inForm(`/checks/${i}`) && c.what === BUYER_ACKNOWLEDGED_CORRECTION) {
      fail('OBT-RCP-5.7-19', selfBilled
        ? say`check ${i}: ${BUYER_ACKNOWLEDGED_CORRECTION} is not on a self-billed document's receipt: the buyer drew it up`
        : say`check ${i}: ${BUYER_ACKNOWLEDGED_CORRECTION} is only on a credit note's receipt (381), not on a ${String(doc.type)}`);
    }
  }
  // 5.7-20, 5.7-21: a self-billed document rests on the prior agreement between the two parties, which sets how the
  // seller accepts each invoice (Directive Art. 224): its receipt carries the agreement's check, once, and may carry the
  // seller's acceptance held at issue. No other receipt carries either.
  if (ok('/document/self_billed') && inForm('/checks')) {
    const agreements = checkList.filter((c) => c.what === SELF_BILLING_AGREEMENT).length;
    if (selfBilled && agreements !== 1) fail('OBT-RCP-5.7-20', say`a self-billed document rests on the prior agreement (Directive Art. 224), so checks holds ${SELF_BILLING_AGREEMENT} once, not ${agreements} times`);
    for (const [i, c] of checkList.entries()) {
      if (!selfBilled && c.what === SELF_BILLING_AGREEMENT) fail('OBT-RCP-5.7-20', say`check ${i}: ${SELF_BILLING_AGREEMENT} is only on a self-billed document's receipt`);
      if (!selfBilled && c.what === SELLER_ACCEPTED_INVOICE) fail('OBT-RCP-5.7-21', say`check ${i}: ${SELLER_ACCEPTED_INVOICE} is only on a self-billed document's receipt`);
    }
    if (checkList.filter((c) => c.what === SELLER_ACCEPTED_INVOICE).length > 1) fail('OBT-RCP-5.7-21', say`checks holds ${SELLER_ACCEPTED_INVOICE} more than once`);
  }
  // Part 7: the countries' own rules, each at its moment (countries/countryRules.ts).
  const input: RuleInput = { claims, governing, decisions, inForm, fail };
  for (const rules of Object.values(COUNTRIES)) rules.beforeTheAnnexes?.(input);
  governingRules?.whenItGoverns(input);
  // 5.6-05: the withholding follows the payer's State, never the governing one: its block is that State's, and that
  // State's annex rules it (4-04), and says which payers its law reaches (Portugal: OBT-PT-4-05). A withholding with no
  // block of an annex is ruled by the payer's State: the establishment that receives the supply, else the seat. A block
  // of a country with no annex is data (5.10-02).
  const w = claims.withholding;
  if (w && typeof w === 'object') {
    const seat = val(claims.buyer?.country, '/buyer/country');
    const establishment = val(claims.buyer?.establishment_country, '/buyer/establishment_country');
    const blocks = Object.keys(COUNTRIES).filter((c) => (w as Record<string, unknown>)[c.toLowerCase()] !== undefined);
    const payerState = establishment ?? seat;
    // A block out of its form rules nothing (5.1-12), and it still says that a State's block is there.
    const ruledBy = blocks.length > 0 ? blocks.filter((c) => inForm(`/withholding/${c.toLowerCase()}`))
      : typeof payerState === 'string' && has(COUNTRIES, payerState) ? [payerState] : [];
    for (const c of ruledBy) COUNTRIES[c].onWithholding(input);
  }
  // 5.4-08: a tax representative is named only for a seller that is not established in the governing State, and only
  // where that State's document names it (its annex's `on_document`). Its number is of that State (Art. 226(15) with
  // Art. 214; the prefix of Art. 215).
  const representative = claims.seller?.tax_representative;
  if (representative !== undefined && inForm('/seller/tax_representative')) {
    if (ok('/seller/country', '/governing_state') && typeof governing === 'string' && sellerCountry === governing) {
      fail('OBT-RCP-5.4-08', say`a seller established in ${governing} names no tax representative there`);
    } else if (annex && !annex.tax_representative.on_document) {
      fail('OBT-RCP-5.4-08', say`a document that ${annex.country} governs does not name the tax representative, so its receipt names none (${annex.tax_representative.source})`);
    }
    const number = val(representative.tax_id, '/seller/tax_representative/tax_id');
    if (typeof number === 'string' && typeof governing === 'string' && number.slice(0, 2) !== vatPrefixOf(governing)) {
      fail('OBT-RCP-5.4-08', say`the tax representative's number is one of ${governing}, prefix ${vatPrefixOf(governing)}, not ${number.slice(0, 2)}`);
    }
  }
  // 5.4-09: the governing State's annex makes a representative a duty for a seller established outside the Union (and
  // not in a country it leaves out) that owes the State's VAT itself: a decision placed there of category S (the
  // State's VAT is charged), whose supplier is liable, under none of the special schemes (a seller under one declares
  // through it; Spain's tax office reads the three schemes as an exception (Manual práctico IVA 2026, chapter 10, point
  // 5), and the law frees them in words for the refund only (LIVA arts. 163 vicies, 163 tervicies.Dos, 163 octovicies.Dos).
  const duty = annex?.tax_representative;
  if (annex && duty && duty.required_for === 'non_union_sellers' && duty.on_document && representative === undefined
    && ok('/seller/country', '/seller/tax_representative') && typeof sellerCountry === 'string' && !isUnionState(sellerCountry) && !duty.except.includes(sellerCountry)) {
    const i = decisions.findIndex((d, j) => whole(j) && d.place_of_supply?.country === annex.country && d.vat_category === 'S'
      && d.liability?.who === 'supplier' && !SPECIAL_SCHEMES.has(d.scheme as string));
    if (i >= 0) fail('OBT-RCP-5.4-09', say`decision ${i}: a seller established in ${sellerCountry}, outside the Union, owes ${annex.country}'s VAT, and ${annex.country}'s law makes it appoint a tax representative that the document names (${duty.source}): seller.tax_representative`);
  }
  // 4-04: a State's place rules and the form of its articles hold on every receipt, whatever State governs it (an OSS
  // supply into the Azores still names its region, and cites Portuguese law in Portugal's form). Its other rules need it
  // to govern.
  for (const rules of Object.values(COUNTRIES)) rules.onEveryReceipt(input);
  basisRules(claims, decisions, inForm, fail);
}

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
/**
 * OBT-RCP-5.3-23, 5.7-20, 5.7-21: Directive 2006/112/EC Art. 224: "Invoices may be drawn up by the customer in respect
 * of the supply to him, by a taxable person, of goods or services, where there is a prior agreement between the two
 * parties and provided that a procedure exists for the acceptance of each invoice by the taxable person supplying the
 * goods or services." The check that the issuer holds that agreement, for every self-billed document: `valid`.
 */
export const SELF_BILLING_AGREEMENT = 'self_billing_agreement';
/** The check that the issuer held, at issue, the seller's acceptance of the self-billed document (5.7-21): `accepted`. */
export const SELLER_ACCEPTED_INVOICE = 'seller_accepted_invoice';
/** Whether a decision's `law` cites Directive Art. 138(1), so its exemption rests on the recapitulative statement (5.5-28). The issuer and the check read this one function. */
export function owesRecapitulativeStatement(law: ReadonlyArray<{ act: string; article: string }>): boolean {
  return law.some((l) => l.act === VAT_DIRECTIVE_ELI && (l.article === RECAPITULATIVE_STATEMENT_ARTICLE || l.article === OWN_GOODS_TRANSFER_EXEMPTION_ARTICLE));
}
/**
 * OBT-RCP-5.4-07: Directive Art. 17(1), "The transfer by a taxable person of goods forming part of his business assets
 * to another Member State shall be treated as a supply of goods for consideration", and Art. 138(2)(c), its exemption:
 * "the supply of goods, consisting in a transfer to another Member State, which would have been entitled to exemption
 * under paragraph 1 and points (a) and (b) if it had been made on behalf of another taxable person". Art. 138(1a) takes
 * that entitlement away when the recapitulative statement is not filed, and Art. 262(1)(a) lists the transfer in it: so
 * 5.5-28 reads 138(2)(c) as it reads 138(1).
 */
const OWN_GOODS_TRANSFER_ARTICLE = '17(1)';
const OWN_GOODS_TRANSFER_EXEMPTION_ARTICLE = '138(2)(c)';
/** OBT-RCP-5.5-40: Directive Art. 138(2)(a), the exemption of "the supply of new means of transport" to a buyer with no VAT number. */
const NEW_MEANS_OF_TRANSPORT_EXEMPTION_ARTICLE = '138(2)(a)';
/**
 * OBT-RCP-5.5-41: Directive Art. 2(2)(b). Means of transport "shall be regarded as 'new'": "(i) of motorised land
 * vehicles, where the supply takes place within six months of the date of first entry into service or where the
 * vehicle has travelled for no more than 6 000 kilometres; (ii) of vessels, where the supply takes place within three
 * months of the date of first entry into service or where the vessel has sailed for no more than 100 hours; (iii) of
 * aircraft, where the supply takes place within three months of the date of first entry into service or where the
 * aircraft has flown for no more than 40 hours."
 */
const NEW_MEANS_OF_TRANSPORT_LIMITS: Readonly<Record<string, { months: number; limit: number; unit: 'km' | 'hours' }>> = Object.freeze({
  land_vehicle: { months: 6, limit: 6000, unit: 'km' },
  vessel: { months: 3, limit: 100, unit: 'hours' },
  aircraft: { months: 3, limit: 40, unit: 'hours' },
});
/**
 * Whether a stated means of transport is new on `day` (Art. 2(2)(b)): within the months from its first entry into
 * service, or within its use. The period ends on the day of the same number in the month `months` later, or on the
 * last day of that month when it has no such day (31 August + 6 months: 28 or 29 February). With no first entry into
 * service it has not entered service, so the supply is within the period. Null for a kind or a use not in its form.
 */
function newMeansOfTransportReading(
  m: { kind?: string; first_entry_into_service?: string; km?: number; hours?: number }, day: string,
): { isNew: boolean; months: number; periodEnds: string | null; use: number; limit: number; unit: 'km' | 'hours' } | null {
  const limits = has(NEW_MEANS_OF_TRANSPORT_LIMITS, m.kind) ? NEW_MEANS_OF_TRANSPORT_LIMITS[m.kind as string] : undefined;
  const use = m.kind === 'land_vehicle' ? m.km : m.hours;
  if (limits === undefined || typeof use !== 'number') return null;
  let periodEnds: string | null = null;
  if (typeof m.first_entry_into_service === 'string') {
    const [y, mo, d] = m.first_entry_into_service.split('-').map(Number) as [number, number, number];
    const monthIndex = mo - 1 + limits.months;
    const year = y + Math.floor(monthIndex / 12);
    const month = (monthIndex % 12) + 1;
    const dd = Math.min(d, new Date(Date.UTC(year, month, 0)).getUTCDate());
    periodEnds = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  }
  const withinPeriod = periodEnds === null || day <= periodEnds;
  return { isNew: withinPeriod || use <= limits.limit, months: limits.months, periodEnds, use, limit: limits.limit, unit: limits.unit };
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
