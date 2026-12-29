// What the package gives a caller, as the package's own `exports` map names it.
// 1. Every name a subpath exports at run time is declared in its types: a caller in TypeScript can import each one.
// 2. Every piece of data it exports is frozen, at every depth; a Set only from a rules bundle, which gives each caller
//    its own copy (packages/receipt-rules/src/__tests__/bundleSurface.test.ts): a caller that changes what it got
//    changes no verdict.
// 3. The declarations read without the DOM library (a Node project) and without Node's types (a browser project),
//    with skipLibCheck off: a caller's own type check reads them.
// 4. `./package.json` is exported (a tool reads the version through it).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { describe, it, expect } from 'vitest';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as { exports: Record<string, string | { types?: string; import?: string }> };
const subpaths = Object.entries(pkg.exports).flatMap(([sub, e]) => (typeof e === 'object' && e.types && e.import ? [{ sub, types: path.join(root, e.types), js: path.join(root, e.import) }] : []));

const deepFrozen = (v: unknown): boolean => v === null || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v as object).every(deepFrozen));

/** The names a declaration file exports as values (types alone have no run-time twin), `export *` followed. */
function declaredValueNames(files: string[]): Map<string, Set<string>> {
  const program = ts.createProgram(files, { module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, target: ts.ScriptTarget.ES2022, noEmit: true, types: [] });
  const checker = program.getTypeChecker();
  const out = new Map<string, Set<string>>();
  for (const file of files) {
    const source = program.getSourceFile(file);
    const symbol = source && checker.getSymbolAtLocation(source);
    const names = new Set<string>();
    for (const s of symbol ? checker.getExportsOfModule(symbol) : []) {
      const target = s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s;
      if (target.flags & ts.SymbolFlags.Value) names.add(s.getName());
    }
    out.set(file, names);
  }
  return out;
}

