/**
 * FRANCE'S FORM OF A PLACE, FOR THE CHECK OF A `law` ENTRY'S OPTIONAL LEGAL REFERENCE (OBT Part 7, Annex FR,
 * OBT-FR-3-10; Part 10 OBT-REF-7-03 and 7-04).
 *
 * A French `article` is written in the one form of OBT-FR-3-08: the article as the code numbers it, then each level
 * under it as the code prints its mark, a closing full stop or bracket left out, each after a comma and a space
 * (`297, I, 1, 5°, b`; `278-0 bis, A, 1° bis`; `L. 213-150, 2°`). Its path is read from it, level by level, by the
 * kinds of LexPin's Table 1 (LEXPIN-4-11) and France's register ("An article's parts"):
 *   - the article: `art`, its label (`278-0 bis` is `art_278-0-bis`; a CIBS article loses the space after its part
 *     letter, `L. 215-5` is `art_l215-5`);
 *   - a level right under the article is a structure, `par` (`I`, `A`, `1`, the `a` of art. 279), unless it is a term:
 *     a number with `°` (`5°`, `1° bis`), a small letter of an article of `term_letter_articles` (Annex C: the `a)` of
 *     art. 296 ter, whose bracket the form leaves out), or a place of `term_places` (Annex C: the «i» of art. 279, which
 *     the code prints with no sign and the act that wrote it prints «i)»), `pnt`;
 *   - every level under another level: `pnt`.
 * So `297, I, 1, 5°, b` is `art_297/par_i/pnt_1/pnt_5/pnt_b`.
 *
 * A place of `places_without_path` (Annex C: the code prints its mark with no sign of its sort and no act that wrote it
 * gives one, as «1 ter» of art. 266) and every level under it read into no path: a reference names none, and the check
 * refuses a `ref` on it. A mark the code prints with no sign that the act which wrote it signs has the act's sort
 * (LexPin's register for France, «An article's parts»): «1» of art. 269 is a structure, «i» of art. 279 a term.
 *
 * WHY THIS FORM READS AND DOES NOT WRITE. The form drops the sign of a mark (the full stop of `a.`, the bracket of
 * `a)`), so it cannot be written from the path's label alone. The check reads the `article` into its path and holds
 * that path equal to the reference's (OBT-REF-7-04), as Spain's form does (`lawEntryRefEs.ts`).
 *
 * Each place of OBT-FR-3-08 (every article and level of the CGI's VAT articles in each of their 23 versions from
 * 1 January 2025 to 7 December 2026, and of the CIBS of 1 January 2027) reads into the path that LexPin's rule for
 * France gives it, and no two forms of one act read into one path; the first issuer's tests hold each one.
 */
import { legalRefLabel, type LegalRefSegment } from '@lexpin-standard/lexpin';
import type { NationalLawRefForm } from './lawEntryRef.js';
import frAnnexJson from './data/fr-annex-v0.json' with { type: 'json' };

/** The act key of each act code of Annex A (LexPin, LEXPIN-5-05). */
export const FR_ACT_KEYS: Readonly<Record<string, string>> = Object.freeze({
  'FR-CGI': 'fr:cgi',
  'FR-CIBS': 'fr:cibs',
});

/** The one written form of a French article (OBT-FR-3-08): the annex data's pattern decides which forms exist. */
const ARTICLE = new RegExp(frAnnexJson.national_article_pattern, 'u');
/** A CIBS article: its part letter, a full stop and a space before its number (`L. 215-5`). */
const CIBS_HEAD = /^([LRDA])\. /u;
const TERM_LETTER = /^[a-z]{1,4}(?: |$)/u;
const termLetterArticles: Readonly<Record<string, readonly string[]>> = frAnnexJson.national.term_letter_articles;
const termPlaces: Readonly<Record<string, readonly string[]>> = frAnnexJson.national.term_places;
const placesWithoutPath: Readonly<Record<string, readonly string[]>> = frAnnexJson.national.places_without_path;

/** The path a French `article` names, read from it; null for a text not in the one form, or a place with no path. */
export function frPathOfArticle(actCode: string, article: string): readonly LegalRefSegment[] | null {
  if (!ARTICLE.test(article)) return null;
  if ((placesWithoutPath[actCode] ?? []).some((p) => article === p || article.startsWith(`${p}, `))) return null;
  const [head, ...levels] = article.split(', ');
  const headLabel = legalRefLabel(head.replace(CIBS_HEAD, '$1'));
  if (headLabel === null) return null;
  const path: LegalRefSegment[] = [{ kind: 'art', label: headLabel }];
  const termLetters = (termLetterArticles[actCode] ?? []).includes(head);
  for (const [i, level] of levels.entries()) {
    const label = legalRefLabel(level);
    if (label === null) return null;
    const term = level.includes('°') || (termLetters && TERM_LETTER.test(level))
      || (termPlaces[actCode] ?? []).includes([head, ...levels.slice(0, i + 1)].join(', '));
    path.push({ kind: i === 0 && !term ? 'par' : 'pnt', label });
  }
  return path;
}

export const FR_LAW_REF_FORM: NationalLawRefForm = Object.freeze({ actKeys: FR_ACT_KEYS, pathOfArticle: frPathOfArticle });
