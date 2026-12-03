// THE OBT RECEIPT CHECKER (Part 3 clause 8.2): the nine steps a checker takes before it relies on a receipt, in order.
// Dependency-free: it runs in a browser (the landing page) and in Node, with WebCrypto. It never contacts the issuer
// (8-01): the only network is the status list, through a function the caller passes. A chain that does not reach a
// trust anchor the caller passes is "signed by an unknown issuer", never valid (8-02). Every value of a receipt is data
// (8-04): nothing in it is run, and the words a page shows are built here, never taken from the receipt.
//
// checkReceipt(compact, options) -> { verdict, complete, issuer, claims, status, steps }
//   verdict: 'valid' | 'unknown_issuer' | 'do_not_rely' (a status other than valid) | 'not_valid'
//   complete: true only when all ten steps ran; false when one could not run (no time stamp given, or one from an
//             authority not on the trusted list; no status list reached; no rules, type metadata or document given).
//             The page says which.
//   timeStamp: { at, tsa } when a time stamp from a trusted authority holds: the chain was checked at `at` (OBT-RCP-10-04).
//   steps: [{ id, ok: true | false | null, code, detail }] in Part 3's order; null = not run.

import { parseCertificate, parseCrl, issuedBy, importKey, rawEcdsa, sameBytes, nameValue } from './x509.mjs';
import { readTimeStamp } from './timestamp.mjs';
import { readEinvoice } from './xmlCanonical.mjs';
import { parseIJson } from './iJson.mjs';


export const STATUS_WORDS = { 0: 'valid', 1: 'invalid', 2: 'suspended', 3: 'withdrawn', 12: 'replaced' };

/** The steps in Part 3 clause 8.2's order (the claims step is step 5's second half). */
export const STEP_IDS = ['parse', 'header', 'signature', 'timestamp', 'revocation', 'disclosures', 'claims', 'type', 'time', 'status', 'binding'];

const enc = new TextEncoder();
const dec = new TextDecoder();
/** A JOSE part's text: UTF-8 only (RFC 7493 clause 2.1). Bytes that are not UTF-8 are refused, never replaced, and a
 * byte order mark is kept, so JSON.parse refuses it too. */
const joseText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export function b64urlToBytes(s) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]*$/.test(s)) throw new RangeError('not base64url');
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
const b64ToBytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export function bytesToB64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const bytesToB64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

async function sha256(subtle, bytes) {
  return new Uint8Array(await subtle.digest('SHA-256', bytes));
}

/** A compact JWS's header, payload, signing input and signature (shared with host.mjs). */
export function decodeJws(jws) {
  const segs = jws.split('.');
  if (segs.length !== 3) throw new RangeError('a JWS has three parts');
  // OBT-RCP-5.1-09: a JOSE header and a payload are I-JSON; a member name twice is refused, never read.
  const header = parseIJson(joseText.decode(b64urlToBytes(segs[0])));
  const payload = parseIJson(joseText.decode(b64urlToBytes(segs[1])));
  if (!isObject(header) || !isObject(payload)) throw new RangeError('the header and the payload are JSON objects');
  return { header, payload, signingInput: enc.encode(`${segs[0]}.${segs[1]}`), signature: b64urlToBytes(segs[2]) };
}

/** ES256 over the signing input with a certificate's key (a JWS signature is raw r || s, 64 bytes). */
export async function verifyEs256(subtle, cert, jws) {
  if (jws.signature.length !== 64) return false;
  const { key, ec } = await importKey(cert, 'SHA-256', subtle);
  if (!ec || ec.namedCurve !== 'P-256') return false;
  return subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, jws.signature, jws.signingInput);
}

/** At most this many certificates in x5c: a seal and a few intermediates (a longer list is refused, not walked). */
const MAX_CHAIN = 5;

/** Whether a certificate may sign other certificates: a CA, and keyCertSign when it states its key usage. */
const maySignCertificates = (c) => c.isCa && (c.keyUsage === null || c.keyUsage.has(5));

