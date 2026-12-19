/**
 * The option `issuerList` (Part 5 OBT-REG-5-05, 5-07, 6-04; Part 3 OBT-RCP-9.3-03, 7-11): the checker takes every set
 * of anchors from the issuer list in hand itself, at one time: a trusted time stamp's time, or now. The receipt is the
 * example fixture's, with its time stamp of 11:00:05 from the example time-stamping authority, whose CRL a checker that
 * fetches reads only at its address. The issuer list is the example list, changed and signed by the test
 * (testSeal.mjs), and read by the real reader. A second authority of the issuer is the test's own (makeSeal), so the
 * test holds the seal key that signs the issuer's lists after a move. Nothing is mocked: WebCrypto, the X.509 reader
 * and inflate run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';
import ts from 'typescript';
import { describe, it, expect, beforeAll } from 'vitest';
import { checkReceipt, checkKey, keySealOf, type CheckOptions, type KeyCheckOptions, type CheckResult } from '../src/index.mjs';
import { readIssuerList, standbyAt, trustAnchorsAt, withdrawnAt, servicesOf, type IssuerList } from '../src/issuerList.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readVectors, optionsOf, readKeyVectors, keyOptionsOf, FIXTURES } from './vectorOptions.mjs';
import { makeSeal, makeTimeStampAuthority, signIssuerList, type TestSeal } from './testSeal.mjs';

const text = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');
const bytes = (name: string) => new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)));
const b64 = (u8: Uint8Array) => Buffer.from(u8).toString('base64');
const b64u = (u8: Uint8Array) => Buffer.from(u8).toString('base64url');
const NS = 'https://openbusinesstrust.eu/ns/lote/v0/';
const A = 'VATPT-000000000';
const B = 'NTRPT-000000001';
const TSA_CRL = 'https://tsa.example/crl/obt-example-tsa-root.crl';
const NOW = new Date('2027-01-14T11:30:00Z');
/** The move: A's receipt service under the example authority stopped, and its service under the second granted. */
const MOVE = '2027-01-14T11:10:00Z';
/** The time of the fixture receipt's time stamp (stamp-valid.tsr). */
const STAMPED = '2027-01-14T11:00:05Z';
const stepOf = (r: CheckResult, id: string) => { const s = r.steps.find((x) => x.id === id); return s === undefined ? undefined : [s.ok, s.code]; };

const receipt = text('receipt-valid.sd-jwt');
const claims = JSON.parse(Buffer.from(receipt.split('~')[0]!.split('.')[1]!, 'base64url').toString('utf8')) as { iss: string; status: { status_list: { uri: string; idx: number } } };
/** The issuer's status list of 4 bits per entry, the receipt's entry `value`, signed by `seal` at `iat`. */
const listOf = (seal: Pick<TestSeal, 'sign' | 'x5c'>, iat: number, value = 0) => {
  const { uri, idx } = claims.status.status_list;
  const raw = new Uint8Array(32);
  raw[(idx * 4) >> 3] |= value << ((idx * 4) & 7);
  return seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: seal.x5c }, { sub: uri, iat, exp: iat + 3600, ttl: 600, status_list: { bits: 4, lst: b64u(deflateSync(raw)) } });
};
/** The example list (A granted for both kinds from 1 December, under the example authority), changed by `edit`. */
type Service = { ServiceInformation: Record<string, unknown>; ServiceHistory?: Array<Record<string, unknown>> };
async function issuerListOf(issued: string, edit: (services: Service[]) => void): Promise<IssuerList> {
  const p = text('issuer-list-001.jws').trim().split('.')[1]!;
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
  payload.LoTE.ListAndSchemeInformation.ListIssueDateTime = issued;
  edit(payload.LoTE.TrustedEntitiesList[0].TrustedEntityServices);
  const signed = await signIssuerList(payload);
  const read = await readIssuerList(signed.jws, { anchor: signed.anchor, now: NOW });
  if (!read.ok) throw new Error(`the test's issuer list: ${read.code} ${read.detail}`);
  return read.list;
}
/** A's receipt service as it was, now in `status` from `at`, with its granted status kept as history. */
const ended = (s: Service, status: string, at: string): Service => {
  const { ServiceTypeIdentifier: _type, ...then } = structuredClone(s.ServiceInformation);
  return { ServiceInformation: { ...s.ServiceInformation, ServiceStatus: `${NS}SvcStatus/${status}`, StatusStartingTime: at }, ServiceHistory: [then] };
};

// The receipt's options of the vectors, with no anchors: its time stamp, the seal's CRL in hand, the time-stamping
// authority's CRL only at its address, the document.
const v = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string }> };
const vectorOptions = optionsOf(v.vectors.find((x) => x.name === 'a valid receipt with its stamp from a listed authority')!, v.defaults, checkReceiptClaims) as CheckOptions & { fetchCrl: (u: string) => Promise<Uint8Array> };
const { trustAnchors: _anchors, trustAnchorIssuers: _issuers, trustAnchorPolicies: _policies, ...noAnchors } = vectorOptions;

