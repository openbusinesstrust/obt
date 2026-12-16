// SPDX-License-Identifier: Apache-2.0
/**
 * The WebCrypto types the checker's declarations name, without the DOM library: a Node project (`lib` without "DOM",
 * `types: ["node"]`) and a browser project both read them. Each comes from the platform's own `crypto` global, so the
 * platform's object is the one a caller passes; a project with neither gets `never` (no WebCrypto, no call).
 */
type PlatformCrypto = typeof globalThis extends { crypto: infer C } ? C : never;
/** The platform's `crypto.subtle`. */
export type SubtleCrypto = [PlatformCrypto] extends [never] ? never : PlatformCrypto extends { subtle: infer S } ? S : never;
/** What the platform's `importKey` gives. */
export type CryptoKey = SubtleCrypto extends { importKey: (...args: never[]) => Promise<infer K> } ? K : never;
/** A JSON Web Key (RFC 7517): the members WebCrypto reads and writes, and `kid`. */
export interface JsonWebKey {
  kty?: string; use?: string; key_ops?: string[]; alg?: string; kid?: string; ext?: boolean;
  crv?: string; x?: string; y?: string; d?: string;
  n?: string; e?: string; p?: string; q?: string; dp?: string; dq?: string; qi?: string; oth?: Array<{ r?: string; d?: string; t?: string }>;
  k?: string;
}
/**
 * The WebCrypto every check uses: the one given, else `crypto.subtle`; a TypeError when there is none. Not for a caller.
 * @experimental
 */
export function subtleOf(given?: SubtleCrypto): SubtleCrypto;
