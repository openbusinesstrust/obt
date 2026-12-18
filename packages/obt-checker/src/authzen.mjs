// DRAFT, version 1. The mandate check as an AuthZEN decision point (OBT Part 2 clause 11.4): how a request of the
// AuthZEN Authorization API 1.0 names the step to check, and how the check's answer becomes an AuthZEN decision, with
// the AuthZEN Access Request and Approval Profile (draft 1) for an `ask`. It reads no network and no log, and holds
// no key. The decision point that uses it runs the check itself (./mandate), writes the log (11.3), finds and checks
// the approval record (./approval), and gives this module what they answered. So one request gives one answer
// (11-09), whoever asks.
//
// readAuthzenRequest(body, { assigner, subtle? }) answers (`assigner`: the `assigner` of the mandate version in force,
// the business's Business Key digest; a call without one is a TypeError):
//   { ok: false, code: 'bad_request', detail }   the body is no request this binding takes: no object; `evaluations`
//                                                that is no list of objects; `options` that is no object; an
//                                                `evaluations_semantic` other than `execute_all` and
//                                                `deny_on_first_deny` (`permit_on_first_permit` asks about
//                                                alternatives, and a check holds each step: 11.4-09); or an
//                                                evaluation with no `subject`, `action` or `resource` after the
//                                                defaults: HTTP 400 (11.4-08)
//   { ok: true, many, semantic, evaluations }    `many`: the body has a list of evaluations that is not empty, so the
//                                                answer is a list too. `semantic`: `execute_all` (when none is given)
//                                                or `deny_on_first_deny`. `evaluations`: one for each evaluation, in
//                                                order, after the top-level defaults are applied as the API says (an
//                                                evaluation's own `subject`, `action`, `resource` or `context` takes
//                                                the place of the default):
//     { ok: true, code: 'ok', step, signingInput, members, signer, approvalId }
//         step         the step digest that this reader computed from the signing input (Part 11 OBT-TRM-6.2-01)
//         members      the step's members as one flat object, held to Part 11 9-01 and 9-02: the check's
//                      `question.step`
//         signer       'own' or the permit digest: the signer the step names (signerOf of ./mandate), as the check
//                      takes it
//         approvalId   null when the request names no approval (`context.approval`); else its `id`
//     { ok: false, code, detail }  code one of (11.4-02, 11.4-08):
//         bad_evaluation   a `subject`, `action` or `resource` not in the form of 11.4-02, a `context` that is no
//                          object, or a `context.approval` that is no object with an `id` that is a text
//         not_a_step       a signing input that is not the header and payload of a step that meets Part 11 9-01 and
//                          9-02 (a version 0 step with a member of version 1 included)
//         wrong_business   a step whose `from` is not `assigner`: no step of this business
//         wrong_step       a `resource.id` that is not the digest of the signing input
//         wrong_signer     a `subject.id` that is not the signer the step names
//         wrong_action     an `action.name` that is not `obt:sign`
//
// stepFreshAt(members, at): true when the step's `iat` is within 300 seconds of `at`, the time of a check that would
// run (11.4-04): a step checked later than that is a `fact_mismatch` when it is signed (11.3-08 (5)).
//
// closingTimeOf(members, answered, ended = null): the step's closing time (11.4-07), a NumericDate or null.
// `answered`: the members of the step it answers, from the steps the business keeps (11.3-01), or null for a step that
// answers none. `ended`: when the business's record shows that the proposal it answers closed before its `until`
// (Part 11 OBT-TRM-8.2-02), that time; else null. A TypeError when the closing time needs the step it answers and
// `answered` is null.
//
// authzenDecisionOf(outcome) answers the decision ({ decision, context }) of 11.4-04 to 11.4-07, from:
//   answer, because, consent   the answer of the step's `checked` entry under the version in force (checkMandateStep of
//                              ./mandate); `consent` for an `ask` only
//   step, mandate              the step digest and the mandate digest of that entry (11.3-03)
//   entry                      `sha256:` and the base64url of the SHA-256 of the bytes of that entry: `evaluation_id`
//   at                         that entry's `at`: the time of the check (11-15)
//   now                        the time of this evaluation by the software's clock, not before `at`: the same as `at`
//                              when this evaluation ran the check, later when it answers from an earlier entry. It is
//                              `evaluated_at`: [32] reads it as the time the decision was made
//   closes                     the step's closing time (closingTimeOf), or the end of its hold when that is earlier
//                              (11.4-07); null when it has neither
//   lapsed                     true when the record holds a `lapsed` entry for the step (11.3-04)
//   approval                   null when the request names none; else { id, result, time? }: `result` is what the
//                              decision point found for that id (11.4-06): 'not_found', 'other_step',
//                              'other_approver', 'fails' or 'ok', and `time` the approval object's `time` when it is 'ok'
//   endpoint                   the software's own access request endpoint, an https URL, when it offers one for this
//                              step: never for a step that the software has signed (11.4-05); without one no
//                              decision holds an `access_request` [32]
// An outcome that is not in that form is a TypeError: the decision point has a fault, and gives no decision.
//
// What it does not do, and why: it reads no `context` member but `approval.id`, and no time, amount or fact from the
// request (11.4-03): the decision point reads them from its own record. It makes no decision for a request that it
// cannot read (11.4-08): an error is no `false` that a reader could take as a check's `no`.
import { parseIJson } from './iJson.mjs';
import { b64urlToBytes } from './index.mjs';
import { stepClaimsOf, stepDigestOf, version1OnlyOf, STEP_TYPS, IAT_TOLERANCE } from './step.mjs';
import { signerOf, MANDATE_OWN, checkMandateStep, inWindowOf, mandateDigestOf } from './mandate.mjs';
import { failuresOfRules } from './obtClaim.mjs';
import { readRecordParts, readEntry, recordWalker, questionOf, approverOf, TOTALS, constraintsOf } from './mandateRecord.mjs';
import { subtleOf } from './webCrypto.mjs';