describe('🔴 issuerList: an issuer that moved to another authority keeps its receipts (Part 5 OBT-REG-6-03, 5-05)', () => {
  let second: TestSeal;
  let moved: IssuerList;
  let newList: string;
  beforeAll(async () => {
    second = await makeSeal({ now: NOW, iss: claims.iss });
    // A list signed after the move by A's seal under its new authority.
    newList = await listOf(second, Date.parse('2027-01-14T11:20:00Z') / 1000);
    moved = await issuerListOf('2027-01-14T11:15:00Z', (services) => {
      const old = ended(services[0]!, 'stopped', MOVE);
      const now = { ServiceInformation: { ...structuredClone(services[0]!.ServiceInformation), ServiceDigitalIdentity: { X509Certificates: [{ val: b64(second.anchors.trustAnchors[0]!) }] }, StatusStartingTime: MOVE } };
      services.splice(0, 1, old, now);
    });
  });
  /** The options with the moved list, and each address that the check fetched. */
  const movedOptions = (over: Partial<CheckOptions> = {}) => {
    const fetched: string[] = [];
    return {
      fetched,
      options: {
        ...noAnchors, issuerList: moved, revocationLists: [bytes('crl-valid.der'), second.crl],
        fetchCrl: async (u: string) => { fetched.push(u); return vectorOptions.fetchCrl(u); },
        fetchStatusList: async (u: string) => { fetched.push(u); return newList; },
        ...over,
      } as CheckOptions,
    };
  };

  it('the list: at the stamp\'s time the example authority vouches for A, now the second one; no stop (a move)', () => {
    const at = (t: string) => trustAnchorsAt(moved, new Date(t), 'receipt', NOW).trustAnchors.map((c) => Buffer.from(c).equals(Buffer.from(bytes('example-root.der'))) ? 'example' : 'second');
    expect([at('2027-01-14T11:00:05Z'), at('2027-01-14T11:30:00Z')]).toEqual([['example'], ['second']]);
    expect(standbyAt(moved, 'receipt', NOW).stopped).toEqual([]);
  });
  it('sealed under the old authority, stamped before the move, its list signed by the new seal: valid, and the authority\'s CRL fetched (Part 3 OBT-RCP-7-11)', async () => {
    const { options, fetched } = movedOptions();
    const r = await checkReceipt(receipt, options);
    expect([r.verdict, r.complete, stepOf(r, 'header'), stepOf(r, 'timestamp'), stepOf(r, 'status')]).toEqual(['valid', true, [true, 'ok'], [true, 'ok'], [true, 'ok']]);
    // The time-stamping authority's CRL is asked: the list states the receipt's issuer listed now, under another
    // authority.
    expect(fetched).toContain(TSA_CRL);
  });
  it('the same, with no time stamp: an unknown issuer (its seal reaches no authority of now), and nothing fetched', async () => {
    const { options, fetched } = movedOptions({ timeStamp: undefined });
    const r = await checkReceipt(receipt, options);
    expect([r.verdict, stepOf(r, 'header'), fetched]).toEqual(['unknown_issuer', [false, 'unknown_issuer'], []]);
  });
  it('the old options read one set of anchors at every time: those of the stamp\'s time refuse the new list, those of now the receipt', async () => {
    const pins = { trustAnchorIssuers: [[A]], trustAnchorPolicies: [{ [A]: ['2.999.1'] }] };
    const { issuerList: _list, ...without } = movedOptions().options;
    const then = await checkReceipt(receipt, { ...without, trustAnchors: [bytes('example-root.der')], ...pins });
    expect([then.verdict, stepOf(then, 'status')]).toEqual(['not_valid', [false, 'bad_status_list']]);
    const now = await checkReceipt(receipt, { ...without, trustAnchors: [second.anchors.trustAnchors[0]!], ...pins });
    expect([now.verdict, stepOf(now, 'header')]).toEqual(['unknown_issuer', [false, 'unknown_issuer']]);
  });
  it('a receipt sealed under the new authority, with no time stamp: valid, read against the anchors of now', async () => {
    const sealedNow = await sealedByNew();
    const { options } = movedOptions({ timeStamp: undefined, document: undefined });
    const r = await checkReceipt(sealedNow, options);
    expect([r.verdict, stepOf(r, 'header'), stepOf(r, 'status')]).toEqual(['valid', [true, 'ok'], [true, 'ok']]);
  });
  it('then the old service withdrawn (its old seal key lost, 6-03): the new seal\'s receipt stays valid, the old one\'s is not relied on (a withdrawal is the service\'s, 6-04)', async () => {
    const W = '2027-01-14T11:20:00Z';
    const list = await issuerListOf(W, (services) => {
      const stoppedThen = ended(services[0]!, 'stopped', MOVE);
      const { ServiceTypeIdentifier: _type, ...stoppedInfo } = structuredClone(stoppedThen.ServiceInformation);
      const old = { ServiceInformation: { ...stoppedThen.ServiceInformation, ServiceStatus: `${NS}SvcStatus/withdrawn`, StatusStartingTime: W }, ServiceHistory: [stoppedInfo, ...stoppedThen.ServiceHistory!] };
      const now = { ServiceInformation: { ...structuredClone(services[0]!.ServiceInformation), ServiceDigitalIdentity: { X509Certificates: [{ val: b64(second.anchors.trustAnchors[0]!) }] }, StatusStartingTime: MOVE } };
      services.splice(0, 1, old, now);
    });
    const fresh = await checkReceipt(await sealedByNew(), movedOptions({ issuerList: list, timeStamp: undefined, document: undefined }).options);
    expect([fresh.verdict, stepOf(fresh, 'status')]).toEqual(['valid', [true, 'ok']]);
    const { options, fetched } = movedOptions({ issuerList: list, revocationLists: [bytes('crl-valid.der'), bytes('crl-tsa-valid.der')] });
    const old = await checkReceipt(receipt, options);
    expect([old.verdict, old.complete, stepOf(old, 'status')]).toEqual(['do_not_rely', true, [false, 'issuer_withdrawn']]);
    expect(fetched).not.toContain(claims.status.status_list.uri);
  });
  it('two receipt services at once, under two authorities, one withdrawn later: a stamped receipt under the other one stays valid (a withdrawal is the service\'s, 6-04)', async () => {
    const list = await issuerListOf('2027-01-14T11:20:00Z', (services) => {
      const other = { ServiceInformation: { ...structuredClone(services[0]!.ServiceInformation), ServiceDigitalIdentity: { X509Certificates: [{ val: b64(second.anchors.trustAnchors[0]!) }] } } };
      services.splice(0, 1, ended(services[0]!, 'withdrawn', '2027-01-14T11:20:00Z'), other);
    });
    expect(trustAnchorsAt(list, new Date(STAMPED), 'receipt', NOW).trustAnchors.length, 'both granted at the stamp\'s time').toBe(2);
    const sealed = await sealedByNew();
    const tsa = await makeTimeStampAuthority({ now: NOW });
    const timeStamp = await tsa.stamp(sealed.split('~')[0]!, new Date(STAMPED));
    const { options } = movedOptions({ issuerList: list, timeStamp, timeStampAnchors: [tsa.certificate], document: undefined });
    const r = await checkReceipt(sealed, options);
    expect([r.verdict, stepOf(r, 'timestamp'), stepOf(r, 'status')]).toEqual(['valid', [true, 'ok'], [true, 'ok']]);
  });
  it('moved, the old service withdrawn, then stopped under the new authority: the stop stands, and a receipt sealed under the new authority and stamped in its run is valid as of the last list (a withdrawal is the service\'s, 5-07, 6-04)', async () => {
    const W = '2027-01-14T11:20:00Z';
    const STOP = '2027-01-14T11:25:00Z';
    const list = await issuerListOf(STOP, (services) => {
      const stoppedThen = ended(services[0]!, 'stopped', MOVE);
      const { ServiceTypeIdentifier: _type, ...stoppedInfo } = structuredClone(stoppedThen.ServiceInformation);
      const old = { ServiceInformation: { ...stoppedThen.ServiceInformation, ServiceStatus: `${NS}SvcStatus/withdrawn`, StatusStartingTime: W }, ServiceHistory: [stoppedInfo, ...stoppedThen.ServiceHistory!] };
      const granted: Record<string, unknown> = { ...structuredClone(services[0]!.ServiceInformation), ServiceDigitalIdentity: { X509Certificates: [{ val: b64(second.anchors.trustAnchors[0]!) }] }, StatusStartingTime: MOVE };
      const { ServiceTypeIdentifier: _t, ...grantedInfo } = granted;
      const now = { ServiceInformation: { ...granted, ServiceStatus: `${NS}SvcStatus/stopped`, StatusStartingTime: STOP }, ServiceHistory: [grantedInfo] };
      services.splice(0, 1, old, now);
    });
    const stop = standbyAt(list, 'receipt', NOW).stopped;
    expect(stop.map((e) => [e.organizationIdentifier, e.at.toISOString(), Buffer.from(e.trustAnchor).equals(Buffer.from(second.anchors.trustAnchors[0]!)), e.withdrawn])).toEqual([[A, new Date(STOP).toISOString(), true, []]]);
    const sealed = await sealedByNew();
    const tsa = await makeTimeStampAuthority({ now: NOW });
    const timeStamp = await tsa.stamp(sealed.split('~')[0]!, new Date('2027-01-14T11:12:00Z'));
    const r = await checkReceipt(sealed, movedOptions({ issuerList: list, timeStamp, timeStampAnchors: [tsa.certificate], document: undefined }).options);
    expect([r.verdict, stepOf(r, 'status'), r.statusAsOf]).toEqual(['valid', [true, 'as_of_last_list'], new Date(STOP).toISOString()]);
  });
  /** The fixture receipt's claims and disclosures, sealed by A's seal under its new authority. */
  async function sealedByNew() {
    const payload = JSON.parse(Buffer.from(receipt.split('~')[0]!.split('.')[1]!, 'base64url').toString('utf8'));
    const header = JSON.parse(Buffer.from(receipt.split('~')[0]!.split('.')[0]!, 'base64url').toString('utf8')) as { iat?: number };
    const disclosures = receipt.split('~').slice(1, -1);
    return second.sdJwt(payload, disclosures, header.iat ?? payload.iat);
  }
});

