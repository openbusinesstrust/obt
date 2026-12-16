/**
 * The checker reads what it reads in its one form (the cases below, by their number). Each case goes through the entry point a caller uses (checkReceipt, parseCertificate, parseCrl,
 * readTimeStamp); a document that must pass the signature step is signed again by a seal of the test (testSeal.mjs).
 *  5  a time stamp's signature is a SEQUENCE of two INTEGERs (as a time-stamp authority writes it, a length in a longer
 *     form and zero bytes before an integer are taken, as before: oneForm.test.ts);
 *  6  a name's value is read by its string type, exactly: no byte order mark dropped, no byte replaced;
 *  7  a CRL that lists one serial twice is not read;
 *  9  an x5c entry is the base64 of DER in its one text (no white space, its padding);
 * 10  a time that no calendar holds is never valid: the claim rules refuse it, and with no claim rules the answer is
 *     do_not_rely (the time step reads only whether now is between nbf and exp: twoLevels.test.ts);
 * 11  a time stamp's genTime is a real date (no month 13);
 * 12  a trust anchor with a critical extension this checker does not apply anchors nothing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { checkReceipt } from '../src/index.mjs';
import { parseCertificate, parseCrl, rawEcdsa, nameValue, base64Bytes } from '../src/x509.mjs';
import { readTimeStamp } from '../src/timestamp.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { readVectors, optionsOf, FIXTURES } from './vectorOptions.mjs';
import { makeSeal, der } from './testSeal.mjs';

type Options = Parameters<typeof checkReceipt>[1];
const bytes = (name: string): Uint8Array => new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)));
const text = (name: string): string => fs.readFileSync(path.join(FIXTURES, name), 'utf8');
const unB64u = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, 'base64url'));
const b64u = (b: Uint8Array | string): string => Buffer.from(b).toString('base64url');
const enc = new TextEncoder();
const codeOf = (r: Awaited<ReturnType<typeof checkReceipt>>, id: string) => r.steps.find((s) => s.id === id)?.code;
/** `bytes` with each `from` (the first match after `after`) put as `to`, of the same length. */
function swapped(b: Uint8Array, from: Uint8Array, to: Uint8Array): Uint8Array {
  expect(to.length).toBe(from.length);
  const at = Buffer.from(b).indexOf(Buffer.from(from));
  expect(at).toBeGreaterThanOrEqual(0);
  const out = Uint8Array.from(b);
  out.set(to, at);
  return out;
}

const vectors = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ receipt: string; time_stamp?: string; expect: { verdict: string } }> };
const plainVector = vectors.vectors.find((v) => v.receipt === 'receipt-valid.sd-jwt' && v.expect.verdict === 'valid' && v.time_stamp === undefined)!;
const base = (): Options & { now: Date } => optionsOf(plainVector, vectors.defaults, checkReceiptClaims) as Options & { now: Date };
const RECEIPT = text('receipt-valid.sd-jwt');
const [HEADER, PAYLOAD] = RECEIPT.split('~')[0]!.split('.') as [string, string];
const DISCLOSURES = RECEIPT.split('~').slice(1, -1);
const payloadText = new TextDecoder().decode(unB64u(PAYLOAD));
const payload = JSON.parse(payloadText) as { iss: string; exp: number; nbf: number; status: { status_list: { uri: string } } };
const headerIat = (JSON.parse(new TextDecoder().decode(unB64u(HEADER))) as { iat: number }).iat;

/** A seal of the test for this receipt's issuer, and options under which the receipt, signed by it, is valid. */
async function sealed(orgId = 'VATPT-000000000', pin = orgId) {
  const b = base();
  const seal = await makeSeal({ now: b.now, iss: payload.iss, orgId });
  const nowS = Math.floor(b.now.getTime() / 1000);
  const token = await seal.statusList({ uri: payload.status.status_list.uri, bits: 4, iat: nowS - 10, exp: nowS + 3000 });
  const options: Options = {
    ...b, ...seal.anchors, trustAnchorIssuers: [[pin]], trustAnchorPolicies: [{ [pin]: ['2.999.1'] }],
    revocationLists: [seal.crl], fetchCrl: undefined, fetchStatusList: async () => token,
  };
  const receipt = (payloadJson: string, x5c: string[] = seal.x5c) => seal.sign({ typ: 'dc+sd-jwt', alg: 'ES256', x5c, iat: headerIat }, b64u(enc.encode(payloadJson)))
    .then((jws: string) => `${jws}~${DISCLOSURES.map((d) => `${d}~`).join('')}`);
  return { seal, options, receipt };
}

