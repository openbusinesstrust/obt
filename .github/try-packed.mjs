#!/usr/bin/env node
/**
 * Tries each package as the one who installs it from npm gets it: PACKED, in an EMPTY project. workflows/test.yml runs it.
 *
 *   node try-packed.mjs [--packages <folder>] [--only <package>] [--keep]
 *
 * For each of the six packages: a copy of its folder is packed as the publish step packs it (another OBT package is named
 * by its version, never by its folder), and a new project installs that file and the packed files of the OBT packages it
 * uses, with no script of any package run. In that project:
 *   1. every entry point of the package loads, and every file it names is there;
 *   2. a TypeScript project reads its types, with the library check on, by the resolutions `nodenext` and `bundler`, and
 *      each value that the types name is there at run time. TypeScript and Node's types are in a folder of their own: a
 *      package that uses one of them and does not say so fails here;
 *   3. its command, or a small use of it, gives the right answer.
 * And the start guide (START.md) is run as it is written: its install line names packages that exist here, its program
 * prints what the guide says.
 *
 * It runs on the Node that runs it: workflows/test.yml runs it on the oldest one that the packages take, too.
 *
 * It needs the network for the packages of others (TypeScript, Node's types, ajv, LexPin). The receipt rules are built
 * first (`npm run build` in packages/receipt-rules). It writes in a temporary folder only, and removes it (--keep: not).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
/** The packages' folder: beside this file's folder in the public repository, or the nearest `packages/obt-checker` above. */
const PACKAGES = path.resolve(valueOf('--packages') ?? (() => {
  for (let at = HERE; ; at = path.dirname(at)) {
    if (fs.existsSync(path.join(at, 'packages/obt-checker/package.json'))) return path.join(at, 'packages');
    if (path.dirname(at) === at) throw new Error(`no packages/obt-checker in a folder above ${HERE}: give --packages`);
  }
})());
const START = path.join(HERE, '..', 'START.md');
const TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'obt-try-packed-')));
const SCOPE = '@openbusinesstrust/';

/** Each package: its folder, and a program that uses it in the empty project and throws when an answer is wrong. */
const SIX = {
  checker: { folder: 'obt-checker', use: `
    import { checkReceipt } from '@openbusinesstrust/checker';
    import { checkReceiptClaims } from '@openbusinesstrust/checker/rules';
    const r = await checkReceipt('no receipt', { trustAnchors: [], checkClaims: checkReceiptClaims });
    is(r.verdict, 'not_valid'); is(r.steps[0].id, 'parse'); is(checkReceiptClaims({}).ok, false);` },
  'spec-data': { folder: 'obt-spec-data', use: `
    import fs from 'node:fs';
    import { createHash } from 'node:crypto';
    const at = (p) => new URL(import.meta.resolve('@openbusinesstrust/spec-data/' + p));
    const index = JSON.parse(fs.readFileSync(at('index.json'), 'utf8'));
    is(index.files.length > 500, true);
    for (const f of index.files) is(createHash('sha256').update(fs.readFileSync(at(f.path))).digest('hex'), f.sha256);` },
  'receipt-rules': { folder: 'receipt-rules', use: `
    import { checkReceiptClaims, RECEIPT_ANNEXES } from '@openbusinesstrust/receipt-rules/check';
    is(Object.keys(RECEIPT_ANNEXES).join(), 'PT,ES,DE,FR');
    const r = checkReceiptClaims({}); is(r.ok, false); is(r.failures.length > 0, true);` },
  'vat-conformance': { folder: 'obt-vat-conformance', bin: ['obt-vat-conformance', '--new-key'], says: /"privateJwk"/, use: `
    import { loadPacks, runConformance } from '@openbusinesstrust/vat-conformance';
    is(loadPacks().length >= 7, true);
    const report = await runConformance(async () => ({ engine: { id: 'x', version: '1', data: 'x' }, outcome: 'needs_facts', needs: ['buyer_location'] }));
    is(report.totals.cases > 100, true); is(report.totals.passed < report.totals.cases, true);` },
  'test-kit': { folder: 'obt-test-kit', bin: ['obt-test-kit', 'make', './world'], says: /world/i, use: `
    import { makeWorld } from '@openbusinesstrust/test-kit';
    import { checkKey } from '@openbusinesstrust/checker';
    import { checkKeyClaims } from '@openbusinesstrust/checker/key-rules';
    const world = await makeWorld('./my-test-world');
    const r = await checkKey(world.key, { ...world.checkOptions(), checkClaims: checkKeyClaims });
    is(r.verdict, 'valid');` },
  'issuer-test': { folder: 'obt-issuer-test', use: `
    import { loadTestSet, validateTestSet, TEST_SET_FILE } from '@openbusinesstrust/issuer-test';
    import fs from 'node:fs';
    is(validateTestSet(JSON.parse(fs.readFileSync(TEST_SET_FILE, 'utf8'))).length, 0);
    is(loadTestSet().items.length >= 14, true);
    // The example of an issuer that passes, which the README describes.
    const example = new URL('../example/', import.meta.resolve('@openbusinesstrust/issuer-test'));
    is(JSON.parse(fs.readFileSync(new URL('example.json', example), 'utf8')).issuer.organization_identifier, 'VATPT-000000000');
    for (const f of ['report.jws', 'served.json', 'status-lists.json', 'run-1', 'key']) is(fs.existsSync(new URL(f, example)), true);` },
};

