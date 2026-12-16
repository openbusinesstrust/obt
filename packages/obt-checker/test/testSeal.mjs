// A seal for tests, made when a test runs: an own root authority and an own seal certificate (P-256, WebCrypto), with
// a revocation list and status lists that they sign. No file, no dependency, nothing real. With it a test signs a
// document that it made itself, so the steps after the signature step see what the test put in: the checker verifies
// every signature for real.
import { deflateSync } from 'node:zlib';

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();
const b64u = (bytes) => Buffer.from(bytes).toString('base64url');

// ---- a small DER writer ----
function lengthOf(n) {
  if (n < 0x80) return [n];
  const out = [];
  for (let v = n; v > 0; v = Math.floor(v / 256)) out.unshift(v & 0xff);
  return [0x80 | out.length, ...out];
}
/** One TLV: the tag, the length of the parts, the parts. */
export function der(tag, ...parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const head = [tag, ...lengthOf(total)];
  const out = new Uint8Array(head.length + total);
  out.set(head, 0);
  let at = head.length;
  for (const part of parts) { out.set(part, at); at += part.length; }
  return out;
}
const seq = (...parts) => der(0x30, ...parts);
const set = (...parts) => der(0x31, ...parts);
const utf8 = (text) => der(0x0c, enc.encode(text));
const bool = (value) => der(0x01, Uint8Array.from([value ? 0xff : 0]));
const octets = (bytes) => der(0x04, bytes);
const bits = (bytes, unused = 0) => der(0x03, Uint8Array.from([unused]), bytes);
const utcTime = (date) => der(0x17, enc.encode(`${date.toISOString().replace(/[-:T]/g, '').slice(2, 14)}Z`));
function int(bytes) {
  let b = Uint8Array.from(bytes);
  while (b.length > 1 && b[0] === 0 && !(b[1] & 0x80)) b = b.subarray(1);
  if (b[0] & 0x80) b = Uint8Array.from([0, ...b]);
  return der(0x02, b);
}
function oid(text) {
  const arcs = text.split('.').map((arc) => BigInt(arc));
  const out = [];
  for (const sub of [arcs[0] * 40n + arcs[1], ...arcs.slice(2)]) {
    const bytes = [Number(sub & 0x7fn)];
    for (let v = sub >> 7n; v > 0n; v >>= 7n) bytes.unshift(Number(v & 0x7fn) | 0x80);
    out.push(...bytes);
  }
  return der(0x06, Uint8Array.from(out));
}
const ATTRIBUTES = { C: '2.5.4.6', O: '2.5.4.10', CN: '2.5.4.3', organizationIdentifier: '2.5.4.97' };
const nameOf = (pairs) => seq(...pairs.map(([type, value]) => set(seq(oid(ATTRIBUTES[type]), utf8(value)))));
const extension = (id, value, critical = false) => seq(oid(id), ...(critical ? [bool(true)] : []), octets(value));
const ECDSA_SHA256 = seq(oid('1.2.840.10045.4.3.2'));

const newKey = () => subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const rawSign = async (privateKey, bytes) => new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, bytes));
const derSign = async (privateKey, bytes) => { const raw = await rawSign(privateKey, bytes); return seq(int(raw.subarray(0, 32)), int(raw.subarray(32))); };

async function certificate({ serial, issuer, subject, notBefore, notAfter, publicKey, signer, extensions }) {
  const spki = new Uint8Array(await subtle.exportKey('spki', publicKey));
  const tbs = seq(der(0xa0, int([2])), int(serial), ECDSA_SHA256, issuer, seq(utcTime(notBefore), utcTime(notAfter)), subject, spki, der(0xa3, seq(...extensions)));
  return seq(tbs, ECDSA_SHA256, bits(await derSign(signer, tbs)));
}

/**
 * A chain for tests: a root, `authorities - 1` authorities under it in one line, and a seal under the last one, valid
 * at `now`. Each certificate under the root names `points` addresses of the revocation list of the authority that
 * issued it. It gives:
 *   anchors   the options that list the root with this issuer;
 *   x5c       the seal and the authorities above it, from the seal up, without the root;
 *   lists     for each address, the revocation list that is there (DER, issued at `now`, with no entry).
 */
