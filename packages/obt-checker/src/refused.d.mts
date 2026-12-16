// EXPERIMENTAL: The check of a refusal note (Part 11 clause 7.2): the receiver's signed word that it refused one step, why, and when it arrived. See refused.mjs.
import type { GotCheckOptions, GotCode } from './got.mjs';
import type { StepCode } from './step.mjs';
/**
 * A refusal note is checked with what a got note is checked with (7-18).
 * @experimental
 */
export type RefusedCheckOptions = GotCheckOptions;
/** @experimental */
export type RefusedCode = GotCode | 'bad_code';
/**
 * A code that a refusal note may carry: a code of a refusal of clause 9, or `not_taken` (Part 4 OBT-PRS-6-09).
 * @experimental
 */
export type RefusalCode = Exclude<StepCode, 'ok'> | 'not_taken';
/** @experimental */
export type RefusedCheckResult =
  | { ok: true; code: 'ok'; refused: string; at: number; stepCode: RefusalCode; word: 'again' | 'final'; complete: boolean; notChecked: Array<'at'> }
  | { ok: false; code: Exclude<RefusedCode, 'ok'>; rule: string; detail: string };
/** @experimental */
export const REFUSED_TYP: 'obt-refused+jwt';
/** @experimental */
export const NOT_TAKEN: 'not_taken';
/**
 * Each code with the row of Part 11 it comes from: those of a got note, and `bad_code` (7-18); `ok` has none.
 * @experimental
 */
export const REFUSED_CODES: Readonly<Record<RefusedCode, string | null>>;
/** @experimental */
export function isRefusalCode(code: unknown): code is RefusalCode;
/**
 * 'again' or 'final' for a code that a refusal note may carry. Any other value is the caller's error (a TypeError).
 * @experimental
 */
export function refusalWordOf(code: RefusalCode): 'again' | 'final';
/**
 * The FORM of a refusal note, and nothing more (Part 11 7-09, and its code, 7-18): no step, no hash, no signature.
 * checkRefused runs it first. A note that is not in its form gets the refusal that checkRefused gives for it.
 * @experimental
 */
export function refusedFormOf(note: unknown): import('./got.mjs').NoteForm | Extract<RefusedCheckResult, { ok: false }>;
/** @experimental */
export function checkRefused(note: unknown, options?: RefusedCheckOptions): Promise<RefusedCheckResult>;
