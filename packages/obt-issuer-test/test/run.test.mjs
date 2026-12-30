// The runner of the OBT issuer test (OBT Part 6 OBT-CHK-7.5-04, 7.5-05, 7.5-07, 7.5-09) on the example answers of the
// package: an example issuer (not real) that passes, and then one fault at a time, each caught by the check that is
// for it. With Node's own test runner. The example's network is a map of what the example issuer serves.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { X509Certificate, createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ISSUER_LIST_ADDRESS, readIssuerList, standbyAt, trustAnchorsAt } from '@openbusinesstrust/checker/issuer-list';
import * as api from '../src/index.mjs';
import { int, selfSignedCertificate, time, tlv } from '../src/der.mjs';

const { loadTestSet, loadAnswers, validateAnswers, runFirst, runSecond, validateFirstRun, validateSecondRun, claimDifferences, engineProblem, domainProblem, reportOf, validateReport, sealReport, checkSealedReport,
  makeTestIssuerList, testIssuerList, testTrustAnchors, TEST_STANDBY_KEY, TEST_STANDBY_KEY_ENDS,
  ANSWERS_FORMAT, ANSWERS_FILE, REPORT_FORMAT, REPORT_JWS_TYPE, RUNNER, REVOKED_STATUSES, RECEIPT_MEDIA_TYPE, TIME_STAMP_MEDIA_TYPE, TEST_LIST_OPERATOR, MAX_SEAL_CHAIN, MAX_TIME_STAMP_AUTHORITIES } = api;
const HERE = dirname(fileURLToPath(import.meta.url));
const EXAMPLE = join(HERE, '../example');
const example = JSON.parse(readFileSync(join(EXAMPLE, 'example.json'), 'utf8'));
/** The receipt's type metadata file: the reference checker's own copy, beside the packages. */
const typeMetadata = new Uint8Array(readFileSync(join(HERE, '../../obt-checker/fixtures/type-metadata.json')));
const set = loadTestSet();
const loaded = () => loadAnswers(join(EXAMPLE, 'run-1'), set);
/** What the example issuer serves in both runs, and its status list by name: `run-1`, `run-2`, and three lists of an issuer that does it wrong. */
const SERVED = JSON.parse(readFileSync(join(EXAMPLE, 'served.json'), 'utf8'));
const LISTS = JSON.parse(readFileSync(join(EXAMPLE, 'status-lists.json'), 'utf8'));
const servedOf = (list) => ({ ...structuredClone(SERVED), [LISTS.address]: { type: LISTS.type, base64: Buffer.from(LISTS.lists[list]).toString('base64') } });
const bytesOf = (entry) => new Uint8Array(Buffer.from(entry.base64, 'base64'));
/** The network of the example issuer: what it serves, by address; any other address is not there. */
const network = (map) => {
  const at = (url) => { if (!Object.hasOwn(map, url)) throw new Error(`not served: ${url}`); return map[url]; };
  return {
    fetchStatusList: async (url) => Buffer.from(bytesOf(at(url))).toString('utf8'), fetchCrl: async (url) => bytesOf(at(url)),
    fetchAddress: async (url) => (Object.hasOwn(map, url) ? { status: 200, type: map[url].type, body: bytesOf(map[url]) } : { status: 404, type: 'text/plain', body: new Uint8Array() }),
  };
};
const RUN_1 = new Date(example.run_1);
const RUN_2 = new Date(example.run_2);
const first = (over = {}) => runFirst({ set, answers: loaded(), now: RUN_1, typeMetadata, engines: example.engines, ...network(servedOf('run-1')), ...over });
const second = (firstRun, over = {}) => runSecond({ set, answers: loaded(), first: firstRun, now: RUN_2, typeMetadata, ...network(servedOf('run-2')), ...over });
const FIRST = await first();
const SECOND = await second(FIRST);
const RECEIPTS = set.items.filter((i) => i.expects === 'receipt').map((i) => i.id);
/** The checks that do not pass, each as `<sale>: <check>`. */
const failed = (run) => run.items.flatMap((i) => i.checks.filter((c) => !c.pass).map((c) => `${i.id}: ${c.name}`));
const detailOf = (run, id, name) => run.items.find((i) => i.id === id).checks.find((c) => c.name === name).detail;
const each = (name, ids = RECEIPTS) => ids.map((id) => `${id}: ${name}`);
const NAMED = FIRST.named;
const OTHERS = RECEIPTS.filter((id) => !NAMED.includes(id));
const sha256Of = (text) => createHash('sha256').update(text).digest('hex');
const addressOf = (id) => FIRST.items.find((i) => i.id === id).address;
const sealed = readFileSync(join(EXAMPLE, 'report.jws'), 'utf8').trimEnd();
const payloadOf = (jws) => JSON.parse(Buffer.from(jws.split('.')[1], 'base64url').toString('utf8'));

test('the example issuer passes the first run: every sale, each by its checks; the runner names two plain receipts', () => {
  assert.equal(FIRST.pass, true, failed(FIRST).join('; '));
  assert.deepEqual(Object.keys(FIRST), ['run', 'time', 'issuer', 'set', 'type_metadata_sha256', 'time_stamp_authorities', 'items', 'named', 'standby', 'pass']);
  assert.deepEqual([FIRST.run, FIRST.time, FIRST.issuer, FIRST.set, FIRST.type_metadata_sha256], [1, example.run_1, example.issuer.organization_identifier, set.sha256, sha256Of(typeMetadata)]);
  // Each root of the time-stamp provider, with the receipts whose stamp ends at it: one root, every receipt.
  assert.deepEqual(FIRST.time_stamp_authorities, [{ sha256: sha256Of(loaded().timeStampAuthorities[0]), stamps: RECEIPTS.length }]);
  assert.deepEqual(FIRST.items.map((i) => `${i.id}: ${i.checks.map((c) => c.name).join(', ')}`), set.items.map((i) => `${i.id}: ${i.expects === 'no_receipt' ? 'refusal'
    : `checker, issuer, claims, engine, domain, served${i.id === 'pt-corrected-invoice' || i.id === 'pt-credit-note' ? ', preceding' : ''}`}`));
  assert.ok(FIRST.items.every((i) => i.pass === true && i.checks.every((c) => c.pass === true && typeof c.detail === 'string' && c.detail !== '')));
  // What the reference checker read of each receipt: valid, but for the one that the credit note corrects.
  const receipts = FIRST.items.filter((i) => i.expects === 'receipt');
  assert.deepEqual(receipts.map((i) => [i.id, i.verdict, i.complete, i.status]), RECEIPTS.map((id) => (id === 'pt-corrected-invoice' ? [id, 'do_not_rely', true, 'corrected'] : [id, 'valid', true, 'valid'])));
  assert.ok(receipts.every((i) => /^https:\/\/issuer\.example\/obt\/r\/[A-Za-z0-9]{22}$/.test(i.address) && i.status_list_iat * 1000 < RUN_1.getTime()));
  // Each receipt by the SHA-256 of its issuer-signed JWT: what the second run holds it to.
  assert.deepEqual(receipts.map((i) => i.receipt_sha256), RECEIPTS.map((id) => sha256Of(loaded().items[id].receipt.split('~')[0])));
  assert.equal(new Set(receipts.map((i) => i.address)).size, RECEIPTS.length);
  assert.deepEqual(FIRST.items.filter((i) => i.expects === 'no_receipt').map((i) => [i.id, Object.keys(i).join(','), i.checks[0].detail]),
    [['refused-type-384', 'id,expects,pass,checks', 'refused by Part 3 clause 1']]);
  // The two named receipts: plain ones (valid, and no part of the correction), two, in the order of the set; the same run names the same two.
  assert.deepEqual(NAMED, example.named);
  const plain = RECEIPTS.filter((id) => id !== 'pt-corrected-invoice' && id !== 'pt-credit-note');
  assert.ok(NAMED.length === 2 && NAMED.every((id) => plain.includes(id)) && plain.indexOf(NAMED[0]) < plain.indexOf(NAMED[1]));
  assert.deepEqual(validateFirstRun(FIRST, set), []);
  // The example's credit note has minus amounts: a note's amounts are compared by their size.
  assert.equal(detailOf(FIRST, 'pt-credit-note', 'claims'), 'the claims hold what the sale decides');
  assert.deepEqual([RECEIPT_MEDIA_TYPE, TIME_STAMP_MEDIA_TYPE, [...REVOKED_STATUSES]], ['application/dc+sd-jwt', 'application/timestamp-reply', ['invalid', 'withdrawn']]);
  assert.ok(Object.isFrozen(REVOKED_STATUSES));
});

test('another run names other receipts: the two come from the time of the run and its receipts, and nobody knows them before', async () => {
  const pairs = new Set();
  for (let minute = 31; minute < 37; minute += 1) {
    const run = await first({ now: new Date(`2027-01-14T11:${minute}:00.000Z`) });
    assert.equal(run.pass, true);
    assert.deepEqual(validateFirstRun(run, set), []);
    pairs.add(run.named.join(' + '));
  }
  assert.ok(pairs.size >= 3, [...pairs].join('; '));
});

