/**
 * What a receiver needs of a Business Key (version 1, draft): the ask (a list of the members that a holder may hide),
 * its text in the field OBT-Needs, what a checked key does not show, and the caller's rule for an ask in an answer.
 * The call's check and the answers are held by the present, receive and door vectors; here: the helpers, the
 * receiver's own errors, and the seam to a REAL key check (the example keys of the fixtures). Nothing is mocked.
 */
import { describe, it, expect } from 'vitest';
import { askWithinDoor, checkCall, KEY_ASK_MEMBERS, membersNotShown, needsFault, needsOfText, needsOfList, needsRead, ASK_MAX_NAMES, NEEDS_FIELD, NEEDS_META, CALL_CODES, type KeyAskMember } from '../src/present.mjs';
import { receiveCall, httpAnswerOf, mcpAnswerOf, a2aAnswerOf } from '../src/receive.mjs';
import { checkKey } from '../src/index.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readKeyVectors, keyOptionsOf, keyOf } from './vectorOptions.mjs';

const SEVEN: KeyAskMember[] = ['business.name', 'business.tax_id', 'business.vat_id', 'business.euid', 'business.lei', 'facts.invoiced_net_at_least_eur', 'facts.volume_period'];

describe('🔒 a receiver\'s ask: the members of a Business Key that a call must show', () => {
  it('only the seven members that a holder may hide, in the order of Part 1 OBT-KEY-6.2-01; the field and the code', () => {
    expect([...KEY_ASK_MEMBERS]).toEqual(SEVEN);
    expect(Object.isFrozen(KEY_ASK_MEMBERS)).toBe(true);
    expect([NEEDS_FIELD, NEEDS_META, CALL_CODES.member_not_shown]).toEqual(['OBT-Needs', 'eu.openbusinesstrust/needs', '4.4-03']);
  });
  it('an ask is a list of 1 to 7 of them, each once, in that order', () => {
    for (const good of [['business.name'], ['facts.volume_period'], ['business.name', 'business.vat_id'], ['business.tax_id', 'facts.invoiced_net_at_least_eur', 'facts.volume_period'], SEVEN]) expect(needsFault(good), JSON.stringify(good)).toBe(null);
    const bad: unknown[] = [undefined, null, 'business.name', {}, [], [...SEVEN, 'business.name'], ['business.country'], ['facts.vat_number_valid'], ['name'], ['business.name '], ['Business.name'],
      ['business.name', 'business.name'], ['business.vat_id', 'business.name'], ['facts.volume_period', 'facts.invoiced_net_at_least_eur'], ['business.name', 7], [null], [['business.name']], new Array(2)];
    for (const b of bad) expect(typeof needsFault(b), JSON.stringify(b)).toBe('string');
  });
  it('the text of the field OBT-Needs: the names, a comma between them, and nothing else', () => {
    expect(needsOfText('business.vat_id')).toEqual(['business.vat_id']);
    expect(needsOfText(SEVEN.join(','))).toEqual(SEVEN);
    for (const bad of [undefined, null, 7, '', ' business.name', 'business.name ', 'business.name, business.vat_id', 'business.name,', ',business.name', 'business.vat_id,business.name', 'business.name,business.name', 'business.country', `${SEVEN.join(',')},business.name`, 'x'.repeat(257)]) {
      expect(needsOfText(bad), JSON.stringify(bad)).toBe(null);
    }
  });
  it('what a checked key does not show: a member that is not in the claims of the key check, or is null there', () => {
    const claims = { business: { country: 'PT', name: 'Example, Lda. (not real)', lei: null }, facts: { invoiced_net_at_least_eur: 50000 } };
    expect(membersNotShown(claims, SEVEN)).toEqual(['business.tax_id', 'business.vat_id', 'business.euid', 'business.lei', 'facts.volume_period']);
    expect(membersNotShown(claims, ['business.name', 'facts.invoiced_net_at_least_eur'] as KeyAskMember[])).toEqual([]);
    for (const none of [undefined, null, 'claims', [], {}, { business: null, facts: 'x' }, { business: [] }]) expect(membersNotShown(none, ['business.name', 'facts.volume_period'] as KeyAskMember[]), JSON.stringify(none)).toEqual(['business.name', 'facts.volume_period']);
    // A member of the prototype is no member that the key shows.
    expect(membersNotShown({ business: Object.create({ name: 'x' }) }, ['business.name'])).toEqual(['business.name']);
  });
  it('🔴 a caller follows an ask in an answer only when the signed door file names every member of it', () => {
    expect(askWithinDoor(['business.vat_id'], ['business.name', 'business.vat_id'])).toBe(true);
    expect(askWithinDoor(['business.name', 'business.vat_id'], ['business.name', 'business.vat_id'])).toBe(true);
    // The answer asks for more than the file: the caller refuses the ask (it shows no member for it).
    expect(askWithinDoor(['business.name', 'business.vat_id'], ['business.vat_id'])).toBe(false);
    expect(askWithinDoor(['business.lei'], ['business.name'])).toBe(false);
    // The file names no ask: an answer may ask for nothing.
    expect(askWithinDoor(['business.name'], null)).toBe(false);
    // What is no ask in its form is never followed.
    for (const bad of [undefined, null, [], 'business.name', ['Business.country'], ['business.vat_id', 'business.name'], ['business.name', 'business.name']]) expect(askWithinDoor(bad, SEVEN), JSON.stringify(bad)).toBe(false);
  });
  it('🔴 a READER of an ask ignores a name that it does not know; the names that it knows keep their form', () => {
    const LATER = 'facts.later_member';
    expect(ASK_MAX_NAMES).toBe(32);
    // The names that this version knows, in their order; a name of a later version at any place is ignored.
    expect(needsRead(['business.name', LATER, 'business.vat_id'])).toEqual(['business.name', 'business.vat_id']);
    expect(needsRead([LATER, 'business.name'])).toEqual(['business.name']);
    expect(needsRead(['business.lei', 'checked.later', 'more.later.still'])).toEqual(['business.lei']);
    expect(needsRead(SEVEN)).toEqual(SEVEN);
    // In its form, and it names none that this version knows: for this reader it is no ask.
    expect([needsRead([LATER]), needsOfList([LATER]), needsOfText(LATER)]).toEqual([[], null, null]);
    // `business.country` is a member that a key always shows: no member that a holder may hide, so it is ignored too.
    expect([needsRead(['business.country', 'business.name']), needsOfList(['business.country'])]).toEqual([['business.name'], null]);
    // The three places a caller reads an ask: the field (HTTP), a list (MCP, A2A).
    expect(needsOfText(`business.name,${LATER},business.lei`)).toEqual(['business.name', 'business.lei']);
    expect(needsOfList(['business.name', LATER, 'business.lei'])).toEqual(['business.name', 'business.lei']);
    // 32 names are read; 33 are no ask. A name has 64 characters at most.
    const many = (n: number) => [...SEVEN, ...Array.from({ length: n - 7 }, (_, i) => `facts.later_${i}`)];
    expect([needsRead(many(32)), needsRead(many(33)), needsOfText(many(32).join(',')), needsOfText(many(33).join(','))]).toEqual([SEVEN, null, SEVEN, null]);
    expect([needsRead([`facts.${'a'.repeat(58)}`]), needsRead([`facts.${'a'.repeat(59)}`])]).toEqual([[], null]);
    // No ask in its form: a name that is no member name, a name twice (known or not), known names out of their order.
    const bad: unknown[] = [undefined, null, 'business.name', {}, [], ['name'], ['business'], ['business.'], ['.name'], ['business..name'], ['Business.name'], ['business.Name'], ['business.na me'], ['business.name '],
      ['1business.name'], [7], [null], [['business.name']], new Array(2), [LATER, LATER], ['business.name', 'business.name'], ['business.vat_id', LATER, 'business.name'], ['business.name', 7]];
    for (const b of bad) expect([needsRead(b), needsOfList(b)], JSON.stringify(b)).toEqual([null, null]);
    // The RECEIVER's own ask stays strict: it asks only for what its own version knows.
    expect(typeof needsFault(['business.name', LATER])).toBe('string');
    expect(typeof needsFault(['business.country'])).toBe('string');
  });
  it('🔴 an ask in an answer with a name of a later version: the caller compares the names that it knows with the door file', () => {
    const LATER = 'facts.later_member';
    // The door file's `takes.needs` as checkDoor gives it holds only known names (null: none of them).
    expect(askWithinDoor(['business.name', LATER], ['business.name'])).toBe(true);
    expect(askWithinDoor(['business.name', LATER], ['business.vat_id'])).toBe(false);
    expect(askWithinDoor(['business.name', LATER], null)).toBe(false);
    // An ask that names no member that this version knows asks this caller for nothing: it is within every door.
    expect([askWithinDoor([LATER], null), askWithinDoor([LATER], ['business.name']), askWithinDoor(['business.country'], null)]).toEqual([true, true, true]);
    // Not in its form: within none.
    expect([askWithinDoor([LATER, LATER], SEVEN), askWithinDoor(['Later'], SEVEN)]).toEqual([false, false]);
  });
});

