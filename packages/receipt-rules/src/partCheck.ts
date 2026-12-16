/**
 * The data rules of a part note and of a parts file (OBT Part 11 clause 8.8, a working minimum): the JSON Schemas of
 * Annex E.1 (data/part-note-v0.schema.json, data/parts-file-v0.schema.json), then the one rule of row 9-13 rule 1
 * that a schema cannot state: `to` is not `from`. They are the data half of rule 1 of row 9-13 and of the reading
 * of a parts file (8.8-08). The rules that need a digest, a key or a moment are the checker's (`checkParts`): the
 * header of a note, that no part digest is in a parts file twice, and rules 0 and 2 to 7 of row 9-13.
 */
import { partNoteSchemaValidator } from './partNoteSchemaValidator.js';
import { partsFileSchemaValidator } from './partsFileSchemaValidator.js';
import { notAsSigned } from './members.js';
import { listedFailures, tooLargeToRead } from './claimSize.js';

export { partNoteSchemaValidator, partsFileSchemaValidator };

export interface PartCheckResult { ok: boolean; failures: string[] }

/** A part note's payload once the schema passed. */
interface PartNotePayload { from: string; to: string; exp: number; shown: string; for: string }

/**
 * Each rule that a part note breaks, as "<requirement id>: <what>", read on its members as one flat object, once its
 * payload as signed passed the schema. A payload as signed (with `obt`) is the caller's error: a TypeError.
 */
export function partNoteClaimProblems(p: PartNotePayload): string[] {
  notAsSigned(p, 'partNoteClaimProblems: p');
  const out: string[] = [];
  if (p.to === p.from) out.push('9-13 rule 1: to is equal to from');
  return out;
}

/**
 * OBT-TRM-9-13 rule 1, the payload: the schema of Annex E.1 on the payload as signed (Part 0 clause 9.1: `exp` at the
 * top, the other members in `obt`), then the half of rule 1 that a schema cannot state, on its members.
 */
export function checkPartNoteClaims(payload: unknown): PartCheckResult {
  const tooLarge = tooLargeToRead(payload);
  if (tooLarge !== null) return { ok: false, failures: [tooLarge] };
  const validate = partNoteSchemaValidator();
  if (!validate(payload)) return { ok: false, failures: listedFailures((validate.errors ?? []).map((e) => `schema: ${e.instancePath || '/'} ${e.message}`)) };
  const signed = payload as { exp: number; obt: Record<string, unknown> };
  const failures = partNoteClaimProblems({ ...signed.obt, exp: signed.exp } as unknown as PartNotePayload);
  return { ok: failures.length === 0, failures: listedFailures(failures) };
}

/** OBT-TRM-8.8-08: a parts file validates against its schema of Annex E.1. */
export function checkPartsFile(value: unknown): PartCheckResult {
  const tooLargeFile = tooLargeToRead(value);
  if (tooLargeFile !== null) return { ok: false, failures: [tooLargeFile] };
  const validate = partsFileSchemaValidator();
  if (!validate(value)) return { ok: false, failures: listedFailures((validate.errors ?? []).map((e) => `schema: ${e.instancePath || '/'} ${e.message}`)) };
  return { ok: true, failures: [] };
}
