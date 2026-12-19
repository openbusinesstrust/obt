/**
 * 🔒 Part 6's claim about its vectors holds (OBT Part 6 clause 1 and OBT-CHK-6.1-02): every code of clause 5's table of
 * steps is reached by a vector of the signed receipts (fixtures/vectors.json, clause 6.2) or of the signed keys
 * (fixtures/key-vectors.json, clause 6.6), but for the few that Part 6 names with the reason. A new code in the table
 * needs a vector, or Part 6 must name it here, in the same change.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readVectors, readKeyVectors } from './vectorOptions.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Part 6 where it is: in `spec/` beside the packages, or in a `spec/` folder deeper in the tree. */
const PART6 = ((): string | undefined => {
  const name = 'obt-part6-checking-and-tests.md';
  const root = path.join(HERE, '../../..');
  const docs = path.join(root, 'docs');
  const under = fs.existsSync(docs) ? fs.readdirSync(docs).map((d) => path.join(docs, d, 'spec', name)) : [];
  return [path.join(root, 'spec', name), ...under].find((f) => fs.existsSync(f));
})();

/** The codes Part 6 names as reached by no vector, each with its reason (Part 6 clause 6.2 says the same). */
const NOT_BY_A_VECTOR: Readonly<Record<string, string>> = {
  no_status: 'the claim rules refuse a receipt or a key with no status first (bad_claims)',
  einvoice_mismatch: 'the binding of an EN 16931 XML document: its fixtures and expected values are fixtures/xml',
  xml_unreadable: 'the binding of an EN 16931 XML document: its fixtures and expected values are fixtures/xml',
  gobl_rules_off: 'the binding of a GOBL envelope: its fixtures are fixtures/gobl',
  gobl_unconfirmed: 'the binding of a GOBL envelope: its fixtures are fixtures/gobl',
};

/** The codes of clause 5's table (the words in parentheses explain a code; they are not codes). */
function tableCodes(text: string): Set<string> {
  const out = new Set<string>();
  for (const line of text.split('\n')) {
    if (!/^\| `[a-z_]+` \| \d+/.test(line)) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    for (const cell of cells.slice(2)) {
      let plain = cell;
      while (/\([^()]*\)/.test(plain)) plain = plain.replace(/\([^()]*\)/g, '');
      for (const m of plain.matchAll(/`([a-z_]+)`/g)) out.add(m[1]!);
    }
  }
  return out;
}

describe('🔒 every code of Part 6 clause 5 is reached by a vector, or Part 6 says why not', () => {
  it('Part 6 is in reach', () => {
    expect(PART6, 'obt-part6-checking-and-tests.md beside the packages').toBeTruthy();
  });

  it('each code a vector reaches; the rest named, with its reason', () => {
    const codes = tableCodes(fs.readFileSync(PART6!, 'utf8'));
    expect(codes.size).toBeGreaterThan(30);
    const reached = new Set<string>(['ok']);
    for (const file of [readVectors(), readKeyVectors()] as Array<{ vectors: Array<{ expect: { steps: Record<string, string> } }> }>) {
      for (const v of file.vectors) for (const c of Object.values(v.expect.steps)) reached.add(c);
    }
    // The step `listed_facts` passes when a fact is not named (the key's other facts hold), so its code is in no
    // vector's list of steps that did not pass: a key vector says it with `expect.facts_not_listed` (OBT-KEY-8-05).
    for (const v of (readKeyVectors() as { vectors: Array<{ expect: { facts_not_listed?: string[] | null } }> }).vectors) {
      if ((v.expect.facts_not_listed ?? []).length > 0) reached.add('fact_not_listed');
    }
    // So does the step `status` of a stopped issuer, read as of its last list (Part 3 OBT-RCP-9.6-02): a vector says
    // it with `expect.status_as_of`, the time of the stop.
    for (const file of [readVectors(), readKeyVectors()] as Array<{ vectors: Array<{ expect: { status_as_of?: string | null } }> }>) {
      for (const v of file.vectors) if (typeof v.expect.status_as_of === 'string') reached.add('as_of_last_list');
    }
    expect([...codes].filter((c) => !reached.has(c) && !(c in NOT_BY_A_VECTOR)).sort(), 'a code with no vector').toEqual([]);
    // An exception that a vector now reaches, or that the table no longer has, goes from the list.
    expect(Object.keys(NOT_BY_A_VECTOR).filter((c) => reached.has(c) || !codes.has(c)).sort(), 'an exception that is no longer one').toEqual([]);
  });

  it('Part 6 names the same exceptions as this list', () => {
    const text = fs.readFileSync(PART6!, 'utf8');
    const named = /The codes no vector reaches:\s+([^.]*)\./.exec(text)?.[1] ?? '';
    expect([...named.matchAll(/`([a-z_]+)`/g)].map((m) => m[1]).sort()).toEqual(Object.keys(NOT_BY_A_VECTOR).sort());
  });
});
