// The answers of an issuer to the Business Key test (OBT Part 6 OBT-CHK-7.5-06): "The issuer shall hand the runner, in
// an answers folder (`obt-issuer-test-key-answers/v0`): the two keys as issued, with every disclosure and no KB-JWT
// (Part 1 OBT-KEY-6.1-01); those facts; those identifiers; whether its own seal is qualified; its test authority and
// its seal policies (7.5-02); the build (7.5-01); and a standby certificate for each seal that signs its test status
// lists (7.5-09)."
// The folder holds `answers.json` and the files that it names: the certificate of the issuer's test certification
// authority, the two keys and the standby certificates (the body that it would upload, Part 3 OBT-RCP-9.6-08).
// validateKeyAnswers checks the form; loadKeyAnswers reads the folder, with the same safe reader and the same standby
// files as the answers of receipts. Whether an answer is RIGHT is the runner's matter (keyRun.mjs).
import { ISSUER_LIST_FACTS } from '@openbusinesstrust/checker/issuer-list';
import { ANSWERS_FILE, isFile, isSealPolicies, MAX_SEAL_POLICIES, readAnswersFolder, readStandbyFiles, sdJwtTextOf, standbyProblem } from './answers.mjs';
import { isObject } from './basics.mjs';

export const KEY_ANSWERS_FORMAT = 'obt-issuer-test-key-answers/v0';
/** 7.5-06: "the issuer shall make two keys for its own business". */
export const KEY_COUNT = 2;
/** The ids of the two keys in a run: the first file of `keys` is `key-1`, the second `key-2`. */
export const KEY_IDS = Object.freeze(['key-1', 'key-2']);

/**
 * OBT Part 5 Table 2: an issuer's `organizationIdentifier` is `VAT` or `NTR`, a country code, `-` and an identifier
 * (ETSI EN 319 412-1 clause 5.1.4), the one its seal certificate names. Its characters are those of OBT Part 1 Annex
 * A.1: a VAT number as `iss_reg_id` holds it; a register's identifier as `organizationId` holds it.
 */
const ISSUER_ID = /^(?:VAT([A-Z]{2})-([0-9A-Z+*]{2,15})|NTR([A-Z]{2})-([0-9A-Za-z+*./-]{1,35}))$/;
/**
 * The form (`VAT` or `NTR`), the country code and the identifier of a seal's organizationIdentifier; null for another.
 */
const sealIdOf = (id) => {
  const m = typeof id === 'string' ? ISSUER_ID.exec(id) : null;
  if (m === null) return null;
  return m[1] !== undefined ? { form: 'VAT', country: m[1], number: m[2] } : { form: 'NTR', country: m[3], number: m[4] };
};
const ISSUER_PROBLEM = 'issuer: its legal name, its organization_identifier (VAT or NTR, a country code, - and an identifier: OBT Part 5 Table 2) and seal_qualified (true or false)';
const isText = (v) => typeof v === 'string' && v !== '' && v === v.trim();
const hasOnly = (o, names) => isObject(o) && Object.keys(o).length === names.length && names.every((n) => Object.hasOwn(o, n));
/**
 * The facts that the issuer asks to be listed for: 1 or more names of the issuer list's facts (Part 5 Table 3,
 * `OBTFacts`), each once.
 */
export const isKeyFacts = (v) => Array.isArray(v) && v.length >= 1 && v.length <= ISSUER_LIST_FACTS.length && [...v].every((f) => ISSUER_LIST_FACTS.includes(f)) && new Set(v).size === v.length;

/**
 * What breaks the form of a Business Key answers file, as texts: an empty list when it has its form. It reads no file.
 */
