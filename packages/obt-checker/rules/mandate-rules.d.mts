/** A mandate version's, a record entry's and an export's data rules (OBT Part 2: Annex A.3, A.4, clauses 11.2, 11.3), bundled from the one module. */
export function checkMandateData(mandate: unknown): { ok: boolean; code: 'ok' | 'unknown_term' | 'bad_member'; failures: string[] };
export function checkRecordEntryData(entry: unknown): { ok: boolean; failures: string[] };
export function checkExportData(exported: unknown): { ok: boolean; failures: string[] };
/** A deal step's data rules (OBT Part 11, row 9-02), the step rules' own, for the replay's kept steps. */
export function checkStepClaims(payload: unknown): { ok: boolean; failures: string[] };
/** Every term the ODRL 2.2 JSON-LD context defines. */
export const ODRL_TERMS: ReadonlySet<string>;
/** Each rule of 11.2 that a schema cannot state and the mandate breaks. */
export function mandateProblems(mandate: unknown): string[];
/** The table of 11.2-20. */
export const LEFT_OPERANDS: Readonly<Record<string, { ops: readonly string[]; value: string; money?: boolean; permissionOnly?: boolean }>>;
export const STEP_KINDS: readonly string[];
export const MANDATE_CODE_LIST_EDITION: string;
export const UNIT_PREFIX: string;
export function utcSecondsOf(s: string): number | null;
