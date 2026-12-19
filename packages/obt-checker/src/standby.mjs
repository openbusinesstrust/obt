// The issuer's side of the OBT standby key (Part 3 OBT-RCP-9.6-01, 9.6-08): its standby certificate, made with its own
// seal key, checked as the OBT host and a checker check it, and ready to upload. The package never holds the key: the
// issuer gives its signer (a cloud KMS key, an HSM, or a key in hand for tests).

import { parseCertificate, rawEcdsa, sameBytes, base64Bytes, toBase64 } from './x509.mjs';
import { standbyAt, nextUpdateOf } from './issuerList.mjs';
import { standbyCertificateFault } from './standbyCertificate.mjs';
import { spkiSha256, standbyAddressOf, OBT_STATUS_BASE } from './host.mjs';
import { nowOf } from './basics.mjs';
import { subtleOf } from './webCrypto.mjs';

export { standbyCertificateFault };

const EC_PUBLIC_KEY = '1.2.840.10045.2.1';
const P256 = '1.2.840.10045.3.1.7';

// The DER that the certificate needs, and no more (X.690).
const concat = (parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
/** X.690 8.1.3: a length below 128 in one byte; else 0x80 plus the number of its bytes, then those bytes (no 0 first). */
const lengthOf = (n) => {
  if (n < 0x80) return [n];
  const bytes = [];
  for (let v = n; v > 0; v = Math.floor(v / 0x100)) bytes.unshift(v % 0x100);
  return [0x80 | bytes.length, ...bytes];
};
const tlv = (tag, ...parts) => { const body = concat(parts); return concat([Uint8Array.of(tag, ...lengthOf(body.length)), body]); };
const seq = (...parts) => tlv(0x30, ...parts);
/** A positive INTEGER of these bytes (big-endian), in its shortest form. */
const uint = (bytes) => {
  let i = 0;
  while (i < bytes.length - 1 && bytes[i] === 0) i += 1;
  const v = bytes.subarray(i);
  return tlv(0x02, v[0] & 0x80 ? concat([Uint8Array.of(0), v]) : v);
};
/** RFC 5280 4.1.2.5: UTCTime through 2049, GeneralizedTime from 2050, in whole seconds, with Z. */
const timeOf = (date) => {
  const iso = date.toISOString();
  const digits = `${iso.slice(0, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}${iso.slice(11, 13)}${iso.slice(14, 16)}${iso.slice(17, 19)}Z`;
  const year = date.getUTCFullYear();
  return year >= 1950 && year <= 2049 ? tlv(0x17, new TextEncoder().encode(digits.slice(2))) : tlv(0x18, new TextEncoder().encode(digits));
};
/** ecdsa-with-SHA256 (RFC 5758 3.2): no parameters. */
const ECDSA_SHA256 = seq(Uint8Array.of(0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x04, 0x03, 0x02));
/** keyUsage (2.5.29.15), critical, digitalSignature alone (OBT-RCP-9.6-01). */
const KEY_USAGE = seq(Uint8Array.of(0x06, 0x03, 0x55, 0x1d, 0x0f), Uint8Array.of(0x01, 0x01, 0xff), tlv(0x04, Uint8Array.of(0x03, 0x02, 0x07, 0x80)));
/** An ECDSA signature as X.509 holds it (RFC 3279 2.2.3): the two integers r and s, from r and s of 32 bytes each. */
const ecdsaSigValue = (raw) => seq(uint(raw.subarray(0, 32)), uint(raw.subarray(32)));
const bitString = (bytes) => tlv(0x03, Uint8Array.of(0), bytes);

const tagOf = (v) => Object.prototype.toString.call(v);
/**
 * Bytes that a signer answered, copied: a Uint8Array (a Buffer too, its own part of a pooled buffer) or an ArrayBuffer,
 * of any realm; else null.
 */
const bytesOf = (v) => {
  if (tagOf(v) === '[object Uint8Array]') return new Uint8Array(v.buffer, v.byteOffset, v.byteLength).slice();
  return tagOf(v) === '[object ArrayBuffer]' ? new Uint8Array(v).slice() : null;
};
/** A CryptoKey of any realm that signs ECDSA P-256. */
const isSigningKey = (k) => tagOf(k) === '[object CryptoKey]' && k.algorithm?.name === 'ECDSA' && k.algorithm.namedCurve === 'P-256' && Array.isArray(k.usages) && k.usages.includes('sign');

/**
 * The signatures to try, in X.509's form: what a signer function answered read as DER (a KMS, an HSM) and, when it is
 * 64 bytes, as r and s (WebCrypto). The one that verifies with the seal's key is kept, so no form is guessed. An answer
 * in neither form is a TypeError: no key was tried. The signer is given a copy of the bytes to sign.
 */
async function signaturesOf(sign, tbs, subtle) {
  if (typeof sign !== 'function') return [ecdsaSigValue(new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, sign, tbs)))];
  const got = bytesOf(await sign(tbs.slice()));
  if (got === null) throw new TypeError('sign answers the signature as bytes (a Uint8Array or an ArrayBuffer)');
  const out = [];
  try { out.push(ecdsaSigValue(rawEcdsa(got, 32))); } catch { /* not DER */ }
  if (got.length === 64) out.push(ecdsaSigValue(got));
  if (out.length === 0) throw new TypeError('sign answered no ECDSA P-256 signature: DER, or r and s of 32 bytes each');
  return out;
}

