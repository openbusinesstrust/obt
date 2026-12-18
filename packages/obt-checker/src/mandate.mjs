// The mandate (OBT Part 2 clause 11.2): the form of a mandate version, a closed profile of ODRL 2.2, and the fixed check
// that answers `yes`, `no` or `ask` for one step. It reads no network and holds no key. The same mandate version, step
// and facts give the same answer every time (11-09): the check is a function of its arguments and of nothing else.
//
// checkMandate(bytes, { rules, subtle? }) answers { ok, code, rule?, detail, mandate?, digest? }:
//   ok: true, code 'ok'          the bytes are a mandate version of 11.2 (11.2-01 to 11.2-20)
//   ok: false, code one of        bad_json (not I-JSON, too long), unknown_term (a member or term 11.2 does not list),
//                                 bad_member (a listed one with a value 11.2 does not allow), no_rules (no data rules given)
//   `rules` is the mandate data rules of the rules bundle (rules/mandate-rules.mjs, checkMandateData): the schema of
//   Annex A.3 and the rules a schema cannot state. The approvers' thumbprints (11.2-10) are checked here.
//
// checkMandateStep(mandate, question) answers { answer, because, consent? } (11.2-21 to 11.2-26). `mandate` is one
// that checkMandate passed. `question`:
//   step      the step that the software would sign (Part 11 clause 5), by its members as ONE flat object (`kind`,
//             `from`, `iat`, ...: what checkStep answers in `payload`, and stepMembersOf of ./step gives). The
//             payload AS SIGNED (`iat` and `obt`) is a TypeError: its members are in `obt`
//   signer    'own' (the holder key signs) or the permit digest whose key signs (11.2-17). It is the signer that the
//             step itself names (signerOf): a question with another one is a TypeError, never another signer's rules
//   answered  the step that an `accept` answers (its terms, Part 11 OBT-TRM-8.3-02), by its members as `step`; absent otherwise
//   time      the logged time of the check, a NumericDate (11-15): `obt:checkTime`, and the windows of the totals
//   quotes    the quotes the `quotes` fact lists: [{ from, keyCheck: 'pass' | 'fail', until? }] (11.3-03). `until` is
//             the quote's own end, as its step states it; left out when the step states none
//   sameBusiness  the groups of key digests that the `quotes` fact names as ONE business (`same_business`, Part 11
//             OBT-TRM-8.7-06): [[key digest, key digest, ...], ...], a key in one group. Left out: each key is a
//             business by itself
//   history   the steps of the business that commit it to pay and that count (11.2-22): each step, once, that a check
//             BEFORE this one in the decision record answered `yes` or `ask` under any version of the mandate, signed
//             or not, with no `lapsed` entry before this check in the record (a step the business signed counts
//             always). The step under check is not in it: the check adds it. [{ time, amount, currency }]: `time` the
//             logged time of the step's LATEST such check before this one (a step that was checked again holds its
//             amount in the window of the later check: that is the check its `iat` is near), `amount` a money string
//             or null when it cannot be derived. payCommitmentOf gives each from its step, so a replay builds the same
//             list from the record and the kept steps. An entry whose `time` is no number is in every window.
//   outside   the logged answers of outside rules: { <rule IRI>: 'pass' | 'fail' } (11.2-24)
//
// What it does not do, and why: it fetches no context and no profile (11.2-01, 11.2-28); it draws no inference from an
// action (11.2-16); it reads no text of a terms document, of a message or of a name (11-11): no input carries one.
import { parseIJson } from './iJson.mjs';
import { bytesToB64url } from './index.mjs';
import { notAsSigned, failuresOfRules } from './obtClaim.mjs';
import { subtleOf } from './webCrypto.mjs';

export const MANDATE_PROFILE = 'https://openbusinesstrust.eu/ns/mandate/v0';
export const MANDATE_OWN = `${MANDATE_PROFILE}/terms#own`;
/** OBT-PMT-11.2-01: the most bytes a mandate version holds. */
export const MANDATE_MAX_BYTES = 65536;
const UNIT_PREFIX = 'http://publications.europa.eu/resource/authority/currency/';
export const MANDATE_CODES = Object.freeze(['ok', 'bad_json', 'unknown_term', 'bad_member', 'no_rules']);

const enc = new TextEncoder();
const fail = (code, detail, rule) => ({ ok: false, code, ...(rule ? { rule } : {}), detail });

/** OBT-PMT-11.2-02: the mandate digest of a version's bytes. */
export async function mandateDigestOf(bytes, subtle = subtleOf()) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('a mandate version is its bytes (a Uint8Array)');
  return `obt-mandate:sha256:${bytesToB64url(new Uint8Array(await subtle.digest('SHA-256', bytes)))}`;
}

