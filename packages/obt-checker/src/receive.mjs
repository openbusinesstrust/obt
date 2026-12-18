// EXPERIMENTAL (OBT Part 4, clause 6): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// The receiver's whole word on ONE call, in one order: the presentation (rows (1) to (4) of 6-01, present.mjs), then
// each deal step the call carries (row (5): Part 11 clause 9, step.mjs), then the answer for the binding.
//   receiveCall(call, options)   the check, the got notes, the refused steps, a new nonce
//   httpAnswerOf(result, at)     the status and the fields of the HTTP answer (5.1-03, 5.1-06, 5.1-07)
//   mcpAnswerOf(result, at)      what goes in the `_meta` of an MCP result, or in the `data` of its error (5.2-03, 5.2-05)
//   a2aAnswerOf(result, at)      the extension entry of the A2A answer, or the ErrorInfo of its error (5.3-04, 5.3-06)
//   `at` is `{ door: true }` for a receiver that serves a door file (version 1), or left out. A refused call has its
//   word (`again` or `final`) in every answer (6-02).
//
// receiveCall options: those of checkCall (receiver, now, checkKey, checkPermit, takeNonce, subtle), and
//   own        the key digests of the receiver's own Business Keys (as checkStep's `own`): one or more
//   recordOf   async ({ index, step, digest, payload }) => what the receiver's record holds for this step, or nothing:
//                held      the got note the receiver gave when it TOOK this step before (6-07). The receiver holds a
//                          step that it took. It does not hold a step that it refused.
//                refused   DRAFT: the refusal note that the receiver signed when it refused this step before, when it
//                          keeps such notes. With a code whose word is `final`, the step stays refused: the receiver
//                          answers as it did the first time, with that note, and checks nothing (the mirror of
//                          `held`). A note whose word is `again` changes nothing: the step is checked again.
//                signer    the key or the permit that signed the step, as checkStep takes it, when it is not the
//                          call's own (another Business Key of the same business, another permit)
//                answered, record, terms   as checkStep takes them
//              It is asked only for a step that is in its form (Part 11 9-01, 9-02): `payload` is the step's members
//              as ONE flat object, in their form, and NOT yet held to its signature. It is asked for each such step in the order of the
//              call, AFTER the steps before it were taken: a second step may rest on the first.
//   signGot    async ({ got, at, from, to }) => the got note (obt-got+jwt, compact) with exactly those values, signed
//              by this receiver's holder key, or by a permit that holds the act `got` (then with `permit`)
//   take       async ({ index, step, digest, payload, receivedAt, note, notChecked, permitStatus }) => nothing. The
//              receiver records the step and its note. `notChecked` is `['9-08']` when the receiver held no terms
//              document to compare. `permitStatus`: for a step that the call's own permit signed, the status list
//              token of that permit that the receiver's permit check read in this call (its `statusListToken`). The
//              receiver keeps it with the step (Part 2 OBT-PMT-8.4-01, Part 11 OBT-TRM-9-04): it is the business's
//              own signed word that the permit was not cancelled then. Left out for a step that a key signed, for a
//              step under another permit than the call's, and when that check read no list.
//   giveNonce  () => a new nonce of this receiver (4.3-01). One is given with every answer (4.3-02). It may be async.
//   signRefused  async ({ refused, code, at, from, to }) => the refusal note (obt-refused+jwt, compact) with exactly
//              those values, signed as a got note is (Part 11 7-16, 7-17). Left out: the receiver signs none. With
//              it, the receiver gives a refusal note for each step that it refuses in a call of the step's signer,
//              with a code of Part 11 clause 9 or `not_taken`, when the step is in its form and its `to` is a key of
//              the receiver: not for `not_from_caller` (the caller is not the step's signer), and not for a step that
//              is not for this receiver. The result then holds `refused`: the notes, in the order of the call.
//   takes      { versions, kinds }: what the receiver's door file names in `takes` (5.4-04): the versions of a step
//              (0, 1) and the kinds that it takes. A step in its form whose version or kind is not named is refused
//              with `not_taken` (final), and the step itself is checked no further (6-09). The row is read after
//              the caller is held to the step's business (6-01 (5)) and after a step that the receiver holds
//              already (6-07: the answer of the first time). A standing step keeps the answer of 6-04. Left out: a
//              receiver with no door file takes every version and kind.
// A DOOR (a receiver that serves a door file, version 1) also gives two functions, both or none:
//   gaveOf     async ({ got, from }) => what the door's record holds for the step with the digest `got` that it gave,
//              at its door, to the business of the key `from` (5.1-08), or nothing:
//                step          the step, in its compact form
//                gave          each time at which the door gave it (NumericDates): one or more
//                sameBusiness  the groups of key digests that the record holds as one business, when it holds any
//                signer        the key or the permit that signed the note, as checkGot takes it, when it is not the
//                              call's own
//   takeNote   async ({ got, at, from, note }) => nothing. The door records the got note: it gives that step no more.
//              A note for a step that is noted already changes nothing (a caller may send a note again).
// With them, the result also holds what the request said of the steps its caller collected (5.1-09):
//        noted        the step digests of the got notes the door took in this call (`OBT-Got` of the request)
//        gotProblems  { step, code } for each got note it refused. A refused note never fails the call.
//        told         { step, code, word } for each step the caller says it refused (`OBT-Step-Problem` of the
//                     request). It only informs: it changes nothing in what the door gives.
//
// The result:
//   { ok: true, code: 'ok', call, receivedAt, got, problems: [], nonce }
//   { ok: false, code, rule, word, detail, receivedAt, got, problems, nonce }   and `call` when the code is `bad_step`
//        code      one code of 6-02. `bad_step`: the presentation is good, and one step or more was refused.
//        call      the answer of checkCall (present.mjs): who called, with which key and permit
//        got       the got notes of the steps the receiver took in this call or holds already, in the call's order
//        problems  { step, code, word } for each refused step: its step digest, one code of Part 11 9-12,
//                  `not_from_caller` or `not_taken`, and `again` (the same step may pass later with no change) or `final`.
//                  MCP and A2A carry these three members as they are; HTTP carries the three values as one text.
// A got note is given ONLY for a step the receiver took: it is the proof of taking (6-05). A refused step has no
// receive time (6-07). The receive time of a step is the time of the call in which the receiver took it (6-04).
// A TypeError is for the receiver's own parts only (its options, its record, its signer). A call never makes one.
import { parseIJson } from './iJson.mjs';
import { b64urlToBytes, nowOf } from './index.mjs';
import { checkCall, CALL_CODES, PRESENT_META, needsFault, NEEDS_FIELD, NEEDS_META } from './present.mjs';
import { checkStep, againOrFinal, stepDigestOf, STEP_TYPS, stepMembersOf } from './step.mjs';
import { checkGot, GOT_CODES , noteClaimsOf } from './got.mjs';
import { subtleOf } from './webCrypto.mjs';
import { NOT_TAKEN, checkRefused, isRefusalCode, refusalWordOf } from './refused.mjs';
import { DOOR_KINDS, DOOR_VERSIONS } from './door.mjs';

