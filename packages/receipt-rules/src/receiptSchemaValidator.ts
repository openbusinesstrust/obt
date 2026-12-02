/**
 * The JSON Schema of Annex A.1 (data/receipt-v0.schema.json), compiled once: the first step of receiptCheck.ts.
 *
 * On a server ajv compiles it at run time, with AJV_OPTIONS. A browser build (the OBT checker's rules bundle and the
 * landing page) swaps THIS module for the same schema compiled ahead of time by ajv's
 * standalone code with the same options: ajv's run-time compile makes a function from a string, which a page with a
 * strict Content Security Policy refuses (found 2026-11-28: every example on the landing page read "not valid"). Only
 * the compile differs; the bundle's test runs the same claims through both and asks for the same answer.
 */
import { Ajv2020, type ErrorObject } from 'ajv/dist/2020.js';
import schema from './data/receipt-v0.schema.json' with { type: 'json' };

export const AJV_OPTIONS = { allErrors: true, strict: false, unicodeRegExp: true } as const;

/** A compiled schema: true when the input passes; its errors otherwise. */
export type SchemaValidator = ((input: unknown) => boolean) & { errors?: ErrorObject[] | null };

// The named class export: ajv is CommonJS, and under NodeNext its default import is the module object, not the class.
let compiled: SchemaValidator | null = null;

export function receiptSchemaValidator(): SchemaValidator {
  compiled ??= new Ajv2020({ ...AJV_OPTIONS }).compile(schema) as SchemaValidator;
  return compiled;
}
