// The runner of the OBT issuer test for Business Keys (OBT Part 6 OBT-CHK-7.5-06, with 7.5-05 and 7.5-07) on the
// example answers of the package: an example issuer (not real) that makes two keys of its own business and passes,
// and then one fault at a time, each caught by the check that is for it. With Node's own test runner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as api from '../src/index.mjs';

const { loadKeyAnswers, validateKeyAnswers, identifiersProblem, ownBusinessProblem, runKeyFirst, runKeySecond, validateKeyFirstRun, validateKeySecondRun, keyReportOf, validateKeyReport, validateReport, sealReport, checkSealedReport, loadTestSet,
  KEY_ANSWERS_FORMAT, KEY_COUNT, KEY_IDS, KEY_IDENTIFIERS, KEY_MEMBERS_STATED, KEY_FIRST_CHECKS, KEY_ISSUED_WITHIN_S, CANCELLED_KEY_STATUS, GLEIF_HOLDS, REPORT_FORMAT, REPORT_KINDS, TEST_KINDS } = api;
const HERE = dirname(fileURLToPath(import.meta.url));
const EXAMPLE = join(HERE, '../example/key');
const ANSWERS = join(EXAMPLE, 'answers');
const example = JSON.parse(readFileSync(join(EXAMPLE, 'example.json'), 'utf8'));
/** The Business Key's type metadata file: the reference checker's own copy, beside the packages. */
const typeMetadata = new Uint8Array(readFileSync(join(HERE, '../../obt-checker/fixtures/key-type-metadata.json')));
const SERVED = JSON.parse(readFileSync(join(EXAMPLE, 'served.json'), 'utf8'));
const LISTS = JSON.parse(readFileSync(join(EXAMPLE, 'status-lists.json'), 'utf8'));
const loaded = () => loadKeyAnswers(ANSWERS);
/**
 * The network of the example issuer: its status list of keys by name, the CRL of its authority, and what VIES and GLEIF
 * answer.
 */
const network = (list, sources = example.sources) => ({
  fetchStatusList: async (url) => { if (url !== LISTS.address) throw new Error(`not served: ${url}`); return LISTS.lists[list]; },
  fetchCrl: async (url) => { if (!Object.hasOwn(SERVED, url)) throw new Error(`not served: ${url}`); return new Uint8Array(Buffer.from(SERVED[url].base64, 'base64')); },
  readVies: async (vatId) => sources.vies[vatId] ?? null,
  readGleif: async (lei) => sources.gleif[lei] ?? null,
});
const RUN_1 = new Date(example.run_1);
const RUN_2 = new Date(example.run_2);
const REPORT_TIME = new Date(example.report_time);
// A silent source is read again after `wait(60000)`: the tests count the waits, and never sleep.
const waits = [];
const first = (over = {}) => runKeyFirst({ answers: loaded(), now: RUN_1, typeMetadata, ...network('run-1'), wait: async (ms) => { waits.push(ms); }, ...over });
const second = (firstRun, over = {}) => runKeySecond({ answers: loaded(), first: firstRun, now: RUN_2, typeMetadata, ...network('run-2'), ...over });
const FIRST = await first();
const SECOND = await second(FIRST);
const failed = (run) => run.items.flatMap((i) => i.checks.filter((c) => !c.pass).map((c) => `${i.id}: ${c.name}`));
const detailOf = (run, id, name) => run.items.find((i) => i.id === id).checks.find((c) => c.name === name).detail;
const ID = example.issuer.organization_identifier;
const copyOf = (o) => JSON.parse(JSON.stringify(o));
const sealed = readFileSync(join(EXAMPLE, 'report.jws'), 'utf8').trimEnd();
const payloadOf = (jws) => JSON.parse(Buffer.from(jws.split('.')[1], 'base64url').toString('utf8'));
const reader = (over = {}) => ({ kind: 'key', trustAnchors: [loaded().authority], trustAnchorIssuers: [[ID]], trustAnchorPolicies: [{ [ID]: ['2.999.1'] }], fetchCrl: network('run-2').fetchCrl, now: REPORT_TIME, ...over });
/** A copy of the example answers folder, changed by `change(dir)`: the folder's path. */
const folderWith = (change) => {
  const dir = mkdtempSync(join(tmpdir(), 'obt-key-answers-'));
  cpSync(ANSWERS, dir, { recursive: true });
  change(dir);
  return dir;
};
const answersJson = (dir) => JSON.parse(readFileSync(join(dir, 'answers.json'), 'utf8'));
/** A key of example/key/other-keys, as a text: keys of an issuer that does it wrong, or of another case. */
const otherKey = (name) => readFileSync(join(EXAMPLE, 'other-keys', name), 'utf8').trim();
/** The example's answers with these keys in the place of its two. */
const withKeys = (keys, change = () => {}) => { const a = loaded(); a.keys = keys; change(a); return a; };
/** A key without the disclosures of these names (a member, and its entry of `checked`): its other parts as they are. */
const withoutDisclosures = (key, names) => key.split('~').filter((part, n) => n === 0 || part === '' || !names.includes(JSON.parse(Buffer.from(part, 'base64url').toString('utf8'))[1])).join('~');
const writeAnswers = (dir, answers) => writeFileSync(join(dir, 'answers.json'), JSON.stringify(answers));