/**
 * Makes the issuer's standby certificate (Part 3 OBT-RCP-9.6-01) for one seal certificate, and the body to upload
 * (9.6-08). The certificate holds the standby key that the issuer list in hand names now; its issuer is the seal's
 * subject, byte for byte; its subject is the subject of the standby key's own certificate; it is no certification
 * authority, and its keyUsage is digitalSignature alone (critical); it is valid from the seal's start to the seal's end
 * (9.6-01: at least until the seal ends); its serial number is 16 bytes, positive, 126 of its bits random; the seal's
 * key signs it (ecdsa-with-SHA256). It has no other extension: no authorityKeyIdentifier (RFC 5280 4.2.1.1), as
 * 9.6-01 asks for none, and a reader finds its issuer as the certificate after it in `x5c` (9.6-03 (b)). A generic
 * X.509 path check refuses it whatever it holds: its issuer, the seal, may not sign certificates (keyUsage without
 * keyCertSign, no cA), so it is read only by the rule of 9.6-01 and 9.6-03. Before it answers, it reads what it made as
 * the host and a checker read it.
 *   issuerList: the OBT issuer list in hand, as readIssuerList read it (a TypeError otherwise). The standby key is the
 *     one it names now (standbyAt).
 *   x5c: the seal certificate and its chain, as the `x5c` of the issuer's lists holds them (base64 DER, the seal
 *     first, each a certificate). The seal key is an ECDSA P-256 key (its lists are ES256, 9.3-01), and the seal has
 *     not ended at `now`.
 *   sign: the seal's private key, as a CryptoKey (ECDSA P-256, may sign), or a function that is given a copy of the
 *     bytes to sign and answers their ECDSA signature with SHA-256, as a Uint8Array or an ArrayBuffer: in DER, as a KMS
 *     or an HSM gives it, or as r and s of 32 bytes each, as WebCrypto gives it. An error that it throws comes back
 *     as it is.
 *   folder: the issuer's folder on the OBT host, the segment of its addresses after the base (lower-case letters,
 *     digits and hyphens: folderOf of ./host).
 *   now: the current time (a Date; the clock when left out). base, subtle: as the host's.
 * Answers { ok: true, certificate, key, uri, body }: upload `body` to `uri` (PUT); `key` is the seal key as the
 * registry holds it (spkiSha256). Or { ok: false, code, detail }:
 *   no_issuer_list: the list in hand is past its NextUpdate; read a fresh one.
 *   no_standby_key: the list names no standby key (Part 5 Table 1, OBTStandbyKey).
 *   wrong_signer: the signature does not verify with the seal's key.
 * A wrong input is a TypeError. An Error that it makes itself, of another kind, is a fault of this package: what it
 * made fails what it reads. The host checks the seal itself on upload (9.5-02: its registration, its issuer, its chain
 * to the issuer list, a withdrawal, a revocation): a seal that has not begun yet is taken once it begins. The host
 * keeps one certificate for each seal key: a second one for the same seal and the same standby key is refused (409
 * not_newer) and is not needed. One for another standby key replaces it (9.6-07), and so does one that ends later: a
 * seal renewed with the same key. When that renewal has another subject, the lists that the old seal certificate
 * signed get no copy until the new one has signed a list at each address (9.6-01).
 */
