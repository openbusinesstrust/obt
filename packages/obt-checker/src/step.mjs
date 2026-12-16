// The check of a deal step: OBT Part 11 clause 9. Its test vectors: fixtures/step-vectors.json (Part 11 Annex E.3).
//
// checkStep(compact, options) answers { ok: true, code: 'ok', version, digest, payload, complete, notChecked }
//                                   or { ok: false, code, rule, detail }: the first rule of clause 9 that did not pass.
// `notChecked` names the rows the check did not make, because the checker is no receiver or holds no document
// ('9-05', '5.2-03', '9-07', '9-08'); `complete` is true when it names none. A checker relies on a step whose check is
// not complete only with the receiver's record of those rows (OBT-TRM-9-12, 9-03).
//
// DRAFT, versions (6.1-06 to 6.1-08). The `typ` of a step names its version, and a step is checked whole by the rules
// of that version: `obt-step+jwt` is a version 0 step, and its check is the check of version 0 as it was published;
// `obt-step-1+jwt` is a version 1 step, with the rules marked "version 1" below on top. So the same signed bytes get
// the same answer from every checker that knows their version. `version` in the answer is the version of the step.
//
// The check reads no network and holds no key of its own. It does NOT check a Business Key or an Agent Permit: the
// caller checked the one it holds (Part 1 clause 8.2, Part 2 OBT-PMT-8.4-01) and gives this check what it needs of it.
// A step that could not be checked has not passed (clause 9): an input the check needs and does not get is a refusal
// with its own code (no_key, no_permit, answered_missing, no_record), never a pass.
//
// options:
//   receivedAt   when the receiver got the step: a NumericDate. A step counts at that time (OBT-TRM-8.2-01). A step
//                got at or after its own `until` is refused (`step_expired`: 5.3-23, 9-06).
//                DRAFT, version 1: a step whose `iat` is later than receivedAt + 300 seconds is refused
//                (`iat_in_future`, 9-06). The 300 seconds are fixed for every checker (IAT_TOLERANCE): no option
//                sets them, so the same bytes get the same answer from each.
//   signer       a Business Key:  { keyDigest, publicKey, exp }                       (OBT-TRM-9-03)
//                an Agent Permit: { permitDigest, publicKey, subId, acts, admExp }    (OBT-TRM-9-04)
//                publicKey is the JWK of the credential's `cnf` key (P-256). The check needs `exp` and `admExp`
//                always: a signer without it is no key and no permit the checker holds (7-08, 7-02).
//   own          the key digests of the receiver's own Business Keys (OBT-TRM-9-05). Leave it out for a third party.
//   answered     the compact form of the step `answers` names (OBT-TRM-9-06). Its signature is not checked again:
//                the checker that holds it checked it when it got it. Its compact form, its header (9-01) and its
//                form (9-02) are held: a step that fails one gives `answered_unreadable`; the record's steps give
//                `no_record`, and its sealed step `not_in_round`.
//   record       facts of the receiver's own record (OBT-TRM-7-04), for OBT-TRM-9-06, 9-07 and 9-10:
//                  seller            the key digest of the deal's seller (5.2-03). A receiver gives it for each kind
//                                    with a side (quote, offer, order, deliver, confirm): for a step that starts a
//                                    deal it is the step's own seller (a quote's `from`; the `to` of an offer or an
//                                    order). Without it a receiver has not checked the step (no_record).
//                  sameBusiness      groups of key digests: each group is Business Keys of ONE business, as the
//                                    receiver matched them (8.7-06). Read for a `deliver` and a `confirm` only.
//                  answeredOpen      the receiver's own proposal (a quote, an offer or an order) was open when
//                                    this step was received (8.2-02, 8.2-03). Not asked over its own request.
//                  standingInForce   a status list of the receiver that shows 0x00 was in force then (10-05)
//                  answeredRefused   DRAFT, version 1: true when the record holds this step's signer's refusal
//                                    note, with a code whose word is final, for the step it answers (7-19). Left
//                                    out by a record that holds none.
//                  madeAgreement     the `accept` a `deliver` names made the deal's agreement (8.3-03). Asked only
//                                    for an accept the receiver GOT (the seller's). Over the receiver's own accept or
//                                    own order the `deliver` is the seller's statement that the step reached it.
//                  standing          the compact form of the step the receiver's own order answers, when a
//                                    `deliver` names that order. Only an order over a standing step makes the
//                                    agreement (8.3-01 (b)): over an order that answers another step (a quote, a
//                                    request) the deliver is refused (`not_the_agreement`), and a receiver that
//                                    does not give the step has not checked it (`no_record`).
//                  agreed            the compact form of the step that holds the agreed terms (8.3-02), when a
//                                    `deliver` answers an `accept`: the step that accept names. Over an `order` the
//                                    agreed terms are the answered step. The deal is a session when that step is an
//                                    order with a `cap` (5.5-06).
//                  session           for a `deliver` of a session, its period statement (12-10):
//                                      agreedAt       when the agreement was made (8.3-03): a NumericDate
//                                      lastStatement  the compact form of the deal's last statement; null before the first
//                  otherDeliver      the deal already holds a `deliver` (8.7-01). Not asked in a session, and not
//                                    in a version 1 deal whose agreed terms carry `quantity` (below).
//                  delivered         DRAFT, version 1 (8.7-07): in a deal whose agreed terms carry `quantity`, what
//                                    the delivers that the deal holds state together, as a quantity of six decimals
//                                    (`0.000000` before the first): the sum of their `quantity`, and the agreed
//                                    `quantity` when one of them has none (it states the rest, and is the last).
//                  followsHeld       DRAFT, version 1 (8.9-04): for a step with `follows`, true when the record
//                                    holds the agreement that `follows` names, with the receiver as a party. The
//                                    answer names `followsHeld`; no step is refused for it.
//                  otherConfirm      the `deliver` a `confirm` answers already holds a `confirm` (8.7-02)
//                  dealHeld          the receiver already holds the `deal` of a step that starts a deal (8.1-04)
//                  dealDeclined      DRAFT, version 1: a `decline` that the receiver got ended this deal (8.3-05). Asked for
//                                    each step that does not start a deal.
//                  otherSealed       DRAFT, version 1: the deal already holds a `sealed` step (11-03). Asked for a `sealed` step.
//                  answeredSignerValid  DRAFT, version 1: the Business Key, or the Agent Permit, that signed the answered
//                                    step was valid when THIS step was received (Part 1 clause 8.2, Part 2
//                                    OBT-PMT-8.4-01). Asked where the answered step is the receiver's own proposal
//                                    (as `answeredOpen`) or its own standing step: a cancel closes what the key or
//                                    the permit signed.
//                  railRefHeld       the receiver holds the order's `rail_ref` for another deal (12-13)
//                  sealed            the compact form of the sealed step that counts in the round (11-03)
//   terms        the bytes of the terms document, when the checker holds it (OBT-TRM-9-08)
//   subtle       a SubtleCrypto (default: globalThis.crypto.subtle)
import { subtleOf } from './webCrypto.mjs';
import { parseIJson } from './iJson.mjs';
import { b64urlToBytes, bytesToB64url } from './index.mjs';
import { checkStepClaims } from '../rules/step-rules.mjs';
import { readClaims, readClaimsOfCompact, notAsSigned, failuresOfRules } from './obtClaim.mjs';

