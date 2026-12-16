// The check of an AGENT PERMIT THAT A BUSINESS SIGNED with its holder key (OBT Part 2 clauses 7.2, 8.3, 9-03 and
// 10.2). A permit an issuer issued (7.1) is not checked in version 0 past its header (6.1-02): the OBT issuer list
// names no issuer for permits (10-01), so it reads "unknown issuer", and its certificates are not read.
//
// checkPermit(compact, options) answers, as checkKey does:
//   { verdict, complete, claims, status, statusListIat, statusListExp, statusListTtl, statusListToken, permitDigest, holderBound,
//     kbClaims, signer, steps }
//   verdict   'valid' | 'not_valid' | 'do_not_rely' | 'unknown_issuer'
//             'valid' needs the claims step, the type step and the status step: a check with no claims rules, no type
//             metadata or no status read is 'do_not_rely'. The act step and the holder step may be 'not_run' (beside a
//             deal step, whose own check reads the acts and the key): `complete` says whether every step ran.
//   kbClaims  the payload of the KB-JWT AS SIGNED, when the holder step did not refuse it: a receiver reads the nonce
//             there, and the call that it names with callNamedBy of ./present (Part 4), never `obt.call` by hand. This
//             check reads neither the call (`obt`) nor whether the nonce was used before.
//   steps     one { id, ok, code, detail } for each step that ran, in the order of PERMIT_STEP_IDS; ok null = not run
//   signer    when valid: { permitDigest, publicKey, subId, acts, admExp }, the input `signer` of checkStep
//   statusListExp, statusListTtl   the `exp` and the `ttl` of that list: a receiver that keeps the list relies on it
//             until its `exp`, and for at most `ttl` seconds after it read it (statusListUsable of index.mjs). So after
//             a cancel (7-08) an honest receiver refuses the permit at the latest `ttl` seconds after its last read
//   currentTime   (option, version 1, draft) the checker's own clock, when `now` is a time in the past (a later checker
//             reads for the time of a step). A status list that is dated more than 300 seconds after it is not read
//             (`list_not_yet`); a list from after `now` and not after the clock is read (9-01). Left out: `now`
//   cancelledAt   (option, version 1, draft) the receiver's cancel notes: (permitDigest, subId) => the time it took a
//             cancel note for that permit of that business, or null (makeCancelStore of cancel.mjs gives it). A time:
//             the status step fails with `permit_cancelled`, and no list is read. Only for a call or a step as it
//             arrives: a check for a past time gives no hook
//   statusListToken   the status list token whose answer the status step read (0 or 1), as it came; else null. The
//             receiver of a deal step keeps it with the step (8.4-01): it is the business's own signed word that the
//             permit was not cancelled then, and a later checker reads it in the place of a list of its own day
//
// The permit's only anchor is the Business Key that `sub_id` names (10-02). This check does not check that key again:
// the caller checked it with checkKey and gives the result.
//
// options:
//   key                   the result of checkKey for the Business Key that travels beside the permit (8.1)
//   now                   a Date: the time of the check; for a deal step, the time the step was received (8.4-01)
//   checkClaims           the permit's data rules: (claims, { signer }) => { ok, failures } (Annex A.1 and clause 5).
//                         They get the claims AS SIGNED, the one disclosure in its place: the names of the top level,
//                         and the permit's own members in `obt` (5.1-04). An answer that is not in that form, or that
//                         says `ok` false, is a refusal (`bad_claims`)
//   typeMetadata          the bytes of the permit's type metadata file (6.3)
//   fetchStatusList       uri => Promise<string>: the permit's status list token (9-03)
//   statusListToken       a KEPT token (8.4-01): the status list token that the receiver of a deal step read in its
//                         check of the step, and kept with it. With it the check fetches nothing: the kept token is
//                         read for `now` (the time the step was received) by every rule of 9-03. So a list that the
//                         business signed later, whatever its `iat`, does not undo a step that was received while a
//                         list in force showed 0. What is no text is a list that cannot be read
//   act                   the act asked for (8.3-04); for a deal step, the step's kind
//   audience, nonce       this receiver and its nonce, for a permit shown with a KB-JWT (8.3-06)
//   requireHolderBinding  true for a call: a permit with no KB-JWT, or one whose aud and nonce this receiver did not
//                         give to compare, is refused (beside a deal step it may carry none)
//   subtle                a SubtleCrypto (default: globalThis.crypto.subtle)
import { parseIJson } from './iJson.mjs';
import { ruledClaims, notAsSigned } from './obtClaim.mjs';
import { asSent, b64urlToBytes, bytesToB64url, CLAIMS_MAX_DEPTH, decodeJws, headerProblemOf, holderBindingOf, inflate, keyCheckGaps, messageOf, nowOf, shownValue, STATUS_LIST_MAX_AHEAD_S, STATUS_LIST_MAX_LIFE_S } from './index.mjs';
import { subtleOf } from './webCrypto.mjs';

