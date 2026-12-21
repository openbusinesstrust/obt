// The answers of an issuer to the test set (OBT Part 6 OBT-CHK-7.5-03): "hands the runner, for each sale, that
// document, its receipt and the receipt's time stamp, or its refusal with the rule it names, in an answers folder
// (`obt-issuer-test-answers/v0`)".
// The folder holds `answers.json` and the files that it names: the issuer's test certification authority (7.5-02),
// the root certificates of the time-stamp provider that it will use, a standby certificate for each seal that signs
// its test status lists (7.5-09: the body that it would upload, Part 3 OBT-RCP-9.6-08), and for each sale its own
// document, the receipt (an SD-JWT) and the receipt's time stamp; or `{ refused: { rule } }`.
// validateAnswers checks the form against a set. loadAnswers reads the folder. Whether an answer is RIGHT is the
// runner's matter (run.mjs): an answers file of the right form can fail every sale. The answers of Business Keys
// (keyAnswers.mjs) take the same safe reader (readAnswersFolder) and the same standby files (standbyProblem,
// readStandbyFiles).
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { repeatedJsonMember, strayMemberOf } from '@openbusinesstrust/vat-conformance';

export const ANSWERS_FORMAT = 'obt-issuer-test-answers/v0';
/** The name of the answers file in an answers folder. */
export const ANSWERS_FILE = 'answers.json';
/** The most bytes of one file of an answers folder, and the most time-stamp authorities. */
export const MAX_ANSWER_FILE_BYTES = 16 * 1024 * 1024;
export const MAX_TIME_STAMP_AUTHORITIES = 8;
/**
 * The most standby certificates of an answers folder: one for each seal that signs the issuer's test status lists
 * (7.5-09).
 */
export const MAX_STANDBY_FILES = 8;
/** An answers file names at most this many certificate policies of the issuer's seals (Part 5 Table 3: 1 to 8). */
export const MAX_SEAL_POLICIES = 8;
/** A certificate policy OID in dotted decimal, as the issuer list takes one; never anyPolicy (2.5.29.32.0). */
const POLICY_OID = /^(?:[01]\.(?:[0-9]|[1-3][0-9])|2\.(?:0|[1-9][0-9]{0,38}))(?:\.(?:0|[1-9][0-9]{0,38}))*$/u;
const isPolicyOid = (v) => typeof v === 'string' && v.length <= 128 && POLICY_OID.test(v) && v !== '2.5.29.32.0';
/**
 * 1 to MAX_SEAL_POLICIES certificate policy OIDs, each once: the form of `seal_policies` in the answers and in a
 * report.
 */
export const isSealPolicies = (v) => Array.isArray(v) && v.length >= 1 && v.length <= MAX_SEAL_POLICIES && [...v].every(isPolicyOid) && new Set(v).size === v.length;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v !== '' && v === v.trim();
const hasOnly = (o, names) => isObject(o) && Object.keys(o).length === names.length && names.every((n) => Object.hasOwn(o, n));
/**
 * The name of a file of the folder: parts of letters, digits, `.`, `_` and `-` that start with a letter or a digit,
 * joined by `/`. So no part is `..`, and no name starts at the root.
 */
const FILE = /^[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9][A-Za-z0-9._-]*)*$/;
export const isFile = (v) => typeof v === 'string' && v.length <= 200 && FILE.test(v);
const HEX = /^[0-9a-f]{64}$/;
/** An SD-JWT as a text: the letters of base64url, `.` and `~`. */
const SD_JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+(?:~[A-Za-z0-9_-]*)*$/;

/**
 * What breaks the form of an answers file for `set` (a set as `loadTestSet` gives it), as texts: an empty list when
 * it has its form. It reads no file.
 */