export function validateKeyAnswers(answers) {
  const top = ['format', 'issuer', 'identifiers', 'build', 'test_authority', 'seal_policies', 'facts', 'standby', 'keys'];
  if (!hasOnly(answers, top)) return [`an answers file of Business Keys has ${top.slice(0, -1).join(', ')} and keys`];
  const out = [];
  if (answers.format !== KEY_ANSWERS_FORMAT) out.push(`format is ${KEY_ANSWERS_FORMAT}`);
  if (!hasOnly(answers.issuer, ['name', 'organization_identifier', 'seal_qualified']) || !isText(answers.issuer.name) || territoryOfIdentifier(answers.issuer.organization_identifier) === null
    || typeof answers.issuer.seal_qualified !== 'boolean') out.push(ISSUER_PROBLEM);
  else {
    const problem = identifiersProblem(answers.issuer, answers.identifiers);
    if (problem !== null) out.push(problem);
  }
  // OBT-CHK-7.5-01: for Business Keys, the build is the name and version of the software that issues them.
  if (!hasOnly(answers.build, ['software']) || !hasOnly(answers.build.software, ['name', 'version']) || !['name', 'version'].every((n) => isText(answers.build.software[n]))) out.push('build: the software that issues the keys (name, version)');
  if (!isFile(answers.test_authority)) out.push('test_authority is the file of the certificate of the test authority');
  if (!isSealPolicies(answers.seal_policies)) out.push(`seal_policies: 1 to ${MAX_SEAL_POLICIES} certificate policy OIDs of the test authority's seal certificates, in dotted decimal, each once, and never anyPolicy`);
  if (!isKeyFacts(answers.facts)) out.push(`facts: 1 or more of ${ISSUER_LIST_FACTS.join(', ')}, each once`);
  // Every key states these members (OBT Part 1 OBT-KEY-5.3-01 to 5.3-03, M): a key whose issuer is not listed for them
  // is cut.
  else if (!KEY_MEMBERS_STATED.every((f) => answers.facts.includes(f))) out.push(`facts: among them ${KEY_MEMBERS_STATED.join(', ')}, which every key states (OBT Part 1 Annex A.1)`);
  // OBT-CHK-7.5-09: a standby certificate for each seal that signs the issuer's test status lists of keys.
  const standby = standbyProblem(answers.standby);
  if (standby !== null) out.push(standby);
  const keys = answers.keys;
  // Each file once, also on a file system that does not tell a capital letter from a small one.
  if (!Array.isArray(keys) || keys.length !== KEY_COUNT || ![...keys].every(isFile) || new Set(keys.map((k) => k.toLowerCase())).size !== keys.length) out.push(`keys: ${KEY_COUNT} files, each once`);
  return out;
}

/**
 * Reads a Business Key answers folder: the answers, with `authority` the bytes of the test authority's certificate,
 * `standby` each standby file as `{ file, body }` (as loadAnswers gives them) and `keys` the two keys as texts, in the
 * order of the file (`key-1`, `key-2`). A wrong argument is a TypeError. Else it throws an Error that names the file,
 * as loadAnswers does, and when the answers have not their form, a key is no SD-JWT as a text, or a standby file is not
 * UTF-8.
 */
export function loadKeyAnswers(folder) {
  if (typeof folder !== 'string' || folder === '') throw new TypeError('loadKeyAnswers: folder is the path of the answers folder, a text');
  const { read, answers } = readAnswersFolder(folder);
  const problems = validateKeyAnswers(answers);
  if (problems.length > 0) throw new Error(`${ANSWERS_FILE}: ${problems.join('; ')}`);
  return { ...answers, authority: read(answers.test_authority), standby: readStandbyFiles(read, answers.standby), keys: answers.keys.map((file) => sdJwtTextOf(read(file), file)) };
}

/** The identifiers of a business that a key can state (Part 1 Annex A.1), each a member of `business`. */
export const KEY_IDENTIFIERS = Object.freeze(['tax_id', 'vat_id', 'euid', 'lei']);
/**
 * The members that every key states (Part 1 OBT-KEY-5.3-01 to 5.3-03): the facts that the issuer asks to be listed for
 * hold them.
 */
export const KEY_MEMBERS_STATED = Object.freeze(['business.country', 'business.legal_form', 'business.name']);
/**
 * One country under two codes: Greece is `EL` in a VAT number, a tax identifier and an EUID (Part 1 OBT-KEY-4-04) and
 * `GR` in `business.country`; Northern Ireland's VAT numbers are `XI`, in the United Kingdom (`GB`).
 */
const COUNTRY_OF = Object.freeze({ EL: 'GR', XI: 'GB' });
const sameCountry = (a, b) => typeof a === 'string' && typeof b === 'string' && (COUNTRY_OF[a] ?? a) === (COUNTRY_OF[b] ?? b);
/** The identifier after the register's code in an EUID (`DEK1101R.HRB12345`: `HRB12345`). */
const euidNumberOf = (euid) => euid.slice(euid.indexOf('.') + 1);

/**
 * 7.5-06: "The answers shall name the identifiers of the issuer's own business that its keys state, at least one,
 * among them the one that its seal names: `business.vat_id` for `VAT` (the country code and the identifier), or
 * `business.euid` for `NTR` (the identifier after the register's code). [...] A seal that is not qualified names the
 * issuer in the VAT form (Part 1 clause 10.1)." What is wrong, as a text; null when the identifiers have their form and
 * the seal's own is among them. Whether they are the issuer's is the list operator's matter (7.5-07).
 */
