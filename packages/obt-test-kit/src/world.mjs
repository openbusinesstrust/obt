// A TEST WORLD: what a developer needs on its own machine to try a checker, a receiver or an agent with a Business Key
// whose holder key it holds. Everything in it is made up, and it says so:
//   - a test authority and a test issuer's seal under it, with "TEST" and "(not real)" in their names;
//   - every address under the reserved name `.example` (RFC 2606): no real host is named;
//   - stand-in numbers only; the seal's policy in the example arc (2.999);
//   - certificates that live 30 days: a test world ends by itself;
//   - the test authority is on NO issuer list: a checker trusts it only when it is given this world's own options.
// A world is a folder. Its first file is a `.gitignore` that holds `*`: the world holds private keys (of the test
// authority, the test seal, the holder and the test agent), and none of them belongs in a repository. Every other file starts with
// `TEST-`. Nothing here reads or writes a network.
//
// This is NOT an issuer, and not a second reference issuer: it makes what the reference checker takes, for tests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { certificate, emptyCrl } from './der.mjs';
import { callProofOf } from './checker.mjs';

export const WORLD_FORMAT = 'obt-test-world/v0';
/** How long a world lives: its certificates, its CRL and its key end then. */
export const WORLD_DAYS = 30;
export const TEST_ISSUER = 'https://issuer.example';
export const TEST_ISSUER_ID = 'VATPT-000000000';
export const TEST_SEAL_POLICY = '2.999.1';
export const TEST_CRL_URI = 'https://ca.example/crl/test-root.crl';
export const TEST_KEY_STATUS_URI = 'https://issuer.example/status/keys/1';
/** The place of the key in its status list. */
export const TEST_KEY_STATUS_IDX = 3;
/** The status list of the test business's permits: the business signs it with its holder key (Part 2 clause 9). */
export const TEST_PERMIT_STATUS_URI = 'https://business.example/obt/permits/1';
export const TEST_PERMIT_STATUS_IDX = 5;
/** What the agent of a world may do: the kinds of step of a buyer and a seller, in the order of Part 2. */
export const TEST_PERMIT_ACTS = Object.freeze(['request', 'offer', 'order', 'accept', 'decline', 'confirm']);
const KEY_VCT = 'https://openbusinesstrust.eu/vct/key/v0';
const PERMIT_VCT = 'https://openbusinesstrust.eu/vct/permit/v0';
const AUTHORITY_NAME = { country: 'PT', organization: 'OBT TEST Authority (not real)', commonName: 'OBT TEST Root CA (not real)' };
const SEAL_NAME = { country: 'PT', organization: 'TEST Issuer (not real)', organizationIdentifier: TEST_ISSUER_ID, commonName: 'OBT TEST Seal (not real)' };
/** The made-up business of a world. A sole trader, so its name is a person's: a made-up one. */
export const TEST_BUSINESS = Object.freeze({ country: 'PT', legal_form: 'sole_trader', name: 'Test Trader (not real)', tax_id: 'PT000000000', vat_id: 'PT000000000' });
/** The files of a world. Each name starts with `TEST-`; the four with `private` hold a private key. */
export const WORLD_FILES = Object.freeze({
  world: 'TEST-world.json', authority: 'TEST-authority.der', seal: 'TEST-seal.der', crl: 'TEST-crl.der', key: 'TEST-business-key.sd-jwt',
  authorityKey: 'TEST-authority-key.private.json', sealKey: 'TEST-seal-key.private.json', holderKey: 'TEST-holder-key.private.json',
  permit: 'TEST-agent-permit.sd-jwt', agentKey: 'TEST-agent-key.private.json',
});
const TYPE_METADATA = new Uint8Array(fs.readFileSync(fileURLToPath(new URL('./key-type-metadata.json', import.meta.url))));
const PERMIT_TYPE_METADATA = new Uint8Array(fs.readFileSync(fileURLToPath(new URL('./permit-type-metadata.json', import.meta.url))));

