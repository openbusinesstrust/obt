// EXPERIMENTAL (OBT Part 4, the door): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// The door file: a business's signed word on where it takes steps, and what it takes there.
//   header   {"alg":"ES256","typ":"obt-door+jwt"}
//   payload  {"iat":<NumericDate>,"exp":<NumericDate>,"obt":{"from":"<key digest>","door":"<https URI>","key":"<https URI>",
//             "takes":{"versions":[0,1],"kinds":[...],"bindings":[...]}}}  and in `obt` "standing":[{"uri","step","for":[...]}]
// The naming rule (Part 0 clause 9.1): `iat` and `exp` stand at the top level, with their registered meaning; every
// other member is OBT's own, a member of `obt`. Below, and in an answer, a member is named by its own name (`from`,
// `takes`): the file's claims as ONE flat object.
// `takes` may also hold "types" (the credential types the business takes), "needs", values of a later version in its
// lists, and members of a later version: a reader ignores a value and a member that it does not know (5.4-04). A host with more than one Business Key serves the file of
// each key at /.well-known/obt-door?from=<its key digest> (5.4-02).
// `door` is there exactly when `takes.bindings` holds `http`: a business that takes steps over MCP or A2A only names
// no door. It is served at /.well-known/obt-door, and when it names a door, of the door's own host. It is no step and no register: each business serves
// its own. The holder key of the Business Key that `from` names signs it, and no other key: there is no `permit`
// member, so an outside agent cannot move a business's door.
//
// checkDoor(compact, options):
//   signer       the Business Key the reader holds for the business it wants to reach: { keyDigest, publicKey }.
//                The reader checked that key itself (Part 1): this check reads no list and no network.
//   fetchedFrom  the https URL the reader got the file from. Leave it out when the file was not fetched (a third
//                party that was shown it): the rows are named in `notChecked`.
//   now          the reader's clock, a NumericDate. Leave it out for a third party that reads an old file. The
//                `iat` may be 300 seconds after it (IAT_TOLERANCE of step.mjs: fixed, no option sets it); `exp` has
//                no such room.
//   heldIat      the latest `iat` of a door file of this business that the reader has read and checked before. Newest
//                wins: a file with an earlier `iat` is refused (`door_replaced`). Leave it out when the reader holds
//                none. A reader reads the file again before the first step of a deal, and keeps the `iat` of the answer.
// The answer:    { ok: true, code: 'ok', from, door, key, takes, standing, iat, exp, complete, notChecked }
//                (`door` is null for a business that takes no HTTP calls)
//           or   { ok: false, code, rule, detail }: the first check that did not pass.
// A file comes from outside: whatever it holds, the check gives an answer and does not throw. A TypeError is for the
// caller's own arguments only.
//
// standingFor(standing, call): the entries of `standing` that price one call. When entries with different `for` texts
// match, the longest text counts.
//
// doorOutcomeOf(fetched, options): what a business that wants to send a FIRST step holds after it asked for the
// receiver's door file (Part 11 OBT-TRM-6.1-09). `fetched`: { status, body } as the address answered, or null when
// there was no answer. `options`: those of checkDoor. It gives { read, versions, door, why }:
//   read 'door'          the file passed its check. `versions`: those that its `takes.versions` names
//   read 'no_door_file'  the address answered 404 or 410: the receiver has no door file. `versions`: [0]
//   read 'not_read'      no answer, any other status, or a file that fails its check: never "no door file". The
//                        business sends that receiver NO first step until it reads the file. `versions`: []
//
// peekDoor(compact): the `from` and the `key` of a file in its form, BEFORE its signature is checked. A reader that
// holds no Business Key yet uses it to learn where the key is served; nothing in it is proven until checkDoor passes.
import { parseIJson } from './iJson.mjs';
import { b64urlToBytes } from './index.mjs';
import { IAT_TOLERANCE } from './step.mjs';
import { needsRead } from './present.mjs';
import { readClaims } from './obtClaim.mjs';
import { subtleOf } from './webCrypto.mjs';

