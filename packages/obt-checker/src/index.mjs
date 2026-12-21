// THE OBT RECEIPT CHECKER (Part 3 clause 8.2): the steps a checker takes before it relies on a receipt, in order.
// Dependency-free: it runs in a browser (the landing page) and in Node, with WebCrypto. It never contacts the issuer
// (8-01): the only network is the status list and the authority's CRL, through functions the caller passes. A chain that does not reach a
// trust anchor the caller passes is "signed by an unknown issuer", never valid (8-02). Every value of a receipt is data
// (8-04): nothing in it is run, and the words a page shows are built here, never taken from the receipt.
//
// checkReceipt(compact, options) -> { verdict, complete, issuer, claims, status, steps }
//   verdict: 'valid' | 'unknown_issuer' | 'do_not_rely' (a status other than valid; a certificate of the seal's
//            chain on a revocation list with no trusted time stamp from before the revocation; or a step other than
//            the time stamp and the binding that did not run: no claim rules, no type metadata, no status read, a
//            revocation not checked, Part 6 OBT-CHK-5.1-04) | 'not_valid'
//   complete: true only when all eleven steps ran; false when one could not run (no time stamp given, or one from an
//             authority not on the trusted list; no document given; or a step that makes the verdict 'do_not_rely').
//             The page says which.
//   timeStamp: { at, tsa } when a time stamp from a trusted authority holds: the chain was checked at `at` (OBT-RCP-10-04).
//   steps: [{ id, ok: true | false | null, code, detail }] in Part 3's order; null = not run.

import { parseCertificate, parseCrl, issuedBy, importKey, rawEcdsa, sameBytes, nameValue, anchorsRead, base64Bytes } from './x509.mjs';
// For a caller's start-up: its lists of certificates read strictly (a TypeError names the entry that is no certificate).
export { anchorsOf } from './x509.mjs';
import { readTimeStamp } from './timestamp.mjs';
import { readEinvoice, fileBytesOf } from './xmlCanonical.mjs';
import { parseIJson } from './iJson.mjs';
import { ruledClaims } from './obtClaim.mjs';
import { subtleOf } from './webCrypto.mjs';
import { b64urlToBytes, bytesToB64url, nowOf } from './basics.mjs';
import { trustAnchorsAt, standbyAt, withdrawnAt, servicesOf } from './issuerList.mjs';
import { standbyCertificateFault } from './standbyCertificate.mjs';

export { b64urlToBytes, bytesToB64url, nowOf };


export const STATUS_WORDS = Object.freeze({ 0: 'valid', 1: 'invalid', 2: 'suspended', 3: 'withdrawn', 12: 'replaced', 13: 'corrected' });

/** The steps in Part 3 clause 8.2's order (the claims step is step 5's second half). */
export const STEP_IDS = Object.freeze(['parse', 'header', 'signature', 'timestamp', 'revocation', 'disclosures', 'claims', 'type', 'time', 'status', 'binding']);
/**
 * Part 6 OBT-CHK-5.1-04: the only steps of a receipt's check that may be not run in a `valid` answer. No time stamp in
 * hand yet (the chain is checked at the time of the check), and no document in hand. Every other step not run (no
 * claim rules, no type metadata, no status read, a revocation not checked) makes the verdict `do_not_rely`, as an
 * Agent Permit's (Part 2 OBT-PMT-8.3-02).
 */
const RECEIPT_MAY_NOT_RUN = Object.freeze(['timestamp', 'binding']);
/** The same for a Business Key: only its holder step (Part 6 OBT-CHK-5.3-02 says when that leaves a check complete). */
const KEY_MAY_NOT_RUN = Object.freeze(['holder']);
/** A step of `steps` that did not run and that a `valid` answer may not leave out (OBT-CHK-5.1-04). */
const unreadStepOf = (steps, mayNotRun) => steps.find((s) => s.ok === null && !mayNotRun.includes(s.id));

const enc = new TextEncoder();
const dec = new TextDecoder();
/** A JOSE part's text: UTF-8 only (RFC 7493 clause 2.1). Bytes that are not UTF-8 are refused, never replaced, and a
 * byte order mark is kept, so JSON.parse refuses it too. */
const joseText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

const bytesToB64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

async function sha256(subtle, bytes) {
  return new Uint8Array(await subtle.digest('SHA-256', bytes));
}

/**
 * A value of a document as words in a detail, never a throw: a text as it is; a number, true, false or null as JSON
 * writes it; a list or an object by its kind only. Turning an object into a text calls its own members (`{"toString": 0}`
 * throws), and its words would depend on the program.
 */
