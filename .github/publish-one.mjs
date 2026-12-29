#!/usr/bin/env node
/**
 * Publishes ONE package of a version to npm, from the folder that it is run in. workflows/publish.yml runs it.
 *
 *   node publish-one.mjs <package name> [--check]
 *
 * `--check` makes every check below and asks npm the same questions, but sends nothing. The workflow makes it for all six
 * packages before the first one goes out: so a fault of the last package does not leave a version half published.
 *
 * It reads VERSION (the version of the tag) and COMMIT (the commit that is checked out). The package.json of the
 * folder must have that name and that version: so the question to npm and the publish are about one package. Each
 * entry of its `files` must be in the folder, and each file that its entry points name. Each dependency that an install
 * reads must name a version, not a place on this machine: the one who installs the package from npm has no such place.
 *
 * npm runs no script of the package here (`--ignore-scripts`): a build is a step of the workflow, before this one.
 *
 * Two ways to npm, and NPM_TOKEN says which one:
 *   - with NPM_TOKEN (the first version of a package: npm sets a trusted publisher only on a package that exists), the
 *     version is STAGED (`npm stage publish`). Nobody can install it until the owner approves it on npmjs.com with a
 *     second factor. A token of the kind "Read and write (stage only)" is enough. A stolen one cannot publish a version,
 *     but it can stage one, so the owner reads what waits before an approval;
 *   - without it, npm asks GitHub for a short-lived proof of this workflow, and npmjs.com takes that proof for a package
 *     that has this workflow as its trusted publisher. The version is published.
 *
 * One version is one commit. A version that is on npm already from THIS commit is left as it is, so a run can be made
 * again after a step failed. A version that is on npm from another commit, or from a commit that npm does not name,
 * stops the run: publish a new version.
 *
 * A version that waits for the owner's approval is left as it is when it holds these files. npm does not say from which
 * commit a waiting version is, so its files decide (the SHA-1 of the packed file, as npm lists it). With other files the
 * run stops: the owner rejects that version first. Else an approval would publish the files of the older run.
 */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const stop = (words) => { console.error(words); process.exit(1); };

const [name, mode] = process.argv.slice(2);
const { VERSION: version, COMMIT: commit, NPM_TOKEN: token } = process.env;
if (!name || !version || !commit || (mode !== undefined && mode !== '--check')) stop('publish-one.mjs <package name> [--check], with VERSION (the version of the tag) and COMMIT (the commit that is checked out)');

let own = null;
try { own = JSON.parse(fs.readFileSync('package.json', 'utf8')); } catch { own = null; }
if (own === null || typeof own !== 'object') stop(`no package.json that reads as JSON in ${process.cwd()}`);
if (own.name !== name || own.version !== version) stop(`the package of this folder is ${own.name} ${own.version}; this step is for ${name} ${version}`);
// Each file and folder that the package says it holds is in the folder: no package leaves without its files (a build
// makes the files of the data package).
const absent = (Array.isArray(own.files) ? own.files : []).filter((entry) => typeof entry !== 'string' || !fs.existsSync(entry));
if (absent.length > 0) stop(`${name} ${version}: not in the folder: ${absent.join(', ')}`);
// Each file that `main`, `types`, `bin` and `exports` name is in the folder: a build that left one out stops here, and
// not at the first import of the one who installs the package. A pattern (`./spec/*`) names no one file.
const filesNamed = (value) => (typeof value === 'string' ? [value] : value !== null && typeof value === 'object' ? Object.values(value).flatMap(filesNamed) : []);
const notBuilt = [...new Set([own.main, own.types, own.bin, own.exports].flatMap(filesNamed))].filter((entry) => !entry.includes('*') && !fs.existsSync(entry));
if (notBuilt.length > 0) stop(`${name} ${version}: an entry point names a file that is not in the folder: ${notBuilt.join(', ')}`);
// A dependency that names a place on this machine (`file:../a-folder`, a path) installs in this repository and in no
// other place. In the repository a package may use another package of the tree so; the workflow writes the version
// in its place before this step. A package that still names a place is not published, and neither is one whose
// dependencies cannot be read. devDependencies are not read: an install of the package does not take them.
const A_PLACE = /^(?:file:|link:|workspace:|\.\.?\/|\/|~\/)/;
const FIELDS = ['dependencies', 'optionalDependencies', 'peerDependencies'].filter((field) => own[field] !== undefined);
const unread = FIELDS.filter((field) => own[field] === null || typeof own[field] !== 'object' || Array.isArray(own[field]));
if (unread.length > 0) stop(`${name} ${version}: not a list of names and versions in package.json: ${unread.join(', ')}`);
const places = FIELDS.flatMap((field) => Object.entries(own[field])).filter(([, spec]) => typeof spec !== 'string' || A_PLACE.test(spec));
if (places.length > 0) stop(`${name} ${version}: a dependency names a place on this machine, not a version: ${places.map(([dep, spec]) => `${dep} (${spec})`).join(', ')}`);

