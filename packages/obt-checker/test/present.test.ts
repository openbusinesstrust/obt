/**
 * DRAFT. Present (src/present.mjs, OBT Part 4): the proof inside one machine call, on its vectors
 * (fixtures/present-vectors.json): calls over HTTP, MCP and A2A that pass, and a broken call for each code.
 * Each expectation is written by hand in the generator of the vectors (not published). The keys and permits of the
 * vectors are stand-ins; the last block runs the check on the REAL key check with the landed Business Key fixtures.
 */
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import * as present from '../src/present.mjs';
import { checkKey, keyDigestOf, keySealOf } from '../src/index.mjs';
import type { KeyCheckOptions, KeyCheckResult } from '../src/index.mjs';
import type { PermitCheckOptions } from '../src/permit.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readKeyVectors, keyOptionsOf, FIXTURES } from './vectorOptions.mjs';
import { runPresentVector, runPresentThrow, runReceiverId, runDealId, runKbClaims, runNonceStore, runPresentTables } from './presentRunners.mjs';
import type { PresentFile } from './presentRunners.mjs';
import { runRealCall, runRealPermitCall } from './realCallRunners.mjs';
import { checkPermit } from '../src/permit.mjs';
import { checkPermitClaims } from '../rules/permit-rules.mjs';

const file = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'present-vectors.json'), 'utf8')) as PresentFile;

describe('🔴 DRAFT, Present: each call gets its code', () => {
  it('the codes, their rows and the constants are those of the file; each name once; every code has a vector', () => {
    expect(runPresentTables(file, present)).toEqual([]);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runPresentVector(v, present)).toEqual([]);
  });
});

describe('🔴 DRAFT, Present: the receiver\'s own error is a TypeError, never an answer', () => {
  it.each(file.throws.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runPresentThrow(v, present)).toEqual([]);
  });
});

describe('🔴 DRAFT, Present: the written form of a receiver id (OBT-PRS-4.1-04)', () => {
  it.each(file.receiver_ids.map((r) => [`${String(r.binding)} ${JSON.stringify(r.id)} is ${r.ok ? 'in its form' : 'not in its form'}`, r] as const))('%s', (_name, r) => {
    expect(runReceiverId(r, present)).toEqual([]);
  });
  it.each(file.deal_ids.map((r) => [`a deal ${JSON.stringify(r.value)} is ${r.ok ? 'in its form' : 'not in its form'}`, r] as const))('%s', (_name, r) => {
    expect(runDealId(r, present)).toEqual([]);
  });
});

describe('🔴 DRAFT, Present: what a caller signs (OBT-PRS-4.1-03)', () => {
  it.each(file.kb_claims.map((r) => [r.name, r] as const))('%s', async (_name, r) => {
    expect(await runKbClaims(r, present)).toEqual([]);
  });
});

