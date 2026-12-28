// EXPERIMENTAL (OBT Part 2, version 1, draft): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// The cancel note: a business's signed word that one of its Agent Permits is cancelled.
//   header   {"alg":"ES256","typ":"obt-cancel+jwt"}
//   payload  {"iat":<NumericDate>,"obt":{"from":"<the business's key digest>","permit":"<the permit digest>"}}
//            `iat` is a registered name and stands at the top level; `from` and `permit` are OBT's own and are in
//            `obt` (Part 0, the naming rule; obtClaim.mjs). The `typ` names the note: it has no other version mark.
// It is signed with the holder key of the Business Key that `from` names, and with no other key: no permit's key
// signs one, so no agent cancels another agent. It is final, as a cancel is (Part 2 OBT-PMT-9-01): no note takes it
// back. It is not a step: it has no kind, starts no deal and answers no step.
//
// Why: the status list is a pull. After a cancel, a receiver that keeps a list accepts the agent until it reads the
// list again (at most `ttl` seconds), and a step binds the business until the `exp` of the last list that showed the
// permit valid (OBT-PMT-9-05). A cancel note is the push: from the time a receiver took it, the receiver refuses the
// permit, whatever list it holds, and a step that it receives after that time does not bind the business.
//
// checkCancelNote(note, options) -> { ok: true, code: 'ok', from, permit, iat, digest }
//                                 | { ok: false, code, detail }
//   signer   the Business Key that the checker holds for the note's `from`: { keyDigest, publicKey }. A receiver takes
//            a note only from a business whose key it holds: it has no kept list of any other.
//   now      the time of the check (a Date). A note whose `iat` is more than 300 seconds after it is not taken yet.
// The check reads no network.
//
// makeCancelStore(): what a receiver remembers of the notes it took. See there.
import { readNote, noteClaimsFault, noteClaimsOf, GOT_TYP } from './got.mjs';
import { stepDigestOf } from './step.mjs';
import { STATUS_LIST_MAX_LIFE_S } from './index.mjs';
import { subtleOf } from './webCrypto.mjs';
import { isDate, isObject } from './basics.mjs';

export const CANCEL_TYP = 'obt-cancel+jwt';
/** A note whose `iat` is more than this after the checker's clock is not taken yet: the room for two clocks. */
export const CANCEL_MAX_AHEAD_S = 300;
/** How many permits of one business a receiver's store holds notes of at one time. Past it: `busy`. */
export const CANCEL_NOTES_PER_BUSINESS = 64;
/**
 * How many notes of ONE permit still in force (`iat` less than a life of a list before the clock) the store holds, each
 * by its digest, so that the same note again keeps its own time (Part 2 OBT-PMT-9.1-04). Past it: `busy`, as past the
 * permits of a business. The business sends one new note before the last is two hours old: one or two are in force.
 */
const NOTES_KEPT_PER_PERMIT = 8;
/** Each code of the check, in the order of the check. */
export const CANCEL_CODES = Object.freeze(['ok', 'not_compact', 'bad_base64url', 'not_json', 'bad_header', 'bad_payload', 'no_key', 'wrong_key', 'bad_signature', 'not_yet']);

const enc = new TextEncoder();
const KEY = /^obt-key:sha256:[A-Za-z0-9_-]{43}$/u;
const PERMIT = /^obt-permit:sha256:[A-Za-z0-9_-]{43}$/u;
const DIGEST = /^sha256:[A-Za-z0-9_-]{43}$/u;
const iso = (s) => new Date(s * 1000).toISOString();

/** The name of a cancel note: over its header and payload as sent, as a step digest is (Part 11 OBT-TRM-6.2-01). */
export const cancelNoteDigestOf = (note, subtle = subtleOf()) => stepDigestOf(note, subtle);

async function verifies(subtle, jwk, r) {
  if (r.signature.length !== 64) return false;
  try {
    const key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, r.signature, enc.encode(r.signingInput));
  } catch { return false; }
}

const fail = (code, detail) => ({ ok: false, code, detail });

/** The form of a note: its parts as read, or the refusal. Nothing here needs a key. */
function formOf(note) {
  const r = readNote(note, fail);
  if (!r.ok) return r;
  const h = r.header;
  if (Object.keys(h).length !== 2 || h.alg !== 'ES256' || h.typ !== CANCEL_TYP) return fail('bad_header', `the header is exactly alg ES256 and typ ${CANCEL_TYP}`);
  // The claims as one flat object: `iat` of the top level, `from` and `permit` of `obt`.
  const levels = noteClaimsFault(r, ['iat'], fail);
  if (levels !== null) return levels;
  const p = r.payload;
  if (Object.keys(p).sort().join(',') !== 'from,iat,permit') return fail('bad_payload', 'a cancel note has exactly `iat`, and in `obt` exactly from and permit');
  if (typeof p.from !== 'string' || !KEY.test(p.from) || typeof p.permit !== 'string' || !PERMIT.test(p.permit) || !isDate(p.iat)) return fail('bad_payload', 'a member is not in its form');
  return r;
}

