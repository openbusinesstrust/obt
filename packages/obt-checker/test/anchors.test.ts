/**
 * The certificates that the checker itself holds (its trust anchors), and the reader of certificates.
 * A check reads each list of them once, through one function (anchorsRead, x509.mjs), and skips an entry that the
 * reader cannot read: the verdict does not rest on where that entry stands, and it is never called a fault of the
 * document that is checked. For a time stamp, a skipped entry also means that a unit which the list names by itself
 * is not relied on. The strict twin, anchorsOf, is for a caller's start-up: it throws a TypeError that names the entry.
 * The readers read bytes only, and throw a RangeError for what they do not read.
 */
import { describe, it, expect } from 'vitest';
import * as checker from '../src/index.mjs';
import { checkReceipt, checkKey, keySealOf, checkSignerNow, decodeJws } from '../src/index.mjs';
import { readTimeStamp } from '../src/timestamp.mjs';
import { readIssuerList } from '../src/issuerList.mjs';
import { parseCertificate, parseCrl, anchorsRead, anchorsOf, noCertificate, oidOf, rawEcdsa } from '../src/x509.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readVectors, optionsOf, receiptOf, readKeyVectors, keyOptionsOf, keyOf } from './vectorOptions.mjs';

type Lists = { trustAnchors: Uint8Array[]; trustAnchorIssuers?: unknown[]; trustAnchorPolicies?: unknown[]; trustAnchorFacts?: unknown[] };
const NO_LIST = (option: string) => new TypeError(`${option} is the list of the certificates that the checker itself holds (DER bytes)`);
/** Entries that the reader cannot read: a file that was cut off, bytes that are no certificate, a thing that is no bytes at all. */
const UNREADABLE = (good: Uint8Array): Array<[string, unknown]> => [
  ['a file that was cut off', good.slice(0, 40)],
  ['bytes that are no certificate', new Uint8Array([1, 2, 3, 4])],
  ['a certificate with no part in it', new Uint8Array([0x30, 0x00])],
  ['no bytes', new Uint8Array([])],
  ['nothing', undefined],
  ['a text', 'a certificate'],
  ['an object with a length', { length: 20_000_000 }],
];
/** A list with one more entry, before or after the others. */
const add = <X>(list: X[], x: X, where: 'before' | 'after'): X[] => (where === 'before' ? [x, ...list] : [...list, x]);
/** The options with one more anchor. The lists that go by the anchors' places get an entry for it. */
const withAnchor = <O extends Lists>(o: O, anchor: unknown, where: 'before' | 'after'): O => ({
  ...o, trustAnchors: add(o.trustAnchors as unknown[], anchor, where),
  ...(o.trustAnchorIssuers ? { trustAnchorIssuers: add(o.trustAnchorIssuers, o.trustAnchorIssuers[0], where) } : {}),
  ...(o.trustAnchorPolicies ? { trustAnchorPolicies: add(o.trustAnchorPolicies, o.trustAnchorPolicies[0], where) } : {}),
  ...(o.trustAnchorFacts ? { trustAnchorFacts: add(o.trustAnchorFacts, o.trustAnchorFacts[0], where) } : {}),
});
const shape = (r: { verdict: string; complete: boolean; steps: Array<{ id: string; ok: boolean | null; code: string }> }) => ({ verdict: r.verdict, complete: r.complete, steps: r.steps.map((s) => `${s.id} ${s.ok} ${s.code}`) });

interface ReceiptVector { name: string; receipt: string; time_stamp?: string; expect: { verdict: string; complete: boolean } }
const receipts = readVectors() as { defaults: Record<string, unknown>; vectors: ReceiptVector[] };
const stamped = receipts.vectors.find((v) => v.expect.verdict === 'valid' && v.expect.complete && v.time_stamp !== undefined)!;
type ReceiptOptions = ReturnType<typeof optionsOf> & Lists & { timeStamp: Uint8Array; timeStampAnchors: Uint8Array[]; now: Date };
const receiptOptions = (v: ReceiptVector = stamped) => optionsOf(v, receipts.defaults, checkReceiptClaims) as ReceiptOptions;
const keys = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; key: string; expect: { verdict: string; complete: boolean } }> };
const goodKey = keys.vectors.find((v) => v.expect.verdict === 'valid' && v.expect.complete)!;
const keyOptions = () => keyOptionsOf(goodKey, keys.defaults, checkKeyClaims) as ReturnType<typeof keyOptionsOf> & Lists;
const issuerJwtOf = (v: ReceiptVector): string => receiptOf(v).trim().split('~')[0]!;

