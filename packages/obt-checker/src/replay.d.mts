import type { SubtleCrypto } from './webCrypto.mjs';
// EXPERIMENTAL: A third party's replay of one business's record of a deal (a deal file). See replay.mjs.
import type { StepSigner, StepCode, StepRowNotChecked } from './step.mjs';
import type { DealSummary } from './deal.mjs';
import type { KeyResultLike } from './present.mjs';
import type { PermitCheckResult } from './permit.mjs';
/** @experimental */
export interface DealFileEntry {
  /** The compact step, and when the business got it, or sent it. */
  step: string; at: number;
  /** For a step the business SENT: the other side's got note for it, in compact form. */
  got?: string;
  /** For a step the business SENT: when the other side got it. With `got`: the note's `at`. */
  reached?: number;
  /**
   * With `got`: when the business got the answer that carried that got note, on its own clock; not before `at`. The
   * reader then holds the note's `at` to the two times (OBT-TRM-7-12), and reads "when the other side got the step"
   * as the earlier of the note's `at` and `notedAt` (OBT-TRM-7-13).
   */
  notedAt?: number;
  /** With `refusedNote`: when the business got the answer that carried that refusal note; not before `at`. Of the two notes, the one that came first decides (OBT-TRM-7-19). */
  refusalNotedAt?: number;
  /**
   * For a step the business SENT: the other side's refusal note for it (Part 11 clause 7.2), in compact form. Beside
   * it, a got note counts only when the refusal's code is one whose word is `again` and the got note's `at` is after
   * the refusal note's (OBT-TRM-7-19).
   */
  refusedNote?: string;
  /** For a step the business GOT: its check refused it only because it came late. */
  refused?: boolean;
  standingInForce?: boolean; railRefHeld?: boolean; answeredSignerValid?: boolean;
  /**
   * For a step signed under a permit (Part 11 OBT-TRM-9-04): the permit's status list token that the receiver of the
   * step read in its check, and kept (Part 2 OBT-PMT-8.4-01), in compact form. The reader gives it to its own permit
   * check as `{ statusListToken }`.
   */
  permitStatus?: string;
  /**
   * For a step over a standing step that names a status entry (Part 11 OBT-TRM-10-01): the seller's status list token
   * that was in force when the seller got the step (10-05), in compact form. The reader computes the fact from it, and
   * does not read `standingInForce` of this entry (Annex J).
   */
  standingStatus?: string;
}
/**
 * A deal file names no groups of keys of one business: the reader brings them (ReplayOptions.sameBusiness).
 * `keys`, `permits`: the Business Keys and the Agent Permits that the business checked the steps and the notes of
 * the file with, each in its compact form with no KB-JWT (Part 11 J-02).
 */
/**
 * A cancel note of the record (Part 2 clause 9.1, version 1, draft) with the receiver's signed word for it (Part 11
 * OBT-TRM-7-25), both in compact form; `sentAt` and `notedAt`: the business's own call around that word, both or none.
 * @experimental
 */
export interface DealFileCancel { note: string; got: string; sentAt?: number; notedAt?: number }
/** @experimental */
export interface DealFile { form: 'obt-deal-file-draft-1'; own: string[]; keys?: string[]; permits?: string[]; cancels?: DealFileCancel[]; entries: DealFileEntry[] }
/** @experimental */
export type ReplayProblem = 'bad_file' | 'step_refused' | 'step_twice' | 'signer_ended' | 'late_not_marked' | 'marked_late' | 'note_on_got_step' | 'note_refused' | 'refusal_note_refused' | 'got_after_final_refusal'
  | 'reached_before_send' | 'reached_not_as_note' | 'not_recorded' | 'standing_status_refused' | 'kept_list_out_of_place'
  | 'cancel_refused' | 'cancel_word_refused' | 'after_cancel_note';
/**
 * Whose word a step's receive time is.
 * @experimental
 */
