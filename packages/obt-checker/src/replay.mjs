// EXPERIMENTAL (OBT Part 11): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// A third party is shown ONE business's record of a deal (a deal file) and reads it: which steps pass the check
// (checkStep, clause 9), what the record makes of them (deal.mjs), and on whose word the agreement's time rests.
// Version 0 says that a third party "relies on the receiver's record" (9-03, 9-07) and gives that record no form.
//
// A deal file:
//   { form: 'obt-deal-file-draft-1',
//     own:          the key digests of the Business Keys of the business whose record this is
//     keys?:        the Business Keys that the business checked the steps and the notes of the file with, each in
//                   its compact form with no KB-JWT (it ends with `~`), as it got or made it (J-02)
//     permits?:     the Agent Permits it checked them with, in the same form
//     cancels?:     (version 1, draft) the cancel notes of the record (Part 2 clause 9.1), each with the receiver's
//                   signed word for it: { note, got, sentAt?, notedAt? }. `note`: the cancel note; `got`: the got note
//                   with `note` (Part 11 OBT-TRM-7-25), both in compact form; `sentAt`, `notedAt`: the business's own
//                   call (when it sent the note, when it got the answer that carried the word), both or none: with
//                   them the reader holds the word's time to that call (7-12). A step under a permit that its receiver
//                   got AFTER the time of that receiver's word for a cancel note of that permit, signed by the business
//                   that the permit is of, does not bind that business (Part 2 OBT-PMT-8.4-01): `after_cancel_note`,
//                   and the step is not of the record. A note or a word that does not pass: `cancel_refused`,
//                   `cancel_word_refused` (problems with `entry` null and `cancel`: the place in the list)
//     entries:      the record, in the order of its times (7-04), each step once:
//       { step, at,              the compact step, and when the business got it, or sent it
//         got?,                  for a step it SENT: the other side's got note for it (got.mjs), in compact form
//         notedAt?,              with `got`: when the business got the answer that carried that note, on its own
//                                clock; not before `at` (7-12, and the last sentence of 7-13)
//         reached?,              for a step it SENT: when the other side got it. With `got`: the note's `at`
//         refusedNote?,          for a step it SENT: the other side's refusal note for it (refused.mjs), in compact
//                                form. Beside it, 7-19 decides whether "the other side got the step" counts
//         refusalNotedAt?,       with `refusedNote`: when the business got the answer that carried that note. Of the
//                                two notes, the one that came first decides (7-19)
//         refused?,              for a step it GOT: true when its check refused it only because it came late
//         standingInForce?, railRefHeld?, answeredSignerValid?,      the facts no step holds (deal.mjs)
//         permitStatus?,         for a step signed under a permit (9-04): the permit's status list token that the
//                                receiver of the step read in its check, and kept (Part 2 OBT-PMT-8.4-01), in compact
//                                form. The reader gives it to its own permit check (`checkPermit`, the fourth
//                                argument), which reads it for the step's receive time and fetches nothing
//         standingStatus? }      for a step over a standing step that names a status entry (10-01): the seller's
//                                status list token that was in force when the seller got the step (10-05), in compact
//                                form. The reader computes the fact from it (standing.mjs) with the seller's Business
//                                Key, and does NOT read `standingInForce` of that entry
//   }
// A deal file names no groups of keys of one business (8.7-06): the reader takes them from the Business Keys it holds.
// The file and each entry hold these members and no other, and the entries are in the order of their `at` (two
// entries may have one `at`). A file that is not so, or that is over DEAL_FILE_LIMITS, is refused whole (`bad_file`).
//
// The file holds a key and a permit as the business got it, never its status at that time: that a key or a permit was
// valid when its step was got is the business's own word (J-01), or the word of the reader's own check below.
//
// replayDeal(file, { signerOf, checkKey, checkPermit, sameBusiness, subtle }):
//   signerOf(p, at, kept)  `kept` is `{ statusListToken }` when the entry of a step holds `permitStatus`, else `{}`:
//                    a reader that holds the permit reads its status at `at` from that kept list (8.4-01).
//                    For the payload p of a step, of a got note or of a refusal note, and the time `at` its receiver got it (for a note:
//                    the time the note states): the Business Key ({ keyDigest, publicKey, exp }) or the Agent Permit
//                    ({ permitDigest, publicKey, subId, acts, admExp }) that the reader itself holds and checked for
//                    that time (Part 1 clause 8.2, Part 2 clause 8.4). undefined: it holds none. It may give its
//                    answer later (a promise). The reader refuses a step or a note whose key's `exp`, or permit's
//                    `admExp`, is not after `at` (9-03, 9-04).
//   checkKey(key, at)   the reader's OWN check of a Business Key that the file carries (checkKey of index.mjs, Part 1
//                    clause 8.2), for the time `at`: { verdict, keyDigest, claims, complete, steps }. Left out: the
//                    reader reads no key of the file.
//   checkPermit(permit, keyResult, at, kept)   its own check of an Agent Permit that the file carries (checkPermit of
//                    permit.mjs, Part 2 clause 8.4), for the time `at`: { verdict, permitDigest, signer }. `kept` is
//                    `{ statusListToken }` when the entry of the step holds `permitStatus`, else `{}`: the reader
//                    gives that token to permit.mjs's checkPermit as its option `statusListToken`. `keyResult`
//                    is the answer of checkKey for the Business Key of the step's `from`, when the file carries that
//                    key and the reader gave checkKey; else undefined: the reader then uses a key it holds. Left out:
//                    the reader reads no permit of the file.
//                    The reader finds the key or the permit that signed a step or a got note in the file first: the
//                    key of `keys` whose key digest is the payload's `from`, or the permit of `permits` whose permit
//                    digest is its `permit`, when the reader's own check says it is valid (a key check that is not
//                    complete: for its key binding alone, as a call has it in Part 4 6-01 (2)). Else in what the
//                    reader holds: signerOf (J-04). A key or a permit that no entry names is not read.
//                    A file comes from outside, so the reader holds what its checks give to its form: a key with no
//                    whole-number `exp`, or whose `cnf.jwk` is no public key of P-256, and a permit signer with no
//                    whole-number `admExp`, are not relied on. The checks are asked only for a text that is a step
//                    (9-01, 9-02) or a got note of its step, and once for one text and one time in a read.
//   sameBusiness     the groups of key digests that the READER matched as one business (8.7-06). Default: none
// Every reader takes the same 300 seconds between two clocks (IAT_TOLERANCE of step.mjs: for the time of a got
// note, and for the `iat` of each step against the time its receiver got it) and the same size of a file
// (DEAL_FILE_LIMITS). No option sets either: the same file gets the same answer from each reader.
//
// It gives { ok, problems, entries, summary, rests }:
//   entries    for each entry of the file: { step, kind, sent, code, notChecked, time, keptLists }
//                keptLists   the kept status lists of the entry that the read was given: 'permitStatus' (it went to
//                            the reader's permit check, or to signerOf), 'standingStatus' (it gave its answer). A kept
//                            list is the other business's own signed word on a status at the entry's time. It proves
//                            nothing of that time itself: for a step the business got, the time is its own word
//                step   the step digest; null when the entry holds no compact step
//                code   the code of checkStep; 'again' for a step the file holds already; null: no step
//                time   whose word the step's receive time is; null for a step the file holds already:
//                         'record'    the business's own: when it got the step
//                         'got_note'  the other side's: its signed got note, checked here
//                         'claimed'   the business says when the other side got it, and shows no note
//                         'none'      the record does not hold when the other side got it: the check used the send time
//   summary    summaryOf(the state): deal.mjs
//   rests      null with no agreement; else { agreement: 'made' | 'undecided', on, by, ownWord, notChecked }
//                on   for the step that made the agreement:
//                       'deliver'   the seller's signed deliver over the buyer's own accept or order (9-07)
//                       'confirm'   the buyer's signed confirm of a deliver over the seller's own accept
//                       'got_note'  the other side signed when it got that step
//                       'claimed'   the business says when the other side got its step, with no note
//                       'record'    the business's own word on when it got the other side's step
//                       null        the agreement is not decided
//                by   the key digest that signed what `on` names (the deliver, the confirm, the note), or, for
//                     'claimed' and 'record', the own key of the business in the step that made the agreement.
//                     A reader that knows who showed it the file compares: `by` of that same business is its own word.
//                ownWord   what also decides the agreement and is the word of the business alone, whatever `on` says:
//                       'whole'          that the file holds every step of the deal: a file can leave out a decline,
//                                        or a later proposal, and no signature shows it
//                       'got_times'      when the business got the other side's steps (what was open, and when)
//                       'outside_facts'  a fact no step holds, that an entry states (standingInForce, railRefHeld,
//                                        answeredSignerValid)
//                notChecked   the rows that the check of the agreement's own step did not make (its entry's
//                             `notChecked`). A file that leaves out a fact no step holds is read all the same: the
//                             key of the answered step is taken as not cancelled, and row 9-07 is named here.
//   problems   what the reader holds against the file: [{ entry, code, detail }]. `ok`: there is none.
//                bad_file             the file is not in its form, its entries are not in the order of their times,
//                                     or it is larger than a reader takes
//                step_refused         the check refuses a step of the file, and not only because it came late
//                step_twice           the file holds a step a second time: nothing of that entry is read
//                signer_ended         the key or the permit that signed a step had ended when its receiver got it
//                late_not_marked      a step the business got came late by the check, and the record does not say so
//                marked_late          the record says a step came late, and the check passes it
//                note_on_got_step     a got note or a refusal note on a step the business got: a note is for a step it sent
//                note_refused         the got note does not pass its check (got.mjs), or its signer had ended
//                refusal_note_refused the refusal note does not pass its check (refused.mjs), or its signer had ended
//                got_after_final_refusal  the entry says that the other side got the step (a got note, or `reached`)
//                                     beside its refusal note for it, and by 7-19 that does not count: the refusal's
//                                     code is one whose word is `final`, or the time is not after the refusal note's
//                reached_before_send  the other side is said to have got a step before the business sent it
//                reached_not_as_note  `reached` is not the `at` of the got note
//                not_recorded         the record cannot hold the step (applyStep refuses it)
//                kept_list_out_of_place   the entry holds a kept list that cannot speak of its step: `permitStatus`
//                                     on a step that names no permit, or `standingStatus` on a step that is over no
//                                     standing step of the file with a status entry. The member is not read; the rest
//                                     of the entry is (Annex J)
//                standing_status_refused  the entry holds a status list (`standingStatus`) that gives no answer for
//                                     the time the seller got the step: the file does not show that time, the reader holds no
//                                     Business Key of the seller, or the list cannot be read, is not the seller's, had
//                                     expired, or was issued after that time (10-02, 10-05). The fact is then not
//                                     shown: `standingInForce` of the entry is not read in its place
//
// A step the business SENT is held to the same rows as one it got, with the facts of the other side's record as far
// as this file shows them (recordForSent): a second deliver, a statement outside its period, a step of the wrong
// side are refused in the file of the business that sent them too.
import { subtleOf } from './webCrypto.mjs';
import { parseIJson } from './iJson.mjs';
import { b64urlToBytes, keyDigestOf, keyCheckGaps } from './index.mjs';
import { permitDigestOf } from './permit.mjs';
import { checkStep, stepDigestOf, IAT_TOLERANCE, stepMembersOf } from './step.mjs';
import { checkGot, checkCancelGot, noteClaimsOf } from './got.mjs';
import { checkCancelNote, peekCancelNote } from './cancel.mjs';
import { checkRefused } from './refused.mjs';
import { newDeal, applyStep, notesOf, recordFor, recordForSent, summaryOf, LATE_CODES } from './deal.mjs';
import { standingStatusAt } from './standing.mjs';
import { FORM_ROWS } from './receive.mjs';

