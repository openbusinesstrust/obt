// A minimal DER and X.509 reader for the OBT receipt checker: only what Part 3 clause 8.2 steps 2 and 3 need (the chain
// from x5c to a trust anchor, each certificate's validity, its key, its subject and its subjectAltName URIs). No
// dependency: it runs as it is in a browser and in Node (WebCrypto). Every read is bounded by its parent's length. A
// certificate that this reader does not read throws a RangeError, which the checker reports as a failed step; so does
// a revocation list, which the checker then does not use.

import { subtleOf } from './webCrypto.mjs';
import { sameBytes, strictText } from './basics.mjs';
const OID_NAMES = {
  '2.5.4.6': 'C', '2.5.4.10': 'O', '2.5.4.11': 'OU', '2.5.4.3': 'CN', '2.5.4.97': 'organizationIdentifier',
  '2.5.4.5': 'serialNumber', '2.5.4.7': 'L', '2.5.4.8': 'ST',
};

/**
 * A reader's answer, or a RangeError. Bytes that lack a part that the form needs (a certificate with no signature, a
 * list with no body) make the code below read a member of a part that is not there: the engine's TypeError. Only
 * that fault is turned into the RangeError; any other error is a fault of this reader's own code, and it shows.
 */
function malformedIsARangeError(read) {
  try { return read(); } catch (err) {
    if (err instanceof TypeError) throw new RangeError('DER: a part that the form needs is not there');
    throw err;
  }
}

/**
 * The bytes that a reader reads: a Uint8Array as it is, another view or an ArrayBuffer as its bytes. A reader makes
 * no bytes from anything else (a number, a text, an object with a length): that is no DER.
 */
function bytesOf(der) {
  if (der instanceof Uint8Array) return der;
  if (ArrayBuffer.isView(der)) return new Uint8Array(der.buffer, der.byteOffset, der.byteLength);
  if (der instanceof ArrayBuffer) return new Uint8Array(der);
  throw new RangeError('DER: not bytes');
}

/** One TLV at `at`: its tag, the start and end of its content, and its end (single-byte tags; DER lengths). */
export function tlv(bytes, at, end = bytes.length) {
  if (at + 2 > end) throw new RangeError('DER: truncated header');
  const tag = bytes[at];
  let len = bytes[at + 1];
  let p = at + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n === 0 || n > 4 || p + n > end) throw new RangeError('DER: bad length');
    len = 0;
    for (let i = 0; i < n; i += 1) len = (len * 256) + bytes[p + i];
    p += n;
  }
  if (p + len > end) throw new RangeError('DER: content past its parent');
  return { tag, start: p, end: p + len, next: p + len, at };
}

/** The children of a constructed TLV. */
export function children(bytes, node) {
  const out = [];
  for (let p = node.start; p < node.end;) {
    const c = tlv(bytes, p, node.end);
    out.push(c);
    p = c.next;
  }
  return out;
}

/**
 * The longest OID that is read, in bytes of content. A sub-identifier is read as one whole number, and that read costs
 * the square of its length: without a bound, one OID of 100 KB in a certificate costs seconds, before any signature.
 * The OIDs that a check reads are a few bytes (2.25.<a UUID>, the longest form in use, is 20).
 */
const MAX_OID_BYTES = 64;

export function oidOf(bytes, node) {
  const b = bytes.subarray(node.start, node.end);
  if (b.length === 0) throw new RangeError('DER: empty OID');
  if (b.length > MAX_OID_BYTES) throw new RangeError(`DER: an OID of more than ${MAX_OID_BYTES} bytes is not read`);
  // X.690 8.19: the first sub-identifier holds the first TWO arcs (40 * first + second), and it may take more than
  // one byte (2.999 is 0x88 0x37). Read every sub-identifier in base 128, then part the first one.
  // Each sub-identifier is a whole number of any size (2.25.<a UUID> has 39 digits): read with BigInt, so two OIDs
  // never read as one text. A sub-identifier has one form: its first byte is not 0x80 (X.690 8.19.2), so no other
  // bytes read as the text of a named policy or purpose.
  const subs = [];
  let v = 0n;
  let start = true;
  for (let i = 0; i < b.length; i += 1) {
    if (start && b[i] === 0x80) throw new RangeError('DER: an OID with a sub-identifier that is not in its shortest form');
    v = (v * 128n) + BigInt(b[i] & 0x7f);
    start = !(b[i] & 0x80);
    if (start) { subs.push(v); v = 0n; }
  }
  if (!start) throw new RangeError('DER: an OID that ends inside a sub-identifier');
  const first = subs[0] < 40n ? 0n : subs[0] < 80n ? 1n : 2n;
  return [first, subs[0] - 40n * first, ...subs.slice(1)].join('.');
}

