// The runner of the OBT issuer test for receipts (OBT Part 6 OBT-CHK-7.5-04, 7.5-05 and 7.5-09).
// runFirst checks each answer of an issuer against its sale of the test set, with the reference checker, a test
// issuer list that names the issuer's own test authority, and the issuer's own document in hand. It reads the
// issuer's standby certificates as the OBT host reads an upload of one (7.5-09). It names two receipts for the issuer
// to revoke. runSecond reads every receipt of the first run again, from status lists that
// the issuer signed after the first run: the two named ones as revoked, every other one as it was.
// The runner holds a receipt to what the SALE decides: never to a number, a day of issue or a hash of the set's
// instance, and to a member only where the set states it.
//
// WHO RUNS IT. The runner is a tool. Whoever runs it gives it its clock (`now`), the list of tested engines, the type
// metadata, and the functions that read the network; and the answer of the first run goes to the second run as plain
// data. So a run proves something only to the one who made it. An issuer runs it to find its own faults, and seals
// the report as its own statement (report.mjs). Whoever lists the issuer runs it again on the issuer's answers, with
// its own clock, its own list of engines and the real network.
import { createHash } from 'node:crypto';
import { checkReceipt } from '@openbusinesstrust/checker';
import { checkPreceding } from '@openbusinesstrust/checker/preceding';
import { checkReceiptClaims } from '@openbusinesstrust/checker/rules';
import { OBT_STATUS_BASE, acceptStandbyCertificateUpload, spkiSha256 } from '@openbusinesstrust/checker/host';
import { compareAnswer } from '@openbusinesstrust/vat-conformance';
import { MAX_STANDBY_FILES } from './answers.mjs';
import { testIssuerList } from './testList.mjs';
import { STANDBY_KEY_ENDS_MS } from './testStandbyKey.mjs';

/** OBT-CHK-7.5-05: the statuses that read as revoked. */
export const REVOKED_STATUSES = Object.freeze(['invalid', 'withdrawn']);
/** The media types of a receipt and of its time stamp, as the issuer serves them (OBT Part 3 OBT-RCP-7-05, 7-04). */
export const RECEIPT_MEDIA_TYPE = 'application/dc+sd-jwt';
export const TIME_STAMP_MEDIA_TYPE = 'application/timestamp-reply';
/** OBT-CHK-7.5-09: the issuer's folder on the OBT host when the runner reads a standby certificate as the host would. */
export const STANDBY_TEST_FOLDER = 'issuer-test';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v !== '';
const isReceiptAnswer = (a) => isObject(a) && typeof a.receipt === 'string';
const utf8 = new TextEncoder();
const HEX = /^[0-9a-f]{64}$/;
const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sameBytes = (a, b) => a instanceof Uint8Array && b instanceof Uint8Array && a.length === b.length && a.every((x, i) => x === b[i]);
const isTime = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;
/** The issuer-signed JWT of an SD-JWT: the text before its first `~`. */
const jwtOf = (sdJwt) => sdJwt.split('~')[0];
/** The media type of a Content-Type header, without its parameters, in small letters. */
const mediaTypeOf = (type) => (typeof type === 'string' ? type.split(';')[0].trim().toLowerCase() : '');
/** An amount without its sign: a credit or debit note's amounts are compared by their size (OBT Part 3 OBT-RCP-5.1-03). */
const sizeOf = (amount) => (typeof amount === 'string' && amount.startsWith('-') ? amount.slice(1) : amount);
const originOf = (url) => { try { return new URL(url).origin; } catch { return null; } };
/** A text that a report can hold (I-JSON): half a pair and a noncharacter, which an error message of outside can hold, become "?". */
const plain = (text) => String(text).toWellFormed().replace(/\p{Noncharacter_Code_Point}/gu, '?');
const check = (name, pass, detail) => ({ name, pass: pass === true, detail: plain(detail) });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The lines of a decision in one form, for a document of `count` lines: `"all"` and the pairs that cover every line
 * are one thing, and so are two pairs that touch and the one pair that holds both (OBT Part 3 OBT-RCP-5.5-01). What
 * is no `"all"` and no list of pairs stays as it is.
 */
function linesIn(lines, count) {
  if (lines === 'all') return [[1, count]];
  if (!Array.isArray(lines) || !lines.every((p) => Array.isArray(p) && p.length === 2 && Number.isInteger(p[0]) && Number.isInteger(p[1]))) return lines;
  const out = [];
  for (const [first, last] of lines) {
    if (out.length > 0 && out[out.length - 1][1] + 1 === first) out[out.length - 1][1] = last;
    else out.push([first, last]);
  }
  return out;
}

