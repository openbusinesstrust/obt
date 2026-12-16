// The kit's commands: the package's one command (cli.mjs), the "Next:" line that `make` prints, and how the kit finds
// the reference checker. Each world and each made-up folder of packages is in a folder of this file's own under the
// temp folder, and the folder is removed at the end. Nothing is mocked: each command is run as a program, and a
// printed command is read by a real shell (each of sh, bash and zsh that this machine has).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { run, kitCommand } from '../cli.mjs';
import { shown, nodeCommand } from '../src/started.mjs';
import { installedCheckerFolder } from '../src/checker.mjs';

const KIT = fs.realpathSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const ROOT = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'obt-test-kit-cli-')));
after(() => fs.rmSync(ROOT, { recursive: true, force: true }));
// A started program gets this machine's environment without what npm or a user's own settings add: the tests say
// themselves when npm's `npx` is the one that starts the kit.
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_PATH' && !k.toLowerCase().startsWith('npm_')));
const node = (cwd, ...args) => spawnSync(process.execPath, args, { encoding: 'utf8', cwd, env: ENV });
const nodeWith = (env, cwd, ...args) => spawnSync(process.execPath, args, { encoding: 'utf8', cwd, env: { ...ENV, ...env } });
const lastLine = (text) => text.trimEnd().split('\n').at(-1);
const MANIFEST = JSON.parse(fs.readFileSync(path.join(KIT, 'package.json'), 'utf8'));
const PACKAGE = '@openbusinesstrust/test-kit';
const CLI = path.join(KIT, 'cli.mjs');
const USAGE_WORDS = 'usage: make <a folder that is not there yet, or is empty>\n       check <the folder of a test world> [--hide name,tax_id,vat_id]';

const POSIX = path.sep === '/';
const SHELLS = POSIX ? ['/bin/sh', '/bin/bash', '/bin/zsh'].filter((s) => fs.existsSync(s)) : [];
/** The words of a command line, as each shell of this machine reads them: one list for each shell. */
const wordsBy = (line) => SHELLS.map((shell) => {
  const r = spawnSync(shell, ['-c', `for w in ${line}; do printf '%s\\0' "$w"; done`], { encoding: 'utf8', cwd: ROOT, env: ENV });
  return r.status === 0 && r.stderr === '' ? r.stdout.split('\0').slice(0, -1) : [`${shell} did not read it`, r.stderr];
});
/** The command of a "Next:" line is these words, for each shell. With no shell here: the line as text, when it needs no quotes. */
const assertNext = (line, words, about) => {
  assert.ok(line.startsWith('Next:  '), about);
  const command = line.slice('Next:  '.length);
  for (const read of wordsBy(command)) assert.deepEqual(read, words, about);
  if (SHELLS.length === 0 && words.every((w) => /^[A-Za-z0-9_@+=:,./\\-]+$/.test(w))) assert.equal(command, words.join(' '), about);
};

test('the package has one command, and each file of a command is in the package', () => {
  assert.equal(MANIFEST.name, PACKAGE);
  // One command: then `npx <the package's whole name>` runs it. The file is named as npm itself writes it.
  assert.deepEqual(MANIFEST.bin, { 'obt-test-kit': 'cli.mjs' });
  for (const file of ['cli.mjs', 'make.mjs', 'check.mjs']) {
    assert.ok(MANIFEST.files.includes(file), file);
    assert.ok(fs.readFileSync(path.join(KIT, file), 'utf8').startsWith('#!/usr/bin/env node\n'), file);
  }
  assert.ok(MANIFEST.files.includes('src'));
  // The lock file says the same of the package itself.
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(KIT, 'package-lock.json'), 'utf8')).packages[''].bin, MANIFEST.bin);
  // The package's test runs this file too.
  assert.ok(MANIFEST.scripts.test.includes('test/cli.test.mjs'));
  // No text of the package names the command, or the package without its scope, after npx: for a name that is not
  // installed, npx takes a package of that name from the registry, and that is another package.
  const texts = ['README.md', 'cli.mjs', 'make.mjs', 'check.mjs', ...fs.readdirSync(path.join(KIT, 'src')).map((f) => path.join('src', f))];
  for (const name of texts) assert.doesNotMatch(fs.readFileSync(path.join(KIT, name), 'utf8'), /npx\s+(?:-\S+\s+)*(?:obt-test-kit|test-kit)\b/, name);
  assert.ok(fs.readFileSync(path.join(KIT, 'README.md'), 'utf8').includes(`\nnpx ${PACKAGE} make ./my-test-world\nnpx ${PACKAGE} check ./my-test-world\n`));
});

