/**
 * Damaged inputs (a fuzz run). A reader answers, or throws only what it says it throws. A check answers a verdict, in
 * time, whatever one of its inputs holds, and no detail of it carries the engine's own words. A damaged copy of a
 * document that is still valid says no more than the document and nothing else. Hostile values that are really signed
 * (test/testSeal.mjs) reach the steps after the signature. Each run is the same: a seeded generator and a fixed count.
 * For a longer run before a release: OBT_FUZZ_COUNT (the damaged copies for each input of a check; 30 when it is not
 * set; a reader of bytes gets 2000 times as many) and OBT_FUZZ_SEED. No network: every fetcher answers from fixtures/.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { checkReceipt, checkKey, keySealOf, checkSignerNow, STEP_IDS, KEY_STEP_IDS } from '../src/index.mjs';
import { parseCertificate, parseCrl } from '../src/x509.mjs';
import { readTimeStamp } from '../src/timestamp.mjs';
import { readIssuerList } from '../src/issuerList.mjs';
import { parseIJson } from '../src/iJson.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readVectors, optionsOf, receiptOf, readKeyVectors, keyOptionsOf, keyOf, FIXTURES } from './vectorOptions.mjs';
import { generatorOf, below, damagedCopy, hostileJson } from './damage.mjs';
import { makeSeal } from './testSeal.mjs';

const whole = (text: string | undefined, or: number): number => (text !== undefined && /^[0-9]{1,9}$/.test(text) ? Number(text) : or);
const COUNT = whole(process.env.OBT_FUZZ_COUNT, 30);
const SEED = whole(process.env.OBT_FUZZ_SEED, 20261213);
/** The longest that one call may take. */
const LIMIT_MS = 10_000;
const TEST_MS = 120_000 + COUNT * 6_000;
/** The damaged copies for a reader of bytes: a read takes microseconds, and a fault of a reader shows in about one copy of some thousands. */
const READS = COUNT * 2000;
const VERDICTS = ['valid', 'unknown_issuer', 'do_not_rely', 'not_valid'];
/**
 * Words of an error of the JavaScript engine, and the text that the engine makes of an object where a rule shows a
 * value: no detail that a check gives may hold them.
 */
const ENGINE_WORDS = /Cannot read properties|Cannot convert|is not a function|is not iterable|is not defined|is not a constructor|\[object Object\]/;
const PART_NOT_THERE = 'DER: a part that the form needs is not there';

const bytesOf = (name: string): Uint8Array => new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)));
const textOf = (name: string): string => fs.readFileSync(path.join(FIXTURES, name), 'utf8');
const b64u = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64url');
const unB64u = (text: string): Uint8Array => new Uint8Array(Buffer.from(text, 'base64url'));
const latin1 = (text: string): Uint8Array => new Uint8Array(Buffer.from(text, 'latin1'));
const unLatin1 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('latin1');
const utf8 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('utf8');
const toUtf8 = (text: string): Uint8Array => new TextEncoder().encode(text);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
/** What the first lines of a failure say: at most five problems, with the seed that gives them again. */
const said = (problems: string[]): string[] => problems.slice(0, 5).map((p) => `${p} (OBT_FUZZ_SEED=${SEED} OBT_FUZZ_COUNT=${COUNT})`);
const wordsOf = (e: unknown): string => (e instanceof Error ? `${e.constructor.name}: ${e.message}` : String(e)).slice(0, 160);
/**
 * A call's answer and its time. The time is measured around the call: a call that works for long without a wait is
 * seen too (a timer is not). A call that never answers ends at the test's own limit.
 */
async function timed<X>(call: () => Promise<X>, problems: string[], what: string): Promise<X | undefined> {
  const start = performance.now();
  let answer: X;
  try { answer = await call(); } catch (e) { problems.push(`${what}: ${wordsOf(e)}`); return undefined; }
  const ms = performance.now() - start;
  if (ms > LIMIT_MS) problems.push(`${what}: the answer took ${Math.round(ms)} ms`);
  return answer;
}

