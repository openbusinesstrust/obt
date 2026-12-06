/** A deal step's data rules (OBT Part 11: Annex E.1, then clause 5, 11-01 and 12-10), bundled from the one module: row 9-02. */
export function checkStepClaims(payload: unknown): { ok: boolean; failures: string[] };
/** Each rule of clause 5, 11-01 and 12-10 that a schema cannot state and a payload the schema took breaks, as "<requirement id>: <what>". */
export function stepClaimProblems(payload: Record<string, unknown>): string[];
/** The validator of Annex E.1's schema, compiled with the options of the reference; `errors` holds what its last call refused. */
export function stepSchemaValidator(): { (payload: unknown): boolean; errors?: Array<{ instancePath: string; message?: string }> | null };
/** The edition of the EN 16931 code lists a step's `currency` and `unit` are read against (5.3-13, 5.3-15). */
export const STEP_CODE_LIST_EDITION: string;
/** `quantity` times `unit_price` (six decimals each), rounded half up to two decimals (OBT-TRM-5.5-04). */
export function amountOf(quantity: string, unitPrice: string): string;
