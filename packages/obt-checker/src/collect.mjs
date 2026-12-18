// EXPERIMENTAL (OBT Part 4, 5.1-08 and 5.1-09; version 1): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// A business with no server collects the steps that wait for it at the other side's door.
//   collectCall(call, options)        THE DOOR: its whole word on ONE `GET` at the door with `OBT-Deal`, in one order
//   httpCollectAnswerOf(result)       the status, the fields and the content of the HTTP answer
//   takeCollected(answer, options)    THE COLLECTOR: its whole word on ONE such answer, in one order
//   nextFieldsOf(result)              the fields of the collector's next call to the door (`OBT-Got`, `OBT-Step-Problem`)
//
// collectCall options: those of checkCall (receiver, now, checkKey, checkPermit, takeNonce, subtle), and
//   own        the key digests of the door's own Business Keys: one or more
//   needs      the door's ask (4.4-01), or left out: checkCall refuses a key that does not show it, and every result
//              names it, so that every answer gives it beside the nonce
//   giveNonce  () => a new nonce of this receiver (4.3-01)
//   dealOf     async ({ deal }) => what the door's record holds for the deal, or nothing:
//                steps         { step, noted } for each step of the deal, in the order the door made or got them:
//                              the compact form, and `noted` true when the door holds a got note for it
//                sameBusiness  the groups of key digests that the record holds as one business, when it holds any
//                permits       the Agent Permits that the door's own agents signed steps of the deal with, when it
//                              holds any: each in its compact form with no KB-JWT (it ends with `~`)
//   gave       async ({ deal, to, steps, at }) => nothing. The door records that it gave these steps (their digests)
//              to the caller (its key digest) at this time: a got note for one of them is held to it.
//   gaveOf, takeNote   as receiveCall takes them (receive.mjs): the got notes of the request.
// A standing step is never collected: it names no deal, so no record of a deal holds it, and a collector refuses it.
// The order: the presentation (rows (1) to (4) of 6-01); a GET carries no step and names a deal (`bad_form`); a permit
// collects only with the act `got` (`bad_permit`); the got notes and the step problems of the request; then the steps.
// The door gives a step when the door made it, its `to` is the caller's business, and the door holds no got note for
// it: the oldest COLLECT_MAX_STEPS, and `more` when more wait. A caller that is no party of the deal, and a deal that
// the door does not hold, get the same answer: no step. So a caller cannot learn that a deal is there.
// A step that names a permit comes with that permit (5.1-08): `permits` holds each permit of the record that a step of
// THIS answer names, once, in the order of the steps. A permit that no step of the answer names is not given. A step
// whose permit the record does not hold is given all the same: its collector checks it with a permit it holds.
//
// The result of collectCall:
//   { ok: true, code: 'ok', call, receivedAt, deal, steps, more, permits, noted, gotProblems, told, nonce }
//   { ok: false, code, rule, word, detail, receivedAt, steps: [], more: false, permits: [], noted: [], gotProblems: [], told: [], nonce }
//
// takeCollected options:
//   deal       the deal the collector asked for
//   door       the key digest of the Business Key of the door's business (the collector checked that key before it called)
//   signer     that key, as checkStep takes a signer: { keyDigest, publicKey, exp }
//   own, recordOf, signGot, take   as receiveCall takes them. now: the time of the answer (the receive time, 5.1-09).
//              `take` gets `permitStatus` for a step that was checked with a permit of the answer: the status list
//              token that the collector's own permit check read (its `statusListToken`), to keep with the step
//              (Part 2 OBT-PMT-8.4-01).
//   checkPermit  async (permit) => the result of the collector's own check of a permit of the answer (checkPermit of
//              permit.mjs, Part 2 clause 8.4, with the Business Key that the permit names): { verdict, permitDigest,
//              signer }. Left out: the collector's software takes no permit from an answer.
// A step that names a permit is checked with the permit that the collector's record holds for it (`signer` of
// recordOf); with none, with the permit of the answer's `permits` whose permit digest is the step's `permit`, when the
// collector's check says it is valid; with neither, the step is refused with `no_permit`. A permit of the answer is
// checked once, and a permit that no step names is not read (5.1-09).
// The collector takes a collected step only when the step is of the deal it asked for and its `from` is the door's
// business (`not_from_door`, final): a door cannot hand over the step of another business, or of another deal.
// The result of takeCollected:
//   { ok: true, code: 'ok', receivedAt, got, problems, more }     got: its notes; problems: { step, code, word }
//   { ok: false, code: 'bad_answer', detail, receivedAt, got: [], problems: [], more: false }   it took no step
// An error is for the caller's own parts only (its options, its record, its signer): a TypeError. An answer never
// makes takeCollected throw, whatever it holds and however long it is.
import { parseIJson } from './iJson.mjs';
import { nowOf } from './index.mjs';
import { checkCall, CALL_CODES, needsFault, NEEDS_FIELD } from './present.mjs';
import { checkStep, againOrFinal, stepDigestOf } from './step.mjs';
import { permitDigestOf } from './permit.mjs';
import { GOT_ACT } from './got.mjs';
import { FORM_ROWS, payloadOf, oneBusiness, holdNote, requestNotesOf, readNotes, signersOfCall, problemText, gotProblemText, refusalStatusOf } from './receive.mjs';
import { subtleOf } from './webCrypto.mjs';