describe('a damaged input of a reader: it answers, or it throws only what it says it throws', () => {
  const ders = fs.readdirSync(FIXTURES).filter((name) => name.endsWith('.der')).sort();
  for (const [what, names, read] of [
    ['the certificate reader', ders.filter((name) => !name.startsWith('crl')), parseCertificate],
    ['the revocation list reader', ders.filter((name) => name.startsWith('crl')), parseCrl],
  ] as const) {
    it(`${what}: an answer, or a RangeError (${names.length} files)`, () => {
      expect(names.length).toBeGreaterThan(20);
      const next = generatorOf(SEED + what.length);
      const seeds = names.map((name) => bytesOf(name));
      const problems: string[] = [];
      let answered = 0;
      let refused = 0;
      let partNotThere = 0;
      for (let n = 0; n < READS; n += 1) {
        const i = below(next, seeds.length);
        const copy = damagedCopy(seeds[i]!, next);
        if (copy === null) continue;
        try { read(copy); answered += 1; } catch (e) {
          if (!(e instanceof RangeError)) { problems.push(`${names[i]} #${n}: ${wordsOf(e)}`); continue; }
          refused += 1;
          if (e.message === PART_NOT_THERE) partNotThere += 1;
        }
      }
      expect(said(problems)).toEqual([]);
      // Both happen: a copy that still reads (the damage is in a part that the reader does not look at), and one that does not.
      expect(answered).toBeGreaterThan(0);
      expect(refused).toBeGreaterThan(READS / 2);
      // "A part is not there" is the rare fault of a few copies in ten thousand. More of them is a fault of the
      // reader's own code that reads as one.
      expect(partNotThere).toBeLessThan(READS / 100);
    }, TEST_MS);
  }

  it('the time-stamp reader, each stamp with its own receipt: an answer; a damaged stamp that is still taken says what the stamp said', async () => {
    const file = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ receipt: string; time_stamp?: string }> };
    const names = fs.readdirSync(FIXTURES).filter((name) => name.endsWith('.tsr')).sort();
    expect(names.length).toBeGreaterThan(10);
    // The receipt that a stamp is over, and the anchors and the time of its vector.
    const worlds = names.map((name) => {
      const vector = file.vectors.find((v) => v.time_stamp === name) ?? { receipt: 'receipt-valid.sd-jwt', time_stamp: name };
      const o = optionsOf(vector, file.defaults, undefined) as { timeStampAnchors: Uint8Array[]; now: Date };
      return { name, seed: bytesOf(name), opts: { issuerJwt: receiptOf(vector).trim().split('~')[0]!, anchors: o.timeStampAnchors, now: o.now } };
    });
    const clean = await Promise.all(worlds.map((w) => readTimeStamp(w.seed, w.opts)));
    expect(clean.filter((answer) => answer.ok === true).length).toBeGreaterThan(0);
    // A stamp that is not read for a reason in a part that no one signs: it holds more certificates than the reader
    // takes. A copy with one of them damaged away is the same signed stamp with fewer, so it may be taken.
    const NOT_READ_FOR_AN_UNSIGNED_PART = ['stamp-too-many-certificates.tsr'];
    for (const name of NOT_READ_FOR_AN_UNSIGNED_PART) expect(clean[names.indexOf(name)], name).toMatchObject({ ok: null, code: 'unsupported_timestamp' });
    const next = generatorOf(SEED + 3);
    const problems: string[] = [];
    for (let n = 0; n < COUNT * 20; n += 1) {
      const i = below(next, worlds.length);
      const copy = damagedCopy(worlds[i]!.seed, next);
      if (copy === null) continue;
      const what = `${names[i]} #${n}`;
      const answer = await timed(() => readTimeStamp(copy, worlds[i]!.opts), problems, what);
      if (answer === undefined) continue;
      if (answer === null || typeof answer !== 'object' || ![true, false, null].includes(answer.ok)) { problems.push(`${what}: no answer of its form`); continue; }
      if (answer.ok !== true && ENGINE_WORDS.test(answer.detail)) problems.push(`${what}: the engine's words in the detail: ${answer.detail.slice(0, 120)}`);
      const was = clean[i]!;
      if (answer.ok === true && !NOT_READ_FOR_AN_UNSIGNED_PART.includes(names[i]!) && !(was.ok === true && answer.genTime.getTime() === was.genTime.getTime() && answer.tsa === was.tsa)) problems.push(`${what}: a damaged stamp is taken, and it says another thing than the stamp`);
    }
    expect(said(problems)).toEqual([]);
  }, TEST_MS);

  it('the I-JSON reader: a value, a SyntaxError, or a RangeError', () => {
    const payloadOf = (name: string): Uint8Array => unB64u(textOf(name).trim().split('~')[0]!.split('.')[1]!);
    const seeds = [payloadOf('receipt-valid.sd-jwt'), payloadOf('key-valid.sd-jwt'), toUtf8('{"a":{"b":[1,2,{"c":"\\ud83d\\ude00","d":null}],"e":"x"},"f":true,"g":-1.5e3,"h":"\\u0041","i":"\\udfff"}')];
    const next = generatorOf(SEED + 4);
    const problems: string[] = [];
    for (let n = 0; n < READS; n += 1) {
      const copy = damagedCopy(seeds[below(next, seeds.length)]!, next);
      if (copy === null) continue;
      try { parseIJson(utf8(copy)); } catch (e) { if (!(e instanceof SyntaxError) && !(e instanceof RangeError)) problems.push(`#${n}: ${wordsOf(e)}`); }
    }
    expect(said(problems)).toEqual([]);
  }, TEST_MS);
});

