/** An Agent Permit's data rules (OBT Part 2: Annex A.1, then clause 5 and 7-03), bundled from the one module. */
export function checkPermitClaims(claims: unknown, options?: { signer?: 'business' | 'issuer' }): { ok: boolean; failures: string[] };
/** Each rule of clause 5 (and 7-03) that a schema cannot state and the claims break. */
export function permitClaimProblems(claims: unknown, options?: { signer?: 'business' | 'issuer' }): string[];
/** OBT-PMT-5.2-04: `exp` at most this many days after `iat`. */
export const PERMIT_MAX_DAYS: number;