export const AUTHZEN_SUBJECT_TYPE = 'obt_signer';
export const AUTHZEN_RESOURCE_TYPE = 'obt_step';
export const AUTHZEN_ACTION = 'obt:sign';
/** The semantics of a list this binding takes (11.4-09): not `permit_on_first_permit`. */
export const AUTHZEN_SEMANTICS = Object.freeze(['execute_all', 'deny_on_first_deny']);
export const AUTHZEN_EVALUATION_CODES = Object.freeze(['ok', 'bad_evaluation', 'not_a_step', 'wrong_business', 'wrong_step', 'wrong_signer', 'wrong_action']);
/**
 * The codes of an evaluation that gets no decision (11.4-08): the reader's own, and those of the decision point. What
 * the PEP does: fix the request (`bad_evaluation`, `wrong_*`), make the step again (`not_a_step`, `step_stale`,
 * `step_closed`, `bad_entry`: an entry of the record for the step is set aside, 11.3-12, so it is never signed), or
 * send the same evaluation again once the software keeps the step it answers (`answered_unknown`) or once no entry that
 * the decision point cannot read is in the window of a total the check reads (`total_unknown`). Each is a 400: a 500
 * is a fault, and writes nothing.
 */
export const AUTHZEN_ERROR_CODES = Object.freeze(['bad_evaluation', 'not_a_step', 'wrong_business', 'wrong_step', 'wrong_signer', 'wrong_action', 'step_stale', 'step_closed', 'answered_unknown', 'bad_entry', 'total_unknown']);
/** The most evaluations in one request (11.4-08): each is checked in turn, under one write of the record (11.4-09). */
export const AUTHZEN_MAX_EVALUATIONS = 64;
/** The longest signing input (11.4-08): the longest text of `not_sent` (11.3-06), where a step checked and not sent goes. */
export const AUTHZEN_MAX_SIGNING_INPUT = 65536;
export const AUTHZEN_REASONS = Object.freeze(['approval_required', 'step_closed', 'policy_denied', 'approval_expired', 'out_of_scope', 'approval_unverifiable']);
export const AUTHZEN_APPROVAL_RESULTS = Object.freeze(['ok', 'not_found', 'other_step', 'other_approver', 'fails']);
/** The last second a NumericDate of OBT can name (Part 11 OBT-TRM-5.1-04): the end of a step that has none (11.4-07). */
export const NO_CLOSING_TIME = '9999-12-31T23:59:59Z';

const MAX_TIME = 253402300799;
const DIGEST = /^sha256:[A-Za-z0-9_-]{43}$/;
const KEY_DIGEST = /^obt-key:sha256:[A-Za-z0-9_-]{43}$/;
const isTime = (t) => Number.isSafeInteger(t) && t >= 0 && t <= MAX_TIME;
/** The kinds that follow an agreement (Part 11 OBT-TRM-8.7-01, 8.7-02): they answer no proposal, so no `until` closes them. */
/** The kinds that the `until` of the step they answer does not close (Part 11 OBT-TRM-9-06): a `decline` (8.3-05; the
 * one a software signs on silence, Part 2 11-02, comes after that step closed), a `deliver` and a `confirm` (8.7). */
const AFTER_UNTIL = Object.freeze(['decline', 'deliver', 'confirm']);
/** The members of a record entry that the decision point writes itself: a fact gathered names none of them. */
const ENTRY_MEMBERS = Object.freeze(['seq', 'prev', 'at', 'event', 'step']);
/** The steps that 8.2-02 can close before their `until`. A standing step is a proposal too (Part 11 clause 3), but it is open to any number of orders until its own `until` (8.2-04). */
const CLOSED_BY_ANSWER = Object.freeze(['quote', 'offer', 'order']);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => Object.hasOwn(o, k);
const refused = (code, detail) => ({ ok: false, code, detail });

