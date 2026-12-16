// EXPERIMENTAL (OBT Part 11): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// To which account may the buyer's software send, or lock, a token payment of a deal (OBT-TRM-8.3-07)?
// Version 0: to the `pay_to` of the agreed terms (8.3-02), for the `asset` of that entry, after an agreement the
// software checked. An outside agent with an Agent Permit can sign those terms for the seller (9-04), and a permit
// names acts and dates, not accounts (clause 13: "an outside agent that signs for the seller can name another
// `pay_to`"). This check adds: the buyer pays a `token` entry of the agreed terms
// only when its record of the deal holds a step of the seller that carries the same entry (the same `asset` and the
// same `pay_to`) and has no `permit`. Such a step is signed with the holder key of the seller's Business Key (9-03),
// as 8.8-06 asks for a part note. An agent can still quote and accept; the account needs the holder key.
//
// It reads the state of the deal (deal.mjs) from the BUYER's own record. It checks no signature: checkStep did, when
// the buyer got each step. It reads no clock and no network, and it moves no money (4-02).
//
// A record of deal.mjs is of a version 1 deal (6.1-06), and in version 1 only an agreement that the record shows as
// MADE is paid. The seller gives the receive time of the buyer's accept or order in its answer to the same call (the
// got note, 7-11), so an honest buyer holds that time at once; "A sender that gets no got note for its step ... does
// not rely on that" (7-12). An agreement that the record cannot decide (`undecided`: no receive time, a decline in
// the record, a key fact that the buyer did not check) is `no_agreement` here. The ways to `made` are the record's
// own: the receive time with the buyer's fact that the answered step's key was valid then (9-07), or the seller's
// deliver over the buyer's step. Version 0 keeps 8.3-07 as it is; this check reads no version 0 record.
//
// tokenPayTo(state):
//   { ok: true, code: 'ok', agreement, entries, notByHolder }
//       agreement     'made', always
//       entries       the `token` entries of the agreed terms that the holder key signed: [{ asset, pay_to, signedIn }]
//                     signedIn: the step digest of the first such step of the seller in the record
//       notByHolder   the `token` entries of the agreed terms that no such step carries: [{ asset, pay_to }]. Do not pay them
//   { ok: false, code, detail }
//
// DRAFT, version 1 (OBT-TRM-8.3-10): a bank account that a `bank_transfer` entry of the agreed terms names by its
// digest, and that a step of the seller's holder key carries.
// accountDigestOf(salt, iban): the `account_digest` of an account for the `account_salt` of an entry: `sha256:` and
//   the base64url of the SHA-256 of the ASCII bytes of the salt, a `.`, and the IBAN in its electronic form (upper-case
//   letters and digits, no spaces). null when `iban` is no IBAN (ASCII letters, digits and spaces only; its form; its
//   check digits, ISO 13616: 02 to 98, and the rest of 1 when divided by 97):
//   an account comes from outside (a document, a person), so a text that is none gives an answer, never a throw.
//   A salt that is not in its form is the caller's own error (it read it from a step that passed its check).
// bankPayTo(state, account): may the buyer's software send a bank transfer of the deal to `account` (an IBAN, as it read
//   it, with or without spaces)?
//   { ok: true, code: 'ok', agreement: 'made', account, entry: { account_salt, account_digest, signedIn } }
//       account   the IBAN in its electronic form: the text that the digest is of
//   { ok: false, code, detail }: in this order
//       not_the_buyer          the record is not the record of the deal's buyer
//       no_agreement           the record holds no agreement: no terms are agreed
//       no_account_entry       the agreed terms hold no `bank_transfer` entry with an account digest
//       account_not_by_holder  no step of the seller with no `permit` carries such an entry of the agreed terms (the
//                              same salt and the same digest), or the one that `account` matches is carried by none
//       account_differs        `account` is no IBAN, or its digest with each entry's salt is the digest of none
//       no_agreement           the record does not show the agreement as made (as tokenPayTo)
import { bytesToB64url } from './index.mjs';
import { subtleOf } from './webCrypto.mjs';

