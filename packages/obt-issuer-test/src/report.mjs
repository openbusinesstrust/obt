// The report of the OBT issuer test (OBT Part 6 OBT-CHK-7.5-07): "The runner shall write a report
// (`obt-issuer-test-report/v0`): the issuer (its name, `organizationIdentifier` and seal policies), the kind and the
// facts, the build (7.5-01), for receipts the test set with its version and SHA-256, each item's result, the result of
// the standby check (7.5-09), the runner's version and the time. The issuer passes when every item passes and the
// standby check passes. It shall seal the report with its own seal: a compact JWS [3] with `alg` `ES256`, `typ`
// `obt-issuer-test-report+jws` and `x5c` its seal certificate's chain". The standby check is in the first run.
// reportOf writes the report of receipts from the two runs, keyReportOf the report of Business Keys (7.5-06): one form
// for both, with its `kind`. sealReport makes the JWS with a signing function that the issuer gives: this package holds
// no key. checkSealedReport reads a sealed report: the header, the signature of the first certificate of `x5c`, the
// form of the report, and the signer vetted now by the reference checker.
//
// WHAT A SEALED REPORT SAYS. The issuer runs the runner and seals its own report: a sealed report is the issuer's own
// statement that it ran the test with this result. It is held to its form and to itself (a report that says "pass"
// beside an item that does not pass is refused), and it names what was tested (each receipt by its SHA-256, the type
// metadata, the roots of the time stamps). It is no proof that the runs were made. Whoever lists the issuer runs the
// runner again (run.mjs).
import { createHash } from 'node:crypto';
import { checkSignerNow, decodeJws, hasExactly } from '@openbusinesstrust/checker';
import { certificateEs256Key } from '@openbusinesstrust/checker/certificate';
import { strayMemberOf } from '@openbusinesstrust/vat-conformance';
import { validateFirstRun, validateSecondRun } from './run.mjs';
import { isSealPolicies } from './answers.mjs';
import { isKeyFacts, territoryOfIdentifier } from './keyAnswers.mjs';
import { validateKeyFirstRun, validateKeySecondRun } from './keyRun.mjs';

export const REPORT_FORMAT = 'obt-issuer-test-report/v0';
export const REPORT_JWS_TYPE = 'obt-issuer-test-report+jws';
/** The runner that writes a report: this package and its version. */
export const RUNNER = Object.freeze({ name: '@openbusinesstrust/issuer-test', version: '0.1.0' });
/** The most certificates of `x5c`: a seal and a few intermediates. */
export const MAX_SEAL_CHAIN = 5;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v !== '';
const utf8 = new TextEncoder();
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const isTime = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;
const isSet = (set) => isObject(set) && isText(set.version) && isText(set.sha256) && Array.isArray(set.items);
const TOP = ['format', 'issuer', 'kind', 'facts', 'build', 'test_set', 'type_metadata', 'time_stamp_authorities', 'runner', 'run_1', 'run_2', 'time', 'pass'];
/** The kinds of credential that a report is of (7.5-07): receipts, and Business Keys. */
export const REPORT_KINDS = Object.freeze(['receipt', 'key']);
const sealPoliciesOf = (answers) => [...answers.seal_policies];

/**
 * The report of a test: `answers` as `loadAnswers` gives them, `set` as `loadTestSet` gives it, `first` and `second`
 * the answers of runFirst and runSecond (`second` null when the second run was not made: the issuer then does not
 * pass), `now` the time of the report. `pass` is true only when both runs pass.
 */