/** The codes of a refused call: those of present.mjs, and `bad_step` for row (5). */
export const RECEIVE_CODES = Object.freeze({ ...CALL_CODES, bad_step: '6-01 (5)' });
/** A step is taken only in a call of the business that signed it (6-01 (5)). The same call cannot become right. */
export const NOT_FROM_CALLER = 'not_from_caller';
export const NONCE_META = 'eu.openbusinesstrust/nonce';
export const PROBLEM_META = 'eu.openbusinesstrust/problem';
/** The word of a refused call, `again` or `final`, beside its problem (5.2-03, 6-02). */
export const WORD_META = 'eu.openbusinesstrust/word';
export const A2A_ERROR_TYPE = 'type.googleapis.com/google.rpc.ErrorInfo';
export const A2A_ERROR_DOMAIN = 'openbusinesstrust.eu';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const KEY = /^obt-key:sha256:[A-Za-z0-9_-]{43}$/u;
const NONCE = /^[A-Za-z0-9_-]{22,}$/u;
/** The rows of Part 11 that hold the form of a step. A step that fails one is read no further: not its `from` either. */
export const FORM_ROWS = Object.freeze(['OBT-TRM-9-01', 'OBT-TRM-9-02']);
/** The version of a step that is in its form (9-01): the one its header's `typ` names (Part 11 6.1-06). */
const versionOf = (step) => STEP_TYPS[parseIJson(new TextDecoder().decode(b64urlToBytes(step.split('.')[0]))).typ];
/** `takes` of a door file, as far as a receiver reads it for a step: the versions and the kinds, one or more of each, each once. */
const isTakes = (t) => t !== null && typeof t === 'object' && !Array.isArray(t)
  && Array.isArray(t.versions) && t.versions.length > 0 && [...t.versions].every((v, i) => DOOR_VERSIONS.includes(v) && t.versions.indexOf(v) === i)
  && Array.isArray(t.kinds) && t.kinds.length > 0 && [...t.kinds].every((k, i) => DOOR_KINDS.includes(k) && t.kinds.indexOf(k) === i);

