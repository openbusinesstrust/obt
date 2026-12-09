/**
 * The two things that the package gives out of its reader of certificates (`@openbusinesstrust/checker/certificate`),
 * over the EXAMPLE fixtures: the SubjectPublicKeyInfo of a certificate and its key for an ES256 signature. Nothing is
 * mocked: WebCrypto and the X.509 reader run, and Node's own reader of certificates says what the right bytes are.
 */
import fs from 'node:fs';
import path from 'node:path';
import { X509Certificate, createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { certificateEs256Key, certificateSpki } from '../src/certificate.mjs';
import { spkiSha256 } from '../src/host.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const bytes = (name: string): Uint8Array => new Uint8Array(fs.readFileSync(path.join(HERE, '../fixtures', name)));
const text = (name: string): string => fs.readFileSync(path.join(HERE, '../fixtures', name), 'utf8').trim();
const CERTIFICATES = ['example-root.der', 'example-root-2.der', 'example-tsa-root.der', 'issuer-list-authority.der', 'issuer-list-operator-next-p384.der'];
/** The issuer-signed JWT of the example receipt, and the seal certificate that its header names. */
const jwt = text('receipt-valid.sd-jwt').split('~')[0] as string;
const [header, payload, signature] = jwt.split('.') as [string, string, string];
const seal = new Uint8Array(Buffer.from((JSON.parse(Buffer.from(header, 'base64url').toString('utf8')) as { x5c: string[] }).x5c[0] as string, 'base64'));
const signed = new TextEncoder().encode(`${header}.${payload}`);
const verify = async (key: CryptoKey, input: Uint8Array<ArrayBuffer> = signed): Promise<boolean> => globalThis.crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(signature, 'base64url'), input);

describe('🔒 the certificate reader that the package gives out', () => {
  it('certificateSpki: the SubjectPublicKeyInfo that Node reads of the same certificate, and the one that the host check hashes', async () => {
    for (const name of [...CERTIFICATES]) {
      const der = bytes(name);
      const spki = certificateSpki(der);
      expect(spki instanceof Uint8Array, name).toBe(true);
      expect(Buffer.from(spki).equals(new X509Certificate(Buffer.from(der)).publicKey.export({ type: 'spki', format: 'der' })), name).toBe(true);
      expect(await spkiSha256(der), name).toBe(createHash('sha256').update(spki).digest('base64url'));
    }
    expect(Buffer.from(certificateSpki(seal)).equals(new X509Certificate(Buffer.from(seal)).publicKey.export({ type: 'spki', format: 'der' }))).toBe(true);
    // A copy: a caller that writes in it does not write in the certificate.
    const der = bytes('example-root.der');
    const before = Buffer.from(der).toString('hex');
    certificateSpki(der).fill(0);
    expect(Buffer.from(der).toString('hex')).toBe(before);
  });

  it('certificateEs256Key: the key of the seal verifies the signature of the receipt that the seal signed, and no other bytes; another certificate\'s key does not', async () => {
    const key = await certificateEs256Key(seal);
    expect([key.type, key.algorithm.name, (key.algorithm as EcKeyAlgorithm).namedCurve, key.extractable, [...key.usages]]).toEqual(['public', 'ECDSA', 'P-256', false, ['verify']]);
    expect(await verify(key)).toBe(true);
    expect(await verify(key, new TextEncoder().encode(`${header}.${payload}x`))).toBe(false);
    expect(await verify(await certificateEs256Key(bytes('example-root.der')))).toBe(false);
  });

  it('what is no certificate, and a certificate whose key is no P-256 key, are refused in the reader\'s own words', async () => {
    const der = bytes('example-root.der');
    for (const bad of [new Uint8Array(0), new Uint8Array([1, 2, 3]), der.subarray(0, der.length - 1), new Uint8Array([...der, 0]), new TextEncoder().encode('not a certificate'), bytes('crl-valid.der')]) {
      expect(() => certificateSpki(bad)).toThrow(RangeError);
      await expect(certificateEs256Key(bad)).rejects.toThrow(RangeError);
    }
    for (const bad of [null, undefined, 'MIIB', [1, 2, 3], der.buffer, { length: 3 }]) {
      expect(() => certificateSpki(bad as unknown as Uint8Array)).toThrow(new TypeError('a certificate is its DER bytes (a Uint8Array)'));
      await expect(certificateEs256Key(bad as unknown as Uint8Array)).rejects.toThrow(new TypeError('a certificate is its DER bytes (a Uint8Array)'));
    }
    // A P-384 key: its SubjectPublicKeyInfo is read, and it is no key of an ES256 signature.
    const p384 = bytes('issuer-list-operator-next-p384.der');
    expect(new X509Certificate(Buffer.from(p384)).publicKey.asymmetricKeyDetails?.namedCurve).toBe('secp384r1');
    expect(certificateSpki(p384).length).toBeGreaterThan(100);
    await expect(certificateEs256Key(p384)).rejects.toThrow(new RangeError('the key of the certificate is no P-256 key'));
  });
});
