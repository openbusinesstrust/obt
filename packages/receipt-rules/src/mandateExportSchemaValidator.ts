/**
 * The JSON Schema of an export of Part 2 Annex A.4 (11.3-06) (OBT Part 2, data/mandate-export-v0.schema.json), compiled once: the first step of mandateCheck.ts.
 *
 * As permitSchemaValidator.ts: on a server ajv compiles it at run time, with AJV_OPTIONS; a browser build (the OBT
 * checker's mandate rules bundle) swaps THIS module for the same schema compiled ahead of time by ajv's standalone code
 * with the same options (build/standaloneSchema.ts). Only the compile differs.
 */
import { Ajv2020 } from 'ajv/dist/2020.js';
import schema from './data/mandate-export-v0.schema.json' with { type: 'json' };
import { AJV_OPTIONS, type SchemaValidator } from './receiptSchemaValidator.js';

let compiled: SchemaValidator | null = null;

/** The schema of an export of Part 2 Annex A.4 (11.3-06), compiled once. */
export function mandateExportSchemaValidator(): SchemaValidator {
  compiled ??= new Ajv2020({ ...AJV_OPTIONS }).compile(schema) as SchemaValidator;
  return compiled;
}