const enc = new TextEncoder();
const b64u = (bytes) => Buffer.from(bytes).toString('base64url');
const part = (value) => b64u(enc.encode(typeof value === 'string' ? value : JSON.stringify(value)));
const P256 = { name: 'ECDSA', namedCurve: 'P-256' };
const day = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);
const publicJwk = (jwk) => ({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y });
const secondsOf = (now) => {
  if (Object.prototype.toString.call(now) !== '[object Date]' || Number.isNaN(now.getTime())) throw new TypeError('now is a Date that holds a time');
  return Math.floor(now.getTime() / 1000);
};

/** A compact JWS (ES256) over a header and a payload, signed with a private key. */
async function signJws(header, payload, privateKey, subtle) {
  const input = `${part(header)}.${part(payload)}`;
  return `${input}.${b64u(new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, enc.encode(input))))}`;
}
const sha256 = async (subtle, text) => new Uint8Array(await subtle.digest('SHA-256', typeof text === 'string' ? enc.encode(text) : text));

/** The Business Key of the made-up business, as its issuer gives it: with every disclosure, and no KB-JWT. */
async function issueKey({ sealKey, sealDer, holderJwk, iat, exp, random, subtle }) {
  const BY = { by: TEST_ISSUER_ID };
  const evidence = (type) => ({ type: `https://openbusinesstrust.eu/evidence/${type}/v0`, ...BY, proof_digest: `blinded-sha256:${b64u(random(32))}` });
  const entry = (source, type) => ({ as_of: day(iat), source, evidence: evidence(type) });
  // A hidden member and its entry of `checked` are two disclosures: a holder shows both, or neither (Part 1 6.2-04).
  const disclosures = []; const digests = { business: [], checked: [] };
  const hide = async (group, name, value) => {
    const d = part([b64u(random(16)), name, value]);
    disclosures.push(d);
    digests[group].push(b64u(await sha256(subtle, d)));
  };
  for (const [name, source, type] of [['name', 'PT-AT', 'tax-portal-login'], ['tax_id', 'PT-AT', 'tax-portal-login'], ['vat_id', 'VIES', 'vies']]) {
    await hide('business', name, TEST_BUSINESS[name]);
    await hide('checked', `business.${name}`, entry(source, type));
  }
  // The count of digests is the same in every key, so it shows nothing that a holder hid (Part 1 6.2-02): 7, 4 and 9.
  const filled = (real, n) => [...real, ...Array.from({ length: n - real.length }, () => b64u(random(32)))].sort();
  const claims = {
    iss: TEST_ISSUER, iss_reg_id: TEST_ISSUER_ID, vct: KEY_VCT, 'vct#integrity': `sha256-${Buffer.from(await sha256(subtle, TYPE_METADATA)).toString('base64')}`,
    iat, nbf: iat, exp, cnf: { jwk: holderJwk },
    status: { status_list: { idx: TEST_KEY_STATUS_IDX, uri: TEST_KEY_STATUS_URI } },
    // A decimal text of 63 random bits, with no zero first (Part 1 5.2-07).
    rev_id: ((BigInt(`0x${Buffer.from(random(8)).toString('hex')}`) >> 1n) | (1n << 62n)).toString(),
    business: { country: TEST_BUSINESS.country, legal_form: TEST_BUSINESS.legal_form, _sd: filled(digests.business, 7) },
    facts: { vat_number_valid: true, activity_registered_at_least_years: 3, tax_portal_access_proven: true, _sd: filled([], 4) },
    checked: {
      'business.country': entry('PT-AT', 'tax-portal-login'), 'business.legal_form': entry('PT-AT', 'tax-portal-login'),
      'facts.vat_number_valid': entry('VIES', 'vies'), 'facts.activity_registered_at_least_years': entry('PT-AT', 'tax-register'),
      'facts.tax_portal_access_proven': entry('PT-AT', 'tax-portal-login'), _sd: filled(digests.checked, 9),
    },
    _sd_alg: 'sha-256',
  };
  const jwt = await signJws({ typ: 'dc+sd-jwt', alg: 'ES256', x5c: [Buffer.from(sealDer).toString('base64')], iat }, claims, sealKey, subtle);
  return `${[jwt, ...disclosures].join('~')}~`;
}

