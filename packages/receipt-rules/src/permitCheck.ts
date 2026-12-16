/**
 * The data rules of an Agent Permit (OBT Part 2, clause 5 and Annex A.1), for one permit's claims after disclosure
 * processing: the schema of Annex A.1, then the rules a schema cannot state, as Annex A.1 lists them. The rules that
 * need the Business Key that `sub_id` names (5.2-06, 5.4-03, 5.4-04) are steps of the permit check itself (clause
 * 8.3, packages/obt-checker src/permit.mjs): this module sees one permit only.
 *
 * Version 0 checks a permit the business signed with its holder key (7.2). The rules of a permit an issuer issued
 * (7.1: the seal, `iss`, `iss_reg_id`, an `exp` within the seal certificate) come with an issuer for permits (10-01).
 */
import schema from './data/permit-v0.schema.json' with { type: 'json' };
import { permitSchemaValidator } from './permitSchemaValidator.js';
import { notAsSigned, ownMembersOf } from './members.js';
import { listedFailures, tooLargeToRead } from './claimSize.js';
import { utcSecondsOf } from './utcTime.js';

export { permitSchemaValidator };

export interface PermitCheckResult { ok: boolean; failures: string[] }
/** Who signed the permit (clause 7): the business with its holder key (7.2), or an issuer (7.1). */
export type PermitSigner = 'business' | 'issuer';
export interface PermitCheckOptions { signer?: PermitSigner }

/** OBT-PMT-5.2-04: `exp` at most this many days after `iat`. */
export const PERMIT_MAX_DAYS = 366;
/** OBT-PMT-5.2-08, as Part 1 OBT-KEY-5.2-07: `rev_id` fits in 64 bits. */
const REV_ID_MAX = 2n ** 64n - 1n;
/** OBT-PMT-5.5-01: each act's number is its place in the schema's list (clause 5.5's table, the same order). */
const ACT_NUMBER: ReadonlyMap<string, number> = new Map(
  (schema.properties.obt.properties.acts.items.enum as string[]).map((act, i) => [act, i + 1]),
);

interface PermitClaims {
  iat: number; nbf: number; exp: number; adm_nbf: number; adm_exp: number; rev_id: string; acts: string[];
  ts12: { start_date: string; end_date: string }; approval: { how: string; time: string };
}

const utcDateOf = (numericDate: number): string => new Date(numericDate * 1000).toISOString().slice(0, 10);

/**
 * Each rule of clause 5 (and 7-03) that a schema cannot state and the claims break, as "<requirement id>: <what>", read
 * on the permit's claims as one flat object (the top level and the members of `obt`), once its claims as signed passed
 * the schema. Claims as signed (with `obt`) are the caller's error: a TypeError, never an answer of no problems.
 */
export function permitClaimProblems(c: PermitClaims, { signer = 'business' }: PermitCheckOptions = {}): string[] {
  notAsSigned(c, 'permitClaimProblems: c');
  const out: string[] = [];
  // 5.2-01 for a permit the business signed (no iss, no iss_reg_id) is in the schema.
  if (signer === 'business' && c.approval.how !== 'holder_key') out.push('OBT-PMT-7-03: a permit the business signed says approval.how holder_key');
  if (c.nbf !== c.iat) out.push('OBT-PMT-5.2-03: nbf is not iat');
  // "exp after iat" (5.2-04) follows from the rules below: exp >= adm_exp > adm_nbf >= iat.
  if (c.exp - c.iat > PERMIT_MAX_DAYS * 86400) out.push(`OBT-PMT-5.2-04: exp is more than ${PERMIT_MAX_DAYS} days after iat`);
  if (c.exp < c.adm_exp) out.push('OBT-PMT-5.2-04: exp is before adm_exp');
  if (c.adm_nbf < c.iat) out.push('OBT-PMT-5.2-05: adm_nbf is before iat');
  if (!(c.adm_exp > c.adm_nbf)) out.push('OBT-PMT-5.2-05: adm_exp is not after adm_nbf');
  if (BigInt(c.rev_id) > REV_ID_MAX) out.push('OBT-PMT-5.2-08: rev_id is more than 64 bits');
  if (c.acts.some((a, i) => i > 0 && (ACT_NUMBER.get(c.acts[i - 1]) ?? 0) >= (ACT_NUMBER.get(a) ?? 0))) {
    out.push('OBT-PMT-5.5-01: acts is not in the order of their numbers, each once');
  }
  // A date equal to the UTC date of a time is a real calendar date (Part 1 OBT-KEY-5.1-04).
  if (c.ts12.start_date !== utcDateOf(c.adm_nbf)) out.push('OBT-PMT-5.6-01: ts12.start_date is not the UTC date of adm_nbf');
  if (c.ts12.end_date !== utcDateOf(c.adm_exp)) out.push('OBT-PMT-5.6-02: ts12.end_date is not the UTC date of adm_exp');
  const approved = utcSecondsOf(c.approval.time);
  if (approved === null) out.push('OBT-PMT-5.7-02: approval.time is not a real UTC time');
  else if (approved > c.iat) out.push('OBT-PMT-5.7-02: approval.time is after iat');
  return out;
}

/**
 * OBT-PMT-8.3-01: the claims as signed, in their two levels (Part 0 clause 9.1: the registered, SD-JWT VC and ETSI TS
 * 119 472-1 claims at the top, OBT's own members in `obt`), against the schema of Annex A.1; then the rules of clause 5
 * a schema cannot state, on ONE flat object of the claims.
 */
export function checkPermitClaims(claims: unknown, options: PermitCheckOptions = {}): PermitCheckResult {
  // A list of acts longer than the schema allows is refused before the schema runs: the schema's check that the acts
  // are unique compares each pair, and a permit of many thousand acts would hold a checker for minutes.
  const acts = claims !== null && typeof claims === 'object' ? (claims as { obt?: { acts?: unknown } }).obt?.acts : undefined;
  if (Array.isArray(acts) && acts.length > ACT_NUMBER.size) return { ok: false, failures: [`schema: /obt/acts must NOT have more than ${ACT_NUMBER.size} items`] };
  // The list of acts first (its own, more telling refusal), then the bound on the whole claims (claimSize.ts).
  const tooLarge = tooLargeToRead(claims);
  if (tooLarge !== null) return { ok: false, failures: [tooLarge] };
  const validate = permitSchemaValidator();
  // As the receipt check: the schema's own code can end with an error on a hostile value (two entries `{"toString": 0}`
  // of a list that holds no two equal ones); the claims are then refused with fixed words, never the engine's message.
  let inSchema: boolean;
  try {
    inSchema = validate(claims);
  } catch {
    return { ok: false, failures: ['OBT-PMT-5.1-01: the claims cannot be read by the schema'] };
  }
  if (!inSchema) return { ok: false, failures: listedFailures((validate.errors ?? []).map((e) => `schema: ${e.instancePath || '/'} ${e.message}`)) };
  const { obt: _own, ...top } = claims as Record<string, unknown>;
  const failures = permitClaimProblems({ ...ownMembersOf(claims, 'checkPermitClaims: claims'), ...top } as unknown as PermitClaims, options);
  return { ok: failures.length === 0, failures: listedFailures(failures) };
}
