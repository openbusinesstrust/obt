/**
 * The OBT standby key (Part 3 clause 9.6; Part 1 OBT-KEY-9-03; Part 5 OBT-REG-5-07): a status list that the standby key
 * signs for an issuer that has stopped, read through the real checks. The receipt and the key are the EXAMPLE
 * fixtures' claims, signed again by a seal that the test makes (testSeal.mjs), so the test holds the key that signs
 * the standby certificate. Nothing is mocked: WebCrypto, the X.509 reader and inflate run. The issuer's own list of
 * before the stop is in the vectors (fixtures/vectors.json, key-vectors.json); the issuer list's side in
 * issuer-list-vectors.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import ts from 'typescript';
import { describe, it, expect, beforeAll } from 'vitest';
import { checkReceipt, checkKey, keySealOf, KEY_STOPPED_WINDOW_S, type CheckOptions, type KeyCheckOptions, type CheckResult, type KeyCheckResult } from '../src/index.mjs';
import { readHolderStatusList } from '../src/permit.mjs';
import { acceptStandbyCertificateUpload, acceptStatusListUpload, standbyCopyOf, standbyAddressOf, listsToKeep, spkiSha256, OBT_STATUS_BASE, MAX_TOKEN_CHARS } from '../src/host.mjs';
import { readIssuerList, standbyAt, nextUpdateOf, listIssueDateTimeOf, statedStopsOf, ISSUER_LIST_FACTS, type IssuerList } from '../src/issuerList.mjs';
import { makeStandbyCertificate, standbyCertificateFault } from '../src/standby.mjs';
import { parseCertificate, tlv, children } from '../src/x509.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readVectors, optionsOf, readKeyVectors, keyOptionsOf, FIXTURES } from './vectorOptions.mjs';
import { makeSeal, makeStandbyKey, makeTimeStampAuthority, signIssuerList, type TestSeal } from './testSeal.mjs';

const text = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');
const b64u = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');
const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
const ORG = 'VATPT-000000000';
/**
 * The seal's subject in other bytes with the same values: its country as a PrintableString, not a UTF8String. A
 * standby certificate names the seal's subject byte for byte (Part 3 OBT-RCP-9.6-01: a chain links by the bytes).
 */
const subjectInOtherBytes = (seal: TestSeal) => {
  const raw = Uint8Array.from((parseCertificate(Buffer.from(seal.x5c[0]!, 'base64')) as unknown as { subjectRaw: Uint8Array }).subjectRaw);
  const country = Buffer.from('0603550406' + '0c' + '025054', 'hex');
  const at = Buffer.from(raw).indexOf(country);
  if (at < 0) throw new Error('the test seal names no country as a UTF8String');
  raw[at + 5] = 0x13;
  return raw;
};
const DAY = 86400;

interface Fixture { payload: { iss: string; iat: number; status: { status_list: { uri: string; idx: number } } }; disclosures: string[]; iat: number }
const fixtureOf = (name: string): Fixture => {
  const [jwt, ...rest] = text(name).split('~');
  const [h, p] = jwt!.split('.');
  const header = JSON.parse(Buffer.from(h!, 'base64url').toString('utf8')) as { iat: number };
  return { payload: JSON.parse(Buffer.from(p!, 'base64url').toString('utf8')) as Fixture['payload'], disclosures: rest.slice(0, -1), iat: header.iat };
};
/** A status list of `bits` bits for each of 64 entries, the entry `idx` set to `value`. */
const listBody = (uri: string, bits: number, iat: number, idx: number, value = 0) => {
  const raw = new Uint8Array((64 * bits) / 8);
  const bit = idx * bits;
  raw[bit >> 3] |= value << (bit & 7);
  return { sub: uri, iat, exp: iat + 3600, ttl: 600, status_list: { bits, lst: b64u(deflateSync(raw)) } };
};
const stepOf = (r: CheckResult | KeyCheckResult, id: string) => { const s = r.steps.find((x) => x.id === id); return s === undefined ? undefined : [s.ok, s.code]; };
const detailOf = (r: CheckResult | KeyCheckResult, id: string) => r.steps.find((x) => x.id === id)?.detail ?? '';

type Kind = 'receipt' | 'key';
interface World {
  seal: TestSeal; standby: Awaited<ReturnType<typeof makeStandbyKey>>; fixture: Fixture; compact: string; now: Date; nowS: number;
  /** The standby certificate that the seal signed for the standby key. */
  d: Uint8Array;
  /** A receipt's time stamp (5 seconds after its own time) and that time; a key has none. */
  stampOf(at: number): Promise<Uint8Array>; stampAt: number; tsaCertificate: Uint8Array | null;
  /**
   * The options of a check of a stopped issuer: no anchor now, the stop at `stopAt`, its granted run from `from`, the
   * standby key named; a receipt with its time stamp (`timeStamp`: another, or null for none).
   */
  options(o?: { stopAt?: number; from?: number; certificate?: Uint8Array | null; stopped?: boolean; list?: string; now?: Date; timeStamp?: Uint8Array | null }): CheckOptions & KeyCheckOptions;
  /** A copy that the standby key signs: the header's x5c is the standby certificate, then the seal (9.6-05). */
  copy(o?: { d?: Uint8Array; x5c?: string[]; value?: number; iat?: number; signWith?: 'standby' | 'seal' }): Promise<string>;
}
const BITS: Record<Kind, number> = { receipt: 4, key: 1 };
/**
 * A world of one kind, its seal and standby key made at `at` (the time of the vectors when it is left out); `sealDays`:
 * how long its seal lives after `at`.
 */
async function worldOf(kind: Kind, at?: Date, sealDays?: number, rootDays?: number): Promise<World> {
  const base = kind === 'receipt'
    ? (() => { const v = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; time_stamp?: string }> }; return optionsOf(v.vectors.find((x) => x.name === 'a valid receipt, no time stamp given')!, v.defaults, checkReceiptClaims); })()
    : (() => { const v = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string }> }; return keyOptionsOf(v.vectors[0]!, v.defaults, checkKeyClaims); })();
  const now = at ?? (base as { now: Date }).now;
  const nowS = Math.floor(now.getTime() / 1000);
  const fixture = fixtureOf(kind === 'receipt' ? 'receipt-valid.sd-jwt' : 'key-valid.sd-jwt');
  const seal = await makeSeal({ now, iss: fixture.payload.iss, ...(sealDays === undefined ? {} : { sealDays }), ...(rootDays === undefined ? {} : { rootDays }) });
  const standby = await makeStandbyKey({ now });
  const compact = await seal.sdJwt(fixture.payload, fixture.disclosures, fixture.iat);
  const { uri, idx } = fixture.payload.status.status_list;
  // Made when the host took on the standby key: valid from 30 days before the time of the check, so at each stop.
  const d = await seal.standbyCertificate({ publicKey: standby.publicKey, notBefore: new Date(now.getTime() - 30 * DAY * 1000) });
  // A receipt chains to a stopped issuer only at a trusted time stamp's time, before the stop (Part 5 OBT-REG-6-04,
  // 5-07): it carries one, 5 seconds after its own time, from an authority that the check trusts.
  const tsa = kind === 'receipt' ? await makeTimeStampAuthority({ now }) : null;
  const stampOf = async (t: number) => tsa!.stamp(compact.split('~')[0]!, new Date(t * 1000));
  const stampAt = fixture.payload.iat + 5;
  const stamp = tsa === null ? null : await stampOf(stampAt);
  const world: World = {
    seal, standby, fixture, compact, now, nowS, d, stampOf, stampAt, tsaCertificate: tsa?.certificate ?? null,
    options: ({ stopAt = nowS - 600, from = nowS - 30 * DAY, certificate = standby.certificate, stopped = true, list, now: at = now, timeStamp = stamp } = {}) => ({
      ...(base as CheckOptions & KeyCheckOptions), now: at, revocationLists: [seal.crl], fetchCrl: undefined, trustAnchorFacts: undefined,
      // No anchor names the issuer now: its chain reaches it through `standby` alone (Part 1 OBT-KEY-9-03, Part 5
      // OBT-REG-5-07), a receipt's at its time stamp's time.
      trustAnchors: [], trustAnchorIssuers: [], trustAnchorPolicies: [],
      ...(tsa === null ? {} : { timeStamp: timeStamp ?? undefined, timeStampAnchors: [tsa.certificate] }),
      standby: {
        kind, certificate,
        stopped: stopped ? [{
          organizationIdentifier: ORG, at: new Date(stopAt * 1000), from: new Date(from * 1000), trustAnchor: seal.anchors.trustAnchors[0]!, policies: ['2.999.1'],
          ...(kind === 'key' ? { facts: [...ISSUER_LIST_FACTS] } : {}),
        }] : [],
      },
      fetchStatusList: async () => { if (list === undefined) throw new Error('no list given'); return list; },
    }),
    copy: async ({ d: cert = d, x5c, value = 0, iat = nowS - 60, signWith = 'standby' } = {}) => {
      const header = { alg: 'ES256', typ: 'statuslist+jwt', x5c: x5c ?? [b64(cert), ...seal.x5c] };
      const body = listBody(uri, BITS[kind], iat, idx, value);
      return signWith === 'standby' ? standby.sign(header, body) : seal.sign(header, body);
    },
  };
  return world;
}
const check = (kind: Kind, compact: string, options: CheckOptions & KeyCheckOptions) => (kind === 'receipt' ? checkReceipt(compact, options) : checkKey(compact, options));

