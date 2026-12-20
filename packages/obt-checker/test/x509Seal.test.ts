/**
 * The reader of certificates on what "a seal certificate is a seal" needs (Part 3 OBT-RCP-10-08): an OID has one text
 * and one form, an extension is in a certificate once, and the certificate policies and the extended key usage are
 * read as what they are. The certificates are the EXAMPLE fixtures with their extensions written again by this test
 * (their signature then no longer holds: the reader does not read it).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { oidOf, parseCertificate, parseCrl } from '../src/x509.mjs';

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), '../fixtures');
const bytes = (name: string): Uint8Array => new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)));
const oid = (hex: string): string => { const b = Uint8Array.from(Buffer.from(hex, 'hex')); return oidOf(b, { start: 0, end: b.length }); };

// ---- a small DER reader and writer of this test's own ----
interface Tlv { tag: number; content: Uint8Array; whole: Uint8Array }
function read(b: Uint8Array, at: number): Tlv & { next: number } {
  let len = b[at + 1]!; let start = at + 2;
  if (len & 0x80) { const n = len & 0x7f; len = 0; for (let i = 0; i < n; i += 1) len = len * 256 + b[start + i]!; start += n; }
  return { tag: b[at]!, content: b.subarray(start, start + len), whole: b.subarray(at, start + len), next: start + len };
}
const parts = (b: Uint8Array): Tlv[] => { const out: Tlv[] = []; for (let at = 0; at < b.length;) { const t = read(b, at); out.push(t); at = t.next; } return out; };
function write(tag: number, content: Uint8Array): Uint8Array {
  const n = content.length;
  const len = n < 0x80 ? [n] : n < 0x100 ? [0x81, n] : [0x82, n >> 8, n & 0xff];
  return Uint8Array.from([tag, ...len, ...content]);
}
const cat = (...xs: Uint8Array[]): Uint8Array => Uint8Array.from(xs.flatMap((x) => [...x]));
const hexOf = (b: Uint8Array): string => Buffer.from(b).toString('hex');
/** The certificate with its list of extensions changed: `change` gets each extension (its whole TLV) and gives the new list. */
function withExtensions(der: Uint8Array, change: (extensions: Uint8Array[]) => Uint8Array[]): Uint8Array {
  const [tbs, alg, sig] = parts(read(der, 0).content) as [Tlv, Tlv, Tlv];
  const fields = parts(tbs.content);
  const ext = fields[fields.length - 1]!;
  expect(ext.tag).toBe(0xa3);
  const list = parts(read(ext.content, 0).content).map((e) => e.whole);
  const again = write(0xa3, write(0x30, cat(...change(list))));
  return write(0x30, cat(write(0x30, cat(...fields.slice(0, -1).map((f) => f.whole), again)), alg.whole, sig.whole));
}
const EKU = '0603551d25'; const POLICIES = '0603551d20'; // the OIDs 2.5.29.37 and 2.5.29.32, as they stand in an extension
const isExt = (e: Uint8Array, id: string): boolean => hexOf(e).includes(id);
/** An extension of the extended key usage, or of the certificate policies, with this value. */
const ext = (id: string, value: Uint8Array): Uint8Array => write(0x30, cat(Uint8Array.from(Buffer.from(id, 'hex')), write(0x04, value)));
const oidTlv = (hex: string): Uint8Array => write(0x06, Uint8Array.from(Buffer.from(hex, 'hex')));
const SERVER_AUTH = '2b06010505070301'; const DOCUMENT_SIGNING = '2b06010505070324';
const hex = (h: string): Uint8Array => Uint8Array.from(Buffer.from(h, 'hex'));
/** The CRL with its extensions (crlExtensions [0], the signed list's last part) changed, as withExtensions does. */
function withCrlExtensions(der: Uint8Array, change: (extensions: Uint8Array[]) => Uint8Array[]): Uint8Array {
  const [tbs, alg, sig] = parts(read(der, 0).content) as [Tlv, Tlv, Tlv];
  const fields = parts(tbs.content);
  const ext = fields[fields.length - 1]!;
  expect(ext.tag).toBe(0xa0);
  const again = write(0xa0, write(0x30, cat(...change(parts(read(ext.content, 0).content).map((e) => e.whole)))));
  return write(0x30, cat(write(0x30, cat(...fields.slice(0, -1).map((f) => f.whole), again)), alg.whole, sig.whole));
}
/** The CRL with the extensions of its first entry changed (revokedCertificates: the signed list's last SEQUENCE). */
function withEntryExtensions(der: Uint8Array, change: (extensions: Uint8Array[]) => Uint8Array[]): Uint8Array {
  const [tbs, alg, sig] = parts(read(der, 0).content) as [Tlv, Tlv, Tlv];
  const fields = parts(tbs.content);
  const at = fields.map((f) => f.tag).lastIndexOf(0x30);
  const [first, ...rest] = parts(fields[at]!.content);
  const [serial, when, exts] = parts(first!.content) as [Tlv, Tlv, Tlv];
  const entry = write(0x30, cat(serial.whole, when.whole, write(0x30, cat(...change(parts(exts.content).map((e) => e.whole))))));
  const revoked = write(0x30, cat(entry, ...rest.map((e) => e.whole)));
  return write(0x30, cat(write(0x30, cat(...fields.slice(0, at).map((f) => f.whole), revoked, ...fields.slice(at + 1).map((f) => f.whole))), alg.whole, sig.whole));
}

