// A TEST WORLD: what a developer needs on its own machine to try a checker, a receiver or an agent with a Business Key
// whose holder key it holds, and with the steps of a deal between two test businesses. Everything in it is made up, and it says so:
//   - a test authority and a test issuer's seal under it, with "TEST" and "(not real)" in their names;
//   - every address under the reserved name `.example` (RFC 2606): no real host is named;
//   - stand-in numbers only; the seal's policy in the example arc (2.999);
//   - certificates that live 30 days: a test world ends by itself;
//   - the test authority is on NO issuer list: a checker trusts it only when it is given this world's own options.
// A world is a folder. Its first file is a `.gitignore` that holds `*`: the world holds private keys (of the test
// authority, the test seal, the two holders and the test agent), and none of them belongs in a repository. Every other file starts with
// `TEST-`. Nothing here reads or writes a network.
//
// This is NOT an issuer, and not a second reference issuer: it makes what the reference checker takes, for tests.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { certificate, emptyCrl } from './der.mjs';
import { callProofOf, checkerModule } from './checker.mjs';
import { makeMandateExport } from './mandateExport.mjs';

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
/** The second made-up business of a world: the test shop, the other side of a test deal. Its number is a stand-in too. */
export const TEST_SHOP = Object.freeze({ country: 'PT', legal_form: 'company', name: 'Test Shop (not real)', tax_id: 'PT000000001', vat_id: 'PT000000001' });
/** The place of the test shop's key in the same status list as the business's key. */
export const TEST_SHOP_KEY_STATUS_IDX = 4;
/** The files of a world. Each name starts with `TEST-`; the five with `private` hold a private key. */
export const WORLD_FILES = Object.freeze({
  world: 'TEST-world.json', authority: 'TEST-authority.der', seal: 'TEST-seal.der', crl: 'TEST-crl.der', key: 'TEST-business-key.sd-jwt',
  authorityKey: 'TEST-authority-key.private.json', sealKey: 'TEST-seal-key.private.json', holderKey: 'TEST-holder-key.private.json',
  permit: 'TEST-agent-permit.sd-jwt', agentKey: 'TEST-agent-key.private.json',
  shopKey: 'TEST-shop-business-key.sd-jwt', shopHolderKey: 'TEST-shop-holder-key.private.json',
});
/** The `typ` of a deal step of version 0 and of version 1 (Part 11 OBT-TRM-6.1-02, 6.1-06), and of the three notes. */
const STEP_TYPS = Object.freeze(['obt-step+jwt', 'obt-step-1+jwt']);
const GOT_TYP = 'obt-got+jwt'; const REFUSED_TYP = 'obt-refused+jwt'; const CANCEL_TYP = 'obt-cancel+jwt';
/**
 * The naming rule of OBT (Part 0): in a document that is a JWT, a name of OBT's own is a member of the one claim `obt`,
 * and the top level holds registered names only. A deal step has `iat` (and a standing step `status`) at the top
 * level and its other members in `obt`; a got note and a refusal note have every member in `obt`; a cancel note has
 * `iat` at the top level and `from` and `permit` in `obt`.
 */
const OBT = 'obt';
/**
 * The names that stand at the top level of a JWT, and never in `obt`: the reference checker's own two lists (its
 * module of the naming rule: the registered names and SD-JWT VC's, and the claims of an attestation that OBT uses).
 * The kit keeps no copy of them. A deal step holds two of them, `iat` and `status`. The kit checks no member, so it
 * places each name where the rule puts it: a step with another one (`exp`) is a step that a receiver refuses.
 */
const topNames = async () => {
  const { TOP_NAMES, EAA_NAMES } = await checkerModule('claim');
  if (!Array.isArray(TOP_NAMES) || !Array.isArray(EAA_NAMES)) throw new Error('the test kit and the reference checker are not of one version: the checker\'s module of the naming rule has no list of top level names');
  return [...TOP_NAMES, ...EAA_NAMES];
};
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/**
 * The members of a payload as one object: the names of its top level and the members of its `obt` (when it has one).
 * For a payload in its two levels this is what a check reads. For any other payload (`asGiven`) it is only a view: a
 * name that stands at both levels reads as the one in `obt`, and a check refuses such a payload.
 */
const membersOf = (payload) => (isObject(payload[OBT]) ? (({ [OBT]: own, ...top }) => ({ ...top, ...own }))(payload) : { ...payload });
const NO_SHOP = 'this world has no test shop: an earlier kit made it. Make a new world (make.mjs)';
const TYPE_METADATA = new Uint8Array(fs.readFileSync(fileURLToPath(new URL('./key-type-metadata.json', import.meta.url))));
const PERMIT_TYPE_METADATA = new Uint8Array(fs.readFileSync(fileURLToPath(new URL('./permit-type-metadata.json', import.meta.url))));