/** RFC 7638 and RFC 9278: the JWK thumbprint URI, with SHA-256, of a P-256 public key. */
export async function thumbprintUriOf(jwk, subtle = subtleOf()) {
  const members = `{"crv":"${jwk.crv}","kty":"${jwk.kty}","x":"${jwk.x}","y":"${jwk.y}"}`;
  return `urn:ietf:params:oauth:jwk-thumbprint:sha-256:${bytesToB64url(new Uint8Array(await subtle.digest('SHA-256', enc.encode(members))))}`;
}

/** OBT-PMT-11.2-01 to 11.2-20: is this a mandate version? Reads the bytes as they are. */
export async function checkMandate(bytes, options = {}) {
  const { rules, subtle = subtleOf() } = options;
  if (!(bytes instanceof Uint8Array)) throw new TypeError('a mandate version is its bytes (a Uint8Array)');
  if (typeof rules !== 'function') return fail('no_rules', 'no mandate data rules were given: the check cannot read the form');
  if (bytes.length > MANDATE_MAX_BYTES) return fail('bad_json', `more than ${MANDATE_MAX_BYTES} bytes`, 'OBT-PMT-11.2-01');
  let mandate;
  try { mandate = parseIJson(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)); } catch (e) {
    return fail('bad_json', `not I-JSON in UTF-8: ${e.message}`, 'OBT-PMT-11.2-01');
  }
  if (mandate === null || typeof mandate !== 'object' || Array.isArray(mandate)) return fail('bad_json', 'not one JSON object', 'OBT-PMT-11.2-01');
  const odd = oddCodePointIn(mandate);
  if (odd) return fail('bad_json', `${odd} (I-JSON, RFC 7493 clause 2.1, and 11.2-01)`, 'OBT-PMT-11.2-01');
  // A rules bundle answers, and its answer is held to its form ({ ok, failures }): the mandate is read on only with
  // `ok` true and no failure. Its `code` is read once, and only of an answer in its form. Were the rules ever to
  // throw, the mandate is refused in fixed words, never a throw out of here.
  let code = 'bad_member';
  const failures = failuresOfRules(() => rules(mandate), 'the rules could not be run on this mandate', (answer) => { if (answer.code === 'unknown_term') code = 'unknown_term'; });
  if (failures.length > 0) return fail(code, failures.join('; '), 'OBT-PMT-11.2');
  // The rules vouched for the members that are read next: the approvers, and the key of each. Rules that say ok for a
  // mandate that lacks them did not check it: a refusal in fixed words, never an error of the engine.
  try {
    for (const approver of mandate['obt:approvers']) {
      if (approver.uid !== await thumbprintUriOf(approver['obt:publicKey'], subtle)) {
        return fail('bad_member', `the approver ${approver.uid} is not the thumbprint of its public key`, 'OBT-PMT-11.2-10');
      }
    }
  } catch { return fail('bad_member', 'the claims cannot be checked: the claim rules vouched for a member they did not check', 'OBT-PMT-11.2'); }
  return { ok: true, code: 'ok', detail: 'a mandate version of the closed profile', mandate, digest: await mandateDigestOf(bytes, subtle) };
}

/** OBT-PMT-11.2-01: the deepest nesting of arrays and objects a mandate version may hold. */
export const MANDATE_MAX_DEPTH = 32;

/**
 * RFC 7493 clause 2.1, and a depth this check reads to (RFC 8259 clause 9 lets a reader set one): an I-JSON text holds
 * no lone surrogate and no noncharacter, in a value or a member name. JSON.parse keeps both, so the check looks for
 * them in what it parsed. It walks with its own stack, never by recursion, so its answer does not depend on the stack
 * of the machine (11-09). The first problem found, or null.
 */
function oddCodePointIn(root) {
  const inString = (str) => {
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff) {
        const d = str.charCodeAt(i + 1);
        if (!(d >= 0xdc00 && d <= 0xdfff)) return 'a lone surrogate';
        const cp = ((c - 0xd800) << 10) + (d - 0xdc00) + 0x10000;
        if ((cp & 0xfffe) === 0xfffe) return 'a noncharacter';
        i += 1;
      } else if (c >= 0xdc00 && c <= 0xdfff) return 'a lone surrogate';
      else if ((c >= 0xfdd0 && c <= 0xfdef) || (c & 0xfffe) === 0xfffe) return 'a noncharacter';
    }
    return null;
  };
  const stack = [[root, 0]];
  while (stack.length) {
    const [v, depth] = stack.pop();
    if (typeof v === 'string') { const r = inString(v); if (r) return r; continue; }
    if (v === null || typeof v !== 'object') continue;
    if (depth >= MANDATE_MAX_DEPTH) return `nesting deeper than ${MANDATE_MAX_DEPTH}`;
    if (Array.isArray(v)) { for (const x of v) stack.push([x, depth + 1]); continue; }
    for (const [k, x] of Object.entries(v)) { const r = inString(k); if (r) return r; stack.push([x, depth + 1]); }
  }
  return null;
}

