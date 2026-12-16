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
import { permitOptionsOf } from './vectorOptions.mjs';
import { checkPermit, permitDigestOf, PERMIT_CODES, PERMIT_STEP_IDS, PERMIT_TOP } from '../src/permit.mjs';
import type { PermitCheckOptions } from '../src/permit.mjs';
import { checkStep, STEP_TYP_1 } from '../src/step.mjs';
import { replayDeal, DEAL_FILE_FORM } from '../src/replay.mjs';
import { checkPermitClaims } from '../rules/permit-rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
interface VectorOptions {
  now: string; key?: PermitCheckOptions['key']; type_metadata_b64url?: string; status_lists: Record<string, string | null>;
  status_fetch_fails?: boolean; no_status_fetch?: boolean; no_claims_rules?: boolean; act?: string; audience?: string; nonce?: string;
  /** A kept status list token (8.4-01): what the receiver of a step read in its check and kept. Any JSON value. */
  status_list_kept?: unknown;
  require_holder_binding?: boolean;
}
interface Vector { name: string; about: string; permit: string; options: VectorOptions; expect: { verdict: string; codes: Record<string, string>; complete?: boolean; permit_digest?: string } }
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/permit-vectors.json'), 'utf8')) as { vectors: Vector[] };
const bytes = (s: string): Uint8Array => Uint8Array.from(Buffer.from(s, 'base64url'));

/** The inputs a vector names, as a checker gives them. `fetched`: each token that the fetcher gave, when the caller wants them. */
function inputsOf(o: VectorOptions, fetched: Array<string | null> = []): PermitCheckOptions {
  // The one reading of a permit vector (vectorOptions.mjs): the demo of this package reads a vector with it too.
  return permitOptionsOf(o, checkPermitClaims, fetched);
}
const failedCodes = (steps: Array<{ id: string; code: string }>): Record<string, string> =>
  Object.fromEntries(steps.filter((s) => s.code !== 'ok').map((s) => [s.id, s.code]));

describe('🔴 the two levels of a permit (OBT Part 0, the naming rule) are held by the check itself', () => {
  // The vectors whose permit is outside its two levels (fixtures/permit-vectors.json, the naming rule), by their names.
  const OUTSIDE = [
    'the form of before the naming rule: every member at the top level', 'obt is a list', 'obt is null', 'a name that is in no list, at the top level',
    'acts at the top level, beside obt', 'rev_id at the top level, and the other four in obt', 'adm_exp in obt, and none at the top level',
    'adm_exp at the top level and in obt', 'exp in obt beside the one at the top level', 'cnf in obt beside the one at the top level', 'obt in obt',
    'a registered name that a permit does not hold, at the top level: jti',
  ];
  const named = (name: string): Vector => { const v = file.vectors.find((x) => x.name === name); if (!v) throw new Error(`no vector "${name}"`); return v; };
  it.each(OUTSIDE.map((n) => [n]))('%s: refused at the claims step with claim rules and with none, and the answer holds no claims', async (name) => {
    const v = named(name);
    for (const rules of [true, false]) {
      const options = inputsOf(v.options);
      if (!rules) delete options.checkClaims;
      // With no rules the check still reads the permit's claims: it never reads a permit outside its two levels, and never throws.
      const got = await checkPermit(v.permit, options);
      expect([got.verdict, failedCodes(got.steps).claims, got.claims, got.signer], `${name}, rules ${rules}`).toEqual(['not_valid', 'bad_claims', null, null]);
    }
  });
  it('a permit in its two levels: `claims` is one flat object, with rules and with none; its own members are in no `obt` there', async () => {
    const v = named('shown in a call');
    for (const rules of [true, false]) {
      const options = inputsOf(v.options);
      if (!rules) delete options.checkClaims;
      const got = await checkPermit(v.permit, options);
      // With no claim rules the claims step does not run, and a permit is never `valid`; its claims are read all the same.
      expect([got.verdict, failedCodes(got.steps).claims]).toEqual(rules ? ['valid', undefined] : ['do_not_rely', 'not_run']);
      // The names of the top level that a permit of a business holds (no issuer's names; `_sd_alg` is the disclosures step's), and its own five.
      expect(Object.keys(got.claims ?? {}).sort()).toEqual([...PERMIT_TOP.filter((n) => n !== 'iss' && n !== 'iss_reg_id' && n !== '_sd_alg'), 'rev_id', 'agent', 'acts', 'ts12', 'approval'].sort());
      if (rules) expect(got.signer?.acts).toEqual((got.claims as { acts: string[] }).acts);
    }
  });
});

