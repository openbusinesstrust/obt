import type { SubtleCrypto } from './webCrypto.mjs';
/** The OBT host's upload check (OBT-RCP-9.5-02). See host.mjs. */
export const OBT_STATUS_BASE: string;
export const MAX_TOKEN_CHARS: number;

export interface FolderRegistration {
  folder: string;
  /** base64url SHA-256 of each registered key's SubjectPublicKeyInfo (spkiSha256). */
  keys: string[];
  /** The folder's issuer: the organizationIdentifier its seal certificates name (an upload signed under another is refused). */
  issuer: string;
}

export type UploadAnswer =
  /** stored: write `token` only while `replaces` is still the stored copy (null: while none is stored). */
  | { ok: true; outcome: 'stored'; token: string; iat: number; exp: number; replaces: string | null }
  | { ok: true; outcome: 'unchanged'; token: string; iat: number; exp: number }
  | { ok: false; status: 400 | 403 | 409 | 413 | 422 | 500 | 503; code: string; detail: string };

export function acceptStatusListUpload(input: {
  uri: string;
  body: string;
  registry: FolderRegistration[];
  current?: { token: string; iat: number } | null;
  now: Date;
  base?: string;
  subtle?: SubtleCrypto;
  /** The OBT issuer list (required): the signer's chain must reach it, under its pin (OBT-RCP-10-06). */
  trustAnchors: Uint8Array[];
  /** Required: for each of `trustAnchors`, by its place, the issuers the list names under it. Not given, or naming none: `no_issuer_list`. */
  trustAnchorIssuers: ReadonlyArray<readonly string[] | null | undefined>;
  /** For each authority, by its place: the certificate policy OIDs of the seals of each issuer under it (Part 3 OBT-RCP-10-08). Required. */
  trustAnchorPolicies: ReadonlyArray<Readonly<Record<string, readonly string[]>> | null | undefined>;
  /**
   * CRLs the host holds, and how it fetches an authority's own: a revoked signer is refused, an unread one waits (503).
   * Keep the last CRL that counted and pass it here until its nextUpdate: an authority's short outage then never stops
   * an issuer's uploads (its lists expire two hours after their iat).
   */
  revocationLists?: Uint8Array[];
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
}): Promise<UploadAnswer>;

export function spkiSha256(certificateDer: Uint8Array, subtle?: SubtleCrypto): Promise<string>;
export function folderOf(uri: string, base?: string): string | null;
/** Bits per entry of the list at an upload address: 1 under `<folder>/keys/` (a Business Key list), else 4. */
export function listBitsOf(uri: string, base?: string): 1 | 4;
