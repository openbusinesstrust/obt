// EXPERIMENTAL (OBT Part 11): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// May the buyer's software send a bank transfer of a deal to the payee account of this invoice (OBT-TRM-8.3-07)?
// Version 0 asks one thing: the software checked the invoice's receipt (Part 3 clause 8.2). A receipt shows that the
// invoice is a real one of SOME business. This check adds: the invoice is of the
// deal's seller, it names this agreement, and it is in the agreement's currency. It reads no amount: see the end.
//
// matchInvoice(options):
//   receipt     the claims of the invoice's receipt, from a checkReceipt whose verdict the caller took
//   key         the claims of a Business Key, from a checkKey whose verdict the caller took (Part 1 clause 8.2)
//   keyDigest   the key digest of that Business Key (checkKey gives it)
//   seller      the key digest of the deal's seller (the state of the deal: deal.mjs)
//   sameBusiness  groups of key digests that the caller's own record names as ONE business (deal.mjs, OBT-TRM-8.7-06):
//               a seller that renewed its Business Key is still the deal's seller. Left out: each key is a business
//               by itself, and only the key the deal names is the seller's.
//   agreement   the step digest of the step that made the agreement (the accept, or the order over a standing step)
//   terms       the step with the agreed terms (OBT-TRM-8.3-02), by its members as ONE flat object (what checkStep
//               answers in `payload`); the payload as signed is a TypeError
//   named       what the caller read in the contract reference (EN 16931 BT-12) and the purchase order reference
//               (BT-13) of the document the receipt binds (OBT-TRM-8.6-01): one text, or a list of the 1 to 2 texts.
//               A text that is no step digest (a purchase order number) names no agreement of a deal. Leave it out
//               when the caller read none.
//   bound       true when the caller read the invoice's fields (the account among them) from the very document whose
//               binding to this receipt it checked and found `ok` (Part 6 clause 5.2, `binding`). Anything else:
//               `not_bound`. A copy that the receipt does not bind names no account the buyer pays (8.3-07).
//   buyer, buyerKey, buyerKeyDigest   the key digest of the deal's buyer, and the claims and the key digest of the
//               buyer's OWN Business Key. When the receipt shows the buyer's tax identifier, it is held to that key
//               as the seller's is (8.3-09): an invoice to a sister company is not paid as this deal's. A receipt
//               that shows none (a simplified invoice) is not held to it.
//   paidBefore  true when the buyer's record holds an earlier transfer of the buyer to this account for this seller
//   accountByHolder  true when the account is one that the agreed terms name by its digest and a step of the seller's
//               holder key carries (bankPayTo of payTo.mjs passed for it): it needs no person's approval (8.3-10)
// An invoice that passes names `approve`: why a person of the buyer's business approves the transfer first (8.3-07):
// `made_by` (an application, not a person, made the document) and `new_account` (no earlier transfer to that account;
// a changed account is the usual fraud). Empty with `accountByHolder`.
//
// The agreements an invoice names are the step digests of its receipt's `document.deal_steps` (Part 3 OBT-RCP-5.3-22;
// the receipt seals the list) and what the caller read in BT-12 and BT-13. When the receipt has the list, a step
// digest read in BT-12 or BT-13 is in it: an invoice that names a step its receipt leaves out is `names_differ`.
// One agreement it names is this deal's (a summary invoice names several). `deal_steps` is read only when it is a
// list of texts: the receipt's own rules hold its form, and the caller checked the receipt.
export const INVOICE_CODES = Object.freeze(['ok', 'no_receipt', 'not_bound', 'no_key', 'key_of_another', 'nothing_to_pay', 'names_no_agreement', 'names_differ', 'names_another',
  'seller_id_hidden', 'key_id_hidden', 'invoice_not_of_seller', 'invoice_not_to_buyer', 'wrong_currency']);

import { notAsSigned } from './obtClaim.mjs';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const DIGEST = /^sha256:[A-Za-z0-9_-]{43}$/u;
const KEY = /^obt-key:sha256:[A-Za-z0-9_-]{43}$/u;
/** The document types that ask for money (UNTDID 1001, Part 3 OBT-RCP-5.3-01): an invoice, a debit note, a prepayment invoice. */
const TO_PAY = ['380', '383', '386'];
const fail = (code, detail) => ({ ok: false, code, detail });