describe('🔴 5. a time stamp\'s signature is a SEQUENCE of two INTEGERs', () => {
  const sig = Uint8Array.from(Buffer.from(`3044022014a9f1c9894c4767a198b34a354c6268c22e0651ac1daf69e09f585ee742e2e502201a7174dca06e7adedcaf38b01d8d8ec7b791b013a5fba7d79bda2bfb9b02b3fd`, 'hex'));
  it('the DER form reads as r || s', () => expect(rawEcdsa(sig, 32).length).toBe(64));
  it('another tag, a byte after it, a negative integer, a third integer: a RangeError; a padded integer or a long length: read', () => {
    const bad = (hex: string) => () => rawEcdsa(Uint8Array.from(Buffer.from(hex, 'hex')), 32);
    const r = '14a9f1c9894c4767a198b34a354c6268c22e0651ac1daf69e09f585ee742e2e5'; const s = '1a7174dca06e7adedcaf38b01d8d8ec7b791b013a5fba7d79bda2bfb9b02b3fd';
    expect(bad(`30440420${r}0220${s}`)).toThrow(RangeError); // r an OCTET STRING
    expect(bad(`3044022${'0'}${r}0c20${s}`)).toThrow(RangeError); // s a UTF8String
    expect(bad(`31440220${r}0220${s}`)).toThrow(RangeError); // a SET, not a SEQUENCE
    expect(bad(`30440220${r}0220${s}00`)).toThrow(RangeError); // a byte after the signature
    expect(bad(`3044022094a9f1c9894c4767a198b34a354c6268c22e0651ac1daf69e09f585ee742e2e50220${s}`)).toThrow(RangeError); // r negative
    expect(bad(`30460220${r}0220${s}020100`)).toThrow(RangeError); // three integers
    // As a time-stamp authority may write it (the ruling that oneForm.test.ts holds): the same r || s.
    const read = (hex: string) => Buffer.from(rawEcdsa(Uint8Array.from(Buffer.from(hex, 'hex')), 32)).toString('hex');
    expect(read(`3045022100${r}0220${s}`)).toBe(r + s); // r with a zero it does not need
    expect(read(`30814402 20${r}0220${s}`.replace(/ /g, ''))).toBe(r + s); // a long length for 68 bytes
  });
  it('a time stamp whose signature is the same numbers in other bytes: the stamp is not taken', async () => {
    const tsr = bytes('stamp-valid.tsr');
    // The signature is the token's last field: an OCTET STRING that holds SEQUENCE { r, s }. Its length moves with each
    // new key of the fixtures (an integer may take a zero byte, or need one byte less), so it is found, never assumed.
    const sigAt = Array.from({ length: 12 }, (_, i) => 62 + i).map((n) => tsr.length - n - 2).find((at) =>
      tsr[at] === 0x04 && tsr[at + 1] === tsr.length - at - 2 && tsr[at + 2] === 0x30 && tsr[at + 3] === tsr.length - at - 4 && tsr[at + 4] === 0x02);
    expect(sigAt).toBeDefined();
    const retagged = Uint8Array.from(tsr);
    retagged[sigAt! + 4] = 0x04; // r: an OCTET STRING of the same bytes
    const stamped = (stamp: Uint8Array) => ({ ...base(), timeStamp: stamp, timeStampAnchors: [bytes('example-tsa-root.der')] });
    expect(codeOf(await checkReceipt(RECEIPT, stamped(tsr)), 'timestamp')).toBe('ok');
    const r = await checkReceipt(RECEIPT, stamped(retagged));
    expect(codeOf(r, 'timestamp')).not.toBe('ok');
    expect(r.complete).toBe(false);
  });
});

