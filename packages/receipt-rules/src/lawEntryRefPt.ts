/**
 * PORTUGAL'S SIDE OF THE CHECK OF A `law` ENTRY'S REFERENCE (`lawEntryRef.ts`): the act key of each act code, and a
 * place of an act in the written form of the Portugal annex (OBT Part 7, OBT-PT-3-10: `18.º n.º 1 c)`,
 * `58.º-A n.º 1`, `Lista I verba 2.27`, `Lista I verba 2.5 a)`).
 *
 * THE ACT KEYS are the third column of the annex's table of national acts (`obt-part7-pt-annex.md`, Annex A). A test
 * holds this table equal to that one, row for row, and to the act codes of `data/pt-annex-v0.json` (a row whose key is
 * "none yet" has no entry here).
 *
 * THE WRITTEN FORM is the annex's rule, written here with no VAT engine behind it (a public checker carries none).
 * The first issuer's tests hold it equal to what its VAT engine's own renderer writes, for every provision the engine
 * can cite and for every form of path.
 *
 * Pure: no file, no register, no engine.
 */
import type { LegalRefSegment } from '@lexpin-standard/lexpin';
import type { NationalLawRefForm } from './lawEntryRef.js';

export const PT_ACT_KEYS: Readonly<Record<string, string>> = Object.freeze({
  'PT-CIVA': 'pt:civa',
  'PT-RITI': 'pt:riti',
  'PT-CIRS': 'pt:cirs',
  'PT-EBF': 'pt:ebf',
  'PT-DL-198-1990': 'pt:dl.1990.198',
  'PT-DL-346-1985': 'pt:dl.1985.346',
  'PT-DL-221-1985': 'pt:dl.1985.221',
  'PT-DL-199-1996': 'pt:dl.1996.199',
  'PT-DL-21-2007': 'pt:dl.2007.21',
  // The regime that Decreto-Lei n.º 21/2007 approves in its annex: an act of its own (LexPin LEXPIN-5-07).
  'PT-RENUNCIA': 'pt:renuncia',
  'PT-DL-362-1999': 'pt:dl.1999.362',
  'PT-DL-19-2017': 'pt:dl.2017.19',
  'PT-DL-97-2026': 'pt:dl.2026.97',
  'PT-LEI-17-2023': 'pt:lei.2023.17',
  'PT-LEI-10-A-2022': 'pt:lei.2022.10-a',
  // The special regimes (OSS, IOSS) that Lei n.º 47/2020 approves in its Anexo I: an act of its own (LexPin LEXPIN-5-07).
  'PT-OSS': 'pt:oss',
  // PT-OURO (the gold regime that Decreto-Lei n.º 362/99 approves in its annex) has no key yet: its Annex A row says
  // "none yet", so a `law` entry that cites it has no `ref`.
});

/** The act whose annexes are the rate lists (the annex's `list_item_act`), and how a reference names such an annex. */
const RATE_LIST_ACT = 'PT-CIVA';
const RATE_LIST_ANNEX = 'lista-';

const ARTICLE = /^([1-9][0-9]*)(?:-([a-z]))?$/;
const NUMBER = /^[1-9][0-9]*$/;
const LETTERS = /^[a-z]+$/;
const ROMAN = /^[ivxlc]+$/;
const LIST_ITEM = /^[0-9]+(?:\.[0-9]+)*$/;

/**
 * `art_18/par_1/pnt_c` is `18.º n.º 1 c)`; `art_58-a/par_1` is `58.º-A n.º 1`; `art_9/pnt_a/pnt_i` is `9.º a) i)`;
 * `anx_lista-i/pnt_2.5/pnt_a` (the CIVA only) is `Lista I verba 2.5 a)`. Null for any other path.
 */
export function ptArticleOfPath(actCode: string, path: readonly LegalRefSegment[]): string | null {
  if (path.some((s) => s.to !== undefined)) return null;
  const [first, ...rest] = path;
  if (first === undefined) return null;

  if (first.kind === 'anx') {
    if (actCode !== RATE_LIST_ACT || !first.label.startsWith(RATE_LIST_ANNEX)) return null;
    const list = first.label.slice(RATE_LIST_ANNEX.length);
    const [item, point, ...more] = rest;
    if (!ROMAN.test(list) || item?.kind !== 'pnt' || !LIST_ITEM.test(item.label) || more.length > 0) return null;
    if (point !== undefined && (point.kind !== 'pnt' || !LETTERS.test(point.label))) return null;
    return `Lista ${list.toUpperCase()} verba ${item.label}${point !== undefined ? ` ${point.label})` : ''}`;
  }

  if (first.kind !== 'art') return null;
  const m = ARTICLE.exec(first.label);
  if (!m) return null;
  const number = rest[0]?.kind === 'par' ? rest.shift() : undefined;
  const point = rest[0]?.kind === 'pnt' ? rest.shift() : undefined;
  const subPoint = rest[0]?.kind === 'pnt' ? rest.shift() : undefined;
  if (rest.length > 0) return null;
  if (number !== undefined && !NUMBER.test(number.label)) return null;
  if (point !== undefined && !LETTERS.test(point.label)) return null;
  if (subPoint !== undefined && (point === undefined || !ROMAN.test(subPoint.label))) return null;
  return `${m[1]}.º${m[2] !== undefined ? `-${m[2].toUpperCase()}` : ''}`
    + (number !== undefined ? ` n.º ${number.label}` : '')
    + (point !== undefined ? ` ${point.label})` : '')
    + (subPoint !== undefined ? ` ${subPoint.label})` : '');
}

export const PT_LAW_REF_FORM: NationalLawRefForm = Object.freeze({ actKeys: PT_ACT_KEYS, articleOfPath: ptArticleOfPath });
