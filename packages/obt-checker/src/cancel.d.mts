/** The cancel note (OBT Part 2, version 1, draft): see cancel.mjs. */
export const CANCEL_TYP: 'obt-cancel+jwt';
export const CANCEL_MAX_AHEAD_S: number;
export const CANCEL_NOTES_PER_BUSINESS: number;
export const CANCEL_CODES: readonly string[];
export interface CancelNoteOptions {
  /** The Business Key that the checker holds for the note's `from`. A permit is no signer of a cancel note. */
  signer?: { keyDigest: string; publicKey: { x: string; y: string; [more: string]: unknown } } | null;
  /** The time of the check. */
  now: Date;
  subtle?: SubtleCrypto;
}
/** The answer for a note that passed: what a store takes. */
export interface CancelNoteTaken { ok: true; code: 'ok'; from: string; permit: string; iat: number; digest: string }
export type CancelNoteResult = CancelNoteTaken | { ok: false; code: string; detail: string };
export function checkCancelNote(note: unknown, options: CancelNoteOptions): Promise<CancelNoteResult>;
/** The name of a cancel note: `sha256:` and the base64url SHA-256 of its header and payload as sent. */
export function cancelNoteDigestOf(note: string, subtle?: SubtleCrypto): Promise<string>;
export interface CancelStore {
  /**
   * `checked`: the answer of checkCancelNote for a note that passed (a refusal is a TypeError: check `ok` first).
   * `kept` false: an old note, which is taken and needs no memory.
   */
  take(checked: CancelNoteTaken): { took: true; at: number; again: boolean; kept: boolean } | { took: false; code: 'busy' };
  /** The receiver's time when it first took the note that the store holds for that permit of that business (`from`: the permit's `sub_id`), or null. */
  cancelledAt(permit: string, from: string): number | null;
  /** false after a `busy` for that business (or for all), for as long as a list may live after the last one. */
  keptListsUsable(from: string): boolean;
  readonly size: number;
}
export function makeCancelStore(options?: { now?: () => number; perBusiness?: number; max?: number; keepFor?: number }): CancelStore;
/** What a note names, when it is in its form. NOT held to its signature. */
export function peekCancelNote(note: unknown): { ok: true; from: string; permit: string; iat: number } | { ok: false; code: string; detail: string };
/** The request field that carries a cancel note to a door. */
export const CANCEL_FIELD: 'OBT-Cancel';
export type CancelDoorCode = 'ok' | 'not_taken' | 'not_compact' | 'bad_base64url' | 'not_json' | 'bad_header' | 'bad_payload' | 'not_verified' | 'not_yet' | 'busy';
/** Each answer of a door to a cancel note, with its word (`final` or `again`); `ok` has none. */
export const CANCEL_DOOR_CODES: Readonly<Record<CancelDoorCode, 'final' | 'again' | null>>;
export interface TakeCancelOptions {
  now: Date;
  /** true when the receiver's door file names `cancel` in `takes.kinds`. */
  takes: boolean;
  /** The key digest of the receiver's own Business Key. */
  own: string;
  /** The Business Key that the receiver holds for that business, or nothing. */
  keyOf: (from: string) => CancelNoteOptions['signer'] | undefined | Promise<CancelNoteOptions['signer'] | undefined>;
  store: Pick<CancelStore, 'take'>;
  /** The receiver's signer: the got note (obt-got+jwt, compact) with exactly these values. */
  signGot: (values: { note: string; at: number; from: string; to: string }) => string | Promise<string>;
  subtle?: SubtleCrypto;
}
export type TakeCancelResult =
  | { ok: true; code: 'ok'; got: string; at: number; again: boolean; kept: boolean; from: string; permit: string }
  | { ok: false; code: Exclude<CancelDoorCode, 'ok'>; word: 'final' | 'again'; detail: string };
/** A door's whole word on one cancel note: the check, the store, the receiver's signed word. */
export function takeCancel(note: unknown, options: TakeCancelOptions): Promise<TakeCancelResult>;
/** The HTTP answer of a door to a cancel note. */
export function httpCancelAnswerOf(result: TakeCancelResult): { status: 200 | 422; fields: Array<[string, string]> };
