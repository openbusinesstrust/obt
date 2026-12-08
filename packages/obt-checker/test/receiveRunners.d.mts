// DRAFT. The types of receiveRunners.mjs and of fixtures/receive-vectors.json.
import type * as Receive from '../src/receive.mjs';

export interface ReceiveVector {
  name: string; about: string; call: Record<string, unknown>; receiver: string; now: number; now_ms?: number; nonces: Record<string, number>;
  keyResult: unknown; permitResult?: unknown; takesPermit?: false; own: string[]; give: string;
  /** The refusal notes that the receiver's signer gives, by step digest (Part 11 OBT-TRM-7-16). With the member, the receiver signs refusal notes. */
  refusals?: Record<string, unknown>;
  /** What the receiver's door file names in `takes` (Part 4 OBT-PRS-6-09): the versions and the kinds of step that it takes. */
  doorTakes?: { versions: number[]; kinds: string[] };
  records: Record<string, unknown>; notes: Record<string, string>;
  expect: { result: Record<string, unknown>; events: string[]; signed: unknown[]; taken: unknown[]; /** What the signer was asked to sign as refusal notes. Left out: none. */ refusedAsked?: unknown[]; http: unknown; mcp: unknown; a2a: unknown };
}
export interface ReceiveThrow {
  name: string; vector: string; omit?: string[]; raw?: Record<string, unknown>; give?: unknown; records?: Record<string, unknown>; notes?: Record<string, unknown>; refusals?: Record<string, unknown>;
  events: string[]; spent: boolean; takes: number;
}
export interface ReceiveFile { codes: Record<string, string | null>; constants: Record<string, unknown>; vectors: ReceiveVector[]; throws: ReceiveThrow[] }

export function runReceiveVector(v: ReceiveVector, m: typeof Receive): Promise<string[]>;
export function runReceiveThrow(t: ReceiveThrow, file: ReceiveFile, m: typeof Receive): Promise<string[]>;
export function runReceiveTables(file: ReceiveFile, m: typeof Receive): string[];
