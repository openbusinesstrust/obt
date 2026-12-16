import type { SubtleCrypto } from './webCrypto.mjs';
// EXPERIMENTAL: The state of one deal, read from one business's own record (OBT Part 11 clauses 8, 11 and 12). See deal.mjs.
import type { StepRecord } from './step.mjs';

/** A step of the record. `reached`: when the other side got a step this business sent; null while the record does not hold it. `closes`: it closes what a step closes when it arrives (8.2-02). */
/**
 * `reached`: when the other side got a step this business sent; for a step that it refused as late, when the step arrived there (OBT-TRM-7-13).
 * @experimental
 */
export interface DealStep { digest: string; compact: string; p: Record<string, unknown>; at: number; sent: boolean; reached: number | null; notedAt: number | null; closes: boolean; refused?: true }
/** @experimental */
export interface DealProposal { by: 'own' | 'other'; closed: null | { at: number; by: string; how: string }; replaced: string[]; iat: number }
/**
 * `undecided`: one record cannot say it (OBT-TRM-8.2-03); `needs` names the steps whose time at the other side decides.
 * @experimental
 */
export type DealAgreement =
  | { state: 'made'; step: string; terms: string; at: number; reached?: number; shownBy?: string }
  | { state: 'undecided'; step: string; terms: string; at: number; needs: string[]; why: string; rivals?: string[]; sentLate?: true };
/** @experimental */
export interface DealState {
  own: string[]; sameBusiness: string[][];
  deal: string | null; seller: string | null; buyer: string | null;
  /** The standing step the deal is over. */
  standing: null | { digest: string; compact: string; p: Record<string, unknown>; at: number };
  steps: DealStep[];
  /** By step digest. */
  proposals: Record<string, DealProposal>;
  agreement: DealAgreement | null;
  /** A decline (8.3-05). `at` is null while only the other side holds its time. */
  ended: null | { step: string; at: number | null; sent: boolean };
  delivers: string[]; confirms: Record<string, string>;
  session: null | { order: string; agreedAt: number; lastStatement: string | null; total: string };
  round: null | { call: string; counts: string | null };
  /** The latest step of the other side (by `iat`, then by step digest: 8.2-02) that reached this business and closes what a step closes. */
  lastOther: null | { iat: number; digest: string };
}
/**
 * What a record says of a step beyond the step: facts that no step and no single deal hold.
 * @experimental
 */
export interface DealMore {
  /** When the other side got a step this business sent. */
  reached?: number;
  /**
   * With `reached` from the other side's got note: when this business got the answer that carried the note, on its own
   * clock (not before `at`). The other side got the step no later than that: every row reads the earlier of the two
   * times (OBT-TRM-7-13).
   */
  notedAt?: number;
  /**
   * With `refusal`: when this business got the answer that carried the refusal note (not before `at`). The note that
   * came first decides: a got note in hand is not undone by a later refusal note; two notes with one time: the
   * refusal note decides (OBT-TRM-7-19).
   */
  refusalNotedAt?: number;
  /**
   * The other side's refusal note for a step this business sent, as checkRefused passed it: the code it carries and
   * the time the step arrived (OBT-TRM-7-19). A code whose word is `final`: the step makes nothing, now or later, and
   * `reached` (a got note beside it) does not count; a late code (LATE_CODES) arrived at `at` and closes what an
   * arrival closes; any other final code decides no more than no note does (what the step would close or end of this
   * business's own side stays undecided), and the proposal it answered stays open to this business. A code whose word
   * is `again`: `reached` counts only when it is after `at`. A value in another form, or a `refusal` for a step the
   * business got, is the caller's own error (a TypeError).
   */
  refusal?: { code: string; at: number };
  /** For an order over a standing step with a status entry: a list in force showed it 0x00 when the seller got the order (10-05). */
  standingInForce?: boolean;
  /** The business got the step, and its check refused it only because it came late (LATE_CODES). (For a step it sent that the other side refused: `refusal`.) */
  refused?: boolean;
  /** false when the key or the permit that signed the answered step was cancelled when this step reached its receiver. */
  answeredSignerValid?: boolean;
}
/** @experimental */
export interface DealEntry extends DealMore { step: string; at: number }
/** @experimental */
export type DealRefusal = 'not_a_step' | 'other_version' | 'out_of_order' | 'standing_not_first' | 'other_deal' | 'not_ours' | 'answered_not_held' | 'wrong_answer_kind' | 'deal_reused' | 'second_sealed' | 'not_the_agreement';
/** @experimental */
export type DealApplyResult = { ok: true; again: boolean; state: DealState } | { ok: false; code: DealRefusal; detail: string };
/**
 * The codes of checkStep that say "the step is good, and it came late".
 * @experimental
 */
