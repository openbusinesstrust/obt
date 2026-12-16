/**
 * OBT Part 3 OBT-RCP-5.5-02: each line of the document is covered by exactly one decision. The check works in the
 * number of RANGES, never of lines: a receipt of a few values that names a million lines many times is answered at
 * once. This file holds two things:
 *   1. The answer is the answer of a walk line by line (the rule as it reads), on some ten thousand inputs: small
 *      ones of every shape, and longer ones where each kind of failure passes the 64 that are listed, over many runs.
 *   2. Inputs made to be slow are answered in well under a second: ranges that repeat, that sit inside one another,
 *      that step over one another, in rising and in falling order.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims } from '../receiptCheck.js';
import { MAX_LINES, lineCoverageFailures } from '../lineCoverage.js';
import { MAX_FAILURES_LISTED } from '../claimSize.js';

/**
 * The rule as it reads, line by line: for small inputs only (its work is in the number of lines). Past
 * MAX_FAILURES_LISTED lines of one kind, one line counts the rest.
 */
function lineByLine(linesOfEach: unknown[][], lineCount: number): string[] {
  const out: string[] = [];
  const lineNumber = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_LINES;
  const seen = new Set<number>();
  let twice = 0;
  for (const lines of linesOfEach) {
    let last = 0;
    for (const range of lines) {
      const [a, b] = Array.isArray(range) ? (range as unknown[]) : [];
      if (!lineNumber(a) || !lineNumber(b)) continue;
      if (a > b || a <= last) out.push(`range [${a}, ${b}] is not ascending`);
      last = b;
      for (let n = a; n <= b; n += 1) {
        if (seen.has(n) && ++twice <= MAX_FAILURES_LISTED) out.push(`line ${n} is in two decisions`);
        seen.add(n);
      }
    }
  }
  if (twice > MAX_FAILURES_LISTED) out.push(`${twice - MAX_FAILURES_LISTED} more lines are in two decisions`);
  let missing = 0;
  for (let n = 1; n <= lineCount; n += 1) if (!seen.has(n) && ++missing <= MAX_FAILURES_LISTED) out.push(`line ${n} has no decision`);
  if (missing > MAX_FAILURES_LISTED) out.push(`${missing - MAX_FAILURES_LISTED} more lines have no decision`);
  let beyond = 0;
  for (const n of seen) if (n > lineCount && ++beyond <= MAX_FAILURES_LISTED) out.push(`line ${n} does not exist`);
  if (beyond > MAX_FAILURES_LISTED) out.push(`${beyond - MAX_FAILURES_LISTED} more lines do not exist`);
  return out;
}

/** Numbers from a seed, the same on every run (no clock, no random source). */
function numbersFrom(seed: number): (below: number) => number {
  let state = seed >>> 0;
  return (below) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * below);
  };
}

/** The time of the fastest of three runs, in milliseconds: one slow run on a busy machine says nothing. */
function fastestOf3<T>(run: () => T): { ms: number; value: T } {
  let best = Infinity;
  let value = run();
  for (let i = 0; i < 3; i += 1) {
    const start = performance.now();
    value = run();
    best = Math.min(best, performance.now() - start);
  }
  return { ms: best, value };
}
const REST = ['more lines are in two decisions', 'more lines have no decision', 'more lines do not exist'];

