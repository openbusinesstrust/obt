/**
 * The Business Key vectors as data (fixtures/key-vectors.json, OBT Part 1 clause 8.2): each vector, read through
 * test/vectorOptions.mjs, gives exactly the verdict, the completeness and the steps the file says. Another checker runs
 * the same file through its own options reader and compares the verdict and the completeness. Also the key's name
 * (OBT-KEY-6.4-01): one per key, whatever is shown.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { checkKey, keyDigestOf, keySealOf, KEY_STEP_IDS } from '../src/index.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readKeyVectors, keyOptionsOf, keyOf, FIXTURES, standbyFiles } from './vectorOptions.mjs';

interface Vector { name: string; key: string; trust_anchor_facts?: Array<Record<string, string[]>>; standby?: { stopped: unknown[] }; issuer_list?: unknown; expect: { verdict: string; complete: boolean; steps: Record<string, string>; facts_not_listed?: string[] | null } }
const file = readKeyVectors() as { format: string; defaults: Record<string, unknown>; vectors: Vector[]; key_digests: Record<string, string> };
const text = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');

describe('🔴 the Business Key vectors say what the checker does', () => {
  it('the file is the v0 format, every vector named once, every file it names in the folder', () => {
    expect(file.format).toBe('obt-key-vectors/v0');
    const names = file.vectors.map((v) => v.name);
    expect(new Set(names).size).toBe(names.length);
    const named = new Set<string>();
    const add = (x: unknown) => { if (typeof x === 'string') named.add(x); else if (Array.isArray(x)) x.forEach(add); };
    const skip = new Set(['name', 'now', 'expect', 'trust_anchor_issuers', 'trust_anchor_policies', 'trust_anchor_facts', 'audience', 'nonce', 'require_holder_binding', 'beside', 'standby']);
    for (const v of [file.defaults, ...file.vectors]) for (const [k, x] of Object.entries(v)) if (!skip.has(k)) add(x);
    for (const v of file.vectors) add(standbyFiles((v as { standby?: unknown }).standby));
    expect([...named].filter((n) => !fs.existsSync(path.join(FIXTURES, n))).sort()).toEqual([]);
  });

  it('the key type metadata beside the vectors is the file the keys\' vct#integrity names', () => {
    const [, body] = text('key-valid.sd-jwt').split('~')[0]!.split('.');
    const payload = JSON.parse(Buffer.from(body!, 'base64url').toString('utf8')) as Record<string, unknown>;
    const meta = fs.readFileSync(path.join(FIXTURES, 'key-type-metadata.json'));
    expect(payload['vct#integrity']).toBe(`sha256-${createHash('sha256').update(meta).digest('base64')}`);
  });

  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const r = await checkKey(keyOf(v), keyOptionsOf(v, file.defaults, checkKeyClaims));
    expect(r.steps.map((s) => s.id)).toEqual(KEY_STEP_IDS.slice(0, r.steps.length));
    const { facts_not_listed: notListed, status_as_of: asOf, ...expected } = v.expect as typeof v.expect & { status_as_of?: string | null };
    expect({ verdict: r.verdict, complete: r.complete, steps: Object.fromEntries(r.steps.filter((s) => s.ok !== true).map((s) => [s.id, s.code])) })
      .toEqual(expected);
    // Part 1 OBT-KEY-9-03: a vector of a stopped issuer says the time of the stop that the answer states (or null).
    expect(r.statusAsOf).toBe(asOf ?? null);
    const status = r.steps.find((s) => s.id === 'status');
    if (status?.ok === true) expect(status.code).toBe(asOf ? 'as_of_last_list' : 'ok');
    // OBT-KEY-10-01. A vector that gives the facts of the list (trust_anchor_facts, a stop's facts: Part 5
    // OBT-REG-5-07, or the issuer list in hand) says which members are not relied on. With no facts given
    // (issuers.json), none is taken out when the step ran; before the step, and for an unknown issuer, null.
    const listed = r.steps.find((s) => s.id === 'listed_facts');
    if (v.trust_anchor_facts !== undefined || (v.standby?.stopped.length ?? 0) > 0 || v.issuer_list !== undefined) {
      expect(notListed, 'a vector with trust_anchor_facts, a stop or an issuer list says expect.facts_not_listed').not.toBeUndefined();
      // As sets: the order is the one of the key's own claims, and a new run of the fixtures maker moves it.
      const want = notListed ?? null;
      expect(r.factsNotListed === null ? null : [...r.factsNotListed].sort()).toEqual(want === null ? null : [...want].sort());
      if (listed?.ok === true) expect(listed.code).toBe((notListed ?? []).length === 0 ? 'ok' : 'fact_not_listed');
    } else {
      expect(notListed).toBeUndefined();
      expect(r.factsNotListed).toEqual(listed?.ok === true ? [] : null);
      if (listed?.ok === true) expect(listed.code).toBe('ok');
    }
  });
});

describe('🔒 keySealOf: is the key sealed by a listed issuer? The first three steps of the key check, with no read of the network (Part 4 OBT-PRS-6-03)', () => {
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const options = keyOptionsOf(v, file.defaults, checkKeyClaims);
    // A fetcher that fails the test when it is called: keySealOf reads no network.
    const noNetwork = { ...options, fetchStatusList: async () => { throw new Error('keySealOf read a status list'); }, fetchCrl: async () => { throw new Error('keySealOf read a revocation list'); }, revocationLists: undefined };
    const sealed = await keySealOf(keyOf(v), noNetwork);
    const r = await checkKey(keyOf(v), options);
    const step = (id: string) => r.steps.find((s) => s.id === id);
    // The key check refuses a key that carries a KB-JWT where it may carry none (beside a permit, in a parts file, beside a
    // standing step, in a copy of a note, as issued in the issuer test), at its first step. That is no question of the seal: keySealOf reads the issuer's seal, and it holds.
    if (step('parse')?.code === 'key_binding') { expect(sealed.sealed).toBe(true); return; }
    // Sealed exactly when the header step (the chain to the list) and the signature step of the key check hold, and the
    // service that vouches for the key was not withdrawn after its seal certificate began (Part 5 OBT-REG-6-04: such a
    // key is never relied on, so no nonce is spent on it).
    const withdrawn = step('status')?.code === 'issuer_withdrawn';
    expect(sealed.sealed).toBe(step('header')?.ok === true && step('signature')?.ok === true && !withdrawn);
    if (sealed.sealed) expect(sealed.keyDigest).toBe(r.keyDigest);
    else {
      // The code is the code of the first of the three steps that did not hold, else the withdrawal.
      const first = ['parse', 'header', 'signature'].map(step).find((s) => s !== undefined && s.ok !== true);
      expect((sealed as { code: string }).code).toBe(first?.code ?? 'issuer_withdrawn');
    }
  });
  it('a text from outside never makes it throw; an option of another form does', async () => {
    for (const not of [undefined, null, 7, {}, [], '', 'a.b.c', 'a.b.c~', ' x~', 'x~\n']) expect(await keySealOf(not as never, {})).toMatchObject({ sealed: false, code: 'malformed' });
    await expect(keySealOf('a.b.c~', { now: 'today' as never })).rejects.toThrow(TypeError);
    const plain = file.vectors[0]!;
    const options = keyOptionsOf(plain, file.defaults, checkKeyClaims);
    expect(await keySealOf(keyOf(plain), options)).toMatchObject({ sealed: true });
    // No issuer list, no pins, no seal policies: no key is sealed.
    for (const drop of ['trustAnchors', 'trustAnchorIssuers', 'trustAnchorPolicies']) expect((await keySealOf(keyOf(plain), { ...options, [drop]: undefined })).sealed, drop).toBe(false);
  });
});

describe('🔴 a fact is relied on only when the issuer\'s service on the list names it (OBT-KEY-10-01, Part 5 OBT-REG-5-05)', () => {
  const plain = file.vectors[0]!; // the key as issued, no KB-JWT
  const A = 'VATPT-000000000';
  // Every member that the example key states. It is compared as a set: no line of this file follows the order of a key's claims.
  const ALL = ['business.country', 'business.legal_form', 'business.name', 'business.vat_id', 'business.tax_id', 'facts.vat_number_valid', 'facts.activity_registered_at_least_years', 'facts.tax_portal_access_proven'];
  const check = (facts?: unknown) => checkKey(keyOf(plain), { ...keyOptionsOf(plain, file.defaults, checkKeyClaims), ...(facts === undefined ? {} : { trustAnchorFacts: facts as never }) });

  it('the key vectors cover: every fact named, some not named, none named, an unknown issuer', () => {
    const with10 = file.vectors.filter((v) => v.trust_anchor_facts !== undefined);
    expect(with10.some((v) => (v.expect.facts_not_listed ?? ['x']).length === 0)).toBe(true);
    expect(with10.some((v) => (v.expect.facts_not_listed ?? []).length === 1)).toBe(true);
    expect(with10.some((v) => (v.expect.facts_not_listed ?? []).length === ALL.length)).toBe(true);
    expect(with10.some((v) => v.expect.facts_not_listed === null)).toBe(true);
  });
  it('a member that is not named leaves the claims that the check gives back, with its entry of `checked`; the others stay as they were', async () => {
    const whole = await check();
    expect(whole.verdict).toBe('valid');
    expect(whole.factsNotListed).toEqual([]);
    expect(Object.keys(whole.claims!.business as object).map((k) => `business.${k}`).concat(Object.keys(whole.claims!.facts as object).map((k) => `facts.${k}`)).sort()).toEqual([...ALL].sort());
    const part = await check([{ [A]: ALL.filter((f) => f !== 'facts.vat_number_valid' && f !== 'business.tax_id') }]);
    expect(part.verdict).toBe('valid'); // the verdict does not move
    expect([...part.factsNotListed!].sort()).toEqual(['business.tax_id', 'facts.vat_number_valid']);
    expect(part.steps.find((s) => s.id === 'listed_facts')).toMatchObject({ ok: true, code: 'fact_not_listed' });
    const { business, facts, checked, ...rest } = whole.claims as Record<string, Record<string, unknown>>;
    const { tax_id: _t, ...businessLeft } = business!;
    const { vat_number_valid: _v, ...factsLeft } = facts!;
    const { 'business.tax_id': _c1, 'facts.vat_number_valid': _c2, ...checkedLeft } = checked!;
    expect(part.claims).toEqual({ ...rest, business: businessLeft, facts: factsLeft, checked: checkedLeft });
    // Every other member of the answer is the one of the check with no facts given.
    expect({ ...part, claims: null, factsNotListed: null, steps: part.steps.filter((s) => s.id !== 'listed_facts') })
      .toEqual({ ...whole, claims: null, factsNotListed: null, steps: whole.steps.filter((s) => s.id !== 'listed_facts') });
  });
  it('no fact named: the key still says who sealed it and that it is in force, and gives no fact', async () => {
    const none = await check([{}]);
    expect(none.verdict).toBe('valid');
    expect([...none.factsNotListed!].sort()).toEqual([...ALL].sort());
    expect(none.claims).toMatchObject({ business: {}, facts: {}, checked: {} });
    expect(Object.keys(none.claims!.business as object).length + Object.keys(none.claims!.facts as object).length + Object.keys(none.claims!.checked as object).length).toBe(0);
    expect(none.steps.map((s) => s.id)).toEqual(KEY_STEP_IDS);
  });
  it('a check that stops before the step says null, never an empty list', async () => {
    const r = await checkKey('not a key', { ...keyOptionsOf({}, file.defaults, checkKeyClaims), trustAnchorFacts: [{ [A]: ALL }] });
    expect(r.verdict).toBe('not_valid');
    expect(r.factsNotListed).toBeNull();
  });
  it('trustAnchorFacts in another form is a TypeError: not a list, not one entry for each anchor, an entry that is no object, names that are no list of texts', async () => {
    for (const facts of [null, {}, 'x', [], [{ [A]: ALL }, { [A]: ALL }], [null], [[ALL]], [{ [A]: 'business.country' }], [{ [A]: [7] }], [{ [A]: null }]]) {
      let thrown: unknown;
      try { await check(facts); } catch (err) { thrown = err; }
      // The check's own TypeError, with its words: never an error of the platform on the way.
      expect(thrown instanceof TypeError && /^trustAnchorFacts gives, for each of trustAnchors by its place/.test((thrown as Error).message), JSON.stringify(facts)).toBe(true);
    }
    for (const facts of [{ length: 1, 0: { [A]: ALL } }, new Map([[A, ALL]]), 7, true]) {
      let thrown: unknown;
      try { await check(facts); } catch (err) { thrown = err; }
      expect(thrown instanceof TypeError && /^trustAnchorFacts gives/.test((thrown as Error).message), String(facts)).toBe(true);
    }
  });
  it('the facts of the signed issuer list (trustAnchorsAt, kind key) are the option as it is: the example list names what the example key states', async () => {
    const { readIssuerList, trustAnchorsAt } = await import('../src/issuerList.mjs');
    const lists = JSON.parse(text('issuer-list-vectors.json')) as { vectors: Array<{ list: string; anchor: string; now: string }> };
    const first = lists.vectors[0]!;
    const read = await readIssuerList(text(first.list).trim(), { anchor: new Uint8Array(fs.readFileSync(path.join(FIXTURES, first.anchor))), now: new Date(first.now) });
    if (!read.ok) throw new Error(read.detail);
    const options = keyOptionsOf(plain, file.defaults, checkKeyClaims);
    const r = await checkKey(keyOf(plain), { ...options, ...trustAnchorsAt(read.list, options.now!, 'key', options.now) });
    expect(r.verdict).toBe('valid');
    expect(r.factsNotListed).toEqual([]);
    expect(r.claims).toEqual((await check()).claims);
  });
});

describe('🔴 a key\'s status the checker did not read is never "valid" (Part 6 OBT-CHK-5.3-03)', () => {
  it('no status fetcher at all: do_not_rely, the status step not run; with the list read: valid', async () => {
    const opts = keyOptionsOf({}, file.defaults, checkKeyClaims);
    const { fetchStatusList: _fetch, ...unfetched } = opts as typeof opts & { fetchStatusList?: unknown };
    const r = await checkKey(text('key-shown.sd-jwt'), unfetched as typeof opts);
    expect(r).toMatchObject({ verdict: 'do_not_rely', complete: false });
    expect(r.steps.find((x) => x.id === 'status')).toMatchObject({ ok: null, code: 'not_run' });
    expect((await checkKey(text('key-shown.sd-jwt'), opts)).verdict).toBe('valid');
  });
});

describe('🔴 a key of an unknown issuer makes the checker read nothing from the network', () => {
  it('no vector reads a status list or a CRL for a key whose chain reaches no listed issuer; a listed issuer\'s key reads its list', async () => {
    const read: string[] = [];
    let listed = 0;
    for (const v of file.vectors) {
      const o = keyOptionsOf(v, file.defaults, checkKeyClaims);
      const { fetchStatusList, fetchCrl } = o;
      let n = 0;
      const r = await checkKey(keyOf(v), {
        ...o,
        ...(fetchStatusList ? { fetchStatusList: async (uri: string) => { n += 1; return fetchStatusList(uri); } } : {}),
        ...(fetchCrl ? { fetchCrl: async (uri: string) => { n += 1; return fetchCrl(uri); } } : {}),
      });
      if (r.issuer?.anchored === true) listed += n;
      else if (n > 0) read.push(v.name);
    }
    expect(read).toEqual([]);
    expect(listed).toBeGreaterThan(0);
  });
});

describe('🔴 a key\'s name (OBT-KEY-6.4-01)', () => {
  it('🔴 the data vector names each key\'s name, for a checker in any language (key_digests)', async () => {
    const named = Object.entries(file.key_digests).filter(([k]) => k !== '$comment');
    expect(named.length).toBeGreaterThanOrEqual(3);
    for (const [f, digest] of named) expect(await keyDigestOf(text(f))).toBe(digest);
  });

  it('is obt-key:sha256: and the SHA-256 of the issuer JWT\'s signing input: the same as issued, shown, or shown without a member', async () => {
    const issuerJwt = text('key-valid.sd-jwt').trim().split('~')[0]!;
    const want = `obt-key:sha256:${createHash('sha256').update(issuerJwt.split('.').slice(0, 2).join('.')).digest('base64url')}`;
    for (const f of ['key-valid.sd-jwt', 'key-shown.sd-jwt', 'key-shown-without-name.sd-jwt']) expect(await keyDigestOf(text(f))).toBe(want);
    const r = await checkKey(text('key-shown.sd-jwt'), keyOptionsOf({}, file.defaults, checkKeyClaims));
    expect(r.keyDigest).toBe(want);
    expect(r.holderBound).toBe(true);
  });

  it('🔴 one key has one name: its signature in its other valid form (s as n - s) gives the same name', async () => {
    // P-256's group order: an ECDSA signature (r, s) is valid as (r, n - s) too, so a name over the signature had two.
    const n = BigInt('0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551');
    const [jwt, ...rest] = text('key-valid.sd-jwt').trim().split('~');
    const [h, p, sig] = jwt!.split('.');
    const raw = Buffer.from(sig!, 'base64url');
    const sOther = n - BigInt(`0x${raw.subarray(32).toString('hex')}`);
    const flipped = Buffer.concat([raw.subarray(0, 32), Buffer.from(sOther.toString(16).padStart(64, '0'), 'hex')]).toString('base64url');
    const other = [`${h}.${p}.${flipped}`, ...rest].join('~');
    expect(other).not.toBe(text('key-valid.sd-jwt').trim());
    expect(await keyDigestOf(other)).toBe(await keyDigestOf(text('key-valid.sd-jwt')));
  });

  it('a key that cannot be parsed is refused at the first step, with no name', async () => {
    const r = await checkKey('not a key', keyOptionsOf({}, file.defaults, checkKeyClaims));
    expect(r).toMatchObject({ verdict: 'not_valid', complete: false, keyDigest: null });
    expect(r.steps).toEqual([expect.objectContaining({ id: 'parse', ok: false, code: 'malformed' })]);
  });
});
