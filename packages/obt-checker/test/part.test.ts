/**
 * The check of the parts of a delivery (OBT Part 11 clause 8.8, row 9-13) on its vectors (fixtures/part-vectors.json:
 * part notes signed with test keys whose private keys were thrown away; what stands for a Business Key and for the
 * check of the `deliver` there is in the file's `stand_ins`), and on its two real seams: checkStep -> checkParts (the
 * `deliver` of Annex A.8, fixtures/step-vectors.json) and checkKey -> checkParts (one part note signed with the holder
 * key of the example Business Key, fixtures/part-real-key.json, and every key of fixtures/key-vectors.json).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { webcrypto } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { checkParts, partDigestOf, shownDigestOf, forDigestOf, PART_CODES, PART_TYP, PARTS_FILE_MEDIA_TYPE } from '../src/part.mjs';
import type { KeptPart, PartCode, PartKeyCheck, PartsOptions, PartsResult, PassedDeliver } from '../src/part.mjs';
import { checkKey, keyDigestOf, KEY_STEP_IDS } from '../src/index.mjs';
import type { KeyCheckOptions } from '../src/index.mjs';
import { checkStep } from '../src/step.mjs';
import type { StepCheckOptions } from '../src/step.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readKeyVectors, keyOptionsOf, keyOf } from './vectorOptions.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (name: string) => fs.readFileSync(path.join(HERE, '../fixtures', name), 'utf8');
type Inputs = { moment: number; record: { sameBusiness: string[][] }; sellerIds: Array<Record<string, string>> };
type Entry = { note: string; key: string };
/** `options` holds no input for a vector with no parts file, or with every part decided: none is needed then. */
interface Vector {
  name: string; about: string; deliver: string; parts_file: string | null;
  options: Partial<Inputs> & { kept?: KeptPart[] };
  key_checks: Record<string, PartKeyCheck>;
  expect: { fileRead: boolean; parts: Array<{ digest: string; code: PartCode; kept?: true }> };
}
const file = JSON.parse(read('part-vectors.json')) as { codes: string[]; openings: { notes: Array<{ note: string; salt: string; step_digest: string; for: string }> }; vectors: Vector[] };
const codesOf = (r: PartsResult) => r.parts.map((p) => p.code);
/**
 * The claims of a step as checkStep answers them (`payload`: one flat object), read by this test's own hand from the
 * two levels of the step as signed (the naming rule, Part 0): the names of its top level, and the members of `obt`.
 */
const payloadOf = (compact: string) => {
  const { obt, ...top } = JSON.parse(Buffer.from(compact.split('.')[1]!, 'base64url').toString('utf8')) as { obt: Record<string, unknown> } & Record<string, unknown>;
  return { ...top, ...obt } as Record<string, unknown>;
};
/** What checkStep answers for a deliver that passed. The vectors' deliver is not checked here (the file's `stand_ins`). */
const passed = (compact: string): PassedDeliver => ({ ok: true, code: 'ok', payload: payloadOf(compact) });
/**
 * The vector's options with a `checkKey` that answers from its `key_checks`. It notes what it was asked, and it
 * refuses a key the vector holds no answer for and a moment that is not the vector's.
 */
const optionsOf = (v: Vector, asked: string[] = []): PartsOptions => (v.options.moment === undefined ? { ...v.options } : {
  ...v.options,
  checkKey: async (presentation, moment) => {
    const shown = await shownDigestOf(presentation);
    asked.push(shown);
    if (moment !== v.options.moment) throw new Error(`the check gave the key check the moment ${moment}, not the vector's`);
    const answer = v.key_checks[shown];
    if (!answer) throw new Error('the check asked for a key the vector holds no answer for');
    return answer;
  },
});
const vector = (name: string) => file.vectors.find((v) => v.name === name)!;
/** The call is refused with a TypeError that names the input in the check's own words: no part gets a code. */
const refuses = async (call: Promise<unknown>, words: string, label = words) => {
  const error: unknown = await call.then(() => null, (e: unknown) => e);
  expect(error, label).toBeInstanceOf(TypeError);
  expect((error as TypeError).message, label).toContain(words);
};
const wrong = <T>(value: unknown) => value as T;

