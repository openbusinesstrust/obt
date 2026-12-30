// The runner and the packs, with Node's own test runner (no dependency). An "oracle" adapter that answers each case
// with exactly its expectation passes everything; a broken one is caught member by member.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPack, loadPacks, loadPublishedPacks, livePackFiles, publishedPacks, publishedPackHashes, repeatedJsonMember, strayCodePointOf, strayMemberOf, EARLIER_VERSIONS, MADE_ON, earlierVersionOf, reportCoverageProblems, validatePack, compareAnswer, runConformance, endpointAdapter, VAT_DIRECTIVE_ELI, COVERS_FROM, PLACE_OF_SUPPLY_RULES } from '../src/index.mjs';

/**
 * The one folder of this file's tests in the temp folder of the machine: each test makes its folders in it, and it is
 * removed when the tests of this file end. So a run leaves nothing behind.
 */
const WORK = mkdtempSync(join(tmpdir(), 'obt-vat-conformance-'));
after(() => rmSync(WORK, { recursive: true, force: true }));

const packs = loadPacks();
// A run time for the reports of these tests: the first moment (00:00 UTC) of the day the newest pack was born, the later
// of the day its law was read and the day it was made (MADE_ON). No report is older than a pack it names, and no report
// is still to come: a test run on the day a version is made, at any hour of it, takes this time.
const bornOf = (p) => [p.law_read_on, MADE_ON[`${p.pack}@${p.version}`]].filter((d) => typeof d === 'string').sort().at(-1);
const RAN = `${packs.map(bornOf).sort().at(-1)}T00:00:00.000Z`;
const packsDir = fileURLToPath(new URL('../packs/', import.meta.url));
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

test('one file per pack: earlier versions are in packs/archive/, not read and never edited, and two files of one pack are refused', () => {
  const names = packs.map((p) => p.pack);
  assert.equal(new Set(names).size, names.length);
  // A pack's file is named by its pack and its version, so a report's pack and version find the file.
  assert.deepEqual(livePackFiles(), packs.map((p) => `${p.pack}-${p.version}.json`).sort());
  // Every archived file is an earlier version of a pack that is read, never the version that is read.
  for (const f of readdirSync(join(packsDir, 'archive'))) {
    const old = JSON.parse(readFileSync(join(packsDir, 'archive', f), 'utf8'));
    const now = packs.find((p) => p.pack === old.pack);
    assert.ok(now, `${f}: no pack ${old.pack} is read`);
    assert.notEqual(old.version, now.version, `${f}: the version that is read does not belong in archive/`);
    assert.equal(f, `${old.pack}-${old.version}.json`);
  }
  // The archive is the record of what was run and published: packs/archive.sha256 pins each file's SHA-256 (the format
  // of `shasum -a 256`), so an edit of an archived file fails here. `loadPack` reads one archived file, checked.
  // Its paths start at packs/, so `shasum -a 256 -c archive.sha256`, run in packs/, checks the same thing.
  const pinned = new Map(readFileSync(join(packsDir, 'archive.sha256'), 'utf8').trimEnd().split('\n').map((line) => line.split('  ').reverse()));
  const archived = readdirSync(join(packsDir, 'archive')).sort();
  // A file of packs/ with the name of an archived file is that earlier version at the address it was published at:
  // the same bytes, pinned too, and not run (`livePackFiles`).
  const kept = readdirSync(packsDir).filter((f) => archived.includes(f)).sort();
  // Every earlier version was published in packs/ first, so each has its copy there: a file that is moved to the
  // archive at a release is copied, never taken away (an address that was public keeps answering).
  assert.deepEqual(kept, archived);
  assert.deepEqual([...pinned.keys()].sort(), [...archived.map((f) => `archive/${f}`), ...kept].sort());
  for (const f of archived) assert.equal(loadPack(join(packsDir, 'archive', f)).sha256, pinned.get(`archive/${f}`), `${f}: an archived pack is never edited`);
  for (const f of kept) {
    assert.ok(readFileSync(join(packsDir, f)).equals(readFileSync(join(packsDir, 'archive', f))), `${f}: a kept copy is its archived file, byte for byte`);
    assert.equal(pinned.get(f), pinned.get(`archive/${f}`));
    assert.ok(!livePackFiles().includes(f), `${f}: an earlier version is not run`);
  }
  assert.throws(() => loadPacks(join(packsDir, 'archive')), /a folder read whole holds one version of each pack \(read one file with loadPack\)/);
  const dir = mkdtempSync(join(WORK, 'packs-'));
  const one = packs.find((p) => p.pack === 'honesty');
  const { sha256: _sha, ...asFile } = one;
  writeFileSync(join(dir, 'honesty-1.json'), JSON.stringify(asFile));
  assert.equal(loadPacks(dir).length, 1);
  writeFileSync(join(dir, 'honesty-2.json'), JSON.stringify({ ...asFile, version: 'next' }));
  assert.throws(() => loadPacks(dir), /the pack honesty is also honesty-1\.json in this folder/);
  // With its twin in archive/, the first file is an earlier version at its first address: only the other one is run.
  mkdirSync(join(dir, 'archive'));
  writeFileSync(join(dir, 'archive', 'honesty-1.json'), JSON.stringify(asFile));
  assert.deepEqual(livePackFiles(dir), ['honesty-2.json']);
  assert.deepEqual(loadPacks(dir).map((p) => p.version), ['next']);
});

test('the published versions: the packs that are run, and the earlier ones that the CODE pins by hash; an archive file that was changed, or that the code does not pin, is refused', () => {
  const published = publishedPackHashes();
  const archived = readdirSync(join(packsDir, 'archive')).map((f) => loadPack(join(packsDir, 'archive', f)));
  assert.equal(published.size, packs.length + archived.length);
  for (const p of [...packs, ...archived]) assert.equal(published.get(`${p.pack}@${p.version}`), p.sha256, `${p.pack}@${p.version}`);
  // With each version's own case ids (what a report's results are held to), and if it is the version that is run.
  // And the day it was made (MADE_ON).
  for (const p of packs) assert.deepEqual(publishedPacks().get(`${p.pack}@${p.version}`), { sha256: p.sha256, ids: p.cases.map((c) => c.id), live: true, law_read_on: p.law_read_on, made_on: MADE_ON[`${p.pack}@${p.version}`] });
  for (const p of archived) assert.deepEqual(publishedPacks().get(`${p.pack}@${p.version}`), { sha256: p.sha256, ids: p.cases.map((c) => c.id), live: false, law_read_on: p.law_read_on, made_on: MADE_ON[`${p.pack}@${p.version}`] });
  // THE CODE'S PINS ARE THE ARCHIVE, file for file: a release adds the version it replaces to both. The first test
  // holds archive.sha256 to the same files, so the three say one thing.
  assert.ok(Object.isFrozen(EARLIER_VERSIONS));
  assert.deepEqual(Object.keys(EARLIER_VERSIONS).sort(), archived.map((p) => `${p.pack}@${p.version}`).sort());
  for (const p of archived) assert.equal(EARLIER_VERSIONS[`${p.pack}@${p.version}`], p.sha256, `${p.pack}@${p.version}`);
  // One rule says "this file was published as it is": by its bytes.
  const anOld = readdirSync(join(packsDir, 'archive')).sort()[0];
  assert.equal(earlierVersionOf(readFileSync(join(packsDir, 'archive', anOld))), `${archived.find((p) => `${p.pack}-${p.version}.json` === anOld).pack}@${archived.find((p) => `${p.pack}-${p.version}.json` === anOld).version}`);
  assert.equal(earlierVersionOf(Buffer.concat([readFileSync(join(packsDir, 'archive', anOld)), Buffer.from('\n')])), null, 'one byte more is another file');
  assert.equal(earlierVersionOf(readFileSync(join(packsDir, livePackFiles()[0]))), null, 'the version that is run is no earlier version');
  assert.equal(earlierVersionOf(Buffer.from('not json')), null);
  assert.equal(earlierVersionOf(Buffer.from('[]')), null);

  const dir = mkdtempSync(join(WORK, 'published-'));
  const { sha256: _sha, ...asFile } = packs.find((p) => p.pack === 'honesty');
  const text = (version) => JSON.stringify({ ...asFile, version });
  writeFileSync(join(dir, 'honesty-2.json'), text('2'));
  assert.deepEqual([...publishedPackHashes(dir)], [['honesty@2', sha256(text('2'))]]);
  // A FILE THAT IS ADDED TO THE ARCHIVE IS NO PUBLISHED VERSION: a list of hashes beside it, with its line, changes
  // nothing: a made-up "earlier version" with its own archive.sha256 line is not taken as published.
  mkdirSync(join(dir, 'archive'));
  writeFileSync(join(dir, 'archive', 'honesty-1.json'), text('1'));
  writeFileSync(join(dir, 'archive.sha256'), `${sha256(text('1'))}  archive/honesty-1.json\n`);
  assert.throws(() => publishedPackHashes(dir), /archive\/honesty-1\.json: it is not an earlier published version by its SHA-256 \(the code pins each one: EARLIER_VERSIONS\)/);
  // The pins can be given: a caller that holds another set of files.
  const pins = { 'honesty@1': sha256(text('1')) };
  assert.deepEqual([...publishedPackHashes(dir, pins).keys()].sort(), ['honesty@1', 'honesty@2']);
  // A pinned file that was changed, with archive.sha256 changed to agree, is refused too.
  writeFileSync(join(dir, 'archive', 'honesty-1.json'), `${text('1')}\n`);
  writeFileSync(join(dir, 'archive.sha256'), `${sha256(`${text('1')}\n`)}  archive/honesty-1.json\n`);
  assert.throws(() => publishedPackHashes(dir, pins), /archive\/honesty-1\.json: it is not an earlier published version by its SHA-256/);
  writeFileSync(join(dir, 'archive', 'honesty-1.json'), text('2'));
  assert.throws(() => publishedPackHashes(dir, { 'honesty@2': sha256(text('2')) }), /honesty@2 is published twice/);
  // An archive file of this package, changed in a copy: the code's own pin refuses it.
  const copy = mkdtempSync(join(WORK, 'copy-'));
  mkdirSync(join(copy, 'archive'));
  for (const f of livePackFiles()) writeFileSync(join(copy, f), readFileSync(join(packsDir, f)));
  const old = JSON.parse(readFileSync(join(packsDir, 'archive', anOld), 'utf8'));
  writeFileSync(join(copy, 'archive', anOld), JSON.stringify({ ...old, cases: old.cases.slice(0, 1) }));
  assert.throws(() => publishedPacks(copy), new RegExp(`archive/${anOld.replaceAll('.', '\\.')}: it is not an earlier published version`));
});

