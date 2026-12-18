/**
 * The replay of a mandate export (OBT Part 2 clause 11.3; Part 6 clause 6.10, OBT-CHK-6.10-02), on its vectors:
 * fixtures/mandate-replay-vectors.json. The vectors were written from the spec's text; the runner is
 * test/mandateRunners.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { replayMandate, REPLAY_STEP_CODES, REPLAY_EXPORT_CODES, REPLAY_RESTS, REPLAY_NOTES_PER_STEP } from '../src/mandateReplay.mjs';
import * as rules from '../rules/mandate-rules.mjs';
import { exportOf, runReplayVector } from './mandateRunners.mjs';
import type { ReplayVector } from './mandateRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/mandate-replay-vectors.json'), 'utf8')) as { format: string; vectors: ReplayVector[] };

describe('🔴 OBT-PMT-11.3-08 to 11.3-10 and 11.3-12: each replay vector gets its verdict and the code of each signed step', () => {
  it('the file is the v0 format, each name once, every code of the replay reached', () => {
    expect(file.format).toBe('obt-mandate-replay-vectors/v0');
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const stepCodes = new Set(file.vectors.flatMap((v) => (v.expect.steps ?? []).map((s) => s.code)));
    for (const code of REPLAY_STEP_CODES) expect(stepCodes, code).toContain(code);
    for (const code of stepCodes) expect(REPLAY_STEP_CODES, code).toContain(code);
    const verdicts = new Set(file.vectors.map((v) => v.expect.verdict));
    for (const code of REPLAY_EXPORT_CODES) expect(verdicts, code).toContain(code);
    for (const verdict of ['ok', 'not_checked', 'breach']) expect(verdicts, verdict).toContain(verdict);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const { got, expected } = await runReplayVector(v, file);
    expect(got, v.about).toEqual(expected);
  });
});

describe('🔒 what a step rests on (version 1, draft): the other side\'s note in the export, or the business\'s own word', () => {
  type Rests = { on: string; why?: string };
  type Export = Record<string, unknown> & { notes?: string[] };
  const isExport = (e: unknown): e is Export => e !== null && typeof e === 'object' && !Array.isArray(e);
  const withRests = file.vectors.filter((v) => v.expect.rests !== undefined);
  const named = (start: string): ReplayVector => { const v = file.vectors.find((x) => x.name.startsWith(start)); if (!v) throw new Error(`no vector ${start}`); return v; };
  const twoSteps = (): Export => { const e = exportOf(named('rests: no note is given'), file); if (!isExport(e)) throw new Error('no export'); return e; };
  it('the vectors reach each thing that a step may rest on, each reason for the business\'s own word, and each problem of a note', () => {
    expect([...REPLAY_RESTS]).toEqual(['got_note', 'refusal_note', 'own_word']);
    const rests = withRests.flatMap((v) => v.expect.rests as Rests[]);
    expect([...new Set(rests.map((r) => r.on))].sort()).toEqual([...REPLAY_RESTS].sort());
    expect([...new Set(rests.filter((r) => r.on === 'own_word').map((r) => r.why))].sort()).toEqual(['no_note', 'note_not_checked', 'note_refused']);
    const problems = new Set(withRests.flatMap((v) => (v.expect.note_problems ?? []).map((p) => p.code)));
    for (const code of ['no_signer', 'bad_signature', 'wrong_parties', 'signer_ended', 'before_send', 'no_such_step', 'not_a_note', 'note_twice', 'too_many_notes', 'bad_payload', 'bad_header', 'bad_code']) expect(problems, code).toContain(code);
    // The two notes of one step: each way that Part 11 7-19 decides has a vector.
    const words = new Set(rests.filter((r) => r.on === 'refusal_note').map((r) => (r as Rests & { word: string }).word));
    expect([...words].sort()).toEqual(['again', 'final']);
    // A total says whether it is complete, and both values have a vector.
    const complete = new Set(withRests.flatMap((v) => (v.expect.totals ?? []).flatMap((t) => t.totals.map((x) => x.complete))));
    expect([...complete].sort()).toEqual([false, true]);
    expect(withRests.some((v) => v.expect.totals !== undefined)).toBe(true);
  });
  it('🔴 a note changes no code and no verdict: each vector with notes in its export gives the same steps and verdict with none', async () => {
    let seen = 0;
    for (const v of withRests) {
      const e = exportOf(v, file);
      if (!isExport(e) || e.notes === undefined) continue;
      seen += 1;
      const withNotes = await runReplayVector(v, file);
      const { notes: _notes, ...bare } = e;
      const { export: _export, signers: _signers, ...rest } = v;
      const without = await runReplayVector({ ...rest, export_raw: bare, expect: { verdict: v.expect.verdict, steps: v.expect.steps } } as ReplayVector, file);
      expect([withNotes.got.verdict, withNotes.got.steps], v.name).toEqual([without.got.verdict, without.got.steps]);
    }
    expect(seen).toBeGreaterThanOrEqual(16);
  });
  it('with no note in the export, every step of every vector rests on the business\'s own word, and the sums add up', async () => {
    for (const v of file.vectors.filter((x) => !('no_rules' in x))) {
      const e = exportOf(v, file);
      if (isExport(e) && e.notes !== undefined) continue;
      const r = await replayMandate(e, { rules });
      const steps = new Set(r.steps.map((s) => s.step)).size;
      expect(r.rests, v.name).toEqual({ steps, gotNote: 0, refusalNote: 0, ownWord: steps });
      expect(r.notes, v.name).toEqual({ given: 0, problems: [] });
      for (const s of r.steps) expect(s.rests, v.name).toEqual({ on: 'own_word', why: 'no_note' });
      for (const s of r.steps) for (const t of s.totals ?? []) expect(t.gotNote + t.refusalNote + t.ownWord, v.name).toBe(t.steps);
    }
  });
  it('🔴 one path: the replay takes the notes from the export and has no option for them (11.3-08)', async () => {
    const e = twoSteps();
    for (const notes of [[], ['e30.e30.e30'], null, 'a note']) await expect(replayMandate(e, { rules, notes } as never)).rejects.toThrow(/there is no notes option/);
    for (const signerOf of [null, 'key', {}]) await expect(replayMandate(e, { rules, signerOf: signerOf as never })).rejects.toThrow(/signerOf gives the key or the permit/);
  });
  it('what a note of the export holds never makes an error, and the reader\'s hook is asked only for a note of a step', async () => {
    const odd = ['e30.e30.e30', 'e30.eyJnb3QiOjd9.e30', 'AAAA.AAAA.AAAA', '_-_.-_-.___', 'e30.bnVsbA.e30', 'e30.W10.e30', `e30.${'A'.repeat(65536 - 8)}.e30`];
    expect(odd[6]!.length).toBe(65536);
    const r = await replayMandate({ ...twoSteps(), notes: odd }, { rules, signerOf: () => { throw new Error('not asked'); } });
    expect([r.verdict, r.notes.given, r.notes.problems.map((p) => p.code)]).toEqual(['ok', 7, Array(7).fill('not_a_note')]);
    // A reader that holds no key for a note in its form: the hook says so, and the note backs nothing.
    const none = await replayMandate(exportOf(named('rests: the seller\'s got note for each step'), file), { rules, signerOf: async () => null });
    expect(none.steps.map((s) => s.rests)).toEqual([{ on: 'own_word', why: 'note_not_checked' }, { on: 'own_word', why: 'note_not_checked' }]);
    expect(none.notes.problems.map((p) => p.code)).toEqual(['no_signer', 'no_signer']);
  });
  it('the bounds of the export\'s notes: 65 536 notes of 65 536 characters each, and no more', async () => {
    const e = twoSteps();
    const long = await replayMandate({ ...e, notes: [`e30.${'A'.repeat(65536 - 7)}.e30`] }, { rules });
    expect(long.verdict).toBe('bad_export');
    const many = await replayMandate({ ...e, notes: Array(65537).fill('e30.e30.e30') }, { rules });
    expect(many.verdict).toBe('bad_export');
    const most = await replayMandate({ ...e, notes: Array(65536).fill('e30.e30.e30') }, { rules });
    expect([most.verdict, most.notes.given, most.notes.problems.length]).toEqual(['ok', 65536, 65536]);
  });
  it('an export that is not read has no step, and so nothing rests on anything', async () => {
    const r = await replayMandate({ type: 'another', notes: ['e30.e30.e30'] }, { rules });
    expect([r.verdict, r.steps, r.rests, r.notes]).toEqual(['bad_export', [], { steps: 0, gotNote: 0, refusalNote: 0, ownWord: 0 }, { given: 0, problems: [] }]);
  });
});

describe('🔒 what a step rests on: the work that an export can ask for is bounded, and the reader\'s hook', () => {
  type Signers = Record<string, { keyDigest: string; publicKey: JsonWebKey; exp: number }>;
  const signers = (file as unknown as { signers: Signers }).signers;
  const named = (start: string): ReplayVector => { const v = file.vectors.find((x) => x.name.startsWith(start)); if (!v) throw new Error(`no vector ${start}`); return v; };
  /** A reader that holds every key of the file, and counts each call of its hook. */
  const reader = () => { const calls: Array<[unknown, number]> = []; return { calls, signerOf: (p: Record<string, unknown>, at: number) => { calls.push([p.from, at]); return signers[p.from as string]; } }; };
  it('at most 8 notes are read for one step', () => {
    expect(REPLAY_NOTES_PER_STEP).toBe(8);
  });
  it('🔴 the hook is asked once for each signer and time, also for two notes and for notes that do not verify', async () => {
    // A got note and a refusal note of one signer that state one time: one call.
    const two = reader();
    const r = await replayMandate(exportOf(named('rests: a got note and a refusal note of the seller for one step'), file), { rules, signerOf: two.signerOf });
    expect([r.notes.given, two.calls.length]).toEqual([2, 1]);
    // Nine notes of one signer with nine times: eight calls, one for each note that is read.
    const nine = reader();
    await replayMandate(exportOf(named('rests: nine got notes for one step: eight are read'), file), { rules, signerOf: nine.signerOf });
    expect(nine.calls.length).toBe(8);
    expect(new Set(nine.calls.map(([, at]) => at)).size).toBe(8);
    // Eight notes that do not verify, and a ninth: eight calls, and the ninth note costs none.
    const junk = reader();
    await replayMandate(exportOf(named('rests: eight notes that do not verify, then the seller\'s own note'), file), { rules, signerOf: junk.signerOf });
    expect(junk.calls.length).toBe(8);
  });
  it('🔴 the hook is not asked for a note with other parties, for a note of no step, for a copy, or for a text that is no note', async () => {
    for (const start of ['rests: a got note from a business that the step was not sent to', 'rests: notes that back no step of the business', 'rests: a text that is no note, twice']) {
      const x = reader();
      await replayMandate(exportOf(named(start), file), { rules, signerOf: x.signerOf });
      expect(x.calls, start).toEqual([]);
    }
    const copy = reader();
    await replayMandate(exportOf(named('rests: the same note twice in the export'), file), { rules, signerOf: copy.signerOf });
    expect(copy.calls.length).toBe(2); // one for each of the two notes that are read; none for the copy
  });
  it('🔴 the hook sees only a payload in its form: a note that is not in its form costs no call', async () => {
    // A hook that trusts the shape of what it gets (as a reader may write one) never fails on what an export holds.
    const trusting = () => { const calls: number[] = []; return { calls, signerOf: (p: Record<string, unknown>, at: number) => { calls.push(at); const permit = p.permit as string | undefined; return permit === undefined ? signers[(p.from as string).slice(0)] : signers[permit.slice(0)]; } }; };
    for (const start of ['rests: notes that are not in their form, and the reader holds the seller\'s key']) {
      const x = trusting();
      const r = await replayMandate(exportOf(named(start), file), { rules, signerOf: x.signerOf });
      expect([x.calls, r.notes.problems.map((q) => q.code)], start).toEqual([[], ['bad_payload', 'bad_payload', 'bad_payload', 'bad_header', 'bad_code']]);
    }
    // Over every vector with notes: each call gets a key digest, a permit digest or none, and a time that is a whole number.
    for (const v of file.vectors.filter((x) => x.expect.rests !== undefined)) {
      const seen: Array<[unknown, unknown, unknown]> = [];
      await replayMandate(exportOf(v, file), { rules, signerOf: (q: Record<string, unknown>, at: number) => { seen.push([q.from, q.permit, at]); return signers[q.from as string]; } });
      for (const [from, permit, at] of seen) expect([typeof from === 'string' && /^obt-key:sha256:[A-Za-z0-9_-]{43}$/.test(from), permit === undefined || (typeof permit === 'string' && /^obt-permit:sha256:[A-Za-z0-9_-]{43}$/.test(permit)), Number.isSafeInteger(at)], v.name).toEqual([true, true, true]);
    }
  });
  it('🔴 a hook that fails is the reader\'s own error: the replay does not hide it', async () => {
    await expect(replayMandate(exportOf(named('rests: the seller\'s got note for each step'), file), { rules, signerOf: () => { throw new Error('the reader\'s store is down'); } })).rejects.toThrow('the reader\'s store is down');
  });
  it('no step that is not checked has a total, and every total says whether it is complete', async () => {
    for (const v of file.vectors.filter((x) => !('no_rules' in x))) {
      const r = await replayMandate(exportOf(v, file), { rules });
      for (const s of r.steps) {
        if (s.code === 'not_checked') expect(s.totals, v.name).toBeUndefined();
        for (const t of s.totals ?? []) expect([typeof t.complete, t.gotNote + t.refusalNote + t.ownWord], v.name).toEqual(['boolean', t.steps]);
      }
    }
  });
  it('the codes and the verdict are the export\'s alone: a reader with every key and a reader with none read the same ones', async () => {
    for (const v of file.vectors.filter((x) => x.expect.rests !== undefined)) {
      const e = exportOf(v, file);
      const [withKeys, withNone] = [await replayMandate(e, { rules, signerOf: reader().signerOf }), await replayMandate(e, { rules })];
      expect([withKeys.verdict, withKeys.steps.map((s) => [s.step, s.code])], v.name).toEqual([withNone.verdict, withNone.steps.map((s) => [s.step, s.code])]);
    }
  });
});
