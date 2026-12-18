/**
 * DRAFT. A business with no server collects the steps that wait for it at the other side's door (src/collect.mjs,
 * and the door functions of src/receive.mjs; OBT Part 4, 5.1-08 and 5.1-09, version 1), on its vectors
 * (fixtures/collect-vectors.json): the door's word on a GET, a POST that carries got notes, and the collector's word
 * on an answer. Each expectation is written by hand in the generator of the vectors (not published). The keys and
 * permits are stand-ins; the deal steps and the got notes are real.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import * as collect from '../src/collect.mjs';
import * as receive from '../src/receive.mjs';
import { FIXTURES } from './vectorOptions.mjs';
import { runDoorVector, runPostVector, runTakeVector, runCollectThrow, runCollectTables } from './collectRunners.mjs';
import type { CollectFile } from './collectRunners.mjs';

const file = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'collect-vectors.json'), 'utf8')) as CollectFile;

describe('🔴 DRAFT, collection: the door answers a GET with the steps that wait for the caller', () => {
  it('the constants are those of the file', () => {
    expect(runCollectTables(file, collect, receive)).toEqual([]);
  });
  it('each name once, in each list', () => {
    for (const list of [file.door, file.post, file.take, file.throws]) {
      const names = list.map((v) => v.name);
      expect(new Set(names).size).toBe(names.length);
    }
    expect(file.door.length).toBeGreaterThan(60);
    expect(file.take.length).toBeGreaterThan(30);
  });
  it.each(file.door.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runDoorVector(v, collect)).toEqual([]);
  });
});

describe('🔴 DRAFT, collection: a POST at a door that carries got notes', () => {
  it.each(file.post.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runPostVector(v, receive)).toEqual([]);
  });
});

describe('🔴 DRAFT, collection: the collector takes the steps of an answer', () => {
  it.each(file.take.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runTakeVector(v, collect)).toEqual([]);
  });
});

describe('🔴 DRAFT, collection: an own error is a TypeError, never an answer', () => {
  it.each(file.throws.map((t) => [`${t.kernel}: ${t.name}`, t] as const))('%s', async (_name, t) => {
    expect(await runCollectThrow(t, file, collect, receive)).toEqual([]);
  });
});

describe('🔴 DRAFT, collection: the door gives its ask with every nonce (Part 4 4.4-01)', () => {
  const nonce = 'AAAAAAAAAAAAAAAAAAAAAA';
  const base = { receivedAt: 1, steps: [], more: false, permits: [], noted: [], gotProblems: [], told: [], nonce, needs: ['business.vat_id', 'facts.volume_period'] };
  it('a refused GET: OBT-Needs right after OBT-Nonce, on a 401 and on a 403', () => {
    for (const [code, word, status] of [['bad_nonce', 'again', 401], ['bad_key', 'final', 403]] as const) {
      const http = collect.httpCollectAnswerOf({ ...base, ok: false, code, rule: 'r', word, detail: 'd' } as unknown as collect.CollectResult);
      expect(http.status).toBe(status);
      const names = http.fields.map(([n]) => n);
      expect(names.slice(names.indexOf('OBT-Nonce'), names.indexOf('OBT-Nonce') + 3)).toEqual(['OBT-Nonce', 'OBT-Needs', 'Cache-Control']);
      expect(http.fields.find(([n]) => n === 'OBT-Needs')).toEqual(['OBT-Needs', 'business.vat_id,facts.volume_period']);
    }
  });
  it('a GET that passes: OBT-Needs right after OBT-Nonce; a door with no ask gives no such field', () => {
    const ok = { ...base, ok: true, code: 'ok', deal: 'd', call: {} } as unknown as collect.CollectResult;
    expect(collect.httpCollectAnswerOf(ok).fields.slice(0, 3).map(([n]) => n)).toEqual(['OBT-Nonce', 'OBT-Needs', 'Cache-Control']);
    const { needs: _none, ...noAsk } = base;
    expect(collect.httpCollectAnswerOf({ ...noAsk, ok: true, code: 'ok', deal: 'd', call: {} } as unknown as collect.CollectResult).fields.map(([n]) => n)).not.toContain('OBT-Needs');
  });
});

describe('🔴 DRAFT, collection: the types', () => {
  it('a result and its answer have their types', () => {
    const result: collect.CollectResult = { ok: false, code: 'bad_nonce', rule: '6-01 (3)', word: 'again', detail: 'a detail', receivedAt: 1, steps: [], more: false, permits: [], noted: [], gotProblems: [], told: [], nonce: 'AAAAAAAAAAAAAAAAAAAAAA' };
    const http: collect.HttpCollectAnswer = collect.httpCollectAnswerOf(result);
    expect(http).toEqual({ status: 401, fields: [['WWW-Authenticate', 'OBT nonce="AAAAAAAAAAAAAAAAAAAAAA"'], ['OBT-Nonce', 'AAAAAAAAAAAAAAAAAAAAAA'], ['Cache-Control', 'no-store'], ['OBT-Problem', 'bad_nonce;again']], content: null });
    const taken: collect.TakeResult = { ok: true, code: 'ok', receivedAt: 1, got: [], problems: [{ step: 'sha256:x', code: 'not_from_door', word: 'final' }], more: false };
    const next: Array<[string, string]> = collect.nextFieldsOf(taken);
    expect(next).toEqual([['OBT-Step-Problem', 'sha256:x;not_from_door;final']]);
    // A result with a permit: the content has `permits` after `steps` and `more`. A result of before this member: no `permits`.
    const given: collect.CollectResult = { ok: true, code: 'ok', call: {} as collect.CollectOk['call'], receivedAt: 1, deal: 'AAAAAAAAAAAAAAAAAAAAAA', steps: ['a.b.c'], more: true, permits: ['d.e.f~'], noted: [], gotProblems: [], told: [], nonce: 'AAAAAAAAAAAAAAAAAAAAAA' };
    expect(new TextDecoder().decode(collect.httpCollectAnswerOf(given).content ?? undefined)).toBe('{"steps":["a.b.c"],"more":true,"permits":["d.e.f~"]}');
    const { permits: _left, ...before } = given;
    expect(new TextDecoder().decode(collect.httpCollectAnswerOf(before as collect.CollectResult).content ?? undefined)).toBe('{"steps":["a.b.c"],"more":true}');
    const max: 8 = collect.COLLECT_MAX_STEPS;
    expect(max).toBe(receive.REQUEST_MAX_NOTES);
  });
});