/** The top number of steps in one answer of a door (5.1-08). */
export const COLLECT_MAX_STEPS = 8;
/** The most characters in one Agent Permit that a collection answer carries: as in a deal file (Part 11 Annex J, J-03). */
export const COLLECT_MAX_PERMIT_CHARS = 65536;
/** The media type of the content of that answer (5.1-08). */
export const STEPS_CONTENT_TYPE = 'application/obt-steps+json';
/** A collected step that is not of the asked deal, or not made by the door's business (5.1-09). The same step cannot become right. */
export const NOT_FROM_DOOR = 'not_from_door';
/** The answer of a door that is not in its form: the collector takes no step from it (5.1-09). */
export const BAD_ANSWER = 'bad_answer';

const enc = new TextEncoder();
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const KEY = /^obt-key:sha256:[A-Za-z0-9_-]{43}$/u;
const NONCE = /^[A-Za-z0-9_-]{22,}$/u;
const DEAL = /^[A-Za-z0-9_-]{21}[AQgw]$/u;
const STEP = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u;
/** An Agent Permit as its holder keeps it (RFC 9901 clause 4): the signed JWT, its disclosures, and no KB-JWT after the last `~`. */
const PERMIT_HELD = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+~(?:[A-Za-z0-9_-]+~)*$/u;
// The length first: the pattern has a group that repeats, and an engine may run out of stack on a text of megabytes.
const isPermitHeld = (x) => typeof x === 'string' && x.length <= COLLECT_MAX_PERMIT_CHARS && PERMIT_HELD.test(x);
const fail = (code, detail, word = 'final') => ({ ok: false, code, rule: CALL_CODES[code], word, detail });
const ownKeys = (own) => { if (!Array.isArray(own) || own.length === 0 || !own.every((d) => typeof d === 'string' && KEY.test(d))) throw new TypeError('own is the list of the business\'s own key digests: one or more'); };