describe('🔴 the claim rules of a permit check: their answer is held to its form, and they get the claims as signed', () => {
  const named = (name: string): Vector => { const v = file.vectors.find((x) => x.name === name); if (!v) throw new Error(`no vector "${name}"`); return v; };
  const withRules = async (v: Vector, checkClaims: (claims: unknown) => unknown) => checkPermit(v.permit, { ...inputsOf(v.options), checkClaims: checkClaims as never });
  it('an answer that is not { ok, failures }, or that says ok false and names no failure, is a refusal: never a pass, never a throw', async () => {
    const v = named('shown in a call');
    for (const answer of [{}, null, 'ok', { ok: false, failures: [] }, { ok: true }, { failures: [] }, { ok: true, failures: 'none' }, { ok: true, failures: [7] }, { ok: true, failures: ['the rule says no'] }]) {
      const got = await withRules(v, () => answer);
      expect([got.verdict, failedCodes(got.steps).claims, got.signer], JSON.stringify(answer)).toEqual(['not_valid', 'bad_claims', null]);
    }
    // The control: rules that pass in their form.
    expect((await withRules(v, () => ({ ok: true, failures: [] }))).verdict).toBe('valid');
  });
  it('the rules get the claims as signed (the two levels, the disclosure in its place), and the answer\'s claims are read after the rules ran', async () => {
    const v = named('shown in a call');
    let seen: Record<string, unknown> | undefined;
    const got = await withRules(v, (c) => { seen = c as Record<string, unknown>; return checkPermitClaims(c, { signer: 'business' }); });
    expect(got.verdict).toBe('valid');
    expect(Object.keys(seen?.obt as object).sort()).toEqual(['acts', 'agent', 'approval', 'rev_id', 'ts12']);
    expect(seen).not.toHaveProperty('acts');
    expect(seen).not.toHaveProperty('_sd_alg');
    expect(got.claims).not.toHaveProperty('obt');
    // Rules that change what they took: the steps after them, and the answer, read what the rules left.
    const odd = named('a member that no permit has, in obt');
    const kept = await withRules(odd, (c) => checkPermitClaims(c, { signer: 'business' }));
    expect([kept.verdict, failedCodes(kept.steps).claims]).toEqual(['not_valid', 'bad_claims']);
    const cut = await withRules(odd, (c) => { delete ((c as { obt: Record<string, unknown> }).obt).limit; return checkPermitClaims(c, { signer: 'business' }); });
    expect(cut.verdict).not.toBe('not_valid');
    expect(cut.claims).not.toHaveProperty('limit');
  });
});

