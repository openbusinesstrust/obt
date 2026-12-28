/**
 * ONE FILE PER COUNTRY. A country's receipt rules are in its own source files (`src/countries/<cc>.ts`, its annex data and
 * its law reference form), so two sessions that work on two countries change no source file in common. (The made files,
 * the checker's rules bundle and the landing pages, change with every rule and are built again.) These tests hold the
 * split: the code that every country shares names no country, a country's file names no other country, and each country of
 * the package's annex data is on the one list.
 *
 * What a text scan cannot see: shared code that reads a member only one State's annex has (`annex.national.<name>`). A
 * reviewer looks for that.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { COUNTRIES } from '../countries/index.js';
import { RECEIPT_ANNEXES, UNION_MEMBER_STATES } from '../receiptCheck.js';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file: string): string => fs.readFileSync(path.join(SRC, file), 'utf8');
const CODES = Object.keys(COUNTRIES);
const capital = (code: string): string => code[0] + code.slice(1).toLowerCase();
/** A country's own source files, beside its annex data. */
const ownFiles = (code: string): string[] => [`countries/${code.toLowerCase()}.ts`, `lawEntryRef${capital(code)}.ts`];

/** The code without its comments: a comment may name a country as an example. No string of these files holds `//` or `/*` but a web address. */
const codeOf = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const importsOf = (code: string): string[] => [...code.matchAll(/\bfrom '([^']+)'/g)].map((m) => m[1]);

/**
 * Each place where code names one of `codes`: a rule id, an import of its files, an identifier of its own, a type's
 * member for its block, and its code as a value, alone or as the start of one (`'PT'`, `'pt'`, `'PT-'`, `'PT-CIVA'`).
 */
function countryNamesIn(code: string, codes: readonly string[]): string[] {
  const any = codes.join('|');
  const lower = any.toLowerCase();
  const forms = [
    `OBT-(?:${any})-[\\d.]+-\\d+`, `/(?:${lower})\\.js`, `(?:${lower})-annex-v0`, `lawEntryRef(?:${codes.map(capital).join('|')})\\b`,
    // `ptFuelRules`, `esKeepingYear`: a country's own name of a function. The words of every program that start so are none.
    `\\b(?:${any})_[A-Z]\\w*`, `\\b(?!is[A-Z])(?:${lower})[A-Z]\\w*`, `(?:COUNTRIES|RECEIPT_ANNEXES)\\.(?:${any})\\b`,
    `['"\`](?:${any}|${lower})(?:-[^'"\`\\s]*)?['"\`]`, `[./](?:${lower})\\??\\.`, `\\b(?:${lower})\\?:`,
  ];
  return forms.flatMap((f) => [...code.matchAll(new RegExp(f, 'g'))].map((m) => m[0]));
}

/** The source files that the receipt check reads, from `receiptCheck.ts` on, but the countries' own files and the list. */
function sharedFiles(): string[] {
  const own = new Set([...CODES.flatMap(ownFiles), 'countries/index.ts']);
  const seen = new Set<string>(['countries/countryRules.ts']);
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    if (!own.has(file)) seen.add(file);
    if (own.has(file) && file !== 'countries/index.ts') return;
    for (const from of importsOf(codeOf(read(file)))) if (/^\.{1,2}\/.*\.js$/.test(from)) visit(path.posix.join(path.posix.dirname(file), from).replace(/\.js$/, '.ts'));
  };
  visit('receiptCheck.ts');
  return [...seen].sort();
}

