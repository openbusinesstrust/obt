/**
 * The data package. The build holds each file to its source, at the path that the file has in the public repository,
 * and the index to the files. The list of files follows Part 6 of the specification. In its out folder the build
 * follows no link, takes away only what a build wrote, and stops before any change on a file that is not its own.
 * npm packs the data, the index, the README and the licence only. The six packages of a version carry one version, and a
 * packed package names that version of another OBT package, never a folder.
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { build, filesOf, namesOfPart6, NOT_A_SET, NOT_SPEC_DATA, sourcesOf } from '../build.mjs';

const PACKAGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGES = path.resolve(PACKAGE, '..');
const FIX = 'packages/obt-checker/fixtures';
const PART_6 = 'obt-part6-checking-and-tests.md';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'obt-spec-data-'));
after(() => fs.rmSync(TMP, { recursive: true, force: true }));

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
/** Every entry under `dir` that is no folder, as paths from it. A link is an entry: the walk follows none. */
const walk = (dir, prefix = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`]));
const copy = (from, to, names) => { for (const name of names) if (fs.existsSync(path.join(from, name))) fs.cpSync(path.join(from, name), path.join(to, name), { recursive: true }); };
const write = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };
/** What `npm pack` would put in the archive of the package in `dir`, as sorted paths. */
const packed = (dir, ...more) => {
  const run = spawnSync('npm', ['pack', '--dry-run', '--json', ...more], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  // A package with a `prepack` script prints that script's lines before the list: the list starts at the first `[` that starts a line.
  return JSON.parse(run.stdout.slice(run.stdout.search(/^\[/m)))[0].files.map((file) => file.path).sort();
};

const SOURCES = sourcesOf();
const OUT = path.join(TMP, 'out');
const index = build(OUT);
const paths = index.files.map((file) => file.path);
const specFiles = walk(SOURCES.spec);
const fixtureFiles = walk(SOURCES.fixtures);
const part6 = fs.readFileSync(path.join(SOURCES.spec, PART_6), 'utf8');

test('the build holds each file to its source, at its path of the public repository, and the index to the files', () => {
  const sources = new Map(filesOf(SOURCES).map((file) => [file.path, file.from]));
  assert.deepEqual(paths, [...sources.keys()]);
  assert.deepEqual(paths, [...paths].sort());
  assert.equal(new Set(paths).size, paths.length);
  assert.equal(new Set(sources.values()).size, paths.length);
  for (const file of index.files) {
    // `spec/` and the file's path from the specification's folder; or the checker's fixtures folder and its path from there.
    const at = file.path.startsWith('spec/') ? path.join(SOURCES.spec, file.path.slice('spec/'.length))
      : file.path.startsWith(`${FIX}/`) ? path.join(SOURCES.fixtures, file.path.slice(FIX.length + 1)) : undefined;
    assert.equal(sources.get(file.path), at, file.path);
    const copyOf = fs.readFileSync(path.join(OUT, file.path));
    assert.ok(copyOf.equals(fs.readFileSync(at)), file.path);
    assert.deepEqual([file.bytes, file.sha256], [copyOf.length, sha(copyOf)], file.path);
  }
  assert.deepEqual(walk(OUT).sort(), [...paths, 'index.json'].sort());
  assert.deepEqual(json(path.join(OUT, 'index.json')), index);
  assert.deepEqual(Object.keys(index), ['$comment', 'version', 'files']);
  assert.equal(index.version, json(path.join(PACKAGE, 'package.json')).version);
});

test('what the package holds: the schemas, each vector file, each file that a vector file names', () => {
  const of = (kind) => index.files.filter((file) => file.kind === kind).map((file) => file.path);
  assert.deepEqual(index.files.filter((file) => !['schema', 'vectors', 'fixture'].includes(file.kind)), []);
  // The schemas: each `*.schema.json` of the specification's folder, found here by its own walk.
  assert.deepEqual(of('schema'), specFiles.filter((name) => name.endsWith('.schema.json')).map((name) => `spec/${name}`).sort());
  assert.ok(of('schema').length >= 10);
  // Of the specification's folder the package holds the schemas and, today, four files more: the claim cases that
  // Part 6 names. A fifth file is a change to look at.
  assert.deepEqual(paths.filter((p) => p.startsWith('spec/') && !p.endsWith('.schema.json')), ['spec/business-key-v0/cases-expected.json', 'spec/business-key-v0/vectors.json', 'spec/receipt-v0/cases-expected.json', 'spec/receipt-v0/vectors.json']);
  // The vector files of the checker: each top file of its test data whose name ends `vectors.json`.
  const top = fixtureFiles.filter((name) => !name.includes('/'));
  const vectorFiles = top.filter((name) => /(^|-)vectors\.json$/.test(name));
  assert.ok(vectorFiles.length >= 24);
  for (const name of vectorFiles) { assert.ok(paths.includes(`${FIX}/${name}`), name); json(path.join(OUT, FIX, name)); }
  // Each file that a vector file names, found here by a second way: the quoted texts of the file as it is written.
  let named = 0;
  for (const name of vectorFiles) {
    const quoted = new Set([...fs.readFileSync(path.join(SOURCES.fixtures, name), 'utf8').matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]));
    for (const other of top) if (quoted.has(other)) { named += 1; assert.ok(paths.includes(`${FIX}/${other}`), `${name} names ${other}`); }
  }
  assert.ok(named >= 500, `the vector files name ${named} files`);
  // Each class of file that a checker needs for those vectors.
  for (const end of ['.sd-jwt', '.jwt', '.jws', '.der', '.tsr', '.json', '.pdf', '.xml']) assert.ok(paths.some((p) => p.startsWith(`${FIX}/`) && p.endsWith(end)), end);
  assert.ok(paths.filter((p) => p.startsWith(`${FIX}/crl-`) && p.endsWith('.der')).length >= 20);
  // The ending of each file of the checker's test data is one that the build takes as a data file: all but one note.
  // A new ending is a change of DATA_FILE in build.mjs.
  assert.deepEqual(fixtureFiles.filter((name) => !/\.(?:json|jsonld|ttl|xml|jws|jwt|sd-jwt|der|tsr|pdf)$/.test(name)), ['odrl/README.md']);
});

test('the list follows Part 6: each file and folder of the checker\'s test data that it names is in the package', () => {
  // The names that Part 6 writes as code, read here in another way: a line outside a fenced block is cut at its
  // backticks, and each second piece is code.
  const coded = new Set();
  let fenced = false;
  for (const line of part6.split('\n')) {
    if (line.trimStart().startsWith('```')) { fenced = !fenced; continue; }
    if (!fenced) line.split('`').forEach((piece, n) => { if (n % 2 === 1 && piece !== '' && !/\s/.test(piece)) coded.add(piece); });
  }
  assert.deepEqual([...coded].sort(), namesOfPart6(part6).sort());
  let named = 0;
  for (const name of coded) {
    const under = /^(?:packages\/obt-checker\/)?fixtures\//.test(name);
    const at = name.replace(/^(?:packages\/obt-checker\/)?fixtures\//, '').replace(/\/$/, '');
    for (const file of fixtureFiles) {
      // A file by its path from the fixtures; a folder (only under its path) with all that it holds.
      if (at === '' || !(file === at || (under && file.startsWith(`${at}/`)))) continue;
      named += 1;
      assert.ok(paths.includes(`${FIX}/${file}`), `Part 6 names ${name}: ${file} is not in the package`);
    }
  }
  assert.ok(named >= 45, `Part 6 names ${named} files of the checker's test data`);
  // What only Part 6 brings in, by name.
  for (const p of [`${FIX}/xml/expected.json`, `${FIX}/call-real-key.json`, `${FIX}/call-real-permit.json`, `${FIX}/part-real-key.json`]) assert.ok(paths.includes(p), p);
  for (const folder of ['xml', 'odrl', 'gobl']) {
    assert.deepEqual(paths.filter((p) => p.startsWith(`${FIX}/${folder}/`)), fixtureFiles.filter((name) => name.startsWith(`${folder}/`)).map((name) => `${FIX}/${name}`).sort(), folder);
  }
  // The other way: each vector file of the checker is named in Part 6, by its name or by its path. All but these,
  // until Part 6 names them: take a name out of this list when Part 6 has it. A new vector file is named in Part 6.
  // Part 6 names every vector file of the checker since 13 December 2026: a new one is named there, or this fails.
  const NOT_NAMED_YET = [];
  const vectorFiles = fixtureFiles.filter((name) => !name.includes('/') && /(^|-)vectors\.json$/.test(name));
  for (const name of NOT_NAMED_YET) assert.ok(vectorFiles.includes(name), name);
  const inPart6 = (name) => [name, `fixtures/${name}`, `${FIX}/${name}`].some((form) => coded.has(form));
  assert.deepEqual(vectorFiles.filter((name) => !inPart6(name) && !NOT_NAMED_YET.includes(name)), []);
  // A name of NOT_A_SET is a name of Part 6, and no file of the specification or of the checker's test data.
  const every = [...specFiles, ...fixtureFiles].map((name) => path.basename(name));
  for (const name of NOT_A_SET) assert.ok(coded.has(name) && !every.includes(name), name);
});

