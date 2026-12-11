// DRAFT. The runners of the vectors of the deal drafts: fixtures/deal-vectors.json (deal.mjs), got-vectors.json
// (got.mjs), invoice-vectors.json (invoice.mjs), pay-to-vectors.json (payTo.mjs), deal-file-vectors.json (replay.mjs),
// door-vectors.json (door.mjs).
// Each runner gives the list of what differs from the vector's `expect`: an empty list = the vector passes.
// The modules under test are an argument, so the same runner reads the package's own module (the tests beside this
// file) and a copy of it with one line changed (a red proof).
import { createHash } from 'node:crypto';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The name of a key or a permit that a deal file carries, by the runner's own arithmetic (Part 1 6.4-01, Part 2 6.4-01). */
const nameOfHeld = (prefix, text) => `${prefix}${createHash('sha256').update(String(text).split('~')[0].split('.').slice(0, 2).join('.'), 'ascii').digest('base64url')}`;
/**
 * The reader of one deal file vector or own-error row: the options of replayDeal, and what the reader was asked.
 * It holds the keys of `file.signers` and the permits of `file.permits`, with `v.holds` over them; `v.holdsNone`: it
 * holds none. `v.checks`: what its own key check (`keys`) and permit check (`permits`) answer for a key or a permit
 * of the deal file, by its digest, or by the exact text when `checks` has it (two texts may have one digest); a check
 * with no such member is not given. `v.later`: its `signerOf` answers later (a promise). `v.reader` is what else it
 * brings, as it is.
 */
function readerOf(v, file) {
  const asked = [];
  const keys = { ...file.signers, ...(v.holds ?? {}) };
  // signerOf(p, at, kept): `kept` is {} or { statusListToken } (Annex J `permitStatus`). With a kept list a reader that
  // holds the permit answers `heldWithKept` (what its own reading of that list gives), when the vector has it.
  const heldPlain = v.holdsNone ? () => undefined : (p) => (p.permit === undefined ? keys[p.from] : file.permits?.[p.permit]);
  const held = (p, at, kept) => {
    if (kept === null || typeof kept !== 'object' || Array.isArray(kept) || !Object.keys(kept).every((k) => k === 'statusListToken')) asked.push(['fault', 'the third argument of signerOf is not {} or { statusListToken }']);
    else if (Object.hasOwn(kept, 'statusListToken')) {
      asked.push(['held', p.permit ?? p.from, at, kept.statusListToken]);
      if (v.heldWithKept !== undefined && typeof p.permit === 'string' && Object.hasOwn(v.heldWithKept, p.permit)) return v.heldWithKept[p.permit] ?? undefined;
    }
    return heldPlain(p);
  };
  const signerOf = v.later ? async (p, at, kept) => held(p, at, kept) : held;
  const checks = {
    ...(v.checks?.keys === undefined ? {} : { checkKey: async (text, at) => { const name = nameOfHeld('obt-key:sha256:', text); asked.push(['key', name, at]); return Object.hasOwn(v.checks.keys, text) ? v.checks.keys[text] : v.checks.keys[name]; } }),
    // `kept`: { statusListToken } when the entry of the step holds `permitStatus`, else {} (Annex J, Part 2 8.4-01).
    // With a kept list the stand-in answers `checks.permitsWithKept`, when the vector has one for that permit.
    ...(v.checks?.permits === undefined ? {} : { checkPermit: async (text, key, at, kept) => {
      const name = nameOfHeld('obt-permit:sha256:', text);
      if (kept === null || typeof kept !== 'object' || Array.isArray(kept) || !Object.keys(kept).every((k) => k === 'statusListToken')) asked.push(['fault', 'the fourth argument of checkPermit is not {} or { statusListToken }']);
      const withList = kept !== null && typeof kept === 'object' && Object.hasOwn(kept, 'statusListToken');
      asked.push(['permit', name, at, key?.keyDigest ?? null, ...(withList ? [kept.statusListToken] : [])]);
      const table = withList && v.checks.permitsWithKept !== undefined && Object.hasOwn(v.checks.permitsWithKept, name) ? v.checks.permitsWithKept : v.checks.permits;
      return Object.hasOwn(table, text) ? table[text] : table[name];
    } }),
  };
  return { options: { signerOf, ...checks, ...(v.reader ?? {}) }, asked };
}
/**
 * The members of a document's payload, read by the runner's own hand: where the payload holds an object `obt` (the
 * naming rule, Part 0: a step, a note), the names of its top level and the members of `obt` as one object; else the
 * payload as it is.
 */
