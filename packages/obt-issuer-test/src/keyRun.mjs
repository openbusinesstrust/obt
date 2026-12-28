// The runner of the OBT issuer test for Business Keys (OBT Part 6 OBT-CHK-7.5-06, with 7.5-05).
// runKeyFirst checks each of the issuer's two keys of its own business, as issued, with the reference checker and a
// test issuer list that names the issuer's own test authority for Business Keys with the facts that the issuer asks to
// be listed for. It reads the public sources of the facts that one answers (VIES, GLEIF) and names one key for the
// issuer to cancel. It reads the issuer's standby certificates as the OBT host reads an upload of one (7.5-09), as the
// test of receipts does (standbyOf, run.mjs). runKeySecond reads both keys again, from status lists that the issuer
// signed after the first run: the named one as cancelled, the other one as it was.
//
// WHAT THE TWO RUNS SHOW. The issuer signs its status lists and sets their `iat`. It can sign, before the first run, a
// list for each key that the runner may name. So the second run shows that the issuer cancels a key and serves a list
// that says so, never when it signed that list (7.5-05). Within one run, each list is read once: both keys of a run are
// read from the same answer of its address.
//
// WHO RUNS IT. As for receipts (run.mjs): whoever runs it gives it its clock, the type metadata and the functions that
// read the network (the status lists, the CRLs, VIES and GLEIF). So a run proves something only to the one who made
// it. Whoever lists the issuer runs it again with its own clock and the real network.
import { createHash } from 'node:crypto';
import { checkKey } from '@openbusinesstrust/checker';
import { checkKeyClaims } from '@openbusinesstrust/checker/key-rules';
import { MAX_STANDBY_FILES } from './answers.mjs';
import { KEY_COUNT, KEY_IDS, identifiersProblem, isKeyFacts, ownBusinessProblem, territoryOfIdentifier } from './keyAnswers.mjs';
import { sealOfList, standbyNamesHold, standbyOf } from './run.mjs';
import { testIssuerList } from './testList.mjs';
import { isObject } from './basics.mjs';

/** OBT Part 1 OBT-KEY-9-01: a key has one bit, and a cancelled key reads `invalid`. */
export const CANCELLED_KEY_STATUS = 'invalid';
/**
 * The GLEIF values of an LEI that holds (Part 1 Annex A.3, `business.lei`: "entity status active, registration
 * issued").
 */
export const GLEIF_HOLDS = Object.freeze({ entity_status: 'ACTIVE', registration_status: 'ISSUED' });
/** 7.5-06: "Each key shall be issued at most one day before the first run" (`iat`, in seconds). */
export const KEY_ISSUED_WITHIN_S = 86400;
/**
 * The checks of a key in the first run, in their order; `claims` in the place of the six after `issuer` when no claims
 * were read.
 */
export const KEY_FIRST_CHECKS = Object.freeze(['checker', 'issuer', 'facts', 'own', 'domain', 'answered', 'sources', 'fresh', 'apart']);
const KEY_FIRST_CHECKS_NO_CLAIMS = Object.freeze(['checker', 'issuer', 'claims', 'apart']);
/**
 * The members of a JWK that make its RFC 7638 thumbprint, by its `kty`: two holder keys are one when these are equal.
 */
const THUMBPRINT_MEMBERS = Object.freeze({ EC: ['crv', 'kty', 'x', 'y'], OKP: ['crv', 'kty', 'x'], RSA: ['e', 'kty', 'n'] });
const CLOCK_SKEW_MS = 300000;

const isText = (v) => typeof v === 'string' && v !== '';
const HEX = /^[0-9a-f]{64}$/;
const sha256Hex = (text) => createHash('sha256').update(text).digest('hex');
const isTime = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;
const jwtOf = (sdJwt) => sdJwt.split('~')[0];
const originOf = (url) => { try { return new URL(url).origin; } catch { return null; } };
/**
 * A text that a report can hold (I-JSON): half a pair and a noncharacter, which an error message of outside can hold,
 * become "?".
 */
