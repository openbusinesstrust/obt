/**
 * A LexPin on a page of the site (a spec page, a test set page) links to its check on the LexPin site:
 * `https://lexpin.org/?ref=eu:dir.2006.112@2025-04-14/art_44`.
 *
 * Both halves are LexPin's own code, loaded from the copy the rules package installs (the site has no node_modules of
 * its own). LexPin's reader decides what a LexPin is (`parseLegalRef`): a string that names its edition. A bare act key
 * (`pt:civa`) names no one text, so it stays plain text. LexPin's writer makes the address (`linkOf` from
 * `LEXPIN_CHECK_ORIGIN`). This file has no grammar and no address rule of its own.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * THE SWITCH. On since 8 December 2026: the LexPin site answers at https://lexpin.org/ (its check page, the spec, the
 * registers and the vectors). Off, a page shows each LexPin as plain code. The site's tests run the links either way.
 */
export const LEXPIN_LINKS_LIVE = true;

/** The address of the check of a code span, or null when the span is not a LexPin that names its edition. */
export type LegalRefHref = (text: string) => string | null;

/** No links: the pages show each LexPin as plain code. */
export const NO_LEGAL_REF_LINKS: LegalRefHref = () => null;

const LEXPIN = '@lexpin-standard/lexpin';

/** The file that LexPin's `exports` gives to `import` for one subpath (`.`, `./link`). */
function exportFileOf(pkgDir: string, exportsMap: Record<string, unknown>, subpath: string): string {
  const entry = exportsMap[subpath];
  const file = typeof entry === 'string' ? entry : entry && typeof entry === 'object' ? (entry as { import?: unknown }).import : undefined;
  if (typeof file !== 'string') throw new Error(`${LEXPIN} has no "${subpath}" export for import`);
  return path.join(pkgDir, file);
}

/** LexPin's reader and its address writer, from the rules package's install in the tree `root` (the folder with `packages/`). */
export async function legalRefLinksOf(root: string): Promise<LegalRefHref> {
  const pkgDir = path.join(root, 'packages/receipt-rules/node_modules', LEXPIN);
  const pkg = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')) as { exports?: Record<string, unknown> };
  if (!pkg.exports) throw new Error(`${LEXPIN} in ${pkgDir} has no exports`);
  const load = <T>(subpath: string): Promise<T> => import(pathToFileURL(exportFileOf(pkgDir, pkg.exports!, subpath)).href) as Promise<T>;
  const { parseLegalRef } = await load<{ parseLegalRef: (s: string) => { ok: boolean } }>('.');
  const { linkOf, LEXPIN_CHECK_ORIGIN } = await load<{ linkOf: (origin: string, value: string) => string; LEXPIN_CHECK_ORIGIN: string }>('./link');
  return (text) => (parseLegalRef(text).ok ? linkOf(LEXPIN_CHECK_ORIGIN, text) : null);
}
