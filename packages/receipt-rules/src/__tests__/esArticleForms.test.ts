/**
 * OBT Part 7, Annex ES, on every printed form of the three Spanish acts (`data/es-article-forms.json`: every article and
 * every level of the Ley del IVA, its Reglamento and the invoicing regulation in force on 4 December 2026 or from
 * 1 January 2027, and every disposición adicional of the Ley del IVA and its levels, one entry per place).
 *
 *   - OBT-ES-3-08: the annex's article pattern takes each of the 2,802 places in its form and refuses the 122 outside it:
 *     the 120 below a letra marked with a prime (the receipt's `article` holds no prime sign) and the two Roman numbers
 *     of LIVA 83.Dos.3.ª (i. and ii.).
 *   - OBT-ES-3-10: each form reads into a path that LexPin's parser takes back unchanged, no two forms of one act read
 *     into one path, and no form is printed at two places. A form names a párrafo (`, párrafo segundo,`, LexPin's
 *     `sub`) at the six places where two or more párrafos each print a list from a) (four of the Ley del IVA, two of
 *     the RIVA) and in RIVA art. 20, whose first apartado has no number.
 *   - OBT-ES-3-09: the list-item pattern takes the 45 items of LIVA art. 91, and every form it takes is one the law prints.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { parseLegalRef } from '@lexpin-standard/lexpin';
import { esPathOfArticle } from '../lawEntryRefEs.js';
import esAnnex from '../data/es-annex-v0.json' with { type: 'json' };

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FORMS = JSON.parse(fs.readFileSync(path.join(HERE, 'data/es-article-forms.json'), 'utf8')) as Record<string, string | string[]>;
const ACTS = Object.entries(FORMS).filter((e): e is [string, string[]] => Array.isArray(e[1]));
const ARTICLE = new RegExp(esAnnex.national_article_pattern, 'u');
const LIST_ITEM = new RegExp(esAnnex.list_item_pattern, 'u');
const hasPrime = (form: string): boolean => form.includes("'");
/** LIVA 83.Dos.3.ª i. and ii.: a level the form of OBT-ES-3-08 has no label for. */
const isRoman = (form: string): boolean => / [ivx]+\.$/u.test(form);
const outsideForm = (form: string): boolean => hasPrime(form) || isRoman(form);
const pathText = (form: string): string => (esPathOfArticle('ES-LIVA', form) ?? []).map((s) => `${s.kind}_${s.label}`).join('/');

describe('Annex ES on every printed form of the Ley del IVA, the RIVA and the invoicing regulation', () => {
  it('the list holds 2,924 places: 120 below a letra marked with a prime, and two Roman numbers', () => {
    const all = ACTS.flatMap(([, forms]) => forms);
    expect(all).toHaveLength(2924);
    expect(all.filter(hasPrime)).toHaveLength(120);
    expect(all.filter(isRoman)).toEqual(['83.Dos.3.ª i.', '83.Dos.3.ª ii.']);
  });

  it('OBT-ES-3-08: the article pattern takes every place in its form and refuses every place outside it', () => {
    for (const [act, forms] of ACTS) {
      expect(forms.filter((f) => !outsideForm(f) && !ARTICLE.test(f)), act).toEqual([]);
      expect(forms.filter((f) => outsideForm(f) && ARTICLE.test(f)), act).toEqual([]);
    }
  });

  it('OBT-ES-3-10: each form reads into a path that LexPin parses back unchanged, and no two forms of one act share a path', () => {
    for (const [act, forms] of ACTS) {
      const byPath = new Map<string, string>();
      for (const form of new Set(forms.filter((f) => !outsideForm(f)))) {
        const place = pathText(form);
        expect(place, form).not.toBe('');
        const parsed = parseLegalRef(`es:l.1992.37@2026-11-25/${place}`);
        expect(parsed.ok && parsed.ref.path.map((s) => `${s.kind}_${s.label}`).join('/'), form).toBe(place);
        expect(byPath.get(place), `${act}: ${form} and ${byPath.get(place)} read into ${place}`).toBeUndefined();
        byPath.set(place, form);
      }
    }
  });

  it('OBT-ES-3-10: no form is printed at two places', () => {
    const repeated = ACTS.flatMap(([act, forms]) => forms.filter((f, k) => forms.indexOf(f) !== k).map((f) => `${act} ${f}`));
    expect(repeated).toEqual([]);
  });

  it('OBT-ES-3-10: a form names a párrafo exactly at the places where the LexPin path has a `sub` level, and reads into it', () => {
    const parrafos = ['primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo'];
    const named: Record<string, string[]> = {};
    for (const [act, forms] of ACTS) {
      for (const form of forms) {
        const m = /^(.*?), párrafo (\p{L}+), /u.exec(form);
        if (m === null) {
          expect(pathText(form), form).not.toMatch(/(^|\/)sub_/u);
          continue;
        }
        const words = (named[`${act} ${m[1]}`] ??= []);
        if (!words.includes(m[2]!)) words.push(m[2]!);
        expect(pathText(form), form).toContain(`sub_${parrafos.indexOf(m[2]!) + 1}/`);
      }
    }
    // The párrafos as LexPin counts them: the one with the place's label is the first, and a letra is none.
    expect(named).toEqual({
      'ES-LIVA 13.2.ª': ['segundo', 'tercero'],
      'ES-LIVA 20.Uno.22.º B) 2.º': ['segundo', 'tercero'],
      'ES-LIVA 48.Uno.2.º': ['primero', 'segundo'],
      'ES-LIVA 79.Cinco': ['segundo', 'tercero', 'quinto'],
      'ES-RIVA 20': ['primero'],
      'ES-RIVA 26 bis.Dos.2': ['segundo', 'cuarto', 'quinto'],
      'ES-RIVA 28.1.2.º': ['segundo', 'tercero'],
    });
  });

  it('OBT-ES-3-09: the list-item pattern takes the 45 items of art. 91, and every form it takes is one the law prints', () => {
    const liva = new Set(FORMS['ES-LIVA'] as string[]);
    expect([...liva].filter((f) => LIST_ITEM.test(f))).toHaveLength(45);
    // Every form of the shape `91.<apartado>.<n>[.<número>.º][ <letra>)]` the pattern takes is printed by the law.
    const taken = new Set<string>();
    for (const apartado of ['Uno', 'Dos', 'Tres', 'Cuatro']) {
      for (let n = 1; n <= 9; n += 1) {
        for (const numero of ['', ...Array.from({ length: 20 }, (_, i) => `.${i + 1}.º`)]) {
          for (const letra of ['', ...'abcdefghijklmnñopqrstuvwxyz'.split('').map((l) => ` ${l})`)]) {
            const form = `91.${apartado}.${n}${numero}${numero === '' ? '' : letra}`;
            if (LIST_ITEM.test(form)) taken.add(form);
          }
        }
      }
    }
    expect([...taken].filter((f) => !liva.has(f))).toEqual([]);
    expect(taken.size).toBe(45);
  });
});
