/**
 * The OBT host's upload checks with the option `issuerList` (Part 3 OBT-RCP-9.5-02, 9.5-03, 9.6-08; Part 5
 * OBT-REG-6-04): the host reads an upload's signer as a checker reads a seal, against the anchors of now that the
 * issuer list in hand states, and refuses a seal certificate that began before a withdrawal of the service that vouches
 * for it (403 `issuer_withdrawn`), before it reads any revocation list. The service that vouches is the one whose
 * authority the seal's chain reaches: the receipt service for a receipt list, the Business Key service for a list under
 * `keys/`, either for a permit list under `permits/` (the list has no service of permits, Part 2 OBT-PMT-9-02), never
 * the issuer's other service. Also Part 2 OBT-PMT-9-02: a permit list is 1 bit per entry (listBitsOf).
 *
 * The issuer list is the example list, changed and signed by the test (testSeal.mjs), and read by the real reader. The
 * issuer's two authorities are the test's own (makeSeal): X for its receipt service, Y for its Business Key service.
 * Nothing is mocked: WebCrypto, the X.509 reader and inflate run.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { deflateSync } from 'node:zlib';
import { describe, it, expect, beforeAll } from 'vitest';
import { checkSignerNow } from '../src/index.mjs';
import { readIssuerList, standbyAt, servicesOf, nextUpdateOf, type IssuerList } from '../src/issuerList.mjs';
import { acceptStatusListUpload, acceptStandbyCertificateUpload, listBitsOf, spkiSha256, OBT_STATUS_BASE, type FolderRegistration } from '../src/host.mjs';
import { parseCertificate } from '../src/x509.mjs';
import { FIXTURES } from './vectorOptions.mjs';
import { makeSeal, makeChain, makeCrossChain, signIssuerList, type TestSeal } from './testSeal.mjs';

const text = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');
const b64 = (u8: Uint8Array) => Buffer.from(u8).toString('base64');
const b64u = (u8: Uint8Array) => Buffer.from(u8).toString('base64url');
const NS = 'https://openbusinesstrust.eu/ns/lote/v0/';
const A = 'VATPT-000000000';
const NOW = new Date('2027-01-14T11:30:00Z');
const GRANT = '2026-12-01T10:00:00Z';
const WITHDRAWN = '2027-01-14T11:15:00Z';
const AGAIN = '2027-01-14T11:20:00Z';
const FOLDER = 'issuer-example';
const at = (segment: string) => `${OBT_STATUS_BASE}${FOLDER}/${segment}`;
const iss = (JSON.parse(Buffer.from(text('receipt-valid.sd-jwt').split('~')[0]!.split('.')[1]!, 'base64url').toString('utf8')) as { iss: string }).iss;

type Service = { ServiceInformation: Record<string, unknown>; ServiceHistory?: Array<Record<string, unknown>> };
/** A service as `s` is, under the authority `root`, in each status of `run` (oldest first) from its time. */
const runOf = (s: Service, run: Array<[string, string]>, root: Uint8Array): Service => {
  const base: Record<string, unknown> = { ...structuredClone(s.ServiceInformation), ServiceDigitalIdentity: { X509Certificates: [{ val: b64(root) }] } };
  const infos: Array<Record<string, unknown>> = run.map(([status, from]) => ({ ...base, ServiceStatus: `${NS}SvcStatus/${status}`, StatusStartingTime: from }));
  const before = infos.slice(0, -1).reverse().map(({ ServiceTypeIdentifier: _type, ...rest }) => rest);
  return before.length === 0 ? { ServiceInformation: infos[0]! } : { ServiceInformation: infos[infos.length - 1]!, ServiceHistory: before };
};
/**
 * The example list, naming the OBT standby key, with A's receipt service (services[0]) and Business Key service
 * (services[1]) as `edit` makes them.
 */
