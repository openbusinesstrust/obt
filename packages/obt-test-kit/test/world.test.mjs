// The test world of the OBT test kit: what it writes, that the REFERENCE CHECKER takes its key (and only with the
// world's own options), and each mark that says "this is a test". Each world is made in a folder of this file's own
// under the temp folder, and the folder is removed at the end. Nothing is mocked.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeWorld, loadWorld, WORLD_DAYS, WORLD_FILES, WORLD_FORMAT, TEST_BUSINESS, TEST_ISSUER, TEST_ISSUER_ID, TEST_SEAL_POLICY, TEST_CRL_URI, TEST_KEY_STATUS_URI,
  TEST_PERMIT_STATUS_URI, TEST_PERMIT_ACTS } from '../src/index.mjs';
import { checkerOf, checkerModule } from '../src/checker.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'obt-test-kit-'));
after(() => fs.rmSync(ROOT, { recursive: true, force: true }));
let n = 0;
const place = () => path.join(ROOT, `world-${n += 1}`);
const { checkKey, checkKeyClaims } = await checkerOf();
const { keySealOf } = await checkerModule('');
const { checkPermit } = await checkerModule('permit');
const { checkPermitClaims } = await checkerModule('permit-rules');
const { checkCall, makeNonceStore } = await checkerModule('present');
const AUD = 'https://shop.example';
const NOW = new Date('2027-03-01T09:00:00Z');
const at = (seconds) => new Date(NOW.getTime() + seconds * 1000);
const check = (world, shown, more = {}) => checkKey(shown, { ...world.checkOptions({ now: more.now ?? NOW }), checkClaims: checkKeyClaims, audience: AUD, nonce: 'nonce-1', requireHolderBinding: true, ...more });
const stepOf = (r, id) => { const s = r.steps.find((x) => x.id === id); return s ? [s.ok, s.code] : null; };
const payloadOf = (compact) => JSON.parse(Buffer.from(compact.split('~')[0].split('.')[1], 'base64url').toString('utf8'));

const world = await makeWorld(place(), { now: NOW });

test('a world: a .gitignore that holds *, and files whose names start with TEST-', () => {
  const names = fs.readdirSync(world.folder).sort();
  assert.deepEqual(names, ['.gitignore', ...Object.values(WORLD_FILES)].sort());
  assert.equal(fs.readFileSync(path.join(world.folder, '.gitignore'), 'utf8'), '*\n');
  for (const name of names) if (name !== '.gitignore') assert.ok(name.startsWith('TEST-'), name);
  const about = JSON.parse(fs.readFileSync(path.join(world.folder, WORLD_FILES.world), 'utf8'));
  assert.equal(about.format, WORLD_FORMAT);
  assert.match(about.TEST_ONLY, /Nothing in it is real/);
  assert.deepEqual([about.made, about.ends], [NOW.toISOString(), at(WORLD_DAYS * 86400).toISOString()]);
  // The four private keys say what they are.
  for (const name of [WORLD_FILES.authorityKey, WORLD_FILES.sealKey, WORLD_FILES.holderKey, WORLD_FILES.agentKey]) {
    const file = JSON.parse(fs.readFileSync(path.join(world.folder, name), 'utf8'));
    assert.match(file.TEST_ONLY, /TEST world.*Never commit it/);
    assert.equal(typeof file.jwk.d, 'string');
  }
});

test('the reference checker takes the key of a world: valid, every step ran; shown by its holder', async () => {
  const r = await check(world, await world.presentKey({ audience: AUD, nonce: 'nonce-1', now: NOW }));
  assert.deepEqual([r.verdict, r.complete, r.status, r.holderBound], ['valid', true, 'valid', true]);
  assert.ok(r.steps.every((s) => s.ok === true), JSON.stringify(r.steps.filter((s) => s.ok !== true)));
  assert.deepEqual({ ...r.claims.business }, { ...TEST_BUSINESS });
  assert.equal(r.issuer.name, 'TEST Issuer (not real)');
  // As issued, with no KB-JWT: its facts hold, and who handed it is not known.
  const issued = await checkKey(world.key, { ...world.checkOptions({ now: NOW }), checkClaims: checkKeyClaims });
  assert.deepEqual([issued.verdict, stepOf(issued, 'holder')], ['valid', [null, 'not_run']]);
});

