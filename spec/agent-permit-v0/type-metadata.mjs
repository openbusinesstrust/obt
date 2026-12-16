// Writes the Agent Permit's type metadata file (Part 2 clause 6.3): type-metadata.json, the file the permit's `vct`
// names and its `vct#integrity` pins. Built, never hand-edited, from the permit's own sources so it cannot drift:
//   - the claims (every member, its path) from the JSON Schema of Annex A.1; `mandatory` from Presence M in clause 5:
//     the schema's required members;
//   - `sd` from OBT-PMT-6.2-01: `always` for subAttrs[0].attrs.tax_id, `never` for every other member;
//   - the acts and their meaning, read from Part 2's own table of clause 5.5;
//   - `obt_schema#integrity` from the schema file's bytes.
// Run: node type-metadata.mjs            (writes the file)
//      node type-metadata.mjs --check    (exit 1 when the file on disk is not what this script writes)
// The format is SD-JWT VC draft 27 clause 5, as the Business Key's and the receipt's.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const schemaBytes = readFileSync(join(here, 'permit-v0.schema.json'));
const schema = JSON.parse(schemaBytes.toString('utf8'));

export const VCT = 'https://openbusinesstrust.eu/vct/permit/v0';
/** Where the schema is served: the spec's own file (a folder under the vct address cannot sit beside its file). */
export const SCHEMA_URL = 'https://openbusinesstrust.eu/vct/permit/v0.schema.json';
export const sri = (bytes) => `sha256-${createHash('sha256').update(bytes).digest('base64')}`;

// OBT-PMT-6.2-01: the business's tax number is the one member a holder may hide.
const SD = new Set(['subAttrs[].attrs.tax_id']);

const LABELS = {
  iss: 'Issuer', iss_reg_id: 'Issuer registration number', vct: 'Credential type', 'vct#integrity': 'Credential type integrity',
  iat: 'Issued at', nbf: 'Valid from', exp: 'Valid until', adm_nbf: 'May act from', adm_exp: 'May act until',
  cnf: 'Agent key', jwk: 'Public key', kty: 'Key type (JWK)', crv: 'Curve', x: 'X', y: 'Y', status: 'Status',
  status_list: 'Status list', idx: 'Index', uri: 'Address', rev_id: 'Cancel id', agent: 'Agent', app: 'App',
  client_id: 'Client id', subAttrs: 'The business', sub_id: 'Business Key digest', attrs: 'Facts of the business',
  country: 'Country', legal_form: 'Legal form', tax_id: 'Tax number', acts: 'Acts', ts12: 'Mandate words (TS12)',
  start_date: 'Start date', end_date: 'End date', reference_number: 'Reference number', purpose: 'Purpose',
  approval: 'Approval', how: 'How it was approved', time: 'Approved at',
  obt: 'OBT claims',
};
const labelOf = (name) => LABELS[name] ?? (name.charAt(0).toUpperCase() + name.slice(1)).replace(/_/g, ' ');

const resolve = (node) => {
  let n = node;
  for (let i = 0; n && n.$ref && i < 10; i++) n = schema.$defs[n.$ref.replace('#/$defs/', '')];
  return n ?? {};
};

const claims = [];
const keys = new Set();
function add(path, label, mandatory) {
  const key = path.map((p) => (p === null ? '[]' : p)).join('.').replace(/\.\[\]/g, '[]');
  keys.add(key);
  claims.push({ path, display: [{ locale: 'en', label }], ...(mandatory ? { mandatory: true } : {}), sd: SD.has(key) ? 'always' : 'never' });
}
function walk(node, path, chainRequired) {
  const n = resolve(node);
  const required = new Set(n.required ?? []);
  for (const [name, child] of Object.entries(n.properties ?? {})) {
    const p = [...path, name];
    const mandatory = chainRequired && required.has(name);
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
for (const want of SD) if (!keys.has(want)) throw new Error(`the schema has no member ${want}`);

// The acts and their meaning, read from Part 2's table of clause 5.5, so the file never says what the text does not.
const part2 = readFileSync(join(here, '..', 'obt-part2-agent-permit.md'), 'utf8');
const heading = '### 5.5 `acts`';
const at = part2.indexOf(heading);
if (at < 0) throw new Error(`Part 2 has no heading "${heading}"`);
const section = part2.slice(at + heading.length).split(/\n#{2,3} /)[0];
/** Text for a statement: no code marks, no clause numbers in brackets, no open point (`[open]` or `[open: kind]`, Part 0). */
const plain = (t) => t.replace(/ \*\*\[open(?:: [a-z]+)?\]\*\*:.*$/, '').replace(/ \((?:Part \d+[^)]*|[0-9.]+-[0-9]+)\)/g, '').replace(/`/g, '').trim();
const ACTS = {};
const numbers = [];
for (const line of section.split('\n')) {
  const m = /^\| `([a-z_]+)` \| (\d+) \| (.+) \|$/.exec(line);
  if (m) { ACTS[m[1]] = plain(m[3]); numbers.push(`\`${m[1]}\` ${m[2]}`); }
}
const listed = schema.properties.obt.properties.acts.items.enum;
if (JSON.stringify(Object.keys(ACTS)) !== JSON.stringify(listed)) throw new Error(`Part 2's acts (${Object.keys(ACTS)}) are not the schema's (${listed})`);
// Annex A.2's code list row names the same acts with the same numbers as clause 5.5.
const codeRow = /^\| `acts` \| (.+) \|$/m.exec(part2.slice(part2.indexOf('### A.2 Code lists')));
if (!codeRow || codeRow[1] !== numbers.join(', ')) throw new Error(`Annex A.2's acts row is not clause 5.5's: ${codeRow?.[1]}`);

const S = {
  members: 'The members of a permit and their rules are those of OBT Part 2, clause 5 and Annex A. A checker refuses a permit with a member that Part 2 does not define.',
  acts: ACTS,
  no_amount: 'A permit holds no amount, price, limit, budget or count of deals, and a checker never reads one. How much an agent may spend is the business\'s own, in its private mandate.',
  mandate: 'The mandate is private: the business keeps it, and no OBT document carries a mandate, a part of one, or a limit from one.',
  dates: 'The agent may act from adm_nbf to adm_exp. The permit is valid as a credential from nbf to exp.',
  what_it_is_not: 'A permit is not a qualified attestation of a power to represent (eIDAS Annex VI), and is never issued, presented or relied on as one.',
  purpose: 'ts12.purpose is text for people: a checker shows it as data and never acts on its words.',
  presentation: 'In a call, the agent shows the permit with a key binding JWT signed by its cnf key, for the receiver, with the receiver\'s nonce (OBT Part 4). A deal step signed with the cnf key names the permit by its digest.',
  unknown_status: 'A status value a checker does not know means: do not rely on the permit.',
  status_values: {
    0: 'valid: the business has not cancelled the permit. Its dates still apply.',
    1: 'invalid: the business cancelled the permit. Do not rely on it. An invalid permit never becomes valid again.',
  },
};

export const typeMetadata = {
  vct: VCT,
  name: 'OBT Agent Permit v0',
  description: 'A statement that one outside agent may act for one business, for these acts, until this date. It holds no amount, and it is not a qualified power to represent.',
  display: [{
    locale: 'en',
    name: 'Agent Permit',
    description: 'This agent may act for this business, for these acts, until this date.',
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