export function validateAnswers(answers, set) {
  const top = ['format', 'issuer', 'build', 'test_authority', 'seal_policies', 'time_stamp_authorities', 'standby', 'set', 'items'];
  if (!hasOnly(answers, top)) return ['an answers file has format, issuer, build, test_authority, seal_policies, time_stamp_authorities, standby, set and items'];
  const out = [];
  if (answers.format !== ANSWERS_FORMAT) out.push(`format is ${ANSWERS_FORMAT}`);
  if (!hasOnly(answers.issuer, ['name', 'organization_identifier']) || !isText(answers.issuer.name) || !isText(answers.issuer.organization_identifier)) out.push('issuer: its name and its organization_identifier');
  // OBT-CHK-7.5-01: the build is the engine that its receipts name.
  if (!hasOnly(answers.build, ['engine']) || !hasOnly(answers.build.engine, ['id', 'version', 'data']) || !['id', 'version', 'data'].every((n) => isText(answers.build.engine[n]))) out.push('build: the engine that the receipts name (id, version, data)');
  if (!isFile(answers.test_authority)) out.push('test_authority is the file of the certificate of the test authority');
  // Part 3 OBT-RCP-10-08: the certificate policies of the seal certificates that the test authority issues to the
  // issuer. The test issuer list names them for the issuer's service (Part 5 Table 3, `OBTSealPolicies`).
  const policies = answers.seal_policies;
  if (!isSealPolicies(policies)) out.push(`seal_policies: 1 to ${MAX_SEAL_POLICIES} certificate policy OIDs of the test authority's seal certificates, in dotted decimal, each once, and never anyPolicy`);
  const roots = answers.time_stamp_authorities;
  // Each file once, also on a file system that does not tell a capital letter from a small one.
  if (!Array.isArray(roots) || roots.length < 1 || roots.length > MAX_TIME_STAMP_AUTHORITIES || ![...roots].every(isFile) || new Set(roots.map((r) => r.toLowerCase())).size !== roots.length) out.push(`time_stamp_authorities: 1 to ${MAX_TIME_STAMP_AUTHORITIES} files, each once`);
  const standby = standbyProblem(answers.standby);
  if (standby !== null) out.push(standby);
  if (!hasOnly(answers.set, ['version', 'sha256']) || !isText(answers.set.version) || typeof answers.set.sha256 !== 'string' || !HEX.test(answers.set.sha256)) out.push('set: the version of the test set and the SHA-256 of its file');
  else if (answers.set.version !== set.version || answers.set.sha256 !== set.sha256) out.push(`set: the answers are for the set ${answers.set.version} (SHA-256 ${answers.set.sha256}); the set in hand is ${set.version} (SHA-256 ${set.sha256})`);
  if (!isObject(answers.items)) { out.push('items: one answer for each sale of the set, by its id'); return out; }
  const ids = set.items.map((i) => i.id);
  for (const id of ids) if (!Object.hasOwn(answers.items, id)) out.push(`items: no answer for the sale ${id}`);
  for (const id of Object.keys(answers.items)) {
    if (!ids.includes(id)) { out.push('items: an answer for a sale that the set does not have'); continue; }
    const a = answers.items[id];
    const refusal = hasOnly(a, ['refused']) && hasOnly(a.refused, ['rule']) && isText(a.refused.rule);
    const receipt = hasOnly(a, ['document', 'receipt', 'time_stamp']) && isFile(a.document) && isFile(a.receipt) && isFile(a.time_stamp);
    if (!refusal && !receipt) out.push(`items.${id}: the files document, receipt and time_stamp, or refused with its rule`);
  }
  return out;
}

/**
 * Reads an answers folder for `set`: the answers, with the bytes of each file. `authority` is the certificate of the
 * test authority, `timeStampAuthorities` the roots of the time-stamp provider, `standby` each standby file as
 * `{ file, body }` (the body as text), and each answer of `items` is `{ document, documentFile, receipt, timeStamp }`
 * (the receipt as text) or `{ refused: { rule } }`. A wrong argument is a TypeError. Else it throws an Error that names
 * the file when `answers.json` is not there, is not UTF-8 or not I-JSON, or has not its form; or when a file that it
 * names cannot be read, is reached through a symbolic link below the folder, is no plain file, is empty, or is larger
 * than MAX_ANSWER_FILE_BYTES; or when a receipt is no SD-JWT as a text, or a standby file is not UTF-8.
 */
export function loadAnswers(folder, set) {
  if (typeof folder !== 'string' || folder === '') throw new TypeError('loadAnswers: folder is the path of the answers folder, a text');
  if (!isObject(set) || !Array.isArray(set.items) || typeof set.sha256 !== 'string') throw new TypeError('loadAnswers: set is a test set, as loadTestSet gives it');
  const { read, answers } = readAnswersFolder(folder);
  const problems = validateAnswers(answers, set);
  if (problems.length > 0) throw new Error(`${ANSWERS_FILE}: ${problems.join('; ')}`);
  const items = {};
  for (const sale of set.items) {
    const a = answers.items[sale.id];
    if (Object.hasOwn(a, 'refused')) { items[sale.id] = { refused: { rule: a.refused.rule } }; continue; }
    // The receipt as a text: an SD-JWT.
    const receipt = sdJwtTextOf(read(a.receipt), a.receipt);
    items[sale.id] = { document: read(a.document), documentFile: a.document, receipt, timeStamp: read(a.time_stamp) };
  }
  return { ...answers, authority: read(answers.test_authority), timeStampAuthorities: answers.time_stamp_authorities.map(read), standby: readStandbyFiles(read, answers.standby), items };
}