/** The name of a Business Key or of a permit: over the header and the payload of its signed JWT (Part 1 6.4-01, Part 2 6.4-01). */
const nameOf = async (prefix, compact, subtle) => { const jwt = compact.split('~')[0]; return `${prefix}${b64u(await sha256(subtle, jwt.slice(0, jwt.lastIndexOf('.'))))}`; };
const iso = (seconds) => `${new Date(seconds * 1000).toISOString().slice(0, 19)}Z`;

/**
 * The Agent Permit of the test business for its test agent, as the business signs it with its holder key (Part 2
 * clause 7.2): with its one disclosure (the tax id), and no KB-JWT. The agent may act until the end of the day before
 * the world ends.
 */
async function signPermit({ holderKey, agentJwk, keyDigest, iat, exp, random, subtle }) {
  const admExp = Math.floor(exp / 86400) * 86400 - 1; // 23:59:59 of the day before the day on which the world ends
  const taxId = part([b64u(random(16)), 'tax_id', TEST_BUSINESS.tax_id]);
  const claims = {
    vct: PERMIT_VCT, 'vct#integrity': `sha256-${Buffer.from(await sha256(subtle, PERMIT_TYPE_METADATA)).toString('base64')}`,
    iat, nbf: iat, exp, adm_nbf: iat, adm_exp: admExp, cnf: { jwk: agentJwk },
    status: { status_list: { idx: TEST_PERMIT_STATUS_IDX, uri: TEST_PERMIT_STATUS_URI } },
    rev_id: ((BigInt(`0x${Buffer.from(random(8)).toString('hex')}`) >> 1n) | (1n << 62n)).toString(),
    agent: { app: 'app_test', client_id: 'cl_TestAgent01' },
    subAttrs: [{ sub_id: keyDigest, attrs: { country: TEST_BUSINESS.country, legal_form: TEST_BUSINESS.legal_form, _sd: [b64u(await sha256(subtle, taxId)), b64u(random(32)), b64u(random(32))].sort() } }],
    acts: [...TEST_PERMIT_ACTS],
    ts12: { start_date: day(iat), end_date: day(admExp), reference_number: 'obt-p-TEST01', purpose: 'A TEST permit of a test world (not real)' },
    approval: { how: 'holder_key', time: iso(iat - 60) },
    _sd_alg: 'sha-256',
  };
  return `${await signJws({ typ: 'dc+sd-jwt', alg: 'ES256' }, claims, holderKey, subtle)}~${taxId}~`;
}

/** Is `folder` a place for a new world: not there, or there and empty. A folder with files that this kit did not write is not touched. */
function placeFault(folder) {
  if (typeof folder !== 'string' || folder === '') return 'the folder of a world is a path';
  if (!fs.existsSync(folder)) return null;
  if (!fs.statSync(folder).isDirectory()) return `${folder} is no folder`;
  return fs.readdirSync(folder).length === 0 ? null : `${folder} holds files already: a world is made in a folder of its own`;
}

/**
 * Makes a test world in `folder` (not there yet, or empty). It writes the `.gitignore` first.
 *   now      the start of the world (default: the clock). It lives WORLD_DAYS from then.
 *   random   (n) => n random bytes (default: the platform's secure source)
 * It answers what loadWorld gives.
 */
