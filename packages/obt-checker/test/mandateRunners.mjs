// The runners of the mandate vectors (OBT Part 6 clause 6.10): one for each file. Each takes a vector (and its file),
// calls the module, and returns { got, expected }. Plain ESM, so the same runners run under vitest and under node; a
// caller may pass its own copy of a module (`modules`) to show that a change in it turns a vector red.
const enc = new TextEncoder();
const clone = (x) => JSON.parse(JSON.stringify(x));
const fromB64u = (s) => Uint8Array.from(Buffer.from(s, 'base64url'));

/** A JSON Pointer (RFC 6901) as its tokens. */
const tokens = (p) => (p === '' ? [] : p.split('/').slice(1).map((t) => t.replace(/~1/g, '/').replace(/~0/g, '~')));
/** A copy of `base` with each change applied in order: {set, value} or {remove}. */
export function applyChanges(base, changes = []) {
  const doc = clone(base);
  for (const ch of changes) {
    const path = tokens(ch.set ?? ch.remove);
    const last = path.pop();
    let at = doc;
    for (const t of path) at = at[Array.isArray(at) ? Number(t) : t];
    if ('remove' in ch) {
      if (Array.isArray(at)) at.splice(Number(last), 1); else delete at[last];
    } else at[Array.isArray(at) ? Number(last) : last] = clone(ch.value);
  }
  return doc;
}

/** The bytes of a mandate a vector describes: its own bytes, or a base with changes (and padding). */
export function mandateBytesOf(v, file) {
  if (v.mandate_b64url !== undefined) return fromB64u(v.mandate_b64url);
  const text = JSON.stringify(applyChanges(file.bases[v.base ?? 'small'], v.changes));
  if (v.pad_to === undefined) return enc.encode(text);
  return enc.encode(`${text.slice(0, -1)}${' '.repeat(v.pad_to - enc.encode(text).length)}}`);
}

async function load(modules) {
  return {
    mandate: modules.mandate ?? (await import('../src/mandate.mjs')),
    replay: modules.replay ?? (await import('../src/mandateReplay.mjs')),
    rules: modules.rules ?? (await import('../rules/mandate-rules.mjs')),
  };
}

/** fixtures/mandate-vectors.json: the code checkMandate gives, and the mandate digest when it is ok. */
export async function runMandateVector(v, file, modules = {}) {
  const m = await load(modules);
  const r = await m.mandate.checkMandate(mandateBytesOf(v, file), v.no_rules ? {} : { rules: m.rules.checkMandateData });
  const got = { code: r.code, ...(r.code === 'ok' ? { digest: r.digest } : {}) };
  return { got, expected: v.expect, detail: r.detail };
}

/** fixtures/mandate-step-vectors.json: the answer, because and consent of checkMandateStep. */
export async function runStepVector(v, file, modules = {}) {
  const m = await load(modules);
  const spec = file.mandates[v.mandate];
  const bytes = mandateBytesOf(spec, { bases: file.bases });
  const form = await m.mandate.checkMandate(bytes, { rules: m.rules.checkMandateData });
  if (!form.ok) return { got: { mandate: form.code, detail: form.detail }, expected: v.expect };
  const payload = (s) => applyChanges(file.steps[s.base], s.changes);
  const q = v.question;
  const question = { step: payload(q.step), signer: q.signer, time: q.time };
  if (q.answered) question.answered = payload(q.answered);
  if (q.quotes) question.quotes = q.quotes;
  if (q.sameBusiness) question.sameBusiness = q.sameBusiness;
  if (q.history) question.history = q.history;
  if (q.outside) question.outside = q.outside;
  // v.text is what the other side wrote around the step: the check takes none of it (OBT-PMT-11-10, 11-11).
  const r = m.mandate.checkMandateStep(form.mandate, question);
  const got = { answer: r.answer, because: r.because, ...(r.consent !== undefined ? { consent: r.consent } : {}) };
  return { got, expected: v.expect };
}

