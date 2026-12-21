// Writes the receipt's type metadata file (Part 3 clause 6.4, Annex A.2): type-metadata.json, the file the receipt's `vct`
// names and its `vct#integrity` pins. Built, never hand-edited, from the receipt's own sources so it cannot drift:
//   - the claims (every member, its path, mandatory or not) from the JSON Schema of Annex A.1;
//   - the country block members from each country annex (`block_members`);
//   - `sd` from clause 6.3-01: `always` for seller.tax_id, buyer.tax_id and seller.tax_representative.tax_id, `allowed`
//     for checks[].provenance, `never` for every other member;
//   - `obt_schema#integrity` from the schema file's bytes.
// The statements a third party must read (clause 6.4 and 5.9, eIDAS Art. 13(2)) are written here, in `obt_statements`.
// Run: node type-metadata.mjs            (writes the file)
//      node type-metadata.mjs --check    (exit 1 when the file on disk is not what this script writes)
// The format is SD-JWT VC draft 27 clause 5 (and draft 13 clause 6: the same members).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const schemaBytes = readFileSync(join(here, 'receipt-v0.schema.json'));
const schema = JSON.parse(schemaBytes.toString('utf8'));
const annexes = {
  pt: JSON.parse(readFileSync(join(here, 'pt-annex-v0.json'), 'utf8')),
  es: JSON.parse(readFileSync(join(here, 'es-annex-v0.json'), 'utf8')),
  de: JSON.parse(readFileSync(join(here, 'de-annex-v0.json'), 'utf8')),
};

export const VCT = 'https://openbusinesstrust.eu/vct/receipt/v0';
export const SCHEMA_URL = 'https://openbusinesstrust.eu/vct/receipt/v0.schema.json';
export const sri = (bytes) => `sha256-${createHash('sha256').update(bytes).digest('base64')}`;

// Clause 6.3-01.
const SD = new Map([['seller.tax_id', 'always'], ['buyer.tax_id', 'always'], ['seller.tax_representative.tax_id', 'always'], ['checks[].provenance', 'allowed']]);

// Labels where the member name alone does not read as words.
const LABELS = {
  obt: 'OBT claims',
  iss: 'Issuer', iss_reg_id: 'Issuer registration number', vct: 'Receipt type', 'vct#integrity': 'Receipt type integrity',
  jti: 'Receipt id', replaces: 'Receipt it replaces', iat: 'Issued at', nbf: 'Valid from', exp: 'Can be checked until',
  status: 'Status', status_list: 'Status list', idx: 'Index', uri: 'Address', rev_id: 'Cancel id',
  governing_state: 'Country whose invoicing rules apply', tax_representative: 'Tax representative',
  document: 'Document', type: 'Type', net: 'Net amount', vat: 'VAT amount', gross: 'Gross amount',
  file_sha256: 'File hash (SHA-256)', einvoices: 'E-invoices (EN 16931 XML)', sha256: 'Hash (SHA-256, canonical XML)',
  syntax: 'Syntax (EN 16931-3)', specification: 'Specification identifier (BT-24)', process: 'Business process (BT-23)',
  gobl: 'GOBL envelope', dig: 'Digest',
  alg: 'Algorithm', val: 'Value', uuid: 'UUID', tax_id: 'Tax number', vat_id_on_document: 'VAT number on the document',
  is_business: 'Business buyer', business_proof: 'Proof of business status', made_by: 'Issued through',
  decisions: 'VAT decisions', vat_category: 'VAT category (EN 16931)', vatex: 'VAT exemption reason code (VATEX)',
  place_of_supply: 'Place of supply', liability: 'Who owes the VAT', law: 'Legal basis', act: 'Act', article: 'Article',
  engine: 'Engine', inputs_commitment: 'Inputs commitment', decision_id: 'Decision id', checks: 'Checks',
  proof_digest: 'Proof digest', report: 'Reports to tax authorities', to: 'Authority', regime: 'Reporting regime',
  assurance: 'Promise',
  treatment: 'Treatment', terms: 'Terms', 'terms#integrity': 'Terms integrity', code_lists: 'Code list editions',
  en16931: 'EN 16931 code lists', pt: 'Portugal block (OBT Part 7-PT)', saft_exemption_code: 'AT exemption code', edic: 'e-DIC number', edic_date: 'e-DIC date',
  atcud: 'ATCUD', hash_chars: 'Signature characters', certified_program: 'Certified program number', kind: 'Document kind',
  basis: 'Withholding basis', waiver: 'Withholding waiver', mention: 'Mention on the document',
  es: 'Spain block (OBT Part 7-ES)', aeat_code: 'AEAT code', rectification: 'Rectification kind',
  de: 'Germany block (OBT Part 7-DE)', self_billed: 'Drawn up by the buyer (self-billing)',
};
const labelOf = (name) => LABELS[name] ?? (name.charAt(0).toUpperCase() + name.slice(1)).replace(/_/g, ' ');
// A member whose name means something else where it sits: its label by its path, so a wallet never shows a word of
// another member (`basis` is a withholding's basis only under `withholding`; `kind` a document's kind only under `pt`).
const PATH_LABELS = {
  'seller.tax_representative.tax_id': 'Tax representative\'s VAT number',
  'made_by.kind': 'How it was issued',
  'decisions[].liability.basis': 'Directive article',
  'decisions[].basis': 'What the decision rests on',
  'decisions[].basis.rate': 'How the rate was found',
  'decisions[].basis.facts[].kind': 'Kind of fact',
  'buyer.is_seller': 'Buyer is the seller (own goods moved)',
  'decisions[].means_of_transport': 'New means of transport',
  'decisions[].means_of_transport.kind': 'Kind of means of transport',
  'decisions[].means_of_transport.km': 'Kilometres travelled',
  'decisions[].means_of_transport.hours': 'Hours sailed or flown',
};