/** Whether a certificate may sign CRLs: cRLSign when it states its key usage. */
const maySignCrls = (c) => c.keyUsage === null || c.keyUsage.has(6);

/** At most this many CRLs are read for one receipt (given or fetched): a longer list is not walked. */
const MAX_CRLS = 8;

/**
 * OBT-RCP-10-07: whether each certificate below the trust anchor was revoked by `at` (the time-stamp time, else now). A CRL
 * counts for a certificate when its issuer is the certificate's issuer, the issuer may sign CRLs and signed it, it has no
 * critical extension this reader does not apply, it was issued by now, and it covers `at` (issued at or after it, or
 * current at it). Of those, the newest decides: a certificate listed from a moment at or before `at` was revoked then -
 * the invalidity date when it is earlier (a key compromise, RFC 5280 5.3.2). Given CRLs are tried first; a certificate's
 * own distribution points are fetched only when none counts. No CRL that counts: not checked, never "not revoked".
 */
async function revocationOf(subtle, below, issuers, at, now, given, fetchCrl) {
  const crls = [];
  const read = (bytes) => { if (crls.length < MAX_CRLS) { try { crls.push(parseCrl(bytes)); } catch { /* not a CRL: unused */ } } };
  for (const b of given ?? []) read(b);
  const covers = (crl) => crl.thisUpdate <= now
    && (crl.thisUpdate >= at || (crl.thisUpdate <= at && crl.nextUpdate !== null && at <= crl.nextUpdate));
  const countsFor = async (crl, cert, up) => sameBytes(crl.issuerRaw, cert.issuerRaw) && crl.unknownCritical.length === 0
    && maySignCrls(up) && covers(crl) && (await issuedBy(crl, up, subtle));
  const usable = async (cert, up) => {
    const out = [];
    for (const crl of crls) if (await countsFor(crl, cert, up)) out.push(crl);
    return out;
  };
  const named = (c) => nameValue(c.subject, 'CN') ?? nameValue(c.subject, 'O') ?? 'unnamed';
  const lists = [];
  for (let k = 0; k < below.length; k += 1) {
    const cert = below[k];
    const up = issuers[k];
    let found = await usable(cert, up);
    if (found.length === 0 && fetchCrl) {
      for (const uri of cert.crlUris.slice(0, 2)) {
        try { read(await fetchCrl(uri)); } catch { /* unreachable: not checked */ }
      }
      found = await usable(cert, up);
    }
    if (found.length === 0) {
      return { ok: null, code: 'not_checked', detail: `no CRL of "${named(up)}" that covers ${at.toISOString()} could be read: whether "${named(cert)}" was revoked is not known` };
    }
    const newest = found.reduce((a, b) => (b.thisUpdate > a.thisUpdate ? b : a));
    const entry = newest.revoked.get(cert.serialHex);
    if (entry) {
      const since = entry.invalidSince && entry.invalidSince < entry.revokedAt ? entry.invalidSince : entry.revokedAt;
      if (since <= at) {
        return { ok: false, code: 'seal_revoked', detail: `"${named(cert)}" was revoked from ${since.toISOString()} (the CRL of "${named(up)}" of ${newest.thisUpdate.toISOString()}), at or before ${at.toISOString()}` };
      }
    }
    lists.push(`${named(up)} ${newest.thisUpdate.toISOString()}`);
  }
  return { ok: true, code: 'ok', detail: `not revoked at ${at.toISOString()} (CRL: ${lists.join('; ')})` };
}

/**
 * The chain from x5c to an anchor (RFC 5280 6.1, the parts a receipt needs): each certificate signed by the next, the
 * last by an anchor; every certificate above the seal a CA allowed to sign certificates, within its path length; the
 * seal no CA, with digitalSignature or nonRepudiation; no unknown critical extension; no self-signed certificate in x5c
 * (the root is never in x5c, OBT-RCP-6.1-02; HAIP forbids a self-signed one, 10-05); each valid at `at`.
 * Answers { ok, anchored, anchorIndex, leaf, detail }.
 */
