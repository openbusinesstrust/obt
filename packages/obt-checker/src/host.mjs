// THE OBT HOST'S UPLOAD CHECK (OBT-RCP-9.5-02): the OBT host accepts an upload to an issuer's folder, with no password,
// when the token is signed by a key registered for that folder, whose certificate names the folder's issuer, whose
// chain reaches the OBT issuer list under that issuer's pin and whose certificate is not revoked now, its `sub` equals
// the URI it is uploaded to, its `iat` is newer than the copy it replaces, and its `exp` is in the future. It never
// changes a token.
//
// A pure function: the host's HTTP layer reads the body and the stored copy, calls acceptStatusListUpload, stores the
// body exactly as it came when the answer says "stored", and answers the HTTP status the answer names. No storage, no
// network, no clock of its own: everything is an argument, so any host (a function, a container, a CDN worker) wraps it.
//
// THE WRITE IS CONDITIONAL. A "stored" answer names the copy it replaces (`replaces`: the stored token it was checked
// against, or null for none). The host writes only while that is still the stored copy (an S3 `If-Match` on the ETag it
// read, a row update `where token = replaces`), and when it is not, it checks the upload again against the copy now
// stored. Two uploads at once can never let the older one land last over the newer one.
//
// One encoding per token: each of the three parts is the one canonical base64url text of its bytes (no padding, zero
// trailing bits). A copy with other text for the same bytes verifies too, so without this rule anyone holding the
// token before its upload could store such a copy first and make the issuer's own copy "not newer" (409).
//
// Beyond 9.5-02 it refuses, before a checker would, what Part 3 clause 9.3 forbids: a token that is not statuslist+jwt with x5c,
// ES256, `ttl`, the list's bits per entry (1 for a Business Key list, under `<folder>/keys/`: Part 1 OBT-KEY-9-01 and
// 9-02, and for a permit list, under `<folder>/permits/`: Part 2 OBT-PMT-9-02; 4 for a receipt list, anywhere else); `exp` more than two hours after `iat` (9.3-02); a list that does not inflate or is
// larger than the checker reads; a signing certificate not valid now. No list is stored under `<folder>/standby/`:
// that is where an issuer's standby certificates live (9.6-08).
//
// THE OBT STANDBY KEY (Part 3 clause 9.6). acceptStandbyCertificateUpload checks the upload of a standby certificate
// (9.6-08): the certificate of the standby key that an issuer's seal signs, kept for that seal key; only one for another
// standby key, or one that ends later, replaces it (anyone may upload). Once the issuer list states the issuer
// `stopped`, standbyCopyOf signs a fresh copy of the issuer's last list with the standby key (9.6-05): its values are
// the last list's, its x5c the stored standby certificate and then the last list's x5c. It signs none for a permit
// list (under permits/, Part 2 OBT-PMT-9-04) nor for a last list that a checker would not read. The host keeps the
// issuer's lists as they came, and serves the copies beside them. listsToKeep says which lists it keeps at an address,
// so that the newest list dated at or before a stop is kept even when the host learns of the stop late; standbyCopyOf
// takes that one, never an older one.
//
// A replay of the stored token is "unchanged" (idempotent), never an error; another token with an `iat` that is not
// newer is refused (409), so a stale copy can never replace a fresh one.

import { decodeJws, verifyEs256, inflate, bytesToB64url, b64urlToBytes, checkSignerNow, stoppedSealOf, hasExactly, STATUS_LIST_HEADER, STATUS_LIST_MAX_LIFE_S } from './index.mjs';
import { parseCertificate, nameValue, sameBytes, base64Bytes, toBase64 } from './x509.mjs';
import { standbyAt, nextUpdateOf, listIssueDateTimeOf, statedStopsOf } from './issuerList.mjs';
import { standbyCertificateFault } from './standbyCertificate.mjs';
import { subtleOf } from './webCrypto.mjs';

export const OBT_STATUS_BASE = 'https://openbusinesstrust.eu/status/';
/** A status list token is a few kilobytes; a body larger than this is refused before it is read. */
export const MAX_TOKEN_CHARS = 512 * 1024;
// A registered key is not enough: the signer's certificate must name the folder's issuer (its organizationIdentifier,
// so a stolen key certified under another identity cannot write here), its chain must reach the OBT issuer list under
// that issuer's pin, and its certificate must not be revoked now (Part 3 OBT-RCP-9.5-02). Removing a revoked key from
// the registry is the host operator's act (9.5-03); this check refuses the key whether or not it is still listed. When
// no CRL can be read the upload waits (503): never stored unchecked.
const COMPACT_JWS = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
/** An issuer's folder: lower-case letters, digits and hyphens, at most 63, starting with a letter or digit. */
const FOLDER = /^[a-z0-9][a-z0-9-]{0,62}$/;
/** A path segment under a folder: unreserved characters only, never "." or "..". */
const SEGMENT = /^[A-Za-z0-9_~-][A-Za-z0-9._~-]*$/;
/** OBT-RCP-9.3-02: `exp` at most two hours after `iat`. */
const MAX_LIFETIME_S = 2 * 3600;
const CLOCK_SKEW_S = 300;

/** The SHA-256 of a certificate's SubjectPublicKeyInfo, base64url: how a folder registers a key. */
export async function spkiSha256(certificateDer, subtle = subtleOf()) {
  const cert = parseCertificate(certificateDer);
  return bytesToB64url(new Uint8Array(await subtle.digest('SHA-256', cert.spki)));
}

/**
 * Bits per entry of the list at an upload address: 1 for a Business Key list (`<folder>/keys/...`, Part 1
 * OBT-KEY-9-01) and for a permit list (`<folder>/permits/...`, Part 2 OBT-PMT-9-02), else 4 (a receipt list).
 */