export const DEAL_FILE_FORM = 'obt-deal-file-draft-1';
export const REPLAY_PROBLEMS = Object.freeze(['bad_file', 'step_refused', 'step_twice', 'signer_ended', 'late_not_marked', 'marked_late', 'note_on_got_step', 'note_refused', 'refusal_note_refused', 'got_after_final_refusal', 'reached_before_send', 'reached_not_as_note', 'not_recorded', 'standing_status_refused', 'kept_list_out_of_place', 'cancel_refused', 'cancel_word_refused', 'after_cancel_note']);
/**
 * The size of a file that every reader takes: the cost of a read is bounded by it. Fixed: no option sets it.
 * `stepChars`: the characters of a step, a got note, a refusal note, a key or a permit (J-03).
 */
export const DEAL_FILE_LIMITS = Object.freeze({ entries: 1024, own: 16, stepChars: 65536, keys: 64, permits: 64, cancels: 64 });

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isTime = (n) => Number.isSafeInteger(n) && n >= 0;
const isFlag = (v) => v === undefined || typeof v === 'boolean';
const isGroups = (v) => Array.isArray(v) && v.every((g) => Array.isArray(g) && g.every((d) => typeof d === 'string'));
/** A Business Key or an Agent Permit as its holder keeps it (RFC 9901 clause 4): the signed JWT, its disclosures, and no KB-JWT after the last `~`. */
const HELD = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+~(?:[A-Za-z0-9_-]+~)*$/u;
/** The claims of a step of the file, as one flat object (step.mjs), or null. */
/**
 * The members of an entry's step, for the reader's own questions (who sent it? which kind? which permit?): one flat
 * object. NO_MEMBERS for a text that is a compact form with a payload that is an I-JSON object outside the two levels
 * of a step: the reader can ask it nothing, and the step's own check names it (9-02, `bad_payload`). null for a text
 * that is no compact form with an object as its payload.
 */
