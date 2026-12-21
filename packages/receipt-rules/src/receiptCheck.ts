/**
 * THE OBT COMPLIANCE RECEIPT'S DATA RULES, IN ONE PLACE.
 *
 * Checks a receipt's claims (after disclosure processing) against OBT Part 3
 * (`spec/obt-part3-compliance-receipt.md`): the JSON Schema of Annex A.1, then the cross-member
 * rules of clause 5 that a schema cannot state, then the annex of the governing State (`governing_state`, OBT-RCP-4-02; Part 7; v0: Portugal,
 * obt-part7-pt-annex.md, Spain, obt-part7-es-annex.md, Germany, obt-part7-de-annex.md, and France, obt-part7-fr-annex.md). A rule reads a member only in its form (OBT-RCP-5.1-12): what the schema refused, no rule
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
import { DE_LAW_REF_FORM } from './lawEntryRefDe.js';
import { FR_LAW_REF_FORM } from './lawEntryRefFr.js';
import receiptSchema from './data/receipt-v0.schema.json' with { type: 'json' };
import ptAnnexJson from './data/pt-annex-v0.json' with { type: 'json' };
import esAnnexJson from './data/es-annex-v0.json' with { type: 'json' };
import deAnnexJson from './data/de-annex-v0.json' with { type: 'json' };
import frAnnexJson from './data/fr-annex-v0.json' with { type: 'json' };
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

/** A country annex (Part 7), machine-readable. v0 has Portugal's, Spain's, Germany's and France's. */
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
  /**
   * The words a document carries for each margin scheme (Part 7 clause 5; Directive Art. 226 points (13) and (14)), by
   * the scheme's VATEX code: VATEX-EU-D, -F, -I and -J (Part 3 OBT-RCP-5.5-15).
   */
  margin_scheme_mentions: Record<string, string>;
  /** The article of `list_item_act` that sets the general rate, in the form of `national_article_pattern` (Part 7 clause 5; OBT-RCP-5.5-18). */
  general_rate_article: string;
  /**
   * The State's tax representative (Part 7 clause 5; Directive Arts. 204 and 226(15); OBT-RCP-5.4-08, 5.4-09): whether a
   * seller established outside the Union shall appoint one (`non_union_sellers`) or none ever must (`none`), the
   * countries whose sellers that duty leaves out, and whether the State's document names the representative.
   */
  tax_representative: { required_for: string; except: string[]; on_document: boolean; source: string };
  /** The members only this State has (Part 7 OBT-ANX-4-03): data to a checker that does not know the State. */
  national?: Record<string, unknown>;
}

/**
 * The country annexes, by country. The governing State's annex (`governing_state`, OBT-RCP-4-02) applies its
 * document rules; a place-of-supply State's annex applies its place rules to the decisions placed in it, and the
 * payer's State's annex its withholding rules (4-04, 5.6-05).
 */
export const RECEIPT_ANNEXES: Readonly<Record<string, ReceiptAnnex>> = { PT: ptAnnexJson, ES: esAnnexJson, DE: deAnnexJson, FR: frAnnexJson };

/**
 * Each annex's written form for the place of a `law` entry's `ref` (OBT-RCP-5.5-37; Part 10 OBT-REF-7-03, 7-04), by the
 * country of the entry's act code (Spain's: OBT-ES-3-10; Germany's: OBT-DE-3-10; France's: OBT-FR-3-10). An entry of any other act (an EU act, a code of no annex) is
 * read with Portugal's, as before.
 */