export function listBitsOf(uri, base = OBT_STATUS_BASE) {
  const segment = typeof uri === 'string' && uri.startsWith(base) ? uri.slice(base.length).split('/')[1] : undefined;
  return segment === 'keys' || segment === PERMITS_SEGMENT ? 1 : 4;
}
/**
 * The kinds of service of the issuer list whose seal may sign the list at an upload address (Part 5 OBT-REG-6-04):
 * the Business Key service for `<folder>/keys/`, the receipt service for any other list, and either for a permit list
 * (`<folder>/permits/`: the list has no service of permits, Part 2 OBT-PMT-9-02). The seal's chain reaches the anchors
 * of now of one of them, and checkSignerNow reads the withdrawals of each service of the issuer of these kinds whose
 * authority is on that chain (a certificate of it, the anchor it reaches, or, upward, the authority of a service of
 * the issuer whose key signed one of these), whatever its status now: never a service under another authority.
 */
const kindsOf = (uri, base) => {
  const segment = uri.slice(base.length).split('/')[1];
  return segment === 'keys' ? ['key'] : segment === PERMITS_SEGMENT ? ['receipt', 'key'] : ['receipt'];
};

/**
 * The folder of an upload address under `base`, or null when the address is not one the host serves: also when its
 * second segment is not `keys`, `permits` or `standby` but becomes one of them when its case is folded or the dots at
 * its end are dropped (RESERVED_SEGMENTS), and when it ends at one of them (`<folder>/keys`: lists live under it).
 */
