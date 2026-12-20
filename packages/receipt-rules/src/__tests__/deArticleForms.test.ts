/**
 * OBT Part 7, Annex DE, on every place of the Umsatzsteuergesetz (`data/de-article-forms.json`: each Paragraph, Absatz,
 * Nummer, Buchstabe and Doppelbuchstabe, each Anlage and each row of an Anlage, that LexPin's German parse keys in the
 * text read on 7 August 2026 and on 23 November 2026, one entry per place).
 *
 *   - OBT-DE-3-08: the annex's article pattern takes each of the 1,413 places in its form.
 *   - OBT-DE-3-10: each form reads into a path that LexPin's parser takes back unchanged, and no two forms read into one
 *     path. A Satz, which the parse keys nowhere, reads into `snt` after the place that holds it.
 *   - OBT-DE-3-09: the list-item pattern takes the 115 items of UStG § 12 Abs. 2 and Anlage 2, and no other form.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { parseLegalRef } from '@lexpin-standard/lexpin';
import { dePathOfArticle } from '../lawEntryRefDe.js';
import deAnnex from '../data/de-annex-v0.json' with { type: 'json' };

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FORMS = (JSON.parse(fs.readFileSync(path.join(HERE, 'data/de-article-forms.json'), 'utf8')) as { 'DE-USTG': string[] })['DE-USTG'];
const ARTICLE = new RegExp(deAnnex.national_article_pattern, 'u');
const LIST_ITEM = new RegExp(deAnnex.list_item_pattern, 'u');
const pathText = (form: string): string => (dePathOfArticle('DE-USTG', form) ?? []).map((s) => `${s.kind}_${s.label}`).join('/');

/** Anlage 2's rows in force, and those whose letters each name goods (the items are the letters; row 54 c: its double letters). */
const ANLAGE_2_ROWS = Array.from({ length: 55 }, (_, i) => i + 1).filter((n) => ![20, 25, 27, 38, 44].includes(n));
const ANLAGE_2_LETTERS: Readonly<Record<number, string[]>> = {
  1: ['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'], 5: ['a', 'c'], 10: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n'],
  14: ['a', 'b', 'c'], 26: ['a', 'b', 'c', 'd', 'e', 'f'], 40: ['a', 'b'], 48: ['a', 'b'], 49: ['a', 'b', 'c', 'd', 'e', 'f'],
  52: ['a', 'b', 'c', 'd'], 53: ['a', 'b', 'c'], 54: ['a', 'b', 'c'], 55: ['a', 'b', 'c', 'd', 'e'],
};
/** § 12 Abs. 2: the services, by Nummer, or by letter where each letter names a service. */
const SERVICES = ['3', '4', '6', '9', '11', '14', '15', '7 Buchst. a', '7 Buchst. b', '7 Buchst. c', '7 Buchst. d', '8 Buchst. a', '8 Buchst. b', '10 Buchst. a', '10 Buchst. b'];
const ITEMS = [
  ...ANLAGE_2_ROWS.flatMap((n) => {
    const letters = ANLAGE_2_LETTERS[n];
    if (letters === undefined) return [`Anlage 2 Nr. ${n}`];
    return letters.flatMap((l) => (n === 54 && l === 'c' ? ['aa', 'bb', 'cc'].map((dl) => `Anlage 2 Nr. 54 Buchst. c Doppelbuchst. ${dl}`) : [`Anlage 2 Nr. ${n} Buchst. ${l}`]));
  }),
  ...SERVICES.map((s) => `12 Abs. 2 Nr. ${s}`),
];

describe('Annex DE on every place of the Umsatzsteuergesetz', () => {
  it('the list holds 1,413 places, with no form twice: 148 of them are rows of an Anlage', () => {
    expect(FORMS).toHaveLength(1413);
    expect(FORMS.filter((f) => /^Anlage [1-5] /.test(f))).toHaveLength(148);
    expect(new Set(FORMS).size).toBe(FORMS.length);
  });

  it('OBT-DE-3-08: the article pattern takes every place', () => {
    expect(FORMS.filter((f) => !ARTICLE.test(f))).toEqual([]);
  });

  it('OBT-DE-3-08: it refuses the act\'s own long words, a §, an act and a Roman or upper-case level', () => {
    for (const bad of ['§ 3a Abs. 2', '3a Absatz 2', '4 Nummer 1 Buchstabe a', '3a Abs. 2 UStG', '3a Abs. II', '4 Nr. 1 Buchst. A', '3a  Abs. 2', '3a Abs.2', 'Anlage 6', 'Anlage 2 Buchst. a', '0', '4 Nr. 1 Buchst. aaa']) {
      expect(ARTICLE.test(bad), bad).toBe(false);
    }
  });

  it('OBT-DE-3-10: each form reads into a path that LexPin parses back unchanged, and no two forms share a path', () => {
    const byPath = new Map<string, string>();
    for (const form of FORMS) {
      const place = pathText(form);
      expect(place, form).not.toBe('');
      const parsed = parseLegalRef(`de:ustg@2026-09-01/${place}`);
      expect(parsed.ok && parsed.ref.path.map((s) => `${s.kind}_${s.label}`).join('/'), form).toBe(place);
      expect(byPath.get(place), `${form} and ${byPath.get(place)} read into ${place}`).toBeUndefined();
      byPath.set(place, form);
    }
  });

  it('OBT-DE-3-10: a Satz is `snt`; a Nummer, a Buchstabe and a Doppelbuchstabe are `pnt`, in an Anlage too', () => {
    expect(pathText('3a Abs. 4 Satz 2 Nr. 3')).toBe('art_3a/par_4/snt_2/pnt_3');
    expect(pathText('4 Nr. 14 Buchst. b Doppelbuchst. hh')).toBe('art_4/pnt_14/pnt_b/pnt_hh');
    expect(pathText('Anlage 2 Nr. 54 Buchst. c Doppelbuchst. aa')).toBe('anx_2/pnt_54/pnt_c/pnt_aa');
    expect(pathText('Anlage 3 Nr. 1')).toBe('anx_3/pnt_1');
    expect(dePathOfArticle('DE-USTG', '§ 3a Abs. 2')).toBeNull();
  });

  it('OBT-DE-3-09: the list-item pattern takes the 115 items and every one is in the article form', () => {
    expect(ITEMS).toHaveLength(115);
    expect(ITEMS.filter((f) => !LIST_ITEM.test(f))).toEqual([]);
    expect(ITEMS.filter((f) => !ARTICLE.test(f))).toEqual([]);
  });

  it('OBT-DE-3-09: it takes no repealed row, no row whose letters are its items, no other Nummer of § 12 Abs. 2 and no other place', () => {
    for (const bad of ['Anlage 2 Nr. 20', 'Anlage 2 Nr. 1', 'Anlage 2 Nr. 1 Buchst. a', 'Anlage 2 Nr. 5 Buchst. b', 'Anlage 2 Nr. 54 Buchst. c', 'Anlage 2 Nr. 56',
      'Anlage 3 Nr. 1', '12 Abs. 2 Nr. 1', '12 Abs. 2 Nr. 2', '12 Abs. 2 Nr. 5', '12 Abs. 2 Nr. 7', '12 Abs. 2 Nr. 13', '12 Abs. 1', '12 Abs. 3 Nr. 1']) {
      expect(LIST_ITEM.test(bad), bad).toBe(false);
    }
  });
});