const flat = (p) => (p !== null && typeof p === 'object' && p.obt !== null && typeof p.obt === 'object' && !Array.isArray(p.obt) ? (({ obt, ...top }) => ({ ...top, ...obt }))(p) : p);
const payloadOf = (compact) => {
  try { return flat(JSON.parse(Buffer.from(compact.split('.')[1], 'base64url').toString('utf8'))); } catch { return null; }
};
const sorted = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));

/** A table of codes of a module (GOT_CODES, DOOR_CODES) against the fixture's own: the same codes, each with its row; frozen. */
export function runCodeTable(table, want, name) {
  if (table === null || typeof table !== 'object' || Array.isArray(table)) return [`${name} is no table of codes with their rows`];
  const problems = [];
  if (sorted(table) !== sorted(want)) problems.push(`${name} is ${sorted(table).slice(0, 200)}, wanted ${sorted(want).slice(0, 200)}`);
  if (!Object.isFrozen(table)) problems.push(`${name} is not frozen`);
  return problems;
}
/** The caller's own error: the call gives a TypeError, never an answer. */
async function ownError(call) {
  let r;
  try { r = await call(); } catch (err) { return err instanceof TypeError ? [] : [`it threw ${String(err).slice(0, 160)}, wanted a TypeError`]; }
  return [`no TypeError: the answer is ${JSON.stringify(r).slice(0, 160)}`];
}

/**
 * One whole deal as ONE business's record (deal-vectors.json).
 * A step the business GOT goes recordFor -> checkStep -> applyStep (only when the check passed, or the step is only
 * late); a step it SENT goes applyStep. A vector with mode 'replay' is read with no check: every entry goes to
 * applyStep, and dealState must read the same.
 * In an entry, answeredSignerValid: false = cancelled, null = the business does not say, left out = valid: the record
 * says `true`. The same fact goes to the check (recordFor) and to the record (applyStep, dealState): a record that
 * does not say it cannot decide the agreement.
 */
export async function runDealVector(v, file, m) {
  const { checkStep, stepDigestOf, newDeal, applyStep, dealState, recordFor, maySend, summaryOf, LATE_CODES } = m;
  const signerOf = (p) => (p.permit
    ? { permitDigest: file.permit.digest, publicKey: file.permit.publicKey, subId: file.permit.subId, acts: file.permit.acts, admExp: file.permit.admExp }
    : { keyDigest: p.from, publicKey: file.keys[p.from], exp: file.key_exp });
  const validOf = (e) => (e.answeredSignerValid === null ? undefined : e.answeredSignerValid ?? true);
  const problems = [];
  const names = new Map();
  let state = newDeal({ own: v.own });
  for (const e of v.entries) {
    const p = payloadOf(e.step);
    if (p) { const d = await stepDigestOf(e.step); names.set(d, names.get(d) ?? e.name); }
    const got = v.mode !== 'replay' && p !== null && !v.own.includes(p.from);
    let late = false;
    if (got) {
      // `followsHeld` in an entry: the business's own fact that it holds the agreement that the step's `follows` names (8.9-04).
      const r = await recordFor(state, e.step, e.at, { standingInForce: e.standingInForce, railRefHeld: false, answeredSignerValid: validOf(e), followsHeld: e.followsHeld });
      let code = 'again';
      if (!r.again) {
        const c = await checkStep(e.step, { receivedAt: e.at, signer: signerOf(p), own: v.own, answered: r.answered, record: r.record });
        code = c.ok && c.notChecked.some((row) => row !== '9-08') ? `ok but not checked ${c.notChecked}` : c.code;
        // `follows` in an entry: what the answer of the check names as `followsHeld`.
        if (e.follows !== undefined && c.followsHeld !== e.follows) problems.push(`${e.name}: the check named followsHeld ${c.followsHeld}, wanted ${e.follows}`);
      }
      if (code !== (e.check ?? 'ok')) problems.push(`${e.name}: the check gave ${code}, wanted ${e.check ?? 'ok'}`);
      // `record` in an entry: facts that recordFor must give for this step, whatever code the check names first.
      for (const [fact, want] of Object.entries(e.record ?? {})) if (!same(r.record?.[fact], want)) problems.push(`${e.name}: the record says ${fact} ${JSON.stringify(r.record?.[fact])}, wanted ${JSON.stringify(want)}`);
      // A step that did not pass is not recorded, but for one that is only late (7-04, 8.2-02): it makes nothing.
      late = LATE_CODES.includes(code);
      if (code !== 'ok' && code !== 'again' && !late) continue;
    }
    // With no check (mode 'replay'), the entry itself says that the step came late, as an entry of dealState does.
    const a = await applyStep(state, e.step, e.at, { reached: e.reached, notedAt: e.notedAt, ...(e.refusal === undefined ? {} : { refusal: e.refusal }), refusalNotedAt: e.refusalNotedAt, standingInForce: e.standingInForce, refused: late || (v.mode === 'replay' && e.refused === true), answeredSignerValid: validOf(e) });
    const applied = a.ok ? (a.again ? 'again' : 'ok') : a.code;
    const want = e.applied ?? (got && e.check === 'again' ? 'again' : 'ok');
    if (applied !== want) problems.push(`${e.name}: applyStep gave ${applied}, wanted ${want}`);
    if (a.ok) state = a.state;
  }
  if (v.mode === 'replay') {
    const firstBad = v.entries.findIndex((e) => e.applied !== undefined);
    const whole = await dealState(v.entries.map((e) => ({ ...e, answeredSignerValid: validOf(e) })), { own: v.own });
    if (firstBad < 0 ? !(whole.ok && same(summaryOf(whole.state), summaryOf(state))) : !(whole.ok === false && whole.code === v.entries[firstBad].applied && whole.entry === firstBad)) problems.push('dealState does not read the record as applyStep does');
  }
  const s = summaryOf(state);
  const n = (d) => names.get(d) ?? d;
  const got = {
    side: s.side,
    agreement: s.agreement === null ? null : { state: s.agreement.state, step: n(s.agreement.step), terms: n(s.agreement.terms), ...(s.agreement.needs ? { needs: s.agreement.needs.map(n) } : {}), ...(s.agreement.rivals ? { rivals: s.agreement.rivals.map(n) } : {}), ...(s.agreement.shownBy ? { shownBy: n(s.agreement.shownBy) } : {}), ...(s.agreement.sentLate ? { sentLate: true } : {}) },
    ended: s.ended === null ? null : n(s.ended.step),
    open: s.open.map((o) => n(o.step)).sort(),
    delivers: s.delivers.length,
    confirms: Object.keys(s.confirms).length,
    session: s.session === null ? null : { total: s.session.total },
  };
  const { maySend: may, stepTimes, ...want } = v.expect;
  for (const k of Object.keys(want)) if (!same(got[k], want[k])) problems.push(`${k}: got ${JSON.stringify(got[k])}, wanted ${JSON.stringify(want[k])}`);
  // `stepTimes`: for each step of the record, [name, reached or null, notedAt or null, refused].
  if (stepTimes !== undefined) {
    const times = s.steps.map((x) => [n(x.step), x.reached ?? null, x.notedAt ?? null, x.refused === true]);
    if (!same(times, stepTimes)) problems.push(`the times of the steps: got ${JSON.stringify(times)}, wanted ${JSON.stringify(stepTimes)}`);
  }
  if (may) {
    const list = maySend(state, may.now).map((x) => `${x.kind} ${n(x.answers)}`).sort();
    if (!same(list, may.steps)) problems.push(`maySend: got ${JSON.stringify(list)}, wanted ${JSON.stringify(may.steps)}`);
  }
  return problems;
}

