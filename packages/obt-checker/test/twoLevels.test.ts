/**
 * A Business Key and a Compliance Receipt in their two levels (OBT Part 0 clause 9.1; src/index.mjs): what the checks
 * give to the claim rules and what they answer, the words of a refusal, the places of a receipt's hidden members
 * (Part 3 OBT-RCP-6.3-01), the one function of the claims step (`ruledClaims`, src/obtClaim.mjs), and the functions
 * that take the claims of a checked key or receipt as one flat object.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { checkKey, checkReceipt, KEY_TOP, RECEIPT_TOP } from '../src/index.mjs';
import { ruledClaims } from '../src/obtClaim.mjs';
import { checkPermit } from '../src/permit.mjs';
import { membersNotShown } from '../src/present.mjs';
import { matchInvoice } from '../src/invoice.mjs';
import { checkPreceding } from '../src/preceding.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { checkPermitClaims } from '../rules/permit-rules.mjs';
import { readKeyVectors, keyOptionsOf, readVectors, optionsOf, readPermitVectors, permitOptionsOf, FIXTURES } from './vectorOptions.mjs';

const text = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');
const signedOf = (compact: string) => JSON.parse(Buffer.from(compact.split('~')[0]!.split('.')[1]!, 'base64url').toString('utf8')) as Record<string, unknown> & { obt: Record<string, unknown> };
const keyFile = readKeyVectors() as { defaults: Record<string, unknown> };
const receiptFile = readVectors() as { defaults: Record<string, unknown> };
type Rules = (claims: Record<string, unknown>) => { ok: boolean; failures: string[] };
const keyCheck = (name: string, rules: Rules | null = checkKeyClaims as Rules, compact = text(name)) => checkKey(compact, keyOptionsOf({ audience: null, nonce: null }, keyFile.defaults, rules ?? undefined));
const receiptCheck = (name: string, rules: Rules | null = checkReceiptClaims as Rules) => checkReceipt(text(name), optionsOf({}, receiptFile.defaults, rules ?? undefined));
const stepOf = (r: { steps: Array<{ id: string; ok: boolean | null; code: string; detail: string }> }, id: string) => r.steps.find((s) => s.id === id);

describe('🔴 a key and a receipt in two levels: the rules get the claims as signed, the answer is one flat object', () => {
  it('the two lists of the top level', () => {
    expect([...KEY_TOP]).toEqual(['iss', 'iss_reg_id', 'vct', 'vct#integrity', 'iat', 'nbf', 'exp', 'cnf', 'status', '_sd_alg']);
    expect([...RECEIPT_TOP]).toEqual(['iss', 'iss_reg_id', 'vct', 'vct#integrity', 'jti', 'iat', 'nbf', 'exp', 'status', '_sd_alg']);
    expect([Object.isFrozen(KEY_TOP), Object.isFrozen(RECEIPT_TOP)]).toEqual([true, true]);
  });
  it('the key as signed: the names of KEY_TOP and `obt` at the top level; `obt` holds its own members', () => {
    const signed = signedOf(text('key-valid.sd-jwt'));
    expect(Object.keys(signed).filter((n) => n !== 'obt' && !KEY_TOP.includes(n as never))).toEqual([]);
    expect(Object.keys(signed.obt).sort()).toEqual(['business', 'checked', 'facts', 'rev_id']);
    expect(['business', 'facts', 'checked'].map((g) => (signed.obt[g] as { _sd: string[] })._sd.length)).toEqual([7, 4, 9]);
  });
  it('the receipt as signed: the names of RECEIPT_TOP and `obt` at the top level', () => {
    const signed = signedOf(text('receipt-valid.sd-jwt'));
    expect(Object.keys(signed).filter((n) => n !== 'obt' && !RECEIPT_TOP.includes(n as never))).toEqual([]);
    for (const own of ['document', 'seller', 'decisions', 'checks']) expect(Object.hasOwn(signed.obt, own), own).toBe(true);
  });
  it('checkKey: the rules see `obt`; the answer names each member by its own name', async () => {
    const seen: Array<Record<string, unknown>> = [];
    const r = await keyCheck('key-valid.sd-jwt', (claims) => { seen.push(claims); return (checkKeyClaims as Rules)(claims); });
    expect(r.verdict).toBe('valid');
    expect(seen).toHaveLength(1);
    expect([Object.hasOwn(seen[0]!, 'obt'), Object.hasOwn(seen[0]!, 'business')]).toEqual([true, false]);
    const claims = r.claims as Record<string, any>;
    expect([Object.hasOwn(claims, 'obt'), typeof claims.rev_id, claims.business.country, typeof claims.exp, Object.hasOwn(claims.business, '_sd')]).toEqual([false, 'string', 'PT', 'number', false]);
  });
  it('checkReceipt: the same', async () => {
    const seen: Array<Record<string, unknown>> = [];
    const r = await receiptCheck('receipt-valid.sd-jwt', (claims) => { seen.push(claims); return (checkReceiptClaims as Rules)(claims); });
    expect(r.verdict).toBe('valid');
    expect([Object.hasOwn(seen[0]!, 'obt'), Object.hasOwn(seen[0]!, 'document')]).toEqual([true, false]);
    const claims = r.claims as Record<string, any>;
    expect([Object.hasOwn(claims, 'obt'), typeof claims.document.number, typeof claims.jti, typeof claims.seller.tax_id]).toEqual([false, 'string', 'string', 'string']);
  });
  it.each([
    ['key-own-member-at-top.sd-jwt'], ['key-top-name-in-obt.sd-jwt'],
  ])('%s: outside the two levels with the rules and with none; the answer holds no claims', async (name) => {
    for (const rules of [checkKeyClaims as Rules, null]) {
      const r = await keyCheck(name, rules);
      expect([r.verdict, stepOf(r, 'claims')?.ok, stepOf(r, 'claims')?.code, r.claims]).toEqual(['not_valid', false, 'bad_claims', null]);
    }
  });
  it.each([
    ['receipt-own-member-at-top.sd-jwt'], ['receipt-top-name-in-obt.sd-jwt'],
  ])('%s: the same for a receipt', async (name) => {
    for (const rules of [checkReceiptClaims as Rules, null]) {
      const r = await receiptCheck(name, rules);
      expect([r.verdict, stepOf(r, 'claims')?.ok, stepOf(r, 'claims')?.code, r.claims]).toEqual(['not_valid', false, 'bad_claims', null]);
    }
  });
});

describe('🔴 the places of the digests: the words of a refusal name the place', () => {
  it.each([
    ['key-flat-form.sd-jwt', /at `business`, outside `obt`, where a key has none \(OBT-KEY-6\.2-01\)/],
    ['key-sd-in-obt.sd-jwt', /at `obt` itself, where a key has none/],
    ['key-sd-at-top.sd-jwt', /at the top level, where a key has none/],
  ])('%s', async (name, words) => {
    for (const rules of [checkKeyClaims as Rules, null]) {
      const r = await keyCheck(name, rules);
      expect([r.verdict, stepOf(r, 'disclosures')?.code]).toEqual(['not_valid', 'bad_disclosure']);
      expect(stepOf(r, 'disclosures')?.detail).toMatch(words);
    }
  });
  it('a key with no `obt`, shown with no disclosure: said in those words, not as a count of digests', async () => {
    const r = await keyCheck('key-no-obt.sd-jwt', null, `${text('key-no-obt.sd-jwt').split('~')[0]}~`);
    expect(stepOf(r, 'disclosures')?.detail).toMatch(/the key has no object `obt`/);
  });
  it.each([
    ['receipt-flat-form.sd-jwt', /at `seller`, outside `obt`, where a receipt has none \(OBT-RCP-6\.3-01\)/],
    ['receipt-sd-in-obt.sd-jwt', /member at `obt` itself, where a receipt has none/],
    ['receipt-sd-at-top.sd-jwt', /member at the top level, where a receipt has none/],
    ['receipt-two-amounts-first.sd-jwt', /member at `document`, where a receipt has none \(OBT-RCP-6\.3-01\)/],
    ['receipt-two-amounts-second.sd-jwt', /member at `document`, where a receipt has none \(OBT-RCP-6\.3-01\)/],
    ['receipt-seller-country-hidden.sd-jwt', /a disclosure of `seller\.country`, which a receipt never hides \(OBT-RCP-6\.3-01\)/],
    ['receipt-check-result-hidden.sd-jwt', /a disclosure of `checks\.0\.result`, which a receipt never hides/],
    ['receipt-buyer-member-hidden.sd-jwt', /a disclosure of `buyer\.is_business`, which a receipt never hides/],
    ['receipt-digest-below-party.sd-jwt', /member at `seller\.more`, where a receipt has none/],
    ['receipt-digest-in-status.sd-jwt', /member at `status\.seller`, outside `obt`, where a receipt has none/],
    ['receipt-digest-in-obt-obt.sd-jwt', /member at `obt\.obt\.seller`, where a receipt has none/],
    ['receipt-checks-as-object.sd-jwt', /member at `checks\.0`, where a receipt has none/],
    ['receipt-tax-id-in-clear.sd-jwt', /seller\.tax_id is in the payload in clear \(OBT-RCP-6\.3-01\)/],
    ['receipt-decision-as-element.sd-jwt', /array element at `decisions`, where a receipt has none/],
    ['receipt-disclosure-name-list.sd-jwt', /an object disclosure is malformed/],
  ])('%s', async (name, words) => {
    for (const rules of [checkReceiptClaims as Rules, null]) {
      const r = await receiptCheck(name, rules);
      expect([r.verdict, stepOf(r, 'disclosures')?.code, r.claims]).toEqual(['not_valid', 'bad_disclosure', null]);
      expect(stepOf(r, 'disclosures')?.detail).toMatch(words);
    }
  });
  it('a check hides its provenance (5.7-09): shown and kept back, the receipt is valid', async () => {
    const shown = await receiptCheck('receipt-check-provenance-hidden.sd-jwt');
    const kept = await receiptCheck('receipt-check-provenance-kept-back.sd-jwt');
    const check = (r: { claims: unknown }) => (r.claims as { checks: Array<Record<string, unknown>> }).checks[0]!;
    expect([shown.verdict, check(shown).provenance, kept.verdict, Object.hasOwn(check(kept), 'provenance')]).toEqual(['valid', { kind: 'stated' }, 'valid', false]);
    expect(Array.isArray((signedOf(text('receipt-check-provenance-hidden.sd-jwt')).obt.checks as Array<{ _sd: unknown }>)[0]!._sd)).toBe(true);
  });
  it('with no claim rules, a value that no rule held gives an answer, never a throw', async () => {
    const late = await receiptCheck('receipt-exp-no-calendar.sd-jwt', null);
    expect(stepOf(late, 'time')).toMatchObject({ ok: true, detail: 'in force until a time that no calendar holds' });
    expect((await receiptCheck('receipt-exp-no-calendar.sd-jwt')).verdict).toBe('not_valid');
    const by = await keyCheck('key-evidence-by-no-text.sd-jwt', null);
    expect([by.verdict, stepOf(by, 'claims')?.code]).toEqual(['not_valid', 'by_not_issuer']);
    expect(stepOf(by, 'claims')?.detail).toMatch(/names a value that is no text, not the certificate's organization \(OBT-KEY-8-07\)/);
  });
  it('the two receipts with two amounts are one sealed text: the same signed JWT, another disclosure shown', () => {
    const [first, second] = ['receipt-two-amounts-first.sd-jwt', 'receipt-two-amounts-second.sd-jwt'].map((n) => text(n));
    expect(first!.split('~')[0]).toBe(second!.split('~')[0]);
    expect(first).not.toBe(second);
  });
});

describe('🔴 the walk that places the disclosures: each refusal in its own words', () => {
  it.each([
    ['key-decoy-digest-twice.sd-jwt', 'a digest appears twice (RFC 9901 clause 7.1)'],
    ['key-element-digest-twice.sd-jwt', 'a digest appears twice (RFC 9901 clause 7.1)'],
    ['key-sd-alg-below-the-top.sd-jwt', '_sd_alg is not at the top of the payload'],
    ['key-sd-no-list.sd-jwt', '_sd is not an array'],
    ['key-disclosed-over-clear.sd-jwt', 'the disclosed member "country" is not allowed or already present'],
    ['key-element-of-three-parts.sd-jwt', 'an array disclosure is malformed or used twice'],
  ])('%s', async (name, words) => {
    for (const rules of [checkKeyClaims as Rules, null]) {
      const r = await keyCheck(name, rules);
      expect([r.verdict, stepOf(r, 'disclosures')?.code, stepOf(r, 'disclosures')?.detail, r.claims]).toEqual(['not_valid', 'bad_disclosure', words, null]);
    }
  });
});

describe('🔴 a disclosure that is twice, that no digest names, that is no list: each in its own words', () => {
  const valid = text('key-valid.sd-jwt');
  const [jwt, ...shown] = valid.split('~').filter((part) => part !== '');
  const b64u = (value: unknown) => Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
  it.each([
    ['a disclosure is given twice', [...shown, shown[0]!], 'a disclosure is given twice'],
    ['a disclosure that no digest names', [...shown, b64u(['c2FsdC1vZi1hLXRlc3Q', 'other', 1])], 'a disclosure is not referenced by the key'],
    ['a disclosure that is a text, not a list', [...shown, b64u('a text')], 'a disclosure is not [salt, name, value] or [salt, value]'],
    ['a disclosure whose salt is no text', [...shown, b64u([7, 'other', 1])], 'a disclosure is not [salt, name, value] or [salt, value]'],
  ])('%s', async (_name, disclosures, words) => {
    const r = await keyCheck('key-valid.sd-jwt', checkKeyClaims as Rules, `${[jwt, ...disclosures].join('~')}~`);
    expect([r.verdict, stepOf(r, 'disclosures')?.code, stepOf(r, 'disclosures')?.detail]).toEqual(['not_valid', 'bad_disclosure', words]);
  });
  it('the key itself, with its own disclosures, passes that step', async () => {
    expect(stepOf(await keyCheck('key-valid.sd-jwt'), 'disclosures')?.ok).toBe(true);
  });
});

describe('🔴 the claims nest 64 deep at most, on every machine', () => {
  it('at the limit the disclosures are placed; one deeper, and 5,000 deep, are refused in the same words, with the rules and with none', async () => {
    const { CLAIMS_MAX_DEPTH } = await import('../src/index.mjs');
    expect(CLAIMS_MAX_DEPTH).toBe(64);
    for (const rules of [checkKeyClaims as Rules, null]) {
      const limit = await keyCheck('key-nested-at-the-limit.sd-jwt', rules);
      expect(stepOf(limit, 'disclosures')?.ok).toBe(true);
      for (const name of ['key-nested-too-deep.sd-jwt', 'key-nested-lists-too-deep.sd-jwt', 'key-disclosed-value-too-deep.sd-jwt']) {
        const deeper = await keyCheck(name, rules);
        expect([deeper.verdict, stepOf(deeper, 'disclosures')?.code, stepOf(deeper, 'disclosures')?.detail], name).toEqual(['not_valid', 'bad_disclosure', 'the claims nest deeper than 64 objects and lists']);
      }
      // At the limit the walk ends: a list counts as an object does, and a disclosed value counts from its place (it
      // is then refused as a member that a key never hides, in other words).
      expect(stepOf(await keyCheck('key-nested-lists-at-the-limit.sd-jwt', rules), 'disclosures')?.ok).toBe(true);
      expect(stepOf(await keyCheck('key-disclosed-value-at-the-limit.sd-jwt', rules), 'disclosures')?.detail).toBe('a disclosure of `business.deep`, which a key never hides (OBT-KEY-6.2-01)');
    }
    for (const rules of [checkReceiptClaims as Rules, null]) {
      const deep = await receiptCheck('receipt-nested-5000-deep.sd-jwt', rules);
      expect([deep.verdict, stepOf(deep, 'disclosures')?.code, stepOf(deep, 'disclosures')?.detail]).toEqual(['not_valid', 'bad_disclosure', 'the claims nest deeper than 64 objects and lists']);
    }
  });
});

describe('🔴 the same limit for the body of a GOBL document (a permit\'s is in its vectors)', () => {
  it('a GOBL body: 64 deep has its short form; 65 deep is a RangeError; the binding of such a file is not confirmed, and nothing throws', async () => {
    const { goblShortCanonical, bindingOf } = await import('../src/index.mjs');
    const nested = (depth: number) => { let value: unknown = 1; for (let n = 0; n < depth; n += 1) value = n % 2 ? [value] : { a: value }; return value; };
    expect(goblShortCanonical({ b: [1, { z: 1, a: 'x' }], a: null })).toBe('{"a":null,"b":[1,{"a":"x","z":1}]}');
    expect(typeof goblShortCanonical(nested(64))).toBe('string');
    expect(() => goblShortCanonical(nested(65))).toThrow(new RangeError('the body nests deeper than 64 objects and lists'));
    const dig = { alg: 'sha256', val: 'a'.repeat(64) };
    // The file is written as a text: a body that is an object with lists in it, one inside the other, `depth` deep in
    // all (a program's own JSON writer has a limit).
    const fileOf = (depth: number) => new Uint8Array(Buffer.from(`{"head":${JSON.stringify({ uuid: 'u-1', dig })},"doc":{"a":${'['.repeat(depth - 1)}1${']'.repeat(depth - 1)}}}`, 'utf8'));
    for (const depth of [3, 64, 65]) {
      const binding = await bindingOf({ gobl: { uuid: 'u-1', dig } }, fileOf(depth));
      expect([binding.ok, binding.code], String(depth)).toEqual([null, 'gobl_unconfirmed']);
    }
    // With the body's own digest: 64 deep is compared and holds; 65 deep is not confirmed, though its digest is right.
    const { createHash } = await import('node:crypto');
    const bodyText = (depth: number) => `{"a":${'['.repeat(depth - 1)}1${']'.repeat(depth - 1)}}`;
    const ownFile = (depth: number) => {
      const own = { alg: 'sha256', val: createHash('sha256').update(bodyText(depth)).digest('hex') };
      return { own, file: new Uint8Array(Buffer.from(`{"head":${JSON.stringify({ uuid: 'u-1', dig: own })},"doc":${bodyText(depth)}}`, 'utf8')) };
    };
    const at64 = ownFile(64);
    expect((await bindingOf({ gobl: { uuid: 'u-1', dig: at64.own } }, at64.file)).code).toBe('ok');
    const at65 = ownFile(65);
    expect([(await bindingOf({ gobl: { uuid: 'u-1', dig: at65.own } }, at65.file)).ok, (await bindingOf({ gobl: { uuid: 'u-1', dig: at65.own } }, at65.file)).code]).toEqual([null, 'gobl_unconfirmed']);
    // Very deep: where JSON.parse reads the text (as it does here), the envelope names this receipt and its body is too
    // deep to confirm: not confirmed. Where the engine cannot read it: another document. Never a throw.
    for (const depth of [5000, 200000]) {
      const file = fileOf(depth);
      let parses = true;
      try { JSON.parse(Buffer.from(file).toString('utf8')); } catch { parses = false; }
      expect(await bindingOf({ gobl: { uuid: 'u-1', dig } }, file), String(depth)).toStrictEqual(parses
        ? { ok: null, code: 'gobl_unconfirmed', detail: 'the envelope names this receipt, but its body\'s digest is not confirmed here: check it with a GOBL tool' }
        : { ok: false, code: 'other_document', detail: 'this receipt is for another document' });
    }
  });
});

describe('🔴 ruledClaims: the claims step of a key, a receipt and a permit', () => {
  const signed = { iat: 7, obt: { from: 'x' } };
  const top = ['iat'] as const;
  const pass = () => ({ ok: true, failures: [] });
  const NO_FORM = ['the claim rules gave no answer in their form ({ ok, failures })'];
  it('no rules: not ruled, no failure, the flat claims', () => {
    expect(ruledClaims(signed, top)).toEqual({ ruled: false, failures: [], claims: { iat: 7, from: 'x' } });
    expect(ruledClaims(signed, top, null)).toEqual({ ruled: false, failures: [], claims: { iat: 7, from: 'x' } });
  });
  it('the rules get the claims as signed, and what the caller adds', () => {
    const got: unknown[][] = [];
    expect(ruledClaims(signed, top, (...args: unknown[]) => { got.push(args); return pass(); }, { signer: 'business' })).toEqual({ ruled: true, failures: [], claims: { iat: 7, from: 'x' } });
    expect(got).toEqual([[signed, { signer: 'business' }]]);
    expect(got[0]![0]).toBe(signed);
  });
  it.each([
    ['no `ok`', { failures: [] }], ['no list', { ok: true }], ['null', null], ['nothing', undefined], ['a list', []], ['a text', 'ok'],
    ['`ok` a text', { ok: 'true', failures: [] }], ['a failure that is no text', { ok: true, failures: [7] }], ['a hole in the list', { ok: true, failures: [, 'x'] }],
    ['a promise', Promise.resolve({ ok: true, failures: [] })],
  ])('an answer in another form is a refusal: %s', (_name, answer) => {
    expect(ruledClaims(signed, top, () => answer as never).failures).toEqual(NO_FORM);
  });
  it('the claims pass only with `ok` true and no failure', () => {
    expect(ruledClaims(signed, top, () => ({ ok: false, failures: [] })).failures).toEqual(['the claim rules refused the claims and named no failure']);
    expect(ruledClaims(signed, top, () => ({ ok: true, failures: ['a'] })).failures).toEqual(['a']);
    expect(ruledClaims(signed, top, () => ({ ok: false, failures: ['a', 'b'] })).failures).toEqual(['a', 'b']);
  });
  it('the list is read by its length and its indexes: a list that iterates as empty does not turn `ok` false into a pass', () => {
    const odd = ['refused'];
    (odd as unknown as Record<symbol, unknown>)[Symbol.iterator] = function* none() { /* gives nothing */ };
    expect([...odd]).toEqual([]);
    expect(ruledClaims(signed, top, () => ({ ok: false, failures: odd })).failures).toEqual(['refused']);
  });
  it('rules that throw, whatever they throw, and rules that are no function: a refusal, never a throw', () => {
    const thrown = (value: unknown) => ruledClaims(signed, top, () => { throw value; }).failures;
    // What rules throw is not told: it may quote the document. The words are fixed, and the thrown value is not read.
    const NOT_RUN = ['the claims cannot be checked: the claim rules could not be run'];
    expect(thrown(new Error('boom'))).toEqual(NOT_RUN);
    expect(thrown(new SyntaxError('Unexpected token in the document: "a secret of the document"'))).toEqual(NOT_RUN);
    expect(thrown(null)).toEqual(NOT_RUN);
    expect(thrown({ toString() { throw new Error('no'); } })).toEqual(NOT_RUN);
    let reads = 0;
    const watched = new Error('x');
    Object.defineProperty(watched, 'message', { get() { reads += 1; return 'never read'; } });
    expect(thrown(watched)).toEqual(NOT_RUN);
    expect(reads).toBe(0);
    // No rules: nothing, or a value that is false.
    expect(ruledClaims(signed, top, false as never)).toEqual({ ruled: false, failures: [], claims: { iat: 7, from: 'x' } });
    const notRules = ruledClaims(signed, top, 7 as never);
    expect([notRules.ruled, notRules.failures.length]).toEqual([true, 1]);
    expect(notRules.failures[0]).toMatch(/^the claims cannot be checked: /);
  });
  it('claims that cannot be read, and a list of the top level that is none', () => {
    const unreadable = { iat: 7, get obt(): never { throw new Error('boom'); } };
    expect(ruledClaims(unreadable, top)).toEqual({ ruled: false, failures: ['the claims cannot be read'], claims: null });
    expect(() => ruledClaims(signed, ['kind'] as never)).toThrow(TypeError);
  });
  it('claims outside the two levels never pass: with no rules, and with rules that pass', () => {
    for (const outside of [{ iat: 7, from: 'x' }, { iat: 7, obt: { from: 'x' }, extra: 1 }, { obt: { iat: 7 } }, { iat: 7, obt: [] }, null, 7, []]) {
      for (const rules of [undefined, pass]) {
        const r = ruledClaims(outside, top, rules);
        expect([r.claims, r.failures.length], JSON.stringify(outside)).toEqual([null, 1]);
      }
    }
  });
});