export const STEP_TYP = 'obt-step+jwt';
/** DRAFT: the `typ` of a version 1 step (6.1-06), and the version each `typ` names. A checker knows no other. */
export const STEP_TYP_1 = 'obt-step-1+jwt';
export const STEP_TYPS = Object.freeze({ [STEP_TYP]: 0, [STEP_TYP_1]: 1 });
/**
 * DRAFT, version 1: the difference between two clocks that every check takes, in seconds: a step's `iat` against its
 * receive time (9-06), a got note's `at` against the sender's call (7-12), a door file's `iat` (Part 4 5.4-04), the
 * times of a deal file (Annex J). One fixed number, as Part 4 fixes the life of a nonce: no option sets it.
 */
export const IAT_TOLERANCE = 300;

/** Every code checkStep gives, with the requirement it belongs to. The vectors hold at least one step for each. */
export const STEP_CODES = Object.freeze({
  ok: null,
  not_compact: '9-01', bad_base64url: '9-01', not_json: '9-01', bad_header: '9-01',
  bad_payload: '9-02',
  no_key: '9-03', wrong_key: '9-03', until_after_key: '9-03',
  no_permit: '9-04', wrong_permit: '9-04', permit_of_another: '9-04', act_not_permitted: '9-04', until_after_permit: '9-04',
  bad_signature: '9-03 or 9-04',
  not_for_us: '9-05',
  answered_missing: '9-06', answered_unreadable: '9-06', answered_mismatch: '9-06', wrong_answer_kind: '9-06',
  version_mixed: '9-06', iat_in_future: '9-06',
  wrong_role: '9-06', wrong_parties: '9-06', wrong_deal: '9-06', answered_expired: '9-06', step_expired: '9-06', bad_order_form: '9-06',
  order_not_as_standing: '9-06', until_after_standing: '9-06', deliver_by_over_standing: '9-06', standing_takes_no_session: '9-06', settles_not_offered: '9-06',
  no_record: '9-06, 9-07 or 9-10', deal_reused: '9-07', deal_declined: '9-07', rail_ref_reused: '9-07', answered_closed: '9-07', answered_signer_cancelled: '9-07', standing_not_in_force: '9-07',
  answered_refused: '9-07',
  not_the_agreement: '9-07', second_deliver: '9-07', second_confirm: '9-07',
  delivered_over: '9-07', quantity_not_agreed: '9-07', // DRAFT, version 1 (8.7-07)
  follows_not_first: '9-06', // DRAFT, version 1 (5.4 C11, 8.9-01)
  statement_missing: '9-07', statement_outside_session: '9-07', statement_not_as_agreed: '9-07', period_before_agreement: '9-07',
  period_overlap: '9-07', period_not_ended: '9-07', period_after_until: '9-07', total_mismatch: '9-07', over_cap: '9-07',
  terms_mismatch: '9-08', terms_not_clean: '9-08',
  sealed_late: '9-10', second_sealed: '9-10', not_in_round: '9-10', salt_outside_round: '9-10', opened_early: '9-10',
});

/**
 * DRAFT (Part 11 9-12, one more column of its code table; Part 4 6-06 points to it). The refusals that are not final:
 * the same bytes may pass when the receiver is given them again. It could not get the key, the permit or the answered
 * step, its record could not say a fact, or its clock had not reached a time the step names. With every other code
 * the receiver refuses the same bytes each time it knows the same facts: the sender signs a new step, or stops.
 * A step that opens the sealed step that counts and came before the close (11-04) passes from the close on. Version 1
 * names that case `opened_early`, and its word is `again`. Version 0 answers do not move: there the case is
 * `not_in_round`, whose word is `final`, and its sender sends the step again after the close by 11-04.
 */
export const STEP_AGAIN = Object.freeze(['no_key', 'no_permit', 'answered_missing', 'no_record', 'period_not_ended', 'iat_in_future', 'opened_early']);
/** `again` or `final` for the code of a refusal (Part 4 6-06). `ok` is no refusal, and a text that is no code is the caller's error. */
export function againOrFinal(code) {
  if (code === 'ok' || !Object.hasOwn(STEP_CODES, code)) throw new TypeError('againOrFinal takes the code of a refusal (STEP_CODES)');
  return STEP_AGAIN.includes(code) ? 'again' : 'final';
}

