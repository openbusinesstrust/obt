// THE OBT RECEIPT CHECKER (Part 3 clause 8.2): the steps a checker takes before it relies on a receipt, in order.
// Dependency-free: it runs in a browser (the landing page) and in Node, with WebCrypto. It never contacts the issuer
// (8-01): the only network is the status list and the authority's CRL, through functions the caller passes. A chain that does not reach a
// trust anchor the caller passes is "signed by an unknown issuer", never valid (8-02). Every value of a receipt is data
// (8-04): nothing in it is run, and the words a page shows are built here, never taken from the receipt.
//
// checkReceipt(compact, options) -> { verdict, complete, issuer, claims, status, steps }
//   verdict: 'valid' | 'unknown_issuer' | 'do_not_rely' (a status other than valid) | 'not_valid'
//   complete: true only when all eleven steps ran; false when one could not run (no time stamp given, or one from an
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

/** CRL entry reasons (RFC 5280 5.3.1): a hold can be released; removeFromCRL takes an entry back. */
const REASON_KEY_COMPROMISE = 1;
const REASON_CA_COMPROMISE = 2;
const REASON_HOLD = 6;
const REASON_REMOVE_FROM_CRL = 8;
/** At most this many CRLs given by the holder are read for one check: a longer list is not walked. */
const MAX_CRLS = 8;
/** At most this many CRLs fetched from the certificates' own distribution points (two per certificate, kept apart from
 * the given ones, so given CRLs can never crowd out the authority's own). */
const MAX_FETCHED_CRLS = 8;

/**
 * OBT-RCP-10-07, OBT-KEY-8-01: whether each certificate below the trust anchor was revoked by `at` (the time-stamp time,
 * else now). A CRL counts for a certificate when its issuer is the certificate's issuer (by name, RFC 5280 6.3.3 b),
 * the issuer may sign CRLs (cRLSign) and signed it, it has no critical extension this reader does not apply, its scope
 * (issuing distribution point) holds the certificate, and it was issued by now. Each such CRL plays one of two roles:
 *   - ANY of them may show a revocation: a certificate it lists from a moment at or before `at` was revoked then (the
 *     invalidity date when earlier, for a key compromise only, RFC 5280 5.3.2), even when a newer CRL no longer lists it;
 *   - only some may show its ABSENCE (that the certificate was not revoked at `at`), and only one that speaks for the
 *     certificate (issued before it expired, or keeping expired certificates' entries since no later than its expiry:
 *     expiredCertsOnCRL; RFC 5280 3.3 lets an authority drop an entry once the certificate expired):
 *       - a CRL READ FROM the certificate's own distribution point, when it was issued at or after `at`, or is current
 *         now (its nextUpdate not passed) while the certificate is still valid now: the authority's own word of now, and
 *         a certificate not revoked now was not revoked before;
 *       - a CRL PASSED ALONG (given by the holder), only to a checker that cannot fetch it (one that fetches none, or a
 *         certificate that names no distribution point), and only when it was issued at or after `at`. A holder chooses which CRL it passes: one issued before `at` may predate the revocation, so it
 *         never shows the absence, however current it is. A checker that can fetch reads the authority's own CRL; when
 *         the distribution point cannot be reached, a CRL passed along shows a revocation but never its absence.
 * A hold (certificateHold) is read in time order, one hold at a time: a later CRL that speaks for the certificate and no
 * longer lists it takes the hold back, and a hold of another date replaces it; a hold that a later CRL lists under
 * another reason became a revocation and stands from its own time. A hold still open stands only when the newest CRL in
 * hand that lists it is current now or was issued after the certificate expired (RFC 5280 3.3: the first CRL after the
 * expiry still lists every entry); otherwise it may have been taken back since, and the check is not made (never
 * "revoked"). No CRL that can show an absence: not checked, never "not revoked".
 */