/**
 * The members of a step in its compact form, as one flat object (step.mjs: `stepMembersOf`), or null when the text is
 * no compact form whose payload is in the two levels of a step. It only looks: no rule and no signature is read.
 */
export function payloadOf(compact) {
  return stepMembersOf(compact);
}

/** The two key digests are Business Keys of one business: the same key, or one group of the receiver's record (Part 11 8.7-06). */
export function oneBusiness(record, a, b) {
  const groups = isObject(record) ? record.sameBusiness ?? [] : [];
  // Each list is read by index ([...g]): `every` alone passes over a hole, and `includes(undefined)` then finds it.
  if (!Array.isArray(groups) || ![...groups].every((g) => Array.isArray(g) && [...g].every((d) => typeof d === 'string'))) throw new TypeError('record.sameBusiness is a list of groups of key digests');
  if (typeof a !== 'string' || typeof b !== 'string') return false; // no key digest: no business
  return a === b || groups.some((g) => g.includes(a) && g.includes(b));
}

/**
 * The note is a got note for this step: the one the receiver's signer gave now (then with the time of the call), or
 * the one its record holds (`at` null: the time of the call that took the step). Anything else is the receiver's own error.
 */
export async function holdNote(note, step, at, subtle) {
  // checkGot with no signer reads the form of the note, the step and the parties, then stops at the key it was not given.
  const read = await checkGot(note, { step, subtle });
  if (read.code !== 'no_key' && read.code !== 'no_permit') throw new TypeError(`the receiver gave no got note for this step (${read.code})`);
  if (at !== null && noteClaimsOf(note).at !== at) throw new TypeError('signGot gave a got note with another time than the call\'s');
}

/**
 * The note is a refusal note for this step, with this code and the time of the call: the one the receiver's signer gave
 * now (Part 11 7-16). Anything else is the receiver's own error.
 */
async function holdRefusal(note, step, code, at, subtle) {
  // checkRefused with no signer reads the form of the note, its code, the step and the parties, then stops at the key.
  const read = await checkRefused(note, { step, subtle });
  if (read.code !== 'no_key' && read.code !== 'no_permit') throw new TypeError(`the receiver gave no refusal note for this step (${read.code})`);
  const said = noteClaimsOf(note);
  // `at` null: the note that the receiver's record holds, of an earlier call. Its code is the note's own.
  if (at !== null && (said.at !== at || said.code !== code)) throw new TypeError('signRefused gave a refusal note with another time than the call\'s, or with another code');
  return said.code;
}

/** DRAFT (5.1-09, version 1): a request to a door carries at most this many got notes, and as many step problems. */
export const REQUEST_MAX_NOTES = 8;
const TOLD = /^(sha256:[A-Za-z0-9_-]{43});([a-z][a-z0-9_]{0,63});(again|final)$/u;
const NOTE_FIELDS = ['obt-got', 'obt-step-problem'];
/** The row of Part 11 that holds the form of a got note (7-09): every form code of GOT_CODES comes from it. */
const NOTE_FORM_ROW = GOT_CODES.not_compact;

/**
 * What a request to a door says of the steps its caller collected there (5.1-09): the got notes in `OBT-Got`, and the
 * steps the caller refused in `OBT-Step-Problem`. { ok: true, notes, told }, or { ok: false, detail } when a field is
 * not in its form: then the request is `bad_form`. Each field is there at most once and is never empty (an empty
 * entry is in no form); its entries
 * are separated by a comma with no space: 1 to REQUEST_MAX_NOTES. A note is in the form of a got note (Part 11 7-09);
 * no step and no key is read here. A note that is twice in the field is read once. Neither field is a line of the
 * call base: a got note has its own signature, and a step problem only informs.
 */