export async function collectCall(call, options = {}) {
  if (!isObject(options)) throw new TypeError('options is an object');
  const { own, giveNonce, checkKey, checkPermit, dealOf, gave, gaveOf, takeNote, subtle = subtleOf() } = options;
  if (!isObject(call) || call.binding !== 'http' || call.method !== 'GET') throw new TypeError('collectCall is for a GET at the door: a POST there goes to receiveCall');
  ownKeys(own);
  for (const [name, f] of [['giveNonce', giveNonce], ['checkKey', checkKey], ['dealOf', dealOf], ['gave', gave], ['gaveOf', gaveOf], ['takeNote', takeNote]]) {
    if (typeof f !== 'function') throw new TypeError(`${name} is a function`);
  }
  if (checkPermit !== undefined && typeof checkPermit !== 'function') throw new TypeError('checkPermit is a function, or left out');
  if (options.needs !== undefined && needsFault(options.needs) !== null) throw new TypeError(`needs is the door's ask, or it is left out: ${needsFault(options.needs)}`);
  // The door's ask goes out with every nonce (4.4-01): every result names it, so every answer gives it.
  const askOf = options.needs === undefined ? {} : { needs: [...options.needs] };
  const receivedAt = Math.floor(nowOf(options).getTime() / 1000);
  // The door's own nonce first: a door whose nonce is wrong fails before it spends the caller's.
  const nonce = await giveNonce();
  if (typeof nonce !== 'string' || !NONCE.test(nonce)) throw new TypeError('giveNonce gives a nonce: 128 bits or more in base64url (4.3-01)');
  const refused = (r) => ({ ...r, receivedAt, steps: [], more: false, permits: [], noted: [], gotProblems: [], told: [], nonce, ...askOf });

  // ---- rows (1) to (4): the presentation ----
  const seen = { key: null, permit: null };
  const answer = await checkCall(call, {
    ...options,
    checkKey: async (shown) => { seen.key = await checkKey(shown); return seen.key; },
    ...(checkPermit === undefined ? {} : { checkPermit: async (shown, keyResult) => { seen.permit = await checkPermit(shown, keyResult); return seen.permit; } }),
  });
  if (!answer.ok) return refused(answer);

  // ---- what a GET at the door is, and who may collect ----
  if (answer.steps.length > 0) return refused(fail('bad_form', 'a GET at the door carries no deal step: a POST carries steps (5.4-01)'));
  if (answer.deal === null) return refused(fail('bad_form', 'a GET at the door names the deal in OBT-Deal (5.1-08)'));
  const { keySigner, permitSigner } = signersOfCall(answer, seen);
  // A call with a permit that passed has the signer of its permit (6-01 (2)): `permitSigner` is null for a call with a key only.
  if (permitSigner !== null && (!Array.isArray(permitSigner.acts) || !permitSigner.acts.includes(GOT_ACT))) {
    return refused(fail('bad_permit', 'the permit does not hold the act `got`: it collects no step (5.1-08)'));
  }

  // ---- what the request says of the steps its caller collected before (5.1-09): a noted step is given no more ----
  const request = await requestNotesOf(call, subtle);
  if (!request.ok) return refused(fail('bad_form', request.detail));
  const { noted, gotProblems } = await readNotes(request.notes, { caller: answer, keySigner, permitSigner, gaveOf, takeNote, subtle });

  // ---- the steps that wait for the caller ----
  const held = (await dealOf({ deal: answer.deal })) ?? { steps: [] };
  if (!isObject(held) || !Array.isArray(held.steps) || !held.steps.every((e) => isObject(e) && typeof e.step === 'string' && typeof e.noted === 'boolean')) {
    throw new TypeError('dealOf gives { steps }: { step, noted } for each step of the deal; or nothing');
  }
  if (held.permits !== undefined && (!Array.isArray(held.permits) || ![...held.permits].every(isPermitHeld))) {
    throw new TypeError(`dealOf gives permits: the Agent Permits of the door's own agents, each in its compact form with no KB-JWT and at most ${COLLECT_MAX_PERMIT_CHARS} characters; or it leaves them out`);
  }
  const waiting = [];
  for (const e of held.steps) {
    const payload = payloadOf(e.step);
    if (payload === null || payload.deal !== answer.deal) throw new TypeError('dealOf gives the steps of the deal that was asked, in their compact form');
    // Not a step the door made (it got it), or not one to the caller's business: nothing is said of it.
    if (!own.includes(payload.from) || !oneBusiness(held, payload.to, answer.keyDigest)) continue;
    const digest = await stepDigestOf(e.step, subtle);
    if (e.noted || noted.includes(digest) || waiting.some((w) => w.digest === digest)) continue;
    waiting.push({ step: e.step, digest, permit: payload.permit });
  }
  const now = waiting.slice(0, COLLECT_MAX_STEPS);
  // ---- the permit of each step of THIS answer that names one, once, as the door holds it (5.1-08) ----
  const permits = [];
  const named = now.map((w) => w.permit).filter((name) => typeof name === 'string');
  if (named.length > 0 && held.permits !== undefined) {
    const byName = new Map();
    for (const text of held.permits) { const name = await permitDigestOf(text, subtle); if (!byName.has(name)) byName.set(name, text); }
    for (const name of named) { const text = byName.get(name); if (text !== undefined && !permits.includes(text)) permits.push(text); }
  }
  if (now.length > 0) await gave({ deal: answer.deal, to: answer.keyDigest, steps: now.map((w) => w.digest), at: receivedAt });
  return { ok: true, code: 'ok', call: answer, receivedAt, deal: answer.deal, steps: now.map((w) => w.step), more: waiting.length > COLLECT_MAX_STEPS, permits,
    noted, gotProblems, told: request.told, nonce, ...askOf };
}

/**
 * The HTTP answer of the door to a GET: { status, fields, content }. 200 with the content `{"steps":[...]}`, the
 * member `more` (true) only when more steps wait, and the member `permits` only when the result holds a permit
 * (5.1-08): in that order. A refused call has the status of refusalStatusOf (5.1-03: the challenge in a 401 only),
 * and `OBT-Problem` holds the code and the word, as every refused
 * call has them. No answer that carries a nonce is stored (`no-store`, 4.3-06). A door with an ask (`needs` of the
 * options) gives it in `OBT-Needs`, right after `OBT-Nonce`, in every answer (4.4-01).
 */