export function shownValue(v) {
  if (typeof v === 'string') return v;
  if (v === null || v === undefined || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint') return String(v);
  if (typeof v !== 'object') return `a ${typeof v}`;
  // Array.isArray throws for a proxy that was revoked: that is an object too.
  try { return Array.isArray(v) ? 'a list' : 'an object'; } catch { return 'an object'; }
}
/** A member of a document as words, where the document may lack it: `none` for a member that is not there. */
const saidOf = (v) => (v === undefined || v === null ? 'none' : shownValue(v));

/** The words of an error that a caller's own function threw (a fetcher), never a throw of its own. */
export function messageOf(e) {
  // `message` is read once: a value that gives a text first and another thing next shows one face only. A member that
  // throws when it is read is no message.
  try {
    const message = e !== null && typeof e === 'object' ? e.message : undefined;
    return typeof message === 'string' ? message : NO_MESSAGE;
  } catch { return NO_MESSAGE; }
}
const NO_MESSAGE = 'it failed with no error message';
/** The words for a file in hand that is no bytes: a caller's fault, said at the top of a check and by bindingOf. */
const NO_DOCUMENT = 'the file in hand (a check\'s option document) is bytes (a Uint8Array)';
/**
 * A caller's function (a fetcher), called as a function: not as a member of the options. So the function does not
 * get the check's own copy of the options as its `this`.
 */
const plainCall = (f, ...args) => f(...args);

/**
 * Part 3 OBT-RCP-8.3-02 and 9.3-01: a text is read as sent, and a fetched list as served. Nothing is trimmed: a text
 * with white space before or after it, a line end too, is refused, so no two checkers read one text in two ways and
 * a digest of the text as sent names what was checked. Shared with permit.mjs.
 */
export function asSent(text) {
  // A text only: turning another value into a text calls its own members (`{"toString": 0}` throws).
  if (typeof text !== 'string') throw new RangeError('not a text: a document is read as the text that was sent');
  const s = text;
  if (s !== s.trim()) throw new RangeError('white space before or after the text: it is read as sent, and nothing is trimmed (OBT-RCP-8.3-02)');
  return s;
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
/** At most this many CRLs given by the holder are read for one check, one that cannot be read too: a longer list is not walked. */
const MAX_CRLS = 8;
/**
 * At most this many CRLs fetched from the certificates' own distribution points: two for each certificate of the
 * longest chain that is read (MAX_CHAIN), so the lists of every certificate of a chain are read. With fewer, the last
 * certificates of a long chain are not checked. They are kept apart from the given ones, so given CRLs can never
 * crowd out the authority's own.
 */
const MAX_FETCHED_CRLS = 2 * MAX_CHAIN;

/**
 * OBT-RCP-10-07, OBT-KEY-8-01: whether each certificate below the trust anchor was revoked by `at` (the time-stamp time,
 * else now). A CRL counts for a certificate when its issuer is the certificate's issuer (by name, RFC 5280 6.3.3 b),
 * the issuer may sign CRLs (cRLSign) and signed it, it has no critical extension this reader does not apply, its scope
 * (issuing distribution point) holds the certificate, and it was issued by now. Each such CRL plays one of two roles:
 *   - ANY of them may show a revocation: a certificate it lists from a moment at or before `at` was revoked then (the
 *     invalidity date when earlier, for a key compromise only, RFC 5280 5.3.2), even when a newer CRL no longer lists it;
 *   - only some may show its ABSENCE (that the certificate was not revoked at `at`), and only one that speaks for the
 *     certificate (issued no later than its expiry, notAfter, which RFC 5280 4.1.2.5 counts in its validity, or keeping
 *     expired certificates' entries since no later than its expiry: expiredCertsOnCRL; RFC 5280 3.3 lets an authority
 *     drop an entry once the certificate expired):
 *       - a CRL READ FROM the certificate's own distribution point, when it was issued at or after `at`, or is current
 *         now (its nextUpdate not passed) while the certificate is still valid now: the authority's own word of now, and
 *         a certificate not revoked now was not revoked before;
 *       - a CRL PASSED ALONG (given by the holder), only to a checker that cannot fetch it (one that fetches none, or a
 *         certificate that names no distribution point), and only when it was issued at or after `at`. A holder chooses which CRL it passes: one issued before `at` may predate the revocation, so it
 *         never shows the absence, however current it is. A checker that can fetch reads the authority's own CRL; when
 *         the distribution point cannot be reached, a CRL passed along shows a revocation but never its absence.
 * A hold (certificateHold) is read in time order, one hold at a time: a later CRL that speaks for the certificate and no
 * longer lists it takes the hold back, and a hold of another date replaces it; a hold that a later CRL lists under
 * another reason became a revocation and stands from its own time; CRLs of the same time are read in one order that
 * fails safe, whatever their order in hand (`inOrder`). A hold still open stands only when the newest CRL in
 * hand that lists it is current now or was issued no earlier than the certificate's expiry (RFC 5280 3.3: the first
 * CRL after the expiry still lists every entry; after the expiry only a CRL with expiredCertsOnCRL speaks for the
 * certificate and can take the hold back); otherwise it may have been taken back since, and the check is not made
 * (never "revoked"). No CRL that can show an absence: not checked, never "not revoked".
 * `seen`, when given, is the check of a time stamp's chain at the current time (stampRevocationOf): it takes one
 * record per certificate, { name, entries: [{ entry, crl }] (every entry of it in a CRL that counts, a hold only when
 * it stands), known (a CRL settles whether it is revoked now), why (when not known) }. For that chain a CRL passed
 * along to a checker that cannot fetch shows the absence when it is current now: the seal's own check has no such
 * way (10-07: "a checker that cannot fetch makes no check at the current time"), and with none no stamp could be
 * relied on off line.
 */
async function revocationOf(subtle, below, issuers, at, now, given, fetchCrl, seen = null, parsed = new Map()) {
  const crls = [];
  let fetched = 0;
  let givenRead = 0;
  const read = (bytes, source) => {
    if (source === 'given' ? givenRead >= MAX_CRLS : fetched >= MAX_FETCHED_CRLS) return;
    // A list that the holder gives counts against its limit whether it can be read or not: a longer list is not
    // walked. A fetched one counts when it is a list: its addresses are the certificates' own, two for each.
    if (source === 'given') givenRead += 1;
    // `parsed` is the check's own note of the lists that it read (crlFetchOnce): each is parsed once in a check.
    let crl = parsed.get(bytes);
    if (crl === undefined) {
      try { crl = parseCrl(bytes); } catch { crl = null; /* not a CRL: unused */ }
      parsed.set(bytes, crl);
    }
    if (crl === null) return;
    if (source === 'fetched') fetched += 1;
    crls.push({ crl, fetched: source === 'fetched' });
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
    const record = { name: named(cert), entries: [], known: false, why: '' };
    seen?.push(record);
    const notChecked = (detail) => { unsettled ??= { ok: null, code: 'not_checked', detail }; record.why = detail; };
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
      notChecked(`no CRL of "${named(up)}" could be read: whether "${named(cert)}" was revoked is not known`); continue;
    }
    const validNow = cert.notBefore <= now && now <= cert.notAfter;
    // A CRL's silence speaks for the certificate only when it was issued no later than the certificate's expiry (at its
    // notAfter the certificate is still valid, RFC 5280 4.1.2.5: a CRL of that second still lists it when it is revoked),
    // or keeps the entries of certificates that expired at or after a time no later than this one's expiry
    // (expiredCertsOnCRL). So the OBT host takes an upload at a seal's last second (Part 3 OBT-RCP-10-07).
    const speaks = (crl) => crl.thisUpdate <= cert.notAfter || (crl.expiredCertsSince !== null && crl.expiredCertsSince <= cert.notAfter);
    // Whether this checker can fetch this certificate's CRL: it fetches, and the certificate names where.
    const canFetch = Boolean(fetchCrl) && cert.crlUris.length > 0;
    const showsAbsence = (c) => speaks(c.crl) && (c.fetched
      ? c.crl.thisUpdate >= at || (currentNow(c.crl) && validNow)
      : !canFetch && (c.crl.thisUpdate >= at || (seen !== null && currentNow(c.crl) && validNow)));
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
      if (entry && entry.reason !== REASON_HOLD && entry.reason !== REASON_REMOVE_FROM_CRL) { consider(entry, crl); record.entries.push({ entry, crl }); }
    }
    let hold = null;
    // CRLs of the same thisUpdate are read in an order that the order in hand does not decide, and that fails safe: one
    // that does not list the certificate first, then one that lists a hold (the earliest hold last, so it stands; of
    // holds of one date, a CRL current now last, so its listing settles the hold), then one that lists it under another
    // reason (it turns the hold into a revocation). And a CRL that does not list the certificate takes no hold back
    // while a CRL of the same thisUpdate lists it: two CRLs of one second that disagree leave the hold standing. So the
    // same CRLs give the same answer, and the one that lists the certificate wins.
    const listed = (crl) => {
      const entry = crl.revoked.get(cert.serialHex);
      return Boolean(entry) && entry.reason !== REASON_REMOVE_FROM_CRL;
    };
    const listedAt = new Set(found.filter((c) => listed(c.crl)).map((c) => c.crl.thisUpdate.getTime()));
    const rankOf = (crl) => {
      if (!listed(crl)) return [0, 0, 0];
      const entry = crl.revoked.get(cert.serialHex);
      return entry.reason === REASON_HOLD ? [1, -entry.revokedAt.getTime(), currentNow(crl) ? 1 : 0] : [2, 0, 0];
    };
    const inOrder = (x, y) => {
      const [rx, ry] = [rankOf(x.crl), rankOf(y.crl)];
      return x.crl.thisUpdate - y.crl.thisUpdate || rx[0] - ry[0] || rx[1] - ry[1] || rx[2] - ry[2];
    };
    for (const { crl } of [...found].sort(inOrder)) {
      const entry = crl.revoked.get(cert.serialHex);
      if (entry?.reason === REASON_HOLD) {
        hold = hold && +hold.entry.revokedAt === +entry.revokedAt && !hold.converted ? { ...hold, lastListed: crl } : { entry, lastListed: crl, converted: false };
      } else if (entry && entry.reason !== REASON_REMOVE_FROM_CRL) {
        if (hold) hold = { ...hold, converted: true };
      } else if (!entry && speaks(crl) && !listedAt.has(crl.thisUpdate.getTime())) {
        hold = null;
      }
    }
    let unsettledHold = null;
    if (hold && hold.entry.revokedAt <= at) {
      if (hold.converted || currentNow(hold.lastListed) || hold.lastListed.thisUpdate >= cert.notAfter) { consider(hold.entry, hold.lastListed); record.entries.push({ entry: hold.entry, crl: hold.lastListed }); }
      else unsettledHold = hold;
    }
    if (revokedBy) {
      record.known = true;
      if (earliest === null || revokedBy.since < earliest.since) {
        earliest = { ok: false, code: 'seal_revoked', since: revokedBy.since, detail: `"${named(cert)}" was revoked from ${revokedBy.since.toISOString()} (the CRL of "${named(up)}" of ${revokedBy.crl.thisUpdate.toISOString()}), at or before ${at.toISOString()}` };
      }
      continue;
    }
    if (unsettledHold) {
      notChecked(`"${named(cert)}" was on hold from ${unsettledHold.entry.revokedAt.toISOString()} (the CRL of "${named(up)}" of ${unsettledHold.lastListed.thisUpdate.toISOString()}), and no CRL in hand that is current now, or issued at or after its expiry, says whether the hold was taken back`); continue;
    }
    const absence = found.filter(showsAbsence).map((c) => c.crl);
    if (absence.length === 0) {
      if (!found.some((c) => speaks(c.crl))) {
        notChecked(`every CRL of "${named(up)}" in hand was issued after "${named(cert)}" expired (${cert.notAfter.toISOString()}), when an authority may drop its entry: whether it was revoked is not known`); continue;
      }
      if (canFetch && !reached) {
        notChecked(`the distribution point of "${named(up)}" could not be read, and a CRL passed along never shows that "${named(cert)}" was not revoked`); continue;
      }
      notChecked(`no CRL of "${named(up)}" in hand shows that "${named(cert)}" was not revoked at ${at.toISOString()}: one passed along must be issued at or after that time, and one read from its distribution point issued then or current now while the certificate is still valid`); continue;
    }
    record.known = true;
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
 * RFC 3161 clause 4 point 1: the reason codes with which "tokens generated before the revocation time will remain
 * valid": unspecified (0), affiliationChanged (3), superseded (4), cessationOfOperation (5). With no reason code, or
 * any other one (a key compromise, a hold), no stamp of the certificate is relied on, whatever its time.
 */
const STAMP_KEPT_REASONS = new Set([0, 3, 4, 5]);

/**
 * The chain of a time stamp at the current time (OBT-RCP-7-11; `certificates`: DER, the signer first, the trusted
 * anchor last). Answers null when the stamp may be relied on, or { code, detail }:
 *   stamp_revoked      a CRL that counts lists a certificate below the anchor, and RFC 3161 clause 4 does not keep the
 *                      stamp: the entry has no reason code or one that is not of STAMP_KEPT_REASONS, or the stamp's
 *                      genTime is not before the revocation time (the invalidity date when it is earlier)
 *   stamp_not_checked  for a certificate below the anchor no CRL shows that it is not revoked now: one read from its
 *                      distribution point, or one passed along to a checker that cannot fetch it, current now
 * A revocation wins over "not checked". A trusted list that names the unit's own certificate, and not the one that
 * issued it, has nothing below it: the list itself vouches for the unit.
 */
async function stampRevocationOf(subtle, certificates, genTime, now, given, fetchCrl, parsed) {
  let certs;
  try { certs = certificates.map((der) => parseCertificate(der)); } catch { return { code: 'stamp_not_checked', detail: 'a certificate of the time stamp\'s chain could not be read' }; }
  const below = certs.slice(0, -1);
  if (below.length === 0) return null;
  const seen = [];
  await revocationOf(subtle, below, below.map((c, k) => certs[k + 1]), now, now, given, fetchCrl, seen, parsed);
  for (const { name, entries } of seen) {
    for (const { entry, crl } of entries) {
      const time = entry.invalidSince && entry.invalidSince < entry.revokedAt ? entry.invalidSince : entry.revokedAt;
      const listed = `"${name}" is revoked from ${time.toISOString()} (the CRL of ${crl.thisUpdate.toISOString()})`;
      if (entry.reason === null || !STAMP_KEPT_REASONS.has(entry.reason)) {
        return { code: 'stamp_revoked', detail: `${listed}, ${entry.reason === null ? 'with no reason code' : `with reason code ${entry.reason}`}: no stamp of it is relied on` };
      }
      if (genTime >= time) return { code: 'stamp_revoked', detail: `${listed}, and it stamped at ${genTime.toISOString()}, not before that time` };
    }
  }
  const open = seen.find((s) => !s.known);
  return open ? { code: 'stamp_not_checked', detail: open.why } : null;
}

/**
 * Vets one signer now, on its own (the OBT host's upload check, host.mjs; Part 3 OBT-RCP-9.5-02): its chain from x5c
 * to the OBT issuer list at `now`, with the pins (10-06), and its revocation at `now` (10-07). Options: trustAnchors,
 * trustAnchorIssuers, trustAnchorPolicies, revocationLists, fetchCrl, now, subtle. In place of the three anchor
 * options: `issuerList` (the `list` that readIssuerList answered) and `kinds` (the kinds of service, 'receipt' and
 * 'key', that may sign what the signer signs). The chain shall then reach the anchors of now of one of the kinds, and
 * a seal certificate that began before a withdrawal of a service of its issuer, of one of the kinds, whose authority
 * is on its chain, whatever that service's status now, is refused (`withdrawn`, Part 5 OBT-REG-6-04), before any
 * revocation list is read. On its chain: a certificate of a reached chain, the anchor that it reaches, or, upward, the
 * authority of a service of its issuer whose key signed a certificate so found. It reads only what x5c and the list
 * show (see the comment in the code). Answers { ok: true, detail } or
 * { ok: false, code: 'bad_chain' | 'not_listed' | 'withdrawn' | 'revoked' | 'not_checked', detail }. `issuerList`
 * beside an anchor option, a value that readIssuerList did not answer, `kinds` without `issuerList`, and `kinds` that
 * is not a list of kinds, each once, are a TypeError.
 */
export async function checkSignerNow(x5c, options = {}) {
  options = crlFetchOnce(options);
  const subtle = subtleOf(options.subtle);
  const now = nowOf(options);
  const sources = signerSourcesOf(options, now);
  if (!Array.isArray(x5c) || x5c.length === 0 || !x5c.every((c) => typeof c === 'string')) return { ok: false, code: 'bad_chain', detail: 'no x5c' };
  // The chain against the anchors of now of each kind; the first that reaches a service is the one whose revocation is
  // read. A chain fault is the same for every kind (the anchors decide only whether it is anchored).
  const reached = [];
  const notListed = [];
  for (const { kind, source } of sources) {
    const set = source.anchorsOf(null);
    const got = await anchoredChainOf(subtle, x5c, set.anchors, set.issuers, set.policies, now);
    if (!got.ok) return { ok: false, code: 'bad_chain', detail: got.detail };
    if (got.chain.anchored) reached.push(got);
    else notListed.push(kind === null || sources.length === 1 ? got.chain.detail : `${SERVICE_WORDS[kind]}: ${got.chain.detail}`);
  }
  if (reached.length === 0) return { ok: false, code: 'not_listed', detail: notListed.join('; ') };
  // Part 5 OBT-REG-6-04 as the OBT host reads it (Part 3 OBT-RCP-9.5-02): the seal's path is each certificate above it
  // in a reached chain (x5c, and the anchor that the chain ends at), and, upward, the authority of each service of its
  // issuer whose key signed a certificate of the path (the key alone: a stricter reading, never a looser one). Each
  // service of the issuer, of one of `kinds`, whose authority is on the path vouches for the seal, whatever its status
  // now: a withdrawal of any of them after the seal certificate began refuses it, also while it is the service's status.
  // The limit: the host reads only what x5c and the list show. An authority that no service of the issuer names, and
  // that x5c leaves out, hides the authorities above it; an authority certified by two shows the path that x5c gives.
  // A checker reads only the service of the anchor that its chain reaches, from the same x5c, so the host refuses at
  // least each upload that a checker of the stored list would not rely on at the time of the upload (Part 5
  // OBT-REG-6-04).
  const leaf = reached[0].chain.leaf;
  // A reached chain's seal names an issuer that its anchor names (admits, OBT-RCP-10-06): `id` is a string here.
  const id = nameValue(leaf.subject, 'organizationIdentifier');
  const services = sources[0].source.servicesNowOf(id).map((s) => ({ ...s, cert: parseCertificate(s.certificate) }));
  const path = reached.flatMap((got) => [...got.chain.certs.slice(1), got.chain.anchor]);
  const onPath = (cert) => path.some((p) => sameAuthority(p, cert));
  for (let grew = true; grew;) {
    grew = false;
    for (const s of services) {
      if (onPath(s.cert)) continue;
      for (const p of path) if (await issuedBy(p, s.cert, subtle)) { path.push(s.cert); grew = true; break; }
    }
  }
  // The answer names the last withdrawal after the seal certificate began, of any service read, and that service: a
  // seal certificate that begins after it begins after each of them, as its advice says (6-03).
  const wanted = new Set(sources.map((x) => x.kind));
  let last = null;
  for (const s of services) {
    if (!wanted.has(s.kind) || !onPath(s.cert)) continue;
    for (const t of s.withdrawn) if (t.getTime() > leaf.notBefore.getTime() && (last === null || t.getTime() > last.t.getTime())) last = { s, t };
  }
  if (last !== null) {
    const authority = nameValue(last.s.cert.subject, 'CN') ?? nameValue(last.s.cert.subject, 'O') ?? 'an authority with no name';
    return { ok: false, code: 'withdrawn', detail: `the seal certificate began ${leaf.notBefore.toISOString()}, before a withdrawal (${last.t.toISOString()}) of the ${SERVICE_WORDS[last.s.kind]} of ${id} under "${authority}", an authority on its chain: the OBT host refuses what it signs (Part 5 OBT-REG-6-04, Part 3 OBT-RCP-9.5-02); seal with a certificate of another key that begins after the withdrawal (6-03)` };
  }
  const a = reached[0];
  const issuers = a.chain.certs.map((c, k) => a.chain.certs[k + 1] ?? a.chain.anchor);
  const rev = await revocationOf(subtle, a.chain.certs, issuers, now, now, options.revocationLists, options.fetchCrl, null, options[PARSED]);
  if (rev.ok === false) return { ok: false, code: 'revoked', detail: rev.detail };
  if (rev.ok !== true) return { ok: false, code: 'not_checked', detail: rev.detail };
  return { ok: true, detail: `${a.chain.detail}; ${rev.detail}` };
}

/** One authority as another: the same subject and the same key (a certificate renewed for it is the same authority). */
const sameAuthority = (a, b) => sameBytes(a.subjectRaw, b.subjectRaw) && sameBytes(a.spki, b.spki);
/** The words of a kind of service, in an answer's detail. */
const SERVICE_WORDS = Object.freeze({ receipt: 'receipt service', key: 'Business Key service' });
/**
 * The anchor sources of checkSignerNow, one for each kind that may vouch for the signer: without `issuerList`, the
 * anchors given (`kinds` is then a TypeError); with it, anchorSourceOf of each kind of `kinds` (its TypeErrors too).
 */
function signerSourcesOf(options, now) {
  const list = options.issuerList;
  if (list === undefined || list === null) {
    if (options.kinds !== undefined) throw new TypeError('kinds is read with issuerList only: the anchors given are read as they are');
    const given = { anchors: anchorsRead(options.trustAnchors, 'trustAnchors'), issuers: options.trustAnchorIssuers, policies: options.trustAnchorPolicies };
    return [{ kind: null, source: { anchorsOf: () => given, servicesNowOf: () => [] } }];
  }
  const kinds = options.kinds;
  if (!Array.isArray(kinds) || kinds.length === 0 || kinds.some((k) => k !== 'receipt' && k !== 'key') || new Set(kinds).size !== kinds.length) {
    throw new TypeError("kinds is a list of the kinds of service that may vouch for the signer: 'receipt', 'key', each once");
  }
  return kinds.map((kind) => ({ kind, source: anchorSourceOf(options, kind, now) }));
}

/**
 * The stop that the seal chain of a stopped issuer's list reaches, as a checker reads a copy that the OBT standby key
 * signed (Part 3 OBT-RCP-9.6-03 (c); the OBT host asks it before it signs one, 9.6-05): from x5c to the anchor of one
 * of the issuer's stops, with its pin and its policies, at the time of that stop. No revocation is read: a seal may be
 * revoked or expire once its issuer stopped, and a seal key lost is a withdrawal, which the issuer list states. An
 * issuer that stopped, was later listed under another authority and then stopped again has more than one stop: the
 * latest that the chain reaches is the one (Part 5 OBT-REG-5-07; a move to another authority is no stop). Options:
 * standby (what standbyAt of the issuer list gives, of either kind), issuer (its organizationIdentifier), now, subtle.
 * Answers { ok: true, at, from, detail } (the stop: its time, and when its granted run began) or { ok: false, code:
 * 'not_stopped' | 'bad_chain' | 'not_listed', detail }.
 */
export async function stoppedSealOf(x5c, options = {}) {
  const subtle = subtleOf(options.subtle);
  const now = nowOf(options);
  const kind = isObject(options.standby) ? options.standby.kind : undefined;
  if (kind !== 'receipt' && kind !== 'key') throw new TypeError('standby is what standbyAt of the issuer list gives, of the kind receipt or key');
  const standby = standbyRead(options.standby, kind, now);
  if (typeof options.issuer !== 'string' || options.issuer === '') throw new TypeError('issuer is the organizationIdentifier of the issuer whose list it is');
  const stops = stopsOf(standby, options.issuer); // the latest first (standbyRead)
  if (stops.length === 0) return { ok: false, code: 'not_stopped', detail: `the issuer list in hand does not state ${options.issuer} stopped (Part 5 OBT-REG-5-07)` };
  if (!Array.isArray(x5c) || x5c.length === 0 || !x5c.every((c) => typeof c === 'string')) return { ok: false, code: 'bad_chain', detail: 'no x5c' };
  let no = null;
  for (const stop of stops) {
    const at = new Date(stop.at * 1000);
    const got = await stoppedChainOf(subtle, x5c, [stop], at);
    if (got.ok && got.chain.anchored) return { ok: true, at, from: new Date(stop.from * 1000), detail: got.chain.detail };
    no ??= got.ok ? { ok: false, code: 'not_listed', detail: got.chain.detail } : { ok: false, code: 'bad_chain', detail: got.detail };
  }
  return no;
}

/** The key of a check's own note of the revocation lists that it read. No caller holds it: an option of that name is never read. */
const PARSED = Symbol('the revocation lists that this check read');
/** One fetch per CRL address in one check: the credential's chain and its status list's chain often share one. */
function crlFetchOnce(options) {
  // The check's own note of the revocation lists that it read: each list is parsed once in a check (revocationOf).
  // It lives as long as the check: a caller may give other bytes in the same object to its next check.
  const crlsParsed = new Map();
  const given = options.fetchCrl;
  if (typeof given !== 'function') return { ...options, [PARSED]: crlsParsed };
  const seen = new Map();
  const fetchCrl = (uri) => {
    if (!seen.has(uri)) seen.set(uri, Promise.resolve().then(() => given(uri)));
    return seen.get(uri);
  };
  return { ...options, fetchCrl, [PARSED]: crlsParsed };
}

/**
 * The chain from x5c to an anchor (RFC 5280 6.1, the parts a receipt needs): each certificate signed by the next, the
 * last by an anchor; every certificate above the seal a CA allowed to sign certificates, within its path length; the
 * seal no CA, with digitalSignature or nonRepudiation; no unknown critical extension; no self-signed certificate in x5c
 * (the root is never in x5c, OBT-RCP-6.1-02; HAIP forbids a self-signed one, 10-05); each valid at `at`. Of the anchors
 * that sign the chain, the first that `admits(index, leaf)` (its entry names this issuer): one authority may be listed
 * in several entries, each naming its own issuers (10-06). Answers { ok, anchored, anchorIndex, leaf, detail };
 * `pinnedOut` when an anchor signs the chain but no entry of it names this issuer. A caller that gives no `admits`
 * gets an anchor that admits no leaf: the authority alone vouches for no one.
 */
async function checkChain(subtle, x5c, anchors, at, admits = () => false) {
  const fail = (leaf, detail) => ({ ok: false, anchored: false, anchorIndex: -1, leaf, detail });
  if (x5c.length > MAX_CHAIN) return fail(null, `x5c holds ${x5c.length} certificates (at most ${MAX_CHAIN})`);
  if (!x5c.every((c) => typeof c === 'string')) return fail(null, 'an entry of x5c is not a text (base64 DER)');
  // RFC 7515 4.1.6: each entry is the base64 of a DER certificate, in its one text (no white space, its padding).
  const ders = x5c.map(base64Bytes);
  if (ders.some((d) => d === null)) return fail(null, 'an entry of x5c is not the base64 of DER (the standard alphabet, its padding, no white space)');
  const certs = ders.map((d) => parseCertificate(d));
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
  // `anchors` is the caller's list as anchorsRead gave it, read once at the top of the check: an entry that could not
  // be read is null in its place, and is skipped. It is no fault of the chain that is checked.
  for (let a = 0; a < anchors.length; a += 1) {
    const anchor = anchors[a];
    if (anchor === null) continue;
    if (!sameBytes(last.issuerRaw, anchor.subjectRaw) || !maySignCertificates(anchor)) continue;
    // An anchor with a critical extension that this checker does not apply is no anchor here, as in the time stamp's
    // chain and on the issuer list (RFC 5280 4.2: a certificate with an unknown critical extension is refused).
    if (anchor.unknownCritical.length) continue;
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
/**
 * The names that may stand at the top level of a Business Key and of a Compliance Receipt as they are signed (OBT
 * Part 0 clause 9.1): the registered names and SD-JWT VC's, `_sd_alg`, and the claim of an attestation that they use
 * (`iss_reg_id`). Every other member is OBT's own, a member of `obt`: a key's `rev_id`, `business`, `facts`, `checked`;
 * a receipt's `replaces`, `rev_id`, `document`, `seller`, `buyer`, `made_by`, `decisions`, `withholding`, `checks`,
 * `report`, `assurance`, `code_lists` and the block of a country annex (`pt`). A list ALLOWS a name; the claim rules
 * say which ones a document must hold, and which members `obt` holds.
 */
export const KEY_TOP = Object.freeze(['iss', 'iss_reg_id', 'vct', 'vct#integrity', 'iat', 'nbf', 'exp', 'cnf', 'status', '_sd_alg']);
export const RECEIPT_TOP = Object.freeze(['iss', 'iss_reg_id', 'vct', 'vct#integrity', 'jti', 'iat', 'nbf', 'exp', 'status', '_sd_alg']);

/** A place of the claims as signed, in words: a member of `obt` by its path inside `obt`, as OBT's text names it. */
function placeWordsOf(path) {
  if (path.length === 0) return 'the top level';
  if (path[0] !== 'obt') return `\`${path.join('.')}\`, outside \`obt\``;
  if (path.length === 1) return '`obt` itself';
  // A member of `obt` that is named `obt` too is shown whole: `obt.seller` alone would read as the right place.
  return `\`${(path[1] === 'obt' ? path : path.slice(1)).join('.')}\``;
}

/** The day of a time in seconds, in words. A number that no calendar holds gives words too, never a throw. */
function dayWordsOf(seconds) {
  const at = new Date(seconds * 1000);
  return Number.isNaN(at.getTime()) ? 'a time that no calendar holds' : at.toISOString().slice(0, 10);
}

/**
 * Part 3 OBT-RCP-6.3-01 on a receipt as signed: "`seller.tax_id` and `buyer.tax_id` shall always be selectively
 * disclosable. `checks[].provenance` shall be when clause 5.7-09 says so. No other member shall be." So a digest sits
 * only in `obt.seller`, in `obt.buyer` and in an entry of `obt.checks`, and a disclosure places only `tax_id` in a
 * party and `provenance` in a check. The claim rules run after the disclosures are placed and cannot see this.
 * Without it, one sealed receipt could hold two disclosures of an amount, and show one amount to one checker and
 * another amount to the next. And a party's `tax_id` is never in the payload in clear ("shall always be"), as for a
 * key's hidden members. Whether a check's `provenance` must be hidden is 5.7-09's, which a checker cannot read from
 * the receipt. null when it holds.
 */
function receiptDisclosureProblemOf(payload, placed, sdPlaces) {
  const hides = (path) => {
    if (path[0] !== 'obt') return null;
    if (path.length === 2 && (path[1] === 'seller' || path[1] === 'buyer')) return 'tax_id';
    if (path.length === 3 && path[1] === 'checks' && Number.isInteger(path[2])) return 'provenance';
    return null;
  };
  for (const { path, kind } of sdPlaces) {
    if (kind !== 'object' || hides(path) === null) {
      return `a selectively disclosable ${kind === 'array' ? 'array element' : 'member'} at ${placeWordsOf(path)}, where a receipt has none (OBT-RCP-6.3-01)`;
    }
  }
  for (const { path, name } of placed) {
    if (name === null || hides(path) !== name) return `a disclosure of ${placeWordsOf([...path, name ?? '[]'])}, which a receipt never hides (OBT-RCP-6.3-01)`;
  }
  const own = isObject(payload) && isObject(payload.obt) ? payload.obt : {};
  for (const party of ['seller', 'buyer']) {
    if (isObject(own[party]) && Object.hasOwn(own[party], 'tax_id')) return `${party}.tax_id is in the payload in clear (OBT-RCP-6.3-01)`;
  }
  return null;
}

/**
 * How deep the claims of a key, a receipt or a permit may nest, each disclosure in its place: objects and lists, one
 * inside the other (the payload itself is 1). A document of OBT nests under ten deep. A deeper one is refused
 * (`bad_disclosure`), on every machine at the same depth (Part 0 clause 9.1). The body of a GOBL document has the same
 * limit (Part 3 clause 8.2 step 9).
 */
export const CLAIMS_MAX_DEPTH = 64;

/**
 * How many digests the signed payload itself holds: the entries of each `_sd` list and each `{"...": digest}` element
 * of a list, to the depth the claims may nest. Disclosures are not signed, so anyone can add some to a real receipt or
 * key. Neither nests one disclosure inside another (Part 1 OBT-KEY-6.2-02, Part 3 OBT-RCP-6.3-01), so each disclosure
 * a payload uses has its digest here: a count above it is refused before any is hashed or read.
 */
function payloadDigestCount(payload) {
  let count = 0;
  const open = [[payload, 1]];
  while (open.length) {
    const [node, depth] = open.pop();
    if (depth > CLAIMS_MAX_DEPTH) continue; // the walk in discloseClaims refuses it, in its own words
    if (Array.isArray(node)) {
      for (const el of node) {
        if (isObject(el) && Object.keys(el).length === 1 && Object.hasOwn(el, '...')) count += 1;
        else if (el !== null && typeof el === 'object') open.push([el, depth + 1]);
      }
    } else if (node !== null && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (k === '_sd' && Array.isArray(v)) count += v.length;
        else if (v !== null && typeof v === 'object') open.push([v, depth + 1]);
      }
    }
  }
  return count;
}

async function discloseClaims(subtle, payload, disclosures, hooks = {}) {
  const { onPlaced = null, onSd = null, noun = 'receipt' } = hooks;
  if (payload._sd_alg !== undefined && payload._sd_alg !== 'sha-256') throw new RangeError(`_sd_alg ${shownValue(payload._sd_alg)} is not sha-256`);
  const digests = payloadDigestCount(payload);
  if (disclosures.length > digests) throw new RangeError(`${disclosures.length} disclosures for ${digests} digests in the signed ${noun}: a disclosure is not referenced`);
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
  // The walk is a loop with its own list of what is open, not a function that calls itself: how deep a payload may
  // nest is this checker's own limit (CLAIMS_MAX_DEPTH), the same on every machine, never the size of the stack of
  // the program that called it. The order is that of the text: the members of an object, then its `_sd` digests.
  const walk = (root) => {
    let result;
    const open = [];
    const enter = (node, path, deliver) => {
      if (!Array.isArray(node) && !isObject(node)) { deliver(node); return; }
      if (open.length >= CLAIMS_MAX_DEPTH) throw new RangeError(`the claims nest deeper than ${CLAIMS_MAX_DEPTH} objects and lists`);
      if (Array.isArray(node)) { open.push({ list: true, node, path, out: [], i: 0, deliver }); return; }
      if (path.length > 0 && Object.hasOwn(node, '_sd_alg')) throw new RangeError('_sd_alg is not at the top of the payload');
      open.push({ list: false, node, path, out: {}, members: Object.entries(node).filter(([k]) => k !== '_sd' && k !== '_sd_alg'), i: 0, sd: null, j: 0, deliver });
    };
    enter(root, [], (value) => { result = value; });
    while (open.length > 0) {
      const at = open[open.length - 1];
      if (at.list) {
        if (at.i === at.node.length) { open.pop(); at.deliver(at.out); continue; }
        const item = at.node[at.i];
        at.i += 1;
        if (isObject(item) && Object.keys(item).length === 1 && Object.hasOwn(item, '...')) {
          once(item['...']);
          onSd?.(at.path, 'array');
          const parts = byDigest.get(item['...']);
          if (!parts) continue; // a decoy, or an element the holder kept hidden
          if (parts.length !== 2 || used.has(item['...'])) throw new RangeError('an array disclosure is malformed or used twice');
          used.add(item['...']);
          onPlaced?.(at.path, null);
          enter(parts[1], [...at.path, at.out.length], (value) => at.out.push(value));
        } else enter(item, [...at.path, at.out.length], (value) => at.out.push(value));
        continue;
      }
      if (at.i < at.members.length) {
        const [k, v] = at.members[at.i];
        at.i += 1;
        enter(v, [...at.path, k], (value) => put(at.out, k, value));
        continue;
      }
      if (at.sd === null) {
        if (!Object.hasOwn(at.node, '_sd')) { open.pop(); at.deliver(at.out); continue; }
        if (!Array.isArray(at.node._sd)) throw new RangeError('_sd is not an array');
        onSd?.(at.path, 'object');
        at.sd = at.node._sd;
      }
      if (at.j === at.sd.length) { open.pop(); at.deliver(at.out); continue; }
      const digest = at.sd[at.j];
      at.j += 1;
      once(digest);
      const parts = byDigest.get(digest);
      if (!parts) continue; // a decoy, or a member the holder kept hidden
      // The name of a member is a text (RFC 9901: [salt, name, value]). A name that is a list would be read as its
      // text, so `["tax_id"]` would stand as `tax_id`, and `["_sd"]` would pass the refusal of `_sd` below.
      if (parts.length !== 3 || typeof parts[1] !== 'string' || used.has(digest)) throw new RangeError('an object disclosure is malformed or used twice');
      const [, name, value] = parts;
      if (name === '_sd' || name === '...' || Object.prototype.hasOwnProperty.call(at.out, name)) throw new RangeError(`the disclosed member "${name}" is not allowed or already present`);
      used.add(digest);
      onPlaced?.(at.path, name);
      enter(value, [...at.path, name], (value2) => put(at.out, name, value2));
    }
    return result;
  };
  const claims = walk(payload);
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
 * vouch for the victim's receipts. Every anchored seal names an identifier (`admits`, 10-06), and an unknown issuer's
 * list is never fetched, so the same-key answer at the end is reached by no check today: it stays as the narrower answer
 * for a chain with no identity to compare. A list that the OBT standby key signed (9.6-03) asks it too, of the issuer's
 * seal that follows the standby certificate (standbyListOf). Answers null, or why not.
 */
function otherIssuerOf(listChain, receiptChain, iss, noun) {
  const a = listChain.leaf;
  const b = receiptChain.leaf;
  // With no identity to compare (no check reaches this today, see above), the same key.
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
 * Part 3 OBT-RCP-9.3-02: a status list token's `exp` at most this many seconds after its `iat`. Every reader of a status
 * list refuses a longer list, as it refuses a list with no `ttl` (9.3-01) and one whose `exp` is not after its `iat`
 * (Part 6 clause 6.2).
 */
export const STATUS_LIST_MAX_LIFE_S = 7200;
/** A receipt's or a key's status list is not read when its `iat` is more than this after the check: the room for two clocks. */
export const STATUS_LIST_MAX_AHEAD_S = 300;
/** A NumericDate that a calendar holds: a whole number of seconds from 0 to the last second of the year 9999. */
const isNumericDate = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 253402300799;

/**
 * May a receiver still rely on a status list that it read before? A list is relied on until its `exp`, and for at
 * most `ttl` seconds after the receiver read it: `ttl` is the signer's word on how long a change of the list (a
 * cancelled permit, a standing step that ended) may stay unseen by a receiver that keeps the list. So after a
 * cancel, a receiver refuses at the latest `ttl` seconds after its last read.
 * `list`: { exp, ttl }, as a check gives them (`statusListExp`, `statusListTtl`; `exp`, `ttl` of standingStatusAt).
 * `readAt`: when the receiver read the list; `now`: its clock; both NumericDates. A list with no `ttl` is not kept:
 * it counts only in the second in which it was read. A clock that went back gives no answer of "yes".
 */
export function statusListUsable(list, readAt, now) {
  const isDate = isNumericDate;
  if (!isDate(readAt) || !isDate(now)) throw new TypeError('readAt and now are NumericDates');
  if (!isObject(list) || !isDate(list.exp)) return false;
  if (now < readAt || now >= list.exp) return false;
  if (!Number.isSafeInteger(list.ttl) || list.ttl <= 0) return now === readAt;
  return now - readAt <= list.ttl;
}
/**
 * The header of each object an issuer seals is CLOSED: exactly these members, and no other. A receipt (Part 3
 * OBT-RCP-6.1-02 and 6.1-04), and a Business Key and an Agent Permit that an issuer issued, to which those rows
 * apply (Part 1 OBT-KEY-6.1-02, Part 2 OBT-PMT-6.1-02):
 */
export const SEALED_HEADER = Object.freeze(['alg', 'iat', 'typ', 'x5c']);
/** An issuer's status list token (Part 3 OBT-RCP-9.3-01 and 9.3-03): no `iat` in the header, the payload has it. */
export const STATUS_LIST_HEADER = Object.freeze(['alg', 'typ', 'x5c']);
/**
 * The object has exactly the members of the list, and no other: `names` in any order, each name once. A member
 * with a symbol for its name, a member that is not enumerable and a member the object inherits each count as a
 * member more. A value that is no object, and a list, have not.
 */
export function hasExactly(object, names) {
  if (object === null || typeof object !== 'object' || Array.isArray(object)) return false;
  if (!Array.isArray(names) || new Set(names).size !== names.length) return false;
  for (const name in object) if (!Object.hasOwn(object, name)) return false;
  return Reflect.ownKeys(object).length === names.length && names.every((name) => typeof name === 'string' && Object.hasOwn(object, name));
}

/** Part 1 OBT-KEY-9-03: a key of a stopped issuer is relied on for this many seconds after the stop, at most. */
export const KEY_STOPPED_WINDOW_S = 7 * 86400;
/**
 * The option `standby` (Part 3 clause 9.6, Part 5 OBT-REG-5-07: what `standbyAt` of ./issuer-list gives for `kind`),
 * read once: null when it is left out; else { key, stopped }: the standby key's SubjectPublicKeyInfo (or null: the
 * list names none), and each stopped issuer with its anchor read and its stop and `from` in seconds, the latest stop
 * first (Part 5 OBT-REG-5-07: a chain that reaches the anchors of two stops is held to the latest). A value of another
 * form is a TypeError, and so is one of the other kind (a key's stop names the facts of its last granted status, a
 * receipt's names none: a stop read by the wrong check would rely on what no service named), and one that states a
 * stop after `now` (standbyAt gives none: a stop that has not come turns off the rules of 9.6).
 */
function standbyRead(v, kind, now) {
  if (v === undefined || v === null) return null;
  const wrong = `standby is what standbyAt(list, '${kind}', now) of the issuer list gives: { kind: '${kind}', certificate: DER bytes or null, stopped: [{ organizationIdentifier, at (a Date), from (a Date, not after at), trustAnchor (DER bytes), policies${kind === 'key' ? ', facts' : ''} }] }; or it is left out`;
  if (!isObject(v) || v.kind !== kind || !(v.certificate === null || v.certificate instanceof Uint8Array) || !Array.isArray(v.stopped)) throw new TypeError(wrong);
  let key = null;
  if (v.certificate !== null) {
    try { key = parseCertificate(v.certificate).spki; } catch { throw new TypeError(`${wrong}: its certificate cannot be read`); }
  }
  const words = (x) => Array.isArray(x) && [...x].every((w) => typeof w === 'string');
  const isDate = (d) => Object.prototype.toString.call(d) === '[object Date]' && !Number.isNaN(d.getTime());
  const latest = now.getTime() + STATUS_LIST_MAX_AHEAD_S * 1000;
  const stopped = [...v.stopped].map((e) => {
    if (!isObject(e) || typeof e.organizationIdentifier !== 'string' || !isDate(e.at) || !isDate(e.from) || e.from > e.at
      || !(e.trustAnchor instanceof Uint8Array) || !words(e.policies) || !(kind === 'key' ? words(e.facts) : e.facts === undefined)
      || !(e.withdrawn === undefined || (Array.isArray(e.withdrawn) && e.withdrawn.every(isDate)))) throw new TypeError(wrong);
    if (e.at.getTime() > latest) throw new TypeError(`${wrong}: a stop dated after now (${e.at.toISOString()}) is none that standbyAt gives`);
    let anchor;
    try { anchor = parseCertificate(e.trustAnchor); } catch { throw new TypeError(`${wrong}: a trustAnchor cannot be read`); }
    return Object.freeze({
      id: e.organizationIdentifier, at: Math.floor(e.at.getTime() / 1000), from: e.from.getTime() / 1000, anchor, policies: [...e.policies],
      facts: kind === 'key' ? [...e.facts] : undefined, withdrawn: (e.withdrawn ?? []).map((d) => d.getTime() / 1000),
    });
  });
  // The latest stop first, so that every reader that asks which stop a chain reaches gets the latest of those it
  // reaches (Array.prototype.sort is stable: stops of one time keep the list's order).
  stopped.sort((a, b) => b.at - a.at);
  return Object.freeze({ key, stopped: Object.freeze(stopped) });
}
/** The options that `issuerList` takes the place of, for each kind: given beside it, a TypeError. */
const ISSUER_LIST_REPLACES = Object.freeze({
  receipt: Object.freeze(['trustAnchors', 'trustAnchorIssuers', 'trustAnchorPolicies', 'standby']),
  key: Object.freeze(['trustAnchors', 'trustAnchorIssuers', 'trustAnchorPolicies', 'trustAnchorFacts', 'standby']),
});
/**
 * The time stamps that this module read (readTimeStamp) and found trusted, each with its time in milliseconds, kept
 * when it was found trusted: only these give a time of anchors, and a later change to the stamp object moves nothing.
 */
const TRUSTED_STAMPS = new WeakMap();
/**
 * The one time that picks a set of trust anchors (Part 5 OBT-REG-5-05): a trusted time stamp's time, or `now`. A time
 * that the signed object states (its `iat`, or any other member) is never the time of the anchors: whoever holds the
 * seal key writes it, and so would pick the anchors that vouch for it. Only a stamp that this module read and found
 * trusted counts (TRUSTED_STAMPS), at the time kept then, and only while it is still `ok`; anything else, a stamp
 * that is no longer relied on included, gives `now`. Every reader of anchors asks this function: the receipt's chain,
 * the status step, the fetch gate of Part 3 OBT-RCP-7-11 and the withdrawal (6-04).
 */
function anchorTimeOf(stamp, now) {
  const kept = stamp !== null && typeof stamp === 'object' && stamp.ok === true ? TRUSTED_STAMPS.get(stamp) : undefined;
  return kept === undefined ? now : new Date(kept);
}
/**
 * The anchors that a check of `kind` reads, read once (Part 5 OBT-REG-5-05, 5-07, 6-04). With `issuerList` (the `list`
 * that readIssuerList of ./issuer-list answered), the checker takes every set itself, at the one time that
 * anchorTimeOf gives for `stamp` (a trusted time stamp, or null for now): the anchors that the list states granted then
 * (trustAnchorsAt), with their issuers, policies and facts; the withdrawals of the service that vouched for a chain
 * then (withdrawnAt); the stops at `now` (standbyAt); and the issuers listed at `now`. Without it, the anchors given
 * are read at every time, `standby` is as given, and the list's statuses are not known. Answers
 * { anchorsOf(stamp), standby, listedNow(id), withdrawalsOf(stamp, id, anchorDer) }: no member takes a time.
 * `issuerList` beside an option that it takes the place of, and a value that readIssuerList did not answer, are a
 * TypeError.
 */
function anchorSourceOf(options, kind, now) {
  const list = options.issuerList;
  if (list === undefined || list === null) {
    const given = { anchors: anchorsRead(options.trustAnchors, 'trustAnchors'), issuers: options.trustAnchorIssuers, policies: options.trustAnchorPolicies, facts: options.trustAnchorFacts };
    return { anchorsOf: () => given, standby: standbyRead(options.standby, kind, now), listedNow: () => false, withdrawalsOf: () => [], servicesNowOf: () => [] };
  }
  const beside = ISSUER_LIST_REPLACES[kind].filter((name) => options[name] !== undefined && options[name] !== null);
  if (beside.length > 0) throw new TypeError(`issuerList gives the trust anchors and the stops itself: leave out ${beside.join(', ')}`);
  let stops;
  try { stops = standbyAt(list, kind, now); } catch (err) {
    throw new TypeError(`issuerList is the \`list\` that readIssuerList answered: ${err.message}`);
  }
  const sets = new Map();
  const setAt = (t) => {
    const key = t.getTime();
    if (!sets.has(key)) {
      const a = trustAnchorsAt(list, t, kind, now);
      sets.set(key, {
        anchors: anchorsRead(a.trustAnchors, 'trustAnchors'), issuers: a.trustAnchorIssuers, policies: a.trustAnchorPolicies,
        facts: a.trustAnchorFacts, withdrawn: withdrawnAt(list, kind, t, now),
      });
    }
    return sets.get(key);
  };
  return {
    anchorsOf: (stamp) => setAt(anchorTimeOf(stamp, now)),
    standby: standbyRead(stops, kind, now),
    listedNow: (id) => setAt(now).issuers.some((ids) => ids.includes(id)),
    // The withdrawals, in seconds, of the service that vouched for a chain: its issuer, and the anchor that the chain
    // reached in that time's set.
    withdrawalsOf: (stamp, id, anchorDer) => {
      const w = setAt(anchorTimeOf(stamp, now)).withdrawn.find((x) => x.organizationIdentifier === id && sameBytes(x.certificate, anchorDer));
      return w === undefined ? [] : w.withdrawn.map((d) => d.getTime() / 1000);
    },
    // Each service of the issuer, of either kind, granted now or not, with its withdrawals up to now: the OBT host's
    // reading of an upload's signer (checkSignerNow, Part 3 OBT-RCP-9.5-02). Read at now only.
    servicesNowOf: (id) => servicesOf(list, id, now),
  };
}
/**
 * A chain against the anchors of stopped issuers (Part 5 OBT-REG-5-07): each issuer's last granted authority, with
 * its pin and its policies alone, at `at`. Answers what anchoredChainOf answers, and `stop`: the stopped issuer whose
 * anchor the chain reached; null when no stop is given.
 */
async function stoppedChainOf(subtle, x5c, stops, at) {
  if (stops.length === 0) return null;
  const got = await anchoredChainOf(subtle, x5c, stops.map((e) => e.anchor), stops.map((e) => [e.id]), stops.map((e) => ({ [e.id]: e.policies })), at);
  return { ...got, stop: got.ok && got.chain.anchored ? stops[got.chain.anchorIndex] : undefined };
}
/**
 * Part 5 OBT-REG-6-04: the organizationIdentifier of the issuer whose service vouched for `anchored`'s chain and was
 * withdrawn after the chain's seal certificate began, or null. A withdrawal says that the seal key may have been lost,
 * and maybe before it was found: a receipt or a key sealed by a certificate that began before it is never relied on
 * after it, with a time stamp or with none, while the withdrawal is the current status, after a stop that follows it,
 * and after a new grant. The rule reads the seal certificate, not the time stamp. A certificate that began after the
 * withdrawal is relied on: a key of before in it is not seen (Part 3 OBT-RCP-9.6-01 forbids a seal certificate
 * again for a key of the withdrawn service). The service that vouched: for a stopped issuer's chain, the
 * stop (its withdrawals, standbyAt); else the service of the chain's anchor at the time of the anchors (5-05).
 */
function withdrawnIssuerOf(anchored, stamp, source) {
  const chain = anchored.chain;
  if (!chain.anchored) return null;
  const id = nameValue(chain.leaf.subject, 'organizationIdentifier');
  const times = anchored.stop !== undefined && anchored.stop !== null ? anchored.stop.withdrawn : source.withdrawalsOf(stamp, id, chain.anchor.der);
  const from = chain.leaf.notBefore.getTime() / 1000;
  return times.some((t) => t > from) ? id : null;
}
/** The stops of one issuer (by its organizationIdentifier): the stopped issuers of `standby` that are it. */
const stopsOf = (standby, id) => (standby === null || typeof id !== 'string' ? [] : standby.stopped.filter((e) => e.id === id));
/**
 * Part 5 OBT-REG-5-07: an issuer that the list in hand states stopped is read only through its stop, never through the
 * anchors in hand (an issuers.json, or a list or anchors of an earlier time, such as those of a time stamp's time,
 * 5-05). A chain that anchors in hand anchor to such an issuer is answered as one that reaches no listed issuer, and
 * the stop's own reading (stoppedChainOf: the anchor, the policies and, for a key, the facts of the last granted
 * status; for a receipt only at a trusted time stamp's time in the granted run that ends at the stop) is the only one
 * left. `a` as anchoredChainOf answers; a chain that a stop anchors (`a.stop`) is kept.
 */
function notThroughStopped(a, standby, noun) {
  if (a === null || !a.ok || !a.chain.anchored || a.stop !== undefined || standby === null) return a;
  const stop = stopsOf(standby, a.issuer.id)[0]; // the latest (standbyRead)
  if (stop === undefined) return a;
  const after = noun === 'key'
    ? 'its keys are read only through the anchor, the policies and the facts of its last granted status (Part 5 OBT-REG-5-07, Part 1 OBT-KEY-9-03)'
    : 'its receipts chain to it only through a trusted time stamp in the granted run that ends at the stop, and against the anchor and the policies of its last granted status (Part 5 OBT-REG-5-07)';
  const detail = `the anchors in hand name this issuer, but the issuer list in hand states it stopped at ${isoOf(stop.at)}: ${after}`;
  return { ...a, chain: { ...a.chain, anchored: false, anchorIndex: -1, detail }, issuer: { ...a.issuer, anchored: false, anchorIndex: -1 } };
}
const isoOf = (seconds) => new Date(seconds * 1000).toISOString();
/** The value at `idx` of a list's `status_list`, of `bits` bits: { ok: true, value } or { ok: false, detail }. */
async function listValueOf(p, idx, bits, noun) {
  const list = p.status_list;
  if (!isObject(list) || list.bits !== bits || typeof list.lst !== 'string') return { ok: false, detail: `the status list is not ${bits} bit${bits === 1 ? '' : 's'} per entry` };
  const raw = await inflate(b64urlToBytes(list.lst));
  const bit = idx * bits;
  if (!Number.isInteger(idx) || idx < 0 || bit + bits > raw.length * 8) return { ok: false, detail: `the ${noun}'s index is outside the list` };
  return { ok: true, value: (raw[bit >> 3] >> (bit & 7)) & ((1 << bits) - 1) };
}
/**
 * Part 3 OBT-RCP-9.6-03: a list that the OBT standby key signed, for an issuer that has stopped. Its `x5c` is the
 * standby certificate, then the issuer's seal chain (9.6-05). The standby certificate (9.6-01) is no authority, its
 * keyUsage is digitalSignature alone, it names the seal as its issuer and the seal's key signed it, and it is valid at
 * the time of the stop. The seal chain reaches the issuer's last granted authority at the time of the stop, under
 * its pin and its policies, and is this credential's issuer (9.3-03). The seal's revocation is not read: it may expire
 * or be revoked once its issuer stopped, and a seal key lost is a withdrawal, which the issuer list states. The token's
 * own checks (9.3-01, 9.3-02) were made before.
 */
async function standbyListOf(subtle, jws, stops, receiptChain, iss, noun, idx, bits) {
  const x5c = jws.header.x5c;
  const refuse = (why) => ({ ok: false, detail: `the status list that the OBT standby key signed: ${why}` });
  if (x5c.length < 2) return refuse('its x5c holds the standby certificate alone, without the issuer\'s seal chain after it (Part 3 OBT-RCP-9.6-05)');
  let standby; let seal;
  try { standby = parseCertificate(base64Bytes(x5c[0])); seal = parseCertificate(base64Bytes(x5c[1])); } catch { return refuse('a certificate of its x5c cannot be read'); }
  // A fault that the checker has no words for refuses too: a new rule of the check never lets a certificate through.
  const fault = await standbyCertificateFault(standby, seal, subtle);
  if (fault === 'not_end_entity') return refuse('the standby certificate is a certification authority, has a keyUsage other than digitalSignature alone, or a critical extension that this checker does not read (Part 3 OBT-RCP-9.6-01)');
  if (fault === 'not_signed') return refuse('the standby certificate is not signed by the seal that follows it in x5c (Part 3 OBT-RCP-9.6-01)');
  if (fault !== null) return refuse(`the standby certificate fails a rule of Part 3 OBT-RCP-9.6-01 (${fault})`);
  let why = 'the issuer\'s seal chain does not reach the issuer list under this issuer as it was listed before its stop';
  for (const stop of stops) {
    const at = new Date(stop.at * 1000);
    if (jws.payload.iat < stop.at) { why = `it is dated ${isoOf(jws.payload.iat)}, before the issuer stopped (${at.toISOString()}): the standby key signs only for an issuer that has stopped (Part 3 OBT-RCP-9.6-05)`; continue; }
    if (at < standby.notBefore || at > standby.notAfter) { why = `the standby certificate is not valid at the time of the stop (${at.toISOString()})`; continue; }
    const listed = await stoppedChainOf(subtle, x5c.slice(1), [stop], at);
    if (!listed.ok) { why = `the issuer's seal chain: ${listed.detail}`; continue; }
    if (!listed.chain.anchored) continue;
    const other = otherIssuerOf(listed.chain, receiptChain, iss, noun);
    if (other) return refuse(other);
    if (!(await verifyEs256(subtle, standby, jws))) return refuse('the signature does not verify with the standby key');
    const read = await listValueOf(jws.payload, idx, bits, noun);
    if (!read.ok) return { ok: false, detail: read.detail };
    const p = jws.payload;
    return {
      ok: true, value: read.value, iat: p.iat, exp: p.exp, ttl: p.ttl, signerUnchecked: false, asOf: stop.at,
      detail: `read at ${isoOf(p.iat)}, signed by the OBT standby key: the issuer stopped at ${at.toISOString()}, and this is its last status (Part 3 OBT-RCP-9.6-02)`,
    };
  }
  return refuse(why);
}

/**
 * The value at `idx` of a status list token, after its own checks (Part 3 clause 9.3; Token Status List draft 20). The
 * list is relied on now, so its signer's revocation is read at now (OBT-CHK-5.3-03): a seal revoked since, or a renewed
 * seal that was revoked, never vouches for a list. Revoked: `signerRevoked`, and the list's answer is not used (the
 * status is not read: a receipt sealed before the revocation stays what its own steps make it). Not checked:
 * `signerUnchecked`. `source` is anchorSourceOf's answer: the list's chain is read against the anchors of now.
 */
async function readStatus(subtle, token, uri, idx, receiptChain, source, now, bits, noun, iss, options = {}, standby = null) {
  const anchorsNow = source.anchorsOf(null);
  const jws = decodeJws(asSent(token));
  if (jws.header.typ !== 'statuslist+jwt' || jws.header.alg !== 'ES256' || !Array.isArray(jws.header.x5c) || jws.header.x5c.length === 0) {
    return { ok: false, detail: 'the status list token\'s header is not statuslist+jwt, ES256, x5c' };
  }
  // Closed: a `crit`, an `iat`, a `kid` or a member of a later profile (`x5u`, `x5t#S256`) is a member more.
  if (!hasExactly(jws.header, STATUS_LIST_HEADER)) return { ok: false, detail: 'the status list token\'s header holds a member other than alg, typ and x5c' };
  const p = jws.payload;
  if (p.sub !== uri) return { ok: false, detail: 'the status list token is for another list (sub)' };
  if (typeof p.iat !== 'number' || typeof p.exp !== 'number') return { ok: false, detail: 'the status list token has no iat or no exp' };
  // iat and exp: whole numbers of seconds that a calendar holds (9.3-02), as a permit's list has them (Part 2
  // OBT-PMT-9-03). A fraction or a year past 9999 is no date: the list is refused, never read with a rounded time.
  if (!isNumericDate(p.iat) || !isNumericDate(p.exp)) return { ok: false, detail: 'the status list token\'s iat and exp are not both whole numbers from 0 to 253402300799 (9.3-02)' };
  // The token's times, read before the expiry and before the certificate, as the header is (9.3-01, 9.3-02): a list
  // that breaks one of these rules is a broken list, also when it has expired. `ttl` is how long a receiver may keep
  // the list after it read it (statusListUsable), so it is never more than the list's own life.
  if (!Number.isSafeInteger(p.ttl) || p.ttl <= 0) return { ok: false, detail: 'the status list token has no ttl that is a positive whole number (9.3-01)' };
  if (p.exp <= p.iat) return { ok: false, detail: 'the status list token\'s exp is not after its iat (9.3-02)' };
  if (p.exp - p.iat > STATUS_LIST_MAX_LIFE_S) return { ok: false, detail: 'the status list token\'s exp is more than two hours after its iat (9.3-02)' };
  if (p.ttl > p.exp - p.iat) return { ok: false, detail: 'the status list token\'s ttl is more than its life (exp minus iat): a receiver keeps a list no longer than the list lives (9.3-02)' };
  // An expired list is the issuer's list out of date, not a broken one: its answer is not read (9.3-02, 9.6-02), so the
  // receipt or key is not relied on until a current list is (8.2, Part 6 5.3-03). It is judged before its certificate:
  // a stopped issuer's last list outlives its seal, and an expired seal must not turn "not read" into "not valid". A
  // replayed or forged old list gains no more than a blocked fetch. RFC 7519 4.1.4: on or after `exp` a token is not
  // accepted (the host's rule too).
  if (p.exp * 1000 <= now.getTime()) {
    return { ok: true, expired: true, detail: `the status list token expired at ${new Date(p.exp * 1000).toISOString()}: its answer is not read` };
  }
  // A list dated after the check is not in force yet: its answer is not read, as an expired list's is not. A status
  // can come back (a hold that ended), so a list from a later time says nothing of the time of the check. Judged with
  // the expiry, before the certificate; 300 seconds is the room for two clocks.
  if (p.iat * 1000 > now.getTime() + STATUS_LIST_MAX_AHEAD_S * 1000) {
    return { ok: true, notYet: true, detail: `the status list token is dated ${new Date(p.iat * 1000).toISOString()}, after the time of the check: its answer is not read` };
  }
  // An issuer that has stopped (Part 3 clause 9.6, Part 5 OBT-REG-5-07): the issuer list in hand states it, and it
  // names the standby key. A list whose first certificate holds that key is the standby key's (9.6-03); it is read for
  // a stopped issuer only, and never for another.
  const stops = receiptChain.anchored ? stopsOf(standby, nameValue(receiptChain.leaf.subject, 'organizationIdentifier')) : [];
  let firstKey = null;
  try { firstKey = parseCertificate(base64Bytes(jws.header.x5c[0])).spki; } catch { firstKey = null; }
  if (standby !== null && standby.key !== null && firstKey !== null && sameBytes(firstKey, standby.key)) {
    if (stops.length === 0) return { ok: false, detail: `the status list is signed by the OBT standby key, and the issuer list in hand does not state this ${noun}'s issuer stopped (Part 3 OBT-RCP-9.6-03)` };
    return standbyListOf(subtle, jws, stops, receiptChain, iss, noun, idx, bits);
  }
  // The list's chain is checked as the credential's is (9.3-03: x5c as a receipt has), with the same issuer pins
  // (10-06). A list of an issuer on the OBT issuer list whose own chain does not reach it is refused: whoever holds a
  // stolen seal key could otherwise make a certificate for it under any authority and sign a list no CRL governs. An
  // issuer that has stopped is on the list no more: its own list reaches it as it was listed before the stop, and is
  // one it signed before the stop (9.6-06).
  const listed = stops.length > 0 ? await stoppedChainOf(subtle, jws.header.x5c, stops, now)
    : await anchoredChainOf(subtle, jws.header.x5c, anchorsNow.anchors, anchorsNow.issuers, anchorsNow.policies, now);
  if (!listed.ok) return { ok: false, detail: `the status list: ${listed.detail}` };
  const chain = listed.chain;
  const asOf = listed.stop === undefined ? null : listed.stop.at;
  if (asOf !== null && p.iat > asOf) return { ok: false, detail: `the status list is dated ${isoOf(p.iat)}, after its issuer stopped (${isoOf(asOf)}): an issuer that has stopped signs no list (Part 3 OBT-RCP-9.6-06)` };
  if (asOf !== null && chain.leaf.notBefore.getTime() / 1000 > asOf) return { ok: false, detail: `the status list's seal certificate begins ${chain.leaf.notBefore.toISOString()}, after its issuer stopped (${isoOf(asOf)}): an issuer that has stopped signs no list (Part 3 OBT-RCP-9.6-06)` };
  if (receiptChain.anchored && !chain.anchored) {
    return { ok: false, detail: `the status list's certificate does not reach the OBT issuer list under this ${noun}'s issuer (${chain.detail})` };
  }
  const other = otherIssuerOf(chain, receiptChain, iss, noun);
  if (other) return { ok: false, detail: other };
  if (!(await verifyEs256(subtle, chain.leaf, jws))) return { ok: false, detail: 'the status list token\'s signature does not verify' };
  // Part 5 OBT-REG-6-04: a list is a sealed object too. Its seal certificate began before a withdrawal of the service
  // that vouches for it: the key may be lost, so the list vouches for nothing, as a revoked signer's (9.3-04). Its
  // answer is not used; the credential stays what its own steps make it.
  const listWithdrawn = withdrawnIssuerOf(listed, null, source);
  if (listWithdrawn !== null) return { ok: true, signerRevoked: true, detail: `the status list's seal certificate began before a withdrawal of the service of ${listWithdrawn} that vouches for it (Part 5 OBT-REG-6-04); its answer is not used` };
  // A list whose chain reaches no listed authority: no CRL can say whether its signer was revoked (9.3-04).
  let signerUnchecked = !chain.anchored;
  if (chain.anchored) {
    const issuers = chain.certs.map((c, k) => chain.certs[k + 1] ?? chain.anchor);
    const rev = await revocationOf(subtle, chain.certs, issuers, now, now, options.revocationLists, options.fetchCrl, null, options[PARSED]);
    if (rev.ok === false) return { ok: true, signerRevoked: true, detail: `the status list's seal: ${rev.detail}; its answer is not used` };
    signerUnchecked = rev.ok !== true;
  }
  const read = await listValueOf(p, idx, bits, noun);
  if (!read.ok) return { ok: false, detail: read.detail };
  const signer = signerUnchecked ? '; whether its seal was revoked is not known' : '';
  const stopped = asOf === null ? '' : `; the issuer stopped at ${isoOf(asOf)}, and this is its last status (Part 3 OBT-RCP-9.6-02)`;
  return { ok: true, value: read.value, iat: p.iat, exp: p.exp, ttl: p.ttl, signerUnchecked, asOf, detail: `read at ${isoOf(p.iat)}${signer}${stopped}` };
}

/** GOBL's short rule for a body's digest (Part 3 clause 8.2 step 9 [i.3]): JSON with sorted keys, no spaces, UTF-8. */
export function goblShortCanonical(v) {
  // A body nests CLAIMS_MAX_DEPTH objects and lists deep at most: a deeper one is a RangeError here, at the same
  // depth on every machine, never when the stack of the program that called it is full.
  const text = (value, depth) => {
    if (!Array.isArray(value) && !isObject(value)) return JSON.stringify(value);
    if (depth > CLAIMS_MAX_DEPTH) throw new RangeError(`the body nests deeper than ${CLAIMS_MAX_DEPTH} objects and lists`);
    if (Array.isArray(value)) return `[${value.map((item) => text(item, depth + 1)).join(',')}]`;
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${text(value[k], depth + 1)}`).join(',')}}`;
  };
  return text(v, 1);
}

/**
 * Step 9: is the file in hand the document the receipt names? The file's SHA-256 against `file_sha256` (the PDF); an
 * e-invoice against `einvoices` (OBT-RCP-5.3-18, 5.3-19: the SHA-256 of its business document in Exclusive XML
 * Canonicalization, then its syntax, BT-24 and BT-23 against the entry that hash finds); a GOBL envelope against `gobl`
 * (Part 3 clause 8.2 step 9: the header's uuid and dig, and the body's digest by the short rule). The short rule is
 * right only for a body without null, unknown members, fractional numbers or control characters, so a body it does not
 * confirm is "not confirmed" (null), never a pass and never a failure; a header that names another document is a failure.
 */
export async function bindingOf(document, given, subtle = subtleOf()) {
  // The file in hand is the caller's own: what is no bytes is its fault, as every option that is not in its form.
  const bytes = fileBytesOf(given);
  if (bytes === null) throw new TypeError(NO_DOCUMENT);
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
      if (entry.syntax !== e.syntax) wrong.push(`it is ${e.syntax}, the receipt says ${saidOf(entry.syntax)}`);
      if (entry.specification !== e.specification) wrong.push(`its BT-24 is ${e.specification ?? 'absent'}, the receipt says ${saidOf(entry.specification)}`);
      if ((entry.process ?? null) !== e.process) wrong.push(`its BT-23 is ${e.process ?? 'absent'}, the receipt says ${saidOf(entry.process)}`);
      if (wrong.length) return { ok: false, code: 'einvoice_mismatch', detail: wrong.join('; ') };
      return { ok: true, code: 'ok', detail: `the e-invoice in hand is one the receipt names (einvoices, ${e.syntax})` };
    }
    if (/^\uFEFF?[ \t\r\n]*</.test(dec.decode(bytes.subarray(0, 64)))) {
      return { ok: false, code: 'xml_unreadable', detail: e.why };
    }
  }
  let env = null;
  // The envelope is read as I-JSON (RFC 7493), as every JSON text of OBT is: UTF-8 only, no byte order mark, no member
  // name twice. A file that is not I-JSON has no one body, so no one digest: a reader that keeps the first of two
  // `payable` members sees another amount than one that keeps the last. When such a file names this receipt, the
  // binding is not confirmed (clause 8.2 step 9), never that it holds.
  let notIJson = false;
  if (isObject(d.gobl)) {
    try { env = parseIJson(joseText.decode(bytes)); } catch {
      env = null;
      try { const loose = JSON.parse(dec.decode(bytes)); notIJson = isObject(loose) && isObject(loose.head) && loose.head.uuid === d.gobl.uuid; } catch { notIJson = false; }
    }
  }
  if (notIJson) {
    return { ok: null, code: 'gobl_unconfirmed', detail: 'the envelope names this receipt, but it is not I-JSON (a member name twice, bytes that are not UTF-8, or a byte order mark): it has no one body to confirm' };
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
  // A body that nests deeper than this checker reads is not confirmed here: an answer, never a throw.
  let body = null;
  try { body = goblShortCanonical(env.doc); } catch { body = null; }
  if (body === null || head.dig.alg !== 'sha256' || hex(await sha256(subtle, enc.encode(body))) !== head.dig.val) {
    return { ok: null, code: 'gobl_unconfirmed', detail: 'the envelope names this receipt, but its body\'s digest is not confirmed here: check it with a GOBL tool' };
  }
  return { ok: true, code: 'ok', detail: 'the GOBL body in hand is the one the receipt names (uuid, dig)' };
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
  // Closed: exactly typ, alg, x5c and iat. So a critical extension (`crit`, RFC 7515 4.1.11; OBT defines none) is
  // refused here, and so is a member of a later profile (`x5u`, `x5t#S256`) or a `kid`.
  if (!hasExactly(h, SEALED_HEADER)) return 'the header holds a member other than typ, alg, x5c and iat';
  return null;
}

/** RFC 5280 4.2.1.12: the purposes that make a certificate one for a website, a client or e-mail, and "any purpose". */
const NOT_A_SEAL_PURPOSES = Object.freeze({ '1.3.6.1.5.5.7.3.1': 'serverAuth', '1.3.6.1.5.5.7.3.2': 'clientAuth', '1.3.6.1.5.5.7.3.4': 'emailProtection', '2.5.29.37.0': 'anyExtendedKeyUsage' });
/**
 * Part 3 OBT-RCP-10-08: why a certificate is no seal of its issuer, or null. `named`: the certificate policy OIDs that
 * the service of this issuer under this authority names (Part 5 Table 3, `OBTSealPolicies`), or null when the checker
 * was given none. A seal holds one of them in its certificate policies, and its extended key usage, when it has one,
 * holds none of serverAuth, clientAuth, emailProtection and anyExtendedKeyUsage. So a website or e-mail certificate
 * that the same authority issued to the same company, whose key may sit on a web server, never seals.
 */
function sealFaultOf(leaf, named) {
  if (named === null) return 'the checker was given the certificate policies of no service of this issuer under it (trustAnchorPolicies): no certificate is known to be a seal (OBT-RCP-10-08)';
  // anyPolicy (2.5.29.32.0) names no policy: it never counts, also when a caller's own options name it.
  if (!Array.isArray(leaf.policies) || !leaf.policies.some((oid) => oid !== '2.5.29.32.0' && named.includes(oid))) return 'the certificate holds no certificate policy that the issuer\'s service names: it is no seal (OBT-RCP-10-08)';
  const purpose = (leaf.extKeyUsage ?? []).find((oid) => Object.hasOwn(NOT_A_SEAL_PURPOSES, oid));
  if (purpose !== undefined) return `the certificate may be used for ${NOT_A_SEAL_PURPOSES[purpose]} (extended key usage): it is no seal (OBT-RCP-10-08)`;
  return null;
}

/**
 * The chain from x5c to a trust anchor at `at`, with the list's pins (OBT-RCP-10-06: an authority on the list vouches only
 * for the issuers its entry names, not for every seal it signs), and the issuer it names.
 */
async function anchoredChainOf(subtle, x5c, anchors, anchorIssuers, anchorPolicies, at) {
  let chain;
  let notASeal = null;
  // An entry admits only a seal that names one of the issuers it names (10-06: "A checker shall report a chain to a
  // listed authority whose seal certificate names an identifier no entry of that authority names, or none, as 'signed
  // by an unknown issuer'"). An entry that names no issuer, and a checker that was given the issuers of no entry,
  // admit no seal: "the authority alone vouches for no one". A default that admits would take every certificate
  // that a listed authority ever signed, from a caller that gave the authorities alone.
  const admits = (a, leaf) => {
    const pins = Array.isArray(anchorIssuers) ? anchorIssuers[a] : undefined;
    if (!Array.isArray(pins)) return false;
    const sealId = nameValue(leaf.subject, 'organizationIdentifier');
    if (sealId === null || !pins.includes(sealId)) return false;
    // 10-08: "A seal certificate is an issuer's only when it is a seal". The policies are those of THIS issuer's
    // service under THIS authority: one issuer's policies never pass for another. A checker that was given the
    // policies of no service admits no seal, as with the pins.
    const ofAnchor = Array.isArray(anchorPolicies) ? anchorPolicies[a] : undefined;
    const named = isObject(ofAnchor) && Object.hasOwn(ofAnchor, sealId) && Array.isArray(ofAnchor[sealId]) ? ofAnchor[sealId] : null;
    const fault = sealFaultOf(leaf, named);
    if (fault !== null) { notASeal = fault; return false; }
    return true;
  };
  try {
    chain = await checkChain(subtle, x5c, anchors, at, admits);
  } catch (err) {
    return { ok: false, code: 'bad_certificate', detail: `a certificate cannot be read: ${err.message}` };
  }
  if (!chain.ok) return { ok: false, code: 'bad_chain', detail: chain.detail, expired: chain.expired === true };
  if (chain.pinnedOut) {
    const sealId = nameValue(chain.leaf.subject, 'organizationIdentifier');
    // The checker's own caller gave the authorities and the issuers of none (`trustAnchorIssuers`): say that, since no
    // seal can pass then and the fault is in the call, not in the seal.
    const namedAny = Array.isArray(anchorIssuers) && anchorIssuers.some((x) => Array.isArray(x));
    chain = { ...chain, detail: notASeal !== null ? `the chain reaches an authority on the OBT issuer list that names this issuer, but ${notASeal}` : namedAny
      ? `the chain reaches an authority on the OBT issuer list, but the list does not name this issuer under it (${sealId ?? 'no organizationIdentifier'})`
      : 'the chain reaches an authority on the OBT issuer list, but the checker was given the issuers of no authority (trustAnchorIssuers): an authority alone vouches for no one (OBT-RCP-10-06)' };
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
 * anchor, by its place, the organizationIdentifiers of the issuers the list names under it; OBT-RCP-10-06: a chain to a
 * listed authority whose seal names any other identifier, or none, is an unknown issuer; null or absent for an anchor,
 * or the option not given: that authority admits no seal), now (a Date), checkClaims
 * (claims => { ok, failures }: the rules of Annex A.1 and clause 5; they get the claims AS SIGNED, in their two levels,
 * and the claims pass only with `ok` true and no failure), typeMetadata (the bytes of the type metadata
 * file), fetchStatusList (uri => Promise<string>), document (the bytes of the file in hand), timeStamp (the bytes served
 * at `<address>/timestamp`), timeStampAnchors (DER certificates of the trusted time-stamp authorities), revocationLists
 * (DER CRLs a holder passes along) and fetchCrl (uri => Promise<Uint8Array>: a certificate's CRL distribution point;
 * OBT-RCP-10-07), subtle (WebCrypto).
 */
export async function checkReceipt(compact, options = {}) {
  // The file in hand is read once, here, and held to its form: what is no bytes is the caller's fault, said before
  // anything is read or fetched. A value that is false is "no file in hand".
  const givenFile = options.document;
  const fileInHand = givenFile ? fileBytesOf(givenFile) : undefined;
  if (fileInHand === null) throw new TypeError(NO_DOCUMENT);
  options = crlFetchOnce(options);
  const subtle = subtleOf(options.subtle);
  const now = nowOf(options);
  // The anchors of each time, read once: those that the issuer list in hand states (issuerList), or those given.
  const source = anchorSourceOf(options, 'receipt', now);
  const standby = source.standby; // Part 3 clause 9.6: the issuers that have stopped, and the standby key
  const steps = [];
  const step = (id, ok, code, detail) => { steps.push({ id, ok, code, detail }); return ok; };
  /** Part 3 OBT-RCP-9.6-02: the time of the stop, when the status was read for an issuer that has stopped (an ISO text). */
  let statusAsOf = null;
  const result = (verdict, extra = {}) => ({
    verdict, complete: steps.length === STEP_IDS.length && steps.every((s) => s.ok !== null), issuer: null, claims: null, status: null,
    statusListIat: null, statusListExp: null, statusListTtl: null, statusAsOf, timeStamp: null, steps, ...extra,
  });

  // 1. Parse the compact form; refuse a key binding JWT.
  let jws;
  let disclosures;
  let issuerJwt;
  try {
    const parts = asSent(compact).split('~');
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
  if (options.timeStamp) stamp = await readTimeStamp(options.timeStamp, { issuerJwt, anchors: options.timeStampAnchors ?? [], anchorsOption: 'timeStampAnchors', now, subtle });
  if (stamp?.ok === true) TRUSTED_STAMPS.set(stamp, stamp.genTime.getTime());
  let at = anchorTimeOf(stamp, now);
  // The receipt's chain with its certificates checked at `certTime`, against the anchors of the time that
  // anchorTimeOf gives for `by` (a trusted time stamp, or null: now). With an issuer list in hand: those it states.
  const chainOf = async (by, certTime) => { const set = source.anchorsOf(by); return anchoredChainOf(subtle, h.x5c, set.anchors, set.issuers, set.policies, certTime); };
  // Anchors in hand never vouch for an issuer that the list in hand states stopped (notThroughStopped).
  let anchored = notThroughStopped(await chainOf(stamp, at), standby, 'receipt');
  // An issuer that has stopped is on the list no more, and its receipt chains to it as it was listed before the stop
  // (Part 5 OBT-REG-6-04, 5-07): only at a trusted time stamp's time, and only in the granted run that ends at the stop,
  // under the anchor and the policies of its last granted status: from the start of that run to before the stop. A
  // stamp from before it (before the issuer was first listed, while it was withdrawn, or in an earlier run) chains to
  // no one. Without a stamp, the receipt's chain is checked now, after the stop: whoever holds the seal key of a
  // stopped issuer seals what it likes.
  if (stamp?.ok === true && standby !== null && anchored.ok && !anchored.chain.anchored) {
    const t = at.getTime() / 1000;
    const before = await stoppedChainOf(subtle, h.x5c, standby.stopped.filter((e) => e.from <= t && t < e.at), at);
    if (before !== null && before.ok && before.chain.anchored) anchored = before;
  }
  // The time stamp's own chain at the current time (OBT-RCP-7-11: no certificate of it revoked now), by the
  // CRLs of its authority (stampRevocationOf): a revocation that RFC 3161 clause 4 does not let the stamp outlive
  // (`stamp_revoked`: whoever holds the key of a revoked unit writes any genTime), or no CRL that shows that it is
  // not revoked now (`stamp_not_checked`). The stamp is then not relied on, and the chain is checked at the current
  // time, as with no stamp. It is never called broken: an honest receipt keeps its seal's own answer.
  // The check is made only for a receipt that a listed issuer's seal signed, its chain placed at the stamp's time:
  // the one case in which the stamp can make an answer `valid`. Any other receipt ends not valid or "unknown issuer"
  // with the stamp as it is, so no CRL is read and no address is asked for it (a receipt is public, and anyone gets
  // a true time stamp over any text). An address of the authority is asked only for a listed issuer's receipt: the
  // check without the stamp ends at a listed issuer too, or the issuer list in hand states the issuer stopped or listed
  // now. The answer can still end with no listed issuer (the stamp's unit revoked: the chain is then read now).
  const chainAtStatedTime = async () => {
    const stated = typeof jws.payload.iat === 'number' ? new Date(jws.payload.iat * 1000) : null;
    // The certificates at the stated time, the anchors of now (5-05): the receipt's own time never picks its anchors.
    return stated && Number.isFinite(stated.getTime()) && stated <= now ? notThroughStopped(await chainOf(null, stated), standby, 'receipt') : null;
  };
  let early = null; // the signature step when it is made here: { on (the chain it was made on), step }
  if (stamp?.ok === true && anchored.ok && anchored.chain.anchored) {
    early = { on: anchored, step: await signatureStepOf(subtle, jws, anchored.chain, anchored.issuer, 'receipt') };
  }
  if (early?.step.ok) {
    const current = notThroughStopped(await chainOf(null, now), standby, 'receipt');
    const fallback = current.ok ? current : current.expired ? await chainAtStatedTime() : null;
    // A stopped issuer's receipt (its chain reaches the list only as it was before the stop) is a listed issuer's too,
    // and so, with the issuer list in hand, is one whose issuer the list states listed now, under another authority or
    // other seal policies (a move or a change, Part 5 OBT-REG-6-03): Part 3 OBT-RCP-7-11.
    const mayFetch = Boolean(options.fetchCrl) && (Boolean(fallback?.ok && fallback.chain.anchored) || anchored.stop !== undefined
      || source.listedNow(nameValue(anchored.chain.leaf.subject, 'organizationIdentifier')));
    const undone = await stampRevocationOf(subtle, stamp.certificates, stamp.genTime, now, options.revocationLists, mayFetch ? options.fetchCrl : undefined, options[PARSED]);
    if (undone) {
      stamp = { ok: null, code: undone.code, detail: `${undone.detail}: the time stamp is not relied on, and the chain is checked at the current time` };
      at = anchorTimeOf(stamp, now);
      anchored = current;
    }
  }
  // A seal that expired since, with no trusted time stamp: the chain cannot be placed at the time it sealed, which is no
  // failure of the receipt (OBT-RCP-10-04). When the chain holds at the time the receipt states, the check is not made.
  let noTrustedTime = false;
  let expiredUnlisted = false;
  if (!anchored.ok && anchored.expired && stamp?.ok !== true) {
    const probe = await chainAtStatedTime();
    // The chain holds at that time. Reaching an anchor of now: not checked, give the stamp. Reaching none (an issuer
    // that is not listed now, a stopped one included: notThroughStopped): an unknown issuer, as with a seal that has
    // not expired, never a broken chain (10-04; Part 6 OBT-CHK-5.1-04). A checker given anchors that still name a
    // stopped issuer and one that holds only the list in hand answer the same.
    if (probe?.ok) { anchored = probe; noTrustedTime = probe.chain.anchored; expiredUnlisted = !probe.chain.anchored; }
  }
  if (!anchored.ok) { step('header', false, anchored.code, anchored.detail); return result('not_valid'); }
  const { chain, issuer } = anchored;
  if (noTrustedTime) {
    step('header', null, 'seal_expired', `the seal's certificate has expired; ${chain.detail} at the time the receipt states, which only a time stamp proves: give its time stamp`);
  } else step('header', chain.anchored, chain.anchored ? 'ok' : 'unknown_issuer', expiredUnlisted ? `the seal's certificate has expired; at the time the receipt states, ${chain.detail} of the current time (Part 5 OBT-REG-5-05)` : chain.detail);

  // 3. The signature, and `iss` bound by the certificate.
  const signed = early?.on === anchored ? early.step : await signatureStepOf(subtle, jws, chain, issuer, 'receipt');
  step('signature', signed.ok, signed.code, signed.detail);
  if (!signed.ok) return result('not_valid', { issuer });

  // 4. The time stamp (OBT-RCP-7-04), read before step 2.
  let timeStamp = null;
  let revokedUnproven = false;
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
    const rev = await revocationOf(subtle, chain.certs, issuers, at, now, options.revocationLists, options.fetchCrl, null, options[PARSED]);
    // With no trusted time stamp, the receipt's own `iat` is the only word on when it sealed. A revocation from before
    // that time (a key compromise counts from its invalidity date) leaves it not valid; one from after it says nothing
    // against a receipt sealed before it, which only a time stamp proves: not checked, never not valid (10-04, 10-07).
    const stated = typeof jws.payload.iat === 'number' ? jws.payload.iat * 1000 : NaN;
    if (rev.ok === false && stamp?.ok !== true && rev.since && Number.isFinite(stated) && rev.since.getTime() > stated) {
      step('revocation', null, 'revoked_time_unproven', `${rev.detail}; that is after the time the receipt states it was sealed (${new Date(stated).toISOString()}), and only a time stamp proves it sealed before: give its time stamp`);
      // The step is not failed: an honest receipt sealed before the revocation stands, and its time stamp shows it.
      // It is not relied on either: whoever holds a revoked key writes any `iat` it likes. So the verdict is
      // `do_not_rely`, never `valid`, until a trusted time stamp from before the revocation is in hand.
      revokedUnproven = true;
    } else if (noTrustedTime && rev.ok !== false) {
      // An expired seal with no time stamp: no CRL can show that it was NOT revoked when it sealed. A CRL that counts
      // still SHOWS a revocation (10-07, "Every CRL that counts may show a revocation"), so the lists are read above:
      // a revocation from before the stated time is not valid, one from after it is not relied on, as for a seal
      // that has not expired.
      step('revocation', null, 'not_run', 'the seal has expired and no time stamp says when it sealed: its revocation is checked at the time stamp\'s time');
    } else {
      step('revocation', rev.ok, rev.code, rev.detail);
      if (rev.ok === false) return result('not_valid', { issuer, timeStamp });
    }
  }

  // 5. The disclosures, then the claims against Annex A.1 and clause 5.
  let asSigned;
  const placed = [];
  const sdPlaces = [];
  try {
    asSigned = await discloseClaims(subtle, jws.payload, disclosures, {
      onPlaced: (path, name) => placed.push({ path, name }), onSd: (path, kind) => sdPlaces.push({ path, kind }),
    });
  } catch (err) {
    step('disclosures', false, 'bad_disclosure', err.message);
    return result('not_valid', { issuer, timeStamp });
  }
  const hidden = receiptDisclosureProblemOf(jws.payload, placed, sdPlaces);
  if (hidden) { step('disclosures', false, 'bad_disclosure', hidden); return result('not_valid', { issuer, timeStamp }); }
  step('disclosures', true, 'ok', `${disclosures.length} disclosure(s) match their digests`);
  // The rules take the claims as signed, in their two levels. `claims`, for the answer and for every step below, is
  // the same as ONE flat object; null for a receipt outside its two levels.
  const ruling = ruledClaims(asSigned, RECEIPT_TOP, options.checkClaims);
  const claims = ruling.claims;
  if (ruling.failures.length) { step('claims', false, 'bad_claims', ruling.failures.slice(0, 5).join('; ')); return result('not_valid', { issuer, claims, timeStamp }); }
  if (ruling.ruled) step('claims', true, 'ok', 'the claims follow Annex A.1, clause 5 and the country annex');
  else step('claims', null, 'not_run', 'no claims rules given');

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
  step('time', true, 'ok', `in force until ${dayWordsOf(claims.exp)}`);

  // 8. The status list.
  let status = null;
  let statusListIat = null;
  let statusListExp = null; // the `exp` and the `ttl` of the list that was read: how long a receiver may keep it (statusListUsable)
  let statusListTtl = null;
  const ref = isObject(claims.status) && isObject(claims.status.status_list) ? claims.status.status_list : null;
  if (!ref || typeof ref.uri !== 'string' || typeof ref.idx !== 'number') {
    step('status', false, 'no_status', 'the receipt names no status list');
    return result('not_valid', { issuer, claims, timeStamp });
  }
  // A checker reads no address that a credential of an unknown issuer names (Part 6 clause 5): the address is the word
  // of whoever made the credential, a list from it could not be trusted (its signer is not listed either), and the read
  // would tell that host who checks what. The step is not run; the verdict is `unknown_issuer` already. Part 5
  // OBT-REG-6-04: the service that vouches for the receipt withdrawn after its seal certificate began
  // (withdrawnIssuerOf: with a time stamp or with none, while the withdrawal is the current status, after a stop that
  // follows it, and after a new grant). No status of its receipts is read, and it is not relied on. The service, never
  // the whole entry: an issuer listed now under another authority keeps what it sealed there. Only the issuer list
  // shows it: a checker given the anchors of one time cannot.
  const withdrawnId = withdrawnIssuerOf(anchored, stamp, source);
  const withdrawn = withdrawnId !== null;
  if (!chain.anchored) step('status', null, 'not_run', 'the issuer is not on the OBT issuer list: the status list it names is not fetched');
  else if (withdrawn) step('status', false, 'issuer_withdrawn', `the issuer list in hand states the service of ${withdrawnId} that vouches for this receipt withdrawn after its seal certificate began: no status of its receipts is read, and they are not relied on (Part 5 OBT-REG-6-04)`);
  else if (options.fetchStatusList) {
    let token = null;
    try { token = await plainCall(options.fetchStatusList, ref.uri); } catch (err) {
      step('status', null, 'unreachable', `the status list could not be fetched: ${messageOf(err)}`);
    }
    if (typeof token !== 'string') {
      if (!steps.some((x) => x.id === 'status')) step('status', null, 'unreachable', 'the status list fetcher gave no token');
    } else {
      let read;
      try { read = await readStatus(subtle, token, ref.uri, ref.idx, chain, source, now, 4, 'receipt', typeof claims.iss === 'string' ? claims.iss : undefined, options, standby); } catch (err) {
        read = { ok: false, detail: `the status list cannot be read: ${err.message}` };
      }
      if (!read.ok) { step('status', false, 'bad_status_list', read.detail); return result('not_valid', { issuer, claims, timeStamp }); }
      if (read.signerRevoked) step('status', null, 'list_seal_revoked', read.detail);
      else if (read.expired) step('status', null, 'list_expired', read.detail);
      else if (read.notYet) step('status', null, 'list_not_yet', read.detail);
      else {
      // Part 3 clause 9.2: a reserved value is "do not rely".
      status = STATUS_WORDS[read.value] ?? 'unknown';
      statusListIat = read.iat; statusListExp = read.exp; statusListTtl = read.ttl;
      // A "valid" from a list whose signer's revocation could not be checked is not a passed check (9.3-04, 10-07).
      if (status === 'valid' && read.signerUnchecked) {
        // Not a passed check (9.3-04): the result names no status.
        step('status', null, 'list_seal_not_checked', `${status}, ${read.detail}`);
        status = null;
      } else {
        // Part 3 OBT-RCP-9.6-02: the issuer has stopped, so its status no longer changes: "valid as of the last list".
        if (read.asOf !== null) statusAsOf = isoOf(read.asOf);
        const passed = read.asOf !== null ? 'as_of_last_list' : 'ok';
        step('status', status === 'valid', status === 'valid' ? passed : `status_${status}`, `${status}, ${read.detail}`);
      }
      }
    }
  } else step('status', null, 'not_run', 'the status list was not fetched');

  // 9. The binding to the document in hand.
  if (fileInHand) {
    const b = await bindingOf(claims.document, fileInHand, subtle);
    step('binding', b.ok, b.code, b.detail);
    if (b.ok === false) return result('not_valid', { issuer, claims, status, statusListIat, statusListExp, statusListTtl, timeStamp });
  } else step('binding', null, 'not_run', 'no document given');

  if ((status && status !== 'valid') || withdrawn) return result('do_not_rely', { issuer, claims, status, statusListIat, statusListExp, statusListTtl, timeStamp });
  if (revokedUnproven) return result('do_not_rely', { issuer, claims, status, statusListIat, statusListExp, statusListTtl, timeStamp });
  // An expired seal with no trusted time stamp (the header step is `seal_expired`): the chain held at the time the
  // receipt states, and only the receipt says that time. Whoever holds the key of an expired seal writes any `iat`
  // inside its old validity, and an authority lists no revocation after the expiry. So the receipt is not relied on,
  // and it is never called not valid (10-04): an honest receipt has its time stamp (7-04), which places the chain.
  if (noTrustedTime) return result('do_not_rely', { issuer, claims, status, statusListIat, statusListExp, statusListTtl, timeStamp });
  // OBT-CHK-5.1-04: no claim rules, no type metadata, no status read or a revocation not checked is never `valid`. A
  // receipt of an unknown issuer stays `unknown_issuer`: its status is not fetched, and it is not relied on anyway.
  if (chain.anchored && unreadStepOf(steps, RECEIPT_MAY_NOT_RUN)) return result('do_not_rely', { issuer, claims, status, statusListIat, statusListExp, statusListTtl, timeStamp });
  return result(chain.anchored ? 'valid' : 'unknown_issuer', { issuer, claims, status, statusListIat, statusListExp, statusListTtl, timeStamp });
}

/** The steps of a Business Key's check (OBT Part 1 clause 8.2), in order. */
export const KEY_STEP_IDS = Object.freeze(['parse', 'header', 'signature', 'revocation', 'disclosures', 'claims', 'listed_facts', 'type', 'time', 'status', 'holder']);
/**
 * The places where this check does not read OBT-KEY-8-04 for a Business Key, each with its words. Beside an Agent
 * Permit, in a parts file, beside a standing deal step, in a copy of a note (Part 4 OBT-PRS-5.1-12, version 1 draft)
 * and as issued, in the issuer test (Part 6 OBT-CHK-7.5-06) the key carries no KB-JWT (Part 1 OBT-KEY-6.1-01). Beside a deal step 6.1-01 names no rule: the signature of
 * the step proves the key.
 */
export const KEY_BESIDE = Object.freeze({ step: 'beside a deal step', permit: 'beside an Agent Permit', part: 'in a parts file', standing_step: 'beside a standing deal step', copy: 'in a copy of a note', issued: 'as issued, in the issuer test' });
/**
 * The places of KEY_BESIDE where a key that carries a KB-JWT is refused at `parse` (`key_binding`): 6.1-01 says that
 * the key carries none there. Beside a deal step 6.1-01 has no such rule: a KB-JWT that is there is not read.
 */
export const KEY_BESIDE_NO_KB = Object.freeze(['permit', 'part', 'standing_step', 'copy', 'issued']);
/** OBT-KEY-6.2-01: the members a key may hide, each with its `checked` entry; no other member. */
const KEY_HIDDEN = { business: ['name', 'tax_id', 'vat_id', 'euid', 'lei'], facts: ['invoiced_net_at_least_eur', 'volume_period'] };
/** OBT-KEY-6.2-02: the digests of `business`, `facts` and `checked` in every key, hidden members and decoys together. */
const KEY_SD_COUNTS = { business: 7, facts: 4, checked: 9 };
/** OBT-KEY-8-04: a KB-JWT's `iat` within this many seconds of now. */
export const KEY_BINDING_MAX_AGE_S = 300;

/**
 * A key's chain at `now` (OBT-KEY-8-01): to the anchors in hand, or, for an issuer that has stopped (Part 1
 * OBT-KEY-9-03, Part 5 OBT-REG-5-07), to its last granted authority. Answers what anchoredChainOf answers, and `stop`:
 * the stopped issuer it reached that way, or null.
 */
async function keyChainOf(subtle, x5c, anchorsNow, standby, now) {
  const anchored = notThroughStopped(await anchoredChainOf(subtle, x5c, anchorsNow.anchors, anchorsNow.issuers, anchorsNow.policies, now), standby, 'key');
  if (standby !== null && anchored.ok && !anchored.chain.anchored) {
    const before = await stoppedChainOf(subtle, x5c, standby.stopped, now);
    if (before !== null && before.ok && before.chain.anchored) return before;
  }
  return { ...anchored, stop: null };
}
/**
 * Part 1 OBT-KEY-9-03: why a key of a stopped issuer is no longer relied on, or null. A key issued after the stop (by
 * its own `iat`, or by its seal certificate, `sealFrom`, which began after the stop: an issuer that has stopped issues
 * no key), and every key once KEY_STOPPED_WINDOW_S has passed since the stop.
 */
function stoppedKeyFault(stop, iat, now, sealFrom) {
  if (typeof iat !== 'number' || iat > stop.at) return `the key is dated ${typeof iat === 'number' ? isoOf(iat) : 'with no iat'}, after its issuer stopped (${isoOf(stop.at)}): an issuer that has stopped issues no key (OBT-KEY-9-03)`;
  if (sealFrom.getTime() / 1000 > stop.at) return `the key's seal certificate begins ${sealFrom.toISOString()}, after its issuer stopped (${isoOf(stop.at)}): it was sealed after the stop, and an issuer that has stopped issues no key (OBT-KEY-9-03)`;
  if (now.getTime() / 1000 >= stop.at + KEY_STOPPED_WINDOW_S) return `its issuer stopped at ${isoOf(stop.at)}, and ${KEY_STOPPED_WINDOW_S / 86400} days have passed since: no fact of the key is checked again (OBT-KEY-9-03)`;
  return null;
}

/**
 * OBT-KEY-6.4-01: a key's name, the same for every presentation: `obt-key:sha256:` and the SHA-256 of its issuer JWT's
 * signing input (its header and payload, before the second "."). Not of the signature: an ECDSA signature has a second
 * valid form (s and n - s), so a digest over it would give one key two names.
 */
export async function keyDigestOf(compact, subtle = subtleOf()) {
  // The text as sent (OBT-RCP-8.3-02): nothing is trimmed, so a text with white space before it has another name
  // than the key, and matches no key that a checker holds. The check of the key itself refuses such a text.
  if (typeof compact !== 'string') throw new TypeError('a key is a text: its digest is of the text that was sent');
  const issuerJwt = compact.split('~')[0];
  const signingInput = issuerJwt.split('.').slice(0, 2).join('.');
  return `obt-key:sha256:${bytesToB64url(await sha256(subtle, enc.encode(signingInput)))}`;
}

/**
 * Part 4 OBT-PRS-6-03: is this Business Key sealed by an issuer on the OBT issuer list? The first three steps of the
 * key's check (Part 1 clause 8.2), and no other: the compact form, the header and the chain from `x5c` to the list at
 * `now` (with the pins and the seal policies: OBT-RCP-10-06, 10-08), and the signature of the seal with the `iss`
 * that its certificate binds. It READS NO NETWORK: no revocation list, no status list. So a receiver asks it before
 * it spends a nonce on a call: a key that a caller made itself, or one that no listed issuer sealed, spends none.
 * Options: trustAnchors, trustAnchorIssuers, trustAnchorPolicies, standby, now, subtle (as checkKey takes them: a
 * receiver gives both the same `standby`, or checkCall finds that its two checks do not agree). It answers
 * { sealed: true, keyDigest, detail }, or { sealed: false, code, detail } with the code of the step that did not hold
 * (`malformed`, `bad_header`, `bad_certificate`, `bad_chain`, `unknown_issuer`, `bad_signature`, `iss_not_bound`). A
 * text from outside never makes it throw; an option that is no option of its form does.
 */
export async function keySealOf(compact, options = {}) {
  const subtle = subtleOf(options.subtle);
  const now = nowOf(options);
  const source = anchorSourceOf(options, 'key', now); // a key's chain is checked now (OBT-KEY-8-01)
  const no = (code, detail) => ({ sealed: false, code, detail });
  let jws;
  try {
    const parts = asSent(compact).split('~');
    if (parts.length < 2) throw new RangeError('an SD-JWT holds at least one "~"');
    jws = decodeJws(parts[0]);
  } catch (err) { return no('malformed', `not a key: ${err.message}`); }
  const shape = headerProblemOf(jws);
  if (shape) return no('bad_header', shape);
  const anchored = await keyChainOf(subtle, jws.header.x5c, source.anchorsOf(null), source.standby, now);
  if (!anchored.ok) return no(anchored.code, anchored.detail);
  if (!anchored.chain.anchored) return no('unknown_issuer', anchored.chain.detail);
  const signed = await signatureStepOf(subtle, jws, anchored.chain, anchored.issuer, 'key');
  if (!signed.ok) return no(signed.code, signed.detail);
  // Part 5 OBT-REG-6-04: a key whose seal certificate began before a withdrawal of the service that vouches for it.
  const withdrawnId = withdrawnIssuerOf(anchored, null, source);
  if (withdrawnId !== null) return no('issuer_withdrawn', `the issuer list in hand states the service of ${withdrawnId} that vouches for this key withdrawn after its seal certificate began (Part 5 OBT-REG-6-04)`);
  return { sealed: true, keyDigest: await keyDigestOf(compact, subtle), detail: anchored.chain.detail };
}

/** The steps of a key's check but `holder`, held at load: a later change of KEY_STEP_IDS changes no answer below. */
const KEY_STEPS_BUT_HOLDER = Object.freeze(KEY_STEP_IDS.filter((id) => id !== 'holder'));
const isStepEntry = (s) => s !== null && typeof s === 'object' && !Array.isArray(s);
/**
 * A caller's list of steps, read ONCE into plain entries (`id`, `ok`, `code`), by its indexes. The object a caller gives may
 * answer differently at each read (a getter, a Proxy, a list with its own `filter`), and the rules below read a
 * list more than once: they read this copy. It answers the copy, or the text of what is wrong: no list, a value in
 * it that is no step (a hole too), or a list that cannot be read.
 */
function stepEntriesOf(steps) {
  try {
    if (!Array.isArray(steps)) return 'it gives no list of steps';
    const copy = [];
    const length = steps.length;
    for (let i = 0; i < length; i += 1) {
      const s = steps[i];
      if (!isStepEntry(s)) return 'its list of steps holds a value that is no step';
      copy.push({ id: s.id, ok: s.ok, code: s.code });
    }
    return copy;
  } catch { return 'its list of steps cannot be read'; }
}
const notMadeIn = (list) => KEY_STEPS_BUT_HOLDER.filter((id) => { const of = list.filter((s) => s.id === id); return !(of.length === 1 && of[0].ok === true); });

/**
 * The steps of a key's check, but `holder`, that were not made (Part 1 clause 8.2): a step is made when it is in the
 * list exactly once, with `ok` true. A step that is there twice, or not at all, was not made. A value that is no
 * list of steps made none. One function for each reader that asks more of a key than its verdict: rule 5 of a part
 * (part.mjs), and keyCheckGaps below. `holder` is not asked: where these read a key, the key binding is not a step
 * of its check.
 */
export function keyStepsNotMade(steps) {
  const list = stepEntriesOf(steps);
  return notMadeIn(typeof list === 'string' ? [] : list);
}

/**
 * For a reader of a check's result (row (2) of a call, present.mjs): whether its steps show a step whose id and code
 * `codes` names (step id -> codes). The list is read once, as stepEntriesOf reads it; a list that cannot be read, and
 * an entry whose id or code is no text, show nothing.
 */
export function stepsShow(steps, codes) {
  const list = stepEntriesOf(steps);
  if (typeof list === 'string') return false;
  return list.some((s) => typeof s.id === 'string' && typeof s.code === 'string' && Object.hasOwn(codes, s.id) && codes[s.id].includes(s.code));
}

/**
 * For a reader of a key's check that says it is not complete (the anchor of a permit, permit.mjs; row (2) of a call,
 * present.mjs): what shows that more than the key binding was left out. An empty list: each step but `holder` was
 * made, and the list holds nothing more, but for one `holder` step that was not run or not compared (`ok` null).
 * Otherwise the list says what is wrong, in words for a detail: no steps given; a step that was not made; a `holder`
 * step that passed or failed (it is then not the step left out), or that is there twice; an entry that is no step
 * of Part 1 clause 8.2. So a result that says "not complete" and shows no reason for it is not relied on.
 */
export function keyCheckGaps(steps) {
  const list = stepEntriesOf(steps);
  if (typeof list === 'string') return [list];
  const notMade = notMadeIn(list);
  if (notMade.length > 0) return [`not made: ${notMade.join(', ')}`];
  const rest = list.filter((s) => !KEY_STEPS_BUT_HOLDER.includes(s.id));
  const holders = rest.filter((s) => s.id === 'holder');
  const gaps = [];
  if (holders.length > 1) gaps.push('the holder step is there more than once');
  else if (holders.length === 1 && holders[0].ok !== null) gaps.push('the holder step is not the step left out');
  if (rest.length > holders.length) gaps.push('an entry that is no step of clause 8.2');
  return gaps;
}

/**
 * OBT-KEY-6.2-01 and -02 on the signed payload, where each disclosure landed, and where every digest sits (disclosed
 * or not: a holder may withhold a disclosure, its digest is still there); null when they hold.
 */
function keyDisclosureProblemOf(payload, placed, sdPlaces) {
  // The groups that hold a key's digests (`business`, `facts`, `checked`) are members of `obt` (the naming rule): a
  // place of a digest is `obt.<group>`, one level down. `obt` itself, and the top level, hold none. A member's path
  // in the words below is relative to `obt`, as OBT's text names it.
  const groupOf = (path) => (path.length === 2 && path[0] === 'obt' ? path[1] : null);
  for (const { path, kind } of sdPlaces) {
    const group = groupOf(path);
    if (kind !== 'object' || group === null || !Object.hasOwn(KEY_SD_COUNTS, group)) {
      return `a selectively disclosable ${kind === 'array' ? 'array element' : 'member'} at ${placeWordsOf(path)}, where a key has none (OBT-KEY-6.2-01)`;
    }
  }
  // A key with no object `obt` holds no group, so no digest of a group: said in those words, not as a count.
  if (!isObject(payload.obt)) return 'the key has no object `obt`, which holds the groups with a key\'s digests: `business`, `facts`, `checked` (OBT-KEY-6.2-02)';
  const own = payload.obt;
  for (const [group, count] of Object.entries(KEY_SD_COUNTS)) {
    const sd = isObject(own[group]) ? own[group]._sd : undefined;
    if (!Array.isArray(sd) || sd.length !== count) return `${group} holds ${Array.isArray(sd) ? sd.length : 0} digests, not ${count} (OBT-KEY-6.2-02)`;
  }
  const mayHide = (path, name) => { const group = groupOf(path); return group !== null && name !== null && (
    (Object.hasOwn(KEY_HIDDEN, group) && KEY_HIDDEN[group].includes(name))
    || (group === 'checked' && Object.entries(KEY_HIDDEN).some(([g, ms]) => ms.some((m) => name === `${g}.${m}`)))); };
  for (const { path, name } of placed) {
    if (!mayHide(path, name)) return `a disclosure of ${placeWordsOf([...path, name ?? '[]'])}, which a key never hides (OBT-KEY-6.2-01)`;
  }
  for (const [group, members] of Object.entries(KEY_HIDDEN)) {
    for (const m of members) {
      if (isObject(own[group]) && Object.hasOwn(own[group], m)) return `${group}.${m} is in the payload in clear (OBT-KEY-6.2-01)`;
      if (isObject(own.checked) && Object.hasOwn(own.checked, `${group}.${m}`)) return `checked.${group}.${m} is in the payload in clear (OBT-KEY-6.2-01)`;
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
    if (by !== org) return `the check of ${member} names ${by === undefined ? 'no one' : typeof by === 'string' ? `"${by}"` : 'a value that is no text'}, not the certificate's organization (OBT-KEY-8-07)`;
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
 * OBT-KEY-8-05, 10-01: the claims with only the members of `business` and `facts` that `named` holds (by their path:
 * `business.tax_id`, `facts.vat_number_valid`), and the paths of the members taken out. A member taken out leaves with
 * its entry of `checked`. The claims given are not changed: the answer is a copy.
 */
function withoutUnlistedFacts(claims, named) {
  // A copy of the claims, of the three groups that this reader takes members out of, and no deeper: the claims come
  // from outside, and a copy of every level (structuredClone) of a deep member ends the check with a RangeError.
  const out = { ...claims };
  for (const group of ['business', 'facts', 'checked']) if (isObject(out[group])) out[group] = { ...out[group] };
  const factsNotListed = [];
  for (const group of ['business', 'facts']) {
    if (!isObject(out[group])) continue;
    for (const member of Object.keys(out[group])) {
      const path = `${group}.${member}`;
      if (named.includes(path)) continue;
      delete out[group][member];
      if (isObject(out.checked)) delete out.checked[path];
      factsNotListed.push(path);
    }
  }
  return { claims: out, factsNotListed };
}

/**
 * Checks one Business Key (OBT Part 1 clause 8.2). Options: those of checkReceipt that apply (trustAnchors,
 * trustAnchorIssuers, now, checkClaims - the key rules, packages/receipt-rules ./key-check -, typeMetadata - the key's -,
 * fetchStatusList, revocationLists, fetchCrl, subtle), and for a key shown with a KB-JWT (8-04): audience (this
 * checker) and nonce (its own); requireHolderBinding (true in an OpenID4VP presentation: a key with no KB-JWT is
 * refused, HAIP 1.0 clause 6.1.1.1). The chain is checked at the time of the check (8-01): a key carries no time stamp.
 * beside (one name of KEY_BESIDE): the key is in a place where 8-04 is not read. The holder step is then `not_run`,
 * and it does not make `complete` false: the check left out no step that the place asks for. A key that carries a
 * KB-JWT beside an Agent Permit, in a parts file, beside a standing deal step, in a copy of a note (Part 4
 * OBT-PRS-5.1-12, version 1 draft) or as issued, in the issuer test (Part 6 OBT-CHK-7.5-06) (KEY_BESIDE_NO_KB) is refused at
 * `parse`. Beside a deal step the form of a KB-JWT is read at `parse`, as for every key, and 8-04 is not applied
 * to it: its signature, its times, its `sd_hash`, its `aud` and its `nonce` are not read. Not with audience, nonce
 * or requireHolderBinding (a TypeError): these ask for 8-04.
 * trustAnchorFacts (OBT-KEY-8-05 and 10-01, Part 5 OBT-REG-5-05): for each of `trustAnchors`, by its place, an object that gives
 * for each issuer (its organizationIdentifier) the facts and identifiers that its service on the issuer list names
 * (`business.tax_id`, `facts.vat_number_valid`): what trustAnchorsAt gives for the kind `key` (issuerList.mjs). The
 * check relies on a member of `business` or `facts` only when the issuer's service names it: a member that it does
 * not name is taken out of the claims that the check gives back, with its entry of `checked`, and named in
 * `factsNotListed`; the step `listed_facts` then has the code `fact_not_listed`. The verdict does not move: the key's
 * other facts hold. Left out (the list in hand is `issuers.json`, which names no facts): every fact is covered, and
 * `factsNotListed` is empty. A value that is not in this form is a TypeError.
 */
export async function checkKey(compact, options = {}) {
  const beside = options.beside;
  if (beside !== undefined) {
    if (typeof beside !== 'string' || !Object.hasOwn(KEY_BESIDE, beside)) throw new TypeError(`beside is one of ${Object.keys(KEY_BESIDE).join(', ')}, or it is left out`);
    if (options.requireHolderBinding !== undefined || options.audience !== undefined || options.nonce !== undefined) {
      throw new TypeError('beside names a place where OBT-KEY-8-04 is not read: no audience, no nonce and no requireHolderBinding go with it');
    }
  }
  options = crlFetchOnce(options);
  const subtle = subtleOf(options.subtle);
  const now = nowOf(options);
  // A key's chain is checked now (OBT-KEY-8-01): the anchors of now, read once, those that the issuer list in hand
  // states (issuerList, with the facts that each service names) or those given.
  const source = anchorSourceOf(options, 'key', now);
  const anchorsNow = source.anchorsOf(null); // a key is checked now: its anchors are those of now
  const anchors = anchorsNow.anchors;
  const standby = source.standby; // Part 1 OBT-KEY-9-03: the issuers that have stopped, and the standby key
  const anchorFacts = anchorsNow.facts;
  if (anchorFacts !== undefined) {
    const facts = (x) => isObject(x) && Object.values(x).every((names) => Array.isArray(names) && [...names].every((n) => typeof n === 'string'));
    if (!Array.isArray(anchorFacts) || anchorFacts.length !== anchors.length || ![...anchorFacts].every(facts)) {
      throw new TypeError('trustAnchorFacts gives, for each of trustAnchors by its place, an object: for each issuer the names of the facts that its service names; or it is left out');
    }
  }
  const steps = [];
  const step = (id, ok, code, detail) => { steps.push({ id, ok, code, detail }); return ok; };
  let keyDigest = null;
  let holderBound = null;
  /** OBT-KEY-10-01: the members that the issuer's service does not name; null until the step `listed_facts` ran. */
  let factsNotListed = null;
  /** Part 1 OBT-KEY-9-03: the time of the stop, when the status was read for an issuer that has stopped (an ISO text). */
  let statusAsOf = null;
  const result = (verdict, extra = {}) => ({
    verdict, complete: steps.length === KEY_STEP_IDS.length && steps.every((s) => s.ok !== null || (beside !== undefined && s.id === 'holder')), issuer: null, claims: null,
    status: null, statusListIat: null, statusListExp: null, statusListTtl: null, statusAsOf, keyDigest, holderBound, factsNotListed, steps, ...extra,
  });

  // 1. The compact form, with its KB-JWT when the business shows it (OBT-KEY-6.1-01).
  let jws;
  let disclosures;
  let issuerJwt;
  let kbJws = null;
  try {
    const parts = asSent(compact).split('~');
    if (parts.length < 2) throw new RangeError('an SD-JWT holds at least one "~"');
    issuerJwt = parts[0];
    disclosures = parts.slice(1, -1);
    jws = decodeJws(issuerJwt);
    if (parts[parts.length - 1] !== '') {
      // 6.1-01: beside an Agent Permit, in a parts file, beside a standing deal step, in a copy of a note and as issued in the issuer test the key carries no KB-JWT.
      if (KEY_BESIDE_NO_KB.includes(beside)) { step('parse', false, 'key_binding', `the key carries a key binding JWT; a key ${KEY_BESIDE[beside]} carries none (OBT-KEY-6.1-01)`); return result('not_valid'); }
      kbJws = decodeJws(parts[parts.length - 1]);
    }
    step('parse', true, 'ok', `${disclosures.length} disclosure(s)${kbJws ? ', with a KB-JWT' : ''}`);
  } catch (err) {
    step('parse', false, 'malformed', `not a key: ${err.message}`);
    return result('not_valid');
  }
  keyDigest = await keyDigestOf(issuerJwt, subtle);

  // 2. The header and the chain from x5c to a trust anchor, at the time of the check.
  const shape = headerProblemOf(jws);
  if (shape) { step('header', false, 'bad_header', shape); return result('not_valid'); }
  const anchored = await keyChainOf(subtle, jws.header.x5c, anchorsNow, standby, now);
  if (!anchored.ok) { step('header', false, anchored.code, anchored.detail); return result('not_valid'); }
  const { chain, issuer } = anchored;
  // A stopped issuer's key: its chain reaches the issuer's last granted authority (OBT-KEY-9-03, Part 5 OBT-REG-5-07),
  // and only so: anchors in hand that still name a stopped issuer are not read for it (notThroughStopped).
  const keyStop = anchored.stop;
  const stoppedWords = anchored.stop === null ? '' : `, as it was listed before its issuer stopped at ${isoOf(anchored.stop.at)} (OBT-KEY-9-03)`;
  step('header', chain.anchored, chain.anchored ? 'ok' : 'unknown_issuer', `${chain.detail}${stoppedWords}`);

  // 3. The signature, and `iss` and `iss_reg_id` bound by the certificate (8-07).
  const signed = await signatureStepOf(subtle, jws, chain, issuer, 'key');
  step('signature', signed.ok, signed.code, signed.detail);
  if (!signed.ok) return result('not_valid', { issuer });

  // 3, revocation included (OBT-KEY-8-01; Part 3 OBT-RCP-10-07).
  let revocationUnread = false;
  if (!chain.anchored) step('revocation', null, 'not_run', 'the issuer is not on the OBT issuer list: no revocation to check');
  else {
    const issuers = chain.certs.map((c, k) => chain.certs[k + 1] ?? chain.anchor);
    const rev = await revocationOf(subtle, chain.certs, issuers, now, now, options.revocationLists, options.fetchCrl, null, options[PARSED]);
    step('revocation', rev.ok, rev.code, rev.detail);
    if (rev.ok === false) return result('not_valid', { issuer });
    revocationUnread = rev.ok !== true;
  }

  // 4. Each disclosure's digest, only the paths a key may hide, the fixed digest counts.
  let asSigned;
  const placed = [];
  const sdPlaces = [];
  try {
    asSigned = await discloseClaims(subtle, jws.payload, disclosures, {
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
  // The rules take the claims as signed, in their two levels. `claims`, for the answer and for every step below, is
  // the same as ONE flat object; null for a key outside its two levels.
  const ruling = ruledClaims(asSigned, KEY_TOP, options.checkClaims);
  let claims = ruling.claims;
  if (ruling.failures.length) { step('claims', false, 'bad_claims', ruling.failures.slice(0, 5).join('; ')); return result('not_valid', { issuer, claims }); }
  const ruled = ruling.ruled ? true : null;
  const by = evidenceByProblemOf(claims, issuer);
  if (by) { step('claims', false, 'by_not_issuer', by); return result('not_valid', { issuer, claims }); }
  step('claims', ruled, ruled ? 'ok' : 'not_run', ruled ? 'the claims follow Annex A.1, clause 5 and Annex A.3' : 'no claims rules given (each check names the certificate\'s organization)');

  // 5b. OBT-KEY-8-05, 10-01 (Part 5 OBT-REG-5-05): a fact is relied on only when the issuer's service on the list
  // names it. The other half of 8-05 (the fact's `as_of` against the checker's own policy) is the caller's.
  if (!chain.anchored) step('listed_facts', null, 'not_run', 'the issuer is not on the OBT issuer list: no service names its facts');
  else if (anchored.stop !== null && anchored.stop.facts !== undefined) {
    // A stopped issuer: the facts that its last granted status named (Part 5 OBT-REG-5-07).
    ({ claims, factsNotListed } = withoutUnlistedFacts(claims, [...anchored.stop.facts]));
    if (factsNotListed.length === 0) step('listed_facts', true, 'ok', 'the issuer\'s service on the list named each fact that the key states, before the issuer stopped');
    else step('listed_facts', true, 'fact_not_listed', `the issuer's service on the list did not name ${factsNotListed.join(', ')} before the issuer stopped: not relied on, and not in the claims that this check gives back (OBT-KEY-8-05, 10-01)`);
  } else if (anchorFacts === undefined || anchored.stop !== null) {
    factsNotListed = [];
    step('listed_facts', true, 'ok', 'the list in hand names no facts for its issuers (issuers.json): every fact of Annex A.3 is covered (OBT-KEY-8-05, 10-01)');
  } else {
    const ofAnchor = anchorFacts[issuer.anchorIndex];
    const named = typeof issuer.id === 'string' && Object.hasOwn(ofAnchor, issuer.id) ? [...ofAnchor[issuer.id]] : [];
    ({ claims, factsNotListed } = withoutUnlistedFacts(claims, named));
    if (factsNotListed.length === 0) step('listed_facts', true, 'ok', 'the issuer\'s service on the list names each fact that the key states');
    else step('listed_facts', true, 'fact_not_listed', `the issuer's service on the list does not name ${factsNotListed.join(', ')}: not relied on, and not in the claims that this check gives back (OBT-KEY-8-05, 10-01)`);
  }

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
  step('time', true, 'ok', `in force until ${dayWordsOf(claims.exp)}`);

  // 8. The status list: one bit per key (OBT-KEY-8-02, 9-01).
  let status = null;
  let statusListIat = null;
  let statusListExp = null; // the `exp` and the `ttl` of the list that was read: how long a receiver may keep it (statusListUsable)
  let statusListTtl = null;
  const ref = isObject(claims.status) && isObject(claims.status.status_list) ? claims.status.status_list : null;
  if (!ref || typeof ref.uri !== 'string' || typeof ref.idx !== 'number') {
    step('status', false, 'no_status', 'the key names no status list');
    return result('not_valid', { issuer, claims });
  }
  // A checker reads no address that a credential of an unknown issuer names (Part 6 clause 5): the address is the
  // word of whoever made the credential, a list from it could not be trusted (its signer is not listed either), and
  // the read would tell that host who checks what. The step is not run; the verdict is `unknown_issuer` already.
  const stoppedFault = keyStop === null ? null : stoppedKeyFault(keyStop, claims.iat, now, chain.leaf.notBefore);
  // Part 5 OBT-REG-6-04: the service that vouches for the key withdrawn after its seal certificate began
  // (withdrawnIssuerOf: while the withdrawal is the current status, after a stop that follows it, and after a new
  // grant). No status of its keys is read, and it is not relied on.
  const withdrawnId = withdrawnIssuerOf(anchored, null, source);
  if (!chain.anchored) step('status', null, 'not_run', 'the issuer is not on the OBT issuer list: the status list it names is not fetched');
  else if (withdrawnId !== null) step('status', false, 'issuer_withdrawn', `the issuer list in hand states the service of ${withdrawnId} that vouches for this key withdrawn after its seal certificate began: no status of its keys is read, and they are not relied on (Part 5 OBT-REG-6-04)`);
  // Part 1 OBT-KEY-9-03: no list is read for a key that a stopped issuer no longer vouches for.
  else if (stoppedFault !== null) step('status', false, 'issuer_stopped', stoppedFault);
  else if (options.fetchStatusList) {
    let token = null;
    try { token = await plainCall(options.fetchStatusList, ref.uri); } catch (err) {
      step('status', null, 'unreachable', `the status list could not be fetched: ${messageOf(err)}`);
    }
    if (typeof token !== 'string') {
      if (!steps.some((x) => x.id === 'status')) step('status', null, 'unreachable', 'the status list fetcher gave no token');
    } else {
      let read;
      try { read = await readStatus(subtle, token, ref.uri, ref.idx, chain, source, now, 1, 'key', typeof claims.iss === 'string' ? claims.iss : undefined, options, standby); } catch (err) {
        read = { ok: false, detail: `the status list cannot be read: ${err.message}` };
      }
      if (!read.ok) { step('status', false, 'bad_status_list', read.detail); return result('not_valid', { issuer, claims }); }
      if (read.signerRevoked) step('status', null, 'list_seal_revoked', read.detail);
      else if (read.expired) step('status', null, 'list_expired', read.detail);
      else if (read.notYet) step('status', null, 'list_not_yet', read.detail);
      else {
        status = read.value === 0 ? 'valid' : 'invalid';
        statusListIat = read.iat; statusListExp = read.exp; statusListTtl = read.ttl;
        if (read.signerUnchecked) revocationUnread = true;
        if (status === 'valid' && read.signerUnchecked) {
          step('status', null, 'list_seal_not_checked', `${status}, ${read.detail}`);
          status = null;
        } else {
          // Part 1 OBT-KEY-9-03: "valid as of the last list", within the window after the stop.
          if (read.asOf !== null) statusAsOf = isoOf(read.asOf);
          step('status', status === 'valid', status === 'valid' ? (read.asOf !== null ? 'as_of_last_list' : 'ok') : 'status_invalid', `${status}, ${read.detail}`);
        }
      }
    }
  } else step('status', null, 'not_run', 'the status list was not fetched');

  // 9. Who shows it: a KB-JWT (8-04); without one the key proves its facts, never who handed it (8.1).
  if (beside !== undefined) {
    // 8-04 is not read in this place. A KB-JWT that is there (beside a deal step only: see `parse`) is not applied:
    // it binds nobody, whoever signed it. So `holderBound` is null for it, never true.
    holderBound = kbJws ? null : false;
    step('holder', null, 'not_run', `OBT-KEY-8-04 is not read for a key ${KEY_BESIDE[beside]}${KEY_BESIDE_NO_KB.includes(beside) ? ' (OBT-KEY-6.1-01)' : ''}: the key proves its facts, not who handed it`);
  } else if (!kbJws) {
    holderBound = false;
    if (options.requireHolderBinding) { step('holder', false, 'no_key_binding', 'no KB-JWT: a key shown in OpenID4VP carries one (HAIP 1.0 clause 6.1.1.1)'); return result('not_valid', { issuer, claims, status, statusListIat, statusListExp, statusListTtl }); }
    step('holder', null, 'not_run', 'no KB-JWT: the key proves its facts, not who handed it (OBT Part 1 clause 8.1)');
  } else {
    const shown = `${[issuerJwt, ...disclosures].join('~')}~`;
    const bound = await holderBindingOf(subtle, kbJws, shown, claims.cnf, options, now);
    step('holder', bound.ok, bound.code, bound.detail);
    if (bound.ok === false) { holderBound = false; return result('not_valid', { issuer, claims, status, statusListIat, statusListExp, statusListTtl }); }
    holderBound = bound.ok === true ? true : null;
  }

  if ((status && status !== 'valid') || withdrawnId !== null) return result('do_not_rely', { issuer, claims, status, statusListIat, statusListExp, statusListTtl });
  // A key is relied on now, for what an agent does next: a status the checker did not read (not fetched, the list
  // unreachable, or signed by a revoked seal), or a seal or list signer whose revocation it could not check (a stolen
  // seal key signs the key AND its list: the CRL is the one control left), is never "valid" (Part 6 OBT-CHK-5.3-03).
  // Nor are claims or a type the checker did not check (OBT-CHK-5.1-04, as a receipt and an Agent Permit).
  if (chain.anchored && (status === null || revocationUnread || unreadStepOf(steps, KEY_MAY_NOT_RUN))) return result('do_not_rely', { issuer, claims, status, statusListIat, statusListExp, statusListTtl });
  return result(chain.anchored ? 'valid' : 'unknown_issuer', { issuer, claims, status, statusListIat, statusListExp, statusListTtl });
}