/**
 * Whether `part` says nothing that `whole` does not say: each member of it is in `whole`, with a value that is a part
 * of that one; each entry of a list is a part of an entry of `whole`, the entries in their order and each one once.
 */
function isPartOf(part: unknown, whole_: unknown): boolean {
  if (Array.isArray(part)) {
    if (!Array.isArray(whole_)) return false;
    let at = 0;
    for (const x of part) {
      while (at < whole_.length && !isPartOf(x, whole_[at])) at += 1;
      if (at === whole_.length) return false;
      at += 1;
    }
    return true;
  }
  if (part !== null && typeof part === 'object') {
    if (whole_ === null || typeof whole_ !== 'object' || Array.isArray(whole_)) return false;
    return Object.keys(part).every((name) => Object.hasOwn(whole_, name) && isPartOf((part as Record<string, unknown>)[name], (whole_ as Record<string, unknown>)[name]));
  }
  return part === whole_;
}

/** The parts of a compact SD-JWT: the three parts of the issuer's JWT, and what comes after each `~`. */
const partsOf = (compact: string) => {
  const [jwt, ...rest] = compact.trim().split('~');
  const [header, payload, signature] = jwt!.split('.');
  return { header: header!, payload: payload!, signature: signature!, rest };
};
const joined = (p: ReturnType<typeof partsOf>): string => `${p.header}.${p.payload}.${p.signature}~${p.rest.join('~')}`;

interface Answer { verdict: string; steps: Array<{ id: string; ok: boolean | null; detail: string }>; claims: unknown; issuer: unknown; status?: unknown; timeStamp?: unknown }
type Options = Record<string, unknown>;
/** One input of a check, damaged: the document and the options that the check gets, or null when nothing changed. `own`: the damage is in the document itself. */
type Damage = [name: string, own: boolean, make: (next: () => number) => [string, Options] | null];
/**
 * Whether a still-valid answer of a damaged copy says what the document says: no more than the document (`clean`),
 * no less than the document with no disclosure (`least`; undefined when that one is not valid), and the same issuer,
 * status and time.
 */
const saysWhatTheDocumentSays = (answer: Answer, clean: Answer, least: unknown): boolean => isPartOf(answer.claims, clean.claims)
  && (least === undefined || isPartOf(least, answer.claims)) && same(answer.issuer, clean.issuer) && same(answer.status, clean.status) && same(answer.timeStamp, clean.timeStamp);

const formOf = (answer: Answer, stepIds: readonly string[]): string | null => {
  if (answer === null || typeof answer !== 'object' || !VERDICTS.includes(answer.verdict) || !Array.isArray(answer.steps)) return 'no answer of its form';
  if (answer.steps.some((s, i) => s.id !== stepIds[i] || ![true, false, null].includes(s.ok) || typeof s.detail !== 'string')) return 'a step that is not in its form';
  const engine = answer.steps.find((s) => ENGINE_WORDS.test(s.detail));
  return engine === undefined ? null : `the engine's words in the detail of ${engine.id}: ...${engine.detail.slice(Math.max(0, engine.detail.search(ENGINE_WORDS) - 60), engine.detail.search(ENGINE_WORDS) + 60)}`;
};