describe('🔴 OBT-PMT-8.3: each permit vector gets its verdict and the code of each step', () => {
  it('each name once; every code of the check has a vector; every verdict is there', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const seen = new Set(file.vectors.flatMap((v) => Object.entries(v.expect.codes).map(([id, code]) => `${id}:${code}`)));
    for (const [id, codes] of Object.entries(PERMIT_CODES)) for (const code of codes) expect(seen, `${id}:${code}`).toContain(`${id}:${code}`);
    // And each code a vector names is a code of its step in the table: the check gives no answer outside PERMIT_CODES.
    const table = new Set(Object.entries(PERMIT_CODES).flatMap(([id, codes]) => codes.map((code) => `${id}:${code}`)));
    for (const pair of seen) expect(table, pair).toContain(pair);
    for (const verdict of ['valid', 'not_valid', 'do_not_rely', 'unknown_issuer']) expect(file.vectors.some((v) => v.expect.verdict === verdict), verdict).toBe(true);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const fetched: Array<string | null> = [];
    const got = await checkPermit(v.permit, inputsOf(v.options, fetched));
    expect(got.verdict, v.about).toBe(v.expect.verdict);
    // 🔒 8.4-01: with a kept list nothing is fetched. And the token that the status step read comes back exactly
    // when the list gave its answer (0 or 1): the kept one, else the one that the fetcher gave. A receiver keeps it.
    const kept = Object.hasOwn(v.options, 'status_list_kept');
    if (kept) expect(fetched, v.about).toEqual([]);
    const statusCode = got.steps.find((s) => s.id === 'status')?.code;
    // A cancel note that the receiver took: no list is read, fetched or kept, and the answer names the permit invalid.
    if (statusCode === 'permit_cancelled') expect([fetched, got.status, got.statusListIat, got.steps.find((s) => s.id === 'status')!.ok], v.about).toEqual([[], 'invalid', null, false]);
    const answered = statusCode === 'ok' || statusCode === 'status_invalid';
    expect(got.statusListToken, v.about).toBe(answered ? (kept ? v.options.status_list_kept : fetched.at(-1)) : null);
    if (answered) expect(typeof got.statusListToken).toBe('string');
    // And the `exp` and the `ttl` of that list (how long a receiver may keep it: statusListUsable), else none.
    const listTimes = answered ? JSON.parse(Buffer.from((got.statusListToken as string).split('.')[1]!, 'base64url').toString('utf8')) as { exp: number; ttl: number } : null;
    expect([got.statusListExp, got.statusListTtl], v.about).toEqual(listTimes === null ? [null, null] : [listTimes.exp, listTimes.ttl]);
    expect(failedCodes(got.steps), v.about).toEqual(v.expect.codes);
    expect(got.steps.map((s) => s.id)).toEqual(PERMIT_STEP_IDS.slice(0, got.steps.length));
    if (v.expect.complete !== undefined) expect(got.complete).toBe(v.expect.complete);
    if (v.expect.permit_digest !== undefined) expect(got.permitDigest).toBe(v.expect.permit_digest);
    expect(got.signer !== null).toBe(got.verdict === 'valid');
    // 🔴 The KB-JWT's claims come back exactly when the holder step ran and did not refuse it: a receiver reads its
    // obt.call and nonce there (Part 4); the check reads neither.
    const holder = got.steps.find((s) => s.id === 'holder');
    const shown = holder !== undefined && holder.ok !== false && holder.code !== 'not_run';
    expect(got.kbClaims !== null && typeof got.kbClaims.sd_hash === 'string', v.about).toBe(shown);
  });
  it('the checker\'s own clock (currentTime): a Date; left out it is the time of the check; a list dated after it is not read', async () => {
    const v = file.vectors.find((x) => x.name === 'valid on a list from after the check')!; // a list of five days after the step
    const base = inputsOf(v.options);
    const at = (r: { steps: Array<{ id: string; ok: boolean | null; code: string }> }) => { const s = r.steps.find((x) => x.id === 'status')!; return [s.ok, s.code]; };
    const listIat = (JSON.parse(Buffer.from(v.options.status_lists[Object.keys(v.options.status_lists)[0]!]!.split('.')[1]!, 'base64url').toString('utf8')) as { iat: number }).iat;
    // With no clock given the clock is `now`: a call as it arrives. The list of five days later is not read.
    expect(at(await checkPermit(v.permit, { ...base, currentTime: undefined }))).toEqual([null, 'list_not_yet']);
    // A later checker gives its clock: 300 seconds before the list's iat reads it, 301 does not.
    expect(at(await checkPermit(v.permit, { ...base, currentTime: new Date((listIat - 300) * 1000) }))).toEqual([true, 'ok']);
    const early = await checkPermit(v.permit, { ...base, currentTime: new Date((listIat - 301) * 1000) });
    expect([at(early), early.verdict, early.status, early.statusListToken, early.statusListIat]).toEqual([[null, 'list_not_yet'], 'do_not_rely', null, null, null]);
    expect(early.steps.find((s) => s.id === 'status')!.detail).toMatch(/after the checker's clock: its answer is not read/);
    for (const bad of [null, 1801483200, '2027-02-06T12:00:00Z', new Date(Number.NaN), {}]) await expect(checkPermit(v.permit, { ...base, currentTime: bad as never })).rejects.toThrow(TypeError);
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
  // The payload as signed (the naming rule, Part 0): `iat` at its top level, the step's own members in `obt`.
  const r1Signed = JSON.parse(Buffer.from(p64, 'base64url').toString('utf8')) as { iat: number; obt: Record<string, unknown> & { kind: string } };

  it('a step the agent signed passes with the permit\'s signer; signed by another key, or outside the permit\'s acts, it fails', async () => {
    const business = await pair();
    const agent = await pair();
    const buyer = `obt-key:sha256:${b64u(await sha(`{"crv":"P-256","kty":"EC","x":"${business.jwk.x}","y":"${business.jwk.y}"}`))}`;
    const iat = r1Signed.iat - 86400;
    const uri = 'https://business.example/obt/permits/1';
    const tax = part(['c2FsdHNhbHRzYWx0c2FsdA', 'tax_id', 'DE123456789']);
    const decoys = [webcrypto.getRandomValues(new Uint8Array(32)), webcrypto.getRandomValues(new Uint8Array(32))].map((d) => b64u(d));
    // A permit is valid only when its type was checked (6.3): the test's own type metadata, which the permit pins.
    const typeMetadata = enc.encode(JSON.stringify({ vct: 'https://openbusinesstrust.eu/vct/permit/v0' }));
    const integrity = `sha256-${Buffer.from(await subtle.digest('SHA-256', typeMetadata)).toString('base64')}`;
    const permitPayload = {
      _sd_alg: 'sha-256', vct: 'https://openbusinesstrust.eu/vct/permit/v0', 'vct#integrity': integrity,
      iat, nbf: iat, exp: iat + 90 * 86400, adm_nbf: iat, adm_exp: iat + 60 * 86400,
      cnf: { jwk: agent.jwk }, status: { status_list: { idx: 5, uri } },
      subAttrs: [{ sub_id: buyer, attrs: { country: 'DE', legal_form: 'company', _sd: [b64u(await sha(tax)), ...decoys].sort() } }],
      // The naming rule (Part 0 clause 9.1): the permit's own names are members of `obt`.
      obt: {
        rev_id: '9001', agent: { app: 'app_buyer', client_id: 'cl_1' },
        acts: ['request', 'offer', 'order', 'accept'],
        ts12: { start_date: day(iat), end_date: day(iat + 60 * 86400), reference_number: 'obt-p-compose1', purpose: 'Buy consulting for the business' },
        approval: { how: 'holder_key', time: `${new Date((iat - 60) * 1000).toISOString().slice(0, 19)}Z` },
      },
    };
    const permit = `${await sign({ typ: 'dc+sd-jwt', alg: 'ES256' }, permitPayload, business.k)}~${tax}~`;
    const list = await sign({ typ: 'statuslist+jwt', alg: 'ES256' }, {
      sub: uri, iat: r1.options.receivedAt - 600, exp: r1.options.receivedAt + 3000, ttl: 3600, status_list: { bits: 1, lst: b64u(deflateSync(new Uint8Array(64))) },
    }, business.k);
    const key = { verdict: 'valid', keyDigest: buyer, claims: { cnf: { jwk: business.jwk }, business: { country: 'DE', legal_form: 'company', tax_id: 'DE123456789' } } };
    const checked = await checkPermit(permit, {
      key, now: new Date(r1.options.receivedAt * 1000), checkClaims: checkPermitClaims, typeMetadata, fetchStatusList: async () => list, act: r1Signed.obt.kind,
    });
    expect(checked.verdict, JSON.stringify(failedCodes(checked.steps))).toBe('valid');

    const stepPayload = { ...r1Signed, obt: { ...r1Signed.obt, from: buyer, permit: await permitDigestOf(permit) } };
    const inputs = { ...r1.options, terms: r1.options.terms_b64url === undefined ? undefined : bytes(r1.options.terms_b64url) };
    delete (inputs as { terms_b64url?: string }).terms_b64url;
    const step = await sign(header, stepPayload, agent.k);
    expect((await checkStep(step, { ...inputs, signer: checked.signer! })).code).toBe('ok');
    expect((await checkStep(await sign(header, stepPayload, business.k), { ...inputs, signer: checked.signer! })).code).toBe('bad_signature');
    const narrow = { ...checked.signer!, acts: checked.signer!.acts.filter((a: string) => a !== 'request') };
    expect((await checkStep(step, { ...inputs, signer: narrow })).code).toBe('act_not_permitted');

    // 🔒 Part 2 OBT-PMT-8.4-01, Part 11 OBT-TRM-9-04, Annex J `permitStatus`: the whole path, nothing stood in.
    // The receiver's check read the list: it comes back, and the receiver keeps it with the step.
    expect(checked.statusListToken).toBe(list);
    // Later the business signs a list with an OLDER iat that shows the permit cancelled (index 5), and serves it.
    const cancelledBits = new Uint8Array(64); cancelledBits[0] = 1 << 5;
    const backdated = await sign({ typ: 'statuslist+jwt', alg: 'ES256' }, {
      sub: uri, iat: r1.options.receivedAt - 300, exp: r1.options.receivedAt + 3300, ttl: 3600, status_list: { bits: 1, lst: b64u(deflateSync(cancelledBits)) },
    }, business.k);
    // A list of today alone: the permit reads "cancelled at that time". A checker cannot see when a list was signed.
    const today = await checkPermit(permit, { key, now: new Date(r1.options.receivedAt * 1000), checkClaims: checkPermitClaims, typeMetadata, fetchStatusList: async () => backdated });
    expect([today.verdict, failedCodes(today.steps).status, today.signer]).toEqual(['do_not_rely', 'status_invalid', null]);
    // A third party reads the receiver's deal file. Its own permit check serves the list of today, and reads the kept
    // list when the file gives one. It holds no key and no permit of its own.
    const fetched: string[] = [];
    const reader = {
      signerOf: () => undefined,
      checkPermit: (text: string, _key: unknown, at: number, kept: { statusListToken?: string }) => checkPermit(text, {
        key, now: new Date(at * 1000), checkClaims: checkPermitClaims, typeMetadata, fetchStatusList: async (u: string) => { fetched.push(u); return backdated; }, ...kept,
      }),
    };
    // A deal file is the record of a version 1 deal (Part 11 6.1-08): the same step, signed as a version 1 step.
    const step1 = await sign({ ...header, typ: STEP_TYP_1 }, stepPayload, agent.k);
    const fileOf = (more: object) => ({ form: DEAL_FILE_FORM, own: [(stepPayload.obt as Record<string, unknown>).to as string], permits: [permit], entries: [{ step: step1, at: r1.options.receivedAt, ...more }] });
    const withKept = await replayDeal(fileOf({ permitStatus: checked.statusListToken }) as never, reader as never);
    expect([withKept.problems.map((x) => `${x.code}: ${x.detail}`), withKept.entries.map((x) => x.code), fetched]).toEqual([[], ['ok'], []]);
    // The same file without the kept list: the list of today decides, and the step is refused.
    const without = await replayDeal(fileOf({}) as never, reader as never);
    expect([without.problems.map((x) => x.code), without.entries.map((x) => x.code), fetched]).toEqual([['step_refused'], ['no_permit'], [uri]]);
    // A reader that HOLDS the permit itself (the file carries none) gets the kept list too, as the third argument of signerOf.
    const holder = {
      signerOf: async (p: { permit?: string }, at: number, kept: { statusListToken?: string }) => (p.permit === undefined ? undefined
        : (await checkPermit(permit, { key, now: new Date(at * 1000), checkClaims: checkPermitClaims, typeMetadata, fetchStatusList: async () => backdated, ...kept })).signer ?? undefined),
    };
    const noPermits = (more: object) => { const f = fileOf(more) as { permits?: string[] }; delete f.permits; return f; };
    const heldKept = await replayDeal(noPermits({ permitStatus: checked.statusListToken }) as never, holder as never);
    expect([heldKept.problems.map((x) => x.code), heldKept.entries.map((x) => [x.code, x.keptLists])]).toEqual([[], [['ok', ['permitStatus']]]]);
    const heldNone = await replayDeal(noPermits({}) as never, holder as never);
    expect([heldNone.problems.map((x) => x.code), heldNone.entries.map((x) => [x.code, x.keptLists])]).toEqual([['step_refused'], [['no_permit', []]]]);
    // A kept list that is not the business's own (the agent's key signed it) proves nothing: the permit check refuses it.
    const forged = await sign({ typ: 'statuslist+jwt', alg: 'ES256' }, { sub: uri, iat: r1.options.receivedAt - 600, exp: r1.options.receivedAt + 3000, ttl: 3600, status_list: { bits: 1, lst: b64u(deflateSync(new Uint8Array(64))) } }, agent.k);
    const withForged = await replayDeal(fileOf({ permitStatus: forged }) as never, reader as never);
    expect([withForged.problems.map((x) => x.code), withForged.entries.map((x) => x.code)]).toEqual([['step_refused'], ['no_permit']]);
  });
});
