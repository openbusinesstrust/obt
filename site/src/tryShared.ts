/**
 * WHAT EVERY TAB OF "TRY A PART" SHARES, each thing once: how bytes are written, how the page signs with an example's key,
 * how an example Business Key is checked, and the card of an answer. A tab holds only its own story.
 */
import { checkKey, type KeyCheckResult } from '@openbusinesstrust/checker';
import { checkKeyClaims } from '@openbusinesstrust/receipt-rules/key-check';
import { escapeHtmlValue } from '@openbusinesstrust/receipt-rules/view';
import { EXAMPLE_ISSUERS, EXAMPLE_POLICIES } from './checkerFlow.js';
import type { TryKeyData } from './tryKeyFlow.js';

export const enc = new TextEncoder();
export const dec = new TextDecoder();
export const fromB64url = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** Plain base64, as an integrity value (`sha256-...`) writes it. */
export const toBase64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b));
export const toB64url = (b: Uint8Array): string => toBase64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const textB64url = (s: string): string => toB64url(enc.encode(s));
export const randomBytes = (n: number): Uint8Array => crypto.getRandomValues(new Uint8Array(n));
export const sha256 = async (b: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource));

export const ES256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;

/** A header and a payload, signed with ES256, in the compact form (RFC 7515). Each is written as it is given: a header has no member more. */
export async function signJws(header: object, payload: object, key: CryptoKey): Promise<string> {
  const input = [header, payload].map((part) => textB64url(JSON.stringify(part))).join('.');
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(input)));
  return `${input}.${toB64url(sig)}`;
}

/** A KB-JWT over what is shown (RFC 9901 clause 4.3; OBT-KEY-8-04, OBT-PMT-8.3-06): `sd_hash` over the SD-JWT up to its last "~". */
export async function kbJwtOf(shown: string, o: { aud: string; nonce: string; iat: number; key: CryptoKey }): Promise<string> {
  const sdHash = toB64url(await sha256(enc.encode(shown)));
  return signJws({ typ: 'kb+jwt', alg: 'ES256' }, { iat: o.iat, aud: o.aud, nonce: o.nonce, sd_hash: sdHash }, o.key);
}

/** What a tab changes in the check of an example key: the business's list and the authority's as they stand, and who asks. */
interface KeyAsk { now: Date; status?: string; crl?: Uint8Array; audience?: string; nonce?: string }
/**
 * An example Business Key through the real check, from the page's own data: no network. The example authority vouches for
 * the example issuer only, as for the example receipt (checkerFlow.ts; OBT-RCP-10-06).
 */
export function checkExampleKey(presentation: string, data: TryKeyData, o: KeyAsk): Promise<KeyCheckResult> {
  return checkKey(presentation, {
    trustAnchors: [data.root],
    trustAnchorIssuers: [EXAMPLE_ISSUERS],
    trustAnchorPolicies: [EXAMPLE_POLICIES],
    now: o.now,
    checkClaims: (claims) => checkKeyClaims(claims),
    typeMetadata: data.typeMetadata,
    fetchStatusList: async () => o.status ?? data.status.valid,
    // The CRL at the seal's distribution point, as the example authority holds it that day (OBT-RCP-10-07).
    revocationLists: [],
    fetchCrl: async () => o.crl ?? data.crl.valid,
    ...(o.audience !== undefined ? { audience: o.audience } : {}),
    ...(o.nonce !== undefined ? { nonce: o.nonce } : {}),
  });
}

/** The verdict of an answer, in words. */
export interface Verdict { tone: 'ok' | 'warn' | 'bad'; mark: string; title: string; line: string }
/** The card of an answer: the verdict, then what the tab has to show (HTML, every value in it escaped by the tab). */
export const answerCardHtml = (v: Verdict, body: string): string => `<article class="answer tone-${v.tone}">`
  + `<header class="verdict"><span class="mark" aria-hidden="true">${escapeHtmlValue(v.mark)}</span><div><h3>${escapeHtmlValue(v.title)}</h3><p>${escapeHtmlValue(v.line)}</p></div></header>${body}</article>`;