const LAW_REF_FORMS: Readonly<Record<string, NationalLawRefForm>> = { PT: PT_LAW_REF_FORM, ES: ES_LAW_REF_FORM, DE: DE_LAW_REF_FORM, FR: FR_LAW_REF_FORM };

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
  /** The buyer's: the buyer is the seller itself, in another Member State (a transfer of own goods, OBT-RCP-5.4-07). */
  is_seller?: boolean;
  /** The seller's: the tax representative the document names in the governing State (OBT-RCP-5.4-08); its number is selectively disclosable. */
  tax_representative?: { tax_id?: string };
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
  place_of_supply?: { country?: string; region?: string; rule?: string; below_union_threshold?: boolean; location_evidence?: unknown };
  law?: Array<{ act: string; article: string; reading?: string; consolidation?: string; ref?: string }>;
  conditions?: string[];
  /** A new means of transport's characteristics (OBT-RCP-5.5-40): its kind, first entry into service, and use. */
  means_of_transport?: { kind?: string; first_entry_into_service?: string; km?: number; hours?: number };
  pt?: Record<string, unknown> & { saft_exemption_code?: string; mention?: string };
  es?: Record<string, unknown> & { aeat_code?: string; mention?: string };
  de?: Record<string, unknown> & { mention?: string };
  fr?: Record<string, unknown> & { mention?: string };
}
interface Claims {
  iat?: number;
  nbf?: number;
  exp?: number;
  iss_reg_id?: string;
  /** The State whose invoicing rules govern the document (OBT-RCP-4-02, 5.2-12; Directive Art. 219a). */
  governing_state?: string;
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
    self_billed?: boolean;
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
  withholding?: { applies?: boolean; rate?: string; pt?: Record<string, unknown> & { basis?: string; waiver?: string }; es?: Record<string, unknown> & { basis?: string; waiver?: string }; de?: Record<string, unknown>; fr?: Record<string, unknown> };
  pt?: Record<string, unknown> & { kind?: string };
  es?: Record<string, unknown> & { kind?: string; rectification?: string };
  de?: Record<string, unknown> & { kind?: string };
  fr?: Record<string, unknown>;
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
 * supply govern the document (Art. 219a(1); OBT-RCP-4-02).
 */
const SME_CROSS_BORDER_SCHEME = 'sme_cross_border';
/** Part 3 Annex A.4: the Member States, by their ISO 3166-1 alpha-2 codes (Greece is GR; its VAT numbers carry EL). */
export const UNION_MEMBER_STATES: ReadonlySet<string> = new Set([
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT',
  'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK',
]);
/**
 * Part 3 Annex A.4: Northern Ireland, which the Union's VAT law treats as a Member State for goods (the Protocol on
 * Ireland/Northern Ireland, Art. 8; Directive Art. 215: "The prefix ‘XI’ shall be used for Northern Ireland"). EN
 * 16931's country list has the code. For a service, Northern Ireland is part of GB, outside the Union.
 */
export const NORTHERN_IRELAND = 'XI';
/** Annex A.4: a Member State, or Northern Ireland (which a receipt names only for goods). */
export const isUnionState = (country: unknown): boolean => typeof country === 'string' && (UNION_MEMBER_STATES.has(country) || country === NORTHERN_IRELAND);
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
const has = (o: object, k: unknown): boolean => typeof k === 'string' && Object.hasOwn(o, k);
/** The names Annex A.1 defines at the top level of a receipt's claims (5.1-10): every other member is `obt`'s. */
const RECEIPT_TOP_NAMES: ReadonlySet<string> = new Set(Object.keys(receiptSchema.properties).filter((name) => name !== 'obt'));

/**
 * The receipt's own tax point: `chargeable_date`, else `supply_date`, else the end of `supply_period`. The first of the
 * three that is there decides. One that is there out of its form leaves the tax point unread, and a rule that needs it
 * is silent (5.5-38, 5.5-39; Annex FR's 3-09 and 3-11).
 */
function readTaxPoint(doc: NonNullable<Claims['document']>, inForm: InForm): { waits: boolean; day?: string } {
  for (const [day, at] of [[doc.chargeable_date, '/document/chargeable_date'], [doc.supply_date, '/document/supply_date'], [doc.supply_period?.end, '/document/supply_period/end']] as const) {
    // 5.1-12: the member that gives the day is out of its form, so a rule that reads the day waits.
    if (!inForm(at)) return { waits: true };
    if (typeof day === 'string') return { waits: false, day };
  }
  return { waits: false };
}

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
  // exp = 1 January of the year after the period, 00:00 UTC. The period counts from the document's year; Spain's from
  // the later of that and its tax point's year (OBT-ES-1-02).
  const sellerCountry = val(claims.seller?.country, '/seller/country');
  // 4-02: the State whose invoicing rules govern the document, as the receipt states it. Its annex rules the document.
  const governing = val(claims.governing_state, '/governing_state');
  // 5.3-23: the customer drew up the document (Directive Art. 224). Rules that read it wait for it in its form.
  const selfBilled = ok('/document/self_billed') && doc.self_billed === true;
  const annex = has(RECEIPT_ANNEXES, governing) ? RECEIPT_ANNEXES[governing as string] : undefined;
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
    const placeAnnex = ok('/governing_state') && place !== governing && has(RECEIPT_ANNEXES, place) ? RECEIPT_ANNEXES[place as string] : undefined;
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
  ptFuelRules(claims, RECEIPT_ANNEXES.PT, governing, decisions, inForm, fail);
  if (annex && annex.country === 'PT') ptAnnexRules(claims, annex, decisions, inForm, fail);
  if (annex && annex.country === 'ES') esAnnexRules(claims, annex, decisions, inForm, fail);
  if (annex && annex.country === 'DE') deAnnexRules(claims, annex, decisions, inForm, fail);
  if (annex && annex.country === 'FR') frAnnexRules(claims, annex, decisions, inForm, fail);
  // 5.6-05: the withholding follows the payer's State, never the governing one: its block is that State's, and that
  // State's annex rules it (4-04), and says which payers its law reaches (Portugal: OBT-PT-4-05). A withholding with no
  // block of an annex is ruled by the payer's State: the establishment that receives the supply, else the seat. A block
  // of a country with no annex is data (5.10-02).
  const w = claims.withholding;
  if (w && typeof w === 'object') {
    const seat = val(claims.buyer?.country, '/buyer/country');
    const establishment = val(claims.buyer?.establishment_country, '/buyer/establishment_country');
    const blocks = Object.keys(RECEIPT_ANNEXES).filter((c) => (w as Record<string, unknown>)[c.toLowerCase()] !== undefined);
    const payerState = establishment ?? seat;
    // A block out of its form rules nothing (5.1-12), and it still says that a State's block is there.
    const ruledBy = blocks.length > 0 ? blocks.filter((c) => inForm(`/withholding/${c.toLowerCase()}`))
      : typeof payerState === 'string' && has(RECEIPT_ANNEXES, payerState) ? [payerState] : [];
    for (const c of ruledBy) {
      if (c === 'PT') ptWithholdingRules(claims, RECEIPT_ANNEXES.PT, inForm, fail);
      if (c === 'ES') esWithholdingRules(claims, RECEIPT_ANNEXES.ES, inForm, fail);
      if (c === 'DE') deWithholdingRules(claims, RECEIPT_ANNEXES.DE, inForm, fail);
      if (c === 'FR') frWithholdingRules(claims, RECEIPT_ANNEXES.FR, inForm, fail);
    }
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
  ptRulesOnEveryReceipt(claims, RECEIPT_ANNEXES.PT, governing, decisions, inForm, fail);
  esRulesOnEveryReceipt(RECEIPT_ANNEXES.ES, governing, decisions, inForm, fail);
  deRulesOnEveryReceipt(RECEIPT_ANNEXES.DE, governing, decisions, inForm, fail);
  frRulesOnEveryReceipt(RECEIPT_ANNEXES.FR, governing, readTaxPoint(doc, inForm), decisions, inForm, fail);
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
/**
 * OBT-RCP-5.5-28 and 5.7-19: Directive 2006/112/EC Art. 90(1): "In the case of cancellation, refusal or total or partial
 * non-payment, or where the price is reduced after the supply takes place, the taxable amount shall be reduced
 * accordingly under conditions which shall be determined by the Member States." A State may ask the seller for proof that
 * the buyer knew of the correction, or was paid back its tax, before the seller reduces the VAT (Portugal: CIVA Art. 78.º
 * n.º 5, OBT-PT-3-13). The proof usually comes after the credit note: then a decision carries this condition.
 */
export const BUYER_ACKNOWLEDGEMENT_PENDING = 'buyer_acknowledgement_pending';
/** The check that the issuer held that proof at issue (OBT-RCP-5.7-19): `acknowledged` or `reimbursed`. */
export const BUYER_ACKNOWLEDGED_CORRECTION = 'buyer_acknowledged_correction';
/**
 * Whether a decision may wait for the buyer's acknowledgement (5.5-28): a credit note (381) the seller issued (not
 * self-billed, 5.3-23: then the buyer drew it up), VAT not 0.00, the supplier liable. The issuer and the check read this
 * one function.
 */
export function correctionMayWaitForTheBuyer(documentType: unknown, d: { vat?: string; liability?: { who?: string } }, selfBilled = false): boolean {
  return documentType === '381' && !selfBilled && isMoney(d.vat) && cents(d.vat) !== 0n && d.liability?.who === 'supplier';
}
/**
 * OBT-RCP-5.3-23, 5.7-20, 5.7-21: Directive 2006/112/EC Art. 224: "Invoices may be drawn up by the customer in respect
 * of the supply to him, by a taxable person, of goods or services, where there is a prior agreement between the two
 * parties and provided that a procedure exists for the acceptance of each invoice by the taxable person supplying the
 * goods or services." The check that the issuer holds that agreement, for every self-billed document: `valid`.
 */
export const SELF_BILLING_AGREEMENT = 'self_billing_agreement';
/** The check that the issuer held, at issue, the seller's acceptance of the self-billed document (5.7-21): `accepted`. */
export const SELLER_ACCEPTED_INVOICE = 'seller_accepted_invoice';
/**
 * OBT-RCP-5.3-24: the one `document.type` that is no UNTDID 1001 code. A document that records only the payment of
 * documents already issued and bills no supply, where the governing State's invoicing rules make it a document of their
 * own (5.3-25; Portugal: RC and RG). EN 16931 has no payment document. A document that bills a supply is an invoice
 * whatever its name.
 */
export const PAYMENT_DOCUMENT = 'payment_document';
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

/** The article of the Código do IVA that lets the Azores and Madeira fix their own rates (OBT-PT-3-14). */
const PT_REGIONAL_RATE_ARTICLE = '18.º n.º 3';
/**
 * The article of the Código do IVA that says when a rate applies and sets none: «A taxa aplicável é a que vigora no
 * momento em que o imposto se torna exigível» (Art. 18.º n.º 9). Alone, it cites no provision that sets a rate (OBT-PT-3-14).
 */
const PT_RATE_IN_TIME_ARTICLE = '18.º n.º 9';

/**
 * The `PT-CIVA` articles the basis `art_395` is for (OBT-PT-3-15): the rules of the Code that Portugal enacted under
 * Directive Art. 395 to make the customer liable, whether or not a Council decision is in force (a convention, Annex
 * B), by name: the twin's `national.art_395_articles`, each an ECMA-262 pattern of the article as OBT-PT-3-10 writes
 * it. `forestry` is CIVA Art. 2.º n.º 1 m) (cork, wood, pine cones and pine nuts in the shell; Council Implementing
 * Decision (EU) 2019/1592, Art. 1: «Portugal is authorised to designate the taxable person to whom supplies of cork,
 * wood, pine cones or pine nut kernels in their shell are made as the person liable to pay VAT», Art. 2: «It shall
 * apply from 1 January 2020 and shall expire on 31 December 2022»; the annex has found no later decision, Annex B).
 * `fuel` is the fuel chain: CIVA Art. 75.º-A, added by Lei n.º 65/2026 art. 3.º, without a número or with its n.º 1 or
 * n.º 2. «São sujeitos passivos de IVA as pessoas singulares ou coletivas referidas na alínea a) do n.º 1 do artigo 2.º
 * que pratiquem operações que confiram o direito à dedução total ou parcial do imposto, e que, no território nacional,
 * sejam adquirentes de gasolina, gasóleo e petróleo carburante cuja introdução no consumo tenha sido efetuada por um
 * operador com o estatuto de destinatário registado, de destinatário registado temporário ou de destinatário
 * certificado [...]» (n.º 1), «desde a introdução no consumo até ao último operador da cadeia de transmissões» (n.º 2).
 * Its n.º 3 and n.º 4 are the last operator's own sales, outside the chain: «o último operador da cadeia de
 * transmissões não goza do direito à dedução do imposto suportado nas aquisições dos combustíveis abrangidos pelo
 * presente artigo, devendo nas respetivas transmissões aplicar o regime previsto nesta subsecção» (n.º 3: the
 * resellers' regime of Arts. 69.º to 75.º, whose seller charges the tax on its margin), the last operator being «a
 * pessoa singular ou coletiva que adquira os respetivos combustíveis para os revender sem ser novamente para revenda»
 * (n.º 4). Text: CIVA as DRE consolidates it on 5 November 2026.
 */
function ptArt395Articles(annex: ReceiptAnnex): Record<string, RegExp> {
  const named = annex.national?.art_395_articles;
  if (named === null || typeof named !== 'object') return {};
  return Object.fromEntries(Object.entries(named as Record<string, unknown>).flatMap(([k, v]) => (typeof v === 'string' ? [[k, new RegExp(v, 'u')]] : [])));
}

/** Whether a decision placed in Portugal cites, under `PT-CIVA`, an article that one of these patterns matches. */
function citesPtArticle(d: Decision, annex: ReceiptAnnex, patterns: RegExp[]): boolean {
  return d.place_of_supply?.country === 'PT' && (Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && patterns.some((p) => p.test(String(l.article))));
}

/** Whether a decision placed in Portugal cites the fuel chain's article (OBT-PT-3-15). */
function citesPtFuelArticle(d: Decision, annex: ReceiptAnnex): boolean {
  const fuel = ptArt395Articles(annex).fuel;
  return fuel !== undefined && citesPtArticle(d, annex, [fuel]);
}

/**
 * OBT-PT-3-15, on every receipt (OBT-RCP-4-04): the fuel chain of CIVA Art. 75.º-A. Its customer is liable, with the
 * basis `art_395` (Annex B: no Council decision has authorised it yet). The law in force applies the article where the
 * tax becomes chargeable from 1 January 2027: Lei n.º 65/2026 art. 12.º n.º 1, as Declaração de Retificação n.º
 * 39-B/2026/1 reads it, «cuja exigibilidade do imposto ocorra a partir do trimestre seguinte à entrada em vigor» (in
 * force on 6 November 2026). The Orçamento do Estado para 2027 would add an art. 12.º n.º 3, under which the article
 * applies «às transmissões de combustíveis líquidos cuja exigibilidade do imposto ocorra a partir do primeiro dia do
 * trimestre civil seguinte àquele em que ocorra a produção de efeitos da decisão de execução do Conselho da União
 * Europeia que autorize a República Portuguesa, ao abrigo do artigo 395.º da Diretiva 2006/112/CE do Conselho, de 28 de
 * novembro, a derrogar o artigo 193.º da mesma diretiva». That quote is from the decree, not from a law: Decreto da
 * Assembleia da República n.º 124/XVII, Art. 105.º, approved on 24 November 2026 and printed in the Diário da
 * Assembleia da República on 11 December 2026, not yet promulgated nor printed in the Diário da República (its Art.
 * 386.º: in force on 1 January 2027). The first day the article applies is the twin's
 * `national.fuel_reverse_charge_from`: null while it is not known, and then no sale is of the fuel chain. If the Budget
 * is not in force on 1 January 2027, that day is 1 January 2027 (art. 12.º n.º 1), and a later version of the annex
 * sets it. The day is the receipt's tax point (Part 3 OBT-RCP-5.5-38). Only a payment document states none of its
 * dates, and none holds a decision of the chain: an RG has no decision, and an RC holds only the paid shares under the
 * cash VAT regime, none whose buyer owes the tax (OBT-PT-2-09). AT's code for the chain is the twin's
 * `national.fuel_reverse_charge_code`: null while AT's table has none, and then a decision of the chain that carries a
 * code is refused (with none, 3-04 refuses it). On a receipt Portugal governs, the decision lists the e-DICs the
 * invoice names (Art. 75.º-B n.º 1: «O número e data da declaração de introdução no consumo eletrónica (e-DIC)»): the
 * fuel of one line can come from more than one release for consumption («a correspondência entre a e-DIC e as faturas
 * emitidas no âmbito da respetiva cadeia de comercialização», n.º 2). A country block holds only flat members (Part 3,
 * Annex A.1), so `edic` is one text: each e-DIC as its number, a space and its date, two joined by "; "
 * (`patterns.edic`), each date a real day. Lines share a decision only when their e-DICs are the same (Part 3
 * OBT-RCP-5.5-01); one line whose e-DICs pass 120 characters is an open point of the annex. No act fixes the form of
 * the number, so the annex asks only that it has no space at either end and no ";". Only a decision of the fuel chain
 * on a receipt Portugal governs names one: on a receipt that another State governs, a decision carries that State's
 * block, not Portugal's (Part 3 OBT-RCP-5.5-35). A decision placed in Portugal under `art_395` cites the rule of the
 * Code that makes its customer liable (`national.art_395_articles`): else a checker could not tell a sale of the chain
 * from another. It runs before the annex's clause 3, so a fuel sale is refused for its own reason before AT's table is
 * read.
 */
function ptFuelRules(claims: Claims, annex: ReceiptAnnex, governing: string | undefined, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const from = annex.national?.fuel_reverse_charge_from;
  const code = annex.national?.fuel_reverse_charge_code;
  const art395 = Object.values(ptArt395Articles(annex));
  const edicList = new RegExp(annex.patterns.edic, 'u');
  // One text: each e-DIC as its number, a space and its date, two joined by "; ". The date is the last word of an entry.
  const isEdicList = (e: unknown): boolean => typeof e === 'string' && edicList.test(e)
    && e.split('; ').every((entry) => utcSecondsOf(`${entry.slice(-10)}T00:00:00Z`) !== null);
  const taxPoint = readTaxPoint(claims.document ?? {}, inForm);
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const dp = (d.pt ?? {}) as Record<string, unknown>;
    const fuelSale = citesPtFuelArticle(d, annex);
    if (dp.edic !== undefined) {
      if (inForm('/governing_state') && governing !== undefined && governing !== 'PT') {
        fail('OBT-PT-3-15', say`decision ${i}: pt.edic holds only on a receipt that Portugal governs; this receipt's governing_state is ${governing}`);
      } else if (!fuelSale) {
        fail('OBT-PT-3-15', say`decision ${i}: pt.edic names the e-DICs of a sale of the fuel chain (CIVA Art. 75.º-B n.º 1 b)), and this decision does not cite CIVA Art. 75.º-A, n.º 1 or n.º 2`);
      }
    }
    if (d.place_of_supply?.country === 'PT' && d.liability?.basis === 'art_395' && !citesPtArticle(d, annex, art395)) {
      fail('OBT-PT-3-15', say`decision ${i}: the basis art_395 is for the rules of the Code that national.art_395_articles names (Annex B), and this decision cites none of them under PT-CIVA`);
    }
    if (!fuelSale) continue;
    if (d.vat_category !== 'AE' || d.liability?.who !== 'customer' || d.liability?.basis !== 'art_395') {
      fail('OBT-PT-3-15', say`decision ${i}: a sale of the fuel chain (CIVA Art. 75.º-A) has vat_category AE and its customer liable with liability.basis art_395 (Annex B)`);
    }
    if (inForm('/governing_state') && governing === 'PT' && !isEdicList(dp.edic)) {
      fail('OBT-PT-3-15', say`decision ${i}: an invoice of the fuel chain names the number and date of the e-DIC (CIVA Art. 75.º-B n.º 1 b)), so the decision's pt.edic lists each e-DIC of its lines as its number, a space and its date (YYYY-MM-DD), two joined by "; " (patterns.edic)`);
    }
    if (dp.saft_exemption_code !== undefined) {
      if (typeof code !== 'string') fail('OBT-PT-3-15', say`decision ${i}: AT's table has no code for a sale of the fuel chain yet (national.fuel_reverse_charge_code, Annex B)`);
      else if (dp.saft_exemption_code !== code) fail('OBT-PT-3-15', say`decision ${i}: a sale of the fuel chain carries AT's code for it, ${code} (national.fuel_reverse_charge_code); this decision carries ${dp.saft_exemption_code}`);
    }
    if (typeof from !== 'string') {
      fail('OBT-PT-3-15', say`decision ${i}: the first day CIVA Art. 75.º-A applies is not known (national.fuel_reverse_charge_from, Annex B)`);
    } else if (!taxPoint.waits && taxPoint.day !== undefined && taxPoint.day < from) {
      fail('OBT-PT-3-15', say`decision ${i}: CIVA Art. 75.º-A applies to a tax point from ${from}; this one is ${taxPoint.day}`);
    }
  }
}

/**
 * The Portuguese annex's rules that hold on every receipt (OBT-RCP-4-04): a decision placed in Portugal names its
 * region (OBT-PT-3-02), and a Portuguese act is one of the annex's codes (3-03), its article in the annex's form (3-10);
 * a rate read from one of CIVA's lists cites its item (3-11); Portugal makes the customer liable for gold, or for a
 * supply by a seller not established in Portugal, only when it is a taxable person (3-12); a receipt that another State
 * governs (OBT-RCP-4-02) and that charges Portugal's VAT cites the article of its rate (3-14).
 */
function ptRulesOnEveryReceipt(claims: Claims, annex: ReceiptAnnex, governing: string | undefined, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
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
    // 3-14: on a receipt another State governs (4-02), Portugal's VAT cites CIVA's article of its rate (OBT-RCP-5.5-18).
    // On the mainland, Art. 18.º n.º 1 c) for the general rate («c) Para as restantes importações, transmissões de bens
    // e prestações de serviços, a taxa de 23 %»); in the Azores or Madeira, Art. 18.º n.º 3, which lets the regional
    // assemblies «fixar taxas diminuídas do IVA» (the regional acts that fix them have no code in Annex A yet); or, in
    // any region, the item of Lista I or II for a reduced rate (3-11). Another Portuguese article does not replace it. A
    // rate that another provision sets (`basis.rate` `national_provision`: Art. 18.º n.º 2 for objects of art, n.º 10 for
    // objects of art, collection and antiques under the margin scheme) cites that provision (5.5-19): an article of the
    // CIVA other than Art. 18.º n.º 9, which sets no rate. The checker reads no list of the provisions that set a rate.
    const region = d.place_of_supply?.region;
    const rateArticle = region === 'mainland' ? annex.general_rate_article : region === 'azores' || region === 'madeira' ? PT_REGIONAL_RATE_ARTICLE : undefined;
    const ptLaw = (Array.isArray(d.law) ? d.law : []).filter((l) => l.act === annex.list_item_act);
    if (d.place_of_supply?.country === 'PT' && rateArticle !== undefined && typeof governing === 'string' && governing !== 'PT' && !ZERO_VAT.has(d.vat_category as string)) {
      if (typeof basis === 'object' && basis !== null && basis.rate === 'national_provision') {
        if (!ptLaw.some((l) => l.article !== PT_RATE_IN_TIME_ARTICLE)) {
          fail('OBT-PT-3-14', say`decision ${i}: Portugal's VAT on a receipt that ${governing} governs, at a rate that another provision sets, cites that article of the CIVA (basis.rate national_provision), not Art. ${PT_RATE_IN_TIME_ARTICLE} alone`);
        }
      } else if (!ptLaw.some((l) => l.article === rateArticle || listItem.test(String(l.article)))) {
        const of = region === 'mainland' ? 'that sets the rate' : `that lets ${region === 'azores' ? 'the Azores' : 'Madeira'} fix its rate`;
        fail('OBT-PT-3-14', say`decision ${i}: Portugal's VAT on a receipt that ${governing} governs cites the Portuguese article ${of} (CIVA Art. ${rateArticle}, or the item of Lista I or II)`);
      }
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
    // the persons of Art. 2.º n.º 1 a). Art. 2.º n.º 5 widens only e) and g). Art. 2.º n.º 1 n) (a dealer of Art. 1.º
    // n.º 2 i)) rests on Directive Art. 199a(1)(e), and `art_199a` needs a taxable customer everywhere (5.4-04).
    const ptTaxableCustomerRule: Partial<Record<string, readonly [string, string]>> = { art_195: ['Art. 195', 'CIVA Art. 2.º n.º 1 h)'], art_395: ['Art. 395', 'CIVA Art. 2.º n.º 1 m), Art. 75.º-A n.º 1'] };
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
  const acknowledgedAtIssue = (Array.isArray(claims.checks) ? claims.checks : []).some((c, i) => inForm(`/checks/${i}`) && c.what === BUYER_ACKNOWLEDGED_CORRECTION);
  for (const k of Object.keys(pt)) if (!annex.block_members.top.includes(k) && inForm(`/pt/${pointerPart(k)}`)) fail('OBT-PT-2-01', say`pt.${k} is not a member of the Portuguese block`);
  if (!inForm('/pt/kind')) { /* 5.1-12: the schema refused it */ } else if (!pt.kind || !has(kinds, pt.kind)) fail('OBT-PT-2-02', say`pt.kind ${pt.kind} is not ${Object.keys(kinds).join(', ')}`);
  else if (inForm('/document/type') && !kinds[pt.kind].includes(doc.type as string)) fail('OBT-PT-2-02', say`pt.kind ${pt.kind} does not fit document.type ${doc.type}`);
  if (inForm('/pt/kind') && inForm('/document/simplified') && Boolean(pt.kind && annex.simplified_kinds.includes(pt.kind)) !== (doc.simplified === true)) fail('OBT-PT-2-03', 'document.simplified is true exactly for an FS');
  // One rule per stamp (OBT-GOV-7-02: an id names one rule). A stamp the annex gives no pattern for is malformed.
  const malformed = (m: string): boolean => inForm(`/pt/${m}`) && (pt[m] === undefined || annex.patterns[m] === undefined || !new RegExp(annex.patterns[m]).test(String(pt[m])));
  if (malformed('atcud')) fail('OBT-PT-2-04', 'pt.atcud is missing or malformed');
  // 2-06: a payment document (RC, RG) carries no signature (SAF-T table 4.4 has no Hash), so no signature characters.
  const paymentDocument = inForm('/document/type') && doc.type === PAYMENT_DOCUMENT;
  if (paymentDocument && inForm('/pt/hash_chars') && pt.hash_chars !== undefined) fail('OBT-PT-2-06', 'a payment document (RC, RG) is not signed, so it has no pt.hash_chars');
  else if (!paymentDocument && inForm('/document/type') && malformed('hash_chars')) fail('OBT-PT-2-06', 'pt.hash_chars is missing or malformed');
  if (malformed('certified_program')) fail('OBT-PT-2-07', 'pt.certified_program is missing or malformed');
  for (const [i, r] of (Array.isArray(claims.report) ? claims.report : []).entries()) {
    if (inForm(`/report/${i}`) && r.to !== annex.report_authority) fail('OBT-PT-2-05', say`report ${i}: to must be ${annex.report_authority}`);
  }
  // 2-09: an RC is the receipt of the cash VAT regime (DL 71/2013, Anexo, Art. 6.º n.º 3): it carries the mention «IVA -
  // regime de caixa» (cash_accounting), and the regime is between taxable persons (Art. 1.º n.º 3), so its buyer is a
  // business. An RG is any other receipt: no cash accounting, and never reported to AT (DL 198/2012 Art. 1.º n.º 2 brings
  // in only the cash VAT receipts; OBT-PT-1-03).
  if (paymentDocument && inForm('/pt/kind') && (pt.kind === 'RC' || pt.kind === 'RG') && inForm('/document/cash_accounting')) {
    const rc = pt.kind === 'RC';
    if (rc !== (doc.cash_accounting === true)) fail('OBT-PT-2-09', rc ? 'an RC carries the mention «IVA - regime de caixa»: document.cash_accounting is true' : 'an RG is not a receipt of the cash VAT regime: document.cash_accounting is absent (an RC is)');
    if (rc && inForm('/buyer/is_business') && claims.buyer?.is_business !== true) fail('OBT-PT-2-09', 'an RC is for a buyer that is a taxable person (DL 71/2013, Anexo, Art. 1.º n.º 3): buyer.is_business is true');
    if (!rc && inForm('/report') && (Array.isArray(claims.report) ? claims.report : []).length > 0) fail('OBT-PT-2-09', 'an RG is not communicated to AT (DL 198/2012 Art. 1.º n.º 2): report is absent');
    // An RC holds only the paid shares under the regime (SAF-T, Portaria n.º 302/2016, 4.4.4.6: «Recibo emitido no
    // âmbito do regime de IVA de Caixa»). A supplier in it has none whose buyer owes the tax: the regime leaves out
    // «Operações em que o adquirente seja o devedor do imposto» (Anexo, Art. 1.º n.º 3 d)). A supplier outside it
    // issues an RC for its buyer in the regime to deduct (Art. 3.º n.º 1), and that buyer needs none for the tax it
    // owes itself: «O disposto no n.º 1 não se aplica às operações em que a obrigação de liquidação do imposto compete
    // ao adquirente dos bens e serviços» (Art. 3.º n.º 4). So such a share, paid with others, is not part of the RC:
    // its invoice records it.
    if (rc) {
      for (const [i, d] of decisions.entries()) {
        if (inForm(`/decisions/${i}`) && d.liability?.who === 'customer') fail('OBT-PT-2-09', say`decision ${i}: an RC holds only the paid shares under the cash VAT regime, and none of them has its buyer owe the tax (DL 71/2013, Anexo, Art. 1.º n.º 3 d), Art. 3.º n.º 4): liability.who is supplier`);
      }
    }
  }
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const dp = d.pt ?? {};
    for (const k of Object.keys(dp)) if (!annex.block_members.decision.includes(k)) fail('OBT-PT-3-01', say`decision ${i}: pt.${k} is not a member`);
    const zero = ZERO_VAT.has(d.vat_category as string);
    if (zero && !dp.saft_exemption_code) fail('OBT-PT-3-04', say`decision ${i}: a decision with no VAT needs pt.saft_exemption_code`);
    if (!zero && dp.saft_exemption_code) fail('OBT-PT-3-04', say`decision ${i}: a decision with VAT carries no exemption code`);
    // OBT-PT-3-13: a credit note that lowers Portuguese VAT the seller charged waits for the buyer's knowledge of it or the
    // refund of its tax (CIVA Art. 78.º n.º 5), unless the issuer held that proof at issue (Part 3 OBT-RCP-5.7-19). It
    // reads every check, so it is silent while the schema refuses one (5.1-12). A self-billed note (autofaturação, Part 3
    // OBT-RCP-5.3-23) waits for nothing: the acquirer drew it up, so it knows of it.
    if (d.place_of_supply?.country === 'PT' && inForm('/document/type') && inForm('/checks') && inForm('/document/self_billed')
      && correctionMayWaitForTheBuyer(doc.type, d, doc.self_billed === true)
      && !(Array.isArray(d.conditions) && d.conditions.includes(BUYER_ACKNOWLEDGEMENT_PENDING)) && !acknowledgedAtIssue) {
      fail('OBT-PT-3-13', say`decision ${i}: a credit note lowers Portuguese VAT, so conditions holds ${BUYER_ACKNOWLEDGEMENT_PENDING} or checks holds ${BUYER_ACKNOWLEDGED_CORRECTION} (CIVA Art. 78.º n.º 5)`);
    }
    if (dp.saft_exemption_code) {
      const code = dp.saft_exemption_code;
      const c = has(annex.exemption_codes, code) ? annex.exemption_codes[code] : undefined;
      if (!c) { fail('OBT-PT-3-05', say`decision ${i}: ${code} is not in AT's table`); continue; }
      const category = d.vat_category as string;
      if (!has(c.categories, category)) fail('OBT-PT-3-06', say`decision ${i}: ${code} goes with ${Object.keys(c.categories).join('/')}, not ${d.vat_category}`);
      else if (c.categories[category] && d.vatex !== undefined && d.vatex !== c.categories[category]) fail('OBT-PT-3-06', say`decision ${i}: ${code} with ${category} goes with ${c.categories[category]}, not ${d.vatex}`);
      if (c.applies_from && inForm('/document/issue_date') && typeof doc.issue_date === 'string' && doc.issue_date < c.applies_from) fail('OBT-PT-3-07', say`decision ${i}: ${code} applies from ${c.applies_from}`);
      // A decision whose customer is liable carries the words for it, whatever the code (CIVA Art. 36.º n.º 13). One of
      // the fuel chain may carry the words of CIVA Art. 75.º-B n.º 1 a) instead (OBT-PT-3-15): the invoice can carry both.
      const liable = d.vat_category === 'AE' ? annex.customer_liable_mention : undefined;
      const fuelWords = annex.national?.fuel_reverse_charge_mention;
      const words = liable !== undefined ? [liable, ...(typeof fuelWords === 'string' && citesPtFuelArticle(d, annex) ? [fuelWords] : [])] : c.mentions;
      const whose = liable !== undefined && !c.mentions.includes(liable) ? 'the words for a customer who is liable' : 'AT\'s';
      if (!mentionHolds(dp.mention, words, d, liable === undefined)) fail('OBT-PT-3-08', say`decision ${i}: the mention of ${code} must be ${whose} (${words.join(' / ')}) ${liable === undefined ? 'alone, or followed by " - " and a citation, or a sentence "Isento ..." with a citation' : 'alone, or followed by " - " and a citation'}, of a provision the decision cites and nothing after it`);
    }
  }
}

/**
 * The bases OBT-PT-4-05 does not read: income obtained in Portugal whoever pays it, whose debtor the law names as an IRC
 * or IRS taxpayer (CIRC Art. 94.º n.º 1 c) and f)), which a payer abroad can be.
 */
const PAYER_ANYWHERE_BASES: ReadonlySet<string> = new Set(['circ_94_1_c_property', 'circ_94_1_f']);

/**
 * The bases whose rates of a final withholding (OBT-PT-4-02) hold whatever `seller.country` names: the heads of CIRS
 * Art. 71.º n.º 4, whose 35 % (n.º 17 a)) reaches «Todos os rendimentos referidos nos números anteriores» paid into an
 * account for third parties not identified, wherever the establishment is.
 */
const ANY_ESTABLISHMENT_RATE_BASES: ReadonlySet<string> = new Set(['cirs_71_4_a', 'cirs_71_4_b', 'cirs_71_4_d']);

/**
 * The Portuguese annex's clause 4, the block of `withholding`: it rules a withholding whose payer is in Portugal, whatever
 * State governs the receipt (OBT-RCP-4-04, 5.6-05).
 */
function ptWithholdingRules(claims: Claims, annex: ReceiptAnnex, inForm: InForm, fail: (id: string, text: string) => void): void {
  const w = claims.withholding;
  if (w) {
    const wp = w.pt ?? {};
    for (const k of Object.keys(wp)) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/pt/${pointerPart(k)}`)) fail('OBT-PT-4-01', say`withholding.pt.${k} is not a member`);
    // A seller not established in Portugal (4-04): `seller.country` names the establishment that makes the supply
    // (OBT-RCP-4-02), so with `PT` the income is attributable to an establishment in Portugal, or the seller is seated
    // there. Not known (5.1-12): a seller abroad is not ruled out.
    const sellerAbroad = !inForm('/seller/country') || claims.seller?.country !== 'PT';
    // The rates a basis allows (4-02): its own (CIRS Art. 71.º n.º 4, Art. 101.º n.º 1; CIRC Art. 94.º n.º 4) and the
    // rates of a final withholding: for a seller abroad, CIRC Art. 87.º n.º 4 (Art. 94.º n.º 3 b), n.º 5); for a head of
    // CIRS Art. 71.º n.º 4, its n.º 17 a), wherever the establishment is.
    const nonResident = annex.national?.non_resident_withholding_rates as Record<string, string[]> | undefined;
    const ratesOf = (basis: string): string[] => [...new Set([annex.withholding_bases[basis], ...(sellerAbroad || ANY_ESTABLISHMENT_RATE_BASES.has(basis) ? nonResident?.[basis] ?? [] : [])])];
    // A waiver that may relieve a withholding in part («no todo ou em parte»: CIRC Art. 98.º n.º 1, CIRS Art. 101.º-C
    // n.º 1), with the bases it reaches (4-03).
    const relief = annex.national?.withholding_relief_bases as Record<string, string[]> | undefined;
    const partial = wp.waiver !== undefined && inForm('/withholding/pt/waiver') && has(relief ?? {}, wp.waiver);
    if (!inForm('/withholding/applies')) { /* 5.1-12: whether it applies is not known */ } else if (w.applies === true) {
      if (!inForm('/withholding/pt/basis')) { /* 5.1-12 */ } else if (!has(annex.withholding_bases, wp.basis)) fail('OBT-PT-4-02', 'a withholding that applies names its basis (CIRS Art. 101.º n.º 1 a) to d) or Art. 71.º n.º 4 a), b) or d), or CIRC Art. 94.º n.º 1 a) to d), f) or g))');
      else if (partial) {
        const reaches = relief![wp.waiver as string];
        const lowest = Math.min(...ratesOf(wp.basis as string).map(Number));
        if (!reaches.includes(wp.basis as string)) fail('OBT-PT-4-03', say`${wp.waiver} does not relieve a withholding under ${wp.basis}`);
        else if (inForm('/withholding/rate') && !(Number(w.rate) > 0 && Number(w.rate) < lowest)) fail('OBT-PT-4-03', say`a withholding that ${wp.waiver} relieves in part is above 0 % and below ${lowest} %, not ${w.rate} %`);
      } else if (inForm('/withholding/rate') && !ratesOf(wp.basis as string).includes(w.rate as string)) {
        fail('OBT-PT-4-02', say`${wp.basis} is ${ratesOf(wp.basis as string).join(' % or ')} %, not ${w.rate} %`);
      }
      if (wp.waiver && inForm('/withholding/pt/waiver') && !partial) fail('OBT-PT-4-03', 'a withholding that applies has no waiver');
    } else if (wp.waiver !== undefined && inForm('/withholding/pt/waiver') && !has(annex.withholding_waivers, wp.waiver)) fail('OBT-PT-4-03', say`${wp.waiver} is not a waiver of CIRS Art. 101.º-B n.º 1, Art. 101.º-C n.º 1 or Art. 71.º n.º 5, or CIRC Art. 97.º or Art. 98.º n.º 1`);
    if (inForm('/withholding/applies') && w.applies === false && wp.basis && inForm('/withholding/pt/basis')) fail('OBT-PT-4-02', 'no withholding, no basis');
    // 4-06: CIRC Art. 98.º n.º 1 relieves the income of an entity «que não tenha a sede nem direção efetiva em território
    // português e aí não possua estabelecimento estável ao qual os mesmos sejam imputáveis».
    if (wp.waiver === 'circ_98_1' && inForm('/withholding/pt/waiver') && inForm('/seller/country') && claims.seller?.country === 'PT') {
      fail('OBT-PT-4-06', 'circ_98_1 relieves the income of a seller with no seat or establishment in Portugal, not one whose establishment in Portugal makes the supply (CIRC Art. 98.º n.º 1)');
    }
    // 4-07: CIRC Art. 94.º n.º 1 f) reaches the income of a performer or sportsperson (Art. 4.º n.º 3 d)) «obtidos por
    // entidades não residentes em território português», and `seller.country` `PT` names an establishment in Portugal that
    // makes the supply (OBT-RCP-4-02).
    if (wp.basis === 'circ_94_1_f' && inForm('/withholding/pt/basis') && inForm('/seller/country') && claims.seller?.country === 'PT') {
      fail('OBT-PT-4-07', 'circ_94_1_f is the income of an entity not resident in Portugal (CIRC Art. 94.º n.º 1 f)), not of a seller whose establishment in Portugal makes the supply');
    }
    // 4-05: only a payer in Portugal withholds: its seat (`country`) or the establishment that receives the supply is there
    // (LGT Art. 13.º n.º 1; for a CIRC basis, CIRC Art. 94.º n.º 2 with Art. 4.º n.º 3 c)). Not read for
    // circ_94_1_c_property and circ_94_1_f: the income is obtained in Portugal whoever pays it (Art. 4.º n.º 3 a), the
    // property; d), the performance), its debtor is an IRC or IRS taxpayer, which a payer abroad can be through income of
    // its own obtained in Portugal, and no member states that, so the checker cannot tell.
    const payerCountry = claims.buyer?.establishment_country ?? claims.buyer?.country;
    const payerInPortugal = claims.buyer?.country === 'PT' || claims.buyer?.establishment_country === 'PT';
    if (inForm('/withholding/applies') && w.applies === true && inForm('/withholding/pt/basis') && !PAYER_ANYWHERE_BASES.has(wp.basis as string)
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
function esRulesOnEveryReceipt(annex: ReceiptAnnex, governing: unknown, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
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
    // 3-11: on a receipt another State governs (4-02), Spain's VAT cites the Ley del IVA's article that sets its rate
    // (OBT-RCP-5.5-18): the general rate's article, or an item of art. 91. Another Spanish article does not replace it. A
    // rate that another provision sets (`basis.rate` `national_provision`, such as the temporary rates of a Real
    // Decreto-ley) cites that provision (5.5-19); the check reads no list of those provisions.
    const generalRate = annex.general_rate_article;
    if (d.place_of_supply?.country === 'ES' && typeof governing === 'string' && governing !== 'ES' && !ZERO_VAT.has(d.vat_category as string)
      && !(typeof basis === 'object' && basis !== null && basis.rate === 'national_provision')
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && (l.article === generalRate || listItem.test(String(l.article))))) {
      fail('OBT-ES-3-11', say`decision ${i}: Spain's VAT on a receipt that ${governing} governs cites the Spanish article that sets the rate (LIVA art. ${generalRate}, or the item of art. 91)`);
    }
    // 3-13: Spain makes no reduction of its VAT wait for the buyer's knowledge of a correction or the refund of its tax
    // (LIVA art. 89.Cinco b); consulta vinculante V2963-14), so a decision placed in Spain does not wait for it
    // (OBT-RCP-5.5-28).
    if (d.place_of_supply?.country === 'ES' && Array.isArray(d.conditions) && d.conditions.includes(BUYER_ACKNOWLEDGEMENT_PENDING)) {
      fail('OBT-ES-3-13', say`decision ${i}: Spain asks no proof that the buyer knew of a correction or was paid back its tax, so a Spanish decision does not carry ${BUYER_ACKNOWLEDGEMENT_PENDING}`);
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
  const marginWords = annex.margin_scheme_mentions;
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
}

/**
 * The Spanish annex's clause 4, the block of `withholding`: it rules a withholding whose payer is in Spain, whatever
 * State governs the receipt (OBT-RCP-4-04, 5.6-05).
 */
function esWithholdingRules(claims: Claims, annex: ReceiptAnnex, inForm: InForm, fail: (id: string, text: string) => void): void {
  // Clause 4: the block of `withholding` (an individual seller's IRPF, RIRPF arts. 95, 100 and 101; a seller that pays
  // the corporate income tax, RIS art. 66; with `ES-HTN`, the law of Navarra, OBT-ES-4-08).
  const w = claims.withholding;
  if (w) {
    const we = w.es ?? {};
    for (const k of Object.keys(we)) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/es/${pointerPart(k)}`)) fail('OBT-ES-4-01', say`withholding.es.${k} is not a member`);
    // 4-06: a seller whose Spanish NIF starts with a letter of a company that pays the corporate income tax (A, B:
    // Orden EHA/451/2008 art. 3; LIS art. 7.1 a)) names no head of the RIRPF and no exception of the IRPF (Annex C).
    // No number, another country's, another letter: no rule.
    const taxId = inForm('/seller/tax_id') ? claims.seller?.tax_id : undefined;
    const letters = annex.national?.corporate_tax_nif_letters;
    const companyLetter = typeof taxId === 'string' && taxId.slice(0, 2) === 'ES' && Array.isArray(letters) && letters.includes(taxId.charAt(2))
      ? taxId.charAt(2) : undefined;
    if (!inForm('/withholding/applies')) { /* 5.1-12: whether it applies is not known */ } else if (w.applies === true) {
      if (!inForm('/withholding/es/basis')) { /* 5.1-12 */ } else if (!has(annex.withholding_bases, we.basis)) fail('OBT-ES-4-02', 'a withholding that applies names its basis (RIRPF arts. 95, 100 and 101; RIS art. 66; with ES-HTN, the law of Navarra)');
      else if (inForm('/withholding/rate') && annex.withholding_bases[we.basis as string] !== w.rate) fail('OBT-ES-4-02', say`${we.basis} is ${annex.withholding_bases[we.basis as string]} %, not ${w.rate} %`);
      if (we.waiver && inForm('/withholding/es/waiver')) fail('OBT-ES-4-04', 'a withholding that applies has no exception');
      const rirpf = annex.national?.rirpf_withholding_bases;
      if (companyLetter && inForm('/withholding/es/basis') && Array.isArray(rirpf) && rirpf.includes(we.basis)) {
        fail('OBT-ES-4-06', say`a seller whose NIF starts with ${companyLetter} pays the corporate income tax, so ${we.basis}, a head of the IRPF, is not its basis (Orden EHA/451/2008 art. 3; LIS art. 7.1 a))`);
      }
    } else if (we.waiver !== undefined && inForm('/withholding/es/waiver')) {
      const irpf = annex.national?.irpf_withholding_waivers;
      if (!has(annex.withholding_waivers, we.waiver)) fail('OBT-ES-4-04', say`${we.waiver} is not an exception of the annex (RIRPF art. 75.3, art. 95.6.3.º; LIRPF art. 99.2; RIS art. 61)`);
      else if (companyLetter && Array.isArray(irpf) && irpf.includes(we.waiver)) {
        fail('OBT-ES-4-06', say`a seller whose NIF starts with ${companyLetter} pays the corporate income tax, so ${we.waiver} of the IRPF is not its exception (Orden EHA/451/2008 art. 3; LIS art. 7.1 a); RIS art. 61)`);
      }
    }
    if (inForm('/withholding/applies') && w.applies === false && we.basis && inForm('/withholding/es/basis')) fail('OBT-ES-4-02', 'no withholding, no basis');
    // 4-07: the payers Spanish law makes withhold (RIRPF art. 76.1 a) to c); RIS art. 62.1) have their seat or an
    // establishment in Spain. A payer with neither withholds only in a case `payer_case` names, from the annex's
    // `national.withholding_payer_cases`, each with the taxes it reaches: RIRPF art. 76.1 d) (the IRPF only: RIS art.
    // 62.1 has no such case), and an insurer of another EEA State under the freedom to provide services (RIRPF art.
    // 76.2 e); RIS art. 62.8; LIS art. 128.1). The foral regulations of the IRPF list both cases, and Navarra's corporate
    // income tax the insurer's, so a case holds with any `administration` (4-08) for the IRPF, and with ES-AEAT or
    // ES-HTN for the corporate income tax. With a Diputación Foral the check takes the State's insurer case for that
    // tax, as it takes the RIS heads (4-05: the Basque rules of that tax are not read). The check takes the case as
    // stated; it does not judge its facts.
    const payerCountry = claims.buyer?.establishment_country ?? claims.buyer?.country;
    const payerInSpain = claims.buyer?.country === 'ES' || claims.buyer?.establishment_country === 'ES';
    const payerKnown = inForm('/buyer/country') && inForm('/buyer/establishment_country');
    const payerCases = (annex.national?.withholding_payer_cases ?? {}) as Record<string, string[]>;
    const payerCase = inForm('/withholding/es/payer_case') ? we.payer_case : undefined;
    if (payerCase !== undefined) {
      const rirpf = annex.national?.rirpf_withholding_bases;
      if (!has(payerCases, payerCase)) fail('OBT-ES-4-07', say`${payerCase} is not a payer case of the annex (RIRPF art. 76.1 d) and 76.2 e); RIS art. 62.8; LIS art. 128.1)`);
      else if (!inForm('/withholding/applies')) { /* 5.1-12 */ } else if (w.applies !== true) fail('OBT-ES-4-07', 'no withholding, no payer case');
      else if (payerKnown && payerInSpain) fail('OBT-ES-4-07', say`a payer in Spain withholds under RIRPF art. 76.1 a) to c) or RIS art. 62.1, so it states no payer case (not ${payerCase})`);
      else if (inForm('/withholding/es/basis') && has(annex.withholding_bases, we.basis) && Array.isArray(rirpf)) {
        const tax = rirpf.includes(we.basis) ? 'irpf' : 'corporate_income_tax';
        if (!payerCases[payerCase as string].includes(tax)) fail('OBT-ES-4-07', say`${payerCase} is a case of the IRPF only (RIS art. 62.1 has none), and ${we.basis} is a head of the corporate income tax`);
      }
    }
    if (inForm('/withholding/applies') && w.applies === true && inForm('/withholding/es/basis') && we.basis !== undefined
      && payerKnown && !payerInSpain && payerCase === undefined) {
      fail('OBT-ES-4-07', say`a Spanish withholding needs a payer in Spain, not in ${payerCountry}, or the case of the law that makes a payer abroad withhold (payer_case)`);
    }
    // 4-08: `administration` names the administration whose law governs the withholding: the State, a Diputación Foral
    // or the Comunidad Foral de Navarra, as the buyer's facts or the place of leased goods decide (Concierto Económico
    // arts. 8.Uno, 9.Uno and 11.Uno; Convenio Económico arts. 11 to 13). A withholding that a buyer splits between the
    // State and Navarra is made under one law, that of the buyer's corporate income tax (Convenio Económico art. 12.1),
    // and names that law's administration. The annex's `national.withholding_administrations` gives each one the heads
    // and exceptions only its law has (`own`) and those of the State's that its law lacks (`lacks`). A head or an
    // exception that is one administration's own comes only with that administration; an administration takes none
    // that its law lacks. The check takes the administration as stated; it does not judge the facts that decide it.
    const administrations = (annex.national?.withholding_administrations ?? {}) as Record<string, { own: string[]; lacks: string[] }>;
    const administration = inForm('/withholding/es/administration') ? we.administration : undefined;
    const named = [
      ...(inForm('/withholding/es/basis') && typeof we.basis === 'string' ? [we.basis] : []),
      ...(inForm('/withholding/es/waiver') && typeof we.waiver === 'string' ? [we.waiver] : []),
    ];
    if (administration !== undefined) {
      if (!has(administrations, administration)) fail('OBT-ES-4-08', say`${administration} is not an administration of the annex (${Object.keys(administrations).join(', ')})`);
      else {
        if (inForm('/withholding/applies') && w.applies === false && inForm('/withholding/es/waiver') && we.waiver === undefined) fail('OBT-ES-4-08', 'no withholding and no exception, no administration');
        for (const code of named) if (administrations[administration as string].lacks.includes(code)) fail('OBT-ES-4-08', say`the law of ${administration} has no ${code}`);
      }
    }
    for (const code of named) {
      for (const [own, a] of Object.entries(administrations)) {
        if (a.own.includes(code) && administration !== own) fail('OBT-ES-4-08', say`${code} is in the law of ${own} only, so the withholding names ${own} as its administration`);
      }
    }
  }
}

/**
 * The German annex (obt-part7-de-annex.md) on every receipt (Part 3 OBT-RCP-4-04): a German place names no region
 * (3-02); a German act is cited by its code (3-03), in Germany's one form (3-08); a rate read from the list of UStG § 12
 * Abs. 2 cites its item (3-09); a receipt that another State governs (OBT-RCP-4-02) and that charges Germany's VAT
 * cites the article that sets the rate (3-11). A German entry's `ref` is 5.5-37's, read with Germany's form of a place
 * (3-10).
 */
function deRulesOnEveryReceipt(annex: ReceiptAnnex, governing: string | undefined, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const articleForm = new RegExp(annex.national_article_pattern, 'u');
  const listItem = new RegExp(annex.list_item_pattern, 'u');
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const region = d.place_of_supply?.region;
    if (d.place_of_supply?.country === 'DE' && region !== undefined && !annex.regions.includes(region)) fail('OBT-DE-3-02', say`decision ${i}: Germany has no region with rates of its own, so a German place names none (not ${region})`);
    for (const l of d.law ?? []) {
      if (typeof l.act === 'string' && l.act.startsWith('DE-') && !has(annex.national_acts, l.act)) fail('OBT-DE-3-03', say`decision ${i}: ${l.act} is not a German act code`);
      if (!has(annex.national_acts, l.act)) continue;
      // 3-08: a German article in one written form only, the short form of the tax offices' own texts.
      if (!articleForm.test(l.article)) fail('OBT-DE-3-08', say`decision ${i}: ${l.act} "${l.article}" is not in the annex's form (e.g. "3a Abs. 2", "4 Nr. 1 Buchst. a")`);
    }
    // 3-09: a rate read from the list of UStG § 12 Abs. 2 cites its item (OBT-RCP-5.5-19). A category with no rate
    // tier takes no rate basis at all: 5.5-19 refuses it.
    const basis = d.basis as { rate?: unknown } | undefined;
    if (d.place_of_supply?.country === 'DE' && RATED_CATEGORIES.has(d.vat_category as string) && typeof basis === 'object' && basis !== null && basis.rate === 'national_list_item'
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && listItem.test(String(l.article)))) {
      fail('OBT-DE-3-09', say`decision ${i}: a rate from the list of UStG § 12 Abs. 2 cites its item in law (e.g. "Anlage 2 Nr. 1 Buchst. c", "12 Abs. 2 Nr. 11")`);
    }
    // 3-11: on a receipt that another State governs (OBT-RCP-4-02: an OSS supply, whose State of identification
    // governs), Germany's VAT cites the article of the Umsatzsteuergesetz that sets its rate (OBT-RCP-5.5-18): the
    // general rate's article, or an item of the list. Another German article does not replace it. The seller's own
    // State does not decide it: a seller of another State that owes Germany's VAT outside the OSS is on a receipt
    // Germany governs (Directive Art. 219a(1)), where the rest of this annex holds. A rate that another provision sets
    // (`basis.rate` `national_provision`, such as the average rates of § 24 Abs. 1 Satz 1 for a farm) cites that
    // provision (5.5-19), and the rule reads no list of such provisions: it skips that decision, as PT-3-14 does.
    const generalRate = annex.general_rate_article;
    if (d.place_of_supply?.country === 'DE' && governing !== undefined && governing !== 'DE' && !ZERO_VAT.has(d.vat_category as string)
      && !(typeof basis === 'object' && basis !== null && basis.rate === 'national_provision')
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && (l.article === generalRate || listItem.test(String(l.article))))) {
      fail('OBT-DE-3-11', say`decision ${i}: Germany's VAT on a receipt that ${governing} governs cites the German article that sets the rate (UStG § ${generalRate}, or the item of the list of § 12 Abs. 2)`);
    }
  }
}

