// Loads the receipt check, the ONE copy of the receipt's data rules: the package @openbusinesstrust/receipt-rules
// (packages/receipt-rules), by its source, through tsx from that package's own packages. check.mjs and
// check-negatives.mjs use it. It needs the package's packages: run npm install in packages/receipt-rules first.
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The package's folder: packages/receipt-rules in the nearest folder above this one that holds it. */
function packageDir() {
  const here = dirname(fileURLToPath(import.meta.url));
  for (let dir = here; ; dir = dirname(dir)) {
    const candidate = join(dir, 'packages', 'receipt-rules');
    if (existsSync(join(candidate, 'package.json'))) return candidate;
    if (dirname(dir) === dir) throw new Error(`no packages/receipt-rules in a folder above ${here}`);
  }
}

export async function loadReceiptCheck() {
  const pkg = packageDir();
  const require = createRequire(join(pkg, 'package.json'));
  const api = await import(pathToFileURL(require.resolve('tsx/esm/api')).href);
  const tsImport = api.tsImport ?? api.default?.tsImport;
  const mod = await tsImport(pathToFileURL(join(pkg, 'src/receiptCheck.ts')).href, import.meta.url);
  return mod.checkReceiptClaims;
}