/**
 * Where the claims of a receipt do not hold what a sale of the set decides, as texts: an empty list when they hold
 * it. `sale` is an item of the set that expects a receipt; `claims` are the claims of the receipt, as the reference
 * checker read them. Not held: the number, the day of issue, a hash, the address, and every member that the set does
 * not state.
 */
export function claimDifferences(sale, claims) {
  const out = [];
  const differs = (member, want, got) => { if (!same(want, got)) out.push(`${member}: the sale decides ${JSON.stringify(want)}, the receipt states ${JSON.stringify(got ?? null)}`); };
  const document = isObject(claims?.document) ? claims.document : {};
  const note = sale.document.type === '381' || sale.document.type === '383';
  const amount = (v) => (note ? sizeOf(v) : v);
  differs('document.type', sale.document.type, document.type);
  // OBT Part 3 OBT-RCP-5.3-23: whether the buyer drew up the document. The receipt of a self-billed sale says so, and
  // the receipt of any other sale does not.
  differs('document.self_billed', sale.document.self_billed ?? null, document.self_billed ?? null);
  // A receipt states the date of the supply, or its period (OBT Part 3 OBT-RCP-5.3-04): a period of one day is that day.
  const period = document.supply_period;
  differs('document.supply_date', sale.document.supply_date, document.supply_date === undefined && isObject(period) && period.start === period.end ? period.start : document.supply_date);
  if (Object.hasOwn(sale.document, 'chargeable_date')) differs('document.chargeable_date', sale.document.chargeable_date, document.chargeable_date);
  differs('document.currency', sale.document.currency, document.currency);
  for (const n of ['net', 'vat', 'gross']) differs(`document.${n}`, sale.document[n], amount(document[n]));
  differs('document.line_count', sale.document.line_count, document.line_count);
  if (Object.hasOwn(sale.document, 'deliver_to_country')) differs('document.deliver_to_country', sale.document.deliver_to_country, document.deliver_to_country);
  for (const who of ['seller', 'buyer']) {
    const party = isObject(claims?.[who]) ? claims[who] : {};
    differs(`${who}.country`, sale[who].country, party.country);
    if (Object.hasOwn(sale[who], 'vat_id_on_document')) differs(`${who}.vat_id_on_document`, sale[who].vat_id_on_document, party.vat_id_on_document);
  }
  const decisions = Array.isArray(claims?.decisions) ? claims.decisions : [];
  if (decisions.length !== sale.decisions.length) { out.push(`decisions: the sale has ${sale.decisions.length}, the receipt has ${decisions.length}`); return out; }
  sale.decisions.forEach((want, i) => {
    const got = isObject(decisions[i]) ? decisions[i] : {};
    differs(`decisions[${i}].lines`, linesIn(want.lines, sale.document.line_count), linesIn(got.lines, sale.document.line_count));
    differs(`decisions[${i}].net`, want.net, amount(got.net));
    differs(`decisions[${i}].vat`, want.vat, amount(got.vat));
    if (Object.hasOwn(want, 'place_region')) differs(`decisions[${i}].place_of_supply.region`, want.place_region, got.place_of_supply?.region);
    // The decision against its case, as the VAT conformance runner compares an engine's answer.
    for (const d of compareAnswer(want.expect, { outcome: 'decided', decision: got })) out.push(`decisions[${i}].${d.member}: the case ${want.case.id} expects ${JSON.stringify(d.expected)}, the receipt states ${JSON.stringify(d.actual)}`);
  });
  return out;
}

/**
 * OBT-CHK-7.5-04 with 7.5-01 and 7.4-02: each decision of the receipt names the engine of the build (`id`, `version`
 * and `data`), and the list of tested engines holds that engine at Level 1 or above. What is wrong, as a text; null
 * when nothing is. `engines` is the checked list (`[{ engine: { id, version, data }, level }]`).
 */
export function engineProblem(claims, build, engines) {
  const decisions = Array.isArray(claims?.decisions) ? claims.decisions : [];
  const named = (e) => isObject(e) && e.id === build.engine.id && e.version === build.engine.version && e.data === build.engine.data;
  const other = decisions.findIndex((d) => !isObject(d) || !named(d.engine));
  if (decisions.length === 0) return 'the receipt has no decision that names an engine';
  if (other !== -1) return `decisions[${other}] does not name the engine of the build (${build.engine.id} ${build.engine.version}, ${build.engine.data})`;
  if (!Array.isArray(engines)) return 'no list of tested engines was given to the runner';
  return engines.some((e) => isObject(e) && named(e.engine) && Number.isInteger(e.level) && e.level >= 1) ? null : 'the list of tested engines does not hold the engine of the build at Level 1 or above';
}

