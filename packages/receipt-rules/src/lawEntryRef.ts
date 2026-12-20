/**
 * AN OPTIONAL LEGAL REFERENCE BESIDE A RECEIPT'S `law` ENTRY: THE CHECK THAT READS NO TEXT.
 *
 * The legal reference string is its own part of the OBT specification, optional at first: an
 * engine may give the string beside each law entry, and if it gives one, it must pass the check. The part is OBT Part 10
 * (`spec/obt-part10-legal-references.md`); this file is its clause 7, rules OBT-REF-7-02 to
 * 7-06. The receipt's `law` entry keeps its frozen form (`act`, `article`, and `reading` / `consolidation` where they
 * apply). A `ref` beside it is a second spelling of the SAME provision, and `lawEntryRefProblem` says whether it is:
 * a sentence that names what is wrong, or null.
 *
 * THE RULES:
 *   7-02  The reference is well formed, and it names its edition.
 *   7-03  THE SAME ACT. An act of the EU legislator: the ELI its key gives (LexPin, LEXPIN-5-04) is the entry's `act`. A
 *         State's act: the act key its country annex gives for the entry's act code is the reference's act key.
 *   7-04  THE SAME PLACE. The path, written in the form Part 3 sets for an EU article (`54(1)`, `59c(1)(b)`,
 *         `Annex III(10)`) or the country annex sets for a national one (Portugal: `18.º n.º 1 c)`,
 *         `Lista I verba 2.27`), is the entry's `article`, to the character. Where an annex's form prints one level
 *         in more than one way, the annex reads `article` into its path instead, and that path is the reference's
 *         (Spain: `91.Uno.2` and `20.Uno.13.º` both end in a `pnt`, so a path has no one written form).
 *   7-05  The reference carries `!a-contrario` exactly when the entry's `reading` is `a_contrario`.
 *   7-06  Where the entry gives `consolidation`: it is the CELEX number of the reference's key and edition.
 *
 * NO TEXT, NO REGISTER, NO ENGINE. A public checker runs these rules in a browser and holds no law on disk, so this
 * file imports only the grammar of the string and the derivation of the official ids. It writes a place by the
 * specification's own forms; the first issuer's own tests hold those forms equal to what its renderers write for
 * every provision its engine can cite, and bundle this file for a browser.
 *
 * Whether the place EXISTS in the text of the edition (OBT-REF-7-07) needs the register and the law on disk: that check
 * is not in this package.
 */
import { celexOf, eliOf } from '@lexpin-standard/lexpin/eu-official-ids';
import { legalRefWork, parseLegalRef, type LegalRefSegment } from '@lexpin-standard/lexpin';
import { say } from './shownValue.js';

/** A `law` entry of the receipt, as far as this check reads it. */
export interface LawEntryWithRef {
  act: string;
  article: string;
  reading?: string;
  consolidation?: string;
}

/**
 * What a country annex gives this check (OBT Part 7; Portugal: `lawEntryRefPt.ts`, Spain: `lawEntryRefEs.ts`, Germany:
 * `lawEntryRefDe.ts`, France: `lawEntryRefFr.ts`): the act key of each national act code (LexPin, LEXPIN-5-05: `PT-CIVA`
 * is `pt:civa`), and one of two ways to hold a place to the entry's `article` (OBT-REF-7-04).
 */
export type NationalLawRefForm =
  | {
      actKeys: Readonly<Record<string, string>>;
      /** A place of the act in the written form the annex sets for `article`. Null when the path has no such form. */
      articleOfPath(actCode: string, path: readonly LegalRefSegment[]): string | null;
    }
  | {
      actKeys: Readonly<Record<string, string>>;
      /**
       * For a form that prints one level in more than one way: the place an `article` of the act names, read from it.
       * Null when the article names no place a reference can name.
       */
      pathOfArticle(actCode: string, article: string): readonly LegalRefSegment[] | null;
    };

const pathText = (path: readonly LegalRefSegment[]): string =>
  path.map((s) => `${s.kind}_${s.label}${s.to !== undefined ? `..${s.to}` : ''}`).join('/');

const EU_ARTICLE = /^[1-9][0-9]*[a-z]*$/;
const NUMBER = /^[1-9][0-9]*$/;
const LETTERS = /^[a-z]+$/;
const ROMAN = /^[ivxlc]+$/;

