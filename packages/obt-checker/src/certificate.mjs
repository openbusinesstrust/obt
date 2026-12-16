// The reader of certificates of this package, for a caller outside it that checks a signature made with the key of
// a certificate (the sealed report of the OBT issuer test, Part 6 OBT-CHK-7.5-07). It gives out two things and no
// more: the SubjectPublicKeyInfo of a certificate, and its public key for an ES256 signature. Both come from the one
// reader that every check of this package uses (x509.mjs), so a caller reads the same key as the checker does.
import { importKey, parseCertificate } from './x509.mjs';
import { subtleOf } from './webCrypto.mjs';

function certificateOf(certificateDer) {
  if (!(certificateDer instanceof Uint8Array)) throw new TypeError('a certificate is its DER bytes (a Uint8Array)');
  return parseCertificate(certificateDer);
}

/**
 * The SubjectPublicKeyInfo (DER) of a certificate (DER). A RangeError for bytes that are not one certificate; a
 * TypeError for what is no bytes.
 */
export function certificateSpki(certificateDer) {
  return Uint8Array.from(certificateOf(certificateDer).spki);
}

/**
 * The public key of a certificate (DER), to verify an ES256 signature with:
 * `subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, bytes)`, the signature as 64 bytes (r, then s).
 * A RangeError for bytes that are not one certificate, and for a certificate whose key is no P-256 key (ES256 is
 * ECDSA with P-256 and SHA-256, RFC 7518 clause 3.4); a TypeError for what is no bytes.
 */
export async function certificateEs256Key(certificateDer, subtle = subtleOf()) {
  const { key, ec } = await importKey(certificateOf(certificateDer), 'SHA-256', subtle);
  if (!ec || ec.namedCurve !== 'P-256') throw new RangeError('the key of the certificate is no P-256 key');
  return key;
}
