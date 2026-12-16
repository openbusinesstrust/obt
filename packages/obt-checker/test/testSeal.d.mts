/** A seal for tests, made when a test runs: an own root and an own seal (P-256), a revocation list, status lists. See testSeal.mjs. */
export interface TestSeal {
  /** The options that list the root with this issuer. */
  anchors: { trustAnchors: Uint8Array[]; trustAnchorIssuers: string[][]; trustAnchorPolicies: Array<Record<string, string[]>> };
  /** The root's revocation list at `now`, with no entry (DER). */
  crl: Uint8Array;
  /** The seal, as a header carries it. */
  x5c: string[];
  /** A compact JWS of the seal. A part that is a text is taken as it is (already base64url). */
  sign(header: object | string, payload: object | string): Promise<string>;
  /** An SD-JWT of the seal; `payload` is an object, or the JSON text itself. `iat` goes into the header. */
  sdJwt(payload: object | string, disclosures: string[], iat: unknown): Promise<string>;
  /** A status list token of the seal with every status 0. */
  statusList(o: { uri: string; bits: number; iat: number; exp: number }): Promise<string>;
}
export function makeSeal(o: { now: Date; iss: string; orgId?: string; policy?: string }): Promise<TestSeal>;
/**
 * A chain for tests: a root, `authorities - 1` authorities under it in one line, and a seal under the last one. Each
 * certificate under the root names `points` addresses of the revocation list of the authority that issued it.
 * `x5c`: the seal and the authorities above it, without the root. `lists`: for each address, the list that is there.
 */
export function makeChain(o: { now: Date; iss: string; authorities: number; points: number; orgId?: string; policy?: string }): Promise<{ anchors: TestSeal['anchors']; x5c: string[]; lists: Map<string, Uint8Array> }>;
/** One DER TLV: the tag, the length of the parts, the parts. */
export function der(tag: number, ...parts: Uint8Array[]): Uint8Array;
