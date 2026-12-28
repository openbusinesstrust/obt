/**
 * WHAT THE SHARED RECEIPT RULES (`receiptCheck.ts`) AND EACH COUNTRY'S FILE (`countries/<cc>.ts`) BOTH READ: the form of a
 * country annex, the claims as the rules read them, and the few readings and words that a rule of either side needs.
 * `receiptCheck.ts` gives out the public names of this file, so a caller imports them from there.
 *
 * No rule of one country is here, and no import of a country's file: a country's file imports this one.
 */
import type { InForm } from './formGate.js';

/** One exemption code of a country annex: AT's mention(s), the category each goes with (and its VATEX, or null). */
export interface AnnexExemptionCode {
  mentions: string[];
  categories: Record<string, string | null>;
  applies_from?: string;
}

/** A country annex (Part 7), machine-readable. `countries/index.ts` lists the countries that have one. */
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

// --- the claims, as far as the cross-member rules read them (the schema decides the rest). A country's own block (`pt`,
// `es`, ...: at the top level, in a decision, in `withholding`) is typed in that country's file (countries/), never here.

export interface Party {
  country?: string;
  /** Its tax number with the country's prefix (`ESB12345678`). */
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
export interface Decision {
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
  /** Part 3 clause 5.5's treatment word (`taxable`, `zero_rated_credit`, `exempt_no_credit`, ...). */
  treatment?: string;
  basis?: { rate?: string; facts?: Array<{ kind: string; source: string }> };
  place_of_supply?: { country?: string; region?: string; rule?: string; below_union_threshold?: boolean; location_evidence?: unknown };
  law?: Array<{ act: string; article: string; reading?: string; consolidation?: string; ref?: string }>;
  conditions?: string[];
  /** A new means of transport's characteristics (OBT-RCP-5.5-40): its kind, first entry into service, and use. */
  means_of_transport?: { kind?: string; first_entry_into_service?: string; km?: number; hours?: number };
}
export interface Claims {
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
  withholding?: { applies?: boolean; rate?: string };
}

/**
 * The EU digital reporting at issue (OBT-RCP-5.8-06, 5.8-07): Directive 2006/112/EC Arts. 262 and 263 as Directive (EU)
 * 2025/516 Art. 5 replaces them, "with effect from 1 July 2030"; its Art. 6(5): "They shall apply those measures from
 * 1 July 2030." (CELEX 32025L0516).
 */
export const EU_DIGITAL_REPORTING = 'EU-DRR';
export const EU_DIGITAL_REPORTING_FROM = '2030-07-01';

const MONEY = /^-?\d+\.\d{2}$/;
export const isMoney = (m: unknown): m is string => typeof m === 'string' && MONEY.test(m);
export function cents(m: string): bigint {
  const neg = m.startsWith('-');
  const [i, f] = (neg ? m.slice(1) : m).split('.');
  return (neg ? -1n : 1n) * (BigInt(i) * 100n + BigInt(f));
}
/** The EN 16931 categories that carry no VAT (OBT-RCP-5.5-05). One list: the claims builder reads it too. */
export const ZERO_VAT_CATEGORIES: ReadonlySet<string> = new Set(['Z', 'E', 'AE', 'K', 'G', 'O']);
export const ZERO_VAT = ZERO_VAT_CATEGORIES;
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
/** The categories whose rate is read from a tier (OBT-RCP-5.5-19): every other one takes its zero from the treatment, the liability or the margin scheme. */
export const RATED_CATEGORIES: ReadonlySet<string> = new Set(['S', 'L', 'M']);
export const has = (o: object, k: unknown): boolean => typeof k === 'string' && Object.hasOwn(o, k);

/**
 * The receipt's own tax point: `chargeable_date`, else `supply_date`, else the end of `supply_period`. The first of the
 * three that is there decides. One that is there out of its form leaves the tax point unread, and a rule that needs it
 * is silent (5.5-38, 5.5-39; Annex FR's 3-09 and 3-11).
 */
export function readTaxPoint(doc: NonNullable<Claims['document']>, inForm: InForm): { waits: boolean; day?: string } {
  for (const [day, at] of [[doc.chargeable_date, '/document/chargeable_date'], [doc.supply_date, '/document/supply_date'], [doc.supply_period?.end, '/document/supply_period/end']] as const) {
    // 5.1-12: the member that gives the day is out of its form, so a rule that reads the day waits.
    if (!inForm(at)) return { waits: true };
    if (typeof day === 'string') return { waits: false, day };
  }
  return { waits: false };
}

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
 * OBT-RCP-5.3-24: the one `document.type` that is no UNTDID 1001 code. A document that records only the payment of
 * documents already issued and bills no supply, where the governing State's invoicing rules make it a document of their
 * own (5.3-25; Portugal: RC and RG). EN 16931 has no payment document. A document that bills a supply is an invoice
 * whatever its name.
 */
export const PAYMENT_DOCUMENT = 'payment_document';
