// DRAFT. The types of present.mjs (OBT Part 4, Present): the proof inside one machine call.
export const PRESENT_META: 'eu.openbusinesstrust/present';
export const PRESENT_A2A: 'https://openbusinesstrust.eu/a2a/present/v0';
export const CALL_BASE_1: 'obt-call-1';
export const NONCE_LIFE_S: 300;
export const CALL_MAX_STEPS: 8;
export const REQUEST_MAX_DEPTH: 64;

export type CallCode = 'ok' | 'no_presentation' | 'bad_form' | 'bad_key' | 'bad_permit' | 'bad_binding' | 'wrong_audience' | 'bad_nonce' | 'call_changed';
/** Each code with the row of Part 4 it comes from; `ok` has none. */
export const CALL_CODES: Readonly<Record<CallCode, string | null>>;

export type Binding = 'http' | 'mcp' | 'a2a';
/** An HTTP request as the receiver got it. `fields`: every header field, a field that came twice is twice in the list. */
export interface HttpCall { binding: 'http'; method: string; target: string; fields: ReadonlyArray<readonly [string, string]>; content?: Uint8Array }
/** An MCP request as it came: its text, or its bytes. */
export interface McpCall { binding: 'mcp'; request: string | Uint8Array }
/** An A2A request: the JSON-RPC request (`jsonrpc`), or the content of the HTTP+JSON binding with the tenant of its path. */
export interface A2aCall { binding: 'a2a'; request: string | Uint8Array; form: 'jsonrpc' | 'http+json'; tenant?: string }
export type Call = HttpCall | McpCall | A2aCall;

/** `word`: `again` when the caller can make the call again with a new nonce and no other change, and it may pass; `final` otherwise. */
export interface CallRefusal { ok: false; code: Exclude<CallCode, 'ok'>; rule: string; word: 'again' | 'final'; detail: string }
export interface CallBase { ok: true; lines: string[]; obtCall: string; key: string; permit: string | null; steps: string[]; deal: string | null; parts: unknown }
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
 */
export interface KeyResultLike {
  verdict: string; keyDigest: string | null; claims: { [name: string]: unknown } | null;
  complete?: boolean; steps?: ReadonlyArray<{ id: string; ok: boolean | null; code?: string; detail?: string }>;
}
/** What this check reads of the answer of checkPermit (permit.mjs). `permitDigest` null: the check could not read the text as a permit, and the call is `bad_permit` (`final`); the digest of ANOTHER permit is a TypeError. */
export interface PermitResultLike {
  verdict: string; permitDigest: string | null; claims: { [name: string]: unknown } | null; signer: { subId: string } | null;
  /** The status list token whose answer the permit check read (permit.mjs). A receiver keeps it with each step that the permit signed (Part 2 OBT-PMT-8.4-01). */
  statusListToken?: string | null;
}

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
  subtle?: SubtleCrypto;
}

export function callDigestOf(lines: readonly string[], subtle?: SubtleCrypto): Promise<string>;
export function callBaseOf(call: Call, subtle?: SubtleCrypto): Promise<CallBase | CallRefusal>;
/** The payload of the KB-JWT a caller signs (OBT-PRS-4.1-03). */
export interface KbClaims { iat: number; aud: string; nonce: string; sd_hash: string; obt_call: string }
export function kbClaimsFor(call: Call, o: { aud: string; nonce: string; iat: number }, subtle?: SubtleCrypto): Promise<KbClaims>;
export function receiverIdProblem(binding: unknown, id: unknown): string | null;
/** The pattern of a `deal`, as the step form has it (`random128`). */
export const DEAL_PATTERN: string;
/** The form of a `deal`: 22 base64url characters that encode 128 bits. */
export function isDeal(value: unknown): boolean;
export function checkCall(call: Call, options: CheckCallOptions): Promise<CallAnswer | CallRefusal>;

/**
 * A receiver's nonces for one process (OBT-PRS-4.3-04, 4.3-05). `give`: a nonce that the store does not keep (16
 * random bytes, the time, a MAC under the store's key). `take`: the NumericDate at which the nonce was given, and the
 * nonce is marked as used; or undefined (not of this store, given after the clock or more than 300 seconds before,
 * used before, or no room to keep one more used nonce: a kept one is never dropped). `replaceKey`: a new key; the key
 * before it counts for 300 seconds more. `size`: the used nonces kept now.
 */
export interface NonceStore { give(): Promise<string>; take(nonce: unknown): Promise<number | undefined>; replaceKey(): void; readonly size: number }
export function makeNonceStore(o?: { now?: () => number; random?: (n: number) => Uint8Array; max?: number; subtle?: SubtleCrypto }): NonceStore;