test('started as a file: make names the command that checks the world, and that command runs', () => {
  const folder = path.join(ROOT, 'world-1');
  const made = node(ROOT, CLI, 'make', folder);
  assert.deepEqual([made.status, made.stderr], [0, '']);
  assert.match(made.stdout, /^A TEST world is in .*\. Nothing in it is real\./);
  const words = ['node', path.relative(ROOT, CLI), 'check', folder];
  assertNext(lastLine(made.stdout), words, 'cli.mjs as a file');
  // The printed command, from the same working folder.
  const checked = node(ROOT, ...words.slice(1));
  assert.deepEqual([checked.status, checked.stderr], [0, '']);
  assert.match(checked.stdout, /^verdict: valid \(every step ran\)\n/);
  // make.mjs as a file names check.mjs, by its path from the working folder.
  const second = node(KIT, path.join(KIT, 'make.mjs'), path.join(ROOT, 'world-1b'));
  assertNext(lastLine(second.stdout), ['node', 'check.mjs', path.join(ROOT, 'world-1b')], 'make.mjs from the kit\'s folder');
  const third = node(path.join(KIT, '..', '..'), path.join(KIT, 'make.mjs'), path.join(ROOT, 'world-1c'));
  assertNext(lastLine(third.stdout), ['node', path.join(path.basename(path.dirname(KIT)), path.basename(KIT), 'check.mjs'), path.join(ROOT, 'world-1c')], 'make.mjs from two folders up');
  // A folder that was given by its path from the working folder is printed so: the command is for that same folder.
  const fourth = node(ROOT, CLI, 'make', path.join('rel', 'world-1d'));
  assert.deepEqual([fourth.status, fourth.stderr], [0, '']);
  assertNext(lastLine(fourth.stdout), ['node', path.relative(ROOT, CLI), 'check', path.join('rel', 'world-1d')], 'a folder by its path from the working folder');
  assert.ok(fs.existsSync(path.join(ROOT, 'rel', 'world-1d', 'TEST-world.json')));
});

test('started by npx (the package\'s command in node_modules/.bin, and npm says exec): make names the package and this version', () => {
  const bin = path.join(ROOT, 'node_modules', '.bin');
  fs.mkdirSync(bin, { recursive: true });
  const command = path.join(bin, 'obt-test-kit');
  fs.symlinkSync(CLI, command);
  const byNpx = { npm_command: 'exec' };
  const folder = path.join(ROOT, 'world-2');
  const made = nodeWith(byNpx, ROOT, command, 'make', folder);
  assert.deepEqual([made.status, made.stderr], [0, '']);
  assertNext(lastLine(made.stdout), ['npx', `${PACKAGE}@${MANIFEST.version}`, 'check', folder], 'by npx');
  const checked = nodeWith(byNpx, ROOT, command, 'check', folder, '--hide', 'name,vat_id');
  assert.deepEqual([checked.status, checked.stderr], [0, '']);
  assert.match(checked.stdout, /^the key shows: country = PT; legal_form = sole_trader; tax_id = PT000000000$/m);

  // Every other start names `node` and this kit's own file, which is right wherever the kit is:
  const byFile = ['node', path.relative(ROOT, CLI), 'check'];
  // the same link, and npm did not say exec (the link by its path, or a script of a package.json);
  for (const env of [{}, { npm_command: 'run-script' }, { npm_command: 'EXEC' }]) {
    const r = nodeWith(env, ROOT, command, 'make', path.join(ROOT, `world-2-${Object.values(env).join('') || 'none'}`));
    assertNext(lastLine(r.stdout), [...byFile, path.join(ROOT, `world-2-${Object.values(env).join('') || 'none'}`)], JSON.stringify(env));
  }
  // a link of another name, and a link of the command's name in another folder, also when npm said exec.
  const own = path.join(ROOT, 'my-kit');
  fs.symlinkSync(CLI, own);
  fs.mkdirSync(path.join(ROOT, 'bin'));
  const elsewhere = path.join(ROOT, 'bin', 'obt-test-kit');
  fs.symlinkSync(CLI, elsewhere);
  for (const [link, name] of [[own, 'world-2-own'], [elsewhere, 'world-2-elsewhere']]) {
    const r = nodeWith(byNpx, ROOT, link, 'make', path.join(ROOT, name));
    assert.deepEqual([r.status, r.stderr], [0, ''], name);
    assertNext(lastLine(r.stdout), [...byFile, path.join(ROOT, name)], name);
  }
  // The printed command of such a start runs.
  const again = node(ROOT, CLI, 'check', path.join(ROOT, 'world-2-own'));
  assert.deepEqual([again.status, again.stderr], [0, '']);

  // The rule by itself: the name that started the program, and what npm says.
  const npx = `npx ${PACKAGE}@${MANIFEST.version}`;
  const file = nodeCommand(pathToFileURL(CLI));
  assert.equal(kitCommand('/somewhere/node_modules/.bin/obt-test-kit', byNpx), npx);
  assert.equal(kitCommand('/somewhere/node_modules/.bin/obt-test-kit', {}), file);
  assert.equal(kitCommand('/somewhere/node_modules/.bin/other-name', byNpx), file);
  assert.equal(kitCommand('/somewhere/node_modules/bin/obt-test-kit', byNpx), file);
  assert.equal(kitCommand('/somewhere/modules/.bin/obt-test-kit', byNpx), file);
  assert.equal(kitCommand('/somewhere/node_modules/.bin/toString', byNpx), file);
  assert.equal(kitCommand(CLI, byNpx), file);
});