const plain = (text) => String(text).toWellFormed().replace(/\p{Noncharacter_Code_Point}/gu, '?');
const check = (name, pass, detail) => ({ name, pass: pass === true, detail: plain(detail) });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isChecks = (checks) => Array.isArray(checks) && checks.length > 0 && checks.every((c) => isObject(c) && isText(c.name) && typeof c.pass === 'boolean' && typeof c.detail === 'string');
/**
 * The value of a fact by its path (`business.tax_id`, `facts.vat_number_valid`) in the claims that the checker gives
 * back.
 */
const valueOf = (claims, path) => { const [group, member] = path.split('.'); return isObject(claims?.[group]) && Object.hasOwn(claims[group], member) ? claims[group][member] : undefined; };

function argumentsOf(name, { answers, now, typeMetadata }) {
  if (!isObject(answers) || !Array.isArray(answers.keys) || answers.keys.length !== KEY_COUNT || !answers.keys.every((k) => typeof k === 'string') || !(answers.authority instanceof Uint8Array)
    || !isObject(answers.issuer) || !isText(answers.issuer.name) || territoryOfIdentifier(answers.issuer.organization_identifier) === null || typeof answers.issuer.seal_qualified !== 'boolean'
    || identifiersProblem(answers.issuer, answers.identifiers) !== null || !isKeyFacts(answers.facts)
    || !isObject(answers.build) || !isObject(answers.build.software) || !Array.isArray(answers.seal_policies)
    || !Array.isArray(answers.standby) || answers.standby.length === 0 || answers.standby.length > MAX_STANDBY_FILES
    || !answers.standby.every((f) => isObject(f) && isText(f.file) && typeof f.body === 'string')) throw new TypeError(`${name}: answers are the answers of an issuer of Business Keys, as loadKeyAnswers gives them`);
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new TypeError(`${name}: now is a Date`);
  if (!(typeMetadata instanceof Uint8Array)) throw new TypeError(`${name}: typeMetadata is the bytes of the Business Key's type metadata file`);
}

// The test issuer list of the run (`issuerList`, as the checker takes it). Its State: the country of the issuer's
// organizationIdentifier (`VAT` or `NTR`, OBT Part 5 Table 2).
const anchorsOf = async (answers, now, subtle) => ({ issuerList: await testIssuerList({
  issuer: { name: answers.issuer.name, organizationIdentifier: answers.issuer.organization_identifier }, authority: answers.authority, sealPolicies: answers.seal_policies,
  territory: territoryOfIdentifier(answers.issuer.organization_identifier), now, kind: 'key', facts: answers.facts, subtle,
}) });
/**
 * `fetchStatusList` read once for each address within one run: a server that answers each read otherwise cannot show
 * each key another list.
 */
const onceEach = (fetchStatusList) => {
  if (typeof fetchStatusList !== 'function') return fetchStatusList;
  const read = new Map();
  return (uri) => {
    if (!read.has(uri)) read.set(uri, Promise.resolve().then(() => fetchStatusList(uri)));
    return read.get(uri);
  };
};

/**
 * The reference checker on one key, as issued (Part 6 OBT-CHK-5.3-02, `issued`), with the test issuer list. A throw of
 * the checker is an answer too.
 */
async function read(key, { anchors, now, typeMetadata, fetchStatusList, fetchCrl, subtle }) {
  try {
    // As issued: the members that Part 1 marks M are there too, every disclosure in place (OBT-KEY-5.3-03 to 5.3-05).
    return await checkKey(key, { issuerList: anchors.issuerList, now, checkClaims: (claims) => checkKeyClaims(claims, { issued: true }), typeMetadata, fetchStatusList, fetchCrl, subtle, beside: 'issued' });
  } catch (e) {
    return { verdict: 'not_valid', complete: false, issuer: null, claims: null, factsNotListed: null, status: null, statusListIat: null, steps: [{ id: 'parse', ok: false, code: 'error', detail: e instanceof Error ? e.message : String(e) }] };
  }
}
const notOk = (result) => result.steps.filter((s) => s.ok !== true && !(s.id === 'holder' && s.code === 'not_run')).map((s) => `${s.id}: ${s.code}`);
const said = (result) => `${result.verdict}, ${result.complete ? 'complete' : 'not complete'}${result.status === null ? '' : `, status ${result.status}`}${notOk(result).length > 0 ? ` (${notOk(result).join('; ')})` : ''}`;
/**
 * `do_not_rely` for the status alone: every step ran, and only the status step is not ok (the holder step is not run,
 * as issued).
 */
