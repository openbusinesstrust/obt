// THE ONE PLACE THAT KNOWS WHERE OBT'S OWN NAMES ARE IN A JWT (OBT Part 0, the naming rule; 10 December 2026).
//
// The JWT Claims list of IANA is one namespace for every protocol. So in each OBT document that is a JWT (an SD-JWT VC,
// or a JWS whose `typ` ends in `+jwt`):
//   - the top level holds only names that IANA registers and that OBT uses with the registered meaning, the names of
//     SD-JWT and of SD-JWT VC, in an attestation the claims of ETSI TS 119 472-1 that OBT uses with their meaning
//     there (EAA_NAMES), and the one claim `obt`;
//   - every name of OBT's own is a member of `obt`, whose value is an object.
// Both levels are closed: the top level holds exactly the standard names that its document lists and `obt`; `obt`
// holds exactly the members that its document lists (the document's own reader holds that).
// A document that is no JWT (a mandate version, an approval object, a record entry, an export, a deal file) has no `obt`.
//
// A READER:  readClaims(payload, top) -> { ok: true, claims, own } | { ok: false, detail }
//   `top`     the names that THIS document may hold at its top level (each one of TOP_NAMES or of EAA_NAMES). The
//             list ALLOWS a name: a document's own reader, or its data rules, say which ones it must hold
//   `claims`  ONE flat object: the standard claims of the top level and the members of `obt`. A reader reads its
//             members from it by their own names (`claims.from`, `claims.iat`), as OBT's text names them: a member path
//             in OBT's text is relative to `obt`. The two levels share no name, so the flat object loses nothing.
//   `own`     the members of `obt` alone (a copy)
// A WRITER:  claimsOf(top, own) -> the payload: the standard claims, and `obt` with the document's own members.
import { parseIJson } from './iJson.mjs';

/** The one claim that holds every name of OBT's own. */
export const OBT_CLAIM = 'obt';
/**
 * The names that may stand at the top level of an OBT document: those that IANA registers and that OBT uses with the
 * registered meaning (RFC 7519: iss, iat, nbf, exp, jti, aud; RFC 7800: cnf; the Token Status List: status; nonce;
 * SD-JWT: sd_hash, _sd, _sd_alg) and the two names of SD-JWT VC (vct, vct#integrity). No document holds them all:
 * each reader names its own.
 */
export const TOP_NAMES = Object.freeze(['iss', 'iat', 'nbf', 'exp', 'jti', 'aud', 'cnf', 'status', 'nonce', 'sd_hash', '_sd', '_sd_alg', 'vct', 'vct#integrity']);

/**
 * The second list (OBT Part 0 clause 9.1): in an SD-JWT VC attestation (the Business Key, the Agent Permit, the
 * Compliance Receipt), the top level also holds the claims of ETSI TS 119 472-1 that OBT uses with their meaning there.
 * They are names of that text, not of IANA's registry and not OBT's own: so they are a list of their own, and the
 * rule's two sources stay apart. A name of either list never stands in `obt`.
 */
export const EAA_NAMES = Object.freeze(['iss_reg_id', 'adm_nbf', 'adm_exp', 'subAttrs']);
/** Every name that may stand at a top level: the two lists together. */
const AT_TOP = Object.freeze([...TOP_NAMES, ...EAA_NAMES]);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => Object.hasOwn(o, k);
/** The caller's own list of top-level names: each one of TOP_NAMES or of EAA_NAMES, each once. */
function topOf(top) {
  if (!Array.isArray(top) || ![...top].every((n) => typeof n === 'string' && AT_TOP.includes(n)) || new Set(top).size !== top.length) {
    throw new TypeError(`top is a list of names of the top level, each once, of: ${AT_TOP.join(', ')}`);
  }
  return top;
}

/**
 * The claims of a payload, as its reader reads them. A refusal says what is wrong with the two levels, in words that
 * hold no text of the document's own choosing. It does not check a member's form, and it does not say which members
 * `obt` must hold: the document's own reader does.
 */
