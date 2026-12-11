// The check of the parts of a delivery: OBT Part 11 clause 8.8 and row 9-13 (a working minimum). Its test vectors:
// fixtures/part-vectors.json.
//
// checkParts(deliver, partsFile, options) answers { fileRead, fileProblem, parts }:
//   parts        one answer for each entry of the deliver's `parts`, in their order:
//                { digest, code, rule, detail, from, moment, keyVerdict, kept }.
//                  code        'ok', or the code of the first rule of row 9-13 that failed
//                  rule        that rule's number (0 to 7); null for 'ok'
//                  from        the note's `from` (the subcontractor's key digest) once its signature verified ('ok' and
//                              'part_of_the_seller'); else null: what nobody signed is no fact
//                  moment      the moment the rules were made at; null for `part_not_held`. The receiver keeps it
//                              with the code (8.8-09)
//                  keyVerdict  the verdict of the key's check, once rule 5 was made; else null
//                  kept        true: the answer is the receiver's kept code and moment (`options.kept`); no rule was
//                              made in this call, and `from` and `keyVerdict` are null
//                A `deliver` with no `parts` gives [].
//   fileRead     the parts file was read. False when the checker holds none, or when it is not read (8.8-08): then
//                every part is `part_not_held`, and `fileProblem` says why.
//
// A part's code never changes the step's (9-13), and this check does not check the `deliver`: it takes the answer of
// checkStep for it, and that step passed. A business relies on a part only when its code is 'ok' (8.8-04).
// `part_not_held` is the one code that can change later. A part with another code is decided at its moment (9-13):
// the receiver keeps each part's code with its moment (8.8-09) and gives them back in `options.kept` at each later
// call, so a parts file that comes a second time, or a later checker, never decides a decided part again.
//
// The check reads no network and no clock, and holds no key of its own. It does NOT check a Business Key: for each
// entry that passed rules 0 to 4 it asks the caller's `checkKey` for that entry's key presentation. A part that could
// not be checked has not passed: an input the check needs and does not get is a TypeError, never an 'ok'.
//
// deliver      the answer of checkStep for the seller's `deliver`: `ok` is true and `code` is 'ok'. Read: its
//              `payload` (`kind`, `from`, `parts`). The check cannot see who made the answer: give it only what
//              checkStep gave.
// partsFile    the parts file (8.8-08): its text, its bytes, the JSON value a binding carried it as (Part 4
//              OBT-PRS-5.2-04, 5.3-05), or null when the checker holds none.
// options      each of the first four is needed when the checker holds a parts file and the deliver names a part
//              that `kept` does not decide (null is "not given"):
//   moment       when the checker first held both the `deliver` and the notes this call decides (9-13): a
//                NumericDate, in seconds. One call decides the notes of one moment: notes first held at another
//                moment are in `kept`, or go in another call.
//   record       the receiver's record, the one checkStep takes. Read: `sameBusiness`, groups of key digests, each
//                group ALL the Business Keys of one business as the receiver matched them (8.7-06): two groups that
//                share a key are not joined. The seller's keys are the `from` of the `deliver` and every key of a
//                group that holds it. No `sameBusiness`: the record joins no key.
//   sellerIds    every identifier that a key of the seller showed the receiver (rule 7): a list with, for each key,
//                { tax_id, vat_id, euid, lei }, each member a text, and only when the key showed it. [] when the
//                seller's keys showed none.
//   checkKey     a function (presentation, moment). It gets one key presentation (the `key` of an entry: no key
//                binding) and the moment, and answers what checkKey of this package answers for THAT presentation
//                with `now` AT THAT MOMENT, with the claims rules and the type metadata, and with no key binding
//                asked for (Part 1 clause 8.2). Never answer from a store by key digest: one key has many
//                presentations, and rule 7 reads what this one shows. A store by the presentation's text and the
//                moment is right. Read from the answer: `verdict`, `steps`, `keyDigest`, and of `claims`: `nbf`,
//                `exp`, `cnf.jwk` (rule 6) and `business.tax_id`, `.vat_id`, `.euid`, `.lei` (rule 7). Rule 5
//                passes only when the verdict is 'valid' AND each step but `holder` is there once and passed. What
//                is no answer of checkKey for that presentation at that moment is a TypeError, never a part's code:
//                no answer, another key, a verdict that is no verdict, a `holder` step that failed (a key binding
//                was asked for), and a 'valid' answer whose claims lack `cnf.jwk` or `business` or are not in force
//                at the moment.
//   kept         the codes the receiver kept (8.8-09): a list of { digest, code, moment }. A part of the deliver
//                with a kept code other than 'part_not_held' is decided: its answer is the kept one (`kept` true),
//                no rule is made and its key is not asked for. An entry for a part the deliver does not name is
//                not read.
//   subtle       a SubtleCrypto (default: globalThis.crypto.subtle)
import { parseIJson } from './iJson.mjs';
import { b64urlToBytes, bytesToB64url, keyDigestOf, keyStepsNotMade } from './index.mjs';
import { checkPartNoteClaims, checkPartsFile } from '../rules/part-rules.mjs';
import { readClaims } from './obtClaim.mjs';

