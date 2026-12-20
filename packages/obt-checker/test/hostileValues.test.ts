/**
 * A value of a document that is an object with its own `toString` (`{"toString": 0}`, as JSON.parse makes it from a
 * text) made the checker THROW in these places, where it must answer: a text made of it (a detail's words, `String`),
 * a number made of it (`>`, `*`), and the equality of the rules bundles' `uniqueItems` (ajv's, which calls an item's
 * own `toString`; the bundles take build/jsonEqual.ts of the receipt rules in its place). Each case answers here, in
 * the checker's own words, and each was a throw before.
 */
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { bindingOf, checkKey, checkReceipt, keySealOf, keyDigestOf, shownValue, messageOf } from '../src/index.mjs';
import { readEinvoice } from '../src/xmlCanonical.mjs';
import { checkPermit, readHolderStatusList } from '../src/permit.mjs';
import { standingStatusAt } from '../src/standing.mjs';
import { checkApproval, approvalBytes } from '../src/approval.mjs';
import { checkStep, stepDigestOf } from '../src/step.mjs';
import { dealState, recordFor } from '../src/deal.mjs';
import { replayMandate } from '../src/mandateReplay.mjs';
import * as mandateRules from '../rules/mandate-rules.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { FIXTURES } from './vectorOptions.mjs';

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();
const b64u = (x: string | Uint8Array | object) => Buffer.from(typeof x === 'string' || x instanceof Uint8Array ? x : JSON.stringify(x)).toString('base64url');
const hostile = () => JSON.parse('{"toString":0}') as object;
const fixture = (name: string) => path.join(FIXTURES, name);
const bytes = (name: string) => new Uint8Array(fs.readFileSync(fixture(name)));
const text = (name: string) => fs.readFileSync(fixture(name), 'utf8');
const holder = async () => {
  const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const j = await subtle.exportKey('jwk', kp.publicKey);
  const sign = async (input: string) => b64u(new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, enc.encode(input))));
  return { jwk: { kty: 'EC', crv: 'P-256', x: j.x, y: j.y }, sign };
};

describe('a value that is no text is shown by its kind, never turned into a text', () => {
  it('shownValue and messageOf never call a member of a value', () => {
    expect(['sha-512', 7, true, null, [hostile()], hostile(), undefined].map(shownValue)).toEqual(['sha-512', '7', 'true', 'null', 'a list', 'an object', 'undefined']);
    expect([new Error('down'), null, hostile(), 'text'].map(messageOf)).toEqual(['down', 'it failed with no error message', 'it failed with no error message', 'it failed with no error message']);
  });

  it('a document that is no text: checkReceipt, checkKey and keySealOf refuse it as malformed; keyDigestOf names its misuse', async () => {
    const words = 'not a text: a document is read as the text that was sent';
    expect((await checkReceipt(hostile() as unknown as string, {})).steps[0]).toMatchObject({ code: 'malformed', detail: `not a receipt: ${words}` });
    expect((await checkKey(hostile() as unknown as string, {})).steps[0]).toMatchObject({ code: 'malformed', detail: `not a key: ${words}` });
    expect(await keySealOf(hostile() as unknown as string, {})).toMatchObject({ code: 'malformed', detail: `not a key: ${words}` });
    await expect(keyDigestOf(hostile() as unknown as string)).rejects.toThrow(new TypeError('a key is a text: its digest is of the text that was sent'));
  });
});