export async function makeStandbyCertificate({ issuerList, x5c, sign, folder, now: given, base = OBT_STATUS_BASE, subtle = subtleOf() } = {}) {
  const now = nowOf({ now: given });
  const standby = standbyAt(issuerList, 'receipt', now);
  if (!Array.isArray(x5c) || x5c.length === 0 || !x5c.every((c) => typeof c === 'string')) throw new TypeError('x5c is the seal certificate and its chain, as the x5c of the issuer\'s lists holds them: base64 DER texts, the seal first');
  const der = x5c.map((c) => base64Bytes(c));
  if (der.some((d) => d === null)) throw new TypeError('x5c holds each certificate as the one base64 text of its DER (with its padding)');
  let seal;
  try { seal = parseCertificate(der[0]); } catch (err) { throw new TypeError(`x5c[0] is the seal certificate: ${err.message}`); }
  for (let i = 1; i < der.length; i += 1) {
    try { parseCertificate(der[i]); } catch (err) { throw new TypeError(`x5c[${i}] is a certificate of the seal's chain: ${err.message}`); }
  }
  if (seal.notBefore > seal.notAfter) throw new TypeError('the seal certificate ends before it begins');
  if (seal.keyAlgorithm !== EC_PUBLIC_KEY || seal.namedCurve !== P256) throw new TypeError('the seal key is no ECDSA P-256 key: a seal signs its lists with ES256 (Part 3 OBT-RCP-9.3-01)');
  if (now > seal.notAfter) throw new TypeError(`the seal certificate ended at ${seal.notAfter.toISOString()}: a standby certificate is made with a seal that has not ended`);
  if (typeof sign !== 'function' && !isSigningKey(sign)) throw new TypeError('sign is the seal\'s private key: a CryptoKey (ECDSA P-256, may sign), or a function that signs the bytes it is given');
  const key = await spkiSha256(der[0], subtle);
  const uri = `${base}${folder}/standby/${key}`;
  if (typeof folder !== 'string' || standbyAddressOf(uri, base)?.folder !== folder) throw new TypeError('folder is the issuer\'s folder on the OBT host: the segment of its addresses after the base');
  if (standby.certificate === null) {
    return now > nextUpdateOf(issuerList)
      ? { ok: false, code: 'no_issuer_list', detail: `the issuer list in hand is past its NextUpdate (${nextUpdateOf(issuerList).toISOString()}): read a fresh one (Part 5 OBT-REG-5-02)` }
      : { ok: false, code: 'no_standby_key', detail: 'the issuer list in hand names no standby key (Part 5 Table 1, OBTStandbyKey)' };
  }
  const listed = parseCertificate(standby.certificate);
  const serial = globalThis.crypto.getRandomValues(new Uint8Array(16));
  serial[0] = (serial[0] & 0x7f) | 0x40;
  const tbs = seq(
    tlv(0xa0, uint(Uint8Array.of(2))), uint(serial), ECDSA_SHA256, seal.subjectRaw,
    seq(timeOf(seal.notBefore), timeOf(seal.notAfter)), listed.subjectRaw, listed.spki, tlv(0xa3, seq(KEY_USAGE)),
  );
  for (const signature of await signaturesOf(sign, tbs, subtle)) {
    const certificate = seq(tbs, ECDSA_SHA256, bitString(signature));
    const made = parseCertificate(certificate);
    const fault = await standbyCertificateFault(made, seal, subtle);
    if (fault === 'not_signed') continue;
    // The rest holds by how it is made: the profile of 9.6-01, the key that the list names and the seal's start and end
    // (9.6-08, what the host reads too). A fault here is this package's own, never the signer's.
    const sameTimes = made.notBefore.getTime() === seal.notBefore.getTime() && made.notAfter.getTime() === seal.notAfter.getTime();
    if (fault !== null || !sameBytes(made.spki, listed.spki) || !sameTimes) {
      throw new Error(`the standby certificate made is not one that the host takes (${fault ?? 'its key or its times'}): a fault of this package`);
    }
    const body = JSON.stringify([toBase64(certificate), ...der.map((d) => toBase64(d))]);
    return { ok: true, certificate, key, uri, body };
  }
  return { ok: false, code: 'wrong_signer', detail: 'the signature does not verify with the key of the seal certificate (x5c[0]): sign with that seal\'s key' };
}
