// EXPERIMENTAL (OBT Part 11): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// The state of ONE deal, read from ONE business's own record, and what the check of a step (checkStep, clause 9)
// needs from that record. Part 11 says what a receiver's record must show (OBT-TRM-9-07), and its rules for that
// are in 8.1 to 8.4, 8.7, 11 and 12. This file is those rules as one function, so that two builders answer "is
// there an agreement?" and "what may I send now?" the same way.
//
// A record is of a VERSION 1 deal (6.1-06, 6.1-08): every step of it has the `typ` obt-step-1+jwt, and a step with
// another `typ` is not of it (`other_version`). The rules here are those of version 1: the later of two steps of one
// business is the one with the later `iat` (8.2-02), a decline ends the deal, a deal holds one sealed step. Version 0
// says that an `iat` decides nothing (its 8.2-03) and leaves those points open: one record cannot hold both.
//
// A record is the steps the business sent or got in the deal (OBT-TRM-7-04), each with ONE time on the business's
// own clock: when it got the step, or when it sent it. The state is a pure function of that list. It reads no
// clock and no network, and it checks no signature: checkStep does, when the step is got.
//
// What one record cannot decide (OBT-TRM-8.2-03): some facts turn on when the OTHER side got one of this business's
// steps. The record holds that time only when the other side said it (`reached`). Version 0 has no signed object
// that says it. Such a fact is `undecided`, and names the steps whose time it needs. The state never guesses.
//
//   newDeal({ own, sameBusiness })               an empty record
//   applyStep(state, compact, at, more)          the record with one more step; the same step again changes nothing.
//                                                more.reached: when the other side got a step this business sent.
//                                                more.answeredSignerValid: was the key or the permit that signed the
//                                                answered step valid when this step reached its receiver: true, or
//                                                false (cancelled). Not said: the agreement is `undecided`
//                                                more.refused: the business got the step and its check refused it
//                                                only because it came late (LATE_CODES): it arrived, it makes nothing
//                                                more.notedAt: with more.reached from the other side's got note: when
//                                                this business got the answer that carried the note, on its own clock.
//                                                The other side got the step no later than that: where a row reads
//                                                when the other side got the step, it reads the earlier of the two
//                                                times (7-13). So a note cannot state a later time to undo an accept
//                                                that its signer took, or to keep an older quote open
//                                                more.refusalNotedAt: with more.refusal: when this business got the
//                                                answer that carried the refusal note. The note that came FIRST
//                                                decides (7-19): a got note in hand is not undone by a later refusal
//                                                note; two notes with one time: the refusal note decides
//                                                more.refusal: { code, at }, the other side's refusal note for a step
//                                                this business sent, as checkRefused passed it (7-19). A code whose
//                                                word is `final`: the step makes nothing, now or later, and a got note
//                                                beside it does not count. A late code (LATE_CODES): it arrived at
//                                                `at`, and closes what an arrival closes. Any other final code is the
//                                                other side's word that no key of this business can check: it decides
//                                                no more than no note does (what the step would close or end of this
//                                                business's own side stays undecided), and the proposal that the step
//                                                answered stays open to this business. A code whose word is `again`:
//                                                more.reached counts only when it is after `at`
//   dealState(entries, { own, sameBusiness })    the record after each entry { step, at, reached?, notedAt?, refusal?,
//                                                standingInForce?, answeredSignerValid?, refused? }
//   recordFor(state, compact, at, outside)       for a step the business GOT: the `record` and `answered` of checkStep
//   recordForSent(state, compact, reached, outside)   for a step the business SENT, read by a third party: the facts
//                                                of the other side's record, as far as this record shows them
//   maySend(state, now)                          the steps this business may sign now: [{ kind, answers }]
//   summaryOf(state)                             the state without the steps' bytes
import { parseIJson } from './iJson.mjs';
import { b64urlToBytes } from './index.mjs';
import { ANSWERS, stepDigestOf, STEP_TYP_1, STEP_TYPS, isQuantity, quantityUnits, quantityText, stepMembersOf } from './step.mjs';
import { isRefusalCode, refusalWordOf } from './refused.mjs';
import { subtleOf } from './webCrypto.mjs';

const PROPOSALS = ['quote', 'offer', 'order']; // clause 3.1
/** The kinds that always answer a step (5.2-02). */
const MUST_ANSWER = ['accept', 'decline', 'sealed', 'deliver', 'confirm'];
/**
 * The codes of checkStep that say "the step is good, and it came late": after the step it answers closed, after its
 * own until, or after a decline ended the deal (9-06, 9-07). A business keeps such a step and records it with
 * `more.refused`; a step refused with any other code is not of the record.
 */
export const LATE_CODES = Object.freeze(['answered_closed', 'answered_expired', 'step_expired', 'deal_declined', 'answered_signer_cancelled']);
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isTime = (n) => Number.isSafeInteger(n) && n >= 0;
const refuse = (code, detail) => ({ ok: false, code, detail });

/**
 * The version that a compact step's header names (6.1-06), or null when it is not the header of a step: exactly `alg`
 * ES256 and the `typ` of a version (6.1-02), as the check of a step asks. The record reads the header itself: a caller
 * that records without a check (`dealState`) must not get a step that no check passes.
 */
function versionOf(compact) {
  try {
    const header = parseIJson(strictText.decode(b64urlToBytes(compact.split('.')[0])));
    if (!isObject(header) || Object.keys(header).sort().join(',') !== 'alg,typ' || header.alg !== 'ES256') return null;
    return typeof header.typ === 'string' && Object.hasOwn(STEP_TYPS, header.typ) ? STEP_TYPS[header.typ] : null;
  } catch { return null; }
}

/** The payload of a compact step, or null. Its form was checked when the business got it or made it (9-02). */
function payloadOf(compact) {
  if (typeof compact !== 'string' || compact.split('.').length !== 3) return null;
  // The step's claims as one flat object (step.mjs: `iat` and `status` of the top level, and the members of `obt`).
  const value = stepMembersOf(compact);
  return value !== null && typeof value.kind === 'string' && typeof value.from === 'string' ? value : null;
}

