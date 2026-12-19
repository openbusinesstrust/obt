#!/usr/bin/env node
/**
 * Makes the page of the OBT examples (`spec/obt-examples.md`) and, beside each signed file of `spec/examples-v0/`, its
 * decoded twin (`<name>.json`) and the checker's answers (`check-*.json`). The signed files are the one source: the
 * code of a reference issuer, which is not in this repository, signed them, and this maker reads them and writes the
 * rest. Every fact the page states (a price, a number, a date) is read from them.
 *
 *   node site/build/make-examples-page.mjs            writes the twins, the answers and the page
 *   node site/build/make-examples-page.mjs --check    writes nothing; exit 1 when one of them is not what the files give
 *
 * A twin is the file as a person reads it: a JWS or an SD-JWT as its header, its payload and its disclosures; a
 * certificate, a revocation list or a time stamp as the reference checker reads it. A twin is never what a checker
 * checks: it checks the signed file. The answers are those of the reference checker (packages/obt-checker), with the
 * options that `examples-v0/check-options.json` names, at its time. A file of the folder is a twin, an answer, the
 * options, or a file the options name: any other is refused.
 *
 * No install is needed: the checker and its rules are plain modules of the repository.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SPEC_DIR = path.resolve(HERE, '../../spec');
export const EXAMPLES = 'examples-v0';
export const PAGE = 'obt-examples.md';
/** The zip of every file of the folder, as the site serves it (specSite.ts makes it). */
export const ZIP_NAME = 'obt-examples-v0.zip';
const ORIGIN = 'https://openbusinesstrust.eu';
const OPTIONS = 'check-options.json';
/** The reference checker: the nearest packages/obt-checker above this file. */
const CHECKER = (() => {
  for (let at = HERE; ; at = path.dirname(at)) {
    if (fs.existsSync(path.join(at, 'packages/obt-checker/package.json'))) return path.join(at, 'packages/obt-checker');
    if (path.dirname(at) === at) throw new Error(`no packages/obt-checker above ${HERE}`);
  }
})();

const load = (rel) => import(pathToFileURL(path.join(CHECKER, rel)).href);

/** The signed files whose twin this maker writes, by their extension, and how each is read. */
const SIGNED = Object.freeze({ '.sd-jwt': 'sd-jwt', '.jwt': 'jws', '.jws': 'jws', '.tsr': 'time-stamp' });

/** The bits of the key usage extension, by their names in RFC 5280 clause 4.2.1.3. */
const KEY_USAGE = Object.freeze(['digitalSignature', 'contentCommitment', 'keyEncipherment', 'dataEncipherment', 'keyAgreement', 'keyCertSign', 'cRLSign', 'encipherOnly', 'decipherOnly']);
const twinNameOf = (name) => `${name.replace(/\.(sd-jwt|jwt|jws|tsr|der)$/, '')}.json`;
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const part = (b64url) => JSON.parse(Buffer.from(b64url, 'base64url').toString('utf8'));
const hex = (bytes) => Buffer.from(bytes).toString('hex');
const nameText = (dn) => dn.map((rdn) => rdn.map((a) => `${a.type}=${a.value}`).join('+'));
const extOf = (name) => (name.endsWith('.sd-jwt') ? '.sd-jwt' : path.extname(name));

/**
 * The files the options name, by what each is: the certificates, the revocation lists and every other input. The
 * folder holds these, the options, the twins and the answers, and nothing else.
 */
function namedOf(options) {
  const certificates = [options.issuer_list.operator_certificate, ...options.time_stamp_anchors, ...Object.keys(options.copies ?? {})];
  const crls = [...new Set([...options.revocation_lists, ...Object.values(options.crl_at)])];
  const others = [
    options.issuer_list.file, ...Object.values(options.status_lists), ...options.keys.map((k) => k.file), options.permit.file,
    ...options.steps.flatMap((s) => [s.file, ...(s.terms ? [s.terms] : [])]),
    options.receipt.file, options.receipt.time_stamp, options.receipt.document,
  ];
  return { certificates: [...new Set(certificates)], crls, all: new Set([OPTIONS, ...certificates, ...crls, ...others]) };
}

/** A compact JWS: its header and payload. The signature is the file's: a twin does not repeat it. */
function jwsTwin(text) {
  const parts = text.split('.');
  if (parts.length !== 3) throw new Error('a JWS in its compact form has three parts');
  return { header: part(parts[0]), payload: part(parts[1]) };
}

