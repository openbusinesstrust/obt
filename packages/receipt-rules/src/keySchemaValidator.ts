/**
 * The JSON Schema of the Business Key's Annex A.1 (OBT Part 1, data/business-key-v0.schema.json), compiled once: the
 * first step of keyCheck.ts.
 *
 * As receiptSchemaValidator.ts: on a server ajv compiles it at run time, with AJV_OPTIONS; a browser build (the OBT
 * checker's key rules bundle) swaps THIS module for the same schema compiled ahead of time by ajv's standalone code with
 * the same options (build/standaloneSchema.ts), because a run-time compile makes a function from a string and a page
 * with a strict Content Security Policy refuses that. Only the compile differs; the bundle's test runs the same claims
 * through both and asks for the same answer.
 */
import { Ajv2020 } from 'ajv/dist/2020.js';
import schema from './data/business-key-v0.schema.json' with { type: 'json' };
import { AJV_OPTIONS, type SchemaValidator } from './receiptSchemaValidator.js';

let compiled: SchemaValidator | null = null;

/** The schema of Part 1 Annex A.1, compiled once. */
export function keySchemaValidator(): SchemaValidator {
  compiled ??= new Ajv2020({ ...AJV_OPTIONS }).compile(schema) as SchemaValidator;
  return compiled;
}
