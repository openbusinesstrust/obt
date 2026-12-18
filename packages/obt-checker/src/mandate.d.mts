import type { SubtleCrypto } from './webCrypto.mjs';
/** OBT Part 2 clause 11.2: the form of a mandate version and the fixed check. */
export const MANDATE_PROFILE: 'https://openbusinesstrust.eu/ns/mandate/v0';
export const MANDATE_OWN: string;
export const MANDATE_MAX_BYTES: number;
export const MANDATE_MAX_DEPTH: number;
export const MANDATE_CODES: readonly string[];
export type MandateCode = 'ok' | 'bad_json' | 'unknown_term' | 'bad_member' | 'no_rules';
/** The data rules of the mandate rules bundle (rules/mandate-rules.mjs, checkMandateData). */
export type MandateDataRules = (mandate: unknown) => { ok: boolean; code: 'ok' | 'unknown_term' | 'bad_member'; failures: string[] };
/** A mandate version's object, as checkMandate read it (its form: Part 2 Annex A.3). */
export type Mandate = Record<string, unknown>;
export function mandateDigestOf(bytes: Uint8Array, subtle?: SubtleCrypto): Promise<string>;
export function thumbprintUriOf(jwk: { kty: string; crv: string; x: string; y: string }, subtle?: SubtleCrypto): Promise<string>;
export function checkMandate(bytes: Uint8Array, options: { rules: MandateDataRules; subtle?: SubtleCrypto }): Promise<{
  ok: boolean; code: MandateCode; rule?: string; detail: string; mandate?: Mandate; digest?: string;
}>;
export function isHalt(mandate: Mandate): boolean;
/**
 * A step (OBT Part 11 clause 5) by its members as ONE flat object: what `checkStep` answers in `payload`, and what
 * `stepMembersOf` of `./step` gives for a step that the caller holds. Never the payload as signed (`iat` and `obt`):
 * a function that takes a StepPayload answers that with a TypeError.
 */
export type StepPayload = Record<string, unknown> & { kind: string; iat: number };
export interface MandateQuestion {
  step: StepPayload;
  /** The signer that the step names (signerOf). A question with another one is a TypeError. */
  signer: 'own' | string;
  answered?: StepPayload;
  time: number;
  /** The listed quotes: each sender, its key check, and the quote's own end (`until`) when its step states one. A quote that ended at or before `time` is not counted. */
  quotes?: Array<{ from: string; keyCheck: 'pass' | 'fail'; until?: number }>;
  /** Groups of key digests that the `quotes` fact names as one business (Part 11 OBT-TRM-8.7-06); a key in one group. Left out: each key is a business by itself. */
  sameBusiness?: string[][];
  /**
   * The steps that commit the business to pay and that count (OBT-PMT-11.2-22): each step, once, that a check BEFORE
   * this one in the decision record answered `yes` or `ask`, signed or not, with no `lapsed` entry before this check
   * in the record (a step the business signed counts always); never the step under check. `time` is the logged time
   * of the step's LATEST such check before this one. In ANY order. An entry whose `time` is no number is in every
   * window.
   */
  history?: Array<{ time: number; amount: string | null; currency: string | null }>;
  outside?: Record<string, 'pass' | 'fail'>;
}
/** Who signs a step: the permit digest its payload names (`permit`), or 'own' when it names none (OBT-PMT-11.2-17). */
export function signerOf(step: StepPayload): 'own' | string;
export function payCommitmentOf(step: StepPayload, answered?: StepPayload): { pays: false } | { pays: true; amount: string | null; currency: string | null };
/** OBT-PMT-11.2-22: is a check logged at `time` in the window that the total or count `operand` reads for a check logged at `at`? Only a time known to be outside is out. */
export function inWindowOf(operand: string, time: number, at: number): boolean;
export function checkMandateStep(mandate: Mandate, question: MandateQuestion): { answer: 'yes' | 'no' | 'ask'; because: string[]; consent?: string[] };
/**
 * OBT-PMT-12-12: is `after` the wider version that the software makes from `before` for one step, at the ask of one
 * approver (one touch, Part 2 clause 12.5)? null when it is, else a text that says why not. `question` is the question
 * of the step's check: `step`, `answered`, `time` and `signer` always, and with `whole` the facts and the steps that
 * count that the check read; then it also holds the permission that 12-12 picks and the answer `yes` of `after`.
 * `approvers`: the uids of the approvers of `before` who approved `after` with the step in one approval object.
 */
export function wideningFaultOf(before: Mandate, after: Mandate, options: { question: MandateQuestion; approvers: string[]; whole?: boolean; /** `question.time` is a time at or after the check: a permission ended by then may be kept or taken out. Not with `whole`. */ lateTime?: boolean }): string | null;
