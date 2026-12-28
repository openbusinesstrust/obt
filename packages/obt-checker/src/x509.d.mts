import type { SubtleCrypto, CryptoKey } from './webCrypto.mjs';
// The DER reader of certificates and CRLs (x509.mjs): each of its exports, typed.

/** A node of the DER tree: its tag and the bytes of its content, as offsets into the whole. */
export interface DerNode { tag: number; start: number; end: number }

/** One TLV of DER: a node, with the place of its first byte (`at`) and of the byte after it (`next`). */
export interface DerTlv extends DerNode { at: number; next: number }
/** One TLV at `at`, held to the end of its parent; a RangeError for a header that is cut off, or content past its parent. */
export function tlv(bytes: Uint8Array, at: number, end?: number): DerTlv;
/** The children of a constructed TLV. */
export function children(bytes: Uint8Array, node: { start: number; end: number }): DerTlv[];
/** The text of an OID (X.690 8.19) from the content bytes of `node`; a RangeError for bytes that are no OID in its one form. */
export function oidOf(bytes: Uint8Array, node: { start: number; end: number }): string;

/** The parts of a DER certificate the checker reads (parseCertificate's doc comment in x509.mjs lists them). */
/**
 * A Name as its RDNs, each a list of { type, value }: `type` a short name (`CN`, `O`, `organizationIdentifier`) or the
 * OID; `value` read by its string type, exactly (a byte order mark kept, no byte replaced), or null for a value that is
 * no string type of a name or whose bytes are not its type's.
 */
export type DistinguishedName = Array<Array<{ type: string; value: string | null }>>;

export interface ParsedCertificate {
  subject: DistinguishedName;
  issuer: DistinguishedName;
  /** The OIDs of the critical extensions that this reader does not apply. */
  unknownCritical: string[];
  /** The certificate policies (OIDs), or null when the extension is absent. */
  policies: string[] | null;
  /** The extended key usage purposes (OIDs), or null when the extension is absent. */
  extKeyUsage: string[] | null;
  extKeyUsageCritical: boolean;
  [part: string]: unknown;
}

/**
 * A DER certificate read. A RangeError for every input that the reader does not read: no bytes, bytes that are not one
 * certificate, a part that is not there, an OID of more than 64 bytes, an extension read twice or badly; and a
 * wrapper of the signature in another form than the one that this reader takes: a length of the whole or of the
 * signature that is not the shortest, a part after the signature, an algorithm outside the signed part that is not
 * the one inside it, a signature with unused bits, an ECDSA signature that is not one SEQUENCE of two positive
 * INTEGERs in their shortest form. So one certificate is one text, but for the two values that an ECDSA signature
 * can have.
 */
export function parseCertificate(der: Uint8Array | ArrayBuffer): ParsedCertificate;

/** A DER revocation list read (parseCrl's doc comment in x509.mjs lists its parts); a RangeError as for a certificate. */
export function parseCrl(der: Uint8Array | ArrayBuffer): { revoked: Map<string, { revokedAt: Date; invalidSince: Date | null; reason: number | null }>; [part: string]: unknown };

/**
 * The certificates that the checker itself holds (its trust anchors), each read, in the places of the list; null in the
 * place of one that this reader cannot read. A check reads its list once with this, and skips a null. No list given is
 * an empty list; a thing that is no list is a TypeError (`option` names it).
 */
export function anchorsRead(list: unknown, option: string): Array<ParsedCertificate | null>;

/** The words of anchorsOf's TypeError for an entry. `what` names the option and the place in it (`trustAnchors[0]`). */
export function noCertificate(what: string): string;

/**
 * The strict twin of anchorsRead, for a caller to run once when it loads its set-up: a TypeError for a list that is no
 * list, and for an entry that is no certificate (`noCertificate`, with the place of the entry).
 */
export function anchorsOf(list: unknown, option: string): ParsedCertificate[];

/** Whether this reader can check `issuer`'s signature on `cert` at all: a signature algorithm it knows, the same inside and outside the TBS, and an issuer key of the kind that algorithm needs. False is "cannot tell", never "not signed". */
export function canVerify(cert: { [part: string]: unknown }, issuer: ParsedCertificate): boolean;

/** Imports a certificate's key for verifying, with the hash its signer uses; `ec` is the curve's parameters for an EC key, null for an RSA key. A RangeError for a key or curve it does not know. */
export function importKey(cert: ParsedCertificate, hash: string, subtle?: SubtleCrypto): Promise<{ key: CryptoKey; ec: { name: string; namedCurve: string; size: number } | null }>;

/** Whether `issuer`'s key signed `cert` (a certificate or a revocation list, as its reader gave it). */
export function issuedBy(cert: { [part: string]: unknown }, issuer: ParsedCertificate, subtle?: SubtleCrypto): Promise<boolean>;

/** An ECDSA signature (SEQUENCE { r, s }) as r and s of `size` bytes each, joined; a RangeError for bytes that are no such signature (another tag than a SEQUENCE of two INTEGERs, a third part, a negative integer, bytes after it). A time-stamp authority's form is taken: a length in a longer form, zero bytes before an integer. */
export function rawEcdsa(sig: Uint8Array, size: number): Uint8Array;
/** The first value of an attribute of a name (`CN`, `O`, `organizationIdentifier`), or null. */
export function nameValue(name: DistinguishedName, type: string): string | null;
/** Bytes as base64 (the standard alphabet, with its padding). */
export function toBase64(bytes: Uint8Array): string;
/** The bytes of a text in base64 in its one text (the standard alphabet, its padding, no white space, no stray bit), or null. */
export function base64Bytes(v: unknown): Uint8Array | null;

/** Whether two byte arrays hold the same bytes. */
export function sameBytes(a: Uint8Array, b: Uint8Array): boolean;
/** Whether a certificate may sign other certificates: a CA, and keyCertSign when it states its key usage. */
export function maySignCertificates(c: ParsedCertificate): boolean;
/** One authority, whatever certificate of it is shown: the same subject and the same key. */
export function sameAuthority(a: ParsedCertificate, b: ParsedCertificate): boolean;