describe('🔴 DRAFT, Present: the nonce store of one process (OBT-PRS-4.3)', () => {
  it.each(file.nonce_store.map((r) => [r.name, r] as const))('%s', async (_name, r) => {
    expect(await runNonceStore(r, present)).toEqual([]);
  });
  it('with no options: a nonce is 40 bytes in base64url (16 from the platform, the time, a MAC), new each time, kept nowhere until it is used, and given at the time of the clock', async () => {
    const store = present.makeNonceStore();
    const a = await store.give(); const b = await store.give();
    expect(a).toMatch(/^[A-Za-z0-9_-]{53}[AQgw]$/);
    expect(b).not.toBe(a);
    expect(Number(Buffer.from(a, 'base64url').readBigUInt64BE(16))).toBe(await store.take(a));
    expect(store.size).toBe(1);
    expect(Math.abs(Number(Buffer.from(a, 'base64url').readBigUInt64BE(16)) - Date.now() / 1000)).toBeLessThan(5);
    expect(await store.take(a)).toBeUndefined();
    expect(store.size).toBe(1);
    // Another store has another key: it gave none of these.
    expect(await present.makeNonceStore().take(b)).toBeUndefined();
    expect(await store.take(b)).toBeTypeOf('number');
  });
  it('🔒 4.3-05: a store that is full refuses the call, and a nonce that was used never passes again (the store before this one dropped its oldest nonce)', async () => {
    let t = 5000;
    const store = present.makeNonceStore({ now: () => t, max: 3 });
    const given: string[] = [];
    for (let i = 0; i < 5; i += 1) given.push(await store.give());
    expect(new Set(given).size).toBe(5);
    expect(store.size).toBe(0); // a nonce that was given is kept nowhere
    expect([await store.take(given[0]), await store.take(given[1]), await store.take(given[2])]).toEqual([5000, 5000, 5000]);
    expect(await store.take(given[3])).toBeUndefined(); // no room: the call is refused
    expect([await store.take(given[0]), await store.take(given[1]), await store.take(given[2])]).toEqual([undefined, undefined, undefined]); // none was dropped
    expect(store.size).toBe(3);
    t = 5300;
    expect(await store.take(given[0])).toBeUndefined(); // still kept, at the last second of its life
    t = 5301;
    expect(store.size).toBe(0);
    expect(await store.take(given[0])).toBeUndefined(); // too old now: it needs no keeping
    // Two takes of one nonce at once: one of them gets it.
    const fresh = await store.give();
    const both = await Promise.all([store.take(fresh), store.take(fresh)]);
    expect(both.filter((x) => x === 5301).length).toBe(1);
    expect(both.filter((x) => x === undefined).length).toBe(1);
  });
  it('🔒 a call that waits over the turn of a second is held to the second in which it is decided: a used nonce does not pass again', async () => {
    let t = 1000;
    const store = present.makeNonceStore({ now: () => t });
    const n = await store.give();
    const forged = `${n.slice(0, -1)}${n.endsWith('A') ? 'Q' : 'A'}`; // another MAC: no nonce of the store
    t = 1300;
    expect(await store.take(n)).toBe(1000); // used, at the last second of its life
    // A copy of the call comes in that same second, and waits for its MAC. Before it is decided the second turns,
    // and another call (any call: a forged nonce is enough) makes the store sweep the nonce as too old.
    const copy = store.take(n);
    t = 1301;
    expect(await store.take(forged)).toBeUndefined();
    expect(await copy).toBeUndefined();
    // The clock source steps back to 1300: the store's clock does not, and the nonce stays refused.
    t = 1300;
    expect(await store.take(n)).toBeUndefined();
    expect(store.size).toBe(0);
  });
  it('a subtle that gives a MAC of another length is the store\'s own error', async () => {
    const real = globalThis.crypto.subtle;
    const short = { importKey: real.importKey.bind(real), sign: async () => new ArrayBuffer(8) } as unknown as SubtleCrypto;
    await expect(present.makeNonceStore({ subtle: short }).give()).rejects.toThrow(TypeError);
  });
  it('the store\'s own parts: a clock that gives no NumericDate, a random source that gives other bytes, a max that is no count', async () => {
    for (const o of [{ max: 0 }, { max: 1.5 }, { now: 5 }, { random: 'r' }]) expect(() => present.makeNonceStore(o as never)).toThrow(TypeError);
    for (const now of [() => 1.5, () => -1, () => '5', () => Number.NaN]) await expect(present.makeNonceStore({ now: now as never }).give()).rejects.toThrow(TypeError);
    expect(() => present.makeNonceStore({ random: () => new Uint8Array(16) })).toThrow(TypeError); // 32 bytes for the key
    expect(() => present.makeNonceStore({ random: () => [1, 2, 3] as never })).toThrow(TypeError);
  });
});

describe('🔴 the one reader of a call proof (OBT Part 0, the naming rule): callNamedBy', () => {
  const DIGEST = `sha256:${'A'.repeat(43)}`;
  const good = { iat: 1, aud: 'a', nonce: 'n', sd_hash: 'h', obt: { call: DIGEST } };
  it('the closed form names its call: exactly iat, aud, nonce, sd_hash and obt, and obt exactly call', () => {
    expect([...present.CALL_PROOF_TOP]).toEqual(['iat', 'aud', 'nonce', 'sd_hash']);
    expect(present.callNamedBy(good)).toBe(DIGEST);
    // `call` is a call digest in its form (4.2-01): another text names no call.
    // The last character of a digest holds two bits that are 0: `B` there is another spelling that no encoder writes.
    for (const last of 'AEIMQUYcgkosw048') expect(present.callNamedBy({ ...good, obt: { call: `${DIGEST.slice(0, -1)}${last}` } }), last).toBe(`${DIGEST.slice(0, -1)}${last}`);
    for (const call of [`${DIGEST.slice(0, -1)}B`, `${DIGEST.slice(0, -1)}_`, `${DIGEST}\n`, `${DIGEST}\r\n`, `\n${DIGEST}`, [DIGEST], { toString: () => DIGEST }]) {
      expect(present.callNamedBy({ ...good, obt: { call } }), JSON.stringify(call)).toBeNull();
    }
    for (const call of ['sha256:x', 'x', '', DIGEST.slice(7), DIGEST.slice(0, -1), `${DIGEST}A`, `${DIGEST}=`, DIGEST.replace('A', '+'), DIGEST.replace('A', '/'), ` ${DIGEST}`, DIGEST.toUpperCase(), `sha512:${'A'.repeat(43)}`]) {
      expect(present.callNamedBy({ ...good, obt: { call } }), JSON.stringify(call)).toBeNull();
    }
  });
  it('any other form names no call (null): a receiver that reads a KB-JWT\'s claims itself never reads obt.call by hand', () => {
    const others: unknown[] = [
      { iat: 1, aud: 'a', nonce: 'n', sd_hash: 'h', obt_call: DIGEST }, { ...good, obt_call: DIGEST }, { ...good, call: DIGEST },
      { ...good, exp: 2 }, { ...good, jti: 'j' }, { ...good, obt: { call: DIGEST, more: 1 } }, { ...good, obt: { call: DIGEST, iat: 1 } },
      { ...good, obt: { call: 7 } }, { ...good, obt: {} }, { ...good, obt: null }, { ...good, obt: [DIGEST] }, { ...good, obt: DIGEST },
      { iat: 1, aud: 'a', nonce: 'n', sd_hash: 'h' }, null, DIGEST, [], undefined, 7,
      // Each of the four claims of RFC 9901 is required, not only allowed (a proof without one is no KB-JWT).
      { obt: { call: DIGEST } }, ...present.CALL_PROOF_TOP.map((n) => Object.fromEntries(Object.entries(good).filter(([k]) => k !== n))),
    ];
    for (const other of others) expect(present.callNamedBy(other), JSON.stringify(other)).toBeNull();
  });
});