const enc = new TextEncoder();
const b64u = (bytes) => Buffer.from(bytes).toString('base64url');
const part = (value) => b64u(enc.encode(typeof value === 'string' ? value : JSON.stringify(value)));
const P256 = { name: 'ECDSA', namedCurve: 'P-256' };
const day = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);
const publicJwk = (jwk) => ({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y });
const secondsOf = (now, name = 'now') => {
  if (Object.prototype.toString.call(now) !== '[object Date]' || Number.isNaN(now.getTime())) throw new TypeError(`${name} is a Date that holds a time`);
  return Math.floor(now.getTime() / 1000);
};

/** A compact JWS (ES256) over a header and a payload, signed with a private key. */
async function signJws(header, payload, privateKey, subtle) {
  const input = `${part(header)}.${part(payload)}`;
  return `${input}.${b64u(new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, privateKey, enc.encode(input))))}`;
}
const sha256 = async (subtle, text) => new Uint8Array(await subtle.digest('SHA-256', typeof text === 'string' ? enc.encode(text) : text));

/** The Business Key of a made-up business, as its issuer gives it: with every disclosure, and no KB-JWT. */
async function issueKey({ sealKey, sealDer, holderJwk, iat, exp, random, subtle, business = TEST_BUSINESS, statusIdx = TEST_KEY_STATUS_IDX }) {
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
    await hide('business', name, business[name]);
    await hide('checked', `business.${name}`, entry(source, type));
  }
  // The count of digests is the same in every key, so it shows nothing that a holder hid (Part 1 6.2-02): 7, 4 and 9.
  const filled = (real, n) => [...real, ...Array.from({ length: n - real.length }, () => b64u(random(32)))].sort();
  const claims = {
    iss: TEST_ISSUER, iss_reg_id: TEST_ISSUER_ID, vct: KEY_VCT, 'vct#integrity': `sha256-${Buffer.from(await sha256(subtle, TYPE_METADATA)).toString('base64')}`,
    iat, nbf: iat, exp, cnf: { jwk: holderJwk },
    status: { status_list: { idx: statusIdx, uri: TEST_KEY_STATUS_URI } },
    // The naming rule (Part 0 clause 9.1): the key's own members are in `obt`. The digests sit one level down, in
    // `obt.business`, `obt.facts` and `obt.checked`; `obt` itself holds none.
    [OBT]: {
      // A decimal text of 63 random bits, with no zero first (Part 1 5.2-07).
      rev_id: ((BigInt(`0x${Buffer.from(random(8)).toString('hex')}`) >> 1n) | (1n << 62n)).toString(),
      business: { country: business.country, legal_form: business.legal_form, _sd: filled(digests.business, 7) },
      facts: { vat_number_valid: true, activity_registered_at_least_years: 3, tax_portal_access_proven: true, _sd: filled([], 4) },
      checked: {
        // A company's form comes from its register (BRIS), never from the tax authority (Part 7 OBT-PT-6-03).
        'business.country': entry('PT-AT', 'tax-portal-login'), 'business.legal_form': business.legal_form === 'company' ? entry('BRIS', 'business-register') : entry('PT-AT', 'tax-portal-login'),
        'facts.vat_number_valid': entry('VIES', 'vies'), 'facts.activity_registered_at_least_years': entry('PT-AT', 'tax-register'),
        'facts.tax_portal_access_proven': entry('PT-AT', 'tax-portal-login'), _sd: filled(digests.checked, 9),
      },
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
    subAttrs: [{ sub_id: keyDigest, attrs: { country: TEST_BUSINESS.country, legal_form: TEST_BUSINESS.legal_form, _sd: [b64u(await sha256(subtle, taxId)), b64u(random(32)), b64u(random(32))].sort() } }],
    // The naming rule (Part 0 clause 9.1): the names of OBT's own are members of `obt`. The registered names, SD-JWT
    // VC's, and the claims of an attestation that OBT uses (`adm_nbf`, `adm_exp`, `subAttrs`) stand at the top level.
    [OBT]: {
      rev_id: ((BigInt(`0x${Buffer.from(random(8)).toString('hex')}`) >> 1n) | (1n << 62n)).toString(),
      agent: { app: 'app_test', client_id: 'cl_TestAgent01' },
      acts: [...TEST_PERMIT_ACTS],
      ts12: { start_date: day(iat), end_date: day(admExp), reference_number: 'obt-p-TEST01', purpose: 'A TEST permit of a test world (not real)' },
      approval: { how: 'holder_key', time: iso(iat - 60) },
    },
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
 *   random   (n) => n random bytes (default: the platform's secure source): the salts, serial numbers, rev_ids and ids.
 *            The key pairs and the signatures come from WebCrypto, so the same `random` never makes the same world.
 * It answers what loadWorld gives.
 */
export async function makeWorld(folder, { now = new Date(), random = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n)), subtle = globalThis.crypto.subtle } = {}) {
  const fault = placeFault(folder);
  if (fault !== null) throw new RangeError(fault);
  const start = secondsOf(now); const end = start + WORLD_DAYS * 86400;
  // A new folder is its owner's alone (0700), as each private key file is (0600): test keys, but no reason to show them.
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  // First: nothing of a world is ever committed by accident.
  fs.writeFileSync(path.join(folder, '.gitignore'), '*\n');
  const pair = () => subtle.generateKey(P256, true, ['sign', 'verify']);
  const [authority, seal, holder, agent, shop] = [await pair(), await pair(), await pair(), await pair(), await pair()];
  const serial = () => { const b = random(16); b[0] = (b[0] & 0x7f) | 0x01; return b; };
  const dates = { notBefore: new Date(start * 1000), notAfter: new Date(end * 1000) };
  const authorityDer = await certificate({ subject: AUTHORITY_NAME, issuer: AUTHORITY_NAME, publicKey: authority.publicKey, signerKey: authority.privateKey, serial: serial(), ...dates, ca: true, subtle });
  const sealDer = await certificate({ subject: SEAL_NAME, issuer: AUTHORITY_NAME, publicKey: seal.publicKey, signerKey: authority.privateKey, serial: serial(), ...dates, ca: false,
    seal: { uri: TEST_ISSUER, crlUri: TEST_CRL_URI, policy: TEST_SEAL_POLICY }, subtle });
  const crlDer = await emptyCrl({ issuer: AUTHORITY_NAME, signerKey: authority.privateKey, number: 1, thisUpdate: dates.notBefore, nextUpdate: dates.notAfter, subtle });
  const holderJwk = await subtle.exportKey('jwk', holder.privateKey);
  const key = await issueKey({ sealKey: seal.privateKey, sealDer, holderJwk: publicJwk(holderJwk), iat: start, exp: end, random, subtle });
  const shopJwk = await subtle.exportKey('jwk', shop.privateKey);
  const shopKey = await issueKey({ sealKey: seal.privateKey, sealDer, holderJwk: publicJwk(shopJwk), iat: start, exp: end, random, subtle, business: TEST_SHOP, statusIdx: TEST_SHOP_KEY_STATUS_IDX });
  const agentJwk = await subtle.exportKey('jwk', agent.privateKey);
  const permit = await signPermit({ holderKey: holder.privateKey, agentJwk: publicJwk(agentJwk), keyDigest: await nameOf('obt-key:sha256:', key, subtle), iat: start, exp: end, random, subtle });
  const write = (name, data) => fs.writeFileSync(path.join(folder, name), data);
  const privateFile = (what, jwk) => `${JSON.stringify({ TEST_ONLY: `The private key of ${what} of a TEST world. It is not real, and it is worth nothing outside this folder. Never commit it.`, jwk }, null, 1)}\n`;
  const writePrivate = (name, data) => fs.writeFileSync(path.join(folder, name), data, { mode: 0o600 });
  write(WORLD_FILES.authority, authorityDer); write(WORLD_FILES.seal, sealDer); write(WORLD_FILES.crl, crlDer); write(WORLD_FILES.key, key);
  writePrivate(WORLD_FILES.authorityKey, privateFile('the test authority', await subtle.exportKey('jwk', authority.privateKey)));
  writePrivate(WORLD_FILES.sealKey, privateFile('the test issuer\'s seal', await subtle.exportKey('jwk', seal.privateKey)));
  writePrivate(WORLD_FILES.holderKey, privateFile('the holder of the test Business Key', holderJwk));
  write(WORLD_FILES.permit, permit);
  writePrivate(WORLD_FILES.agentKey, privateFile('the test agent (the key of its Agent Permit)', agentJwk));
  write(WORLD_FILES.shopKey, shopKey);
  writePrivate(WORLD_FILES.shopHolderKey, privateFile('the holder of the test shop\'s Business Key', shopJwk));
  write(WORLD_FILES.world, `${JSON.stringify({
    format: WORLD_FORMAT,
    TEST_ONLY: 'A TEST world of the OBT test kit. Nothing in it is real: the authority, the issuer, the two businesses and their Business Keys are made up, and the authority is on no issuer list.',
    made: new Date(start * 1000).toISOString(), ends: new Date(end * 1000).toISOString(),
    issuer: TEST_ISSUER, issuerId: TEST_ISSUER_ID, sealPolicy: TEST_SEAL_POLICY, crlUri: TEST_CRL_URI, keyStatusUri: TEST_KEY_STATUS_URI, keyStatusIdx: TEST_KEY_STATUS_IDX,
    permitStatusUri: TEST_PERMIT_STATUS_URI, permitStatusIdx: TEST_PERMIT_STATUS_IDX, shopKeyStatusIdx: TEST_SHOP_KEY_STATUS_IDX,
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
 *   statusList({ now, cancelled, shopCancelled })
 *                                   a status list token of the keys' list for `now`; `cancelled` true: the key reads
 *                                   invalid; `shopCancelled` true: the test shop's key does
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
 *   httpCall({ method, target, audience, nonce, content, contentType, hide, withPermit, steps, now })
 *                                   a call over HTTP that presents (Part 4): { binding, method, target, fields, content }.
 *                                   `audience`: the receiver's id (its origin); `nonce`: the nonce that the receiver
 *                                   gave. `withPermit` true: the agent calls (the proof is on the permit, signed with
 *                                   the agent's key); else the business's own software calls (the proof is on the key).
 *                                   `hide`: the members of the key to keep back. `steps`: the deal steps that the
 *                                   call carries, each in its compact form (the field `OBT-Step`, Part 4 5.1-01).
 *   shop                            the test shop, the other side of a test deal: { key, keyDigest, holderJwk,
 *                                   presentKey({ audience, nonce, hide, now }), statusList({ now, cancelled }),
 *                                   httpCall({ ... }) }. Its key is under the same test issuer, so `checkOptions`
 *                                   checks it too. Its `httpCall` is a call FROM the shop (it has no agent: no
 *                                   `withPermit`). null in a world that an earlier kit made.
 *   signStep(members, { by, version, asGiven })
 *                                   a deal step (Part 11): { compact, digest, payload, members }. `members`: the
 *                                   step's members as ONE object; the kit puts them in their two levels (`iat` and
 *                                   `status` at the top level, the others in `obt`). `payload`: the payload as
 *                                   signed; `members`: the same as one object. `by`: who signs: `business` (default),
 *                                   `shop`, or `agent` (the step then names the test permit). `version`: 0 (default)
 *                                   or 1. The kit checks no member. `asGiven` true: the object is signed as it is.
 *   deal({ now, version, amount, currency, withAgent })
 *                                   one small deal with made-up terms: { deal, request, quote, accept, texts }. The
 *                                   business (or its agent) asks two minutes before `now`, the shop quotes one minute
 *                                   before `now` (open for 7 days, and not past the end of the world: a step ends
 *                                   before its key), the business accepts at `now`. `now` is in the life of the
 *                                   world (else a RangeError that says so), and no step is dated before its start.
 *                                   `texts`: the two terms documents, as texts.
 *   gotNote(step, { by, at })       the got note of the step's receiver (Part 11 clause 7.1), in its compact form.
 *                                   For a cancel note: the got note of the one that took it (`by`, default the shop).
 *   refusalNote(step, code, { by, at })   its refusal note with that code (clause 7.2)
 *   cancelNote({ now, by })         the business's cancel note for the test permit (Part 2 clause 9.1; version 1,
 *                                   draft): { compact, digest }
 *   mandateExport({ now, unapproved })
 *                                   a TEST mandate export (Part 2 clause 11.3), for a developer of an audit tool:
 *                                   { export, signerOf, shopSigner, mandate, approver, steps, texts, answers }. See
 *                                   mandateExport.mjs. `export`: one object that the reference replay reads;
 *                                   `signerOf`: the reader's hook for the shop's key (`shopSigner`: that key as
 *                                   data). `unapproved` true: the large accept has no approval of the owner, and a
 *                                   replay says `breach`. It writes no file.
 */
export async function loadWorld(folder, { subtle = globalThis.crypto.subtle } = {}) {
  const read = (name) => fs.readFileSync(path.join(folder, name));
  let about;
  try { about = JSON.parse(read(WORLD_FILES.world).toString('utf8')); } catch { throw new RangeError(`${folder} holds no test world (${WORLD_FILES.world})`); }
  if (about === null || typeof about !== 'object' || about.format !== WORLD_FORMAT) throw new RangeError(`${folder} holds no test world of the format ${WORLD_FORMAT}`);
  // A world of an earlier kit holds a Business Key in the form of before the naming rule (OBT Part 0 clause 9.1). The
  // reference checker refuses that key, so each test with that world fails for a reason that is not the test's.
  let keyAsSigned;
  try { keyAsSigned = JSON.parse(Buffer.from(read(WORLD_FILES.key).toString('utf8').split('~')[0].split('.')[1], 'base64url').toString('utf8')); } catch { throw new RangeError(`${folder} holds no Business Key that can be read (${WORLD_FILES.key}): the world is not whole. Make a new world`); }
  if (keyAsSigned === null || typeof keyAsSigned !== 'object' || keyAsSigned[OBT] === null || typeof keyAsSigned[OBT] !== 'object') {
    throw new RangeError(`${folder} holds a test world of an earlier test kit: its Business Key does not have its own members in \`obt\` (the naming rule). Make a new world`);
  }
  const privateOf = async (name) => subtle.importKey('jwk', JSON.parse(read(name).toString('utf8')).jwk, P256, false, ['sign']);
  const sealKey = await privateOf(WORLD_FILES.sealKey);
  const holderKey = await privateOf(WORLD_FILES.holderKey);
  const agentKey = await privateOf(WORLD_FILES.agentKey);
  // The test shop: in each world of this kit. A folder with neither of its two files still loads, with no shop.
  const shopFiles = [WORLD_FILES.shopKey, WORLD_FILES.shopHolderKey].filter((name) => fs.existsSync(path.join(folder, name)));
  if (shopFiles.length === 1) throw new RangeError(`${folder} holds ${shopFiles[0]} and not the other file of the test shop: the world is not whole. Make a new world`);
  const hasShop = shopFiles.length === 2;
  /** The first second of the world, and its end: its keys are in force from the one to the other. A test deal is made between them, and no step of it is open after the end. */
  const madeAt = Math.floor(new Date(about.made).getTime() / 1000);
  const endsAt = Math.floor(new Date(about.ends).getTime() / 1000);
  const shopHolderKey = hasShop ? await privateOf(WORLD_FILES.shopHolderKey) : null;
  const shopIdx = Number.isSafeInteger(about.shopKeyStatusIdx) ? about.shopKeyStatusIdx : TEST_SHOP_KEY_STATUS_IDX;
  const permit = read(WORLD_FILES.permit).toString('utf8');
  const agentJwk = JSON.parse(Buffer.from(permit.split('~')[0].split('.')[1], 'base64url').toString('utf8')).cnf.jwk;
  const authorityDer = new Uint8Array(read(WORLD_FILES.authority)); const sealDer = new Uint8Array(read(WORLD_FILES.seal)); const crlDer = new Uint8Array(read(WORLD_FILES.crl));
  const HIDEABLE = ['name', 'tax_id', 'vat_id'];
  const kbOf = async (claims, signer) => signJws({ typ: 'kb+jwt', alg: 'ES256' }, claims, signer, subtle);
  /** A Business Key of the world as its holder holds it: the key as issued, its name, and how the holder shows it. */
  const holderOf = async (issued, signer) => {
    const [jwt, ...shown] = issued.split('~').filter((x) => x !== '');
    // Each disclosure by the member that it shows: `name`, and `business.name` for its entry of `checked`.
    const byName = new Map(shown.map((d) => [JSON.parse(Buffer.from(d, 'base64url').toString('utf8'))[1], d]));
    /** The key as shown: the members that are not held back, each with its entry of `checked` (Part 1 6.2-04). No KB-JWT. */
    const keyShown = (hide) => {
      if (!Array.isArray(hide) || !hide.every((m) => HIDEABLE.includes(m)) || new Set(hide).size !== hide.length) throw new TypeError(`hide names members of ${HIDEABLE.join(', ')}, each once`);
      return `${[jwt, ...HIDEABLE.filter((m) => !hide.includes(m)).flatMap((m) => [byName.get(m), byName.get(`business.${m}`)])].join('~')}~`;
    };
    return {
      key: issued, holderJwk: JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8')).cnf.jwk, keyDigest: await nameOf('obt-key:sha256:', issued, subtle), keyShown,
      async presentKey({ audience, nonce, hide = [], now = new Date() } = {}) {
        if (typeof audience !== 'string' || audience === '' || typeof nonce !== 'string' || nonce === '') throw new TypeError('presentKey needs the audience and the nonce of the one that the key is shown to');
        const head = keyShown(hide);
        return `${head}${await kbOf({ iat: secondsOf(now), aud: audience, nonce, sd_hash: b64u(await sha256(subtle, head)) }, signer)}`;
      },
    };
  };
  const business = await holderOf(read(WORLD_FILES.key).toString('utf8'), holderKey);
  const shop = hasShop ? await holderOf(read(WORLD_FILES.shopKey).toString('utf8'), shopHolderKey) : null;
  const { key, holderJwk } = business;
  const permitDigest = await nameOf('obt-permit:sha256:', permit, subtle);

  /** A status list of one bit for each of 64 entries, signed for `now`: ten minutes of life, a ttl of 60 seconds. `set`: the entries that read invalid. */
  const { deflateSync } = await import('node:zlib');
  const listOf = (header, uri, signer) => async (now, set) => {
    const t = secondsOf(now);
    const bits = new Uint8Array(8);
    for (const idx of set) bits[idx >> 3] |= 1 << (idx & 7);
    return signJws(header, { sub: uri, iat: t - 60, exp: t + 540, ttl: 60, status_list: { bits: 1, lst: b64u(deflateSync(bits)) } }, signer, subtle);
  };
  // A permit's list is signed with the business's holder key, with no certificate (Part 2 9-03).
  const permitList = listOf({ typ: 'statuslist+jwt', alg: 'ES256' }, about.permitStatusUri, holderKey);
  const permitStatusList = async ({ now = new Date(), cancelled = false } = {}) => permitList(now, cancelled ? [about.permitStatusIdx] : []);
  // The keys' list is signed with the test issuer's seal, under its certificate (Part 3 9.3-01). Both test keys are on it.
  const keyList = listOf({ typ: 'statuslist+jwt', alg: 'ES256', x5c: [Buffer.from(sealDer).toString('base64')] }, about.keyStatusUri, sealKey);
  const statusList = async ({ now = new Date(), cancelled = false, shopCancelled = false } = {}) => keyList(now, [...(cancelled ? [about.keyStatusIdx] : []), ...(shopCancelled ? [shopIdx] : [])]);

  // ---- the steps of a deal, and the notes (Part 11; the cancel note: Part 2 clause 9.1, version 1, draft) ----
  // Who signs: the business's holder key, the shop's holder key, or the agent's key (with the test permit).
  const signers = {
    business: { key: holderKey, digest: business.keyDigest },
    agent: { key: agentKey, digest: business.keyDigest, permit: permitDigest },
    ...(shop === null ? {} : { shop: { key: shopHolderKey, digest: shop.keyDigest } }),
  };
  const signerOf = (by) => {
    if (by === 'shop' && shop === null) throw new RangeError(NO_SHOP);
    if (typeof by !== 'string' || !Object.hasOwn(signers, by)) throw new TypeError('`by` names who signs: business, shop or agent');
    return signers[by];
  };
  /** The name of a step or a note: over its header and its payload as sent (Part 11 OBT-TRM-6.2-01). */
  const digestOf = async (compact) => `sha256:${b64u(await sha256(subtle, compact.slice(0, compact.lastIndexOf('.'))))}`;
  /**
   * A step or a note that a caller gives: its compact form, or what signStep or cancelNote answered. Its header and
   * payload, read. `members`: its members as one object (so `members.from` is who it is from, by its own word).
   */
  const given = (step) => {
    const compact = typeof step === 'string' ? step : step !== null && typeof step === 'object' ? step.compact : undefined;
    try {
      const parts = compact.split('.');
      if (parts.length !== 3) throw new Error('parts');
      const [header, payload] = [0, 1].map((i) => JSON.parse(Buffer.from(parts[i], 'base64url').toString('utf8')));
      if (header === null || typeof header !== 'object' || payload === null || typeof payload !== 'object') throw new Error('objects');
      return { compact, header, payload, members: membersOf(payload) };
    } catch { throw new TypeError('a step or a note is given in its compact form, or as what signStep or cancelNote answered'); }
  };
  const signStep = async (members, { by = 'business', version = 0, asGiven = false } = {}) => {
    if (!isObject(members)) throw new TypeError('signStep signs the members of a step: an object');
    if (version !== 0 && version !== 1) throw new TypeError('version is 0 or 1');
    if (typeof asGiven !== 'boolean') throw new TypeError('asGiven is true or false');
    const signer = signerOf(by);
    let body;
    if (asGiven) body = members; // the payload as the caller wrote it, for a step that is not in its two levels
    else {
      if (Object.hasOwn(members, OBT)) throw new TypeError('signStep takes the members of a step as one object, and puts them in their two levels: give no `obt` (or asGiven: true, to sign a payload as it is)');
      // A step that a permit's key signs names that permit (Part 11 OBT-TRM-9-04): the kit adds the test permit for the agent.
      const all = signer.permit !== undefined && members.permit === undefined ? { ...members, permit: signer.permit } : members;
      // The two levels: each registered name at the top level, every other member in `obt`. Built from entries, so a
      // member with any name (`__proto__` too) is a member, and sets nothing.
      const entries = Object.entries(all);
      const atTop = await topNames();
      body = { ...Object.fromEntries(entries.filter(([name]) => atTop.includes(name))), [OBT]: Object.fromEntries(entries.filter(([name]) => !atTop.includes(name))) };
    }
    const compact = await signJws({ alg: 'ES256', typ: STEP_TYPS[version] }, body, signer.key, subtle);
    // The payload as signed, read back from the step (so it is no object of the caller's), and its members as one object.
    const payload = JSON.parse(Buffer.from(compact.split('.')[1], 'base64url').toString('utf8'));
    return { compact, digest: await digestOf(compact), payload, members: membersOf(payload) };
  };
  /** A got note or a refusal note of `by` for a step: `member` is `got` or `refused`. For a cancel note, the got note names it in `note`. */
  const noteOf = async (typ, member, step, more, { by, at = new Date() } = {}) => {
    const { compact, header, members: named } = given(step);
    const forCancel = header.typ === CANCEL_TYP;
    if (forCancel && member !== 'got') throw new TypeError('a cancel note gets a got note, and no refusal note');
    // The note is from the one that the step was sent to. A cancel note names no receiver: the shop, unless `by` says another.
    const who = by ?? (forCancel ? 'shop' : shop !== null && named.to === shop.keyDigest ? 'shop' : named.to === business.keyDigest ? 'business' : null);
    if (who === null) throw new TypeError('the step is to a business that is not of this world: name who signs the note with `by`');
    const signer = signerOf(who);
    const own = { [forCancel ? 'note' : member]: await digestOf(compact), ...more, at: secondsOf(at, 'at'), from: signer.digest, to: named.from, ...(signer.permit === undefined ? {} : { permit: signer.permit }) };
    // Every member of the note is OBT's own: it is in `obt`.
    return signJws({ alg: 'ES256', typ }, { [OBT]: own }, signer.key, subtle);
  };
  /** A call over HTTP that presents (Part 4), from one of the two businesses. `agent`: its test agent ({ permit, key }), or null. */
  const httpCallOf = (holder, ownKey, agent) => async ({ method = 'POST', target, audience, nonce, content, contentType = 'application/json', hide = [], withPermit = false, steps, now = new Date() } = {}) => {
    if (typeof target !== 'string' || !target.startsWith('/')) throw new TypeError('httpCall needs the target of the request: a path that starts with /');
    if (withPermit && agent === null) throw new TypeError('the test shop has no agent: its own software calls (withPermit is for the first business)');
    if (typeof audience !== 'string' || audience === '' || typeof nonce !== 'string' || nonce === '') throw new TypeError('httpCall needs the audience (the receiver\'s id) and the nonce that the receiver gave');
    if (content !== undefined && !(content instanceof Uint8Array)) throw new TypeError('content is the bytes of the request, or it is left out');
    if (steps !== undefined && (!Array.isArray(steps) || steps.length === 0 || !steps.every((x) => typeof x === 'string' && x !== ''))) throw new TypeError('steps is a list of deal steps, each in its compact form, or it is left out');
    // The steps of the call, then the credentials with no KB-JWT; then the proof over the whole call, on the permit when there is one.
    const fields = [...(content === undefined ? [] : [['Content-Type', contentType]]), ...(steps === undefined ? [] : [['OBT-Step', steps.join(',')]]), ['OBT-Key', holder.keyShown(hide)], ...(withPermit ? [['OBT-Permit', agent.permit]] : [])];
    const call = { binding: 'http', method, target, fields, ...(content === undefined ? {} : { content }) };
    const claims = await callProofOf(call, { aud: audience, nonce, iat: secondsOf(now) }, subtle);
    fields.at(-1)[1] += await kbOf(claims, withPermit ? agent.key : ownKey);
    return call;
  };
  return {
    folder, made: new Date(about.made), ends: new Date(about.ends), key, holderJwk,
    keyDigest: business.keyDigest, permit, permitDigest, agentJwk,
    shop: shop === null ? null : { key: shop.key, keyDigest: shop.keyDigest, holderJwk: shop.holderJwk, presentKey: shop.presentKey, statusList: async ({ now = new Date(), cancelled = false } = {}) => statusList({ now, shopCancelled: cancelled }), httpCall: httpCallOf(shop, shopHolderKey, null) },
    signStep,
    async deal({ now = new Date(), version = 0, amount = '120.00', currency = 'EUR', withAgent = false } = {}) {
      if (shop === null) throw new RangeError(NO_SHOP);
      const t = secondsOf(now);
      // A deal is made in the life of the world: its keys sign nothing before the world starts, and they have ended at its end.
      if (t < madeAt) throw new RangeError(`this world starts on ${String(about.made).slice(0, 10)}: \`now\` is before it`);
      if (t >= endsAt) throw new RangeError(`this world ended on ${String(about.ends).slice(0, 10)}: make a new one`);
      // The request two minutes before `now` and the quote one minute before `now`, and neither before the world's start.
      const requestAt = Math.max(t - 120, madeAt); const quoteAt = Math.max(t - 60, madeAt);
      const by = withAgent ? 'agent' : 'business';
      const dealId = b64u(globalThis.crypto.getRandomValues(new Uint8Array(16)));
      // Two made-up terms documents in plain text. A step names its document by the digest of its bytes.
      const texts = { request: 'A TEST request of an OBT test world (not real): 10 test widgets.\n', quote: 'A TEST quote of an OBT test world (not real): 10 test widgets, at the price that the step states.\n' };
      const termsOf = async (text) => ({ digest: `sha256:${b64u(await sha256(subtle, text))}`, media_type: 'text/plain' });
      const request = await signStep({ kind: 'request', deal: dealId, from: business.keyDigest, to: shop.keyDigest, terms: await termsOf(texts.request), terms_form: 'obt-text-1', iat: requestAt }, { by, version });
      const quote = await signStep({ kind: 'quote', deal: dealId, answers: request.digest, from: shop.keyDigest, to: business.keyDigest, terms: await termsOf(texts.quote), terms_form: 'obt-text-1', amount, currency, payment_days: 30, payment_methods: [{ means: 'bank_transfer' }], governing_law: 'PT', until: Math.min(quoteAt + 7 * 86400, endsAt), iat: quoteAt }, { by: 'shop', version });
      const accept = await signStep({ kind: 'accept', deal: dealId, answers: quote.digest, from: business.keyDigest, to: shop.keyDigest, iat: t }, { by, version });
      return { deal: dealId, request, quote, accept, texts };
    },
    gotNote: (step, o) => noteOf(GOT_TYP, 'got', step, {}, o),
    async refusalNote(step, code, o) {
      if (typeof code !== 'string' || code === '') throw new TypeError('refusalNote needs the code that the step was refused for');
      return noteOf(REFUSED_TYP, 'refused', step, { code }, o);
    },
    async mandateExport(options = {}) {
      if (options === null || typeof options !== 'object') throw new TypeError('mandateExport takes its options as an object: { now, unapproved }');
      const { now = new Date(), unapproved = false } = options;
      if (shop === null) throw new RangeError(NO_SHOP);
      if (typeof unapproved !== 'boolean') throw new TypeError('unapproved is true or false');
      const t = secondsOf(now);
      // As a deal: in the life of the world.
      if (t < madeAt) throw new RangeError(`this world starts on ${String(about.made).slice(0, 10)}: \`now\` is before it`);
      if (t >= endsAt) throw new RangeError(`this world ended on ${String(about.ends).slice(0, 10)}: make a new one`);
      return makeMandateExport({ keyDigest: business.keyDigest, shop: { keyDigest: shop.keyDigest, holderJwk: shop.holderJwk }, madeAt, endsAt, signStep, gotNote: (step, o) => noteOf(GOT_TYP, 'got', step, {}, o) },
        { t, unapproved, random: (n) => globalThis.crypto.getRandomValues(new Uint8Array(n)), subtle });
    },
    async cancelNote({ now = new Date(), by = 'business' } = {}) {
      // `iat` is a registered name: the top level. `from` and `permit` are OBT's own: in `obt`. The `typ` names the note.
      const compact = await signJws({ alg: 'ES256', typ: CANCEL_TYP }, { iat: secondsOf(now), [OBT]: { from: business.keyDigest, permit: permitDigest } }, signerOf(by).key, subtle);
      return { compact, digest: await digestOf(compact) };
    },
    permitStatusList,
    permitOptions: ({ now = new Date() } = {}) => ({ now, typeMetadata: PERMIT_TYPE_METADATA, fetchStatusList: async () => permitStatusList({ now }) }),
    async presentPermit({ audience, nonce, now = new Date() } = {}) {
      if (typeof audience !== 'string' || audience === '' || typeof nonce !== 'string' || nonce === '') throw new TypeError('presentPermit needs the audience and the nonce of the one that the permit is shown to');
      return `${permit}${await kbOf({ iat: secondsOf(now), aud: audience, nonce, sd_hash: b64u(await sha256(subtle, permit)) }, agentKey)}`;
    },
    httpCall: httpCallOf(business, holderKey, { permit, key: agentKey }),
    statusList,
    checkOptions: ({ now = new Date() } = {}) => ({
      trustAnchors: [authorityDer], trustAnchorIssuers: [[about.issuerId]], trustAnchorPolicies: [{ [about.issuerId]: [about.sealPolicy] }],
      revocationLists: [crlDer], fetchCrl: async () => crlDer,
      now, typeMetadata: TYPE_METADATA,
      fetchStatusList: async () => statusList({ now }),
    }),
    presentKey: business.presentKey,
  };
}
