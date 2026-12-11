/**
 * The ONE place that knows where OBT's own names are in a JWT (OBT Part 0, the naming rule): the top level holds only
 * names that IANA registers with the meaning that OBT uses, SD-JWT's and SD-JWT VC's names, and `obt`; every name of
 * OBT's own is a member of `obt`. See obtClaim.mjs.
 */
export const OBT_CLAIM: 'obt';
/** The names that may stand at the top level of an OBT document that is a JWT. */
export const TOP_NAMES: readonly ['iss', 'iat', 'nbf', 'exp', 'jti', 'aud', 'cnf', 'status', 'nonce', 'sd_hash', '_sd', '_sd_alg', 'vct', 'vct#integrity'];
export type TopName = (typeof TOP_NAMES)[number];
/**
 * The claims of a payload as its reader reads them: `claims` is ONE flat object (the standard claims of the top level
 * and the members of `obt`; the two levels share no name), `own` the members of `obt` alone. A refusal's `detail` holds
 * no text of the document's own choosing.
 */
export type ClaimsRead = { ok: true; claims: Record<string, unknown>; own: Record<string, unknown> } | { ok: false; detail: string };
/** `top`: the standard names that this document may hold at its top level. A name that is none of TOP_NAMES: a TypeError. */
export function readClaims(payload: unknown, top?: readonly TopName[]): ClaimsRead;
/** The payload of a compact JWS or of an SD-JWT, read as claims (for a reader that only peeks). */
export function readClaimsOfCompact(compact: unknown, top?: readonly TopName[]): ClaimsRead;
/**
 * For a function that takes a document's members as ONE flat object: a TypeError when `value` holds `obt` (it is the
 * payload as signed). `what` names the argument in the error. It answers `value`.
 */
export function notAsSigned<T>(value: T, what: string): T;
/** The payload that a writer signs: the standard claims at the top level, and the document's own members in `obt`. */
export function claimsOf(top: Partial<Record<TopName, unknown>>, own: Record<string, unknown>): Record<string, unknown>;
