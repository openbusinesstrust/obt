// Makes examples.json (OBT Part 11, Annex A): the eight deals of Annex A (A.4 and A.7 pay per use, A.5 a sealed round,
// A.6 more time, A.8 the parts of a delivery), as real step payloads. Every digest is computed here from stated bytes, so anyone can compute it again:
//   - a step digest: SHA-256 over the ASCII of the JWS signing input, BASE64URL(header) "." BASE64URL(payload), where
//     the header is HEADER below and the payload is the step's JSON written with no white space, members in the order
//     of this file, UTF-8 (clause 6.2), in its two levels (Part 0 clause 9.1: `iat` and `status` at the top, then `obt`
//     with every other member, in the order of this file);
//   - a terms digest: SHA-256 over the UTF-8 bytes of the document's text, or, for a document that stands for a PDF
//     file, over the ASCII bytes of the sentence that stands for it (clause 6.3);
//   - a key digest, the permit digest, a deal identifier and a salt: over the ASCII bytes of a stated sentence
//     (placeholders: no Business Key or Agent Permit is signed here).
// It checks each payload against deal-step-v0.schema.json and against the rules a schema cannot state that these
// examples touch, then writes the field form of each step (Annex D, informative).
//
// Run: node make-examples.mjs            (writes examples.json beside this file)
//      node make-examples.mjs --check   (checks examples.json is what this file makes; writes nothing)
// Both modes also check Part 2's permit example (../agent-permit-v0/example-claims.json) against its schema.
// Needs the receipt rules package's packages (ajv): run npm install in packages/receipt-rules first.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
/** Ajv, from packages/receipt-rules in the nearest folder above this one that holds it (as receipt-v0's scripts). */
const ajvPath = (() => {
  for (let dir = here; ; dir = dirname(dir)) {
    const pkg = join(dir, 'packages', 'receipt-rules');
    if (existsSync(join(pkg, 'package.json'))) return createRequire(join(pkg, 'package.json')).resolve('ajv/dist/2020.js');
    if (dirname(dir) === dir) throw new Error(`no packages/receipt-rules in a folder above ${here}`);
  }
})();
const { Ajv2020 } = await import(ajvPath);
const schema = JSON.parse(readFileSync(join(here, 'deal-step-v0.schema.json'), 'utf8'));
const validate = new Ajv2020({ allErrors: true, strict: false, unicodeRegExp: true }).compile(schema);

const sha = (bytes) => createHash('sha256').update(bytes).digest();
const b64u = (buf) => Buffer.from(buf).toString('base64url');
const t = (iso) => Date.parse(iso) / 1000;
const ascii = (s) => Buffer.from(s, 'ascii');

// Part 0 clause 9.1: a JWT holds the registered claims it lists at its top level and every member of OBT's own in one
// object `obt`. The steps and part notes below are written by their members (as the text names them); asSigned gives
// the payload as signed: the listed top names first, in that order, then `obt` with the rest, in the order written.
const asSigned = (members, top) => {
  const signed = {}; const own = {};
  for (const k of top) if (k in members) signed[k] = members[k];
  for (const [k, v] of Object.entries(members)) if (!top.includes(k)) own[k] = v;
  return { ...signed, obt: own };
};
const stepAsSigned = (members) => asSigned(members, ['iat', 'status']);
const partAsSigned = (members) => asSigned(members, ['exp']);

const HEADER = { alg: 'ES256', typ: 'obt-step+jwt' };
const HEADER_B64 = b64u(Buffer.from(JSON.stringify(HEADER), 'utf8'));

// ---- placeholders, each over a stated sentence ----
const placeholders = [];
function placeholder(name, prefix, sentence, bytes = 32) {
  const value = prefix + b64u(sha(ascii(sentence)).subarray(0, bytes));
  placeholders.push({ name, value, computed_over: `the ASCII bytes of: ${sentence}`,
    how: bytes === 32 ? `${prefix} and the base64url of their SHA-256` : `the base64url of the first ${bytes} bytes of their SHA-256` });
  return value;
}
const SELLER = placeholder('seller: the Business Key of the Portuguese sole trader', 'obt-key:sha256:',
  'OBT Part 11 example: the Business Key of the seller, a Portuguese sole trader (not real)');
const BUYER = placeholder('buyer: the Business Key of the German company', 'obt-key:sha256:',
  'OBT Part 11 example: the Business Key of the buyer, a German company (not real)');
const PERMIT = placeholder("the Agent Permit of the buyer's outside agent (deal A.2)", 'obt-permit:sha256:',
  "OBT Part 11 example: the Agent Permit of the buyer's outside agent (not real)");
const PERMIT_ADM_EXP = t('2027-03-31T23:59:59Z');
placeholders.at(-1).adm_exp = PERMIT_ADM_EXP; // the permit's adm_exp: every step it signs has its until before it
const dealIds = {};
const deal = (id) => (dealIds[id] ??= placeholder(`the deal identifier of ${id}`, '', `OBT Part 11 example: deal ${id}`, 16));
const SALT_A5 = placeholder('the salt of the opening quote of A.5', '', 'OBT Part 11 example: salt of A.5', 16);

// ---- terms documents ----
const documents = [];
function textDoc(name, media_type, text) {
  const digest = 'sha256:' + b64u(sha(Buffer.from(text, 'utf8')));
  documents.push({ name, media_type, form: 'obt-text-1', text, digest, computed_over: 'the UTF-8 bytes of text' });
  return { digest, media_type };
}
function pdfDoc(name, sentence) {
  const digest = 'sha256:' + b64u(sha(ascii(sentence)));
  documents.push({ name, media_type: 'application/pdf', stands_for: 'a PDF file', digest,
    computed_over: `the ASCII bytes of: ${sentence}` });
  return { digest, media_type: 'application/pdf' };
}
const T_A1 = textDoc('A.1 standard terms, version 2027-01', 'text/plain',
  'Standard terms of sale, version 2027-01 (example, not real)\n\n' +
  '1. The seller supplies one market report for each unit ordered.\n' +
  '2. Price: €49.00 a report, before VAT.\n' +
  '3. Payment: due on the day of the invoice, by card or by bank transfer.\n' +
  '4. Governing law: Portugal.\n');