test('the holder keeps members back: the key stays valid, and the check gives no hidden member', async () => {
  for (const hide of [['name'], ['tax_id', 'vat_id'], ['name', 'tax_id', 'vat_id']]) {
    const r = await check(world, await world.presentKey({ audience: AUD, nonce: 'nonce-1', hide, now: NOW }));
    assert.deepEqual([r.verdict, r.complete], ['valid', true], hide.join());
    for (const m of ['name', 'tax_id', 'vat_id']) assert.equal(Object.hasOwn(r.claims.business, m), !hide.includes(m), `${hide.join()}: ${m}`);
    for (const m of hide) assert.equal(Object.hasOwn(r.claims.checked, `business.${m}`), false, `the entry of ${m}`);
  }
  for (const bad of [['country'], ['name', 'name'], 'name', [7]]) await assert.rejects(world.presentKey({ audience: AUD, nonce: 'n', hide: bad }), TypeError);
  for (const bad of [{}, { audience: AUD }, { nonce: 'n' }, { audience: '', nonce: 'n' }]) await assert.rejects(world.presentKey(bad), TypeError);
});

test('no checker trusts a world by itself: with another authority, or with none, its issuer is unknown', async () => {
  const shown = await world.presentKey({ audience: AUD, nonce: 'nonce-1', now: NOW });
  const other = await makeWorld(place(), { now: NOW });
  // The options of ANOTHER test world: another test authority with the same names.
  const withOther = await checkKey(shown, { ...other.checkOptions({ now: NOW }), fetchStatusList: world.checkOptions({ now: NOW }).fetchStatusList, checkClaims: checkKeyClaims, audience: AUD, nonce: 'nonce-1' });
  assert.notEqual(withOther.verdict, 'valid');
  const withNone = await check(world, shown, { trustAnchors: [], trustAnchorIssuers: [], trustAnchorPolicies: [] });
  assert.equal(withNone.verdict, 'unknown_issuer');
  // And with the authority, but not as an authority for this issuer, or not for this seal policy.
  assert.equal((await check(world, shown, { trustAnchorIssuers: [['VATPT-000000001']] })).verdict, 'unknown_issuer');
  assert.equal((await check(world, shown, { trustAnchorPolicies: [{ [TEST_ISSUER_ID]: ['2.999.2'] }] })).verdict, 'unknown_issuer');
  // Two worlds share no key.
  assert.notDeepEqual(other.holderJwk, world.holderJwk);
  assert.notDeepEqual(fs.readFileSync(path.join(other.folder, WORLD_FILES.authority)), fs.readFileSync(path.join(world.folder, WORLD_FILES.authority)));
});

