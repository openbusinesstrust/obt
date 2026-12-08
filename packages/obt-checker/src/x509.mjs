// A minimal DER and X.509 reader for the OBT receipt checker: only what Part 3 clause 8.2 steps 2 and 3 need (the chain
// from x5c to a trust anchor, each certificate's validity, its key, its subject and its subjectAltName URIs). No
// dependency: it runs as it is in a browser and in Node (WebCrypto). Every read is bounded by its parent's length; a
// malformed certificate throws a RangeError, which the checker reports as a failed step.

const OID_NAMES = {
  '2.5.4.6': 'C', '2.5.4.10': 'O', '2.5.4.11': 'OU', '2.5.4.3': 'CN', '2.5.4.97': 'organizationIdentifier',
  '2.5.4.5': 'serialNumber', '2.5.4.7': 'L', '2.5.4.8': 'ST',
};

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

export function oidOf(bytes, node) {
  const b = bytes.subarray(node.start, node.end);
  if (b.length === 0) throw new RangeError('DER: empty OID');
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

/** A small non-negative DER INTEGER (a path length). */
function intOf(bytes, node) {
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
  return new Date(Date.UTC(year, Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6])));
}

/** A Name as its RDNs: each RDN a list of { type, value }. Multi-valued RDNs are kept as they are. */
function nameOf(bytes, node) {
  return children(bytes, node).map((set) => children(bytes, set).map((atv) => {
    const [type, value] = children(bytes, atv);
    const oid = oidOf(bytes, type);
    return { type: OID_NAMES[oid] ?? oid, value: text(bytes, value) };
  }));
}

/**
 * The parts of a DER certificate the checker reads. `tbs` is the exact signed bytes; `spki` the SubjectPublicKeyInfo
 * TLV (WebCrypto imports it as 'spki'); `subjectRaw` and `issuerRaw` the exact Name bytes (a chain links by them).
 */
export function parseCertificate(der) {
  const bytes = der instanceof Uint8Array ? der : new Uint8Array(der);
  const cert = tlv(bytes, 0);
  if (cert.tag !== 0x30 || cert.next !== bytes.length) throw new RangeError('X.509: not one certificate');
  const [tbs, sigAlg, sigVal] = children(bytes, cert);
  const t = children(bytes, tbs);
  let i = 0;
  if (t[0].tag === 0xa0) i += 1; // [0] version
  const serial = t[i]; i += 1;
  const sigAlgInner = t[i]; i += 1;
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
      const parts = children(bytes, e);
      const id = oidOf(bytes, parts[0]);
      if (seen.has(id)) throw new RangeError('X.509: an extension twice');
      seen.add(id);
      const critical = parts.length === 3 && parts[1].tag === 0x01 && bytes[parts[1].start] !== 0;
      const value = parts[parts.length - 1]; // OCTET STRING (a critical BOOLEAN may sit between)
      if (value.tag !== 0x04) throw new RangeError('X.509: an extension value is not an OCTET STRING');
      const inner = tlv(bytes, value.start, value.end);
      if (id === '2.5.29.19') {
        const bc = children(bytes, inner);
        let k = 0;
        if (bc[k] && bc[k].tag === 0x01) { out.isCa = bytes[bc[k].start] !== 0; k += 1; }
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
    } else if (p.tag === 0x81) out.onlyUser = bytes[p.start] !== 0;
    else if (p.tag === 0x82) out.onlyCa = bytes[p.start] !== 0;
    else if ((p.tag === 0x84 || p.tag === 0x85) && bytes[p.start] === 0) continue;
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
export function parseCrl(der) {
  const bytes = der instanceof Uint8Array ? der : new Uint8Array(der);
  const list = tlv(bytes, 0);
  if (list.tag !== 0x30 || list.next !== bytes.length) throw new RangeError('CRL: not one CRL');
  const [tbs, sigAlg, sigVal] = children(bytes, list);
  const t = children(bytes, tbs);
  let i = 0;
  if (t[i] && t[i].tag === 0x02) i += 1; // version (v2)
  const sigAlgInner = t[i]; i += 1;
  const issuer = t[i]; i += 1;
  const thisUpdate = timeOf(bytes, t[i]); i += 1;
  let nextUpdate = null;
  if (t[i] && (t[i].tag === 0x17 || t[i].tag === 0x18)) { nextUpdate = timeOf(bytes, t[i]); i += 1; }
  const unknownCritical = [];
  const readExtensions = (node, read) => {
    for (const e of children(bytes, node)) {
      const parts = children(bytes, e);
      const id = oidOf(bytes, parts[0]);
      const critical = parts.length === 3 && parts[1].tag === 0x01 && bytes[parts[1].start] !== 0;
      const value = parts[parts.length - 1];
      if (value.tag !== 0x04) throw new RangeError('CRL: an extension value is not an OCTET STRING');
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

/** A DER ECDSA signature (SEQUENCE { r, s }) as WebCrypto's raw r || s of `size` bytes each. */
export function rawEcdsa(sig, size) {
  const seq = tlv(sig, 0);
  const [r, s] = children(sig, seq);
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
export async function importKey(cert, hash, subtle = globalThis.crypto.subtle) {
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
export async function issuedBy(cert, issuer, subtle = globalThis.crypto.subtle) {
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

export const sameBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