const NO_MEMBERS = Object.freeze({});
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const payloadOf = (compact) => {
  const members = stepMembersOf(compact);
  if (members !== null) return members;
  if (typeof compact !== 'string') return null;
  const part = compact.split('.')[1];
  if (typeof part !== 'string' || !/^[A-Za-z0-9_-]+$/.test(part) || part.length % 4 === 1) return null;
  let payload;
  try { payload = parseIJson(strictText.decode(b64urlToBytes(part))); } catch { return null; }
  return isObject(payload) ? NO_MEMBERS : null;
};
/** The key or the permit the reader holds had ended at `at`: a key is valid before its `exp`, a permit before its `admExp`. */
const endedAt = (signer, at) => isObject(signer) && ((Number.isSafeInteger(signer.exp) && !(at < signer.exp)) || (Number.isSafeInteger(signer.admExp) && !(at < signer.admExp)));

/** The members of a deal file and of an entry: a closed list, as a step's payload has one. */
// A deal file names no groups of keys (`sameBusiness`): the reader takes them from the Business Keys it holds (8.7-06).
const FILE_MEMBERS = Object.freeze(['form', 'own', 'keys', 'permits', 'entries', 'cancels']);
/** The members of an entry of `cancels`: a cancel note, the receiver's signed word for it, and the business's own call. */
const CANCEL_MEMBERS = Object.freeze(['note', 'got', 'sentAt', 'notedAt']);
// `refusedNote`: the other side's refusal note for a step the business sent (7.2). `notedAt`: with `got`, when the
// business got the answer that carried that got note, on its own clock (the time that 7-12 holds the note's `at` to,
// and that 7-13 reads). `refusalNotedAt`: the same for the refusal note (7-19: the note that came first decides).
const ENTRY_MEMBERS = Object.freeze(['step', 'at', 'got', 'notedAt', 'reached', 'refusedNote', 'refusalNotedAt', 'refused', 'standingInForce', 'railRefHeld', 'answeredSignerValid', 'standingStatus', 'permitStatus']);
const onlyOf = (o, names) => Object.keys(o).every((k) => names.includes(k));