const run = (command, words, cwd) => new Promise((done) => {
  const child = spawn(command, words, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  child.on('error', (e) => done({ status: 1, out: String(e.message) }));
  child.on('close', (status) => done({ status, out }));
});
const must = async (what, command, words, cwd) => {
  const r = await run(command, words, cwd);
  if (r.status !== 0) throw new Error(`${what}: ${command} ${words.join(' ')} ended with ${r.status}\n${r.out.trim().split('\n').slice(-25).join('\n')}`);
  return r.out;
};
const json = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const filesNamed = (value) => (typeof value === 'string' ? [value] : value !== null && typeof value === 'object' ? Object.values(value).flatMap(filesNamed) : []);

/** The packed file of a package, made as the publish step makes it. */
async function pack(name) {
  const from = path.join(PACKAGES, SIX[name].folder);
  const to = path.join(TMP, 'folders', SIX[name].folder);
  // The whole folder but what is never packed: so a file that `files` leaves out is missing in the project, as on npm.
  fs.cpSync(from, to, { recursive: true, filter: (p) => !/[\\/](?:node_modules|fixtures)$/.test(p) });
  const pkg = json(path.join(to, 'package.json'));
  for (const [dep, spec] of Object.entries(pkg.dependencies ?? {})) {
    if (spec.startsWith('file:')) pkg.dependencies[dep] = json(path.join(from, spec.slice('file:'.length), 'package.json')).version;
  }
  fs.writeFileSync(path.join(to, 'package.json'), JSON.stringify(pkg, null, 2));
  if (name === 'spec-data') await must('the build of the data', process.execPath, [path.join(from, 'build.mjs'), '--out', to], from);
  if (name === 'receipt-rules' && !fs.existsSync(path.join(to, 'dist/index.js'))) throw new Error('packages/receipt-rules is not built: run npm run build there first');
  const out = await must(`the pack of ${name}`, 'npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', TMP], to);
  return { file: path.join(TMP, JSON.parse(out.slice(out.search(/^\[/m)))[0].filename), pkg };
}

const install = (project, files) => must('the install', 'npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--prefer-offline', ...files], project);
const project = (name) => {
  const dir = path.join(TMP, 'projects', name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "a-new-project", "private": true, "type": "module" }\n');
  return dir;
};

/** The packed files that an install of `name` needs from here: its own, and those of the OBT packages it uses. */
const withObtDeps = (name, packed) => [name, ...Object.keys(packed[name].pkg.dependencies ?? {}).filter((d) => d.startsWith(SCOPE)).map((d) => d.slice(SCOPE.length))].map((n) => packed[n].file);

/**
 * The values that the types of each entry point name, and that are not there when it is loaded: a program that uses one
 * compiles, and then fails. `tools`: the folder with TypeScript. It writes a program for the project, which loads them.
 */
function typedNames(tools, own, entries) {
  const ts = createRequire(path.join(tools, 'tools.js'))('typescript');
  const typesOf = (e) => path.join(own, e.types);
  const program = ts.createProgram(entries.map(([, e]) => typesOf(e)), { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, target: ts.ScriptTarget.ES2022, noEmit: true, types: [] });
  const checker = program.getTypeChecker();
  return entries.map(([entry, e]) => {
    const symbol = checker.getSymbolAtLocation(program.getSourceFile(typesOf(e)));
    const values = (symbol ? checker.getExportsOfModule(symbol) : [])
      .filter((s) => ((s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s).flags & ts.SymbolFlags.Value) !== 0).map((s) => s.getName());
    return [entry, values];
  });
}