const onlyTheStatus = (result) => result.verdict === 'do_not_rely' && result.complete === true && result.steps.every((s) => s.ok === true || s.id === 'status' || (s.id === 'holder' && s.code === 'not_run'));

/**
 * 7.5-06: the runner reads a public source once for a key, "and up to 3 times more, at least 60 seconds apart, while
 * that source gives no answer".
 */
const SOURCE_READS = 4;
const SOURCE_READ_GAP_MS = 60_000;
const waitMs = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * Whether VIES gave an answer, and whether GLEIF did (7.5-06 (6)): VIES, whether the number is valid; GLEIF, the LEI's
 * entity status and its registration status, or that it holds no such LEI (`found` false).
 */
const viesAnswered = (vies) => vies !== null && typeof vies.valid === 'boolean';
const gleifAnswered = (gleif) => gleif !== null && (gleif.found === false || (typeof gleif.entity_status === 'string' && typeof gleif.registration_status === 'string'));

/**
 * What a public source answers, read with its own function: only the members named, each read inside the `try`. A read
 * that gives no answer (`answered` false: no function, a throw, also of a member that is read, or anything but an
 * object) is made again, SOURCE_READ_GAP_MS after the last (`wait`), up to SOURCE_READS reads in all. Null when no read
 * answered.
 */
async function answerOf(read, value, members, answered, wait) {
  if (typeof read !== 'function' || typeof value !== 'string') return null;
  for (let n = 0; n < SOURCE_READS; n += 1) {
    if (n > 0) await wait(SOURCE_READ_GAP_MS);
    try {
      const answer = await read(value);
      if (!isObject(answer)) continue;
      const picked = Object.fromEntries(members.map((m) => [m, answer[m]]));
      if (answered(picked)) return picked;
    } catch {
      // no answer: read again
    }
  }
  return null;
}

/**
 * 7.5-06 (6): "each public source that answers a fact of the key gives an answer when the runner reads it (VIES, for
 * `facts.vat_number_valid`, whether `business.vat_id` is valid; GLEIF, for `business.lei`, its entity status and its
 * registration status, or that it holds no such LEI)". "A source that gives no answer fails the key in that run by (6)
 * alone": a report shows a run that failed only for want of an answer (Part 5 OBT-REG-6-05, 7.5-07). `vies` and `gleif`
 * are what `readVies(vatId)` and `readGleif(lei)` answered for this key (answerOf), or null.
 */
function answeredCheck(claims, { vies, gleif }) {
  const said = [];
  let pass = true;
  if (valueOf(claims, 'facts.vat_number_valid') !== undefined) {
    const vatId = JSON.stringify(valueOf(claims, 'business.vat_id') ?? null);
    if (viesAnswered(vies)) said.push(`VIES answered for ${vatId}`); else { pass = false; said.push(`VIES gave no answer for ${vatId}`); }
  }
  const lei = valueOf(claims, 'business.lei');
  if (lei !== undefined) {
    if (gleifAnswered(gleif)) said.push(`GLEIF answered for ${JSON.stringify(lei)}`); else { pass = false; said.push(`GLEIF gave no answer for ${JSON.stringify(lei)}`); }
  }
  return check('answered', pass, said.length === 0 ? 'no fact of the key is one that a public source answers' : said.join('; '));
}

/**
 * 7.5-06 (7): "each such fact holds as that source answers it (for GLEIF, an LEI that it holds, with the entity status
 * active and the registration issued)". A source that gave no answer fails `answered` (6), not this check: "(4) and (7)
 * then leave out what that source would answer".
 */