test('a file that names another one finds it in the package', () => {
  // `xml/expected.json` names each file by its path in the repository.
  const xml = Object.keys(json(path.join(OUT, FIX, 'xml/expected.json')).files);
  assert.ok(xml.length >= 7);
  for (const name of xml) assert.ok(paths.includes(name), name);
  // A claim vector file names its schema as a file beside it.
  for (const part of ['receipt-v0', 'business-key-v0']) {
    const schema = json(path.join(OUT, 'spec', part, 'vectors.json')).schema;
    assert.equal(index.files.find((file) => file.path === `spec/${part}/${schema}`)?.kind, 'schema', part);
  }
});

/** A small tree: a specification with Part 0, Part 6 and one schema, and a checker with its test data. */
const treeOf = (name, text, more = {}) => {
  const root = path.join(TMP, name);
  const files = {
    'docs/x/spec/obt-part0-overview.md': '# Part 0\n',
    [`docs/x/spec/${PART_6}`]: text,
    'docs/x/spec/key-v0/key-v0.schema.json': '{}',
    'docs/x/spec/key-v0/vectors.json': '{"vectors":[]}',
    'docs/x/spec/key-v0/cases-expected.json': '{}',
    'docs/x/spec/key-v0/example.json': '{}',
    [`${FIX}/key-vectors.json`]: '{"vectors":[{"key":"key-a.sd-jwt","list":["root.der"],"by":{"u":"crl.der"}}],"key-b.sd-jwt":1}',
    [`${FIX}/key-a.sd-jwt`]: 'a', [`${FIX}/key-b.sd-jwt`]: 'b', [`${FIX}/root.der`]: 'r', [`${FIX}/crl.der`]: 'c',
    [`${FIX}/not-named.der`]: 'n', [`${FIX}/real-call.json`]: '{}',
    [`${FIX}/xml/expected.json`]: '{}', [`${FIX}/xml/a.xml`]: '<a/>', [`${FIX}/odrl/b.ttl`]: 'b',
    ...more,
  };
  for (const [file, content] of Object.entries(files)) if (content !== null) write(path.join(root, file), content);
  return root;
};
const pathsOf = (root) => filesOf(sourcesOf(root)).map((file) => `${file.kind} ${file.path}`);
const KEY_SET = [`fixture ${FIX}/crl.der`, `fixture ${FIX}/key-a.sd-jwt`, `fixture ${FIX}/key-b.sd-jwt`, `vectors ${FIX}/key-vectors.json`, `fixture ${FIX}/root.der`, 'schema spec/key-v0/key-v0.schema.json'];