const T_A2_BRIEF = textDoc('A.2 the request: what the buyer asks for', 'text/plain',
  'Request for a quote: two days of consulting on the VAT of cross-border services (example, not real)\n');
const consulting = (v, price, days) => textDoc(`A.2 consulting terms, version ${v}`, 'text/plain',
  `Consulting terms, version ${v} (example, not real)\n\n` +
  '1. Two days of consulting on the VAT of cross-border services.\n' +
  `2. Price: €${price}, before VAT.\n` +
  `3. Payment within ${days} days of the invoice, by bank transfer.\n` +
  '4. Governing law: Portugal.\n');
const T_A2_V1 = consulting(1, '1,200.00', 14);
const T_A2_V2 = consulting(2, '900.00', 60);
const T_A2_V3 = consulting(3, '1,000.00', 30);
const T_A3_V1 = pdfDoc('A.3 statement of work, version 1 (the seller keeps the rights and gives a licence; €12,000.00)',
  'OBT Part 11 example: statement of work, version 1 (stands for a PDF file)');
const T_A3_V2 = pdfDoc('A.3 statement of work, version 2 (the rights pass to the buyer; €12,000.00)',
  'OBT Part 11 example: statement of work, version 2 (stands for a PDF file)');
const T_A3_V3 = pdfDoc('A.3 statement of work, version 3 (the rights pass once the last invoice is paid; €13,500.00)',
  'OBT Part 11 example: statement of work, version 3 (stands for a PDF file)');
const T_A4 = textDoc('A.4 stream terms, version 1', 'text/markdown',
  '# Training stream terms, version 1 (example, not real)\n\n' +
  '- Price: €0.10 a minute watched, before VAT.\n' +
  '- One summary invoice at the end of each month, for the minutes watched.\n' +
  '- Payment by card, or by the euro e-money token the order names.\n' +
  '- Governing law: Portugal.\n');
const T_A5_CALL = textDoc('A.5 the call: what the buyer asks for', 'text/plain',
  'Call for sealed quotes: a German translation of a 20-page contract (example, not real)\n');
const T_A5_QUOTE = textDoc("A.5 the seller's translation terms", 'text/plain',
  'Translation terms (example, not real)\n\n' +
  '1. A German translation of the 20-page contract named in the call.\n' +
  '2. Price: €640.00, before VAT.\n' +
  '3. Payment within 30 days of the invoice, by bank transfer.\n' +
  '4. Governing law: Portugal.\n');
const T_A6 = textDoc('A.6 design terms', 'text/plain',
  'Design terms (example, not real)\n\n' +
  '1. A logo and a one-page style guide.\n' +
  '2. Price: €2,500.00, before VAT.\n' +
  '3. Payment within 30 days of the invoice, by bank transfer.\n' +
  '4. Governing law: Portugal.\n');

const T_A7 = textDoc('A.7 API terms, version 1', 'text/plain',
  'API terms, version 1 (example, not real)\n\n' +
  '1. Price: €0.002 a call, before VAT.\n' +
  '2. The buyer pays over a payment channel; each time the seller takes money from it, that period ends.\n' +
  '3. One statement and one invoice for each period.\n' +
  '4. Governing law: Portugal.\n');
// A payment rail's own identifier of a channel (12-13): 0x and 64 hexadecimal digits, as an x402 channelId is written.
const CHANNEL_A7 = '0x' + sha(ascii('OBT Part 11 example: the payment channel of A.7 (not real)')).toString('hex');
placeholders.push({ name: 'the payment channel of A.7 (rail_ref)', value: CHANNEL_A7,
  computed_over: 'the ASCII bytes of: OBT Part 11 example: the payment channel of A.7 (not real)', how: '0x and the hexadecimal of their SHA-256' });

const TOKEN = 'eip155:1/erc20:0x00000000000000000000000000000000000000e1';
// The account on which the seller takes a token price (5.3-20): a CAIP-10 account id on the chain of TOKEN, its address
// the first 20 bytes of a SHA-256 over a stated sentence, in lower case.
const PAY_TO = 'eip155:1:0x' + sha(ascii('OBT Part 11 example: the account of the seller (not real)')).subarray(0, 20).toString('hex');
placeholders.push({ name: "the seller's account for a token price (pay_to)", value: PAY_TO,
  computed_over: 'the ASCII bytes of: OBT Part 11 example: the account of the seller (not real)', how: 'eip155:1:0x and the hexadecimal of the first 20 bytes of their SHA-256' });

// ---- the deals; each step: name, sent_by, received_at (by the other business), payload ----
// ---- A.8: the parts of a delivery (clause 8.8): two subcontractors' part notes ----
const SUB = [1, 2].map((n) => placeholder(`subcontractor ${n} of A.8: its Business Key`, 'obt-key:sha256:',
  `OBT Part 11 example: the Business Key of subcontractor ${n} of A.8 (not real)`));
const SHOWN = [1, 2].map((n) => placeholder(`subcontractor ${n} of A.8: the key presentation its part note names (shown)`, 'sha256:',
  `OBT Part 11 example: the key presentation of subcontractor ${n} of A.8 (not real)`));
const FOR = [1, 2].map((n) => placeholder(`subcontractor ${n} of A.8: the salted digest of its own deliver to the seller (for)`, 'sha256:',
  `OBT Part 11 example: the salt, a full stop and the deliver of subcontractor ${n} of A.8 (not real)`));
const T_A8 = textDoc('A.8 a translated product catalogue, terms version 1', 'text/plain',
  'Catalogue translation, terms version 1 (example, not real)\n\n' +
  '1. The seller translates the catalogue into German and French; it may give parts to subcontractors.\n' +
  '2. Price: €8,000.00, before VAT, for the whole work.\n' +
  '3. Governing law: Portugal.\n');
