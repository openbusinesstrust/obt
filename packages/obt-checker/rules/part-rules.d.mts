/** A part note's payload rules (OBT Part 11 clause 8.8: Annex E.1, then "to is not from"): rule 1 of row 9-13. */
export function checkPartNoteClaims(payload: unknown): { ok: boolean; failures: string[] };
/** A parts file validates against its schema of Annex E.1 (OBT-TRM-8.8-08). */
export function checkPartsFile(value: unknown): { ok: boolean; failures: string[] };
