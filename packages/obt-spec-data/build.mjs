#!/usr/bin/env node
/**
 * Builds the data of this package from the tree that holds it. Each file keeps the path that it has in the public
 * repository of the standard, so a file that names another one (by that path, or as a file beside it) finds it:
 *   spec/                            each JSON Schema of the specification (`*.schema.json`), and each other file of
 *                                    the specification's folders that Part 6 names (the claim cases of a key and of
 *                                    a receipt);
 *   packages/obt-checker/fixtures/   each test vector file of the reference checker, each file that a vector file
 *                                    names, and each file and folder of those fixtures that Part 6 names;
 *   index.json                       each of these files with its kind, its size and its SHA-256.
 * git does not hold these copies: `npm pack` makes them (`prepack`).
 *
 *   node build.mjs               builds into this folder
 *   node build.mjs --out <dir>   builds into another folder
 *
 * Part 6 ("Checking and tests") is the list. A name that Part 6 writes as code must be found when it is a data file
 * by its ending (DATA_FILE) or a path under the checker's fixtures: when it is not found, the build stops. A data
 * file that Part 6 names and that is no file of this package is named in NOT_A_SET.
 *
 * In the out folder the build's own are the folders `spec` and `packages`, and `index.json`. It follows no link
 * there. It takes away only files that the build before it wrote (the index.json there lists them). It stops before
 * it changes anything when its two folders hold a file that is not its own.
 *
 * The tree is the repository that holds this package. The specification is its folder `spec`: at the root of the
 * tree, or at most 3 folders below it. No install is needed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PART_0 = 'obt-part0-overview.md';
const PART_6 = 'obt-part6-checking-and-tests.md';
/** The checker's test data, from the root of the tree. It is also their place in the package. */
const FIXTURES = 'packages/obt-checker/fixtures';
/** The place of the specification's files in the package: their folder in the public repository. */
const SPEC = 'spec';
/** The folders of the out folder that are the build's own. */
const OWN = ['spec', 'packages'];
const isVectorFile = (name) => /(^|-)vectors\.json$/.test(name);
/** A data file, by the ending of its name: the endings of the checker's test data. */
const DATA_FILE = /\.(?:json|jsonld|ttl|xml|jws|jwt|sd-jwt|der|tsr|pdf)$/;
/** The data files that Part 6 names and that are no file of this package: a file of the site. */
export const NOT_A_SET = new Set(['issuers.json']);
/**
 * The folders of the specification that hold no data of the standard: `review`. The build reads no file there, so a file of the same name as one that Part 6 names never comes in by its name.
 */
export const NOT_SPEC_DATA = new Set(['review']);

/**
 * Each folder `spec` that holds Part 0, at `dir` or at most `depth` folders below it. A hidden folder and
 * `node_modules` are not read, and no folder that is a tree of its own (it holds the reference checker: a copy of the
 * tree).
 */
function specFoldersOf(dir, depth = 3) {
  const found = [];
  let level = [dir];
  for (let n = 0; n <= depth; n += 1) {
    const next = [];
    for (const folder of level) {
      const spec = path.join(folder, 'spec');
      if (fs.existsSync(path.join(spec, PART_0))) found.push(spec);
      if (n === depth) continue;
      for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
        if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') continue;
        const below = path.join(folder, entry.name);
        if (fs.existsSync(path.join(below, FIXTURES))) continue;
        next.push(below);
      }
    }
    level = next;
  }
  return found;
}

/** The folders of the sources, from the root of the tree. It says what is missing, and it takes no folder by a guess. */
export function sourcesOf(root = path.resolve(HERE, '../..')) {
  const specs = specFoldersOf(root);
  const fixtures = path.join(root, FIXTURES);
  if (specs.length === 0) throw new Error(`no folder \`spec\` with the specification in ${root}, or at most 3 folders below it`);
  if (specs.length > 1) throw new Error(`more than one folder \`spec\` with the specification under ${root}: ${specs.join(', ')}`);
  const [spec] = specs;
  if (!fs.existsSync(fixtures)) throw new Error(`no test vectors of the reference checker under ${root} (${FIXTURES})`);
  if (!fs.existsSync(path.join(spec, PART_6))) throw new Error(`${PART_6} is not in ${spec}: it names the vector sets`);
  return { spec, fixtures };
}

/** Each text of a JSON value, and each name of a member: a vector file names a file by its name, as a value or as a member's name. */
function textsOf(value, out = new Set()) {
  if (typeof value === 'string') out.add(value);
  else if (Array.isArray(value)) for (const item of value) textsOf(item, out);
  else if (value !== null && typeof value === 'object') for (const [name, member] of Object.entries(value)) { out.add(name); textsOf(member, out); }
  return out;
}

/** Every file under `dir`, as paths from it, sorted. A link is no file: the build copies none. */
function filesUnder(dir, prefix = '') {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) out.push(...filesUnder(path.join(dir, entry.name), name));
    else if (entry.isFile()) out.push(name);
  }
  return out.sort();
}