/** A NumericDate (Part 11 OBT-TRM-5.1-04) in the form of RFC 3339 that 11.4-04 gives: UTC, to the second, `Z`. */
export function rfc3339Of(time) {
  if (!Number.isSafeInteger(time) || time < 0 || time > MAX_TIME) throw new TypeError('a time is a NumericDate from 0 to 253402300799');
  return new Date(time * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const jsonOf = (part) => { try { return parseIJson(strictText.decode(b64urlToBytes(part))); } catch { return undefined; } };

/**
 * The members of the step a signing input holds, held to Part 11 9-01 and 9-02 as checkStep holds a step (./step): a
 * header of exactly `alg` ES256 and a step's `typ`; a payload that the step rules take; for a version 0 step, no member
 * of version 1. Else null. A step that fails them is no step: a check of it would put in the record a text that the
 * replay refuses (11.3-08 (4)).
 */
function membersOfSigningInput(signingInput) {
  const parts = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(signingInput);
  if (!parts || parts[1].length % 4 === 1 || parts[2].length % 4 === 1) return null;
  const header = jsonOf(parts[1]);
  const payload = jsonOf(parts[2]);
  if (!isObject(header) || !isObject(payload)) return null;
  if (Object.keys(header).sort().join(',') !== 'alg,typ' || header.alg !== 'ES256' || typeof header.typ !== 'string' || !own(STEP_TYPS, header.typ)) return null;
  const read = stepClaimsOf(payload);
  if (!read.ok) return null;
  if (STEP_TYPS[header.typ] < 1 && version1OnlyOf(read.claims) !== null) return null;
  return read.claims;
}

async function readOne(e, assigner, subtle) {
  const { subject, action, resource, context } = e;
  if (!isObject(subject) || subject.type !== AUTHZEN_SUBJECT_TYPE || typeof subject.id !== 'string') return refused('bad_evaluation', `subject is { type: '${AUTHZEN_SUBJECT_TYPE}', id: <the signer> }`);
  if (!isObject(action) || typeof action.name !== 'string') return refused('bad_evaluation', 'action is { name: <text> }');
  if (!isObject(resource) || resource.type !== AUTHZEN_RESOURCE_TYPE || typeof resource.id !== 'string' || !isObject(resource.properties) || typeof resource.properties.signing_input !== 'string') {
    return refused('bad_evaluation', `resource is { type: '${AUTHZEN_RESOURCE_TYPE}', id: <the step digest>, properties: { signing_input: <text> } }`);
  }
  if (context !== undefined && !isObject(context)) return refused('bad_evaluation', 'context is an object');
  if (isObject(context) && own(context, 'approval') && !(isObject(context.approval) && typeof context.approval.id === 'string')) return refused('bad_evaluation', 'context.approval is an object with an id that is a text [32]');
  const signingInput = resource.properties.signing_input;
  if (signingInput.length > AUTHZEN_MAX_SIGNING_INPUT) return refused('not_a_step', `the signing input is longer than ${AUTHZEN_MAX_SIGNING_INPUT} characters, which no export holds (11.3-06)`);
  const members = membersOfSigningInput(signingInput);
  if (members === null) return refused('not_a_step', 'the signing input is not the header and payload of a step that meets Part 11 9-01 and 9-02');
  let signer;
  try { signer = signerOf(members); } catch { return refused('not_a_step', 'the step\'s `permit` is no permit digest'); }
  if (members.from !== assigner) return refused('wrong_business', 'the step\'s from is not the assigner of the mandate in force');
  // The digest of the signing input itself: stepDigestOf reads a compact JWS up to its last `.`, so the `.` added here
  // makes it read the whole signing input, and nothing else.
  const step = await stepDigestOf(`${signingInput}.`, subtle);
  if (resource.id !== step) return refused('wrong_step', `resource.id is not the digest of the signing input, ${step} (11-04)`);
  const signerId = signer === 'own' ? MANDATE_OWN : signer;
  if (subject.id !== signerId) return refused('wrong_signer', `subject.id is not ${signerId}, the signer the step names (11.2-17)`);
  if (action.name !== AUTHZEN_ACTION) return refused('wrong_action', `action.name is not ${AUTHZEN_ACTION} (11.2-16)`);
  const approvalId = isObject(context) && own(context, 'approval') ? context.approval.id : null;
  return { ok: true, code: 'ok', step, signingInput, members, signer, approvalId };
}

/** OBT-PMT-11.4-02 and 11.4-08: a request of the AuthZEN Authorization API 1.0, one evaluation or a list. */
export async function readAuthzenRequest(body, { assigner, subtle = subtleOf() } = {}) {
  if (typeof assigner !== 'string' || !KEY_DIGEST.test(assigner)) throw new TypeError('assigner is the key digest of the business: the assigner of the mandate version in force');
  if (!isObject(body)) return refused('bad_request', 'the request is no JSON object');
  let semantic = 'execute_all';
  if (own(body, 'options')) {
    if (!isObject(body.options)) return refused('bad_request', 'options is an object');
    if (own(body.options, 'evaluations_semantic')) {
      semantic = body.options.evaluations_semantic;
      if (!AUTHZEN_SEMANTICS.includes(semantic)) return refused('bad_request', `options.evaluations_semantic is one of ${AUTHZEN_SEMANTICS.join(', ')} (11.4-09)`);
    }
  }
  if (own(body, 'evaluations') && !(Array.isArray(body.evaluations) && body.evaluations.every(isObject))) return refused('bad_request', 'evaluations is a list of objects');
  if (own(body, 'evaluations') && body.evaluations.length > AUTHZEN_MAX_EVALUATIONS) return refused('bad_request', `evaluations holds at most ${AUTHZEN_MAX_EVALUATIONS} evaluations (11.4-08)`);
  // A list that is not there, or empty, is the request of one evaluation (the API says so).
  const many = Array.isArray(body.evaluations) && body.evaluations.length > 0;
  const pick = (e, k) => (own(e, k) ? e[k] : body[k]);
  const read = (many ? body.evaluations : [{}]).map((e) => ({ subject: pick(e, 'subject'), action: pick(e, 'action'), resource: pick(e, 'resource'), context: pick(e, 'context') }));
  // The API: `subject`, `action` and `resource` are required, so a key an evaluation leaves out is given at the top.
  if (read.some((e) => e.subject === undefined || e.action === undefined || e.resource === undefined)) return refused('bad_request', 'each evaluation has a subject, an action and a resource, its own or the top-level one');
  const evaluations = [];
  for (const e of read) evaluations.push(await readOne(e, assigner, subtle));
  return { ok: true, many, semantic, evaluations };
}

/** OBT-PMT-11.4-04: whether a step may be checked at `at`: its `iat` is within 300 seconds of it (11.3-08 (5)). */
export function stepFreshAt(members, at) {
  if (!isObject(members) || !isTime(members.iat)) throw new TypeError('members are the members of a step, with its iat');
  if (!isTime(at)) throw new TypeError('at is a NumericDate');
  return Math.abs(members.iat - at) <= IAT_TOLERANCE;
}

/**
 * OBT-PMT-11.4-07: a step's closing time, the earliest of its own `until` and, for a step that answers a proposal of
 * the other side, when that proposal closes: its `until` (11-02); for a sealed call, its `sealed_until`, as a step that
 * answers one is signed before the sealed step that counts only before that time (Part 11 OBT-TRM-11-02, 11-03); and
 * `ended`, when the record shows that a `quote`, an `offer` or an `order` it answers closed sooner (8.2-02): `ended` is
 * not read for any other step it answers, as a standing step closes at its `until` only (8.2-04). The end of the step's
 * hold is not read here: `decideAuthzen` gives the earlier of the two as `closes`. A `decline`, a `deliver` and a `confirm` may come after the
 * step they answer closed (Part 11 OBT-TRM-9-06): a `decline` is what a software signs on silence (Part 2 11-02), and a
 * `deliver` and a `confirm` follow an agreement (8.7-01, 8.7-02). Null when none of these is there.
 */
export function closingTimeOf(members, answered, ended = null) {
  if (!isObject(members) || typeof members.kind !== 'string') throw new TypeError('members are the members of a step');
  if (ended !== null && !isTime(ended)) throw new TypeError('ended is a NumericDate, or null');
  const times = [];
  if (members.until !== undefined) times.push(members.until);
  if (!AFTER_UNTIL.includes(members.kind) && members.answers !== undefined) {
    if (!isObject(answered)) throw new TypeError('the closing time of a step that answers another needs the step it answers (11.3-01)');
    const t = answered.sealed_until !== undefined ? answered.sealed_until : answered.until;
    if (t !== undefined) times.push(t);
    // Only an answer or a later step closes a quote, an offer or an order (8.2-02); a standing step closes at its
    // `until` alone (8.2-04), and no other step is closed by an answer.
    if (ended !== null && CLOSED_BY_ANSWER.includes(answered.kind)) times.push(ended);
  }
  if (!times.every(isTime)) throw new TypeError('an until is a NumericDate');
  return times.length === 0 ? null : Math.min(...times);
}

function outcomeProblem(o) {
  if (!isObject(o)) return 'an outcome is an object';
  if (!['yes', 'no', 'ask'].includes(o.answer)) return 'answer is yes, no or ask';
  if (!Array.isArray(o.because) || !o.because.every((b) => typeof b === 'string')) return 'because is a list of names';
  if (o.answer === 'ask' ? !(Array.isArray(o.consent) && o.consent.length > 0 && o.consent.every((c) => typeof c === 'string')) : o.consent !== undefined) return 'consent is a list of approvers for an ask, and absent otherwise';
  if (typeof o.step !== 'string' || !DIGEST.test(o.step)) return 'step is a step digest';
  if (typeof o.mandate !== 'string' || !o.mandate.startsWith('obt-mandate:sha256:')) return 'mandate is a mandate digest';
  if (typeof o.entry !== 'string' || !DIGEST.test(o.entry)) return 'entry is the digest of the bytes of the checked entry';
  if (!isTime(o.at)) return 'at is a NumericDate';
  if (!isTime(o.now) || o.now < o.at) return 'now is a NumericDate, not before at';
  if (o.closes !== null && !isTime(o.closes)) return 'closes is a NumericDate, or null';
  if (typeof o.lapsed !== 'boolean') return 'lapsed is true or false';
  if (o.approval !== null) {
    if (!isObject(o.approval) || typeof o.approval.id !== 'string' || !AUTHZEN_APPROVAL_RESULTS.includes(o.approval.result)) return 'approval is null, or { id, result }';
    if (o.approval.result === 'ok' && !isTime(o.approval.time)) return 'an approval found ok has its time';
  }
  if (o.endpoint !== undefined && (typeof o.endpoint !== 'string' || !o.endpoint.startsWith('https://'))) return 'endpoint is an https URL';
  return null;
}

/** OBT-PMT-11.4-04 to 11.4-07: the decision for one evaluation that the check answered. */
export function authzenDecisionOf(outcome) {
  const why = outcomeProblem(outcome);
  if (why) throw new TypeError(why);
  const { answer, because, consent, step, mandate, entry, at, now, closes, lapsed, approval, endpoint } = outcome;
  const obt = { step, mandate, answer, because: [...because], ...(answer === 'ask' ? { consent: [...consent] } : {}) };
  // evaluation_id names the check (its entry): every evaluation of the step answered from that entry is the same
  // evaluation [32]. evaluated_at is when this decision was made [32], which reads the approval, the close and a lapse
  // anew: the new decision at enforcement time that [32] asks for.
  const base = { evaluation_id: entry, evaluated_at: rfc3339Of(now), obt };
  // [32]: a requestable denial expires AT `expires_at`; an approval is valid THROUGH `approved_until`. A step is open
  // before its closing time and closed at it (Part 11 OBT-TRM-5.3-23): so the hint expires at it, and the approval is
  // valid through the second before it.
  const accessRequest = () => (endpoint === undefined ? {} : { access_request: { expires_at: closes === null ? NO_CLOSING_TIME : rfc3339Of(closes), endpoint } });
  // A re-evaluation (the request names an approval) says what the asker does next ([32]); a first evaluation does not.
  const deny = (reason, next) => ({ decision: false, context: { ...base, reason, ...(approval !== null ? { next_action: next } : {}) } });
  if (answer === 'no') return deny('policy_denied', 'none');
  // A lapsed step is never signed (11.3-04): it is closed, whatever its answer. A `yes` reads the lapse alone: the
  // decision point lapses each step not signed that closed before it decides (11.4-07), so a `yes` past its closing
  // time is `true` only for a step it signed. An `ask` reads the closing time too, at the time of this evaluation.
  if (answer === 'yes') return lapsed ? deny(approval === null ? 'step_closed' : 'approval_expired', 'none') : { decision: true, context: base };
  const closed = lapsed || (closes !== null && now >= closes);
  if (approval === null) {
    if (closed) return deny('step_closed');
    return { decision: false, context: { ...base, reason: 'approval_required', ...accessRequest() } };
  }
  if (approval.result === 'not_found') return deny('approval_unverifiable', 'none');
  if (closed) return deny('approval_expired', 'none');
  // [32]: `request` with no `access_request` is `none` to a PEP, so without an endpoint the decision says `none`.
  if (approval.result === 'other_step' || approval.result === 'other_approver') return { decision: false, context: { ...base, reason: 'out_of_scope', next_action: endpoint === undefined ? 'none' : 'request', ...accessRequest() } };
  if (approval.result === 'fails') return deny('approval_unverifiable', 'none');
  return { decision: true, context: { ...base, approval: { id: approval.id, approved_at: rfc3339Of(approval.time), approved_until: closes === null ? NO_CLOSING_TIME : rfc3339Of(closes - 1) } } };
}

/**
 * The request of one evaluation of 11.4-02 for a step, as a PEP sends it: from the signing input alone, so a PEP
 * computes no digest and names no signer of its own. `approval`: the approval digest of 11.4-06, when the PEP asks
 * again with an approval. A signing input that is not that of a step is a TypeError.
 */
export async function authzenRequestOf(signingInput, { approval, subtle = subtleOf() } = {}) {
  if (typeof signingInput !== 'string' || signingInput.length > AUTHZEN_MAX_SIGNING_INPUT) throw new TypeError('the signing input is a text of at most 65536 characters');
  const members = membersOfSigningInput(signingInput);
  if (members === null) throw new TypeError('the signing input is not the header and payload of a step that meets Part 11 9-01 and 9-02');
  if (approval !== undefined && (typeof approval !== 'string' || !DIGEST.test(approval))) throw new TypeError('approval is an approval digest');
  const signer = signerOf(members);
  return {
    subject: { type: AUTHZEN_SUBJECT_TYPE, id: signer === 'own' ? MANDATE_OWN : signer },
    action: { name: AUTHZEN_ACTION },
    resource: { type: AUTHZEN_RESOURCE_TYPE, id: await stepDigestOf(`${signingInput}.`, subtle), properties: { signing_input: signingInput } },
    ...(approval !== undefined ? { context: { approval: { id: approval } } } : {}),
  };
}

/** A fault of the decision point: it answers 500 and writes nothing (11.4-08). */
class Fault extends Error {}

/**
 * OBT-PMT-11.4: the decision point, run on the business's own record. One call answers one request; the call reads
 * the record and writes nothing: it gives the entries to add.
 *
 * state     the business's record in the form of an export (11.3-06), with no entry left out: `mandates` (each
 *           version approved as 11-08 says, from the first: one that waits for 12-13 may be there: it is read from its `mandate` entry on),
 *           `approvals` (the approval records it holds, those the access request service took included), `kept`
 *           (the steps it sent or received, each with its time: from a start, at least those of each deal that an
 *           entry or a held step names), `record` (every entry's text, from entry 1 or from a start, 11.4-12: a
 *           `mandate` entry before the window of every total now and before the first entry of each held step, such
 *           as the `start` of the last answer) and `not_sent` (the signing input of each step checked `yes` or `ask`
 *           and not sent; from a start, those an entry of the record names)
 * body      the request (11.4-02)
 * options   rules      the mandate data rules (the module `@openbusinesstrust/checker/mandate-rules`)
 *           clock      the software's clock: a function that gives a NumericDate. Each entry's `at` is its time when
 *                      the entry is made, never before the `at` of the entry before it (11.3-02)
 *           gather     (members, step) => the facts of a step's first check (11-15), each `{ fact: 'key_check', key,
 *                      result }`, `{ fact: 'quotes', quotes, same_business? }` or `{ fact: 'outside_rule', rule,
 *                      result }`; asked only for a step that has no `checked` entry. Left out: no fact
 *           endpoint   the software's access request endpoint [32], an https URL, when it offers one
 *           sign       true when the caller is the software's own signing (11.4-01): each step decided `true` gets
 *                      its `signed` entry in the same write, and is in `signed`
 * Answers { status, body, append, held, signed, start }:
 *   status 200   body: the response of [31] (`{ decision, context }`, or `{ evaluations }` for a list). An evaluation
 *                that gets no decision is `decision` false with `context.error` { status: 400, code, message } and,
 *                for `step_stale`, `time`, the decision point's time (AUTHZEN_ERROR_CODES)
 *   status 400   body: the error message of [31]: the code, `: ` and a text. A request that 11.4-08 refuses whole
 *                (`bad_request`), or the one evaluation of a request with no list that gets no decision
 *   status 500   body: an error message. The record cannot be read, or holds no version in force; or the facts
 *                gathered do not fit the step. No decision: the PEP signs nothing, and may ask again
 *   append       the texts of the entries to add, in order. The caller adds them all in one write, and only when its
 *                record still holds exactly the entries of `state` (the `seq` of the first is one more); else it
 *                calls again with the record as it is now. So two calls at the same time never write two checks of
 *                one step, or a fact after a check (11.3-08 (4))
 *   held         the signing input of each step that this call checked `yes` or `ask` and did not sign: the caller
 *                adds it to `not_sent` in the same write
 *   signed       for `sign`: each step to sign, { step, signingInput, at }. In the same write, the caller signs it,
 *                keeps it with time `at` (11.3-01) and takes it out of `not_sent`; then it sends it. A step kept
 *                before it is sent is never a `signed` entry with no kept step (11.3-08 (4))
 *   start        for 200 and 400: the `seq` of the entry from which the next call's state may start (11.4-12), so
 *                that the state stays within the limits of an export (11.3-06) however long the business lives
 * A caller that gives a state, a body or options that are not of this form gets a TypeError.
 *
 * What it does, beyond what the pure functions above do, in this order: (1) it reads the record as the replay reads
 * it (./mandateRecord), so what it writes is what the replay reads; from a start, it checks that the start is before
 * every window and each held step's check; (2) once in each calendar month (UTC) it names the version in force again,
 * a place a later state may start from; it logs `lapsed` for each step checked `yes` or
 * `ask` and not signed that has closed (11.4-07), or whose latest check is under an earlier version and that no
 * check can now pass (11.4-04: its `iat` is more than 300 seconds from now), so that no such step holds an amount in
 * a total (11.2-22); (3) for each evaluation, in order (11.4-09): it reads the step's latest check; when there is none
 * under the version in force, and the step has not lapsed and was not signed, it logs the facts (on the first check
 * only) and the check, at one time, at which the step is fresh and open; it finds the approval (11.4-06); it logs
 * `approved` before a `true` of an `ask`; for `sign`, it logs `signed` after a `true`.
 */
export async function decideAuthzen(state, body, options = {}) {
  const { rules, clock, gather, endpoint, sign = false, subtle = subtleOf() } = options;
  if (!isObject(state) || !['mandates', 'approvals', 'kept', 'record', 'not_sent'].every((k) => Array.isArray(state[k]))) {
    throw new TypeError('state is { mandates, approvals, kept, record, not_sent }: the business\'s record in the form of an export');
  }
  if (!rules || !['checkMandateData', 'checkRecordEntryData', 'checkExportData', 'checkStepClaims'].every((f) => typeof rules[f] === 'function')) throw new TypeError('rules are the mandate data rules');
  if (typeof clock !== 'function') throw new TypeError('clock is a function that gives the software\'s time, a NumericDate');
  if (gather !== undefined && typeof gather !== 'function') throw new TypeError('gather is a function, or left out');
  if (endpoint !== undefined && (typeof endpoint !== 'string' || !endpoint.startsWith('https://'))) throw new TypeError('endpoint is an https URL, or left out');
  if (typeof sign !== 'boolean') throw new TypeError('sign is true or false');
  const fault = (detail) => ({ status: 500, body: detail, append: [], held: [], signed: [] });
  try {
    return await decide(state, body, { rules, clock, gather, endpoint, sign, subtle });
  } catch (e) {
    if (e instanceof Fault) return fault(e.message);
    throw e;
  }
}

async function decide(state, body, { rules, clock, gather, endpoint, sign, subtle }) {
  // (1) The record, read as the replay reads it.
  if (state.record.some((x) => typeof x !== 'string')) throw new Fault('the record leaves out an entry: the decision point reads its whole record');
  // A version that waits (12-13: for a step's entry, or for a second approver) is in no export until its `mandate`
  // entry (11.3-06): the decision point reads the versions that the record put in force.
  const named = new Set();
  for (const text of state.record) {
    let e;
    try { e = parseIJson(text); } catch { continue; } // the read of (1) refuses it
    if (isObject(e) && e.event === 'mandate') named.add(e.mandate);
  }
  // The versions from the first up to the last that an entry names: a record from a start (11.3-06) names none of
  // those before its first entry, and each later version is approved by the one before it (11-08).
  const digests = [];
  for (const b of state.mandates) {
    let bytes = null;
    try { bytes = b64urlToBytes(b); } catch { /* kept: the read of (1) refuses it */ }
    digests.push(bytes === null ? null : await mandateDigestOf(bytes, subtle));
  }
  const lastNamed = digests.reduce((last, d, i) => (d !== null && named.has(d) ? i : last), -1);
  const inForceBytes = state.mandates.filter((_, i) => i <= lastNamed || digests[i] === null);
  const exported = { type: 'obt-mandate-export-1', mandates: inForceBytes, approvals: state.approvals, kept: state.kept, record: state.record, timestamps: [], ...(state.not_sent.length > 0 ? { not_sent: state.not_sent } : {}) };
  const shape = failuresOfRules(() => rules.checkExportData(exported), 'the rules could not be run on the record');
  if (shape.length > 0) throw new Fault(`the record is not in the form of an export (11.3-06): ${shape[0]}`);
  // An approval object that is not base64url is set aside, as one that is not I-JSON (11.4-08): it approves nothing, and
  // a request is not refused whole for it.
  const parts = await readRecordParts(exported, { rules, subtle, unreadApprovals: 'setAside' });
  if (!parts.ok) throw new Fault(`the record cannot be read (${parts.code}): ${parts.detail}`);
  const walk = recordWalker(parts, { subtle });
  // What one step rests on and cannot be read is set aside (11.3-12): the step is never signed, and a total whose window
  // may hold it is unknown. What every step rests on is a fault.
  for (const e of parts.entries) {
    const r = await walk.add(e);
    if (r && !r.ok) throw new Fault(`the record cannot be read (${r.code}): ${r.detail}`);
  }
  const v = walk.inForce;
  if (!v) throw new Fault('no mandate version is in force: the record has no mandate entry');
  // Where the next state may start (11.4-12): the latest `mandate` entry that is before the window of every total at
  // the time of the record's last entry (no later call is earlier) and before the first entry of each held step.
  const nextStart = () => {
    let best = parts.chain.start?.seq ?? 1;
    for (const m of walk.mandateEntries) if (m.seq > best && m.seq <= readCount && m.seq < firstHeld && startsBefore(m.at, readLastAt)) best = m.seq;
    return best;
  };
  // The record as read: the start given holds whether or not the software writes this answer. Its time, its length, and
  // the first entry of each step it holds (a step this answer lapses or signs is still held until the answer is written).
  const readLastAt = parts.chain.lastAt;
  const readCount = parts.chain.count;
  let firstHeld = Infinity;
  for (const d of parts.notSent.keys()) {
    if (walk.signedAt.has(d) || walk.lapsed.has(d)) continue;
    firstHeld = Math.min(firstHeld, walk.firstOf.get(d)?.seq ?? Infinity);
  }
  // A step whose own entries were set aside (11.3-12) is never signed: it lapses as soon as it is held.
  const neverSigned = (d) => walk.broken.has(d) || walk.signedSetAside.has(d) || walk.namedSetAside.has(d);
  // A record from a start (11.4-12): no total that a check can read reaches before the start, and each held step has
  // its check in the record. Else the decision point would decide from less than the whole record. Read at the time of
  // the record's last entry: each check is at that time or later (11.4-13), so no later call finds the start too late.
  const start = parts.chain.start;
  if (start !== null) {
    if (!startsBefore(start.at, parts.chain.lastAt)) throw new Fault(`the record starts at entry ${start.seq}, at ${start.at}: a total of a check at ${parts.chain.lastAt} or later may read entries before it: give the record from an earlier start (11.4-12)`);
    // A step not sent that an approval object names with a version that the record put in force, whose approval record
    // passes 12-07 for that version, and that no entry of the record names: the export holds it so the one touch can
    // be held to 12-12 (11.3-06). 12-13 logs its `signed` or `lapsed` entry before that version's `mandate` entry, and
    // it is not kept, so it lapsed, before the start. Asked for, it is a step this record does not show checked: it
    // gets step_stale or step_closed. A step named only with a version that waits (12-13), or by a record that passes
    // 12-07 for no version, is given as any step: with an entry of this record that names it (11.4-12).
    const oneTouchSteps = new Set(parts.versions.flatMap((x) => x.oneTouch.flatMap((t) => t.steps)));
    for (const d of parts.notSent.keys()) {
      if (oneTouchSteps.has(d) && !walk.firstOf.has(d)) continue;
      if (!walk.checked.has(d) && !walk.lapsed.has(d) && !walk.signedAt.has(d) && !neverSigned(d)) throw new Fault(`the record starts at entry ${start.seq}, after the check of a held step: give the record from an earlier start (11.4-12)`);
    }
  }
  const request = await readAuthzenRequest(body, { assigner: v.mandate.assigner, subtle });
  if (!request.ok) return { status: 400, body: `${request.code}: ${request.detail}`, append: [], held: [], signed: [], start: nextStart() };

  // The writer: each entry is read back as the replay reads it, before it counts (11.3-02, 11.3-03).
  const append = [];
  const held = [];
  const signed = [];
  const timeNow = () => {
    const t = clock();
    if (!isTime(t)) throw new TypeError('clock gives a NumericDate');
    return Math.max(t, parts.chain.lastAt);
  };
  const write = async (members, at) => {
    const text = JSON.stringify({ seq: parts.chain.count + 1, ...(parts.chain.count > 0 ? { prev: parts.chain.prev } : {}), at, ...members });
    const read = await readEntry(text, parts.chain, { rules, subtle });
    // The decision point writes no entry that a reader would set aside (11.3-12).
    if (!read.ok) throw new Fault(`an entry to write is not one of 11.3-03 (${read.code}): ${read.detail}`);
    if (read.setAside !== undefined || read.entry === null) throw new Fault(`an entry to write is not one of 11.3-03: ${read.setAside?.detail ?? 'it is no entry'}`);
    const walked = await walk.add(read.entry);
    if (walked) throw new Fault(`an entry to write does not fit the record (${walked.code}): ${walked.detail}`);
    append.push(text);
    return read.entry;
  };
  const then = v.mandate['obt:onSilence'];
  // A check under the version in force: it names that version, and that version was in force at the check (the
  // replay's own test, 11.3-08 (5)).
  const underForce = (c) => c !== null && c !== undefined && c.mandate === v.digest && c.inForce === v;

  // Part 11 OBT-TRM-8.2-02: when the business's record shows that the proposal `a` (its members `answered`) closed
  // before its `until`: the business sent an answer to it (other than a request for more time, 8.4, or an offer that
  // 8.1-05 refuses), or a later step of its signer in the same deal reached the business (a `sealed` step closes no
  // step). `self`, the step under check, is no such answer. Null when neither; null for a standing step, which is open
  // to any number of orders until its `until` (8.2-04: its status, clause 10, is not in the record); null for a
  // `request`, which is no proposal. A key of the same business that is not the signer's own, and a key or a permit
  // that ended, are not read: the step then closes later, never sooner.
  const endedOf = (a, answered, self) => {
    if (!CLOSED_BY_ANSWER.includes(answered.kind)) return null;
    // Which of two steps of one signer is the later: in a version 1 deal, by `iat`, then by the step digest (8.2-02);
    // in a version 0 deal, by the times the business got them (8.2-03: an `iat` decides nothing there).
    const ak = parts.kept.get(a);
    const v1 = ak !== undefined && (STEP_TYPS[jsonOf(ak.compact.split('.')[0])?.typ] ?? 0) >= 1;
    let t = null;
    for (const [d, k] of parts.kept) {
      if (d === self || d === a || !isTime(k.at)) continue;
      const p = k.payload;
      // A kept step of the business is a step it sent: its `signed` entry may lie before the start of the record.
      const answer = p.answers === a && parts.businesses.has(p.from) && p.kind !== 'request' && !(p.kind === 'offer' && answered.negotiable === false);
      const after = v1 ? (p.iat > answered.iat || (p.iat === answered.iat && d > a)) : ak !== undefined && k.at > ak.at;
      const later = p.from === answered.from && p.deal === answered.deal && p.kind !== 'sealed' && after;
      if (answer || later) t = t === null ? k.at : Math.min(t, k.at);
    }
    return t;
  };
  /** The closing time of 11.4-07 for a step, or undefined when the business keeps no step that it answers. */
  const closingOf = (members, d) => {
    if (AFTER_UNTIL.includes(members.kind) || members.answers === undefined) return closingTimeOf(members, null);
    const a = parts.kept.get(members.answers);
    if (!a) return undefined;
    return closingTimeOf(members, a.payload, endedOf(members.answers, a.payload, d));
  };

  // A held step (in not_sent: a check said `yes` or `ask`, and its amount counts until a `lapsed` entry, 11.2-22) that
  // can no longer be signed: its latest check says `no`, it has closed, its hold has ended (holdEndOf), or its check is
  // not under the version in force and no new check can pass it (11.4-07, 11.4-04).
  const endsAt = (d, c, members, closes, t) => parts.notSent.has(d) && !walk.signedAt.has(d) && !walk.lapsed.has(d)
    && (neverSigned(d) || (c !== null && (c.answer === 'no' || (closes !== undefined && closes !== null && t >= closes) || t >= holdEndOf(c.at) || (!underForce(c) && !stepFreshAt(members, t)))));

  // (2) The time of the sweep.
  const sweepAt = timeNow();
  // Once in each calendar month (UTC), the version in force is named again (11.3-03), so that a later state, and a
  // later export, can start from there (11.4-12, 11.3-06).
  if (monthOf(walk.mandateEntries.at(-1).at) < monthOf(sweepAt)) await write({ event: 'mandate', mandate: v.digest }, sweepAt);
  // The lapse of each held step that can no longer be signed, before any answer.
  for (const [d, h] of parts.notSent) {
    const c = walk.checked.get(d) ?? null;
    if (c === null && !neverSigned(d)) continue;
    if (endsAt(d, c, h.payload, closingOf(h.payload, d), sweepAt)) await write({ event: 'lapsed', step: d, then }, sweepAt);
  }

  // (3) Each evaluation, in order.
  const error = (code, message, extra = {}) => ({ decision: false, context: { error: { status: 400, code, message, ...extra } } });
  const versionsApprovers = [...new Map(parts.versions.flatMap((x) => x.mandate['obt:approvers']).map((a) => [`${a.uid} ${JSON.stringify(a['obt:publicKey'])}`, a])).values()];
  const approvalOf = async (id, d, signingInput, c) => {
    const found = parts.approvalByDigest.get(id) ?? [];
    if (found.length === 0) return { id, result: 'not_found' };
    if (!found.some((x) => x.names.has(d))) return { id, result: 'other_step' };
    const consent = c.consent ?? [];
    const asked = { digests: [id], approvalByDigest: parts.approvalByDigest, step: d, compact: signingInput, subtle };
    if ((await approverOf({ ...asked, approvers: c.inForce.mandate['obt:approvers'].filter((a) => consent.includes(a.uid)) })) !== null) return { id, result: 'ok', time: found[0].time };
    if ((await approverOf({ ...asked, approvers: versionsApprovers.filter((a) => !consent.includes(a.uid)) })) !== null) return { id, result: 'other_approver' };
    return { id, result: 'fails' };
  };
  const decideOne = async (ev) => {
    if (!ev.ok) return error(ev.code, ev.detail);
    const { step: d, members, signingInput, approvalId } = ev;
    if (neverSigned(d)) return error('bad_entry', 'an entry of the record for the step breaks 11.3-03 or 11.3-04, and is set aside (11.3-12): the step is never signed: make a new step');
    const closes = closingOf(members, d);
    if (closes === undefined) return error('answered_unknown', `the software keeps no step ${members.answers}, which this step answers: send the evaluation again when it does, or with the kept steps of the step's deal (11.4-07, 11.4-12)`);
    let c = walk.checked.get(d) ?? null;
    if (!walk.lapsed.has(d) && !walk.signedAt.has(d) && !underForce(c)) {
      // No check under the version in force: run one, if the step is open and fresh at its time (11.4-04).
      const before = timeNow();
      if (closes !== null && before >= closes) return error('step_closed', 'the step has closed (11.4-07): make a new step');
      if (!stepFreshAt(members, before)) return error('step_stale', `the step's iat ${members.iat} is more than ${IAT_TOLERANCE} seconds from the time of a check, ${rfc3339Of(before)} (11.4-04): make the step again`, { time: rfc3339Of(before) });
      let facts = [];
      if (c === null && gather !== undefined) {
        try { facts = await gather(members, d); } catch (e) { throw new Fault(`the facts of the step could not be gathered: ${e instanceof Error ? e.message : String(e)}`); }
        if (!Array.isArray(facts) || !facts.every((f) => isObject(f) && ['key_check', 'quotes', 'outside_rule'].includes(f.fact) && ENTRY_MEMBERS.every((m) => !own(f, m)))) {
          throw new Fault('gather gives a list of facts, each { fact, ... } of 11.3-03, with no seq, prev, at, event or step');
        }
      }
      const at = timeNow();
      if (closes !== null && at >= closes) return error('step_closed', 'the step has closed (11.4-07): make a new step');
      if (!stepFreshAt(members, at)) return error('step_stale', `the step's iat ${members.iat} is more than ${IAT_TOLERANCE} seconds from the time of the check, ${rfc3339Of(at)} (11.4-04): make the step again`, { time: rfc3339Of(at) });
      // The steps that count, as the replay reads them (11.3-08 (5), (6)). A total that may hold a step whose amount is
      // unknown (an accept of a step that the software does not keep) or an entry set aside (11.3-12) gives no check:
      // nothing is written, and the same evaluation gets its decision once no such entry is in the window.
      const { history, unknown } = walk.readBy({ seq: parts.chain.count + 1, step: d });
      const operands = constraintsOf(v.mandate).map((x) => x.leftOperand).filter((operand) => TOTALS.has(operand));
      if (unknown.some((t) => operands.some((operand) => inWindowOf(operand, t, at)))) return error('total_unknown', 'a step that counts in a total is an accept of a step that the software does not keep: its amount is unknown (11.2-22)');
      if (operands.some((operand) => walk.hiddenFor(operand, { seq: parts.chain.count + 1, at }))) return error('total_unknown', 'an entry set aside (11.3-12) may lie in the window of a total that the check reads (11.2-22)');
      for (const f of facts) await write({ event: 'fact', step: d, ...f }, at);
      // The check of 11.2, with the question the replay builds.
      const asked = questionOf(v, { payload: members }, at, walk.facts.get(d), history, parts.kept);
      if (!asked.ok) throw new Fault(`the facts logged for the step do not fit it (${asked.code}): ${asked.detail}`);
      const got = checkMandateStep(v.mandate, asked.question);
      if ((got.answer === 'yes' || got.answer === 'ask') && !parts.notSent.has(d) && !parts.kept.has(d)) {
        parts.notSent.set(d, { payload: members });
        held.push(signingInput);
      }
      await write({ event: 'checked', step: d, mandate: v.digest, answer: got.answer, because: got.because, ...(got.answer === 'ask' ? { consent: got.consent } : {}) }, at);
      c = walk.checked.get(d);
    }
    if (c === null) return error('step_closed', 'the step lapsed, and has no check (11.3-04): make a new step');
    const now = timeNow();
    // A held step that can no longer be signed since (2) lapses now: one that closed, or that a new check says `no` for.
    if (endsAt(d, c, members, closes, now)) await write({ event: 'lapsed', step: d, then }, now);
    const approval = approvalId === null ? null : await approvalOf(approvalId, d, signingInput, c);
    // A held step is signed only before its hold ends (11.4-07): the access request and the approval end then too.
    const holds = parts.notSent.has(d) && !walk.signedAt.has(d) ? holdEndOf(c.at) : null;
    const until = holds === null ? closes : closes === null ? holds : Math.min(closes, holds);
    // No access request for a step that the software has signed: its approval page would log an `approved` entry after
    // the step's `signed` entry, which 11.3-04 forbids (11.4-05).
    const offers = endpoint !== undefined && !walk.signedAt.has(d);
    const decision = authzenDecisionOf({
      answer: c.answer, because: c.because, ...(c.answer === 'ask' ? { consent: c.consent } : {}), step: d, mandate: c.mandate, entry: c.entryDigest,
      at: c.at, now, closes: until, lapsed: walk.lapsed.has(d), approval, ...(offers ? { endpoint } : {}),
    });
    if (decision.decision === true) {
      // 11.3-04: no entry for a step after its `signed` entry; a PEP may ask again after it (11.4-07).
      if (approval?.result === 'ok' && !walk.signedAt.has(d) && !(walk.approved.get(d) ?? []).includes(approval.id)) await write({ event: 'approved', step: d, approval: approval.id }, now);
      if (sign && !walk.signedAt.has(d)) {
        // The step is kept from its `signed` entry on (11.3-01): the caller keeps it, signed, in the same write.
        parts.notSent.delete(d);
        parts.kept.set(d, { compact: signingInput, payload: members, at: now });
        await write({ event: 'signed', step: d }, now);
        const i = held.indexOf(signingInput);
        if (i >= 0) held.splice(i, 1);
        signed.push({ step: d, signingInput, at: now });
      }
    }
    return decision;
  };
  const results = [];
  for (const ev of request.evaluations) {
    const r = await decideOne(ev);
    results.push(r);
    if (request.semantic === 'deny_on_first_deny' && r.decision !== true) break;
  }
  if (!request.many) {
    const only = results[0];
    if (only.context?.error) return { status: 400, body: `${only.context.error.code}: ${only.context.error.message}`, append, held, signed, start: nextStart() };
    return { status: 200, body: only, append, held, signed, start: nextStart() };
  }
  return { status: 200, body: { evaluations: results }, append, held, signed, start: nextStart() };
}

/** The calendar month (UTC) of a NumericDate, as a number that grows by one each month. */
const monthOf = (t) => { const d = new Date(t * 1000); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
/** Is `t` before the window of every total and count of a check at `at` (11.2-22): the calendar month, the day, the hour? */
const startsBefore = (t, at) => [...TOTALS].every((operand) => !inWindowOf(operand, t, at));
/**
 * OBT-PMT-11.4-07: the end of a hold: a check holds its step through the calendar month (UTC) after the month of the
 * check, so a start of the state (11.4-12) is never more than a few months back.
 */
const holdEndOf = (t) => { const d = new Date(t * 1000); return Math.min(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 1) / 1000, MAX_TIME); };