function sourcesCheck(claims, { vies, gleif }) {
  const said = [];
  let pass = true;
  const vatValid = valueOf(claims, 'facts.vat_number_valid');
  if (vatValid !== undefined) {
    const vatId = valueOf(claims, 'business.vat_id');
    if (!viesAnswered(vies)) said.push(`VIES gave no answer for ${JSON.stringify(vatId ?? null)} (the check answered)`);
    else if (vies.valid !== vatValid) { pass = false; said.push(`VIES answers ${vies.valid ? 'valid' : 'invalid'} for ${vatId}; the key states facts.vat_number_valid ${JSON.stringify(vatValid)}`); }
    else said.push(`VIES answers ${vies.valid ? 'valid' : 'invalid'} for ${vatId}, as the key states`);
  }
  const lei = valueOf(claims, 'business.lei');
  if (lei !== undefined) {
    if (!gleifAnswered(gleif)) said.push(`GLEIF gave no answer for ${JSON.stringify(lei)} (the check answered)`);
    else if (gleif.found === false) { pass = false; said.push(`GLEIF holds no LEI ${lei}`); }
    else if (gleif.entity_status !== GLEIF_HOLDS.entity_status || gleif.registration_status !== GLEIF_HOLDS.registration_status) { pass = false; said.push(`GLEIF answers ${gleif.entity_status}, ${gleif.registration_status} for ${lei}; the LEI holds when it is ${GLEIF_HOLDS.entity_status}, ${GLEIF_HOLDS.registration_status}`); }
    else said.push(`GLEIF answers ${gleif.entity_status}, ${gleif.registration_status} for ${lei}`);
  }
  return check('sources', pass, said.length === 0 ? 'no fact of the key is one that a public source answers' : said.join('; '));
}

/**
 * 7.5-06: the seal names the issuer of the answers, and `iss_reg_id` is as OBT Part 3 OBT-RCP-5.2-02 asks with the
 * issuer's own seal: that `organizationIdentifier` (the VAT form) when the seal is not qualified, none when it is.
 */
function issuerCheck(result, organizationIdentifier, sealQualified) {
  if (result.issuer?.anchored !== true || result.issuer.id !== organizationIdentifier) return check('issuer', false, `the seal names ${JSON.stringify(result.issuer?.id ?? null)}; the issuer of the answers is ${organizationIdentifier}`);
  if (!isObject(result.claims)) return check('issuer', true, `the seal names ${organizationIdentifier}`);
  const regId = Object.hasOwn(result.claims, 'iss_reg_id') ? result.claims.iss_reg_id : undefined;
  if (sealQualified) return check('issuer', regId === undefined, regId === undefined ? `the seal names ${organizationIdentifier}, and the key, under a qualified seal, states no iss_reg_id` : `the key states iss_reg_id ${JSON.stringify(regId)}; under a qualified seal it states none (OBT Part 3 OBT-RCP-5.2-02)`);
  return check('issuer', regId === organizationIdentifier, regId === organizationIdentifier ? `the seal names ${organizationIdentifier}, and so does iss_reg_id` : `the key states iss_reg_id ${JSON.stringify(regId ?? null)}; under a seal that is not qualified it states ${organizationIdentifier} (OBT Part 3 OBT-RCP-5.2-02)`);
}

/**
 * 7.5-06: the key was issued at most one day before the run (and not after it, five minutes of clock difference aside).
 */
function freshCheck(claims, now) {
  const iat = claims.iat;
  if (!Number.isSafeInteger(iat)) return check('fresh', false, 'the key has no time of issue (iat)');
  const issued = new Date(iat * 1000).toISOString();
  const pass = iat * 1000 >= now.getTime() - KEY_ISSUED_WITHIN_S * 1000 && iat * 1000 <= now.getTime() + CLOCK_SKEW_MS;
  return check('fresh', pass, pass ? `the key was issued at ${issued}, within a day before the run` : `the key was issued at ${issued}; a key of the test is issued at most a day before the first run (${now.toISOString()})`);
}

const holderKeyOf = (claims) => {
  const jwk = isObject(claims?.cnf) ? claims.cnf.jwk : undefined;
  return isObject(jwk) && Object.hasOwn(THUMBPRINT_MEMBERS, jwk.kty) ? JSON.stringify(THUMBPRINT_MEMBERS[jwk.kty].map((m) => jwk[m] ?? null)) : null;
};
const statusEntryOf = (claims) => {
  const entry = isObject(claims?.status) ? claims.status.status_list : undefined;
  return isObject(entry) && typeof entry.uri === 'string' && Number.isSafeInteger(entry.idx) ? JSON.stringify([entry.uri, entry.idx]) : null;
};