export function reportOf({ answers, set, first, second = null, now }) {
  if (!isObject(answers) || !isObject(answers.issuer) || !isObject(answers.build) || !isObject(answers.build.engine) || !isSealPolicies(answers.seal_policies)) throw new TypeError('reportOf: answers are the answers of an issuer, as loadAnswers gives them');
  if (!isSet(set)) throw new TypeError('reportOf: set is a test set, as loadTestSet gives it');
  const one = isObject(first) ? validateFirstRun(first, set) : ['the first run is no object'];
  if (one.length > 0) throw new TypeError(`reportOf: first is the answer of runFirst for this set (${one[0]})`);
  const two = second === null ? [] : validateSecondRun(second, first);
  if (two.length > 0) throw new TypeError(`reportOf: second is the answer of runSecond after this first run, or null (${two[0]})`);
  if (first.issuer !== answers.issuer.organization_identifier) throw new TypeError('reportOf: the runs are of another issuer than the answers');
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new TypeError('reportOf: now is a Date');
  return {
    format: REPORT_FORMAT,
    // 7.5-07: the issuer with the policies of its seals, as its answers name them (the test issuer list held them).
    issuer: { name: answers.issuer.name, organization_identifier: answers.issuer.organization_identifier, seal_policies: [...answers.seal_policies] },
    // The kind of credential that the issuer asks to be listed for, and the facts (for Business Keys: none here).
    kind: 'receipt', facts: [],
    build: { engine: { id: answers.build.engine.id, version: answers.build.engine.version, data: answers.build.engine.data } },
    test_set: { version: set.version, sha256: set.sha256 },
    type_metadata: { sha256: first.type_metadata_sha256 },
    // The roots of the time-stamp provider that the issuer named, each with the number of receipts whose stamp ends
    // at it: whoever lists the issuer compares them with the trusted list.
    time_stamp_authorities: first.time_stamp_authorities.map((r) => ({ sha256: r.sha256, stamps: r.stamps })),
    runner: { ...RUNNER },
    run_1: first, run_2: second,
    time: now.toISOString(),
    pass: first.pass === true && second !== null && second.pass === true,
  };
}

/**
 * The report of the Business Key test (7.5-06, 7.5-07): `answers` as `loadKeyAnswers` gives them, `first` and `second`
 * the answers of runKeyFirst and runKeySecond (`second` null when the second run was not made), `now` the time of the
 * report. Its kind is `key`, with the facts that the issuer asks to be listed for and the software that issues the keys
 * as its build (7.5-01). It names no test set and no time-stamp root: a key is tested on its own, and carries no time
 * stamp. `pass` is true only when both runs pass.
 */
export function keyReportOf({ answers, first, second = null, now }) {
  if (!isObject(answers) || !isObject(answers.issuer) || !isObject(answers.build) || !isObject(answers.build.software) || !isSealPolicies(answers.seal_policies) || !isKeyFacts(answers.facts)) throw new TypeError('keyReportOf: answers are the answers of an issuer of Business Keys, as loadKeyAnswers gives them');
  const one = isObject(first) ? validateKeyFirstRun(first) : ['the first run is no object'];
  if (one.length > 0) throw new TypeError(`keyReportOf: first is the answer of runKeyFirst (${one[0]})`);
  const two = second === null ? [] : validateKeySecondRun(second, first);
  if (two.length > 0) throw new TypeError(`keyReportOf: second is the answer of runKeySecond after this first run, or null (${two[0]})`);
  if (first.issuer !== answers.issuer.organization_identifier) throw new TypeError('keyReportOf: the runs are of another issuer than the answers');
  if (JSON.stringify(first.facts) !== JSON.stringify(answers.facts)) throw new TypeError('keyReportOf: the first run tested other facts than the answers name');
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new TypeError('keyReportOf: now is a Date');
  return {
    format: REPORT_FORMAT,
    issuer: { name: answers.issuer.name, organization_identifier: answers.issuer.organization_identifier, seal_policies: sealPoliciesOf(answers) },
    kind: 'key', facts: [...answers.facts],
    build: { software: { name: answers.build.software.name, version: answers.build.software.version } },
    test_set: null,
    type_metadata: { sha256: first.type_metadata_sha256 },
    time_stamp_authorities: [],
    runner: { ...RUNNER },
    run_1: first, run_2: second,
    time: now.toISOString(),
    pass: first.pass === true && second !== null && second.pass === true,
  };
}

/**
 * What breaks a report of Business Keys, as texts: an empty list when it has its form, its runs are a first and a
 * second run of the key test, of its issuer and its facts, in the order of time, and its `pass` is what its runs say.
 * It cannot hold that the runs were made.
 */