async function revocationOf(subtle, below, issuers, at, now, given, fetchCrl) {
  const crls = [];
  let fetched = 0;
  let givenRead = 0;
  const read = (bytes, source) => {
    if (source === 'given' ? givenRead >= MAX_CRLS : fetched >= MAX_FETCHED_CRLS) return;
    try {
      crls.push({ crl: parseCrl(bytes), fetched: source === 'fetched' });
      if (source === 'given') givenRead += 1; else fetched += 1;
    } catch { /* not a CRL: unused */ }
  };
  for (const b of given ?? []) read(b, 'given');
  // A CRL with an issuing distribution point counts only for the certificates of its scope (RFC 5280 6.3.3 b): its
  // URIs name one of the certificate's CRL distribution points, and its kind of certificate is the certificate's.
  const scopeHolds = (crl, cert) => {
    const idp = crl.idp;
    if (idp === null) return true;
    if (idp.unsupported || (idp.onlyUser && cert.isCa) || (idp.onlyCa && !cert.isCa)) return false;
    return idp.uris === null || idp.uris.some((u) => cert.crlUris.includes(u));
  };
  const countsFor = async (crl, cert, up) => sameBytes(crl.issuerRaw, cert.issuerRaw) && crl.unknownCritical.length === 0
    && scopeHolds(crl, cert) && maySignCrls(up) && crl.thisUpdate <= now && (await issuedBy(crl, up, subtle));
  const currentNow = (crl) => crl.nextUpdate !== null && crl.thisUpdate <= now && now <= crl.nextUpdate;
  const named = (c) => nameValue(c.subject, 'CN') ?? nameValue(c.subject, 'O') ?? 'unnamed';
  const lists = [];
  const stale = [];
  // Neither a revoked certificate nor one whose revocation cannot be settled ends the walk: a revocation of any
  // certificate of the chain at or before the time checked makes it not valid (OBT-RCP-10-07), so every one is read.
  // The answer names the earliest revocation of the chain, since a caller with no time stamp compares it with the
  // receipt's own `iat`: a seal revoked after `iat` must not hide an intermediate revoked before it. "Not checked" is
  // the answer only when no certificate is revoked.
  let unsettled = null;
  let earliest = null;
  for (let k = 0; k < below.length; k += 1) {
    const cert = below[k];
    const up = issuers[k];
    // The certificate's own distribution points. When a checker fetches and they do not answer, the CRLs passed along may
    // still show a revocation, never its absence.
    let reached = false;
    if (fetchCrl) {
      for (const uri of cert.crlUris.slice(0, 2)) {
        try { read(await fetchCrl(uri), 'fetched'); reached = true; } catch { /* unreachable */ }
      }
    }
    const found = [];
    for (const c of crls) if (await countsFor(c.crl, cert, up)) found.push(c);
    if (found.length === 0) {
      unsettled ??= { ok: null, code: 'not_checked', detail: `no CRL of "${named(up)}" could be read: whether "${named(cert)}" was revoked is not known` }; continue;
    }
    const validNow = cert.notBefore <= now && now <= cert.notAfter;
    // A CRL's silence speaks for the certificate only when it was issued before the certificate expired, or keeps the
    // entries of certificates that expired at or after a time no later than this one's expiry (expiredCertsOnCRL).
    const speaks = (crl) => crl.thisUpdate < cert.notAfter || (crl.expiredCertsSince !== null && crl.expiredCertsSince <= cert.notAfter);
    // Whether this checker can fetch this certificate's CRL: it fetches, and the certificate names where.
    const canFetch = Boolean(fetchCrl) && cert.crlUris.length > 0;
    const showsAbsence = (c) => speaks(c.crl) && (c.fetched
      ? c.crl.thisUpdate >= at || (currentNow(c.crl) && validNow)
      : !canFetch && c.crl.thisUpdate >= at);
    // RFC 5280 5.3.2: the invalidity date says when a KEY was compromised (10-07); for any other reason the CRL's time.
    const sinceOf = (entry) => ((entry.reason === REASON_KEY_COMPROMISE || entry.reason === REASON_CA_COMPROMISE)
      && entry.invalidSince && entry.invalidSince < entry.revokedAt ? entry.invalidSince : entry.revokedAt);
    let revokedBy = null;
    const consider = (entry, crl) => {
      const since = sinceOf(entry);
      if (since <= at && (revokedBy === null || since < revokedBy.since)) revokedBy = { since, crl };
    };
    for (const { crl } of found) {
      const entry = crl.revoked.get(cert.serialHex);
      if (entry && entry.reason !== REASON_HOLD && entry.reason !== REASON_REMOVE_FROM_CRL) consider(entry, crl);
    }
    let hold = null;
    for (const { crl } of [...found].sort((x, y) => x.crl.thisUpdate - y.crl.thisUpdate)) {
      const entry = crl.revoked.get(cert.serialHex);
      if (entry?.reason === REASON_HOLD) {
        hold = hold && +hold.entry.revokedAt === +entry.revokedAt && !hold.converted ? { ...hold, lastListed: crl } : { entry, lastListed: crl, converted: false };
      } else if (entry && entry.reason !== REASON_REMOVE_FROM_CRL) {
        if (hold) hold = { ...hold, converted: true };
      } else if (!entry && speaks(crl)) {
        hold = null;
      }
    }
    let unsettledHold = null;
    if (hold && hold.entry.revokedAt <= at) {
      if (hold.converted || currentNow(hold.lastListed) || hold.lastListed.thisUpdate >= cert.notAfter) consider(hold.entry, hold.lastListed);
      else unsettledHold = hold;
    }
    if (revokedBy) {
      if (earliest === null || revokedBy.since < earliest.since) {
        earliest = { ok: false, code: 'seal_revoked', since: revokedBy.since, detail: `"${named(cert)}" was revoked from ${revokedBy.since.toISOString()} (the CRL of "${named(up)}" of ${revokedBy.crl.thisUpdate.toISOString()}), at or before ${at.toISOString()}` };
      }
      continue;
    }
    if (unsettledHold) {
      unsettled ??= { ok: null, code: 'not_checked', detail: `"${named(cert)}" was on hold from ${unsettledHold.entry.revokedAt.toISOString()} (the CRL of "${named(up)}" of ${unsettledHold.lastListed.thisUpdate.toISOString()}), and no CRL in hand that is current now, or issued after it expired, says whether the hold was taken back` }; continue;
    }
    const absence = found.filter(showsAbsence).map((c) => c.crl);
    if (absence.length === 0) {
      if (!found.some((c) => speaks(c.crl))) {
        unsettled ??= { ok: null, code: 'not_checked', detail: `every CRL of "${named(up)}" in hand was issued after "${named(cert)}" expired (${cert.notAfter.toISOString()}), when an authority may drop its entry: whether it was revoked is not known` }; continue;
      }
      if (canFetch && !reached) {
        unsettled ??= { ok: null, code: 'not_checked', detail: `the distribution point of "${named(up)}" could not be read, and a CRL passed along never shows that "${named(cert)}" was not revoked` }; continue;
      }
      unsettled ??= { ok: null, code: 'not_checked', detail: `no CRL of "${named(up)}" in hand shows that "${named(cert)}" was not revoked at ${at.toISOString()}: one passed along must be issued at or after that time, and one read from its distribution point issued then or current now while the certificate is still valid` }; continue;
    }
    const spoke = absence.reduce((a, b) => (b.thisUpdate > a.thisUpdate ? b : a));
    lists.push(`${named(up)} ${spoke.thisUpdate.toISOString()}`);
    // A CRL past its next update shows nothing published since (10-07): the answer says so.
    if (spoke.nextUpdate !== null && spoke.nextUpdate < now) stale.push(named(up));
  }
  if (earliest) return earliest;
  if (unsettled) return unsettled;
  const limit = stale.length ? `; the newest CRL of ${stale.join(', ')} is past its next update, so a revocation published since is not seen` : '';
  return { ok: true, code: 'ok', detail: `not revoked at ${at.toISOString()} (CRL: ${lists.join('; ')})${limit}` };
}

/**
 * Vets one signer now, on its own (the OBT host's upload check, host.mjs; Part 3 OBT-RCP-9.5-02): its chain from x5c
 * to the OBT issuer list at `now`, with the pins (10-06), and its revocation at `now` (10-07). Options: trustAnchors,
 * trustAnchorIssuers, revocationLists, fetchCrl, now, subtle. Answers { ok: true, detail } or { ok: false, code:
 * 'bad_chain' | 'not_listed' | 'revoked' | 'not_checked', detail }.
 */
export async function checkSignerNow(x5c, options = {}) {
  options = crlFetchOnce(options);
  const subtle = options.subtle ?? globalThis.crypto.subtle;
  const now = nowOf(options);
  if (!Array.isArray(x5c) || x5c.length === 0 || !x5c.every((c) => typeof c === 'string')) return { ok: false, code: 'bad_chain', detail: 'no x5c' };
  const a = await anchoredChainOf(subtle, x5c, options.trustAnchors ?? [], options.trustAnchorIssuers, now);
  if (!a.ok) return { ok: false, code: 'bad_chain', detail: a.detail };
  if (!a.chain.anchored) return { ok: false, code: 'not_listed', detail: a.chain.detail };
  const issuers = a.chain.certs.map((c, k) => a.chain.certs[k + 1] ?? a.chain.anchor);
  const rev = await revocationOf(subtle, a.chain.certs, issuers, now, now, options.revocationLists, options.fetchCrl);
  if (rev.ok === false) return { ok: false, code: 'revoked', detail: rev.detail };
  if (rev.ok !== true) return { ok: false, code: 'not_checked', detail: rev.detail };
  return { ok: true, detail: `${a.chain.detail}; ${rev.detail}` };
}

/** One fetch per CRL address in one check: the credential's chain and its status list's chain often share one. */
function crlFetchOnce(options) {
  if (typeof options.fetchCrl !== 'function') return options;
  const seen = new Map();
  const fetchCrl = (uri) => {
    if (!seen.has(uri)) seen.set(uri, Promise.resolve().then(() => options.fetchCrl(uri)));
    return seen.get(uri);
  };
  return { ...options, fetchCrl };
}