describe('🔴 OBT-TRM-9-13: each part of each vector gets its code', () => {
  it('each name once; every code of the check has a part; the file names the checker\'s codes', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const reached = new Set(file.vectors.flatMap((v) => v.expect.parts.map((p) => p.code)));
    for (const code of Object.keys(PART_CODES)) expect(reached, code).toContain(code);
    expect([...file.codes].sort()).toEqual(Object.keys(PART_CODES).sort());
    expect(Object.isFrozen(PART_CODES)).toBe(true);
    expect([PART_TYP, PARTS_FILE_MEDIA_TYPE]).toEqual(['obt-part+jwt', 'application/obt-parts+json']);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const got = await checkParts(passed(v.deliver), v.parts_file, optionsOf(v));
    expect(got.fileRead, v.about).toBe(v.expect.fileRead);
    // A file that is not read says why; a file that is read has no problem.
    expect(got.fileProblem === null, v.about).toBe(got.fileRead);
    expect(got.parts.map((p) => ({ digest: p.digest, code: p.code, ...(p.kept ? { kept: true } : {}) })), v.about).toEqual(v.expect.parts);
    for (const p of got.parts) {
      expect(p.rule, p.code).toBe(PART_CODES[p.code]);
      expect(p.detail.length).toBeGreaterThan(0);
      if (p.kept) {
        // A decided part: the receiver's kept code and moment (8.8-09), and nothing that this call made.
        const k = v.options.kept!.find((x) => x.digest === p.digest)!;
        expect([p.code, p.moment, p.from, p.keyVerdict], p.code).toEqual([k.code, k.moment, null, null]);
        continue;
      }
      // What nobody signed is no fact: `from` only once the signature verified.
      expect(p.from !== null, p.code).toBe(p.code === 'ok' || p.code === 'part_of_the_seller');
      // The receiver keeps the moment with the code (8.8-09); a part that is not held has none.
      expect(p.moment, p.code).toBe(p.code === 'part_not_held' ? null : v.options.moment);
      expect(p.keyVerdict !== null, p.code).toBe(p.rule === null || p.rule >= 5);
    }
  });
  it('8.8: `for` is made from the salt, a full stop and the step digest', async () => {
    expect(file.openings.notes.length).toBe(2);
    for (const o of file.openings.notes) {
      expect(o.salt).toMatch(/^[A-Za-z0-9_-]{22}$/);
      expect(await forDigestOf(o.salt, o.step_digest)).toBe(o.for);
    }
  });
});