export async function requestNotesOf(call, subtle = subtleOf()) {
  if (!isObject(call) || call.binding !== 'http' || !Array.isArray(call.fields)) throw new TypeError('requestNotesOf reads the fields of an HTTP call');
  const bad = (detail) => ({ ok: false, detail });
  const values = new Map(NOTE_FIELDS.map((n) => [n, []]));
  for (const [name, value] of call.fields) { const n = String(name).toLowerCase(); if (values.has(n)) values.get(n).push(value); }
  for (const [n, v] of values) if (v.length > 1) return bad(`the field ${n} is twice in the request`);
  const entriesOf = (n) => (values.get(n).length === 0 ? [] : values.get(n)[0].split(','));
  const sent = entriesOf('obt-got');
  if (sent.length > REQUEST_MAX_NOTES) return bad(`OBT-Got holds more than ${REQUEST_MAX_NOTES} got notes`);
  const notes = [];
  for (const note of sent) {
    if ((await checkGot(note, { subtle })).rule === NOTE_FORM_ROW) return bad('OBT-Got holds got notes in their form, separated by a comma with no space (Part 11 7-09)');
    if (!notes.includes(note)) notes.push(note);
  }
  const said = entriesOf('obt-step-problem');
  if (said.length > REQUEST_MAX_NOTES) return bad(`OBT-Step-Problem names more than ${REQUEST_MAX_NOTES} steps`);
  const told = [];
  for (const text of said) {
    const m = TOLD.exec(text);
    if (m === null) return bad('OBT-Step-Problem holds a step digest, a code and the word again or final, joined by `;`, the entries separated by a comma with no space');
    if (!told.some((t) => t.step === m[1] && t.code === m[2])) told.push({ step: m[1], code: m[2], word: m[3] });
  }
  return { ok: true, notes, told };
}

/**
 * The door reads the got notes of a call (5.1-09; Part 11 7-10, 7-12). `caller` is the answer of the presentation
 * check, `keySigner` and `permitSigner` the key and the permit of the call. For each note, in this order: the step is
 * one that the door gave the business that signed the note (`step_missing`); the caller is that business
 * (`not_from_caller`); the got check, with the note's time within 300 seconds of A time at which the door gave the
 * step (`at_outside_call`: a door may give a step twice, when a note was lost). A note that passes goes to
 * `takeNote`, once for a step. A note that fails never fails the call: { noted, gotProblems }.
 */
export async function readNotes(notes, { caller, keySigner, permitSigner, gaveOf, takeNote, subtle = subtleOf() }) {
  const noted = []; const gotProblems = [];
  for (const note of notes) {
    const p = noteClaimsOf(note); // in its form: requestNotesOf held it
    const refuse = (code) => { if (!gotProblems.some((x) => x.step === p.got && x.code === code)) gotProblems.push({ step: p.got, code }); };
    const info = await gaveOf({ got: p.got, from: p.from });
    if (info === undefined || info === null) { refuse('step_missing'); continue; }
    if (!isObject(info) || typeof info.step !== 'string' || !Array.isArray(info.gave) || info.gave.length === 0 || !info.gave.every((g) => Number.isSafeInteger(g) && g >= 0)) {
      throw new TypeError('gaveOf gives { step, gave }: the step, and each time at which the door gave it; or nothing');
    }
    if (!oneBusiness(info, p.from, caller.keyDigest)) { refuse(NOT_FROM_CALLER); continue; }
    const ofCall = p.permit === undefined ? (p.from === caller.keyDigest ? keySigner : undefined) : (permitSigner !== null && p.permit === permitSigner.permitDigest ? permitSigner : undefined);
    let read = null;
    for (const g of info.gave) {
      read = await checkGot(note, { step: info.step, signer: info.signer ?? ofCall, sentAt: g, answeredAt: g, subtle });
      if (read.code !== 'at_outside_call') break;
    }
    if (!read.ok) { refuse(read.code); continue; }
    if (!noted.includes(p.got)) { await takeNote({ got: p.got, at: p.at, from: p.from, note }); noted.push(p.got); }
  }
  return { noted, gotProblems };
}

/** The key and the permit of a call that passed, as checkStep and checkGot take a signer. `seen` holds the results of the receiver's own checks. */
export function signersOfCall(answer, seen) {
  const claims = isObject(seen.key.claims) ? seen.key.claims : {};
  return {
    keySigner: { keyDigest: answer.keyDigest, publicKey: isObject(claims.cnf) ? claims.cnf.jwk : undefined, exp: claims.exp },
    permitSigner: seen.permit !== null && isObject(seen.permit.signer) ? seen.permit.signer : null,
  };
}