/** The categories of a decision placed in Germany that leave a Fiskalvertretung standing (OBT-DE-2-05): the tax-free
 * supplies (exempt, intra-Community, export) and a supply outside the scope. A reverse charge (AE) and the 0 % rate
 * of § 12 Abs. 3 (Z) are taxable supplies. */
const DE_FISKALVERTRETUNG_CATEGORIES: ReadonlySet<string> = new Set(['E', 'K', 'G', 'O']);

/** OBT-DE-2-03: the most a KB («Rechnung über Kleinbeträge») may be in all, in euro cents (UStDV § 33 Satz 1). */
const DE_SMALL_AMOUNT_MAX_CENTS = 25000n;

/**
 * A distance sale that UStG § 3c places: a distance sale of goods within the EU (§ 3c Abs. 1; Directive Art. 33(a)) that
 * the threshold does not keep in the seller's State (§ 3c Abs. 4; Art. 59c, `below_union_threshold`), or of goods
 * imported from a third country (§ 3c Abs. 2 and 3; Art. 33(b) and (c)).
 */
function placedBySection3c(d: Decision): boolean {
  const rule = d.place_of_supply?.rule;
  return rule === 'goods_distance_sale_imported' || (rule === 'goods_distance_sale_intra_eu' && d.place_of_supply?.below_union_threshold !== true);
}