/** OBT-PMT-11.2-27: a halt is exactly one prohibition, with no assignee and no constraint, and no permission. */
export function isHalt(mandate) {
  const p = mandate.prohibition ?? [];
  return (mandate.permission ?? []).length === 0 && p.length === 1 && p[0].assignee === undefined && (p[0].constraint ?? []).length === 0;
}

// ---- values (11.2-20 to 11.2-22) ----

const CANNOT = Symbol('cannot derive');
/** Money as whole units of its smallest decimal: { units, currency }, currency null for 0 "in every currency". */
const moneyOf = (s, currency) => ({ units: BigInt(s.replace('.', '')), currency: currency ?? null });
const ZERO = { units: 0n, currency: null };
const NO_MONEY_KINDS = new Set(['standing', 'request', 'decline', 'deliver', 'confirm']);

/** The terms of a step: those of the step an `accept` answers, the step's own otherwise (11.2-20's table). */
function termsOf(q) {
  if (q.step.kind !== 'accept') return q.step;
  if (q.answered === undefined) throw new TypeError('an accept needs the step it answers (question.answered)');
  return q.answered;
}

/** The money of a step's own terms, by 11.2-21's rule for a quote, an offer and an order: amount, else cap, else none. */
function priceOf(t) {
  if (t.cap !== undefined) return moneyOf(t.cap, t.currency);
  if (t.amount !== undefined) return moneyOf(t.amount, t.currency);
  return CANNOT;
}

/** OBT-PMT-11.2-21: `obt:amount`. */
function payAmountOf(step, answered) {
  if (NO_MONEY_KINDS.has(step.kind)) return ZERO;
  if (step.kind === 'sealed') return CANNOT;
  if (step.kind === 'accept') {
    if (answered === undefined) throw new TypeError('an accept needs the step it answers (question.answered)');
    return ['quote', 'offer', 'order'].includes(answered.kind) ? priceOf(answered) : CANNOT;
  }
  return priceOf(step);
}

/**
 * OBT-PMT-11.2-22: does this step commit the business to pay, and for how much? An `offer` or an `order` it signs, or an
 * `accept` it signs of a `quote` (a buyer's steps). `amount` is null when the check cannot derive it.
 */
export function payCommitmentOf(step, answered) {
  notAsSigned(step, 'step'); notAsSigned(answered, 'answered');
  const pays = step.kind === 'offer' || step.kind === 'order' || (step.kind === 'accept' && answered?.kind === 'quote');
  if (!pays) return { pays: false };
  const money = payAmountOf(step, answered);
  if (money === CANNOT) return { pays: true, amount: null, currency: null };
  return { pays: true, amount: `${money.units / 100n}.${String(money.units % 100n).padStart(2, '0')}`, currency: money.currency };
}

const utcMonth = (t) => new Date(t * 1000).toISOString().slice(0, 7);
const utcDay = (t) => new Date(t * 1000).toISOString().slice(0, 10);

/**
 * OBT-PMT-11.2-22: is a check logged at `time` in the window that the total or count `operand` reads for a check logged
 * at `at`? The calendar month or the calendar day of `at` (UTC), or the hour that ends at `at`; never a time after `at`:
 * a later step does not count against an earlier check. Only a time that is known to be outside the window is out: a
 * time that is no number, or a window whose start cannot be computed (an `at` past the range of a date), is IN, so a
 * fault of the caller's list never leaves a step out of a total.
 */
export function inWindowOf(operand, time, at) {
  const start = operand.startsWith('obt:month') ? Date.UTC(new Date(at * 1000).getUTCFullYear(), new Date(at * 1000).getUTCMonth(), 1) / 1000
    : operand.startsWith('obt:day') ? Math.floor(at / 86400) * 86400
      : at - 3600 + 1;
  return typeof time !== 'number' || !(time > at || time < start);
}

/** The steps of the window that the total or count of `operand` reads, the step itself included when it pays (11.2-22). */
function windowOf(operand, q) {
  const own = payCommitmentOf(q.step, q.answered);
  const all = [...(q.history ?? []), ...(own.pays ? [{ time: q.time, amount: own.amount, currency: own.currency }] : [])];
  // `history` may be in any order: the walk reads every entry and stops at none.
  return all.filter((h) => inWindowOf(operand, h.time, q.time));
}

/** The count of `obt:quotesHeld` of a question: checkMandateStep sets it (it needs the mandate), valuesOf reads it. */
const QUOTES_HELD = Symbol('obt:quotesHeld');