/** Which kinds a kind may answer (OBT-TRM-5.2-02). */
export const ANSWERS = Object.freeze(Object.fromEntries(Object.entries({
  standing: [], request: ['quote', 'offer', 'order'], quote: ['request', 'offer', 'order'],
  offer: ['request', 'quote', 'standing'], order: ['request', 'quote', 'standing'], accept: ['quote', 'offer', 'order'],
  decline: ['request', 'quote', 'offer', 'order', 'sealed'], sealed: ['request'], deliver: ['accept', 'order'],
  confirm: ['deliver'],
}).map(([k, v]) => [k, Object.freeze(v)])));
const SELLER_KINDS = ['standing', 'quote', 'deliver']; // 5.2-03
const BUYER_KINDS = ['offer', 'order', 'confirm'];
/** A proposal (clause 3.1): 8.2-02 says when one is open. A standing step has its own rule (10-05). */
const PROPOSALS = ['quote', 'offer', 'order'];
/** What an order over a standing step repeats (OBT-TRM-5.5-05). */
const REPEATED = ['terms', 'terms_form', 'unit_price', 'unit', 'currency', 'payment_days', 'payment_methods', 'governing_law'];
/** These propose nothing, or end the deal: the answered step's `until` does not stop them (9-06). */
const AFTER_UNTIL = ['decline', 'deliver', 'confirm'];

const enc = new TextEncoder();
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** Equal JSON values: an object's members in any order (a JSON object has none), a list's entries in their order. */
const same = (a, b) => {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isObject(a) || !isObject(b)) return false;
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((n) => Object.hasOwn(b, n) && same(a[n], b[n]));
};
/** Money (5.1-05: two decimals) as a whole number of its minor units. */
const minor = (money) => BigInt(money.replace('.', ''));
/** A quantity of six decimals (5.1-06) as a whole number of its millionths, and back. Never a float: 0.1 and 0.2 are 0.3 here. */
const QUANTITY = /^(0|[1-9][0-9]{0,12})\.[0-9]{6}$/u;
export const isQuantity = (value) => typeof value === 'string' && QUANTITY.test(value);
export const quantityUnits = (quantity) => BigInt(quantity.replace('.', ''));
export const quantityText = (units) => { const t = units.toString().padStart(7, '0'); return `${t.slice(0, -6)}.${t.slice(-6)}`; };
const sameBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const sha256 = async (subtle, bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
const fail = (code, rule, detail) => ({ ok: false, code, rule: `OBT-TRM-${rule}`, detail });
const coded = (code, detail) => Object.assign(new Error(detail), { code });

/**
 * A step the checker holds (the answered step, the agreed terms, the last statement, the standing step, the sealed
 * step) is read only when it is well formed (9-02). The checker checked it when it got it (9-06); this holds the
 * check itself to members of the right form, so that a step nobody checked gives a code and never an error.
 */
/**
 * The names of the top level of a step (OBT Part 0, the naming rule): `iat`, and `status` of a standing step, both with
 * their registered meaning. Every other member of a step is OBT's own: a member of `obt`.
 */
export const STEP_TOP = Object.freeze(['iat', 'status']);
/**
 * A step's payload AS SIGNED, held to its data rules (9-02: the schema and clause 5, which hold the two levels of the
 * naming rule too), and then read: { ok: true, claims } with the step's claims as ONE flat object (`iat`, `status`
 * and the members of `obt`: the rest of this file, and every other reader of a step, reads a step's members from it
 * by their own names), or { ok: false, failures }. `rules`: the data rules of a step (default: the step rules bundle;
 * the mandate replay gives the ones of its own bundle). The ONE place that reads a step's payload.
 */
export function stepClaimsOf(signed, rules = checkStepClaims) {
  // The rules first, on the payload as signed: only a payload that they take is read. A payload that they take is in
  // the two levels, so the read holds; were the rules and STEP_TOP ever to differ, the step is refused, never read.
  // A rules bundle answers, and its answer is held to its form ({ ok, failures }): the step is read only with `ok`
  // true and no failure. Were the rules ever to throw, the step is refused in fixed words, never a throw out of here.
  const failures = failuresOfRules(() => rules(signed), 'the rules could not be run on this payload');
  if (failures.length > 0) return { ok: false, failures };
  // A payload that cannot be read at all (a member that throws when it is read) is refused too.
  let levels;
  try { levels = readClaims(signed, STEP_TOP); } catch { return { ok: false, failures: ['the payload cannot be read'] }; }
  return levels.ok ? { ok: true, claims: levels.claims } : { ok: false, failures: [levels.detail] };
}
/**
 * The claims of a step in its compact form, for a reader that only looks at a step that it holds (which kind? from
 * whom? of which deal?): one flat object, or null when the text is no compact form with a payload in the two levels.
 * It checks no data rule and no signature: a step's check is checkStep.
 */
export const stepMembersOf = (compact) => { const r = readClaimsOfCompact(compact, STEP_TOP); return r.ok ? r.claims : null; };
/**
 * DRAFT, version 1: what a step of version 0 may not carry, though the one schema of the two versions has it. A text
 * that says so, or null. A version 0 step is checked whole by the rules of version 0 (5.1-02), wherever it is read:
 * under check, held, or kept in an export.
 *   8.3-10     a `bank_transfer` entry that names an account by its digest
 *   5.4 C10    `document` (the digest of a file of the dispatch or transport, 8.7-08)
 *   5.4 C11    `follows` (the agreement that a new deal changes, renews or takes over, 8.9)
 *   5.4 C9     `quantity` in a `deliver` that is no statement (goods in parts, 8.7-07). A statement states its period
 *              and its quantity in both versions.
 */
export function version1OnlyOf(payload) {
  if (payload === null || typeof payload !== 'object') return null;
  notAsSigned(payload, 'payload'); // the step's members as one flat object: a payload as signed would read as a step with none of them
  const list = Array.isArray(payload.payment_methods) ? payload.payment_methods : [];
  if ([...list].some((e) => e !== null && typeof e === 'object' && (e.account_salt !== undefined || e.account_digest !== undefined))) return 'account_salt and account_digest are members of a version 1 step (8.3-10)';
  if (payload.document !== undefined) return 'document is a member of a version 1 deliver (5.4 C10)';
  if (payload.follows !== undefined) return 'follows is a member of a version 1 step (5.4 C11)';
  if (payload.kind === 'deliver' && payload.quantity !== undefined && payload.period_start === undefined) return 'a deliver that is no statement states a quantity in a version 1 deal only (5.4 C9, 8.7-07)';
  return null;
}
/** The version a header's `typ` names, or null for a `typ` this checker does not know (6.1-07). */
const versionOf = (header) => (typeof header.typ === 'string' && Object.hasOwn(STEP_TYPS, header.typ) ? STEP_TYPS[header.typ] : null);
/** The header of a step: exactly `alg` ES256 and the `typ` of a step (OBT-TRM-6.1-02, 6.1-06). */
const headerOk = (header) => Object.keys(header).sort().join(',') === 'alg,typ' && header.alg === 'ES256' && versionOf(header) !== null;

/** The parts of a compact step (OBT-TRM-6.1-01), or an Error with a `code`. */
function readStep(compact) {
  if (typeof compact !== 'string') throw coded('not_compact', 'a step is a text');
  const parts = compact.split('.');
  if (parts.length !== 3) throw coded('not_compact', 'a compact JWS has three parts');
  if (!parts.every((x) => /^[A-Za-z0-9_-]+$/.test(x) && x.length % 4 !== 1)) throw coded('bad_base64url', 'a part is not base64url without padding');
  const json = (part, name) => {
    let value;
    try { value = parseIJson(strictText.decode(b64urlToBytes(part))); } catch (e) { throw coded('not_json', `the ${name} is not I-JSON: ${e.message}`); }
    if (!isObject(value)) throw coded('not_json', `the ${name} is not a JSON object`);
    return value;
  };
  return { header: json(parts[0], 'header'), payload: json(parts[1], 'payload'), signingInput: `${parts[0]}.${parts[1]}`, signature: b64urlToBytes(parts[2]) };
}

/**
 * The payload of a step the checker HOLDS, or an Error with a `code`. It is held to 9-01 and 9-02 again (9-06): its
 * compact form, its header and its form. Its signature is not: the checker checked it when it got the step.
 * `version`: the version of the step under check. Every step of a deal has one `typ` (6.1-08): a held step of
 * another version is no step of the deal. For a version 0 step this is the check of 6.1-02 as version 0 has it.
 */
function readHeld(compact, version) {
  const step = readStep(compact);
  if (!headerOk(step.header)) throw coded('bad_header', 'its header is not exactly alg ES256 and the typ of a step (6.1-02)');
  if (versionOf(step.header) !== version) throw coded('bad_header', 'its typ is not the typ of the step under check (6.1-02, 6.1-08)');
  const read = stepClaimsOf(step.payload);
  if (!read.ok || (version < 1 && version1OnlyOf(read.claims) !== null)) throw coded('bad_payload', 'it is not well formed (9-02)');
  return read.claims;
}

/** The step digest (OBT-TRM-6.2-01): over the ASCII of the signing input, so it is one for either form of the signature. */
export async function stepDigestOf(compact, subtle = subtleOf()) {
  const end = compact.lastIndexOf('.');
  return `sha256:${bytesToB64url(await sha256(subtle, enc.encode(compact.slice(0, end))))}`;
}

/** The terms digest (OBT-TRM-6.3-01): over the exact bytes of the document. */
export async function termsDigestOf(bytes, subtle = subtleOf()) {
  return `sha256:${bytesToB64url(await sha256(subtle, bytes))}`;
}

/**
 * The cleaner of the clean text form `obt-text-1`, version 1 (OBT-TRM-C-01): the clean bytes, or null when it refuses
 * the text. The Unicode properties are those of the JavaScript engine that runs it (C-05 is open).
 */
export function cleanText(bytes) {
  let text;
  try { text = strictText.decode(bytes); } catch { return null; } // (1) UTF-8, or refused
  if (text.startsWith('\uFEFF')) text = text.slice(1); //               (1) one byte order mark at the start is dropped
  if (/[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\p{Co}\p{Cs}\p{Cn}\p{Zl}\p{Zp}]/u.test(text.replace(/[\t\n\r]/g, ''))) return null; // (2)
  text = text.replace(/\r\n?/g, '\n'); //                               (3) CR LF and CR become LF
  text = text.normalize('NFC'); //                                      (4)
  text = text.replace(/\p{Zs}/gu, ' '); //                              (5) every space separator becomes U+0020
  text = text.replace(/[ \t]+(?=\n|$)/g, ''); //                        (6) no space or TAB ends a line
  text = `${text.replace(/\n+$/, '')}\n`; //                            (7) exactly one LF at the end
  return enc.encode(text);
}

async function verifies(subtle, jwk, step) {
  if (step.signature.length !== 64) return false; // 6.1-03: R then S
  let key;
  try {
    key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  } catch { throw new TypeError('signer.publicKey is not a P-256 public key as a JWK'); }
  return subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, step.signature, enc.encode(step.signingInput));
}

