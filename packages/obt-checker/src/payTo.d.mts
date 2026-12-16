import type { SubtleCrypto } from './webCrypto.mjs';
// EXPERIMENTAL: To which account may the buyer's software send, or lock, a token payment of a deal (OBT-TRM-8.3-07)? See payTo.mjs.
import type { DealState } from './deal.mjs';
/** @experimental */
export type PayToCode = 'ok' | 'not_the_buyer' | 'no_agreement' | 'no_token_entry' | 'pay_to_not_by_holder';
/** @experimental */
export type PayToResult =
  | {
    ok: true; code: 'ok';
    /** Always `made`: an agreement that the record cannot decide is `no_agreement` (a version 1 deal, 7-12). */
    agreement: 'made';
    /** The token entries of the agreed terms that the seller's holder key signed, each with the first step that carries it. */
    entries: Array<{ asset: string; pay_to: string; signedIn: string }>;
    /** The token entries of the agreed terms that no step of the holder key carries. Do not pay them. */
    notByHolder: Array<{ asset: string; pay_to: string }>;
  }
  | { ok: false; code: Exclude<PayToCode, 'ok'>; detail: string };
/** @experimental */
export const PAY_TO_CODES: readonly PayToCode[];
/** @experimental */
export function tokenPayTo(state: DealState): PayToResult;
/**
 * DRAFT, version 1 (OBT-TRM-8.3-10): a bank account that the agreed terms name by its digest.
 * @experimental
 */
export type BankPayToCode = 'ok' | 'not_the_buyer' | 'no_agreement' | 'no_account_entry' | 'account_not_by_holder' | 'account_differs';
/** @experimental */
export type BankPayToResult =
  | { ok: true; code: 'ok'; agreement: 'made'; /** The IBAN in its electronic form: the text that the digest is of. */ account: string; entry: { account_salt: string; account_digest: string; signedIn: string } }
  | { ok: false; code: Exclude<BankPayToCode, 'ok'>; detail: string };
/** @experimental */
export const BANK_PAY_TO_CODES: readonly BankPayToCode[];
/**
 * The electronic form of an IBAN (no spaces, upper case), or null when the text is no IBAN by its form and its check digits.
 * @experimental
 */
export function ibanOf(text: unknown): string | null;
/**
 * The `account_digest` of an IBAN for an entry's `account_salt`; null when `iban` is no IBAN. A salt not in its form is a TypeError.
 * @experimental
 */
export function accountDigestOf(salt: string, iban: unknown, subtle?: SubtleCrypto): Promise<string | null>;
/**
 * May the buyer's software send a bank transfer of the deal to `account` (an IBAN as it read it)?
 * @experimental
 */
export function bankPayTo(state: DealState, account: unknown, subtle?: SubtleCrypto): Promise<BankPayToResult>;