const text = (bytes, node) => new TextDecoder().decode(bytes.subarray(node.start, node.end));

/** A DER BOOLEAN, or a field implicitly tagged as one: exactly one byte, 0x00 or 0xFF (X.690 clauses 8.2.1, 11.1). A
 * shorter one would be read from the byte after it. */
function boolOf(bytes, node) {
  if (node.end - node.start !== 1 || (bytes[node.start] !== 0x00 && bytes[node.start] !== 0xff)) throw new RangeError('X.509: a BOOLEAN that is not one byte, 0x00 or 0xFF');
  return bytes[node.start] === 0xff;
}

/**
 * A BOOLEAN DEFAULT FALSE that is written (the critical flag, basicConstraints cA, the four of an issuing distribution
 * point): read as written, a written FALSE as FALSE. DER leaves out a value equal to its default (X.690 clause 11.5),
 * so a written FALSE is not DER, but it is the one such form that this reader takes (OBT Part 3 OBT-RCP-10-04).
 * Go's crypto/x509 takes it too: it reads the critical flag and cA with ReadASN1Boolean when present
 * (crypto/x509/parser.go). The authority signs those bytes, so the reading changes no certificate or CRL. The BOOLEAN
 * itself is still DER: one byte, 0x00 or 0xFF (`boolOf`).
 */
const defaultFalseOf = boolOf;

/**
 * One extension, of a certificate, a CRL or a CRL entry (RFC 5280 4.1, 5.1): SEQUENCE { extnID OBJECT IDENTIFIER,
 * critical BOOLEAN DEFAULT FALSE, extnValue OCTET STRING }. That is two parts (the OID, the OCTET STRING), or three
 * with the critical flag between them (`defaultFalseOf`). Any other shape is refused: read loosely, a critical flag of
 * another type made a critical extension read as one that is not, a part after the value was never read, and another
 * type in the place of the OID was read as an OID. `what` names the structure in the error: 'X.509' or 'CRL'.
 */
function extensionOf(bytes, node, what) {
  const parts = node.tag === 0x30 ? children(bytes, node) : [];
  if (parts[0]?.tag !== 0x06 || !(parts.length === 2 || (parts.length === 3 && parts[1].tag === 0x01))) {
    throw new RangeError(`${what}: an extension is not an OID, TRUE when it is critical, and an OCTET STRING (RFC 5280 4.1)`);
  }
  const value = parts[parts.length - 1];
  if (value.tag !== 0x04) throw new RangeError(`${what}: an extension value is not an OCTET STRING`);
  return { id: oidOf(bytes, parts[0]), critical: parts.length === 3 && defaultFalseOf(bytes, parts[1]), value };
}

/** A small non-negative DER INTEGER (a path length). An INTEGER holds at least one byte (X.690 clause 8.3.1). */
function intOf(bytes, node) {
  if (node.end - node.start < 1) throw new RangeError('X.509: an INTEGER with no content');
  if (node.end - node.start > 4 || bytes[node.start] & 0x80) throw new RangeError('X.509: an integer out of range');
  let v = 0;
  for (let i = node.start; i < node.end; i += 1) v = (v * 256) + bytes[i];
  return v;
}

/**
 * Critical extensions a chain check may accept without reading them further: their meaning does not change whether a
 * certificate may sign (extended key usage, policies, key identifiers). Name constraints and policy constraints are
 * NOT here: this reader does not apply them, so a certificate that makes them critical is refused.
 */
const PROCESSED_ELSEWHERE = new Set(['2.5.29.37', '2.5.29.32', '2.5.29.35', '2.5.29.14']);

function timeOf(bytes, node) {
  const s = text(bytes, node);
  // UTCTime YYMMDDHHMMSSZ (tag 0x17) or GeneralizedTime YYYYMMDDHHMMSSZ (tag 0x18).
  const m = node.tag === 0x17 ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s) : /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})Z$/.exec(s);
  if (!m) throw new RangeError('X.509: bad time');
  let year = Number(m[1]);
  if (node.tag === 0x17) year += year >= 50 ? 1900 : 2000;
  const [month, day, hour, minute, second] = [m[2], m[3], m[4], m[5], m[6]].map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  // A text that is no date (a 30 February, a month 13, an hour 25) is not read as another day: the date reads back
  // as the same six numbers, or it is no time.
  const back = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()];
  if (![year, month, day, hour, minute, second].every((n, i) => n === back[i])) throw new RangeError('X.509: a time that is no date');
  return date;
}

