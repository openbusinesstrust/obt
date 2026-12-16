/**
 * OBT Part 3 OBT-RCP-5.5-02: each line of the document is covered by exactly one decision. The walk over the line
 * ranges of the decisions, with work in the number of RANGES, never of lines: a receipt of a few values that names a
 * million lines many times is answered at once.
 */
import { MAX_FAILURES_LISTED } from './claimSize.js';
import { say } from './shownValue.js';

/** The most lines a document has (the schema's `document.line_count` maximum). */
export const MAX_LINES = 1_000_000;
/** A line number of a document: a whole number from 1 to MAX_LINES. */
export const isLineNumber = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= MAX_LINES;

/**
 * The failures of OBT-RCP-5.5-02 over the line ranges of the decisions, in their order (`linesOfEach`: each decision's
 * `lines`): a range that is not ascending, a line in two decisions, a line with no decision, a line that does not
 * exist. The words of each failure, in the order of a walk line by line. Past MAX_FAILURES_LISTED lines of one kind,
 * one line counts the rest.
 */
export function lineCoverageFailures(linesOfEach: ReadonlyArray<ReadonlyArray<unknown>>, lineCount: number): string[] {
  const out: string[] = [];
  // The ranges as they come; each is ascending when it starts after the end of the one before it in its decision.
  const ranges: Array<{ a: number; b: number; ascending: boolean }> = [];
  for (const lines of linesOfEach) {
    let last = 0;
    for (const range of lines) {
      const [a, b] = Array.isArray(range) ? (range as unknown[]) : [];
      if (!isLineNumber(a) || !isLineNumber(b)) continue;
      ranges.push({ a, b, ascending: a <= b && a > last });
      last = b;
    }
  }
  // The starts and the ends of the ranges cut the lines into pieces: piece i is cuts[i] to cuts[i + 1] - 1. A piece is
  // covered once, by the first range that holds it. free(i) is the first piece from i on that no range covers yet
  // (the last cut stands for "none"); it keeps a short cut past the covered pieces, so no piece is passed twice.
  const cuts = [...new Set(ranges.flatMap((r) => (r.a <= r.b ? [r.a, r.b + 1] : [])))].sort((x, y) => x - y);
  const pieceAt = new Map(cuts.map((cut, i) => [cut, i]));
  const next = Int32Array.from({ length: cuts.length }, (_, i) => i);
  const free = (from: number): number => {
    let found = from;
    while (next[found] !== found) found = next[found];
    for (let i = from; next[i] !== found;) { const after = next[i]; next[i] = found; i = after; }
    return found;
  };
  /** The lines `from` to `to` are of one kind: the first MAX_FAILURES_LISTED of the kind are listed, all are counted. */
  const listed = (from: number, to: number, count: number, line: (n: number) => string): number => {
    if (from > to) return count;
    let n = from;
    let counted = count;
    for (; n <= to && counted < MAX_FAILURES_LISTED; n += 1, counted += 1) out.push(line(n));
    return counted + (to - n + 1);
  };
  let twice = 0;
  const beyond: number[] = []; // the first lines past the count, in the order of a walk
  let beyondCount = 0;
  for (const { a, b, ascending } of ranges) {
    if (!ascending) out.push(say`range [${a}, ${b}] is not ascending`);
    if (a > b) continue;
    const end = pieceAt.get(b + 1) as number;
    let at = a; // the first line of the range that is not yet told as new or as seen before
    for (let piece = free(pieceAt.get(a) as number); piece < end; piece = free(piece + 1)) {
      const from = cuts[piece];
      const to = cuts[piece + 1] - 1;
      twice = listed(at, from - 1, twice, (n) => say`line ${n} is in two decisions`);
      if (to > lineCount) {
        const first = Math.max(from, lineCount + 1);
        for (let n = first; n <= to && beyond.length < MAX_FAILURES_LISTED; n += 1) beyond.push(n);
        beyondCount += to - first + 1;
      }
      next[piece] = piece + 1;
      at = to + 1;
    }
    twice = listed(at, b, twice, (n) => say`line ${n} is in two decisions`);
  }
  if (twice > MAX_FAILURES_LISTED) out.push(say`${twice - MAX_FAILURES_LISTED} more lines are in two decisions`);
  let missing = 0;
  let at = 1;
  for (let piece = 0; piece + 1 < cuts.length && at <= lineCount; piece += 1) {
    if (next[piece] === piece) continue; // no range covers this piece
    missing = listed(at, Math.min(cuts[piece] - 1, lineCount), missing, (n) => say`line ${n} has no decision`);
    at = cuts[piece + 1];
  }
  missing = listed(at, lineCount, missing, (n) => say`line ${n} has no decision`);
  if (missing > MAX_FAILURES_LISTED) out.push(say`${missing - MAX_FAILURES_LISTED} more lines have no decision`);
  for (const n of beyond) out.push(say`line ${n} does not exist`);
  if (beyondCount > MAX_FAILURES_LISTED) out.push(say`${beyondCount - MAX_FAILURES_LISTED} more lines do not exist`);
  return out;
}