describe('OBT-RCP-5.5-02: the walk over the line ranges', () => {
  it('answers as a walk line by line, on small inputs of every shape', () => {
    const next = numbersFrom(20261213);
    let withFailure = 0;
    for (let sample = 0; sample < 12_000; sample += 1) {
      const top = 1 + next(40); // the largest line number of this sample
      const linesOfEach: unknown[][] = Array.from({ length: 1 + next(4) }, () => Array.from({ length: next(6) }, () => {
        const a = 1 + next(top);
        switch (next(24)) {
          // What is no range: a word, a number, nothing, a list of another length, a list in a list, a text of digits.
          case 0: return 'all';
          case 1: return a;
          case 2: return null;
          case 3: return [a];
          case 4: return [[a, a]];
          case 5: return [String(a), String(a)];
          // A range with a number that is no line number: 0, a fraction, a negative zero, a number past the bound.
          case 6: return [0, a];
          case 7: return [a, 1.5];
          case 8: return [-0, a];
          case 9: return [MAX_LINES + 1, MAX_LINES + 2];
          case 10: return [a, MAX_LINES + 1];
          // A range of two line numbers and a third value; a range whose end is before its start.
          case 11: return [a, a, a];
          case 12: return [a, 1 + next(top)];
          default: return [a, Math.min(top, a + next(6))];
        }
      }));
      const lineCount = 1 + next(top + 3);
      const want = lineByLine(linesOfEach, lineCount);
      if (want.length > 0) withFailure += 1;
      expect(lineCoverageFailures(linesOfEach, lineCount), JSON.stringify({ linesOfEach, lineCount })).toEqual(want);
    }
    expect(withFailure).toBeGreaterThan(6_000);
  });

  it('answers as a walk line by line where each kind of failure passes the 64 that are listed, over many runs', () => {
    const next = numbersFrom(70);
    const past = [0, 0, 0]; // the samples with a line that counts the rest, for each kind
    const runsPast = [0, 0, 0]; // of them, those whose listed lines are not one run of line numbers
    for (let sample = 0; sample < 4_000; sample += 1) {
      const top = 200 + next(500);
      const linesOfEach: unknown[][] = Array.from({ length: 1 + next(8) }, () => Array.from({ length: 1 + next(12) }, () => {
        const a = 1 + next(top);
        return [a, Math.min(top, a + next(next(4) === 0 ? 120 : 12))];
      }));
      const lineCount = 1 + next(top + 100);
      const want = lineByLine(linesOfEach, lineCount);
      expect(lineCoverageFailures(linesOfEach, lineCount), JSON.stringify({ linesOfEach, lineCount })).toEqual(want);
      for (const [kind, rest] of REST.entries()) {
        if (!want.some((f) => f.endsWith(rest))) continue;
        past[kind] += 1;
        const listed = want.filter((f) => f.startsWith('line ') && f.endsWith(rest.slice('more lines '.length).replace('are in', 'is in').replace('have no', 'has no').replace('do not', 'does not'))).map((f) => Number(f.split(' ')[1]));
        if (listed.some((n, i) => i > 0 && n !== listed[i - 1] + 1)) runsPast[kind] += 1;
      }
    }
    for (const kind of [0, 1, 2]) {
      expect(past[kind], REST[kind]).toBeGreaterThan(300);
      expect(runsPast[kind], `${REST[kind]}, over more than one run`).toBeGreaterThan(200);
    }
  });

  it('lists the first lines of each kind and counts the rest, as the walk line by line does', () => {
    // 100 lines in two decisions, 200 with no decision, 150 that do not exist: more than MAX_FAILURES_LISTED of each.
    const linesOfEach = [[[1, 100], [301, 450]], [[1, 100]]];
    const got = lineCoverageFailures(linesOfEach, 300);
    expect(got).toEqual(lineByLine(linesOfEach, 300));
    expect(got.filter((f) => f.endsWith(' is in two decisions'))).toHaveLength(MAX_FAILURES_LISTED);
    expect(got).toContain(`${100 - MAX_FAILURES_LISTED} more lines are in two decisions`);
    expect(got).toContain(`${200 - MAX_FAILURES_LISTED} more lines have no decision`);
    expect(got).toContain(`${150 - MAX_FAILURES_LISTED} more lines do not exist`);
    // The 64 are the first 64 of the kind over ALL runs, not of each run: three runs of 30 lines, of each kind.
    const runs = [[[1, 30], [41, 70], [81, 110], [201, 230], [241, 270], [281, 310]], [[1, 30], [41, 70], [81, 110]]];
    const said = lineCoverageFailures(runs, 150);
    expect(said).toEqual(lineByLine(runs, 150));
    expect(said.filter((f) => f.endsWith(' is in two decisions')).at(-1)).toBe('line 84 is in two decisions');
    expect(said).toContain('26 more lines are in two decisions');
    expect(said.filter((f) => f.endsWith(' does not exist')).at(-1)).toBe('line 284 does not exist');
    expect(said).toContain('26 more lines do not exist');
    // Single lines with gaps of 49 between them: the lines with no decision are listed over two gaps (49, then 15).
    const gaps = [[[1, 1], [51, 51], [101, 101]]];
    expect(lineCoverageFailures(gaps, 101)).toEqual(lineByLine(gaps, 101));
    expect(lineCoverageFailures(gaps, 101).filter((f) => f.endsWith(' has no decision')).at(-1)).toBe('line 66 has no decision');
    // At the edge: exactly MAX_FAILURES_LISTED lines of a kind are all listed, with no line for a rest; one more
    // gives "1 more".
    for (const extra of [0, 1]) {
      const n = MAX_FAILURES_LISTED + extra;
      const edge = [[[1, n], [n + 101, 2 * n + 100]], [[1, n]]]; // n lines in two decisions; n lines past the count; n lines with no decision
      const atEdge = lineCoverageFailures(edge, 2 * n);
      expect(atEdge).toEqual(lineByLine(edge, 2 * n));
      for (const [kind, rest] of [[' is in two decisions', REST[0]], [' has no decision', REST[1]], [' does not exist', REST[2]]]) {
        expect(atEdge.filter((f) => f.startsWith('line ') && f.endsWith(kind)), `${kind}, ${n}`).toHaveLength(MAX_FAILURES_LISTED);
        expect(atEdge.filter((f) => f.endsWith(rest)), `${rest}, ${n}`).toEqual(extra === 0 ? [] : [`1 ${rest}`]);
      }
    }
    // The lines that do not exist come in the order of the walk: the first range that names one, its lines ascending.
    const order = [[[5, 6]], [[9, 9], [2, 3]]];
    expect(lineCoverageFailures(order, 1).filter((f) => f.endsWith('does not exist'))).toEqual(['line 5 does not exist', 'line 6 does not exist', 'line 9 does not exist', 'line 2 does not exist', 'line 3 does not exist']);
  });

  it('answers at once for ranges made to be slow: the work is in the number of ranges', () => {
    const whole = [1, MAX_LINES];
    // One decision that names every line 128 times; two decisions that name every line 512 times each (over a billion
    // lines, line by line).
    const one = fastestOf3(() => lineCoverageFailures([Array.from({ length: 128 }, () => whole)], MAX_LINES));
    expect(one.value.filter((f) => f === 'range [1, 1000000] is not ascending')).toHaveLength(127);
    expect(one.value.at(-1)).toBe(`${127 * MAX_LINES - MAX_FAILURES_LISTED} more lines are in two decisions`);
    expect(one.ms).toBeLessThan(500);
    const two = fastestOf3(() => lineCoverageFailures([Array.from({ length: 512 }, () => whole), Array.from({ length: 512 }, () => whole)], 1));
    expect(two.value.at(-1)).toBe(`${MAX_LINES - 1 - MAX_FAILURES_LISTED} more lines do not exist`);
    expect(two.value).toContain(`${1023 * MAX_LINES - MAX_FAILURES_LISTED} more lines are in two decisions`);
    expect(two.ms).toBeLessThan(500);
    // The most ranges that a receipt of 100,000 values can hold (about 28,900 in 256 decisions), in the shapes that
    // make a walk over the pieces, or one with no short cut past the covered ones, take the square of their count:
    // apart; each inside the one before it; each around the one before it; steps that overlap; and each of these from
    // the last range to the first.
    const COUNT = 28_900;
    const shapes: Array<[string, (r: number) => number[]]> = [
      ['apart', (r) => [1 + r * 30, 10 + r * 30]],
      ['each inside the one before it', (r) => [1 + r, MAX_LINES - r]],
      ['each around the one before it', (r) => [COUNT - r, MAX_LINES - COUNT + r]],
      ['steps that overlap', (r) => [1 + r * 20, 60 + r * 20]],
    ];
    for (const [name, rangeOf] of shapes) {
      for (const falling of [false, true]) {
        const all = Array.from({ length: COUNT }, (_, r) => rangeOf(falling ? COUNT - 1 - r : r));
        const decisions = Array.from({ length: 256 }, (_, d) => all.slice(d * 113, (d + 1) * 113)).filter((d) => d.length > 0);
        const run = fastestOf3(() => lineCoverageFailures(decisions, MAX_LINES));
        expect(run.value.length, `${name}${falling ? ', falling' : ''}`).toBeGreaterThan(0);
        expect(run.ms, `${name}${falling ? ', falling' : ''}`).toBeLessThan(500);
      }
    }
  }, 60_000);

  it('the receipt check answers at once for a receipt that names a million lines 128 times', () => {
    const vectorsFile = ((): string => {
      let level = [path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')];
      for (let depth = 0; depth < 3; depth += 1) {
        for (const d of level) { const f = path.join(d, 'spec', 'receipt-v0', 'vectors.json'); if (fs.existsSync(f)) return f; }
        level = level.flatMap((d) => fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules').map((e) => path.join(d, e.name)));
      }
      throw new Error('no spec/receipt-v0/vectors.json under the repository');
    })();
    const example = (JSON.parse(fs.readFileSync(vectorsFile, 'utf8')) as { valid: Array<{ claims: { obt: { document: Record<string, unknown>; decisions: Array<Record<string, unknown>> } } }> }).valid[0].claims;
    const claims = structuredClone(example);
    claims.obt.document.line_count = MAX_LINES;
    claims.obt.decisions[0].lines = Array.from({ length: 128 }, () => [1, MAX_LINES]);
    const run = fastestOf3(() => checkReceiptClaims(claims));
    expect(run.value.failures.filter((f) => f.startsWith('schema:'))).toEqual([]);
    expect(run.value.failures[0]).toBe('OBT-RCP-5.5-02: range [1, 1000000] is not ascending');
    expect(run.value.failures.at(-1)).toMatch(/^OBT-CHK-5\.2-04: \d+ more failures, not listed$/);
    expect(run.ms).toBeLessThan(500);
  });
});