test('a JSON text that writes a member twice in one object is refused: in a pack file and in a signed report', async () => {
  assert.equal(repeatedJsonMember('{"a":1,"b":{"a":2},"c":[{"k":1},{"k":2}]}'), null);
  assert.equal(repeatedJsonMember('{"a":1,"a":2}'), 'a');
  assert.equal(repeatedJsonMember('{"x":{"k":1,"k":2}}'), 'k');
  // The same name, written another way.
  assert.equal(repeatedJsonMember('{"pa\\u0073s":false,"pass":true}'), 'pass');
  // A text value that looks like a member is no member.
  assert.equal(repeatedJsonMember('{"a":"b,\\"a\\":1","c":"a"}'), null);
  for (const f of livePackFiles()) assert.equal(repeatedJsonMember(readFileSync(join(packsDir, f), 'utf8')), null, f);

  const dir = mkdtempSync(join(WORK, 'twice-'));
  const { sha256: _sha, ...asFile } = packs.find((p) => p.pack === 'honesty');
  const text = JSON.stringify(asFile);
  writeFileSync(join(dir, 'honesty-1.json'), text);
  assert.equal(loadPack(join(dir, 'honesty-1.json')).pack, 'honesty');
  writeFileSync(join(dir, 'honesty-1.json'), text.replace('{', '{"version":"0",'));
  assert.throws(() => loadPack(join(dir, 'honesty-1.json')), /honesty-1\.json: the member "version" is written twice in one object/);

  const { newReportKey, signReport, verifyReport, jwkThumbprint } = await import('../src/index.mjs');
  const { privateJwk, publicJwk } = await newReportKey();
  const report = await runConformance(oracle, { now: () => new Date('2026-12-01T10:00:00.000Z') });
  // Signs ANY text as the payload, as a company's own tool can: the signature holds, so only the reading can refuse.
  const b64 = (text) => Buffer.from(text).toString('base64url');
  const kid = await jwkThumbprint(publicJwk);
  const signText = async (payload, header = JSON.stringify({ alg: 'ES256', typ: 'obt-vat-conformance-report+jws', kid })) => {
    const input = `${b64(header)}.${b64(payload)}`;
    const { kty, crv, x, y, d } = privateJwk;
    const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    return `${input}.${Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(input))).toString('base64url')}`;
  };
  const plain = JSON.stringify(report);
  assert.deepEqual((await signText(plain)).split('.').slice(0, 2), (await signReport(report, privateJwk)).split('.').slice(0, 2), 'signText signs what signReport signs');
  assert.equal((await verifyReport(await signText(plain), publicJwk)).ok, true);
  // "pass": false for a reader, "pass": true for JSON.parse.
  const first = report.results[0];
  const twoPasses = plain.replace(JSON.stringify(first), `{"pack":"${first.pack}","id":"${first.id}","pass":false,"pass":true}`);
  assert.notEqual(twoPasses, plain);
  assert.deepEqual(JSON.parse(twoPasses), report, 'JSON.parse keeps the second "pass"');
  assert.match((await verifyReport(await signText(twoPasses), publicJwk)).reason, /the report writes the member "pass" twice in one object/);
  // The whole list of packs written twice: a reader sees the first one.
  assert.match((await verifyReport(await signText(plain.replace('"packs":', '"packs":[],"packs":')), publicJwk)).reason, /the report writes the member "packs" twice/);
  assert.match((await verifyReport(await signText(plain, `{"alg":"none","alg":"ES256","typ":"obt-vat-conformance-report+jws","kid":"${kid}"}`), publicJwk)).reason, /the header writes a member twice/);
});

test('a member name or a text that I-JSON does not take (RFC 7493 clause 2.1) is refused in a pack file and in a signed report, and no report with one is signed', async () => {
  // THE ONE TABLE of cases for every I-JSON reader of OBT: the checker's fixture. Each text is JSON that JSON.parse reads.
  const table = JSON.parse(readFileSync(fileURLToPath(new URL('../../obt-checker/fixtures/i-json-vectors.json', import.meta.url)), 'utf8'));
  const rows = table.vectors.map((v) => ({ ...v, text: Buffer.from(v.text_b64url, 'base64url').toString('utf8') }));
  const refused = rows.filter((r) => r.holds !== null);
  const read = rows.filter((r) => r.holds === null);
  assert.ok(refused.length >= 18 && read.length >= 10, 'the table holds both kinds of rows');
  assert.deepEqual([...new Set(refused.map((r) => r.holds))].sort(), ['a noncharacter', 'a surrogate that is no half of a pair']);
  for (const r of rows) {
    const value = JSON.parse(r.text);
    assert.equal(strayCodePointOf(value), r.holds, r.name);
    assert.equal(strayMemberOf(value)?.holds ?? null, r.holds, r.name);
  }
  // The place, by hand.
  const lone = String.fromCharCode(0xd800);
  const nonchar = String.fromCharCode(0xffff);
  assert.deepEqual(strayMemberOf({ company: { name: `x${nonchar}` } }), { holds: 'a noncharacter', at: 'company.name', inName: false });
  assert.deepEqual(strayMemberOf({ results: [{ id: 'a' }, { differences: [{ got: lone }] }] }), { holds: 'a surrogate that is no half of a pair', at: 'results[1].differences[0].got', inName: false });
  assert.deepEqual(strayMemberOf({ packs: [{ [lone]: 1 }] }), { holds: 'a surrogate that is no half of a pair', at: 'packs[0]', inName: true });
  assert.deepEqual(strayMemberOf({ 'a.b': nonchar }), { holds: 'a noncharacter', at: '["a.b"]', inName: false });
  assert.deepEqual(strayMemberOf({ a: nonchar, b: lone }), { holds: 'a noncharacter', at: 'a', inName: false }, 'the first member in the order of the value');
  assert.equal(strayMemberOf({ a: ['b', { c: 'd' }], e: 7, f: null }), null);
  let deep = lone;
  for (let i = 0; i < 5000; i += 1) deep = [deep];
  assert.equal(strayCodePointOf(deep), 'a surrogate that is no half of a pair');
  assert.equal(strayMemberOf(deep).holds, 'a surrogate that is no half of a pair');
  // No pack that is run holds one.
  for (const p of packs) assert.equal(strayCodePointOf(p), null, p.pack);

  // A pack file: each row of the table as the value of one member more (the pack's own rules take a member more).
  const dir = mkdtempSync(join(WORK, 'stray-'));
  const { sha256: _sha, ...asFile } = packs.find((p) => p.pack === 'honesty');
  const packText = JSON.stringify(asFile);
  const file = join(dir, 'honesty-1.json');
  for (const r of rows) {
    writeFileSync(file, packText.replace('{', `{"zz_note":${r.text},`));
    if (r.holds === null) assert.equal(loadPack(file).pack, 'honesty', r.name);
    else assert.throws(() => loadPack(file), (e) => new RegExp(`^honesty-1\\.json: (?:a member name of )?zz_note\\S* holds ${r.holds} \\(not I-JSON, RFC 7493 clause 2\\.1\\)$`).test(e.message), r.name);
  }
  // A member NAME with one: the words name the object that holds it (the name itself cannot be shown).
  writeFileSync(file, packText.replace('{', '{"zz_note":{"\\ud800":1},'));
  assert.throws(() => loadPack(file), (e) => e.message === 'honesty-1.json: a member name of zz_note holds a surrogate that is no half of a pair (not I-JSON, RFC 7493 clause 2.1)');
  writeFileSync(file, packText.replace('{', '{"\\ufffe":1,'));
  assert.throws(() => loadPack(file), (e) => e.message === 'honesty-1.json: a member name at the top holds a noncharacter (not I-JSON, RFC 7493 clause 2.1)');
  // A file that is one text, and no pack at all.
  writeFileSync(file, '"\\ud800"');
  assert.throws(() => loadPack(file), (e) => e.message === 'honesty-1.json: the value holds a surrogate that is no half of a pair (not I-JSON, RFC 7493 clause 2.1)');
  // As an escape in a text that the pack has: the title.
  writeFileSync(file, packText.replace('"title":"', '"title":"\\ud800'));
  assert.throws(() => loadPack(file), (e) => e.message === 'honesty-1.json: title holds a surrogate that is no half of a pair (not I-JSON, RFC 7493 clause 2.1)');

  // A signed report.
  const { newReportKey, signReport, verifyReport, jwkThumbprint } = await import('../src/index.mjs');
  const { privateJwk, publicJwk } = await newReportKey();
  const report = await runConformance(oracle, { now: () => new Date('2026-12-01T10:00:00.000Z') });
  const b64 = (text) => Buffer.from(text).toString('base64url');
  const kid = await jwkThumbprint(publicJwk);
  const signText = async (payload, header = JSON.stringify({ alg: 'ES256', typ: 'obt-vat-conformance-report+jws', kid })) => {
    const input = `${b64(header)}.${b64(payload)}`;
    const { kty, crv, x, y, d } = privateJwk;
    const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    return `${input}.${Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(input))).toString('base64url')}`;
  };
  const plain = JSON.stringify(report);
  assert.equal((await verifyReport(await signText(plain), publicJwk)).ok, true);
  for (const r of rows) {
    // The signature holds (a company's own tool signed the text), so only the reading can refuse.
    const answer = await verifyReport(await signText(plain.replace('{', `{"zz_note":${r.text},`)), publicJwk);
    if (r.holds === null) { assert.equal(answer.ok, true, r.name); continue; }
    assert.equal(answer.ok, false, r.name);
    assert.match(answer.reason, new RegExp(`^the report: (?:a member name of )?zz_note\\S* holds ${r.holds} \\(not I-JSON, RFC 7493 clause 2\\.1\\)$`), r.name);
    // And the package's own signer does not sign it: a TypeError that names the member.
    await assert.rejects(signReport({ ...report, zz_note: JSON.parse(r.text) }, privateJwk), (e) => e instanceof TypeError && new RegExp(`^the report: (?:a member name of )?zz_note\\S* holds ${r.holds}: not I-JSON \\(RFC 7493 clause 2\\.1\\), so it is not signed$`).test(e.message), r.name);
  }
  // A member NAME with one, at the top and inside.
  assert.equal((await verifyReport(await signText(plain.replace('{', '{"\\ufffe":1,')), publicJwk)).reason, 'the report: a member name at the top holds a noncharacter (not I-JSON, RFC 7493 clause 2.1)');
  assert.equal((await verifyReport(await signText(plain.replace('{', '{"zz_note":{"\\udc00":1},')), publicJwk)).reason, 'the report: a member name of zz_note holds a surrogate that is no half of a pair (not I-JSON, RFC 7493 clause 2.1)');
  await assert.rejects(signReport({ ...report, zz_note: { [lone]: 1 } }, privateJwk), (e) => e instanceof TypeError && e.message === 'the report: a member name of zz_note holds a surrogate that is no half of a pair: not I-JSON (RFC 7493 clause 2.1), so it is not signed');
  await assert.rejects(signReport({ ...report, engine: { ...report.engine, id: `x${nonchar}` } }, privateJwk), (e) => e instanceof TypeError && e.message === 'the report: engine.id holds a noncharacter: not I-JSON (RFC 7493 clause 2.1), so it is not signed');
  // The header too.
  const strayHeader = `{"alg":"ES256","typ":"obt-vat-conformance-report+jws","kid":"${kid}","x":"\\ufffe"}`;
  assert.equal((await verifyReport(await signText(plain, strayHeader), publicJwk)).reason, 'the header: x holds a noncharacter (not I-JSON, RFC 7493 clause 2.1)');
  // A report with none is signed and read as before.
  assert.equal((await verifyReport(await signReport(report, privateJwk), publicJwk)).ok, true);
});

