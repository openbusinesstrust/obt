/**
 * How long a receiver may keep a status list (`statusListUsable`), and the two times that each check gives for it
 * (`statusListExp`, `statusListTtl`). Over the EXAMPLE fixtures and vectors. Nothing is mocked.
 * After a business cancels a permit (Part 2 OBT-PMT-7-08) a receiver that keeps lists refuses the permit at the latest
 * `ttl` seconds after its last read, and no list counts after its `exp`: the business chooses both times.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { checkKey, checkReceipt, statusListUsable, STATUS_LIST_MAX_AHEAD_S } from '../src/index.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readVectors, optionsOf, receiptOf, readKeyVectors, keyOptionsOf, keyOf, FIXTURES } from './vectorOptions.mjs';

const payloadOf = (name: string): { iat: number; exp: number; ttl: number } =>
  JSON.parse(Buffer.from(fs.readFileSync(path.join(FIXTURES, name), 'utf8').split('.')[1]!, 'base64url').toString('utf8')) as { iat: number; exp: number; ttl: number };

describe('🔒 how long a receiver may keep a status list', () => {
  it('until the exp of the list, and for at most ttl seconds after the read', () => {
    const list = { exp: 2000, ttl: 60 };
    const rows: Array<[number, number, boolean]> = [
      [1000, 1000, true], [1000, 1059, true], [1000, 1060, true], [1000, 1061, false], // ttl: "not more than 60 seconds before"
      [1950, 1999, true], [1950, 2000, false], [1990, 2000, false], [1999, 1999, true], [2000, 2000, false], // exp: at its exp a list has ended
      [1000, 999, false], // a clock that went back
    ];
    for (const [readAt, now, want] of rows) expect(statusListUsable(list, readAt, now), `read at ${readAt}, now ${now}`).toBe(want);
  });
  it('a list with no ttl (or one that is no positive whole number) counts only in the second in which it was read', () => {
    for (const ttl of [null, undefined, 0, -1, 1.5, '60', Number.NaN, 2 ** 53]) {
      expect(statusListUsable({ exp: 2000, ttl: ttl as never }, 1000, 1000), String(ttl)).toBe(true);
      expect(statusListUsable({ exp: 2000, ttl: ttl as never }, 1000, 1001), String(ttl)).toBe(false);
    }
  });
  it('what is no list with an exp gives "no"; a time that is no NumericDate is the caller\'s own error', () => {
    for (const not of [null, undefined, {}, { ttl: 60 }, { exp: null, ttl: 60 }, { exp: '2000', ttl: 60 }, { exp: 2000.5, ttl: 60 }, [2000, 60], 'list']) expect(statusListUsable(not as never, 1000, 1000), JSON.stringify(not)).toBe(false);
    for (const t of [undefined, null, '1000', 1000.5, -1, 253402300800, new Date(0)]) {
      expect(() => statusListUsable({ exp: 2000, ttl: 60 }, t as never, 1000), String(t)).toThrow(TypeError);
      expect(() => statusListUsable({ exp: 2000, ttl: 60 }, 1000, t as never), String(t)).toThrow(TypeError);
    }
  });
  it('the bound after a cancel, for a business that signs lists of 5 minutes with a ttl of 60 seconds', () => {
    // The business cancels a permit at T and publishes the new list at once (7-08). The last list that showed the
    // permit valid was signed 30 seconds before: it ends at T + 270.
    const T = 100000; const last = { exp: T + 270, ttl: 60 };
    // Whenever a receiver read that last list (at T at the latest: after T it reads the new one), it relies on it no
    // longer than T + 60, and never at or after the list's exp.
    for (let readAt = T - 30; readAt <= T; readAt += 1) {
      expect(statusListUsable(last, readAt, readAt + 60)).toBe(true);
      expect(statusListUsable(last, readAt, T + 61)).toBe(false);
      expect(statusListUsable(last, readAt, last.exp)).toBe(false);
    }
    // The same receiver with the lists of today's signer (two hours, a ttl of one hour): up to one hour after the cancel.
    const long = { exp: T + 7170, ttl: 3600 };
    expect(statusListUsable(long, T, T + 3600)).toBe(true);
    expect(statusListUsable(long, T, T + 3601)).toBe(false);
  });
});

describe('🔒 each check gives the exp and the ttl of the status list that it read', () => {
  it('a receipt: the times of its list; none when no list was read', async () => {
    const file = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; receipt: string }> };
    const v = file.vectors[0]!;
    const list = payloadOf('status-valid.jwt');
    const r = await checkReceipt(receiptOf(v), optionsOf(v, file.defaults, checkReceiptClaims));
    expect([r.status, r.statusListIat, r.statusListExp, r.statusListTtl]).toEqual(['valid', list.iat, list.exp, list.ttl]);
    expect(list.exp - list.iat).toBeLessThanOrEqual(7200);
    expect(Number.isSafeInteger(list.ttl) && list.ttl > 0).toBe(true);
    const unread = await checkReceipt(receiptOf(v), { ...optionsOf(v, file.defaults, checkReceiptClaims), fetchStatusList: async () => { throw new Error('not reached'); } });
    expect([unread.status, unread.statusListIat, unread.statusListExp, unread.statusListTtl]).toEqual([null, null, null, null]);
    const malformed = await checkReceipt('x', optionsOf(v, file.defaults, checkReceiptClaims));
    expect([malformed.statusListExp, malformed.statusListTtl]).toEqual([null, null]);
    // A receiver that keeps the list by the rule: usable in the second of the check, and not at the list's exp.
    const now = Math.floor(new Date(file.defaults.now as string).getTime() / 1000);
    expect(statusListUsable({ exp: r.statusListExp, ttl: r.statusListTtl }, now, now)).toBe(true);
    expect(statusListUsable({ exp: r.statusListExp, ttl: r.statusListTtl }, now, list.exp)).toBe(false);
  });
  it('a Business Key: the times of its list; none when no list was read', async () => {
    const file = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; key: string }> };
    const v = file.vectors[0]!;
    const list = payloadOf('key-status-valid.jwt');
    const r = await checkKey(keyOf(v), keyOptionsOf(v, file.defaults, checkKeyClaims));
    expect([r.status, r.statusListIat, r.statusListExp, r.statusListTtl]).toEqual(['valid', list.iat, list.exp, list.ttl]);
    const unread = await checkKey(keyOf(v), { ...keyOptionsOf(v, file.defaults, checkKeyClaims), fetchStatusList: async () => { throw new Error('not reached'); } });
    expect([unread.status, unread.statusListIat, unread.statusListExp, unread.statusListTtl]).toEqual([null, null, null, null]);
  });
});

describe('🔒 a receipt\'s and a key\'s status list: the times of the token (Part 3 OBT-RCP-9.3-01, 9.3-02)', () => {
  const text = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');
  const WHY = {
    ttl: /has no ttl that is a positive whole number/, order: /exp is not after its iat/,
    life: /exp is more than two hours after its iat/, keep: /ttl is more than its life \(exp minus iat\)/,
    whole: /iat and exp are not both whole numbers from 0 to 253402300799/,
  };
  // Each list is signed by the example issuer's seal and shows the entry valid: only its times decide.
  const BROKEN: Array<[string, RegExp]> = [
    ['no-ttl', WHY.ttl], ['ttl-zero', WHY.ttl], ['ttl-text', WHY.ttl], ['exp-is-iat', WHY.order], ['exp-before-iat', WHY.order],
    ['life-two-hours-and-a-second', WHY.life], ['ttl-over-life', WHY.keep], ['short-ttl-over-life', WHY.keep],
    // Read before the expiry: an expired list that breaks a rule is a broken list, never "the issuer's list is out of date".
    ['expired-no-ttl', WHY.ttl],
    // A time that is no date: a fraction, before 1970 (also read before the expiry), the year 10000.
    ['iat-fraction', WHY.whole], ['exp-fraction', WHY.whole], ['iat-negative', WHY.whole], ['exp-past-9999', WHY.whole],
  ];
  const KEY_BROKEN = new Set(['no-ttl', 'exp-is-iat', 'life-two-hours-and-a-second', 'ttl-over-life', 'expired-no-ttl', 'iat-fraction', 'iat-negative', 'exp-past-9999']);
  const SOUND: Array<[string, number, number]> = [['ttl-is-life', 7200, 7200], ['short', 600, 60]];
  // The first and the last date are dates: neither list is a broken list. A list of 1970 has expired; a list that ends
  // with the year 9999 is dated after the check. The answer of neither is read.
  const FIRST_DATE = 'iat-zero';
  const LAST_DATE = 'exp-last-second';

  it('a receipt: each broken list is refused for its own reason, and no time of it is given', async () => {
    const file = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; receipt: string }> };
    const v = file.vectors[0]!;
    for (const [name, why] of BROKEN) {
      const r = await checkReceipt(receiptOf(v), { ...optionsOf(v, file.defaults, checkReceiptClaims), fetchStatusList: async () => text(`status-${name}.jwt`) });
      const step = r.steps.find((s) => s.id === 'status')!;
      expect([r.verdict, step.ok, step.code], name).toEqual(['not_valid', false, 'bad_status_list']);
      expect(step.detail, name).toMatch(why);
      expect([r.status, r.statusListIat, r.statusListExp, r.statusListTtl], name).toEqual([null, null, null, null]);
    }
    for (const [name, life, ttl] of SOUND) {
      const r = await checkReceipt(receiptOf(v), { ...optionsOf(v, file.defaults, checkReceiptClaims), fetchStatusList: async () => text(`status-${name}.jwt`) });
      expect([r.verdict, r.status, r.statusListExp! - r.statusListIat!, r.statusListTtl], name).toEqual(['valid', 'valid', life, ttl]);
    }
  });
  it('the first and the last date are dates: a list of 1970 has expired, a list that ends with the year 9999 is not yet in force (neither is broken)', async () => {
    const file = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; receipt: string }> };
    const v = file.vectors[0]!;
    const withList = (name: string) => checkReceipt(receiptOf(v), { ...optionsOf(v, file.defaults, checkReceiptClaims), fetchStatusList: async () => text(name) });
    const first = (await withList(`status-${FIRST_DATE}.jwt`)).steps.find((s) => s.id === 'status')!;
    expect([first.ok, first.code]).toEqual([null, 'list_expired']);
    const last = (await withList(`status-${LAST_DATE}.jwt`)).steps.find((s) => s.id === 'status')!;
    expect([last.ok, last.code]).toEqual([null, 'list_not_yet']);
    const keys = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; key: string }> };
    const kv = keys.vectors.find((x) => x.name === 'a key shown with a KB-JWT for this checker and its nonce')!;
    const keyFirst = (await checkKey(keyOf(kv), { ...keyOptionsOf(kv, keys.defaults, checkKeyClaims), fetchStatusList: async () => text(`key-status-${FIRST_DATE}.jwt`) })).steps.find((s) => s.id === 'status')!;
    expect([keyFirst.ok, keyFirst.code]).toEqual([null, 'list_expired']);
  });
  it('a list dated after the check is not read: at 301 seconds, and not at 300 (the room for two clocks)', async () => {
    expect(STATUS_LIST_MAX_AHEAD_S).toBe(300);
    const file = readVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; receipt: string }> };
    const v = file.vectors[0]!;
    const options = optionsOf(v, file.defaults, checkReceiptClaims);
    const withList = (name: string, over: object = {}) => checkReceipt(receiptOf(v), { ...options, fetchStatusList: async () => text(name), ...over });
    // 301 seconds: not read, whatever it shows (valid or cancelled): no status, no time of the list.
    for (const name of ['status-iat-ahead.jwt', 'status-iat-ahead-cancelled.jwt']) {
      const r = await withList(name);
      const step = r.steps.find((s) => s.id === 'status')!;
      expect([step.ok, step.code, r.status, r.statusListIat, r.complete], name).toEqual([null, 'list_not_yet', null, null, false]);
      expect(step.detail, name).toMatch(/after the time of the check: its answer is not read/);
    }
    // 300 seconds: read. And the same 301 list is read by a clock that is one second later.
    const at300 = await withList('status-iat-ahead-300.jwt');
    expect([at300.verdict, at300.status, at300.statusListIat]).toEqual(['valid', 'valid', Math.floor((options.now as Date).getTime() / 1000) + 300]);
    const later = await withList('status-iat-ahead.jwt', { now: new Date((options.now as Date).getTime() + 1000) });
    expect(later.status).toBe('valid');
    // A key: "do not rely" at 301 seconds, valid at 300.
    const keys = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; key: string }> };
    const kv = keys.vectors.find((x) => x.name === 'a key shown with a KB-JWT for this checker and its nonce')!;
    const keyWith = (name: string) => checkKey(keyOf(kv), { ...keyOptionsOf(kv, keys.defaults, checkKeyClaims), fetchStatusList: async () => text(name) });
    const ahead = await keyWith('key-status-iat-ahead.jwt');
    expect([ahead.verdict, ahead.status, ahead.steps.find((s) => s.id === 'status')!.code]).toEqual(['do_not_rely', null, 'list_not_yet']);
    expect((await keyWith('key-status-iat-ahead-300.jwt')).verdict).toBe('valid');
  });
  it('a Business Key: the same rules for its list', async () => {
    const file = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; key: string }> };
    const v = file.vectors.find((x) => x.name === 'a key shown with a KB-JWT for this checker and its nonce')!;
    for (const [name, why] of BROKEN.filter(([n]) => KEY_BROKEN.has(n))) {
      const r = await checkKey(keyOf(v), { ...keyOptionsOf(v, file.defaults, checkKeyClaims), fetchStatusList: async () => text(`key-status-${name}.jwt`) });
      const step = r.steps.find((s) => s.id === 'status')!;
      expect([r.verdict, step.ok, step.code], name).toEqual(['not_valid', false, 'bad_status_list']);
      expect(step.detail, name).toMatch(why);
      expect([r.status, r.statusListIat, r.statusListExp, r.statusListTtl], name).toEqual([null, null, null, null]);
    }
    for (const [name, life, ttl] of SOUND) {
      const r = await checkKey(keyOf(v), { ...keyOptionsOf(v, file.defaults, checkKeyClaims), fetchStatusList: async () => text(`key-status-${name}.jwt`) });
      expect([r.verdict, r.status, r.statusListExp! - r.statusListIat!, r.statusListTtl], name).toEqual(['valid', 'valid', life, ttl]);
    }
  });
  it('every list of the fixtures that a vector reads as an answer holds the rules: a ttl, a life of two hours at most, a ttl of its life at most', () => {
    for (const name of fs.readdirSync(FIXTURES).filter((n) => /^(key-)?status-.*\.jwt$/.test(n))) {
      const p = JSON.parse(Buffer.from(text(name).split('.')[1]!, 'base64url').toString('utf8')) as { iat?: number; exp?: number; ttl?: unknown };
      const broken = BROKEN.some(([b]) => name === `status-${b}.jwt` || name === `key-status-${b}.jwt`) || name === 'status-no-exp.jwt';
      const isDate = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= 253402300799;
      const holds = Number.isSafeInteger(p.ttl) && (p.ttl as number) > 0 && isDate(p.exp) && isDate(p.iat) && p.exp > p.iat && p.exp - p.iat <= 7200 && (p.ttl as number) <= p.exp - p.iat;
      expect(holds, name).toBe(!broken);
    }
  });
});