export const PART_TYP = 'obt-part+jwt';
export const PARTS_FILE_MEDIA_TYPE = 'application/obt-parts+json';

/** Every code checkParts gives, with the rule of row 9-13 it belongs to. The vectors hold at least one part for each. */
export const PART_CODES = Object.freeze({
  ok: null,
  part_not_held: 0,
  part_malformed: 1,
  part_not_for_the_seller: 2,
  part_expired: 3,
  part_key_not_as_shown: 4, part_wrong_key: 4,
  part_key_not_valid: 5,
  part_bad_signature: 6,
  part_of_the_seller: 7,
});

/** The identifiers of a business that rule 7 reads (Part 1 clause 5.3). */
const IDS = ['tax_id', 'vat_id', 'euid', 'lei'];
/** 9999-12-31T23:59:59Z: the last NumericDate of this version. */
const LAST_MOMENT = 253402300799;

const enc = new TextEncoder();
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const isBytes = (v) => ArrayBuffer.isView(v) || Object.prototype.toString.call(v) === '[object ArrayBuffer]';
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && !isBytes(v);
/** An object as JSON gives one: no Map, no Set, no Date. */
const isPlain = (v) => isObject(v) && Object.prototype.toString.call(v) === '[object Object]';
const isMoment = (v) => Number.isSafeInteger(v) && v >= 0 && v <= LAST_MOMENT;
/** The verdicts of a key's check (Part 1 clause 8.2). */
const KEY_VERDICTS = ['valid', 'unknown_issuer', 'do_not_rely', 'not_valid'];
const sha256 = async (subtle, bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
const digestOf = async (subtle, prefix, ascii) => `${prefix}${bytesToB64url(await sha256(subtle, enc.encode(ascii)))}`;

/** The part digest (OBT-TRM-8.8-03): over the ASCII of the note's signing input, so it is one for either form of the signature. */
export async function partDigestOf(compact, subtle = globalThis.crypto.subtle) {
  return digestOf(subtle, 'obt-part:sha256:', compact.slice(0, compact.lastIndexOf('.')));
}

/** A note's `shown` (8.8): over the ASCII of one presentation of a Business Key with no key binding. */
export async function shownDigestOf(presentation, subtle = globalThis.crypto.subtle) {
  return digestOf(subtle, 'sha256:', presentation);
}

/** A note's `for` (8.8): over the ASCII of the salt, a full stop and the step digest of the subcontractor's `deliver`. */
export async function forDigestOf(salt, stepDigest, subtle = globalThis.crypto.subtle) {
  return digestOf(subtle, 'sha256:', `${salt}.${stepDigest}`);
}

/**
 * The names of the top level of a part note (OBT Part 0, the naming rule): `exp`, with its registered meaning. Its
 * other members (`for`, `from`, `to`, `shown`) are OBT's own: members of `obt`.
 */
export const PART_TOP = Object.freeze(['exp']);
/**
 * A part note's payload AS SIGNED, held to its data rules (8.8-05: its schema, which holds the two levels of the
 * naming rule too), and then read: { ok: true, claims } with its claims as ONE flat object, or { ok: false, failures }.
 */
function partClaimsOf(signed) {
  // The rules first, on the payload as signed; then the read, which holds for a payload that the rules take.
  const data = checkPartNoteClaims(signed);
  if (!data.ok) return { ok: false, failures: data.failures };
  const levels = readClaims(signed, PART_TOP);
  return levels.ok ? { ok: true, claims: levels.claims } : { ok: false, failures: [levels.detail] };
}

/** The parts of a compact part note (8.8-05), or null: three base64url parts, a header and a payload that are I-JSON objects. */
function readNote(compact) {
  const parts = compact.split('.');
  if (parts.length !== 3 || !parts.every((x) => /^[A-Za-z0-9_-]+$/.test(x) && x.length % 4 !== 1)) return null;
  const json = (part) => {
    let value;
    try { value = parseIJson(strictText.decode(b64urlToBytes(part))); } catch { return null; }
    return isObject(value) ? value : null;
  };
  const header = json(parts[0]);
  const payload = json(parts[1]);
  if (!header || !payload) return null;
  return { header, payload, signingInput: `${parts[0]}.${parts[1]}`, signature: b64urlToBytes(parts[2]) };
}

/** The payload of the seller's `deliver`, from the answer of checkStep, or a TypeError: this check is for a `deliver` that passed. */
function deliverOf(answer) {
  if (!isObject(answer) || answer.ok !== true || answer.code !== 'ok' || !isObject(answer.payload)) throw new TypeError('deliver is the answer of checkStep for the seller\'s `deliver`, and that step passed (ok is true, code is ok)');
  const payload = answer.payload;
  if (payload.kind !== 'deliver' || typeof payload.from !== 'string') throw new TypeError('the step is no `deliver` with a `from`');
  if (payload.parts !== undefined && (!Array.isArray(payload.parts) || !payload.parts.every((d) => typeof d === 'string') || new Set(payload.parts).size !== payload.parts.length)) {
    throw new TypeError('the `parts` of the deliver is no list of part digests, each once: no step that passed checkStep has it so');
  }
  return payload;
}

/**
 * The parts file as read (8.8-08): { entries: a Map from a part digest to its { note, key } } or { problem }. A file
 * that does not validate, or that holds one part digest twice, is not read. A JSON value is the file as a binding's
 * own parse gave it (Part 4 OBT-PRS-5.2-04, 5.3-05): it is written out and read ONCE here, so every rule reads the
 * same plain data. What that parse did with a member name twice, this check cannot see.
 */
async function readPartsFile(subtle, partsFile) {
  let text;
  if (typeof partsFile === 'string') text = partsFile;
  else if (isBytes(partsFile)) {
    try { text = strictText.decode(partsFile); } catch { return { problem: 'the parts file is not UTF-8' }; }
  } else {
    try { text = JSON.stringify(partsFile); } catch { return { problem: 'the parts file is no JSON value' }; }
    if (typeof text !== 'string') return { problem: 'the parts file is no JSON value' };
  }
  let value;
  try { value = parseIJson(text); } catch (e) { return { problem: `the parts file is not I-JSON: ${e.message}` }; }
  const valid = checkPartsFile(value);
  if (!valid.ok) return { problem: `the parts file does not validate (Annex E.1): ${valid.failures.join('; ')}` };
  const entries = new Map();
  for (const entry of value.parts) {
    const digest = await partDigestOf(entry.note, subtle);
    if (entries.has(digest)) return { problem: `the parts file holds the part digest ${digest} twice` };
    entries.set(digest, entry);
  }
  return { entries };
}

async function verifies(subtle, jwk, note) {
  if (note.signature.length !== 64) return false; // R then S, as a step's (6.1-03)
  let key;
  try {
    key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  } catch { return false; }
  return subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, note.signature, enc.encode(note.signingInput));
}

