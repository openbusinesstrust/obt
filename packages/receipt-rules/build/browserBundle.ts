/**
 * THE RECEIPT RULES FOR A BROWSER, and the one way any page of the OBT tree bundles them. `bundleForBrowser` bundles an
 * entry with the OBT packages read as source (`packages.ts`) and the schema compiled ahead of time
 * (`standaloneSchema.ts`); it is used for the checker's rules bundle here and for the landing page
 * (`site/build/obtSite.ts`).
 *
 * The rules bundle is `packages/obt-checker/rules/receipt-rules.mjs`: this package's `src/receiptCheck.ts` (the ONE
 * module an issuer runs before it signs) with its schema, annex and code lists, so the checker and the landing page
 * check claims by the same rules, never a copy. Its first line names the sha256 of its INPUTS (`inputsSha256`), never
 * of its output. No side effect on import: the command is `build/bundle.ts`.
 *
 * The key rules bundle is `packages/obt-checker/rules/key-rules.mjs`: `src/keyCheck.ts`, the Business Key's data rules
 * (OBT Part 1), with its schema, made the same way; and the step rules bundle `packages/obt-checker/rules/step-rules.mjs`:
 * `src/stepCheck.ts`, a deal step's data rules (OBT Part 11 row 9-02), with its schema; and the permit rules bundle
 * `packages/obt-checker/rules/permit-rules.mjs`: `src/permitCheck.ts`, an Agent Permit's data rules (OBT Part 2 clause 5
 * and Annex A.1), with its schema; and the part rules bundle `packages/obt-checker/rules/part-rules.mjs`:
 * `src/partCheck.ts`, the data rules of a part note and of a parts file (OBT Part 11 clause 8.8), with their two schemas;
 * and the mandate rules bundle `packages/obt-checker/rules/mandate-rules.mjs`: `src/mandateCheck.ts`, the data rules of
 * a mandate version, a record entry and an export (OBT Part 2 clauses 11.2 and 11.3), with their three schemas.
 *
 * A rules bundle gives out its entry's functions, and a caller's own frozen copy of each piece of data (a Set: a new
 * Set), never a compiled schema validator (`publicSurfaceOf`): a caller that changes what it got changes no check.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, type Format, type Plugin } from 'esbuild';
import { inputsSha256, sourcePlugins, PACKAGES_DIR, RECEIPT_RULES_DIR } from './packages.js';
import { standaloneSchemaPlugin, AJV_OPTIONS_FILE, STANDALONE_SCHEMA_SCRIPT, type SchemaSeam } from './standaloneSchema.js';

export const RULES_ENTRY = path.join(RECEIPT_RULES_DIR, 'src/receiptCheck.ts');
export const RULES_BUNDLE = path.join(PACKAGES_DIR, 'obt-checker/rules/receipt-rules.mjs');
export const KEY_RULES_ENTRY = path.join(RECEIPT_RULES_DIR, 'src/keyCheck.ts');
export const KEY_RULES_BUNDLE = path.join(PACKAGES_DIR, 'obt-checker/rules/key-rules.mjs');
export const STEP_RULES_ENTRY = path.join(RECEIPT_RULES_DIR, 'src/stepCheck.ts');
export const STEP_RULES_BUNDLE = path.join(PACKAGES_DIR, 'obt-checker/rules/step-rules.mjs');
export const PERMIT_RULES_ENTRY = path.join(RECEIPT_RULES_DIR, 'src/permitCheck.ts');
export const PERMIT_RULES_BUNDLE = path.join(PACKAGES_DIR, 'obt-checker/rules/permit-rules.mjs');
export const PART_RULES_ENTRY = path.join(RECEIPT_RULES_DIR, 'src/partCheck.ts');
export const PART_RULES_BUNDLE = path.join(PACKAGES_DIR, 'obt-checker/rules/part-rules.mjs');
export const MANDATE_RULES_ENTRY = path.join(RECEIPT_RULES_DIR, 'src/mandateCheck.ts');
export const MANDATE_RULES_BUNDLE = path.join(PACKAGES_DIR, 'obt-checker/rules/mandate-rules.mjs');
const HEADER = /^\/\* obt-checker rules bundle; inputs sha256 ([0-9a-f]{64})\./;

/** ajv's equality for `uniqueItems` calls an own `toString` or `valueOf` of an item and throws on `{"toString": 0}`: the
 * bundles take jsonEqual.ts in its place, which reads JSON as JSON and calls nothing on a value. */
const JSON_EQUAL = path.join(RECEIPT_RULES_DIR, 'build/jsonEqual.ts');
const jsonEqualPlugin: Plugin = {
  name: 'json-equal',
  setup(b) { b.onResolve({ filter: /^ajv\/dist\/runtime\/equal(?:\.js)?$/ }, () => ({ path: JSON_EQUAL })); },
};

/**
 * One entry bundled for a browser, every file the bundle read (absolute paths), and the names it exports. With `wrap`,
 * the bundle is made from that module's source instead, read in the entry's folder (the rules bundles' public surface).
 */
