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
