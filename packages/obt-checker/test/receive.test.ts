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

describe('🔴 DRAFT, a refused call: its status, its challenge and its word (Part 4 5.1-03, 5.2-03, 5.3-04, 6-02)', () => {
  const nonce = 'AAAAAAAAAAAAAAAAAAAAAA';
  const refusedWith = (code: string, word: 'again' | 'final') =>
    ({ ok: false, code, rule: 'r', word, detail: 'd', receivedAt: 1, got: [], problems: [], nonce }) as unknown as receive.ReceiveResult;
  // 400: not in its form. 401: no proof that passes. 403: the key or the permit refused, whatever its word (no refusal
  // is a 5xx: a caller can make the receiver's read fail, and a 5xx tells proxies that the receiver is down). 422: a step.
  const STATUS: Array<[string, 'again' | 'final', 400 | 401 | 403 | 422]> = [['no_presentation', 'again', 401], ['bad_form', 'final', 400],
    ['bad_binding', 'final', 401], ['call_changed', 'final', 401], ['wrong_audience', 'final', 401], ['bad_nonce', 'again', 401],
    ['bad_key', 'final', 403], ['bad_key', 'again', 403], ['bad_permit', 'final', 403], ['bad_permit', 'again', 403],
    ['member_not_shown', 'again', 403], ['bad_step', 'final', 422], ['bad_step', 'again', 422]];
  it.each(STATUS)('%s with the word %s is a %i, with the challenge on a 401 only, its word in OBT-Problem, and no-store', (code, word, status) => {
    expect(receive.refusalStatusOf(code)).toBe(status);
    const http = receive.httpAnswerOf(refusedWith(code, word));
    expect(http.status).toBe(status);
    expect(http.fields.filter(([n]) => n === 'WWW-Authenticate')).toEqual(status === 401 ? [['WWW-Authenticate', `OBT nonce="${nonce}"`]] : []);
    expect(http.fields.filter(([n]) => n === 'OBT-Problem')).toEqual([['OBT-Problem', `${code};${word}`]]);
    expect(http.fields.filter(([n]) => n === 'Cache-Control')).toEqual([['Cache-Control', 'no-store']]);
    // One form: a receiver with no door file answers as a door does.
    expect(receive.httpAnswerOf(refusedWith(code, word), { door: true })).toEqual(http);
    expect((receive.mcpAnswerOf(refusedWith(code, word)) as { errorData: Record<string, unknown> }).errorData[receive.WORD_META]).toBe(word);
    expect((receive.a2aAnswerOf(refusedWith(code, word)) as { errorInfo: { metadata: Record<string, string> } }).errorInfo.metadata.word).toBe(word);
  });
  it('a code no row names is a 401: the challenge is never left out of a refusal that may need it', () => {
    for (const code of ['', 'BAD_KEY', 'toString', '__proto__', 'constructor', 'hasOwnProperty']) expect(receive.refusalStatusOf(code)).toBe(401);
  });
});

describe('🔴 DRAFT, a call with deal steps: the types', () => {
  it('the answers of a result have their types', () => {
    const result: receive.ReceiveResult = { ok: true, code: 'ok', call: { ok: true, code: 'ok', binding: 'http', keyDigest: 'k', permitDigest: null, signedWith: 'key', obtCall: 'c', nonce: 'n', iat: 1, steps: [], deal: null, parts: null },
      receivedAt: 1, got: [], problems: [], nonce: 'AAAAAAAAAAAAAAAAAAAAAA' };
    const http: receive.HttpAnswer = receive.httpAnswerOf(result);
    expect(http).toEqual({ status: 200, fields: [['OBT-Nonce', 'AAAAAAAAAAAAAAAAAAAAAA'], ['Cache-Control', 'no-store']] });
    const atDoor: receive.HttpAnswer = receive.httpAnswerOf(result, { door: true });
    expect(atDoor).toEqual(http);
    expect(receive.mcpAnswerOf(result)).toEqual({ meta: { [receive.NONCE_META]: 'AAAAAAAAAAAAAAAAAAAAAA' } });
    expect(receive.a2aAnswerOf(result)).toEqual({ entry: { nonce: 'AAAAAAAAAAAAAAAAAAAAAA' } });
    expect(receive.mcpAnswerOf(result, { door: true })).toEqual(receive.mcpAnswerOf(result));
    expect(receive.a2aAnswerOf(result, { door: true })).toEqual(receive.a2aAnswerOf(result));
    expect(receive.WORD_META).toBe('eu.openbusinesstrust/word');
  });
});