export async function bundleForBrowser(entry: string, opts: { format: Format; target?: string; charset?: 'utf8'; wrap?: string }): Promise<{ text: string; inputs: string[]; exports: string[] }> {
  const root = path.dirname(entry);
  const swapped = new Set<SchemaSeam>();
  const out = await build({
    ...(opts.wrap === undefined ? { entryPoints: [entry] } : { stdin: { contents: opts.wrap, resolveDir: root, sourcefile: WRAPPER_NAME, loader: 'js' as const } }),
    absWorkingDir: root, bundle: true, format: opts.format, platform: 'browser', minify: true,
    legalComments: 'none', write: false, metafile: true, logLevel: 'silent',
    ...(opts.target ? { target: opts.target } : {}), ...(opts.charset ? { charset: opts.charset } : {}),
    plugins: [jsonEqualPlugin, standaloneSchemaPlugin(swapped), ...sourcePlugins()],
  });
  // Each seam the plugin replaced, the schema it compiled and the plugin itself are inputs too (the plugin reads them).
  const seamFiles = [...swapped].flatMap((s) => [s.seam, s.schemaFile]);
  // The wrapper is no file (esbuild names it after `sourcefile`, from the folder as given, while it names the files it
  // read from the folder's real path: a folder behind a link gives two forms); the entry it imports is a file.
  const wrapper = path.resolve(root, WRAPPER_NAME);
  const read = Object.keys(out.metafile.inputs).map((f) => path.resolve(root, f)).filter((f) => f !== wrapper);
  const inputs = [...read, ...seamFiles, STANDALONE_SCHEMA_SCRIPT, AJV_OPTIONS_FILE];
  const exports = Object.values(out.metafile.outputs)[0]?.exports ?? [];
  return { text: out.outputFiles[0].text, inputs: [...new Set(inputs)], exports };
}

/** The name esbuild gives the module of `wrap` (it is no file). */
const WRAPPER_NAME = 'public-surface.js';
/** This file: the public surface below is made here, so it is an input of every rules bundle. */
const THIS_FILE = fileURLToPath(import.meta.url);
/**
 * Names a rules bundle does not give out: each schema's compiled validator, an inner piece of its check (an export with
 * no type would be a name a caller comes to rely on).
 */
const NOT_PUBLIC = /SchemaValidator$/;

/**
 * The module a rules bundle is made from: the entry's exports but those NOT_PUBLIC names, each piece of data as the
 * caller's own copy (an array or a plain object deep-frozen, a Set new), so a caller that changes what it got changes no
 * check; a function is the entry's own. The bundle's checks read the entry's data, which no caller holds.
 */
export function publicSurfaceOf(entry: string, names: readonly string[]): string {
  const lines = [
    `import * as m from ${JSON.stringify(`./${path.basename(entry)}`)};`,
    'const own = (v) => v instanceof Set ? new Set(v) : Array.isArray(v) ? Object.freeze(v.map(own))'
      + ' : v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype'
      + ' ? Object.freeze(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, own(x)]))) : v;',
  ];
  for (const n of names) {
    if (NOT_PUBLIC.test(n)) continue;
    if (!/^[A-Za-z_$][\w$]*$/.test(n) || n === 'default') throw new Error(`a rules entry exports ${n}: a bundle gives out named exports only`);
    lines.push(`export const ${n} = typeof m.${n} === "function" ? m.${n} : own(m.${n});`);
  }
  return `${lines.join('\n')}\n`;
}

/** The rules bundle's text (its header first) and the sha256 of its inputs. */
export async function bundleReceiptRules(): Promise<{ text: string; inputsSha256: string }> {
  return bundleRulesOf(RULES_ENTRY);
}

/** The key rules bundle's text (its header first) and the sha256 of its inputs. */
export async function bundleKeyRules(): Promise<{ text: string; inputsSha256: string }> {
  return bundleRulesOf(KEY_RULES_ENTRY);
}

/** The step rules bundle's text (its header first) and the sha256 of its inputs. */
export async function bundleStepRules(): Promise<{ text: string; inputsSha256: string }> {
  return bundleRulesOf(STEP_RULES_ENTRY);
}

/** The permit rules bundle's text (its header first) and the sha256 of its inputs. */
export async function bundlePermitRules(): Promise<{ text: string; inputsSha256: string }> {
  return bundleRulesOf(PERMIT_RULES_ENTRY);
}

/** The part rules bundle's text (its header first) and the sha256 of its inputs. */
export async function bundlePartRules(): Promise<{ text: string; inputsSha256: string }> {
  return bundleRulesOf(PART_RULES_ENTRY);
}

/** The mandate rules bundle's text (its header first) and the sha256 of its inputs. */
export async function bundleMandateRules(): Promise<{ text: string; inputsSha256: string }> {
  return bundleRulesOf(MANDATE_RULES_ENTRY);
}

async function bundleRulesOf(entry: string): Promise<{ text: string; inputsSha256: string }> {
  // The entry's names first; then the bundle of its public surface (publicSurfaceOf).
  const { exports } = await bundleForBrowser(entry, { format: 'esm' });
  const { text, inputs } = await bundleForBrowser(entry, { format: 'esm', wrap: publicSurfaceOf(entry, exports) });
  const sha = inputsSha256([...inputs, THIS_FILE]);
  const header = `/* obt-checker rules bundle; inputs sha256 ${sha}. Made from packages/receipt-rules/src/${path.basename(entry)} by its bundle script (packages/receipt-rules/build/bundle.ts): never edit. */\n`;
  return { text: header + text, inputsSha256: sha };
}

/** The inputs sha256 a committed bundle names, or null. */
export function inputsSha256Of(bundleText: string): string | null {
  return HEADER.exec(bundleText)?.[1] ?? null;
}
