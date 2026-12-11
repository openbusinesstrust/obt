/**
 * For a browser bundle: swaps this package's schema modules (`src/receiptSchemaValidator.ts`, the receipt's,
 * `src/keySchemaValidator.ts`, the Business Key's, `src/stepSchemaValidator.ts`, the deal step's, `src/permitSchemaValidator.ts`, the Agent Permit's, and `src/partNoteSchemaValidator.ts` and
 * `src/partsFileSchemaValidator.ts`, the part note's and the parts file's, and the three of `src/mandateCheck.ts`, a
 * mandate version's, a record entry's and an export's) for the same schema compiled AHEAD of time by ajv's standalone code,
 * with the same `AJV_OPTIONS`, so the bundle never makes a function from a string (a page with a strict Content
 * Security Policy refuses that). ajv is this package's own (its `package.json`), on every machine.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Plugin } from 'esbuild';
import { AJV_OPTIONS } from '../src/ajvOptions.js';
import { RECEIPT_RULES_DIR } from './packages.js';

export const SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/receipt-v0.schema.json');
export const SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/receiptSchemaValidator.ts');
export const KEY_SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/business-key-v0.schema.json');
export const KEY_SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/keySchemaValidator.ts');
export const STEP_SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/deal-step-v0.schema.json');
export const STEP_SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/stepSchemaValidator.ts');
export const PERMIT_SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/permit-v0.schema.json');
export const PERMIT_SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/permitSchemaValidator.ts');
export const PART_NOTE_SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/part-note-v0.schema.json');
export const PART_NOTE_SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/partNoteSchemaValidator.ts');
export const PARTS_FILE_SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/parts-file-v0.schema.json');
export const PARTS_FILE_SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/partsFileSchemaValidator.ts');
export const MANDATE_SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/mandate-v0.schema.json');
export const MANDATE_SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/mandateSchemaValidator.ts');
export const MANDATE_ENTRY_SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/mandate-record-entry-v0.schema.json');
export const MANDATE_ENTRY_SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/mandateRecordEntrySchemaValidator.ts');
export const MANDATE_EXPORT_SCHEMA_FILE = path.join(RECEIPT_RULES_DIR, 'src/data/mandate-export-v0.schema.json');
export const MANDATE_EXPORT_SEAM_FILE = path.join(RECEIPT_RULES_DIR, 'src/mandateExportSchemaValidator.ts');

/** One schema module a browser build swaps: its file, its schema, and the function it exports. */
export interface SchemaSeam { seam: string; schemaFile: string; id: string; exportName: string; withOptions: boolean }
/**
 * The receipt's (it also exports AJV_OPTIONS, as its source does), the Business Key's, the deal step's, the Agent
 * Permit's, and the part note's and the parts file's (OBT Part 11 clause 8.8: one bundle, the part rules, swaps both).
 */