/** An empty record of one deal. `own`: the key digests of the business's own Business Keys (9-05). */
export function newDeal({ own, sameBusiness = [] } = {}) {
  if (!Array.isArray(own) || own.length === 0 || !own.every((d) => typeof d === 'string')) throw new TypeError('own is the list of the key digests of the business\'s own Business Keys');
  if (!Array.isArray(sameBusiness) || !sameBusiness.every((g) => Array.isArray(g) && g.every((d) => typeof d === 'string'))) throw new TypeError('sameBusiness is a list of groups of key digests (8.7-06)');
  return {
    own: [...own], sameBusiness: sameBusiness.map((g) => [...g]),
    deal: null, seller: null, buyer: null,
    standing: null, // the standing step the deal is over: { digest, compact, p, at }
    // { digest, compact, p, at, sent, reached, notedAt, closes, refused? }, in the order of the record
    // refused: the step makes nothing. The business got it and its check found it late; or the business sent it and
    //          the other side refused it for good by a refusal note (7-19)
    // closes: the step closes what a step closes when it arrives (8.2-02): not a deliver, a confirm, a request for
    //         more time, or an offer on terms that take none
    steps: [],
    // by step digest: { by: 'own' | 'other', closed: null | { at, by, how }, replaced: [digest], iat }
    // replaced: for a proposal of the other side, this business's answers to it. The later steps of this business,
    //           which close its own proposals when they reach the other side, are read from `steps`
    proposals: {},
    // The latest step of the other side that reached this business and closes what a step closes: { iat, digest }
    lastOther: null,
    // { state: 'made' | 'undecided', step, terms, at, needs?, shownBy?, sentLate? }
    // sentLate: this business sent the step at or after the `until` of the step it answers, by its own clock (8.3-07)
    agreement: null,
    ended: null, // { step, at, sent }: a decline (8.3-05). `at` is null while only the other side holds its time
    delivers: [], confirms: {}, session: null, round: null,
  };
}

/**
 * A copy of a record for one more step. A step, a proposal, the standing step and the lists of keys are never changed
 * after they are made (a proposal that changes is made again), so the copy shares them: the cost of one more step
 * does not grow with the bytes of the steps before it.
 */
const copyOf = (s) => ({
  ...s, steps: [...s.steps], proposals: { ...s.proposals },
  agreement: s.agreement && { ...s.agreement }, ended: s.ended && { ...s.ended },
  delivers: [...s.delivers], confirms: { ...s.confirms }, session: s.session && { ...s.session }, round: s.round && { ...s.round },
});

const find = (state, digest) => (state.standing && state.standing.digest === digest ? state.standing : state.steps.find((s) => s.digest === digest) ?? null);
/** A request that answers a proposal asks for more time, and closes nothing (8.4-02). */
const asksMoreTime = (p, a) => p.kind === 'request' && a !== null && PROPOSALS.includes(a.p.kind);
/** An offer on terms that take none closes nothing (8.1-05). */
const offerNotTaken = (p, a) => p.kind === 'offer' && a !== null && a.p.negotiable === false;
/**
 * A sealed step states no term, and closes no step. The step it seals is signed before it (11-02) and reaches the
 * other side after it (11-04): were the sealed step "a later step of its signer" (8.2-02), every opening would come
 * closed. A proposal that answers a sealed call and is not the opening is closed from the start by 11-04.
 */
const sealsOnly = (p) => p.kind === 'sealed';
/** A deliver and a confirm open and close no step (8.7-05). */
const closesNothing = (p, a) => p.kind === 'deliver' || p.kind === 'confirm' || sealsOnly(p) || asksMoreTime(p, a) || offerNotTaken(p, a);
/**
 * Of two steps of ONE signer in one deal, the later is the one with the later `iat`; with the same `iat`, the one
 * whose step digest is later in the byte order of its text (8.2-02). So the two sides of a deal read "a later step
 * of its signer" the same way, whatever the order the steps arrived in. An `iat` orders only its signer's own
 * steps: it decides no receive time (8.2-01, 8.2-03).
 */
// Numbers only: `>` turns an object into a number by its own members and may throw; a step whose `iat` is no number is
// no later step (checkStep refuses it; recordFor reads steps it did not check).
const laterThan = (iat, digest, iat0, digest0) => typeof iat === 'number' && typeof iat0 === 'number' && (iat > iat0 || (iat === iat0 && digest > digest0));
const isLater = (x, y) => laterThan(x.p.iat, x.digest, y.p.iat, y.digest);
const isSealedCall = (entry) => entry !== null && entry.p.kind === 'request' && entry.p.sealed_until !== undefined;

/**
 * Was this business's OWN proposal open when a step that answers it arrived at `at` (8.2-02, 8.2-03)?
 * true, false, or undefined with `needs`: the steps of this business whose time at the other side decides it.
 */
function ownOpenAt(state, digest, at) {
  const q = state.proposals[digest];
  if (!q || q.by !== 'own') return { open: false, why: 'no proposal of this business' };
  const me = find(state, digest);
  const { p } = me;
  if (p.until !== undefined && !(at < p.until)) return { open: false, why: 'its until had passed' };
  if (q.closed) return { open: false, why: q.closed.how };
  if (state.agreement && state.agreement.state === 'made') return { open: false, why: 'the deal has its agreement (8.3-03)' };
  if (state.ended) { // 8.3-05: a decline ends the deal when its receiver gets it
    if (!state.ended.sent) return { open: false, why: 'the deal was declined (8.3-05)' };
    if (state.ended.at === null) return { open: undefined, needs: [state.ended.step], why: 'this business declined before; when the other side got the decline decides (8.3-05)' };
    if (state.ended.at <= at) return { open: false, why: 'the decline of this business had reached the other side (8.3-05)' };
  }
  // A later step of this business (later by `iat`) closes it when that step reaches the other side: the first of
  // them that did.
  const later = state.steps.filter((s) => s.sent && s.closes && isLater(s, me));
  if (later.some((l) => l.reached !== null && l.reached <= at)) return { open: false, why: 'a later step of this business had reached the other side' };
  const untimed = later.filter((l) => l.reached === null);
  if (untimed.length) return { open: undefined, needs: untimed.map((l) => l.digest), why: 'a later step of this business was sent before; when the other side got it decides (8.2-03)' };
  return { open: true };
}

