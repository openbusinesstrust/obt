/**
 * GERMANY'S FORM OF A PLACE, FOR THE CHECK OF A `law` ENTRY'S OPTIONAL LEGAL REFERENCE (OBT Part 7, Annex DE,
 * OBT-DE-3-10; Part 10 OBT-REF-7-03 and 7-04).
 *
 * A German `article` is written in the one form of OBT-DE-3-08, the short form the tax offices' own texts use, with no
 * `§` and no act: `3a Abs. 2`, `4 Nr. 1 Buchst. a`, `3a Abs. 4 Satz 2 Nr. 3`, `Anlage 2 Nr. 32`. Its path is read from
 * it, level by level, by the kinds of LexPin's Table 1 (LEXPIN-4-11) and LexPin's label rule (LEXPIN-4-12):
 *   - the Paragraph: `art`, its number and its letter (`3a` is `art_3a`);
 *   - `Abs.` (Absatz): `par`;
 *   - `Satz`: `snt`;
 *   - `Nr.` (Nummer), `Buchst.` (Buchstabe) and `Doppelbuchst.` (Doppelbuchstabe): `pnt`;
 *   - an Anlage: `anx`, its number; and a row of an Anlage `pnt`, as a part under a § is: its laufende Nummer (the
 *     «Lfd. Nr.» the Anlage prints), then a Buchstabe and a Doppelbuchstabe, as LexPin's register for Germany keys
 *     the rows.
 * So `3a Abs. 3 Nr. 3a Buchst. b` is `art_3a/par_3/pnt_3a/pnt_b`, `4 Nr. 1 Buchst. a` is `art_4/pnt_1/pnt_a` (§ 4 has
 * no Absatz), and `Anlage 2 Nr. 54 Buchst. c Doppelbuchst. bb` is `anx_2/pnt_54/pnt_c/pnt_bb`.
 *
 * WHY THIS FORM READS AND DOES NOT WRITE. A path keeps a level's kind and label, not its word: `Nr.`, `Buchst.` and
 * `Doppelbuchst.` are all `pnt`. So the check reads the `article` into its path and holds that path equal to the
 * reference's (OBT-REF-7-04), as Spain's form does (`lawEntryRefEs.ts`).
 */
import { legalRefLabel, type LegalRefSegment } from '@lexpin-standard/lexpin';
import type { NationalLawRefForm } from './lawEntryRef.js';
import deAnnexJson from './data/de-annex-v0.json' with { type: 'json' };

/** The act key of each act code of Annex A (LexPin, LEXPIN-5-05 and 5-07). */
export const DE_ACT_KEYS: Readonly<Record<string, string>> = Object.freeze({
  'DE-USTG': 'de:ustg',
});

/** The one written form of a German article (OBT-DE-3-08): the annex data's pattern decides which forms exist. */
const ARTICLE = new RegExp(deAnnexJson.national_article_pattern, 'u');
/** An Anlage and its number; its rows follow as levels (`Nr.`, `Buchst.`, `Doppelbuchst.`), each `pnt`. */
const ANLAGE = /^Anlage ([1-5])(?= |$)/u;
/** The Paragraph and its letter. */
const HEAD = /^[1-9][0-9]{0,2}[a-z]?(?= |$)/u;
/** One level after a space: its word, then its number or letter. */
const LEVEL = / (Abs\.|Satz|Nr\.|Buchst\.|Doppelbuchst\.) ([1-9][0-9]?[a-z]?|[a-z]{1,2})(?= |$)/uy;
const KIND: Readonly<Record<string, LegalRefSegment['kind']>> = {
  'Abs.': 'par',
  Satz: 'snt',
  'Nr.': 'pnt',
  'Buchst.': 'pnt',
  'Doppelbuchst.': 'pnt',
};

/** The path a German `article` names, read from it; null for a text not in the one form. */
export function dePathOfArticle(_actCode: string, article: string): readonly LegalRefSegment[] | null {
  if (!ARTICLE.test(article)) return null;
  const anlage = ANLAGE.exec(article);
  const head = anlage ?? HEAD.exec(article);
  if (head === null) return null;
  const headLabel = legalRefLabel(anlage === null ? head[0] : anlage[1]);
  if (headLabel === null) return null;
  const path: LegalRefSegment[] = [{ kind: anlage === null ? 'art' : 'anx', label: headLabel }];
  LEVEL.lastIndex = head[0].length;
  while (LEVEL.lastIndex < article.length) {
    const m = LEVEL.exec(article);
    if (m === null) return null;
    const label = legalRefLabel(m[2]);
    if (label === null) return null;
    path.push({ kind: KIND[m[1]], label });
  }
  return path;
}

export const DE_LAW_REF_FORM: NationalLawRefForm = Object.freeze({ actKeys: DE_ACT_KEYS, pathOfArticle: dePathOfArticle });