/**
 * The names that may stand at the top level of a permit as it is signed (OBT Part 0 clause 9.1): the registered names
 * and SD-JWT VC's, `_sd_alg`, and the claims of an attestation that OBT uses (obtClaim.mjs: EAA_NAMES). Every other
 * member is OBT's own, a member of `obt`: `rev_id`, `agent`, `acts`, `ts12`, `approval`. The list ALLOWS a name; the
 * claim rules say which ones a permit must hold, and which a permit of a business may not (`iss`, `iss_reg_id`). The
 * disclosures step reads `_sd_alg` and takes it out, with the one `_sd` of `subAttrs[0].attrs`: the claims hold neither.
 */
export const PERMIT_TOP = Object.freeze(['iss', 'vct', 'vct#integrity', 'iat', 'nbf', 'exp', 'cnf', 'status', '_sd_alg', 'iss_reg_id', 'adm_nbf', 'adm_exp', 'subAttrs']);
export const PERMIT_STEP_IDS = Object.freeze(['parse', 'header', 'anchor', 'signature', 'disclosures', 'claims', 'business', 'type', 'time', 'status', 'act', 'holder']);
export { STATUS_LIST_MAX_LIFE_S };
/** Every code a step can give when it does not pass, by step. The vectors hold at least one permit for each. */
export const PERMIT_CODES = Object.freeze(Object.fromEntries(Object.entries({
  parse: ['malformed'],
  header: ['bad_header', 'unknown_issuer'],
  anchor: ['no_key', 'wrong_key', 'key_not_valid', 'key_not_complete'],
  signature: ['bad_signature'],
  disclosures: ['bad_disclosure'],
  claims: ['bad_claims', 'not_run'],
  business: ['business_mismatch', 'agent_key_is_holder_key'],
  type: ['bad_type', 'not_run'],
  time: ['out_of_time', 'outside_permit_dates'],
  status: ['no_status', 'permit_cancelled', 'bad_status_list', 'status_invalid', 'list_expired', 'list_not_yet', 'cancelled_after', 'unreachable', 'not_run'],
  act: ['act_not_permitted', 'not_run'],
  holder: ['bad_key_binding', 'no_key_binding', 'not_compared', 'not_run'],
}).map(([k, v]) => [k, Object.freeze(v)])));

const enc = new TextEncoder();
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const sha256 = async (subtle, bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
const base64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const bad = (detail) => ({ ok: false, detail });
/**
 * The 32 bytes of a P-256 coordinate, or null. A coordinate has one spelling: 43 base64url characters whose last one
 * sets no spare bit (OBT-PMT-5.2-06). Another spelling of the same bytes is refused, not read: WebCrypto would take it.
 */
const coordinateOf = (v) => {
  if (typeof v !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(v)) return null;
  const bytes = b64urlToBytes(v);
  return bytes.length === 32 && bytesToB64url(bytes) === v ? bytes : null;
};
const sameBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
/** A date of a permit (5.1-03, Annex A.1 `numericDate`): a whole number of seconds, from 0, before 10000-01-01. */
const isDate = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 253402300799;
/** A public key of exactly kty, crv, x and y, P-256, each coordinate in its one spelling (OBT-PMT-5.2-06, Part 1 OBT-KEY-5.2-05). */
const isP256Jwk = (jwk) => isObject(jwk) && jwk.kty === 'EC' && jwk.crv === 'P-256' && coordinateOf(jwk.x) !== null && coordinateOf(jwk.y) !== null && Object.keys(jwk).length === 4;

/** ES256 over a decoded JWS's signing input (raw R then S, 64 bytes) with a public key as a JWK. */
async function verifies(subtle, jwk, jws) {
  try {
    const key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, jws.signature, jws.signingInput);
  } catch { return false; }
}

/**
 * OBT-PMT-6.4-01: a permit's name, the same for every presentation: `obt-permit:sha256:` and the SHA-256 of its signed
 * JWT's signing input (its header and payload, before the second "."). Not of the signature (it has two valid forms).
 */
export async function permitDigestOf(compact, subtle = subtleOf()) {
  // The text as sent (Part 3 OBT-RCP-8.3-02): nothing is trimmed, so a text with white space before it has another
  // name than the permit. The check of the permit itself refuses such a text.
  if (typeof compact !== 'string') throw new TypeError('a permit is a text: its digest is of the text that was sent');
  const signingInput = compact.split('~')[0].split('.').slice(0, 2).join('.');
  return `obt-permit:sha256:${bytesToB64url(await sha256(subtle, enc.encode(signingInput)))}`;
}

