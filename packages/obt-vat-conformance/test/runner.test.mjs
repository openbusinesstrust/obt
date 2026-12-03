// The runner and the packs, with Node's own test runner (no dependency). An "oracle" adapter that answers each case
// with exactly its expectation passes everything; a broken one is caught member by member.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPacks, validatePack, compareAnswer, runConformance, endpointAdapter, VAT_DIRECTIVE_ELI, COVERS_FROM } from '../src/index.mjs';

const packs = loadPacks();

test('one file per pack: earlier versions are in packs/archive/, not read, and two files of one pack are refused', () => {
  const names = packs.map((p) => p.pack);
  assert.equal(new Set(names).size, names.length);
  const packsDir = fileURLToPath(new URL('../packs/', import.meta.url));
  // Every archived file is an earlier version of a pack that is read, never the version that is read.
  for (const f of readdirSync(join(packsDir, 'archive'))) {
    const old = JSON.parse(readFileSync(join(packsDir, 'archive', f), 'utf8'));
    const now = packs.find((p) => p.pack === old.pack);
    assert.ok(now, `${f}: no pack ${old.pack} is read`);
    assert.notEqual(old.version, now.version, `${f}: the version that is read does not belong in archive/`);
    assert.equal(f, `${old.pack}-${old.version}.json`);
  }
  const dir = mkdtempSync(join(tmpdir(), 'obt-packs-'));
  const one = packs.find((p) => p.pack === 'honesty');
  const { sha256: _sha, ...asFile } = one;
  writeFileSync(join(dir, 'honesty-1.json'), JSON.stringify(asFile));
  assert.equal(loadPacks(dir).length, 1);
  writeFileSync(join(dir, 'honesty-2.json'), JSON.stringify({ ...asFile, version: 'next' }));
  assert.throws(() => loadPacks(dir), /the pack honesty is also honesty-1\.json; an earlier version belongs in archive/);
});
const ENGINE = { id: 'oracle', version: '1', data: 'd' };
const byFacts = new Map(packs.flatMap((p) => p.cases.map((c) => [JSON.stringify([c.facts, c.date]), c.expect])));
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
const oracle = (facts, date) => answerOf(byFacts.get(JSON.stringify([facts, date])));

test('the four packs load, are well formed, and each case cites its law', () => {
  assert.deepEqual(packs.map((p) => p.pack), ['eu-commission', 'eu-core', 'honesty', 'pt']);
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

test('the words of the engine gaps\' second wave: acquisitions taxed, a location presumption, a free supply for the business, an occasional transaction', () => {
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
  assert.equal(r.packs.length, 4);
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

test('the list: an entry needs its file, its hash, its signature, its engine and Level 1 packs passed in full', async () => {
  const { newReportKey, signReport, checkImplementations } = await import('../src/index.mjs');
  const { createHash } = await import('node:crypto');
  const { privateJwk, publicJwk } = await newReportKey();
  const packs = [{ pack: 'eu-core', version: '2026.1', sha256: 'x', cases: 2, passed: 2 }, { pack: 'honesty', version: '2026.1', sha256: 'y', cases: 1, passed: 1 }, { pack: 'pt', version: '2026.1', sha256: 'z', cases: 3, passed: 1 }];
  const report = { format: 'obt-vat-conformance-report/v0', engine: ENGINE, run_at: '2026-12-01T10:00:00.000Z', packs, totals: { cases: 6, passed: 4 }, results: [] };
  const jws = await signReport(report, privateJwk);
  const sha = (t) => createHash('sha256').update(t).digest('hex');
  const entry = (over = {}) => ({ engine: ENGINE, level: 1, company: { name: 'Example Engine Co', key: publicJwk }, report: { href: 'reports/example-4.2.0.jws', sha256: sha(jws) }, ...over });
  const files = { 'reports/example-4.2.0.jws': `${jws}\n` };
  const read = async (h) => { if (!(h in files)) throw new Error('missing'); return files[h]; };
  const good = await checkImplementations({ implementations: [entry()] }, read);
  assert.deepEqual(good.problems, []);
  assert.equal(good.listing[0].company, 'Example Engine Co');
  assert.deepEqual(good.listing[0].packs.map((p) => `${p.pack} ${p.passed}/${p.cases}`), ['eu-core 2/2', 'honesty 1/1', 'pt 1/3']);
  const bad = async (e, re) => assert.match((await checkImplementations({ implementations: [e] }, read)).problems.join('\n'), re);
  await bad(entry({ level: 2 }), /Level 1 only/);
  await bad(entry({ report: { href: 'reports/example-4.2.0.jws', sha256: '0'.repeat(64) } }), /SHA-256/);
  await bad(entry({ report: { href: 'reports/missing.jws', sha256: sha(jws) } }), /cannot be read/);
  await bad(entry({ report: { href: '../../etc/passwd', sha256: sha(jws) } }), /reports\/<name>\.jws/);
  await bad(entry({ engine: { ...ENGINE, version: '9.9.9' } }), /another engine/);
  await bad(entry({ company: { name: 'Example Engine Co', key: (await newReportKey()).publicJwk } }), /another key/);
  const short = await signReport({ ...report, packs: [{ ...packs[0], passed: 1 }, packs[1]] }, privateJwk);
  files['reports/short.jws'] = short;
  await bad(entry({ report: { href: 'reports/short.jws', sha256: sha(short) } }), /passed in full/);
  assert.match((await checkImplementations({ implementations: [entry(), entry()] }, read)).problems.join('\n'), /listed twice/);
});