/** One got note with the inputs of its check (got-vectors.json). */
export const runGotVector = (v, m) => runNoteVector(v, m.checkGot, m.GOT_CODES);
/**
 * One refusal note vector (refused-vectors.json; Part 11 clause 7.2): the code and its row as for a got note; a note
 * that passes also names the code it carries (`stepCode`), that code's word (`word`), and the step digest it is for.
 */
export async function runRefusedVector(v, m) {
  const problems = await runNoteVector(v, m.checkRefused, m.REFUSED_CODES);
  const r = await m.checkRefused(v.note, v.options);
  if (r.ok && (r.stepCode !== v.expect.stepCode || r.word !== v.expect.word)) problems.push(`the note carries ${r.stepCode} (${r.word}), wanted ${v.expect.stepCode} (${v.expect.word})`);
  if (r.ok && (typeof r.refused !== 'string' || Object.hasOwn(r, 'got'))) problems.push('a refusal note that passes names `refused`, the step digest, and no `got`');
  return problems;
}
/**
 * The words of the codes a refusal note may carry: `again` for the listed ones, `final` for every other code of a
 * refusal of clause 9 (`stepCodes`) and for `not_taken`; a value that is no such code is the caller's own error.
 */
export function runRefusalWords(again, m, stepCodes) {
  const problems = [];
  for (const code of [...Object.keys(stepCodes).filter((c) => c !== 'ok'), 'not_taken']) {
    const want = again.includes(code) ? 'again' : 'final';
    let got; try { got = m.refusalWordOf(code); } catch (e) { got = `a throw (${String(e).slice(0, 60)})`; }
    if (got !== want) problems.push(`the word of ${code} is ${got}, wanted ${want}`);
    if (m.isRefusalCode(code) !== true) problems.push(`${code} is said to be no code of a refusal note`);
  }
  for (const not of ['ok', 'bad_code', 'at_outside_call', '', 'constructor', undefined, null, 7, ['no_key']]) {
    if (m.isRefusalCode(not) !== false) problems.push(`${JSON.stringify(not)} is said to be a code of a refusal note`);
    try { m.refusalWordOf(not); problems.push(`refusalWordOf gave a word for ${JSON.stringify(not)}`); } catch (e) { if (!(e instanceof TypeError)) problems.push(`refusalWordOf threw ${String(e).slice(0, 80)}, wanted a TypeError`); }
  }
  return problems;
}
async function runNoteVector(v, check, table) {
  const r = await check(v.note, v.options);
  const problems = [];
  if (r.code !== v.expect.code) problems.push(`the check gave ${r.code}, wanted ${v.expect.code}`);
  if (r.ok !== (r.code === 'ok')) problems.push('ok is not "the code is ok"');
  if (!Object.hasOwn(table, r.code)) problems.push(`the code ${r.code} is not in the list`);
  if (!r.ok && r.rule !== v.expect.rule) problems.push(`the row is ${r.rule}, wanted ${v.expect.rule}`);
  if (r.ok && Object.hasOwn(r, 'rule')) problems.push('a note that passes names a row');
  // The detail of a refusal is the check's own words: short, and with no text that the note chose
  if (!r.ok && (typeof r.detail !== 'string' || r.detail.length > 200 || !/^[\x20-\x7E]+$/.test(r.detail))) problems.push('the detail of the refusal is long, or holds a character that is not visible ASCII');
  if (r.ok && !same(r.notChecked, v.expect.notChecked ?? [])) problems.push(`not checked: got ${JSON.stringify(r.notChecked)}, wanted ${JSON.stringify(v.expect.notChecked ?? [])}`);
  if (r.ok && r.complete !== ((v.expect.notChecked ?? []).length === 0)) problems.push(`complete is ${r.complete}`);
  return problems;
}