/**
 * `obt:quotesHeld`: the number of different BUSINESSES among the senders of the listed quotes. Counted: a sender whose
 * Business Key check passed, for a quote that has not ended at the check's time. Two keys that the question names as
 * one business (`sameBusiness`) are one sender; with no groups each key is a business by itself. A key of the
 * business itself (the mandate's `assigner`, or a key in its group) is no other sender: it is not counted.
 */
function quotesHeldOf(q, assigner) {
  const groups = q.sameBusiness ?? [];
  // Each list is read by index ([...g]): `every` alone passes over a hole, and `includes(undefined)` then finds it.
  if (!Array.isArray(groups) || ![...groups].every((g) => Array.isArray(g) && g.length >= 2 && [...g].every((d) => typeof d === 'string' && d !== ''))) {
    throw new TypeError('question.sameBusiness is a list of groups, each of two or more key digests');
  }
  const grouped = groups.flat();
  if (new Set(grouped).size !== grouped.length) throw new TypeError('question.sameBusiness names a key twice: a key is in one group');
  const businessOf = (key) => { const i = groups.findIndex((g) => g.includes(key)); return i < 0 ? key : i; };
  const own = businessOf(assigner);
  const held = new Set();
  for (const x of q.quotes ?? []) {
    if (x === null || typeof x !== 'object' || typeof x.from !== 'string' || x.from === '') throw new TypeError('a listed quote names its sender (from, a key digest)');
    if (x.until !== undefined && !Number.isSafeInteger(x.until)) throw new TypeError('a quote\'s until is a NumericDate, or it is left out');
    if (x.keyCheck !== 'pass') continue; // its sender's Business Key check did not pass
    if (x.until !== undefined && x.until <= q.time) continue; // it ended at or before the check: no quote that one holds
    const business = businessOf(x.from);
    if (business !== own) held.add(business);
  }
  return held.size;
}

/** The value of a left operand for the question: a list of values, or CANNOT (11.2-20 to 11.2-22). */
function valuesOf(operand, q, c) {
  const t = termsOf(q);
  const one = (v) => (v === undefined ? [] : [v]);
  switch (operand) {
    case 'obt:stepKind': return [q.step.kind];
    case 'obt:counterparty': return one(q.step.to);
    case 'obt:amount': { const m = payAmountOf(q.step, q.answered); return m === CANNOT ? CANNOT : [m]; }
    case 'obt:unitPrice': return t.unit_price === undefined ? [ZERO] : [{ units: BigInt(t.unit_price.replace('.', '')), currency: t.currency ?? null, decimals: 6 }];
    case 'obt:cap': return t.cap === undefined ? [ZERO] : [moneyOf(t.cap, t.currency)];
    case 'obt:currency': return one(t.currency);
    case 'obt:quantity': return t.quantity === undefined ? [] : [BigInt(t.quantity.replace('.', ''))];
    case 'obt:unit': return one(t.unit);
    case 'obt:paymentDays': return t.payment_days === undefined ? [] : [BigInt(t.payment_days)];
    case 'obt:validity': return q.step.until === undefined ? [] : [BigInt(q.step.until - q.step.iat)];
    case 'obt:governingLaw': return one(t.governing_law);
    case 'obt:paymentMeans': return (t.payment_methods ?? []).map((m) => (m.means === 'token' ? `token ${m.asset}` : m.means));
    case 'obt:payTo': return (t.payment_methods ?? []).filter((m) => m.means === 'token').map((m) => m.pay_to);
    case 'obt:termsDigest': return t.terms === undefined ? [] : [t.terms.digest];
    case 'obt:termsForm': return one(t.terms_form);
    case 'obt:checkTime': return [BigInt(q.time)];
    case 'obt:quotesHeld': return [BigInt(q[QUOTES_HELD])];
    case 'obt:monthTotal': case 'obt:dayTotal': {
      const currency = c.unit.slice(UNIT_PREFIX.length);
      // The step under check pays in another currency than the constraint's unit: the check cannot say what it adds,
      // so it cannot derive the total (11.2-22, 11.2-23). 0 is in every currency (11.2-21). An EARLIER step in another
      // currency is only not added (below): a total is kept for each currency.
      const own = payCommitmentOf(q.step, q.answered);
      if (own.pays && own.amount !== null && own.currency !== currency && BigInt(own.amount.replace('.', '')) !== 0n) return CANNOT;
      let sum = 0n;
      for (const h of windowOf(operand, q)) {
        if (h.amount === null) return CANNOT; // a counted step whose money is unknown: the total is unknown
        if (h.currency === currency) sum += BigInt(h.amount.replace('.', ''));
      }
      return [{ units: sum, currency }];
    }
    case 'obt:monthCount': case 'obt:dayCount': case 'obt:hourCount': return [BigInt(windowOf(operand, q).length)];
    case 'obt:outsideRule': {
      const answer = (q.outside ?? {})[lexicalOf(c.rightOperand)];
      return answer === undefined ? CANNOT : [answer];
    }
    default: throw new TypeError(`no such left operand: ${operand}`);
  }
}