export function httpCollectAnswerOf(result) {
  const fields = [];
  const status = result.ok ? 200 : refusalStatusOf(result.code);
  if (status === 401) fields.push(['WWW-Authenticate', `OBT nonce="${result.nonce}"`]);
  fields.push(['OBT-Nonce', result.nonce]);
  // The door's ask, with every nonce (4.4-01): the names, separated by a comma with no space.
  if (Array.isArray(result.needs)) fields.push([NEEDS_FIELD, result.needs.join(',')]);
  fields.push(['Cache-Control', 'no-store']);
  if (!result.ok) return { status, fields: [...fields, ['OBT-Problem', `${result.code};${result.word}`]], content: null };
  fields.push(['Content-Type', STEPS_CONTENT_TYPE]);
  if (result.gotProblems.length > 0) fields.push(['OBT-Got-Problem', result.gotProblems.map(gotProblemText).join(',')]);
  const permits = Array.isArray(result.permits) && result.permits.length > 0 ? { permits: result.permits } : {};
  return { status: 200, fields, content: enc.encode(JSON.stringify({ steps: result.steps, ...(result.more ? { more: true } : {}), ...permits })) };
}

/** The content of a door's answer in its form (5.1-08): { steps, more, permits }, or the text of what is wrong. */
function contentOf(answer) {
  if (!isObject(answer) || answer.status !== 200) return 'the status is not 200';
  if (!Array.isArray(answer.fields) || !answer.fields.every((f) => Array.isArray(f) && f.length === 2 && typeof f[0] === 'string' && typeof f[1] === 'string')) return 'the answer has no list of fields';
  const types = answer.fields.filter(([name]) => name.toLowerCase() === 'content-type');
  if (types.length !== 1 || types[0][1] !== STEPS_CONTENT_TYPE) return `the Content-Type is not ${STEPS_CONTENT_TYPE}`;
  if (!(answer.content instanceof Uint8Array)) return 'the answer has no content';
  let value;
  try { value = parseIJson(strictText.decode(answer.content)); } catch { return 'the content is not I-JSON'; }
  const names = isObject(value) ? Object.keys(value) : null;
  if (names === null || !names.includes('steps') || !names.every((n) => n === 'steps' || n === 'more' || n === 'permits')) {
    return 'the content is an object with `steps`, `more` when more steps wait, `permits` when a step names a permit, and no other member';
  }
  if (names.includes('more') && value.more !== true) return '`more` is `true`, or it is not there';
  if (!Array.isArray(value.steps) || value.steps.length > COLLECT_MAX_STEPS || !value.steps.every((s) => typeof s === 'string' && STEP.test(s))) {
    return `\`steps\` is a list of at most ${COLLECT_MAX_STEPS} compact forms`;
  }
  const permits = names.includes('permits') ? value.permits : [];
  if (!Array.isArray(permits) || permits.length > COLLECT_MAX_STEPS || ![...permits].every(isPermitHeld)) {
    return `\`permits\` is a list of at most ${COLLECT_MAX_STEPS} Agent Permits, each in its compact form with no KB-JWT and at most ${COLLECT_MAX_PERMIT_CHARS} characters`;
  }
  return { steps: value.steps, more: value.more === true, permits };
}

