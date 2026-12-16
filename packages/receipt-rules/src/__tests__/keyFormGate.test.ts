/**
 * The key check reads a member only in its form, by the gate it shares with the receipt check (formGate.ts; Part 1
 * OBT-KEY-5.1-01 and 5.1-05, which apply Part 3 OBT-RCP-5.1-12): a member that sits only at the other level never
 * takes the place of the member at its own level, and of a member that must be there and is not, has another type or
 * sits only at the other level, no rule reads a member inside it, as there or as absent.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkKeyClaims } from '../keyCheck.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
/** The spec's `business-key-v0` folder: the first `spec/business-key-v0` with a vectors file, at most three folders down. */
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
type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
interface Key { [k: string]: Json; iat: number; obt: { [k: string]: Json } }
const BASE = (JSON.parse(fs.readFileSync(path.join(specKeyDir(), 'vectors.json'), 'utf8')) as { valid: Array<{ claims: Key }> }).valid[0].claims;
const key = (): Key => structuredClone(BASE);
const onlySchema = (failures: string[]): boolean => failures.length > 0 && failures.every((f) => f.startsWith('schema: '));

describe('OBT-KEY-5.1-05: the key check reads a member only in its form (the gate of formGate.ts)', () => {
  it('the example key is valid, issued or not', () => {
    expect(checkKeyClaims(key())).toEqual({ ok: true, failures: [] });
    expect(checkKeyClaims(key(), { issued: true })).toEqual({ ok: true, failures: [] });
  });

  it('a date that sits only in obt is not read in place of the date at the top level', () => {
    const later = key();
    later.obt.iat = later.iat + 1; // nbf equals the top level's iat: no rule reads this one
    expect(checkKeyClaims(later).failures).toEqual(['schema: /obt must NOT have additional properties']);
    const before = key();
    before.obt.exp = before.iat - 5;
    expect(checkKeyClaims(before).failures).toEqual(['schema: /obt must NOT have additional properties']);
  });

  it('a business that sits only at the top level is out of its form: no rule reads it, or a member of it', () => {
    const top = key();
    top.business = { ...(top.obt.business as { [k: string]: Json }), tax_id: 'DE123456789' };
    delete top.obt.business;
    for (const issued of [false, true]) {
      expect(checkKeyClaims(top, { issued }).failures, String(issued)).toEqual([
        'schema: / must NOT have additional properties', "schema: /obt must have required property 'business'",
      ]);
    }
  });

  it('of a business of another type no member is absent: the issued key misses nothing, and checked names no member the key does not state', () => {
    const other = key();
    other.obt.business = 'a business';
    for (const issued of [false, true]) {
      const r = checkKeyClaims(other, { issued });
      expect(onlySchema(r.failures), `${String(issued)}: ${r.failures.join(' | ')}`).toBe(true);
    }
  });

  it('a date after the year 9999 is refused by the schema alone (Annex A.1 numericDate): no rule of the key repeats it', () => {
    for (const member of ['iat', 'nbf', 'exp']) {
      const late = key();
      late[member] = 253_402_300_800;
      expect(checkKeyClaims(late).failures, member).toEqual([`schema: /${member} must be <= 253402300799`]);
    }
  });
});