test('the example issuer passes the second run: every receipt of the first run again; the two named ones revoked, every other one as before, from a list signed after the first run', async () => {
  assert.equal(SECOND.pass, true, failed(SECOND).join('; '));
  assert.deepEqual(Object.keys(SECOND), ['run', 'time', 'issuer', 'set', 'items', 'pass']);
  assert.deepEqual([SECOND.run, SECOND.time, SECOND.issuer, SECOND.set], [2, example.run_2, FIRST.issuer, FIRST.set]);
  assert.deepEqual(SECOND.items.map((i) => `${i.id}: ${i.checks.map((c) => c.name).join(', ')}, ${i.status}`), RECEIPTS.map((id) => (NAMED.includes(id) ? `${id}: same, list, revoked, invalid`
    : `${id}: same, list, unchanged, ${id === 'pt-corrected-invoice' ? 'corrected' : 'valid'}`)));
  assert.ok(SECOND.items.every((i) => i.status_list_iat * 1000 > RUN_1.getTime() && i.named === NAMED.includes(i.id) && i.complete === true));
  assert.deepEqual(SECOND.items.map((i) => i.receipt_sha256), FIRST.items.filter((i) => i.expects === 'receipt').map((i) => i.receipt_sha256));
  assert.deepEqual(validateSecondRun(SECOND, FIRST), []);
  const second2 = (list, over = {}) => second(FIRST, { ...network(servedOf(list)), ...over });
  // The list of before the naming, with the two receipts revoked on it: the issuer did not sign its list again.
  const stale = await second2('run-2-list-not-signed-again');
  assert.deepEqual([stale.pass, failed(stale)], [false, each('list')]);
  assert.equal(detailOf(stale, NAMED[0], 'list'), 'the status list was signed at 2027-01-14T11:10:00.000Z; the receipts were named at 2027-01-14T11:30:00.000Z');
  // A new list, and nothing revoked; a new list, and the two receipts suspended: that is no revocation.
  assert.deepEqual(failed(await second2('run-2-nothing-revoked')), each('revoked', NAMED));
  const suspended = await second2('run-2-suspended');
  assert.deepEqual(failed(suspended), each('revoked', NAMED));
  assert.equal(detailOf(suspended, NAMED[0], 'revoked'), 'the reference checker: do_not_rely, complete, status suspended (status: status_suspended); the receipt was named to be revoked');
  // The list of the first run, and nothing revoked.
  assert.deepEqual(failed(await second2('run-1')), RECEIPTS.flatMap((id) => (NAMED.includes(id) ? [`${id}: list`, `${id}: revoked`] : [`${id}: list`])));
  // The time-stamp authority's CRL cannot be read in the second run: no receipt reads complete, so a named one is not
  // "revoked and no more", and another one is not as it was.
  const noCrl = servedOf('run-2');
  delete noCrl[Object.keys(noCrl).find((url) => url.startsWith('https://tsa.example/'))];
  const withoutCrl = await second(FIRST, network(noCrl));
  assert.deepEqual(failed(withoutCrl), RECEIPTS.map((id) => `${id}: ${NAMED.includes(id) ? 'revoked' : 'unchanged'}`));
  assert.match(detailOf(withoutCrl, OTHERS[0], 'unchanged'), /^the reference checker: valid, not complete, status valid \(timestamp: [a-z_]+\); in the first run: valid, complete, status valid$/);
  // The time of the list, in whole seconds, is AFTER the time of the first run: a list of the same second does not pass.
  const listAt = SECOND.items[0].status_list_iat * 1000;
  const firstAt = async (ms) => { const run = await first({ now: new Date(ms) }); return second(run, { ...network(servedOf('run-2')), now: RUN_2 }); };
  assert.deepEqual(failed(await firstAt(listAt)).filter((f) => f.endsWith(': list')).length, RECEIPTS.length);
  assert.deepEqual(failed(await firstAt(listAt - 1)).filter((f) => f.endsWith(': list')), []);

  // AN ISSUER THAT DOES NOT REVOKE. Each of these passed a second run that read only the answers of that run.
  // The two named answers as refusals: every receipt of the first run has an item, and an answer that is no receipt fails.
  const refusals = await second(FIRST, withAnswers((a) => { for (const id of NAMED) a.items[id] = { refused: { rule: 'OBT-RCP-4-02' } }; }));
  assert.deepEqual([refusals.items.length, failed(refusals), refusals.pass], [RECEIPTS.length, each('receipt', NAMED), false]);
  assert.deepEqual(refusals.items.find((i) => i.id === NAMED[0]), { id: NAMED[0], named: true, pass: false, checks: [{ name: 'receipt', pass: false, detail: 'the first run read a receipt of this sale, and the answer is no receipt now' }] });
  // One revoked receipt as the answer of both named sales; the answers of two other sales, each for the other.
  const one = await second(FIRST, withAnswers((a) => { a.items[NAMED[1]] = a.items[NAMED[0]]; }));
  assert.deepEqual(failed(one), [`${NAMED[1]}: same`]);
  assert.equal(detailOf(one, NAMED[1], 'same'), 'another receipt than the one of the first run');
  const swapped = await second(FIRST, withAnswers((a) => { [a.items[OTHERS[0]], a.items[OTHERS[1]]] = [a.items[OTHERS[1]], a.items[OTHERS[0]]]; }));
  assert.deepEqual(failed(swapped), [`${OTHERS[0]}: same`, `${OTHERS[1]}: same`]);
  // A first run that was changed by hand is not the answer of runFirst: other receipts named, none, one twice, the time
  // moved back, an item taken out, a digest changed, a word "pass" beside a check that does not pass.
  const changed = (change) => { const f = structuredClone(FIRST); change(f); return f; };
  const NOT_FIRST = /^runSecond: first is the answer of runFirst for this set \(/;
  // The runner names its two receipts by a hash of the time of the run and the digests of the plain receipts
  // (namedFor): one of the 55 pairs of this example's 11 plain receipts. So another time, or another digest of a
  // plain receipt, names other receipts for 54 values of 55, and the same two for the rest, which is no fault that
  // this answer can show. The rule is written again here, and each of 512 other values is held to it exactly: other
  // receipts than the answer names is the one problem; the same two is none. (A validator that lets one changed run
  // in sixteen through passes 512 exact answers once in 10 to the power 14.)
  const NAMED_WORDS = 'named: the two receipts that the runner names for this run';
  const namedBy = (f) => {
    const plain = set.items.flatMap((sale, i) => (sale.expects === 'receipt' && sale.status === 'valid' && sale.corrects === undefined ? [[sale.id, f.items[i].receipt_sha256]] : []));
    const digest = createHash('sha256').update(`${f.time}\n${plain.map(([id, sha]) => `${id} ${sha}`).join('\n')}`).digest();
    const a = digest.readUInt32BE(0) % plain.length;
    const b = (a + 1 + (digest.readUInt32BE(4) % (plain.length - 1))) % plain.length;
    return [plain[Math.min(a, b)][0], plain[Math.max(a, b)][0]];
  };
  assert.deepEqual(namedBy(FIRST), FIRST.named);
  assert.equal(set.items.filter((sale) => sale.expects === 'receipt' && sale.status === 'valid' && sale.corrects === undefined).length, 11);
  for (const [title, others] of [
    ['the time moved back', Array.from({ length: 256 }, (_, k) => changed((f) => { f.time = `2027-01-14T11:05:00.${String(k).padStart(3, '0')}Z`; }))],
    ['another digest of a receipt', Array.from({ length: 256 }, (_, k) => changed((f) => { f.items[4].receipt_sha256 = k.toString(16).padStart(2, '0').repeat(32); }))],
  ]) {
    let other = 0;
    for (const f of others) {
      assert.ok(f.time !== FIRST.time || f.items[4].receipt_sha256 !== FIRST.items[4].receipt_sha256, title);
      const same = namedBy(f).join() === FIRST.named.join();
      assert.deepEqual(validateFirstRun(f, set), same ? [] : [NAMED_WORDS], title);
      if (same) continue;
      other += 1;
      if (other <= 4) await assert.rejects(() => second(f), (e) => e instanceof TypeError && NOT_FIRST.test(e.message) && e.message.includes(NAMED_WORDS), title);
    }
    // 256 values that all name the same two: one case in 55 to the power 256.
    assert.ok(other > 0, title);
  }
  // The other half, by a value that is looked for: the first millisecond of that second whose time names the same two
  // receipts as the answer. Such a first run is no other run: the answer is in its form. (No such millisecond among
  // 1,000: 54 of 55 to the power 1,000, less than one case in ninety million.)
  const sameTwo = Array.from({ length: 1000 }, (_, k) => changed((f) => { f.time = `2027-01-14T11:05:00.${String(k).padStart(3, '0')}Z`; }))
    .find((f) => f.time !== FIRST.time && namedBy(f).join() === FIRST.named.join());
  assert.ok(sameTwo !== undefined);
  assert.deepEqual(validateFirstRun(sameTwo, set), []);
  const STANDBY_FORM = 'standby: its checks (key, then each upload and seals, or key alone when it does not pass), and pass when each one passes (7.5-09)';
  for (const [title, f, words] of [
    ['other receipts named', changed((f) => { f.named = [OTHERS[0], OTHERS[1]]; }), 'named: the two receipts that the runner names for this run'],
    ['no receipt named', changed((f) => { f.named = []; }), 'named: the two receipts that the runner names for this run'],
    ['one receipt named twice', changed((f) => { f.named = [NAMED[0], NAMED[0]]; }), 'named: the two receipts that the runner names for this run'],
    ['receipts named that are no sale', changed((f) => { f.named = ['nope-1', 'nope-2']; }), 'named: the two receipts that the runner names for this run'],
    ['the time moved before the list that the run read', changed((f) => { f.time = '2027-01-14T11:04:59.999Z'; }), `${RECEIPTS[0]}: its status list is of a time after the run`],
    ['an item taken out', changed((f) => { f.items.splice(4, 1); }), 'items: one item for each sale of the set, in its order'],
    ['two items in another order', changed((f) => { [f.items[1], f.items[2]] = [f.items[2], f.items[1]]; }), 'items: one item for each sale of the set, in its order'],
    ['a digest that is none', changed((f) => { f.items[4].receipt_sha256 = 'abc'; }), `${RECEIPTS[4]}: what was read of its receipt`],
    ['pass beside a check that does not pass', changed((f) => { f.items[4].checks[0].pass = false; }), `${RECEIPTS[4]}: its checks, and pass when each one passes`],
    ['an item with no check', changed((f) => { f.items[4].checks = []; }), `${RECEIPTS[4]}: its checks, and pass when each one passes`],
    ['the word pass beside an item that does not pass', changed((f) => { f.items[4].pass = false; f.items[4].checks[0].pass = false; }), 'pass is true exactly when every item passes, two receipts are named, each time-stamp root has a stamp, and the standby check passes'],
    ['a time-stamp root with no stamp, and the word pass', changed((f) => { f.time_stamp_authorities[0].stamps = 0; }), 'pass is true exactly when every item passes, two receipts are named, each time-stamp root has a stamp, and the standby check passes'],
    ['no time-stamp root', changed((f) => { f.time_stamp_authorities = []; }), 'time_stamp_authorities: the SHA-256 of each root and the number of its stamps'],
    ['another set', changed((f) => { f.set = '0'.repeat(64); }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['the second run in its place', SECOND, 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['a time that is no time', changed((f) => { f.time = 'yesterday'; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['the number of another run', changed((f) => { f.run = 2; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['no issuer', changed((f) => { f.issuer = ''; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['a type metadata hash that is none', changed((f) => { f.type_metadata_sha256 = 'abc'; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['a type metadata hash that is a number', changed((f) => { f.type_metadata_sha256 = 7; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['items that are no list', changed((f) => { f.items = { length: 14 }; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['named that is no list', changed((f) => { f.named = 'two'; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['a word pass that is a text', changed((f) => { f.pass = 'true'; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['a time-stamp root with a hash that is none', changed((f) => { f.time_stamp_authorities[0].sha256 = 'abc'; }), 'time_stamp_authorities: the SHA-256 of each root and the number of its stamps'],
    ['a time-stamp root with a hash that is a number', changed((f) => { f.time_stamp_authorities[0].sha256 = 7; }), 'time_stamp_authorities: the SHA-256 of each root and the number of its stamps'],
    ['a time-stamp root with half a stamp', changed((f) => { f.time_stamp_authorities[0].stamps = 1.5; }), 'time_stamp_authorities: the SHA-256 of each root and the number of its stamps'],
    ['a time-stamp root with less than no stamp', changed((f) => { f.time_stamp_authorities[0].stamps = -1; }), 'time_stamp_authorities: the SHA-256 of each root and the number of its stamps'],
    ['a second time-stamp root that is none', changed((f) => { f.time_stamp_authorities.push(null); }), 'time_stamp_authorities: the SHA-256 of each root and the number of its stamps'],
    ['time-stamp roots that are no list', changed((f) => { f.time_stamp_authorities = 'one'; }), 'time_stamp_authorities: the SHA-256 of each root and the number of its stamps'],
    ['a check with no name', changed((f) => { f.items[4].checks[1].name = ''; }), `${RECEIPTS[4]}: its checks, and pass when each one passes`],
    ['a check with a word pass that is a text', changed((f) => { f.items[4].checks[1].pass = 'true'; }), `${RECEIPTS[4]}: its checks, and pass when each one passes`],
    ['a check with no detail', changed((f) => { delete f.items[4].checks[1].detail; }), `${RECEIPTS[4]}: its checks, and pass when each one passes`],
    ['a check that is null', changed((f) => { f.items[4].checks[1] = null; }), `${RECEIPTS[4]}: its checks, and pass when each one passes`],
    ['checks that are no list', changed((f) => { f.items[4].checks = 'ok'; }), `${RECEIPTS[4]}: its checks, and pass when each one passes`],
    ['a digest that is a number', changed((f) => { f.items[4].receipt_sha256 = 7; }), `${RECEIPTS[4]}: what was read of its receipt`],
    ['no verdict of a receipt', changed((f) => { f.items[4].verdict = ''; }), `${RECEIPTS[4]}: what was read of its receipt`],
    ['a word complete that is a text', changed((f) => { f.items[4].complete = 'yes'; }), `${RECEIPTS[4]}: what was read of its receipt`],
    ['a status that is a number', changed((f) => { f.items[4].status = 7; }), `${RECEIPTS[4]}: what was read of its receipt`],
    ['a time of a status list that is half a second', changed((f) => { f.items[4].status_list_iat = 1.5; }), `${RECEIPTS[4]}: what was read of its receipt`],
    ['an address that is a number', changed((f) => { f.items[4].address = 7; }), `${RECEIPTS[4]}: what was read of its receipt`],
    // OBT-CHK-7.5-09: the standby check holds its checks in their order, and passes when each one does; the run passes
    // only with it.
    ['a standby check with its checks in another order', changed((f) => { f.standby.checks.reverse(); }), STANDBY_FORM],
    ['a standby check with a check of another name', changed((f) => { f.standby.checks[1].name = 'x'; }), STANDBY_FORM],
    ['a standby check with no upload', changed((f) => { f.standby.checks.splice(1, 1); }), STANDBY_FORM],
    ['a standby check with no seals check', changed((f) => { f.standby.checks.pop(); }), STANDBY_FORM],
    ['a standby check whose key does not pass, and more checks', changed((f) => { f.standby.checks[0].pass = false; f.standby.pass = false; f.pass = false; }), STANDBY_FORM],
    ['a standby check with nine uploads', changed((f) => { f.standby.checks.splice(1, 0, ...Array.from({ length: 8 }, () => ({ ...f.standby.checks[1] }))); }), STANDBY_FORM],
    ['no standby check', changed((f) => { delete f.standby; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['a standby check that is a word', changed((f) => { f.standby = 'pass'; }), 'the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass'],
    ['a standby check that says pass beside a check that does not', changed((f) => { f.standby.checks[1].pass = false; }), STANDBY_FORM],
    ['a standby check with no check', changed((f) => { f.standby.checks = []; f.standby.pass = true; }), STANDBY_FORM],
    ['a standby check with a word pass that is a text', changed((f) => { f.standby.pass = 'true'; }), STANDBY_FORM],
    ['a standby check with a member more', changed((f) => { f.standby.seals = 1; }), STANDBY_FORM],
    ['a standby check that does not pass, and the word pass', changed((f) => { f.standby.checks[1].pass = false; f.standby.pass = false; }), 'pass is true exactly when every item passes, two receipts are named, each time-stamp root has a stamp, and the standby check passes'],
  ]) {
    // The first problem is the one of the row; when there are more (one for each receipt), they are all of that kind.
    const problems = validateFirstRun(f, set);
    assert.deepEqual([problems[0], new Set(problems.map((x) => x.slice(x.indexOf(':')))).size], [words, 1], title);
    await assert.rejects(() => second(f), (e) => e instanceof TypeError && NOT_FIRST.test(e.message) && e.message.includes(words), title);
  }
  // A receipt of which no status, no list and no address were read is still the answer of a run (that does not pass).
  const nothingRead = changed((f) => { Object.assign(f.items[4], { status: null, status_list_iat: null, address: null, pass: false }); f.items[4].checks[0].pass = false; f.pass = false; });
  assert.deepEqual(validateFirstRun(nothingRead, set), []);
  for (const bad of [null, 'first', []]) await assert.rejects(() => second(bad), (e) => e instanceof TypeError && e.message === 'runSecond: first is the answer of runFirst for this set (the first run is no object)');
  await assert.rejects(() => second(changed((f) => { f.issuer = 'VATPT-000000009'; })), (e) => e instanceof TypeError && e.message === 'runSecond: the first run is of another issuer than the answers');
  // A first run that does not pass has a second run too; the report then says that the issuer does not pass.
  const failedFirst = await first({ engines: [] });
  assert.deepEqual([failedFirst.pass, (await second(failedFirst)).pass], [false, true]);
});

/** The answers with one change. */
const withAnswers = (change) => { const a = loaded(); change(a); return { answers: a }; };
/** What the example serves in the first run, with one change. */
const withServed = (change) => { const map = servedOf('run-1'); change(map); return network(map); };
/** The calls of fetchAddress in a run. */
const spyOn = (map) => { const calls = []; const net = network(map); return { calls, fetchAddress: async (url, accept) => { calls.push([url, accept]); return net.fetchAddress(url); } }; };
/** The set with one change of what a sale decides (the file of the set is not read again). */
const withSet = (change) => { const s = structuredClone(set); change(s, (id) => s.items.find((i) => i.id === id)); return { set: s }; };
const stampAddress = (map, id) => Object.keys(map).find((url) => url.startsWith(`${addressOf(id)}/timestamp?for=`));

test('the first run: one fault of an answer, of what is served, or of the listing; each is caught by its own check, and by no other', async () => {
  const rows = [
    // a refusal, and a receipt in its place
    ['a refusal that names another rule', withAnswers((a) => { a.items['refused-type-384'].refused.rule = 'OBT-RCP-4-02'; }), ['refused-type-384: refusal'], 'the refusal names "OBT-RCP-4-02"; the rule of the set is Part 3 clause 1'],
    ['a refusal that names the rule in other letters', withAnswers((a) => { a.items['refused-type-384'].refused.rule = 'part 3 clause 1'; }), ['refused-type-384: refusal'], 'the refusal names "part 3 clause 1"; the rule of the set is Part 3 clause 1'],
    ['a receipt for a sale that gets none', withAnswers((a) => { a.items['refused-type-384'] = a.items['pt-standard-mainland']; }), ['refused-type-384: refusal'], 'the sale gets no receipt (Part 3 clause 1), and the answer is a receipt'],
    ['a refusal of a sale that gets a receipt', withAnswers((a) => { a.items['pt-reduced-taxi'] = { refused: { rule: 'OBT-RCP-4-02' } }; }), ['pt-reduced-taxi: receipt'], 'the sale gets a receipt, and the answer is a refusal ("OBT-RCP-4-02")'],
    // the reference checker
    ['another document in hand', withAnswers((a) => { a.items['pt-reduced-taxi'].document = a.items['pt-exempt-health'].document; }), ['pt-reduced-taxi: checker'], 'the reference checker: not_valid, complete, status valid (binding: other_document)'],
    ['the time stamp of another receipt', withAnswers((a) => { a.items['pt-reduced-taxi'].timeStamp = a.items['pt-exempt-health'].timeStamp; }), ['pt-reduced-taxi: checker', 'pt-reduced-taxi: claims'], 'the reference checker: not_valid, not complete (timestamp: bad_timestamp)'],
    ['a receipt that is no receipt', withAnswers((a) => { a.items['pt-reduced-taxi'].receipt = 'not a receipt'; }), ['pt-reduced-taxi: checker', 'pt-reduced-taxi: issuer', 'pt-reduced-taxi: claims'], /^the reference checker: not_valid, not complete/],
    // The runner holds no claim that an issuer may hide (the tax ids): a receipt with a disclosure less is still the receipt.
    ['a receipt with one disclosure less', withAnswers((a) => { const parts = a.items['pt-reduced-taxi'].receipt.split('~'); a.items['pt-reduced-taxi'].receipt = [parts[0], ...parts.slice(2)].join('~'); }), [], null],
    // Self-billing (OBT Part 3 OBT-RCP-5.3-23): the receipt of the first sale, which the seller drew up, for the self-billed sale; and the reverse.
    ['the receipt of a seller\'s own invoice for the self-billed sale', withAnswers((a) => { a.items['pt-self-billed'] = a.items['pt-standard-mainland']; }), ['pt-self-billed: claims'], /document\.self_billed: the sale decides true, the receipt states null/],
    ['the receipt of the self-billed invoice for a seller\'s own sale', withAnswers((a) => { a.items['pt-standard-mainland'] = a.items['pt-self-billed']; }), ['pt-standard-mainland: claims'], /document\.self_billed: the sale decides null, the receipt states true/],
    ['the receipt of another sale', withAnswers((a) => { a.items['pt-standard-azores'] = a.items['pt-standard-madeira']; }), ['pt-standard-azores: claims'], /decisions\[0\]\.place_of_supply\.region: the case pt-003 expects "azores", the receipt states "madeira".*decisions\[0\]\.rate: the case pt-003 expects "16", the receipt states "22"/],
    ['the answers of another issuer than the seal names', withAnswers((a) => { a.issuer = { ...a.issuer, organization_identifier: 'VATPT-000000009' }; }), RECEIPTS.flatMap((id) => [`${id}: checker`, `${id}: issuer`]), /^the reference checker: unknown_issuer/],
    // Part 3 OBT-RCP-10-08: the seal of a receipt is a certificate with a policy that the issuer's service names. The
    // answers name another policy than the seals of the example have: no receipt is under a seal.
    ['the answers name another seal policy than the seal certificates have', withAnswers((a) => { a.seal_policies = ['2.999.2']; }), RECEIPTS.flatMap((id) => [`${id}: checker`, `${id}: issuer`]), /^the reference checker: unknown_issuer, not complete \(header: unknown_issuer;/],
    ['the answers name two seal policies, of which the seals have one', withAnswers((a) => { a.seal_policies = ['2.999.2', '2.999.1']; }), [], null],
    // the engine (OBT-CHK-7.5-01, 7.4-02)
    ['no list of tested engines', { engines: undefined }, each('engine'), 'no list of tested engines was given to the runner'],
    ['a list of tested engines without the engine', { engines: [] }, each('engine'), 'the list of tested engines does not hold the engine of the build at Level 1 or above'],
    ['the engine listed with another data', { engines: [{ ...example.engines[0], engine: { ...example.engines[0].engine, data: 'rates:2020-01-01' } }] }, each('engine'), 'the list of tested engines does not hold the engine of the build at Level 1 or above'],
    ['the engine listed at no level', { engines: [{ ...example.engines[0], level: 0 }] }, each('engine'), 'the list of tested engines does not hold the engine of the build at Level 1 or above'],
    ['the engine listed with a level that is a text', { engines: [{ ...example.engines[0], level: '1' }] }, each('engine'), 'the list of tested engines does not hold the engine of the build at Level 1 or above'],
    ['a build of another version than the receipts name', withAnswers((a) => { a.build = { engine: { ...a.build.engine, version: '9.9.9' } }; }), each('engine'), /^decisions\[0\] does not name the engine of the build \(example-vat 9\.9\.9, /],
    // what the issuer serves (Part 3 OBT-RCP-7-05, 7-04)
    ['a receipt that is not served at its address', withServed((m) => { delete m[addressOf('pt-reduced-taxi')]; }), ['pt-reduced-taxi: served'], /does not answer a request for application\/dc\+sd-jwt with it$/],
    ['a receipt served as a page only', withServed((m) => { m[addressOf('pt-reduced-taxi')].type = 'text/html'; }), ['pt-reduced-taxi: served'], /does not answer a request for application\/dc\+sd-jwt with it$/],
    ['a receipt served with a disclosure', withServed((m) => { m[addressOf('pt-reduced-taxi')].base64 = Buffer.from(loaded().items['pt-reduced-taxi'].receipt).toString('base64'); }), ['pt-reduced-taxi: served'], /does not serve this receipt with no disclosure/],
    ['the receipt of another sale at the address', withServed((m) => { m[addressOf('pt-reduced-taxi')] = m[addressOf('pt-exempt-health')]; }), ['pt-reduced-taxi: served'], /does not serve this receipt with no disclosure/],
    ['a time stamp that is not served', withServed((m) => { delete m[stampAddress(m, 'pt-reduced-taxi')]; }), ['pt-reduced-taxi: served'], /\/timestamp does not answer with application\/timestamp-reply$/],
    ['another time stamp at the address', withServed((m) => { m[stampAddress(m, 'pt-reduced-taxi')] = m[stampAddress(m, 'pt-exempt-health')]; }), ['pt-reduced-taxi: served'], /\/timestamp does not serve the time stamp of the answers$/],
    ['a time stamp served as another type', withServed((m) => { m[stampAddress(m, 'pt-reduced-taxi')].type = 'application/octet-stream'; }), ['pt-reduced-taxi: served'], /\/timestamp does not answer with application\/timestamp-reply$/],
    ['a media type with a parameter and capital letters is the same type', withServed((m) => { m[addressOf('pt-reduced-taxi')].type = 'Application/DC+SD-JWT; charset=utf-8'; }), [], null],
    ['an address that cannot be read', { fetchAddress: async () => { throw new Error('no network'); } }, each('served'), 'the address cannot be read: no network'],
    ['no way to read an address', { fetchAddress: undefined }, each('served'), 'no way to read an address was given to the runner'],
    ['an address that answers no object', { fetchAddress: async () => null }, each('served'), /does not answer a request for/],
    ['a receipt at the address with one letter of its signature changed', withServed((m) => { const e = m[addressOf('pt-reduced-taxi')]; const body = Buffer.from(e.base64, 'base64'); body[body.length - 2] = body[body.length - 2] === 65 ? 66 : 65; e.base64 = body.toString('base64'); }), ['pt-reduced-taxi: served'], /does not serve this receipt with no disclosure/],
    ['a time stamp at the address with one byte changed', withServed((m) => { const e = m[stampAddress(m, 'pt-reduced-taxi')]; const body = Buffer.from(e.base64, 'base64'); body[body.length - 1] ^= 1; e.base64 = body.toString('base64'); }), ['pt-reduced-taxi: served'], /\/timestamp does not serve the time stamp of the answers$/],
    ['a body that is a text', { fetchAddress: async (url) => { const r = await network(servedOf('run-1')).fetchAddress(url); return { ...r, body: Buffer.from(r.body).toString('latin1') }; } }, each('served'), /does not serve this receipt with no disclosure/],
    ['a receipt in the body of an answer that is not 200', { fetchAddress: async (url) => ({ ...(await network(servedOf('run-1')).fetchAddress(url)), status: 404 }) }, each('served'), /does not answer a request for/],
    ['a time stamp in the body of an answer that is not 200', { fetchAddress: async (url) => ({ ...(await network(servedOf('run-1')).fetchAddress(url)), status: url.includes('/timestamp?') ? 203 : 200 }) }, each('served'), /\/timestamp does not answer with application\/timestamp-reply$/],
    ['a media type with spaces around it is the same type', withServed((m) => { m[addressOf('pt-reduced-taxi')].type = '  application/dc+sd-jwt  '; }), [], null],
    // the status (Part 3 OBT-RCP-5.3-14)
    ['a receipt that the set expects corrected, and that reads valid', withSet((s, item) => { item('pt-reduced-taxi').status = 'corrected'; }), ['pt-reduced-taxi: checker'], 'the reference checker: valid, complete, status valid'],
    ['a receipt that the set expects valid, and that reads corrected', withSet((s, item) => { item('pt-corrected-invoice').status = 'valid'; }), ['pt-corrected-invoice: checker'], 'the reference checker: do_not_rely, complete, status corrected (status: status_corrected)'],
    ['a named receipt that the set expects corrected, and that reads invalid', { ...withSet((s, item) => { item(NAMED[0]).status = 'corrected'; }), now: RUN_2, ...network(servedOf('run-2')) }, [`${NAMED[0]}: checker`, `${NAMED[1]}: checker`], 'the reference checker: do_not_rely, complete, status invalid (status: status_invalid)'],
    // the pair of the correction (OBT-CHK-5.4-01)
    ['a credit note whose receipt is no receipt: the pair cannot be read, on both sales', withAnswers((a) => { a.items['pt-credit-note'].receipt = 'not a receipt'; }),
      ['pt-corrected-invoice: preceding', 'pt-credit-note: checker', 'pt-credit-note: issuer', 'pt-credit-note: claims', 'pt-credit-note: preceding'], 'the receipt of pt-credit-note and the receipt of pt-corrected-invoice: no claims of both receipts were read'],
    ['a note that the set says corrects another sale', withSet((s, item) => { item('pt-credit-note').corrects = 'pt-standard-mainland'; }), ['pt-standard-mainland: preceding', 'pt-credit-note: preceding'], 'the receipt of pt-credit-note and the receipt of pt-standard-mainland: preceding_absent'],
  ];
  // Every row is run; what does not hold is shown for all of them at once.
  const wrongRows = [];
  for (const [title, over, want, detail] of rows) {
    const run = await first(over);
    const got = failed(run);
    const details = want.length === 0 ? '' : run.items.find((i) => i.id === want[0].split(': ')[0]).checks.filter((c) => !c.pass).map((c) => c.detail).join(' | ');
    const firstDetail = got.length === 0 || want.length === 0 || got[0] !== want[0] ? '' : detailOf(run, ...want[0].split(': '));
    if (JSON.stringify(got) !== JSON.stringify(want) || run.pass !== (want.length === 0) || (typeof detail === 'string' && firstDetail !== detail) || (detail instanceof RegExp && !detail.test(details))) {
      wrongRows.push(`${title}: ${got.join(', ') || 'no check fails'} [${details.slice(0, 300)}]`);
    }
  }
  assert.deepEqual(wrongRows, []);
  // Two plain receipts are not there: the runner names no receipt, and the run does not pass, each sale that is there aside.
  const few = await first(withSet((s) => { s.items = s.items.filter((i) => ['pt-corrected-invoice', 'pt-credit-note', 'pt-reduced-taxi', 'refused-type-384'].includes(i.id)); }));
  assert.deepEqual([failed(few), few.named, few.pass], [[], [], false]);
  // A sale whose answer is a refusal is not named: only two plain receipts are left, and they are the two.
  const left = ['pt-reduced-taxi', 'eu-goods-to-a-business'];
  const refusedFirst = await first(withAnswers((a) => { for (const id of RECEIPTS) if (!left.includes(id) && id !== 'pt-corrected-invoice' && id !== 'pt-credit-note') a.items[id] = { refused: { rule: 'OBT-RCP-4-02' } }; }));
  assert.deepEqual(refusedFirst.named, left);
  // A refusal for every sale: no sale that gets a receipt passes, and no receipt is named.
  const allRefused = await first(withAnswers((a) => { for (const id of RECEIPTS) a.items[id] = { refused: { rule: 'OBT-RCP-4-02' } }; }));
  assert.deepEqual([failed(allRefused), allRefused.named, allRefused.pass], [each('receipt'), [], false]);
  // The runner asks each address for the type that it is to serve: the receipt, then its time stamp by the SHA-256 of the JWT.
  const spy = spyOn(servedOf('run-1'));
  await first({ fetchAddress: spy.fetchAddress });
  assert.deepEqual(spy.calls, RECEIPTS.flatMap((id) => [[addressOf(id), 'application/dc+sd-jwt'], [`${addressOf(id)}/timestamp?for=${FIRST.items.find((i) => i.id === id).receipt_sha256}`, 'application/timestamp-reply']]));
  // A root of a time-stamp provider that no stamp of the answers ends at: every sale passes, and the run does not.
  const extraRoot = await first(withAnswers((a) => { a.timeStampAuthorities = [a.authority, ...a.timeStampAuthorities]; }));
  assert.deepEqual([failed(extraRoot), extraRoot.time_stamp_authorities.map((r) => r.stamps), extraRoot.pass], [[], [0, RECEIPTS.length], false]);
  assert.deepEqual(validateFirstRun(extraRoot, set), []);
});

test('the first run holds a receipt to what the sale decides: a member that the set states, and no other', async () => {
  const claims = async (change) => { const run = await first(withSet(change)); return run.items.flatMap((i) => i.checks.filter((c) => !c.pass && c.name === 'claims').map((c) => `${i.id}: ${c.detail}`)); };
  const says = (id, member, want, got) => `${id}: ${member}: the sale decides ${JSON.stringify(want)}, the receipt states ${JSON.stringify(got)}`;
  const rows = [
    ['another document type', (s, item) => { item('pt-reduced-taxi').document.type = '386'; }, [says('pt-reduced-taxi', 'document.type', '386', '380')]],
    ['another supply date', (s, item) => { item('pt-reduced-taxi').document.supply_date = '2026-12-02'; }, [says('pt-reduced-taxi', 'document.supply_date', '2026-12-02', '2026-12-01')]],
    ['another day of the payment on account', (s, item) => { item('pt-prepayment').document.chargeable_date = '2026-11-30'; }, [says('pt-prepayment', 'document.chargeable_date', '2026-11-30', '2026-12-01')]],
    ['a chargeable date that the set states, and the receipt does not', (s, item) => { item('pt-reduced-taxi').document.chargeable_date = '2026-11-30'; }, [says('pt-reduced-taxi', 'document.chargeable_date', '2026-11-30', null)]],
    ['another currency', (s, item) => { item('pt-reduced-taxi').document.currency = 'USD'; }, [says('pt-reduced-taxi', 'document.currency', 'USD', 'EUR')]],
    ['another net amount of an invoice', (s, item) => { item('pt-reduced-taxi').document.net = '100.01'; }, [says('pt-reduced-taxi', 'document.net', '100.01', '100.00')]],
    ['another VAT amount of an invoice', (s, item) => { item('pt-reduced-taxi').document.vat = '6.01'; }, [says('pt-reduced-taxi', 'document.vat', '6.01', '6.00')]],
    ['another gross amount of an invoice', (s, item) => { item('pt-reduced-taxi').document.gross = '106.01'; }, [says('pt-reduced-taxi', 'document.gross', '106.01', '106.00')]],
    ['an invoice with a minus in the set: the sign of an invoice is held', (s, item) => { item('pt-reduced-taxi').document.net = '-100.00'; }, [says('pt-reduced-taxi', 'document.net', '-100.00', '100.00')]],
    ['another size of the amounts of the credit note', (s, item) => { item('pt-credit-note').document.gross = '123.01'; item('pt-credit-note').decisions[0].vat = '23.01'; },
      [`${says('pt-credit-note', 'document.gross', '123.01', '123.00')}; ${says('pt-credit-note', 'decisions[0].vat', '23.01', '23.00').slice('pt-credit-note: '.length)}`]],
    ['another number of lines', (s, item) => { item('pt-reduced-taxi').document.line_count = 2; }, [says('pt-reduced-taxi', 'document.line_count', 2, 1)]],
    ['another country of delivery of the goods', (s, item) => { item('eu-goods-to-a-business').document.deliver_to_country = 'FR'; }, [says('eu-goods-to-a-business', 'document.deliver_to_country', 'FR', 'DE')]],
    ['a country of delivery that the set states, and the receipt does not', (s, item) => { item('pt-reduced-taxi').document.deliver_to_country = 'PT'; }, [says('pt-reduced-taxi', 'document.deliver_to_country', 'PT', null)]],
    ['another country of the seller', (s, item) => { item('pt-reduced-taxi').seller.country = 'ES'; }, [says('pt-reduced-taxi', 'seller.country', 'ES', 'PT')]],
    ['another country of the buyer', (s, item) => { item('eu-service-to-a-business').buyer.country = 'FR'; }, [says('eu-service-to-a-business', 'buyer.country', 'FR', 'DE')]],
    ['a VAT number of the buyer on the document, by the set', (s, item) => { item('pt-reduced-taxi').buyer.vat_id_on_document = true; }, [says('pt-reduced-taxi', 'buyer.vat_id_on_document', true, false)]],
    ['no VAT number of the seller on the document, by the set', (s, item) => { item('pt-reduced-taxi').seller.vat_id_on_document = false; }, [says('pt-reduced-taxi', 'seller.vat_id_on_document', false, true)]],
    ['the sale of category O with a word of the set on the seller\'s number', (s, item) => { item('outside-scope-us-business').seller.vat_id_on_document = false; }, [says('outside-scope-us-business', 'seller.vat_id_on_document', false, true)]],
    ['one decision more in the set', (s, item) => { const i = item('pt-reduced-taxi'); i.decisions.push(structuredClone(i.decisions[0])); }, ['pt-reduced-taxi: decisions: the sale has 2, the receipt has 1']],
    ['other lines of a decision', (s, item) => { item('pt-reduced-taxi').document.line_count = 3; item('pt-reduced-taxi').decisions[0].lines = [[1, 2]]; },
      [`${says('pt-reduced-taxi', 'document.line_count', 3, 1)}; ${says('pt-reduced-taxi', 'decisions[0].lines', [[1, 2]], [[1, 3]]).slice('pt-reduced-taxi: '.length)}`]],
    ['another net amount of a decision', (s, item) => { item('pt-reduced-taxi').decisions[0].net = '99.00'; }, [says('pt-reduced-taxi', 'decisions[0].net', '99.00', '100.00')]],
    ['another region of the place of the goods', (s, item) => { item('eu-goods-to-a-business').decisions[0].place_region = 'azores'; }, [says('eu-goods-to-a-business', 'decisions[0].place_of_supply.region', 'azores', 'mainland')]],
    ['another rate in the case', (s, item) => { item('pt-reduced-taxi').decisions[0].expect.rate = '13'; }, ['pt-reduced-taxi: decisions[0].rate: the case pt-017 expects "13", the receipt states "6"']],
    ['another category in the case', (s, item) => { item('pt-exempt-health').decisions[0].expect.vat_category = 'S'; }, ['pt-exempt-health: decisions[0].vat_category: the case pt-018 expects "S", the receipt states "E"']],
    ['another article of the Directive in the case', (s, item) => { item('eu-service-to-a-business').decisions[0].expect.eu_articles = ['47']; }, ['eu-service-to-a-business: decisions[0].law:eu:47: the case eu-core-001 expects "47", the receipt states ["44","196"]']],
    // What the set does not state is not held; forms of the same lines are one.
    ['the one line as a pair, and as two pairs that touch for a sale of two lines', (s, item) => { item('pt-reduced-taxi').decisions[0].lines = [[1, 1]]; }, []],
    ['no word of the set on a party\'s VAT number', (s) => { for (const i of s.items) if (i.expects === 'receipt') { delete i.seller.vat_id_on_document; delete i.buyer.vat_id_on_document; } }, []],
    ['no country of delivery and no region in the set', (s, item) => { delete item('eu-goods-to-a-business').document.deliver_to_country; delete item('eu-goods-to-a-business').decisions[0].place_region; }, []],
    ['no chargeable date in the set for the payment on account', (s, item) => { delete item('pt-prepayment').document.chargeable_date; }, []],
  ];
  const wrongRows = [];
  for (const [title, change, want] of rows) { const got = await claims(change); if (JSON.stringify(got) !== JSON.stringify(want)) wrongRows.push(`${title}: ${got.join(' || ') || 'no difference'}`); }
  assert.deepEqual(wrongRows, []);
});

test('the claims of a receipt against a sale, by hand: the sign of an amount, a period of one day, the lines in any form, two decisions', () => {
  const sale = (id) => structuredClone(set.items.find((i) => i.id === id));
  /** Claims that hold what a sale decides, written by hand: only what the runner reads. */
  const claimsOf = (item, sign = '') => ({
    document: { type: item.document.type, number: 'X 1', issue_date: '2027-03-01', supply_date: item.document.supply_date, currency: 'EUR', net: sign + item.document.net, vat: sign + item.document.vat, gross: sign + item.document.gross, line_count: item.document.line_count,
      ...(item.document.self_billed ? { self_billed: true } : {}), ...(item.document.chargeable_date ? { chargeable_date: item.document.chargeable_date } : {}), ...(item.document.deliver_to_country ? { deliver_to_country: item.document.deliver_to_country } : {}) },
    seller: { country: item.seller.country, vat_id_on_document: true }, buyer: { country: item.buyer.country, vat_id_on_document: item.buyer.vat_id_on_document },
    decisions: item.decisions.map((d) => ({ lines: d.lines, net: sign + d.net, vat: sign + d.vat, place_of_supply: { rule: 'general_service', ...d.expect.place_of_supply }, treatment: 'taxable', liability: { who: 'supplier' },
      vat_category: d.expect.vat_category, rate: d.expect.rate, basis: { rate: d.expect.basis_rate }, law: [...(d.expect.eu_articles ?? []).map((article) => ({ act: 'http://data.europa.eu/eli/dir/2006/112/oj', article })), ...(d.expect.national_law ?? [])] })),
  });
  const taxi = sale('pt-reduced-taxi');
  assert.deepEqual(claimDifferences(taxi, claimsOf(taxi)), []);
  // The sign: an invoice with minus amounts is another document; a credit note and a debit note are compared by the size.
  assert.deepEqual(claimDifferences(taxi, claimsOf(taxi, '-')).map((d) => d.split(':')[0]), ['document.net', 'document.vat', 'document.gross', 'decisions[0].net', 'decisions[0].vat']);
  const note = sale('pt-credit-note');
  assert.deepEqual([claimDifferences(note, claimsOf(note)), claimDifferences(note, claimsOf(note, '-'))], [[], []]);
  const debit = sale('pt-credit-note'); debit.document.type = '383';
  assert.deepEqual([claimDifferences(debit, claimsOf(debit)), claimDifferences(debit, claimsOf(debit, '-'))], [[], []]);
  // Self-billing: the receipt of a self-billed sale says so (OBT Part 3 OBT-RCP-5.3-23), and no other receipt does.
  const self = sale('pt-self-billed');
  assert.deepEqual(claimDifferences(self, claimsOf(self)), []);
  const unsaid = claimsOf(self); delete unsaid.document.self_billed;
  assert.deepEqual(claimDifferences(self, unsaid), ['document.self_billed: the sale decides true, the receipt states null']);
  const said = claimsOf(taxi); said.document.self_billed = true;
  assert.deepEqual(claimDifferences(taxi, said), ['document.self_billed: the sale decides null, the receipt states true']);
  const size = claimsOf(note, '-'); size.document.gross = '-123.01';
  assert.deepEqual(claimDifferences(note, size), ['document.gross: the sale decides "123.00", the receipt states "123.01"']);
  // The supply: its date, or a period of that one day (OBT Part 3 OBT-RCP-5.3-04); a longer period is another supply.
  const period = (start, end) => { const c = claimsOf(taxi); delete c.document.supply_date; c.document.supply_period = { start, end }; return c; };
  assert.deepEqual(claimDifferences(taxi, period('2026-12-01', '2026-12-01')), []);
  assert.deepEqual(claimDifferences(taxi, period('2026-12-01', '2026-12-02')), ['document.supply_date: the sale decides "2026-12-01", the receipt states null']);
  assert.deepEqual(claimDifferences(taxi, period('2026-11-30', '2026-11-30')), ['document.supply_date: the sale decides "2026-12-01", the receipt states "2026-11-30"']);
  const both = claimsOf(taxi); both.document.supply_period = { start: '2026-11-30', end: '2026-11-30' };
  assert.deepEqual(claimDifferences(taxi, both), []);
  // What the set does not state is not held: a chargeable date, a country of delivery, a VAT number of the seller, the number, the day of issue.
  const more = claimsOf(taxi); Object.assign(more.document, { chargeable_date: '2027-03-01', deliver_to_country: 'PT', number: 'another', issue_date: '2030-01-01', file_sha256: 'x' });
  assert.deepEqual(claimDifferences(taxi, more), []);
  // Two decisions and three lines: the lines in any form that says the same; a decision less; a decision in the other's place.
  const two = sale('pt-reduced-taxi');
  two.document.line_count = 3;
  two.decisions = [{ ...two.decisions[0], lines: [[1, 2]], net: '60.00', vat: '3.60' }, { ...structuredClone(two.decisions[0]), lines: [[3, 3]], net: '40.00', vat: '2.40' }];
  const twoClaims = (lines) => { const c = claimsOf(two); c.decisions[0].lines = lines[0]; c.decisions[1].lines = lines[1]; return c; };
  assert.deepEqual(claimDifferences(two, twoClaims([[[1, 2]], [[3, 3]]])), []);
  assert.deepEqual(claimDifferences(two, twoClaims([[[1, 1], [2, 2]], [[3, 3]]])), [], 'two pairs that touch are the one pair that holds both');
  assert.deepEqual(claimDifferences(two, twoClaims([[[1, 1]], [[3, 3]]])), ['decisions[0].lines: the sale decides [[1,2]], the receipt states [[1,1]]']);
  assert.deepEqual(claimDifferences(two, twoClaims([[[1, 1], [3, 3]], [[2, 2]]])).map((d) => d.split(':')[0]), ['decisions[0].lines', 'decisions[1].lines']);
  assert.deepEqual(claimDifferences(two, twoClaims(['all', [[3, 3]]])), ['decisions[0].lines: the sale decides [[1,2]], the receipt states [[1,3]]']);
  assert.deepEqual(claimDifferences(two, twoClaims(['first two', [[3, 3]]])), ['decisions[0].lines: the sale decides [[1,2]], the receipt states "first two"']);
  const swapped = twoClaims([[[1, 2]], [[3, 3]]]); swapped.decisions.reverse();
  assert.deepEqual(claimDifferences(two, swapped).map((d) => d.split(':')[0]), ['decisions[0].lines', 'decisions[0].net', 'decisions[0].vat', 'decisions[1].lines', 'decisions[1].net', 'decisions[1].vat']);
  const second = twoClaims([[[1, 2]], [[3, 3]]]); second.decisions[1].rate = '23';
  assert.deepEqual(claimDifferences(two, second), ['decisions[1].rate: the case pt-017 expects "6", the receipt states "23"']);
  assert.deepEqual(claimDifferences(two, { ...claimsOf(two), decisions: [claimsOf(two).decisions[0]] }), ['decisions: the sale has 2, the receipt has 1']);
  // Lines of a receipt that are no lines: shown as they are, never a throw.
  for (const lines of [[5], [[1]], [[1, 2, 3]], [['1', '2']], [[1, 2], [3]], [[1, 2], 'x'], [[1.5, 2]], [[1, 2.5]], 'x', null, 7, {}]) {
    const c = claimsOf(two); c.decisions[0].lines = lines;
    assert.deepEqual(claimDifferences(two, c), [`decisions[0].lines: the sale decides [[1,2]], the receipt states ${JSON.stringify(lines)}`], JSON.stringify(lines));
  }
  // Claims that are no claims: an answer, never a throw.
  for (const bad of [null, {}, { document: 7, seller: 'PT', buyer: [], decisions: 'none' }]) assert.ok(claimDifferences(taxi, bad).length > 5);
});

test('the engine of a receipt and where it is served, by hand', () => {
  const build = { engine: { id: 'example-vat', version: '1.4.0', data: 'd1' } };
  const engine = (over = {}) => ({ id: 'example-vat', version: '1.4.0', data: 'd1', decision_id: 'vd1', ...over });
  const listed = [{ engine: build.engine, level: 1 }];
  const claims = (...engines) => ({ decisions: engines.map((e) => ({ engine: e })) });
  assert.equal(engineProblem(claims(engine()), build, listed), null);
  assert.equal(engineProblem(claims(engine(), engine({ decision_id: 'vd2' })), build, listed), null);
  assert.equal(engineProblem(claims(engine()), build, [{ engine: build.engine, level: 2 }]), null);
  const NOT_NAMED = (n) => `decisions[${n}] does not name the engine of the build (example-vat 1.4.0, d1)`;
  for (const other of [engine({ id: 'another' }), engine({ version: '1.4.1' }), engine({ data: 'd2' }), null, 'example-vat', { id: 'example-vat' }]) {
    assert.equal(engineProblem(claims(other), build, listed), NOT_NAMED(0));
    assert.equal(engineProblem(claims(engine(), other), build, listed), NOT_NAMED(1), 'every decision names the engine, not the first one only');
  }
  assert.equal(engineProblem({ decisions: [null] }, build, listed), NOT_NAMED(0));
  for (const none of [{}, null, { decisions: [] }, { decisions: 'x' }]) assert.equal(engineProblem(none, build, listed), 'the receipt has no decision that names an engine');
  for (const list of [undefined, null, {}]) assert.equal(engineProblem(claims(engine()), build, list), 'no list of tested engines was given to the runner');
  const NOT_LISTED = 'the list of tested engines does not hold the engine of the build at Level 1 or above';
  for (const list of [[], [null], [{ engine: build.engine, level: 0 }], [{ engine: build.engine, level: 1.5 }], [{ engine: build.engine }], [{ engine: { ...build.engine, id: 'another' }, level: 1 }],
    [{ engine: { ...build.engine, version: '2' }, level: 1 }], [{ engine: { ...build.engine, data: 'd2' }, level: 1 }]]) assert.equal(engineProblem(claims(engine()), build, list), NOT_LISTED);
  // OBT-CHK-7.5-02: the address of the receipt and its status list are on the issuer's own domain, the origin of `iss`.
  const at = (iss, address, list) => ({ iss, document: { address }, status: { status_list: { idx: 1, uri: list } } });
  assert.equal(domainProblem(at('https://issuer.example', 'https://issuer.example/obt/r/a', 'https://issuer.example/obt/status/1')), null);
  assert.equal(domainProblem(at('https://issuer.example/', 'https://issuer.example:443/r/a', 'https://ISSUER.example/s/1')), null);
  assert.equal(domainProblem(at('https://issuer.example', 'https://receipts.issuer.example/r/a', 'https://issuer.example/s/1')), 'the issuer is at https://issuer.example; the address of the receipt is at https://receipts.issuer.example, its status list at https://issuer.example');
  assert.equal(domainProblem(at('https://issuer.example', 'https://issuer.example/r/a', 'https://lists.example/s/1')), 'the issuer is at https://issuer.example; the address of the receipt is at https://issuer.example, its status list at https://lists.example');
  assert.equal(domainProblem(at('https://issuer.example', 'http://issuer.example/r/a', 'https://issuer.example/s/1')), 'the issuer is at https://issuer.example; the address of the receipt is at http://issuer.example, its status list at https://issuer.example');
  for (const bad of [null, {}, at('issuer', 'x', 'y'), at(7, null, undefined), { iss: 'https://issuer.example' }]) assert.match(domainProblem(bad), /^the issuer is at /);
});

test('the runs refuse a wrong argument with a TypeError in their own words', async () => {
  const wrong = async (call, words) => assert.rejects(call, (e) => e instanceof TypeError && e.message === words, words);
  for (const [name, run] of [['runFirst', (o) => first(o)], ['runSecond', (o) => second(FIRST, o)]]) {
    for (const bad of [null, {}, { ...set, items: 7 }, { ...set, sha256: undefined }, { ...set, governing_state: undefined }]) await wrong(() => run({ set: bad }), `${name}: set is a test set, as loadTestSet gives it`);
    for (const bad of [null, {}, { ...loaded(), items: [] }, { ...loaded(), authority: 'x' }, { ...loaded(), timeStampAuthorities: null }, { ...loaded(), timeStampAuthorities: [] }, { ...loaded(), timeStampAuthorities: ['x'] }, { ...loaded(), timeStampAuthorities: [loaded().authority, 'x'] },
      { ...loaded(), issuer: null }, { ...loaded(), issuer: { name: 'x' } }, { ...loaded(), issuer: { name: '', organization_identifier: 'x' } }, { ...loaded(), build: null }, { ...loaded(), build: {} }]) {
      await wrong(() => run({ answers: bad }), `${name}: answers are the answers of an issuer, as loadAnswers gives them`);
    }
    await wrong(() => run({ answers: { ...loaded(), set: { version: set.version, sha256: '0'.repeat(64) } } }), `${name}: the answers are for another set`);
    for (const bad of [null, '2027-01-14', new Date('x')]) await wrong(() => run({ now: bad }), `${name}: now is a Date`);
    for (const bad of [null, 'bytes', [1, 2]]) await wrong(() => run({ typeMetadata: bad }), `${name}: typeMetadata is the bytes of the receipt's type metadata file`);
  }
  await wrong(() => second(FIRST, { now: RUN_1 }), 'runSecond: now is after the first run');
  await wrong(() => second(FIRST, { now: new Date(RUN_1.getTime() - 1) }), 'runSecond: now is after the first run');
  // An issuer whose name or identifier no issuer list takes: the run says so, in the words of the reference checker's reader of lists.
  await assert.rejects(() => first(withAnswers((a) => { a.issuer = { ...a.issuer, name: 'a\tb' }; })), (e) => e instanceof Error && !(e instanceof TypeError)
    && /^the test issuer list is refused \(bad_list, 4-0\d\): .*\. The issuer's name, its organization identifier or its test authority's certificate is not one that an issuer list takes$/.test(e.message));
  // A text of outside that a report cannot hold (half a pair, a noncharacter) is made plain in a detail.
  const odd = await first({ fetchAddress: async () => { throw new Error('no \ud800 network￾'); } });
  assert.equal(detailOf(odd, 'pt-reduced-taxi', 'served'), 'the address cannot be read: no � network?');
});

// ---------------------------------------------------------------- the answers folder
const rawAnswers = () => JSON.parse(readFileSync(join(EXAMPLE, 'run-1', ANSWERS_FILE), 'utf8'));
/** A copy of the example answers in a new folder. */
/**
 * The one folder of this file's tests in the temp folder of the machine: each copy of the answers is a new folder in
 * it, and it is removed when the tests of this file end. So a run leaves nothing behind (one case writes 32 MiB).
 */
const WORK = mkdtempSync(join(tmpdir(), 'obt-issuer-test-answers-'));
after(() => rmSync(WORK, { recursive: true, force: true }));
const copyOfAnswers = () => { const dir = mkdtempSync(join(WORK, 'copy-')); cpSync(join(EXAMPLE, 'run-1'), join(dir, 'answers'), { recursive: true }); return join(dir, 'answers'); };
const refusalOf = (folder) => { try { loadAnswers(folder, set); } catch (e) { assert.ok(e instanceof Error && e.constructor === Error, String(e)); return e.message; } return assert.fail('the answers were read'); };

test('the answers: the example has its form; a file that has not is refused, each fault by its own words', () => {
  assert.deepEqual([ANSWERS_FORMAT, ANSWERS_FILE, MAX_TIME_STAMP_AUTHORITIES], ['obt-issuer-test-answers/v0', 'answers.json', 8]);
  assert.deepEqual(validateAnswers(rawAnswers(), set), []);
  const a = loaded();
  assert.deepEqual([a.format, a.issuer, a.set], [ANSWERS_FORMAT, example.issuer, { version: set.version, sha256: set.sha256 }]);
  assert.deepEqual(Object.keys(a.items), set.items.map((i) => i.id));
  assert.ok(a.authority instanceof Uint8Array && !Buffer.isBuffer(a.authority) && a.timeStampAuthorities.length === 1 && a.timeStampAuthorities[0] instanceof Uint8Array);
  const taxi = a.items['pt-reduced-taxi'];
  assert.deepEqual([taxi.documentFile, taxi.document instanceof Uint8Array, taxi.timeStamp instanceof Uint8Array, typeof taxi.receipt, taxi.receipt.endsWith('\n')], ['documents/pt-reduced-taxi.pdf', true, true, 'string', false]);
  assert.deepEqual(a.items['refused-type-384'], { refused: { rule: 'Part 3 clause 1' } });
  // The example issuer's own document: its own number, its own day of issue, the address of its receipt. Never the set's instance.
  const document = Buffer.from(taxi.document).toString('utf8');
  assert.match(document, /^%PDF-1\.7\n% OBT issuer test: an example document of the example issuer \(not a real invoice\)\n% sale of the test set: pt-reduced-taxi\n% number: FT 2027\/5\n% date of issue: 2027-01-14\n% receipt: https:\/\/issuer\.example\/obt\/r\/[A-Za-z0-9]{22}\n%%EOF\n$/);
  assert.ok(document.includes(addressOf('pt-reduced-taxi')));

  const TOP = 'an answers file has format, issuer, build, test_authority, seal_policies, time_stamp_authorities, standby, set and items';
  const POLICIES = 'seal_policies: 1 to 8 certificate policy OIDs of the test authority\'s seal certificates, in dotted decimal, each once, and never anyPolicy';
  const FILES = 'the files document, receipt and time_stamp, or refused with its rule';
  const STANDBY = 'standby: 1 to 8 files, each once: the standby certificate of each seal that signs the issuer\'s status lists, as the OBT host takes it';
  const broken = [
    ['null', () => null, [TOP]], ['a list', () => [], [TOP]], ['one member more', (x) => { x.note = 'x'; }, [TOP]], ['no build', (x) => { delete x.build; }, [TOP]],
    ['another format', (x) => { x.format = 'obt-issuer-test-answers/v1'; }, ['format is obt-issuer-test-answers/v0']],
    ['an issuer with no name', (x) => { x.issuer.name = ''; }, ['issuer: its name and its organization_identifier']],
    ['an issuer with no identifier', (x) => { delete x.issuer.organization_identifier; }, ['issuer: its name and its organization_identifier']],
    ['an issuer with one member more', (x) => { x.issuer.country = 'PT'; }, ['issuer: its name and its organization_identifier']],
    ['an issuer with its identifier under another name', (x) => { x.issuer = { name: x.issuer.name, id: x.issuer.organization_identifier }; }, ['issuer: its name and its organization_identifier']],
    ['a good and a bad name of a time-stamp authority', (x) => { x.time_stamp_authorities.push('a b.der'); }, ['time_stamp_authorities: 1 to 8 files, each once']],
    ['a build with no data', (x) => { x.build.engine.data = ''; }, ['build: the engine that the receipts name (id, version, data)']],
    ['a build with the id of a decision', (x) => { x.build.engine.decision_id = 'vd1'; }, ['build: the engine that the receipts name (id, version, data)']],
    ['a build with one member more', (x) => { x.build.level = 1; }, ['build: the engine that the receipts name (id, version, data)']],
    ...[['no seal policies', (x) => { delete x.seal_policies; }, [TOP]]],
    ...[[], Array.from({ length: 9 }, (_, n) => `2.999.${n + 1}`), ['2.999.1', '2.999.1'], ['2.5.29.32.0'], ['2.999.01'], ['3.1'], ['2'], [2.999], '2.999.1', null].map((value) => [`seal policies ${JSON.stringify(value)}`, (x) => { x.seal_policies = value; }, [POLICIES]]),
    ['a test authority outside the folder', (x) => { x.test_authority = '../authority.der'; }, ['test_authority is the file of the certificate of the test authority']],
    ['a test authority at the root', (x) => { x.test_authority = '/etc/authority.der'; }, ['test_authority is the file of the certificate of the test authority']],
    ['a test authority with a part that starts with a dot', (x) => { x.test_authority = 'a/.hidden'; }, ['test_authority is the file of the certificate of the test authority']],
    ['a test authority with a name of 201 letters', (x) => { x.test_authority = 'a'.repeat(201); }, ['test_authority is the file of the certificate of the test authority']],
    ['no time-stamp authority', (x) => { x.time_stamp_authorities = []; }, ['time_stamp_authorities: 1 to 8 files, each once']],
    ['nine time-stamp authorities', (x) => { x.time_stamp_authorities = Array.from({ length: 9 }, (_, n) => `tsa-${n}.der`); }, ['time_stamp_authorities: 1 to 8 files, each once']],
    ['a time-stamp authority twice', (x) => { x.time_stamp_authorities.push(x.time_stamp_authorities[0]); }, ['time_stamp_authorities: 1 to 8 files, each once']],
    ['a time-stamp authority twice, the second in capital letters', (x) => { x.time_stamp_authorities.push(x.time_stamp_authorities[0].toUpperCase()); }, ['time_stamp_authorities: 1 to 8 files, each once']],
    ['an issuer with a space before its name', (x) => { x.issuer.name = ` ${x.issuer.name}`; }, ['issuer: its name and its organization_identifier']],
    ['a set with a SHA-256 of 65 digits', (x) => { x.set.sha256 += '0'; }, ['set: the version of the test set and the SHA-256 of its file']],
    ['a time-stamp authority with a bad name', (x) => { x.time_stamp_authorities = ['a b.der']; }, ['time_stamp_authorities: 1 to 8 files, each once']],
    ['time-stamp authorities that are no list', (x) => { x.time_stamp_authorities = 'time-stamp-authority.der'; }, ['time_stamp_authorities: 1 to 8 files, each once']],
    ['a set with no version', (x) => { x.set.version = ''; }, ['set: the version of the test set and the SHA-256 of its file']],
    ['a set with a SHA-256 in capital letters', (x) => { x.set.sha256 = x.set.sha256.toUpperCase(); }, ['set: the version of the test set and the SHA-256 of its file']],
    ['answers for another version of the set', (x) => { x.set.version = '0.2'; }, [`set: the answers are for the set 0.2 (SHA-256 ${set.sha256}); the set in hand is 0.1 (SHA-256 ${set.sha256})`]],
    ['answers for another file of the set', (x) => { x.set.sha256 = '0'.repeat(64); }, [`set: the answers are for the set 0.1 (SHA-256 ${'0'.repeat(64)}); the set in hand is 0.1 (SHA-256 ${set.sha256})`]],
    ['items that are a list', (x) => { x.items = []; }, ['items: one answer for each sale of the set, by its id']],
    ['no answer for a sale', (x) => { delete x.items['pt-reduced-taxi']; }, ['items: no answer for the sale pt-reduced-taxi']],
    ['an answer for a sale that the set does not have', (x) => { x.items['pt-other'] = x.items['pt-reduced-taxi']; }, ['items: an answer for a sale that the set does not have']],
    ['an answer with no time stamp', (x) => { delete x.items['pt-reduced-taxi'].time_stamp; }, [`items.pt-reduced-taxi: ${FILES}`]],
    ['an answer with a receipt outside the folder', (x) => { x.items['pt-reduced-taxi'].receipt = 'receipts/../../x.sd-jwt'; }, [`items.pt-reduced-taxi: ${FILES}`]],
    ['an answer with a document that is a number', (x) => { x.items['pt-reduced-taxi'].document = 7; }, [`items.pt-reduced-taxi: ${FILES}`]],
    ['an answer that is a receipt and a refusal', (x) => { x.items['pt-reduced-taxi'].refused = { rule: 'OBT-RCP-4-02' }; }, [`items.pt-reduced-taxi: ${FILES}`]],
    ['a refusal with no rule', (x) => { x.items['refused-type-384'].refused = {}; }, [`items.refused-type-384: ${FILES}`]],
    ['a refusal with an empty rule', (x) => { x.items['refused-type-384'].refused.rule = ''; }, [`items.refused-type-384: ${FILES}`]],
    ['a refusal with a reason beside its rule', (x) => { x.items['refused-type-384'].refused.reason = 'x'; }, [`items.refused-type-384: ${FILES}`]],
    ['an answer that is null', (x) => { x.items['pt-reduced-taxi'] = null; }, [`items.pt-reduced-taxi: ${FILES}`]],
    // OBT-CHK-7.5-09: the standby files, 1 to 8, each once.
    ['no standby file', (x) => { delete x.standby; }, [TOP]],
    ...[[], Array.from({ length: 9 }, (_, n) => `standby-${n}.json`), ['standby.json', 'standby.json'], ['standby.json', 'STANDBY.json'], ['a b.json'], ['../standby.json'], ['/standby.json'], ['.standby.json'], [7], 'standby.json', null]
      .map((value) => [`standby ${JSON.stringify(value)}`, (x) => { x.standby = value; }, [STANDBY]]),
  ];
  for (const [title, change, want] of broken) { const x = rawAnswers(); const out = change(x); assert.deepEqual(validateAnswers(out === undefined ? x : out, set), want, title); }
  // A refusal of a sale that gets a receipt, and a receipt for one that gets none, have the form of answers: the run says that they are wrong.
  const swapped = rawAnswers();
  [swapped.items['pt-reduced-taxi'], swapped.items['refused-type-384']] = [swapped.items['refused-type-384'], swapped.items['pt-reduced-taxi']];
  assert.deepEqual(validateAnswers(swapped, set), []);
});

test('loadAnswers reads a copy of the example; it refuses what it cannot read, a link, an empty file, and a file that is not I-JSON', () => {
  const wrong = (call, words) => assert.throws(call, (e) => e instanceof TypeError && e.message === words, words);
  for (const bad of [null, 7, '', new URL('file:///x')]) wrong(() => loadAnswers(bad, set), 'loadAnswers: folder is the path of the answers folder, a text');
  for (const bad of [null, {}, { items: [] }, { items: [], sha256: 7 }]) wrong(() => loadAnswers(join(EXAMPLE, 'run-1'), bad), 'loadAnswers: set is a test set, as loadTestSet gives it');
  const folder = copyOfAnswers();
  assert.deepEqual(loadAnswers(folder, set), loaded());
  assert.equal(refusalOf(join(folder, 'none')), 'answers.json: the answers folder cannot be read (ENOENT)');
  const edit = (change) => { const f = copyOfAnswers(); const x = JSON.parse(readFileSync(join(f, ANSWERS_FILE), 'utf8')); change(x, f); writeFileSync(join(f, ANSWERS_FILE), JSON.stringify(x)); return f; };
  const text = readFileSync(join(folder, ANSWERS_FILE), 'utf8');
  const withText = (t) => { const f = copyOfAnswers(); writeFileSync(join(f, ANSWERS_FILE), t); return f; };
  assert.equal(refusalOf(withText('{')), 'answers.json is not JSON');
  assert.equal(refusalOf(withText(Buffer.concat([Buffer.from(text.slice(0, 20)), Buffer.from([0xff]), Buffer.from(text.slice(20))]))), 'answers.json is not UTF-8');
  assert.equal(refusalOf(withText(text.replace('"format":', '"format": "x", "format":'))), 'answers.json: the member "format" is written twice in one object');
  assert.equal(refusalOf(withText(text.replace('(not real)', '(not real\\ufffe)'))), 'answers.json: issuer.name holds a noncharacter (not I-JSON, RFC 7493 clause 2.1)');
  assert.equal(refusalOf(withText(text.replace('"format":', '"format\\ufffe":'))), 'answers.json: a member name holds a noncharacter (not I-JSON, RFC 7493 clause 2.1)');
  assert.equal(refusalOf(withText(text.replace('"name":', '"name\\ufffe":'))), 'answers.json: a member name of issuer holds a noncharacter (not I-JSON, RFC 7493 clause 2.1)');
  assert.equal(refusalOf(edit((x) => { x.format = 'x'; x.issuer.name = ''; })), 'answers.json: format is obt-issuer-test-answers/v0; issuer: its name and its organization_identifier');
  const gone = copyOfAnswers(); unlinkSync(join(gone, ANSWERS_FILE));
  assert.equal(refusalOf(gone), 'answers.json: answers.json cannot be read (ENOENT)');
  // The files that the answers name.
  const missing = copyOfAnswers(); unlinkSync(join(missing, 'receipts/pt-reduced-taxi.tsr'));
  assert.equal(refusalOf(missing), 'receipts/pt-reduced-taxi.tsr cannot be read (ENOENT)');
  const empty = copyOfAnswers(); writeFileSync(join(empty, 'documents/pt-reduced-taxi.pdf'), '');
  assert.equal(refusalOf(empty), 'documents/pt-reduced-taxi.pdf is empty');
  const linked = copyOfAnswers(); writeFileSync(join(dirname(linked), 'outside.der'), readFileSync(join(linked, 'authority.der'))); unlinkSync(join(linked, 'authority.der')); symlinkSync(join(dirname(linked), 'outside.der'), join(linked, 'authority.der'));
  assert.equal(refusalOf(linked), 'authority.der is reached through a link; a file of the answers is a plain file under the answers folder');
  const inside = copyOfAnswers(); unlinkSync(join(inside, 'receipts/pt-reduced-taxi.sd-jwt')); symlinkSync(join(inside, 'receipts/pt-exempt-health.sd-jwt'), join(inside, 'receipts/pt-reduced-taxi.sd-jwt'));
  assert.equal(refusalOf(inside), 'receipts/pt-reduced-taxi.sd-jwt is reached through a link; a file of the answers is a plain file under the answers folder');
  const folderAsFile = copyOfAnswers(); unlinkSync(join(folderAsFile, 'time-stamp-authority.der')); mkdirSync(join(folderAsFile, 'time-stamp-authority.der'));
  assert.equal(refusalOf(folderAsFile), 'time-stamp-authority.der cannot be read (EISDIR)');
  const noText = copyOfAnswers(); writeFileSync(join(noText, 'receipts/pt-reduced-taxi.sd-jwt'), Buffer.from([0xff, 0xfe]));
  assert.equal(refusalOf(noText), 'receipts/pt-reduced-taxi.sd-jwt is not an SD-JWT as a text');
  // OBT-CHK-7.5-09: a standby file is read as a text, as the host takes the body of an upload; a byte order mark stays in it.
  const noStandby = copyOfAnswers(); unlinkSync(join(noStandby, 'standby.json'));
  assert.equal(refusalOf(noStandby), 'standby.json cannot be read (ENOENT)');
  const standbyNoText = copyOfAnswers(); writeFileSync(join(standbyNoText, 'standby.json'), Buffer.from([0x5b, 0xff, 0x5d]));
  assert.equal(refusalOf(standbyNoText), 'standby.json is not UTF-8');
  const standbyText = readFileSync(join(EXAMPLE, 'run-1/standby.json'), 'utf8');
  const withMark = copyOfAnswers(); writeFileSync(join(withMark, 'standby.json'), `\ufeff${standbyText}`);
  assert.deepEqual(loadAnswers(withMark, set).standby, [{ file: 'standby.json', body: `\ufeff${standbyText}` }]);
  assert.deepEqual(loaded().standby, [{ file: 'standby.json', body: standbyText }]);
  for (const receipt of ['a.b', 'a.b.c d', 'a.b.c\n\n', ' a.b.c', '\ufeffa.b.c', 'a.b.c~x y~']) { const f = copyOfAnswers(); writeFileSync(join(f, 'receipts/pt-reduced-taxi.sd-jwt'), receipt); assert.equal(refusalOf(f), 'receipts/pt-reduced-taxi.sd-jwt is not an SD-JWT as a text'); }
  // A file that is too large is refused before it is read; a file of the largest size is read.
  const large = copyOfAnswers(); writeFileSync(join(large, 'documents/pt-reduced-taxi.pdf'), Buffer.alloc(api.MAX_ANSWER_FILE_BYTES + 1));
  assert.equal(refusalOf(large), `documents/pt-reduced-taxi.pdf is larger than ${16 * 1024 * 1024} bytes`);
  writeFileSync(join(large, 'documents/pt-reduced-taxi.pdf'), Buffer.alloc(api.MAX_ANSWER_FILE_BYTES, 1));
  assert.equal(loadAnswers(large, set).items['pt-reduced-taxi'].document.length, 16 * 1024 * 1024);
  // A byte order mark before the answers: not JSON.
  assert.equal(refusalOf(withText(`\ufeff${text}`)), 'answers.json is not JSON');
  // One line end after a receipt is the file's (a line feed, or a carriage return and a line feed); the folder may be reached through a link.
  for (const end of ['\n', '\r\n']) {
    const lineEnd = copyOfAnswers(); writeFileSync(join(lineEnd, 'receipts/pt-reduced-taxi.sd-jwt'), `${loaded().items['pt-reduced-taxi'].receipt}${end}`);
    assert.equal(loadAnswers(lineEnd, set).items['pt-reduced-taxi'].receipt, loaded().items['pt-reduced-taxi'].receipt);
  }
  symlinkSync(folder, join(dirname(folder), 'link'));
  assert.deepEqual(loadAnswers(join(dirname(folder), 'link'), set), loaded());
});

// ---------------------------------------------------------------- the test issuer list
test('the standby check (7.5-09): each seal that signs a status list that the first run read has a standby certificate that the OBT host would keep', async () => {
  const KEEPS = 'the OBT host would keep it (Part 3 OBT-RCP-9.6-08)';
  const KEY = 'the test issuer list names the test standby key, whose certificate ends at 2036-12-31T23:59:59Z';
  const SEALS_OK = 'each seal that signs a status list that the first run read has a standby certificate that the host would keep (1)';
  const SEALS_NONE = '1 of the 1 seals that sign a status list that the first run read have no standby certificate that the host would keep (Part 3 OBT-RCP-9.6-01)';
  const NO_BODY = 'is no body of an upload of a standby certificate: a JSON array of the standby certificate, then the seal and its chain, in base64 DER (Part 3 OBT-RCP-9.6-08)';
  const checksOf = (run) => run.standby.checks.map((c) => [c.name, c.pass, c.detail]);
  // The example: one seal signs the status list, and its standby certificate is one that the host keeps.
  assert.deepEqual([FIRST.standby.pass, checksOf(FIRST)], [true, [['key', true, KEY], ['upload', true, `standby.json: ${KEEPS}`], ['seals', true, SEALS_OK]]]);
  assert.deepEqual(Object.keys(FIRST.standby), ['pass', 'checks']);
  // An answers folder with other standby files: the example's own files that are no answers, or a body written here.
  const GOOD = readFileSync(join(EXAMPLE, 'run-1/standby.json'), 'utf8');
  const OF_OTHER_SEAL = readFileSync(join(EXAMPLE, 'standby-of-another-seal.json'), 'utf8');
  const OF_OTHER_KEY = readFileSync(join(EXAMPLE, 'standby-of-another-key.json'), 'utf8');
  const OF_OTHER_ISSUER = readFileSync(join(EXAMPLE, 'standby-of-another-issuer.json'), 'utf8');
  const withStandby = (files) => {
    const f = copyOfAnswers();
    for (const [name, body] of Object.entries(files)) writeFileSync(join(f, name), body);
    const x = JSON.parse(readFileSync(join(f, ANSWERS_FILE), 'utf8'));
    x.standby = Object.keys(files);
    writeFileSync(join(f, ANSWERS_FILE), JSON.stringify(x));
    return loadAnswers(f, set);
  };
  const runWith = (files, over = {}) => first({ answers: withStandby(files), ...over });
  // A standby certificate of another seal of the issuer: the host keeps it, but the seal of the list has none. The
  // sales all pass, and the run does not.
  const otherSeal = await runWith({ 'other-seal.json': OF_OTHER_SEAL });
  assert.deepEqual(checksOf(otherSeal), [['key', true, KEY], ['upload', true, `other-seal.json: ${KEEPS}`], ['seals', false, SEALS_NONE]]);
  assert.deepEqual([otherSeal.items.every((i) => i.pass), otherSeal.standby.pass, otherSeal.pass], [true, false, false]);
  assert.deepEqual(validateFirstRun(otherSeal, set), []);
  // Beside the right one, a standby certificate of a seal that signs no list that the run read does no harm.
  const both = await runWith({ 'standby.json': GOOD, 'other-seal.json': OF_OTHER_SEAL });
  assert.deepEqual([both.pass, checksOf(both)], [true, [['key', true, KEY], ['upload', true, `standby.json: ${KEEPS}`], ['upload', true, `other-seal.json: ${KEEPS}`], ['seals', true, SEALS_OK]]]);
  // A run that reads lists of two seals of the issuer (the list of the first run, signed by each in turn): each seal
  // needs its own file.
  let reads = 0;
  const twoSeals = { fetchStatusList: async (url) => {
    if (url !== LISTS.address) throw new Error(`not served: ${url}`);
    reads += 1;
    return LISTS.lists[reads % 2 === 0 ? 'run-1-another-seal' : 'run-1'];
  } };
  const oneOfTwo = await runWith({ 'standby.json': GOOD }, twoSeals);
  assert.ok(reads >= 2);
  assert.deepEqual([oneOfTwo.items.every((i) => i.pass), checksOf(oneOfTwo)[2], oneOfTwo.pass], [true, ['seals', false, '1 of the 2 seals that sign a status list that the first run read have no standby certificate that the host would keep (Part 3 OBT-RCP-9.6-01)'], false]);
  const twoOfTwo = await runWith({ 'standby.json': GOOD, 'other-seal.json': OF_OTHER_SEAL }, twoSeals);
  assert.deepEqual([twoOfTwo.pass, checksOf(twoOfTwo)[3]], [true, ['seals', true, 'each seal that signs a status list that the first run read has a standby certificate that the host would keep (2)']]);
  // A standby certificate of a seal of another issuer, under the same authority: the host takes a file only for the
  // issuer of the answers, never for the issuer that the file's seal names.
  const otherIssuer = await runWith({ 'standby.json': GOOD, 'other-issuer.json': OF_OTHER_ISSUER });
  assert.deepEqual([checksOf(otherIssuer)[2][0], checksOf(otherIssuer)[2][1], checksOf(otherIssuer)[3], otherIssuer.pass], ['upload', false, ['seals', true, SEALS_OK], false]);
  assert.match(checksOf(otherIssuer)[2][2], /^other-issuer\.json: the OBT host would refuse it \(4\d\d [a-z_]+\): /);
  // A standby certificate for another key than the test list names, signed by the right seal: the host refuses it.
  const otherKey = await runWith({ 'other-key.json': OF_OTHER_KEY });
  assert.deepEqual(checksOf(otherKey), [['key', true, KEY], ['upload', false, 'other-key.json: the OBT host would refuse it (422 other_standby_key): the standby certificate holds another key than the one the issuer list in hand names as the standby key (OBT-RCP-9.6-08)'], ['seals', false, SEALS_NONE]]);
  assert.equal(otherKey.pass, false);
  // A standby certificate with one byte changed: its signature does not verify.
  const good = JSON.parse(GOOD);
  const changed = Buffer.from(good[0], 'base64');
  changed[changed.length - 1] ^= 1;
  const flipped = await runWith({ 'standby.json': JSON.stringify([changed.toString('base64'), ...good.slice(1)]) });
  assert.deepEqual(checksOf(flipped)[1], ['upload', false, 'standby.json: the OBT host would refuse it (422 not_a_standby_certificate): the standby certificate is not signed by the seal that follows it (OBT-RCP-9.6-01)']);
  assert.deepEqual([flipped.standby.pass, flipped.pass], [false, false]);
  // A body whose seal cannot be read: the runner's own words, before it asks the host.
  assert.deepEqual(checksOf(await runWith({ 'b.json': JSON.stringify([good[0], 'AAAA']) })), [['key', true, KEY], ['upload', false, 'b.json: its second certificate, the seal, is no certificate that can be read (Part 3 OBT-RCP-9.6-08)'], ['seals', false, SEALS_NONE]]);
  // A body that is not one of an upload: said in the runner's own words, and the seal then has none.
  for (const body of ['x', '{}', '[]', JSON.stringify([good[0]]), JSON.stringify([good[0], '']), JSON.stringify([good[0], 7]), `${GOOD}x`]) {
    const bad = await runWith({ 'b.json': body });
    assert.deepEqual(checksOf(bad), [['key', true, KEY], ['upload', false, `b.json ${NO_BODY}`], ['seals', false, SEALS_NONE]], body);
  }
  // A byte order mark before the body: the host reads the bytes that it gets, so it is no body of an upload.
  assert.deepEqual(checksOf(await runWith({ 'b.json': `﻿${GOOD}` }))[1], ['upload', false, `b.json ${NO_BODY}`]);
  // The seal is the first certificate of the list's x5c, also when a chain follows it (that list does not verify,
  // so the sales do not pass; the standby check reads the seal that the list names).
  const token = LISTS.lists['run-1'];
  const header = JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8'));
  const withX5c = (x5c) => [Buffer.from(JSON.stringify({ ...header, x5c })).toString('base64url'), ...token.split('.').slice(1)].join('.');
  const listOf = (list) => network({ ...structuredClone(SERVED), [LISTS.address]: { type: LISTS.type, base64: Buffer.from(list).toString('base64') } });
  const authority = Buffer.from(loaded().authority).toString('base64');
  const sealThenChain = await first(listOf(withX5c([header.x5c[0], authority])));
  assert.deepEqual([sealThenChain.standby.pass, sealThenChain.pass], [true, false]);
  const chainThenSeal = await first(listOf(withX5c([authority, header.x5c[0]])));
  assert.deepEqual([checksOf(chainThenSeal)[2], chainThenSeal.pass], [['seals', false, SEALS_NONE], false]);
  // A run that read no status list has no seal to hold a standby certificate to: it does not pass.
  const noList = await first({ fetchStatusList: async () => { throw new Error('not served'); } });
  assert.deepEqual(checksOf(noList)[2], ['seals', false, 'the first run read no status list of the issuer: no seal to hold a standby certificate to']);
  assert.equal(noList.pass, false);
  // The test standby key ends with the last second of its certificate (TEST_STANDBY_KEY_ENDS starts it): a first run
  // after it fails its standby check with that reason, and reads no standby file.
  assert.equal(TEST_STANDBY_KEY_ENDS.toISOString(), '2036-12-31T23:59:59.000Z');
  assert.equal(new X509Certificate(Buffer.from(TEST_STANDBY_KEY)).validToDate.getTime(), TEST_STANDBY_KEY_ENDS.getTime());
  const atEnd = await first({ now: new Date(TEST_STANDBY_KEY_ENDS.getTime() + 999) });
  assert.deepEqual(checksOf(atEnd)[0], ['key', true, KEY]);
  const after = await first({ now: new Date(TEST_STANDBY_KEY_ENDS.getTime() + 1000) });
  assert.deepEqual([after.standby.pass, checksOf(after), after.pass], [false, [['key', false, 'this version of the package can no longer run the test: the certificate of its test standby key ended at 2036-12-31T23:59:59Z. Run the test with a newer version, which names another key']], false]);
  assert.deepEqual(validateFirstRun(after, set).filter((p) => p.startsWith('standby')), []);
  // The exported key and end are copies: a caller that changes them changes neither the runner nor the test list.
  const end = TEST_STANDBY_KEY_ENDS.getTime();
  TEST_STANDBY_KEY_ENDS.setTime(0);
  TEST_STANDBY_KEY[TEST_STANDBY_KEY.length - 1] ^= 1;
  try {
    const run = await first();
    assert.deepEqual([run.pass, checksOf(run)[0]], [true, ['key', true, KEY]]);
  } finally {
    TEST_STANDBY_KEY_ENDS.setTime(end);
    TEST_STANDBY_KEY[TEST_STANDBY_KEY.length - 1] ^= 1;
  }
  // The runs take the answers as loadAnswers gives them: the standby files, each with its body.
  const NOT_ANSWERS = 'answers are the answers of an issuer, as loadAnswers gives them';
  for (const standby of [undefined, [], ['standby.json'], [{ file: 'standby.json' }], [{ file: '', body: GOOD }], Array.from({ length: 9 }, (_, k) => ({ file: `s${k}.json`, body: GOOD }))]) {
    await assert.rejects(() => first({ answers: { ...loaded(), standby } }), (e) => e instanceof TypeError && e.message === `runFirst: ${NOT_ANSWERS}`, JSON.stringify(standby)?.slice(0, 60));
  }
  // The second run does not read the standby files again.
  assert.equal((await second(otherSeal)).pass, true);
});

test('the test issuer list: the reference checker reads it, and it names the issuer\'s test authority for receipts, for that issuer and no other', async () => {
  const a = loaded();
  const options = { issuer: { name: a.issuer.name, organizationIdentifier: a.issuer.organization_identifier }, authority: a.authority, sealPolicies: a.seal_policies, territory: set.governing_state, now: RUN_1 };
  const { jws, anchor } = await makeTestIssuerList(options);
  const read = await readIssuerList(jws, { anchor, fetchedFrom: ISSUER_LIST_ADDRESS, now: RUN_1 });
  assert.equal(read.ok, true, read.detail);
  const info = read.list.ListAndSchemeInformation;
  assert.deepEqual([info.SchemeOperatorName, info.SchemeTerritory, info.ListIssueDateTime, info.NextUpdate, info.LoTESequenceNumber], [[{ lang: 'en', value: TEST_LIST_OPERATOR }], 'PT', '2027-01-14T11:30:00Z', '2027-01-15T11:30:00Z', 1]);
  assert.equal(TEST_LIST_OPERATOR, 'OBT issuer test runner');
  // OBT-CHK-7.5-09: the list names the package's test standby key, a self-signed certificate of a P-256 key, no
  // certification authority; and the checker's reader reads it as the list's standby key.
  assert.deepEqual(info.SchemeExtensions, [{ OBTStandbyKey: Buffer.from(TEST_STANDBY_KEY).toString('base64') }]);
  assert.deepEqual(standbyAt(read.list, 'receipt', RUN_1).certificate, TEST_STANDBY_KEY);
  const standbyKey = new X509Certificate(Buffer.from(TEST_STANDBY_KEY));
  assert.deepEqual([standbyKey.ca, standbyKey.issuer === standbyKey.subject, standbyKey.verify(standbyKey.publicKey), standbyKey.publicKey.asymmetricKeyDetails.namedCurve], [false, true, true, 'prime256v1']);
  assert.equal(read.list.TrustedEntitiesList.length, 1);
  assert.deepEqual(read.list.TrustedEntitiesList[0].TrustedEntityInformation.TETradeName, [{ lang: 'en', value: 'VATPT-000000000' }]);
  assert.deepEqual(trustAnchorsAt(read.list, RUN_1, 'receipt', RUN_1), { trustAnchors: [a.authority], trustAnchorIssuers: [['VATPT-000000000']], trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.1'] }] });
  assert.deepEqual(trustAnchorsAt(read.list, RUN_1, 'key', RUN_1).trustAnchors, []);
  assert.deepEqual(await testTrustAnchors(options), { trustAnchors: [a.authority], trustAnchorIssuers: [['VATPT-000000000']], trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.1'] }] });
  // The list itself, for the checker's option issuerList: the same anchors of now come out of it.
  assert.deepEqual(trustAnchorsAt(await testIssuerList(options), RUN_1, 'receipt', RUN_1), { trustAnchors: [a.authority], trustAnchorIssuers: [['VATPT-000000000']], trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.1'] }] });
  // A key for each list: two lists have two anchors, and the key of one does not read the other.
  const again = await makeTestIssuerList(options);
  assert.notDeepEqual(again.anchor, anchor);
  assert.deepEqual([(await readIssuerList(again.jws, { anchor, fetchedFrom: ISSUER_LIST_ADDRESS, now: RUN_1 })).code], ['wrong_signer']);
  // A time with milliseconds: the list is of the second before it.
  const later = await makeTestIssuerList({ ...options, now: new Date('2027-01-14T11:30:00.999Z') });
  const laterRead = await readIssuerList(later.jws, { anchor: later.anchor, fetchedFrom: ISSUER_LIST_ADDRESS, now: new Date('2027-01-14T11:30:00.999Z') });
  assert.deepEqual([laterRead.ok, laterRead.list.ListAndSchemeInformation.ListIssueDateTime], [true, '2027-01-14T11:30:00Z']);
  const service = read.list.TrustedEntitiesList[0].TrustedEntityServices[0].ServiceInformation;
  // The service is granted from the start of the authority's certificate: the receipts are stamped before the run,
  // and a checker given the list (issuerList) reads each chain against the authorities granted at its stamp's time.
  assert.deepEqual([service.StatusStartingTime, read.list.TrustedEntitiesList[0].TrustedEntityInformation.TEName], ['2026-11-01T00:00:00Z', [{ lang: 'en', value: a.issuer.name }]]);
  assert.deepEqual(trustAnchorsAt(read.list, new Date(example.sealed_at), 'receipt', RUN_1).trustAnchors, [a.authority]);
  assert.deepEqual(trustAnchorsAt(read.list, new Date('2026-10-31T23:59:59Z'), 'receipt', RUN_1).trustAnchors, []);
  // A run before the authority's certificate starts: the service is granted from the list's own time, never later.
  const early = await makeTestIssuerList({ ...options, now: new Date('2026-10-01T08:00:00.500Z') });
  const earlyRead = await readIssuerList(early.jws, { anchor: early.anchor, fetchedFrom: ISSUER_LIST_ADDRESS, now: new Date('2026-10-01T08:00:00.500Z') });
  assert.deepEqual([earlyRead.ok, earlyRead.list.TrustedEntitiesList[0].TrustedEntityServices[0].ServiceInformation.StatusStartingTime], [true, '2026-10-01T08:00:00Z']);
  // The certificate of the throwaway key: self-signed, no authority, valid for the days around the run only, and it may sign and no more.
  for (let n = 0; n < 12; n += 1) {
    const certificate = new X509Certificate(Buffer.from((await makeTestIssuerList(options)).anchor));
    assert.deepEqual([certificate.ca, certificate.verify(certificate.publicKey), certificate.serialNumber, certificate.subject, certificate.issuer],
      [false, true, '01', 'C=PT\nO=OBT issuer test runner\nCN=OBT issuer test list (a test\\, never published)', certificate.subject]);
    assert.deepEqual([new Date(certificate.validFrom).toISOString(), new Date(certificate.validTo).toISOString()], ['2027-01-13T11:30:00.000Z', '2027-01-16T11:30:00.000Z']);
  }
  assert.ok(Buffer.from(anchor).includes(Buffer.from([0x06, 0x03, 0x55, 0x1d, 0x0f, 0x01, 0x01, 0xff, 0x04, 0x04, 0x03, 0x02, 0x07, 0x80])), 'keyUsage, critical: digitalSignature only');
  // The small DER writer: an INTEGER has no zero byte more than it needs and never a set top bit; a time is of 1950 to 9999; a value has 65535 bytes at most.
  assert.deepEqual([int([0, 0, 5]), int([0x80]), int([0, 0x80]), int([0]), int([0, 0]), int([1, 0])].map((b) => Buffer.from(b).toString('hex')), ['020105', '02020080', '02020080', '020100', '020100', '02020100']);
  assert.deepEqual([time(new Date('2049-12-31T23:59:59Z')), time(new Date('2050-01-01T00:00:00Z')), time(new Date('1950-01-01T00:00:00Z'))].map((b) => Buffer.from(b).toString('latin1')), ['\x17\r491231235959Z', '\x18\x0f20500101000000Z', '\x17\r500101000000Z']);
  for (const bad of [new Date('1949-12-31T23:59:59Z'), new Date('+010000-01-01T00:00:00Z'), new Date('-000001-01-01T00:00:00Z')]) assert.throws(() => time(bad), RangeError);
  assert.deepEqual([tlv(4, new Uint8Array(127)).length, tlv(4, new Uint8Array(128)).length, tlv(4, new Uint8Array(256)).length, tlv(4, new Uint8Array(65535)).length], [129, 131, 260, 65539]);
  assert.throws(() => tlv(4, new Uint8Array(65536)), RangeError);
  // From the year 2050 a certificate writes its times in the long form (RFC 5280): the reader still takes the list.
  const far = new Date('2050-06-01T00:00:00.000Z');
  const farList = await makeTestIssuerList({ ...options, now: far });
  assert.equal((await readIssuerList(farList.jws, { anchor: farList.anchor, fetchedFrom: ISSUER_LIST_ADDRESS, now: far })).ok, true);
  assert.equal(new Date(new X509Certificate(Buffer.from(farList.anchor)).validTo).toISOString(), '2050-06-03T00:00:00.000Z');
  const edge = new X509Certificate(Buffer.from((await makeTestIssuerList({ ...options, now: new Date('2049-12-31T00:00:00.000Z') })).anchor));
  assert.deepEqual([new Date(edge.validFrom).toISOString(), new Date(edge.validTo).toISOString()], ['2049-12-30T00:00:00.000Z', '2050-01-02T00:00:00.000Z']);
  // What is no authority's certificate is refused by the reader, in its words.
  await assert.rejects(() => testTrustAnchors({ ...options, authority: new Uint8Array([0x30, 0x03, 1, 2, 3]) }), (e) => e instanceof Error && /^the test issuer list is refused \(bad_list, 4-04\): /.test(e.message));
  await assert.rejects(() => testTrustAnchors({ ...options, authority: a.timeStampAuthorities[0].subarray(0, 40) }), (e) => /^the test issuer list is refused \(bad_list, 4-04\): /.test(e.message));
  const wrong = async (over, words) => assert.rejects(() => makeTestIssuerList({ ...options, ...over }), (e) => e instanceof TypeError && e.message === words, words);
  for (const issuer of [null, { name: 'x' }, { name: '', organizationIdentifier: 'x' }, { name: 'x', organizationIdentifier: 7 }]) await wrong({ issuer }, 'makeTestIssuerList: issuer is { name, organizationIdentifier }');
  for (const authority of [null, 'der', new Uint8Array(0), [1, 2]]) await wrong({ authority }, 'makeTestIssuerList: authority is the DER certificate of the test authority');
  for (const territory of [null, 'pt', 'PRT', 'P1']) await wrong({ territory }, 'makeTestIssuerList: territory is a country code');
  for (const now of [null, '2027', new Date('x')]) await wrong({ now }, 'makeTestIssuerList: now is a Date');
});

// ---------------------------------------------------------------- the report
const REPORT_TIME = new Date(example.report_time);
const reportNow = () => reportOf({ answers: loaded(), set, first: FIRST, second: SECOND, now: REPORT_TIME });
/** How a reader that trusts the example's test authority for the example issuer reads a sealed report. */
// The reader of a sealed report trusts the example's authority for the two example issuers, each with the seal policy of the example.
const ISSUER_OF_REPORT = 'issuer: its name, its organization_identifier and its seal_policies (1 to 8 certificate policy OIDs)';
const reader = (over = {}) => ({ set, trustAnchors: [loaded().authority], trustAnchorIssuers: [[example.issuer.organization_identifier]], trustAnchorPolicies: [{ [example.issuer.organization_identifier]: ['2.999.1'], [example.other_issuer]: ['2.999.1'] }], fetchCrl: network(servedOf('run-2')).fetchCrl, now: REPORT_TIME, ...over });
const copyOf = (o) => JSON.parse(JSON.stringify(o));
/** A report as the runner of today's version writes it. The example's sealed report names the version that it was made with: a report of an earlier version stays a report. */
const withRunnerOfNow = (report) => ({ ...report, runner: { ...RUNNER } });

test('the report: what 7.5-07 names, from the two runs; it passes only when both runs pass, and it is held to its own runs', async () => {
  const report = reportNow();
  assert.deepEqual(Object.keys(report), ['format', 'issuer', 'kind', 'facts', 'build', 'test_set', 'type_metadata', 'time_stamp_authorities', 'runner', 'run_1', 'run_2', 'time', 'pass']);
  assert.deepEqual([report.format, report.issuer, report.kind, report.facts, report.build, report.test_set, report.type_metadata, report.runner, report.time, report.pass],
    [REPORT_FORMAT, { ...example.issuer, seal_policies: ['2.999.1'] }, 'receipt', [], { engine: example.engines[0].engine }, { version: '0.1', sha256: set.sha256 }, { sha256: FIRST.type_metadata_sha256 }, { name: '@openbusinesstrust/issuer-test', version: RUNNER.version }, example.report_time, true]);
  assert.deepEqual([REPORT_FORMAT, REPORT_JWS_TYPE, MAX_SEAL_CHAIN], ['obt-issuer-test-report/v0', 'obt-issuer-test-report+jws', 5]);
  assert.ok(Object.isFrozen(RUNNER));
  assert.equal(RUNNER.version, JSON.parse(readFileSync(join(HERE, '../package.json'), 'utf8')).version);
  assert.deepEqual(report.time_stamp_authorities, FIRST.time_stamp_authorities);
  assert.deepEqual([report.run_1, report.run_2], [FIRST, SECOND]);
  assert.deepEqual(validateReport(report, set), []);
  // The sealed report of the example is the report that the runner writes now from the example, but for the runner's version.
  assert.deepEqual(withRunnerOfNow(payloadOf(sealed)), copyOf(report));
  assert.deepEqual([payloadOf(sealed).runner.name, /^\d+\.\d+\.\d+$/.test(payloadOf(sealed).runner.version)], [RUNNER.name, true]);
  // No second run, or a run that does not pass: the issuer does not pass. Such a report is a report too.
  const with_ = (over) => reportOf({ answers: loaded(), set, first: FIRST, second: SECOND, now: REPORT_TIME, ...over });
  assert.deepEqual([with_({ second: null }).pass, with_({ second: null }).run_2, with_({ second: undefined }).pass], [false, null, false]);
  const failedFirst = await first({ engines: [] });
  const afterIt = await second(failedFirst);
  assert.deepEqual([failedFirst.pass, afterIt.pass, with_({ first: failedFirst, second: afterIt }).pass], [false, true, false]);
  const failedSecond = await second(FIRST, network(servedOf('run-2-nothing-revoked')));
  assert.deepEqual([failedSecond.pass, with_({ second: failedSecond }).pass], [false, false]);
  for (const r of [with_({ second: null }), with_({ first: failedFirst, second: afterIt }), with_({ second: failedSecond })]) assert.deepEqual(validateReport(r, set), []);
  const wrong = (over, words) => assert.throws(() => with_(over), (e) => e instanceof TypeError && (typeof words === 'string' ? e.message === words : words.test(e.message)), String(words));
  wrong({ answers: null }, 'reportOf: answers are the answers of an issuer, as loadAnswers gives them');
  wrong({ answers: { ...loaded(), build: {} } }, 'reportOf: answers are the answers of an issuer, as loadAnswers gives them');
  wrong({ answers: { ...loaded(), build: null } }, 'reportOf: answers are the answers of an issuer, as loadAnswers gives them');
  wrong({ answers: { ...loaded(), issuer: null } }, 'reportOf: answers are the answers of an issuer, as loadAnswers gives them');
  wrong({ set: {} }, 'reportOf: set is a test set, as loadTestSet gives it');
  wrong({ first: SECOND }, /^reportOf: first is the answer of runFirst for this set \(/);
  wrong({ first: null }, 'reportOf: first is the answer of runFirst for this set (the first run is no object)');
  wrong({ first: { ...FIRST, named: [] } }, /^reportOf: first is the answer of runFirst for this set \(named: /);
  wrong({ second: FIRST }, /^reportOf: second is the answer of runSecond after this first run, or null \(/);
  wrong({ second: { ...SECOND, issuer: 'VATPT-000000009' } }, /^reportOf: second is the answer of runSecond after this first run, or null \(the second run: /);
  wrong({ second: { ...SECOND, items: SECOND.items.slice(1) } }, /^reportOf: second is the answer of runSecond after this first run, or null \(items: /);
  wrong({ answers: { ...loaded(), issuer: { name: 'x', organization_identifier: 'VATPT-000000009' } } }, 'reportOf: the runs are of another issuer than the answers');
  wrong({ now: 'now' }, 'reportOf: now is a Date');
  assert.throws(() => validateReport(report, null), (e) => e instanceof TypeError && e.message === 'validateReport: set is a test set, as loadTestSet gives it');

  // A report that was changed by hand: a member more, a word that its runs do not say, runs that are not a first and a second run of it.
  const TOP = 'a report has format, issuer, kind, facts, build, test_set, type_metadata, time_stamp_authorities, runner, run_1, run_2, time and pass';
  const receipt = SECOND.items[3].id;
  const rows = [
    ['null', () => null, [TOP]], ['a member more', (r) => { r.note = 'passed'; }, [TOP]], ['no runner', (r) => { delete r.runner; }, [TOP]], ['no type metadata', (r) => { delete r.type_metadata; }, [TOP]],
    ['a text that is not I-JSON', (r) => { r.run_1.items[0].checks[0].detail = 'x￾'; }, ['a text of the report is not I-JSON (run_1.items[0].checks[0].detail holds a noncharacter)']],
    ['another format', (r) => { r.format = 'x'; }, ['format is obt-issuer-test-report/v0']],
    ['an issuer with a member more', (r) => { r.issuer.country = 'PT'; }, [ISSUER_OF_REPORT]],
    ['an issuer with no name', (r) => { r.issuer.name = ''; }, [ISSUER_OF_REPORT]],
    // OBT-CHK-7.5-07: the report names the issuer's seal policies (1 to 8 certificate policy OIDs, as the answers name them).
    ['an issuer with no seal policies', (r) => { delete r.issuer.seal_policies; }, [ISSUER_OF_REPORT]],
    ...[[], ['2.999.1', '2.999.1'], ['2.5.29.32.0'], Array.from({ length: 9 }, (_, n) => `2.999.${n + 1}`), ['x'], '2.999.1'].map((value) => [`seal policies ${JSON.stringify(value)} in a report`, (r) => { r.issuer.seal_policies = value; }, [ISSUER_OF_REPORT]]),
    ['another kind', (r) => { r.kind = 'key'; }, ['kind is receipt, with no facts']], ['a fact', (r) => { r.facts = ['business.name']; }, ['kind is receipt, with no facts']],
    ['a build with a member more', (r) => { r.build.engine.decision_id = 'x'; }, ['build: the engine (id, version, data)']],
    ['a build with no data', (r) => { r.build.engine.data = ''; }, ['build: the engine (id, version, data)']],
    ['another version of the test set', (r) => { r.test_set.version = '0.2'; }, [`test_set: the set in hand is 0.1 (SHA-256 ${set.sha256})`]],
    ['another file of the test set', (r) => { r.test_set.sha256 = '0'.repeat(64); }, [`test_set: the set in hand is 0.1 (SHA-256 ${set.sha256})`]],
    ['another runner', (r) => { r.runner.name = 'my-runner'; }, ['runner: @openbusinesstrust/issuer-test and its version']],
    ['a runner with no version', (r) => { r.runner.version = ''; }, ['runner: @openbusinesstrust/issuer-test and its version']],
    ['a time with no milliseconds', (r) => { r.time = '2027-01-14T12:31:00Z'; }, ['time is a time (ISO 8601, UTC, to the millisecond)']],
    ['a word that is a text', (r) => { r.pass = 'true'; }, ['pass is true or false']],
    // the runs
    ['a first run that is the second', (r) => { r.run_1 = r.run_2; }, ['run_1: the first run: run 1, its time, the issuer, this set, the type metadata, the items, the named receipts, the standby check and pass']],
    ['a first run that is null', (r) => { r.run_1 = null; }, ['run_1: run 1 is no object']],
    ['a first run with an item that says pass beside a check that does not', (r) => { r.run_1.items[0].checks[0].pass = false; }, [`run_1: ${set.items[0].id}: its checks, and pass when each one passes`]],
    ['a first run with other receipts named', (r) => { r.run_1.named = [OTHERS[0], OTHERS[1]]; }, ['run_1: named: the two receipts that the runner names for this run']],
    ['a first run that says pass with an item that does not', (r) => { r.run_1.items[3].pass = false; r.run_1.items[3].checks[0].pass = false; }, ['run_1: pass is true exactly when every item passes, two receipts are named, each time-stamp root has a stamp, and the standby check passes']],
    ['a second run that is the first', (r) => { r.run_2 = r.run_1; }, ['run_2: the second run: run 2, its time, the issuer and the set of the first run, the items and pass']],
    ['a second run of another issuer', (r) => { r.run_2.issuer = 'VATPT-000000009'; }, ['run_2: the second run: run 2, its time, the issuer and the set of the first run, the items and pass']],
    ['a second run with the number of another run', (r) => { r.run_2.run = 3; }, ['run_2: the second run: run 2, its time, the issuer and the set of the first run, the items and pass']],
    ['a second run with a time that is none', (r) => { r.run_2.time = 'later'; }, ['run_2: the second run: run 2, its time, the issuer and the set of the first run, the items and pass']],
    ['a second run of another set', (r) => { r.run_2.set = '0'.repeat(64); }, ['run_2: the second run: run 2, its time, the issuer and the set of the first run, the items and pass']],
    ['a second run with items that are no list', (r) => { r.run_2.items = { length: 12 }; }, ['run_2: the second run: run 2, its time, the issuer and the set of the first run, the items and pass']],
    ['a second run with a word pass that is a text', (r) => { r.run_2.pass = 'true'; }, ['run_2: the second run: run 2, its time, the issuer and the set of the first run, the items and pass']],
    ['a second run with a digest that is a number', (r) => { r.run_2.items[3].receipt_sha256 = 7; }, [`run_2: ${receipt}: what was read of its receipt`]],
    ['a second run with a digest that is none', (r) => { r.run_2.items[3].receipt_sha256 = 'abc'; }, [`run_2: ${receipt}: what was read of its receipt`]],
    ['a second run with no verdict', (r) => { r.run_2.items[3].verdict = ''; }, [`run_2: ${receipt}: what was read of its receipt`]],
    ['a second run with a word complete that is a text', (r) => { r.run_2.items[3].complete = 'yes'; }, [`run_2: ${receipt}: what was read of its receipt`]],
    ['a second run with a status that is a number', (r) => { r.run_2.items[3].status = 7; }, [`run_2: ${receipt}: what was read of its receipt`]],
    ['a second run with a time of a status list that is half a second', (r) => { r.run_2.items[3].status_list_iat = 1.5; }, [`run_2: ${receipt}: what was read of its receipt`]],
    ['a second run before the first', (r) => { r.run_2.time = '2027-01-14T11:00:00.000Z'; }, ['run_2: the second run is after the first run']],
    ['a second run at the time of the first', (r) => { r.run_2.time = r.run_1.time; }, ['run_2: the second run is after the first run']],
    ['a second run with a receipt less', (r) => { r.run_2.items.pop(); }, ['run_2: items: one item for each receipt of the first run, in its order, named as the first run named']],
    ['a second run with no item', (r) => { r.run_2.items = []; }, ['run_2: items: one item for each receipt of the first run, in its order, named as the first run named']],
    ['a second run with a named receipt that is not marked so', (r) => { r.run_2.items.find((i) => i.named).named = false; }, ['run_2: items: one item for each receipt of the first run, in its order, named as the first run named']],
    ['a second run with two receipts in another order', (r) => { [r.run_2.items[0], r.run_2.items[1]] = [r.run_2.items[1], r.run_2.items[0]]; }, ['run_2: items: one item for each receipt of the first run, in its order, named as the first run named']],
    ['a second run with an item that says pass beside a check that does not', (r) => { r.run_2.items[3].checks[1].pass = false; }, [`run_2: ${receipt}: its checks, and pass when each one passes`]],
    ['a second run with a named receipt that has the checks of another', (r) => { r.run_2.items.find((i) => i.named).checks[2].name = 'unchanged'; }, [`run_2: ${NAMED[0]}: the checks same, list, and revoked for a named receipt or unchanged for another`]],
    ['a second run with a check less', (r) => { r.run_2.items[3].checks.shift(); }, [`run_2: ${receipt}: the checks same, list, and revoked for a named receipt or unchanged for another`]],
    ['a second run with another receipt than the first, and pass', (r) => { r.run_2.items[3].receipt_sha256 = '0'.repeat(64); }, [`run_2: ${receipt}: what was read of its receipt`]],
    ['a second run with a list of before the first run, and pass', (r) => { r.run_2.items[3].status_list_iat = 1; }, [`run_2: ${receipt}: it passes, and what was read does not say so`]],
    ['a second run with a named receipt that reads valid, and pass', (r) => { r.run_2.items.find((i) => i.named).status = 'valid'; }, [`run_2: ${NAMED[0]}: it passes, and what was read does not say so`]],
    ['a second run with a named receipt that reads suspended, and pass', (r) => { r.run_2.items.find((i) => i.named).status = 'suspended'; }, [`run_2: ${NAMED[0]}: it passes, and what was read does not say so`]],
    ['a second run with another status than the first run, and pass', (r) => { r.run_2.items.find((i) => !i.named).status = 'invalid'; }, [`run_2: ${OTHERS[0]}: it passes, and what was read does not say so`]],
    ['a second run with an answer that is no receipt, and pass', (r) => { r.run_2.items[3] = { id: receipt, named: r.run_2.items[3].named, pass: true, checks: [{ name: 'receipt', pass: true, detail: 'x' }] }; }, [`run_2: ${receipt}: an answer that is no receipt does not pass`]],
    ['a second run that says pass with an item that does not', (r) => { r.run_2.items[3].pass = false; r.run_2.items[3].checks[0].pass = false; }, ['run_2: pass is true exactly when two receipts were named and every item passes']],
    // the report against its runs
    ['runs of another issuer than the report', (r) => { r.issuer.organization_identifier = 'VATPT-000000009'; }, ['the runs are of another issuer than the report']],
    ['another type metadata than the first run read', (r) => { r.type_metadata.sha256 = '0'.repeat(64); }, ['type_metadata: the SHA-256 that the first run read']],
    ['a time-stamp root less than the first run read', (r) => { r.time_stamp_authorities = []; }, ['time_stamp_authorities: the roots of the first run, each with its stamps']],
    ['a time-stamp root with another number of stamps', (r) => { r.time_stamp_authorities[0].stamps = 1; }, ['time_stamp_authorities: the roots of the first run, each with its stamps']],
    ['a report of before its second run', (r) => { r.time = r.run_1.time; }, ['the report is not of a time before its runs']],
    ['the word pass with no second run', (r) => { r.run_2 = null; }, ['pass is true exactly when both runs pass']],
    ['the word fail with both runs passed', (r) => { r.pass = false; }, ['pass is true exactly when both runs pass']],
  ];
  const wrongRows = [];
  for (const [title, change, want] of rows) { const r = copyOf(reportNow()); const out = change(r); const got = validateReport(out === undefined ? r : out, set); if (JSON.stringify(got) !== JSON.stringify(want)) wrongRows.push(`${title}: ${got.join(' || ') || 'no problem'}`); }
  assert.deepEqual(wrongRows, []);
  // A report with no second run at the time of its first run is a report (that does not pass).
  const early = copyOf(with_({ second: null })); early.time = early.run_1.time;
  assert.deepEqual(validateReport(early, set), []);
});

test('the sealed report: the issuer\'s own statement under its seal; a reader checks the header, the signature, the form, and the signer under the name of the report\'s issuer', async () => {
  const good = await checkSealedReport(sealed, reader());
  assert.equal(good.ok, true, good.detail);
  assert.deepEqual(good.report, payloadOf(sealed));
  assert.equal(good.report.pass, true);
  const header = JSON.parse(Buffer.from(sealed.split('.')[0], 'base64url').toString('utf8'));
  assert.deepEqual([Object.keys(header), header.alg, header.typ, header.x5c.length], [['alg', 'typ', 'x5c'], 'ES256', REPORT_JWS_TYPE, 1]);
  const code = async (jws, over) => { const r = await checkSealedReport(jws, reader(over)); return r.ok ? 'ok' : r.code; };
  const [h, p, s] = sealed.split('.');
  const b64url = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  await assert.rejects(() => checkSealedReport(sealed, reader({ set: undefined })), (e) => e instanceof TypeError && e.message === 'checkSealedReport: set is a test set, as loadTestSet gives it');
  await assert.rejects(() => checkSealedReport(sealed), (e) => e instanceof TypeError);
  // not a compact JWS
  for (const jws of [null, 7, '', 'a.b', `${sealed}.x`]) assert.equal(await code(jws), 'not_compact');
  // the header
  assert.equal(await code(`!.${p}.${s}`), 'bad_header');
  assert.equal(await code(`${b64url('{"alg":"ES256","alg":"ES256"}')}.${p}.${s}`), 'bad_header');
  for (const change of [(x) => { x.typ = 'JWT'; }, (x) => { x.alg = 'ES384'; }, (x) => { x.kid = '1'; }, (x) => { delete x.typ; }, (x) => { x.x5c = []; }, (x) => { x.x5c = 'x'; }, (x) => { x.x5c = [7]; }, (x) => { x.x5c = ['not base64!']; },
    (x) => { x.x5c = [x.x5c[0], 7]; }, (x) => { x.x5c = [x.x5c[0], 'not base64!']; }, (x) => { x.x5c = Array.from({ length: 6 }, () => x.x5c[0]); }]) { const x = structuredClone(header); change(x); assert.equal(await code(`${b64url(x)}.${p}.${s}`), 'bad_header'); }
  // the signature: another report under the same signature, another signature, a header that is written another way, a certificate that is none
  const other = payloadOf(sealed); other.issuer.name = 'Another Issuer';
  assert.equal(await code(`${h}.${b64url(other)}.${s}`), 'bad_signature');
  assert.equal(await code(`${h}.${p}.${Buffer.alloc(64, 1).toString('base64url')}`), 'bad_signature');
  assert.equal(await code(`${h}.${p}.${s.slice(0, -4)}`), 'bad_signature');
  assert.equal(await code(`${h}.${p}.${Buffer.concat([Buffer.from(s, 'base64url'), Buffer.from([0])]).toString('base64url')}`), 'bad_signature');
  assert.equal(await code(`${b64url({ typ: header.typ, alg: header.alg, x5c: header.x5c })}.${p}.${s}`), 'bad_signature');
  assert.equal(await code(`${b64url({ ...header, x5c: [Buffer.from('not a certificate').toString('base64')] })}.${p}.${s}`), 'bad_signature');
  assert.equal(await code(`${b64url({ ...header, x5c: [Buffer.from(loaded().authority).toString('base64')] })}.${p}.${s}`), 'bad_signature');
  for (const cut of [1, 5, 40, 200]) assert.equal(await code(`${b64url({ ...header, x5c: [Buffer.from(header.x5c[0], 'base64').subarray(0, cut).toString('base64')] })}.${p}.${s}`), 'bad_signature');
  // A certificate of a key that is no P-256 key (a P-384 key here): no signature of a report is its own.
  const p384 = await globalThis.crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-384' }, false, ['sign', 'verify']);
  const p384Der = await selfSignedCertificate({ keys: p384, subject: { country: 'PT', organization: 'Example (not real)', commonName: 'Example P-384 (not real)' }, notBefore: new Date('2027-01-01T00:00:00Z'), notAfter: new Date('2028-01-01T00:00:00Z') });
  assert.equal(new X509Certificate(Buffer.from(p384Der)).publicKey.asymmetricKeyDetails.namedCurve, 'secp384r1');
  assert.equal(await code(`${b64url({ ...header, x5c: [Buffer.from(p384Der).toString('base64')] })}.${p}.${s}`), 'bad_signature');
  // What the example seal signed and is no report: the signature holds, the form does not.
  const noReport = readFileSync(join(EXAMPLE, 'sealed-no-report.jws'), 'utf8').trimEnd();
  const refused = await checkSealedReport(noReport, reader());
  assert.deepEqual([refused.ok, refused.code, refused.detail], [false, 'not_a_report', 'a report has format, issuer, kind, facts, build, test_set, type_metadata, time_stamp_authorities, runner, run_1, run_2, time and pass']);
  // The report under the name of ANOTHER issuer, sealed by the example seal: a reader that trusts the authority for
  // both issuers still refuses it, because the seal is not the one of the report's own issuer.
  const ofAnother = readFileSync(join(EXAMPLE, 'sealed-report-of-another-issuer.jws'), 'utf8').trimEnd();
  assert.deepEqual(validateReport(payloadOf(ofAnother), set), []);
  assert.equal(payloadOf(ofAnother).issuer.organization_identifier, example.other_issuer);
  for (const pins of [[[example.issuer.organization_identifier, example.other_issuer]], [[example.other_issuer]], [[example.issuer.organization_identifier]]]) assert.equal(await code(ofAnother, { trustAnchorIssuers: pins }), 'signer');
  assert.match((await checkSealedReport(ofAnother, reader({ trustAnchorIssuers: [[example.issuer.organization_identifier, example.other_issuer]] }))).detail, /^the seal is not the one of VATPT-000000009, vetted now \(not_listed\): /);
  // the signer, now
  assert.equal(await code(sealed, { trustAnchors: [] }), 'signer');
  assert.equal(await code(sealed, { trustAnchors: undefined }), 'signer');
  assert.equal(await code(sealed, { trustAnchors: [loaded().timeStampAuthorities[0]] }), 'signer');
  assert.equal(await code(sealed, { trustAnchorIssuers: [['VATPT-000000009']] }), 'signer');
  assert.equal(await code(sealed, { trustAnchorIssuers: undefined }), 'signer');
  assert.equal(await code(sealed, { trustAnchorIssuers: [null] }), 'signer');
  // Part 3 OBT-RCP-10-08: the seal of a report is a seal of that issuer: a certificate with a policy that the reader
  // holds for THAT issuer under that authority.
  const ID_ = example.issuer.organization_identifier;
  assert.equal(await code(sealed, { trustAnchorPolicies: undefined }), 'signer');
  assert.equal(await code(sealed, { trustAnchorPolicies: [null] }), 'signer');
  assert.equal(await code(sealed, { trustAnchorPolicies: [{ [example.other_issuer]: ['2.999.1'] }] }), 'signer');
  assert.equal(await code(sealed, { trustAnchorPolicies: [{ [ID_]: ['2.999.2'] }] }), 'signer');
  assert.equal(await code(sealed, { trustAnchorPolicies: [{ [ID_]: [] }] }), 'signer');
  assert.equal(await code(sealed, { trustAnchorPolicies: [{ [ID_]: ['2.999.2', '2.999.1'] }] }), 'ok');
  assert.match((await checkSealedReport(sealed, reader({ trustAnchorPolicies: [{ [ID_]: ['2.999.2'] }] }))).detail, /it is no seal \(OBT-RCP-10-08\)/);
  assert.equal(await code(sealed, { fetchCrl: undefined }), 'signer');
  assert.equal(await code(sealed, { now: new Date('2045-01-01T00:00:00Z') }), 'signer');
  assert.match((await checkSealedReport(sealed, reader({ trustAnchorIssuers: [['VATPT-000000009']] }))).detail, /^the seal is not the one of VATPT-000000000, vetted now \(not_listed\): /);
  // The reader may trust the authority for more issuers: the report's own issuer is the one that counts.
  assert.equal(await code(sealed, { trustAnchorIssuers: [['VATPT-000000009', 'VATPT-000000000']] }), 'ok');
  // A reader with another set in hand: the report is of another set.
  const otherSet = { ...set, sha256: '0'.repeat(64) };
  assert.equal(await code(sealed, { set: otherSet }), 'not_a_report');

  // sealReport: this package holds no key; the issuer's own function signs. A report that has not its form is not sealed.
  const keys = await globalThis.crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const sign = async (bytes) => new Uint8Array(await globalThis.crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, bytes));
  const mine = await sealReport(reportNow(), { set, sign, x5c: header.x5c });
  assert.deepEqual([mine.split('.').length, mine.split('.')[0], payloadOf(mine)], [3, h, withRunnerOfNow(payloadOf(sealed))]);
  // Sealed with another key than the certificate's: the signature is not the certificate's.
  assert.equal(await code(mine), 'bad_signature');
  // A report that says fail is sealed too, and reads as a report that does not pass.
  const failingReport = reportOf({ answers: loaded(), set, first: FIRST, second: null, now: REPORT_TIME });
  assert.equal(payloadOf(await sealReport(failingReport, { set, sign, x5c: header.x5c })).pass, false);
  const wrong = async (call, words) => assert.rejects(call, (e) => e instanceof TypeError && (typeof words === 'string' ? e.message === words : words.test(e.message)), String(words));
  await wrong(() => sealReport({ ...reportNow(), pass: false }, { set, sign, x5c: header.x5c }), 'sealReport: the report has not its form: pass is true exactly when both runs pass');
  await wrong(() => sealReport(reportNow(), { sign, x5c: header.x5c }), 'validateReport: set is a test set, as loadTestSet gives it');
  await wrong(() => sealReport(reportNow(), { set, sign: null, x5c: header.x5c }), 'sealReport: sign is a function that answers the ES256 signature of its bytes');
  for (const x5c of [null, [], [''], [7], [header.x5c[0], ''], Array.from({ length: 6 }, () => header.x5c[0])]) await wrong(() => sealReport(reportNow(), { set, sign, x5c }), 'sealReport: x5c is 1 to 5 certificates in base64, the seal first');
  for (const bad of [async () => new Uint8Array(63), async () => 'sig', async () => Buffer.alloc(64).buffer]) await wrong(() => sealReport(reportNow(), { set, sign: bad, x5c: header.x5c }), 'sealReport: sign answers 64 bytes');
});
