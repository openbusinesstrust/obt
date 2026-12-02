/** The receipt's data rules (Annex A.1, clause 5, the country annex), bundled from the server's one module. */
export function checkReceiptClaims(claims: unknown): { ok: boolean; failures: string[] };
export const RECEIPT_ANNEXES: Readonly<Record<string, unknown>>;
export const ZERO_VAT_CATEGORIES: ReadonlySet<string>;
