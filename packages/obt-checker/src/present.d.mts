import type { SubtleCrypto } from './webCrypto.mjs';
// EXPERIMENTAL: The types of present.mjs (OBT Part 4, Present): the proof inside one machine call.
/** @experimental */
export const PRESENT_META: 'eu.openbusinesstrust/present';
/** @experimental */
export const PRESENT_A2A: 'https://openbusinesstrust.eu/a2a/present/v0';
/** @experimental */
export const CALL_BASE_1: 'obt-call-1';
/** @experimental */
export const NONCE_LIFE_S: 300;
/** @experimental */
export const CALL_MAX_STEPS: 8;
/** @experimental */
export const REQUEST_MAX_DEPTH: 64;

/** @experimental */
export type CallCode = 'ok' | 'no_presentation' | 'bad_form' | 'bad_key' | 'bad_permit' | 'bad_binding' | 'wrong_audience' | 'bad_nonce' | 'call_changed' | 'member_not_shown';
/**
 * A member of a Business Key that a holder may hide (Part 1 OBT-KEY-6.2-01): what a receiver's ask may name.
 * @experimental
 */
export type KeyAskMember = 'business.name' | 'business.tax_id' | 'business.vat_id' | 'business.euid' | 'business.lei' | 'facts.invoiced_net_at_least_eur' | 'facts.volume_period';
/**
 * Those seven members, in the order of Part 1 OBT-KEY-6.2-01.
 * @experimental
 */
export const KEY_ASK_MEMBERS: readonly KeyAskMember[];
/**
 * The HTTP response field that carries a receiver's ask with each nonce, and the ask's place beside the nonce in MCP.
 * @experimental
 */
export const NEEDS_FIELD: 'OBT-Needs';
/** @experimental */
export const NEEDS_META: 'eu.openbusinesstrust/needs';
/**
 * The fault of an ask as a text, or null: a list of 1 to 7 of those members, each once, in that order.
 * @experimental
 */
export function needsFault(needs: unknown): string | null;
/**
 * The ask of the field `OBT-Needs` (the names, a comma between them), or null when the text is no ask.
 * @experimental
 */
export function needsOfText(text: unknown): KeyAskMember[] | null;
/**
 * A reader of an ask reads at most this many names.
 * @experimental
 */
export const ASK_MAX_NAMES: number;
/**
 * An ask as a READER reads it (a door file's `takes.needs`, `OBT-Needs`, the ask of an MCP or an A2A answer): the
 * names that this version knows, in their order; `[]`: in its form, and it names none that this version knows; null:
 * no ask in its form. A name that this version does not know is ignored (a later version may add one).
 * @experimental
 */
export function needsRead(needs: unknown): KeyAskMember[] | null;
/**
 * The ask of a list (MCP, A2A): the names that this version knows, or null: no ask for this reader.
 * @experimental
 */
export function needsOfList(list: unknown): KeyAskMember[] | null;
/**
 * The members of an ask that a checked Business Key does not show (`claims`: what the key check gives back).
 * @experimental
 */
export function membersNotShown(claims: unknown, needs: readonly KeyAskMember[]): KeyAskMember[];
/**
 * For a caller: may it follow an ask that came in an answer? Only when the receiver's signed door file names every
 * member of it (`doorNeeds`: `takes.needs` as checkDoor gives it; null: the file names none).
 * @experimental
 */
export function askWithinDoor(ask: unknown, doorNeeds: readonly string[] | null): boolean;
/**
 * Each code with the row of Part 4 it comes from; `ok` has none. A code that comes from more than one row names each
 * (`call_changed`: `'6-01 (3) or 6-01 (4)'`); a refusal's `rule` is the one row that refused.
 * @experimental
 */
export const CALL_CODES: Readonly<Record<CallCode, string | null>>;

/** @experimental */
export type Binding = 'http' | 'mcp' | 'a2a';
/**
 * An HTTP request as the receiver got it. `fields`: every header field, a field that came twice is twice in the list.
 * @experimental
 */
export interface HttpCall { binding: 'http'; method: string; target: string; fields: ReadonlyArray<readonly [string, string]>; content?: Uint8Array }
/**
 * An MCP request as it came: its text, or its bytes.
 * @experimental
 */