/** The identifiers a checked key shows, each a text, by its name. */
function idsOf(business) {
  const out = {};
  if (isObject(business)) for (const name of IDS) if (typeof business[name] === 'string') out[name] = business[name];
  return out;
}

/**
 * Rule 7's identifiers: why the note's key is the seller's business, or null. `seller` holds, for each name, every
 * value a key of the seller's group showed. An equal `tax_id`, `euid` or `lei` joins the two. A VAT number of one side
 * that is a `vat_id` or a `tax_id` of the other joins them only when no other identifier that both sides show differs:
 * the members of one VAT group are legally independent and share one VAT number (Directive 2006/112/EC Article 11),
 * and that number can be the own tax number of the group's representative (Part 1 OBT-KEY-5.3-05).
 */
function sameBusinessBy(ids, seller) {
  for (const name of ['tax_id', 'euid', 'lei']) if (ids[name] !== undefined && seller[name].has(ids[name])) return `its ${name} is one the seller showed`;
  let byVat = null;
  if (ids.vat_id !== undefined && seller.vat_id.has(ids.vat_id)) byVat = 'its vat_id is one the seller showed';
  else if (ids.vat_id !== undefined && seller.tax_id.has(ids.vat_id)) byVat = 'its vat_id is a tax_id the seller showed';
  else if (ids.tax_id !== undefined && seller.vat_id.has(ids.tax_id)) byVat = 'its tax_id is a vat_id the seller showed';
  if (byVat === null) return null;
  // Every identifier that both show and that is equal has returned above: one that both show here differs.
  const differs = ['tax_id', 'euid', 'lei'].some((name) => ids[name] !== undefined && seller[name].size > 0);
  return differs ? null : `${byVat}, and no other identifier that both show differs`;
}

