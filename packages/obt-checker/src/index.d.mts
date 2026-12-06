/** The OBT receipt checker (Part 3 clause 8.2). See index.mjs. */
export type StepId = 'parse' | 'header' | 'signature' | 'timestamp' | 'revocation' | 'disclosures' | 'claims' | 'type' | 'time' | 'status' | 'binding';
export type StatusWord = 'valid' | 'invalid' | 'suspended' | 'withdrawn' | 'replaced' | 'unknown';

export interface CheckStep {
  id: StepId;
  /** true passed, false failed, null not run. */
  ok: boolean | null;
  code: string;
  detail: string;
}

export interface CheckResult {
  verdict: 'valid' | 'unknown_issuer' | 'do_not_rely' | 'not_valid';
  /** true only when all eleven steps ran. */
  complete: boolean;
  /** As the seal certificate names it (OBT-RCP-8-02); anchorIndex: which of `trustAnchors` the chain reached, -1 none. */
  issuer: { name: string | null; id: string | null; anchored: boolean; anchorIndex: number } | null;
  claims: Record<string, unknown> | null;
  status: StatusWord | null;
  /** The status list token's iat (seconds) when the status was read, else null. */
  statusListIat: number | null;
  /** A time stamp from a trusted authority that holds: the chain was checked at `at` (ISO), not now (OBT-RCP-10-04). */
  timeStamp: { at: string; tsa: string } | null;
  steps: CheckStep[];
}

export interface CheckOptions {
  /** DER certificates of the OBT issuer list. None: every chain is "an unknown issuer" (OBT-RCP-8-02). */
  trustAnchors?: Uint8Array[];
  /**
   * For each of `trustAnchors`, the organizationIdentifiers of the issuers the OBT issuer list names under it (OBT-RCP-10-06).
   * A chain to that anchor whose seal names another identifier is "an unknown issuer". null or absent: no pin.
   */
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  now?: Date;
  /** The rules of Annex A.1, clause 5 and the country annex (the package's `./rules`). */
  checkClaims?: (claims: Record<string, unknown>) => { failures: string[] };
  /** The bytes of the receipt type's metadata file. */
  typeMetadata?: Uint8Array;
  /** Reads a status list token (statuslist+jwt) at its URI. With `fetchCrl`, the only network a check uses (OBT-RCP-8-01). */
  fetchStatusList?: (uri: string) => Promise<string>;
  /** The bytes of the document in hand (step 9). */
  document?: Uint8Array;
  /** The receipt's RFC 3161 time stamp: the bytes served at `<address>/timestamp` (application/timestamp-reply). */
  timeStamp?: Uint8Array;
  /** DER certificates of the trusted (qualified) time-stamp authorities. A stamp from another one is not relied on. */
  timeStampAnchors?: Uint8Array[];
  /**
   * DER CRLs a holder passes along (OBT-RCP-10-07), beside the ones `fetchCrl` reads (at most 8 of each). Each one its
   * issuer signed may show a revocation. It shows that a certificate was NOT revoked only to a checker that cannot fetch
   * that certificate's CRL (no `fetchCrl`, or no distribution point), and only when issued at or after the time checked.
   */
  revocationLists?: Uint8Array[];
  /**
   * Reads a DER CRL at a certificate's CRL distribution point (OBT-RCP-10-07). When given, each certificate's own point
   * is always read, once per check: an older CRL a holder passes cannot hide a newer one.
   */
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
  subtle?: SubtleCrypto;
}

export const STATUS_WORDS: Readonly<Record<number, StatusWord>>;
export const STEP_IDS: readonly StepId[];

/** The Business Key checker (OBT Part 1 clause 8.2). */
export type KeyStepId = 'parse' | 'header' | 'signature' | 'revocation' | 'disclosures' | 'claims' | 'type' | 'time' | 'status' | 'holder';

export interface KeyCheckStep {
  id: KeyStepId;
  /** true passed, false failed, null not run. */
  ok: boolean | null;
  code: string;
  detail: string;
}

export interface KeyCheckResult {
  verdict: 'valid' | 'unknown_issuer' | 'do_not_rely' | 'not_valid';
  /** true only when all ten steps ran. */
  complete: boolean;
  issuer: { name: string | null; id: string | null; anchored: boolean; anchorIndex: number } | null;
  claims: Record<string, unknown> | null;
  /** One bit per key (OBT-KEY-8-02): 0 valid, 1 invalid. */
  status: 'valid' | 'invalid' | null;
  statusListIat: number | null;
  /** The key's name (OBT-KEY-6.4-01), the same for every presentation; null when the key, its KB-JWT included, cannot be parsed. */
  keyDigest: string | null;
  /**
   * A KB-JWT of the key's holder key, for this checker and nonce (8-04): true. None (when the check reached the holder
   * step), or refused: false. Not compared, or the check stopped before the holder step: null.
   */
  holderBound: boolean | null;
  steps: KeyCheckStep[];
}