describe('🔴 Part 3 OBT-RCP-9.6-02, 9.6-03: a list that the standby key signs, for an issuer that has stopped', () => {
  const worlds = {} as Record<Kind, World>;
  beforeAll(async () => { worlds.receipt = await worldOf('receipt'); worlds.key = await worldOf('key'); });

  for (const kind of ['receipt', 'key'] as const) {
    it(`${kind}: valid as of the last list, with the time of the stop`, async () => {
      const w = worlds[kind];
      const r = await check(kind, w.compact, w.options({ list: await w.copy() }));
      expect([r.verdict, r.status, stepOf(r, 'status')]).toEqual(['valid', 'valid', [true, 'as_of_last_list']]);
      expect(r.statusAsOf).toBe(new Date((w.nowS - 600) * 1000).toISOString());
      // The step names the stop and that the standby key signed the list.
      expect(r.steps.find((s) => s.id === 'status')!.detail).toMatch(/standby key/);
    });
    it(`${kind}: a status that is not valid stays so, as of the last list`, async () => {
      const w = worlds[kind];
      const r = await check(kind, w.compact, w.options({ list: await w.copy({ value: 1 }) }));
      expect([r.verdict === 'valid', r.status, stepOf(r, 'status')]).toEqual([false, 'invalid', [false, 'status_invalid']]);
      expect(r.statusAsOf).toBe(new Date((w.nowS - 600) * 1000).toISOString());
    });
    it(`${kind}: refused when the issuer list names no standby key: read as the issuer's own list, its seal is no authority`, async () => {
      const w = worlds[kind];
      const r = await check(kind, w.compact, w.options({ list: await w.copy(), certificate: null }));
      expect(stepOf(r, 'status')).toEqual([false, 'bad_status_list']);
      expect(detailOf(r, 'status')).toMatch(/a certificate in x5c that signs another is not a CA/);
      expect(r.statusAsOf).toBeNull();
    });
    it(`${kind}: refused when the issuer list names ANOTHER standby key`, async () => {
      const w = worlds[kind];
      const other = await makeStandbyKey({ now: w.now });
      const r = await check(kind, w.compact, w.options({ list: await w.copy(), certificate: other.certificate }));
      expect(stepOf(r, 'status')).toEqual([false, 'bad_status_list']);
      expect(detailOf(r, 'status')).toMatch(/a certificate in x5c that signs another is not a CA/);
    });
    it(`${kind}: refused for an issuer that has not stopped (the standby key signs for a stopped issuer only)`, async () => {
      const w = worlds[kind];
      // The issuer is listed and has not stopped: the anchors in hand name it.
      const o = w.options({ list: await w.copy(), stopped: false });
      const r = await check(kind, w.compact, { ...o, ...w.seal.anchors });
      expect(stepOf(r, 'status')).toEqual([false, 'bad_status_list']);
      expect(r.steps.find((s) => s.id === 'status')!.detail).toMatch(/does not state this .* issuer stopped/);
    });
    for (const [why, reason, make] of [
      ['signed by another key than the seal', /not signed by the seal that follows it in x5c/, async (w: World) => w.copy({ d: await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, signer: (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])).privateKey }) })],
      ['a certification authority', /is a certification authority, has a keyUsage other than digitalSignature alone/, async (w: World) => w.copy({ d: await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, ca: true }) })],
      ['a keyUsage of keyCertSign', /is a certification authority, has a keyUsage other than digitalSignature alone/, async (w: World) => w.copy({ d: await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, usage: 'cert' }) })],
      ['a keyUsage of digitalSignature and keyCertSign', /is a certification authority, has a keyUsage other than digitalSignature alone/, async (w: World) => w.copy({ d: await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, usage: 'both' }) })],
      ['naming the seal\'s subject in other bytes, with the same values', /not signed by the seal that follows it in x5c/, async (w: World) => w.copy({ d: await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, issuerRaw: subjectInOtherBytes(w.seal) }) })],
      ['not valid yet at the time of the stop', /is not valid at the time of the stop/, async (w: World) => w.copy({ d: await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, notBefore: new Date((w.nowS - 300) * 1000) }) })],
      ['ended before the stop', /is not valid at the time of the stop/, async (w: World) => w.copy({ d: await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, notBefore: new Date((w.nowS - 30 * DAY) * 1000), notAfter: new Date((w.nowS - 700) * 1000) }) })],
      ['alone in x5c, with no seal after it', /holds the standby certificate alone/, async (w: World) => w.copy({ x5c: [b64(await w.seal.standbyCertificate({ publicKey: w.standby.publicKey }))] })],
      // Signed by the seal's key, but naming another issuer than the seal's subject (RFC 5280 6.1.3 (a)(4)).
      ['naming another issuer than the seal, though the seal\'s key signed it', /not signed by the seal that follows it in x5c/, async (w: World) => w.copy({ d: await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, issuerName: [['C', 'PT'], ['O', 'Someone else (not real)'], ['CN', 'Another seal']] }) })],
      ['with a critical extension that the checker does not read', /a critical extension that this checker does not read/, async (w: World) => w.copy({ d: await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, critical: true }) })],
    ] as const) {
      it(`${kind}: refused, the standby certificate ${why} (9.6-01)`, async () => {
        const w = worlds[kind];
        const r = await check(kind, w.compact, w.options({ list: await make(w) }));
        expect([r.verdict, stepOf(r, 'status')]).toEqual(['not_valid', [false, 'bad_status_list']]);
        expect(detailOf(r, 'status')).toMatch(reason);
      });
    }
    it(`${kind}: refused, the standby certificate followed by the seal of ANOTHER issuer`, async () => {
      const w = worlds[kind];
      const other = await makeSeal({ now: w.now, iss: 'https://other.example', orgId: 'VATPT-000000001' });
      const d = await other.standbyCertificate({ publicKey: w.standby.publicKey });
      const r = await check(kind, w.compact, w.options({ list: await w.copy({ x5c: [b64(d), ...other.x5c] }) }));
      expect(stepOf(r, 'status')).toEqual([false, 'bad_status_list']);
      expect(detailOf(r, 'status')).toMatch(/the issuer's seal chain does not reach the issuer list under this issuer as it was listed before its stop/);
    });
    it(`${kind}: refused, a list whose signature is not the standby key's`, async () => {
      const w = worlds[kind];
      // The header names the standby certificate first, and the seal signs: it does not verify with the standby key.
      const r = await check(kind, w.compact, w.options({ list: await w.copy({ signWith: 'seal' }) }));
      expect(stepOf(r, 'status')).toEqual([false, 'bad_status_list']);
      expect(detailOf(r, 'status')).toMatch(/does not verify with the standby key/);
    });
    it(`${kind}: refused, a copy dated before the stop: the standby key signs only for an issuer that has stopped (9.6-05)`, async () => {
      const w = worlds[kind];
      const r = await check(kind, w.compact, w.options({ list: await w.copy({ iat: w.nowS - 660 }) }));
      expect([stepOf(r, 'status'), r.statusAsOf]).toEqual([[false, 'bad_status_list'], null]);
      expect(detailOf(r, 'status')).toMatch(/before the issuer stopped/);
    });
    it(`${kind}: refused, a copy whose seal is of the same issuer and authority but binds another address than the ${kind}'s iss (9.3-03)`, async () => {
      const w = worlds[kind];
      const keys = await w.seal.newKey();
      const other = await w.seal.reissue({ keys, iss: 'https://another-origin.example', serial: [0x10, 0x03] });
      const d = await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, signer: keys.privateKey, notBefore: new Date((w.nowS - 30 * DAY) * 1000) });
      const r = await check(kind, w.compact, w.options({ list: await w.copy({ x5c: [b64(d), ...other.x5c] }) }));
      expect([stepOf(r, 'status'), r.statusAsOf]).toEqual([[false, 'bad_status_list'], null]);
      expect(detailOf(r, 'status')).toMatch(new RegExp(`certificate binds other origins than the ${kind}'s issuer`));
    });
    it(`${kind}: the token's own checks hold for a standby list too (9.3-02: an expired copy is not read)`, async () => {
      const w = worlds[kind];
      const r = await check(kind, w.compact, w.options({ list: await w.copy({ iat: w.nowS - 7200 }) }));
      expect(stepOf(r, 'status')).toEqual([null, 'list_expired']);
    });
    it(`${kind}: the issuer's own list, signed after the stop, is refused (9.6-06)`, async () => {
      const w = worlds[kind];
      const own = await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, listBody(w.fixture.payload.status.status_list.uri, BITS[kind], w.nowS - 60, w.fixture.payload.status.status_list.idx));
      const r = await check(kind, w.compact, w.options({ list: own, stopAt: w.nowS - 600 }));
      expect(stepOf(r, 'status')).toEqual([false, 'bad_status_list']);
      expect(r.steps.find((s) => s.id === 'status')!.detail).toMatch(/after its issuer stopped/);
      // Signed before the stop: read, as of the last list.
      const before = await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, listBody(w.fixture.payload.status.status_list.uri, BITS[kind], w.nowS - 900, w.fixture.payload.status.status_list.idx));
      const ok = await check(kind, w.compact, w.options({ list: before, stopAt: w.nowS - 600 }));
      expect([ok.verdict, stepOf(ok, 'status')]).toEqual(['valid', [true, 'as_of_last_list']]);
    });
    it(`${kind}: the issuer's own list, signed at the very second of the stop, is read; its seal begun after the stop, it is refused (9.6-06)`, async () => {
      const w = worlds[kind];
      const { uri, idx } = w.fixture.payload.status.status_list;
      const at = await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, listBody(uri, BITS[kind], w.nowS - 600, idx));
      const ok = await check(kind, w.compact, w.options({ list: at, stopAt: w.nowS - 600 }));
      expect([ok.verdict, stepOf(ok, 'status'), ok.statusAsOf]).toEqual(['valid', [true, 'as_of_last_list'], new Date((w.nowS - 600) * 1000).toISOString()]);
      const re = await w.seal.reissue({ notBefore: new Date((w.nowS - 599) * 1000) });
      const late = await re.sign!({ alg: 'ES256', typ: 'statuslist+jwt', x5c: re.x5c }, listBody(uri, BITS[kind], w.nowS - 900, idx));
      const r = await check(kind, w.compact, w.options({ list: late, stopAt: w.nowS - 600 }));
      expect(stepOf(r, 'status')).toEqual([false, 'bad_status_list']);
      expect(detailOf(r, 'status')).toMatch(/seal certificate begins .*after its issuer stopped/);
      // A seal certificate that begins at the very second of the stop is the issuer's.
      const atStop = await w.seal.reissue({ notBefore: new Date((w.nowS - 600) * 1000) });
      const onTime = await atStop.sign!({ alg: 'ES256', typ: 'statuslist+jwt', x5c: atStop.x5c }, listBody(uri, BITS[kind], w.nowS - 600, idx));
      expect(stepOf(await check(kind, w.compact, w.options({ list: onTime, stopAt: w.nowS - 600 })), 'status')).toEqual([true, 'as_of_last_list']);
    });
  }
});

describe('🔴 Part 1 OBT-KEY-9-03: a key of a stopped issuer, for 7 days after the stop', () => {
  let w: World;
  beforeAll(async () => { w = await worldOf('key'); });
  it('one second before the 7 days end: valid as of the last list; at their end: issuer_stopped, and no list is fetched', async () => {
    expect(KEY_STOPPED_WINDOW_S).toBe(7 * DAY);
    const stopAt = w.fixture.payload.iat + 60;
    const end = stopAt + KEY_STOPPED_WINDOW_S;
    // A seal, a CRL and a standby copy of the time of the check (the test's CRL holds for one day).
    const later = await worldOf('key', new Date((end - 1) * 1000));
    const before = await checkKey(later.compact, later.options({ list: await later.copy(), stopAt }));
    expect([before.verdict, stepOf(before, 'status')]).toEqual(['valid', [true, 'as_of_last_list']]);
    let fetched = 0;
    const after = await checkKey(later.compact, { ...later.options({ stopAt, now: new Date(end * 1000) }), fetchStatusList: async () => { fetched += 1; return ''; } });
    expect([after.verdict, stepOf(after, 'status'), fetched]).toEqual(['do_not_rely', [false, 'issuer_stopped'], 0]);
    expect(after.statusAsOf).toBeNull();
  });
  it('a key dated after the stop: issuer_stopped at once (an issuer that has stopped issues no key)', async () => {
    const r = await checkKey(w.compact, w.options({ list: await w.copy(), stopAt: w.fixture.payload.iat - 1 }));
    expect([r.verdict, stepOf(r, 'status')]).toEqual(['do_not_rely', [false, 'issuer_stopped']]);
    // Dated at the second of the stop: still the issuer's.
    const same = await checkKey(w.compact, w.options({ list: await w.copy(), stopAt: w.fixture.payload.iat }));
    expect(stepOf(same, 'status')).toEqual([true, 'as_of_last_list']);
  });
  it('keySealOf: the key chains to the issuer as it was listed before the stop (the first three steps of the key check, no other)', async () => {
    const o = w.options({ list: await w.copy() });
    expect(await keySealOf(w.compact, o)).toMatchObject({ sealed: true });
    expect(await keySealOf(w.compact, { ...o, standby: undefined })).toMatchObject({ sealed: false, code: 'unknown_issuer' });
  });
});

describe('🔴 Part 5 OBT-REG-5-05, 5-07, 6-04: a receipt of a stopped issuer chains to it only through a trusted time stamp, from the start of its last granted run to before the stop', () => {
  let w: World;
  beforeAll(async () => { w = await worldOf('receipt'); });
  const run = async (o: Parameters<World['options']>[0] & { anchors?: boolean }) => {
    let fetched = 0;
    const { anchors, ...rest } = o;
    const r = await checkReceipt(w.compact, { ...w.options({ list: await w.copy(), ...rest }), ...(anchors ? w.seal.anchors : {}), fetchStatusList: async () => { fetched += 1; return w.copy(); } });
    return { r, fetched, why: detailOf(r, 'header') };
  };
  it('no time stamp, no anchor in hand: an unknown issuer, whatever `standby` says; its list is not fetched', async () => {
    const { r, fetched } = await run({ timeStamp: null });
    expect([r.verdict, stepOf(r, 'header'), fetched]).toEqual(['unknown_issuer', [false, 'unknown_issuer'], 0]);
  });
  it('stamped at the very second that its last granted run began: valid as of the last list', async () => {
    const { r, fetched } = await run({ from: w.stampAt });
    expect([r.verdict, stepOf(r, 'status'), r.statusAsOf, fetched]).toEqual(['valid', [true, 'as_of_last_list'], new Date((w.nowS - 600) * 1000).toISOString(), 1]);
  });
  it('stamped one second before its last granted run began (before it was first listed, or while it was withdrawn): an unknown issuer, its list not fetched', async () => {
    const { r, fetched } = await run({ from: w.stampAt + 1 });
    expect([r.verdict, stepOf(r, 'header'), r.statusAsOf, fetched]).toEqual(['unknown_issuer', [false, 'unknown_issuer'], null, 0]);
  });
  it('stamped at the very second of the stop: an unknown issuer', async () => {
    const { r, fetched } = await run({ stopAt: w.stampAt });
    expect([r.verdict, stepOf(r, 'header'), fetched]).toEqual(['unknown_issuer', [false, 'unknown_issuer'], 0]);
  });
  it('anchors in hand that still name the issuer (read before the stop), no time stamp: an unknown issuer, as with the list\'s anchors of now; nothing is fetched', async () => {
    const { r, fetched, why } = await run({ anchors: true, timeStamp: null });
    expect([r.verdict, stepOf(r, 'header'), r.statusAsOf, fetched]).toEqual(['unknown_issuer', [false, 'unknown_issuer'], null, 0]);
    expect(why).toMatch(/states it stopped at .*only through a trusted time stamp in the granted run that ends at the stop/);
  });
  it('anchors in hand that still name the issuer, a time stamp at or after the stop: an unknown issuer', async () => {
    for (const stopAt of [w.stampAt, w.stampAt - 1]) {
      const { r, fetched, why } = await run({ anchors: true, stopAt });
      expect([r.verdict, stepOf(r, 'header'), fetched], String(stopAt)).toEqual(['unknown_issuer', [false, 'unknown_issuer'], 0]);
      expect(why).toMatch(/states it stopped at .*only through a trusted time stamp in the granted run that ends at the stop/);
    }
  });
  it('anchors in hand that still name the issuer, a time stamp before the stop: valid as of the last list', async () => {
    const { r } = await run({ anchors: true });
    expect([r.verdict, stepOf(r, 'status'), r.statusAsOf]).toEqual(['valid', [true, 'as_of_last_list'], new Date((w.nowS - 600) * 1000).toISOString()]);
  });
  // Part 5 OBT-REG-5-07, which replaces 5-05 and narrows 6-04 after a stop: the anchors in hand (those of the stamp's
  // time included) are not read for a stopped issuer. Only the stop's anchor, its policies and its granted run are.
  it('anchors in hand that still name the issuer, a time stamp at the very second its last granted run began: valid as of the last list', async () => {
    const { r } = await run({ anchors: true, from: w.stampAt });
    expect([r.verdict, stepOf(r, 'status')]).toEqual(['valid', [true, 'as_of_last_list']]);
  });
  it('anchors in hand that still name the issuer, a time stamp one second before its last granted run began (an earlier run, or while it was withdrawn): an unknown issuer, its list not fetched', async () => {
    const { r, fetched, why } = await run({ anchors: true, from: w.stampAt + 1 });
    expect([r.verdict, stepOf(r, 'header'), r.statusAsOf, fetched]).toEqual(['unknown_issuer', [false, 'unknown_issuer'], null, 0]);
    expect(why).toMatch(/states it stopped at .*only through a trusted time stamp in the granted run that ends at the stop/);
  });
  it('anchors in hand that still name the issuer, its last granted status under other policies than the seal holds: an unknown issuer', async () => {
    const o = w.options({ list: await w.copy() });
    const r = await checkReceipt(w.compact, { ...o, ...w.seal.anchors, standby: { ...o.standby!, stopped: [{ ...o.standby!.stopped[0]!, policies: ['2.999.9'] }] } });
    expect([r.verdict, stepOf(r, 'header')]).toEqual(['unknown_issuer', [false, 'unknown_issuer']]);
  });
  it('anchors in hand that still name the issuer under the authority it left (its last granted status is under another): an unknown issuer', async () => {
    const other = await makeSeal({ now: w.now, iss: w.fixture.payload.iss });
    const o = w.options({ list: await w.copy() });
    const r = await checkReceipt(w.compact, { ...o, ...w.seal.anchors, standby: { ...o.standby!, stopped: [{ ...o.standby!.stopped[0]!, trustAnchor: other.anchors.trustAnchors[0]! }] } });
    expect([r.verdict, stepOf(r, 'header')]).toEqual(['unknown_issuer', [false, 'unknown_issuer']]);
  });
  it('no time stamp, a seal that has expired since: an unknown issuer (never seal_expired, never a broken chain), with or without anchors in hand that still name the issuer, nothing fetched', async () => {
    const x = await worldOf('receipt', undefined, 1);
    const later = new Date((x.nowS + 2 * DAY) * 1000);
    const answers = [];
    for (const anchors of [false, true]) {
      let fetched = 0;
      const r = await checkReceipt(x.compact, { ...x.options({ timeStamp: null, now: later }), ...(anchors ? x.seal.anchors : {}), fetchStatusList: async () => { fetched += 1; return x.copy(); } });
      answers.push([r.verdict, stepOf(r, 'header'), fetched]);
    }
    // Two checkers, one with anchors read before the stop, give the same answer (Part 5 OBT-REG-5-07): the chain holds
    // at the time the receipt states, and reaches no anchor of now (Part 3 OBT-RCP-10-04).
    expect(answers).toEqual([['unknown_issuer', [false, 'unknown_issuer'], 0], ['unknown_issuer', [false, 'unknown_issuer'], 0]]);
  });
  it('a time stamp whose authority\'s CRL cannot be read (it is not relied on), anchors in hand that still name the issuer: an unknown issuer, as without them; nothing fetched', async () => {
    const v = (readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string }> });
    const vector = v.vectors.find((x) => x.name === 'an issuer that has stopped: a receipt stamped before the stop, and the issuer\'s own list of before the stop, is valid as of the last list')!;
    const o = optionsOf(vector, v.defaults, checkReceiptClaims) as CheckOptions & { fetchCrl: (u: string) => Promise<Uint8Array> };
    const { trustAnchors: _a, trustAnchorIssuers: _i, trustAnchorPolicies: _p, ...rest } = o;
    const inHand = { trustAnchors: [Uint8Array.from(fs.readFileSync(path.join(FIXTURES, 'example-root.der')))], trustAnchorIssuers: [[ORG]], trustAnchorPolicies: [{ [ORG]: ['2.999.1'] }] };
    const fetchCrl = async (u: string) => { if (u === 'https://tsa.example/crl/obt-example-tsa-root.crl') throw new Error('unreachable'); return o.fetchCrl(u); };
    for (const anchors of [false, true]) {
      let fetched = 0;
      const r = await checkReceipt(fs.readFileSync(path.join(FIXTURES, 'receipt-valid.sd-jwt'), 'utf8'), { ...rest, ...(anchors ? inHand : {}), fetchCrl, fetchStatusList: async (u: string) => { fetched += 1; return o.fetchStatusList!(u); } });
      expect([r.verdict, stepOf(r, 'header'), stepOf(r, 'timestamp')?.[1], fetched], String(anchors)).toEqual(['unknown_issuer', [false, 'unknown_issuer'], 'stamp_not_checked', 0]);
    }
  });
  it('a stop whose anchor has expired since: a receipt stamped before the stop still chains to it, read at the stamp\'s time', async () => {
    const x = await worldOf('receipt', undefined, undefined, 1);
    const later = new Date((x.nowS + 2 * DAY) * 1000);
    const r = await checkReceipt(x.compact, x.options({ list: await x.copy({ iat: x.nowS + 2 * DAY - 60 }), now: later }));
    expect([r.verdict, stepOf(r, 'header')]).toEqual(['valid', [true, 'ok']]);
  });
});

