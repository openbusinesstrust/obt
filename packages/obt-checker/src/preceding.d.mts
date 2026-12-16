// EXPERIMENTAL: A note's receipt and the receipt of the document it corrects, checked together (OBT Part 6 OBT-CHK-5.4-01). See preceding.mjs.
/** @experimental */
export type PrecedingCode = 'ok' | 'preceding_absent' | 'preceding_mismatch';
/** @experimental */
export type PrecedingResult =
  | { ok: true; code: 'ok'; entry: { number: string; issue_date: string; address: string } }
  | { ok: false; code: Exclude<PrecedingCode, 'ok'>; detail: string };
/** @experimental */
export const PRECEDING_CODES: readonly PrecedingCode[];
/**
 * `note`: the claims of a credit or debit note's receipt. `preceding`: the claims of the receipt at an address that one
 * of the note's `preceding` entries gives. Both as the checker read them after its own check of each receipt. It checks
 * no seal, no status and no time.
 * @experimental
 */
export function checkPreceding(note: Record<string, unknown>, preceding: Record<string, unknown>): PrecedingResult;