test('a small tree: the rule for each form of a name in Part 6', () => {
  const text = 'The sets: `packages/obt-checker/fixtures/key-vectors.json`, `fixtures/xml`, `key-v0/vectors.json`, `cases-expected.json`, `./real-call.json`. '
    + 'No set: a word `not-a-file`, a member `expect.verdict`, a folder by its name alone `odrl`, the folder of the test data `packages/obt-checker/fixtures/`, '
    + 'a path of another repository `../other/vectors.json`, an address `https://example.org/other/blob/main/vectors/other-vectors.json`.\n';
  assert.deepEqual(pathsOf(treeOf('small', text)), [
    `fixture ${FIX}/crl.der`, `fixture ${FIX}/key-a.sd-jwt`, `fixture ${FIX}/key-b.sd-jwt`, `vectors ${FIX}/key-vectors.json`, `fixture ${FIX}/real-call.json`, `fixture ${FIX}/root.der`,
    `fixture ${FIX}/xml/a.xml`, `vectors ${FIX}/xml/expected.json`,
    'fixture spec/key-v0/cases-expected.json', 'schema spec/key-v0/key-v0.schema.json', 'vectors spec/key-v0/vectors.json',
  ]);
  // A path from the root of the repository, with `/` before it or `spec/`; a pointer into a file after its name.
  assert.deepEqual(pathsOf(treeOf('other-forms', 'The sets: `/packages/obt-checker/fixtures/key-vectors.json`, `spec/key-v0/cases-expected.json`, `real-call.json#/a/b`.\n')), [...KEY_SET.slice(0, 4), `fixture ${FIX}/real-call.json`, KEY_SET[4], 'fixture spec/key-v0/cases-expected.json', KEY_SET[5]]);
  // Part 6 names one set: no folder, no file that no vector file names, no other file of the specification.
  assert.deepEqual(pathsOf(treeOf('one-set', 'The set: `key-vectors.json`.\n')), KEY_SET);
  // A schema that Part 6 names is in the package once, as a schema.
  assert.deepEqual(pathsOf(treeOf('schema-named', 'The set: `key-vectors.json`, and its schema `key-v0.schema.json`.\n')), KEY_SET);
  // A name of NOT_A_SET is not looked for.
  assert.deepEqual(pathsOf(treeOf('site-file', `The set: \`key-vectors.json\`; with \`${[...NOT_A_SET][0]}\` every fact counts.\n`)), KEY_SET);
  // A folder of NOT_SPEC_DATA is never read: a file there of a name that Part 6 names stays out,
  // and so does a schema.
  assert.deepEqual([...NOT_SPEC_DATA], ['review']);
  const review = { 'docs/x/spec/review/cases-expected.json': '{}', 'docs/x/spec/review/old.schema.json': '{}' };
  assert.deepEqual(pathsOf(treeOf('review-folder', 'The sets: `key-vectors.json`, `cases-expected.json`.\n', review)), [...KEY_SET.slice(0, 5), 'fixture spec/key-v0/cases-expected.json', KEY_SET[5]]);
});