test('🔒 Level 1 is the company\'s own word: a report written with no run, with a passing result for every published case, is listed', async () => {
  const { newReportKey, signReport, checkImplementations } = await import('../src/index.mjs');
  const { privateJwk, publicJwk } = await newReportKey();
  const level = packs.filter((p) => ['eu-core', 'honesty'].includes(p.pack));
  const results = level.flatMap((p) => p.cases.map((c) => ({ pack: p.pack, id: c.id, pass: true })));
  const written = {
    format: 'obt-vat-conformance-report/v0', engine: ENGINE, run_at: RAN,
    packs: level.map((p) => ({ pack: p.pack, version: p.version, sha256: p.sha256, cases: p.cases.length, passed: p.cases.length, exact: p.cases.length })),
    totals: { cases: results.length, passed: results.length, exact: results.length }, results,
  };
  const jws = await signReport(written, privateJwk);
  const out = await checkImplementations({ implementations: [{ engine: ENGINE, level: 1, company: { name: 'Example Engine Co', key: publicJwk }, report: { href: 'reports/written.jws', sha256: sha256(jws) } }] }, () => `${jws}\n`);
  // The packs and their expected answers are public, so no report can prove that a run took place. The README and the
  // comment of checkImplementations say so: the list shows a signed statement, held to the published packs. A run by
  // someone else (Level 2) is the check of it. If the list ever says more than this, this test and those words change.
  assert.deepEqual(out.problems, []);
  assert.equal(out.listing.length, 1);
});
// The check digit of a VAT number, by State: true when the number passes it (it could be a real one), false when it
// fails it, and undefined when the number has a form the rule does not know (the test then fails: a rule is added).
const PASSES_CHECK = {
  // Portugal: 9 digits, the last one modulo 11 over the weights 9 to 2.
  PT: (n) => {
    if (!/^\d{9}$/.test(n)) return undefined;
    const r = [...n.slice(0, 8)].reduce((sum, d, i) => sum + Number(d) * (9 - i), 0) % 11;
    return Number(n[8]) === (r < 2 ? 0 : 11 - r);
  },
  // Spain: a person's number (8 digits, or X, Y or Z and 7 digits; then a letter), or an entity's (a letter, 7
  // digits, then a control digit or its letter).
  ES: (n) => {
    const person = /^(\d{8}|[XYZ]\d{7})([A-Z])$/.exec(n);
    if (person) return 'TRWAGMYFPDXBNJZSQVHLCKE'[Number(person[1].replace(/^[XYZ]/, (l) => 'XYZ'.indexOf(l))) % 23] === person[2];
    const entity = /^[A-HJNP-SUVW](\d{7})([0-9A-J])$/.exec(n);
    if (!entity) return undefined;
    const sum = [...entity[1]].reduce((t, d, i) => { const x = Number(d) * (i % 2 === 0 ? 2 : 1); return t + Math.floor(x / 10) + (x % 10); }, 0);
    const control = (10 - (sum % 10)) % 10;
    return entity[2] === String(control) || entity[2] === 'JABCDEFGHI'[control];
  },
  // Germany: 9 digits, the last one by ISO 7064 MOD 11,10.
  DE: (n) => {
    if (!/^\d{9}$/.test(n)) return undefined;
    let p = 10;
    for (const d of n.slice(0, 8)) { const s = (Number(d) + p) % 10 || 10; p = (2 * s) % 11; }
    return Number(n[8]) === (11 - p) % 10;
  },
  // France: a 2-digit key and the 9-digit SIREN; the key is (12 + 3 x (SIREN modulo 97)) modulo 97.
  FR: (n) => { const m = /^(\d{2})(\d{9})$/.exec(n); return m ? Number(m[1]) === (12 + 3 * (Number(m[2]) % 97)) % 97 : undefined; },
};

test('every example VAT number of the packs that are run fails its State\'s check digit, so it can be nobody\'s (the archive is kept as published)', () => {
  // Each rule tells numbers apart: of the numbers that differ in the check part only, exactly one passes. No number
  // that passes is written in this file.
  for (const [state, body] of [['PT', '50000000'], ['ES', 'B1234567'], ['ES', '1234567'], ['DE', '12345678']]) {
    const ends = state === 'ES' && /^\d/.test(body) ? [...'ABCDEFGHJKLMNPQRSTVWXYZ'].map((l) => `8${l}`) : [...'0123456789'];
    assert.equal(ends.filter((e) => PASSES_CHECK[state](body + e)).length, 1, `${state}${body}`);
  }
  assert.equal(Array.from({ length: 97 }, (_, k) => String(k).padStart(2, '0')).filter((k) => PASSES_CHECK.FR(`${k}123456789`)).length, 1);
  assert.equal(PASSES_CHECK.PT('5000'), undefined);
  const numbers = new Map();
  const walk = (value, at) => {
    if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${at}[${i}]`));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) (k.endsWith('vat_number') && typeof v === 'string' ? numbers.set(v, `${at}.${k}`) : walk(v, `${at}.${k}`));
  };
  for (const p of packs) for (const c of p.cases) walk(c.facts, c.id);
  assert.ok(numbers.size >= 5);
  for (const [number, at] of numbers) {
    const passes = PASSES_CHECK[number.slice(0, 2)]?.(number.slice(2));
    assert.notEqual(passes, undefined, `${at}: ${number} is of a State, or of a form, with no check digit rule in this test; add its rule`);
    assert.equal(passes, false, `${at}: ${number} passes its State's check digit, so it could be a real number; use one that fails it`);
  }
});

test('the type file declares every export of the code', async () => {
  const declared = readFileSync(fileURLToPath(new URL('../src/index.d.mts', import.meta.url)), 'utf8');
  for (const name of Object.keys(await import('../src/index.mjs'))) {
    assert.match(declared, new RegExp(`^export (?:declare )?(?:function|const) ${name}\\b`, 'm'), `${name} has no declaration in src/index.d.mts`);
  }
});
const ENGINE = { id: 'oracle', version: '1', data: 'd' };
const factsKey = (facts, date) => JSON.stringify([facts, date]);
const answerOf = (e) => {
  if (e.outcome === 'not_decided') return { engine: ENGINE, outcome: 'needs_facts', needs: e.needs ?? [] };
  return {
    engine: ENGINE, outcome: 'decided',
    decision: {
      place_of_supply: e.place_of_supply, treatment: e.treatment, liability: e.liability, vat_category: e.vat_category,
      rate: e.rate, scheme: e.scheme, basis: e.basis_rate ? { rate: e.basis_rate } : undefined,
      law: [...(e.eu_articles ?? []).map((a) => ({ act: VAT_DIRECTIVE_ELI, article: a })), ...(e.national_law ?? [])],
    },
  };
};
/** An adapter that answers each case of `list` with exactly its expectation. */
const oracleOf = (list) => {
  const byFacts = new Map(list.flatMap((p) => p.cases.map((c) => [factsKey(c.facts, c.date), c.expect])));
  return (facts, date) => answerOf(byFacts.get(factsKey(facts, date)));
};
const oracle = oracleOf(packs);

test('the seven packs load, are well formed, and each case cites its law', () => {
  assert.deepEqual(packs.map((p) => p.pack), ['de', 'es', 'eu-commission', 'eu-core', 'fr', 'honesty', 'pt']);
  for (const p of packs) {
    assert.deepEqual(validatePack(p), []);
    assert.match(p.sha256, /^[0-9a-f]{64}$/);
    for (const c of p.cases) assert.ok(c.rests_on.length > 10, c.id);
  }
});