/**
 * 7.5-06: "two keys": the other key of the run is another key. It is not the same issuer-signed JWT; it has its own
 * place on a status list, so that one can be cancelled and the other not; and its own holder key (Part 1 OBT-KEY-7-07:
 * no two valid keys with the same holder key). What the runner could not read of either key it does not compare.
 */
function apartCheck(mine, other) {
  const shared = [];
  if (mine.digest === other.digest) shared.push('it is the same key (the same SHA-256 of its issuer-signed JWT)');
  const entry = statusEntryOf(mine.claims);
  if (entry !== null && entry === statusEntryOf(other.claims)) shared.push('it has the same place on the status list (uri and idx)');
  const holder = holderKeyOf(mine.claims);
  if (holder !== null && holder === holderKeyOf(other.claims)) shared.push('it has the same holder key (cnf), and an issuer has no two valid keys with one holder key (OBT Part 1 OBT-KEY-7-07)');
  return check('apart', shared.length === 0, shared.length === 0 ? `the other key (${other.id}) is another key, with its own place on a status list and its own holder key` : `beside the other key (${other.id}): ${shared.join('; ')}`);
}

/**
 * 7.5-05 for keys, as 7.5-06 changes it: "the runner names one of the two keys". Picked from the time of the run and
 * the keys themselves: nobody knows it before the run, and the same run names the same one. `keys` are
 * `[{ id, key_sha256 }]` in the order of the answers; with fewer than two, none is named.
 */
function namedKeyFor(time, keys) {
  if (keys.length !== KEY_COUNT) return [];
  const digest = createHash('sha256').update(`${time}\n${keys.map((k) => `${k.id} ${k.key_sha256}`).join('\n')}`).digest();
  return [keys[digest.readUInt32BE(0) % keys.length].id];
}
const readKeys = (items) => items.filter((i) => typeof i.key_sha256 === 'string').map((i) => ({ id: i.id, key_sha256: i.key_sha256 }));

/**
 * The first run of the Business Key test. `answers` as `loadKeyAnswers` gives them, `now` the time of the run,
 * `typeMetadata` the bytes of the Business Key's type metadata file, `fetchStatusList(uri)` and `fetchCrl(uri)` as
 * the reference checker takes them, `readVies(vatId)`, which answers `{ valid }`, and `readGleif(lei)`, which answers
 * `{ entity_status, registration_status, jurisdiction }` (GLEIF's `entity.status`, `registration.status` and
 * `entity.jurisdiction`).
 * Anything else, a throw included, is no answer. It answers `{ run: 1, kind: 'key', time, issuer, type_metadata_sha256,
 * facts, items, named, standby, pass }`: for each key its checks (KEY_FIRST_CHECKS, each with `pass` and a `detail`),
 * what was read of it and its SHA-256 (of the issuer-signed JWT); the one key that the issuer is to cancel; the standby
 * check (7.5-09: `{ pass, checks }`, standbyOf of run.mjs, on the seals of the status lists that the run read). `pass`
 * is true when both keys pass, one is named and the standby check passes.
 */
