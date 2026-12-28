// The leaf helpers that the checker's modules share: base64url, the time of a check, the allowance for clocks, and the
// small readings that every reader of a document makes (an object, a date, UTF-8 text, two byte strings, a digest). They
// live here, with no import, so that index.mjs and issuerList.mjs can each read the other's exports with no import
// cycle (index.mjs gives the first three on, unchanged), and so that the main module does not load step.mjs and its
// rules bundle for one number (step.mjs gives IAT_TOLERANCE on).

/**
 * DRAFT, version 1: the difference between two clocks that every check takes, in seconds: a step's `iat` against its
 * receive time (9-06), a got note's `at` against the sender's call (7-12), a door file's `iat` (Part 4 5.4-04), the
 * times of a deal file (Annex J), an issuer list's ListIssueDateTime (Part 5 OBT-REG-5-02). One fixed number, as Part 4
 * fixes the life of a nonce: no option sets it.
 */
export const IAT_TOLERANCE = 300;

export function b64urlToBytes(s) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_-]*$/.test(s)) throw new RangeError('not base64url');
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
export function bytesToB64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * The time of a check: the caller's `now`, or the clock when it is left out. A Date that holds no time
 * (`new Date(undefined)`, `new Date('no date')`: a caller that reads a missing field makes one) is no time: every
 * comparison with it is false, so a revoked seal, an expired status list and a credential before its `nbf` would each
 * read as in force. An input the check needs and does not get is a TypeError, never a verdict. Shared with permit.mjs.
 */
export function nowOf(options) {
  const now = options.now ?? new Date();
  if (Object.prototype.toString.call(now) !== '[object Date]' || Number.isNaN(now.getTime())) throw new TypeError('now is a Date that holds a time; leave it out for the clock');
  return now;
}

/** An object of JSON: not null and not a list. */
export const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * A date of a document (OBT Part 2 5.1-03, Annex A.1 `numericDate`): a whole number of seconds, from 1970 to the end of
 * the year 9999.
 */
export const isDate = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 253402300799;

/**
 * A document's text: UTF-8 only (RFC 7493 clause 2.1). Bytes that are not UTF-8 are refused, never replaced, and a byte
 * order mark is kept, so JSON.parse refuses it too.
 */
export const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** Whether two byte strings are the same. For public values only: its time depends on them. */
export const sameBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** The SHA-256 of bytes, as bytes. */
export const sha256 = async (subtle, bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