async function issuerListOf(edit: (services: Service[]) => Service[]): Promise<IssuerList> {
  const p = text('issuer-list-001.jws').trim().split('.')[1]!;
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
  payload.LoTE.ListAndSchemeInformation.ListIssueDateTime = AGAIN;
  // The list names the OBT standby key (Part 5 Table 1), as the example list of the vectors that name one does.
  payload.LoTE.ListAndSchemeInformation.SchemeExtensions = [{ OBTStandbyKey: b64(new Uint8Array(fs.readFileSync(path.join(FIXTURES, 'issuer-list-standby.der')))) }];
  const entry = payload.LoTE.TrustedEntitiesList[0];
  entry.TrustedEntityServices = edit(entry.TrustedEntityServices);
  const signed = await signIssuerList(payload);
  const read = await readIssuerList(signed.jws, { anchor: signed.anchor, now: NOW });
  if (!read.ok) throw new Error(`the test's issuer list: ${read.code} ${read.detail}`);
  return read.list;
}
/** A seal that signs: a TestSeal, or a seal certificate that reissue made. */
type Signer = { x5c: string[]; sign: (header: object, payload: object) => Promise<string> };
/** A status list token for `uri`, of `bits` per entry, signed by `seal` a minute before now. */
const tokenOf = (seal: Signer, uri: string, bits: number) => {
  const iat = NOW.getTime() / 1000 - 60;
  return seal.sign({ alg: 'ES256', typ: 'statuslist+jwt', x5c: seal.x5c }, { sub: uri, iat, exp: iat + 3600, ttl: 600, status_list: { bits, lst: b64u(deflateSync(new Uint8Array(16))) } });
};

