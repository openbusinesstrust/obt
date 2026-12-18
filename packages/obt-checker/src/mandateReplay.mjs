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
import { failuresOfRules } from './obtClaim.mjs';
import { checkGot, gotFormOf, noteClaimsOf } from './got.mjs';
import { checkRefused, refusedFormOf, refusalWordOf } from './refused.mjs';
import { checkMandateStep, inWindowOf } from './mandate.mjs';
import { readRecordParts, recordWalker, questionOf, approverOf as approverOfRecords, TOTALS, constraintsOf } from './mandateRecord.mjs';
import { notesOf } from './deal.mjs';
import { subtleOf } from './webCrypto.mjs';

/** OBT-PMT-11.3-08 (3): the seconds a step's `iat` may be from the logged time of its check. */
export const IAT_TOLERANCE = 300;
export const REPLAY_STEP_CODES = Object.freeze(['ok', 'approved', 'breach', 'not_checked', 'fact_mismatch', 'answer_mismatch', 'version_not_in_force', 'bad_entry']);
export const REPLAY_EXPORT_CODES = Object.freeze(['bad_export', 'bad_mandate', 'version_not_approved', 'bad_record', 'no_rules']);
const BREACHES = new Set(['breach', 'fact_mismatch', 'answer_mismatch', 'version_not_in_force', 'bad_entry']);
/** What a step may rest on (version 1, draft). */
export const REPLAY_RESTS = Object.freeze(['got_note', 'refusal_note', 'own_word']);
/**
 * The most notes that the replay reads for ONE step. A step has one receiver, which gives at most a got note and a
 * refusal note for it (and a note again after a refusal with the word `again`): 8 is room enough. A later note for
 * the step is `too_many_notes`.
 */
export const REPLAY_NOTES_PER_STEP = 8;

