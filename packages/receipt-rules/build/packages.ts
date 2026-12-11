/**
 * WHERE THE PUBLIC TREE'S PACKAGES ARE, and how a build names a file it read. One module, so the rules bundle and the
 * landing page find their packages, and name their inputs, the same way in every checkout of the OBT tree.
 *
 * The tree is found from this package: its parent folder holds the OBT packages (`receipt-rules`, `obt-checker`,
 * `obt-vat-conformance`). LexPin's package is a dependency from outside the tree: it is the sibling folder `lexpin`
 * where a checkout has one, else the installed package under `node_modules`. Either way a build reads its `src/`
 * (the package ships it), so a change of LexPin's code is a change of every bundle's inputs.
 *
 * A build reads OBT's own packages by their SOURCE (`packageSourceEntries`): the input of a committed bundle is then a
 * file that Git tracks, never a `dist/` that an older build left behind, and a tree whose packages are not built still
 * builds. ONE RULE, from the package's own exports map: the entry `./dist/<name>.js` is the file `src/<name>.ts`, and
 * an entry in `src/` is that file. An entry with no code (a JSON file) is left out.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'esbuild';

/** This package's folder, and the folder of the OBT packages. */
export const RECEIPT_RULES_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PACKAGES_DIR = path.dirname(RECEIPT_RULES_DIR);
/** The tree's root: the folder that holds `packages/`. */
export const TREE_ROOT = path.dirname(PACKAGES_DIR);

export const RECEIPT_RULES_PACKAGE = '@openbusinesstrust/receipt-rules';
export const CHECKER_PACKAGE = '@openbusinesstrust/checker';
export const VAT_CONFORMANCE_PACKAGE = '@openbusinesstrust/vat-conformance';
export const LEXPIN_PACKAGE = '@lexpin-standard/lexpin';

const nameIn = (dir: string): string | null => {
  try {
    return (JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) as { name?: string }).name ?? null;
  } catch {
    return null;
  }
};

/** An OBT package's folder: `packages/<folder>`, refused when the package there has another name. */
export function obtPackageDir(folder: string, expectedName: string): string {
  const dir = path.join(PACKAGES_DIR, folder);
  const name = nameIn(dir);
  if (name !== expectedName) throw new Error(`packages/${folder} is named ${name ?? '(no package)'}, not ${expectedName}`);
  return dir;
}

export const CHECKER_DIR = obtPackageDir('obt-checker', CHECKER_PACKAGE);
export const VAT_CONFORMANCE_DIR = obtPackageDir('obt-vat-conformance', VAT_CONFORMANCE_PACKAGE);

/** LexPin's folder: the sibling `packages/lexpin`, else the package installed for this one. It must hold its `src/`. */
export function lexpinDir(): string {
  const sibling = path.join(PACKAGES_DIR, 'lexpin');
  let dir: string | null = nameIn(sibling) === LEXPIN_PACKAGE ? sibling : null;
  for (let at = RECEIPT_RULES_DIR; dir === null; at = path.dirname(at)) {
    const installed = path.join(at, 'node_modules', ...LEXPIN_PACKAGE.split('/'));
    if (nameIn(installed) === LEXPIN_PACKAGE) dir = installed;
    else if (path.dirname(at) === at) throw new Error(`${LEXPIN_PACKAGE} is not installed: run npm ci in packages/receipt-rules`);
  }
  if (!fs.existsSync(path.join(dir, 'src'))) throw new Error(`${LEXPIN_PACKAGE} in ${dir} has no src/: a build reads LexPin's source`);
  return dir;
}

/** Each code entry of the package in `packageDir`, as a program imports it (`<name>/<subpath>`), with its source file. */
export function packageSourceEntries(packageDir: string, expectedName: string): Readonly<Record<string, string>> {
  const { name, exports } = JSON.parse(fs.readFileSync(path.join(packageDir, 'package.json'), 'utf8')) as {
    name: string; exports: Record<string, string | { import: string }>;
  };
  if (name !== expectedName) throw new Error(`${packageDir} is named ${name}, not ${expectedName}`);
  const entries: Record<string, string> = {};
  for (const [subpath, entry] of Object.entries(exports)) {
    if (typeof entry === 'string') continue;
    const built = /^\.\/dist\/(.+)\.js$/.exec(entry.import);
    const source = /^\.\/src\/.+\.m?[jt]s$/.test(entry.import);
    // A bundle the package ships as a file of its own (the checker's rules/*.mjs, made by receipt-rules' build/bundle.ts):
    // the file of this tree. Without it, a work tree that links its node_modules to another tree's would read that
    // tree's bundle, and a test would check an old copy of the rules.
    const shipped = /^\.\/rules\/.+\.mjs$/.test(entry.import);
    if (!built && !source && !shipped) continue;
    const file = built ? path.join(packageDir, 'src', `${built[1]}.ts`) : path.join(packageDir, entry.import);
    if (!fs.existsSync(file)) throw new Error(`${name} exports ${subpath}, and ${file} is not there`);
    entries[subpath === '.' ? name : `${name}${subpath.slice(1)}`] = file;
  }
  return Object.freeze(entries);
}

