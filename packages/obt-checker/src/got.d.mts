import type { SubtleCrypto, JsonWebKey } from './webCrypto.mjs';
// EXPERIMENTAL: The check of a got note: the receiver's signed word that it got one step, and when. See got.mjs.
/** @experimental */
export type GotSigner = { keyDigest: string; publicKey: JsonWebKey } | { permitDigest: string; publicKey: JsonWebKey; subId: string; acts: string[] };
/** @experimental */
export interface GotCheckOptions {
  /** The compact form of the step the note is for. */
  step?: string;
  signer?: GotSigner;
  /** When the checker sent the step, and when it got the answer that carried the note. Leave both out for a third party. */
  sentAt?: number; answeredAt?: number;
  subtle?: SubtleCrypto;
}
/** @experimental */
export type GotCode = 'ok' | 'not_compact' | 'bad_base64url' | 'not_json' | 'bad_header' | 'bad_payload' | 'step_missing' | 'note_of_another' | 'wrong_parties'
  | 'no_key' | 'wrong_key' | 'no_permit' | 'wrong_permit' | 'permit_of_another' | 'act_not_permitted' | 'bad_signature' | 'at_outside_call';
/** @experimental */
export type GotCheckResult =
  | { ok: true; code: 'ok'; got: string; at: number; complete: boolean; notChecked: Array<'at'> }
  | { ok: false; code: Exclude<GotCode, 'ok'>; rule: string; detail: string };
/** @experimental */
export const GOT_TYP: 'obt-got+jwt';
/**
 * Each code with the row of Part 11 clause 7.1 it comes from; `ok` has none.
 * @experimental
 */
export const GOT_CODES: Readonly<Record<GotCode, string | null>>;
/** @experimental */
export function checkGot(note: unknown, options?: GotCheckOptions): Promise<GotCheckResult>;
/**
 * The got note for a cancel note (Part 2 clause 9.1, version 1, draft): `note` in the place of `got`.
 * @experimental
 */
export interface CancelGotCheckOptions {
  /** The cancel note that the checker sent, in its compact form. */
  cancel?: string;
  signer?: GotSigner;
  sentAt?: number; answeredAt?: number;
  subtle?: SubtleCrypto;
}
/** @experimental */
export type CancelGotCode = 'ok' | 'not_compact' | 'bad_base64url' | 'not_json' | 'bad_header' | 'bad_payload' | 'cancel_missing' | 'note_of_another' | 'wrong_parties'
  | 'no_key' | 'wrong_key' | 'no_permit' | 'wrong_permit' | 'permit_of_another' | 'act_not_permitted' | 'bad_signature' | 'at_outside_call';
/** @experimental */
export type CancelGotCheckResult =
  | { ok: true; code: 'ok'; note: string; at: number; complete: boolean; notChecked: Array<'at'> }
  | { ok: false; code: Exclude<CancelGotCode, 'ok'>; rule: string; detail: string };
/** @experimental */
export const CANCEL_GOT_CODES: Readonly<Record<CancelGotCode, string | null>>;
/** @experimental */
export function checkCancelGot(note: unknown, options?: CancelGotCheckOptions): Promise<CancelGotCheckResult>;
/**
 * The one check of the two notes of clause 7 (the got note, and the refusal note of refused.mjs). Not for a caller:
 * use checkGot, or checkRefused.
 * @experimental
 */
export function checkNote(note: unknown, options: GotCheckOptions, form: Readonly<{ typ: string; member: string; more: readonly string[]; codes: Readonly<Record<string, string | null>>; also?: (payload: Record<string, unknown>, fail: (code: string, detail: string) => object) => object | null; says?: (payload: Record<string, unknown>) => object }>): Promise<{ ok: boolean; code: string } & Record<string, unknown>>;
/**
 * The act of an Agent Permit that lets its key sign a got note.
 * @experimental
 */
export const GOT_ACT: 'got';
/**
 * A note of clause 7 in its compact form, read: its parts, or the refusal that `fail` builds. Not for a caller.
 * @experimental
 */
export type NoteParts = { ok: true; signingInput: string; signature: Uint8Array; header: Record<string, unknown>; payload: Record<string, unknown> };
/** @experimental */
export function readNote<R>(compact: unknown, fail: (code: string, detail: string) => R): NoteParts | R;
/**
 * After a note's header was held to its `typ`: `r.payload` becomes the note's claims as ONE flat object (the naming
 * rule, obtClaim.mjs: the standard names that `top` lists, and the members of `obt`). null, or the refusal
 * `bad_payload` that `fail` builds for a payload that is not in the two levels. Not for a caller.
 * @experimental
 */
export function noteClaimsFault<R>(r: NoteParts, top: readonly import('./obtClaim.mjs').TopName[], fail: (code: string, detail: string) => R): R | null;
/**
 * What a note of clause 7 names, for a reader that only looks: the members of its `obt` as one flat object, or null
 * when the text is no note with an `obt` object. It checks no member's form and no signature.
 * @experimental
 */
export function noteClaimsOf(compact: unknown): Record<string, unknown> | null;
/**
 * A note that is in its form (Part 11 OBT-TRM-7-09): its parts, and the step digest that it names. `payload` is the
 * note's claims as one flat object: every member of a note is OBT's own, so in the note itself every member is in `obt`.
 * @experimental
 */
export type NoteForm = NoteParts & { digest: string };
/**
 * The FORM of a note of clause 7, by its form (`typ`, the member that holds the step digest, its other members, its
 * codes): the note as readNote reads it with `digest`, or its refusal. Not for a caller: gotFormOf, refusedFormOf.
 * @experimental
 */
export function noteFormOf(note: unknown, form: Readonly<{ typ: string; member: string; more: readonly string[]; codes: Readonly<Record<string, string | null>>; also?: (payload: Record<string, unknown>, fail: (code: string, detail: string) => { ok: false; code: string; rule: string | null; detail: string }) => { ok: false; code: string; rule: string | null; detail: string } | null }>): NoteForm | { ok: false; code: string; rule: string | null; detail: string };
/**
 * The FORM of a got note, and nothing more: its compact form, its header, its exact members and the form of each. It
 * reads no step, makes no hash and checks no signature; checkGot runs it first. A note that is not in its form gets
 * the refusal that checkGot gives for it.
 * @experimental
 */
export function gotFormOf(note: unknown): NoteForm | Extract<GotCheckResult, { ok: false }>;
/**
 * OBT-TRM-7-10: the key that signed a note: the holder key of `from`, or a permit of `from` with the act `got`. A
 * refusal, or null. The one check for the three notes of clause 7 (got, refusal, payment). Not for a caller.
 * @experimental
 */
export function signerFails<R>(payload: Record<string, unknown>, signer: GotSigner | undefined, note: NoteParts, subtle: SubtleCrypto, fail: (code: string, detail: string) => R, /** The act that lets a permit's key sign this note. Left out: `got`. */ act?: string): Promise<R | null>;