describe('one file per country', () => {
  it('the list holds each country whose annex data the package has, and no other', () => {
    const withData = fs.readdirSync(path.join(SRC, 'data')).flatMap((f) => /^([a-z]{2})-annex-v0\.json$/.exec(f)?.[1].toUpperCase() ?? []);
    expect([...CODES].sort()).toEqual(withData.sort());
    expect(Object.keys(RECEIPT_ANNEXES)).toEqual(CODES);
    const files = fs.readdirSync(path.join(SRC, 'countries')).filter((f) => !['index.ts', 'countryRules.ts'].includes(f));
    expect(files.sort()).toEqual(CODES.map((c) => `${c.toLowerCase()}.ts`).sort());
  });

  it.each(CODES)('%s: its own annex, its own law forms, its own rule ids, and nothing of another country', (country) => {
    const cc = country.toLowerCase();
    expect(COUNTRIES[country].annex.country).toBe(country);
    expect(RECEIPT_ANNEXES[country]).toBe(COUNTRIES[country].annex);
    // The law reference form is this country's: each act it knows is one of the annex's.
    const acts = Object.keys(COUNTRIES[country].lawRefForm.actKeys);
    expect(acts.length).toBeGreaterThan(0);
    expect(acts.filter((act) => !Object.hasOwn(COUNTRIES[country].annex.national_acts, act))).toEqual([]);
    const code = codeOf(read(`countries/${cc}.ts`));
    const ids = [...code.matchAll(/\bfail\(\s*([^,)]*)/g)].map((m) => m[1].trim());
    expect(ids.length).toBeGreaterThan(5);
    expect(ids.filter((id) => !new RegExp(`^'OBT-${country}-\\d+(?:\\.\\d+)?-\\d+'$`).test(id))).toEqual([]);
    expect(countryNamesIn(code, CODES.filter((c) => c !== country))).toEqual([]);
    const imports = importsOf(code);
    for (const own of [`../data/${cc}-annex-v0.json`, `../lawEntryRef${capital(country)}.js`]) expect(imports).toContain(own);
    // Never the shared rules themselves: they import this file.
    expect(imports.filter((f) => /receiptCheck\.js$|\/index\.js$/.test(f))).toEqual([]);
  });

  it('the list holds no rule: an import and an entry for each country, and the form of the other acts', () => {
    const code = codeOf(read('countries/index.ts'));
    expect(code).not.toMatch(/\bfail\b|=>|\bfunction\b|\bif\b/);
    expect(importsOf(code)).toEqual(['../lawEntryRef.js', './countryRules.js', ...CODES.map((c) => `./${c.toLowerCase()}.js`)]);
  });

  it('the shared code names no country of the list, but in rules of Part 3 itself', () => {
    const files = sharedFiles();
    for (const f of ['receiptCheck.ts', 'receiptCommon.ts', 'countries/countryRules.ts', 'formGate.ts', 'lawEntryRef.ts', 'lineCoverage.ts']) expect(files).toContain(f);
    const found = files.flatMap((f) => countryNamesIn(codeOf(read(f)), CODES).map((name) => `${f} ${name}`));
    const reviewed = [
      // Annex A.4's list of the Member States names each one once.
      ...CODES.filter((c) => UNION_MEMBER_STATES.has(c)).map((c) => `receiptCommon.ts '${c}'`),
      // OBT-RCP-5.5-09 is about the codes that France registered in the Union's own VATEX list (`VATEX-FR-`): they come
      // only between a French seller and a French buyer.
      ...(CODES.includes('FR') ? ["receiptCheck.ts 'FR'", "receiptCheck.ts 'FR'"] : []),
      // Directive Art. 215: Greece's VAT numbers start with EL.
      ...(CODES.includes('GR') ? ["receiptCheck.ts 'GR'"] : []),
    ];
    expect(found.sort()).toEqual(reviewed.sort());
  });

  it('the guard itself: it sees the ways to name a country, and no other text', () => {
    const all = ['PT', 'ES', 'DE', 'FR', 'IS'];
    for (const line of ["fail('OBT-ES-3-02', x)", "import { PT } from './countries/pt.js';", "import a from './data/de-annex-v0.json'", 'const f = FR_LAW_REF_FORM;',
      'ptFuelRules(claims);', 'COUNTRIES.ES.annex', "if (annex.country === 'DE') return;", '  fr?: Record<string, unknown>;', "from './lawEntryRefEs.js'",
      "l.act.startsWith('PT-')", "l.act === 'PT-CIVA'", "blockOf(d, 'pt')", 'claims[`pt`]', 'const x = `DE`;', 'claims.pt?.kind', 'd.es.aeat_code']) {
      expect(countryNamesIn(codeOf(line), all), line).not.toEqual([]);
    }
    for (const line of ['// Portugal: OBT-PT-3-13', "/** 'ES' */ const x = 1;", "fail('OBT-RCP-5.2-05', x)", 'const description = describe(present);', "const u = 'http://data.europa.eu/x'; // PT_X",
      'isMoney(x) && isUnionState(y)', "import x from './utcTime.js'", 'decisions.entries()', "d.vatex.startsWith('VATEX-FR-')"]) {
      expect(countryNamesIn(codeOf(line), all), line).toEqual([]);
    }
  });
});
