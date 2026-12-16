// EXPERIMENTAL (OBT Part 11): a draft for the next version of the standard. Its exports, codes and forms may change in any release of this package.
//
// The got note: the receiver's signed word that it got one step, and when.
//   header   {"alg":"ES256","typ":"obt-got+jwt"}
//   payload  {"obt":{"got":"sha256:<step digest>","at":<NumericDate>,"from":"<the step's to>","to":"<the step's from>"}}
//            and "permit" in `obt` exactly when a permit's key signs it. Every member is OBT's own, so every member is
//            in `obt` (Part 0, the naming rule; obtClaim.mjs): the top level holds `obt` alone. This file reads a
//            note's members from ONE flat object (`payload` below is that object: `payload.from`, `payload.at`).
// It states receipt only: not that the step passed, and not that its signer agrees.
//
// checkGot(note, options):
//   step         the compact form of the step the note is for (the checker holds it: it sent it, or was shown it)
//   signer       a Business Key:  { keyDigest, publicKey }
//                an Agent Permit: { permitDigest, publicKey, subId, acts }
//   sentAt       when the checker sent the step, and
//   answeredAt   when it got the answer that carried the note: both on its own clock. The note's `at` lies between
//                them, give or take 300 seconds (IAT_TOLERANCE of step.mjs: fixed, no option sets it). Leave both
//                out for a third party: the row is named in `notChecked`.
// A refusal: { ok: false, code, rule, detail }. `rule` is the row of Part 11 clause 7.1 the code comes from (GOT_CODES).
import { parseIJson } from './iJson.mjs';
import { b64urlToBytes } from './index.mjs';
import { stepDigestOf, stepMembersOf, IAT_TOLERANCE } from './step.mjs';
import { readClaims, readClaimsOfCompact } from './obtClaim.mjs';
import { subtleOf } from './webCrypto.mjs';

export const GOT_TYP = 'obt-got+jwt';
/** The act of an Agent Permit that lets its key sign a got note: "when the business got a step". */
export const GOT_ACT = 'got';
/**
 * Each code with the row of Part 11 clause 7.1 it comes from; `ok` has none. The order of the check is not the order
 * of the rows: the form (7-09), then the step and its parties (7-12), then the key (7-10), then the time (7-12).
 */
export const GOT_CODES = Object.freeze({
  ok: null,
  not_compact: '7-09', bad_base64url: '7-09', not_json: '7-09', bad_header: '7-09', bad_payload: '7-09',
  step_missing: '7-12', note_of_another: '7-12', wrong_parties: '7-12',
  no_key: '7-10', wrong_key: '7-10', no_permit: '7-10', wrong_permit: '7-10', permit_of_another: '7-10', act_not_permitted: '7-10', bad_signature: '7-10',
  at_outside_call: '7-12',
});

const enc = new TextEncoder();
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isDate = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 253402300799;
const DIGEST = /^sha256:[A-Za-z0-9_-]{43}$/u;
const KEY = /^obt-key:sha256:[A-Za-z0-9_-]{43}$/u;
const PERMIT = /^obt-permit:sha256:[A-Za-z0-9_-]{43}$/u;
/** What a got note is, for the one check of the two notes of clause 7 (checkNote). */
const GOT_FORM = Object.freeze({ typ: GOT_TYP, member: 'got', more: [], codes: GOT_CODES });

/**
 * The claims of a note of clause 7 in its compact form (a got note, a refusal note, a payment note), for a reader that
 * only looks at what a note names: ONE flat object of the members of its `obt`, or null when the text is no note with
 * an `obt` object. It checks no form of a member and no signature.
 */
export const noteClaimsOf = (compact) => { const r = readClaimsOfCompact(compact, []); return r.ok ? r.claims : null; };