/** The checker's own error on a got note (got-vectors.json, `throws`): { name, note, options }. */
export function runGotThrow(t, m) { return ownError(() => m.checkGot(t.note, t.options)); }
/** The checker's own error on a refusal note (refused-vectors.json, `throws`): { name, note, options }. */
export function runRefusedThrow(t, m) { return ownError(() => m.checkRefused(t.note, t.options)); }

/** One invoice held against an agreement (invoice-vectors.json). */
export function runInvoiceVector(v, m) {
  const r = m.matchInvoice(v.options);
  const problems = [];
  if (r.code !== v.expect.code) problems.push(`the check gave ${r.code}, wanted ${v.expect.code}`);
  if (r.ok !== (r.code === 'ok')) problems.push('ok is not "the code is ok"');
  if (!m.INVOICE_CODES.includes(r.code)) problems.push(`the code ${r.code} is not in the list`);
  if (r.ok && !(r.document.net === v.options.receipt.document.net && r.document.type === v.options.receipt.document.type)) problems.push('the answer does not give the document of the receipt');
  if (r.ok && !same(r.approve, v.expect.approve)) problems.push(`approve is ${JSON.stringify(r.approve)}, wanted ${JSON.stringify(v.expect.approve)}`);
  return problems;
}

/** The buyer's record of one deal, and where a token payment may go (pay-to-vectors.json). */
export async function runPayToVector(v, m) {
  const record = await m.dealState(v.entries, { own: v.own });
  if (!record.ok) return [`the record is not read: ${record.code} ${record.detail ?? ''}`];
  const r = m.tokenPayTo(record.state);
  const got = r.ok ? { code: r.code, agreement: r.agreement, entries: r.entries, notByHolder: r.notByHolder } : { code: r.code };
  const problems = [];
  if (!same(got, v.expect)) problems.push(`got ${JSON.stringify(got)}, wanted ${JSON.stringify(v.expect)}`);
  if (r.ok !== (r.code === 'ok')) problems.push('ok is not "the code is ok"');
  if (!m.PAY_TO_CODES.includes(r.code)) problems.push(`the code ${r.code} is not in the list`);
  return problems;
}

/**
 * One payment note (payment-vectors.json; Part 11 clause 7.3): { name, note, options, expect: { code, payload?,
 * notChecked? } }. A note comes from outside: whatever it holds, the check gives an answer and does not throw.
 */