/**
 * What a note NAMES, when it is in its form: { ok: true, from, permit, iat }. It is NOT held to its signature: a door
 * reads `from` here to find the Business Key that it holds for that business, and then makes the whole check.
 */
export function peekCancelNote(note) {
  const r = formOf(note);
  if (!r.ok) return r;
  return { ok: true, from: r.payload.from, permit: r.payload.permit, iat: r.payload.iat + 0 };
}

/** The check of a cancel note: its form, the key that signed it, its time. In that order. */
export async function checkCancelNote(note, options = {}) {
  const { signer, now, subtle = subtleOf() } = options;
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new TypeError('now is the time of the check: a Date');

  // ---- the form ----
  const r = formOf(note);
  if (!r.ok) return r;
  const p = r.payload;

  // ---- the key: the holder key of the Business Key that `from` names, and no other ----
  // A permit as the signer is no Business Key: a permit's key signs no cancel note.
  if (!isObject(signer) || typeof signer.keyDigest !== 'string' || signer.permitDigest !== undefined || !isObject(signer.publicKey)) return fail('no_key', 'the checker holds no Business Key for this note');
  if (signer.keyDigest !== p.from) return fail('wrong_key', 'the Business Key the checker holds is not the one `from` names');
  if (!(await verifies(subtle, signer.publicKey, r))) return fail('bad_signature', 'the signature does not verify with the holder key of the Business Key that `from` names');

  // ---- the time: not dated after the check. An old note is still a cancel: a cancel is final. ----
  if (p.iat > Math.floor(now.getTime() / 1000) + CANCEL_MAX_AHEAD_S) return fail('not_yet', `the note is dated ${iso(p.iat)}, after the time of the check`);

  // `iat + 0`: a payload may write the first date as -0; the answer names it 0.
  return { ok: true, code: 'ok', from: p.from, permit: p.permit, iat: p.iat + 0, digest: await cancelNoteDigestOf(note, subtle) };
}

/**
 * What a receiver remembers of the cancel notes it took. For ONE process: a receiver with more than one needs a store
 * that they share.
 *
 *   take(checked)              `checked`: what checkCancelNote answered for a note that passed. It answers
 *                                { took: true, at, again, kept }
 *                                    at     the receiver's time when it FIRST took THIS note (the same note again gives
 *                                           the same `at` while the store holds it: Part 4 OBT-PRS-5.1-10, Part 11
 *                                           OBT-TRM-7-25). A further note for the same permit gets the time of its own
 *                                           take, and holds the permit's refusal one life of a list from it (Part 2
 *                                           OBT-PMT-9.1-04); `cancelledAt` keeps the first time
 *                                    again  true for the same note again
 *                                    kept   false for an OLD note (see below): it is taken, and it needs no memory
 *                                { took: false, code: 'busy' }   no room for a note of that business (or in all)
 *   cancelledAt(permit, from)  the `at` of the FIRST note that the store holds for that permit of THAT business, or null.
 *                              `from` is the permit's own `sub_id`: a note of business B that names a permit of
 *                              business A never counts. This is the hook that checkPermit asks (`cancelledAt`).
 *   keptListsUsable(from)      false after a `busy` for that business (or for all): the receiver could not record a
 *                              cancel, so it relies on no status list of that business that it read before (it reads
 *                              the list again at each check), for as long as a list may live after the last `busy`.
 *
 * How long a note is held: at least the longest life of a list (Part 3 OBT-RCP-9.3-02), counted from the later of the
 * time the receiver took it and the note's own `iat`, for the last note of that permit that it took. No list that the
 * business signed before the note lives longer, so after that time every list in force was signed after the cancel and
 * shows it. The store never forgets a note on a read: it makes room only when a new note needs it, and then only of
 * notes whose time has passed. The business sends a new note for a permit that an issuer issued before the last one is
 * that old, until the issuer's lists show the cancel (Part 2 OBT-PMT-5.8-03): one note per permit, held on, takes no
 * more room.
 *
 * An OLD note (its `iat` is the longest life of a list or more before the take) takes no room: no list from before
 * it is in force any more. So someone who holds old notes of a business cannot spend that business's room with them.
 *
 * `now` gives the receiver's clock as a NumericDate (whole seconds): the same clock that its checks use.
 */