describe('🔴 Part 1 OBT-KEY-9-03: a stopped issuer\'s key chain is checked now', () => {
  it('a key whose seal was valid at the stop and has expired since: not valid (8-01), within the 7 days', async () => {
    const x = await worldOf('key', undefined, 1);
    const later = new Date((x.nowS + 2 * DAY) * 1000);
    const r = await checkKey(x.compact, x.options({ list: await x.copy(), now: later }));
    expect([r.verdict, stepOf(r, 'header')]).toEqual(['not_valid', [false, 'bad_chain']]);
    expect(detailOf(r, 'header')).toMatch(new RegExp(`expired before ${later.toISOString()}`));
    // Checked at the time of the stop, the chain held (the key then fails at its own time: it outlives its seal, 8-07).
    const then = await checkKey(x.compact, x.options({ list: await x.copy() }));
    expect(stepOf(then, 'header')).toEqual([true, 'ok']);
  });
  it('a stopped issuer\'s key service named two facts: the key\'s other facts are not relied on (Part 5 OBT-REG-5-07, OBT-KEY-10-01)', async () => {
    const x = await worldOf('key');
    const o = x.options({ list: await x.copy() });
    const r = await checkKey(x.compact, { ...o, standby: { ...o.standby!, stopped: [{ ...o.standby!.stopped[0]!, facts: ['business.country', 'business.name'] }] } });
    expect([r.verdict, stepOf(r, 'listed_facts')]).toEqual(['valid', [true, 'fact_not_listed']]);
    expect([...(r.factsNotListed ?? [])].sort()).toEqual(['business.legal_form', 'business.tax_id', 'business.vat_id', 'facts.activity_registered_at_least_years', 'facts.tax_portal_access_proven', 'facts.vat_number_valid']);
  });
  // Part 5 OBT-REG-5-07: anchors in hand are not read for a stopped issuer. Its key is read through the stop alone:
  // the stop's anchor, its policies and its facts.
  it('anchors in hand that still name the issuer with every fact, its last granted status two: the key\'s other facts are not relied on', async () => {
    const x = await worldOf('key');
    const o = x.options({ list: await x.copy() });
    const r = await checkKey(x.compact, { ...o, ...x.seal.anchors, standby: { ...o.standby!, stopped: [{ ...o.standby!.stopped[0]!, facts: ['business.country', 'business.name'] }] } });
    expect([r.verdict, stepOf(r, 'header'), stepOf(r, 'listed_facts')]).toEqual(['valid', [true, 'ok'], [true, 'fact_not_listed']]);
    expect(r.factsNotListed).toContain('business.tax_id');
  });
  it('anchors in hand that still name the issuer under the authority it left, its last granted status under another: an unknown issuer, nothing fetched', async () => {
    const x = await worldOf('key');
    const other = await makeSeal({ now: x.now, iss: x.fixture.payload.iss });
    let fetched = 0;
    const o = x.options({ list: await x.copy() });
    const r = await checkKey(x.compact, { ...o, ...x.seal.anchors, standby: { ...o.standby!, stopped: [{ ...o.standby!.stopped[0]!, trustAnchor: other.anchors.trustAnchors[0]! }] }, fetchStatusList: async () => { fetched += 1; return x.copy(); } });
    expect([r.verdict, stepOf(r, 'header'), fetched]).toEqual(['unknown_issuer', [false, 'unknown_issuer'], 0]);
    expect(detailOf(r, 'header')).toMatch(/states it stopped at .*its keys are read only through the anchor, the policies and the facts of its last granted status/);
  });
  it('anchors in hand that still name the issuer, its last granted status under other policies than the seal holds: an unknown issuer', async () => {
    const x = await worldOf('key');
    const o = x.options({ list: await x.copy() });
    const r = await checkKey(x.compact, { ...o, ...x.seal.anchors, standby: { ...o.standby!, stopped: [{ ...o.standby!.stopped[0]!, policies: ['2.999.9'] }] } });
    expect([r.verdict, stepOf(r, 'header')]).toEqual(['unknown_issuer', [false, 'unknown_issuer']]);
  });
  it('a key sealed by a certificate that begins after the stop, the key dated before it: issuer_stopped and "do not rely"', async () => {
    const x = await worldOf('key');
    const stopAt = x.nowS - 600;
    const re = await x.seal.reissue({ notBefore: new Date((stopAt + 1) * 1000) });
    const key = `${await re.sign!({ typ: 'dc+sd-jwt', alg: 'ES256', x5c: re.x5c, iat: x.fixture.iat }, x.fixture.payload)}~${x.fixture.disclosures.map((d) => `${d}~`).join('')}`;
    for (const anchors of [false, true]) {
      const r = await checkKey(key, { ...x.options({ list: await x.copy() }), ...(anchors ? x.seal.anchors : {}) });
      expect([r.verdict, stepOf(r, 'status')], String(anchors)).toEqual(['do_not_rely', [false, 'issuer_stopped']]);
      expect(detailOf(r, 'status'), String(anchors)).toMatch(/seal certificate begins .*after its issuer stopped/);
    }
    // At the very second of the stop it is the issuer's.
    const at = await x.seal.reissue({ notBefore: new Date(stopAt * 1000) });
    const keyAt = `${await at.sign!({ typ: 'dc+sd-jwt', alg: 'ES256', x5c: at.x5c, iat: x.fixture.iat }, x.fixture.payload)}~${x.fixture.disclosures.map((d) => `${d}~`).join('')}`;
    expect((await checkKey(keyAt, x.options({ list: await x.copy() }))).verdict).toBe('valid');
  });
  it('a stop whose anchor has expired since: the key\'s chain, checked now (8-01), reaches no anchor, within the 7 days too', async () => {
    const x = await worldOf('key', undefined, undefined, 1);
    const later = new Date((x.nowS + 2 * DAY) * 1000);
    const r = await checkKey(x.compact, x.options({ list: await x.copy({ iat: x.nowS + 2 * DAY - 60 }), now: later }));
    expect([r.verdict, stepOf(r, 'header')]).toEqual(['unknown_issuer', [false, 'unknown_issuer']]);
    // At the time of the stop, the anchor held.
    expect((await checkKey(x.compact, x.options({ list: await x.copy() }))).verdict).toBe('valid');
  });
});

describe('🔴 Part 5 OBT-REG-5-07: an issuer with two stops (stopped under R1, later listed under R2, then stopped again)', () => {
  let x: World; let other: TestSeal;
  beforeAll(async () => { x = await worldOf('key'); other = await makeSeal({ now: x.now, iss: x.fixture.payload.iss }); });
  /** Stops in the order given: `[at, anchor]` each, the anchor `own` (the world's root) or `other`. */
  const twoStops = (stops: Array<[number, 'own' | 'other']>) => {
    const o = x.options({ list: undefined });
    return { ...o, standby: { ...o.standby!, stopped: stops.map(([at, which]) => ({ ...o.standby!.stopped[0]!, at: new Date(at * 1000), from: new Date((at - 3 * DAY) * 1000), trustAnchor: which === 'own' ? x.seal.anchors.trustAnchors[0]! : other.anchors.trustAnchors[0]! })) } };
  };
  it('a key under the authority of the later stop, dated between the stops: valid as of the later stop, with or without anchors in hand', async () => {
    for (const anchors of [false, true]) {
      const r = await checkKey(x.compact, { ...twoStops([[x.nowS - 8 * DAY, 'other'], [x.nowS - 600, 'own']]), ...(anchors ? x.seal.anchors : {}), fetchStatusList: async () => x.copy() });
      expect([r.verdict, r.statusAsOf], String(anchors)).toEqual(['valid', new Date((x.nowS - 600) * 1000).toISOString()]);
    }
  });
  it('a key under the authority of the earlier stop, 8 days ago: issuer_stopped as of that stop, with or without anchors in hand', async () => {
    for (const anchors of [false, true]) {
      const r = await checkKey(x.compact, { ...twoStops([[x.nowS - 600, 'other'], [x.nowS - 8 * DAY, 'own']]), ...(anchors ? x.seal.anchors : {}), fetchStatusList: async () => x.copy() });
      expect([r.verdict, stepOf(r, 'status')], String(anchors)).toEqual(['do_not_rely', [false, 'issuer_stopped']]);
      expect(detailOf(r, 'status'), String(anchors)).toContain(new Date((x.nowS - 8 * DAY) * 1000).toISOString());
    }
  });
  it('two stops under one authority, given earliest first: the chain is held to the later one', async () => {
    const r = await checkKey(x.compact, { ...twoStops([[x.nowS - 8 * DAY, 'own'], [x.nowS - 600, 'own']]), fetchStatusList: async () => x.copy() });
    expect([r.verdict, r.statusAsOf]).toEqual(['valid', new Date((x.nowS - 600) * 1000).toISOString()]);
  });
});

describe('🔒 Part 2 OBT-PMT-9-04: no permit status is read from a standby list', () => {
  it('the permit\'s list reader refuses a standby copy (its header carries x5c), even when the holder key is the standby key', async () => {
    const w = await worldOf('key');
    const { uri, idx } = w.fixture.payload.status.status_list;
    const holderJwk = await crypto.subtle.exportKey('jwk', w.standby.publicKey);
    const r = await readHolderStatusList(crypto.subtle, await w.copy(), { uri, idx, holderJwk, now: w.now, bits: 1 });
    expect(r.ok).toBe(false);
    expect((r as { detail: string }).detail).toMatch(/header is not exactly typ statuslist\+jwt and alg ES256/);
  });
});

describe('🔒 the option `standby`: what standbyAt gives for the check\'s own kind, or a TypeError', () => {
  for (const kind of ['receipt', 'key'] as const) {
    it(`${kind}: a value of another form, of the other kind, or with a stop after now is a TypeError of the check`, async () => {
      const w = await worldOf(kind);
      const o = w.options({ list: await w.copy() });
      const sb = o.standby!;
      const one = sb.stopped[0]!;
      const run = (bad: unknown) => check(kind, w.compact, { ...o, standby: bad as never });
      for (const bad of [7, 'x', [], { kind, certificate: null }, { kind, stopped: [] }, { kind, certificate: 'x', stopped: [] }, { kind, certificate: new Uint8Array([1, 2]), stopped: [] },
        { ...sb, stopped: [{ ...one, at: 'today' }] }, { ...sb, stopped: [{ ...one, trustAnchor: new Uint8Array([1]) }] },
        { ...sb, stopped: [{ ...one, policies: 'x' }] }, { ...sb, stopped: [{ ...one, organizationIdentifier: 7 }] }, { ...sb, stopped: [{ ...one, facts: [7] }] },
        // The kind (Part 5 OBT-REG-5-07): a key's stop names its facts, a receipt's none. A stop read by the other check
        // would rely on facts that no service named, or anchor a receipt to a service of keys.
        { ...sb, kind: undefined }, { ...sb, kind: kind === 'key' ? 'receipt' : 'key' },
        kind === 'key' ? { ...sb, stopped: [{ ...one, facts: undefined }] } : { ...sb, stopped: [{ ...one, facts: ['business.name'] }] },
        // `from`: a Date, not after the stop.
        { ...sb, stopped: [{ ...one, from: undefined }] }, { ...sb, stopped: [{ ...one, from: new Date(one.at.getTime() + 1000) }] },
        // A stop after now, beyond the 300 seconds of two clocks: none that standbyAt gives.
        { ...sb, stopped: [{ ...one, at: new Date(w.now.getTime() + 301_000) }] },
      ]) await expect(run(bad), JSON.stringify(bad)).rejects.toThrow(TypeError);
      if (kind === 'key') await expect(keySealOf(w.compact, { ...o, standby: { ...sb, kind: 'receipt' } as never })).rejects.toThrow(TypeError);
      // A stop within 300 seconds after now is taken (two clocks); left out, or null: none is read.
      await expect(run({ ...sb, stopped: [{ ...one, at: new Date(w.now.getTime() + 300_000) }] })).resolves.toMatchObject({});
      expect((await check(kind, w.compact, { ...o, standby: undefined })).statusAsOf).toBeNull();
    });
  }
});

