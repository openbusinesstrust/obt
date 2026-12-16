// Part 3 clause 8.2 step 4: a receipt's RFC 3161 time stamp (OBT-RCP-7-04: "an RFC 3161 time stamp over the SHA-256 of
// the ASCII of the issuer-signed JWT, from a qualified trust service provider"), read with no dependency so it runs in
// a browser and in Node. What it checks, in order:
//   - the reply (TimeStampResp) is granted, and its token is a CMS SignedData over a TSTInfo (RFC 3161 2.4.2, RFC 5652);
//   - the TSTInfo's imprint is the SHA-256 of the receipt's issuer-signed JWT;
//   - one signer, whose certificate is in the token; its extended key usage is critical and only timeStamping
//     (RFC 3161 2.3); the signed attributes name the content type, the content's digest, and the signer's certificate by
//     its hash (signingCertificateV2, RFC 5816, or signingCertificate, RFC 2634); the signature over them is valid;
//   - the signer's certificate chains to a time-stamp anchor the caller passes (a qualified TSA root from the EU trusted
//     list), each certificate valid at genTime;
//   - that chain still holds at the current time (OBT-RCP-7-10: "the last one's chain at the current time"). This
//     reader reads one stamp and no archive time stamp, so the one stamp is the last one.
// A reply that fails a check answers ok: false (the receipt is then not valid: its stamp is broken or another
// receipt's). A good stamp from an authority that is not an anchor, or one whose chain has ended since it stamped
// (`stamp_expired`), answers ok: null (the time cannot be relied on: the checker checks the chain at the current time,
// as with no stamp). Only DER is read (definite lengths): a BER reply is refused, never guessed.
// This reader reads no revocation list. A good answer carries the chain that holds now (`certificates`), and
// checkReceipt reads the CRLs of that chain (index.mjs: a listed certificate is `stamp_revoked`, not relied on).

import { tlv, children, oidOf, parseCertificate, importKey, rawEcdsa, sameBytes, nameValue, issuedBy, anchorsRead } from './x509.mjs';
import { parseIJson } from './iJson.mjs';
import { subtleOf } from './webCrypto.mjs';

/** "This checker cannot read this" (an algorithm, a curve): the stamp is not relied on, never called broken. */
class Unsupported extends Error {}

/** A stamp may read a little before the receipt's iat (the two clocks differ), never more; nor after now. */
const CLOCK_SKEW_S = 300;

/** The `iat` of an issuer-signed JWT (its payload's), or null when it has none or cannot be read. */
function iatOf(issuerJwt) {
  try {
    const part = String(issuerJwt).split('.')[1] ?? '';
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((part.length + 3) % 4);
    const iat = parseIJson(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))).iat;
    return typeof iat === 'number' ? iat : null;
  } catch {
    return null;
  }
}

const OID = {
  signedData: '1.2.840.113549.1.7.2',
  tstInfo: '1.2.840.113549.1.9.16.1.4',
  contentType: '1.2.840.113549.1.9.3',
  messageDigest: '1.2.840.113549.1.9.4',
  signingCertificate: '1.2.840.113549.1.9.16.2.12',
  signingCertificateV2: '1.2.840.113549.1.9.16.2.47',
  timeStamping: '1.3.6.1.5.5.7.3.8',
};
const DIGESTS = {
  '1.3.14.3.2.26': 'SHA-1', '2.16.840.1.101.3.4.2.1': 'SHA-256', '2.16.840.1.101.3.4.2.2': 'SHA-384', '2.16.840.1.101.3.4.2.3': 'SHA-512',
};
/** Signature algorithms of a SignerInfo: ECDSA names its hash; rsaEncryption takes the digest algorithm's. */
const SIGNATURES = {
  '1.2.840.10045.4.3.2': { kind: 'ec', hash: 'SHA-256' }, '1.2.840.10045.4.3.3': { kind: 'ec', hash: 'SHA-384' },
  '1.2.840.10045.4.3.4': { kind: 'ec', hash: 'SHA-512' }, '1.2.840.113549.1.1.1': { kind: 'rsa', hash: null },
  '1.2.840.113549.1.1.11': { kind: 'rsa', hash: 'SHA-256' }, '1.2.840.113549.1.1.12': { kind: 'rsa', hash: 'SHA-384' },
  '1.2.840.113549.1.1.13': { kind: 'rsa', hash: 'SHA-512' },
};

