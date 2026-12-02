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
 */
import path from 'node:path';
import { build, type Format } from 'esbuild';
import { inputsSha256, sourcePlugins, PACKAGES_DIR, RECEIPT_RULES_DIR } from './packages.js';
import { standaloneSchemaPlugin, SCHEMA_FILE, SEAM_FILE, STANDALONE_SCHEMA_SCRIPT } from './standaloneSchema.js';

export const RULES_ENTRY = path.join(RECEIPT_RULES_DIR, 'src/receiptCheck.ts');
export const RULES_BUNDLE = path.join(PACKAGES_DIR, 'obt-checker/rules/receipt-rules.mjs');
const HEADER = /^\/\* obt-checker rules bundle; inputs sha256 ([0-9a-f]{64})\./;

/** One entry bundled for a browser, and every file the bundle read (absolute paths). */
export async function bundleForBrowser(entry: string, opts: { format: Format; target?: string; charset?: 'utf8' }): Promise<{ text: string; inputs: string[] }> {
  const root = path.dirname(entry);
  const out = await build({
    entryPoints: [entry], absWorkingDir: root, bundle: true, format: opts.format, platform: 'browser', minify: true,
    legalComments: 'none', write: false, metafile: true, logLevel: 'silent',
    ...(opts.target ? { target: opts.target } : {}), ...(opts.charset ? { charset: opts.charset } : {}),
    plugins: [standaloneSchemaPlugin(), ...sourcePlugins()],
  });
  // The seam the plugin replaced, the schema it compiled and the plugin itself are inputs too (the plugin reads them).
  const inputs = [...Object.keys(out.metafile.inputs).map((f) => path.resolve(root, f)), SEAM_FILE, SCHEMA_FILE, STANDALONE_SCHEMA_SCRIPT];
  return { text: out.outputFiles[0].text, inputs: [...new Set(inputs)] };
}

/** The rules bundle's text (its header first) and the sha256 of its inputs. */
export async function bundleReceiptRules(): Promise<{ text: string; inputsSha256: string }> {
  const { text, inputs } = await bundleForBrowser(RULES_ENTRY, { format: 'esm' });
  const sha = inputsSha256(inputs);
  const header = `/* obt-checker rules bundle; inputs sha256 ${sha}. Made from packages/receipt-rules/src/receiptCheck.ts by its bundle script (packages/receipt-rules/build/bundle.ts): never edit. */\n`;
  return { text: header + text, inputsSha256: sha };
}

/** The inputs sha256 a committed bundle names, or null. */
export function inputsSha256Of(bundleText: string): string | null {
  return HEADER.exec(bundleText)?.[1] ?? null;
}
