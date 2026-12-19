// EXPERIMENTAL (OBT Part 4, Present): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// One compact proof inside one machine call: the KB-JWT of the caller's Business Key, or of its Agent Permit, with the
// digest of the call in `obt.call` (the naming rule, Part 0 clause 9.1: the KB-JWT of a call holds exactly `iat`, `aud`,
// `nonce`, `sd_hash` and `obt`, and `obt` holds exactly `call`). This file holds what Part 4 asks of both sides:
//   callBaseOf(call)             the call base of a call (4.2-02 to 4.2-05), its lines, and what the call carries
//   callDigestOf(lines)          the call digest, the value of `obt.call` (4.2-01)
//   kbClaimsFor(call, o)         the payload of the KB-JWT a CALLER signs (4.1-03): it holds no key and signs nothing
//   callNamedBy(kbClaims)        the digest of the call that a KB-JWT's payload names, or null: the ONE reader of a call proof
//   checkCall(call, options)     the RECEIVER's check, rows (1) to (4) of 6-01, with the code of 6-02
//   receiverIdProblem(b, id)     what is wrong with the written form of a receiver id (4.1-04), or null
//
// A call:
//   { binding: 'http', method, target, fields, content }
//        method   as sent; target: the request target in origin form, as sent; fields: the request's header fields as
//        the receiver got them, a list of [name, value] (a field that came twice is twice in the list); content: the
//        bytes of the content after any content coding (a Uint8Array), or left out for no content
//   { binding: 'mcp', request }
//        request  the JSON-RPC request as it came: its text, or its bytes (UTF-8)
//   { binding: 'a2a', request, form, tenant }
//        form     'jsonrpc': request is the JSON-RPC request, and its `params` is the SendMessageRequest;
//                 'http+json': request is the content, the SendMessageRequest itself; tenant: the tenant the request's
//                 path names, when it names one (4.2-04)
//
// checkCall options:
//   receiver     this receiver's own id (4.1-04). A wrong form is the receiver's own error: a TypeError.
//   now          a Date: the time of the check (default: the clock)
//   checkKey     async (key) => the result of checkKey (index.mjs) for the Business Key of the call. `key` is the
//                presentation as sent, WITHOUT its KB-JWT: this check reads the KB-JWT itself (row 3), so that a bad
//                binding is `bad_binding` and never `bad_key`. So its `holder` step is not run, and its result
//                is not complete: that is the usual answer here. A result that says `valid` and not complete,
//                and whose steps do not show that the key binding is the one step left out (no claim rules, no
//                type metadata, no steps), is `bad_key`: index.mjs keyCheckGaps.
//                It is asked only for a call whose KB-JWT holds for the `cnf` key that the credential states
//                (row 3 is read first), so it may read the network: no caller without that key makes it do so.
//   checkPermit  async (permit, keyResult) => the result of checkPermit (permit.mjs), with `key: keyResult` in its
//                options. Left out: this receiver takes no permit, and a call with one is `bad_permit`.
//   keySealed    async (keyShown) => true when the Business Key of the call is sealed by an issuer on the OBT issuer
//                list: `(await keySealOf(keyShown, { issuerList, now })).sealed` (or the anchors of now and
//                `standby`, as checkKey gets them)
//                (index.mjs), the first three steps of the key check, which read NO network. It is asked once, after
//                the KB-JWT's signature and audience hold. Only a call whose key is sealed spends a nonce (6-03): a
//                key that the caller made itself is not sealed, its nonce is not taken, and the key check refuses it.
//   takeNonce    (nonce) => the NumericDate at which this receiver gave that nonce, or undefined when it holds no
//                such nonce (it gave none, or the nonce was taken before). It TAKES the nonce: a second call gets
//                undefined (4.3-03, 6-03). It may be async. makeNonceStore gives one for one process. The check asks
//                it once, for a call whose form holds, whose KB-JWT passed its signature (with the `cnf` key that
//                the credential states) and names this receiver (`aud`), and whose Business Key is sealed by a listed
//                issuer (`keySealed`): BEFORE the key check and any read of the network, whatever the answer of the
//                call is then. A call that is refused for its form, its KB-JWT or its audience, or whose key no
//                listed issuer sealed, asks it nothing, and spends no nonce (6-03).
//   peekNonce    (nonce) => the NumericDate at which this receiver gave that nonce, or undefined, as takeNonce, but it
//                takes NOTHING (the store's `peek`). Optional. It is asked only for a KB-JWT that 6-02 would refuse
//                with `again` for its `iat` alone: when the nonce was given more than 300 seconds after that `iat`,
//                the caller's clock is behind, a call made again does not change it, and the word is `final`. A
//                peekNonce that throws or rejects, or answers no NumericDate, or a time after the receiver's clock,
//                leaves the word `again`.
//   subtle       a SubtleCrypto (default: globalThis.crypto.subtle)
// The answer:   { ok: true, code: 'ok', binding, keyDigest, permitDigest, signedWith, obtCall, nonce, iat, steps, deal, parts }
//          or   { ok: false, code, rule, word, detail, missing? }: the first check that did not pass (6-02), in the
//               order (1), (3), (2), the ask, (4): the KB-JWT is read before the key and the permit are checked.
//               `word` is `again` when the call made again may pass: with a new nonce and no other change
//               (`no_presentation`, made again with a presentation; `bad_nonce`, and `bad_key` or `bad_permit` when the key
//               check or the permit check answered `do_not_rely` because a read failed or a step was not made - not
//               for a cancel or a permit of another key, NEVER_PASS - or its key check was not whole), or, for
//               `member_not_shown` (version 1, draft, Part 4 4.4-03), with a key that shows the members that
//               `missing` names: a key that has no such member never passes. It is `final` otherwise.
// A call comes from outside: whatever it holds, the check gives an answer and does not throw. A TypeError is for the
// receiver's own arguments only (a receiver id in a wrong form, no takeNonce, a result of another credential).
// A key check or a permit check that could not read its text (`keyDigest` or `permitDigest` null: the package's own
// checks answer so for a text that does not decode) is no such error: the text is the caller's, and the call is
// `bad_key` or `bad_permit`.
//
// Not here: row (5) of 6-01, the deal steps of the call (Part 11 clause 9). The answer lists them in the order of the
// call; the receiver checks each with checkStep.
import { duplicateMemberName } from './iJson.mjs';
import { KEY_BINDING_MAX_AGE_S, b64urlToBytes, bytesToB64url, decodeJws, holderBindingOf, keyCheckGaps, keyDigestOf, nowOf, stepsShow } from './index.mjs';
import { permitDigestOf } from './permit.mjs';
import { claimsOf, notAsSigned, readClaims } from './obtClaim.mjs';
import { subtleOf } from './webCrypto.mjs';

