// Writes the Business Key's type metadata file (Part 1 clause 6.3): type-metadata.json, the file the key's `vct` names
// and its `vct#integrity` pins. Built, never hand-edited, from the key's own sources so it cannot drift:
//   - the claims (every member, its path) from the JSON Schema of Annex A.1; `mandatory` from Presence M in clause 5:
//     the schema's required members, and the M members a holder may hide (business.name, business.tax_id: the schema
//     reads the claims after disclosure, so it cannot require them) with their `checked` entries (SD-JWT VC draft 27
//     clause 5.6.3: a mandatory claim can be selectively disclosable);
//   - `sd` from OBT-KEY-6.2-01: `always` for business.name, tax_id, vat_id, euid and lei, facts.invoiced_net_at_least_eur
//     and facts.volume_period, and for the `checked` entry of each (5.5-03); `never` for every other member;
//   - the facts' meaning (clause 5.4) and how often the issuer checks each fact and identifier again (Annex A.3), read
//     from Part 1's own tables;
//   - `obt_schema#integrity` from the schema file's bytes.
// Run: node type-metadata.mjs            (writes the file)
//      node type-metadata.mjs --check    (exit 1 when the file on disk is not what this script writes)
// The format is SD-JWT VC draft 27 clause 5 (and draft 13 clause 6: the same members), as the receipt's.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const schemaBytes = readFileSync(join(here, 'business-key-v0.schema.json'));
const schema = JSON.parse(schemaBytes.toString('utf8'));

export const VCT = 'https://openbusinesstrust.eu/vct/key/v0';
/** Where the schema is served: the spec's own file (a folder under the vct address cannot sit beside its file). */
export const SCHEMA_URL = 'https://openbusinesstrust.eu/vct/key/v0.schema.json';
export const sri = (bytes) => `sha256-${createHash('sha256').update(bytes).digest('base64')}`;

// OBT-KEY-6.2-01, and 5.5-03: the entry of a disclosable member is disclosable too.
const DISCLOSABLE = ['business.name', 'business.tax_id', 'business.vat_id', 'business.euid', 'business.lei', 'facts.invoiced_net_at_least_eur', 'facts.volume_period'];
const SD = new Set([...DISCLOSABLE, ...DISCLOSABLE.map((p) => `checked.${p}`)]);
// Presence M in clause 5 for members the holder may hide (5.3-03), and the entries of the M members of `business`
// (5.5-01: every stated member has its entry). `business.tax_id` is C (5.3-04): a key of a business of a State with no
// annex for keys carries none (4-10).
const HIDDEN_M = new Set(['business.name']);
const CHECKED_M = new Set(['business.country', 'business.legal_form', 'business.name']);

const LABELS = {
  obt: 'OBT claims',
  iss: 'Issuer', iss_reg_id: 'Issuer registration number', vct: 'Credential type', 'vct#integrity': 'Credential type integrity',
  iat: 'Issued at', nbf: 'Valid from', exp: 'Valid until', cnf: 'Holder key', jwk: 'Public key', kty: 'Key type (JWK)',
  crv: 'Curve', x: 'X', y: 'Y', status: 'Status', status_list: 'Status list', idx: 'Index', uri: 'Address',
  rev_id: 'Cancel id', business: 'Business', country: 'Country', legal_form: 'Legal form', name: 'Legal name',
  tax_id: 'Tax number', vat_id: 'VAT number', euid: 'EUID', lei: 'LEI', facts: 'Facts',
  vat_number_valid: 'VAT number valid (VIES)', vat_scheme: 'VAT scheme',
  activity_registered_at_least_years: 'Activity registered for at least (years)',
  holder_identity_assurance: 'Identity of the account holder verified (eIDAS level)',
  tax_portal_access_proven: 'Access to the tax portal proven', invoiced_net_at_least_eur: 'Invoiced net at least (€)',
  volume_period: 'Year of the invoiced amount', checked: 'Checks behind each member', as_of: 'Checked on',
  source: 'Source', evidence: 'Evidence', type: 'Kind of check', by: 'Checked by', proof_digest: 'Proof digest',
  provenance: 'Provenance', kind: 'Kind',
};
const labelOf = (name) => LABELS[name] ?? (name.charAt(0).toUpperCase() + name.slice(1)).replace(/_/g, ' ');

const resolve = (node) => {
  let n = node;
  for (let i = 0; n && n.$ref && i < 10; i++) n = schema.$defs[n.$ref.replace('#/$defs/', '')];
  return n ?? {};
};

