import type { SubtleCrypto, JsonWebKey } from './webCrypto.mjs';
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
  /**
   * DRAFT, for a version 1 step only: a `decline` that the receiver got ended this deal (8.3-05); the deal already
   * holds a `sealed` step; the key or the permit that signed the answered step was valid when this step was received.
   * The check of a version 0 step does not read them.
   * @experimental
   */
  dealDeclined?: boolean; otherSealed?: boolean; answeredSignerValid?: boolean;
  /** Version 1 (draft): the record holds this step's signer's final refusal note for the step it answers (OBT-TRM-7-19): `answered_refused`. @experimental */
  answeredRefused?: boolean;
  /** DRAFT, version 1 (8.7-07): what the delivers that the deal holds state together, six decimals; the agreed quantity when one of them has no `quantity`. @experimental */
  delivered?: string;
  /** DRAFT, version 1 (8.9-04): the record holds the agreement that the step's `follows` names, with the receiver as a party. @experimental */
  followsHeld?: boolean;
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
  | 'version_mixed' | 'iat_in_future' | 'wrong_deal' | 'answered_expired' | 'step_expired' | 'bad_order_form' | 'order_not_as_standing' | 'until_after_standing' | 'deliver_by_over_standing'
  | 'standing_takes_no_session' | 'settles_not_offered'
  | 'no_record' | 'deal_reused' | 'deal_declined' | 'rail_ref_reused' | 'answered_closed' | 'answered_signer_cancelled' | 'answered_refused' | 'standing_not_in_force' | 'not_the_agreement'
  | 'second_deliver' | 'second_confirm' | 'delivered_over' | 'quantity_not_agreed' | 'follows_not_first'
  | 'statement_missing' | 'statement_outside_session' | 'statement_not_as_agreed' | 'period_before_agreement'
  | 'period_overlap' | 'period_not_ended' | 'period_after_until' | 'total_mismatch' | 'over_cap'
  | 'terms_mismatch' | 'terms_not_clean'
  | 'sealed_late' | 'second_sealed' | 'not_in_round' | 'salt_outside_round' | 'opened_early';
/** A row the check did not make: the checker is no receiver ('9-05'), holds no record ('5.2-03', '9-07') or no terms document ('9-08'). */
export type StepRowNotChecked = '9-05' | '5.2-03' | '9-07' | '9-08';
export type StepCheckResult =
  | { ok: true; code: 'ok'; version: 0 | 1; digest: string; payload: Record<string, unknown>; /** DRAFT, version 1 (8.9-04): for a step with `follows`: does the record hold the agreement it names? @experimental */ followsHeld?: boolean; complete: boolean; notChecked: StepRowNotChecked[] }
  | { ok: false; code: Exclude<StepCode, 'ok'>; rule: string; detail: string };
export const STEP_TYP: 'obt-step+jwt';
/** DRAFT: the `typ` of a version 1 step (6.1-06), and the version each `typ` names. @experimental */
export const STEP_TYP_1: 'obt-step-1+jwt';
export const STEP_TYPS: Readonly<{ 'obt-step+jwt': 0; 'obt-step-1+jwt': 1 }>;
/**
 * DRAFT, version 1 (OBT-TRM-8.3-10): what a version 0 step may not carry, though the one schema of the two versions
 * has it (an account digest in a `bank_transfer` entry): a text that says so, or null. A version 0 step is checked
 * whole by the rules of version 0 wherever it is read: under check, held, or kept in an export. `payload`: the step's
 * members as ONE flat object (the payload as signed is a TypeError).
 * @experimental
 */
export function version1OnlyOf(payload: unknown): string | null;
/**
 * The names of the top level of a step (OBT Part 0, the naming rule): `iat`, and `status` of a standing step. Every
 * other member of a step is OBT's own: a member of `obt`.
 */
export const STEP_TOP: readonly ['iat', 'status'];
/**
 * A step's payload AS SIGNED, held to its data rules (9-02, which hold the two levels of the naming rule too), and then
 * read: its claims as ONE flat object (`iat`, `status` and the members of `obt`), or the failures. `rules`: the data
 * rules of a step (default: the step rules bundle's). The one place that reads a step's payload.
 */
export function stepClaimsOf(signed: unknown, rules?: (payload: unknown) => { ok: boolean; failures: string[] }): { ok: true; claims: Record<string, unknown> } | { ok: false; failures: string[] };
/**
 * The claims of a step in its compact form, for a reader that only looks at a step that it holds: one flat object, or
 * null when the text is no compact form with a payload in the two levels. It checks no data rule and no signature.
 */
export function stepMembersOf(compact: unknown): Record<string, unknown> | null;
/** A quantity of six decimals (5.1-06) as a whole number of its millionths, and back. */
export function isQuantity(value: unknown): value is string;
export function quantityUnits(quantity: string): bigint;
export function quantityText(units: bigint): string;
/** Every code checkStep gives, with the row of clause 9 it belongs to (Part 11 9-12). */
export const STEP_CODES: Readonly<Record<StepCode, string | null>>;
/** DRAFT (Part 11 9-12, Part 4 6-06): the refusals that are not final: the same bytes may pass when the receiver is given them again. @experimental */
export const STEP_AGAIN: readonly ['no_key', 'no_permit', 'answered_missing', 'no_record', 'period_not_ended', 'iat_in_future', 'opened_early'];
/** `again` or `final` for the code of a refusal. `ok`, or a text that is no code, is a TypeError. */
export function againOrFinal(code: Exclude<StepCode, 'ok'>): 'again' | 'final';
/** DRAFT, version 1: the difference between two clocks that every check takes, in seconds. Fixed: no option sets it. @experimental */
export const IAT_TOLERANCE: 300;
/** Which kinds a kind may answer (OBT-TRM-5.2-02). */
export const ANSWERS: Readonly<Record<string, readonly string[]>>;
export function checkStep(compact: unknown, options: StepCheckOptions): Promise<StepCheckResult>;
/** The step digest (OBT-TRM-6.2-01). */
export function stepDigestOf(compact: string, subtle?: SubtleCrypto): Promise<string>;
/** The terms digest (OBT-TRM-6.3-01). */
export function termsDigestOf(bytes: Uint8Array, subtle?: SubtleCrypto): Promise<string>;
/** The cleaner of `obt-text-1`, version 1 (OBT-TRM-C-01): the clean bytes, or null when it refuses the text. */
export function cleanText(bytes: Uint8Array): Uint8Array | null;
