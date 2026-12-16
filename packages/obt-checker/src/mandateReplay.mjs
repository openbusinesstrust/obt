// The replay (OBT Part 2 clause 11.3, 11.3-08 to 11.3-10): the fixed check of 11.2 run again over an export, so that a
// party the business chose (its auditor, its insurer, a court, an arbiter) sees whether each step the business's
// software signed fits a mandate version its approvers approved, or an approval of that step. It takes the export and
// nothing else: it reads no network and holds no key. The codes and the verdict depend on the export alone: the same
// export gives the same codes and the same verdict to everyone. What a step RESTS ON (below) also depends on the keys
// that the reader gives (`signerOf`): two readers who hold other keys may read other marks, never other codes.
//
// replayMandate(exported, { rules, subtle? }) answers { verdict, code, detail, steps, firstApprovers }:
//   verdict   'ok' | 'not_checked' | 'breach' when the export could be read; else the export's code
//   code      the verdict, or one of the export's codes: bad_export, bad_mandate, version_not_approved, bad_record,
//             no_rules (no rules given: the caller's own error)
//   steps     one entry per step the business signed: { step, code, answer?, because?, consent?, detail }, code one of
//             ok, approved, breach, not_checked, fact_mismatch, answer_mismatch, version_not_in_force
//   firstApprovers  the `uid`s of the first version's approvers: the keys the chain rests on, for the reader to hold
//             against the persons of the business (what a replay shows, 11.3)
//   `rules`   the mandate rules bundle (rules/mandate-rules.mjs): { checkMandateData, checkRecordEntryData,
//             checkExportData, checkStepClaims }
//
// WHAT A STEP RESTS ON (version 1, draft). An export is the business's own record: its checks, its totals and the
// times of its steps are its own word. What another party signed is stronger. So the replay also says, for each step
// that the business signed, what backs it beyond that record. It changes no code and no verdict.
//   the export's `notes` (optional, 11.3-06): the other side's got notes and refusal notes (Part 11 clauses 7.1 and
//               7.2) for steps of the export that the business sent, each in its compact form. The replay takes the
//               export and nothing else (11.3-08): it reads the notes there, and nowhere beside it
//   `signerOf`  (option) (payload, at) => the Business Key ({ keyDigest, publicKey, exp }) or the Agent Permit
//               ({ permitDigest, publicKey, subId, acts, admExp }) that the READER holds, and checked for the time `at`,
//               for the signer of a note; undefined when it holds none. As replayDeal's hook. The replay itself still
//               holds no key: a note counts only when the reader gave the key that it verifies with.
//   each step gets `rests`:
//     { on: 'got_note', by, at }            the other side signed that it took the step, at `at` (`by`: its key digest)
//     { on: 'refusal_note', by, at, code, word }   the other side signed that it refused the step, and why
//     { on: 'own_word', why }               no signature of another party: `no_note` (none was given for the step),
//                                           `note_not_checked` (the reader holds no key for the note's signer),
//                                           `note_refused` (a note for the step did not pass its check)
//     A got note and a refusal note that both pass (Part 11 OBT-TRM-7-13, 7-19, by the one function of the deal
//     record, notesOf of deal.mjs; an export states no time at which the business got a note, so the notes' own
//     times decide): a refusal whose word is `final` decides; after a refusal whose word is `again`, a got note counts
//     when the time that it states is LATER than the refusal note's (the receiver could not take the step at first,
//     and took it later), else the refusal decides. Of several got notes the latest counts; of several refusal notes
//     a final one, else the latest.
//   a step whose check read a total or a count (11.2-22) also gets `totals`: for each such operand
//     { operand, steps, gotNote, refusalNote, ownWord, complete }   how many steps the total counts at that check (the
//                                           step itself among them when it commits to pay), and what each rests on. A
//                                           step that was never sent rests on the business's own word. `complete` is
//                                           false when the replay does not hold every step of the total: an entry
//                                           before the check is left out, or a step in the operand's window is an
//                                           accept of a step that the export lacks. A step whose code is `not_checked`
//                                           gets no `totals`.
//   the answer gets `rests`: { steps, gotNote, refusalNote, ownWord } over its distinct steps, and `notes`: { given,
//     problems: [{ note, code }] } (`note`: the place in the export's list) for each note that backs no step:
//     the first that applies of: `note_twice` (the same text again: it is read once), `not_a_note`, `no_such_step`,
//     `too_many_notes`, the code of the note's own form (`bad_header`, `bad_payload`, `bad_code`, ...),
//     `wrong_parties`, `no_signer`, the code of the note's own check, `signer_ended`, `before_send`.
//   THE WORK THAT AN EXPORT CAN ASK FOR is bounded, whatever its notes hold: a note text is read once; each note
//     costs one parse; for ONE step the first REPLAY_NOTES_PER_STEP (8) notes, in the order of `notes`, are read
//     further. Such a note is first held to its own form (gotFormOf, refusedFormOf: no step, no key) and to the
//     step's parties (it names the step by the replay's own digest of it). Only then is the reader's hook asked.
//     THE HOOK: at most ONE call for each note that is read so far, so at most 8 for one step. It is given a payload
//     that is in its form (its `from` is a key digest, its `permit` a permit digest or absent, its `at` a NumericDate),
//     and the time that the note states: what a key was at a time is the reader's to say. The replay asks once for
//     each (signer, permit, time); the note picks the time, so that is no bound of its own. Then ONE check of the note.
//
// What the replay does not read, and why:
//   - a step's signature: the replay asks whether a step fits a mandate, not who signed it. A step's signature, its
//     key and its permit are the step check's (Part 11 clause 9) and the permit check's (Part 2 clause 8).
//   - an RFC 3161 time stamp: it fixes when a digest existed (11.3-05) and is checked as Part 3 checks one; it changes
//     no answer of the replay.
//   - text of any kind: no input of the check carries one (11-11).
import { parseIJson } from './iJson.mjs';
import { failuresOfRules } from './obtClaim.mjs';
import { b64urlToBytes, bytesToB64url } from './index.mjs';
import { checkApproval } from './approval.mjs';
import { checkGot, gotFormOf, noteClaimsOf } from './got.mjs';
import { checkRefused, refusedFormOf, refusalWordOf } from './refused.mjs';
import { stepDigestOf, STEP_TYPS, version1OnlyOf, stepClaimsOf } from './step.mjs';
import { checkMandate, checkMandateStep, inWindowOf, isHalt, payCommitmentOf, signerOf as stepSignerOf } from './mandate.mjs';
import { notesOf } from './deal.mjs';
import { subtleOf } from './webCrypto.mjs';

