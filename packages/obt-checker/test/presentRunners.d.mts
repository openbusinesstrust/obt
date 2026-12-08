// DRAFT. The types of presentRunners.mjs and of fixtures/present-vectors.json.
import type * as Present from '../src/present.mjs';

export interface PresentExpect {
  code: string; rule?: string; word?: 'again' | 'final'; base: string; lines?: string[]; obtCall?: string;
  keyAsked: string | null; permitAsked: string | null; noncesAsked: string[]; answer?: unknown;
}
export interface PresentVector {
  name: string; call: Record<string, unknown>; receiver: string; now: number; keyResult: unknown; permitResult?: unknown; takesPermit?: false;
  nonces: Record<string, number>; expect: PresentExpect; again?: { keyResult?: unknown; expect: PresentExpect }; taint?: string;
}
export interface PresentThrow extends Omit<PresentVector, 'expect' | 'call'> { call?: Record<string, unknown>; call_raw?: unknown; omit?: string[]; raw?: Record<string, unknown> }
export interface ReceiverIdRow { binding: unknown; id: unknown; ok: boolean }
export interface DealIdRow { value: unknown; ok: boolean }
export interface KbClaimsRow { name: string; call: Record<string, unknown>; aud: string; nonce: string; iat: number; expect: { claims?: unknown; throws?: true } }
export interface NonceStoreRow { name: string; max?: number; ops: unknown[][]; expect: unknown[] }
export interface PresentFile {
  codes: Record<string, string | null>; constants: Record<string, unknown>; names: { key: string; permit: string };
  vectors: PresentVector[]; throws: PresentThrow[]; receiver_ids: ReceiverIdRow[]; deal_ids: DealIdRow[]; kb_claims: KbClaimsRow[]; nonce_store: NonceStoreRow[];
}

export function callOf(c: unknown): Present.Call;
export function runPresentVector(v: PresentVector, m: typeof Present): Promise<string[]>;
export function runPresentThrow(v: PresentThrow, m: typeof Present): Promise<string[]>;
export function runReceiverId(row: ReceiverIdRow, m: typeof Present): string[];
export function runDealId(row: DealIdRow, m: typeof Present): string[];
export function runKbClaims(row: KbClaimsRow, m: typeof Present): Promise<string[]>;
export function runNonceStore(row: NonceStoreRow, m: typeof Present): string[];
export function runPresentTables(file: PresentFile, m: typeof Present): string[];