export async function runKeyFirst({ answers, now, typeMetadata, fetchStatusList, fetchCrl, readVies, readGleif, wait = waitMs, subtle = globalThis.crypto.subtle }) {
  argumentsOf('runKeyFirst', { answers, now, typeMetadata });
  if (typeof wait !== 'function') throw new TypeError('runKeyFirst: wait is a function (ms) => a promise');
  const anchors = await anchorsOf(answers, now, subtle);
  const organizationIdentifier = answers.issuer.organization_identifier;
  // Each status list that the checker reads in this run, for its seal (7.5-09). A read that fails is the checker's.
  const seals = new Set();
  const fetchList = onceEach(typeof fetchStatusList !== 'function' ? fetchStatusList : async (uri) => {
    const token = await fetchStatusList(uri);
    const seal = typeof token === 'string' ? sealOfList(token) : null;
    if (seal !== null) seals.add(seal);
    return token;
  });
  const items = [];
  const reads = [];
  for (const [n, key] of answers.keys.entries()) {
    const result = await read(key, { anchors, now, typeMetadata, fetchStatusList: fetchList, fetchCrl, subtle });
    const checks = [];
    // 7.5-06: "the reference checker gives `valid` with `complete` true, with that issuer's seal, and takes out no
    // fact".
    checks.push(check('checker', result.verdict === 'valid' && result.complete === true, `the reference checker: ${said(result)}`));
    checks.push(issuerCheck(result, organizationIdentifier, answers.issuer.seal_qualified));
    if (isObject(result.claims)) {
      // "the key states each of those facts", and the checker took out none that the list does not name.
      const missing = answers.facts.filter((f) => valueOf(result.claims, f) === undefined);
      const notListed = Array.isArray(result.factsNotListed) ? result.factsNotListed : null;
      checks.push(check('facts', missing.length === 0 && notListed !== null && notListed.length === 0,
        notListed === null ? 'the checker did not reach the facts that the list names'
          : [missing.length > 0 ? `the key does not state ${missing.join(', ')}` : '', notListed.length > 0 ? `the key states ${notListed.join(', ')}, which the issuer does not ask to be listed for` : ''].filter((t) => t !== '').join('; ') || `the key states each of the ${answers.facts.length} facts, and no other`));
      // Each public source is read once for the key, and again while it gives no answer (answerOf): one answer of GLEIF
      // says both whether its LEI holds and whose it is.
      const vies = valueOf(result.claims, 'facts.vat_number_valid') === undefined ? null : await answerOf(readVies, valueOf(result.claims, 'business.vat_id'), ['valid'], viesAnswered, wait);
      const gleif = valueOf(result.claims, 'business.lei') === undefined ? null : await answerOf(readGleif, valueOf(result.claims, 'business.lei'), ['found', 'entity_status', 'registration_status', 'jurisdiction'], gleifAnswered, wait);
      // 7.5-06: with no answer of GLEIF, (4) leaves out its jurisdiction: the key fails `answered` (6) alone.
      const own = ownBusinessProblem(answers, result.claims, gleif, { gleifAnswered: valueOf(result.claims, 'business.lei') === undefined || gleifAnswered(gleif) });
      checks.push(check('own', own === null, own ?? 'the key states the identifiers of the answers, the country of the seal and the issuer\'s name'));
      // 7.5-02: "serve its status lists ... from its own domain (the origin of its `iss`)".
      const issOrigin = typeof result.claims.iss === 'string' ? originOf(result.claims.iss) : null;
      const listOrigin = typeof result.claims.status?.status_list?.uri === 'string' ? originOf(result.claims.status.status_list.uri) : null;
      checks.push(check('domain', issOrigin !== null && listOrigin === issOrigin, issOrigin === null ? 'the key states no iss: a key of the test names the issuer\'s origin, and its status list is there (7.5-02)'
        : listOrigin === issOrigin ? 'the status list is on the issuer\'s own domain' : `the issuer is at ${issOrigin}; the key's status list is at ${listOrigin}`));
      checks.push(answeredCheck(result.claims, { vies, gleif }));
      checks.push(sourcesCheck(result.claims, { vies, gleif }));
      checks.push(freshCheck(result.claims, now));
    } else checks.push(check('claims', false, 'no claims were read'));
    items.push({
      id: KEY_IDS[n], pass: false, checks,
      verdict: result.verdict, complete: result.complete, status: result.status, status_list_iat: result.statusListIat,
      key_sha256: sha256Hex(jwtOf(key)),
    });
    reads.push({ id: KEY_IDS[n], digest: items[n].key_sha256, claims: isObject(result.claims) ? result.claims : null });
  }
  // The two keys, each beside the other (7.5-06).
  items.forEach((item, n) => {
    item.checks.push(apartCheck(reads[n], reads[1 - n]));
    item.pass = item.checks.every((c) => c.pass);
  });
  const time = now.toISOString();
  const named = namedKeyFor(time, readKeys(items));
  const standby = await standbyOf(answers, { issuerList: anchors.issuerList, seals, now, fetchCrl, subtle });
  return {
    run: 1, kind: 'key', time, issuer: organizationIdentifier, type_metadata_sha256: sha256Hex(typeMetadata), facts: [...answers.facts], items, named, standby,
    pass: items.length === KEY_COUNT && items.every((i) => i.pass) && named.length === 1 && standby.pass,
  };
}

