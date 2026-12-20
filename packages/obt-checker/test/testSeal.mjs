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
// RFC 5280 4.1.2.5: UTCTime from 1950 through 2049, GeneralizedTime before and after.
const utcTime = (date) => {
  const digits = `${date.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`;
  const year = date.getUTCFullYear();
  return year >= 1950 && year <= 2049 ? der(0x17, enc.encode(digits.slice(2))) : der(0x18, enc.encode(digits));
};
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
export async function makeSeal({ now, iss, orgId = 'VATPT-000000000', policy = '2.999.1', sealDays = 700, rootDays = 3650 }) {
  const day = 86400000;
  const at = now.getTime();
  const rootKey = await newKey();
  const sealKey = await newKey();
  const rootName = nameOf([['C', 'PT'], ['O', 'Test Root (not real)'], ['CN', 'Test Root CA']]);
  const sealName = nameOf([['C', 'PT'], ['O', 'Test Issuer (not real)'], ['organizationIdentifier', orgId], ['CN', 'Test Seal']]);
  const root = await certificate({
    serial: [1], issuer: rootName, subject: rootName, notBefore: new Date(at - 30 * day), notAfter: new Date(at + rootDays * day), publicKey: rootKey.publicKey, signer: rootKey.privateKey,
    extensions: [extension('2.5.29.19', seq(bool(true)), true), extension('2.5.29.15', bits(Uint8Array.from([0x06]), 1), true)],
  });
  const seal = await certificate({
    serial: [0x10, 0x01], issuer: rootName, subject: sealName, notBefore: new Date(at - 10 * day), notAfter: new Date(at + sealDays * day), publicKey: sealKey.publicKey, signer: rootKey.privateKey,
    extensions: [extension('2.5.29.15', bits(Uint8Array.from([0xc0]), 6), true), extension('2.5.29.32', seq(seq(oid(policy)))), extension('2.5.29.17', seq(der(0x86, enc.encode(iss))))],
  });
  const crlTbs = seq(int([1]), ECDSA_SHA256, rootName, utcTime(new Date(at)), utcTime(new Date(at + day)));
  const crl = seq(crlTbs, ECDSA_SHA256, bits(await derSign(rootKey.privateKey, crlTbs)));
  const revokedTbs = seq(int([1]), ECDSA_SHA256, rootName, utcTime(new Date(at)), utcTime(new Date(at + day)), seq(seq(int([0x10, 0x01]), utcTime(new Date(at - day)))));
  const crlRevokingSeal = seq(revokedTbs, ECDSA_SHA256, bits(await derSign(rootKey.privateKey, revokedTbs)));
  /**
   * The root's revocation list at `now` that revokes the certificate of `serial` from `revokedAt` for a key compromise:
   * reasonCode keyCompromise (RFC 5280 clause 5.3.1) and `invalidSince` as its invalidity date (clause 5.3.2).
   */
  const crlRevokingForKeyCompromise = async ({ serial, revokedAt, invalidSince }) => {
    const generalized = der(0x18, enc.encode(`${invalidSince.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`));
    const entry = seq(int(serial), utcTime(revokedAt), seq(extension('2.5.29.21', der(0x0a, Uint8Array.from([1]))), extension('2.5.29.24', generalized)));
    const tbs = seq(int([1]), ECDSA_SHA256, rootName, utcTime(new Date(at)), utcTime(new Date(at + day)), seq(entry));
    return seq(tbs, ECDSA_SHA256, bits(await derSign(rootKey.privateKey, tbs)));
  };
  /**
   * The root's revocation list issued at `thisUpdate` (its next update `nextUpdate`, a day later when left out), with an
   * entry for each of `entries`: { serial, revokedAt, reason } (reason: a CRLReason code, RFC 5280 clause 5.3.1, as its
   * reasonCode; none when left out).
   */
  const crlAt = async ({ thisUpdate, nextUpdate = new Date(thisUpdate.getTime() + day), entries = [] }) => {
    const listed = entries.map(({ serial, revokedAt, reason }) => seq(int(serial), utcTime(revokedAt),
      ...(reason === undefined ? [] : [seq(extension('2.5.29.21', der(0x0a, Uint8Array.from([reason]))))])));
    const tbs = seq(int([1]), ECDSA_SHA256, rootName, utcTime(thisUpdate), utcTime(nextUpdate), ...(listed.length === 0 ? [] : [seq(...listed)]));
    return seq(tbs, ECDSA_SHA256, bits(await derSign(rootKey.privateKey, tbs)));
  };
  const x5c = [Buffer.from(seal).toString('base64')];
  /**
   * A standby certificate (Part 3 OBT-RCP-9.6-01): the certificate of `publicKey` that this seal's key signs, its
   * issuer the seal's subject. `usage`: its keyUsage ('sign': digitalSignature; 'cert': keyCertSign; 'both': the two;
   * null: none);
   * `ca`: a basicConstraints with cA true; `notBefore` and `notAfter`: its validity; `signer`: another key signs it;
   * `issuerName` or `issuerRaw` (the Name's bytes): another issuer than the seal's subject.
   */
  const standbyCertificate = async ({ publicKey, notBefore = new Date(at - day), notAfter = new Date(at + 700 * day), usage = 'sign', ca = false, signer = sealKey.privateKey, issuerName = null, issuerRaw = null, critical = false }) => certificate({
    serial: [0x20, 0x01], issuer: issuerRaw ?? (issuerName === null ? sealName : nameOf(issuerName)), subject: nameOf([['C', 'PT'], ['O', 'Test OBT Host (not real)'], ['CN', 'Test standby key']]), notBefore, notAfter, publicKey, signer,
    extensions: [
      ...(usage === null ? [] : [extension('2.5.29.15', usage === 'sign' ? bits(Uint8Array.from([0x80]), 7) : usage === 'both' ? bits(Uint8Array.from([0x84]), 2) : bits(Uint8Array.from([0x04]), 2), true)]),
      ...(ca ? [extension('2.5.29.19', seq(bool(true)), true)] : []),
      ...(critical ? [extension('1.2.3.4.5', der(0x05), true)] : []),
    ],
  });
  /**
   * Another seal certificate of this issuer under the same root: `keys` (the seal key when left out: a renewal with
   * the same key), the address it binds (`iss`), when it begins and ends (`notBefore`, `notAfter`). Gives its x5c and a
   * signer with its key (none for a key that is no P-256 key pair given in full).
   */
  const reissue = async ({ keys = sealKey, iss: bound = iss, notBefore = new Date(at - 10 * day), notAfter = new Date(at + sealDays * day), serial = [0x10, 0x02], subject = null } = {}) => {
    const cert = await certificate({
      serial, issuer: rootName, subject: subject === null ? sealName : nameOf(subject), notBefore, notAfter, publicKey: keys.publicKey, signer: rootKey.privateKey,
      extensions: [extension('2.5.29.15', bits(Uint8Array.from([0xc0]), 6), true), extension('2.5.29.32', seq(seq(oid(policy)))), extension('2.5.29.17', seq(der(0x86, enc.encode(bound))))],
    });
    const sign = keys.privateKey?.algorithm?.name === 'ECDSA' ? async (header, payload) => {
      const h = b64u(enc.encode(JSON.stringify(header)));
      const p = b64u(enc.encode(JSON.stringify(payload)));
      return `${h}.${p}.${b64u(await rawSign(keys.privateKey, enc.encode(`${h}.${p}`)))}`;
    } : null;
    return { certificate: cert, x5c: [Buffer.from(cert).toString('base64')], sign };
  };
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
  return { anchors: { trustAnchors: [root], trustAnchorIssuers: [[orgId]], trustAnchorPolicies: [{ [orgId]: [policy] }] }, crl, crlRevokingSeal, crlRevokingForKeyCompromise, crlAt, x5c, privateKey: sealKey.privateKey, sign, sdJwt, statusList, standbyCertificate, reissue, newKey };
}