/**
 * The claims after disclosure processing. OBT-PMT-6.2-01 and -02: only the tax id of the business may be hidden; the
 * `_sd` of `subAttrs[0].attrs` holds exactly 3 digests (the tax id and two decoys); no digest sits anywhere else.
 */
async function permitClaimsOf(subtle, payload, disclosures) {
  if (payload._sd_alg !== undefined && payload._sd_alg !== 'sha-256') return bad(`_sd_alg ${shownValue(payload._sd_alg)} is not sha-256`);
  // Each place where a digest sits: an `_sd` member, or an array element `{"...": digest}`. A place is the object
  // itself, not its path as a text: a member's name may spell a path. The walk keeps its own list of what is left to
  // read, so a payload nested as deep as its text is long does not end it. The claims nest CLAIMS_MAX_DEPTH objects
  // and lists deep at most, as a key's and a receipt's: a deeper permit is refused here, on every machine.
  const tooDeep = bad(`the claims nest deeper than ${CLAIMS_MAX_DEPTH} objects and lists`);
  const places = [];
  const todo = [{ node: payload, up: null, name: '', depth: 1 }];
  while (todo.length) {
    const at = todo.pop();
    if (at.depth > CLAIMS_MAX_DEPTH && (Array.isArray(at.node) || isObject(at.node))) return tooDeep;
    if (Array.isArray(at.node)) at.node.forEach((v, i) => todo.push({ node: v, up: at, name: `[${i}]`, depth: at.depth + 1 }));
    else if (isObject(at.node)) for (const [k, v] of Object.entries(at.node)) { if (k === '_sd' || k === '...') places.push(at); else todo.push({ node: v, up: at, name: `.${k}`, depth: at.depth + 1 }); }
  }
  // For the detail only. A name that is no plain word is shown as ["name"], so that the text names one place.
  const shown = (name) => (name === '' || name.startsWith('[') || /^\.[A-Za-z_][A-Za-z0-9_]*$/.test(name) ? name : `[${JSON.stringify(name.slice(1))}]`);
  const pathOf = (at) => { const names = []; for (let x = at; x; x = x.up) names.push(shown(x.name)); const text = names.reverse().join(''); return text.length > 80 ? `${text.slice(0, 80)}...` : text; };
  const first = Array.isArray(payload.subAttrs) && isObject(payload.subAttrs[0]) ? payload.subAttrs[0] : null;
  const attrs = first !== null && isObject(first.attrs) ? first.attrs : null;
  if (places.length !== 1 || places[0].node !== attrs) return bad(`a permit hides only the tax id of its business: digests at ${places.slice(0, 5).map(pathOf).join(', ') || 'no place'} (OBT-PMT-6.2-01)`);
  const sd = attrs._sd;
  if (!Array.isArray(sd) || sd.length !== 3 || !sd.every((d) => typeof d === 'string') || new Set(sd).size !== 3) return bad('attrs does not hold exactly 3 different digests (OBT-PMT-6.2-02)');
  if (Object.hasOwn(attrs, 'tax_id')) return bad('the tax id is in the payload in clear (OBT-PMT-6.2-01)');
  if (disclosures.length > 1) return bad('more than one disclosure: a permit hides the tax id only (OBT-PMT-6.2-01)');
  // The claims: the payload without its disclosure members. Only the three objects that change are copied.
  const clear = { ...attrs };
  delete clear._sd;
  const claims = { ...payload, subAttrs: [{ ...first, attrs: clear }, ...payload.subAttrs.slice(1)] };
  delete claims._sd_alg;
  for (const d of disclosures) {
    let parts;
    try { parts = parseIJson(strictText.decode(b64urlToBytes(d))); } catch (e) { return bad(`a disclosure is not readable: ${e.message}`); }
    if (!Array.isArray(parts) || parts.length !== 3 || typeof parts[0] !== 'string' || parts[1] !== 'tax_id') return bad('a disclosure is not [salt, "tax_id", value] (OBT-PMT-6.2-01)');
    if (!sd.includes(bytesToB64url(await sha256(subtle, enc.encode(d))))) return bad('a disclosure is not referenced by the permit');
    // The disclosed value counts from its place: `attrs` is the fourth level (the payload, `subAttrs`, its entry, `attrs`).
    const inside = [{ node: parts[2], depth: 5 }];
    while (inside.length) {
      const at = inside.pop();
      if (!Array.isArray(at.node) && !isObject(at.node)) continue;
      if (at.depth > CLAIMS_MAX_DEPTH) return tooDeep;
      for (const v of Array.isArray(at.node) ? at.node : Object.values(at.node)) inside.push({ node: v, depth: at.depth + 1 });
    }
    claims.subAttrs[0].attrs.tax_id = parts[2];
  }
  return { ok: true, claims };
}

