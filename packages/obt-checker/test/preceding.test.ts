/**
 * DRAFT. A note's receipt and the receipt of the document it corrects, checked together (src/preceding.mjs; OBT Part 6
 * OBT-CHK-5.4-01) on its vectors (fixtures/preceding-vectors.json). Each expectation is written by hand in the
 * generator of the vectors (not published).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as preceding from '../src/preceding.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
interface Vector { name: string; note: Record<string, unknown>; preceding: Record<string, unknown>; expect: { code: string; entry?: Record<string, unknown> } }
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/preceding-vectors.json'), 'utf8')) as {
  vectors: Vector[]; throws: Array<{ name: string; note: unknown; preceding: unknown }>;
};

describe('🔴 DRAFT, OBT-CHK-5.4-01: a note and the document it corrects', () => {
  it('each name once; every code of the check has a vector; the list of codes is frozen', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const codes = new Set(file.vectors.map((v) => v.expect.code));
    for (const code of preceding.PRECEDING_CODES) expect(codes, code).toContain(code);
    expect([...preceding.PRECEDING_CODES]).toEqual(['ok', 'preceding_absent', 'preceding_mismatch']);
    expect(Object.isFrozen(preceding.PRECEDING_CODES)).toBe(true);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', (_name, v) => {
    const r = preceding.checkPreceding(v.note, v.preceding);
    expect(r.code, v.name).toBe(v.expect.code);
    expect(r.ok).toBe(r.code === 'ok');
    // A pair that passes names the entry; a refusal names why, in the check's own words.
    if (r.ok) expect(r.entry).toEqual(v.expect.entry);
    else expect(typeof r.detail === 'string' && r.detail.length > 0 && r.detail.length <= 200).toBe(true);
  });
  it.each(file.throws.map((t) => [t.name, t] as const))('the caller\'s own error, never an answer: %s', (_name, t) => {
    // The check's OWN error, with its own words: not an error that a missing member happens to make.
    let thrown: unknown;
    try { preceding.checkPreceding(t.note as never, t.preceding as never); } catch (err) { thrown = err; }
    expect(thrown instanceof TypeError && /two objects/.test((thrown as TypeError).message)).toBe(true);
  });
  it('the types: a pair that passes names the entry', () => {
    const v = file.vectors[0]!;
    const r: preceding.PrecedingResult = preceding.checkPreceding(v.note, v.preceding);
    expect(r.ok && r.entry.number).toBe('FT 2027/12');
  });
});