export function makeCancelStore({ now = () => Math.floor(Date.now() / 1000), perBusiness = CANCEL_NOTES_PER_BUSINESS, max = 16384, keepFor = STATUS_LIST_MAX_LIFE_S } = {}) {
  if (typeof now !== 'function') throw new TypeError('now is a function');
  for (const n of [perBusiness, max, keepFor]) if (!Number.isSafeInteger(n) || n < 1) throw new TypeError('perBusiness, max and keepFor are whole numbers above 0');
  const clock = () => { const t = now(); if (!isDate(t)) throw new TypeError('now gives a NumericDate: a whole number of seconds from 0'); return t; };
  // `${from} ${permit}` -> { from, at, until, taken }: both parts are in their forms, so neither holds a space. `at` is
  // the first take for the permit; `taken` holds each note of it by its digest: { at, iat }.
  const notes = new Map();
  const held = new Map(); // from -> how many notes of it the store holds
  const busy = new Map(); // from -> until when its kept lists are not relied on
  let allBusyUntil = 0; // the same for every business: when `busy` itself has no room
  const nameOf = (from, permit) => `${from} ${permit}`;
  /** Makes room: the notes whose time has passed leave. Only a take that needs room calls it. */
  const makeRoom = (t) => {
    for (const [name, n] of notes) {
      if (n.until > t) continue;
      notes.delete(name);
      const left = held.get(n.from) - 1;
      if (left === 0) held.delete(n.from); else held.set(n.from, left);
    }
  };
  const full = (from) => (held.get(from) ?? 0) >= perBusiness || notes.size >= max;
  /**
   * A full store never forgets a note that still counts: it says so, and the kept lists of that business stop
   * counting. When this table has no room either, the kept lists of every business stop counting.
   */
  const refuseBusy = (from, t) => {
    for (const [f, until] of busy) if (until <= t) busy.delete(f);
    if (busy.size >= max && !busy.has(from)) allBusyUntil = Math.max(allBusyUntil, t + keepFor);
    else busy.set(from, t + keepFor);
    return { took: false, code: 'busy' };
  };
  return {
    take(checked) {
      if (!isObject(checked) || checked.ok !== true || typeof checked.from !== 'string' || !KEY.test(checked.from) || typeof checked.permit !== 'string' || !PERMIT.test(checked.permit)
        || !isDate(checked.iat) || typeof checked.digest !== 'string' || !DIGEST.test(checked.digest)) throw new TypeError('take needs the answer of checkCancelNote for a note that passed');
      const t = clock();
      const name = nameOf(checked.from, checked.permit);
      const known = notes.get(name);
      if (known) {
        // 9.1-04: the notes of one permit count as one. The same note again changes nothing (its own `at`); a further
        // note gets the time of this take and holds the permit a life of a list from it; an old one needs no memory.
        for (const [d, n] of known.taken) if (n.iat + keepFor <= t && d !== checked.digest) known.taken.delete(d);
        const same = known.taken.get(checked.digest);
        if (same) return { took: true, at: same.at, again: true, kept: true };
        if (checked.iat + keepFor <= t) return { took: true, at: t, again: false, kept: false };
        if (known.taken.size >= NOTES_KEPT_PER_PERMIT) return refuseBusy(checked.from, t);
        known.taken.set(checked.digest, { at: t, iat: checked.iat });
        known.until = Math.max(known.until, Math.max(t, checked.iat) + keepFor);
        return { took: true, at: t, again: false, kept: true };
      }
      if (checked.iat + keepFor <= t) return { took: true, at: t, again: false, kept: false };
      if (full(checked.from)) makeRoom(t);
      if (full(checked.from)) return refuseBusy(checked.from, t);
      notes.set(name, { from: checked.from, at: t, until: Math.max(t, checked.iat) + keepFor, taken: new Map([[checked.digest, { at: t, iat: checked.iat }]]) });
      held.set(checked.from, (held.get(checked.from) ?? 0) + 1);
      return { took: true, at: t, again: false, kept: true };
    },
    cancelledAt(permit, from) {
      if (typeof permit !== 'string' || typeof from !== 'string') return null;
      return notes.get(nameOf(from, permit))?.at ?? null;
    },
    keptListsUsable(from) {
      const t = clock();
      return !(allBusyUntil > t) && !((busy.get(from) ?? 0) > t);
    },
    /** How many notes the store holds now. */
    get size() { return notes.size; },
  };
}