export function validateKeyReport(report) {
  if (!hasExactly(report, TOP)) return [`a report has ${TOP.slice(0, -1).join(', ')} and pass`];
  const stray = strayMemberOf(report);
  if (stray !== null) return [`a text of the report is not I-JSON (${stray.inName ? 'a member name' : stray.at} holds ${stray.holds})`];
  const out = [];
  if (report.format !== REPORT_FORMAT) out.push(`format is ${REPORT_FORMAT}`);
  if (!hasExactly(report.issuer, ['name', 'organization_identifier', 'seal_policies']) || !isText(report.issuer.name) || territoryOfIdentifier(report.issuer.organization_identifier) === null || !isSealPolicies(report.issuer.seal_policies)) out.push('issuer: its name, its organization_identifier and its seal_policies (1 to 8 certificate policy OIDs)');
  if (report.kind !== 'key' || !isKeyFacts(report.facts)) out.push('kind is key, with the facts that the issuer asks to be listed for');
  if (!hasExactly(report.build, ['software']) || !hasExactly(report.build.software, ['name', 'version']) || !['name', 'version'].every((n) => isText(report.build.software[n]))) out.push('build: the software that issues the keys (name, version)');
  if (report.test_set !== null) out.push('test_set is null: a key is tested on its own');
  if (!Array.isArray(report.time_stamp_authorities) || report.time_stamp_authorities.length !== 0) out.push('time_stamp_authorities is empty: a key carries no time stamp');
  if (!hasExactly(report.runner, ['name', 'version']) || report.runner.name !== RUNNER.name || !isText(report.runner.version)) out.push(`runner: ${RUNNER.name} and its version`);
  if (!isTime(report.time)) out.push('time is a time (ISO 8601, UTC, to the millisecond)');
  if (typeof report.pass !== 'boolean') out.push('pass is true or false');
  const one = isObject(report.run_1) ? validateKeyFirstRun(report.run_1) : ['run 1 is no object'];
  if (one.length > 0) { out.push(`run_1: ${one[0]}`); return out; }
  const two = report.run_2 === null ? [] : validateKeySecondRun(report.run_2, report.run_1);
  if (two.length > 0) { out.push(`run_2: ${two[0]}`); return out; }
  if (out.length > 0) return out;
  // The report against its own runs.
  if (report.run_1.issuer !== report.issuer.organization_identifier) out.push('the runs are of another issuer than the report');
  if (JSON.stringify(report.facts) !== JSON.stringify(report.run_1.facts)) out.push('facts: the facts that the first run tested');
  if (!hasExactly(report.type_metadata, ['sha256']) || report.type_metadata.sha256 !== report.run_1.type_metadata_sha256) out.push('type_metadata: the SHA-256 that the first run read');
  if (Date.parse(report.time) < Date.parse((report.run_2 ?? report.run_1).time)) out.push('the report is not of a time before its runs');
  if (report.pass !== (report.run_1.pass === true && report.run_2 !== null && report.run_2.pass === true)) out.push('pass is true exactly when both runs pass');
  return out;
}

/**
 * What breaks a report for `set` (the test set that it names, as `loadTestSet` gives it), as texts: an empty list
 * when it has its form, its runs are a first and a second run of this set, of its issuer, in the order of time, and
 * its `pass` is what its runs say. It cannot hold that the runs were made.
 */
