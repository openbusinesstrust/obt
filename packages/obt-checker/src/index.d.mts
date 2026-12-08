/** The OBT receipt checker (Part 3 clause 8.2). See index.mjs. */
export type StepId = 'parse' | 'header' | 'signature' | 'timestamp' | 'revocation' | 'disclosures' | 'claims' | 'type' | 'time' | 'status' | 'binding';
export type StatusWord = 'valid' | 'invalid' | 'suspended' | 'withdrawn' | 'replaced' | 'corrected' | 'unknown';

export interface CheckStep {
  id: StepId;
  /** true passed, false failed, null not run. */
  ok: boolean | null;
  code: string;
  detail: string;
}

export interface CheckResult {
  /**
   * `do_not_rely` for a receipt: a status other than valid, or a certificate of the seal's chain on a revocation list
   * from a time after the one the receipt states, with no trusted time stamp from before it (`status` is then the status read, or null when none was read),
   * or a seal that has expired with no trusted time stamp in hand (the header step is `seal_expired`; `status` as before).
   */
  verdict: 'valid' | 'unknown_issuer' | 'do_not_rely' | 'not_valid';
  /** true only when all eleven steps ran. */
  complete: boolean;
  /** As the seal certificate names it (OBT-RCP-8-02); anchorIndex: which of `trustAnchors` the chain reached, -1 none. */
  issuer: { name: string | null; id: string | null; anchored: boolean; anchorIndex: number } | null;
  claims: Record<string, unknown> | null;
  status: StatusWord | null;
  /** The status list token's iat (seconds) when the status was read, else null. */
  statusListIat: number | null;
  /** That token's `exp` and `ttl`: how long a receiver may keep the list (`statusListUsable`). Else null. */
  statusListExp: number | null;
  statusListTtl: number | null;
  /** A time stamp from a trusted authority that holds: the chain was checked at `at` (ISO), not now (OBT-RCP-10-04). */
  timeStamp: { at: string; tsa: string } | null;
  steps: CheckStep[];
}

export interface CheckOptions {
  /** DER certificates of the OBT issuer list. None: every chain is "an unknown issuer" (OBT-RCP-8-02). */
  trustAnchors?: Uint8Array[];
  /**
   * For each of `trustAnchors`, by its place, the organizationIdentifiers of the issuers the OBT issuer list names under
   * it (OBT-RCP-10-06). A chain to that anchor whose seal names another identifier, or none, is "an unknown issuer".
   * null or absent for an anchor: its entry names no issuer, and it admits no seal. The option not given: no anchor
   * admits any seal, so every chain is "an unknown issuer" (the authority alone vouches for no one).
   */
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  /**
   * Part 3 OBT-RCP-10-08: for each authority of `trustAnchors`, by its place, the certificate policy OIDs of the seal
   * certificates of each issuer under it: `{ <organizationIdentifier>: [OIDs] }` (the issuer list gives it:
   * `trustAnchorsAt`). A certificate is a seal only when it holds one of them and no extended key usage for a
   * website, a client or e-mail. Left out, or with no entry for the issuer: no certificate is a seal.
   */
  trustAnchorPolicies?: ReadonlyArray<Readonly<Record<string, readonly string[]>> | null | undefined>;
  now?: Date;
  /** The rules of Annex A.1, clause 5 and the country annex (the package's `./rules`). */
  checkClaims?: (claims: Record<string, unknown>) => { failures: string[] };
  /** The bytes of the receipt type's metadata file. */
  typeMetadata?: Uint8Array;
  /**
   * Reads a status list token (statuslist+jwt) at its URI. With `fetchCrl`, the only network a check uses (OBT-RCP-8-01).
   * Neither is called for a receipt whose chain reaches no listed issuer: the address is that issuer's own word.
   */
  fetchStatusList?: (uri: string) => Promise<string>;
  /** The bytes of the document in hand (step 9). */
  document?: Uint8Array;
  /** The receipt's RFC 3161 time stamp: the bytes served at `<address>/timestamp` (application/timestamp-reply). */
  timeStamp?: Uint8Array;
  /** DER certificates of the trusted (qualified) time-stamp authorities. A stamp from another one is not relied on. */
  timeStampAnchors?: Uint8Array[];
  /**
   * DER CRLs a holder passes along (OBT-RCP-10-07), beside the ones `fetchCrl` reads (at most 8 of each). Each one its
   * issuer signed may show a revocation. It shows that a certificate was NOT revoked only to a checker that cannot fetch
   * that certificate's CRL (no `fetchCrl`, or no distribution point), and only when issued at or after the time checked.
   * The CRLs of the time-stamp authority go here too (OBT-RCP-7-11): for a certificate of the stamp's chain one of them
   * shows that it is not revoked now, to a checker that cannot fetch it, while the CRL is current now. With none, and
   * none fetched, the stamp is not relied on (`stamp_not_checked`).
   */
  revocationLists?: Uint8Array[];
  /**
   * Reads a DER CRL at a certificate's CRL distribution point (OBT-RCP-10-07). When given, each certificate's own point
   * is always read, once per check: an older CRL a holder passes cannot hide a newer one. With a time stamp, the points
   * of its authority's certificates are read too, only for a receipt that a listed issuer's seal signed.
   */
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
  subtle?: SubtleCrypto;
}

