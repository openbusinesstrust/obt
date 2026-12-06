/**
 * The data rules of a part note and of a parts file (OBT Part 11 clause 8.8, a working minimum): the JSON Schemas of
 * Annex E.1 (data/part-note-v0.schema.json, data/parts-file-v0.schema.json), then the one rule of row 9-13 rule 1
 * that a schema cannot state: `to` is not `from`. They are the data half of rule 1 of row 9-13 and of the reading
 * of a parts file (8.8-08). The rules that need a digest, a key or a moment are the checker's (`checkParts`): the
 * header of a note, that no part digest is in a parts file twice, and rules 0 and 2 to 7 of row 9-13.
 */
import { partNoteSchemaValidator } from './partNoteSchemaValidator.js';
import { partsFileSchemaValidator } from './partsFileSchemaValidator.js';

export { partNoteSchemaValidator, partsFileSchemaValidator };

export interface PartCheckResult { ok: boolean; failures: string[] }

/** A part note's payload once the schema passed. */
interface PartNotePayload { from: string; to: string; exp: number; shown: string; for: string }

/** Each rule a payload that passed the schema breaks, as "<requirement id>: <what>". */
export function partNoteClaimProblems(p: PartNotePayload): string[] {
  const out: string[] = [];
  if (p.to === p.from) out.push('9-13 rule 1: to is equal to from');
  return out;
}

/** OBT-TRM-9-13 rule 1, the payload: the schema of Annex E.1, then the half of rule 1 that a schema cannot state. */
export function checkPartNoteClaims(payload: unknown): PartCheckResult {
  const validate = partNoteSchemaValidator();
  if (!validate(payload)) return { ok: false, failures: (validate.errors ?? []).map((e) => `schema: ${e.instancePath || '/'} ${e.message}`) };
  const failures = partNoteClaimProblems(payload as PartNotePayload);
  return { ok: failures.length === 0, failures };
}

/** OBT-TRM-8.8-08: a parts file validates against its schema of Annex E.1. */
export function checkPartsFile(value: unknown): PartCheckResult {
  const validate = partsFileSchemaValidator();
  if (!validate(value)) return { ok: false, failures: (validate.errors ?? []).map((e) => `schema: ${e.instancePath || '/'} ${e.message}`) };
  return { ok: true, failures: [] };
}