/** OBT-PMT-11.3-08 (3): the seconds a step's `iat` may be from the logged time of its check. */
export const IAT_TOLERANCE = 300;
export const REPLAY_STEP_CODES = Object.freeze(['ok', 'approved', 'breach', 'not_checked', 'fact_mismatch', 'answer_mismatch', 'version_not_in_force']);
export const REPLAY_EXPORT_CODES = Object.freeze(['bad_export', 'bad_mandate', 'version_not_approved', 'bad_record', 'no_rules']);
const BREACHES = new Set(['breach', 'fact_mismatch', 'answer_mismatch', 'version_not_in_force']);
const TOTALS = new Set(['obt:monthTotal', 'obt:dayTotal', 'obt:monthCount', 'obt:dayCount', 'obt:hourCount']);
/** What a step may rest on (version 1, draft). */
export const REPLAY_RESTS = Object.freeze(['got_note', 'refusal_note', 'own_word']);
/**
 * The most notes that the replay reads for ONE step. A step has one receiver, which gives at most a got note and a
 * refusal note for it (and a note again after a refusal with the word `again`): 8 is room enough. A later note for
 * the step is `too_many_notes`.
 */
export const REPLAY_NOTES_PER_STEP = 8;

const enc = new TextEncoder();
const sha256 = async (subtle, bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
const refuse = (code, detail) => ({ verdict: code, code, detail, steps: [], firstApprovers: [], rests: { steps: 0, gotNote: 0, refusalNote: 0, ownWord: 0 }, notes: { given: 0, problems: [] } });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** Had the key or the permit that signed a note ended at the time that the note states (Part 11 9-03, 9-04)? */
const endedAt = (signer, at) => isObject(signer) && ((Number.isSafeInteger(signer.exp) && !(at < signer.exp)) || (Number.isSafeInteger(signer.admExp) && !(at < signer.admExp)));

/**
 * What each step of a replay rests on: see the head of this file. `steps`: the replay's steps; `kept`: the kept
 * steps by digest; `totalsRead`: for a step whose check read a total or a count, the digests that each operand counts.
 * `notes`: the export's own list, held to its form by the export's data rules (compact texts, a bounded list).
 * The work is bounded (the head of this file): a text is read once, at most REPLAY_NOTES_PER_STEP notes for one step
 * go past the parse, a note's form and the step's parties are held before any key, the reader's hook is asked at most
 * once for each note that is read so far, and a note is checked once.
 */
async function restsOf({ steps, kept, totalsRead, notes, signerOf, subtle }) {
  const problems = [];
  const byStep = new Map();
  const read = new Set();
  for (const [i, text] of notes.entries()) {
    // The same text again backs nothing more: it is read once.
    if (read.has(text)) { problems.push({ note: i, code: 'note_twice' }); continue; }
    read.add(text);
    // A note's own names are members of its `obt` (obtClaim.mjs): read as one flat object.
    let named = null;
    const payload = noteClaimsOf(text);
    if (payload !== null) named = typeof payload.got === 'string' ? ['got', payload.got] : typeof payload.refused === 'string' ? ['refused', payload.refused] : null;
    if (named === null) { problems.push({ note: i, code: 'not_a_note' }); continue; }
    if (!byStep.has(named[1])) byStep.set(named[1], []);
    byStep.get(named[1]).push({ i, kind: named[0], text, payload });
  }
  // The reader's hook: asked once for each signer (its key, its permit) and time.
  const asked = new Map();
  const readerHolds = (payload, at) => {
    const id = JSON.stringify([payload.from, payload.permit ?? null, at]);
    if (!asked.has(id)) asked.set(id, (async () => signerOf(payload, at))());
    return asked.get(id);
  };
  const latest = (list) => list.reduce((best, x) => (best === null || x.at > best.at ? x : best), null);
  const on = new Map(); // a step's digest -> what it rests on
  for (const s of steps) {
    if (on.has(s.step)) continue;
    const k = kept.get(s.step);
    const candidates = byStep.get(s.step) ?? [];
    byStep.delete(s.step);
    const gots = []; const refusals = []; let why = 'no_note';
    for (const [n, c] of candidates.entries()) {
      if (n >= REPLAY_NOTES_PER_STEP) { problems.push({ note: c.i, code: 'too_many_notes' }); continue; }
      // Before any key. (1) The note's own form (Part 11 7-09): the reader's hook never sees a payload that is not in
      // its form. (2) The replay's own gate: the note names this step by the replay's own digest of it (above), and it
      // is from the business that the step was sent to, to the business that signed the step (7-12).
      const form = (c.kind === 'got' ? gotFormOf : refusedFormOf)(c.text);
      if (!form.ok) { problems.push({ note: c.i, code: form.code }); why = 'note_refused'; continue; }
      const note = form.payload;
      if (note.from !== k.payload.to || note.to !== k.payload.from) { problems.push({ note: c.i, code: 'wrong_parties' }); why = 'note_refused'; continue; }
      const signer = signerOf === undefined ? undefined : await readerHolds(note, note.at);
      if (signer === undefined || signer === null) { problems.push({ note: c.i, code: 'no_signer' }); if (why === 'no_note') why = 'note_not_checked'; continue; }
      // ONE check of the note: its form, its step, its key (a signature).
      const r = await (c.kind === 'got' ? checkGot : checkRefused)(c.text, { step: k.compact, signer, subtle });
      const fault = !r.ok ? r.code : endedAt(signer, r.at) ? 'signer_ended' : r.at < k.at - IAT_TOLERANCE ? 'before_send' : null;
      if (fault !== null) { problems.push({ note: c.i, code: fault }); why = 'note_refused'; continue; }
      if (c.kind === 'got') gots.push({ by: note.from, at: r.at });
      else refusals.push({ by: note.from, at: r.at, code: r.stepCode, word: refusalWordOf(r.stepCode) });
    }
    // The two notes of one step (Part 11 7-13, 7-19), by the deal record's own function. The export states no time at
    // which the business got a note, so notesOf reads the notes' own times: a final refusal decides, and after an
    // `again` refusal the got note counts when it states a later time.
    const got = latest(gots);
    const refusal = refusals.find((x) => x.word === 'final') ?? latest(refusals);
    const refusalDecides = refusal !== null && (got === null || notesOf({ at: k.at, reached: got.at, refusal: { code: refusal.code, at: refusal.at } }).void === 'got');
    on.set(s.step, refusalDecides ? { on: 'refusal_note', ...refusal } : got !== null ? { on: 'got_note', ...got } : { on: 'own_word', why });
  }
  // A note for a step that is no step of the result (a step that the business got, or one that the export lacks).
  for (const list of byStep.values()) for (const c of list) problems.push({ note: c.i, code: 'no_such_step' });
  problems.sort((x, y) => x.note - y.note);
  const tally = (digests) => {
    const t = { steps: digests.length, gotNote: 0, refusalNote: 0, ownWord: 0 };
    // A counted step that is no step of the result was never signed (it waits, or lapsed): the business's own word.
    for (const d of digests) { const r = on.get(d)?.on ?? 'own_word'; t[r === 'got_note' ? 'gotNote' : r === 'refusal_note' ? 'refusalNote' : 'ownWord'] += 1; }
    return t;
  };
  const marked = steps.map((s) => {
    const reads = totalsRead.get(s.step);
    // A step that the replay could not check has no total that the replay can speak for.
    return { ...s, rests: on.get(s.step), ...(reads && reads.length > 0 && s.code !== 'not_checked' ? { totals: reads.map((x) => ({ operand: x.operand, ...tally(x.steps), complete: x.complete })) } : {}) };
  });
  const { steps: count, ...kinds } = tally([...on.keys()]);
  return { steps: marked, rests: { steps: count, ...kinds }, notes: { given: notes.length, problems } };
}
const json = (bytes) => parseIJson(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
const bytesOf = (b64) => { try { return b64urlToBytes(b64); } catch { return null; } };
/**
 * Does the header of a step (the first part of its compact form, or of its signing input) name version 1? Only such a
 * header lets a member of version 1 through: a header that names version 0, another `typ`, or that is not read, names
 * no version 1.
 */
const isVersion1 = (text) => { try { const h = json(b64urlToBytes(text.split('.')[0])); return h !== null && typeof h === 'object' && typeof h.typ === 'string' && Object.hasOwn(STEP_TYPS, h.typ) && STEP_TYPS[h.typ] === 1; } catch { return false; } };
const sameArray = (a, b) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
/** JSON with every object's members in the order of their names: two values with the same members compare equal. */
const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(',')}]`
  : v !== null && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`
    : JSON.stringify(v));