describe('an anchor that the reader cannot read: the same verdict before the right one as after it', () => {
  it('the receipt check, for its trust anchors', async () => {
    const clean = await checkReceipt(receiptOf(stamped), receiptOptions());
    expect(shape(clean)).toMatchObject({ verdict: 'valid', complete: true });
    for (const [name, entry] of UNREADABLE(receiptOptions().trustAnchors[0]!)) {
      const before = await checkReceipt(receiptOf(stamped), withAnchor(receiptOptions(), entry, 'before'));
      const after = await checkReceipt(receiptOf(stamped), withAnchor(receiptOptions(), entry, 'after'));
      expect(shape(before), name).toEqual(shape(clean));
      expect(shape(after), name).toEqual(shape(clean));
      // The place of the anchor that was reached is its place in the caller's list.
      expect([before.issuer?.anchorIndex, after.issuer?.anchorIndex], name).toEqual([1, 0]);
    }
  });

  it('a place with nothing in it, and an entry that cannot be read at all, are skipped too', async () => {
    const o = receiptOptions();
    const clean = shape(await checkReceipt(receiptOf(stamped), o));
    const good = o.trustAnchors[0]!;
    const hole: Uint8Array[] = [];
    hole[1] = good;
    const throwing: unknown[] = [good];
    Object.defineProperty(throwing, 0, { get: () => { throw new Error('no read'); }, enumerable: true });
    throwing.push(good);
    const pinsOf = (n: number) => ({ trustAnchorIssuers: Array.from({ length: n }, () => o.trustAnchorIssuers![0]), trustAnchorPolicies: Array.from({ length: n }, () => o.trustAnchorPolicies![0]) });
    for (const [name, list] of [['a hole before the good one', hole], ['an entry whose read throws, before the good one', throwing]] as const) {
      const r = await checkReceipt(receiptOf(stamped), { ...o, trustAnchors: list as Uint8Array[], ...pinsOf(2) });
      expect(shape(r), name).toEqual(clean);
      expect(r.issuer?.anchorIndex, name).toBe(1);
      expect(anchorsRead(list, 'trustAnchors').map((c) => c === null), name).toEqual([true, false]);
      expect(() => anchorsOf(list, 'trustAnchors'), name).toThrow(new TypeError(noCertificate('trustAnchors[0]')));
    }
  });

  it('the receipt check, for its time-stamp anchors; and the time-stamp reader itself', async () => {
    const o = receiptOptions();
    const clean = await checkReceipt(receiptOf(stamped), o);
    const issuerJwt = issuerJwtOf(stamped);
    const read = await readTimeStamp(o.timeStamp, { issuerJwt, anchors: o.timeStampAnchors, now: o.now });
    expect(read.ok).toBe(true);
    for (const [name, entry] of UNREADABLE(o.timeStampAnchors[0]!)) {
      for (const where of ['before', 'after'] as const) {
        const anchors = add(o.timeStampAnchors as unknown[], entry, where) as Uint8Array[];
        expect(shape(await checkReceipt(receiptOf(stamped), { ...receiptOptions(), timeStampAnchors: anchors })), name).toEqual(shape(clean));
        expect(await readTimeStamp(o.timeStamp, { issuerJwt, anchors, now: o.now }), name).toEqual(read);
      }
      // The unreadable one alone: an authority that the checker does not know. The stamp is not relied on; the receipt is not called broken.
      const alone = await readTimeStamp(o.timeStamp, { issuerJwt, anchors: [entry] as Uint8Array[], now: o.now });
      expect([alone.ok, alone.ok === null ? alone.code : ''], name).toEqual([null, 'unknown_tsa']);
    }
  });

  it('the key check, the seal of a key, and the vetting of one signer', async () => {
    const clean = await checkKey(keyOf(goodKey), keyOptions());
    expect(shape(clean)).toMatchObject({ verdict: 'valid', complete: true });
    const sealed = await keySealOf(keyOf(goodKey), keyOptions());
    expect(sealed.sealed).toBe(true);
    const x5c = (decodeJws(issuerJwtOf(stamped)).header as { x5c: string[] }).x5c;
    const signer = await checkSignerNow(x5c, receiptOptions());
    expect(signer.ok).toBe(true);
    for (const [name, entry] of UNREADABLE(keyOptions().trustAnchors[0]!)) {
      for (const where of ['before', 'after'] as const) {
        expect(shape(await checkKey(keyOf(goodKey), withAnchor(keyOptions(), entry, where))), `${name}, ${where}`).toEqual(shape(clean));
        expect(await keySealOf(keyOf(goodKey), withAnchor(keyOptions(), entry, where)), `${name}, ${where}`).toEqual(sealed);
        expect(await checkSignerNow(x5c, withAnchor(receiptOptions(), entry, where)), `${name}, ${where}`).toEqual(signer);
      }
    }
  });

  it('the unreadable anchor alone: an unknown issuer, never a fault of the document', async () => {
    for (const [name, entry] of UNREADABLE(receiptOptions().trustAnchors[0]!)) {
      const r = await checkReceipt(receiptOf(stamped), { ...receiptOptions(), trustAnchors: [entry] as Uint8Array[] });
      expect(r.verdict, name).toBe('unknown_issuer');
      expect(r.steps.filter((s) => s.code === 'bad_certificate' || s.code === 'bad_chain'), name).toEqual([]);
      const k = await checkKey(keyOf(goodKey), { ...keyOptions(), trustAnchors: [entry] as Uint8Array[], trustAnchorFacts: undefined });
      expect(k.verdict, name).toBe('unknown_issuer');
      expect(await keySealOf(keyOf(goodKey), { ...keyOptions(), trustAnchors: [entry] as Uint8Array[] }), name).toMatchObject({ sealed: false, code: 'unknown_issuer' });
    }
  });

  it('each list is read once in a check: an entry that reads another way the second time changes nothing', async () => {
    const o = receiptOptions();
    const clean = shape(await checkReceipt(receiptOf(stamped), o));
    const good = o.trustAnchors[0]!;
    let reads = 0;
    const list: unknown[] = [];
    Object.defineProperty(list, 0, { get: () => { reads += 1; return reads === 1 ? good : new Uint8Array([1, 2, 3]); }, enumerable: true });
    expect(shape(await checkReceipt(receiptOf(stamped), { ...o, trustAnchors: list as Uint8Array[] }))).toEqual(clean);
    expect(reads).toBe(1);
    let stampReads = 0;
    const stampList: unknown[] = [];
    Object.defineProperty(stampList, 0, { get: () => { stampReads += 1; return o.timeStampAnchors[0]; }, enumerable: true });
    expect(shape(await checkReceipt(receiptOf(stamped), { ...o, timeStampAnchors: stampList as Uint8Array[] }))).toEqual(clean);
    expect(stampReads).toBe(1);
  });
});

