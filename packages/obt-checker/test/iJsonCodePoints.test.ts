/**
 * I-JSON, RFC 7493 clause 2.1: no member name and no text value holds a surrogate that is no half of a pair, or a
 * noncharacter, written as it is or as an escape. JSON.parse reads both; parseIJson (src/iJson.mjs) refuses them, for
 * every text that the checker reads. The cases are ONE table for every I-JSON reader of OBT: fixtures/i-json-vectors.json
 * (each written by hand in its generator). The rules package's copy and the issuer's reader read the same table.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { parseIJson, strayCodePointOf } from '../src/iJson.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
interface Case { name: string; text_b64url: string; holds: string | null }
const table = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/i-json-vectors.json'), 'utf8')) as { vectors: Case[] };
const textOf = (v: Case) => Buffer.from(v.text_b64url, 'base64url').toString('utf8');
const REFUSED = table.vectors.filter((v) => v.holds !== null);
const TAKEN = table.vectors.filter((v) => v.holds === null);

describe('🔴 I-JSON takes no lone surrogate and no noncharacter (RFC 7493 clause 2.1)', () => {
  it('the table: each name once, both kinds refused, and texts that are read', () => {
    expect(new Set(table.vectors.map((v) => v.name)).size).toBe(table.vectors.length);
    expect(new Set(REFUSED.map((v) => v.holds))).toEqual(new Set(['a surrogate that is no half of a pair', 'a noncharacter']));
    expect(REFUSED.length).toBeGreaterThanOrEqual(18);
    expect(TAKEN.length).toBeGreaterThanOrEqual(10);
  });
  it.each(REFUSED.map((v) => [v.name, v] as const))('refused: %s', (_name, v) => {
    const text = textOf(v);
    let value: unknown;
    expect(() => { value = JSON.parse(text); }).not.toThrow(); // JSON.parse reads it: the rule is the reader's own
    expect(strayCodePointOf(value)).toBe(v.holds);
    let thrown: unknown;
    try { parseIJson(text); } catch (err) { thrown = err; }
    expect(thrown instanceof RangeError && (thrown as RangeError).message.includes(v.holds as string) && /clause 2\.1/.test((thrown as RangeError).message)).toBe(true);
  });
  it.each(TAKEN.map((v) => [v.name, v] as const))('read: %s', (_name, v) => {
    const text = textOf(v);
    expect(strayCodePointOf(JSON.parse(text))).toBeNull();
    expect(parseIJson(text)).toEqual(JSON.parse(text));
  });
  it('a surrogate that is no half of a pair, as it is in a text (no UTF-8 bytes hold one, so the table has none)', () => {
    const text = `["${String.fromCharCode(0xd800)}"]`;
    expect(() => JSON.parse(text)).not.toThrow();
    expect(strayCodePointOf(JSON.parse(text))).toBe('a surrogate that is no half of a pair');
    expect(() => parseIJson(text)).toThrow(/no half of a pair/);
  });
  it('a nesting 5000 deep: found at the bottom, and no stack overflow', () => {
    expect(() => parseIJson(`${'['.repeat(5000)}"\\ud800"${']'.repeat(5000)}`)).toThrow(/no half of a pair/);
    expect(() => parseIJson(`${'{"a":'.repeat(5000)}"\\uffff"${'}'.repeat(5000)}`)).toThrow(/noncharacter/);
    // A clean text of the same depth is read. (No deep compare here: a compare of two values 5000 deep is the test's own recursion.)
    expect(() => parseIJson(`${'['.repeat(5000)}"\\ud83d\\ude00"${']'.repeat(5000)}`)).not.toThrow();
  });
  it('a member name twice is still refused, and first', () => {
    expect(() => parseIJson('{"a":"\\ud800","a":1}')).toThrow(/appears twice/);
  });
});
