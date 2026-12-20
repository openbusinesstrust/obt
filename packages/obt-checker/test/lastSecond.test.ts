// OBT-RCP-10-07 at the last second of a seal certificate. A certificate is valid from notBefore through notAfter,
// inclusive (RFC 5280 clause 4.1.2.5), so a CRL issued at its notAfter still lists it when it was revoked: that CRL's
// silence speaks for it (issued no later than the certificate's expiry). A CRL issued after that second speaks for it
// only with expiredCertsOnCRL. Before this, the checker read a CRL issued at the seal's notAfter as one issued after
// the expiry, so the OBT host answered 503 for an upload at the seal's last second while the maker answered ok.
import { describe, it, expect, beforeAll } from 'vitest';
import { checkReceipt, type CheckOptions, type CheckResult } from '../src/index.mjs';
import { acceptStatusListUpload, acceptStandbyCertificateUpload, spkiSha256, OBT_STATUS_BASE } from '../src/host.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { readVectors, optionsOf, FIXTURES } from './vectorOptions.mjs';
import { makeSeal, makeStandbyKey, makeTimeStampAuthority, type TestSeal } from './testSeal.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ORG = 'VATPT-000000000';
const DAY_MS = 86400000;
const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
const sealDer = (seal: TestSeal) => new Uint8Array(Buffer.from(seal.x5c[0]!, 'base64'));

// The receipt of the vectors, signed again by each test seal, with the vectors' own options.
const v = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string }> };
const base = optionsOf(v.vectors.find((x) => x.name === 'a valid receipt, no time stamp given')!, v.defaults, checkReceiptClaims) as CheckOptions & { now: Date };
const [jwt, ...rest] = fs.readFileSync(path.join(FIXTURES, 'receipt-valid.sd-jwt'), 'utf8').split('~');
const header = JSON.parse(Buffer.from(jwt!.split('.')[0]!, 'base64url').toString('utf8')) as { iat: number };
const payload = JSON.parse(Buffer.from(jwt!.split('.')[1]!, 'base64url').toString('utf8')) as { iss: string; iat: number; status: { status_list: { uri: string } } };
const disclosures = rest.slice(0, -1);
/** The time of the vectors, to the whole second: a seal ends there. */
const END = new Date(Math.floor(base.now.getTime() / 1000) * 1000);
const S = END.getTime() / 1000;

/** The receipt check at `now` with `crls` passed along (`seal`'s own CRL when left out), by a checker that fetches none. */
async function checkWith(seal: TestSeal, now: Date, stamp?: { at: Date }, crls: Uint8Array[] = [seal.crl]): Promise<CheckResult> {
  const compact = await seal.sdJwt(payload, disclosures, header.iat);
  const tsa = stamp === undefined ? null : await makeTimeStampAuthority({ now });
  const list = await seal.statusList({ uri: payload.status.status_list.uri, bits: 4, iat: Math.floor(now.getTime() / 1000) - 60, exp: Math.floor(now.getTime() / 1000) + 600 });
  return checkReceipt(compact, {
    ...base, now, ...seal.anchors, issuerList: undefined, revocationLists: crls, fetchCrl: undefined, fetchStatusList: async () => list,
    ...(tsa === null ? {} : { timeStamp: await tsa.stamp(compact.split('~')[0]!, stamp!.at), timeStampAnchors: [tsa.certificate] }),
  } as CheckOptions);
}
const notSettled = (r: CheckResult) => r.steps.filter((s) => s.ok !== true).map((s) => `${s.id} ${s.code}`);
/** The revocation step of the seal's chain (OBT-RCP-10-07): what the claim of each test rests on. */
const revocationOf = (r: CheckResult) => { const s = r.steps.find((x) => x.id === 'revocation'); return s === undefined ? undefined : { ok: s.ok, code: s.code, detail: s.detail ?? '' }; };
const SEAL_SERIAL = [0x10, 0x01];
const HOLD = 6; // certificateHold, RFC 5280 clause 5.3.1

