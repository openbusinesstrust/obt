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
import { TEST_MANDATE, TEST_OWNER_ORIGIN, TEST_OWNER_RP_ID } from '../src/index.mjs';
import { makeWorld, loadWorld, WORLD_DAYS, WORLD_FILES, WORLD_FORMAT, TEST_BUSINESS, TEST_SHOP, TEST_SHOP_KEY_STATUS_IDX, TEST_ISSUER, TEST_ISSUER_ID, TEST_SEAL_POLICY, TEST_CRL_URI, TEST_KEY_STATUS_URI,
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
  assert.match(about.TEST_ONLY, /Nothing in it is real: the authority, the issuer, the two businesses and their Business Keys are made up/);
  assert.deepEqual([about.made, about.ends], [NOW.toISOString(), at(WORLD_DAYS * 86400).toISOString()]);
  // The five private keys say what they are, and they are the files with `private` in their names.
  assert.deepEqual(names.filter((name) => name.includes('private')).sort(), [WORLD_FILES.authorityKey, WORLD_FILES.sealKey, WORLD_FILES.holderKey, WORLD_FILES.agentKey, WORLD_FILES.shopHolderKey].sort());
  for (const name of [WORLD_FILES.authorityKey, WORLD_FILES.sealKey, WORLD_FILES.holderKey, WORLD_FILES.agentKey, WORLD_FILES.shopHolderKey]) {
    const file = JSON.parse(fs.readFileSync(path.join(world.folder, name), 'utf8'));
    assert.match(file.TEST_ONLY, /TEST world.*Never commit it/);
    assert.equal(typeof file.jwk.d, 'string');
    // Readable by their owner only, whatever the umask (a mode of the file system that has modes).
    if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(world.folder, name)).mode & 0o077, 0, name);
  }
  if (process.platform !== 'win32') assert.equal(fs.statSync(world.folder).mode & 0o077, 0, 'the folder');
});