const PART_HEADER = { alg: 'ES256', typ: 'obt-part+jwt' };
const PART_HEADER_B64 = b64u(Buffer.from(JSON.stringify(PART_HEADER), 'utf8'));
const partNotes = [0, 1].map((i) => {
  const payload = { from: SUB[i], to: SELLER, exp: t('2027-09-01T00:00:00Z'), shown: SHOWN[i], for: FOR[i] };
  const signing_input = PART_HEADER_B64 + '.' + b64u(Buffer.from(JSON.stringify(partAsSigned(payload)), 'utf8'));
  return { name: `P${i + 1}`, signed_by: `subcontractor ${i + 1}`, payload, signing_input,
    part_digest: 'obt-part:sha256:' + b64u(sha(ascii(signing_input))) };
});
const PARTS_A8 = partNotes.map((n) => n.part_digest).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));

const deals = [
  { id: 'A.1', title: 'An instant purchase: a standing step and one order', agreement: 'O1', steps: [
    { name: 'S1', sent_by: 'seller', published: true, payload: {
      kind: 'standing', from: SELLER, terms: T_A1, terms_form: 'obt-text-1',
      terms_uri: 'https://shop.seller.example/terms/standard-2027-01.txt', terms_name: 'Standard terms of sale',
      terms_version: '2027-01', status: { status_list: { idx: 7, uri: 'https://shop.seller.example/obt/status/standing/1' } },
      unit_price: '49.000000', unit: 'C62', currency: 'EUR', payment_days: 0,
      payment_methods: [{ means: 'card' }, { means: 'bank_transfer' }], governing_law: 'PT', negotiable: false,
      until: t('2027-12-31T23:59:59Z'), iat: t('2027-01-02T09:00:00Z') } },
    { name: 'O1', sent_by: 'buyer', received_at: t('2027-02-15T10:00:01Z'), answers: 'S1', payload: {
      kind: 'order', deal: deal('A.1'), answers: null, from: BUYER, to: SELLER, terms: T_A1, terms_form: 'obt-text-1',
      unit_price: '49.000000', unit: 'C62', currency: 'EUR', quantity: '1.000000', amount: '49.00', payment_days: 0,
      payment_methods: [{ means: 'card' }, { means: 'bank_transfer' }], governing_law: 'PT',
      until: t('2027-02-15T11:00:00Z'), iat: t('2027-02-15T10:00:00Z') } },
  ] },
  { id: 'A.2', title: "A price and payment days; the buyer's steps are signed by an outside agent with an Agent Permit",
    agreement: 'A1', steps: [
    { name: 'R1', sent_by: 'buyer', received_at: t('2027-02-01T08:00:02Z'), payload: {
      kind: 'request', deal: deal('A.2'), from: BUYER, to: SELLER, permit: PERMIT, terms: T_A2_BRIEF,
      terms_form: 'obt-text-1', iat: t('2027-02-01T08:00:00Z') } },
    { name: 'Q1', sent_by: 'seller', received_at: t('2027-02-01T09:00:01Z'), answers: 'R1', payload: {
      kind: 'quote', deal: deal('A.2'), answers: null, from: SELLER, to: BUYER, terms: T_A2_V1, terms_form: 'obt-text-1',
      amount: '1200.00', currency: 'EUR', payment_days: 14, payment_methods: [{ means: 'bank_transfer' }],
      governing_law: 'PT', until: t('2027-02-08T09:00:00Z'), iat: t('2027-02-01T09:00:00Z') } },
    { name: 'F1', sent_by: 'buyer', received_at: t('2027-02-02T10:00:01Z'), answers: 'Q1', payload: {
      kind: 'offer', deal: deal('A.2'), answers: null, from: BUYER, to: SELLER, permit: PERMIT, terms: T_A2_V2,
      terms_form: 'obt-text-1', amount: '900.00', currency: 'EUR', payment_days: 60,
      payment_methods: [{ means: 'bank_transfer' }], governing_law: 'PT', until: t('2027-02-09T10:00:00Z'),
      iat: t('2027-02-02T10:00:00Z') } },
    { name: 'Q2', sent_by: 'seller', received_at: t('2027-02-03T11:00:01Z'), answers: 'F1', payload: {
      kind: 'quote', deal: deal('A.2'), answers: null, from: SELLER, to: BUYER, terms: T_A2_V3, terms_form: 'obt-text-1',
      amount: '1000.00', currency: 'EUR', payment_days: 30, payment_methods: [{ means: 'bank_transfer' }],
      governing_law: 'PT', until: t('2027-02-10T11:00:00Z'), iat: t('2027-02-03T11:00:00Z') } },
    { name: 'A1', sent_by: 'buyer', received_at: t('2027-02-04T12:00:01Z'), answers: 'Q2', payload: {
      kind: 'accept', deal: deal('A.2'), answers: null, from: BUYER, to: SELLER, permit: PERMIT,
      iat: t('2027-02-04T12:00:00Z') } },
  ] },
  { id: 'A.3', title: 'A statement of work, redlined twice, paid in two invoices', agreement: 'A1', steps: [
    { name: 'Q1', sent_by: 'seller', received_at: t('2027-03-01T09:00:02Z'), payload: {
      kind: 'quote', deal: deal('A.3'), from: SELLER, to: BUYER, terms: T_A3_V1, amount: '12000.00', currency: 'EUR',
      governing_law: 'PT', until: t('2027-03-31T23:59:59Z'), iat: t('2027-03-01T09:00:00Z'),
      ref: '3f9c2e1a7b0d4c6e8f1a2b3c4d5e6f708192a3b4' } },
    { name: 'F1', sent_by: 'buyer', received_at: t('2027-03-05T14:00:02Z'), answers: 'Q1', payload: {
      kind: 'offer', deal: deal('A.3'), answers: null, from: BUYER, to: SELLER, terms: T_A3_V2, amount: '12000.00',
      currency: 'EUR', governing_law: 'PT', until: t('2027-04-05T23:59:59Z'), iat: t('2027-03-05T14:00:00Z'),
      ref: 'sow-v2-buyer-redline' } },
    { name: 'Q2', sent_by: 'seller', received_at: t('2027-03-10T09:30:02Z'), answers: 'F1', payload: {
      kind: 'quote', deal: deal('A.3'), answers: null, from: SELLER, to: BUYER, terms: T_A3_V3, amount: '13500.00',
      currency: 'EUR', governing_law: 'PT', deliver_by: t('2027-04-30T23:59:59Z'), until: t('2027-04-10T23:59:59Z'),
      iat: t('2027-03-10T09:30:00Z') } },
    { name: 'A1', sent_by: 'buyer', received_at: t('2027-03-12T16:00:02Z'), answers: 'Q2', payload: {
      kind: 'accept', deal: deal('A.3'), answers: null, from: BUYER, to: SELLER, iat: t('2027-03-12T16:00:00Z') } },
    // Clause 8.7: the delivery, stated by the seller over the step that made the agreement, then confirmed.
    { name: 'D1', sent_by: 'seller', received_at: t('2027-04-28T17:00:02Z'), answers: 'A1', payload: {
      kind: 'deliver', deal: deal('A.3'), answers: null, from: SELLER, to: BUYER, iat: t('2027-04-28T17:00:00Z') } },
    { name: 'C1', sent_by: 'buyer', received_at: t('2027-04-29T10:00:02Z'), answers: 'D1', payload: {
      kind: 'confirm', deal: deal('A.3'), answers: null, from: BUYER, to: SELLER, iat: t('2027-04-29T10:00:00Z') } },
  ] },
  { id: 'A.4', title: 'Pay per use: a stream paid by the minute', agreement: 'O1', steps: [
    { name: 'S1', sent_by: 'seller', published: true, payload: {
      kind: 'standing', from: SELLER, terms: T_A4, terms_form: 'obt-text-1',
      terms_uri: 'https://stream.seller.example/terms/stream-1.md', terms_name: 'Training stream terms', terms_version: '1',
      unit_price: '0.100000', unit: 'MIN', currency: 'EUR', settles: ['each_unit', 'after'],
      payment_methods: [{ means: 'card' }, { means: 'token', asset: TOKEN, pay_to: PAY_TO }], governing_law: 'PT',
      until: t('2027-12-31T23:59:59Z'), iat: t('2027-01-05T08:00:00Z') } },
    { name: 'O1', sent_by: 'buyer', received_at: t('2027-02-01T18:00:01Z'), answers: 'S1', payload: {
      kind: 'order', deal: deal('A.4'), answers: null, from: BUYER, to: SELLER, terms: T_A4, terms_form: 'obt-text-1',
      unit_price: '0.100000', unit: 'MIN', currency: 'EUR', cap: '30.00', payer: BUYER, settles: ['each_unit'],
      payment_methods: [{ means: 'card' }, { means: 'token', asset: TOKEN, pay_to: PAY_TO }], governing_law: 'PT',
      until: t('2027-02-28T23:59:59Z'), iat: t('2027-02-01T18:00:00Z') } },
    // Clause 12 (12-10): the month's statement, then the buyer's confirm. The summary invoice equals the statement.
    { name: 'D1', sent_by: 'seller', received_at: t('2027-03-01T09:00:02Z'), answers: 'O1', payload: {
      kind: 'deliver', deal: deal('A.4'), answers: null, from: SELLER, to: BUYER,
      period_start: t('2027-02-01T18:00:01Z'), period_end: t('2027-02-28T23:59:59Z'),
      quantity: '214.000000', unit: 'MIN', unit_price: '0.100000', currency: 'EUR', amount: '21.40', total: '21.40',
      iat: t('2027-03-01T09:00:00Z') } },
    { name: 'C1', sent_by: 'buyer', received_at: t('2027-03-01T12:00:02Z'), answers: 'D1', payload: {
      kind: 'confirm', deal: deal('A.4'), answers: null, from: BUYER, to: SELLER, iat: t('2027-03-01T12:00:00Z') } },
  ] },
  { id: 'A.5', title: 'A sealed round (clause 11): the buyer calls for sealed quotes; one deal of the round',
    agreement: 'A1', steps: [
    { name: 'R1', sent_by: 'buyer', received_at: t('2027-04-01T09:00:02Z'), payload: {
      kind: 'request', deal: deal('A.5'), from: BUYER, to: SELLER, terms: T_A5_CALL, terms_form: 'obt-text-1',
      until: t('2027-04-09T12:00:00Z'), iat: t('2027-04-01T09:00:00Z'), sealed_until: t('2027-04-08T12:00:00Z') } },
    { name: 'Q1', sent_by: 'seller', made_before: 'S1', received_at: t('2027-04-08T12:05:00Z'), answers: 'R1', payload: {
      kind: 'quote', deal: deal('A.5'), answers: null, from: SELLER, to: BUYER, terms: T_A5_QUOTE, terms_form: 'obt-text-1',
      amount: '640.00', currency: 'EUR', payment_days: 30, payment_methods: [{ means: 'bank_transfer' }],
      governing_law: 'PT', until: t('2027-04-30T23:59:59Z'), iat: t('2027-04-03T10:00:00Z'), salt: SALT_A5 } },
    { name: 'S1', sent_by: 'seller', received_at: t('2027-04-03T10:00:06Z'), answers: 'R1', seals: 'Q1', payload: {
      kind: 'sealed', deal: deal('A.5'), answers: null, from: SELLER, to: BUYER, seal: null,
      iat: t('2027-04-03T10:00:05Z') } },
    { name: 'A1', sent_by: 'buyer', received_at: t('2027-04-10T09:00:01Z'), answers: 'Q1', payload: {
      kind: 'accept', deal: deal('A.5'), answers: null, from: BUYER, to: SELLER, iat: t('2027-04-10T09:00:00Z') } },
  ] },
  { id: 'A.6', title: "More time (clause 8.4): the buyer's person is away; its software asks for more time, giving no reason",
    agreement: 'A1', steps: [
    { name: 'Q1', sent_by: 'seller', received_at: t('2027-05-03T09:00:02Z'), payload: {
      kind: 'quote', deal: deal('A.6'), from: SELLER, to: BUYER, terms: T_A6, terms_form: 'obt-text-1', amount: '2500.00',
      currency: 'EUR', payment_days: 30, payment_methods: [{ means: 'bank_transfer' }], governing_law: 'PT',
      until: t('2027-05-05T09:00:00Z'), iat: t('2027-05-03T09:00:00Z') } },
    { name: 'R1', sent_by: 'buyer', received_at: t('2027-05-04T07:00:02Z'), answers: 'Q1', payload: {
      kind: 'request', deal: deal('A.6'), answers: null, from: BUYER, to: SELLER, until: t('2027-05-12T09:00:00Z'),
      iat: t('2027-05-04T07:00:00Z') } },
    { name: 'Q2', sent_by: 'seller', received_at: t('2027-05-04T08:00:02Z'), answers: 'R1', extends: 'Q1', payload: {
      kind: 'quote', deal: deal('A.6'), answers: null, from: SELLER, to: BUYER, terms: T_A6, terms_form: 'obt-text-1',
      amount: '2500.00', currency: 'EUR', payment_days: 30, payment_methods: [{ means: 'bank_transfer' }],
      governing_law: 'PT', until: t('2027-05-12T09:00:00Z'), iat: t('2027-05-04T08:00:00Z') } },
    { name: 'A1', sent_by: 'buyer', received_at: t('2027-05-10T15:00:02Z'), answers: 'Q2', payload: {
      kind: 'accept', deal: deal('A.6'), answers: null, from: BUYER, to: SELLER, iat: t('2027-05-10T15:00:00Z') } },
  ] },
  { id: 'A.7', title: 'Pay per use over a payment channel: paid when the seller takes money, one statement for each taking', agreement: 'O1', steps: [
    { name: 'S1', sent_by: 'seller', published: true, payload: {
      kind: 'standing', from: SELLER, terms: T_A7, terms_form: 'obt-text-1',
      terms_uri: 'https://api.seller.example/terms/api-1.txt', terms_name: 'API terms', terms_version: '1',
      unit_price: '0.002000', unit: 'C62', currency: 'EUR', settles: ['after'],
      payment_methods: [{ means: 'token', asset: TOKEN, pay_to: PAY_TO }], governing_law: 'PT',
      until: t('2027-12-31T23:59:59Z'), iat: t('2027-01-05T08:00:00Z') } },
    { name: 'O1', sent_by: 'buyer', received_at: t('2027-03-01T08:00:01Z'), answers: 'S1', payload: {
      kind: 'order', deal: deal('A.7'), answers: null, from: BUYER, to: SELLER, terms: T_A7, terms_form: 'obt-text-1',
      unit_price: '0.002000', unit: 'C62', currency: 'EUR', cap: '50.00', payer: BUYER, settles: ['after'],
      rail_ref: CHANNEL_A7, payment_methods: [{ means: 'token', asset: TOKEN, pay_to: PAY_TO }], governing_law: 'PT',
      until: t('2027-03-31T23:59:59Z'), iat: t('2027-03-01T08:00:00Z') } },
    // The channel's rule makes the seller take money on 14 March: that taking ends the first period (12-09).
    { name: 'D1', sent_by: 'seller', received_at: t('2027-03-14T12:00:02Z'), answers: 'O1', payload: {
      kind: 'deliver', deal: deal('A.7'), answers: null, from: SELLER, to: BUYER,
      period_start: t('2027-03-01T08:00:01Z'), period_end: t('2027-03-14T12:00:00Z'),
      quantity: '9000.000000', unit: 'C62', unit_price: '0.002000', currency: 'EUR', amount: '18.00', total: '18.00',
      iat: t('2027-03-14T12:00:00Z') } },
    { name: 'C1', sent_by: 'buyer', received_at: t('2027-03-14T13:00:02Z'), answers: 'D1', payload: {
      kind: 'confirm', deal: deal('A.7'), answers: null, from: BUYER, to: SELLER, iat: t('2027-03-14T13:00:00Z') } },
    { name: 'D2', sent_by: 'seller', received_at: t('2027-04-01T09:00:02Z'), answers: 'O1', payload: {
      kind: 'deliver', deal: deal('A.7'), answers: null, from: SELLER, to: BUYER,
      period_start: t('2027-03-14T12:00:00Z'), period_end: t('2027-03-31T23:59:59Z'),
      quantity: '6500.000000', unit: 'C62', unit_price: '0.002000', currency: 'EUR', amount: '13.00', total: '31.00',
      iat: t('2027-04-01T09:00:00Z') } },
    { name: 'C2', sent_by: 'buyer', received_at: t('2027-04-01T10:00:02Z'), answers: 'D2', payload: {
      kind: 'confirm', deal: deal('A.7'), answers: null, from: BUYER, to: SELLER, iat: t('2027-04-01T10:00:00Z') } },
  ] },
  { id: 'A.8', title: 'The parts of a delivery: the seller names its two subcontractors in its deliver', agreement: 'A1',
    part_notes: partNotes, steps: [
    { name: 'Q1', sent_by: 'seller', received_at: t('2027-05-03T09:00:02Z'), payload: {
      kind: 'quote', deal: deal('A.8'), from: SELLER, to: BUYER, terms: T_A8, amount: '8000.00', currency: 'EUR',
      governing_law: 'PT', until: t('2027-05-31T23:59:59Z'), iat: t('2027-05-03T09:00:00Z') } },
    { name: 'A1', sent_by: 'buyer', received_at: t('2027-05-05T11:00:02Z'), answers: 'Q1', payload: {
      kind: 'accept', deal: deal('A.8'), answers: null, from: BUYER, to: SELLER, iat: t('2027-05-05T11:00:00Z') } },
    // Clause 8.8: the deliver names the part notes of the two subcontractors, by their part digests in byte order.
    { name: 'D1', sent_by: 'seller', received_at: t('2027-06-25T16:00:02Z'), answers: 'A1', payload: {
      kind: 'deliver', deal: deal('A.8'), answers: null, from: SELLER, to: BUYER, iat: t('2027-06-25T16:00:00Z'),
      parts: PARTS_A8 } },
    { name: 'C1', sent_by: 'buyer', received_at: t('2027-06-28T10:00:02Z'), answers: 'D1', payload: {
      kind: 'confirm', deal: deal('A.8'), answers: null, from: BUYER, to: SELLER, iat: t('2027-06-28T10:00:00Z') } },
  ] },
];