/**
 * What `npm view` says of one field of the version: { ok, text }. `ok` is false when npm has no such version, or cannot
 * say. `text` is the last line that npm wrote: a notice before the answer changes nothing.
 */
const view = (field) => {
  const out = spawnSync('npm', ['view', `${name}@${version}`, field], { encoding: 'utf8' });
  const lines = out.status === 0 ? out.stdout.split('\n').map((line) => line.trim()).filter((line) => line !== '') : [];
  // npm says E404 when the package or the version is not there; any other failure means it could not say.
  const notThere = out.status !== 0 && /\bE404\b|404 Not Found/.test(`${out.stderr ?? ''}${out.stdout ?? ''}`);
  return { ok: out.status === 0, notThere, text: lines.at(-1) ?? '' };
};

const asked = view('version');
// Publish only on a clear "not on npm": a registry that cannot answer stops the run, never leads to a publish.
if (!asked.ok && !asked.notThere) stop(`${name} ${version}: npm could not say whether this version is on npm. Run again.`);
if (asked.text !== '') {
  const from = view('gitHead');
  if (!from.ok) stop(`${name} ${version} is on npm already, and npm did not say from which commit. Run again.`);
  if (from.text === commit) {
    console.log(`${name} ${version} is on npm already, from this commit: left as it is`);
    process.exit(0);
  }
  stop(`${name} ${version} is on npm already, from ${from.text === '' ? 'a commit that npm does not name' : from.text}. This run is of ${commit}. One version is one commit: publish a new version.`);
}

const HOW = ['--provenance', '--access', 'public', '--ignore-scripts'];
const ready = (next) => { console.log(`${name} ${version} is ready: it is not on npm, and the run ${next} it`); process.exit(0); };
if (!token && mode === '--check') ready('publishes');
if (!token) process.exit(spawnSync('npm', ['publish', ...HOW], { stdio: 'inherit' }).status ?? 1);

const env = { ...process.env, NODE_AUTH_TOKEN: token };
/** The JSON list in what npm wrote, or null. A notice before it changes nothing: it starts at the first `[` that starts a line. */
const listIn = (text) => {
  try { const items = JSON.parse(text.slice(text.search(/^\[/m))); return Array.isArray(items) ? items : null; } catch { return null; }
};
/** npm's own words for why it did not answer: the code, and the line after it. npm takes a token out of what it prints. */
const reasonOf = (out) => [...`${out.stderr ?? ''}`.matchAll(/^npm error (.+)$/gm)].map((m) => m[1].trim()).slice(0, 2).join('; ').slice(0, 300) || `npm ended with ${out.status}`;
let whyNot = '';
/** The versions of the package that wait for an approval, or null when npm could not say (`whyNot` has its words). A new package has none. */
const waiting = () => {
  const out = spawnSync('npm', ['stage', 'list', name, '--json'], { encoding: 'utf8', env });
  if (out.status !== 0) {
    if (/\bE404\b|404 Not Found/.test(`${out.stderr ?? ''}${out.stdout ?? ''}`)) return [];
    whyNot = reasonOf(out);
    return null;
  }
  const list = listIn(out.stdout);
  if (list === null) whyNot = 'its answer is no list';
  return list;
};
/** The SHA-1 of the file that npm packs from this folder, as npm lists it for a waiting version, or null. */
const packedHere = () => {
  const out = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { encoding: 'utf8' });
  const sum = out.status === 0 ? listIn(out.stdout)?.[0]?.shasum : null;
  return typeof sum === 'string' && /^[0-9a-f]{40}$/.test(sum) ? sum : null;
};
const APPROVE = 'The owner approves it on npmjs.com (Staged Packages), or rejects it there.';
const staged = waiting();
if (staged === null) stop(`${name} ${version}: npm did not say whether this version waits for an approval (${whyNot}). With E401 or E403, the token NPM_TOKEN is wrong or lacks a right: save a new one, then run again.`);
const waits = staged.find((item) => item?.version === version);
if (waits !== undefined) {
  const here = packedHere();
  if (here === null) stop(`${name} ${version} is staged on npm already, and npm could not pack this folder to compare the two. Run again.`);
  if (waits.shasum !== here) stop(`${name} ${version} is staged on npm already, with OTHER files (${waits.shasum ?? 'npm names no SHA-1'}; this folder packs to ${here}). Do not approve it: reject it on npmjs.com (Staged Packages), then run again.`);
  console.log(`${name} ${version} is staged on npm already with these files, and waits: left as it is. ${APPROVE}`);
  process.exit(0);
}
if (mode === '--check') ready('stages');
const done = spawnSync('npm', ['stage', 'publish', ...HOW], { stdio: 'inherit', env });
if (done.status === 0) console.log(`${name} ${version} is staged: nobody can install it yet. ${APPROVE}`);
process.exit(done.status ?? 1);
