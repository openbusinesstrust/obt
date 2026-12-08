// Writes the three published files of the mandate's closed ODRL profile (Part 2 OBT-PMT-11.2-28), from Part 2's own
// tables of clause 11.2, so they cannot drift from the text:
//   - mandate-profile-v0.ttl: the profile document, served at https://openbusinesstrust.eu/ns/mandate/v0.ttl. Each term
//     the profile adds is defined as ODRL 2.2 Information Model clause 3.3 asks (an instance or a property, a SKOS
//     concept with a definition); each term it adopts from the ODRL Common Vocabulary is named with the meaning
//     clause 11.2 gives it.
//   - mandate-v0.jsonld: the JSON-LD context, served at https://openbusinesstrust.eu/ns/mandate/v0.jsonld.
//   - mandate-profile-v0.html: the same terms as a static page for people (no script), served at the profile IRI and at
//     .../v0/terms, one anchor per term (its local name), so that .../v0/terms#amount lands on obt:amount. It names the
//     two files above as its alternates. (The site's host sets a file's type from its extension only.)
// A checker never fetches any of them (11.2-01): a mandate is read as its bytes, its @context compared as strings.
// Run: node mandate-profile.mjs            (writes the three files)
//      node mandate-profile.mjs --check    (writes nothing; exit 1 when a file on disk is not what this script writes)
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const PART2 = join(here, '../obt-part2-agent-permit.md');
export const PROFILE = 'https://openbusinesstrust.eu/ns/mandate/v0';
export const PROFILE_FILE = join(here, 'mandate-profile-v0.ttl');
export const CONTEXT_FILE = join(here, 'mandate-v0.jsonld');
export const PAGE_FILE = join(here, 'mandate-profile-v0.html');
const PART2_PAGE = 'https://openbusinesstrust.eu/spec/part-2';
const SCHEMA_URL = 'https://openbusinesstrust.eu/spec/agent-permit-v0/mandate-v0.schema.json';
const MEDIA = (t) => `https://www.iana.org/assignments/media-types/${t}`;
const PREFIXES = {
  odrl: 'http://www.w3.org/ns/odrl/2/', owl: 'http://www.w3.org/2002/07/owl#', rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#',
  rdfs: 'http://www.w3.org/2000/01/rdf-schema#', skos: 'http://www.w3.org/2004/02/skos/core#', xsd: 'http://www.w3.org/2001/XMLSchema#',
};

