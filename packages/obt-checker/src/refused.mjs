// EXPERIMENTAL (OBT Part 11 clause 7.2): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// The refusal note: the receiver's signed word that it refused one step, with the code it refused it for, and when
// the step arrived.
//   header   {"alg":"ES256","typ":"obt-refused+jwt"}
//   payload  {"refused":"sha256:<step digest>","code":"<a code of clause 9, or not_taken>","at":<NumericDate>,
//             "from":"<the step's to>","to":"<the step's from>"}   and "permit" exactly when a permit's key signs it
// It is no step, and it ends no deal: a `decline` does (8.3-05). What it changes is OBT-TRM-7-19: a step that its
// receiver refused with a code whose word is `final` made no agreement and makes none later, and a got note of that
// step by the same receiver does not count beside it. deal.mjs and replay.mjs hold that rule; this file is the check
// of the note alone.
//
// checkRefused(note, options): the options of checkGot (got.mjs): `step`, `signer`, and `sentAt` with `answeredAt`
// (leave both out for a third party). The check is the check of a got note (7-18: "as 7-12 says for a got note, with
// `refused` in the place of `got`"), by the same function, and one row more: `code` is a code of the table of clause 9
// or `not_taken` (Part 4 OBT-PRS-6-09), else `bad_code`. That row is read right after the form: it needs nothing that
// the checker holds.
// A note that passes: { ok: true, code: 'ok', refused, at, stepCode, word, complete, notChecked }
//   stepCode   the code the receiver refused the step for (the note's `code`)
//   word       that code's word (Part 11 9-12, Part 4 OBT-PRS-6-06): 'final' or 'again'
// A refusal of the note: { ok: false, code, rule, detail }. `rule` is the row of Part 11 the code comes from.
import { checkNote, noteFormOf, GOT_CODES } from './got.mjs';
import { STEP_CODES, againOrFinal } from './step.mjs';

export const REFUSED_TYP = 'obt-refused+jwt';
/** A step of a version or a kind that a door does not take (Part 4 OBT-PRS-6-09): no code of clause 9, and a refusal note may carry it. */
export const NOT_TAKEN = 'not_taken';
/** Each code with the row it comes from: those of a got note (clause 7.1), by the same rows, and `bad_code` (7-18). */
export const REFUSED_CODES = Object.freeze({ ...GOT_CODES, bad_code: '7-18' });

/** Is `code` a code that a refusal note may carry (7-18)? A code of a refusal of clause 9 (`ok` is none), or `not_taken`. */
export const isRefusalCode = (code) => typeof code === 'string' && (code === NOT_TAKEN || (code !== 'ok' && Object.hasOwn(STEP_CODES, code)));
/** The word of a code that a refusal note may carry: 'again' or 'final' (9-12). `not_taken` is final: the door takes no such step. */
export function refusalWordOf(code) {
  if (!isRefusalCode(code)) throw new TypeError('refusalWordOf takes a code that a refusal note may carry (7-18)');
  return code === NOT_TAKEN ? 'final' : againOrFinal(code);
}

const REFUSED_FORM = Object.freeze({
  typ: REFUSED_TYP, member: 'refused', more: ['code'], codes: REFUSED_CODES,
  // The detail names no text that the note chose.
  also: (p, fail) => (isRefusalCode(p.code) ? null : fail('bad_code', 'the code is no code of Part 11 clause 9, and not not_taken (7-18)')),
  says: (p) => ({ stepCode: p.code, word: refusalWordOf(p.code) }),
});

export const checkRefused = (note, options = {}) => checkNote(note, options, REFUSED_FORM);
/** The form of a refusal note, alone (7-09, and its code, 7-18): no step, no hash, no signature. See noteFormOf of got.mjs. */
export const refusedFormOf = (note) => noteFormOf(note, REFUSED_FORM);