// ---- digests, in order: a step's answers and seal are filled from the steps they name ----
function signingInput(payload) {
  return HEADER_B64 + '.' + b64u(Buffer.from(JSON.stringify(stepAsSigned(payload)), 'utf8'));
}
function stepDigest(payload) { return 'sha256:' + b64u(sha(ascii(signingInput(payload)))); }

const problems = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);
const byName = (d, n) => d.steps.find((s) => s.name === n);

for (const d of deals) {
  // The steps are listed in the order they were made; a sealed step names a quote made before it.
  for (const s of d.steps) {
    const p = s.payload;
    if ('answers' in p) p.answers = stepDigest(byName(d, s.answers).payload);
    if (p.kind === 'sealed') p.seal = stepDigest(byName(d, s.seals).payload);
    s.signing_input = signingInput(p);
    s.step_digest = stepDigest(p);
  }
}

// ---- checks: the schema, then the rules of clauses 5, 8, 11 and 12 these examples touch ----
const ALLOWED_ANSWERS = { standing: [], request: ['quote', 'offer', 'order'], quote: ['request', 'offer', 'order'],
  offer: ['request', 'quote', 'standing'], order: ['request', 'quote', 'standing'], accept: ['quote', 'offer', 'order'],
  decline: ['request', 'quote', 'offer', 'order', 'sealed'], sealed: ['request'], deliver: ['accept', 'order'],
  confirm: ['deliver'] };