async function checkChain(subtle, x5c, anchors, at) {
  const fail = (leaf, detail) => ({ ok: false, anchored: false, anchorIndex: -1, leaf, detail });
  if (x5c.length > MAX_CHAIN) return fail(null, `x5c holds ${x5c.length} certificates (at most ${MAX_CHAIN})`);
  const certs = x5c.map((c) => parseCertificate(b64ToBytes(c)));
  const leaf = certs[0];
  if (leaf.isCa) return fail(leaf, 'the signing certificate is a CA certificate');
  if (leaf.keyUsage !== null && !leaf.keyUsage.has(0) && !leaf.keyUsage.has(1)) return fail(leaf, 'the signing certificate may not sign (key usage)');
  for (const c of certs) {
    if (sameBytes(c.issuerRaw, c.subjectRaw)) return fail(leaf, 'x5c holds a self-signed certificate (a root is never in x5c)');
    if (c.unknownCritical.length) return fail(leaf, `a certificate has a critical extension this checker does not apply (${c.unknownCritical.join(', ')})`);
    if (at < c.notBefore || at > c.notAfter) return fail(leaf, `a certificate is not valid at ${at.toISOString()}`);
  }
  for (let i = 0; i + 1 < certs.length; i += 1) {
    const up = certs[i + 1];
    if (!maySignCertificates(up)) return fail(leaf, 'a certificate in x5c that signs another is not a CA');
    if (up.pathLen !== null && i > up.pathLen) return fail(leaf, 'the chain is longer than a CA allows (path length)');
    if (!sameBytes(certs[i].issuerRaw, up.subjectRaw) || !(await issuedBy(certs[i], up, subtle))) {
      return fail(leaf, 'a certificate in x5c is not signed by the next one');
    }
  }
  const last = certs[certs.length - 1];
  const below = certs.length - 1; // intermediates under the anchor
  for (let a = 0; a < anchors.length; a += 1) {
    const anchor = parseCertificate(anchors[a]);
    if (!sameBytes(last.issuerRaw, anchor.subjectRaw) || !maySignCertificates(anchor)) continue;
    if (anchor.pathLen !== null && below > anchor.pathLen) continue;
    if (at < anchor.notBefore || at > anchor.notAfter) continue;
    if (await issuedBy(last, anchor, subtle)) {
      return { ok: true, anchored: true, anchorIndex: a, leaf, certs, anchor, detail: `chain to the anchor "${nameValue(anchor.subject, 'CN') ?? nameValue(anchor.subject, 'O') ?? 'unnamed'}"` };
    }
  }
  return { ok: true, anchored: false, anchorIndex: -1, leaf, detail: 'the chain reaches no trust anchor on the OBT issuer list' };
}

/**
 * RFC 9901 disclosure processing: each disclosure's digest (SHA-256 of its base64url text) must sit in an `_sd` array
 * (an object member) or an `{"...": digest}` array element, once; every disclosure must be used. Answers the claims.
 */
