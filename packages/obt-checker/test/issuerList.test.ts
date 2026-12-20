/**
 * The reader of the OBT issuer list (OBT Part 5; src/issuerList.mjs) on its vectors (fixtures/issuer-list-vectors.json):
 * each list, the anchor and the time of the checker, and what the reader answers. Every expectation of the file is
 * written by hand in its maker. Another checker runs the same file through its own reader and compares the code.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  readIssuerList, statusAt, trustAnchorsAt, standbyAt, withdrawnAt, ISSUER_LIST_ADDRESS, ISSUER_LIST_BAD_LIST_ROWS, ISSUER_LIST_CODES, ISSUER_LIST_FACTS, ISSUER_LIST_SERVICE_TYPES, ISSUER_LIST_TYPE,
} from '../src/issuerList.mjs';
import type { IssuerList, IssuerListService, ReadIssuerListResult } from '../src/issuerList.mjs';
import { checkReceipt, checkKey } from '../src/index.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { KEY_FACT_PROFILES } from '../../receipt-rules/src/keyCheck.js';
import { FIXTURES, readVectors, optionsOf, receiptOf, readKeyVectors, keyOptionsOf, keyOf } from './vectorOptions.mjs';

const bytes = (name: string) => new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)));
const text = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8').trim();
const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');

interface AnchorsAt { at: string; kind: 'receipt' | 'key'; now?: string; expect: Array<{ certificate: string; issuers: string[]; policies: Record<string, string[]>; facts?: Record<string, string[]> }> }
interface StatusAt { issuer: string; kind: 'receipt' | 'key'; at: string; expect: 'granted' | 'stopped' | 'withdrawn' | null }
interface StoppedAt { organization_identifier: string; at: string; from: string; trust_anchor: string; policies: string[]; facts?: string[]; withdrawn: string[] }
interface StandbyRow { kind: 'receipt' | 'key'; now?: string; expect: { certificate: string | null; stopped: StoppedAt[] } }
interface WithdrawnRow { kind: 'receipt' | 'key'; at: string; now?: string; expect: Array<{ organization_identifier: string; certificate: string; withdrawn: string[] }> }
interface Expect {
  code: string; rule?: string; sequence?: number; issued?: string; next_update?: string;
  next_anchor?: null | { certificate: string; location: string; operator_name: Array<{ lang: string; value: string }> };
  anchors?: AnchorsAt[]; statuses?: StatusAt[]; standby?: StandbyRow[]; withdrawn?: WithdrawnRow[];
}
interface Vector { name: string; list: string; anchor: string; now: string; last_sequence?: number; last_issued?: string; fetched_from?: string; expect: Expect }
interface OwnError { name: string; list: string; anchor?: string | null; anchor_text?: string; now?: string; last_sequence?: unknown; last_issued?: string; fetched_from?: unknown }
const file = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'issuer-list-vectors.json'), 'utf8')) as { format: number; vectors: Vector[]; own_errors: OwnError[] };
const read = (v: Vector): Promise<ReadIssuerListResult> => readIssuerList(text(v.list), {
  anchor: bytes(v.anchor), now: new Date(v.now), ...(v.last_sequence === undefined ? {} : { lastSequence: v.last_sequence }),
  ...(v.last_issued === undefined ? {} : { lastIssued: new Date(v.last_issued) }), ...(v.fetched_from === undefined ? {} : { fetchedFrom: v.fetched_from }),
});
const FIRST = file.vectors[0]!;
/** The issuer of an entry: the one value of TETradeName that is an organizationIdentifier. */
const issuerOf = (entry: NonNullable<IssuerList['TrustedEntitiesList']>[number]): string =>
  ((entry.TrustedEntityInformation.TETradeName as Array<{ value: string }>).map((n) => n.value).find((v) => /^(?:VAT|NTR)[A-Z]{2}-/.test(v)) as string);
const serviceOf = (list: IssuerList, issuer: string, kind: 'receipt' | 'key'): IssuerListService => {
  const entry = (list.TrustedEntitiesList ?? []).find((e) => issuerOf(e) === issuer);
  const service = entry?.TrustedEntityServices.find((s) => s.ServiceInformation.ServiceTypeIdentifier === ISSUER_LIST_SERVICE_TYPES[kind]);
  if (!service) throw new Error(`no ${kind} service of ${issuer} in the list`);
  return service;
};

