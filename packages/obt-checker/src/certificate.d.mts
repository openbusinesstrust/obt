import type { SubtleCrypto, CryptoKey } from './webCrypto.mjs';
/**
 * The SubjectPublicKeyInfo (DER) of a certificate (DER), as this package's own reader of certificates reads it.
 * A RangeError for bytes that are not one certificate; a TypeError for what is no bytes.
 */
export function certificateSpki(certificateDer: Uint8Array): Uint8Array;
/**
 * The public key of a certificate (DER), to verify an ES256 signature with (the signature as 64 bytes: r, then s).
 * A RangeError for bytes that are not one certificate, and for a certificate whose key is no P-256 key; a TypeError
 * for what is no bytes.
 */
export function certificateEs256Key(certificateDer: Uint8Array, subtle?: SubtleCrypto): Promise<CryptoKey>;