/** A GeneralizedTime with optional fractional seconds (RFC 3161 2.4.2: "YYYYMMDDhhmmss[.s...]Z"). */
function generalizedTime(bytes, node) {
  if (node.tag !== 0x18) throw new RangeError('TSTInfo: genTime is not a GeneralizedTime');
  const s = new TextDecoder().decode(bytes.subarray(node.start, node.end));
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.(\d{1,9}))?Z$/.exec(s);
  if (!m) throw new RangeError('TSTInfo: genTime is not YYYYMMDDhhmmss[.s]Z');
  const ms = m[7] ? Number(m[7].padEnd(3, '0').slice(0, 3)) : 0;
  const six = m.slice(1, 7).map(Number);
  const date = new Date(Date.UTC(six[0], six[1] - 1, six[2], six[3], six[4], six[5], ms));
  // A text that is no date (a 30 February, a month 13, an hour 25) is not read as another day: the date reads back as
  // the same six numbers, or it is no time (as a certificate's times, x509.mjs).
  const back = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()];
  if (!six.every((n, i) => n === back[i])) throw new RangeError('TSTInfo: genTime is a time that is no date');
  return date;
}

const smallInt = (bytes, node) => {
  if (node.tag !== 0x02 || node.end - node.start > 4) throw new RangeError('an integer out of range');
  let v = 0;
  for (let i = node.start; i < node.end; i += 1) v = (v * 256) + bytes[i];
  return v;
};
const octets = (bytes, node) => {
  if (node.tag !== 0x04) throw new RangeError('not a primitive OCTET STRING (DER)');
  return bytes.subarray(node.start, node.end);
};
const digestName = (bytes, algId) => DIGESTS[oidOf(bytes, children(bytes, algId)[0])] ?? null;

/** The attributes of a SignerInfo's signedAttrs, by type: each its list of value TLVs. */
function attributesOf(bytes, set) {
  const out = new Map();
  for (const a of children(bytes, set)) {
    const [type, values] = children(bytes, a);
    const id = oidOf(bytes, type);
    if (out.has(id)) throw new RangeError('a signed attribute is given twice');
    out.set(id, children(bytes, values));
  }
  return out;
}

/** The signer's certificate hash and its algorithm from signingCertificateV2 or signingCertificate (the first ESSCertID). */
function essCertIdOf(bytes, attrs) {
  const v2 = attrs.get(OID.signingCertificateV2);
  const v1 = attrs.get(OID.signingCertificate);
  if ((v2 ? 1 : 0) + (v1 ? 1 : 0) !== 1) return null;
  const value = (v2 ?? v1)[0];
  const certs = children(bytes, children(bytes, value)[0]);
  if (certs.length === 0) return null;
  const id = children(bytes, certs[0]);
  if (v1) return { hash: 'SHA-1', certHash: octets(bytes, id[0]) };
  // ESSCertIDv2: hashAlgorithm DEFAULT sha256, then the hash.
  if (id[0].tag === 0x30) return { hash: digestName(bytes, id[0]), certHash: octets(bytes, id[1]) };
  return { hash: 'SHA-256', certHash: octets(bytes, id[0]) };
}

/** Whether a certificate may sign certificates: a CA, with keyCertSign when it states its key usage. */
const maySignCertificates = (c) => c.isCa && (c.keyUsage === null || c.keyUsage.has(5));

/** A reply larger than this is not read (a real one is a few KB; the landing page takes a stamp file of at most this). */
export const MAX_REPLY_BYTES = 64 * 1024;
/** A token that carries more certificates than this, or a search that needs more signature checks, is not read. */
const MAX_TOKEN_CERTIFICATES = 16;
const MAX_SIGNATURE_CHECKS = 32;
/** At most this many certificates below the anchor (the signer and four CAs). */
const MAX_DEPTH = 5;

/**
 * The search for the signer's chain to an anchor: each certificate signed by the next, every one above the signer a CA
 * with keyCertSign within its path length, at most MAX_DEPTH certificates below the anchor. Every candidate issuer is
 * tried (a CA that rolled its key has two certificates with one name); a self-signed certificate the token carries is
 * never a root (only the caller's anchors are), and an anchor may be the certificate itself (a trusted list that names
 * the authority's own certificate). Duplicates are dropped, each signature is checked once, and the whole search checks at most
 * MAX_SIGNATURE_CHECKS signatures: a token built to make it explore every path is "not read", never hours of work.
 * `mode`: 'strict' (each certificate valid at `when`, no unknown critical extension), 'any_time' (time ignored, critical
 * extensions still refused), 'any' (both ignored). `when` is `at` unless the caller gives another time. Every pass
 * shares one budget and one signature cache. `found`, when given, takes the chain that holds: the signer first, the
 * trusted anchor last (one certificate when the anchor is the signer's own and no other anchor issued it).
 */