describe('🔴 the issuer list vectors say what the reader does (OBT Part 5 clause 5)', () => {
  it('the file: every vector named once, every file in the folder, every code with a vector, every rule a row of Part 5', () => {
    expect(file.format).toBe(1);
    const names = file.vectors.map((v) => v.name);
    expect(new Set(names).size).toBe(names.length);
    const named = new Set<string>();
    for (const v of file.vectors) {
      named.add(v.list); named.add(v.anchor);
      if (v.expect.next_anchor) named.add(v.expect.next_anchor.certificate);
      for (const a of v.expect.anchors ?? []) for (const e of a.expect) named.add(e.certificate);
      for (const b of v.expect.standby ?? []) { if (b.expect.certificate !== null) named.add(b.expect.certificate); for (const e of b.expect.stopped) named.add(e.trust_anchor); }
      for (const w of v.expect.withdrawn ?? []) for (const e of w.expect) named.add(e.certificate);
    }
    expect([...named].filter((n) => !fs.existsSync(path.join(FIXTURES, n)))).toEqual([]);
    // Each code with its rows of Part 5, BY HAND here (not read from the module): the first is the code's own row; a
    // list that breaks the form names the row of the table that it breaks.
    const ROWS: Record<string, readonly string[]> = {
      not_compact: ['4-05'], bad_base64url: ['4-05'], not_json: ['4-01'], bad_header: ['4-05'],
      wrong_signer: ['5-01'], signer_expired: ['5-01'], bad_signature: ['5-01'],
      not_the_list: ['4-06'], bad_list: ['4-01', '4-02', '4-03', '4-04', '8-02'], signer_not_operator: ['4-05'], rolled_back: ['5-03'],
      not_yet_issued: ['5-02'], expired: ['5-02'],
    };
    expect(Object.keys(ISSUER_LIST_CODES).sort()).toEqual(['ok', ...Object.keys(ROWS)].sort());
    expect([...ISSUER_LIST_BAD_LIST_ROWS]).toEqual(ROWS.bad_list);
    expect(ISSUER_LIST_CODES.ok).toBeNull();
    for (const [code, rows] of Object.entries(ROWS)) expect(ISSUER_LIST_CODES[code as keyof typeof ISSUER_LIST_CODES], code).toBe(rows[0]);
    for (const v of file.vectors) {
      if (v.expect.code === 'ok') expect(v.expect.rule, v.name).toBeUndefined();
      else expect(ROWS[v.expect.code] ?? [], v.name).toContain(v.expect.rule);
    }
    // Every code, and every row of every code, has a vector.
    expect(file.vectors.some((v) => v.expect.code === 'ok')).toBe(true);
    for (const [code, rows] of Object.entries(ROWS)) for (const rule of rows) expect(file.vectors.some((v) => v.expect.code === code && v.expect.rule === rule), `${code} ${rule}`).toBe(true);
    // Every list that is read says the anchors that it gives.
    for (const v of file.vectors) if (v.expect.code === 'ok') expect((v.expect.anchors ?? []).length, v.name).toBeGreaterThan(0);
  });

  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const r = await read(v);
    if (!r.ok) {
      expect({ code: r.code, rule: r.rule }).toEqual({ code: v.expect.code, rule: v.expect.rule });
      expect(typeof r.detail === 'string' && r.detail.length > 0).toBe(true);
      expect(Object.keys(r).sort()).toEqual(['code', 'detail', 'ok', 'rule']); // a list that is not read gives no list
      return;
    }
    expect(v.expect.code).toBe('ok');
    expect({ sequence: r.sequence, issued: r.issued.toISOString(), next_update: r.nextUpdate.toISOString() })
      .toEqual({ sequence: v.expect.sequence, issued: v.expect.issued, next_update: v.expect.next_update });
    if (v.expect.next_anchor === null) expect(r.nextAnchor).toBeNull();
    else {
      expect(r.nextAnchor).not.toBeNull();
      expect(hex(r.nextAnchor!.certificate)).toBe(hex(bytes(v.expect.next_anchor!.certificate)));
      expect({ location: r.nextAnchor!.location, operator_name: r.nextAnchor!.operatorName }).toEqual({ location: v.expect.next_anchor!.location, operator_name: v.expect.next_anchor!.operator_name });
    }
    for (const a of v.expect.anchors ?? []) {
      // The current time of the question is the vector's time of the read, or the one that the row gives (5-06).
      const got = trustAnchorsAt(r.list, new Date(a.at), a.kind as 'key', new Date(a.now ?? v.now));
      const shown = got.trustAnchors.map((c, i) => ({
        certificate: hex(c), issuers: got.trustAnchorIssuers[i], policies: got.trustAnchorPolicies[i], ...(a.kind === 'key' ? { facts: got.trustAnchorFacts[i] } : {}),
      }));
      expect(shown, `${a.kind} at ${a.at}${a.now ? `, asked at ${a.now}` : ''}`).toEqual(a.expect.map((e) => ({ certificate: hex(bytes(e.certificate)), issuers: e.issuers, policies: e.policies, ...(a.kind === 'key' ? { facts: e.facts } : {}) })));
      // For receipts no facts are given; for keys one object of facts for each anchor.
      expect('trustAnchorFacts' in got).toBe(a.kind === 'key');
    }
    for (const s of v.expect.statuses ?? []) expect(statusAt(serviceOf(r.list, s.issuer, s.kind), new Date(s.at)), `${s.issuer} ${s.kind} at ${s.at}`).toBe(s.expect);
    // Part 5 OBT-REG-5-07, Part 3 clause 9.6: the standby key and the issuers that have stopped. A list with no `standby`
    // rows names no standby key and has no stopped issuer, for each kind.
    const rows: StandbyRow[] = v.expect.standby ?? (['receipt', 'key'] as const).map((kind) => ({ kind, expect: { certificate: null, stopped: [] } }));
    for (const b of rows) {
      const got = standbyAt(r.list, b.kind, new Date(b.now ?? v.now));
      const shown = { certificate: got.certificate === null ? null : hex(got.certificate), stopped: got.stopped.map((e) => ({
        organization_identifier: e.organizationIdentifier, at: e.at.toISOString(), from: e.from.toISOString(), trust_anchor: hex(e.trustAnchor), policies: e.policies, ...(e.facts === undefined ? {} : { facts: e.facts }), withdrawn: (e.withdrawn ?? []).map((d) => d.toISOString()),
      })) };
      expect(shown, `standby, ${b.kind}${b.now ? ` asked at ${b.now}` : ''}`).toEqual({
        certificate: b.expect.certificate === null ? null : hex(bytes(b.expect.certificate)),
        stopped: b.expect.stopped.map((e) => ({ ...e, trust_anchor: hex(bytes(e.trust_anchor)) })),
      });
      // For receipts no facts are given; for keys the facts of each stopped issuer. The answer names its kind (a check
      // of the other kind refuses it).
      for (const e of got.stopped) expect(e.facts === undefined).toBe(b.kind === 'receipt');
      expect(got.kind).toBe(b.kind);
    }
    // Part 5 OBT-REG-6-04: the services granted at a time, each with its withdrawals up to now. For each kind and each
    // list, at the time of the read: only services that the list states granted now, each withdrawal at or before now.
    for (const kind of ['receipt', 'key'] as const) {
      const at = new Date(v.now);
      const granted = trustAnchorsAt(r.list, at, kind as 'key', at);
      for (const w of withdrawnAt(r.list, kind, at, at)) {
        const place = granted.trustAnchors.findIndex((c) => hex(c) === hex(w.certificate));
        expect(place >= 0 && granted.trustAnchorIssuers[place]!.includes(w.organizationIdentifier), `withdrawn, ${kind} at now: granted now`).toBe(true);
        expect(w.withdrawn.length > 0 && w.withdrawn.every((d) => d <= at), `withdrawn, ${kind} at now: up to now`).toBe(true);
      }
    }
    for (const w of v.expect.withdrawn ?? []) {
      const got = withdrawnAt(r.list, w.kind, new Date(w.at), new Date(w.now ?? v.now));
      expect(got.map((e) => ({ organization_identifier: e.organizationIdentifier, certificate: hex(e.certificate), withdrawn: e.withdrawn.map((d) => d.toISOString()) })), `withdrawn, ${w.kind} at ${w.at}`)
        .toEqual(w.expect.map((e) => ({ ...e, certificate: hex(bytes(e.certificate)) })));
    }
  });

  it.each(file.own_errors.map((e) => [e.name, e] as const))('a wrong call is a TypeError: %s', async (_name, e) => {
    const anchor = e.anchor_text !== undefined ? new TextEncoder().encode(e.anchor_text) : e.anchor ? bytes(e.anchor) : e.anchor;
    const options = {
      anchor, ...(e.now === undefined ? { now: new Date(FIRST.now) } : { now: new Date(e.now) }),
      ...(e.last_sequence === undefined ? {} : { lastSequence: e.last_sequence }), ...(e.fetched_from === undefined ? {} : { fetchedFrom: e.fetched_from }),
      ...(e.last_issued === undefined ? {} : { lastIssued: new Date(e.last_issued) }),
    };
    let thrown: unknown;
    try { await readIssuerList(text(e.list), options as never); } catch (err) { thrown = err; }
    expect(thrown instanceof TypeError).toBe(true);
  });
  it('more wrong calls: options that is no object, an anchor as a text', async () => {
    for (const options of [null, 7, 'x', [], { anchor: text('issuer-list-001.jws') }, { anchor: [1, 2, 3] }]) {
      let thrown: unknown;
      try { await readIssuerList(text(FIRST.list), options as never); } catch (err) { thrown = err; }
      expect(thrown instanceof TypeError, JSON.stringify(options)).toBe(true);
    }
  });
  it('5-03: with `lastIssued`, a list dated before the newest list read before is not read (rolled_back)', async () => {
    const options = { anchor: bytes(FIRST.anchor), now: new Date(FIRST.now) };
    const first = await readIssuerList(text(FIRST.list), options);
    if (!first.ok) throw new Error(first.detail);
    const at = (ms: number) => new Date(first.issued.getTime() + ms);
    // The same date, or an earlier one: read. A list of the same second as the one read before is not dated before it.
    for (const lastIssued of [at(0), at(-1000), at(-1)]) expect(await readIssuerList(text(FIRST.list), { ...options, lastIssued }), lastIssued.toISOString()).toMatchObject({ ok: true, code: 'ok' });
    // A later date, by one second or by one millisecond: not read, with both dates in the words.
    for (const lastIssued of [at(1000), at(1)]) {
      const r = await readIssuerList(text(FIRST.list), { ...options, lastIssued });
      expect(r, lastIssued.toISOString()).toMatchObject({ ok: false, code: 'rolled_back', rule: '5-03' });
      expect(r.ok === false && r.detail).toContain(lastIssued.toISOString());
    }
    // Beside lastSequence: each is checked. A lower sequence number is named first.
    expect(await readIssuerList(text(FIRST.list), { ...options, lastSequence: first.sequence, lastIssued: at(0) })).toMatchObject({ ok: true });
    expect(await readIssuerList(text(FIRST.list), { ...options, lastSequence: first.sequence, lastIssued: at(1000) })).toMatchObject({ ok: false, code: 'rolled_back' });
    const both = await readIssuerList(text(FIRST.list), { ...options, lastSequence: first.sequence + 1, lastIssued: at(1000) });
    expect(both.ok === false && both.detail).toContain('sequence number');
    // A value that holds no time, or that is no Date, is the caller's fault: a TypeError.
    for (const lastIssued of [new Date('no date'), first.issued.getTime(), first.issued.toISOString(), null, {}]) {
      let thrown: unknown;
      try { await readIssuerList(text(FIRST.list), { ...options, lastIssued } as never); } catch (err) { thrown = err; }
      expect(thrown instanceof TypeError, String(lastIssued)).toBe(true);
    }
  });
  it('a list that is no text is an answer, never a throw', async () => {
    for (const jws of [undefined, null, 7, {}, [], new Uint8Array(4)]) {
      expect(await readIssuerList(jws, { anchor: bytes(FIRST.anchor), now: new Date(FIRST.now) })).toMatchObject({ ok: false, code: 'not_compact', rule: '4-05' });
    }
  });
});

