import type { SubtleCrypto } from './webCrypto.mjs';
/** The WebCrypto types the declarations name, from the platform's own `crypto` (no DOM library needed). */
export type { SubtleCrypto, CryptoKey, JsonWebKey } from './webCrypto.mjs';
import type { IssuerList, Standby } from './issuerList.mjs';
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
   * or a seal that has expired with no trusted time stamp in hand (the header step is `seal_expired`; `status` as before),
   * or a step other than `timestamp` and `binding` that did not run: no claim rules, no type metadata, no status read, a
   * revocation not checked (Part 6 OBT-CHK-5.1-04).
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
  /**
   * Part 3 OBT-RCP-9.6-02: the issuer has stopped, and the status was read as of its last list: the time of the stop
   * (ISO). The status step's code is then `as_of_last_list`. Else null.
   */
  statusAsOf: string | null;
  /** A time stamp from a trusted authority that holds: the chain was checked at `at` (ISO), not now (OBT-RCP-10-04). */
  timeStamp: { at: string; tsa: string } | null;
  steps: CheckStep[];
}

export interface CheckOptions {
  /**
   * The OBT issuer list in hand: the `list` that `readIssuerList` of ./issuer-list answered. This is the option to use.
   * The checker takes every set of anchors from it itself, at one time (Part 5 OBT-REG-5-05): a trusted time stamp's
   * time, or now; a time that the receipt states (its `iat`) never picks them. So: the receipt's chain against the
   * anchors of the trusted stamp's time (of now, with none); the status list's chain against the anchors of now (Part 3
   * OBT-RCP-9.3-03); the stops and the standby key at now (`standbyAt`, Part 5 OBT-REG-5-07). A receipt of an issuer
   * that moved to another authority, sealed under its old one and stamped before the move, chains to it, and its lists
   * that the new seal signs are read. When the list states the service that vouches for the receipt withdrawn after
   * the receipt's seal certificate began (Part 5 OBT-REG-6-04, `withdrawnAt`), the receipt is not relied on, with a
   * time stamp or with none: while the withdrawal is the current status, after a stop that follows it, and after a new
   * grant. When the chain reaches the service (at the stamp's time, now after a new grant, or through a stop), the
   * status step is `issuer_withdrawn` and the verdict "do not rely"; with no stamp while the service is withdrawn, the
   * anchors of now reach none: "an unknown issuer". The rule reads the seal certificate, not the time stamp. A status
   * list whose seal certificate began before such a withdrawal gives no status (`list_seal_revoked`). Anchors alone
   * cannot show it. A receipt whose seal has expired, with no trusted time stamp, and whose chain reaches no
   * anchor of now is "an unknown issuer", as with a seal that has not expired. Past the list's NextUpdate, it gives no
   * anchors: every receipt is "an unknown issuer" until the list is read again (Part 5 OBT-REG-5-06). Not with
   * trustAnchors, trustAnchorIssuers,
   * trustAnchorPolicies or standby (a TypeError: the list gives them); a value that readIssuerList did not answer is a
   * TypeError too; null is the option left out.
   */
  issuerList?: IssuerList | null;
  /**
   * Without `issuerList`: DER certificates of the OBT issuer list. None: every chain is "an unknown issuer"
   * (OBT-RCP-8-02). The same anchors are read at every time: for the receipt's chain at its time (the trusted time
   * stamp's, or now) and for the status list's chain now (9.3-03). Give those of now: a receipt of an issuer that moved
   * to another authority after its time stamp is then "an unknown issuer" (`issuerList` reads each time on its own). An
   * entry that the checker's reader cannot read is skipped: the chain then reaches no authority through it. To see a
   * broken set-up at once, run `anchorsOf(list, 'trustAnchors')` when the list is loaded: it throws a TypeError that
   * names the entry. A value that is no list is a TypeError of the check itself.
   */
  trustAnchors?: Uint8Array[];
  /**
   * Without `issuerList`: for each of `trustAnchors`, by its place, the organizationIdentifiers of the issuers the OBT
   * issuer list names under it (OBT-RCP-10-06). A chain to that anchor whose seal names another identifier, or none, is
   * "an unknown issuer". null or absent for an anchor: its entry names no issuer, and it admits no seal. The option not
   * given: no anchor admits any seal, so every chain is "an unknown issuer" (the authority alone vouches for no one).
   */
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  /**
   * Part 3 OBT-RCP-10-08: for each authority of `trustAnchors`, by its place, the certificate policy OIDs of the seal
   * certificates of each issuer under it: `{ <organizationIdentifier>: [OIDs] }` (the issuer list gives it:
   * `trustAnchorsAt`). A certificate is a seal only when it holds one of them and no extended key usage for a
   * website, a client or e-mail. Left out, or with no entry for the issuer: no certificate is a seal.
   */
  trustAnchorPolicies?: ReadonlyArray<Readonly<Record<string, readonly string[]>> | null | undefined>;
  /**
   * Without `issuerList`: Part 3 clause 9.6: the issuers that have stopped and the OBT standby key, as `standbyAt(list,
   * 'receipt', now)` of the issuer list gives them (of another kind, or with a stop after `now`: a TypeError). With it,
   * a receipt of a stopped issuer with a trusted time stamp from the start of the granted run that ends at the stop
   * (`from`) to before the stop chains to the issuer as it was listed then (the anchor and the policies of its last
   * granted status), and its status is read from the issuer's last list or from a copy that the standby key signed:
   * "valid as of the last list" (`statusAsOf`). A stopped issuer is read this way only: anchors in hand that still name
   * it (read before the stop, or those of the time stamp's time) are not read for it, so its receipt with no such time
   * stamp is "unknown issuer", its seal expired since or not, as for a checker that holds no such anchors (Part 5
   * OBT-REG-5-07). A stop's `withdrawn` (the withdrawals of its service, as standbyAt gives them): a receipt whose seal
   * certificate began before one is `issuer_withdrawn`, "do not rely" (Part 5 OBT-REG-6-04); left out, none. Left out:
   * neither is read (it fails closed).
   */
  standby?: Standby;
  now?: Date;
  /**
   * The rules of Annex A.1, clause 5 and the country annex (the package's `./rules`). They get the claims AS SIGNED, in
   * their two levels. The claims pass only with `ok` true and no failure; an answer in another form is a refusal.
   */
  checkClaims?: (claims: Record<string, unknown>) => { ok: boolean; failures: string[] };
  /** The bytes of the receipt type's metadata file. */
  typeMetadata?: Uint8Array;
  /**
   * Reads a status list token (statuslist+jwt) at its URI. With `fetchCrl`, the only network a check uses (OBT-RCP-8-01).
   * Neither is called for a receipt whose chain reaches no listed issuer: the address is that issuer's own word.
   */
  fetchStatusList?: (uri: string) => Promise<string>;
  /**
   * The bytes of the document in hand (step 9), a `Uint8Array`. The option is read once, at the top of the check: a
   * value that is no bytes is a TypeError there, before anything is read or fetched; a value that is false is no file
   * in hand. An e-invoice is read within the bounds of `xmlCanonical.mjs` (32 MB, 1,000,000 nodes, a canonical form of
   * at most 16 characters for each byte of the file): a file past one is `xml_unreadable`.
   */
  document?: Uint8Array;
  /** The receipt's RFC 3161 time stamp: the bytes served at `<address>/timestamp` (application/timestamp-reply). */
  timeStamp?: Uint8Array;
  /**
   * DER certificates of the trusted (qualified) time-stamp authorities. A stamp from another one is not relied on. A
   * unit that the list names by itself is relied on with no revocation list read: the list's own status of that
   * service is its revocation. An entry that the checker's reader cannot read is skipped; then a stamp whose chain
   * ends at a unit's own entry is not relied on (`stamp_not_checked`): the unreadable entry may be the certificate
   * that issued the unit. `anchorsOf(list, 'timeStampAnchors')` says at once that an entry cannot be read.
   */
  timeStampAnchors?: Uint8Array[];
  /**
   * DER CRLs a holder passes along (OBT-RCP-10-07), beside the ones `fetchCrl` reads (two for each certificate of the
   * chain, at most 10). Of the given ones the first 8 entries are read, and an entry that cannot be read is one of
   * them: put the lists that matter first. Each one its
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
  /**
   * `do_not_rely` for a key: a status other than valid, or a step other than `holder` that did not run (no claim rules,
   * no type metadata, no status read, a revocation not checked: Part 6 OBT-CHK-5.1-04 and 5.3-03).
   */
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
  /**
   * Part 1 OBT-KEY-9-03: the issuer has stopped less than KEY_STOPPED_WINDOW_S ago, and the status was read as of its
   * last list: the time of the stop (ISO). The status step's code is then `as_of_last_list`. Else null.
   */
  statusAsOf: string | null;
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
 * A place where the check does not read OBT-KEY-8-04 for a Business Key. `permit`, `part`, `standing_step`, `copy` (a
 * copy of a note, Part 4 OBT-PRS-5.1-12, version 1 draft), `issued` (as issued, in the issuer test, Part 6
 * OBT-CHK-7.5-06): the key carries no KB-JWT there (OBT-KEY-6.1-01). `step`: beside a deal step, whose signature proves the key.
 */
export type KeyBeside = 'step' | 'permit' | 'part' | 'standing_step' | /** Version 1 (draft). @experimental */ 'copy' | 'issued';
/** Each place of `beside`, with its words. */
export const KEY_BESIDE: Readonly<Record<KeyBeside, string>>;
/** The places where a key that carries a KB-JWT is refused at `parse` (`key_binding`). Beside a deal step 8-04 is not applied to it. */
export const KEY_BESIDE_NO_KB: readonly ['permit', 'part', 'standing_step', 'copy', 'issued'];

export interface KeyCheckOptions {
  /**
   * As `CheckOptions.issuerList`, for the kind `key`: the option to use. A key's chain is checked now (OBT-KEY-8-01),
   * so the checker reads the anchors of now, with the facts that each service names (Part 1 OBT-KEY-10-01), and the
   * stops at now (Part 1 OBT-KEY-9-03). When the list states the service that vouches for the key withdrawn after the
   * key's seal certificate began (Part 5 OBT-REG-6-04), the key is not relied on: after a new grant or a stop, the
   * status step is `issuer_withdrawn` and the verdict "do not rely", and `keySealOf` answers `sealed: false` with that
   * code; while the service is withdrawn, the anchors of now reach none: "an unknown issuer". Past the list's
   * NextUpdate, no anchors: every key is "an unknown issuer" until the list is read again (Part 5 OBT-REG-5-06). Not
   * with trustAnchors, trustAnchorIssuers, trustAnchorPolicies,
   * trustAnchorFacts or standby (a TypeError: the list gives them); null is the option left out.
   */
  issuerList?: IssuerList | null;
  /**
   * Without `issuerList`: as `CheckOptions.trustAnchors`, read now (a key's chain is checked now, OBT-KEY-8-01): give
   * those of now. An entry that the reader cannot read is skipped; `anchorsOf` says so at once.
   */
  trustAnchors?: Uint8Array[];
  trustAnchorIssuers?: ReadonlyArray<readonly string[] | null | undefined>;
  /**
   * Part 3 OBT-RCP-10-08: for each authority of `trustAnchors`, by its place, the certificate policy OIDs of the seal
   * certificates of each issuer under it: `{ <organizationIdentifier>: [OIDs] }` (the issuer list gives it:
   * `trustAnchorsAt`). A certificate is a seal only when it holds one of them and no extended key usage for a
   * website, a client or e-mail. Left out, or with no entry for the issuer: no certificate is a seal.
   */
  trustAnchorPolicies?: ReadonlyArray<Readonly<Record<string, readonly string[]>> | null | undefined>;
  /**
   * Without `issuerList`: Part 1 OBT-KEY-9-03: the issuers that have stopped and the OBT standby key, as
   * `standbyAt(list, 'key', now)` of the
   * issuer list gives them (of another kind, with a stop that names no facts, or with a stop after `now`: a TypeError).
   * With it, a key of an issuer that stopped less than KEY_STOPPED_WINDOW_S ago, issued at or before the stop and
   * sealed by a certificate that began at or before it, chains to the issuer as it was listed then (the anchor, the
   * policies and the facts of its last granted status: a fact that they do not name is not relied on), and its status
   * is read from the issuer's last list or from a copy that the standby key signed: "valid as of the last list"
   * (`statusAsOf`); after that, or for a key issued or sealed after the stop, `issuer_stopped` and "do not rely".
   * Anchors in hand that still name a stopped issuer are not read for it (Part 5 OBT-REG-5-07). A stop's `withdrawn`:
   * a key whose seal certificate began before one is `issuer_withdrawn`, "do not rely" (Part 5 OBT-REG-6-04); left
   * out, none. Left out: neither is read (it fails closed).
   */
  standby?: Standby;
  now?: Date;
  /**
   * The rules of Part 1 Annex A.1, clause 5 and Annex A.3 (the package's `./key-rules`). They get the claims AS SIGNED,
   * in their two levels. The claims pass only with `ok` true and no failure; an answer in another form is a refusal.
   */
  checkClaims?: (claims: Record<string, unknown>) => { ok: boolean; failures: string[] };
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
/** How deep the claims of a key, a receipt or a permit may nest (objects and lists), each disclosure in its place: a deeper document is `bad_disclosure` (Part 0 clause 9.1). */
export const CLAIMS_MAX_DEPTH: 64;
/**
 * The names that may stand at the top level of a Business Key as it is signed (OBT Part 0 clause 9.1). Every other
 * member is OBT's own, a member of `obt`: `rev_id`, `business`, `facts`, `checked`. The list allows a name; the claim
 * rules say which ones a key must hold.
 */
export const KEY_TOP: readonly ['iss', 'iss_reg_id', 'vct', 'vct#integrity', 'iat', 'nbf', 'exp', 'cnf', 'status', '_sd_alg'];
/**
 * The same for a Compliance Receipt. Its own members, in `obt`: `replaces`, `rev_id`, `document`, `seller`, `buyer`,
 * `made_by`, `decisions`, `withholding`, `checks`, `report`, `assurance`, `code_lists`, the block of a country annex (`pt`).
 */
export const RECEIPT_TOP: readonly ['iss', 'iss_reg_id', 'vct', 'vct#integrity', 'jti', 'iat', 'nbf', 'exp', 'status', '_sd_alg'];
/** OBT-KEY-8-04: a KB-JWT's iat within this many seconds of now. */
export const KEY_BINDING_MAX_AGE_S: number;
/** Part 1 OBT-KEY-9-03: a key of a stopped issuer is relied on for this many seconds after the stop, at most (7 days). */
export const KEY_STOPPED_WINDOW_S: number;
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
/**
 * Whether a check's steps show a step whose id and code `codes` names (step id to codes), read once; a list that
 * cannot be read shows nothing.
 * @experimental
 */
export function stepsShow(steps: unknown, codes: Readonly<Record<string, readonly string[]>>): boolean;
export function checkReceipt(compact: string, options?: CheckOptions): Promise<CheckResult>;

/**
 * For a caller's start-up: a list of the certificates that the checker itself holds (`trustAnchors`,
 * `timeStampAnchors`), read strictly. A TypeError for a list that is no list, and for an entry that is no certificate:
 * `<option>[<place>] is a certificate that the checker itself holds: these bytes are no certificate`. A check itself
 * skips such an entry, so one odd certificate of a real authority never stops every check.
 */
export { anchorsOf } from './x509.mjs';
export function b64urlToBytes(s: string): Uint8Array;
/** Step 9 alone: is `bytes` the document `document` (the receipt's `document` claim) names? null = not confirmed. A TypeError for `bytes` that are no `Uint8Array`. */
export function bindingOf(document: unknown, bytes: Uint8Array, subtle?: SubtleCrypto): Promise<{ ok: boolean | null; code: string; detail: string }>;
/** GOBL's short rule: JSON with sorted keys, no spaces (Part 3 clause 8.2 step 9). */
/**
 * Vets one signer now, on its own: its chain to the OBT issuer list under its pin, and its revocation (OBT-RCP-9.5-02).
 * With `issuerList` and `kinds`, also the withdrawals of the services that vouch for it (Part 5 OBT-REG-6-04).
 */
export function checkSignerNow(x5c: string[], options?: {
  /**
   * The OBT issuer list in hand (the `list` that `readIssuerList` answered): the chain shall reach the anchors of now of
   * one of `kinds`, and a seal certificate that began before a withdrawal of a service of its issuer, of one of
   * `kinds`, whose authority is on its chain (a certificate of it, the anchor it reaches, or, upward, the authority of
   * a service of the issuer whose key signed one of these: only what x5c and the list show), whatever that service's
   * status now, is refused (`withdrawn`), before any revocation list is read. Beside trustAnchors,
   * trustAnchorIssuers or trustAnchorPolicies, or a value that readIssuerList did not answer: a TypeError.
   */
  issuerList?: IssuerList | null;
  /** With `issuerList` (required there, a TypeError without it): the kinds of service, each once, that may vouch for the signer. */
  kinds?: ReadonlyArray<'receipt' | 'key'>;
  /** As `CheckOptions.trustAnchors`: an entry that the reader cannot read is skipped; `anchorsOf` says so at once. */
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
}): Promise<{ ok: true; detail: string } | { ok: false; code: 'bad_chain' | 'not_listed' | 'withdrawn' | 'revoked' | 'not_checked'; detail: string }>;
/**
 * The stop that the seal chain of a stopped issuer's list reaches (Part 3 OBT-RCP-9.6-03 (c)): from x5c to the anchor
 * of one of the issuer's stops, with its pin and policies, at the time of that stop, the latest stop first. No
 * revocation is read. The OBT host asks it before it signs a copy with the standby key (9.6-05).
 */
export function stoppedSealOf(x5c: string[], options: {
  /** What `standbyAt(list, kind, now)` of the issuer list gives, of either kind. */
  standby: Standby;
  /** The organizationIdentifier of the issuer whose list it is. */
  issuer: string;
  now?: Date;
  subtle?: SubtleCrypto;
}): Promise<{ ok: true; at: Date; from: Date; detail: string } | { ok: false; code: 'not_stopped' | 'bad_chain' | 'not_listed'; detail: string }>;

/** A value of a document as words in a detail, never a throw: a text as it is, a number, true, false or null as JSON writes it, a list or an object by its kind only. */
export function shownValue(value: unknown): string;
/** The words of an error that a caller's own function threw (a fetcher), never a throw of its own. */
export function messageOf(error: unknown): string;
/** GOBL's short rule for a body's digest (sorted keys, no spaces). Throws a RangeError for a body that nests deeper than CLAIMS_MAX_DEPTH (Part 3 clause 8.2 step 9); `bindingOf` answers `gobl_unconfirmed` for it. */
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
 * key's check (the form, the chain to the list with the pins and the seal policies, the seal's signature), and with
 * the issuer list in hand, no withdrawal of the vouching service after the key's seal certificate began (code
 * `issuer_withdrawn`, Part 5 OBT-REG-6-04). It reads no network. A receiver asks it before it spends a nonce on a call
 * (`checkCall`'s `keySealed`).
 */
export function keySealOf(compact: unknown, options?: Pick<KeyCheckOptions, 'issuerList' | 'trustAnchors' | 'trustAnchorIssuers' | 'trustAnchorPolicies' | 'standby' | 'now' | 'subtle'>): Promise<{ sealed: true; keyDigest: string; detail: string } | { sealed: false; code: string; detail: string }>;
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
