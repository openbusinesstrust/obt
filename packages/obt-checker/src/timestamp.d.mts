import type { SubtleCrypto } from './webCrypto.mjs';
/** The one RFC 3161 time-stamp reader of an OBT receipt (OBT-RCP-7-04, Part 3 clause 8.2 step 4). See timestamp.mjs. */
export type TimeStampRead =
  | { ok: true; genTime: Date; tsa: string; nonce: Uint8Array | null; /** The chain that holds at the current time, as DER: the signer first, the trusted anchor last. The reader reads no revocation list of it; checkReceipt does. */ certificates: Uint8Array[] }
  | { ok: false; code: 'bad_timestamp'; detail: string }
  | { ok: null; code: 'unknown_tsa' | 'unsupported_timestamp' | 'stamp_expired' | 'stamp_not_checked'; detail: string };

/** A reply larger than this is not read (ok null). */
export const MAX_REPLY_BYTES: number;

/**
 * `anchors`: DER certificates of the trusted time-stamp authorities. A unit that the list names by itself is relied on
 * with no revocation list read: the list's own status of that service is its revocation. One that the reader cannot
 * read is skipped; then a stamp whose chain ends at a unit's own entry is not relied on (`stamp_not_checked`), because
 * the unreadable entry may be the certificate that issued the unit. `anchorsOf(list, 'anchors')` of the package says
 * at once that an entry cannot be read. A reply that is no bytes, `now` that is no Date, `anchors` that is no list: a
 * TypeError.
 */
export function readTimeStamp(
  reply: Uint8Array,
  opts: { issuerJwt: string; anchors?: Uint8Array[]; anchorsOption?: string; now?: Date; subtle?: SubtleCrypto },
): Promise<TimeStampRead>;