export interface KeyCheckOptions {
  trustAnchors?: Uint8Array[];
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  now?: Date;
  /** The rules of Part 1 Annex A.1, clause 5 and Annex A.3 (the package's `./key-rules`). */
  checkClaims?: (claims: Record<string, unknown>) => { failures: string[] };
  /** The bytes of the key type's metadata file. */
  typeMetadata?: Uint8Array;
  fetchStatusList?: (uri: string) => Promise<string>;
  revocationLists?: Uint8Array[];
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
  /** This checker, as a KB-JWT names it in `aud` (8-04). */
  audience?: string;
  /** The nonce this checker gave the business (8-04). */
  nonce?: string;
  /** An OpenID4VP presentation: a key with no KB-JWT is refused (HAIP 1.0 clause 6.1.1.1). */
  requireHolderBinding?: boolean;
  subtle?: SubtleCrypto;
}

export const KEY_STEP_IDS: readonly KeyStepId[];
/** OBT-KEY-8-04: a KB-JWT's iat within this many seconds of now. */
export const KEY_BINDING_MAX_AGE_S: number;
/** Part 3 OBT-RCP-9.3-02: a status list token's `exp` at most this many seconds after its `iat` (the permit's reader refuses a longer one). */
export const STATUS_LIST_MAX_LIFE_S: number;
/**
 * OBT-KEY-8-04 (and OBT-PMT-8.3-06): the KB-JWT a Business Key or an Agent Permit is shown with. `noun` ('key' or
 * 'permit') names which in the answer's words. ok null: no audience or nonce given to compare.
 */
export function holderBindingOf(subtle: SubtleCrypto, kbJws: unknown, shown: string, cnf: unknown,
  options: { audience?: string; nonce?: string; requireHolderBinding?: boolean }, now: Date, noun?: string): Promise<{ ok: boolean | null; code: string; detail: string }>;
export function checkKey(compact: string, options?: KeyCheckOptions): Promise<KeyCheckResult>;
export function keyDigestOf(compact: string, subtle?: SubtleCrypto): Promise<string>;
export function checkReceipt(compact: string, options?: CheckOptions): Promise<CheckResult>;
export function b64urlToBytes(s: string): Uint8Array;
/** Step 9 alone: is `bytes` the document `document` (the receipt's `document` claim) names? null = not confirmed. */
export function bindingOf(document: unknown, bytes: Uint8Array, subtle?: SubtleCrypto): Promise<{ ok: boolean | null; code: string; detail: string }>;
/** GOBL's short rule: JSON with sorted keys, no spaces (Part 3 clause 8.2 step 9). */
/** Vets one signer now, on its own: its chain to the OBT issuer list under its pin, and its revocation (OBT-RCP-9.5-02). */
export function checkSignerNow(x5c: string[], options?: {
  trustAnchors?: Uint8Array[];
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  revocationLists?: Uint8Array[];
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
  now?: Date;
  subtle?: SubtleCrypto;
}): Promise<{ ok: true; detail: string } | { ok: false; code: 'bad_chain' | 'not_listed' | 'revoked' | 'not_checked'; detail: string }>;

export function goblShortCanonical(value: unknown): string;
export function bytesToB64url(bytes: Uint8Array): string;

export type { TimeStampRead } from './timestamp.mjs';

/** Shared with host.mjs: a compact JWS read, ES256 with a certificate's key, the status list's bounded inflate. */
export function decodeJws(jws: string): { header: Record<string, unknown>; payload: Record<string, unknown>; signingInput: Uint8Array; signature: Uint8Array };
export function verifyEs256(subtle: SubtleCrypto, cert: unknown, jws: { signingInput: Uint8Array; signature: Uint8Array }): Promise<boolean>;
export function inflate(bytes: Uint8Array): Promise<Uint8Array>;
/** Shared with permit.mjs: the time of a check, the caller's `now` or the clock. A `now` that is no Date, or a Date that holds no time, is a TypeError. */
export function nowOf(options: { now?: Date }): Date;
/** Shared with permit.mjs: the header of a document an issuer issued (typ, alg, x5c, iat, no crit); null when it holds. */
export function headerProblemOf(jws: { header: Record<string, unknown>; payload: Record<string, unknown> }): string | null;