/** The receiver's kept codes (8.8-09) as a Map from a part digest to its { code, moment }, or a TypeError. */
function keptOf(kept) {
  const out = new Map();
  if (kept === undefined || kept === null) return out;
  const good = (k) => isPlain(k) && typeof k.digest === 'string' && Object.hasOwn(PART_CODES, k.code)
    && (k.code === 'part_not_held' ? (k.moment === null || k.moment === undefined || isMoment(k.moment)) : isMoment(k.moment));
  if (!Array.isArray(kept) || !kept.every(good) || new Set(kept.map((k) => k.digest)).size !== kept.length) {
    throw new TypeError('kept is the list of the codes the receiver kept: { digest, code, moment }, each part digest once, a moment for each code but part_not_held');
  }
  for (const k of kept) out.set(k.digest, { code: k.code, moment: k.moment ?? null });
  return out;
}

/**
 * The inputs of rules 2 to 7, or a TypeError. `needed`: the checker holds a parts file and the deliver names a part
 * that is not decided; then each input is needed. An input that is given is held to its form always. null: not given.
 */
function inputsOf(options, needed) {
  const given = (v) => v !== undefined && v !== null;
  const { moment, record, sellerIds, checkKey } = options;
  if ((needed || given(moment)) && !isMoment(moment)) {
    throw new TypeError('moment is when the checker first held both the deliver and the note: a NumericDate, in seconds');
  }
  const groups = isObject(record) ? record.sameBusiness ?? [] : null;
  if ((needed || given(record)) && !(Array.isArray(groups) && groups.every((g) => Array.isArray(g) && g.every((d) => typeof d === 'string')))) {
    throw new TypeError('record is the receiver\'s record, the one checkStep takes; its sameBusiness is a list of groups of key digests');
  }
  if ((needed || given(sellerIds)) && !(Array.isArray(sellerIds) && sellerIds.every((ids) => isPlain(ids) && Object.entries(ids).every(([name, v]) => IDS.includes(name) && typeof v === 'string')))) {
    throw new TypeError('sellerIds is a list with, for each key of the seller, the identifiers it showed (tax_id, vat_id, euid, lei), each a text: [] when its keys showed none');
  }
  if ((needed || given(checkKey)) && typeof checkKey !== 'function') {
    throw new TypeError('checkKey is a function: it gets a key presentation and the moment, and answers what checkKey of this package answers for them');
  }
  return { moment: moment ?? null, groups: groups ?? [], sellerIds: sellerIds ?? [], checkKey };
}

