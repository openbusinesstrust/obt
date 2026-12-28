/**
 * The VAT test sets of the tree, read: `packages/obt-vat-conformance/packs`. The test pages (testsSite.ts) and the
 * country list (countries.ts) read them here.
 *
 * Every member of a case is known here. A pack or case member this file does not know is refused, so a new member of
 * the pack format can never go missing from a page unseen.
 */
import fs from 'node:fs';
import path from 'node:path';

export const PACKS_DIR = 'packages/obt-vat-conformance/packs';
/** The earlier versions of the packs, each as it was published. */
export const ARCHIVE_DIR = `${PACKS_DIR}/archive`;

export interface Source { quote: string; ref: string }
export interface Case {
  id: string; title: string; date: string; facts: Record<string, unknown>; expect: Record<string, unknown>;
  rests_on: string; sources?: Source[];
}
export interface Pack { pack: string; version: string; title: string; law_read_on: string; cases: Case[] }

const PACK_KEYS = ['pack', 'version', 'title', 'law_read_on', 'cases'];
const CASE_KEYS = ['id', 'title', 'date', 'facts', 'expect', 'rests_on', 'sources'];

function refuseUnknown(what: string, o: Record<string, unknown>, known: readonly string[]): void {
  const unknown = Object.keys(o).filter((k) => !known.includes(k));
  if (unknown.length) throw new Error(`${what} has a member the test pages do not show: ${unknown.join(', ')}. Add it to site/build/packs.ts, and show it in site/build/testsSite.ts.`);
}

/**
 * The packs of the tree, in a stable order (by file name), each read and checked for members this file knows. A page
 * is named after its pack, so two files of one pack (two versions side by side) are refused: the page would be written
 * twice, and a reader would not know which version it shows.
 */
export function packsOf(root: string): Array<{ file: string; json: Buffer; pack: Pack }> {
  const dir = path.join(root, PACKS_DIR);
  // A file with a twin of the same name in archive/ is an earlier version kept at its first address: not shown.
  const packs = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && !fs.existsSync(path.join(dir, 'archive', f))).sort().map((file) => {
    const json = fs.readFileSync(path.join(dir, file));
    const pack = JSON.parse(json.toString('utf8')) as Pack;
    refuseUnknown(file, pack as unknown as Record<string, unknown>, PACK_KEYS);
    for (const c of pack.cases) refuseUnknown(`${file}, case ${c.id}`, c as unknown as Record<string, unknown>, CASE_KEYS);
    return { file, json, pack };
  });
  const seen = new Map<string, string>();
  for (const { file, pack } of packs) {
    const other = seen.get(pack.pack);
    if (other) throw new Error(`two files of the pack ${pack.pack}: ${other} and ${file}. The test pages show one version of each pack; keep one file.`);
    seen.set(pack.pack, file);
  }
  return packs;
}