/** A note in its compact form: its parts, read. For the notes of clause 7: checkNote (here), checkPayment (payment.mjs). */
export function readNote(compact, fail) {
  if (typeof compact !== 'string') return fail('not_compact', 'a note is a text');
  const parts = compact.split('.');
  if (parts.length !== 3) return fail('not_compact', 'a compact JWS has three parts');
  if (!parts.every((x) => /^[A-Za-z0-9_-]+$/.test(x) && x.length % 4 !== 1)) return fail('bad_base64url', 'a part is not base64url without padding');
  const out = { ok: true, signingInput: `${parts[0]}.${parts[1]}`, signature: b64urlToBytes(parts[2]) };
  for (const [i, name] of [[0, 'header'], [1, 'payload']]) {
    try { out[name] = parseIJson(strictText.decode(b64urlToBytes(parts[i]))); } catch { return fail('not_json', `the ${name} is not I-JSON`); }
    if (!isObject(out[name])) return fail('not_json', `the ${name} is not a JSON object`);
  }
  return out;
}
/**
 * The claims of a note that readNote read, AFTER its header was held to its typ: `r.payload` becomes the note's claims
 * as ONE flat object (obtClaim.mjs). `top`: the standard names that the note may hold at its top level (none for a note
 * of clause 7; `iat` for a cancel note). It gives null, or the refusal `bad_payload` for a payload that is not in the
 * two levels of the naming rule.
 */
export function noteClaimsFault(r, top, fail) {
  const claims = readClaims(r.payload, top);
  if (!claims.ok) return fail('bad_payload', claims.detail);
  r.payload = claims.claims;
  return null;
}

async function verifies(subtle, jwk, r) {
  if (r.signature.length !== 64) return false;
  try {
    const key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    return await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, r.signature, enc.encode(r.signingInput));
  } catch { return false; }
}

export const checkGot = (note, options = {}) => checkNote(note, options, GOT_FORM);

/**
 * The got note for a CANCEL NOTE (Part 11 OBT-TRM-7-25; Part 2 clause 9.1, version 1, draft): the receiver's signed word that it took one
 * cancel note, and when. It is a got note with `note` (the name of the cancel note: its digest) in the place of
 * `got`: a got note has exactly one of the two. It is signed as a got note is (7-10).
 *   checkCancelGot(note, { cancel, signer, sentAt, answeredAt })
 *     cancel   the cancel note that the checker sent, in its compact form (the business holds it)
 *     signer, sentAt, answeredAt   as checkGot takes them: the receiver's key or permit, and the business's own call
 * A note that passes: { ok: true, code: 'ok', note, at, complete, notChecked }. With it the business can show that the
 * receiver knew of the cancel from `at`: a step that the receiver took after that time does not bind the business
 * (Part 2 OBT-PMT-8.4-01).
 */
export const CANCEL_GOT_CODES = Object.freeze({
  ok: null,
  not_compact: '7-09', bad_base64url: '7-09', not_json: '7-09', bad_header: '7-09', bad_payload: '7-09',
  cancel_missing: '7-25', note_of_another: '7-25', wrong_parties: '7-25',
  no_key: '7-10', wrong_key: '7-10', no_permit: '7-10', wrong_permit: '7-10', permit_of_another: '7-10', act_not_permitted: '7-10', bad_signature: '7-10',
  at_outside_call: '7-12',
});
const CANCEL_GOT_FORM = Object.freeze({
  typ: GOT_TYP, member: 'note', more: [], codes: CANCEL_GOT_CODES,
  about: async (p, digest, options, fail, subtle) => {
    const { cancel } = options;
    if (typeof cancel !== 'string') return fail('cancel_missing', 'the checker does not hold the cancel note that the note names');
    // The cancel note's own claims: `iat` at the top level, `from` and `permit` in `obt`.
    const held = readClaimsOfCompact(cancel, ['iat']);
    if (!held.ok) return fail('cancel_missing', 'what the checker holds as the cancel note is no compact note');
    const c = held.claims;
    if ((await stepDigestOf(cancel, subtle)) !== digest) return fail('note_of_another', 'the note names another cancel note than the one the checker holds');
    // The receiver's word goes to the business that signed the cancel note. (`from` is the receiver: the key check holds it.)
    if (p.to !== c.from) return fail('wrong_parties', 'the note is to the business that signed the cancel note');
    return null;
  },
});
export const checkCancelGot = (note, options = {}) => checkNote(note, options, CANCEL_GOT_FORM);

