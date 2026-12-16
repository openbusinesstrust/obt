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
/** OBT-RCP-5.5-36: the points of Directive Annex III, in the Annex's order (point 14 deleted). */
export const ANNEX_III_POINTS: readonly string[];
/** OBT-RCP-5.5-36: the Directive's articles that let a State reduce the rate of a supply outside Annex III. */
export const REDUCED_RATE_ARTICLES: readonly string[];
/** Whether a Directive article names a provision that lets a State reduce a rate (OBT-RCP-5.5-36). */
export function isReducedRateBasis(article: string): boolean;
