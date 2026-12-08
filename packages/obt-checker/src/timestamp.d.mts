/** The one RFC 3161 time-stamp reader of an OBT receipt (OBT-RCP-7-04, Part 3 clause 8.2 step 4). See timestamp.mjs. */
export type TimeStampRead =
  | { ok: true; genTime: Date; tsa: string; nonce: Uint8Array | null; /** The chain that holds at the current time, as DER: the signer first, the trusted anchor last. The reader reads no revocation list of it; checkReceipt does. */ certificates: Uint8Array[] }
  | { ok: false; code: 'bad_timestamp'; detail: string }
  | { ok: null; code: 'unknown_tsa' | 'unsupported_timestamp' | 'stamp_expired'; detail: string };

/** A reply larger than this is not read (ok null). */
export const MAX_REPLY_BYTES: number;

export function readTimeStamp(
  reply: Uint8Array,
  opts: { issuerJwt: string; anchors?: Uint8Array[]; now?: Date; subtle?: SubtleCrypto },
): Promise<TimeStampRead>;
