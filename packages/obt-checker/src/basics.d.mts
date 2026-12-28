// The leaf helpers that the checker's modules share (index.mjs and step.mjs give them on): declared there.
export { b64urlToBytes, bytesToB64url, nowOf } from './index.mjs';
export { IAT_TOLERANCE } from './step.mjs';
export { sameBytes } from './x509.mjs';
/** An object of JSON: not null and not a list. */
export function isObject(v: unknown): v is Record<string, unknown>;
/** A date of a document: a whole number of seconds, from 1970 to the end of the year 9999. */
export function isDate(n: unknown): n is number;
/** UTF-8 text, read strictly: other bytes are refused, and a byte order mark is kept. */
export const strictText: { decode(bytes: Uint8Array): string };
/** The SHA-256 of bytes, as bytes. */
export function sha256(subtle: import('./webCrypto.mjs').SubtleCrypto, bytes: Uint8Array): Promise<Uint8Array>;