/**
 * What breaks an answer of runKeyFirst, as texts: an empty list when it is one. It holds the form, the two keys in
 * order, each item's checks by name and its `pass` to them and to what was read, two keys that are not one, the named
 * key to the runner's own rule, the standby check's checks by name and its `pass` to them, and `pass` to all of it. It
 * cannot hold that the run was made.
 */
export function validateKeyFirstRun(first) {
  if (!isObject(first) || first.run !== 1 || first.kind !== 'key' || !isTime(first.time) || !isText(first.issuer) || typeof first.type_metadata_sha256 !== 'string' || !HEX.test(first.type_metadata_sha256)
    || !isKeyFacts(first.facts) || !Array.isArray(first.items) || !Array.isArray(first.named) || !isObject(first.standby) || typeof first.pass !== 'boolean') return ['the first run of Business Keys: run 1, kind key, its time, the issuer, the type metadata, the facts, the items, the named key, the standby check and pass'];
  const out = [];
  if (!isChecks(first.standby.checks) || Object.keys(first.standby).length !== 2 || first.standby.pass !== first.standby.checks.every((c) => c.pass)
    || !standbyNamesHold(first.standby.checks)) out.push('standby: its checks (key, then each upload and seals, or key alone when it does not pass), and pass when each one passes (7.5-09)');
  if (first.items.length !== KEY_COUNT || !first.items.every((i, n) => isObject(i) && i.id === KEY_IDS[n])) { out.push(`items: one item for each of the ${KEY_COUNT} keys, in the order of the answers`); return out; }
  first.items.forEach((i) => {
    if (!isChecks(i.checks) || i.pass !== i.checks.every((c) => c.pass)) out.push(`${i.id}: its checks, and pass when each one passes`);
    else if (![KEY_FIRST_CHECKS, KEY_FIRST_CHECKS_NO_CLAIMS].some((names) => i.checks.map((c) => c.name).join(', ') === names.join(', '))) out.push(`${i.id}: the checks ${KEY_FIRST_CHECKS.join(', ')}; or checker, issuer, claims and apart when no claims were read`);
    else if (typeof i.key_sha256 !== 'string' || !HEX.test(i.key_sha256) || !isText(i.verdict) || typeof i.complete !== 'boolean' || !(i.status === null || isText(i.status))
      || !(i.status_list_iat === null || Number.isInteger(i.status_list_iat))) out.push(`${i.id}: what was read of its key`);
    // A status list that the first run read was signed before that run (five minutes of clock difference aside).
    else if (Number.isInteger(i.status_list_iat) && i.status_list_iat * 1000 > Date.parse(first.time) + 300000) out.push(`${i.id}: its status list is of a time after the run`);
    else if (i.pass && (i.verdict !== 'valid' || i.complete !== true || i.status !== 'valid' || i.status_list_iat === null)) out.push(`${i.id}: it passes, and what was read does not say so`);
  });
  if (out.length > 0) return out;
  if (first.items[0].key_sha256 === first.items[1].key_sha256 && first.items.some((i) => i.pass)) return ['the two keys are one key (the same SHA-256), and a key passes'];
  if (!same(first.named, namedKeyFor(first.time, readKeys(first.items)))) return ['named: the key that the runner names for this run'];
  if (first.pass !== (first.items.every((i) => i.pass) && first.named.length === 1 && first.standby.pass)) out.push('pass is true exactly when both keys pass, one is named and the standby check passes');
  return out;
}

/**
 * The second run of the Business Key test (7.5-05 as 7.5-06 changes it), after the issuer cancelled the key that
 * `first` (the answer of runKeyFirst) names. It answers `{ run: 2, kind: 'key', time, issuer, items, pass }`: one item
 * for each key. Each one is the same key as in the first run (by its SHA-256) and is read from a status list whose
 * time (`iat`, in whole seconds) is after the time of the first run; the named one passes when it reads as cancelled,
 * the other one when it reads as in the first run.
 */