function chainSearch(subtle, pool, anchors, at) {
  const verdicts = new Map(); // child certificate -> Map(parent certificate -> signed)
  let checks = 0;
  const signs = async (child, parent) => {
    if (!verdicts.has(child)) verdicts.set(child, new Map());
    const known = verdicts.get(child);
    if (known.has(parent)) return known.get(parent);
    checks += 1;
    if (checks > MAX_SIGNATURE_CHECKS) throw new Unsupported('the time stamp needs more certificate checks than this checker makes');
    const ok = await issuedBy(child, parent, subtle);
    known.set(parent, ok);
    return ok;
  };
  const holds = (c, mode, when) => (mode === 'any' || !c.unknownCritical.length) && (mode !== 'strict' || (when >= c.notBefore && when <= c.notAfter));
  const reaches = async (chain, mode, when = at, found = null) => {
    const c = chain[chain.length - 1];
    if (!holds(c, mode, when)) return false;
    if (anchors.some((a) => sameBytes(a.tbs, c.tbs))) {
      // The list names this certificate itself. The SIGNED PART is compared, byte for byte: the list vouches for that
      // part (the key and the names). A certificate has more than one text, even in its one form: an ECDSA signature
      // has two values (s, and n minus s), and both name the same certificate. When the list also names the
      // certificate that issued it, the chain found
      // ends at that one, so its CRL is read for this certificate: an entry of the list never hides a revocation
      // that another entry of the same list publishes.
      if (found) {
        let above = null;
        for (const a of anchors) {
          if (!sameBytes(a.tbs, c.tbs) && sameBytes(c.issuerRaw, a.subjectRaw) && maySignCertificates(a) && holds(a, mode, when) && (await signs(c, a))) { above = a; break; }
        }
        found.push(...chain, ...(above ? [above] : []));
      }
      return true;
    }
    for (const a of anchors) {
      if (sameBytes(c.issuerRaw, a.subjectRaw) && maySignCertificates(a) && holds(a, mode, when)
        && (a.pathLen === null || chain.length - 1 <= a.pathLen) && (await signs(c, a))) { found?.push(...chain, a); return true; }
    }
    if (chain.length >= MAX_DEPTH) return false;
    for (const up of pool) {
      if (chain.includes(up) || !sameBytes(c.issuerRaw, up.subjectRaw) || sameBytes(up.issuerRaw, up.subjectRaw)) continue;
      if (!maySignCertificates(up) || (up.pathLen !== null && chain.length - 1 > up.pathLen)) continue;
      if (!(await signs(c, up))) continue;
      if (await reaches([...chain, up], mode, when, found)) return true;
    }
    return false;
  };
  return reaches;
}

/**
 * The token's certificates, each once (a copy adds no path, only work). The raw set is bounded before anything is
 * parsed, and the kept set as it grows, so the work never depends on what a hostile token carries.
 */
function distinctCertificates(bytes, nodes) {
  const tooMany = () => new Unsupported(`the time stamp carries more than ${MAX_TOKEN_CERTIFICATES} certificates`);
  if (nodes.length > 4 * MAX_TOKEN_CERTIFICATES) throw tooMany();
  const out = [];
  for (const n of nodes) {
    const der = bytes.slice(n.at, n.next);
    if (out.some((o) => sameBytes(o.der, der))) continue;
    // A certificate of the token that this reader does not read is left out: it adds no path. When it is the signer's
    // own, the signer is then not found, and the stamp is not read.
    let certificate;
    try { certificate = parseCertificate(der); } catch { continue; }
    out.push(certificate);
    if (out.length > MAX_TOKEN_CERTIFICATES) throw tooMany();
  }
  return out;
}