describe('🔴 the anchors come only from a list that the reader read', () => {
  it('a copy of a read list, a list of another reader, and a service of a copy are refused (a TypeError)', async () => {
    const r = await read(FIRST);
    if (!r.ok) throw new Error(r.detail);
    const at = new Date(FIRST.now);
    const copy = JSON.parse(JSON.stringify(r.list)) as IssuerList;
    for (const list of [copy, { ...r.list }, null, undefined, 'x', [], JSON.parse(Buffer.from(text(FIRST.list).split('.')[1]!, 'base64url').toString('utf8')).LoTE]) {
      expect(() => trustAnchorsAt(list as IssuerList, at, 'receipt', at)).toThrow(TypeError);
    }
    const service = serviceOf(r.list, 'VATPT-000000000', 'receipt');
    expect(statusAt(service, at)).toBe('granted');
    for (const s of [serviceOf(copy, 'VATPT-000000000', 'receipt'), { ...service }, null, undefined, 'x', service.ServiceInformation]) {
      expect(() => statusAt(s as IssuerListService, at)).toThrow(TypeError);
    }
  });
  it('a kind that is no kind, a time that is no time, no time', async () => {
    const r = await read(FIRST);
    if (!r.ok) throw new Error(r.detail);
    const at = new Date(FIRST.now);
    for (const kind of ['permit', 'Receipt', '', undefined, null, 7, 'constructor', '__proto__']) expect(() => trustAnchorsAt(r.list, at, kind as 'receipt', at), String(kind)).toThrow(TypeError);
    for (const t of [undefined, null, 'x', 1799926200, new Date('no date'), FIRST.now]) {
      expect(() => trustAnchorsAt(r.list, t as Date, 'receipt', at), String(t)).toThrow(TypeError);
      expect(() => statusAt(serviceOf(r.list, 'VATPT-000000000', 'receipt'), t as Date), String(t)).toThrow(TypeError);
    }
  });
  it('the list that the reader gives cannot be changed, and what trustAnchorsAt gives is a copy', async () => {
    const r = await read(FIRST);
    if (!r.ok) throw new Error(r.detail);
    const frozen = (v: unknown): boolean => v === null || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v as object).every(frozen));
    expect(frozen(r.list)).toBe(true);
    const at = new Date(FIRST.now);
    const first = trustAnchorsAt(r.list, at, 'key', at);
    first.trustAnchors[0]!.fill(0);
    first.trustAnchorIssuers[0]!.push('VATPT-999999999');
    first.trustAnchorFacts[0]!['VATPT-000000000']!.push('facts.vat_scheme');
    const again = trustAnchorsAt(r.list, at, 'key', at);
    expect(hex(again.trustAnchors[0]!)).toBe(hex(bytes('example-root.der')));
    expect(again.trustAnchorIssuers).toEqual([['VATPT-000000000']]);
    expect(again.trustAnchorFacts[0]!['VATPT-000000000']).not.toContain('facts.vat_scheme');
  });
  it('a list that the checker keeps gives its anchors until its NextUpdate, and none after it, for any time asked (5-02, 5-06)', async () => {
    const r = await read(FIRST);
    if (!r.ok) throw new Error(r.detail);
    const at = new Date(FIRST.now);
    const whole = { trustAnchors: [bytes('example-root.der')], trustAnchorIssuers: [['VATPT-000000000']], trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.1'] }] };
    expect(trustAnchorsAt(r.list, at, 'receipt', r.nextUpdate)).toEqual(whole);
    const after = new Date(r.nextUpdate.getTime() + 1);
    expect(trustAnchorsAt(r.list, at, 'receipt', after)).toEqual({ trustAnchors: [], trustAnchorIssuers: [], trustAnchorPolicies: [] });
    expect(trustAnchorsAt(r.list, at, 'key', after)).toEqual({ trustAnchors: [], trustAnchorIssuers: [], trustAnchorPolicies: [], trustAnchorFacts: [] });
    expect(trustAnchorsAt(r.list, new Date('2026-12-10T00:00:00.000Z'), 'receipt', new Date('2030-01-01T00:00:00.000Z'))).toEqual({ trustAnchors: [], trustAnchorIssuers: [], trustAnchorPolicies: [] });
    // statusAt reads what the list says, as it was signed: it does not ask whether the list may still be relied on.
    expect(statusAt(serviceOf(r.list, 'VATPT-000000000', 'receipt'), at)).toBe('granted');
    // The current time is the clock when it is left out; a value that holds no time is a TypeError.
    for (const now of ['x', 1799926200, new Date('no date')]) expect(() => trustAnchorsAt(r.list, at, 'receipt', now as Date), String(now)).toThrow(TypeError);
    const real = new Date();
    expect(trustAnchorsAt(r.list, at, 'receipt')).toEqual(real.getTime() > r.nextUpdate.getTime() ? { trustAnchors: [], trustAnchorIssuers: [], trustAnchorPolicies: [] } : whole);
  });
});

