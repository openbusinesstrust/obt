/**
 * The cancel note (OBT Part 2, version 1, draft): a business's signed word that one of its Agent Permits is
 * cancelled; what a receiver remembers of the notes it took; and the path from a note to the check of the permit.
 * On the vectors of fixtures/cancel-vectors.json (test keys, thrown away). Nothing is mocked.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { webcrypto } from 'node:crypto';
import {
  checkCancelNote, cancelNoteDigestOf, makeCancelStore, CANCEL_CODES, CANCEL_MAX_AHEAD_S, CANCEL_NOTES_PER_BUSINESS, CANCEL_TYP,
  peekCancelNote, takeCancel, httpCancelAnswerOf, CANCEL_DOOR_CODES, CANCEL_FIELD,
} from '../src/cancel.mjs';
import { checkCancelGot, checkGot, CANCEL_GOT_CODES, GOT_TYP } from '../src/got.mjs';
import { DOOR_CANCEL } from '../src/door.mjs';
import type { CancelNoteTaken } from '../src/cancel.mjs';
import { checkPermit } from '../src/permit.mjs';
import { STATUS_LIST_MAX_LIFE_S } from '../src/index.mjs';
import { checkPermitClaims } from '../rules/permit-rules.mjs';
import { permitOptionsOf, readPermitVectors } from './vectorOptions.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
interface Signer { keyDigest: string; publicKey: { x: string; y: string } }
interface Vector { name: string; about: string; note: string; options: { now: string; signer: Signer | null; note_is?: unknown }; expect: { ok: boolean; code: string; from?: string; permit?: string; iat?: number; digest?: string } }
type GotSignerOf = Signer | { permitDigest: string; publicKey: { x: string; y: string }; subId: string; acts: string[] } | null;
interface GotVector { name: string; about: string; note: string; options: { cancel?: string; signer: GotSignerOf; sent_at?: number; answered_at?: number }; expect: { ok: boolean; code: string; note?: string; at?: number; complete?: boolean; notChecked?: string[] } }
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/cancel-vectors.json'), 'utf8')) as { vectors: Vector[]; got_vectors: GotVector[] };
const check = (v: Vector) => checkCancelNote(Object.hasOwn(v.options, 'note_is') ? v.options.note_is : v.note, { now: new Date(v.options.now), signer: v.options.signer });
const KEY = (n: number) => `obt-key:sha256:${String(n).padStart(43, 'A')}`;
const PERMIT = (n: number) => `obt-permit:sha256:${String(n).padStart(43, 'A')}`;
/** What checkCancelNote answers for a note that passed: the store takes nothing else. */
const checked = (from: string, permit: string, iat: number, n = 0): CancelNoteTaken => ({ ok: true, code: 'ok', from, permit, iat, digest: `sha256:${String(n).padStart(43, 'B')}` });

describe('🔴 a cancel note: each vector gets its answer', () => {
  it('each name once; every code of the check has a vector; the constants', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    expect([...new Set(file.vectors.map((v) => v.expect.code))].sort()).toEqual([...CANCEL_CODES].sort());
    expect([CANCEL_TYP, CANCEL_MAX_AHEAD_S, CANCEL_NOTES_PER_BUSINESS]).toEqual(['obt-cancel+jwt', 300, 64]);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const got = await check(v);
    if (v.expect.ok) expect(got, v.about).toEqual(v.expect);
    else {
      expect({ ok: got.ok, code: got.code }, v.about).toEqual(v.expect);
      expect(Object.keys(got).sort(), v.about).toEqual(['code', 'detail', 'ok']);
      expect((got as { detail: string }).detail.length).toBeGreaterThan(10);
    }
  });
  it('the name of a note is over its header and payload as sent: the same for each form of the signature', async () => {
    const v = file.vectors.find((x) => x.name === 'a cancel note')!;
    const [h, p, s] = v.note.split('.') as [string, string, string];
    expect(await cancelNoteDigestOf(v.note)).toBe(v.expect.digest);
    const sig = Buffer.from(s, 'base64url');
    const n = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551n;
    const other = Buffer.concat([sig.subarray(0, 32), Buffer.from((n - BigInt(`0x${sig.subarray(32).toString('hex')}`)).toString(16).padStart(64, '0'), 'hex')]);
    const again = await checkCancelNote(`${h}.${p}.${other.toString('base64url')}`, { now: new Date(v.options.now), signer: v.options.signer });
    expect(again).toEqual(v.expect); // the other valid form of the same signature: the same note, the same name
  });
  it('the check needs the time of the check: no clock of its own', async () => {
    const v = file.vectors[0]!;
    for (const now of [undefined, null, 1801483200, '2027-02-01T12:00:00Z', new Date(Number.NaN)]) await expect(checkCancelNote(v.note, { signer: v.options.signer, now: now as never })).rejects.toThrow(TypeError);
  });
  it('a signer that is not a Business Key as the checker holds one is no key', async () => {
    const v = file.vectors[0]!;
    const s = v.options.signer!;
    for (const signer of [undefined, null, 'key', [], { keyDigest: s.keyDigest }, { publicKey: s.publicKey }, { ...s, permitDigest: PERMIT(1) }, { keyDigest: 7, publicKey: s.publicKey }]) {
      expect((await checkCancelNote(v.note, { now: new Date(v.options.now), signer: signer as never })).code, JSON.stringify(signer)).toBe('no_key');
    }
  });
});