test('a path is printed as a shell reads it: plain as it is, any other in quotes', { skip: !POSIX }, async () => {
  assert.deepEqual(['./w-1_2/x.y', 'a=b', '-x', 'a b', 'it\'s', 'a"b', '', '=x', '~x', 'w\\1', '$HOME', 'a;b'].map(shown),
    ['./w-1_2/x.y', 'a=b', '-x', '\'a b\'', '\'it\'\\\'\'s\'', '\'a"b\'', '\'\'', '\'=x\'', '\'~x\'', '\'w\\1\'', '\'$HOME\'', '\'a;b\'']);
  // Each shell reads the printed text as the text itself: every character that a shell may read another way.
  const texts = ['plain', 'a b', ' a', 'a ', 'it\'s', '\'', '\'\'', 'a"b', 'w\\1', 'a\\', '$HOME', '${x}', '$(id)', '`id`', 'a;b', 'a&b', 'a|b', 'a<b', 'a>b', '(a)', '{a,b}', '[ab]', 'a*', 'a?', '~', '~x', '=x', '=', 'a=b',
    '#a', 'a#b', '!x', 'a!b', '%1', '-x', '--', 'a\tb', 'a\nb', 'a\rb', 'a\x1bb', 'é', '世界', 'a\\\'b', '\\$x', ''];
  for (const text of texts) for (const read of wordsBy(`x ${shown(text)}`)) assert.deepEqual(read, ['x', text], JSON.stringify(text));
  assert.ok(SHELLS.length > 0);
  // The kit's own file, by its path from a folder: in quotes when it needs them, and never read as an option of Node.
  assert.equal(nodeCommand(pathToFileURL('/a/kit/cli.mjs'), '/a'), 'node kit/cli.mjs');
  assert.equal(nodeCommand(pathToFileURL('/a/my kit/cli.mjs'), '/a'), 'node \'my kit/cli.mjs\'');
  assert.equal(nodeCommand(pathToFileURL('/a/-tools/cli.mjs'), '/a'), 'node ./-tools/cli.mjs');
  assert.equal(nodeCommand(pathToFileURL('/a/-my tools/cli.mjs'), '/a'), 'node \'./-my tools/cli.mjs\'');
  assert.equal(nodeCommand(pathToFileURL('/a/cli.mjs'), '/a/b/c'), 'node ../../cli.mjs');
  // The whole line of make, for a folder that a shell would read another way.
  for (const name of ['my world', 'w\\1', '$w', 'it\'s', '=w']) {
    const folder = path.join(ROOT, 'quoted', name);
    const { lines, code } = await run(['make', folder], '/somewhere/node_modules/.bin/obt-test-kit', { npm_command: 'exec' });
    assert.equal(code, 0);
    assertNext(lines.at(-1), ['npx', `${PACKAGE}@${MANIFEST.version}`, 'check', folder], name);
  }
});

test('with \\ as the separator a path is printed in double quotes when it needs them', { skip: POSIX }, () => {
  assert.deepEqual(['.\\w-1_2\\x.y', 'C:\\w\\x', 'a b', ''].map(shown), ['.\\w-1_2\\x.y', 'C:\\w\\x', '"a b"', '""']);
});

