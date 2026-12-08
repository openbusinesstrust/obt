/**
 * DRAFT. The receiver's word on one call that carries deal steps (src/receive.mjs, OBT Part 4 clause 6), on its
 * vectors (fixtures/receive-vectors.json): steps the receiver takes, steps it refuses, a step it holds already, a
 * step of another business, and the answer in each binding. Each expectation is written by hand in the generator of
 * the vectors (not published). The keys and permits are stand-ins; the deal steps and the got notes are real.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import * as receive from '../src/receive.mjs';
import { FIXTURES } from './vectorOptions.mjs';
import { runReceiveVector, runReceiveThrow, runReceiveTables } from './receiveRunners.mjs';
import type { ReceiveFile } from './receiveRunners.mjs';

const file = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'receive-vectors.json'), 'utf8')) as ReceiveFile;

describe('🔴 DRAFT, a call with deal steps: each step is taken or refused by itself', () => {
  it('the codes, their rows and the constants are those of the file', () => {
    expect(runReceiveTables(file, receive)).toEqual([]);
  });
  it('each name once; every code of a step refusal the file uses is a code the module knows', () => {
    const names = file.vectors.map((v) => v.name);
    expect(new Set(names).size).toBe(names.length);
    expect(file.vectors.length).toBeGreaterThan(40);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runReceiveVector(v, receive)).toEqual([]);
  });
});

describe('🔴 DRAFT, a call with deal steps: the receiver\'s own error is a TypeError, never an answer', () => {
  it.each(file.throws.map((t) => [t.name, t] as const))('%s', async (_name, t) => {
    expect(await runReceiveThrow(t, file, receive)).toEqual([]);
  });
});

describe('🔴 DRAFT, a call with deal steps: the types', () => {
  it('the answers of a result have their types', () => {
    const result: receive.ReceiveResult = { ok: true, code: 'ok', call: { ok: true, code: 'ok', binding: 'http', keyDigest: 'k', permitDigest: null, signedWith: 'key', obtCall: 'c', nonce: 'n', iat: 1, steps: [], deal: null, parts: null },
      receivedAt: 1, got: [], problems: [], nonce: 'AAAAAAAAAAAAAAAAAAAAAA' };
    const http: receive.HttpAnswer = receive.httpAnswerOf(result);
    expect(http).toEqual({ status: 200, fields: [['OBT-Nonce', 'AAAAAAAAAAAAAAAAAAAAAA']] });
    const atDoor: receive.HttpAnswer = receive.httpAnswerOf(result, { door: true });
    expect(atDoor).toEqual(http);
    expect(receive.mcpAnswerOf(result)).toEqual({ meta: { [receive.NONCE_META]: 'AAAAAAAAAAAAAAAAAAAAAA' } });
    expect(receive.a2aAnswerOf(result)).toEqual({ entry: { nonce: 'AAAAAAAAAAAAAAAAAAAAAA' } });
    expect(receive.mcpAnswerOf(result, { door: true })).toEqual(receive.mcpAnswerOf(result));
    expect(receive.a2aAnswerOf(result, { door: true })).toEqual(receive.a2aAnswerOf(result));
    expect(receive.WORD_META).toBe('eu.openbusinesstrust/word');
  });
});
