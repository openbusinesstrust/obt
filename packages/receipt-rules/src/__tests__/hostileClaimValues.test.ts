/**
 * A failure line names the rule and says what is wrong in fixed words: never the JavaScript engine's own message (it
 * names the bundle's short names) and never "[object Object]". The receipt's cross-member rules run on claims the
 * schema already refused, so each value of each valid claim vector is swapped for a value of another JSON type, and
 * every failure line is read.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims } from '../receiptCheck.js';
import { checkKeyClaims } from '../keyCheck.js';
import { say, shownValue } from '../shownValue.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');

/** The spec's `receipt-v0` folder: the first `spec/receipt-v0` with a vectors file, at most three folders down (as vectors.test.ts finds it). */
function specReceiptDir(): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) {
      const candidate = path.join(dir, 'spec', 'receipt-v0');
      if (fs.existsSync(path.join(candidate, 'vectors.json'))) return candidate;
    }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
      .map((e) => path.join(dir, e.name)));
  }
  throw new Error('no spec/receipt-v0/vectors.json under the repository');
}
const RECEIPT_SPEC = specReceiptDir();
const receipts = JSON.parse(fs.readFileSync(path.join(RECEIPT_SPEC, 'vectors.json'), 'utf8')) as { valid: { claims: unknown }[] };
const keys = JSON.parse(fs.readFileSync(path.join(RECEIPT_SPEC, '../business-key-v0/vectors.json'), 'utf8')) as { valid: { claims: unknown }[] };

/** Words of the engine's own errors (TypeError, RangeError) that a failure line would carry if a throw leaked into it. */
const ENGINE_WORDS = /is not a function|is not iterable|Cannot read propert|Cannot convert|is not defined|Invalid string length|Maximum call stack|\[object /;
const HOSTILE: unknown[] = [{ a: 1 }, [1, 'x'], 7, null, true, ''];

/** Every place in a JSON value, as a list of keys. */
function placesOf(v: unknown, at: (string | number)[] = []): (string | number)[][] {
  if (v === null || typeof v !== 'object') return [at];
  const kids = Array.isArray(v) ? v.map((x, i) => placesOf(x, [...at, i])) : Object.entries(v).map(([k, x]) => placesOf(x, [...at, k]));
  return [at, ...kids.flat()];
}
function withValueAt(v: unknown, at: (string | number)[], value: unknown): unknown {
  if (at.length === 0) return value;
  const copy = structuredClone(v) as Record<string | number, unknown>;
  let o = copy;
  for (const k of at.slice(0, -1)) o = o[k] as Record<string | number, unknown>;
  o[at[at.length - 1]] = value;
  return copy;
}

describe('a failure line never carries the engine\'s words or "[object Object]"', () => {
  it('shownValue shows text and numbers as they are, a list or an object by its kind', () => {
    expect([shownValue('PT'), shownValue(3), shownValue(null), shownValue(undefined), shownValue([1]), shownValue({ a: 1 })])
      .toEqual(['PT', '3', 'null', 'undefined', 'a list', 'an object']);
    expect(say`report ${0}: ${{ to: 1 }} is neither ${'EU-DRR'}`).toBe('report 0: an object is neither EU-DRR');
  });

  for (const [name, vectors, check] of [
    // The first three valid receipts, and the first one whose law entries carry a LexPin reference (OBT-RCP-5.5-37).
    ['receipt', [...receipts.valid.slice(0, 3), receipts.valid.find((v) => JSON.stringify(v.claims).includes('"ref"'))!], (c: unknown) => checkReceiptClaims(c).failures],
    ['Business Key', keys.valid.slice(0, 3), (c: unknown) => [...checkKeyClaims(c).failures, ...checkKeyClaims(c, { issued: true }).failures]],
  ] as const) {
    it(`${name} claims with each value swapped for another type`, () => {
      const leaks: string[] = [];
      for (const v of vectors) {
        for (const at of placesOf(v.claims).filter((p) => p.length > 0)) {
          for (const value of HOSTILE) {
            for (const line of check(withValueAt(v.claims, at, value))) {
              if (ENGINE_WORDS.test(line)) leaks.push(`${at.join('.')} = ${JSON.stringify(value)}: ${line}`);
            }
          }
        }
      }
      expect(leaks.slice(0, 10)).toEqual([]);
    });
  }
});