/**
 * Authorities beside and across one another, for tests: two roots R1 and R2; an issuing authority I certified by both
 * (cross-certified: I1 by R1, I2 by R2, one subject and one key); a sibling J1 of I under R1 (its own key); a seal
 * under I. It gives each certificate (DER), the seal's x5c by either path (`x5c1`: [seal, I1]; `x5c2`: [seal, I2]),
 * and the revocation list of each authority (DER, issued at `now`, with no entry).
 */
export async function makeCrossChain({ now, iss, orgId = 'VATPT-000000000', policy = '2.999.1' }) {
  const day = 86400000;
  const at = now.getTime();
  const authority = [extension('2.5.29.19', seq(bool(true)), true), extension('2.5.29.15', bits(Uint8Array.from([0x06]), 1), true)];
  const name = (cn) => nameOf([['C', 'PT'], ['O', 'Test (not real)'], ['CN', cn]]);
  const [n1, n2, nI, nJ] = [name('Test Root One'), name('Test Root Two'), name('Test Issuing CA'), name('Test Sibling CA')];
  const [k1, k2, kI, kJ, kS] = [await newKey(), await newKey(), await newKey(), await newKey(), await newKey()];
  const under = (serial, issuer, subject, key, signer, days) => certificate({
    serial, issuer, subject, notBefore: new Date(at - days * day), notAfter: new Date(at + 2000 * day), publicKey: key.publicKey, signer: signer.privateKey, extensions: authority,
  });
  const R1 = await under([1], n1, n1, k1, k1, 30);
  const R2 = await under([2], n2, n2, k2, k2, 30);
  const I1 = await under([3], n1, nI, kI, k1, 20);
  const I2 = await under([4], n2, nI, kI, k2, 20);
  const J1 = await under([5], n1, nJ, kJ, k1, 20);
  const seal = await certificate({
    serial: [0x10, 0x01], issuer: nI, subject: nameOf([['C', 'PT'], ['O', 'Test Issuer (not real)'], ['organizationIdentifier', orgId], ['CN', 'Test Seal']]),
    notBefore: new Date(at - 10 * day), notAfter: new Date(at + 700 * day), publicKey: kS.publicKey, signer: kI.privateKey,
    extensions: [extension('2.5.29.15', bits(Uint8Array.from([0xc0]), 6), true), extension('2.5.29.32', seq(seq(oid(policy)))), extension('2.5.29.17', seq(der(0x86, enc.encode(iss))))],
  });
  const crlOf = async (issuer, key) => {
    const tbs = seq(int([1]), ECDSA_SHA256, issuer, utcTime(new Date(at)), utcTime(new Date(at + day)));
    return seq(tbs, ECDSA_SHA256, bits(await derSign(key.privateKey, tbs)));
  };
  const b64 = (c) => Buffer.from(c).toString('base64');
  return { R1, R2, I1, I2, J1, x5c1: [b64(seal), b64(I1)], x5c2: [b64(seal), b64(I2)], crls: [await crlOf(n1, k1), await crlOf(n2, k2), await crlOf(nI, kI)] };
}