export const STATUS_WORDS: Readonly<Record<number, StatusWord>>;
export const STEP_IDS: readonly StepId[];

/** The Business Key checker (OBT Part 1 clause 8.2). */
export type KeyStepId = 'parse' | 'header' | 'signature' | 'revocation' | 'disclosures' | 'claims' | 'listed_facts' | 'type' | 'time' | 'status' | 'holder';

export interface KeyCheckStep {
  id: KeyStepId;
  /** true passed, false failed, null not run. */
  ok: boolean | null;
  code: string;
  detail: string;
}

export interface KeyCheckResult {
  verdict: 'valid' | 'unknown_issuer' | 'do_not_rely' | 'not_valid';
  /** true only when all eleven steps ran. With the option `beside`: the ten steps other than `holder`. */
  complete: boolean;
  issuer: { name: string | null; id: string | null; anchored: boolean; anchorIndex: number } | null;
  /**
   * The claims that the check relies on. With `trustAnchorFacts`: without the members of `business` and `facts` that
   * the issuer's service on the list does not name, and without their entries of `checked` (OBT-KEY-10-01).
   */
  claims: Record<string, unknown> | null;
  /**
   * OBT-KEY-10-01: the members that the key states and the issuer's service on the list does not name, by their path
   * (`facts.vat_number_valid`): not relied on, and not in `claims`. Empty when the service names each one, and when no
   * `trustAnchorFacts` was given (the list in hand names no facts: every fact is covered). null when the check did not
   * reach the step `listed_facts`, or the issuer is not on the list.
   */
  factsNotListed: string[] | null;
  /** One bit per key (OBT-KEY-8-02): 0 valid, 1 invalid. */
  status: 'valid' | 'invalid' | null;
  statusListIat: number | null;
  /** The `exp` and the `ttl` of the status list that was read (`statusListUsable`), else null. */
  statusListExp: number | null;
  statusListTtl: number | null;
  /** The key's name (OBT-KEY-6.4-01), the same for every presentation; null when the key, its KB-JWT included, cannot be parsed. */
  keyDigest: string | null;
  /**
   * A KB-JWT of the key's holder key, for this checker and nonce (8-04): true. None (when the check reached the holder
   * step), or refused: false. Not compared, or the check stopped before the holder step: null. With the option
   * `beside`: false for a key with no KB-JWT, null for a key with one (8-04 is not applied to it), never true.
   */
  holderBound: boolean | null;
  steps: KeyCheckStep[];
}

/**
 * A place where the check does not read OBT-KEY-8-04 for a Business Key. `permit`, `part`, `standing_step`: the key
 * carries no KB-JWT there (OBT-KEY-6.1-01). `step`: beside a deal step, whose signature proves the key.
 */
export type KeyBeside = 'step' | 'permit' | 'part' | 'standing_step';
/** Each place of `beside`, with its words. */
export const KEY_BESIDE: Readonly<Record<KeyBeside, string>>;
/** The places where a key that carries a KB-JWT is refused at `parse` (`key_binding`). Beside a deal step 8-04 is not applied to it. */
export const KEY_BESIDE_NO_KB: readonly ['permit', 'part', 'standing_step'];

