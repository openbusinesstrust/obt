/**
 * 🔒 The table of Part 6 clause 5.5 (the codes of the reader of the signed issuer list) is the reader's own table
 * (src/issuerList.mjs, ISSUER_LIST_CODES): code for code, each with its row of Part 5, in the order of the read.
 * A code that the reader gains, loses or moves changes Part 6 in the same change, and the other way.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { ISSUER_LIST_CODES, ISSUER_LIST_BAD_LIST_ROWS } from '../src/issuerList.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Part 6 where it is: in `spec/` beside the packages, or in a `spec/` folder one level under `docs/`. */
const PART6 = ((): string | undefined => {
  const name = 'obt-part6-checking-and-tests.md';
  const root = path.join(HERE, '../../..');
  const docs = path.join(root, 'docs');
  const under = fs.existsSync(docs) ? fs.readdirSync(docs).map((d) => path.join(docs, d, 'spec', name)) : [];
  return [path.join(root, 'spec', name), ...under].find((f) => fs.existsSync(f));
})();

/** The rows of the table of clause 5.5: [the code, the cell of its Part 5 rows], in the order of the text. */
function tableOf(part6: string): Array<[string, string]> {
  const lines = part6.split('\n');
  const at = lines.findIndex((l) => /^### 5\.5 /.test(l));
  if (at < 0) return [];
  const end = lines.findIndex((l, i) => i > at && /^#{2,3} /.test(l));
  return lines.slice(at, end < 0 ? undefined : end).map((l) => /^\| `([a-z0-9_]+)` \| ([^|]+) \|/.exec(l)).filter((m): m is RegExpExecArray => m !== null).map((m) => [m[1]!, m[2]!.trim()]);
}
/** A cell of rows as a list: `4-05`; `4-01 to 4-04, 8-02` (a range of one clause, and more rows after a comma). */
function rowsOf(cell: string): string[] {
  return cell.split(',').map((x) => x.trim()).flatMap((x) => {
    const range = /^(\d+)-(\d{2}) to (\d+)-(\d{2})$/.exec(x);
    if (range === null) return [x];
    if (range[1] !== range[3]) throw new Error(`a range of rows stays in one clause: ${x}`);
    return Array.from({ length: Number(range[4]) - Number(range[2]) + 1 }, (_, i) => `${range[1]}-${String(Number(range[2]) + i).padStart(2, '0')}`);
  });
}

describe('🔒 Part 6 clause 5.5 is the reader\'s own table of codes', () => {
  it('Part 6 is in reach, and its clause 5.5 has a table', () => {
    expect(PART6, 'obt-part6-checking-and-tests.md beside the packages').not.toBeUndefined();
    expect(tableOf(fs.readFileSync(PART6!, 'utf8')).length).toBeGreaterThan(0);
  });
  it('code for code, in the order of the read, each with its row of Part 5', () => {
    const table = tableOf(fs.readFileSync(PART6!, 'utf8'));
    const codes = Object.keys(ISSUER_LIST_CODES).filter((c) => c !== 'ok');
    expect(table.map(([code]) => code)).toEqual(codes);
    for (const [code, cell] of table) {
      const rows = rowsOf(cell);
      // A list that breaks the form names the row that it breaks: the table gives each of them.
      if (code === 'bad_list') expect(rows, code).toEqual([...ISSUER_LIST_BAD_LIST_ROWS]);
      else expect(rows, code).toEqual([ISSUER_LIST_CODES[code as keyof typeof ISSUER_LIST_CODES]]);
    }
  });
  it('the rows of a broken form start with the code\'s own row', () => {
    expect(ISSUER_LIST_BAD_LIST_ROWS[0]).toBe(ISSUER_LIST_CODES.bad_list);
    expect(new Set(ISSUER_LIST_BAD_LIST_ROWS).size).toBe(ISSUER_LIST_BAD_LIST_ROWS.length);
  });
  it('the reading of a cell: one row, a range, a range and a row more', () => {
    expect(rowsOf('4-05')).toEqual(['4-05']);
    expect(rowsOf('4-01 to 4-04')).toEqual(['4-01', '4-02', '4-03', '4-04']);
    expect(rowsOf('4-01 to 4-04, 8-02')).toEqual(['4-01', '4-02', '4-03', '4-04', '8-02']);
    expect(() => rowsOf('4-01 to 5-02')).toThrow(/one clause/);
  });
});