/**
 * Rule 5 on the answer of the caller's checkKey for `entry.key` at `moment`: { passed, keyVerdict, detail } or a
 * TypeError when it is no answer of checkKey for that presentation at that moment.
 */
function keyCheckOf(checked, from, moment) {
  const no = (why) => new TypeError(`checkKey did not answer for the key presentation it got at the moment: ${why}`);
  if (!isObject(checked) || !KEY_VERDICTS.includes(checked.verdict)) throw no('an answer has one of the four verdicts');
  // A check that stopped at its first step (the text is no key) has no key digest, and is not_valid.
  const stopped = checked.keyDigest === null && checked.verdict === 'not_valid';
  if (checked.keyDigest !== from && !stopped) throw no('its keyDigest is not that key\'s');
  const steps = Array.isArray(checked.steps) && checked.steps.every(isObject) ? checked.steps : null;
  // A key in a parts file has no key binding: a `holder` step that failed is a check that asked for one.
  if (steps && steps.some((step) => step.id === 'holder' && step.ok === false)) throw no('it asked the key for a key binding, and a key in a parts file has none');
  const keyVerdict = checked.verdict;
  if (keyVerdict !== 'valid') return { passed: false, keyVerdict, detail: `the Business Key did not pass its check at the moment (${keyVerdict})` };
  // Each step but `holder` (a key in a parts file has no key binding): there once, and passed. One function says
  // which were not made (keyStepsNotMade).
  const notMade = keyStepsNotMade(steps);
  if (notMade.length > 0) return { passed: false, keyVerdict, detail: `the key's check did not make every step of Part 1 clause 8.2 (${notMade.join(', ')})` };
  // A key that passed every step holds these claims (Annex A.1), and is in force at the moment (the `time` step).
  const c = checked.claims;
  if (!isObject(c) || !isObject(c.cnf) || !isObject(c.cnf.jwk) || !isObject(c.business)) throw no('a valid answer holds the key\'s claims, with cnf.jwk and business');
  if (!(typeof c.nbf === 'number' && typeof c.exp === 'number' && c.nbf <= moment && moment < c.exp)) throw no('a key that is valid at the moment has nbf and exp around it: the check was made at another time');
  return { passed: true, keyVerdict, detail: '' };
}