export function validateReport(report, set) {
  if (!isSet(set)) throw new TypeError('validateReport: set is a test set, as loadTestSet gives it');
  if (!hasExactly(report, TOP)) return [`a report has ${TOP.slice(0, -1).join(', ')} and pass`];
  const stray = strayMemberOf(report);
  if (stray !== null) return [`a text of the report is not I-JSON (${stray.inName ? 'a member name' : stray.at} holds ${stray.holds})`];
  const out = [];
  if (report.format !== REPORT_FORMAT) out.push(`format is ${REPORT_FORMAT}`);
  if (!hasExactly(report.issuer, ['name', 'organization_identifier', 'seal_policies']) || !isText(report.issuer.name) || !isText(report.issuer.organization_identifier) || !isSealPolicies(report.issuer.seal_policies)) out.push('issuer: its name, its organization_identifier and its seal_policies (1 to 8 certificate policy OIDs)');
  if (report.kind !== 'receipt' || !Array.isArray(report.facts) || report.facts.length !== 0) out.push('kind is receipt, with no facts');
  if (!hasExactly(report.build, ['engine']) || !hasExactly(report.build.engine, ['id', 'version', 'data']) || !['id', 'version', 'data'].every((n) => isText(report.build.engine[n]))) out.push('build: the engine (id, version, data)');
  if (!hasExactly(report.test_set, ['version', 'sha256']) || report.test_set.version !== set.version || report.test_set.sha256 !== set.sha256) out.push(`test_set: the set in hand is ${set.version} (SHA-256 ${set.sha256})`);
  if (!hasExactly(report.runner, ['name', 'version']) || report.runner.name !== RUNNER.name || !isText(report.runner.version)) out.push(`runner: ${RUNNER.name} and its version`);
  if (!isTime(report.time)) out.push('time is a time (ISO 8601, UTC, to the millisecond)');
  if (typeof report.pass !== 'boolean') out.push('pass is true or false');
  const one = isObject(report.run_1) ? validateFirstRun(report.run_1, set) : ['run 1 is no object'];
  if (one.length > 0) { out.push(`run_1: ${one[0]}`); return out; }
  const two = report.run_2 === null ? [] : validateSecondRun(report.run_2, report.run_1);
  if (two.length > 0) { out.push(`run_2: ${two[0]}`); return out; }
  if (out.length > 0) return out;
  // The report against its own runs.
  if (report.run_1.issuer !== report.issuer.organization_identifier) out.push('the runs are of another issuer than the report');
  if (!hasExactly(report.type_metadata, ['sha256']) || report.type_metadata.sha256 !== report.run_1.type_metadata_sha256) out.push('type_metadata: the SHA-256 that the first run read');
  if (JSON.stringify(report.time_stamp_authorities) !== JSON.stringify(report.run_1.time_stamp_authorities.map((r) => ({ sha256: r.sha256, stamps: r.stamps })))) out.push('time_stamp_authorities: the roots of the first run, each with its stamps');
  if (Date.parse(report.time) < Date.parse((report.run_2 ?? report.run_1).time)) out.push('the report is not of a time before its runs');
  if (report.pass !== (report.run_1.pass === true && report.run_2 !== null && report.run_2.pass === true)) out.push('pass is true exactly when both runs pass');
  return out;
}

/**
 * Seals a report: a compact JWS with `alg` `ES256`, the `typ` of a report and `x5c`. `set` is the test set of the
 * report (a report that `validateReport` refuses is not sealed). `sign(bytes)` is the issuer's own: it answers the
 * ES256 signature of the bytes as 64 bytes (r, then s). `x5c` is its seal certificate's chain, each certificate in
 * base64, the seal first.
 */
export async function sealReport(report, { set, sign, x5c }) {
  // A report of Business Keys (kind `key`) names no test set: it is held to its own form.
  const problems = isObject(report) && report.kind === 'key' ? validateKeyReport(report) : validateReport(report, set);
  if (problems.length > 0) throw new TypeError(`sealReport: the report has not its form: ${problems.join('; ')}`);
  if (typeof sign !== 'function') throw new TypeError('sealReport: sign is a function that answers the ES256 signature of its bytes');
  if (!Array.isArray(x5c) || x5c.length < 1 || x5c.length > MAX_SEAL_CHAIN || !x5c.every(isText)) throw new TypeError(`sealReport: x5c is 1 to ${MAX_SEAL_CHAIN} certificates in base64, the seal first`);
  const input = `${b64url(utf8.encode(JSON.stringify({ alg: 'ES256', typ: REPORT_JWS_TYPE, x5c })))}.${b64url(utf8.encode(JSON.stringify(report)))}`;
  const signature = await sign(utf8.encode(input));
  if (!(signature instanceof Uint8Array) || signature.length !== 64) throw new TypeError('sealReport: sign answers 64 bytes');
  return `${input}.${b64url(signature)}`;
}