/** The key of Present in an MCP request's `_meta` (5.2-01). */
export const PRESENT_META = 'eu.openbusinesstrust/present';
/** The URI of the A2A extension (5.3-01), and the key of its entry in a Message's `metadata` (5.3-03). */
export const PRESENT_A2A = 'https://openbusinesstrust.eu/a2a/present/v0';
/** The first line of every call base (4.2-02 to 4.2-04). */
export const CALL_BASE_1 = 'obt-call-1';
/** A nonce is good for this many seconds after the receiver gave it (4.3-01). */
export const NONCE_LIFE_S = 300;
/** DRAFT (the door text, 5.1-01, ruled on 7 December): a call carries at most this many deal steps. */
export const CALL_MAX_STEPS = 8;
/** The request of an MCP or A2A call nests its arrays and objects at most this deep (Part 4 OBT-PRS-6-01 (1)). */
export const REQUEST_MAX_DEPTH = 64;
/**
 * Each code of this check with the row of Part 4 it comes from (6-02). A code that comes from more than one row names
 * each of them (`call_changed`: the form of the proof at row (3), the digest at row (4)); an answer's `rule` is the ONE
 * row that refused. `bad_step` (row 5) is the step check's.
 */
export const CALL_CODES = Object.freeze({
  ok: null,
  no_presentation: '6-02', bad_form: '6-01 (1)', bad_key: '6-01 (2)', bad_permit: '6-01 (2)',
  bad_binding: '6-01 (3)', wrong_audience: '6-01 (3)', bad_nonce: '6-01 (3)', call_changed: '6-01 (3) or 6-01 (4)',
  // Version 1 (draft): the key passes, and it does not show a member that the receiver's ask names. Word: `again`.
  member_not_shown: '4.4-03',
});

// ---- the receiver's ask (version 1, draft): which members of a Business Key a call must show ----
/**
 * The members of a Business Key that a holder may hide, in the order of Part 1 OBT-KEY-6.2-01. A receiver's ask names
 * some of them, and no other member: a member that a key always shows needs no ask.
 */
export const KEY_ASK_MEMBERS = Object.freeze(['business.name', 'business.tax_id', 'business.vat_id', 'business.euid', 'business.lei', 'facts.invoiced_net_at_least_eur', 'facts.volume_period']);
/** The response field that carries a receiver's ask with each nonce (HTTP), and its place beside the nonce in MCP. */
export const NEEDS_FIELD = 'OBT-Needs';
export const NEEDS_META = 'eu.openbusinesstrust/needs';
/** The fault of an ask as a text, or null: a list of 1 to 7 of those members, each once, in that order. */
export function needsFault(needs) {
  if (!Array.isArray(needs) || needs.length < 1 || needs.length > KEY_ASK_MEMBERS.length) return 'an ask is a list of 1 to 7 members of a Business Key';
  let last = -1;
  // Read by index ([...needs]): a hole is no name.
  for (const name of [...needs]) {
    const at = typeof name === 'string' ? KEY_ASK_MEMBERS.indexOf(name) : -1;
    if (at < 0) return 'an ask names only members of a Business Key that a holder may hide (Part 1 OBT-KEY-6.2-01)';
    if (at <= last) return 'an ask names each member once, in the order of Part 1 OBT-KEY-6.2-01';
    last = at;
  }
  return null;
}
/**
 * A READER of an ask (a door file's `takes.needs`, the field `OBT-Needs`, the ask of an MCP or an A2A answer) reads at
 * most this many names, each in the form of a member name. A later version may let a holder hide a member that this
 * version does not know: an older reader IGNORES a name that it does not know. That is safe, because the door itself
 * holds a call to its ask (it refuses `member_not_shown`): the reader only shows less than a newer one would.
 */
export const ASK_MAX_NAMES = 32;
/** The form of a member name in an ask: lower-case words joined by a full stop, 64 characters at most (`business.vat_id`). */
const ASK_NAME = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/u;
/**
 * An ask AS A READER READS IT: the names of it that this version knows, in the order of Part 1 OBT-KEY-6.2-01.
 *   null   it is no ask in its form: no list of 1 to ASK_MAX_NAMES names, a name that is no member name, a name
 *          twice, or two names that this version knows out of their order
 *   []     an ask in its form that names no member that this version knows: for this reader it is no ask
 * A name that this version does not know may stand at any place: a later version puts a new member where its own
 * order has it. (The RECEIVER's own ask stays strict: needsFault. A receiver asks only for what its own version knows.)
 */
export function needsRead(needs) {
  if (!Array.isArray(needs) || needs.length < 1 || needs.length > ASK_MAX_NAMES) return null;
  const seen = new Set(); const known = [];
  let last = -1;
  // Read by index ([...needs]): a hole is no name.
  for (const name of [...needs]) {
    if (typeof name !== 'string' || name.length > 64 || !ASK_NAME.test(name) || seen.has(name)) return null;
    seen.add(name);
    const at = KEY_ASK_MEMBERS.indexOf(name);
    if (at < 0) continue; // a member of a later version: ignored
    if (at <= last) return null;
    last = at;
    known.push(name);
  }
  return known;
}
/** The ask of a list (MCP: beside the nonce; A2A: `needs` of the entry, or of the error detail's metadata once its JSON text is read): the names that this version knows, or null: no ask for this reader. */
export function needsOfList(list) {
  const known = needsRead(list);
  return known === null || known.length === 0 ? null : known;
}
/** The ask of the field `OBT-Needs`: the names, separated by a comma with no space; the ones that this version knows. null: no ask for this reader. */
export function needsOfText(text) {
  if (typeof text !== 'string' || text === '' || text.length > ASK_MAX_NAMES * 65) return null;
  return needsOfList(text.split(','));
}
/**
 * The members of an ask that a checked Business Key does not show. `claims`: the claims that the key check gives
 * back: a hidden member is not in them. The reader names no member that the ask does not name.
 */
export function membersNotShown(claims, needs) {
  notAsSigned(claims, 'claims');
  return needs.filter((path) => {
    const [group, name] = path.split('.');
    const held = isObject(claims) && isObject(claims[group]) ? claims[group] : {};
    return !Object.hasOwn(held, name) || held[name] === undefined || held[name] === null;
  });
}
/**
 * For a CALLER: may it follow an ask that came in an answer (the field `OBT-Needs`, beside the nonce)? That ask is not
 * signed. Where the receiver serves a door file, the signed file decides: the caller follows the ask only when the
 * file's `takes.needs` names every member of it, and refuses an ask that names more. `doorNeeds`: `takes.needs` of
 * the door file as checkDoor gives it (null: the file names none that this version knows, so an answer may ask for
 * none). Both are read as a reader reads an ask (needsRead): a name that this version does not know is ignored on
 * both sides, since the caller can show no such member. An ask that names no member that this version knows asks
 * this caller for nothing: it is within every door. An ask that is not in its form is within none.
 */
export function askWithinDoor(ask, doorNeeds) {
  const known = needsRead(ask);
  if (known === null) return false;
  return known.every((name) => Array.isArray(doorNeeds) && doorNeeds.includes(name));
}