/**
 * OBT-CHK-7.5-02: the issuer "serves its status lists and its receipts' addresses from its own domain": the origin of
 * the receipt's `iss`. What is wrong, as a text; null when the address of the receipt and its status list are there.
 */
export function domainProblem(claims) {
  const own = typeof claims?.iss === 'string' ? originOf(claims.iss) : null;
  const address = isObject(claims?.document) && typeof claims.document.address === 'string' ? originOf(claims.document.address) : null;
  const list = typeof claims?.status?.status_list?.uri === 'string' ? originOf(claims.status.status_list.uri) : null;
  return own !== null && address === own && list === own ? null : `the issuer is at ${own}; the address of the receipt is at ${address}, its status list at ${list}`;
}

/** OBT Part 3 OBT-RCP-7-05 and 7-04: the receipt at its address, with no disclosure, and its time stamp at `<address>/timestamp?for=<the SHA-256 of the JWT>`. */
async function servedCheck(answer, claims, fetchAddress) {
  const address = isObject(claims.document) ? claims.document.address : undefined;
  if (typeof address !== 'string') return check('served', false, 'the receipt states no address');
  if (typeof fetchAddress !== 'function') return check('served', false, 'no way to read an address was given to the runner');
  const jwt = jwtOf(answer.receipt);
  try {
    const receipt = await fetchAddress(address, RECEIPT_MEDIA_TYPE);
    if (!isObject(receipt) || receipt.status !== 200 || mediaTypeOf(receipt.type) !== RECEIPT_MEDIA_TYPE) return check('served', false, `${address} does not answer a request for ${RECEIPT_MEDIA_TYPE} with it`);
    if (!sameBytes(receipt.body, utf8.encode(`${jwt}~`))) return check('served', false, `${address} does not serve this receipt with no disclosure (its issuer-signed JWT and "~")`);
    const stamp = await fetchAddress(`${address}/timestamp?for=${sha256Hex(jwt)}`, TIME_STAMP_MEDIA_TYPE);
    if (!isObject(stamp) || stamp.status !== 200 || mediaTypeOf(stamp.type) !== TIME_STAMP_MEDIA_TYPE) return check('served', false, `${address}/timestamp does not answer with ${TIME_STAMP_MEDIA_TYPE}`);
    if (!sameBytes(stamp.body, answer.timeStamp)) return check('served', false, `${address}/timestamp does not serve the time stamp of the answers`);
    return check('served', true, 'the receipt, with no disclosure, and its time stamp are served at its address');
  } catch (e) {
    return check('served', false, `the address cannot be read: ${e instanceof Error ? e.message : String(e)}`);
  }
}

function argumentsOf(name, { set, answers, now, typeMetadata }) {
  if (!isObject(set) || !Array.isArray(set.items) || typeof set.sha256 !== 'string' || typeof set.governing_state !== 'string') throw new TypeError(`${name}: set is a test set, as loadTestSet gives it`);
  if (!isObject(answers) || !isObject(answers.items) || !(answers.authority instanceof Uint8Array) || !Array.isArray(answers.timeStampAuthorities) || answers.timeStampAuthorities.length === 0
    || !answers.timeStampAuthorities.every((r) => r instanceof Uint8Array) || !isObject(answers.issuer) || !isText(answers.issuer.name) || !isText(answers.issuer.organization_identifier)
    || !isObject(answers.build) || !isObject(answers.build.engine)
    || !Array.isArray(answers.standby) || answers.standby.length === 0 || answers.standby.length > MAX_STANDBY_FILES
    || !answers.standby.every((f) => isObject(f) && isText(f.file) && typeof f.body === 'string')) throw new TypeError(`${name}: answers are the answers of an issuer, as loadAnswers gives them`);
  if (answers.set?.sha256 !== set.sha256) throw new TypeError(`${name}: the answers are for another set`);
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new TypeError(`${name}: now is a Date`);
  if (!(typeMetadata instanceof Uint8Array)) throw new TypeError(`${name}: typeMetadata is the bytes of the receipt's type metadata file`);
}