export async function checkParts(deliver, partsFile, options = {}) {
  const subtle = options.subtle ?? globalThis.crypto.subtle;
  const d = deliverOf(deliver);
  const listed = d.parts ?? [];
  const held = partsFile !== undefined && partsFile !== null;
  if (held && typeof partsFile !== 'string' && !isBytes(partsFile) && !isObject(partsFile) && !Array.isArray(partsFile)) throw new TypeError('partsFile is the text, the bytes or the JSON value of the parts file, or null');
  const kept = keptOf(options.kept);
  const decided = (digest) => kept.has(digest) && kept.get(digest).code !== 'part_not_held';
  const { moment, groups, sellerIds, checkKey } = inputsOf(options, held && listed.some((digest) => !decided(digest)));
  const group = new Set([d.from, ...groups.filter((g) => g.includes(d.from)).flat()]);
  const seller = Object.fromEntries(IDS.map((name) => [name, new Set(sellerIds.map((ids) => ids[name]).filter((v) => typeof v === 'string'))]));

  // ---- 8.8-08: the parts file, read or not read ----
  let file = { problem: 'the checker holds no parts file' };
  if (held) file = await readPartsFile(subtle, partsFile);
  const fileRead = file.entries !== undefined;

  const parts = [];
  for (const digest of listed) {
    // ---- 8.8-09, 9-13: a part the receiver decided at an earlier moment is not decided again ----
    if (decided(digest)) {
      const k = kept.get(digest);
      parts.push({ digest, code: k.code, rule: PART_CODES[k.code], detail: 'the code the receiver kept: decided at its moment (9-13)', from: null, moment: k.moment, keyVerdict: null, kept: true });
      continue;
    }
    const fail = (code, detail, more = {}) => parts.push({ digest, code, rule: PART_CODES[code], detail, from: null, moment: code === 'part_not_held' ? null : moment, keyVerdict: null, kept: false, ...more });

    // ---- rule 0: the checker holds a note whose part digest is the entry ----
    const entry = fileRead ? file.entries.get(digest) : undefined;
    if (!entry) { fail('part_not_held', fileRead ? 'the parts file holds no note with this part digest' : file.problem); continue; }

    // ---- rule 1: the header of 8.8-05, and the payload against its schema ----
    const note = readNote(entry.note);
    if (!note) { fail('part_malformed', 'the note is no compact JWS with a header and a payload that are I-JSON objects'); continue; }
    if (Object.keys(note.header).sort().join(',') !== 'alg,typ' || note.header.alg !== 'ES256' || note.header.typ !== PART_TYP) {
      fail('part_malformed', `the header is not exactly alg ES256 and typ ${PART_TYP} (8.8-05)`); continue;
    }
    // The data rules take the payload as signed. `p` is then the note's claims as one flat object.
    const claims = partClaimsOf(note.payload);
    if (!claims.ok) { fail('part_malformed', claims.failures.join('; ')); continue; }
    const p = claims.claims;

    // ---- rule 2: the note is for the seller ----
    if (!group.has(p.to)) { fail('part_not_for_the_seller', '`to` is no key digest of this deal\'s seller'); continue; }

    // ---- rule 3: the moment is before the note's `exp` ----
    if (!(moment < p.exp)) { fail('part_expired', `the note has ended from ${p.exp}; the checker first held it at ${moment}`); continue; }

    // ---- rule 4: the entry's key has the digest `shown`; then its key digest is `from` ----
    const shown = await shownDigestOf(entry.key, subtle);
    if (shown !== p.shown) { fail('part_key_not_as_shown', 'the key presentation in the entry is not the one `shown` names'); continue; }
    if (await keyDigestOf(entry.key, subtle) !== p.from) { fail('part_wrong_key', 'the Business Key in the entry is not the one `from` names'); continue; }

    // ---- rule 5: that Business Key passes Part 1 clause 8.2 at the moment (the caller's check of this presentation) ----
    const checked = await checkKey(entry.key, moment);
    const { passed, keyVerdict, detail } = keyCheckOf(checked, p.from, moment);
    if (!passed) { fail('part_key_not_valid', detail, { keyVerdict }); continue; }

    // ---- rule 6: the signature, with that key's cnf key ----
    if (!(await verifies(subtle, checked.claims.cnf.jwk, note))) { fail('part_bad_signature', 'the signature does not verify with the key\'s cnf key', { keyVerdict }); continue; }

    // ---- rule 7: the signer is another business than the seller ----
    if (group.has(p.from)) { fail('part_of_the_seller', '`from` is a key digest of this deal\'s seller', { from: p.from, keyVerdict }); continue; }
    const why = sameBusinessBy(idsOf(checked.claims.business), seller);
    if (why) { fail('part_of_the_seller', `the note's key is the seller's business: ${why}`, { from: p.from, keyVerdict }); continue; }

    parts.push({ digest, code: 'ok', rule: null, detail: 'a part note of another business, for the seller, signed with its checked Business Key', from: p.from, moment, keyVerdict, kept: false });
  }
  return { fileRead, fileProblem: fileRead ? null : file.problem, parts };
}