describe('🔒 an OID has one text and one form (X.690 8.19)', () => {
  it('the first two arcs are one sub-identifier, of one byte or more; each arc is read whole, of any size', () => {
    expect(oid('883701')).toBe('2.999.1'); // the example arc: 40 * 2 + 999 = 1079 = 0x88 0x37
    expect(oid('883702')).toBe('2.999.2');
    expect(oid('8837')).toBe('2.999');
    expect(oid('551d2000')).toBe('2.5.29.32.0');
    expect(oid('551d2500')).toBe('2.5.29.37.0');
    expect(oid(SERVER_AUTH)).toBe('1.3.6.1.5.5.7.3.1');
    expect(oid('2a864886f70d010101')).toBe('1.2.840.113549.1.1.1');
    expect(oid('00')).toBe('0.0'); expect(oid('27')).toBe('0.39'); expect(oid('28')).toBe('1.0'); expect(oid('4f')).toBe('1.39'); expect(oid('50')).toBe('2.0'); expect(oid('7f')).toBe('2.47'); expect(oid('8100')).toBe('2.48');
    // 2.25.<a UUID>: an arc of 39 digits. Two arcs that differ by one are two texts (a number of a program would round them to one).
    const arc = (n: bigint): string => { const seven: number[] = []; let v = n; do { seven.unshift(Number(v & 0x7fn)); v >>= 7n; } while (v > 0n); return Buffer.from(seven.map((x, i) => (i < seven.length - 1 ? x | 0x80 : x))).toString('hex'); };
    const uuid = 0x123e4567e89b12d3a456426614174000n;
    expect(oid(`69${arc(uuid)}`)).toBe(`2.25.${uuid}`);
    expect(oid(`69${arc(2n ** 53n)}`)).toBe('2.25.9007199254740992');
    expect(oid(`69${arc(2n ** 53n + 1n)}`)).toBe('2.25.9007199254740993');
  });
  it('bytes that are no OID in its one form are refused: a sub-identifier that starts with 0x80, one that does not end, no bytes', () => {
    for (const bad of ['', '80883701', '88378001', '2b0601040180868d1f0101', '88', '2b80', '883780']) expect(() => oid(bad), bad).toThrow(RangeError);
    // The same policy with a zero byte before its last arc would else read as the text of the named policy.
    expect(() => oid('88378001')).toThrow(/shortest form/);
  });
});

