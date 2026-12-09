// A small DER writer for the test world: an X.509 certificate of a test authority, a certificate of a test issuer's
// seal under it, and a CRL of that authority. It writes what the reference checker reads (RFC 5280), and no more.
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
export const seq = (...p) => tlv(0x30, ...p);
const set = (...p) => tlv(0x31, ...p);
/** A positive INTEGER from its bytes, big end first: no zero byte more than it needs, and never a set top bit. */
export const int = (bytes) => {
  let b = [...bytes];
  while (b.length > 1 && b[0] === 0) b = b.slice(1);
  if (b[0] & 0x80) b = [0, ...b];
  return tlv(0x02, b);
};
/** An OBJECT IDENTIFIER from its dotted text: arcs of whole numbers, the first 0, 1 or 2. */
export const oid = (dotted) => {
  if (!/^[0-2](\.(0|[1-9][0-9]{0,8}))+$/.test(dotted)) throw new RangeError(`der: ${dotted} is no object identifier that this writer takes`);
  const [a, b, ...rest] = dotted.split('.').map(Number);
  const out = [];
  for (const n of [a * 40 + b, ...rest]) { const group = [n & 0x7f]; for (let v = Math.floor(n / 128); v > 0; v = Math.floor(v / 128)) group.unshift((v & 0x7f) | 0x80); out.push(...group); }
  return tlv(0x06, out);
};
const utf8 = (s) => tlv(0x0c, text.encode(s));
const printable = (s) => tlv(0x13, text.encode(s));
const TRUE = tlv(0x01, [0xff]);
/**
 * A time of a certificate (RFC 5280 clause 4.1.2.5): UTCTime (`YYMMDDHHMMSSZ`) through the year 2049, and
 * GeneralizedTime (`YYYYMMDDHHMMSSZ`) from 2050. Whole seconds.
 */
export const time = (date) => {
  const iso = date.toISOString();
  if (iso.length !== 24 || iso < '1950') throw new RangeError('der: a time of a certificate is of the year 1950 or later');
  const digits = `${iso.slice(0, 4)}${iso.slice(5, 7)}${iso.slice(8, 10)}${iso.slice(11, 13)}${iso.slice(14, 16)}${iso.slice(17, 19)}Z`;
  return iso < '2050' ? tlv(0x17, text.encode(digits.slice(2))) : tlv(0x18, text.encode(digits));
};
/** A name: a country, an organization, its identifier when it has one (2.5.4.97), a common name. In that order. */
export const nameOf = ({ country, organization, organizationIdentifier, commonName }) => seq(
  set(seq(oid('2.5.4.6'), printable(country))), set(seq(oid('2.5.4.10'), utf8(organization))),
  ...(organizationIdentifier === undefined ? [] : [set(seq(oid('2.5.4.97'), utf8(organizationIdentifier)))]),
  set(seq(oid('2.5.4.3'), utf8(commonName))),
);
const ECDSA_SHA256 = seq(oid('1.2.840.10045.4.3.2'));
/** An extension: its identifier, `critical` when it is, and its value as DER. */
const extension = (id, critical, value) => seq(oid(id), ...(critical ? [TRUE] : []), tlv(0x04, value));
/** A URI as a GeneralName: [6] IA5String. */
const uri = (address) => {
  if (!/^[\x21-\x7e]+$/.test(address)) throw new RangeError('der: a URI is visible ASCII');
  return tlv(0x86, text.encode(address));
};

/** An ECDSA signature as WebCrypto gives it (r and s, 32 bytes each) in the form of a certificate: SEQUENCE { r, s }. */
export const ecdsaDer = (raw) => {
  if (!(raw instanceof Uint8Array) || raw.length !== 64) throw new RangeError('der: an ES256 signature is 64 bytes');
  return seq(int(raw.subarray(0, 32)), int(raw.subarray(32)));
};
const signed = async (tbs, signerKey, subtle) => {
  const raw = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signerKey, tbs));
  return seq(tbs, ECDSA_SHA256, tlv(0x03, [0], ecdsaDer(raw)));
};

/**
 * A certificate (X.509 version 3, DER) for the P-256 public key `publicKey`, signed with `signerKey`.
 *   subject, issuer   names ({ country, organization, organizationIdentifier?, commonName })
 *   serial            16 bytes
 *   ca                true: a certification authority that signs certificates and CRLs, with no authority under it
 *                     (basicConstraints CA with pathLen 0; keyUsage keyCertSign and cRLSign, both critical).
 *                     false: a seal (basicConstraints not CA; keyUsage digitalSignature and nonRepudiation, critical)
 *   seal              for a seal: { uri (subjectAltName), crlUri (cRLDistributionPoints), policy (certificatePolicies) }
 */
export async function certificate({ subject, issuer, publicKey, signerKey, serial, notBefore, notAfter, ca, seal, subtle = globalThis.crypto.subtle }) {
  const spki = new Uint8Array(await subtle.exportKey('spki', publicKey));
  const extensions = ca
    ? [extension('2.5.29.19', true, seq(TRUE, int([0]))), extension('2.5.29.15', true, tlv(0x03, [1, 0x06]))]
    : [extension('2.5.29.19', true, seq()), extension('2.5.29.15', true, tlv(0x03, [6, 0xc0])),
      extension('2.5.29.17', false, seq(uri(seal.uri))),
      extension('2.5.29.31', false, seq(seq(tlv(0xa0, tlv(0xa0, uri(seal.crlUri)))))),
      extension('2.5.29.32', false, seq(seq(oid(seal.policy))))];
  const tbs = seq(tlv(0xa0, int([2])), int(serial), ECDSA_SHA256, nameOf(issuer), seq(time(notBefore), time(notAfter)), nameOf(subject), spki, tlv(0xa3, seq(...extensions)));
  return signed(tbs, signerKey, subtle);
}

/** A CRL (version 2, DER) of `issuer` that names no certificate: its number, `thisUpdate`, `nextUpdate`. */
export async function emptyCrl({ issuer, signerKey, number, thisUpdate, nextUpdate, subtle = globalThis.crypto.subtle }) {
  if (!Number.isSafeInteger(number) || number < 1 || number > 0x7fffffff) throw new RangeError('der: the number of a CRL is a whole number from 1');
  const digits = []; for (let v = number; v > 0; v = Math.floor(v / 256)) digits.unshift(v % 256);
  const tbs = seq(int([1]), ECDSA_SHA256, nameOf(issuer), time(thisUpdate), time(nextUpdate), tlv(0xa0, seq(extension('2.5.29.20', false, int(digits)))));
  return signed(tbs, signerKey, subtle);
}
