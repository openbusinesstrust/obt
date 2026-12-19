import type { SubtleCrypto, CryptoKey } from './webCrypto.mjs';
import type { IssuerList } from './issuerList.mjs';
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
  /**
   * The OBT issuer list in hand: the `list` that `readIssuerList` of ./issuer-list answered. This is the option to use.
   * The signer's chain shall reach the anchors of now of a kind of service that may sign the list at `uri` (`keys/`:
   * the Business Key service; `permits/`: the receipt or the Business Key service; any other: the receipt service),
   * and a seal certificate that began before a withdrawal of a service of its issuer, of those kinds, whose authority
   * is on its chain (a certificate of it, the anchor it reaches, or, upward, the authority of a service of the issuer
   * whose key signed one of these: only what x5c and the list show), whatever that service's status now, is refused
   * (403 `issuer_withdrawn`, Part 5 OBT-REG-6-04, Part 3 OBT-RCP-9.5-02). Beside the three anchor options, or a value
   * that readIssuerList did not answer: a TypeError. Without `now`: a TypeError. Past its NextUpdate: 500
   * `no_issuer_list`.
   */
  issuerList?: IssuerList | null;
  /** Without issuerList (required then): the authorities of the OBT issuer list; the signer's chain reaches one, under its pin (OBT-RCP-10-06). They show no withdrawal. */
  trustAnchors?: Uint8Array[];
  /** Without issuerList (required then): for each of `trustAnchors`, by its place, the issuers the list names under it. Not given, or naming none: `no_issuer_list`. */
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  /** Without issuerList (required then): for each authority, by its place, the certificate policy OIDs of the seals of each issuer under it (Part 3 OBT-RCP-10-08). */
  trustAnchorPolicies?: ReadonlyArray<Readonly<Record<string, readonly string[]>> | null | undefined>;
  /**
   * CRLs the host holds, and how it fetches an authority's own: a revoked signer is refused, an unread one waits (503).
   * Keep the last CRL that counted and pass it here until its nextUpdate: an authority's short outage then never stops
   * an issuer's uploads (its lists expire two hours after their iat).
   */
  revocationLists?: Uint8Array[];
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
}): Promise<UploadAnswer>;

export function spkiSha256(certificateDer: Uint8Array, subtle?: SubtleCrypto): Promise<string>;
/**
 * The folder of an upload address under `base`, or null when the host serves no such address: also when its second
 * segment is not `keys`, `permits` or `standby` but becomes one of them when its case is folded or the dots at its end
 * are dropped (`Keys`, `STANDBY`, `permits.`), which a store that folds case or drops those dots would read as that one
 * (Part 3 OBT-RCP-9.5-02); and when it ends at one of them (`<folder>/keys`): lists live under `keys/` and `permits/`
 * (Part 1 OBT-KEY-9-02, Part 2 OBT-PMT-9-02).
 */
export function folderOf(uri: string, base?: string): string | null;
/** Bits per entry of the list at an upload address: 1 under `<folder>/keys/` (a Business Key list) and `<folder>/permits/` (a permit list), else 4. */
export function listBitsOf(uri: string, base?: string): 1 | 4;

/** The folder and the key of a standby certificate's address (Part 3 OBT-RCP-9.6-08): `<base><folder>/standby/<k>`. */
export function standbyAddressOf(uri: string, base?: string): { folder: string; key: string } | null;

export type StandbyUploadAnswer =
  /** stored: write `body` only while `replaces` is still the stored body (null: while none is stored). */
  | { ok: true; outcome: 'stored'; body: string; key: string; replaces: string | null }
  | { ok: true; outcome: 'unchanged'; body: string; key: string }
  | { ok: false; status: 400 | 403 | 409 | 413 | 422 | 500 | 503; code: string; detail: string };

/**
 * The OBT host's check of the upload of a standby certificate (Part 3 OBT-RCP-9.6-08): the body is a JSON array of
 * [the standby certificate, the seal, its chain] in base64 DER, kept as its JSON text with no white space (the answer's
 * `body`); the seal is checked as a list's signer is (9.5-02); the standby certificate meets 9.6-01 and holds the key
 * that the issuer list names. It replaces a kept one only when it ends later, holds another standby key, or the kept
 * one cannot be read (409 not_newer otherwise).
 */