const SELLER_KINDS = ['standing', 'quote', 'deliver'];
const BUYER_KINDS = ['offer', 'order', 'confirm'];
const REPEATED = ['terms', 'terms_form', 'unit_price', 'unit', 'currency', 'payment_days', 'payment_methods', 'governing_law'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const roundHalfUp2 = (q, up) => { // q and up: six-decimal strings; result: two-decimal string
  const micro = BigInt(q.replace('.', '')) * BigInt(up.replace('.', '')); // 10^-12 units
  const cents = (micro + 5_000_000_000n) / 10_000_000_000n;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
};
function isCleanText(text) {
  if (text.normalize('NFC') !== text) return 'not NFC';
  if (/^﻿/.test(text)) return 'byte order mark';
  if (/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Cn}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}]/u.test(text.replace(/[\t\n]/g, '')))
    return 'a refused character';
  if (/\r/.test(text)) return 'CR';
  if (/[\p{Zs}]/u.test(text.replace(/ /g, ''))) return 'a space separator other than U+0020';
  if (/[ \t]\n/.test(text)) return 'a space or TAB at a line end';
  if (!/[^\n]\n$/.test(text)) return 'does not end with exactly one LF';
  return null;
}

for (const doc of documents) if (doc.text) { const why = isCleanText(doc.text); if (why) fail(doc.name, why); }

