/**
 * The OBT receipt checker (Part 3 clause 8.2) over its EXAMPLE fixtures (fixtures/: an example authority, issuer and
 * receipt, none real; made by the first issuer's own software, its SD-JWT issuer and receipt rules, which is not part of
 * this repository). Nothing is mocked: WebCrypto, the X.509 reader, the disclosures and the status list run for real.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, vi } from 'vitest';
import { checkReceipt, bindingOf, STEP_IDS, type CheckOptions } from '../src/index.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const F = (name: string) => path.join(HERE, '../fixtures', name);
const bytes = (name: string) => new Uint8Array(fs.readFileSync(F(name)));
const text = (name: string) => fs.readFileSync(F(name), 'utf8');
const FX = JSON.parse(text('fixtures.json')) as { now: string; statusUri: string; idx: number; crlUri: string; tsaCrlUri: string };
const TYPE_METADATA = bytes('type-metadata.json');

// Part 3 OBT-RCP-10-08: the example authority's seal certificates have the policy 2.999.1 (a stand-in under the example
// arc), and the example list names it for each example issuer. The pins (trustAnchorIssuers) still say who is listed.
const SEAL_POLICIES = [{ 'VATPT-000000000': ['2.999.1'], 'VATPT-000000001': ['2.999.1'], 'VATPT-000000002': ['2.999.1'], 'VATPT-999999991': ['2.999.1'] }];
// A fetcher of these tests: `seal` is the file served at every address but the example time-stamp authority's own,
// which serves `tsa` (the authority publishes its CRL at an address of its own, OBT-RCP-7-11). null: not reached.
const fetching = (seal: string | null, tsa: string | null = 'crl-tsa-valid.der') => async (uri: string): Promise<Uint8Array> => {
  const file = uri === FX.tsaCrlUri ? tsa : seal;
  if (file === null) throw new Error('the distribution point cannot be reached');
  return bytes(file);
};

// The checker fetches the authority's current CRL at the certificate's distribution point (OBT-RCP-10-07).
const full = (over: Partial<CheckOptions> = {}): CheckOptions => ({
  trustAnchors: [bytes('example-root.der')],
  trustAnchorIssuers: [['VATPT-000000000']], // the issuers the example list names under the example authority (10-06)
  trustAnchorPolicies: SEAL_POLICIES, // and the certificate policy of the seals of each example issuer (10-08)
  revocationLists: [bytes('crl-valid.der')],
  fetchCrl: fetching('crl-valid.der'),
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
    // The claim rules pass on it: they ask no tax id that a holder may leave out.
    const r = await checkReceipt(`${jwt}~`, full());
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
  it('🔴 OBT-RCP-10-04: a seal expired since it sealed: not relied on with no stamp (do_not_rely, never not valid), valid with the stamp from its time', async () => {
    // With no trusted time stamp only the receipt says when it sealed, and whoever holds the key of an expired seal
    // writes any `iat` inside its old validity: the chain is not checked (never failed), and the verdict is not `valid`.
    const without = await checkReceipt(text('receipt-seal-expired.sd-jwt'), full());
    expect([without.verdict, without.complete, codes(without).header, codes(without).revocation]).toEqual(['do_not_rely', false, 'seal_expired', 'not_run']);
    expect(without.steps.filter((s) => s.ok === false)).toEqual([]);
    // 🔴 No CRL shows that an expired seal was NOT revoked, but a CRL in hand still SHOWS a revocation (10-07: "Every
    // CRL that counts may show a revocation"): a hold from before the time the receipt states is not valid, with no
    // stamp as with one. The lists are read, not passed over.
    for (const lists of [['crl-expiring-seal-hold.der', 'crl-after-seal-expiry.der'], ['crl-expiring-seal-held-after-sealing.der']]) {
      const held = await checkReceipt(text('receipt-seal-expired.sd-jwt'), full({ revocationLists: lists.map(bytes), fetchCrl: undefined }));
      expect([held.verdict, codes(held).header, codes(held).revocation], lists.join(' + ')).toEqual(['not_valid', 'seal_expired', 'seal_revoked']);
    }
    // The controls: a CRL with no entry for it, and a hold that a later CRL took back, leave it as with no CRL.
    for (const lists of [['crl-expiring-seal-kept.der'], ['crl-expiring-seal-hold.der', 'crl-expiring-seal-released.der', 'crl-after-seal-expiry.der']]) {
      const clean = await checkReceipt(text('receipt-seal-expired.sd-jwt'), full({ revocationLists: lists.map(bytes), fetchCrl: undefined }));
      expect([clean.verdict, codes(clean).header, codes(clean).revocation], lists.join(' + ')).toEqual(['do_not_rely', 'seal_expired', 'not_run']);
    }
    // With the stamp, the chain holds at its time; whether it was revoked then needs a CRL issued between the stamp and
    // the expiry (10-07): the one the issuer kept.
    const withStamp = await checkReceipt(text('receipt-seal-expired.sd-jwt'), { ...stamped('stamp-seal-expired.tsr'), revocationLists: [bytes('crl-expiring-seal-kept.der')] });
    expect([withStamp.verdict, withStamp.complete]).toEqual(['valid', true]);
    const olderCrl = await checkReceipt(text('receipt-seal-expired.sd-jwt'), stamped('stamp-seal-expired.tsr'));
    // A revocation not checked: not relied on (Part 6 OBT-CHK-5.1-04).
    expect([olderCrl.verdict, olderCrl.complete, codes(olderCrl).revocation]).toEqual(['do_not_rely', false, 'not_checked']);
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
  it('🔴 the reader gives no answer when it is given no receipt to compare the stamp with: a TypeError', async () => {
    const { readTimeStamp } = await import('../src/timestamp.mjs');
    const opts = { anchors: [bytes('example-tsa-root.der')], now: new Date(FX.now) };
    // Without it the stamp was compared with the empty text, and the rule on the receipt's `iat` was not read.
    await expect(readTimeStamp(bytes('stamp-valid.tsr'), opts as never)).rejects.toThrow(TypeError);
    await expect(readTimeStamp(bytes('stamp-valid.tsr'), { ...opts, issuerJwt: '' })).rejects.toThrow(TypeError);
    await expect(readTimeStamp(bytes('stamp-valid.tsr'), { ...opts, issuerJwt: 7 } as never)).rejects.toThrow(TypeError);
  });
  it('no time-stamp anchors at all: the same as an unlisted authority', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', { timeStampAnchors: [] }));
    expect(r.steps.find((s) => s.id === 'timestamp')).toMatchObject({ ok: null, code: 'unknown_tsa' });
  });
  it('🔴 a stamp whose authority\'s chain has ended by the current time is not relied on: the last stamp\'s chain holds now (OBT-RCP-7-10)', async () => {
    const { readTimeStamp } = await import('../src/timestamp.mjs');
    const jwt = text('receipt-valid.sd-jwt').split('~')[0];
    const readAt = (now: string) => readTimeStamp(bytes('stamp-valid.tsr'), { issuerJwt: jwt, anchors: [bytes('example-tsa-root.der')], now: new Date(now) });
    // The example unit's certificate ends on 1 January 2041. Up to that second the stamp holds; after it, it is not
    // relied on (this reader reads no archive time stamp). It is never called broken.
    expect((await readAt('2041-01-01T00:00:00Z')).ok).toBe(true);
    expect(await readAt('2041-01-01T00:00:01Z')).toMatchObject({ ok: null, code: 'stamp_expired' });
    // The check then reads the chain at the current time, as with no stamp: it gives no time-stamp time.
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', { now: new Date('2041-06-01T00:00:00Z') }));
    expect(r.steps.find((s) => s.id === 'timestamp')).toMatchObject({ ok: null, code: 'stamp_expired' });
    expect(r.timeStamp).toBeNull();
    expect(r.steps.find((s) => s.id === 'header')).toMatchObject({ ok: null, code: 'seal_expired' });
  });
  it('a unit whose certificate ended since it stamped, the receipt still in its time: the stamp is not relied on (stamp_expired)', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-unit-ended-since.tsr', { timeStampAnchors: [bytes('example-tsa-root-2.der')] }));
    expect([r.verdict, r.complete, r.timeStamp]).toEqual(['valid', false, null]);
    expect(r.steps.find((s) => s.id === 'timestamp')).toMatchObject({ ok: null, code: 'stamp_expired' });
  });
  const stampStep = (r: Awaited<ReturnType<typeof checkReceipt>>) => r.steps.find((s) => s.id === 'timestamp');
  const inHand = (...lists: string[]) => ({ revocationLists: lists.map(bytes) });
  it('🔴 a time-stamping unit that a CRL of its authority lists: RFC 3161 clause 4 says which stamps stay (OBT-RCP-7-11)', async () => {
    const withList = (list: string) => checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', inHand('crl-valid.der', list)));
    // Kept: no unit listed; the unit superseded (reason code 4) 15 minutes after it stamped; a CRL under the
    // authority's name that another key signed (it does not count).
    for (const list of ['crl-tsa-valid.der', 'crl-tsa-unit-superseded.der', 'crl-tsa-unit-revoked-other-signer.der']) {
      const r = await withList(list);
      expect([r.verdict, r.complete, codes(r).timestamp], list).toEqual(['valid', true, 'ok']);
    }
    // Not kept: no reason code (whatever the dates); a key compromise; superseded from before it stamped; superseded
    // after it stamped with an invalidity date from before; a hold. Whoever holds the key of such a unit writes any
    // time, so the stamp gives no time. It is never called broken: the receipt keeps its seal's answer of now.
    for (const list of ['crl-tsa-unit-revoked.der', 'crl-tsa-unit-compromised-earlier.der', 'crl-tsa-unit-superseded-earlier.der', 'crl-tsa-unit-superseded-invalid-earlier.der', 'crl-tsa-unit-held.der']) {
      const r = await withList(list);
      expect([r.verdict, r.complete, r.timeStamp], list).toEqual(['valid', false, null]);
      expect(stampStep(r), list).toMatchObject({ ok: null, code: 'stamp_revoked' });
      expect(r.steps.filter((s) => s.ok === false), list).toEqual([]);
    }
    expect(stampStep(await withList('crl-tsa-unit-revoked.der'))?.detail).toContain('with no reason code');
    expect(stampStep(await withList('crl-tsa-unit-superseded-earlier.der'))?.detail).toMatch(/revoked from 2027-01-14T10:50:00.000Z.*not before that time/);
    expect(stampStep(await withList('crl-tsa-unit-superseded-invalid-earlier.der'))?.detail).toMatch(/revoked from 2027-01-14T10:50:00.000Z/);
    // What the stamp was needed for is then not proved. A seal revoked after the stamp's time: with the stamp it
    // sealed before (revocation ok), also when the unit was superseded since; with a unit that keeps no stamp only the
    // receipt says so (revoked_time_unproven, as with no stamp). The status list of these fixtures is sealed by the same
    // seal, so its status is not shown (list_seal_revoked) and the receipt is not relied on in each case (Part 6 OBT-CHK-5.1-04).
    const sealRevoked = (...lists: string[]) => checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', { ...inHand(...lists), fetchCrl: fetching('crl-seal-revoked.der') }));
    for (const lists of [['crl-seal-revoked.der'], ['crl-seal-revoked.der', 'crl-tsa-unit-superseded.der']]) {
      const r = await sealRevoked(...lists);
      expect([r.verdict, codes(r).timestamp, codes(r).revocation, codes(r).status], lists.join(' + ')).toEqual(['do_not_rely', 'ok', 'ok', 'list_seal_revoked']);
    }
    const both = await sealRevoked('crl-seal-revoked.der', 'crl-tsa-unit-revoked.der');
    expect([both.verdict, codes(both).timestamp, codes(both).revocation]).toEqual(['do_not_rely', 'stamp_revoked', 'revoked_time_unproven']);
    // An expired seal: valid with its stamp, also of a unit superseded since; with a unit that keeps no stamp it has
    // no trusted time stamp (10-04).
    const expired = (list: string) => checkReceipt(text('receipt-seal-expired.sd-jwt'), stamped('stamp-seal-expired.tsr', inHand('crl-expiring-seal-kept.der', list)));
    const kept = await expired('crl-tsa-unit-superseded.der');
    expect([kept.verdict, kept.complete]).toEqual(['valid', true]);
    const lost = await expired('crl-tsa-unit-revoked.der');
    expect([lost.verdict, codes(lost).header, codes(lost).timestamp]).toEqual(['do_not_rely', 'seal_expired', 'stamp_revoked']);
  });
  it('🔴 no CRL shows that the unit is not revoked now: the stamp is not relied on (stamp_not_checked), never broken', async () => {
    const run = (over: Partial<CheckOptions>) => checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', over));
    // A checker that fetches, and the authority's address does not answer: a CRL passed along shows a revocation,
    // never the absence (as for the seal, 10-07). A current seal stays valid; the check is not complete.
    for (const lists of [['crl-valid.der'], ['crl-valid.der', 'crl-tsa-valid.der']]) {
      const r = await run({ fetchCrl: fetching('crl-valid.der', null), ...inHand(...lists) });
      expect([r.verdict, r.complete, r.timeStamp, codes(r).timestamp], lists.join(' + ')).toEqual(['valid', false, null, 'stamp_not_checked']);
      expect(r.steps.filter((s) => s.ok === false), lists.join(' + ')).toEqual([]);
    }
    const listed = await run({ fetchCrl: fetching('crl-valid.der', null), ...inHand('crl-valid.der', 'crl-tsa-unit-revoked.der') });
    expect(codes(listed).timestamp).toBe('stamp_revoked');
    // A checker that fetches none: the authority's CRL passed along shows the absence while it is current now.
    const offline = (...lists: string[]) => run({ fetchCrl: undefined, ...inHand(...lists) });
    // (The status list is read at a later time than that CRL, and sealed by the same seal: whether its seal was revoked
    // then is not known, so the receipt is not relied on (Part 6 OBT-CHK-5.1-04).)
    const held = await offline('crl-after-stamp.der', 'crl-tsa-valid.der');
    expect([held.verdict, codes(held).timestamp, codes(held).revocation, codes(held).status]).toEqual(['do_not_rely', 'ok', 'ok', 'list_seal_not_checked']);
    for (const lists of [['crl-after-stamp.der'], ['crl-after-stamp.der', 'crl-tsa-valid-past-next-update.der']]) {
      const r = await offline(...lists);
      expect([r.verdict, r.complete, codes(r).timestamp, codes(r).revocation], lists.join(' + ')).toEqual(['do_not_rely', false, 'stamp_not_checked', 'not_checked']);
    }
    // What the stamp was needed for is then not proved: an expired seal, and a seal revoked after the stamp's time.
    const expired = await checkReceipt(text('receipt-seal-expired.sd-jwt'), stamped('stamp-seal-expired.tsr', { fetchCrl: undefined, ...inHand('crl-expiring-seal-kept.der') }));
    expect([expired.verdict, codes(expired).header, codes(expired).timestamp]).toEqual(['do_not_rely', 'seal_expired', 'stamp_not_checked']);
    const revoked = await run({ fetchCrl: fetching('crl-seal-revoked.der', null), ...inHand('crl-seal-revoked.der') });
    expect([revoked.verdict, codes(revoked).timestamp, codes(revoked).revocation]).toEqual(['do_not_rely', 'stamp_not_checked', 'revoked_time_unproven']);
  });
  it('🔴 the unit\'s CRL is asked where its certificate says, once, and only for a receipt that a listed issuer sealed', async () => {
    const asked: string[] = [];
    const counting = (tsa: string | null, seal = 'crl-valid.der') => async (uri: string) => { asked.push(uri); return fetching(seal, tsa)(uri); };
    const askedTsa = () => asked.filter((u) => u === FX.tsaCrlUri).length;
    const run = (tsa: string | null, over: Partial<CheckOptions> = {}) => checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', { fetchCrl: counting(tsa), ...over }));
    const listed = await run('crl-tsa-unit-revoked.der');
    expect([listed.verdict, listed.complete, codes(listed).timestamp, askedTsa()]).toEqual(['valid', false, 'stamp_revoked', 1]);
    asked.length = 0;
    const superseded = await run('crl-tsa-unit-superseded.der');
    expect([superseded.verdict, superseded.complete, codes(superseded).timestamp, askedTsa()]).toEqual(['valid', true, 'ok', 1]);
    // An unknown issuer: nothing is asked and no CRL in hand is read for the stamp (a receipt and its stamp are
    // public, so anyone sends them). The answer is "unknown issuer" whatever the stamp.
    asked.length = 0;
    for (const over of [{ trustAnchors: [] }, { trustAnchors: [], ...inHand('crl-tsa-unit-revoked.der') }, { trustAnchorIssuers: [['VATPT-999999991']] }] as Partial<CheckOptions>[]) {
      const unknown = await run('crl-tsa-unit-revoked.der', over);
      expect([unknown.verdict, codes(unknown).timestamp, asked]).toEqual(['unknown_issuer', 'ok', []]);
    }
    // A receipt that was changed, with a TRUE stamp over the changed text (anyone gets a stamp over any text): the
    // signature does not hold, so nothing is asked.
    const changed = await checkReceipt(text('receipt-changed.sd-jwt'), stamped('stamp-changed-receipt.tsr', { fetchCrl: counting('crl-tsa-unit-revoked.der') }));
    expect([changed.verdict, codes(changed).signature, asked]).toEqual(['not_valid', 'bad_signature', []]);
    // A stamp from after the seal expired speaks against the receipt: not valid, with no check of its unit and
    // nothing asked (also when the authority lists the unit: the answer cannot get worse).
    for (const over of [{}, { fetchCrl: undefined, ...inHand('crl-expiring-seal-kept.der') }, { fetchCrl: counting('crl-tsa-unit-revoked.der') }] as Partial<CheckOptions>[]) {
      const late = await checkReceipt(text('receipt-seal-expired.sd-jwt'), stamped('stamp-seal-expired-after-expiry.tsr', over));
      expect([late.verdict, codes(late).header, asked]).toEqual(['not_valid', 'bad_chain', []]);
    }
  });
  it('🔴 a trusted list that names the unit and the certificate that issued it: the issuer\'s CRL is read for the unit', async () => {
    const { readTimeStamp } = await import('../src/timestamp.mjs');
    const issuerJwt = text('receipt-valid.sd-jwt').split('~')[0]!;
    const chainOf = async (...anchors: Uint8Array[]) => {
      const r = await readTimeStamp(bytes('stamp-valid.tsr'), { issuerJwt, anchors, now: new Date(FX.now) });
      return r.ok === true ? r.certificates.length : r.code;
    };
    const unit = (await readTimeStamp(bytes('stamp-valid.tsr'), { issuerJwt, anchors: [bytes('example-tsa-root.der')], now: new Date(FX.now) }) as { certificates: Uint8Array[] }).certificates[0]!;
    // The chain that holds: the unit and its root; the unit alone when only the unit is on the list.
    expect([await chainOf(bytes('example-tsa-root.der')), await chainOf(unit), await chainOf(unit, bytes('example-tsa-root.der')), await chainOf(bytes('example-tsa-root.der'), unit)]).toEqual([2, 1, 2, 2]);
    const both = (list: string) => checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', { timeStampAnchors: [unit, bytes('example-tsa-root.der')], ...inHand('crl-valid.der', list) }));
    expect(codes(await both('crl-tsa-unit-revoked.der')).timestamp).toBe('stamp_revoked');
    expect(codes(await both('crl-tsa-valid.der')).timestamp).toBe('ok');
    // Only the unit on the list: nothing below the anchor, the list itself vouches for it.
    const alone = await checkReceipt(text('receipt-valid.sd-jwt'), stamped('stamp-valid.tsr', { timeStampAnchors: [unit], fetchCrl: fetching('crl-valid.der', null) }));
    expect([alone.verdict, alone.complete, codes(alone).timestamp]).toEqual(['valid', true, 'ok']);
  });
  it('an expired seal that a CRL lists from AFTER the time its receipt states, no stamp: not relied on (revoked_time_unproven), never not valid', async () => {
    const without = await checkReceipt(text('receipt-seal-expired.sd-jwt'), full({ ...inHand('crl-expiring-seal-revoked-after-iat.der'), fetchCrl: undefined }));
    expect([without.verdict, codes(without).header, codes(without).revocation]).toEqual(['do_not_rely', 'seal_expired', 'revoked_time_unproven']);
    expect(without.steps.filter((s) => s.ok === false)).toEqual([]);
    // With its stamp (5 seconds after it sealed, before the revocation) it sealed before: revocation ok. Its status list,
    // sealed by the same seal and read later, has no CRL in hand from that time: not relied on (Part 6 OBT-CHK-5.1-04).
    const withStamp = await checkReceipt(text('receipt-seal-expired.sd-jwt'), stamped('stamp-seal-expired.tsr', { ...inHand('crl-expiring-seal-revoked-after-iat.der', 'crl-tsa-valid.der'), fetchCrl: undefined }));
    expect([withStamp.verdict, codes(withStamp).timestamp, codes(withStamp).revocation, codes(withStamp).status]).toEqual(['do_not_rely', 'ok', 'ok', 'list_seal_not_checked']);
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
  it('no trust anchor: "signed by an unknown issuer", never valid (8-02); every step that reads no network still runs', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchors: [] }));
    expect(r.verdict).toBe('unknown_issuer');
    expect(codes(r).header).toBe('unknown_issuer');
    expect(codes(r).binding).toBe('ok');
  });
  it('🔴 an unknown issuer: the checker fetches no status list and no CRL at an address that the receipt names', async () => {
    const asked: string[] = [];
    const unlisted = (over: Partial<CheckOptions> = {}) => full({
      fetchStatusList: async (uri) => { asked.push(uri); return text('status-valid.jwt'); },
      fetchCrl: async (uri) => { asked.push(uri); return bytes('crl-valid.der'); },
      revocationLists: [],
      ...over,
    });
    // No authority at all, an authority that names another issuer, and the authorities with the issuers of none.
    const cases: Partial<CheckOptions>[] = [{ trustAnchors: [] }, { trustAnchorIssuers: [['VATPT-999999991']] }, { trustAnchorIssuers: undefined }];
    for (const over of cases) {
      const r = await checkReceipt(text('receipt-valid.sd-jwt'), unlisted(over));
      expect(r.verdict).toBe('unknown_issuer');
      expect(r.steps.find((s) => s.id === 'status')).toMatchObject({ ok: null, code: 'not_run' });
      expect(r.status).toBeNull();
    }
    expect(asked).toEqual([]);
    // The control: for a listed issuer the same checker reads both.
    expect((await checkReceipt(text('receipt-valid.sd-jwt'), unlisted())).verdict).toBe('valid');
    expect(asked).toContain(FX.statusUri);
    expect(asked).toContain(FX.crlUri);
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
  it('more disclosures than the signed receipt has digests: refused before any is hashed or read (OBT-RCP-6.3-01)', async () => {
    // Disclosures are not signed: anyone can add some to a real receipt. Each would else be hashed and read first.
    const added = Array.from({ length: 5000 }, (_, i) => Buffer.from(JSON.stringify([`salt-${i}-salt-salt-salt`, 'x', i])).toString('base64url'));
    const r = await checkReceipt(`${text('receipt-valid.sd-jwt').trim()}${added.join('~')}~`, full());
    expect(r.verdict).toBe('not_valid');
    expect(codes(r).disclosures).toBe('bad_disclosure');
    expect(r.steps.find((s) => s.id === 'disclosures')?.detail).toMatch(/^\d+ disclosures for \d+ digests in the signed receipt/);
  });
  it('no WebCrypto (a plain-http page): a wrong call, a TypeError, never a verdict on the receipt', async () => {
    await expect(checkReceipt(text('receipt-valid.sd-jwt'), full({ subtle: {} as SubtleCrypto }))).rejects.toThrow(TypeError);
    vi.stubGlobal('crypto', { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) });
    try {
      await expect(checkReceipt(text('receipt-valid.sd-jwt'), full())).rejects.toThrow(/no WebCrypto/);
    } finally { vi.unstubAllGlobals(); }
    expect((await checkReceipt(text('receipt-valid.sd-jwt'), full())).verdict).toBe('valid');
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
    const otherIssuer = (over: Partial<CheckOptions> = {}) => checkReceipt(text('receipt-valid.sd-jwt'), full({ fetchStatusList: async () => text('status-other-issuer.jwt'), ...over }));
    // The authority's entry names BOTH issuers: the list's chain reaches the OBT issuer list, and the list is refused
    // because its certificate names another issuer than the receipt's.
    const both = await otherIssuer({ trustAnchorIssuers: [['VATPT-000000000', 'VATPT-000000001']] });
    expect(both.verdict).toBe('not_valid');
    expect(both.steps.find((s) => s.id === 'status')).toMatchObject({ code: 'bad_status_list', detail: 'the status list\'s certificate names another issuer (organizationIdentifier VATPT-000000001) than the receipt\'s' });
    // The entry names the receipt's issuer only (the pin, 10-06): the other issuer's seal reaches no listed issuer
    // under this entry, and the list is refused for that.
    const pinned = await otherIssuer();
    expect(pinned.verdict).toBe('not_valid');
    const step = pinned.steps.find((s) => s.id === 'status')!;
    expect(step.code).toBe('bad_status_list');
    expect(step.detail).toContain('does not reach the OBT issuer list under this receipt\'s issuer');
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
  it('an envelope that is not I-JSON (RFC 7493): "not confirmed", never a pass, though its last members are the sealed ones', async () => {
    const text = new TextDecoder().decode(envelope);
    const DOC = /"doc"\s*:\s*\{/;
    expect(DOC.test(text)).toBe(true);
    // A member name twice: a reader that keeps the first `code` sees another document than one that keeps the last.
    const twice = new TextEncoder().encode(text.replace(DOC, '"doc": {"code": "FAKE-1",'));
    expect(await bindingOf(goblClaims.document, twice)).toMatchObject({ ok: null, code: 'gobl_unconfirmed' });
    // A byte that is not UTF-8, inside a text the digest does not read.
    const tail = text.lastIndexOf('}');
    const notUtf8 = new Uint8Array([...new TextEncoder().encode(`${text.slice(0, tail)},"x":"`), 0xff, ...new TextEncoder().encode('"}')]);
    expect(await bindingOf(goblClaims.document, notUtf8)).toMatchObject({ ok: null, code: 'gobl_unconfirmed' });
    // A byte order mark in front.
    expect(await bindingOf(goblClaims.document, new Uint8Array([0xef, 0xbb, 0xbf, ...envelope]))).toMatchObject({ ok: null, code: 'gobl_unconfirmed' });
    // Not I-JSON and naming another document: refused as before.
    const otherTwice = new TextEncoder().encode(text.replace(DOC, '"doc": {"code": "FAKE-1",').replace(String((goblClaims.document.gobl as { uuid: string }).uuid), '01a1f0a1-0000-7000-8000-000000000000'));
    expect(await bindingOf(goblClaims.document, otherTwice)).toMatchObject({ ok: false, code: 'other_document' });
  });
});

describe('🔴 OBT-RCP-10-06: a listed authority vouches only for the issuers its entry names', () => {
  it('pinned to this issuer: valid; pinned to another, to none, or no names given: an unknown issuer, never valid', async () => {
    const pinned = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: [['VATPT-000000000']] }));
    expect(pinned.verdict).toBe('valid');
    expect(pinned.issuer).toMatchObject({ id: 'VATPT-000000000', anchored: true, anchorIndex: 0 });

    const other = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: [['VATPT-999999991']] }));
    expect(other.verdict).toBe('unknown_issuer');
    expect(other.issuer).toMatchObject({ id: 'VATPT-000000000', anchored: false, anchorIndex: -1 });
    expect(codes(other).header).toBe('unknown_issuer');
    expect(other.steps.find((s) => s.id === 'header')?.detail).toMatch(/does not name this issuer under it \(VATPT-000000000\)/);

    expect((await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: [[]] }))).verdict).toBe('unknown_issuer');
    // The authority alone vouches for no one: an entry that names no issuer, and a checker given the issuers of none.
    const unnamed = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: [null] }));
    expect(unnamed.verdict).toBe('unknown_issuer');
    expect(unnamed.issuer).toMatchObject({ id: 'VATPT-000000000', anchored: false, anchorIndex: -1 });
    const none = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: undefined }));
    expect(none.verdict).toBe('unknown_issuer');
    expect(none.steps.find((s) => s.id === 'header')?.detail).toMatch(/was given the issuers of no authority/);
    // A list of names beside another authority's place gives this one none.
    expect((await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchorIssuers: [undefined, ['VATPT-000000000']] }))).verdict).toBe('unknown_issuer');
  });
});

describe('🔴 OBT-RCP-10-07: the seal certificate was not revoked when it sealed', () => {
  const rev = (r: Awaited<ReturnType<typeof checkReceipt>>) => r.steps.find((x) => x.id === 'revocation');
  it('no CRL given and none fetched: not checked, never "not revoked"; the receipt not relied on (Part 6 OBT-CHK-5.1-04)', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [], fetchCrl: undefined }));
    expect(r.verdict).toBe('do_not_rely');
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
    expect([valid.verdict, valid.complete, rev(valid)?.code]).toEqual(['do_not_rely', false, 'not_checked']);
    const stamp = { timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')] };
    // (The time-stamp authority's own address answers, so the stamp is relied on and the time checked is its time.)
    const afterStamp = await checkReceipt(text('receipt-valid.sd-jwt'), full({ ...stamp, revocationLists: [bytes('crl-after-stamp.der')], fetchCrl: fetching(null) }));
    expect([afterStamp.verdict, codes(afterStamp).timestamp, rev(afterStamp)?.code]).toEqual(['do_not_rely', 'ok', 'not_checked']);
    const revoked = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes('crl-seal-compromised-earlier.der')], fetchCrl: offline }));
    expect([revoked.verdict, rev(revoked)?.code]).toEqual(['not_valid', 'seal_revoked']);
  });
  it('🔴 a checker that fetches none: a CRL given shows the absence only when issued at or after the time checked (OBT-RCP-10-07)', async () => {
    const stamp = { timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')], fetchCrl: undefined };
    // (The time-stamp authority's CRL is passed along too, current now, so the stamp is relied on.)
    const after = await checkReceipt(text('receipt-valid.sd-jwt'), full({ ...stamp, revocationLists: [bytes('crl-after-stamp.der'), bytes('crl-tsa-valid.der')] }));
    // The receipt's seal is shown not revoked at the stamp's time. Its status list, sealed by the same seal and read
    // later, is not: not relied on (Part 6 OBT-CHK-5.1-04).
    expect([after.verdict, codes(after).timestamp, rev(after)?.code, codes(after).status]).toEqual(['do_not_rely', 'ok', 'ok', 'list_seal_not_checked']);
    const before = await checkReceipt(text('receipt-valid.sd-jwt'), full({ ...stamp, revocationLists: [bytes('crl-valid.der'), bytes('crl-tsa-valid.der')] }));
    expect([before.verdict, codes(before).timestamp, rev(before)?.code]).toEqual(['do_not_rely', 'ok', 'not_checked']);
  });
  it('🔴 revoked after it sealed: with no stamp do not rely (the step `revoked_time_unproven`, never not valid), shown not revoked when it sealed with the stamp from before the revocation', async () => {
    const now = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes('crl-seal-revoked.der')] }));
    // Whoever holds a revoked key writes any `iat`: with no trusted time stamp the receipt is not shown as valid.
    expect([now.verdict, now.complete, now.status]).toEqual(['do_not_rely', false, null]);
    // A code of its own: `not_checked` (no CRL settles it) leaves the receipt valid, this one does not.
    expect(rev(now)).toMatchObject({ ok: null, code: 'revoked_time_unproven' });
    expect(rev(now)?.detail).toMatch(/revoked from 2027-01-14T11:15:00.000Z.*only a time stamp proves/);
    // A key compromise counts from its invalidity date: one at or before the receipt's iat stays not valid.
    const compromised = await checkReceipt(text('receipt-valid.sd-jwt'), full({ revocationLists: [bytes('crl-seal-compromised-earlier.der')] }));
    expect([compromised.verdict, rev(compromised)?.code]).toEqual(['not_valid', 'seal_revoked']);
    // With the stamp from before the revocation, the receipt's seal was not revoked when it sealed. Its status list is
    // sealed by the same seal, which is revoked now: the list shows no status, so not relied on (Part 6 OBT-CHK-5.1-04).
    const then = await checkReceipt(text('receipt-valid.sd-jwt'), full({ timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')], revocationLists: [bytes('crl-seal-revoked.der')] }));
    expect([then.verdict, codes(then).status]).toEqual(['do_not_rely', 'list_seal_revoked']);
    expect(rev(then)).toMatchObject({ ok: true, code: 'ok' });
  });
  it('a key compromise known from before the stamp: not valid even with the stamp', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')], revocationLists: [bytes('crl-seal-compromised-earlier.der')] }));
    expect(r.verdict).toBe('not_valid');
    expect(rev(r)?.detail).toMatch(/revoked from 2027-01-14T10:50:00.000Z/);
  });
  it('a CRL past its next update still counts, and the answer says it is past it (OBT-RCP-10-07)', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({
      timeStamp: bytes('stamp-valid.tsr'), timeStampAnchors: [bytes('example-tsa-root.der')], revocationLists: [], fetchCrl: fetching('crl-after-stamp-stale.der'),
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
      expect(r.verdict, f).toBe('do_not_rely');
    }
  });
  it('an issuer not on the list: no revocation to check', async () => {
    const r = await checkReceipt(text('receipt-valid.sd-jwt'), full({ trustAnchors: [] }));
    expect(r.verdict).toBe('unknown_issuer');
    expect(rev(r)).toMatchObject({ ok: null, code: 'not_run' });
  });
});
