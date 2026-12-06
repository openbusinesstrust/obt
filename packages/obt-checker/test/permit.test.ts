/**
 * The check of an Agent Permit that a business signed with its holder key (OBT Part 2 clauses 7.2, 8.3, 9-03, 10.2;
 * Part 6 clause 6.9) on its vectors (fixtures/permit-vectors.json, made with test keys whose private keys were thrown
 * away), with the permit rules bundle; and the three checks together: the result of a key's check feeds the permit's, and the permit's `signer`
 * feeds the check of a deal step its agent signed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import { webcrypto } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkPermit, permitDigestOf, PERMIT_CODES, PERMIT_STEP_IDS } from '../src/permit.mjs';
import type { PermitCheckOptions } from '../src/permit.mjs';
import { checkStep } from '../src/step.mjs';
import { checkPermitClaims } from '../rules/permit-rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
interface VectorOptions {
  now: string; key?: PermitCheckOptions['key']; type_metadata_b64url?: string; status_lists: Record<string, string | null>;
  status_fetch_fails?: boolean; no_status_fetch?: boolean; no_claims_rules?: boolean; act?: string; audience?: string; nonce?: string;
  require_holder_binding?: boolean;
}
interface Vector { name: string; about: string; permit: string; options: VectorOptions; expect: { verdict: string; codes: Record<string, string>; complete?: boolean; permit_digest?: string } }
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/permit-vectors.json'), 'utf8')) as { vectors: Vector[] };
const bytes = (s: string): Uint8Array => Uint8Array.from(Buffer.from(s, 'base64url'));

/** The inputs a vector names, as a checker gives them. */
function inputsOf(o: VectorOptions): PermitCheckOptions {
  const options: PermitCheckOptions = {
    now: new Date(o.now), key: o.key, act: o.act, audience: o.audience, nonce: o.nonce, requireHolderBinding: o.require_holder_binding,
  };
  if (!o.no_claims_rules) options.checkClaims = checkPermitClaims;
  if (o.type_metadata_b64url !== undefined) options.typeMetadata = bytes(o.type_metadata_b64url);
  if (!o.no_status_fetch) {
    options.fetchStatusList = async (uri: string) => {
      if (o.status_fetch_fails) throw new Error('no network');
      return o.status_lists[uri] ?? null;
    };
  }
  return options;
}
const failedCodes = (steps: Array<{ id: string; code: string }>): Record<string, string> =>
  Object.fromEntries(steps.filter((s) => s.code !== 'ok').map((s) => [s.id, s.code]));

describe('🔴 OBT-PMT-8.3: each permit vector gets its verdict and the code of each step', () => {
  it('each name once; every code of the check has a vector; every verdict is there', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const seen = new Set(file.vectors.flatMap((v) => Object.entries(v.expect.codes).map(([id, code]) => `${id}:${code}`)));
    for (const [id, codes] of Object.entries(PERMIT_CODES)) for (const code of codes) expect(seen, `${id}:${code}`).toContain(`${id}:${code}`);
    for (const verdict of ['valid', 'not_valid', 'do_not_rely', 'unknown_issuer']) expect(file.vectors.some((v) => v.expect.verdict === verdict), verdict).toBe(true);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const got = await checkPermit(v.permit, inputsOf(v.options));
    expect(got.verdict, v.about).toBe(v.expect.verdict);
    expect(failedCodes(got.steps), v.about).toEqual(v.expect.codes);
    expect(got.steps.map((s) => s.id)).toEqual(PERMIT_STEP_IDS.slice(0, got.steps.length));
    if (v.expect.complete !== undefined) expect(got.complete).toBe(v.expect.complete);
    if (v.expect.permit_digest !== undefined) expect(got.permitDigest).toBe(v.expect.permit_digest);
    expect(got.signer !== null).toBe(got.verdict === 'valid');
    // 🔴 The KB-JWT's claims come back exactly when the holder step ran and did not refuse it: a receiver reads its
    // obt_call and nonce there (Part 4); the check reads neither.
    const holder = got.steps.find((s) => s.id === 'holder');
    const shown = holder !== undefined && holder.ok !== false && holder.code !== 'not_run';
    expect(got.kbClaims !== null && typeof got.kbClaims.sd_hash === 'string', v.about).toBe(shown);
  });
  it('the permit digest is over the signing input only: the same for each form of the signature and each presentation', async () => {
    const v = file.vectors.find((x) => x.name === 'shown in a call')!;
    const jwt = v.permit.split('~')[0];
    expect(await permitDigestOf(v.permit)).toBe(await permitDigestOf(`${jwt}~`));
    const sig = Buffer.from(jwt.slice(jwt.lastIndexOf('.') + 1), 'base64url');
    sig[5] ^= 1;
    expect(await permitDigestOf(`${jwt.slice(0, jwt.lastIndexOf('.'))}.${sig.toString('base64url')}~`)).toBe(await permitDigestOf(v.permit));
    expect(await permitDigestOf(v.permit)).toMatch(/^obt-permit:sha256:[A-Za-z0-9_-]{43}$/);
  });
});