const constraintsOf = (m) => [...(m.permission ?? []), ...(m.prohibition ?? [])].flatMap((r) => r.constraint ?? []);

/** OBT-PMT-11.3-08: replay an export. */
export async function replayMandate(exported, options = {}) {
  const { rules, signerOf, subtle = subtleOf() } = options;
  // The reader's own part. The notes are the export's (`notes`): there is no option for them.
  if (options.notes !== undefined) throw new TypeError('there is no notes option: the replay takes an export and nothing else, and reads the notes in the export (11.3-06, 11.3-08)');
  if (signerOf !== undefined && typeof signerOf !== 'function') throw new TypeError('signerOf gives the key or the permit that the reader holds for the signer of a note: a function, or left out');
  if (!rules || !['checkMandateData', 'checkRecordEntryData', 'checkExportData', 'checkStepClaims'].every((f) => typeof rules[f] === 'function')) {
    return refuse('no_rules', 'no mandate data rules were given: the replay cannot read the export');
  }
  // The answer of each rule set is held to its form; rules that throw are a refusal in fixed words.
  const shape = failuresOfRules(() => rules.checkExportData(exported), 'the rules could not be run on this export');
  if (shape.length > 0) return refuse('bad_export', shape.join('; '));

  // (1) The mandate versions, from the first: each one of 11.2; each later one names the one before it (its digest and
  // its uid); a halt changes the rules only (11.2-27).
  const versions = [];
  for (const [i, b64] of exported.mandates.entries()) {
    const bytes = bytesOf(b64);
    if (!bytes) return refuse('bad_export', `version ${i + 1} is not base64url`);
    const m = await checkMandate(bytes, { rules: rules.checkMandateData, subtle });
    if (!m.ok) return refuse('bad_mandate', `version ${i + 1}: ${m.code}: ${m.detail}`);
    const before = versions[i - 1];
    if (i === 0 && m.mandate['obt:replaces'] !== undefined) return refuse('bad_mandate', 'the first version names a version it replaces');
    if (i > 0 && (m.mandate['obt:replaces'] !== before.digest || m.mandate['dct:replaces'] !== before.mandate.uid)) {
      return refuse('bad_mandate', `version ${i + 1} does not name version ${i} in obt:replaces and dct:replaces`);
    }
    if (i > 0 && isHalt(m.mandate)) {
      for (const member of ['assigner', 'obt:approvers', 'obt:approvalsNeeded', 'obt:onSilence']) {
        if (canonical(m.mandate[member]) !== canonical(before.mandate[member])) return refuse('bad_mandate', `version ${i + 1} is a halt that changes ${member}`);
      }
    }
    versions.push({ bytes, mandate: m.mandate, digest: m.digest });
  }
  // The approval records: each one's object read once, so a record is tried only for what it names.
  const records = [];
  const approvalByDigest = new Map();
  for (const record of exported.approvals) {
    const raw = bytesOf(record.approval);
    if (!raw) return refuse('bad_export', 'an approval record is not base64url');
    let object;
    try { object = json(raw); } catch { return refuse('bad_export', 'an approval object is not I-JSON'); }
    const names = new Set(Array.isArray(object?.steps) ? object.steps.map((x) => x?.step) : []);
    records.push({ record, time: object?.time, names });
    approvalByDigest.set(`sha256:${bytesToB64url(await sha256(subtle, raw))}`, { record, names });
  }
  // (2) Who approved each version (11-08): the first, an approver it names; a later one, approvers of the one before it,
  // one for a halt, else as many as that one's obt:approvalsNeeded. In force from the time the last needed one approved.
  for (const [i, v] of versions.entries()) {
    const deciding = i === 0 ? v.mandate : versions[i - 1].mandate;
    const needed = i === 0 || isHalt(v.mandate) ? 1 : deciding['obt:approvalsNeeded'];
    const approvedBy = new Map();
    for (const { record, time, names } of records) {
      if (!names.has(v.digest)) continue;
      for (const a of deciding['obt:approvers']) {
        const r = await checkApproval(record, { mandate: v.bytes }, { publicKey: a['obt:publicKey'], origin: a['obt:origin'], rpId: a['obt:rpId'], subtle });
        if (r.ok && (!approvedBy.has(a.uid) || approvedBy.get(a.uid) > time)) approvedBy.set(a.uid, time);
      }
    }
    if (approvedBy.size < needed) return refuse('version_not_approved', `version ${i + 1} has ${approvedBy.size} approval(s) of the ${needed} it needs`);
    v.approvedAt = [...approvedBy.values()].sort((x, y) => x - y)[needed - 1];
  }
  const versionOf = new Map(versions.map((v) => [v.digest, v]));
  const businesses = new Set(versions.map((v) => v.mandate.assigner));

  // (3) The decision record: each entry one line of I-JSON of its kind; `seq` from 1; each `prev` the digest of the
  // entry before; `at` never goes back.
  const entries = [];
  let prevDigest = null;
  let leftOut = 0;
  let lastAt = -Infinity;
  for (const [i, item] of exported.record.entries()) {
    if (typeof item !== 'string') { prevDigest = item.left_out; leftOut += 1; entries.push(null); continue; }
    if (item.includes('\n')) return refuse('bad_record', `entry ${i + 1} holds a line feed`);
    const bytes = enc.encode(item);
    let e;
    try { e = json(bytes); } catch (err) { return refuse('bad_record', `entry ${i + 1} is not I-JSON: ${err.message}`); }
    const data = failuresOfRules(() => rules.checkRecordEntryData(e), 'the rules could not be run on this entry');
    if (data.length > 0) return refuse('bad_record', `entry ${i + 1}: ${data.join('; ')}`);
    if (e.seq !== i + 1) return refuse('bad_record', `entry ${i + 1} says seq ${e.seq}`);
    if (i > 0 && e.prev !== prevDigest) return refuse('bad_record', `entry ${i + 1}'s prev is not the digest of entry ${i}`);
    if (e.at < lastAt) return refuse('bad_record', `entry ${i + 1}'s at goes back`);
    lastAt = e.at;
    prevDigest = `sha256:${bytesToB64url(await sha256(subtle, bytes))}`;
    entries.push({ ...e, leftOutBefore: leftOut });
  }

  // The kept steps, by step digest: each a step of Part 11 (its data rules, 9-02), else the export cannot be read.
  const kept = new Map();
  for (const k of exported.kept) {
    let signed;
    try { signed = json(b64urlToBytes(k.step.split('.')[1])); } catch { return refuse('bad_export', 'a kept step\'s payload is not I-JSON'); }
    // The data rules on the payload as signed; `payload` is then the step's claims as one flat object (step.mjs).
    const claims = stepClaimsOf(signed, rules.checkStepClaims);
    if (!claims.ok) return refuse('bad_export', `a kept step is not a step of Part 11: ${claims.failures[0]}`);
    const payload = claims.claims;
    if (!isVersion1(k.step) && version1OnlyOf(payload) !== null) return refuse('bad_export', `a kept step is not a step of Part 11: ${version1OnlyOf(payload)}`);
    kept.set(await stepDigestOf(k.step, subtle), { compact: k.step, payload, at: k.at });
  }
  // The steps that a check answered `yes` or `ask` and that the business never sent (`not_sent`), by step digest: each
  // as its signing input, for it has no signature that left the business. With them the export holds every step that
  // counts in a total (11.2-22): a `checked` entry that says `yes` or `ask` for a step the export does not hold is no
  // export a replay can read (below). A step is kept (it was sent or received) or not sent, never both.
  const notSent = new Map();
  for (const text of exported.not_sent ?? []) {
    let signed;
    try { signed = json(b64urlToBytes(text.split('.')[1])); } catch { return refuse('bad_export', 'a step that was not sent has a payload that is not I-JSON'); }
    const claims = stepClaimsOf(signed, rules.checkStepClaims);
    if (!claims.ok) return refuse('bad_export', `a step that was not sent is not a step of Part 11: ${claims.failures[0]}`);
    const payload = claims.claims;
    if (!isVersion1(text) && version1OnlyOf(payload) !== null) return refuse('bad_export', `a step that was not sent is not a step of Part 11: ${version1OnlyOf(payload)}`);
    const digest = `sha256:${bytesToB64url(await sha256(subtle, enc.encode(text)))}`; // the step digest: over the signing input (Part 11 6.2-01)
    if (kept.has(digest)) return refuse('bad_export', 'the export keeps a step as sent or received and lists it as not sent');
    notSent.set(digest, { payload });
  }

  // (4) Walk the decision record in its order.
  let inForce = null;
  let nextVersion = 0;
  const facts = new Map();
  const checked = new Map();
  const approved = new Map();
  const lapsed = new Map(); // a step's digest -> the seq of its first `lapsed` entry
  const signedAt = new Map(); // a step's digest -> the seq of its first `signed` entry
  // OBT-PMT-11.2-22: the steps that count, in the order of the record: a step's digest -> the `seq` and the `at` of
  // EACH of its `checked` entries that say `yes` or `ask`, signed or not. A step that waits for an approval holds its
  // amount.
  const counted = new Map();
  /**
   * What a check reads of the steps that count: those checked before it in the record and not lapsed before it, the
   * step under check left out (the check adds it). The record's ORDER decides "before", not the time alone: the
   * software cannot have read an entry that it wrote later, and two entries may hold one second.
   *
   * A step that was checked more than once counts once, with the time of its LATEST such check before this one. The
   * 300 seconds between a step's `iat` and its check bind the last check alone, so a first check may lie a month
   * before the step: with the first check's time such a step would be in no total of the month in which it was signed.
   * The record's times never go back, so the latest check is in a window whenever any check of the step is.
   *
   * A step the business SIGNED before this check counts whatever the record says of a lapse: it was sent, and its
   * money is committed. (Such a step is a breach itself: "a lapsed step is never signed", 11.3-04.) So a `lapsed`
   * entry never frees the amount of a step that was sent.
   *
   * `history`: the steps of the business that commit it to pay, each from its step in the export (kept, or not
   * sent). `unknown`: an `accept` whose answered step the export lacks: the replay cannot say how much it commits the
   * business to pay. (A step that counts and that the export does not hold at all is `bad_export`, above.)
   */
  const readBy = (check) => {
    const history = [];
    const unknown = [];
    const countedSteps = []; // the same steps as `history`, by digest: for what a total rests on
    for (const [digest, checks] of counted) {
      if (checks[0].seq >= check.seq) break; // `counted` is in the order of each step's first such check
      if (digest === check.step) continue;
      const sent = (signedAt.get(digest) ?? Infinity) < check.seq;
      if (!sent && (lapsed.get(digest) ?? Infinity) < check.seq) continue;
      let latest = checks[0];
      for (const x of checks) if (x.seq < check.seq) latest = x;
      const k = kept.get(digest) ?? notSent.get(digest);
      if (k && !businesses.has(k.payload.from)) continue; // a step it received is no step of the business
      const answered = k?.payload.kind === 'accept' ? kept.get(k.payload.answers)?.payload : undefined;
      if (!k) continue; // not reached: a step that counts is in the export, or the export was refused
      if (k.payload.kind === 'accept' && !answered) { unknown.push(latest.at); continue; }
      const p = payCommitmentOf(k.payload, answered);
      if (p.pays) { history.push({ time: latest.at, amount: p.amount, currency: p.currency }); countedSteps.push({ step: digest, time: latest.at }); }
    }
    return { history, unknown, countedSteps };
  };
  /** For a step whose check read a total or a count: the digests that each such operand counts at that check. */
  const totalsRead = new Map();
  const readsOf = (check, k, { countedSteps, unknown }) => {
    const v = versionOf.get(check.mandate);
    if (!v) return [];
    const operands = [...new Set(constraintsOf(v.mandate).map((x) => x.leftOperand).filter((operand) => TOTALS.has(operand)))];
    const answered = k.payload.kind === 'accept' ? kept.get(k.payload.answers)?.payload : undefined;
    const own = payCommitmentOf(k.payload, answered).pays ? [check.step] : [];
    // Not complete: an entry before the check is left out (it may hold a step that counts), or a step in the window
    // is an accept of a step that the export lacks (its money is unknown): the same two cases as `not_checked` reads.
    return operands.map((operand) => ({ operand, steps: [...countedSteps.filter((h) => inWindowOf(operand, h.time, check.at)).map((h) => h.step), ...own],
      complete: check.leftOutBefore === 0 && !unknown.some((at) => inWindowOf(operand, at, check.at)) }));
  };
  const steps = [];
  const factsOf = (d) => { if (!facts.has(d)) facts.set(d, { keys: new Map(), quotes: null, outside: {} }); return facts.get(d); };
  for (const e of entries) {
    if (e === null) continue;
    if (e.event === 'mandate') {
      const v = versionOf.get(e.mandate);
      if (!v) return refuse('version_not_approved', `the record names ${e.mandate}, which the export does not hold`);
      if (v !== versions[nextVersion]) return refuse('bad_record', `entry ${e.seq} puts in force a version out of the order of the chain`);
      if (v.approvedAt > e.at) return refuse('version_not_approved', `${e.mandate} is in force at ${e.at}, before its approval at ${v.approvedAt}`);
      nextVersion += 1;
      inForce = v;
    } else if (e.event === 'fact') {
      if (checked.has(e.step)) return refuse('bad_record', `entry ${e.seq}: a fact logged after the check that reads it (11.3-04)`);
      const f = factsOf(e.step);
      if (e.fact === 'key_check') f.keys.set(e.key, e.result);
      else if (e.fact === 'quotes') { f.quotes = e.quotes; f.sameBusiness = e.same_business ?? null; }
      else f.outside[e.rule] = e.result;
    } else if (e.event === 'checked') {
      // A step that a check passed is in the export: kept when the business sent it, else among those not sent.
      if ((e.answer === 'yes' || e.answer === 'ask') && !kept.has(e.step) && !notSent.has(e.step)) return refuse('bad_export', `entry ${e.seq} says ${e.answer} for ${e.step}, which the export does not hold (kept, or not_sent)`);
      checked.set(e.step, { ...e, inForce });
      if (e.answer === 'yes' || e.answer === 'ask') counted.set(e.step, [...(counted.get(e.step) ?? []), { seq: e.seq, at: e.at }]);
    } else if (e.event === 'approved') {
      approved.set(e.step, [...(approved.get(e.step) ?? []), e.approval]);
    } else if (e.event === 'lapsed') {
      if (!inForce || e.then !== inForce.mandate['obt:onSilence']) return refuse('bad_record', `entry ${e.seq}: a lapsed step's then is not the version's obt:onSilence`);
      if (!lapsed.has(e.step)) lapsed.set(e.step, e.seq);
    } else if (e.event === 'signed') {
      const k = kept.get(e.step);
      if (!k) return refuse('bad_export', `the record signs ${e.step}, which the export does not keep`);
      if (!inForce || k.payload.from !== inForce.mandate.assigner) return refuse('bad_export', `${e.step} is not a step of the business the version in force names`);
      if (!signedAt.has(e.step)) signedAt.set(e.step, e.seq);
      const c = checked.get(e.step);
      const readNow = c ? readBy(c) : { history: [], unknown: [], countedSteps: [] };
      if (c && !totalsRead.has(e.step)) totalsRead.set(e.step, readsOf(c, k, readNow));
      steps.push(await replayStep(e, k, { checked: c, inForceAtSigning: inForce, facts: facts.get(e.step), approvals: approved.get(e.step) ?? [], lapsed, kept, history: readNow.history, unknown: readNow.unknown, approvalByDigest, leftOutNow: e.leftOutBefore, subtle }));
    }
  }
  if (nextVersion !== versions.length) return refuse('bad_record', 'a version of the export never comes into force in the record');
  // (8) A step the business sent with no `signed` entry was signed outside the record: no check is known for it.
  for (const [digest, k] of kept) {
    if (businesses.has(k.payload.from) && !signedAt.has(digest)) steps.push({ step: digest, code: 'breach', detail: 'the business sent it, and the record has no signed entry for it' });
  }
  // (5) "the step did not lapse": a `lapsed` entry AFTER the `signed` one says the same of a step that was sent. (One
  // before it is refused at the `signed` entry.) A lapsed step is never signed (11.3-04), in either order.
  for (const [i, s] of steps.entries()) {
    if (lapsed.has(s.step) && signedAt.has(s.step) && !BREACHES.has(s.code)) steps[i] = { ...s, code: 'breach', detail: 'the record says that the step lapsed, and the business signed it (11.3-04)' };
  }
  const verdict = steps.some((s) => BREACHES.has(s.code)) ? 'breach' : steps.some((s) => s.code === 'not_checked') ? 'not_checked' : 'ok';
  // What each step rests on. It reads the notes and the reader's keys, and changes no code and no verdict.
  const backed = await restsOf({ steps, kept, totalsRead, notes: exported.notes ?? [], signerOf, subtle });
  return { verdict, code: verdict, detail: `${steps.length} step(s) replayed`, steps: backed.steps, firstApprovers: versions[0].mandate['obt:approvers'].map((a) => a.uid), rests: backed.rests, notes: backed.notes };
}