describe('🔒 what a receiver remembers of the cancel notes it took', () => {
  const A = KEY(1); const B = KEY(2);
  const LIFE = STATUS_LIST_MAX_LIFE_S;
  it('from the time it took the note: the same answer for the same note again; another note for the same permit has its own time, and the permit keeps the first', () => {
    let t = 10000;
    const store = makeCancelStore({ now: () => t });
    expect(store.cancelledAt(PERMIT(1), A)).toBe(null);
    expect(store.take(checked(A, PERMIT(1), 9990))).toEqual({ took: true, at: 10000, again: false, kept: true });
    t = 10500;
    expect(store.take(checked(A, PERMIT(1), 9990))).toEqual({ took: true, at: 10000, again: true, kept: true });
    expect(store.take(checked(A, PERMIT(1), 10400, 9))).toEqual({ took: true, at: 10500, again: false, kept: true }); // a later note: its own time (Part 11 OBT-TRM-7-25)
    t = 10600;
    expect(store.take(checked(A, PERMIT(1), 10400, 9))).toEqual({ took: true, at: 10500, again: true, kept: true }); // that note again: nothing moves
    expect([store.cancelledAt(PERMIT(1), A), store.size, LIFE]).toEqual([10000, 1, 7200]);
  });
  it('🔴 a later note for the same permit holds it one life of a list from its own take (Part 2 OBT-PMT-9.1-04): one note per permit, past the first one\'s life', () => {
    let t = 10000;
    const store = makeCancelStore({ now: () => t, perBusiness: 2 });
    expect(store.take(checked(A, PERMIT(1), 9990))).toEqual({ took: true, at: 10000, again: false, kept: true }); // held until 10000 + the life
    t = 10000 + LIFE - 400;
    expect(store.take(checked(A, PERMIT(1), t - 10, 9))).toEqual({ took: true, at: t, again: false, kept: true }); // the new note of 5.8-03, at its own time
    t = 10000 + LIFE + 100; // the first note's life has passed; the second's has not
    expect(store.take(checked(A, PERMIT(2), t - 10))).toEqual({ took: true, at: t, again: false, kept: true });
    expect(store.take(checked(A, PERMIT(3), t - 10))).toEqual({ took: false, code: 'busy' }); // no room is made of permit 1
    expect([store.cancelledAt(PERMIT(1), A), store.size]).toEqual([10000, 2]);
    // An old note for the permit changes nothing: once the second note's life has passed, permit 1 makes room.
    t = 10000 + 2 * LIFE;
    expect(store.take(checked(A, PERMIT(1), t - LIFE - 1, 8))).toEqual({ took: true, at: t, again: false, kept: false });
    expect(store.take(checked(A, PERMIT(4), t - 10))).toEqual({ took: true, at: t, again: false, kept: true });
    expect(store.cancelledAt(PERMIT(1), A)).toBe(null);
  });
  it('at most 8 notes of one permit still in force: a ninth is busy (Part 2 OBT-PMT-9.1-04), and each note taken keeps its own time', () => {
    let t = 10000;
    const store = makeCancelStore({ now: () => t });
    for (let n = 1; n <= 8; n += 1) { t = 10000 + n; expect(store.take(checked(A, PERMIT(1), 9990, n))).toEqual({ took: true, at: t, again: false, kept: true }); }
    t = 10100;
    expect(store.take(checked(A, PERMIT(1), 9990, 9))).toEqual({ took: false, code: 'busy' }); // a ninth in force
    expect(store.keptListsUsable(A)).toBe(false); // busy, as past the 64 permits
    expect(store.take(checked(A, PERMIT(1), 9990, 1))).toEqual({ took: true, at: 10001, again: true, kept: true }); // the first again: its own time
    expect([store.cancelledAt(PERMIT(1), A), store.size]).toEqual([10001, 1]);
    // Once those notes are no longer in force, a new note is taken.
    t = 9990 + LIFE;
    expect(store.take(checked(A, PERMIT(1), t - 10, 9))).toEqual({ took: true, at: t, again: false, kept: true });
  });
  it('🔴 a note counts for the permit of the business that signed it, and for no other: B cancels no permit of A', () => {
    const store = makeCancelStore({ now: () => 10000 });
    store.take(checked(B, PERMIT(1), 9990)); // B's note names the digest of a permit of A
    expect(store.cancelledAt(PERMIT(1), A)).toBe(null);
    expect(store.cancelledAt(PERMIT(1), B)).toBe(10000);
    expect(store.cancelledAt(PERMIT(2), B)).toBe(null);
    for (const bad of [undefined, null, 7, {}]) { expect(store.cancelledAt(bad as never, B)).toBe(null); expect(store.cancelledAt(PERMIT(1), bad as never)).toBe(null); }
  });
  it('🔴 an old note is taken and takes no room: someone who sends old notes of a business again spends none of its room', () => {
    const t = 100000;
    const store = makeCancelStore({ now: () => t });
    // 200 notes of A that are as old as the longest life of a list: no list from before them is in force any more.
    for (let i = 0; i < 200; i += 1) expect(store.take(checked(A, PERMIT(i), t - LIFE))).toEqual({ took: true, at: t, again: false, kept: false });
    expect([store.size, store.keptListsUsable(A), store.cancelledAt(PERMIT(0), A)]).toEqual([0, true, null]);
    // A's own cancel of now has all of A's room.
    expect(store.take(checked(A, PERMIT(999), t - 5))).toEqual({ took: true, at: t, again: false, kept: true });
    // One second younger than "old": it is held.
    expect(store.take(checked(A, PERMIT(1000), t - LIFE + 1))).toMatchObject({ took: true, kept: true });
  });
  it('the store never forgets a note on a read; it makes room only when a new note needs it, of notes whose time has passed', () => {
    let t = 10000;
    const store = makeCancelStore({ now: () => t, perBusiness: 2 });
    store.take(checked(A, PERMIT(1), 9990)); // held until 10000 + the life
    t = 11000;
    store.take(checked(A, PERMIT(2), 10990)); // held until 11000 + the life
    t = 10000 + LIFE + 50000; // long after: a read forgets nothing
    expect([store.cancelledAt(PERMIT(1), A), store.cancelledAt(PERMIT(2), A), store.size]).toEqual([10000, 11000, 2]);
    t = 10000 + LIFE; // the time of the first note has passed, the time of the second has not
    // A take that needs no room (another business has its own) makes none: the first note of A is still held.
    expect(store.take(checked(B, PERMIT(9), t - 10)).took).toBe(true);
    expect([store.cancelledAt(PERMIT(1), A), store.size]).toEqual([10000, 3]);
    expect(store.take(checked(A, PERMIT(3), t - 10))).toEqual({ took: true, at: t, again: false, kept: true });
    expect([store.cancelledAt(PERMIT(1), A), store.cancelledAt(PERMIT(2), A), store.size]).toEqual([null, 11000, 3]);
    // Two notes of A are held again: the next one has no room (the count of A went down by one, not to none).
    expect(store.take(checked(A, PERMIT(4), t - 5))).toEqual({ took: false, code: 'busy' });
    expect(store.size).toBe(3);
  });
  it('a note is held for the longest life of a list, from the later of its take and its own iat', () => {
    let t = 10000;
    const early = makeCancelStore({ now: () => t, perBusiness: 1 });
    early.take(checked(A, PERMIT(1), 9000)); // dated before the take: its time passes at 10000 + the life
    t = 10000 + LIFE - 1;
    expect(early.take(checked(A, PERMIT(2), t)).took).toBe(false);
    t = 10000 + LIFE;
    expect(early.take(checked(A, PERMIT(2), t)).took).toBe(true);
    t = 10000;
    const ahead = makeCancelStore({ now: () => t, perBusiness: 1 });
    ahead.take(checked(A, PERMIT(1), 10300)); // dated 300 seconds ahead (the room): a list signed just before it lives until 10300 + the life
    t = 10300 + LIFE - 1;
    expect(ahead.take(checked(A, PERMIT(2), t)).took).toBe(false);
    t = 10300 + LIFE;
    expect(ahead.take(checked(A, PERMIT(2), t)).took).toBe(true);
  });
  it('64 notes of one business; past it "busy": nothing is forgotten to make room, and its kept lists stop counting', () => {
    let t = 10000;
    const store = makeCancelStore({ now: () => t });
    for (let i = 0; i < CANCEL_NOTES_PER_BUSINESS; i += 1) expect(store.take(checked(A, PERMIT(i), 9990)).took).toBe(true);
    expect([store.keptListsUsable(A), store.size]).toEqual([true, 64]);
    t = 12000;
    expect(store.take(checked(A, PERMIT(64), 11990))).toEqual({ took: false, code: 'busy' });
    expect([store.keptListsUsable(A), store.keptListsUsable(B), store.cancelledAt(PERMIT(64), A), store.cancelledAt(PERMIT(0), A), store.size]).toEqual([false, true, null, 10000, 64]);
    // A note that it holds is still answered, and another business is not held back.
    expect(store.take(checked(A, PERMIT(3), 9990))).toEqual({ took: true, at: 10000, again: true, kept: true });
    expect(store.take(checked(B, PERMIT(64), 11990))).toEqual({ took: true, at: 12000, again: false, kept: true });
    // A second "busy" moves the end: the kept lists count again one life of a list after the LAST one.
    t = 13000;
    expect(store.take(checked(A, PERMIT(65), 12990)).took).toBe(false);
    t = 12000 + LIFE;
    expect(store.keptListsUsable(A)).toBe(false);
    t = 13000 + LIFE - 1;
    expect(store.keptListsUsable(A)).toBe(false);
    t = 13000 + LIFE;
    expect(store.keptListsUsable(A)).toBe(true);
    // And by then the first notes' time has passed: there is room again.
    expect(store.take(checked(A, PERMIT(66), t - 5))).toEqual({ took: true, at: t, again: false, kept: true });
  });
  it('a bound for all businesses together; when even the table of "busy" is full, the kept lists of every business stop counting', () => {
    let t = 10000;
    const store = makeCancelStore({ now: () => t, max: 2 });
    expect(store.take(checked(KEY(1), PERMIT(1), 9990)).took).toBe(true);
    expect(store.take(checked(KEY(2), PERMIT(1), 9990)).took).toBe(true);
    expect(store.take(checked(KEY(3), PERMIT(1), 9990))).toEqual({ took: false, code: 'busy' });
    expect([store.keptListsUsable(KEY(3)), store.keptListsUsable(KEY(1)), store.keptListsUsable(KEY(4))]).toEqual([false, true, true]);
    expect(store.take(checked(KEY(4), PERMIT(1), 9990)).took).toBe(false);
    expect(store.keptListsUsable(KEY(1))).toBe(true); // two businesses are "busy": the table of 2 is full
    expect(store.take(checked(KEY(5), PERMIT(1), 9990)).took).toBe(false);
    expect([1, 2, 5, 6].map((n) => store.keptListsUsable(KEY(n)))).toEqual([false, false, false, false]);
    t = 10000 + LIFE;
    expect([1, 3, 5].map((n) => store.keptListsUsable(KEY(n)))).toEqual([true, true, true]);
    // The table of "busy" forgets the ones whose time has passed: a new "busy" is again for its own business only.
    expect(store.take(checked(KEY(6), PERMIT(1), t - 5)).took).toBe(true);
    expect(store.take(checked(KEY(7), PERMIT(1), t - 5)).took).toBe(true);
    expect(store.take(checked(KEY(8), PERMIT(1), t - 5)).took).toBe(false);
    expect([1, 6, 8].map((n) => store.keptListsUsable(KEY(n)))).toEqual([true, true, false]);
  });
  it('the clock is the receiver\'s own: each time is the reading of that second, and a reading that is no NumericDate is an error', () => {
    let t: unknown = 50000;
    const store = makeCancelStore({ now: () => t as number });
    store.take(checked(A, PERMIT(1), 49990));
    t = 40000; // the clock was set back: the store compares no two readings on a read, so the first note still counts
    expect(store.take(checked(A, PERMIT(2), 39990))).toEqual({ took: true, at: 40000, again: false, kept: true });
    expect([store.cancelledAt(PERMIT(1), A), store.cancelledAt(PERMIT(2), A)]).toEqual([50000, 40000]);
    for (const bad of [1.5, -1, '5', Number.NaN, 253402300800, null]) {
      t = bad;
      expect(() => store.take(checked(A, PERMIT(3), 39990)), String(bad)).toThrow(TypeError);
      expect(() => store.keptListsUsable(A), String(bad)).toThrow(TypeError);
    }
    for (const o of [{ perBusiness: 0 }, { max: 0 }, { keepFor: 0 }, { perBusiness: 1.5 }, { max: '2' }, { now: 1000 }]) expect(() => makeCancelStore(o as never), JSON.stringify(o)).toThrow(TypeError);
  });
  it('the store takes the answer of a note that passed, and nothing else', () => {
    const store = makeCancelStore({ now: () => 10000 });
    const good = checked(A, PERMIT(1), 9990);
    for (const bad of [undefined, null, 'note', { ok: false, code: 'bad_signature', detail: 'x' }, { ...good, ok: 'true' }, { ...good, from: 'A' }, { ...good, from: `${A} ` }, { ...good, permit: A }, { ...good, permit: `${PERMIT(1)}A` }, { ...good, iat: 9990.5 }, { ...good, digest: 'sha256:short' }]) {
      expect(() => store.take(bad as never), JSON.stringify(bad)).toThrow(TypeError);
    }
    expect(store.size).toBe(0);
  });
});