describe('🔴 issuerList: a withdrawn issuer is not relied on (Part 5 OBT-REG-6-04), and a stopped one reads as with `standby`', () => {
  it('withdrawnAt: the services granted at a time, each with its authority and each withdrawal that the list states (also one after now); none past NextUpdate', async () => {
    const list = await issuerListOf('2027-01-14T11:20:00Z', (services) => { services.splice(0, 1, ended(services[0]!, 'withdrawn', '2027-01-14T11:20:00Z')); });
    const root = Buffer.from(bytes('example-root.der')).toString('hex');
    const shown = (at: string, now: Date, kind: 'receipt' | 'key' = 'receipt') => withdrawnAt(list, kind, new Date(at), now).map((w) => [w.organizationIdentifier, Buffer.from(w.certificate).toString('hex') === root, w.withdrawn.map((d) => d.toISOString())]);
    expect(shown(STAMPED, NOW)).toEqual([[A, true, ['2027-01-14T11:20:00.000Z']]]);
    expect(shown('2027-01-14T11:30:00Z', NOW)).toEqual([]);
    // A second before the withdrawal, the list in hand (read up to 300 s before its ListIssueDateTime, 5-02) states it:
    // it counts (6-04: a withdrawal that the list states, not only one up to the reader's clock).
    expect(shown(STAMPED, new Date('2027-01-14T11:19:59Z'))).toEqual([[A, true, ['2027-01-14T11:20:00.000Z']]]);
    expect(shown(STAMPED, NOW, 'key')).toEqual([]);
    // B of the example list: granted on 9 January, withdrawn on the 10th.
    expect(shown('2027-01-09T00:00:00Z', NOW).map(([id]) => id)).toEqual([A, B]);
    // Past the list's NextUpdate (10 February, 08:00) the list gives nothing (Part 5 OBT-REG-5-02, 5-06).
    expect(shown(STAMPED, new Date('2027-02-10T08:00:01Z'))).toEqual([]);
    expect(() => withdrawnAt(list, 'receipt', 'now' as unknown as Date, NOW)).toThrow(TypeError);
    // `now` is always given: a call of three arguments (the shape before) is a TypeError, never an empty answer.
    expect(() => (withdrawnAt as unknown as (...a: unknown[]) => unknown)(list, 'receipt', new Date(STAMPED))).toThrow(TypeError);
  });
  // Part 5 OBT-REG-6-04: a receipt sealed by a certificate that began before a withdrawal of the service that vouches
  // for it is not relied on after it, with a time stamp or with none, a new grant or a stop after the withdrawal too.
  const regranted = (stopAt?: string) => issuerListOf(stopAt ?? '2027-01-14T11:20:00Z', (services) => {
    const first = structuredClone(services[0]!.ServiceInformation);
    const { ServiceTypeIdentifier: _type, ...granted } = first;
    const withdrawn = { ...granted, ServiceStatus: `${NS}SvcStatus/withdrawn`, StatusStartingTime: '2027-01-14T11:01:00Z' };
    const again = { ...granted, StatusStartingTime: '2027-01-14T11:02:00Z' };
    const current = stopAt === undefined ? { ...first, StatusStartingTime: '2027-01-14T11:02:00Z' } : { ...first, ServiceStatus: `${NS}SvcStatus/stopped`, StatusStartingTime: stopAt };
    services.splice(0, 1, { ServiceInformation: current, ServiceHistory: [...(stopAt === undefined ? [] : [again]), withdrawn, granted] });
  });
  const stampedAt = async (at: string) => {
    const tsa = await makeTimeStampAuthority({ now: NOW });
    return { timeStamp: await tsa.stamp(receipt.split('~')[0]!, new Date(at)), timeStampAnchors: [tsa.certificate] };
  };
  it('withdrawn at 11:01, granted again at 11:02: a receipt whose seal certificate began before, stamped at 11:10, is not relied on; stamped before the withdrawal, or with no stamp, neither', async () => {
    const list = await regranted();
    expect(withdrawnAt(list, 'receipt', new Date('2027-01-14T11:10:00Z'), NOW).map((w) => [w.organizationIdentifier, w.withdrawn.map((d) => d.toISOString())])).toEqual([[A, ['2027-01-14T11:01:00.000Z']]]);
    for (const [name, over] of [['stamped at 11:10', await stampedAt('2027-01-14T11:10:00Z')], ['the vectors\' stamp of 11:00:05', {}], ['no stamp', { timeStamp: undefined }]] as const) {
      const fetched: string[] = [];
      const r = await checkReceipt(receipt, { ...noAnchors, issuerList: list, ...over, fetchStatusList: async (u: string) => { fetched.push(u); return vectorOptions.fetchStatusList!(u); } } as CheckOptions);
      expect([r.verdict, stepOf(r, 'status'), fetched], name).toEqual(['do_not_rely', [false, 'issuer_withdrawn'], []]);
    }
  });
  it('withdrawn at 11:01, granted again at 11:02, stopped at 11:20: the stop names the withdrawal, and a receipt stamped at 11:10 whose seal certificate began before it is not relied on', async () => {
    const list = await regranted('2027-01-14T11:20:00Z');
    const stop = standbyAt(list, 'receipt', NOW).stopped;
    expect(stop.map((e) => [e.organizationIdentifier, e.from.toISOString(), (e.withdrawn ?? []).map((d) => d.toISOString())])).toEqual([[A, '2027-01-14T11:02:00.000Z', ['2027-01-14T11:01:00.000Z']]]);
    const r = await checkReceipt(receipt, { ...noAnchors, issuerList: list, ...(await stampedAt('2027-01-14T11:10:00Z')) } as CheckOptions);
    expect([r.verdict, stepOf(r, 'status')]).toEqual(['do_not_rely', [false, 'issuer_withdrawn']]);
  });
  it('a stop given in the option `standby` with its withdrawals: read the same as the list in hand', async () => {
    const list = await regranted('2027-01-14T11:20:00Z');
    const stops = standbyAt(list, 'receipt', NOW);
    const options = { ...vectorOptions, trustAnchors: [bytes('example-tsa-root.der')], trustAnchorIssuers: [['NOT-LISTED']], trustAnchorPolicies: [{ 'NOT-LISTED': ['2.999.1'] }], ...(await stampedAt('2027-01-14T11:10:00Z')) } as CheckOptions;
    const given = await checkReceipt(receipt, { ...options, standby: stops });
    expect([given.verdict, stepOf(given, 'status')]).toEqual(['do_not_rely', [false, 'issuer_withdrawn']]);
    // The same stop with no withdrawals given (the shape before): as the stop alone says.
    const without = await checkReceipt(receipt, { ...options, standby: { ...stops, stopped: stops.stopped.map(({ withdrawn: _w, ...e }) => e) } });
    expect(without.verdict).not.toBe('do_not_rely');
  });
  it('a change of seal policies after the stamp (6-03): the time-stamping authority\'s CRL is fetched, as the issuer is listed now (Part 3 OBT-RCP-7-11)', async () => {
    const list = await issuerListOf('2027-01-14T11:15:00Z', (services) => {
      const { ServiceTypeIdentifier: _type, ...then } = structuredClone(services[0]!.ServiceInformation);
      services[0] = { ServiceInformation: { ...services[0]!.ServiceInformation, StatusStartingTime: MOVE, ServiceInformationExtensions: [{ OBTSealPolicies: ['2.999.2'] }] }, ServiceHistory: [then] };
    });
    const fetched: string[] = [];
    const r = await checkReceipt(receipt, {
      ...noAnchors, issuerList: list, revocationLists: [bytes('crl-valid.der')],
      fetchCrl: async (u: string) => { fetched.push(u); return vectorOptions.fetchCrl(u); },
    } as CheckOptions);
    expect([stepOf(r, 'header'), stepOf(r, 'timestamp')]).toEqual([[true, 'ok'], [true, 'ok']]);
    expect(fetched).toContain(TSA_CRL);
    // Its status list is read at the current time (Part 3 OBT-RCP-9.3-03): after the change the issuer signs its lists
    // with a seal of the new policies, and this one, of the old, is refused.
    expect([r.verdict, stepOf(r, 'status')]).toEqual(['not_valid', [false, 'bad_status_list']]);
  });
  it('the receipt\'s own time never picks the anchors (Part 5 OBT-REG-5-05): an expired seal, its service withdrawn then stopped, nothing fetched, with or without its stamp', async () => {
    const read = await readIssuerList(text('issuer-list-331.jws').trim(), { anchor: bytes('issuer-list-operator.der'), now: NOW });
    if (!read.ok) throw new Error(read.detail);
    const expired = text('receipt-seal-expired.sd-jwt').trim();
    for (const stamp of [undefined, bytes('stamp-seal-expired.tsr')]) {
      const fetched: string[] = [];
      const r = await checkReceipt(expired, {
        ...noAnchors, issuerList: read.list, timeStamp: stamp, document: undefined, revocationLists: [bytes('crl-expiring-seal-kept.der')],
        fetchCrl: async (u: string) => { fetched.push(u); return vectorOptions.fetchCrl(u); },
        fetchStatusList: async (u: string) => { fetched.push(u); throw new Error('not to be read'); },
      } as CheckOptions);
      // Its chain reaches no anchor of now: an unknown issuer, with or without the stamp (its authority's CRL is not
      // fetched for an issuer listed neither now nor as stopped, Part 3 OBT-RCP-7-11), as with a seal that has not
      // expired.
      expect([r.verdict, stepOf(r, 'header'), fetched], stamp ? 'with its stamp' : 'no stamp').toEqual(['unknown_issuer', [false, 'unknown_issuer'], []]);
    }
  });
  it('a stopped issuer\'s receipt with the list in hand: valid as of its own list of before the stop, as with `standby` given', async () => {
    const STOP = '2027-01-14T11:20:00Z';
    const list = await issuerListOf(STOP, (services) => { services.splice(0, 1, ended(services[0]!, 'stopped', STOP)); });
    const r = await checkReceipt(receipt, { ...noAnchors, issuerList: list });
    const given = await checkReceipt(receipt, { ...vectorOptions, standby: standbyAt(list, 'receipt', NOW) });
    expect([r.verdict, stepOf(r, 'status'), r.statusAsOf]).toEqual(['valid', [true, 'as_of_last_list'], new Date(STOP).toISOString()]);
    expect([given.verdict, stepOf(given, 'status'), given.statusAsOf]).toEqual([r.verdict, stepOf(r, 'status'), r.statusAsOf]);
  });
  // A seal of the test's own authority (makeSeal): its certificate of before, and one renewed with a new key at a time
  // that the test picks, so a seal certificate can begin after a withdrawal.
  /** A's receipt service under `root`, in each status of `chain` (oldest first) from its time. */
  const runOf = (s: Service, chain: Array<[string, string]>, root: Uint8Array): Service => {
    const base: Record<string, unknown> = { ...structuredClone(s.ServiceInformation), ServiceDigitalIdentity: { X509Certificates: [{ val: b64(root) }] } };
    const infos: Array<Record<string, unknown>> = chain.map(([status, at]) => ({ ...base, ServiceStatus: `${NS}SvcStatus/${status}`, StatusStartingTime: at }));
    return { ServiceInformation: infos[infos.length - 1]!, ServiceHistory: infos.slice(0, -1).reverse().map(({ ServiceTypeIdentifier: _type, ...rest }) => rest) };
  };
  /** The claims of receipt-valid.sd-jwt sealed at `iat` by a seal certificate of `authority`, renewed at `from` with a
   * new key. */
  const renewedReceipt = async (authority: TestSeal, from: string, iat: string, serial: number[]) => {
    const again = await authority.reissue({ keys: await authority.newKey(), notBefore: new Date(from), serial });
    const renewed = { x5c: again.x5c, sign: again.sign! };
    const header = JSON.parse(Buffer.from(receipt.split('~')[0]!.split('.')[0]!, 'base64url').toString('utf8'));
    const t = Date.parse(iat) / 1000;
    const jwt = await renewed.sign({ ...header, x5c: renewed.x5c, iat: t }, { ...claims, iat: t, nbf: t });
    return { renewed, jwt, sealed: `${jwt}~${receipt.split('~').slice(1, -1).map((d) => `${d}~`).join('')}` };
  };
  const ownOptions = (authority: TestSeal, list: IssuerList, fetched: string[], statusList: () => Promise<string>) => ({
    ...noAnchors, issuerList: list, document: undefined, timeStamp: undefined, revocationLists: [authority.crl],
    fetchStatusList: async (u: string) => { fetched.push(u); return statusList(); },
  }) as CheckOptions;
  it('each withdrawal of the service counts: a seal certificate that began between two withdrawals is not relied on after the second, and nothing is fetched', async () => {
    const authority = await makeSeal({ now: NOW, iss: claims.iss });
    const { renewed, jwt, sealed } = await renewedReceipt(authority, '2027-01-14T11:05:00Z', '2027-01-14T11:06:00Z', [0x10, 0x09]);
    const list = await issuerListOf('2027-01-14T11:20:00Z', (services) => {
      services.splice(0, 1, runOf(services[0]!, [['granted', '2026-12-01T10:00:00Z'], ['withdrawn', '2027-01-14T11:01:00Z'], ['granted', '2027-01-14T11:02:00Z'], ['withdrawn', '2027-01-14T11:15:00Z'], ['granted', '2027-01-14T11:20:00Z']], authority.anchors.trustAnchors[0]!));
    });
    const tsa = await makeTimeStampAuthority({ now: NOW });
    const fetched: string[] = [];
    const stamped = { timeStamp: await tsa.stamp(jwt, new Date('2027-01-14T11:07:00Z')), timeStampAnchors: [tsa.certificate] };
    const r = await checkReceipt(sealed, { ...ownOptions(authority, list, fetched, () => listOf(renewed, Date.parse('2027-01-14T11:21:00Z') / 1000)), ...stamped } as CheckOptions);
    expect([r.verdict, stepOf(r, 'status'), fetched]).toEqual(['do_not_rely', [false, 'issuer_withdrawn'], []]);
  });
  it('a stopped issuer\'s own status list, signed by the seal certificate of before a withdrawal: no status from it (Part 3 OBT-RCP-9.3-04); signed by the renewed one: valid as of the last list', async () => {
    const authority = await makeSeal({ now: NOW, iss: claims.iss });
    const { renewed, jwt, sealed } = await renewedReceipt(authority, '2027-01-14T11:05:00Z', '2027-01-14T11:06:00Z', [0x10, 0x0a]);
    const STOP = '2027-01-14T11:20:00Z';
    const list = await issuerListOf(STOP, (services) => {
      services.splice(0, 1, runOf(services[0]!, [['granted', '2026-12-01T10:00:00Z'], ['withdrawn', '2027-01-14T11:01:00Z'], ['granted', '2027-01-14T11:02:00Z'], ['stopped', STOP]], authority.anchors.trustAnchors[0]!));
    });
    expect(standbyAt(list, 'receipt', NOW).stopped.map((e) => (e.withdrawn ?? []).map((d) => d.toISOString()))).toEqual([['2027-01-14T11:01:00.000Z']]);
    const tsa = await makeTimeStampAuthority({ now: NOW });
    const stamped = { timeStamp: await tsa.stamp(jwt, new Date('2027-01-14T11:07:00Z')), timeStampAnchors: [tsa.certificate] };
    const at = Date.parse('2027-01-14T11:19:00Z') / 1000;
    const old = await checkReceipt(sealed, { ...ownOptions(authority, list, [], () => listOf(authority, at)), ...stamped } as CheckOptions);
    expect([old.verdict, stepOf(old, 'status')]).toEqual(['do_not_rely', [null, 'list_seal_revoked']]);
    const own = await checkReceipt(sealed, { ...ownOptions(authority, list, [], () => listOf(renewed, at)), ...stamped } as CheckOptions);
    expect([own.verdict, stepOf(own, 'status'), own.statusAsOf]).toEqual(['valid', [true, 'as_of_last_list'], new Date(STOP).toISOString()]);
  });
  it('a seal certificate that begins at the second of the withdrawal did not begin before it, and is relied on; one that begins a second earlier is not (Part 5 OBT-REG-6-04)', async () => {
    const authority = await makeSeal({ now: NOW, iss: claims.iss });
    const list = await issuerListOf('2027-01-14T11:02:00Z', (services) => {
      services.splice(0, 1, runOf(services[0]!, [['granted', '2026-12-01T10:00:00Z'], ['withdrawn', '2027-01-14T11:01:00Z'], ['granted', '2027-01-14T11:02:00Z']], authority.anchors.trustAnchors[0]!));
    });
    const answers: Array<[string, unknown]> = [];
    for (const [from, serial] of [['2027-01-14T11:01:00Z', [0x10, 0x0b]], ['2027-01-14T11:00:59Z', [0x10, 0x0c]]] as const) {
      const { renewed, sealed } = await renewedReceipt(authority, from, '2027-01-14T11:06:00Z', [...serial]);
      const r = await checkReceipt(sealed, ownOptions(authority, list, [], () => listOf(renewed, Date.parse('2027-01-14T11:06:00Z') / 1000)));
      answers.push([r.verdict, stepOf(r, 'status')]);
    }
    expect(answers).toEqual([['valid', [true, 'ok']], ['do_not_rely', [false, 'issuer_withdrawn']]]);
  });
});