export async function receiveCall(call, options = {}) {
  if (!isObject(options)) throw new TypeError('options is an object');
  const { own, recordOf, signGot, take, giveNonce, checkKey, checkPermit, gaveOf, takeNote, takes, signRefused, subtle = subtleOf() } = options;
  if (signRefused !== undefined && typeof signRefused !== 'function') throw new TypeError('signRefused is a function, or left out');
  /** A receiver that signs refusal notes names them in every result: `refused`, the notes in the order of the call. */
  const refusedOf = (notes) => (signRefused === undefined ? {} : { refused: notes });
  // The receiver's ask (version 1, draft): every result names it, as it names the nonce: it goes out with each answer.
  if (options.needs !== undefined && needsFault(options.needs) !== null) throw new TypeError(`needs is the receiver's ask, or it is left out: ${needsFault(options.needs)}`);
  const askOf = options.needs === undefined ? {} : { needs: [...options.needs] };
  if (takes !== undefined && !isTakes(takes)) throw new TypeError('takes is what the receiver\'s door file names: { versions, kinds }, each a list of one or more, each member once (5.4-04); or left out');
  if (!Array.isArray(own) || own.length === 0 || !own.every((d) => typeof d === 'string' && KEY.test(d))) throw new TypeError('own is the list of the receiver\'s own key digests: one or more');
  for (const [name, f] of [['recordOf', recordOf], ['signGot', signGot], ['take', take], ['giveNonce', giveNonce], ['checkKey', checkKey]]) {
    if (typeof f !== 'function') throw new TypeError(`${name} is a function`);
  }
  if (checkPermit !== undefined && typeof checkPermit !== 'function') throw new TypeError('checkPermit is a function, or left out');
  const door = gaveOf !== undefined || takeNote !== undefined;
  if (door && (typeof gaveOf !== 'function' || typeof takeNote !== 'function')) throw new TypeError('gaveOf and takeNote are the two functions of a door: both, or none');
  /** At a door the result also holds what the request said of collected steps; with no door it has the version 0 members. */
  const saidOf = (notes) => (door ? { noted: [], gotProblems: [], told: [], ...notes } : {});
  const receivedAt = Math.floor(nowOf(options).getTime() / 1000);
  // The receiver's own nonce first: a receiver whose nonce is wrong fails before it spends the caller's.
  const nonce = await giveNonce();
  if (typeof nonce !== 'string' || !NONCE.test(nonce)) throw new TypeError('giveNonce gives a nonce: 128 bits or more in base64url (4.3-01)');

  // ---- rows (1) to (4): the presentation. The results of the receiver's own key and permit check are kept for row (5). ----
  const seen = { key: null, permit: null };
  const answer = await checkCall(call, {
    ...options,
    checkKey: async (shown) => { seen.key = await checkKey(shown); return seen.key; },
    ...(checkPermit === undefined ? {} : { checkPermit: async (shown, keyResult) => { seen.permit = await checkPermit(shown, keyResult); return seen.permit; } }),
  });
  if (!answer.ok) return { ...answer, receivedAt, got: [], problems: [], nonce, ...askOf, ...refusedOf([]), ...saidOf({}) };

  // ---- row (5): each step, in the order of the call ----
  const { keySigner, permitSigner } = signersOfCall(answer, seen);

  // ---- at a door: what the request says of the steps its caller collected there (5.1-09). Before the steps of the
  // ---- call: a note is for a step of an earlier answer. Over MCP and A2A no step is collected (version 1). ----
  let said = {};
  if (door && call.binding === 'http') {
    const request = await requestNotesOf(call, subtle);
    if (!request.ok) return { ok: false, code: 'bad_form', rule: RECEIVE_CODES.bad_form, word: 'final', detail: request.detail, receivedAt, got: [], problems: [], nonce, ...askOf, ...refusedOf([]), ...saidOf({}) };
    said = { ...(await readNotes(request.notes, { caller: answer, keySigner, permitSigner, gaveOf, takeNote, subtle })), told: request.told };
  }
  /** The signer the call itself shows for a step: its Business Key, or its permit when the step names that permit. */
  const signerOfCall = (payload) => {
    if (payload.from !== answer.keyDigest) return undefined;
    if (payload.permit === undefined) return keySigner;
    return permitSigner !== null && payload.permit === permitSigner.permitDigest ? permitSigner : undefined;
  };
  const got = []; const problems = []; const refused = []; const refusedFor = new Set();
  // 6-07: "A step that one call carries twice gets one answer." A step is its signing input (its step digest, Part 11
  // 6.2-01): a copy with another signature is that same step. The first copy that is in its form decides, and a later
  // copy is not checked. Else one call could get a got note AND a refusal note for one step digest: the signature is
  // no part of the digest, and by Part 11 7-19 the sender then holds two notes that say two things.
  const inCall = new Map(); // a step digest -> { note } (taken, or held) or { code } (refused)
  for (const [index, step] of answer.steps.entries()) {
    const digest = await stepDigestOf(step, subtle);
    // The answer names a refusal once, and holds a note once: a call that carries one step twice gets one answer for it.
    const refuse = (code) => { if (!problems.some((x) => x.step === digest && x.code === code)) problems.push({ step: digest, code, word: code === NOT_FROM_CALLER || code === NOT_TAKEN ? 'final' : againOrFinal(code) }); };
    const give = (note) => { if (!got.includes(note)) got.push(note); inCall.set(digest, { note }); };
    const first = inCall.get(digest);
    if (first !== undefined) { if (first.note !== undefined) give(first.note); else refuse(first.code); continue; }
    /** A refusal of a step that is in its form: the answer of every later copy of it in this call. */
    const refuseStep = (code) => { refuse(code); inCall.set(digest, { code }); };
    // The form first, with no key in hand: a step that is not in its form is read no further, and the record is not asked.
    const formed = await checkStep(step, { receivedAt, own, subtle });
    if (FORM_ROWS.includes(formed.rule)) { refuse(formed.code); continue; }
    const payload = payloadOf(step);
    // 7-16: the signed word that the receiver refused this step, with the code and the time it arrived. The note is
    // from the key that the step names in `to`: a step that is for another business gets none. One note for a step
    // that a call carries twice.
    const sayRefused = async (code) => {
      if (signRefused === undefined || !isRefusalCode(code) || typeof payload.to !== 'string' || !own.includes(payload.to) || refusedFor.has(`${digest} ${code}`)) return;
      refusedFor.add(`${digest} ${code}`);
      const note = await signRefused({ refused: digest, code, at: receivedAt, from: payload.to, to: payload.from });
      await holdRefusal(note, step, code, receivedAt, subtle);
      refused.push(note);
    };
    const info = (await recordOf({ index, step, digest, payload })) ?? {};
    if (!isObject(info)) throw new TypeError('recordOf gives an object, or nothing');
    // A step of another business than the caller's is never taken, and gets no got note: not when it would pass, and
    // not when the receiver holds it already (a got note says when the receiver took a step).
    if (!oneBusiness(info.record, payload.from, answer.keyDigest)) { refuseStep(NOT_FROM_CALLER); continue; }
    if (info.held !== undefined) { await holdNote(info.held, step, null, subtle); give(info.held); continue; }
    // DRAFT: a step that this receiver refused FOR GOOD, with a refusal note that it signed and kept, stays refused.
    // The receiver answers as it did the first time, with that note, and checks nothing: the mirror of the row above.
    // By Part 11 7-19 a final refusal note that its sender got first decides, and a later got note of that step does
    // not count. So a receiver that took the step later (a new signature over the same signing input, a door file
    // that changed) would hold an agreement that its sender does not, and a sender could make that so on purpose.
    if (info.refused !== undefined) {
      const code = await holdRefusal(info.refused, step, null, null, subtle);
      if (refusalWordOf(code) === 'final') {
        refuseStep(code);
        if (signRefused !== undefined && !refused.includes(info.refused)) refused.push(info.refused);
        continue;
      }
    }
    // 6-09: a door takes the versions and the kinds of step that its door file names, and no other. Every such step
    // of a deal, not only a first one: the signer picks a step's version, and this row holds it to the receiver's own.
    // It is read after the two rows above, and before the check of the step:
    //   - 6-07: a step that the receiver HOLDS gets the answer of the first time, whatever its door file names now.
    //     Read the other way, a step that it took, sent again after its file changed, would get `not_taken` and a
    //     signed refusal note: two records of one deal that do not agree.
    //   - 6-06: the refusal note is given "in a call of its signer", so the caller is held to the step's business first
    //     (6-01 (5)), as 6-04 has it for a standing step.
    // A standing step is published, never sent, and no door file names its kind: it keeps the answer of 6-04 (below).
    if (takes !== undefined && payload.kind !== 'standing' && (!takes.versions.includes(versionOf(step)) || !takes.kinds.includes(payload.kind))) {
      refuseStep(NOT_TAKEN); await sayRefused(NOT_TAKEN); continue; // checked no further: the step itself is not checked (clause 9)
    }
    const result = await checkStep(step, { receivedAt, own, signer: info.signer ?? signerOfCall(payload), answered: info.answered, record: info.record, terms: info.terms, subtle });
    if (!result.ok) { refuseStep(result.code); await sayRefused(result.code); continue; } // the caller is the step's signer (the row above)
    // A standing step is published, never sent: it has no `to`, so no one can take it and no note can name its parties.
    if (result.payload.kind === 'standing') { refuseStep('not_for_us'); continue; }
    const note = await signGot({ got: digest, at: receivedAt, from: result.payload.to, to: result.payload.from });
    await holdNote(note, step, receivedAt, subtle);
    // 8.4-01: the list that the receiver's own check of the call's permit read, for a step that this permit signed.
    // The step names the permit that the call showed: the check of that permit ran in this call, whoever gave the signer.
    const underCallPermit = permitSigner !== null && result.payload.permit !== undefined && result.payload.permit === permitSigner.permitDigest;
    const permitStatus = underCallPermit && isObject(seen.permit) && typeof seen.permit.statusListToken === 'string' && seen.permit.statusListToken !== '' ? seen.permit.statusListToken : undefined;
    await take({ index, step, digest, payload: result.payload, receivedAt, note, notChecked: [...result.notChecked], ...(permitStatus === undefined ? {} : { permitStatus }) });
    give(note);
  }
  if (problems.length === 0) return { ok: true, code: 'ok', call: answer, receivedAt, got, problems, nonce, ...askOf, ...refusedOf(refused), ...saidOf(said) };
  return { ok: false, code: 'bad_step', rule: RECEIVE_CODES.bad_step, word: problems.every((p) => p.word === 'again') ? 'again' : 'final',
    detail: 'one step or more of the call did not pass (Part 11 clause 9)', call: answer, receivedAt, got, problems, nonce, ...askOf, ...refusedOf(refused), ...saidOf(said) };
}

