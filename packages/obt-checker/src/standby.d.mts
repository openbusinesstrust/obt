import type { SubtleCrypto, CryptoKey } from './webCrypto.mjs';
import type { IssuerList } from './issuerList.mjs';
export { standbyCertificateFault } from './standbyCertificate.mjs';

/** What makeStandbyCertificate answers. */
export type StandbyCertificateAnswer =
  /** Upload `body` to `uri` (PUT). `key`: the seal key as the registry holds it (spkiSha256). */
  | { ok: true; certificate: Uint8Array; key: string; uri: string; body: string }
  | { ok: false; code: 'no_issuer_list' | 'no_standby_key' | 'wrong_signer'; detail: string };

/**
 * Part 3 OBT-RCP-9.6-01, 9.6-08: the issuer's standby certificate for one seal certificate, made with the seal's key,
 * checked as the OBT host and a checker check it, and the body to upload. See standby.mjs.
 */
export function makeStandbyCertificate(input: {
  /** The OBT issuer list in hand, as readIssuerList read it: the standby key is the one it names now. */
  issuerList: IssuerList;
  /**
   * The seal certificate and its chain, as the x5c of the issuer's lists holds them (base64 DER, the seal first; each
   * a certificate).
   */
  x5c: string[];
  /**
   * The seal's private key (ECDSA P-256, may sign), or a function that signs the copy of the bytes it is given and
   * answers their ECDSA signature with SHA-256: in DER (a KMS, an HSM) or as r and s of 32 bytes each (WebCrypto). An
   * answer in neither form is a TypeError; an error that it throws comes back as it is.
   */
  sign: CryptoKey | ((bytes: Uint8Array) => Promise<Uint8Array | ArrayBuffer>);
  /**
   * The issuer's folder on the OBT host: the segment of its addresses after the base (lower-case letters, digits and
   * hyphens).
   */
  folder: string;
  /** The current time; the clock when left out. */
  now?: Date;
  base?: string;
  subtle?: SubtleCrypto;
}): Promise<StandbyCertificateAnswer>;