/** UTF-8 and UTF-16 as they are: bytes that are not the encoding are refused, never replaced, and a byte order mark is kept. */
const exactUtf16 = new TextDecoder('utf-16be', { fatal: true, ignoreBOM: true });
/** ASCII as it is: a byte past 0x7F is no ASCII. */
const asciiOf = (b) => (b.every((x) => x < 0x80) ? String.fromCharCode(...b) : null);
/** UTF-32BE (UniversalString): whole code points, none a surrogate and none past U+10FFFF. */
function utf32Of(b) {
  if (b.length % 4 !== 0) return null;
  let out = '';
  for (let i = 0; i < b.length; i += 4) {
    const cp = ((b[i] * 0x1000000) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3]);
    if (cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff)) return null;
    out += String.fromCodePoint(cp);
  }
  return out;
}
/**
 * A name's attribute value by its ASN.1 string type (RFC 5280 4.1.2.4: DirectoryString, and the PrintableString and
 * IA5String some attributes take): UTF8String as UTF-8, BMPString as UTF-16, UniversalString as UTF-32, and
 * PrintableString, IA5String and TeletexString when each byte is ASCII. Exact: a byte order mark is kept and no byte is
 * replaced. Any other value (another type, bytes that are not their type's) is null: it equals no pin, and a check that
 * shows the name says "unnamed".
 */
function directoryStringOf(bytes, node) {
  const b = bytes.subarray(node.start, node.end);
  try {
    switch (node.tag) {
      case 0x0c: return strictText.decode(b);
      case 0x1e: return b.length % 2 === 0 ? exactUtf16.decode(b) : null;
      case 0x1c: return utf32Of(b);
      case 0x13: case 0x16: case 0x14: return asciiOf(b);
      default: return null;
    }
  } catch { return null; }
}

/** A Name as its RDNs: each RDN a list of { type, value }. Multi-valued RDNs are kept as they are. */
function nameOf(bytes, node) {
  return children(bytes, node).map((set) => children(bytes, set).map((atv) => {
    const [type, value] = children(bytes, atv);
    const oid = oidOf(bytes, type);
    return { type: OID_NAMES[oid] ?? oid, value: directoryStringOf(bytes, value) };
  }));
}

/**
 * The parts of a DER certificate the checker reads. `tbs` is the exact signed bytes; `spki` the SubjectPublicKeyInfo
 * TLV (WebCrypto imports it as 'spki'); `subjectRaw` and `issuerRaw` the exact Name bytes (a chain links by them).
 */
/** The length of a TLV in its one DER form: the short form under 128, and no zero byte at the start of the long form. */
function shortestLength(bytes, node) {
  const first = bytes[node.at + 1];
  if ((first & 0x80) && (node.end - node.start < 0x80 || bytes[node.at + 2] === 0)) throw new RangeError('DER: a length that is not in its shortest form');
}

/**
 * The wrapper of a signature in the one form that this reader takes, for a certificate and for a list: the lengths of
 * the whole and of the signature in their shortest form, the algorithm outside the signed part byte for byte the one
 * inside it, the signature a bit string with no unused bits, and an ECDSA signature one SEQUENCE of two INTEGERs,
 * each positive and in its shortest form, and nothing more. What is inside the signed part is held by the signature
 * itself. So one certificate, or one list, is one text, but for the two values of an ECDSA signature.
 */
function oneFormOf(bytes, what, whole, outer, inner, signature) {
  shortestLength(bytes, whole);
  shortestLength(bytes, signature);
  if (!sameBytes(bytes.subarray(outer.at, outer.next), bytes.subarray(inner.at, inner.next))) throw new RangeError(`${what}: the algorithm outside the signed part is not the one inside it`);
  if (signature.tag !== 0x03 || signature.end === signature.start || bytes[signature.start] !== 0) throw new RangeError(`${what}: the signature is not a bit string with no unused bits`);
  if (SIG_KEY[oidOf(bytes, children(bytes, outer)[0])] !== 'ec') return;
  ecdsaIntegersOf(bytes.subarray(signature.start + 1, signature.end), what);
}

/**
 * The two INTEGERs of a DER ECDSA signature (Ecdsa-Sig-Value, RFC 3279 2.2.3): one SEQUENCE that fills the bytes, its
 * length and each integer's in their shortest form, each integer positive and in its shortest form, and nothing more.
 * The one rule for every ECDSA signature this checker reads in DER: a certificate's, a list's, a time stamp's. So the
 * same signature is one text, and no one can write other bytes of a valid one.
 */