export function readClaims(payload, top = []) {
  const names = topOf(top);
  const fail = (detail) => ({ ok: false, detail });
  const allowed = names.length === 0 ? '`obt` alone' : `${names.map((n) => `\`${n}\``).join(', ')} and \`obt\``;
  if (!isObject(payload)) return fail('the payload is no JSON object');
  if (!has(payload, OBT_CLAIM) || !isObject(payload[OBT_CLAIM])) return fail('the payload has no object `obt`: every name of OBT\'s own is a member of `obt`');
  if (!Object.keys(payload).every((name) => name === OBT_CLAIM || names.includes(name))) return fail(`the top level of this document holds only ${allowed}`);
  const own = payload[OBT_CLAIM];
  // The two levels share no name: a standard name is never a member of `obt`, and `obt` is never in itself.
  if (Object.keys(own).some((name) => name === OBT_CLAIM || AT_TOP.includes(name))) return fail('`obt` holds a name of the top level: a registered name, or a claim of an attestation, stands at the top level, never in `obt`');
  // Built member by member: a member named `__proto__` is a member as any other, and sets nothing.
  const claims = Object.fromEntries([...names.filter((n) => has(payload, n)).map((n) => [n, payload[n]]), ...Object.entries(own)]);
  return { ok: true, claims, own: Object.fromEntries(Object.entries(own)) };
}

/**
 * The payload of a compact JWS or of an SD-JWT, read as claims: its second part as I-JSON, then readClaims. For a
 * reader that only peeks (who is it from?) before the document's own check. { ok: false, detail } when the text is no
 * compact form, or its payload is no I-JSON object.
 */
export function readClaimsOfCompact(compact, top = []) {
  topOf(top);
  if (typeof compact !== 'string') return { ok: false, detail: 'the document is no text' };
  // The second part. (In an SD-JWT the disclosures come after the third part: no part before it holds a `~`.)
  const part = compact.split('.')[1];
  if (typeof part !== 'string' || !/^[A-Za-z0-9_-]+$/.test(part) || part.length % 4 === 1) return { ok: false, detail: 'the document has no payload in base64url' };
  let payload;
  try { payload = parseIJson(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); } catch { return { ok: false, detail: 'the payload is not I-JSON' }; }
  return readClaims(payload, top);
}

/**
 * For a function that takes a document's members as ONE flat object (what readClaims answers in `claims`, and what a
 * check answers in `payload`): a TypeError when it is given the payload AS SIGNED. Without it, such a function would
 * read a payload as signed as a document with no members, and answer from that. The test is exact: `obt` is never a
 * member of a flat object (readClaims refuses `obt` in `obt`). `what`: the name of the argument, for the error. It
 * answers the value. A value that is no object is the caller's to refuse.
 */
export function notAsSigned(value, what) {
  // `in`, not an own member only: an object that a caller built with `obt` on its prototype is a payload as signed too.
  if (value !== null && typeof value === 'object' && OBT_CLAIM in value) {
    throw new TypeError(`${what} is a document's members as ONE flat object (as its check answers them), not its payload as signed: it holds \`obt\``);
  }
  return value;
}

const NO_FORM = 'the claim rules gave no answer in their form ({ ok, failures })';

/**
 * The failures that an answer of claim rules names. The answer is held to its form, { ok, failures }: `ok` a boolean,
 * `failures` a list of texts. An answer in another form is a refusal. So is `ok` false with no failure named, and `ok`
 * true beside a failure: the claims pass only with `ok` true and an empty list. Each member is read once, and the list
 * by its length and its indexes, so an answer cannot show one thing to this reader and another to the next. A list of
 * more than MAX_FAILURES_READ failures is no answer in its form: the work of this reader does not grow with a length
 * that the answer only claims.
 */