for (const d of deals) {
  const role = { seller: SELLER, buyer: BUYER };
  for (const s of d.steps) {
    const where = `${d.id} ${s.name}`;
    const p = s.payload;
    if (!validate(stepAsSigned(p))) fail(where, 'schema: ' + JSON.stringify(validate.errors));
    if (p.from !== role[s.sent_by]) fail(where, 'from is not its sender');
    if (SELLER_KINDS.includes(p.kind) && s.sent_by !== 'seller') fail(where, 'a seller kind from the buyer');
    if (BUYER_KINDS.includes(p.kind) && s.sent_by !== 'buyer') fail(where, 'a buyer kind from the seller');
    if ('until' in p && !(p.until > p.iat)) fail(where, 'until is not after iat');
    if ('deliver_by' in p && !(p.deliver_by > p.iat)) fail(where, 'deliver_by is not after iat');
    if ('permit' in p && 'until' in p && p.until > PERMIT_ADM_EXP) fail(where, "until after the permit's adm_exp");
    if (s.received_at !== undefined && s.received_at < p.iat) fail(where, 'received before its iat');
    if (s.answers) {
      const a = byName(d, s.answers);
      if (!ALLOWED_ANSWERS[p.kind].includes(a.payload.kind)) fail(where, `a ${p.kind} cannot answer a ${a.payload.kind}`);
      if (a.payload.kind === 'standing') {
        if (p.to !== a.payload.from) fail(where, 'to is not the standing step\'s from');
        for (const m of REPEATED) if (!same(p[m], a.payload[m])) fail(where, `does not repeat ${m}`);
        if (p.quantity && p.amount !== roundHalfUp2(p.quantity, p.unit_price)) fail(where, 'amount is not quantity x unit_price');
        if (!(s.received_at < a.payload.until)) fail(where, 'received after the standing step\'s until');
        // 5.5-08: a session order names one of the modes its standing step takes; with none listed, no session.
        if ('cap' in p && !(a.payload.settles ?? []).includes(p.settles[0])) fail(where, 'settles is not one the standing step takes (5.5-08)');
        if ('deliver_by' in p) fail(where, 'an order over a standing step carries no deliver_by (5.4 C8)');
      } else if (p.kind === 'deliver') {
        // 8.7-01: it answers the step that made the agreement, whoever signed it, from the seller to the buyer.
        if (s.answers !== d.agreement) fail(where, 'a deliver answers the step that made the agreement');
        if (p.deal !== a.payload.deal) fail(where, 'another deal');
        if (p.from !== SELLER || p.to !== BUYER) fail(where, 'a deliver is from the seller to the buyer');
        const made = byName(d, d.agreement);
        if ('cap' in made.payload) {
          // 12-10: a session's statements, in order: each from the end of the last (the first from the agreement), ended
          // before it was sent and not after the order's until, at the agreement's prices, totals adding up to cap at most.
          if (!('period_start' in p)) fail(where, 'a deliver of a session states its period (5.4 C9)');
          const before = d.steps.slice(0, d.steps.indexOf(s)).filter((x) => x.payload.kind === 'deliver');
          const last = before.at(-1)?.payload;
          if (p.period_start < (last ? last.period_end : made.received_at)) fail(where, 'the period starts before the last one ended (12-10)');
          if (!(p.period_start < p.period_end)) fail(where, 'the period is empty');
          if (p.period_end > s.received_at || p.period_end > made.payload.until) fail(where, 'the period ends after the deliver was received or after until');
          for (const m of ['unit', 'unit_price', 'currency']) if (p[m] !== made.payload[m]) fail(where, `${m} is not the agreement's`);
          if (p.amount !== roundHalfUp2(p.quantity, p.unit_price)) fail(where, 'amount is not quantity x unit_price (12-10)');
          const cents = (x) => BigInt(x.replace('.', ''));
          if (cents(p.total) !== (last ? cents(last.total) : 0n) + cents(p.amount)) fail(where, 'total is not the last total plus amount');
          if (cents(p.total) > cents(made.payload.cap)) fail(where, 'total is above cap');
        } else {
          if ('period_start' in p) fail(where, 'a deliver of a deal that is no session states no period');
          if (d.steps.filter((x) => x.payload.kind === 'deliver').length !== 1) fail(where, 'a deal holds one deliver');
        }
      } else {
        if (p.deal !== a.payload.deal) fail(where, 'another deal');
        if (p.from !== a.payload.to || p.to !== a.payload.from) fail(where, 'not addressed between the two sides');
      }
      if (p.kind === 'confirm' && d.steps.filter((x) => x.payload.kind === 'confirm' && x.answers === s.answers).length !== 1) {
        fail(where, 'one confirm for each deliver (8.7-02)');
      }
      if (p.kind === 'deliver' || p.kind === 'confirm') {
        const made = byName(d, d.agreement);
        if (!(s.received_at > made.received_at)) fail(where, 'received before the agreement');
      }
      if (p.kind === 'accept' && !(s.received_at < a.payload.until)) fail(where, 'accept received after the until');
    }
    if (p.kind === 'sealed') {
      const call = byName(d, s.answers).payload; const opening = byName(d, s.seals);
      if (!(s.received_at < call.sealed_until)) fail(where, 'sealed step received at or after the close');
      if (!(opening.received_at >= call.sealed_until && opening.received_at < call.until)) fail(where, 'opening outside the window');
      if (!opening.payload.salt) fail(where, 'opening has no salt');
      if (opening.payload.iat > p.iat) fail(where, 'opening made after the sealed step');
    }
    if (s.extends) {
      const old = byName(d, s.extends).payload;
      for (const m of new Set([...Object.keys(old), ...Object.keys(p)]))
        if (!['answers', 'until', 'iat'].includes(m) && !same(old[m], p[m])) fail(where, `changes ${m}: not more time`);
      const req = byName(d, s.answers).payload;
      if (!(req.until > old.until)) fail(where, 'the request asks for no more time');
    }
  }
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

// ---- the field form (Annex D, informative) ----
const P = 21888242871839275222246405745257275088548364400416034343698204186575808495617n;
const KIND = { standing: 1, request: 2, quote: 3, offer: 4, order: 5, accept: 6, decline: 7, sealed: 8, deliver: 9, confirm: 10 };
const MEANS = { card: 1, bank_transfer: 2, direct_debit: 3, token: 4 };
const SETTLES = { each_unit: 1n, before: 2n, after: 4n }; // a bit for each word of the list
const big = (buf) => (buf.length ? BigInt('0x' + Buffer.from(buf).toString('hex')) : 0n);
const halves = (digest) => { const raw = Buffer.from(digest.slice(digest.lastIndexOf(':') + 1), 'base64url'); return [big(raw.subarray(0, 16)), big(raw.subarray(16))]; };
const bytesOf = (s) => big(Buffer.from(s, 'ascii'));
const scaled = (dec) => BigInt(dec.replace('.', ''));
const ORDER = [ // [member, elements, encode(value)]
  ['kind', 1, (v) => [BigInt(KIND[v])]], ['deal', 1, (v) => [big(Buffer.from(v, 'base64url'))]],
  ['answers', 2, halves], ['from', 2, halves], ['to', 2, halves], ['permit', 2, halves],
  ['terms', 2, (v) => halves(v.digest)], ['terms_form', 1, () => [1n]], ['status', 1, (v) => [BigInt(v.status_list.idx)]],
  ['amount', 1, (v) => [scaled(v)]], ['currency', 1, (v) => [bytesOf(v)]], ['unit_price', 1, (v) => [scaled(v)]],
  ['unit', 1, (v) => [bytesOf(v)]], ['quantity', 1, (v) => [scaled(v)]], ['cap', 1, (v) => [scaled(v)]],
  ['payer', 2, halves], ['payment_days', 1, (v) => [BigInt(v)]],
  ['payment_methods', 40, (v) => { const out = []; for (let i = 0; i < 8; i++) { const e = v[i];
    if (!e) { out.push(0n, 0n, 0n, 0n, 0n); continue; } out.push(BigInt(MEANS[e.means]));
    if (e.asset) out.push(...halves('x:' + b64u(sha(ascii(e.asset))))); else out.push(0n, 0n);
    if (e.pay_to) out.push(...halves('x:' + b64u(sha(ascii(e.pay_to))))); else out.push(0n, 0n); } return out; }],
  ['governing_law', 1, (v) => [bytesOf(v)]], ['negotiable', 1, () => [1n]], ['until', 1, (v) => [BigInt(v)]],
  ['iat', 1, (v) => [BigInt(v)]], ['seal', 2, halves], ['sealed_until', 1, (v) => [BigInt(v)]],
  ['salt', 1, (v) => [big(Buffer.from(v, 'base64url'))]], ['deliver_by', 1, (v) => [BigInt(v)]],
  ['settles', 1, (v) => [v.reduce((m, w) => m | SETTLES[w], 0n)]], ['rail_ref', 2, (v) => halves('x:' + b64u(sha(ascii(v))))],
  ['period_start', 1, (v) => [BigInt(v)]], ['period_end', 1, (v) => [BigInt(v)]], ['total', 1, (v) => [scaled(v)]],
  ['parts', 2, (v) => halves('x:' + b64u(sha(ascii(v.join('')))))],
];
function fieldForm(p) {
  const out = []; let mask = 0n;
  ORDER.forEach(([m, n, enc], i) => {
    if (m in p) { const els = enc(p[m]); if (els.length !== n) throw new Error(m); out.push(...els); mask |= 1n << BigInt(i); }
    else for (let k = 0; k < n; k++) out.push(0n);
  });
  out.push(mask);
  for (const e of out) if (e >= P) throw new Error('element not below p');
  return out.map(String);
}

const out = {
  description: 'OBT Part 11 v0, Annex A (informative): the deals of Annex A as step payloads, with four more (A.5 a sealed round, A.6 more time, A.7 a session paid over a payment channel, A.8 a delivery that names the part notes of two subcontractors). Made by make-examples.mjs, which checks each payload against deal-step-v0.schema.json. All names, keys and documents are examples, not real. No step is signed here: a step digest needs only the signing input.',
  header: HEADER,
  how_digests_are_made: {
    step_digest: 'sha256: and the base64url of SHA-256 over the ASCII of signing_input; signing_input is BASE64URL(the header above, written as JSON with no white space) "." BASE64URL(the payload written as JSON with no white space, members in the order shown, UTF-8, in its two levels: iat and status at the top, every other member in obt, Part 0 clause 9.1). The signature is not in it (clause 6.2).',
    terms_digest: 'sha256: and the base64url of SHA-256 over the bytes of the document as stored: the UTF-8 bytes of text, or, for a document that stands for a PDF file, the ASCII bytes of the sentence in computed_over (clause 6.3).',
    placeholders: 'A key digest, the permit digest, a deal identifier and a salt are computed over the ASCII bytes of a stated sentence, as each placeholder says. In real use a key digest is Part 1 OBT-KEY-6.4-01, a permit digest is Part 2 OBT-PMT-6.4-01, and a deal identifier and a salt are 128 random bits.',
    field_form: 'Annex D (informative): 81 elements in the fixed order, each written as a decimal string; the last one is the presence mask.',
  },
  placeholders,
  documents,
  deals: deals.map((d) => ({ id: d.id, title: d.title,
    steps: d.steps.map((s) => ({ name: s.name, sent_by: s.sent_by,
      ...(s.published ? { received_at: null, note: 'published at the seller\'s own address; read by the buyer before it orders' } : { received_at: s.received_at }),
      ...(s.made_before ? { note: `made and signed before ${s.made_before}, sent after the close: it opens ${s.made_before}` } : {}),
      ...(s.extends ? { note: `more time: the members of ${s.extends} but answers, until and iat` } : {}),
      payload: stepAsSigned(s.payload), signing_input: s.signing_input, step_digest: s.step_digest, field_form: fieldForm(s.payload) })),
    agreement: { step: d.agreement, digest: byName(d, d.agreement).step_digest,
      note: 'the digest an invoice of the deal names (clause 8.6)' },
    ...(d.part_notes ? { part_notes: { header: PART_HEADER,
      how: 'part_digest: obt-part:sha256: and the base64url of SHA-256 over the ASCII of signing_input (8.8-03); no signature is shown: no key signs anything here',
      notes: d.part_notes.map((n) => ({ ...n, payload: partAsSigned(n.payload) })) } } : {}) })),
};
// Each field form on one line, so the file stays readable.
const forms = [];
const text = JSON.stringify(out, (k, v) => (k === 'field_form' ? `@@FORM${forms.push(v) - 1}@@` : v), 2)
  .replace(/"@@FORM(\d+)@@"/g, (_, i) => JSON.stringify(forms[Number(i)]));
if (process.argv.includes('--check')) {
  if (readFileSync(join(here, 'examples.json'), 'utf8') !== text + '\n') { console.error('examples.json is not what make-examples.mjs makes: run it'); process.exit(1); }
} else {
  writeFileSync(join(here, 'examples.json'), text + '\n');
}
// Part 2 Annex A.1: the permit example validates against the permit's schema.
const permitDir = join(here, '..', 'agent-permit-v0');
const permitValid = new Ajv2020({ allErrors: true, strict: false, unicodeRegExp: true })
  .compile(JSON.parse(readFileSync(join(permitDir, 'permit-v0.schema.json'), 'utf8')));
const permitExample = JSON.parse(readFileSync(join(permitDir, 'example-claims.json'), 'utf8'));
if (!permitValid(permitExample)) {
  console.error(`agent-permit-v0/example-claims.json is not valid: ${JSON.stringify(permitValid.errors)}`);
  process.exit(1);
}
// Part 2 clause 6.3: the permit's type metadata is what its script writes, and the example pins it by vct#integrity.
const { fileText: permitTypeMetadata, sri } = await import(pathToFileURL(join(permitDir, 'type-metadata.mjs')).href);
if (readFileSync(join(permitDir, 'type-metadata.json'), 'utf8') !== permitTypeMetadata) {
  console.error('agent-permit-v0/type-metadata.json is not what type-metadata.mjs writes: run node agent-permit-v0/type-metadata.mjs');
  process.exit(1);
}
if (permitExample['vct#integrity'] !== sri(Buffer.from(permitTypeMetadata))) {
  console.error('agent-permit-v0/example-claims.json: vct#integrity does not pin type-metadata.json');
  process.exit(1);
}
// Clause 8.8: each part note of A.8 validates against its schema and names the seller; the deliver names exactly
// their part digests, in byte order (5.3-35).
const partNoteValid = new Ajv2020({ allErrors: true, strict: false, unicodeRegExp: true })
  .compile(JSON.parse(readFileSync(join(here, 'part-note-v0.schema.json'), 'utf8')));
for (const d of deals.filter((x) => x.part_notes)) {
  for (const n of d.part_notes) {
    if (!partNoteValid(partAsSigned(n.payload))) fail(`${d.id} ${n.name}`, 'part note schema: ' + JSON.stringify(partNoteValid.errors));
    if (n.payload.to !== SELLER || n.payload.from === n.payload.to) fail(`${d.id} ${n.name}`, 'a part note names the seller as to, and another key as from');
  }
  const withParts = d.steps.filter((x) => x.payload.parts);
  const want = d.part_notes.map((n) => n.part_digest).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  if (withParts.length !== 1 || JSON.stringify(withParts[0].payload.parts) !== JSON.stringify(want)) fail(d.id, 'the deliver names the part digests of its notes, in byte order');
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`ok: ${deals.reduce((n, d) => n + d.steps.length, 0)} steps in ${deals.length} deals, all valid; the permit example is valid and pins the permit's type metadata`);
