/** OBT Part 2 clause 11.3: the replay of an export. */
export const IAT_TOLERANCE: 300;
export const REPLAY_STEP_CODES: readonly string[];
export const REPLAY_EXPORT_CODES: readonly string[];
export type ReplayStepCode = 'ok' | 'approved' | 'breach' | 'not_checked' | 'fact_mismatch' | 'answer_mismatch' | 'version_not_in_force';
export type ReplayExportCode = 'bad_export' | 'bad_mandate' | 'version_not_approved' | 'bad_record' | 'no_rules';
export interface MandateRules {
  checkMandateData(mandate: unknown): { ok: boolean; code: 'ok' | 'unknown_term' | 'bad_member'; failures: string[] };
  checkRecordEntryData(entry: unknown): { ok: boolean; failures: string[] };
  checkExportData(exported: unknown): { ok: boolean; failures: string[] };
  checkStepClaims(payload: unknown): { ok: boolean; failures: string[] };
}
export function replayMandate(exported: unknown, options: { rules: MandateRules; subtle?: SubtleCrypto }): Promise<{
  verdict: 'ok' | 'not_checked' | 'breach' | ReplayExportCode;
  code: 'ok' | 'not_checked' | 'breach' | ReplayExportCode;
  detail: string;
  steps: Array<{ step: string; code: ReplayStepCode; detail: string; answer?: 'yes' | 'no' | 'ask'; because?: string[]; consent?: string[] }>;
  /** The `uid`s of the first version's approvers: the keys the chain rests on. */
  firstApprovers: string[];
}>;