/** The inputs of a check of an SD-JWT document (a receipt, a key), each damaged in its turn. */
function damagesOf(compact: string, options: Options): Damage[] {
  const parts = partsOf(compact);
  const bytesAt = (name: string): Uint8Array[] => (Array.isArray(options[name]) ? options[name] as Uint8Array[] : []);
  const onePart = (name: 'header' | 'payload' | 'signature') => (next: () => number): [string, Options] | null => {
    const copy = damagedCopy(unB64u(parts[name]), next);
    return copy === null ? null : [joined({ ...parts, [name]: b64u(copy) }), options];
  };
  const hostilePart = (name: 'header' | 'payload') => (next: () => number): [string, Options] | null => {
    const text = hostileJson(utf8(unB64u(parts[name])), next);
    return text === null ? null : [joined({ ...parts, [name]: b64u(toUtf8(text)) }), options];
  };
  const header = JSON.parse(utf8(unB64u(parts.header))) as { x5c: string[] };
  const out: Damage[] = [
    ['the document, as text', true, (next) => { const copy = damagedCopy(latin1(compact), next); return copy === null ? null : [unLatin1(copy), options]; }],
    ['its header', true, onePart('header')],
    ['its payload', true, onePart('payload')],
    ['its signature', true, onePart('signature')],
    ['a hostile value in its header', true, hostilePart('header')],
    ['a hostile value in its payload', true, hostilePart('payload')],
    ['a certificate of its x5c', true, (next) => {
      const x5c = [...header.x5c];
      const i = below(next, x5c.length);
      const copy = damagedCopy(new Uint8Array(Buffer.from(x5c[i]!, 'base64')), next);
      if (copy === null) return null;
      x5c[i] = Buffer.from(copy).toString('base64');
      return [joined({ ...parts, header: b64u(toUtf8(JSON.stringify({ ...header, x5c }))) }), options];
    }],
    ['disclosures taken out', true, (next) => {
      // The parts between the `~`, but the last one (nothing, or the key binding): one time in four all of them go,
      // else each one goes or stays by chance.
      if (parts.rest.length < 2) return null;
      const all = below(next, 4) === 0;
      const rest = parts.rest.filter((_, i) => i === parts.rest.length - 1 || (!all && below(next, 2) === 0));
      return rest.length === parts.rest.length ? null : [joined({ ...parts, rest }), options];
    }],
    ['a part after a `~` (a disclosure, the key binding)', true, (next) => {
      const rest = [...parts.rest];
      const i = below(next, rest.length);
      const dots = rest[i]!.split('.');
      const j = below(next, dots.length);
      const copy = damagedCopy(unB64u(dots[j]!), next);
      if (copy === null) return null;
      dots[j] = b64u(copy);
      rest[i] = dots.join('.');
      return [joined({ ...parts, rest }), options];
    }],
    ['a hostile value in a part after a `~`', true, (next) => {
      const rest = [...parts.rest];
      const i = below(next, rest.length);
      const dots = rest[i]!.split('.');
      const j = below(next, Math.min(2, dots.length));
      const text = hostileJson(utf8(unB64u(dots[j]!)), next);
      if (text === null) return null;
      dots[j] = b64u(toUtf8(text));
      rest[i] = dots.join('.');
      return [joined({ ...parts, rest }), options];
    }],
  ];
  // What the checker is given, or fetches, beside the document.
  for (const name of ['trustAnchors', 'revocationLists', 'timeStampAnchors'] as const) {
    if (bytesAt(name).length === 0) continue;
    out.push([`an entry of ${name}`, false, (next) => {
      const list = [...bytesAt(name)];
      const i = below(next, list.length);
      const copy = damagedCopy(list[i]!, next);
      if (copy === null) return null;
      list[i] = copy;
      return [compact, { ...options, [name]: list }];
    }]);
  }
  for (const name of ['typeMetadata', 'document', 'timeStamp'] as const) {
    if (!(options[name] instanceof Uint8Array)) continue;
    out.push([name, false, (next) => { const copy = damagedCopy(options[name] as Uint8Array, next); return copy === null ? null : [compact, { ...options, [name]: copy }]; }]);
  }
  if (options.typeMetadata instanceof Uint8Array) {
    out.push(['a hostile value in typeMetadata', false, (next) => { const text = hostileJson(utf8(options.typeMetadata as Uint8Array), next); return text === null ? null : [compact, { ...options, typeMetadata: toUtf8(text) }]; }]);
  }
  if (typeof options.fetchCrl === 'function') {
    const fetchCrl = options.fetchCrl as (uri: string) => Promise<Uint8Array>;
    out.push(['a revocation list that is fetched', false, (next) => [compact, { ...options, fetchCrl: async (uri: string) => { const list = await fetchCrl(uri); return damagedCopy(list, next) ?? list; } }]]);
  }
  const fetchStatusList = options.fetchStatusList as (uri: string) => Promise<string>;
  out.push(['the status list', false, (next) => [compact, { ...options, fetchStatusList: async (uri: string) => { const list = await fetchStatusList(uri); const copy = damagedCopy(latin1(list), next); return copy === null ? list : unLatin1(copy); } }]]);
  out.push(['a hostile value in the status list', false, (next) => [compact, { ...options, fetchStatusList: async (uri: string) => {
    const dots = (await fetchStatusList(uri)).trim().split('.');
    const j = below(next, 2);
    const text = hostileJson(utf8(unB64u(dots[j]!)), next);
    if (text !== null) dots[j] = b64u(toUtf8(text));
    return dots.join('.');
  } }]]);
  return out;
}

