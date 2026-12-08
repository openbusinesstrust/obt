/**
 * OBT-RCP-5.1-09 (I-JSON, RFC 7493): one table of cases, run against the checker's own copy of duplicateMemberName and
 * the rules package's (packages/receipt-rules/src/iJson.ts), so the two copies stay one rule. Then where the checker
 * uses it: a JOSE header, a payload and a disclosure with a member name twice, a byte order mark, bytes that are not
 * UTF-8. (The signed vectors in fixtures/vectors.json hold the same for a sealed receipt and a status list token.)
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { duplicateMemberName as checkerCopy, parseIJson, strayCodePointOf as checkerStray } from '../src/iJson.mjs';
import { duplicateMemberName as rulesCopy, strayCodePointOf as rulesStray } from '../../receipt-rules/src/iJson.js';
import { strayCodePointOf as conformanceStray } from '../../obt-vat-conformance/src/index.mjs';
import { checkReceipt, decodeJws } from '../src/index.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { readVectors, optionsOf, FIXTURES } from './vectorOptions.mjs';

const TWICE: Array<[string, string]> = [
  ['{"a":1,"a":2}', 'a'],
  ['{"business":{"tax_id":"PT123456780","tax_id":"PT500000001"}}', 'tax_id'],
  ['{"x":[{"k":1},{"k":2,"k":3}]}', 'k'],
  ['{"typ":"dc+sd-jwt","t\\u0079p":"x"}', 'typ'],
  ['{"a\\\\":1,"a\\u005c":2}', 'a\\'],
  ['{"q\\"":1,"q\\u0022":2}', 'q"'],
  ['{"\\ud83d\\ude00":1,"😀":2}', '😀'],
  ['{"__proto__":1,"__proto__":2}', '__proto__'],
  [' {\t"a"\r\n:\n1 , "a" :2 } ', 'a'],
  ['{"s":"{\\"a\\":1,\\"a\\":2}","a":[],"a":{}}', 'a'],
];
const ONCE = [
  '{"a":1,"b":{"a":2}}',
  '{"a":"a:\\"a\\":1","b":["a","a"]}',
  '[{"a":1},{"a":2}]',
  '{"a":"}","b":"{"}',
  '{"e\\u0301":1,"é":2}',
  '"a"',
  '{}',
  '[]',
];

describe('🔴 duplicateMemberName: the checker\'s copy and the rules package\'s give one answer (RFC 7493 clause 2.3)', () => {
  it.each(TWICE)('%s has %s twice', (text, name) => {
    expect(() => JSON.parse(text)).not.toThrow();
    expect(checkerCopy(text)).toBe(name);
    expect(rulesCopy(text)).toBe(name);
    expect(() => parseIJson(text)).toThrow(/appears twice/);
  });
  it.each(ONCE)('%s has no name twice', (text) => {
    expect(() => JSON.parse(text)).not.toThrow();
    expect(checkerCopy(text)).toBeNull();
    expect(rulesCopy(text)).toBeNull();
    expect(parseIJson(text)).toEqual(JSON.parse(text));
  });
  it('a nesting 5000 deep', () => {
    const deep = `${'{"a":'.repeat(5000)}{"b":1,"b":2}${'}'.repeat(5000)}`;
    expect(checkerCopy(deep)).toBe('b');
    expect(rulesCopy(deep)).toBe('b');
  });
});

describe('🔴 strayCodePointOf: the checker\'s copy, the rules package\'s and the conformance package\'s give one answer on the one table (RFC 7493 clause 2.1)', () => {
  const table = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'i-json-vectors.json'), 'utf8')) as { vectors: Array<{ name: string; text_b64url: string; holds: string | null }> };
  it.each(table.vectors.map((v) => [v.name, v] as const))('%s', (_name, v) => {
    const value: unknown = JSON.parse(Buffer.from(v.text_b64url, 'base64url').toString('utf8'));
    expect(checkerStray(value)).toBe(v.holds);
    expect(rulesStray(value)).toBe(v.holds);
    expect(conformanceStray(value)).toBe(v.holds);
  });
  it('the three copies agree on values that no table holds', () => {
    const lone = String.fromCharCode(0xdc00);
    for (const value of [lone, [lone], { [lone]: 1 }, { a: { b: [`x${lone}`] } }, 'plain', 7, null, [], {}, [[[['\ud83d\ude00']]]]]) {
      expect(rulesStray(value), JSON.stringify(value)).toBe(checkerStray(value));
      expect(conformanceStray(value), JSON.stringify(value)).toBe(checkerStray(value));
    }
  });
});

const b64u = (s: string | Uint8Array) => Buffer.from(s).toString('base64url');
const valid = fs.readFileSync(path.join(FIXTURES, 'receipt-valid.sd-jwt'), 'utf8').trim();
const [jwt, ...rest] = valid.split('~');
const [h, p, sig] = jwt!.split('.');
const text = (seg: string) => Buffer.from(seg, 'base64url').toString('utf8');

describe('🔴 the checker reads JOSE text only as I-JSON in UTF-8', () => {
  it('decodeJws refuses a header or a payload with a member name twice', () => {
    expect(() => decodeJws(`${b64u(`{"x5c":[],${text(h!).slice(1)}`)}.${p}.${sig}`)).toThrow(/"x5c" appears twice/);
    expect(() => decodeJws(`${h}.${b64u(`{"iat":1,${text(p!).slice(1)}`)}.${sig}`)).toThrow(/"iat" appears twice/);
    expect(decodeJws(jwt!).payload.iss_reg_id).toBeTypeOf('string');
  });
  it('decodeJws refuses a byte order mark and bytes that are not UTF-8, never reads them', () => {
    expect(() => decodeJws(`${b64u(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text(h!))]))}.${p}.${sig}`)).toThrow();
    const overlong = Buffer.concat([Buffer.from('{"A":1,"'), Buffer.from([0xc1, 0x81]), Buffer.from('":2}')]);
    expect(() => decodeJws(`${h}.${b64u(overlong)}.${sig}`)).toThrow();
  });
  it('a disclosure with a member name twice: step disclosures, bad_disclosure', async () => {
    const file = readVectors() as { defaults: Record<string, unknown> };
    const extra = b64u(JSON.stringify(['c2FsdHNhbHRzYWx0c2FsdA', 'x', { k: 1 }]).replace('{"k":1}', '{"k":1,"k":2}'));
    const r = await checkReceipt([jwt, ...rest.slice(0, -1), extra, ''].join('~'), optionsOf({ receipt: 'receipt-valid.sd-jwt' }, file.defaults, checkReceiptClaims));
    const step = r.steps.find((s) => s.id === 'disclosures');
    expect(r.verdict).toBe('not_valid');
    expect(step).toMatchObject({ ok: false, code: 'bad_disclosure' });
    expect(step?.detail).toMatch(/"k" appears twice/);
  });
});