describe('🔒 from a cancel note to the check of the permit', () => {
  const permits = readPermitVectors() as {
    vectors: Array<{ name: string; permit: string; options: { now: string; status_lists: Record<string, string> }; expect: { permit_digest: string } }>;
    cancel_example: { permit: string; note: string; signer: Signer; note_of_another_business: string; signer_of_the_other: Signer };
  };
  const ex = permits.cancel_example;
  const v = permits.vectors.find((x) => x.name === ex.permit)!;
  const now = new Date(v.options.now);
  const t = Math.floor(now.getTime() / 1000);
  const run = async (store: ReturnType<typeof makeCancelStore>) => {
    const fetched: Array<string | null> = [];
    const r = await checkPermit(v.permit, { ...permitOptionsOf(v.options, checkPermitClaims, fetched), cancelledAt: store.cancelledAt });
    return { verdict: r.verdict, status: r.steps.find((s) => s.id === 'status')!.code, lists: fetched.length };
  };
  /** The answer of a note that passed, for a store. */
  const passed = async (note: string, signer: Signer) => {
    const r = await checkCancelNote(note, { now, signer });
    if (!r.ok) throw new Error(`the note did not pass: ${r.code}`);
    return r;
  };
  it('the business\'s own note: checked, taken, and the permit is refused from then on, with no list read', async () => {
    const store = makeCancelStore({ now: () => t - 10 });
    expect(await run(store)).toEqual({ verdict: 'valid', status: 'ok', lists: 1 }); // no note yet: the list decides
    const note = await passed(ex.note, ex.signer);
    expect([note.permit, note.from]).toEqual([v.expect.permit_digest, ex.signer.keyDigest]);
    expect(store.take(note)).toEqual({ took: true, at: t - 10, again: false, kept: true });
    expect(await run(store)).toEqual({ verdict: 'do_not_rely', status: 'permit_cancelled', lists: 0 });
  });
  it('🔴 two clocks that differ: a note that the store holds counts, whatever time the store wrote for it', async () => {
    // The store read a clock that is an hour ahead of the clock of the check (set back since, or another machine).
    const ahead = makeCancelStore({ now: () => t + 3600 });
    expect(ahead.take(await passed(ex.note, ex.signer))).toEqual({ took: true, at: t + 3600, again: false, kept: true });
    expect(await run(ahead)).toEqual({ verdict: 'do_not_rely', status: 'permit_cancelled', lists: 0 });
    // And a store that read a clock far behind.
    const behind = makeCancelStore({ now: () => t - 86400 });
    behind.take(await passed(ex.note, ex.signer));
    expect(await run(behind)).toEqual({ verdict: 'do_not_rely', status: 'permit_cancelled', lists: 0 });
  });
  it('🔴 the note of another business for the same permit digest: taken as that business\'s note, and it cancels nothing', async () => {
    const store = makeCancelStore({ now: () => t - 10 });
    // With the key of the permit's business the note does not pass: it names the other business.
    expect((await checkCancelNote(ex.note_of_another_business, { now, signer: ex.signer })).code).toBe('wrong_key');
    expect(store.take(await passed(ex.note_of_another_business, ex.signer_of_the_other)).took).toBe(true);
    expect(await run(store)).toEqual({ verdict: 'valid', status: 'ok', lists: 1 });
  });
  it('the hook of checkPermit: a function that gives a NumericDate or nothing; any date counts', async () => {
    const base = permitOptionsOf(v.options, checkPermitClaims);
    for (const hook of [() => null, () => undefined, async () => null]) expect((await checkPermit(v.permit, { ...base, cancelledAt: hook })).verdict).toBe('valid');
    for (const hook of [async () => t, () => t - 86400, () => t + 86400, () => 0]) {
      const r = await checkPermit(v.permit, { ...base, cancelledAt: hook });
      expect([r.verdict, r.status, r.steps.find((s) => s.id === 'status')]).toMatchObject(['do_not_rely', 'invalid', { ok: false, code: 'permit_cancelled' }]);
    }
    for (const hook of [() => 't', () => 1.5, () => -1, () => true, 1000, 'at']) await expect(checkPermit(v.permit, { ...base, cancelledAt: hook as never })).rejects.toThrow(TypeError);
    // The hook is asked with the permit's digest and the business that the permit is of.
    const asked: unknown[][] = [];
    await checkPermit(v.permit, { ...base, cancelledAt: (...args: unknown[]) => { asked.push(args); return null; } });
    expect(asked).toEqual([[v.expect.permit_digest, ex.signer.keyDigest]]);
  });
});

