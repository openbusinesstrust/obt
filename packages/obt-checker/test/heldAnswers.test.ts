/**
 * What the checker holds, whoever gives it: the canonical form of an e-invoice is bound by the file; the answer of
 * rules is held to its form, also for a step and for a mandate; a reason is never cut inside a character; the words
 * of an error are read once; an option that is not in its form is the caller's fault at the top of a check; and the
 * check's own note of the revocation lists is not an option of a caller.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceipt, checkKey, checkSignerNow, bindingOf, decodeJws, messageOf, shownValue } from '../src/index.mjs';
import { readTimeStamp } from '../src/timestamp.mjs';
import { stepClaimsOf } from '../src/step.mjs';
import { checkMandate } from '../src/mandate.mjs';
import { replayMandate } from '../src/mandateReplay.mjs';
import { readEinvoice, parseXml, exclusiveCanonical, fileBytesOf, MAX_CANONICAL_CHARS, MAX_CANONICAL_PER_FILE_BYTE, MAX_NAMESPACE_NAME_CHARS } from '../src/xmlCanonical.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import * as mandateRules from '../rules/mandate-rules.mjs';
import { readVectors, optionsOf, receiptOf, readKeyVectors, keyOptionsOf, keyOf } from './vectorOptions.mjs';
import { mandateBytesOf, exportOf } from './mandateRunners.mjs';

const { checkMandateData } = mandateRules;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const enc = new TextEncoder();
const UBL = 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2';
const NO_FORM = 'the claim rules gave no answer in their form ({ ok, failures })';
const NO_LIST = (option: string) => new TypeError(`${option} is the list of the certificates that the checker itself holds (DER bytes)`);
const NO_DOCUMENT = new TypeError('the file in hand (a check\'s option document) is bytes (a Uint8Array)');
/** Answers of rules in another form than { ok, failures }. */
const OTHER_FORMS: unknown[] = [undefined, null, 'ok', [], { ok: 'false', failures: ['x'] }, { ok: true }, { failures: [] }, { ok: true, failures: [7] }, Promise.resolve({ ok: true, failures: [] })];

interface Vector { receipt: string; name?: string; time_stamp?: string; expect: { verdict: string; complete: boolean } }
const receipts = readVectors() as { defaults: Record<string, unknown>; vectors: Vector[] };
type Options = ReturnType<typeof optionsOf> & { trustAnchors: Uint8Array[]; revocationLists: Uint8Array[]; timeStamp: Uint8Array; timeStampAnchors: Uint8Array[]; now: Date };
const optionsFor = (v: Vector) => optionsOf(v, receipts.defaults, checkReceiptClaims) as Options;
const stamped = receipts.vectors.find((v) => v.expect.verdict === 'valid' && v.expect.complete && v.time_stamp !== undefined)!;
const shape = (r: { verdict: string; complete: boolean; steps: Array<{ id: string; ok: boolean | null; code: string }> }) => `${r.verdict} ${r.complete}: ${r.steps.map((s) => `${s.id}=${s.ok}/${s.code}`).join(' ')}`;

