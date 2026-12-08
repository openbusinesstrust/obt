/** The runners of the mandate vectors (OBT Part 6 clause 6.10). See mandateRunners.mjs. */
export interface Modules { mandate?: unknown; replay?: unknown; rules?: unknown }
export interface Change { set?: string; remove?: string; value?: unknown }
export function applyChanges<T>(base: T, changes?: Change[]): T;
export function mandateBytesOf(vector: object, file: { bases: Record<string, unknown> }): Uint8Array;
export function exportOf(vector: object, file: object): unknown;
export interface MandateVector { name: string; about?: string; rule: string; base?: string; changes?: Change[]; pad_to?: number; mandate_b64url?: string; no_rules?: boolean; expect: { code: string; digest?: string } }
export interface StepVector { name: string; about: string; rule: string; mandate: string; question: Record<string, unknown>; text?: Record<string, string>; expect: { answer: string; because: string[]; consent?: string[] } }
export interface ReplayVector { name: string; about: string; rule: string; export?: unknown; export_raw?: unknown; no_rules?: boolean; expect: { verdict: string; steps?: Array<{ step: string; code: string }>; first_approvers?: string[] } }
export function runMandateVector(v: MandateVector, file: object, modules?: Modules): Promise<{ got: unknown; expected: unknown; detail?: string }>;
export function runStepVector(v: StepVector, file: object, modules?: Modules): Promise<{ got: unknown; expected: unknown }>;
export function runReplayVector(v: ReplayVector, file: object, modules?: Modules): Promise<{ got: unknown; expected: unknown; detail?: string; steps?: unknown }>;
