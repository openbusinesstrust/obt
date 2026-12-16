/**
 * SPAIN'S FORM OF A PLACE, FOR THE CHECK OF A `law` ENTRY'S OPTIONAL LEGAL REFERENCE (OBT Part 7, Annex ES,
 * OBT-ES-3-10; Part 10 OBT-REF-7-03 and 7-04).
 *
 * A Spanish `article` is written in the one form of OBT-ES-3-08 (`84.Uno.2.º a)`, `24.2 a)`, `163 duovicies.Uno.c)`).
 * Its path is read from it, level by level, by the kinds of LexPin's Table 1 (LEXPIN-4-11) and LexPin's label rule
 * (LEXPIN-4-12, Annex A):
 *   - the article: `art`, its number and its Latin insertion (`20 bis` is `art_20-bis`);
 *   - the first level under the article, printed as a word (`Uno`, `Primero`) or as a number with no ordinal mark
 *     (`2` in `24.2`): an apartado, `par` (`par_uno`, `par_2`);
 *   - every other level: a número (`2.º`, `1.ª`, `2.º bis`, and a number under an apartado, the `2` of `91.Uno.2`), a
 *     word under a número (`Primero` in `22.Uno.3.º.Primero`) or a letra (`a)`, `ñ)`, `A)`): `pnt`;
 *   - a párrafo, `sub`, where the form writes `, párrafo <ordinal word>,` before a level (LEXPIN-4-14): its count, from
 *     `primero` (`sub_1`). The form writes it exactly where the LexPin path has a `sub` level: before a letra in a place
 *     where two or more párrafos each print a list from a), and before a número of an article whose first apartado
 *     has no number (RIVA art. 20).
 * So `84.Uno.2.º a)` is `art_84/par_uno/pnt_2/pnt_a`, LexPin's own example for Spain, and `79.Cinco, párrafo quinto,
 * a)` is `art_79/par_cinco/sub_5/pnt_a`.
 *
 * WHY THIS FORM READS AND DOES NOT WRITE. Portugal's form writes a path into its `article` (`lawEntryRefPt.ts`). Spain's
 * cannot: the law prints a número as `2` (`91.Uno.2`, «número 2 del apartado uno del artículo 91») or as `13.º`
 * (`20.Uno.13.º`), and the path keeps only the label `2` or `13`. So the check reads the `article` into its path and
 * holds that path equal to the reference's (OBT-REF-7-04).
 *
 * A disposición adicional of the Ley del IVA is `dsp`, labelled by its series word and its ordinal (LEXPIN-4-12:
 * `dsp_adicional-sexta`), and its levels are read as an article's: `disposición adicional sexta.2.º` is
 * `dsp_adicional-sexta/pnt_2`, `disposición adicional primera.1` is `dsp_adicional-primera/par_1`.
 *
 * Each of the 2,802 places of OBT-ES-3-08 (every article and level of the Ley del IVA, the RIVA and the invoicing
 * regulation in force on 4 December 2026 or from 1 January 2027, and every disposición adicional of the Ley del IVA
 * and its levels, listed in `__tests__/data/es-article-forms.json`) reads into a path that
 * LexPin's parser takes back unchanged, and no two forms of one act read into one path (`esArticleForms.test.ts`).
 */
import { legalRefLabel, type LegalRefSegment } from '@lexpin-standard/lexpin';
import type { NationalLawRefForm } from './lawEntryRef.js';
import esAnnexJson from './data/es-annex-v0.json' with { type: 'json' };

/** The act key of each act code of Annex A (LexPin, LEXPIN-5-05 and 5-07). */
export const ES_ACT_KEYS: Readonly<Record<string, string>> = Object.freeze({
  'ES-LIVA': 'es:l.1992.37',
  // The Reglamento that Real Decreto 1624/1992 approves and prints: an act of its own (LexPin LEXPIN-5-07).
  'ES-RIVA': 'es:riva',
  'ES-RD-1624-1992': 'es:rd.1992.1624',
});

/** The one written form of a Spanish article (OBT-ES-3-08): the annex data's pattern decides which forms exist. */
const ARTICLE = new RegExp(esAnnexJson.national_article_pattern, 'u');
/** A disposición adicional in the form of OBT-ES-3-08 (`disposición adicional sexta`, `disposición adicional sexta.2.º`). */
export const ES_DISPOSICION = /^disposición adicional [a-zé]+(?=[.,]|$)/u;
/** The article and its Latin insertion; the pattern above has already checked the insertion's word. */
const HEAD = /^[1-9][0-9]{0,2}(?: [a-z]+)?(?=[.,]|$)/u;
/** The ordinal words of a párrafo, from `primero` (`sub_1`): the same words as the annex's pattern. */
const PARRAFOS = ['primero', 'segundo', 'tercero', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo', 'noveno', 'décimo'];
/**
 * One level after a point, a space or a párrafo (`, párrafo segundo, `): a word, a number with its ordinal mark (and
 * `bis`), or a letra.
 */
const LEVEL = new RegExp(
  `(?:[. ]|, párrafo (${PARRAFOS.join('|')}), )(?:([A-Z][a-zé]+)|([1-9][0-9]{0,2})(\\.[ºª](?: bis)?)?|((?:[a-zñ]|[A-Z])\\)))(?=[. ,]|$)`,
  'uy',
);

/** The path a Spanish `article` names, read from it; null for a text not in the one form. */
export function esPathOfArticle(_actCode: string, article: string): readonly LegalRefSegment[] | null {
  if (!ARTICLE.test(article)) return null;
  const dsp = ES_DISPOSICION.exec(article);
  const head = dsp ?? HEAD.exec(article);
  // A disposición's label is its series word and its ordinal, without the word «disposición» (`adicional-sexta`).
  const headLabel = head === null ? null : legalRefLabel(dsp === null ? head[0] : head[0].slice('disposición '.length));
  if (head === null || headLabel === null) return null;
  const path: LegalRefSegment[] = [{ kind: dsp === null ? 'art' : 'dsp', label: headLabel }];
  LEVEL.lastIndex = head[0].length;
  while (LEVEL.lastIndex < article.length) {
    const m = LEVEL.exec(article);
    if (m === null) return null;
    if (m[1] !== undefined) path.push({ kind: 'sub', label: String(PARRAFOS.indexOf(m[1]) + 1) });
    const label = legalRefLabel(m[2] ?? m[5] ?? `${m[3]}${m[4] ?? ''}`);
    if (label === null) return null;
    const apartado = path.length === 1 && (m[2] !== undefined || (m[3] !== undefined && m[4] === undefined));
    path.push({ kind: apartado ? 'par' : 'pnt', label });
  }
  return path;
}

export const ES_LAW_REF_FORM: NationalLawRefForm = Object.freeze({ actKeys: ES_ACT_KEYS, pathOfArticle: esPathOfArticle });