/** A right operand's lexical form: a typed value's `@value`, an IRI's `@id`, or the string (11.2-20). */
const lexicalOf = (v) => (v !== null && typeof v === 'object' ? v['@value'] ?? v['@id'] : v);

/** The right operand as the value it compares with. */
function rightOf(c) {
  const r = lexicalOf(c.rightOperand);
  switch (c.leftOperand) {
    case 'obt:amount': case 'obt:cap': case 'obt:monthTotal': case 'obt:dayTotal':
      return { units: BigInt(r.replace('.', '')), currency: c.unit.slice(UNIT_PREFIX.length) };
    case 'obt:unitPrice': return { units: BigInt(r.replace('.', '')), currency: c.unit.slice(UNIT_PREFIX.length), decimals: 6 };
    case 'obt:quantity': return BigInt(r.replace('.', ''));
    case 'obt:checkTime': return BigInt(Date.parse(r) / 1000);
    case 'obt:paymentDays': case 'obt:validity': case 'obt:quotesHeld':
    case 'obt:monthCount': case 'obt:dayCount': case 'obt:hourCount': return BigInt(r);
    default: return r;
  }
}

/** OBT-PMT-11.2-23: does a constraint hold? true, false, or CANNOT. */
function holds(c, q) {
  const values = valuesOf(c.leftOperand, q, c);
  if (values === CANNOT) return CANNOT;
  if (c.leftOperand === 'obt:outsideRule') return values[0] === 'pass';
  const list = c.rightOperand?.['@list']?.map(lexicalOf); // a set operator's right operand is an ODRL list (11.2-20)
  switch (c.operator) {
    case 'isAnyOf': return values.some((v) => list.includes(v));
    case 'isNoneOf': return !values.some((v) => list.includes(v));
    case 'isPartOf': return values.every((v) => list.includes(v));
    default: break;
  }
  if (values.length === 0) return false; // every comparison is false over the empty set
  let left = values[0];
  let right = rightOf(c);
  if (typeof right === 'object' && right !== null && 'units' in right) {
    // Money: 0 is in every currency; money in another currency than the constraint's unit cannot be compared.
    if (left.units !== 0n && left.currency !== right.currency) return CANNOT;
    left = left.units; right = right.units;
  } else if (typeof right === 'string') {
    return c.operator === 'eq' ? left === right : c.operator === 'neq' ? left !== right : false;
  }
  switch (c.operator) {
    case 'eq': return left === right;
    case 'neq': return left !== right;
    case 'lt': return left < right;
    case 'lteq': return left <= right;
    case 'gt': return left > right;
    case 'gteq': return left >= right;
    default: throw new TypeError(`no such operator: ${c.operator}`);
  }
}

/** A rule's name: after `#`. A constraint's name: after its rule's uid and `.` (11.2-14). */
const nameOf = (uid) => uid.slice(uid.indexOf('#') + 1);
const constraintNameOf = (uid) => uid.slice(uid.lastIndexOf('.') + 1);
const forSigner = (rule, signer) => rule.assignee === undefined || rule.assignee.uid === (signer === 'own' ? MANDATE_OWN : signer); // 11.2-17: a Party
/** In a permission, what the check cannot derive does not hold; in a prohibition it holds (11.2-23). */
const ruleHolds = (rule, q, inProhibition) => (rule.constraint ?? []).every((c) => {
  const h = holds(c, q);
  return h === CANNOT ? inProhibition : h;
});

/** Who signs a step: the permit digest that its payload names (`permit`), or 'own' when it names none (11.2-17). */
export const signerOf = (step) => {
  notAsSigned(step, 'step');
  if (step.permit === undefined) return 'own';
  // A `permit` that is present and is no permit digest (null, 'own', a list) names no signer: it never reads as the holder key.
  if (typeof step.permit !== 'string' || !/^obt-permit:sha256:/.test(step.permit)) throw new TypeError('a step\'s permit is a permit digest, or it is left out');
  return step.permit;
};