/** The other side's proposal, as far as this record shows: not closed, and its until not passed at `now`. */
function otherOpenAt(state, digest, now) {
  const q = state.proposals[digest];
  if (!q || q.by !== 'other' || q.closed || q.replaced.length) return false;
  if (state.agreement && state.agreement.state === 'made') return false; // 8.3-03
  const { p } = find(state, digest);
  return p.until === undefined || now < p.until;
}

const sessionOf = (terms) => (terms.p.kind === 'order' && terms.p.cap !== undefined);

/**
 * This business's own accept reached the other side at `reached`. A later step of the other side that this business
 * got at or before that time had closed their step first (8.2-02): the accept came late, and made no agreement.
 */
const acceptCameLate = (state, p, a, at, digest) => {
  if (state.own.includes(p.from) || closesNothing(p, a) || state.agreement === null || state.agreement.reached === undefined || !(at <= state.agreement.reached)) return false;
  const terms = find(state, state.agreement.terms); // their step that the accept names: only a LATER step of theirs closes it
  return terms !== null && laterThan(p.iat, digest, terms.p.iat, terms.digest);
};

/**
 * OBT-TRM-7-13, 7-19: what the other side's notes for a step this business SENT make of it, by the business's own
 * record. One function for the record (applyStep) and for a third party's reading of it (replay.mjs).
 *   at              when the business sent the step
 *   reached         the time that the other side's got note states (or that the business claims, with no note)
 *   notedAt         when the business got the answer that carried the got note, on its own clock; not before `at`
 *   refusal         { code, at }: what the other side's refusal note carries; `at`: when the step arrived there
 *   refusalNotedAt  when the business got the answer that carried the refusal note; not before `at`
 * It gives:
 *   reached   when the other side got the step, as every row reads it: the EARLIER of the note's time and `notedAt`
 *             (7-13: the other side got a noted step no later than the answer that carried the note). For a step
 *             that it refused as late: the time it arrived (the refusal note's). null: the record holds none
 *   notedAt   `notedAt`, when the got note counts
 *   refused   null, or how the other side refused the step for good: 'late' (a late code: it arrived, and closes
 *             what an arrival closes) or 'other' (any other final code: the receiver's own word, which decides no
 *             more than no note does)
 *   void      null, or the note that does not count: 'got' (7-19: beside a refusal note that came first, or that is
 *             final with no order in the record, or an `again` refusal that the got note did not come after), or
 *             'refusal' (the got note was in hand first: the step was taken, and a later refusal note does not undo it)
 * The order of the two notes is the business's own record (`notedAt`, `refusalNotedAt`). Two notes with one time:
 * the refusal note decides. A record that does not hold both times: a final refusal decides, and an `again` refusal
 * lets the got note count when the time it states is after the refusal note's.
 */
export function notesOf({ at, reached, notedAt, refusal, refusalNotedAt }) {
  const noted = isTime(notedAt) && notedAt >= at ? notedAt : null;
  const stated = isTime(reached) ? reached : null;
  const got = stated !== null && noted !== null ? Math.min(stated, noted) : stated;
  if (refusal === undefined) return { reached: got, notedAt: got === null ? null : noted, refused: null, void: null };
  const refusalNoted = isTime(refusalNotedAt) && refusalNotedAt >= at ? refusalNotedAt : null;
  const ordered = got !== null && noted !== null && refusalNoted !== null;
  if (ordered && noted < refusalNoted) return { reached: got, notedAt: noted, refused: null, void: 'refusal' };
  if (refusalWordOf(refusal.code) === 'final') {
    const late = LATE_CODES.includes(refusal.code);
    return { reached: late ? refusal.at : null, notedAt: null, refused: late ? 'late' : 'other', void: got === null ? null : 'got' };
  }
  const counts = got !== null && (ordered ? noted > refusalNoted : stated > refusal.at);
  return { reached: counts ? got : null, notedAt: counts ? noted : null, refused: null, void: got !== null && !counts ? 'got' : null };
}