export async function runPaymentVector(v, m) {
  let r;
  try { r = await m.checkPayment(v.note, v.options); } catch (err) { return [`the check threw: ${String(err).slice(0, 160)}`]; }
  const problems = [];
  if (r.code !== v.expect.code) problems.push(`the check gave ${r.code}, wanted ${v.expect.code}`);
  if (r.ok !== (r.code === 'ok')) problems.push('ok is not "the code is ok"');
  if (!Object.hasOwn(m.PAYMENT_CODES, r.code)) problems.push(`the code ${r.code} is not in the list`);
  if (!r.ok && r.rule !== m.PAYMENT_CODES[r.code]) problems.push(`the row is ${r.rule}, and the list says ${m.PAYMENT_CODES[r.code]}`);
  // The detail of a refusal is the check's own words: short, and with no text that the note chose.
  if (!r.ok && (typeof r.detail !== 'string' || r.detail.length > 200)) problems.push('the detail of a refusal is a short text');
  if (r.ok) {
    if (!same(r.payload, v.expect.payload)) problems.push(`the answer names the payload ${JSON.stringify(r.payload).slice(0, 200)}`);
    if (!same(r.notChecked, v.expect.notChecked)) problems.push(`not checked: ${JSON.stringify(r.notChecked)}, wanted ${JSON.stringify(v.expect.notChecked)}`);
    if (r.complete !== (r.notChecked.length === 0)) problems.push('complete is not "no row was left unchecked"');
  }
  return problems;
}
/** The checker's own error on a payment note (payment-vectors.json, `throws`): { name, note, options }. */
export function runPaymentThrow(t, m) { return ownError(() => m.checkPayment(t.note, t.options)); }

/** One row of `bank` (pay-to-vectors.json): may a bank transfer of the deal go to `account` (Part 11 8.3-10)? */
export async function runBankPayToVector(v, m) {
  const record = await m.dealState(v.entries, { own: v.own });
  if (!record.ok) return [`the record is not read: ${record.code} ${record.detail ?? ''}`];
  let r;
  try { r = await m.bankPayTo(record.state, v.account); } catch (err) { return [`it threw: ${String(err).slice(0, 160)}`]; }
  const got = r.ok ? { code: r.code, agreement: r.agreement, account: r.account, entry: r.entry } : { code: r.code };
  const problems = [];
  if (!same(got, v.expect)) problems.push(`got ${JSON.stringify(got)}, wanted ${JSON.stringify(v.expect)}`);
  if (r.ok !== (r.code === 'ok')) problems.push('ok is not "the code is ok"');
  if (!m.BANK_PAY_TO_CODES.includes(r.code)) problems.push(`the code ${r.code} is not in the list`);
  return problems;
}
/** One row of `account_digests`: accountDigestOf for a salt and an account, a digest or null; `throws`: the caller's own error. */
export async function runAccountDigest(row, m) {
  if (row.throws) return ownError(() => m.accountDigestOf(row.salt, row.account));
  let got;
  try { got = await m.accountDigestOf(row.salt, row.account); } catch (err) { return [`it threw: ${String(err).slice(0, 160)}`]; }
  return got === row.digest ? [] : [`the digest is ${got}, wanted ${row.digest}`];
}

/**
 * One deal file read by a third party (deal-file-vectors.json). The reader holds the keys of `file.signers`, each
 * with its `exp`, the permits of `file.permits`, each with its `admExp`, and no other. `v.reader`: what else the
 * reader brings (`sameBusiness`). `v.fill`: the file's last entry again and again, until the file has that many entries.
 * A file comes from outside: whatever it holds, the reader gives an answer and does not throw.
 * expect: { bad: true } for a file that is not in its form; else { ok, problems: [[entry, code]], codes, times, rests,
 * agreement, steps?, late?, notChecked?: [[entry, row, present]], restsRows?: [[row, present]] }. `rests` is compared
 * without its `notChecked`: that list is the `notChecked` of the entry of the agreement's step (held for every vector),
 * and `restsRows` names a row that is, or is not, in it.
 */