export interface KeyCheckOptions {
  trustAnchors?: Uint8Array[];
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  /**
   * Part 3 OBT-RCP-10-08: for each authority of `trustAnchors`, by its place, the certificate policy OIDs of the seal
   * certificates of each issuer under it: `{ <organizationIdentifier>: [OIDs] }` (the issuer list gives it:
   * `trustAnchorsAt`). A certificate is a seal only when it holds one of them and no extended key usage for a
   * website, a client or e-mail. Left out, or with no entry for the issuer: no certificate is a seal.
   */
  trustAnchorPolicies?: ReadonlyArray<Readonly<Record<string, readonly string[]>> | null | undefined>;
  now?: Date;
  /** The rules of Part 1 Annex A.1, clause 5 and Annex A.3 (the package's `./key-rules`). */
  checkClaims?: (claims: Record<string, unknown>) => { failures: string[] };
  /** The bytes of the key type's metadata file. */
  typeMetadata?: Uint8Array;
  fetchStatusList?: (uri: string) => Promise<string>;
  revocationLists?: Uint8Array[];
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
  /** This checker, as a KB-JWT names it in `aud` (8-04). */
  audience?: string;
  /** The nonce this checker gave the business (8-04). */
  nonce?: string;
  /** An OpenID4VP presentation: a key with no KB-JWT is refused (HAIP 1.0 clause 6.1.1.1). */
  requireHolderBinding?: boolean;
  /**
   * The key is in a place where OBT-KEY-8-04 is not read: the holder step is `not_run` and does not make `complete`
   * false. A key with a KB-JWT is refused at `parse` in a place of KEY_BESIDE_NO_KB. The check THROWS a TypeError
   * when `audience`, `nonce` or `requireHolderBinding` is given with it (any value but undefined): these ask for
   * 8-04. The type does not say so.
   */
  beside?: KeyBeside;
  /**
   * OBT-KEY-10-01 (Part 5 OBT-REG-5-05): for each of `trustAnchors`, by its place, for each issuer (its
   * organizationIdentifier) the facts and identifiers that its service on the issuer list names: `trustAnchorFacts`
   * of trustAnchorsAt(list, now, 'key') (./issuer-list). A member of `business` or `facts` that the issuer's service
   * does not name is not relied on (see `factsNotListed`). Left out: the list in hand names no facts (`issuers.json`),
   * and every fact of Part 1 Annex A.3 is covered. The check THROWS a TypeError for a value in another form, and for
   * a list that has not one entry for each of `trustAnchors`.
   */
  trustAnchorFacts?: ReadonlyArray<Readonly<Record<string, readonly string[]>>>;
  subtle?: SubtleCrypto;
}

export const KEY_STEP_IDS: readonly KeyStepId[];
/** OBT-KEY-8-04: a KB-JWT's iat within this many seconds of now. */
export const KEY_BINDING_MAX_AGE_S: number;
/** Part 3 OBT-RCP-9.3-02: a status list token's `exp` at most this many seconds after its `iat` (the permit's reader refuses a longer one). */
export const STATUS_LIST_MAX_LIFE_S: number;
/** The members of the header of a receipt, of a Business Key and of an Agent Permit that an issuer issued: exactly these. */
export const SEALED_HEADER: readonly ['alg', 'iat', 'typ', 'x5c'];
/** The members of the header of an issuer's status list token: exactly these. */
export const STATUS_LIST_HEADER: readonly ['alg', 'typ', 'x5c'];
/**
 * The object has exactly the members of the list, and no other (`names` in any order, each once). A symbol member, a
 * member that is not enumerable and an inherited member each count as a member more; a list and null have not.
 */
export function hasExactly(object: unknown, names: readonly string[]): boolean;
/**
 * OBT-KEY-8-04 (and OBT-PMT-8.3-06): the KB-JWT a Business Key or an Agent Permit is shown with. `noun` ('key' or
 * 'permit') names which in the answer's words. ok null: no audience or nonce given to compare.
 */
export function holderBindingOf(subtle: SubtleCrypto, kbJws: unknown, shown: string, cnf: unknown,
  options: { audience?: string; nonce?: string; requireHolderBinding?: boolean }, now: Date, noun?: string): Promise<{ ok: boolean | null; code: string; detail: string }>;
export function checkKey(compact: string, options?: KeyCheckOptions): Promise<KeyCheckResult>;
export function keyDigestOf(compact: string, subtle?: SubtleCrypto): Promise<string>;
/** The steps of a key's check, but `holder`, that are not in the list exactly once with `ok` true (Part 1 clause 8.2). */
export function keyStepsNotMade(steps: unknown): Exclude<KeyStepId, 'holder'>[];
/**
 * For a key's check that says it is not complete: what shows that more than the key binding was left out, in words.
 * Empty: each step but `holder` was made, and the list holds nothing more but one `holder` step with `ok` null.
 */
