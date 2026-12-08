/**
 * DRAFT. The runners of the vectors of the deal drafts (see dealRunners.mjs). Each gives the list of what differs from
 * the vector's `expect`: an empty list = the vector passes. `modules`: the exports of the module, or modules, under test.
 */
export interface DealVectorEntry {
  name: string; step: string; at: number; reached?: number; standingInForce?: boolean; refused?: boolean;
  /** When the business got the answer that carried the other side's got note (OBT-TRM-7-13). */
  notedAt?: number;
  /** What the other side's refusal note for a step the business sent carries (OBT-TRM-7-19). */
  refusal?: { code: string; at: number };
  /** When the business got the answer that carried that refusal note: the note that came first decides (OBT-TRM-7-19). */
  refusalNotedAt?: number;
  /** false = cancelled, null = the business does not say, left out = valid. */
  answeredSignerValid?: boolean | null;
  /** Version 1 (draft), 8.9-04: the business's own fact that it holds the agreement that the step's `follows` names; and what the check's answer names. */
  followsHeld?: boolean; follows?: boolean;
  check?: string; applied?: string; record?: Record<string, unknown>;
}
export interface DealVector { name: string; rule?: string; mode?: 'replay'; own: string[]; entries: DealVectorEntry[]; expect: Record<string, unknown> }
export interface DealVectorFile {
  about: string; keys: Record<string, JsonWebKey>; key_exp: number;
  permit: { digest: string; publicKey: JsonWebKey; subId: string; acts: string[]; admExp: number };
  vectors: DealVector[];
}
export interface GotVector { name: string; note: unknown; options: Record<string, unknown>; expect: { code: string; rule?: string; notChecked?: string[] } }
export interface GotThrow { name: string; note: unknown; options: Record<string, unknown> }
export interface InvoiceVector { name: string; options: Record<string, unknown>; expect: { code: string; approve?: string[] } }
export interface PayToVector { name: string; own: string[]; entries: Array<{ step: string; at: number; refused?: boolean }>; expect: { code: string } & Record<string, unknown> }
export interface DealFileVector {
  name: string; file: unknown;
  /** What the reader brings beside its keys. */
  reader?: { sameBusiness?: string[][] };
  /** The file's last entry again and again, until the file has this many entries. */
  fill?: number;
  /** The reader holds no key and no permit. */
  holdsNone?: true;
  /** What the reader holds more, or in place of a key of `signers`: by key digest. */
  holds?: Record<string, unknown>;
  /** The reader's `signerOf` answers later: it gives a promise. */
  later?: true;
  /** What the reader's own key check and permit check answer for a key or a permit that the deal file carries, by its digest, or by the exact text when it is a member (two texts may have one digest). A check with no member is not given. */
  checks?: { keys?: Record<string, unknown>; permits?: Record<string, unknown> };
  expect: { bad?: true; ok?: boolean; problems?: Array<[number | null, string]>; codes?: Array<string | null>; times?: Array<string | null>; rests?: unknown; agreement?: string | null; steps?: number; late?: number; notChecked?: Array<[number, string, boolean]>;
    /** The checks the reader was asked for, in order: ["key", key digest, time], ["permit", permit digest, time, the key digest of the key result it got, or null]. */
    asked?: Array<[string, string, number] | [string, string, number, string | null]> };
}
export interface DealFileVectorFile { about: string; signers: Record<string, { keyDigest: string; publicKey: JsonWebKey; exp: number }>; permits?: Record<string, { permitDigest: string; publicKey: JsonWebKey; subId: string; acts: string[]; admExp: number }>; vectors: DealFileVector[] }
export function runDealVector(v: DealVector, file: DealVectorFile, modules: object): Promise<string[]>;
export function runGotVector(v: GotVector, modules: object): Promise<string[]>;
export function runGotThrow(t: GotThrow, modules: object): Promise<string[]>;
/** A refusal note vector (Part 11 clause 7.2): a note that passes names the code it carries and that code's word. */
export interface RefusedVector { name: string; note: unknown; options: Record<string, unknown>; expect: { code: string; rule?: string; notChecked?: string[]; stepCode?: string; word?: 'again' | 'final' } }
export function runRefusedVector(v: RefusedVector, modules: object): Promise<string[]>;
export function runRefusedThrow(t: GotThrow, modules: object): Promise<string[]>;
export function runRefusalWords(again: string[], modules: object, stepCodes: Record<string, string | null>): string[];
/** A table of codes of a module against the fixture's own: the same codes, each with its row; frozen. */
export function runCodeTable(table: unknown, want: Record<string, string | null>, name: string): string[];
export function runInvoiceVector(v: InvoiceVector, modules: object): string[];
export function runPayToVector(v: PayToVector, modules: object): Promise<string[]>;
export interface PaymentVector { name: string; note: unknown; options: Record<string, unknown>; expect: { code: string; payload?: Record<string, unknown>; notChecked?: string[] } }
export function runPaymentVector(v: PaymentVector, modules: object): Promise<string[]>;
export function runPaymentThrow(t: { name: string; note: unknown; options: unknown }, modules: object): Promise<string[]>;
export interface BankPayToVector { name: string; own: string[]; entries: Array<{ step: string; at: number }>; account: unknown; expect: { code: string } & Record<string, unknown> }
export function runBankPayToVector(v: BankPayToVector, modules: object): Promise<string[]>;
export interface AccountDigestRow { name: string; salt: unknown; account: unknown; digest?: string | null; throws?: true }
export function runAccountDigest(row: AccountDigestRow, modules: object): Promise<string[]>;
export function runReplayVector(v: DealFileVector, file: DealFileVectorFile, modules: object): Promise<string[]>;
export interface DealFileThrow { name: string; file: unknown; reader: Record<string, unknown>; holdsNone?: true; holds?: Record<string, unknown>; checks?: { keys?: Record<string, unknown>; permits?: Record<string, unknown> } }
export function runReplayThrow(t: DealFileThrow, file: DealFileVectorFile, modules: object): Promise<string[]>;
/** A door file with the inputs of its check (door-vectors.json). `file`: the compact form, { head, pad }, or any other value. */
export interface DoorVector { name: string; file: unknown; options: Record<string, unknown>; expect: { code: string; rule?: string; notChecked?: string[]; peek: string } }
export function runDoorVector(v: DoorVector, modules: object): Promise<string[]>;
export interface DoorThrow { name: string; file: unknown; options: Record<string, unknown> }
export function runDoorThrow(t: DoorThrow, modules: object): Promise<string[]>;
export interface DoorOutcomeRow { name: string; fetched: unknown; options: Record<string, unknown>; expect: { read?: string; versions?: number[]; why?: string | null; /** The file was checked and refused: the outcome carries that check. */ checked?: true; throws?: true } }
export function runDoorOutcome(row: DoorOutcomeRow, modules: object): Promise<string[]>;
export interface StandingForRow { name: string; standing: Array<{ uri: string; step: string; for: string[] }>; call: unknown; expect: string[] }
export function runStandingFor(row: StandingForRow, modules: object): string[];
export function runStandingForThrow(row: { name: string; standing: unknown; call: unknown }, modules: object): Promise<string[]>;
/** The word of Part 4 6-06 for each refusal code (STEP_AGAIN, againOrFinal), held against the step vectors. */
export function runAgainCheck(vectors: Array<{ name: string; step: unknown; options?: object; expect: { code: string } }>, modules: object): string[];
