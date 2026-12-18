import type { SubtleCrypto, JsonWebKey } from './webCrypto.mjs';
/** The check of an approval record (OBT Part 2 clause 12, OBT-PMT-12-07). See approval.mjs. */

export const APPROVAL_TYPE: 'obt-approval-1';

export interface Approval {
  steps: Array<{ shown: string; step: string }>;
  time: number;
  type: typeof APPROVAL_TYPE;
}

/** An approval record, as the business keeps it (12-05); byte members in base64url. */
export interface ApprovalRecord {
  approval: string;
  authenticatorData: string;
  clientDataJSON: string;
  signature: string;
  credentialId?: string;
  /** The step digest to the base64url of the bytes the software showed the person for that step. */
  shown?: Record<string, string>;
}

export type ApprovalCode =
  | 'ok' | 'bad_record' | 'bad_approval' | 'bad_step' | 'step_not_approved' | 'approved_before_step' | 'shown_mismatch'
  | 'bad_client_data' | 'wrong_challenge' | 'wrong_origin' | 'cross_origin' | 'wrong_rp' | 'not_verified' | 'bad_signature';

/** The exact form of an approval object (OBT-PMT-12-02, JCS). */
export function approvalBytes(approval: Approval): Uint8Array;
/** Why an approval object does not meet OBT-PMT-12-01, or null. */
export function approvalProblem(approval: unknown): string | null;
/** An ECDSA P-256 signature in DER as R then S, or null. */
export function derToRaw(der: Uint8Array): Uint8Array | null;

export function checkApproval(
  record: ApprovalRecord,
  /**
   * A deal step or a part note in compact form or as its signing input (the header and the payload, no signature:
   * Part 2 12-07, 12-08 and clause 11.4), or a mandate version as its bytes (Part 2 clause 11.2).
   */
  step: string | { mandate: Uint8Array },
  options: { publicKey: JsonWebKey; origin: string; rpId?: string; subtle?: SubtleCrypto },
): Promise<{ ok: boolean; code: ApprovalCode; detail: string }>;