test('the key of a world as signed: registered names at the top level, its own members in `obt`, the digests one level down', async () => {
  const { KEY_TOP } = await checkerModule('');
  for (const key of [world.key, world.shop.key]) {
    const signed = payloadOf(key);
    assert.deepEqual(Object.keys(signed), ['iss', 'iss_reg_id', 'vct', 'vct#integrity', 'iat', 'nbf', 'exp', 'cnf', 'status', 'obt', '_sd_alg']);
    assert.ok(Object.keys(signed).every((n) => n === 'obt' || KEY_TOP.includes(n)));
    assert.deepEqual(Object.keys(signed.obt), ['rev_id', 'business', 'facts', 'checked']);
    assert.deepEqual([signed.obt.business._sd.length, signed.obt.facts._sd.length, signed.obt.checked._sd.length, Object.hasOwn(signed.obt, '_sd'), Object.hasOwn(signed, '_sd')], [7, 4, 9, false, false]);
  }
  // The checker's answer holds the same claims as ONE flat object: every reader keeps its paths.
  const r = await check(world, await world.presentKey({ audience: AUD, nonce: 'nonce-1', now: NOW }));
  assert.deepEqual([Object.hasOwn(r.claims, 'obt'), typeof r.claims.rev_id, r.claims.business.country, Object.hasOwn(r.claims.business, '_sd')], [false, 'string', TEST_BUSINESS.country, false]);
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
  const standard = [claims.vct, ...Object.values(claims.obt.checked).filter((v) => v && v.evidence).map((v) => v.evidence.type)];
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
  // The permit as signed: its times at the top level, and its own members (`ts12`, `acts`) in `obt` (the naming rule).
  assert.deepEqual(Object.keys(claims.obt), ['rev_id', 'agent', 'acts', 'ts12', 'approval']);
  assert.deepEqual([claims.adm_exp, claims.exp, claims.obt.ts12.end_date], [Math.floor(end / 86400) * 86400 - 1, end, new Date((Math.floor(end / 86400) * 86400 - 1) * 1000).toISOString().slice(0, 10)]);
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
  assert.match(checked.stdout, /^the key shows: country = PT; legal_form = sole_trader; name = Test Trader \(not real\); tax_id = PT000000000; vat_id = PT000000000$/m);
  // Then the test shop's key, a test deal and a cancel note, each by the reference checker.
  assert.match(checked.stdout, /\nthe test shop's key: valid\na test deal, each step as its receiver checks it: request ok, quote ok, accept ok\nthe shop's got note for the accept: ok\na cancel note for the test permit: ok; the permit after a receiver took it: permit_cancelled\na test mandate export, replayed: ok; its steps: ok \(the shop's got note\), ok \(the shop's got note\), approved \(the business's own word\)\nthe same export with the large accept not approved: breach\n$/);
  assert.match(made.stdout, /TEST-shop-holder-key\.private\.json {3}a private key of this TEST world: never commit it/);
  assert.match(made.stdout, /The test shop's Business Key is TEST-shop-business-key\.sd-jwt: a made-up company/);
  const hidden = run('check.mjs', folder, '--hide', 'name,vat_id');
  assert.equal(hidden.status, 0);
  assert.match(hidden.stdout, /^the key shows: country = PT; legal_form = sole_trader; tax_id = PT000000000$/m);
  const second = run('make.mjs', folder);
  assert.deepEqual([second.status, second.stdout], [1, '']);
  assert.match(second.stderr, /holds files already: a world is made in a folder of its own\n$/);
  for (const bad of [[], ['a', 'b'], ['--help']]) assert.equal(run('make.mjs', ...bad).status, 1, bad.join(' '));
  assert.equal(run('check.mjs', path.join(ROOT, 'no-such-world')).status, 1);
  assert.equal(run('check.mjs', folder, '--hide', 'country').status, 1);
});

// ---- the test shop, a test deal, the notes of the other side, and a cancel note ----
const { checkStep } = await checkerModule('step');
const { checkGot, checkCancelGot } = await checkerModule('got');
const { checkRefused } = await checkerModule('refused');
const { checkCancelNote, makeCancelStore, takeCancel } = await checkerModule('cancel');
const { receiveCall } = await checkerModule('receive');
const T = Math.floor(NOW.getTime() / 1000);
const ENDS = T + WORLD_DAYS * 86400;
/** What a receiver holds of a key that it checked, as the step check takes it. */
const BUSINESS = { keyDigest: world.keyDigest, publicKey: world.holderJwk, exp: ENDS };
const SHOP = { keyDigest: world.shop.keyDigest, publicKey: world.shop.holderJwk, exp: ENDS };
/** What a receiver's own record says for a step of the test deal (Part 11 OBT-TRM-9-07). */
const RECORD = { seller: world.shop.keyDigest, dealHeld: false, dealDeclined: false, answeredOpen: true, answeredSignerValid: true };
const bytes = (text) => new TextEncoder().encode(text);

test('the test shop: a second made-up business under the same test issuer, with its own place in the status list', async () => {
  const r = await check(world, await world.shop.presentKey({ audience: AUD, nonce: 'nonce-1', now: NOW }));
  assert.deepEqual([r.verdict, r.complete, r.status, r.holderBound], ['valid', true, 'valid', true]);
  assert.deepEqual({ ...r.claims.business }, { ...TEST_SHOP });
  assert.deepEqual([TEST_SHOP.tax_id, TEST_SHOP.name, TEST_SHOP.legal_form], ['PT000000001', 'Test Shop (not real)', 'company']);
  assert.notEqual(world.shop.keyDigest, world.keyDigest);
  assert.deepEqual(payloadOf(world.shop.key).status.status_list, { idx: TEST_SHOP_KEY_STATUS_IDX, uri: TEST_KEY_STATUS_URI });
  // The shop's key is shown by the shop's holder key only: the business's holder cannot show it.
  const hidden = await check(world, await world.shop.presentKey({ audience: AUD, nonce: 'nonce-1', hide: ['name', 'vat_id'], now: NOW }));
  assert.deepEqual([hidden.verdict, hidden.claims.business.name, hidden.claims.business.tax_id], ['valid', undefined, 'PT000000001']);
  // On a list where the shop's key is cancelled, the shop's key reads invalid and the business's does not; and the other way.
  const shopList = { fetchStatusList: async () => world.shop.statusList({ now: NOW, cancelled: true }) };
  assert.deepEqual([(await checkKey(world.shop.key, { ...world.checkOptions({ now: NOW }), checkClaims: checkKeyClaims, ...shopList })).status, (await checkKey(world.key, { ...world.checkOptions({ now: NOW }), checkClaims: checkKeyClaims, ...shopList })).status], ['invalid', 'valid']);
  const ownList = { fetchStatusList: async () => world.statusList({ now: NOW, cancelled: true }) };
  assert.deepEqual([(await checkKey(world.shop.key, { ...world.checkOptions({ now: NOW }), checkClaims: checkKeyClaims, ...ownList })).status, (await checkKey(world.key, { ...world.checkOptions({ now: NOW }), checkClaims: checkKeyClaims, ...ownList })).status], ['valid', 'invalid']);
});

for (const version of [0, 1]) {
  test(`a test deal of version ${version}: the reference checker takes each step, as its receiver checks it`, async () => {
    const d = await world.deal({ now: NOW, version });
    assert.deepEqual([d.request, d.quote, d.accept].map((x) => tokenOf(x.compact).header), Array(3).fill({ alg: 'ES256', typ: version === 0 ? 'obt-step+jwt' : 'obt-step-1+jwt' }));
    // This world starts at NOW: no step is dated before the start of the world, so each of the three is dated NOW.
    assert.deepEqual([d.request.members.iat, d.quote.members.iat, d.accept.members.iat, d.quote.members.until], [T, T, T, T + 7 * 86400]);
    // An hour into the world: the request two minutes before `now`, the quote one minute before, the accept at `now`.
    const later = await world.deal({ now: at(3600), version });
    assert.deepEqual([later.request.members.iat, later.quote.members.iat, later.accept.members.iat, later.quote.members.until], [T + 3480, T + 3540, T + 3600, T + 3540 + 7 * 86400]);
    assert.equal((await checkStep(later.accept.compact, { receivedAt: T + 3600, signer: BUSINESS, own: [world.shop.keyDigest], answered: later.quote.compact, record: RECORD })).code, 'ok');
    assert.deepEqual([d.quote.members.answers, d.accept.members.answers, d.accept.members.deal], [d.request.digest, d.quote.digest, d.deal]);
    const request = await checkStep(d.request.compact, { receivedAt: T, signer: BUSINESS, own: [world.shop.keyDigest], record: RECORD, terms: bytes(d.texts.request) });
    const quote = await checkStep(d.quote.compact, { receivedAt: T, signer: SHOP, own: [world.keyDigest], answered: d.request.compact, record: RECORD, terms: bytes(d.texts.quote) });
    const accept = await checkStep(d.accept.compact, { receivedAt: T, signer: BUSINESS, own: [world.shop.keyDigest], answered: d.quote.compact, record: RECORD });
    for (const [r, step] of [[request, d.request], [quote, d.quote], [accept, d.accept]]) assert.deepEqual([r.ok, r.code, r.version, r.digest, r.complete], [true, 'ok', version, step.digest, true], JSON.stringify(r));
    // Each step is its signer's: the other key does not pass.
    assert.equal((await checkStep(d.accept.compact, { receivedAt: T, signer: SHOP, own: [world.shop.keyDigest], answered: d.quote.compact, record: RECORD })).ok, false);
    // The terms documents are the ones that the steps name.
    assert.equal((await checkStep(d.quote.compact, { receivedAt: T, signer: SHOP, own: [world.keyDigest], answered: d.request.compact, record: RECORD, terms: bytes(d.texts.request) })).ok, false);
    // Each deal has an id of its own.
    assert.notEqual((await world.deal({ now: NOW, version })).deal, d.deal);
    // The test agent signs the business's steps of this version too.
    const permit = await permitCheck(world, await world.presentPermit({ audience: AUD, nonce: 'nonce-1', now: NOW }));
    const byAgent = await world.deal({ now: NOW, version, withAgent: true });
    assert.deepEqual((await checkStep(byAgent.accept.compact, { receivedAt: T, signer: permit.signer, own: [world.shop.keyDigest], answered: byAgent.quote.compact, record: RECORD })).code, 'ok');
  });
}

test('a deal late in the life of a world: the quote ends with the world, and the checker takes it', async () => {
  // A quote is open for 7 days, and a step does not outlive its key: from day 23 the quote ends with the world.
  for (const days of [22, 24, 29]) {
    const now = at(days * 86400); const t = T + days * 86400;
    const d = await world.deal({ now });
    assert.equal(d.quote.members.until, Math.min(t - 60 + 7 * 86400, ENDS), `day ${days}`);
    const quote = await checkStep(d.quote.compact, { receivedAt: t, signer: SHOP, own: [world.keyDigest], answered: d.request.compact, record: RECORD });
    assert.deepEqual([quote.ok, quote.code], [true, 'ok'], `day ${days}: ${JSON.stringify(quote)}`);
    assert.equal((await checkStep(d.accept.compact, { receivedAt: t, signer: BUSINESS, own: [world.shop.keyDigest], answered: d.quote.compact, record: RECORD })).code, 'ok', `day ${days}`);
  }
});

test('a deal is made in the life of the world: not before its start, and not at or after its end', async () => {
  // The last second of the world: a deal is made, and the checker takes its quote and its accept.
  const last = ENDS - 1;
  const d = await world.deal({ now: new Date(last * 1000) });
  assert.deepEqual([d.accept.members.iat, d.quote.members.iat, d.quote.members.until], [last, last - 60, ENDS]);
  assert.equal((await checkStep(d.quote.compact, { receivedAt: last, signer: SHOP, own: [world.keyDigest], answered: d.request.compact, record: RECORD })).code, 'ok');
  // At its end the keys have ended: no deal, and the message says what to do.
  for (const now of [new Date(ENDS * 1000), at(40 * 86400)]) await assert.rejects(world.deal({ now }), /^RangeError: this world ended on 2027-03-31: make a new one$/);
  await assert.rejects(world.deal({ now: at(-1) }), /^RangeError: this world starts on 2027-03-01: `now` is before it$/);
  await assert.rejects(world.deal({ now: 'today' }), TypeError);
});

test('a deal with an amount and a currency of the caller\'s', async () => {
  const d = await world.deal({ now: NOW, amount: '75.50', currency: 'USD' });
  assert.deepEqual([d.quote.members.amount, d.quote.members.currency], ['75.50', 'USD']);
  assert.equal((await checkStep(d.quote.compact, { receivedAt: T, signer: SHOP, own: [world.keyDigest], answered: d.request.compact, record: RECORD })).code, 'ok');
  assert.deepEqual([typeof d.texts.request, typeof d.texts.quote], ['string', 'string']);
});

test('the test agent signs the business\'s steps of a deal, under the test permit', async () => {
  const d = await world.deal({ now: NOW, withAgent: true });
  assert.deepEqual([d.request.members.permit, d.accept.members.permit, d.quote.members.permit], [world.permitDigest, world.permitDigest, undefined]);
  const permit = await permitCheck(world, await world.presentPermit({ audience: AUD, nonce: 'nonce-1', now: NOW }));
  assert.equal(permit.verdict, 'valid');
  const r = await checkStep(d.accept.compact, { receivedAt: T, signer: permit.signer, own: [world.shop.keyDigest], answered: d.quote.compact, record: RECORD });
  assert.deepEqual([r.ok, r.code], [true, 'ok'], JSON.stringify(r));
  // The business's own key did not sign it.
  assert.equal((await checkStep(d.accept.compact, { receivedAt: T, signer: BUSINESS, own: [world.shop.keyDigest], answered: d.quote.compact, record: RECORD })).ok, false);
});

test('signStep signs what it is given, by the signer that is named; it checks no payload', async () => {
  const d = await world.deal({ now: NOW });
  // A step that a receiver must refuse: an accept of the business's own request.
  const bad = await world.signStep({ kind: 'accept', deal: d.deal, answers: d.request.digest, from: world.keyDigest, to: world.shop.keyDigest, iat: T });
  assert.equal((await checkStep(bad.compact, { receivedAt: T, signer: BUSINESS, own: [world.shop.keyDigest], answered: d.request.compact, record: RECORD })).ok, false);
  assert.equal(bad.digest, `sha256:${Buffer.from(await globalThis.crypto.subtle.digest('SHA-256', bytes(bad.compact.slice(0, bad.compact.lastIndexOf('.'))))).toString('base64url')}`);
  // The payload is signed as given; only the agent's step gets the test permit, when it names none.
  assert.deepEqual(tokenOf(bad.compact).payload, bad.payload);
  // The two levels (the naming rule, Part 0): `iat` at the top level, every other member in `obt`; and the same as one object.
  assert.deepEqual(bad.payload, { iat: T, obt: { kind: 'accept', deal: d.deal, answers: d.request.digest, from: world.keyDigest, to: world.shop.keyDigest } });
  assert.deepEqual(bad.members, { iat: T, kind: 'accept', deal: d.deal, answers: d.request.digest, from: world.keyDigest, to: world.shop.keyDigest });
  assert.deepEqual((await world.signStep({ kind: 'standing', from: world.shop.keyDigest, status: { status_list: { idx: 1, uri: 'https://shop.example/s' } }, iat: T }, { by: 'shop' })).payload, { status: { status_list: { idx: 1, uri: 'https://shop.example/s' } }, iat: T, obt: { kind: 'standing', from: world.shop.keyDigest } });
  // `asGiven`: the object is signed as it is. So a developer makes a step in the form of before the rule, which a receiver refuses.
  const old = await world.signStep({ kind: 'accept', deal: d.deal, answers: d.quote.digest, from: world.keyDigest, to: world.shop.keyDigest, iat: T }, { asGiven: true });
  assert.deepEqual(Object.keys(old.payload), ['kind', 'deal', 'answers', 'from', 'to', 'iat']);
  assert.deepEqual((({ ok, code }) => [ok, code])(await checkStep(old.compact, { receivedAt: T, signer: BUSINESS, own: [world.shop.keyDigest], answered: d.quote.compact, record: RECORD })), [false, 'bad_payload']);
  // Each registered JWT name goes to the top level, where the rule puts it (a step holds two of them: a step with
  // another one is in its two levels, and a receiver refuses it). The kit's list is the checker's.
  const { TOP_NAMES, EAA_NAMES, readClaims } = await import('../../obt-checker/src/obtClaim.mjs');
  for (const name of [...TOP_NAMES, ...EAA_NAMES]) assert.deepEqual((await world.signStep({ kind: 'x', [name]: 1 })).payload, { [name]: 1, obt: { kind: 'x' } }, name);
  const withExp = await world.signStep({ kind: 'accept', deal: d.deal, answers: d.quote.digest, from: world.keyDigest, to: world.shop.keyDigest, iat: T, exp: T + 60 });
  assert.equal(readClaims(withExp.payload, ['iat', 'status', 'exp']).ok, true);
  assert.deepEqual((({ ok, code }) => [ok, code])(await checkStep(withExp.compact, { receivedAt: T, signer: BUSINESS, own: [world.shop.keyDigest], answered: d.quote.compact, record: RECORD })), [false, 'bad_payload']);
  // A member with any name is a member: `__proto__` is signed in `obt`, and sets nothing.
  const odd = await world.signStep(JSON.parse('{"kind":"x","iat":1,"__proto__":{"kind":"y"}}'));
  assert.equal(Buffer.from(odd.compact.split('.')[1], 'base64url').toString('utf8'), '{"iat":1,"obt":{"kind":"x","__proto__":{"kind":"y"}}}');
  // `asGiven` adds nothing: the agent's step then names no permit.
  assert.deepEqual((await world.signStep({ iat: 1, obt: { kind: 'x' } }, { by: 'agent', asGiven: true })).payload, { iat: 1, obt: { kind: 'x' } });
  assert.equal(typeof (await world.signStep({ kind: 'x', iat: 1 }, { by: 'agent' })).payload.obt.permit, 'string');
  // The members hold no `obt`: the kit makes it.
  await assert.rejects(world.signStep({ iat: T, obt: { kind: 'request' } }), /give no `obt`/);
  await assert.rejects(world.signStep({ kind: 'request' }, { asGiven: 'yes' }), TypeError);
  assert.equal((await world.signStep({ kind: 'request' }, { by: 'agent' })).members.permit, world.permitDigest);
  assert.equal((await world.signStep({ kind: 'request', permit: 'obt-permit:sha256:another' }, { by: 'agent' })).members.permit, 'obt-permit:sha256:another');
  assert.equal((await world.signStep({ kind: 'request' }, { by: 'shop' })).members.permit, undefined);
  for (const [payload, o] of [[null, {}], ['a step', {}], [[], {}], [{}, { version: 2 }], [{}, { by: 'someone' }], [{}, { by: 7 }]]) await assert.rejects(world.signStep(payload, o), TypeError);
  // The answered payload is the payload as signed: no object of the caller's, and with no member that JSON does not hold.
  const mine = { kind: 'request', left: undefined };
  const signed = await world.signStep(mine);
  mine.kind = 'changed';
  assert.deepEqual([signed.payload, tokenOf(signed.compact).payload, signed.members], [{ obt: { kind: 'request' } }, { obt: { kind: 'request' } }, { kind: 'request' }]);
});

test('the notes of the other side: a got note and a refusal note of the step\'s receiver', async () => {
  const d = await world.deal({ now: NOW });
  const got = await world.gotNote(d.accept, { at: at(1) });
  // Every member of a note is OBT's own: it is in `obt` (the naming rule, Part 0).
  assert.deepEqual(tokenOf(got), { header: { alg: 'ES256', typ: 'obt-got+jwt' }, payload: { obt: { got: d.accept.digest, at: T + 1, from: world.shop.keyDigest, to: world.keyDigest } } });
  const g = await checkGot(got, { step: d.accept.compact, signer: SHOP, sentAt: T, answeredAt: T + 2 });
  assert.deepEqual([g.ok, g.code, g.complete], [true, 'ok', true], JSON.stringify(g));
  // The step in its compact form is taken as well; the business signs the note for a step that it got.
  assert.equal((await checkGot(await world.gotNote(d.quote.compact, { at: at(1) }), { step: d.quote.compact, signer: BUSINESS })).ok, true);
  // A note is for its own step, and it is the shop's: another step, and the business's key, do not pass.
  assert.equal((await checkGot(got, { step: d.request.compact, signer: SHOP })).ok, false);
  assert.equal((await checkGot(got, { step: d.accept.compact, signer: BUSINESS })).ok, false);
  // The test agent's permit has no act `got`: a checker refuses a got note that the agent signs.
  const permit = await permitCheck(world, await world.presentPermit({ audience: AUD, nonce: 'nonce-1', now: NOW }));
  const byAgent = await checkGot(await world.gotNote(d.quote, { by: 'agent', at: at(1) }), { step: d.quote.compact, signer: permit.signer });
  assert.deepEqual([byAgent.ok, byAgent.code], [false, 'act_not_permitted']);
  // A refusal note names the code that the receiver refused the step for.
  const refused = await world.refusalNote(d.accept, 'answered_closed', { at: at(1) });
  assert.deepEqual(tokenOf(refused), { header: { alg: 'ES256', typ: 'obt-refused+jwt' }, payload: { obt: { refused: d.accept.digest, code: 'answered_closed', at: T + 1, from: world.shop.keyDigest, to: world.keyDigest } } });
  const r = await checkRefused(refused, { step: d.accept.compact, signer: SHOP });
  assert.deepEqual([r.ok, r.code, r.stepCode, r.word], [true, 'ok', 'answered_closed', 'final'], JSON.stringify(r));
  await assert.rejects(world.refusalNote(d.accept, ''), TypeError);
  await assert.rejects(world.gotNote('not a step'), TypeError);
  await assert.rejects(world.gotNote(d.accept, { at: 'soon' }), /^TypeError: at is a Date that holds a time$/);
  await assert.rejects(world.gotNote({ compact: 7 }), TypeError);
  // A step to a business that is not of this world: the caller names who signs.
  const away = await world.signStep({ kind: 'request', from: world.keyDigest, to: 'obt-key:sha256:another' });
  await assert.rejects(world.gotNote(away), /not of this world/);
  assert.equal(tokenOf(await world.gotNote(away, { by: 'shop' })).payload.obt.from, world.shop.keyDigest);
});

test('a call over HTTP that carries a step: the receiver takes the step, and its got note passes the sender\'s check', async () => {
  const d = await world.deal({ now: NOW });
  const { store, options } = receiverOf(world);
  const taken = [];
  const call = await world.httpCall({ target: '/obt/door', audience: AUD, nonce: await store.give(), steps: [d.accept.compact], now: NOW });
  assert.deepEqual(call.fields.map(([name]) => name), ['OBT-Step', 'OBT-Key']);
  const r = await receiveCall(call, {
    ...options, own: [world.shop.keyDigest],
    recordOf: async () => ({ answered: d.quote.compact, record: RECORD }),
    signGot: async ({ at: when }) => world.gotNote(d.accept, { at: new Date(when * 1000) }),
    take: async (x) => { taken.push(x.digest); },
    giveNonce: () => store.give(),
  });
  assert.deepEqual([r.ok, r.code, r.got.length, taken], [true, 'ok', 1, [d.accept.digest]], JSON.stringify(r));
  const g = await checkGot(r.got[0], { step: d.accept.compact, signer: SHOP, sentAt: T - 1, answeredAt: T + 1 });
  assert.deepEqual([g.ok, g.code], [true, 'ok']);
  for (const steps of [[], 'a step', [7], ['']]) await assert.rejects(world.httpCall({ target: '/obt/door', audience: AUD, nonce: 'n', steps }), TypeError);
  // The agent's call carries the agent's step: the receiver holds the permit as the step's signer.
  const byAgent = await world.deal({ now: NOW, withAgent: true });
  const agentTaken = [];
  const agentCall = await receiveCall(await world.httpCall({ target: '/obt/door', audience: AUD, nonce: await store.give(), steps: [byAgent.accept.compact], withPermit: true, now: NOW }), {
    ...options, own: [world.shop.keyDigest],
    recordOf: async () => ({ answered: byAgent.quote.compact, record: RECORD }),
    signGot: async ({ at: when }) => world.gotNote(byAgent.accept, { at: new Date(when * 1000) }),
    take: async (x) => { agentTaken.push(x.digest); },
    giveNonce: () => store.give(),
  });
  assert.deepEqual([agentCall.ok, agentCall.code, agentTaken], [true, 'ok', [byAgent.accept.digest]], JSON.stringify(agentCall));
  // A step of the shop in a call of the business is not from the caller.
  const wrong = await receiveCall(await world.httpCall({ target: '/obt/door', audience: AUD, nonce: await store.give(), steps: [d.quote.compact], now: NOW }), {
    ...options, own: [world.keyDigest], recordOf: async () => ({ answered: d.request.compact, record: RECORD }), signGot: async () => { throw new Error('no step is taken'); }, take: async () => {}, giveNonce: () => store.give() });
  assert.deepEqual([wrong.ok, wrong.problems.map((x) => x.code)], [false, ['not_from_caller']]);
  // Two steps in one call: one field, the steps in their order, with a comma and no space (Part 4 5.1-01).
  const two = await world.httpCall({ target: '/obt/door', audience: AUD, nonce: await store.give(), steps: [d.accept.compact, d.request.compact], withPermit: true, now: NOW });
  assert.deepEqual([two.fields.map(([name]) => name), two.fields[0][1]], [['OBT-Step', 'OBT-Key', 'OBT-Permit'], `${d.accept.compact},${d.request.compact}`]);
});

test('a cancel note for the test permit: a receiver takes it, and from then it refuses the permit', async () => {
  const cancel = await world.cancelNote({ now: NOW });
  // A cancel note: `iat` (a registered name) at the top level; `from` and `permit` (OBT's own) in `obt`.
  assert.deepEqual(tokenOf(cancel.compact), { header: { alg: 'ES256', typ: 'obt-cancel+jwt' }, payload: { iat: T, obt: { from: world.keyDigest, permit: world.permitDigest } } });
  const key = { keyDigest: world.keyDigest, publicKey: world.holderJwk };
  const note = await checkCancelNote(cancel.compact, { signer: key, now: NOW });
  assert.deepEqual([note.ok, note.code, note.from, note.permit, note.digest], [true, 'ok', world.keyDigest, world.permitDigest, cancel.digest], JSON.stringify(note));
  // Only the business's holder key signs one: not its agent, and not the shop.
  for (const by of ['agent', 'shop']) assert.equal((await checkCancelNote((await world.cancelNote({ now: NOW, by })).compact, { signer: key, now: NOW })).ok, false, by);
  // Before the note the permit is valid. After the receiver took the note, it is refused, whatever the status list says.
  const shown = await world.presentPermit({ audience: AUD, nonce: 'nonce-1', now: NOW });
  const store = makeCancelStore({ now: () => T });
  assert.equal((await permitCheck(world, shown, { cancelledAt: store.cancelledAt })).verdict, 'valid');
  // The shop's door takes the note, and signs a got note for it.
  const door = await takeCancel(cancel.compact, { now: NOW, takes: true, own: world.shop.keyDigest, keyOf: async (from) => (from === world.keyDigest ? key : null), store,
    signGot: async ({ at: when }) => world.gotNote(cancel, { at: new Date(when * 1000) }) });
  assert.deepEqual([door.ok, door.code], [true, 'ok'], JSON.stringify(door));
  const after = await permitCheck(world, shown, { cancelledAt: store.cancelledAt });
  assert.deepEqual([after.verdict, stepOf(after, 'status')], ['do_not_rely', [false, 'permit_cancelled']]);
  // The got note of the one that took it names the cancel note, and passes the business's check of it.
  const got = await world.gotNote(cancel, { at: at(1) });
  assert.deepEqual(tokenOf(got).payload, { obt: { note: cancel.digest, at: T + 1, from: world.shop.keyDigest, to: world.keyDigest } });
  const g = await checkCancelGot(got, { cancel: cancel.compact, signer: SHOP, sentAt: T, answeredAt: T + 2 });
  assert.deepEqual([g.ok, g.code, g.note], [true, 'ok', cancel.digest], JSON.stringify(g));
  assert.deepEqual(typeof door.got === 'string' ? (await checkCancelGot(door.got, { cancel: cancel.compact, signer: SHOP })).ok : 'no got note in the answer', true);
  // A cancel note gets no refusal note.
  await assert.rejects(world.refusalNote(cancel, 'not_taken'), TypeError);
});

test('a world with no test shop still loads: its key and its agent work, and what needs the shop says so', async () => {
  const folder = place();
  // By the clock, as the command reads the world by the clock.
  const now = new Date();
  await makeWorld(folder, { now });
  // As the kit before made it: no files of the shop, and no place of the shop in the world's own file.
  fs.unlinkSync(path.join(folder, WORLD_FILES.shopKey)); fs.unlinkSync(path.join(folder, WORLD_FILES.shopHolderKey));
  const aboutFile = path.join(folder, WORLD_FILES.world);
  const { shopKeyStatusIdx: _idx, ...about } = JSON.parse(fs.readFileSync(aboutFile, 'utf8'));
  fs.writeFileSync(aboutFile, `${JSON.stringify(about, null, 1)}\n`);
  const old = await loadWorld(folder);
  assert.equal(old.shop, null);
  assert.equal((await check(old, await old.presentKey({ audience: AUD, nonce: 'nonce-1', now }), { now })).verdict, 'valid');
  assert.equal((await permitCheck(old, await old.presentPermit({ audience: AUD, nonce: 'nonce-1', now }), { now })).verdict, 'valid');
  assert.equal((await checkCancelNote((await old.cancelNote({ now })).compact, { signer: { keyDigest: old.keyDigest, publicKey: old.holderJwk }, now })).ok, true);
  assert.equal(typeof (await old.signStep({ kind: 'request' })).compact, 'string');
  // What the kit of before gave works as before: a call, a list on which the key is cancelled, a got note of the business.
  const oldCall = await old.httpCall({ target: '/orders', audience: AUD, nonce: 'nonce-of-the-receiver-1', withPermit: true, now });
  assert.deepEqual(oldCall.fields.map(([name]) => name), ['OBT-Key', 'OBT-Permit']);
  assert.equal((await check(old, await old.presentKey({ audience: AUD, nonce: 'nonce-1', now }), { now, fetchStatusList: async () => old.statusList({ now, cancelled: true }) })).status, 'invalid');
  const toOld = await old.signStep({ kind: 'quote', from: 'obt-key:sha256:another', to: old.keyDigest });
  assert.equal(tokenOf(await old.gotNote(toOld, { at: now })).payload.obt.from, old.keyDigest);
  await assert.rejects(old.deal(), /no test shop/);
  await assert.rejects(old.mandateExport(), /no test shop/);
  await assert.rejects(old.signStep({}, { by: 'shop' }), /no test shop/);
  await assert.rejects(old.gotNote(await old.cancelNote({ now })), /no test shop/);
  // The command says so too, and still says valid for the key.
  const checked = spawnSync(process.execPath, [path.join(HERE, '..', 'check.mjs'), folder], { encoding: 'utf8' });
  assert.equal(checked.status, 0);
  assert.match(checked.stdout, /\nthis world has no test shop \(an earlier kit made it\): make a new world to try a test deal\n$/);
});

test('a call FROM the test shop: the business\'s receiver takes the shop\'s quote', async () => {
  const d = await world.deal({ now: NOW });
  const { store, options } = receiverOf(world);
  const taken = [];
  const call = await world.shop.httpCall({ target: '/obt/door', audience: AUD, nonce: await store.give(), steps: [d.quote.compact], now: NOW });
  assert.deepEqual(call.fields.map(([name]) => name), ['OBT-Step', 'OBT-Key']);
  const r = await receiveCall(call, {
    ...options, own: [world.keyDigest],
    recordOf: async () => ({ answered: d.request.compact, record: RECORD }),
    signGot: async ({ at: when }) => world.gotNote(d.quote, { at: new Date(when * 1000) }),
    take: async (x) => { taken.push(x.digest); },
    giveNonce: () => store.give(),
  });
  assert.deepEqual([r.ok, r.code, r.call.keyDigest, taken], [true, 'ok', world.shop.keyDigest, [d.quote.digest]], JSON.stringify(r));
  assert.equal((await checkGot(r.got[0], { step: d.quote.compact, signer: BUSINESS })).ok, true);
  // The shop has no agent; and it keeps members of its own key back as the business does.
  await assert.rejects(world.shop.httpCall({ target: '/obt/door', audience: AUD, nonce: 'n', withPermit: true }), /the test shop has no agent/);
  const hidden = await checkCall(await world.shop.httpCall({ target: '/catalog', method: 'GET', audience: AUD, nonce: await store.give(), hide: ['name'], now: NOW }), options);
  assert.deepEqual([hidden.ok, hidden.keyDigest], [true, world.shop.keyDigest]);
});

test('the status lists: each function answers a promise; the two keys are cancelled apart, or both', async () => {
  // A wrong argument rejects (it does not throw at once): as before the test shop was added.
  for (const list of [world.statusList, world.permitStatusList, world.shop.statusList]) await assert.rejects(list(null), TypeError);
  const statusOf = async (key, list) => (await checkKey(key, { ...world.checkOptions({ now: NOW }), checkClaims: checkKeyClaims, fetchStatusList: async () => list })).status;
  const shopOnly = await world.statusList({ now: NOW, shopCancelled: true });
  assert.deepEqual([await statusOf(world.key, shopOnly), await statusOf(world.shop.key, shopOnly)], ['valid', 'invalid']);
  const both = await world.statusList({ now: NOW, cancelled: true, shopCancelled: true });
  assert.deepEqual([await statusOf(world.key, both), await statusOf(world.shop.key, both)], ['invalid', 'invalid']);
});

test('a world of an earlier kit, with a Business Key in the form of before the naming rule, does not load', async () => {
  const folder = place();
  await makeWorld(folder, { now: NOW });
  const file = path.join(folder, WORLD_FILES.key);
  const [jwt, ...shown] = fs.readFileSync(file, 'utf8').split('~');
  const [header, body, signature] = jwt.split('.');
  const { obt, ...top } = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  fs.writeFileSync(file, [`${header}.${Buffer.from(JSON.stringify({ ...top, ...obt })).toString('base64url')}.${signature}`, ...shown].join('~'));
  await assert.rejects(loadWorld(folder), /^RangeError: .* a test world of an earlier test kit: .* Make a new world$/);
  // A key file that is no key, and no key file: other words, the same advice.
  fs.writeFileSync(file, 'not a key');
  await assert.rejects(loadWorld(folder), /^RangeError: .* holds no Business Key that can be read .* Make a new world$/);
  fs.unlinkSync(file);
  await assert.rejects(loadWorld(folder), /^RangeError: .* holds no Business Key that can be read .* Make a new world$/);
});

test('a world with one of the two files of the test shop is not whole: it does not load', async () => {
  for (const missing of [WORLD_FILES.shopKey, WORLD_FILES.shopHolderKey]) {
    const folder = place();
    await makeWorld(folder, { now: NOW });
    fs.unlinkSync(path.join(folder, missing));
    await assert.rejects(loadWorld(folder), /^RangeError: .* and not the other file of the test shop: the world is not whole/, missing);
  }
});

test('the check command on a world that has ended: the key is not valid, and one line says to make a new world', async () => {
  const folder = place();
  // A world that started 31 days ago by this machine's clock: it ended yesterday.
  await makeWorld(folder, { now: new Date(Date.now() - 31 * 86400 * 1000) });
  const checked = spawnSync(process.execPath, [path.join(HERE, '..', 'check.mjs'), folder], { encoding: 'utf8' });
  assert.deepEqual([checked.status, checked.stderr], [2, '']);
  assert.match(checked.stdout, /^verdict: (?!valid)/);
  assert.match(checked.stdout, /\nthis world ended on \d{4}-\d{2}-\d{2}: make a new one\n$/);
  assert.doesNotMatch(checked.stdout, /a test deal/);
});

// ---- a test mandate export, read by the reference replay ----
const { replayMandate } = await checkerModule('mandate-replay');
const mandateRules = await checkerModule('mandate-rules');
const { checkApproval } = await checkerModule('approval');
const HOUR = at(3600); const TH = T + 3600;
const json = (b64) => JSON.parse(Buffer.from(b64, 'base64url').toString('utf8'));
const shape = (r) => ({ verdict: r.verdict, steps: r.steps.map((x) => [x.step, x.code]), rests: r.steps.map((x) => x.rests), totals: r.steps.map((x) => x.totals.map((q) => [q.operand, q.steps, q.gotNote, q.refusalNote, q.ownWord, q.complete])) });

test('a test mandate export: the reference replay reads it as ok, and says what each step rests on', async () => {
  const made = await world.mandateExport({ now: HOUR });
  const r = await replayMandate(made.export, { rules: mandateRules, signerOf: made.signerOf });
  const { request, accept, largeAccept } = made.steps;
  assert.deepEqual(shape(r), {
    verdict: 'ok',
    steps: [[request.digest, 'ok'], [accept.digest, 'ok'], [largeAccept.digest, 'approved']],
    // The shop signed that it took the two steps of the first deal; the large accept rests on the business's own word.
    rests: [{ on: 'got_note', by: world.shop.keyDigest, at: TH - 477 }, { on: 'got_note', by: world.shop.keyDigest, at: TH - 357 }, { on: 'own_word', why: 'no_note' }],
    // The monthly total at each check: no step at the request; the small accept itself; then both accepts.
    totals: [[['obt:monthTotal', 0, 0, 0, 0, true]], [['obt:monthTotal', 1, 1, 0, 0, true]], [['obt:monthTotal', 2, 1, 0, 1, true]]],
  });
  assert.deepEqual([r.rests, r.notes, r.firstApprovers], [{ steps: 3, gotNote: 2, refusalNote: 0, ownWord: 1 }, { given: 2, problems: [] }, [made.approver.uid]]);
  assert.deepEqual(made.answers, { request: 'yes', accept: 'yes', largeAccept: 'ask' });
  // The export: one object in its form.
  const e = made.export;
  assert.deepEqual(Object.keys(e), ['type', 'mandates', 'approvals', 'kept', 'notes', 'record', 'timestamps']);
  assert.deepEqual([e.type, e.mandates.length, e.approvals.length, e.kept.length, e.notes.length, e.record.length, e.timestamps], ['obt-mandate-export-1', 1, 2, 5, 2, 8, []]);
  assert.deepEqual(e.record.map((line) => JSON.parse(line).event), ['mandate', 'checked', 'signed', 'checked', 'signed', 'checked', 'approved', 'signed']);
  assert.deepEqual(e.kept.map((k) => k.at), [TH - 478, TH - 415, TH - 358, TH - 235, TH - 29]);
  assert.equal(JSON.stringify(e), JSON.stringify(JSON.parse(JSON.stringify(e)))); // plain JSON: it can be written to a file as it is
  // The mandate: the test business's own, with the made-up rules and the test owner.
  const mandate = json(e.mandates[0]);
  assert.deepEqual([mandate.assigner, mandate.uid, mandate['obt:approvers'].length, mandate['obt:approvers'][0].uid], [world.keyDigest, made.mandate.uid, 1, made.approver.uid]);
  assert.deepEqual([mandate['obt:approvers'][0]['obt:origin'], mandate['obt:approvers'][0]['obt:rpId']], [TEST_OWNER_ORIGIN, TEST_OWNER_RP_ID]);
  assert.match(new URL(TEST_OWNER_ORIGIN).hostname, /\.example$/);
  assert.match(TEST_OWNER_RP_ID, /\.example$/);
  assert.deepEqual({ ...TEST_MANDATE }, { currency: 'EUR', alone: '500.00', month: '1000.00', small: '120.00', large: '900.00' });
  // Why each check answered as it did, as the record logs it: the large accept is over the limit for one accept, and
  // with the small one of the same month it takes the month over its total. The check read both accepts for that.
  const checks = e.record.map((line) => JSON.parse(line)).filter((x) => x.event === 'checked');
  assert.deepEqual(checks.map((x) => [x.answer, x.because, x.consent]), [['yes', [], undefined], ['yes', [], undefined], ['ask', ['month', 'price'], [made.approver.uid]]]);
  const alone = mandate.permission.find((p) => p.uid.endsWith('#alone')).constraint;
  assert.deepEqual([alone.find((c) => c.leftOperand === 'obt:amount').rightOperand['@value'], alone.find((c) => c.leftOperand === 'obt:monthTotal').rightOperand['@value']], [TEST_MANDATE.alone, TEST_MANDATE.month]);
  assert.deepEqual([made.steps.quote.members.amount, made.steps.largeQuote.members.amount], [TEST_MANDATE.small, TEST_MANDATE.large]);
  // The owner's approval of the large accept passes the reference check of an approval, with the key that the mandate names.
  const approval = await checkApproval(e.approvals[1], largeAccept.compact, { publicKey: made.approver.publicKey, origin: made.approver.origin, rpId: made.approver.rpId });
  assert.deepEqual([approval.ok, approval.code], [true, 'ok'], JSON.stringify(approval));
  // Each of the five steps is a step that its receiver's check takes, at the time that the export keeps for it, with
  // its terms document; and each of the shop's two notes passes the business's check of it.
  const st = made.steps;
  const taken = [
    await checkStep(st.request.compact, { receivedAt: TH - 478, signer: BUSINESS, own: [world.shop.keyDigest], record: RECORD, terms: bytes(made.texts.request) }),
    await checkStep(st.quote.compact, { receivedAt: TH - 415, signer: SHOP, own: [world.keyDigest], answered: st.request.compact, record: RECORD, terms: bytes(made.texts.quote) }),
    await checkStep(accept.compact, { receivedAt: TH - 358, signer: BUSINESS, own: [world.shop.keyDigest], answered: st.quote.compact, record: RECORD }),
    await checkStep(st.largeQuote.compact, { receivedAt: TH - 235, signer: SHOP, own: [world.keyDigest], record: RECORD, terms: bytes(made.texts.largeQuote) }),
    await checkStep(largeAccept.compact, { receivedAt: TH - 29, signer: BUSINESS, own: [world.shop.keyDigest], answered: st.largeQuote.compact, record: RECORD }),
  ];
  assert.deepEqual(taken.map((x) => [x.code, x.complete]), Array(5).fill(['ok', true]), JSON.stringify(taken.filter((x) => !x.ok)));
  assert.deepEqual(Object.keys(made.texts), ['request', 'quote', 'largeQuote']);
  const noted = [await checkGot(e.notes[0], { step: st.request.compact, signer: SHOP, sentAt: TH - 478, answeredAt: TH - 476 }), await checkGot(e.notes[1], { step: accept.compact, signer: SHOP, sentAt: TH - 358, answeredAt: TH - 356 })];
  assert.deepEqual(noted.map((x) => [x.code, x.complete]), [['ok', true], ['ok', true]]);
});

test('a test mandate export for a reader with no key of the shop: the same verdict and codes, and the notes are not checked', async () => {
  const made = await world.mandateExport({ now: HOUR });
  const [withKey, withNone] = [await replayMandate(made.export, { rules: mandateRules, signerOf: made.signerOf }), await replayMandate(made.export, { rules: mandateRules })];
  assert.deepEqual([withNone.verdict, withNone.steps.map((x) => x.code)], [withKey.verdict, withKey.steps.map((x) => x.code)]);
  assert.deepEqual(withNone.steps.map((x) => x.rests), [{ on: 'own_word', why: 'note_not_checked' }, { on: 'own_word', why: 'note_not_checked' }, { on: 'own_word', why: 'no_note' }]);
  assert.deepEqual(withNone.notes.problems, [{ note: 0, code: 'no_signer' }, { note: 1, code: 'no_signer' }]);
  // The hook gives the shop's key for a note of the shop, and nothing for any other signer.
  assert.deepEqual(made.signerOf({ from: world.shop.keyDigest }), { keyDigest: world.shop.keyDigest, publicKey: world.shop.holderJwk, exp: ENDS });
  for (const other of [{ from: world.keyDigest }, { from: world.shop.keyDigest, permit: world.permitDigest }, {}, null, 'a note']) assert.equal(made.signerOf(other), undefined);
  // With a time: only in the life of the shop's key. The same key as data, to keep beside a file.
  const note = { from: world.shop.keyDigest };
  assert.deepEqual([made.signerOf(note, T) !== undefined, made.signerOf(note, ENDS - 1) !== undefined, made.signerOf(note, T - 1), made.signerOf(note, ENDS), made.signerOf(note, 0), made.signerOf(note, 1.5), made.signerOf(note, 'now')], [true, true, undefined, undefined, undefined, undefined, undefined]);
  assert.deepEqual(made.shopSigner, { keyDigest: world.shop.keyDigest, publicKey: world.shop.holderJwk, nbf: T, exp: ENDS });
  const fromData = await replayMandate(JSON.parse(JSON.stringify(made.export)), { rules: mandateRules, signerOf: (p) => (p.from === made.shopSigner.keyDigest ? made.shopSigner : undefined) });
  assert.deepEqual(fromData.steps.map((x) => x.rests.on), ['got_note', 'got_note', 'own_word']);
});

test('a test mandate export with the large accept not approved: the replay says breach', async () => {
  const made = await world.mandateExport({ now: HOUR, unapproved: true });
  const r = await replayMandate(made.export, { rules: mandateRules, signerOf: made.signerOf });
  assert.deepEqual([r.verdict, r.steps.map((x) => x.code)], ['breach', ['ok', 'ok', 'breach']]);
  assert.match(r.steps[2].detail, /no approver it names approved this step/);
  assert.deepEqual([made.export.approvals.length, made.export.record.map((line) => JSON.parse(line).event)], [1, ['mandate', 'checked', 'signed', 'checked', 'signed', 'checked', 'signed']]);
  assert.deepEqual(made.answers, { request: 'yes', accept: 'yes', largeAccept: 'ask' });
  for (const unapproved of ['yes', 1, null]) await assert.rejects(world.mandateExport({ now: HOUR, unapproved }), /^TypeError: unapproved is true or false$/);
  for (const options of [null, 'now', 7]) await assert.rejects(world.mandateExport(options), /^TypeError: mandateExport takes its options as an object/);
});

test('each test mandate export has an owner, a mandate and deals of its own, and holds no private key', async () => {
  const [one, two] = [await world.mandateExport({ now: HOUR }), await world.mandateExport({ now: HOUR })];
  assert.notEqual(one.approver.uid, two.approver.uid);
  assert.notEqual(one.mandate.digest, two.mandate.digest);
  assert.notEqual(one.mandate.uid, two.mandate.uid);
  assert.notEqual(one.steps.request.members.deal, two.steps.request.members.deal);
  assert.notEqual(one.steps.request.members.deal, one.steps.largeQuote.members.deal);
  assert.match(one.mandate.uid, /^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  // What the call gives back holds public keys only: no member `d` of a private key, at any depth.
  const members = new Set();
  const walk = (o) => { if (o !== null && typeof o === 'object') for (const [k, v] of Object.entries(o)) { members.add(k); walk(v); } };
  walk(one); walk(json(one.export.mandates[0]));
  assert.equal(members.has('d'), false);
  // One passkey has one credential id: the owner's two approvals name the same one. Another export, another one.
  assert.equal(one.export.approvals[0].credentialId, one.export.approvals[1].credentialId);
  assert.notEqual(one.export.approvals[0].credentialId, two.export.approvals[0].credentialId);
  // Beside its one function, what the call gives back is plain data: it is its own JSON form (so it hides no key object).
  const { signerOf: _hook, ...data } = one;
  assert.deepEqual(JSON.parse(JSON.stringify(data)), data);
  // The call writes no file: the world's folder holds what it held.
  const before = fs.readdirSync(world.folder).sort();
  await world.mandateExport({ now: HOUR });
  assert.deepEqual(fs.readdirSync(world.folder).sort(), before);
  // An approval of one export approves nothing of another: the other mandate names another owner.
  const mixed = { ...two.export, approvals: one.export.approvals };
  assert.equal((await replayMandate(mixed, { rules: mandateRules, signerOf: two.signerOf })).verdict, 'version_not_approved');
});

test('a test mandate export is made in the life of the world: its first second, its last second, and not outside', async () => {
  for (const now of [NOW, new Date((ENDS - 1) * 1000)]) {
    const made = await world.mandateExport({ now });
    const r = await replayMandate(made.export, { rules: mandateRules, signerOf: made.signerOf });
    assert.deepEqual([r.verdict, r.steps.map((x) => x.code), r.steps.map((x) => x.rests.on)], ['ok', ['ok', 'ok', 'approved'], ['got_note', 'got_note', 'own_word']], now.toISOString());
    // No step and no entry is dated before the world's start, and no quote is open after its end.
    for (const k of made.export.kept) assert.ok(k.at >= T && k.at < ENDS, now.toISOString());
    for (const line of made.export.record) assert.ok(JSON.parse(line).at >= T, now.toISOString());
    for (const q of [made.steps.quote, made.steps.largeQuote]) assert.ok(q.members.iat >= T && q.members.until <= ENDS, now.toISOString());
  }
  await assert.rejects(world.mandateExport({ now: new Date(ENDS * 1000) }), /^RangeError: this world ended on 2027-03-31: make a new one$/);
  await assert.rejects(world.mandateExport({ now: at(-1) }), /^RangeError: this world starts on 2027-03-01: `now` is before it$/);
  await assert.rejects(world.mandateExport({ now: 'today' }), TypeError);
});

test('a test mandate export made just after the start of a month: the monthly total of the large accept counts that month only', async () => {
  // A world of its own, so that a month ends inside its life.
  const w = await makeWorld(place(), { now: new Date('2027-02-20T00:00:00Z') });
  // The small accept is checked on 28 February at 23:57, the large one on 1 March at 00:01.
  const made = await w.mandateExport({ now: new Date('2027-03-01T00:03:00Z') });
  const r = await replayMandate(made.export, { rules: mandateRules, signerOf: made.signerOf });
  assert.deepEqual([r.verdict, r.steps.map((x) => x.code)], ['ok', ['ok', 'ok', 'approved']]);
  assert.deepEqual(r.steps.map((x) => x.totals.map((q) => [q.steps, q.gotNote, q.ownWord, q.complete])), [[[0, 0, 0, true]], [[1, 1, 0, true]], [[1, 0, 1, true]]]);
  // In its own month the large accept is within the monthly total: the check names the price alone.
  assert.deepEqual(JSON.parse(made.export.record[5]).because, ['price']);
});

test('a test mandate export in the first minutes of a world, where only some of its times are held at the start', async () => {
  for (const seconds of [1, 30, 120, 360, 599]) {
    for (const unapproved of [false, true]) {
      const now = at(seconds);
      const made = await world.mandateExport({ now, unapproved });
      const r = await replayMandate(made.export, { rules: mandateRules, signerOf: made.signerOf });
      assert.deepEqual([r.verdict, r.steps.map((x) => x.code)], unapproved ? ['breach', ['ok', 'ok', 'breach']] : ['ok', ['ok', 'ok', 'approved']], `${seconds} s, unapproved ${unapproved}`);
      // The record's times never go back; nothing is dated before the world's start, or after `now`.
      const times = made.export.record.map((line) => JSON.parse(line).at);
      assert.deepEqual(times, [...times].sort((x, y) => x - y), `${seconds} s`);
      for (const time of [...times, ...made.export.kept.map((k) => k.at)]) assert.ok(time >= T && time <= T + seconds, `${seconds} s: ${time - T}`);
    }
  }
});

test('a test mandate export around the start of a month, second by second: which accepts the monthly total counts', async () => {
  const w = await makeWorld(place(), { now: new Date('2027-02-20T00:00:00Z') });
  const month = Math.floor(new Date('2027-03-01T00:00:00Z').getTime() / 1000);
  // The large accept is checked 120 s before `now`, the small one 360 s before it.
  for (const [seconds, total, because] of [[119, [2, 1, 1], ['month', 'price']], [120, [1, 0, 1], ['price']], [359, [1, 0, 1], ['price']], [360, [2, 1, 1], ['month', 'price']]]) {
    const made = await w.mandateExport({ now: new Date((month + seconds) * 1000) });
    const r = await replayMandate(made.export, { rules: mandateRules, signerOf: made.signerOf });
    assert.deepEqual([r.verdict, r.steps[2].totals.map((q) => [q.steps, q.gotNote, q.ownWord]), JSON.parse(made.export.record[5]).because], ['ok', [total], because], `${seconds} s after the start of the month`);
  }
});

test('a test mandate export changed by hand, as the README says: the replay names each change', async () => {
  const made = await world.mandateExport({ now: HOUR });
  const replay = (e) => replayMandate(e, { rules: mandateRules, signerOf: made.signerOf });
  const e = made.export;
  // One character of a line of the record.
  const line = e.record[3]; const changed = `${line.slice(0, -2)}${line.at(-2) === '1' ? '2' : '1'}}`;
  assert.equal((await replay({ ...e, record: [...e.record.slice(0, 3), changed, ...e.record.slice(4)] })).verdict, 'bad_record');
  // The first approval (of the mandate version) taken out.
  assert.equal((await replay({ ...e, approvals: e.approvals.slice(1) })).verdict, 'version_not_approved');
  // The large quote taken out of the kept steps: the replay cannot check the large accept.
  const r = await replay({ ...e, kept: e.kept.filter((k) => k.step !== made.steps.largeQuote.compact) });
  assert.deepEqual([r.verdict, r.steps.map((x) => x.code)], ['not_checked', ['ok', 'ok', 'not_checked']]);
});