/** The German annex (obt-part7-de-annex.md): OBT-DE-*, when Germany governs the receipt. */
function deAnnexRules(claims: Claims, annex: ReceiptAnnex, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const doc = claims.document ?? {};
  const de = claims.de ?? {};
  const kinds = annex.document_kinds;
  // Clause 2: the top block.
  for (const k of Object.keys(de)) if (!annex.block_members.top.includes(k) && inForm(`/de/${pointerPart(k)}`)) fail('OBT-DE-2-01', say`de.${k} is not a member of the German block`);
  if (!inForm('/de/kind')) { /* 5.1-12: the schema refused it */ } else if (!has(kinds, de.kind)) fail('OBT-DE-2-02', say`de.kind ${de.kind} is not a German document kind (${Object.keys(kinds).join(', ')})`);
  else if (inForm('/document/type') && !kinds[de.kind as string].includes(doc.type as string)) fail('OBT-DE-2-02', say`de.kind ${de.kind} does not fit document.type ${doc.type}`);
  // 2-03: a simplified invoice is a KB or an FA (UStDV §§ 33, 34), or an invoice of any kind whose every decision is the
  // small-business exemption of § 19 Abs. 1 (UStDV § 34a; UStAE 14.7a Abs. 1 Satz 1; Directive Art. 220a(1)(c)). One
  // way only: a KB may also carry every item of a full invoice. A KB is at most €250 in all («deren Gesamtbetrag 250 Euro
  // nicht übersteigt», UStDV § 33 Satz 1), read when the document is in euro: a receipt does not hold the gross in euro of
  // a document in another currency. A simplified invoice is never for a supply of §§ 3c, 6a or 13b (UStDV § 33 Satz 3;
  // Directive Art. 220a(2)). 5.1-12: a member the schema refused is not read, so the rule waits for it.
  const allDecisionsRead = inForm('/decisions') && decisions.every((_, i) => inForm(`/decisions/${i}`));
  if (inForm('/document/simplified') && doc.simplified === true) {
    const smallBusiness = allDecisionsRead && decisions.length > 0 && decisions.every((d) => d.scheme === 'sme');
    if (inForm('/de/kind') && allDecisionsRead && !smallBusiness && !(typeof de.kind === 'string' && annex.simplified_kinds.includes(de.kind))) {
      fail('OBT-DE-2-03', 'document.simplified true goes with a KB or an FA, or with an invoice whose every decision is the small-business exemption (sme)');
    }
    for (const [i, d] of decisions.entries()) {
      if (!inForm(`/decisions/${i}`)) continue;
      const barred = d.vat_category === 'K' ? 'an intra-Community supply (K, § 6a)'
        : d.vat_category === 'AE' ? 'a supply whose customer is liable (AE, § 13b)'
          : placedBySection3c(d) ? 'a distance sale that § 3c places' : undefined;
      if (barred !== undefined) fail('OBT-DE-2-03', `decision ${i}: ${barred} is never on a simplified invoice (UStDV § 33 Satz 3; Directive Art. 220a(2))`);
    }
  }
  if (inForm('/de/kind') && de.kind === 'KB' && inForm('/document/currency') && inForm('/document/gross') && doc.currency === annex.national_currency
    && isMoney(doc.gross) && cents(doc.gross) > DE_SMALL_AMOUNT_MAX_CENTS) {
    fail('OBT-DE-2-03', say`a KB is an invoice whose gross is at most €250.00 (UStDV § 33 Satz 1), not €${doc.gross}`);
  }
  // 2-06: the self-billed document is the «Gutschrift» (UStG § 14 Abs. 2 Satz 5), whose mention is «Gutschrift» (§ 14
  // Abs. 4 Satz 1 Nr. 10), and a Gutschrift is self-billed: GS if and only if document.self_billed. A correction the
  // customer issues to its own Gutschrift is one too (UStAE 14.11 Abs. 2 Satz 1: only the issuer corrects an invoice),
  // and so is the customer's correction of the seller's e-invoice (Satz 7); a seller's own Stornierung or
  // Korrektur, though people call it «Gutschrift», is «keine Gutschrift» (UStAE 14.3 Abs. 2 Satz 5): a BE.
  if (inForm('/de/kind') && inForm('/document/self_billed')) {
    const gutschrift = de.kind === 'GS';
    if (gutschrift && doc.self_billed !== true) fail('OBT-DE-2-06', 'de.kind GS is a self-billed document (UStG § 14 Abs. 2 Satz 5), so document.self_billed is true');
    else if (!gutschrift && doc.self_billed === true) fail('OBT-DE-2-06', say`a self-billed document is a «Gutschrift» (UStG § 14 Abs. 4 Satz 1 Nr. 10), so de.kind is GS, not ${de.kind}`);
  }
  // 2-04: a German seller whose document does not state its VAT identification number has its tax number in
  // seller.tax_id, in ELSTER's 13-digit form (UStG § 14 Abs. 4 Satz 1 Nr. 2; Annex C). Another country's number: no rule.
  const taxId = inForm('/seller/tax_id') ? claims.seller?.tax_id : undefined;
  const steuernummer = annex.national?.steuernummer_pattern;
  if (typeof taxId === 'string' && taxId.slice(0, 2) === 'DE' && inForm('/seller/vat_id_on_document') && claims.seller?.vat_id_on_document === false
    && typeof steuernummer === 'string' && !new RegExp(steuernummer, 'u').test(taxId)) {
    fail('OBT-DE-2-04', say`the document does not state the seller's VAT identification number, so seller.tax_id is its tax number: DE and 13 digits, the fifth 0 (not ${taxId})`);
  }
  // 2-05: only a business that makes nothing but tax-free supplies in Germany, and deducts no input VAT, may have a
  // Fiskalvertreter (UStG § 22a Abs. 1); a taxable supply in Germany ends the Fiskalvertretung (UStAE 22a.1 Abs. 4
  // Satz 4). So a receipt that names one has no decision placed in Germany that is a taxable supply: each is exempt
  // (E), an intra-Community supply (K), an export (G) or outside the scope (O). A margin scheme is written E with its
  // VATEX code, yet it taxes the margin (§ 25 Abs. 3, § 25a Abs. 3): a taxable supply too.
  if (claims.seller?.tax_representative !== undefined && inForm('/seller/tax_representative')) {
    for (const [i, d] of decisions.entries()) {
      if (!inForm(`/decisions/${i}`) || d.place_of_supply?.country !== 'DE') continue;
      const margin = d.scheme === 'margin_scheme' || (typeof d.vatex === 'string' && has(annex.margin_scheme_mentions, d.vatex));
      if (DE_FISKALVERTRETUNG_CATEGORIES.has(d.vat_category as string) && !margin) continue;
      fail('OBT-DE-2-05', say`decision ${i}: ${margin ? 'a margin scheme' : `category ${d.vat_category}`} is a taxable supply in Germany, and only a business whose supplies in Germany are all tax-free may have a Fiskalvertreter (UStG § 22a Abs. 1), so the receipt names no seller.tax_representative`);
    }
  }
  // Clause 3: the block of a decision.
  const fold = (x: string): string => x.normalize('NFC').toLocaleLowerCase('de').replace(/\s+/g, ' ').trim();
  const marginWords = annex.margin_scheme_mentions;
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const dd = d.de ?? {};
    for (const k of Object.keys(dd)) if (!annex.block_members.decision.includes(k)) fail('OBT-DE-3-01', say`decision ${i}: de.${k} is not a member`);
    // 3-07: a mention holds the words the law fixes, capital letters aside: a customer who is liable (UStG § 14a Abs. 1
    // and 5), a margin scheme by its VATEX code (§ 14a Abs. 6). An exemption has no fixed words (§ 14 Abs. 4 Satz 1 Nr. 8).
    if (typeof dd.mention === 'string') {
      const fixed = [
        ...(d.vat_category === 'AE' ? [annex.customer_liable_mention] : []),
        ...(typeof d.vatex === 'string' && has(marginWords, d.vatex) ? [marginWords[d.vatex]] : []),
      ];
      for (const words of fixed) if (!fold(dd.mention).includes(fold(words))) fail('OBT-DE-3-07', say`decision ${i}: the mention holds "${words}"`);
    }
  }
}