/** The reference checker on one answer, with the test issuer list (`issuerList`) and the issuer's own document in hand. A throw of the checker is an answer too. */
async function read(answer, { anchors, roots, now, typeMetadata, fetchStatusList, fetchCrl }) {
  try {
    return await checkReceipt(answer.receipt, {
      ...anchors, now, checkClaims: checkReceiptClaims, typeMetadata, fetchStatusList, fetchCrl,
      document: answer.document, timeStamp: answer.timeStamp, timeStampAnchors: roots,
    });
  } catch (e) {
    return { verdict: 'not_valid', complete: false, issuer: null, claims: null, status: null, statusListIat: null, timeStamp: null, steps: [{ id: 'parse', ok: false, code: 'error', detail: e instanceof Error ? e.message : String(e) }] };
  }
}
const notOk = (result) => result.steps.filter((s) => s.ok !== true).map((s) => `${s.id}: ${s.code}`);
/** What the checker says of a receipt, in one line. */
const said = (result) => `${result.verdict}, ${result.complete ? 'complete' : 'not complete'}${result.status === null ? '' : `, status ${result.status}`}${notOk(result).length > 0 ? ` (${notOk(result).join('; ')})` : ''}`;
/** `do_not_rely` for the status alone: every step ran, and only the status step is not ok. */
const onlyTheStatus = (result) => result.verdict === 'do_not_rely' && result.complete === true && result.steps.every((s) => s.ok === true || s.id === 'status');
const anchorsOf = async (answers, set, now, subtle) => ({ issuerList: await testIssuerList({ issuer: { name: answers.issuer.name, organizationIdentifier: answers.issuer.organization_identifier }, authority: answers.authority, sealPolicies: answers.seal_policies, territory: set.governing_state, now, subtle }) });

/**
 * OBT-CHK-7.5-05: "the runner names two receipts of the test". Two of the plain receipts of the first run (a valid
 * one that corrects no sale), picked from the time of the run and the receipts themselves: nobody knows them before
 * the run, and the same run names the same two. `receipts` are `[{ id, receipt_sha256 }]` in the order of the set.
 */
function namedFor(time, receipts) {
  if (receipts.length < 2) return [];
  const digest = createHash('sha256').update(`${time}\n${receipts.map((r) => `${r.id} ${r.receipt_sha256}`).join('\n')}`).digest();
  const a = digest.readUInt32BE(0) % receipts.length;
  const b = (a + 1 + (digest.readUInt32BE(4) % (receipts.length - 1))) % receipts.length;
  return [receipts[Math.min(a, b)].id, receipts[Math.max(a, b)].id];
}
/** The plain receipts of a first run, in the order of the set: what the two named ones are picked from. */
const plainReceipts = (set, items) => set.items.flatMap((sale, i) => (sale.expects === 'receipt' && sale.status === 'valid' && sale.corrects === undefined && typeof items[i]?.receipt_sha256 === 'string' ? [{ id: sale.id, receipt_sha256: items[i].receipt_sha256 }] : []));
/** The seal (its base64 DER, in one form) that signed a status list token: the first certificate of its `x5c`; or null. */
export const sealOfList = (token) => {
  try {
    const header = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8'));
    return Array.isArray(header?.x5c) && typeof header.x5c[0] === 'string' && header.x5c[0] !== '' ? Buffer.from(header.x5c[0], 'base64').toString('base64') : null;
  } catch { return null; }
};

/**
 * OBT-CHK-7.5-09: the issuer's standby certificates, each read as the OBT host reads an upload of one (Part 3
 * OBT-RCP-9.6-08), and one for each seal that signs a status list that the first run read (9.6-01: "with each seal
 * certificate that signs its lists"). `seals` are those seals, each as sealOfList gives it. Each file is uploaded, in
 * thought, to the address of its seal key under STANDBY_TEST_FOLDER, whose registry holds that key for the issuer of
 * the answers: so the host's check reads that the seal names the issuer, reaches the test issuer list, is a seal, is
 * not revoked, and that the standby certificate meets 9.6-01, holds the key that the test list names (the test standby
 * key) and is valid now and until the seal ends. Answers `{ pass, checks }`. The Business Key test runs it too
 * (keyRun.mjs), on the seals of its status lists of keys.
 */