/**
 * Runs each damage COUNT times through `check`. It gives the problems; for each input how often the damaged copy was
 * still `valid`; and whether the document with no disclosure is valid too (then a copy with fewer disclosures is).
 */
async function fuzz(check: (compact: string, options: Options) => Promise<Answer>, stepIds: readonly string[], compact: string, options: Options, salt: number) {
  const clean = await check(compact, options);
  expect(clean.verdict).toBe('valid');
  // The document with no disclosure at all: what a valid copy of the document says at the least.
  const parts = partsOf(compact);
  const bare = await check(`${parts.header}.${parts.payload}.${parts.signature}~`, options);
  const least = bare.verdict === 'valid' ? bare.claims : undefined;
  const problems: string[] = [];
  const stillValid: Record<string, number> = {};
  for (const [k, [name, own, make]] of damagesOf(compact, options).entries()) {
    const next = generatorOf(SEED + salt * 1000 + k);
    for (let n = 0; n < COUNT; n += 1) {
      const made = make(next);
      if (made === null) continue;
      const what = `${name} #${n}`;
      const answer = await timed(() => check(made[0], made[1]), problems, what);
      if (answer === undefined) continue;
      const form = formOf(answer, stepIds);
      if (form !== null) { problems.push(`${what}: ${form}`); continue; }
      if (answer.verdict !== 'valid') continue;
      stillValid[name] = (stillValid[name] ?? 0) + 1;
      if (!own) continue;
      // A damaged copy of the document that is still valid says no more than the document and no less than the
      // document with no disclosure; and the same issuer, status and time.
      if (!saysWhatTheDocumentSays(answer, clean, least)) problems.push(`${what}: a damaged copy is valid, and it says another thing than the document`);
    }
  }
  return { problems, stillValid, bareIsValid: least !== undefined };
}

/**
 * The inputs that the issuer signed, but the signature itself: no damage in one of them leaves the document valid.
 * (A signature has more than one text: the other form of an ECDSA signature, and another last base64url character,
 * verify too. Such a copy says the same; the check above holds that.)
 */
const SIGNED = ['its header', 'its payload', 'a hostile value in its header', 'a hostile value in its payload', 'a certificate of its x5c'];