/**
 * A place of an act of the EU legislator in the form Part 3 writes an article (OBT-RCP-5.5-32 and 5.5-36): the
 * article with its letter, then its numbered paragraph and its lettered point in brackets (`44`, `54(1)`, `33(a)`,
 * `59c(1)(b)`); a point of an annex as `Annex III(10c)`. Null for any other path: a range, a recital, a title, a
 * deeper part than the form holds.
 */
export function euArticleOfPath(path: readonly LegalRefSegment[]): string | null {
  if (path.some((s) => s.to !== undefined)) return null;
  const [first, ...rest] = path;
  if (first === undefined) return null;
  if (first.kind === 'anx') {
    const [point, ...more] = rest;
    if (!ROMAN.test(first.label) || point?.kind !== 'pnt' || more.length > 0) return null;
    return say`Annex ${first.label.toUpperCase()}(${point.label})`;
  }
  if (first.kind !== 'art' || !EU_ARTICLE.test(first.label)) return null;
  const section = rest[0]?.kind === 'par' ? rest.shift() : undefined;
  const point = rest[0]?.kind === 'pnt' ? rest.shift() : undefined;
  if (rest.length > 0) return null;
  if (section !== undefined && !NUMBER.test(section.label)) return null;
  if (point !== undefined && !LETTERS.test(point.label)) return null;
  return say`${first.label}${section !== undefined ? `(${section.label})` : ''}${point !== undefined ? `(${point.label})` : ''}`;
}

export function lawEntryRefProblem(entry: LawEntryWithRef, ref: string, national: NationalLawRefForm): string | null {
  // 7-02
  const parsed = parseLegalRef(ref);
  // LexPin 0.2.0 refuses a reference with no edition when it parses it (`edition_needed`); 0.1.0, the public tag the
  // public OBT tree installs, lets one through. Both checks stay, with the same words, until that tag moves (the
  // error is read as a string: 0.1.0's list of errors has no `edition_needed`).
  if (!parsed.ok && String(parsed.error) === 'edition_needed') return say`the reference "${ref}" names no edition`;
  if (!parsed.ok) return say`the reference "${ref}" does not parse (${parsed.error} at "${parsed.at}")`;
  if (!parsed.ref.edition) return say`the reference "${ref}" names no edition`;
  const work = legalRefWork(parsed.ref);

  // 7-03, then the written form of 7-04
  let article: string | null;
  if (parsed.ref.jur === 'eu') {
    const eli = eliOf(work);
    if (eli === null) return say`the reference "${ref}" is no Directive, Regulation or Decision of the EU: its key gives no ELI`;
    if (entry.act !== eli) return say`the reference "${ref}" is the act ${eli}, and the entry's act is ${entry.act}`;
    article = euArticleOfPath(parsed.ref.path);
  } else {
    const key = Object.prototype.hasOwnProperty.call(national.actKeys, entry.act) ? national.actKeys[entry.act] : undefined;
    if (key === undefined) return say`the reference "${ref}" is a national act (${work}), and the entry's act ${entry.act} is no act code of the country annex`;
    if (key !== work) return say`the reference "${ref}" is the act ${work}, and the entry's act ${entry.act} is ${key}`;
    if ('pathOfArticle' in national) {
      const place = national.pathOfArticle(entry.act, entry.article);
      if (place === null) return say`the entry's article "${entry.article}" names no place that a reference can name`;
      if (pathText(place) !== pathText(parsed.ref.path)) return say`the reference "${ref}" names ${pathText(parsed.ref.path)}, and the entry's article "${entry.article}" is ${pathText(place)}`;
      article = entry.article;
    } else {
      article = national.articleOfPath(entry.act, parsed.ref.path);
    }
  }
  if (article === null) return say`the reference "${ref}" names a place the entry's article form cannot write`;
  if (article !== entry.article) return say`the reference "${ref}" is "${article}", and the entry's article is "${entry.article}"`;

  // 7-05
  const reading = parsed.ref.reading === 'a-contrario' ? 'a_contrario' : undefined;
  if (reading !== entry.reading) return say`the reference "${ref}" has the reading ${reading ?? 'none'}, and the entry's is ${entry.reading ?? 'none'}`;

  // 7-06
  if (entry.consolidation !== undefined) {
    const celex = celexOf(work, parsed.ref.edition);
    if (celex !== entry.consolidation) return say`the reference "${ref}" is the consolidation ${celex ?? 'of no CELEX number'}, and the entry's is ${entry.consolidation}`;
  }
  return null;
}