/**
 * The OBT standby key for tests (Part 3 clause 9.6): a P-256 key and the certificate that the issuer list names
 * (`certificate`: the host signs it itself). `sign(header, payload)`: a compact JWS of the standby key.
 */
export async function makeStandbyKey({ now }) {
  const keys = await newKey();
  const name = nameOf([['C', 'PT'], ['O', 'Test OBT Host (not real)'], ['CN', 'Test standby key']]);
  const at = now.getTime();
  const own = await certificate({
    serial: [0x30, 0x01], issuer: name, subject: name, notBefore: new Date(at - 86400000), notAfter: new Date(at + 3650 * 86400000), publicKey: keys.publicKey, signer: keys.privateKey,
    extensions: [extension('2.5.29.15', bits(Uint8Array.from([0x80]), 7), true)],
  });
  const sign = async (header, payload) => {
    const h = b64u(enc.encode(JSON.stringify(header)));
    const p = b64u(enc.encode(JSON.stringify(payload)));
    return `${h}.${p}.${b64u(await rawSign(keys.privateKey, enc.encode(`${h}.${p}`)))}`;
  };
  return { publicKey: keys.publicKey, privateKey: keys.privateKey, certificate: own, sign };
}

/**
 * A time-stamp authority for tests (RFC 3161): one time-stamping unit whose own certificate the checker trusts
 * (`certificate`: self-signed, extendedKeyUsage timeStamping alone and critical, so no revocation list is read for
 * it). `stamp(issuerJwt, genTime)`: a granted TimeStampResp over the SHA-256 of `issuerJwt`, at `genTime` (whole
 * seconds), with signingCertificateV2, signed with ECDSA P-256.
 */