async function discloseClaims(subtle, payload, disclosures) {
  if (payload._sd_alg !== undefined && payload._sd_alg !== 'sha-256') throw new RangeError(`_sd_alg ${payload._sd_alg} is not sha-256`);
  const byDigest = new Map();
  for (const d of disclosures) {
    const digest = bytesToB64url(await sha256(subtle, enc.encode(d)));
    if (byDigest.has(digest)) throw new RangeError('a disclosure is given twice');
    const parts = parseIJson(joseText.decode(b64urlToBytes(d)));
    if (!Array.isArray(parts) || (parts.length !== 3 && parts.length !== 2) || typeof parts[0] !== 'string') throw new RangeError('a disclosure is not [salt, name, value] or [salt, value]');
    byDigest.set(digest, parts);
  }
  const used = new Set();
  const walk = (node) => {
    if (Array.isArray(node)) {
      const out = [];
      for (const item of node) {
        if (isObject(item) && Object.keys(item).length === 1 && typeof item['...'] === 'string') {
          const parts = byDigest.get(item['...']);
          if (!parts) continue; // a decoy, or an element the holder kept hidden
          if (parts.length !== 2 || used.has(item['...'])) throw new RangeError('an array disclosure is malformed or used twice');
          used.add(item['...']);
          out.push(walk(parts[1]));
        } else out.push(walk(item));
      }
      return out;
    }
    if (!isObject(node)) return node;
    const out = {};
    for (const [k, v] of Object.entries(node)) if (k !== '_sd' && k !== '_sd_alg') out[k] = walk(v);
    if (node._sd !== undefined) {
      if (!Array.isArray(node._sd)) throw new RangeError('_sd is not an array');
      for (const digest of node._sd) {
        const parts = byDigest.get(digest);
        if (!parts) continue; // a decoy, or a member the holder kept hidden
        if (parts.length !== 3 || used.has(digest)) throw new RangeError('an object disclosure is malformed or used twice');
        const [, name, value] = parts;
        if (name === '_sd' || name === '...' || Object.prototype.hasOwnProperty.call(out, name)) throw new RangeError(`the disclosed member "${name}" is not allowed or already present`);
        used.add(digest);
        out[name] = walk(value);
      }
    }
    return out;
  };
  const claims = walk(payload);
  if (used.size !== byDigest.size) throw new RangeError('a disclosure is not referenced by the receipt');
  return claims;
}

/** A status list is at most 2^20 entries of 8 bits here (OBT's are 2^17 of 4): a larger inflated list is refused. */
const MAX_LIST_BYTES = 1 << 20;

/** zlib inflate (RFC 1950, as Token Status List's `lst`), stopped at MAX_LIST_BYTES so a small token cannot fill memory. */
export async function inflate(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_LIST_BYTES) { await reader.cancel(); throw new RangeError('the status list is too large'); }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/**
 * Whether the status list's signer is the receipt's issuer (OBT-RCP-9.3-03): the same key, or a renewed seal of the same
 * issuer under the OBT issuer list (the same organizationIdentifier and the same subjectAltName URIs). The OBT standby
 * key (9.6) is not accepted yet: a list it signs fails closed, which 9.6-03 allows.
 */
function sameIssuer(listChain, receiptChain) {
  const a = listChain.leaf;
  const b = receiptChain.leaf;
  if (sameBytes(a.spki, b.spki)) return true;
  if (!listChain.anchored || !receiptChain.anchored) return false;
  const id = nameValue(a.subject, 'organizationIdentifier');
  const uris = (c) => [...c.sanUris].sort().join(' ');
  return id !== null && id === nameValue(b.subject, 'organizationIdentifier') && uris(a) === uris(b);
}

/** The value at `idx` of a status list token, after its own checks (Part 3 clause 9.3; Token Status List draft 20). */
async function readStatus(subtle, token, uri, idx, receiptChain, anchors, now) {
  const jws = decodeJws(String(token).trim());
  if (jws.header.typ !== 'statuslist+jwt' || jws.header.alg !== 'ES256' || !Array.isArray(jws.header.x5c) || jws.header.x5c.length === 0) {
    return { ok: false, detail: 'the status list token\'s header is not statuslist+jwt, ES256, x5c' };
  }
  const chain = await checkChain(subtle, jws.header.x5c, anchors, now);
  if (!chain.ok) return { ok: false, detail: `the status list: ${chain.detail}` };
  if (!sameIssuer(chain, receiptChain)) return { ok: false, detail: 'the status list is signed by another key than the receipt\'s issuer' };
  if (!(await verifyEs256(subtle, chain.leaf, jws))) return { ok: false, detail: 'the status list token\'s signature does not verify' };
  const p = jws.payload;
  if (p.sub !== uri) return { ok: false, detail: 'the status list token is for another list (sub)' };
  if (typeof p.iat !== 'number' || typeof p.exp !== 'number') return { ok: false, detail: 'the status list token has no iat or no exp' };
  if (p.exp * 1000 < now.getTime()) return { ok: false, detail: 'the status list token has expired' };
  const list = p.status_list;
  if (!isObject(list) || list.bits !== 4 || typeof list.lst !== 'string') return { ok: false, detail: 'the status list is not 4 bits per entry' };
  const raw = await inflate(b64urlToBytes(list.lst));
  const bit = idx * 4;
  if (!Number.isInteger(idx) || idx < 0 || bit + 4 > raw.length * 8) return { ok: false, detail: 'the receipt\'s index is outside the list' };
  const value = (raw[bit >> 3] >> (bit & 7)) & 0x0f;
  return { ok: true, value, iat: p.iat, detail: `read at ${new Date(p.iat * 1000).toISOString()}` };
}