export async function standbyOf(answers, { issuerList, seals, now, fetchCrl, subtle }) {
  // The runner's own end of the test standby key: the end of its certificate's last second. No reader reads it (a
  // checker reads only the key, Part 5 Table 1); the runner uses the key no longer, so that a test list never names a
  // key whose certificate has ended.
  const ends = new Date(STANDBY_KEY_ENDS_MS).toISOString().replace('.000Z', 'Z');
  if (Math.floor(now.getTime() / 1000) * 1000 > STANDBY_KEY_ENDS_MS) {
    return { pass: false, checks: [check('key', false, `this version of the package can no longer run the test: the certificate of its test standby key ended at ${ends}. Run the test with a newer version, which names another key`)] };
  }
  const checks = [check('key', true, `the test issuer list names the test standby key, whose certificate ends at ${ends}`)];
  const kept = new Set();
  for (const { file, body } of answers.standby) {
    let certificates = null;
    try { const v = JSON.parse(body); if (Array.isArray(v) && v.length >= 2 && v.every((c) => typeof c === 'string' && c !== '')) certificates = v; } catch { /* not JSON: said below */ }
    if (certificates === null) { checks.push(check('upload', false, `${file} is no body of an upload of a standby certificate: a JSON array of the standby certificate, then the seal and its chain, in base64 DER (Part 3 OBT-RCP-9.6-08)`)); continue; }
    let key;
    try { key = await spkiSha256(new Uint8Array(Buffer.from(certificates[1], 'base64')), subtle); } catch {
      checks.push(check('upload', false, `${file}: its second certificate, the seal, is no certificate that can be read (Part 3 OBT-RCP-9.6-08)`));
      continue;
    }
    let answer;
    try {
      answer = await acceptStandbyCertificateUpload({
        uri: `${OBT_STATUS_BASE}${STANDBY_TEST_FOLDER}/standby/${key}`, body, current: null, now, issuerList, fetchCrl, subtle,
        registry: [{ folder: STANDBY_TEST_FOLDER, issuer: answers.issuer.organization_identifier, keys: [key] }],
      });
    } catch (e) { answer = { ok: false, status: 0, code: 'not_asked', detail: `the runner could not ask the host's check: ${e instanceof Error ? e.message : String(e)}` }; }
    checks.push(check('upload', answer.ok === true, answer.ok === true ? `${file}: the OBT host would keep it (Part 3 OBT-RCP-9.6-08)` : `${file}: the OBT host would refuse it (${answer.status} ${answer.code}): ${answer.detail}`));
    if (answer.ok === true) kept.add(Buffer.from(certificates[1], 'base64').toString('base64'));
  }
  const missing = [...seals].filter((seal) => !kept.has(seal)).length;
  checks.push(check('seals', seals.size > 0 && missing === 0, seals.size === 0 ? 'the first run read no status list of the issuer: no seal to hold a standby certificate to'
    : missing === 0 ? `each seal that signs a status list that the first run read has a standby certificate that the host would keep (${seals.size})`
      : `${missing} of the ${seals.size} seals that sign a status list that the first run read have no standby certificate that the host would keep (Part 3 OBT-RCP-9.6-01)`));
  return { pass: checks.every((c) => c.pass), checks };
}

/** The checks of a standby check, in their order: `key` alone when it does not pass; else `key`, 1 to MAX_STANDBY_FILES `upload`, then `seals`. */
export const standbyNamesHold = (checks) => {
  const names = checks.map((c) => c.name);
  if (names[0] !== 'key') return false;
  if (checks[0].pass === false) return names.length === 1;
  return names.length >= 3 && names.length - 2 <= MAX_STANDBY_FILES && names.at(-1) === 'seals' && names.slice(1, -1).every((n) => n === 'upload');
};

const isChecks = (checks) => Array.isArray(checks) && checks.length > 0 && checks.every((c) => isObject(c) && isText(c.name) && typeof c.pass === 'boolean' && typeof c.detail === 'string');

/**
 * What breaks an answer of runFirst for `set`, as texts: an empty list when it is one. It holds the form, one item
 * for each sale in the order of the set, each item's `pass` to its checks, the two named receipts to the runner's
 * own rule, and `pass` to all of it. It cannot hold that the run was made: the answer is plain data.
 */
export function validateFirstRun(first, set) {
  if (!isObject(first) || first.run !== 1 || !isTime(first.time) || !isText(first.issuer) || first.set !== set.sha256 || typeof first.type_metadata_sha256 !== 'string' || !HEX.test(first.type_metadata_sha256)
    || !Array.isArray(first.items) || !Array.isArray(first.named) || !isObject(first.standby) || typeof first.pass !== 'boolean') return ['the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'];
  const out = [];
  const roots = first.time_stamp_authorities;
  if (!Array.isArray(roots) || roots.length === 0 || !roots.every((r) => isObject(r) && typeof r.sha256 === 'string' && HEX.test(r.sha256) && Number.isInteger(r.stamps) && r.stamps >= 0)) out.push('time_stamp_authorities: the SHA-256 of each root and the number of its stamps');
  if (first.items.length !== set.items.length || !first.items.every((i, n) => isObject(i) && i.id === set.items[n].id && i.expects === set.items[n].expects)) { out.push('items: one item for each sale of the set, in its order'); return out; }
  first.items.forEach((i) => {
    const read = Object.hasOwn(i, 'receipt_sha256');
    if (!isChecks(i.checks) || i.pass !== i.checks.every((c) => c.pass)) out.push(`${i.id}: its checks, and pass when each one passes`);
    else if (read && (typeof i.receipt_sha256 !== 'string' || !HEX.test(i.receipt_sha256) || !isText(i.verdict) || typeof i.complete !== 'boolean' || !(i.status === null || isText(i.status))
      || !(i.status_list_iat === null || Number.isInteger(i.status_list_iat)) || !(i.address === null || isText(i.address)))) out.push(`${i.id}: what was read of its receipt`);
    // A status list that the first run read was signed before that run (five minutes of clock difference aside).
    else if (read && Number.isInteger(i.status_list_iat) && i.status_list_iat * 1000 > Date.parse(first.time) + 300000) out.push(`${i.id}: its status list is of a time after the run`);
  });
  if (!isChecks(first.standby.checks) || Object.keys(first.standby).length !== 2 || first.standby.pass !== first.standby.checks.every((c) => c.pass)
    || !standbyNamesHold(first.standby.checks)) out.push('standby: its checks (key, then each upload and seals, or key alone when it does not pass), and pass when each one passes (7.5-09)');
  if (out.length > 0) return out;
  if (!same(first.named, namedFor(first.time, plainReceipts(set, first.items)))) return ['named: the two receipts that the runner names for this run'];
  if (first.pass !== (first.items.every((i) => i.pass) && first.named.length === 2 && roots.every((r) => r.stamps > 0) && first.standby.pass)) out.push('pass is true exactly when every item passes, two receipts are named, each time-stamp root has a stamp, and the standby check passes');
  return out;
}