/** OBT-PMT-11.2-25 and 11.2-26: the answer for one step, and why. */
export function checkMandateStep(mandate, question) {
  if (question === null || typeof question !== 'object' || question.step === null || typeof question.step !== 'object') throw new TypeError('a question has a step');
  if (!Number.isSafeInteger(question.time)) throw new TypeError('a question has the logged time of the check (question.time)');
  // A step is asked by its members as one flat object: a payload as signed would read as a step of no kind.
  notAsSigned(question.step, 'question.step'); notAsSigned(question.answered, 'question.answered');
  // The question, with the one value that needs the mandate too (whose key is the business's own).
  const q = { ...question, [QUOTES_HELD]: quotesHeldOf(question, mandate.assigner) };
  if (typeof q.signer !== 'string' || (q.signer !== 'own' && !/^obt-permit:sha256:/.test(q.signer))) throw new TypeError("question.signer is 'own' or a permit digest");
  // The rules are picked by who signs (11.2-17), and the step says who signs it. A step of an agent's permit that is
  // asked as 'own' would get the owner's rules, and the other way round: no answer for such a question.
  if (q.signer !== signerOf(q.step)) throw new TypeError("question.signer is not the signer that the step names: its `permit`, or 'own' when it names none");
  const prohibitions = (mandate.prohibition ?? []).filter((r) => forSigner(r, q.signer));
  const permissions = (mandate.permission ?? []).filter((r) => forSigner(r, q.signer));
  const held = prohibitions.filter((r) => ruleHolds(r, q, true));
  if (held.length) return { answer: 'no', because: held.map((r) => nameOf(r.uid)).sort() };
  const free = permissions.filter((r) => r.duty === undefined);
  if (free.some((r) => ruleHolds(r, q, false))) return { answer: 'yes', because: [] };
  // `because`: the nearest permission with no duty, among those whose `obt:stepKind` constraints hold (or that have
  // none): the one with the fewest constraints that did not hold, the first of two with as many (11.2-26).
  // Order-free (a JSON-LD reading keeps no order of rules or constraints): of two as near, the one whose uid sorts
  // first; the names sorted.
  let because = [];
  let fewest = Infinity;
  let nearest = null;
  for (const r of free) {
    const constraints = r.constraint ?? [];
    if (!constraints.filter((c) => c.leftOperand === 'obt:stepKind').every((c) => holds(c, q) === true)) continue;
    const missed = [...new Set(constraints.filter((c) => holds(c, q) !== true).map((c) => constraintNameOf(c.uid)))].sort();
    if (missed.length < fewest || (missed.length === fewest && r.uid < nearest)) { fewest = missed.length; because = missed; nearest = r.uid; }
  }
  // Each permission with a duty names one approver (ODRL: two parties in one duty both have to consent); the answer
  // names every approver whose permission holds, sorted.
  const consent = [...new Set(permissions.filter((r) => r.duty !== undefined && ruleHolds(r, q, false)).map((r) => r.duty[0].consentingParty))].sort();
  if (consent.length) return { answer: 'ask', because, consent };
  return { answer: 'no', because };
}

// ---- one touch: approve a step and widen the mandate (Part 2 clause 12.5) ----

/** JSON with each object's members in the order of their names: two values with the same members compare equal. */
const canonicalOf = (v) => (Array.isArray(v) ? `[${v.map(canonicalOf).join(',')}]`
  : v !== null && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonicalOf(v[k])}`).join(',')}}`
    : JSON.stringify(v));
const byUid = (x, y) => (x.uid < y.uid ? -1 : x.uid > y.uid ? 1 : 0);
/**
 * A rule with each `uid` read as its name (11.2-14), its constraints in the order of their names: the same rule of two
 * versions compares equal, whatever the version's `uid` and the order of the constraints in the bytes (11.2-25).
 */
const byName = (r) => ({ ...r, uid: nameOf(r.uid), ...(r.constraint ? { constraint: r.constraint.map((c) => ({ ...c, uid: constraintNameOf(c.uid) })).sort(byUid) } : {}) });
const sameRule = (a, b) => canonicalOf(byName(a)) === canonicalOf(byName(b));
const WIDENED_KINDS = new Set(['quote', 'offer', 'order', 'accept']);
const WIDENING_ADDS = ['obt:stepKind', 'obt:counterparty', 'obt:currency', 'obt:amount', 'obt:checkTime'];
const TOTAL_OPERANDS = new Set(['obt:monthTotal', 'obt:dayTotal', 'obt:monthCount', 'obt:dayCount', 'obt:hourCount']);
/** Is the money `limit` within the bound `b` on `obt:amount`? Money in another currency is not (11.2-23, in a permission). */
function moneyWithin(limit, b) {
  const right = rightOf(b);
  if (limit.units !== 0n && limit.currency !== right.currency) return false;
  switch (b.operator) {
    case 'eq': return limit.units === right.units;
    case 'lt': return limit.units < right.units;
    case 'lteq': return limit.units <= right.units;
    case 'gt': return limit.units > right.units;
    case 'gteq': return limit.units >= right.units;
    default: return false;
  }
}