export async function runReplayVector(v, file, m) {
  const { options, asked } = readerOf(v, file);
  let r;
  // `fill`: the file's last entry again and again, until the file has that many entries
  const read = v.fill === undefined ? v.file : { ...v.file, entries: [...v.file.entries, ...Array.from({ length: v.fill - v.file.entries.length }, () => ({ ...v.file.entries.at(-1) }))] };
  try { r = await m.replayDeal(read, options); } catch (err) { return [`the reader threw: ${String(err).slice(0, 160)}`]; }
  const problems = [];
  const want = v.expect;
  if (want.asked !== undefined && !same(asked, want.asked)) problems.push(`the reader was asked for the checks ${JSON.stringify(asked).slice(0, 300)}, wanted ${JSON.stringify(want.asked).slice(0, 300)}`);
  if (want.bad && asked.length > 0) problems.push('the reader asked for a check of a file that it refuses whole');
  if (!r.problems.every((p) => m.REPLAY_PROBLEMS.includes(p.code))) problems.push('a problem code is not in the list');
  if (r.ok !== (r.problems.length === 0)) problems.push('ok is not "no problem"');
  if (want.bad) {
    if (!(r.ok === false && r.problems.length === 1 && r.problems[0].code === 'bad_file' && r.problems[0].entry === null && r.entries.length === 0 && r.summary === null)) problems.push(`wanted bad_file, got ${JSON.stringify(r.problems)}`);
    return problems;
  }
  if (r.summary === null) { problems.push(`the reader refused the file whole: ${JSON.stringify(r.problems).slice(0, 200)}`); return problems; }
  // A problem of a cancel note of the file (Part 2 clause 9.1) names no entry and the note's place in `cancels`.
  // `cancelPlaces`: those places, when the vector says them.
  const places = r.problems.filter((p) => p.entry === null).map((p) => p.cancel);
  if (!places.every((j) => Number.isInteger(j) && j >= 0 && j < (read.cancels?.length ?? 0))) problems.push(`a problem with no entry names no place in cancels: ${JSON.stringify(places)}`);
  if (want.cancelPlaces !== undefined && !same(places, want.cancelPlaces)) problems.push(`the places of the cancel notes with a problem: got ${JSON.stringify(places)}, wanted ${JSON.stringify(want.cancelPlaces)}`);
  const { notChecked: restsRows, ...rests } = r.rests ?? {};
  const got = { ok: r.ok, problems: r.problems.map((p) => [p.entry, p.code]), codes: r.entries.map((x) => x.code), times: r.entries.map((x) => x.time), rests: r.rests === null ? null : rests, agreement: r.summary.agreement === null ? null : r.summary.agreement.state };
  for (const k of Object.keys(got)) if (!same(got[k], want[k])) problems.push(`${k}: got ${JSON.stringify(got[k])}, wanted ${JSON.stringify(want[k])}`);
  if (want.steps !== undefined && r.summary.steps.length !== want.steps) problems.push(`steps in the record: got ${r.summary.steps.length}, wanted ${want.steps}`);
  const late = r.summary.steps.filter((x) => x.refused === true).length;
  if (late !== (want.late ?? 0)) problems.push(`steps the record holds as late: got ${late}, wanted ${want.late ?? 0}`);
  if (r.rests !== null) {
    const made = r.entries.find((x) => x.step === r.summary.agreement.step && x.code === 'ok');
    if (!Array.isArray(restsRows) || !same(restsRows, made ? made.notChecked : [])) problems.push(`rests.notChecked is ${JSON.stringify(restsRows)}, and the entry of the agreement's step has ${JSON.stringify(made ? made.notChecked : [])}`);
    for (const [row, present] of want.restsRows ?? []) if ((restsRows ?? []).includes(row) !== present) problems.push(`rests.notChecked ${JSON.stringify(restsRows)}, wanted ${row} ${present ? 'in it' : 'not in it'}`);
  } else if (want.restsRows !== undefined) problems.push('the vector names rows of rests, and the reader gives no rests');
  // `keptLists` of each entry: what the vector says (`kept`), else none.
  const wantKept = want.kept ?? r.entries.map(() => []);
  if (!same(r.entries.map((x) => x.keptLists ?? null), wantKept)) problems.push(`keptLists: got ${JSON.stringify(r.entries.map((x) => x.keptLists ?? null))}, wanted ${JSON.stringify(wantKept)}`);
  for (const [i, row, present] of want.notChecked ?? []) if (r.entries[i].notChecked.includes(row) !== present) problems.push(`entry ${i}: notChecked ${JSON.stringify(r.entries[i].notChecked)}, wanted ${row} ${present ? 'in it' : 'not in it'}`);
  return problems;
}

/**
 * One door file with the inputs of its check (door-vectors.json). `file`: the compact form, or { head, pad }: the text
 * `head` with `pad` times the letter A after it. Any other value (a number, a list) goes to the check as it is. A file comes from outside: the check gives an answer and does not throw.
 * expect: { code, rule (a refusal), notChecked (a file that passes), peek: the code of peekDoor for the same text }.
 */
