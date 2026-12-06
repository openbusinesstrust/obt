/**
 * The JSON Schema of an Agent Permit's Annex A.1 (OBT Part 2, data/permit-v0.schema.json), compiled once: the first
 * step of permitCheck.ts. It reads the claims after disclosure processing.
 *
 * As keySchemaValidator.ts: on a server ajv compiles it at run time, with AJV_OPTIONS; a browser build (the OBT
 * checker's permit rules bundle) swaps THIS module for the same schema compiled ahead of time by ajv's standalone code
 * with the same options (build/standaloneSchema.ts). Only the compile differs.
 */
import { Ajv2020 } from 'ajv/dist/2020.js';
import schema from './data/permit-v0.schema.json' with { type: 'json' };
import { AJV_OPTIONS, type SchemaValidator } from './receiptSchemaValidator.js';

let compiled: SchemaValidator | null = null;

/** The schema of Part 2 Annex A.1, compiled once. */
export function permitSchemaValidator(): SchemaValidator {
  compiled ??= new Ajv2020({ ...AJV_OPTIONS }).compile(schema) as SchemaValidator;
  return compiled;
}
