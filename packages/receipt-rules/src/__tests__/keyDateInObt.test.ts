/**
 * OBT Part 1 OBT-KEY-5.1-04, the bound of a date, where the schema does not hold it.
 *
 * The schema bounds `iat`, `nbf` and `exp` at the top level (Annex A.1). A date that sits in `obt` is refused by the
 * schema at `obt` (a name of the top level has no place there, OBT-KEY-5.1-06), not at the date. Such a date is out of
 * its form (5.1-05, Part 3 OBT-RCP-5.1-12 by 5.1-01): it never takes the place of the date at the top level, and no
 * rule reads it (the gate of formGate.ts, 14 December 2026). So no rule turns it into a calendar day. Before the gate
 * the rules read the two levels as one, a date in `obt` took the top level's place, and a line of the check's own named
 * the bound so that a date past the last day a calendar holds did not end the check with "the claims cannot be read
 * past the schema".
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkKeyClaims } from '../keyCheck.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
/** The spec's `business-key-v0` folder: the first `spec/business-key-v0` with a vectors file, at most three folders down from the repository root. */
function specKeyDir(): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) {
      const candidate = path.join(dir, 'spec', 'business-key-v0');
      if (fs.existsSync(path.join(candidate, 'vectors.json'))) return candidate;
    }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
      .map((e) => path.join(dir, e.name)));
  }
  throw new Error('no spec/business-key-v0/vectors.json under the repository');
}
const example = JSON.parse(fs.readFileSync(path.join(specKeyDir(), 'example-claims.json'), 'utf8')) as { obt: Record<string, unknown> } & Record<string, unknown>;
const withInObt = (name: string, value: unknown): unknown => ({ ...example, obt: { ...example.obt, [name]: value } });
const LEVEL = 'schema: /obt must NOT have additional properties';

describe('a date of a key that sits in obt (OBT-KEY-5.1-04, 5.1-06)', () => {
  it('the example is a key', () => {
    expect(checkKeyClaims(example)).toEqual({ ok: true, failures: [] });
  });

  // Whatever the date in `obt`, past the bound or not: the level is refused, and the rules read the top level's dates
  // (the example's, which are right), so nothing else is said and no rule turns the date in `obt` into a day.
  it.each([['iat'], ['nbf'], ['exp']])('%s in obt, past the year 9999 or not: the level is refused, and nothing else is said', (name) => {
    for (const value of [253_402_300_800, 8_640_000_000_000, 8_640_000_000_001, 2 ** 53, 1e300, 253_402_300_799, 0]) {
      expect(checkKeyClaims(withInObt(name, value)), `${name} ${value}`).toEqual({ ok: false, failures: [LEVEL] });
    }
  });
});
