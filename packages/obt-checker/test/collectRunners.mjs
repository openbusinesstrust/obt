// DRAFT. The one runner of the collect vectors (fixtures/collect-vectors.json; OBT Part 4, 5.1-08 and 5.1-09): the
// package's test (collect.test.ts) and the node tool of the draft folder both call these functions, so both run the
// same check. Each function gives the list of what differs from the vector's expectation: an empty list is a pass.
// `m` is src/collect.mjs and `r` is src/receive.mjs. The runner plays the own parts of the door and of the collector:
// the record, the signer (it hands out the got notes that the maker signed), the store, the nonces. It writes down
// each ask.
import { createHash } from 'node:crypto';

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
/** The permit digest, by the runner's own arithmetic (Part 2 6.4-01): the SHA-256 of the signed JWT's header and payload. */
const permitNameOf = (shown) => `obt-permit:sha256:${createHash('sha256').update(shown.split('~')[0].split('.').slice(0, 2).join('.'), 'ascii').digest('base64url')}`;
const keysOf = (o) => Object.keys(o).sort();
const dec = new TextDecoder();
const bytesOf = (b64u) => new Uint8Array(Buffer.from(b64u, 'base64url'));
/** What a record gives for a step: `terms_b64url` are the bytes of the terms document. */
const recordGiven = (x) => { if (x === null || typeof x !== 'object') return x; const { terms_b64url, ...rest } = x; return { ...rest, ...(terms_b64url === undefined ? {} : { terms: bytesOf(terms_b64url) }) }; };
const enc = new TextEncoder();

/**
 * The door of one vector: the options of collectCall and of receiveCall, and what the kernel asked of them.
 * `change` is for an own-error row: omit (options to leave out), raw (options to replace), give, deals, gaveRecord.
 */
function doorOf(v, change = {}) {
  const store = new Map(Object.entries(v.nonces));
  const deals = change.deals ?? v.deals ?? {};
  const gaveRecord = change.gaveRecord ?? v.gaveRecord ?? {};
  const asked = { events: [], gaveCalls: [], notesTaken: [], signed: [], taken: [], faults: [] };
  let current = null;
  const options = {
    receiver: v.receiver,
    now: new Date(v.now_ms ?? v.now * 1000),
    checkKey: async () => v.keyResult,
    ...(v.takesPermit === false ? {} : { checkPermit: async () => v.permitResult }),
    keySealed: async () => v.keySealed !== false, // the stand-in key is sealed by a listed issuer (Part 4 6-03)
    takeNonce: (nonce) => { const at = store.get(nonce); store.delete(nonce); return at; },
    own: v.own,
    ...(v.needs === undefined ? {} : { needs: v.needs }), // the door's ask (4.4-01)
    giveNonce: () => ('give' in change ? change.give : v.give),
    dealOf: async (ask) => {
      if (!same(keysOf(ask), ['deal'])) asked.faults.push(`dealOf was asked with the members ${keysOf(ask).join(', ')}`);
      asked.events.push(`dealOf:${ask.deal}`);
      return deals[ask.deal];
    },
    gave: async (g) => {
      asked.events.push('gave');
      if (!same(keysOf(g), ['at', 'deal', 'steps', 'to'])) asked.faults.push(`gave got the members ${keysOf(g).join(', ')}`);
      asked.gaveCalls.push(g);
    },
    gaveOf: async (ask) => {
      if (!same(keysOf(ask), ['from', 'got'])) asked.faults.push(`gaveOf was asked with the members ${keysOf(ask).join(', ')}`);
      asked.events.push(`gaveOf:${ask.got}`);
      return gaveRecord[ask.got];
    },
    takeNote: async (t) => {
      asked.events.push(`takeNote:${t.got}`);
      if (!same(keysOf(t), ['at', 'from', 'got', 'note'])) { asked.faults.push(`takeNote got the members ${keysOf(t).join(', ')}`); return; }
      const p = payloadOf(t.note); // a got note's members, read from its `obt`
      if (p.got !== t.got || p.at !== t.at || p.from !== t.from) asked.faults.push('takeNote got another digest, time or business than the note\'s own');
      asked.notesTaken.push(t);
    },
    // a POST at the door: the steps of the call (receiveCall)
    recordOf: async (ask) => { current = ask.index; asked.events.push(`record:${ask.index}`); return recordGiven((v.records ?? {})[String(ask.index)]); },
    signGot: async (ask) => { asked.events.push(`sign:${current}`); asked.signed.push(ask); return (v.notes ?? {})[ask.got]; },
    take: async (t) => {
      asked.events.push(`take:${t.index}`);
      asked.taken.push({ index: t.index, step: t.step, digest: t.digest, kind: t.payload.kind, receivedAt: t.receivedAt, note: t.note, notChecked: t.notChecked });
    },
  };
  for (const name of change.omit ?? []) delete options[name];
  Object.assign(options, change.raw ?? {});
  return { options, asked, spent: () => Object.keys(v.nonces).some((n) => !store.has(n)) };
}
const DOOR_ONLY = ['dealOf', 'gave'];
const NOTE_DOORS = ['gaveOf', 'takeNote'];
const STEP_PARTS = ['recordOf', 'signGot', 'take'];
const without = (options, names) => Object.fromEntries(Object.entries(options).filter(([k]) => !names.includes(k)));