describe('🔴 DRAFT, Present: a caller and a receiver agree (kbClaimsFor, a signature, checkCall)', () => {
  const subtle = webcrypto.subtle as unknown as SubtleCrypto;
  const b64u = (b: Uint8Array | string) => Buffer.from(b).toString('base64url');
  const v = file.vectors.find((x) => x.name.startsWith('HTTP: the call of Part 4 Annex A'))!;
  // The key that is shown is a stand-in (no issuer signed it) that STATES the holder key made in each test. The
  // receiver reads the `cnf` key as the credential states it before it asks its key check (Part 4 OBT-PRS-6-01), so
  // the stand-in states the key that signs, and the key check answers the same key.
  const part = (o: unknown) => b64u(JSON.stringify(o));
  const shownKeyOf = (jwk: object) => `${part({ alg: 'ES256', typ: 'dc+sd-jwt' })}.${part({ note: 'a stand-in for a Business Key: no issuer signed it', cnf: { jwk } })}.${b64u(new Uint8Array(64).fill(7))}~`;
  // The stand-in key of the vectors states ANOTHER holder key than the one made here.
  const otherKey = v.expect.keyAsked as string;
  const calls: [string, (shownKey: string) => present.Call, string][] = [
    ['HTTP', (shownKey) => ({ binding: 'http', method: 'POST', target: '/vat/v1/decide?dry=1', fields: [['OBT-Key', shownKey], ['OBT-Deal', 'EBESExQVFhcYGRobHB0eHw']], content: new TextEncoder().encode('{"a":1}') }), 'https://api.receiver.example'],
    ['MCP', (shownKey) => ({ binding: 'mcp', request: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 't', arguments: { a: [1, 'é'] }, _meta: { [present.PRESENT_META]: { key: shownKey } } } }) }), 'https://mcp.receiver.example/mcp'],
    ['A2A', (shownKey) => ({ binding: 'a2a', form: 'jsonrpc', request: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'SendMessage', params: { message: { messageId: 'm', role: 'ROLE_USER', parts: [{ text: 'x' }], metadata: { [present.PRESENT_A2A]: { present: { key: shownKey } } } } } }) }), 'https://agents.receiver.example/a2a/v1'],
  ];
  it('🔒 6-03: a flood of calls that no key signed fills nothing: a nonce is spent only by a call that passes the signature and the audience', async () => {
    const [, callOf, receiver] = calls[0]!;
    const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const j = await subtle.exportKey('jwk', pair.publicKey);
    const holder = { kty: j.kty, crv: j.crv, x: j.x, y: j.y };
    const shownKey = shownKeyOf(holder);
    const call = callOf(shownKey);
    const keyResult = { verdict: 'valid', keyDigest: await keyDigestOf(shownKey), claims: { cnf: { jwk: holder } } };
    // A store with room for THREE used nonces: the store before 43f was full after three such calls.
    const store = present.makeNonceStore({ max: 3 });
    const now = new Date();
    let keyAsked = 0;
    const options = { receiver, now, checkKey: () => { keyAsked += 1; return keyResult; }, keySealed: () => true, takeNonce: (n: string) => store.take(n) };
    const sentWith = (kb: string): present.Call => ({ ...call, fields: (call as unknown as { fields: Array<readonly [string, string]> }).fields.map(([n, x]) => [n, x === shownKey ? `${shownKey}${kb}` : x] as const) } as present.Call);
    const kbOf = async (nonce: string, aud: string, sign: boolean) => {
      const claims = await present.kbClaimsFor(call, { aud, nonce, iat: Math.floor(now.getTime() / 1000) });
      const input = `${b64u(JSON.stringify({ typ: 'kb+jwt', alg: 'ES256' }))}.${b64u(JSON.stringify(claims))}`;
      const sig = sign ? new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(input))) : new Uint8Array(64).fill(9);
      return `${input}.${b64u(sig)}`;
    };
    // Forty calls: each with a fresh nonce of this receiver, the right key shown, and a KB-JWT that no key signed.
    for (let i = 0; i < 40; i += 1) {
      expect((await present.checkCall(sentWith(await kbOf(await store.give(), receiver, false)), options)).code).toBe('bad_binding');
    }
    expect([store.size, keyAsked]).toEqual([0, 0]);
    // A call that the holder signed for ANOTHER receiver: refused, and its nonce is not spent.
    const nonce = await store.give();
    expect((await present.checkCall(sentWith(await kbOf(nonce, 'https://other-receiver.example', true)), options)).code).toBe('wrong_audience');
    expect(store.size).toBe(0);
    // The honest call, with that same nonce: it passes, and only now the nonce is spent.
    const honest = sentWith(await kbOf(nonce, receiver, true));
    expect(await present.checkCall(honest, options)).toMatchObject({ ok: true, code: 'ok' });
    expect(store.size).toBe(1);
    expect((await present.checkCall(honest, options)).code).toBe('bad_nonce');
    expect(store.size).toBe(1);
  });
  it('🔒 6-03: three callers with keys that they made themselves, against a store with room for three: nothing is kept, and the honest call passes', async () => {
    const [, callOf, receiver] = calls[0]!;
    const keys = readKeyVectors() as { defaults: Record<string, unknown> };
    // The receiver's issuer list: the example list (the example authority, its issuer, its seal policy).
    const trust = keyOptionsOf({ audience: null, nonce: null }, keys.defaults, checkKeyClaims);
    const store = present.makeNonceStore({ max: 3 });
    const now = new Date();
    const made = async () => {
      const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
      const j = await subtle.exportKey('jwk', pair.publicKey);
      const holder = { kty: j.kty, crv: j.crv, x: j.x, y: j.y };
      const shown = shownKeyOf(holder); // a text in the form of a key that names the caller's own key: no issuer sealed it
      const call = callOf(shown);
      const claims = await present.kbClaimsFor(call, { aud: receiver, nonce: await store.give(), iat: Math.floor(now.getTime() / 1000) });
      const input = `${b64u(JSON.stringify({ typ: 'kb+jwt', alg: 'ES256' }))}.${b64u(JSON.stringify(claims))}`;
      const kb = `${input}.${b64u(new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(input))))}`;
      const sent = { ...call, fields: (call as unknown as { fields: Array<readonly [string, string]> }).fields.map(([n, x]) => [n, x === shown ? `${shown}${kb}` : x] as const) } as present.Call;
      return { shown, sent, holder };
    };
    // The honest business: its key is a stand-in too (this test has no issuer), and THIS receiver holds it as sealed and
    // valid. The path of a key that a listed issuer really sealed is in the rows of the real key check below.
    const honest = await made();
    const honestResult = { verdict: 'valid', keyDigest: await keyDigestOf(honest.shown), claims: { cnf: { jwk: honest.holder } } };
    const sealedAsked: string[] = []; const keyChecks: string[] = [];
    const options = {
      receiver, now,
      keySealed: async (key: string) => { sealedAsked.push(key); return key === honest.shown || (await keySealOf(key, trust)).sealed; },
      checkKey: async (key: string) => { keyChecks.push(key); return key === honest.shown ? honestResult : checkKey(key, trust); },
      takeNonce: (n: string) => store.take(n),
    };
    // Three callers: each signs a KB-JWT that holds (its own key, this receiver, a fresh nonce of this receiver).
    for (let i = 0; i < 3; i += 1) {
      const caller = await made();
      expect(await keySealOf(caller.shown, trust)).toMatchObject({ sealed: false, code: 'bad_header' });
      expect(await present.checkCall(caller.sent, options)).toMatchObject({ ok: false, code: 'bad_key' });
    }
    expect([store.size, sealedAsked.length, keyChecks.length]).toEqual([0, 3, 3]); // nothing is kept
    // The honest call passes, and only now a nonce is spent.
    expect(await present.checkCall(honest.sent, options)).toMatchObject({ ok: true, code: 'ok' });
    expect(store.size).toBe(1);
    expect(await present.checkCall(honest.sent, options)).toMatchObject({ ok: false, code: 'bad_nonce' });
    // The receiver's own parts: no `keySealed`; and a `keySealed` that says no for a key that its key check passes.
    await expect(present.checkCall(honest.sent, { ...options, keySealed: undefined } as never)).rejects.toThrow(/^keySealed is a function/);
    const second = await made();
    const secondResult = { verdict: 'valid', keyDigest: await keyDigestOf(second.shown), claims: { cnf: { jwk: second.holder } } };
    await expect(present.checkCall(second.sent, { ...options, keySealed: () => false, checkKey: () => secondResult })).rejects.toThrow(/do not agree/);
    expect(store.size).toBe(1); // and that call spent no nonce
    // A `keySealed` that answers a value that is not `true` (a text, 1) says "not sealed".
    for (const answer of ['true', 1, {}, null, undefined]) {
      const c = await made();
      expect(await present.checkCall(c.sent, { ...options, keySealed: () => answer as never })).toMatchObject({ ok: false, code: 'bad_key' });
    }
    expect(store.size).toBe(1);
  });
  it.each(calls)('%s', async (_name, callOf, receiver) => {
    const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const j = await subtle.exportKey('jwk', pair.publicKey);
    const holder = { kty: j.kty, crv: j.crv, x: j.x, y: j.y };
    const shownKey = shownKeyOf(holder);
    const call = callOf(shownKey);
    const keyResult = { verdict: 'valid', keyDigest: await keyDigestOf(shownKey), claims: { cnf: { jwk: holder } } };
    const store = present.makeNonceStore();
    const now = new Date();
    // The caller: the claims, signed with the holder key, and the KB-JWT put after the key.
    const claims = await present.kbClaimsFor(call, { aud: receiver, nonce: await store.give(), iat: Math.floor(now.getTime() / 1000) });
    const input = `${b64u(JSON.stringify({ typ: 'kb+jwt', alg: 'ES256' }))}.${b64u(JSON.stringify(claims))}`;
    const kb = `${input}.${b64u(new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(input))))}`;
    const sent: present.Call = call.binding === 'http'
      ? { ...call, fields: call.fields.map(([n, x]) => [n, x === shownKey ? `${shownKey}${kb}` : x] as const) }
      : { ...call, request: (call.request as string).replace(JSON.stringify(shownKey), () => JSON.stringify(`${shownKey}${kb}`)) };
    // The receiver.
    const options = { receiver, now, checkKey: () => keyResult, keySealed: () => true, takeNonce: (n: string) => store.take(n) };
    const got = await present.checkCall(sent, options);
    expect(got).toMatchObject({ ok: true, code: 'ok', obtCall: claims.obt.call, nonce: claims.nonce, signedWith: 'key' });
    // What the caller's writer gave is what the one reader of a call proof reads back.
    expect(present.callNamedBy(claims)).toBe(got.ok ? got.obtCall : undefined);
    // The same call a second time: its nonce was spent.
    expect(await present.checkCall(sent, options)).toMatchObject({ ok: false, code: 'bad_nonce' });
    // 🔴 A key that states ANOTHER holder key than the one that signs: refused at row (3), and the receiver's key check is
    // not asked (whatever it would answer). The same call with the stand-in key of the vectors.
    let asked = 0;
    const other = callOf(otherKey);
    const fresh = await present.kbClaimsFor(other, { aud: receiver, nonce: await store.give(), iat: Math.floor(now.getTime() / 1000) });
    const freshInput = `${b64u(JSON.stringify({ typ: 'kb+jwt', alg: 'ES256' }))}.${b64u(JSON.stringify(fresh))}`;
    const freshKb = `${freshInput}.${b64u(new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, pair.privateKey, new TextEncoder().encode(freshInput))))}`;
    const sentOther: present.Call = other.binding === 'http'
      ? { ...other, fields: other.fields.map(([n, x]) => [n, x === otherKey ? `${otherKey}${freshKb}` : x] as const) }
      : { ...other, request: (other.request as string).replace(JSON.stringify(otherKey), () => JSON.stringify(`${otherKey}${freshKb}`)) };
    const refused = await present.checkCall(sentOther, { ...options, checkKey: () => { asked += 1; return { ...keyResult, keyDigest: null }; } });
    expect(refused).toMatchObject({ ok: false, code: 'bad_binding' });
    expect(asked).toBe(0);
  });
});

