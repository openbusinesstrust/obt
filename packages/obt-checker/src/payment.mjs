// EXPERIMENTAL (OBT Part 11): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// The payment note (Part 11 clause 7.3, version 1, draft): the signed word of one side of a deal on money of the
// deal. `sent`, by the side that sent the money, or `taken`, by the side that took it. It states; it proves no
// payment (7-23). It is not a step: it opens and closes no step, and makes and ends no agreement (7-21).
//   header   {"alg":"ES256","typ":"obt-payment+jwt"}
//   payload  {"obt":{...}}: `obt` holds exactly the members of the table of 7.3 (every member is OBT's own: Part 0,
//            the naming rule; obtClaim.mjs). This file reads them from one flat object, and `payload` of a result
//            is that object:
//     said        `sent` or `taken`
//     back        `true` (the money went from the seller to the buyer: a refund), or absent
//     agreement   the step digest of the step that made the agreement that the money is for
//     means       `card`, `bank_transfer`, `direct_debit` or `token`
//     amount, currency   for every means but `token`: Money (5.1-05) and its currency (5.3-13)
//     asset, units       for `token`: the asset as 5.3-20 writes it, and the number of its smallest units: a whole
//                        number from 1, a text of 1 to 78 digits with no leading zero
//     withheld    only in a `sent` note with `amount` and no `back`: the money withheld for a tax, as Money
//     rail_ref    the rail's own reference of the payment: 1 to 128 characters
//     refund_to   only in a `sent` note for a `token` payment with no `back`: an account, as 5.3-20 writes a `pay_to`
//     at          a NumericDate, 0 to 253402300799
//     from, to    the key digests of the side that signs and of the other side; not equal
//     permit      exactly when a permit's key signs it
//
// checkPayment(note, options):
//   signer      a Business Key:  { keyDigest, publicKey }
//               an Agent Permit: { permitDigest, publicKey, subId, acts }. A permit's key signs a `sent` note only
//               when its acts hold `pay` (Part 2: "start a payment for the business"), and a `taken` note only
//               when they hold `got` (7-22). The holder key always may.
//   agreements  the agreements that the checker's record holds: [{ step, seller, buyer }], `step` the step digest
//               of the step that made the agreement, `seller` and `buyer` the key digests of its two sides. The note
//               passes when one of them has the note's `agreement` and the note's `from` is the side that the table
//               of 7.3 gives the note to: the buyer for `sent` and the seller for `taken`, and with `back` the other
//               way (7-23). An agreement between the two sides whose note is signed by the other side than the
//               one it is given to: `wrong_side`. Leave it out for a third party that holds no record: the row is
//               named in `notChecked`.
//   sameBusiness  groups of key digests that the checker's own record names as ONE business (8.7-06), as
//               matchInvoice takes them: a side that renewed its key is still that side.
// The order of the check: the form (7-21), the signer (7-22), the agreement and the side (7-23).
// The answer: { ok: true, code: 'ok', payload, complete, notChecked } or { ok: false, code, rule, detail }.
// It reads no rail, and it holds no amount to the agreed terms (7-23).
import { stepFormHolds, accountOnChainOf } from '../rules/step-rules.mjs';
import { readNote, noteClaimsFault, signerFails, GOT_ACT } from './got.mjs';
import { subtleOf } from './webCrypto.mjs';

export const PAYMENT_TYP = 'obt-payment+jwt';
/**
 * Each code with the row of Part 11 clause 7.3 it comes from; `ok` has none. The codes are those of a got note for its
 * form and its signer, and `no_agreement`.
 */
export const PAYMENT_CODES = Object.freeze({
  ok: null,
  not_compact: '7-21', bad_base64url: '7-21', not_json: '7-21', bad_header: '7-21', bad_payload: '7-21',
  no_key: '7-22', wrong_key: '7-22', no_permit: '7-22', wrong_permit: '7-22', permit_of_another: '7-22', act_not_permitted: '7-22', bad_signature: '7-22',
  no_agreement: '7-23', wrong_side: '7-23',
});
/** The act that lets a permit's key sign a `sent` payment note (Part 2 act 11, `pay`). A `taken` note takes the act `got`. */
export const PAY_ACT = 'pay';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isDate = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 253402300799;
const MEANS = Object.freeze(['card', 'bank_transfer', 'direct_debit', 'token']);
/** The number of an asset's smallest units: a whole number from 1, 1 to 78 digits, no leading zero. */
const UNITS = /^[1-9][0-9]{0,77}$/u;
/**
 * The rail's own reference: 1 to 128 characters, none of them a control character (a line end in it would split a
 * line of a log). The reader of the note (parseIJson) takes no lone surrogate and no noncharacter in any text.
 */
const RAIL_REF = /^[^\p{Cc}]{1,128}$/u;
const ALWAYS = Object.freeze(['said', 'agreement', 'means', 'rail_ref', 'at', 'from', 'to']);
const MAY = Object.freeze(['back', 'withheld', 'refund_to', 'permit']);