/**
 * Reads and checks a time stamp of a receipt. THE one reader: the browser checker (index.mjs step 4) and the issuer's
 * server before it keeps a stamp both call it, so a stamp the server keeps is a stamp every checker reads alike.
 *   reply: the bytes served at `<address>/timestamp` (application/timestamp-reply, DER).
 *   opts: { issuerJwt (the receipt's first part), anchors (DER certificates of trusted time-stamp authorities), now (a
 *           Date, default the current time), subtle }
 * For an authority on the trusted list, genTime may not be before the receipt's own `iat` (5 minutes of clock skew) nor
 * after `now` (the same skew). An authority not on it is not relied on, its time included: ok null. The same for one
 * whose chain held at genTime and does not hold at `now` (`stamp_expired`, OBT-RCP-7-10).
 * ok false is a stamp that is broken (or a trusted authority's chain that does not hold at genTime); ok null is one this
 * reader cannot rely on or cannot read (an unknown authority, an algorithm, a key or a size it does not read).
 * Answers { ok: true, genTime, tsa, nonce, certificates } | { ok: false, code, detail } | { ok: null, code, detail }:
 * nonce is the TSTInfo's nonce (its INTEGER content bytes) or null, for the requester's own check; certificates is the
 * chain that holds at `now` (DER, the signer first, the trusted anchor last), for the caller's own revocation check.
 * A call with no `issuerJwt` (or an empty one) is the caller's fault: a TypeError, no answer. The same for a reply that
 * is no bytes, for `now` that is no Date with a time, and for `anchors` that is no list. An entry of `anchors` that this
 * reader cannot read is skipped (anchorsRead, x509.mjs): one bad entry of a list is never a reason to refuse every
 * stamp. With such an entry, a stamp whose chain ends at the unit's own entry is not relied on (`stamp_not_checked`).
 */