describe('🔴 6. a name\'s value is read by its string type, exactly', () => {
  const sealCertOf = async (orgId = 'VATPT-000000000') => {
    const seal = await makeSeal({ now: base().now, iss: payload.iss, orgId });
    return new Uint8Array(Buffer.from(seal.x5c[0]!, 'base64'));
  };
  const orgIdOf = (der_: Uint8Array) => nameValue(parseCertificate(der_).subject, 'organizationIdentifier');
  it('UTF8String as UTF-8: the value as it is', async () => expect(orgIdOf(await sealCertOf())).toBe('VATPT-000000000'));
  it('a byte order mark is kept, never dropped: the value is not the pin', async () => {
    const der_ = swapped(await sealCertOf(), enc.encode('VAT'), Uint8Array.from([0xef, 0xbb, 0xbf]));
    expect(orgIdOf(der_)).toBe('﻿PT-000000000');
  });
  it('bytes that are not UTF-8, a value that is no string type, a byte past ASCII in a PrintableString: no value', async () => {
    const cert = await sealCertOf();
    expect(orgIdOf(swapped(cert, enc.encode('VAT'), Uint8Array.from([0x56, 0xff, 0x54])))).toBeNull();
    expect(orgIdOf(swapped(cert, Uint8Array.from([0x0c, 0x0f, ...enc.encode('VATPT')]), Uint8Array.from([0x04, 0x0f, ...enc.encode('VATPT')])))).toBeNull();
    expect(orgIdOf(swapped(cert, Uint8Array.from([0x0c, 0x0f, ...enc.encode('VATPT')]), Uint8Array.from([0x13, 0x0f, 0xef, ...enc.encode('ATPT')])))).toBeNull();
    expect(orgIdOf(swapped(cert, Uint8Array.from([0x0c, 0x0f, ...enc.encode('VATPT')]), Uint8Array.from([0x13, 0x0f, ...enc.encode('VATPT')])))).toBe('VATPT-000000000');
  });
  it('a seal whose organizationIdentifier starts with a byte order mark is not the listed issuer', async () => {
    const { options, receipt } = await sealed('﻿VATPT-000000000', 'VATPT-000000000');
    const r = await checkReceipt(await receipt(payloadText), options);
    // Read with the mark, the seal is not the listed issuer, and the receipt's iss_reg_id is not its organizationIdentifier.
    expect(codeOf(r, 'header')).toBe('unknown_issuer');
    expect(r.verdict).not.toBe('valid');
    const plain = await sealed();
    expect((await checkReceipt(await plain.receipt(payloadText), plain.options)).verdict).toBe('valid');
  });
});

describe('🔴 7. a CRL that lists one serial twice is not read', () => {
  // The test's own DER reader: one TLV, its content and its end.
  const read = (b: Uint8Array, at: number) => {
    let len = b[at + 1]!; let start = at + 2;
    if (len & 0x80) { const n = len & 0x7f; len = 0; for (let i = 0; i < n; i += 1) len = len * 256 + b[start + i]!; start += n; }
    return { content: b.subarray(start, start + len), whole: b.subarray(at, start + len), next: start + len };
  };
  const parts = (b: Uint8Array) => { const out = []; for (let at = 0; at < b.length;) { const t = read(b, at); out.push(t); at = t.next; } return out; };
  const withEntries = (crl: Uint8Array, entries: Uint8Array[]) => {
    const [tbs, alg, sig] = parts(read(crl, 0).content);
    return der(0x30, der(0x30, tbs!.content, der(0x30, ...entries)), alg!.whole, sig!.whole);
  };
  const entry = (serial: number) => der(0x30, der(0x02, Uint8Array.from([serial])), der(0x17, enc.encode('270101000000Z')));
  it('one entry for each serial: read; one serial twice: a RangeError', async () => {
    const seal = await makeSeal({ now: base().now, iss: payload.iss });
    expect(parseCrl(withEntries(seal.crl, [entry(5), entry(6)])).revoked.size).toBe(2);
    expect(() => parseCrl(withEntries(seal.crl, [entry(5), entry(6), entry(5)]))).toThrow(/listed twice/);
  });
});

describe('🔴 9. an x5c entry is the base64 of DER in its one text', () => {
  it('base64Bytes: the one text of the bytes, or null', () => {
    expect(base64Bytes('AAEC')).toEqual(Uint8Array.from([0, 1, 2]));
    // No padding, a line break, a space, a stray bit in the last character, the URL alphabet, nothing, no text.
    for (const v of ['AAE', 'AA\nEC', ' AAEC', 'AAF=', 'AA-C', '', 1]) expect(base64Bytes(v)).toBeNull();
    expect(base64Bytes('AAE=')).toEqual(Uint8Array.from([0, 1]));
  });
  it('a receipt whose seal certificate is in lines, or without its padding: the header step refuses it', async () => {
    const { seal, options, receipt } = await sealed();
    expect((await checkReceipt(await receipt(payloadText), options)).verdict).toBe('valid');
    const cert = seal.x5c[0]!;
    for (const x5c of [cert.match(/.{1,64}/g)!.join('\n'), cert.replace(/=+$/, '')]) {
      if (x5c === cert) continue; // a certificate whose base64 needs no padding
      const r = await checkReceipt(await receipt(payloadText, [x5c]), options);
      expect(r.verdict).toBe('not_valid');
      expect(r.steps.find((s) => s.id === 'header')?.detail).toMatch(/base64 of DER/);
    }
  });
});