describe('a permit and a receipt answer for a hostile member', () => {
  it('checkPermit: `_sd_alg` that is an object or a list is refused by its kind', async () => {
    const { jwk, sign } = await holder();
    const subId = `obt-key:sha256:${'A'.repeat(43)}`;
    const header = b64u({ typ: 'dc+sd-jwt', alg: 'ES256' });
    for (const [sdAlg, shown] of [[hostile(), 'an object'], [[hostile()], 'a list'], ['sha-512', 'sha-512']] as const) {
      const payload = b64u({ _sd_alg: sdAlg, subAttrs: [{ sub_id: subId, attrs: { _sd: ['a', 'b', 'c'] } }], obt: {} });
      const compact = `${header}.${payload}.${await sign(`${header}.${payload}`)}~`;
      const r = await checkPermit(compact, { key: { claims: { cnf: { jwk } }, keyDigest: subId, verdict: 'valid' } } as never);
      expect(r.steps.at(-1)).toMatchObject({ code: 'bad_disclosure', detail: `_sd_alg ${shown} is not sha-256` });
    }
  });

  it('checkReceipt: a status list token whose x5c holds no text is refused in the checker\'s words', async () => {
    const fx = JSON.parse(text('fixtures.json')) as { now: string; statusUri: string };
    const nowS = Math.floor(new Date(fx.now).getTime() / 1000);
    const token = `${b64u({ typ: 'statuslist+jwt', alg: 'ES256', x5c: [hostile()] })}.${b64u({ sub: fx.statusUri, iat: nowS - 10, exp: nowS + 3000, ttl: 600, status_list: { bits: 4, lst: 'eNoDAAAAAAE' } })}.${b64u(new Uint8Array(64))}`;
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), {
      trustAnchors: [bytes('example-root.der')], trustAnchorIssuers: [['VATPT-000000000']],
      trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.1'] }], revocationLists: [bytes('crl-valid.der')],
      fetchCrl: async () => bytes('crl-valid.der'), now: new Date(fx.now), checkClaims: checkReceiptClaims,
      typeMetadata: bytes('type-metadata.json'), fetchStatusList: async () => token, document: bytes('document.pdf'),
    } as never);
    expect(r.steps.find((s: { id: string }) => s.id === 'status')).toMatchObject({ code: 'bad_status_list', detail: 'the status list: an entry of x5c is not a text (base64 DER)' });
  });

  it('bindingOf: an e-invoice entry whose syntax is no text is a mismatch, shown by its kind', async () => {
    const xml = bytes('xml/cii-invoice.xml');
    const e = readEinvoice(xml) as { ok: boolean; canonical: Uint8Array };
    const sha256 = createHash('sha256').update(e.canonical).digest('hex');
    for (const [syntax, shown] of [[hostile(), 'an object'], [[hostile()], 'a list']] as const) {
      const r = await bindingOf({ einvoices: [{ sha256, syntax }] } as never, xml);
      expect([r.code, r.detail]).toEqual(['einvoice_mismatch', expect.stringContaining(`the receipt says ${shown}`)]);
    }
  });

  it('a holder\'s status list: an index that is no whole number is outside the list, read before it is used as one', async () => {
    const { jwk, sign } = await holder();
    const uri = 'https://seller.example/standing';
    const now = Math.floor(Date.now() / 1000);
    const h = b64u({ typ: 'statuslist+jwt', alg: 'ES256' });
    const p = b64u({ sub: uri, iat: now - 10, exp: now + 3600, ttl: 300, status_list: { bits: 4, lst: b64u(deflateSync(Buffer.from([0]))) } });
    const token = `${h}.${p}.${await sign(`${h}.${p}`)}`;
    for (const idx of [hostile(), [hostile()]]) {
      expect(await readHolderStatusList(subtle, token, { uri, idx, holderJwk: jwk, now: new Date(), bits: 4 } as never)).toEqual({ ok: false, detail: 'the permit\'s index is outside the list' });
      expect(await standingStatusAt(token, { status: { status_list: { uri, idx } }, publicKey: jwk, at: now } as never)).toMatchObject({ inForce: null, detail: 'the standing step\'s index is outside the list' });
    }
  });
});