/** The record with one more step. `at`: when the business got it, or sent it. `more.reached`: when the other side got a step the business sent. */
export async function applyStep(state, compact, at, more = {}, subtle = subtleOf()) {
  if (!isTime(at)) throw new TypeError('at is the time the business got or sent the step: a NumericDate');
  // `refusal` is the caller's own part (what a refusal note that passed its check carries): its form is held for every
  // step, before the step is read.
  if (more.refusal !== undefined && (!isObject(more.refusal) || !isRefusalCode(more.refusal.code) || !isTime(more.refusal.at))) throw new TypeError('refusal is what the other side\'s refusal note carries: { code, at } (7-19)');
  const p = payloadOf(compact);
  if (p === null) return refuse('not_a_step', 'the entry is no compact step');
  if (!Object.hasOwn(ANSWERS, p.kind)) return refuse('not_a_step', 'the entry is of no kind of step (5.2)');
  const version = versionOf(compact);
  if (version === null) return refuse('not_a_step', 'the entry has no header of a step (6.1-02)');
  if (version !== 1) return refuse('other_version', `the record is of a version 1 deal: every step of it has the typ ${STEP_TYP_1} (6.1-08)`);
  const digest = await stepDigestOf(compact, subtle);
  if (find(state, digest)) return { ok: true, again: true, state }; // the same step again: the same state
  const last = state.steps.at(-1) ?? state.standing;
  if (last && at < last.at) return refuse('out_of_order', 'the record is in the order of its times');
  const next = copyOf(state);

  if (p.kind === 'standing') {
    if (next.standing || next.steps.length) return refuse('standing_not_first', 'a standing step comes before the deal over it');
    next.standing = { digest, compact, p, at };
    next.seller = p.from;
    return { ok: true, again: false, state: next };
  }
  if (typeof p.deal !== 'string' || typeof p.to !== 'string') return refuse('not_a_step', 'the step names no deal or no receiver');
  if (!isTime(p.iat)) return refuse('not_a_step', 'the step holds no iat: it orders its signer\'s steps (8.2-02)');
  // The record sums the quantities of a deal's delivers against the agreed one (8.7-07): one that is not in its form is no step's.
  if (p.quantity !== undefined && !isQuantity(p.quantity)) return refuse('not_a_step', 'the step holds a quantity that is not in its form (5.1-06)');
  if (next.deal !== null && next.deal !== p.deal) return refuse('other_deal', 'the step is of another deal (8.1-03)');
  const sent = next.own.includes(p.from);
  if (!sent && !next.own.includes(p.to)) return refuse('not_ours', 'the step is neither from nor to this business (9-05)');
  const a = p.answers === undefined ? null : find(next, p.answers);
  if (p.answers !== undefined && a === null) return refuse('answered_not_held', 'the record does not hold the step it answers (9-06)');
  if (a === null && MUST_ANSWER.includes(p.kind)) return refuse('not_a_step', `a ${p.kind} answers a step, and this one names none (5.2-02)`);
  if (a !== null && !ANSWERS[p.kind].includes(a.p.kind)) return refuse('wrong_answer_kind', `a ${p.kind} does not answer a ${a.p.kind} (5.2-02)`);
  if ((a === null || a.p.kind === 'standing') && next.steps.length) return refuse('deal_reused', 'a step that answers no step of the deal starts a deal, and the record holds this deal (8.1-04)');
  if (p.kind === 'sealed' && next.steps.some((s) => s.p.kind === 'sealed' && !s.refused)) return refuse('second_sealed', 'the deal holds a sealed step already (11-03)');
  next.deal = p.deal;
  // The sides (5.2-03): the first step with a side says them.
  const side = p.kind === 'quote' || p.kind === 'deliver' ? [p.from, p.to] : ['offer', 'order', 'confirm'].includes(p.kind) ? [p.to, p.from] : null;
  if (side) { next.seller ??= side[0]; next.buyer ??= side[1]; }

  // ---- 7-13, 7-19: the other side's got note and refusal note for a step this business sent (notesOf) ----
  if (more.refusal !== undefined && !sent) throw new TypeError('refusal is the other side\'s refusal note for a step the business SENT (7-19)');
  // 'late': it arrived and came late: its arrival time closes what an arrival closes (7-13). 'other': refused for good
  // for another reason. That code is the receiver's word, which the sender cannot check: were such a step "no step at
  // all", a receiver could refuse the sender's newer quote, or its decline, with a false code and then accept the
  // older quote. So this record holds no time for it, as with no note: what it would close stays undecided (8.2-03).
  const noted = sent ? notesOf({ at, reached: more.reached, notedAt: more.notedAt, refusal: more.refusal, refusalNotedAt: more.refusalNotedAt }) : { reached: null, notedAt: null, refused: null };
  const refusedFor = noted.refused;
  const entry = { digest, compact, p, at, sent, reached: noted.reached, notedAt: noted.notedAt, closes: !closesNothing(p, a) };
  next.steps.push(entry);
  if (acceptCameLate(next, p, a, at, digest)) { next.agreement = null; next.session = null; }
  const before = { ...state, agreement: next.agreement }; // the record before this step: what was open when it arrived

  // ---- 8.2-02: what this step closes ----
  if (entry.closes) {
    // A later step of its signer (later by `iat`) closes the signer's earlier proposals, when it reaches the other
    // side. The other side's step reached this business now. A step of this business: `steps` holds it, and
    // ownOpenAt reads it.
    if (!sent) {
      for (const [d, q] of Object.entries(next.proposals)) {
        if (!q.closed && q.by === 'other' && laterThan(p.iat, digest, q.iat, d)) next.proposals[d] = { ...q, closed: { at, by: digest, how: 'a later step of its signer reached this business' } };
      }
      if (next.lastOther === null || laterThan(p.iat, digest, next.lastOther.iat, next.lastOther.digest)) next.lastOther = { iat: p.iat, digest };
    }
    // The proposal it answers closes when its signer gets this step.
    const qa = a === null ? undefined : next.proposals[a.digest];
    if (qa !== undefined && !qa.closed) {
      // This business answered it: it is no longer open to it. But for an answer that the other side refused for good
      // for a reason that is not lateness (7-19): that answer is no step of its record, and this business may answer again.
      if (sent) { if (refusedFor !== 'other') next.proposals[a.digest] = { ...qa, replaced: [...qa.replaced, digest] }; }
      else next.proposals[a.digest] = { ...qa, closed: { at, by: digest, how: 'its signer got an answer' } };
    }
  }

  // The business got the step, and its check found only that it came late (LATE_CODES): it answers a step that was
  // closed, or it was got at or after its own until. The business keeps it (7-04). It arrived: it closed what a step
  // closes when it arrives (8.2-02), which is how two accepts got at the same time make none (8.3-04), and how the
  // two sides' records agree on what a late step closed (8.2-03). It makes nothing more: no proposal, no agreement,
  // no end.
  if (!sent && more.refused === true) { entry.refused = true; return { ok: true, again: false, state: next }; }
  // The same for a step this business sent and the other side refused for good (7-19): it makes nothing, now or
  // later: no proposal, no agreement. Late, it arrived there and closed what an arrival closes, and it ends nothing.
  // Refused for any other reason: what it would close of this business's own side is undecided (above), and a decline
  // is held as one whose time at the other side this record does not hold: the record cannot say that the deal goes on.
  if (refusedFor !== null) {
    entry.refused = true;
    if (refusedFor === 'other' && p.kind === 'decline' && !(next.agreement && next.agreement.state === 'made') && !next.ended) next.ended = { step: digest, at: null, sent: true };
    return { ok: true, again: false, state: next };
  }

  const agree = (found) => {
    if (next.ended && !next.ended.sent) return; // 8.3-05: none after a decline
    if (next.agreement) { // 8.3-03: the first one. While that one is undecided, a later one may be it (8.3-04)
      if (next.agreement.state === 'undecided') next.agreement.rivals = [...(next.agreement.rivals ?? []), found.step];
      return;
    }
    const terms = find(next, found.terms);
    next.agreement = found;
    if (found.state === 'made' && next.ended && next.ended.sent) next.ended = null; // this business's decline reached the other side after the agreement: it changes nothing (8.3-05)
    if (sessionOf(terms)) next.session = { order: terms.digest, agreedAt: at, lastStatement: null, total: '0.00' };
  };

  // Was the key, or the permit, that signed the answered step valid when this step reached its receiver? A fact
  // outside the deal, as `standingInForce` is: the record says it (`more.answeredSignerValid`), true or false.
  //   false          cancelled: an accept, or an order over a standing step, makes no agreement
  //   true           valid: the step makes the agreement that its times make
  //   not said       the record cannot decide the agreement: a check that could not be made has not passed. The
  //                  agreement is `undecided`, and `needs` names the step whose receiver reads that status.
  const signerCancelled = more.answeredSignerValid === false;
  const signerSaid = more.answeredSignerValid === true;
  const made = (found) => (signerSaid ? found : { state: 'undecided', step: found.step, terms: found.terms, at: found.at, needs: [found.step],
    why: 'the step is the agreement when the key or the permit that signed the step it answers was valid when its receiver got it; the record does not say (9-07)' });

  // ---- a sealed round (clause 11) ----
  if (isSealedCall(entry)) next.round = { call: digest, counts: null };
  if (p.kind === 'sealed' && next.round) {
    const call = find(next, next.round.call).p;
    if (sent || at < call.sealed_until) next.round.counts = digest; // 11-03: the one its receiver got before the close
  }

  // ---- a proposal, and the order that is the agreement (8.3-01 b) ----
  if (PROPOSALS.includes(p.kind)) {
    const q = { by: sent ? 'own' : 'other', closed: null, replaced: [], iat: p.iat };
    next.proposals[digest] = q;
    const arrived = sent ? entry.reached : at; // the receiver's time; null while this record does not hold it
    if (arrived !== null && p.until !== undefined && !(arrived < p.until)) q.closed = { at, by: digest, how: 'it arrived at or after its own until (5.3-23)' };
    // A later step of its signer reached this business before it did: it is closed from the start (8.2-02).
    const over = state.lastOther;
    if (!sent && over !== null && laterThan(over.iat, over.digest, p.iat, digest)) q.closed = { at, by: over.digest, how: 'a later step of its signer had reached this business before it' };
    if (isSealedCall(a)) { // 11-04: a quote or an offer that opens no sealed step of its deal is closed from the start
      const counts = next.round && next.round.counts ? find(next, next.round.counts) : null;
      const inWindow = sent || (at >= a.p.sealed_until && at < a.p.until);
      if (!counts || counts.p.seal !== digest || !inWindow) q.closed = { at, by: digest, how: 'it is not in the sealed round (11-04)' };
    }
    if (p.kind === 'order' && a !== null && a.p.kind === 'standing' && !q.closed && !signerCancelled) {
      const when = sent ? entry.reached : at; // the seller's receive time decides
      const inForce = a.p.status === undefined ? true : more.standingInForce; // 10-05: a fact outside the deal
      if (when === null || inForce === undefined) {
        // Sent at or after the standing step's until, or its own, by this business's own clock: only the seller's word can still make it the agreement.
        const sentLate = sent && when === null && ((a.p.until !== undefined && !(at < a.p.until)) || (p.until !== undefined && !(at < p.until)));
        agree({ state: 'undecided', step: digest, terms: digest, at, needs: [digest], why: 'the order is the agreement when the seller got it before the standing step\'s until and its own, while the status allowed (8.3-01 b)', ...(sentLate ? { sentLate: true } : {}) });
      } else if (inForce === true && (a.p.until === undefined || when < a.p.until)) { // its own until: closed above (5.3-23)
        agree(made({ state: 'made', step: digest, terms: digest, at }));
        if (signerSaid) q.closed = { at, by: digest, how: 'it is the agreement' };
      }
    }
  }

  // ---- an accept (8.3-01 a) ----
  if (p.kind === 'accept' && !signerCancelled) {
    if (!sent) {
      const o = ownOpenAt(before, a.digest, at);
      if (o.open === true) agree(made({ state: 'made', step: digest, terms: a.digest, at }));
      else if (o.open === undefined) agree({ state: 'undecided', step: digest, terms: a.digest, at, needs: o.needs, why: o.why });
    } else if (before.proposals[a.digest] && before.proposals[a.digest].by === 'other' && !before.proposals[a.digest].closed) {
      // This business's own accept is the agreement when it reaches the other side while their step is open:
      // their receive time decides, and the risk that it came late is the sender's (8.3-07).
      const r = entry.reached;
      const x = next.ended && next.ended.sent ? next.ended.at : undefined; // when the other side got this business's own earlier decline
      // This business answered their step before (an offer, an order): each such answer closes their step when THEY
      // get it (8.2-02). The accept is the agreement only when they got the accept before every one of them.
      const earlier = before.proposals[a.digest].replaced.map((d) => find(next, d));
      const untimed = earlier.filter((s) => s.reached === null); // answers whose time at the other side this record does not hold
      // With the accept's own time, the record can say that it came late: at or after their until, their receipt of
      // this business's decline, or their receipt of an earlier answer.
      const late = r !== null && ((a.p.until !== undefined && !(r < a.p.until)) || (isTime(x) && x <= r) || earlier.some((s) => s.reached !== null && s.reached <= r));
      const needs = [...untimed.map((s) => s.digest), ...(r === null ? [digest] : []), ...(x === null ? [next.ended.step] : [])];
      // Sent at or after their until by this business's own clock: their step was not open by its own record (8.3-07).
      const sentLate = r === null && a.p.until !== undefined && !(at < a.p.until);
      if (!late && needs.length) agree({ state: 'undecided', step: digest, terms: a.digest, at, needs, why: 'the accept is the agreement when the other side got it while its step was open (8.3-01 a)', ...(sentLate ? { sentLate: true } : {}) });
      else if (!late) agree(made({ state: 'made', step: digest, terms: a.digest, at, reached: r }));
    }
  }

  // ---- a decline (8.3-05) ----
  if (p.kind === 'decline' && !(next.agreement && next.agreement.state === 'made') && !next.ended) {
    next.ended = { step: digest, at: sent ? entry.reached : at, sent };
  }

  // ---- a deliver and a confirm (8.7, 12-10) ----
  if (p.kind === 'deliver') {
    // Over this business's own accept or order, the deliver is the seller's word that the step reached it (9-07).
    if (!sent && next.agreement && next.agreement.state === 'undecided' && next.agreement.step === p.answers) {
      next.agreement = { state: 'made', step: next.agreement.step, terms: next.agreement.terms, at: next.agreement.at, shownBy: digest };
      if (next.ended && !next.ended.sent) next.ended = null; // the decline this business got came after that agreement: it changes nothing (8.3-05)
    }
    // A deliver this business signs is its word that the step it names made the agreement (8.7-01): its own record
    // holds that agreement, or cannot decide it yet. A record holds no deliver of its own over another step.
    if (sent && !(next.agreement && next.agreement.step === p.answers)) return refuse('not_the_agreement', 'the record holds no agreement that the step this deliver names made (8.7-01)');
    if (next.session) { next.session.lastStatement = digest; next.session.total = p.total; } else next.delivers.push(digest);
  }
  if (p.kind === 'confirm') {
    // Over this business's own deliver, which names its own accept: the confirm is the buyer's word that the accept
    // reached it and made the agreement, as a deliver is the seller's word over the buyer's accept or order.
    if (!sent && a.sent && next.agreement && next.agreement.state === 'undecided' && next.agreement.step === a.p.answers) {
      next.agreement = { state: 'made', step: next.agreement.step, terms: next.agreement.terms, at: next.agreement.at, shownBy: digest };
      if (next.ended && !next.ended.sent) next.ended = null; // 8.3-05, as for a deliver
    }
    next.confirms[p.answers] = digest;
  }

  return { ok: true, again: false, state: next };
}

