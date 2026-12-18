import type { SubtleCrypto } from './webCrypto.mjs';
// EXPERIMENTAL: The types of collect.mjs (OBT Part 4, 5.1-08 and 5.1-09; version 1): a business with no server collects the
// steps that wait for it at the other side's door.
import type { Call, CallAnswer, CallRefusal, CheckCallOptions } from './present.mjs';
import type { PermitCheckResult } from './permit.mjs';
import type { StepSigner } from './step.mjs';
import type { GotAsk, GotProblem, ReceiveOptions, StepAsk, StepInfo, StepProblem, StepTaken, ToldProblem } from './receive.mjs';

/** @experimental */
export const COLLECT_MAX_STEPS: 8;
/**
 * The most characters in one Agent Permit that a collection answer carries (as a deal file, Part 11 J-03).
 * @experimental
 */
export const COLLECT_MAX_PERMIT_CHARS: 65536;
/** @experimental */
export const STEPS_CONTENT_TYPE: 'application/obt-steps+json';
/**
 * A collected step that is not of the asked deal, or not made by the door's business (5.1-09). Its word is `final`.
 * @experimental
 */
export const NOT_FROM_DOOR: 'not_from_door';
/**
 * The answer of a door that is not in its form: the collector takes no step from it.
 * @experimental
 */
export const BAD_ANSWER: 'bad_answer';

/**
 * What the door's record holds for a deal.
 * @experimental
 */
export interface DealHeld {
  /** Each step of the deal, in the order the door made or got them. `noted`: the door holds a got note for it. */
  steps: Array<{ step: string; noted: boolean }>;
  sameBusiness?: string[][];
  /** The Agent Permits that the door's own agents signed steps of the deal with: each in its compact form with no KB-JWT. */
  permits?: string[];
}
/**
 * The door records that it gave these steps (their digests) to the caller (its key digest) at this time.
 * @experimental
 */
export interface Give { deal: string; to: string; steps: string[]; at: number }

/** @experimental */
export interface CollectOptions extends CheckCallOptions {
  /** The key digests of the door's own Business Keys: one or more. */
  own: string[];
  giveNonce: () => string | Promise<string>;
  dealOf: (ask: { deal: string }) => DealHeld | undefined | null | Promise<DealHeld | undefined | null>;
  gave: (give: Give) => void | Promise<void>;
  gaveOf: NonNullable<ReceiveOptions['gaveOf']>;
  takeNote: NonNullable<ReceiveOptions['takeNote']>;
}

interface Said { receivedAt: number; noted: string[]; gotProblems: GotProblem[]; told: ToldProblem[]; nonce: string; /** The door's ask (`needs` of the options), in every result of a door that has one: it goes out with the nonce (Part 4 4.4-01). */ needs?: string[] }
/**
 * `permits`: the permit of each step of `steps` that names one and that the door's record holds, once (5.1-08).
 * @experimental
 */
export interface CollectOk extends Said { ok: true; code: 'ok'; call: CallAnswer; deal: string; steps: string[]; more: boolean; permits: string[] }
/** @experimental */
export type CollectRefusal = CallRefusal & Said & { steps: []; more: false; permits: [] };
/** @experimental */
export type CollectResult = CollectOk | CollectRefusal;

/**
 * The door's whole word on one `GET` at its door. A `POST` there goes to receiveCall.
 * @experimental
 */
export function collectCall(call: Call, options: CollectOptions): Promise<CollectResult>;

/** @experimental */
export interface HttpCollectAnswer { status: 200 | 400 | 401 | 403; fields: Array<[string, string]>; content: Uint8Array | null }
/** @experimental */
export function httpCollectAnswerOf(result: CollectResult): HttpCollectAnswer;

/** @experimental */
export interface TakeOptions {
  /** The deal the collector asked for. */
  deal: string;
  /** The key digest of the Business Key of the door's business. */
  door: string;
  /** That key, as checkStep takes a signer. */
  signer?: StepSigner;
  /** The key digests of the collector's own Business Keys: one or more. */
  own: string[];
  /** The time of the answer: the receive time of each step in it. */
  now?: Date;
  recordOf: (ask: StepAsk) => StepInfo | undefined | null | Promise<StepInfo | undefined | null>;
  signGot: (ask: GotAsk) => string | Promise<string>;
  take: (taken: StepTaken) => void | Promise<void>;
  /**
   * The collector's own check of a permit of the answer (checkPermit of permit.mjs, with the Business Key that the
   * permit names). Asked only for a permit that a step names and that the collector's record does not hold, once.
   * Left out: the collector takes no permit from an answer.
   */
  checkPermit?: (permit: string) => AnswerPermitResult | Promise<AnswerPermitResult>;
  subtle?: SubtleCrypto;
}
/**
 * What the collector reads of the answer of its own permit check: `signer` is the input `signer` of checkStep.
 * @experimental
 */
export type AnswerPermitResult = Pick<PermitCheckResult, 'verdict' | 'permitDigest' | 'signer'>;
/**
 * A refused collected step. `not_from_door` is the collector's own code.
 * @experimental
 */
export type CollectedProblem = Omit<StepProblem, 'code'> & { code: StepProblem['code'] | 'not_from_door' };
/** @experimental */
export interface TakeOk { ok: true; code: 'ok'; receivedAt: number; got: string[]; problems: CollectedProblem[]; more: boolean }
/** @experimental */
export interface TakeBadAnswer { ok: false; code: 'bad_answer'; detail: string; receivedAt: number; got: []; problems: []; more: false }
/** @experimental */
export type TakeResult = TakeOk | TakeBadAnswer;

/**
 * The collector's whole word on one answer of a door.
 * @experimental
 */
export function takeCollected(answer: { status: number; fields: Array<[string, string]>; content: Uint8Array | null }, options: TakeOptions): Promise<TakeResult>;
/**
 * The fields of the collector's next call to the door: `OBT-Got`, `OBT-Step-Problem`. A field is never empty.
 * @experimental
 */
export function nextFieldsOf(result: TakeResult): Array<[string, string]>;