const enc = new TextEncoder();
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => Object.hasOwn(o, k);
/** A refusal. `rule`: the row that refused; left out for a code that comes from one row. */
const fail = (code, detail, word = 'final', rule = CALL_CODES[code]) => ({ ok: false, code, rule, word, detail });
/**
 * The steps of a `do_not_rely` that no later call can change (6-02: the word `final`), by step id. `status`: a status of
 * 1 on a list the check read, also one issued after the time of the check, or a cancel note the receiver took (Part 2
 * clause 9.1); a cancelled key or permit is never valid again (Part 1 OBT-KEY-9-01, Part 2 OBT-PMT-9-01). `anchor`, of a
 * permit (Part 6 clause 6.9): it names another Business Key, or its key names no P-256 holder key (the key of the call
 * passed row (2) before its permit is checked, so `key_not_valid` is that case here). Every other `do_not_rely` is a
 * read that failed or a step not made: `again`. A key's check gives `status_invalid` only (Part 6 clause 5.3).
 */
const NEVER_PASS = Object.freeze({ status: Object.freeze(['status_invalid', 'cancelled_after', 'permit_cancelled']), anchor: Object.freeze(['wrong_key', 'key_not_valid']) });
/** 6-02: `again` when the receiver's own check could not say (`do_not_rely`, and its steps show nothing of NEVER_PASS;
 * a result with no steps cannot show it), so the same credential may pass later; `final` otherwise. */
const wordOf = (verdict, steps) => (verdict === 'do_not_rely' && !stepsShow(steps, NEVER_PASS) ? 'again' : 'final');
/** The verdicts of the key check and the permit check that a detail may name: a result's own text never goes into a detail. */
const VERDICTS = ['not_valid', 'do_not_rely', 'unknown_issuer'];
const sha256 = async (subtle, bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
/** An object without some of its members. Each member stays an own member, `__proto__` too. */
const without = (o, names) => Object.fromEntries(Object.entries(o).filter(([k]) => !names.includes(k)));

// ---- the forms of what a call carries: each is one line of a call base, so none holds a line feed ----
/** A Business Key or an Agent Permit as shown: base64url parts, `.` and `~` (RFC 9901 clause 4). */
const SHOWN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+~(?:[A-Za-z0-9_-]+~)*(?:[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)?$/u;
/** A deal step in its compact form (Part 11 6.1-01). */
const COMPACT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u;
/** A `deal` (Part 11 5.3-02): 22 base64url characters that encode 128 bits. */
export const DEAL_PATTERN = '^[A-Za-z0-9_-]{21}[AQgw]$';
const DEAL = new RegExp(DEAL_PATTERN, 'u');
/**
 * The form of a `deal` (Part 11: 128 bits in base64url, 22 characters), as the step form has it (`random128` in
 * deal-step-v0.schema.json: the vectors file holds that pattern, and the test compares). For a receiver that reads
 * `OBT-Deal` in a call that does not present (5.1-04): this check does not run on such a call.
 */
export const isDeal = (value) => typeof value === 'string' && DEAL.test(value);
/** An HTTP method (RFC 9110 clause 5.6.2: a token). */
const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u;
/** A request target in origin form: a path and maybe a query, visible ASCII, no fragment (no `#`). */
const TARGET = /^\/[\x21\x22\x24-\x7E]*$/u;
/** A JSON-RPC method on one line: visible ASCII. */
const METHOD = /^[\x21-\x7E]+$/u;
/** A lone surrogate: a string that holds one is not I-JSON (RFC 7493 clause 2.1), and JCS has no form for it. */
const LONE_SURROGATE = /\p{Surrogate}/u;

// ---- JCS (RFC 8785) of a value that JSON.parse gave ----
/** The JCS of a parsed JSON value. Numbers are written as ECMAScript writes them (clause 3.2.2.3), members are sorted by UTF-16 code units (3.2.3). */
function jcs(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(jcs).join(',')}]`;
  return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${jcs(v[k])}`).join(',')}}`;
}

/**
 * What stops a request text from having one reading and one digest (6-01 (1)), or null: it is not JSON; a member name
 * is twice in one object; a whole number is above 2^53 - 1; a number is not written as JCS writes it; a string holds a
 * lone surrogate; it nests deeper than REQUEST_MAX_DEPTH (so that no reader of it runs out of stack).
 */
function requestFault(text) {
  let value;
  try { value = JSON.parse(text); } catch { return 'the request is not JSON'; }
  const twice = duplicateMemberName(text);
  if (twice !== null) return 'a member name is twice in one object (I-JSON, RFC 7493)';
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') { i++; while (text[i] !== '"') i += text[i] === '\\' ? 2 : 1; continue; }
    if (c === '{' || c === '[') { depth += 1; if (depth > REQUEST_MAX_DEPTH) return `the request nests deeper than ${REQUEST_MAX_DEPTH} arrays and objects`; continue; }
    if (c === '}' || c === ']') { depth -= 1; continue; }
    if (c !== '-' && (c < '0' || c > '9')) continue;
    let j = i + 1;
    while (j < text.length && '0123456789+-.eE'.includes(text[j])) j++;
    const token = text.slice(i, j);
    const n = Number(token);
    if (Number.isInteger(n) && Math.abs(n) > Number.MAX_SAFE_INTEGER) return 'a whole number is above 2^53 - 1 (I-JSON, RFC 7493)';
    if (JSON.stringify(n) !== token) return 'a number is not written as JCS writes it (RFC 8785 clause 3.2.2.3)';
    i = j - 1;
  }
  const lone = (v) => (typeof v === 'string' ? LONE_SURROGATE.test(v)
    : Array.isArray(v) ? v.some(lone)
      : isObject(v) ? Object.entries(v).some(([k, x]) => LONE_SURROGATE.test(k) || lone(x)) : false);
  if (lone(value)) return 'a string holds a lone surrogate (I-JSON, RFC 7493)';
  return null;
}

/** The text of a request that came as a text or as bytes, or null when the bytes are not UTF-8. */
function textOf(request) {
  if (typeof request === 'string') return request;
  if (request instanceof Uint8Array) { try { return strictText.decode(request); } catch { return null; } }
  throw new TypeError('request is the request as it came: a text, or its bytes');
}

/** `shown` (up to and with the last `~`) and the KB-JWT after it (empty: none) of a credential as sent. */
function partsOf(credential) {
  const i = credential.lastIndexOf('~');
  return { shown: credential.slice(0, i + 1), kb: credential.slice(i + 1) };
}

/** The deal steps a call carries: a list of 1 to CALL_MAX_STEPS compact forms. */
const stepsFault = (steps) => (!Array.isArray(steps) || steps.length < 1 || steps.length > CALL_MAX_STEPS || !steps.every((s) => typeof s === 'string' && COMPACT.test(s))
  ? `the deal steps of a call are 1 to ${CALL_MAX_STEPS} compact forms` : null);

/** The members of a presentation in an MCP or A2A request: `key`, and `permit` when there is one. */
function credentialsFault(key, permit) {
  if (typeof key !== 'string' || !SHOWN.test(key)) return '`key` is not a Business Key as shown';
  if (permit !== undefined && (typeof permit !== 'string' || !SHOWN.test(permit))) return '`permit` is not an Agent Permit as shown';
  return null;
}

// ---- the three bindings: what the call carries, and the lines of its call base before the last one ----
const OBT_FIELDS = ['obt-key', 'obt-permit', 'obt-step', 'obt-deal'];

async function readHttp(call, subtle) {
  const { method, target, fields, content } = call;
  if (!Array.isArray(fields) || !fields.every((f) => Array.isArray(f) && f.length === 2 && typeof f[0] === 'string' && typeof f[1] === 'string')) throw new TypeError('fields is the list of the request\'s header fields: [name, value] for each');
  if (content !== undefined && !(content instanceof Uint8Array)) throw new TypeError('content is the bytes of the content, or left out');
  const got = new Map();
  for (const [name, value] of fields) {
    const n = name.toLowerCase();
    if (OBT_FIELDS.includes(n)) got.set(n, [...(got.get(n) ?? []), value]);
  }
  if (!got.has('obt-key')) return fail('no_presentation', 'the request has no OBT-Key field', 'again');
  for (const [n, values] of got) {
    if (values.length > 1) return fail('bad_form', `the field ${n} is twice in the request (5.1-01)`);
    if (values[0] === '') return fail('bad_form', `the field ${n} is empty (5.1-01)`);
  }
  const one = (n) => (got.has(n) ? got.get(n)[0] : undefined);
  const key = one('obt-key'); const permit = one('obt-permit'); const step = one('obt-step'); const deal = one('obt-deal');
  const bad = credentialsFault(key, permit);
  if (bad) return fail('bad_form', bad);
  const steps = step === undefined ? [] : step.split(',');
  if (step !== undefined && stepsFault(steps)) return fail('bad_form', `OBT-Step: ${stepsFault(steps)}, separated by a comma with no space (5.1-01)`);
  if (deal !== undefined && !DEAL.test(deal)) return fail('bad_form', 'OBT-Deal is not a `deal` as the steps write it (5.1-04)');
  if (typeof method !== 'string' || !TOKEN.test(method)) return fail('bad_form', 'the method is not an HTTP method');
  if (typeof target !== 'string' || !TARGET.test(target)) return fail('bad_form', 'the request target is not in origin form');
  const contentLine = bytesToB64url(await sha256(subtle, content ?? new Uint8Array(0)));
  return { ok: true, key, permit, steps, deal: deal ?? null, parts: null, head: [CALL_BASE_1, 'http', method, target, contentLine, step ?? '', deal ?? ''] };
}

/** The request of an MCP or A2A call as one JSON object, or the refusal. */
function readRequest(request) {
  const text = textOf(request);
  if (text === null) return fail('bad_form', 'the request is not UTF-8');
  const fault = requestFault(text);
  if (fault) return fail('bad_form', fault);
  const value = JSON.parse(text);
  return isObject(value) ? { ok: true, value } : fail('bad_form', 'the request is not a JSON object');
}

function readMcp(call) {
  const r = readRequest(call.request);
  if (!r.ok) return r;
  const req = r.value;
  const params = isObject(req.params) ? req.params : null;
  const meta = params !== null && isObject(params._meta) ? params._meta : null;
  const present = meta !== null && has(meta, PRESENT_META) ? meta[PRESENT_META] : undefined;
  if (!isObject(present) || !has(present, 'key')) return fail('no_presentation', `the request's _meta holds no key under ${PRESENT_META}`, 'again');
  const bad = credentialsFault(present.key, present.permit) ?? (has(present, 'steps') ? stepsFault(present.steps) : null);
  if (bad) return fail('bad_form', bad);
  if (typeof req.method !== 'string' || !METHOD.test(req.method)) return fail('bad_form', 'the method of the request is not one line of visible ASCII');
  // 4.2-03: `key` and `permit` out of the present member; the member out when it is then empty; `_meta` too.
  const rest = without(present, ['key', 'permit']);
  const restMeta = Object.keys(rest).length === 0 ? without(meta, [PRESENT_META]) : { ...without(meta, [PRESENT_META]), [PRESENT_META]: rest };
  const digested = Object.keys(restMeta).length === 0 ? without(params, ['_meta']) : { ...without(params, ['_meta']), _meta: restMeta };
  return { ok: true, key: present.key, permit: present.permit, steps: present.steps ?? [], deal: null, parts: present.parts ?? null, head: [CALL_BASE_1, 'mcp', req.method, jcs(digested)] };
}