describe('🔴 what a vector file cannot hold', () => {
  const base = vector('the two parts of A.8');
  const D = passed(base.deliver);
  const O = () => optionsOf(base);
  const FILE = JSON.parse(base.parts_file!) as { parts: Entry[] };
  const notRead = ['part_not_held', 'part_not_held'];
  it('the parts file in each form a checker holds it in: text, bytes, an ArrayBuffer, the JSON value of a binding', async () => {
    const bytes = new TextEncoder().encode(base.parts_file!);
    for (const form of [bytes, Buffer.from(bytes), bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), FILE]) {
      const got = await checkParts(D, form, O());
      expect([got.fileRead, ...codesOf(got)]).toEqual([true, 'ok', 'ok']);
    }
    const notUtf8 = await checkParts(D, Uint8Array.from([...bytes.slice(0, 20), 0xff, ...bytes.slice(20)]), O());
    expect([notUtf8.fileRead, notUtf8.fileProblem, ...codesOf(notUtf8)]).toEqual([false, 'the parts file is not UTF-8', ...notRead]);
    const withMark = await checkParts(D, Uint8Array.from([0xef, 0xbb, 0xbf, ...bytes]), O());
    expect([withMark.fileRead, ...codesOf(withMark)]).toEqual([false, ...notRead]);
    const aList = await checkParts(D, FILE.parts, O());
    expect([aList.fileRead, ...codesOf(aList)]).toEqual([false, ...notRead]);
    const aMemberMore = await checkParts(D, { ...FILE, deal: 'x' }, O());
    expect([aMemberMore.fileRead, ...codesOf(aMemberMore)]).toEqual([false, ...notRead]);
  });
  it('a JSON value is written out and read once: every rule reads the same plain data', async () => {
    let reads = 0;
    const live = { get parts() { reads += 1; return FILE.parts; } };
    expect(codesOf(await checkParts(D, live, O()))).toEqual(['ok', 'ok']);
    expect(reads).toBe(1);
    // A `key` that gives the other entry's key at a later read: rule 4 and rule 5 read one text.
    let keyReads = 0;
    const first = FILE.parts[0]!;
    const twoFaced = { parts: [{ note: first.note, get key() { keyReads += 1; return keyReads === 1 ? first.key : FILE.parts[1]!.key; } }, FILE.parts[1]] };
    expect(codesOf(await checkParts(D, twoFaced, O()))).toEqual(['ok', 'ok']);
    expect(keyReads).toBe(1);
    const sparse: unknown[] = [FILE.parts[0]];
    sparse[2] = FILE.parts[1];
    expect(codesOf(await checkParts(D, { parts: sparse }, O()))).toEqual(notRead);
    const cycle: Record<string, unknown> = { parts: FILE.parts };
    cycle.self = cycle;
    const silent = { toJSON: () => undefined };
    for (const noJson of [cycle, silent]) {
      const got = await checkParts(D, noJson, O());
      expect([got.fileRead, got.fileProblem, ...codesOf(got)]).toEqual([false, 'the parts file is no JSON value', ...notRead]);
    }
  });
  it('no parts file, or a deliver that names no part, needs no option; null is "not given"', async () => {
    const none = await checkParts(D, undefined);
    expect([none.fileRead, ...codesOf(none)]).toEqual([false, ...notRead]);
    expect(none.parts.map((p) => [p.moment, p.kept])).toEqual([[null, false], [null, false]]);
    const nulls = await checkParts(D, null, { moment: null, record: null, sellerIds: null, checkKey: null, kept: null });
    expect(codesOf(nulls)).toEqual(notRead);
    const noParts = vector('a deliver with no parts');
    const got = await checkParts(passed(noParts.deliver), noParts.parts_file);
    expect([got.fileRead, got.parts.length]).toEqual([true, 0]);
  });
  it('the key\'s check is asked for once for each part that passed rules 0 to 4, with the moment, and for no other', async () => {
    const asked: string[] = [];
    await checkParts(D, base.parts_file, optionsOf(base, asked));
    expect(new Set(asked).size).toBe(2);
    expect(asked.length).toBe(2);
    const early = vector('header: a member more');
    const askedEarly: string[] = [];
    await checkParts(passed(early.deliver), early.parts_file, optionsOf(early, askedEarly));
    expect(askedEarly).toEqual([]);
  });
  it('a record with no sameBusiness joins no key, as checkStep reads it', async () => {
    expect(codesOf(await checkParts(D, base.parts_file, { ...O(), record: {} }))).toEqual(['ok', 'ok']);
  });
  it('a part digest is over the signing input only: the signature changed in one byte gives the same digest, and a bad signature', async () => {
    const one = vector('the moment: one second before exp');
    const entry = (JSON.parse(one.parts_file!) as { parts: Entry[] }).parts[0]!;
    const cut = entry.note.lastIndexOf('.');
    const sig = Buffer.from(entry.note.slice(cut + 1), 'base64url');
    sig[10]! ^= 1;
    const changed = `${entry.note.slice(0, cut)}.${sig.toString('base64url')}`;
    expect(await partDigestOf(changed)).toBe(await partDigestOf(entry.note));
    const got = await checkParts(passed(one.deliver), JSON.stringify({ parts: [{ note: changed, key: entry.key }] }), optionsOf(one));
    expect(codesOf(got)).toEqual(['part_bad_signature']);
    expect(got.parts[0]!.from).toBeNull();
  });
});