/** An SD-JWT: its issuer-signed JWT (header and payload) and each disclosure, with the digest that names it in `_sd`. */
function sdJwtTwin(text) {
  const [jwt, ...rest] = text.split('~');
  const kb = rest.pop();
  const disclosures = rest.map((d) => {
    const items = part(d);
    const digest = createHash('sha256').update(d, 'ascii').digest('base64url');
    return items.length === 3 ? { digest, salt: items[0], name: items[1], value: items[2] } : { digest, salt: items[0], value: items[1] };
  });
  return { ...jwsTwin(jwt), disclosures, ...(kb ? { key_binding: jwsTwin(kb) } : {}) };
}

/**
 * The claims of an SD-JWT twin with every disclosure put back where its digest stands (RFC 9901 clause 7.1): what the
 * page reads its facts from. `_sd` and `_sd_alg` go; a digest no disclosure names (a decoy) stays out.
 */
function revealed(twin) {
  const byDigest = new Map(twin.disclosures.map((d) => [d.digest, d]));
  const walk = (v) => {
    if (Array.isArray(v)) {
      return v.flatMap((x) => (x !== null && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length === 1 && '...' in x
        ? (byDigest.has(x['...']) ? [walk(byDigest.get(x['...']).value)] : [])
        : [walk(x)]));
    }
    if (v === null || typeof v !== 'object') return v;
    const out = {};
    for (const [k, x] of Object.entries(v)) if (k !== '_sd' && k !== '_sd_alg') out[k] = walk(x);
    for (const digest of v._sd ?? []) { const d = byDigest.get(digest); if (d !== undefined) out[d.name] = walk(d.value); }
    return out;
  };
  return walk(twin.payload);
}

/** What the reference checker reads from a certificate (x509.mjs parseCertificate). */
function certificateTwin(x509, der) {
  const c = x509.parseCertificate(der);
  return {
    serial: c.serialHex, issuer: nameText(c.issuer), subject: nameText(c.subject),
    not_before: c.notBefore.toISOString(), not_after: c.notAfter.toISOString(),
    key: { algorithm: c.keyAlgorithm, curve: c.namedCurve }, is_ca: c.isCa, path_length: c.pathLen,
    key_usage: c.keyUsage === null ? null : [...c.keyUsage].sort((a, b) => a - b).map((bit) => KEY_USAGE[bit] ?? bit),
    policies: c.policies, extended_key_usage: c.extKeyUsage, san_uris: c.sanUris, crl_uris: c.crlUris,
    signature_algorithm: c.signatureAlgorithm,
  };
}

/**
 * What the reference checker reads from a revocation list (x509.mjs parseCrl). Its issuer is named by the certificate
 * of the folder whose subject is the list's issuer, byte for byte (the reader keeps the issuer's name as its bytes).
 */
function crlTwin(x509, der, certificates) {
  const r = x509.parseCrl(der);
  const by = certificates.find((c) => x509.sameBytes(new Uint8Array(c.subjectRaw), new Uint8Array(r.issuerRaw)));
  if (by === undefined) throw new Error('a revocation list of the examples whose issuer is no certificate of the folder');
  return {
    issuer: nameText(by.subject),
    this_update: r.thisUpdate.toISOString(), next_update: r.nextUpdate?.toISOString() ?? null,
    revoked: [...r.revoked].map(([serial, e]) => ({ serial, at: e.revokedAt.toISOString(), reason: e.reason })),
    signature_algorithm: r.signatureAlgorithm,
  };
}

/** The names of the folder's files. An entry that is not a file (a folder, a link) is refused by its name. */
function namesOf(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const odd = entries.filter((e) => !e.isFile()).map((e) => e.name).sort();
  if (odd.length) throw new Error(`an entry of ${EXAMPLES} is not a file: ${odd.join(', ')}`);
  return entries.map((e) => e.name).sort();
}

/** Reads the folder: its options, and every file by name. */
function readFolder(dir) {
  const files = Object.fromEntries(namesOf(dir).map((name) => [name, fs.readFileSync(path.join(dir, name))]));
  const options = JSON.parse(files[OPTIONS].toString('utf8'));
  return { files, options };
}

/**
 * The checker's answers, at the time of the options: the two keys, the permit, each step (as its receiver checks it)
 * and the receipt. The checker and its rules come from the repository.
 */