describe('🔴 OBT-RCP-10-07: a CRL issued at the last second of a seal speaks for it (RFC 5280 4.1.2.5: notAfter is inclusive)', () => {
  // The seal ends at END; its authority's CRL, with no entry, is issued at END (makeSeal issues it at `now`).
  let seal: TestSeal;
  let registry: Array<{ folder: string; issuer: string; keys: string[] }>;
  let k: string;
  beforeAll(async () => {
    seal = await makeSeal({ now: END, iss: payload.iss, sealDays: 0 });
    k = await spkiSha256(sealDer(seal));
    registry = [{ folder: 'issuer-example', issuer: ORG, keys: [k] }];
  });

  it('the OBT host takes a status list that the seal signed, at the seal\'s last second', async () => {
    const uri = `${OBT_STATUS_BASE}issuer-example/receipts/1`;
    const token = await seal.statusList({ uri, bits: 4, iat: S - 60, exp: S + 600 });
    expect(await acceptStatusListUpload({ uri, body: token, registry, current: null, now: END, ...seal.anchors, revocationLists: [seal.crl] }))
      .toMatchObject({ ok: true, outcome: 'stored' });
    // One second later the seal has ended: refused for that, not for its revocation.
    expect(await acceptStatusListUpload({ uri, body: token, registry, current: null, now: new Date(END.getTime() + 1000), ...seal.anchors, revocationLists: [seal.crl] }))
      .toMatchObject({ ok: false, status: 422, code: 'certificate_not_valid' });
  });

  it('the OBT host keeps a standby certificate that the seal signed, at the seal\'s last second', async () => {
    const standby = await makeStandbyKey({ now: END });
    const body = JSON.stringify([b64(await seal.standbyCertificate({ publicKey: standby.publicKey, notBefore: new Date(END.getTime() - DAY_MS), notAfter: END })), ...seal.x5c]);
    expect(await acceptStandbyCertificateUpload({
      uri: `${OBT_STATUS_BASE}issuer-example/standby/${k}`, body, registry, current: null, standbyCertificate: standby.certificate, now: END, ...seal.anchors, revocationLists: [seal.crl],
    } as never)).toMatchObject({ ok: true, outcome: 'stored' });
  });

  it('a checker that fetches none relies on the receipt at the seal\'s last second, with that CRL passed along', async () => {
    const r = await checkWith(seal, END);
    // Only the time stamp is open: none is given (so not complete); the revocation and the status list's seal are checked.
    expect([r.verdict, notSettled(r)]).toEqual(['valid', ['timestamp not_run']]);
    expect(revocationOf(r)).toMatchObject({ ok: true, code: 'ok' });
  });

  it('a CRL issued one second after the seal ended does not speak for it: with a time stamp before the end, the revocation is not checked', async () => {
    // The seal ends at END; its CRL (no entry, no expiredCertsOnCRL) is issued at END + 1 s, the time of the check.
    const ended = await makeSeal({ now: new Date(END.getTime() + 1000), iss: payload.iss, sealDays: -1 / 86400 });
    const late = await checkWith(ended, new Date(END.getTime() + 1000), { at: new Date(END.getTime() - 5000) });
    expect(late.complete).toBe(false);
    expect(revocationOf(late)).toMatchObject({ ok: null, code: 'not_checked' });
    expect(revocationOf(late)?.detail).toContain('was issued after "Test Seal" expired');
    // The same, with the seal ending at the CRL's second: the check is made.
    const atEnd = await makeSeal({ now: new Date(END.getTime() + 1000), iss: payload.iss, sealDays: 0 });
    const made = await checkWith(atEnd, new Date(END.getTime() + 1000), { at: new Date(END.getTime() - 5000) });
    expect([made.verdict, made.complete, notSettled(made)]).toEqual(['valid', true, []]);
    expect(revocationOf(made)).toMatchObject({ ok: true, code: 'ok' });
  });

  it('a hold that the CRL of the seal\'s last second no longer lists is taken back: the receipt is valid at that second', async () => {
    // Held three days before the end, listed by a CRL of two days before that is no longer current; the CRL of END (no
    // entry) speaks for the seal, so it takes the hold back (a hold taken back never counts).
    const held = await seal.crlAt({ thisUpdate: new Date(END.getTime() - 2 * DAY_MS), entries: [{ serial: SEAL_SERIAL, revokedAt: new Date(END.getTime() - 3 * DAY_MS), reason: HOLD }] });
    const r = await checkWith(seal, END, undefined, [held, seal.crl]);
    expect([r.verdict, notSettled(r)]).toEqual(['valid', ['timestamp not_run']]);
    expect(revocationOf(r)).toMatchObject({ ok: true, code: 'ok' });
    // Without the CRL of END, the hold is not settled: not checked, never revoked.
    const open = await checkWith(seal, END, undefined, [held]);
    expect(revocationOf(open)).toMatchObject({ ok: null, code: 'not_checked' });
    expect(revocationOf(open)?.detail).toContain('"Test Seal" was on hold from');
  });

  it('a hold that the CRL of the seal\'s last second lists stands, also once that CRL is no longer current', async () => {
    // RFC 5280 clause 3.3: the first CRL after the expiry still lists every entry; after the expiry only a CRL with
    // expiredCertsOnCRL speaks for the seal and could take the hold back.
    const held = await seal.crlAt({ thisUpdate: END, entries: [{ serial: SEAL_SERIAL, revokedAt: new Date(END.getTime() - 3 * DAY_MS), reason: HOLD }] });
    const later = new Date(END.getTime() + 2 * DAY_MS);
    const r = await checkWith(seal, later, { at: new Date(END.getTime() - 5000) }, [held]);
    expect(revocationOf(r)).toMatchObject({ ok: false, code: 'seal_revoked' });
    expect(revocationOf(r)?.detail).toContain('"Test Seal" was revoked from');
  });

  it('CRLs of the same second give the same answer in either order, the one that lists the seal winning', async () => {
    const later = new Date(END.getTime() + 2 * DAY_MS);
    const stamp = { at: new Date(END.getTime() - 5000) };
    const day = (n: number) => new Date(END.getTime() - n * DAY_MS);
    const answersOf = async (a: Uint8Array, b: Uint8Array) => Promise.all([[a, b], [b, a]].map(async (crls) => revocationOf(await checkWith(seal, later, stamp, crls))));
    // A hold and a CRL of the same second that does not list it: the hold stands (it is not taken back).
    const silent = await seal.crlAt({ thisUpdate: END });
    const held = await seal.crlAt({ thisUpdate: END, entries: [{ serial: SEAL_SERIAL, revokedAt: day(3), reason: HOLD }] });
    for (const got of await answersOf(silent, held)) {
      expect(got).toMatchObject({ ok: false, code: 'seal_revoked' });
      expect(got?.detail).toContain(`was revoked from ${day(3).toISOString()}`);
    }
    // Two holds of other dates, in CRLs of the same second: the earliest stands.
    const heldLater = await seal.crlAt({ thisUpdate: END, entries: [{ serial: SEAL_SERIAL, revokedAt: day(1), reason: HOLD }] });
    for (const got of await answersOf(held, heldLater)) {
      expect(got).toMatchObject({ ok: false, code: 'seal_revoked' });
      expect(got?.detail).toContain(`was revoked from ${day(3).toISOString()}`);
    }
    // A hold and a revocation for another reason, in CRLs of the same second that are no longer current: the hold
    // became a revocation, so it counts from its own time (the hold alone would not be settled).
    const heldThen = await seal.crlAt({ thisUpdate: day(2), entries: [{ serial: SEAL_SERIAL, revokedAt: day(3), reason: HOLD }] });
    const revokedThen = await seal.crlAt({ thisUpdate: day(2), entries: [{ serial: SEAL_SERIAL, revokedAt: day(2.5) }] });
    for (const got of await answersOf(heldThen, revokedThen)) {
      expect(got).toMatchObject({ ok: false, code: 'seal_revoked' });
      expect(got?.detail).toContain(`was revoked from ${day(3).toISOString()}`);
    }
    // An earlier hold, then, at one second, a CRL with no entry and one that lists the seal under another reason from
    // after the time checked: the CRL with no entry takes no hold back while the other lists the seal, so the other
    // turns the hold into a revocation from its own time (the CRL with no entry alone would show the seal not revoked).
    const heldBefore = await seal.crlAt({ thisUpdate: day(2), entries: [{ serial: SEAL_SERIAL, revokedAt: day(3), reason: HOLD }] });
    const revokedAfter = await seal.crlAt({ thisUpdate: END, entries: [{ serial: SEAL_SERIAL, revokedAt: new Date(END.getTime() - 2000) }] });
    for (const crls of [[heldBefore, silent, revokedAfter], [heldBefore, revokedAfter, silent], [silent, revokedAfter, heldBefore]]) {
      const got = revocationOf(await checkWith(seal, later, stamp, crls));
      expect(got).toMatchObject({ ok: false, code: 'seal_revoked' });
      expect(got?.detail).toContain(`was revoked from ${day(3).toISOString()}`);
    }
    // Two holds of one date in CRLs of one second, one CRL current now and one not: the current one settles the hold.
    const heldCurrent = await seal.crlAt({ thisUpdate: day(2), nextUpdate: new Date(later.getTime() + DAY_MS), entries: [{ serial: SEAL_SERIAL, revokedAt: day(3), reason: HOLD }] });
    for (const got of await answersOf(heldThen, heldCurrent)) {
      expect(got).toMatchObject({ ok: false, code: 'seal_revoked' });
      expect(got?.detail).toContain(`was revoked from ${day(3).toISOString()}`);
    }
  });
});