/** The rows of the table that follows `lead` in clause 11.2, as arrays of cells. */
function tableAfter(text, lead) {
  const at = text.indexOf(lead);
  if (at < 0) throw new Error(`Part 2 clause 11.2 has no "${lead}"`);
  const lines = text.slice(at).split('\n');
  const start = lines.findIndex((l) => l.startsWith('| '));
  const rows = [];
  for (const l of lines.slice(start + 2)) {
    if (!l.startsWith('| ')) break;
    rows.push(l.slice(2, -2).split(' | ').map((c) => c.trim()));
  }
  return rows;
}
const plain = (s) => s.replace(/`/g, '').replace(/\s+/g, ' ').trim();
const lit = (s) => `"${plain(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"@en`;
const local = (term) => term.replace(/^obt:/, '');

/** A table cell as a definition: no code marks, no references in brackets, no leading term. */
const defOf = (cell, term) => plain(cell).replace(/\s*\(\[[0-9i.]+\][^)]*\)/g, '').replace(/\s*\[[0-9i.]+\]/g, '').replace(new RegExp(`^${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: `), '').trim();
export const TERMS = `${PROFILE}/terms#`;
/** The day this version of the profile was issued (Part 2's history: the profile's first version). */
const ISSUED = '2026-12-06';
/** The profile's collections, one per kind of term. */
const COLLECTIONS = [
  { id: 'Classes', label: 'The classes of the profile' }, { id: 'Properties', label: 'The members of a mandate and of an approver' },
  { id: 'Actions', label: 'The actions of the profile' }, { id: 'LeftOperands', label: 'The left operands of the profile' },
  { id: 'Individuals', label: 'The target and the own party' }, { id: 'AdoptedTerms', label: 'The terms adopted from the ODRL Common Vocabulary' },
];
/** Each member's domain and range ([24] clause 3.3). */
const DOMAIN_RANGE = {
  'obt:replaces': ['obt:Mandate', 'xsd:anyURI'], 'obt:approvers': ['obt:Mandate', 'odrl:Party'], 'obt:approvalsNeeded': ['obt:Mandate', 'xsd:integer'],
  'obt:onSilence': ['obt:Mandate', 'xsd:string'], 'obt:method': ['odrl:Party', 'xsd:string'], 'obt:publicKey': ['odrl:Party', 'rdf:JSON'],
  'obt:origin': ['odrl:Party', 'xsd:anyURI'], 'obt:rpId': ['odrl:Party', 'xsd:string'],
};
/** The ODRL Common Vocabulary terms close to the profile's own, which keep their own meaning. */
const CLOSE_MATCH = { 'obt:amount': 'odrl:payAmount', 'obt:checkTime': 'odrl:dateTime' };

/** Both files' text, from Part 2 as it is now. */
export function profileFiles(part2Text = readFileSync(PART2, 'utf8')) {
  const clause = part2Text.slice(part2Text.indexOf('### 11.2 The mandate'), part2Text.indexOf('### 11.3 '));
  const policy = tableAfter(clause, 'The policy has exactly these members');
  const rule = tableAfter(clause, 'A rule has exactly these members');
  const operands = tableAfter(clause, 'In this table, the terms of a step');
  const cell = (rows, member) => rows.find((r) => r[0].startsWith(`\`${member}\``))[2];
  const defs = [];
  const add = (term, kinds, definition, extra = []) => defs.push({ term, kinds, definition, extra });
  add('obt:Mandate', ['rdfs:Class', 'owl:Class'], defOf(cell(policy, '@type'), 'obt:Mandate'),
    ['rdfs:subClassOf odrl:Policy', 'owl:disjointWith odrl:Agreement, odrl:Offer, odrl:Privacy, odrl:Request, odrl:Ticket, odrl:Assertion']);
  add('obt:MandatePermission', ['rdfs:Class', 'owl:Class'], `A permission of a mandate: it has exactly the members of 11.2-14 to 11.2-19. ${defOf(cell(rule, 'duty'), 'duty')}`, ['rdfs:subClassOf odrl:Permission', 'owl:disjointWith obt:MandateProhibition, odrl:Duty']);
  add('obt:MandateProhibition', ['rdfs:Class', 'owl:Class'], 'A prohibition of a mandate: it has exactly the members of 11.2-14 to 11.2-18, and no duty or remedy.', ['rdfs:subClassOf odrl:Prohibition', 'owl:disjointWith obt:MandatePermission, odrl:Duty']);
  add('obt:MandateConstraint', ['rdfs:Class', 'owl:Class'], 'A constraint of a mandate: exactly uid, leftOperand, operator, rightOperand, and unit for money; no dataType, status, rightOperandReference or logical operand.', ['rdfs:subClassOf odrl:Constraint']);
  add('obt:sign', ['odrl:Action', 'owl:NamedIndividual'], defOf(cell(rule, 'action'), 'obt:sign'), ['odrl:includedIn odrl:use']);
  for (const [c, , form] of policy) {
    for (const m of c.split(', ').map((x) => x.replace(/`/g, ''))) {
      if (m.startsWith('obt:')) add(m, ['rdf:Property'], defOf(form, m));
    }
  }
  // An approver's own members, from the parts of the `obt:approvers` row ("`obt:method`, its approval method; ...").
  const approvers = cell(policy, 'obt:approvers');
  for (const part of approvers.slice(approvers.indexOf('An approver has exactly:') + 24).split(/; (?:and )?/)) {
    const m = /^`(obt:[A-Za-z]+)`, (.*)$/.exec(part.trim());
    if (m) add(m[1], ['rdf:Property'], `Of an approver: ${defOf(m[2].replace(/\. \[PRIV\]$/, '').replace(/\.$/, ''), m[1])}.`);
  }
  for (const [c, ops, value] of operands) {
    for (const m of c.split(', ').map((x) => x.replace(/`/g, ''))) {
      if (m.startsWith('obt:')) add(m, ['odrl:LeftOperand', 'owl:NamedIndividual'], `${defOf(value, m).replace(/\.$/, '')}. Operators: ${plain(ops)}.`);
    }
  }
  const sentenceWith = (text, mark) => plain(text).split(/(?<=\.) /).find((x) => x.includes(mark)).replace(/^https:\/\/\S+#\w+: /, '');
  const lines = [
    '# The closed ODRL 2.2 profile of an OBT mandate (OBT Part 2 clause 11.2).',
    '# Made by agent-permit-v0/mandate-profile.mjs from the tables of Part 2 clause 11.2: never edit.',
    `@prefix obt: <${TERMS}> .`,
    '@prefix odrl: <http://www.w3.org/ns/odrl/2/> .',
    '@prefix owl: <http://www.w3.org/2002/07/owl#> .',
    '@prefix prof: <http://www.w3.org/ns/dx/prof/> .',
    '@prefix rdf: <http://www.w3.org/1999/02/22-rdf-syntax-ns#> .',
    '@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .',
    '@prefix role: <http://www.w3.org/ns/dx/prof/role/> .',
    '@prefix skos: <http://www.w3.org/2004/02/skos/core#> .',
    '',
    '@prefix dct: <http://purl.org/dc/terms/> .',
    '@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .',
    '',
    'skos:definition a owl:AnnotationProperty .',
    'skos:note a owl:AnnotationProperty .',
    'skos:member a owl:AnnotationProperty .',
    'skos:closeMatch a owl:AnnotationProperty .',
    'dct:title a owl:AnnotationProperty .',
    'dct:creator a owl:AnnotationProperty .',
    'dct:issued a owl:AnnotationProperty .',
    'dct:license a owl:AnnotationProperty .',
    'dct:format a owl:AnnotationProperty .',
    'prof:hasResource a owl:AnnotationProperty .',
    'prof:isProfileOf a owl:AnnotationProperty .',
    'prof:hasToken a owl:AnnotationProperty .',
    '',
    `<${PROFILE}> a owl:Ontology, prof:Profile, skos:Collection ;`,
    '  rdfs:label "OBT mandate, version 0"@en ;',
    '  dct:title "The mandate of an OBT business: a closed ODRL 2.2 profile"@en ;',
    '  dct:creator "The OBT editors" ;',
    `  dct:issued "${ISSUED}" ;`,
    '  owl:versionInfo "0" ;',
    '  dct:license <https://creativecommons.org/licenses/by/4.0/> ;',
    '  prof:isProfileOf <http://www.w3.org/ns/odrl/2/core> ;',
    '  prof:hasToken "obt-mandate-v0" ;',
    '  prof:hasResource',
    `    [ a prof:ResourceDescriptor ; prof:hasRole role:specification ; prof:hasArtifact <${PART2_PAGE}> ; dct:format <${MEDIA('text/html')}> ],`,
    `    [ a prof:ResourceDescriptor ; prof:hasRole role:vocabulary ; prof:hasArtifact <${PROFILE}.ttl> ; dct:format <${MEDIA('text/turtle')}> ],`,
    `    [ a prof:ResourceDescriptor ; prof:hasRole role:guidance ; prof:hasArtifact <${PROFILE}.jsonld> ; dct:format <${MEDIA('application/ld+json')}> ],`,
    `    [ a prof:ResourceDescriptor ; prof:hasRole role:schema ; prof:hasArtifact <${SCHEMA_URL}> ; dct:format <${MEDIA('application/json')}> ] ;`,
    '  skos:note "A closed profile: a term or member Part 2 clause 11.2 does not list is refused. It changes only with a new IRI."@en ;',
    `  skos:member ${COLLECTIONS.map((c) => `obt:${c.id}`).join(', ')} .`,
    '',
  ];
  // One SKOS collection per kind of term ([i.10] clause 6.3), each a member of the profile's collection.
  const kindOf = (d) => (d.kinds.includes('odrl:LeftOperand') ? 'LeftOperands' : d.kinds.includes('odrl:Action') ? 'Actions'
    : d.kinds.includes('rdfs:Class') ? 'Classes' : 'Properties');
  for (const c of COLLECTIONS) {
    const members = c.id === 'AdoptedTerms' ? ['odrl:obtainConsent', 'odrl:consentingParty']
      : c.id === 'Individuals' ? [`<${TERMS}step>`, `<${TERMS}own>`]
        : defs.filter((d) => kindOf(d) === c.id).map((d) => d.term);
    lines.push(`obt:${c.id} a skos:Collection ;`, `  rdfs:label "${c.label}"@en ;`, `  skos:member ${members.join(', ')} .`, '');
  }
  for (const d of defs) {
    lines.push(`${d.term} a ${[...d.kinds, 'skos:Concept'].join(', ')} ;`);
    for (const e of d.extra) lines.push(`  ${e} ;`);
    if (d.kinds.includes('rdf:Property')) {
      const [domain, range] = DOMAIN_RANGE[d.term] ?? ['obt:Mandate', 'rdfs:Resource'];
      lines.push(`  rdfs:domain ${domain} ;`, `  rdfs:range ${range} ;`);
    }
    if (CLOSE_MATCH[d.term]) lines.push(`  skos:closeMatch ${CLOSE_MATCH[d.term]} ;`);
    lines.push(`  rdfs:label "${local(d.term)}"@en ;`, `  skos:definition ${lit(d.definition)} ;`, `  rdfs:isDefinedBy <${PROFILE}> .`, '');
  }
  const individuals = [
    { name: 'step', type: 'odrl:Asset', definition: sentenceWith(cell(rule, 'target'), '#step') },
    { name: 'own', type: 'odrl:Party', definition: `The business's own software: ${sentenceWith(cell(rule, 'assignee'), '#own')}` },
  ];
  lines.push(`<${TERMS}step> a odrl:Asset, owl:NamedIndividual, skos:Concept ;`, '  rdfs:label "step"@en ;', `  skos:definition ${lit(individuals[0].definition)} ;`, `  rdfs:isDefinedBy <${PROFILE}> .`, '');
  lines.push(`<${TERMS}own> a odrl:Party, owl:NamedIndividual, skos:Concept ;`, '  rdfs:label "own"@en ;', `  skos:definition ${lit(individuals[1].definition)} ;`, `  rdfs:isDefinedBy <${PROFILE}> .`);
  const ttl = `${lines.join('\n')}\n`;
  const context = {
    '@context': {
      '@version': 1.1,
      obt: TERMS,
      odrl: 'http://www.w3.org/ns/odrl/2/',
      unit: { '@id': 'odrl:unit', '@type': '@id' },
      'obt:replaces': { '@type': '@id' },
      'dct:replaces': { '@type': '@id' },
      'obt:approvers': { '@container': '@set' },
      'obt:publicKey': { '@type': '@json' },
    },
  };
  const collections = COLLECTIONS.map((c) => ({ ...c, members: c.id === 'AdoptedTerms' ? ['odrl:obtainConsent', 'odrl:consentingParty']
    : c.id === 'Individuals' ? individuals.map((x) => `obt:${x.name}`) : defs.filter((d) => kindOf(d) === c.id).map((d) => d.term) }));
  return { ttl, jsonld: `${JSON.stringify(context, null, 2)}\n`, html: pageOf(defs, individuals, collections) };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A prefixed name as a link: the profile's own terms to their anchor on this page, every other to its IRI. */
function linkOf(curie) {
  const [prefix, name] = curie.split(':');
  const href = prefix === 'obt' ? `#${name}` : `${PREFIXES[prefix] ?? ''}${name}`;
  if (prefix !== 'obt' && !PREFIXES[prefix]) throw new Error(`no IRI for the prefix of ${curie}`);
  return `<a href="${esc(href)}"><code>${esc(curie)}</code></a>`;
}
const EXTRA_LABELS = { 'rdfs:subClassOf': 'Subclass of', 'owl:disjointWith': 'Disjoint with', 'odrl:includedIn': 'Included in' };

/** The page for people: the profile's metadata, its six collections, and one section per term, anchored by its name. */
function pageOf(defs, individuals, collections) {
  const ids = new Set();
  const anchor = (id) => { if (ids.has(id)) throw new Error(`two anchors ${id}`); ids.add(id); return id; };
  const row = (dt, dd) => `<dt>${dt}</dt><dd>${dd}</dd>`;
  const term = (curie, types, definition, more) => [
    `<section id="${anchor(local(curie))}">`,
    `<h3><code>${esc(curie)}</code></h3>`,
    `<p>${esc(plain(definition))}</p>`,
    '<dl>',
    row('IRI', `<code>${esc(TERMS + local(curie))}</code>`),
    row('Type', types.map(linkOf).join(', ')),
    ...more,
    '</dl>',
    '</section>',
  ].join('\n');
  const PAGE_STYLE = 'body{font:16px/1.5 system-ui,sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem}section{border-top:1px solid #ccc;margin-top:1rem}dt{font-weight:600}dd{margin:0 0 .5rem 1.5rem}';
  const out = [
    '<!DOCTYPE html>',
    '<!-- Made by agent-permit-v0/mandate-profile.mjs from the tables of OBT Part 2 clause 11.2: never edit. -->',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>OBT mandate, version 0: a closed ODRL 2.2 profile</title>',
    `<link rel="canonical" href="${PROFILE}">`,
    `<link rel="alternate" type="text/turtle" href="${PROFILE}.ttl">`,
    `<link rel="alternate" type="application/ld+json" href="${PROFILE}.jsonld">`,
    '<meta name="color-scheme" content="light">',
    // The site's rule for every page (no script here, so none may run): nothing loads but this one style block.
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'sha256-${createHash('sha256').update(PAGE_STYLE, 'utf8').digest('base64')}'; base-uri 'none'; form-action 'none'">`,
    `<style>${PAGE_STYLE}</style>`,
    '</head>',
    '<body>',
    '<h1>The mandate of an OBT business: a closed ODRL 2.2 profile</h1>',
    '<p>The terms of the closed ODRL 2.2 profile that a mandate of an OBT business uses. The rules that read them are in',
    `<a href="${PART2_PAGE}">OBT Part 2 clause 11.2</a>. A term or a member that clause does not list is refused. The profile`,
    'changes only with a new IRI.</p>',
    '<dl>',
    row('Profile IRI', `<code>${PROFILE}</code>`),
    row('Version', '0'),
    row('Issued', ISSUED),
    row('Made by', 'The OBT editors'),
    row('Licence', '<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'),
    row('A profile of', '<a href="http://www.w3.org/ns/odrl/2/core">ODRL 2.2</a>'),
    row('Term namespace', `<code>${TERMS}</code>`),
    row('Profile document', `<a href="${PROFILE}.ttl">${PROFILE}.ttl</a> (Turtle)`),
    row('JSON-LD context', `<a href="${PROFILE}.jsonld">${PROFILE}.jsonld</a>`),
    row('Schema', `<a href="${SCHEMA_URL}">mandate-v0.schema.json</a>`),
    '</dl>',
    '<h2>The terms, by kind</h2>',
  ];
  for (const c of collections) {
    out.push(`<section id="${anchor(c.id)}">`, `<h3>${esc(c.label)}</h3>`, '<ul>');
    for (const m of c.members) out.push(`<li>${linkOf(m)}</li>`);
    out.push('</ul>', '</section>');
  }
  out.push('<h2>Each term</h2>');
  for (const d of defs) {
    const more = [];
    for (const e of d.extra) {
      const [pred, objects] = [e.slice(0, e.indexOf(' ')), e.slice(e.indexOf(' ') + 1)];
      more.push(row(EXTRA_LABELS[pred] ?? esc(pred), objects.split(', ').map(linkOf).join(', ')));
    }
    if (d.kinds.includes('rdf:Property')) {
      const [domain, range] = DOMAIN_RANGE[d.term] ?? ['obt:Mandate', 'rdfs:Resource'];
      more.push(row('Domain', linkOf(domain)), row('Range', linkOf(range)));
    }
    if (CLOSE_MATCH[d.term]) more.push(row('Close to', `${linkOf(CLOSE_MATCH[d.term])}, which keeps its own meaning`));
    out.push(term(d.term, d.kinds, d.definition, more));
  }
  for (const x of individuals) out.push(term(`obt:${x.name}`, [x.type, 'owl:NamedIndividual'], x.definition, []));
  out.push('</body>', '</html>', '');
  return out.join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { ttl, jsonld, html } = profileFiles();
  if (process.argv.includes('--check')) {
    let stale = false;
    for (const [file, text] of [[PROFILE_FILE, ttl], [CONTEXT_FILE, jsonld], [PAGE_FILE, html]]) {
      let disk = null;
      try { disk = readFileSync(file, 'utf8'); } catch { /* missing */ }
      if (disk !== text) { console.error(`${file} is not what mandate-profile.mjs writes: run node mandate-profile.mjs`); stale = true; }
    }
    process.exit(stale ? 1 : 0);
  }
  writeFileSync(PROFILE_FILE, ttl);
  writeFileSync(CONTEXT_FILE, jsonld);
  writeFileSync(PAGE_FILE, html);
  console.log(`wrote ${PROFILE_FILE}, ${CONTEXT_FILE} and ${PAGE_FILE}`);
}
