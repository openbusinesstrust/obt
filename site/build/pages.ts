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
import { checkedEngineListing, TREE_ROOT } from './obtSite.js';
import { LEXPIN_LINKS_LIVE, NO_LEGAL_REF_LINKS, legalRefLinksOf } from './legalRefLinks.js';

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
// The tested engines as the checked list gives them: a list that does not hold builds no site (OBT-CHK-7.4-01).
const engines = await checkedEngineListing();
if (engines.problems.length) {
  console.error(`refused: site/implementations.json does not hold: ${engines.problems.join('; ')}`);
  process.exit(2);
}
// A LexPin links to its check on the LexPin site only while the switch is on (legalRefLinks.ts). LexPin is the copy
// the rules package installs, as for every package the site loads (obtSite.ts).
const legalRefHref = LEXPIN_LINKS_LIVE ? await legalRefLinksOf(TREE_ROOT) : NO_LEGAL_REF_LINKS;
const files = buildSpecSite({ root: arg('--root'), day: arg('--day') ?? new Date().toISOString().slice(0, 10), engines: engines.listing, legalRefHref });
for (const f of files) {
  const p = path.join(dest, f.path);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, f.bytes);
}
console.log(`wrote ${files.length} files under ${dest}`);
