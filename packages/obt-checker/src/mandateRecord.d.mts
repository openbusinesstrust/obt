import type { SubtleCrypto } from './webCrypto.mjs';
// INTERNAL: the types of mandateRecord.mjs, which the replay (./mandateReplay) and the AuthZEN decision point
// (./authzen) share. No `exports` path names it: it may change with any release.
/** @internal */
export const TOTALS: ReadonlySet<string>;
/** @internal */
export function constraintsOf(mandate: Record<string, unknown>): Array<Record<string, unknown>>;
/** @internal */
export interface RecordChain { count: number; prev: string | null; leftOut: number; lastAt: number }
/** @internal */
export function newChain(): RecordChain;
/** @internal */
export type RecordRefusal = { ok: false; code: string; detail: string };
/** @internal */
/** @internal An entry whose place in the chain holds and whose other members break 11.3-03 (11.3-12). */
export interface EntrySetAside { seq: number; at: number; event: string; step: string | null; detail: string }
/** @internal */
export function readEntry(item: string | { left_out: string }, chain: RecordChain, options: { rules: Record<string, unknown>; subtle: SubtleCrypto }): Promise<RecordRefusal | { ok: true; entry: Record<string, unknown> | null; setAside?: EntrySetAside }>;
/** @internal */
export function readRecordParts(exported: Record<string, unknown>, options: { rules: Record<string, unknown>; subtle: SubtleCrypto }): Promise<RecordRefusal | ({ ok: true } & Record<string, unknown>)>;
/** @internal */
export function recordWalker(parts: Record<string, unknown>, options?: { subtle?: SubtleCrypto; onSigned?: ((...args: unknown[]) => Promise<void>) | null }): Record<string, unknown>;
/** @internal */
export function questionOf(version: unknown, step: { payload: Record<string, unknown> }, at: number, facts: unknown, history: unknown[], kept: Map<string, unknown>): RecordRefusal | { ok: true; question: Record<string, unknown>; facts: unknown };
/** @internal */
export function approverOf(options: { digests: string[]; approvalByDigest: Map<string, unknown>; step: string; compact: string; approvers: unknown[]; subtle: SubtleCrypto }): Promise<string | null>;