test('the marks of a test: TEST and (not real) in the names, every address under .example, stand-in numbers, the example policy', () => {
  const text = (name) => fs.readFileSync(path.join(world.folder, name)).toString('latin1');
  for (const name of [WORLD_FILES.authority, WORLD_FILES.seal]) {
    assert.match(text(name), /OBT TEST Authority \(not real\)/);
    assert.match(text(name), /OBT TEST Root CA \(not real\)/);
  }
  assert.match(text(WORLD_FILES.seal), /TEST Issuer \(not real\).*VATPT-000000000.*OBT TEST Seal \(not real\)/s);
  // Every address that the world writes: in the certificates, in the key's claims, in the world's own file.
  const claims = payloadOf(world.key);
  // The seal's certificate names two addresses, and no other; the authority's names none.
  assert.ok(text(WORLD_FILES.seal).includes(TEST_CRL_URI) && text(WORLD_FILES.seal).includes(TEST_ISSUER));
  assert.equal(text(WORLD_FILES.seal).split('http').length - 1, 2);
  assert.equal(text(WORLD_FILES.authority).split('http').length - 1, 0);
  const own = [TEST_ISSUER, TEST_CRL_URI, TEST_KEY_STATUS_URI, claims.iss, claims.status.status_list.uri, ...Object.values(JSON.parse(text(WORLD_FILES.world))).filter((v) => typeof v === 'string' && v.startsWith('http'))];
  for (const a of own) assert.match(new URL(a).hostname, /\.example$/, a);
  assert.equal(new URL(TEST_ISSUER).protocol, 'https:');
  // The one exception: the identifiers of the type and of the evidence types are the standard's own.
  const standard = [claims.vct, ...Object.values(claims.checked).filter((v) => v && v.evidence).map((v) => v.evidence.type)];
  for (const a of standard) assert.equal(new URL(a).hostname, 'openbusinesstrust.eu', a);
  assert.deepEqual([claims.iss_reg_id, TEST_ISSUER_ID, TEST_SEAL_POLICY], ['VATPT-000000000', 'VATPT-000000000', '2.999.1']);
  assert.match(TEST_BUSINESS.tax_id, /^PT0/); assert.match(TEST_BUSINESS.name, /\(not real\)$/);
});

test('a world ends by itself: 30 days; one second before the end the key is valid, at the end it is not', async () => {
  assert.equal(WORLD_DAYS, 30);
  const last = at(WORLD_DAYS * 86400 - 1);
  const before = await check(world, await world.presentKey({ audience: AUD, nonce: 'nonce-1', now: last }), { now: last });
  assert.equal(before.verdict, 'valid');
  const end = at(WORLD_DAYS * 86400);
  const after_ = await check(world, await world.presentKey({ audience: AUD, nonce: 'nonce-1', now: end }), { now: end });
  assert.equal(after_.verdict, 'not_valid');
  const early = at(-1);
  assert.notEqual((await check(world, await world.presentKey({ audience: AUD, nonce: 'nonce-1', now: early }), { now: early })).verdict, 'valid');
});

test('the status list: signed for the time of the check, short; a cancelled key reads "do not rely"', async () => {
  const token = await world.statusList({ now: NOW });
  const p = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
  const t = Math.floor(NOW.getTime() / 1000);
  assert.deepEqual([p.sub, p.iat, p.exp - p.iat, p.ttl, p.status_list.bits], [TEST_KEY_STATUS_URI, t - 60, 600, 60, 1]);
  const shown = await world.presentKey({ audience: AUD, nonce: 'nonce-1', now: NOW });
  const cancelled = await check(world, shown, { fetchStatusList: async () => world.statusList({ now: NOW, cancelled: true }) });
  assert.deepEqual([cancelled.verdict, cancelled.status, stepOf(cancelled, 'status')], ['do_not_rely', 'invalid', [false, 'status_invalid']]);
  // A list of two hours before is out of date: the key is not relied on.
  const old = await check(world, shown, { fetchStatusList: async () => world.statusList({ now: at(-7200) }) });
  assert.deepEqual([old.verdict, stepOf(old, 'status')], ['do_not_rely', [null, 'list_expired']]);
});

test('what was shown is bound to its audience and nonce, and to the holder key', async () => {
  const shown = await world.presentKey({ audience: AUD, nonce: 'nonce-1', now: NOW });
  assert.deepEqual(stepOf(await check(world, shown, { audience: 'https://other.example' }), 'holder'), [false, 'bad_key_binding']);
  assert.deepEqual(stepOf(await check(world, shown, { nonce: 'nonce-2' }), 'holder'), [false, 'bad_key_binding']);
  // A KB-JWT of the holder of another world over this world's key.
  const other = await loadWorld((await makeWorld(place(), { now: NOW })).folder);
  const theirs = (await other.presentKey({ audience: AUD, nonce: 'nonce-1', now: NOW })).split('~').at(-1);
  const mixed = `${shown.slice(0, shown.lastIndexOf('~') + 1)}${theirs}`;
  assert.deepEqual(stepOf(await check(world, mixed), 'holder'), [false, 'bad_key_binding']);
});