/**
 * OBT-PMT-12-12: is `after` the wider version that the software makes from `before` for one step, at the ask of one
 * approver (approve a step and widen the mandate in one touch, Part 2 clause 12.5)? null when it is, else a text that
 * says why not. Both are versions that checkMandate passed; that `after` names `before` (11.2-09) is the caller's.
 *   question   the question of the step's check (checkMandateStep's): `step`, `answered`, `time` (the logged time of
 *              the check) and `signer` always; with `whole`, also the facts and the steps that count that the check read
 *   approvers  the `uid`s of the approvers of `before` who approved `after` with the step in one approval object (12-13)
 *   whole      true when `question` is the whole question of that check. Then it also holds that the new permission is
 *              made from the permission that 12-12 picks (the one with a duty that held for the step and names the
 *              approver, the first by `uid`), and that `after` answers `yes` for the step. Else it holds the members and
 *              the rules alone: the new permission is then made from some permission of `before` with a duty that
 *              names the approver, so it still turns only an `ask` into a `yes` (12.5 NOTE).
 *   lateTime   true when `question.time` is not the time of the check but a time at or after it (the replay of a record
 *              from a start, whose check lies before the start, 11.3-08 (4)): then a permission of `before` that can
 *              hold no more at that time may be kept as it is or taken out, as it may have ended after the check. A
 *              permission kept after its end lets nothing pass: its own end holds. Not with `whole`.
 * It compares members and rules, never the bytes: the order of the rules and of the constraints changes no answer
 * (11.2-25), and a rule keeps its name (11.2-14).
 */
