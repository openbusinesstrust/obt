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
// 9-02; 4 for a receipt list, anywhere else); `exp` more than two hours after `iat` (9.3-02); a list that does not inflate or is
// larger than the checker reads; a signing certificate not valid now. The OBT standby key (9.6) is not accepted yet,
// as the checker does not accept it.
//
// A replay of the stored token is "unchanged" (idempotent), never an error; another token with an `iat` that is not
// newer is refused (409), so a stale copy can never replace a fresh one.

import { decodeJws, verifyEs256, inflate, bytesToB64url, b64urlToBytes, checkSignerNow, hasExactly, STATUS_LIST_HEADER } from './index.mjs';
import { parseCertificate, nameValue } from './x509.mjs';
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

/** Bits per entry of the list at an upload address: 1 for a Business Key list (`<folder>/keys/...`), else 4 (a receipt list). */
export function listBitsOf(uri, base = OBT_STATUS_BASE) {
  return typeof uri === 'string' && uri.startsWith(base) && uri.slice(base.length).split('/')[1] === 'keys' ? 1 : 4;
}

/** The folder of an upload address under `base`, or null when the address is not one the host serves. */
export function folderOf(uri, base = OBT_STATUS_BASE) {
  if (typeof uri !== 'string' || !uri.startsWith(base) || /[?#]/.test(uri)) return null;
  const parts = uri.slice(base.length).split('/');
  if (parts.length < 2 || !FOLDER.test(parts[0])) return null;
  if (!parts.slice(1).every((p) => SEGMENT.test(p))) return null;
  return parts[0];
}

/**
 * Checks one upload.
 *   uri: the address the token is uploaded to (and will be served at).
 *   body: the request body, as text, exactly as it came.
 *   registry: [{ folder, keys: [base64url SHA-256 of an SPKI] }] - the keys registered for each folder.
 *   current: the copy stored at `uri` now ({ token, iat }), or null.
 *   trustAnchors, trustAnchorIssuers: the OBT issuer list, as a checker takes it (both required: the authorities,
 *     and for each, by its place, the issuers the list names under it; OBT-RCP-10-06).
 *   trustAnchorPolicies: for each authority, by its place, { <organizationIdentifier>: the certificate policy OIDs of
 *     that issuer's seals } (required; OBT-RCP-10-08: the signer of an upload is a seal).
 *   revocationLists, fetchCrl: CRLs the host holds, and how it fetches an authority's own.
 *   now: a Date. base: the host's status base. subtle: WebCrypto.
 * Answers { ok: true, outcome: 'stored' | 'unchanged', token, iat, exp }
 *      or { ok: false, status: 400 | 403 | 409 | 413 | 422 | 500 | 503, code, detail }.
 */
export async function acceptStatusListUpload({
  uri, body, registry, current = null, now, base = OBT_STATUS_BASE, subtle = subtleOf(),
  trustAnchors, trustAnchorIssuers, trustAnchorPolicies, revocationLists, fetchCrl,
}) {
  const refuse = (status, code, detail) => ({ ok: false, status, code, detail });
  if (!Array.isArray(trustAnchors) || trustAnchors.length === 0) return refuse(500, 'no_issuer_list', 'the host was given no OBT issuer list');
  // The authorities with the issuers of none are no issuer list (10-06): no signer could be listed, and the fault is
  // the host's own, so it says 500 and not "not listed" to an honest issuer.
  if (!Array.isArray(trustAnchorIssuers) || !trustAnchorIssuers.some((x) => Array.isArray(x))) return refuse(500, 'no_issuer_list', 'the host was given the authorities of the OBT issuer list and the issuers of none (trustAnchorIssuers)');
  // The same for the certificate policies of the seals (10-08): with those of no service, no certificate is a seal.
  if (!Array.isArray(trustAnchorPolicies) || !trustAnchorPolicies.some((x) => x !== null && typeof x === 'object' && !Array.isArray(x))) return refuse(500, 'no_issuer_list', 'the host was given the OBT issuer list and the seal policies of no service (trustAnchorPolicies)');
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
  let leaf;
  try { leaf = parseCertificate(Uint8Array.from(atob(h.x5c[0]), (c) => c.charCodeAt(0))); } catch (err) {
    return refuse(422, 'bad_certificate', `the signing certificate cannot be read: ${err.message}`);
  }
  const key = bytesToB64url(new Uint8Array(await subtle.digest('SHA-256', leaf.spki)));
  if (!entry.keys.includes(key)) return refuse(403, 'key_not_registered', `the token is signed by a key not registered for the folder ${folder}`);
  const named = nameValue(leaf.subject, 'organizationIdentifier');
  if (named !== entry.issuer) return refuse(403, 'other_issuer', `the signing certificate names ${named ?? 'no organizationIdentifier'}, not the folder's issuer ${entry.issuer}`);
  if (now < leaf.notBefore || now > leaf.notAfter) return refuse(422, 'certificate_not_valid', 'the signing certificate is not valid now');
  const signer = await checkSignerNow(h.x5c, { trustAnchors, trustAnchorIssuers, trustAnchorPolicies, revocationLists, fetchCrl, now, subtle });
  if (!signer.ok) {
    if (signer.code === 'revoked') return refuse(403, 'key_revoked', `the signing certificate was revoked: ${signer.detail}`);
    if (signer.code === 'not_checked') return refuse(503, 'revocation_not_checked', `whether the signing certificate was revoked could not be read: try again (${signer.detail})`);
    return refuse(403, 'not_listed', `the signer's chain does not reach the OBT issuer list under this issuer: ${signer.detail}`);
  }
  let verified = false;
  try { verified = await verifyEs256(subtle, leaf, jws); } catch { verified = false; }
  if (!verified) return refuse(403, 'bad_signature', 'the token\'s signature does not verify');

  const p = jws.payload;
  if (p.sub !== uri) return refuse(422, 'wrong_sub', 'the token\'s sub is not the address it is uploaded to');
  if (!Number.isInteger(p.iat) || !Number.isInteger(p.exp) || !Number.isInteger(p.ttl) || p.ttl <= 0) {
    return refuse(422, 'bad_claims', 'the token needs iat, exp and a positive ttl, in whole seconds (OBT-RCP-9.3-01)');
  }
  const t = Math.floor(now.getTime() / 1000);
  if (p.exp <= t) return refuse(422, 'expired', 'the token has expired');
  if (p.iat > t + CLOCK_SKEW_S) return refuse(422, 'iat_in_future', 'the token is dated in the future');
  if (p.exp - p.iat > MAX_LIFETIME_S || p.exp <= p.iat) return refuse(422, 'exp_too_far', 'exp is not within two hours after iat (OBT-RCP-9.3-02)');
  // A checker refuses a list whose ttl is more than its life: a host that took it would publish a list that nobody reads.
  if (p.ttl > p.exp - p.iat) return refuse(422, 'bad_claims', 'ttl is more than exp minus iat: a receiver keeps a list no longer than the list lives (OBT-RCP-9.3-02)');
  const list = p.status_list;
  const bits = listBitsOf(uri, base);
  if (list === null || typeof list !== 'object' || list.bits !== bits || typeof list.lst !== 'string') {
    return refuse(422, 'bad_list', bits === 1
      ? 'a Business Key list (under keys/) is 1 bit per entry (OBT-KEY-9-01)'
      : 'the status list is not 4 bits per entry (OBT-RCP-9.3-01)');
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