test('a small tree: a file that Part 6 names and the build does not find stops the build', () => {
  const gone = {
    'a-path-under-the-test-data': '`packages/obt-checker/fixtures/step-vectors.json`',
    'a-folder': '`fixtures/gobl/`',
    'a-pattern': '`fixtures/mandate-*.json`',
    'a-vector-file-by-its-name': '`deal-vectors.json`',
    'a-file-of-the-specification-by-its-path': '`receipt-v0/vectors.json`',
    'a-file-with-a-folder-that-is-not-its-path': '`other/cases-expected.json`',
    'a-file-by-its-name': '`other-expected.json`',
    'a-certificate': '`issuer-root.der`',
    'a-real-call': '`call-real-key.json`',
    'a-file-of-the-specification-by-its-path-in-the-repository': '`spec/key-v0/missing.json`',
    'a-file-with-a-pointer': '`gone-vectors.json#/vectors/3`',
    'a-path-from-the-root': '`/packages/obt-checker/fixtures/odrl/gone.ttl`',
  };
  for (const [name, written] of Object.entries(gone)) {
    assert.throws(() => pathsOf(treeOf(`gone-${name}`, `A set: ${written}.\n`)), (error) => error.message === `Part 6 names a file that this build does not find: ${written.slice(1, -1)}. A data file that is no file of this package is named in NOT_A_SET of build.mjs.`, name);
  }
  assert.throws(() => pathsOf(treeOf('gone-two', 'Sets: `a-vectors.json` and `b-vectors.json`.\n')), /^Error: Part 6 names files that this build does not find: a-vectors\.json, b-vectors\.json\. /);
  assert.throws(() => pathsOf(treeOf('no-schema', 'The set: `key-vectors.json`.\n', { 'docs/x/spec/key-v0/key-v0.schema.json': null })), /^Error: no JSON Schema/);
  assert.throws(() => pathsOf(treeOf('no-vectors', 'No set.\n', { [`${FIX}/key-vectors.json`]: null })), /^Error: no vector file/);
  assert.throws(() => sourcesOf(treeOf('no-part-6', null)), /^Error: obt-part6-checking-and-tests\.md is not in /);
});

test('the names that a text writes as code: the code spans of a line, with no space, outside a fenced block', () => {
  const text = 'Run `npm test`,`fixtures/odrl/` and `a.json`.\n```\n`in-a-fence.json`\n```\nThen ``double.json`` and `two words`, a backtick as code `` ` `` and `b.json`, `b.json`.\n  ~~~\n`in-another-fence.json`\n  ~~~\nLast: `c.json`\n';
  assert.deepEqual(namesOfPart6(text), ['fixtures/odrl/', 'a.json', 'double.json', '`', 'b.json', 'c.json']);
});

test('the specification is found below the root; never in a folder that is a tree of its own; never by a guess', () => {
  const root = treeOf('with-export', 'The set: `key-vectors.json`.\n', {
    // An export of the tree, in a folder that sorts before `docs`: it holds its own `spec` and its own checker.
    'a-export/spec/obt-part0-overview.md': '# Part 0 of the export\n',
    [`a-export/spec/${PART_6}`]: 'No set.\n',
    [`a-export/${FIX}/key-vectors.json`]: '{}',
    // A hidden folder and `node_modules`, each with a `spec` nearer to the root than the real one.
    '.cache/spec/obt-part0-overview.md': '# Part 0 of a cache\n',
    'node_modules/spec/obt-part0-overview.md': '# Part 0 of an installed package\n',
  });
  assert.equal(sourcesOf(root).spec, path.join(root, 'docs/x/spec'));
  assert.throws(() => sourcesOf(path.join(TMP, 'not-a-tree')), /ENOENT|no folder `spec`/);
  // At most 3 folders below the root.
  const deep = (name, at) => treeOf(name, null, { 'docs/x/spec/obt-part0-overview.md': null, 'docs/x/spec/key-v0/key-v0.schema.json': null, 'docs/x/spec/key-v0/vectors.json': null, 'docs/x/spec/key-v0/cases-expected.json': null, 'docs/x/spec/key-v0/example.json': null, [`${at}/spec/obt-part0-overview.md`]: '# Part 0\n', [`${at}/spec/${PART_6}`]: 'No set.\n' });
  assert.equal(sourcesOf(deep('three-below', 'a/b/c')).spec, path.join(TMP, 'three-below/a/b/c/spec'));
  assert.throws(() => sourcesOf(deep('four-below', 'a/b/c/d')), /^Error: no folder `spec` with the specification in /);
  // Two folders `spec` with the specification: the build takes none, nearer to the root or not.
  for (const [name, second] of [['two-near', 'backup/spec'], ['two-beside', 'docs/old/spec'], ['two-far', 'docs/x/y/spec']]) {
    const two = treeOf(name, 'The set: `key-vectors.json`.\n', { [`${second}/obt-part0-overview.md`]: '# Part 0, an old copy\n' });
    assert.throws(() => sourcesOf(two), (error) => error.message.startsWith('more than one folder `spec` with the specification under ') && error.message.includes(path.join(two, second)) && error.message.includes(path.join(two, 'docs/x/spec')), name);
  }
  // A tree with the specification and no reference checker.
  const alone = path.join(TMP, 'spec-alone');
  write(path.join(alone, 'spec/obt-part0-overview.md'), '# Part 0\n');
  write(path.join(alone, `spec/${PART_6}`), 'No set.\n');
  assert.throws(() => sourcesOf(alone), /^Error: no test vectors of the reference checker under /);
});