test('no command, another command, a command with no folder: the usage on stderr, nothing on stdout, exit 1', async () => {
  for (const args of [[], ['world'], ['--help'], ['makes', 'x']]) {
    const r = node(ROOT, CLI, ...args);
    assert.deepEqual([r.status, r.stdout, r.stderr], [1, '', `${USAGE_WORDS}\n`], args.join(' '));
  }
  await assert.rejects(run([], CLI), new RangeError(USAGE_WORDS));
  // The usage of one command names the command as it was started: by the package's command, or as a file.
  for (const [args, words] of [
    [[CLI, 'make'], 'usage: make <a folder that is not there yet, or is empty>'],
    [[CLI, 'make', '-x'], 'usage: make <a folder that is not there yet, or is empty>'],
    [[CLI, 'check'], 'usage: check <the folder of a test world> [--hide name,tax_id,vat_id]'],
    [[CLI, 'check', 'a', 'b'], 'usage: check <the folder of a test world> [--hide name,tax_id,vat_id]'],
    [[path.join(KIT, 'make.mjs')], 'usage: make.mjs <a folder that is not there yet, or is empty>'],
    [[path.join(KIT, 'check.mjs')], 'usage: check.mjs <the folder of a test world> [--hide name,tax_id,vat_id]'],
  ]) {
    const r = node(ROOT, ...args);
    assert.deepEqual([r.status, r.stdout, r.stderr], [1, '', `${words}\n`], args.slice(1).join(' '));
  }
  // A fault of any kind: its words on stderr, nothing on stdout, exit 1.
  const none = path.join(ROOT, 'no-such-world');
  const missing = node(ROOT, CLI, 'check', none);
  assert.deepEqual([missing.status, missing.stdout, missing.stderr], [1, '', `${none} holds no test world (TEST-world.json)\n`]);
  const folder = path.join(ROOT, 'world-5');
  assert.equal(node(ROOT, CLI, 'make', folder).status, 0);
  for (const start of [[CLI, 'check'], [path.join(KIT, 'check.mjs')]]) {
    const other = node(ROOT, ...start, folder, '--hide', 'other');
    assert.deepEqual([other.status, other.stdout, other.stderr], [1, '', 'hide names members of name, tax_id, vat_id, each once\n'], start.at(-1));
  }
  const twice = node(ROOT, CLI, 'make', folder);
  assert.deepEqual([twice.status, twice.stdout, twice.stderr], [1, '', `${folder} holds files already: a world is made in a folder of its own\n`]);
  // A check whose answer is not "valid" is exit 2, with its lines on stdout: a world that this machine's clock is
  // past (its end is in TEST-world.json). With members kept back too.
  const about = path.join(folder, 'TEST-world.json');
  const world = JSON.parse(fs.readFileSync(about, 'utf8'));
  const ended = Object.fromEntries(Object.entries(world).map(([k, v]) => [k, k === 'ends' ? '2020-01-01T00:00:00.000Z' : v]));
  assert.notDeepEqual(ended, world);
  fs.writeFileSync(about, JSON.stringify(ended));
  for (const more of [[], ['--hide', 'name']]) {
    for (const start of [[CLI, 'check'], [path.join(KIT, 'check.mjs')]]) {
      const r = node(ROOT, ...start, folder, ...more);
      assert.deepEqual([r.status, r.stderr], [2, ''], `${start.at(-1)} ${more.join(' ')}`);
      assert.match(r.stdout, /^this world ended on 2020-01-01: make a new one$/m);
    }
  }
});

test('a file of the kit runs its command only when Node started that file', () => {
  const url = (file) => pathToFileURL(path.join(KIT, file)).href;
  // A program that is given as text: its first argument is where a started file's path is. It names no file here, and
  // each file of the kit is imported, runs nothing, and prints nothing.
  for (const file of ['cli.mjs', 'make.mjs', 'check.mjs']) {
    const r = node(ROOT, '--input-type=module', '-e', `await import(${JSON.stringify(url(file))}); console.log('imported');`, 'no-such-file', 'make', path.join(ROOT, 'never'));
    assert.deepEqual([r.status, r.stdout, r.stderr], [0, 'imported\n', ''], file);
  }
  assert.equal(fs.existsSync(path.join(ROOT, 'never')), false);
  // One file is started and another is loaded before it: the started one runs, once.
  const both = node(ROOT, '--import', url('cli.mjs'), path.join(KIT, 'make.mjs'), path.join(ROOT, 'world-7'));
  assert.deepEqual([both.status, both.stderr], [0, '']);
  assert.equal(both.stdout.split('\n').filter((l) => l.startsWith('Next:  ')).length, 1);
  assertNext(lastLine(both.stdout), ['node', path.relative(ROOT, path.join(KIT, 'check.mjs')), path.join(ROOT, 'world-7')], 'make.mjs was the started file');
});