export function keyCheckGaps(steps: unknown): string[];
export function checkReceipt(compact: string, options?: CheckOptions): Promise<CheckResult>;
export function b64urlToBytes(s: string): Uint8Array;
/** Step 9 alone: is `bytes` the document `document` (the receipt's `document` claim) names? null = not confirmed. */
export function bindingOf(document: unknown, bytes: Uint8Array, subtle?: SubtleCrypto): Promise<{ ok: boolean | null; code: string; detail: string }>;
/** GOBL's short rule: JSON with sorted keys, no spaces (Part 3 clause 8.2 step 9). */
/** Vets one signer now, on its own: its chain to the OBT issuer list under its pin, and its revocation (OBT-RCP-9.5-02). */
export function checkSignerNow(x5c: string[], options?: {
  trustAnchors?: Uint8Array[];
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  /**
   * Part 3 OBT-RCP-10-08: for each authority of `trustAnchors`, by its place, the certificate policy OIDs of the seal
   * certificates of each issuer under it: `{ <organizationIdentifier>: [OIDs] }` (the issuer list gives it:
   * `trustAnchorsAt`). A certificate is a seal only when it holds one of them and no extended key usage for a
   * website, a client or e-mail. Left out, or with no entry for the issuer: no certificate is a seal.
   */
  trustAnchorPolicies?: ReadonlyArray<Readonly<Record<string, readonly string[]>> | null | undefined>;
  revocationLists?: Uint8Array[];
  fetchCrl?: (uri: string) => Promise<Uint8Array>;
  now?: Date;
  subtle?: SubtleCrypto;
}): Promise<{ ok: true; detail: string } | { ok: false; code: 'bad_chain' | 'not_listed' | 'revoked' | 'not_checked'; detail: string }>;

export function goblShortCanonical(value: unknown): string;
export function bytesToB64url(bytes: Uint8Array): string;

export type { TimeStampRead } from './timestamp.mjs';

/** Shared with host.mjs: a compact JWS read, ES256 with a certificate's key, the status list's bounded inflate. */
/**
 * A text read as sent (Part 3 OBT-RCP-8.3-02, 9.3-01): the text itself, or a RangeError when it has white space before
 * or after it, a line end too. Nothing is trimmed.
 */
export function asSent(text: unknown): string;
/**
 * Part 4 OBT-PRS-6-03: is this Business Key sealed by an issuer on the OBT issuer list? The first three steps of the
 * key's check (the form, the chain to the list with the pins and the seal policies, the seal's signature). It reads
 * no network. A receiver asks it before it spends a nonce on a call (`checkCall`'s `keySealed`).
 */
export function keySealOf(compact: unknown, options?: Pick<KeyCheckOptions, 'trustAnchors' | 'trustAnchorIssuers' | 'trustAnchorPolicies' | 'now' | 'subtle'>): Promise<{ sealed: true; keyDigest: string; detail: string } | { sealed: false; code: string; detail: string }>;
/**
 * May a receiver still rely on a status list that it read at `readAt`? Until the list's `exp`, and for at most `ttl`
 * seconds after the read. A list with no `ttl` counts only in the second in which it was read.
 */
/** A receipt's or a key's status list is not read when its `iat` is more than this many seconds after the check (`list_not_yet`). */
export const STATUS_LIST_MAX_AHEAD_S: number;
export function statusListUsable(list: { exp: number | null; ttl: number | null } | null | undefined, readAt: number, now: number): boolean;
export function decodeJws(jws: string): { header: Record<string, unknown>; payload: Record<string, unknown>; signingInput: Uint8Array; signature: Uint8Array };
export function verifyEs256(subtle: SubtleCrypto, cert: unknown, jws: { signingInput: Uint8Array; signature: Uint8Array }): Promise<boolean>;
export function inflate(bytes: Uint8Array): Promise<Uint8Array>;
/** Shared with permit.mjs: the time of a check, the caller's `now` or the clock. A `now` that is no Date, or a Date that holds no time, is a TypeError. */
export function nowOf(options: { now?: Date }): Date;
/** Shared with permit.mjs: the header of a document an issuer issued (typ, alg, x5c, iat, no crit); null when it holds. */
export function headerProblemOf(jws: { header: Record<string, unknown>; payload: Record<string, unknown> }): string | null;