describe('a time stamp whose unit the list names by itself', () => {
  // The vector: a seal that was revoked after it sealed, with a stamp of its time whose unit was revoked too. The list
  // names the authority that issued the unit, so the unit's revocation is read and the stamp is not relied on.
  const vector = receipts.vectors.find((v) => v.name.includes('whose unit was revoked too'))!;
  it('the list with the unit and its issuer, the unit alone, and the unit with an entry that cannot be read', async () => {
    expect(vector).toBeDefined();
    const o = receiptOptions(vector);
    const clean = await checkReceipt(receiptOf(vector), o);
    expect(clean.verdict).toBe('do_not_rely');
    expect(clean.steps.find((s) => s.id === 'timestamp')).toMatchObject({ ok: null, code: 'stamp_revoked' });
    // The unit's own certificate is in the token: the first of the chain that the reader gives.
    const read = await readTimeStamp(o.timeStamp, { issuerJwt: issuerJwtOf(vector), anchors: o.timeStampAnchors, now: o.now });
    if (read.ok !== true) throw new Error('the stamp of the vector is read');
    const unit = read.certificates[0]!;
    const issuer = o.timeStampAnchors[0]!;
    const withAnchors = async (anchors: unknown[]) => checkReceipt(receiptOf(vector), { ...receiptOptions(vector), timeStampAnchors: anchors as Uint8Array[] });
    // Both entries read: the issuer's revocation list is read for the unit, in either order.
    for (const anchors of [[issuer, unit], [unit, issuer]]) expect(shape(await withAnchors(anchors))).toEqual(shape(clean));
    // The unit alone, every entry read: the list's own status of that service is its revocation, so the stamp is relied on.
    const alone = await withAnchors([unit]);
    expect(alone.steps.find((s) => s.id === 'timestamp')).toMatchObject({ ok: true });
    // The unit with an entry that cannot be read: that entry may be the issuer. The stamp is not relied on, and the
    // receipt is not valid, in either order.
    for (const [name, entry] of UNREADABLE(issuer)) {
      for (const anchors of [[entry, unit], [unit, entry]]) {
        const r = await withAnchors(anchors);
        expect(r.steps.find((s) => s.id === 'timestamp'), name).toMatchObject({ ok: null, code: 'stamp_not_checked' });
        expect(r.verdict, name).not.toBe('valid');
        const stamp = await readTimeStamp(o.timeStamp, { issuerJwt: issuerJwtOf(vector), anchors: anchors as Uint8Array[], now: o.now });
        expect([stamp.ok, stamp.ok === null ? stamp.code : ''], name).toEqual([null, 'stamp_not_checked']);
      }
      // With the issuer read as well, the unreadable entry changes nothing: the chain ends at the issuer.
      expect(shape(await withAnchors([entry, issuer, unit])), name).toEqual(shape(clean));
    }
  });
});