export async function makeWorld(folder, { now = new Date(), random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n)), subtle = globalThis.crypto.subtle } = {}) {
  const fault = placeFault(folder);
  if (fault !== null) throw new RangeError(fault);
  const start = secondsOf(now); const end = start + WORLD_DAYS * 86400;
  fs.mkdirSync(folder, { recursive: true });
  // First: nothing of a world is ever committed by accident.
  fs.writeFileSync(path.join(folder, '.gitignore'), '*\n');
  const pair = () => subtle.generateKey(P256, true, ['sign', 'verify']);
  const [authority, seal, holder, agent] = [await pair(), await pair(), await pair(), await pair()];
  const serial = () => { const b = random(16); b[0] = (b[0] & 0x7f) | 0x01; return b; };
  const dates = { notBefore: new Date(start * 1000), notAfter: new Date(end * 1000) };
  const authorityDer = await certificate({ subject: AUTHORITY_NAME, issuer: AUTHORITY_NAME, publicKey: authority.publicKey, signerKey: authority.privateKey, serial: serial(), ...dates, ca: true, subtle });
  const sealDer = await certificate({ subject: SEAL_NAME, issuer: AUTHORITY_NAME, publicKey: seal.publicKey, signerKey: authority.privateKey, serial: serial(), ...dates, ca: false,
    seal: { uri: TEST_ISSUER, crlUri: TEST_CRL_URI, policy: TEST_SEAL_POLICY }, subtle });
  const crlDer = await emptyCrl({ issuer: AUTHORITY_NAME, signerKey: authority.privateKey, number: 1, thisUpdate: dates.notBefore, nextUpdate: dates.notAfter, subtle });
  const holderJwk = await subtle.exportKey('jwk', holder.privateKey);
  const key = await issueKey({ sealKey: seal.privateKey, sealDer, holderJwk: publicJwk(holderJwk), iat: start, exp: end, random, subtle });
  const agentJwk = await subtle.exportKey('jwk', agent.privateKey);
  const permit = await signPermit({ holderKey: holder.privateKey, agentJwk: publicJwk(agentJwk), keyDigest: await nameOf('obt-key:sha256:', key, subtle), iat: start, exp: end, random, subtle });
  const write = (name, data) => fs.writeFileSync(path.join(folder, name), data);
  const privateFile = (what, jwk) => `${JSON.stringify({ TEST_ONLY: `The private key of ${what} of a TEST world. It is not real, and it is worth nothing outside this folder. Never commit it.`, jwk }, null, 1)}\n`;
  write(WORLD_FILES.authority, authorityDer); write(WORLD_FILES.seal, sealDer); write(WORLD_FILES.crl, crlDer); write(WORLD_FILES.key, key);
  write(WORLD_FILES.authorityKey, privateFile('the test authority', await subtle.exportKey('jwk', authority.privateKey)));
  write(WORLD_FILES.sealKey, privateFile('the test issuer\'s seal', await subtle.exportKey('jwk', seal.privateKey)));
  write(WORLD_FILES.holderKey, privateFile('the holder of the test Business Key', holderJwk));
  write(WORLD_FILES.permit, permit);
  write(WORLD_FILES.agentKey, privateFile('the test agent (the key of its Agent Permit)', agentJwk));
  write(WORLD_FILES.world, `${JSON.stringify({
    format: WORLD_FORMAT,
    TEST_ONLY: 'A TEST world of the OBT test kit. Nothing in it is real: the authority, the issuer, the business and its Business Key are made up, and the authority is on no issuer list.',
    made: new Date(start * 1000).toISOString(), ends: new Date(end * 1000).toISOString(),
    issuer: TEST_ISSUER, issuerId: TEST_ISSUER_ID, sealPolicy: TEST_SEAL_POLICY, crlUri: TEST_CRL_URI, keyStatusUri: TEST_KEY_STATUS_URI, keyStatusIdx: TEST_KEY_STATUS_IDX,
    permitStatusUri: TEST_PERMIT_STATUS_URI, permitStatusIdx: TEST_PERMIT_STATUS_IDX,
  }, null, 1)}\n`);
  return loadWorld(folder, { subtle });
}