describe('🔴 the receiver\'s signed word for a cancel note: a got note with `note` in the place of `got`', () => {
  const checkOf = (v: GotVector) => checkCancelGot(v.note, { cancel: v.options.cancel, signer: (v.options.signer ?? undefined) as never, sentAt: v.options.sent_at, answeredAt: v.options.answered_at });
  it('each name once; every code of the check has a vector', () => {
    expect(new Set(file.got_vectors.map((v) => v.name)).size).toBe(file.got_vectors.length);
    expect([...new Set(file.got_vectors.map((v) => v.expect.code))].sort()).toEqual(Object.keys(CANCEL_GOT_CODES).filter((c) => !['not_compact', 'bad_base64url', 'not_json'].includes(c)).sort());
  });
  it.each(file.got_vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const got = await checkOf(v);
    if (v.expect.ok) expect(got, v.about).toEqual(v.expect);
    else {
      expect({ ok: got.ok, code: got.code }, v.about).toEqual(v.expect);
      expect((got as { rule: string }).rule, v.about).toBe(CANCEL_GOT_CODES[v.expect.code as keyof typeof CANCEL_GOT_CODES]);
    }
  });
  it('a note that is no compact text is refused by its form, as any note of clause 7', async () => {
    const v = file.got_vectors[0]!;
    for (const [bad, code] of [[null, 'not_compact'], ['a.b', 'not_compact'], [`${v.note} `, 'bad_base64url'], [`${Buffer.from('{}').toString('base64url')}.e30x.AAAA`, 'not_json']] as const) {
      expect((await checkCancelGot(bad, { cancel: v.options.cancel, signer: v.options.signer as never })).code, String(bad)).toBe(code);
    }
  });
  it('exactly one of the two: the check of a step\'s got note refuses the word for a cancel note, and the other way', async () => {
    const v = file.got_vectors[0]!;
    // The word for a cancel note has `note` and no `got`: as a step's got note it is not in its form, whatever step is held.
    expect((await checkGot(v.note, { step: v.options.cancel, signer: v.options.signer as never })).code).toBe('bad_payload');
    const both = file.got_vectors.find((x) => x.name === 'a got note with got and note')!;
    expect((await checkGot(both.note, { step: both.options.cancel, signer: both.options.signer as never })).code).toBe('bad_payload');
    expect((await checkOf(both)).code).toBe('bad_payload');
  });
});