test('makeWorld takes a folder of its own: it refuses a folder that holds a file, and changes nothing there', async () => {
  const taken = place();
  fs.mkdirSync(taken); fs.writeFileSync(path.join(taken, 'notes.txt'), 'mine');
  await assert.rejects(makeWorld(taken), RangeError);
  assert.deepEqual(fs.readdirSync(taken), ['notes.txt']);
  await assert.rejects(makeWorld(world.folder), RangeError); // a world is there already
  await assert.rejects(makeWorld(path.join(taken, 'notes.txt')), RangeError); // a file, no folder
  for (const bad of [undefined, '', 7]) await assert.rejects(makeWorld(bad), RangeError);
  await assert.rejects(makeWorld(place(), { now: 'today' }), TypeError);
  // An empty folder that is there is taken.
  const empty = place(); fs.mkdirSync(empty);
  assert.equal((await makeWorld(empty, { now: NOW })).folder, empty);
  // loadWorld: a folder with no world, and a file of another format.
  await assert.rejects(loadWorld(taken), RangeError);
  const wrong = place(); fs.mkdirSync(wrong); fs.writeFileSync(path.join(wrong, WORLD_FILES.world), '{"format":"another"}');
  await assert.rejects(loadWorld(wrong), RangeError);
});

test('a world that is read again from its folder gives the same key, and the checker takes it', async () => {
  const again = await loadWorld(world.folder);
  assert.equal(again.key, world.key);
  assert.deepEqual([again.made, again.ends], [world.made, world.ends]);
  const r = await check(again, await again.presentKey({ audience: AUD, nonce: 'nonce-1', now: NOW }));
  assert.deepEqual([r.verdict, r.complete], ['valid', true]);
});

// ---- the test agent: its Agent Permit, and a call ----
const tokenOf = (jws) => ({ header: JSON.parse(Buffer.from(jws.split('.')[0], 'base64url').toString('utf8')), payload: JSON.parse(Buffer.from(jws.split('.')[1], 'base64url').toString('utf8')) });
/** The receiver's own check of the world's Business Key, as its permit check takes it. */
const keyResultOf = (w, now = NOW) => checkKey(w.key, { ...w.checkOptions({ now }), checkClaims: checkKeyClaims });
const permitCheck = async (w, shown, more = {}) => checkPermit(shown, { ...w.permitOptions({ now: more.now ?? NOW }), key: more.key ?? await keyResultOf(w, more.now ?? NOW), checkClaims: checkPermitClaims, act: 'order', audience: AUD, nonce: 'nonce-1', requireHolderBinding: true, ...more });

test('the Agent Permit of a world: the reference checker takes it, shown by the agent; its names are the checker\'s', async () => {
  const r = await permitCheck(world, await world.presentPermit({ audience: AUD, nonce: 'nonce-1', now: NOW }));
  assert.deepEqual([r.verdict, r.complete, r.status, r.holderBound], ['valid', true, 'valid', true]);
  assert.ok(r.steps.every((s) => s.ok === true), JSON.stringify(r.steps.filter((s) => s.ok !== true)));
  assert.deepEqual([r.permitDigest, r.signer.subId, r.signer.acts], [world.permitDigest, world.keyDigest, [...TEST_PERMIT_ACTS]]);
  assert.equal((await keyResultOf(world)).keyDigest, world.keyDigest);
  assert.deepEqual(r.signer.publicKey, world.agentJwk);
  // Each act of the permit, and no other.
  for (const act of TEST_PERMIT_ACTS) assert.equal((await permitCheck(world, world.permit, { act, audience: undefined, nonce: undefined, requireHolderBinding: false })).verdict, 'valid', act);
  assert.deepEqual(stepOf(await permitCheck(world, world.permit, { act: 'sealed', audience: undefined, nonce: undefined, requireHolderBinding: false }), 'act'), [false, 'act_not_permitted']);
  // The permit is signed by the business itself: a header of typ and alg, and no certificate.
  assert.deepEqual(tokenOf(world.permit.split('~')[0]).header, { typ: 'dc+sd-jwt', alg: 'ES256' });
});

