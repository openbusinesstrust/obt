/**
 * The ONE place that knows where OBT's own names are in a JWT (OBT Part 0, the naming rule): the top level holds only
 * names that IANA registers with the meaning that OBT uses, SD-JWT's and SD-JWT VC's names, in an attestation the
 * claims of ETSI TS 119 472-1 that OBT uses (EAA_NAMES), and `obt`; every name of OBT's own is a member of `obt`. See
 * obtClaim.mjs.
 */
export const OBT_CLAIM: 'obt';
/** The registered names, and SD-JWT's and SD-JWT VC's, that may stand at the top level of an OBT document that is a JWT. */
export const TOP_NAMES: readonly ['iss', 'iat', 'nbf', 'exp', 'jti', 'aud', 'cnf', 'status', 'nonce', 'sd_hash', '_sd', '_sd_alg', 'vct', 'vct#integrity'];
export type TopName = (typeof TOP_NAMES)[number];
/**
 * The claims of ETSI TS 119 472-1 that OBT uses with their meaning there: in an SD-JWT VC attestation (key, permit,
 * receipt) they stand at the top level too (OBT Part 0 clause 9.1). A name of either list never stands in `obt`.
 */
export const EAA_NAMES: readonly ['iss_reg_id', 'adm_nbf', 'adm_exp', 'subAttrs'];
export type EaaName = (typeof EAA_NAMES)[number];
/**
 * The claims of a payload as its reader reads them: `claims` is ONE flat object (the standard claims of the top level
 * and the members of `obt`; the two levels share no name), `own` the members of `obt` alone. A refusal's `detail` holds
 * no text of the document's own choosing.
 */
export type ClaimsRead = { ok: true; claims: Record<string, unknown>; own: Record<string, unknown> } | { ok: false; detail: string };
/** `top`: the names that this document may hold at its top level. A name that is none of TOP_NAMES or EAA_NAMES: a TypeError. */
export function readClaims(payload: unknown, top?: readonly (TopName | EaaName)[]): ClaimsRead;
/** The payload of a compact JWS or of an SD-JWT, read as claims (for a reader that only peeks). */
export function readClaimsOfCompact(compact: unknown, top?: readonly (TopName | EaaName)[]): ClaimsRead;
/**
 * For a function that takes a document's members as ONE flat object: a TypeError when `value` holds `obt` (it is the
 * payload as signed). `what` names the argument in the error. It answers `value`.
 */
export function notAsSigned<T>(value: T, what: string): T;
/** What claim rules answer: the claims pass only with `ok` true and no failure. */
export type ClaimRuling = { ok: boolean; failures: string[] };
/**
 * The failures that rules name when `run` runs them: their answer held to its form ({ ok, failures }); `thrown` for
 * rules that throw. It never throws. `held` gets an answer that was held to its form.
 */
export function failuresOfRules(run: () => unknown, thrown: string, held?: (answer: Record<string, unknown>) => void): string[];
/**
 * The claims step of an attestation that takes claim rules (a Business Key, a Compliance Receipt, an Agent Permit).
 * The rules get the claims AS SIGNED (and `ruleArgs`); their answer is held to its form; then the claims are read as
 * ONE flat object. `claims` is null for claims outside the two levels, with rules and with none. It does not throw
 * for a value of `signed`, nor for what the rules answer or throw.
 */
export function ruledClaims<A extends unknown[]>(
  signed: unknown, top: readonly (TopName | EaaName)[], checkClaims?: ClaimRules<A> | null, ...ruleArgs: A
): { ruled: boolean; failures: string[]; claims: Record<string, unknown> | null };
/**
 * Claim rules: they get the claims as signed, and `ruleArgs`. Method syntax, so a rule function that names a narrower
 * claims type is taken too (its claims are whatever was signed: the rules hold them to their form).
 */
export type ClaimRules<A extends unknown[] = []> = { rules(claims: unknown, ...ruleArgs: A): ClaimRuling }['rules'];
/** The payload that a writer signs: the standard claims at the top level, and the document's own members in `obt`. */
export function claimsOf(top: Partial<Record<TopName | EaaName, unknown>>, own: Record<string, unknown>): Record<string, unknown>;
