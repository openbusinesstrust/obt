/** The OBT host's upload check (B3 OBT-RCP-9.5-02). See host.mjs. */
export const OBT_STATUS_BASE: string;
export const MAX_TOKEN_CHARS: number;

export interface FolderRegistration {
  folder: string;
  /** base64url SHA-256 of each registered key's SubjectPublicKeyInfo (spkiSha256). */
  keys: string[];
}

export type UploadAnswer =
  /** stored: write `token` only while `replaces` is still the stored copy (null: while none is stored). */
  | { ok: true; outcome: 'stored'; token: string; iat: number; exp: number; replaces: string | null }
  | { ok: true; outcome: 'unchanged'; token: string; iat: number; exp: number }
  | { ok: false; status: 400 | 403 | 409 | 413 | 422; code: string; detail: string };

export function acceptStatusListUpload(input: {
  uri: string;
  body: string;
  registry: FolderRegistration[];
  current?: { token: string; iat: number } | null;
  now: Date;
  base?: string;
  subtle?: SubtleCrypto;
}): Promise<UploadAnswer>;

export function spkiSha256(certificateDer: Uint8Array, subtle?: SubtleCrypto): Promise<string>;
export function folderOf(uri: string, base?: string): string | null;