describe('🔒 the extensions that say whether a certificate is a seal', () => {
  it('the example certificates: the policies and the extended key usage as the maker wrote them', () => {
    const seal = parseCertificate(bytes('example-root.der'));
    expect(seal.policies).toBeNull(); // the authority's own certificate names none
    const web = parseCertificate(bytes('seal-server-auth.der'));
    expect([web.policies, web.extKeyUsage]).toEqual([['2.999.1'], ['1.3.6.1.5.5.7.3.1']]);
  });
  it('an extension twice is no certificate (RFC 5280 4.2): the last one would else be read', () => {
    const web = bytes('seal-server-auth.der');
    const harmless = ext(EKU, write(0x30, oidTlv(DOCUMENT_SIGNING)));
    // The reader's own answer for the same extension once, in the place of the website's: it reads the harmless purpose.
    expect(parseCertificate(withExtensions(web, (list) => list.map((e) => (isExt(e, EKU) ? harmless : e)))).extKeyUsage).toEqual(['1.3.6.1.5.5.7.3.36']);
    expect(() => parseCertificate(withExtensions(web, (list) => [...list, harmless]))).toThrow(/an extension twice/);
    const otherPolicy = ext(POLICIES, write(0x30, write(0x30, oidTlv('883701'))));
    expect(() => parseCertificate(withExtensions(web, (list) => [otherPolicy, ...list]))).toThrow(/an extension twice/);
    expect(() => parseCertificate(withExtensions(web, (list) => [...list, list[0]!]))).toThrow(/an extension twice/);
  });
  it('an extended key usage whose member is no OID, and certificate policies in another form, are no certificate', () => {
    const web = bytes('seal-server-auth.der');
    const swap = (id: string, value: Uint8Array) => withExtensions(web, (list) => list.map((e) => (isExt(e, id) ? ext(id, value) : e)));
    // A purpose wrapped in a SEQUENCE would else read as some other OID, and "serverAuth" would not be found.
    expect(() => parseCertificate(swap(EKU, write(0x30, write(0x30, oidTlv(SERVER_AUTH)))))).toThrow(/bad extKeyUsage/);
    expect(() => parseCertificate(swap(EKU, oidTlv(SERVER_AUTH)))).toThrow(/bad extKeyUsage/);
    expect(parseCertificate(swap(EKU, write(0x30, cat(oidTlv(DOCUMENT_SIGNING), oidTlv(SERVER_AUTH))))).extKeyUsage).toEqual(['1.3.6.1.5.5.7.3.36', '1.3.6.1.5.5.7.3.1']);
    expect(parseCertificate(swap(EKU, write(0x30, new Uint8Array(0)))).extKeyUsage).toEqual([]);
    expect(() => parseCertificate(swap(POLICIES, write(0x30, oidTlv('883701'))))).toThrow(/bad certificatePolicies/); // the OID with no PolicyInformation around it
    expect(() => parseCertificate(swap(POLICIES, oidTlv('883701')))).toThrow(/bad certificatePolicies/);
    expect(() => parseCertificate(swap(POLICIES, write(0x30, write(0x30, write(0x0c, Uint8Array.from([0x78]))))))).toThrow(/bad certificatePolicies/);
    expect(parseCertificate(swap(POLICIES, write(0x30, cat(write(0x30, oidTlv('883702')), write(0x30, cat(oidTlv('883701'), write(0x30, new Uint8Array(0)))))))).policies).toEqual(['2.999.2', '2.999.1']); // a policy with qualifiers
    expect(parseCertificate(swap(POLICIES, write(0x30, new Uint8Array(0)))).policies).toEqual([]);
    expect(() => parseCertificate(swap(POLICIES, write(0x30, write(0x30, oidTlv('88378001')))))).toThrow(RangeError);
  });
});