describe('🔴 the host reads a withdrawal with issuerList: a seal certificate that began before a withdrawal of the service that vouches for it is refused (Part 3 OBT-RCP-9.5-03, Part 5 OBT-REG-6-04)', () => {
  let x: TestSeal; let y: TestSeal;
  let renewed: Signer; let renewedKey: CryptoKey;
  let registry: FolderRegistration[];
  /** The receipt service under X withdrawn at 11:15 and granted again at 11:20; the key service under Y granted. */
  let again: IssuerList;
  /** The receipt service under X withdrawn at 11:15, and so now; the key service under Y granted. */
  let receiptWithdrawn: IssuerList;
  /** The receipt service under X granted; the key service under Y withdrawn at 11:15 and granted again at 11:20. */
  let keyAgain: IssuerList;
  /** Both services under X: the receipt service withdrawn at 11:15 and granted again at 11:20, the key service granted. */
  let oneAuthority: IssuerList;
  /** Both services under X: the receipt service withdrawn at 11:15, and so now; the key service granted. */
  let oneAuthorityWithdrawn: IssuerList;
  /** Both services under X: the receipt service granted; the key service withdrawn at 11:15 and granted again at 11:20. */
  let oneAuthorityKeyAgain: IssuerList;
  beforeAll(async () => {
    x = await makeSeal({ now: NOW, iss });
    y = await makeSeal({ now: NOW, iss });
    const keys = await x.newKey();
    const r = await x.reissue({ keys, notBefore: new Date('2027-01-14T11:21:00Z'), serial: [0x10, 0x03] });
    renewed = { x5c: r.x5c, sign: r.sign! };
    renewedKey = keys.privateKey!;
    const keyOf = (c: string) => spkiSha256(Buffer.from(c, 'base64'));
    registry = [{ folder: FOLDER, issuer: A, keys: [await keyOf(x.x5c[0]!), await keyOf(renewed.x5c[0]!), await keyOf(y.x5c[0]!)] }];
    const X = x.anchors.trustAnchors[0]!; const Y = y.anchors.trustAnchors[0]!;
    again = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], X), runOf(ks!, [['granted', GRANT]], Y)]);
    receiptWithdrawn = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN]], X), runOf(ks!, [['granted', GRANT]], Y)]);
    keyAgain = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT]], X), runOf(ks!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], Y)]);
    oneAuthority = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], X), runOf(ks!, [['granted', GRANT]], X)]);
    oneAuthorityWithdrawn = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN]], X), runOf(ks!, [['granted', GRANT]], X)]);
    oneAuthorityKeyAgain = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT]], X), runOf(ks!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], X)]);
  });
  /** The upload of the standby certificate of `seal` (one for the standby key that `list` names), with `list`. */
  const standbyUpload = async (list: IssuerList, seal: TestSeal) => {
    const publicKey = await crypto.subtle.importKey('spki', new Uint8Array(parseCertificate(standbyAt(list, 'receipt', NOW).certificate!).spki as Uint8Array), { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']);
    const cert = await seal.standbyCertificate({ publicKey });
    const k = await spkiSha256(Buffer.from(seal.x5c[0]!, 'base64'));
    return { answer: await acceptStandbyCertificateUpload({ uri: at(`standby/${k}`), body: JSON.stringify([b64(cert), ...seal.x5c]), registry, now: NOW, issuerList: list, revocationLists: [x.crl, y.crl] }) };
  };
  /** The upload of a list at `uri` signed by `seal`, with `list` and the CRLs of both authorities in hand. */
  const upload = async (list: IssuerList, seal: Signer, uri: string, bits = listBitsOf(uri)) => ({
    answer: await acceptStatusListUpload({ uri, body: await tokenOf(seal, uri, bits), registry, now: NOW, issuerList: list, revocationLists: [x.crl, y.crl] }),
  });

  it('a receipt list signed by the seal certificate of before the withdrawal: 403 issuer_withdrawn, after a new grant too', async () => {
    const { answer } = await upload(again, x, at('receipts/1'));
    expect(answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
    const detail = (answer as { detail: string }).detail;
    expect(detail).toContain('OBT-REG-6-04');
    // The answer names the withdrawn service it read (its authority and the withdrawal's time), and what to do.
    expect(detail).toContain('of the receipt service of VATPT-000000000 under "Test Root CA", an authority on its chain');
    expect(detail).toContain(`before a withdrawal (${new Date(WITHDRAWN).toISOString()})`);
    expect(detail).toContain('the OBT host refuses what it signs');
    expect(detail).toContain('seal with a certificate of another key that begins after the withdrawal (6-03)');
  });
  it('the answer names the last withdrawal after the seal began, so a certificate that begins after it is not refused again', async () => {
    const X = x.anchors.trustAnchors[0]!; const Y = y.anchors.trustAnchors[0]!;
    const twice = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', '2027-01-14T11:05:00Z'], ['granted', '2027-01-14T11:10:00Z'], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], X), runOf(ks!, [['granted', GRANT]], Y)]);
    const detail = ((await upload(twice, x, at('receipts/1'))).answer as { detail: string }).detail;
    expect(detail).toContain(`before a withdrawal (${new Date(WITHDRAWN).toISOString()})`);
    expect(detail).not.toContain('2027-01-14T11:05:00.000Z');
  });
  it('a withdrawal at the very second that the seal certificate began is not before it: stored; one second later: refused', async () => {
    const began = parseCertificate(new Uint8Array(Buffer.from(x.x5c[0]!, 'base64'))).notBefore as Date;
    const second = (d: Date) => d.toISOString().replace('.000Z', 'Z');
    const X = x.anchors.trustAnchors[0]!; const Y = y.anchors.trustAnchors[0]!;
    for (const [t, ok] of [[began, true], [new Date(began.getTime() + 1000), false]] as Array<[Date, boolean]>) {
      const list = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', second(t)], ['granted', AGAIN]], X), runOf(ks!, [['granted', GRANT]], Y)]);
      expect((await upload(list, x, at('receipts/1'))).answer).toMatchObject(ok ? { ok: true, outcome: 'stored' } : { ok: false, status: 403, code: 'issuer_withdrawn' });
    }
  });
  it('a second withdrawal of one service after the seal certificate began refuses it, though it began after the first', async () => {
    const X = x.anchors.trustAnchors[0]!; const Y = y.anchors.trustAnchors[0]!;
    const twice = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', '2027-01-14T11:05:00Z'], ['granted', '2027-01-14T11:10:00Z'], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], X), runOf(ks!, [['granted', GRANT]], Y)]);
    const keys = await x.newKey();
    const r = await x.reissue({ keys, notBefore: new Date('2027-01-14T11:12:00Z'), serial: [0x10, 0x04] });
    const between = { x5c: r.x5c, sign: r.sign! };
    const uri = at('receipts/1');
    const reg = [{ folder: FOLDER, issuer: A, keys: [await spkiSha256(Buffer.from(between.x5c[0]!, 'base64'))] }];
    expect(await acceptStatusListUpload({ uri, body: await tokenOf(between, uri, 4), registry: reg, now: NOW, issuerList: twice, revocationLists: [x.crl] })).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
  });
  it('two services of one kind under two authorities (4-04): the withdrawal of the one on the chain counts, whichever the list names first', async () => {
    const X = x.anchors.trustAnchors[0]!; const Y = y.anchors.trustAnchors[0]!;
    for (const yFirst of [true, false]) {
      const two = await issuerListOf(([rs, ks]) => {
        const onY = runOf(rs!, [['granted', GRANT]], Y);
        const onX = runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], X);
        const key = runOf(ks!, [['granted', GRANT]], Y);
        return yFirst ? [onY, key, onX] : [onX, key, onY];
      });
      expect((await upload(two, x, at('receipts/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
      expect((await upload(two, y, at('receipts/1'))).answer).toMatchObject({ ok: true, outcome: 'stored' });
    }
  });
  it('the host\'s clock at the very second of the list\'s NextUpdate: the list still holds (no 500); one second later it is stale', async () => {
    const t = nextUpdateOf(again);
    const answerAt = (now: Date) => acceptStatusListUpload({ uri: at('receipts/1'), body: 'x', registry, now, issuerList: again });
    expect(await answerAt(t)).not.toMatchObject({ code: 'no_issuer_list' });
    expect(await answerAt(new Date(t.getTime() + 1000))).toMatchObject({ ok: false, status: 500, code: 'no_issuer_list' });
  });
  it('a Date of another realm is a Date to the host, as to nowOf', async () => {
    const other = vm.runInNewContext(`new Date(${NOW.getTime()})`) as Date;
    expect(other instanceof Date).toBe(false);
    expect((await acceptStatusListUpload({ uri: at('receipts/1'), body: await tokenOf(x, at('receipts/1'), 4), registry, now: other, issuerList: again, revocationLists: [x.crl, y.crl] }))).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
  });
  it('with issuerList and no now: the host\'s own TypeError', async () => {
    await expect(acceptStatusListUpload({ uri: at('receipts/1'), body: 'x', registry, issuerList: again } as unknown as Parameters<typeof acceptStatusListUpload>[0])).rejects.toThrow(/now is the current time/);
    await expect(acceptStandbyCertificateUpload({ uri: at('standby/x'), body: '[]', registry, issuerList: again } as unknown as Parameters<typeof acceptStandbyCertificateUpload>[0])).rejects.toThrow(/now is the current time/);
  });
  it('the same list signed by the seal certificate renewed after the withdrawal, with a new key: stored', async () => {
    const { answer } = await upload(again, renewed, at('receipts/1'));
    expect(answer).toMatchObject({ ok: true, outcome: 'stored' });
  });
  it('while the service is withdrawn, the anchors of now reach none: 403 not_listed, for the old seal and the renewed one', async () => {
    for (const seal of [x, renewed]) expect((await upload(receiptWithdrawn, seal, at('receipts/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'not_listed' });
  });
  it('the withdrawal is read before the revocation: with no CRL in hand, the old seal is refused at once (403), never told to wait (503), and the renewed seal waits', async () => {
    const none = async (seal: Signer) => acceptStatusListUpload({ uri: at('receipts/1'), body: await tokenOf(seal, at('receipts/1'), 4), registry, now: NOW, issuerList: again });
    expect(await none(x)).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
    expect(await none(renewed)).toMatchObject({ ok: false, status: 503, code: 'revocation_not_checked' });
  });
  it('the kind is the address\'s: a Business Key list (keys/) is read against the key service, which the receipt service\'s seal does not reach (not_listed), and the key service\'s seal does (stored)', async () => {
    expect((await upload(again, x, at('keys/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'not_listed' });
    expect((await upload(again, y, at('keys/1'))).answer).toMatchObject({ ok: true, outcome: 'stored' });
  });

  // A permit list is signed by the issuer's seal, and the service that vouches for it is whichever one its chain reaches.
  it('a permit list signed under the key service while the receipt service is withdrawn: stored (the other service\'s withdrawal is not its own)', async () => {
    expect((await upload(receiptWithdrawn, y, at('permits/1'))).answer).toMatchObject({ ok: true, outcome: 'stored' });
  });
  it('the mirror: the key service withdrawn and granted again; a permit list signed by its seal certificate of before: 403 issuer_withdrawn; one signed under the receipt service: stored', async () => {
    expect((await upload(keyAgain, y, at('permits/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
    expect((await upload(keyAgain, x, at('permits/1'))).answer).toMatchObject({ ok: true, outcome: 'stored' });
  });
  it('a permit list signed by the receipt service\'s seal of before its withdrawal: 403 issuer_withdrawn (the service its chain reaches)', async () => {
    expect((await upload(again, x, at('permits/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
  });
  it('both services under one authority, the receipt service withdrawn and granted again: the seal of before signs a Business Key list (only the key service vouches, stored), but not a permit list (both vouch, and the withdrawal of either refuses it)', async () => {
    expect((await upload(oneAuthority, x, at('keys/1'))).answer).toMatchObject({ ok: true, outcome: 'stored' });
    expect((await upload(oneAuthority, x, at('receipts/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
    expect((await upload(oneAuthority, x, at('permits/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
  });
  it('the same while the receipt service is still withdrawn: the withdrawal counts while it is the service\'s status too (a permit list and a standby certificate refused, a Business Key list stored, a receipt list not listed)', async () => {
    expect((await upload(oneAuthorityWithdrawn, x, at('permits/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
    expect((await standbyUpload(oneAuthorityWithdrawn, x)).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
    expect((await upload(oneAuthorityWithdrawn, x, at('keys/1'))).answer).toMatchObject({ ok: true, outcome: 'stored' });
    expect((await upload(oneAuthorityWithdrawn, x, at('receipts/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'not_listed' });
  });
  it('both services under one authority, the Business Key service withdrawn and granted again (the second kind): a permit list and a standby certificate of the seal of before refused, a receipt list stored', async () => {
    expect((await upload(oneAuthorityKeyAgain, x, at('permits/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
    expect((await standbyUpload(oneAuthorityKeyAgain, x)).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
    expect((await upload(oneAuthorityKeyAgain, x, at('receipts/1'))).answer).toMatchObject({ ok: true, outcome: 'stored' });
    expect((await upload(oneAuthorityKeyAgain, x, at('keys/1'))).answer).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
  });
  it('a receipt list signed by a seal that only the Business Key service vouches for: not listed, at receipts/ and at the folder itself (a checker of a receipt reads the list against the receipt anchors)', async () => {
    for (const uri of [at('receipts/1'), at('1')]) expect((await upload(again, y, uri)).answer).toMatchObject({ ok: false, status: 403, code: 'not_listed' });
  });
  it('a seal that reaches neither service, at an address of both kinds: not listed, with the reason of each kind', async () => {
    const z = await makeSeal({ now: NOW, iss });
    const r = await checkSignerNow(z.x5c, { issuerList: again, kinds: ['receipt', 'key'], now: NOW, revocationLists: [z.crl] });
    expect(r).toMatchObject({ ok: false, code: 'not_listed' });
    expect((r as { detail: string }).detail).toMatch(/^receipt service: .*; Business Key service: /);
  });

  it('a standby certificate: the seal of before the withdrawal is refused (403 issuer_withdrawn); the renewed seal\'s is stored, with the standby key that the list names', async () => {
    const listed = standbyAt(again, 'receipt', NOW).certificate;
    expect(listed).not.toBeNull();
    const spki = new Uint8Array(parseCertificate(listed!).spki as Uint8Array);
    const publicKey = await crypto.subtle.importKey('spki', spki, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']);
    const keyOf = async (c: string) => spkiSha256(Buffer.from(c, 'base64'));
    const old = await x.standbyCertificate({ publicKey });
    const refused = await acceptStandbyCertificateUpload({
      uri: at(`standby/${await keyOf(x.x5c[0]!)}`), body: JSON.stringify([b64(old), ...x.x5c]), registry, now: NOW, issuerList: again, revocationLists: [x.crl],
    });
    expect(refused).toMatchObject({ ok: false, status: 403, code: 'issuer_withdrawn' });
    const fresh = await x.standbyCertificate({ publicKey, signer: renewedKey });
    const stored = await acceptStandbyCertificateUpload({
      uri: at(`standby/${await keyOf(renewed.x5c[0]!)}`), body: JSON.stringify([b64(fresh), ...renewed.x5c]), registry, now: NOW, issuerList: again, revocationLists: [x.crl],
    });
    expect(stored).toMatchObject({ ok: true, outcome: 'stored' });
  });
  it('a standby certificate under the key service, whose authority the receipt service does not share: read against the key service (stored while only the receipt service is withdrawn)', async () => {
    const publicKey = await crypto.subtle.importKey('spki', new Uint8Array(parseCertificate(standbyAt(receiptWithdrawn, 'receipt', NOW).certificate!).spki as Uint8Array), { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']);
    const cert = await y.standbyCertificate({ publicKey });
    const answer = await acceptStandbyCertificateUpload({
      uri: at(`standby/${await spkiSha256(Buffer.from(y.x5c[0]!, 'base64'))}`), body: JSON.stringify([b64(cert), ...y.x5c]), registry, now: NOW, issuerList: receiptWithdrawn, revocationLists: [y.crl],
    });
    expect(answer).toMatchObject({ ok: true, outcome: 'stored' });
  });

  it('issuerList beside an anchor option, standbyCertificate beside issuerList, or a value that readIssuerList did not answer: a TypeError, at any upload', async () => {
    const base = { uri: at('receipts/1'), body: 'x', registry, now: NOW };
    await expect(acceptStatusListUpload({ ...base, issuerList: again, trustAnchors: x.anchors.trustAnchors })).rejects.toThrow(TypeError);
    await expect(acceptStatusListUpload({ ...base, issuerList: {} as IssuerList })).rejects.toThrow(TypeError);
    const sb = { uri: at('standby/x'), body: '[]', registry, now: NOW };
    await expect(acceptStandbyCertificateUpload({ ...sb, issuerList: again, trustAnchorPolicies: x.anchors.trustAnchorPolicies })).rejects.toThrow(TypeError);
    await expect(acceptStandbyCertificateUpload({ ...sb, issuerList: again, standbyCertificate: null })).rejects.toThrow(TypeError);
  });
  it('checkSignerNow: kinds without issuerList, and kinds that are not the kinds of service, each once: a TypeError', async () => {
    await expect(checkSignerNow(x.x5c, { ...x.anchors, kinds: ['receipt'] })).rejects.toThrow(/kinds is read with issuerList only/);
    for (const kinds of [[], ['permit'], ['receipt', 'receipt'], 'receipt'] as unknown[]) {
      await expect(checkSignerNow(x.x5c, { issuerList: again, kinds: kinds as Array<'receipt'>, now: NOW })).rejects.toThrow(/kinds is a list of the kinds of service/);
    }
    await expect(checkSignerNow(x.x5c, { issuerList: again, now: NOW })).rejects.toThrow(/kinds is a list of the kinds of service/);
  });
  it('an issuer list in hand past its NextUpdate gives no anchor: the host\'s own fault, 500 no_issuer_list, never "not listed" to an honest issuer', async () => {
    const late = new Date(nextUpdateOf(again).getTime() + 60_000);
    const list = await acceptStatusListUpload({ uri: at('receipts/1'), body: 'x', registry, now: late, issuerList: again });
    expect(list).toMatchObject({ ok: false, status: 500, code: 'no_issuer_list' });
    expect((list as { detail: string }).detail).toContain('NextUpdate');
    const sb = await acceptStandbyCertificateUpload({ uri: at('standby/x'), body: '[]', registry, now: late, issuerList: again });
    expect(sb).toMatchObject({ ok: false, status: 500, code: 'no_issuer_list' });
  });

  // An authority between the anchor and the seal: the issuer list names one service under a root R and the other
  // under I, a certification authority under R that issues the seal. The uploader's x5c, [seal] or [seal, I], does not
  // pick the service whose withdrawal counts: each service whose authority is a certificate of the chain vouches.
  it('nested authorities: a withdrawal of the service under I, or under R, refuses the seal of before with either x5c', async () => {
    const chain = await makeChain({ now: NOW, iss, authorities: 2, points: 1 });
    const R = chain.anchors.trustAnchors[0]!;
    const I = new Uint8Array(Buffer.from(chain.x5c[1]!, 'base64'));
    const crls = [...chain.lists.values()];
    const lists = [
      await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT]], R), runOf(ks!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], I)]),
      await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], I), runOf(ks!, [['granted', GRANT]], R)]),
      await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], R), runOf(ks!, [['granted', GRANT]], I)]),
    ];
    for (const [n, list] of lists.entries()) {
      for (const x5c of [chain.x5c, chain.x5c.slice(0, 1)]) {
        const r = await checkSignerNow([...x5c], { issuerList: list, kinds: ['receipt', 'key'], now: NOW, revocationLists: crls });
        expect(r.ok ? 'ok' : r.code, `list ${n}, x5c of ${x5c.length}`).toBe('withdrawn');
      }
    }
    // The service under I still withdrawn: I is no anchor of now, only a certificate of the chain under R. Refused.
    const between = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN]], I), runOf(ks!, [['granted', GRANT]], R)]);
    expect(await checkSignerNow([...chain.x5c], { issuerList: between, kinds: ['receipt', 'key'], now: NOW, revocationLists: crls })).toMatchObject({ ok: false, code: 'withdrawn' });
    expect(await checkSignerNow(chain.x5c.slice(0, 1), { issuerList: between, kinds: ['receipt', 'key'], now: NOW, revocationLists: crls })).toMatchObject({ ok: false });
    // With nothing withdrawn, both forms of x5c hold.
    const granted = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT]], R), runOf(ks!, [['granted', GRANT]], I)]);
    for (const x5c of [chain.x5c, chain.x5c.slice(0, 1)]) expect(await checkSignerNow([...x5c], { issuerList: granted, kinds: ['receipt', 'key'], now: NOW, revocationLists: crls })).toMatchObject({ ok: true });
  });
  // R > CA1 > CA2, the seal under CA2: the walk climbs as far as the services of the issuer lead, whatever order the
  // list names them in. x5c [seal] reaches CA2 (the key service); CA1's service shows CA1, and CA1 shows R above it.
  it('two steps up the services of the issuer, the higher one named first: R\'s withdrawal refuses the seal with x5c [seal]', async () => {
    const chain = await makeChain({ now: NOW, iss, authorities: 3, points: 1 });
    const R = chain.anchors.trustAnchors[0]!;
    const CA2 = new Uint8Array(Buffer.from(chain.x5c[1]!, 'base64'));
    const CA1 = new Uint8Array(Buffer.from(chain.x5c[2]!, 'base64'));
    const list = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], R), runOf(rs!, [['granted', GRANT]], CA1), runOf(ks!, [['granted', GRANT]], CA2)]);
    const read = (kinds: Array<'receipt' | 'key'>) => checkSignerNow(chain.x5c.slice(0, 1), { issuerList: list, kinds, now: NOW, revocationLists: [...chain.lists.values()] });
    expect(await read(['receipt', 'key'])).toMatchObject({ ok: false, code: 'withdrawn' });
    // For the key kind alone (a Business Key list), R's receipt service is of another kind: the walk passes it, and the
    // seal holds.
    expect(await read(['key'])).toMatchObject({ ok: true });
  });
  // The limit that Part 3 OBT-RCP-9.5-02 states: the host reads what x5c and the issuer list show. R > I > J, the seal
  // under J; the receipt service under J (granted), the key service under R (withdrawn, granted again); I serves the
  // issuer no service, so only x5c can show it. A checker of the stored list reads the same x5c and reaches only J.
  it('the stated limit: an authority that no service names, left out of x5c, hides the one above it', async () => {
    const chain = await makeChain({ now: NOW, iss, authorities: 3, points: 1 });
    const R = chain.anchors.trustAnchors[0]!;
    const J = new Uint8Array(Buffer.from(chain.x5c[1]!, 'base64'));
    const list = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT]], J), runOf(ks!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], R)]);
    const read = async (x5c: string[]) => checkSignerNow([...x5c], { issuerList: list, kinds: ['receipt', 'key'], now: NOW, revocationLists: [...chain.lists.values()] });
    expect(await read(chain.x5c.slice(0, 1))).toMatchObject({ ok: true });
    expect(await read(chain.x5c)).toMatchObject({ ok: false, code: 'withdrawn' });
  });
  it('a cross-certified authority shows the path that x5c gives; a sibling authority under the same root is never read', async () => {
    const c = await makeCrossChain({ now: NOW, iss });
    const withdrawnRun: Array<[string, string]> = [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]];
    const read = (list: IssuerList, x5c: string[]) => checkSignerNow([...x5c], { issuerList: list, kinds: ['receipt', 'key'], now: NOW, revocationLists: c.crls });
    // The receipt service under R2 (granted), the key service under R1 (withdrawn, granted again).
    const cross = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT]], c.R2), runOf(ks!, withdrawnRun, c.R1)]);
    expect(await read(cross, c.x5c2)).toMatchObject({ ok: true });
    expect(await read(cross, c.x5c1)).toMatchObject({ ok: false, code: 'withdrawn' });
    // The receipt service under R1 (granted), the key service under J1, I's sibling under R1 (withdrawn): not on the chain.
    const sibling = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT]], c.R1), runOf(ks!, withdrawnRun, c.J1)]);
    expect(await read(sibling, c.x5c1)).toMatchObject({ ok: true });
  });
  it('the withdrawal is read before any revocation list: no CRL is fetched for a withdrawn seal, and one is for a seal of a granted service', async () => {
    const chain = await makeChain({ now: NOW, iss, authorities: 1, points: 1 });
    const R = chain.anchors.trustAnchors[0]!;
    const withdrawn = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], R), runOf(ks!, [['granted', GRANT]], R)]);
    const granted = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT]], R), runOf(ks!, [['granted', GRANT]], R)]);
    const calls: string[] = [];
    const fetchCrl = async (u: string) => { calls.push(u); return [...chain.lists.values()][0]!; };
    expect(await checkSignerNow(chain.x5c, { issuerList: withdrawn, kinds: ['receipt'], now: NOW, fetchCrl })).toMatchObject({ ok: false, code: 'withdrawn' });
    expect(calls).toEqual([]);
    expect(await checkSignerNow(chain.x5c, { issuerList: granted, kinds: ['receipt'], now: NOW, fetchCrl })).toMatchObject({ ok: true });
    expect(calls.length).toBeGreaterThan(0);
  });
  it('without issuerList nothing changes: the anchors given show no withdrawal, and the old seal is stored', async () => {
    const answer = await acceptStatusListUpload({ uri: at('receipts/1'), body: await tokenOf(x, at('receipts/1'), 4), registry, now: NOW, ...x.anchors, revocationLists: [x.crl] });
    expect(answer).toMatchObject({ ok: true, outcome: 'stored' });
  });
});