export const DOOR_TYP = 'obt-door+jwt';
/** The names of the top level of a door file (OBT Part 0, the naming rule): registered names, with their registered meaning. */
export const DOOR_TOP = Object.freeze(['iat', 'exp']);
/** Where a business serves its door file, on the host of its door. */
export const DOOR_PATH = '/.well-known/obt-door';
/** The longest life of a door file: `exp` is at most this many seconds after `iat` (30 days). */
export const DOOR_MAX_LIFE = 2592000;
/** A door file is at most this many characters. It is ASCII, so that many bytes too. A longer text is no door file. */
export const DOOR_MAX_CHARS = 65536;
/** The kinds of step a business may take at a door, in the order of Part 11 Annex D. A standing step is published, never sent. */
export const DOOR_KINDS = Object.freeze(['request', 'quote', 'offer', 'order', 'accept', 'decline', 'sealed', 'deliver', 'confirm']);
export const DOOR_BINDINGS = Object.freeze(['http', 'mcp', 'a2a']);
/**
 * The value of `takes.kinds` that says "this door takes a cancel note" (Part 2 clause 9.1, version 1, draft). It is no
 * kind of step, so it comes after the kinds of step, as any name that an older reader does not know (5.4-04).
 */
export const DOOR_CANCEL = 'cancel';
/** The versions of a step that this version knows (Part 11 6.1-06), lowest first. A door file may name a later one too. */
export const DOOR_VERSIONS = Object.freeze([0, 1]);
/** `takes.types` names at most this many credential types (5.4-04). */
export const DOOR_MAX_TYPES = 16;
/**
 * 5.4-02: the address at which a host serves the door file of one of its keys: `https://<host>/.well-known/obt-door`
 * with the query `from=<key digest>`. `host`: a name, with a port when it is not 443 (`shop.example`,
 * `shop.example:8443`). A TypeError for a host that is no name, and for a `from` that is no key digest.
 */
export function doorFileAddressOf(host, from) {
  const at = typeof host === 'string' ? placeOf(`https://${host}${DOOR_PATH}`, 2048, true) : null;
  // The text is the host and nothing more: what the place reads back is the text itself (no path, no query in it).
  if (at === null || at.path !== DOOR_PATH || `${at.host}${at.port === 443 ? '' : `:${at.port}`}` !== host) throw new TypeError('host is the name of an https host, in lower case, with its port when that is not 443');
  if (typeof from !== 'string' || !KEY.test(from)) throw new TypeError('from is a key digest');
  return `https://${host}${DOOR_PATH}?from=${from}`;
}
/** Each code with the row of the door draft that it comes from. */
export const DOOR_CODES = Object.freeze({
  ok: null,
  not_compact: '5.4-02', bad_base64url: '5.4-02', not_json: '5.4-02', bad_header: '5.4-02', not_at_well_known: '5.4-02',
  no_key: '5.4-03', wrong_key: '5.4-03', bad_signature: '5.4-03',
  bad_payload: '5.4-04', door_on_another_host: '5.4-04', not_the_door_asked: '5.4-04', door_replaced: '5.4-04', iat_in_future: '5.4-04', door_expired: '5.4-04',
});