/**
 * The safe reader of an answers folder, for both tests (receipts here, Business Keys in keyAnswers.mjs): `read(name)`
 * gives the bytes of a file of the folder, and `answers` the parsed `answers.json`. A file is looked at before it is
 * opened: a link (also one of the folders above it, below the answers folder), a folder, a pipe or a device is refused,
 * and so is a file that is too large or empty; only then is it read. It throws an Error that names the file when
 * `answers.json` is not there, is not UTF-8, not JSON, or not I-JSON.
 */
export function readAnswersFolder(folder) {
  let root;
  try { root = realpathSync(folder); } catch (e) { throw new Error(`${ANSWERS_FILE}: the answers folder cannot be read (${e?.code ?? 'error'})`); }
  const read = (name) => {
    const at = join(root, name);
    let real;
    let file;
    try { real = realpathSync(at); file = lstatSync(at); } catch (e) { throw new Error(`${name} cannot be read (${e?.code ?? 'error'})`); }
    if (real !== at) throw new Error(`${name} is reached through a link; a file of the answers is a plain file under the answers folder`);
    if (!file.isFile()) throw new Error(`${name} cannot be read (${file.isDirectory() ? 'EISDIR' : 'not a plain file'})`);
    if (file.size > MAX_ANSWER_FILE_BYTES) throw new Error(`${name} is larger than ${MAX_ANSWER_FILE_BYTES} bytes`);
    if (file.size === 0) throw new Error(`${name} is empty`);
    try { return new Uint8Array(readFileSync(at)); } catch (e) { throw new Error(`${name} cannot be read (${e?.code ?? 'error'})`); }
  };
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(read(ANSWERS_FILE)); } catch (e) { throw new Error(e instanceof TypeError ? `${ANSWERS_FILE} is not UTF-8` : `${ANSWERS_FILE}: ${e.message}`); }
  let answers;
  try { answers = JSON.parse(text); } catch { throw new Error(`${ANSWERS_FILE} is not JSON`); }
  const twice = repeatedJsonMember(text);
  if (twice !== null) throw new Error(`${ANSWERS_FILE}: the member "${twice}" is written twice in one object`);
  const stray = strayMemberOf(answers);
  if (stray !== null) throw new Error(`${ANSWERS_FILE}: ${stray.inName ? `a member name${stray.at === '' ? '' : ` of ${stray.at}`}` : stray.at} holds ${stray.holds} (not I-JSON, RFC 7493 clause 2.1)`);
  return { read, answers };
}

/**
 * OBT-CHK-7.5-09, for both tests: `standby` names a standby certificate for each seal that signs the issuer's test
 * status lists, each in the body that it would upload to the OBT host (Part 3 OBT-RCP-9.6-08). What is wrong, as a
 * text; null when it has its form. What a file holds is the runner's matter (standbyOf in run.mjs).
 */
export function standbyProblem(standby) {
  // Each file once, also on a file system that does not tell a capital letter from a small one.
  if (Array.isArray(standby) && standby.length >= 1 && standby.length <= MAX_STANDBY_FILES && [...standby].every(isFile) && new Set(standby.map((f) => f.toLowerCase())).size === standby.length) return null;
  return `standby: 1 to ${MAX_STANDBY_FILES} files, each once: the standby certificate of each seal that signs the issuer's status lists, as the OBT host takes it`;
}

/**
 * Each standby file of an answers folder as `{ file, body }`, the body as a text (UTF-8), as the OBT host takes the
 * body of an upload (Part 3 OBT-RCP-9.6-08). A byte order mark stays in the body: the host reads the bytes that it
 * gets. `read` is the reader of readAnswersFolder. It throws an Error that names a file that is not UTF-8.
 */
export function readStandbyFiles(read, names) {
  return names.map((file) => {
    const bytes = read(file);
    try { return { file, body: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes) }; } catch { throw new Error(`${file} is not UTF-8`); }
  });
}

/**
 * An SD-JWT as a text: the letters of base64url, `.` and `~`. One line end after it (a line feed, or a carriage return
 * and a line feed) is the file's.
 */
export function sdJwtTextOf(bytes, name) {
  const text = Buffer.from(bytes).toString('latin1').replace(/\r?\n$/, '');
  if (!SD_JWT.test(text)) throw new Error(`${name} is not an SD-JWT as a text`);
  return text;
}