describe('🔴 a permit list is 1 bit per entry (Part 2 OBT-PMT-9-02): listBitsOf, and the host\'s upload', () => {
  let x: TestSeal;
  let registry: FolderRegistration[];
  beforeAll(async () => {
    x = await makeSeal({ now: NOW, iss });
    registry = [{ folder: FOLDER, issuer: A, keys: [await spkiSha256(Buffer.from(x.x5c[0]!, 'base64'))] }];
  });
  it('listBitsOf: 1 under keys/ and permits/, 4 elsewhere', () => {
    expect([at('keys/1'), at('permits/1'), at('permits/keys/1'), at('receipts/1'), at('1')].map((u) => listBitsOf(u))).toEqual([1, 1, 1, 4, 4]);
  });
  it('a 1-bit permit list is stored; a 4-bit one is refused (422 bad_list), as a permit list', async () => {
    const up = async (bits: number) => acceptStatusListUpload({ uri: at('permits/1'), body: await tokenOf(x, at('permits/1'), bits), registry, now: NOW, ...x.anchors, revocationLists: [x.crl] });
    expect(await up(1)).toMatchObject({ ok: true, outcome: 'stored' });
    const four = await up(4);
    expect(four).toMatchObject({ ok: false, status: 422, code: 'bad_list' });
    expect((four as { detail: string }).detail).toBe('a permit list (under permits/) is 1 bit per entry (OBT-PMT-9-02)');
  });
});