/** The words of the reader below for a list of permits (OBT-PMT-9-01, 9-03). */
const PERMIT_LIST_WORDS = Object.freeze({ rule: 'OBT-PMT-9-03', bitsRule: 'OBT-PMT-9-01', signer: 'the holder key that signed the permit', entry: 'the permit\'s index' });

/**
 * The value at `idx` of a status list that a business signed with its holder key, with no certificate: a Token Status
 * List token whose header is exactly `typ` statuslist+jwt and `alg` ES256. Two lists are so: the list of the permits
 * of a business (OBT-PMT-9-01, 9-03: 1 bit per permit) and the list of its standing steps (Part 11 OBT-TRM-10-02: 4
 * bits per step, standing.mjs). `bits`: 1, 2, 4 or 8. `words`: what the texts name (the rule, the signer, the entry).
 * It answers { ok: false, detail } for a list that cannot be read; { ok: true, expired: true, iat, exp, detail } for a
 * list whose `exp` is not after `now`; else { ok: true, value, iat, exp }. What a value means, and whether a list
 * issued after `now` counts, is the caller's: it differs for a permit and for a standing step.
 */
export async function readHolderStatusList(subtle, token, { uri, idx, holderJwk, now, bits, words = PERMIT_LIST_WORDS, current }) {
  if (![1, 2, 4, 8].includes(bits)) throw new TypeError('bits is 1, 2, 4 or 8');
  let jws;
  try { jws = decodeJws(asSent(token)); } catch (e) { return bad(`the status list token is not readable: ${e.message}`); }
  if (Object.keys(jws.header).sort().join(',') !== 'alg,typ' || jws.header.typ !== 'statuslist+jwt' || jws.header.alg !== 'ES256') return bad(`the status list token's header is not exactly typ statuslist+jwt and alg ES256 (${words.rule})`);
  const p = jws.payload;
  if (p.sub !== uri) return bad('the status list token is for another list (sub)');
  // The order is 9-03's: the header, sub, the token's times (iat, exp, ttl), the signature, the two hours, then the
  // expiry, and the list itself last. So a list that does not verify, or that lives more than two hours, is refused
  // even when it has expired, and an expired list is "out of date" whatever its body holds.
  // iat and exp: whole numbers of seconds that a calendar holds, as each date of a permit (5.1-03). A fraction or a
  // year past 9999 is no date: the list is refused, never read with a rounded time.
  if (!isDate(p.iat) || !isDate(p.exp)) return bad(`the status list token's iat and exp are not both whole numbers from 0 to 253402300799 (${words.rule})`);
  // "After its iat": a list that ends before it starts could name a start years ahead and be read until then.
  if (p.exp <= p.iat) return bad('the status list token\'s exp is not after its iat (Part 3 OBT-RCP-9.3-02)');
  // ttl is a member of the token (Part 3 OBT-RCP-9.3-01, by OBT-PMT-9-02): a positive whole number of seconds.
  if (!Number.isSafeInteger(p.ttl) || p.ttl <= 0) return bad('the status list token has no ttl that is a positive whole number (Part 3 OBT-RCP-9.3-01)');
  // `ttl` is how long a receiver may keep the list after it read it: never longer than the list itself lives. A
  // signer that makes its lists short and leaves the `ttl` long would say "keep this list past its own end".
  if (p.ttl > p.exp - p.iat) return bad('the status list token\'s ttl is more than its life (exp minus iat): a receiver keeps a list no longer than the list lives');
  if (!(await verifies(subtle, holderJwk, jws))) return bad(`the status list is not signed by ${words.signer} (${words.rule})`);
  // A list that may be read for longer would let a cancelled permit read "valid" long after the cancel (7-08).
  if (p.exp - p.iat > STATUS_LIST_MAX_LIFE_S) return bad(`the status list token's exp is more than ${STATUS_LIST_MAX_LIFE_S / 3600} hours after its iat (Part 3 OBT-RCP-9.3-02)`);
  // An expired list is the business's list out of date, not a broken one: its answer is not read (Part 3 OBT-RCP-9.3-02).
  if (p.exp * 1000 <= now.getTime()) return { ok: true, expired: true, iat: p.iat, exp: p.exp, ttl: p.ttl, detail: `the status list token expired at ${new Date(p.exp * 1000).toISOString()}: its answer is not read` };
  // A list that is dated after the checker's own clock is not in force yet: its answer is not read, whatever it shows.
  // A business that signed a list for a later hour before it cancelled a permit would else show that permit valid
  // after the cancel. `current` is that clock (a Date; a caller that reads for `now` only gives none). A list that was
  // issued after the time that the check is ABOUT and not after the clock is read (9-01). 300 seconds: two clocks.
  if (current !== undefined && p.iat * 1000 > current.getTime() + STATUS_LIST_MAX_AHEAD_S * 1000) {
    return { ok: true, notYet: true, iat: p.iat, exp: p.exp, ttl: p.ttl, detail: `the status list token is dated ${new Date(p.iat * 1000).toISOString()}, after the checker's clock: its answer is not read` };
  }
  const list = p.status_list;
  if (!isObject(list) || list.bits !== bits || typeof list.lst !== 'string') return bad(`the status list is not ${bits} bit${bits === 1 ? '' : 's'} per entry (${words.bitsRule})`);
  let raw;
  try { raw = await inflate(b64urlToBytes(list.lst)); } catch (e) { return bad(`the status list cannot be read: ${e.message}`); }
  // An entry of `bits` bits, the lowest bits of a byte first (Token Status List; as the list of a receipt, index.mjs).
  // The index is a whole number before it is read as one (`idx * bits` turns an object into a number: it may throw).
  if (!Number.isInteger(idx) || idx < 0) return bad(`${words.entry} is outside the list`);
  const bit = idx * bits;
  if (bit + bits > raw.length * 8) return bad(`${words.entry} is outside the list`);
  return { ok: true, value: (raw[bit >> 3] >> (bit & 7)) & ((1 << bits) - 1), iat: p.iat, exp: p.exp, ttl: p.ttl };
}