test('the installed checker is the first folder of its name in a node_modules folder, from the kit\'s file upwards', () => {
  const at = (dir) => path.join(dir, 'node_modules', '@openbusinesstrust', 'checker');
  const from = path.join(path.parse(ROOT).root, 'a', 'b', 'kit', 'src');
  const asked = [];
  assert.equal(installedCheckerFolder(from, (p) => { asked.push(p); return false; }), null);
  // Each folder from the file's own up to the root, in that order, and no other place.
  const up = [from, path.dirname(from), path.dirname(path.dirname(from)), path.dirname(path.dirname(path.dirname(from))), path.parse(ROOT).root];
  assert.deepEqual(asked, up.map(at));
  assert.equal(installedCheckerFolder(from, (p) => p === at(up[2])), at(up[2]));
  // The nearest one counts.
  assert.equal(installedCheckerFolder(from, (p) => p === at(up[1]) || p === at(up[3])), at(up[1]));
  // By itself it asks the file system: a folder counts, also through a link; a file and a link to nothing do not.
  const base = path.join(ROOT, 'asks');
  for (const name of ['folder', 'link', 'file', 'dangling', 'none']) fs.mkdirSync(path.join(base, name, 'node_modules', '@openbusinesstrust'), { recursive: true });
  fs.mkdirSync(at(path.join(base, 'folder')));
  fs.symlinkSync(at(path.join(base, 'folder')), at(path.join(base, 'link')));
  fs.writeFileSync(at(path.join(base, 'file')), '');
  fs.symlinkSync(path.join(base, 'nothing-here'), at(path.join(base, 'dangling')));
  const above = installedCheckerFolder(ROOT);
  assert.deepEqual(['folder', 'link', 'file', 'dangling', 'none'].map((name) => installedCheckerFolder(path.join(base, name, 'x', 'y'))),
    [at(path.join(base, 'folder')), at(path.join(base, 'link')), above, above, above]);
});