describe('the strict twin for a caller\'s start-up (anchorsOf); a thing that is no list', () => {
  const good = () => receiptOptions().trustAnchors[0]!;
  it('the certificates of a good list, read; the package gives it at its root', () => {
    const read = anchorsOf([good(), receiptOptions().timeStampAnchors[0]!], 'trustAnchors');
    expect(read).toHaveLength(2);
    expect(read.map((c) => typeof c.subject)).toEqual(['object', 'object']);
    expect(anchorsOf([], 'trustAnchors')).toEqual([]);
    expect(checker.anchorsOf).toBe(anchorsOf);
  });
  it('a TypeError that names the entry that is no certificate', () => {
    for (const [name, entry] of UNREADABLE(good())) {
      expect(() => anchorsOf([good(), entry], 'trustAnchors'), name).toThrow(new TypeError('trustAnchors[1] is a certificate that the checker itself holds: these bytes are no certificate'));
      expect(() => anchorsOf([entry, good()], 'timeStampAnchors'), name).toThrow(new TypeError('timeStampAnchors[0] is a certificate that the checker itself holds: these bytes are no certificate'));
      expect(anchorsRead([entry, good(), entry], 'anchors').map((c) => c === null), name).toEqual([true, false, true]);
    }
    for (const entry of [7, null, {}, [0x30, 0x00]]) expect(() => anchorsOf([entry], 'anchors'), String(entry)).toThrow(new TypeError(noCertificate('anchors[0]')));
  });
  it('a thing that is no list is the caller\'s fault, for the twin and for every check; no list given is an empty list', async () => {
    const o = receiptOptions();
    const x5c = (decodeJws(issuerJwtOf(stamped)).header as { x5c: string[] }).x5c;
    for (const list of [good(), 'a text', 7, {}, { 0: good(), length: 1 }, new Set([good()])]) {
      const given = list as unknown as Uint8Array[];
      expect(() => anchorsRead(list, 'trustAnchors'), String(list)).toThrow(NO_LIST('trustAnchors'));
      expect(() => anchorsOf(list, 'trustAnchors'), String(list)).toThrow(NO_LIST('trustAnchors'));
      await expect(checkReceipt(receiptOf(stamped), { ...o, trustAnchors: given }), String(list)).rejects.toThrow(NO_LIST('trustAnchors'));
      await expect(checkKey(keyOf(goodKey), { ...keyOptions(), trustAnchors: given, trustAnchorFacts: undefined }), String(list)).rejects.toThrow(NO_LIST('trustAnchors'));
      await expect(keySealOf(keyOf(goodKey), { ...keyOptions(), trustAnchors: given }), String(list)).rejects.toThrow(NO_LIST('trustAnchors'));
      await expect(checkSignerNow(x5c, { ...o, trustAnchors: given }), String(list)).rejects.toThrow(NO_LIST('trustAnchors'));
      // A check names the option as its caller wrote it; the time-stamp reader alone names its own.
      await expect(checkReceipt(receiptOf(stamped), { ...o, timeStampAnchors: given }), String(list)).rejects.toThrow(NO_LIST('timeStampAnchors'));
      await expect(readTimeStamp(o.timeStamp, { issuerJwt: issuerJwtOf(stamped), anchors: given, now: o.now }), String(list)).rejects.toThrow(NO_LIST('anchors'));
    }
    for (const none of [undefined, null]) {
      expect(anchorsRead(none, 'trustAnchors')).toEqual([]);
      expect(() => anchorsOf(none, 'trustAnchors')).toThrow(NO_LIST('trustAnchors'));
      expect((await checkReceipt(receiptOf(stamped), { ...o, trustAnchors: none as never })).verdict).toBe('unknown_issuer');
    }
  });
  it('the issuer list rests on ONE certificate: with it unreadable the call is the caller\'s fault, in the same words', async () => {
    for (const bytes of [good().slice(0, 40), new Uint8Array([1, 2, 3, 4]), new Uint8Array([0x30, 0x00]), new Uint8Array([])]) {
      await expect(readIssuerList('a.b.c', { anchor: bytes })).rejects.toThrow(new TypeError('anchor is a certificate that the checker itself holds: these bytes are no certificate'));
    }
  });
});