export interface McpCall { binding: 'mcp'; request: string | Uint8Array }
/**
 * An A2A request: the JSON-RPC request (`jsonrpc`), or the content of the HTTP+JSON binding with the tenant of its path.
 * @experimental
 */
export interface A2aCall { binding: 'a2a'; request: string | Uint8Array; form: 'jsonrpc' | 'http+json'; tenant?: string }
/** @experimental */
export type Call = HttpCall | McpCall | A2aCall;

/**
 * `word`: `again` when the call made again may pass: with a new nonce and no other change, or, for `member_not_shown`, with a key that shows the members `missing` names (a key that has no such member never passes); `final` otherwise.
 * @experimental
 */
export interface CallRefusal {
  ok: false; code: Exclude<CallCode, 'ok'>; rule: string; word: 'again' | 'final'; detail: string;
  /** With `member_not_shown` only: the members of the receiver's ask that the key of the call does not show. */
  missing?: KeyAskMember[];
}
/** @experimental */
export interface CallBase { ok: true; lines: string[]; obtCall: string; key: string; permit: string | null; steps: string[]; deal: string | null; parts: unknown }
/** @experimental */
export interface CallAnswer {
  ok: true; code: 'ok'; binding: Binding; keyDigest: string; permitDigest: string | null; signedWith: 'key' | 'permit';
  obtCall: string; nonce: string; iat: number; steps: string[]; deal: string | null; parts: unknown;
}

/**
 * What this check reads of the answer of checkKey (index.mjs). `complete` and `steps`, when the result has them:
 * `complete` true, or left out, is as with no word on it. Any other value: the call is `bad_key` (the word `again`)
 * unless `steps` show that the key binding is the one step left out (index.mjs keyCheckGaps). `steps` has the type
 * that the permit check reads (permit.d.mts PermitKey), for checkCall hands this result to `checkPermit`.
 * `keyDigest` null: the check could not read the text as a key (checkKey answers so for a text that does not decode).
 * The text is the caller's: the call is `bad_key`, the word `final`. The digest of ANOTHER key is the receiver's own
 * error: a TypeError.
 * @experimental
 */
export interface KeyResultLike {
  /** `do_not_rely` gives the word `again`, unless `steps` show a status read as cancelled (`status_invalid`): `final`. */
  verdict: string; keyDigest: string | null; claims: { [name: string]: unknown } | null;
  complete?: boolean; steps?: ReadonlyArray<{ id: string; ok: boolean | null; code?: string; detail?: string }>;
}
/**
 * What this check reads of the answer of checkPermit (permit.mjs). `permitDigest` null: the check could not read the text as a permit, and the call is `bad_permit` (`final`); the digest of ANOTHER permit is a TypeError.
 * @experimental
 */
export interface PermitResultLike {
  verdict: string; permitDigest: string | null; claims: { [name: string]: unknown } | null; signer: { subId: string } | null;
  /** `do_not_rely` gives the word `again`, unless these show a cancel (`status`: `status_invalid`, `cancelled_after`,
   * `permit_cancelled`) or a permit of another key (`anchor`: `wrong_key`, `key_not_valid`): `final` (Part 4 6-02). */
  steps?: ReadonlyArray<{ id: string; ok: boolean | null; code?: string; detail?: string }>;
  /** The status list token whose answer the permit check read (permit.mjs). A receiver keeps it with each step that the permit signed (Part 2 OBT-PMT-8.4-01). */
  statusListToken?: string | null;
}

