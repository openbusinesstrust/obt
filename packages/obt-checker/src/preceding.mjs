// EXPERIMENTAL: a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// A note and the document it corrects (OBT Part 6 OBT-CHK-5.4-01; Part 3 OBT-RCP-5.3-14). A checker that holds the
// receipt of a credit or debit note, and the receipt at an `address` that one of the note's `preceding` entries
// gives, may check the two together: that entry's `number` and `issue_date` are the other receipt's
// `document.number` and `document.issue_date`.
//
// checkPreceding(note, preceding):
//   note        the claims of the note's receipt, as the checker read them after its own check of that receipt
//   preceding   the claims of the other receipt, the same way. Its own address is its `document.address` (5.3-13).
// The answer:
//   { ok: true, code: 'ok', entry: { number, issue_date, address } }   the entry of the note that names the receipt
//   { ok: false, code: 'preceding_absent', detail }     no entry of the note's `preceding` gives that address
//   { ok: false, code: 'preceding_mismatch', detail }   an entry gives it, with another number or another issue date
// It checks no seal, no status and no time: "The check of each receipt by itself does not move" (5.4-01). A receipt
// whose status is `corrected` is `do_not_rely` by itself (5.4-02): a relying party reads it with the note's receipt,
// as here, before it relies on its amounts or its VAT.
// Two claims objects come from two receipts, from outside: a member that is missing or in another form gives an
// answer, never a throw. Only an argument that is no object, or one that is a payload as signed (it holds `obt`), is
// the caller's own error.

import { notAsSigned } from './obtClaim.mjs';

export const PRECEDING_CODES = Object.freeze(['ok', 'preceding_absent', 'preceding_mismatch']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fail = (code, detail) => ({ ok: false, code, detail });

export function checkPreceding(note, preceding) {
  if (!isObject(note) || !isObject(preceding)) throw new TypeError('note and preceding are the claims of two receipts: two objects');
  // The flat objects that the receipt check answers, not two payloads as signed.
  notAsSigned(note, 'note'); notAsSigned(preceding, 'preceding');
  const doc = isObject(preceding.document) ? preceding.document : {};
  const address = doc.address;
  // A receipt has its address (5.3-13). One that shows none is named by no entry.
  if (typeof address !== 'string' || address === '') return fail('preceding_absent', 'the other receipt shows no address: no entry of the note can name it');
  const list = isObject(note.document) && Array.isArray(note.document.preceding) ? [...note.document.preceding] : [];
  const named = list.filter((e) => isObject(e) && e.address === address);
  if (named.length === 0) return fail('preceding_absent', 'no entry of the note\'s `preceding` gives the address of the other receipt');
  // Each entry that gives the address states that document: every one of them holds.
  // A number and a date are texts that are not empty: a value that is none matches nothing, the same value included.
  const text = (v) => typeof v === 'string' && v !== '';
  const same = (e) => text(e.number) && e.number === doc.number && text(e.issue_date) && e.issue_date === doc.issue_date;
  if (!named.every(same)) return fail('preceding_mismatch', 'an entry of the note\'s `preceding` gives the address of the other receipt, with another number or another issue date than that receipt\'s document');
  const e = named[0];
  return { ok: true, code: 'ok', entry: { number: e.number, issue_date: e.issue_date, address: e.address } };
}