describe('🔴 servicesOf and nextUpdateOf: each service of one issuer, granted now or not, and the list\'s NextUpdate', () => {
  let x: TestSeal; let y: TestSeal;
  let list: IssuerList;
  beforeAll(async () => {
    x = await makeSeal({ now: NOW, iss });
    y = await makeSeal({ now: NOW, iss });
    list = await issuerListOf(([rs, ks]) => [runOf(rs!, [['granted', GRANT], ['withdrawn', WITHDRAWN]], x.anchors.trustAnchors[0]!), runOf(ks!, [['granted', GRANT], ['withdrawn', WITHDRAWN], ['granted', AGAIN]], y.anchors.trustAnchors[0]!)]);
  });
  it('each service of the issuer, its kind, its authority and each withdrawal that the list states, while it is withdrawn and after a new grant', () => {
    const got = servicesOf(list, A, NOW);
    expect(got.map((s) => [s.kind, Buffer.from(s.certificate).equals(Buffer.from(s.kind === 'receipt' ? x.anchors.trustAnchors[0]! : y.anchors.trustAnchors[0]!)), s.withdrawn])).toEqual([
      ['receipt', true, [new Date(WITHDRAWN)]],
      ['key', true, [new Date(WITHDRAWN)]],
    ]);
    // Asked at a time before the withdrawal, the list in hand still states it: it counts (6-04; a list is read up to
    // 300 s before its ListIssueDateTime, so a withdrawal can be stated after the reader's clock). Another issuer,
    // none; after the list's NextUpdate, nothing.
    expect(servicesOf(list, A, new Date('2027-01-14T11:00:00Z')).map((s) => s.withdrawn)).toEqual([[new Date(WITHDRAWN)], [new Date(WITHDRAWN)]]);
    expect(servicesOf(list, 'VATPT-000000001', NOW)).toEqual([]);
    expect(servicesOf(list, A, new Date(nextUpdateOf(list).getTime() + 1000))).toEqual([]);
  });
  it('a TypeError for a list that readIssuerList did not answer, no issuer, no now', () => {
    expect(() => servicesOf({} as IssuerList, A, NOW)).toThrow(TypeError);
    expect(() => servicesOf(structuredClone(list), A, NOW)).toThrow(TypeError);
    expect(() => servicesOf(list, undefined as unknown as string, NOW)).toThrow(TypeError);
    expect(() => servicesOf(list, A, undefined as unknown as Date)).toThrow(TypeError);
    expect(() => nextUpdateOf(structuredClone(list))).toThrow(TypeError);
  });
});