export const SCHEMA_SEAMS: readonly SchemaSeam[] = [
  { seam: SEAM_FILE, schemaFile: SCHEMA_FILE, id: 'receipt', exportName: 'receiptSchemaValidator', withOptions: true },
  { seam: KEY_SEAM_FILE, schemaFile: KEY_SCHEMA_FILE, id: 'key', exportName: 'keySchemaValidator', withOptions: false },
  { seam: STEP_SEAM_FILE, schemaFile: STEP_SCHEMA_FILE, id: 'step', exportName: 'stepSchemaValidator', withOptions: false },
  { seam: PERMIT_SEAM_FILE, schemaFile: PERMIT_SCHEMA_FILE, id: 'permit', exportName: 'permitSchemaValidator', withOptions: false },
  { seam: PART_NOTE_SEAM_FILE, schemaFile: PART_NOTE_SCHEMA_FILE, id: 'partNote', exportName: 'partNoteSchemaValidator', withOptions: false },
  { seam: PARTS_FILE_SEAM_FILE, schemaFile: PARTS_FILE_SCHEMA_FILE, id: 'partsFile', exportName: 'partsFileSchemaValidator', withOptions: false },
  { seam: MANDATE_SEAM_FILE, schemaFile: MANDATE_SCHEMA_FILE, id: 'mandate', exportName: 'mandateSchemaValidator', withOptions: false },
  { seam: MANDATE_ENTRY_SEAM_FILE, schemaFile: MANDATE_ENTRY_SCHEMA_FILE, id: 'mandateRecordEntry', exportName: 'mandateRecordEntrySchemaValidator', withOptions: false },
  { seam: MANDATE_EXPORT_SEAM_FILE, schemaFile: MANDATE_EXPORT_SCHEMA_FILE, id: 'mandateExport', exportName: 'mandateExportSchemaValidator', withOptions: false },
];
/** This file: an input of every bundle it takes part in. */
export const STANDALONE_SCHEMA_SCRIPT = path.join(RECEIPT_RULES_DIR, 'build/standaloneSchema.ts');
/** The options it compiles with: an input of every bundle too. */
export const AJV_OPTIONS_FILE = path.join(RECEIPT_RULES_DIR, 'src/ajvOptions.ts');
const require = createRequire(path.join(RECEIPT_RULES_DIR, 'package.json'));
/**
 * The one ajv 8 a build uses: it compiles the schema, and the standalone code's own imports (ajv's small run-time
 * helpers) resolve from the folder that holds it, so the bundle's inputs name one ajv (by name and version, never by
 * path: packages.ts `inputsSha256`). This package's own install first. A checkout whose package folder has no
 * node_modules (a fresh work tree, where only the tool that runs the build is installed) finds the first ajv 8 from
 * the folder the build runs in. A bare name alone would not do: the walk up from this package reaches a node_modules
 * that may hold another major of ajv, without `dist/2020.js`; asking for that file passes over it.
 */
function ajvHome(): { dir: string; resolveDir: string } {
  const entry = require.resolve('ajv/dist/2020.js', { paths: [RECEIPT_RULES_DIR, process.cwd()] });
  const dir = path.dirname(path.dirname(entry));
  return { dir, resolveDir: path.dirname(path.dirname(dir)) };
}

/** The standalone module: the compiled schema, exported under the seam's function name like the seam it replaces. */
export function standaloneSchemaModule(seam: SchemaSeam = SCHEMA_SEAMS[0]): string {
  const ajvDir = ajvHome().dir;
  const { Ajv2020 } = require(path.join(ajvDir, 'dist/2020.js')) as typeof import('ajv/dist/2020.js');
  const standaloneCode = (require(path.join(ajvDir, 'dist/standalone')) as { default: (ajv: unknown, refs: Record<string, string>) => string }).default;
  const ajv = new Ajv2020({ ...AJV_OPTIONS, code: { source: true, esm: true } });
  ajv.addSchema(JSON.parse(fs.readFileSync(seam.schemaFile, 'utf8')) as object, seam.id);
  const code = standaloneCode(ajv, { [`${seam.id}Schema`]: seam.id });
  if (/\bnew Function\b|\beval\s*\(/.test(code)) throw new Error('the standalone schema code still makes a function from a string');
  const options = seam.withOptions ? `export const AJV_OPTIONS = ${JSON.stringify(AJV_OPTIONS)};\n` : '';
  return `${code}\nexport function ${seam.exportName}() { return ${seam.id}Schema; }\n${options}`;
}

/** The plugin; `used`, when given, hears each seam it swapped (a bundle's inputs name that seam and its schema). */
export function standaloneSchemaPlugin(used?: Set<SchemaSeam>): Plugin {
  return {
    name: 'obt-standalone-schema',
    setup(b) {
      // The filter is a first cut only (every schema validator module): the list of seams decides. A filter that named
      // the seams one by one left out the three of the mandate, and their bundle then carried ajv's own compiler.
      b.onLoad({ filter: /SchemaValidator\.ts$/ }, (args) => {
        const seam = SCHEMA_SEAMS.find((s) => s.seam === path.resolve(args.path));
        if (!seam) return undefined;
        used?.add(seam);
        return { contents: standaloneSchemaModule(seam), loader: 'js', resolveDir: ajvHome().resolveDir };
      });
    },
  };
}