export async function runDoorVector(v, m) {
  const file = v.file !== null && typeof v.file === 'object' && !Array.isArray(v.file) ? `${v.file.head}${'A'.repeat(v.file.pad)}` : v.file;
  const problems = [];
  let r; let peek;
  try { r = await m.checkDoor(file, v.options); peek = m.peekDoor(file); } catch (err) { return [`the check threw: ${String(err).slice(0, 160)}`]; }
  if (r.code !== v.expect.code) problems.push(`the check gave ${r.code}, wanted ${v.expect.code}`);
  if (r.ok !== (r.code === 'ok')) problems.push('ok is not "the code is ok"');
  if (!Object.hasOwn(m.DOOR_CODES, r.code)) problems.push(`the code ${r.code} is not in the list`);
  if (!r.ok && r.rule !== m.DOOR_CODES[r.code]) problems.push(`the row ${r.rule} is not the one the list names for ${r.code}`);
  if (!r.ok && r.rule !== v.expect.rule) problems.push(`the row is ${r.rule}, wanted ${v.expect.rule}`);
  // The detail of a refusal is the check's own words: short, and with no text that the file chose
  if (!r.ok && (typeof r.detail !== 'string' || r.detail.length > 200 || !/^[\x20-\x7E]+$/.test(r.detail))) problems.push('the detail of the refusal is long, or holds a character that is not visible ASCII');
  const p = typeof file === 'string' ? payloadOf(file) : null;
  if (r.ok && p === null) problems.push('the check passed a value that is no text');
  else if (r.ok) {
    if (!same(r.notChecked, v.expect.notChecked ?? [])) problems.push(`not checked: got ${JSON.stringify(r.notChecked)}, wanted ${JSON.stringify(v.expect.notChecked ?? [])}`);
    if (r.complete !== ((v.expect.notChecked ?? []).length === 0)) problems.push(`complete is ${r.complete}`);
    // What the answer gives is what the file holds, and nothing else
    // `takes`: the values that this version knows, and `types` (null when the file names none). A vector whose file
    // names a value of a later version says by hand what the answer holds (`expect.takes`, `expect.takesNothing`).
    const takesOf = v.expect.takes ?? { versions: p.takes.versions, kinds: p.takes.kinds, bindings: p.takes.bindings, types: p.takes.types ?? null };
    // `needs` (version 1, draft): the file's own list, or null. A vector that says `takes` by hand says the rest of it.
    const takes = Object.hasOwn(takesOf, 'needs') ? takesOf : { ...takesOf, needs: p.takes.needs ?? null };
    const held = { from: p.from, door: p.door ?? null, key: p.key, takes, takesNothing: v.expect.takesNothing ?? false, takesCancel: v.expect.takesCancel ?? false, standing: p.standing ?? [], iat: p.iat, exp: p.exp };
    const given = { from: r.from, door: r.door, key: r.key, takes: r.takes, takesNothing: r.takesNothing, takesCancel: r.takesCancel, standing: r.standing, iat: r.iat, exp: r.exp };
    if (!same(given, held)) problems.push(`the answer does not give the content of the file: takes ${JSON.stringify(r.takes)}, takesNothing ${r.takesNothing}`);
  }
  if (peek.code !== v.expect.peek) problems.push(`peekDoor gave ${peek.code}, wanted ${v.expect.peek}`);
  if (peek.ok !== (peek.code === 'ok')) problems.push('peekDoor: ok is not "the code is ok"');
  if (peek.ok && (p === null || !same([peek.from, peek.key], [p.from, p.key]))) problems.push('peekDoor does not give the from and the key of the file');
  return problems;
}

/** The reader's own error on a deal file (deal-file-vectors.json, `throws`): { name, file, reader }. */
export function runReplayThrow(t, file, m) {
  return ownError(() => m.replayDeal(t.file, readerOf(t, file).options));
}

/** The reader's own error on a door file (door-vectors.json, `throws`): { name, file, options }. */
export function runDoorThrow(t, m) { return ownError(() => m.checkDoor(t.file, t.options)); }
/**
 * One row of `outcomes` (door-vectors.json; Part 11 6.1-09): what a business holds after it asked for a door file.
 * { name, fetched, options, expect: { read, versions, why } }; `expect.throws`: the caller's own error.
 */
export async function runDoorOutcome(row, m) {
  if (row.expect.throws) return ownError(() => m.doorOutcomeOf(row.fetched, row.options));
  let r;
  try { r = await m.doorOutcomeOf(row.fetched, row.options); } catch (err) { return [`it threw: ${String(err).slice(0, 160)}`]; }
  const problems = [];
  if (r.read !== row.expect.read) problems.push(`read is ${r.read}, wanted ${row.expect.read}`);
  if (!same(r.versions, row.expect.versions)) problems.push(`the versions of a first step are ${JSON.stringify(r.versions)}, wanted ${JSON.stringify(row.expect.versions)}`);
  if (r.why !== (row.expect.why ?? null)) problems.push(`why is ${r.why}, wanted ${row.expect.why ?? null}`);
  if ((r.read === 'door') !== (r.door !== null && r.door.ok === true)) problems.push('`door` is the passed check exactly when the file was read');
  // `expect.checked`: the file was checked and refused. The outcome carries that check, with the code that `why` names.
  if ((row.expect.checked === true) !== (r.read === 'not_read' && r.door !== null)) problems.push(`\`door\` is ${r.door === null ? 'null' : 'a check'}, and the row ${row.expect.checked === true ? 'wants the refused check' : 'wants none'}`);
  if (row.expect.checked === true && r.door !== null && (r.door.ok !== false || r.door.code !== r.why)) problems.push('`door` is not the refused check that `why` names');
  return problems;
}