export type ReplayTime = 'record' | 'got_note' | 'claimed' | 'none';
/** @experimental */
export interface ReplayEntry {
  step: string | null; kind: string | null; sent: boolean | null;
  /** The code of checkStep; 'again' for a step the file holds already; null when the entry holds no step. */
  code: StepCode | 'again' | null;
  notChecked: StepRowNotChecked[];
  /** null for a step the file holds already, and for an entry with no step. */
  time: ReplayTime | null;
  /**
   * The kept status lists of the entry that the read was given: `permitStatus` (it went to the reader's permit check or
   * to signerOf), `standingStatus` (it gave its answer). A kept list proves a status at the entry's time; that time
   * itself is the word that `time` names.
   */
  keptLists: Array<'permitStatus' | 'standingStatus'>;
}
/**
 * What also decides the agreement and is the word of the business alone, whatever `on` says.
 * @experimental
 */
export type ReplayOwnWord = 'whole' | 'got_times' | 'outside_facts';
/** @experimental */
export interface ReplayResult {
  ok: boolean;
  /** `cancel`: for a problem of a cancel note of the file (`entry` is then null), its place in `cancels`. */
  problems: Array<{ entry: number | null; cancel?: number; code: ReplayProblem; detail: string }>;
  entries: ReplayEntry[];
  summary: DealSummary | null;
  /**
   * On whose word the time of the step that made the agreement rests; null with no agreement.
   * `by`: the key digest that signed what `on` names, or, for 'claimed' and 'record', the business's own key.
   */
  rests: null | { agreement: 'made' | 'undecided'; on: 'deliver' | 'confirm' | 'got_note' | 'claimed' | 'record' | null; by: string | null; ownWord: ReplayOwnWord[]; notChecked: StepRowNotChecked[] };
}
/**
 * `stepChars`: the characters of a step, a got note, a key or a permit. `keys`, `permits`: the texts in each list.
 * @experimental
 */
export interface DealFileLimits { entries: number; own: number; stepChars: number; keys: number; permits: number; cancels: number }
/** @experimental */
export interface ReplayOptions {
  /**
   * The Business Key or the Agent Permit the reader itself holds and checked for a step or a got note with this
   * payload, for the time `at` its receiver got it (for a note: the time the note states).
   */
  signerOf: (payload: Record<string, unknown>, at: number, kept: { statusListToken?: string }) => StepSigner | undefined | Promise<StepSigner | undefined>;
  /**
   * The reader's own check of a Business Key that the file carries (checkKey of index.mjs), for the time `at`. The
   * reader finds the signer of a step, of a got note or of a refusal note in the file first, then in what it holds (signerOf). Left out:
   * it reads no key of the file.
   */
  checkKey?: (key: string, at: number) => KeyResultLike | Promise<KeyResultLike>;
  /**
   * Its own check of an Agent Permit that the file carries (checkPermit of permit.mjs), for the time `at`. `key`: the
   * answer of checkKey for the Business Key of the step's `from`, when the file carries it and the reader gave
   * checkKey. Left out: it reads no permit of the file.
   */
  checkPermit?: (permit: string, key: KeyResultLike | undefined, at: number, kept: { statusListToken?: string }) => Pick<PermitCheckResult, 'verdict' | 'permitDigest' | 'signer'> | Promise<Pick<PermitCheckResult, 'verdict' | 'permitDigest' | 'signer'>>;
  /** The groups of key digests that the reader matched as one business (8.7-06). */
  sameBusiness?: string[][];
  subtle?: SubtleCrypto;
}
/** @experimental */
export const DEAL_FILE_FORM: 'obt-deal-file-draft-1';
/** @experimental */
export const DEAL_FILE_LIMITS: Readonly<DealFileLimits>;
/** @experimental */
export const REPLAY_PROBLEMS: readonly ReplayProblem[];
/** @experimental */
export function replayDeal(file: unknown, options: ReplayOptions): Promise<ReplayResult>;