/**
 * Part 7-DE clause 4, Germany's withholding: the rules of a `de` block, or of a payer in Germany with no block
 * (OBT-RCP-5.6-05: the withholding follows the payer's State, whatever State governs the receipt).
 */
function deWithholdingRules(claims: Claims, annex: ReceiptAnnex, inForm: InForm, fail: (id: string, text: string) => void): void {
  // Clause 4: no withholding in version 0, so the block of `withholding` has no member.
  const w = claims.withholding;
  if (w) for (const k of Object.keys(w.de ?? {})) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/de/${pointerPart(k)}`)) fail('OBT-DE-4-01', say`withholding.de.${k} is not a member`);
}

/** OBT-FR-2-03: the most a simplified invoice's net may be, in euro cents (CGI annexe II, art. 242 nonies A, II). */
const FR_SIMPLIFIED_NET_MAX_CENTS = 15000n;

/**
 * Annex FR, Annex C (`national.recodification`): the day France's VAT law moves from the CGI to the CIBS (ordonnance n°
 * 2025-1247, art. 9), the CIBS's act code and the article that gives the general rate's level (CIBS art. L. 213-151).
 */
type FrRecodification = { from: string; act: string; general_rate_article: string };
function frRecodificationOf(annex: ReceiptAnnex): FrRecodification | undefined {
  const r = annex.national?.recodification as Partial<FrRecodification> | undefined;
  return r && typeof r.from === 'string' && typeof r.act === 'string' && typeof r.general_rate_article === 'string' ? (r as FrRecodification) : undefined;
}

/**
 * The French annex's rules that hold on every receipt (OBT-RCP-4-04; obt-part7-fr-annex.md): a decision placed in France
 * that charges French VAT names its region, and any French region is mainland or Corsica (OBT-FR-3-02); a French act is
 * one of the annex's codes (3-03), its article in the annex's form (3-08); a rate read from the CGI's reduced-rate
 * articles cites its item (3-09); a receipt that another State governs (OBT-RCP-4-02) and that charges France's VAT
 * cites the article that sets the rate (3-11). A French entry's `ref` is 5.5-37's, read with France's form of a place
 * (3-10).
 */
function frRulesOnEveryReceipt(annex: ReceiptAnnex, governing: string | undefined, taxPointRead: { waits: boolean; day?: string }, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const articleForm = new RegExp(annex.national_article_pattern, 'u');
  const listItem = new RegExp(annex.list_item_pattern, 'u');
  // 3-09, 3-11: the tax point decides the code. The CGI's VAT articles are in force to 31 December 2026, the CIBS from
  // 1 January 2027 (Annex C, `national.recodification`). A receipt with no tax point may cite either; a tax point out of
  // its form is not read, so both rules wait (5.1-12).
  const taxPoint = taxPointRead.day;
  const recodification = frRecodificationOf(annex);
  const cgiInForce = recodification === undefined || taxPoint === undefined || taxPoint < recodification.from;
  const cibsInForce = recodification !== undefined && (taxPoint === undefined || taxPoint >= recodification.from);
  const inForceWords = recodification === undefined ? `under ${annex.list_item_act}`
    : taxPoint === undefined ? `under ${annex.list_item_act} to ${recodification.from}, under ${recodification.act} from that day`
      : cgiInForce ? `under ${annex.list_item_act} for a tax point before ${recodification.from}` : `under ${recodification.act} for a tax point from ${recodification.from}`;
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const placed = d.place_of_supply?.country === 'FR';
    const chargesVat = !ZERO_VAT.has(d.vat_category as string);
    // 3-02: Corsica has rates of its own (CGI art. 297); a decision with no VAT has no rate, so its region is optional.
    const region = d.place_of_supply?.region;
    if (placed && region !== undefined && !annex.regions.includes(region)) fail('OBT-FR-3-02', say`decision ${i}: a French region is ${annex.regions.join(' or ')}, not ${region}`);
    else if (placed && region === undefined && chargesVat) fail('OBT-FR-3-02', say`decision ${i}: a French place that charges French VAT names its region (${annex.regions.join(' or ')})`);
    const law = Array.isArray(d.law) ? d.law : [];
    for (const l of law) {
      if (typeof l.act === 'string' && l.act.startsWith('FR-') && !has(annex.national_acts, l.act)) fail('OBT-FR-3-03', say`decision ${i}: ${l.act} is not a French act code`);
      if (!has(annex.national_acts, l.act)) continue;
      // 3-08: a French article in one written form only, the form in which French law cites its articles.
      if (!articleForm.test(l.article)) fail('OBT-FR-3-08', say`decision ${i}: ${l.act} "${l.article}" is not in the annex's form (e.g. "297, I, 1, 5°")`);
    }
    // 3-09: a rate read from a list of reduced rates cites its item (OBT-RCP-5.5-19): to 31 December 2026 a place of
    // the CGI's reduced-rate articles; from 1 January 2027 a place of the CIBS, until the rows of its tables are read.
    const basis = d.basis as { rate?: unknown } | undefined;
    const listItemRate = typeof basis === 'object' && basis !== null && basis.rate === 'national_list_item';
    const citesCgiItem = cgiInForce && law.some((l) => l.act === annex.list_item_act && listItem.test(String(l.article)));
    const citesCibsItem = cibsInForce && law.some((l) => l.act === recodification?.act);
    if (placed && listItemRate && !taxPointRead.waits && !citesCgiItem && !citesCibsItem) {
      fail('OBT-FR-3-09', say`decision ${i}: a reduced rate from a list cites its item in law, ${inForceWords} (e.g. ${cgiInForce ? '"279, b quater"' : '"L. 213-219"'})`);
    }
    // 3-11: on a receipt that another State governs (OBT-RCP-4-02: an OSS supply, whose State of identification
    // governs), France's VAT cites the article that sets its rate (OBT-RCP-5.5-18): the general rate's article (CGI art.
    // 278 to 31 December 2026, CIBS art. L. 213-151 from 1 January 2027), or the item of a reduced rate (3-09). Another
    // French article does not replace it. The seller's own State does not decide it: a seller of another State that owes
    // France's VAT outside the OSS is on a receipt France governs (Directive Art. 219a(1)), where the rest of this annex
    // holds. A rate another provision sets (`national_provision`) is not read: 5.5-19 makes the decision cite that
    // provision, and the checker reads no list of them (from 1 January 2027 Corsica's particular rates, CIBS art.
    // L. 213-150, 2°, whose levels are in the CIBS's rows, not in the table of L. 213-151).
    const provisionRate = typeof basis === 'object' && basis !== null && basis.rate === 'national_provision';
    const generalRate = annex.general_rate_article;
    const citesCgiRate = cgiInForce && law.some((l) => l.act === annex.list_item_act && (l.article === generalRate || listItem.test(String(l.article))));
    const citesCibsRate = cibsInForce && (law.some((l) => l.act === recodification?.act && l.article === recodification?.general_rate_article) || (listItemRate && citesCibsItem));
    if (placed && governing !== undefined && governing !== 'FR' && chargesVat && !provisionRate && !taxPointRead.waits && !citesCgiRate && !citesCibsRate) {
      const article = cgiInForce && !cibsInForce ? `CGI art. ${generalRate}` : cibsInForce && !cgiInForce ? `CIBS art. ${recodification?.general_rate_article}` : `CGI art. ${generalRate} or CIBS art. ${recodification?.general_rate_article}`;
      fail('OBT-FR-3-11', say`decision ${i}: France's VAT on a receipt that ${governing} governs cites the French article that sets the rate, ${inForceWords} (${article}, or the item of a reduced rate)`);
    }
  }
}