describe('the time-stamp reader: an option that is not in its form is the caller\'s fault', () => {
  const o = receiptOptions();
  const opts = { issuerJwt: issuerJwtOf(stamped), anchors: o.timeStampAnchors, now: o.now };
  it('a reply that is no bytes', async () => {
    for (const reply of [-1, 7, 'a text', Buffer.from(o.timeStamp).toString('base64'), {}, [1, 2, 3], null, undefined]) {
      await expect(readTimeStamp(reply as never, opts), String(reply)).rejects.toThrow(new TypeError('the time-stamp reply (a check\'s option timeStamp) is bytes (DER)'));
    }
    await expect(checkReceipt(receiptOf(stamped), { ...o, timeStamp: -1 as never })).rejects.toThrow(TypeError);
    await expect(checkReceipt(receiptOf(stamped), { ...o, timeStamp: Buffer.from(o.timeStamp).toString('base64') as never })).rejects.toThrow(TypeError);
    // Bytes in an ArrayBuffer are bytes.
    expect((await readTimeStamp(o.timeStamp.buffer.slice(o.timeStamp.byteOffset, o.timeStamp.byteOffset + o.timeStamp.byteLength) as never, opts)).ok).toBe(true);
  });
  it('a `now` that is no Date with a time', async () => {
    for (const now of [o.now.getTime(), o.now.toISOString(), new Date(Number.NaN), {}, null]) {
      await expect(readTimeStamp(o.timeStamp, { ...opts, now: now as never }), String(now)).rejects.toThrow(new TypeError('now is a Date that holds a time; leave it out for the clock'));
    }
  });
  it('a stamp that cannot be read: the reader\'s own words, never the engine\'s', async () => {
    // A reply that is granted and whose token lacks its parts.
    for (const bytes of [[0x30, 0x00], [0x30, 0x03, 0x30, 0x01, 0x00], [0x30, 0x05, 0x30, 0x03, 0x02, 0x01, 0x00]]) {
      const r = await readTimeStamp(new Uint8Array(bytes), opts);
      expect(r.ok, bytes.join(' ')).toBe(false);
      if (r.ok === false) expect(r.detail, bytes.join(' ')).not.toMatch(/Cannot read|undefined|is not a function|is not iterable/);
    }
  });
});