/** The record after each entry, in order: `{ step, at, reached?, standingInForce? }`. It stops at the first entry it refuses. */
export async function dealState(entries, options = {}, subtle = subtleOf()) {
  if (!Array.isArray(entries)) throw new TypeError('entries is the list of the record: { step, at }');
  let state = newDeal(options);
  for (const [i, e] of entries.entries()) {
    if (!isObject(e)) throw new TypeError(`entry ${i} is no object`);
    const r = await applyStep(state, e.step, e.at, e, subtle);
    if (!r.ok) return { ...r, entry: i, state };
    state = r.state;
  }
  return { ok: true, state };
}

/**
 * For a step the business GOT at `at`, before it records it: what checkStep needs of the record (9-06, 9-07, 9-10).
 * `outside`: the facts no single deal holds: `standingInForce` (10-05), `railRefHeld` (12-13) and `answeredSignerValid`.
 * `again`: the record holds this very step: it is the same step, sent again.
 */
export async function recordFor(state, compact, at, outside = {}, subtle = subtleOf()) {
  if (!isTime(at)) throw new TypeError('at is the time the business got the step: a NumericDate');
  const p = payloadOf(compact);
  if (p === null) return { again: false, answered: undefined, record: {} };
  const digest = await stepDigestOf(compact, subtle);
  if (find(state, digest)) return { again: true, answered: undefined, record: {} };
  const a = p.answers === undefined ? null : find(state, p.answers);
  if (acceptCameLate(state, p, a, at, digest)) state = { ...state, agreement: null, session: null };
  const record = { sameBusiness: state.sameBusiness };
  const seller = state.seller ?? (p.kind === 'quote' ? p.from : p.kind === 'offer' || p.kind === 'order' ? p.to : undefined);
  if (seller !== undefined) record.seller = seller;
  if (p.kind !== 'standing' && (a === null || a.p.kind === 'standing')) record.dealHeld = state.steps.length > 0; // 8.1-04
  if (a !== null && a.p.kind !== 'standing') {
    // 8.3-05: a decline this business got ended the deal. "A decline received after the agreement changes
    // nothing": while this record cannot decide the agreement (the business's own accept or order, whose time at the
    // other side it does not hold), a deliver over that step is the seller's word that it made the agreement (9-07),
    // and the decline does not refuse that deliver. It refuses every other step.
    // The same for a confirm over this business's own deliver that names that step: it is the buyer's word.
    const open = state.agreement !== null && state.agreement.state === 'undecided' ? state.agreement.step : null;
    const overUndecided = open !== null && ((p.kind === 'deliver' && a.digest === open) || (p.kind === 'confirm' && a.sent && a.p.kind === 'deliver' && a.p.answers === open));
    record.dealDeclined = state.ended !== null && !state.ended.sent && !overUndecided;
  }
  if (p.kind === 'order' && p.rail_ref !== undefined && outside.railRefHeld !== undefined) record.railRefHeld = outside.railRefHeld;
  if (a !== null && a.p.kind === 'standing' && outside.standingInForce !== undefined) record.standingInForce = outside.standingInForce;
  // Was the key, or the permit, that signed this business's own proposal or standing step valid at `at`? No deal
  // holds that: the business reads its own key's and its agents' permits' status, and says it in `outside`.
  const ownStanding = a !== null && a.p.kind === 'standing' && state.own.includes(a.p.from);
  const ownProposal = a !== null && state.proposals[a.digest] !== undefined && state.proposals[a.digest].by === 'own';
  if ((ownStanding || ownProposal) && outside.answeredSignerValid !== undefined) record.answeredSignerValid = outside.answeredSignerValid;
  if (a !== null && state.proposals[a.digest] && state.proposals[a.digest].by === 'own') {
    const o = ownOpenAt(state, a.digest, at);
    if (o.open !== undefined) record.answeredOpen = o.open; // undecided: the record cannot say, and the check answers no_record
  }
  // 7-19: this record holds the other side's refusal note, with a code whose word is final, for the step that this
  // step answers. A business does not build on a step it refused: the check answers `answered_refused` (9-07).
  if (a !== null && a.sent && a.refused === true) record.answeredRefused = true;
  if (p.kind === 'deliver' && a !== null) {
    const made = state.agreement && state.agreement.step === a.digest ? state.agreement : null;
    if (a.p.kind === 'accept' && !a.sent && (made === null || made.state === 'made')) record.madeAgreement = made !== null;
  }
  // 8.9-04: the agreement that `follows` names is of another deal: a fact outside this one.
  if (p.follows !== undefined && outside.followsHeld !== undefined) record.followsHeld = outside.followsHeld;
  stepFacts(state, p, a, record);
  return { again: false, answered: a === null ? undefined : a.compact, record };
}

