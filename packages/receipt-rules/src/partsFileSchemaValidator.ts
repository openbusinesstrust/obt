/**
 * The JSON Schema of a parts file (OBT Part 11 Annex E.1, OBT-TRM-8.8-08; data/parts-file-v0.schema.json), compiled
 * once: the first step of partCheck.ts `checkPartsFile`.
 *
 * As stepSchemaValidator.ts: on a server ajv compiles it at run time, with AJV_OPTIONS; a browser build (the OBT
 * checker's part rules bundle) swaps THIS module for the same schema compiled ahead of time by ajv's standalone code
 * with the same options (build/standaloneSchema.ts). Only the compile differs.
 */
import { Ajv2020 } from 'ajv/dist/2020.js';
import schema from './data/parts-file-v0.schema.json' with { type: 'json' };
import { AJV_OPTIONS, type SchemaValidator } from './receiptSchemaValidator.js';

let compiled: SchemaValidator | null = null;

/** The parts file's schema of Part 11 Annex E.1, compiled once. */
export function partsFileSchemaValidator(): SchemaValidator {
  compiled ??= new Ajv2020({ ...AJV_OPTIONS }).compile(schema) as SchemaValidator;
  return compiled;
}