function ecdsaIntegersOf(sig, what) {
  const seq = tlv(sig, 0);
  if (seq.tag !== 0x30 || seq.next !== sig.length) throw new RangeError(`${what}: the ECDSA signature is not one SEQUENCE`);
  shortestLength(sig, seq);
  const integers = children(sig, seq);
  if (integers.length !== 2) throw new RangeError(`${what}: an ECDSA signature is two integers`);
  for (const n of integers) {
    if (n.tag !== 0x02 || n.end === n.start) throw new RangeError(`${what}: a part of the ECDSA signature is no INTEGER`);
    shortestLength(sig, n);
    if (sig[n.start] & 0x80) throw new RangeError(`${what}: a negative integer in the ECDSA signature`);
    if (sig[n.start] === 0 && n.end - n.start > 1 && !(sig[n.start + 1] & 0x80)) throw new RangeError(`${what}: an integer of the ECDSA signature that is not in its shortest form`);
  }
  return integers;
}

export function parseCertificate(der) { return malformedIsARangeError(() => certificateOf(der)); }
function certificateOf(der) {
  const bytes = bytesOf(der);
  const cert = tlv(bytes, 0);
  if (cert.tag !== 0x30 || cert.next !== bytes.length) throw new RangeError('X.509: not one certificate');
  const parts = children(bytes, cert);
  // The signed part, the algorithm, the signature, and nothing after them.
  if (parts.length !== 3) throw new RangeError('X.509: a certificate is three parts');
  const [tbs, sigAlg, sigVal] = parts;
  const t = children(bytes, tbs);
  let i = 0;
  if (t[0].tag === 0xa0) i += 1; // [0] version
  const serial = t[i]; i += 1;
  if (serial.tag !== 0x02) throw new RangeError('X.509: the serial number is no INTEGER');
  const sigAlgInner = t[i]; i += 1;
  oneFormOf(bytes, 'X.509', cert, sigAlg, sigAlgInner, sigVal);
  const issuer = t[i]; i += 1;
  const validity = t[i]; i += 1;
  const subject = t[i]; i += 1;
  const spki = t[i]; i += 1;
  const [nb, na] = children(bytes, validity);
  const ext = t.slice(i).find((n) => n.tag === 0xa3);
  const out = {
    der: bytes,
    serialHex: Array.from(bytes.subarray(serial.start, serial.end), (b) => b.toString(16).padStart(2, '0')).join(''),
    tbs: bytes.subarray(tbs.at, tbs.next),
    signatureAlgorithm: oidOf(bytes, children(bytes, sigAlg)[0]),
    innerSignatureAlgorithm: oidOf(bytes, children(bytes, sigAlgInner)[0]),
    signature: bytes.subarray(sigVal.start + 1, sigVal.end), // BIT STRING: skip the unused-bits byte
    issuerRaw: bytes.subarray(issuer.at, issuer.next),
    subjectRaw: bytes.subarray(subject.at, subject.next),
    issuer: nameOf(bytes, issuer),
    subject: nameOf(bytes, subject),
    notBefore: timeOf(bytes, nb),
    notAfter: timeOf(bytes, na),
    spki: bytes.subarray(spki.at, spki.next),
    keyAlgorithm: null,
    namedCurve: null,
    isCa: false,
    /** basicConstraints pathLenConstraint, or null when absent. */
    pathLen: null,
    /** keyUsage bits (0 digitalSignature, 1 nonRepudiation, 5 keyCertSign), or null when the extension is absent. */
    keyUsage: null,
    /** Critical extensions this reader does not process: RFC 5280 4.2 says such a certificate shall be refused. */
    unknownCritical: [],
    sanUris: [],
    /** certificatePolicies (RFC 5280 4.2.1.4): the policy OIDs, or null when the extension is absent (Part 3 OBT-RCP-10-08). */
    policies: null,
    /** extKeyUsage purposes (OIDs), or null when the extension is absent; and whether it is critical. */
    extKeyUsage: null,
    extKeyUsageCritical: false,
    /** subjectKeyIdentifier bytes, or null (a CMS signer may name its certificate by it). */
    ski: null,
    /** cRLDistributionPoints: the URIs of each point's full name (OBT-RCP-10-07: where the issuing authority's CRL is). */
    crlUris: [],
  };
  const [algId] = children(bytes, spki);
  const [keyOid, param] = children(bytes, algId);
  out.keyAlgorithm = oidOf(bytes, keyOid);
  if (param && param.tag === 0x06) out.namedCurve = oidOf(bytes, param);
  if (ext) {
    // RFC 5280 4.2: "A certificate MUST NOT include more than one instance of a particular extension". Were the last
    // one read, a certificate with two extended key usages (a website's, then a harmless one) would read as a seal.
    const seen = new Set();
    for (const e of children(bytes, children(bytes, ext)[0])) {
      const { id, critical, value } = extensionOf(bytes, e, 'X.509');
      if (seen.has(id)) throw new RangeError('X.509: an extension twice');
      seen.add(id);
      const inner = tlv(bytes, value.start, value.end);
      if (id === '2.5.29.19') {
        const bc = children(bytes, inner);
        let k = 0;
        if (bc[k] && bc[k].tag === 0x01) { out.isCa = defaultFalseOf(bytes, bc[k]); k += 1; }
        if (bc[k] && bc[k].tag === 0x02) out.pathLen = intOf(bytes, bc[k]);
      } else if (id === '2.5.29.15') {
        if (inner.tag !== 0x03 || inner.end - inner.start < 1) throw new RangeError('X.509: bad keyUsage');
        const bits = new Set();
        for (let b = inner.start + 1; b < inner.end; b += 1) {
          for (let j = 0; j < 8; j += 1) if (bytes[b] & (0x80 >> j)) bits.add(((b - inner.start - 1) * 8) + j);
        }
        out.keyUsage = bits;
      } else if (id === '2.5.29.37') {
        if (inner.tag !== 0x30) throw new RangeError('X.509: bad extKeyUsage');
        // SEQUENCE OF KeyPurposeId: each member is an OID, and no other thing.
        out.extKeyUsage = children(bytes, inner).map((n) => { if (n.tag !== 0x06) throw new RangeError('X.509: bad extKeyUsage'); return oidOf(bytes, n); });
        out.extKeyUsageCritical = critical;
      } else if (id === '2.5.29.32') {
        // SEQUENCE OF PolicyInformation: each a SEQUENCE whose first part is the policy's OID.
        if (inner.tag !== 0x30) throw new RangeError('X.509: bad certificatePolicies');
        out.policies = children(bytes, inner).map((info) => {
          const first = info.tag === 0x30 ? children(bytes, info)[0] : undefined;
          if (first === undefined || first.tag !== 0x06) throw new RangeError('X.509: bad certificatePolicies');
          return oidOf(bytes, first);
        });
      } else if (id === '2.5.29.14') {
        if (inner.tag !== 0x04) throw new RangeError('X.509: bad subjectKeyIdentifier');
        out.ski = bytes.subarray(inner.start, inner.end);
      } else if (id === '2.5.29.17') {
        for (const gn of children(bytes, inner)) if (gn.tag === 0x86) out.sanUris.push(text(bytes, gn));
      } else if (id === '2.5.29.31') {
        // SEQUENCE OF DistributionPoint { distributionPoint [0] { fullName [0] GeneralNames } ... }: the URIs ([6]).
        for (const point of children(bytes, inner)) {
          const name = children(bytes, point).find((n) => n.tag === 0xa0);
          const full = name ? children(bytes, name).find((n) => n.tag === 0xa0) : undefined;
          if (full) for (const gn of children(bytes, full)) if (gn.tag === 0x86) out.crlUris.push(text(bytes, gn));
        }
        if (critical) out.unknownCritical.push(id);
      } else if (critical && !PROCESSED_ELSEWHERE.has(id)) {
        out.unknownCritical.push(id);
      }
    }
  }
  return out;
}