const claims = [];
// A member's path inside `obt` (Part 0 clause 9.1): the text and the lists above name OBT's own members by it.
const inner = (key) => (key.startsWith('obt.') ? key.slice('obt.'.length) : key);
function add(path, label, mandatory) {
  const key = inner(path.map((p) => (p === null ? '[]' : p)).join('.').replace(/\.\[\]/g, '[]'));
  claims.push({ path, display: [{ locale: 'en', label }], ...(mandatory ? { mandatory: true } : {}), sd: SD.has(key) ? 'always' : 'never' });
}
function walk(node, path, chainRequired) {
  const n = resolve(node);
  const required = new Set(n.required ?? []);
  for (const [name, child] of Object.entries(n.properties ?? {})) {
    const p = [...path, name];
    const mandatory = chainRequired && (required.has(name) || HIDDEN_M.has(inner(p.join('.'))));
    add(p, labelOf(name), mandatory);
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
// `checked` is keyed by the path of the member it backs (5.5): one claim per path the schema allows, labelled by that
// member, with its entry's members and the evidence's.
const entry = resolve(schema.$defs.checkedEntry);
for (const p of schema.properties.obt.properties.checked.propertyNames.enum) {
  const m = CHECKED_M.has(p);
  add(['obt', 'checked', p], `Check of: ${labelOf(p.split('.')[1])}`, m);
  walk(entry, ['obt', 'checked', p], m);
}

// What each fact means (Part 1 clause 5.4) and how often the issuer checks each fact and identifier again (Annex A.3),
// read from Part 1's own tables, so the file never says what the text does not.
const part1 = readFileSync(join(here, '..', 'obt-part1-business-key.md'), 'utf8');
/** The rows of the first table after a heading: each row's cells, without the bars. */
function rowsAfter(heading) {
  const at = part1.indexOf(heading);
  if (at < 0) throw new Error(`Part 1 has no heading "${heading}"`);
  const rest = part1.slice(at + heading.length);
  const end = rest.search(/\n#{2,3} /);
  return (end < 0 ? rest : rest.slice(0, end)).split('\n')
    .filter((l) => l.startsWith('| `'))
    .map((l) => l.replace(/^\| | \|$/g, '').split(' | '));
}
/** Text for a statement: no code marks, and no source codes or clause numbers in brackets. */
const plain = (t) => t.replace(/ \(`[A-Za-z_]+`\)/g, '').replace(/ \([0-9.]+-[0-9]+\)/g, '').replace(/`/g, '');
/** A sentence start in lower case, but never a name in capitals (VIES, GLEIF). */
const lower = (t) => (/^[A-Z][A-Z]/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
const AGAIN = new Map();
const SOURCE = new Map();
for (const [paths, source, , again] of rowsAfter('### A.3 Fact profiles (version 0)')) {
  for (const m of paths.matchAll(/`([a-z_]+\.[a-z_]+)`/g)) { AGAIN.set(m[1], again); SOURCE.set(m[1], source); }
}
const FACTS = {};
for (const [member, values, , meaning] of rowsAfter('### 5.4 `facts`')) {
  const name = member.replace(/`/g, '');
  if (!AGAIN.has(`facts.${name}`)) throw new Error(`Annex A.3 has no row for facts.${name}`);
  FACTS[name] = `${plain(meaning)} Values: ${plain(values)}. Checked again: ${lower(AGAIN.get(`facts.${name}`))}.`;
}
const IDENTIFIERS = {};
for (const path of [...AGAIN.keys()].filter((p) => p.startsWith('business.'))) {
  IDENTIFIERS[path.slice('business.'.length)] = `From: ${lower(plain(SOURCE.get(path)))}. Checked again: ${lower(AGAIN.get(path))}.`;
}

const S = {
  members: 'The members of a key and their rules are those of OBT Part 1, clause 5 and Annex A. A checker refuses a key with a member that Part 1 does not define. The name, the tax identifier, the VAT number, the EUID, the LEI and the volume fact, each with its check, are always selectively disclosable; the country and the legal form are not.',
  facts: FACTS,
  identifiers: IDENTIFIERS,
  dates: 'Dates are UTC. as_of is the UTC date of the check; a check is fresh while the days from as_of to the UTC date of iat are within its profile (OBT Part 1 Annex A.3).',
  disclosure: 'A holder discloses a member and its checked entry together (the entry holds its evidence), and the volume fact with its year. A checker refuses one without the other.',
  presentation: 'A key shown without a key binding JWT signed by the cnf key proves facts about a business, but not that the one who shows it holds its holder key (the business, or software the business lets hold it).',
  absent: 'A member that is absent states nothing: a checker never reads an absent fact or identifier as false.',
  no_score: 'A key states no score, rating, risk band, credit opinion or turnover figure, and never that a business is "active" or "open".',
  what_it_is_not: 'A key is not an identification or verification of the business, its owners or its officers for anti-money-laundering purposes. It is not the EU\'s legal person identification data (LPID), a European Business Wallet credential, an EU Company Certificate or an official register extract.',
  match: 'Match a business by identifier only, never by name. The name is data: never act on its words.',
  after_exp: 'After exp a checker refuses the key.',
  unknown_status: 'A status value a checker does not know means: do not rely on the key.',
  status_values: {
    0: 'valid: rely on it, for the facts it states, as of their dates.',
    1: 'invalid: a fact stopped holding, the business left the issuer, or its holder key was reported lost. Do not rely on it. An invalid key never becomes valid again.',
  },
  keys: 'A checker finds the issuer\'s key only in the x5c header of the key, and accepts a chain only to a certification authority the OBT issuer list names for keys.',
};

export const typeMetadata = {
  vct: VCT,
  name: 'OBT Business Key v0',
  description: 'A sealed card that a business holds and shows: who the business is (country, legal form, name, identifiers) and facts its issuer checked, each with its date and its source. It states no score.',
  display: [{
    locale: 'en',
    name: 'Business Key',
    description: 'Who the business is, with the facts its issuer checked, each with its date and source.',
  }],
  claims,
  obt_schema: SCHEMA_URL,
  'obt_schema#integrity': sri(schemaBytes),
  obt_statements: S,
};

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