describe('🔴 the names of the profile', () => {
  it('the facts that a key service may name are the first column of Part 1 Annex A.3: the names of the key rules', () => {
    expect([...ISSUER_LIST_FACTS].sort()).toEqual(Object.keys(KEY_FACT_PROFILES).sort());
    expect(new Set(ISSUER_LIST_FACTS).size).toBe(ISSUER_LIST_FACTS.length);
  });
  it('the type of the list and of its services (Tables 1 and 3)', () => {
    expect(ISSUER_LIST_TYPE).toBe('https://openbusinesstrust.eu/ns/lote/v0/IssuersList');
    expect(ISSUER_LIST_ADDRESS).toBe('https://openbusinesstrust.eu/lists/issuers.jws');
    expect(ISSUER_LIST_SERVICE_TYPES).toEqual({
      receipt: 'https://openbusinesstrust.eu/ns/lote/v0/SvcType/Receipt/Issuance', key: 'https://openbusinesstrust.eu/ns/lote/v0/SvcType/BusinessKey/Issuance',
    });
    expect(Object.isFrozen(ISSUER_LIST_CODES) && Object.isFrozen(ISSUER_LIST_FACTS) && Object.isFrozen(ISSUER_LIST_SERVICE_TYPES)).toBe(true);
  });
});