/** CRL extensions this reader reads: the CRL number and the authority key identifier (neither changes the list). */
const CRL_EXTENSIONS_READ = new Set(['2.5.29.20', '2.5.29.35']);

/**
 * An issuing distribution point (RFC 5280 5.2.5): the scope of a CRL. Read: the distribution point's full name (its
 * URIs), onlyContainsUserCerts and onlyContainsCACerts. `unsupported`: a scope this reader does not apply (some reasons
 * only, an indirect CRL, attribute certificates, a name relative to the issuer, an empty extension), so the CRL is not
 * used (RFC 5280 6.3.3 b).
 */
function issuingDistributionPointOf(bytes, node) {
  const out = { uris: null, onlyUser: false, onlyCa: false, unsupported: false };
  if (node.tag !== 0x30) return { ...out, unsupported: true };
  const parts = children(bytes, node);
  if (parts.length === 0) out.unsupported = true;
  for (const p of parts) {
    if (p.tag === 0xa0) {
      const names = children(bytes, p);
      const full = names.length === 1 && names[0].tag === 0xa0 ? names[0] : null;
      if (!full) { out.unsupported = true; continue; }
      out.uris = children(bytes, full).filter((gn) => gn.tag === 0x86).map((gn) => text(bytes, gn));
    } else if (p.tag === 0x81) out.onlyUser = defaultFalseOf(bytes, p);
    else if (p.tag === 0x82) out.onlyCa = defaultFalseOf(bytes, p);
    else if (p.tag === 0x84 || p.tag === 0x85) { if (defaultFalseOf(bytes, p)) out.unsupported = true; } // indirect, attribute certs: TRUE is a scope not applied
    else out.unsupported = true;
  }
  return out;
}