/**
 * The chain from x5c to an anchor (RFC 5280 6.1, the parts a receipt needs): each certificate signed by the next, the
 * last by an anchor; every certificate above the seal a CA allowed to sign certificates, within its path length; the
 * seal no CA, with digitalSignature or nonRepudiation; no unknown critical extension; no self-signed certificate in x5c
 * (the root is never in x5c, OBT-RCP-6.1-02; HAIP forbids a self-signed one, 10-05); each valid at `at`. Of the anchors
 * that sign the chain, the first that `admits(index, leaf)` (its entry pins this issuer, or pins none): one authority may
 * be listed in several entries, each pinning its own issuers (10-06). Answers { ok, anchored, anchorIndex, leaf, detail };
 * `pinnedOut` when an anchor signs the chain but no entry of it names this issuer.
 */
async function checkChain(subtle, x5c, anchors, at, admits = () => true) {
  const fail = (leaf, detail) => ({ ok: false, anchored: false, anchorIndex: -1, leaf, detail });
  if (x5c.length > MAX_CHAIN) return fail(null, `x5c holds ${x5c.length} certificates (at most ${MAX_CHAIN})`);
  const certs = x5c.map((c) => parseCertificate(b64ToBytes(c)));
  const leaf = certs[0];
  if (leaf.isCa) return fail(leaf, 'the signing certificate is a CA certificate');
  if (leaf.keyUsage !== null && !leaf.keyUsage.has(0) && !leaf.keyUsage.has(1)) return fail(leaf, 'the signing certificate may not sign (key usage)');
  for (const c of certs) {
    if (sameBytes(c.issuerRaw, c.subjectRaw)) return fail(leaf, 'x5c holds a self-signed certificate (a root is never in x5c)');
    if (c.unknownCritical.length) return fail(leaf, `a certificate has a critical extension this checker does not apply (${c.unknownCritical.join(', ')})`);
    if (at < c.notBefore) return fail(leaf, `a certificate is not valid at ${at.toISOString()}`);
    // Expired by `at`: marked, so a receipt with no trusted time can say "not checked" rather than "not valid" (10-04).
    if (at > c.notAfter) return { ...fail(leaf, `a certificate expired before ${at.toISOString()}`), expired: true };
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
  let pinnedOut = false;
  for (let a = 0; a < anchors.length; a += 1) {
    const anchor = parseCertificate(anchors[a]);
    if (!sameBytes(last.issuerRaw, anchor.subjectRaw) || !maySignCertificates(anchor)) continue;
    if (anchor.pathLen !== null && below > anchor.pathLen) continue;
    if (at < anchor.notBefore || at > anchor.notAfter) continue;
    if (await issuedBy(last, anchor, subtle)) {
      if (!admits(a, leaf)) { pinnedOut = true; continue; }
      return { ok: true, anchored: true, anchorIndex: a, leaf, certs, anchor, detail: `chain to the anchor "${nameValue(anchor.subject, 'CN') ?? nameValue(anchor.subject, 'O') ?? 'unnamed'}"` };
    }
  }
  return { ok: true, anchored: false, anchorIndex: -1, leaf, pinnedOut, detail: 'the chain reaches no trust anchor on the OBT issuer list' };
}

/**
 * RFC 9901 disclosure processing: each disclosure's digest (SHA-256 of its base64url text) must sit in an `_sd` array
 * (an object member) or an `{"...": digest}` array element, once; every disclosure must be used. Answers the claims.
 */
/**
 * The claims after disclosure processing (RFC 9901 clause 7.1). Every digest of an `_sd` array or an array element is a
 * string and appears once in the payload and its disclosures, disclosed or not (7.1: a digest met twice is refused);
 * `_sd_alg` is only at the top. A member is made an own property, so a member named `__proto__` is data, never the
 * object's prototype. Hooks, when given: `onPlaced(path, name)` hears where each disclosure lands (the member names from
 * the root to the object or array that held its digest, and the member's name, null for an array element); `onSd(path,
 * kind)` hears every `_sd` array (`'object'`) and every array element digest (`'array'`), disclosed or not. A key checks
 * both against the paths it may hide (OBT-KEY-6.2-01).
 */
async function discloseClaims(subtle, payload, disclosures, hooks = {}) {
  const { onPlaced = null, onSd = null, noun = 'receipt' } = hooks;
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
  const seen = new Set();
  const once = (digest) => {
    if (typeof digest !== 'string') throw new RangeError('a digest in _sd or an array element is not a string');
    if (seen.has(digest)) throw new RangeError('a digest appears twice (RFC 9901 clause 7.1)');
    seen.add(digest);
  };
  const put = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });
  const walk = (node, path) => {
    if (Array.isArray(node)) {
      const out = [];
      for (const item of node) {
        if (isObject(item) && Object.keys(item).length === 1 && Object.hasOwn(item, '...')) {
          once(item['...']);
          onSd?.(path, 'array');
          const parts = byDigest.get(item['...']);
          if (!parts) continue; // a decoy, or an element the holder kept hidden
          if (parts.length !== 2 || used.has(item['...'])) throw new RangeError('an array disclosure is malformed or used twice');
          used.add(item['...']);
          onPlaced?.(path, null);
          out.push(walk(parts[1], [...path, out.length]));
        } else out.push(walk(item, [...path, out.length]));
      }
      return out;
    }
    if (!isObject(node)) return node;
    if (path.length > 0 && Object.hasOwn(node, '_sd_alg')) throw new RangeError('_sd_alg is not at the top of the payload');
    const out = {};
    for (const [k, v] of Object.entries(node)) if (k !== '_sd' && k !== '_sd_alg') put(out, k, walk(v, [...path, k]));
    if (Object.hasOwn(node, '_sd')) {
      if (!Array.isArray(node._sd)) throw new RangeError('_sd is not an array');
      onSd?.(path, 'object');
      for (const digest of node._sd) {
        once(digest);
        const parts = byDigest.get(digest);
        if (!parts) continue; // a decoy, or a member the holder kept hidden
        if (parts.length !== 3 || used.has(digest)) throw new RangeError('an object disclosure is malformed or used twice');
        const [, name, value] = parts;
        if (name === '_sd' || name === '...' || Object.prototype.hasOwnProperty.call(out, name)) throw new RangeError(`the disclosed member "${name}" is not allowed or already present`);
        used.add(digest);
        onPlaced?.(path, name);
        put(out, name, walk(value, [...path, name]));
      }
    }
    return out;
  };
  const claims = walk(payload, []);
  if (used.size !== byDigest.size) throw new RangeError(`a disclosure is not referenced by the ${noun}`);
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
 * Whether the status list's signer is the credential's issuer (OBT-RCP-9.3-03). A listed issuer is its identity, whatever
 * the key (a renewed seal): the list's certificate names the same organizationIdentifier, and, when it binds origins
 * (subjectAltName URIs), the credential's own `iss` among them; one that binds none rests on the identifier (10-03 is a
 * "should"). The same key alone is never enough: a stolen key certified under another listed identity would otherwise
 * vouch for the victim's receipts. An unknown issuer has no identity to compare: the same key. The OBT standby key
 * (9.6) is not accepted yet: a list it signs fails closed, which 9.6-03 allows. Answers null, or why not.
 */