/**
 * The value at `idx` of the status list of a permit the business signed (OBT-PMT-9-01, 9-03): a Token Status List
 * token with one bit per permit, signed with the holder key that signed the permit, with no certificate.
 */
async function readHolderStatus(subtle, token, uri, idx, holderJwk, now, current) {
  const read = await readHolderStatusList(subtle, token, { uri, idx, holderJwk, now, bits: 1, current });
  if (!read.ok) return read;
  if (read.expired) return { ok: true, expired: true, detail: read.detail };
  if (read.notYet) return { ok: true, notYet: true, detail: read.detail };
  // A list issued after the time of the check (a later checker reads today's list for a step of last month, 8.4-01).
  // 0 still says "valid at that time": an invalid permit never becomes valid again (9-01). 1 does not say when the
  // cancel came, so the status at that time is not read: the later checker relies on the receiver's record.
  if (read.value === 1 && read.iat * 1000 > now.getTime()) return { ok: true, later: true, detail: `cancelled on a list of ${new Date(read.iat * 1000).toISOString()}, after the time of the check: the list does not say when (OBT-PMT-8.4-01)` };
  return { ok: true, value: read.value, iat: read.iat, exp: read.exp, ttl: read.ttl, detail: `read at ${new Date(read.iat * 1000).toISOString()}` };
}

