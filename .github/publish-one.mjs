#!/usr/bin/env node
/**
 * Publishes ONE package of a version to npm, from the folder that it is run in. workflows/publish.yml runs it.
 *
 *   node publish-one.mjs <package name>
 *
 * It reads VERSION (the version of the tag) and COMMIT (the commit that is checked out). The package.json of the
 * folder must have that name and that version: so the question to npm and the publish are about one package. Each
 * entry of its `files` must be in the folder. Each dependency that an install reads must name a version, not a place
 * on this machine: the one who installs the package from npm has no such place.
 *
 * npm first asks GitHub for a short-lived proof of this workflow, and npmjs.com takes it for a package that has this
 * workflow as its trusted publisher. For a package that has none yet, npm uses NPM_TOKEN.
 *
 * One version is one commit. A version that is on npm already from THIS commit is left as it is, so a run can be made
 * again after a step failed. A version that is on npm from another commit, or from a commit that npm does not name,
 * stops the run: publish a new version.
 */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const stop = (words) => { console.error(words); process.exit(1); };

const [name] = process.argv.slice(2);
const { VERSION: version, COMMIT: commit, NPM_TOKEN: token } = process.env;
if (!name || !version || !commit) stop('publish-one.mjs <package name>, with VERSION (the version of the tag) and COMMIT (the commit that is checked out)');

let own = null;
try { own = JSON.parse(fs.readFileSync('package.json', 'utf8')); } catch { own = null; }
if (own === null || typeof own !== 'object') stop(`no package.json that reads as JSON in ${process.cwd()}`);
if (own.name !== name || own.version !== version) stop(`the package of this folder is ${own.name} ${own.version}; this step is for ${name} ${version}`);
// Each file and folder that the package says it holds is in the folder: no package leaves without its files (a build
// makes the files of the data package).
const absent = (Array.isArray(own.files) ? own.files : []).filter((entry) => typeof entry !== 'string' || !fs.existsSync(entry));
if (absent.length > 0) stop(`${name} ${version}: not in the folder: ${absent.join(', ')}`);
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

const env = { ...process.env };
if (token) env.NODE_AUTH_TOKEN = token;
const published = spawnSync('npm', ['publish', '--provenance', '--access', 'public'], { stdio: 'inherit', env });
process.exit(published.status ?? 1);