/** For an esbuild build: an import of the package resolves to its source file. An entry it does not export is left to esbuild. */
export function packageSourcePlugin(packageDir: string, expectedName: string): Plugin {
  const entries = packageSourceEntries(packageDir, expectedName);
  const filter = new RegExp(`^${expectedName.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?:/|$)`);
  return {
    name: `source-of-${expectedName}`,
    setup(build) {
      build.onResolve({ filter }, (args) => {
        const file = entries[args.path];
        return file === undefined ? undefined : { path: file };
      });
    },
  };
}

/** The plugins that make a browser bundle read the OBT packages and LexPin's as source. */
export function sourcePlugins(): Plugin[] {
  return [
    packageSourcePlugin(RECEIPT_RULES_DIR, RECEIPT_RULES_PACKAGE),
    packageSourcePlugin(CHECKER_DIR, CHECKER_PACKAGE),
    packageSourcePlugin(lexpinDir(), LEXPIN_PACKAGE),
  ];
}

const versionIn = (dir: string): string =>
  (JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) as { version: string }).version;
/** A path with every link followed (a bundler reports real paths; a checkout may sit under a linked folder). */
const real = (p: string): string => {
  try {
    return fs.realpathSync(p);
  } catch {
    return path.resolve(p);
  }
};
const inside = (dir: string, file: string): string | null => {
  const rel = path.relative(real(dir), file);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel.split(path.sep).join('/') : null;
};

/** A package's name and version for a file under node_modules, else null. */
function installedPackageOf(file: string): string | null {
  const parts = file.split(path.sep);
  const at = parts.lastIndexOf('node_modules');
  if (at < 0) return null;
  const name = parts[at + 1].startsWith('@') ? `${parts[at + 1]}/${parts[at + 2]}` : parts[at + 1];
  return `${name}@${versionIn(path.join(parts.slice(0, at + 1).join(path.sep) || path.sep, ...name.split('/')))}`;
}

/**
 * The sha256 of a build's INPUTS, never of its output (a new esbuild may write other bytes for the same inputs, and
 * that is no drift), named the same in every checkout: a file of an OBT package or of LexPin's by the package's name
 * and its path there (`@openbusinesstrust/receipt-rules/src/receiptCheck.ts`) with its bytes; a file of a named
 * folder (`site`) by that name and its path, with its bytes; any other installed package (ajv) by name and version. A
 * file of none of these is refused: a public build reads nothing outside the public tree.
 */
export function inputsSha256(files: readonly string[], folders: Readonly<Record<string, string>> = {}): string {
  const own: Array<[string, string]> = [
    [RECEIPT_RULES_PACKAGE, RECEIPT_RULES_DIR], [CHECKER_PACKAGE, CHECKER_DIR], [VAT_CONFORMANCE_PACKAGE, VAT_CONFORMANCE_DIR],
    [LEXPIN_PACKAGE, lexpinDir()], ...Object.entries(folders),
  ];
  const lines = new Set<string>();
  for (const input of files) {
    const file = real(input);
    // A source package first: LexPin's may itself be installed under node_modules.
    const hit = own.map(([name, dir]) => [name, inside(dir, file)] as const).find(([, rel]) => rel !== null && !rel.split('/').includes('node_modules'));
    if (hit) {
      lines.add(`${hit[0]}/${hit[1]} ${createHash('sha256').update(fs.readFileSync(file)).digest('hex')}`);
      continue;
    }
    const installed = installedPackageOf(file);
    if (!installed) throw new Error(`an input outside the public tree: ${path.relative(TREE_ROOT, file)}`);
    lines.add(installed);
  }
  return createHash('sha256').update([...lines].sort().join('\n')).digest('hex');
}