export function acceptStandbyCertificateUpload(input: {
  uri: string;
  body: string;
  registry: FolderRegistration[];
  /** The body stored at `uri` now (as an earlier answer's `body` gave it), or null. */
  current?: string | null;
  /**
   * Without issuerList (required then): the certificate that the issuer list in hand names as the standby key
   * (standbyAt of ./issuer-list), or null. With issuerList the host takes it from the list (beside it: a TypeError).
   */
  standbyCertificate?: Uint8Array | null;
  now: Date;
  base?: string;
  subtle?: SubtleCrypto;
  /**
   * The OBT issuer list in hand (the option to use): the seal is read against the anchors of now of the receipt and
   * the Business Key services, and refused when it began before a withdrawal of a service of its issuer, of either
   * kind, whose authority is on its chain (as for acceptStatusListUpload), whatever that service's status now (403
   * `issuer_withdrawn`).
   * The standby key is the one that the list names now. Beside the anchor options or standbyCertificate: a TypeError.
   * Past its NextUpdate: 500 `no_issuer_list`.
   */
  issuerList?: IssuerList | null;
  trustAnchors?: Uint8Array[];
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  trustAnchorPolicies?: ReadonlyArray<Readonly<Record<string, readonly string[]>> | null | undefined>;
  revocationLists?: Uint8Array[];
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
}): Promise<StandbyUploadAnswer>;

/**
 * The status lists that the OBT host keeps at an address (Part 3 OBT-RCP-9.6-05), of the tokens it stored there: the
 * newest; each dated after the issuer list's ListIssueDateTime less 300 seconds (Part 5 OBT-REG-5-02), and the newest
 * dated at or before that time; and the newest dated at or before each stop of the folder's issuer for the address's
 * kind that the issuer list states, whatever the time (statedStopsOf). Of a run of lists with the same values (x5c,
 * status_list, ttl and life, as exact text), only the first (and the newest): a copy holds no time of its list. Every
 * list when the issuer list is past its NextUpdate or the registry names no issuer for the folder; the newest alone at
 * a permit list's address. The tokens to keep, in the order given. An address that is not a list's, lists that are not
 * an array of text, a token that is no JWS for the address with an iat and an exp in whole seconds, two with the same
 * iat, an issuer list that readIssuerList did not read, or a now that is no Date: a TypeError.
 */
export function listsToKeep(input: {
  uri: string;
  /** The tokens stored at `uri`, in any order, as acceptStatusListUpload stored them. */
  lists: readonly string[];
  /** The OBT issuer list in hand, as readIssuerList of ./issuer-list read it. */
  issuerList: IssuerList;
  registry: FolderRegistration[];
  now: Date;
  base?: string;
}): string[];

/**
 * A fresh copy of the last list of an issuer that has stopped, signed with the OBT standby key (Part 3
 * OBT-RCP-9.6-05): of the lists kept at the address (listsToKeep), the newest dated at or before the issuer's latest
 * stop for the kind, never an older one (when it fails a check, there is no copy); its sub, ttl and status_list; iat
 * now; exp keeps its life; x5c the kept standby certificate of its seal, then its x5c. Only for a receipt or key list
 * whose seal chain reaches the issuer's stop as a checker reads it (stoppedSealOf); never a permit's list, under
 * `permits/` (Part 2 OBT-PMT-9-04).
 */
export function standbyCopyOf(input: {
  uri: string;
  /** The issuer's lists kept at `uri`, as they came, in any order; or one. */
  last: string | readonly string[];
  /** The bodies kept under `<folder>/standby/`, by the key of their address. */
  certificates: Readonly<Record<string, string>>;
  /** The private key of the standby key (ECDSA P-256). */
  standbyKey: CryptoKey;
  /** The OBT issuer list, as readIssuerList of ./issuer-list read it. */
  list: IssuerList;
  registry: FolderRegistration[];
  now: Date;
  base?: string;
  subtle?: SubtleCrypto;
}): Promise<{ ok: true; token: string; iat: number; exp: number; /** The iat of the issuer's list that the copy holds. */ listIat: number } | { ok: false; code: 'bad_uri' | 'unknown_folder' | 'no_standby_key' | 'not_stopped' | 'bad_last_list' | 'no_standby_certificate' | 'wrong_standby_key'; detail: string }>;