/** The file's form, order and size. It gives the first fault as a text, or null. */
function faultOf(file) {
  const limits = DEAL_FILE_LIMITS;
  if (!isObject(file) || file.form !== DEAL_FILE_FORM) return `a deal file has the form ${DEAL_FILE_FORM}`;
  if (!onlyOf(file, FILE_MEMBERS)) return 'a deal file has the members form, own, entries and, when there, keys, permits and cancels, and no other';
  if (!Array.isArray(file.own) || file.own.length === 0 || !file.own.every((d) => typeof d === 'string')) return 'own is the list of the key digests of the business whose record this is';
  if (file.own.length > limits.own) return `own holds more than ${limits.own} keys`;
  for (const [name, what] of [['keys', 'Business Key'], ['permits', 'Agent Permit']]) {
    const list = file[name];
    if (list === undefined) continue;
    if (!Array.isArray(list)) return `${name} is a list`;
    if (list.length > limits[name]) return `${name} holds more than ${limits[name]} texts`;
    // Read by index ([...list]): `every` alone passes over a hole.
    if (![...list].every((x) => typeof x === 'string' && x.length <= limits.stepChars && HELD.test(x))) return `${name}: each is ${what === 'Agent Permit' ? 'an' : 'a'} ${what} in its compact form with no KB-JWT, of at most ${limits.stepChars} characters`;
  }
  if (file.cancels !== undefined) {
    if (!Array.isArray(file.cancels)) return 'cancels is a list';
    if (file.cancels.length > limits.cancels) return `cancels holds more than ${limits.cancels} cancel notes`;
    for (const [j, c] of [...file.cancels].entries()) {
      if (!isObject(c) || !onlyOf(c, CANCEL_MEMBERS) || typeof c.note !== 'string' || typeof c.got !== 'string') return `cancels ${j} has a cancel note (note) and the receiver's signed word for it (got), each in compact form`;
      if (c.note.length > limits.stepChars || c.got.length > limits.stepChars) return `cancels ${j}: a note is longer than ${limits.stepChars} characters`;
      // The business's own call: when it sent the note, and when it got the answer that carried the word. Both, or none.
      if ((c.sentAt === undefined) !== (c.notedAt === undefined)) return `cancels ${j}: sentAt and notedAt come together`;
      if (c.sentAt !== undefined && (!isTime(c.sentAt) || !isTime(c.notedAt) || c.notedAt > 253402300799 || c.notedAt < c.sentAt)) return `cancels ${j}: sentAt and notedAt are NumericDates, in that order`;
    }
  }
  if (!Array.isArray(file.entries)) return 'entries is the list of the record';
  if (file.entries.length > limits.entries) return `the file holds more than ${limits.entries} entries`;
  for (const [i, e] of file.entries.entries()) {
    // A NumericDate (to 253402300799): a reader's own checks make a Date of it, and a time past that is none.
    if (!isObject(e) || typeof e.step !== 'string' || !isTime(e.at) || e.at > 253402300799) return `entry ${i} has a step in compact form and the time \`at\`, a NumericDate`;
    if (!onlyOf(e, ENTRY_MEMBERS)) return `entry ${i} has a member that is not of an entry`;
    if (i > 0 && e.at < file.entries[i - 1].at) return `entry ${i} has a time before the entry before it: a record is in the order of its times`;
    if (e.got !== undefined && typeof e.got !== 'string') return `entry ${i}: got is a got note in compact form`;
    if (e.refusedNote !== undefined && typeof e.refusedNote !== 'string') return `entry ${i}: refusedNote is a refusal note in compact form`;
    if (e.step.length > limits.stepChars || (e.got !== undefined && e.got.length > limits.stepChars) || (e.refusedNote !== undefined && e.refusedNote.length > limits.stepChars)) return `entry ${i}: a step or a note is longer than ${limits.stepChars} characters`;
    // A NumericDate (to 253402300799), as the check of the got note takes the two times of its call (7-12).
    if (e.notedAt !== undefined && (!isTime(e.notedAt) || e.notedAt > 253402300799 || e.notedAt < e.at || e.got === undefined)) return `entry ${i}: notedAt is the time the business got the answer that carried the got note: a NumericDate, with got, and not before at`;
    if (e.refusalNotedAt !== undefined && (!isTime(e.refusalNotedAt) || e.refusalNotedAt > 253402300799 || e.refusalNotedAt < e.at || e.refusedNote === undefined)) return `entry ${i}: refusalNotedAt is the time the business got the answer that carried the refusal note: a NumericDate, with refusedNote, and not before at`;
    if (e.reached !== undefined && (!isTime(e.reached) || e.reached > 253402300799)) return `entry ${i}: reached is a time, a NumericDate`;
    if (![e.refused, e.standingInForce, e.railRefHeld, e.answeredSignerValid].every(isFlag)) return `entry ${i}: refused, standingInForce, railRefHeld and answeredSignerValid are true or false`;
    if (e.standingStatus !== undefined && (typeof e.standingStatus !== 'string' || e.standingStatus === '' || e.standingStatus.length > limits.stepChars)) return `entry ${i}: standingStatus is a status list token in compact form, of at most ${limits.stepChars} characters`;
    if (e.permitStatus !== undefined && (typeof e.permitStatus !== 'string' || e.permitStatus === '' || e.permitStatus.length > limits.stepChars)) return `entry ${i}: permitStatus is a status list token in compact form, of at most ${limits.stepChars} characters`;
  }
  return null;
}

