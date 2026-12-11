/** A part note's payload rules (OBT Part 11 clause 8.8: Annex E.1, then "to is not from"): rule 1 of row 9-13. */
export function checkPartNoteClaims(payload: unknown): { ok: boolean; failures: string[] };
/** A parts file validates against its schema of Annex E.1 (OBT-TRM-8.8-08). */
export function checkPartsFile(value: unknown): { ok: boolean; failures: string[] };
/** Rule 1's half that a schema cannot state ("to is not from"), on a part note's members as one flat object, once its payload as signed passed the schema. A payload as signed (with `obt`) throws a TypeError. */
export function partNoteClaimProblems(members: Record<string, unknown>): string[];