test('the permit\'s status list: signed with the holder key for the time of the check, short; a cancelled permit reads "do not rely"', async () => {
  const { header, payload } = tokenOf(await world.permitStatusList({ now: NOW }));
  const t = Math.floor(NOW.getTime() / 1000);
  assert.deepEqual(header, { typ: 'statuslist+jwt', alg: 'ES256' });
  assert.deepEqual([payload.sub, payload.iat, payload.exp - payload.iat, payload.ttl, payload.status_list.bits], [TEST_PERMIT_STATUS_URI, t - 60, 600, 60, 1]);
  assert.match(new URL(TEST_PERMIT_STATUS_URI).hostname, /\.example$/);
  const shown = await world.presentPermit({ audience: AUD, nonce: 'nonce-1', now: NOW });
  const cancelled = await permitCheck(world, shown, { fetchStatusList: async () => world.permitStatusList({ now: NOW, cancelled: true }) });
  assert.deepEqual([cancelled.verdict, stepOf(cancelled, 'status')], ['do_not_rely', [false, 'status_invalid']]);
  // The key's list is no list of the permits: another address, another signer.
  assert.deepEqual(stepOf(await permitCheck(world, shown, { fetchStatusList: async () => world.statusList({ now: NOW }) }), 'status'), [false, 'bad_status_list']);
});

test('the agent may act until the end of the day before the world ends; the permit is of this world\'s business only', async () => {
  const claims = payloadOf(world.permit);
  const end = Math.floor(world.ends.getTime() / 1000);
  assert.deepEqual([claims.adm_exp, claims.exp, claims.ts12.end_date], [Math.floor(end / 86400) * 86400 - 1, end, new Date((Math.floor(end / 86400) * 86400 - 1) * 1000).toISOString().slice(0, 10)]);
  const last = new Date(claims.adm_exp * 1000); const past = new Date((claims.adm_exp + 1) * 1000);
  const at_ = async (now) => permitCheck(world, await world.presentPermit({ audience: AUD, nonce: 'nonce-1', now }), { now });
  assert.equal((await at_(last)).verdict, 'valid');
  assert.deepEqual(stepOf(await at_(past), 'time'), [false, 'outside_permit_dates']);
  // The permit of this world beside the Business Key of another world: not its anchor.
  const other = await makeWorld(place(), { now: NOW });
  const wrong = await permitCheck(world, await world.presentPermit({ audience: AUD, nonce: 'nonce-1', now: NOW }), { key: await keyResultOf(other) });
  assert.notEqual(wrong.verdict, 'valid');
  assert.deepEqual(stepOf(wrong, 'anchor'), [false, 'wrong_key']);
  for (const bad of [{}, { audience: AUD }, { nonce: 'n' }]) await assert.rejects(world.presentPermit(bad), TypeError);
});

/** A receiver's check of a call (Part 4 clause 6), with the world's own trust and a store of its own nonces. */
const receiverOf = (w, more = {}) => {
  const store = makeNonceStore({ now: () => Math.floor(NOW.getTime() / 1000) });
  const trust = w.checkOptions({ now: NOW });
  return { store, options: {
    receiver: AUD, now: NOW,
    checkKey: (shown) => checkKey(shown, { ...w.checkOptions({ now: NOW }), checkClaims: checkKeyClaims }),
    checkPermit: (shown, key) => checkPermit(shown, { ...w.permitOptions({ now: NOW }), key, checkClaims: checkPermitClaims }),
    takeNonce: (nonce) => store.take(nonce),
    keySealed: async (key) => (await keySealOf(key, { trustAnchors: trust.trustAnchors, trustAnchorIssuers: trust.trustAnchorIssuers, trustAnchorPolicies: trust.trustAnchorPolicies, now: NOW })).sealed,
    ...more,
  } };
};
const BODY = new TextEncoder().encode('{"order":"one test thing"}');