describe('🔴 the claims of a checked key or receipt are one flat object: a payload as signed is refused', () => {
  it('checkPermit: a key whose claims are as signed would show no business to compare', async () => {
    const file = readPermitVectors() as { vectors: Array<{ name: string; permit: string; options: Record<string, any>; expect: { verdict: string } }> };
    const v = file.vectors.find((x) => x.expect.verdict === 'valid')!;
    const options = permitOptionsOf(v.options, checkPermitClaims) as Record<string, any>;
    expect((await checkPermit(v.permit, options)).verdict).toBe('valid');
    const { cnf, ...own } = options.key.claims;
    await expect(checkPermit(v.permit, { ...options, key: { ...options.key, claims: { cnf, obt: own } } })).rejects.toThrow(TypeError);
  });
  it('checkPermit gives the permit rules the claims as signed, and who signed', async () => {
    const file = readPermitVectors() as { vectors: Array<{ permit: string; options: Record<string, any>; expect: { verdict: string } }> };
    const v = file.vectors.find((x) => x.expect.verdict === 'valid')!;
    const got: unknown[][] = [];
    const rules = (claims: unknown, options: { signer: 'business' }) => { got.push([claims, options]); return checkPermitClaims(claims, options); };
    expect((await checkPermit(v.permit, permitOptionsOf(v.options, rules) as never)).verdict).toBe('valid');
    expect(got).toHaveLength(1);
    expect([Object.hasOwn(got[0]![0] as object, 'obt'), got[0]![1]]).toEqual([true, { signer: 'business' }]);
  });
  it('membersNotShown, matchInvoice, checkPreceding', () => {
    expect(membersNotShown({ business: { tax_id: 'PT000000000' } }, ['business.tax_id', 'business.name'])).toEqual(['business.name']);
    expect(() => membersNotShown({ obt: { business: { tax_id: 'PT000000000' } } }, ['business.tax_id'])).toThrow(TypeError);
    // `obt` on the prototype of an object that a caller built is `obt` too.
    expect(() => membersNotShown(Object.create({ obt: { business: {} } }), ['business.tax_id'])).toThrow(TypeError);
    const KEY = `obt-key:sha256:${'A'.repeat(43)}`;
    const base = { seller: KEY, keyDigest: KEY, agreement: `sha256:${'A'.repeat(43)}`, terms: {} };
    for (const which of ['receipt', 'key', 'buyerKey']) expect(() => matchInvoice({ ...base, [which]: { obt: {} } } as never), which).toThrow(/is a document's members as ONE flat object/);
    expect(() => checkPreceding({ obt: {} }, {})).toThrow(TypeError);
    expect(() => checkPreceding({}, { obt: {} })).toThrow(TypeError);
    expect(checkPreceding({}, {}).ok).toBe(false);
  });
});