export const problemText = (p) => `${p.step};${p.code};${p.word}`;
/** A refused got note in the field `OBT-Got-Problem`: the step digest it names and the code. No word: the caller collects again. */
export const gotProblemText = (p) => `${p.step};${p.code}`;

/**
 * The second argument of an answer: `{ door: true }` for a receiver that serves a door file (version 1), or left out.
 * It is the receiver's own word: a wrong one is a TypeError. The answers have one form, at a door and elsewhere: a
 * refused call has its word, `again` or `final`, in each binding (5.1-03, 5.2-03, 5.3-04).
 */
function atDoor(at) {
  if (!isObject(at) || (at.door !== undefined && typeof at.door !== 'boolean')) throw new TypeError('the second argument is { door: true } for a receiver that serves a door file, or it is left out');
  return at.door === true;
}

/** The statuses of a refused call that are not 401 (5.1-03), by its code alone: the word never moves the status. */
const REFUSAL_STATUS = Object.freeze({ bad_form: 400, bad_key: 403, bad_permit: 403, member_not_shown: 403, bad_step: 422 });

/**
 * The HTTP status of a refused call (5.1-03): 400 when the request is not in its form (`bad_form`); 401 when the call
 * holds no proof that passes for it (`no_presentation`, checks (3) and (4) of 6-01); 403 when the proof passes and the
 * receiver refuses the key or the permit (`bad_key`, `bad_permit`, `member_not_shown`), whatever its word; 422 for a
 * refused step (`bad_step`). No refusal is a 5xx: a caller can make the receiver's read fail (it chooses where its
 * permits' status list lives, Part 2 OBT-PMT-9-03), and a 5xx tells proxies and alarms that the receiver is down. The
 * word says whether the call can pass when it is made again. Only a 401 carries the challenge. A code no row names is a 401.
 */