/**
 * Reads a world from its folder. It answers:
 *   folder, made, ends (Dates), key (the Business Key as issued, with every disclosure), holderJwk (public)
 *   checkOptions({ now })           the options of the reference checker's checkKey for this world: its authority as
 *                                   the one trust anchor, its issuer and seal policy, the CRL, the type metadata, and
 *                                   a status list that the test seal signs for `now` (ten minutes of life, a ttl of
 *                                   60 seconds). The caller adds its own `checkClaims`, `audience` and `nonce`.
 *   statusList({ now, cancelled })  a status list token of the key's list for `now`; `cancelled` true: the key reads invalid
 *   presentKey({ audience, nonce, hide, now })
 *                                   the key as its holder shows it: with a fresh KB-JWT for that audience and nonce.
 *                                   `hide`: the members to keep back, of `name`, `tax_id`, `vat_id` (default: none)
 *   keyDigest, permit, permitDigest, agentJwk
 *                                   the name of the key; the Agent Permit of the test agent as the business signed it
 *                                   (with its tax id, no KB-JWT) and its name; the agent's public key
 *   permitOptions({ now })          the options of the reference checker's checkPermit: the type metadata, and a status
 *                                   list that the business's holder key signs for `now`. The caller adds `key` (the
 *                                   answer of its own check of the Business Key), `checkClaims`, the act, and for a
 *                                   permit that is shown the `audience` and the `nonce`.
 *   permitStatusList({ now, cancelled })   a status list token of the permits' list; `cancelled`: the permit reads invalid
 *   presentPermit({ audience, nonce, now })   the permit as the agent shows it: with a fresh KB-JWT of the agent's key
 *   httpCall({ method, target, audience, nonce, content, contentType, hide, withPermit, now })
 *                                   a call over HTTP that presents (Part 4): { binding, method, target, fields, content }.
 *                                   `audience`: the receiver's id (its origin); `nonce`: the nonce that the receiver
 *                                   gave. `withPermit` true: the agent calls (the proof is on the permit, signed with
 *                                   the agent's key); else the business's own software calls (the proof is on the key).
 *                                   `hide`: the members of the key to keep back.
 */