/**
 * OBT-TRM-7-10: the key that signed a note. The holder key of the Business Key that `from` names, or the key of an
 * Agent Permit whose `sub_id` is `from` and whose `acts` hold `got`. A refusal, or null. ONE check for the notes of
 * clause 7: a refusal note (7-17) and a payment note (7-22) are signed as a got note is.
 *   p       the note's payload: `from`, and `permit` exactly when a permit's key signed
 *   signer  what the checker holds: { keyDigest, publicKey } or { permitDigest, publicKey, subId, acts }
 *   r       the note as readNote gave it
 *   act     the act that lets a permit's key sign this note: `got` for a got note, a refusal note and a `taken`
 *           payment note; `pay` for a `sent` payment note (7-22). The holder key always may.
 */
export async function signerFails(p, signer, r, subtle, fail, act = GOT_ACT) {
  if (p.permit === undefined) {
    if (!signer || signer.keyDigest === undefined) return fail('no_key', 'the checker holds no Business Key for this note');
    if (signer.keyDigest !== p.from) return fail('wrong_key', 'the Business Key the checker holds is not the one `from` names');
  } else {
    if (!signer || signer.permitDigest === undefined) return fail('no_permit', 'the checker holds no Agent Permit for this note');
    if (signer.permitDigest !== p.permit) return fail('wrong_permit', 'the permit the checker holds is not the one `permit` names');
    if (signer.subId !== p.from) return fail('permit_of_another', 'the permit\'s sub_id is not `from`');
    // A permit signs a got note with the act `got`, and with no other: no act is inferred from the others (a permit
    // that may only send a request admits no receive time for an order). The holder key always may. A refusal note
    // (7-17) is signed as a got note is: the same act. A payment note names its act by what it says (7-22): `act`.
    if (!Array.isArray(signer.acts) || !signer.acts.includes(act)) return fail('act_not_permitted', `the permit does not hold the act \`${act}\``);
  }
  if (!(await verifies(subtle, signer.publicKey, r))) return fail('bad_signature', 'the signature does not verify with the cnf key');
  return null;
}

/**
 * The ONE check of the two notes of clause 7: the got note (7.1) and the refusal note (7.2), which its receiver checks
 * "as 7-12 says for a got note, with `refused` in the place of `got`" (7-18). Not for a caller: checkGot (here) and
 * checkRefused (refused.mjs) call it. `form`: what the two notes do not share.
 *   typ      the `typ` of the header
 *   member   the member that holds the step digest: `got`, `refused`
 *   more     the names of its other members beside at, from, to and permit
 *   codes    the table of its codes with their rows
 *   also     (payload, fail) => a refusal or null: what the note's own content must hold more, read right after the
 *            form (it needs nothing that the checker holds)
 *   says     (payload) => what the result of a note that passes names more
 */
/**
 * The FORM of a note of clause 7, and nothing more (OBT-TRM-7-09, and for a refusal note its code, 7-18): its compact
 * form, its header, its exact members, and the form of each member. It reads no step, makes no hash and checks no
 * signature. checkNote runs it first. A caller that must ask someone for the signer's key before the note check (the
 * mandate replay asks its reader) runs it before it asks: so what it hands over is a payload in its form.
 * It gives the note as readNote reads it, with `digest` (the step digest that the note names), or the refusal that
 * the note check gives for a note that is not in its form. Not for a caller: gotFormOf (here), refusedFormOf (refused.mjs).
 */