function readA2a(call) {
  if (call.form !== 'jsonrpc' && call.form !== 'http+json') throw new TypeError('form is jsonrpc or http+json');
  if (call.tenant !== undefined && (call.form !== 'http+json' || typeof call.tenant !== 'string')) throw new TypeError('tenant is the tenant the path of an HTTP+JSON request names, a text');
  const r = readRequest(call.request);
  if (!r.ok) return r;
  const sent = call.form === 'jsonrpc' ? r.value.params : r.value;
  const message = isObject(sent) && isObject(sent.message) ? sent.message : null;
  const metadata = message !== null && isObject(message.metadata) ? message.metadata : null;
  const entry = metadata !== null && has(metadata, PRESENT_A2A) ? metadata[PRESENT_A2A] : undefined;
  const present = isObject(entry) && has(entry, 'present') ? entry.present : undefined;
  if (!isObject(present) || !has(present, 'key')) return fail('no_presentation', 'the Message\'s metadata holds no key under the extension\'s URI', 'again');
  const bad = credentialsFault(present.key, present.permit) ?? (has(entry, 'steps') ? stepsFault(entry.steps) : null);
  if (bad) return fail('bad_form', bad);
  // 4.2-04: over HTTP+JSON the tenant comes from the request's path. A content that names another is two readings.
  if (call.tenant !== undefined && has(sent, 'tenant') && sent.tenant !== call.tenant) return fail('bad_form', 'the content names another tenant than the request\'s path');
  const whole = call.tenant === undefined ? sent : { ...without(sent, ['tenant']), tenant: call.tenant };
  // `present` out of the extension's entry; the entry stays, even when it is then empty.
  const digested = { ...without(whole, ['message']), message: { ...without(message, ['metadata']), metadata: { ...without(metadata, [PRESENT_A2A]), [PRESENT_A2A]: without(entry, ['present']) } } };
  return { ok: true, key: present.key, permit: present.permit, steps: entry.steps ?? [], deal: null, parts: entry.parts ?? null, head: [CALL_BASE_1, 'a2a', 'message', jcs(digested)] };
}