export function refusalStatusOf(code) {
  return Object.hasOwn(REFUSAL_STATUS, code) ? REFUSAL_STATUS[code] : 401;
}

/**
 * The HTTP answer: { status, fields }. 200: no step was refused. A refused call: the status of refusalStatusOf, the
 * challenge on a 401 only, and `OBT-Problem` with the code and its word as one text, `<code>;<word>` (`bad_key;again`),
 * as `OBT-Step-Problem` holds a step's (5.1-03, 5.1-07). Every answer carries a nonce, so every answer says
 * `Cache-Control: no-store` (4.3-06). A field is never empty: with no got note there is no `OBT-Got`.
 * The status of a call that passes is the host's own when its content asks another one.
 * `at` is `{ door: true }` for a receiver that serves a door file (version 1), or left out: the answer is the same.
 */
export function httpAnswerOf(result, at = {}) {
  atDoor(at);
  const fields = [];
  const status = result.ok ? 200 : refusalStatusOf(result.code);
  if (status === 401) fields.push(['WWW-Authenticate', `OBT nonce="${result.nonce}"`]);
  fields.push(['OBT-Nonce', result.nonce]);
  // The receiver's ask, with every nonce (version 1, draft): the names, separated by a comma with no space.
  if (Array.isArray(result.needs)) fields.push([NEEDS_FIELD, result.needs.join(',')]);
  fields.push(['Cache-Control', 'no-store']);
  if (!result.ok) fields.push(['OBT-Problem', `${result.code};${result.word}`]);
  if (result.got.length > 0) fields.push(['OBT-Got', result.got.join(',')]);
  // The refusal notes (Part 11 7-16) beside the got notes: compact forms, separated by a comma with no space.
  if (Array.isArray(result.refused) && result.refused.length > 0) fields.push(['OBT-Refused', result.refused.join(',')]);
  if (result.problems.length > 0) fields.push(['OBT-Step-Problem', result.problems.map(problemText).join(',')]);
  if (Array.isArray(result.gotProblems) && result.gotProblems.length > 0) fields.push(['OBT-Got-Problem', result.gotProblems.map(gotProblemText).join(',')]);
  return { status, fields };
}