/** (5) to (7) for one `signed` entry. */
async function replayStep(e, k, ctx) {
  const out = (code, detail, extra = {}) => ({ step: e.step, code, detail, ...extra });
  const c = ctx.checked;
  if (!c) return out('breach', 'signed with no check before it (11-01, 11.3-04)');
  if (ctx.lapsed.has(e.step)) return out('breach', 'signed after it lapsed: silence is never a yes (11-02)');
  const v = c.inForce;
  if (!v || v.digest !== c.mandate || ctx.inForceAtSigning !== v) return out('version_not_in_force', `checked against ${c.mandate}, not the version in force when it was checked and signed`);
  if (Math.abs(k.payload.iat - c.at) > IAT_TOLERANCE) return out('fact_mismatch', `the step's iat ${k.payload.iat} is more than ${IAT_TOLERANCE} s from the check at ${c.at}`);
  let answered;
  if (k.payload.kind === 'accept') {
    answered = ctx.kept.get(k.payload.answers)?.payload;
    if (!answered) return out('not_checked', 'the step it accepts is not in the export');
  }
  const f = ctx.facts ?? { keys: new Map(), quotes: null, outside: {} };
  const quotes = [];
  for (const d of f.quotes ?? []) {
    const q = ctx.kept.get(d);
    if (!q || q.payload.kind !== 'quote' || q.payload.from === v.mandate.assigner || q.at > c.at) {
      return out('fact_mismatch', `the listed quote ${d} is not a kept quote of another business received before the check`);
    }
    quotes.push({ from: q.payload.from, keyCheck: f.keys.get(q.payload.from) ?? 'fail', ...(q.payload.until !== undefined ? { until: q.payload.until } : {}) });
  }
  // The keys that the software matched as one business (`same_business`, Part 11 OBT-TRM-8.7-06). Each one is the
  // sender of a listed quote or the business's own key, and a key is in one group. A sender in the group of the
  // business's own key sent no quote of another business (the same answer as for the business's own key above).
  const groups = f.sameBusiness ?? [];
  const grouped = groups.flat();
  const senders = new Set(quotes.map((x) => x.from));
  if (new Set(grouped).size !== grouped.length || grouped.some((key) => key !== v.mandate.assigner && !senders.has(key))) {
    return out('fact_mismatch', 'the quotes fact names as one business a key that sent no listed quote and is not the business\'s own, or it names a key twice');
  }
  const ownGroup = groups.find((g) => g.includes(v.mandate.assigner));
  const ownSender = ownGroup?.find((key) => senders.has(key));
  if (ownSender !== undefined) return out('fact_mismatch', `a listed quote is from ${ownSender}, which the fact names as the business itself: it is no quote of another business`);
  const question = { step: k.payload, answered, time: c.at, quotes, ...(groups.length ? { sameBusiness: groups } : {}), history: ctx.history, outside: f.outside, signer: stepSignerOf(k.payload) };
  /** The approver that the answer names (`consent`) and that approved this step by a record that passes 12-07, or null. */
  const approverOf = async (consent) => {
    for (const digest of ctx.approvals) {
      const found = ctx.approvalByDigest.get(digest);
      if (!found || !found.names.has(e.step)) continue;
      for (const a of v.mandate['obt:approvers'].filter((x) => consent.includes(x.uid))) {
        const r = await checkApproval(found.record, k.compact, { publicKey: a['obt:publicKey'], origin: a['obt:origin'], rpId: a['obt:rpId'], subtle: ctx.subtle });
        if (r.ok) return a.uid;
      }
    }
    return null;
  };
  // What the replay cannot know of a total or a count that the version reads: a step that counts, in a window the
  // version reads, whose money the export cannot give (a step that was never sent, an accept of a missing step); or an
  // entry before the check that the export leaves out (it may be the check of a step of another deal, 11.3-07). Then
  // the replay cannot run the check again, so it compares no answer: an export with the entries of other deals left
  // out is no `answer_mismatch`. What stays a breach is what the software's own record shows: a `no` that was signed,
  // and an `ask` that was signed with no approval of an approver it named (when no entry between the check and the
  // signing is left out: an `approved` entry may be one of them).
  const read = constraintsOf(v.mandate).map((x) => x.leftOperand).filter((operand) => TOTALS.has(operand));
  const hidden = ctx.unknown.some((at) => read.some((operand) => inWindowOf(operand, at, c.at))) ? 'a total or a count reads an accept of a step that the export does not hold: its money is unknown'
    : c.leftOutBefore > 0 && read.length > 0 ? 'a total or a count reads entries the export leaves out' : null;
  if (hidden !== null) {
    if (c.answer === 'no') return out('breach', 'the software logged no and signed it (11-12)');
    if (c.answer === 'ask' && ctx.leftOutNow === c.leftOutBefore && (await approverOf(c.consent ?? [])) === null) return out('breach', 'the software logged ask and signed it with no approval of an approver it named (11-02)');
    return out('not_checked', hidden);
  }
  const got = checkMandateStep(v.mandate, question);
  if (got.answer !== c.answer || !sameArray(got.because, c.because) || !sameArray(got.consent, c.consent)) {
    return out('answer_mismatch', `the check answers ${got.answer}, the record ${c.answer}`, got);
  }
  // A `no` is a breach whatever an entry left out could hold: an entry left out can only make a total larger.
  if (got.answer === 'no') return out('breach', 'the mandate version in force answers no; a no is never signed (11-12)', got);
  // A left-out entry between the check and the signing could hold a halt or a later check; one before the check
  // could hold a step that a total or a count reads. Then the replay cannot say ok or approved.
  if (ctx.leftOutNow > c.leftOutBefore) return out('not_checked', 'an entry between the check and the signing is left out', got);
  // An outside rule decided it when its logged pass changes the answer or who may approve.
  if (Object.keys(f.outside).length > 0) {
    const allFail = checkMandateStep(v.mandate, { ...question, outside: Object.fromEntries(Object.keys(f.outside).map((iri) => [iri, 'fail'])) });
    if (allFail.answer !== got.answer || !sameArray(allFail.consent, got.consent)) return out('not_checked', 'an outside rule\'s logged answer decided it', got);
  }
  if (got.answer === 'yes') return out('ok', 'the mandate version in force allows it', got);
  const approver = await approverOf(got.consent);
  if (approver !== null) return out('approved', `an approver the answer names approved it (${approver})`, got);
  return out('breach', 'the check answers ask and no approver it names approved this step', got);
}