export async function checkExamples(dir = path.join(SPEC_DIR, EXAMPLES)) {
  const { files, options } = readFolder(dir);
  const [checker, { readIssuerList }, { checkPermit }, { checkStep }, keyRules, permitRules, receiptRules] = await Promise.all([
    load('src/index.mjs'), load('src/issuerList.mjs'), load('src/permit.mjs'), load('src/step.mjs'),
    load('rules/key-rules.mjs'), load('rules/permit-rules.mjs'), load('rules/receipt-rules.mjs'),
  ]);
  const text = (name) => files[name].toString('utf8');
  const bytes = (name) => new Uint8Array(files[name]);
  const outside = (rel) => new Uint8Array(fs.readFileSync(path.join(dir, rel)));
  const now = new Date(options.now);
  const read = await readIssuerList(text(options.issuer_list.file), { anchor: bytes(options.issuer_list.operator_certificate), fetchedFrom: options.issuer_list.read_from, now });
  if (!read.ok) throw new Error(`the example issuer list is not read: ${read.code} (${read.detail})`);
  const fetchStatusList = async (uri) => {
    const name = options.status_lists[uri];
    if (name === undefined) throw new Error(`no example status list at ${uri}`);
    return text(name);
  };
  const fetchCrl = async (uri) => {
    const name = options.crl_at[uri];
    if (name === undefined) throw new Error(`no example CRL at ${uri}`);
    return bytes(name);
  };
  const common = { issuerList: read.list, now, fetchStatusList, revocationLists: options.revocation_lists.map(bytes), fetchCrl };
  const keys = {};
  for (const k of options.keys) {
    keys[k.file] = await checker.checkKey(text(k.file), { ...common, typeMetadata: outside(k.type_metadata), checkClaims: keyRules.checkKeyClaims });
  }
  const p = options.permit;
  const permit = await checkPermit(text(p.file), {
    key: keys[p.key], now, typeMetadata: outside(p.type_metadata), fetchStatusList, act: p.act, checkClaims: permitRules.checkPermitClaims,
  });
  const signerOf = (name) => {
    if (name === p.file) return permit.signer;
    const key = keys[name];
    return { keyDigest: key.keyDigest, publicKey: key.claims.cnf.jwk, exp: key.claims.exp };
  };
  const sellerDigest = keys[options.keys[0].file].keyDigest;
  const steps = [];
  for (const s of options.steps) {
    const result = await checkStep(text(s.file), {
      receivedAt: Math.floor(Date.parse(s.received_at) / 1000), signer: signerOf(s.signed_by), own: [keys[s.received_by].keyDigest],
      ...(s.answers ? { answered: text(s.answers) } : {}),
      // The receiver's own record (Part 11 OBT-TRM-9-07): the deal's seller; for a first step, a deal it does not hold
      // yet; for an answer, its own step that this one answers was open.
      record: { seller: sellerDigest, ...(s.answers ? { answeredOpen: true } : { dealHeld: false }) },
      ...(s.terms ? { terms: bytes(s.terms) } : {}),
    });
    steps.push({ file: s.file, result });
  }
  const r = options.receipt;
  const receipt = await checker.checkReceipt(text(r.file), {
    ...common, typeMetadata: outside(r.type_metadata), checkClaims: receiptRules.checkReceiptClaims,
    document: bytes(r.document), timeStamp: bytes(r.time_stamp), timeStampAnchors: options.time_stamp_anchors.map(bytes),
  });
  return { keys, permit, steps, receipt };
}

const stepsOf = (result) => result.steps.map((s) => ({ id: s.id, ok: s.ok, code: s.code, ...(s.detail ? { detail: s.detail } : {}) }));

/** The answers as files: `check-<name>.json`, each the checker's verdict, whether the check is complete, and its steps. */
export function answerFilesOf(answers, options) {
  const out = {};
  const keyName = (file) => file.replace(/\.sd-jwt$/, '');
  for (const k of options.keys) {
    const a = answers.keys[k.file];
    out[`check-${keyName(k.file)}.json`] = json({ checked: k.file, at: options.now, verdict: a.verdict, complete: a.complete, key_digest: a.keyDigest, steps: stepsOf(a) });
  }
  const p = answers.permit;
  out['check-agent-permit.json'] = json({ checked: options.permit.file, at: options.now, act: options.permit.act, verdict: p.verdict, complete: p.complete, permit_digest: p.permitDigest, steps: stepsOf(p) });
  out['check-steps.json'] = json(answers.steps.map(({ file, result }) => ({ checked: file, ok: result.ok, code: result.code, ...(result.detail ? { detail: result.detail } : {}), ...(result.digest ? { step_digest: result.digest } : {}) })));
  const r = answers.receipt;
  out['check-receipt.json'] = json({
    checked: options.receipt.file, at: options.now, verdict: r.verdict, complete: r.complete,
    time_stamp: r.timeStamp, status_as_of: r.statusAsOf, steps: stepsOf(r),
  });
  return out;
}

