import type { SubtleCrypto, JsonWebKey } from './webCrypto.mjs';
/** OBT Part 2 clause 11.3: the replay of an export. */
export const IAT_TOLERANCE: 300;
export const REPLAY_STEP_CODES: readonly string[];
export const REPLAY_EXPORT_CODES: readonly string[];
export type ReplayStepCode = 'ok' | 'approved' | 'breach' | 'not_checked' | 'fact_mismatch' | 'answer_mismatch' | 'version_not_in_force' | 'bad_entry';
/**
 * What the replay set aside (11.3-12): an entry of the record (its `seq`, and the step it names when it names one), or
 * an item of `kept`, `not_sent` or `approvals` (its place in that list, from 0). An export with one is never `ok`.
 */
export type ReplaySetAside =
  | { part: 'record'; seq: number; step?: string; detail: string }
  | { part: 'kept' | 'not_sent' | 'approvals'; item: number; detail: string };
export type ReplayExportCode = 'bad_export' | 'bad_mandate' | 'version_not_approved' | 'bad_record' | 'no_rules';
export interface MandateRules {
  checkMandateData(mandate: unknown): { ok: boolean; code: 'ok' | 'unknown_term' | 'bad_member'; failures: string[] };
  checkRecordEntryData(entry: unknown): { ok: boolean; failures: string[] };
  checkExportData(exported: unknown): { ok: boolean; failures: string[] };
  checkStepClaims(payload: unknown): { ok: boolean; failures: string[] };
}
/** What a step may rest on (version 1, draft). @experimental */
export const REPLAY_RESTS: readonly ['got_note', 'refusal_note', 'own_word'];
/** The most notes that the replay reads for one step (version 1, draft); a later note for the step is `too_many_notes`. @experimental */
export const REPLAY_NOTES_PER_STEP: number;
/**
 * What backs a step beyond the business's own record (version 1, draft): the other side's got note or refusal note,
 * checked with a key that the reader gave, or the business's own word only. Of a got note and a refusal note that
 * both pass (Part 11 OBT-TRM-7-19): a refusal whose word is `final` decides; after a refusal whose word is `again`, a
 * got note counts when the time that it states is later than the refusal note's.
 * @experimental
 */
export type StepRests =
  | { on: 'got_note'; by: string; at: number }
  | { on: 'refusal_note'; by: string; at: number; code: string; word: 'again' | 'final' }
  | { on: 'own_word'; why: 'no_note' | 'note_not_checked' | 'note_refused' };
/**
 * How many steps a total or a count reads at a check, and what each rests on (version 1, draft). `complete`: false when the replay does
 * not hold every step of the total (an entry before the check is left out, or a step in the operand's window is an
 * accept of a step that the export lacks). A step whose code is `not_checked` has no `totals`.
 * @experimental
 */
export interface TotalRests { operand: string; steps: number; gotNote: number; refusalNote: number; ownWord: number; complete: boolean }
/** The signer of a note, as the reader holds it (version 1, draft): a Business Key or an Agent Permit (as replayDeal's hook gives one). @experimental */
export type NoteSigner = { keyDigest: string; publicKey: JsonWebKey; exp?: number } | { permitDigest: string; publicKey: JsonWebKey; subId: string; acts: string[]; admExp?: number };
export interface ReplayOptions {
  rules: MandateRules;
  /**
   * Version 1 (draft): the key or the permit that the READER holds for the signer of a note of the export, checked for the time `at`;
   * undefined: none. The notes themselves are the export's own member `notes`: there is no option for them. `payload`
   * is a note's payload IN ITS FORM (`from` a key digest, `permit` a permit digest or absent, `at` a NumericDate): a
   * note that is not in its form never reaches the hook. It is asked at most once for each note that the replay reads
   * that far: at most 8 times for one step. The codes and the verdict do not depend on it: only what a step rests on does.
   * @experimental
   */
  signerOf?: (payload: Record<string, unknown>, at: number) => NoteSigner | undefined | null | Promise<NoteSigner | undefined | null>;
  subtle?: SubtleCrypto;
}
export function replayMandate(exported: unknown, options: ReplayOptions): Promise<{
  verdict: 'ok' | 'not_checked' | 'breach' | ReplayExportCode;
  code: 'ok' | 'not_checked' | 'breach' | ReplayExportCode;
  detail: string;
  steps: Array<{ step: string; code: ReplayStepCode; detail: string; answer?: 'yes' | 'no' | 'ask'; because?: string[]; consent?: string[]; /** Version 1 (draft). @experimental */ rests: StepRests; /** Version 1 (draft). @experimental */ totals?: TotalRests[] }>;
  /** What the replay set aside (11.3-12), in the order of the export; none for an export it refuses. */
  setAside: ReplaySetAside[];
  /** For a record from a start (11.3-06): the `seq` and the `at` of its first entry; null for a record from entry 1. */
  start: { seq: number; at: number } | null;
  /** The `uid`s of the first version's approvers: the keys the chain rests on. */
  firstApprovers: string[];
  /** Version 1 (draft). Over the DISTINCT steps of the answer (a step is counted once): how many rest on the other side's got note, on its refusal note, on the business's own word. @experimental */
  rests: { steps: number; gotNote: number; refusalNote: number; ownWord: number };
  /**
   * Version 1 (draft). The export's notes: how many it holds, and each one that backs no step (`note`: its place in the export's list):
   * the first that applies of `note_twice`, `not_a_note`, `no_such_step`, `too_many_notes`, the code of the note's own
   * form, `wrong_parties`, `no_signer`, the code of the note's own check, `signer_ended`, `before_send`.
   * @experimental
   */
  notes: { given: number; problems: Array<{ note: number; code: string }> };
}>;
