/**
 * The one place that knows where OBT's own names are in a JWT (src/obtClaim.mjs; OBT Part 0, the naming rule): the top
 * level holds registered names and `obt`; every name of OBT's own is a member of `obt`.
 */
import { describe, it, expect } from 'vitest';
import { EAA_NAMES, OBT_CLAIM, TOP_NAMES, claimsOf, notAsSigned, readClaims, readClaimsOfCompact } from '../src/obtClaim.mjs';

const FROM = 'obt-key:sha256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const compactOf = (payload: unknown) => `e30.${Buffer.from(typeof payload === 'string' ? payload : JSON.stringify(payload), 'utf8').toString('base64url')}.AAAA`;

describe('🔴 the naming rule: registered names at the top level, OBT\'s own names in `obt`', () => {
  it('the one claim, and the names of the top level', () => {
    expect(OBT_CLAIM).toBe('obt');
    expect([...TOP_NAMES]).toEqual(['iss', 'iat', 'nbf', 'exp', 'jti', 'aud', 'cnf', 'status', 'nonce', 'sd_hash', '_sd', '_sd_alg', 'vct', 'vct#integrity']);
    expect(Object.isFrozen(TOP_NAMES)).toBe(true);
    expect(TOP_NAMES).not.toContain('obt');
  });
  it('a reader gets one flat object: the standard claims and the members of `obt`', () => {
    const r = readClaims({ iat: 7, obt: { from: FROM, permit: 'p' } }, ['iat']);
    expect(r).toEqual({ ok: true, claims: { iat: 7, from: FROM, permit: 'p' }, own: { from: FROM, permit: 'p' } });
    // A standard name that the document lists may be absent: its own reader says whether it must be there.
    expect(readClaims({ obt: { got: 'x' } }, ['iat', 'exp'])).toEqual({ ok: true, claims: { got: 'x' }, own: { got: 'x' } });
    expect(readClaims({ obt: {} })).toEqual({ ok: true, claims: {}, own: {} });
    // The answer is a copy: a change of it changes nothing of the payload.
    const payload = { iat: 7, obt: { from: FROM } };
    const read = readClaims(payload, ['iat']);
    if (!read.ok) throw new Error('not read');
    read.claims.from = 'changed'; read.own.from = 'changed';
    expect(payload.obt.from).toBe(FROM);
  });
  it('🔴 both levels are closed: no name of OBT\'s own at the top level, no registered name in `obt`', () => {
    const refused = (payload: unknown, top: Parameters<typeof readClaims>[1] = ['iat']) => { const r = readClaims(payload, top); return r.ok ? 'read' : r.detail; };
    // The form of before the rule: OBT's own names at the top level.
    expect(refused({ iat: 7, from: FROM, permit: 'p' })).toMatch(/no object `obt`/);
    expect(refused({ iat: 7, from: FROM, obt: { permit: 'p' } })).toMatch(/the top level of this document holds only `iat` and `obt`/);
    // A registered name that this document does not list.
    expect(refused({ iat: 7, exp: 9, obt: {} })).toMatch(/holds only `iat` and `obt`/);
    expect(refused({ iat: 7, obt: {} }, [])).toMatch(/holds only `obt` alone/);
    // `obt` is an object.
    for (const obt of [1, 'x', null, [], true]) expect(refused({ iat: 7, obt })).toMatch(/no object `obt`/);
    // A registered name in `obt`, and `obt` in itself.
    for (const name of [...TOP_NAMES, 'obt']) expect(refused({ iat: 7, obt: { [name]: 1 } }), name).toMatch(/`obt` holds a name of the top level/);
    // No payload.
    for (const payload of [null, undefined, 7, 'x', [], [{ obt: {} }]]) expect(refused(payload)).toBe('the payload is no JSON object');
    // The words of a refusal hold no text that the document chose.
    expect(refused({ iat: 7, 'a name of the document\'s own choosing': 1, obt: {} })).not.toMatch(/choosing/);
  });
  it('a member named __proto__ or constructor is a member as any other: it sets nothing', () => {
    const r = readClaims(JSON.parse('{"iat":7,"obt":{"__proto__":{"from":"x"},"constructor":{"prototype":{"from":"y"}},"got":"z"}}'), ['iat']);
    if (!r.ok) throw new Error(r.detail);
    expect([r.claims.from, r.claims.got, Object.hasOwn(r.claims, '__proto__'), Object.getPrototypeOf(r.claims) === Object.prototype]).toEqual([undefined, 'z', true, true]);
    // A `obt` that comes from the prototype of the payload is no member of the payload.
    expect(readClaims(Object.create({ obt: { from: FROM } }), []).ok).toBe(false);
  });
  it('🔴 a function that takes the flat members refuses the payload as signed, and takes what a reader read from it', () => {
    const signed = { iat: 7, obt: { kind: 'quote' } };
    expect(() => notAsSigned(signed, 'step')).toThrow(TypeError);
    expect(() => notAsSigned(signed, 'step')).toThrow(/^step is a document's members/);
    expect(() => notAsSigned({ obt: undefined }, 'x')).toThrow(TypeError);
    const read = readClaims(signed, ['iat']);
    if (!read.ok) throw new Error('the payload is in its two levels');
    expect(notAsSigned(read.claims, 'step')).toBe(read.claims);
    // A value that is no object is the caller's to refuse: the guard gives it back.
    for (const other of [undefined, null, 'x', 7]) expect(notAsSigned(other, 'x')).toBe(other);
  });
  it('🔴 the second list: a claim of an attestation stands at the top level of a document that names it, and never in `obt`', () => {
    expect([...EAA_NAMES]).toEqual(['iss_reg_id', 'adm_nbf', 'adm_exp', 'subAttrs']);
    expect(EAA_NAMES.filter((n) => (TOP_NAMES as readonly string[]).includes(n))).toEqual([]);
    const permit = { iat: 1, adm_exp: 9, subAttrs: [{ sub_id: 'x' }], obt: { acts: ['order'] } };
    expect(readClaims(permit, ['iat', 'adm_exp', 'subAttrs'])).toEqual({ ok: true, claims: { iat: 1, adm_exp: 9, subAttrs: [{ sub_id: 'x' }], acts: ['order'] }, own: { acts: ['order'] } });
    // A document that does not name them holds none of them: not at its top level, and not in `obt`.
    expect(readClaims(permit, ['iat']).ok).toBe(false);
    for (const name of EAA_NAMES) {
      expect(readClaims({ iat: 1, obt: { acts: ['order'], [name]: 1 } }, ['iat', name]).ok, name).toBe(false);
      expect(() => claimsOf({ iat: 1 }, { [name]: 1 }), name).toThrow(TypeError);
      expect(claimsOf({ [name]: 1 }, { acts: [] }), name).toEqual({ [name]: 1, obt: { acts: [] } });
    }
  });
  it('a reader names only names of the top level: any other is its own error', () => {
    for (const top of [['from'], ['obt'], ['iat', 'iat'], 'iat', [7], null]) expect(() => readClaims({ obt: {} }, top as never), JSON.stringify(top)).toThrow(TypeError);
    for (const top of [['from'], 'iat']) expect(() => readClaimsOfCompact(compactOf({ obt: {} }), top as never), JSON.stringify(top)).toThrow(TypeError);
  });
  it('a compact document, read as claims; an SD-JWT by its first part', () => {
    expect(readClaimsOfCompact(compactOf({ iat: 7, obt: { from: FROM } }), ['iat'])).toEqual({ ok: true, claims: { iat: 7, from: FROM }, own: { from: FROM } });
    expect(readClaimsOfCompact(`${compactOf({ iat: 7, obt: { from: FROM } })}~WyJhIl0~`, ['iat']).ok).toBe(true);
    for (const bad of [7, null, '', 'a', 'a.b', 'e30.!!.AAAA', 'e30.A.AAAA', compactOf('not json'), compactOf('{"obt":{},"obt":{}}'), compactOf('[]')]) expect(readClaimsOfCompact(bad, ['iat']).ok, String(bad)).toBe(false);
  });
  it('🔴 a writer: the standard claims at the top level, the document\'s own members in `obt`; and a reader reads it back', () => {
    const payload = claimsOf({ iat: 7 }, { from: FROM, permit: 'p' });
    expect(payload).toEqual({ iat: 7, obt: { from: FROM, permit: 'p' } });
    expect(Object.keys(payload)).toEqual(['iat', 'obt']);
    expect(readClaims(payload, ['iat'])).toEqual({ ok: true, claims: { iat: 7, from: FROM, permit: 'p' }, own: { from: FROM, permit: 'p' } });
    expect(claimsOf({}, { got: 'x' })).toEqual({ obt: { got: 'x' } });
    // The writer's own errors.
    expect(() => claimsOf({ from: FROM } as never, {})).toThrow(TypeError);
    expect(() => claimsOf({ iat: 7 }, { exp: 9 })).toThrow(/never among the document's own members/);
    expect(() => claimsOf({ iat: 7 }, { obt: {} })).toThrow(TypeError);
    for (const bad of [[null, {}], [{}, null], [[], {}], [{}, 'x']]) expect(() => claimsOf(bad[0] as never, bad[1] as never)).toThrow(TypeError);
  });
});