test('a call over HTTP: the receiver\'s check takes it, from the business\'s own software and from its agent', async () => {
  const { store, options } = receiverOf(world);
  const own = await checkCall(await world.httpCall({ target: '/orders', audience: AUD, nonce: await store.give(), content: BODY, now: NOW }), options);
  assert.deepEqual([own.ok, own.code, own.signedWith, own.keyDigest, own.permitDigest], [true, 'ok', 'key', world.keyDigest, null]);
  // With content the call names its type first; then the key, and the permit when the agent calls.
  const withContent = await world.httpCall({ target: '/orders', audience: AUD, nonce: await store.give(), content: BODY, withPermit: true, now: NOW });
  assert.deepEqual(withContent.fields.map(([name]) => name), ['Content-Type', 'OBT-Key', 'OBT-Permit']);
  assert.deepEqual([withContent.fields[0][1], withContent.method, withContent.binding, withContent.content], ['application/json', 'POST', 'http', BODY]);
  assert.throws(() => checkerModule('host'), RangeError);
  const agent = await checkCall(await world.httpCall({ target: '/orders', audience: AUD, nonce: await store.give(), content: BODY, withPermit: true, now: NOW }), options);
  assert.deepEqual([agent.ok, agent.code, agent.signedWith, agent.keyDigest, agent.permitDigest], [true, 'ok', 'permit', world.keyDigest, world.permitDigest]);
  // A call with no content, and another method.
  const get = await world.httpCall({ method: 'GET', target: '/catalog', audience: AUD, nonce: await store.give(), now: NOW });
  assert.deepEqual(get.fields.map(([name]) => name), ['OBT-Key']);
  assert.equal((await checkCall(get, options)).ok, true);
});

test('a call is for one receiver, one nonce and one content', async () => {
  const { store, options } = receiverOf(world);
  const call = () => store.give().then((nonce) => world.httpCall({ target: '/orders', audience: AUD, nonce, content: BODY, withPermit: true, now: NOW }));
  assert.equal((await checkCall(await call(), { ...options, receiver: 'https://other.example' })).code, 'wrong_audience');
  const once = await call();
  assert.equal((await checkCall(once, options)).ok, true);
  assert.equal((await checkCall(once, options)).code, 'bad_nonce'); // the same call a second time
  const changed = await call();
  assert.equal((await checkCall({ ...changed, content: new TextEncoder().encode('{"order":"two test things"}') }, options)).code, 'call_changed');
  assert.equal((await checkCall({ ...(await call()), target: '/refunds' }, options)).code, 'call_changed');
  // A nonce that this receiver did not give.
  assert.equal((await checkCall(await world.httpCall({ target: '/orders', audience: AUD, nonce: 'not-a-nonce-of-this-receiver', now: NOW }), options)).code, 'bad_nonce');
});

test('the receiver\'s ask (Part 4 clause 4.4): a call that keeps an asked member back is told which one; shown, it passes', async () => {
  const { store, options } = receiverOf(world, { needs: ['business.name', 'business.vat_id'] });
  const hidden = await checkCall(await world.httpCall({ target: '/orders', audience: AUD, nonce: await store.give(), hide: ['vat_id'], now: NOW }), options);
  assert.deepEqual([hidden.ok, hidden.code, hidden.word, hidden.missing], [false, 'member_not_shown', 'again', ['business.vat_id']]);
  const all = await checkCall(await world.httpCall({ target: '/orders', audience: AUD, nonce: await store.give(), hide: ['name', 'tax_id', 'vat_id'], withPermit: true, now: NOW }), options);
  assert.deepEqual([all.code, all.missing], ['member_not_shown', ['business.name', 'business.vat_id']]);
  const shown = await checkCall(await world.httpCall({ target: '/orders', audience: AUD, nonce: await store.give(), hide: ['tax_id'], now: NOW }), options);
  assert.equal(shown.ok, true);
});