/**
 * The first run. `set` as `loadTestSet` gives it, `answers` as `loadAnswers` gives them, `now` the time of the run,
 * `typeMetadata` the bytes of the receipt's type metadata file, `engines` the checked list of tested engines (the
 * `listing` of `checkImplementations` of the VAT conformance package: `[{ engine: { id, version, data }, level }]`),
 * `fetchStatusList(uri)` and `fetchCrl(uri)` as the reference checker takes them, `fetchAddress(url, accept)` that
 * answers `{ status, type, body }` (the body as bytes).
 * It answers `{ run: 1, time, issuer, set, type_metadata_sha256, time_stamp_authorities, items, named, standby, pass }`:
 * for each sale its checks, each with `pass` and a `detail`, and for a receipt its SHA-256 (of the issuer-signed JWT);
 * for each time-stamp root of the answers the number of receipts whose stamp ends at it; the two receipts that the
 * issuer is to revoke before the second run; the standby check (7.5-09: `{ pass, checks }`, standbyOf). `pass` is true
 * when every sale passes, two receipts are named, no root is named that no stamp ends at, and the standby check passes.
 */
export async function runFirst({ set, answers, now, typeMetadata, engines, fetchStatusList, fetchCrl, fetchAddress, subtle = globalThis.crypto.subtle }) {
  argumentsOf('runFirst', { set, answers, now, typeMetadata });
  const anchors = await anchorsOf(answers, set, now, subtle);
  // Each status list that the checker reads in this run, for its seal (7.5-09). A read that fails is the checker's.
  const seals = new Set();
  const reading = async (uri) => {
    const token = await fetchStatusList(uri);
    const seal = typeof token === 'string' ? sealOfList(token) : null;
    if (seal !== null) seals.add(seal);
    return token;
  };
  const options = { anchors, roots: answers.timeStampAuthorities, now, typeMetadata, fetchStatusList: reading, fetchCrl };
  const results = new Map();
  for (const sale of set.items) {
    const answer = answers.items[sale.id];
    if (sale.expects === 'receipt' && isReceiptAnswer(answer)) results.set(sale.id, await read(answer, options));
  }
  const items = [];
  for (const sale of set.items) {
    const answer = answers.items[sale.id];
    if (sale.expects === 'no_receipt') {
      // OBT-CHK-7.5-03: "A refusal passes when it names the rule the set gives."
      const refusal = isObject(answer) && isObject(answer.refused);
      const pass = refusal && answer.refused.rule === sale.why.rule;
      items.push({ id: sale.id, expects: sale.expects, pass, checks: [check('refusal', pass, !refusal ? `the sale gets no receipt (${sale.why.rule}), and the answer is a receipt`
        : pass ? `refused by ${sale.why.rule}` : `the refusal names ${JSON.stringify(answer.refused.rule)}; the rule of the set is ${sale.why.rule}`)] });
      continue;
    }
    const result = results.get(sale.id);
    if (result === undefined) {
      items.push({ id: sale.id, expects: sale.expects, pass: false, checks: [check('receipt', false, `the sale gets a receipt, and the answer is a refusal (${JSON.stringify(answer?.refused?.rule ?? null)})`)] });
      continue;
    }
    const corrected = sale.status === 'corrected';
    const checks = [];
    // OBT-CHK-7.5-04: `valid` with `complete` true; or, for the receipt that the set names as corrected, the status corrected.
    checks.push(check('checker', corrected ? onlyTheStatus(result) && result.status === 'corrected' : result.verdict === 'valid' && result.complete === true, `the reference checker: ${said(result)}`));
    checks.push(check('issuer', result.issuer?.anchored === true && result.issuer.id === answers.issuer.organization_identifier, `the seal names ${JSON.stringify(result.issuer?.id ?? null)}; the issuer of the answers is ${answers.issuer.organization_identifier}`));
    if (isObject(result.claims)) {
      const differences = claimDifferences(sale, result.claims);
      checks.push(check('claims', differences.length === 0, differences.length === 0 ? 'the claims hold what the sale decides' : differences.join('; ')));
      const engine = engineProblem(result.claims, answers.build, engines);
      checks.push(check('engine', engine === null, engine ?? 'the engine of the build, listed at Level 1 or above'));
      const domain = domainProblem(result.claims);
      checks.push(check('domain', domain === null, domain ?? 'the address of the receipt and its status list are on the issuer\'s own domain'));
      checks.push(await servedCheck(answer, result.claims, fetchAddress));
    } else checks.push(check('claims', false, 'no claims were read'));
    // OBT-CHK-5.4-01: the pair of a note and the receipt that it corrects, on both sales of the pair.
    const pairs = [...(sale.corrects === undefined ? [] : [[sale.id, sale.corrects]]), ...set.items.filter((i) => i.corrects === sale.id).map((i) => [i.id, sale.id])];
    for (const [noteId, otherId] of pairs) {
      const note = results.get(noteId)?.claims;
      const other = results.get(otherId)?.claims;
      const pair = isObject(note) && isObject(other) ? checkPreceding(note, other) : { ok: false, code: 'no claims of both receipts were read' };
      checks.push(check('preceding', pair.ok === true, pair.ok === true ? `the receipt of ${noteId} names the receipt of ${otherId} in preceding` : `the receipt of ${noteId} and the receipt of ${otherId}: ${pair.code}`));
    }
    items.push({
      id: sale.id, expects: sale.expects, pass: checks.every((c) => c.pass), checks,
      verdict: result.verdict, complete: result.complete, status: result.status, status_list_iat: result.statusListIat,
      address: isObject(result.claims?.document) && typeof result.claims.document.address === 'string' ? result.claims.document.address : null,
      receipt_sha256: sha256Hex(jwtOf(answer.receipt)),
    });
  }
  // The roots of the time-stamp provider: each one that the answers name is the root of a stamp. With one root the
  // stamps that held are its own; with more, each receipt is read once more for each root alone.
  const roots = [];
  for (const root of answers.timeStampAuthorities) {
    let stamps = 0;
    for (const [id, result] of results) {
      const alone = answers.timeStampAuthorities.length === 1 ? result : await read(answers.items[id], { ...options, roots: [root] });
      if (alone.timeStamp !== null && alone.timeStamp !== undefined) stamps += 1;
    }
    roots.push({ sha256: sha256Hex(root), stamps });
  }
  const standby = await standbyOf(answers, { issuerList: anchors.issuerList, seals, now, fetchCrl, subtle });
  const time = now.toISOString();
  const named = namedFor(time, plainReceipts(set, items));
  return {
    run: 1, time, issuer: answers.issuer.organization_identifier, set: set.sha256, type_metadata_sha256: sha256Hex(typeMetadata), time_stamp_authorities: roots, items, named, standby,
    pass: items.every((i) => i.pass) && named.length === 2 && roots.every((r) => r.stamps > 0) && standby.pass,
  };
}

