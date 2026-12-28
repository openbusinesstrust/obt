/**
 * The Countries page of the spec site (/spec/countries), and the links on each country's annex page to its VAT test set,
 * its data file and its example. Everything comes from the one country list (countries.ts) and from the tree.
 */
import fs from 'node:fs';
import path from 'node:path';
import { annexFileOf, annexSlugOf, COUNTRIES, twinFileOf } from './countries.js';
import { packsOf } from './packs.js';
import { headingIdOf } from './specMarkdown.js';
import { dayOf } from './testsSite.js';

export interface CountryPage {
  code: string;
  name: string;
  /** The annex's page, its data file and its test set, as addresses of the site. */
  annex: string;
  data: string;
  tests: string;
  cases: number;
  lawReadOn: string;
  /** The anchor of the annex's example receipt on its page, or null while the annex shows none. */
  example: string | null;
}

/** The annex's example is a clause of its own, "Annex E (informative): example" (Part 7). */
const EXAMPLE_HEADING = /^## (Annex [A-Z] \(informative\): example)$/m;

/** The countries as the site shows them, by name. `countryProblems` has held that each has all its files. */
export function countryPagesOf(root: string): CountryPage[] {
  const packs = new Map(packsOf(root).map((p) => [p.pack.pack, p.pack]));
  return COUNTRIES.map((c) => {
    const pack = packs.get(c.code);
    if (!pack) throw new Error(`the country ${c.code} has no VAT test set`);
    const example = EXAMPLE_HEADING.exec(fs.readFileSync(path.join(root, annexFileOf(c)), 'utf8'));
    return {
      code: c.code, name: c.names.en, annex: `/spec/${annexSlugOf(c)}`, data: `/${twinFileOf(c)}`, tests: `/tests/${c.code}`,
      cases: pack.cases.length, lawReadOn: dayOf(pack.law_read_on), example: example ? headingIdOf(example[1]) : null,
    };
  }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

/** The page, in Markdown: specSite.ts renders it, and serves the Markdown as its twin. */
export function countriesIndexMd(countries: readonly CountryPage[], origin: string): string {
  return [
    '# Countries',
    '',
    'The rules of OBT name no country. Each country gives its own values in an annex, and has its own VAT test set with the words of its law.',
    '',
    '| Country | Annex | Data file | Example | VAT test set | Law read on |',
    '| --- | --- | --- | --- | --- | --- |',
    ...countries.map((c) => `| **${c.name}** | [Read the annex](${origin}${c.annex}) | [JSON](${origin}${c.data}) | ${c.example ? `[See it](${origin}${c.annex}#${c.example})` : 'Not yet'} | [${c.cases} cases](${origin}${c.tests}) | ${c.lawReadOn} |`),
    '',
    `A new country is a new annex, never a change of the rules. [Part 7](${origin}/spec/part-7) says what an annex holds.`,
    '',
  ].join('\n');
}

/** Under a country annex's "In short" box: its test set, its data file, its example, and the other countries. */
export function countryLinksHtml(c: CountryPage): string {
  return `<p class="links"><a href="${c.tests}">VAT test set (${c.cases} cases)</a> <a href="${c.data}">Data file (JSON)</a> ${c.example ? `<a href="#${c.example}">Example</a> ` : ''}<a href="/spec/countries">All countries</a></p>`;
}
