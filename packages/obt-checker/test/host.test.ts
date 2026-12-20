/**
 * The OBT host's upload check (OBT-RCP-9.5-02) over the EXAMPLE fixtures: the example issuer's status lists, its
 * seal registered for the folder "issuer-example". Nothing is mocked: WebCrypto, the X.509 reader and inflate run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll } from 'vitest';
import { acceptStatusListUpload, spkiSha256, folderOf, listBitsOf, OBT_STATUS_BASE, type FolderRegistration } from '../src/host.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const text = (name: string) => fs.readFileSync(path.join(HERE, '../fixtures', name), 'utf8').trim();
const bytes = (name: string) => new Uint8Array(fs.readFileSync(path.join(HERE, '../fixtures', name)));
const FX = JSON.parse(text('fixtures.json')) as { now: string; statusUri: string; key: { statusUri: string } };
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
  registry = [{ folder: 'issuer-example', issuer: 'VATPT-000000000', keys: [await spkiSha256(sealOf(text('status-valid.jwt')))] }];
});
// The host holds the OBT issuer list (the example authority) and fetches the authority's current CRL from its
// distribution point: a CRL it holds from before now never shows that a signer is not revoked now (OBT-RCP-10-07).
const authoritysCrl = async () => bytes('crl-valid.der');
const upload = (body: string, over: Partial<Parameters<typeof acceptStatusListUpload>[0]> = {}) => acceptStatusListUpload({
  uri: FX.statusUri, body, registry, current: null, now: NOW, trustAnchors: [bytes('example-root.der')], trustAnchorIssuers: [['VATPT-000000000']], trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.1'], 'VATPT-000000001': ['2.999.1'] }],
  revocationLists: [], fetchCrl: authoritysCrl, ...over,
});

describe('🔴 OBT-RCP-9.5-02: a registered key is not enough - the signer is on the issuer list and not revoked', () => {
  const body = () => text('status-valid.jwt');
  it('a revoked seal: refused, even while its key is still registered', async () => {
    expect(await upload(body(), { revocationLists: [bytes('crl-seal-revoked.der')] })).toMatchObject({ ok: false, status: 403, code: 'key_revoked' });
  });
  it('a newer CRL that drops the entry does not bring a revoked seal back', async () => {
    expect(await upload(body(), { revocationLists: [bytes('crl-seal-compromised-earlier.der'), bytes('crl-entry-dropped.der')] }))
      .toMatchObject({ ok: false, status: 403, code: 'key_revoked' });
  });
  it('no CRL can be read: the upload waits (503), never stored unchecked; the authority\'s own is fetched', async () => {
    expect(await upload(body(), { fetchCrl: undefined })).toMatchObject({ ok: false, status: 503, code: 'revocation_not_checked' });
    // A CRL the host holds, current but issued before now, while the distribution point cannot be reached: still 503.
    const offline = async (): Promise<Uint8Array> => { throw new Error('offline'); };
    expect(await upload(body(), { revocationLists: [bytes('crl-valid.der')], fetchCrl: offline })).toMatchObject({ ok: false, status: 503, code: 'revocation_not_checked' });
    const asked: string[] = [];
    expect(await upload(body(), { revocationLists: [], fetchCrl: async (u) => { asked.push(u); return bytes('crl-valid.der'); } })).toMatchObject({ ok: true, outcome: 'stored' });
    expect(asked).toHaveLength(1);
  });
  it('a chain to an authority not on the issuer list, or a pin that names another issuer: refused', async () => {
    expect(await upload(body(), { trustAnchors: [bytes('example-tsa-root.der')] })).toMatchObject({ ok: false, status: 403, code: 'not_listed' });
    expect(await upload(body(), { trustAnchorIssuers: [['VATPT-000000001']] })).toMatchObject({ ok: false, status: 403, code: 'not_listed' });
  });
  it('🔴 the folder\'s own key, certified under ANOTHER issuer\'s identity (both pinned): refused - a stolen key cannot write as its thief', async () => {
    const body2 = text('status-same-key-other-issuer.jwt');
    expect(await upload(body2, { trustAnchorIssuers: [['VATPT-000000000', 'VATPT-000000001']] })).toMatchObject({ ok: false, status: 403, code: 'other_issuer' });
    // The same upload with the folder's own certificate is taken.
    expect(await upload(body(), { trustAnchorIssuers: [['VATPT-000000000', 'VATPT-000000001']] })).toMatchObject({ ok: true, outcome: 'stored' });
  });
  it('a registry entry that names no issuer: the host takes nothing for that folder', async () => {
    expect(await upload(body(), { registry: [{ folder: 'issuer-example', keys: registry[0]!.keys } as unknown as FolderRegistration] }))
      .toMatchObject({ ok: false, status: 500, code: 'no_folder_issuer' });
  });
  it('a host given no issuer list takes nothing', async () => {
    expect(await upload(body(), { trustAnchors: [] })).toMatchObject({ ok: false, status: 500, code: 'no_issuer_list' });
  });
  it('🔴 a host given the authorities and the issuers of none takes nothing: an authority alone vouches for no one (OBT-RCP-10-06)', async () => {
    expect(await upload(body(), { trustAnchorIssuers: undefined })).toMatchObject({ ok: false, status: 500, code: 'no_issuer_list' });
    // Part 3 OBT-RCP-10-08: the signer of an upload is a seal. A host that was given the seal policies of no service has
    // no issuer list (its own fault: 500); one that holds the policies of another issuer only, or another policy than
    // the seal has, does not list this signer (403).
    expect(await upload(body(), { trustAnchorPolicies: undefined })).toMatchObject({ ok: false, status: 500, code: 'no_issuer_list' });
    expect(await upload(body(), { trustAnchorPolicies: [null] })).toMatchObject({ ok: false, status: 500, code: 'no_issuer_list' });
    expect(await upload(body(), { trustAnchorPolicies: [{ 'VATPT-000000001': ['2.999.1'] }] })).toMatchObject({ ok: false, status: 403, code: 'not_listed' });
    expect(await upload(body(), { trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.2'] }] })).toMatchObject({ ok: false, status: 403, code: 'not_listed' });
    expect(await upload(body(), { trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.2', '2.999.1'] }] })).toMatchObject({ ok: true, outcome: 'stored' });
    expect(await upload(body(), { trustAnchorIssuers: [null] })).toMatchObject({ ok: false, status: 500, code: 'no_issuer_list' });
    // Names for another authority's place only: this signer is not listed.
    expect(await upload(body(), { trustAnchorIssuers: [null, ['VATPT-000000000']] })).toMatchObject({ ok: false, status: 403, code: 'not_listed' });
  });
  it('a renewed seal, registered: taken; once revoked: refused', async () => {
    const renewed = text('status-renewed-seal.jwt');
    const both: FolderRegistration[] = [{ folder: 'issuer-example', issuer: 'VATPT-000000000', keys: [...registry[0]!.keys, await spkiSha256(sealOf(renewed))] }];
    expect(await upload(renewed, { registry: both })).toMatchObject({ ok: true, outcome: 'stored' });
    expect(await upload(renewed, { registry: both, revocationLists: [bytes('crl-renewed-seal-revoked.der')] })).toMatchObject({ ok: false, status: 403, code: 'key_revoked' });
  });
});

describe('🔴 OBT-RCP-9.5-02: what the host takes', () => {
  it('🔴 a header with a member more: refused (422), as every checker refuses it (the header is closed: OBT-RCP-9.3-01, 9.3-03)', async () => {
    for (const name of ['status-header-iat.jwt', 'status-header-crit.jwt', 'status-header-x5u.jwt', 'status-expired-header-kid.jwt']) {
      expect(await upload(text(name)), name).toMatchObject({ ok: false, status: 422, code: 'bad_header' });
    }
    expect(await upload(text('key-status-header-kid.jwt'), { uri: FX.key.statusUri })).toMatchObject({ ok: false, status: 422, code: 'bad_header' });
  });
  it('🔴 any member more is a fault of the form: refused (422) before the signer is read, whatever its name', async () => {
    // The valid list with one member more in its header, and its old signature: a host that refuses only some
    // names, or that reads the signer first, answers 403 bad_signature for these.
    const [h, p, s] = text('status-valid.jwt').split('.');
    const header = JSON.parse(Buffer.from(h, 'base64url').toString('utf8')) as Record<string, unknown>;
    for (const name of ['kid', 'jku', 'jwk', 'x5u', 'x5t', 'x5t#S256', 'cty', 'crit', 'b64', 'iat', 'obt-example']) {
      const body = `${Buffer.from(JSON.stringify({ ...header, [name]: 'x' })).toString('base64url')}.${p}.${s}`;
      expect(await upload(body), name).toMatchObject({ ok: false, status: 422, code: 'bad_header' });
    }
    // The control: the same three members in another order, with the old signature. The form holds, so the host
    // reads the signer, and the signature fails. So the 422 above is for the member more, not for the changed bytes.
    const again = `${Buffer.from(JSON.stringify({ x5c: header.x5c, alg: header.alg, typ: header.typ })).toString('base64url')}.${p}.${s}`;
    expect(again.split('.')[0]).not.toBe(h);
    expect(await upload(again)).toMatchObject({ ok: false, status: 403, code: 'bad_signature' });
  });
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

describe('🔴 a Business Key list (Part 1 OBT-KEY-9-01, 9-02): 1 bit per entry, under the folder\'s keys/', () => {
  it('a key list signed by the folder\'s key: stored, exactly as it came', async () => {
    const body = text('key-status-valid.jwt');
    expect(await upload(body, { uri: FX.key.statusUri })).toMatchObject({ ok: true, outcome: 'stored', token: body });
  });

  it('a 4-bit list under keys/: refused (a key\'s status is one bit)', async () => {
    expect(await upload(text('key-status-four-bits.jwt'), { uri: FX.key.statusUri })).toMatchObject({ ok: false, status: 422, code: 'bad_list' });
  });

  it('the bits follow the address: keys/ is 1, anything else 4', () => {
    expect(listBitsOf(FX.key.statusUri)).toBe(1);
    expect(listBitsOf(FX.statusUri)).toBe(4);
    expect(listBitsOf(`${OBT_STATUS_BASE}issuer-example/keys`)).toBe(1);
    expect(listBitsOf(`${OBT_STATUS_BASE}keys/receipts/1`)).toBe(4);
    expect(listBitsOf('https://evil.example/status/issuer-example/keys/1')).toBe(4);
  });
});

describe('🔴 what the host refuses', () => {
  it.each([
    ['a key another issuer holds', () => text('status-other-issuer.jwt'), {}, 403, 'key_not_registered'],
    ['a folder no key is registered for', () => text('status-valid.jwt'), { uri: `${OBT_STATUS_BASE}someone-else/receipts/1` }, 403, 'unknown_folder'],
    ['a token for another address (sub)', () => text('status-valid.jwt'), { uri: `${OBT_STATUS_BASE}issuer-example/receipts/2` }, 422, 'wrong_sub'],
    ['an expired token', () => text('status-valid.jwt'), { now: new Date(Date.parse(FX.now) + 3 * 3600 * 1000) }, 422, 'expired'],
    ['a token with no exp', () => text('status-no-exp.jwt'), {}, 422, 'bad_claims'],
    ['a token with no ttl', () => text('status-no-ttl.jwt'), {}, 422, 'bad_claims'],
    ['a token dated 301 seconds after the clock of the host (a checker does not read it either)', () => text('status-iat-ahead.jwt'), {}, 422, 'iat_in_future'],
    ['a token whose ttl is 0', () => text('status-ttl-zero.jwt'), {}, 422, 'bad_claims'],
    ['a token that lives two hours and one second', () => text('status-life-two-hours-and-a-second.jwt'), {}, 422, 'exp_too_far'],
    ['a token whose ttl is one second more than its life (no checker reads it)', () => text('status-ttl-over-life.jwt'), {}, 422, 'bad_claims'],
    ['a token of ten minutes that kept a ttl of one hour', () => text('status-short-ttl-over-life.jwt'), {}, 422, 'bad_claims'],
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
  it('a token whose ttl is its whole life, and a token of ten minutes with a ttl of 60 seconds: taken', async () => {
    for (const name of ['status-ttl-is-life.jwt', 'status-short.jwt', 'status-iat-ahead-300.jwt']) expect(await upload(text(name)), name).toMatchObject({ ok: true });
  });
  it('a body larger than the limit: refused before it is read (413)', async () => {
    expect(await upload('a'.repeat(512 * 1024 + 1))).toMatchObject({ ok: false, status: 413 });
  });
});

describe('🔴 OBT-RCP-9.5-02: a second segment that is not keys, permits or standby but becomes one of them when its case is folded or the dots at its end are dropped is no address of the host', () => {
  const at = (rest: string) => `${OBT_STATUS_BASE}issuer-example/${rest}`;
  it('folderOf: no folder for Keys, KEYS, Permits, Standby, keys., permits.., Keys.; the folder for the exact segments and for names that only look like them', () => {
    for (const rest of ['Keys/1', 'KEYS/1', 'kEYS', 'Permits/1', 'PERMITS/1', `Standby/${'A'.repeat(43)}`, 'STANDBY/x', 'keys./1', 'permits../1', 'Keys./1', 'standby.']) {
      expect(folderOf(at(rest)), rest).toBeNull();
    }
    for (const rest of ['keys/1', 'permits/1', 'standby/x', 'receipts/1', 'Receipts/1', 'keysx/1', 'keys.1/2', 'keys-/1', 'receipts/Keys/1', 'receipts/keys./1', '1']) {
      expect(folderOf(at(rest)), rest).toBe('issuer-example');
    }
  });
  it('an upload to Keys/1 or Permits/1: 400 bad_uri, before the signer is read', async () => {
    for (const rest of ['Keys/1', 'Permits/1', 'keys./1', 'Standby/x']) {
      expect(await upload(text('status-valid.jwt'), { uri: at(rest) }), rest).toMatchObject({ ok: false, status: 400, code: 'bad_uri' });
    }
  });
});

describe('🔴 OBT-RCP-9.5-02: a token whose times break 9.3-02 is refused before the signer is read (422, no CRL fetched)', () => {
  const counting = () => {
    const asked: string[] = [];
    return { asked, fetchCrl: async (u: string) => { asked.push(u); return authoritysCrl(); } };
  };
  it('expired, dated ahead, living more than two hours: 422 with its code, and no CRL fetched', async () => {
    for (const [name, code] of [['status-expired.jwt', 'expired'], ['status-iat-ahead.jwt', 'iat_in_future'], ['status-life-two-hours-and-a-second.jwt', 'exp_too_far']] as const) {
      const { asked, fetchCrl } = counting();
      expect([await upload(text(name), { fetchCrl }), asked], name).toMatchObject([{ ok: false, status: 422, code }, []]);
    }
  });
  it('an expired token signed by a key not registered for the folder: 422 expired, not 403 key_not_registered', async () => {
    const other = [{ ...registry[0]!, keys: ['A'.repeat(43)] }];
    expect(await upload(text('status-expired.jwt'), { registry: other })).toMatchObject({ ok: false, status: 422, code: 'expired' });
    expect(await upload(text('status-valid.jwt'), { registry: other })).toMatchObject({ ok: false, status: 403, code: 'key_not_registered' });
  });
  it('the check itself: a token whose times are right reads the signer, and fetches its CRL', async () => {
    const { asked, fetchCrl } = counting();
    expect(await upload(text('status-valid.jwt'), { fetchCrl })).toMatchObject({ ok: true });
    expect(asked.length).toBeGreaterThan(0);
  });
});

describe('🔴 x5c is read as a checker reads it: a certificate that is not the base64 text of its bytes is 422 bad_header, before the signer is read', () => {
  /** The token with its x5c changed by `edit`; the payload and signature as they were (it is refused before them). */
  const withX5c = (edit: (x5c: string[]) => string[]) => {
    const [h, p, sig] = text('status-valid.jwt').split('.');
    const header = JSON.parse(Buffer.from(h!, 'base64url').toString('utf8'));
    return `${Buffer.from(JSON.stringify({ ...header, x5c: edit(header.x5c) })).toString('base64url')}.${p}.${sig}`;
  };
  /**
   * A certificate's text with its padding left out. A certificate whose length is a multiple of 3 bytes has no padding
   * to leave out, and the fixtures make new keys on each run, so then its last byte goes first: the text is refused
   * before its bytes are read as a certificate, so the bytes need not be one.
   */
  const unpadded = (cert: string) => {
    const bytes = Buffer.from(cert, 'base64');
    const padded = (bytes.length % 3 === 0 ? bytes.subarray(0, bytes.length - 1) : bytes).toString('base64');
    expect(padded.endsWith('=')).toBe(true);
    return padded.replace(/=+$/, '');
  };
  it('a line end inside it, its padding left out, a space after it: bad_header (atob would read each of them)', async () => {
    for (const [why, edit] of [
      ['a line end', (x: string[]) => [`${x[0]!.slice(0, 64)}\n${x[0]!.slice(64)}`, ...x.slice(1)]],
      ['no padding', (x: string[]) => [unpadded(x[0]!), ...x.slice(1)]],
      ['a space at the end', (x: string[]) => [`${x[0]!} `, ...x.slice(1)]],
      ['a second certificate with no padding', (x: string[]) => [...x, unpadded(x[0]!)]],
    ] as const) {
      expect(await upload(withX5c(edit)), why).toMatchObject({ ok: false, status: 422, code: 'bad_header' });
    }
  });
  it('the check itself: x5c as it was reads the signer (the token is taken)', async () => {
    expect(await upload(withX5c((x) => x))).toMatchObject({ ok: true });
  });
});