export async function makeTimeStampAuthority({ now }) {
  const keys = await newKey();
  const at = now.getTime();
  const name = nameOf([['C', 'PT'], ['O', 'Test TSA (not real)'], ['CN', 'Test time-stamping unit']]);
  const serial = [0x50, 0x01];
  const own = await certificate({
    serial, issuer: name, subject: name, notBefore: new Date(at - 30 * 86400000), notAfter: new Date(at + 3650 * 86400000), publicKey: keys.publicKey, signer: keys.privateKey,
    extensions: [extension('2.5.29.15', bits(Uint8Array.from([0x80]), 7), true), extension('2.5.29.37', seq(oid('1.3.6.1.5.5.7.3.8')), true)],
  });
  const sha256 = async (bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
  const SHA256 = seq(oid('2.16.840.1.101.3.4.2.1'));
  const TST_INFO = '1.2.840.113549.1.9.16.1.4';
  const stamp = async (issuerJwt, genTime) => {
    const time = der(0x18, enc.encode(`${genTime.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`));
    const tst = seq(int([1]), oid('2.999.9'), seq(SHA256, octets(await sha256(enc.encode(issuerJwt)))), int([0x01, 0x02, 0x03]), time);
    const attributes = [
      seq(oid('1.2.840.113549.1.9.3'), set(oid(TST_INFO))),
      seq(oid('1.2.840.113549.1.9.4'), set(octets(await sha256(tst)))),
      seq(oid('1.2.840.113549.1.9.16.2.47'), set(seq(seq(seq(octets(await sha256(own))))))),
    ];
    const signature = await derSign(keys.privateKey, set(...attributes));
    const signerInfo = seq(int([1]), seq(name, int(serial)), SHA256, der(0xa0, ...attributes), ECDSA_SHA256, octets(signature));
    const signedData = seq(int([3]), set(SHA256), seq(oid(TST_INFO), der(0xa0, octets(tst))), der(0xa0, own), set(signerInfo));
    return seq(seq(int([0])), seq(oid('1.2.840.113549.1.7.2'), der(0xa0, signedData)));
  };
  return { certificate: own, stamp };
}

/**
 * An OBT issuer list of the test (Part 5), signed by a list operator that the test makes: its certificate names the
 * list's SchemeTerritory and SchemeOperatorName, as 4-05 asks. `payload`: the list ({ LoTE: ... }), an object.
 * Gives the compact JWS and the operator's certificate, which a checker holds (`anchor`).
 */
export async function signIssuerList(payload) {
  const info = payload.LoTE.ListAndSchemeInformation;
  const issued = new Date(info.ListIssueDateTime);
  const keys = await newKey();
  const name = nameOf([['C', info.SchemeTerritory], ['O', info.SchemeOperatorName[0].value], ['CN', 'Test list operator (not real)']]);
  const anchor = await certificate({
    serial: [0x40, 0x01], issuer: name, subject: name, notBefore: new Date(issued.getTime() - 30 * 86400000), notAfter: new Date(issued.getTime() + 3650 * 86400000),
    publicKey: keys.publicKey, signer: keys.privateKey, extensions: [extension('2.5.29.15', bits(Uint8Array.from([0x80]), 7), true)],
  });
  const h = b64u(enc.encode(JSON.stringify({ alg: 'ES256', iat: issued.getTime() / 1000, x5c: [Buffer.from(anchor).toString('base64')] })));
  const p = b64u(enc.encode(JSON.stringify(payload)));
  return { jws: `${h}.${p}.${b64u(await rawSign(keys.privateKey, enc.encode(`${h}.${p}`)))}`, anchor };
}