export async function takeCollected(answer, options = {}) {
  if (!isObject(options)) throw new TypeError('options is an object');
  const { deal, door, signer, own, recordOf, signGot, take, checkPermit, subtle = subtleOf() } = options;
  ownKeys(own);
  if (typeof deal !== 'string' || !DEAL.test(deal)) throw new TypeError('deal is the deal that was asked for');
  if (typeof door !== 'string' || !KEY.test(door) || own.includes(door)) throw new TypeError('door is the key digest of the Business Key of the door\'s business');
  if (signer !== undefined && (!isObject(signer) || signer.keyDigest !== door)) throw new TypeError('signer is the Business Key of the door, as checkStep takes a signer; or left out');
  for (const [name, f] of [['recordOf', recordOf], ['signGot', signGot], ['take', take]]) if (typeof f !== 'function') throw new TypeError(`${name} is a function`);
  if (checkPermit !== undefined && typeof checkPermit !== 'function') throw new TypeError('checkPermit is a function, or left out');
  const receivedAt = Math.floor(nowOf(options).getTime() / 1000);
  const content = contentOf(answer);
  if (typeof content === 'string') return { ok: false, code: BAD_ANSWER, detail: content, receivedAt, got: [], problems: [], more: false };

  // The permit of the answer that a step names, as checkStep takes a signer: read only when a step needs it, and
  // checked once. undefined: the answer holds no such permit, the collector takes none, or its check does not pass it.
  let permitNames = null; const permitSigners = new Map();
  // Part 2 OBT-PMT-8.4-01: the status list token that the collector's check of a permit of the answer read, by the
  // permit's digest. The collector keeps it with each step that this permit signed.
  const permitLists = new Map();
  const permitOfAnswer = async (name) => {
    if (checkPermit === undefined) return undefined;
    if (permitSigners.has(name)) return permitSigners.get(name);
    if (permitNames === null) { permitNames = []; for (const text of content.permits) permitNames.push(await permitDigestOf(text, subtle)); }
    const at = permitNames.indexOf(name);
    let ofPermit;
    if (at >= 0) {
      const result = await checkPermit(content.permits[at]);
      // `permitDigest` null: the check could not read the text as a permit. The text is the door's: that is no error
      // of the collector, and the collector then holds no permit for the step. The digest of another permit is.
      const named = isObject(result) ? result.permitDigest : undefined; // read once
      if (named !== null && named !== name) throw new TypeError('checkPermit gave no result for the permit of the answer that it was asked to check');
      if (named === name && result.verdict === 'valid' && isObject(result.signer)) {
        ofPermit = result.signer;
        if (typeof result.statusListToken === 'string' && result.statusListToken !== '') permitLists.set(name, result.statusListToken);
      }
    }
    permitSigners.set(name, ofPermit);
    return ofPermit;
  };

  const got = []; const problems = [];
  for (const [index, step] of content.steps.entries()) {
    const digest = await stepDigestOf(step, subtle);
    const refuse = (code) => { if (!problems.some((x) => x.step === digest && x.code === code)) problems.push({ step: digest, code, word: code === NOT_FROM_DOOR ? 'final' : againOrFinal(code) }); };
    const give = (note) => { if (!got.includes(note)) got.push(note); };
    const formed = await checkStep(step, { receivedAt, own, subtle });
    if (FORM_ROWS.includes(formed.rule)) { refuse(formed.code); continue; }
    const payload = payloadOf(step);
    const info = (await recordOf({ index, step, digest, payload })) ?? {};
    if (!isObject(info)) throw new TypeError('recordOf gives an object, or nothing');
    // A door hands over only its own business's steps of the deal that was asked: not the step of another business,
    // and not a step of another deal. Not when it would pass, and not when the collector holds it already.
    if (payload.deal !== deal || !oneBusiness(info.record, payload.from, door)) { refuse(NOT_FROM_DOOR); continue; }
    if (info.held !== undefined) { await holdNote(info.held, step, null, subtle); give(info.held); continue; }
    // The key the collector called with checks the steps of that key. A step that names a permit needs the permit: the
    // one the collector's record holds, or else the one of the answer (5.1-09). With neither, the check says `no_permit`.
    // "Holds" is by the permit digest that the step names: a record that holds another permit for the step does not
    // keep the collector from the right permit of the answer.
    const ofDoor = signer !== undefined && payload.from === door ? signer : undefined;
    const holdsPermit = isObject(info.signer) && info.signer.permitDigest === payload.permit;
    const ofAnswer = typeof payload.permit === 'string' && !holdsPermit ? await permitOfAnswer(payload.permit) : undefined;
    const result = await checkStep(step, { receivedAt, own, signer: ofAnswer ?? info.signer ?? ofDoor, answered: info.answered, record: info.record, terms: info.terms, subtle });
    if (!result.ok) { refuse(result.code); continue; }
    const note = await signGot({ got: digest, at: receivedAt, from: result.payload.to, to: result.payload.from });
    await holdNote(note, step, receivedAt, subtle);
    // 8.4-01: only for a step that was checked with the permit of the answer, whose check ran in this call.
    const permitStatus = ofAnswer !== undefined ? permitLists.get(payload.permit) : undefined;
    await take({ index, step, digest, payload: result.payload, receivedAt, note, notChecked: [...result.notChecked], ...(permitStatus === undefined ? {} : { permitStatus }) });
    give(note);
  }
  return { ok: true, code: 'ok', receivedAt, got, problems, more: content.more };
}

/** The fields of the collector's next call to the door (5.1-09): its got notes, and the steps it refused. A field is never empty. */
export function nextFieldsOf(result) {
  if (!isObject(result) || !Array.isArray(result.got) || !Array.isArray(result.problems)) throw new TypeError('nextFieldsOf takes the result of takeCollected');
  const fields = [];
  if (result.got.length > 0) fields.push(['OBT-Got', result.got.join(',')]);
  if (result.problems.length > 0) fields.push(['OBT-Step-Problem', result.problems.map(problemText).join(',')]);
  return fields;
}