/** What differs between a result and the expectation. A refusal's `detail` is held to its shape only. */
function compareResult(got, expect, members, problems) {
  const p = (text) => problems.push(text);
  if (got === null || typeof got !== 'object') { p(`the result is ${show(got)}`); return; }
  if (got.code !== expect.code) p(`code ${got.code}, wanted ${expect.code}${got.detail ? ` (${got.detail})` : ''}`);
  if (expect.ok) { if (!same(got, expect)) p(`the result is ${show(got)}, wanted ${show(expect)}`); return; }
  const { detail, ...rest } = got;
  if (typeof detail !== 'string' || !DETAIL.test(detail)) p(`the detail is not one line of at most 200 visible ASCII characters: ${show(detail)}`);
  if (!same(keysOf(got), [...members].sort())) p(`the refusal has the members ${keysOf(got).join(', ')}`);
  for (const k of Object.keys(expect)) if (!same(rest[k], expect[k])) p(`${k} is ${show(rest[k])}, wanted ${show(expect[k])}`);
}
const withDetail = (result) => ({ ...result, ...(result.ok ? {} : { detail: 'a detail' }) });
/** An HTTP answer with its content as a text: the bytes are the expectation. */
const readAnswer = (a) => (a === null || typeof a !== 'object' ? a : { status: a.status, fields: a.fields, content_text: a.content === null ? null : a.content instanceof Uint8Array ? dec.decode(a.content) : `not bytes: ${show(a.content)}` });

const COLLECT_REFUSAL = ['code', 'detail', 'gotProblems', 'more', 'nonce', 'noted', 'ok', 'permits', 'receivedAt', 'rule', 'steps', 'told', 'word'];

/** One vector of the door: collectCall, what it asked of the door, and the HTTP answer. */
export async function runDoorVector(v, m) {
  const problems = [];
  const { options, asked } = doorOf(v);
  let got;
  try { got = await m.collectCall(v.call, without(options, STEP_PARTS)); } catch (e) { return [`collectCall threw: ${String(e).slice(0, 200)}`]; }
  // A door with an ask names it in every result (`needs`); `member_not_shown` names what the key does not show.
  const members = [...COLLECT_REFUSAL, ...(v.expect.result.needs !== undefined ? ['needs'] : []), ...(v.expect.result.code === 'member_not_shown' ? ['missing'] : [])];
  compareResult(got, v.expect.result, members, problems);
  problems.push(...asked.faults);
  if (!same(asked.events, v.expect.events)) problems.push(`the kernel asked ${show(asked.events)}, wanted ${show(v.expect.events)}`);
  if (!same(asked.gaveCalls, v.expect.gaveCalls)) problems.push(`the door recorded the gives ${show(asked.gaveCalls)}, wanted ${show(v.expect.gaveCalls)}`);
  if (!same(asked.notesTaken, v.expect.notesTaken)) problems.push(`the door took the notes ${show(asked.notesTaken)}, wanted ${show(v.expect.notesTaken)}`);
  for (const [label, result] of [['', got], ['from the expected result: ', withDetail(v.expect.result)]]) {
    if (result === null || typeof result !== 'object') continue;
    let answer;
    try { answer = readAnswer(m.httpCollectAnswerOf(result)); } catch (e) { problems.push(`${label}httpCollectAnswerOf threw: ${String(e).slice(0, 160)}`); continue; }
    // The order of the fields is part of the expectation: `same` sorts the members of objects, never the items of a list.
    if (!same(answer, v.expect.http)) problems.push(`${label}the HTTP answer is ${show(answer)}, wanted ${show(v.expect.http)}`);
  }
  return problems;
}

const RECEIVE_REFUSAL = ['code', 'detail', 'got', 'nonce', 'ok', 'problems', 'receivedAt', 'rule', 'word'];