describe('🔴 OBT-TRM-8.8-09, 9-13: a part that is decided is never decided again', () => {
  const base = vector('the two parts of A.8');
  const D = passed(base.deliver);
  const O = () => optionsOf(base);
  const M = base.options.moment!;
  const FILE = JSON.parse(base.parts_file!) as { parts: Entry[] };
  const keptOf = (r: PartsResult): KeptPart[] => r.parts.map(({ digest, code, moment }) => ({ digest, code, moment }));
  const never = async (): Promise<PartKeyCheck> => { throw new Error('the key of a decided part was asked for'); };
  const answerOf = async (k: string) => base.key_checks[await shownDigestOf(k)]!;
  it('the parts file comes a second time: the kept answers are the answers, and no key is asked for', async () => {
    const first = await checkParts(D, base.parts_file, O());
    const again = await checkParts(D, base.parts_file, { ...O(), moment: M + 86400 * 400, checkKey: never, kept: keptOf(first) });
    expect(again.parts.map((p) => [p.code, p.moment, p.kept])).toEqual(first.parts.map((p) => [p.code, p.moment, true]));
  });
  it('a key that could not be relied on at the moment, and can a day later: the part stays part_key_not_valid', async () => {
    const down: PartsOptions = { ...O(), checkKey: async (k) => ({ ...(await answerOf(k)), verdict: 'do_not_rely' as const }) };
    const one = await checkParts(D, base.parts_file, down);
    expect(codesOf(one)).toEqual(['part_key_not_valid', 'part_key_not_valid']);
    const two = await checkParts(D, base.parts_file, { ...O(), moment: M + 86400, checkKey: never, kept: keptOf(one) });
    expect(two.parts.map((p) => [p.code, p.moment])).toEqual([['part_key_not_valid', M], ['part_key_not_valid', M]]);
  });
  it('`part_not_held` is the one code that changes: the file arrives after the deliver', async () => {
    const before = await checkParts(D, null);
    const after = await checkParts(D, base.parts_file, { ...O(), kept: keptOf(before) });
    expect(after.parts.map((p) => [p.code, p.kept])).toEqual([['ok', false], ['ok', false]]);
  });
  it('two notes first held at two moments: each call decides the notes of its moment', async () => {
    const firstOnly = await checkParts(D, { parts: [FILE.parts[0]] }, O());
    expect(codesOf(firstOnly).sort()).toEqual(['ok', 'part_not_held']);
    const later = M + 86400;
    const laterKey = async (k: string, moment: number) => { if (moment !== later) throw new Error('not the second moment'); return answerOf(k); };
    const both = await checkParts(D, base.parts_file, { ...O(), moment: later, checkKey: laterKey, kept: keptOf(firstOnly) });
    expect(codesOf(both)).toEqual(['ok', 'ok']);
    expect(both.parts.map((p) => p.moment).sort()).toEqual([M, later]);
  });
  it('kept is a list of { digest, code, moment }: each digest once, a code of the check, a moment for a decided code', async () => {
    const K = 'kept is the list of the codes the receiver kept';
    const d0 = (D.payload.parts as string[])[0]!;
    const bad: unknown[] = [
      { [d0]: 'ok' },
      [{ digest: d0, code: 'valid', moment: 1 }],
      [{ digest: d0, code: 'toString', moment: 1 }],
      [{ digest: d0, code: 'ok' }],
      [{ digest: d0, code: 'ok', moment: M * 1000 }],
      [{ digest: d0, code: 'ok', moment: 1 }, { digest: d0, code: 'part_expired', moment: 1 }],
      [Object.assign(new Map(), { digest: d0, code: 'ok', moment: 1 })],
      [{ code: 'ok', moment: 1 }],
    ];
    for (const kept of bad) await refuses(checkParts(D, base.parts_file, { ...O(), kept: wrong<KeptPart[]>(kept) }), K, JSON.stringify(kept));
    await refuses(checkParts(D, null, { kept: wrong<KeptPart[]>('ok') }), K);
  });
});

