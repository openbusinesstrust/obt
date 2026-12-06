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
import { checkKey, keyDigestOf, KEY_STEP_IDS } from '../src/index.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readKeyVectors, keyOptionsOf, keyOf, FIXTURES } from './vectorOptions.mjs';

interface Vector { name: string; key: string; expect: { verdict: string; complete: boolean; steps: Record<string, string> } }
const file = readKeyVectors() as { format: string; defaults: Record<string, unknown>; vectors: Vector[]; key_digests: Record<string, string> };
const text = (name: string) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');

describe('🔴 the Business Key vectors say what the checker does', () => {
  it('the file is the v0 format, every vector named once, every file it names in the folder', () => {
    expect(file.format).toBe('obt-key-vectors/v0');
    const names = file.vectors.map((v) => v.name);
    expect(new Set(names).size).toBe(names.length);
    const named = new Set<string>();
    const add = (x: unknown) => { if (typeof x === 'string') named.add(x); else if (Array.isArray(x)) x.forEach(add); };
    const skip = new Set(['name', 'now', 'expect', 'trust_anchor_issuers', 'audience', 'nonce', 'require_holder_binding']);
    for (const v of [file.defaults, ...file.vectors]) for (const [k, x] of Object.entries(v)) if (!skip.has(k)) add(x);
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
    expect({ verdict: r.verdict, complete: r.complete, steps: Object.fromEntries(r.steps.filter((s) => s.ok !== true).map((s) => [s.id, s.code])) })
      .toEqual(v.expect);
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