export function folderOf(uri, base = OBT_STATUS_BASE) {
  if (typeof uri !== 'string' || !uri.startsWith(base) || /[?#]/.test(uri)) return null;
  const parts = uri.slice(base.length).split('/');
  if (parts.length < 2 || !FOLDER.test(parts[0])) return null;
  if (!parts.slice(1).every((p) => SEGMENT.test(p))) return null;
  const folded = parts[1].toLowerCase().replace(/\.+$/, '');
  // Lists live under `keys/` and `permits/` (Part 1 OBT-KEY-9-02, Part 2 OBT-PMT-9-02), never at `<folder>/keys`
  // itself: a store that keeps lists at `keys/1` cannot keep one at `keys` too.
  if (RESERVED_SEGMENTS.has(folded) && (folded !== parts[1] || parts.length === 2)) return null;
  return parts[0];
}

/**
 * What the host checks a signer against, or its own fault. With `issuerList` (the `list` that readIssuerList of
 * ./issuer-list answered), the signer's chain is read as a checker reads it, against the anchors of now, and so are the
 * withdrawals of the services of its issuer on its chain (checkSignerNow, at least a checker's reading), and `standby`
 * is the standby key that the list names now (standbyAt, which also refuses a value that readIssuerList did not
 * answer); an anchor option beside it, or such a value, is a TypeError (the host's own fault, at any upload), and a
 * list past its NextUpdate is { fault } (500: it gives no anchor, 5-02, and the host says so rather than "not listed"
 * to an honest issuer). Without it, the anchors given ({ fault } when they are no list: 500).
 */
function signerAnchorsOf({ issuerList, trustAnchors, trustAnchorIssuers, trustAnchorPolicies }, now) {
  if (issuerList === undefined || issuerList === null) {
    const fault = issuerListFault(trustAnchors, trustAnchorIssuers, trustAnchorPolicies);
    return fault ? { fault } : { options: { trustAnchors, trustAnchorIssuers, trustAnchorPolicies } };
  }
  const beside = Object.entries({ trustAnchors, trustAnchorIssuers, trustAnchorPolicies }).filter(([, v]) => v !== undefined && v !== null).map(([k]) => k);
  if (beside.length > 0) throw new TypeError(`issuerList gives the trust anchors itself: leave out ${beside.join(', ')}`);
  // The test of nowOf (basics.mjs): a Date of any realm, read by its tag; never the clock, as `now` is required here.
  if (Object.prototype.toString.call(now) !== '[object Date]' || Number.isNaN(now.getTime())) throw new TypeError('now is the current time (a Date): the host reads the OBT issuer list in hand at it');
  let standby;
  try { standby = standbyAt(issuerList, 'receipt', now).certificate; } catch (err) { throw new TypeError(`issuerList is the \`list\` that readIssuerList answered: ${err.message}`); }
  const nextUpdate = nextUpdateOf(issuerList);
  if (now.getTime() > nextUpdate.getTime()) return { fault: `the OBT issuer list in hand is past its NextUpdate (${nextUpdate.toISOString()}): it gives no anchor (Part 5 OBT-REG-5-02); read the next one` };
  return { options: { issuerList }, standby };
}
/** The host's own fault: the OBT issuer list that it was given is no list (500), or null. */
function issuerListFault(trustAnchors, trustAnchorIssuers, trustAnchorPolicies) {
  if (!Array.isArray(trustAnchors) || trustAnchors.length === 0) return 'the host was given no OBT issuer list';
  // The authorities with the issuers of none are no issuer list (10-06): no signer could be listed, and the fault is
  // the host's own, so it says 500 and not "not listed" to an honest issuer.
  if (!Array.isArray(trustAnchorIssuers) || !trustAnchorIssuers.some((x) => Array.isArray(x))) return 'the host was given the authorities of the OBT issuer list and the issuers of none (trustAnchorIssuers)';
  // The same for the certificate policies of the seals (10-08): with those of no service, no certificate is a seal.
  if (!Array.isArray(trustAnchorPolicies) || !trustAnchorPolicies.some((x) => x !== null && typeof x === 'object' && !Array.isArray(x))) return 'the host was given the OBT issuer list and the seal policies of no service (trustAnchorPolicies)';
  return null;
}
/** The signer's answer of checkSignerNow, as the host says it: null when it holds. */
function signerRefusal(signer) {
  if (signer.ok) return null;
  if (signer.code === 'revoked') return [403, 'key_revoked', `the signing certificate was revoked: ${signer.detail}`];
  // Part 3 OBT-RCP-9.5-03: a key that a seal certificate of a withdrawn service held leaves the registry; until the
  // operator takes it off, this check refuses each upload to an address of that service's kind signed by a seal
  // certificate that began before the withdrawal and whose chain has that service's authority on it (with issuerList).
  if (signer.code === 'withdrawn') return [403, 'issuer_withdrawn', `the host refuses this signer: ${signer.detail}`];
  if (signer.code === 'not_checked') return [503, 'revocation_not_checked', `whether the signing certificate was revoked could not be read: try again (${signer.detail})`];
  return [403, 'not_listed', `the signer's chain does not reach the OBT issuer list under this issuer: ${signer.detail}`];
}
/** The second segment under a folder that holds standby certificates, never a list (Part 3 OBT-RCP-9.6-08). */
const STANDBY_SEGMENT = 'standby';
/** The second segment under a folder that holds an issuer's permit lists (Part 2 OBT-PMT-9-02): never copied (9-04). */
const PERMITS_SEGMENT = 'permits';
/**
 * The second segments under a folder with a meaning of their own: `keys` (Part 1 OBT-KEY-9-02), `permits` and
 * `standby`. A second segment that is not `keys`, `permits` or `standby` but becomes one of them when its case is
 * folded or the dots at its end are dropped (`Keys`, `STANDBY`, `permits.`) is no address of the host (Part 3
 * OBT-RCP-9.5-02): a store that folds case, or drops those dots from a name, would keep its list where lists of another
 * kind, or standby certificates, live.
 */
const RESERVED_SEGMENTS = new Set(['keys', PERMITS_SEGMENT, STANDBY_SEGMENT]);
/** A key as the registry holds it: the base64url SHA-256 of a SubjectPublicKeyInfo (43 characters). */
const REGISTERED_KEY = /^[A-Za-z0-9_-]{43}$/;

/**
 * Checks one upload.
 *   uri: the address the token is uploaded to (and will be served at).
 *   body: the request body, as text, exactly as it came.
 *   registry: [{ folder, issuer, keys: [base64url SHA-256 of an SPKI] }] - the keys registered for each folder.
 *   current: the copy stored at `uri` now ({ token, iat }), or null.
 *   issuerList: the OBT issuer list in hand, the `list` that readIssuerList of ./issuer-list answered (the option to
 *     use): the signer is read against its anchors of now, withdrawals included (Part 3 OBT-RCP-9.5-02; 403
 *     issuer_withdrawn). Beside an anchor option, or a value that readIssuerList did not answer: a TypeError. Past its
 *     NextUpdate: 500 no_issuer_list.
 *   trustAnchors, trustAnchorIssuers, trustAnchorPolicies: without issuerList (all three required then), the OBT
 *     issuer list as a checker takes it: the authorities; for each, by its place, the issuers the list names under it
 *     (OBT-RCP-10-06); and { <organizationIdentifier>: the certificate policy OIDs of that issuer's seals }
 *     (OBT-RCP-10-08: the signer of an upload is a seal). They show no withdrawal.
 *   revocationLists, fetchCrl: CRLs the host holds, and how it fetches an authority's own.
 *   now: a Date. base: the host's status base. subtle: WebCrypto.
 * Answers { ok: true, outcome: 'stored' | 'unchanged', token, iat, exp, replaces? }
 *      or { ok: false, status: 400 | 403 | 409 | 413 | 422 | 500 | 503, code, detail }.
 */
export async function acceptStatusListUpload({
  uri, body, registry, current = null, now, base = OBT_STATUS_BASE, subtle = subtleOf(),
  issuerList, trustAnchors, trustAnchorIssuers, trustAnchorPolicies, revocationLists, fetchCrl,
}) {
  const refuse = (status, code, detail) => ({ ok: false, status, code, detail });
  const anchors = signerAnchorsOf({ issuerList, trustAnchors, trustAnchorIssuers, trustAnchorPolicies }, now);
  if (anchors.fault) return refuse(500, 'no_issuer_list', anchors.fault);
  if (typeof body !== 'string') return refuse(400, 'malformed', 'the body is not text');
  if (body.length > MAX_TOKEN_CHARS) return refuse(413, 'too_large', `the token is larger than ${MAX_TOKEN_CHARS} characters`);
  // "It shall never change a token": a body that is not exactly one compact JWS (a space, a line end) is refused,
  // never trimmed into one.
  if (!COMPACT_JWS.test(body)) return refuse(400, 'malformed', 'the body is not exactly one compact JWS');
  if (!body.split('.').every((part) => { try { return bytesToB64url(b64urlToBytes(part)) === part; } catch { return false; } })) {
    return refuse(400, 'malformed', 'a part of the token is not the canonical base64url text of its bytes');
  }
  const folder = folderOf(uri, base);
  if (!folder) return refuse(400, 'bad_uri', 'the address is not an issuer folder of this host');
  if (uri.slice(base.length).split('/')[1] === STANDBY_SEGMENT) return refuse(400, 'bad_uri', `the address is under ${folder}/${STANDBY_SEGMENT}/, where the host keeps standby certificates and no list (OBT-RCP-9.6-08)`);
  const entry = (registry ?? []).find((r) => r.folder === folder);
  if (!entry || !Array.isArray(entry.keys) || entry.keys.length === 0) return refuse(403, 'unknown_folder', `no key is registered for the folder ${folder}`);
  if (typeof entry.issuer !== 'string' || entry.issuer === '') return refuse(500, 'no_folder_issuer', `the registry names no issuer for the folder ${folder}`);

  let jws;
  try { jws = decodeJws(body); } catch (err) { return refuse(400, 'malformed', `the token cannot be read: ${err.message}`); }
  const h = jws.header;
  if (h.typ !== 'statuslist+jwt' || h.alg !== 'ES256' || !Array.isArray(h.x5c) || h.x5c.length === 0 || !h.x5c.every((c) => typeof c === 'string')) {
    return refuse(422, 'bad_header', 'the header is not typ statuslist+jwt, alg ES256, with x5c (OBT-RCP-9.3-01, 9.3-03)');
  }
  // Closed, as a checker reads it: the host stores no list that every checker refuses. It is a fault of the form,
  // so it is answered here, with the other faults of the header, before the signer is read.
  if (!hasExactly(h, STATUS_LIST_HEADER)) return refuse(422, 'bad_header', 'the header holds a member other than alg, typ and x5c (OBT-RCP-9.3-01, 9.3-03)');
  // x5c is read as a checker reads it (checkChain): each certificate the single base64 text of its bytes, padded.
  if (!h.x5c.every((c) => base64Bytes(c) !== null)) return refuse(422, 'bad_header', 'a certificate of x5c is not the base64 text of its bytes, with its padding (OBT-RCP-9.3-03)');
  // 9.5-02: a token whose times break 9.3-02 is refused, as each checker refuses it, before the signer is read: no
  // CRL is fetched for it, and the uploader is not told to try again a token that can never be stored.
  const p = jws.payload;
  if (!Number.isInteger(p.iat) || !Number.isInteger(p.exp) || !Number.isInteger(p.ttl) || p.ttl <= 0) {
    return refuse(422, 'bad_claims', 'the token needs iat, exp and a positive ttl, in whole seconds (OBT-RCP-9.3-01)');
  }
  const t = Math.floor(now.getTime() / 1000);
  if (p.exp <= t) return refuse(422, 'expired', 'the token has expired');
  if (p.iat > t + CLOCK_SKEW_S) return refuse(422, 'iat_in_future', 'the token is dated in the future');
  if (p.exp - p.iat > MAX_LIFETIME_S || p.exp <= p.iat) return refuse(422, 'exp_too_far', 'exp is not within two hours after iat (OBT-RCP-9.3-02)');
  // A checker refuses a list whose ttl is more than its life: a host that took it would publish a list that nobody reads.
  if (p.ttl > p.exp - p.iat) return refuse(422, 'bad_claims', 'ttl is more than exp minus iat: a receiver keeps a list no longer than the list lives (OBT-RCP-9.3-02)');
  let leaf;
  try { leaf = parseCertificate(base64Bytes(h.x5c[0])); } catch (err) {
    return refuse(422, 'bad_certificate', `the signing certificate cannot be read: ${err.message}`);
  }
  const key = bytesToB64url(new Uint8Array(await subtle.digest('SHA-256', leaf.spki)));
  if (!entry.keys.includes(key)) return refuse(403, 'key_not_registered', `the token is signed by a key not registered for the folder ${folder}`);
  const named = nameValue(leaf.subject, 'organizationIdentifier');
  if (named !== entry.issuer) return refuse(403, 'other_issuer', `the signing certificate names ${named ?? 'no organizationIdentifier'}, not the folder's issuer ${entry.issuer}`);
  if (now < leaf.notBefore || now > leaf.notAfter) return refuse(422, 'certificate_not_valid', 'the signing certificate is not valid now');
  const signerNo = signerRefusal(await checkSignerNow(h.x5c, { ...anchors.options, ...(anchors.options.issuerList ? { kinds: kindsOf(uri, base) } : {}), revocationLists, fetchCrl, now, subtle }));
  if (signerNo) return refuse(...signerNo);
  let verified = false;
  try { verified = await verifyEs256(subtle, leaf, jws); } catch { verified = false; }
  if (!verified) return refuse(403, 'bad_signature', 'the token\'s signature does not verify');

  if (p.sub !== uri) return refuse(422, 'wrong_sub', 'the token\'s sub is not the address it is uploaded to');
  const list = p.status_list;
  const bits = listBitsOf(uri, base);
  if (list === null || typeof list !== 'object' || list.bits !== bits || typeof list.lst !== 'string') {
    return refuse(422, 'bad_list', bits === 4
      ? 'the status list is not 4 bits per entry (OBT-RCP-9.3-01)'
      : uri.slice(base.length).split('/')[1] === PERMITS_SEGMENT
        ? 'a permit list (under permits/) is 1 bit per entry (OBT-PMT-9-02)'
        : 'a Business Key list (under keys/) is 1 bit per entry (OBT-KEY-9-01)');
  }
  try {
    const raw = await inflate(b64urlToBytes(list.lst));
    if (raw.length === 0) return refuse(422, 'bad_list', 'the status list is empty');
  } catch (err) {
    return refuse(422, 'bad_list', `the status list does not inflate: ${err.message}`);
  }

  if (current && current.token === body) return { ok: true, outcome: 'unchanged', token: body, iat: p.iat, exp: p.exp };
  // iat is in whole seconds: a list signed again within the same second is not newer. The issuer signs each list once
  // a run, so this never refuses a real update.
  if (current && !(p.iat > current.iat)) return refuse(409, 'not_newer', 'the token is not newer than the copy it would replace');
  return { ok: true, outcome: 'stored', token: body, iat: p.iat, exp: p.exp, replaces: current ? current.token : null };
}

/**
 * The folder and the key of a standby certificate's address (Part 3 OBT-RCP-9.6-08): `<base><folder>/standby/<k>`,
 * where `<k>` is the base64url SHA-256 of the seal key's SubjectPublicKeyInfo (spkiSha256). Null for another address.
 */
export function standbyAddressOf(uri, base = OBT_STATUS_BASE) {
  const folder = folderOf(uri, base);
  if (!folder) return null;
  const parts = uri.slice(base.length).split('/');
  if (parts.length !== 3 || parts[1] !== STANDBY_SEGMENT || !REGISTERED_KEY.test(parts[2])) return null;
  return { folder, key: parts[2] };
}

/** The host's words for a fault of a standby certificate against its seal (Part 3 OBT-RCP-9.6-01, standbyCertificateFault). */
const NOT_A_STANDBY_CERTIFICATE = Object.freeze({
  not_end_entity: 'the standby certificate is a certification authority, has a keyUsage other than digitalSignature alone, or a critical extension that the checker does not read (OBT-RCP-9.6-01)',
  not_signed: 'the standby certificate is not signed by the seal that follows it (OBT-RCP-9.6-01)',
});
/**
 * The host's words for what a standby certificate fails against its seal (the checker asks the same), or null. A fault
 * that it has no words for refuses too: a new rule of the check never lets a certificate through.
 */
const notAStandbyCertificate = async (standby, seal, subtle) => {
  const fault = await standbyCertificateFault(standby, seal, subtle);
  if (fault === null) return null;
  return NOT_A_STANDBY_CERTIFICATE[fault] ?? `the standby certificate fails a rule of OBT-RCP-9.6-01 (${fault})`;
};

/**
 * Checks one upload of a standby certificate (Part 3 OBT-RCP-9.6-08), as acceptStatusListUpload checks a list.
 *   uri: `<base><folder>/standby/<k>`, k the registered key of the seal that signed the standby certificate.
 *   body: the request body, as text: a JSON array of base64 DER certificates (with their padding), the standby
 *     certificate first, then the seal certificate and its chain (as x5c). The answer's `body` is what the host keeps:
 *     the same array as JSON with no white space.
 *   issuerList: as acceptStatusListUpload takes it (the option to use). The seal signs lists of both kinds, so it is
 *     read against the anchors of now of the receipt and the Business Key services, and the withdrawals of each of
 *     them whose authority is on its chain count (403 issuer_withdrawn), as for acceptStatusListUpload; the standby
 *     key is the one that the list names now (standbyAt). standbyCertificate beside it: a TypeError.
 *   standbyCertificate: without issuerList, the certificate (DER) that the issuer list in hand names as the standby
 *     key (standbyAt of ./issuer-list gives it), or null: the list names none.
 *   current: the body stored at `uri` now, or null. A new body replaces it only when its standby certificate ends
 *     later, holds another standby key, or the kept body cannot be read (409 not_newer otherwise).
 *   registry, now, base, subtle, trustAnchors, trustAnchorIssuers, trustAnchorPolicies, revocationLists, fetchCrl: as
 *     acceptStatusListUpload takes them (the anchor options without issuerList only). The seal is checked as a
 *     list's signer is (9.5-02), at `now`.
 * Answers { ok: true, outcome: 'stored' | 'unchanged', body, key, replaces? } or { ok: false, status, code, detail }.
 * A "stored" answer is written as a list's is: only while `replaces` is still the stored body (null: none).
 */
export async function acceptStandbyCertificateUpload({
  uri, body, registry, current = null, standbyCertificate, now, base = OBT_STATUS_BASE, subtle = subtleOf(),
  issuerList, trustAnchors, trustAnchorIssuers, trustAnchorPolicies, revocationLists, fetchCrl,
}) {
  const refuse = (status, code, detail) => ({ ok: false, status, code, detail });
  const anchors = signerAnchorsOf({ issuerList, trustAnchors, trustAnchorIssuers, trustAnchorPolicies }, now);
  if (anchors.fault) return refuse(500, 'no_issuer_list', anchors.fault);
  // With issuerList, the standby key is the one that the list names now (standbyAt), not an option beside it.
  if (anchors.options.issuerList) {
    if (standbyCertificate !== undefined) throw new TypeError('issuerList gives the standby key itself: leave out standbyCertificate');
    standbyCertificate = anchors.standby;
  }
  let listed = null;
  if (standbyCertificate !== null) {
    try { listed = parseCertificate(standbyCertificate); } catch { return refuse(500, 'no_issuer_list', 'the host was given a standby key of the issuer list that is no certificate (standbyCertificate: what standbyAt gives)'); }
  }
  if (typeof body !== 'string') return refuse(400, 'malformed', 'the body is not text');
  if (body.length > MAX_TOKEN_CHARS) return refuse(413, 'too_large', `the body is larger than ${MAX_TOKEN_CHARS} characters`);
  const where = standbyAddressOf(uri, base);
  if (!where) return refuse(400, 'bad_uri', 'the address is not a standby certificate\'s address of this host: <folder>/standby/<the base64url SHA-256 of the seal key> (OBT-RCP-9.6-08)');
  const entry = (registry ?? []).find((r) => r.folder === where.folder);
  if (!entry || !Array.isArray(entry.keys) || entry.keys.length === 0) return refuse(403, 'unknown_folder', `no key is registered for the folder ${where.folder}`);
  if (typeof entry.issuer !== 'string' || entry.issuer === '') return refuse(500, 'no_folder_issuer', `the registry names no issuer for the folder ${where.folder}`);
  if (!entry.keys.includes(where.key)) return refuse(403, 'key_not_registered', `the key of the address is not registered for the folder ${where.folder}`);
  // The body is a JSON array of base64 texts (RFC 8259: any white space between its members), and the host keeps it
  // in one form: the JSON text with no white space, each certificate in the one base64 text of its bytes (with its
  // padding). So one content is one body, whatever text the issuer's tool wrote.
  let x5c;
  try { x5c = JSON.parse(body); } catch { return refuse(400, 'malformed', 'the body is not JSON'); }
  if (!Array.isArray(x5c) || x5c.length < 2 || !x5c.every((c) => typeof c === 'string')) {
    return refuse(400, 'malformed', 'the body is not a JSON array of two or more base64 texts: the standby certificate, then the seal and its chain (OBT-RCP-9.6-08)');
  }
  const kept = JSON.stringify(x5c);
  const der = x5c.map((c) => base64Bytes(c));
  if (der.some((d) => d === null)) return refuse(400, 'malformed', 'a certificate of the body is not the one base64 text of its bytes');
  let standby; let seal;
  try { standby = parseCertificate(der[0]); seal = parseCertificate(der[1]); } catch (err) { return refuse(422, 'bad_certificate', `a certificate of the body cannot be read: ${err.message}`); }
  const sealKey = bytesToB64url(new Uint8Array(await subtle.digest('SHA-256', seal.spki)));
  if (sealKey !== where.key) return refuse(422, 'wrong_address', 'the seal that follows the standby certificate does not hold the key of the address');
  const named = nameValue(seal.subject, 'organizationIdentifier');
  if (named !== entry.issuer) return refuse(403, 'other_issuer', `the seal certificate names ${named ?? 'no organizationIdentifier'}, not the folder's issuer ${entry.issuer}`);
  if (now < seal.notBefore || now > seal.notAfter) return refuse(422, 'certificate_not_valid', 'the seal certificate is not valid now');
  // A seal signs the lists of either kind: with issuerList, the service whose authority its chain reaches vouches.
  const signerNo = signerRefusal(await checkSignerNow(x5c.slice(1), { ...anchors.options, ...(anchors.options.issuerList ? { kinds: ['receipt', 'key'] } : {}), revocationLists, fetchCrl, now, subtle }));
  if (signerNo) return refuse(...signerNo);
  const notStandby = await notAStandbyCertificate(standby, seal, subtle);
  if (notStandby) return refuse(422, 'not_a_standby_certificate', notStandby);
  if (listed === null) return refuse(409, 'no_standby_key', 'the issuer list in hand names no standby key (Part 5 Table 1, OBTStandbyKey)');
  if (!sameBytes(standby.spki, listed.spki)) return refuse(422, 'other_standby_key', 'the standby certificate holds another key than the one the issuer list in hand names as the standby key (OBT-RCP-9.6-08)');
  if (now < standby.notBefore || now > standby.notAfter || standby.notAfter < seal.notAfter) {
    return refuse(422, 'certificate_not_valid', 'the standby certificate is not valid now, or it ends before the seal certificate does (OBT-RCP-9.6-01)');
  }
  if (current === kept) return { ok: true, outcome: 'unchanged', body: kept, key: where.key };
  // One standby certificate per seal key, replaced only by one that ends later, or by one for another standby key (the
  // issuer list named a new one, 9.6-07): a body that anyone kept from before never puts back a certificate that ends
  // sooner (it would end before a later stop, and no copy would be signed then), and another text of the same
  // certificate (an ECDSA signature has two forms) changes nothing. A kept body that cannot be read is replaced.
  let before = null;
  try { before = typeof current === 'string' ? parseCertificate(base64Bytes(JSON.parse(current)[0])) : null; } catch { before = null; }
  if (before !== null && sameBytes(before.spki, standby.spki) && !(standby.notAfter > before.notAfter)) {
    return refuse(409, 'not_newer', 'the standby certificate kept for this seal key holds the same standby key and ends no sooner: it is replaced only by one that ends later, or by one for another standby key (OBT-RCP-9.6-08)');
  }
  return { ok: true, outcome: 'stored', body: kept, key: where.key, replaces: current };
}

/**
 * The status lists that the OBT host keeps at an address, of those it stored there (Part 3 OBT-RCP-9.6-05): so that,
 * whenever the issuer list states the issuer stopped, even a stop that the host learns of late, the newest list dated
 * at or before the stop is kept, or one with the same values. A status starts at the ListIssueDateTime of the first
 * issuer list that states it (Part 5 Table 3, OBT-REG-6-03), and the list operator dates no list before the list
 * before it (5-03): a stop that the issuer list in hand does not state starts at or after its ListIssueDateTime (L).
 * So it keeps: the newest list (the one the host serves); each list dated after L less 300 seconds (5-02's allowance
 * for clocks: an operator's clock that steps back within it costs no copy), and the newest dated at or before that
 * time; and the newest dated at or before each stop of the folder's issuer for the address's kind that the issuer
 * list states, whatever the time and the issuer's other services (statedStopsOf). A copy holds the values of a list
 * (its sub, ttl, status_list and life, and its x5c) and no time of it (a checker reads its status as of the stop): of
 * a run of lists, one after the other, whose values are the same text, it keeps only the first (and the newest),
 * which gives the copy that each of the run dated at or before the stop gives. It keeps every list when the issuer
 * list is past its NextUpdate or the registry names no issuer for the folder: it drops no list on facts that it cannot
 * read. At a permit list's address (no copy is signed, Part 2 OBT-PMT-9-04), only the newest.
 *   uri: the address. lists: the tokens stored there, in any order, as acceptStatusListUpload stored them.
 *   issuerList: as readIssuerList of ./issuer-list read it. registry, now, base: as above.
 * Answers the tokens to keep, in the order given. An address that is not a list's, lists that are not an array of text,
 * a token that is no JWS for the address with an iat and an exp in whole seconds, two with the same iat (the host
 * stores a list only when it is newer than the one before, 409 not_newer), an issuer list that readIssuerList did not
 * read, or a `now` that is no Date holding a time: a TypeError (the host's own fault).
 */
export function listsToKeep({ uri, lists, issuerList, registry, now, base = OBT_STATUS_BASE }) {
  const folder = typeof uri === 'string' ? folderOf(uri, base) : null;
  const segment = folder ? uri.slice(base.length).split('/')[1] : null;
  if (!folder || segment === STANDBY_SEGMENT) throw new TypeError('uri is the address of a list of this host');
  // The test of nowOf (basics.mjs): a Date of any realm, read by its tag; never the clock, as `now` is required here.
  if (Object.prototype.toString.call(now) !== '[object Date]' || Number.isNaN(now.getTime())) throw new TypeError('now is the current time (a Date): the host reads the OBT issuer list in hand at it');
  if (!Array.isArray(lists) || !lists.every((t) => typeof t === 'string')) throw new TypeError('lists are the tokens stored at the address (text)');
  const read = lists.map((token, i) => {
    let jws;
    try { jws = decodeJws(token); } catch (err) { throw new TypeError(`lists[${i}] is no status list: ${err.message}`); }
    const p = jws.payload;
    if (p.sub !== uri || !Number.isSafeInteger(p.iat) || !Number.isSafeInteger(p.exp)) throw new TypeError(`lists[${i}] is no status list for ${uri} with an iat and an exp in whole seconds`);
    // What a copy holds of the list (9.6-05): its values, its life and its chain, as exact text; no time of it.
    return { i, j: 0, iat: p.iat, values: JSON.stringify([jws.header.x5c ?? null, p.status_list ?? null, p.ttl ?? null, p.exp - p.iat]) };
  });
  const byIat = [...read].sort((a, b) => a.iat - b.iat);
  byIat.forEach((r, j) => { r.j = j; });
  if (byIat.some((r, j) => j > 0 && r.iat === byIat[j - 1].iat)) throw new TypeError('two of the lists have the same iat: the host stores a list only when it is newer than the one before');
  const issued = Math.floor(listIssueDateTimeOf(issuerList).getTime() / 1000);
  const nextUpdate = nextUpdateOf(issuerList);
  if (byIat.length === 0) return [];
  const newest = byIat[byIat.length - 1];
  if (segment === PERMITS_SEGMENT) return [lists[newest.i]];
  const entry = (Array.isArray(registry) ? registry : []).find((r) => r.folder === folder);
  if (!entry || typeof entry.issuer !== 'string' || entry.issuer === '' || now.getTime() > nextUpdate.getTime()) return lists.slice();
  const kind = listBitsOf(uri, base) === 1 ? 'key' : 'receipt';
  const from = issued - CLOCK_SKEW_S;
  const stops = statedStopsOf(issuerList, entry.issuer, kind).map((d) => Math.floor(d.getTime() / 1000));
  const needed = new Set([newest]);
  for (const r of byIat) if (r.iat > from) needed.add(r);
  for (const t of [from, ...stops]) {
    const before = byIat.filter((r) => r.iat <= t).pop();
    if (before !== undefined) needed.add(before);
  }
  // Of each run of lists with the same values, the first: it gives the copy that each of the run gives.
  const first = [];
  byIat.forEach((r, j) => { first[j] = j > 0 && r.values === byIat[j - 1].values ? first[j - 1] : r; });
  const keep = new Set([newest.i, ...[...needed].map((r) => first[r.j].i)]);
  return lists.filter((_, i) => keep.has(i));
}

/**
 * A fresh copy of the last list of an issuer that has stopped, signed with the OBT standby key (Part 3
 * OBT-RCP-9.6-05). Its list is the issuer's newest list at the address dated at or before the issuer's latest stop for
 * the kind, of those the host kept (listsToKeep), never an older one: a newer list can change a status (a receipt
 * revoked after the older list would read valid again). The values (`sub`, `ttl`, `status_list`) are that list's;
 * `iat` is now, and `exp` keeps the list's life (exp minus iat); x5c is the standby certificate that the list's seal
 * signed, then the list's x5c. It refuses, and signs nothing, unless: the address is a receipt or key list's (a
 * permit's list, under `permits/`, is never copied: Part 2 OBT-PMT-9-04); the issuer list names a standby key and
 * states the issuer stopped for the kind of the address; the list is one that the issuer's seal signed, of the bits of
 * that kind, and its seal chain reaches the anchor of one of the issuer's stops at the time of that stop, as a checker
 * reads a copy (9.6-03 (c), stoppedSealOf); the list is dated at or before that stop (9.6-06); and a standby
 * certificate of that seal for the named key, valid at the stop, is kept (9.6-08). It checks the copy with the standby
 * certificate before it answers. When the list that it takes fails a check, there is no copy: it never takes an older
 * one. No list kept dated at or before the stop, a kept list that cannot be read, or two with the same iat:
 * bad_last_list.
 *   uri: the list's address. last: the issuer's lists kept at that address, as they came (text, in any order), or one.
 *   certificates: the bodies kept under `<folder>/standby/`, by the key of their address ({ [k]: body }).
 *   standbyKey: the private key of the standby key (ECDSA P-256, may sign).
 *   list: the OBT issuer list, as readIssuerList of ./issuer-list read it. registry, now, base, subtle: as above.
 * Answers { ok: true, token, iat, exp, listIat } (listIat: the iat of the issuer's list that the copy holds) or
 * { ok: false, code, detail }. A `list` that readIssuerList did not read, or a `now` that is no Date holding a time, is
 * a TypeError (the host's own fault); nothing else that it is given makes it throw.
 */
export async function standbyCopyOf({ uri, last, certificates, standbyKey, list, registry, now, base = OBT_STATUS_BASE, subtle = subtleOf() }) {
  // Before any answer: a copy is never answered on the host's clock, nor on a list that readIssuerList did not read.
  if (Object.prototype.toString.call(now) !== '[object Date]' || Number.isNaN(now.getTime())) throw new TypeError('now is the current time (a Date): the host reads the OBT issuer list in hand at it');
  nextUpdateOf(list);
  const refuse = (code, detail) => ({ ok: false, code, detail });
  const folder = folderOf(uri, base);
  const segment = folder ? uri.slice(base.length).split('/')[1] : null;
  if (!folder || segment === STANDBY_SEGMENT) return refuse('bad_uri', 'the address is not a list\'s address of this host');
  if (segment === PERMITS_SEGMENT) return refuse('bad_uri', `the address is under ${folder}/${PERMITS_SEGMENT}/: the OBT host signs no copy of a permit list (Part 2 OBT-PMT-9-04)`);
  const entry = (Array.isArray(registry) ? registry : []).find((r) => r.folder === folder);
  if (!entry || typeof entry.issuer !== 'string' || entry.issuer === '') return refuse('unknown_folder', `the registry names no issuer for the folder ${folder}`);
  const bits = listBitsOf(uri, base);
  const kind = bits === 1 ? 'key' : 'receipt';
  const standby = standbyAt(list, kind, now);
  if (standby.certificate === null) return refuse('no_standby_key', 'the issuer list names no standby key, or it is past its NextUpdate (Part 5 Table 1)');
  if (!standby.stopped.some((e) => e.organizationIdentifier === entry.issuer)) return refuse('not_stopped', `the issuer list does not state ${entry.issuer} stopped for ${kind === 'key' ? 'Business Keys' : 'receipts'}: the standby key signs for a stopped issuer only (OBT-RCP-9.6-05)`);
  // The issuer's newest list kept at the address, dated at or before its latest stop for the kind (9.6-05, 9.6-06).
  const keptLists = typeof last === 'string' ? [last] : last;
  if (!Array.isArray(keptLists) || keptLists.length === 0 || !keptLists.every((t) => typeof t === 'string')) return refuse('bad_last_list', 'last is the issuer\'s list kept at the address, or the lists kept there (text)');
  const latest = Math.max(...standby.stopped.filter((e) => e.organizationIdentifier === entry.issuer).map((e) => Math.floor(e.at.getTime() / 1000)));
  const dated = [];
  for (const token of keptLists) {
    let read;
    try { read = decodeJws(token); } catch (err) { return refuse('bad_last_list', `a list kept at the address cannot be read: ${err.message}`); }
    if (!Number.isSafeInteger(read.payload.iat)) return refuse('bad_last_list', 'a list kept at the address has no iat in whole seconds: which list is the newest is not known');
    dated.push({ read, iat: read.payload.iat });
  }
  if (new Set(dated.map((d) => d.iat)).size !== dated.length) return refuse('bad_last_list', 'two lists kept at the address have the same iat: which list is the newest is not known');
  const chosen = dated.filter((d) => d.iat <= latest).sort((a, b) => b.iat - a.iat)[0];
  if (chosen === undefined) return refuse('bad_last_list', `no list kept at the address is dated at or before the stop (${new Date(latest * 1000).toISOString()}): an issuer that has stopped signs no list (OBT-RCP-9.6-06)`);
  const jws = chosen.read;
  const h = jws.header;
  if (h.typ !== 'statuslist+jwt' || h.alg !== 'ES256' || !Array.isArray(h.x5c) || h.x5c.length === 0 || !h.x5c.every((c) => typeof c === 'string') || !hasExactly(h, STATUS_LIST_HEADER)) {
    return refuse('bad_last_list', 'the last list is not one that an issuer\'s seal signed (typ statuslist+jwt, alg ES256, x5c: OBT-RCP-9.3-01)');
  }
  const p = jws.payload;
  if (p.sub !== uri) return refuse('bad_last_list', 'the last list is for another address (sub)');
  if (!Number.isSafeInteger(p.iat) || !Number.isSafeInteger(p.exp) || !Number.isSafeInteger(p.ttl) || p.exp <= p.iat || p.exp - p.iat > STATUS_LIST_MAX_LIFE_S || p.ttl <= 0 || p.ttl > p.exp - p.iat) {
    return refuse('bad_last_list', 'the last list\'s iat, exp and ttl break OBT-RCP-9.3-01 or 9.3-02');
  }
  // The values that a checker reads of the copy (9.3-01): the bits of the address's kind, a list that inflates.
  const values = p.status_list;
  if (values === null || typeof values !== 'object' || values.bits !== bits || typeof values.lst !== 'string') {
    return refuse('bad_last_list', `the last list is not ${bits} bit${bits === 1 ? '' : 's'} per entry, as a ${kind === 'key' ? 'Business Key list (under keys/)' : 'receipt list'} is (OBT-RCP-9.3-01, OBT-KEY-9-01)`);
  }
  try {
    if ((await inflate(b64urlToBytes(values.lst))).length === 0) return refuse('bad_last_list', 'the last list\'s status list is empty');
  } catch (err) { return refuse('bad_last_list', `the last list's status list does not inflate: ${err.message}`); }
  let seal;
  try { seal = parseCertificate(base64Bytes(h.x5c[0])); } catch { return refuse('bad_last_list', 'the last list\'s signing certificate cannot be read'); }
  if (nameValue(seal.subject, 'organizationIdentifier') !== entry.issuer) return refuse('bad_last_list', `the last list's seal does not name the folder's issuer ${entry.issuer}`);
  let verified = false;
  try { verified = await verifyEs256(subtle, seal, jws); } catch { verified = false; }
  if (!verified) return refuse('bad_last_list', 'the last list\'s signature does not verify with its seal');
  // The stop: the one whose anchor the seal chain reaches at its time, as a checker will ask of the copy (an issuer that
  // stopped, was later listed under another authority and then stopped again has more than one; the latest first).
  const sealed = await stoppedSealOf(h.x5c, { standby, issuer: entry.issuer, now, subtle });
  if (!sealed.ok) return refuse('bad_last_list', `the last list's seal chain does not reach the issuer list under ${entry.issuer} as it was listed at its stop (OBT-RCP-9.6-03): ${sealed.detail}`);
  const stop = sealed;
  if (p.iat > Math.floor(stop.at.getTime() / 1000)) return refuse('bad_last_list', `the last list is dated after the stop (${stop.at.toISOString()}): an issuer that has stopped signs no list (OBT-RCP-9.6-06)`);
  const k = bytesToB64url(new Uint8Array(await subtle.digest('SHA-256', seal.spki)));
  const kept = certificates !== null && typeof certificates === 'object' && Object.hasOwn(certificates, k) ? certificates[k] : null;
  if (typeof kept !== 'string') return refuse('no_standby_certificate', `no standby certificate is kept for the seal of the last list (${folder}/${STANDBY_SEGMENT}/${k}): no copy is signed (OBT-RCP-9.6-01)`);
  let standbyDer;
  try { standbyDer = base64Bytes(JSON.parse(kept)[0]); } catch { standbyDer = null; }
  let standbyCert;
  try { standbyCert = parseCertificate(standbyDer); } catch { return refuse('no_standby_certificate', 'the standby certificate kept for the seal of the last list cannot be read'); }
  if (!sameBytes(standbyCert.spki, parseCertificate(standby.certificate).spki)) {
    return refuse('no_standby_certificate', 'the standby certificate kept for the seal of the last list holds another key than the issuer list names: the issuer list named a new one (OBT-RCP-9.6-07)');
  }
  const notStandby = await notAStandbyCertificate(standbyCert, seal, subtle);
  if (notStandby) return refuse('no_standby_certificate', notStandby);
  if (stop.at < standbyCert.notBefore || stop.at > standbyCert.notAfter) return refuse('no_standby_certificate', `the standby certificate kept is not valid at the time of the stop (${stop.at.toISOString()})`);
  const t = Math.floor(now.getTime() / 1000);
  const header = { alg: 'ES256', typ: 'statuslist+jwt', x5c: [toBase64(standbyDer), ...h.x5c] };
  const payload = { sub: p.sub, iat: t, exp: t + (p.exp - p.iat), ttl: p.ttl, status_list: p.status_list };
  const signingInput = `${bytesToB64url(new TextEncoder().encode(JSON.stringify(header)))}.${bytesToB64url(new TextEncoder().encode(JSON.stringify(payload)))}`;
  let signature;
  try { signature = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, standbyKey, new TextEncoder().encode(signingInput))); } catch (err) { return refuse('wrong_standby_key', `the standby key cannot sign: ${err.message}`); }
  const token = `${signingInput}.${bytesToB64url(signature)}`;
  let checked = false;
  try { checked = await verifyEs256(subtle, standbyCert, decodeJws(token)); } catch { checked = false; }
  if (!checked) return refuse('wrong_standby_key', 'the copy does not verify with the standby certificate: the host signed with another key');
  return { ok: true, token, iat: t, exp: payload.exp, listIat: p.iat };
}