const ONE_SET = [`${FIX}/crl.der`, `${FIX}/key-a.sd-jwt`, `${FIX}/key-b.sd-jwt`, `${FIX}/key-vectors.json`, `${FIX}/root.der`, 'spec/key-v0/key-v0.schema.json'];
/** The files of a folder with their digests: to see that nothing changed. */
const stateOf = (dir) => walk(dir).sort().map((name) => { const stat = fs.lstatSync(path.join(dir, name)); return `${name} ${stat.isFile() ? sha(fs.readFileSync(path.join(dir, name))) : 'no plain file'}`; });

test('a new build takes away what the build before it wrote and writes no longer; a file that no build wrote stops it before any change', () => {
  const root = treeOf('rebuild', 'The sets: `key-vectors.json`, `fixtures/xml`.\n');
  const out = path.join(TMP, 'rebuild-out');
  write(path.join(out, 'notes/mine.txt'), 'a file of the user, outside the folders of the build');
  const first = build(out, root).files.map((file) => file.path);
  assert.deepEqual(first, [...ONE_SET.slice(0, 5), `${FIX}/xml/a.xml`, `${FIX}/xml/expected.json`, ONE_SET[5]]);
  // The tree changes: Part 6 names the folder no longer, and the vector file names two files less.
  write(path.join(root, `docs/x/spec/${PART_6}`), 'The set: `key-vectors.json`.\n');
  write(path.join(root, FIX, 'key-vectors.json'), '{"vectors":[{"key":"key-b.sd-jwt"}]}');
  const less = [`${FIX}/key-b.sd-jwt`, `${FIX}/key-vectors.json`, 'spec/key-v0/key-v0.schema.json'];
  assert.deepEqual(build(out, root).files.map((file) => file.path), less);
  assert.deepEqual(walk(out).sort(), [...less, 'index.json', 'notes/mine.txt'].sort());
  // A file in the folders of the build that no build wrote: the build stops, and nothing changed.
  write(path.join(root, FIX, 'key-vectors.json'), '{"vectors":[{"key":"key-a.sd-jwt"}]}');
  write(path.join(out, FIX, 'mine.txt'), 'x');
  const was = stateOf(out);
  assert.throws(() => build(out, root), (error) => error.message === `${fs.realpathSync(out)} holds, in the build's own folders (spec, packages), a link or a file that no build wrote: ${FIX}/mine.txt. Take it away, or give another folder.`);
  assert.deepEqual(stateOf(out), was);
  write(path.join(out, 'spec/a.md'), 'x');
  assert.throws(() => build(out, root), /holds, in the build's own folders \(spec, packages\), 2 links or files that no build wrote: spec\/a\.md, packages\/obt-checker\/fixtures\/mine\.txt\. Take them away, or give another folder\.$/);
  fs.rmSync(path.join(out, FIX, 'mine.txt'));
  fs.rmSync(path.join(out, 'spec/a.md'));
  // With no index that lists it, a file of the build before is such a file too.
  fs.rmSync(path.join(out, 'index.json'));
  assert.throws(() => build(out, root), /a link or a file that no build wrote: packages\/obt-checker\/fixtures\/key-b\.sd-jwt\. /);
  fs.rmSync(path.join(out, FIX, 'key-b.sd-jwt'));
  const now = [`${FIX}/key-a.sd-jwt`, `${FIX}/key-vectors.json`, 'spec/key-v0/key-v0.schema.json'];
  assert.deepEqual(build(out, root).files.map((file) => file.path), now);
  // An index that names a path outside the build's two places, or with a step back, takes nothing away.
  write(path.join(out, 'keep.txt'), 'x');
  write(path.join(TMP, 'outside.txt'), 'x');
  const hostile = ['keep.txt', 'notes/mine.txt', 'spec/../keep.txt', `${FIX}/../../../keep.txt`, '../outside.txt', path.join(TMP, 'outside.txt'), 'spec//keep.txt', 'spec/./../keep.txt', 'spec', 'packages/obt-spec-data/keep.txt', 'spec\\..\\keep.txt', 7, null];
  write(path.join(out, 'index.json'), JSON.stringify({ files: [...hostile.map((p) => ({ path: p })), null, 'spec/x'] }));
  build(out, root);
  assert.deepEqual(walk(out).sort(), [...now, 'index.json', 'keep.txt', 'notes/mine.txt'].sort());
  assert.ok(fs.existsSync(path.join(TMP, 'outside.txt')) && fs.existsSync(path.join(root, 'docs/x/spec/obt-part0-overview.md')));
  // An index that is no JSON, or no object with a list, takes nothing away, and the build goes on.
  for (const text of ['{ not JSON', '7', 'null', '{"files":{}}', '{"files":"spec/key-v0/key-v0.schema.json"}']) {
    write(path.join(out, 'index.json'), text);
    assert.deepEqual(build(out, root).files.map((file) => file.path), now, text);
  }
  assert.deepEqual(walk(out).sort(), [...now, 'index.json', 'keep.txt', 'notes/mine.txt'].sort());
});

test('the build follows no link in its out folder, and it does not build over its sources', () => {
  const root = treeOf('links', 'The set: `key-vectors.json`.\n');
  const far = path.join(TMP, 'far');
  write(path.join(far, 'precious.txt'), 'keep me');
  write(path.join(far, 'target.json'), 'mine');
  const untouched = () => assert.deepEqual(stateOf(far), [`precious.txt ${sha('keep me')}`, `target.json ${sha('mine')}`]);
  const out = path.join(TMP, 'links-out');
  assert.deepEqual(build(out, root).files.map((file) => file.path), ONE_SET);
  // A link to a folder, in the folders of the build; the index lists a file behind it.
  fs.symlinkSync(far, path.join(out, FIX, 'link'), 'dir');
  write(path.join(out, 'index.json'), JSON.stringify({ files: [...ONE_SET, `${FIX}/link/precious.txt`].map((p) => ({ path: p })) }));
  assert.throws(() => build(out, root), /a link or a file that no build wrote: packages\/obt-checker\/fixtures\/link\. /);
  untouched();
  fs.unlinkSync(path.join(out, FIX, 'link'));
  // A file that the build writes is a link there.
  fs.rmSync(path.join(out, FIX, 'key-vectors.json'));
  fs.symlinkSync(path.join(far, 'target.json'), path.join(out, FIX, 'key-vectors.json'));
  assert.throws(() => build(out, root), /a link or a file that no build wrote: packages\/obt-checker\/fixtures\/key-vectors\.json\. /);
  untouched();
  fs.unlinkSync(path.join(out, FIX, 'key-vectors.json'));
  assert.deepEqual(build(out, root).files.map((file) => file.path), ONE_SET);
  // One of the build's two folders is a link; the index is a link.
  for (const [name, link, words] of [['spec-is-a-link', 'spec', /a link or a file that no build wrote: spec\. /], ['packages-is-a-link', 'packages', /a link or a file that no build wrote: packages\. /], ['index-is-a-link', 'index.json', /index\.json is no plain file: take it away, or give another folder$/]]) {
    const linked = path.join(TMP, name);
    fs.mkdirSync(linked);
    fs.symlinkSync(link === 'index.json' ? path.join(far, 'target.json') : far, path.join(linked, link));
    assert.throws(() => build(linked, root), words, name);
    assert.deepEqual(walk(linked), [link], name);
    untouched();
  }
  // A link in the sources is no file: the build copies none, also when a vector file names it.
  const linkedSource = treeOf('link-in-sources', 'The set: `key-vectors.json`.\n', { [`${FIX}/key-vectors.json`]: '{"vectors":[{"key":"key-a.sd-jwt","more":"linked.json","list":["root.der","crl.der","key-b.sd-jwt"]}]}' });
  fs.symlinkSync(path.join(far, 'target.json'), path.join(linkedSource, FIX, 'linked.json'));
  assert.deepEqual(filesOf(sourcesOf(linkedSource)).map((file) => file.path), ONE_SET);
  // The out folder itself may be reached through a link: the build writes in the folder that the link names.
  fs.mkdirSync(path.join(TMP, 'real-out'));
  fs.symlinkSync(path.join(TMP, 'real-out'), path.join(TMP, 'through'), 'dir');
  build(path.join(TMP, 'through'), root);
  assert.deepEqual(walk(path.join(TMP, 'real-out')).sort(), [...ONE_SET, 'index.json'].sort());
  // The out folder holds the sources, or is in them: the build stops, and makes no folder.
  const sources = stateOf(root);
  for (const at of ['', 'docs', 'docs/x/spec', 'docs/x/spec/out', FIX, `${FIX}/made/here`, 'packages']) {
    assert.throws(() => build(path.join(root, at), root), /^Error: the out folder .* holds the sources of the build, or is in them \(.*\): give another folder$/, at);
  }
  assert.deepEqual(stateOf(root), sources);
  assert.equal(fs.existsSync(path.join(root, 'docs/x/spec/out')), false);
  assert.equal(fs.existsSync(path.join(root, FIX, 'made')), false);
  // A folder beside the sources is fine, also one that is not there yet.
  assert.deepEqual(build(path.join(root, 'packages/obt-spec-data/made/here'), root).files.map((file) => file.path), ONE_SET);
});

test('a tree with the specification in `spec` (the public repository) gives the same data; npm packs only the data; each file is reached by the package\'s entries', () => {
  // The same sources, in the other layout: <root>/spec and <root>/packages.
  const root = path.join(TMP, 'tree');
  const own = path.join(root, 'packages/obt-spec-data');
  fs.mkdirSync(path.join(root, 'packages/obt-checker'), { recursive: true });
  fs.symlinkSync(SOURCES.spec, path.join(root, 'spec'), 'dir');
  fs.symlinkSync(SOURCES.fixtures, path.join(root, FIX), 'dir');
  fs.mkdirSync(own);
  copy(PACKAGE, own, ['package.json', 'build.mjs', 'README.md', 'THIRD_PARTY_NOTICES.md', 'LICENSE', '.gitignore']);
  // `npm pack` runs the build of that folder first (prepack). The folder has the package's `.gitignore`, which names
  // the made files: npm packs them all the same, by the `files` of package.json.
  const files = packed(own);
  assert.deepEqual(json(path.join(own, 'index.json')), index);
  const licence = fs.existsSync(path.join(own, 'LICENSE')) ? ['LICENSE'] : [];
  // The notices of the third-party files it carries (the ODRL fixtures) go with the data.
  assert.deepEqual(files, [...paths, 'index.json', 'README.md', 'THIRD_PARTY_NOTICES.md', 'package.json', ...licence].sort());
  assert.deepEqual(fs.readFileSync(path.join(PACKAGE, '.gitignore'), 'utf8').split('\n').filter(Boolean).sort(), ['index.json', 'packages/', 'spec/']);
  // The entries of package.json: `./index.json`, and a pattern for each of the two places.
  const entries = json(path.join(PACKAGE, 'package.json')).exports;
  assert.deepEqual(entries, { './index.json': './index.json', './spec/*': './spec/*', [`./${FIX}/*`]: `./${FIX}/*`, './package.json': './package.json' });
  for (const p of paths) assert.ok(p.startsWith('spec/') || p.startsWith(`${FIX}/`), p);
  assert.deepEqual(json(path.join(PACKAGE, 'package.json')).files.sort(), ['README.md', 'THIRD_PARTY_NOTICES.md', 'index.json', 'packages', 'spec']);
});

test('started as a program: it builds, also through a linked folder; it says why it stopped; a word that is no word of it is refused', () => {
  const made = () => walk(PACKAGE).filter((name) => !name.startsWith('node_modules/')).sort();
  const before = made();
  const link = path.join(TMP, 'linked-package');
  fs.symlinkSync(PACKAGE, link, 'dir');
  for (const [name, file] of [['plain', path.join(PACKAGE, 'build.mjs')], ['linked', path.join(link, 'build.mjs')]]) {
    const out = path.join(TMP, `program-${name}`);
    const run = spawnSync(process.execPath, [file, '--out', out], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.match(run.stdout, /^\d+ schemas, \d+ vector files, \d+ other files that they or Part 6 name -> /);
    assert.deepEqual(json(path.join(out, 'index.json')), index);
  }
  const strange = path.join(TMP, 'program-strange');
  write(path.join(strange, 'spec/mine.txt'), 'x');
  const stopped = spawnSync(process.execPath, [path.join(PACKAGE, 'build.mjs'), '--out', strange], { encoding: 'utf8' });
  assert.deepEqual([stopped.status, stopped.stdout], [1, '']);
  assert.match(stopped.stderr, /^the build stopped: .* a link or a file that no build wrote: spec\/mine\.txt\. Take it away, or give another folder\.\n$/);
  assert.deepEqual(walk(strange), ['spec/mine.txt']);
  for (const args of [['--ou', TMP], ['--out'], ['--out', ''], ['more']]) {
    const run = spawnSync(process.execPath, [path.join(PACKAGE, 'build.mjs'), ...args], { encoding: 'utf8' });
    assert.deepEqual([run.status, run.stderr.trim()], [1, 'this command takes --out <folder>, and no other word'], args.join(' '));
  }
  // None of these runs wrote in the package's own folder.
  assert.deepEqual(made(), before);
});

/** The six packages of a version: each folder with its package's name, in the order that they are published in. */
const SIX = { 'obt-checker': 'checker', 'obt-spec-data': 'spec-data', 'receipt-rules': 'receipt-rules', 'obt-vat-conformance': 'vat-conformance', 'obt-test-kit': 'test-kit', 'obt-issuer-test': 'issuer-test' };

test('one version and one oldest Node for the six packages; none is private; each names the public repository; none runs a script of its own at a publish', () => {
  const six = Object.keys(SIX).map((folder) => [folder, json(path.join(PACKAGES, folder, 'package.json'))]);
  assert.deepEqual(six.map(([, pkg]) => pkg.name), Object.values(SIX).map((name) => `@openbusinesstrust/${name}`));
  assert.equal(new Set(six.map(([, pkg]) => pkg.version)).size, 1, six.map(([folder, pkg]) => `${folder} ${pkg.version}`).join(', '));
  // The scripts that npm runs by itself at an install, a pack or a publish.
  const BY_ITSELF = ['preinstall', 'install', 'postinstall', 'prepublish', 'preprepare', 'prepare', 'postprepare', 'prepublishOnly', 'prepack', 'postpack', 'publish', 'postpublish'];
  // The two packages whose files a build makes: the data, and the receipt rules (TypeScript).
  const BUILD = { 'obt-spec-data': [['prepack', 'node build.mjs']], 'receipt-rules': [['prepack', 'npm run build']] };
  for (const [folder, pkg] of six) {
    assert.notEqual(pkg.private, true, `${folder} is private: npm refuses it`);
    assert.equal(pkg.license, 'Apache-2.0', folder);
    // The oldest Node that LexPin takes (the receipt rules use it). The test workflow tries the packages on it.
    assert.equal(pkg.engines?.node, '>=20.19.0', folder);
    assert.deepEqual([pkg.repository?.url, pkg.repository?.directory, pkg.publishConfig?.access], ['git+https://github.com/openbusinesstrust/obt.git', `packages/${folder}`, 'public'], folder);
    assert.ok(fs.existsSync(path.join(PACKAGES, folder, 'LICENSE')), `${folder} has no LICENSE file`);
    // Only those two run one: the build, before the pack (the publish step runs no script: it builds first). npm writes
    // the commit of a publish itself: no package states one.
    assert.deepEqual(Object.entries(pkg.scripts ?? {}).filter(([name]) => BY_ITSELF.includes(name)), BUILD[folder] ?? [], folder);
    // A package that uses another one of the six names its folder here, and the publish step writes the version in its place.
    for (const [dep, range] of Object.entries(pkg.dependencies ?? {})) {
      const of = Object.keys(SIX).find((other) => dep === `@openbusinesstrust/${SIX[other]}`);
      if (of !== undefined) assert.deepEqual([range, Object.keys(SIX).indexOf(of) < Object.keys(SIX).indexOf(folder)], [`file:../${of}`, true], `${folder} uses ${dep}: published before it`);
    }
    assert.equal('gitHead' in pkg, false, folder);
  }
});

test('the packed kit names the version of the checker, never a folder; the kit and the checker pack their listed files only', () => {
  const version = json(path.join(PACKAGE, 'package.json')).version;
  const kit = path.join(TMP, 'kit');
  fs.mkdirSync(kit);
  copy(path.join(PACKAGES, 'obt-test-kit'), kit, ['package.json', 'src', 'make.mjs', 'check.mjs', 'README.md', 'LICENSE', 'test']);
  // What the publish step does before it packs the kit.
  const set = spawnSync('npm', ['pkg', 'set', `dependencies.@openbusinesstrust/checker=${version}`], { cwd: kit, encoding: 'utf8' });
  assert.equal(set.status, 0, set.stderr);
  const pkg = json(path.join(kit, 'package.json'));
  assert.equal(pkg.dependencies['@openbusinesstrust/checker'], version);
  assert.deepEqual(Object.entries({ ...pkg.dependencies, ...pkg.peerDependencies, ...pkg.optionalDependencies }).filter(([, range]) => /^(file|link):|^\.|^\//.test(range)), []);
  const kitFiles = packed(kit, '--ignore-scripts');
  assert.deepEqual(kitFiles.filter((p) => !/^(src\/|make\.mjs$|check\.mjs$|README\.md$|package\.json$|LICENSE$)/.test(p)), []);
  assert.ok(kitFiles.includes('LICENSE') && kitFiles.includes('src/index.mjs'));
  const checker = path.join(TMP, 'checker');
  fs.mkdirSync(checker);
  copy(path.join(PACKAGES, 'obt-checker'), checker, ['package.json', 'src', 'rules', 'README.md', 'REFERENCE.md', 'LICENSE', 'test']);
  const files = packed(checker, '--ignore-scripts');
  assert.deepEqual(files.filter((p) => !/^(src\/|rules\/|README\.md$|REFERENCE\.md$|package\.json$|LICENSE$)/.test(p)), []);
  assert.ok(files.includes('src/index.mjs') && files.includes('rules/receipt-rules.mjs') && files.includes('LICENSE'));
  // The checker's package has no dependency: nothing to install with it.
  assert.deepEqual(Object.keys(json(path.join(checker, 'package.json')).dependencies ?? {}), []);
});
