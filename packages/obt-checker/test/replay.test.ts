/**
 * DRAFT. A third party's replay of a deal file (src/replay.mjs: ONE business's record of a deal) on its vectors
 * (fixtures/deal-file-vectors.json). The reader holds the keys of the file's `signers` and no other.
 * Each expectation is written by hand in the generator of the vectors (not published).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as replay from '../src/replay.mjs';
import { runReplayThrow, runReplayVector } from './dealRunners.mjs';
import type { DealFileThrow, DealFileVectorFile } from './dealRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/deal-file-vectors.json'), 'utf8')) as DealFileVectorFile & { throws: DealFileThrow[] };

describe('🔴 DRAFT, the replay of a deal file: each vector reads as its maker wrote it', () => {
  it('each name once; every problem of the reader has a vector', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const problems = new Set(file.vectors.flatMap((v) => (v.expect.bad ? ['bad_file'] : (v.expect.problems ?? []).map((p) => p[1]))));
    for (const code of replay.REPLAY_PROBLEMS) expect(problems, code).toContain(code);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runReplayVector(v, file, replay)).toEqual([]);
  });
  it.each(file.throws.map((t) => [t.name, t] as const))('the reader\'s own error, never an answer: %s', async (_name, t) => {
    expect(await runReplayThrow(t, file, replay)).toEqual([]);
  });
  it('the size of a file that every reader takes: 1024 entries, 16 own keys, 64 keys, 64 permits, 65536 characters a step, a note, a key or a permit', async () => {
    expect(replay.DEAL_FILE_LIMITS).toEqual({ entries: 1024, own: 16, stepChars: 65536, keys: 64, permits: 64, cancels: 64 });
    const codes = async (own: string[], entries: object[]) => (await replay.replayDeal({ form: replay.DEAL_FILE_FORM, own, entries } as never, { signerOf: () => undefined })).problems.map((p) => p.code);
    const entry = { step: 'a.b.c', at: 0 }; // no step: the reader refuses each entry, and reads the file
    expect(await codes(['x'], Array.from({ length: 1025 }, () => entry))).toEqual(['bad_file']);
    expect(await codes(['x'], Array.from({ length: 1024 }, () => entry))).not.toContain('bad_file');
    expect(await codes(Array.from({ length: 17 }, () => 'x'), [])).toEqual(['bad_file']);
    expect(await codes(Array.from({ length: 16 }, () => 'x'), [])).toEqual([]);
    expect(await codes(['x'], [{ step: `${'a'.repeat(65535)}.b`, at: 0 }])).toEqual(['bad_file']);
    expect(await codes(['x'], [{ step: `${'a'.repeat(65534)}.b`, at: 0 }])).toEqual(['step_refused']);
    // Annex J: `standingStatus` is the seller's status list token in compact form, of at most 65536 characters
    for (const not of [7, null, ['a.b.c'], {}, true]) expect(await codes(['x'], [{ ...entry, standingStatus: not }]), `standingStatus: ${String(not)}`).toEqual(['bad_file']);
    expect(await codes(['x'], [{ ...entry, standingStatus: 'a'.repeat(65537) }])).toEqual(['bad_file']);
    expect(await codes(['x'], [{ ...entry, standingStatus: 'a'.repeat(65536) }])).toEqual(['step_refused']);
    expect(await codes(['x'], [{ ...entry, standingStatus: '' }])).toEqual(['bad_file']);
    // A time is a NumericDate (to 253402300799): a reader's checks make a Date of it, and a later number is none (J-05).
    expect(await codes(['x'], [{ step: 'a.b.c', at: 253402300800 }])).toEqual(['bad_file']);
    expect(await codes(['x'], [{ step: 'a.b.c', at: 253402300799 }])).toEqual(['step_refused']);
    expect(await codes(['x'], [{ step: 'a.b.c', at: 0, reached: 253402300800 }])).toEqual(['bad_file']);
    expect(await codes(['x'], [{ step: 'a.b.c', at: 0, reached: 253402300799 }])).toEqual(['step_refused']);
    // J-03: 64 texts in each of `keys` and `permits`, each of at most 65536 characters; a list is read by index
    const held = (i: number) => `a.b.c~${i}~`;
    const withLists = async (more: object) => (await replay.replayDeal({ form: replay.DEAL_FILE_FORM, own: ['x'], entries: [], ...more } as never, { signerOf: () => undefined })).problems.map((p) => p.code);
    for (const name of ['keys', 'permits']) {
      expect(await withLists({ [name]: Array.from({ length: 64 }, (_x, i) => held(i)) }), name).toEqual([]);
      expect(await withLists({ [name]: Array.from({ length: 65 }, (_x, i) => held(i)) }), name).toEqual(['bad_file']);
      expect(await withLists({ [name]: [`a.b.c~${'d'.repeat(65529)}~`] }), name).toEqual([]);
      expect(await withLists({ [name]: [`a.b.c~${'d'.repeat(65530)}~`] }), name).toEqual(['bad_file']);
      // eslint-disable-next-line no-sparse-arrays
      expect(await withLists({ [name]: [held(0), , held(2)] }), name).toEqual(['bad_file']);
      for (const not of ['a.b.c', 'a.b.c~d.e.f', 'a.b~', '~', '', 'a.b.c~ ~', 7, null, ['a.b.c~']]) expect(await withLists({ [name]: [not] }), `${name}: ${String(not)}`).toEqual(['bad_file']);
    }
  });
  it('a key or a permit of a file is read only with the reader\'s own check, and a check that is no function is the caller\'s error', async () => {
    const empty = { form: replay.DEAL_FILE_FORM, own: ['x'], keys: ['a.b.c~'], permits: ['a.b.c~'], entries: [] };
    let asked = 0;
    const r = await replay.replayDeal(empty, { signerOf: () => undefined, checkKey: () => { asked += 1; return { verdict: 'valid', keyDigest: null, claims: null }; }, checkPermit: () => { asked += 1; return { verdict: 'valid', permitDigest: null, signer: null }; } });
    expect([r.ok, asked]).toEqual([true, 0]); // no entry names them: they are not read
    for (const name of ['checkKey', 'checkPermit']) for (const not of ['a check', 7, null, {}]) {
      await expect(replay.replayDeal(empty, { signerOf: () => undefined, [name]: not } as never), `${name}: ${String(not)}`).rejects.toThrow(TypeError);
    }
  });
  it('Annex J standingStatus: the list is read only with a Business Key of the standing step\'s seller that the reader holds (10-02)', async () => {
    const v = file.vectors.find((x) => x.name === 'the same file with the list and no other fact: the agreement is not decided, and no fact rests on the business alone')!;
    type Held = Record<string, unknown> & { keyDigest: string; publicKey: unknown };
    const signers = file.signers as unknown as Record<string, Held>;
    // The reader asks for the seller's key with a payload that holds `from` alone: `forList` answers that one question.
    const read = async (forList: (k: Held) => unknown) => (await replay.replayDeal(v.file as never, { signerOf: ((p: { from: string; kind?: string }) => (p.kind === undefined ? forList(signers[p.from]!) : signers[p.from])) as never }))
      .problems.map((x) => [x.code, x.detail] as const);
    expect(await read((k) => k)).toEqual([]);
    const cases: Array<[string, (k: Held) => unknown]> = [
      ['no key', () => undefined],
      ['a key of another name', (k) => ({ ...k, keyDigest: 'obt-key:sha256:another' })],
      ['a permit of the seller with the same public key', (k) => ({ permitDigest: 'obt-permit:sha256:x', publicKey: k.publicKey, subId: k.keyDigest, acts: ['standing'], admExp: 1900000000 })],
      ['a key that is also named as a permit', (k) => ({ ...k, permitDigest: 'obt-permit:sha256:x' })],
      ['a text', () => 'the key'],
    ];
    for (const [name, forList] of cases) {
      const got = await read(forList);
      expect(got.map((x) => x[0]), name).toEqual(['standing_status_refused']);
      expect(got[0]![1], name).toMatch(/^the reader holds no Business Key of the seller of the standing step/);
    }
  });
  it('a reader that gives no signerOf is the caller\'s error', async () => {
    await expect(replay.replayDeal({ form: replay.DEAL_FILE_FORM, own: ['x'], entries: [] }, {} as never)).rejects.toThrow(TypeError);
  });
});