describe('🔴 an input the check needs and does not get is a TypeError, never a code', () => {
  const base = vector('the two parts of A.8');
  const D = passed(base.deliver);
  const O = () => optionsOf(base);
  const M = base.options.moment!;
  const FILE = JSON.parse(base.parts_file!) as { parts: Entry[] };
  const answerOf = async (k: string) => base.key_checks[await shownDigestOf(k)]!;
  const without = (name: keyof PartsOptions): PartsOptions => { const o = O(); delete o[name]; return o; };
  it('the deliver is the answer of checkStep, and that step passed', async () => {
    const DEL = 'deliver is the answer of checkStep';
    const answers: unknown[] = [
      base.deliver,
      { ok: false, code: 'bad_signature', rule: '9-03', detail: 'x', payload: D.payload },
      { ok: true, code: 'bad_signature', payload: D.payload },
      { ok: 'yes', code: 'ok', payload: D.payload },
      { ok: true, code: 'ok' },
      { ok: true, code: 'ok', payload: [D.payload] },
    ];
    for (const answer of answers) await refuses(checkParts(wrong<PassedDeliver>(answer), base.parts_file, O()), DEL, JSON.stringify(answer).slice(0, 60));
    await refuses(checkParts({ ...D, payload: { ...D.payload, kind: 'confirm' } }, base.parts_file, O()), 'the step is no `deliver`');
    await refuses(checkParts({ ...D, payload: { ...D.payload, from: undefined } }, base.parts_file, O()), 'the step is no `deliver`');
    await refuses(checkParts({ ...D, payload: { ...D.payload, parts: [1] } }, base.parts_file, O()), 'the `parts` of the deliver');
    const twice = (D.payload.parts as string[])[0]!;
    await refuses(checkParts({ ...D, payload: { ...D.payload, parts: [twice, twice] } }, base.parts_file, O()), 'the `parts` of the deliver');
  });
  it('the parts file is text, bytes or a JSON value', async () => {
    await refuses(checkParts(D, wrong<string>(7), O()), 'partsFile is');
  });
  it('the moment: needed with a parts file; a whole number of seconds', async () => {
    const MOM = 'moment is when the checker first held';
    await refuses(checkParts(D, base.parts_file, without('moment')), MOM);
    for (const moment of [1.5, -1, M * 1000]) await refuses(checkParts(D, base.parts_file, { ...O(), moment }), MOM, String(moment));
    await refuses(checkParts(D, null, { moment: wrong<number>('1') }), MOM);
  });
  it('the record: needed with a parts file; sameBusiness is a list of groups of texts', async () => {
    const REC = 'record is the receiver\'s record';
    await refuses(checkParts(D, base.parts_file, without('record')), REC);
    const shapes: unknown[] = [[], { sameBusiness: [D.payload.from] }, { sameBusiness: [[1]] }];
    for (const record of shapes) await refuses(checkParts(D, base.parts_file, { ...O(), record: wrong<{ sameBusiness: string[][] }>(record) }), REC, JSON.stringify(record));
    await refuses(checkParts(D, null, { record: wrong<{ sameBusiness: string[][] }>('x') }), REC);
  });
  it('sellerIds: left out or of another shape, rule 7 would read nothing', async () => {
    const SID = 'sellerIds is a list';
    await refuses(checkParts(D, base.parts_file, without('sellerIds')), SID);
    const shapes: unknown[] = [[{ taxId: 'PT000000001' }], [{ business: { tax_id: 'PT000000001' } }], [{ tax_id: ['PT000000001'] }], ['PT000000001'], [5], [new Map([['tax_id', 'PT000000001']])]];
    for (const sellerIds of shapes) await refuses(checkParts(D, base.parts_file, { ...O(), sellerIds: wrong<[]>(sellerIds) }), SID, JSON.stringify(sellerIds));
    await refuses(checkParts(D, null, { sellerIds: wrong<[]>('PT000000001') }), SID);
  });
  it('checkKey: a function that answers for the key presentation it got, at the moment it got', async () => {
    const FN = 'checkKey is a function';
    await refuses(checkParts(D, base.parts_file, without('checkKey')), FN);
    await refuses(checkParts(D, base.parts_file, { ...O(), checkKey: wrong<PartsOptions['checkKey']>(base.key_checks) }), FN);
    await refuses(checkParts(D, null, { checkKey: wrong<PartsOptions['checkKey']>(base.key_checks) }), FN);
    const ANS = 'checkKey did not answer for the key presentation it got at the moment';
    type Claims = Record<string, unknown>;
    type Answer = PartKeyCheck & { claims: Claims };
    const less = (claims: Claims, name: string): Claims => { const c = { ...claims }; delete c[name]; return c; };
    const changes: Array<[string, (a: Answer) => unknown]> = [
      ['no answer', () => undefined],
      ['no verdict', () => ({})],
      ['a verdict that is no verdict of a key', (a) => ({ ...a, verdict: 'ok' })],
      ['the right key digest and no verdict', (a) => ({ ...a, verdict: undefined })],
      ['valid with no key digest', (a) => ({ ...a, keyDigest: null })],
      // Only a check that stopped at `parse` has no key digest, and it is not_valid.
      ['do_not_rely with no key digest', (a) => ({ ...a, verdict: 'do_not_rely', keyDigest: null })],
      ['not_valid with no keyDigest member', () => ({ verdict: 'not_valid' })],
      // A key in a parts file has no key binding: a host that asks for one gets not_valid for each key.
      ['a holder step that failed', (a) => ({ ...a, verdict: 'not_valid', steps: a.steps.map((s) => (s.id === 'holder' ? { ...s, ok: false } : s)) })],
      ['valid with no claims', (a) => ({ ...a, claims: null })],
      ['valid with no cnf key', (a) => ({ ...a, claims: { ...a.claims, cnf: {} } })],
      ['valid with no business', (a) => ({ ...a, claims: less(a.claims, 'business') })],
      ['valid with a business that is a list', (a) => ({ ...a, claims: { ...a.claims, business: [] } })],
      // The check was made at another time than the moment.
      ['valid for a key that starts after the moment', (a) => ({ ...a, claims: { ...a.claims, nbf: M + 1 } })],
      ['valid for a key that ended at the moment', (a) => ({ ...a, claims: { ...a.claims, exp: M } })],
      ['valid with no nbf', (a) => ({ ...a, claims: less(a.claims, 'nbf') })],
      ['valid with nbf as text', (a) => ({ ...a, claims: { ...a.claims, nbf: String(a.claims.nbf) } })],
      ['valid with exp as text', (a) => ({ ...a, claims: { ...a.claims, exp: String(a.claims.exp) } })],
    ];
    for (const [name, change] of changes) {
      const hostCheck = async (k: string) => change((await answerOf(k)) as Answer);
      await refuses(checkParts(D, base.parts_file, { ...O(), checkKey: wrong<NonNullable<PartsOptions['checkKey']>>(hostCheck) }), ANS, name);
    }
    // The answer for another key: of the two answers of the vector, always the second note's.
    const firstFrom = payloadOf(FILE.parts[0]!.note).from;
    const other = Object.values(base.key_checks).find((c) => c.keyDigest !== firstFrom)!;
    await refuses(checkParts(D, { parts: [FILE.parts[0]] }, { ...O(), checkKey: async () => other }), ANS);
  });
  it('a key that starts at the moment is in force; one second before its end too', async () => {
    for (const time of [{ nbf: M }, { exp: M + 1 }]) {
      const got = await checkParts(D, base.parts_file, { ...O(), checkKey: async (k) => { const a = await answerOf(k); return { ...a, claims: { ...a.claims, ...time } }; } });
      expect(codesOf(got), JSON.stringify(time)).toEqual(['ok', 'ok']);
    }
  });
  it('an error that the caller\'s checkKey throws comes out as it is: no half result', async () => {
    await expect(checkParts(D, base.parts_file, { ...O(), checkKey: async () => { throw new RangeError('the status list cannot be read'); } })).rejects.toThrow(RangeError);
  });
});

