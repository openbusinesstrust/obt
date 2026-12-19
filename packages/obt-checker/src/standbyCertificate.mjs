// Part 3 OBT-RCP-9.6-01: the one check of a standby certificate against the seal certificate that signs it: an end
// entity, the seal's subject as its issuer, the seal's signature. The OBT host (host.mjs: an upload, a copy), the
// checker (index.mjs: a list that the standby key signed) and the issuer's maker (standby.mjs) each ask it, so the
// three read one rule; each words its own answer, and refuses a fault it has no words for. The key it holds and the
// times it is valid are not in it: each caller reads them against its own key and its own time.

import { issuedBy, sameBytes } from './x509.mjs';
import { subtleOf } from './webCrypto.mjs';

/**
 * What a standby certificate fails of 9.6-01 against the seal certificate that follows it, or null. Both are as
 * parseCertificate reads them.
 *   'not_end_entity': it is a certification authority (a basicConstraints with cA true), has a keyUsage other than
 *     digitalSignature alone, or has a critical extension that the checker does not read.
 *   'not_signed': its issuer is not the seal's subject, byte for byte, or the seal's key did not sign it.
 * Which key it holds, and when it is valid, its callers read: each against its own time.
 */
export async function standbyCertificateFault(standby, seal, subtle = subtleOf()) {
  const digitalSignatureAlone = standby.keyUsage === null || (standby.keyUsage.size === 1 && standby.keyUsage.has(0));
  if (standby.isCa || !digitalSignatureAlone || standby.unknownCritical.length > 0) return 'not_end_entity';
  if (!sameBytes(standby.issuerRaw, seal.subjectRaw) || !(await issuedBy(standby, seal, subtle))) return 'not_signed';
  return null;
}