describe('a damaged input of a check: a verdict, in time; a damaged document never says more than its original', () => {
  it('the check of what a damaged copy says: it takes the document with fewer disclosures, and refuses an answer that says another thing', async () => {
    const file = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ receipt: string; time_stamp?: string; expect: { verdict: string; complete: boolean } }> };
    const vector = file.vectors.find((v) => v.expect.verdict === 'valid' && v.expect.complete && v.time_stamp !== undefined)!;
    const options = optionsOf(vector, file.defaults, checkReceiptClaims);
    const clean = await checkReceipt(receiptOf(vector), options) as unknown as Answer;
    const parts = partsOf(receiptOf(vector));
    const bare = await checkReceipt(`${parts.header}.${parts.payload}.${parts.signature}~`, options) as unknown as Answer;
    expect([clean.verdict, bare.verdict]).toEqual(['valid', 'valid']);
    expect(same(clean.claims, bare.claims)).toBe(false);
    const c = clean.claims as Record<string, unknown> & { decisions: unknown[]; document: Record<string, unknown> };
    const says = (claims: unknown, more: Partial<Answer> = {}): boolean => saysWhatTheDocumentSays({ ...clean, claims, ...more }, clean, bare.claims);
    // The document itself, and the document with no disclosure, say what the document says.
    expect([says(clean.claims), says(bare.claims)]).toEqual([true, true]);
    // Answers that say another thing.
    expect(c.decisions.length).toBeGreaterThanOrEqual(1);
    const without = (name: string) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== name));
    const other: Array<[string, unknown]> = [
      ['no claims at all', {}],
      ['a list with no entry', { ...c, decisions: [] }],
      ['an entry of a list twice', { ...c, decisions: [c.decisions[0], ...c.decisions] }],
      ['a member gone that the issuer shows to all: exp', without('exp')],
      ['a member gone that the issuer shows to all: status', without('status')],
      ['a member gone that the issuer shows to all: document', without('document')],
      ['only one member of the document left', { ...c, document: Object.fromEntries(Object.entries(c.document).slice(0, 1)) }],
      ['one more member', { ...c, more: 1 }],
      ['another value of a member', { ...c, exp: 1 }],
    ];
    if (c.decisions.length >= 2) other.push(['a list in another order', { ...c, decisions: [...c.decisions].reverse() }], ['one entry twice and another gone', { ...c, decisions: [c.decisions[0], c.decisions[0], ...c.decisions.slice(2)] }]);
    for (const [name, claims] of other) expect(says(claims), name).toBe(false);
    // The same claims with another issuer, status or time.
    for (const more of [{ issuer: { name: 'another' } }, { status: 'another' }, { timeStamp: null }]) expect(says(clean.claims, more), JSON.stringify(more)).toBe(false);
  }, TEST_MS);

  // Two receipts. One has a time stamp, which is over the issuer's whole JWT: it is a second seal on the signature.
  // The other has none, so there the signature check stands alone.
  const receipts = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ receipt: string; time_stamp?: string; expect: { verdict: string; complete: boolean } }> };
  for (const [what, salt, vector] of [
    ['with its time stamp', 1, receipts.vectors.find((v) => v.expect.verdict === 'valid' && v.expect.complete && v.time_stamp !== undefined)],
    ['with no time stamp', 2, receipts.vectors.find((v) => v.expect.verdict === 'valid' && v.time_stamp === undefined)],
  ] as const) {
    it(`the receipt check, over a valid receipt ${what}`, async () => {
      const { problems, stillValid, bareIsValid } = await fuzz(checkReceipt as never, STEP_IDS, receiptOf(vector!), optionsOf(vector!, receipts.defaults, checkReceiptClaims) as Options, salt);
      expect(said(problems)).toEqual([]);
      for (const name of SIGNED) expect(stillValid[name] ?? 0, name).toBe(0);
      // The check of what a damaged copy says ran: a receipt with disclosures taken out is valid, and says less.
      expect(bareIsValid).toBe(true);
      expect(stillValid['disclosures taken out'] ?? 0).toBeGreaterThan(0);
    }, TEST_MS);
  }

  // Two keys. One is shown with a key binding, which is over the key as it is shown: a second seal too. The other is
  // the key as issued.
  const keys = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ key: string; expect: { verdict: string; complete: boolean } }> };
  const bound = (v: { key: string }): boolean => keyOf(v).trim().split('~').pop() !== '';
  for (const [what, salt, vector] of [
    ['with its key binding', 3, keys.vectors.find((v) => v.expect.verdict === 'valid' && v.expect.complete && bound(v))],
    ['as issued, with no key binding', 4, keys.vectors.find((v) => v.expect.verdict === 'valid' && !bound(v))],
  ] as const) {
    it(`the key check, over a valid Business Key ${what}`, async () => {
      const { problems, stillValid, bareIsValid } = await fuzz(checkKey as never, KEY_STEP_IDS, keyOf(vector!), keyOptionsOf(vector!, keys.defaults, checkKeyClaims) as Options, salt);
      expect(said(problems)).toEqual([]);
      for (const name of SIGNED) expect(stillValid[name] ?? 0, name).toBe(0);
      // A key as issued with its disclosures taken out is valid, and says less. (A key binding is over the disclosures too.)
      if (!bound(vector!)) { expect(bareIsValid).toBe(true); expect(stillValid['disclosures taken out'] ?? 0).toBeGreaterThan(0); }
    }, TEST_MS);
  }
});

