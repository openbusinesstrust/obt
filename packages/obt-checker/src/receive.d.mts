import type { SubtleCrypto } from './webCrypto.mjs';
// EXPERIMENTAL: The types of receive.mjs (OBT Part 4 clause 6): the receiver's whole word on one call that carries deal steps.
import type { Call, CallAnswer, CallCode, CallRefusal, CheckCallOptions } from './present.mjs';
import type { StepCode, StepRecord, StepRowNotChecked, StepSigner } from './step.mjs';
import type { GotCode, GotSigner } from './got.mjs';

/** @experimental */
export type ReceiveCode = CallCode | 'bad_step';
/**
 * Each code with the row of Part 4 it comes from; `ok` has none.
 * @experimental
 */
export const RECEIVE_CODES: Readonly<Record<ReceiveCode, string | null>>;
/**
 * The code of a step that another business than the caller's signed (6-01 (5)).
 * @experimental
 */
export const NOT_FROM_CALLER: 'not_from_caller';
/** @experimental */
export const NONCE_META: 'eu.openbusinesstrust/nonce';
/** @experimental */
export const PROBLEM_META: 'eu.openbusinesstrust/problem';
/** @experimental */
export const WORD_META: 'eu.openbusinesstrust/word';
/** @experimental */
export const A2A_ERROR_TYPE: 'type.googleapis.com/google.rpc.ErrorInfo';
/** @experimental */
export const A2A_ERROR_DOMAIN: 'openbusinesstrust.eu';

/**
 * A refused step: its step digest, its code, and `again` (the same step may pass later with no change) or `final`.
 * @experimental
 */
export interface StepProblem { step: string; code: Exclude<StepCode, 'ok'> | 'not_from_caller'; word: 'again' | 'final' }

/**
 * What the receiver's record holds for one step of a call.
 * @experimental
 */
export interface StepInfo {
  /** The got note the receiver gave when it took this step before (6-07). */
  held?: string;
  /**
   * DRAFT: the refusal note that the receiver signed when it refused this step before, when it keeps such notes. With
   * a code whose word is `final`, the step stays refused: the same answer, with that note, and no check.
   */
  refused?: string;
  /** The key or the permit that signed the step, when it is not the call's own. */
  signer?: StepSigner;
  answered?: string;
  record?: StepRecord;
  terms?: Uint8Array;
}
/** @experimental */
export interface StepAsk { index: number; step: string; digest: string; payload: { [name: string]: unknown } }
/** @experimental */
export interface GotAsk { got: string; at: number; from: string; to: string }
/**
 * What the receiver's signer is asked to sign as a refusal note (Part 11 OBT-TRM-7-16): exactly these values, and `permit` when a permit's key signs.
 * @experimental
 */
export interface RefusedAsk { refused: string; code: string; at: number; from: string; to: string }
/** @experimental */
export interface StepTaken {
  index: number; step: string; digest: string; payload: { [name: string]: unknown }; receivedAt: number; note: string; notChecked: StepRowNotChecked[];
  /**
   * For a step that the call's own permit signed: the status list token of that permit that the receiver's permit
   * check read in this call (its `statusListToken`). The receiver keeps it with the step (Part 2 OBT-PMT-8.4-01,
   * Part 11 OBT-TRM-9-04). Left out for any other step, and when that check read no list.
   */
  permitStatus?: string;
}

/** @experimental */
export interface ReceiveOptions extends CheckCallOptions {
  /** The key digests of the receiver's own Business Keys: one or more. */
  own: string[];
  recordOf: (ask: StepAsk) => StepInfo | undefined | null | Promise<StepInfo | undefined | null>;
  /** Signs a got note with exactly these values (and `permit`, when a permit's key signs). */
  signGot: (ask: GotAsk) => string | Promise<string>;
  /**
   * Signs a refusal note with exactly these values (Part 11 OBT-TRM-7-16, 7-17). With it, the receiver gives a
   * refusal note for each step it refuses in a call of the step's signer, when the step is in its form and its `to`
   * is a key of the receiver, and each result holds `refused`. Left out: it signs none.
   */
  signRefused?: (ask: RefusedAsk) => string | Promise<string>;
  /** Records the step and its note. */
  take: (taken: StepTaken) => void | Promise<void>;
  /** A new nonce of this receiver (4.3-01). */
  giveNonce: () => string | Promise<string>;
  /**
   * What the receiver's door file names in `takes` (a member of the file's `obt`; `takes` of `checkDoor`'s answer) (Part 4 OBT-PRS-5.4-04): the versions (0, 1) and the kinds of step
   * that it takes, one or more of each. With it, every step in its form whose version or kind is not named is refused
   * with `not_taken` (final) and checked no further (OBT-PRS-6-09): after the caller is held to the step's business
   * (6-01 (5)) and after a step that the receiver holds already (6-07). A standing step keeps the answer of 6-04.
   * Left out: every version and kind is taken.
   */
  takes?: { versions: number[]; kinds: string[] };
  /** A door only (version 1), with `takeNote`: what the door's record holds for a step it gave at its door. */
  gaveOf?: (ask: GaveAsk) => GaveInfo | undefined | null | Promise<GaveInfo | undefined | null>;
  /** A door only (version 1), with `gaveOf`: records a got note. The door gives that step no more. */
  takeNote?: (note: NoteTaken) => void | Promise<void>;
}

/**
 * DRAFT (5.1-09, version 1). The door is asked for the step with this digest, that it gave to the business of this key.
 * @experimental
 */