/** Which standing steps price a call (door-vectors.json, `standing_for`): { name, standing, call, expect: the step digests, in order }. */
export function runStandingFor(row, m) {
  let r;
  try { r = m.standingFor(row.standing, row.call); } catch (err) { return [`standingFor threw: ${String(err).slice(0, 160)}`]; }
  if (!Array.isArray(r)) return [`standingFor gave ${JSON.stringify(r)}`];
  const problems = [];
  if (!same(r.map((e) => e.step), row.expect)) problems.push(`the steps are ${JSON.stringify(r.map((e) => e.step))}, wanted ${JSON.stringify(row.expect)}`);
  // Each entry is given as the list holds it, and as a copy: the caller cannot change the list through it
  for (const e of r) {
    const held = row.standing.find((x) => x.step === e.step);
    if (held === undefined || !same(e, { uri: held.uri, step: held.step, for: held.for })) problems.push('an entry is not given as the list holds it');
    if (held !== undefined && (e === held || e.for === held.for)) problems.push('an entry is given as the list\'s own object');
  }
  return problems;
}
/** The caller's own error of standingFor (door-vectors.json, `standing_for_throws`): { name, standing, call }. */
export function runStandingForThrow(row, m) { return ownError(async () => m.standingFor(row.standing, row.call)); }

/**
 * The word of Part 4 6-06 for the code of each refusal of a step (step.mjs: STEP_AGAIN, againOrFinal), held against
 * the step vectors (step-vectors.json). The list is written here BY HAND, from the ruled table of the door text.
 * The vectors show it: for each code of the list there is a refused vector and a passing vector with the same bytes,
 * where the passing one knows more, or has a later clock, and nothing else differs. One case more passes so, and its
 * code stays `final`: a VERSION 0 step that opens a sealed step and came before the close (11-04). Version 0 answers
 * do not move; version 1 names that case `opened_early`, which is in the list.
 */
export function runAgainCheck(vectors, m) {
  const AGAIN = ['no_key', 'no_permit', 'answered_missing', 'no_record', 'period_not_ended', 'iat_in_future', 'opened_early'];
  const problems = [];
  if (!same([...m.STEP_AGAIN], AGAIN)) problems.push(`STEP_AGAIN is ${JSON.stringify(m.STEP_AGAIN)}`);
  if (!Object.isFrozen(m.STEP_AGAIN)) problems.push('STEP_AGAIN can be changed');
  const wordOf = (code) => { try { return m.againOrFinal(code); } catch (err) { return err instanceof TypeError ? 'TypeError' : `threw ${String(err).slice(0, 80)}`; } };
  for (const code of Object.keys(m.STEP_CODES)) {
    const want = code === 'ok' ? 'TypeError' : AGAIN.includes(code) ? 'again' : 'final';
    if (wordOf(code) !== want) problems.push(`againOrFinal(${code}) gave ${wordOf(code)}, wanted ${want}`);
  }
  for (const notACode of ['toString', 'constructor', '', 'OK', 'no_key ', undefined, null, 7]) {
    if (wordOf(notACode) !== 'TypeError') problems.push(`againOrFinal(${JSON.stringify(notACode)}) gave ${wordOf(notACode)}, wanted a TypeError`);
  }
  const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  /** `w` gives all that `v` gives, with the same values, and maybe more; its receive time is the same or later. */
  const grows = (v, w, top = true) => Object.keys(v).every((k) => {
    if (!Object.hasOwn(w, k)) return false;
    if (top && k === 'receivedAt') return typeof w[k] === 'number' && w[k] >= v[k];
    return isObj(v[k]) && isObj(w[k]) ? grows(v[k], w[k], false) : same(v[k], w[k]);
  });
  const passing = vectors.filter((v) => v.expect.code === 'ok' && typeof v.step === 'string');
  const found = {};
  for (const v of vectors) {
    if (v.expect.code === 'ok' || typeof v.step !== 'string') continue;
    if (passing.some((w) => w.step === v.step && grows(v.options ?? {}, w.options ?? {}))) (found[v.expect.code] ??= []).push(v.name);
  }
  const want = [...AGAIN, 'not_in_round'].sort();
  if (!same(Object.keys(found).sort(), want)) problems.push(`the codes whose bytes pass with more knowledge or a later clock: ${Object.keys(found).sort().join(' ')}; wanted ${want.join(' ')}`);
  if (!same(found.not_in_round ?? [], ['an opening before the close'])) problems.push(`not_in_round passes later for: ${JSON.stringify(found.not_in_round ?? [])}; wanted only the opening before the close`);
  return problems;
}