/** One vector of a POST at a door (or at a receiver that is no door): receiveCall, its asks, and the HTTP answer. */
export async function runPostVector(v, r) {
  const problems = [];
  const { options, asked } = doorOf(v);
  const mine = without(options, v.door ? DOOR_ONLY : [...DOOR_ONLY, ...NOTE_DOORS]);
  let got;
  try { got = await r.receiveCall(v.call, mine); } catch (e) { return [`receiveCall threw: ${String(e).slice(0, 200)}`]; }
  const members = [...RECEIVE_REFUSAL, ...(v.door ? ['noted', 'gotProblems', 'told'] : []), ...(v.expect.result.code === 'bad_step' ? ['call'] : [])];
  compareResult(got, v.expect.result, members, problems);
  problems.push(...asked.faults);
  if (!same(asked.events, v.expect.events)) problems.push(`the kernel asked ${show(asked.events)}, wanted ${show(v.expect.events)}`);
  if (!same(asked.notesTaken, v.expect.notesTaken)) problems.push(`the door took the notes ${show(asked.notesTaken)}, wanted ${show(v.expect.notesTaken)}`);
  if (!same(asked.signed, v.expect.signed)) problems.push(`the signer was asked for ${show(asked.signed)}, wanted ${show(v.expect.signed)}`);
  if (!same(asked.taken, v.expect.taken)) problems.push(`the receiver recorded ${show(asked.taken)}, wanted ${show(v.expect.taken)}`);
  for (const [label, result] of [['', got], ['from the expected result: ', withDetail(v.expect.result)]]) {
    if (result === null || typeof result !== 'object') continue;
    let answer;
    try { answer = v.door ? r.httpAnswerOf(result, { door: true }) : r.httpAnswerOf(result); } catch (e) { problems.push(`${label}httpAnswerOf threw: ${String(e).slice(0, 160)}`); continue; }
    if (!same(answer, v.expect.http)) problems.push(`${label}the HTTP answer is ${show(answer)}, wanted ${show(v.expect.http)}`);
  }
  return problems;
}

/** The collector of one vector: the options of takeCollected, and what the kernel asked of them. */
function collectorOf(v, change = {}) {
  const records = change.records ?? v.records;
  const notes = change.notes ?? v.notes;
  // What the collector's own permit check answers for a permit of the answer, by permit digest. Left out: its software takes no permit.
  const permitResults = change.permitResults ?? v.permitResults;
  const asked = { events: [], signed: [], taken: [], faults: [] };
  let current = null;
  const options = {
    deal: v.deal, door: v.door, ...(v.signer === undefined ? {} : { signer: v.signer }), own: v.own,
    now: new Date(v.now_ms ?? v.now * 1000),
    recordOf: async (ask) => {
      current = ask.index;
      asked.events.push(`record:${ask.index}`);
      if (!same(keysOf(ask), ['digest', 'index', 'payload', 'step'])) asked.faults.push(`the record was asked with the members ${keysOf(ask).join(', ')}`);
      else if (ask.digest !== digestOf(ask.step) || !same(ask.payload, payloadOf(ask.step))) asked.faults.push(`the record was asked for step ${ask.index} with another digest or payload than the step's`);
      return recordGiven(records[String(ask.index)]);
    },
    signGot: async (ask) => { asked.events.push(`sign:${current}`); asked.signed.push(ask); return notes[ask.got]; },
    ...(permitResults === undefined ? {} : { checkPermit: async (shown) => { const name = permitNameOf(shown); asked.events.push(`permit:${name}`); return Object.hasOwn(permitResults, shown) ? permitResults[shown] : permitResults[name]; } }),
    take: async (t) => {
      asked.events.push(`take:${t.index}`);
      // `permitStatus` is there only for a step checked with a permit of the answer whose check read a list (Part 2 8.4-01).
      if (!same(keysOf(t).filter((k) => k !== 'permitStatus'), ['digest', 'index', 'note', 'notChecked', 'payload', 'receivedAt', 'step'].sort())) { asked.faults.push(`take got the members ${keysOf(t).join(', ')}`); return; }
      if (Object.hasOwn(t, 'permitStatus') && (typeof t.permitStatus !== 'string' || t.permitStatus === '')) asked.faults.push(`take got a permitStatus that is no text (step ${t.index})`);
      if (!same(t.payload, payloadOf(t.step))) asked.faults.push(`take got another payload than the step's (step ${t.index})`);
      asked.taken.push({ index: t.index, step: t.step, digest: t.digest, kind: t.payload.kind, receivedAt: t.receivedAt, note: t.note, notChecked: t.notChecked, ...(Object.hasOwn(t, 'permitStatus') ? { permitStatus: t.permitStatus } : {}) });
    },
  };
  for (const name of change.omit ?? []) delete options[name];
  Object.assign(options, change.raw ?? {});
  const answer = { status: v.answer.status, fields: v.answer.fields, content: v.answer.content_text === null ? null : enc.encode(v.answer.content_text) };
  return { options, asked, answer };
}

