// DRAFT. The types of collectRunners.mjs and of fixtures/collect-vectors.json.
import type * as Collect from '../src/collect.mjs';
import type * as Receive from '../src/receive.mjs';

interface AtDoor {
  name: string; about: string; call: Record<string, unknown>; receiver: string; now: number; now_ms?: number; nonces: Record<string, number>;
  keyResult: unknown; permitResult?: unknown; takesPermit?: false; own: string[]; give: string; gaveRecord: Record<string, unknown>;
}
export interface DoorVector extends AtDoor {
  kernel: 'collect'; deals: Record<string, unknown>;
  expect: { result: Record<string, unknown>; events: string[]; gaveCalls: unknown[]; notesTaken: unknown[]; http: unknown };
}
export interface PostVector extends AtDoor {
  kernel: 'receive'; door: boolean; records: Record<string, unknown>; notes: Record<string, string>;
  expect: { result: Record<string, unknown>; events: string[]; notesTaken: unknown[]; signed: unknown[]; taken: unknown[]; http: unknown };
}
export interface TakeVector {
  name: string; about: string; answer: { status: number; fields: Array<[string, string]>; content_text: string | null };
  deal: string; door: string; signer?: unknown; own: string[]; now: number; now_ms?: number; records: Record<string, unknown>; notes: Record<string, string>;
  /** What the collector's own permit check answers for a permit of the answer, by permit digest, or by the exact text when it is a member (two texts may have one digest). Left out: it takes no permit. */
  permitResults?: Record<string, unknown>;
  expect: { result: Record<string, unknown>; events: string[]; signed: unknown[]; taken: unknown[]; next: Array<[string, string]> };
}
export interface CollectThrow {
  name: string; kernel: 'collect' | 'receive' | 'take'; vector: string; omit?: string[]; raw?: Record<string, unknown>; give?: unknown; method?: string;
  deals?: Record<string, unknown>; gaveRecord?: Record<string, unknown>; records?: Record<string, unknown>; notes?: Record<string, unknown>; permitResults?: Record<string, unknown>;
  events: string[]; spent?: boolean;
}
export interface CollectFile { constants: Record<string, unknown>; door: DoorVector[]; post: PostVector[]; take: TakeVector[]; throws: CollectThrow[] }

export function runDoorVector(v: DoorVector, m: typeof Collect): Promise<string[]>;
export function runPostVector(v: PostVector, r: typeof Receive): Promise<string[]>;
export function runTakeVector(v: TakeVector, m: typeof Collect): Promise<string[]>;
export function runCollectThrow(t: CollectThrow, file: CollectFile, m: typeof Collect, r: typeof Receive): Promise<string[]>;
export function runCollectTables(file: CollectFile, m: typeof Collect, r: typeof Receive): string[];
export function runCollectFile(file: CollectFile, m: typeof Collect, r: typeof Receive): Promise<Array<[string, string[]]>>;