export const LATE_CODES: readonly string[];
/** @experimental */
export function newDeal(options: { own: string[]; sameBusiness?: string[][] }): DealState;
/** @experimental */
export function applyStep(state: DealState, compact: string, at: number, more?: DealMore, subtle?: SubtleCrypto): Promise<DealApplyResult>;
/**
 * OBT-TRM-7-13, 7-19: what the other side's got note and refusal note for a step this business sent make of it.
 * `reached`: when the other side got the step, as every row reads it (for a step refused as late: when it arrived).
 * `refused`: how it was refused for good. `void`: the note that does not count.
 * @experimental
 */
export function notesOf(notes: { at: number; reached?: number; notedAt?: number; refusal?: { code: string; at: number }; refusalNotedAt?: number }): { reached: number | null; notedAt: number | null; refused: null | 'late' | 'other'; void: null | 'got' | 'refusal' };
/** @experimental */
export function dealState(entries: DealEntry[], options: { own: string[]; sameBusiness?: string[][] }, subtle?: SubtleCrypto):
  Promise<{ ok: true; state: DealState } | { ok: false; code: DealRefusal; detail: string; entry: number; state: DealState }>;
/**
 * The facts no single deal holds, for recordFor.
 * @experimental
 */
export interface DealOutside {
  standingInForce?: boolean; railRefHeld?: boolean; answeredSignerValid?: boolean;
  /** Version 1 (draft), 8.9-04: the business holds the agreement that the step's `follows` names, with itself as a party. */
  followsHeld?: boolean;
}
/**
 * Version 1 (draft), 8.7-07: what the delivers that a deal holds state together, for the agreed `quantity`: six decimals.
 * @experimental
 */
export function deliveredOf(state: DealState, agreedQuantity: string): string;
/**
 * For a step the business GOT, before it records it: the `answered` and the `record` of checkStep. `again`: the record holds this very step.
 * @experimental
 */
export function recordFor(state: DealState, compact: string, at: number, outside?: DealOutside, subtle?: SubtleCrypto):
  Promise<{ again: boolean; answered: string | undefined; record: StepRecord }>;
/**
 * For a step the business SENT, when a third party reads its record: the facts of the other side's record, as far as
 * this record shows them. `reached`: when the other side got the step. A fact it cannot say is left out.
 * @experimental
 */
export function recordForSent(state: DealState, compact: string, reached: number | undefined, outside?: DealOutside, subtle?: SubtleCrypto):
  Promise<{ again: boolean; answered: string | undefined; record: StepRecord }>;
/**
 * The steps this business may sign at `now`, by its own record.
 * @experimental
 */
export function maySend(state: DealState, now: number): Array<{ kind: string; answers: string }>;
/** @experimental */
export interface DealSummary {
  deal: string | null; seller: string | null; buyer: string | null; side: 'seller' | 'buyer' | null;
  steps: Array<{ step: string; kind: string; sent: boolean; at: number; reached?: number; notedAt?: number; refused?: true }>;
  open: Array<{ step: string; by: 'own' | 'other' }>;
  agreement: DealState['agreement']; ended: DealState['ended'];
  delivers: string[]; confirms: Record<string, string>;
  session: DealState['session']; round: DealState['round'];
}
/**
 * The state without the steps' bytes.
 * @experimental
 */
export function summaryOf(state: DealState): DealSummary;