describe('🔴 10. a time that no calendar holds is never valid', () => {
  it('exp 1e400, a fraction, nbf -1e400: the claim rules refuse it; with no claim rules the answer is do_not_rely', async () => {
    const { options, receipt } = await sealed();
    const noRules = { ...options, checkClaims: undefined };
    const plain = await checkReceipt(await receipt(payloadText), options);
    expect([plain.verdict, codeOf(plain, 'time')]).toEqual(['valid', 'ok']);
    const exp = `"exp":${payload.exp}`; const nbf = `"nbf":${payload.nbf}`;
    expect(payloadText.includes(exp) && payloadText.includes(nbf)).toBe(true);
    for (const changed of [payloadText.replace(exp, '"exp":1e400'), payloadText.replace(exp, `"exp":${payload.exp}.5`), payloadText.replace(nbf, '"nbf":-1e400')]) {
      const sealedText = await receipt(changed);
      expect((await checkReceipt(sealedText, options)).verdict, changed.slice(0, 40)).toBe('not_valid');
      const bare = await checkReceipt(sealedText, noRules);
      expect([bare.verdict, codeOf(bare, 'claims')]).toEqual(['do_not_rely', 'not_run']);
    }
  });
});

describe('🔴 11. a time stamp\'s genTime is a real date', () => {
  it('genTime with month 13: the stamp is not read; as it is: read', async () => {
    const tsr = bytes('stamp-valid.tsr');
    const issuerJwt = RECEIPT.split('~')[0]!;
    const opts = { issuerJwt, anchors: [bytes('example-tsa-root.der')], now: base().now };
    const read = await readTimeStamp(tsr, opts);
    expect(read.ok && read.genTime.toISOString()).toBe('2027-01-14T11:00:05.000Z');
    const month13 = await readTimeStamp(swapped(tsr, enc.encode('20270114110005Z'), enc.encode('20271314110005Z')), opts);
    expect(month13).toMatchObject({ ok: false, code: 'bad_timestamp' });
    expect(month13.ok === false && month13.detail).toMatch(/no date/);
  });
});

describe('🔴 12. a trust anchor with a critical extension this checker does not apply anchors nothing', () => {
  it('the example root with an unknown critical extension: the receipt reaches no anchor', async () => {
    const read = (b: Uint8Array, at: number) => {
      let len = b[at + 1]!; let start = at + 2;
      if (len & 0x80) { const n = len & 0x7f; len = 0; for (let i = 0; i < n; i += 1) len = len * 256 + b[start + i]!; start += n; }
      return { tag: b[at]!, content: b.subarray(start, start + len), whole: b.subarray(at, start + len), next: start + len };
    };
    const parts = (b: Uint8Array) => { const out = []; for (let at = 0; at < b.length;) { const t = read(b, at); out.push(t); at = t.next; } return out; };
    const root = bytes('example-root.der');
    const [tbs, alg, sig] = parts(read(root, 0).content);
    const fields = parts(tbs!.content);
    const ext = fields[fields.length - 1]!;
    expect(ext.tag).toBe(0xa3);
    const list = parts(read(ext.content, 0).content).map((e) => e.whole);
    // 2.999.7, critical: an extension under the example arc that no checker applies.
    const unknown = der(0x30, der(0x06, Uint8Array.from([0x88, 0x37, 0x07])), der(0x01, Uint8Array.from([0xff])), der(0x04, der(0x05, new Uint8Array(0))));
    const changed = der(0x30, der(0x30, ...fields.slice(0, -1).map((f) => f.whole), der(0xa3, der(0x30, ...list, unknown))), alg!.whole, sig!.whole);
    expect(parseCertificate(changed).unknownCritical).toEqual(['2.999.7']);
    expect((await checkReceipt(RECEIPT, base())).verdict).toBe('valid');
    const r = await checkReceipt(RECEIPT, { ...base(), trustAnchors: [changed] });
    expect(r.verdict).toBe('unknown_issuer');
  });
});