describe('🔴 the anchors of the list are the ones that checkReceipt and checkKey take (Part 3 OBT-RCP-10-06)', () => {
  it('a valid receipt and a valid key: the same answer with the anchors of the list as with the pins of the vectors', async () => {
    const r = await read(FIRST);
    if (!r.ok) throw new Error(r.detail);
    const receipts = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; receipt: string }> };
    const v = receipts.vectors[0]!;
    const options = optionsOf(v, receipts.defaults, checkReceiptClaims);
    const pinned = await checkReceipt(receiptOf(v), options);
    expect(pinned.verdict).toBe('valid');
    const fromList = trustAnchorsAt(r.list, options.now!, 'receipt', options.now);
    expect(await checkReceipt(receiptOf(v), { ...options, ...fromList })).toEqual(pinned);
    // A list that lists the issuer for no kind at that time: "signed by an unknown issuer" (5-02, Part 3 OBT-RCP-8-02).
    const before = trustAnchorsAt(r.list, new Date('2026-11-30T00:00:00.000Z'), 'receipt', options.now);
    expect(before).toEqual({ trustAnchors: [], trustAnchorIssuers: [], trustAnchorPolicies: [] });
    const unknown = await checkReceipt(receiptOf(v), { ...options, ...before });
    expect(unknown.verdict).not.toBe('valid');
    expect(unknown.steps.find((s) => s.id === 'header')).toMatchObject({ ok: false, code: 'unknown_issuer' });

    const keys = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; key: string }> };
    const k = keys.vectors[0]!;
    const keyOptions = keyOptionsOf(k, keys.defaults, checkKeyClaims);
    const pinnedKey = await checkKey(keyOf(k), keyOptions);
    expect(pinnedKey.verdict).toBe('valid');
    const { trustAnchors, trustAnchorIssuers, trustAnchorPolicies } = trustAnchorsAt(r.list, keyOptions.now!, 'key', keyOptions.now);
    expect(await checkKey(keyOf(k), { ...keyOptions, trustAnchors, trustAnchorIssuers, trustAnchorPolicies })).toEqual(pinnedKey);
  });
});
