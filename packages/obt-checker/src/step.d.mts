/** The check of a deal step (OBT Part 11 clause 9). See step.mjs for each input. */
/** A Business Key: its key digest, its `cnf` key as a JWK, its `exp` (needed always: OBT-TRM-7-08). */
export interface StepKeySigner { keyDigest: string; publicKey: JsonWebKey; exp: number }
/** An Agent Permit: its permit digest, its `cnf` key as a JWK, its `sub_id`, its `acts` and its `adm_exp` (needed always: 7-02). */
export interface StepPermitSigner { permitDigest: string; publicKey: JsonWebKey; subId: string; acts: string[]; admExp: number }
export type StepSigner = StepKeySigner | StepPermitSigner;
/** For the statement of a session's period (OBT-TRM-12-10). */
export interface StepSessionRecord {
  /**
   * The agreement's time as the receiver holds it (9-07): a NumericDate. For its own agreement step (its accept, or its
   * order over a standing step): when it SENT that step. For an accept it got: when it got it (8.3-03).
   */
  agreedAt: number;
  /** The compact form of the deal's last statement; null before the first. Never left out. */
  lastStatement: string | null;
}
export interface StepRecord {
  /**
   * The key digest of the deal's seller (5.2-03). A receiver gives it for each kind with a side (quote, offer, order,
   * deliver, confirm); for a step that starts a deal it is the step's own seller (a quote's `from`; the `to` of an
   * offer or an order). Without it a receiver has not checked the step (`no_record`).
   */
  seller?: string;
  /** Groups of key digests: each group is Business Keys of one business (8.7-06). Read for a deliver and a confirm. */
  sameBusiness?: string[][];
  /** The receiver's own proposal (a quote, an offer or an order) was open when this step was received (8.2-02). */
  answeredOpen?: boolean;
  standingInForce?: boolean;
  /** The accept a deliver names made the agreement (8.3-03). Asked only for an accept the receiver GOT. */
  madeAgreement?: boolean;
  /**
   * The compact form of the step the receiver's own order answers, when a deliver names that order. Only an order over
   * a standing step makes the agreement (8.3-01 (b)): over an order that answers another step the deliver is refused.
   */
  standing?: string;
  /** The compact form of the step that holds the agreed terms (8.3-02), when a deliver answers an accept. */
  agreed?: string;
  session?: StepSessionRecord;
  otherDeliver?: boolean; otherConfirm?: boolean; dealHeld?: boolean; railRefHeld?: boolean; sealed?: string;
}
export interface StepCheckOptions {
  /** When the receiver got the step: a NumericDate. A step got at or after its own `until` is refused (`step_expired`: 5.3-23, 9-06). */
  receivedAt: number;
  signer?: StepSigner;
  /**
   * The key digests of the receiver's own Business Keys. Leave it out for a third party; any other value is an error.
   * The check does not take these keys as one business by itself: a receiver with more than one key also names them
   * as one group in `record.sameBusiness` (8.7-06).
   */
  own?: string[];
  /**
   * The compact form of the step `answers` names. Its signature is not checked again. Its compact form, its header
   * (9-01) and its form (9-02) are held, as for each step of `record`: a step that fails one gives `answered_unreadable`.
   */
  answered?: string;
  record?: StepRecord;
  terms?: Uint8Array; subtle?: SubtleCrypto;
}
/** Every code checkStep gives (Part 11 9-12). */
export type StepCode =
  | 'ok'
  | 'not_compact' | 'bad_base64url' | 'not_json' | 'bad_header'
  | 'bad_payload'
  | 'no_key' | 'wrong_key' | 'until_after_key'
  | 'no_permit' | 'wrong_permit' | 'permit_of_another' | 'act_not_permitted' | 'until_after_permit'
  | 'bad_signature'
  | 'not_for_us'
  | 'answered_missing' | 'answered_unreadable' | 'answered_mismatch' | 'wrong_answer_kind' | 'wrong_role' | 'wrong_parties'
  | 'wrong_deal' | 'answered_expired' | 'step_expired' | 'bad_order_form' | 'order_not_as_standing' | 'deliver_by_over_standing'
  | 'standing_takes_no_session' | 'settles_not_offered'
  | 'no_record' | 'deal_reused' | 'rail_ref_reused' | 'answered_closed' | 'standing_not_in_force' | 'not_the_agreement'
  | 'second_deliver' | 'second_confirm'
  | 'statement_missing' | 'statement_outside_session' | 'statement_not_as_agreed' | 'period_before_agreement'
  | 'period_overlap' | 'period_not_ended' | 'period_after_until' | 'total_mismatch' | 'over_cap'
  | 'terms_mismatch' | 'terms_not_clean'
  | 'sealed_late' | 'not_in_round' | 'salt_outside_round';
/** A row the check did not make: the checker is no receiver ('9-05'), holds no record ('5.2-03', '9-07') or no terms document ('9-08'). */
export type StepRowNotChecked = '9-05' | '5.2-03' | '9-07' | '9-08';
export type StepCheckResult =
  | { ok: true; code: 'ok'; digest: string; payload: Record<string, unknown>; complete: boolean; notChecked: StepRowNotChecked[] }
  | { ok: false; code: Exclude<StepCode, 'ok'>; rule: string; detail: string };
export const STEP_TYP: 'obt-step+jwt';
/** Every code checkStep gives, with the row of clause 9 it belongs to (Part 11 9-12). */
export const STEP_CODES: Record<StepCode, string | null>;
/** Which kinds a kind may answer (OBT-TRM-5.2-02). */
export const ANSWERS: Record<string, string[]>;
export function checkStep(compact: unknown, options: StepCheckOptions): Promise<StepCheckResult>;
/** The step digest (OBT-TRM-6.2-01). */
export function stepDigestOf(compact: string, subtle?: SubtleCrypto): Promise<string>;
/** The terms digest (OBT-TRM-6.3-01). */
export function termsDigestOf(bytes: Uint8Array, subtle?: SubtleCrypto): Promise<string>;
/** The cleaner of `obt-text-1`, version 1 (OBT-TRM-C-01): the clean bytes, or null when it refuses the text. */
export function cleanText(bytes: Uint8Array): Uint8Array | null;