describe('🔒 the ask and a REAL key check: the claims of the check hold the members that were shown, and no hidden one', () => {
  const file = readKeyVectors() as { defaults: Record<string, unknown>; vectors: Array<{ name: string; key: string }> };
  const resultOf = async (name: string) => { const v = file.vectors.find((x) => x.name === name)!; return checkKey(keyOf(v), keyOptionsOf(v, file.defaults, checkKeyClaims)); };
  it('the example key shown with its name shows it; the same key shown without its name does not', async () => {
    const withName = await resultOf('a key shown with a KB-JWT for this checker and its nonce');
    const without = await resultOf('a key shown without its name: the member and its check hidden together');
    expect([withName.verdict, without.verdict]).toEqual(['valid', 'valid']);
    expect(membersNotShown(withName.claims, ['business.name'])).toEqual([]);
    expect(membersNotShown(without.claims, ['business.name'])).toEqual(['business.name']);
    // The two shows of one key differ in the hidden member only: what the key always shows is in both.
    expect((without.claims!.business as Record<string, unknown>).country).toBe((withName.claims!.business as Record<string, unknown>).country);
    // The ask of all seven: each member that this example key does not state, or that this show hides, is named.
    const missing = membersNotShown(without.claims, SEVEN);
    expect(missing).toContain('business.name');
    expect(membersNotShown(withName.claims, SEVEN)).toEqual(missing.filter((m) => m !== 'business.name'));
  });
});