describe('🔴 issuerList takes the place of the anchors and the stops: given beside them, a TypeError', () => {
  let list: IssuerList;
  beforeAll(async () => { list = await issuerListOf('2027-01-12T08:00:00Z', () => {}); });
  const kv = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string }> };
  const keyKey = text('key-valid.sd-jwt');
  it.each(['trustAnchors', 'trustAnchorIssuers', 'trustAnchorPolicies', 'standby'])('a receipt: issuerList beside %s', async (name) => {
    const beside = name === 'standby' ? { standby: standbyAt(list, 'receipt', NOW) } : { [name]: (vectorOptions as unknown as Record<string, unknown>)[name] };
    await expect(checkReceipt(receipt, { ...noAnchors, issuerList: list, ...beside } as CheckOptions)).rejects.toThrow(new TypeError(`issuerList gives the trust anchors and the stops itself: leave out ${name}`));
  });
  it.each(['trustAnchors', 'trustAnchorIssuers', 'trustAnchorPolicies', 'trustAnchorFacts', 'standby'])('a key, and its seal alone: issuerList beside %s', async (name) => {
    const o = keyOptionsOf(kv.vectors[0]!, kv.defaults, checkKeyClaims) as KeyCheckOptions;
    const { trustAnchors, trustAnchorIssuers, trustAnchorPolicies, ...rest } = o;
    const values: Record<string, unknown> = { trustAnchors, trustAnchorIssuers, trustAnchorPolicies, trustAnchorFacts: [{ [A]: [] }], standby: standbyAt(list, 'key', NOW) };
    const options = { ...rest, issuerList: list, [name]: values[name] } as KeyCheckOptions;
    const words = new TypeError(`issuerList gives the trust anchors and the stops itself: leave out ${name}`);
    await expect(checkKey(keyKey, options)).rejects.toThrow(words);
    await expect(keySealOf(keyKey, options)).rejects.toThrow(words);
  });
  it('a value that readIssuerList did not answer: its answer whole, a copy of the list, a text', async () => {
    const read = { ok: true, list };
    for (const wrong of [read, structuredClone(list), 'issuers.jws']) {
      await expect(checkReceipt(receipt, { ...noAnchors, issuerList: wrong } as unknown as CheckOptions)).rejects.toThrow(/^issuerList is the `list` that readIssuerList answered/);
    }
  });
  it('issuerList left out or null: the options given are read, as before', async () => {
    for (const issuerList of [undefined, null]) {
      const r = await checkReceipt(receipt, { ...vectorOptions, issuerList } as unknown as CheckOptions);
      expect(r.verdict).toBe('valid');
    }
  });
  it('a key and its seal with the list in hand: the anchors and the facts of now', async () => {
    const o = keyOptionsOf(kv.vectors[0]!, kv.defaults, checkKeyClaims) as KeyCheckOptions;
    const { trustAnchors: _t, trustAnchorIssuers: _i, trustAnchorPolicies: _p, ...rest } = o;
    const r = await checkKey(keyKey, { ...rest, issuerList: list });
    expect([r.verdict, r.factsNotListed]).toEqual(['valid', []]);
    expect(await keySealOf(keyKey, { now: NOW, issuerList: list })).toMatchObject({ sealed: true });
  });
});