export async function replayDeal(file, options = {}) {
  const { signerOf, checkKey, checkPermit, sameBusiness = [], subtle = subtleOf() } = options;
  if (options.tolerance !== undefined) throw new TypeError('there is no tolerance option: every check takes 300 seconds between two clocks');
  if (options.limits !== undefined) throw new TypeError('there is no limits option: every reader takes DEAL_FILE_LIMITS');
  if (typeof signerOf !== 'function') throw new TypeError('signerOf gives the key or the permit the reader holds for a payload');
  if (checkKey !== undefined && typeof checkKey !== 'function') throw new TypeError('checkKey is the reader\'s own check of a Business Key that a file carries: a function, or left out');
  if (checkPermit !== undefined && typeof checkPermit !== 'function') throw new TypeError('checkPermit is the reader\'s own check of an Agent Permit that a file carries: a function, or left out');
  if (!isGroups(sameBusiness)) throw new TypeError('sameBusiness is the list of groups of key digests that the reader matched as one business (8.7-06)');
  const fault = faultOf(file);
  if (fault !== null) return { ok: false, problems: [{ entry: null, code: 'bad_file', detail: fault }], entries: [], summary: null, rests: null };

  // ---- J-04: the key or the permit that signed a step or a got note: in the file first, then in what the reader holds ----
  // By its name: the first text of the list with that digest. A list is read only when the reader gave its check.
  const fileKeys = new Map(); const filePermits = new Map();
  if (checkKey !== undefined) for (const text of file.keys ?? []) { const name = await keyDigestOf(text, subtle); if (!fileKeys.has(name)) fileKeys.set(name, text); }
  if (checkPermit !== undefined) for (const text of file.permits ?? []) { const name = await permitDigestOf(text, subtle); if (!filePermits.has(name)) filePermits.set(name, text); }
  // One read asks the reader's check of one text for one time once: a file may name one key in every entry.
  const keyAsked = new Map(); const permitAsked = new Map();
  const keyOfFile = (name, at) => {
    const text = typeof name === 'string' ? fileKeys.get(name) : undefined;
    if (text === undefined) return undefined;
    const id = `${name} ${at}`;
    if (!keyAsked.has(id)) {
      keyAsked.set(id, (async () => {
        const result = await checkKey(text, at);
        // `keyDigest` null: the check could not read the text as a key. A file comes from outside: that is no error
        // of the reader, and the key is then not relied on. The digest of another key is the reader's own error.
        if (!isObject(result) || (result.keyDigest !== null && result.keyDigest !== name)) throw new TypeError('checkKey gave no result for the Business Key of the file that it was asked to check');
        return result;
      })());
    }
    return keyAsked.get(id);
  };
  /** Is `jwk` a public key of P-256, as checkStep and checkGot take one? x and y are a point of the curve. */
  const isPublicKey = async (jwk) => {
    if (!isObject(jwk) || typeof jwk.x !== 'string' || typeof jwk.y !== 'string') return false;
    try { await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); return true; } catch { return false; }
  };
  /**
   * The signer of a payload from the file, as checkStep takes one; undefined when the file gives none that the reader's
   * checks pass. What a check gives is read once and held to its form here: a file comes from outside, so a key with no
   * end, or with a `cnf` that is no public key, is not relied on (it never makes the read throw).
   */
  const signerOfFile = async (p, at, kept) => {
    if (p.permit === undefined) {
      const result = await keyOfFile(p.from, at);
      if (result === undefined || result.keyDigest !== p.from || result.verdict !== 'valid') return undefined;
      // "valid" with a step left out is no such check, but for the key binding: a key of a file has no KB-JWT.
      const complete = result.complete;
      if (complete !== undefined && complete !== true && keyCheckGaps(result.steps).length !== 0) return undefined;
      const claims = isObject(result.claims) ? result.claims : {};
      const jwk = isObject(claims.cnf) ? claims.cnf.jwk : undefined;
      const exp = claims.exp;
      if (!Number.isSafeInteger(exp) || !(await isPublicKey(jwk))) return undefined;
      return { keyDigest: p.from, publicKey: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, exp };
    }
    const text = typeof p.permit === 'string' ? filePermits.get(p.permit) : undefined;
    if (text === undefined) return undefined;
    // One answer for one permit, one time and one kept list (8.4-01): another kept list is another question.
    const id = `${p.permit} ${typeof p.from === 'string' ? p.from : ''} ${at} ${kept === undefined ? 'no kept list' : `kept:${kept}`}`;
    if (!permitAsked.has(id)) {
      permitAsked.set(id, (async () => {
        const result = await checkPermit(text, await keyOfFile(p.from, at), at, kept === undefined ? {} : { statusListToken: kept });
        const named = isObject(result) ? result.permitDigest : undefined;
        if (named !== null && named !== p.permit) throw new TypeError('checkPermit gave no result for the Agent Permit of the file that it was asked to check');
        const signer = result.signer;
        return named === p.permit && result.verdict === 'valid' && isObject(signer) && Number.isSafeInteger(signer.admExp) ? signer : undefined;
      })());
    }
    return permitAsked.get(id);
  };
  // signerOf may give its answer later (a promise): the reader may look the key up in a store.
  // `kept`: the permit's status list token that the entry of a step holds (`permitStatus`); a note has none.
  // The reader's own holdings get the kept list too (`{ statusListToken }`, or `{}`): a reader that holds the permit
  // itself reads the permit's status at that time from it, as its permit check does (8.4-01).
  const signerFor = async (p, at, kept) => (await signerOfFile(p, at, kept)) ?? signerOf(p, at, kept === undefined ? {} : { statusListToken: kept });

  const problems = []; const entries = [];

  // ---- Part 2 clause 9.1, OBT-PMT-8.4-01 (version 1, draft): the cancel notes of the file ----
  // `cancelled`: for each note that passes with its receiver's word: the business that signed the note, the permit,
  // the receiver that took it, and when (the word's `at`: the receiver's own signed time). A note counts only for a
  // permit of the business that signed it (9.1-02): the rows below compare its `from` with the step's `from`.
  const cancelled = [];
  for (const [j, c] of (file.cancels ?? []).entries()) {
    const problem = (code, detail) => problems.push({ entry: null, cancel: j, code, detail });
    const named = peekCancelNote(c.note);
    if (!named.ok) { problem('cancel_refused', `the cancel note: ${named.code} (${named.detail})`); continue; }
    const w = noteClaimsOf(c.got);
    if (w === null || !isTime(w.at) || w.at > 253402300799) { problem('cancel_word_refused', 'the receiver\'s word is no got note with a time'); continue; }
    // The note, held to the holder key of its business, at the time the receiver took it (a note dated after that
    // time by more than 300 seconds is one that the receiver could not have taken).
    const business = await signerFor({ from: named.from }, w.at);
    const note = await checkCancelNote(c.note, { signer: isObject(business) && business.permitDigest === undefined ? business : null, now: new Date(w.at * 1000), subtle });
    if (!note.ok) { problem('cancel_refused', `the cancel note: ${note.code} (${note.detail})`); continue; }
    if (endedAt(business, w.at)) { problem('cancel_refused', 'the key that signed the cancel note had ended when the receiver took it (9-03)'); continue; }
    // The receiver's word (Part 11 OBT-TRM-7-25): the form first, then with the key or the permit that signed it.
    const call = c.sentAt === undefined ? {} : { sentAt: c.sentAt, answeredAt: c.notedAt };
    let wordSigner;
    let word = await checkCancelGot(c.got, { cancel: c.note, ...call, subtle });
    if (!word.ok && (word.code === 'no_key' || word.code === 'no_permit')) {
      wordSigner = await signerFor(w, w.at);
      word = await checkCancelGot(c.got, { cancel: c.note, signer: wordSigner, ...call, subtle });
    }
    if (!word.ok) { problem('cancel_word_refused', `the receiver's word for the cancel note: ${word.code} (${word.detail})`); continue; }
    if (endedAt(wordSigner, word.at)) { problem('cancel_word_refused', 'the key or the permit that signed the receiver\'s word had ended at the time the word states (9-03, 9-04)'); continue; }
    cancelled.push({ from: note.from, permit: note.permit, receiver: w.from, at: word.at });
  }

  const seen = new Set(); // the steps the file holds, by step digest
  const noted = new Map(); // by step digest: the key digest that signed its got note
  let outsideFacts = false;
  let state = newDeal({ own: file.own, sameBusiness });
  for (const [i, e] of file.entries.entries()) {
    const problem = (code, detail) => problems.push({ entry: i, code, detail });
    const p = payloadOf(e.step);
    if (p === null) { problem('step_refused', 'the entry holds no compact step'); entries.push({ step: null, kind: null, sent: null, code: null, notChecked: [], time: null, keptLists: [] }); continue; }
    const sent = file.own.includes(p.from);
    const digest = await stepDigestOf(e.step, subtle);
    const kind = typeof p.kind === 'string' ? p.kind : null;
    // A record holds a step once (7-04). Nothing of a second entry is read: not its time, and not its got note.
    if (seen.has(digest)) { problem('step_twice', 'the file holds this step already'); entries.push({ step: digest, kind, sent, code: 'again', notChecked: [], time: null, keptLists: [] }); continue; }
    seen.add(digest);

    // ---- the time the step's receiver got it, and whose word that is ----
    // `stated`: the time that the got note states, or that the business claims with no note. `reached`: when the other
    // side got the step, as every row reads it (deal.mjs notesOf). `refusal`: the refusal note that is relied on.
    let time = 'record'; let stated; let reached; let noteBy = null; let refusal; let notedAt;
    if (sent) {
      time = 'none';
      // ---- the other side's refusal note for the step (7.2), checked as 7-18 says for a third party ----
      if (e.refusedNote !== undefined) {
        // The form of the note first, as for a got note.
        const n = noteClaimsOf(e.refusedNote);
        let noteSigner;
        let f = await checkRefused(e.refusedNote, { step: e.step, subtle });
        if (!f.ok && (f.code === 'no_key' || f.code === 'no_permit')) {
          noteSigner = await signerFor(n, isTime(n.at) ? n.at : e.at);
          f = await checkRefused(e.refusedNote, { step: e.step, signer: noteSigner, subtle });
        }
        if (!f.ok) problem('refusal_note_refused', `the refusal note: ${f.code} (${f.detail})`);
        else if (endedAt(noteSigner, f.at)) problem('refusal_note_refused', 'the key or the permit that signed the refusal note had ended at the time the note states (9-03, 9-04)');
        else if (f.at < e.at - IAT_TOLERANCE) problem('reached_before_send', 'the refusal note states a time before the business sent the step');
        else refusal = { code: f.stepCode, at: f.at }; // the step arrived there at `at`, and was refused
      }
      if (e.got !== undefined) {
        // The form of the note first: a text that is no got note of this step never makes the reader's checks run.
        const n = noteClaimsOf(e.got);
        let noteSigner;
        // With `notedAt`, the file holds the two times that 7-12 holds the note's `at` between: the reader makes that row.
        const call = e.notedAt === undefined ? {} : { sentAt: e.at, answeredAt: e.notedAt };
        let g = await checkGot(e.got, { step: e.step, ...call, subtle });
        if (!g.ok && (g.code === 'no_key' || g.code === 'no_permit')) {
          noteSigner = await signerFor(n, isTime(n.at) ? n.at : e.at);
          g = await checkGot(e.got, { step: e.step, signer: noteSigner, ...call, subtle });
        }
        if (!g.ok) problem('note_refused', `the got note: ${g.code} (${g.detail})`);
        else if (endedAt(noteSigner, g.at)) problem('note_refused', 'the key or the permit that signed the got note had ended at the time the note states (9-03, 9-04)');
        else if (g.at < e.at - IAT_TOLERANCE) problem('reached_before_send', 'the got note states a time before the business sent the step');
        else if (e.reached !== undefined && e.reached !== g.at) problem('reached_not_as_note', 'reached is not the time the got note states');
        else { stated = g.at; time = 'got_note'; noteBy = n.from; notedAt = e.notedAt; }
      } else if (e.reached !== undefined) {
        if (e.reached < e.at - IAT_TOLERANCE) problem('reached_before_send', 'the record says the other side got the step before the business sent it');
        else { stated = e.reached; time = 'claimed'; }
      }
      // ---- 7-13, 7-19: what the notes make of the step, by the one function that the record itself uses ----
      // The other side got a noted step no later than the answer that carried the note. Of a got note and a refusal
      // note, the one that the business got first decides; with one time, or with no order in the file, the refusal.
      const noted = notesOf({ at: e.at, reached: stated, notedAt, refusal, refusalNotedAt: refusal === undefined ? undefined : e.refusalNotedAt });
      if (noted.void === 'got') {
        problem('got_after_final_refusal', 'beside the other side\'s refusal note for the step, that it got the step does not count (7-19)');
        time = 'none'; noteBy = null; stated = undefined; notedAt = undefined;
      } else if (noted.void === 'refusal') refusal = undefined; // the got note came first: the step was taken, and the later refusal note does not undo it
      reached = noted.refused === null ? noted.reached ?? undefined : undefined;
    } else if (e.got !== undefined || e.refusedNote !== undefined) problem('note_on_got_step', 'a got note or a refusal note is for a step the business sent');

    // ---- the check of the step, as a third party makes it: no `own` ----
    // A step the business got: with its record (9-07). A step it sent: with the other side's record as far as this
    // file shows it. A fact the file does not show is a row the check does not make (`notChecked`).
    // A step that the other side refused arrived there at the time of its refusal note: the check is for that time.
    const arrived = reached ?? refusal?.at;
    const at = sent ? arrived ?? e.at : e.at;
    // ---- 10-05, Annex J: was the standing step in force when its seller got this step? ----
    // With `standingStatus` the reader computes it from the seller's own signed list, and the flag of the entry is not
    // read: not when the list says another thing, and not when the list gives no answer.
    let standingInForce = e.standingInForce;
    let standingFromList = false; // the fact came from the seller's kept list, which gave its answer
    if (e.standingStatus !== undefined) {
      standingInForce = undefined;
      // The record holds the standing step that the deal is over apart from the deal's own steps (deal.mjs).
      const over = isObject(state.standing) && typeof p.answers === 'string' && state.standing.digest === p.answers ? state.standing : undefined;
      const sellerGot = sent ? arrived : e.at; // the seller is the signer of the standing step: it got this step
      // Out of place: the step is over no standing step that names a status entry. The member is not read, and the
      // rest of the entry is (its `standingInForce` too, which no row asks for such a step).
      if (over === undefined || over.p.kind !== 'standing' || over.p.status === undefined) { problem('kept_list_out_of_place', 'the entry holds a standing step\'s status list (standingStatus), and its step is over no standing step of the file that names a status entry (10-01)'); standingInForce = e.standingInForce; }
      else if (sellerGot === undefined) problem('standing_status_refused', 'the entry holds a status list, and the file does not show when the seller got the step (10-05)');
      else if (sellerGot > 253402300799) problem('standing_status_refused', 'the time at which the seller got the step is no date');
      else {
        // 10-02: the list is signed with the holder key of the Business Key that the standing step's `from` names,
        // never with a permit's key.
        const seller = await signerFor({ from: over.p.from }, sellerGot);
        const key = isObject(seller) && seller.keyDigest === over.p.from && seller.permitDigest === undefined ? seller.publicKey : undefined;
        if (key === undefined) problem('standing_status_refused', 'the reader holds no Business Key of the seller of the standing step: its status list cannot be read (10-02)');
        else {
          const list = await standingStatusAt(e.standingStatus, { status: over.p.status, publicKey: key, at: sellerGot, subtle });
          if (list.inForce === null) problem('standing_status_refused', `the seller's status list gives no answer for the time it got the step: ${list.detail}`);
          else { standingInForce = list.inForce; standingFromList = true; }
        }
      }
    }
    const outside = { standingInForce, railRefHeld: e.railRefHeld, answeredSignerValid: e.answeredSignerValid };
    const r = sent ? await recordForSent(state, e.step, arrived, outside, subtle) : await recordFor(state, e.step, e.at, outside, subtle);
    // The form of the step first (9-01, 9-02): a text that is no step never makes the reader's checks run.
    const formed = await checkStep(e.step, { receivedAt: at, subtle });
    const noStep = !formed.ok && FORM_ROWS.includes(formed.rule);
    // Annex J: a kept list is in its place only on a step that it can speak of. A permit's status list on a step that
    // names no permit is out of place: the member is not read, and the rest of the entry is.
    const permitListInPlace = e.permitStatus !== undefined && typeof p.permit === 'string';
    if (e.permitStatus !== undefined && !permitListInPlace && !noStep) problem('kept_list_out_of_place', 'the entry holds a permit\'s status list (permitStatus), and its step names no permit');
    const signer = noStep ? undefined : await signerFor(p, at, permitListInPlace ? e.permitStatus : undefined);
    const c = noStep ? formed : await checkStep(e.step, { receivedAt: at, signer, answered: r.answered, record: r.record, subtle });
    const code = c.code; const notChecked = c.ok ? c.notChecked : [];
    const late = LATE_CODES.includes(code);
    // `keptLists`: the kept status lists of the entry that this read was given. A kept list proves a status at the
    // time of the entry; that time itself is the word that `time` names (for a step the business got: its own).
    const keptLists = [...(permitListInPlace && !noStep ? ['permitStatus'] : []), ...(standingFromList ? ['standingStatus'] : [])];
    const entry = { step: digest, kind, sent, code, notChecked, time, keptLists };
    entries.push(entry);
    if (code !== 'ok' && !late) { problem('step_refused', `the check of the step: ${code}`); continue; } // a step that does not pass is not of a record
    if (endedAt(signer, at)) { problem('signer_ended', 'the key or the permit that signed the step had ended when its receiver got it (9-03, 9-04)'); continue; }
    // ---- Part 2 OBT-PMT-8.4-01 (version 1, draft): the step's receiver took a cancel note for the step's permit first ----
    // From the time a receiver took a cancel note, a step under that permit does not bind the business of the permit,
    // whatever status list the receiver kept. "After": a step that the receiver got in the same second stands (a
    // receiver that held the note would have refused it). Such a step is not of the record.
    if (typeof p.permit === 'string') {
      const gotAt = sent ? arrived : e.at;
      const cancel = cancelled.find((x) => x.from === p.from && x.permit === p.permit && x.receiver === p.to && gotAt !== undefined && gotAt > x.at);
      if (cancel !== undefined) {
        problem('after_cancel_note', `the step's receiver took a cancel note for the step's permit at ${new Date(cancel.at * 1000).toISOString()}, before it got this step: the step does not bind the business of the permit (Part 2 OBT-PMT-8.4-01)`);
        continue;
      }
    }
    if (!sent && late && e.refused !== true) problem('late_not_marked', `the step came late (${code}), and the record does not say so`);
    if (!sent && !late && e.refused === true) problem('marked_late', 'the record says the step came late, and its check passes');
    const a = await applyStep(state, e.step, e.at, { reached: stated, notedAt, ...(refusal === undefined ? {} : { refusal, refusalNotedAt: e.refusalNotedAt }), standingInForce, answeredSignerValid: e.answeredSignerValid, refused: !sent && late }, subtle);
    if (!a.ok) { problem('not_recorded', `the record cannot hold the step: ${a.code} (${a.detail})`); continue; }
    state = a.state;
    if (time === 'got_note') noted.set(digest, noteBy);
    // A fact that the reader computed from the seller's signed list is no word of the business alone.
    if ([standingFromList ? undefined : standingInForce, e.railRefHeld, e.answeredSignerValid].some((v) => v !== undefined)) outsideFacts = true;
  }

  const ag = state.agreement;
  let rests = null;
  if (ag !== null) {
    const made = state.steps.find((s) => s.digest === ag.step);
    let on = null; let by = null;
    if (ag.state === 'made') {
      const shown = ag.shownBy === undefined ? null : state.steps.find((s) => s.digest === ag.shownBy);
      if (shown !== null) { on = shown.p.kind; by = shown.p.from; } // 'deliver' or 'confirm': the other side signed it
      else if (!made.sent) { on = 'record'; by = made.p.to; }
      else if (noted.has(ag.step)) { on = 'got_note'; by = noted.get(ag.step); }
      else { on = 'claimed'; by = made.p.from; }
    }
    const ownWord = ['whole', ...(state.steps.some((s) => !s.sent) ? ['got_times'] : []), ...(outsideFacts ? ['outside_facts'] : [])];
    // The rows that the check of the agreement's own step did not make: a file that leaves out a fact no step holds
    // (the key of the answered step was not cancelled, 9-07) gets the agreement all the same, and says so here.
    const madeBy = entries.find((x) => x.step === ag.step && x.code === 'ok');
    rests = { agreement: ag.state, on, by, ownWord, notChecked: madeBy ? [...madeBy.notChecked] : [] };
  }
  return { ok: problems.length === 0, problems, entries, summary: summaryOf(state), rests };
}