/**
 * A DER CRL (RFC 5280 5): its signed bytes, its issuer, when it was issued (thisUpdate) and when the next is due
 * (nextUpdate, or null), and each revoked serial with its revocation date and, for a key compromise, the invalidity date
 * (the day the key is known to have been unsafe, RFC 5280 5.3.2). `idp`: its issuing distribution point, or null.
 * `unknownCritical`: a critical extension this reader does not apply (a delta CRL, an indirect entry, an issuing
 * distribution point of a scope it does not apply) - the CRL is then not used. `expiredCertsSince`: its
 * expiredCertsOnCRL extension (ITU-T X.509, 2.5.29.60), or null: the CRL keeps the entries of certificates that expired
 * at or after that time.
 */
export function parseCrl(der) { return malformedIsARangeError(() => crlOf(der)); }
function crlOf(der) {
  const bytes = bytesOf(der);
  const list = tlv(bytes, 0);
  if (list.tag !== 0x30 || list.next !== bytes.length) throw new RangeError('CRL: not one CRL');
  const parts = children(bytes, list);
  if (parts.length !== 3) throw new RangeError('CRL: a list is three parts');
  const [tbs, sigAlg, sigVal] = parts;
  const t = children(bytes, tbs);
  let i = 0;
  if (t[i] && t[i].tag === 0x02) i += 1; // version (v2)
  const sigAlgInner = t[i]; i += 1;
  oneFormOf(bytes, 'CRL', list, sigAlg, sigAlgInner, sigVal);
  const issuer = t[i]; i += 1;
  const thisUpdate = timeOf(bytes, t[i]); i += 1;
  let nextUpdate = null;
  if (t[i] && (t[i].tag === 0x17 || t[i].tag === 0x18)) { nextUpdate = timeOf(bytes, t[i]); i += 1; }
  const unknownCritical = [];
  const readExtensions = (node, read) => {
    for (const e of children(bytes, node)) {
      const { id, critical, value } = extensionOf(bytes, e, 'CRL');
      if (!read(id, tlv(bytes, value.start, value.end)) && critical) unknownCritical.push(id);
    }
  };
  const revoked = new Map();
  if (t[i] && t[i].tag === 0x30) {
    for (const entry of children(bytes, t[i])) {
      const [serial, when, exts] = children(bytes, entry);
      const serialHex = Array.from(bytes.subarray(serial.start, serial.end), (b) => b.toString(16).padStart(2, '0')).join('');
      const item = { revokedAt: timeOf(bytes, when), invalidSince: null, reason: null };
      if (exts) {
        readExtensions(exts, (id, inner) => {
          if (id === '2.5.29.21' && inner.tag === 0x0a) { item.reason = bytes[inner.start]; return true; }
          if (id === '2.5.29.24' && inner.tag === 0x18) { item.invalidSince = timeOf(bytes, inner); return true; }
          return false;
        });
      }
      // A serial listed twice is a list that says two things of one certificate: no entry wins, the list is not read.
      if (revoked.has(serialHex)) throw new RangeError('CRL: a serial number is listed twice');
      revoked.set(serialHex, item);
    }
    i += 1;
  }
  const ext = t.slice(i).find((n) => n.tag === 0xa0);
  let idp = null;
  let expiredCertsSince = null;
  if (ext) {
    readExtensions(children(bytes, ext)[0], (id, inner) => {
      if (id === '2.5.29.28') { idp = issuingDistributionPointOf(bytes, inner); return !idp.unsupported; }
      if (id === '2.5.29.60' && inner.tag === 0x18) { expiredCertsSince = timeOf(bytes, inner); return true; }
      return CRL_EXTENSIONS_READ.has(id);
    });
  }
  return {
    der: bytes,
    tbs: bytes.subarray(tbs.at, tbs.next),
    signatureAlgorithm: oidOf(bytes, children(bytes, sigAlg)[0]),
    innerSignatureAlgorithm: oidOf(bytes, children(bytes, sigAlgInner)[0]),
    signature: bytes.subarray(sigVal.start + 1, sigVal.end),
    issuerRaw: bytes.subarray(issuer.at, issuer.next),
    thisUpdate, nextUpdate, revoked, unknownCritical, idp, expiredCertsSince,
  };
}