export function wideningFaultOf(before, after, { question, approvers, whole = false, lateTime = false } = {}) {
  if (question === null || typeof question !== 'object' || question.step === null || typeof question.step !== 'object') throw new TypeError('a question has a step');
  if (!Number.isSafeInteger(question.time)) throw new TypeError('a question has the logged time of the check (question.time)');
  if (!Array.isArray(approvers) || !approvers.every((a) => typeof a === 'string')) throw new TypeError('approvers is a list of approver uids');
  if (typeof lateTime !== 'boolean' || (lateTime && whole)) throw new TypeError('lateTime is true or false, and never with whole');
  notAsSigned(question.step, 'question.step'); notAsSigned(question.answered, 'question.answered');
  const { step, answered } = question;
  const signer = signerOf(step);
  if (question.signer !== signer) throw new TypeError("question.signer is not the signer that the step names: its `permit`, or 'own' when it names none");
  const t = BigInt(question.time);
  // The step: a quote, an offer, an order or an accept whose amount the check derives (11.2-21).
  if (!WIDENED_KINDS.has(step.kind)) return `one touch widens a quote, an offer, an order or an accept, not a ${step.kind} (12-12)`;
  if (step.kind === 'accept' && answered === undefined) throw new TypeError('an accept needs the step it answers (question.answered)');
  if (payAmountOf(step, answered) === CANNOT) return 'the check derives no amount for the step: one touch widens no such step (12-12)';
  const terms = termsOf(question);
  if (typeof terms.currency !== 'string' || typeof step.to !== 'string') return 'the step names no currency or no other side: one touch narrows to both (12-12)';
  const pays = payCommitmentOf(step, answered).pays;

  // Every member but the uids, the version it replaces and the rules is that of `before`.
  if (after.uid === before.uid) return 'the new version keeps the uid of the version it replaces: 12-12 draws a new one (11.2-05)';
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (['uid', 'obt:replaces', 'dct:replaces', 'permission', 'prohibition'].includes(key)) continue;
    if (canonicalOf(before[key]) !== canonicalOf(after[key])) return `the new version changes ${key}`;
  }
  const rulesOf = (list) => (list ?? []).map((r) => canonicalOf(byName(r))).sort();
  if (canonicalOf(rulesOf(before.prohibition)) !== canonicalOf(rulesOf(after.prohibition))) return 'the new version changes a prohibition';

  // The permissions: each of `before` that can still hold, as it is; each that can hold no more (an `obt:checkTime`
  // `lt` a time not after the check, or `lteq` a time before it), out; and one more.
  const endedBy = (r) => (r.constraint ?? []).some((c) => c.leftOperand === 'obt:checkTime' && ((c.operator === 'lt' && rightOf(c) <= t) || (c.operator === 'lteq' && rightOf(c) < t)));
  const left = new Map((after.permission ?? []).map((r) => [nameOf(r.uid), r]));
  for (const r of before.permission ?? []) {
    const name = nameOf(r.uid);
    if (endedBy(r)) {
      // At a time after the check (lateTime), a permission that has ended by then may still have held at the check.
      if (lateTime && left.has(name) && sameRule(left.get(name), r)) left.delete(name);
      continue;
    }
    if (!left.has(name) || !sameRule(left.get(name), r)) return `the new version does not keep the permission ${name} as it is`;
    left.delete(name);
  }
  if (left.size !== 1) {
    return left.size === 0 ? 'the new version adds no permission'
      : `the new version holds ${left.size} permissions that the version it replaces does not hold as they are: 12-12 adds one, and takes out each that can hold no more`;
  }
  const [wide] = left.values();
  // A new name: a rule of the version it replaces that is taken out keeps its name, so the page of 12-11 shows the new
  // permission as added, never as that rule changed.
  const wideName = nameOf(wide.uid);
  if ([...(before.permission ?? []), ...(before.prohibition ?? [])].some((r) => nameOf(r.uid) === wideName)) return `the new permission is named ${wideName}, as a rule of the version it replaces is: 12-12 gives it a name of its own`;
  if (wide.duty !== undefined) return 'the new permission keeps a duty: one touch takes the person out of it (12-12)';
  if (canonicalOf(wide.assignee) !== canonicalOf({ '@type': 'Party', uid: signer === 'own' ? MANDATE_OWN : signer })) return 'the new permission\'s assignee is not the step\'s signer (11.2-17)';

  // The permission it is made from: one of `before` for the step's signer, with a duty that names an approver who
  // approved in one touch. It keeps that permission's target, action and constraints, each under its own name, and
  // adds the step's kind, its other side and its currency, the approver's limit for each step, an end, and any total
  // or count that the approver chose.
  const madeFrom = (r) => {
    const rest = ({ uid, duty, assignee, constraint, ...others }) => canonicalOf(others);
    if (rest(r) !== rest(wide)) return 'it changes the target or the action';
    const mine = new Map((wide.constraint ?? []).map((c) => [constraintNameOf(c.uid), c]));
    for (const c of r.constraint ?? []) {
      const name = constraintNameOf(c.uid);
      const w = mine.get(name);
      if (!w || canonicalOf({ ...w, uid: name }) !== canonicalOf({ ...c, uid: name })) return `it does not keep the constraint ${name} as it is`;
      mine.delete(name);
    }
    const one = (c, value) => c.operator === 'isAnyOf' && canonicalOf((c.rightOperand?.['@list'] ?? []).map(lexicalOf)) === canonicalOf([value]);
    const seen = new Set();
    for (const c of mine.values()) {
      const op = c.leftOperand;
      if (TOTAL_OPERANDS.has(op)) continue; // a total or a count that the approver chose (11.2-22), in the form of 11.2
      if (seen.has(op)) return `it adds ${op} twice`;
      seen.add(op);
      if (op === 'obt:stepKind' && !one(c, step.kind)) return 'its obt:stepKind is not isAnyOf the step\'s kind alone';
      if (op === 'obt:counterparty' && !one(c, step.to)) return 'its obt:counterparty is not isAnyOf the step\'s other side alone';
      if (op === 'obt:currency' && !one(c, terms.currency)) return 'its obt:currency is not isAnyOf the step\'s currency alone';
      if (op === 'obt:amount') {
        if (c.operator !== (pays ? 'lteq' : 'gteq') || c.unit !== `${UNIT_PREFIX}${terms.currency}`) return `its limit is not obt:amount ${pays ? 'lteq' : 'gteq'} in the step's currency (11.2-22)`;
        const outside = (r.constraint ?? []).find((b) => b.leftOperand === 'obt:amount' && !moneyWithin(rightOf(c), b));
        if (outside) return `its limit is not within ${constraintNameOf(outside.uid)}`;
      }
      if (op === 'obt:checkTime' && c.operator !== 'lt') return 'its end is not obt:checkTime lt';
      if (!WIDENING_ADDS.includes(op)) return `it adds ${op}, which one touch does not add`;
    }
    const missing = WIDENING_ADDS.filter((x) => !seen.has(x));
    return missing.length > 0 ? `it does not add ${missing.join(', ')}` : null;
  };
  const named = (before.permission ?? []).filter((r) => r.duty !== undefined && approvers.includes(r.duty[0].consentingParty) && forSigner(r, signer)).sort(byUid);
  if (named.length === 0) return 'the version it replaces has no permission for the step\'s signer with a duty that names the approver who approved in one touch';
  const faults = named.map((r) => madeFrom(r));
  const fits = named.filter((_, i) => faults[i] === null);
  if (fits.length === 0) return `the new permission is not made from ${nameOf(named[0].uid)}: ${faults[0]}`;
  if (!whole) return null;

  // The whole question: the permission that 12-12 picks, and the answer `yes` of the new version.
  const got = checkMandateStep(before, question);
  if (got.answer !== 'ask') return `the version it replaces answers ${got.answer} for the step, not ask (12-12)`;
  const q = { ...question, [QUOTES_HELD]: quotesHeldOf(question, before.assigner) };
  const picks = approvers.map((a) => named.find((r) => r.duty[0].consentingParty === a && ruleHolds(r, q, false))).filter((r) => r !== undefined);
  if (!fits.some((r) => picks.includes(r))) return 'the new permission is not made from the permission with a duty that held for the step and names the approver, the first by uid (12-12)';
  const yes = checkMandateStep(after, question);
  if (yes.answer !== 'yes') return `the new version answers ${yes.answer} for the step: 12-12 offers a version only when it answers yes`;
  return null;
}
