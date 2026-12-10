/** The runners of the mandate vectors (OBT Part 6 clause 6.10). See mandateRunners.mjs. */
export interface Modules { mandate?: unknown; replay?: unknown; rules?: unknown }
export interface Change { set?: string; remove?: string; value?: unknown }
export function applyChanges<T>(base: T, changes?: Change[]): T;
export function mandateBytesOf(vector: object, file: { bases: Record<string, unknown> }): Uint8Array;
export function exportOf(vector: object, file: object): unknown;
export interface MandateVector { name: string; about?: string; rule: string; base?: string; changes?: Change[]; pad_to?: number; mandate_b64url?: string; no_rules?: boolean; expect: { code: string; digest?: string } }
export interface StepVector { name: string; about: string; rule: string; mandate: string; question: Record<string, unknown>; text?: Record<string, string>; expect: { answer: string; because: string[]; consent?: string[] } }
export interface ReplayVector {
  name: string; about: string; rule: string; export?: unknown; export_raw?: unknown; no_rules?: boolean;
  /** What a step rests on (version 1, draft): the keys that the reader holds for the other sides (the notes are in the export). */
  signers?: Record<string, { exp?: number }>;
  expect: {
    verdict: string; steps?: Array<{ step: string; code: string }>; first_approvers?: string[];
    rests?: Array<{ step: string; on: string; why?: string; by?: string; at?: number; code?: string; word?: string }>;
    rests_sum?: { steps: number; gotNote: number; refusalNote: number; ownWord: number };
    totals?: Array<{ step: string; totals: Array<{ operand: string; steps: number; gotNote: number; refusalNote: number; ownWord: number; complete: boolean }> }>;
    note_problems?: Array<{ note: number; code: string }>;
  };
}
export function runMandateVector(v: MandateVector, file: object, modules?: Modules): Promise<{ got: unknown; expected: unknown; detail?: string }>;
export function runStepVector(v: StepVector, file: object, modules?: Modules): Promise<{ got: unknown; expected: unknown }>;
export function runReplayVector(v: ReplayVector, file: object, modules?: Modules): Promise<{ got: { verdict: string; steps?: Array<{ step: string; code: string }>; [more: string]: unknown }; expected: unknown; detail?: string; steps?: unknown }>;