const MAX_FAILURES_READ = 4096;
function failuresOfRuling(ruling) {
  if (!isObject(ruling)) return [NO_FORM];
  const ok = ruling.ok;
  const given = ruling.failures;
  if (typeof ok !== 'boolean' || !Array.isArray(given)) return [NO_FORM];
  const count = given.length;
  if (!Number.isSafeInteger(count) || count < 0 || count > MAX_FAILURES_READ) return [NO_FORM];
  const failures = [];
  for (let i = 0; i < count; i += 1) {
    const failure = given[i];
    if (typeof failure !== 'string') return [NO_FORM];
    failures.push(failure);
  }
  if (failures.length > 0) return failures;
  return ok ? [] : ['the claim rules refused the claims and named no failure'];
}

/**
 * The failures that rules name when `run` runs them: their answer, held to its form (failuresOfRuling). Rules that
 * throw are a refusal in the fixed words `thrown`: what they threw is not told, since it may quote the document. It
 * never throws. An empty list: the rules took the document.
 * `held`, when given, gets an answer that was held to its form (to read one more member of it, once); it is not
 * called for an answer in another form.
 */
export function failuresOfRules(run, thrown, held) {
  try {
    const answer = run();
    const failures = failuresOfRuling(answer);
    if (held !== undefined && !(failures.length === 1 && failures[0] === NO_FORM)) held(answer);
    return failures;
  } catch { return [thrown]; }
}

/**
 * The claims step of an attestation that takes claim rules: a Business Key, a Compliance Receipt, an Agent Permit.
 * `signed`: the claims AS SIGNED, each disclosure in its place, in the two levels. `top`: the names that this document
 * may hold at its top level. `checkClaims`: the claim rules, or nothing; they get `signed` and `ruleArgs`.
 *
 * The rules run on the claims as signed, and their answer is held to its form. Then the claims are read as ONE flat
 * object, from the object that the rules took. The two levels are held with rules and with none.
 *
 * It answers { ruled, failures, claims }: `ruled`, were rules given; `failures`, an empty list when the claims pass;
 * `claims`, the flat object, or null for claims outside the two levels (`failures` then names why). It does not throw
 * for a value of `signed`, nor for what the rules answer or throw. What rules throw is not told: the words are fixed.
 */
export function ruledClaims(signed, top, checkClaims, ...ruleArgs) {
  // `top` is the caller's own list: a list that is none is the caller's error, said before anything is read.
  topOf(top);
  // No rules: nothing, or a value that is false (`rules: wanted && theRules`). Any other value that is no function is
  // rules that cannot run: a refusal, as for rules that throw.
  const ruled = Boolean(checkClaims);
  let failures = [];
  if (ruled) {
    failures = failuresOfRules(() => checkClaims(signed, ...ruleArgs), 'the claims cannot be checked: the claim rules could not be run');
  }
  // Claims that cannot be read at all (an object whose member throws when it is read) are outside the two levels.
  let levels;
  try { levels = readClaims(signed, top); } catch { levels = { ok: false, detail: 'the claims cannot be read' }; }
  if (!levels.ok && failures.length === 0) failures = [levels.detail];
  return { ruled, failures, claims: levels.ok ? levels.claims : null };
}

/**
 * The payload that a writer signs: the standard claims at the top level, and the document's own members in `obt`.
 */
export function claimsOf(top, own) {
  if (!isObject(top) || !isObject(own)) throw new TypeError('claimsOf takes the standard claims and the document\'s own members: two objects');
  topOf(Object.keys(top));
  if (Object.keys(own).some((name) => name === OBT_CLAIM || AT_TOP.includes(name))) throw new TypeError('a name of the top level (a registered name, or a claim of an attestation) stands at the top level, never among the document\'s own members');
  return { ...Object.fromEntries(Object.entries(top)), [OBT_CLAIM]: Object.fromEntries(Object.entries(own)) };
}