export async function loadWorld(folder, { subtle = globalThis.crypto.subtle } = {}) {
  const read = (name) => fs.readFileSync(path.join(folder, name));
  let about;
  try { about = JSON.parse(read(WORLD_FILES.world).toString('utf8')); } catch { throw new RangeError(`${folder} holds no test world (${WORLD_FILES.world})`); }
  if (about === null || typeof about !== 'object' || about.format !== WORLD_FORMAT) throw new RangeError(`${folder} holds no test world of the format ${WORLD_FORMAT}`);
  const privateOf = async (name) => subtle.importKey('jwk', JSON.parse(read(name).toString('utf8')).jwk, P256, false, ['sign']);
  const sealKey = await privateOf(WORLD_FILES.sealKey);
  const holderKey = await privateOf(WORLD_FILES.holderKey);
  const agentKey = await privateOf(WORLD_FILES.agentKey);
  const permit = read(WORLD_FILES.permit).toString('utf8');
  const agentJwk = JSON.parse(Buffer.from(permit.split('~')[0].split('.')[1], 'base64url').toString('utf8')).cnf.jwk;
  const authorityDer = new Uint8Array(read(WORLD_FILES.authority)); const sealDer = new Uint8Array(read(WORLD_FILES.seal)); const crlDer = new Uint8Array(read(WORLD_FILES.crl));
  const key = read(WORLD_FILES.key).toString('utf8');
  const [jwt, ...shown] = key.split('~').filter((x) => x !== '');
  const holderJwk = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8')).cnf.jwk;
  // Each disclosure by the member that it shows: `name`, and `business.name` for its entry of `checked`.
  const byName = new Map(shown.map((d) => [JSON.parse(Buffer.from(d, 'base64url').toString('utf8'))[1], d]));
  const HIDEABLE = ['name', 'tax_id', 'vat_id'];

  /** A status list of one bit for each of 64 entries, signed for `now`: ten minutes of life, a ttl of 60 seconds. */
  const { deflateSync } = await import('node:zlib');
  const listOf = (header, uri, idx, signer) => async ({ now = new Date(), cancelled = false } = {}) => {
    const t = secondsOf(now);
    const bits = new Uint8Array(8);
    if (cancelled) bits[idx >> 3] |= 1 << (idx & 7);
    return signJws(header, { sub: uri, iat: t - 60, exp: t + 540, ttl: 60, status_list: { bits: 1, lst: b64u(deflateSync(bits)) } }, signer, subtle);
  };
  // A permit's list is signed with the business's holder key, with no certificate (Part 2 9-03).
  const permitStatusList = listOf({ typ: 'statuslist+jwt', alg: 'ES256' }, about.permitStatusUri, about.permitStatusIdx, holderKey);
  /** The key as shown: the members that are not held back, each with its entry of `checked` (Part 1 6.2-04). No KB-JWT. */
  const keyShown = (hide) => {
    if (!Array.isArray(hide) || !hide.every((m) => HIDEABLE.includes(m)) || new Set(hide).size !== hide.length) throw new TypeError(`hide names members of ${HIDEABLE.join(', ')}, each once`);
    return `${[jwt, ...HIDEABLE.filter((m) => !hide.includes(m)).flatMap((m) => [byName.get(m), byName.get(`business.${m}`)])].join('~')}~`;
  };
  const kbOf = async (claims, signer) => signJws({ typ: 'kb+jwt', alg: 'ES256' }, claims, signer, subtle);
  // The key's list is signed with the test issuer's seal, under its certificate (Part 3 9.3-01).
  const statusList = listOf({ typ: 'statuslist+jwt', alg: 'ES256', x5c: [Buffer.from(sealDer).toString('base64')] }, about.keyStatusUri, about.keyStatusIdx, sealKey);
  return {
    folder, made: new Date(about.made), ends: new Date(about.ends), key, holderJwk,
    keyDigest: await nameOf('obt-key:sha256:', key, subtle), permit, permitDigest: await nameOf('obt-permit:sha256:', permit, subtle), agentJwk,
    permitStatusList,
    permitOptions: ({ now = new Date() } = {}) => ({ now, typeMetadata: PERMIT_TYPE_METADATA, fetchStatusList: async () => permitStatusList({ now }) }),
    async presentPermit({ audience, nonce, now = new Date() } = {}) {
      if (typeof audience !== 'string' || audience === '' || typeof nonce !== 'string' || nonce === '') throw new TypeError('presentPermit needs the audience and the nonce of the one that the permit is shown to');
      return `${permit}${await kbOf({ iat: secondsOf(now), aud: audience, nonce, sd_hash: b64u(await sha256(subtle, permit)) }, agentKey)}`;
    },
    async httpCall({ method = 'POST', target, audience, nonce, content, contentType = 'application/json', hide = [], withPermit = false, now = new Date() } = {}) {
      if (typeof target !== 'string' || !target.startsWith('/')) throw new TypeError('httpCall needs the target of the request: a path that starts with /');
      if (typeof audience !== 'string' || audience === '' || typeof nonce !== 'string' || nonce === '') throw new TypeError('httpCall needs the audience (the receiver\'s id) and the nonce that the receiver gave');
      if (content !== undefined && !(content instanceof Uint8Array)) throw new TypeError('content is the bytes of the request, or it is left out');
      // The credentials first, with no KB-JWT; then the proof over the whole call, on the permit when there is one.
      const fields = [...(content === undefined ? [] : [['Content-Type', contentType]]), ['OBT-Key', keyShown(hide)], ...(withPermit ? [['OBT-Permit', permit]] : [])];
      const call = { binding: 'http', method, target, fields, ...(content === undefined ? {} : { content }) };
      const claims = await callProofOf(call, { aud: audience, nonce, iat: secondsOf(now) }, subtle);
      fields.at(-1)[1] += await kbOf(claims, withPermit ? agentKey : holderKey);
      return call;
    },
    statusList,
    checkOptions: ({ now = new Date() } = {}) => ({
      trustAnchors: [authorityDer], trustAnchorIssuers: [[about.issuerId]], trustAnchorPolicies: [{ [about.issuerId]: [about.sealPolicy] }],
      revocationLists: [crlDer], fetchCrl: async () => crlDer,
      now, typeMetadata: TYPE_METADATA,
      fetchStatusList: async () => statusList({ now }),
    }),
    async presentKey({ audience, nonce, hide = [], now = new Date() } = {}) {
      if (typeof audience !== 'string' || audience === '' || typeof nonce !== 'string' || nonce === '') throw new TypeError('presentKey needs the audience and the nonce of the one that the key is shown to');
      const head = keyShown(hide);
      return `${head}${await kbOf({ iat: secondsOf(now), aud: audience, nonce, sd_hash: b64u(await sha256(subtle, head)) }, holderKey)}`;
    },
  };
}
