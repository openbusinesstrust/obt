import type { SubtleCrypto } from './webCrypto.mjs';
import type { ParsedCertificate } from './x509.mjs';

/**
 * Part 3 OBT-RCP-9.6-01: what a standby certificate fails against the seal certificate that follows it, or null.
 * 'not_end_entity': a certification authority, a keyUsage other than digitalSignature alone, or a critical extension
 * that the checker does not read. 'not_signed': its issuer is not the seal's subject, byte for byte, or the seal's key
 * did not sign it. The key it holds and the times it is valid are each caller's to read.
 */
export function standbyCertificateFault(standby: ParsedCertificate, seal: ParsedCertificate, subtle?: SubtleCrypto): Promise<'not_end_entity' | 'not_signed' | null>;
