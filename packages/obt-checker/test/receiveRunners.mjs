// DRAFT. The one runner of the receive vectors (fixtures/receive-vectors.json, OBT Part 4 clause 6): the package's test
// (receive.test.ts) and the node tool of the draft folder both call these functions, so both run the same check.
// Each function gives the list of what differs from the vector's expectation: an empty list is a pass.
// `m` is the module under test (src/receive.mjs). The runner plays the receiver's own parts: its record, its signer
// (it hands out the got notes that the maker signed), its store of steps, its nonces. It writes down each ask.
import { createHash } from 'node:crypto';

const bytesOf = (b64u) => new Uint8Array(Buffer.from(b64u, 'base64url'));
/** A value with the members of each object in one order, as a text: two values are the same when their texts are. */
const textOf = (v) => JSON.stringify(v, (_k, x) => (x !== null && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
const same = (a, b) => textOf(a) === textOf(b);
const show = (v) => { const t = textOf(v) ?? String(v); return t.length > 160 ? `${t.slice(0, 160)}...` : t; };
/** The detail of a refusal: one line of visible ASCII, at most 200 characters. */
const DETAIL = /^[\x20-\x7E]{1,200}$/u;
/** The step digest, by the runner's own arithmetic (Part 11 6.2-01): the SHA-256 of the text before the last dot. */
const digestOf = (compact) => `sha256:${createHash('sha256').update(compact.slice(0, compact.lastIndexOf('.')), 'ascii').digest('base64url')}`;
/**
 * The members of a document's payload, read by the runner's own hand: where the payload holds an object `obt` (the
 * naming rule, Part 0: a step, a note), the names of its top level and the members of `obt` as one object; else the
 * payload as it is.
 */
const flat = (p) => (p !== null && typeof p === 'object' && p.obt !== null && typeof p.obt === 'object' && !Array.isArray(p.obt) ? (({ obt, ...top }) => ({ ...top, ...obt }))(p) : p);
const payloadOf = (compact) => flat(JSON.parse(Buffer.from(compact.split('.')[1], 'base64url').toString('utf8')));

/**
 * The receiver of one vector: the options of receiveCall, and what the kernel asked of them.
 * `change` is for an own-error row: omit (options to leave out), raw (options to replace), give, records, notes.
 */
function receiverOf(v, change = {}) {
  const store = new Map(Object.entries(v.nonces));
  const records = change.records ?? v.records;
  const notes = change.notes ?? v.notes;
  const refusals = change.refusals ?? v.refusals; // the refusal notes that the receiver's signer gives, by step digest: with them the receiver signs refusal notes
  const asked = { events: [], signed: [], taken: [], faults: [], refusedAsked: [] };
  let current = null; // the index of the step the kernel works on: its record is asked first
  const options = {
    receiver: v.receiver,
    now: new Date(v.now_ms ?? v.now * 1000),
    checkKey: async () => v.keyResult,
    ...(v.needs === undefined ? {} : { needs: v.needs }), // the receiver's ask (version 1, draft)
    ...(v.takesPermit === false ? {} : { checkPermit: async () => v.permitResult }),
    ...(v.doorTakes === undefined ? {} : { takes: v.doorTakes }), // what the receiver's door file names in `takes` (6-09)
    keySealed: async () => v.keySealed !== false, // the stand-in key is sealed by a listed issuer (Part 4 6-03)
    takeNonce: (nonce) => { const at = store.get(nonce); store.delete(nonce); return at; },
    own: v.own,
    recordOf: async (ask) => {
      current = ask.index;
      asked.events.push(`record:${ask.index}`);
      if (!same(Object.keys(ask).sort(), ['digest', 'index', 'payload', 'step'])) asked.faults.push(`the record was asked with the members ${Object.keys(ask).sort().join(', ')}`);
      else {
        if (ask.digest !== digestOf(ask.step)) asked.faults.push(`the record was asked for step ${ask.index} with the digest ${ask.digest}`);
        if (!same(ask.payload, payloadOf(ask.step))) asked.faults.push(`the record was asked for step ${ask.index} with another payload than the step's`);
      }
      const r = records[String(ask.index)];
      if (r === null || typeof r !== 'object') return r;
      const { terms_b64url, ...rest } = r;
      return { ...rest, ...(terms_b64url === undefined ? {} : { terms: bytesOf(terms_b64url) }) };
    },
    signGot: async (ask) => { asked.events.push(`sign:${current}`); asked.signed.push(ask); return notes[ask.got]; },
    ...(refusals === undefined ? {} : { signRefused: async (ask) => { asked.events.push(`refuse:${current}`); asked.refusedAsked.push(ask); return refusals[ask.refused]; } }),
    take: async (t) => {
      asked.events.push(`take:${t.index}`);
      // `permitStatus` is there only for a step that the call's own permit signed, when the permit check read a list (8.4-01).
      const members = Object.keys(t).filter((k) => k !== 'permitStatus').sort();
      if (!same(members, ['digest', 'index', 'note', 'notChecked', 'payload', 'receivedAt', 'step'].sort())) { asked.faults.push(`take got the members ${Object.keys(t).sort().join(', ')}`); return; }
      if (Object.hasOwn(t, 'permitStatus') && typeof t.permitStatus !== 'string') asked.faults.push(`take got a permitStatus that is no text (step ${t.index})`);
      if (!same(t.payload, payloadOf(t.step))) asked.faults.push(`take got another payload than the step's (step ${t.index})`);
      asked.taken.push({ index: t.index, step: t.step, digest: t.digest, kind: t.payload.kind, receivedAt: t.receivedAt, note: t.note, notChecked: t.notChecked, ...(Object.hasOwn(t, 'permitStatus') ? { permitStatus: t.permitStatus } : {}) });
    },
    giveNonce: () => ('give' in change ? change.give : v.give),
  };
  for (const name of change.omit ?? []) delete options[name];
  Object.assign(options, change.raw ?? {});
  return { options, asked, spent: () => Object.keys(v.nonces).some((n) => !store.has(n)) };
}

const REFUSAL = ['code', 'detail', 'got', 'nonce', 'ok', 'problems', 'receivedAt', 'rule', 'word'];

/** What differs between the result of receiveCall and the expectation. A refusal's `detail` is held to its shape only. */
function compareResult(got, expect, problems) {
  const p = (text) => problems.push(text);
  if (got === null || typeof got !== 'object') { p(`the result is ${show(got)}`); return; }
  if (got.code !== expect.code) p(`code ${got.code}, wanted ${expect.code}${got.detail ? ` (${got.detail})` : ''}`);
  if (expect.ok) { if (!same(got, expect)) p(`the result is ${show(got)}, wanted ${show(expect)}`); return; }
  const { detail, ...rest } = got;
  if (typeof detail !== 'string' || !DETAIL.test(detail)) p(`the detail is not one line of at most 200 visible ASCII characters: ${show(detail)}`);
  // A receiver that signs refusal notes names `refused` in every result.
  // A receiver with an ask names it in every result (`needs`); `member_not_shown` names what the key does not show.
  const members = [...REFUSAL, ...(expect.code === 'bad_step' ? ['call'] : []), ...(expect.refused !== undefined ? ['refused'] : []),
    ...(expect.needs !== undefined ? ['needs'] : []), ...(expect.code === 'member_not_shown' ? ['missing'] : [])].sort();
  if (!same(Object.keys(got).sort(), members)) p(`the refusal has the members ${Object.keys(got).sort().join(', ')}`);
  for (const k of Object.keys(expect)) if (!same(rest[k], expect[k])) p(`${k} is ${show(rest[k])}, wanted ${show(expect[k])}`);
}

/**
 * An answer with the two JSON texts of an A2A error (`got`, `problems`) read: two JSON texts of one value are the same.
 * An entry that is no JSON text stays as it is, so it differs from the expectation.
 */
function read(answer) {
  const md = answer?.errorInfo?.metadata;
  if (md === null || typeof md !== 'object') return answer;
  const parsed = { ...md };
  for (const k of ['got', 'refused', 'problems']) if (typeof md[k] === 'string') { try { parsed[k] = { json: JSON.parse(md[k]) }; } catch { /* stays a text */ } }
  return { errorInfo: { ...answer.errorInfo, metadata: parsed } };
}

/** What differs between the three answers the module makes of `result` and the expectation. */
function compareAnswers(m, result, expect, problems, label) {
  // Each answer with no second argument, for a receiver that serves no door file, and at a door.
  const asks = [['http', (r) => m.httpAnswerOf(r), 'http'], ['http with door false', (r) => m.httpAnswerOf(r, { door: false }), 'http'],
    ['http with an empty second argument', (r) => m.httpAnswerOf(r, {}), 'http'], ['http at a door', (r) => m.httpAnswerOf(r, { door: true }), 'httpAtDoor'],
    ['mcp', (r) => m.mcpAnswerOf(r), 'mcp'], ['mcp with door false', (r) => m.mcpAnswerOf(r, { door: false }), 'mcp'], ['mcp at a door', (r) => m.mcpAnswerOf(r, { door: true }), 'mcpAtDoor'],
    ['a2a', (r) => m.a2aAnswerOf(r), 'a2a'], ['a2a with door false', (r) => m.a2aAnswerOf(r, { door: false }), 'a2a'], ['a2a at a door', (r) => m.a2aAnswerOf(r, { door: true }), 'a2aAtDoor']];
  for (const [name, f, member] of asks) {
    let answer;
    try { answer = f(result); } catch (e) { problems.push(`${label}the ${name} answer threw: ${String(e).slice(0, 160)}`); continue; }
    if (expect[member] === undefined) { problems.push(`${label}the vector has no ${member} answer`); continue; }
    if (!same(read(answer), read(expect[member]))) problems.push(`${label}the ${name} answer is ${show(answer)}, wanted ${show(expect[member])}`);
    // The order of the HTTP fields is part of the expectation: `same` sorts members of objects, never the items of a list.
  }
}

/** One vector: receiveCall, what it asked of the receiver, and the three answers. */
export async function runReceiveVector(v, m) {
  const problems = [];
  const { options, asked } = receiverOf(v);
  let got;
  try { got = await m.receiveCall(v.call, options); } catch (e) { return [`receiveCall threw: ${String(e).slice(0, 200)}`]; }
  compareResult(got, v.expect.result, problems);
  problems.push(...asked.faults);
  if (!same(asked.events, v.expect.events)) problems.push(`the kernel asked ${show(asked.events)}, wanted ${show(v.expect.events)}`);
  if (!same(asked.signed, v.expect.signed)) problems.push(`the signer was asked for ${show(asked.signed)}, wanted ${show(v.expect.signed)}`);
  if (!same(asked.refusedAsked, v.expect.refusedAsked ?? [])) problems.push(`the signer was asked for the refusal notes ${show(asked.refusedAsked)}, wanted ${show(v.expect.refusedAsked ?? [])}`);
  if (!same(asked.taken, v.expect.taken)) problems.push(`the receiver recorded ${show(asked.taken)}, wanted ${show(v.expect.taken)}`);
  if (got !== null && typeof got === 'object') compareAnswers(m, got, v.expect, problems, '');
  // The answers again, from the expectation itself: they do not rest on what receiveCall gave.
  compareAnswers(m, { ...v.expect.result, ...(v.expect.result.ok ? {} : { detail: 'a detail' }) }, v.expect, problems, 'from the expected result: ');
  return problems;
}

/** One own-error row: the vector it names, with one part of the receiver changed, makes a TypeError. */
export async function runReceiveThrow(t, file, m) {
  const v = file.vectors.find((x) => x.name === t.vector);
  if (v === undefined) return [`no vector is named ${t.vector}`];
  const { options, asked, spent } = receiverOf(v, t);
  let got;
  try { got = await m.receiveCall(v.call, options); } catch (e) {
    const problems = [];
    if (!(e instanceof TypeError)) problems.push(`it threw ${String(e).slice(0, 160)}, wanted a TypeError`);
    if (!same(asked.events, t.events)) problems.push(`the kernel had asked ${show(asked.events)} when it threw, wanted ${show(t.events)}`);
    if (spent() !== t.spent) problems.push(`the caller's nonce was ${spent() ? '' : 'not '}spent when it threw`);
    if (asked.taken.length !== t.takes) problems.push(`the receiver had recorded ${asked.taken.length} step(s) when it threw, wanted ${t.takes}`);
    return problems;
  }
  return [`no TypeError: the result is ${show(got)}`];
}

/** The tables of the module against the fixture's. */
export function runReceiveTables(file, m) {
  const problems = [];
  if (!same(m.RECEIVE_CODES, file.codes)) problems.push(`RECEIVE_CODES is ${show(m.RECEIVE_CODES)}`);
  if (!Object.isFrozen(m.RECEIVE_CODES)) problems.push('RECEIVE_CODES is not frozen');
  for (const [name, value] of Object.entries(file.constants)) if (m[name] !== value) problems.push(`${name} is ${show(m[name])}, wanted ${show(value)}`);
  // The second argument of an answer is the receiver's own word: a wrong one is a TypeError, for a good answer and a refusal.
  if (!Array.isArray(file.notAtDoor) || file.notAtDoor.length === 0) problems.push('the fixture has no list notAtDoor');
  else for (const v of [file.vectors.find((x) => x.expect.result.ok), file.vectors.find((x) => !x.expect.result.ok)]) {
    if (v === undefined) { problems.push('the fixture lacks a good answer or a refusal'); continue; }
    const result = { ...v.expect.result, ...(v.expect.result.ok ? {} : { detail: 'a detail' }) };
    for (const at of file.notAtDoor) for (const name of ['httpAnswerOf', 'mcpAnswerOf', 'a2aAnswerOf']) {
      try { problems.push(`${name} with ${show(at)} as its second argument gave ${show(m[name](result, at))}`); } catch (e) {
        if (!(e instanceof TypeError)) problems.push(`${name} with ${show(at)} threw ${String(e).slice(0, 120)}, wanted a TypeError`);
      }
    }
  }
  return problems;
}
