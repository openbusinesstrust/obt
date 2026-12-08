// A small DER writer, and the one certificate that this package makes: the self-signed certificate of the THROWAWAY
// operator of a test issuer list (OBT Part 6 OBT-CHK-7.5-02). The runner makes the key, signs one list with it, and
// drops it. Nothing here makes a certificate of an issuer or of an authority.
const text = new TextEncoder();

/** The parts, one after the other. */
export const cat = (parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
/** One DER value: its tag, its length (the short form, or one or two length bytes), its content. */
export const tlv = (tag, ...parts) => {
  const body = cat(parts.map((p) => (p instanceof Uint8Array ? p : Uint8Array.from(p))));
  const n = body.length;
  if (n > 0xffff) throw new RangeError('der: a value of more than 65535 bytes');
  const length = n < 0x80 ? [n] : n < 0x100 ? [0x81, n] : [0x82, n >> 8, n & 0xff];
  return cat([Uint8Array.from([tag, ...length]), body]);
};
const seq = (...p) => tlv(0x30, ...p);
const set = (...p) => tlv(0x31, ...p);
/** A positive INTEGER from its bytes, big end first: no zero byte more than it needs, and never a set top bit. */
export const int = (bytes) => {
  let b = [...bytes];
  while (b.length > 1 && b[0] === 0) b = b.slice(1);
  if (b[0] & 0x80) b = [0, ...b];
  return tlv(0x02, b);
};
const oid = (dotted) => {
  const [a, b, ...rest] = dotted.split('.').map(Number);
  const out = [a * 40 + b];
  for (const n of rest) { const group = [n & 0x7f]; for (let v = n >> 7; v > 0; v >>= 7) group.unshift((v & 0x7f) | 0x80); out.push(...group); }
  return tlv(0x06, out);
};
const utf8 = (s) => tlv(0x0c, text.encode(s));
const printable = (s) => tlv(0x13, text.encode(s));
/**
 * A time of a certificate (RFC 5280 clause 4.1.2.5): UTCTime (`YYMMDDHHMMSSZ`) through the year 2049, and
 * GeneralizedTime (`YYYYMMDDHHMMSSZ`) from 2050.
 */
export const time = (date) => {
  const iso = date.toISOString();
  if (iso.length !== 24 || iso < '1950') throw new RangeError('der: a time of a certificate is of the year 1950 or later');
  const digits = `${iso.slice(0, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}${iso.slice(11, 13)}${iso.slice(14, 16)}${iso.slice(17, 19)}Z`;
  return iso < '2050' ? tlv(0x17, text.encode(digits.slice(2))) : tlv(0x18, text.encode(digits));
};
/** A name: one country, one organization, one common name. */
const nameOf = ({ country, organization, commonName }) => seq(
  set(seq(oid('2.5.4.6'), printable(country))), set(seq(oid('2.5.4.10'), utf8(organization))), set(seq(oid('2.5.4.3'), utf8(commonName))),
);
const ECDSA_SHA256 = seq(oid('1.2.840.10045.4.3.2'));
/** keyUsage, critical: digitalSignature only. The certificate signs a list, and no other certificate. */
const KEY_USAGE_SIGN = seq(oid('2.5.29.15'), tlv(0x01, [0xff]), tlv(0x04, tlv(0x03, [7, 0x80])));

/**
 * A self-signed certificate (X.509 version 3, DER) of the P-256 key pair `keys`, with the name `subject`
 * (`{ country, organization, commonName }`), valid from `notBefore` to `notAfter`, that may sign and may not certify.
 */
export async function selfSignedCertificate({ keys, subject, notBefore, notAfter, subtle = globalThis.crypto.subtle }) {
  const spki = new Uint8Array(await subtle.exportKey('spki', keys.publicKey));
  const name = nameOf(subject);
  const tbs = seq(tlv(0xa0, int([2])), int([1]), ECDSA_SHA256, name, seq(time(notBefore), time(notAfter)), name, spki, tlv(0xa3, seq(KEY_USAGE_SIGN)));
  const raw = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, tbs));
  return seq(tbs, ECDSA_SHA256, tlv(0x03, [0], seq(int(raw.subarray(0, raw.length / 2)), int(raw.subarray(raw.length / 2)))));
}