/** fixtures/mandate-replay-vectors.json: the verdict, and the code of each signed step. */
export async function runReplayVector(v, file, modules = {}) {
  const m = await load(modules);
  const exported = exportOf(v, file);
  // What a step rests on (version 1, draft). The notes are the export's own (`notes`, see exportOf). `signers`: the
  // key digests whose Business Keys the reader holds (the file's `signers`), each with the members that this vector
  // changes (`exp`).
  const signerOf = v.signers === undefined ? undefined : (p) => (Object.hasOwn(v.signers, p.from) ? { ...file.signers[p.from], ...v.signers[p.from] } : undefined);
  const r = await m.replay.replayMandate(exported, v.no_rules ? {} : { rules: m.rules, ...(signerOf ? { signerOf } : {}) });
  // The steps are compared in no set order (Part 2 clause 11.3 sets none): both lists sorted by step digest.
  const byStep = (list) => [...list].sort((x, y) => (x.step < y.step ? -1 : x.step > y.step ? 1 : 0));
  const got = { verdict: r.verdict };
  const expected = { verdict: v.expect.verdict };
  if (v.expect.steps !== undefined) {
    got.steps = byStep(r.steps.map((s) => ({ step: s.step, code: s.code })));
    expected.steps = byStep(v.expect.steps);
  }
  if (v.expect.rests !== undefined) {
    got.rests = byStep(r.steps.map((s) => ({ step: s.step, ...s.rests })));
    expected.rests = byStep(v.expect.rests);
    got.rests_sum = r.rests; expected.rests_sum = v.expect.rests_sum;
  }
  if (v.expect.totals !== undefined) {
    got.totals = byStep(r.steps.filter((s) => s.totals !== undefined).map((s) => ({ step: s.step, totals: s.totals })));
    expected.totals = byStep(v.expect.totals);
  }
  if (v.expect.note_problems !== undefined) { got.note_problems = r.notes?.problems; expected.note_problems = v.expect.note_problems; }
  // What the replay set aside (11.3-12): every vector names it, or expects none.
  got.set_aside = (r.setAside ?? []).map((x) => ({ part: x.part, place: x.seq ?? x.item, ...(x.step !== undefined ? { step: x.step } : {}) }));
  expected.set_aside = v.expect.set_aside ?? [];
  // Where the record starts (11.3-06): every vector names it, or expects entry 1.
  got.start = r.start ?? null;
  expected.start = v.expect.start ?? null;
  if (v.expect.first_approvers !== undefined) {
    got.first_approvers = [...(r.firstApprovers ?? [])].sort();
    expected.first_approvers = [...v.expect.first_approvers].sort();
  }
  return { got, expected, detail: r.detail, steps: r.steps };
}

/**
 * The export a replay vector describes. `export_raw` is the value as it is (for an export whose form is the point).
 * Else `export` is an export whose mandates, approvals, kept steps and notes may name a piece of the file's `pieces` by name:
 * a mandate as {"piece": name} (its bytes, as base64url), an approval as {"piece": name} (the record), a kept step's
 * `step` as {"piece": name} (its compact JWS), a step of `not_sent` as {"piece": name} (the signing input of that
 * step). A record entry is the entry's exact text, or {"left_out": digest}.
 */
export function exportOf(v, file) {
  if ('export_raw' in v) return clone(v.export_raw);
  const e = clone(v.export);
  const piece = (kind, x) => {
    if (x === null || typeof x !== 'object' || typeof x.piece !== 'string') return x;
    const got = file.pieces[kind][x.piece];
    if (got === undefined) throw new Error(`no ${kind} piece ${x.piece}`);
    return clone(got);
  };
  if (Array.isArray(e.mandates)) e.mandates = e.mandates.map((x) => piece('mandates', x));
  if (Array.isArray(e.approvals)) e.approvals = e.approvals.map((x) => piece('approvals', x));
  if (Array.isArray(e.kept)) e.kept = e.kept.map((k) => ({ ...k, step: piece('steps', k.step) }));
  // A note of the export (version 1, draft): {"piece": name} is pieces.notes[name], the note in its compact form.
  if (Array.isArray(e.notes)) e.notes = e.notes.map((x) => piece('notes', x));
  // A step that was not sent: {"piece": name} is the signing input of that step piece (its compact JWS with no signature).
  if (Array.isArray(e.not_sent)) e.not_sent = e.not_sent.map((x) => { const jws = piece('steps', x); return jws === x || typeof jws !== 'string' ? jws : jws.split('.').slice(0, 2).join('.'); });
  return e;
}