test('a case dated before the first tax point OBT covers is refused; that day itself is a case', () => {
  assert.equal(COVERS_FROM, '2025-01-01');
  const dated = (date) => { const p = structuredClone(packs[0]); p.cases[0].date = date; return validatePack(p); };
  assert.match(dated('2024-12-31').join(' '), /the date is before 2025-01-01, the first tax point OBT's tests cover/);
  assert.deepEqual(dated('2025-01-01'), []);
  assert.ok(packs.every((p) => p.cases.every((c) => c.date >= COVERS_FROM)));
});

test('the eu-commission words: the cross-border small business, the location evidence, the place of use, and checked shapes', () => {
  const p = structuredClone(packs[0]);
  Object.assign(p.cases[0].facts.seller, { small_enterprise_exempt_in: ['FR', 'ES'], union_turnover_within_limit: true, tbe_supplies_within_limit: false });
  p.cases[0].facts.buyer.location_evidence = [{ kind: 'ip_geolocation', country: 'DE', provided_by: 'customer' }, { kind: 'bank_location', country: 'DE', provided_by: 'third_party' }];
  p.cases[0].facts.supply.effective_use_country = 'NO';
  assert.deepEqual(validatePack(p), []);
  const refused = (mutate, why) => { const q = structuredClone(p); mutate(q.cases[0].facts); assert.match(validatePack(q).join(' '), why); };
  refused((f) => { f.seller.small_enterprise_exempt_in = 'FR'; }, /small_enterprise_exempt_in is a list of ISO country codes/);
  refused((f) => { f.seller.small_enterprise_exempt_in = ['fr']; }, /small_enterprise_exempt_in is a list of ISO country codes/);
  refused((f) => { f.seller.union_turnover_within_limit = 'yes'; }, /union_turnover_within_limit is true or false/);
  refused((f) => { f.buyer.location_evidence = [{ kind: 'ip_address', country: 'DE', provided_by: 'customer' }]; }, /location_evidence is a list of/);
  refused((f) => { f.buyer.location_evidence = [{ kind: 'ip_geolocation', country: 'DE', provided_by: 'bank' }]; }, /location_evidence is a list of/);
  refused((f) => { f.buyer.location_evidence = [{ kind: 'ip_geolocation', country: 'DE', provided_by: 'customer', ip: '1.2.3.4' }]; }, /location_evidence is a list of/);
  refused((f) => { f.buyer.location_evidence = []; }, /location_evidence is a list of/);
  refused((f) => { f.supply.effective_use_country = 'Norway'; }, /effective_use_country is an ISO country code/);
});

test('the fact words acquisitions taxed, a location presumption, a free supply for the business, an occasional transaction', () => {
  const p = structuredClone(packs[0]);
  Object.assign(p.cases[0].facts.buyer, { acquisitions_taxed: true, location_presumption: { article: 'art_24b_b', country: 'ES' } });
  Object.assign(p.cases[0].facts.supply, { free_of_charge: 'for_business', occasional_transaction: true });
  assert.deepEqual(validatePack(p), []);
  const refused = (mutate, why) => { const q = structuredClone(p); mutate(q.cases[0].facts); assert.match(validatePack(q).join(' '), why); };
  refused((f) => { f.buyer.acquisitions_taxed = 'yes'; }, /acquisitions_taxed is true or false/);
  refused((f) => { f.buyer.location_presumption = { article: 'art_24b_d', country: 'ES' }; }, /location_presumption is/);
  refused((f) => { f.buyer.location_presumption = { article: 'art_24a', country: 'es' }; }, /location_presumption is/);
  refused((f) => { f.buyer.location_presumption = { article: 'art_24a', country: 'ES', how: 'sim' }; }, /location_presumption is/);
  refused((f) => { f.supply.free_of_charge = true; }, /free_of_charge is for_business/);
  refused((f) => { f.supply.occasional_transaction = false; }, /occasional_transaction is true or absent/);
});

test('loadPublishedPacks: the live packs and each earlier published version, read whole, each once', () => {
  const all = loadPublishedPacks();
  const published = publishedPacks();
  assert.deepEqual(all.map((p) => `${p.pack}@${p.version}`).sort(), [...published.keys()].sort());
  for (const p of all) assert.equal(p.sha256, published.get(`${p.pack}@${p.version}`).sha256);
});

test('the fact word legal_form: one of the three legal forms, never another word', () => {
  const p = structuredClone(packs[0]);
  for (const form of ['natural_person', 'legal_person', 'public_body']) {
    const q = structuredClone(p); q.cases[0].facts.buyer.legal_form = form; assert.deepEqual(validatePack(q), []);
  }
  for (const word of ['company', 'NATURAL_PERSON', true, '']) {
    const q = structuredClone(p); q.cases[0].facts.buyer.legal_form = word;
    assert.match(validatePack(q).join(' '), /legal_form is natural_person, legal_person or public_body/);
  }
});

test('the fact word underlying_supply_rule: one of Part 3\'s place-of-supply rule words, on the rule intermediary only', () => {
  const p = structuredClone(packs.find((pk) => pk.pack === 'eu-commission'));
  const at = p.cases.findIndex((c) => c.facts.supply.rule === 'intermediary');
  const elsewhere = p.cases.findIndex((c) => c.facts.supply.rule !== 'intermediary');
  assert.ok(at >= 0 && elsewhere >= 0);
  for (const word of PLACE_OF_SUPPLY_RULES) {
    const q = structuredClone(p); q.cases[at].facts.supply.underlying_supply_rule = word;
    // An intermediary of a transport of goods states whether the goods leave the Community (Art. 153).
    if (['goods_transport', 'goods_transport_intra_eu', 'ancillary_transport'].includes(word)) q.cases[at].facts.supply.goods_exported = false;
    assert.deepEqual(validatePack(q), [], word);
  }
  // The engine's residual answer `other` has no OBT word: a case that would need it is not written.
  for (const word of ['hotel', 'other', 'IMMOVABLE_PROPERTY', true, '']) {
    const q = structuredClone(p); q.cases[at].facts.supply.underlying_supply_rule = word;
    assert.match(validatePack(q).join(' '), /underlying_supply_rule is not an OBT place-of-supply rule/);
  }
  const q = structuredClone(p); q.cases[elsewhere].facts.supply.underlying_supply_rule = 'immovable_property';
  assert.match(validatePack(q).join(' '), /underlying_supply_rule belongs to the rule intermediary \(Art\. 46\)/);
});

test('the fact word goods_exported: true or false, on a transport of goods or an activity ancillary to it only', () => {
  // Art. 146(1)(e): a transport "directly connected with the exportation" of goods is exempt, and an arrival in a Member
  // State does not rule it out, so a case states the word; eu-core-017 states that the goods stay in the Community.
  const p = structuredClone(packs.find((pk) => pk.pack === 'eu-core'));
  assert.equal(p.cases.find((c) => c.id === 'eu-core-017').facts.supply.goods_exported, false);
  const at = p.cases.findIndex((c) => c.facts.supply.rule === 'goods_transport_intra_eu');
  for (const rule of ['goods_transport', 'goods_transport_intra_eu', 'ancillary_transport']) for (const word of [true, false]) {
    const q = structuredClone(p); q.cases[at].facts.supply.rule = rule; q.cases[at].facts.supply.goods_exported = word;
    assert.deepEqual(validatePack(q).filter((m) => m.includes('goods_exported')), [], `${rule} ${word}`);
  }
  for (const word of ['false', 'no', 0, null]) {
    const q = structuredClone(p); q.cases[at].facts.supply.goods_exported = word;
    assert.match(validatePack(q).join(' '), /goods_exported is true or false/);
  }
  const elsewhere = p.cases.findIndex((c) => !['goods_transport', 'goods_transport_intra_eu', 'ancillary_transport'].includes(c.facts.supply.rule));
  const q = structuredClone(p); q.cases[elsewhere].facts.supply.goods_exported = false;
  assert.match(validatePack(q).join(' '), /goods_exported belongs to a transport of goods or an activity ancillary to it/);
});

test('🔒 a case of a transport of goods states goods_exported in a version that is run; an earlier version as published keeps the rules it was published under', () => {
  const TRANSPORT = ['goods_transport', 'goods_transport_intra_eu', 'ancillary_transport'];
  // Every case of the three rules that is run states it (eu-core-017, de-015, fr-015 today).
  const stated = packs.flatMap((pk) => pk.cases.filter((c) => TRANSPORT.includes(c.facts.supply.rule)).map((c) => [c.id, c.facts.supply.goods_exported]));
  assert.deepEqual(stated, [['de-015', false], ['eu-core-017', false], ['fr-015', false]]);
  // A case of a version that is run, without it, fails: for each of the three rules.
  const p = structuredClone(packs.find((pk) => pk.pack === 'eu-core'));
  const at = p.cases.findIndex((c) => c.id === 'eu-core-017');
  for (const rule of TRANSPORT) {
    const q = structuredClone(p); q.cases[at].facts.supply.rule = rule; delete q.cases[at].facts.supply.goods_exported;
    assert.match(validatePack(q).join(' '), /case eu-core-017: facts\.supply\.goods_exported \(true or false\) is stated on a transport of goods/, rule);
  }
  // The archived eu-core 2026.6, as published: its eu-core-017 does not state it, and the file passes.
  const file = join(packsDir, 'archive', 'eu-core-2026.6.json');
  assert.equal(earlierVersionOf(readFileSync(file)), 'eu-core@2026.6');
  const { sha256: oldSha, ...old } = loadPack(file);
  assert.equal(oldSha, EARLIER_VERSIONS['eu-core@2026.6']);
  assert.equal(old.cases.find((c) => c.id === 'eu-core-017').facts.supply.goods_exported, undefined);
  // Only its being published as it is spares it: read as a version that is run, the same pack fails.
  assert.deepEqual(validatePack(old, { earlierVersion: true }), []);
  assert.match(validatePack(old).join(' '), /case eu-core-017: facts\.supply\.goods_exported \(true or false\) is stated/);
  // A changed copy is no published version, so loadPack checks it by the rules of today.
  const dir = mkdtempSync(join(WORK, 'goods-exported-'));
  writeFileSync(join(dir, 'eu-core-2026.6.json'), `${JSON.stringify({ ...old, title: `${old.title} (a copy)` }, null, 2)}\n`);
  assert.throws(() => loadPack(join(dir, 'eu-core-2026.6.json')), /case eu-core-017: facts\.supply\.goods_exported \(true or false\) is stated/);

  // The pins can be given: a version that only the caller's list pins is checked by the rules it was published under,
  // by loadPack and by loadPublishedPacks alike.
  const mine = mkdtempSync(join(WORK, 'goods-exported-pins-'));
  mkdirSync(join(mine, 'archive'));
  const asPublished = readFileSync(file, 'utf8');
  assert.equal(asPublished.split('  "version": "2026.6",\n').length, 2);
  const bytes = asPublished.replace('  "version": "2026.6",\n', '  "version": "9.9",\n');
  writeFileSync(join(mine, 'archive', 'eu-core-9.9.json'), bytes);
  const pins = { 'eu-core@9.9': sha256(bytes) };
  assert.throws(() => loadPack(join(mine, 'archive', 'eu-core-9.9.json')), /case eu-core-017: facts\.supply\.goods_exported \(true or false\) is stated/);
  assert.equal(loadPack(join(mine, 'archive', 'eu-core-9.9.json'), { earlier: pins }).version, '9.9');
  assert.deepEqual(loadPublishedPacks(mine, pins).map((pk) => `${pk.pack}@${pk.version}`), ['eu-core@9.9']);
  // A case that tests that the engine asks for the fact leaves it out on purpose (as honesty-005 leaves out hire_days).
  const asks = structuredClone(p);
  delete asks.cases[at].facts.supply.goods_exported;
  asks.cases[at].expect = { outcome: 'not_decided' };
  assert.deepEqual(validatePack(asks).filter((m) => m.includes('goods_exported')), []);
  asks.cases[at].expect = { ...p.cases[at].expect, outcome: 'decided' };
  assert.match(validatePack(asks).join(' '), /case eu-core-017: facts\.supply\.goods_exported \(true or false\) is stated/);
  // An intermediary that arranges a transport of goods states it as well (Art. 153), and one that arranges another
  // supply does not.
  const agent = p.cases.findIndex((c) => c.id === 'eu-core-007');
  for (const rule of TRANSPORT) {
    const q = structuredClone(p);
    q.cases[agent].facts.supply.underlying_supply_rule = rule;
    assert.match(validatePack(q).join(' '), /case eu-core-007: facts\.supply\.goods_exported \(true or false\) is stated on a transport of goods or an activity ancillary to it, and on an intermediary's service that arranges one/, rule);
    for (const word of [true, false]) {
      q.cases[agent].facts.supply.goods_exported = word;
      assert.deepEqual(validatePack(q).filter((m) => m.includes('goods_exported')), [], `${rule} ${word}`);
    }
  }
  const hotel = structuredClone(p); hotel.cases[agent].facts.supply.goods_exported = false;
  assert.match(validatePack(hotel).join(' '), /case eu-core-007: facts\.supply\.goods_exported belongs to a transport of goods or an activity ancillary to it .*or to an intermediary that arranges one/);
});

test('the fact word underlying_supply_postal_code: text, on the rule intermediary only, beside underlying_supply_country', () => {
  const p = structuredClone(packs.find((pk) => pk.pack === 'eu-commission'));
  const at = p.cases.findIndex((c) => c.facts.supply.rule === 'intermediary');
  const elsewhere = p.cases.findIndex((c) => c.facts.supply.rule !== 'intermediary');
  assert.ok(at >= 0 && elsewhere >= 0);
  const q0 = structuredClone(p); q0.cases[at].facts.supply.underlying_supply_postal_code = '35001'; assert.deepEqual(validatePack(q0), []);
  for (const word of [35001, '', '  ', true]) {
    const q = structuredClone(p); q.cases[at].facts.supply.underlying_supply_postal_code = word;
    assert.match(validatePack(q).join(' '), /underlying_supply_postal_code is a postal code, as text/);
  }
  const q1 = structuredClone(p); q1.cases[elsewhere].facts.supply.underlying_supply_postal_code = '28001';
  assert.match(validatePack(q1).join(' '), /underlying_supply_postal_code belongs to the rule intermediary \(Art\. 46\)/);
  const q2 = structuredClone(p); q2.cases[at].facts.supply.underlying_supply_postal_code = '28001'; delete q2.cases[at].facts.supply.underlying_supply_country;
  assert.match(validatePack(q2).join(' '), /underlying_supply_postal_code stands beside facts\.supply\.underlying_supply_country/);
});

test('who transports the goods: supplier or customer (the point of Art. 146(1) for an export)', () => {
  const p = structuredClone(packs[0]);
  p.cases[0].facts.supply.transported_by = 'supplier';
  assert.deepEqual(validatePack(p), []);
  p.cases[0].facts.supply.transported_by = 'customer';
  assert.deepEqual(validatePack(p), []);
  p.cases[0].facts.supply.transported_by = 'a carrier';
  assert.match(validatePack(p).join(' '), /transported_by is supplier or customer/);
});

test('a chain sale and a three-party sale are fact words: each closed (Directive Arts. 36a, 141, 197)', () => {
  const p = structuredClone(packs[0]);
  const withSupply = (extra) => {
    const q = structuredClone(p);
    q.cases[0].facts.supply = { rule: 'goods', dispatch_country: 'PT', arrival_country: 'DE', ...extra };
    return validatePack(q);
  };
  const chain = { transport_by: 'intermediary_operator', seller: 'the_party_that_transports' };
  for (const transport_by of ['first_supplier', 'intermediary_operator', 'last_customer']) {
    for (const seller of ['the_party_that_transports', 'supplier_of_the_party_that_transports', 'earlier_in_the_chain', 'later_in_the_chain']) {
      // The first supplier has no supplier, and nobody sells after the last customer.
      const noSuchParty = (transport_by === 'first_supplier' && seller === 'supplier_of_the_party_that_transports') || (transport_by === 'last_customer' && seller === 'later_in_the_chain');
      const problems = withSupply({ chain: { transport_by, seller } });
      if (noSuchParty) assert.match(problems.join(' '), new RegExp(`with transport_by ${transport_by} no party is the seller ${seller}`));
      else assert.deepEqual(problems, []);
    }
  }
  for (const gave of [true, false]) assert.deepEqual(withSupply({ chain: { ...chain, intermediary_operator_gave_departure_state_number: gave } }), []);
  assert.match(withSupply({ chain: { ...chain, intermediary_operator_gave_departure_state_number: 'yes' } }).join(' '), /facts.supply.chain is \{ transport_by/);
  assert.match(withSupply({ chain: { ...chain, seller_gave_departure_state_number: true } }).join(' '), /facts.supply.chain is \{ transport_by/);
  assert.match(withSupply({ chain: { transport_by: 'a_carrier', seller: 'the_party_that_transports' } }).join(' '), /facts.supply.chain is \{ transport_by/);
  assert.match(withSupply({ chain: { transport_by: 'first_supplier' } }).join(' '), /facts.supply.chain is \{ transport_by/);
  // A chain is of goods.
  const service = structuredClone(p);
  service.cases[0].facts.supply = { rule: 'general_service', chain };
  assert.match(validatePack(service).join(' '), /chain belongs to the rule goods/);
  // A three-party sale: the Member State of the seller's number, and a chain beside it.
  assert.deepEqual(withSupply({ chain, triangular: { seller_number_issued_by: 'PT' } }), []);
  assert.deepEqual(withSupply({ chain, triangular: { seller_number_issued_by: 'PT', seller_registered_in_arrival_state: false } }), []);
  // Whether the seller is established in the State of arrival is `seller.country` and `arrival_country`: no word.
  assert.match(withSupply({ chain, triangular: { seller_number_issued_by: 'PT', seller_established_in_arrival_state: false } }).join(' '), /facts.supply.triangular is \{ seller_number_issued_by/);
  assert.match(withSupply({ triangular: { seller_number_issued_by: 'PT' } }).join(' '), /triangular needs facts.supply.chain/);
  assert.match(withSupply({ chain, triangular: { seller_number_issued_by: 'Portugal' } }).join(' '), /facts.supply.triangular is \{ seller_number_issued_by/);
  assert.deepEqual(withSupply({ chain, triangular: { seller_number_issued_by: 'PT', seller_registered_in_arrival_state: true } }), []);
  assert.match(withSupply({ chain, triangular: { seller_number_issued_by: 'PT', seller_registered_in_arrival_state: 'yes' } }).join(' '), /facts.supply.triangular is \{ seller_number_issued_by/);
  // Art. 36a(3): no intermediary operator when the first supplier or the last customer transports the goods.
  for (const transport_by of ['first_supplier', 'last_customer']) {
    assert.match(withSupply({ chain: { transport_by, seller: 'the_party_that_transports', intermediary_operator_gave_departure_state_number: true } }).join(' '), /the chain has no intermediary operator/);
  }
  // A seller that sells TO the intermediary operator: the number the operator gave it is the buyer's number.
  const sellsToOperator = (gave, vat_number) => {
    const q = structuredClone(p);
    q.cases[0].facts.buyer = { ...q.cases[0].facts.buyer, vat_number };
    q.cases[0].facts.supply = { rule: 'goods', dispatch_country: 'PT', arrival_country: 'DE', chain: { transport_by: 'intermediary_operator', seller: 'supplier_of_the_party_that_transports', intermediary_operator_gave_departure_state_number: gave } };
    return validatePack(q);
  };
  assert.deepEqual(sellsToOperator(true, 'PT509999990'), []);
  assert.deepEqual(sellsToOperator(false, 'DE123456789'), []);
  assert.match(sellsToOperator(true, 'DE123456789').join(' '), /vat_number must then be a number of facts.supply.dispatch_country/);
  assert.match(sellsToOperator(false, 'PT509999990').join(' '), /vat_number must then not be a number of facts.supply.dispatch_country/);
  assert.match(sellsToOperator(true, undefined).join(' '), /vat_number must then be a number of facts.supply.dispatch_country/);
});

test('goods sent from outside the Community: the words of the import, each closed (Directive Arts. 32, 33, 369l)', () => {
  const p = structuredClone(packs[0]);
  const withFacts = (supply, seller = {}) => {
    const q = structuredClone(p);
    q.cases[0].facts.seller = { ...q.cases[0].facts.seller, ...seller };
    q.cases[0].facts.supply = { rule: 'goods', dispatch_country: 'CN', arrival_country: 'DE', ...supply };
    return validatePack(q);
  };
  assert.deepEqual(withFacts({ imported_into: 'DE', importer: 'customer' }), []);
  assert.deepEqual(withFacts({ imported_into: 'NL', importer: 'supplier', excise_goods: false }, { ioss_registered: false }), []);
  assert.deepEqual(withFacts({ imported_into: 'DE', consignment_intrinsic_value_eur: 84 }, { ioss_registered: true }), []);
  assert.deepEqual(withFacts({ imported_into: 'DE', consignment_intrinsic_value_eur: 149.99, excise_goods: true }, { ioss_registered: true }), []);
  assert.match(withFacts({ imported_into: 'Germany' }).join(' '), /imported_into is an ISO country code/);
  assert.match(withFacts({ importer: 'a carrier' }).join(' '), /importer is supplier or customer/);
  // The value is a number, never a yes or no: the limit of Art. 369l is the engine's rule, not the case's.
  for (const value of [0, -5, '84', true, Number.NaN]) {
    assert.match(withFacts({ imported_into: 'DE', consignment_intrinsic_value_eur: value }).join(' '), /consignment_intrinsic_value_eur is a number above zero/);
  }
  assert.match(withFacts({ excise_goods: 'wine' }).join(' '), /excise_goods is true or false/);
  assert.match(withFacts({}, { ioss_registered: 'yes' }).join(' '), /ioss_registered is true or false/);
  // A seller under the scheme that sells imported goods states the value: the decision turns on it.
  assert.match(withFacts({ imported_into: 'DE' }, { ioss_registered: true }).join(' '), /consignment_intrinsic_value_eur is needed/);
  assert.match(withFacts({ importer: 'customer' }, { ioss_registered: true }).join(' '), /consignment_intrinsic_value_eur is needed/);
  assert.deepEqual(withFacts({ imported_into: 'DE' }, { ioss_registered: false }), []);
  // The four words belong to a sale of goods.
  const service = structuredClone(p);
  service.cases[0].facts.supply = { rule: 'general_service', imported_into: 'DE', excise_goods: false };
  const problems = validatePack(service).join(' ');
  assert.match(problems, /imported_into belongs to the rule goods/);
  assert.match(problems, /excise_goods belongs to the rule goods/);
});

test('a platform deemed to be the supplier is a fact word, closed, with the conditions of Art. 14a', () => {
  const p = structuredClone(packs[0]);
  const withSupply = (supply) => { const q = structuredClone(p); q.cases[0].facts.supply = { rule: 'goods', ...supply }; return validatePack(q); };
  const within = (sale, extra = {}) => ({ limb: 'supply_within_community', sale, ...extra });
  // Art. 14a(2): the platform's own sale states that the underlying seller is not established in the Community.
  assert.deepEqual(withSupply({ dispatch_country: 'FR', arrival_country: 'DE', deemed_supplier: within('platform_to_customer', { underlying_seller_established_in_community: false }) }), []);
  assert.match(withSupply({ dispatch_country: 'FR', deemed_supplier: within('platform_to_customer') }).join(' '), /underlying_seller_established_in_community is false on the platform's sale under Art. 14a\(2\)/);
  assert.match(withSupply({ dispatch_country: 'FR', deemed_supplier: within('platform_to_customer', { underlying_seller_established_in_community: true }) }).join(' '), /the platform is no deemed supplier/);
  // The underlying seller's supply to the platform: seller.country says where it is established; the case says where the goods go.
  assert.deepEqual(withSupply({ dispatch_country: 'FR', arrival_country: 'DE', deemed_supplier: within('seller_to_platform') }), []);
  assert.match(withSupply({ dispatch_country: 'FR', deemed_supplier: within('seller_to_platform') }).join(' '), /seller_to_platform needs facts.supply.arrival_country/);
  assert.match(withSupply({ dispatch_country: 'FR', arrival_country: 'DE', deemed_supplier: within('seller_to_platform', { underlying_seller_established_in_community: false }) }).join(' '), /stated on the platform's sale under Art. 14a\(2\) only/);
  // Art. 14a(1): a consignment "of an intrinsic value not exceeding EUR 150", so the value is stated and within it.
  const consignment = (sale, value) => ({ dispatch_country: 'CN', arrival_country: 'DE', imported_into: 'DE', ...(value === undefined ? {} : { consignment_intrinsic_value_eur: value }), deemed_supplier: { limb: 'imported_consignment', sale } });
  for (const value of [84, 150]) for (const sale of ['platform_to_customer', 'seller_to_platform']) assert.deepEqual(withSupply(consignment(sale, value)), []);
  assert.match(withSupply(consignment('platform_to_customer')).join(' '), /imported_consignment needs facts.supply.consignment_intrinsic_value_eur/);
  assert.match(withSupply(consignment('platform_to_customer', 150.01)).join(' '), /not exceeding EUR 150" \(Art. 14a\(1\)\), and this one is of 150.01 euro/);
  assert.match(withSupply({ ...consignment('platform_to_customer', 84), deemed_supplier: { limb: 'imported_consignment', sale: 'platform_to_customer', underlying_seller_established_in_community: false } }).join(' '), /stated on the platform's sale under Art. 14a\(2\) only/);
  // Closed lists and members; goods only; no chain, three-party sale or call-off stock beside it (Art. 36a(4)).
  assert.match(withSupply({ dispatch_country: 'FR', deemed_supplier: { limb: 'a_marketplace', sale: 'platform_to_customer' } }).join(' '), /deemed_supplier is \{ limb/);
  assert.match(withSupply({ dispatch_country: 'FR', deemed_supplier: { limb: 'supply_within_community', sale: 'to_the_buyer' } }).join(' '), /deemed_supplier is \{ limb/);
  assert.match(withSupply({ dispatch_country: 'FR', arrival_country: 'DE', deemed_supplier: within('seller_to_platform', { sets_terms: false }) }).join(' '), /deemed_supplier is \{ limb/);
  const service = structuredClone(p);
  service.cases[0].facts.supply = { rule: 'electronic_service', arrival_country: 'DE', deemed_supplier: within('seller_to_platform') };
  assert.match(validatePack(service).join(' '), /deemed_supplier belongs to the rule goods/);
  const beside = withSupply({ dispatch_country: 'FR', arrival_country: 'DE', deemed_supplier: within('seller_to_platform'), chain: { transport_by: 'first_supplier', seller: 'the_party_that_transports' } }).join(' ');
  assert.match(beside, /deemed_supplier stands with no chain beside it/);
});

test('a call-off stock event and a voucher are fact words: each closed (Directive Arts. 17a, 30a, 30b)', () => {
  const p = structuredClone(packs[0]);
  const withSupply = (extra) => { const q = structuredClone(p); Object.assign(q.cases[0].facts.supply, extra); return validatePack(q); };
  // The two events that end in a transfer of the seller's own goods say if the seller has a VAT number of the State of
  // arrival (Art. 138(2)(c)); the other four do not take that fact.
  for (const event of ['transfer_out', 'call_off', 'returned', 'customer_substituted']) {
    assert.deepEqual(withSupply({ call_off_stock: { event } }), []);
    assert.match(withSupply({ call_off_stock: { event, seller_identified_in_arrival_state: true } }).join(' '), /stated on twelve_months_passed and condition_ended/);
  }
  for (const event of ['twelve_months_passed', 'condition_ended']) {
    for (const identified of [true, false]) assert.deepEqual(withSupply({ call_off_stock: { event, seller_identified_in_arrival_state: identified } }), []);
    assert.match(withSupply({ call_off_stock: { event } }).join(' '), /stated on twelve_months_passed and condition_ended/);
    assert.match(withSupply({ call_off_stock: { event, seller_identified_in_arrival_state: 'yes' } }).join(' '), /call_off_stock is \{ event, seller_identified_in_arrival_state/);
  }
  assert.match(withSupply({ call_off_stock: { event: 'sold' } }).join(' '), /call_off_stock is \{ event, seller_identified_in_arrival_state/);
  assert.match(withSupply({ call_off_stock: { event: 'call_off', months: 3 } }).join(' '), /call_off_stock is \{ event, seller_identified_in_arrival_state/);
  assert.match(withSupply({ call_off_stock: 'call_off' }).join(' '), /call_off_stock is \{ event, seller_identified_in_arrival_state/);
  for (const kind of ['single_purpose', 'multi_purpose']) for (const event of ['transfer', 'redemption']) {
    assert.deepEqual(withSupply({ voucher: { kind, event } }), []);
  }
  assert.deepEqual(withSupply({ voucher: { kind: 'single_purpose', event: 'transfer', in_name_of_other: true } }), []);
  assert.match(withSupply({ voucher: { kind: 'gift_card', event: 'transfer' } }).join(' '), /voucher is \{ kind/);
  assert.match(withSupply({ voucher: { kind: 'multi_purpose', event: 'sale' } }).join(' '), /voucher is \{ kind/);
  assert.match(withSupply({ voucher: { kind: 'multi_purpose', event: 'transfer', in_name_of_other: 'yes' } }).join(' '), /voucher is \{ kind/);
  assert.match(withSupply({ voucher: { kind: 'multi_purpose', event: 'transfer', issuer: 'PT' } }).join(' '), /voucher is \{ kind/);
  assert.match(withSupply({ vouchers: { kind: 'multi_purpose', event: 'transfer' } }).join(' '), /facts\.supply\.vouchers is not an OBT fact word/);
});

test('an expected scheme of null: no special scheme; a scheme in the answer then differs, and none passes', () => {
  const answer = (scheme) => ({ outcome: 'decided', decision: { place_of_supply: { country: 'FR' }, ...(scheme ? { scheme } : {}), law: [] } });
  assert.deepEqual(compareAnswer({ scheme: null }, answer(undefined)), []);
  assert.deepEqual(compareAnswer({ scheme: null }, answer('oss_union')).map((d) => d.member), ['scheme']);
  assert.deepEqual(compareAnswer({ scheme: 'oss_union' }, answer('oss_union')), []);
  assert.deepEqual(compareAnswer({ scheme: 'oss_union' }, answer(undefined)).map((d) => d.member), ['scheme']);
  const p = structuredClone(packs[0]);
  p.cases[0].expect.scheme = null;
  assert.deepEqual(validatePack(p), []);
  p.cases[0].expect.scheme = 'one_stop_shop';
  assert.match(validatePack(p).join(' '), /expect\.scheme is a word of Annex A\.3, or null/);
});

test('a pack with a word outside OBT\'s fact words is refused (packs stay engine-neutral)', () => {
  const p = structuredClone(packs[0]);
  p.cases[0].facts.supply.domesticCode = 'pt_lista I-2.27';
  assert.match(validatePack(p).join(' '), /facts\.supply\.domesticCode is not an OBT fact word/);
});

test('sources: a list of { quote, ref }, the exact words and the place as a legal reference; anything else is refused', () => {
  const pack = JSON.parse(JSON.stringify(packs.find((p) => p.pack === 'eu-core')));
  delete pack.sha256;
  const withSources = (sources) => ({ ...pack, cases: [{ ...pack.cases[0], sources }] });
  assert.deepEqual(validatePack(withSources([{ quote: 'the place of supply of services', ref: 'eu:dir.2006.112@2025-04-14/art_44' }])), []);
  const art44 = 'eu:dir.2006.112@2025-04-14/art_44';
  for (const bad of [
    [{ quote: 'q', ref: '' }], [{ quote: 'q', ref: 'Art. 44' }], [{ quote: 'q', ref: 'eu:dir 2006' }], [{ quote: 'q', ref: 44 }],
    [{ quote: 'q', ref: 'EU:dir.2006.112' }], [], 'x', [{ quote: 'q' }], [{ ref: art44 }], [{ quote: '', ref: art44 }],
    [{ quote: 'q', ref: art44, page: 3 }], [{ file: 'law/directive.txt', quote: 'q', ref: art44 }],
  ]) {
    assert.match(validatePack(withSources(bad)).join(' '), /sources is a list of \{ quote, ref \}/, JSON.stringify(bad));
  }
});

test('the oracle passes every case; the report names the engine, each pack and its hash', async () => {
  const r = await runConformance(oracle, { packs, now: () => new Date('2026-12-01T00:00:00Z') });
  assert.equal(r.totals.passed, r.totals.cases);
  assert.deepEqual(r.engine, ENGINE);
  assert.equal(r.run_at, '2026-12-01T00:00:00.000Z');
  assert.equal(r.packs.length, 7);
});

test('a wrong rate, a missing article, a guess where facts are missing: each is its own diff', () => {
  const pt005 = packs.find((p) => p.pack === 'pt').cases.find((c) => c.id === 'pt-005');
  const a = answerOf(pt005.expect);
  a.decision.rate = '23';
  a.decision.law = a.decision.law.filter((l) => l.article !== 'Lista I verba 2.27');
  assert.deepEqual(compareAnswer(pt005.expect, a).map((d) => d.member), ['rate', 'law:PT-CIVA:Lista I verba 2.27']);
  const h1 = packs.find((p) => p.pack === 'honesty').cases[0];
  assert.deepEqual(compareAnswer(h1.expect, { engine: ENGINE, outcome: 'decided', decision: {} }).map((d) => d.member), ['outcome', 'needs:buyer_location']);
});

test('an adapter that throws fails its case, never the run; an engine that changes mid-run is named', async () => {
  let n = 0;
  const r = await runConformance((f, d) => { n += 1; if (n === 1) throw new Error('boom'); return { ...oracle(f, d), engine: { ...ENGINE, version: String(n % 2) } }; }, { packs });
  assert.equal(r.results[0].diffs[0].member, 'error');
  assert.equal(r.engine, null);
  assert.ok(r.engine_changed.length >= 2);
});

test('the endpoint adapter posts the format, the date and the facts, never the case id', async () => {
  let sent;
  const fetchImpl = async (url, init) => { sent = { url, init, body: JSON.parse(init.body) }; return { ok: true, status: 200, json: async () => ({ engine: ENGINE, outcome: 'needs_facts' }) }; };
  await endpointAdapter('https://engine.example/obt/v0/decide', { fetchImpl, minIntervalMs: 0 })({ seller: {}, buyer: {}, supply: {} }, '2026-12-01');
  assert.deepEqual(Object.keys(sent.body).sort(), ['date', 'facts', 'format']);
  assert.equal(sent.body.format, 'obt-vat-conformance-request/v0');
  assert.equal(sent.init.headers.authorization, undefined);
});

const ok = (body = { engine: ENGINE, outcome: 'needs_facts' }) => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => body });
const tooMany = (retryAfter) => ({ ok: false, status: 429, headers: { get: (h) => (h === 'retry-after' ? retryAfter : null) }, json: async () => ({}) });

test('a test key goes as a Bearer token, over HTTPS only, and never in the body', async () => {
  let sent;
  const fetchImpl = async (url, init) => { sent = init; return ok(); };
  await endpointAdapter('https://engine.example/obt/v0/decide', { key: 'k-123', fetchImpl, minIntervalMs: 0 })({ seller: {}, buyer: {}, supply: {} }, '2026-12-01');
  assert.equal(sent.headers.authorization, 'Bearer k-123');
  assert.equal(sent.body.includes('k-123'), false);
  assert.throws(() => endpointAdapter('http://engine.example/obt/v0/decide', { key: 'k-123' }), /HTTPS only/);
  assert.doesNotThrow(() => endpointAdapter('http://localhost:3001/obt/v0/decide', { key: 'k-123' }));
});

test('calls are at least minIntervalMs apart, one at a time', async () => {
  let t = 0; const waits = [];
  const a = endpointAdapter('https://e.example/d', { fetchImpl: async () => ok(), minIntervalMs: 1000, now: () => t, sleep: async (ms) => { waits.push(ms); t += ms; } });
  await a({}, '2026-12-01'); t += 200; await a({}, '2026-12-01');
  assert.deepEqual(waits, [800]);
});

test('a 429 waits its Retry-After once; a second 429, a long or a missing Retry-After fails the case', async () => {
  const run = async (replies, maxRetryAfterMs = 60_000) => {
    const queue = [...replies]; const waits = [];
    const a = endpointAdapter('https://e.example/d', { fetchImpl: async () => queue.shift(), minIntervalMs: 0, maxRetryAfterMs, now: () => 0, sleep: async (ms) => { waits.push(ms); } });
    try { return { answer: await a({}, '2026-12-01'), waits }; } catch (e) { return { error: e.message, waits }; }
  };
  const once = await run([tooMany('2'), ok()]);
  assert.equal(once.answer.outcome, 'needs_facts');
  assert.deepEqual(once.waits, [2000]);
  assert.match((await run([tooMany('2'), tooMany('2')])).error, /after its Retry-After/);
  assert.match((await run([tooMany('120')])).error, /beyond what a run waits/);
  assert.match((await run([tooMany(null)])).error, /beyond what a run waits/);
});

test('an error status or a reply that is not JSON fails the case by name', async () => {
  const a = (reply) => endpointAdapter('https://e.example/d', { fetchImpl: async () => reply, minIntervalMs: 0 })({}, '2026-12-01');
  await assert.rejects(a({ ok: false, status: 503, headers: { get: () => null } }), /answered 503/);
  await assert.rejects(a({ ok: true, status: 200, headers: { get: () => null }, json: async () => { throw new SyntaxError('x'); } }), /did not answer JSON/);
});

test('a citation passes at the expected point or inside it, never less exact or beside it', async () => {
  const { citesWithin } = await import('../src/index.mjs');
  assert.equal(citesWithin('54(1)', '54(1)'), true);
  assert.equal(citesWithin('54(1)(a)', '54(1)'), true);
  assert.equal(citesWithin('54', '54(1)'), false);
  assert.equal(citesWithin('54(2)(b)', '54(1)'), false);
  assert.equal(citesWithin('54a', '54'), false);
  assert.equal(citesWithin('369a', '369a'), true);
  assert.equal(citesWithin('Art. 54', '54'), false);
  // A point of Annex III (OBT Part 3, OBT-RCP-5.5-36): exact at its point, never at a point beside it.
  assert.equal(citesWithin('Annex III(10)', 'Annex III(10)'), true);
  assert.equal(citesWithin('Annex III(10a)', 'Annex III(10)'), false);
  assert.equal(citesWithin('Annex III(1)', 'Annex III(10)'), false);
  assert.equal(citesWithin('10', 'Annex III(10)'), false);
  assert.equal(citesWithin('Annex III 10', 'Annex III(10)'), false);
});

test('an expected Directive citation is a form the runner reads ("54(1)", "Annex III(10)"); anything else is refused', () => {
  const p = structuredClone(packs[0]);
  p.cases[0].expect.eu_articles = ['Annex III(10)', '54(1)'];
  assert.deepEqual(validatePack(p), []);
  p.cases[0].expect.eu_articles = ['Art. 54'];
  assert.match(validatePack(p).join(' '), /expect\.eu_articles is a list of Directive citations/);
});

test('a broader citation of the right article is less exact, not a fail; a citation beside it fails; two counts', async () => {
  const { citesAround } = await import('../src/index.mjs');
  assert.equal(citesAround('54', '54(1)'), true);
  assert.equal(citesAround('54', '54(2)(b)'), true);
  assert.equal(citesAround('54(1)', '54(1)'), false);
  assert.equal(citesAround('54(2)', '54(1)'), false);
  assert.equal(citesAround('5', '54(1)'), false);
  const broaden = (article) => (facts, date) => {
    const a = oracle(facts, date);
    if (a.decision) a.decision.law = a.decision.law.map((l) => (l.act === VAT_DIRECTIVE_ELI && l.article === '54(1)' ? { ...l, article } : l));
    return a;
  };
  const eu = packs.filter((p) => p.pack === 'eu-core');
  const wants541 = eu[0].cases.filter((c) => (c.expect.eu_articles ?? []).includes('54(1)')).map((c) => c.id);
  assert.ok(wants541.length >= 1);
  const broad = await runConformance(broaden('54'), { packs: eu });
  assert.equal(broad.packs[0].passed, broad.packs[0].cases);
  assert.equal(broad.packs[0].exact, broad.packs[0].cases - wants541.length);
  assert.equal(broad.totals.exact, broad.totals.cases - wants541.length);
  const noted = broad.results.filter((r) => r.less_exact);
  assert.deepEqual(noted.map((r) => r.id), wants541);
  assert.deepEqual(noted[0].less_exact, [{ member: 'law:eu:54(1)', expected: '54(1)', actual: ['54'] }]);
  const beside = await runConformance(broaden('54(2)'), { packs: eu });
  assert.equal(beside.packs[0].passed, beside.packs[0].cases - wants541.length);
  assert.ok(beside.results.filter((r) => !r.pass).every((r) => r.diffs.some((d) => d.member === 'law:eu:54(1)') && !r.less_exact));
  const exact = await runConformance(oracle, { packs: eu });
  assert.equal(exact.packs[0].exact, exact.packs[0].cases);
});

test('a case names an OBT place-of-supply rule, and the place words are checked', async () => {
  const { validatePack } = await import('../src/index.mjs');
  const base = { pack: 'x', version: '2026.1', title: 'x', law_read_on: '2026-11-29', cases: [{ id: 'x-1', title: 't', date: '2026-12-01', rests_on: 'Art. 44',
    facts: { seller: { country: 'PT' }, buyer: { country: 'DE', taxable_person: true }, supply: { rule: 'general_service' } }, expect: {} }] };
  assert.deepEqual(validatePack(base), []);
  const bad = structuredClone(base); bad.cases[0].facts.supply = { rule: 'general', art59_point: 'z', hire_days: 1.5, energy_to: 'x' };
  const errs = validatePack(bad).join('\n');
  for (const w of ['place-of-supply rule', 'art59_point', 'hire_days', 'energy_to']) assert.match(errs, new RegExp(w));
});

test('a company signs its report; the listed key verifies it, any other key or change does not', async () => {
  const { newReportKey, signReport, verifyReport, runConformance: run } = await import('../src/index.mjs');
  const oracle = (await import('../src/index.mjs')).loadPacks();
  const answer = (c) => ({ engine: ENGINE, outcome: c.expect.outcome === 'not_decided' ? 'needs_facts' : 'decided', decision: {}, needs: [] });
  const report = await run(async (f, d) => answer(oracle.flatMap((p) => p.cases).find((c) => c.date === d && JSON.stringify(c.facts) === JSON.stringify(f))), { now: () => new Date('2026-12-01T10:00:00Z') });
  const { privateJwk, publicJwk } = await newReportKey();
  const jws = await signReport(report, privateJwk);
  const good = await verifyReport(jws, publicJwk);
  assert.equal(good.ok, true);
  assert.deepEqual(good.report, report);
  const other = await newReportKey();
  assert.match((await verifyReport(jws, other.publicJwk)).reason, /another key/);
  const [h, p, s] = jws.split('.');
  const changed = Buffer.from(JSON.stringify({ ...report, totals: { cases: 1, passed: 1 } })).toString('base64url');
  assert.match((await verifyReport(`${h}.${changed}.${s}`, publicJwk)).reason, /does not verify/);
  const none = Buffer.from(JSON.stringify({ alg: 'none', typ: 'obt-vat-conformance-report+jws' })).toString('base64url');
  assert.match((await verifyReport(`${none}.${p}.`, publicJwk)).reason, /not ES256/);
  assert.equal((await verifyReport('a.b', publicJwk)).ok, false);
});

test('🔒 the tests\' run time is not still to come on the day the newest version is made: a report run at it is listed by a clock at the first moment of that day', async () => {
  const { newReportKey, signReport, checkImplementations } = await import('../src/index.mjs');
  const { privateJwk, publicJwk } = await newReportKey();
  const newestDay = packs.map(bornOf).sort().at(-1);
  // The clock of a test run on the morning a version is made, before any other hour of that day.
  const firstMoment = () => new Date(`${newestDay}T00:00:00.000Z`);
  assert.ok(Date.parse(RAN) <= firstMoment().getTime(), `the run time ${RAN} is later than the first moment of ${newestDay}: a run on that morning would call it still to come`);
  assert.ok(RAN.slice(0, 10) >= newestDay, `the run time ${RAN} is before the newest pack was born on ${newestDay}`);
  const report = await runConformance(oracle, { now: () => new Date(RAN) });
  const jws = await signReport(report, privateJwk);
  const entry = { engine: ENGINE, level: 1, company: { name: 'Example Engine Co', key: publicJwk }, report: { href: 'reports/morning.jws', sha256: sha256(jws) } };
  assert.deepEqual((await checkImplementations({ implementations: [entry] }, async () => `${jws}\n`, undefined, { now: firstMoment })).problems, []);
});

test('the list: an entry needs its file, its hash, its signature, its engine, and a report of whole runs of published packs with Level 1 packs passed in full', async () => {
  const { newReportKey, signReport, checkImplementations } = await import('../src/index.mjs');
  const { privateJwk, publicJwk } = await newReportKey();
  const sha = sha256;
  const at = () => new Date(RAN);
  // A real run of the seven packs: every case of the level's packs passes; the cases of `pt`, which the level does not
  // need, get an empty decision and fail.
  const ptKeys = new Set(packs.find((p) => p.pack === 'pt').cases.map((c) => factsKey(c.facts, c.date)));
  const report = await runConformance((facts, date) => (ptKeys.has(factsKey(facts, date)) ? { engine: ENGINE, outcome: 'decided', decision: {} } : oracle(facts, date)), { now: at });
  const core = report.packs.find((p) => p.pack === 'eu-core');
  const coreKey = `eu-core@${core.version}`;
  assert.deepEqual(reportCoverageProblems(report), []);
  assert.deepEqual(reportCoverageProblems({}), ['the report names no packs']);
  assert.deepEqual(reportCoverageProblems({ packs: report.packs }), ['the report holds no results list']);

  const files = {};
  const read = async (h) => { if (!(h in files)) throw new Error('missing'); return files[h]; };
  const entryOf = async (name, r) => { const jws = await signReport(r, privateJwk); files[`reports/${name}.jws`] = `${jws}\n`; return { engine: ENGINE, level: 1, company: { name: 'Example Engine Co', key: publicJwk }, report: { href: `reports/${name}.jws`, sha256: sha(jws) } }; };
  const entry = await entryOf('example-4.2.0', report);
  const good = await checkImplementations({ implementations: [entry] }, read);
  assert.deepEqual(good.problems, []);
  assert.equal(good.listing[0].company, 'Example Engine Co');
  assert.deepEqual(good.listing[0].packs.map((p) => `${p.pack} ${p.passed}/${p.cases}`), report.packs.map((p) => `${p.pack} ${p.passed}/${p.cases}`));
  assert.equal(core.cases, packs.find((p) => p.pack === 'eu-core').cases.length);
  assert.equal(core.passed, core.cases);
  const pt = report.packs.find((p) => p.pack === 'pt');
  assert.ok(pt.passed < pt.cases, 'a pack the level does not need may fail and still be listed, with its true counts');

  const bad = async (e, re) => assert.match((await checkImplementations({ implementations: [e] }, read)).problems.join('\n'), re);
  await bad({ ...entry, level: 2 }, /Level 1 only/);
  // No member the list does not name: a word beside an entry would read as OBT's ("verified", "certified").
  await bad({ ...entry, verified: 'Certified by OBT' }, /members the list does not take: verified/);
  await bad({ ...entry, company: { ...entry.company, certified: true } }, /company\.certified/);
  await bad({ ...entry, report: { ...entry.report, level: 3 } }, /report\.level/);
  assert.match((await checkImplementations({ implementations: [entry], badge: 'gold' }, read)).problems.join('\n'), /members the list does not take: badge/);
  assert.deepEqual((await checkImplementations({ note: 'n', implementations: [entry] }, read)).problems, []);
  await bad({ ...entry, report: { ...entry.report, sha256: '0'.repeat(64) } }, /SHA-256/);
  await bad({ ...entry, report: { href: 'reports/missing.jws', sha256: entry.report.sha256 } }, /cannot be read/);
  await bad({ ...entry, report: { href: '../../etc/passwd', sha256: entry.report.sha256 } }, /reports\/<name>\.jws/);
  await bad({ ...entry, engine: { ...ENGINE, version: '9.9.9' } }, /another engine/);
  await bad({ ...entry, company: { name: 'Example Engine Co', key: (await newReportKey()).publicJwk } }, /another key/);

  // Each change below is made to a copy of the real report, then signed by the same company: the signature holds, the report does not.
  const changed = async (name, change) => { const r = structuredClone(report); change(r); return entryOf(name, r); };
  const packOf = (r, name) => r.packs.find((p) => p.pack === name);
  const firstCore = (r) => r.results.findIndex((x) => x.pack === 'eu-core');

  // The level's pack not passed in full, and said so: one case of eu-core fails, with true counts.
  await bad(await changed('short', (r) => { const x = r.results[firstCore(r)]; x.pass = false; x.diffs = [{ member: 'rate', expected: '23', actual: '6' }]; packOf(r, 'eu-core').passed -= 1; packOf(r, 'eu-core').exact -= 1; r.totals.passed -= 1; r.totals.exact -= 1; }), /Level 1 needs eu-core and honesty passed in full/);

  // ONE CASE IS NOT THE PACK: a report of one case of eu-core, "1 of 1 passed", names the published pack by its hash.
  await bad(await changed('one-case', (r) => {
    const keep = r.results[firstCore(r)];
    r.results = r.results.filter((x) => x.pack !== 'eu-core' || x === keep);
    Object.assign(packOf(r, 'eu-core'), { cases: 1, passed: 1 }); r.totals.cases = r.results.length; r.totals.passed = r.results.filter((x) => x.pass).length;
  }), new RegExp(`the results do not cover ${coreKey.replace('.', '\\.')} whole: ${core.cases - 1} of its ${core.cases} cases have no result \\(first: eu-core-002\\)`));
  // The full counts with no results, or with a result missing: the counts are not believed.
  await bad(await changed('no-results', (r) => { r.results = []; }), new RegExp(`${core.cases} of its ${core.cases} cases have no result`));
  await bad(await changed('one-missing', (r) => { r.results.splice(firstCore(r), 1); }), /1 of its \d+ cases have no result \(first: eu-core-001\)/);
  await bad(await changed('no-list', (r) => { delete r.results; }), /holds no results list/);
  // A case with two results, and a result of a case the pack does not have.
  await bad(await changed('twice', (r) => { r.results.push(structuredClone(r.results[firstCore(r)])); }), /a case has two results \(eu-core-001\)/);
  await bad(await changed('foreign', (r) => { r.results.push({ pack: 'eu-core', id: 'eu-core-999', pass: true }); }), /1 results are of no case of it \(first: eu-core-999\)/);
  // The counts are the results' own: a failed case counted as passed, and a "pass" that carries diffs.
  await bad(await changed('counts', (r) => { const x = r.results[firstCore(r)]; x.pass = false; x.diffs = [{ member: 'rate', expected: '23', actual: '6' }]; }), new RegExp(`the counts of ${coreKey.replace('.', '\\.')} \\(${core.cases} of ${core.cases}\\) are not those of its results \\(${core.cases - 1} of ${core.cases}\\)`));
  await bad(await changed('pass-with-diffs', (r) => { r.results[firstCore(r)].diffs = [{ member: 'rate', expected: '23', actual: '6' }]; }), /results\[\d+\] is not a result of the format/);
  await bad(await changed('totals', (r) => { r.totals.passed = r.totals.cases; }), /the totals \(\d+ of \d+\) are not those of the results/);
  // A pack named twice, and results of a pack the report does not name.
  await bad(await changed('named-twice', (r) => { r.packs.push(structuredClone(packOf(r, 'eu-core'))); }), /the report names a pack twice \(eu-core\)/);
  await bad(await changed('unnamed', (r) => { r.packs = r.packs.filter((p) => p.pack !== 'pt'); }), /the results hold cases of a pack the report does not name \(pt\)/);

  // A report is tied to the published files: each pack it names is a published version, by its name, version and hash.
  await bad(await changed('changed-pack', (r) => { packOf(r, 'eu-core').sha256 = '0'.repeat(64); }), /names a pack that is not a published version of the packs, by its SHA-256 \(eu-core@/);
  await bad(await changed('no-hash', (r) => { delete packOf(r, 'eu-core').sha256; }), /not a published version/);
  await bad(await changed('other-version', (r) => { packOf(r, 'eu-core').version = '1999.1'; }), /not a published version of the packs, by its SHA-256 \(eu-core@1999\.1\)/);
  await bad(await changed('own-pack', (r) => { r.packs.push({ pack: 'my-own', version: '1', sha256: sha('mine'), cases: 4, passed: 4 }); }), /\(my-own@1\)/);
  // An earlier published version counts: a whole run of the archive's files, by the hashes that the code pins.
  const archived = readdirSync(join(packsDir, 'archive')).map((f) => loadPack(join(packsDir, 'archive', f)));
  const earlier = [archived.find((p) => p.pack === 'eu-core'), archived.find((p) => p.pack === 'honesty')];
  const old = await checkImplementations({ implementations: [await entryOf('earlier', await runConformance(oracleOf(earlier), { packs: earlier, now: at }))] }, read);
  assert.deepEqual(old.problems, []);
  assert.deepEqual(old.listing[0].packs.map((p) => `${p.pack}@${p.version} ${p.passed}/${p.cases}`), earlier.map((p) => `${p.pack}@${p.version} ${p.cases.length}/${p.cases.length}`));
  // The listing says which version is the one that is run today: a report of an earlier version is shown as one.
  assert.deepEqual(old.listing[0].packs.map((p) => p.current), [false, false]);
  assert.ok(good.listing[0].packs.every((p) => p.current === true));

  // THE FORMAT'S MEMBERS AND NO OTHER, with the format's kinds of value (made-up reports).
  await bad(await changed('extra-result-member', (r) => { r.results[firstCore(r)].error = 'the engine threw'; }), /results\[\d+\] is not a result of the format/);
  await bad(await changed('fail-without-diffs', (r) => { const x = r.results[firstCore(r)]; x.pass = false; }), /results\[\d+\] is not a result of the format/);
  await bad(await changed('no-totals', (r) => { delete r.totals; }), /totals is \{ cases, passed, exact \}: three counts/);
  await bad(await changed('totals-text', (r) => { r.totals = 'all passed'; }), /totals is \{ cases, passed, exact \}: three counts/);
  await bad(await changed('exact-count', (r) => { packOf(r, 'eu-core').exact = 9999; }), /the exact count of eu-core@\S+ \(9999\) is not that of its results/);
  await bad(await changed('exact-total', (r) => { r.totals.exact -= 1; }), /the exact total \(\d+\) is not that of the results/);
  await bad(await changed('version-number', (r) => { packOf(r, 'honesty').version = Number(packOf(r, 'honesty').version); }), /the entry of honesty@\S+ is not \{ pack, version, sha256, cases, passed, exact \}/);
  await bad(await changed('extra-pack-member', (r) => { packOf(r, 'eu-core').note = 'x'; }), /the entry of eu-core@\S+ is not \{ pack, version, sha256, cases, passed, exact \}/);
  await bad(await changed('engine-changed', (r) => { r.engine_changed = [ENGINE, { ...ENGINE, version: '0.9.0' }]; }), /the engine changed during the run/);
  await bad(await changed('extra-member', (r) => { r.extra = { anything: 1 }; }), /a member that the format does not have \(extra\)/);
  await bad(await changed('run-at-object', (r) => { r.run_at = { evil: true }; }), /run_at is a time in UTC/);
  await bad(await changed('run-at-words', (r) => { r.run_at = 'yesterday'; }), /run_at is a time in UTC/);
  // A time that does not exist, and a time in another form than the format's.
  await bad(await changed('run-at-no-such-day', (r) => { r.run_at = '2026-02-30T00:00:00.000Z'; }), /run_at is a time in UTC/);
  await bad(await changed('run-at-hour-24', (r) => { r.run_at = '2026-12-03T24:00:00.000Z'; }), /run_at is a time in UTC/);
  await bad(await changed('run-at-no-milliseconds', (r) => { r.run_at = '2026-12-03T10:00:00Z'; }), /run_at is a time in UTC/);
  await bad(await changed('run-at-short-milliseconds', (r) => { r.run_at = '2026-12-03T10:00:00.5Z'; }), /run_at is a time in UTC/);
  // No report is older than a pack it names: the year 1, and the day before the newest pack was born. The newest is
  // made later than its law was read (de 2026.8: made on 29 December 2026, from law read on 19 December), so a run
  // after its law was read and before it was made is refused too (MADE_ON).
  const newest = packs.filter((p) => bornOf(p) === RAN.slice(0, 10))[0];
  const made = MADE_ON[`${newest.pack}@${newest.version}`];
  assert.ok(made > newest.law_read_on, 'the newest pack was made after its law was read');
  const before = new RegExp(`before its pack ${newest.pack}@${newest.version.replace('.', '\\.')} existed \\(it was made on ${made}\\)`);
  await bad(await changed('run-at-year-one', (r) => { r.run_at = '0001-01-01T00:00:00.000Z'; }), before);
  await bad(await changed('run-at-day-before', (r) => { r.run_at = new Date(Date.parse(`${made}T00:00:00.000Z`) - 1).toISOString(); }), before);
  await bad(await changed('run-at-law-read', (r) => { r.run_at = `${newest.law_read_on}T12:00:00.000Z`; }), before);
  assert.deepEqual((await checkImplementations({ implementations: [await changed('run-at-first-moment', (r) => { r.run_at = `${made}T00:00:00.000Z`; })] }, read)).problems, []);
  // A private key in the list: refused before anything is read, with what to do.
  await bad({ ...entry, company: { name: 'Example Engine Co', key: privateJwk } }, /company\.key holds a private key \(d\)\. The list is public: make a new key/);
  // A run time that is still to come; the clock can be given.
  await bad(await changed('run-at-later', (r) => { r.run_at = '2099-01-01T00:00:00.000Z'; }), /the report says it ran at 2099-01-01T00:00:00\.000Z, a time that is still to come/);
  assert.match((await checkImplementations({ implementations: [entry] }, read, undefined, { now: () => new Date('2026-11-30T00:00:00Z') })).problems.join('\n'), /still to come/);
  // The hash is of the file's text without its last newline: exactly one. A second newline is part of the text.
  files['reports/two-newlines.jws'] = `${files[entry.report.href]}\n`;
  await bad({ ...entry, report: { ...entry.report, href: 'reports/two-newlines.jws' } }, /SHA-256/);
  files['reports/no-newline.jws'] = files[entry.report.href].slice(0, -1);
  assert.deepEqual((await checkImplementations({ implementations: [{ ...entry, report: { ...entry.report, href: 'reports/no-newline.jws' } }] }, read)).problems, []);
  // The published versions can be given: a caller that holds another set of files.
  assert.match((await checkImplementations({ implementations: [entry] }, read, new Map())).problems.join('\n'), /not a published version/);
  assert.match((await checkImplementations({ implementations: [entry, entry] }, read)).problems.join('\n'), /listed twice/);
});

test('🔒 every version that is run or was published has the day it was made (MADE_ON), and no other version has one', () => {
  const published = publishedPacks();
  assert.deepEqual(Object.keys(MADE_ON).sort(), [...published.keys()].sort());
  for (const [key, p] of published) {
    assert.match(MADE_ON[key], /^\d{4}-\d{2}-\d{2}$/, key);
    assert.equal(new Date(`${MADE_ON[key]}T00:00:00.000Z`).toISOString().slice(0, 10), MADE_ON[key], `${key}: a day that exists`);
    assert.equal(p.made_on, MADE_ON[key], `${key}: publishedPacks carries the day`);
  }
  // Versions whose law was read before their published bytes existed: the day of the bytes is the later one. A
  // re-issued version has the day of its re-issued bytes.
  for (const [key, day] of [['eu-core@2026.6', '2026-12-20'], ['eu-core@2026.7', '2026-12-21'], ['eu-core@2026.8', '2026-12-27'], ['de@2026.7', '2026-12-27'], ['fr@2026.7', '2026-12-27'], ['eu-commission@2026.1', '2026-12-16'], ['pt@2026.2', '2026-12-16']]) {
    assert.equal(MADE_ON[key], day, key);
    assert.ok(published.get(key).law_read_on < day, `${key}: its law was read before it was made`);
  }
});

test('🔒 the versions that are run today, and the number of cases of each', () => {
  // A release changes these lines with the packs: a version or a count that moves by itself is a mistake.
  assert.deepEqual(packs.map((p) => `${p.pack}@${p.version} ${p.cases.length}`), ['de@2026.8 23', 'es@2026.6 25', 'eu-commission@2026.6 160', 'eu-core@2026.8 45', 'fr@2026.8 26', 'honesty@2026.3 11', 'pt@2026.6 34']);
  assert.equal(packs.reduce((n, p) => n + p.cases.length, 0), 324);
});

test('🔒 a published pack file never changes: a change after a release is a new version, and the published one is pinned as it was', () => {
  // eu-core 2026.5 and eu-commission 2026.5 (a sale the €10 000 threshold keeps in the seller's State cites Art. 59c(1))
  // and pt 2026.4 (the case pt-038) changed after the release of 18 December 2026; each change is version 2026.6, and
  // each published file is kept at its address and in archive/ with the bytes it was published with.
  for (const [key, sha] of [
    ['eu-commission@2026.5', 'fae2c25da03db97dde92b7b2d77ac82df9e1eac52b5376d66f4a8b5a19c8abb5'],
    ['eu-core@2026.5', 'e394e36d53ccd74113bc185f8e4bb5804b1b7fbad25646e8b72c5c1f3f58bca3'],
    ['pt@2026.4', 'cdd95e515085c68db15a61583b2dcc83b79f930da2b63f9cf15d85b952c89d1e'],
    // eu-core 2026.6 changed after the release of 20 December 2026 (eu-core-007 and eu-core-017 state one more fact
    // each): the change is version 2026.7.
    ['eu-core@2026.6', 'b193a8e7773cd2f3d367589b1de71ddb726890b0bf1cc51e3b36918ac8149d80'],
    // de 2026.6 and fr 2026.6 (de-015 and fr-015 state goods_exported, which every transport of goods now states) and
    // eu-core 2026.7 (eu-core-007 also rests on Implementing Regulation 282/2011 Arts. 30 and 31(b)) changed after they
    // were released: the changes are de 2026.7, fr 2026.7 and eu-core 2026.8.
    ['de@2026.6', 'f0e1060b53c64c512704f9baad79e6b92c51d3fd5882bb13d7e4f30acf35c283'],
    ['eu-core@2026.7', '38e85b9e017e75b30cf7ca88ccc047fa89a6c95678d3a142784d46a7800111e8'],
    ['fr@2026.6', '51fd8f2f55048849f6a8a5901e9f30e4b77186fd3a1b75a235efe4dd0da255d0'],
    // de 2026.7 and fr 2026.7 (de-015 and fr-015 also say why Art. 146(1)(e) does not exempt them) changed after they
    // were released: the changes are de 2026.8 and fr 2026.8.
    ['de@2026.7', '3ddee4e7862633de7f309436a9a9c377e4b2626de674852408907d309a3ae518'],
    ['fr@2026.7', '3237d676d42b9f06d8b8ca7c51386b9bce8270acebd7ecdcc1bedb69e1b05305'],
  ]) assert.equal(EARLIER_VERSIONS[key], sha, key);
});