describe('the canonical form of an e-invoice is bound by the file', () => {
  const fileOf = (name: string, n: number) => enc.encode(`<Invoice xmlns="${UBL}" xmlns:p="${name}">${'<p:a/>'.repeat(n)}</Invoice>`);
  // Each child `<p:a/>` (6 bytes) is written with the namespace of its prefix: 22 characters and the name.
  const canonicalOf = (name: string, n: number) => `<Invoice xmlns="${UBL}">`.length + n * (22 + name.length) + '</Invoice>'.length;
  const nameOf = (length: number) => `urn:${'a'.repeat(length - 4)}`;

  it('the e-invoices of the fixtures grow far less than the bound', () => {
    const folder = path.join(HERE, '../fixtures/xml');
    let read = 0;
    let largest = 0;
    for (const name of fs.readdirSync(folder).filter((f) => f.endsWith('.xml'))) {
      const bytes = new Uint8Array(fs.readFileSync(path.join(folder, name)));
      const answer = readEinvoice(bytes);
      if (!answer.ok) continue;
      read += 1;
      largest = Math.max(largest, answer.canonical.length / bytes.length);
    }
    expect(read).toBeGreaterThan(3);
    expect(largest).toBeGreaterThan(1);
    expect(largest).toBeLessThan(MAX_CANONICAL_PER_FILE_BYTE / 4);
    expect(MAX_CANONICAL_PER_FILE_BYTE).toBe(16);
  });

  it('a small file that is made to grow is refused by its own size, before its form is written', () => {
    // A namespace name of 2,004 characters on the root, and 20,000 children that each write it: 40 MB from 122 KB.
    const file = fileOf(nameOf(2004), 20000);
    expect(file.length).toBeLessThan(125_000);
    expect(canonicalOf(nameOf(2004), 20000)).toBeGreaterThan(300 * file.length);
    expect(canonicalOf(nameOf(2004), 20000)).toBeLessThan(MAX_CANONICAL_CHARS);
    const start = performance.now();
    expect(readEinvoice(file)).toEqual({ ok: false, why: `the canonical form of the business document is longer than ${16 * file.length} characters` });
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('16 characters for each byte of the file: a form of that length is read, one character more is not', () => {
    const n = 1000;
    const fits = (length: number) => canonicalOf(nameOf(length), n) <= 16 * fileOf(nameOf(length), n).length;
    // The longest name with which the form is within the bound, and the next one.
    let length = 20;
    while (fits(length + 1)) length += 1;
    expect([fits(length), fits(length + 1)]).toEqual([true, false]);
    const within = readEinvoice(fileOf(nameOf(length), n));
    expect(within.ok && within.canonical.length).toBe(canonicalOf(nameOf(length), n));
    const over = fileOf(nameOf(length + 1), n);
    expect(readEinvoice(over)).toEqual({ ok: false, why: `the canonical form of the business document is longer than ${16 * over.length} characters` });
    // The form of a tree alone has the bound of every call, and the bound that its caller gives when that is less.
    const root = parseXml(new TextDecoder().decode(over));
    expect(exclusiveCanonical(root)).toHaveLength(canonicalOf(nameOf(length + 1), n));
    expect(exclusiveCanonical(root, canonicalOf(nameOf(length + 1), n))).toHaveLength(canonicalOf(nameOf(length + 1), n));
    expect(() => exclusiveCanonical(root, canonicalOf(nameOf(length + 1), n) - 1)).toThrow(`the canonical form of the business document is longer than ${canonicalOf(nameOf(length + 1), n) - 1} characters`);
    expect(exclusiveCanonical(root, Number.MAX_SAFE_INTEGER)).toHaveLength(canonicalOf(nameOf(length + 1), n));
    expect(exclusiveCanonical(root, Number.NaN)).toHaveLength(canonicalOf(nameOf(length + 1), n));
  });

  it('the bound of every call holds, whatever a caller gives as the bound of its call', () => {
    // A tree whose form is longer than the bound of every call: 70,000 elements that each write a name of 2,000 characters.
    const root = parseXml(`<Invoice xmlns="${UBL}" xmlns:p="${nameOf(2000)}">${'<p:a/>'.repeat(70000)}</Invoice>`);
    expect(canonicalOf(nameOf(2000), 70000)).toBeGreaterThan(MAX_CANONICAL_CHARS);
    const words = `the canonical form of the business document is longer than ${MAX_CANONICAL_CHARS} characters`;
    let reads = 0;
    const twoFaced = { valueOf() { reads += 1; return reads === 1 ? 1 : Infinity; } };
    const others: unknown[] = [undefined, Number.NaN, Infinity, Number.MAX_SAFE_INTEGER, MAX_CANONICAL_CHARS + 1, '5', null, true, [], {}, twoFaced];
    others.forEach((most, k) => expect(() => exclusiveCanonical(root, most as never), `the value at ${k}`).toThrow(words));
    expect(reads).toBe(0);
    // A number under that bound is the bound of the call.
    expect(() => exclusiveCanonical(root, 5)).toThrow('the canonical form of the business document is longer than 5 characters');
  });

  it('the bound counts the bytes of the file, not the characters of its text; an envelope has the bound of its file', () => {
    // 2,000 euro signs in the file: 6,000 bytes, 2,000 characters.
    const n = 1000;
    const euros = '\u20ac'.repeat(2000);
    const fileOfEuros = (name: string) => enc.encode(`<Invoice xmlns="${UBL}" xmlns:p="${name}">${'<p:a/>'.repeat(n)}<t>${euros}</t></Invoice>`);
    const formOfEuros = (name: string) => canonicalOf(name, n) + '<t></t>'.length + euros.length;
    let length = 20;
    while (formOfEuros(nameOf(length + 1)) <= 16 * fileOfEuros(nameOf(length + 1)).length) length += 1;
    const file = fileOfEuros(nameOf(length));
    // The form is within 16 for each byte of the file, and over 16 for each character of its text.
    expect(formOfEuros(nameOf(length))).toBeLessThanOrEqual(16 * file.length);
    expect(formOfEuros(nameOf(length))).toBeGreaterThan(16 * new TextDecoder().decode(file).length);
    const answer = readEinvoice(file);
    expect(answer.ok && new TextDecoder().decode(answer.canonical).length).toBe(formOfEuros(nameOf(length)));
    expect(readEinvoice(fileOfEuros(nameOf(length + 1))).ok).toBe(false);
    // An envelope: the business document inside it has the bound of the whole file.
    const SBDH = 'http://www.unece.org/cefact/namespaces/StandardBusinessDocumentHeader';
    const envelopeOf = (invoice: string) => enc.encode(`<StandardBusinessDocument xmlns="${SBDH}"><StandardBusinessDocumentHeader/>${invoice}</StandardBusinessDocument>`);
    const grown = envelopeOf(`<Invoice xmlns="${UBL}" xmlns:p="${nameOf(2004)}">${'<p:a/>'.repeat(2000)}</Invoice>`);
    expect(readEinvoice(grown)).toEqual({ ok: false, why: `the canonical form of the business document is longer than ${16 * grown.length} characters` });
    expect(readEinvoice(envelopeOf(`<Invoice xmlns="${UBL}"/>`)).ok).toBe(true);
  });

  it('the attributes of an element are in order by the place of their namespace name: long names cost no more work', () => {
    // 499 namespaces whose names of 2,048 characters differ in their last 8 only, and 60 elements that each use all.
    const K = 499;
    const digits = (k: number) => String((k * 7919 + 13) % K).padStart(8, '0');
    const used = Array.from({ length: K }, (_, k) => ` p${k}:a=""`).join('');
    const fileOf = (names: string[]) => enc.encode(`<Invoice xmlns="${UBL}"${names.map((name, k) => ` xmlns:p${k}="${name}"`).join('')}${used}>${`<a${used}/>`.repeat(60)}</Invoice>`);
    const names = Array.from({ length: K }, (_, k) => `urn:${'u'.repeat(MAX_NAMESPACE_NAME_CHARS - 12)}${digits(k)}`);
    const file = fileOf(names);
    // The same file with names that differ in their first 8 characters: a whole compare of two of them stops there.
    const early = fileOf(Array.from({ length: K }, (_, k) => `urn:${digits(k)}${'u'.repeat(MAX_NAMESPACE_NAME_CHARS - 12)}`));
    /** The least time of three reads of a file: the clock of a loaded machine only adds to a read. */
    const leastMs = (bytes: Uint8Array) => Math.min(...[0, 1, 2].map(() => {
      const start = performance.now();
      readEinvoice(bytes);
      return performance.now() - start;
    }));
    const answer = readEinvoice(file);
    if (!answer.ok) throw new Error(answer.why);
    // With each pair of names compared whole, this file of 1.3 MB took 1.4 to 2 s, about 27 times the file whose names
    // differ early. Ordered by the place of the name (the names put in order once), it takes about twice that file's
    // time. The two are read on one machine at one time, so a slow or loaded machine slows both: the ratio is asserted,
    // not the clock, with room for twice the time of today's order.
    const ms = leastMs(file);
    const msEarly = leastMs(early);
    expect(ms, `${Math.round(ms)} ms, and ${Math.round(msEarly)} ms with the names that differ early`).toBeLessThan(4 * msEarly + 50);
    // The order is the order of the names: the prefix of the first attribute of a child names the least name.
    const form = new TextDecoder().decode(answer.canonical);
    const least = names.indexOf([...names].sort()[0]!);
    expect(form.slice(form.indexOf('><a ') + 1, form.indexOf('><a ') + 12).startsWith(`<a p${least}:a=`)).toBe(true);
    // Two prefixes with one namespace name: the local names put them in order.
    expect(exclusiveCanonical(parseXml('<r xmlns:a="urn:x" xmlns:b="urn:x" xmlns:c="urn:w" a:m="1" b:k="2" c:z="3" k="4"/>'))).toBe('<r xmlns:a="urn:x" xmlns:b="urn:x" xmlns:c="urn:w" k="4" c:z="3" b:k="2" a:m="1"></r>');
  });

  it('a reason is never cut inside a character', () => {
    const lone = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
    const lengths = new Set<number>();
    for (let k = 240; k <= 300; k += 1) {
      // A name of an element that holds characters past U+FFFF: the reader names it in its reason.
      const answer = readEinvoice(enc.encode(`<Invoice xmlns="${UBL}"><${'a'.repeat(k)}${'\u{1F600}'.repeat(40)}/></Invoice>`));
      if (answer.ok) throw new Error('that name is no name');
      expect(lone.test(answer.why), `k = ${k}: ${JSON.stringify(answer.why.slice(-8))}`).toBe(false);
      expect(answer.why.endsWith('...'), `k = ${k}`).toBe(true);
      lengths.add(answer.why.length);
    }
    // Some reasons are cut at 300 characters, and some one unit sooner (the cut fell inside a character).
    expect([...lengths].sort()).toEqual([302, 303]);
    // A reason of exactly 300 characters is told whole; one character more is cut.
    const whyOf = (k: number) => { const a = readEinvoice(enc.encode(`<Invoice xmlns="${UBL}"><a:b:${'c'.repeat(k)}/></Invoice>`)); return a.ok ? '' : a.why; };
    const before = 'not a namespace-well-formed name: a:b:'.length;
    expect([whyOf(300 - before).length, whyOf(300 - before).endsWith('...')]).toEqual([300, false]);
    expect([whyOf(301 - before).length, whyOf(301 - before).endsWith('...')]).toEqual([303, true]);
  });
});

describe('the answer of rules is held to its form, for a step and for a mandate too', () => {
  it('a step: an answer in another form, `ok` true beside a failure, `ok` false with none, rules that throw', () => {
    const signed = { iat: 1, status: { a: 1 }, obt: { kind: 'quote', from: 'x' } };
    for (const answer of OTHER_FORMS) expect(stepClaimsOf(signed, () => answer as never), String(answer)).toEqual({ ok: false, failures: [NO_FORM] });
    expect(stepClaimsOf(signed, () => ({ ok: true, failures: ['a failure'] }))).toEqual({ ok: false, failures: ['a failure'] });
    expect(stepClaimsOf(signed, () => ({ ok: false, failures: [] }))).toEqual({ ok: false, failures: ['the claim rules refused the claims and named no failure'] });
    expect(stepClaimsOf(signed, () => ({ ok: false, failures: ['OBT-TRM-5.3-01: x', 'y'] }))).toEqual({ ok: false, failures: ['OBT-TRM-5.3-01: x', 'y'] });
    // What rules throw is not told: it may quote the payload.
    expect(stepClaimsOf(signed, () => { throw new SyntaxError('a secret of the payload'); })).toEqual({ ok: false, failures: ['the rules could not be run on this payload'] });
    expect(stepClaimsOf(signed, 7 as never)).toEqual({ ok: false, failures: ['the rules could not be run on this payload'] });
    // A payload that cannot be read at all, with rules that take it: refused, never a throw.
    const gone = Proxy.revocable({}, {});
    gone.revoke();
    for (const unreadable of [gone.proxy, { get obt() { throw new Error('no'); } }]) {
      expect(stepClaimsOf(unreadable as never, () => ({ ok: true, failures: [] }))).toEqual({ ok: false, failures: ['the payload cannot be read'] });
    }
    // A list of failures is read up to a bound: a length that an answer only claims is no work.
    const claimed = new Proxy([] as string[], { get(target, key) { return key === 'length' ? Number.MAX_SAFE_INTEGER : typeof key === 'string' && /^[0-9]+$/.test(key) ? 'a failure' : Reflect.get(target, key); } });
    const start = performance.now();
    expect(stepClaimsOf(signed, () => ({ ok: false, failures: claimed }))).toEqual({ ok: false, failures: [NO_FORM] });
    expect(performance.now() - start).toBeLessThan(1000);
    const listOf = (n: number) => Array.from({ length: n }, (_, k) => `failure ${k}`);
    expect((stepClaimsOf(signed, () => ({ ok: false, failures: listOf(4096) })) as { failures: string[] }).failures).toHaveLength(4096);
    expect(stepClaimsOf(signed, () => ({ ok: false, failures: listOf(4097) }))).toEqual({ ok: false, failures: [NO_FORM] });
    // Rules that take the payload: it is read.
    expect(stepClaimsOf(signed, () => ({ ok: true, failures: [] }))).toEqual({ ok: true, claims: { iat: 1, status: { a: 1 }, kind: 'quote', from: 'x' } });
  });

  it('a mandate: the same, and its code is read once', async () => {
    const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/mandate-vectors.json'), 'utf8')) as { bases: Record<string, unknown>; vectors: Array<{ name: string; expect: { code: string } }> };
    const good = file.vectors.find((v) => v.expect.code === 'ok')!;
    const bytes = mandateBytesOf(good as never, file as never);
    expect((await checkMandate(bytes, { rules: checkMandateData })).code).toBe('ok');
    const answerOf = async (rules: unknown) => { const r = await checkMandate(bytes, { rules: rules as never }) as { ok: boolean; code: string; detail?: string }; return `${r.ok} ${r.code}: ${r.detail}`; };
    for (const answer of OTHER_FORMS) expect(await answerOf(() => answer), String(answer)).toBe(`false bad_member: ${NO_FORM}`);
    expect(await answerOf(() => ({ ok: true, failures: ['a failure'] }))).toBe('false bad_member: a failure');
    expect(await answerOf(() => ({ ok: false, failures: [] }))).toBe('false bad_member: the claim rules refused the claims and named no failure');
    expect(await answerOf(() => ({ ok: false, code: 'unknown_term', failures: ['a term', 'another'] }))).toBe('false unknown_term: a term; another');
    expect(await answerOf(() => ({ ok: false, code: 'bad_member', failures: ['a member'] }))).toBe('false bad_member: a member');
    expect(await answerOf(() => ({ ok: false, code: 7, failures: ['a member'] }))).toBe('false bad_member: a member');
    expect(await answerOf(() => { throw new SyntaxError('a secret of the mandate'); })).toBe('false bad_member: the rules could not be run on this mandate');
    // Rules that say ok for a mandate that lacks what is read next (the approvers, and the key of each) did not check
    // it: a refusal in fixed words, never an error of the engine.
    const lax = () => ({ ok: true, failures: [] });
    const VOUCHED = 'false bad_member: the claims cannot be checked: the claim rules vouched for a member they did not check';
    const key = { crv: 'P-256', kty: 'EC', x: 'a', y: 'b' };
    for (const lacking of [{ a: 1 }, { 'obt:approvers': 7 }, { 'obt:approvers': [null] }, { 'obt:approvers': [{ uid: 'x' }] }, { 'obt:approvers': [{ uid: { toString: 0 }, 'obt:publicKey': key }] }, { 'obt:approvers': [{ uid: 'x', 'obt:publicKey': { crv: { toString: 0 } } }] }]) {
      const r = await checkMandate(enc.encode(JSON.stringify(lacking)), { rules: lax as never }) as { ok: boolean; code: string; detail?: string };
      expect(`${r.ok} ${r.code}: ${r.detail}`, JSON.stringify(lacking)).toBe(VOUCHED);
    }
    // An approver whose `uid` is not the thumbprint of its key is told as before.
    const other = await checkMandate(enc.encode(JSON.stringify({ 'obt:approvers': [{ uid: 'x', 'obt:publicKey': key }] })), { rules: lax as never }) as { code: string; detail?: string };
    expect([other.code, other.detail]).toEqual(['bad_member', 'the approver x is not the thumbprint of its public key']);
    // The code of an answer counts only when the answer is in its form.
    expect(await answerOf(() => ({ code: 'unknown_term' }))).toBe(`false bad_member: ${NO_FORM}`);
    expect(await answerOf(() => ({ code: 'unknown_term', failures: ['a term'], get ok() { throw new Error('no'); } }))).toBe('false bad_member: the rules could not be run on this mandate');
    // The code is read once: a member that gives `unknown_term` first and another thing next shows one face.
    let reads = 0;
    const twoFaced = { ok: false, failures: ['a term'] };
    Object.defineProperty(twoFaced, 'code', { get() { reads += 1; return reads === 1 ? 'unknown_term' : 'bad_member'; } });
    expect(await answerOf(() => twoFaced)).toBe('false unknown_term: a term');
    expect(reads).toBe(1);
  });
});

describe('a mandate export: the rules of the export and of a record entry are held too', () => {
  it('rules that throw, and an answer in another form: a refusal in fixed words, never a throw', async () => {
    const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/mandate-replay-vectors.json'), 'utf8')) as { signers?: Record<string, object>; vectors: Array<{ name: string; signers?: Record<string, object>; no_rules?: boolean; expect: { verdict: string } }> };
    const v = file.vectors.find((x) => x.expect.verdict === 'ok' && !x.no_rules)!;
    const exported = exportOf(v as never, file as never) as { record: string[] };
    expect(exported.record.length).toBeGreaterThan(0);
    const signerOf = v.signers === undefined ? undefined : (p: { from: string }) => (Object.hasOwn(v.signers!, p.from) ? { ...file.signers![p.from], ...v.signers![p.from] } : undefined);
    const replayWith = async (change: Record<string, unknown>) => { const r = await replayMandate(exported, { rules: { ...mandateRules, ...change }, ...(signerOf ? { signerOf } : {}) } as never) as { verdict: string; detail?: string }; return `${r.verdict}: ${r.detail}`; };
    expect((await replayWith({})).startsWith('ok')).toBe(true);
    const secret = () => { throw new SyntaxError('a secret of the export'); };
    expect(await replayWith({ checkExportData: secret })).toBe('bad_export: the rules could not be run on this export');
    expect(await replayWith({ checkRecordEntryData: secret })).toBe('bad_record: entry 1: the rules could not be run on this entry');
    for (const answer of [undefined, { ok: false }, { ok: 'false', failures: ['x'] }]) {
      expect(await replayWith({ checkExportData: () => answer }), String(answer)).toBe(`bad_export: ${NO_FORM}`);
      expect(await replayWith({ checkRecordEntryData: () => answer }), String(answer)).toBe(`bad_record: entry 1: ${NO_FORM}`);
    }
    expect(await replayWith({ checkExportData: () => ({ ok: false, failures: ['a', 'b'] }) })).toBe('bad_export: a; b');
    expect(await replayWith({ checkRecordEntryData: () => ({ ok: true, failures: ['a'] }) })).toBe('bad_record: entry 1: a');
  });
});

describe('the words of an error, and a value as words', () => {
  it('messageOf reads `message` once, and a member that throws is no message', () => {
    let reads = 0;
    const once = { get message() { reads += 1; if (reads > 1) throw new Error('a second read'); return 'first'; } };
    expect(messageOf(once)).toBe('first');
    expect(reads).toBe(1);
    let faces = 0;
    const twoFaced = { get message() { faces += 1; return faces % 2 ? 'a text' : { an: 'object' }; } };
    expect(messageOf(twoFaced)).toBe('a text');
    expect(messageOf({ get message() { throw new Error('no'); } })).toBe('it failed with no error message');
    expect(messageOf(new Proxy({}, { get() { throw new Error('no'); } }))).toBe('it failed with no error message');
    expect([new Error('down'), null, undefined, 'text', 7, { message: 7 }].map(messageOf)).toEqual(['down', ...new Array(5).fill('it failed with no error message')]);
  });

  it('shownValue: nothing is "undefined", a large whole number is its digits', () => {
    expect([undefined, 1n, () => 0, Symbol('s')].map(shownValue)).toEqual(['undefined', '1', 'a function', 'a symbol']);
    // A proxy that was revoked is an object too (the engine's own test of a list throws for it).
    const gone = Proxy.revocable([], {});
    gone.revoke();
    expect(shownValue(gone.proxy)).toBe('an object');
  });

  it('step 9 says `none` for a member that the receipt does not have', async () => {
    const bytes = new Uint8Array(fs.readFileSync(path.join(HERE, '../fixtures/xml/ubl-invoice.xml')));
    const read = readEinvoice(bytes);
    if (!read.ok) throw new Error(read.why);
    const sha256 = Buffer.from(await globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(read.canonical))).toString('hex');
    const answer = await bindingOf({ einvoices: [{ sha256 }] }, bytes);
    const expected = [`it is ${read.syntax}, the receipt says none`, `its BT-24 is ${read.specification ?? 'absent'}, the receipt says none`, ...(read.process === null ? [] : [`its BT-23 is ${read.process}, the receipt says none`])];
    expect([answer.ok, answer.code, answer.detail]).toEqual([false, 'einvoice_mismatch', expected.join('; ')]);
  });
});

describe('the options of a check', () => {
  it('a file in hand that is no bytes is the caller\'s fault at the top of the check: nothing is read or fetched before', async () => {
    const calls: string[] = [];
    const o = { ...optionsFor(stamped), fetchCrl: async (uri: string) => { calls.push(uri); throw new Error('not reached'); }, fetchStatusList: async (uri: string) => { calls.push(uri); throw new Error('not reached'); } };
    // Also a value that only looks like bytes: an object with the prototype of bytes, a proxy of bytes.
    const noBytes: unknown[] = [new ArrayBuffer(8), new DataView(new ArrayBuffer(8)), 'a text', 7, {}, [1, 2], true, Object.create(Uint8Array.prototype), new Proxy(new Uint8Array(8), {})];
    for (let k = 0; k < noBytes.length; k += 1) {
      await expect(checkReceipt(receiptOf(stamped), { ...o, document: noBytes[k] as never }), `the value at ${k}`).rejects.toThrow(NO_DOCUMENT);
      // Also for a text that is no receipt: the option is read first.
      await expect(checkReceipt('no receipt', { ...o, document: noBytes[k] as never }), `the value at ${k}`).rejects.toThrow(NO_DOCUMENT);
    }
    expect(calls).toEqual([]);
    // The time stamp is not read before either.
    let stampReads = 0;
    const watched = { ...o };
    Object.defineProperty(watched, 'timeStamp', { get() { stampReads += 1; return o.timeStamp; }, enumerable: true });
    Object.defineProperty(watched, 'document', { value: 'a text', enumerable: true });
    await expect(checkReceipt(receiptOf(stamped), watched as never)).rejects.toThrow(NO_DOCUMENT);
    expect(stampReads).toBe(0);
    // No file in hand: no option, or a value that is false. Step 9 is then not run, as before.
    const { document: given, ...noDocument } = optionsFor(stamped) as Options & { document?: Uint8Array };
    expect(given).toBeInstanceOf(Uint8Array);
    const plain = shape(await checkReceipt(receiptOf(stamped), noDocument));
    expect(plain).toContain('binding=null/not_run');
    for (const none of [undefined, null, false, 0, '']) expect(shape(await checkReceipt(receiptOf(stamped), { ...noDocument, document: none as never })), String(none)).toBe(plain);
  });

  it('the file in hand is read once, as plain bytes: bytes of any kind give the answer of the bytes', async () => {
    const { document: given, ...rest } = optionsFor(stamped) as Options & { document: Uint8Array };
    const plain = shape(await checkReceipt(receiptOf(stamped), { ...rest, document: given }));
    expect(plain).toContain('binding=true/ok');
    // Bytes in shared memory (copied first), bytes whose `length` says another number, bytes of another realm.
    const shared = new Uint8Array(new SharedArrayBuffer(given.length));
    shared.set(given);
    const lying = new Uint8Array(given);
    Object.defineProperty(lying, 'length', { get: () => 64 * 1024 * 1024 });
    const foreign = vm.runInNewContext('new Uint8Array(n)', { n: given.length }) as Uint8Array;
    foreign.set(given);
    expect(foreign instanceof Uint8Array).toBe(false);
    for (const [name, document] of [['shared', shared], ['a length that lies', lying], ['another realm', foreign], ['a Buffer', Buffer.from(given)]] as const) {
      expect(shape(await checkReceipt(receiptOf(stamped), { ...rest, document })), name).toBe(plain);
      expect(fileBytesOf(document)).toEqual(new Uint8Array(given));
    }
    expect(fileBytesOf(shared)!.buffer).toBeInstanceOf(ArrayBuffer);
    expect(fileBytesOf(lying)).toHaveLength(given.length);
    // The same for step 9 alone (bindingOf).
    const alone = await bindingOf({ file_sha256: 'no digest' }, given);
    expect(alone.code).toBe('other_document');
    for (const document of [shared, lying, foreign]) expect(await bindingOf({ file_sha256: 'no digest' }, document)).toEqual(alone);
    for (const noBytes of [Object.create(Uint8Array.prototype), new Proxy(new Uint8Array(8), {}), new ArrayBuffer(8)]) await expect(bindingOf({}, noBytes as never)).rejects.toThrow(NO_DOCUMENT);
    // An option that gives the bytes at its first read and another thing after: the first read is the file.
    let reads = 0;
    const twoFaced = { ...rest };
    Object.defineProperty(twoFaced, 'document', { get() { reads += 1; return reads === 1 ? given : 'a text'; }, enumerable: true });
    expect(shape(await checkReceipt(receiptOf(stamped), twoFaced as never))).toBe(plain);
    expect(reads).toBeGreaterThan(0);
  });

  it('a fetcher of the caller is called as a function: it does not get the options of the check', async () => {
    const o = optionsFor(stamped) as Options & { fetchCrl?: (uri: string) => Promise<Uint8Array>; fetchStatusList?: (uri: string) => Promise<string> };
    const seen: unknown[] = [];
    const names: string[] = [];
    const watched = { ...o } as typeof o;
    if (o.fetchStatusList) watched.fetchStatusList = function fetchList(this: unknown, uri: string) { seen.push(this); names.push('status'); return o.fetchStatusList!(uri); };
    if (o.fetchCrl) watched.fetchCrl = function fetchLists(this: unknown, uri: string) { seen.push(this); names.push('crl'); return o.fetchCrl!(uri); };
    expect(shape(await checkReceipt(receiptOf(stamped), watched))).toBe(shape(await checkReceipt(receiptOf(stamped), o)));
    expect(names).toContain('status');
    expect(seen.every((self) => self === undefined)).toBe(true);
  });

  it('the time-stamp reader names the list of anchors as its caller wrote it', async () => {
    const o = optionsFor(stamped);
    const issuerJwt = receiptOf(stamped).trim().split('~')[0]!;
    await expect(checkReceipt(receiptOf(stamped), { ...o, timeStampAnchors: 'a text' as never })).rejects.toThrow(NO_LIST('timeStampAnchors'));
    await expect(readTimeStamp(o.timeStamp, { issuerJwt, anchors: 'a text' as never, now: o.now })).rejects.toThrow(NO_LIST('anchors'));
    await expect(readTimeStamp(o.timeStamp, { issuerJwt, anchors: 'a text' as never, anchorsOption: 'stampAuthorities', now: o.now })).rejects.toThrow(NO_LIST('stampAuthorities'));
    // A name that is no text is not a name.
    await expect(readTimeStamp(o.timeStamp, { issuerJwt, anchors: 'a text' as never, anchorsOption: 7 as never, now: o.now })).rejects.toThrow(NO_LIST('anchors'));
    // The name is read once.
    let nameReads = 0;
    const named = { issuerJwt, anchors: 'a text', now: o.now, get anchorsOption() { nameReads += 1; return nameReads === 1 ? 'first' : Symbol('second'); } };
    await expect(readTimeStamp(o.timeStamp, named as never)).rejects.toThrow(NO_LIST('first'));
    expect(nameReads).toBe(1);
    // With a list, the name changes nothing.
    const [a, b] = [await readTimeStamp(o.timeStamp, { issuerJwt, anchors: o.timeStampAnchors, now: o.now }), await readTimeStamp(o.timeStamp, { issuerJwt, anchors: o.timeStampAnchors, anchorsOption: 'timeStampAnchors', now: o.now })];
    expect([a.ok, b.ok]).toEqual([true, true]);
  });

  it('the check\'s note of the revocation lists that it read is its own: an option `crlsParsed` of a caller is never read', async () => {
    const o = optionsFor(stamped);
    const x5c = (decodeJws(receiptOf(stamped).trim().split('~')[0]!).header as { x5c: string[] }).x5c;
    const plain = shape(await checkReceipt(receiptOf(stamped), o));
    const signer = await checkSignerNow(x5c, o as never);
    let touched = 0;
    const trap = new Proxy(new Map(), { get() { touched += 1; throw new Error('a note of the caller'); }, has() { touched += 1; return true; } });
    // A note that says of every list "read before, and no list": with it read, no revocation list would count.
    const lying = { get: () => null, set: () => lying, has: () => true };
    for (const crlsParsed of [trap, lying, null, {}, 7]) {
      expect(shape(await checkReceipt(receiptOf(stamped), { ...o, crlsParsed } as never)), String(crlsParsed === trap ? 'a trap' : crlsParsed)).toBe(plain);
      expect(await checkSignerNow(x5c, { ...o, crlsParsed } as never)).toEqual(signer);
    }
    // The same for a Business Key.
    const keys = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ key: string; expect: { verdict: string; complete?: boolean } }> };
    const goodKey = keys.vectors.find((x) => x.expect.verdict === 'valid')!;
    const ko = keyOptionsOf(goodKey as never, keys.defaults as never, checkKeyClaims);
    const plainKey = shape(await checkKey(keyOf(goodKey as never), ko as never) as never);
    expect(plainKey.startsWith('valid')).toBe(true);
    for (const crlsParsed of [trap, lying, null]) expect(shape(await checkKey(keyOf(goodKey as never), { ...ko, crlsParsed } as never) as never)).toBe(plainKey);
    expect(touched).toBe(0);
    expect(signer.ok).toBe(true);
  });
});