function otherIssuerOf(listChain, receiptChain, iss, noun) {
  const a = listChain.leaf;
  const b = receiptChain.leaf;
  // A seal that names no identifier (an anchor given with no pins, 10-06): no identity to compare, so the same key.
  if (receiptChain.anchored && nameValue(b.subject, 'organizationIdentifier') !== null) {
    const id = nameValue(a.subject, 'organizationIdentifier');
    if (id === null || id !== nameValue(b.subject, 'organizationIdentifier')) {
      return `the status list's certificate names another issuer (organizationIdentifier ${id ?? 'none'}) than the ${noun}'s`;
    }
    if (typeof iss === 'string' && a.sanUris.length > 0 && !a.sanUris.includes(iss)) {
      return `the status list's certificate binds other origins than the ${noun}'s issuer (${iss})`;
    }
    return null;
  }
  return sameBytes(a.spki, b.spki) ? null : `the status list is signed by another key than the ${noun}'s issuer, which names no identity to compare`;
}

/**
 * Part 3 OBT-RCP-9.3-02: a status list token's `exp` at most this many seconds after its `iat`. The permit's reader
 * (permit.mjs) refuses a longer list; this reader does not yet, nor a list with no `ttl` (9.3-01), nor one whose `exp`
 * is not after its `iat`: a test of each needs a list the example seal signs, and the example fixtures are made with
 * that seal by the first issuer's software. Part 6 clause 6.2 names these rules as not applied.
 */
export const STATUS_LIST_MAX_LIFE_S = 7200;

/**
 * The value at `idx` of a status list token, after its own checks (Part 3 clause 9.3; Token Status List draft 20). The
 * list is relied on now, so its signer's revocation is read at now (OBT-CHK-5.3-03): a seal revoked since, or a renewed
 * seal that was revoked, never vouches for a list. Revoked: `signerRevoked`, and the list's answer is not used (the
 * status is not read: a receipt sealed before the revocation stays what its own steps make it). Not checked:
 * `signerUnchecked`.
 */
async function readStatus(subtle, token, uri, idx, receiptChain, anchors, now, bits, noun, iss, options = {}) {
  const jws = decodeJws(String(token).trim());
  if (jws.header.typ !== 'statuslist+jwt' || jws.header.alg !== 'ES256' || !Array.isArray(jws.header.x5c) || jws.header.x5c.length === 0) {
    return { ok: false, detail: 'the status list token\'s header is not statuslist+jwt, ES256, x5c' };
  }
  const p = jws.payload;
  if (p.sub !== uri) return { ok: false, detail: 'the status list token is for another list (sub)' };
  if (typeof p.iat !== 'number' || typeof p.exp !== 'number') return { ok: false, detail: 'the status list token has no iat or no exp' };
  // An expired list is the issuer's list out of date, not a broken one: its answer is not read (9.3-02, 9.6-02), so the
  // receipt or key is not relied on until a current list is (8.2, Part 6 5.3-03). It is judged before its certificate:
  // a stopped issuer's last list outlives its seal, and an expired seal must not turn "not read" into "not valid". A
  // replayed or forged old list gains no more than a blocked fetch. RFC 7519 4.1.4: on or after `exp` a token is not
  // accepted (the host's rule too).
  if (p.exp * 1000 <= now.getTime()) {
    return { ok: true, expired: true, detail: `the status list token expired at ${new Date(p.exp * 1000).toISOString()}: its answer is not read` };
  }
  // The list's chain is checked as the credential's is (9.3-03: x5c as a receipt has), with the same issuer pins
  // (10-06). A list of an issuer on the OBT issuer list whose own chain does not reach it is refused: whoever holds a
  // stolen seal key could otherwise make a certificate for it under any authority and sign a list no CRL governs.
  const listed = await anchoredChainOf(subtle, jws.header.x5c, anchors, options.trustAnchorIssuers, now);
  if (!listed.ok) return { ok: false, detail: `the status list: ${listed.detail}` };
  const chain = listed.chain;
  if (receiptChain.anchored && !chain.anchored) {
    return { ok: false, detail: `the status list's certificate does not reach the OBT issuer list under this ${noun}'s issuer (${chain.detail})` };
  }
  const other = otherIssuerOf(chain, receiptChain, iss, noun);
  if (other) return { ok: false, detail: other };
  if (!(await verifyEs256(subtle, chain.leaf, jws))) return { ok: false, detail: 'the status list token\'s signature does not verify' };
  // A list whose chain reaches no listed authority: no CRL can say whether its signer was revoked (9.3-04).
  let signerUnchecked = !chain.anchored;
  if (chain.anchored) {
    const issuers = chain.certs.map((c, k) => chain.certs[k + 1] ?? chain.anchor);
    const rev = await revocationOf(subtle, chain.certs, issuers, now, now, options.revocationLists, options.fetchCrl);
    if (rev.ok === false) return { ok: true, signerRevoked: true, detail: `the status list's seal: ${rev.detail}; its answer is not used` };
    signerUnchecked = rev.ok !== true;
  }
  const list = p.status_list;
  if (!isObject(list) || list.bits !== bits || typeof list.lst !== 'string') return { ok: false, detail: `the status list is not ${bits} bit${bits === 1 ? '' : 's'} per entry` };
  const raw = await inflate(b64urlToBytes(list.lst));
  const bit = idx * bits;
  if (!Number.isInteger(idx) || idx < 0 || bit + bits > raw.length * 8) return { ok: false, detail: `the ${noun}'s index is outside the list` };
  const value = (raw[bit >> 3] >> (bit & 7)) & ((1 << bits) - 1);
  const signer = signerUnchecked ? '; whether its seal was revoked is not known' : '';
  return { ok: true, value, iat: p.iat, signerUnchecked, detail: `read at ${new Date(p.iat * 1000).toISOString()}${signer}` };
}

/** GOBL's short rule for a body's digest (Part 3 clause 8.2 step 9 [i.3]): JSON with sorted keys, no spaces, UTF-8. */
export function goblShortCanonical(v) {
  if (Array.isArray(v)) return `[${v.map(goblShortCanonical).join(',')}]`;
  if (isObject(v)) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${goblShortCanonical(v[k])}`).join(',')}}`;
  return JSON.stringify(v);
}

/**
 * Step 9: is the file in hand the document the receipt names? The file's SHA-256 against `file_sha256` (the PDF); an
 * e-invoice against `einvoices` (OBT-RCP-5.3-18, 5.3-19: the SHA-256 of its business document in Exclusive XML
 * Canonicalization, then its syntax, BT-24 and BT-23 against the entry that hash finds); a GOBL envelope against `gobl`
 * (Part 3 clause 8.2 step 9: the header's uuid and dig, and the body's digest by the short rule). The short rule is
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
 * The time of a check: the caller's `now`, or the clock when it is left out. A Date that holds no time
 * (`new Date(undefined)`, `new Date('no date')`: a caller that reads a missing field makes one) is no time: every
 * comparison with it is false, so a revoked seal, an expired status list and a credential before its `nbf` would each
 * read as in force. An input the check needs and does not get is a TypeError, never a verdict. Shared with permit.mjs.
 */
export function nowOf(options) {
  const now = options.now ?? new Date();
  if (Object.prototype.toString.call(now) !== '[object Date]' || Number.isNaN(now.getTime())) throw new TypeError('now is a Date that holds a time; leave it out for the clock');
  return now;
}

