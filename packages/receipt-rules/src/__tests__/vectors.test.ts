/**
 * The receipt rules against the specification's own files: the claim vectors (`spec/receipt-v0/vectors.json`, made
 * from the spec's cases) and the data the rules read, which are copies of the spec's. A checker in another language
 * proves itself on the same vectors.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims } from '../receiptCheck.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');

/** The spec's `receipt-v0` folder: the first `spec/receipt-v0` with a vectors file, at most three folders down from the repository root. */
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

const SPEC = specReceiptDir();
interface Vector { name: string; refused_by?: string; claims: Record<string, unknown> }
const vectors = JSON.parse(fs.readFileSync(path.join(SPEC, 'vectors.json'), 'utf8')) as { format: string; valid: Vector[]; invalid: Vector[] };
/** A failure's rule: the name before its first ":" ("OBT-RCP-5.2-05: exp ...", "schema: /decisions/0 ..."). */
const ruleOf = (failure: string) => failure.slice(0, failure.indexOf(':'));

describe('the receipt rules say what the spec\'s claim vectors say', () => {
  it('the vectors file is v0, with valid and broken claims', () => {
    expect(vectors.format).toBe('obt-receipt-claim-vectors/v0');
    expect(vectors.valid.length).toBeGreaterThan(5);
    expect(vectors.invalid.length).toBeGreaterThan(90);
  });
  it('every valid vector is accepted', () => {
    expect(vectors.valid.filter((v) => !checkReceiptClaims(v.claims).ok).map((v) => v.name)).toEqual([]);
  });
  it('every broken vector is refused, with its rule among the reasons', () => {
    const wrong = vectors.invalid.filter((v) => {
      const r = checkReceiptClaims(v.claims);
      return r.ok || !r.failures.map(ruleOf).includes(v.refused_by ?? '');
    }).map((v) => v.name);
    expect(wrong).toEqual([]);
  });
});

describe('the data the rules read are the spec\'s files, byte for byte', () => {
  it.each(['receipt-v0.schema.json', 'pt-annex-v0.json', 'en16931-code-lists.json'])('%s', (file) => {
    expect(fs.readFileSync(path.join(HERE, '../data', file)).equals(fs.readFileSync(path.join(SPEC, file)))).toBe(true);
  });
});