/** The French annex (obt-part7-fr-annex.md): OBT-FR-*, when France governs the receipt. */
function frAnnexRules(claims: Claims, annex: ReceiptAnnex, decisions: Decision[], inForm: InForm, fail: (id: string, text: string) => void): void {
  const doc = claims.document ?? {};
  const fr = claims.fr ?? {};
  // Clause 2: the top block holds no member in version 0.
  for (const k of Object.keys(fr)) if (!annex.block_members.top.includes(k) && inForm(`/fr/${pointerPart(k)}`)) fail('OBT-FR-2-01', say`fr.${k} is not a member of the French block`);
  // 2-02: the UNTDID 1001 codes a French e-invoice may take that version 0 holds (the DGFiP's rule G1.01): 380, 381, 386.
  const typeKnown = inForm('/document/type') && has(annex.document_kinds, doc.type);
  if (inForm('/document/type') && !typeKnown) fail('OBT-FR-2-02', say`document.type ${doc.type} is not ${Object.keys(annex.document_kinds).join(', ')}`);
  // 2-03: a simplified invoice is a 380, 381 or 386 at most €150 net, of the franchise en base, or a credit note that
  // names the invoice it changes (CGI art. 289, I, 5); never with an intra-Community supply exempt under CGI art. 262
  // ter, I (CGI annexe II, art. 242 nonies A, II, b).
  if (inForm('/document/simplified') && doc.simplified === true) {
    if (typeKnown && !annex.simplified_kinds.includes(doc.type as string)) fail('OBT-FR-2-03', say`a simplified invoice is of the kind ${annex.simplified_kinds.join(' or ')}, not ${doc.type}`);
    // A document in another currency: its net in euro is not on the receipt, so only the franchise, or a credit note that
    // names its invoice, makes it simplified. 5.1-12: a member the schema refused is not read, so the rule waits for it.
    const read = ['/decisions', '/document/currency', '/document/net', '/document/type', '/document/preceding'];
    if (read.every((at) => inForm(at)) && decisions.every((_, i) => inForm(`/decisions/${i}`))) {
      const franchise = decisions.length > 0 && decisions.every((d) => d.scheme === 'sme');
      const small = doc.currency === annex.national_currency && isMoney(doc.net) && cents(doc.net) <= FR_SIMPLIFIED_NET_MAX_CENTS;
      const amends = doc.type === '381' && Array.isArray(doc.preceding) && doc.preceding.length > 0;
      if (!franchise && !small && !amends) fail('OBT-FR-2-03', 'a simplified invoice is at most €150 net in euro, every decision is the franchise en base (sme), or it is a credit note (381) that names the invoice it changes');
    }
    for (const [i, d] of decisions.entries()) {
      if (inForm(`/decisions/${i}`) && d.vatex === 'VATEX-EU-IC') fail('OBT-FR-2-03', say`decision ${i}: an intra-Community supply (VATEX-EU-IC) is never on a simplified invoice (CGI annexe II, art. 242 nonies A, II, b)`);
    }
  }
  // 2-04: each report goes to the DGFiP.
  for (const [i, r] of (Array.isArray(claims.report) ? claims.report : []).entries()) {
    if (inForm(`/report/${i}`) && r.to !== annex.report_authority) fail('OBT-FR-2-04', say`report ${i}: to must be ${annex.report_authority}`);
  }
  // Clause 3: the block of a decision.
  const fold = (x: string): string => x.normalize('NFC').replace(/\u2019/g, "'").toLocaleLowerCase('fr').replace(/\s+/g, ' ').trim();
  const marginWords = annex.margin_scheme_mentions;
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const df = d.fr ?? {};
    for (const k of Object.keys(df)) if (!annex.block_members.decision.includes(k)) fail('OBT-FR-3-01', say`decision ${i}: fr.${k} is not a member`);
    // 3-05: a credit note net of tax (VATEX-FR-CNWVAT) is a credit note (the DGFiP's rule G6.21).
    if (d.vatex === 'VATEX-FR-CNWVAT' && inForm('/document/type') && doc.type !== '381') fail('OBT-FR-3-05', say`decision ${i}: VATEX-FR-CNWVAT is on a credit note (381), not ${doc.type}`);
    // 3-07: a mention holds the words the law fixes, capital letters aside: a customer who is liable (CGI annexe II,
    // art. 242 nonies A, I, 13°), a margin scheme by its VATEX code (15° and 16°). An exemption has no fixed words (12°),
    // and the franchise en base has three ways (BOI-TVA-DECLA-40-10-20, § 50), so none is fixed.
    if (typeof df.mention === 'string') {
      const fixed = [
        ...(d.vat_category === 'AE' ? [annex.customer_liable_mention] : []),
        ...(typeof d.vatex === 'string' && has(marginWords, d.vatex) ? [marginWords[d.vatex]] : []),
      ];
      for (const words of fixed) if (!fold(df.mention).includes(fold(words))) fail('OBT-FR-3-07', say`decision ${i}: the mention holds "${words}"`);
    }
  }
}

/**
 * Part 7-FR clause 4, France's withholding: the rules of a `fr` block, or of a payer in France with no block
 * (OBT-RCP-5.6-05: the withholding follows the payer's State, whatever State governs the receipt).
 */
function frWithholdingRules(claims: Claims, annex: ReceiptAnnex, inForm: InForm, fail: (id: string, text: string) => void): void {
  // Clause 4: no withholding in version 0, so the block of `withholding` has no member.
  const wf = claims.withholding?.fr ?? {};
  for (const k of Object.keys(wf)) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/fr/${pointerPart(k)}`)) fail('OBT-FR-4-01', say`withholding.fr.${k} is not a member`);
}