/** The words for an option that must be a list of the checker's own certificates and is no list. */
const noList = (option) => `${option} is the list of the certificates that the checker itself holds (DER bytes)`;
/** The words for a certificate of the checker's own set-up that cannot be read. `what` names the option and the place in it. */
export const noCertificate = (what) => `${what} is a certificate that the checker itself holds: these bytes are no certificate`;

/**
 * The certificates that the checker itself holds (its trust anchors), each read, in the places of the list; null in
 * the place of one that this reader cannot read. THE one reading of an anchor list: a check reads its list once, with
 * this, and skips a null. So the verdict does not rest on where an unreadable entry stands, and that entry is never
 * called a fault of the document. These lists hold real certificates of real authorities, and this reader is a small
 * one: one certificate in a form that it does not read is no reason to stop every check. A caller that wants to see a
 * broken set-up at once runs anchorsOf. No list given (undefined, null) is an empty list; a thing that is no list is
 * the caller's fault, a TypeError, as for every other option that is not in its form.
 */
export function anchorsRead(list, option) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list)) throw new TypeError(noList(option));
  // By its places, each entry in its own try: a place with nothing in it, and an entry that cannot be read at all, are null too.
  const read = [];
  for (let n = 0; n < list.length; n += 1) {
    let certificate = null;
    try { certificate = parseCertificate(list[n]); } catch { certificate = null; }
    read.push(certificate);
  }
  return read;
}

/**
 * The strict twin of anchorsRead, for a caller to run once when it loads its set-up: the same certificates, or a
 * TypeError for a list that is no list and for an entry that is no certificate, with the place of the entry.
 */
export function anchorsOf(list, option) {
  if (!Array.isArray(list)) throw new TypeError(noList(option));
  return anchorsRead(list, option).map((certificate, n) => {
    if (certificate === null) throw new TypeError(noCertificate(`${option}[${n}]`));
    return certificate;
  });
}

/** The first value of an attribute in a subject (e.g. 'O', 'organizationIdentifier'), across single and multi RDNs. */
export function nameValue(name, type) {
  for (const rdn of name) for (const atv of rdn) if (atv.type === type) return atv.value;
  return null;
}

const KEY_PARAMS = {
  '1.2.840.10045.3.1.7': { name: 'ECDSA', namedCurve: 'P-256', size: 32 },
  '1.3.132.0.34': { name: 'ECDSA', namedCurve: 'P-384', size: 48 },
  '1.3.132.0.35': { name: 'ECDSA', namedCurve: 'P-521', size: 66 },
};
const SIG_HASH = {
  '1.2.840.10045.4.3.2': 'SHA-256', '1.2.840.10045.4.3.3': 'SHA-384', '1.2.840.10045.4.3.4': 'SHA-512',
  '1.2.840.113549.1.1.11': 'SHA-256', '1.2.840.113549.1.1.12': 'SHA-384', '1.2.840.113549.1.1.13': 'SHA-512',
};

/** The key kind each certificate signature algorithm needs. */
const SIG_KEY = {
  '1.2.840.10045.4.3.2': 'ec', '1.2.840.10045.4.3.3': 'ec', '1.2.840.10045.4.3.4': 'ec',
  '1.2.840.113549.1.1.11': 'rsa', '1.2.840.113549.1.1.12': 'rsa', '1.2.840.113549.1.1.13': 'rsa',
};

/**
 * Whether this reader can check `issuer`'s signature on `cert` at all: a signature algorithm it knows, the same inside
 * and outside the TBS, and an issuer key of the kind that algorithm needs (an ECDSA signature needs an EC key on a
 * curve it knows; an RSA signature an RSA key). False is "cannot tell", never "not signed".
 */
export function canVerify(cert, issuer) {
  if (!SIG_HASH[cert.signatureAlgorithm] || cert.signatureAlgorithm !== cert.innerSignatureAlgorithm) return false;
  if (SIG_KEY[cert.signatureAlgorithm] === 'rsa') return issuer.keyAlgorithm === '1.2.840.113549.1.1.1';
  return issuer.keyAlgorithm === '1.2.840.10045.2.1' && Boolean(KEY_PARAMS[issuer.namedCurve]);
}

/**
 * An ECDSA signature (SEQUENCE { r, s }) as WebCrypto's raw r || s of `size` bytes each; a RangeError for bytes that
 * are no such signature: a tag other than a SEQUENCE of two INTEGERs, a third part, a negative integer, bytes after
 * the SEQUENCE. It reads the
 * signature of a time-stamp token as the time-stamp authority wrote it: a length in a longer form and zero bytes before
 * an integer are taken, as before. A certificate's and a list's signature were held to their one DER form when they
 * were read (ecdsaIntegersOf).
 */
