/** A seal for tests, made when a test runs: an own root and an own seal (P-256), a revocation list, status lists. See testSeal.mjs. */
export interface TestSeal {
  /** The options that list the root with this issuer. */
  anchors: { trustAnchors: Uint8Array[]; trustAnchorIssuers: string[][]; trustAnchorPolicies: Array<Record<string, string[]>> };
  /** The root's revocation list at `now`, with no entry (DER). */
  crl: Uint8Array;
  /** The root's revocation list at `now`, which revokes the seal from a day before (DER). */
  crlRevokingSeal: Uint8Array;
  /**
   * The root's revocation list at `now` that revokes the certificate of `serial` from `revokedAt` for a key compromise,
   * `invalidSince` its invalidity date (DER).
   */
  crlRevokingForKeyCompromise(o: { serial: number[]; revokedAt: Date; invalidSince: Date }): Promise<Uint8Array>;
  /**
   * The root's revocation list issued at `thisUpdate` (next update a day later when left out), with an entry for each of
   * `entries`; `reason` is a CRLReason code (RFC 5280 clause 5.3.1), none when left out (DER).
   */
  crlAt(o: { thisUpdate: Date; nextUpdate?: Date; entries?: Array<{ serial: number[]; revokedAt: Date; reason?: number }> }): Promise<Uint8Array>;
  /** The seal, as a header carries it. */
  x5c: string[];
  /** The seal's private key: what an issuer's own tool signs with (makeStandbyCertificate of ./standby). */
  privateKey: CryptoKey;
  /** A compact JWS of the seal. A part that is a text is taken as it is (already base64url). */
  sign(header: object | string, payload: object | string): Promise<string>;
  /** An SD-JWT of the seal; `payload` is an object, or the JSON text itself. `iat` goes into the header. */
  sdJwt(payload: object | string, disclosures: string[], iat: unknown): Promise<string>;
  /** A status list token of the seal with every status 0. */
  statusList(o: { uri: string; bits: number; iat: number; exp: number }): Promise<string>;
  /** A standby certificate (Part 3 OBT-RCP-9.6-01) of `publicKey`, signed by this seal's key (or by `signer`). */
  standbyCertificate(o: { publicKey: CryptoKey; notBefore?: Date; notAfter?: Date; usage?: 'sign' | 'cert' | 'both' | null; ca?: boolean; signer?: CryptoKey; issuerName?: Array<[string, string]>; issuerRaw?: Uint8Array; critical?: boolean }): Promise<Uint8Array>;
  /** Another seal certificate of this issuer under the same root (the same key when `keys` is left out), binding `iss`; `subject`: another subject than the seal's. */
  reissue(o?: { keys?: { publicKey: CryptoKey; privateKey?: CryptoKey }; iss?: string; notBefore?: Date; notAfter?: Date; serial?: number[]; subject?: Array<[string, string]> }): Promise<{ certificate: Uint8Array; x5c: string[]; sign: ((header: object, payload: object) => Promise<string>) | null }>;
  /** A new P-256 key pair. */
  newKey(): Promise<CryptoKeyPair>;
}
export function makeSeal(o: { now: Date; iss: string; orgId?: string; policy?: string; sealDays?: number; rootDays?: number }): Promise<TestSeal>;
/** The OBT standby key for tests: its key, the certificate that the issuer list names, and a signer of compact JWS. */
export function makeStandbyKey(o: { now: Date }): Promise<{ publicKey: CryptoKey; privateKey: CryptoKey; certificate: Uint8Array; sign(header: object, payload: object): Promise<string> }>;
/**
 * A chain for tests: a root, `authorities - 1` authorities under it in one line, and a seal under the last one. Each
 * certificate under the root names `points` addresses of the revocation list of the authority that issued it.
 * `x5c`: the seal and the authorities above it, without the root. `lists`: for each address, the list that is there.
 */
export function makeChain(o: { now: Date; iss: string; authorities: number; points: number; orgId?: string; policy?: string }): Promise<{ anchors: TestSeal['anchors']; x5c: string[]; lists: Map<string, Uint8Array> }>;
/** Authorities beside and across one another: roots R1 and R2, an issuing authority I under both (I1, I2), a sibling J1 of I under R1, a seal under I (x5c by either path), and each authority's revocation list. */
export function makeCrossChain(o: { now: Date; iss: string; orgId?: string; policy?: string }): Promise<{ R1: Uint8Array; R2: Uint8Array; I1: Uint8Array; I2: Uint8Array; J1: Uint8Array; x5c1: string[]; x5c2: string[]; crls: Uint8Array[] }>;
/** One DER TLV: the tag, the length of the parts, the parts. */
export function der(tag: number, ...parts: Uint8Array[]): Uint8Array;
/** An OBT issuer list of the test, signed by a list operator that the test makes (its certificate: `anchor`). */
export function signIssuerList(payload: { LoTE: { ListAndSchemeInformation: { ListIssueDateTime: string; SchemeTerritory: string; SchemeOperatorName: Array<{ value: string }> } } }): Promise<{ jws: string; anchor: Uint8Array }>;
/** A time-stamp authority for tests (RFC 3161): its unit's own certificate (the anchor a checker trusts), and a stamp of an issuer JWT at a time. */
export function makeTimeStampAuthority(o: { now: Date }): Promise<{ certificate: Uint8Array; stamp(issuerJwt: string, genTime: Date): Promise<Uint8Array> }>;