describe('🔒 the receiver\'s own parts: an ask that is not in its form is the receiver\'s error', () => {
  const base = { receiver: 'https://seller.example', checkKey: async () => ({}), takeNonce: async () => undefined, keySealed: async () => true };
  const call = { binding: 'http', method: 'POST', target: '/x', fields: [] };
  it('checkCall and receiveCall throw a TypeError before they read the call', async () => {
    for (const needs of [null, [], 'business.name', ['business.country'], ['business.vat_id', 'business.name'], [...SEVEN, 'business.name']]) {
      await expect(checkCall(call as never, { ...base, needs: needs as never } as never), JSON.stringify(needs)).rejects.toThrow(/needs is the receiver's ask/);
      await expect(receiveCall(call as never, { ...base, own: [`obt-key:sha256:${'A'.repeat(43)}`], recordOf: async () => undefined, signGot: async () => '', take: async () => undefined, giveNonce: () => 'A'.repeat(22), needs: needs as never } as never), JSON.stringify(needs)).rejects.toThrow(/needs is the receiver's ask/);
    }
  });
  it('the answers carry the ask only when the result names one: a list', () => {
    const nonce = 'A'.repeat(22);
    const refused = { ok: false, code: 'bad_key', rule: '6-01 (2)', word: 'final', detail: 'x', receivedAt: 1, got: [], problems: [], nonce };
    for (const [needs, there] of [[undefined, false], [['business.vat_id', 'facts.volume_period'], true]] as const) {
      const r = { ...refused, ...(needs === undefined ? {} : { needs }) } as never;
      expect(httpAnswerOf(r).fields.filter(([n]) => n === 'OBT-Needs')).toEqual(there ? [['OBT-Needs', 'business.vat_id,facts.volume_period']] : []);
      expect(Object.hasOwn((mcpAnswerOf(r) as { errorData: object }).errorData, 'eu.openbusinesstrust/needs')).toBe(there);
      expect(Object.hasOwn((a2aAnswerOf(r) as { errorInfo: { metadata: object } }).errorInfo.metadata, 'needs')).toBe(there);
    }
    // The field goes right after the nonce, before the problem: on a 403 (the key refused, no challenge) and on a 401.
    const withAsk = httpAnswerOf({ ...refused, needs: ['business.name'] } as never).fields.map(([n]) => n);
    expect(withAsk).toEqual(['OBT-Nonce', 'OBT-Needs', 'Cache-Control', 'OBT-Problem']);
    const withAsk401 = httpAnswerOf({ ...refused, code: 'bad_nonce', word: 'again', needs: ['business.name'] } as never).fields.map(([n]) => n);
    expect(withAsk401).toEqual(['WWW-Authenticate', 'OBT-Nonce', 'OBT-Needs', 'Cache-Control', 'OBT-Problem']);
  });
});