describe('🔴 lists live under keys/ and permits/ (Part 1 OBT-KEY-9-02, Part 2 OBT-PMT-9-02): an address that ends at one of them is no address of the host', () => {
  const at = (rest: string) => `${OBT_STATUS_BASE}issuer-example/${rest}`;
  it('folderOf: none for <folder>/keys, /permits, /standby; the folder for /keys/1, /keysx, /permits/1', async () => {
    for (const rest of ['keys', 'permits', 'standby']) expect(folderOf(at(rest)), rest).toBeNull();
    for (const rest of ['keys/1', 'keysx', 'permits/1', 'receipts']) expect(folderOf(at(rest)), rest).toBe('issuer-example');
    expect(await upload(text('status-valid.jwt'), { uri: at('keys') })).toMatchObject({ ok: false, status: 400, code: 'bad_uri' });
  });
});

describe('🔒 the folder of an address', () => {
  it('the issuer segment, then at least one safe segment; anything else is no folder', () => {
    expect(folderOf(`${OBT_STATUS_BASE}issuer-example/receipts/1`)).toBe('issuer-example');
    for (const bad of [`${OBT_STATUS_BASE}issuer-example`, `${OBT_STATUS_BASE}Issuer-example/1`, `${OBT_STATUS_BASE}issuer-example//1`, `${OBT_STATUS_BASE}issuer-example/./1`, `${OBT_STATUS_BASE}issuer-example/1#x`, 'http://openbusinesstrust.eu/status/issuer-example/1']) {
      expect(folderOf(bad), bad).toBeNull();
    }
  });
});