/**
 * The names that a text writes as code: each code span of one line that holds no space, outside a fenced block. A
 * span opens and closes with the same count of backticks.
 */
export function namesOfPart6(text) {
  const names = new Set();
  let fenced = false;
  for (const line of text.split('\n')) {
    if (/^\s*(?:```|~~~)/.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    for (const span of line.matchAll(/(?<!`)(`+)(?!`)(.+?)(?<!`)\1(?!`)/g)) {
      const name = span[2].trim();
      if (name !== '' && !/\s/.test(name)) names.add(name);
    }
  }
  return [...names];
}

/**
 * The files of the package, each { path, kind, from }: `path` in the package, `from` its source. `kind`: `schema`, a
 * JSON Schema of the specification; `vectors`, a vector file; `fixture`, another file that a vector file or Part 6
 * names. It throws when Part 6 names a file that must be found and is not, and when there is no schema or no vector
 * file.
 */
export function filesOf({ spec, fixtures }) {
  const files = [];
  const taken = new Set();
  // One source is one file of the package.
  const add = (to, kind, from) => { if (!taken.has(from)) { taken.add(from); files.push({ path: to, kind, from }); } };
  const kindOf = (name) => (isVectorFile(path.basename(name)) || path.basename(name) === 'expected.json' ? 'vectors' : 'fixture');
  const addSpec = (name) => add(`${SPEC}/${name}`, name.endsWith('.schema.json') ? 'schema' : kindOf(name), path.join(spec, name));
  const addFixture = (name) => add(`${FIXTURES}/${name}`, kindOf(name), path.join(fixtures, name));
  const specFiles = filesUnder(spec).filter((name) => !NOT_SPEC_DATA.has(name.split('/')[0]));
  const fixtureFiles = filesUnder(fixtures);
  for (const name of specFiles) if (name.endsWith('.schema.json')) addSpec(name);
  // The vector files of the checker, and each file of its fixtures that one of them names.
  const top = new Set(fixtureFiles.filter((name) => !name.includes('/')));
  for (const name of top) {
    if (!isVectorFile(name)) continue;
    addFixture(name);
    for (const text of textsOf(JSON.parse(fs.readFileSync(path.join(fixtures, name), 'utf8')))) if (top.has(text)) addFixture(text);
  }
  // What Part 6 names.
  const missing = [];
  for (const written of namesOfPart6(fs.readFileSync(path.join(spec, PART_6), 'utf8'))) {
    // A path that leaves the folder, or an address: a file of another repository, or of the web.
    if (written.startsWith('..') || written.includes('://')) continue;
    // The name as a path from the root of the repository or of a folder: with no `./` or `/` before it, and with
    // no pointer into the file after it (`#...`).
    const name = written.replace(/^\.?\//, '').replace(/#.*$/, '');
    let found = [];
    if (/^(?:packages\/obt-checker\/)?fixtures\//.test(name)) {
      // A path under the checker's fixtures: a file, or a folder with all that it holds.
      const at = name.replace(/^(?:packages\/obt-checker\/)?fixtures\//, '').replace(/\/$/, '');
      if (at === '') continue;
      found = fixtureFiles.filter((file) => file === at || file.startsWith(`${at}/`)).map((file) => () => addFixture(file));
    } else if (DATA_FILE.test(name) && !NOT_A_SET.has(name)) {
      // A data file: by its path from the fixtures, or from the specification's folder (with `spec/` before it or
      // not). A name that is no such path is taken where a path ends with it, in their sub-folders.
      const inSpec = name.replace(/^spec\//, '');
      const isPath = fixtureFiles.includes(name) || specFiles.includes(inSpec);
      const inFixtures = isPath ? (file) => file === name : (file) => file.endsWith(`/${name}`);
      const ofSpec = isPath ? (file) => file === inSpec : (file) => file.endsWith(`/${name}`);
      found = [...fixtureFiles.filter(inFixtures).map((file) => () => addFixture(file)), ...specFiles.filter(ofSpec).map((file) => () => addSpec(file))];
    } else continue;
    if (found.length === 0) missing.push(written);
    for (const take of found) take();
  }
  if (missing.length > 0) throw new Error(`Part 6 names ${missing.length === 1 ? 'a file' : 'files'} that this build does not find: ${missing.join(', ')}. A data file that is no file of this package is named in NOT_A_SET of build.mjs.`);
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  if (!files.some((file) => file.kind === 'schema')) throw new Error(`no JSON Schema (*.schema.json) in ${spec}`);
  if (!files.some((file) => file.kind === 'vectors')) throw new Error(`no vector file in ${fixtures}`);
  return files;
}

/** A path of the build's own in an out folder: under one of its two places, with no step back and no empty step. */
const isOwnPath = (name) => typeof name === 'string' && !name.includes('\\') && !name.includes('\0')
  && (name.startsWith(`${SPEC}/`) || name.startsWith(`${FIXTURES}/`))
  && name.split('/').every((step) => step !== '' && step !== '.' && step !== '..');

/**
 * Every entry under `dir/at` that is no folder, as { path, plain }: `plain` says that it is a file and no link. The
 * walk follows no link: a link to a folder is an entry.
 */
function entriesUnder(dir, at) {
  const stat = fs.lstatSync(path.join(dir, at), { throwIfNoEntry: false });
  if (stat === undefined) return [];
  if (!stat.isDirectory()) return [{ path: at, plain: stat.isFile() }];
  return fs.readdirSync(path.join(dir, at)).sort().flatMap((name) => entriesUnder(dir, `${at}/${name}`));
}

/** The real path of `dir`, also when it is not there yet: the real path of its nearest folder that is there, and the rest. */
function realOf(dir) {
  const rest = [];
  let at = path.resolve(dir);
  while (!fs.existsSync(at) && path.dirname(at) !== at) { rest.unshift(path.basename(at)); at = path.dirname(at); }
  return path.join(fs.realpathSync(at), ...rest);
}

/**
 * Builds into `out`: the copies, and index.json. It answers the index. It changes nothing when it stops: it stops
 * when `out` holds the sources or is in them, when `index.json` there is no plain file, and when its two folders
 * there hold a link or a file that is not its own (a file that this build writes, or that the build before it wrote).
 */
export function build(out = HERE, root = undefined) {
  const sources = sourcesOf(root);
  const files = filesOf(sources);
  const real = realOf(out);
  const within = (inner, outer) => inner === outer || inner.startsWith(`${outer}${path.sep}`);
  for (const source of [sources.spec, sources.fixtures].map((dir) => fs.realpathSync(dir))) {
    if (within(source, real) || within(real, source)) throw new Error(`the out folder ${real} holds the sources of the build, or is in them (${source}): give another folder`);
  }
  const indexFile = path.join(real, 'index.json');
  const indexStat = fs.lstatSync(indexFile, { throwIfNoEntry: false });
  if (indexStat !== undefined && !indexStat.isFile()) throw new Error(`${indexFile} is no plain file: take it away, or give another folder`);
  // What the build before this one wrote here, and this one does not write.
  const writes = new Set(files.map((file) => file.path));
  const stale = new Set();
  if (indexStat !== undefined) {
    let old = null;
    try { old = JSON.parse(fs.readFileSync(indexFile, 'utf8')); } catch { old = null; }
    const listed = old !== null && typeof old === 'object' && Array.isArray(old.files) ? old.files.map((file) => file?.path) : [];
    for (const name of listed) if (isOwnPath(name) && !writes.has(name)) stale.add(name);
  }
  const strangers = OWN.flatMap((folder) => entriesUnder(real, folder)).filter((entry) => !entry.plain || !(writes.has(entry.path) || stale.has(entry.path))).map((entry) => entry.path);
  if (strangers.length > 0) throw new Error(`${real} holds, in the build's own folders (${OWN.join(', ')}), ${strangers.length === 1 ? 'a link or a file' : `${strangers.length} links or files`} that no build wrote: ${strangers.slice(0, 5).join(', ')}${strangers.length > 5 ? ', ...' : ''}. Take ${strangers.length === 1 ? 'it' : 'them'} away, or give another folder.`);
  // From here every entry of the two folders is a plain file of a build, in plain folders.
  fs.mkdirSync(real, { recursive: true });
  for (const name of stale) fs.rmSync(path.join(real, name), { force: true });
  const index = {
    $comment: 'The files of this package, each at the path that it has in the public repository of the standard: with its kind (schema: a JSON Schema of the specification; vectors: a test vector file; fixture: another file that a vector file or Part 6 of the specification names), its size in bytes and its SHA-256. Every certificate, key, list and document here is TEST material.',
    version: JSON.parse(fs.readFileSync(path.join(HERE, 'package.json'), 'utf8')).version,
    files: [],
  };
  for (const file of files) {
    const bytes = fs.readFileSync(file.from);
    const to = path.join(real, file.path);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, bytes);
    index.files.push({ path: file.path, kind: file.kind, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
  }
  fs.writeFileSync(indexFile, `${JSON.stringify(index, null, 1)}\n`);
  return index;
}

// Run as a command: the real paths are compared, so a start through a linked folder is seen too.
if (process.argv[1] !== undefined && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const unknown = args.filter((word, n) => word !== '--out' && args[n - 1] !== '--out');
  if (unknown.length > 0 || (args.includes('--out') && (args[args.indexOf('--out') + 1] ?? '') === '')) {
    console.error('this command takes --out <folder>, and no other word');
    process.exitCode = 1;
  } else {
    const out = args.includes('--out') ? path.resolve(args[args.indexOf('--out') + 1]) : HERE;
    try {
      const index = build(out);
      const count = (kind) => index.files.filter((file) => file.kind === kind).length;
      console.log(`${count('schema')} schemas, ${count('vectors')} vector files, ${count('fixture')} other files that they or Part 6 name -> ${out}`);
    } catch (error) {
      console.error(`the build stopped: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    }
  }
}