describe('🔒 a BOOLEAN is one byte, 0x00 or 0xFF, and an INTEGER holds a byte (X.690 8.2.1, 8.3.1, 11.1)', () => {
  const BASIC = '0603551d13'; // 2.5.29.19, as it stands in an extension
  const root = bytes('example-root.der');
  const withBasic = (value: Uint8Array, critical?: Uint8Array): Uint8Array => withExtensions(root, (list) => [
    ...list.filter((e) => !isExt(e, BASIC)),
    write(0x30, cat(Uint8Array.from(Buffer.from(BASIC, 'hex')), ...(critical ? [write(0x01, critical)] : []), write(0x04, value))),
  ]);
  it('the example root is a CA, and a basicConstraints written again in DER reads the same', () => {
    expect(parseCertificate(root).isCa).toBe(true);
    const again = parseCertificate(withBasic(write(0x30, cat(write(0x01, Uint8Array.from([0xff])), write(0x02, Uint8Array.from([0])))), Uint8Array.from([0xff])));
    expect(again.isCa).toBe(true);
    expect(again.pathLen).toBe(0);
  });
  it('a cA of no byte is refused: it would be read from the INTEGER\'s tag after it, as TRUE', () => {
    expect(() => parseCertificate(withBasic(write(0x30, cat(write(0x01, new Uint8Array(0)), write(0x02, Uint8Array.from([0]))))))).toThrow(RangeError);
  });
  it('a BOOLEAN of 0x01 or of two bytes is not DER: refused, in cA and in the critical flag', () => {
    expect(() => parseCertificate(withBasic(write(0x30, write(0x01, Uint8Array.from([0x01])))))).toThrow(RangeError);
    expect(() => parseCertificate(withBasic(write(0x30, write(0x01, Uint8Array.from([0xff, 0xff])))))).toThrow(RangeError);
    expect(() => parseCertificate(withBasic(write(0x30, write(0x01, Uint8Array.from([0xff]))), new Uint8Array(0)))).toThrow(RangeError);
  });
  it('a pathLenConstraint of no byte is refused', () => {
    expect(() => parseCertificate(withBasic(write(0x30, cat(write(0x01, Uint8Array.from([0xff])), write(0x02, new Uint8Array(0))))))).toThrow(RangeError);
  });
});