/** The twins, by file name: one for each signed file, and each certificate and revocation list the options name. */
export async function twinsOf(dir = path.join(SPEC_DIR, EXAMPLES)) {
  const { files, options } = readFolder(dir);
  const named = namedOf(options);
  const x509 = await load('src/x509.mjs');
  const { readTimeStamp } = await load('src/timestamp.mjs');
  const certificates = named.certificates.map((c) => x509.parseCertificate(new Uint8Array(files[c])));
  const out = {};
  for (const [name, b] of Object.entries(files)) {
    const kind = SIGNED[extOf(name)] ?? null;
    if (kind === 'sd-jwt') out[twinNameOf(name)] = json(sdJwtTwin(b.toString('utf8')));
    else if (kind === 'jws') out[twinNameOf(name)] = json(jwsTwin(b.toString('utf8')));
    else if (kind === 'time-stamp') {
      const stamped = files[options.receipt.file].toString('utf8').split('~')[0];
      const t = await readTimeStamp(new Uint8Array(b), { issuerJwt: stamped, anchors: options.time_stamp_anchors.map((a) => new Uint8Array(files[a])), now: new Date(options.now) });
      if (t.ok !== true) throw new Error(`the example time stamp is not read: ${t.code} (${t.detail})`);
      // The stamp holds the unit's certificate; the chain is the one the checker builds from it to the anchor.
      out[twinNameOf(name)] = json({ stamps: options.receipt.file, gen_time: t.genTime.toISOString(), tsa_name: t.tsa, nonce: t.nonce ? hex(t.nonce) : null, chain_to_anchor: t.certificates.map((c) => certificateTwin(x509, c).subject) });
    } else if (named.certificates.includes(name)) out[twinNameOf(name)] = json(certificateTwin(x509, new Uint8Array(b)));
    else if (named.crls.includes(name)) out[twinNameOf(name)] = json(crlTwin(x509, new Uint8Array(b), certificates));
  }
  return out;
}