/** What breaks the form of a payment note's payload (7-21), as a text; or null. */
function formFault(p) {
  const token = p.means === 'token';
  const money = token ? ['asset', 'units'] : ['amount', 'currency'];
  const names = Object.keys(p);
  const unknown = names.find((n) => !ALWAYS.includes(n) && !MAY.includes(n) && !money.includes(n));
  if (unknown !== undefined) return MEANS.includes(p.means) ? 'a member that a payment note of this means does not have' : 'means is not card, bank_transfer, direct_debit or token';
  const missing = [...ALWAYS, ...money].find((n) => !Object.hasOwn(p, n));
  if (missing !== undefined) return `the member ${missing} is missing`;
  if (p.said !== 'sent' && p.said !== 'taken') return 'said is not sent or taken';
  if (Object.hasOwn(p, 'back') && p.back !== true) return 'back is true, or it is absent';
  if (!stepFormHolds('digest', p.agreement)) return 'agreement is no step digest';
  if (!MEANS.includes(p.means)) return 'means is not card, bank_transfer, direct_debit or token';
  if (token) {
    if (!stepFormHolds('asset', p.asset)) return 'asset is not in the form of 5.3-20';
    if (typeof p.units !== 'string' || !UNITS.test(p.units)) return 'units is not a whole number from 1, written as 1 to 78 digits';
  } else {
    if (!stepFormHolds('money', p.amount)) return 'amount is no Money (5.1-05)';
    if (!stepFormHolds('currency', p.currency)) return 'currency is no currency of the list (5.3-13)';
  }
  // The buyer's own words in its `sent` note: neither is in a note of money that went back, or of money taken.
  const buyerSent = p.said === 'sent' && !Object.hasOwn(p, 'back');
  if (Object.hasOwn(p, 'withheld') && (!buyerSent || token || !stepFormHolds('money', p.withheld))) return 'withheld is Money in a sent note with amount and no back, and in no other note';
  if (Object.hasOwn(p, 'refund_to') && (!buyerSent || !token || !stepFormHolds('account', p.refund_to))) return 'refund_to is an account (5.3-20) in a sent note for a token payment with no back, and in no other note';
  // "as 5.3-20 writes a `pay_to`": on the chain that `asset` names.
  if (Object.hasOwn(p, 'refund_to') && !accountOnChainOf(p.asset, p.refund_to)) return 'refund_to is not on the chain of the asset (5.3-20)';
  if (typeof p.rail_ref !== 'string' || !RAIL_REF.test(p.rail_ref)) return 'rail_ref is not a text of 1 to 128 characters, with no control character';
  if (!isDate(p.at)) return 'at is no NumericDate';
  if (!stepFormHolds('keyDigest', p.from) || !stepFormHolds('keyDigest', p.to) || p.from === p.to) return 'from and to are two key digests, not equal';
  if (Object.hasOwn(p, 'permit') && !stepFormHolds('permitDigest', p.permit)) return 'permit is no permit digest';
  return null;
}

const isAgreement = (a) => isObject(a) && typeof a.step === 'string' && typeof a.seller === 'string' && typeof a.buyer === 'string';

export async function checkPayment(note, options = {}) {
  if (!isObject(options)) throw new TypeError('options is an object');
  const { signer, agreements, sameBusiness = [], subtle = subtleOf() } = options;
  // `includes(undefined)` finds a hole of a group: each list is read by index.
  if (!Array.isArray(sameBusiness) || ![...sameBusiness].every((g) => Array.isArray(g) && [...g].every((d) => typeof d === 'string'))) throw new TypeError('sameBusiness is a list of groups of key digests; or it is left out');
  // Each list is read by index ([...x]): `every` alone passes over a hole.
  if (agreements !== undefined && (!Array.isArray(agreements) || ![...agreements].every(isAgreement))) throw new TypeError('agreements is the list of the agreements that the record holds: { step, seller, buyer }, each a text; or it is left out');
  const fail = (code, detail) => ({ ok: false, code, rule: PAYMENT_CODES[code], detail });
  const r = readNote(note, fail);
  if (!r.ok) return r;
  const h = r.header;
  if (Object.keys(h).length !== 2 || h.alg !== 'ES256' || h.typ !== PAYMENT_TYP) return fail('bad_header', `the header is exactly alg ES256 and typ ${PAYMENT_TYP}`);
  const levels = noteClaimsFault(r, [], fail);
  if (levels !== null) return levels;
  const p = r.payload;
  const fault = formFault(p);
  if (fault !== null) return fail('bad_payload', fault);

  // ---- the key that signed: as a got note (7-22) ----
  const unsigned = await signerFails(p, signer, r, subtle, fail, p.said === 'sent' ? PAY_ACT : GOT_ACT);
  if (unsigned !== null) return unsigned;

  // ---- the agreement that the money is for: one that the record holds between the two sides (7-23) ----
  // The table of 7.3 says who signs which note: the money of the deal is the buyer's, and with `back` it is the
  // seller's (a refund). The side whose money moved says `sent`, the other side `taken`.
  const payer = p.back === true ? 'seller' : 'buyer'; const taker = payer === 'seller' ? 'buyer' : 'seller';
  const [fromSide, toSide] = p.said === 'sent' ? [payer, taker] : [taker, payer];
  /** Is the key `digest` the side `key` of an agreement: that key, or another key of the same business (8.7-06)? */
  const isSide = (key, digest) => key === digest || [...sameBusiness].some((g) => g.includes(key) && g.includes(digest));
  const notChecked = [];
  if (agreements === undefined) notChecked.push('agreement');
  else {
    // The agreements with this step digest between the two sides of the note, whoever is which.
    const between = [...agreements].filter((a) => a.step === p.agreement && ((isSide(a.seller, p.from) && isSide(a.buyer, p.to)) || (isSide(a.buyer, p.from) && isSide(a.seller, p.to))));
    if (between.length === 0) return fail('no_agreement', 'the record holds no agreement with this step digest between the two sides of the note');
    if (!between.some((a) => isSide(a[fromSide], p.from) && isSide(a[toSide], p.to))) return fail('wrong_side', `a note that says ${p.said}${p.back === true ? ' with back' : ''} is the ${fromSide}'s, and the ${toSide} signed this one`);
  }
  return { ok: true, code: 'ok', payload: p, complete: notChecked.length === 0, notChecked };
}