export function identifiersProblem(issuer, identifiers) {
  const seal = sealIdOf(issuer?.organization_identifier);
  if (seal === null) return ISSUER_PROBLEM;
  if (issuer.seal_qualified === false && seal.form !== 'VAT') return `issuer: a seal that is not qualified names the issuer in the VAT form (OBT Part 1 clause 10.1), and ${issuer.organization_identifier} is not`;
  const names = isObject(identifiers) ? Object.keys(identifiers) : [];
  if (names.length === 0 || !names.every((n) => KEY_IDENTIFIERS.includes(n) && isText(identifiers[n]) && identifiers[n].length <= 64)) return `identifiers: 1 to ${KEY_IDENTIFIERS.length} of ${KEY_IDENTIFIERS.join(', ')}, each a text`;
  const own = seal.form === 'VAT' ? 'vat_id' : 'euid';
  const id = identifiers[own];
  const carries = typeof id === 'string' && sameCountry(id.slice(0, 2), seal.country) && (own === 'vat_id' ? id.slice(2) : euidNumberOf(id)) === seal.number;
  return carries ? null : `identifiers: the seal names ${issuer.organization_identifier}, so ${own} is there and carries ${seal.number} of ${seal.country}`;
}

/**
 * 7.5-06: each key names the issuer's own business: "Each key shall state exactly the identifiers that the answers
 * name, each as they name it, its `business.country` shall be the country of the seal, and its `business.name` the
 * issuer's name. For `business.lei`, GLEIF gives a jurisdiction of that country." `answers` hold `issuer` and
 * `identifiers` (as validateKeyAnswers holds them); `claims` are the claims of the key as the reference checker gives
 * them back (`business` at their top); `gleif` is what GLEIF answered for the key's `business.lei`, or null. With
 * `gleifAnswered` false (GLEIF gave no answer: the runner's check `answered`), the LEI's jurisdiction is not judged
 * here. What is wrong, as a text; null when the key names that business.
 */
export function ownBusinessProblem(answers, claims, gleif = null, { gleifAnswered = true } = {}) {
  const seal = sealIdOf(answers?.issuer?.organization_identifier);
  if (seal === null || !isObject(answers.identifiers)) return 'the answers name no business: an issuer of VAT or NTR, a country code, - and an identifier, and the identifiers of its business';
  const named = answers.identifiers;
  const business = isObject(claims?.business) ? claims.business : {};
  const said = [];
  for (const n of KEY_IDENTIFIERS) {
    const stated = Object.hasOwn(business, n) && business[n] !== undefined;
    if (Object.hasOwn(named, n) && !stated) said.push(`it does not state business.${n}`);
    else if (!Object.hasOwn(named, n) && stated) said.push(`it states business.${n} ${JSON.stringify(business[n])}, which the answers do not name`);
    else if (stated && business[n] !== named[n]) said.push(`business.${n} is ${JSON.stringify(business[n])}, not ${JSON.stringify(named[n])}`);
  }
  if (!sameCountry(business.country, seal.country)) said.push(`business.country is ${JSON.stringify(business.country ?? null)}, not ${seal.country}`);
  if (business.name !== answers.issuer.name) said.push(`business.name is ${JSON.stringify(business.name ?? null)}, not ${JSON.stringify(answers.issuer.name)}`);
  if (Object.hasOwn(business, 'lei') && business.lei !== undefined && gleifAnswered && isObject(gleif) && gleif.found === false) said.push(`GLEIF holds no LEI ${business.lei}`);
  else if (Object.hasOwn(business, 'lei') && business.lei !== undefined && gleifAnswered) {
    const jurisdiction = isObject(gleif) && typeof gleif.jurisdiction === 'string' ? gleif.jurisdiction : null;
    // GLEIF's jurisdiction: ISO 3166-1, or ISO 3166-2 with its country first.
    if (jurisdiction === null || !sameCountry(jurisdiction.split('-')[0], seal.country)) said.push(`GLEIF gives the jurisdiction ${JSON.stringify(jurisdiction)} for business.lei, not ${seal.country}`);
  }
  return said.length === 0 ? null : `the key names another business than the issuer's own (${answers.issuer.organization_identifier}): ${said.join('; ')}`;
}

/**
 * The State of the test list of a Business Key test: the country code of the issuer's organizationIdentifier; null for
 * one that is not VAT or NTR, a country code, - and an identifier.
 */
export const territoryOfIdentifier = (organizationIdentifier) => sealIdOf(organizationIdentifier)?.country ?? null;
