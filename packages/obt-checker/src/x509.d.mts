// The DER reader of certificates and CRLs (x509.mjs): the parts a typed caller reads. Its other exports are typed when
// a typed caller first needs them.

/** A node of the DER tree: its tag and the bytes of its content, as offsets into the whole. */
export interface DerNode { tag: number; start: number; end: number }

/** The text of an OID (X.690 8.19) from the content bytes of `node`; a RangeError for bytes that are no OID in its one form. */
export function oidOf(bytes: Uint8Array, node: { start: number; end: number }): string;

/** The parts of a DER certificate the checker reads (parseCertificate's doc comment in x509.mjs lists them). */
export interface ParsedCertificate {
  /** The certificate policies (OIDs), or null when the extension is absent. */
  policies: string[] | null;
  /** The extended key usage purposes (OIDs), or null when the extension is absent. */
  extKeyUsage: string[] | null;
  extKeyUsageCritical: boolean;
  [part: string]: unknown;
}

/** A DER certificate read; a RangeError for bytes that are not one certificate, or an extension read twice or badly. */
export function parseCertificate(der: Uint8Array | ArrayBuffer): ParsedCertificate;