export async function checkPermit(compact, options = {}) {
  const subtle = subtleOf(options.subtle);
  const now = nowOf(options);
  // The checker's own clock (version 1, draft). `now` is the time that the check is ABOUT: for a step of last month it
  // is not the time of the clock. Left out, the clock is `now`: the check is of a call or a step as it arrives.
  const current = options.currentTime === undefined ? now : options.currentTime;
  if (Object.prototype.toString.call(current) !== '[object Date]' || Number.isNaN(current.getTime())) throw new TypeError('currentTime is a Date that holds a time: the checker\'s own clock, when now is a time in the past');
  const steps = [];
  let permitDigest = null;
  let holderBound = null;
  let claims = null;
  let status = null;
  let statusListIat = null;
  let statusListToken = null;
  let statusListExp = null; // the `exp` and the `ttl` of the list that was read: how long a receiver may keep it
  let statusListTtl = null;
  let kbClaims = null;
  const step = (id, ok, code, detail) => { steps.push({ id, ok, code, detail }); };
  const result = (verdict) => ({
    verdict, complete: steps.length === PERMIT_STEP_IDS.length && steps.every((s) => s.ok !== null), claims, status, statusListIat, statusListExp, statusListTtl, statusListToken, permitDigest, holderBound, kbClaims,
    signer: verdict === 'valid' ? { permitDigest, publicKey: claims.cnf.jwk, subId: claims.subAttrs[0].sub_id, acts: claims.acts, admExp: claims.adm_exp } : null,
    steps,
  });
  const refuse = (id, code, detail, verdict = 'not_valid') => { step(id, false, code, detail); return result(verdict); };

  // 1. The compact form: the signed JWT, the disclosures, and a KB-JWT when the agent shows the permit in a call (6.1-01).
  let jws;
  let disclosures;
  let issuerJwt;
  let kb = null;
  try {
    const parts = asSent(compact).split('~');
    if (parts.length < 2) throw new RangeError('an SD-JWT holds at least one "~"');
    issuerJwt = parts[0];
    disclosures = parts.slice(1, -1);
    jws = decodeJws(issuerJwt);
    if (parts[parts.length - 1] !== '') kb = decodeJws(parts[parts.length - 1]);
  } catch (e) { return refuse('parse', 'malformed', `not a permit: ${e.message}`); }
  step('parse', true, 'ok', `${disclosures.length} disclosure(s)${kb ? ', with a KB-JWT' : ''}`);
  permitDigest = await permitDigestOf(issuerJwt, subtle);

  // 2. The header. A permit an issuer issued carries x5c: the shape of its header is checked first (6.1-02, 8.3-01),
  //    with the rules of a receipt's header. Its certificates are not read: version 0's issuer list names no issuer
  //    for permits (10-01), so no chain could end on it. A permit the business signed (6.1-03): exactly typ and alg,
  //    and no key in it.
  const h = jws.header;
  if (Object.hasOwn(h, 'x5c')) {
    const shape = headerProblemOf(jws);
    if (shape) return refuse('header', 'bad_header', `a permit with x5c: ${shape} (OBT-PMT-6.1-02)`);
    return refuse('header', 'unknown_issuer', 'a permit an issuer issued: version 0\'s issuer list names no issuer for permits (OBT-PMT-10-01)', 'unknown_issuer');
  }
  if (Object.keys(h).sort().join(',') !== 'alg,typ' || h.typ !== 'dc+sd-jwt' || h.alg !== 'ES256') return refuse('header', 'bad_header', 'the header is not exactly typ dc+sd-jwt and alg ES256 (OBT-PMT-6.1-03)');
  step('header', true, 'ok', 'a permit the business signed');

  // 3. The anchor (10-02): the Business Key that `sub_id` names, valid by the caller's own check of it (8.3-05).
  const key = options.key;
  const named = Array.isArray(jws.payload.subAttrs) && isObject(jws.payload.subAttrs[0]) ? jws.payload.subAttrs[0].sub_id : undefined;
  if (!isObject(key) || !isObject(key.claims)) return refuse('anchor', 'no_key', 'the checker holds no checked Business Key for this permit', 'do_not_rely');
  // The key's claims are the flat object that the key check answers. Given a key's payload as signed, step 5 would
  // find no `business` to compare, and pass (a TypeError: the caller gave another thing than a check's answer).
  notAsSigned(key.claims, 'key.claims');
  if (typeof named !== 'string' || key.keyDigest !== named) return refuse('anchor', 'wrong_key', 'the Business Key the checker holds is not the one sub_id names', 'do_not_rely');
  if (key.verdict !== 'valid') return refuse('anchor', 'key_not_valid', `the Business Key is not valid (${key.verdict}): the permit fails when its key fails (OBT-PMT-10-02)`, 'do_not_rely');
  const holderJwk = isObject(key.claims.cnf) ? key.claims.cnf.jwk : null;
  if (!isP256Jwk(holderJwk)) return refuse('anchor', 'key_not_valid', 'the Business Key names no P-256 holder key (cnf)', 'do_not_rely');
  // A caller that gives the `complete` of its key check is held to it (8.3-05: valid by the caller's own check, Part
  // 1 clause 8.2). `true`, or no word on it: as before. Any other value says "not complete": the key is an anchor only
  // when its steps show that the key binding is the one step left out (a key beside a permit carries no KB-JWT, Part
  // 1 OBT-KEY-6.1-01). keyCheckGaps says what else is wrong; a result that shows no reason is not relied on.
  // `complete` is read once: a caller's object may answer differently at a second read.
  const keyComplete = key.complete;
  if (keyComplete !== undefined && keyComplete !== true) {
    const gaps = keyCheckGaps(key.steps);
    if (gaps.length > 0) return refuse('anchor', 'key_not_complete', `the check of the Business Key left out more than its key binding (Part 1 clause 8.2): ${gaps.join('; ')}`, 'do_not_rely');
  }
  step('anchor', true, 'ok', `the Business Key ${named} is valid`);

  // 4. The signature, by that key's holder key (8.3-01).
  if (!(await verifies(subtle, holderJwk, jws))) return refuse('signature', 'bad_signature', 'the permit is not signed by the holder key of the Business Key that sub_id names');
  step('signature', true, 'ok', 'signed by the business\'s holder key');

  // 5. The disclosures (6.2-01, 6.2-02).
  const disclosed = await permitClaimsOf(subtle, jws.payload, disclosures);
  if (!disclosed.ok) return refuse('disclosures', 'bad_disclosure', disclosed.detail);
  // The claims AS SIGNED, the disclosure in its place: in the two levels of the naming rule.
  const signed = disclosed.claims;
  step('disclosures', true, 'ok', disclosures.length ? 'the tax id is shown and matches its digest' : 'the tax id is hidden');

  // 6. The claims against Annex A.1 and clause 5. The rules take the claims AS SIGNED, in their two levels (5.1-04). A
  // permit that the rules take is in its two levels; the checker holds the two levels itself too, with rules and with
  // none: it never reads a permit outside them.
  // The rules' answer is held to its form ({ ok, failures }): an answer in another form, or `ok` false with no failure
  // named, is a refusal, never a pass. `claims`, for the answer and for every step below: the claims as ONE flat object,
  // read AFTER the rules ran and from the object that the rules took; null for a permit outside its two levels. One
  // function does this for a key, a receipt and a permit (`ruledClaims`).
  const ruling = ruledClaims(signed, PERMIT_TOP, options.checkClaims, { signer: 'business' });
  const ruled = ruling.ruled ? true : null;
  claims = ruling.claims;
  if (ruling.failures.length) return refuse('claims', 'bad_claims', ruling.failures.slice(0, 5).join('; '));
  // What the next steps read, whatever rules were given.
  const readable = isObject(claims.cnf) && isP256Jwk(claims.cnf.jwk) && Array.isArray(claims.acts) && isObject(claims.subAttrs[0].attrs)
    && ['nbf', 'exp', 'adm_nbf', 'adm_exp'].every((m) => isDate(claims[m]));
  if (!readable) return refuse('claims', 'bad_claims', 'the permit lacks its key (cnf), its acts, its business or its dates');
  // The agent's key is a public key (5.2-06): x and y are a point of the curve. No signature can be made for a key
  // that is none, and a step check would get a key it cannot read.
  try { await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: claims.cnf.jwk.x, y: claims.cnf.jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); }
  catch { return refuse('claims', 'bad_claims', 'cnf.jwk is no public key of P-256: x and y are no point of the curve (OBT-PMT-5.2-06)'); }
  step('claims', ruled, ruled ? 'ok' : 'not_run', ruled ? 'the claims follow Annex A.1 and clause 5' : 'no claims rules given');

  // 7. The business (8.3-05, 5.4-03, 5.4-04): `attrs` equal the key's `business`, as far as both show them; and the
  //    agent's key is not the business's own holder key (5.2-06, 7-05).
  const attrs = claims.subAttrs[0].attrs;
  const business = isObject(key.claims.business) ? key.claims.business : {};
  const differs = ['country', 'legal_form', 'tax_id'].find((m) => attrs[m] !== undefined && business[m] !== undefined && attrs[m] !== business[m]);
  if (differs !== undefined) return refuse('business', 'business_mismatch', `attrs.${differs} is not the Business Key's business.${differs} (OBT-PMT-8.3-05)`);
  // The two keys as bytes: `readable` and the anchor step took each coordinate in its one spelling only.
  if (sameBytes(coordinateOf(claims.cnf.jwk.x), coordinateOf(holderJwk.x)) && sameBytes(coordinateOf(claims.cnf.jwk.y), coordinateOf(holderJwk.y))) return refuse('business', 'agent_key_is_holder_key', 'the permit\'s key is the holder key of the Business Key: an agent never grants itself a permit (OBT-PMT-5.2-06)');
  step('business', true, 'ok', 'the permit names the business of its key');

  // 8. vct and vct#integrity against the type metadata (6.3).
  let typed = false;
  if (!options.typeMetadata) step('type', null, 'not_run', 'no type metadata given');
  else {
    const sri = `sha256-${base64(await sha256(subtle, options.typeMetadata))}`;
    let vct = null;
    try { vct = JSON.parse(new TextDecoder().decode(options.typeMetadata)).vct; } catch { vct = null; }
    const integrity = typeof claims['vct#integrity'] === 'string' ? claims['vct#integrity'].split(/\s+/) : [];
    if (!integrity.includes(sri) || claims.vct !== vct) return refuse('type', 'bad_type', 'the permit type does not match its type metadata');
    typed = true;
    step('type', true, 'ok', `type ${claims.vct}`);
  }

  // 9. The time (8.3-03): in force, and inside the permit's own dates, both included.
  const t = Math.floor(now.getTime() / 1000);
  if (t < claims.nbf || t >= claims.exp) return refuse('time', 'out_of_time', 'the permit is not in force now (nbf, exp)');
  if (t < claims.adm_nbf || t > claims.adm_exp) return refuse('time', 'outside_permit_dates', 'now is not from adm_nbf to adm_exp: the agent may not act for the business now');
  step('time', true, 'ok', `the agent may act until ${new Date(claims.adm_exp * 1000).toISOString()}`);

  // 10. The status (8.3-02, clause 9): one bit, on a list the business's holder key signs.
  const ref = isObject(claims.status) && isObject(claims.status.status_list) ? claims.status.status_list : null;
  if (!ref || typeof ref.uri !== 'string' || typeof ref.idx !== 'number') return refuse('status', 'no_status', 'the permit names no status list');
  // A cancel note that the receiver took (version 1, draft; cancel.mjs): from that time the receiver refuses the
  // permit, whatever list it holds or reads, so no list is read here. The hook is asked with the permit's own
  // `sub_id`: a note counts only when the business that the permit is of signed it. A note that the receiver holds
  // counts, whatever time its store wrote: this check compares no two clocks. So the hook is for the check of a call
  // or a step AS IT ARRIVES; a check for a past time (a later checker, Part 11 OBT-TRM-9-04) is given none. A note
  // that arrives while this check runs is not seen: this call was received before the receiver took it.
  let cancelAt = null;
  if (options.cancelledAt !== undefined) {
    if (typeof options.cancelledAt !== 'function') throw new TypeError('cancelledAt is a function: (permitDigest, subId) => a NumericDate or null');
    cancelAt = (await options.cancelledAt(permitDigest, claims.subAttrs[0].sub_id)) ?? null;
    if (cancelAt !== null && !isDate(cancelAt)) throw new TypeError('cancelledAt gives a NumericDate or null');
  }
  // 8.4-01: a kept token is read in the place of a fetched one, and then nothing is fetched. `undefined`: none kept.
  const kept = options.statusListToken;
  if (cancelAt !== null) {
    status = 'invalid';
    step('status', false, 'permit_cancelled', `the receiver took a cancel note for this permit at ${new Date(cancelAt * 1000).toISOString()}: no status list is read`);
  } else if (kept === undefined && !options.fetchStatusList) step('status', null, 'not_run', 'the status list was not fetched');
  else {
    let token = null;
    let why = 'the status list fetcher gave no token';
    if (kept !== undefined) token = kept;
    else { try { const fetchList = options.fetchStatusList; token = await fetchList(ref.uri); } catch (e) { why = `the status list could not be fetched: ${messageOf(e)}`; } }
    let read = null;
    if (typeof token === 'string') {
      // As the receipt check: a list whose read ends in an error (a date no calendar holds) is a list that cannot be read.
      try { read = await readHolderStatus(subtle, token, ref.uri, ref.idx, holderJwk, now, current); } catch (e) { read = bad(`the status list cannot be read: ${e.message}`); }
    } else if (kept !== undefined) read = bad('the kept status list token is no text');
    if (read === null) step('status', null, 'unreachable', why);
    else if (!read.ok) return refuse('status', 'bad_status_list', read.detail);
    else if (read.expired) step('status', null, 'list_expired', read.detail);
    else if (read.notYet) step('status', null, 'list_not_yet', read.detail);
    else if (read.later) step('status', null, 'cancelled_after', read.detail);
    else {
      status = read.value === 0 ? 'valid' : 'invalid';
      statusListIat = read.iat;
      statusListToken = token; statusListExp = read.exp; statusListTtl = read.ttl;
      step('status', status === 'valid', status === 'valid' ? 'ok' : 'status_invalid', `${status}, ${read.detail}${kept !== undefined ? ', on the list kept with the step (OBT-PMT-8.4-01)' : ''}`);
    }
  }

  // 11. The act asked for (8.3-04).
  if (options.act === undefined) step('act', null, 'not_run', 'no act asked for');
  else if (!claims.acts.includes(options.act)) return refuse('act', 'act_not_permitted', `the permit's acts do not hold ${options.act}`);
  else step('act', true, 'ok', `the agent may ${options.act}`);

  // 12. Who shows it (8.3-06). Beside a deal step a permit may carry no KB-JWT: the step's signature proves the key.
  if (kb === null) {
    holderBound = false;
    if (options.requireHolderBinding) return refuse('holder', 'no_key_binding', 'no KB-JWT: a permit shown in a call carries one (OBT-PMT-6.1-01)');
    step('holder', null, 'not_run', 'no KB-JWT: the permit states its facts, not who handed it');
  } else {
    // The one KB-JWT reader of a Business Key and a permit (OBT-PMT-8.3-06, "as Part 1 OBT-KEY-8-04 has it").
    const bound = await holderBindingOf(subtle, kb, `${[issuerJwt, ...disclosures].join('~')}~`, claims.cnf, options, now, 'permit');
    if (bound.ok === false) { holderBound = false; return refuse('holder', 'bad_key_binding', bound.detail); }
    kbClaims = kb.payload;
    step('holder', bound.ok, bound.code, bound.detail);
    holderBound = bound.ok === true ? true : null;
  }

  // A cancelled permit, or a status the checker did not read, is never "valid" (8.3-02, as Part 1 OBT-KEY-8-02).
  if (status !== 'valid') return result('do_not_rely');
  // Nor is a permit whose claims or whose type the checker did not check: both sets of rules come with the checker,
  // and a permit that carries a member the spec does not define is refused, never read past (5.1-02).
  if (ruled !== true || !typed) return result('do_not_rely');
  return result('valid');
}