const resolve = (node) => {
  let n = node;
  for (let i = 0; n && n.$ref && i < 10; i++) n = schema.$defs[n.$ref.replace('#/$defs/', '')];
  return n ?? {};
};

const claims = [];
// A member's path inside `obt` (Part 0 clause 9.1): the text and the lists above name OBT's own members by it.
const inner = (key) => (key.startsWith('obt.') ? key.slice('obt.'.length) : key);
function add(path, name, mandatory) {
  const key = inner(path.map((p) => (p === null ? '[]' : p)).join('.').replace(/\.\[\]/g, '[]'));
  const sd = SD.get(key) ?? 'never';
  claims.push({ path, display: [{ locale: 'en', label: PATH_LABELS[key] ?? labelOf(name) }], ...(mandatory ? { mandatory: true } : {}), sd });
}

// Walks an object node: each member, then its members. `chainRequired`: every ancestor is required, so a required
// member here is present in every receipt (draft 27 clause 5.6.3).
function walk(node, path, chainRequired) {
  const n = resolve(node);
  const props = n.properties ?? {};
  const required = new Set(n.required ?? []);
  for (const [name, child] of Object.entries(props)) {
    const p = [...path, name];
    const mandatory = chainRequired && required.has(name);
    add(p, name, mandatory);
    descend(child, p, mandatory);
  }
}
function descend(child, p, mandatory) {
  const c = resolve(child);
  if (c.type === 'object' || c.properties) walk(c, p, mandatory);
  else if (c.type === 'array' && c.items) {
    const it = resolve(c.items);
    if (it.type === 'object' || it.properties) walk(it, [...p, null], mandatory && (c.minItems ?? 0) > 0);
  }
}

walk(schema, [], true);
// The country blocks (clause 5.10): where the schema allows one, each annex's members, never disclosable.
for (const [cc, annex] of Object.entries(annexes)) {
  // Each block is a member of OBT's own: the receipt's block in `obt`, the others in its decisions and withholding.
  const where = [[['obt'], annex.block_members.top], [['obt', 'decisions', null], annex.block_members.decision], [['obt', 'withholding'], annex.block_members.withholding]];
  for (const [base, members] of where) {
    add([...base, cc], cc, false);
    for (const m of members) add([...base, cc, m], m, false);
  }
}