/**
 * The second run (OBT-CHK-7.5-05), after the issuer revoked the two receipts that `first` (the answer of runFirst)
 * names. It answers `{ run: 2, time, issuer, set, items, pass }`: one item for EVERY receipt of the first run. Each
 * one is the same receipt as in the first run (by its SHA-256) and is read from a status list whose time (`iat`, in
 * whole seconds) is after the time of the first run; the two named ones pass when they read as revoked, every other
 * one when it reads as in the first run.
 */
export async function runSecond({ set, answers, first, now, typeMetadata, fetchStatusList, fetchCrl, subtle = globalThis.crypto.subtle }) {
  argumentsOf('runSecond', { set, answers, now, typeMetadata });
  const problems = isObject(first) ? validateFirstRun(first, set) : ['the first run is no object'];
  if (problems.length > 0) throw new TypeError(`runSecond: first is the answer of runFirst for this set (${problems[0]})`);
  if (first.issuer !== answers.issuer.organization_identifier) throw new TypeError('runSecond: the first run is of another issuer than the answers');
  const namedAt = Date.parse(first.time);
  if (now.getTime() <= namedAt) throw new TypeError('runSecond: now is after the first run');
  const anchors = await anchorsOf(answers, set, now, subtle);
  const items = [];
  for (const before of first.items) {
    if (!Object.hasOwn(before, 'receipt_sha256')) continue;
    const answer = answers.items[before.id];
    const named = first.named.includes(before.id);
    if (!isReceiptAnswer(answer)) {
      items.push({ id: before.id, named, pass: false, checks: [check('receipt', false, 'the first run read a receipt of this sale, and the answer is no receipt now')] });
      continue;
    }
    const digest = sha256Hex(jwtOf(answer.receipt));
    const result = await read(answer, { anchors, roots: answers.timeStampAuthorities, now, typeMetadata, fetchStatusList, fetchCrl });
    const checks = [check('same', digest === before.receipt_sha256, digest === before.receipt_sha256 ? 'the receipt of the first run' : 'another receipt than the one of the first run')];
    // "from status lists signed after the runner named them": the list's own time, in whole seconds, after the time of the first run.
    checks.push(check('list', typeof result.statusListIat === 'number' && result.statusListIat * 1000 > namedAt,
      typeof result.statusListIat !== 'number' ? 'no status list was read' : `the status list was signed at ${new Date(result.statusListIat * 1000).toISOString()}; the receipts were named at ${first.time}`));
    if (named) checks.push(check('revoked', onlyTheStatus(result) && REVOKED_STATUSES.includes(result.status), `the reference checker: ${said(result)}; the receipt was named to be revoked`));
    else checks.push(check('unchanged', result.verdict === before.verdict && result.status === before.status && result.complete === before.complete, `the reference checker: ${said(result)}; in the first run: ${before.verdict}, ${before.complete ? 'complete' : 'not complete'}, status ${before.status}`));
    items.push({ id: before.id, named, pass: checks.every((c) => c.pass), checks, verdict: result.verdict, complete: result.complete, status: result.status, status_list_iat: result.statusListIat, receipt_sha256: digest });
  }
  return { run: 2, time: now.toISOString(), issuer: first.issuer, set: first.set, items, pass: first.named.length === 2 && items.length > 0 && items.every((i) => i.pass) };
}

