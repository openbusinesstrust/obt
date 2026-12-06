/** OBT-RCP-5.1-09: a member name twice in one object, at any depth, is found; the same name in two objects is not. */
import { describe, it, expect } from 'vitest';
import { duplicateMemberName } from '../iJson.js';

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