const S = {
  members: 'The members of a receipt and their rules are those of OBT Part 3, clause 5 and Annex A. A checker refuses a receipt with a member that Part 3 does not define. seller.tax_id, buyer.tax_id and seller.tax_representative.tax_id are always selectively disclosable; checks[].provenance may be; no other member is (clause 6.3).',
  promise: 'assurance.treatment "correct": the issuer states that the VAT treatment of every decision is right under the law in force at the tax point, for the facts the receipt states. A fact whose source is "seller_stated" or "buyer_stated" is that party\'s word, which the issuer did not check: a decision that rests on one is right for that word. "provisional": at least one decision rests on a rate or a rule that the issuer\'s engine marks as provisional, or on a fact or a rate that the engine presumed (a fact that is "assumed" or a rate that is "assumed_default" in decisions[].basis), or the buyer\'s business status rests on the customer\'s word only. The issuer then states the decision and its basis only. A presumption of the law itself is "evidenced", not "assumed": it does not make the treatment provisional. With conditions: right if the condition is met. The issuer\'s terms for a receipt that turns out wrong are at assurance.terms, pinned by assurance.terms#integrity.',
  limits: 'A receipt does not bind a tax authority. A place of supply that rests on a presumption stays open to the authority\'s rebuttal (Regulation (EU) No 282/2011, Arts. 24d(2) and 45a(2)). A mention in a country block is a copy for comparison, not the mention the law requires: the document carries that. Booking from a receipt is not deducting: a deduction needs the invoice (Directive 2006/112/EC, Art. 178(a)). A receipt states no names, addresses or line descriptions, no payment, delivery or sale of the invoice, and no score or rating of any party. It is not an identification of the seller for anti-money-laundering purposes.',
  legal_document: 'The invoice stays the legal document. A receipt is not an invoice and does not amend one (Directive 2006/112/EC, Arts. 203 and 219). It is never issued, sent or used as an invoice, as a document that amends one, or as the "bill or receipt" of Regulation (EU) No 282/2011, Art. 9a(1)(b).',
  after_exp: 'After exp the receipt cannot be checked: a checker refuses it, and the invoice alone counts.',
  unknown_status: 'A status value a checker does not know means: do not rely on the receipt.',
  status_values: {
    0: 'valid: not cancelled, not withdrawn, not replaced, not corrected, as far as the issuer knows. The issuer stands behind its statement, which does not bind a tax authority. If the seller left the issuer, as of that day.',
    1: 'invalid: the document was cancelled. Do not rely on it.',
    2: 'suspended: do not rely on it for now. It is under review.',
    3: 'withdrawn: the issuer\'s VAT statement was wrong. The document still stands until a credit or debit note corrects it. A buyer waits for that note.',
    12: 'replaced: a newer receipt for the same document exists, and its "replaces" names this one. This one was true for its time.',
    13: 'corrected: a credit or debit note corrects the document, and the note\'s receipt names this one in "preceding". The document stands. Do not rely on its amounts or its VAT alone: read the note\'s receipt.',
  },
  end_of_life: 'If the issuer stops, the OBT standby key, authorised in advance by the issuer, signs fresh copies of the issuer\'s status lists with their last values. After the last list, a checker treats a receipt as "valid as of the last list" and says so. A checker that does not accept the standby key cannot read the status, and does not rely on the receipt.',
  seller_leaves: 'When the seller leaves the issuer, the status of its receipts no longer changes: their status meaning freezes at that day.',
  second_issuer: 'Two issuers may make a receipt for the same document. Both stand, each for its own statement.',
  keys: 'A checker finds the issuer\'s key only in the x5c header of the receipt, and accepts a chain only to a certification authority the OBT issuer list names for receipts. OBT does not use /.well-known/jwt-vc-issuer for receipts.',
  expired_seal: 'A checker validates the chain of the seal certificate at the time of the receipt\'s time stamp. A generic checker that validates the chain at the current time refuses a receipt once its seal certificate has expired.',
};

export const typeMetadata = {
  vct: VCT,
  name: 'OBT Compliance Receipt v0',
  description: 'A sealed statement of an issuer\'s VAT decision about one invoice or note: which document, the decision for each set of lines with its legal basis, the facts checked, the tax authority\'s answer and the issuer\'s promise. The invoice stays the legal document.',
  display: [{
    locale: 'en',
    name: 'VAT compliance receipt',
    description: 'The issuer\'s sealed statement of the VAT treatment of one invoice or note. It does not bind a tax authority. The invoice stays the legal document.',
  }],
  claims,
  obt_schema: SCHEMA_URL,
  'obt_schema#integrity': sri(schemaBytes),
  obt_statements: S,
};

const unused = Object.keys(PATH_LABELS).filter((k) => !claims.some((c) => inner(c.path.map((p) => (p === null ? '[]' : p)).join('.').replace(/\.\[\]/g, '[]')) === k));
if (unused.length) throw new Error(`PATH_LABELS names no member of the schema: ${unused.join(', ')}`);

export const fileText = `${JSON.stringify(typeMetadata, null, 2)}\n`;

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const out = join(here, 'type-metadata.json');
  if (process.argv.includes('--check')) {
    let disk = '';
    try { disk = readFileSync(out, 'utf8'); } catch { /* none yet */ }
    if (disk !== fileText) { console.log('type-metadata.json is not what type-metadata.mjs writes: run it'); process.exit(1); }
    console.log(`type-metadata.json is current (${claims.length} claims; vct#integrity ${sri(Buffer.from(fileText))})`);
  } else {
    writeFileSync(out, fileText);
    console.log(`wrote type-metadata.json (${claims.length} claims; vct#integrity ${sri(Buffer.from(fileText))})`);
  }
}
