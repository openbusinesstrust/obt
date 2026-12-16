// SPDX-License-Identifier: Apache-2.0
/**
 * The WebCrypto every check uses, or a TypeError when there is none. A browser gives `crypto.subtle` only to a secure
 * context (https, or localhost): on a plain-http page it is undefined. Without this, each signature and digest would
 * fail inside a check, and a genuine receipt would read as "changed after it was signed". A missing WebCrypto is a
 * wrong call, said as one, as every other wrong call is: never a verdict on the document.
 */
export function subtleOf(given) {
  const subtle = given ?? globalThis.crypto?.subtle;
  if (!subtle || typeof subtle.verify !== 'function' || typeof subtle.digest !== 'function' || typeof subtle.importKey !== 'function') {
    throw new TypeError('no WebCrypto: this checker needs crypto.subtle (in a browser, a secure context: https or localhost), or a SubtleCrypto given as the subtle option');
  }
  return subtle;
}