// The receiver's own signer is its own software: a key made here signs its word.
const keys = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const jwk = await webcrypto.subtle.exportKey('jwk', keys.publicKey) as { x: string; y: string };

describe('🔒 the door: a receiver\'s whole word on one cancel note', () => {
  const OWN = KEY(77);
  const receiver = { keyDigest: OWN, publicKey: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y } };
  const b64u = (v: unknown) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');
  // The receiver's own signer. A got note has every member in `obt` (Part 0, the naming rule); `flat`: as before the rule.
  const signGot = async (values: Record<string, unknown>, typ: string = GOT_TYP, flat = false) => {
    const input = `${b64u({ alg: 'ES256', typ })}.${b64u(flat ? values : { obt: values })}`;
    return `${input}.${Buffer.from(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, new TextEncoder().encode(input))).toString('base64url')}`;
  };
  const good = file.vectors.find((v) => v.name === 'a cancel note')!;
  const now = new Date(good.options.now);
  const T = Math.floor(now.getTime() / 1000);
  const door = (v: Vector, store = makeCancelStore({ now: () => T }), more: object = {}) => {
    const asked: string[] = [];
    const result = takeCancel(Object.hasOwn(v.options, 'note_is') ? v.options.note_is : v.note, {
      now: new Date(v.options.now), takes: true, own: OWN, store, signGot,
      keyOf: async (from: string) => { asked.push(from); return v.options.signer; },
      ...more,
    } as never);
    return { result, asked, store };
  };

  it('the constants: the field, the value of takes.kinds, each code with its word', () => {
    expect([CANCEL_FIELD, DOOR_CANCEL]).toEqual(['OBT-Cancel', 'cancel']);
    expect(CANCEL_DOOR_CODES).toEqual({ ok: null, not_taken: 'final', not_compact: 'final', bad_base64url: 'final', not_json: 'final', bad_header: 'final', bad_payload: 'final', not_verified: 'final', not_yet: 'again', busy: 'again' });
  });
  it('🔴 a further note for the same permit (Part 2 OBT-PMT-5.8-03): its word states the time of its own take, so the note checks at that time (Part 11 OBT-TRM-7-25)', async () => {
    const biz = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const bj = await webcrypto.subtle.exportKey('jwk', biz.publicKey) as { x: string; y: string };
    const FROM = KEY(55); const PERM = PERMIT(55);
    const signer = { keyDigest: FROM, publicKey: { kty: 'EC', crv: 'P-256', x: bj.x, y: bj.y } };
    const noteAt = async (iat: number) => {
      const input = `${b64u({ alg: 'ES256', typ: CANCEL_TYP })}.${b64u({ iat, obt: { from: FROM, permit: PERM } })}`;
      return `${input}.${Buffer.from(await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, biz.privateKey, new TextEncoder().encode(input))).toString('base64url')}`;
    };
    let t = T;
    const store = makeCancelStore({ now: () => t });
    const take = (note: string) => takeCancel(note, { now: new Date(t * 1000), takes: true, own: OWN, store, signGot, keyOf: async () => signer } as never);
    const n1 = await noteAt(T - 5);
    const r1 = await take(n1);
    t = T + STATUS_LIST_MAX_LIFE_S - 600; // the business signs a new note before the last one is too old
    const n2 = await noteAt(t);
    const r2 = await take(n2);
    if (!r1.ok || !r2.ok) throw new Error('refused');
    expect([r1.at, r2.at, r2.again]).toEqual([T, t, false]);
    expect(store.cancelledAt(PERM, FROM)).toBe(T); // the permit is refused from the first note
    // The word for the second note: its time is that of its take, so the note is no note "not yet" at that time.
    expect(await checkCancelGot(r2.got, { cancel: n2, signer: receiver as never, sentAt: t - 1, answeredAt: t + 1 })).toMatchObject({ ok: true, at: t });
    expect((await checkCancelNote(n2, { now: new Date(r2.at * 1000), signer })).ok).toBe(true);
    // The same note again, later: nothing moves (Part 4 OBT-PRS-5.1-10).
    t += 60;
    const r3 = await take(n2);
    if (!r3.ok) throw new Error('refused');
    expect([r3.at, r3.again]).toEqual([r2.at, true]);
  });
  it('a note that passes: the store holds it, and the business can check the receiver\'s signed word', async () => {
    const { result, asked, store } = door(good);
    const r = await result;
    if (!r.ok) throw new Error(r.code);
    expect({ ...r, got: null }).toEqual({ ok: true, code: 'ok', got: null, at: T, again: false, kept: true, from: good.expect.from, permit: good.expect.permit });
    expect(asked).toEqual([good.expect.from]);
    expect(store.cancelledAt(good.expect.permit!, good.expect.from!)).toBe(T);
    // The business that sent the note checks the word: it names the note, the receiver signed it, at a time of the call.
    expect(await checkCancelGot(r.got, { cancel: good.note, signer: receiver as never, sentAt: T - 1, answeredAt: T + 1 }))
      .toEqual({ ok: true, code: 'ok', note: good.expect.digest, at: T, complete: true, notChecked: [] });
    expect(httpCancelAnswerOf(r)).toEqual({ status: 200, fields: [['OBT-Got', r.got]] });
    // The same note again, later: the same time, and a word for the same time.
    let t = T + 500;
    const later = makeCancelStore({ now: () => t });
    const first = await door(good, later).result;
    t = T + 900;
    const again = await door(good, later).result;
    if (!first.ok || !again.ok) throw new Error('refused');
    expect([first.at, again.at, again.again, again.kept]).toEqual([T + 500, T + 500, true, true]);
    // The word names the time of the FIRST take (the store's), not the time of this call.
    expect(await checkCancelGot(again.got, { cancel: good.note, signer: receiver as never })).toMatchObject({ ok: true, at: T + 500 });
  });
  it('🔴 every vector of the note at the door: its form\'s own code; ONE answer for no key, a wrong key and a bad signature', async () => {
    const want = (code: string) => (['no_key', 'wrong_key', 'bad_signature'].includes(code) ? 'not_verified' : code);
    for (const v of file.vectors) {
      const { result, asked } = door(v);
      const r = await result;
      expect([r.ok, r.code], v.name).toEqual([v.expect.ok, want(v.expect.code)]);
      if (!r.ok) {
        expect([r.word, Object.keys(r).sort()], v.name).toEqual([CANCEL_DOOR_CODES[r.code], ['code', 'detail', 'ok', 'word']]);
        expect(httpCancelAnswerOf(r), v.name).toEqual({ status: 422, fields: [['OBT-Problem', `${r.code};${r.word}`]] });
      }
      // The key is looked for only when the note is in its form, and then for the business that the note names.
      const peek = peekCancelNote(Object.hasOwn(v.options, 'note_is') ? v.options.note_is : v.note);
      expect(asked, v.name).toEqual(peek.ok ? [peek.from] : []);
    }
    // The three cases give one answer, letter for letter: nobody learns from it whose key the door holds.
    const answers = await Promise.all(['the receiver holds no Business Key of that business', 'the receiver holds the Business Key of another business', 'a note of another business that names this business in from']
      .map((name) => door(file.vectors.find((v) => v.name === name)!).result));
    expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
  });
  it('a door whose file names no cancel takes none; a note of the receiver\'s own business is not for its door', async () => {
    const off = door(good, undefined, { takes: false });
    expect([await off.result, off.asked]).toMatchObject([{ ok: false, code: 'not_taken', word: 'final' }, []]);
    const own = door(good, undefined, { own: good.expect.from });
    expect([await own.result, own.asked, own.store.size]).toMatchObject([{ ok: false, code: 'not_verified', word: 'final' }, [], 0]);
  });
  it('no room: "busy", to send again; nothing is signed', async () => {
    const store = makeCancelStore({ now: () => T, perBusiness: 1 });
    store.take(checked(good.expect.from!, PERMIT(5), T - 5));
    let signed = 0;
    const r = await door(good, store, { signGot: async (v: Record<string, unknown>) => { signed += 1; return signGot(v); } }).result;
    expect([r.ok, r.code, !r.ok && r.word, signed, store.keptListsUsable(good.expect.from!)]).toEqual([false, 'busy', 'again', 0, false]);
  });
  it('an old note is taken and answered, and it takes no room', async () => {
    const old = file.vectors.find((v) => v.name === 'a note of ten years ago')!;
    const { result, store } = door(old);
    const r = await result;
    expect([r.ok, r.ok && r.kept, r.ok && r.at, store.size]).toEqual([true, false, T, 0]);
    if (r.ok) expect((await checkCancelGot(r.got, { cancel: old.note, signer: receiver as never })).ok).toBe(true);
  });
  it('the receiver\'s own parts: a signer that gives another word than the one asked for, and options that are not there', async () => {
    const wrong: Array<(v: Record<string, unknown>) => Promise<unknown>> = [
      async (v) => signGot({ ...v, at: (v.at as number) + 1 }), async (v) => signGot({ ...v, note: `sha256:${'A'.repeat(43)}` }), async (v) => signGot({ ...v, to: OWN }), async (v) => signGot({ ...v, from: KEY(5) }),
      async (v) => signGot({ ...v, got: v.note }), async (v) => signGot(v, 'obt-refused+jwt'), async () => 'no note', async () => null,
      // A signer that gives the word in the form of before the naming rule: its members at the top level.
      async (v) => signGot(v, GOT_TYP, true),
    ];
    for (const sign of wrong) await expect(door(good, undefined, { signGot: sign }).result).rejects.toThrow(TypeError);
    for (const bad of [{ now: T }, { takes: undefined }, { takes: 'yes' }, { own: 'me' }, { keyOf: null }, { signGot: 'sign' }, { store: {} }, { store: null }]) await expect(door(good, undefined, bad).result, JSON.stringify(bad)).rejects.toThrow(TypeError);
    for (const bad of [null, {}, { code: 'ok' }]) expect(() => httpCancelAnswerOf(bad as never)).toThrow(TypeError);
  });
});