/**
 * What a call that carried steps is told about them over MCP and A2A: `got`, `refused` (the refusal notes, Part 11
 * 7-16) when the receiver signed one, and `problems` when a step was refused (5.2-05). A problem goes out with its
 * three members and no other: step, code, word.
 */
function stepsWord(result) {
  if (result.got.length === 0 && result.problems.length === 0) return null;
  return { got: [...result.got], ...(Array.isArray(result.refused) && result.refused.length > 0 ? { refused: [...result.refused] } : {}),
    ...(result.problems.length > 0 ? { problems: result.problems.map((p) => ({ step: p.step, code: p.code, word: p.word })) } : {}) };
}

/**
 * The MCP answer: { meta } for the `_meta` of the result, or { errorData } for the `data` of the error (5.2-03, 5.2-05).
 * The error also holds the word of the refused call under WORD_META.
 */
export function mcpAnswerOf(result, at = {}) {
  atDoor(at);
  const word = stepsWord(result);
  const present = word === null ? {} : { [PRESENT_META]: word };
  const ask = Array.isArray(result.needs) ? { [NEEDS_META]: [...result.needs] } : {};
  if (result.ok) return { meta: { [NONCE_META]: result.nonce, ...ask, ...present } };
  return { errorData: { [NONCE_META]: result.nonce, ...ask, [PROBLEM_META]: result.code, [WORD_META]: result.word, ...present } };
}

/**
 * The A2A answer: { entry } for the extension entry (`metadata` under PRESENT_A2A) of the Message or Task, or
 * { errorInfo } for the error details (5.3-04). The `metadata` of a google.rpc.ErrorInfo is a map of text to text, so
 * `got` and `problems` are each a JSON text in one entry there (5.3-06). The error also holds the word of the refused
 * call in the entry `word` (5.3-04).
 */
export function a2aAnswerOf(result, at = {}) {
  atDoor(at);
  const word = stepsWord(result);
  if (result.ok) return { entry: { nonce: result.nonce, ...(Array.isArray(result.needs) ? { needs: [...result.needs] } : {}), ...(word ?? {}) } };
  const metadata = { nonce: result.nonce };
  // A map of text to text: the ask is one JSON text there, as `got` is.
  if (Array.isArray(result.needs)) metadata.needs = JSON.stringify(result.needs);
  metadata.word = result.word;
  if (word !== null) metadata.got = JSON.stringify(word.got);
  if (word !== null && word.refused !== undefined) metadata.refused = JSON.stringify(word.refused);
  if (word !== null && word.problems !== undefined) metadata.problems = JSON.stringify(word.problems);
  return { errorInfo: { '@type': A2A_ERROR_TYPE, domain: A2A_ERROR_DOMAIN, reason: result.code.toUpperCase(), metadata } };
}