// Part 5 OBT-REG-6-04: the withdrawal rule reads the seal certificate, not the time stamp: a time stamp neither saves a
// receipt from it nor brings it on. For each receipt vector with a time stamp that the check could read (its step
// `timestamp` not failed): when the rule refuses the receipt on one side (`issuer_withdrawn`), it refuses it on the
// other too, unless the chain there reaches no service at all (`unknown_issuer`: with no stamp while the service is
// withdrawn, or a stamp from before its grant). A status list whose seal certificate began before the withdrawal would
// refuse the receipt anyway, so the rule's own answer is what is compared, not the verdict alone. This test holds the
// two sides to one another only: a fault that reaches no service on both sides (one that reads a service once withdrawn
// as never granted again) passes it, and the vector tests, which hold each side's own answer, refuse that fault.
// Outside the rule a stamp may rightly give a worse answer than none (5-05: a stamp from before the issuer's first
// grant; 10-04: a stamp that proves the seal was used too late). A Business Key has no time stamp (Part 1): its anchors
// are those of now.
describe('🔴 the withdrawal rule reads the seal certificate, not the time stamp: a stamp neither saves a receipt from it nor brings it on (Part 5 OBT-REG-6-04)', () => {
  type Vector = { name: string; receipt: string; time_stamp?: string; expect: { steps?: Record<string, string> } };
  const all = (readVectors() as { defaults: Record<string, unknown>; vectors: Vector[] });
  const stamped = all.vectors.filter((x) => x.time_stamp !== undefined);
  it('the vectors hold receipts with a time stamp to test, the rule among them', () => {
    expect(stamped.length).toBeGreaterThan(100);
    expect(stamped.filter((x) => x.expect.steps?.status === 'issuer_withdrawn').length).toBeGreaterThan(1);
  });
  it.each(stamped.map((x) => [x.name, x] as const))('%s', async (_name, x) => {
    const read = (drop: boolean) => {
      const o = optionsOf(x, all.defaults, checkReceiptClaims) as CheckOptions;
      return checkReceipt(text(x.receipt).trim(), drop ? { ...o, timeStamp: undefined } : o);
    };
    const withStamp = await read(false);
    if (withStamp.steps.find((st) => st.id === 'timestamp')?.ok === false) return;
    const without = await read(true);
    const rule = (r: CheckResult) => r.steps.find((st) => st.id === 'status')?.code === 'issuer_withdrawn';
    const reachesNone = (r: CheckResult) => r.steps.find((st) => st.id === 'header')?.code === 'unknown_issuer';
    if (rule(withStamp)) expect(rule(without) || reachesNone(without), `refused by the rule with its stamp, so by the rule with none: ${without.verdict} ${JSON.stringify(stepOf(without, 'status'))}`).toBe(true);
    if (rule(without)) expect(rule(withStamp) || reachesNone(withStamp), `refused by the rule with no stamp, so by the rule with it: ${withStamp.verdict} ${JSON.stringify(stepOf(withStamp, 'status'))}`).toBe(true);
    if (rule(withStamp) || rule(without)) expect([withStamp.verdict, without.verdict]).not.toContain('valid');
  });
  it('outside the rule a stamp may rightly give a worse answer: a stamp from before the issuer\'s first grant (5-05)', async () => {
    const pair = all.vectors.filter((x) => (x as { issuer_list?: { list: string } }).issuer_list?.list === 'issuer-list-339.jws');
    const answers = await Promise.all(pair.map((x) => checkReceipt(text(x.receipt).trim(), optionsOf(x, all.defaults, checkReceiptClaims) as CheckOptions)));
    expect(pair.map((x, i) => [x.time_stamp !== undefined, answers[i]!.verdict])).toEqual([[true, 'unknown_issuer'], [false, 'valid']]);
  });
  it('a key is checked against the anchors of now: checkKey and keySealOf ask for the withdrawals of no stamp', () => {
    const tree = ts.createSourceFile('index.mjs', fs.readFileSync(path.join(path.dirname(FIXTURES), 'src', 'index.mjs'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const asked: string[] = [];
    const visit = (n: ts.Node, fn: string | undefined): void => {
      const name = ts.isFunctionDeclaration(n) ? n.name?.text : fn;
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'withdrawnIssuerOf' && (name === 'checkKey' || name === 'keySealOf')) asked.push(`${name}: ${n.arguments[1]!.getText()}`);
      n.forEachChild((c) => visit(c, name));
    };
    visit(tree, undefined);
    expect(asked.sort()).toEqual(['checkKey: null', 'keySealOf: null']);
  });
});

// Part 5 OBT-REG-5-05: the time that picks the anchors is a trusted time stamp's time, or now, never a time that the
// signed object states. One function gives it (anchorTimeOf); this guard reads the checker's code tree and fails on any
// other way to a time: a second place that trusts a stamp, a reader of the list called outside anchorSourceOf, a set
// of anchors asked for any time but anchorTimeOf's or now, or an `iat` read on the way.
describe('🔴 the time that picks the anchors comes from one function, anchorTimeOf (Part 5 OBT-REG-5-05)', () => {
  const SRC = path.join(path.dirname(FIXTURES), 'src');
  const treeOf = (name: string) => ts.createSourceFile(name, fs.readFileSync(path.join(SRC, name), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const walk = (node: ts.Node, visit: (n: ts.Node) => void) => { visit(node); node.forEachChild((c) => walk(c, visit)); };
  const callsOf = (root: ts.Node, name: string) => {
    const out: ts.CallExpression[] = [];
    walk(root, (n) => {
      if (!ts.isCallExpression(n)) return;
      const e = n.expression;
      if ((ts.isIdentifier(e) && e.text === name) || (ts.isPropertyAccessExpression(e) && e.name.text === name)) out.push(n);
    });
    return out;
  };
  const functionNamed = (root: ts.Node, name: string) => {
    let found: ts.FunctionDeclaration | undefined;
    walk(root, (n) => { if (ts.isFunctionDeclaration(n) && n.name?.text === name) found = n; });
    if (found === undefined) throw new Error(`no function ${name}`);
    return found;
  };
  const inside = (n: ts.Node, outer: ts.Node) => n.pos >= outer.pos && n.end <= outer.end;
  const args = (c: ts.CallExpression) => c.arguments.map((a) => a.getText());
  let index: ts.SourceFile;
  let source: ts.FunctionDeclaration;
  let timeOf: ts.FunctionDeclaration;
  beforeAll(() => {
    index = treeOf('index.mjs');
    source = functionNamed(index, 'anchorSourceOf');
    timeOf = functionNamed(index, 'anchorTimeOf');
  });

  it('a time stamp is trusted at one place: the stamp that readTimeStamp answered ok, at once, with its time kept then', () => {
    // One map, made once at the top of the module.
    const made = index.statements.filter(ts.isVariableStatement).flatMap((v) => v.declarationList.declarations).filter((d) => d.name.getText() === 'TRUSTED_STAMPS');
    expect(made.map((d) => d.initializer?.getText())).toEqual(['new WeakMap()']);
    const sets = callsOf(index, 'set').filter((c) => c.expression.getText() === 'TRUSTED_STAMPS.set');
    expect(sets.map(args)).toEqual([['stamp', 'stamp.genTime.getTime()']]);
    const guard = sets[0]!.parent.parent;
    expect(ts.isIfStatement(guard) && guard.expression.getText()).toBe('stamp?.ok === true');
    const block = guard.parent as ts.Block;
    const before = block.statements[block.statements.indexOf(guard as ts.Statement) - 1]!;
    expect(callsOf(before, 'readTimeStamp').length, 'the statement before it reads the stamp').toBe(1);
    // ... and gives the stamp exactly what readTimeStamp answered: `stamp = await readTimeStamp(...)`, nothing around it.
    const read = ts.isIfStatement(before) && ts.isExpressionStatement(before.thenStatement) ? before.thenStatement.expression : undefined;
    const right = read !== undefined && ts.isBinaryExpression(read) && read.operatorToken.kind === ts.SyntaxKind.EqualsToken && read.left.getText() === 'stamp' ? read.right : undefined;
    expect(right !== undefined && ts.isAwaitExpression(right) && ts.isCallExpression(right.expression) && right.expression.expression.getText() === 'readTimeStamp', `the stamp is readTimeStamp's answer: ${before.getText().slice(0, 120)}`).toBe(true);
    // Every other name of the map is a call of its own `set` or `get`: no second name for it, nothing passed on.
    const uses: string[] = [];
    walk(index, (n) => {
      if (!ts.isIdentifier(n) || n.text !== 'TRUSTED_STAMPS' || (ts.isVariableDeclaration(n.parent) && n.parent.name === n)) return;
      const call = n.parent.parent;
      uses.push(ts.isPropertyAccessExpression(n.parent) && ts.isCallExpression(call) && call.expression === n.parent ? n.parent.getText() : `not a call: ${n.parent.getText()}`);
    });
    expect(uses.sort()).toEqual(['TRUSTED_STAMPS.get', 'TRUSTED_STAMPS.set']);
    // It is read only by anchorTimeOf, for the stamp, and only while the stamp is still `ok`.
    const gets = callsOf(timeOf, 'get').filter((c) => c.expression.getText() === 'TRUSTED_STAMPS.get');
    expect(gets.map(args)).toEqual([['stamp']]);
    const checks: string[] = [];
    walk(timeOf, (n) => { if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken) checks.push(n.getText()); });
    expect(checks).toContain('stamp.ok === true');
  });
  it('anchorTimeOf reads no `iat`, and is asked only of the stamp and now', () => {
    for (const f of [timeOf, source]) {
      const iat: string[] = [];
      walk(f, (n) => { if ((ts.isIdentifier(n) || ts.isStringLiteral(n)) && n.text === 'iat') iat.push(n.parent.getText()); });
      expect(iat, f.name!.text).toEqual([]);
    }
    expect([...new Set(callsOf(index, 'anchorTimeOf').map((c) => args(c).join(', ')))]).toEqual(['stamp, now']);
  });
  it('the reader of the list is imported under its own names, with no second name', () => {
    for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith('.mjs') && f !== 'issuerList.mjs')) {
      const tree = file === 'index.mjs' ? index : treeOf(file);
      for (const d of tree.statements.filter(ts.isImportDeclaration)) {
        if ((d.moduleSpecifier as ts.StringLiteral).text !== './issuerList.mjs') continue;
        const bindings = d.importClause?.namedBindings;
        expect(d.importClause?.name, `${file}: no default import`).toBeUndefined();
        expect(bindings !== undefined && ts.isNamedImports(bindings), `${file}: named imports only`).toBe(true);
        for (const e of (bindings as ts.NamedImports).elements) expect(e.propertyName, `${file}: ${e.getText()}`).toBeUndefined();
      }
    }
  });
  it('anchorSourceOf answers its five members, and no member that takes a time', () => {
    const answers: string[][] = [];
    walk(source, (n) => {
      if (!ts.isReturnStatement(n) || n.expression === undefined || !ts.isObjectLiteralExpression(n.expression)) return;
      answers.push(n.expression.properties.map((p) => p.name?.getText() ?? p.getText()).sort());
    });
    expect(answers.length).toBe(2);
    // servicesNowOf is read at now only (the OBT host's reading of an upload's signer).
    for (const a of answers) expect(a).toEqual(['anchorsOf', 'listedNow', 'servicesNowOf', 'standby', 'withdrawalsOf']);
  });
  it('the reader of the list is called for anchors only inside anchorSourceOf, and there at anchorTimeOf\'s time or now', () => {
    for (const name of ['trustAnchorsAt', 'withdrawnAt', 'standbyAt', 'servicesOf']) {
      for (const file of fs.readdirSync(SRC).filter((f) => f.endsWith('.mjs') && f !== 'issuerList.mjs')) {
        const tree = file === 'index.mjs' ? index : treeOf(file);
        const calls = callsOf(tree, name);
        // host.mjs reads the stops of now, to sign for a stopped issuer (Part 3 OBT-RCP-9.6-05), and the standby key of
        // now, which also refuses a value that readIssuerList did not answer (signerAnchorsOf, Part 3 OBT-RCP-9.6-08).
        // The lists it keeps (listsToKeep) follow every stop that the list states, at any time (statedStopsOf).
        if (file === 'host.mjs' && name === 'standbyAt') { expect(calls.map(args)).toEqual([['issuerList', "'receipt'", 'now'], ['list', 'kind', 'now']]); continue; }
        // standby.mjs reads the standby key of now, to make the issuer's standby certificate (Part 3 OBT-RCP-9.6-01).
        if (file === 'standby.mjs' && name === 'standbyAt') { expect(calls.map(args)).toEqual([['issuerList', "'receipt'", 'now']]); continue; }
        expect(calls.filter((c) => !(file === 'index.mjs' && inside(c, source))).map((c) => c.getText()), `${name} in ${file}`).toEqual([]);
      }
    }
    // setAt(t) is the one door to trustAnchorsAt and withdrawnAt: its time is anchorTimeOf's or now.
    const sets = callsOf(source, 'setAt').map((c) => c.arguments[0]!);
    expect(sets.length).toBeGreaterThan(0);
    for (const a of sets) expect(a.getText() === 'now' || (ts.isCallExpression(a) && a.expression.getText() === 'anchorTimeOf'), a.getText()).toBe(true);
    let setAt: ts.ArrowFunction | undefined;
    walk(source, (n) => { if (ts.isVariableDeclaration(n) && n.name.getText() === 'setAt' && n.initializer && ts.isArrowFunction(n.initializer)) setAt = n.initializer; });
    expect(setAt).toBeDefined();
    // The OBT host's reading of an upload's signer asks the issuer's services and their withdrawals up to now
    // (checkSignerNow, Part 3 OBT-RCP-9.5-02): never at another time.
    expect(callsOf(source, 'servicesOf').map(args)).toEqual([['list', 'id', 'now']]);
    for (const name of ['trustAnchorsAt', 'withdrawnAt']) {
      const calls = callsOf(source, name);
      expect(calls.length, name).toBe(1);
      for (const c of calls) {
        expect(inside(c, setAt!), `${name} inside setAt`).toBe(true);
        expect(args(c), c.getText()).toEqual(['list', name === 'trustAnchorsAt' ? 't' : 'kind', name === 'trustAnchorsAt' ? 'kind' : 't', 'now']);
      }
    }
  });
  it('a set of anchors is asked of a stamp or of now (null), never of a time', () => {
    const asked = [...callsOf(index, 'anchorsOf'), ...callsOf(index, 'withdrawalsOf'), ...callsOf(index, 'chainOf')].map((c) => c.arguments[0]!.getText());
    expect(asked.length).toBeGreaterThan(0);
    for (const a of asked) expect(['stamp', 'null', 'by'], a).toContain(a);
    // The rule is asked of the chain in hand, the stamp or now, and the anchor source; each argument as it is.
    const withdrawn = callsOf(index, 'withdrawnIssuerOf').map((c) => args(c).join(', '));
    expect(withdrawn.sort(), 'receipts, keys, keySealOf and the status list').toEqual(['anchored, null, source', 'anchored, null, source', 'anchored, stamp, source', 'listed, null, source']);
  });
});

describe('🔴 Part 5 OBT-REG-6-04: a withdrawal that the list in hand states counts, also one dated after now (a list is read up to 300 s before its ListIssueDateTime, 5-02)', () => {
  // A list issued 200 s after the checker's clock, read in its first minutes: it states A's receipt service withdrawn
  // from its ListIssueDateTime (no status it states starts after that, Table 3). A's seal key may be lost: the receipt
  // that a seal certificate of before that sealed is not relied on, whatever the time of the checker's clock.
  const AHEAD = new Date(NOW.getTime() + 200_000).toISOString().replace('.000Z', 'Z');
  const withdrawnAhead = () => issuerListOf(AHEAD, (services) => { services.splice(0, 1, ended(services[0]!, 'withdrawn', AHEAD)); });
  it('withdrawnAt, servicesOf and the checker read it: do_not_rely, issuer_withdrawn, and no status list fetched', async () => {
    const list = await withdrawnAhead();
    expect(withdrawnAt(list, 'receipt', NOW, NOW).map((s) => [s.organizationIdentifier, s.withdrawn.map((d) => d.toISOString())])).toEqual([[A, [new Date(AHEAD).toISOString()]]]);
    expect(servicesOf(list, A, NOW).filter((s) => s.kind === 'receipt').map((s) => s.withdrawn.map((d) => d.toISOString()))).toEqual([[new Date(AHEAD).toISOString()]]);
    const fetched: string[] = [];
    const r = await checkReceipt(receipt, { ...noAnchors, issuerList: list, fetchStatusList: async (u: string) => { fetched.push(u); return text('status-valid.jwt'); } } as CheckOptions);
    expect([r.verdict, stepOf(r, 'status'), fetched]).toEqual(['do_not_rely', [false, 'issuer_withdrawn'], []]);
  });
  it('standbyAt: a stop that the list states withdrawn after now names that withdrawal (a credential sealed before it is not relied on)', async () => {
    const list = await issuerListOf(AHEAD, (services) => {
      const stopped = ended(services[0]!, 'stopped', MOVE);
      const { ServiceTypeIdentifier: _type, ...stoppedInfo } = structuredClone(stopped.ServiceInformation);
      services.splice(0, 1, { ServiceInformation: { ...stopped.ServiceInformation, ServiceStatus: `${NS}SvcStatus/withdrawn`, StatusStartingTime: AHEAD }, ServiceHistory: [stoppedInfo, ...stopped.ServiceHistory!] });
    });
    expect(standbyAt(list, 'receipt', NOW).stopped.map((e) => [e.organizationIdentifier, e.at.toISOString(), (e.withdrawn ?? []).map((d) => d.toISOString())]))
      .toEqual([[A, new Date(MOVE).toISOString(), [new Date(AHEAD).toISOString()]]]);
  });
  it('the same list with A granted: the receipt is valid (the withdrawal alone refuses it)', async () => {
    const list = await issuerListOf(AHEAD, () => {});
    expect(withdrawnAt(list, 'receipt', NOW, NOW)).toEqual([]);
    const r = await checkReceipt(receipt, { ...noAnchors, issuerList: list } as CheckOptions);
    expect([r.verdict, stepOf(r, 'status')]).toEqual(['valid', [true, 'ok']]);
  });
});
