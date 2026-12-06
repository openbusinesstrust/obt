/** The check of an Agent Permit that a business signed with its holder key (OBT Part 2 clause 8.3). See permit.mjs. */
import type { StepPermitSigner } from './step.mjs';

/** The result of the check of the Business Key that the permit's `sub_id` names (checkKey), or what stands for it. */
export interface PermitKey {
  verdict: string; keyDigest: string | null;
  claims: { cnf?: { jwk?: JsonWebKey }; business?: { country?: string; legal_form?: string; tax_id?: string } } | null;
}
export interface PermitCheckOptions {
  key?: PermitKey; now?: Date;
  /** The permit's data rules (rules/permit-rules.mjs `checkPermitClaims`). */
  checkClaims?: (claims: unknown, options: { signer: 'business' }) => { ok: boolean; failures: string[] };
  typeMetadata?: Uint8Array; fetchStatusList?: (uri: string) => Promise<string | null>;
  act?: string; audience?: string; nonce?: string; requireHolderBinding?: boolean; subtle?: SubtleCrypto;
}
export type PermitVerdict = 'valid' | 'not_valid' | 'do_not_rely' | 'unknown_issuer';
export interface PermitStep { id: string; ok: boolean | null; code: string; detail: string }
export interface PermitCheckResult {
  verdict: PermitVerdict; complete: boolean; claims: Record<string, unknown> | null; status: 'valid' | 'invalid' | null;
  statusListIat: number | null; permitDigest: string | null; holderBound: boolean | null;
  /** The KB-JWT's claims when the holder step ran and did not refuse it, else null. A receiver reads `obt_call` and the
   * nonce there (Part 4); this check reads neither. */
  kbClaims: Record<string, unknown> | null;
  /** When valid: the input `signer` of checkStep for a step the permit's agent signed. */
  signer: StepPermitSigner | null;
  steps: PermitStep[];
}
export const PERMIT_STEP_IDS: readonly string[];
/** Part 3 OBT-RCP-9.3-02: a status list token's `exp` at most this many seconds after its `iat`. */
export const STATUS_LIST_MAX_LIFE_S: number;
/** Every code a step can give when it does not pass, by step (Part 6 clause 6.9). */
export const PERMIT_CODES: Record<string, readonly string[]>;
export function checkPermit(compact: string, options?: PermitCheckOptions): Promise<PermitCheckResult>;
/** The permit digest (OBT-PMT-6.4-01). */
export function permitDigestOf(compact: string, subtle?: SubtleCrypto): Promise<string>;
