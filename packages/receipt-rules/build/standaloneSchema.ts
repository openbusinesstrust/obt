/**
 * For a browser bundle: swaps this package's schema module (`src/receiptSchemaValidator.ts`) for the same schema
 * compiled AHEAD of time by ajv's standalone code, with the same `AJV_OPTIONS`, so the bundle never makes a function
 * from a string (a page with a strict Content Security Policy refuses that). ajv is this package's own (its
 * `package.json`), on every machine.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Plugin } from 'esbuild';
import { AJV_OPTIONS } from '../src/receiptSchemaValidator.js';
import { RECEIPT_RULES_DIR } from './packages.js';

export const SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/receipt-v0.schema.json');
export const SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/receiptSchemaValidator.ts');
/** This file: an input of every bundle it takes part in. */
export const STANDALONE_SCHEMA_SCRIPT = path.join(RECEIPT_RULES_DIR, 'build/standaloneSchema.ts');
// Where the standalone code's own imports (ajv's small run-time helpers) resolve from: this package, the same ajv
// that compiles the schema (`require` below), so the bundle's inputs name one ajv.
const AJV_RESOLVE_DIR = path.join(RECEIPT_RULES_DIR, 'src');
const require = createRequire(path.join(RECEIPT_RULES_DIR, 'package.json'));

/** The standalone module: the compiled schema, exported as receiptSchemaValidator() like the seam it replaces. */
export function standaloneSchemaModule(): string {
  const { Ajv2020 } = require('ajv/dist/2020.js') as typeof import('ajv/dist/2020.js');
  const standaloneCode = (require('ajv/dist/standalone') as { default: (ajv: unknown, refs: Record<string, string>) => string }).default;
  const ajv = new Ajv2020({ ...AJV_OPTIONS, code: { source: true, esm: true } });
  ajv.addSchema(JSON.parse(fs.readFileSync(SCHEMA_FILE, 'utf8')) as object, 'receipt');
  const code = standaloneCode(ajv, { receiptSchema: 'receipt' });
  if (/\bnew Function\b|\beval\s*\(/.test(code)) throw new Error('the standalone schema code still makes a function from a string');
  return `${code}\nexport function receiptSchemaValidator() { return receiptSchema; }\nexport const AJV_OPTIONS = ${JSON.stringify(AJV_OPTIONS)};\n`;
}

export function standaloneSchemaPlugin(): Plugin {
  return {
    name: 'obt-standalone-schema',
    setup(b) {
      b.onLoad({ filter: /receiptSchemaValidator\.ts$/ }, (args) => {
        if (path.resolve(args.path) !== SEAM_FILE) return undefined;
        return { contents: standaloneSchemaModule(), loader: 'js', resolveDir: AJV_RESOLVE_DIR };
      });
    },
  };
}