async function tryOne(name, packed, tools) {
  const dir = project(name);
  await install(dir, withObtDeps(name, packed));
  const own = path.join(dir, 'node_modules', SCOPE + name);
  const pkg = json(path.join(own, 'package.json'));
  // 1. The files it names, and its entry points.
  for (const file of ['LICENSE', 'README.md', ...[pkg.main, pkg.types, pkg.bin, pkg.exports].flatMap(filesNamed).filter((f) => !f.includes('*'))]) {
    if (!fs.existsSync(path.join(own, file))) throw new Error(`the packed package has no ${file}`);
  }
  if (pkg.private) throw new Error('the package is private: npm refuses it');
  const entries = Object.entries(pkg.exports).filter(([, e]) => typeof e === 'object').map(([sub, e]) => [SCOPE + name + sub.slice(1), e]);
  const code = entries.map(([entry]) => entry);
  fs.writeFileSync(path.join(dir, 'load.mjs'), `for (const [entry, typed] of ${JSON.stringify(typedNames(tools, own, entries))}) {
  const there = await import(entry);
  if (Object.keys(there).length === 0) throw new Error(entry + ' exports nothing');
  const missing = typed.filter((n) => !Object.hasOwn(there, n));
  if (missing.length > 0) throw new Error(entry + ': its types name what it does not export: ' + missing.join(', '));
}
`);
  await must('the entry points', process.execPath, ['load.mjs'], dir);
  // 2. Its types.
  if (code.length > 0) {
    fs.writeFileSync(path.join(dir, 'types.mts'), `${code.map((entry, i) => `import * as m${i} from '${entry}';`).join('\n')}\nexport const all: object[] = [${code.map((_, i) => `m${i}`).join(', ')}];\n`);
    for (const [module, resolution] of [['nodenext', 'nodenext'], ['esnext', 'bundler']]) {
      await must(`the types (${resolution})`, path.join(tools, 'node_modules/.bin/tsc'), ['--noEmit', '--typeRoots', path.join(tools, 'node_modules/@types'), '--strict', '--skipLibCheck', 'false', '--target', 'es2022', '--lib', 'es2022', '--types', 'node', '--module', module, '--moduleResolution', resolution, 'types.mts'], dir);
    }
  }
  // 3. A small use, and its command.
  const { use, bin, says } = SIX[name];
  fs.writeFileSync(path.join(dir, 'use.mjs'), `const is = (a, b) => { if (a !== b) throw new Error(\`\${String(a)} is not \${String(b)}\`); };\n${use.replace(/^ {4}/gm, '')}\n`);
  await must('its use', process.execPath, ['use.mjs'], dir);
  if (bin) {
    const said = await must('its command', path.join(dir, 'node_modules/.bin', bin[0]), bin.slice(1), dir);
    if (!says.test(said)) throw new Error(`its command said: ${said.slice(0, 300)}`);
  }
  return `${code.length} entry points${bin ? ', its command' : ''}`;
}

/** START.md, as a reader follows it: the packages of its install line, its program, and what it prints. */
async function tryStart(packed) {
  const text = fs.readFileSync(START, 'utf8');
  const names = [...(/^npm install (.+)$/m.exec(text)?.[1] ?? '').matchAll(/@openbusinesstrust\/([a-z-]+)/g)].map((m) => m[1]);
  const program = /```js\n(\/\/ ([a-z-]+\.mjs)\n[\s\S]*?)```\n+It prints:\n+```text\n([\s\S]*?)```/.exec(text);
  if (names.length === 0 || !program) throw new Error('START.md has no install line, or no program with what it prints');
  const dir = project('start-guide');
  await install(dir, names.flatMap((name) => withObtDeps(name, packed)));
  fs.writeFileSync(path.join(dir, program[2]), program[1]);
  const said = await must('its program', process.execPath, [program[2]], dir);
  if (said !== program[3]) throw new Error(`its program printed:\n${said}\nthe guide says:\n${program[3]}`);
  // Each package that the guide names is one of the six.
  const strange = [...text.matchAll(/@openbusinesstrust\/([a-z-]+)/g)].map((m) => m[1]).filter((name) => !Object.hasOwn(SIX, name));
  if (strange.length > 0) throw new Error(`the guide names packages that are not published: ${strange.join(', ')}`);
  return `installs ${names.join(' and ')}, prints ${program[3].trim().split('\n').length} lines`;
}

let failed = 0;
try {
  const only = valueOf('--only');
  if (only !== undefined && !Object.hasOwn(SIX, only)) throw new Error(`--only takes ${Object.keys(SIX).join(', ')}`);
  const tools = project('tools');
  const [packs] = await Promise.all([Promise.all(Object.keys(SIX).map(async (name) => [name, await pack(name)])), install(tools, ['typescript@5', '@types/node@22'])]);
  const packed = Object.fromEntries(packs);
  console.log(`Node ${process.version}`);
  const jobs = [...Object.keys(SIX).map((name) => [name, () => tryOne(name, packed, tools)]), ['START.md', () => tryStart(packed)]].filter(([name]) => only === undefined || name === only);
  // Two at a time: an install and a type check are most of the work.
  const next = async () => {
    for (let job = jobs.shift(); job !== undefined; job = jobs.shift()) {
      const [name, tryIt] = job;
      try { console.log(`ok      ${name}: ${await tryIt()}`); } catch (e) { failed += 1; console.error(`FAILED  ${name}: ${e.message}`); }
    }
  };
  await Promise.all([next(), next()]);
} catch (e) {
  failed += 1;
  console.error(`FAILED  ${e.message}`);
} finally {
  if (args.includes('--keep')) console.log(`kept: ${TMP}`); else fs.rmSync(TMP, { recursive: true, force: true });
}
process.exit(failed === 0 ? 0 : 1);