describe('🔴 DRAFT, Present on the REAL key check (the seam: checkCall, checkKey, the reader of the KB-JWT)', () => {
  // The landed Business Key fixtures (Part 1): a real key under the example root, shown with a real KB-JWT for
  // https://checker.example and the nonce of the key vectors. Their KB-JWT is no proof of a call (Part 1 has none: no
  // `obt` with the digest of a call), so a call with one of them ends at row (3), for its form: call_changed, as soon as
  // its signature holds. The rows that are about a later row (the audience, the nonce, the key check) use the one REAL
  // CALL of the fixtures (call-real-key.json: the same key with a proof of its call, for the same receiver and nonce),
  // and change the receiver's side.
  const kv = readKeyVectors() as { defaults: Record<string, unknown> & { now: string; audience: string; nonce: string } };
  const text = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8').trim();
  const now = new Date(kv.defaults.now);
  const REAL = JSON.parse(text('call-real-key.json')) as { call: present.Call & { fields: [string, string][] }; receiver: string; nonce: string };
  /** A call that carries a key file as it is: a key shown with its own KB-JWT (no proof of a call), or with none. */
  const plain = (keyFile: string): present.Call => ({ binding: 'http', method: 'GET', target: '/', fields: [['OBT-Key', text(keyFile)]] });
  /** `side`: what this receiver is and holds (default: the receiver and the nonce that the fixtures name). */
  const run = async (call: present.Call, over: Record<string, unknown>, side: { receiver?: string; nonce?: string } = {}) => {
    const taken: string[] = []; const asked: string[] = [];
    const got = await present.checkCall(call, {
      receiver: side.receiver ?? kv.defaults.audience, now,
      // The receiver's own key check: the real one, with no audience and no nonce (Present compares those itself).
      checkKey: (key) => { asked.push(key); return checkKey(key, keyOptionsOf({ ...over, audience: null, nonce: null }, kv.defaults, checkKeyClaims)); },
      // The real check, with the same issuer list: no network.
      keySealed: async (key) => (await keySealOf(key, keyOptionsOf({ ...over, audience: null, nonce: null }, kv.defaults, checkKeyClaims))).sealed,
      takeNonce: (n) => { taken.push(n); return n === (side.nonce ?? kv.defaults.nonce) ? now.getTime() / 1000 - 10 : undefined; },
    });
    return { got, taken, asked };
  };
  // One call signed with the holder key of the real key over its call base (fixtures/call-real-key.json, made with
  // the key fixtures): the one call that is `ok` through the real checkKey and then checkCall.
  it('a real key, and a KB-JWT of its holder key with the digest of the call: ok', async () => {
    const digests = (kv as unknown as { key_digests: Record<string, string> }).key_digests;
    expect(await runRealCall(JSON.parse(text('call-real-key.json')), present, digests, (key) => checkKey(key, keyOptionsOf({ audience: null, nonce: null }, kv.defaults, checkKeyClaims)))).toEqual([]);
  });
  // One call of an agent: the real key with no KB-JWT, and a permit that its holder key signed, with the agent's
  // KB-JWT over the call base (fixtures/call-real-permit.json). The one call that is `ok` through the real checkKey,
  // the real checkPermit and checkCall. The key check is asked twice: with the place (`beside` a permit: its result
  // is complete) and with no place (its result is not complete, for the key binding alone).
  it('a real key, a real permit of that key, and a KB-JWT of the agent with the digest of the call: ok', async () => {
    const real = JSON.parse(text('call-real-permit.json')) as { now: number; permit_type_metadata_b64url: string; status_lists: Record<string, string> };
    const digests = (kv as unknown as { key_digests: Record<string, string> }).key_digests;
    const keyOptions: KeyCheckOptions = keyOptionsOf({ audience: null, nonce: null }, kv.defaults, checkKeyClaims);
    const permitOptions = { now: new Date(real.now * 1000), checkClaims: checkPermitClaims, typeMetadata: Uint8Array.from(Buffer.from(real.permit_type_metadata_b64url, 'base64url')) };
    const lists = (held: Record<string, string>) => async (uri: string) => held[uri] ?? null;
    const notWhole: KeyCheckOptions = { ...keyOptions };
    delete notWhole.typeMetadata;
    expect(await runRealPermitCall(real, present, digests, {
      checkKey: (key) => checkKey(key, keyOptions),
      checkKeyBeside: (key) => checkKey(key, { ...keyOptions, beside: 'permit' }),
      checkKeyNotWhole: (key) => checkKey(key, notWhole),
      checkPermit: (permit, key) => checkPermit(permit, { ...permitOptions, key, fetchStatusList: lists(real.status_lists) }),
      checkPermitNoList: (permit, key) => checkPermit(permit, { ...permitOptions, key, fetchStatusList: lists({}) }),
      checkPermitCancelled: (permit, key) => checkPermit(permit, { ...permitOptions, key, fetchStatusList: lists(real.status_lists), cancelledAt: () => real.now - 60 }),
      checkPermitOtherKey: (permit, key) => checkPermit(permit, { ...permitOptions, key: { ...key, keyDigest: `sha256:${'A'.repeat(43)}` }, fetchStatusList: lists(real.status_lists) }),
    })).toEqual([]);
  });
  // [name, the call, a change of the key check's inputs, this receiver's side, the code, does the call reach the key check?]
  const KEY_OF_REAL = REAL.call.fields[0][1];
  const rows: [string, present.Call, Record<string, unknown>, { receiver?: string; nonce?: string }, string, boolean][] = [
    // The fixtures' own receiver and nonce are the ones of the real call: the control.
    ['the real call: every row holds', REAL.call, {}, {}, 'ok', true],
    ['a real key, shown by its holder with a KB-JWT that is no proof of a call: refused for its form as soon as its signature holds', plain('key-shown.sd-jwt'), {}, {}, 'call_changed', false],
    ['a KB-JWT signed by another key', plain('key-shown-by-another-key.sd-jwt'), {}, {}, 'bad_binding', false],
    ['a KB-JWT over more than was shown', plain('key-shown-hash-of-more.sd-jwt'), {}, {}, 'bad_binding', false],
    ['a KB-JWT signed ten minutes before', plain('key-shown-too-long-ago.sd-jwt'), {}, {}, 'bad_binding', false],
    ['a KB-JWT signed ten minutes after', plain('key-shown-from-the-future.sd-jwt'), {}, {}, 'bad_binding', false],
    ['a KB-JWT whose alg is not ES256', plain('key-shown-wrong-alg.sd-jwt'), {}, {}, 'bad_binding', false],
    ['a KB-JWT whose typ is not kb+jwt', plain('key-shown-wrong-typ.sd-jwt'), {}, {}, 'bad_binding', false],
    ['a KB-JWT whose header names a critical extension', plain('key-shown-kb-crit.sd-jwt'), {}, {}, 'bad_binding', false],
    ['a KB-JWT with no aud', plain('key-shown-kb-no-aud.sd-jwt'), {}, {}, 'bad_binding', false],
    ['a KB-JWT with no nonce', plain('key-shown-kb-no-nonce.sd-jwt'), {}, {}, 'bad_binding', false],
    // The form of the proof is named before its audience and its nonce: a KB-JWT that is no proof of a call spends no nonce.
    ['a KB-JWT that is no proof of a call, for another checker: the form is named, not the audience', plain('key-shown-to-another-checker.sd-jwt'), {}, {}, 'call_changed', false],
    ['a KB-JWT that is no proof of a call, with another nonce: the form is named, and no nonce is taken', plain('key-shown-with-another-nonce.sd-jwt'), {}, {}, 'call_changed', false],
    // A proof of a call in its form: the audience, the nonce, then the key check.
    ['the real call, at another receiver', REAL.call, {}, { receiver: 'https://other-checker.example' }, 'wrong_audience', false],
    ['the real call, at a receiver that holds another nonce', REAL.call, {}, { nonce: 'another-nonce' }, 'bad_nonce', false],
    ['the real call, and a key its issuer made invalid', REAL.call, { status_list: 'key-status-cancelled.jwt' }, {}, 'bad_key', true],
    ['the real call, and a key whose status list cannot be read', REAL.call, { status_list: null }, {}, 'bad_key', true],
    ['the real call, and a key of an issuer on no list', REAL.call, { trust_anchors: [] }, {}, 'bad_key', true],
    ['a key with no KB-JWT', plain('key-valid.sd-jwt'), {}, {}, 'bad_form', false],
  ];
  it.each(rows)('%s', async (_name, call, over, side, code, reaches) => {
    const { got, taken, asked } = await run(call, over, side);
    expect(got.code).toBe(code);
    // Row (3) is read before row (2): a call whose KB-JWT fails (its signature, its form, its audience, its nonce) does
    // not reach the key check. Every other call reached it, and it got the key without its KB-JWT.
    // Each call of these rows is an HTTP call whose first field is its key.
    const whole = (call as unknown as { fields: [string, string][] }).fields[0][1];
    expect(asked).toEqual(reaches ? [whole.slice(0, whole.lastIndexOf('~') + 1)] : []);
    // 6-03: the nonce is taken only when the KB-JWT's signature, its form and its audience hold, and a listed issuer
    // sealed the key: a call that is refused before that spends none.
    const spends = code === 'ok' || code === 'bad_nonce' || (code === 'bad_key' && over.trust_anchors === undefined);
    expect(taken, `${code}`).toEqual(spends ? [REAL.nonce] : []);
    expect(whole === KEY_OF_REAL).toBe(call === REAL.call);
  });
  // 6-02 on the real path: a key its issuer cancelled is never valid again (Part 1 OBT-KEY-9-01), so its word is
  // `final`; a key whose status list cannot be read may pass later, so its word is `again`.
  it('the real key check: a cancelled key gets the word final, a key whose list cannot be read the word again', async () => {
    expect((await run(REAL.call, { status_list: 'key-status-cancelled.jwt' }, {})).got).toMatchObject({ code: 'bad_key', word: 'final' });
    expect((await run(REAL.call, { status_list: null }, {})).got).toMatchObject({ code: 'bad_key', word: 'again' });
  });
  // A key is no secret: whoever got it once can send it again. It cannot sign for it. Such a call makes the receiver
  // read nothing from the network: no status list, no revocation list (OBT-PRS-6-01).
  it('🔴 a call whose KB-JWT fails makes the real key check read nothing from the network; the holder\'s own call does', async () => {
    const reads = async (call: present.Call, side: { receiver?: string; nonce?: string } = {}) => {
      const read: string[] = [];
      const o = keyOptionsOf({ audience: null, nonce: null }, kv.defaults, checkKeyClaims);
      const { fetchStatusList, fetchCrl } = o;
      const got = await present.checkCall(call, {
        receiver: side.receiver ?? kv.defaults.audience, now,
        checkKey: (key) => checkKey(key, {
          ...o,
          ...(fetchStatusList ? { fetchStatusList: async (uri: string) => { read.push(uri); return fetchStatusList(uri); } } : {}),
          ...(fetchCrl ? { fetchCrl: async (uri: string) => { read.push(uri); return fetchCrl(uri); } } : {}),
        }),
        keySealed: async (key) => (await keySealOf(key, o)).sealed,
        takeNonce: (n) => (n === (side.nonce ?? kv.defaults.nonce) ? now.getTime() / 1000 - 10 : undefined),
      });
      return { code: got.code, read: read.length };
    };
    // The control: the holder's own call reaches the key check, which reads the key's status list.
    const holder = await reads(REAL.call);
    expect(holder.code).toBe('ok');
    expect(holder.read).toBeGreaterThan(0);
    // A KB-JWT that fails (its signature, its form), and the real call at another receiver or with a nonce that this
    // receiver does not hold: nothing is read.
    const rows3: [string, present.Call, { receiver?: string; nonce?: string }, string][] = [
      ['signed by another key', plain('key-shown-by-another-key.sd-jwt'), {}, 'bad_binding'],
      ['no proof of a call', plain('key-shown.sd-jwt'), {}, 'call_changed'],
      ['the real call at another receiver', REAL.call, { receiver: 'https://other-checker.example' }, 'wrong_audience'],
      ['the real call with a nonce that is not held', REAL.call, { nonce: 'another-nonce' }, 'bad_nonce'],
    ];
    for (const [name, call, side, code] of rows3) expect(await reads(call, side), name).toEqual({ code, read: 0 });
  });
  // A receiver whose key check has no claim rules, or no type metadata: the real checkKey says `do_not_rely` with that
  // step not run (Part 6 OBT-CHK-5.1-04). Row (2) asks every step of Part 1 clause 8.2 but the key binding, so the call does not rest on it.
  it.each(['checkClaims', 'typeMetadata'] as const)('a real key, and a key check with no %s: not whole is bad_key, again', async (leftOut) => {
    const options: KeyCheckOptions = { ...keyOptionsOf({ audience: null, nonce: null }, kv.defaults, checkKeyClaims) };
    delete options[leftOut];
    const answers: string[] = [];
    // The real call: a proof in its form, so that the call reaches the key check.
    const got = await present.checkCall(REAL.call, {
      receiver: kv.defaults.audience, now,
      checkKey: async (key) => { const r = await checkKey(key, options); answers.push(`${r.verdict} ${r.complete}`); return r; },
      keySealed: async (key) => (await keySealOf(key, options)).sealed,
      takeNonce: (n) => (n === kv.defaults.nonce ? now.getTime() / 1000 - 10 : undefined),
    });
    expect(answers).toEqual(['do_not_rely false']);
    expect([got.code, got.ok ? null : got.word]).toEqual(['bad_key', 'again']);
  });
  it('the types: the answer of checkKey is the answer that checkCall reads, with its complete and its steps', () => {
    const asRead = (answer: KeyCheckResult): present.KeyResultLike => answer;
    const standIn: present.KeyResultLike = { verdict: 'valid', keyDigest: null, claims: null, complete: false, steps: [] };
    // checkCall hands its key result to the receiver's permit check: it is the `key` that checkPermit reads.
    const handedOn = (answer: present.KeyResultLike): PermitCheckOptions => ({ key: answer });
    expect([typeof asRead, typeof handedOn, standIn.complete, standIn.steps]).toEqual(['function', 'function', false, []]);
  });
});