/**
 * Reads a sealed report. Options: `kind` (`receipt`, the default, or `key`: the kind of report that the reader asks
 * for), `set` (for receipts: the test set, as `loadTestSet` gives it), `trustAnchors` and
 * `trustAnchorIssuers` and `trustAnchorPolicies` (as the reference checker takes them: the authorities that the reader trusts for seals, and
 * the issuers under each), `revocationLists`, `fetchCrl`, `now`, `subtle`. It answers `{ ok: true, report, detail }`,
 * or `{ ok: false, code, detail }` with the code `not_compact`, `bad_header`, `bad_signature`, `not_a_report` or
 * `signer` (the seal's chain does not reach a trusted authority under the name of the report's own issuer, or its
 * revocation could not be read, or it is revoked). `ok` says that the holder of that seal states this report: it
 * does not say that the runs were made.
 */
export async function checkSealedReport(jws, options = {}) {
  const kind = options?.kind ?? 'receipt';
  if (!REPORT_KINDS.includes(kind)) throw new TypeError(`checkSealedReport: kind is ${REPORT_KINDS.join(' or ')}`);
  if (kind === 'receipt' && !isSet(options?.set)) throw new TypeError('checkSealedReport: set is a test set, as loadTestSet gives it');
  const subtle = options.subtle ?? globalThis.crypto.subtle;
  const no = (code, detail) => ({ ok: false, code, detail });
  if (typeof jws !== 'string' || jws.split('.').length !== 3) return no('not_compact', 'a sealed report is a compact JWS: three parts');
  let read;
  try { read = decodeJws(jws); } catch (e) { return no('bad_header', e instanceof Error ? e.message : 'the header or the payload is not I-JSON'); }
  const { header, payload } = read;
  if (!hasExactly(header, ['alg', 'typ', 'x5c']) || header.alg !== 'ES256' || header.typ !== REPORT_JWS_TYPE) return no('bad_header', `the header is alg ES256, typ ${REPORT_JWS_TYPE} and x5c, and no other member`);
  if (!Array.isArray(header.x5c) || header.x5c.length < 1 || header.x5c.length > MAX_SEAL_CHAIN || !header.x5c.every((c) => typeof c === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(c))) return no('bad_header', `x5c is 1 to ${MAX_SEAL_CHAIN} certificates in base64`);
  // The key of the seal: the public key of the first certificate, as the reference checker's own reader of
  // certificates gives it, so the key that verifies is the key of the certificate that is vetted below.
  let verified;
  try {
    const key = await certificateEs256Key(new Uint8Array(Buffer.from(header.x5c[0], 'base64')), subtle);
    verified = read.signature.length === 64 && await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, read.signature, read.signingInput);
  } catch { verified = false; }
  if (!verified) return no('bad_signature', 'the signature is not the one of the first certificate of x5c (a P-256 key), over this header and this report');
  // A report of the other kind is no report of what the reader asks for.
  const problems = kind === 'key' ? validateKeyReport(payload) : validateReport(payload, options.set);
  if (problems.length > 0) return no('not_a_report', problems.join('; '));
  // The signer, now: its chain to an authority that the reader trusts, under the name of the report's own issuer.
  const id = payload.issuer.organization_identifier;
  const anchors = Array.isArray(options.trustAnchors) ? options.trustAnchors : [];
  const issuers = anchors.map((_, i) => (Array.isArray(options.trustAnchorIssuers?.[i]) && options.trustAnchorIssuers[i].includes(id) ? [id] : null));
  // Part 3 OBT-RCP-10-08: the seal policies of that same issuer, and of no other, under each authority.
  const ofIssuer = (x) => (x !== null && typeof x === 'object' && !Array.isArray(x) && Object.hasOwn(x, id) ? { [id]: x[id] } : null);
  const policies = anchors.map((_, i) => ofIssuer(Array.isArray(options.trustAnchorPolicies) ? options.trustAnchorPolicies[i] : null));
  const signer = await checkSignerNow(header.x5c, { trustAnchors: anchors, trustAnchorIssuers: issuers, trustAnchorPolicies: policies, revocationLists: options.revocationLists, fetchCrl: options.fetchCrl, now: options.now, subtle });
  if (!signer.ok) return no('signer', `the seal is not the one of ${id}, vetted now (${signer.code}): ${signer.detail}`);
  return { ok: true, report: payload, detail: signer.detail };
}