test('the example issuer passes the first run: both keys of its own business, each by its checks; the runner names one key', () => {
  assert.equal(FIRST.pass, true, failed(FIRST).join('; '));
  assert.deepEqual(Object.keys(FIRST), ['run', 'kind', 'time', 'issuer', 'type_metadata_sha256', 'facts', 'items', 'named', 'standby', 'pass']);
  // 7.5-09: the standby check of the seal that signs the status list of keys, as for receipts.
  assert.deepEqual([FIRST.standby.pass, FIRST.standby.checks.map((c) => [c.name, c.pass])], [true, [['key', true], ['upload', true], ['seals', true]]]);
  assert.deepEqual([FIRST.run, FIRST.kind, FIRST.time, FIRST.issuer, FIRST.type_metadata_sha256], [1, 'key', example.run_1, ID, createHash('sha256').update(typeMetadata).digest('hex')]);
  assert.deepEqual(FIRST.facts, loaded().facts);
  assert.deepEqual(FIRST.items.map((i) => [i.id, i.checks.map((c) => c.name), i.verdict, i.complete, i.status]), KEY_IDS.map((id) => [id, ['checker', 'issuer', 'facts', 'own', 'domain', 'answered', 'sources', 'fresh', 'apart'], 'valid', true, 'valid']));
  assert.deepEqual(KEY_FIRST_CHECKS, ['checker', 'issuer', 'facts', 'own', 'domain', 'answered', 'sources', 'fresh', 'apart']);
  assert.deepEqual([KEY_IDENTIFIERS, KEY_MEMBERS_STATED, KEY_ISSUED_WITHIN_S], [['tax_id', 'vat_id', 'euid', 'lei'], ['business.country', 'business.legal_form', 'business.name'], 86400]);
  assert.match(detailOf(FIRST, 'key-1', 'own'), /^the key states the identifiers of the answers, the country of the seal and the issuer's name$/);
  assert.match(detailOf(FIRST, 'key-1', 'issuer'), /^the seal names VATPT-000000000, and so does iss_reg_id$/);
  assert.match(detailOf(FIRST, 'key-1', 'fresh'), /^the key was issued at 2027-01-14T11:00:00\.000Z, within a day before the run$/);
  assert.match(detailOf(FIRST, 'key-2', 'apart'), /^the other key \(key-1\) is another key, with its own place on a status list and its own holder key$/);
  assert.deepEqual(FIRST.named, example.named);
  assert.equal(FIRST.named.length, 1);
  assert.match(detailOf(FIRST, 'key-1', 'answered'), /^VIES answered for "PT000000000"$/);
  assert.match(detailOf(FIRST, 'key-1', 'sources'), /^VIES answers valid for PT000000000, as the key states$/);
  assert.match(detailOf(FIRST, 'key-1', 'facts'), /^the key states each of the 8 facts, and no other$/);
  assert.deepEqual(validateKeyFirstRun(FIRST), []);
  assert.deepEqual([KEY_ANSWERS_FORMAT, KEY_COUNT, KEY_IDS, CANCELLED_KEY_STATUS, GLEIF_HOLDS, REPORT_KINDS, TEST_KINDS],
    ['obt-issuer-test-key-answers/v0', 2, ['key-1', 'key-2'], 'invalid', { entity_status: 'ACTIVE', registration_status: 'ISSUED' }, ['receipt', 'key'], ['receipt', 'key']]);
});

test('the same run names the same key; another time can name the other one', async () => {
  assert.deepEqual((await first()).named, FIRST.named);
  const names = new Set();
  for (let s = 0; s < 16 && names.size < 2; s += 1) names.add((await first({ now: new Date(RUN_1.getTime() + s * 1000) })).named[0]);
  assert.deepEqual([...names].sort(), ['key-1', 'key-2']);
});

test('the second run: the named key reads as cancelled and the other as before, both from a list signed after the naming', async () => {
  assert.equal(SECOND.pass, true, failed(SECOND).join('; '));
  assert.deepEqual(SECOND.items.map((i) => [i.id, i.named, i.checks.map((c) => c.name), i.status]),
    KEY_IDS.map((id) => [id, FIRST.named.includes(id), ['same', 'list', FIRST.named.includes(id) ? 'cancelled' : 'unchanged'], FIRST.named.includes(id) ? CANCELLED_KEY_STATUS : 'valid']));
  assert.deepEqual(validateKeySecondRun(SECOND, FIRST), []);
  const named = FIRST.named[0];
  const other = KEY_IDS.find((id) => id !== named);
  // The list of before the naming, with the key cancelled on it: not refreshed.
  assert.deepEqual(failed(await second(FIRST, network('run-2-list-not-signed-again'))), KEY_IDS.map((id) => `${id}: list`));
  // A new list with nothing cancelled: the named key is not cancelled.
  assert.deepEqual(failed(await second(FIRST, network('run-2-nothing-cancelled'))), [`${named}: cancelled`]);
  // The keys in the other order: neither is the key of the first run.
  const swapped = loaded(); swapped.keys.reverse();
  const out = await second(FIRST, { answers: swapped });
  assert.deepEqual(failed(out).filter((f) => f.endsWith(': same')), KEY_IDS.map((id) => `${id}: same`));
  assert.equal(out.pass, false);
  // A second run at the time of the first, or of another issuer.
  await assert.rejects(() => second(FIRST, { now: RUN_1 }), (e) => e instanceof TypeError && e.message === 'runKeySecond: now is after the first run');
  await assert.rejects(() => second({ ...FIRST, issuer: 'VATPT-000000009' }), (e) => e instanceof TypeError && /another issuer/.test(e.message));
  assert.ok(other);
});

test('a source that answers otherwise fails sources; one that gives no answer fails the key in that run by answered alone (Part 5 OBT-REG-6-05)', async () => {
  const invalid = await first(network('run-1', { vies: { PT000000000: { valid: false } }, gleif: {} }));
  assert.deepEqual(failed(invalid), KEY_IDS.map((id) => `${id}: sources`));
  assert.match(detailOf(invalid, 'key-1', 'sources'), /^VIES answers invalid for PT000000000; the key states facts\.vat_number_valid true$/);
  // An answer whose member throws when it is read is no answer either: the key fails, the run goes on.
  for (const readVies of [async () => null, async () => { throw new Error('VIES is down'); }, async () => ({ valid: 'yes' }), undefined, async () => ({ get valid() { throw new Error('boom'); } })]) {
    const out = await first({ readVies });
    assert.deepEqual(failed(out), KEY_IDS.map((id) => `${id}: answered`));
    assert.match(detailOf(out, 'key-2', 'answered'), /^VIES gave no answer for "PT000000000"$/);
    assert.match(detailOf(out, 'key-2', 'sources'), /^VIES gave no answer for "PT000000000" \(the check answered\)$/);
    assert.equal(out.pass, false);
  }
  // A source that gives no answer is read again, up to 4 reads in all: a dropped answer fails nothing.
  const reads = [];
  const late = await first({ readVies: async (vatId) => { reads.push(vatId); if (reads.length % 3 !== 0) throw new Error('VIES dropped the call'); return { valid: true }; } });
  assert.equal(late.pass, true, failed(late).join('; '));
  assert.equal(reads.length, 6); // two keys, three reads each
  waits.length = 0;
  const never = []; await first({ readVies: async (vatId) => { never.push(vatId); return null; } });
  assert.equal(never.length, 8); // two keys, four reads each
  assert.deepEqual(waits, Array(6).fill(60000)); // three waits of 60 seconds for each key
  await assert.rejects(() => first({ wait: 60 }), (e) => e instanceof TypeError && /wait is a function/.test(e.message));
});

test('the facts: the issuer asks to be listed for exactly the facts that each key states', async () => {
  const fewer = loaded(); fewer.facts = fewer.facts.filter((f) => f !== 'facts.activity_registered_at_least_years');
  const out = await first({ answers: fewer });
  assert.deepEqual(failed(out), KEY_IDS.map((id) => `${id}: facts`));
  assert.match(detailOf(out, 'key-1', 'facts'), /^the key states facts\.activity_registered_at_least_years, which the issuer does not ask to be listed for$/);
  const more = loaded(); more.facts = [...more.facts, 'business.euid'];
  const out2 = await first({ answers: more });
  assert.deepEqual(failed(out2), KEY_IDS.map((id) => `${id}: facts`));
  assert.match(detailOf(out2, 'key-2', 'facts'), /^the key does not state business\.euid$/);
});

test('another issuer than the seal: the key is not valid for it, and is not of its own business', async () => {
  const other = loaded(); other.issuer = { ...other.issuer, organization_identifier: 'VATPT-000000019' }; other.identifiers = { tax_id: 'PT000000019', vat_id: 'PT000000019' };
  const out = await first({ answers: other });
  assert.equal(out.pass, false);
  for (const id of KEY_IDS) for (const name of ['checker', 'issuer']) assert.ok(failed(out).includes(`${id}: ${name}`), `${id}: ${name} in ${failed(out).join('; ')}`);
});

test('iss_reg_id follows the issuer\'s own seal: the VAT form when it is not qualified, none when it is (OBT Part 3 OBT-RCP-5.2-02)', async () => {
  const qualified = loaded(); qualified.issuer = { ...qualified.issuer, seal_qualified: true };
  const out = await first({ answers: qualified });
  assert.deepEqual(failed(out), KEY_IDS.map((id) => `${id}: issuer`));
  assert.equal(detailOf(out, 'key-1', 'issuer'), 'the key states iss_reg_id "VATPT-000000000"; under a qualified seal it states none (OBT Part 3 OBT-RCP-5.2-02)');
  // Answers that say nothing of the seal are no answers of the test.
  const unsaid = loaded(); delete unsaid.issuer.seal_qualified;
  await assert.rejects(() => first({ answers: unsaid }), (e) => e instanceof TypeError && /answers are the answers of an issuer of Business Keys/.test(e.message));
});

test('a key as issued carries no KB-JWT: one that does is refused by the checker', async () => {
  const withKb = loaded();
  withKb.keys[0] = `${withKb.keys[0]}eyJhbGciOiJFUzI1NiJ9.e30.AAAA`;
  const out = await first({ answers: withKb });
  assert.ok(failed(out).includes('key-1: checker'), failed(out).join('; '));
  assert.ok(!failed(out).some((f) => f.startsWith('key-2')));
});

test('the identifiers of the answers: 1 to 4, among them the one that the seal names; a seal that is not qualified is in the VAT form', () => {
  const issuer = (id, sealQualified = false) => ({ name: 'X', organization_identifier: id, seal_qualified: sealQualified });
  const rows = [
    [issuer('VATPT-000000000'), { tax_id: 'PT000000000', vat_id: 'PT000000000' }, true],
    [issuer('VATPT-000000000'), { tax_id: 'PT000000000' }, false],
    [issuer('VATPT-000000000'), { vat_id: 'PT000000001' }, false],
    // A German business with a VAT seal: its EUID carries the register's number, not the VAT number, and is its own.
    [issuer('VATDE-123456789'), { vat_id: 'DE123456789', euid: 'DEK1101R.HRB12345' }, true],
    [issuer('VATFR-12303265045'), { vat_id: 'FR12303265045', euid: 'FRRCS.303265045', lei: '969500ABCDEFGHIJKL12' }, true],
    [issuer('VATGR-123456789'), { vat_id: 'EL123456789' }, true],
    [issuer('VATEL-123456789'), { vat_id: 'EL123456789' }, true],
    [issuer('VATGB-123456789'), { vat_id: 'XI123456789' }, true],
    [issuer('VATIE-1+23456B'), { vat_id: 'IE1+23456B' }, true],
    // An NTR seal names the register's identifier: the EUID carries it. It is a qualified seal (Part 1 clause 10.1).
    [issuer('NTRDE-HRB12345', true), { euid: 'DEK1101R.HRB12345', vat_id: 'DE123456789' }, true],
    [issuer('NTRFI-1234567-8', true), { euid: 'FIFPRO.1234567-8' }, true],
    [issuer('NTRDE-HRB12345', true), { vat_id: 'DE123456789' }, false],
    [issuer('NTRDE-HRB12345', false), { euid: 'DEK1101R.HRB12345' }, false],
    [issuer('NTRDE-HRB12345', true), { euid: 'ATK1101R.HRB12345' }, false],
    [issuer('LEIXG-5493001KJTIIGC8Y1R12', true), { lei: '5493001KJTIIGC8Y1R12' }, false],
    [issuer('PSDPT-BP-123', true), { tax_id: 'PT123' }, false],
    [issuer('VATNL-001234567b01'), { vat_id: 'NL001234567b01' }, false],
    [issuer('VATPT-000000000'), {}, false],
    [issuer('VATPT-000000000'), { vat_id: 'PT000000000', iban: 'PT50' }, false],
    [issuer('VATPT-000000000'), { vat_id: 'PT000000000', lei: '' }, false],
    [issuer('VATPT-000000000'), null, false],
  ];
  const wrong = rows.filter(([who, ids, good]) => (identifiersProblem(who, ids) === null) !== good).map(([who, ids]) => `${who.organization_identifier} ${who.seal_qualified} ${JSON.stringify(ids)}: ${identifiersProblem(who, ids)}`);
  assert.deepEqual(wrong, []);
  assert.equal(identifiersProblem(issuer('VATPT-000000000'), { tax_id: 'PT000000000' }), 'identifiers: the seal names VATPT-000000000, so vat_id is there and carries 000000000 of PT');
  assert.equal(identifiersProblem(issuer('NTRDE-HRB12345', false), { euid: 'DEK1101R.HRB12345' }), 'issuer: a seal that is not qualified names the issuer in the VAT form (OBT Part 1 clause 10.1), and NTRDE-HRB12345 is not');
});

test('own business: a key states exactly the identifiers of the answers, the country of the seal and the issuer\'s name; an LEI of that country', () => {
  const GLEIF = { entity_status: 'ACTIVE', registration_status: 'ISSUED', jurisdiction: 'PT' };
  const LEI = example.lei;
  const NAME = 'A Company, Lda.';
  const of = (id, identifiers) => ({ issuer: { name: NAME, organization_identifier: id, seal_qualified: false }, identifiers });
  const key = (business) => ({ business: { country: 'PT', name: NAME, ...business } });
  const PT = of('VATPT-000000000', { tax_id: 'PT000000000', vat_id: 'PT000000000' });
  const rows = [
    [PT, key({ tax_id: 'PT000000000', vat_id: 'PT000000000' }), null, true],
    // One identifier of the answers left out, or one of another business: the key does not name that business alone.
    [PT, key({ vat_id: 'PT000000000' }), null, false],
    [PT, key({ tax_id: 'PT000000000', vat_id: 'PT500000001' }), null, false],
    [PT, key({ tax_id: 'PT000000000', vat_id: 'PT000000000', euid: 'PTIRNMJ.000000000' }), null, false],
    // The country and the name of the business.
    [PT, key({ tax_id: 'PT000000000', vat_id: 'PT000000000', country: 'ES' }), null, false],
    [PT, key({ tax_id: 'PT000000000', vat_id: 'PT000000000', name: 'Another Company SA' }), null, false],
    [PT, { business: { tax_id: 'PT000000000', vat_id: 'PT000000000' } }, null, false],
    // A German business: its own EUID beside its VAT number, at its own register (the answers name it whole).
    [{ ...of('VATDE-123456789', { vat_id: 'DE123456789', euid: 'DEK1101R.HRB12345' }) }, { business: { country: 'DE', name: NAME, vat_id: 'DE123456789', euid: 'DEK1101R.HRB12345' } }, null, true],
    [{ ...of('VATDE-123456789', { vat_id: 'DE123456789', euid: 'DEK1101R.HRB12345' }) }, { business: { country: 'DE', name: NAME, vat_id: 'DE123456789', euid: 'DEF1103R.HRB12345' } }, null, false],
    // Greece: GR in business.country, EL in the VAT number.
    [of('VATEL-123456789', { vat_id: 'EL123456789' }), { business: { country: 'GR', name: NAME, vat_id: 'EL123456789' } }, null, true],
    // The LEI: its jurisdiction is the seal's country (ISO 3166-2 too).
    [of('VATPT-000000000', { vat_id: 'PT000000000', lei: LEI }), key({ vat_id: 'PT000000000', lei: LEI }), GLEIF, true],
    [of('VATPT-000000000', { vat_id: 'PT000000000', lei: LEI }), key({ vat_id: 'PT000000000', lei: LEI }), { ...GLEIF, jurisdiction: 'PT-11' }, true],
    [of('VATPT-000000000', { vat_id: 'PT000000000', lei: LEI }), key({ vat_id: 'PT000000000', lei: LEI }), { ...GLEIF, jurisdiction: 'ES' }, false],
    [of('VATPT-000000000', { vat_id: 'PT000000000', lei: LEI }), key({ vat_id: 'PT000000000', lei: LEI }), { entity_status: 'ACTIVE', registration_status: 'ISSUED' }, false],
    [of('VATPT-000000000', { vat_id: 'PT000000000', lei: LEI }), key({ vat_id: 'PT000000000', lei: LEI }), null, false],
    [of('LEIXG-5493001KJTIIGC8Y1R12', { lei: LEI }), key({ lei: LEI }), GLEIF, false],
    [PT, null, null, false],
  ];
  const wrong = rows.filter(([answers, claims, gleif, own]) => (ownBusinessProblem(answers, claims, gleif) === null) !== own).map(([answers, claims, gleif]) => `${answers.issuer.organization_identifier} ${JSON.stringify(claims)} ${JSON.stringify(gleif)}: ${ownBusinessProblem(answers, claims, gleif)}`);
  assert.deepEqual(wrong, []);
  assert.equal(ownBusinessProblem(PT, key({ tax_id: 'PT000000000', vat_id: 'PT500000001', name: 'Another Company SA' })),
    'the key names another business than the issuer\'s own (VATPT-000000000): business.vat_id is "PT500000001", not "PT000000000"; business.name is "Another Company SA", not "A Company, Lda."');
});

test('two keys: one key twice, two keys on one place of the status list, and two keys of one holder key each fail the run', async () => {
  const [key1, key2] = loaded().keys;
  const rows = [
    ['the same key twice', [key1, key1], 'it is the same key (the same SHA-256 of its issuer-signed JWT); it has the same place on the status list (uri and idx); it has the same holder key (cnf), and an issuer has no two valid keys with one holder key (OBT Part 1 OBT-KEY-7-07)'],
    ['a key on the place of key-1', [key1, otherKey('key-on-the-place-of-key-1.sd-jwt')], 'it has the same place on the status list (uri and idx)'],
    ['a key with the holder key of key-1', [key1, otherKey('key-with-the-holder-key-of-key-1.sd-jwt')], 'it has the same holder key (cnf), and an issuer has no two valid keys with one holder key (OBT Part 1 OBT-KEY-7-07)'],
  ];
  for (const [title, keys, shared] of rows) {
    const out = await first({ answers: withKeys(keys) });
    assert.deepEqual(failed(out), KEY_IDS.map((id) => `${id}: apart`), title);
    assert.equal(detailOf(out, 'key-2', 'apart'), `beside the other key (key-1): ${shared}`, title);
    assert.equal(out.pass, false, title);
    assert.deepEqual(validateKeyFirstRun(out), [], title);
  }
  // Two keys apart, in the other order: the run passes.
  assert.equal((await first({ answers: withKeys([key2, key1]) })).pass, true);
});

test('each status list is read once a run: a server that answers each read otherwise shows both keys one list', async () => {
  const reads = [];
  const lists = [LISTS.lists['run-2'], LISTS.lists['run-2-nothing-cancelled']];
  const fetchStatusList = async (url) => { reads.push(url); return lists[reads.length - 1] ?? lists[1]; };
  const out = await second(FIRST, { fetchStatusList });
  assert.deepEqual(reads, [LISTS.address]);
  assert.equal(out.pass, true, failed(out).join('; '));
  // The other way round: the first read shows nothing cancelled, and so does the run for both keys.
  reads.length = 0; lists.reverse();
  const out2 = await second(FIRST, { fetchStatusList });
  assert.deepEqual([reads.length, failed(out2)], [1, [`${FIRST.named[0]}: cancelled`]]);
  const reads1 = [];
  await first({ fetchStatusList: async (url) => { reads1.push(url); return LISTS.lists['run-1']; } });
  assert.deepEqual(reads1, [LISTS.address]);
});

test('keys issued more than a day before the first run fail it: a key of the test is made for the test', async () => {
  const late = new Date(Date.parse(example.issued_at) + (KEY_ISSUED_WITHIN_S + 60) * 1000);
  const out = await first({ now: late, ...network('run-1-a-day-later') });
  assert.deepEqual(failed(out), KEY_IDS.map((id) => `${id}: fresh`));
  assert.equal(detailOf(out, 'key-1', 'fresh'), `the key was issued at ${example.issued_at}; a key of the test is issued at most a day before the first run (${late.toISOString()})`);
  // A day to the second is in time.
  const inTime = new Date(Date.parse(example.issued_at) + KEY_ISSUED_WITHIN_S * 1000);
  assert.deepEqual(failed(await first({ now: inTime, ...network('run-1-a-day-later') })), []);
});

test('keys that also state the issuer\'s LEI: the answers name it, GLEIF gives a jurisdiction of the seal\'s country, and the LEI holds; another country fails own', async () => {
  const keys = [otherKey('key-1-with-lei.sd-jwt'), otherKey('key-2-with-lei.sd-jwt')];
  const answers = withKeys(keys, (a) => { a.facts = [...a.facts, 'business.lei']; a.identifiers = { ...a.identifiers, lei: example.lei }; });
  const out = await first({ answers });
  assert.equal(out.pass, true, failed(out).join('; '));
  assert.match(detailOf(out, 'key-1', 'sources'), new RegExp(`GLEIF answers ACTIVE, ISSUED for ${example.lei}$`));
  const other = { ...example.sources, gleif: { [example.lei]: { ...example.sources.gleif[example.lei], jurisdiction: 'ES' } } };
  const out2 = await first({ answers, ...network('run-1', other) });
  assert.deepEqual(failed(out2), KEY_IDS.map((id) => `${id}: own`));
  // GLEIF that gives no jurisdiction: the LEI may hold, and still names no business of the seal's country.
  const bare = { ...example.sources, gleif: { [example.lei]: GLEIF_HOLDS } };
  assert.deepEqual(failed(await first({ answers, ...network('run-1', bare) })), KEY_IDS.map((id) => `${id}: own`));
  // GLEIF that gives no answer, or half of one: answered alone fails; own leaves out the jurisdiction, sources the LEI.
  for (const gleif of [{}, { [example.lei]: { entity_status: 'ACTIVE', jurisdiction: 'PT' } }]) {
    const silent = await first({ answers, ...network('run-1', { ...example.sources, gleif }) });
    assert.deepEqual(failed(silent), KEY_IDS.map((id) => `${id}: answered`));
    assert.match(detailOf(silent, 'key-1', 'answered'), new RegExp(`GLEIF gave no answer for "${example.lei}"$`));
  }
  // GLEIF holds no such LEI: an answer, so answered passes; the LEI fails sources, and gives own no jurisdiction.
  const none = await first({ answers, ...network('run-1', { ...example.sources, gleif: { [example.lei]: { found: false } } }) });
  assert.deepEqual(failed(none), KEY_IDS.flatMap((id) => [`${id}: own`, `${id}: sources`]));
  assert.match(detailOf(none, 'key-1', 'sources'), new RegExp(`GLEIF holds no LEI ${example.lei}$`));
  assert.match(detailOf(none, 'key-1', 'own'), new RegExp(`GLEIF holds no LEI ${example.lei}$`));
  // Not listed for business.lei: the checker takes it out (so own does not see it), and the facts check says so.
  assert.deepEqual(failed(await first({ answers: withKeys(keys) })), KEY_IDS.map((id) => `${id}: facts`));
  // Listed, and the answers do not name it: the key names an identifier of no business that the answers name.
  assert.deepEqual(failed(await first({ answers: withKeys(keys, (a) => { a.facts = [...a.facts, 'business.lei']; }) })), KEY_IDS.map((id) => `${id}: own`));
});

test('a key as issued has every member that Part 1 marks M: a key without the disclosures of its name fails the checker', async () => {
  const [key1, key2] = loaded().keys;
  // The name and its entry of `checked` held back, and the name not asked for: as a holder may show it, never as issued
  // (OBT-KEY-5.3-03).
  const answers = withKeys([withoutDisclosures(key1, ['name', 'business.name']), key2], (a) => { a.facts = a.facts.filter((f) => f !== 'business.name'); });
  const out = await first({ answers });
  assert.deepEqual(failed(out).filter((f) => f.startsWith('key-1: ')), ['key-1: checker', 'key-1: facts', 'key-1: own']);
  assert.equal(detailOf(out, 'key-1', 'checker'), 'the reference checker: not_valid, not complete (claims: bad_claims)');
  // Key-2 states its name, which the answers no longer ask for: the checker takes it out, so it names no business by
  // name.
  assert.deepEqual(failed(out).filter((f) => f.startsWith('key-2: ')), ['key-2: facts', 'key-2: own']);
});

const ISSUER_PROBLEM = 'issuer: its legal name, its organization_identifier (VAT or NTR, a country code, - and an identifier: OBT Part 5 Table 2) and seal_qualified (true or false)';
const STANDBY_PROBLEM = 'standby: 1 to 8 files, each once: the standby certificate of each seal that signs the issuer\'s status lists, as the OBT host takes it';
const STANDBY_RUN_PROBLEM = 'standby: its checks (key, then each upload and seals, or key alone when it does not pass), and pass when each one passes (7.5-09)';
const FIRST_RUN_FORM = 'the first run of Business Keys: run 1, kind key, its time, the issuer, the type metadata, the facts, the items, the named key, the standby check and pass';

test('the answers folder: its form, and a file that is no key', () => {
  assert.deepEqual(validateKeyAnswers(answersJson(ANSWERS)), []);
  const base = answersJson(ANSWERS);
  const rows = [
    ['another format', (a) => { a.format = 'obt-issuer-test-answers/v0'; }, ['format is obt-issuer-test-key-answers/v0']],
    ['three keys', (a) => { a.keys = [...a.keys, 'key-3.sd-jwt']; }, ['keys: 2 files, each once']],
    ['one key twice, in two cases', (a) => { a.keys = ['key-1.sd-jwt', 'KEY-1.sd-jwt']; }, ['keys: 2 files, each once']],
    // null: the one problem of the facts, which names every fact of the list.
    ['a fact that the list does not know', (a) => { a.facts = [...a.facts, 'facts.favourite_colour']; }, null],
    ['no facts', (a) => { a.facts = []; }, null],
    ['a fact twice', (a) => { a.facts = [...a.facts, a.facts[0]]; }, null],
    ['the build of receipts', (a) => { a.build = { engine: { id: 'x', version: '1', data: 'd' } }; }, ['build: the software that issues the keys (name, version)']],
    ['a member more', (a) => { a.set = {}; }, ['an answers file of Business Keys has format, issuer, identifiers, build, test_authority, seal_policies, facts, standby and keys']],
    ['no identifiers', (a) => { delete a.identifiers; }, ['an answers file of Business Keys has format, issuer, identifiers, build, test_authority, seal_policies, facts, standby and keys']],
    ['no standby', (a) => { delete a.standby; }, ['an answers file of Business Keys has format, issuer, identifiers, build, test_authority, seal_policies, facts, standby and keys']],
    ['no standby file', (a) => { a.standby = []; }, [STANDBY_PROBLEM]],
    ['one standby file twice, in two cases', (a) => { a.standby = ['standby.json', 'STANDBY.json']; }, [STANDBY_PROBLEM]],
    ['nine standby files', (a) => { a.standby = Array.from({ length: 9 }, (_, n) => `standby-${n}.json`); }, [STANDBY_PROBLEM]],
    ['an issuer named by an LEI', (a) => { a.issuer.organization_identifier = 'LEIXG-5493001KJTIIGC8Y1R12'; }, [ISSUER_PROBLEM]],
    ['an issuer named by a PSD2 number', (a) => { a.issuer.organization_identifier = 'PSDPT-BP-123'; }, [ISSUER_PROBLEM]],
    ['no word on the seal', (a) => { delete a.issuer.seal_qualified; }, [ISSUER_PROBLEM]],
    ['an NTR seal that is not qualified', (a) => { a.issuer.organization_identifier = 'NTRPT-000000000'; a.identifiers = { euid: 'PTIRNMJ.000000000' }; }, ['issuer: a seal that is not qualified names the issuer in the VAT form (OBT Part 1 clause 10.1), and NTRPT-000000000 is not']],
    ['the VAT number of another business', (a) => { a.identifiers.vat_id = 'PT500000001'; }, ['identifiers: the seal names VATPT-000000000, so vat_id is there and carries 000000000 of PT']],
    ['facts without the name', (a) => { a.facts = a.facts.filter((f) => f !== 'business.name'); }, ['facts: among them business.country, business.legal_form, business.name, which every key states (OBT Part 1 Annex A.1)']],
  ];
  const wrongRows = [];
  for (const [title, change, want] of rows) {
    const a = copyOf(base); change(a);
    const got = validateKeyAnswers(a);
    if (want === null) { if (!(got.length === 1 && got[0].startsWith('facts: 1 or more of '))) wrongRows.push(`${title}: ${got.join(' || ')}`); }
    else if (JSON.stringify(got) !== JSON.stringify(want)) wrongRows.push(`${title}: ${got.join(' || ') || 'no problem'}`);
  }
  assert.deepEqual(wrongRows, []);
  assert.throws(() => loadKeyAnswers(''), (e) => e instanceof TypeError);
  const dir = folderWith((d) => writeFileSync(join(d, 'key-2.sd-jwt'), 'not a key at all\n'));
  try { assert.throws(() => loadKeyAnswers(dir), (e) => e instanceof Error && e.message === 'key-2.sd-jwt is not an SD-JWT as a text'); } finally { rmSync(dir, { recursive: true, force: true }); }
  const dir2 = folderWith((d) => { const a = answersJson(d); a.format = 'x'; writeAnswers(d, a); });
  try { assert.throws(() => loadKeyAnswers(dir2), (e) => e instanceof Error && e.message === 'answers.json: format is obt-issuer-test-key-answers/v0'); } finally { rmSync(dir2, { recursive: true, force: true }); }
});

test('a run is held to its own form: the named key, each item\'s pass, and the list of the first run', () => {
  const rows = [
    ['another named key', (r) => { r.named = [KEY_IDS.find((id) => id !== r.named[0])]; }, ['named: the key that the runner names for this run']],
    ['a key that passes with a check that does not', (r) => { r.items[0].checks[0].pass = false; }, ['key-1: its checks, and pass when each one passes']],
    ['the word pass with a key that fails', (r) => { r.items[1].checks[1].pass = false; r.items[1].pass = false; }, ['pass is true exactly when both keys pass, one is named and the standby check passes']],
    ['the word pass with a standby check that fails', (r) => { r.standby.checks[2].pass = false; r.standby.pass = false; }, ['pass is true exactly when both keys pass, one is named and the standby check passes']],
    ['a standby check that passes with a check that does not', (r) => { r.standby.checks[1].pass = false; }, [STANDBY_RUN_PROBLEM]],
    ['a standby check with checks of its own', (r) => { r.standby.checks = [{ name: 'anything', pass: true, detail: '' }]; }, [STANDBY_RUN_PROBLEM]],
    ['a list signed after the run', (r) => { r.items[0].status_list_iat = Math.floor(Date.parse(r.time) / 1000) + 301; }, ['key-1: its status list is of a time after the run']],
    ['the keys in the other order', (r) => { r.items.reverse(); }, ['items: one item for each of the 2 keys, in the order of the answers']],
    ['a run of receipts', (r) => { r.kind = 'receipt'; }, [FIRST_RUN_FORM]],
    ['no standby check', (r) => { delete r.standby; }, [FIRST_RUN_FORM]],
    ['a key that passes with checks of its own', (r) => { r.items[0].checks = [{ name: 'anything', pass: true, detail: '' }]; }, ['key-1: the checks checker, issuer, facts, own, domain, answered, sources, fresh, apart; or checker, issuer, claims and apart when no claims were read']],
    ['a key that passes and reads not valid', (r) => { r.items[0].verdict = 'not_valid'; r.items[0].status = 'invalid'; }, ['key-1: it passes, and what was read does not say so']],
    ['a key that passes with no list read', (r) => { r.items[1].status_list_iat = null; }, ['key-2: it passes, and what was read does not say so']],
    ['one key twice, and both pass', (r) => { r.items[1].key_sha256 = r.items[0].key_sha256; }, ['the two keys are one key (the same SHA-256), and a key passes']],
  ];
  const wrongRows = [];
  for (const [title, change, want] of rows) { const r = copyOf(FIRST); change(r); const got = validateKeyFirstRun(r); if (JSON.stringify(got) !== JSON.stringify(want)) wrongRows.push(`${title}: ${got.join(' || ') || 'no problem'}`); }
  const secondRows = [
    ['a second run before the first', (r) => { r.time = FIRST.time; }, ['the second run is after the first run']],
    ['the other key named', (r) => { r.items.forEach((i) => { i.named = !i.named; }); }, ['items: one item for each key of the first run, in its order, named as the first run named']],
    ['a named key that passes as unchanged', (r) => { const i = r.items.find((x) => x.named); i.checks[2].name = 'unchanged'; }, [`${FIRST.named[0]}: the checks same, list, and cancelled for the named key or unchanged for the other`]],
    ['a named key that passes and reads valid', (r) => { r.items.find((x) => x.named).status = 'valid'; }, [`${FIRST.named[0]}: it passes, and what was read does not say so`]],
  ];
  for (const [title, change, want] of secondRows) { const r = copyOf(SECOND); change(r); const got = validateKeySecondRun(r, FIRST); if (JSON.stringify(got) !== JSON.stringify(want)) wrongRows.push(`${title}: ${got.join(' || ') || 'no problem'}`); }
  assert.deepEqual(wrongRows, []);
});

test('the report of Business Keys: its kind, its facts and its build, held to its own runs', () => {
  const report = keyReportOf({ answers: loaded(), first: FIRST, second: SECOND, now: REPORT_TIME });
  assert.deepEqual(Object.keys(report), ['format', 'issuer', 'kind', 'facts', 'build', 'test_set', 'type_metadata', 'time_stamp_authorities', 'runner', 'run_1', 'run_2', 'time', 'pass']);
  assert.deepEqual([report.format, report.issuer, report.kind, report.facts, report.build, report.test_set, report.type_metadata, report.time_stamp_authorities, report.time, report.pass],
    [REPORT_FORMAT, { name: example.issuer.name, organization_identifier: example.issuer.organization_identifier, seal_policies: ['2.999.1'] }, 'key', loaded().facts, { software: loaded().build.software }, null, { sha256: FIRST.type_metadata_sha256 }, [], example.report_time, true]);
  assert.deepEqual(validateKeyReport(report), []);
  assert.equal(keyReportOf({ answers: loaded(), first: FIRST, second: null, now: REPORT_TIME }).pass, false);
  const fewer = loaded(); fewer.facts = fewer.facts.slice(1);
  assert.throws(() => keyReportOf({ answers: fewer, first: FIRST, second: SECOND, now: REPORT_TIME }), (e) => e instanceof TypeError && e.message === 'keyReportOf: the first run tested other facts than the answers name');
  const rows = [
    ['the word pass with no second run', (r) => { r.run_2 = null; }, ['pass is true exactly when both runs pass']],
    ['other facts than the run', (r) => { r.facts = r.facts.slice(1); }, ['facts: the facts that the first run tested']],
    ['a test set', (r) => { r.test_set = { version: '0.1', sha256: 'a'.repeat(64) }; }, ['test_set is null: a key is tested on its own']],
    ['a time stamp root', (r) => { r.time_stamp_authorities = [{ sha256: 'a'.repeat(64), stamps: 1 }]; }, ['time_stamp_authorities is empty: a key carries no time stamp']],
    ['the kind receipt', (r) => { r.kind = 'receipt'; }, ['kind is key, with the facts that the issuer asks to be listed for']],
    ['a report of before its second run', (r) => { r.time = r.run_1.time; }, ['the report is not of a time before its runs']],
    ['an issuer named by an LEI', (r) => { r.issuer.organization_identifier = 'LEIXG-5493001KJTIIGC8Y1R12'; }, ['issuer: its name, its organization_identifier and its seal_policies (1 to 8 certificate policy OIDs)']],
  ];
  const wrongRows = [];
  for (const [title, change, want] of rows) { const r = copyOf(report); change(r); const got = validateKeyReport(r); if (JSON.stringify(got) !== JSON.stringify(want)) wrongRows.push(`${title}: ${got.join(' || ') || 'no problem'}`); }
  assert.deepEqual(wrongRows, []);
  // A report of keys is no report of receipts.
  assert.notDeepEqual(validateReport(report, loadTestSet()), []);
});

test('the sealed report of Business Keys: read as a key report under the issuer\'s seal; a reader of receipts refuses it', async () => {
  const good = await checkSealedReport(sealed, reader());
  assert.equal(good.ok, true, good.detail);
  assert.deepEqual(good.report, payloadOf(sealed));
  assert.equal(good.report.kind, 'key');
  const asReceipt = await checkSealedReport(sealed, { ...reader({ kind: undefined }), set: loadTestSet() });
  assert.deepEqual([asReceipt.ok, asReceipt.code], [false, 'not_a_report']);
  const receiptReport = readFileSync(join(HERE, '../example/report.jws'), 'utf8').trimEnd();
  const asKey = await checkSealedReport(receiptReport, reader());
  assert.deepEqual([asKey.ok, asKey.code], [false, 'not_a_report']);
  await assert.rejects(() => checkSealedReport(sealed, reader({ kind: 'deal' })), (e) => e instanceof TypeError && e.message === 'checkSealedReport: kind is receipt or key');
  // Sealed by another issuer's name: the signer is not the one of the report's issuer.
  const other = await checkSealedReport(sealed, reader({ trustAnchorIssuers: [['VATPT-000000019']] }));
  assert.deepEqual([other.ok, other.code], [false, 'signer']);
  // A report that has not its form is not sealed.
  const bad = copyOf(payloadOf(sealed)); bad.pass = false;
  await assert.rejects(() => sealReport(bad, { sign: async () => new Uint8Array(64), x5c: ['AAAA'] }), (e) => e instanceof TypeError && /pass is true exactly when both runs pass/.test(e.message));
});

test('the standby check of keys (7.5-09): the seal that signs the status list of keys has a standby certificate that the OBT host would keep', async () => {
  // The standby certificate of another issuer's seal (the example issuer of receipts): the host refuses it for this
  // issuer, and the seal that signs the status list of keys has none. Both keys still pass; the run does not.
  const ofAnother = readFileSync(join(HERE, '../example/run-1/standby.json'), 'utf8');
  const other = await first({ answers: (() => { const a = loaded(); a.standby = [{ file: 'standby.json', body: ofAnother }]; return a; })() });
  assert.deepEqual([other.items.every((i) => i.pass), other.standby.pass, other.pass], [true, false, false]);
  assert.deepEqual(other.standby.checks.map((c) => [c.name, c.pass]), [['key', true], ['upload', false], ['seals', false]]);
  assert.match(other.standby.checks[2].detail, /^1 of the 1 seals that sign a status list that the first run read have no standby certificate that the host would keep/);
  assert.deepEqual(validateKeyFirstRun(other), []);
  // A file that is no body of an upload.
  const notABody = await first({ answers: (() => { const a = loaded(); a.standby = [{ file: 'standby.json', body: 'not json' }]; return a; })() });
  assert.deepEqual(notABody.standby.checks.map((c) => [c.name, c.pass]), [['key', true], ['upload', false], ['seals', false]]);
  // No status list read (the list cannot be fetched): no seal to hold a standby certificate to.
  const noList = await first({ fetchStatusList: async () => { throw new Error('down'); } });
  assert.deepEqual([noList.standby.pass, noList.standby.checks.at(-1).detail], [false, 'the first run read no status list of the issuer: no seal to hold a standby certificate to']);
  // After the last second of the test standby key, the check stops at `key`.
  const late = await first({ now: new Date(api.TEST_STANDBY_KEY_ENDS.getTime() + 1000) });
  assert.deepEqual(late.standby.checks.map((c) => [c.name, c.pass]), [['key', false]]);
  // The answers folder reads its standby file as a text (UTF-8), and refuses one that is not.
  assert.deepEqual(loaded().standby.map((f) => f.file), ['standby.json']);
  const dir = folderWith((d) => writeFileSync(join(d, 'standby.json'), Buffer.from([0xff, 0xfe, 0x00])));
  try { assert.throws(() => loadKeyAnswers(dir), (e) => e instanceof Error && e.message === 'standby.json is not UTF-8'); } finally { rmSync(dir, { recursive: true, force: true }); }
  // The runner takes answers only with their standby files.
  await assert.rejects(first({ answers: (() => { const a = loaded(); delete a.standby; return a; })() }), (e) => e instanceof TypeError);
});

test('the standby check of keys with two seals: each seal that signs a status list that the first run read needs its own standby certificate (7.5-09)', async () => {
  // key-1 on the first list, which the example seal signs; a key of the same issuer on a second list, which a second
  // seal of that issuer signs. The run reads both lists.
  const [key1] = loaded().keys;
  const onTheOther = otherKey('key-2-on-the-list-of-another-seal.sd-jwt');
  const bothLists = { fetchStatusList: async (url) => {
    if (url === LISTS.address) return LISTS.lists['run-1'];
    if (url === LISTS.another_seal.address) return LISTS.another_seal.lists['run-1'];
    throw new Error(`not served: ${url}`);
  } };
  const ofTheOther = readFileSync(join(EXAMPLE, 'standby-of-another-seal.json'), 'utf8');
  const withStandby = (files) => withKeys([key1, onTheOther], (a) => { a.standby = [...a.standby.filter((f) => files.includes(f.file)), ...(files.includes('other-seal.json') ? [{ file: 'other-seal.json', body: ofTheOther }] : [])]; });
  // The standby certificate of the example seal only: both keys pass, the second seal has none, and the run fails.
  const oneOfTwo = await first({ answers: withStandby(['standby.json']), ...bothLists });
  assert.deepEqual([oneOfTwo.items.every((i) => i.pass), oneOfTwo.standby.pass, oneOfTwo.pass], [true, false, false]);
  assert.deepEqual(oneOfTwo.standby.checks.map((c) => [c.name, c.pass]), [['key', true], ['upload', true], ['seals', false]]);
  assert.equal(oneOfTwo.standby.checks[2].detail, '1 of the 2 seals that sign a status list that the first run read have no standby certificate that the host would keep (Part 3 OBT-RCP-9.6-01)');
  assert.deepEqual(validateKeyFirstRun(oneOfTwo), []);
  // The second seal's file only: the example seal has none.
  const otherOnly = await first({ answers: withStandby(['other-seal.json']), ...bothLists });
  assert.deepEqual([otherOnly.standby.checks.map((c) => [c.name, c.pass]), otherOnly.pass], [[['key', true], ['upload', true], ['seals', false]], false]);
  // A file for each seal: the run passes.
  const twoOfTwo = await first({ answers: withStandby(['standby.json', 'other-seal.json']), ...bothLists });
  assert.deepEqual([twoOfTwo.pass, twoOfTwo.standby.checks.map((c) => [c.name, c.pass])], [true, [['key', true], ['upload', true], ['upload', true], ['seals', true]]]);
  assert.equal(twoOfTwo.standby.checks[3].detail, 'each seal that signs a status list that the first run read has a standby certificate that the host would keep (2)');
  // The second seal's file beside the example keys, whose one list the example seal signs: it does no harm.
  const extra = await first({ answers: (() => { const a = loaded(); a.standby = [...a.standby, { file: 'other-seal.json', body: ofTheOther }]; return a; })() });
  assert.deepEqual([extra.pass, extra.standby.checks.at(-1).detail], [true, 'each seal that signs a status list that the first run read has a standby certificate that the host would keep (1)']);
});