/** GOBL's short rule for a body's digest (gobl-binding.md section 2): JSON with sorted keys, no spaces, UTF-8. */
export function goblShortCanonical(v) {
  if (Array.isArray(v)) return `[${v.map(goblShortCanonical).join(',')}]`;
  if (isObject(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${goblShortCanonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

/**
 * Step 9: is the file in hand the document the receipt names? The file's SHA-256 against `file_sha256` (the PDF); an
 * e-invoice against `einvoices` (OBT-RCP-5.3-18, 5.3-19: the SHA-256 of its business document in Exclusive XML
 * Canonicalization, then its syntax, BT-24 and BT-23 against the entry that hash finds); a GOBL envelope against `gobl`
 * (gobl-binding.md section 6: the header's uuid and dig, and the body's digest by the short rule). The short rule is
 * right only for a body without null, unknown members, fractional numbers or control characters, so a body it does not
 * confirm is "not confirmed" (null), never a pass and never a failure; a header that names another document is a failure.
 */
export async function bindingOf(document, bytes, subtle = globalThis.crypto.subtle) {
  const d = isObject(document) ? document : {};
  const fileHex = hex(await sha256(subtle, bytes));
  if (d.file_sha256 === fileHex) return { ok: true, code: 'ok', detail: 'the file in hand is the document the receipt names (file_sha256)' };
  if (Array.isArray(d.einvoices) && d.einvoices.length > 0) {
    const e = readEinvoice(bytes);
    if (e.ok) {
      const canonicalHex = hex(await sha256(subtle, e.canonical));
      const entry = d.einvoices.find((x) => isObject(x) && x.sha256 === canonicalHex);
      if (!entry) return { ok: false, code: 'other_document', detail: 'this receipt is for another e-invoice' };
      const wrong = [];
      if (entry.syntax !== e.syntax) wrong.push(`it is ${e.syntax}, the receipt says ${entry.syntax}`);
      if (entry.specification !== e.specification) wrong.push(`its BT-24 is ${e.specification ?? 'absent'}, the receipt says ${entry.specification}`);
      if ((entry.process ?? null) !== e.process) wrong.push(`its BT-23 is ${e.process ?? 'absent'}, the receipt says ${entry.process ?? 'none'}`);
      if (wrong.length) return { ok: false, code: 'einvoice_mismatch', detail: wrong.join('; ') };
      return { ok: true, code: 'ok', detail: `the e-invoice in hand is one the receipt names (einvoices, ${e.syntax})` };
    }
    if (/^\uFEFF?[ \t\r\n]*</.test(dec.decode(bytes.subarray(0, 64)))) {
      return { ok: false, code: 'xml_unreadable', detail: e.why };
    }
  }
  let env = null;
  if (isObject(d.gobl)) {
    try { env = JSON.parse(dec.decode(bytes)); } catch { env = null; }
  }
  if (!isObject(env) || !isObject(env.head) || !isObject(env.doc)) {
    return { ok: false, code: 'other_document', detail: 'this receipt is for another document' };
  }
  const head = env.head;
  const g = d.gobl;
  if (Array.isArray(head.ignore) && head.ignore.some((c) => typeof c === 'string' && (c.startsWith('GOBL-ENVELOPE-') || c.startsWith('GOBL-HEAD-')))) {
    return { ok: false, code: 'gobl_rules_off', detail: 'the envelope switches off GOBL\'s own envelope or header rules' };
  }
  if (head.uuid !== g.uuid || !isObject(head.dig) || !isObject(g.dig) || head.dig.alg !== g.dig.alg || head.dig.val !== g.dig.val) {
    return { ok: false, code: 'other_document', detail: 'this receipt is for another GOBL document (uuid, dig)' };
  }
  if (head.dig.alg !== 'sha256' || hex(await sha256(subtle, enc.encode(goblShortCanonical(env.doc)))) !== head.dig.val) {
    return { ok: null, code: 'gobl_unconfirmed', detail: 'the envelope names this receipt, but its body\'s digest is not confirmed here: check it with a GOBL tool' };
  }
  return { ok: true, code: 'ok', detail: 'the GOBL body in hand is the one the receipt names (uuid, dig)' };
}

/**
 * Checks one receipt. Options: trustAnchors (DER certificates of the OBT issuer list), trustAnchorIssuers (for each
 * anchor, the organizationIdentifiers of the issuers the list names under it; OBT-RCP-10-06: a chain to a listed authority
 * whose seal names any other identifier is an unknown issuer; null or absent for an anchor: no pin), now (a Date), checkClaims
 * (claims => { failures: string[] }: the rules of Annex A.1 and clause 5), typeMetadata (the bytes of the type metadata
 * file), fetchStatusList (uri => Promise<string>), document (the bytes of the file in hand), timeStamp (the bytes served
 * at `<address>/timestamp`), timeStampAnchors (DER certificates of the trusted time-stamp authorities), revocationLists
 * (DER CRLs a holder passes along) and fetchCrl (uri => Promise<Uint8Array>: a certificate's CRL distribution point;
 * OBT-RCP-10-07), subtle (WebCrypto).
 */
export async function checkReceipt(compact, options = {}) {
  const subtle = options.subtle ?? globalThis.crypto.subtle;
  const now = options.now ?? new Date();
  const anchors = options.trustAnchors ?? [];
  const steps = [];
  const step = (id, ok, code, detail) => { steps.push({ id, ok, code, detail }); return ok; };
  const result = (verdict, extra = {}) => ({
    verdict, complete: steps.length === STEP_IDS.length && steps.every((s) => s.ok !== null), issuer: null, claims: null, status: null,
    statusListIat: null, timeStamp: null, steps, ...extra,
  });

  // 1. Parse the compact form; refuse a key binding JWT.
  let jws;
  let disclosures;
  let issuerJwt;
  try {
    const parts = String(compact).trim().split('~');
    if (parts.length < 2) throw new RangeError('an SD-JWT ends with "~"');
    if (parts[parts.length - 1] !== '') { step('parse', false, 'key_binding', 'the receipt carries a key binding JWT; a receipt has none'); return result('not_valid'); }
    disclosures = parts.slice(1, -1);
    issuerJwt = parts[0];
    jws = decodeJws(issuerJwt);
    step('parse', true, 'ok', `${disclosures.length} disclosure(s)`);
  } catch (err) {
    step('parse', false, 'malformed', `not a receipt: ${err.message}`);
    return result('not_valid');
  }

  // 2. The header and the chain from x5c to a trust anchor.
  const h = jws.header;
  if (h.typ !== 'dc+sd-jwt' || h.alg !== 'ES256' || !Array.isArray(h.x5c) || h.x5c.length === 0 || !h.x5c.every((c) => typeof c === 'string')) {
    step('header', false, 'bad_header', 'the header is not typ dc+sd-jwt, alg ES256, with x5c');
    return result('not_valid');
  }
  if (typeof h.iat !== 'number' || h.iat !== jws.payload.iat) {
    step('header', false, 'bad_header', 'the header\'s iat is missing or not the claims\' iat (OBT-RCP-6.1-04)');
    return result('not_valid');
  }
  // Step 4 is read first: a time stamp from a trusted authority sets the time the chain is checked at (OBT-RCP-10-04: "A
  // checker shall validate the chain at the time-stamp time"). Its step is reported in its place, after the signature.
  let stamp = null;
  if (options.timeStamp) stamp = await readTimeStamp(options.timeStamp, { issuerJwt, anchors: options.timeStampAnchors ?? [], now, subtle });
  const at = stamp?.ok === true ? stamp.genTime : now;
  let chain;
  try {
    chain = await checkChain(subtle, h.x5c, anchors, at);
  } catch (err) {
    step('header', false, 'bad_certificate', `a certificate cannot be read: ${err.message}`);
    return result('not_valid');
  }
  if (!chain.ok) { step('header', false, 'bad_chain', chain.detail); return result('not_valid'); }
  // OBT-RCP-10-06: an authority on the list vouches only for the issuers its entry names, not for every seal it signs.
  const pins = chain.anchored ? options.trustAnchorIssuers?.[chain.anchorIndex] : undefined;
  if (chain.anchored && Array.isArray(pins)) {
    const sealId = nameValue(chain.leaf.subject, 'organizationIdentifier');
    if (sealId === null || !pins.includes(sealId)) {
      chain = { ...chain, anchored: false, anchorIndex: -1, detail: `the chain reaches an authority on the OBT issuer list, but the list does not name this issuer under it (${sealId ?? 'no organizationIdentifier'})` };
    }
  }
  step('header', chain.anchored, chain.anchored ? 'ok' : 'unknown_issuer', chain.detail);
  const issuer = {
    name: nameValue(chain.leaf.subject, 'O'), id: nameValue(chain.leaf.subject, 'organizationIdentifier'), anchored: chain.anchored,
    anchorIndex: chain.anchorIndex,
  };

  // 3. The signature, and `iss` bound by the certificate.
  let sigOk = false;
  try { sigOk = await verifyEs256(subtle, chain.leaf, jws); } catch { sigOk = false; }
  if (!sigOk) { step('signature', false, 'bad_signature', 'the signature does not match: the receipt was changed after it was signed'); return result('not_valid', { issuer }); }
  if (jws.payload.iss !== undefined && !chain.leaf.sanUris.includes(jws.payload.iss)) {
    step('signature', false, 'iss_not_bound', 'the certificate does not name the receipt\'s iss');
    return result('not_valid', { issuer });
  }
  if (jws.payload.iss_reg_id !== undefined && issuer.id !== null && jws.payload.iss_reg_id !== issuer.id) {
    step('signature', false, 'iss_not_bound', 'the receipt\'s iss_reg_id is not the certificate\'s organizationIdentifier');
    return result('not_valid', { issuer });
  }
  step('signature', true, 'ok', 'signed by the certificate\'s key');

  // 4. The time stamp (OBT-RCP-7-04), read before step 2.
  let timeStamp = null;
  if (!stamp) step('timestamp', null, 'not_run', 'no time stamp given: the chain is checked at the current time');
  else if (stamp.ok === false) { step('timestamp', false, stamp.code, stamp.detail); return result('not_valid', { issuer }); }
  else if (stamp.ok === null) step('timestamp', null, stamp.code, stamp.detail);
  else {
    timeStamp = { at: stamp.genTime.toISOString(), tsa: stamp.tsa };
    step('timestamp', true, 'ok', `stamped ${timeStamp.at} by "${stamp.tsa}": the chain is checked at that time`);
  }

  // 4, the chain at that time: revoked or not (OBT-RCP-10-07), each certificate below the anchor by its issuer's CRL.
  if (!chain.anchored) step('revocation', null, 'not_run', 'the issuer is not on the OBT issuer list: no revocation to check');
  else {
    const issuers = chain.certs.map((c, k) => chain.certs[k + 1] ?? chain.anchor);
    const rev = await revocationOf(subtle, chain.certs, issuers, at, now, options.revocationLists, options.fetchCrl);
    step('revocation', rev.ok, rev.code, rev.detail);
    if (rev.ok === false) return result('not_valid', { issuer, timeStamp });
  }

  // 5. The disclosures, then the claims against Annex A.1 and clause 5.
  let claims;
  try {
    claims = await discloseClaims(subtle, jws.payload, disclosures);
    step('disclosures', true, 'ok', `${disclosures.length} disclosure(s) match their digests`);
  } catch (err) {
    step('disclosures', false, 'bad_disclosure', err.message);
    return result('not_valid', { issuer, timeStamp });
  }
  if (options.checkClaims) {
    let failures;
    try { ({ failures } = options.checkClaims(claims)); } catch (err) { failures = [`the claims cannot be checked: ${err.message}`]; }
    if (failures.length) { step('claims', false, 'bad_claims', failures.slice(0, 5).join('; ')); return result('not_valid', { issuer, claims, timeStamp }); }
    step('claims', true, 'ok', 'the claims follow Annex A.1, clause 5 and the country annex');
  } else step('claims', null, 'not_run', 'no claims rules given');

  // 6. vct and vct#integrity against the type metadata.
  if (options.typeMetadata) {
    const sri = `sha256-${bytesToB64(await sha256(subtle, options.typeMetadata))}`;
    let vct = null;
    try { vct = JSON.parse(dec.decode(options.typeMetadata)).vct; } catch { vct = null; }
    // W3C SRI: a list of hashes, separated by spaces; the receipt's sha256 one must match.
    const integrity = typeof claims['vct#integrity'] === 'string' ? claims['vct#integrity'].split(/\s+/) : [];
    if (!integrity.includes(sri) || claims.vct !== vct) { step('type', false, 'bad_type', 'the receipt type does not match its type metadata'); return result('not_valid', { issuer, claims, timeStamp }); }
    step('type', true, 'ok', `type ${claims.vct}`);
  } else step('type', null, 'not_run', 'no type metadata given');

  // 7. nbf and exp.
  const t = now.getTime() / 1000;
  if (typeof claims.nbf !== 'number' || typeof claims.exp !== 'number' || t < claims.nbf || t > claims.exp) {
    step('time', false, 'out_of_time', 'the receipt is not in force now (nbf, exp)');
    return result('not_valid', { issuer, claims, timeStamp });
  }
  step('time', true, 'ok', `in force until ${new Date(claims.exp * 1000).toISOString().slice(0, 10)}`);

  // 8. The status list.
  let status = null;
  let statusListIat = null;
  const ref = isObject(claims.status) && isObject(claims.status.status_list) ? claims.status.status_list : null;
  if (!ref || typeof ref.uri !== 'string' || typeof ref.idx !== 'number') {
    step('status', false, 'no_status', 'the receipt names no status list');
    return result('not_valid', { issuer, claims, timeStamp });
  }
  if (options.fetchStatusList) {
    let token = null;
    try { token = await options.fetchStatusList(ref.uri); } catch (err) {
      step('status', null, 'unreachable', `the status list could not be fetched: ${err.message}`);
    }
    if (token !== null) {
      let read;
      try { read = await readStatus(subtle, token, ref.uri, ref.idx, chain, anchors, now); } catch (err) {
        read = { ok: false, detail: `the status list cannot be read: ${err.message}` };
      }
      if (!read.ok) { step('status', false, 'bad_status_list', read.detail); return result('not_valid', { issuer, claims, timeStamp }); }
      // Part 3 clause 9.2: a reserved value is "do not rely".
      status = STATUS_WORDS[read.value] ?? 'unknown';
      statusListIat = read.iat;
      step('status', status === 'valid', status === 'valid' ? 'ok' : `status_${status}`, `${status}, ${read.detail}`);
    }
  } else step('status', null, 'not_run', 'the status list was not fetched');

  // 9. The binding to the document in hand.
  if (options.document) {
    const b = await bindingOf(claims.document, options.document, subtle);
    step('binding', b.ok, b.code, b.detail);
    if (b.ok === false) return result('not_valid', { issuer, claims, status, statusListIat, timeStamp });
  } else step('binding', null, 'not_run', 'no document given');

  if (status && status !== 'valid') return result('do_not_rely', { issuer, claims, status, statusListIat, timeStamp });
  return result(chain.anchored ? 'valid' : 'unknown_issuer', { issuer, claims, status, statusListIat, timeStamp });
}