export function noteFormOf(note, form) {
  const fail = (code, detail) => ({ ok: false, code, rule: form.codes[code], detail });
  const r = readNote(note, fail);
  if (!r.ok) return r;
  const h = r.header;
  if (Object.keys(h).length !== 2 || h.alg !== 'ES256' || h.typ !== form.typ) return fail('bad_header', `the header is exactly alg ES256 and typ ${form.typ}`);
  const levels = noteClaimsFault(r, [], fail);
  if (levels !== null) return levels;
  const p = r.payload;
  const names = Object.keys(p).sort().join(',');
  const wanted = ['at', 'from', 'to', form.member, ...form.more];
  if (names !== [...wanted].sort().join(',') && names !== [...wanted, 'permit'].sort().join(',')) return fail('bad_payload', `the \`obt\` of a note has exactly ${[form.member, ...form.more].join(', ')}, at, from, to, and permit when a permit's key signs it`);
  const digest = p[form.member];
  if (typeof digest !== 'string' || !DIGEST.test(digest) || !isDate(p.at) || typeof p.from !== 'string' || !KEY.test(p.from) || typeof p.to !== 'string' || !KEY.test(p.to) || p.from === p.to
    || (p.permit !== undefined && (typeof p.permit !== 'string' || !PERMIT.test(p.permit))) || !form.more.every((name) => typeof p[name] === 'string')) return fail('bad_payload', 'a member is not in its form');
  const more = form.also ? form.also(p, fail) : null;
  if (more !== null) return more;
  return { ...r, digest };
}
/** The form of a got note, alone: see noteFormOf. */
export const gotFormOf = (note) => noteFormOf(note, GOT_FORM);

export async function checkNote(note, options, form) {
  const fail = (code, detail) => ({ ok: false, code, rule: form.codes[code], detail });
  const { step, signer, sentAt, answeredAt, subtle = subtleOf() } = options;
  if (options.tolerance !== undefined) throw new TypeError('there is no tolerance option: every check takes 300 seconds between two clocks');
  if ((sentAt === undefined) !== (answeredAt === undefined)) throw new TypeError('sentAt and answeredAt come together; leave both out for a third party');
  if (sentAt !== undefined && (!isDate(sentAt) || !isDate(answeredAt) || answeredAt < sentAt)) throw new TypeError('sentAt and answeredAt are NumericDates, in that order');
  // ---- the form (7-09), by the one function that reads it ----
  const r = noteFormOf(note, form);
  if (!r.ok) return r;
  const p = r.payload;
  const { digest } = r;

  // ---- what the note is for: a step, or what the form itself names (`about`: a cancel note) ----
  if (form.about) {
    const no = await form.about(p, digest, options, fail, subtle);
    if (no !== null) return no;
  } else {
  if (typeof step !== 'string') return fail('step_missing', 'the checker does not hold the step the note names');
  // What the checker holds is a step in its two levels, or it holds no step (7-12): before its digest is read. The
  // step's parties are members of its `obt` (step.mjs reads a step's claims as one flat object).
  const held = stepMembersOf(step);
  if (held === null) return fail('step_missing', 'what the checker holds as the step is no compact step in its two levels');
  if ((await stepDigestOf(step, subtle)) !== digest) return fail('note_of_another', 'the note names another step than the one the checker holds');
  if (p.from !== held.to || p.to !== held.from) return fail('wrong_parties', 'a note is from the business the step was sent to, to the business that signed the step');
  }

  // ---- the key that signed ----
  const unsigned = await signerFails(p, signer, r, subtle, fail);
  if (unsigned !== null) return unsigned;

  // ---- the time, pinned by the sender's own call ----
  const notChecked = [];
  if (sentAt === undefined) notChecked.push('at');
  else if (p.at < sentAt - IAT_TOLERANCE || p.at > answeredAt + IAT_TOLERANCE) return fail('at_outside_call', 'the note\'s time is not between the send of the step and the answer that carried the note');
  return { ok: true, code: 'ok', [form.member]: digest, at: p.at, ...(form.says ? form.says(p) : {}), complete: notChecked.length === 0, notChecked };
}