test('httpCall takes a target, an audience and a nonce, and bytes as content', async () => {
  const good = { target: '/orders', audience: AUD, nonce: 'n' };
  for (const bad of [{}, { ...good, target: 'orders' }, { ...good, target: undefined }, { ...good, audience: '' }, { ...good, nonce: undefined }, { ...good, content: '{"a":1}' }, { ...good, hide: ['country'] }, { ...good, hide: 'name' }]) {
    await assert.rejects(world.httpCall(bad), TypeError, JSON.stringify(bad));
  }
  await assert.rejects(world.httpCall({ ...good, content: '{"a":1}' }), /content is the bytes of the request/);
});

test('the key\'s type metadata in the kit is the standard\'s own file, byte for byte', () => {
  const kit = fs.readFileSync(path.join(HERE, '../src/key-type-metadata.json'));
  // In the repository the standard's file is in spec/, and the checker holds a copy; a copy of this package alone has
  // neither to compare.
  const spec = [path.join(HERE, '../../../spec/business-key-v0/type-metadata.json'), path.join(HERE, '../../obt-checker/fixtures/key-type-metadata.json')].filter((f) => fs.existsSync(f));
  for (const f of spec) assert.ok(kit.equals(fs.readFileSync(f)), f);
  assert.equal(JSON.parse(kit.toString('utf8')).vct, 'https://openbusinesstrust.eu/vct/key/v0');
  // And the permit's.
  const permitKit = fs.readFileSync(path.join(HERE, '../src/permit-type-metadata.json'));
  const permitSpec = path.join(HERE, '../../../spec/agent-permit-v0/type-metadata.json');
  if (fs.existsSync(permitSpec)) assert.ok(permitKit.equals(fs.readFileSync(permitSpec)), permitSpec);
  assert.equal(JSON.parse(permitKit.toString('utf8')).vct, 'https://openbusinesstrust.eu/vct/permit/v0');
});

test('the two commands: make writes a world and says what it is; check says valid; a second make into the folder is refused', () => {
  const folder = place();
  const run = (script, ...args) => spawnSync(process.execPath, [path.join(HERE, '..', script), ...args], { encoding: 'utf8' });
  const made = run('make.mjs', folder);
  assert.deepEqual([made.status, made.stderr], [0, '']);
  assert.match(made.stdout, /^A TEST world is in .*\. Nothing in it is real\. It ends on \d{4}-\d{2}-\d{2} \(30 days\)\./);
  assert.match(made.stdout, /TEST-holder-key\.private\.json {3}a private key of this TEST world: never commit it/);
  const checked = run('check.mjs', folder);
  assert.deepEqual([checked.status, checked.stderr], [0, '']);
  assert.match(checked.stdout, /^verdict: valid \(every step ran\)\nstatus: {2}valid\n/);
  assert.match(checked.stdout, /the key shows: country = PT; legal_form = sole_trader; name = Test Trader \(not real\); tax_id = PT000000000; vat_id = PT000000000\n$/);
  const hidden = run('check.mjs', folder, '--hide', 'name,vat_id');
  assert.equal(hidden.status, 0);
  assert.match(hidden.stdout, /the key shows: country = PT; legal_form = sole_trader; tax_id = PT000000000\n$/);
  const second = run('make.mjs', folder);
  assert.deepEqual([second.status, second.stdout], [1, '']);
  assert.match(second.stderr, /holds files already: a world is made in a folder of its own\n$/);
  for (const bad of [[], ['a', 'b'], ['--help']]) assert.equal(run('make.mjs', ...bad).status, 1, bad.join(' '));
  assert.equal(run('check.mjs', path.join(ROOT, 'no-such-world')).status, 1);
  assert.equal(run('check.mjs', folder, '--hide', 'country').status, 1);
});
