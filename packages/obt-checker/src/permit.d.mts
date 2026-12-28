import type { SubtleCrypto, JsonWebKey } from './webCrypto.mjs';
/** The check of an Agent Permit that a business signed with its holder key (OBT Part 2 clause 8.3). See permit.mjs. */
import type { StepPermitSigner } from './step.mjs';

/** The result of the check of the Business Key that the permit's `sub_id` names (checkKey), or what stands for it. */
export interface PermitKey {
  verdict: string; keyDigest: string | null;
  claims: { cnf?: { jwk?: JsonWebKey }; business?: { country?: string; legal_form?: string; tax_id?: string } } | null;
  /**
   * The `complete` of the key's check, when the caller gives it. `true`, or left out: as with no word on it. Any other
   * value says "not complete": the permit is relied on only when `steps` show that the key binding is the one step
   * left out (each other step of Part 1 clause 8.2 there once and passed, and nothing more in the list but one
   * `holder` step with `ok` null). Otherwise: `key_not_complete`, do not rely.
   */
  complete?: boolean;
  /** The steps of the key's check: read only when `complete` says "not complete". */
  steps?: ReadonlyArray<{ id: string; ok: boolean | null; code?: string; detail?: string }>;
}
export interface PermitCheckOptions {
  key?: PermitKey; now?: Date;
  /**
   * The claim rules (the permit rules bundle's `checkPermitClaims`). They get the claims AS SIGNED, the one disclosure in
   * its place: the names of the top level, and the permit's own members in `obt` (OBT Part 0, the naming rule). An
   * answer that is not `{ ok, failures }`, or that says `ok` false, is a refusal (`bad_claims`).
   */
  checkClaims?: (claims: unknown, options: { signer: 'business' }) => { ok: boolean; failures: string[] };
  typeMetadata?: Uint8Array; fetchStatusList?: (uri: string) => Promise<string | null>;
  /**
   * A KEPT status list token (Part 2 OBT-PMT-8.4-01): the one that the receiver of a deal step read in its check of
   * the step, and kept with it. With it the check fetches nothing, and reads this token for `now` by every rule of
   * 9-03. What is no text is a list that cannot be read.
   */
  statusListToken?: unknown;
  /**
   * The checker's own clock (version 1, draft), when `now` is a time in the past: a later checker reads for the time
   * of a step. A status list that is dated more than 300 seconds after it is not read (`list_not_yet`); a list from
   * after `now` and not after the clock is read (Part 2 OBT-PMT-9-01). Left out, the clock is `now`.
   * @experimental
   */
  currentTime?: Date;
  /**
   * The receiver's cancel notes (version 1, draft): the time it took a cancel note for that permit of that business
   * (`subId`: the permit's own `sub_id`), or null. `makeCancelStore().cancelledAt` of `./cancel` is this hook. A time:
   * the status step fails with `permit_cancelled`, and no list is read (no two clocks are compared). Give it only to
   * the check of a call or a step as it arrives, never to a check for a past time.
   * @experimental
   */
  cancelledAt?: (permitDigest: string, subId: string) => number | null | undefined | Promise<number | null | undefined>;
  act?: string; audience?: string; nonce?: string; requireHolderBinding?: boolean; subtle?: SubtleCrypto;
}
export type PermitVerdict = 'valid' | 'not_valid' | 'do_not_rely' | 'unknown_issuer';
export interface PermitStep { id: string; ok: boolean | null; code: string; detail: string }
export interface PermitCheckResult {
  verdict: PermitVerdict; complete: boolean;
  /** The permit's claims as ONE flat object (the names of its top level and the members of `obt`), the disclosure in its place; null before the claims step, and for a permit outside its two levels. */
  claims: Record<string, unknown> | null;
  status: 'valid' | 'invalid' | null;
  statusListIat: number | null; permitDigest: string | null; holderBound: boolean | null;
  /** The `exp` and the `ttl` of the status list whose answer the status step read (`statusListUsable`), else null. */
  statusListExp: number | null;
  statusListTtl: number | null;
  /** The status list token whose answer the status step read, as it came; else null. A receiver keeps it with a step (8.4-01). */
  statusListToken: string | null;
  /** The KB-JWT's payload AS SIGNED when the holder step ran and did not refuse it, else null. A receiver reads the nonce
   * there, and the call that it names with `callNamedBy` of `./present` (Part 4), never `obt.call` by hand; this check
   * reads neither. */
  kbClaims: Record<string, unknown> | null;
  /** When valid: the input `signer` of checkStep for a step the permit's agent signed. */
  signer: StepPermitSigner | null;
  steps: PermitStep[];
}
/**
 * The names that may stand at the top level of a permit as it is signed: the registered names, SD-JWT VC's, `_sd_alg`, and
 * the claims of an attestation that OBT uses. Every other member is a member of `obt`. The list allows a name; the claim
 * rules say which ones a permit must hold.
 */
export const PERMIT_TOP: readonly ['iss', 'vct', 'vct#integrity', 'iat', 'nbf', 'exp', 'cnf', 'status', '_sd_alg', 'iss_reg_id', 'adm_nbf', 'adm_exp', 'subAttrs'];
export const PERMIT_STEP_IDS: readonly string[];
/** Part 3 OBT-RCP-9.3-02: a status list token's `exp` at most this many seconds after its `iat`. */
export const STATUS_LIST_MAX_LIFE_S: number;
/** Every code a step can give when it does not pass, by step (Part 6 clause 6.9). */
export const PERMIT_CODES: Readonly<Record<string, readonly string[]>>;
export function checkPermit(compact: string, options?: PermitCheckOptions): Promise<PermitCheckResult>;
/** The permit digest (OBT-PMT-6.4-01). */
export function permitDigestOf(compact: string, subtle?: SubtleCrypto): Promise<string>;
/**
 * The value at `idx` of a status list that a business signed with its holder key, with no certificate (a list of
 * permits: 1 bit, OBT-PMT-9-03; a list of standing steps: 4 bits, Part 11 OBT-TRM-10-02). `{ ok: false, detail }` for a
 * list that cannot be read; `{ ok: true, expired: true, iat, exp, detail }` for a list whose `exp` is not after `now`;
 * else `{ ok: true, value, iat, exp, ttl }`. What a value means is the caller's.
 */
export function readHolderStatusList(subtle: SubtleCrypto, token: unknown, options: {
  uri: string; idx: number; holderJwk: unknown; now: Date; bits: 1 | 2 | 4 | 8;
  words?: { rule: string; bitsRule: string; signer: string; entry: string };
}): Promise<{ ok: false; detail: string } | { ok: true; expired: true; iat: number; exp: number; ttl: number; detail: string } | { ok: true; expired?: undefined; value: number; iat: number; exp: number; ttl: number }>;