describe('🔴 the OBT host (host.mjs): it keeps a standby certificate (Part 3 OBT-RCP-9.6-08) and signs fresh copies (9.6-05)', () => {
  // One issuer list of the test: A (the issuer of the receipt and key fixtures) stopped for receipts and for keys at
  // 11:20, after the receipt and the key of 11:00; the list names the standby key of the receipt world. Each kind's
  // authority is its world's root: the receipt world's seal signs the receipt, the key world's seal the key.
  const NS = 'https://openbusinesstrust.eu/ns/lote/v0/';
  const STOP = '2027-01-14T11:20:00Z';
  const stopS = Date.parse(STOP) / 1000;
  const ILV = JSON.parse(text('issuer-list-vectors.json')) as { vectors: Array<{ name: string; list: string }> };
  const payloadOf = (name: string) => JSON.parse(Buffer.from(text(ILV.vectors.find((v) => v.name === name)!.list).trim().split('.')[1]!, 'base64url').toString('utf8'));
  let w: World; let kw: World; let list: IssuerList; let registry: Array<{ folder: string; keys: string[]; issuer: string }>;
  let k: string; let kk: string; let body: string; let keyBody: string;
  const receiptUri = () => w.fixture.payload.status.status_list.uri;
  const keyUri = () => kw.fixture.payload.status.status_list.uri;
  const sealDer = (seal: TestSeal) => Uint8Array.from(Buffer.from(seal.x5c[0]!, 'base64'));
  /** The issuer's own last list at an address, signed by its seal at `iat`. */
  const lastOf = (x: World, uri: string, bits: number, idx: number, iat: number) => x.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: x.seal.x5c }, listBody(uri, bits, iat, idx));
  /**
   * The test's issuer list: A stopped at `stop` for each of `kinds` (granted before, under its world's root), the
   * standby key named; `edit` changes A's services after that (a move to another authority).
   */
  type ListService = { ServiceInformation: Record<string, unknown>; ServiceHistory: Array<Record<string, unknown>> };
  async function stoppedList(standbyCertificate: Uint8Array | null, stop = STOP, kinds: readonly Kind[] = ['receipt', 'key'], edit?: (services: ListService[], entities: Array<{ TrustedEntityServices: ListService[] }>) => void) {
    const payload = payloadOf('a list that names the OBT standby key');
    const info = payload.LoTE.ListAndSchemeInformation;
    info.ListIssueDateTime = stop;
    if (standbyCertificate === null) delete info.SchemeExtensions; else info.SchemeExtensions = [{ OBTStandbyKey: b64(standbyCertificate) }];
    const services = payload.LoTE.TrustedEntitiesList[0].TrustedEntityServices;
    for (const [service, root, kind] of [[services[0], w.seal.anchors.trustAnchors[0]!, 'receipt'], [services[1], kw.seal.anchors.trustAnchors[0]!, 'key']] as const) {
      const si = service.ServiceInformation;
      si.ServiceDigitalIdentity = { X509Certificates: [{ val: b64(root) }] };
      if (!kinds.includes(kind)) continue;
      const { ServiceTypeIdentifier: _type, ...then } = structuredClone(si);
      service.ServiceHistory = [then];
      si.ServiceStatus = `${NS}SvcStatus/stopped`;
      si.StatusStartingTime = stop;
    }
    edit?.(services, payload.LoTE.TrustedEntitiesList);
    const signed = await signIssuerList(payload);
    const read = await readIssuerList(signed.jws, { anchor: signed.anchor, now: w.now });
    if (!read.ok) throw new Error(`the test's issuer list: ${read.code} ${read.detail}`);
    return read.list;
  }
  beforeAll(async () => {
    w = await worldOf('receipt');
    kw = await worldOf('key');
    list = await stoppedList(w.standby.certificate);
    k = await spkiSha256(sealDer(w.seal));
    kk = await spkiSha256(sealDer(kw.seal));
    registry = [{ folder: 'issuer-example', keys: [k, kk], issuer: ORG }, { folder: 'other-example', keys: [k], issuer: 'NTRPT-000000001' }];
    body = JSON.stringify([b64(w.d), ...w.seal.x5c]);
    // The key world's seal signs a standby certificate of the receipt world's standby key: the one that the list names.
    keyBody = JSON.stringify([b64(await kw.seal.standbyCertificate({ publicKey: w.standby.publicKey, notBefore: new Date(w.now.getTime() - 30 * DAY * 1000) })), ...kw.seal.x5c]);
  });
  const upload = (over: Record<string, unknown> = {}) => acceptStandbyCertificateUpload({
    uri: `${OBT_STATUS_BASE}issuer-example/standby/${k}`, body, registry, current: null, standbyCertificate: w.standby.certificate, now: w.now,
    ...w.seal.anchors, revocationLists: [w.seal.crl], ...over,
  } as never);

  it('the issuer list of the test: A stopped for each kind at 11:20, the standby key named', () => {
    for (const kind of ['receipt', 'key'] as const) {
      const sb = standbyAt(list, kind, w.now);
      expect(sb.certificate && Buffer.from(sb.certificate).equals(Buffer.from(w.standby.certificate))).toBe(true);
      expect(sb.stopped.map((e) => [e.organizationIdentifier, e.at.toISOString()])).toEqual([[ORG, new Date(STOP).toISOString()]]);
    }
  });
  it('the address of a standby certificate: <folder>/standby/<k>', () => {
    expect(standbyAddressOf(`${OBT_STATUS_BASE}issuer-example/standby/${k}`)).toEqual({ folder: 'issuer-example', key: k });
    for (const uri of [`${OBT_STATUS_BASE}issuer-example/standby`, `${OBT_STATUS_BASE}issuer-example/standby/${k}/x`, `${OBT_STATUS_BASE}issuer-example/standby/short`, `${OBT_STATUS_BASE}issuer-example/receipts/1`, `https://other.example/status/issuer-example/standby/${k}`]) {
      expect(standbyAddressOf(uri), uri).toBeNull();
    }
  });
  const bodyOf = async (o: Parameters<TestSeal['standbyCertificate']>[0], seal: { x5c: string[] } = w.seal) => JSON.stringify([b64(await w.seal.standbyCertificate(o)), ...seal.x5c]);
  it('upload: stored; the same body again: unchanged; one that ends later: stored, naming the one it replaces', async () => {
    expect(await upload()).toEqual({ ok: true, outcome: 'stored', body, key: k, replaces: null });
    expect(await upload({ current: body })).toEqual({ ok: true, outcome: 'unchanged', body, key: k });
    const renewed = await bodyOf({ publicKey: w.standby.publicKey, notBefore: new Date(w.now.getTime() - DAY * 1000), notAfter: new Date(w.now.getTime() + 800 * DAY * 1000) });
    expect(await upload({ body: renewed, current: body })).toEqual({ ok: true, outcome: 'stored', body: renewed, key: k, replaces: body });
  });
  it('upload: one that ends no later, for the same standby key, never replaces the one kept (409 not_newer): an old body put back, or another one with the same end (9.6-08)', async () => {
    const later = await bodyOf({ publicKey: w.standby.publicKey, notBefore: new Date(w.now.getTime() - DAY * 1000), notAfter: new Date(w.now.getTime() + 800 * DAY * 1000) });
    expect(await upload({ current: later })).toMatchObject({ ok: false, status: 409, code: 'not_newer' });
    const sameEnd = await bodyOf({ publicKey: w.standby.publicKey, notBefore: new Date(w.now.getTime() - 2 * DAY * 1000) });
    expect(await upload({ body: sameEnd, current: body })).toMatchObject({ ok: false, status: 409, code: 'not_newer' });
    // A kept body that cannot be read is replaced.
    expect(await upload({ current: 'no body' })).toMatchObject({ ok: true, outcome: 'stored', replaces: 'no body' });
  });
  it('upload: the issuer list named a new standby key (9.6-07): a certificate for it replaces the one for the old key, whatever their dates', async () => {
    const next = await makeStandbyKey({ now: w.now });
    const forNext = await bodyOf({ publicKey: next.publicKey, notBefore: new Date(w.now.getTime() - DAY * 1000) });
    const oldLater = await bodyOf({ publicKey: w.standby.publicKey, notBefore: new Date(w.now.getTime() - DAY * 1000), notAfter: new Date(w.now.getTime() + 900 * DAY * 1000) });
    expect(await upload({ body: forNext, current: oldLater, standbyCertificate: next.certificate })).toMatchObject({ ok: true, outcome: 'stored', replaces: oldLater });
  });
  it('upload: a JSON array with white space in it (as a JSON tool writes it) is kept in its one form, with no white space', async () => {
    for (const text of [JSON.stringify(JSON.parse(body), null, 1), JSON.stringify(JSON.parse(body)).replace(/","/g, '", "'), `${body}\n`]) {
      expect(await upload({ body: text }), text.slice(0, 20)).toEqual({ ok: true, outcome: 'stored', body, key: k, replaces: null });
      expect(await upload({ body: text, current: body })).toEqual({ ok: true, outcome: 'unchanged', body, key: k });
    }
  });
  it('upload: a standby certificate with no keyUsage is kept ("when it has one", 9.6-01)', async () => {
    const noUsage = await bodyOf({ publicKey: w.standby.publicKey, usage: null, notBefore: new Date(w.now.getTime() - DAY * 1000) });
    expect(await upload({ body: noUsage })).toMatchObject({ ok: true, outcome: 'stored', body: noUsage });
  });
  for (const [why, over, status, code] of [
    ['the issuer list names no standby key', () => ({ standbyCertificate: null }), 409, 'no_standby_key'],
    ['the issuer list names another standby key', async () => ({ standbyCertificate: (await makeStandbyKey({ now: w.now })).certificate }), 422, 'other_standby_key'],
    ['the standby certificate is a certification authority', async () => ({ body: JSON.stringify([b64(await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, ca: true, notBefore: new Date(w.now.getTime() - DAY * 1000) })), ...w.seal.x5c]) }), 422, 'not_a_standby_certificate'],
    ['the standby certificate is signed by another key', async () => ({ body: JSON.stringify([b64(await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, signer: (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])).privateKey })), ...w.seal.x5c]) }), 422, 'not_a_standby_certificate'],
    ['the standby certificate names the seal\'s subject in other bytes, with the same values', async () => ({ body: await bodyOf({ publicKey: w.standby.publicKey, issuerRaw: subjectInOtherBytes(w.seal), notBefore: new Date(w.now.getTime() - DAY * 1000) }) }), 422, 'not_a_standby_certificate'],
    ['the standby certificate ends before the seal does', async () => ({ body: JSON.stringify([b64(await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, notAfter: new Date(w.now.getTime() + 699 * DAY * 1000) })), ...w.seal.x5c]) }), 422, 'certificate_not_valid'],
    ['the standby certificate is not valid yet', async () => ({ body: JSON.stringify([b64(await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, notBefore: new Date(w.now.getTime() + 60_000) })), ...w.seal.x5c]) }), 422, 'certificate_not_valid'],
    ['the seal is not the key of the address', () => ({ uri: `${OBT_STATUS_BASE}issuer-example/standby/${kk}` }), 422, 'wrong_address'],
    ['the key of the address is not registered for the folder', () => ({ uri: `${OBT_STATUS_BASE}issuer-example/standby/${'A'.repeat(43)}` }), 403, 'key_not_registered'],
    ['the folder is of another issuer', () => ({ uri: `${OBT_STATUS_BASE}other-example/standby/${k}` }), 403, 'other_issuer'],
    ['the seal does not reach the issuer list', async () => ({ ...(await makeSeal({ now: w.now, iss: 'https://other.example' })).anchors }), 403, 'not_listed'],
    ['no CRL can be read for the seal', () => ({ revocationLists: [] }), 503, 'revocation_not_checked'],
    ['the body is not JSON', () => ({ body: `[${body}` }), 400, 'malformed'],
    ['the body is larger than the host reads', () => ({ body: 'x'.repeat(MAX_TOKEN_CHARS + 1) }), 413, 'too_large'],
    ['the folder has no key registered', () => ({ uri: `${OBT_STATUS_BASE}nobody-example/standby/${k}` }), 403, 'unknown_folder'],
    ['the registry names no issuer for the folder', () => ({ registry: [{ folder: 'issuer-example', keys: [k] }] }), 500, 'no_folder_issuer'],
    ['the host was given no issuer list', () => ({ trustAnchors: [] }), 500, 'no_issuer_list'],
    ['the host was given a standby key that is no certificate', () => ({ standbyCertificate: new Uint8Array([1, 2, 3]) }), 500, 'no_issuer_list'],
    ['a certificate of the body cannot be read', () => ({ body: JSON.stringify([b64(new Uint8Array([1, 2, 3])), ...w.seal.x5c]) }), 422, 'bad_certificate'],
    ['the standby certificate has a critical extension that the checker does not read', async () => ({ body: await bodyOf({ publicKey: w.standby.publicKey, critical: true, notBefore: new Date(w.now.getTime() - DAY * 1000) }) }), 422, 'not_a_standby_certificate'],
    ['the seal is revoked now', () => ({ revocationLists: [w.seal.crlRevokingSeal] }), 403, 'key_revoked'],
    ['the body with the standby certificate alone', () => ({ body: JSON.stringify([b64(w.d)]) }), 400, 'malformed'],
    ['the body with a base64 text that is not the one of its bytes', () => ({ body: JSON.stringify([`${b64(w.d).slice(0, 64)}\n${b64(w.d).slice(64)}`, ...w.seal.x5c]) }), 400, 'malformed'],
    ['the address of a list', () => ({ uri: receiptUri() }), 400, 'bad_uri'],
  ] as const) {
    it(`upload refused: ${why}`, async () => {
      const answer = await upload(await (over as () => unknown)() as Record<string, unknown>);
      expect(answer).toMatchObject({ ok: false, status, code });
      // The host's words name what 9.6-01 found (standbyCertificateFault): an end entity, or the seal's signature.
      if (code === 'not_a_standby_certificate') expect((answer as { detail: string }).detail).toMatch(/signed by another key|other bytes/.test(why) ? /is not signed by the seal that follows it/ : /is a certification authority, has a keyUsage other than digitalSignature alone, or a critical extension/);
    });
  }
  it('a list is never stored under <folder>/standby/', async () => {
    const token = await lastOf(w, `${OBT_STATUS_BASE}issuer-example/standby/${k}`, 4, 7, w.nowS - 60);
    expect(await acceptStatusListUpload({ uri: `${OBT_STATUS_BASE}issuer-example/standby/${k}`, body: token, registry, current: null, now: w.now, ...w.seal.anchors, revocationLists: [w.seal.crl] }))
      .toMatchObject({ ok: false, status: 400, code: 'bad_uri' });
  });

  const copyOf = (over: Record<string, unknown> = {}) => standbyCopyOf({ uri: receiptUri(), certificates: { [k]: body, [kk]: keyBody }, standbyKey: w.standby.privateKey, list, registry, now: w.now, ...over } as never);
  it('a fresh copy of a receipt list and of a key list, read by the checker: valid as of the last list, with the time of the stop', async () => {
    const last = await lastOf(w, receiptUri(), 4, w.fixture.payload.status.status_list.idx, stopS - 600);
    const copy = await copyOf({ last });
    expect(copy).toMatchObject({ ok: true, iat: w.nowS, exp: w.nowS + 3600 });
    const token = (copy as { token: string }).token;
    // The values are the last list's; the header's x5c is the standby certificate, then the last list's x5c.
    const [h, p] = token.split('.').slice(0, 2).map((x) => JSON.parse(Buffer.from(x, 'base64url').toString('utf8')));
    const lastPayload = JSON.parse(Buffer.from(last.split('.')[1]!, 'base64url').toString('utf8'));
    expect(h).toEqual({ alg: 'ES256', typ: 'statuslist+jwt', x5c: [b64(w.d), ...w.seal.x5c] });
    expect(p).toEqual({ sub: lastPayload.sub, iat: w.nowS, exp: w.nowS + 3600, ttl: lastPayload.ttl, status_list: lastPayload.status_list });
    const r = await checkReceipt(w.compact, { ...w.options({ list: token }), standby: standbyAt(list, 'receipt', w.now) });
    expect([r.verdict, stepOf(r, 'status'), r.statusAsOf]).toEqual(['valid', [true, 'as_of_last_list'], new Date(STOP).toISOString()]);

    const keyLast = await lastOf(kw, keyUri(), 1, kw.fixture.payload.status.status_list.idx, stopS - 600);
    const keyCopy = await copyOf({ uri: keyUri(), last: keyLast });
    expect(keyCopy.ok).toBe(true);
    const kr = await checkKey(kw.compact, { ...kw.options({ list: (keyCopy as { token: string }).token }), standby: standbyAt(list, 'key', kw.now) });
    expect([kr.verdict, stepOf(kr, 'status'), kr.statusAsOf]).toEqual(['valid', [true, 'as_of_last_list'], new Date(STOP).toISOString()]);
  });
  for (const [why, over, code] of [
    ['the issuer of the folder has not stopped', async () => ({ uri: `${OBT_STATUS_BASE}other-example/receipts/1` }), 'not_stopped'],
    ['the issuer list names no standby key', async () => ({ list: await stoppedList(null) }), 'no_standby_key'],
    ['the issuer list is past its NextUpdate', async () => ({ now: new Date('2027-02-10T08:00:01Z') }), 'no_standby_key'],
    ['the last list is dated after the stop', async () => ({ last: await lastOf(w, receiptUri(), 4, 7, stopS + 1) }), 'bad_last_list'],
    ['the last list has no x5c', async () => ({ last: await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt' }, listBody(receiptUri(), 4, stopS - 600, 7)) }), 'bad_last_list'],
    // Part 2 OBT-PMT-9-04: an issuer's permit lists live under permits/ (9-02) and carry x5c, as a receipt list does.
    ['the address is a permit list\'s, under permits/', async () => ({ uri: `${OBT_STATUS_BASE}issuer-example/permits/1`, last: await lastOf(w, `${OBT_STATUS_BASE}issuer-example/permits/1`, 1, 7, stopS - 600) }), 'bad_uri'],
    // Part 3 OBT-RCP-9.5-02: a store that folds case, or drops the dots at the end of a name, keeps a list at Permits/1
    // or permits./1 under permits/, and at Keys/1 under keys/: the host serves no such address, and copies none.
    ['the address is a permit list\'s in another case (Permits/)', async () => ({ uri: `${OBT_STATUS_BASE}issuer-example/Permits/1`, last: await lastOf(w, `${OBT_STATUS_BASE}issuer-example/Permits/1`, 4, 7, stopS - 600) }), 'bad_uri'],
    ['the address is a permit list\'s with a dot at its end (permits./)', async () => ({ uri: `${OBT_STATUS_BASE}issuer-example/permits./1`, last: await lastOf(w, `${OBT_STATUS_BASE}issuer-example/permits./1`, 4, 7, stopS - 600) }), 'bad_uri'],
    ['the address is a key list\'s in another case, for an issuer that stopped for receipts alone (Keys/)', async () => ({ uri: `${OBT_STATUS_BASE}issuer-example/Keys/1`, last: await lastOf(w, `${OBT_STATUS_BASE}issuer-example/Keys/1`, 4, 7, stopS - 600), list: await stoppedList(w.standby.certificate, STOP, ['receipt']) }), 'bad_uri'],
    ['a key list, for an issuer that stopped for receipts alone', async () => ({ uri: keyUri(), last: await lastOf(kw, keyUri(), 1, 7, stopS - 600), list: await stoppedList(w.standby.certificate, STOP, ['receipt']) }), 'not_stopped'],
    ['the last list is of 1 bit at a receipt list\'s address', async () => ({ last: await lastOf(w, receiptUri(), 1, 7, stopS - 600) }), 'bad_last_list'],
    ['the last list does not inflate', async () => ({ last: await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, { ...listBody(receiptUri(), 4, stopS - 600, 7), status_list: { bits: 4, lst: 'AAAA' } }) }), 'bad_last_list'],
    ['the last list lives three hours (9.3-02)', async () => ({ last: await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, { ...listBody(receiptUri(), 4, stopS - 600, 7), exp: stopS - 600 + 3 * 3600 }) }), 'bad_last_list'],
    ['the last list\'s seal reaches no authority under which the issuer was listed', async () => { const other = await makeSeal({ now: w.now, iss: w.fixture.payload.iss }); return { last: await other.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: other.x5c }, listBody(receiptUri(), 4, stopS - 600, 7)) }; }, 'bad_last_list'],
    ['the last list\'s seal holds an Ed25519 key (no throw)', async () => {
      const ed = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']) as CryptoKeyPair;
      const edSeal = await w.seal.reissue({ keys: ed, serial: [0x10, 0x04] });
      const h = b64u(new TextEncoder().encode(JSON.stringify({ alg: 'ES256', typ: 'statuslist+jwt', x5c: edSeal.x5c })));
      const p = b64u(new TextEncoder().encode(JSON.stringify(listBody(receiptUri(), 4, stopS - 600, 7))));
      return { last: `${h}.${p}.${b64u(new Uint8Array(64))}` };
    }, 'bad_last_list'],
    ['the last list is for another address', async () => ({ last: await lastOf(w, `${OBT_STATUS_BASE}issuer-example/receipts/2`, 4, 7, stopS - 600) }), 'bad_last_list'],
    ['the last list is signed by another key than its seal', async () => ({ last: await (await makeStandbyKey({ now: w.now })).sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, listBody(receiptUri(), 4, stopS - 600, 7)) }), 'bad_last_list'],
    ['no standby certificate is kept for the last list\'s seal', async () => ({ certificates: {} }), 'no_standby_certificate'],
    ['the standby certificate kept is for another standby key', async () => ({ certificates: { [k]: JSON.stringify([b64(await w.seal.standbyCertificate({ publicKey: (await makeStandbyKey({ now: w.now })).publicKey, notBefore: new Date(w.now.getTime() - 30 * DAY * 1000) })), ...w.seal.x5c]) } }), 'no_standby_certificate'],
    ['the standby certificate kept is not valid yet at the time of the stop', async () => ({ certificates: { [k]: JSON.stringify([b64(await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, notBefore: new Date((stopS + 60) * 1000) })), ...w.seal.x5c]) } }), 'no_standby_certificate'],
    ['the standby certificate kept ended before the stop', async () => ({ certificates: { [k]: JSON.stringify([b64(await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, notBefore: new Date(w.now.getTime() - 30 * DAY * 1000), notAfter: new Date((stopS - 60) * 1000) })), ...w.seal.x5c]) } }), 'no_standby_certificate'],
    ['the body kept is not JSON', async () => ({ certificates: { [k]: 'no body' } }), 'no_standby_certificate'],
    ['the standby certificate kept is a certification authority', async () => ({ certificates: { [k]: JSON.stringify([b64(await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, ca: true, notBefore: new Date(w.now.getTime() - 30 * DAY * 1000) })), ...w.seal.x5c]) } }), 'no_standby_certificate'],
    ['the host holds another standby key', async () => ({ standbyKey: (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])).privateKey }), 'wrong_standby_key'],
    ['the last list\'s ttl is 0 (9.3-01)', async () => ({ last: await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, { ...listBody(receiptUri(), 4, stopS - 600, 7), ttl: 0 }) }), 'bad_last_list'],
    ['the last list\'s ttl is more than its life (9.3-02)', async () => ({ last: await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, { ...listBody(receiptUri(), 4, stopS - 600, 7), ttl: 3601 }) }), 'bad_last_list'],
    ['the last list\'s status list is empty', async () => ({ last: await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, { ...listBody(receiptUri(), 4, stopS - 600, 7), status_list: { bits: 4, lst: b64u(deflateSync(new Uint8Array(0))) } }) }), 'bad_last_list'],
    ['the address is a standby certificate\'s, under standby/', async () => ({ uri: `${OBT_STATUS_BASE}issuer-example/standby/${k}`, last: await lastOf(w, `${OBT_STATUS_BASE}issuer-example/standby/${k}`, 4, 7, stopS - 600) }), 'bad_uri'],
    ['the registry names no issuer for the folder', async () => ({ uri: `${OBT_STATUS_BASE}nobody-example/receipts/1`, last: await lastOf(w, `${OBT_STATUS_BASE}nobody-example/receipts/1`, 4, 7, stopS - 600) }), 'unknown_folder'],
  ] as const) {
    it(`no copy: ${why}`, async () => {
      const last = await lastOf(w, receiptUri(), 4, 7, stopS - 600);
      const answer = await copyOf({ last, ...(await over()) });
      expect(answer).toMatchObject({ ok: false, code });
      // The host's words name what 9.6-01 found (standbyCertificateFault), in a copy as in an upload.
      if (why.includes('certification authority')) expect((answer as { detail: string }).detail).toMatch(/is a certification authority, has a keyUsage other than digitalSignature alone, or a critical extension/);
    });
  }
  it('a copy for a seal that was valid at the stop and has expired since: signed, its chain read at the time of the stop (9.6-03 (c))', async () => {
    const x = await worldOf('receipt', undefined, 1);
    const xk = await spkiSha256(sealDer(x.seal));
    const xList = await (async () => { const keep = w; w = x; try { return await stoppedList(x.standby.certificate); } finally { w = keep; } })();
    const later = new Date((x.nowS + 2 * DAY) * 1000);
    const xLast = await lastOf(x, x.fixture.payload.status.status_list.uri, 4, x.fixture.payload.status.status_list.idx, stopS - 600);
    const copy = await standbyCopyOf({ uri: x.fixture.payload.status.status_list.uri, last: xLast, certificates: { [xk]: JSON.stringify([b64(x.d), ...x.seal.x5c]) }, standbyKey: x.standby.privateKey, list: xList, registry: [{ folder: 'issuer-example', keys: [xk], issuer: ORG }], now: later } as never);
    expect(copy).toMatchObject({ ok: true });
  });
  // Part 5 OBT-REG-5-07: an issuer whose receipt service under the old authority is `stopped` at 2027-01-13, listed
  // first, and whose service under the new one (the receipt world's root) is granted from that time (a move to another
  // authority: no stop) or a minute after it (a stop, then a new listing: two stops), and stopped at 11:20.
  const MOVE = '2027-01-13T00:00:00Z';
  const movedList = async (gapS: number) => {
    const old = (await makeSeal({ now: w.now, iss: w.fixture.payload.iss })).anchors.trustAnchors[0]!;
    return stoppedList(w.standby.certificate, STOP, ['receipt', 'key'], (services) => {
      const now = structuredClone(services[0]);
      const si = services[0].ServiceInformation;
      si.ServiceDigitalIdentity = { X509Certificates: [{ val: b64(old) }] };
      si.StatusStartingTime = MOVE;
      services[0].ServiceHistory = services[0].ServiceHistory.map((h) => ({ ...h, ServiceDigitalIdentity: si.ServiceDigitalIdentity }));
      now.ServiceHistory = [{ ...now.ServiceHistory[0], StatusStartingTime: new Date(Date.parse(MOVE) + gapS * 1000).toISOString().replace('.000Z', 'Z') }];
      services.splice(1, 0, now);
    });
  };
  for (const [why, gapS, stops] of [['the new service granted at the move: the move is no stop', 0, [STOP]], ['the old service stopped, and the new one listed a minute later: two stops', 60, [MOVE, STOP]]] as const) {
    it(`an issuer under a new authority that then stopped, ${why}: a copy is signed, at the last stop, and the checker reads it`, async () => {
      const moved = await movedList(gapS);
      expect(standbyAt(moved, 'receipt', w.now).stopped.map((e) => e.at.toISOString())).toEqual(stops.map((t) => new Date(t).toISOString()));
      const copy = await copyOf({ list: moved, last: await lastOf(w, receiptUri(), 4, w.fixture.payload.status.status_list.idx, stopS - 600) });
      expect(copy).toMatchObject({ ok: true });
      const r = await checkReceipt(w.compact, { ...w.options({ list: (copy as { token: string }).token }), standby: standbyAt(moved, 'receipt', w.now) });
      expect([r.verdict, stepOf(r, 'status'), r.statusAsOf]).toEqual(['valid', [true, 'as_of_last_list'], new Date(STOP).toISOString()]);
    });
  }
  it('an issuer that moved to another authority and then had its new service withdrawn: no stop, no copy (Part 5 OBT-REG-6-04)', async () => {
    const old = (await makeSeal({ now: w.now, iss: w.fixture.payload.iss })).anchors.trustAnchors[0]!;
    const withdrawn = await stoppedList(w.standby.certificate, STOP, ['receipt', 'key'], (services) => {
      const now = structuredClone(services[0]);
      const si = services[0].ServiceInformation;
      si.ServiceDigitalIdentity = { X509Certificates: [{ val: b64(old) }] };
      si.StatusStartingTime = MOVE;
      services[0].ServiceHistory = services[0].ServiceHistory.map((h) => ({ ...h, ServiceDigitalIdentity: si.ServiceDigitalIdentity }));
      now.ServiceInformation.ServiceStatus = `${NS}SvcStatus/withdrawn`;
      now.ServiceHistory = [{ ...now.ServiceHistory[0], StatusStartingTime: MOVE }];
      services.splice(1, 0, now);
    });
    expect(standbyAt(withdrawn, 'receipt', w.now).stopped).toEqual([]);
    expect(await copyOf({ list: withdrawn, last: await lastOf(w, receiptUri(), 4, 7, stopS - 600) })).toMatchObject({ ok: false, code: 'not_stopped' });
  });
  describe('🔴 the issuer\'s side: makeStandbyCertificate makes the standby certificate (Part 3 OBT-RCP-9.6-01) and the body it uploads (9.6-08)', () => {
    const FOLDER = 'issuer-example';
    const make = (over: Record<string, unknown> = {}) => makeStandbyCertificate({ issuerList: list, x5c: w.seal.x5c, sign: w.seal.privateKey, folder: FOLDER, now: w.now, ...over } as never);
    /** ECDSA r and s (32 bytes each) as DER, as a KMS or an HSM answers a signature. */
    const derOf = (raw: Uint8Array) => {
      const int = (b: Uint8Array) => { let i = 0; while (i < b.length - 1 && b[i] === 0) i += 1; const v = b.subarray(i); return v[0]! & 0x80 ? [0x02, v.length + 1, 0, ...v] : [0x02, v.length, ...v]; };
      const body = [...int(raw.subarray(0, 32)), ...int(raw.subarray(32))];
      return Uint8Array.from([0x30, body.length, ...body]);
    };
    const rawSign = async (key: CryptoKey, bytes: Uint8Array) => new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new Uint8Array(bytes)));
    type Read = { issuerRaw: Uint8Array; subjectRaw: Uint8Array; spki: Uint8Array; notBefore: Date; notAfter: Date; isCa: boolean; keyUsage: Set<number> | null; unknownCritical: string[] };
    /** A certificate as parseCertificate reads it, with the members that this test reads. */
    const readOf = (der: Uint8Array) => parseCertificate(der) as unknown as Read;
    type Made = { ok: true; certificate: Uint8Array; key: string; uri: string; body: string };

    it('made with the seal key: the host keeps it, copies the last list with it, and the checker reads the copy as of the last list', async () => {
      const m = await make() as Made;
      expect(m).toMatchObject({ ok: true, key: k, uri: `${OBT_STATUS_BASE}${FOLDER}/standby/${k}` });
      expect(JSON.parse(m.body)).toEqual([b64(m.certificate), ...w.seal.x5c]);
      const kept = await upload({ body: m.body });
      expect(kept).toMatchObject({ ok: true, outcome: 'stored', body: m.body, key: k });
      const copy = await copyOf({ last: await lastOf(w, receiptUri(), 4, w.fixture.payload.status.status_list.idx, stopS - 600), certificates: { [k]: m.body, [kk]: keyBody } });
      expect(copy).toMatchObject({ ok: true });
      const token = (copy as { token: string }).token;
      expect(JSON.parse(Buffer.from(token.split('.')[0]!, 'base64url').toString('utf8')).x5c).toEqual([b64(m.certificate), ...w.seal.x5c]);
      const r = await checkReceipt(w.compact, { ...w.options({ list: token }), standby: standbyAt(list, 'receipt', w.now) });
      expect([r.verdict, stepOf(r, 'status'), r.statusAsOf]).toEqual(['valid', [true, 'as_of_last_list'], new Date(STOP).toISOString()]);
    });
    it('the body holds the x5c as given, each certificate in the one base64 text of its bytes, after the standby certificate', async () => {
      const x5c = [...w.seal.x5c, b64(w.seal.anchors.trustAnchors[0]!), b64(w.standby.certificate)];
      const m = await make({ x5c }) as Made;
      expect(JSON.parse(m.body)).toEqual([b64(m.certificate), ...x5c]);
      await expect(make({ x5c: [w.seal.x5c[0]!, `${x5c[1]!.slice(0, 64)}\n${x5c[1]!.slice(64)}`] })).rejects.toThrow(/base64/);
    });
    for (const [why, o] of [
      ['times with seconds', { notBefore: new Date('2027-01-04T09:08:07Z'), notAfter: new Date('2028-06-01T12:34:56Z') }],
      ['a start in 1949: GeneralizedTime (RFC 5280 4.1.2.5)', { notBefore: new Date('1949-12-31T23:59:59Z'), notAfter: new Date('2028-06-01T00:00:00Z') }],
      ['an end at the current time, to the millisecond: it has not ended', { notBefore: new Date('2027-01-01T00:00:00Z'), notAfter: null }],
    ] as const) {
      it(`a seal with ${why}: the same start and end`, async () => {
        const notAfter = o.notAfter ?? w.now;
        const renewed = await w.seal.reissue({ notBefore: o.notBefore, notAfter, serial: [0x10, 0x0d] });
        const m = await make({ x5c: renewed.x5c }) as Made;
        expect(m.ok).toBe(true);
        expect([readOf(m.certificate).notBefore, readOf(m.certificate).notAfter]).toEqual([o.notBefore, notAfter]);
      });
    }
    for (const [why, bytes] of [['128 to 255 bytes (one more byte of length, 0x81)', 160], ['more than 255 bytes (0x82)', 300]] as const) {
      it(`a seal whose subject is ${why}: the host keeps its certificate`, async () => {
        const renewed = await w.seal.reissue({ serial: [0x10, 0x0e], subject: [['C', 'PT'], ['O', 'O'.repeat(bytes - 70)], ['organizationIdentifier', ORG], ['CN', 'Test Seal']] });
        const subject = (parseCertificate(renewed.certificate) as unknown as { subjectRaw: Uint8Array }).subjectRaw;
        expect(subject[1]).toBe(bytes > 255 ? 0x82 : 0x81);
        const m = await make({ x5c: renewed.x5c }) as Made;
        expect(Buffer.from(readOf(m.certificate).issuerRaw).equals(Buffer.from(subject))).toBe(true);
        expect(await upload({ body: m.body })).toMatchObject({ ok: true, outcome: 'stored' });
      });
    }
    it('the issuer list at its NextUpdate is still read; a millisecond after it, no_issuer_list', async () => {
      const next = nextUpdateOf(list);
      expect(await make({ now: next })).toMatchObject({ ok: true });
      expect(await make({ now: new Date(next.getTime() + 1) })).toMatchObject({ ok: false, code: 'no_issuer_list' });
      const none = await stoppedList(null);
      expect(await make({ issuerList: none, now: nextUpdateOf(none) })).toMatchObject({ ok: false, code: 'no_standby_key' });
      expect(await make({ issuerList: none, now: new Date(nextUpdateOf(none).getTime() + 1) })).toMatchObject({ ok: false, code: 'no_issuer_list' });
    });
    it('each serial is 16 bytes, positive, its second bit set (no leading zero to strip)', async () => {
      for (let i = 0; i < 16; i += 1) {
        const der = (await make() as Made).certificate;
        const tbs = children(der, tlv(der, 0))[0]!; const [, serial] = children(der, tbs);
        expect([serial!.end - serial!.start, der[serial!.start]! & 0xc0]).toEqual([16, 0x40]);
      }
    });
    it('the shared check reads the issuer byte for byte: the seal\'s subject in other bytes is not_signed', async () => {
      const other = await w.seal.standbyCertificate({ publicKey: w.standby.publicKey, issuerRaw: subjectInOtherBytes(w.seal) });
      expect(await standbyCertificateFault(parseCertificate(other), parseCertificate(Buffer.from(w.seal.x5c[0]!, 'base64')))).toBe('not_signed');
    });
    it('an error that the signer throws comes back as it is', async () => {
      const down = new Error('KMS down');
      await expect(make({ sign: async () => { throw down; } })).rejects.toBe(down);
    });
    it('what it holds: the standby key that the list names, the seal\'s subject as its issuer, the seal\'s life, keyUsage digitalSignature alone and critical, no authority, 16 random bytes of serial', async () => {
      const m = await make() as Made;
      const made = readOf(m.certificate);
      const seal = readOf(Buffer.from(w.seal.x5c[0]!, 'base64'));
      const listed = readOf(standbyAt(list, 'receipt', w.now).certificate!);
      expect(Buffer.from(made.issuerRaw).equals(Buffer.from(seal.subjectRaw))).toBe(true);
      expect(Buffer.from(made.subjectRaw).equals(Buffer.from(listed.subjectRaw))).toBe(true);
      expect(Buffer.from(made.spki).equals(Buffer.from(listed.spki))).toBe(true);
      expect([made.notBefore, made.notAfter]).toEqual([seal.notBefore, seal.notAfter]);
      expect([made.isCa, [...made.keyUsage!], made.unknownCritical]).toEqual([false, [0], []]);
      expect(await standbyCertificateFault(parseCertificate(m.certificate), parseCertificate(Buffer.from(w.seal.x5c[0]!, 'base64')))).toBeNull();
      // The keyUsage is critical: its extension is the one of the certificate, and it says so.
      const hex = Buffer.from(m.certificate).toString('hex');
      expect(hex).toContain('0603551d0f0101ff040403020780');
      const serialOf = (der: Uint8Array) => { const tbs = children(der, tlv(der, 0))[0]!; const [, serial] = children(der, tbs); return der.subarray(serial!.start, serial!.end); };
      const [one, two] = [serialOf(m.certificate), serialOf((await make() as Made).certificate)];
      expect([one.length, one[0]! & 0x80, one[0]! & 0x40]).toEqual([16, 0, 0x40]);
      expect(Buffer.from(one).equals(Buffer.from(two))).toBe(false);
    });
    for (const [why, signer] of [
      ['a function that answers DER, as a KMS or an HSM does', (key: CryptoKey) => async (bytes: Uint8Array) => derOf(await rawSign(key, bytes))],
      ['a function that answers r and s, as WebCrypto does', (key: CryptoKey) => async (bytes: Uint8Array) => rawSign(key, bytes)],
      ['a function that answers an ArrayBuffer', (key: CryptoKey) => async (bytes: Uint8Array) => crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new Uint8Array(bytes))],
      ['a function that answers a Node Buffer, a part of a pooled buffer', (key: CryptoKey) => async (bytes: Uint8Array) => Buffer.from(derOf(await rawSign(key, bytes)))],
      ['a function that answers its part of a larger buffer', (key: CryptoKey) => async (bytes: Uint8Array) => { const sig = derOf(await rawSign(key, bytes)); const big = new Uint8Array(sig.length + 40).fill(0xee); big.set(sig, 17); return big.subarray(17, 17 + sig.length); }],
      ['a function that empties the bytes it was given once it signed them', (key: CryptoKey) => async (bytes: Uint8Array) => { const sig = await rawSign(key, bytes); bytes.fill(0); return sig; }],
    ] as const) {
      it(`signed by ${why}: the same certificate, which the host keeps`, async () => {
        const m = await make({ sign: signer(w.seal.privateKey) }) as Made;
        expect(m.ok).toBe(true);
        expect(await upload({ body: m.body })).toMatchObject({ ok: true, outcome: 'stored' });
      });
    }
    it('a seal that ends in 2050 or later: its end as GeneralizedTime (RFC 5280 4.1.2.5), the same as the seal\'s, and the host keeps it', async () => {
      const renewed = await w.seal.reissue({ notAfter: new Date('2051-03-01T00:00:00Z'), serial: [0x10, 0x0c] });
      const m = await make({ x5c: renewed.x5c }) as Made;
      expect(m.ok).toBe(true);
      expect(readOf(m.certificate).notAfter).toEqual(new Date('2051-03-01T00:00:00Z'));
      expect(Buffer.from(m.certificate).toString('hex')).toContain(Buffer.from('20510301000000Z').toString('hex'));
      expect(await upload({ body: m.body })).toMatchObject({ ok: true, outcome: 'stored' });
    });
    it('a seal renewed with the same key, ending later: its certificate replaces the one kept; another of the same seal is not newer', async () => {
      const first = await make() as Made;
      const renewed = await w.seal.reissue({ notAfter: new Date(w.now.getTime() + 900 * DAY * 1000), serial: [0x10, 0x09] });
      const second = await make({ x5c: renewed.x5c }) as Made;
      expect(second).toMatchObject({ ok: true, key: k });
      expect(readOf(second.certificate).notAfter).toEqual(readOf(renewed.certificate).notAfter);
      expect(await upload({ body: second.body, current: first.body })).toMatchObject({ ok: true, outcome: 'stored', replaces: first.body });
      expect(await upload({ body: (await make() as Made).body, current: first.body })).toMatchObject({ ok: false, status: 409, code: 'not_newer' });
    });
    for (const [why, over, code] of [
      ['the issuer list names no standby key', async () => ({ issuerList: await stoppedList(null) }), 'no_standby_key'],
      ['the issuer list is past its NextUpdate', async () => ({ now: new Date('2027-02-10T08:00:01Z') }), 'no_issuer_list'],
      ['another key signs', async () => ({ sign: (await w.seal.newKey()).privateKey }), 'wrong_signer'],
      ['the signer answers 64 bytes that are no signature', async () => ({ sign: async () => new Uint8Array(64) }), 'wrong_signer'],
      ['the signer answers a DER signature of other bytes', async () => ({ sign: async () => derOf(await rawSign(w.seal.privateKey, new Uint8Array(8))) }), 'wrong_signer'],
    ] as const) {
      it(`not made: ${why} (${code})`, async () => {
        expect(await make(await over())).toMatchObject({ ok: false, code });
      });
    }
    for (const [why, over, message] of [
      ['a list that readIssuerList did not read', async () => ({ issuerList: {} }), /readIssuerList/],
      ['a now that is no Date', async () => ({ now: '2027-01-14T11:00:00Z' }), /now/],
      ['no x5c', async () => ({ x5c: [] }), /x5c/],
      ['an x5c entry that is not the one base64 text of its bytes', async () => ({ x5c: [`${w.seal.x5c[0]!.slice(0, 64)}\n${w.seal.x5c[0]!.slice(64)}`] }), /base64/],
      ['an x5c entry that is no certificate', async () => ({ x5c: [b64(new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x01]))] }), /x5c\[0\]/],
      ['a seal key that is no P-256 key', async () => ({ x5c: (await w.seal.reissue({ keys: await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']) as CryptoKeyPair, serial: [0x10, 0x0a] })).x5c }), /P-256/],
      ['a seal certificate that has ended', async () => ({ x5c: (await w.seal.reissue({ notBefore: new Date(w.now.getTime() - 20 * DAY * 1000), notAfter: new Date(w.now.getTime() - 1000), serial: [0x10, 0x0b] })).x5c }), /ended/],
      ['a sign that is no key', async () => ({ sign: 'the key' }), /sign/],
      ['a sign that is the seal\'s public key', async () => ({ sign: (await w.seal.newKey()).publicKey }), /sign/],
      ['a sign that is a P-384 key', async () => ({ sign: (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-384' }, true, ['sign', 'verify']) as CryptoKeyPair).privateKey }), /sign/],
      ['a signer that answers text', async () => ({ sign: async () => 'a signature' }), /bytes/],
      ['a signer that answers a DataView', async () => ({ sign: async (b: Uint8Array) => new DataView((await rawSign(w.seal.privateKey, b)).buffer) }), /bytes/],
      ['a signer that answers a Uint16Array', async () => ({ sign: async (b: Uint8Array) => new Uint16Array((await rawSign(w.seal.privateKey, b)).buffer) }), /bytes/],
      ['a signer that answers a DER signature with a byte after it', async () => ({ sign: async (b: Uint8Array) => Uint8Array.from([...derOf(await rawSign(w.seal.privateKey, b)), 0]) }), /no ECDSA P-256 signature/],
      ['an x5c entry after the seal that is no certificate', async () => ({ x5c: [w.seal.x5c[0]!, b64(new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x01]))] }), /x5c\[1\]/],
      ['a seal certificate that ends before it begins', async () => ({ x5c: (await w.seal.reissue({ notBefore: new Date(w.now.getTime() + 10 * DAY * 1000), notAfter: new Date(w.now.getTime() + DAY * 1000), serial: [0x10, 0x0f] })).x5c }), /ends before it begins/],
      ['a folder with a slash', async () => ({ folder: 'issuer/example' }), /folder/],
      ['no folder', async () => ({ folder: undefined }), /folder/],
    ] as const) {
      it(`a TypeError: ${why}`, async () => {
        await expect(make(await over())).rejects.toThrow(TypeError);
        await expect(make(await over())).rejects.toThrow(message);
      });
    }
    it('the check of a standby certificate against its seal is in one place: the host, the checker and the maker import standbyCertificateFault and call it, and no file declares its own', () => {
      const dir = path.join(path.dirname(FIXTURES), 'src');
      const src = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');
      const treeOf = (f: string) => ts.createSourceFile(f, src(f), ts.ScriptTarget.ES2022, true);
      const nodes = (n: ts.Node): ts.Node[] => [n, ...n.getChildren().flatMap(nodes)];
      for (const f of ['host.mjs', 'index.mjs', 'standby.mjs']) {
        const all = nodes(treeOf(f));
        const imported = all.some((n) => ts.isImportDeclaration(n) && (n.moduleSpecifier as ts.StringLiteral).text === './standbyCertificate.mjs'
          && n.importClause?.namedBindings !== undefined && ts.isNamedImports(n.importClause.namedBindings)
          && n.importClause.namedBindings.elements.some((e) => e.name.text === 'standbyCertificateFault' && e.propertyName === undefined));
        const called = all.some((n) => ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'standbyCertificateFault');
        expect([f, imported, called]).toEqual([f, true, true]);
      }
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.mjs') && x !== 'standbyCertificate.mjs')) {
        const own = nodes(treeOf(f)).filter((n) => (ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n) || ts.isParameter(n)) && n.name !== undefined && ts.isIdentifier(n.name) && n.name.text === 'standbyCertificateFault');
        expect([f, own.length]).toEqual([f, 0]);
      }
      // digitalSignature alone (a keyUsage of one bit) is 9.6-01's: no other file reads it.
      const own = fs.readdirSync(path.join(path.dirname(FIXTURES), 'src')).filter((f) => f.endsWith('.mjs') && f !== 'standbyCertificate.mjs' && /keyUsage\.size === 1/.test(src(f)));
      expect(own).toEqual([]);
    });
  });

  describe('🔴 9.6-05: the lists that the host keeps at an address (listsToKeep), and the one a copy takes', () => {
    const iso = (t: number) => new Date(t * 1000).toISOString().replace('.000Z', 'Z');
    const idx = () => w.fixture.payload.status.status_list.idx;
    /** The issuer's list signed by the seal at `iat`; `value` at the receipt's entry (1: revoked). */
    const listAt = (iat: number, value = 0, o: { ttl?: number; life?: number } = {}) => {
      const b = listBody(receiptUri(), 4, iat, idx(), value);
      return w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, { ...b, ...(o.ttl === undefined ? {} : { ttl: o.ttl }), ...(o.life === undefined ? {} : { exp: iat + o.life }) });
    };
    const keep = (lists: string[], over: Record<string, unknown> = {}) => listsToKeep({ uri: receiptUri(), lists, issuerList: list, registry, now: w.now, ...over } as never);
    const iatOf = (token: string) => (JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString('utf8')) as { iat: number }).iat;
    const signingInputOf = (token: string) => token.split('.').slice(0, 2).join('.');
    const read = async (token: string) => {
      const r = await checkReceipt(w.compact, { ...w.options({ list: token }), standby: standbyAt(list, 'receipt', w.now) });
      return [r.verdict, stepOf(r, 'status'), r.statusAsOf];
    };

    it('listIssueDateTimeOf: the ListIssueDateTime of the list that readIssuerList read; another value is a TypeError', async () => {
      expect(listIssueDateTimeOf(list).toISOString()).toBe(new Date(STOP).toISOString());
      expect(listIssueDateTimeOf(await stoppedList(w.standby.certificate, iso(stopS - 1800), [])).getTime()).toBe((stopS - 1800) * 1000);
      for (const v of [null, {}, { ...list }]) expect(() => listIssueDateTimeOf(v as never)).toThrow(TypeError);
    });

    it('before a stop is known: the newest list at or before the issuer list\'s ListIssueDateTime, and each list after it', async () => {
      const before = await stoppedList(w.standby.certificate, iso(stopS - 1800), []);
      const lists = [await listAt(stopS - 7200, 1), await listAt(stopS - 3600, 2), await listAt(stopS - 1200, 3), await listAt(stopS - 600, 4), await listAt(stopS - 60, 5)];
      expect(keep(lists, { issuerList: before, now: new Date((stopS - 30) * 1000) })).toEqual(lists.slice(1));
      // In the order given.
      const shuffled = [lists[3]!, lists[0]!, lists[4]!, lists[2]!, lists[1]!];
      expect(keep(shuffled, { issuerList: before, now: new Date((stopS - 30) * 1000) })).toEqual([lists[3], lists[4], lists[2], lists[1]]);
    });

    it('a stop that the issuer list states: the newest list at or before it, and each list after the issuer list\'s ListIssueDateTime less 300 s', async () => {
      // The stop is the ListIssueDateTime of the list that states it (Part 5 Table 3, OBT-REG-6-03): here both are
      // 11:20. The newest at or before 11:15 (the 300 s of 5-02), each after it.
      const lists = [await listAt(stopS - 3600, 1), await listAt(stopS - 600, 2), await listAt(stopS, 3), await listAt(stopS + 200, 4)];
      expect(keep(lists)).toEqual(lists.slice(1));
      // A stop before the ListIssueDateTime of the list in hand (a list issued later that still states it).
      const later = await stoppedList(w.standby.certificate, iso(stopS + 600), ['receipt'], (services) => {
        services[0]!.ServiceInformation.StatusStartingTime = STOP;
      });
      expect(standbyAt(later, 'receipt', w.now).stopped.map((e) => e.at.toISOString())).toEqual([new Date(STOP).toISOString()]);
      const more = [...lists, await listAt(stopS + 400, 5), await listAt(stopS + 900, 6)];
      // The newest at or before the stop (11:20), the newest at or before 11:25 (11:23:20), each after 11:25.
      expect(keep(more, { issuerList: later })).toEqual([lists[2], lists[3], more[4], more[5]]);
    });

    it('a list dated ahead, stored before the stop was known, is kept and never copied; the copy takes the newest list at or before the stop', async () => {
      const before = await stoppedList(w.standby.certificate, iso(stopS - 1800), []);
      const p = await listAt(stopS - 3600, 1); const old = await listAt(stopS - 7200, 2);
      const a = await listAt(stopS - 600, 0);
      // The host stores a list dated up to 300 seconds ahead (9.3-02), as it does here at the test's time.
      const aheadNow = await listAt(w.nowS + 250, 1);
      expect(await acceptStatusListUpload({ uri: receiptUri(), body: aheadNow, registry, current: { token: a, iat: stopS - 600 }, now: w.now, ...w.seal.anchors, revocationLists: [w.seal.crl] }))
        .toMatchObject({ ok: true, outcome: 'stored', iat: w.nowS + 250 });
      // So a list dated 200 seconds after the stop can be stored 100 seconds before it, while the issuer list in hand
      // does not state the stop yet.
      const ahead = await listAt(stopS + 200, 1);
      const stored = [old, p, a, ahead];
      const kept = keep(stored, { issuerList: before, now: new Date((stopS - 100) * 1000) });
      expect(kept).toEqual([p, a, ahead]);
      // The issuer list that states the stop: the newest list at or before it, and the newest (served).
      expect(keep(kept)).toEqual([a, ahead]);
      for (const last of [kept, [ahead, a], stored]) {
        const copy = await copyOf({ last });
        expect(copy).toMatchObject({ ok: true, listIat: stopS - 600 });
        expect(await read((copy as { token: string }).token)).toEqual(['valid', [true, 'as_of_last_list'], new Date(STOP).toISOString()]);
      }
      // Only the list dated after the stop: no copy.
      expect(await copyOf({ last: [ahead] })).toMatchObject({ ok: false, code: 'bad_last_list', detail: expect.stringMatching(/no list kept at the address is dated at or before the stop \(2027-01-14T11:20:00\.000Z\)/) });
    });

    it('a newer list revokes the receipt and an older one does not: the copy is of the newer one, or there is none', async () => {
      const older = await listAt(stopS - 1200, 0);
      const newer = await listAt(stopS - 600, 1);
      expect(keep([older, newer])).toEqual([newer]);
      for (const last of [[older, newer], [newer, older]]) {
        const copy = await copyOf({ last });
        expect(copy).toMatchObject({ ok: true, listIat: stopS - 600 });
        expect(await read((copy as { token: string }).token)).toEqual(['do_not_rely', [false, 'status_invalid'], new Date(STOP).toISOString()]);
      }
      // The newer one fails a check (its signature): no copy, never one of the older list.
      const broken = `${signingInputOf(newer)}.${older.split('.')[2]}`;
      expect(await copyOf({ last: [older, broken] })).toMatchObject({ ok: false, code: 'bad_last_list', detail: expect.stringMatching(/signature does not verify/) });
      expect(await copyOf({ last: [older] })).toMatchObject({ ok: true, listIat: stopS - 1200 });
    });

    it('A, A\' with the same values and B, the stop between A\' and B: A\' is not kept, and the copy of A is the copy of A\', byte for byte', async () => {
      const a = await listAt(stopS - 1800, 0); const a2 = await listAt(stopS - 1200, 0); const b = await listAt(stopS + 100, 1);
      expect(keep([a, a2, b])).toEqual([a, b]);
      const fromKept = await copyOf({ last: [a, b] }) as { ok: true; token: string; listIat: number };
      const fromAll = await copyOf({ last: [a, a2, b] }) as { ok: true; token: string; listIat: number };
      expect([fromKept.listIat, fromAll.listIat]).toEqual([stopS - 1800, stopS - 1200]);
      // A copy holds no time of its list: the same header and payload, and the checker reads both as of the stop.
      expect(signingInputOf(fromKept.token)).toBe(signingInputOf(fromAll.token));
      expect(await read(fromKept.token)).toEqual(['valid', [true, 'as_of_last_list'], new Date(STOP).toISOString()]);
    });

    it('a run of lists with the same values: the first and the newest are kept; lists differ in their status, ttl, life or chain', async () => {
      const before = await stoppedList(w.standby.certificate, iso(stopS - 3600), []);
      const at = { issuerList: before, now: new Date((stopS - 30) * 1000) };
      const run = [await listAt(stopS - 3000), await listAt(stopS - 2400), await listAt(stopS - 1800), await listAt(stopS - 1200)];
      expect(keep(run, at)).toEqual([run[0], run[3]]);
      const ttl = await listAt(stopS - 2700, 0, { ttl: 300 });
      const life = await listAt(stopS - 2100, 0, { life: 1800 });
      const value = await listAt(stopS - 1500, 1);
      const other = await makeSeal({ now: w.now, iss: w.fixture.payload.iss, orgId: ORG });
      const chain = await other.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: other.x5c }, listBody(receiptUri(), 4, stopS - 900, idx()));
      const mixed = [run[0]!, ttl, run[1]!, life, run[2]!, value, run[3]!, chain, await listAt(stopS - 300)];
      expect(keep(mixed, at)).toEqual(mixed);
      // Before the ListIssueDateTime only the newest at or before it is kept, as the first of its run.
      const early = [await listAt(stopS - 9000), await listAt(stopS - 8400), await listAt(stopS - 7800, 1), await listAt(stopS - 7200, 1), await listAt(stopS - 6600, 1)];
      expect(keep([...early, run[0]!], at)).toEqual([early[2], run[0]]);
    });

    it('it keeps every list when it cannot read the rule: the issuer list past its NextUpdate, no issuer for the folder; at a permit\'s address, the newest only', async () => {
      const lists = [await listAt(stopS - 7200, 1), await listAt(stopS - 3600, 2), await listAt(stopS - 1800, 3)];
      expect(keep(lists, { now: new Date(nextUpdateOf(list).getTime() + 1000) })).toEqual(lists);
      expect(keep(lists, { registry: [{ folder: 'issuer-example', keys: [k] }] })).toEqual(lists);
      expect(keep(lists, { registry: [] })).toEqual(lists);
      expect(keep(lists, { registry: {} })).toEqual(lists);
      expect(keep([])).toEqual([]);
      const permits = `${OBT_STATUS_BASE}issuer-example/permits/1`;
      const permitLists = await Promise.all([stopS - 7200, stopS - 60, stopS - 3600].map((t) => w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, listBody(permits, 1, t, 3))));
      expect(listsToKeep({ uri: permits, lists: permitLists, issuerList: list, registry, now: w.now })).toEqual([permitLists[1]]);
    });

    it('standbyCopyOf with no now, a now that holds no time, or a list that readIssuerList did not read: a TypeError before any answer (never an answer on the clock)', async () => {
      const bad = `${OBT_STATUS_BASE}issuer-example/permits/1`;
      for (const now of [undefined, null, new Date(Number.NaN)]) {
        await expect(standbyCopyOf({ uri: bad, last: [], certificates: {}, standbyKey: w.standby.privateKey, list, registry, now: now as unknown as Date })).rejects.toThrow(TypeError);
      }
      await expect(standbyCopyOf({ uri: bad, last: [], certificates: {}, standbyKey: w.standby.privateKey, list: { ...list } as IssuerList, registry, now: w.now })).rejects.toThrow(TypeError);
      expect(await standbyCopyOf({ uri: bad, last: [], certificates: {}, standbyKey: w.standby.privateKey, list, registry, now: w.now })).toMatchObject({ ok: false, code: 'bad_uri' });
    });

    it('a standby address in another case or with a dot at the end of its segment: a TypeError, as for the standby address itself', async () => {
      for (const rest of [`Standby/${k}`, 'STANDBY/x', 'standby./x']) {
        const uri = `${OBT_STATUS_BASE}issuer-example/${rest}`;
        const lists = [await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, listBody(uri, 4, stopS - 600, 3))];
        expect(() => listsToKeep({ uri, lists, issuerList: list, registry, now: w.now }), rest).toThrow(TypeError);
      }
    });

    it('a TypeError for what the host never stored: an address that is not a list\'s, a token that is no list for it, two with one iat, an issuer list or now that is not one', async () => {
      const one = await listAt(stopS - 600);
      const cases: Array<[string, Record<string, unknown>]> = [
        ['a standby address', { uri: `${OBT_STATUS_BASE}issuer-example/standby/${k}` }],
        ['another host', { uri: 'https://other.example/status/issuer-example/receipts/1' }],
        ['no uri', { uri: undefined }],
        ['a standby address, with a list for that address', { uri: `${OBT_STATUS_BASE}issuer-example/standby/${k}`, lists: [await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, listBody(`${OBT_STATUS_BASE}issuer-example/standby/${k}`, 4, stopS - 600, 3))] }],
        ['now left out', { now: undefined }],
        ['now null', { now: null }],
        ['now an invalid Date', { now: new Date(Number.NaN) }],
        ['lists not an array', { lists: one }],
        ['a list that is no text', { lists: [one, 7] }],
        ['a token that is no JWS', { lists: ['a.b'] }],
        ['a token for another address', { lists: [await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, listBody(`${OBT_STATUS_BASE}issuer-example/receipts/2`, 4, stopS - 600, 3))] }],
        ['an iat that is not whole seconds', { lists: [await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, { ...listBody(receiptUri(), 4, stopS - 600, 3), iat: stopS - 600.5 })] }],
        ['two with one iat', { lists: [one, await listAt(stopS - 600, 1)] }],
        ['an issuer list that readIssuerList did not read', { issuerList: { ...list } }],
        ['a now that is no Date', { now: '2027-01-14T12:00:00Z' }],
      ];
      expect(keep([one])).toEqual([one]);
      for (const [why, over] of cases) expect(() => keep([one], over), why).toThrow(TypeError);
    });

    it('the copy: kept lists that it cannot read, or two with one iat, give no copy (bad_last_list)', async () => {
      const a = await listAt(stopS - 600);
      expect(await copyOf({ last: [a] })).toMatchObject({ ok: true, listIat: stopS - 600 });
      for (const [why, last] of [
        ['no list', []], ['a list that is no text', [a, 7]], ['a list that cannot be read', [a, 'a.b.c']],
        ['an iat that is no number', [a, await w.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: w.seal.x5c }, { ...listBody(receiptUri(), 4, stopS - 900, idx()), iat: 'then' })]],
        ['two with one iat', [a, await listAt(stopS - 600, 1)]],
      ] as const) {
        expect(await copyOf({ last }), why).toMatchObject({ ok: false, code: 'bad_last_list' });
      }
      // A registry that is no list names no folder: an answer, never a throw.
      expect(await copyOf({ last: [a], registry: {} })).toMatchObject({ ok: false, code: 'unknown_folder' });
    });

    it('a list dated at the stop itself is the issuer\'s last list (9.6-06): the copy takes it, not the older one', async () => {
      const older = await listAt(stopS - 600, 0);
      const atStop = await listAt(stopS, 1);
      expect(keep([older, atStop])).toEqual([older, atStop]);
      const copy = await copyOf({ last: [atStop, older] });
      expect(copy).toMatchObject({ ok: true, listIat: stopS });
      expect(await read((copy as { token: string }).token)).toEqual(['do_not_rely', [false, 'status_invalid'], new Date(STOP).toISOString()]);
    });

    it('300 seconds before the issuer list\'s ListIssueDateTime (5-02\'s allowance for clocks): the newest at or before it, each list after it', async () => {
      const before = await stoppedList(w.standby.certificate, iso(stopS - 1800), []);
      const from = stopS - 2100;
      const lists = [await listAt(from - 1, 1), await listAt(from, 2), await listAt(from + 1, 3), await listAt(stopS - 1800, 4), await listAt(stopS - 1799, 5)];
      expect(keep(lists, { issuerList: before, now: new Date((stopS - 1700) * 1000) })).toEqual(lists.slice(1));
    });

    it('the issuer list at its NextUpdate is still read (the rule prunes); a millisecond after it, every list is kept', async () => {
      const lists = [await listAt(stopS - 7200, 1), await listAt(stopS - 3600, 2), await listAt(stopS - 600, 3)];
      expect(keep(lists, { now: nextUpdateOf(list) })).toEqual(lists.slice(2));
      expect(keep(lists, { now: new Date(nextUpdateOf(list).getTime() + 1) })).toEqual(lists);
    });

    it('statedStopsOf: each stop of the issuer for the kind that the list states, whatever the time and its other services', async () => {
      expect(statedStopsOf(list, ORG, 'receipt').map((d) => d.toISOString())).toEqual([new Date(STOP).toISOString()]);
      expect(statedStopsOf(list, ORG, 'key').map((d) => d.toISOString())).toEqual([new Date(STOP).toISOString()]);
      expect(statedStopsOf(list, 'NTRPT-000000001', 'receipt')).toEqual([]);
      expect(statedStopsOf(await stoppedList(w.standby.certificate, STOP, ['key']), ORG, 'receipt')).toEqual([]);
      for (const [l, org, kind] of [[{ ...list }, ORG, 'receipt'], [list, '', 'receipt'], [list, 7, 'receipt'], [list, ORG, 'permit'], [list, ORG, undefined]] as const) {
        expect(() => statedStopsOf(l as never, org as never, kind as never)).toThrow(TypeError);
      }
    });

    it('a service stopped, granted again and stopped again: each stop, oldest first, the one in its ServiceHistory too, keeps its last list', async () => {
      const twice = await stoppedList(w.standby.certificate, STOP, ['receipt'], (services) => {
        const [then] = services[0]!.ServiceHistory as Array<Record<string, unknown>>;
        services[0]!.ServiceHistory = [
          { ...then, StatusStartingTime: iso(stopS - 1800) },
          { ...then, ServiceStatus: `${NS}SvcStatus/stopped`, StatusStartingTime: iso(stopS - 3600) },
          then!,
        ];
      });
      expect(statedStopsOf(twice, ORG, 'receipt').map((d) => d.toISOString())).toEqual([new Date((stopS - 3600) * 1000).toISOString(), new Date(STOP).toISOString()]);
      const lists = [await listAt(stopS - 7200, 1), await listAt(stopS - 3700, 2), await listAt(stopS - 2000, 3), await listAt(stopS - 600, 4), await listAt(stopS + 100, 5)];
      // The newest at or before 10:20 (the first stop), at or before 11:15 (11:20 less 300 s), each after it.
      expect(keep(lists, { issuerList: twice })).toEqual([lists[1], lists[3], lists[4]]);
    });

    it('a stop hidden by another service granted now (under another authority) keeps its last list; it comes back when that one ends', async () => {
      const other = await makeSeal({ now: w.now, iss: w.fixture.payload.iss, orgId: ORG });
      const hidden = await stoppedList(w.standby.certificate, iso(stopS + 600), ['receipt'], (services) => {
        services[0]!.ServiceInformation.StatusStartingTime = STOP;
        const y = structuredClone(services[0]!);
        y.ServiceInformation.ServiceStatus = `${NS}SvcStatus/granted`;
        y.ServiceInformation.StatusStartingTime = iso(stopS + 300);
        y.ServiceInformation.ServiceDigitalIdentity = { X509Certificates: [{ val: b64(other.anchors.trustAnchors[0]!) }] };
        delete (y as Partial<ListService>).ServiceHistory;
        services.push(y);
      });
      expect(standbyAt(hidden, 'receipt', w.now).stopped).toEqual([]);
      expect(statedStopsOf(hidden, ORG, 'receipt').map((d) => d.toISOString())).toEqual([new Date(STOP).toISOString()]);
      const lists = [await listAt(stopS - 600, 0), await listAt(stopS + 100, 1), await listAt(stopS + 400, 2), await listAt(stopS + 700, 3)];
      expect(keep(lists, { issuerList: hidden })).toEqual(lists);
      // The same lists with no stop stated: the last list of 11:20 is not kept.
      const none = await stoppedList(w.standby.certificate, iso(stopS + 600), []);
      expect(keep(lists, { issuerList: none })).toEqual(lists.slice(1));
    });

    it('a host whose clock is behind reads an issuer list that states a stop after its now, and keeps the stop\'s last list', async () => {
      const ahead = await stoppedList(w.standby.certificate, iso(stopS + 200), ['receipt'], (services) => { services[0]!.ServiceInformation.StatusStartingTime = STOP; });
      const lists = [await listAt(stopS - 3600, 2), await listAt(stopS - 600, 0), await listAt(stopS + 60, 1)];
      expect(keep(lists, { issuerList: ahead, now: new Date((stopS - 50) * 1000) })).toEqual(lists.slice(1));
    });

    it('a stop of another issuer, later than the folder\'s: no list is kept for it, and the copy takes the folder\'s issuer\'s last list', async () => {
      const twoIssuers = await stoppedList(w.standby.certificate, iso(stopS + 600), ['receipt', 'key'], (services, entities) => {
        for (const service of services) service.ServiceInformation.StatusStartingTime = STOP;
        const b = structuredClone(services[0]!);
        b.ServiceInformation.StatusStartingTime = iso(stopS + 150);
        entities[1]!.TrustedEntityServices = [b];
      });
      expect(standbyAt(twoIssuers, 'receipt', w.now).stopped.map((e) => [e.organizationIdentifier, e.at.toISOString()]))
        .toEqual([[ORG, new Date(STOP).toISOString()], ['NTRPT-000000001', new Date((stopS + 150) * 1000).toISOString()]]);
      const lists = [await listAt(stopS - 600, 0), await listAt(stopS + 100, 1), await listAt(stopS + 200, 2), await listAt(stopS + 400, 3), await listAt(stopS + 700, 4)];
      expect(keep(lists, { issuerList: twoIssuers })).toEqual([lists[0], lists[2], lists[3], lists[4]]);
      expect(await copyOf({ list: twoIssuers, last: lists })).toMatchObject({ ok: true, listIat: stopS - 600 });
    });

    it('the stops of the address\'s kind: keys stopped and receipts granted keep the last key list, not the last receipt list', async () => {
      const keysOnly = await stoppedList(w.standby.certificate, iso(stopS + 600), ['key'], (services) => { services[1]!.ServiceInformation.StatusStartingTime = STOP; });
      const keyIdx = kw.fixture.payload.status.status_list.idx;
      const keyList = (iat: number, value: number) => kw.seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: kw.seal.x5c }, listBody(keyUri(), 1, iat, keyIdx, value));
      const keyLists = [await keyList(stopS - 600, 0), await keyList(stopS + 100, 1), await keyList(stopS + 400, 0), await keyList(stopS + 700, 1)];
      expect(listsToKeep({ uri: keyUri(), lists: keyLists, issuerList: keysOnly, registry, now: w.now })).toEqual(keyLists);
      const receiptLists = [await listAt(stopS - 600, 0), await listAt(stopS + 100, 1), await listAt(stopS + 400, 2), await listAt(stopS + 700, 3)];
      expect(keep(receiptLists, { issuerList: keysOnly })).toEqual(receiptLists.slice(1));
    });
  });
});
