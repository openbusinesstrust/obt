/**
 * The OBT receipt checker (Part 3 clause 8.2) over its EXAMPLE fixtures (fixtures/: an example authority, issuer and
 * receipt, none real; made by the first issuer's own software, its SD-JWT issuer and receipt rules, which is not part of
 * this repository). Nothing is mocked: WebCrypto, the X.509 reader, the disclosures and the status list run for real.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceipt, bindingOf, STEP_IDS, type CheckOptions } from '../src/index.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const F = (name: string) => path.join(HERE, '../fixtures', name);
const bytes = (name: string) => new Uint8Array(fs.readFileSync(F(name)));
const text = (name: string) => fs.readFileSync(F(name), 'utf8');
const FX = JSON.parse(text('fixtures.json')) as { now: string; statusUri: string; idx: number; crlUri: string };
const TYPE_METADATA = bytes('type-metadata.json');

// The checker fetches the authority's current CRL at the certificate's distribution point (OBT-RCP-10-07).
const full = (over: Partial<CheckOptions> = {}): CheckOptions => ({
  trustAnchors: [bytes('example-root.der')],
  revocationLists: [bytes('crl-valid.der')],
  fetchCrl: async () => bytes('crl-valid.der'),
  now: new Date(FX.now),
  checkClaims: checkReceiptClaims,
  typeMetadata: TYPE_METADATA,
  fetchStatusList: async (uri) => { expect(uri).toBe(FX.statusUri); return text('status-valid.jwt'); },
  document: bytes('document.pdf'),
  ...over,
});
const codes = (r: Awaited<ReturnType<typeof checkReceipt>>) => Object.fromEntries(r.steps.map((s) => [s.id, s.code]));

describe('🔴 a valid receipt with no time stamp given: every step passes but step 4', () => {
  it('valid, the issuer named by its certificate, the claims disclosed', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full());
    expect(r.verdict).toBe('valid');
    expect(r.steps.map((s) => s.id)).toEqual(STEP_IDS);
    expect(r.steps.filter((s) => s.ok !== true).map((s) => s.id)).toEqual(['timestamp']);
    expect(r.complete).toBe(false);
    expect(r.issuer).toEqual({ name: 'Example Issuer, Lda. (not real)', id: 'VATPT-000000000', anchored: true, anchorIndex: 0 });
    expect(r.status).toBe('valid');
    expect((r.claims as { document: { number: string } }).document.number).toBe('FT 2027/118');
    expect((r.claims as { seller: { tax_id: string } }).seller.tax_id).toBe('PT123456780');
  });
  it('a holder that dropped the disclosures: still valid, the tax ids absent (Part 3 clause 8.1)', async () => {
    const [jwt] = text('receipt-valid.sd-jwt').trim().split('~');
    const r = await checkReceipt(`${jwt}~`, full({ checkClaims: undefined }));
    expect(r.verdict).toBe('valid');
    expect((r.claims as { seller: Record<string, unknown> }).seller.tax_id).toBeUndefined();
  });
});

describe('🔴 the time stamp (OBT-RCP-7-04 and 10-04, Part 3 clause 8.2 step 4)', () => {
  const stamped = (name: string, over: Partial<CheckOptions> = {}) => full({
    timeStamp: bytes(name), timeStampAnchors: [bytes('example-tsa-root.der')], ...over,
  });
  it('a stamp from a listed authority over this receipt: every step passes, complete, the chain checked at its time', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr'));
    expect(r.verdict).toBe('valid');
    expect(r.steps.filter((s) => s.ok !== true)).toEqual([]);
    expect(r.complete).toBe(true);
    expect(r.timeStamp).toEqual({ at: '2027-01-14T11:00:05.000Z', tsa: 'OBT Example Time-Stamp Authority (not real)' });
  });
  it('🔴 OBT-RCP-10-04: a seal expired since it sealed: not checked with no stamp (never not valid), valid with the stamp from its time', async () => {
    const without = await checkReceipt(text('receipt-seal-expired.sd-jwt'), full());
    expect([without.verdict, without.complete, codes(without).header, codes(without).revocation]).toEqual(['valid', false, 'seal_expired', 'not_run']);
    // With the stamp, the chain holds at its time; whether it was revoked then needs a CRL issued between the stamp and
    // the expiry (10-07): the one the issuer kept.
    const withStamp = await checkReceipt(text('receipt-seal-expired.sd-jwt'), { ...stamped('stamp-seal-expired.tsr'), revocationLists: [bytes('crl-expiring-seal-kept.der')] });
    expect([withStamp.verdict, withStamp.complete]).toEqual(['valid', true]);
    const olderCrl = await checkReceipt(text('receipt-seal-expired.sd-jwt'), stamped('stamp-seal-expired.tsr'));
    expect([olderCrl.verdict, olderCrl.complete, codes(olderCrl).revocation]).toEqual(['valid', false, 'not_checked']);
  });
  it.each([
    ['another receipt\'s stamp', 'stamp-other-receipt.tsr', 'over another receipt'],
    ['a stamp signed by a certificate not for time stamping', 'stamp-not-for-time-stamping.tsr', 'time stamping only'],
    ['a stamp older than the receipt', 'stamp-before-the-receipt.tsr', 'older than the receipt'],
    ['a refused request', 'stamp-refused.tsr', 'did not grant'],
  ])('%s: not valid at step 4', async (_name, file, why) => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), stamped(file));
    expect(r.verdict).toBe('not_valid');
    const step = r.steps.find((s) => s.id === 'timestamp')!;
    expect([step.ok, step.code]).toEqual([false, 'bad_timestamp']);
    expect(step.detail).toContain(why);
  });
  it('an expired seal with another receipt\'s stamp: the stamp does not rescue it', async () => {
    const r = await checkReceipt(text('receipt-seal-expired.sd-jwt'), stamped('stamp-valid.tsr'));
    expect(r.verdict).toBe('not_valid');
  });
  it('a good stamp from an authority on no list: not relied on, the chain checked now, step 4 not run', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-unlisted-authority.tsr'));
    expect(r.verdict).toBe('valid');
    expect(r.complete).toBe(false);
    expect(r.timeStamp).toBeNull();
    expect(r.steps.find((s) => s.id === 'timestamp')).toMatchObject({ ok: null, code: 'unknown_tsa' });
    const expired = await checkReceipt(text('receipt-seal-expired.sd-jwt'), stamped('stamp-unlisted-authority.tsr'));
    expect(expired.verdict).toBe('not_valid');
  });
  it('an anchor this reader cannot read, beside the right root: skipped, the stamp still holds (one bad list entry never breaks every stamp)', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', {
      timeStampAnchors: [new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x00]), bytes('example-tsa-root.der')],
    }));
    expect(r.verdict).toBe('valid');
    expect(r.steps.find((s) => s.id === 'timestamp')).toMatchObject({ ok: true });
  });
  it('the reader hands back the TSTInfo nonce, for the requester\'s own check', async () => {
    const { readTimeStamp } = await import('../src/timestamp.mjs');
    const jwt = text('receipt-valid.sd-jwt').split('~')[0];
    const read = await readTimeStamp(bytes('stamp-valid.tsr'), { issuerJwt: jwt, anchors: [bytes('example-tsa-root.der')], now: new Date(FX.now) });
    expect(read.ok).toBe(true);
    if (read.ok) expect(read.nonce?.length).toBeGreaterThan(0);
  });
  it('no time-stamp anchors at all: the same as an unlisted authority', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', { timeStampAnchors: [] }));
    expect(r.steps.find((s) => s.id === 'timestamp')).toMatchObject({ ok: null, code: 'unknown_tsa' });
  });
  it('bytes that are not a stamp (BER, empty), a truncated stamp, a stamp with a flipped byte: not valid, never a throw', async () => {
    const good = bytes('stamp-valid.tsr');
    const flipped = good.slice();
    flipped[flipped.length - 10] ^= 0x01;
    for (const b of [new Uint8Array([0x30, 0x80, 0, 0]), good.slice(0, good.length - 1), flipped, new Uint8Array()]) {
      const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ timeStamp: b, timeStampAnchors: [bytes('example-tsa-root.der')] }));
      expect(r.verdict, `${b.length} bytes`).toBe('not_valid');
    }
  });
  it('a stamp dated in the future: not valid', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', { now: new Date('2027-01-14T10:00:00Z') }));
    expect(r.verdict).toBe('not_valid');
  });
});

describe('🔴 what is never valid', () => {
  it('a receipt changed after signing: not valid at the signature', async () => {
    const r = await checkReceipt(text('receipt-changed.sd-jwt'), full());
    expect(r.verdict).toBe('not_valid');
    expect(codes(r).signature).toBe('bad_signature');
  });
  it('no trust anchor: "signed by an unknown issuer", never valid (8-02); every other step still runs', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchors: [] }));
    expect(r.verdict).toBe('unknown_issuer');
    expect(codes(r).header).toBe('unknown_issuer');
    expect(codes(r).binding).toBe('ok');
  });
  it('a cancelled document: do not rely', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ fetchStatusList: async () => text('status-cancelled.jwt') }));
    expect(r.verdict).toBe('do_not_rely');
    expect(r.status).toBe('invalid');
  });
  it('another document in hand: not valid at the binding', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ document: bytes('other-document.pdf') }));
    expect(r.verdict).toBe('not_valid');
    expect(codes(r).binding).toBe('other_document');
  });
  it('a key binding JWT: refused at parse', async () => {
    const r = await checkReceipt(`${text('receipt-valid.sd-jwt').trim()}eyJhbGciOiJFUzI1NiJ9.e30.c2ln`, full());
    expect(codes(r).parse).toBe('key_binding');
  });
  it('a disclosure that is not the receipt\'s: not valid', async () => {
    const forged = Buffer.from(JSON.stringify(['salt-salt-salt-salt', 'tax_id', 'PT999999991'])).toString('base64url');
    const r = await checkReceipt(`${text('receipt-valid.sd-jwt').trim()}${forged}~`, full());
    expect(codes(r).disclosures).toBe('bad_disclosure');
  });
  it('before nbf and after exp: not in force', async () => {
    expect(codes(await checkReceipt(text('receipt-valid.sd-jwt'), full({ now: new Date('2027-01-14T10:00:00Z') }))).time).toBe('out_of_time');
  });
  it('🔴 a status list past its exp: the issuer\'s list is out of date, its answer not read, the check not complete', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ now: new Date('2027-01-14T14:00:00Z') }));
    expect(codes(r).status).toBe('list_expired');
    expect(r.status).toBeNull();
    expect(r.complete).toBe(false);
  });
  it('a type metadata file that is not the one the receipt pins: not valid', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ typeMetadata: new TextEncoder().encode('{"vct":"x"}') }));
    expect(codes(r).type).toBe('bad_type');
  });
  it.each([['not a receipt'], [''], ['a.b.c~'], ['~~~']])('%j: not valid, never a throw', async (input) => {
    const r = await checkReceipt(input, full());
    expect(r.verdict).toBe('not_valid');
  });
});

describe('🔒 steps that cannot run are said, never passed', () => {
  it('no status list reached: the status step is not run, the verdict stands, complete is false', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ fetchStatusList: async () => { throw new Error('offline'); } }));
    expect(codes(r).status).toBe('unreachable');
    expect(r.complete).toBe(false);
  });
  it('a status fetcher that answers with no token: the status step is still said, not run (OBT-CHK-5.1-04)', async () => {
    for (const none of [null, undefined, 42]) {
      const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ fetchStatusList: async () => none as unknown as string }));
      expect(r.steps.map((s) => s.id)).toContain('status');
      expect(codes(r).status).toBe('unreachable');
      expect(r.complete).toBe(false);
    }
  });
  it('no document, no rules, no type metadata: each step says so', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ document: undefined, checkClaims: undefined, typeMetadata: undefined }));
    expect([codes(r).binding, codes(r).claims, codes(r).type]).toEqual(['not_run', 'not_run', 'not_run']);
  });
});

describe('🔴 the chain: only a CA on the issuer list makes a seal (RFC 5280 6.1; OBT-RCP-6.1-02, 10-02, 10-05)', () => {
  it('a seal that signs a certificate in its own issuer\'s name: refused, never valid (the forged seal attack)', async () => {
    // No status list: the chain alone must refuse it (the forged seal would also sign its own status list).
    const r = await checkReceipt(text('receipt-forged-under-a-seal.sd-jwt'), full({ fetchStatusList: undefined }));
    expect(r.verdict).toBe('not_valid');
    expect(r.steps.find((s) => s.id === 'header')).toMatchObject({ code: 'bad_chain', detail: 'a certificate in x5c that signs another is not a CA' });
  });
  it.each([
    ['receipt-self-signed.sd-jwt', 'x5c holds a self-signed certificate (a root is never in x5c)'],
    ['receipt-root-in-x5c.sd-jwt', 'x5c holds a self-signed certificate (a root is never in x5c)'],
    ['receipt-unknown-critical.sd-jwt', 'a certificate has a critical extension this checker does not apply (1.3.6.1.4.1.99999.1)'],
  ])('%s: refused at the chain', async (file, detail) => {
    const r = await checkReceipt(text(file), full());
    expect(r.verdict).toBe('not_valid');
    expect(r.steps.find((s) => s.id === 'header')).toMatchObject({ code: 'bad_chain', detail });
  });
  it('an intermediate under a root that allows none (path length 0): the anchor does not count, "an unknown issuer"', async () => {
    const r = await checkReceipt(text('receipt-path-too-long.sd-jwt'), full({ fetchStatusList: undefined }));
    expect(r.steps.find((s) => s.id === 'header')?.code).toBe('unknown_issuer');
    expect(r.verdict).toBe('unknown_issuer');
  });
  it('more than five certificates in x5c: refused before any is read', async () => {
    const [jwt, ...rest] = text('receipt-valid.sd-jwt').trim().split('~');
    const [h, p, sig] = jwt.split('.');
    const header = JSON.parse(Buffer.from(h, 'base64url').toString('utf8'));
    header.x5c = Array(6).fill(header.x5c[0]);
    const r = await checkReceipt([`${Buffer.from(JSON.stringify(header)).toString('base64url')}.${p}.${sig}`, ...rest].join('~'), full());
    expect(r.steps.find((s) => s.id === 'header')?.code).toBe('bad_chain');
  });
});

describe('🔴 the header and the issuer\'s names (OBT-RCP-6.1-04, 5.2-02)', () => {
  it('no iat in the header: refused', async () => {
    const r = await checkReceipt(text('receipt-no-header-iat.sd-jwt'), full());
    expect(r.steps.find((s) => s.id === 'header')?.code).toBe('bad_header');
  });
  it('an iss_reg_id that is not the certificate\'s organizationIdentifier: refused', async () => {
    const r = await checkReceipt(text('receipt-other-reg-id.sd-jwt'), full());
    expect(r.steps.find((s) => s.id === 'signature')?.code).toBe('iss_not_bound');
  });
});

describe('🔴 the status list (Part 3 clauses 9.2 and 9.3)', () => {
  it('signed by another issuer under the same authority: refused (9.3-03)', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ fetchStatusList: async () => text('status-other-issuer.jwt') }));
    expect(r.verdict).toBe('not_valid');
    expect(r.steps.find((s) => s.id === 'status')).toMatchObject({ code: 'bad_status_list', detail: 'the status list\'s certificate names another issuer (organizationIdentifier VATPT-000000001) than the receipt\'s' });
  });
  it('no exp: refused (9.3-01)', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ fetchStatusList: async () => text('status-no-exp.jwt') }));
    expect(r.steps.find((s) => s.id === 'status')?.code).toBe('bad_status_list');
  });
  it('a reserved value: do not rely (9.2)', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ fetchStatusList: async () => text('status-reserved.jwt') }));
    expect([r.verdict, r.status]).toEqual(['do_not_rely', 'unknown']);
  });
  it('a token that is not a JWT: refused as a bad list, not "unreachable"', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ fetchStatusList: async () => 'not a token' }));
    expect(r.steps.find((s) => s.id === 'status')?.code).toBe('bad_status_list');
  });
});

describe('🔴 the binding: the PDF, the e-invoice or the GOBL envelope (Part 3 clause 8.2 step 9)', () => {
  const DOCS = F('gobl');
  const goblClaims = JSON.parse(fs.readFileSync(path.join(DOCS, 'receipt-claims.json'), 'utf8')) as { document: Record<string, unknown> };
  const envelope = new Uint8Array(fs.readFileSync(path.join(DOCS, 'envelope-final.json')));
  it('the e-invoice by its `einvoices` entry: the hash of its business document in canonical form (OBT-RCP-5.3-18, 5.3-19)', async () => {
    const xml = new TextEncoder().encode('<?xml version="1.0"?>\n<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><cbc:CustomizationID>urn:cen.eu:en16931:2017</cbc:CustomizationID></Invoice>');
    const canonical = new TextEncoder().encode('<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"><cbc:CustomizationID xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">urn:cen.eu:en16931:2017</cbc:CustomizationID></Invoice>');
    const digest = Buffer.from(await crypto.subtle.digest('SHA-256', canonical)).toString('hex');
    expect(await bindingOf({ einvoices: [{ sha256: digest, syntax: 'ubl-2.1', specification: 'urn:cen.eu:en16931:2017' }] }, xml)).toMatchObject({ ok: true, code: 'ok' });
    // The old member binds nothing: the receipt names no e-invoice that way any more.
    expect(await bindingOf({ einvoice_sha256: digest }, xml)).toMatchObject({ ok: false, code: 'other_document' });
  });
  it('a GOBL tool\'s final envelope: its uuid and dig are the receipt\'s, and its body\'s digest is confirmed by the short rule', async () => {
    expect(await bindingOf(goblClaims.document, envelope)).toMatchObject({ ok: true });
  });
  it('another GOBL document: refused', async () => {
    expect(await bindingOf({ ...goblClaims.document, gobl: { ...(goblClaims.document.gobl as object), uuid: '01a1f0a1-0000-7000-8000-000000000000' } }, envelope))
      .toMatchObject({ ok: false, code: 'other_document' });
  });
  it('a body changed with its header kept: "not confirmed", never a pass', async () => {
    const env = JSON.parse(new TextDecoder().decode(envelope));
    env.doc.code = '119';
    expect(await bindingOf(goblClaims.document, new TextEncoder().encode(JSON.stringify(env)))).toMatchObject({ ok: null, code: 'gobl_unconfirmed' });
  });
  it('an envelope that switches off GOBL\'s header rules: refused', async () => {
    const env = JSON.parse(new TextDecoder().decode(envelope));
    env.head.ignore = ['GOBL-HEAD-01'];
    expect(await bindingOf(goblClaims.document, new TextEncoder().encode(JSON.stringify(env)))).toMatchObject({ ok: false, code: 'gobl_rules_off' });
  });
});

describe('🔴 OBT-RCP-10-06: a listed authority vouches only for the issuers its entry names', () => {
  it('pinned to this issuer: valid; pinned to another or to none: an unknown issuer, never valid; no pin: as before', async () => {
    const pinned = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: [['VATPT-000000000']] }));
    expect(pinned.verdict).toBe('valid');
    expect(pinned.issuer).toMatchObject({ id: 'VATPT-000000000', anchored: true, anchorIndex: 0 });

    const other = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: [['VATPT-999999991']] }));
    expect(other.verdict).toBe('unknown_issuer');
    expect(other.issuer).toMatchObject({ id: 'VATPT-000000000', anchored: false, anchorIndex: -1 });
    expect(codes(other).header).toBe('unknown_issuer');
    expect(other.steps.find((s) => s.id === 'header')?.detail).toMatch(/does not name this issuer under it \(VATPT-000000000\)/);

    expect((await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: [[]] }))).verdict).toBe('unknown_issuer');
    expect((await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: [null] }))).verdict).toBe('valid');
  });
});

describe('🔴 OBT-RCP-10-07: the seal certificate was not revoked when it sealed', () => {
  const rev = (r: Awaited<ReturnType<typeof checkReceipt>>) => r.steps.find((x) => x.id === 'revocation');
  it('no CRL given and none fetched: not checked, never "not revoked"; the receipt valid but the check not complete', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [], fetchCrl: undefined }));
    expect(r.verdict).toBe('valid');
    expect(r.complete).toBe(false);
    expect(rev(r)).toMatchObject({ ok: null, code: 'not_checked' });
  });
  it('the CRL at the certificate\'s distribution point is always fetched, once per check (the receipt\'s and its list\'s chain share it)', async () => {
    const asked: string[] = [];
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({
      revocationLists: [bytes('crl-expired.der')], fetchCrl: async (uri) => { asked.push(uri); return bytes('crl-valid.der'); },
    }));
    expect(asked).toEqual([FX.crlUri]);
    expect(rev(r)).toMatchObject({ ok: true, code: 'ok' });
    expect(r.verdict).toBe('valid');
  });
  it('🔴 an older CRL given cannot hide a newer one the authority publishes: the newest decides', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes('crl-valid.der')], fetchCrl: async () => bytes('crl-seal-compromised-earlier.der') }));
    expect(r.verdict).toBe('not_valid');
    expect(rev(r)).toMatchObject({ ok: false, code: 'seal_revoked' });
  });
  it('🔴 eight CRLs given never crowd out the authority\'s own', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({
      revocationLists: Array.from({ length: 8 }, () => bytes('crl-valid.der')), fetchCrl: async () => bytes('crl-seal-compromised-earlier.der'),
    }));
    expect(rev(r)).toMatchObject({ ok: false, code: 'seal_revoked' });
  });
  it('🔴 the authority cannot be reached: a CRL given shows a revocation, never an absence (OBT-RCP-10-07)', async () => {
    const offline = async (): Promise<Uint8Array> => { throw new Error('offline'); };
    const valid = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes('crl-valid.der')], fetchCrl: offline }));
    expect([valid.verdict, valid.complete, rev(valid)?.code]).toEqual(['valid', false, 'not_checked']);
    const stamp = { timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')] };
    const afterStamp = await checkReceipt(text('receipt-valid.sd-jwt'), full({ ...stamp, revocationLists: [bytes('crl-after-stamp.der')], fetchCrl: offline }));
    expect([afterStamp.verdict, rev(afterStamp)?.code]).toEqual(['valid', 'not_checked']);
    const revoked = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes('crl-seal-compromised-earlier.der')], fetchCrl: offline }));
    expect([revoked.verdict, rev(revoked)?.code]).toEqual(['not_valid', 'seal_revoked']);
  });
  it('🔴 a checker that fetches none: a CRL given shows the absence only when issued at or after the time checked (OBT-RCP-10-07)', async () => {
    const stamp = { timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')], fetchCrl: undefined };
    const after = await checkReceipt(text('receipt-valid.sd-jwt'), full({ ...stamp, revocationLists: [bytes('crl-after-stamp.der')] }));
    expect([after.verdict, rev(after)?.code]).toEqual(['valid', 'ok']);
    const before = await checkReceipt(text('receipt-valid.sd-jwt'), full({ ...stamp, revocationLists: [bytes('crl-valid.der')] }));
    expect([before.verdict, rev(before)?.code]).toEqual(['valid', 'not_checked']);
  });
  it('🔴 revoked after it sealed: with no stamp not checked (never not valid), valid with the stamp from before the revocation', async () => {
    const now = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes('crl-seal-revoked.der')] }));
    expect([now.verdict, now.complete]).toEqual(['valid', false]);
    expect(rev(now)).toMatchObject({ ok: null, code: 'not_checked' });
    expect(rev(now)?.detail).toMatch(/revoked from 2027-01-14T11:15:00.000Z.*only a time stamp proves/);
    // A key compromise counts from its invalidity date: one at or before the receipt's iat stays not valid.
    const compromised = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes('crl-seal-compromised-earlier.der')] }));
    expect([compromised.verdict, rev(compromised)?.code]).toEqual(['not_valid', 'seal_revoked']);
    const then = await checkReceipt(text('receipt-valid.sd-jwt'), full({ timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')], revocationLists: [bytes('crl-seal-revoked.der')] }));
    expect(then.verdict).toBe('valid');
    expect(rev(then)).toMatchObject({ ok: true, code: 'ok' });
  });
  it('a key compromise known from before the stamp: not valid even with the stamp', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')], revocationLists: [bytes('crl-seal-compromised-earlier.der')] }));
    expect(r.verdict).toBe('not_valid');
    expect(rev(r)?.detail).toMatch(/revoked from 2027-01-14T10:50:00.000Z/);
  });
  it('a CRL past its next update still counts, and the answer says it is past it (OBT-RCP-10-07)', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({
      timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')], revocationLists: [], fetchCrl: async () => bytes('crl-after-stamp-stale.der'),
    }));
    expect(rev(r)).toMatchObject({ ok: true, code: 'ok' });
    expect(rev(r)?.detail).toMatch(/past its next update, so a revocation published since is not seen/);
  });
  it('the newest CRL that counts decides', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes('crl-valid.der'), bytes('crl-seal-compromised-earlier.der')] }));
    expect(r.verdict).toBe('not_valid');
  });
  it('a CRL signed by another key, an expired one, or one with a critical extension this checker does not apply: not used', async () => {
    for (const f of ['crl-other-signer.der', 'crl-expired.der', 'crl-critical-unknown.der']) {
      const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes(f)], fetchCrl: undefined }));
      expect(rev(r), f).toMatchObject({ ok: null, code: 'not_checked' });
      expect(r.verdict, f).toBe('valid');
    }
  });
  it('an issuer not on the list: no revocation to check', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchors: [] }));
    expect(r.verdict).toBe('unknown_issuer');
    expect(rev(r)).toMatchObject({ ok: null, code: 'not_run' });
  });
});