/**
 * 8.7-07: what the delivers that a deal holds state together, for the agreed `quantity`: the sum of their `quantity`,
 * and the agreed quantity when one of them has none (it states the rest, and is the last). Six decimals, by whole
 * numbers of millionths.
 */
export function deliveredOf(state, agreedQuantity) {
  let sum = 0n;
  for (const d of state.delivers) {
    const step = find(state, d);
    if (!step || step.p.quantity === undefined) return agreedQuantity;
    sum += quantityUnits(step.p.quantity);
  }
  return quantityText(sum);
}

/** The facts of a record that the two sides of a deal read the same way: what the deal holds, whoever got it. */
function stepFacts(state, p, a, record) {
  if (p.kind === 'sealed') record.otherSealed = state.steps.some((s) => s.p.kind === 'sealed' && !s.refused);
  if (p.kind === 'deliver' && a !== null) {
    if (a.p.kind === 'accept') { const terms = find(state, a.p.answers); if (terms) record.agreed = terms.compact; }
    // The step the order answers: over a standing step the order is the agreement, over any other step it is a
    // proposal, and a deliver that names it is refused (8.3-01).
    if (a.p.kind === 'order' && a.p.answers !== undefined) { const over = find(state, a.p.answers); if (over) record.standing = over.compact; }
    if (state.session) {
      const lastOne = state.session.lastStatement === null ? null : find(state, state.session.lastStatement);
      record.session = { agreedAt: state.session.agreedAt, lastStatement: lastOne === null ? null : lastOne.compact };
    } else {
      record.otherDeliver = state.delivers.length > 0;
      // 8.7-07: in a deal whose agreed terms carry `quantity`, what its delivers state together.
      const terms = a.p.kind === 'accept' ? find(state, a.p.answers) : a;
      if (terms && terms.p.kind === 'order' && terms.p.quantity !== undefined) record.delivered = deliveredOf(state, terms.p.quantity);
    }
  }
  if (p.kind === 'confirm' && a !== null) record.otherConfirm = state.confirms[a.digest] !== undefined;
  if ((p.kind === 'quote' || p.kind === 'offer') && isSealedCall(a) && state.round && state.round.counts) record.sealed = find(state, state.round.counts).compact;
}

