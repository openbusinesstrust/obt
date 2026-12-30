/**
 * WHERE THE SITE STANDS: its own folder, the root of its tree (this repository, or the public one, which has the same
 * packages in another place), and how it loads a file of a package. The site has no node_modules of its own, so it loads
 * a package by its files, never by its name.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function treeRootOf(from: string): string {
  for (let at = from; ; at = path.dirname(at)) {
    if (fs.existsSync(path.join(at, 'packages/receipt-rules/package.json'))) return at;
    if (path.dirname(at) === at) throw new Error(`no OBT tree above ${from}: packages/receipt-rules is not there`);
  }
}
/** The nearest folder above the site that holds the OBT packages. */
export const TREE_ROOT = treeRootOf(SITE_DIR);
export const RULES_DIR = path.join(TREE_ROOT, 'packages/receipt-rules');
export const load = <T>(file: string): Promise<T> => import(pathToFileURL(file).href) as Promise<T>;

/** The receipt's own words, which hold the names of the VAT test sets: a module with no imports. */
export const WORDS_FILE = path.join(RULES_DIR, 'src/receiptPageWords.ts');