test('the reference checker: an installed one is read and each fault of it is told; with none, the folder beside is read', async (t) => {
  // A made-up folder of packages. In it: this kit's own src/checker.mjs (a copy), a made-up folder beside it, and for
  // each case but the first a made-up installed checker. A module of the folder beside counts when it is read.
  const kitFile = fs.readFileSync(path.join(KIT, 'src/checker.mjs'), 'utf8');
  globalThis.obtKitTestBesideRead = 0;
  const beside = (which) => `globalThis.obtKitTestBesideRead = (globalThis.obtKitTestBesideRead ?? 0) + 1;\nexport const which = 'the folder beside: ${which}';\n`;
  const kitOf = (name) => path.join(ROOT, name, 'packages', 'obt-test-kit', 'src', 'checker.mjs');
  const layout = async (name, checker) => {
    const packages = path.join(ROOT, name, 'packages');
    const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(packages, file)), { recursive: true }); fs.writeFileSync(path.join(packages, file), text); };
    write('obt-test-kit/package.json', JSON.stringify({ name: PACKAGE, type: 'module' }));
    write('obt-test-kit/src/checker.mjs', kitFile);
    write('obt-checker/src/index.mjs', beside('index'));
    write('obt-checker/src/permit.mjs', beside('permit'));
    for (const [file, text] of Object.entries(checker ?? {})) write(`obt-test-kit/node_modules/@openbusinesstrust/checker/${file}`, text);
    if (checker && Object.keys(checker).length === 0) fs.mkdirSync(path.join(packages, 'obt-test-kit/node_modules/@openbusinesstrust/checker'), { recursive: true });
    return import(pathToFileURL(kitOf(name)).href);
  };
  const manifest = (exports) => JSON.stringify({ name: '@openbusinesstrust/checker', type: 'module', exports });
  const installed = { 'index.mjs': 'export const which = \'the installed checker\';\n', 'src/permit.mjs': 'export const which = \'the installed permit\';\n' };

  // 1. No installed checker: the folder beside. (On a machine with a checker in a node_modules folder above the temp
  // folder, that one is the installed checker of every folder below it, and this case cannot be made.)
  if (installedCheckerFolder(ROOT) !== null) t.diagnostic(`a checker is installed above the temp folder (${installedCheckerFolder(ROOT)}): the case with no installed checker is not run`);
  else {
    const none = await layout('none', null);
    assert.equal(none.checkerInstalled(), false);
    assert.equal((await none.checkerModule('')).which, 'the folder beside: index');
    assert.equal((await none.checkerModule('permit')).which, 'the folder beside: permit');
    assert.equal(globalThis.obtKitTestBesideRead, 2);
    assert.throws(() => none.checkerModule('other'), new RangeError('the kit reads no module other of the checker'));
    // NODE_PATH names a folder with a checker: `import` does not read NODE_PATH, and the kit does not either.
    const elsewhere = path.join(ROOT, 'node-path');
    fs.mkdirSync(path.join(elsewhere, '@openbusinesstrust', 'checker'), { recursive: true });
    fs.writeFileSync(path.join(elsewhere, '@openbusinesstrust', 'checker', 'package.json'), manifest({ '.': './index.mjs', './package.json': './package.json' }));
    fs.writeFileSync(path.join(elsewhere, '@openbusinesstrust', 'checker', 'index.mjs'), 'export const which = \'a checker of NODE_PATH\';\n');
    const r = nodeWith({ NODE_PATH: elsewhere }, ROOT, '--input-type=module', '-e',
      `const kit = await import(${JSON.stringify(pathToFileURL(kitOf('none')).href)}); console.log(kit.checkerInstalled(), (await kit.checkerModule('')).which);`);
    assert.deepEqual([r.status, r.stdout, r.stderr], [0, 'false the folder beside: index\n', '']);
    // No installed checker and no folder beside (the kit installed alone): told as a checker that is not installed.
    const aloneFile = path.join(ROOT, 'alone', 'node_modules', '@openbusinesstrust', 'test-kit', 'src', 'checker.mjs');
    fs.mkdirSync(path.dirname(aloneFile), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'alone', 'node_modules', '@openbusinesstrust', 'test-kit', 'package.json'), JSON.stringify({ name: PACKAGE, type: 'module' }));
    fs.writeFileSync(aloneFile, kitFile);
    const alone = await import(pathToFileURL(aloneFile).href);
    assert.equal(alone.checkerInstalled(), false);
    await assert.rejects(alone.checkerModule(''), (err) => err.message === 'the reference checker is not installed: install @openbusinesstrust/checker with the kit (npm install @openbusinesstrust/checker)' && err.cause?.code === 'ERR_MODULE_NOT_FOUND');
  }
  const read = globalThis.obtKitTestBesideRead;

  // 2. An installed checker: it is the one that is read. Also one that shows its parts by a pattern and shows no
  // package.json to the outside.
  for (const [name, exports] of [['good', { '.': './index.mjs', './permit': './src/permit.mjs' }], ['pattern', { '.': './index.mjs', './*': './src/*.mjs' }]]) {
    const good = await layout(name, { 'package.json': manifest(exports), ...installed });
    assert.equal(good.checkerInstalled(), true, name);
    assert.equal((await good.checkerModule('')).which, 'the installed checker', name);
    assert.equal((await good.checkerModule('permit')).which, 'the installed permit', name);
  }

  // 3. An installed checker that lacks a module inside: its fault is told. The folder beside does not stand in for it.
  const broken = await layout('broken', { 'package.json': manifest({ '.': './index.mjs' }), 'index.mjs': 'import \'obt-kit-test-no-such-module\';\nexport const which = \'never\';\n' });
  assert.equal(broken.checkerInstalled(), true);
  await assert.rejects(broken.checkerModule(''), (err) => err.code === 'ERR_MODULE_NOT_FOUND' && err.message.includes('obt-kit-test-no-such-module'));
  // 4. An installed checker that shows no such part to the outside: told too.
  await assert.rejects(broken.checkerModule('permit'), (err) => err.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED');
  // 5. An installed checker that throws when it is loaded: told too.
  const throwing = await layout('throwing', { 'package.json': manifest({ '.': './index.mjs' }), 'index.mjs': 'throw new Error(\'obt-kit-test: this checker throws\');\n' });
  await assert.rejects(throwing.checkerModule(''), new Error('obt-kit-test: this checker throws'));
  // 6. An installed checker whose folder is empty: it is the installed one, and that it cannot be read is told.
  const empty = await layout('empty', {});
  assert.equal(empty.checkerInstalled(), true);
  await assert.rejects(empty.checkerModule(''), (err) => err.code === 'ERR_MODULE_NOT_FOUND');
  assert.equal(globalThis.obtKitTestBesideRead, read);
  delete globalThis.obtKitTestBesideRead;
});
