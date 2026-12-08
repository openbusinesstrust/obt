/** OBT-RCP-5.1-09: a member name twice in one object, at any depth, is found; the same name in two objects is not. */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { duplicateMemberName, strayCodePointOf, strayMemberOf, strayMemberText } from '../iJson.js';

describe('duplicateMemberName (RFC 7493 clause 2.3)', () => {
  it.each([
    ['{"a":1,"a":2}', 'a'],
    ['{"business":{"tax_id":"PT123456780","tax_id":"PT500000001"}}', 'tax_id'],
    ['{"x":[{"k":1},{"k":2,"k":3}]}', 'k'],
    ['{"typ":"dc+sd-jwt","t\\u0079p":"x"}', 'typ'],
    [' { "a" : 1 , "a" :2 } ', 'a'],
  ])('%s has %s twice', (text, name) => {
    expect(() => JSON.parse(text)).not.toThrow();
    expect(duplicateMemberName(text)).toBe(name);
  });
  it.each([
    '{"a":1,"b":{"a":2}}',
    '{"a":"a:\\"a\\":1","b":["a","a"]}',
    '[{"a":1},{"a":2}]',
    '{"a":"}","b":"{"}',
    '"a"',
    '{}',
  ])('%s has no name twice', (text) => {
    expect(() => JSON.parse(text)).not.toThrow();
    expect(duplicateMemberName(text)).toBeNull();
  });
});

/** RFC 7493 clause 2.1: the ONE table of cases for every I-JSON reader of OBT (the standalone checker's fixture). */
describe('strayCodePointOf (RFC 7493 clause 2.1): the one table of cases', () => {
  const table = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../obt-checker/fixtures/i-json-vectors.json'), 'utf8')) as {
    vectors: Array<{ name: string; text_b64url: string; holds: string | null }>;
  };
  it('the table holds both kinds and texts that are read', () => {
    expect(table.vectors.filter((v) => v.holds === 'a surrogate that is no half of a pair').length).toBeGreaterThan(0);
    expect(table.vectors.filter((v) => v.holds === 'a noncharacter').length).toBeGreaterThan(0);
    expect(table.vectors.filter((v) => v.holds === null).length).toBeGreaterThan(0);
  });
  it.each(table.vectors.map((v) => [v.name, v] as const))('%s', (_name, v) => {
    const text = Buffer.from(v.text_b64url, 'base64url').toString('utf8');
    expect(() => JSON.parse(text)).not.toThrow();
    expect(strayCodePointOf(JSON.parse(text))).toBe(v.holds);
  });
});

/** For a signer: the same rule, with the member's place. */
describe('strayMemberOf (RFC 7493 clause 2.1): what, and where', () => {
  const table = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../../obt-checker/fixtures/i-json-vectors.json'), 'utf8')) as {
    vectors: Array<{ name: string; text_b64url: string; holds: string | null }>;
  };
  it.each(table.vectors.map((v) => [v.name, v] as const))('the one table: %s', (_name, v) => {
    const value: unknown = JSON.parse(Buffer.from(v.text_b64url, 'base64url').toString('utf8'));
    const stray = strayMemberOf(value);
    expect(stray === null ? null : stray.holds).toBe(v.holds);
    expect(stray === null ? null : stray.holds).toBe(strayCodePointOf(value)); // each row holds one kind
  });
  const LONE = 'a surrogate that is no half of a pair';
  const NONCHAR = 'a noncharacter';
  const lone = String.fromCharCode(0xd800);
  const nonchar = String.fromCharCode(0xffff);
  it.each([
    [{ business: { name: `x${lone}` } }, { holds: LONE, at: 'business.name', inName: false }, `business.name holds ${LONE}`],
    [{ decisions: [{ law: [{ article: 'a' }, { article: nonchar }] }] }, { holds: NONCHAR, at: 'decisions[0].law[1].article', inName: false }, `decisions[0].law[1].article holds ${NONCHAR}`],
    [{ checked: { 'business.tax_id': { evidence: nonchar } } }, { holds: NONCHAR, at: 'checked["business.tax_id"].evidence', inName: false }, `checked["business.tax_id"].evidence holds ${NONCHAR}`],
    [{ 'vct#integrity': lone }, { holds: LONE, at: 'vct#integrity', inName: false }, `vct#integrity holds ${LONE}`],
    [{ business: { [lone]: 1 } }, { holds: LONE, at: 'business', inName: true }, `a member name of business holds ${LONE}`],
    [{ [nonchar]: 1 }, { holds: NONCHAR, at: '', inName: true }, `a member name at the top holds ${NONCHAR}`],
    [lone, { holds: LONE, at: '', inName: false }, `the value holds ${LONE}`],
    [[['a', nonchar]], { holds: NONCHAR, at: '[0][1]', inName: false }, `[0][1] holds ${NONCHAR}`],
  ] as const)('%j', (value, want, text) => {
    const stray = strayMemberOf(value);
    expect(stray).toEqual(want);
    if (stray === null) throw new Error('unreachable');
    expect(strayMemberText(stray)).toBe(text);
  });
  it('the FIRST member in the order of the value, of two that hold one', () => {
    expect(strayMemberOf({ a: nonchar, b: lone })).toEqual({ holds: NONCHAR, at: 'a', inName: false });
    expect(strayMemberOf({ a: { z: lone }, b: nonchar })).toEqual({ holds: LONE, at: 'a.z', inName: false });
    expect(strayMemberOf([['ok'], [lone], nonchar])).toEqual({ holds: LONE, at: '[1][0]', inName: false });
    // A name of an object comes before the texts of its members.
    expect(strayMemberOf({ a: nonchar, [lone]: 1 })).toEqual({ holds: LONE, at: '', inName: true });
  });
  it('a value with none: null; a nesting 5000 deep: found, with no stack overflow', () => {
    expect(strayMemberOf({ a: ['b', { c: 'd' }], e: 7, f: null, g: true })).toBeNull();
    let deep: unknown = lone;
    for (let i = 0; i < 5000; i += 1) deep = [deep];
    expect(strayMemberOf(deep)?.holds).toBe(LONE);
  });
});