// ---- the page's facts: read from the files, so they cannot drift from them ----

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** A time as the spec writes it: "11:30 UTC on 14 January 2027". */
const whenOf = (iso) => { const d = new Date(iso); return `${iso.slice(11, 16)} UTC on ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
/** An amount as the spec writes it: "€1,000.00". Only euro amounts are in the examples. */
const euroOf = (amount, currency = 'EUR') => {
  if (currency !== 'EUR') throw new Error(`an example amount in ${currency}: the page writes euro only`);
  return `€${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
/** The countries a place of supply of the examples may name, in words. */
const COUNTRY = Object.freeze({ PT: 'Portugal', DE: 'Germany' });
/** The units an order of the examples may count in (UN/ECE Recommendation 20), in words. */
const UNIT = Object.freeze({ HUR: 'hours' });
const one = (value, what) => { if (value === undefined) throw new Error(`the examples hold no ${what}`); return value; };

/** The facts of the sale that the page states, read from the twins (`made`) and the options. */
function factsOf(files, made, options) {
  const twin = (name) => JSON.parse(one(made[name], name));
  const stepOf = (file) => twin(twinNameOf(file)).payload.obt;
  const [request, quote, offer, requote, order, accept] = options.steps.map((s) => stepOf(s.file));
  const kinds = [request, quote, offer, requote, order, accept].map((s) => s?.kind).join(' ');
  if (kinds !== 'request quote offer quote order accept') throw new Error(`the steps of the examples are not the drawing's: ${kinds}`);
  const nameOf = (file) => one(revealed(twin(twinNameOf(file))).obt.business.name, `name in ${file}`);
  const receipt = revealed(twin(twinNameOf(options.receipt.file)));
  const decision = one(receipt.obt.decisions?.[0], 'decision');
  const country = one(COUNTRY[decision.place_of_supply.country], `country ${decision.place_of_supply.country}`);
  const articles = decision.law.filter((l) => l.act === 'http://data.europa.eu/eli/dir/2006/112/oj').map((l) => l.article);
  const permit = revealed(twin(twinNameOf(options.permit.file)));
  const stamp = twin(twinNameOf(options.receipt.time_stamp));
  return {
    seller: nameOf(options.keys[0].file), buyer: nameOf(options.keys[1].file),
    work: files[options.steps[0].terms].toString('utf8').trim().replace(/^An example request \(not real\): /, '').replace(/\.$/, ''),
    quote, offer, requote, order, accept,
    units: one(UNIT[order.unit], `unit ${order.unit}`), quantity: Number(order.quantity),
    acts: permit.obt.acts, app: permit.obt.agent.app,
    number: receipt.obt.document.number, net: euroOf(receipt.obt.document.net, receipt.obt.document.currency),
    vat: euroOf(receipt.obt.document.vat, receipt.obt.document.currency), country, articles,
    report: receipt.obt.report?.[0]?.result, madeBy: receipt.obt.made_by?.app,
    checks: (receipt.obt.checks ?? []).map((c) => c.what),
    stamped: whenOf(stamp.gen_time), checkedAt: whenOf(options.now),
  };
}

const rule = (partName, slug, clause) => `[${partName} clause ${clause}](${ORIGIN}/spec/${slug}#clause-${clause})`;
const price = (s) => `${euroOf(s.amount, s.currency)} before VAT, payment within ${s.payment_days} days`;
const code = (words) => `\`${words}\``;

/** The steps of the page, in its order: the anchor, the title, the words (from the facts), the rules, and the files. */
export const SECTIONS = Object.freeze([
  { anchor: 'key', title: 'The Business Keys', rules: [['Part 1', 'part-1', '5']],
    words: (f) => `A Business Key shows which business a party is: facts that an issuer checked and sealed. The seller, ${f.seller}, a sole trader in Portugal, has one from its issuer, which read the tax portal and VIES; its tax number stays hidden in a disclosure until the seller shows it. The buyer, ${f.buyer}, a company in Germany, has one from its own issuer, which read its register through BRIS and VIES. Germany has no annex for keys, so that key carries no national tax number (${code('business.tax_id')}): it carries its VAT number, which VIES checked (OBT-KEY-4-10).`,
    files: ['seller-key.sd-jwt', 'buyer-key.sd-jwt'], show: 'seller-key.sd-jwt' },
  { anchor: 'mandate', title: 'The Agent Permit', rules: [['Part 2', 'part-2', '7.2']],
    words: (f) => `The Agent Permit lets the seller's AI agent act for the seller. It names the agent's key, the seller's Business Key and the acts the agent may do: ${f.acts.map(code).join(' and ')}. The seller signed it with the holder key of that Business Key. The limits of each business's own mandate (which prices and terms its software may agree) stay with that business: no file here holds them.`,
    files: ['agent-permit.sd-jwt'], show: 'agent-permit.sd-jwt' },
  { anchor: 'ask', title: 'The request', rules: [['Part 11', 'part-11', '5.2']],
    words: () => 'The buyer\'s software asks the seller for terms. It signs the step with the buyer\'s holder key, for the seller alone. The step names the text of the request by its digest (`terms-request.txt`).',
    files: ['step-1-request.jwt', 'terms-request.txt'], show: 'step-1-request.jwt' },
  { anchor: 'quote', title: 'The quote', rules: [['Part 11', 'part-11', '6.4']],
    words: (f) => `The seller's software quotes ${price(f.quote)}. A step may be signed by the business's own software with the holder key of its Business Key (OBT-TRM-6.4-01), or by an agent with the key of its permit (OBT-TRM-6.4-02). In this sale each business's software signs its own steps with its holder key, so no step names a permit.`,
    files: ['step-2-quote.jwt', 'terms-quote-1.txt'], show: 'step-2-quote.jwt' },
  { anchor: 'bargain', title: 'The bargain', rules: [['Part 11', 'part-11', '8.2']],
    words: (f) => `The buyer offers ${price(f.offer)}. The seller's software answers with a new quote: ${price(f.requote)}. Each side checks each step against its own mandate before it signs it. Only the signed steps go to the other side.`,
    files: ['step-3-offer.jwt', 'terms-offer.txt', 'step-4-quote.jwt', 'terms-quote-2.txt'], show: 'step-3-offer.jwt' },
  { anchor: 'order', title: 'The order', rules: [['Part 11', 'part-11', '5.5']],
    words: (f) => `The buyer orders on the quoted terms, by quantity: ${f.quantity} ${f.units} at ${euroOf(f.order.unit_price, f.order.currency)} an hour, ${price(f.order)}, by bank transfer, under the law of Portugal. It names the same terms text as the quote.`,
    files: ['step-5-order.jwt'], show: 'step-5-order.jwt' },
  { anchor: 'accept', title: 'The acceptance', rules: [['Part 11', 'part-11', '8.3']],
    words: () => 'The seller\'s software accepts the order, signed with the seller\'s holder key. This step makes the agreement: the invoice and its receipt name it by this step\'s digest.',
    files: ['step-6-accept.jwt'], show: 'step-6-accept.jwt' },
  { anchor: 'invoice', title: 'The invoice', rules: [['Part 11', 'part-11', '8.6'], ['Part 2', 'part-2', '8.5']],
    words: (f) => `The seller's agent (${code(f.app)}) issues the invoice ${f.number}, as a PDF: ${f.net}, VAT ${f.vat}. Before it seals the receipt, the issuer checks in its own record of connected apps that this app may issue, and it checks the buyer's VAT number in VIES. The receipt's ${code('checks')} say so (${f.checks.map(code).join(', ')}). A version 0 receipt names the app, not the [Agent Permit](${ORIGIN}/spec/examples#mandate) (Part 2 OBT-PMT-8.5-01, open): the permit is checked on its own, in the check below.`,
    files: ['invoice.pdf'], show: null },
  { anchor: 'receipt', title: 'The Compliance Receipt', rules: [['Part 3', 'part-3', '5']],
    words: (f) => `The VAT engine decides: a service to a business, so the place of supply is ${f.country} (VAT Directive, Art. ${f.articles[0]}), and the buyer owes the VAT (Art. ${f.articles[1]}). So the invoice carries VAT ${f.vat}. The issuer seals that decision, with the law behind it, as the Compliance Receipt; the tax authority's answer is ${code(f.report)}. A time stamp of an RFC 3161 authority shows when it was sealed: ${f.stamped}.`,
    files: ['receipt.sd-jwt', 'receipt-time-stamp.tsr'], show: 'receipt.sd-jwt' },
  { anchor: 'check', title: 'The check', rules: [['Part 6', 'part-6', '5.3'], ['Part 2', 'part-2', '8'], ['Part 11', 'part-11', '9'], ['Part 6', 'part-6', '5']],
    words: (f) => `What the reference checker answers for each file at ${f.checkedAt}, with the files of this folder and the type metadata of the spec (\`../business-key-v0\`, \`../agent-permit-v0\`, \`../receipt-v0\`). The keys, the permit and the receipt are valid, and each step is valid as its receiver checks it. The holder step of a key or of the permit is not run, because no one presents them here.`,
    files: ['check-options.json', 'check-seller-key.json', 'check-buyer-key.json', 'check-agent-permit.json', 'check-steps.json', 'check-receipt.json'], show: 'check-receipt.json' },
  { anchor: 'lists', title: 'The lists and the certificates', rules: [['Part 5', 'part-5', '4']],
    words: () => 'What a checker reads to trust the files: the issuer list, which names the two issuers and their services under the example authority; the status lists of each issuer\'s keys, of the permit and of the receipts; the revocation lists; and the certificates.',
    files: ['issuer-list.jws', 'issuer-list-operator.der', 'key-status-list.jwt', 'buyer-key-status-list.jwt', 'permit-status-list.jwt', 'receipt-status-list.jwt',
      'example-authority.der', 'example-seal.der', 'example-key-issuer-seal.der', 'example-authority-crl.der', 'time-stamp-authority.der', 'time-stamp-authority-crl.der'], show: 'issuer-list.jws' },
]);

const link = (name) => `[\`${name}\`](${EXAMPLES}/${name})`;
const links = (names) => names.map(link).join(', ');

/** Which option of the reference checker each file of `check-options.json` is: a table of the page. */
function optionsTable(options) {
  const p = options.permit;
  const r = options.receipt;
  const stepFiles = (key) => [...new Set(options.steps.map((s) => s[key]).filter((x) => x !== undefined))];
  const rows = [
    ['`readIssuerList`: the list, `anchor`, `fetchedFrom`', '`issuer_list`', `${links([options.issuer_list.file, options.issuer_list.operator_certificate])}, read from ${code(options.issuer_list.read_from)}`],
    ['`now`', '`now`', code(options.now)],
    ['`revocationLists`', '`revocation_lists`', links(options.revocation_lists)],
    ['`fetchCrl`: the CRL at each address', '`crl_at`', links([...new Set(Object.values(options.crl_at))])],
    ['`fetchStatusList`: the list at each address', '`status_lists`', links(Object.values(options.status_lists))],
    ['`checkKey`: the key, `typeMetadata`', '`keys[]`', links(options.keys.map((k) => k.file))],
    ['`checkPermit`: the permit, `key`, `act`, `typeMetadata`', '`permit`', `${links([p.file, p.key])}, the act ${code(p.act)}`],
    ['`checkStep`: the step, `signer`, `own`, `receivedAt`, `answered`, `terms`, `record`', '`steps[]`', `${links(stepFiles('file'))}; ${links(stepFiles('terms'))}`],
    ['`checkReceipt`: the receipt, `document`, `timeStamp`, `timeStampAnchors`, `typeMetadata`', '`receipt`, `time_stamp_anchors`', links([r.file, r.document, r.time_stamp, ...options.time_stamp_anchors])],
    ['None: a copy for a person to read', '`copies`', links(Object.keys(options.copies ?? {}))],
  ];
  const typeMetadata = [...new Set([...options.keys.map((k) => k.type_metadata), p.type_metadata, r.type_metadata])];
  return [
    '| Option of the reference checker | In `check-options.json` | File |', '| --- | --- | --- |',
    ...rows.map((row) => `| ${row.join(' | ')} |`),
    '', `Each \`typeMetadata\` is a file of the spec, outside this folder: ${typeMetadata.map(code).join(', ')}.`,
  ];
}

/** The page, as text, from the folder's files, twins and options. It holds no date of its own: the same files give the same page. */
export function pageOf(files, made, options = JSON.parse(files[OPTIONS].toString('utf8'))) {
  const all = { ...files, ...made };
  const f = factsOf(files, made, options);
  const out = [
    '# OBT: examples, one file for each step',
    '',
    `> This page and the decoded files are made by \`site/build/make-examples-page.mjs\` from the signed files of \`${EXAMPLES}/\`.`,
    '> Do not change them by hand. To check that they are what the files give: `node site/build/make-examples-page.mjs --check`.',
    '',
    `One made-up sale, from start to end: the sale of the drawing [One sale, start to end](${ORIGIN}/#sale), where two agents bargain. ${f.seller}, a freelancer in Portugal, sells a service to ${f.buyer}, a company in Germany: ${f.work}.`,
    'Each step has its signed file and the same file decoded as JSON. Every name, number and key is an example, not real.',
    'This page is informative: where it and a Part differ, the Part governs. Part 3 Annex B shows a similar sale with other files, so its numbers differ (its invoice is FT 2027/118).',
    '',
    `**[Download all the files (zip)](${ORIGIN}/spec/${EXAMPLES}/${ZIP_NAME})**`,
  ];
  for (const s of SECTIONS) {
    const rules = s.rules.map(([partName, slug, clause]) => rule(partName, slug, clause));
    out.push('', `## ${s.title} {#${s.anchor}}`, '', `${s.words(f)} The rule${rules.length > 1 ? 's' : ''}: ${rules.join(', ')}.`, '');
    out.push('| File | Decoded |', '| --- | --- |');
    for (const name of s.files) {
      const twin = twinNameOf(name);
      out.push(`| ${link(name)} | ${twin !== name && all[twin] !== undefined ? link(twin) : '-'} |`);
    }
    if (s.anchor === 'invoice') {
      const sha = createHash('sha256').update(files[options.receipt.document]).digest('hex');
      out.push('', `Its SHA-256 is \`${sha}\`. The receipt names it in \`document.file_sha256\`, and the acceptance in \`document.deal_steps\`.`);
    }
    if (s.anchor === 'check') out.push('', 'Which file is which input of the reference checker:', '', ...optionsTable(options));
    if (s.show !== null) {
      const shown = s.show.endsWith('.json') ? s.show : twinNameOf(s.show);
      const text = all[shown].toString('utf8').trimEnd();
      out.push('', `${link(shown)}:`, '', '```json fold', text, '```');
    }
  }
  out.push('');
  return out.join('\n');
}

/**
 * The copies (`copies` of the options) that are not what they copy: each must be byte for byte the first certificate of
 * the x5c of each signed file it names, or, for the issuer list, the certificate of each service the list names. Each
 * fault is the copy and the file it is not a copy from.
 */
export function copyFaultsOf(files, options) {
  const faults = [];
  for (const [name, { of }] of Object.entries(options.copies ?? {})) {
    const copy = files[name];
    for (const from of of) {
      const text = files[from]?.toString('utf8');
      const json = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
      let found = [];
      if (text !== undefined && from === options.issuer_list.file) {
        const walk = (o) => (Array.isArray(o) ? o.flatMap(walk) : o !== null && typeof o === 'object'
          ? Object.entries(o).flatMap(([k, v]) => (k === 'ServiceDigitalIdentity' ? (v.X509Certificates ?? []).map((c) => c.val) : walk(v))) : []);
        found = walk(json(text.split('.')[1]));
      } else if (text !== undefined) found = [json(text.split('~')[0].split('.')[0]).x5c?.[0]];
      if (copy === undefined || !found.length || !found.every((b64) => typeof b64 === 'string' && Buffer.from(b64, 'base64').equals(copy))) faults.push(`${name} (not a copy of the certificate in ${from})`);
    }
  }
  return faults;
}

/** Everything this maker writes, by file name under the spec folder: the twins and the answers in the folder, and the page. */
export async function madeFiles(dir = path.join(SPEC_DIR, EXAMPLES)) {
  const { files, options } = readFolder(dir);
  const answers = await checkExamples(dir);
  const made = { ...await twinsOf(dir), ...answerFilesOf(answers, options) };
  for (const name of Object.keys(made)) if (name in files && !isMade(name)) throw new Error(`${name} is a file of the maker of the examples: this maker would write over it`);
  const given = Object.fromEntries(Object.entries(files).filter(([name]) => !isMade(name)));
  return { answers, made, page: pageOf(given, made, options), named: namedOf(options).all };
}

/** A file this maker writes (a twin or an answer), not one the maker of the examples writes. */
export function isMade(name) {
  return name.endsWith('.json') && name !== OPTIONS;
}

/**
 * The command. `args`: `--check`, `--spec <dir>`. It answers the exit code: 0, or 1 when (`--check`) a twin, an
 * answer or the page is not what the files give, a file is there that no maker writes and the options do not name, a
 * file the options name is missing, a file cannot be read, an entry is not a file, a copy is not what it copies, or a
 * check is not valid.
 */
export async function run(args, say = console.log, complain = console.error) {
  const given = { check: false, spec: SPEC_DIR };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--check') given.check = true;
    else if (args[i] === '--spec' && args[i + 1] !== undefined) { given.spec = path.resolve(args[i + 1]); i += 1; }
    else { complain(`not a word of this command: ${args[i]}. It takes --check and --spec <folder>`); return 1; }
  }
  const dir = path.join(given.spec, EXAMPLES);
  let present; let files; let options;
  try { present = namesOf(dir); ({ files, options } = readFolder(dir)); } catch (e) { complain(`the examples cannot be read: ${e instanceof Error ? e.message : String(e)}`); return 1; }
  const missing = [...namedOf(options).all].filter((name) => !present.includes(name));
  if (missing.length) { complain(`a file that ${OPTIONS} names is not in ${EXAMPLES}: ${missing.join(', ')}`); return 1; }
  let madeOut;
  try { madeOut = await madeFiles(dir); } catch (e) { complain(`the examples cannot be read: ${e instanceof Error ? e.message : String(e)}`); return 1; }
  const { answers, made, page, named } = madeOut;
  const bad = [...Object.entries(answers.keys).map(([f, a]) => [f, a.verdict]), [options.permit.file, answers.permit.verdict], [options.receipt.file, answers.receipt.verdict]]
    .filter(([, verdict]) => verdict !== 'valid').concat(answers.steps.filter((s) => s.result.ok !== true).map((s) => [s.file, s.result.code]));
  if (bad.length) { complain(`an example is not valid: ${bad.map(([f, v]) => `${f} ${v}`).join(', ')}`); return 1; }
  const faults = copyFaultsOf(files, options);
  if (faults.length) { complain(`a copy of the examples is not what it copies: ${faults.join(', ')}`); return 1; }
  const stray = present.filter((name) => !(name in made) && !named.has(name));
  if (given.check) {
    const stale = Object.entries(made).filter(([name, text]) => !present.includes(name) || fs.readFileSync(path.join(dir, name), 'utf8') !== text).map(([name]) => name);
    const target = path.join(given.spec, PAGE);
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== page) stale.push(PAGE);
    if (stale.length || stray.length) {
      complain(`the examples are not what their files give: ${[...stale, ...stray.map((s) => `${s} (no maker writes it, and ${OPTIONS} does not name it)`)].join(', ')}. Run: node site/build/make-examples-page.mjs`);
      return 1;
    }
    say(`the examples are current: ${Object.keys(made).length} files and ${PAGE}`);
    return 0;
  }
  if (stray.length) { complain(`a file in ${EXAMPLES} that no maker writes, and ${OPTIONS} does not name: ${stray.join(', ')}`); return 1; }
  for (const [name, text] of Object.entries(made)) fs.writeFileSync(path.join(dir, name), text);
  fs.writeFileSync(path.join(given.spec, PAGE), page);
  say(`wrote ${Object.keys(made).length} files in ${EXAMPLES} and ${PAGE}`);
  return 0;
}

if (process.argv[1] !== undefined && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = await run(process.argv.slice(2));
}
