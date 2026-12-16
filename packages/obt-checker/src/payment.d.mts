import type { SubtleCrypto } from './webCrypto.mjs';
// EXPERIMENTAL: The check of a payment note (Part 11 clause 7.3, version 1, draft): one side's signed word on money of a deal. See payment.mjs.
import type { GotSigner } from './got.mjs';

/**
 * An agreement that the checker's record holds: the step digest of the step that made it, and the key digests of its two sides.
 * @experimental
 */
export interface HeldAgreement { step: string; seller: string; buyer: string }
/** @experimental */
export interface PaymentCheckOptions {
  signer?: GotSigner;
  /** The agreements that the record holds. Leave it out for a third party that holds no record: `notChecked` names the row. */
  agreements?: HeldAgreement[];
  /** Groups of key digests that the checker's own record names as one business (8.7-06): a side that renewed its key is still that side. */
  sameBusiness?: string[][];
  subtle?: SubtleCrypto;
}
/** @experimental */
export type PaymentCode = 'ok' | 'not_compact' | 'bad_base64url' | 'not_json' | 'bad_header' | 'bad_payload'
  | 'no_key' | 'wrong_key' | 'no_permit' | 'wrong_permit' | 'permit_of_another' | 'act_not_permitted' | 'bad_signature' | 'no_agreement' | 'wrong_side';
/**
 * The members of a payment note (the table of 7.3).
 * @experimental
 */
export interface PaymentNote {
  said: 'sent' | 'taken'; back?: true; agreement: string; means: 'card' | 'bank_transfer' | 'direct_debit' | 'token';
  amount?: string; currency?: string; asset?: string; units?: string; withheld?: string;
  rail_ref: string; refund_to?: string; at: number; from: string; to: string; permit?: string;
}
/** @experimental */
export type PaymentCheckResult =
  | { ok: true; code: 'ok'; payload: PaymentNote; complete: boolean; notChecked: Array<'agreement'> }
  | { ok: false; code: Exclude<PaymentCode, 'ok'>; rule: string; detail: string };
/** @experimental */
export const PAYMENT_TYP: 'obt-payment+jwt';
/**
 * The act that lets a permit's key sign a `sent` payment note (Part 2 act 11). A `taken` note takes the act `got`.
 * @experimental
 */
export const PAY_ACT: 'pay';
/**
 * Each code with the row of Part 11 clause 7.3 it comes from; `ok` has none.
 * @experimental
 */
export const PAYMENT_CODES: Readonly<Record<PaymentCode, string | null>>;
/**
 * It states; it proves no payment. The check reads no rail, and holds no amount to the agreed terms (7-23).
 * @experimental
 */
export function checkPayment(note: unknown, options?: PaymentCheckOptions): Promise<PaymentCheckResult>;