describe('🔴 the seam checkStep -> checkParts, with the deliver of Annex A.8', () => {
  interface StepVector { name: string; step: unknown; options: StepCheckOptions & { terms_b64url?: string }; expect: { code: string } }
  const steps = JSON.parse(read('step-vectors.json')) as { vectors: StepVector[] };
  const inputsOf = (v: StepVector): StepCheckOptions => {
    const { terms_b64url: t, ...options } = v.options;
    return t === undefined ? options : { ...options, terms: Uint8Array.from(Buffer.from(t, 'base64url')) };
  };
  const named = steps.vectors.filter((v) => typeof v.step === 'string' && v.step.split('.').length === 3 && (() => { try { return Array.isArray(payloadOf(v.step as string).parts); } catch { return false; } })());
  it('the answer of checkStep for a deliver that passed is what checkParts takes: one answer for each part it names', async () => {
    const good = named.filter((v) => v.expect.code === 'ok');
    expect(good.length).toBeGreaterThanOrEqual(2);
    for (const v of good) {
      const options = inputsOf(v);
      const answer = await checkStep(v.step, options);
      expect(answer.ok, v.name).toBe(true);
      if (!answer.ok) continue;
      const got = await checkParts(answer, null);
      expect(got.parts.map((p) => p.digest), v.name).toEqual(answer.payload.parts);
      expect(new Set(codesOf(got)), v.name).toEqual(new Set(['part_not_held']));
      // The record that checkStep took is the record that checkParts takes, as it is.
      const none = async (): Promise<PartKeyCheck> => { throw new Error('no note is held: no key is asked for'); };
      const held = await checkParts(answer, null, { moment: options.receivedAt, record: options.record ?? {}, sellerIds: [], checkKey: none });
      expect(new Set(codesOf(held)), v.name).toEqual(new Set(['part_not_held']));
    }
  });
  it('the answer for a deliver that did not pass is refused: the parts of a step that is not valid are not checked', async () => {
    const refused = named.filter((v) => v.expect.code !== 'ok');
    expect(refused.length).toBeGreaterThanOrEqual(1);
    for (const v of refused) {
      const answer = await checkStep(v.step, inputsOf(v));
      expect(answer.ok, v.name).toBe(false);
      await refuses(checkParts(wrong<PassedDeliver>(answer), null), 'deliver is the answer of checkStep', v.name);
    }
  });
});

