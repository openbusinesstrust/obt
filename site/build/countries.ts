/**
 * THE ONE COUNTRY LIST of the site. A new country is one entry here, and the site shows it everywhere: its annex's page
 * and place in the menu, the Countries page, its "In short" box, the links between its annex and its VAT test set, the
 * sentences that name the countries (Part 7's box, the landing page's questions in each language, `obt.md`) and its
 * lines in `llms.txt`.
 *
 * What the tree says already is read from the tree, never written here: how many cases the test set holds and the day
 * the law was read (the pack), and whether the annex shows an example (its Annex E). The build stops when an entry has
 * not all its files, or an annex has no entry (`countryProblems`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { packsOf } from './packs.js';

export type CountryLang = 'en' | 'pt' | 'es';

export interface Country {
  /** ISO 3166-1 alpha-2, in lower case: it names the annex, its data file, its page and its VAT test set. */
  code: string;
  /** The country's name in each language of the landing page. */
  names: Readonly<Record<CountryLang, string>>;
  /** What its annex holds, for the "In short" box: the end of "The values of this country for the slots of Part 7: ". */
  holds: string;
}

/** In the order of Part 7 clause 7. The Countries page sorts them by name. */
export const COUNTRIES: readonly Country[] = [
  {
    code: 'pt',
    names: { en: 'Portugal', pt: 'Portugal', es: 'Portugal' },
    holds: 'its document kinds, its exemption codes and their table, its regions, its withholding, and the sources of a Business Key\'s facts',
  },
  {
    code: 'es',
    names: { en: 'Spain', pt: 'Espanha', es: 'España' },
    holds: 'its invoice types, the AEAT\'s exemption codes and their EU categories, its acts and the form of an article, its withholding, and the sources of a Business Key\'s facts',
  },
  {
    code: 'de',
    names: { en: 'Germany', pt: 'Alemanha', es: 'Alemania' },
    holds: 'its document kinds, the Umsatzsteuergesetz\'s provisions and their EU categories, the form of an article, which number `seller.tax_id` holds, and the sources of a Business Key\'s facts',
  },
  {
    code: 'fr',
    names: { en: 'France', pt: 'França', es: 'Francia' },
    holds: 'its document types, its regions, its acts and the form of an article with its LexPin path, the words an invoice carries, and its reporting regimes',
  },
];

/** The country of a code, or undefined: a VAT test set named after a country finds its name here. */
export const countryOf = (code: string): Country | undefined => COUNTRIES.find((c) => c.code === code);

/** The annex's page under /spec/, its text, and its machine-readable twin. */
export const annexSlugOf = (c: Pick<Country, 'code'>): string => `part-7-${c.code}`;
export const annexFileOf = (c: Pick<Country, 'code'>): string => `spec/obt-part7-${c.code}-annex.md`;
export const twinFileOf = (c: Pick<Country, 'code'>): string => `spec/receipt-v0/${c.code}-annex-v0.json`;

/** "Portugal, Spain, Germany and France", in a language. British English: no comma before "and". */
export function countryNames(lang: CountryLang, countries: readonly Country[] = COUNTRIES): string {
  return new Intl.ListFormat(lang === 'en' ? 'en-GB' : lang === 'pt' ? 'pt-PT' : 'es', { type: 'conjunction' }).format(countries.map((c) => c.names[lang]));
}

/** Where a text names the countries: `{countries}`, filled from the list. A text with no such place is as it was. */
export const fillCountries = (text: string, lang: CountryLang): string => text.replaceAll('{countries}', countryNames(lang));

const ANNEX_FILE = /^obt-part7-([a-z]{2})-annex\.md$/;
const TWIN_FILE = /^([a-z]{2})-annex-v0\.json$/;

/**
 * What a tree lacks for its countries, each as a sentence that names what to do; empty when nothing is missing. An
 * entry needs its annex's text, its data file and its VAT test set; an annex or a data file needs its entry. (A test
 * set may come before its annex, so one with no entry is no fault.)
 */
export function countryProblems(root: string, countries: readonly Country[] = COUNTRIES): string[] {
  const out: string[] = [];
  const has = (rel: string): boolean => fs.existsSync(path.join(root, rel));
  const filesOf = (dir: string, name: RegExp): string[] => fs.readdirSync(path.join(root, dir)).flatMap((f) => name.exec(f)?.[1] ?? []);
  const packs = new Set(packsOf(root).map((p) => p.pack.pack));
  const listed = new Set<string>();
  for (const c of countries) {
    if (!/^[a-z]{2}$/.test(c.code)) out.push(`the country code "${c.code}" is not two small letters`);
    if (listed.has(c.code)) out.push(`the country ${c.code} is listed twice`);
    listed.add(c.code);
    for (const [lang, name] of Object.entries(c.names)) if (!name.trim()) out.push(`the country ${c.code} has no name in "${lang}"`);
    if (!c.holds.trim()) out.push(`the country ${c.code} does not say what its annex holds`);
    if (!has(annexFileOf(c))) out.push(`the country ${c.code} has no annex: ${annexFileOf(c)}`);
    if (!has(twinFileOf(c))) out.push(`the country ${c.code} has no data file: ${twinFileOf(c)}`);
    if (!packs.has(c.code)) out.push(`the country ${c.code} has no VAT test set: a pack named "${c.code}" in packages/obt-vat-conformance/packs`);
  }
  for (const code of filesOf('spec', ANNEX_FILE)) if (!listed.has(code)) out.push(`the annex ${annexFileOf({ code })} has no entry in site/build/countries.ts`);
  for (const code of filesOf('spec/receipt-v0', TWIN_FILE)) if (!listed.has(code)) out.push(`the data file ${twinFileOf({ code })} has no entry in site/build/countries.ts`);
  return out;
}