describe('hostile values that are really signed: the steps after the signature see them, and the check answers', () => {
  const fixtureOf = (compact: string) => {
    const p = partsOf(compact);
    return { header: JSON.parse(utf8(unB64u(p.header))) as { iat: unknown }, payload: JSON.parse(utf8(unB64u(p.payload))) as { iss: string; status: { status_list: { uri: string } } }, disclosures: p.rest.slice(0, -1) };
  };
  for (const [what, salt, file, width, check, stepIds, optionsFor] of [
    ['a receipt', 5, 'receipt-valid.sd-jwt', 4, checkReceipt, STEP_IDS, () => { const v = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ receipt: string; time_stamp?: string; expect: { verdict: string } }> }; return optionsOf(v.vectors.find((x) => x.receipt === 'receipt-valid.sd-jwt' && x.expect.verdict === 'valid' && x.time_stamp === undefined)!, v.defaults, checkReceiptClaims); }],
    ['a Business Key', 6, 'key-valid.sd-jwt', 1, checkKey, KEY_STEP_IDS, () => { const v = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ key: string; expect: { verdict: string } }> }; return keyOptionsOf(v.vectors.find((x) => x.key === 'key-valid.sd-jwt' && x.expect.verdict === 'valid')!, v.defaults, checkKeyClaims); }],
  ] as const) {
    it(`${what}, signed by a seal of the test: under a listed issuer, and under an unknown one`, async () => {
      const base = optionsFor() as Options & { now: Date };
      const f = fixtureOf(textOf(file));
      const seal = await makeSeal({ now: base.now, iss: f.payload.iss });
      const nowS = Math.floor(base.now.getTime() / 1000);
      const token = await seal.statusList({ uri: f.payload.status.status_list.uri, bits: width, iat: nowS - 10, exp: nowS + 3000 });
      const listed: Options = { ...base, ...seal.anchors, revocationLists: [seal.crl], fetchCrl: undefined, fetchStatusList: async () => token, trustAnchorFacts: undefined };
      const unknown: Options = { ...listed, trustAnchors: [], trustAnchorIssuers: [], trustAnchorPolicies: [] };
      const run = check as unknown as (compact: string, options: Options) => Promise<Answer>;
      // The document as it is, signed again by the test's seal: valid. So what follows is the hostile value's doing.
      expect((await run(await seal.sdJwt(f.payload, f.disclosures, f.header.iat), listed)).verdict).toBe('valid');
      const next = generatorOf(SEED + salt * 1000);
      const problems: string[] = [];
      let rounds = 0;
      let pastTheSignature = 0;
      for (let n = 0; n < COUNT * 4; n += 1) {
        const text = hostileJson(JSON.stringify(f.payload), next);
        if (text === null) continue;
        rounds += 1;
        const compact = await seal.sdJwt(text, f.disclosures, f.header.iat);
        for (const [under, options] of [['listed', listed], ['unknown', unknown]] as const) {
          const what_ = `#${n}, ${under}`;
          const answer = await timed(() => run(compact, options), problems, what_);
          if (answer === undefined) continue;
          const form = formOf(answer, stepIds);
          if (form !== null) { problems.push(`${what_}: ${form}`); continue; }
          if (answer.steps.find((s) => s.id === 'signature')?.ok === true) pastTheSignature += 1;
        }
      }
      expect(said(problems)).toEqual([]);
      // Most rounds get past the signature step: the steps after it saw the hostile value.
      expect(pastTheSignature).toBeGreaterThan(rounds);
    }, TEST_MS);
  }
});