/** The errors of a type check of every declaration file of the package, with these options. */
function typeErrors(options: ts.CompilerOptions): string[] {
  const files = ['src', 'rules'].flatMap((dir) => fs.readdirSync(path.join(root, dir)).filter((f) => /\.d\.mts$/.test(f)).map((f) => path.join(root, dir, f)));
  const program = ts.createProgram(files, {
    module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, target: ts.ScriptTarget.ES2022,
    strict: true, noEmit: true, skipLibCheck: false, typeRoots: [path.join(root, 'node_modules/@types')], ...options,
  });
  return ts.getPreEmitDiagnostics(program).map((d) => `${d.file ? path.relative(root, d.file.fileName) : ''}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
}

describe('🔴 every export of the package is typed', () => {
  it('there are subpaths to check', () => expect(subpaths.length).toBeGreaterThanOrEqual(30));
  it('each name a subpath exports at run time is declared in its types', async () => {
    const declared = declaredValueNames(subpaths.map((s) => s.types));
    const untyped: string[] = [];
    for (const { sub, types, js } of subpaths) {
      const mod = (await import(pathToFileURL(js).href)) as Record<string, unknown>;
      for (const name of Object.keys(mod)) if (!declared.get(types)?.has(name)) untyped.push(`${sub} ${name}`);
    }
    expect(untyped).toEqual([]);
  }, 60_000);
  it('each value name its types declare is exported at run time: a caller that compiles also loads', async () => {
    const declared = declaredValueNames(subpaths.map((s) => s.types));
    const missing: string[] = [];
    for (const { sub, types, js } of subpaths) {
      const mod = (await import(pathToFileURL(js).href)) as Record<string, unknown>;
      for (const name of declared.get(types) ?? []) if (!Object.hasOwn(mod, name)) missing.push(`${sub} ${name}`);
    }
    expect(missing).toEqual([]);
  }, 60_000);
});

describe('🔴 the data the package exports cannot be changed by a caller', () => {
  it('each piece of data is frozen at every depth; a Set only from a rules bundle (its own copy)', async () => {
    const open: string[] = [];
    for (const { sub, js } of subpaths) {
      const mod = (await import(pathToFileURL(js).href)) as Record<string, unknown>;
      for (const [name, v] of Object.entries(mod)) {
        if (typeof v === 'function') continue;
        if (v instanceof Set ? !js.startsWith(path.join(root, 'rules') + path.sep) : !deepFrozen(v)) open.push(`${sub} ${name}`);
      }
    }
    expect(open).toEqual([]);
  });
  it('changing an exported list throws, and the verdict words stay', async () => {
    const checker = await import('../src/index.mjs');
    expect(() => { (checker.STATUS_WORDS as Record<number, string>)[1] = 'valid'; }).toThrow(TypeError);
    expect(() => { (checker.STEP_IDS as string[]).push('extra'); }).toThrow(TypeError);
    expect(checker.STATUS_WORDS[1]).toBe('invalid');
  });
});

describe('🔴 the declarations read in a Node project and in a browser project', () => {
  it('Node: lib ES2022 without DOM, types node, skipLibCheck off', () => {
    expect(typeErrors({ lib: ['lib.es2022.d.ts'], types: ['node'] })).toEqual([]);
  }, 60_000);
  it('browser: lib ES2022 and DOM, no Node types, skipLibCheck off', () => {
    expect(typeErrors({ lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'], types: [] })).toEqual([]);
  }, 60_000);
});

describe('🔴 the package exports its package.json', () => {
  it('"./package.json" is in the exports map', () => expect(pkg.exports['./package.json']).toBe('./package.json'));
});

describe('🔴 one copy of each small helper that the modules share', () => {
  // A second copy is a second rule: one is corrected and the other is not. The helpers are in basics.mjs, and the two
  // rules about certificates in x509.mjs. A module imports them.
  const BODIES: ReadonlyArray<readonly [string, string, RegExp]> = [
    ['isObject', 'basics.mjs', /=> (?:v !== null && typeof v === 'object'|typeof v === 'object' && v !== null) && !Array\.isArray\(v\);/g],
    ['isDate', 'basics.mjs', /Number\.isSafeInteger\(n\) && n >= 0 && n <= 253402300799/g],
    ['strictText', 'basics.mjs', /new TextDecoder\('utf-8', \{ fatal: true, ignoreBOM: true \}\)/g],
    ['sameBytes', 'basics.mjs', /a\.length === b\.length && a\.every\(\(x, i\) => x === b\[i\]\)/g],
    ['sha256', 'basics.mjs', /new Uint8Array\(await subtle\.digest\('SHA-256', bytes\)\)/g],
    ['maySignCertificates', 'x509.mjs', /c\.isCa && \(c\.keyUsage === null \|\| c\.keyUsage\.has\(5\)\)/g],
    ['sameAuthority', 'x509.mjs', /sameBytes\(a\.subjectRaw, b\.subjectRaw\) && sameBytes\(a\.spki, b\.spki\)/g],
  ];
  const sources = fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.mjs')).map((f) => [f, fs.readFileSync(path.join(root, 'src', f), 'utf8')] as const);
  it.each(BODIES)('%s is written once, in %s', (_name, home, body) => {
    expect(sources.flatMap(([f, text]) => [...text.matchAll(body)].map(() => f))).toEqual([home]);
  });
});

describe('🔴 no draft part looks finished', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const reference = fs.readFileSync(path.join(root, 'REFERENCE.md'), 'utf8');
  const listed = [...(/## Experimental modules\n\n([\s\S]*?)\n\n/.exec(readme)?.[1] ?? '').matchAll(/`(\.\/[a-z-]+)`/g)].map((m) => m[1]).sort();
  const declared = (file: string) => {
    const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
    // Each statement that exports a name of its own (not a list that gives on names of another module).
    return source.statements.filter((s) => !ts.isExportDeclaration(s) && ts.canHaveModifiers(s) && ts.getModifiers(s)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
  };
  const tagged = (node: ts.Node): boolean => ts.getJSDocTags(node).some((tag) => tag.tagName.text === 'experimental');
  const says = /\bEXPERIMENTAL\b|^\/\/ DRAFT\b/;

  it('the README lists each entry point whose code says that it is a draft, and only those', () => {
    const drafts = subpaths.filter(({ js }) => says.test(fs.readFileSync(js, 'utf8').split('\n', 1)[0])).map(({ sub }) => sub);
    expect(drafts.length).toBeGreaterThanOrEqual(14);
    expect(drafts.sort()).toEqual(listed);
  });

  it('each export of a draft entry point carries @experimental in its types, so an editor shows it', () => {
    const open = subpaths.filter(({ sub }) => listed.includes(sub)).flatMap(({ sub, types }) => declared(types).filter((s) => !tagged(s)).map((s) => `${sub}: ${s.getText().slice(0, 60)}`));
    expect(open).toEqual([]);
  });

  it('in every other type file, each comment that says "draft" carries the tag too', () => {
    const open = subpaths.filter(({ sub }) => !listed.includes(sub)).flatMap(({ sub, types }) =>
      [...fs.readFileSync(types, 'utf8').matchAll(/\/\*\*(?:(?!\*\/)[\s\S])*\*\//g)].map((m) => m[0])
        .filter((c) => /\bdrafts?\b/i.test(c) && !c.includes('@experimental')).map((c) => `${sub}: ${/^export type (\w+)/m.exec(fs.readFileSync(types, 'utf8').split(c)[1])?.[1] ?? c.slice(0, 80)}`));
    // One reviewed: the type KeyBeside is finished, and its one draft value (`copy`) carries the tag at the value.
    expect(open).toEqual(['.: KeyBeside']);
  });

  it('the reference\'s table of modules says "Draft" of the listed entry points, and of no other', () => {
    const rows = [...reference.matchAll(/^\| `@openbusinesstrust\/checker\/([a-z-]+)` \| (Draft: )?/gm)].map((m) => ({ sub: `./${m[1]}`, draft: m[2] !== undefined }));
    expect(rows.length).toBeGreaterThanOrEqual(15);
    expect(rows.filter((r) => r.draft !== listed.includes(r.sub))).toEqual([]);
  });
});