export async function makeChain({ now, iss, authorities, points, orgId = 'VATPT-000000000', policy = '2.999.1' }) {
  const day = 86400000;
  const at = now.getTime();
  const addresses = (n) => Array.from({ length: points }, (_, k) => `http://crl.test/authority-${n}/${k}.crl`);
  const pointsOf = (n) => extension('2.5.29.31', seq(...addresses(n).map((uri) => seq(der(0xa0, der(0xa0, der(0x86, enc.encode(uri))))))));
  const authority = [extension('2.5.29.19', seq(bool(true)), true), extension('2.5.29.15', bits(Uint8Array.from([0x06]), 1), true)];
  const names = Array.from({ length: authorities }, (_, n) => nameOf([['C', 'PT'], ['O', 'Test (not real)'], ['CN', n === 0 ? 'Test Root CA' : `Test CA ${n}`]]));
  const keys = [];
  for (let n = 0; n <= authorities; n += 1) keys.push(await newKey());
  const certificates = [await certificate({
    serial: [1], issuer: names[0], subject: names[0], notBefore: new Date(at - 30 * day), notAfter: new Date(at + 3650 * day), publicKey: keys[0].publicKey, signer: keys[0].privateKey, extensions: authority,
  })];
  for (let n = 1; n < authorities; n += 1) {
    certificates.push(await certificate({
      serial: [2, n], issuer: names[n - 1], subject: names[n], notBefore: new Date(at - 20 * day), notAfter: new Date(at + 2000 * day), publicKey: keys[n].publicKey, signer: keys[n - 1].privateKey,
      extensions: [...authority, pointsOf(n - 1)],
    }));
  }
  const seal = await certificate({
    serial: [0x10, 0x01], issuer: names[authorities - 1], subject: nameOf([['C', 'PT'], ['O', 'Test Issuer (not real)'], ['organizationIdentifier', orgId], ['CN', 'Test Seal']]),
    notBefore: new Date(at - 10 * day), notAfter: new Date(at + 700 * day), publicKey: keys[authorities].publicKey, signer: keys[authorities - 1].privateKey,
    extensions: [extension('2.5.29.15', bits(Uint8Array.from([0xc0]), 6), true), extension('2.5.29.32', seq(seq(oid(policy)))), extension('2.5.29.17', seq(der(0x86, enc.encode(iss)))), pointsOf(authorities - 1)],
  });
  const lists = new Map();
  for (let n = 0; n < authorities; n += 1) {
    const tbs = seq(int([1]), ECDSA_SHA256, names[n], utcTime(new Date(at)), utcTime(new Date(at + day)));
    const list = seq(tbs, ECDSA_SHA256, bits(await derSign(keys[n].privateKey, tbs)));
    for (const uri of addresses(n)) lists.set(uri, list);
  }
  const x5c = [seal, ...certificates.slice(1).reverse()].map((c) => Buffer.from(c).toString('base64'));
  return { anchors: { trustAnchors: [certificates[0]], trustAnchorIssuers: [[orgId]], trustAnchorPolicies: [{ [orgId]: [policy] }] }, x5c, lists };
}

/**
 * A root authority and a seal of one issuer, valid at `now`.
 *   iss: the issuer's address, which the seal names (the `iss` of what it signs); orgId: the issuer's
 *   organizationIdentifier; policy: the seal's certificate policy.
 * It gives:
 *   anchors      the options that list the root with this issuer: trustAnchors, trustAnchorIssuers, trustAnchorPolicies;
 *   crl          the root's revocation list at `now`, with no entry (DER);
 *   x5c          the seal, as a header carries it;
 *   sign(header, payload)        a compact JWS of the seal; a part that is a text is taken as it is (already base64url);
 *   sdJwt(payload, disclosures)  an SD-JWT of the seal; `payload` is an object, or the JSON text itself;
 *   statusList({ uri, bits, iat, exp })  a status list token of the seal with every status 0.
 */
export async function makeSeal({ now, iss, orgId = 'VATPT-000000000', policy = '2.999.1' }) {
  const day = 86400000;
  const at = now.getTime();
  const rootKey = await newKey();
  const sealKey = await newKey();
  const rootName = nameOf([['C', 'PT'], ['O', 'Test Root (not real)'], ['CN', 'Test Root CA']]);
  const sealName = nameOf([['C', 'PT'], ['O', 'Test Issuer (not real)'], ['organizationIdentifier', orgId], ['CN', 'Test Seal']]);
  const root = await certificate({
    serial: [1], issuer: rootName, subject: rootName, notBefore: new Date(at - 30 * day), notAfter: new Date(at + 3650 * day), publicKey: rootKey.publicKey, signer: rootKey.privateKey,
    extensions: [extension('2.5.29.19', seq(bool(true)), true), extension('2.5.29.15', bits(Uint8Array.from([0x06]), 1), true)],
  });
  const seal = await certificate({
    serial: [0x10, 0x01], issuer: rootName, subject: sealName, notBefore: new Date(at - 10 * day), notAfter: new Date(at + 700 * day), publicKey: sealKey.publicKey, signer: rootKey.privateKey,
    extensions: [extension('2.5.29.15', bits(Uint8Array.from([0xc0]), 6), true), extension('2.5.29.32', seq(seq(oid(policy)))), extension('2.5.29.17', seq(der(0x86, enc.encode(iss))))],
  });
  const crlTbs = seq(int([1]), ECDSA_SHA256, rootName, utcTime(new Date(at)), utcTime(new Date(at + day)));
  const crl = seq(crlTbs, ECDSA_SHA256, bits(await derSign(rootKey.privateKey, crlTbs)));
  const x5c = [Buffer.from(seal).toString('base64')];
  const sign = async (header, payload) => {
    const h = typeof header === 'string' ? header : b64u(enc.encode(JSON.stringify(header)));
    const p = typeof payload === 'string' ? payload : b64u(enc.encode(JSON.stringify(payload)));
    return `${h}.${p}.${b64u(await rawSign(sealKey.privateKey, enc.encode(`${h}.${p}`)))}`;
  };
  const sdJwt = async (payload, disclosures, iat) => {
    const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return `${await sign({ typ: 'dc+sd-jwt', alg: 'ES256', x5c, iat }, b64u(enc.encode(text)))}~${disclosures.map((d) => `${d}~`).join('')}`;
  };
  const statusList = async ({ uri, bits: width, iat, exp }) => sign(
    { alg: 'ES256', typ: 'statuslist+jwt', x5c },
    { sub: uri, iat, exp, ttl: 600, status_list: { bits: width, lst: b64u(deflateSync(new Uint8Array(64))) } },
  );
  return { anchors: { trustAnchors: [root], trustAnchorIssuers: [[orgId]], trustAnchorPolicies: [{ [orgId]: [policy] }] }, crl, x5c, sign, sdJwt, statusList };
}