/** One vector of the collector: takeCollected, what it asked, and the fields of the next call. */
export async function runTakeVector(v, m) {
  const problems = [];
  const { options, asked, answer } = collectorOf(v);
  let got;
  try { got = await m.takeCollected(answer, options); } catch (e) { return [`takeCollected threw: ${String(e).slice(0, 200)}`]; }
  compareResult(got, v.expect.result, ['code', 'detail', 'got', 'more', 'ok', 'problems', 'receivedAt'], problems);
  problems.push(...asked.faults);
  if (!same(asked.events, v.expect.events)) problems.push(`the kernel asked ${show(asked.events)}, wanted ${show(v.expect.events)}`);
  if (!same(asked.signed, v.expect.signed)) problems.push(`the signer was asked for ${show(asked.signed)}, wanted ${show(v.expect.signed)}`);
  if (!same(asked.taken, v.expect.taken)) problems.push(`the collector recorded ${show(asked.taken)}, wanted ${show(v.expect.taken)}`);
  for (const [label, result] of [['', got], ['from the expected result: ', withDetail(v.expect.result)]]) {
    if (result === null || typeof result !== 'object') continue;
    let next;
    try { next = m.nextFieldsOf(result); } catch (e) { problems.push(`${label}nextFieldsOf threw: ${String(e).slice(0, 160)}`); continue; }
    if (!same(next, v.expect.next)) problems.push(`${label}the fields of the next call are ${show(next)}, wanted ${show(v.expect.next)}`);
  }
  return problems;
}

/** One own-error row: the vector it names, with one own part changed, makes a TypeError, and nothing was recorded. */
export async function runCollectThrow(t, file, m, r) {
  const list = { collect: file.door, receive: file.post, take: file.take }[t.kernel];
  const v = (list ?? []).find((x) => x.name === t.vector);
  if (v === undefined) return [`no ${t.kernel} vector is named ${t.vector}`];
  let asked; let run; let spent = null;
  if (t.kernel === 'take') { const c = collectorOf(v, t); asked = c.asked; run = () => m.takeCollected(c.answer, c.options); } else {
    const d = doorOf(v, t); asked = d.asked; spent = d.spent;
    const call = t.method === undefined ? v.call : { ...v.call, method: t.method };
    run = t.kernel === 'collect' ? () => m.collectCall(call, without(d.options, STEP_PARTS)) : () => r.receiveCall(call, without(d.options, DOOR_ONLY));
  }
  let got;
  try { got = await run(); } catch (e) {
    const problems = [];
    if (!(e instanceof TypeError)) problems.push(`it threw ${String(e).slice(0, 160)}, wanted a TypeError`);
    const recorded = (asked.taken ?? []).length + (asked.notesTaken ?? []).length + (asked.gaveCalls ?? []).length;
    if (recorded !== 0) problems.push(`${recorded} thing(s) were recorded before it threw`);
    if (!same(asked.events, t.events)) problems.push(`the kernel had asked ${show(asked.events)} when it threw, wanted ${show(t.events)}`);
    if (spent !== null && spent() !== t.spent) problems.push(`the caller's nonce was ${spent() ? '' : 'not '}spent when it threw`);
    return problems;
  }
  return [`no TypeError: the result is ${show(got)}`];
}

/** The constants of the two modules against the fixture's. */
export function runCollectTables(file, m, r) {
  const problems = [];
  for (const [name, value] of Object.entries(file.constants)) {
    const mine = name in m ? m[name] : r[name];
    if (mine !== value) problems.push(`${name} is ${show(mine)}, wanted ${show(value)}`);
  }
  if (Object.keys(file.constants).length < 5) problems.push('the fixture names fewer than 5 constants');
  // nextFieldsOf takes the result of takeCollected: any other value is the caller's own error.
  for (const x of [null, undefined, 'ok', [], {}, { got: [] }, { got: 'a', problems: [] }, { got: { length: 0 }, problems: { length: 0 } }]) {
    try { problems.push(`nextFieldsOf(${show(x)}) gave ${show(m.nextFieldsOf(x))}`); } catch (e) { if (!(e instanceof TypeError)) problems.push(`nextFieldsOf(${show(x)}) threw ${String(e).slice(0, 120)}, wanted a TypeError`); }
  }
  return problems;
}

/** Every row of the fixture: [name, problems]. One place counts, for the test and for the node tool. */
export async function runCollectFile(file, m, r) {
  const rows = [['the constants', runCollectTables(file, m, r)]];
  for (const v of file.door) rows.push([`door: ${v.name}`, await runDoorVector(v, m)]);
  for (const v of file.post) rows.push([`post: ${v.name}`, await runPostVector(v, r)]);
  for (const v of file.take) rows.push([`take: ${v.name}`, await runTakeVector(v, m)]);
  for (const t of file.throws) rows.push([`own error: ${t.name}`, await runCollectThrow(t, file, m, r)]);
  return rows;
}
