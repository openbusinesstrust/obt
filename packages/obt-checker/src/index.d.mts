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
  /** true only when all ten steps ran. */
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
  /** Reads a status list token (statuslist+jwt) at its URI: the only network a check needs (OBT-RCP-8-01). */
  fetchStatusList?: (uri: string) => Promise<string>;
  /** The bytes of the document in hand (step 9). */
  document?: Uint8Array;
  /** The receipt's RFC 3161 time stamp: the bytes served at `<address>/timestamp` (application/timestamp-reply). */
  timeStamp?: Uint8Array;
  /** DER certificates of the trusted (qualified) time-stamp authorities. A stamp from another one is not relied on. */
  timeStampAnchors?: Uint8Array[];
  /**
   * DER CRLs a holder passes along (OBT-RCP-10-07): each is used only when its issuer signed it and it covers the time the
   * chain is checked at. Tried before `fetchCrl`.
   */
  revocationLists?: Uint8Array[];
  /** Reads a DER CRL at a certificate's CRL distribution point (OBT-RCP-10-07), when no given CRL counts. */
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
  subtle?: SubtleCrypto;
}

export const STATUS_WORDS: Readonly<Record<number, StatusWord>>;
export const STEP_IDS: readonly StepId[];
export function checkReceipt(compact: string, options?: CheckOptions): Promise<CheckResult>;
export function b64urlToBytes(s: string): Uint8Array;
/** Step 9 alone: is `bytes` the document `document` (the receipt's `document` claim) names? null = not confirmed. */
export function bindingOf(document: unknown, bytes: Uint8Array, subtle?: SubtleCrypto): Promise<{ ok: boolean | null; code: string; detail: string }>;
/** GOBL's short rule: JSON with sorted keys, no spaces (gobl-binding.md section 2). */
export function goblShortCanonical(value: unknown): string;
export function bytesToB64url(bytes: Uint8Array): string;

export type { TimeStampRead } from './timestamp.mjs';

/** Shared with host.mjs: a compact JWS read, ES256 with a certificate's key, the status list's bounded inflate. */
export function decodeJws(jws: string): { header: Record<string, unknown>; payload: Record<string, unknown>; signingInput: Uint8Array; signature: Uint8Array };
export function verifyEs256(subtle: SubtleCrypto, cert: unknown, jws: { signingInput: Uint8Array; signature: Uint8Array }): Promise<boolean>;
export function inflate(bytes: Uint8Array): Promise<Uint8Array>;