const refuse = (code, detail) => ({ verdict: code, code, detail, steps: [], setAside: [], start: null, firstApprovers: [], rests: { steps: 0, gotNote: 0, refusalNote: 0, ownWord: 0 }, notes: { given: 0, problems: [] } });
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
    // A step that the export does not keep (its `signed` entry was set aside, 11.3-12) has no note the replay can read.
    if (!k) { on.set(s.step, { on: 'own_word', why: 'no_note' }); continue; }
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
const sameArray = (a, b) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);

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

  // (1) to (4): the versions and their approvals, the entries, the kept steps and the steps not sent, then the walk of
  // the record, read as the decision point reads it (./mandateRecord).
  const parts = await readRecordParts(exported, { rules, subtle });
  if (!parts.ok) return refuse(parts.code, parts.detail);
  const { versions, businesses, kept } = parts;
  const steps = [];
  const walk = recordWalker(parts, { subtle, onSigned: async (e, k, ctx) => { steps.push(await replayStep(e, k, ctx)); } });
  for (const e of parts.entries) {
    const r = await walk.add(e);
    if (r && !r.ok) return refuse(r.code, r.detail);
  }
  const { signedAt, lapsed, totalsRead, broken, signedSetAside } = walk;
  if (walk.nextVersion !== versions.length) return refuse('bad_record', 'a version of the export never comes into force in the record');
  // 11.3-12: a step whose own entries the replay set aside is `bad_entry`: the replay cannot judge it, and the
  // business's software broke 11.3-03 or 11.3-04 for it. A step whose `signed` entry was set aside was signed: it is
  // `bad_entry` too, also when the export does not keep it (an honest export keeps each step it signs, 11.3-07).
  const badEntry = (d) => `an entry for the step is set aside (11.3-12): ${[...parts.setAside, ...walk.setAside].find((x) => x.step === d)?.detail ?? ''}`;
  for (const [i, s] of steps.entries()) if (broken.has(s.step)) steps[i] = { step: s.step, code: 'bad_entry', detail: badEntry(s.step) };
  for (const d of signedSetAside.keys()) {
    if (steps.some((s) => s.step === d)) continue;
    steps.push(broken.has(d) ? { step: d, code: 'bad_entry', detail: badEntry(d) } : { step: d, code: 'not_checked', detail: 'the record signs a step that the export does not keep' });
  }
  // (8) A step the business sent with no `signed` entry was signed outside the record: no check is known for it. In a
  // record from a start (11.3-06), a step whose `iat` is at most 300 s after the start may have its entries before it,
  // unless the record holds an entry for it: its `signed` entry then comes after that entry (11.3-04). A step the
  // business sent whose own entry was set aside is `bad_entry` (11.3-12), whatever else the record shows of it: also
  // in a record from a start, where the entry set aside is the record's entry for it.
  const start = parts.chain.start;
  const beforeStart = (digest, payload) => start !== null && payload.iat - IAT_TOLERANCE <= start.at && !walk.firstOf.has(digest);
  for (const [digest, k] of kept) {
    if (!businesses.has(k.payload.from) || signedAt.has(digest) || signedSetAside.has(digest)) continue;
    if (broken.has(digest)) steps.push({ step: digest, code: 'bad_entry', detail: badEntry(digest) });
    else if (!beforeStart(digest, k.payload)) steps.push({ step: digest, code: 'breach', detail: 'the business sent it, and the record has no signed entry for it' });
  }
  // (5) "the step did not lapse": a `lapsed` entry AFTER the `signed` one says the same of a step that was sent. (One
  // before it is refused at the `signed` entry.) A lapsed step is never signed (11.3-04), in either order.
  for (const [i, s] of steps.entries()) {
    if (lapsed.has(s.step) && signedAt.has(s.step) && !BREACHES.has(s.code)) steps[i] = { ...s, code: 'breach', detail: 'the record says that the step lapsed, and the business signed it (11.3-04)' };
  }
  // What the replay set aside (11.3-12), each named: an export with one is never `ok`.
  const setAside = [...parts.setAside, ...walk.setAside];
  const verdict = steps.some((s) => BREACHES.has(s.code)) ? 'breach' : steps.some((s) => s.code === 'not_checked') || setAside.length > 0 ? 'not_checked' : 'ok';
  // What each step rests on. It reads the notes and the reader's keys, and changes no code and no verdict.
  const backed = await restsOf({ steps, kept, totalsRead, notes: exported.notes ?? [], signerOf, subtle });
  const from = start === null ? '' : ` from entry ${start.seq}, at ${start.at} (11.3-06)`;
  return { verdict, code: verdict, detail: `${steps.length} step(s) replayed${from}${setAside.length > 0 ? `, ${setAside.length} item(s) set aside` : ''}`, steps: backed.steps, setAside, start, firstApprovers: versions[0].mandate['obt:approvers'].map((a) => a.uid), rests: backed.rests, notes: backed.notes };
}