async function readCall(call, subtle) {
  if (!isObject(call)) throw new TypeError('call is an object with binding http, mcp or a2a');
  const r = call.binding === 'http' ? await readHttp(call, subtle) : call.binding === 'mcp' ? readMcp(call) : call.binding === 'a2a' ? readA2a(call) : null;
  if (r === null) throw new TypeError('call.binding is http, mcp or a2a');
  if (!r.ok) return r;
  // 4.1-02: exactly one KB-JWT, on the permit when there is one, on the key otherwise. Before a caller has signed, none.
  const k = partsOf(r.key); const p = r.permit === undefined ? null : partsOf(r.permit);
  // 4.2-05: the last line is the digest of `key` as sent when the KB-JWT is on the permit, and empty otherwise.
  const last = p === null ? '' : bytesToB64url(await sha256(subtle, enc.encode(r.key)));
  return { ...r, k, p, lines: [...r.head, last] };
}

/** The call digest (4.2-01), the value of `obt.call`: `sha256:` and the base64url of the SHA-256 of the lines, each ended by one LF. */
export async function callDigestOf(lines, subtle = subtleOf()) {
  if (!Array.isArray(lines) || !lines.every((l) => typeof l === 'string' && !/[\r\n]/u.test(l))) throw new TypeError('lines is the list of the lines of a call base; a line holds no line feed');
  return `sha256:${bytesToB64url(await sha256(subtle, enc.encode(lines.map((l) => `${l}\n`).join(''))))}`;
}

/**
 * The call base of a call (4.2-02 to 4.2-05): { ok: true, lines, obtCall, key, permit, steps, deal, parts }, or the
 * refusal of a call that has no presentation or not its form. For a caller and for a receiver: the KB-JWT is in no
 * line, so a caller makes the base before it signs.
 */
export async function callBaseOf(call, subtle = subtleOf()) {
  const r = await readCall(call, subtle);
  if (!r.ok) return r;
  return { ok: true, lines: r.lines, obtCall: await callDigestOf(r.lines, subtle), key: r.key, permit: r.permit ?? null, steps: r.steps, deal: r.deal, parts: r.parts };
}

/** The names of the top level of the KB-JWT of a call (RFC 9901 clause 4.3, each required): with `obt`, all that it holds. */
export const CALL_PROOF_TOP = Object.freeze(['iat', 'aud', 'nonce', 'sd_hash']);

/**
 * The form of a call digest (4.2-01): `sha256:` and the base64url of 32 bytes with no padding. That is 43 characters,
 * and the last one holds 4 bits of the digest and 2 bits that are 0: one of 16 characters, so a digest has one
 * spelling only.
 */