/**
 * For a step the business SENT, when a third party reads its record (replay.mjs): the facts of the OTHER side's
 * record, as far as this record shows them. `reached`: when the other side got the step, or undefined.
 * A fact that turns on a time this record does not hold is left out: a third party's check then names its row as
 * not made (9-12). The other side's own record is never shown here: this is one business's word on it.
 */
export async function recordForSent(state, compact, reached, outside = {}, subtle = subtleOf()) {
  const p = payloadOf(compact);
  if (p === null) return { again: false, answered: undefined, record: {} };
  const digest = await stepDigestOf(compact, subtle);
  if (find(state, digest)) return { again: true, answered: undefined, record: {} };
  const a = p.answers === undefined ? null : find(state, p.answers);
  const r = isTime(reached) ? reached : null;
  const record = { sameBusiness: state.sameBusiness };
  const seller = state.seller ?? (p.kind === 'quote' ? p.from : p.kind === 'offer' || p.kind === 'order' ? p.to : undefined);
  if (seller !== undefined) record.seller = seller;
  if (p.kind !== 'standing' && (a === null || a.p.kind === 'standing')) record.dealHeld = state.steps.length > 0; // 8.1-04
  if (a !== null && a.p.kind !== 'standing') {
    // 8.3-05: a decline that the other side got is this business's own. It ended the deal when it reached them.
    const e = state.ended;
    if (e === null || !e.sent) record.dealDeclined = false;
    else if (e.at !== null && r !== null) record.dealDeclined = e.at <= r;
  }
  if (a !== null && a.p.kind === 'standing' && !state.own.includes(a.p.from) && outside.standingInForce !== undefined) record.standingInForce = outside.standingInForce;
  const theirs = a !== null && ((a.p.kind === 'standing' && !state.own.includes(a.p.from)) || (state.proposals[a.digest] !== undefined && state.proposals[a.digest].by === 'other'));
  if (theirs && outside.answeredSignerValid !== undefined) record.answeredSignerValid = outside.answeredSignerValid;
  // Was their proposal open when this step reached them (8.2-02)? This record closed it when a later step of theirs
  // reached this business; an earlier answer of this business closed it when it reached them.
  const q = a === null ? undefined : state.proposals[a.digest];
  if (q !== undefined && q.by === 'other') {
    const earlier = q.replaced.map((d) => find(state, d));
    if (q.closed || (state.agreement && state.agreement.state === 'made')) record.answeredOpen = false;
    else if (r !== null && earlier.some((s) => s.reached !== null && s.reached <= r)) record.answeredOpen = false;
    else if (r !== null && earlier.every((s) => s.reached !== null)) record.answeredOpen = true;
  }
  if (p.kind === 'deliver' && a !== null) {
    // Over an accept of this business, which the other side got: did it make the agreement, by this record?
    const made = state.agreement && state.agreement.step === a.digest ? state.agreement : null;
    if (a.p.kind === 'accept' && a.sent && (made === null || made.state === 'made')) record.madeAgreement = made !== null;
  }
  // No `followsHeld` here: whether the OTHER side holds the agreement that `follows` names is its own fact (8.9-04).
  stepFacts(state, p, a, record);
  return { again: false, answered: a === null ? undefined : a.compact, record };
}