export interface GaveAsk { got: string; from: string }
/** @experimental */
export interface GaveInfo {
  /** The step, in its compact form. */
  step: string;
  /** Each time at which the door gave it (NumericDates): one or more. */
  gave: number[];
  sameBusiness?: string[][];
  /** The key or the permit that signed the note, when it is not the call's own. */
  signer?: GotSigner;
}
/** @experimental */
export interface NoteTaken { got: string; at: number; from: string; note: string }
/**
 * A got note the door refused: the step digest the note names, and the code. A refused note never fails the call.
 * @experimental
 */
export interface GotProblem { step: string; code: Exclude<GotCode, 'ok'> | 'not_from_caller' }
/**
 * A step the caller says it refused (`OBT-Step-Problem` of a request). It only informs.
 * @experimental
 */
export interface ToldProblem { step: string; code: string; word: 'again' | 'final' }
/**
 * What a request to a door said of the steps its caller collected. The three members are there only at a door.
 * @experimental
 */
export interface SaidAtDoor { noted?: string[]; gotProblems?: GotProblem[]; told?: ToldProblem[] }

interface Told extends SaidAtDoor { receivedAt: number; got: string[]; nonce: string; /** The receiver's ask (`needs` of the options), in every result of a receiver that has one: it goes out with the nonce. */ needs?: string[]; /** The refusal notes of the call (Part 11 OBT-TRM-7-16), in its order: there only when the receiver signs them (`signRefused`). */ refused?: string[] }
/** @experimental */
export interface ReceiveOk extends Told { ok: true; code: 'ok'; call: CallAnswer; problems: [] }
/** @experimental */
export interface ReceiveBadStep extends Told { ok: false; code: 'bad_step'; rule: string; word: 'again' | 'final'; detail: string; call: CallAnswer; problems: StepProblem[] }
/** @experimental */
export type ReceiveRefusal = CallRefusal & Told & { problems: [] };
/** @experimental */
export type ReceiveResult = ReceiveOk | ReceiveBadStep | ReceiveRefusal;

/** @experimental */
export function receiveCall(call: Call, options: ReceiveOptions): Promise<ReceiveResult>;

/** @experimental */
export const FORM_ROWS: readonly string[];
/** @experimental */
export const REQUEST_MAX_NOTES: 8;
/**
 * The members of a step in its compact form, as ONE flat object (`stepMembersOf` of `./step`), or null when the text is
 * no compact form whose payload is in the two levels of a step. No rule and no signature is read.
 * @experimental
 */
export function payloadOf(compact: string): { [name: string]: unknown } | null;
/**
 * The two key digests are Business Keys of one business: the same key, or one group of the record (Part 11 8.7-06).
 * @experimental
 */
export function oneBusiness(record: { sameBusiness?: string[][] } | undefined | null, a: unknown, b: unknown): boolean;
/**
 * Throws a TypeError when the note is no got note for the step (`at` null: any time).
 * @experimental
 */
export function holdNote(note: string, step: string, at: number | null, subtle?: SubtleCrypto): Promise<void>;
/**
 * The got notes and the step problems of a request to a door (5.1-09), or what is wrong with the form of a field.
 * @experimental
 */
export function requestNotesOf(call: Call, subtle?: SubtleCrypto): Promise<{ ok: true; notes: string[]; told: ToldProblem[] } | { ok: false; detail: string }>;
/** @experimental */
export function readNotes(notes: readonly string[], parts: {
  caller: CallAnswer; keySigner: StepSigner; permitSigner: StepSigner | null;
  gaveOf: NonNullable<ReceiveOptions['gaveOf']>; takeNote: NonNullable<ReceiveOptions['takeNote']>; subtle?: SubtleCrypto;
}): Promise<{ noted: string[]; gotProblems: GotProblem[] }>;
/** @experimental */
export function signersOfCall(answer: CallAnswer, seen: { key: unknown; permit: unknown }): { keySigner: StepSigner; permitSigner: StepSigner | null };
/** @experimental */
export function problemText(problem: { step: string; code: string; word: string }): string;
/** @experimental */
export function gotProblemText(problem: { step: string; code: string }): string;

/** @experimental */
export interface HttpAnswer { status: 200 | 400 | 401 | 403 | 422; fields: Array<[string, string]> }
/**
 * The HTTP status of a refused call (Part 4 5.1-03): 400 for a request not in its form, 401 when the call holds no
 * proof that passes for it, 403 when the receiver refuses the key or the permit (whatever its word), 422 for a refused
 * step. No refusal is a 5xx.
 * @experimental
 */
export function refusalStatusOf(code: string): 400 | 401 | 403 | 422;
/**
 * What MCP and A2A carry about the steps of a call.
 * @experimental
 */
export interface StepsWord { got: string[]; /** The refusal notes (Part 11 OBT-TRM-7-16), when the receiver signed one. */ refused?: string[]; problems?: StepProblem[] }
/** @experimental */
export type McpAnswer = { meta: { [name: string]: unknown } } | { errorData: { [name: string]: unknown } };
/** @experimental */
export type A2aAnswer =
  | { entry: { nonce: string; needs?: string[]; got?: string[] } }
  | { errorInfo: { '@type': typeof A2A_ERROR_TYPE; domain: typeof A2A_ERROR_DOMAIN; reason: string; metadata: { [name: string]: string } } };
/**
 * `at.door` true: the receiver serves a door file (version 1). The answer is the same either way: a refused call has
 * `OBT-Problem` `<code>;<word>`, and the status of `refusalStatusOf` (Part 4 5.1-03).
 * @experimental
 */
export function httpAnswerOf(result: ReceiveResult, at?: { door?: boolean }): HttpAnswer;
/** @experimental */
export function mcpAnswerOf(result: ReceiveResult, at?: { door?: boolean }): McpAnswer;
/** @experimental */
export function a2aAnswerOf(result: ReceiveResult, at?: { door?: boolean }): A2aAnswer;