/** @experimental */
export interface CheckCallOptions {
  /** This receiver's own id (OBT-PRS-4.1-04). */
  receiver: string;
  now?: Date;
  /** The key check of this receiver. It gets the Business Key as sent, without its KB-JWT. */
  checkKey: (key: string) => KeyResultLike | Promise<KeyResultLike>;
  /** The permit check of this receiver. Left out: it takes no permit. It gets the permit without its KB-JWT. */
  checkPermit?: (permit: string, key: KeyResultLike) => PermitResultLike | Promise<PermitResultLike>;
  /**
   * Is the Business Key of the call sealed by an issuer on the OBT issuer list? `keySealOf` of this package with this
   * receiver's issuer list: it reads no network. Only a call whose key is sealed spends a nonce (OBT-PRS-6-03).
   */
  keySealed: (key: string) => boolean | Promise<boolean>;
  /** Takes a nonce out of this receiver's store: the NumericDate at which it was given, or undefined. */
  takeNonce: (nonce: string) => number | undefined | Promise<number | undefined>;
  /**
   * Reads a nonce of this receiver's store and takes nothing: the NumericDate at which it was given, or undefined (the
   * store's `peek`). Optional. Asked only for a KB-JWT that OBT-PRS-6-02 would refuse with `again` for its `iat` alone:
   * a nonce given more than 300 seconds after that `iat` shows a caller's clock that is behind, and the word is `final`.
   */
  peekNonce?: (nonce: string) => number | undefined | Promise<number | undefined>;
  /**
   * The receiver's ask (version 1, draft): the members of a Business Key that a call must show, as its door file names
   * them in `takes.needs`. A call whose key passes and does not show one is refused with `member_not_shown` (`again`).
   */
  needs?: readonly KeyAskMember[];
  subtle?: SubtleCrypto;
}

/** @experimental */
export function callDigestOf(lines: readonly string[], subtle?: SubtleCrypto): Promise<string>;
/** @experimental */
export function callBaseOf(call: Call, subtle?: SubtleCrypto): Promise<CallBase | CallRefusal>;
/**
 * The names of the top level of the KB-JWT of a call: with `obt`, all that it holds (OBT Part 0, the naming rule).
 * @experimental
 */
export const CALL_PROOF_TOP: readonly ['iat', 'aud', 'nonce', 'sd_hash'];
/**
 * The payload of the KB-JWT a caller signs (OBT-PRS-4.1-03): the call digest is `obt.call`, the one member of `obt`.
 * @experimental
 */
export interface KbClaims { iat: number; aud: string; nonce: string; sd_hash: string; obt: { call: string } }
/** @experimental */
export function kbClaimsFor(call: Call, o: { aud: string; nonce: string; iat: number }, subtle?: SubtleCrypto): Promise<KbClaims>;
/**
 * The digest of the call that a KB-JWT's payload names, or null: `obt.call` of a payload that holds exactly `iat`, `aud`,
 * `nonce`, `sd_hash` and `obt`, with `obt` exactly `call`, a call digest in its form (`sha256:` and the base64url of 32
 * bytes, no padding, in its one spelling). The ONE reader of a call proof (`checkCall` uses it): a
 * receiver that holds a KB-JWT's claims (`kbClaims` of `checkPermit`) reads the call here, never `obt.call` by hand.
 * @experimental
 */
export function callNamedBy(kbClaims: unknown): string | null;
/** @experimental */
export function receiverIdProblem(binding: unknown, id: unknown): string | null;
/**
 * The pattern of a `deal`, as the step form has it (`random128`).
 * @experimental
 */
export const DEAL_PATTERN: string;
/**
 * The form of a `deal`: 22 base64url characters that encode 128 bits.
 * @experimental
 */
export function isDeal(value: unknown): boolean;
/** @experimental */
export function checkCall(call: Call, options: CheckCallOptions): Promise<CallAnswer | CallRefusal>;

/**
 * A receiver's nonces for one process (OBT-PRS-4.3-04, 4.3-05). `give`: a nonce that the store does not keep (16
 * random bytes, the time, a MAC under the store's key). `take`: the NumericDate at which the nonce was given, and the
 * nonce is marked as used; or undefined (not of this store, given after the clock or more than 300 seconds before,
 * used before, or no room to keep one more used nonce: a kept one is never dropped). `replaceKey`: a new key; the key
 * before it counts for 300 seconds more. `size`: the used nonces kept now.
 * @experimental
 */
export interface NonceStore { give(): Promise<string>; take(nonce: unknown): Promise<number | undefined>; /** As take, but it marks nothing. */ peek(nonce: unknown): Promise<number | undefined>; replaceKey(): void; readonly size: number }
/** @experimental */
export function makeNonceStore(o?: { now?: () => number; random?: (n: number) => Uint8Array; max?: number; subtle?: SubtleCrypto }): NonceStore;