// ---- the door: a receiver's whole word on ONE cancel note (Part 4, version 1, draft) ----
//
// A cancel note comes to a door in a POST with the field `OBT-Cancel` and nothing else of OBT: no key, no permit, no
// step, no proof. It needs no presentation: the note proves itself, and a note that comes again changes nothing.
//
// takeCancel(note, options) -> { ok: true, code: 'ok', got, at, again, kept, from, permit }
//                            | { ok: false, code, word, detail }
//   now       the receiver's clock (a Date)
//   takes     true when the receiver's door file names `cancel` in `takes.kinds` (door.mjs DOOR_CANCEL). Else the door
//             takes no cancel note: `not_taken`
//   own       the key digest of the receiver's own Business Key: the `from` of its signed word
//   keyOf     async (from) => the Business Key that the receiver holds for that business ({ keyDigest, publicKey }),
//             or nothing. A receiver takes a note only from a business whose key it holds
//   store     the receiver's store of cancel notes (makeCancelStore)
//   signGot   async ({ note, at, from, to }) => the got note (obt-got+jwt, compact) with exactly those values, signed
//             with this receiver's holder key, or with a permit that holds the act `got` (then with `permit`)
// `got` is the receiver's signed word that it took the note, and when (got.mjs checkCancelGot): `at` is the time of
// the FIRST take of THAT note while the store holds it (a further note for the permit has its own). The business keeps it: a step that this receiver takes after `at`
// under that permit does not bind the business (Part 2 OBT-PMT-8.4-01).
//
// A refusal has a word, as a refused step has: `final` (the same note will be refused again) or `again`.
// ONE answer, `not_verified`, for a note of a business whose key the door does not hold and for a note whose
// signature does not verify: two answers would tell anyone whose key a receiver holds (who its customers are).
// (The two cases can still differ in the time that the answer takes: the door's host evens that out if it must.)

/** The request field that carries a cancel note, and the answer's fields. */
export const CANCEL_FIELD = 'OBT-Cancel';
/** Each answer of a door to a cancel note, with its word. */
export const CANCEL_DOOR_CODES = Object.freeze({
  ok: null,
  not_taken: 'final',
  not_compact: 'final', bad_base64url: 'final', not_json: 'final', bad_header: 'final', bad_payload: 'final',
  not_verified: 'final',
  not_yet: 'again', busy: 'again',
});

export async function takeCancel(note, options = {}) {
  const { now, takes, own, keyOf, store, signGot, subtle = subtleOf() } = options;
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new TypeError('now is the receiver\'s clock: a Date');
  if (typeof takes !== 'boolean') throw new TypeError('takes is true when the receiver\'s door file names `cancel`, else false');
  if (typeof own !== 'string' || !KEY.test(own)) throw new TypeError('own is the key digest of the receiver\'s own Business Key');
  if (typeof keyOf !== 'function' || typeof signGot !== 'function' || !isObject(store) || typeof store.take !== 'function') throw new TypeError('keyOf and signGot are functions, and store is the receiver\'s store of cancel notes');
  const refuse = (code, detail) => ({ ok: false, code, word: CANCEL_DOOR_CODES[code], detail });

  if (!takes) return refuse('not_taken', 'this door takes no cancel note: its door file names no `cancel`');
  const named = peekCancelNote(note);
  if (!named.ok) return refuse(named.code, named.detail);
  // A note that names the receiver's own business is not for this door: a business tells its own signer.
  if (named.from === own) return refuse('not_verified', 'the note is not one that this door can hold to a business whose key it holds');
  const signer = (await keyOf(named.from)) ?? null;
  const checked = await checkCancelNote(note, { signer, now, subtle });
  if (!checked.ok) {
    if (checked.code === 'not_yet') return refuse('not_yet', checked.detail);
    return refuse('not_verified', 'the note is not one that this door can hold to a business whose key it holds');
  }
  const taken = store.take(checked);
  if (!taken.took) return refuse('busy', 'the door holds as many cancel notes as it has room for: it relies on no status list of that business that it read before');

  const want = { note: checked.digest, at: taken.at, from: own, to: checked.from };
  const got = await signGot({ ...want });
  // The receiver's own signer: what it gave is the note that was asked for, or the door gives nothing.
  const read = readNote(got, () => null);
  const g = read === null ? null : noteClaimsOf(got);
  if (read === null || g === null || read.header.typ !== GOT_TYP || g.note !== want.note || g.at !== want.at || g.from !== want.from || g.to !== want.to || Object.hasOwn(g, 'got')) {
    throw new TypeError('signGot did not give the got note that it was asked for (note, at, from, to)');
  }
  return { ok: true, code: 'ok', got, at: taken.at, again: taken.again, kept: taken.kept, from: checked.from, permit: checked.permit };
}

/**
 * The HTTP answer of a door to a cancel note: { status, fields }. 200 with the receiver's signed word in `OBT-Got`;
 * 422 with `OBT-Problem`: the code and its word as one text (`busy;again`), as a door answers a refused call.
 */
export function httpCancelAnswerOf(result) {
  if (!isObject(result) || typeof result.ok !== 'boolean') throw new TypeError('the answer of takeCancel');
  return result.ok ? { status: 200, fields: [['OBT-Got', result.got]] } : { status: 422, fields: [['OBT-Problem', `${result.code};${result.word}`]] };
}