const CALL_DIGEST = /^sha256:[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;

/**
 * The digest of the call that a call proof names, or null. `kbClaims`: the payload of a KB-JWT as signed. It names a
 * call when it holds exactly `iat`, `aud`, `nonce`, `sd_hash` and `obt`, and `obt` holds exactly `call`, a call digest
 * in its form (4.2-01: `sha256:` and 43 base64url characters, no padding; Part 0 clause 9.1). A `call` that is another
 * text is no call digest, so the proof names no call: it is refused as a proof with no form, before a nonce is spent.
 * The ONE reader of a call proof: checkCall holds a call to it (row (4)), and a receiver that holds a
 * KB-JWT's claims from a check of its own (`kbClaims` of checkPermit) reads the call HERE, never `obt.call` by hand: by
 * hand, a proof with more in `obt`, or with a name more at its top level, would read as a call's. It checks no
 * signature and no time: those are the key check's and the permit check's.
 */
export function callNamedBy(kbClaims) {
  const proof = readClaims(kbClaims, CALL_PROOF_TOP);
  // Exactly: every one of the four claims of RFC 9901 is there too (readClaims allows them; it does not ask for them).
  if (!proof.ok || !CALL_PROOF_TOP.every((name) => Object.hasOwn(kbClaims, name))) return null;
  return Object.keys(proof.own).join(',') === 'call' && typeof proof.own.call === 'string' && CALL_DIGEST.test(proof.own.call) ? proof.own.call : null;
}

/**
 * The payload of the KB-JWT a caller signs for a call (4.1-03): `iat`, `aud`, `nonce`, `sd_hash`, and `obt` with `call`,
 * the digest of the call (the one name of OBT's own, so a member of `obt`: Part 0 clause 9.1). The call
 * carries its credentials with NO KB-JWT yet. The caller signs the payload with the `cnf` key of the permit when the
 * call has one, of the Business Key otherwise (header: typ kb+jwt, alg ES256), and puts the KB-JWT after that credential.
 */
export async function kbClaimsFor(call, { aud, nonce, iat } = {}, subtle = subtleOf()) {
  if (typeof aud !== 'string' || receiverIdProblem(isObject(call) ? call.binding : undefined, aud) !== null) throw new TypeError('aud is the receiver\'s id in its written form (4.1-04)');
  if (typeof nonce !== 'string' || nonce === '') throw new TypeError('nonce is the nonce the receiver gave');
  if (!Number.isSafeInteger(iat) || iat < 0) throw new TypeError('iat is a NumericDate');
  const r = await readCall(call, subtle);
  if (!r.ok) throw new TypeError(`the call is not ready to sign: ${r.detail}`);
  if (r.k.kb !== '' || (r.p !== null && r.p.kb !== '')) throw new TypeError('the call already carries a KB-JWT');
  const shown = r.p === null ? r.k.shown : r.p.shown;
  return claimsOf({ iat, aud, nonce, sd_hash: bytesToB64url(await sha256(subtle, enc.encode(shown))) }, { call: await callDigestOf(r.lines, subtle) });
}

// ---- the receiver id (4.1-04) ----
const ID_URL = /^(https|http):\/\/((?:[a-z0-9-]+\.)*[a-z0-9-]+|\[[0-9a-f:.]+\])(?::([1-9][0-9]{0,4}))?(\/[\x21\x24-\x3E\x40-\x7E]*)?$/u;
/** The one host an `http` receiver id may name: a receiver under test. An id is never fetched, so it reaches no host. */
const HTTP_HOST = 'localhost';
const ID_STDIO = /^stdio:[A-Za-z0-9_-]{21}[AQgw]$/u;
/**
 * What is wrong with the written form of a receiver id for a binding (4.1-04), or null. http: an origin. mcp: the
 * endpoint URL, or `stdio:` and 128 bits in base64url. a2a: the `url` of the agent interface. Scheme and host in lower
 * case, no port when it is the scheme's default, no query, no fragment. The scheme is `https`; `http` only with the
 * host `localhost`.
 */
export function receiverIdProblem(binding, id) {
  if (binding !== 'http' && binding !== 'mcp' && binding !== 'a2a') return 'the binding is http, mcp or a2a';
  if (typeof id !== 'string') return 'a receiver id is a text';
  if (binding === 'mcp' && id.startsWith('stdio:')) return ID_STDIO.test(id) ? null : 'a stdio receiver id is `stdio:` and 22 base64url characters that encode 128 bits (5.2-02)';
  const m = ID_URL.exec(id);
  if (!m) return 'a receiver id is a URL with its scheme and host in lower case, with no query and no fragment';
  if (m[1] === 'http' && m[2] !== HTTP_HOST) return 'a receiver id is an https URL; http is for the host localhost only';
  if (m[3] !== undefined && (Number(m[3]) > 65535 || Number(m[3]) === (m[1] === 'https' ? 443 : 80))) return 'a receiver id names no port above 65535, and no port that is the default of its scheme';
  if (binding === 'http' && m[4] !== undefined) return 'the receiver id of an HTTP receiver is its origin: no path';
  return null;
}

// ---- the receiver's check (6-01, rows 1 to 4) ----
export async function checkCall(call, options = {}) {
  if (!isObject(options)) throw new TypeError('options is an object');
  const { receiver, checkKey, checkPermit, takeNonce, peekNonce, needs, subtle = subtleOf() } = options;
  if (needs !== undefined && needsFault(needs) !== null) throw new TypeError(`needs is the receiver's ask, or it is left out: ${needsFault(needs)}`);
  const problem = receiverIdProblem(isObject(call) ? call.binding : undefined, receiver);
  if (problem !== null) throw new TypeError(`receiver: ${problem}`);
  if (typeof checkKey !== 'function') throw new TypeError('checkKey is a function: the key check of this receiver');
  if (checkPermit !== undefined && typeof checkPermit !== 'function') throw new TypeError('checkPermit is a function, or left out');
  if (typeof takeNonce !== 'function') throw new TypeError('takeNonce is a function: it takes a nonce out of this receiver\'s store');
  if (peekNonce !== undefined && typeof peekNonce !== 'function') throw new TypeError('peekNonce is a function that reads a nonce of this receiver\'s store and takes nothing, or it is left out');
  if (typeof options.keySealed !== 'function') throw new TypeError('keySealed is a function: is the Business Key of the call sealed by an issuer on the OBT issuer list (keySealOf of this package, with this receiver\'s issuer list)');
  const now = nowOf(options);

  // ---- (1) the form of the presentation, and of the request ----
  const r = await readCall(call, subtle);
  if (!r.ok) return r;
  const { k, p } = r;
  if (p === null ? k.kb === '' : (k.kb !== '' || p.kb === '')) return fail('bad_form', 'a presentation holds exactly one KB-JWT: on the permit when there is one, on the key otherwise (4.1-02)');

  // 6-03: a nonce is spent only by a call that passes the signature, the form and the audience of row (3): a call that is refused
  // before that spends none, so a caller with no key cannot fill a receiver's store of used nonces. The nonce is
  // taken below, as soon as the KB-JWT's signature and `aud` hold: before the key check, whose answer can change with
  // time. A call that is refused for its key and sent again later, byte for byte, does not pass.
  let kbJws = null;
  try { kbJws = decodeJws(p === null ? k.kb : p.kb); } catch { kbJws = null; }
  const named = kbJws !== null && typeof kbJws.payload.nonce === 'string' ? kbJws.payload.nonce : null;

  // ---- (3) first, with the `cnf` key as the credential states it: before any read of the network (6-01) ----
  // The checks of (2) read the network: a revocation list, and a status list at an address that the credential names.
  // A Business Key and a permit are no secret: whoever got them once can send them again. It cannot sign for them. So
  // a call whose KB-JWT fails stops here, with the code of (3), and this receiver reads no network for it. The `cnf`
  // key is read from the credential as it came, not yet checked: (2) checks the credential, and (3) is then made
  // again below, with the key that (2) read. A credential that cannot be read, or that states no `cnf` key in clear,
  // fails here too. One case stays: a business with a valid key chooses the address of its own permits' status list,
  // so it can make a receiver read that one address (a bounded read, and the receiver knows who asked).
  const shownFirst = p === null ? k.shown : p.shown;
  if (kbJws === null) return fail('bad_binding', 'the KB-JWT is not a JWS whose header and payload are I-JSON objects');
  let stated;
  try { stated = decodeJws(shownFirst.slice(0, shownFirst.indexOf('~'))).payload.cnf; } catch { stated = undefined; }
  const first = await holderBindingOf(subtle, kbJws, shownFirst, stated, {}, now, p === null ? 'key' : 'permit');
  if (first.ok === false) {
    // 6-02: `again` when only the KB-JWT's `iat` is more than 300 seconds BEFORE the receiver's clock: the call made
    // again (a new nonce, so a new KB-JWT and a new `iat`) can pass. The binding is read again at the time of its own
    // `iat`; when it then holds, and the rest of row (3) that is read before the nonce holds too (the form of the
    // proof, the audience), the time was all that failed. An `iat` more than 300 seconds AFTER it is the caller's clock,
    // which a new call does not change: `final`, so a caller that obeys the word does not loop. So is an `iat` more than
    // 300 seconds before the time at which this receiver gave the nonce that the KB-JWT names: the KB-JWT was signed
    // after that time, so the caller's clock is behind by more than 300 seconds (read with peekNonce, which takes nothing).
    const iat = kbJws.payload.iat;
    let stale = Number.isSafeInteger(iat) && iat >= 0 && iat <= 253402300799 && iat * 1000 <= now.getTime()
      && callNamedBy(kbJws.payload) !== null && kbJws.payload.aud === receiver
      && (await holderBindingOf(subtle, kbJws, shownFirst, stated, {}, new Date(iat * 1000), p === null ? 'key' : 'permit')).ok !== false;
    if (stale && peekNonce !== undefined && named !== null) {
      // A read that fails, or a time that is no NumericDate or is after the receiver's clock, says nothing: `again`.
      let given;
      try { given = await peekNonce(named); } catch { given = undefined; }
      if (Number.isSafeInteger(given) && given * 1000 <= now.getTime() && given - iat > KEY_BINDING_MAX_AGE_S) stale = false;
    }
    return fail('bad_binding', first.detail, stale ? 'again' : 'final');
  }
  // The FORM of a call's proof (4.1-03), as soon as its signature holds: exactly `iat`, `aud`, `nonce`, `sd_hash` and
  // `obt`, and `obt` exactly `call`. A KB-JWT in another form can never pass row (4), whatever its audience and its
  // nonce: it is told so here, once. It spends no nonce, the key check is not asked for it, and it is not told of a
  // member that the receiver asks for. WHICH call the proof names is row (4), after the nonce: a proof in its form
  // for another call is a replay or a changed call, and its nonce is spent.
  if (callNamedBy(kbJws.payload) === null) {
    return fail('call_changed', 'the KB-JWT is no proof of a call in its form: it holds exactly iat, aud, nonce, sd_hash and obt, and `obt` holds exactly `call`, a call digest in its form (4.1-03, 4.2-01)', 'final', '6-01 (3)');
  }
  if (kbJws.payload.aud !== receiver) return fail('wrong_audience', 'the KB-JWT names another receiver (`aud`, 4.1-04)');
  // 6-03: "... and its Business Key's chain reaches the OBT issuer list (a check that reads no network)". The `cnf`
  // key above is the one that the credential STATES: a caller can make a key pair and a text in the form of a key
  // itself, and sign for it. Only a key that a listed issuer sealed spends a nonce. The receiver's own check says so
  // (`keySealed`: keySealOf, no network). A key that is not sealed goes on to the key check with its nonce NOT taken,
  // and gets that check's own answer (`bad_key`).
  const sealed = (await options.keySealed(k.shown)) === true;
  // The signature and the audience hold, and a listed issuer sealed the key: the nonce is taken now, before any read
  // of the network, and with that it is spent.
  const givenAt = !sealed || named === null ? undefined : await takeNonce(named);
  if (sealed && (!Number.isFinite(givenAt) || now.getTime() / 1000 - givenAt > NONCE_LIFE_S)) return fail('bad_nonce', 'the nonce is not one this receiver gave and holds, or it was given more than 300 seconds before (4.3-03)', 'again');

  // ---- (2) the Business Key, and the permit ----
  const keyResult = await checkKey(k.shown);
  const keyDigest = await keyDigestOf(k.shown, subtle);
  if (!isObject(keyResult) || (keyResult.keyDigest !== null && keyResult.keyDigest !== keyDigest)) throw new TypeError('checkKey gave no result for the Business Key of this call');
  // The check could not read the text as a key, whatever verdict it names: the call names no Business Key.
  if (keyResult.keyDigest === null) return fail('bad_key', 'the key check could not read the Business Key of the call (Part 1 clause 8.2)');
  if (keyResult.verdict !== 'valid') return fail('bad_key', `the Business Key is ${VERDICTS.includes(keyResult.verdict) ? keyResult.verdict : 'not valid'} (Part 1 clause 8.2)`, wordOf(keyResult.verdict, keyResult.steps));
  // The receiver's two checks of one key do not agree: the fault is the receiver's own. Were the call taken, it
  // would pass with a nonce that was never spent.
  if (!sealed) throw new TypeError('keySealed says that no listed issuer sealed the Business Key, and checkKey says that the key is valid: the two checks of this receiver do not agree');
  // 6-01 (2), "valid (Part 1 clause 8.2)": every step of that clause but the key binding, which is row (3) here. A
  // key check that says `valid` and left another step out made no such check. `complete` true, or no word on it: as
  // before. Any other value: the steps must show that the key binding is the one step left out. The fault is this
  // receiver's own read, so the word is `again`. One rule with the anchor of a permit (keyCheckGaps).
  // `complete` is read once: a receiver's object may answer differently at a second read.
  const keyComplete = keyResult.complete;
  if (keyComplete !== undefined && keyComplete !== true) {
    const gaps = keyCheckGaps(keyResult.steps);
    if (gaps.length > 0) return fail('bad_key', `the check of the Business Key left out more than its key binding (Part 1 clause 8.2): ${gaps.join('; ')}`, 'again');
  }
  let permitResult = null; let permitDigest = null;
  if (p !== null) {
    if (checkPermit === undefined) return fail('bad_permit', 'this receiver takes no permit');
    permitResult = await checkPermit(p.shown, keyResult);
    permitDigest = await permitDigestOf(p.shown, subtle);
    if (!isObject(permitResult) || (permitResult.permitDigest !== null && permitResult.permitDigest !== permitDigest)) throw new TypeError('checkPermit gave no result for the permit of this call');
    if (permitResult.permitDigest === null) return fail('bad_permit', 'the permit check could not read the permit of the call (Part 2 clause 8.3)');
    if (permitResult.verdict !== 'valid') return fail('bad_permit', `the permit is ${VERDICTS.includes(permitResult.verdict) ? permitResult.verdict : 'not valid'} (Part 2 clause 8.3)`, wordOf(permitResult.verdict, permitResult.steps));
    if (!isObject(permitResult.signer) || permitResult.signer.subId !== keyDigest) return fail('bad_permit', 'the permit names another Business Key than the one of the call (`sub_id`, 4.1-01)');
  }

  // ---- (3) again, with the cnf key that (2) read: signed with it, fresh, over what was shown ----
  // The receiver and the nonce held above, and neither changed. The key is the one thing that (2) can change.
  const holder = p === null ? { shown: k.shown, kb: k.kb, result: keyResult, noun: 'key' } : { shown: p.shown, kb: p.kb, result: permitResult, noun: 'permit' };
  const bound = await holderBindingOf(subtle, kbJws, holder.shown, isObject(holder.result.claims) ? holder.result.claims.cnf : undefined, {}, now, holder.noun);
  if (bound.ok === false) return fail('bad_binding', bound.detail);
  const kb = kbJws.payload;

  // ---- the receiver's ask (version 1, draft): the key shows each member that the ask names ----
  // After the key (2), and after the proof of possession (3) with the `cnf` key of the key or the permit that signed
  // the call: only a caller that proved it is told that it showed too little (an outside agent with a permit too).
  // The word is `again`: the call passes when its key shows the members `missing` names.
  if (needs !== undefined) {
    const missing = membersNotShown(keyResult.claims, needs);
    if (missing.length > 0) return { ...fail('member_not_shown', 'the Business Key of the call does not show a member that this receiver asks for (its ask names it)', 'again'), missing };
  }

  // ---- (4) the call digest ----
  // The proof names the call in `obt.call`. A proof in any other form does not name this call: no `obt`, an `obt`
  // that is no object or holds more than `call`, a name at the top level that a call's KB-JWT does not hold (the
  // `obt_call` of before the naming rule too), a registered name in `obt`.
  const obtCall = await callDigestOf(r.lines, subtle);
  if (callNamedBy(kb) !== obtCall) {
    return fail('call_changed', 'the KB-JWT names another call than the one that came: `obt.call` is not the digest of this call (4.2)', 'final', '6-01 (4)');
  }

  return { ok: true, code: 'ok', binding: call.binding, keyDigest, permitDigest, signedWith: holder.noun, obtCall, nonce: kb.nonce, iat: kb.iat, steps: [...r.steps], deal: r.deal, parts: r.parts };
}

// ---- a nonce store for one process (4.3-04, 4.3-05) ----
/** The bytes of a nonce of 4.3-04: 16 random bytes, the time it was given (8 bytes), the first 16 bytes of the MAC. */
const NONCE_BYTES = 40;
/** A nonce of 4.3-04 as a text: the one base64url spelling of 40 bytes (54 characters; the last one holds two bits). */
const NONCE_FORM = /^[A-Za-z0-9_-]{53}[AQgw]$/u;

/**
 * A receiver's nonces, for one process (OBT-PRS-4.3-04, 4.3-05).
 *
 * `give()` makes a nonce and keeps NOTHING: 16 random bytes, then the time (a NumericDate, 8 bytes, big-endian), then
 * the first 16 bytes of an HMAC-SHA-256 over those 24 bytes under a key of this store, in base64url. So no caller can
 * make the store forget a nonce that it gave: there is none to forget.
 *
 * `take(nonce)` gives the NumericDate at which the nonce was given, and marks the nonce as used; or `undefined`: it is
 * no nonce of this store (its MAC holds under no key of the store, or under a replaced key with a time after the
 * replacement), it was given after the store's clock or more than NONCE_LIFE_S before it, it was used before, or the
 * store has no room to keep one more used nonce. The store's clock is the latest second that `now` ever gave: it
 * never goes back, and it is read after the MAC, in one step with the mark. A used nonce is
 * kept until NONCE_LIFE_S after its own time, when it is too old to pass in any case: it is never dropped before, and a
 * store that is full refuses, so a used nonce never passes a second time. A nonce that was refused for no room is not
 * marked as used: the same call can pass later, while the nonce's NONCE_LIFE_S run.
 *
 * `replaceKey()` gives the store a new key. The key before it counts for NONCE_LIFE_S more, so a nonce that was given
 * just before is not lost. `size`: the used nonces that the store keeps now.
 *
 * `now`: () => NumericDate (default: the clock); `random`: (n) => n random bytes (default: the platform's secure
 * source; the store asks for 32 bytes for a key and 16 for a nonce); `max`: the most used nonces kept (default
 * 100 000). `give` and `take` answer with a promise: the MAC is WebCrypto's.
 * A receiver with more than one process needs a store they share: this one is for one process.
 */
export function makeNonceStore({ now = () => Math.floor(Date.now() / 1000), random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n)), max = 100000, subtle = subtleOf() } = {}) {
  if (typeof now !== 'function' || typeof random !== 'function' || !Number.isSafeInteger(max) || max < 1) throw new TypeError('now and random are functions, and max is a whole number above 0');
  // The store's clock never goes back: it is the latest second that `now` ever gave. A clock that steps back would
  // else make the store forget, in the eyes of a later call, a nonce that it swept as too old (4.3-05: "never
  // forgets one before"). After a step forward and a correction the store's clock stands still until `now` passes it.
  let latest = 0;
  const clock = () => { const t = now(); if (!Number.isSafeInteger(t) || t < 0) throw new TypeError('now gives a NumericDate: a whole number of seconds from 0'); if (t > latest) latest = t; return latest; };
  const bytesOf = (n) => { const b = random(n); if (!(b instanceof Uint8Array) || b.length !== n) throw new TypeError(`random gives ${n} bytes`); return b; };
  // A key is a promise of WebCrypto's key. A failed import is told by the first give or take that needs the key.
  const keyOf = () => { const key = subtle.importKey('raw', bytesOf(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); key.catch(() => {}); return key; };
  /** The key of now first, then each key that was replaced, with the time it was replaced. */
  let keys = [{ key: keyOf(), replacedAt: null }];
  const macOf = async (key, head) => {
    const mac = new Uint8Array(await subtle.sign('HMAC', await key, head));
    if (mac.length !== 32) throw new TypeError('subtle gives an HMAC-SHA-256 of 32 bytes');
    return mac.subarray(0, 16);
  };
  /** The same 16 bytes, read to the end whatever differs (no early exit tells a caller how much of a MAC it guessed). */
  const sameMac = (a, b) => { let d = 0; for (let i = 0; i < 16; i += 1) d |= a[i] ^ b[i]; return d === 0; };
  // The used nonces, by the second in which they were given: a second goes as a whole when NONCE_LIFE_S have passed.
  const used = new Map();
  let count = 0;
  const sweep = (t) => {
    for (const [at, set] of used) if (t - at > NONCE_LIFE_S) { count -= set.size; used.delete(at); }
    // 4.3-04: "a key it replaced not more than 300 seconds before".
    keys = keys.filter((k) => k.replacedAt === null || t - k.replacedAt <= NONCE_LIFE_S);
  };
  return {
    async give() {
      const t = clock();
      const head = new Uint8Array(24);
      head.set(bytesOf(16), 0);
      new DataView(head.buffer).setBigUint64(16, BigInt(t));
      const nonce = new Uint8Array(NONCE_BYTES);
      nonce.set(head, 0);
      nonce.set(await macOf(keys[0].key, head), 24);
      return bytesToB64url(nonce);
    },
    /** When this store gave `nonce`, as `take` answers it, or undefined; it marks nothing (peekNonce of checkCall). */
    async peek(nonce) {
      if (typeof nonce !== 'string' || !NONCE_FORM.test(nonce)) return undefined;
      const bytes = b64urlToBytes(nonce);
      const head = bytes.subarray(0, 24);
      let by = null;
      for (const k of keys) if (sameMac(await macOf(k.key, head), bytes.subarray(24)) && by === null) by = k.key;
      if (by === null) return undefined;
      const t = clock();
      const key = keys.find((k) => k.key === by && (k.replacedAt === null || t - k.replacedAt <= NONCE_LIFE_S));
      if (key === undefined) return undefined;
      const given = new DataView(bytes.buffer, bytes.byteOffset).getBigUint64(16);
      if (given > BigInt(t) || BigInt(t) - given > BigInt(NONCE_LIFE_S)) return undefined;
      const at = Number(given);
      if (key.replacedAt !== null && at > key.replacedAt) return undefined;
      if (used.get(at)?.has(nonce)) return undefined;
      return at;
    },
    async take(nonce) {
      if (typeof nonce !== 'string' || !NONCE_FORM.test(nonce)) return undefined;
      const bytes = b64urlToBytes(nonce);
      // The MAC first: only a nonce that this store gave reaches the list of used nonces. This part WAITS (the MAC
      // is WebCrypto's), under each key that the store holds when the call comes.
      const head = bytes.subarray(0, 24);
      let by = null;
      for (const k of keys) if (sameMac(await macOf(k.key, head), bytes.subarray(24)) && by === null) by = k.key;
      if (by === null) return undefined;
      // From here on NOTHING WAITS. The clock is read once, after the MAC, and the age of the nonce, "used before",
      // the room and the mark are one step on that one reading. So no other call comes between the check and the
      // mark, and a call that waited over the turn of a second is held to the second in which it is decided.
      const t = clock();
      sweep(t);
      const key = keys.find((k) => k.key === by);
      if (key === undefined) return undefined; // its key ended while the call waited
      const given = new DataView(bytes.buffer, bytes.byteOffset).getBigUint64(16);
      if (given > BigInt(t) || BigInt(t) - given > BigInt(NONCE_LIFE_S)) return undefined;
      const at = Number(given);
      // The store gave no nonce under a key after it replaced that key: such a nonce is made by whoever holds the old key.
      if (key.replacedAt !== null && at > key.replacedAt) return undefined;
      if (used.get(at)?.has(nonce)) return undefined;
      // 4.3-05: no room to keep one more. The call is refused; no nonce that the store keeps is dropped.
      if (count >= max) return undefined;
      if (!used.has(at)) used.set(at, new Set());
      used.get(at).add(nonce);
      count += 1;
      return at;
    },
    replaceKey() {
      const t = clock();
      keys = [{ key: keyOf(), replacedAt: null }, ...keys.map((k) => (k.replacedAt === null ? { key: k.key, replacedAt: t } : k))];
      sweep(t);
    },
    get size() { sweep(clock()); return count; },
  };
}