describe('🔴 the three checks fit together: a key\'s result, then the permit, then a deal step its agent signed', () => {
  const subtle = webcrypto.subtle;
  const enc = new TextEncoder();
  const b64u = (b: Uint8Array | ArrayBuffer): string => Buffer.from(b instanceof ArrayBuffer ? new Uint8Array(b) : b).toString('base64url');
  const part = (v: unknown): string => b64u(enc.encode(JSON.stringify(v)));
  const sha = async (s: string): Promise<Uint8Array> => new Uint8Array(await subtle.digest('SHA-256', enc.encode(s)));
  type Pair = { k: CryptoKeyPair; jwk: { kty: string; crv: string; x: string; y: string } };
  const pair = async (): Promise<Pair> => {
    const k = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair;
    const j = await subtle.exportKey('jwk', k.publicKey);
    return { k, jwk: { kty: j.kty!, crv: j.crv!, x: j.x!, y: j.y! } };
  };
  const sign = async (header: unknown, payload: unknown, k: CryptoKeyPair): Promise<string> => {
    const si = `${part(header)}.${part(payload)}`;
    return `${si}.${b64u(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.privateKey, enc.encode(si)))}`;
  };
  const day = (s: number): string => new Date(s * 1000).toISOString().slice(0, 10);
  // The request R1 of Part 11 Annex A.2, as the step vectors hold it: its payload, signed again by this test's agent.
  const steps = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/step-vectors.json'), 'utf8')) as {
    vectors: Array<{ name: string; step: string; options: { receivedAt: number; own: string[]; record: Record<string, unknown>; terms_b64url?: string } }>;
  };
  const r1 = steps.vectors.find((v) => v.name === 'A.2 R1')!;
  const [h64, p64] = r1.step.split('.');
  const header = JSON.parse(Buffer.from(h64, 'base64url').toString('utf8')) as Record<string, unknown>;
  const r1Payload = JSON.parse(Buffer.from(p64, 'base64url').toString('utf8')) as Record<string, unknown> & { iat: number; kind: string };

  it('a step the agent signed passes with the permit\'s signer; signed by another key, or outside the permit\'s acts, it fails', async () => {
    const business = await pair();
    const agent = await pair();
    const buyer = `obt-key:sha256:${b64u(await sha(`{"crv":"P-256","kty":"EC","x":"${business.jwk.x}","y":"${business.jwk.y}"}`))}`;
    const iat = r1Payload.iat - 86400;
    const uri = 'https://business.example/obt/permits/1';
    const tax = part(['c2FsdHNhbHRzYWx0c2FsdA', 'tax_id', 'DE123456789']);
    const decoys = [webcrypto.getRandomValues(new Uint8Array(32)), webcrypto.getRandomValues(new Uint8Array(32))].map((d) => b64u(d));
    // A permit is valid only when its type was checked (6.3): the test's own type metadata, which the permit pins.
    const typeMetadata = enc.encode(JSON.stringify({ vct: 'https://openbusinesstrust.eu/vct/permit/v0' }));
    const integrity = `sha256-${Buffer.from(await subtle.digest('SHA-256', typeMetadata)).toString('base64')}`;
    const permitPayload = {
      _sd_alg: 'sha-256', vct: 'https://openbusinesstrust.eu/vct/permit/v0', 'vct#integrity': integrity,
      iat, nbf: iat, exp: iat + 90 * 86400, adm_nbf: iat, adm_exp: iat + 60 * 86400,
      cnf: { jwk: agent.jwk }, status: { status_list: { idx: 5, uri } }, rev_id: '9001', agent: { app: 'app_buyer', client_id: 'cl_1' },
      subAttrs: [{ sub_id: buyer, attrs: { country: 'DE', legal_form: 'company', _sd: [b64u(await sha(tax)), ...decoys].sort() } }],
      acts: ['request', 'offer', 'order', 'accept'],
      ts12: { start_date: day(iat), end_date: day(iat + 60 * 86400), reference_number: 'obt-p-compose1', purpose: 'Buy consulting for the business' },
      approval: { how: 'holder_key', time: `${new Date((iat - 60) * 1000).toISOString().slice(0, 19)}Z` },
    };
    const permit = `${await sign({ typ: 'dc+sd-jwt', alg: 'ES256' }, permitPayload, business.k)}~${tax}~`;
    const list = await sign({ typ: 'statuslist+jwt', alg: 'ES256' }, {
      sub: uri, iat: r1.options.receivedAt - 600, exp: r1.options.receivedAt + 3000, ttl: 3600, status_list: { bits: 1, lst: b64u(deflateSync(new Uint8Array(64))) },
    }, business.k);
    const key = { verdict: 'valid', keyDigest: buyer, claims: { cnf: { jwk: business.jwk }, business: { country: 'DE', legal_form: 'company', tax_id: 'DE123456789' } } };
    const checked = await checkPermit(permit, {
      key, now: new Date(r1.options.receivedAt * 1000), checkClaims: checkPermitClaims, typeMetadata, fetchStatusList: async () => list, act: r1Payload.kind,
    });
    expect(checked.verdict, JSON.stringify(failedCodes(checked.steps))).toBe('valid');

    const stepPayload = { ...r1Payload, from: buyer, permit: await permitDigestOf(permit) };
    const inputs = { ...r1.options, terms: r1.options.terms_b64url === undefined ? undefined : bytes(r1.options.terms_b64url) };
    delete (inputs as { terms_b64url?: string }).terms_b64url;
    const step = await sign(header, stepPayload, agent.k);
    expect((await checkStep(step, { ...inputs, signer: checked.signer! })).code).toBe('ok');
    expect((await checkStep(await sign(header, stepPayload, business.k), { ...inputs, signer: checked.signer! })).code).toBe('bad_signature');
    const narrow = { ...checked.signer!, acts: checked.signer!.acts.filter((a: string) => a !== 'request') };
    expect((await checkStep(step, { ...inputs, signer: narrow })).code).toBe('act_not_permitted');
  });
});