/**
 * Part 3 OBT-RCP-6.1-02 to -04 (and Part 1 OBT-KEY-6.1-02, Part 2 OBT-PMT-6.1-02): the header's shape; null when it
 * holds. Shared with permit.mjs: a permit an issuer issued has the same header.
 */
export function headerProblemOf(jws) {
  const h = jws.header;
  if (h.typ !== 'dc+sd-jwt' || h.alg !== 'ES256' || !Array.isArray(h.x5c) || h.x5c.length === 0 || !h.x5c.every((c) => typeof c === 'string')) {
    return 'the header is not typ dc+sd-jwt, alg ES256, with x5c';
  }
  if (typeof h.iat !== 'number' || h.iat !== jws.payload.iat) return 'the header\'s iat is missing or not the claims\' iat (OBT-RCP-6.1-04)';
  // RFC 7515 4.1.11: a critical extension a checker does not apply makes the JWS invalid; OBT defines none.
  if (Object.hasOwn(h, 'crit')) return 'the header names critical extensions (crit), which this checker does not apply (RFC 7515 4.1.11)';
  return null;
}

/**
 * The chain from x5c to a trust anchor at `at`, with the list's pins (OBT-RCP-10-06: an authority on the list vouches only
 * for the issuers its entry names, not for every seal it signs), and the issuer it names.
 */
async function anchoredChainOf(subtle, x5c, anchors, anchorIssuers, at) {
  let chain;
  // An entry that pins issuers admits only a seal that names one of them (10-06); an entry with no pins admits any.
  const admits = (a, leaf) => {
    const pins = anchorIssuers?.[a];
    if (!Array.isArray(pins)) return true;
    const sealId = nameValue(leaf.subject, 'organizationIdentifier');
    return sealId !== null && pins.includes(sealId);
  };
  try {
    chain = await checkChain(subtle, x5c, anchors, at, admits);
  } catch (err) {
    return { ok: false, code: 'bad_certificate', detail: `a certificate cannot be read: ${err.message}` };
  }
  if (!chain.ok) return { ok: false, code: 'bad_chain', detail: chain.detail, expired: chain.expired === true };
  if (chain.pinnedOut) {
    const sealId = nameValue(chain.leaf.subject, 'organizationIdentifier');
    chain = { ...chain, detail: `the chain reaches an authority on the OBT issuer list, but the list does not name this issuer under it (${sealId ?? 'no organizationIdentifier'})` };
  }
  const issuer = {
    name: nameValue(chain.leaf.subject, 'O'), id: nameValue(chain.leaf.subject, 'organizationIdentifier'), anchored: chain.anchored,
    anchorIndex: chain.anchorIndex,
  };
  return { ok: true, chain, issuer };
}

/** Step 3: the signature, and `iss` and `iss_reg_id` bound by the certificate. */
async function signatureStepOf(subtle, jws, chain, issuer, noun) {
  let sigOk = false;
  try { sigOk = await verifyEs256(subtle, chain.leaf, jws); } catch { sigOk = false; }
  if (!sigOk) return { ok: false, code: 'bad_signature', detail: `the signature does not match: the ${noun} was changed after it was signed` };
  if (jws.payload.iss !== undefined && !chain.leaf.sanUris.includes(jws.payload.iss)) {
    return { ok: false, code: 'iss_not_bound', detail: `the certificate does not name the ${noun}'s iss` };
  }
  // "when present, is the certificate's organizationIdentifier": a seal that names none cannot bind one.
  if (jws.payload.iss_reg_id !== undefined && jws.payload.iss_reg_id !== issuer.id) {
    return { ok: false, code: 'iss_not_bound', detail: `the ${noun}'s iss_reg_id is not the certificate's organizationIdentifier` };
  }
  return { ok: true, code: 'ok', detail: 'signed by the certificate\'s key' };
}

