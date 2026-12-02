/**
 * Writes the whole site of openbusinesstrust.eu into one folder (specSite.ts), ready to serve as it is: the GitHub
 * Pages workflow of the public repository runs it on each push and once a month (security.txt's `Expires` moves on).
 *
 *   cd packages/receipt-rules && npm ci
 *   npx tsx ../../site/build/pages.ts --out ../../_site [--day YYYY-MM-DD]
 *
 * It refuses a folder that is not empty, and it builds only from the public tree (an export), never from a tree that
 * still holds a private note.
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildSpecSite } from './specSite.js';

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const out = arg('--out');
if (!out) {
  console.error('usage: pages.ts --out <empty folder> [--day YYYY-MM-DD] [--root <public tree>]');
  process.exit(2);
}
const dest = path.resolve(out);
if (fs.existsSync(dest) && fs.readdirSync(dest).length) {
  console.error(`refused: ${dest} is not empty`);
  process.exit(2);
}
const files = buildSpecSite({ root: arg('--root'), day: arg('--day') ?? new Date().toISOString().slice(0, 10) });
for (const f of files) {
  const p = path.join(dest, f.path);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, f.bytes);
}
console.log(`wrote ${files.length} files under ${dest}`);