export function matchInvoice(options = {}) {
  const { receipt, key, keyDigest, seller, agreement, terms, named, sameBusiness = [], bound, buyer, buyerKey, buyerKeyDigest, paidBefore, accountByHolder } = options;
  // `bound`: only `true` says that the binding passed; any other value is `not_bound` (below), never an error.
  for (const [name, flag] of [['paidBefore', paidBefore], ['accountByHolder', accountByHolder]]) if (flag !== undefined && typeof flag !== 'boolean') throw new TypeError(`${name} is true or false, or it is left out`);
  if (buyer !== undefined && (typeof buyer !== 'string' || !KEY.test(buyer))) throw new TypeError('buyer is the key digest of the deal\'s buyer, or it is left out');
  if (typeof seller !== 'string' || !KEY.test(seller)) throw new TypeError('seller is the key digest of the deal\'s seller');
  if (typeof agreement !== 'string' || !DIGEST.test(agreement)) throw new TypeError('agreement is the step digest of the step that made the agreement');
  if (!isObject(terms)) throw new TypeError('terms is the step with the agreed terms, by its members as one flat object');
  notAsSigned(terms, 'terms');
  // The claims of a checked receipt and of a checked key: the flat objects that their checks answer.
  notAsSigned(receipt, 'receipt'); notAsSigned(key, 'key'); notAsSigned(buyerKey, 'buyerKey');
  // Each list is read by index ([...x]): `every` alone passes over a hole.
  const read = named === undefined ? [] : typeof named === 'string' ? [named] : named;
  if (!Array.isArray(read) || (Array.isArray(named) && (named.length < 1 || named.length > 2)) || ![...read].every((x) => typeof x === 'string')) {
    throw new TypeError('named is what the invoice holds in BT-12 and BT-13: one text, or a list of 1 to 2 texts, or it is left out');
  }
  // `includes(undefined)` finds a hole of a group.
  if (!Array.isArray(sameBusiness) || ![...sameBusiness].every((g) => Array.isArray(g) && [...g].every((d) => typeof d === 'string'))) throw new TypeError('sameBusiness is a list of groups of key digests');

  if (!isObject(receipt) || !isObject(receipt.document) || !isObject(receipt.seller)) return fail('no_receipt', 'the caller holds no checked receipt of the invoice (8.3-07)');
  if (bound !== true) return fail('not_bound', 'the caller did not read the invoice from the document whose binding to its receipt passed (8.3-07)');
  if (!isObject(key) || !isObject(key.business)) return fail('no_key', 'the caller holds no checked Business Key of the deal\'s seller');
  // The key is the one the deal names as its seller, or another Business Key of the same business (a renewed key):
  // only when the caller's record names the two keys as one group (8.7-06). No key is one business with another
  // unless the record says so. The identifier of the invoice is held to THIS key below in both cases.
  // A group joins only a key digest of the right form: a key digest left out, or a text that is none, is no key.
  const ofSeller = keyDigest === seller || (typeof keyDigest === 'string' && KEY.test(keyDigest) && sameBusiness.some((g) => g.includes(keyDigest) && g.includes(seller)));
  if (!ofSeller) return fail('key_of_another', 'the Business Key is not the one the deal names as its seller, and the record does not name the two as one business');
  const doc = receipt.document;
  if (!TO_PAY.includes(doc.type)) return fail('nothing_to_pay', 'the document is no invoice, debit note or prepayment invoice: it asks for no money');

  // The invoice names the agreement (8.6-01): in its receipt's `deal_steps`, or in BT-12 or BT-13 as the caller read
  // them. The receipt's list holds every step digest the invoice names (Part 3 OBT-RCP-5.3-22); a text in BT-12 or
  // BT-13 that is no step digest is not held to it. An invoice that names no agreement, or none of this deal, is not
  // an invoice of this deal.
  const listed = Array.isArray(doc.deal_steps) && [...doc.deal_steps].every((x) => typeof x === 'string') ? [...doc.deal_steps] : null;
  if (listed && read.some((x) => DIGEST.test(x) && !listed.includes(x))) {
    return fail('names_differ', 'the receipt\'s deal_steps leaves out a step digest the invoice names in BT-12 or BT-13 (Part 3 OBT-RCP-5.3-22)');
  }
  const names = new Set([...(listed ?? []), ...read]);
  if (names.size === 0) return fail('names_no_agreement', 'the invoice names no agreement: none in its receipt\'s deal_steps, none in BT-12 or BT-13 (8.6-01)');
  if (!names.has(agreement)) return fail('names_another', 'no step the invoice names is the one that made this deal\'s agreement (8.6-01)');

  // The seller of the invoice is the business of the deal's seller: one identifier, shown by both, in the one
  // canonical form the two Parts share (Part 3 OBT-RCP-5.4-05, Part 1 OBT-KEY-4-04). Both may be hidden: then no match.
  const onInvoice = receipt.seller.tax_id;
  if (typeof onInvoice !== 'string') return fail('seller_id_hidden', 'the receipt does not show the seller\'s tax identifier');
  const { tax_id: keyTax, vat_id: keyVat } = key.business;
  if (typeof keyTax !== 'string' && typeof keyVat !== 'string') return fail('key_id_hidden', 'the Business Key shows no tax identifier and no VAT number');
  // The receipt shows ONE tax identifier of the seller, and on an EU invoice that is often the VAT number. So the
  // VALUES are compared, not the names of the members: the receipt's identifier matches the key when it is equal to
  // the key's `tax_id` or to its `vat_id` (8.3-07).
  const same = keyTax === onInvoice || keyVat === onInvoice;
  if (!same) return fail('invoice_not_of_seller', 'the seller of the invoice is not the business of the deal\'s seller');

  // The buyer of the invoice, when the receipt shows its tax identifier, is this deal's buyer: held to the buyer's
  // own Business Key by value, as the seller's is (8.3-09). So an invoice to a sister company, or to another VAT
  // number of the buyer, is not paid as this deal's. The key is the one the deal names as its buyer, or another key
  // that the record names as the same business. A receipt comes from outside: whether it shows the identifier is
  // not the caller's to know before the call, so a caller that gave no key of the buyer gets the code, never a throw.
  const toBuyer = isObject(receipt.buyer) ? receipt.buyer.tax_id : undefined;
  // The receipt says whether the document states the buyer's VAT identifier (`vat_id_on_document`, Part 3 5.4-04), and
  // the identifier itself is a member that whoever passes the receipt on may leave out (Part 3 6.3-01). Left out, it
  // holds the invoice to no buyer: the sender of the receipt would choose whether this row is made. As a hidden
  // identifier of the seller (`seller_id_hidden`), a hidden identifier of the buyer does not pass.
  if (toBuyer === undefined && isObject(receipt.buyer) && receipt.buyer.vat_id_on_document === true) {
    return fail('invoice_not_to_buyer', 'the receipt says that the document states the buyer\'s VAT identifier, and does not show the buyer\'s tax identifier: the invoice is held to no buyer');
  }
  if (toBuyer !== undefined) {
    const own = isObject(buyerKey) && isObject(buyerKey.business) ? buyerKey.business : null;
    const ofBuyer = typeof buyerKeyDigest === 'string' && KEY.test(buyerKeyDigest) && typeof buyer === 'string'
      && (buyerKeyDigest === buyer || sameBusiness.some((g) => g.includes(buyerKeyDigest) && g.includes(buyer)));
    if (own === null || !ofBuyer) return fail('invoice_not_to_buyer', 'the receipt shows the buyer\'s tax identifier, and the caller gave no Business Key of the deal\'s buyer to hold it to');
    if (typeof toBuyer !== 'string' || !(own.tax_id === toBuyer || own.vat_id === toBuyer)) return fail('invoice_not_to_buyer', 'the buyer of the invoice is not the business of the deal\'s buyer');
  }

  if (terms.currency !== undefined && doc.currency !== terms.currency) return fail('wrong_currency', 'the invoice is not in the currency of the agreement');

  // For the caller's own limits. No amount rule here: a final invoice after a prepayment invoice (type 386) states
  // the rest (the prepayment is a line with a negative net) or the whole (the amount already paid is in BT-113,
  // which never enters `net`): Part 3 OBT-RCP-5.5-03 has both. So a sum of `net` over a deal's invoices cannot be
  // held against the agreed `amount` from receipts alone.
  // 8.3-07: before a transfer to an account that no step names, a person of the buyer's business approves it when an
  // application made the document (`made_by`), or when the record holds no earlier transfer to that account.
  const approve = accountByHolder === true ? [] : [...(receipt.made_by !== undefined ? ['made_by'] : []), ...(paidBefore === true ? [] : ['new_account'])];
  return { ok: true, code: 'ok', document: { type: doc.type, number: doc.number, currency: doc.currency, net: doc.net, vat: doc.vat, gross: doc.gross }, approve };
}