/** The steps this business may sign at `now`, by its own record: `{ kind, answers }`, `answers` a step digest or null. */
export function maySend(state, now) {
  if (!isTime(now)) throw new TypeError('now is a NumericDate');
  const out = [];
  const mine = (d) => d !== null && state.own.includes(d);
  const role = mine(state.seller) ? 'seller' : mine(state.buyer) ? 'buyer' : null;
  const can = (kind, answers) => { if (!out.some((x) => x.kind === kind && x.answers === answers)) out.push({ kind, answers }); };
  if (state.ended) return out; // 8.3-05
  if (state.agreement) {
    // 8.7-07: in a deal whose agreed terms carry `quantity`, the seller may deliver until its delivers state that quantity.
    const terms = find(state, state.agreement.terms);
    const whole = terms && terms.p.kind === 'order' && state.session === null ? terms.p.quantity : undefined;
    const more = whole !== undefined && quantityUnits(deliveredOf(state, whole)) < quantityUnits(whole);
    if (role === 'seller' && (state.session || state.delivers.length === 0 || more)) can('deliver', state.agreement.step); // 8.7-01, 12-10
    if (role === 'buyer') for (const d of [...state.delivers, ...state.steps.filter((s) => s.p.kind === 'deliver' && s.p.period_end !== undefined).map((s) => s.digest)]) if (state.confirms[d] === undefined) can('confirm', d);
    if (state.agreement.state === 'made') return out;
  }
  if (state.steps.length === 0) { // over a standing step (8.1-02): any business but its seller
    if (state.standing && !mine(state.standing.p.from) && (state.standing.p.until === undefined || now < state.standing.p.until)) {
      can('order', state.standing.digest);
      if (state.standing.p.negotiable !== false) can('offer', state.standing.digest);
    }
    return out;
  }
  const proposes = role === 'seller' ? ['quote'] : role === 'buyer' ? ['offer', 'order'] : PROPOSALS;
  for (const s of state.steps) {
    if (s.sent) continue;
    const a = s.p.answers === undefined ? null : find(state, s.p.answers);
    if (PROPOSALS.includes(s.p.kind) && otherOpenAt(state, s.digest, now)) {
      can('accept', s.digest); can('decline', s.digest); can('request', s.digest); // 8.3-01 a, 8.3-05, 8.4-01
      for (const k of proposes) if (ANSWERS[k].includes(s.p.kind) && !(k === 'offer' && s.p.negotiable === false)) can(k, s.digest);
    } else if (asksMoreTime(s.p, a) && state.proposals[a.digest] !== undefined && state.proposals[a.digest].by === 'own' && ownOpenAt(state, a.digest, now).open !== false && now < a.p.until) {
      can(a.p.kind, s.digest); // 8.4-03: the same step again, with a later until
    } else if (isSealedCall(s) && now < s.p.until) {
      if (now < s.p.sealed_until) { if (!state.round || !state.round.counts) can('sealed', s.digest); } // 11-02: one sealed step in a deal
      else if (state.round && state.round.counts && !state.steps.some((x) => x.sent && PROPOSALS.includes(x.p.kind))) for (const k of proposes.filter((x) => x !== 'order')) can(k, s.digest); // 11-04
      can('decline', s.digest);
    } else if (s.p.kind === 'request' && a === null && !isSealedCall(s) && (s.p.until === undefined || now < s.p.until) && !state.steps.some((x) => x.sent && !x.refused)) {
      for (const k of proposes) can(k, s.digest);
      can('decline', s.digest);
    }
  }
  return out;
}

/** The state without the steps' bytes: for a screen, a log or a test. */
export function summaryOf(state) {
  const mine = (d) => d !== null && state.own.includes(d);
  // A proposal of this business is open to the other side until a later step of this business closes it (8.2-02):
  // later by `iat`. So the one that no step of this business is later than.
  const lastOwn = state.steps.reduce((m, s) => (s.sent && s.closes && (m === null || isLater(s, m)) ? s : m), null);
  const stillOpen = (d, q) => !q.closed && (q.by === 'own' ? lastOwn === null || !laterThan(lastOwn.p.iat, lastOwn.digest, q.iat, d) : q.replaced.length === 0);
  return {
    deal: state.deal, seller: state.seller, buyer: state.buyer,
    side: mine(state.seller) ? 'seller' : mine(state.buyer) ? 'buyer' : null,
    steps: state.steps.map((s) => ({ step: s.digest, kind: s.p.kind, sent: s.sent, at: s.at, ...(s.reached === null ? {} : { reached: s.reached }), ...(s.notedAt == null ? {} : { notedAt: s.notedAt }), ...(s.refused ? { refused: true } : {}) })),
    open: state.agreement && state.agreement.state === 'made' ? [] : Object.entries(state.proposals).filter(([d, q]) => stillOpen(d, q)).map(([d, q]) => ({ step: d, by: q.by })),
    agreement: state.agreement, ended: state.ended,
    delivers: state.delivers, confirms: state.confirms,
    session: state.session, round: state.round,
  };
}
