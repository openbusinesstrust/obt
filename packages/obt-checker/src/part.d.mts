import type { SubtleCrypto } from './webCrypto.mjs';
/** The check of the parts of a delivery: OBT Part 11 clause 8.8 and row 9-13 (a working minimum). See part.mjs. */
export const PART_TYP: 'obt-part+jwt';
/** The names of the top level of a part note (OBT Part 0, the naming rule): `exp`. Its other members are in `obt`. */
export const PART_TOP: readonly ['exp'];
export const PARTS_FILE_MEDIA_TYPE: 'application/obt-parts+json';
/** Every code checkParts gives, with the number of the rule of row 9-13 it belongs to (null for `ok`). */
export const PART_CODES: Readonly<Record<PartCode, number | null>>;
export type PartCode =
  | 'ok' | 'part_not_held' | 'part_malformed' | 'part_not_for_the_seller' | 'part_expired' | 'part_key_not_as_shown'
  | 'part_wrong_key' | 'part_key_not_valid' | 'part_bad_signature' | 'part_of_the_seller';
/** The identifiers a Business Key showed (Part 1 clause 5.3), each only when it showed it. No other member. */
export interface ShownIds { tax_id?: string; vat_id?: string; euid?: string; lei?: string }
/**
 * What the part check reads of the answer of checkStep for the seller's `deliver`: it passed. A StepCheckResult with
 * `ok` true is one. The check cannot see who made the answer: give it only what checkStep gave.
 */
export interface PassedDeliver { ok: true; code: 'ok'; payload: Record<string, unknown> }
/**
 * What the part check reads of the answer of checkKey for one key presentation, made at the moment: a KeyCheckResult
 * is one. Rule 5 passes only when `verdict` is `valid` and each step but `holder` is there once with `ok` true.
 */
export interface PartKeyCheck {
  verdict: 'valid' | 'unknown_issuer' | 'do_not_rely' | 'not_valid';
  keyDigest: string | null;
  steps: ReadonlyArray<{ id: string; ok: boolean | null }>;
  claims: Record<string, unknown> | null;
}
/** A code the receiver kept for a part, with the moment it was decided at (8.8-09); no moment for `part_not_held`. */
export interface KeptPart { digest: string; code: PartCode; moment?: number | null }
/**
 * Each of the first four is needed when the checker holds a parts file and the deliver names a part that `kept` does
 * not decide. null is "not given".
 */
export interface PartsOptions {
  /** When the checker first held both the `deliver` and the notes this call decides (9-13): a NumericDate, in seconds. */
  moment?: number | null;
  /**
   * The receiver's record, the one checkStep takes (a StepRecord is one). Read: `sameBusiness` (8.7-06), each group
   * ALL the keys of one business; left out: the record joins no key.
   */
  record?: { sameBusiness?: string[][] } | null;
  /** Every identifier that a key of the seller showed the receiver (rule 7), one object for each key; [] for none. */
  sellerIds?: ShownIds[] | null;
  /**
   * Answers what checkKey answers for THAT presentation with `now` at THAT moment, with the claims rules and the type
   * metadata, and no key binding asked for (Part 1 clause 8.2). Never from a store by key digest.
   */
  checkKey?: ((presentation: string, moment: number) => PartKeyCheck | Promise<PartKeyCheck>) | null;
  /** The codes the receiver kept. A part with a kept code other than `part_not_held` is not decided again. */
  kept?: KeptPart[] | null;
  subtle?: SubtleCrypto;
}
export interface PartResult {
  digest: string;
  code: PartCode;
  rule: number | null;
  detail: string;
  /** The note's `from`, once its signature verified in this call (`ok`, `part_of_the_seller`); else null. */
  from: string | null;
  /** The moment the rules were made at; null for `part_not_held`. */
  moment: number | null;
  /** The verdict of the key's check, once rule 5 was made in this call; else null. */
  keyVerdict: PartKeyCheck['verdict'] | null;
  /** True: the answer is the receiver's kept code and moment; no rule was made in this call. */
  kept: boolean;
}
export interface PartsResult { fileRead: boolean; fileProblem: string | null; parts: PartResult[] }
/**
 * One answer for each entry of the deliver's `parts`. A part's code never changes the step's (9-13). `partsFile`: the
 * file's text, its bytes, the JSON value a binding carried it as, or null.
 */
export function checkParts(deliver: PassedDeliver, partsFile: string | ArrayBufferView | ArrayBuffer | object | null | undefined, options?: PartsOptions): Promise<PartsResult>;
/** OBT-TRM-8.8-03: `obt-part:sha256:` and the SHA-256 over the ASCII of the note's signing input. */
export function partDigestOf(compact: string, subtle?: SubtleCrypto): Promise<string>;
/** A note's `shown` (8.8): `sha256:` and the SHA-256 over the ASCII of one key presentation with no key binding. */
export function shownDigestOf(presentation: string, subtle?: SubtleCrypto): Promise<string>;
/** A note's `for` (8.8): `sha256:` and the SHA-256 over the ASCII of the salt, a full stop and a step digest. */
export function forDigestOf(salt: string, stepDigest: string, subtle?: SubtleCrypto): Promise<string>;