/** Step 6: `vct` and `vct#integrity` against the type metadata (W3C SRI: a list of hashes; its sha256 one must match). */
async function typeStepOf(subtle, claims, typeMetadata, noun) {
  if (!typeMetadata) return { ok: null, code: 'not_run', detail: 'no type metadata given' };
  const sri = `sha256-${bytesToB64(await sha256(subtle, typeMetadata))}`;
  let vct = null;
  try { vct = JSON.parse(dec.decode(typeMetadata)).vct; } catch { vct = null; }
  const integrity = typeof claims['vct#integrity'] === 'string' ? claims['vct#integrity'].split(/\s+/) : [];
  if (!integrity.includes(sri) || claims.vct !== vct) return { ok: false, code: 'bad_type', detail: `the ${noun} type does not match its type metadata` };
  return { ok: true, code: 'ok', detail: `type ${claims.vct}` };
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
  options = crlFetchOnce(options);
  const subtle = options.subtle ?? globalThis.crypto.subtle;
  const now = nowOf(options);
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
  const shape = headerProblemOf(jws);
  if (shape) { step('header', false, 'bad_header', shape); return result('not_valid'); }
  // Step 4 is read first: a time stamp from a trusted authority sets the time the chain is checked at (OBT-RCP-10-04: "A
  // checker shall validate the chain at the time-stamp time"). Its step is reported in its place, after the signature.
  let stamp = null;
  if (options.timeStamp) stamp = await readTimeStamp(options.timeStamp, { issuerJwt, anchors: options.timeStampAnchors ?? [], now, subtle });
  const at = stamp?.ok === true ? stamp.genTime : now;
  let anchored = await anchoredChainOf(subtle, h.x5c, anchors, options.trustAnchorIssuers, at);
  // A seal that expired since, with no trusted time stamp: the chain cannot be placed at the time it sealed, which is no
  // failure of the receipt (OBT-RCP-10-04). When the chain holds at the time the receipt states, the check is not made.
  let noTrustedTime = false;
  if (!anchored.ok && anchored.expired && stamp?.ok !== true) {
    const stated = typeof jws.payload.iat === 'number' ? new Date(jws.payload.iat * 1000) : null;
    const probe = stated && Number.isFinite(stated.getTime()) && stated <= now
      ? await anchoredChainOf(subtle, h.x5c, anchors, options.trustAnchorIssuers, stated) : null;
    if (probe?.ok && probe.chain.anchored) { anchored = probe; noTrustedTime = true; }
  }
  if (!anchored.ok) { step('header', false, anchored.code, anchored.detail); return result('not_valid'); }
  const { chain, issuer } = anchored;
  if (noTrustedTime) {
    step('header', null, 'seal_expired', `the seal's certificate has expired; ${chain.detail} at the time the receipt states, which only a time stamp proves: give its time stamp`);
  } else step('header', chain.anchored, chain.anchored ? 'ok' : 'unknown_issuer', chain.detail);

  // 3. The signature, and `iss` bound by the certificate.
  const signed = await signatureStepOf(subtle, jws, chain, issuer, 'receipt');
  step('signature', signed.ok, signed.code, signed.detail);
  if (!signed.ok) return result('not_valid', { issuer });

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
  else if (noTrustedTime) step('revocation', null, 'not_run', 'the seal has expired and no time stamp says when it sealed: its revocation is checked at the time stamp\'s time');
  else {
    const issuers = chain.certs.map((c, k) => chain.certs[k + 1] ?? chain.anchor);
    const rev = await revocationOf(subtle, chain.certs, issuers, at, now, options.revocationLists, options.fetchCrl);
    // With no trusted time stamp, the receipt's own `iat` is the only word on when it sealed. A revocation from before
    // that time (a key compromise counts from its invalidity date) leaves it not valid; one from after it says nothing
    // against a receipt sealed before it, which only a time stamp proves: not checked, never not valid (10-04, 10-07).
    const stated = typeof jws.payload.iat === 'number' ? jws.payload.iat * 1000 : NaN;
    if (rev.ok === false && stamp?.ok !== true && rev.since && Number.isFinite(stated) && rev.since.getTime() > stated) {
      step('revocation', null, 'not_checked', `${rev.detail}; that is after the time the receipt states it was sealed (${new Date(stated).toISOString()}), and only a time stamp proves it sealed before: give its time stamp`);
    } else {
      step('revocation', rev.ok, rev.code, rev.detail);
      if (rev.ok === false) return result('not_valid', { issuer, timeStamp });
    }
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
  const typed = await typeStepOf(subtle, claims, options.typeMetadata, 'receipt');
  step('type', typed.ok, typed.code, typed.detail);
  if (typed.ok === false) return result('not_valid', { issuer, claims, timeStamp });

  // 7. nbf and exp.
  const t = now.getTime() / 1000;
  if (typeof claims.nbf !== 'number' || typeof claims.exp !== 'number' || t < claims.nbf || t >= claims.exp) {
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
    if (typeof token !== 'string') {
      if (!steps.some((x) => x.id === 'status')) step('status', null, 'unreachable', 'the status list fetcher gave no token');
    } else {
      let read;
      try { read = await readStatus(subtle, token, ref.uri, ref.idx, chain, anchors, now, 4, 'receipt', typeof claims.iss === 'string' ? claims.iss : undefined, options); } catch (err) {
        read = { ok: false, detail: `the status list cannot be read: ${err.message}` };
      }
      if (!read.ok) { step('status', false, 'bad_status_list', read.detail); return result('not_valid', { issuer, claims, timeStamp }); }
      if (read.signerRevoked) step('status', null, 'list_seal_revoked', read.detail);
      else if (read.expired) step('status', null, 'list_expired', read.detail);
      else {
      // Part 3 clause 9.2: a reserved value is "do not rely".
      status = STATUS_WORDS[read.value] ?? 'unknown';
      statusListIat = read.iat;
      // A "valid" from a list whose signer's revocation could not be checked is not a passed check (9.3-04, 10-07).
      if (status === 'valid' && read.signerUnchecked) {
        // Not a passed check (9.3-04): the result names no status.
        step('status', null, 'list_seal_not_checked', `${status}, ${read.detail}`);
        status = null;
      } else step('status', status === 'valid', status === 'valid' ? 'ok' : `status_${status}`, `${status}, ${read.detail}`);
      }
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

/** The steps of a Business Key's check (OBT Part 1 clause 8.2), in order. */
export const KEY_STEP_IDS = ['parse', 'header', 'signature', 'revocation', 'disclosures', 'claims', 'type', 'time', 'status', 'holder'];
/** OBT-KEY-6.2-01: the members a key may hide, each with its `checked` entry; no other member. */
const KEY_HIDDEN = { business: ['name', 'tax_id', 'vat_id', 'euid', 'lei'], facts: ['invoiced_net_at_least_eur', 'volume_period'] };
/** OBT-KEY-6.2-02: the digests of `business`, `facts` and `checked` in every key, hidden members and decoys together. */
const KEY_SD_COUNTS = { business: 7, facts: 4, checked: 9 };
/** OBT-KEY-8-04: a KB-JWT's `iat` within this many seconds of now. */
export const KEY_BINDING_MAX_AGE_S = 300;

/**
 * OBT-KEY-6.4-01: a key's name, the same for every presentation: `obt-key:sha256:` and the SHA-256 of its issuer JWT's
 * signing input (its header and payload, before the second "."). Not of the signature: an ECDSA signature has a second
 * valid form (s and n - s), so a digest over it would give one key two names.
 */
export async function keyDigestOf(compact, subtle = globalThis.crypto.subtle) {
  const issuerJwt = String(compact).trim().split('~')[0];
  const signingInput = issuerJwt.split('.').slice(0, 2).join('.');
  return `obt-key:sha256:${bytesToB64url(await sha256(subtle, enc.encode(signingInput)))}`;
}

/**
 * OBT-KEY-6.2-01 and -02 on the signed payload, where each disclosure landed, and where every digest sits (disclosed
 * or not: a holder may withhold a disclosure, its digest is still there); null when they hold.
 */
function keyDisclosureProblemOf(payload, placed, sdPlaces) {
  for (const { path, kind } of sdPlaces) {
    if (kind !== 'object' || path.length !== 1 || !Object.hasOwn(KEY_SD_COUNTS, path[0])) {
      return `a selectively disclosable ${kind === 'array' ? 'array element' : 'member'} at ${path.length ? path.join('.') : 'the top level'}, where a key has none (OBT-KEY-6.2-01)`;
    }
  }
  for (const [group, count] of Object.entries(KEY_SD_COUNTS)) {
    const sd = isObject(payload[group]) ? payload[group]._sd : undefined;
    if (!Array.isArray(sd) || sd.length !== count) return `${group} holds ${Array.isArray(sd) ? sd.length : 0} digests, not ${count} (OBT-KEY-6.2-02)`;
  }
  const mayHide = (path, name) => path.length === 1 && name !== null && (
    (Object.hasOwn(KEY_HIDDEN, path[0]) && KEY_HIDDEN[path[0]].includes(name))
    || (path[0] === 'checked' && Object.entries(KEY_HIDDEN).some(([g, ms]) => ms.some((m) => name === `${g}.${m}`))));
  for (const { path, name } of placed) {
    if (!mayHide(path, name)) return `a disclosure of ${[...path, name ?? '[]'].join('.')}, which a key never hides (OBT-KEY-6.2-01)`;
  }
  for (const [group, members] of Object.entries(KEY_HIDDEN)) {
    for (const m of members) {
      if (isObject(payload[group]) && Object.hasOwn(payload[group], m)) return `${group}.${m} is in the payload in clear (OBT-KEY-6.2-01)`;
      if (isObject(payload.checked) && Object.hasOwn(payload.checked, `${group}.${m}`)) return `checked.${group}.${m} is in the payload in clear (OBT-KEY-6.2-01)`;
    }
  }
  return null;
}

/** OBT-KEY-8-07: every `by` of the evidence is the certificate's organization; null when it holds. */
function evidenceByProblemOf(claims, issuer) {
  const org = typeof claims.iss_reg_id === 'string' ? claims.iss_reg_id : issuer.id;
  if (!isObject(claims.checked)) return null;
  for (const [member, entry] of Object.entries(claims.checked)) {
    const by = isObject(entry) && isObject(entry.evidence) ? entry.evidence.by : undefined;
    if (by !== org) return `the check of ${member} names ${by === undefined ? 'no one' : `"${by}"`}, not the certificate's organization (OBT-KEY-8-07)`;
  }
  return null;
}

/**
 * OBT-KEY-8-04: a KB-JWT signed by the key's `cnf` key, over what was shown (`sd_hash`), fresh, for this checker and its
 * nonce. Answers ok true, false, or null when the checker gave no audience or nonce to compare (all else checked).
 * The one reader for a Business Key and for an Agent Permit (OBT Part 2 OBT-PMT-8.3-06: "as Part 1 OBT-KEY-8-04 has
 * it"): `noun` names which, in its words; a permit's holder is its agent (OBT-PMT-5.2-06).
 */
export async function holderBindingOf(subtle, kbJws, shown, cnf, options, now, noun = 'key') {
  const fail = (detail) => ({ ok: false, code: 'bad_key_binding', detail });
  if (kbJws.header.typ !== 'kb+jwt' || kbJws.header.alg !== 'ES256') return fail('the KB-JWT is not typ kb+jwt, alg ES256');
  if (Object.hasOwn(kbJws.header, 'crit')) return fail('the KB-JWT\'s header names critical extensions (crit), which this checker does not apply (RFC 7515 4.1.11)');
  // OBT-KEY-5.2-05: the public key, exactly kty, crv, x and y (never a private part).
  const jwk = isObject(cnf) && isObject(cnf.jwk) ? cnf.jwk : null;
  if (!jwk || jwk.kty !== 'EC' || jwk.crv !== 'P-256' || typeof jwk.x !== 'string' || typeof jwk.y !== 'string'
    || Object.keys(jwk).length !== 4) return fail(`the ${noun} names no P-256 holder key of exactly kty, crv, x and y (cnf, ${noun === 'key' ? 'OBT-KEY-5.2-05' : 'OBT-PMT-5.2-06'})`);
  let verified = false;
  try {
    const key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    verified = kbJws.signature.length === 64 && await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, kbJws.signature, kbJws.signingInput);
  } catch { verified = false; }
  if (!verified) return fail(`the KB-JWT is not signed by the ${noun}'s holder key (cnf)`);
  const p = kbJws.payload;
  // RFC 9901 clause 4.3: iat, aud, nonce and sd_hash are required in every KB-JWT.
  if (typeof p.aud !== 'string' || typeof p.nonce !== 'string' || typeof p.sd_hash !== 'string') return fail('the KB-JWT lacks aud, nonce or sd_hash');
  if (p.sd_hash !== bytesToB64url(await sha256(subtle, enc.encode(shown)))) return fail('the KB-JWT\'s sd_hash is not over what was shown');
  if (typeof p.iat !== 'number' || Math.abs(now.getTime() / 1000 - p.iat) > KEY_BINDING_MAX_AGE_S) return fail(`the KB-JWT's iat is not within ${KEY_BINDING_MAX_AGE_S} seconds of now`);
  if (options.audience !== undefined && p.aud !== options.audience) return fail('the KB-JWT is for another checker (aud)');
  if (options.nonce !== undefined && p.nonce !== options.nonce) return fail('the KB-JWT carries another nonce');
  if (options.audience === undefined || options.nonce === undefined) {
    // In an OpenID4VP presentation the checker compares its own audience and nonce: without them a KB-JWT could be replayed.
    if (options.requireHolderBinding) {
      return fail(noun === 'key' ? 'an OpenID4VP presentation is checked against this checker\'s audience and nonce: none given'
        : `a ${noun} shown in a call is checked against this receiver's audience and nonce (OBT Part 4): none given`);
    }
    return { ok: null, code: 'not_compared', detail: 'signed by the holder key over what was shown; its aud and nonce were not compared (no audience or nonce given)' };
  }
  if (noun !== 'key') return { ok: true, code: 'ok', detail: `shown by the ${noun}'s holder: signed by its holder key, for this checker and nonce` };
  return { ok: true, code: 'ok', detail: 'shown by the key\'s holder: signed by its holder key, for this checker and nonce (what the holder signs with it is the business\'s act, OBT Part 1 clause 8.1)' };
}

/**
 * Checks one Business Key (OBT Part 1 clause 8.2). Options: those of checkReceipt that apply (trustAnchors,
 * trustAnchorIssuers, now, checkClaims - the key rules, packages/receipt-rules ./key-check -, typeMetadata - the key's -,
 * fetchStatusList, revocationLists, fetchCrl, subtle), and for a key shown with a KB-JWT (8-04): audience (this
 * checker) and nonce (its own); requireHolderBinding (true in an OpenID4VP presentation: a key with no KB-JWT is
 * refused, HAIP 1.0 clause 6.1.1.1). The chain is checked at the time of the check (8-01): a key carries no time stamp.
 */
export async function checkKey(compact, options = {}) {
  options = crlFetchOnce(options);
  const subtle = options.subtle ?? globalThis.crypto.subtle;
  const now = nowOf(options);
  const anchors = options.trustAnchors ?? [];
  const steps = [];
  const step = (id, ok, code, detail) => { steps.push({ id, ok, code, detail }); return ok; };
  let keyDigest = null;
  let holderBound = null;
  const result = (verdict, extra = {}) => ({
    verdict, complete: steps.length === KEY_STEP_IDS.length && steps.every((s) => s.ok !== null), issuer: null, claims: null,
    status: null, statusListIat: null, keyDigest, holderBound, steps, ...extra,
  });

  // 1. The compact form, with its KB-JWT when the business shows it (OBT-KEY-6.1-01).
  let jws;
  let disclosures;
  let issuerJwt;
  let kbJws = null;
  try {
    const parts = String(compact).trim().split('~');
    if (parts.length < 2) throw new RangeError('an SD-JWT holds at least one "~"');
    issuerJwt = parts[0];
    disclosures = parts.slice(1, -1);
    jws = decodeJws(issuerJwt);
    if (parts[parts.length - 1] !== '') kbJws = decodeJws(parts[parts.length - 1]);
    step('parse', true, 'ok', `${disclosures.length} disclosure(s)${kbJws ? ', with a KB-JWT' : ''}`);
  } catch (err) {
    step('parse', false, 'malformed', `not a key: ${err.message}`);
    return result('not_valid');
  }
  keyDigest = await keyDigestOf(issuerJwt, subtle);

  // 2. The header and the chain from x5c to a trust anchor, at the time of the check.
  const shape = headerProblemOf(jws);
  if (shape) { step('header', false, 'bad_header', shape); return result('not_valid'); }
  const anchored = await anchoredChainOf(subtle, jws.header.x5c, anchors, options.trustAnchorIssuers, now);
  if (!anchored.ok) { step('header', false, anchored.code, anchored.detail); return result('not_valid'); }
  const { chain, issuer } = anchored;
  step('header', chain.anchored, chain.anchored ? 'ok' : 'unknown_issuer', chain.detail);

  // 3. The signature, and `iss` and `iss_reg_id` bound by the certificate (8-07).
  const signed = await signatureStepOf(subtle, jws, chain, issuer, 'key');
  step('signature', signed.ok, signed.code, signed.detail);
  if (!signed.ok) return result('not_valid', { issuer });

  // 3, revocation included (OBT-KEY-8-01; Part 3 OBT-RCP-10-07).
  let revocationUnread = false;
  if (!chain.anchored) step('revocation', null, 'not_run', 'the issuer is not on the OBT issuer list: no revocation to check');
  else {
    const issuers = chain.certs.map((c, k) => chain.certs[k + 1] ?? chain.anchor);
    const rev = await revocationOf(subtle, chain.certs, issuers, now, now, options.revocationLists, options.fetchCrl);
    step('revocation', rev.ok, rev.code, rev.detail);
    if (rev.ok === false) return result('not_valid', { issuer });
    revocationUnread = rev.ok !== true;
  }

  // 4. Each disclosure's digest, only the paths a key may hide, the fixed digest counts.
  let claims;
  const placed = [];
  const sdPlaces = [];
  try {
    claims = await discloseClaims(subtle, jws.payload, disclosures, {
      onPlaced: (path, name) => placed.push({ path, name }), onSd: (path, kind) => sdPlaces.push({ path, kind }), noun: 'key',
    });
  } catch (err) {
    step('disclosures', false, 'bad_disclosure', err.message);
    return result('not_valid', { issuer });
  }
  const hidden = keyDisclosureProblemOf(jws.payload, placed, sdPlaces);
  if (hidden) { step('disclosures', false, 'bad_disclosure', hidden); return result('not_valid', { issuer }); }
  step('disclosures', true, 'ok', `${disclosures.length} disclosure(s) match their digests`);

  // 5. The claims against Annex A.1, clause 5 and Annex A.3; every check's `by` the certificate's organization (8-07).
  let ruled = null;
  if (options.checkClaims) {
    let failures;
    try { ({ failures } = options.checkClaims(claims)); } catch (err) { failures = [`the claims cannot be checked: ${err.message}`]; }
    if (failures.length) { step('claims', false, 'bad_claims', failures.slice(0, 5).join('; ')); return result('not_valid', { issuer, claims }); }
    ruled = true;
  }
  const by = evidenceByProblemOf(claims, issuer);
  if (by) { step('claims', false, 'by_not_issuer', by); return result('not_valid', { issuer, claims }); }
  step('claims', ruled, ruled ? 'ok' : 'not_run', ruled ? 'the claims follow Annex A.1, clause 5 and Annex A.3' : 'no claims rules given (each check names the certificate\'s organization)');

  // 6. vct and vct#integrity against the type metadata.
  const typed = await typeStepOf(subtle, claims, options.typeMetadata, 'key');
  step('type', typed.ok, typed.code, typed.detail);
  if (typed.ok === false) return result('not_valid', { issuer, claims });

  // 7. nbf and exp (8-03), and exp not after the seal certificate (8-07).
  const t = now.getTime() / 1000;
  if (typeof claims.nbf !== 'number' || typeof claims.exp !== 'number' || t < claims.nbf || t >= claims.exp) {
    step('time', false, 'out_of_time', 'the key is not in force now (nbf, exp)');
    return result('not_valid', { issuer, claims });
  }
  if (claims.exp * 1000 > chain.leaf.notAfter.getTime()) {
    step('time', false, 'out_of_time', 'the key\'s exp is after the end of its seal certificate (OBT-KEY-8-07)');
    return result('not_valid', { issuer, claims });
  }
  step('time', true, 'ok', `in force until ${new Date(claims.exp * 1000).toISOString().slice(0, 10)}`);

  // 8. The status list: one bit per key (OBT-KEY-8-02, 9-01).
  let status = null;
  let statusListIat = null;
  const ref = isObject(claims.status) && isObject(claims.status.status_list) ? claims.status.status_list : null;
  if (!ref || typeof ref.uri !== 'string' || typeof ref.idx !== 'number') {
    step('status', false, 'no_status', 'the key names no status list');
    return result('not_valid', { issuer, claims });
  }
  if (options.fetchStatusList) {
    let token = null;
    try { token = await options.fetchStatusList(ref.uri); } catch (err) {
      step('status', null, 'unreachable', `the status list could not be fetched: ${err.message}`);
    }
    if (typeof token !== 'string') {
      if (!steps.some((x) => x.id === 'status')) step('status', null, 'unreachable', 'the status list fetcher gave no token');
    } else {
      let read;
      try { read = await readStatus(subtle, token, ref.uri, ref.idx, chain, anchors, now, 1, 'key', typeof claims.iss === 'string' ? claims.iss : undefined, options); } catch (err) {
        read = { ok: false, detail: `the status list cannot be read: ${err.message}` };
      }
      if (!read.ok) { step('status', false, 'bad_status_list', read.detail); return result('not_valid', { issuer, claims }); }
      if (read.signerRevoked) step('status', null, 'list_seal_revoked', read.detail);
      else if (read.expired) step('status', null, 'list_expired', read.detail);
      else {
        status = read.value === 0 ? 'valid' : 'invalid';
        statusListIat = read.iat;
        if (read.signerUnchecked) revocationUnread = true;
        if (status === 'valid' && read.signerUnchecked) {
          step('status', null, 'list_seal_not_checked', `${status}, ${read.detail}`);
          status = null;
        } else step('status', status === 'valid', status === 'valid' ? 'ok' : 'status_invalid', `${status}, ${read.detail}`);
      }
    }
  } else step('status', null, 'not_run', 'the status list was not fetched');

  // 9. Who shows it: a KB-JWT (8-04); without one the key proves its facts, never who handed it (8.1).
  if (!kbJws) {
    holderBound = false;
    if (options.requireHolderBinding) { step('holder', false, 'no_key_binding', 'no KB-JWT: a key shown in OpenID4VP carries one (HAIP 1.0 clause 6.1.1.1)'); return result('not_valid', { issuer, claims, status, statusListIat }); }
    step('holder', null, 'not_run', 'no KB-JWT: the key proves its facts, not who handed it (OBT Part 1 clause 8.1)');
  } else {
    const shown = `${[issuerJwt, ...disclosures].join('~')}~`;
    const bound = await holderBindingOf(subtle, kbJws, shown, claims.cnf, options, now);
    step('holder', bound.ok, bound.code, bound.detail);
    if (bound.ok === false) { holderBound = false; return result('not_valid', { issuer, claims, status, statusListIat }); }
    holderBound = bound.ok === true ? true : null;
  }

  if (status && status !== 'valid') return result('do_not_rely', { issuer, claims, status, statusListIat });
  // A key is relied on now, for what an agent does next: a status the checker did not read (not fetched, the list
  // unreachable, or signed by a revoked seal), or a seal or list signer whose revocation it could not check (a stolen
  // seal key signs the key AND its list: the CRL is the one control left), is never "valid" (Part 6 OBT-CHK-5.3-03). A
  // receipt keeps clause 5.1: valid, with `complete` false.
  if ((status === null || revocationUnread) && chain.anchored) return result('do_not_rely', { issuer, claims, status, statusListIat });
  return result(chain.anchored ? 'valid' : 'unknown_issuer', { issuer, claims, status, statusListIat });
}