export async function checkStep(compact, options = {}) {
  const subtle = subtleOf(options.subtle);
  const { receivedAt, signer, own, answered, terms } = options;
  if (options.tolerance !== undefined) throw new TypeError('there is no tolerance option: every check takes 300 seconds between two clocks');
  const record = options.record ?? {};
  if (!Number.isSafeInteger(receivedAt)) throw new TypeError('receivedAt is the time the receiver got the step: a NumericDate');
  if (own !== undefined && !Array.isArray(own)) throw new TypeError('own is a list of key digests; leave it out for a third party');
  const receiver = own !== undefined; // a third party gives no `own`, and relies on the receiver's record for 9-07
  const groups = record.sameBusiness ?? [];
  if (!Array.isArray(groups) || !groups.every((g) => Array.isArray(g) && g.every((d) => typeof d === 'string'))) throw new TypeError('record.sameBusiness is a list of groups of key digests');
  const notChecked = []; // the rows this check does not make
  const skip = (row) => { if (!notChecked.includes(row)) notChecked.push(row); return null; };

  // ---- 9-01: the compact form, I-JSON, the header ----
  let step;
  try { step = readStep(compact); } catch (e) { return fail(e.code, '9-01', e.message); }
  const { header, payload: signed } = step;
  if (!headerOk(header)) return fail('bad_header', '9-01', `the header is not exactly alg ES256 and typ ${STEP_TYP} or ${STEP_TYP_1} (6.1-02, 6.1-06)`);
  const version = versionOf(header);
  const v1 = version >= 1; // DRAFT: the rules of version 1 hold for a step whose `typ` names it, and for no other (6.1-06)
  const digest = await stepDigestOf(compact, subtle);

  // ---- 9-02: the schema and clause 5 ----
  // The data rules take the payload as signed. From here on `p` is the step's claims as one flat object.
  const claims = stepClaimsOf(signed);
  if (!claims.ok) return fail('bad_payload', '9-02', claims.failures.join('; '));
  const p = claims.claims;
  // DRAFT, version 1 (8.3-10): a `bank_transfer` entry names an account by its digest in a version 1 step only. A
  // version 0 step is checked whole by the rules of version 0, which have no such member (5.1-02).
  const notInVersion0 = v1 ? null : version1OnlyOf(p);
  if (notInVersion0 !== null) return fail('bad_payload', '9-02', notInVersion0);

  // ---- 9-03, 9-04: the key that signed ----
  if (p.permit === undefined) {
    if (!signer || signer.keyDigest === undefined) return fail('no_key', '9-03', 'the checker holds no Business Key for this step');
    if (!Number.isSafeInteger(signer.exp)) return fail('no_key', '9-03', 'the checker does not say when the Business Key ends: its exp (7-08)');
    if (signer.keyDigest !== p.from) return fail('wrong_key', '9-03', 'the Business Key the checker holds is not the one `from` names');
    if (!(await verifies(subtle, signer.publicKey, step))) return fail('bad_signature', '9-03', 'the signature does not verify with the key\'s cnf key');
    if (p.until !== undefined && p.until > signer.exp) return fail('until_after_key', '9-03', 'until is after the key\'s exp (7-08)');
  } else {
    if (!signer || signer.permitDigest === undefined) return fail('no_permit', '9-04', 'the checker holds no Agent Permit for this step');
    if (!Number.isSafeInteger(signer.admExp)) return fail('no_permit', '9-04', 'the checker does not say when the permit\'s admission ends: its adm_exp (7-02)');
    if (signer.permitDigest !== p.permit) return fail('wrong_permit', '9-04', 'the permit the checker holds is not the one `permit` names');
    if (signer.subId !== p.from) return fail('permit_of_another', '9-04', 'the permit\'s sub_id is not `from`');
    if (!Array.isArray(signer.acts) || !signer.acts.includes(p.kind)) return fail('act_not_permitted', '9-04', `the permit's acts do not hold ${p.kind}`);
    if (!(await verifies(subtle, signer.publicKey, step))) return fail('bad_signature', '9-04', 'the signature does not verify with the permit\'s cnf key');
    if (p.until !== undefined && p.until > signer.admExp) return fail('until_after_permit', '9-04', 'until is after the permit\'s adm_exp (7-02)');
  }

  // ---- 9-05: the step is for the receiver ----
  if (receiver && p.kind !== 'standing' && !own.includes(p.to)) return fail('not_for_us', '9-05', '`to` is no Business Key of the receiver');
  if (!receiver && p.kind !== 'standing') skip('9-05');

  // ---- 8.7-06: in a deliver and a confirm, the seller and the buyer are the businesses ----
  // Two key digests name one party: the same key, or, for these two kinds, two keys the record holds as one business.
  const late = p.kind === 'deliver' || p.kind === 'confirm';
  const oneParty = (x, y) => x === y || (late && groups.some((g) => g.includes(x) && g.includes(y)));

  // ---- 5.2-03, with the deal's seller from the record ----
  // A receiver knows its deal's seller: without it, a buyer could sign a deliver, or the seller a confirm. So a
  // receiver that does not say it has not checked a step of a kind with a side; a third party is told the row was
  // not made. A standing step has no receiver, and its seller is its signer.
  const sided = p.kind !== 'standing' && (SELLER_KINDS.includes(p.kind) || BUYER_KINDS.includes(p.kind));
  if (record.seller !== undefined) {
    const bySeller = oneParty(p.from, record.seller);
    if ((SELLER_KINDS.includes(p.kind) && !bySeller) || (BUYER_KINDS.includes(p.kind) && (bySeller || !oneParty(p.to, record.seller)))) return fail('wrong_role', '9-06', `a ${p.kind} is not signed by this side of the deal (5.2-03)`);
  } else if (sided) {
    if (receiver) return fail('no_record', '9-06', `the receiver's record does not say who the deal's seller is (5.2-03)`);
    skip('5.2-03');
  }

  // ---- 9-06: the step it answers ----
  // DRAFT, version 1. An `iat` orders its signer's steps of one deal (8.2-02): the later `iat` is the later step. So a step whose
  // `iat` is after the time the receiver got it, by more than the difference between two clocks, is refused: it
  // would be the latest step of its business in that deal whatever the business signs after it, and a business
  // could not replace a step that its own agent dated so. A step with an old `iat` is fine (8.2-01). The same bytes
  // pass later, when the receiver's clock has reached the `iat`.
  if (v1 && p.iat > receivedAt + IAT_TOLERANCE) return fail('iat_in_future', '9-06', 'the `iat` is after the time the step was received, by more than 300 seconds');
  let a = null; // the payload of the answered step
  if (p.answers !== undefined) {
    if (answered === undefined) return fail('answered_missing', '9-06', 'the checker does not hold the step `answers` names');
    // A version 0 step: the held step is a version 0 step, or the checker cannot read it (6.1-02). DRAFT, version 1:
    // the held step is read in its own version, and 6.1-08 gets its own code below, after the digest.
    let answeredVersion;
    try { answeredVersion = versionOf(readStep(answered).header); a = readHeld(answered, v1 && answeredVersion !== null ? answeredVersion : version); } catch (e) { return fail('answered_unreadable', '9-06', `the step the checker holds as the answered step: ${e.message}`); }
    if ((await stepDigestOf(answered, subtle)) !== p.answers) return fail('answered_mismatch', '9-06', 'the step the checker holds is not the one `answers` names');
    // DRAFT, version 1 (6.1-08): every step of a deal has the `typ` of the step that started it.
    if (answeredVersion !== version) return fail('version_mixed', '9-06', 'the step has another `typ` than the step it answers (6.1-08)');
    if (!ANSWERS[p.kind].includes(a.kind)) return fail('wrong_answer_kind', '9-06', `a ${p.kind} does not answer a ${a.kind} (5.2-02)`);
    // DRAFT, version 1 (5.4 C11): `follows` is for a step that starts a deal: a first step, or an order or an offer
    // over a standing step. The schema cannot see what the step answers; a version 0 step with `follows` is no step (9-02).
    if (p.follows !== undefined && a.kind !== 'standing') return fail('follows_not_first', '9-06', 'the step carries follows and answers a step that is no standing step: it starts no deal (5.4 C11)');
    if (p.kind === 'sealed' && a.sealed_until === undefined) return fail('wrong_answer_kind', '9-06', 'a sealed step answers a sealed call (5.2-02)');
    if (a.kind === 'standing') {
      // 8.1-02: for the seller, from any other business (`to` is never `from`, 5.3-05); a new deal.
      if (p.to !== a.from) return fail('wrong_parties', '9-06', 'an order or offer over a standing step is for its seller, from another business (8.1-02)');
    } else if (p.kind === 'deliver') {
      // 8.7-01: it answers the step that made the agreement, whoever signed it, from the seller to the buyer.
      const between = (oneParty(p.from, a.from) && oneParty(p.to, a.to)) || (oneParty(p.from, a.to) && oneParty(p.to, a.from));
      if (!between || (a.kind === 'order' && !oneParty(p.from, a.to))) return fail('wrong_parties', '9-06', 'a deliver is from the seller to the buyer of the step it names (8.7-01)');
      if (p.deal !== a.deal) return fail('wrong_deal', '9-06', 'the step carries another deal than the step it answers (8.1-03)');
    } else {
      if (!oneParty(p.from, a.to) || !oneParty(p.to, a.from)) return fail('wrong_parties', '9-06', 'the answer is not between the two businesses of the step it answers (8.1-01)');
      if (p.deal !== a.deal) return fail('wrong_deal', '9-06', 'the step carries another deal than the step it answers (8.1-03)');
    }
    // A step is in time when the receiver got it before the answered step's `until`.
    if (!AFTER_UNTIL.includes(p.kind) && a.until !== undefined && !(receivedAt < a.until)) return fail('answered_expired', '9-06', 'the `until` of the step it answers had passed when this step was received');
  }
  // 5.3-23: a step is valid before its own `until` and closed at it. So an order over a standing step that the seller
  // got at or after the order's own `until` is no agreement (8.3-01 (b)), and a late proposal proposes nothing.
  if (p.until !== undefined && !(receivedAt < p.until)) return fail('step_expired', '9-06', 'this step was received at or after its own `until` (5.3-23)');
  if (p.kind === 'order') {
    const overStanding = a !== null && a.kind === 'standing';
    const priced = p.amount !== undefined || p.cap !== undefined;
    if (overStanding) {
      // With the schema (an order with a unit price is a purchase or a session; a price has its currency), the
      // repeated members also hold the last sentence of 5.5-05: no price over a standing step that states none.
      const changed = REPEATED.find((m) => !same(p[m], a[m]));
      if (changed) return fail('order_not_as_standing', '9-06', `the order does not repeat the standing step's ${changed} (5.5-05)`);
      // DRAFT, version 1: a standing step binds its seller until its `until`, and no order over it ends later. Without
      // this rule a buyer's session order holds the seller to the price for as long as the buyer's own key lives.
      if (v1 && p.until > a.until) return fail('until_after_standing', '9-06', 'the order\'s `until` is after the `until` of the standing step it answers');
      if (p.deliver_by !== undefined) return fail('deliver_by_over_standing', '9-06', 'an order over a standing step carries no deliver_by (5.4 C8)');
      if (p.cap !== undefined) { // a session (5.5-06): the standing step says which ways of settling it takes (5.5-08)
        if (a.settles === undefined) return fail('standing_takes_no_session', '9-06', 'the standing step states no settles: it takes no session order (5.5-08)');
        if (!a.settles.includes(p.settles[0])) return fail('settles_not_offered', '9-06', `the standing step takes no session that settles ${p.settles[0]} (5.5-08)`);
      }
    } else if (!priced) return fail('bad_order_form', '9-06', 'only an order over a standing step with no unit price carries no price (5.4 C4)');
  }

  // ---- 9-07: the receiver's own record ----
  // A fact the record must show: a receiver that does not give it has not checked it; a third party relies on the record.
  const shown = (name, want) => (record[name] === undefined ? (receiver ? 'no_record' : skip('9-07')) : record[name] === want ? null : 'refused');
  const recordFails = (name, want, code, detail) => {
    const state = shown(name, want);
    if (state === 'no_record') return fail('no_record', '9-07', `the receiver's record does not say: ${name}`);
    return state === 'refused' ? fail(code, '9-07', detail) : null;
  };
  // DRAFT, version 1 (7-19): a business does not build on a step it refused. The receiver's record holds this signer's
  // refusal note, with a code whose word is final, for the step that this step answers (`answeredRefused`): the seller's
  // deliver over an accept it refused for good, the buyer's confirm over a deliver it refused, an accept of a quote
  // that its accepter refused. A record that holds no such note leaves the fact out: it is no fact every record shows.
  if (v1 && a !== null && record.answeredRefused === true) return fail('answered_refused', '9-07', 'the step answers a step that its own signer refused for good, by a refusal note that the receiver holds (7-19)');
  // 8.1-04: a step that starts a deal (a first step, or an order or offer over a standing step) carries a new deal.
  if (p.kind !== 'standing' && (a === null || a.kind === 'standing')) {
    const bad = recordFails('dealHeld', false, 'deal_reused', 'the receiver already holds this deal (8.1-04)');
    if (bad) return bad;
  }
  // DRAFT, version 1 (8.3-05): a decline that the receiver got ended the deal. The receiver takes no later step of it.
  if (v1 && a !== null && a.kind !== 'standing') {
    const bad = recordFails('dealDeclined', false, 'deal_declined', 'a decline that the receiver got ended this deal (8.3-05)');
    if (bad) return bad;
  }
  // 12-13: one rail_ref serves one deal.
  if (p.kind === 'order' && p.rail_ref !== undefined) {
    const bad = recordFails('railRefHeld', false, 'rail_ref_reused', 'the receiver holds this rail_ref for another deal (12-13)');
    if (bad) return bad;
  }
  /** A deliver against the agreed terms: one deliver in a deal, or the statement of one period in a session (8.7, 12-10). */
  const deliverFails = async () => {
    // The agreed terms (8.3-02) are in the order the deliver answers, or in the step its accept names.
    let agreed = a;
    if (a.kind === 'accept') {
      if (record.agreed === undefined) return receiver ? fail('no_record', '9-07', 'the receiver\'s record does not hold the step with the agreed terms: agreed (8.3-02)') : skip('9-07');
      try { agreed = readHeld(record.agreed, version); } catch (e) { return fail('no_record', '9-07', `what the record holds as the step with the agreed terms: ${e.message}`); }
      if ((await stepDigestOf(record.agreed, subtle)) !== a.answers) return fail('no_record', '9-07', 'the step the record holds as the agreed terms is not the one the accept names (8.3-02)');
    }
    const states = p.period_start !== undefined; // the period members come all or none (5.4 C9)
    if (agreed.kind !== 'order' || agreed.cap === undefined) {
      if (states) return fail('statement_outside_session', '9-07', 'the deal is no session, and the deliver states a period (5.4 C9)');
      // DRAFT, version 1 (8.7-07): a purchase by quantity (an order with `quantity`, C4) may be delivered in parts.
      const whole = v1 && agreed.kind === 'order' ? agreed.quantity : undefined;
      if (p.quantity !== undefined && whole === undefined) return fail('quantity_not_agreed', '9-07', 'the deliver states a quantity, and the agreed terms carry none (8.7-07)');
      if (whole === undefined) return recordFails('otherDeliver', false, 'second_deliver', 'the deal already holds a deliver (8.7-01)');
      // A part above the whole agreed quantity is over it with any record: it needs none, and the same bytes never pass.
      if (p.quantity !== undefined && quantityUnits(p.quantity) > quantityUnits(whole)) return fail('delivered_over', '9-07', 'the deliver states more than the agreed quantity (8.7-07)');
      // What the delivers that the deal holds state together (`delivered`): a receiver that does not give it has not checked it.
      const held = record.delivered;
      if (held === undefined) return receiver ? fail('no_record', '9-07', 'the receiver\'s record does not say: delivered') : skip('9-07');
      if (!isQuantity(held)) return fail('no_record', '9-07', 'what the record holds as delivered is no quantity of six decimals (5.1-06)');
      if (quantityUnits(held) >= quantityUnits(whole)) return fail('second_deliver', '9-07', 'the delivers that the deal holds state the agreed quantity already, or one of them was the last (8.7-07)');
      if (p.quantity !== undefined && quantityUnits(held) + quantityUnits(p.quantity) > quantityUnits(whole)) return fail('delivered_over', '9-07', 'with this deliver the delivered quantity is above the agreed quantity (8.7-07)');
      return null;
    }
    // A session: each deliver is the statement of one period.
    if (!states) return fail('statement_missing', '9-07', 'the deal is a session, and the deliver states no period (12-10)');
    if (p.unit !== agreed.unit || p.unit_price !== agreed.unit_price || p.currency !== agreed.currency) return fail('statement_not_as_agreed', '9-07', 'the statement\'s unit, unit_price or currency is not the agreement\'s (12-10)');
    if (p.period_end > agreed.until) return fail('period_after_until', '9-07', 'the period ends after the order\'s until (8.3-06)');
    if (p.period_end > receivedAt) return fail('period_not_ended', '9-07', 'the period had not ended when the statement was received (12-10)');
    if (minor(p.total) > minor(agreed.cap)) return fail('over_cap', '9-07', 'the session\'s total is above its cap (8.3-06)');
    const s = record.session;
    if (s === undefined) return receiver ? fail('no_record', '9-07', 'the receiver\'s record does not say: session') : skip('9-07');
    if (!isObject(s) || !Number.isSafeInteger(s.agreedAt) || s.lastStatement === undefined) return fail('no_record', '9-07', 'the record\'s session does not say agreedAt and lastStatement (null before the first statement)');
    let last = null;
    if (s.lastStatement !== null) {
      try { last = readHeld(s.lastStatement, version); } catch (e) { return fail('no_record', '9-07', `what the record holds as the last statement: ${e.message}`); }
      // A well-formed step that states a period is a statement: a deliver, with every member of its period (5.4 C9).
      if (last.deal !== p.deal || last.period_end === undefined) return fail('no_record', '9-07', 'what the record holds as the last statement is no statement of this deal');
    }
    if (last === null && p.period_start < s.agreedAt) return fail('period_before_agreement', '9-07', 'the period starts before the agreement (12-10)');
    if (last !== null && p.period_start < last.period_end) return fail('period_overlap', '9-07', 'the period starts before the end of the last statement\'s period (12-10)');
    if (minor(p.total) !== (last === null ? 0n : minor(last.total)) + minor(p.amount)) return fail('total_mismatch', '9-07', 'total is not the last statement\'s total plus this amount (12-10)');
    return null;
  };
  /** The step a deliver names made the deal's agreement (8.7-01, 8.3-01), as far as its receiver can hold it. */
  const agreementFails = async () => {
    if (a.kind === 'accept') {
      // The buyer's own accept reached the seller, not the buyer: the deliver is the seller's statement that it made
      // the agreement. An accept the buyer GOT made it or not in the buyer's own record (8.3-03).
      if (oneParty(a.from, p.to)) return null;
      return recordFails('madeAgreement', true, 'not_the_agreement', 'the accept a deliver names did not make the deal\'s agreement (8.7-01)');
    }
    // An order: 9-06 held that it is from the deliver's `to`, so it is the receiver's own. It makes the agreement only
    // over a standing step (8.3-01 (b)); the deliver is the seller's statement that the order reached it in time.
    if (a.answers === undefined) return fail('not_the_agreement', '9-07', 'the order a deliver names answers no step: it is a proposal, and an accept makes its agreement (8.3-01)');
    if (record.standing === undefined) return receiver ? fail('no_record', '9-07', 'the receiver\'s record does not hold the step its own order answers: standing (8.3-01)') : skip('9-07');
    let over;
    try { over = readHeld(record.standing, version); } catch (e) { return fail('no_record', '9-07', `what the record holds as the step the order answers: ${e.message}`); }
    if ((await stepDigestOf(record.standing, subtle)) !== a.answers) return fail('no_record', '9-07', 'the step the record holds as the standing step is not the one the order names (8.3-01)');
    if (over.kind !== 'standing') return fail('not_the_agreement', '9-07', 'the order a deliver names answers no standing step: it is a proposal, and an accept makes its agreement (8.3-01)');
    return null;
  };
  if (a !== null) {
    // The answered step is the receiver's own. A third party reads it from the step: its receiver is `to` (9-07).
    const ownAnswered = receiver ? own.includes(a.from) : a.from === p.to;
    let bad = null;
    if (a.kind === 'standing') {
      if (p.kind === 'order' && a.status !== undefined && ownAnswered) bad = recordFails('standingInForce', true, 'standing_not_in_force', 'no status list of the seller that shows 0x00 was in force when the order was received (10-05)');
      if (!bad && v1 && ownAnswered) bad = recordFails('answeredSignerValid', true, 'answered_signer_cancelled', 'the key or the permit that signed the receiver\'s standing step was not valid when this step was received');
    } else if (p.kind === 'deliver') {
      bad = await agreementFails();
      if (!bad) bad = await deliverFails();
    } else if (p.kind === 'confirm') {
      bad = recordFails('otherConfirm', false, 'second_confirm', 'the deliver already holds a confirm (8.7-02)');
    } else if (p.kind !== 'decline' && ownAnswered && PROPOSALS.includes(a.kind)) {
      // 8.2-02 says when a PROPOSAL is open. A request has no such rule: 9-06 holds its `until`, 9-10 a sealed round.
      bad = recordFails('answeredOpen', true, 'answered_closed', 'the receiver\'s own proposal was closed when this step was received (8.2-02, 8.2-03)');
      if (!bad && v1) bad = recordFails('answeredSignerValid', true, 'answered_signer_cancelled', 'the key or the permit that signed the receiver\'s own proposal was not valid when this step was received');
    }
    if (bad) return bad;
  }

  // ---- 9-08: the terms document ----
  if (terms === undefined && p.terms !== undefined) skip('9-08');
  if (terms !== undefined && p.terms !== undefined) {
    if ((await termsDigestOf(terms, subtle)) !== p.terms.digest) return fail('terms_mismatch', '9-08', 'the document the checker holds does not have the digest `terms.digest`');
    if (p.terms_form === 'obt-text-1') {
      const clean = cleanText(terms);
      if (clean === null || !sameBytes(clean, terms)) return fail('terms_not_clean', '9-08', 'the document names obt-text-1 and is not its own clean form (Annex C)');
    }
  }

  // ---- 9-10: a sealed round ----
  const call = a !== null && a.kind === 'request' && a.sealed_until !== undefined ? a : null;
  if (p.kind === 'sealed') {
    if (!(receivedAt < call.sealed_until)) return fail('sealed_late', '9-10', 'the sealed step was received at or after the close (11-02)');
    // DRAFT, version 1: one sealed step in a deal. With more, a business could hold a ladder of sealed terms and
    // open the one that fits after it saw another's. 9-10 is never a row not made (9-12): a checker that does not say
    // the fact, the receiver or a third party, gets `no_record`, as one that does not hold the sealed step of a round.
    if (v1 && record.otherSealed === undefined) return fail('no_record', '9-10', 'the checker does not say if the deal already holds a sealed step: otherSealed (11-03)');
    if (v1 && record.otherSealed !== false) return fail('second_sealed', '9-10', 'the deal already holds a sealed step (11-03)');
  }
  if (p.kind === 'quote' || p.kind === 'offer') {
    if (call === null) {
      if (p.salt !== undefined) return fail('salt_outside_round', '9-10', 'a salt is only in a step that opens a sealed step (5.4 C7)');
    } else {
      if (record.sealed === undefined) return fail('no_record', '9-10', 'the checker does not hold the sealed step that counts in the round (11-03)');
      let sealedStep;
      try { sealedStep = readHeld(record.sealed, version); } catch (e) { return fail('not_in_round', '9-10', `the sealed step the checker holds: ${e.message}`); }
      const { seal } = sealedStep;
      // DRAFT, version 1: an opening of the sealed step that counts, received before the close, has its own code. The
      // same bytes pass from the close on (11-04), so the refusal is not final (Part 4 6-06). Every other step that is
      // not in the round stays `not_in_round`: no later clock makes it pass.
      if (v1 && p.salt !== undefined && seal === digest && receivedAt < call.sealed_until) return fail('opened_early', '9-10', 'the step opens the sealed step that counts, and it was received before the close (11-04)');
      const inWindow = receivedAt >= call.sealed_until && receivedAt < call.until;
      if (p.salt === undefined || seal !== digest || !inWindow) return fail('not_in_round', '9-10', 'the step does not open the sealed step that counts, after the close and before the end of the round (11-04)');
    }
  }

  // DRAFT, version 1 (8.9-04): a checker refuses no step for its `follows`. It says whether its record holds the
  // agreement that `follows` names with the receiver as a party: only `true` of the record says that it does.
  const follows = p.follows === undefined ? {} : { followsHeld: record.followsHeld === true };
  return { ok: true, code: 'ok', version, digest, payload: p, ...follows, complete: notChecked.length === 0, notChecked };
}