export async function readTimeStamp(reply, opts) {
  // The stamp is over the receipt's issuer-signed JWT. With none given there is nothing to compare it with: it would be
  // read as the empty text, a stamp over the empty text would pass, and the `iat` rule below would not be read.
  if (typeof opts?.issuerJwt !== 'string' || opts.issuerJwt === '') throw new TypeError('readTimeStamp needs the receipt\'s issuer-signed JWT (opts.issuerJwt)');
  // What is no option of its form is the caller's fault too: the reply is bytes, `now` is a Date that holds a time.
  if (!(reply instanceof Uint8Array) && !(reply instanceof ArrayBuffer)) throw new TypeError('the time-stamp reply (a check\'s option timeStamp) is bytes (DER)');
  if (opts.now !== undefined && (Object.prototype.toString.call(opts.now) !== '[object Date]' || Number.isNaN(opts.now.getTime()))) throw new TypeError('now is a Date that holds a time; leave it out for the clock');
  // The caller's list, read once: null where an entry cannot be read.
  // `anchorsOption`: the name under which the caller of a check wrote the list, for the words of a TypeError. It is
  // read once.
  const named = opts.anchorsOption;
  const anchorsAsRead = anchorsRead(opts.anchors, typeof named === 'string' ? named : 'anchors');
  const anchors = anchorsAsRead.filter((a) => a !== null);
  const subtle = subtleOf(opts.subtle);
  const bytes = reply instanceof Uint8Array ? reply : new Uint8Array(reply);
  const bad = (detail) => ({ ok: false, code: 'bad_timestamp', detail });
  if (bytes.length > MAX_REPLY_BYTES) {
    return { ok: null, code: 'unsupported_timestamp', detail: `the time stamp is larger than ${MAX_REPLY_BYTES} bytes, more than this checker reads: the chain is checked at the current time` };
  }
  let signerCert;
  try {
    const resp = tlv(bytes, 0);
    if (resp.tag !== 0x30 || resp.next !== bytes.length) return bad('not one time-stamp reply');
    const [statusInfo, token] = children(bytes, resp);
    const status = smallInt(bytes, children(bytes, statusInfo)[0]);
    if (status !== 0 && status !== 1) return bad(`the authority did not grant the stamp (status ${status})`);
    if (!token) return bad('the reply holds no time-stamp token');
    const [ctype, explicit] = children(bytes, token);
    if (oidOf(bytes, ctype) !== OID.signedData || explicit.tag !== 0xa0) return bad('the token is not a signed-data');
    const sd = children(bytes, children(bytes, explicit)[0]);
    let i = 1; // version
    i += 1; // digestAlgorithms
    const encap = children(bytes, sd[i]); i += 1;
    if (oidOf(bytes, encap[0]) !== OID.tstInfo || !encap[1] || encap[1].tag !== 0xa0) return bad('the token does not carry a TSTInfo');
    const content = octets(bytes, children(bytes, encap[1])[0]);
    const certificates = sd[i] && sd[i].tag === 0xa0 ? sd[i] : null;
    if (certificates) i += 1;
    if (sd[i] && sd[i].tag === 0xa1) i += 1; // crls
    const signerInfos = children(bytes, sd[i]);
    if (signerInfos.length !== 1) return bad('the token has more or less than one signer');

    // The TSTInfo: version, policy, messageImprint, serialNumber, genTime, ...
    const tstNode = tlv(content, 0);
    if (tstNode.tag !== 0x30 || tstNode.next !== content.length) return bad('the TSTInfo is not one structure');
    const t = children(content, tstNode);
    if (smallInt(content, t[0]) !== 1) return bad('the TSTInfo is not version 1');
    const [hashAlg, hashed] = children(content, t[2]);
    if (DIGESTS[oidOf(content, children(content, hashAlg)[0])] !== 'SHA-256') return bad('the stamp\'s imprint is not SHA-256 (OBT-RCP-7-04)');
    const imprint = new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(opts.issuerJwt)));
    if (!sameBytes(octets(content, hashed), imprint)) return bad('the stamp is over another receipt');
    const genTime = generalizedTime(content, t[4]);
    // After genTime: accuracy (SEQUENCE), ordering (BOOLEAN), nonce (INTEGER), tsa [0], extensions [1].
    const nonceNode = t.slice(5).find((n) => n.tag === 0x02);
    const nonce = nonceNode ? content.slice(nonceNode.start, nonceNode.end) : null;

    // The signer: its certificate in the token, by issuer and serial or by key identifier.
    const pool = distinctCertificates(bytes, certificates ? children(bytes, certificates).filter((c) => c.tag === 0x30) : []);
    const si = children(bytes, signerInfos[0]);
    const sid = si[1];
    if (sid.tag === 0x30) {
      const [issuer, serial] = children(bytes, sid);
      const issuerRaw = bytes.subarray(issuer.at, issuer.next);
      const serialHex = Array.from(bytes.subarray(serial.start, serial.end), (b) => b.toString(16).padStart(2, '0')).join('');
      signerCert = pool.find((c) => sameBytes(c.issuerRaw, issuerRaw) && c.serialHex === serialHex);
    } else if (sid.tag === 0x80) {
      const ski = bytes.subarray(sid.start, sid.end);
      signerCert = pool.find((c) => c.ski !== null && sameBytes(c.ski, ski));
    }
    if (!signerCert) return bad('the authority\'s certificate is not in the token');
    if (!signerCert.extKeyUsageCritical || signerCert.extKeyUsage?.length !== 1 || signerCert.extKeyUsage[0] !== OID.timeStamping) {
      return bad('the signer\'s certificate is not for time stamping only (RFC 3161 2.3)');
    }
    if (signerCert.isCa || (signerCert.keyUsage !== null && !signerCert.keyUsage.has(0) && !signerCert.keyUsage.has(1))) {
      return bad('the signer\'s certificate may not sign time stamps (a CA, or its key usage)');
    }

    // The signed attributes and the signature over them.
    const digest = digestName(bytes, si[2]);
    if (!digest || digest === 'SHA-1') return bad('the token\'s digest algorithm is not SHA-2');
    const signedAttrs = si[3];
    if (!signedAttrs || signedAttrs.tag !== 0xa0) return bad('the token has no signed attributes');
    const attrs = attributesOf(bytes, signedAttrs);
    const ctypeAttr = attrs.get(OID.contentType);
    if (!ctypeAttr || oidOf(bytes, ctypeAttr[0]) !== OID.tstInfo) return bad('the signed content type is not a TSTInfo');
    const md = attrs.get(OID.messageDigest);
    if (!md || !sameBytes(octets(bytes, md[0]), new Uint8Array(await subtle.digest(digest, content)))) return bad('the signed digest is not the TSTInfo\'s');
    const ess = essCertIdOf(bytes, attrs);
    if (!ess || !ess.hash) return bad('the token does not name its signer\'s certificate (ESS signingCertificate)');
    if (!sameBytes(ess.certHash, new Uint8Array(await subtle.digest(ess.hash, signerCert.der)))) return bad('the signed certificate hash is not the signer\'s certificate');
    const alg = SIGNATURES[oidOf(bytes, children(bytes, si[4])[0])];
    if (!alg) throw new Unsupported('the time stamp uses a signature algorithm this checker does not read');
    const hash = alg.hash ?? digest;
    const signedBytes = bytes.slice(signedAttrs.at, signedAttrs.next);
    signedBytes[0] = 0x31; // RFC 5652 5.4: the signature is over the SET OF, not the [0] IMPLICIT tag
    const signature = octets(bytes, si[5]);
    let imported;
    try { imported = await importKey(signerCert, hash, subtle); } catch (err) { throw new Unsupported(`the authority's key is of a kind this checker does not read (${err.message})`); }
    const { key, ec } = imported;
    if ((alg.kind === 'ec') !== Boolean(ec)) return bad('the signature algorithm does not fit the authority\'s key');
    const verified = ec
      ? await subtle.verify({ name: 'ECDSA', hash }, key, rawEcdsa(signature, ec.size), signedBytes)
      : await subtle.verify({ name: 'RSASSA-PKCS1-v1_5' }, key, signature, signedBytes);
    if (!verified) return bad('the time stamp\'s signature does not verify');
    const tsa = nameValue(signerCert.subject, 'O') ?? nameValue(signerCert.subject, 'CN') ?? 'unnamed';
    const reaches = chainSearch(subtle, pool, anchors, genTime);
    if (!(await reaches([signerCert], 'strict'))) {
      // A chain to the trusted list that holds only when the stamp's time is ignored: a trusted authority's certificate
      // that was not valid when it stamped - broken.
      if (await reaches([signerCert], 'any_time')) {
        return bad(`a certificate of the time-stamp authority is not valid at ${genTime.toISOString()}`);
      }
      // One that holds only when a critical extension is ignored (nameConstraints, policyConstraints: RFC 5280 marks
      // them critical): a rule this reader does not apply, so the stamp is not relied on - never called broken.
      if (await reaches([signerCert], 'any')) {
        return { ok: null, code: 'unsupported_timestamp', detail: 'a certificate of the time-stamp authority has a critical extension this checker does not apply: the chain is checked at the current time' };
      }
      return { ok: null, code: 'unknown_tsa', detail: `stamped by "${tsa}", an authority whose certificate does not chain to the trusted list: the chain is checked at the current time` };
    }
    const g = genTime.getTime() / 1000;
    const iat = iatOf(opts.issuerJwt);
    if (iat !== null && g < iat - CLOCK_SKEW_S) return bad('the stamp is older than the receipt it stamps');
    const nowMs = (opts.now ?? new Date()).getTime();
    if (g > (nowMs / 1000) + CLOCK_SKEW_S) return bad('the stamp is dated in the future');
    // OBT-RCP-7-10: "the last one's chain at the current time". A chain that held when it stamped and has ended since
    // proves nothing now: whoever holds the key of a time-stamping unit that is no longer in use writes any genTime.
    // An archive time stamp from before the end would carry it on, and this reader reads none. Not broken: not
    // relied on. (A stamp inside the clock skew is compared at its own time, so it is never "ended" before it began.)
    const current = new Date(Math.max(nowMs, genTime.getTime()));
    const chain = [];
    if (!(await reaches([signerCert], 'strict', current, chain))) {
      return { ok: null, code: 'stamp_expired', detail: `a certificate of the time-stamp authority has ended since it stamped (it does not hold at ${current.toISOString()}), and this checker reads no archive time stamp (OBT-RCP-7-10): the chain is checked at the current time` };
    }
    // The chain ends at the unit's own entry (the list names the certificate of the stamp itself), and an entry of
    // the list could not be read. When a list also names the certificate that issued a unit, that one's CRL is read
    // for the unit (chainSearch). The checker cannot know that the unreadable entry is not that certificate: so the
    // stamp is not relied on. (With every entry read, a unit that the list names by itself is relied on with no CRL:
    // the list's own status of that service is its revocation.) A chain that ends at an authority's entry is as ever.
    if (chain.length === 1 && anchorsAsRead.length !== anchors.length) {
      return { ok: null, code: 'stamp_not_checked', detail: `stamped by "${tsa}", whose certificate the trusted list names by itself; an entry of that list could not be read, and it may be the certificate that issued this one, whose revocation list would be read for it: the chain is checked at the current time` };
    }
    // `certificates`: the chain that holds at the current time, as DER, the signer first and the trusted anchor last.
    // This reader reads no revocation list: checkReceipt reads the chain's CRLs (index.mjs, OBT-RCP-7-11 and 10-07).
    return { ok: true, genTime, tsa, nonce, certificates: chain.map((c) => c.der) };
  } catch (err) {
    if (err instanceof Unsupported) return { ok: null, code: 'unsupported_timestamp', detail: `${err.message}: the chain is checked at the current time` };
    // The reader's own words (a RangeError); for any other fault the words of a part that is not there, never the engine's.
    return bad(`the time stamp cannot be read: ${err instanceof RangeError ? err.message : 'a part that the form needs is not there'}`);
  }
}
