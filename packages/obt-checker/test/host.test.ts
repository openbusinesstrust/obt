/**
 * The OBT host's upload check (OBT-RCP-9.5-02) over the EXAMPLE fixtures: the example issuer's status lists, its
 * seal registered for the folder "issuer-example". Nothing is mocked: WebCrypto, the X.509 reader and inflate run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll } from 'vitest';
import { acceptStatusListUpload, spkiSha256, folderOf, OBT_STATUS_BASE, type FolderRegistration } from '../src/host.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const text = (name: string) => fs.readFileSync(path.join(HERE, '../fixtures', name), 'utf8').trim();
const FX = JSON.parse(text('fixtures.json')) as { now: string; statusUri: string };
const NOW = new Date(FX.now);
const sealOf = (token: string) => Uint8Array.from(atob((JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString('utf8')) as { x5c: string[] }).x5c[0]), (c) => c.charCodeAt(0));
/** The token with its signature's last character changed to one that decodes to the same bytes (other trailing bits). */
const otherText = (token: string): string => {
  const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const sig = token.split('.')[2];
  const last = ALPHA.indexOf(sig.at(-1) as string);
  const free = sig.length % 4 === 2 ? 4 : sig.length % 4 === 3 ? 2 : 0; // bits of the last character that carry no data
  if (free === 0) throw new Error('this signature length has no free bits');
  const other = ALPHA[(last & ~((1 << free) - 1)) | ((last + 1) & ((1 << free) - 1))];
  const changed = `${token.slice(0, -1)}${other}`;
  if (Buffer.from(sig, 'base64url').compare(Buffer.from(changed.split('.')[2], 'base64url')) !== 0 || changed === token) throw new Error('not the same bytes');
  return changed;
};
const iatOf = (token: string) => (JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8')) as { iat: number }).iat;

let registry: FolderRegistration[];
beforeAll(async () => {
  registry = [{ folder: 'issuer-example', keys: [await spkiSha256(sealOf(text('status-valid.jwt')))] }];
});
const upload = (body: string, over: Partial<Parameters<typeof acceptStatusListUpload>[0]> = {}) =>
  acceptStatusListUpload({ uri: FX.statusUri, body, registry, current: null, now: NOW, ...over });

describe('🔴 OBT-RCP-9.5-02: what the host takes', () => {
  it('a first copy signed by the folder\'s key: stored, exactly as it came', async () => {
    const body = text('status-valid.jwt');
    expect(await upload(body)).toEqual({ ok: true, outcome: 'stored', token: body, iat: iatOf(body), exp: iatOf(body) + 7200, replaces: null });
  });
  it('a newer copy over the stored one: stored; the same copy again: unchanged (a replay is no error)', async () => {
    const first = text('status-valid.jwt');
    const later = text('status-later.jwt');
    const current = { token: first, iat: iatOf(first) };
    expect(await upload(later, { current })).toMatchObject({ ok: true, outcome: 'stored', iat: iatOf(first) + 300, replaces: first });
    expect(await upload(first, { current })).toMatchObject({ ok: true, outcome: 'unchanged' });
  });
  it('🔴 a copy that is not newer: refused (409), so a stale list never replaces a fresh one', async () => {
    const later = text('status-later.jwt');
    const current = { token: later, iat: iatOf(later) };
    expect(await upload(text('status-valid.jwt'), { current })).toMatchObject({ ok: false, status: 409, code: 'not_newer' });
    // Another token with the same iat (the cancelled list): not newer either.
    const valid = text('status-valid.jwt');
    expect(await upload(text('status-cancelled.jwt'), { current: { token: valid, iat: iatOf(valid) } })).toMatchObject({ status: 409 });
  });
});

describe('🔴 what the host refuses', () => {
  it.each([
    ['a key another issuer holds', () => text('status-other-issuer.jwt'), {}, 403, 'key_not_registered'],
    ['a folder no key is registered for', () => text('status-valid.jwt'), { uri: `${OBT_STATUS_BASE}someone-else/receipts/1` }, 403, 'unknown_folder'],
    ['a token for another address (sub)', () => text('status-valid.jwt'), { uri: `${OBT_STATUS_BASE}issuer-example/receipts/2` }, 422, 'wrong_sub'],
    ['an expired token', () => text('status-valid.jwt'), { now: new Date(Date.parse(FX.now) + 3 * 3600 * 1000) }, 422, 'expired'],
    ['a token with no exp', () => text('status-no-exp.jwt'), {}, 422, 'bad_claims'],
    ['a token whose signature was changed', () => { const t = text('status-valid.jwt'); return `${t.slice(0, -4)}${t.slice(-4) === 'AAAA' ? 'BBBB' : 'AAAA'}`; }, {}, 403, 'bad_signature'],
    ['a token with a line end after it (never trimmed: never change a token)', () => `${text('status-valid.jwt')}\n`, {}, 400, 'malformed'],
    ['🔴 the same signature in other base64url text (non-zero trailing bits: it still verifies)', () => otherText(text('status-valid.jwt')), {}, 400, 'malformed'],
    ['a receipt, not a status list', () => text('receipt-valid.sd-jwt'), {}, 400, 'malformed'],
    ['an address with a query', () => text('status-valid.jwt'), { uri: `${FX.statusUri}?x=1` }, 400, 'bad_uri'],
    ['an address that climbs out of its folder', () => text('status-valid.jwt'), { uri: `${OBT_STATUS_BASE}issuer-example/../other/1` }, 400, 'bad_uri'],
    ['an address on another host', () => text('status-valid.jwt'), { uri: 'https://evil.example/status/issuer-example/receipts/1' }, 400, 'bad_uri'],
  ] as const)('%s: %s %s', async (_name, body, over, status, code) => {
    expect(await upload(body(), over as Partial<Parameters<typeof acceptStatusListUpload>[0]>)).toMatchObject({ ok: false, status, code });
  });
  it('a body larger than the limit: refused before it is read (413)', async () => {
    expect(await upload('a'.repeat(512 * 1024 + 1))).toMatchObject({ ok: false, status: 413 });
  });
});

describe('🔒 the folder of an address', () => {
  it('the issuer segment, then at least one safe segment; anything else is no folder', () => {
    expect(folderOf(`${OBT_STATUS_BASE}tytle/receipts/1`)).toBe('tytle');
    for (const bad of [`${OBT_STATUS_BASE}tytle`, `${OBT_STATUS_BASE}Tytle/1`, `${OBT_STATUS_BASE}tytle//1`, `${OBT_STATUS_BASE}tytle/./1`, `${OBT_STATUS_BASE}tytle/1#x`, 'http://openbusinesstrust.eu/status/tytle/1']) {
      expect(folderOf(bad), bad).toBeNull();
    }
  });
});