const enc = new TextEncoder();
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isDate = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 253402300799;
const has = (o, k) => Object.hasOwn(o, k);
// The forms of Part 11 Annex E.1: one text for one digest (the last character holds four bits), and an https URL with
// no user part, no query and no fragment. The door file is stricter on the host and the port (below).
const DIGEST = /^sha256:[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/u;
const KEY = /^obt-key:sha256:[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/u;
const HTTPS = /^https:\/\/([A-Za-z0-9.-]+)(?::([1-9][0-9]{0,4}))?((?:\/[A-Za-z0-9._~%!$&'()*+,;=:@-]*)*)$/u;
// A host is a NAME: two labels or more of letters, digits and hyphens, no label that starts or ends with a hyphen, at
// most 63 characters a label and 253 in all, no dot at the end, and a last label that is no number. So no host is an
// IP address in any of its written forms (a URL parser reads `2130706433` and `0x7f.1` as 127.0.0.1), and one host has
// one text. `key` is fetched before any signature is checked: this is its first lock. The second is the reader's
// connect rule (no private, loopback or link-local address), which also holds a name that points to such an address.
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const NUMBER = /^(?:[0-9]+|0x[0-9a-f]*)$/u;
function hostOf(text) {
  const host = text.toLowerCase();
  const labels = host.split('.');
  if (host.length > 253 || labels.length < 2 || !labels.every((l) => LABEL.test(l)) || NUMBER.test(labels.at(-1))) return null;
  return host;
}
// What a standing step prices: a URI prefix, an MCP tool name or an A2A skill id. Visible ASCII with no space: a
// reader compares the bytes, and there is one text for one name.
const FOR = /^[\x21-\x7E]{1,256}$/u;
/** A `for` text that starts with `https://` is a URL: a prefix of the business's own addresses. Any other text is a label. */
const isUrlText = (text) => text.startsWith('https://');
const fail = (code, detail) => ({ ok: false, code, rule: DOOR_CODES[code], detail });

/**
 * The host and the port of an https URL in the form above, or null: the host in small letters, the port 443 when none
 * is written (a port has no zero first). `inFile`: a URL of the door file itself. There one place has one text, as a
 * receiver id has (Part 4 4.1-04): the host in small letters, no port 443 written, no `.` or `..` segment, and `%`
 * only before two hex digits. What is left: `%41` and `A` are two texts of one path.
 */
function placeOf(url, max, inFile = false) {
  if (typeof url !== 'string' || url.length > max) return null;
  const m = HTTPS.exec(url);
  if (!m) return null;
  const host = hostOf(m[1]);
  if (host === null) return null;
  const port = m[2] === undefined ? 443 : Number(m[2]);
  if (port > 65535) return null;
  if (inFile && (m[1] !== host || (port === 443 && m[2] !== undefined) || /\/\.{1,2}(?:\/|$)/u.test(m[3]) || /%(?![0-9A-Fa-f]{2})/u.test(m[3]))) return null;
  return { host, port, path: m[3] };
}
const exactly = (o, names) => isObject(o) && Object.keys(o).sort().join(',') === [...names].sort().join(',');
// 5.4-04: what a door takes. A later version adds a value, and a reader ignores a value that it does not know. So the
// form holds what every version has in common: a version is a whole number, a kind and a binding are a name.
/** `takes.versions`: one or more whole numbers from 0, each once, lowest first. Read by index: `every` passes over a hole. */
const isVersions = (list) => Array.isArray(list) && list.length >= 1 && [...list].every((v, i) => Number.isSafeInteger(v) && v >= 0 && (i === 0 || list[i - 1] < v));
/**
 * The name of a kind or of a binding: 1 to 32 lower-case letters, digits and `_`. 5.4-04 says "lower-case letters and
 * `_`"; the binding `a2a`, which that same row names, holds a digit, so a digit is of the form.
 */
const NAME = /^[a-z0-9_]{1,32}$/u;
/** One or more names, each once: those of `known` in their order, before any name that this version does not know. */
const isNames = (list, known) => {
  if (!Array.isArray(list) || list.length < 1 || ![...list].every((x) => typeof x === 'string' && NAME.test(x)) || new Set(list).size !== list.length) return false;
  const other = list.findIndex((x) => !known.includes(x));
  const head = other < 0 ? list : list.slice(0, other);
  return (other < 0 || list.slice(other).every((x) => !known.includes(x))) && head.every((x, i) => i === 0 || known.indexOf(head[i - 1]) < known.indexOf(x));
};
/** `takes.types`: 1 to 16 credential types (`vct`), each an https URI in the form of a URL of the file, of at most 256 characters, each once. */
const isTypes = (list) => Array.isArray(list) && list.length >= 1 && list.length <= DOOR_MAX_TYPES && [...list].every((x) => placeOf(x, 256, true) !== null) && new Set(list).size === list.length;
/** The values of a list that this version knows, in their order. */
const knownOf = (list, known) => list.filter((x) => known.includes(x));
/**
 * The address that a door file was fetched from (5.4-02, 5.4-04): `url`, the address with no query, and `from`, the
 * key digest of the query `from=<key digest>`, or null when the address has no query. null: a query of another form.
 */
function fetchedOf(fetchedFrom) {
  if (typeof fetchedFrom !== 'string') return null;
  const q = fetchedFrom.indexOf('?');
  if (q < 0) return { url: fetchedFrom, from: null };
  const query = fetchedFrom.slice(q + 1);
  return query.startsWith('from=') && KEY.test(query.slice(5)) ? { url: fetchedFrom.slice(0, q), from: query.slice(5) } : null;
}

function read(compact) {
  if (typeof compact !== 'string') return fail('not_compact', 'a door file is a text');
  if (compact.length > DOOR_MAX_CHARS) return fail('not_compact', 'the text is longer than a door file is: 65536 characters');
  const parts = compact.split('.');
  if (parts.length !== 3) return fail('not_compact', 'a compact JWS has three parts');
  if (!parts.every((x) => /^[A-Za-z0-9_-]+$/.test(x) && x.length % 4 !== 1)) return fail('bad_base64url', 'a part is not base64url without padding');
  const out = { ok: true, signingInput: `${parts[0]}.${parts[1]}`, signature: b64urlToBytes(parts[2]) };
  for (const [i, name] of [[0, 'header'], [1, 'payload']]) {
    // The detail holds no text of the file's own choosing: a parser's message can carry a member name of any length
    try { out[name] = parseIJson(strictText.decode(b64urlToBytes(parts[i]))); } catch { return fail('not_json', `the ${name} is not I-JSON (RFC 7493)`); }
    if (!isObject(out[name])) return fail('not_json', `the ${name} is not a JSON object`);
  }
  const h = out.header;
  if (Object.keys(h).sort().join(',') !== 'alg,typ' || h.alg !== 'ES256' || h.typ !== DOOR_TYP) return fail('bad_header', `the header is exactly alg ES256 and typ ${DOOR_TYP}`);
  // The two levels of the naming rule, after the header. From here on `payload` is the file's claims as ONE flat
  // object: the form below, and every reader of a door file, names a member by its own name.
  const levels = readClaims(out.payload, DOOR_TOP);
  if (!levels.ok) return fail('bad_payload', levels.detail);
  out.payload = levels.claims;
  const bad = payloadFault(out.payload);
  return bad ? fail('bad_payload', bad) : out;
}

/** What is wrong with the form of a payload, or null. */
function payloadFault(p) {
  // `door` and `standing` are there or not; every other member is always there, and a file has no other (no permit)
  const names = Object.keys(p).filter((n) => n !== 'door' && n !== 'standing').sort().join(',');
  if (names !== 'exp,from,iat,key,takes') return 'a door file has exactly from, iat, exp, key, takes, door when the business takes HTTP calls, and standing when it lists standing steps; it has no permit';
  if (typeof p.from !== 'string' || !KEY.test(p.from)) return '`from` is not a key digest';
  if (!isDate(p.iat) || !isDate(p.exp)) return '`iat` and `exp` are NumericDates';
  if (p.exp <= p.iat) return '`exp` is after `iat`';
  if (p.exp - p.iat > DOOR_MAX_LIFE) return '`exp` is at most 30 days after `iat`';
  if (has(p, 'door') && placeOf(p.door, 256, true) === null) return '`door` is not an https URI of at most 256 characters, with no query and no fragment';
  if (has(p, 'door') && placeOf(p.door, 256, true).path === DOOR_PATH) return '`door` is the place of the door file: a GET there is the file, not the steps of a deal';
  if (placeOf(p.key, 256, true) === null) return '`key` is not an https URI of at most 256 characters, with no query and no fragment';
  const t = p.takes;
  // 5.4-04: a later version adds a MEMBER to `takes` (as version 1 added `needs`), and one door file serves the
  // readers of every version. So a reader does not read a member of `takes` that it does not know: no form, no value.
  // The three members of every version are there, and each member that this version knows has its form.
  if (!isObject(t) || !['versions', 'kinds', 'bindings'].every((k) => has(t, k))) return '`takes` is an object with versions, kinds and bindings';
  if (!isVersions(t.versions)) return '`takes.versions` is a list of one or more whole numbers from 0, each once, lowest first';
  if (!isNames(t.kinds, DOOR_KINDS)) return '`takes.kinds` is a list of one or more names of 1 to 32 lower-case letters and `_`, each once: the kinds of Annex D in their order, before any other name';
  if (!isNames(t.bindings, DOOR_BINDINGS)) return '`takes.bindings` is a list of one or more names of 1 to 32 lower-case letters and `_`, each once: http, mcp and a2a in that order, before any other name';
  // A standing step is published, never sent to a door (the NOTE of 5.4): this version knows that kind, and that no door takes it.
  if (t.kinds.includes('standing')) return '`takes.kinds` holds no `standing`: a standing step is published, never sent to a door';
  // `needs` (version 1, draft): the members of a caller's Business Key that a call at this door must show.
  // A reader ignores a NAME that it does not know, as it ignores a member of `takes` that it does not know: the door
  // itself holds a call to its ask. The names that this version knows keep their form: each once, in their order.
  if (has(t, 'needs') && needsRead(t.needs) === null) return '`takes.needs` is a list of 1 to 32 member names of a Business Key, each once; the members that this version knows in the order of Part 1 OBT-KEY-6.2-01';
  if (has(t, 'types') && !isTypes(t.types)) return '`takes.types` is a list of 1 to 16 https URIs of at most 256 characters, with no query and no fragment, each once';
  if (has(p, 'door') !== t.bindings.includes('http')) return '`door` is there exactly when `takes.bindings` holds http';
  if (has(p, 'standing')) {
    const s = p.standing;
    if (!Array.isArray(s) || s.length < 1 || s.length > 64) return '`standing` is a list of 1 to 64 entries';
    const uris = new Set(); const steps = new Set();
    const door = has(p, 'door') ? placeOf(p.door, 256, true) : null;
    for (const e of s) {
      if (!exactly(e, ['uri', 'step', 'for'])) return 'an entry of `standing` has exactly uri, step and for';
      if (placeOf(e.uri, 2048, true) === null) return 'the `uri` of a standing step is not an https URI of at most 2048 characters, with no query and no fragment';
      if (typeof e.step !== 'string' || !DIGEST.test(e.step)) return 'the `step` of an entry is not a step digest';
      if (!Array.isArray(e.for) || e.for.length < 1 || e.for.length > 16 || !e.for.every((x) => typeof x === 'string' && FOR.test(x))) return 'the `for` of an entry is a list of 1 to 16 texts of 1 to 256 visible ASCII characters';
      if (new Set(e.for).size !== e.for.length) return 'a text is twice in the `for` of one entry';
      // A URL in `for` is a prefix on the door's own host, and it ends with `/`: so it ends at a segment, and a
      // business prices no call to a host that is not its door's. A file that names no door prices no URL.
      for (const x of e.for.filter(isUrlText)) {
        const at = placeOf(x, 256, true);
        if (at === null || !at.path.endsWith('/')) return 'a `for` text that is a URL is an https URL in the form of this file, and it ends with `/`';
        if (door === null || at.host !== door.host || at.port !== door.port) return 'a `for` text that is a URL is on the host of the door';
      }
      if (uris.has(e.uri) || steps.has(e.step)) return 'a standing step is twice in `standing`';
      uris.add(e.uri); steps.add(e.step);
    }
  }
  return null;
}

async function verifies(subtle, jwk, r) {
  if (r.signature.length !== 64) return false;
  try {
    const key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, r.signature, enc.encode(r.signingInput));
  } catch { return false; }
}

/**
 * The entries of `standing` that price one call. `standing`: the list of an answer of checkDoor that passed.
 * `call`: { url } for an HTTP call (its https URL in the form of a door file, with no query), or { name } for an MCP
 * tool or an A2A skill. An entry matches a URL when one of its `for` texts is a URL that the call's URL starts with;
 * it matches a name when one of its `for` texts is that name. When entries with different `for` texts match, the
 * longest text counts. More than one entry may hold that text (one for each currency): each is given, in the order
 * of the file. An empty list: no standing step prices the call.
 */
export function standingFor(standing, call) {
  if (!Array.isArray(standing) || !standing.every((e) => isObject(e) && Array.isArray(e.for) && e.for.every((x) => typeof x === 'string'))) throw new TypeError('standing is the list of an answer of checkDoor');
  if (!isObject(call) || (call.url === undefined) === (call.name === undefined)) throw new TypeError('call is { url } or { name }');
  const byUrl = call.url !== undefined;
  const given = byUrl ? call.url : call.name;
  // A call's URL that is not in the one form of a door file, or a name that is no `for` text, matches nothing
  const at = byUrl && typeof given === 'string' ? placeOf(given, 2048, true) : null;
  if (typeof given !== 'string' || (byUrl ? at === null : !FOR.test(given) || isUrlText(given))) return [];
  const text = byUrl && at.path === '' ? `${given}/` : given; // the root of a host is the path `/`
  const lengthOf = (e) => Math.max(0, ...e.for.filter((x) => (byUrl ? isUrlText(x) && text.startsWith(x) : x === text)).map((x) => x.length));
  const longest = Math.max(0, ...standing.map(lengthOf));
  return longest === 0 ? [] : standing.filter((e) => lengthOf(e) === longest).map((e) => ({ uri: e.uri, step: e.step, for: [...e.for] }));
}

/** The caller's own parts of a door check: each in its form, else a TypeError. */
function holdOptions(options) {
  if (!isObject(options)) throw new TypeError('options is an object');
  const { fetchedFrom, now, heldIat } = options;
  if (options.tolerance !== undefined) throw new TypeError('there is no tolerance option: every check takes 300 seconds between two clocks');
  if (fetchedFrom !== undefined && typeof fetchedFrom !== 'string') throw new TypeError('fetchedFrom is the URL the file was fetched from, a text');
  if (now !== undefined && !isDate(now)) throw new TypeError('now is a NumericDate');
  if (heldIat !== undefined && !isDate(heldIat)) throw new TypeError('heldIat is the `iat` of the latest file the reader has read: a NumericDate');
}

/**
 * OBT-TRM-6.1-09: what a business holds after it asked for a receiver's door file, and the versions of a first step
 * that it may send there. Only 404 and 410 AT THE FILE'S ADDRESS say "no door file" (then: version 0). A fetch that
 * failed, another status (a 500, a redirect, a 401, a 200 with no good file), an answer of another place than the
 * well-known place of an https host, and a file that fails its check are "not read": were they read as "no door
 * file", whoever can break one fetch could make a business send a version 0 step to a door that takes version 1 only.
 *
 * `options` are those of checkDoor, and here `fetchedFrom` and `now` are NOT left out (a TypeError): a business that
 * asks for a door file knows the address it asked and its own clock, and a check with a row left out reads no door.
 * One option more, `ownVersions`: what the caller's OWN door file names in `takes.versions`. Each answer of a deal
 * has the version of its first step, and comes to the caller's own door, which takes only those versions (Part 4
 * 6-09). So with it, `versions` holds only the versions that both take: none in common gives `versions: []` and
 * `why: 'no_version_in_common'` (a business whose file names only version 1 sends no first step to a receiver with
 * no door file). Left out: the caller serves no door file, and takes every version.
 */
export async function doorOutcomeOf(fetched, options = {}) {
  holdOptions(options);
  if (options.fetchedFrom === undefined) throw new TypeError('fetchedFrom is the URL the business asked for the door file: it is not left out here');
  if (options.now === undefined) throw new TypeError('now is the clock of the business: it is not left out here');
  if (fetched !== null && fetched !== undefined && (!isObject(fetched) || !Number.isInteger(fetched.status))) throw new TypeError('fetched is { status, body } as the address answered, or null when there was no answer');
  const { ownVersions } = options;
  if (ownVersions !== undefined && !(isVersions(ownVersions) && ownVersions.every((v) => DOOR_VERSIONS.includes(v)))) throw new TypeError('ownVersions is what the caller\'s own door file names in `takes.versions`: one or more of 0 and 1, each once, lowest first; or it is left out');
  /** The versions of a first step that both sides take, with the word that says why there is none. */
  const both = (versions) => {
    const common = ownVersions === undefined ? versions : versions.filter((v) => ownVersions.includes(v));
    return { versions: common, why: common.length > 0 ? null : 'no_version_in_common' };
  };
  const notRead = (why) => ({ read: 'not_read', versions: [], door: null, why });
  // "At its address": only the well-known place of an https host answers for the receiver. A 404 of a plain http
  // address, or of another path, says nothing of the door file.
  const asked = fetchedOf(options.fetchedFrom);
  const at = asked === null ? null : placeOf(asked.url, 2048);
  if (at === null || at.path !== DOOR_PATH) return notRead('not_at_well_known');
  if (fetched === null || fetched === undefined) return notRead('no_answer');
  if (fetched.status === 404 || fetched.status === 410) return { read: 'no_door_file', door: null, ...both([0]) };
  if (fetched.status !== 200) return notRead('status');
  const door = await checkDoor(fetched.body, options);
  if (!door.ok) return { ...notRead(door.code), door };
  // With `fetchedFrom` and `now` the check is complete. Were a row ever left unchecked, the file is not read.
  if (!door.complete) return notRead('not_complete');
  // 5.4-04: a `takes` with no value that this reader knows in one of its three lists is a door that takes nothing
  // from it. The file is read, and the business sends that door no step.
  if (door.takesNothing) return { read: 'door', door, versions: [], why: 'takes_nothing' };
  return { read: 'door', door, ...both([...door.takes.versions]) };
}

/** The `from` and the `key` of a door file in its form. NOT proven: its signature is not checked here. */
export function peekDoor(compact) {
  const r = read(compact);
  return r.ok ? { ok: true, code: 'ok', from: r.payload.from, key: r.payload.key } : r;
}

export async function checkDoor(compact, options = {}) {
  holdOptions(options);
  const { signer, fetchedFrom, now, heldIat, subtle = subtleOf() } = options;
  const r = read(compact);
  if (!r.ok) return r;
  const p = r.payload;
  const notChecked = [];

  // ---- where it was served: the well-known place, and of the door's own host when the file names a door ----
  if (fetchedFrom === undefined) notChecked.push('served_at');
  else {
    // With or without the query `from=<key digest>`: a host where more than one Business Key has a door serves the
    // file of each key at its own address, and a reader asks with the key digest it looks for (5.4-02).
    const asked = fetchedOf(fetchedFrom);
    const at = asked === null ? null : placeOf(asked.url, 2048);
    if (at === null || at.path !== DOOR_PATH) return fail('not_at_well_known', `the file was not fetched from ${DOOR_PATH} of an https host, with no query or with the query from=<key digest>`);
    const door = has(p, 'door') ? placeOf(p.door, 256) : null;
    if (door !== null && (door.host !== at.host || door.port !== at.port)) return fail('door_on_another_host', 'the door is not on the host that served the file');
    // 5.4-04: "when it asked with `from`, that the file's `from` is the one it asked for".
    if (asked.from !== null && asked.from !== p.from) return fail('not_the_door_asked', 'the file is of another key than the one the reader asked for with `from`');
  }

  // ---- the key that signed: the holder key of the business, never a permit ----
  if (!isObject(signer) || signer.keyDigest === undefined || signer.permitDigest !== undefined) return fail('no_key', 'the reader holds no Business Key for this file; a permit signs no door file');
  if (signer.keyDigest !== p.from) return fail('wrong_key', 'the Business Key the reader holds is not the one `from` names');
  if (!isObject(signer.publicKey) || !(await verifies(subtle, signer.publicKey, r))) return fail('bad_signature', 'the signature does not verify with the holder key');

  // ---- newest wins: a file that the business signed before the one the reader has read is not its word now ----
  if (heldIat !== undefined && p.iat < heldIat) return fail('door_replaced', 'the reader has read a later door file of this business');

  // ---- the time ----
  if (now === undefined) notChecked.push('time');
  else {
    if (p.iat > now + IAT_TOLERANCE) return fail('iat_in_future', 'the `iat` is after the reader\'s clock by more than 300 seconds');
    // At its `exp` a file has ended, as a Business Key has (Part 1 OBT-KEY-8-03: `exp` is after now; RFC 7519 4.1.4).
    if (now >= p.exp) return fail('door_expired', 'the reader\'s clock is at or after the `exp`');
  }
  // 5.4-04: "A reader ignores a value of `versions`, `kinds`, `bindings` or `types` that it does not know". The answer
  // holds the versions, kinds and bindings that this version knows, and no member of `takes` that it does not know.
  // `needs`: the member names that this version knows; null when the file names none of them (for this reader: no ask). `types` is the stated list (null: none stated,
  // the version 0 types): which type a reader knows is the caller's, who holds the type metadata.
  const takes = { versions: knownOf(p.takes.versions, DOOR_VERSIONS), kinds: knownOf(p.takes.kinds, DOOR_KINDS), bindings: knownOf(p.takes.bindings, DOOR_BINDINGS), types: has(p.takes, 'types') ? [...p.takes.types] : null, needs: has(p.takes, 'needs') && needsRead(p.takes.needs).length > 0 ? needsRead(p.takes.needs) : null };
  return {
    ok: true, code: 'ok', from: p.from, door: p.door ?? null, key: p.key,
    takes, takesNothing: takes.versions.length === 0 || takes.kinds.length === 0 || takes.bindings.length === 0,
    // A cancel note is no step: `takes.kinds` of the answer holds the kinds of step only.
    takesCancel: p.takes.kinds.includes(DOOR_CANCEL),
    standing: (p.standing ?? []).map((e) => ({ uri: e.uri, step: e.step, for: [...e.for] })),
    iat: p.iat, exp: p.exp, complete: notChecked.length === 0, notChecked,
  };
}