describe('🔴 a BOOLEAN DEFAULT FALSE written as FALSE reads as FALSE, in a certificate and in a CRL, as the common X.509 readers read it (OBT-RCP-10-04)', () => {
  // DER leaves a default value out (X.690 11.5), but Go's crypto/x509 takes a written FALSE (crypto/x509/parser.go);
  // the authority signs those bytes, so reading it changes no certificate or CRL. A BOOLEAN that is not one byte, 0x00
  // or 0xFF, stays refused.
  const BASIC = '0603551d13'; const IDP = '0603551d1c'; // 2.5.29.19 and 2.5.29.28, as they stand in an extension
  const UNKNOWN = '0603883703'; // 2.999.3, an extension no reader applies
  const TRUE = Uint8Array.from([0xff]); const FALSE = Uint8Array.from([0x00]); const ONE = Uint8Array.from([0x01]);
  const NOT_ONE_BYTE = /a BOOLEAN that is not one byte, 0x00 or 0xFF/;
  const root = bytes('example-root.der');
  const withBasic = (value: Uint8Array, critical?: Uint8Array): Uint8Array => withExtensions(root, (list) => [
    ...list.filter((e) => !isExt(e, BASIC)),
    write(0x30, cat(hex(BASIC), ...(critical ? [write(0x01, critical)] : []), write(0x04, value))),
  ]);
  const withUnknown = (critical: Uint8Array): Uint8Array => withExtensions(root, (list) => [...list, write(0x30, cat(hex(UNKNOWN), write(0x01, critical), write(0x04, write(0x05, new Uint8Array(0)))))]);
  const URI = 'http://crl.example/a.crl';
  /** The example CRL with an issuing distribution point of the one URI and these scope parts, marked `critical`. */
  const withIdp = (scope: Uint8Array[], critical: Uint8Array = TRUE): Uint8Array => withCrlExtensions(bytes('crl-idp-own.der'), (list) => [
    ...list.filter((e) => !isExt(e, IDP)),
    write(0x30, cat(hex(IDP), write(0x01, critical), write(0x04, write(0x30, cat(write(0xa0, write(0xa0, write(0x86, new Uint8Array(Buffer.from(URI))))), ...scope))))),
  ]);
  const scoped = (scope: Uint8Array[], critical?: Uint8Array) => { const c = parseCrl(withIdp(scope, critical)); return { idp: c.idp, unknownCritical: c.unknownCritical }; };
  const NO_SCOPE = { idp: { uris: [URI], onlyUser: false, onlyCa: false, unsupported: false }, unknownCritical: [] };

  it('a certificate: cA and the critical flag read as written; left out, FALSE; a BOOLEAN of 0x01 is refused', () => {
    expect(parseCertificate(withBasic(write(0x30, write(0x01, TRUE)), TRUE)).isCa).toBe(true);
    expect(parseCertificate(withBasic(write(0x30, new Uint8Array(0)))).isCa).toBe(false);
    expect(parseCertificate(withBasic(write(0x30, write(0x01, FALSE)))).isCa).toBe(false);
    expect(parseCertificate(withBasic(write(0x30, write(0x01, TRUE)), FALSE)).isCa).toBe(true);
    expect(parseCertificate(withUnknown(TRUE)).unknownCritical).toEqual(['2.999.3']);
    expect(parseCertificate(withUnknown(FALSE)).unknownCritical).toEqual([]);
    expect(() => parseCertificate(withBasic(write(0x30, write(0x01, ONE))))).toThrow(NOT_ONE_BYTE);
    expect(() => parseCertificate(withUnknown(ONE))).toThrow(NOT_ONE_BYTE);
  });

  it('a CRL: its scope from TRUE, FALSE or a part left out', () => {
    expect(scoped([])).toEqual(NO_SCOPE);
    expect(scoped([write(0x81, TRUE)])).toEqual({ idp: { uris: [URI], onlyUser: true, onlyCa: false, unsupported: false }, unknownCritical: [] });
    expect(scoped([write(0x82, TRUE)])).toEqual({ idp: { uris: [URI], onlyUser: false, onlyCa: true, unsupported: false }, unknownCritical: [] });
    // An indirect CRL [4], or one of attribute certificates [5]: a scope this reader does not apply, so the CRL is not
    // used.
    for (const tag of [0x84, 0x85]) {
      expect(scoped([write(tag, TRUE)]), String(tag)).toEqual({ idp: { uris: [URI], onlyUser: false, onlyCa: false, unsupported: true }, unknownCritical: ['2.5.29.28'] });
    }
    // Each of the four written as FALSE is the part left out.
    for (const tag of [0x81, 0x82, 0x84, 0x85]) expect(scoped([write(tag, FALSE)]), String(tag)).toEqual(NO_SCOPE);
    // The extension's critical flag written as FALSE: an issuing distribution point that is not critical, read the same.
    expect(scoped([write(0x81, TRUE)], FALSE)).toEqual({ idp: { uris: [URI], onlyUser: true, onlyCa: false, unsupported: false }, unknownCritical: [] });
    for (const tag of [0x81, 0x82, 0x84, 0x85]) expect(() => parseCrl(withIdp([write(tag, ONE)])), String(tag)).toThrow(NOT_ONE_BYTE);
  });
});