export const PAY_TO_CODES = Object.freeze(['ok', 'not_the_buyer', 'no_agreement', 'no_token_entry', 'pay_to_not_by_holder']);
export const BANK_PAY_TO_CODES = Object.freeze(['ok', 'not_the_buyer', 'no_agreement', 'no_account_entry', 'account_not_by_holder', 'account_differs']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fail = (code, detail) => ({ ok: false, code, detail });
/** The `token` entries of a step's payload (5.3-20). */
const tokenEntries = (p) => (Array.isArray(p.payment_methods) ? p.payment_methods.filter((m) => isObject(m) && m.means === 'token' && typeof m.asset === 'string' && typeof m.pay_to === 'string') : []);

const SALT = /^[A-Za-z0-9_-]{21}[AQgw]$/u;
const DIGEST = /^sha256:[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/u;
/** An IBAN in its electronic form: two letters, two digits, 11 to 30 letters or digits (ISO 13616: at most 34 characters). */
const IBAN = /^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/u;
/**
 * The electronic form of an IBAN (no spaces, upper-case letters), or null when `text` is no IBAN: by its form, and by
 * its check digits (the number that its rearranged characters write, A = 10 to Z = 35, leaves 1 when divided by 97).
 */
export function ibanOf(text) {
  // Only ASCII letters, digits and spaces: `toUpperCase` turns other letters into these (the long s into S, the sharp s
  // into SS), and such a text is not the IBAN that a step's digest is of.
  if (typeof text !== 'string' || text.length > 64 || !/^[A-Za-z0-9 ]*$/u.test(text)) return null;
  const iban = text.replaceAll(' ', '').toUpperCase();
  if (!IBAN.test(iban)) return null;
  // The check digits of an IBAN are 02 to 98 (ISO 13616): 00, 01 and 99 leave the same rest, and are a second text
  // for one account.
  const digits = Number(iban.slice(2, 4));
  if (digits < 2 || digits > 98) return null;
  let rest = 0;
  for (const c of `${iban.slice(4)}${iban.slice(0, 4)}`) {
    const n = c >= 'A' ? c.charCodeAt(0) - 55 : Number(c);
    rest = (rest * (n > 9 ? 100 : 10) + n) % 97;
  }
  return rest === 1 ? iban : null;
}

export async function accountDigestOf(salt, iban, subtle = subtleOf()) {
  if (typeof salt !== 'string' || !SALT.test(salt)) throw new TypeError('salt is the account_salt of a bank_transfer entry: 16 bytes in base64url (8.3-10)');
  const account = ibanOf(iban);
  if (account === null) return null;
  return `sha256:${bytesToB64url(new Uint8Array(await subtle.digest('SHA-256', new TextEncoder().encode(`${salt}.${account}`))))}`;
}

/**
 * The steps of a deal's record that may carry the seller's account (8.3-09): the steps of the deal, and the standing
 * step ONLY when the deal is over it (its first step answers it). "A standing step of the seller that the deal is not
 * over does not count".
 */
const stepsOfDeal = (state) => [...(state.standing && state.steps.length > 0 && state.steps[0].p.answers === state.standing.digest ? [state.standing] : []), ...state.steps];

/** The `bank_transfer` entries of a step's payload that name an account by its digest (5.3-20, 8.3-10). */
const accountEntries = (p) => (Array.isArray(p.payment_methods) ? p.payment_methods.filter((m) => isObject(m) && m.means === 'bank_transfer' && typeof m.account_salt === 'string' && SALT.test(m.account_salt) && typeof m.account_digest === 'string' && DIGEST.test(m.account_digest)) : []);

export async function bankPayTo(state, account, subtle = subtleOf()) {
  if (!isObject(state) || !Array.isArray(state.own) || !Array.isArray(state.steps) || state.agreement === undefined || state.ended === undefined) throw new TypeError('state is the state of a deal (deal.mjs)');
  if (state.buyer === null || !state.own.includes(state.buyer)) return fail('not_the_buyer', 'this record is not the record of the deal\'s buyer');
  if (state.agreement === null) return fail('no_agreement', 'the record holds no agreement, and no accept or order of the buyer that can be one (8.3-07)');
  const all = stepsOfDeal(state);
  const terms = all.find((s) => s.digest === state.agreement.terms);
  if (!terms) throw new TypeError('the state names agreed terms that it does not hold');
  const agreed = accountEntries(terms.p);
  if (agreed.length === 0) return fail('no_account_entry', 'the agreed terms name no bank account by its digest (5.3-20, 8.3-10)');
  // The steps of the seller that its holder key signed, as tokenPayTo reads them: the standing step the deal is over, or
  // any step of the seller in the deal, one that came late included; never a step with a `permit`.
  const byHolder = all.filter((s) => s.p.from === state.seller && s.p.permit === undefined);
  const signedIn = (e) => byHolder.find((s) => accountEntries(s.p).some((m) => m.account_salt === e.account_salt && m.account_digest === e.account_digest));
  if (!agreed.some((e) => signedIn(e))) return fail('account_not_by_holder', 'no step of the seller in the record carries an account entry of the agreed terms without a permit: the seller\'s holder key signed none of these accounts');
  const matched = [];
  for (const e of agreed) if ((await accountDigestOf(e.account_salt, account, subtle)) === e.account_digest) matched.push(e);
  if (matched.length === 0) return fail('account_differs', ibanOf(account) === null ? 'the account is no IBAN (its form, or its check digits)' : 'the account is none that the agreed terms name by its digest');
  const entry = matched.find((e) => signedIn(e));
  if (!entry) return fail('account_not_by_holder', 'the agreed terms name this account, and no step of the seller\'s holder key carries that entry');
  if (state.agreement.state !== 'made') return fail('no_agreement', 'the record does not show the agreement as made: in a version 1 deal a payment waits for the seller\'s word that it got the buyer\'s step (7-11, 7-12, 8.3-09)');
  // `account`: the IBAN in its electronic form, the text whose digest the entry holds. The caller pays that text.
  return { ok: true, code: 'ok', agreement: 'made', account: ibanOf(account), entry: { account_salt: entry.account_salt, account_digest: entry.account_digest, signedIn: signedIn(entry).digest } };
}

export function tokenPayTo(state) {
  // `agreement` and `ended` are null or an object in every state of deal.mjs: a state without one of them is not such
  // a state, and reading "no decline" from a missing member would pay where the record says no.
  if (!isObject(state) || !Array.isArray(state.own) || !Array.isArray(state.steps) || state.agreement === undefined || state.ended === undefined) throw new TypeError('state is the state of a deal (deal.mjs)');
  if (state.buyer === null || !state.own.includes(state.buyer)) return fail('not_the_buyer', 'this record is not the record of the deal\'s buyer');
  if (state.agreement === null) return fail('no_agreement', 'the record holds no agreement, and no accept or order of the buyer that can be one (8.3-07)');
  const all = stepsOfDeal(state);
  const terms = all.find((s) => s.digest === state.agreement.terms);
  if (!terms) throw new TypeError('the state names agreed terms that it does not hold');
  const agreed = tokenEntries(terms.p);
  if (agreed.length === 0) return fail('no_token_entry', 'the agreed terms name no token payment (5.3-20)');
  // The steps of the seller that its holder key signed: `from` is the deal's seller, and the step has no `permit` (9-03).
  const byHolder = all.filter((s) => s.p.from === state.seller && s.p.permit === undefined);
  const entries = []; const notByHolder = [];
  for (const { asset, pay_to } of agreed) {
    const step = byHolder.find((s) => tokenEntries(s.p).some((m) => m.asset === asset && m.pay_to === pay_to));
    if (step) entries.push({ asset, pay_to, signedIn: step.digest }); else notByHolder.push({ asset, pay_to });
  }
  if (entries.length === 0) return fail('pay_to_not_by_holder', 'no step of the seller in the record carries a token entry of the agreed terms without a permit: the seller\'s holder key signed none of these accounts');
  // The last gate, after the accounts: an account that the holder key did not sign is never paid, with or without the
  // seller's word, so that answer comes first. Only `made` passes (7-12). The detail says what the record lacks.
  if (state.agreement.state !== 'made') {
    // 8.3-05: "once its receiver got it, no step of the deal makes an agreement", and "A decline received after the
    // agreement changes nothing": a record with a decline that cannot decide the agreement does not show which holds.
    const why = state.ended !== null ? 'it holds a decline of the deal and does not show that the agreement came first (8.3-05)'
      // "sent while that step was open by its own record" (8.3-07)
      : state.agreement.sentLate === true ? 'the buyer sent its accept or order at or after the until of the step it answers (8.3-07)'
        : `it cannot decide the agreement (${typeof state.agreement.why === 'string' ? state.agreement.why : 'the record does not say why'})`;
    return fail('no_agreement', `the record does not show the agreement as made: ${why}. In a version 1 deal a token payment waits for the seller's word that it got the buyer's step (7-11, 7-12)`);
  }
  return { ok: true, code: 'ok', agreement: 'made', entries, notByHolder };
}