describe('steps, approvals, deals and mandates answer for a hostile member', () => {
  it('checkStep: a list with an item {"toString": 0} is refused by the rules, never a throw (uniqueItems reads JSON as JSON)', async () => {
    const vectors = JSON.parse(text('step-vectors.json')) as { vectors: Array<{ name: string; step: string }> };
    const [h, pl] = vectors.vectors.find((v) => v.name === 'A.1 S1')!.step.split('.');
    const payload = JSON.parse(Buffer.from(pl!, 'base64url').toString('utf8')) as { obt: Record<string, unknown> };
    for (const methods of [[{ means: 'card' }, hostile()], [hostile(), hostile()]]) {
      payload.obt.payment_methods = methods;
      const r = await checkStep(`${h}.${b64u(payload)}.${b64u('x'.repeat(64))}`, { receivedAt: 1798880460 } as never);
      // The rules' own words: the bundles compare the items as JSON (a refusal of the step's own words would hide a throw).
      expect([r.code, String((r as { detail?: string }).detail).startsWith('schema: ')]).toEqual(['bad_payload', true]);
    }
  });

  it('checkApproval: an origin that is no text is the wrong origin, in words', async () => {
    const step = `${b64u('{"alg":"ES256","typ":"obt-step-1+jwt"}')}.${b64u('{"iat":1000}')}.${b64u('x'.repeat(64))}`;
    const raw = approvalBytes({ steps: [{ shown: `sha256:${'A'.repeat(43)}`, step: await stepDigestOf(step) }], time: 2000, type: 'obt-approval-1' } as never);
    const challenge = b64u(new Uint8Array(await subtle.digest('SHA-256', raw as Uint8Array<ArrayBuffer>)));
    const record = { approval: b64u(raw), authenticatorData: b64u(new Uint8Array(37)), clientDataJSON: b64u({ type: 'webauthn.get', challenge, origin: hostile() }), signature: b64u(new Uint8Array(8)) };
    const r = await checkApproval(record as never, step, { origin: 'https://shop.example', publicKey: null } as never);
    expect([r.code, r.detail]).toEqual(['wrong_origin', 'its origin is not a text, not https://shop.example']);
  });

  it('recordFor: a step whose iat is no number is no later step, never a throw', async () => {
    const H = b64u({ alg: 'ES256', typ: 'obt-step-1+jwt' });
    const mk = (iat: unknown, obt: object) => `${H}.${b64u({ iat, obt })}.${b64u('x'.repeat(64))}`;
    const buyer = `obt-key:sha256:${'B'.repeat(43)}`; const seller = `obt-key:sha256:${'S'.repeat(43)}`; const deal = 'D'.repeat(22);
    const quote = mk(100, { kind: 'quote', from: seller, to: buyer, deal });
    const accept = mk(110, { kind: 'accept', from: buyer, to: seller, deal, answers: await stepDigestOf(quote) });
    const built = await dealState([{ step: quote, at: 100 }, { step: accept, at: 110, reached: 120, answeredSignerValid: true }] as never, { own: [buyer] } as never);
    expect(built.ok).toBe(true);
    const state = (built as { state: unknown }).state as never;
    // A new quote of the seller: its iat names no time and changes nothing, as an iat that is a number.
    const record = { sameBusiness: [], seller, dealHeld: true };
    expect(await recordFor(state, mk(hostile(), { kind: 'quote', from: seller, to: buyer, deal }), 115)).toStrictEqual({ again: false, answered: undefined, record });
    expect(await recordFor(state, mk(112, { kind: 'quote', from: seller, to: buyer, deal }), 115)).toStrictEqual({ again: false, answered: undefined, record });
  });

  it('replayMandate: a mandate whose list holds two objects {"toString": 0} is a bad mandate, never a throw', async () => {
    const small = JSON.parse(text('mandate-vectors.json')).bases.small as { permission: Array<{ constraint: Array<{ rightOperand: unknown }> }> };
    const bad = structuredClone(small);
    bad.permission[0]!.constraint[0]!.rightOperand = { '@list': [hostile(), hostile()] };
    const exported = { type: 'obt-mandate-export-1', mandates: [b64u(bad)], approvals: [], kept: [], record: ['{}'], timestamps: [] };
    const r = await replayMandate(exported as never, { rules: mandateRules } as never);
    expect([r.code, String(r.detail)]).toEqual(['bad_mandate', expect.stringContaining('schema: ')]);
    expect(String(r.detail)).not.toContain('could not be run');
  });
});
