/** The receipt's data rules (Annex A.1, clause 5, the country annex), bundled from packages/receipt-rules. */
export function checkReceiptClaims(claims: unknown): { ok: boolean; failures: string[] };
export const RECEIPT_ANNEXES: Readonly<Record<string, unknown>>;
export const ZERO_VAT_CATEGORIES: ReadonlySet<string>;
/** The liability bases of AE whose customer need not be a taxable person (OBT-RCP-5.4-04): Directive 2006/112/EC Arts. 194, 195, 197, 198 and 395. An issuer can refuse by it before it signs. */
export const ANY_CUSTOMER_BASES: ReadonlySet<string>;
/** The EU digital reporting at issue (OBT-RCP-5.8-06, 5.8-07): its regime word, and the day it applies from (Directive (EU) 2025/516 Art. 6(5)). */
export const EU_DIGITAL_REPORTING: 'EU-DRR';
export const EU_DIGITAL_REPORTING_FROM: '2030-07-01';
/** The day the facilitation service of Directive 2006/112/EC Art. 46a applies from (OBT-RCP-5.5-38; Directive (EU) 2025/516 Art. 6(3)). */
export const FACILITATION_SERVICE_FROM: '2028-07-01';
/** The last day of call-off stock, Directive 2006/112/EC Art. 17a(8) (OBT-RCP-5.5-39). */
export const CALL_OFF_STOCK_UNTIL: '2029-06-30';
/** The condition word of a decision whose exemption rests on the recapitulative statement (OBT-RCP-5.5-28, Art. 138(1a)). */
export const RECAPITULATIVE_STATEMENT_PENDING: 'recapitulative_statement_pending';
/** The Directive provision whose exemption Art. 138(1a) conditions, as a receipt's `law` writes it. */
export const RECAPITULATIVE_STATEMENT_ARTICLE: '138(1)';
/** Whether a decision's `law` cites Directive Art. 138(1), so its exemption rests on the recapitulative statement (5.5-28). */
export function owesRecapitulativeStatement(law: ReadonlyArray<{ act: string; article: string }>): boolean;
/** The condition word of a credit note's decision that waits for the buyer's acknowledgement of the correction, or the refund of its tax (OBT-RCP-5.5-28; Directive Art. 90(1)). */
export const BUYER_ACKNOWLEDGEMENT_PENDING: 'buyer_acknowledgement_pending';
/** The check that the issuer held that proof at issue (OBT-RCP-5.7-19): `acknowledged` or `reimbursed`. */
export const BUYER_ACKNOWLEDGED_CORRECTION: 'buyer_acknowledged_correction';
/** The check that the issuer holds the prior self-billing agreement (OBT-RCP-5.7-20; Directive Art. 224): `valid`. */
export const SELF_BILLING_AGREEMENT: 'self_billing_agreement';
/** The check that the issuer held, at issue, the seller's acceptance of the self-billed document (OBT-RCP-5.7-21): `accepted`. */
export const SELLER_ACCEPTED_INVOICE: 'seller_accepted_invoice';
/** The one `document.type` that is no UNTDID 1001 code (OBT-RCP-5.3-24): a document that records only the payment of documents already issued, where the governing State's annex maps a kind to it (5.3-25). */
export const PAYMENT_DOCUMENT: 'payment_document';
/** Whether a decision may wait for the buyer's acknowledgement (5.5-28): a credit note (381) that is not self-billed, VAT not 0.00, the supplier liable. */
export function correctionMayWaitForTheBuyer(documentType: unknown, d: { vat?: string; liability?: { who?: string } }, selfBilled?: boolean): boolean;
/** Part 3 Annex A.4: the Member States, by their ISO 3166-1 alpha-2 codes (Greece GR). */
export const UNION_MEMBER_STATES: ReadonlySet<string>;
/** Part 3 Annex A.4: Northern Ireland, which the Union's VAT law treats as a Member State for goods (Directive Art. 215). */
export const NORTHERN_IRELAND: 'XI';
/** Annex A.4: a Member State, or Northern Ireland. */
export function isUnionState(country: unknown): boolean;
/** What OBT-RCP-4-02 reads of a decision. */
export interface GoverningDecision { vat_category?: string; treatment?: string; scheme?: string; liability?: { who?: string }; place_of_supply?: { country?: string; rule?: string } }
/** OBT-RCP-4-02: the State whose invoicing rules govern a decision (Directive Art. 219a), and why; undefined under a special scheme (the State of identification). `selfBilled` (5.3-23): a customer that owes the VAT and issues the invoice leaves it with the place (Art. 219a(2)(a)(i)); so does a seller established outside the Union (Annex A.4; Northern Ireland only for goods, by `place_of_supply.rule`). */
export function governingStateOfDecision(sellerCountry: string, d: GoverningDecision, selfBilled?: boolean): { state: string; why: string } | undefined;
/** OBT-RCP-4-02: the States whose invoicing rules the decisions name, each once. One document has one. */
export function governingStatesOf(sellerCountry: string, decisions: readonly GoverningDecision[], selfBilled?: boolean): string[];
/** OBT-RCP-5.5-36: the points of Directive Annex III, in the Annex's order (point 14 deleted). */
export const ANNEX_III_POINTS: readonly string[];
/** OBT-RCP-5.5-36: the Directive's articles that let a State reduce the rate of a supply outside Annex III. */
export const REDUCED_RATE_ARTICLES: readonly string[];
/** Whether a Directive article names a provision that lets a State reduce a rate (OBT-RCP-5.5-36). */
export function isReducedRateBasis(article: string): boolean;