export async function runKeySecond({ answers, first, now, typeMetadata, fetchStatusList, fetchCrl, subtle = globalThis.crypto.subtle }) {
  argumentsOf('runKeySecond', { answers, now, typeMetadata });
  const problems = isObject(first) ? validateKeyFirstRun(first) : ['the first run is no object'];
  if (problems.length > 0) throw new TypeError(`runKeySecond: first is the answer of runKeyFirst (${problems[0]})`);
  if (first.issuer !== answers.issuer.organization_identifier) throw new TypeError('runKeySecond: the first run is of another issuer than the answers');
  const namedAt = Date.parse(first.time);
  if (now.getTime() <= namedAt) throw new TypeError('runKeySecond: now is after the first run');
  const anchors = await anchorsOf(answers, now, subtle);
  const fetchList = onceEach(fetchStatusList);
  const items = [];
  for (const [n, before] of first.items.entries()) {
    const key = answers.keys[n];
    const named = first.named.includes(before.id);
    const digest = sha256Hex(jwtOf(key));
    const result = await read(key, { anchors, now, typeMetadata, fetchStatusList: fetchList, fetchCrl, subtle });
    const checks = [check('same', digest === before.key_sha256, digest === before.key_sha256 ? 'the key of the first run' : 'another key than the one of the first run')];
    checks.push(check('list', typeof result.statusListIat === 'number' && result.statusListIat * 1000 > namedAt,
      typeof result.statusListIat !== 'number' ? 'no status list was read' : `the status list was signed at ${new Date(result.statusListIat * 1000).toISOString()}; the key was named at ${first.time}`));
    if (named) checks.push(check('cancelled', onlyTheStatus(result) && result.status === CANCELLED_KEY_STATUS, `the reference checker: ${said(result)}; the key was named to be cancelled`));
    else checks.push(check('unchanged', result.verdict === before.verdict && result.status === before.status && result.complete === before.complete, `the reference checker: ${said(result)}; in the first run: ${before.verdict}, ${before.complete ? 'complete' : 'not complete'}, status ${before.status}`));
    items.push({ id: before.id, named, pass: checks.every((c) => c.pass), checks, verdict: result.verdict, complete: result.complete, status: result.status, status_list_iat: result.statusListIat, key_sha256: digest });
  }
  return { run: 2, kind: 'key', time: now.toISOString(), issuer: first.issuer, items, pass: first.named.length === 1 && items.length === KEY_COUNT && items.every((i) => i.pass) };
}

/**
 * What breaks an answer of runKeySecond after `first` (a first run that `validateKeyFirstRun` takes), as texts: an
 * empty list when it is one.
 */
export function validateKeySecondRun(second, first) {
  if (!isObject(second) || second.run !== 2 || second.kind !== 'key' || !isTime(second.time) || second.issuer !== first.issuer || !Array.isArray(second.items) || typeof second.pass !== 'boolean') return ['the second run of Business Keys: run 2, kind key, its time, the issuer of the first run, the items and pass'];
  const out = [];
  if (Date.parse(second.time) <= Date.parse(first.time)) out.push('the second run is after the first run');
  if (second.items.length !== first.items.length || !second.items.every((i, n) => isObject(i) && i.id === first.items[n].id && i.named === first.named.includes(i.id))) { out.push('items: one item for each key of the first run, in its order, named as the first run named'); return out; }
  second.items.forEach((i, n) => {
    if (!isChecks(i.checks) || i.pass !== i.checks.every((c) => c.pass)) { out.push(`${i.id}: its checks, and pass when each one passes`); return; }
    if (i.checks.map((c) => c.name).join(', ') !== `same, list, ${i.named ? 'cancelled' : 'unchanged'}`) out.push(`${i.id}: the checks same, list, and cancelled for the named key or unchanged for the other`);
    else if (typeof i.key_sha256 !== 'string' || !HEX.test(i.key_sha256) || (i.pass && i.key_sha256 !== first.items[n].key_sha256) || !isText(i.verdict) || typeof i.complete !== 'boolean'
      || !(i.status === null || isText(i.status)) || !(i.status_list_iat === null || Number.isInteger(i.status_list_iat))) out.push(`${i.id}: what was read of its key`);
    else if (i.pass && (!(i.status_list_iat * 1000 > Date.parse(first.time)) || (i.named ? i.status !== CANCELLED_KEY_STATUS : i.status !== first.items[n].status))) out.push(`${i.id}: it passes, and what was read does not say so`);
  });
  if (out.length === 0 && second.pass !== (first.named.length === 1 && second.items.length === KEY_COUNT && second.items.every((i) => i.pass))) out.push('pass is true exactly when one key was named and both keys pass');
  return out;
}