describe('the readers of certificates and revocation lists: bytes only, and a RangeError for what they do not read', () => {
  // Bytes that lack a part that the form needs. Each made the reader read a part that was not there.
  const LACKING: Array<[string, number[]]> = [
    ['a certificate with no part in it', [0x30, 0x00]],
    ['a certificate whose first part is empty', [0x30, 0x02, 0x30, 0x00]],
    ['a certificate with one part of three', [0x30, 0x05, 0x30, 0x03, 0x02, 0x01, 0x01]],
    ['a first part with a version and nothing more', [0x30, 0x07, 0x30, 0x05, 0xa0, 0x03, 0x02, 0x01, 0x02]],
    ['a first part of numbers only', [0x30, 0x0b, 0x30, 0x09, 0x02, 0x01, 0x01, 0x02, 0x01, 0x01, 0x02, 0x01, 0x01]],
  ];
  const good = () => receiptOptions().trustAnchors[0]!;
  it('the certificate reader', () => {
    for (const [name, bytes] of LACKING) expect(() => parseCertificate(new Uint8Array(bytes)), name).toThrow(RangeError);
    for (const bytes of [[], [0x30], [0x31, 0x00], [0x30, 0x81], [0x30, 0x01, 0x00, 0x00]]) expect(() => parseCertificate(new Uint8Array(bytes)), bytes.join(' ')).toThrow(RangeError);
  });
  it('a RangeError of a reader keeps its own words; a part that is not there has one wording', () => {
    expect(() => parseCertificate(new Uint8Array([0x31, 0x00]))).toThrow(new RangeError('X.509: not one certificate'));
    expect(() => parseCertificate(new Uint8Array([0x30]))).toThrow(new RangeError('DER: truncated header'));
    expect(() => parseCrl(new Uint8Array([0x31, 0x00]))).toThrow(new RangeError('CRL: not one CRL'));
    // Three parts, of which the first holds nothing: the reader looks for a part that is not there.
    const empty = new Uint8Array([0x30, 0x06, 0x30, 0x00, 0x30, 0x00, 0x03, 0x00]);
    expect(() => parseCertificate(empty)).toThrow(new RangeError('DER: a part that the form needs is not there'));
    expect(() => parseCrl(empty)).toThrow(new RangeError('DER: a part that the form needs is not there'));
    // Fewer parts than three, or more: not the form of a certificate or of a list.
    for (const [name, bytes] of LACKING.slice(0, 2)) {
      expect(() => parseCertificate(new Uint8Array(bytes)), name).toThrow(new RangeError('X.509: a certificate is three parts'));
      expect(() => parseCrl(new Uint8Array(bytes)), name).toThrow(new RangeError('CRL: a list is three parts'));
    }
    // The reader of a signature alone is as it was.
    expect(() => rawEcdsa(new Uint8Array([0x30, 0x00]), 32)).toThrow(new RangeError('DER: a part that the form needs is not there'));
  });
  it('the revocation list reader', () => {
    for (const [name, bytes] of LACKING) expect(() => parseCrl(new Uint8Array(bytes)), name).toThrow(RangeError);
    for (const bytes of [[], [0x30], [0x31, 0x00], [0x30, 0x81]]) expect(() => parseCrl(new Uint8Array(bytes)), bytes.join(' ')).toThrow(RangeError);
  });
  it('bytes only: a reader makes no bytes from a number, a text or an object with a length', () => {
    const start = performance.now();
    for (const given of [7, -1, 'a text', {}, { length: 400_000_000 }, [0x30, 0x00], null, undefined, true]) {
      expect(() => parseCertificate(given as never), String(given)).toThrow(new RangeError('DER: not bytes'));
      expect(() => parseCrl(given as never), String(given)).toThrow(new RangeError('DER: not bytes'));
    }
    expect(performance.now() - start).toBeLessThan(1000);
    // Bytes in another form are bytes: an ArrayBuffer, a view of another kind over the same bytes.
    const der = good();
    const buffer = der.buffer.slice(der.byteOffset, der.byteOffset + der.byteLength) as ArrayBuffer;
    expect(parseCertificate(buffer).subject).toEqual(parseCertificate(der).subject);
    expect(parseCertificate(new DataView(buffer) as never).subject).toEqual(parseCertificate(der).subject);
  });
  it('an OID of more than 64 bytes is not read, and that costs no time', () => {
    const oid = (n: number) => { const b = new Uint8Array(n).fill(0x81); b[n - 1] = 0x01; return b; };
    expect(typeof oidOf(oid(64), { start: 0, end: 64 })).toBe('string');
    expect(() => oidOf(oid(65), { start: 0, end: 65 })).toThrow(new RangeError('DER: an OID of more than 64 bytes is not read'));
    const start = performance.now();
    expect(() => oidOf(oid(1_000_000), { start: 0, end: 1_000_000 })).toThrow(RangeError);
    expect(performance.now() - start).toBeLessThan(200);
  });
  it('a time that is no date is not read as another day', () => {
    // The first time of the certificate (notBefore, a UTCTime of 13 characters), written anew.
    const der = good();
    const at = der.findIndex((x, i) => x === 0x17 && der[i + 1] === 0x0d);
    expect(at).toBeGreaterThan(0);
    const withTime = (text: string): Uint8Array => { const copy = Uint8Array.from(der); copy.set(new TextEncoder().encode(text), at + 2); return copy; };
    const notBeforeOf = (text: string): string => (parseCertificate(withTime(text)).notBefore as Date).toISOString();
    expect(notBeforeOf('260228235959Z')).toBe('2026-02-28T23:59:59.000Z');
    expect(notBeforeOf('240229000000Z')).toBe('2024-02-29T00:00:00.000Z');
    for (const text of ['260230000000Z', '250229000000Z', '261301000000Z', '260001000000Z', '260100000000Z', '260132000000Z', '260101250000Z', '260101006000Z', '260101000060Z']) {
      expect(() => parseCertificate(withTime(text)), text).toThrow(new RangeError('X.509: a time that is no date'));
    }
  });
});