/** (5) to (7) for one `signed` entry. */
async function replayStep(e, k, ctx) {
  const out = (code, detail, extra = {}) => ({ step: e.step, code, detail, ...extra });
  const c = ctx.checked;
  // A record from a start (11.3-06): an entry of a step whose `iat` is at most 300 s after the start's `at` may lie
  // before the start. The replay judges such a step only by what the record shows: a check it lacks, a fact, an
  // approval may be before the start.
  const beforeStart = ctx.start !== null && k.payload.iat - IAT_TOLERANCE <= ctx.start.at;
  // With no check: it can lie before the start only when the record holds no fact of the step (each fact comes before
  // its check, 11-15).
  if (!c) return beforeStart && !ctx.checkedAfterStart ? out('not_checked', 'signed, and its check may lie before the start of the record (11.3-06)') : out('breach', 'signed with no check before it (11-01, 11.3-04)');
  if (ctx.lapsed.has(e.step)) return out('breach', 'signed after it lapsed: silence is never a yes (11-02)');
  const v = c.inForce;
  if (!v || v.digest !== c.mandate || ctx.inForceAtSigning !== v) return out('version_not_in_force', `checked against ${c.mandate}, not the version in force when it was checked and signed`);
  if (Math.abs(k.payload.iat - c.at) > IAT_TOLERANCE) return out('fact_mismatch', `the step's iat ${k.payload.iat} is more than ${IAT_TOLERANCE} s from the check at ${c.at}`);
  if (ctx.first.at < k.payload.iat - IAT_TOLERANCE) return out('fact_mismatch', `entry ${ctx.first.seq} for the step is more than ${IAT_TOLERANCE} s before its iat ${k.payload.iat} (11.3-04)`);
  /** The approver that the answer names (`consent`) and that approved this step by a record that passes 12-07, or null. */
  const approverOf = (consent) => approverOfRecords({ digests: ctx.approvals, approvalByDigest: ctx.approvalByDigest, step: e.step, compact: k.compact,
    approvers: v.mandate['obt:approvers'].filter((x) => consent.includes(x.uid)), subtle: ctx.subtle });
  // What stays a breach when the replay cannot run the check again (6): a `no` that was signed, and an `ask` signed
  // with no approval of an approver it named, when no entry between the check and the signing is left out.
  const shownBreach = async () => (c.answer === 'no' ? 'the software logged no and signed it (11-12)'
    : c.answer === 'ask' && ctx.leftOutNow === c.leftOutBefore && (await approverOf(c.consent ?? [])) === null ? 'the software logged ask and signed it with no approval of an approver it named (11-02)' : null);
  // An entry of this step may lie before the start, an approval too: only a signed `no` shows a breach here.
  if (beforeStart) {
    if (c.answer === 'no') return out('breach', 'the software logged no and signed it (11-12)');
    return out('not_checked', 'its iat is at most 300 seconds after the start of the record: an entry for it may lie before the start (11.3-06)');
  }
  // Each entry of this step is after the start (its iat is more than 300 s after it, 11.3-04): an approval too.
  if (ctx.versionUnsure !== null) {
    const shown = await shownBreach();
    if (shown !== null) return out('breach', shown);
    return out('not_checked', 'checked under the version that the start of the record names, while a later version of the export was approved before the start: it may have been in force (11.3-08 (4))');
  }
  const asked = questionOf(v, k, c.at, ctx.facts, ctx.history, ctx.kept);
  if (!asked.ok && asked.code !== 'not_checked') return out(asked.code, asked.detail);
  // What the replay cannot know: the step that an `accept` answers, when the export lacks it (its amount); or of a
  // total or a count that the version reads, a step that counts, in a window the version reads, whose money the
  // export cannot give (a step that was never sent, an accept of a missing step), or an entry before the check that
  // the export leaves out (it may be the check of a step of another deal, 11.3-07). Then the replay cannot run the
  // check again, so it compares no answer: an export with the entries of other deals left out is no
  // `answer_mismatch`. What stays a breach is what the software's own record shows: a `no` that was signed, and an
  // `ask` that was signed with no approval of an approver it named (when no entry between the check and the signing
  // is left out: an `approved` entry may be one of them).
  const read = constraintsOf(v.mandate).map((x) => x.leftOperand).filter((operand) => TOTALS.has(operand));
  const hidden = !asked.ok ? asked.detail
    : ctx.unknown.some((at) => read.some((operand) => inWindowOf(operand, at, c.at))) ? 'a total or a count reads an accept of a step that the export does not hold: its money is unknown'
    : read.some((operand) => ctx.hiddenFor(operand, c)) ? 'a total or a count reads entries that the export leaves out, or that the replay set aside' : null;
  if (hidden !== null) {
    const shown = await shownBreach();
    if (shown !== null) return out('breach', shown);
    return out('not_checked', hidden);
  }
  const { question, facts: f } = asked;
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