export function rawEcdsa(sig, size) { return malformedIsARangeError(() => rawEcdsaOf(sig, size)); }
function rawEcdsaOf(given, size) {
  const sig = bytesOf(given);
  const seq = tlv(sig, 0);
  if (seq.tag !== 0x30) throw new RangeError('ECDSA: the signature is no SEQUENCE');
  if (seq.next !== sig.length) throw new RangeError('ECDSA: bytes after the signature');
  const parts = children(sig, seq);
  if (parts.length > 2) throw new RangeError('ECDSA: an ECDSA signature is two integers');
  // Fewer than two parts: a part that the form needs is not there (malformedIsARangeError).
  const [r, s] = parts;
  for (const n of [r, s]) {
    if (n.tag !== 0x02 || n.end === n.start) throw new RangeError('ECDSA: a part of the ECDSA signature is no INTEGER');
    if (sig[n.start] & 0x80) throw new RangeError('ECDSA: a negative integer in the ECDSA signature');
  }
  const fit = (n) => {
    let v = sig.subarray(n.start, n.end);
    while (v.length > size && v[0] === 0) v = v.subarray(1);
    if (v.length > size) throw new RangeError('ECDSA: an integer is too long');
    const o = new Uint8Array(size);
    o.set(v, size - v.length);
    return o;
  };
  const out = new Uint8Array(size * 2);
  out.set(fit(r), 0);
  out.set(fit(s), size);
  return out;
}

/** Imports a certificate's key for verifying, with the hash its signer uses. */
export async function importKey(cert, hash, subtle = subtleOf()) {
  if (cert.keyAlgorithm === '1.2.840.10045.2.1') {
    const p = KEY_PARAMS[cert.namedCurve];
    if (!p) throw new RangeError(`unsupported curve ${cert.namedCurve}`);
    return { key: await subtle.importKey('spki', cert.spki, { name: 'ECDSA', namedCurve: p.namedCurve }, false, ['verify']), ec: p };
  }
  if (cert.keyAlgorithm === '1.2.840.113549.1.1.1') {
    return { key: await subtle.importKey('spki', cert.spki, { name: 'RSASSA-PKCS1-v1_5', hash }, false, ['verify']), ec: null };
  }
  throw new RangeError(`unsupported key ${cert.keyAlgorithm}`);
}

/** Whether `issuer`'s key signed `cert` (its TBS bytes). */
export async function issuedBy(cert, issuer, subtle = subtleOf()) {
  if (!canVerify(cert, issuer)) return false;
  const hash = SIG_HASH[cert.signatureAlgorithm];
  // Never a throw: a signature that is not even well formed for the key is not this issuer's signature.
  try {
    const { key, ec } = await importKey(issuer, hash, subtle);
    if (ec) return await subtle.verify({ name: 'ECDSA', hash }, key, rawEcdsa(cert.signature, ec.size), cert.tbs);
    return await subtle.verify({ name: 'RSASSA-PKCS1-v1_5' }, key, cert.signature, cert.tbs);
  } catch {
    return false;
  }
}

export { sameBytes };
/** Whether a certificate may sign other certificates: a CA, and keyCertSign when it states its key usage. */
export const maySignCertificates = (c) => c.isCa && (c.keyUsage === null || c.keyUsage.has(5));
/**
 * One authority, whatever certificate of it is shown: the same subject and the same key. A certificate renewed for it is
 * the same authority (Part 5 4-04: a service for each authority).
 */
export const sameAuthority = (a, b) => sameBytes(a.subjectRaw, b.subjectRaw) && sameBytes(a.spki, b.spki);

/** Bytes as base64 (the standard alphabet, with its padding). */
export const toBase64 = (bytes) => { let text = ''; for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(text); };
/**
 * The bytes of a text in base64 (the standard alphabet, with its padding), or null. Only the ONE text of those bytes:
 * no white space, no missing padding, no other bits in its last character. "The base64 of its DER" (an x5c entry,
 * RFC 7515 4.1.6; an entry of the issuer list, its Table 3): one certificate has one text.
 */
export function base64Bytes(v) {
  if (typeof v !== 'string' || v === '' || !/^[A-Za-z0-9+/]+={0,2}$/.test(v)) return null;
  let bytes;
  try { bytes = Uint8Array.from(atob(v), (c) => c.charCodeAt(0)); } catch { return null; }
  // The text of these bytes, with its padding: a text with no padding, or with a stray bit, is another text.
  return toBase64(bytes) === v ? bytes : null;
}