describe('a damaged input of the other entry points: an answer of their form', () => {
  it('the seal of a key (keySealOf) and the vetting of one signer (checkSignerNow)', async () => {
    const keys = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ key: string; expect: { verdict: string } }> };
    const vector = keys.vectors.find((v) => v.key === 'key-valid.sd-jwt' && v.expect.verdict === 'valid')!;
    const options = keyOptionsOf(vector, keys.defaults, checkKeyClaims) as Options;
    const compact = keyOf(vector);
    const clean = await keySealOf(compact, options as never);
    expect(clean.sealed).toBe(true);
    const problems: string[] = [];
    for (const [k, [name, own, make]] of damagesOf(compact, options).entries()) {
      if (!own) continue;
      const next = generatorOf(SEED + 7000 + k);
      for (let n = 0; n < COUNT; n += 1) {
        const made = make(next);
        if (made === null) continue;
        const what = `keySealOf, ${name} #${n}`;
        const answer = await timed(() => keySealOf(made[0], made[1] as never), problems, what);
        if (answer === undefined) continue;
        if (answer === null || typeof answer !== 'object' || typeof answer.sealed !== 'boolean' || typeof answer.detail !== 'string' || ENGINE_WORDS.test(answer.detail)) { problems.push(`${what}: no answer of its form`); continue; }
        // A key that is still sealed is the same key: the seal is over its header and payload.
        if (answer.sealed && clean.sealed && answer.keyDigest !== clean.keyDigest) problems.push(`${what}: a damaged key is sealed, with another key digest`);
      }
    }
    const receipts = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ receipt: string; time_stamp?: string; expect: { verdict: string } }> };
    const receipt = receipts.vectors.find((v) => v.expect.verdict === 'valid' && v.time_stamp === undefined)!;
    const signerOptions = optionsOf(receipt, receipts.defaults, checkReceiptClaims);
    const x5c = (JSON.parse(utf8(unB64u(partsOf(receiptOf(receipt)).header))) as { x5c: string[] }).x5c;
    expect((await checkSignerNow(x5c, signerOptions as never)).ok).toBe(true);
    const seal = new Uint8Array(Buffer.from(x5c[0]!, 'base64'));
    const signedPart = (parseCertificate(seal) as unknown as { tbs: Uint8Array }).tbs;
    const next = generatorOf(SEED + 8000);
    for (let n = 0; n < COUNT * 4; n += 1) {
      const copy = damagedCopy(seal, next);
      const hostile = hostileJson(JSON.stringify(x5c), next);
      const given: unknown = n % 2 === 0 ? (copy === null ? null : [Buffer.from(copy).toString('base64'), ...x5c.slice(1)]) : (hostile === null ? null : JSON.parse(hostile));
      if (given === null) continue;
      const what = `checkSignerNow #${n}`;
      const answer = await timed(() => checkSignerNow(given as never, signerOptions as never), problems, what);
      if (answer === undefined) continue;
      if (answer === null || typeof answer !== 'object' || typeof answer.ok !== 'boolean' || typeof answer.detail !== 'string' || ENGINE_WORDS.test(answer.detail)) problems.push(`${what}: no answer of its form`);
      else if (answer.ok) {
        // The reader takes a certificate in one form only, so no damaged copy is vetted (test/oneForm.test.ts holds
        // each form). Were one vetted, it must at the least hold the same signed part.
        problems.push(`${what}: a damaged chain is vetted`);
        let part: Uint8Array | null = null;
        try { part = n % 2 === 0 && copy !== null ? (parseCertificate(copy) as unknown as { tbs: Uint8Array }).tbs : null; } catch { part = null; }
        if (part === null || part.length !== signedPart.length || !part.every((x, i) => x === signedPart[i])) problems.push(`${what}: a damaged chain is vetted, and its signed part is another`);
      }
    }
    expect(said(problems)).toEqual([]);
  }, TEST_MS);

  it('the issuer list reader (readIssuerList)', async () => {
    const file = JSON.parse(textOf('issuer-list-vectors.json')) as { vectors: Array<{ list: string; anchor: string; now: string; last_sequence?: number; last_issued?: string; fetched_from?: string; expect: { code: string } }> };
    const vector = file.vectors.find((v) => v.expect.code === 'ok')!;
    const options = { anchor: bytesOf(vector.anchor), now: new Date(vector.now), ...(vector.last_sequence === undefined ? {} : { lastSequence: vector.last_sequence }), ...(vector.last_issued === undefined ? {} : { lastIssued: new Date(vector.last_issued) }), ...(vector.fetched_from === undefined ? {} : { fetchedFrom: vector.fetched_from }) };
    const list = textOf(vector.list).trim();
    const clean = await readIssuerList(list, options);
    expect(clean.ok).toBe(true);
    const dots = list.split('.');
    const next = generatorOf(SEED + 9000);
    const problems: string[] = [];
    for (let n = 0; n < COUNT * 8; n += 1) {
      let given: string | null = null;
      if (n % 3 === 0) { const copy = damagedCopy(latin1(list), next); given = copy === null ? null : unLatin1(copy); }
      else {
        const j = n % 3 === 1 ? 0 : 1;
        const text = hostileJson(utf8(unB64u(dots[j]!)), next);
        given = text === null ? null : dots.map((part, i) => (i === j ? b64u(toUtf8(text)) : part)).join('.');
      }
      if (given === null) continue;
      const what = `readIssuerList #${n}`;
      const answer = await timed(() => readIssuerList(given, options), problems, what);
      if (answer === undefined) continue;
      if (answer === null || typeof answer !== 'object' || typeof answer.ok !== 'boolean') { problems.push(`${what}: no answer of its form`); continue; }
      if (!answer.ok && (typeof answer.detail !== 'string' || ENGINE_WORDS.test(answer.detail))) problems.push(`${what}: a refusal with no words of its own`);
      // A list that is still read is the list: the operator signed its header and payload.
      if (answer.ok && !same(answer, clean)) problems.push(`${what}: a damaged list is read, and it says another thing than the list`);
    }
    expect(said(problems)).toEqual([]);
  }, TEST_MS);
});
