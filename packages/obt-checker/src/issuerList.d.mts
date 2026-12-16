import type { SubtleCrypto } from './webCrypto.mjs';
/** The OBT issuer list (OBT Part 5): its reader, the status of a service at a time, the trust anchors at a time. See issuerList.mjs. */

/** Table 1: the LoTEType of the OBT issuer list. */
export const ISSUER_LIST_TYPE: 'https://openbusinesstrust.eu/ns/lote/v0/IssuersList';
/** Table 1: where the list is read in version 0: the OBT host. */
export const ISSUER_LIST_ADDRESS: 'https://openbusinesstrust.eu/lists/issuers.jws';
/** Table 3: the two kinds of service, by the name that trustAnchorsAt takes. */
export const ISSUER_LIST_SERVICE_TYPES: Readonly<{ receipt: string; key: string }>;
/** The facts and identifiers that a Business Key service may name in `OBTFacts`: the first column of Part 1 Annex A.3. */
export const ISSUER_LIST_FACTS: readonly string[];
/** Table 3: a service names at most this many certificate policies of its issuer's seals. */
export const ISSUER_LIST_MAX_SEAL_POLICIES: 8;
export type IssuerListCode =
  | 'ok' | 'not_compact' | 'bad_base64url' | 'not_json' | 'bad_header' | 'wrong_signer' | 'signer_expired' | 'bad_signature'
  | 'not_the_list' | 'bad_list' | 'signer_not_operator' | 'rolled_back' | 'not_yet_issued' | 'expired';
/**
 * Each code with the requirement of Part 5 that it comes from; `ok` has none. In the order of the read: the reader
 * answers the first one that it finds (Part 6 clause 5.5).
 */
export const ISSUER_LIST_CODES: Readonly<Record<IssuerListCode, string | null>>;
/** The rows that a `bad_list` answer names: 4-01, Tables 1 to 3 (4-02 to 4-04), the pointer (8-02). */
export const ISSUER_LIST_BAD_LIST_ROWS: readonly string[];

/** The `LoTE` object of a list that readIssuerList read: frozen. Only such an object is taken by trustAnchorsAt. */
export interface IssuerList {
  readonly ListAndSchemeInformation: Readonly<Record<string, unknown>>;
  readonly TrustedEntitiesList?: ReadonlyArray<{
    readonly TrustedEntityInformation: Readonly<Record<string, unknown>>;
    readonly TrustedEntityServices: ReadonlyArray<IssuerListService>;
  }>;
}
/** One service of a list that readIssuerList read. Only such an object is taken by statusAt. */
export interface IssuerListService {
  readonly ServiceInformation: Readonly<Record<string, unknown>>;
  readonly ServiceHistory?: ReadonlyArray<Readonly<Record<string, unknown>>>;
}
/** What a list hands over at a change of the operator or of its certificate (8-02): the caller stores it. */
export interface NextAnchor {
  /** The new signing certificate (DER): the anchor for the next list. */
  certificate: Uint8Array;
  /** The new distribution point. */
  location: string;
  operatorName: Array<{ lang: string; value: string }>;
}
export interface ReadIssuerListOptions {
  /** The list operator's signing certificate that the checker holds (DER): its trust anchor for the list (5-01). */
  anchor: Uint8Array;
  /** The LoTESequenceNumber of the newest list that this checker read before (5-03); left out for a first read. */
  lastSequence?: number;
  /**
   * The address that the checker read the list from; the OBT host's address of version 0 (ISSUER_LIST_ADDRESS) when
   * it is left out. The list's DistributionPoints is that address (Table 1). After a change of operator it is the
   * location that the old operator's last list named (8-02).
   */
  fetchedFrom?: string;
  /** The time of the read; the clock when it is left out. */
  now?: Date;
  subtle?: SubtleCrypto;
}
/**
 * A list that is read: `list` is its `LoTE` object, frozen at every level. A list that is not read gives its code,
 * the requirement of Part 5 (for `bad_list`, the row of the table that this reader found broken first) and a detail
 * in words; nothing of a text that the list operator did not sign is in the answer.
 */
export type ReadIssuerListResult =
  | { ok: true; code: 'ok'; list: IssuerList; sequence: number; issued: Date; nextUpdate: Date; nextAnchor: NextAnchor | null }
  | { ok: false; code: Exclude<IssuerListCode, 'ok'>; rule: string; detail: string };
/**
 * Reads one signed OBT issuer list (5-01 to 5-03). A wrong call (no anchor, an anchor that is no certificate, a
 * `lastSequence` that is no whole number from 0, a `fetchedFrom` that is no https address, a `now` that holds no
 * time) is a TypeError, never an answer.
 */
export function readIssuerList(jws: unknown, options: ReadIssuerListOptions): Promise<ReadIssuerListResult>;

/**
 * 5-04: the status of one service of a read list at the time t; null when it has no status from before t. It reads
 * what the list says, as it was signed: whether the list may still be relied on is asked by trustAnchorsAt.
 */
export function statusAt(service: IssuerListService, t: Date): 'granted' | 'withdrawn' | null;

export interface TrustAnchorsAt {
  /** The certificates (DER) of the services of the kind that are granted at t: `trustAnchors` of checkReceipt and checkKey. */
  trustAnchors: Uint8Array[];
  /** For each of `trustAnchors`, by its place, the organizationIdentifiers that it vouches for (Part 3 OBT-RCP-10-06). */
  trustAnchorIssuers: string[][];
  /** For each authority: the certificate policy OIDs of the seals of each issuer that the list names under it (Table 3 `OBTSealPolicies`; Part 3 OBT-RCP-10-08). */
  trustAnchorPolicies: Array<Record<string, string[]>>;
}
export interface KeyTrustAnchorsAt extends TrustAnchorsAt {
  /** For each of `trustAnchors`, by its place: for each issuer, the facts that its service names (Part 1 OBT-KEY-10-01). */
  trustAnchorFacts: Array<Record<string, string[]>>;
}
/**
 * 5-05: the trust anchors and their pins at the time t, for receipts or for Business Keys. `now` is the current time
 * (the clock when it is left out): a checker keeps a list until its NextUpdate (5-06), and after it the list gives no
 * anchor, for any t (5-02: no issuer is listed). `t` is always given: a time that holds no time is a TypeError.
 * `list` is the very object that readIssuerList of this copy of the package answered: a copy of it (structuredClone, a
 * JSON round trip, an object of the same shape) or a list read by another installed copy is a TypeError. So only a list
 * whose signature this checker verified gives anchors.
 */
export function trustAnchorsAt(list: IssuerList, t: Date, kind: 'receipt', now?: Date): TrustAnchorsAt;
export function trustAnchorsAt(list: IssuerList, t: Date, kind: 'key', now?: Date): KeyTrustAnchorsAt;