describe('🔴 the seam checkKey -> checkParts, with real Business Keys', () => {
  const real = JSON.parse(read('part-real-key.json')) as { format: string; key: string; moment: number; deliver: string; parts_file: string; expect: Array<{ digest: string; code: PartCode }> };
  type KeyVector = { name: string; key: string; expect: { verdict: string } };
  const keyFile = readKeyVectors() as { defaults: Record<string, unknown> & { now: string }; vectors: KeyVector[] };
  /** The options a host gives the key check for a key of a parts file: the vector's, and no key binding asked for. */
  const hostOptions = (v: KeyVector): KeyCheckOptions => {
    const options: KeyCheckOptions = { ...keyOptionsOf(v, keyFile.defaults, checkKeyClaims) };
    delete options.requireHolderBinding;
    delete options.audience;
    delete options.nonce;
    return options;
  };
  /** The host's check of a key of a parts file: that presentation, at the moment the part check gives. */
  const keyCheckOf = (v: KeyVector, options: KeyCheckOptions = hostOptions(v)) => (presentation: string, moment: number) => checkKey(presentation, { ...options, now: new Date(moment * 1000) });
  const inputs = (v: KeyVector): PartsOptions => ({ moment: real.moment, record: {}, sellerIds: [], checkKey: keyCheckOf(v) });
  const valid = keyFile.vectors.find((v) => v.key === real.key && v.expect.verdict === 'valid')!;
  /** A key with no key binding: a KB-JWT at its end is cut off, a parts file takes none (8.8). */
  const bare = (v: KeyVector) => { const full = keyOf(v).trim(); return full.endsWith('~') ? full : full.slice(0, full.lastIndexOf('~') + 1); };
  /** A part note for a key whose holder key was thrown away: signed with a test key, so it ends at rule 6. */
  const noteMaker = async () => {
    const subtle = webcrypto.subtle as unknown as SubtleCrypto;
    const enc = new TextEncoder();
    const seg = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');
    const sha = async (prefix: string, ascii: string) => `${prefix}${Buffer.from(await subtle.digest('SHA-256', enc.encode(ascii))).toString('base64url')}`;
    const test = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const sign = async (input: string) => `${input}.${Buffer.from(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, test.privateKey, enc.encode(input))).toString('base64url')}`;
    const SELLER = await sha('obt-key:sha256:', 'a test seller');
    return async (key: string, moment: number) => {
      // In its two levels (Part 0 clause 9.1): `exp` at the top, the other members in `obt`.
      const note = await sign(`${seg({ alg: 'ES256', typ: 'obt-part+jwt' })}.${seg({ exp: (Math.floor(moment / 86400) + 30) * 86400, obt: { from: await keyDigestOf(key), to: SELLER, shown: await shownDigestOf(key), for: await sha('sha256:', 'a salt.a step digest') } })}`);
      const deliver: PassedDeliver = { ok: true, code: 'ok', payload: { kind: 'deliver', from: SELLER, parts: [await partDigestOf(note)] } };
      return { deliver, partsFile: { parts: [{ note, key }] } };
    };
  };
  it('a part note signed with the key\'s holder key is ok; with the key not valid at the moment it is part_key_not_valid', async () => {
    expect(real.format).toBe('obt-part-real-key/v0');
    expect(real.moment).toBe(Math.floor(Date.parse(keyFile.defaults.now) / 1000));
    const D = passed(real.deliver);
    const got = await checkParts(D, real.parts_file, inputs(valid));
    expect(got.parts.map((p) => ({ digest: p.digest, code: p.code }))).toEqual(real.expect);
    expect(got.parts[0]!.keyVerdict).toBe('valid');
    // The same key with its status cancelled (key-vectors.json): its part has not passed.
    const cancelled = keyFile.vectors.find((v) => v.key === real.key && v.expect.verdict === 'do_not_rely')!;
    const notValid = await checkParts(D, real.parts_file, inputs(cancelled));
    expect(notValid.parts.map((p) => [p.code, p.keyVerdict])).toEqual([['part_key_not_valid', 'do_not_rely']]);
    // The example business as the seller of its own part: the same tax_id on both sides.
    const answer = await keyCheckOf(valid)(bare(valid), real.moment);
    const tax = (answer.claims as { business: { tax_id: string } }).business.tax_id;
    const own = await checkParts(D, real.parts_file, { ...inputs(valid), sellerIds: [{ tax_id: tax }] });
    expect(codesOf(own)).toEqual(['part_of_the_seller']);
  });
  it('a key whose check did not make the claims or the type step has not passed (rule 5)', async () => {
    // The checker of this key was given no claims rules, or no type metadata: checkKey says `do_not_rely`, with that step
    // not run (Part 6 OBT-CHK-5.1-04). A checker of before that rule said `valid` for the same check: rule 5 reads its steps, and
    // the part has not passed either.
    const D = passed(real.deliver);
    for (const leftOut of ['checkClaims', 'typeMetadata'] as const) {
      const options = hostOptions(valid);
      delete options[leftOut];
      const got = await checkParts(D, real.parts_file, { ...inputs(valid), checkKey: keyCheckOf(valid, options) });
      expect(got.parts.map((p) => [p.code, p.keyVerdict]), leftOut).toEqual([['part_key_not_valid', 'do_not_rely']]);
      const older = async (presentation: string, moment: number) => ({ ...(await keyCheckOf(valid, options)(presentation, moment)), verdict: 'valid' as const });
      const gotOlder = await checkParts(D, real.parts_file, { ...inputs(valid), checkKey: older });
      expect(gotOlder.parts.map((p) => [p.code, p.keyVerdict]), `${leftOut}, a checker of before`).toEqual([['part_key_not_valid', 'valid']]);
    }
  });
  it('a host that asks the key for a key binding, or checks it at another time than the moment, gets a TypeError and no code', async () => {
    const bound = keyCheckOf(valid, { ...hostOptions(valid), requireHolderBinding: true });
    await refuses(checkParts(passed(real.deliver), real.parts_file, { ...inputs(valid), checkKey: bound }), 'it asked the key for a key binding');
    // The host checks the key at the time of the key vectors (it is valid then), and not at the moment: a day after the key ended.
    const key = bare(valid);
    const atVectorTime = await checkKey(key, hostOptions(valid));
    expect(atVectorTime.verdict).toBe('valid');
    const moment = (atVectorTime.claims as { exp: number }).exp + 86400;
    const { deliver, partsFile } = await (await noteMaker())(key, moment);
    const ownTime = (presentation: string) => checkKey(presentation, hostOptions(valid));
    await refuses(checkParts(deliver, partsFile, { moment, record: {}, sellerIds: [], checkKey: ownTime }), 'the check was made at another time');
  });
  it('each key of the key vectors: a part gets the code its key\'s check asks for', async () => {
    // The holder keys of the fixtures were thrown away: a note for them is signed with a test key, so a key that passes
    // rule 5 ends at rule 6.
    const noteOf = await noteMaker();
    const KEY_FORM = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+~([A-Za-z0-9_-]+~)*$/;
    const reached = new Set<string>();
    for (const v of keyFile.vectors) {
      const key = bare(v);
      const moment = Math.floor(hostOptions(v).now!.getTime() / 1000);
      const answer = await keyCheckOf(v)(key, moment);
      const { deliver, partsFile } = await noteOf(key, moment);
      const got = await checkParts(deliver, partsFile, { moment, record: {}, sellerIds: [], checkKey: keyCheckOf(v) });
      const allSteps = KEY_STEP_IDS.filter((id) => id !== 'holder').every((id) => answer.steps.some((s) => s.id === id && s.ok === true));
      const want = !KEY_FORM.test(key) ? 'part_not_held' : answer.verdict === 'valid' && allSteps ? 'part_bad_signature' : 'part_key_not_valid';
      expect(codesOf(got), `${v.name} (key ${answer.verdict})`).toEqual([want]);
      reached.add(want);
    }
    // Keys that pass their check, and keys that do not, are both there.
    for (const code of ['part_bad_signature', 'part_key_not_valid']) expect(reached, code).toContain(code);
  });
});