describe('🔴 an extension is an OID, TRUE when it is critical, and an OCTET STRING: any other shape is not DER, refused (RFC 5280 4.1)', () => {
  const UNKNOWN = '0603883703'; // 2.999.3, an extension no reader applies, as it stands in an extension
  const REASON = '0603551d15'; // 2.5.29.21, a CRL entry's reason code
  const SHAPE = /an extension is not an OID, TRUE when it is critical, and an OCTET STRING/;
  const VALUE = write(0x04, write(0x05, new Uint8Array(0))); // an OCTET STRING that holds a NULL
  const TRUE = write(0x01, Uint8Array.from([0xff]));
  const certWith = (extension: Uint8Array): Uint8Array => withExtensions(bytes('example-root.der'), (list) => [...list, extension]);
  const crlWith = (extension: Uint8Array): Uint8Array => withCrlExtensions(bytes('crl-idp-own.der'), (list) => [...list, extension]);
  // Each was read before: as an extension that is not critical (the first three), as one whose OID is the INTEGER's
  // bytes, as a SEQUENCE.
  const notDer: Array<[string, Uint8Array]> = [
    ['an INTEGER in the place of the critical flag', write(0x30, cat(hex(UNKNOWN), write(0x02, Uint8Array.from([0xff])), VALUE))],
    ['an OCTET STRING between the OID and the value', write(0x30, cat(hex(UNKNOWN), write(0x04, Uint8Array.from([0xff])), VALUE))],
    ['a fourth part after the value', write(0x30, cat(hex(UNKNOWN), TRUE, VALUE, VALUE))],
    ['an INTEGER in the place of the OID', write(0x30, cat(write(0x02, hex(UNKNOWN).subarray(2)), VALUE))],
    ['a SET in the place of the SEQUENCE', write(0x31, cat(hex(UNKNOWN), TRUE, VALUE))],
  ];
  // Refused before too, now in the same words.
  const short: Array<[string, Uint8Array]> = [['the OID alone', write(0x30, hex(UNKNOWN))], ['an empty SEQUENCE', write(0x30, new Uint8Array(0))]];

  it('a certificate: the two DER shapes read; every other shape is refused', () => {
    expect(parseCertificate(certWith(write(0x30, cat(hex(UNKNOWN), VALUE)))).unknownCritical).toEqual([]);
    expect(parseCertificate(certWith(write(0x30, cat(hex(UNKNOWN), TRUE, VALUE)))).unknownCritical).toEqual(['2.999.3']);
    for (const [what, extension] of [...notDer, ...short]) expect(() => parseCertificate(certWith(extension)), what).toThrow(SHAPE);
    expect(() => parseCertificate(certWith(write(0x30, cat(hex(UNKNOWN), TRUE, write(0x02, Uint8Array.from([1]))))))).toThrow(/X.509: an extension value is not an OCTET STRING/);
  });

  it('a CRL: the same, in its own extensions and in an entry\'s', () => {
    expect(parseCrl(crlWith(write(0x30, cat(hex(UNKNOWN), VALUE)))).unknownCritical).toEqual([]);
    expect(parseCrl(crlWith(write(0x30, cat(hex(UNKNOWN), TRUE, VALUE)))).unknownCritical).toEqual(['2.999.3']);
    for (const [what, extension] of [...notDer, ...short]) expect(() => parseCrl(crlWith(extension)), what).toThrow(SHAPE);
    expect(() => parseCrl(crlWith(write(0x30, cat(hex(UNKNOWN), TRUE, write(0x02, Uint8Array.from([1]))))))).toThrow(/CRL: an extension value is not an OCTET STRING/);
    // An entry's reason code (keyCompromise, 1): read in DER; with an INTEGER as its critical flag, refused.
    const reason = (between: Uint8Array[]) => withEntryExtensions(bytes('crl-hold-then-compromise.der'), (list) => [
      ...list.filter((e) => !isExt(e, REASON)), write(0x30, cat(hex(REASON), ...between, write(0x04, write(0x0a, Uint8Array.from([1]))))),
    ]);
    expect([...parseCrl(reason([])).revoked.values()][0]!.reason).toBe(1);
    expect(() => parseCrl(reason([write(0x02, Uint8Array.from([0xff]))]))).toThrow(SHAPE);
  });
});