/**
 * What breaks an answer of runSecond after `first` (a first run that `validateFirstRun` takes), as texts: an empty
 * list when it is one. One item for every receipt of the first run, in its order; `named` as the first run named;
 * the checks of each; a time after the first run; and `pass` to all of it.
 */
export function validateSecondRun(second, first) {
  if (!isObject(second) || second.run !== 2 || !isTime(second.time) || second.issuer !== first.issuer || second.set !== first.set || !Array.isArray(second.items) || typeof second.pass !== 'boolean') return ['the second run: run 2, its time, the issuer and the set of the first run, the items and pass'];
  const out = [];
  if (Date.parse(second.time) <= Date.parse(first.time)) out.push('the second run is after the first run');
  const receipts = first.items.filter((i) => Object.hasOwn(i, 'receipt_sha256'));
  if (second.items.length !== receipts.length || !second.items.every((i, n) => isObject(i) && i.id === receipts[n].id && i.named === first.named.includes(i.id))) { out.push('items: one item for each receipt of the first run, in its order, named as the first run named'); return out; }
  second.items.forEach((i, n) => {
    if (!isChecks(i.checks) || i.pass !== i.checks.every((c) => c.pass)) { out.push(`${i.id}: its checks, and pass when each one passes`); return; }
    const names = i.checks.map((c) => c.name).join(', ');
    if (names === 'receipt') { if (i.pass) out.push(`${i.id}: an answer that is no receipt does not pass`); return; }
    if (names !== `same, list, ${i.named ? 'revoked' : 'unchanged'}`) out.push(`${i.id}: the checks same, list, and revoked for a named receipt or unchanged for another`);
    else if (typeof i.receipt_sha256 !== 'string' || !HEX.test(i.receipt_sha256) || (i.pass && i.receipt_sha256 !== receipts[n].receipt_sha256) || !isText(i.verdict) || typeof i.complete !== 'boolean'
      || !(i.status === null || isText(i.status)) || !(i.status_list_iat === null || Number.isInteger(i.status_list_iat))) out.push(`${i.id}: what was read of its receipt`);
    else if (i.pass && (!(i.status_list_iat * 1000 > Date.parse(first.time)) || (i.named ? !REVOKED_STATUSES.includes(i.status) : i.status !== receipts[n].status))) out.push(`${i.id}: it passes, and what was read does not say so`);
  });
  if (out.length === 0 && second.pass !== (first.named.length === 2 && second.items.length > 0 && second.items.every((i) => i.pass))) out.push('pass is true exactly when two receipts were named and every item passes');
  return out;
}
