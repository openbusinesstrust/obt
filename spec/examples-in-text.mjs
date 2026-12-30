#!/usr/bin/env node
/**
 * The worked examples inside the spec's own text. Each example the spec holds as a file is shown twice in the Part
 * that explains it: as a card (what a person reads: each member by its name in words, its value as a person writes
 * it) and as JSON (what software reads). This file writes both between two markers in the Part, from the example
 * files alone, so the text never drifts from them.
 *
 *   node spec/examples-in-text.mjs          write every block
 *   node spec/examples-in-text.mjs --check  exit 1 when a Part's block is not what this file makes
 *
 * The names of a Business Key's, an Agent Permit's and a receipt's members are their type metadata's own labels
 * (`display`, SD-JWT VC type metadata): one source for a member's name. A deal step has no type metadata, so its
 * members' words are STEP_WORDS below, and every member of the step schema must have an entry there: a new member
 * can never go missing from a card unseen.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath } from 'node:url';

const SPEC = dirname(fileURLToPath(import.meta.url));
const MAKER = 'spec/examples-in-text.mjs';
const readJson = (p) => JSON.parse(readFileSync(join(SPEC, p), 'utf8'));
const TRY = 'https://openbusinesstrust.eu/#';

// ---------------------------------------------------------------------------------------------------------------
// How a person writes a value.

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];
/** `2027-01-14` → `14 January 2027` (day first). */
const dayOf = (iso) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
/** A NumericDate → `14 January 2027`, or `14 January 2027, 10:01 UTC` when it is not midnight. */
const timeOf = (seconds) => {
  const iso = new Date(seconds * 1000).toISOString();
  const hms = iso.slice(11, 19);
  if (hms === '00:00:00') return dayOf(iso);
  return `${dayOf(iso)}, ${hms.endsWith(':00') ? hms.slice(0, 5) : hms} UTC`;
};
/** An RFC 3339 time (`2027-01-14T10:01:03Z`) as timeOf writes it. */
const instantOf = (text) => timeOf(Date.parse(text) / 1000);
const SYMBOLS = { EUR: '€', USD: '$', GBP: '£' };
/** `1000.00` in EUR → `€1,000.00`; a currency with no symbol keeps its code after the number. */
const moneyOf = (amount, currency) => {
  const minus = amount.startsWith('-') ? '-' : '';
  const [int, frac] = amount.replace(/^-/, '').split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (frac === undefined ? '' : `.${frac}`);
  const symbol = SYMBOLS[currency];
  return symbol ? `${minus}${symbol}${grouped}` : `${minus}${grouped} ${currency}`;
};
/** A six-decimal number (`49.000000`) with its trailing zeros gone, kept to two decimals when it is money. */
const trimmed = (text, minDecimals = 0) => {
  const [int, frac = ''] = text.split('.');
  let f = frac.replace(/0+$/, '');
  while (f.length < minDecimals) f += '0';
  return f ? `${int}.${f}` : int;
};
const code = (text) => `\`${text}\``;
const yesNo = (v) => (v ? 'yes' : 'no');
/** A digest or a long random value, cut to its first 8 characters after its last `:`. */
const short = (text) => {
  const i = text.lastIndexOf(':');
  const tail = text.slice(i + 1);
  return tail.length > 12 ? `${text.slice(0, i + 1)}${tail.slice(0, 8)}…` : text;
};
/**
 * Each evidence kind of Part 1 Annex A.2, in words. The kinds are read from that table: a kind added there and not
 * here stops this file.
 */
const EVIDENCE_WORDS = {
  vies: 'a VIES check',
  'tax-register': 'a read of the tax register',
  'tax-portal-login': 'a tax portal login',
  kyc: 'a KYC check',
  ledger: "the issuer's own ledger",
  lei: 'a LEI record',
  'business-register': 'a read of the business register',
};
function evidenceKindsOfPart1() {
  const row = readFileSync(join(SPEC, 'obt-part1-business-key.md'), 'utf8').split('\n').find((l) => l.startsWith('| Evidence kinds |'));
  if (!row) throw new Error('Part 1 Annex A.2 has no row "Evidence kinds"');
  return [...row.matchAll(/`([a-z-]+)`/g)].map((m) => m[1]);
}
/** An evidence type's address (`.../evidence/tax-portal-login/v0`) in words. */
const evidenceWordsOf = (uri) => {
  const kind = uri.match(/\/evidence\/([a-z-]+)\/v0$/)?.[1];
  const words = kind && EVIDENCE_WORDS[kind];
  if (!words) throw new Error(`no words for the evidence type ${uri}`);
  return words;
};
/** A label inside a sentence: `Tax number` → `tax number`; `VAT number` keeps its capitals. */
const mid = (label) => (/^[A-Z][a-z]/.test(label) ? label[0].toLowerCase() + label.slice(1) : label);
/** An EU act's ELI in words (`http://data.europa.eu/eli/dir/2006/112/oj` → `Directive 2006/112`); else the code. */
const actOf = (act) => {
  const m = act.match(/^http:\/\/data\.europa\.eu\/eli\/(dir|reg|reg_impl|dec)\/(\d{4})\/(\d+)\/oj$/);
  if (!m) return code(act);
  const kind = { dir: 'Directive', reg: 'Regulation', reg_impl: 'Implementing Regulation', dec: 'Decision' }[m[1]];
  return `${kind} ${m[2]}/${m[3]}`;
};

// ---------------------------------------------------------------------------------------------------------------
// A member's name: its type metadata's label.

/** path (dotted; `*` for a list's member) → the label of the type metadata's `display` in English. */
function labelsOf(file) {
  const meta = readJson(file);
  const out = new Map();
  for (const c of meta.claims) {
    const label = c.display?.find((d) => d.locale === 'en')?.label;
    // A member path in the text is a path inside `obt` (Part 0 clause 9.1): a claim of `obt` is labelled by it too.
    const key = c.path.map((p) => (p === null ? '*' : p)).join('.');
    if (label) { out.set(key, label); if (c.path[0] === 'obt' && c.path.length > 1) out.set(key.slice(4), label); }
  }
  return (path) => {
    const label = out.get(path);
    if (label === undefined) throw new Error(`${file}: no label for ${path}`);
    return label;
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The two views.

const cell = (text) => String(text).replace(/\|/g, '\\|');
/** A card: a two-column table, each row a member's name and its value as a person writes it. */
const cardOf = (rows) => ['| Field | Value |', '| --- | --- |', ...rows.map(([k, v]) => `| ${cell(k)} | ${cell(v)} |`)].join('\n');
/** The JSON, folded on the spec site (`fold`; GitHub reads the first word, `json`, and shows it whole). */
const jsonOf = (value) => ['```json fold', JSON.stringify(value, null, 2), '```'].join('\n');
/** The checked members of a set: a member shows only once the example holds it, so no row says "none". */
const present = (obj, keys) => keys.filter((k) => obj[k] !== undefined);

/**
 * Throws when the example holds a top-level member that is neither on the card nor named as left off it: a new member
 * of the type can never go missing from the card unseen.
 */
function coverAll(file, claims, shown, leftOff) {
  const known = new Set([...shown, ...leftOff]);
  const missing = Object.keys(claims).filter((k) => !known.has(k));
  if (missing.length) throw new Error(`${file}: members on no card and on no left-off list: ${missing.join(', ')}`);
}

const issuerRows = (c, L) => [
  [c.iss ? L('iss') : L('iss_reg_id'), c.iss ? `${c.iss} (${code(c.iss_reg_id)})` : code(c.iss_reg_id)],
  [`${L('nbf')} / ${L('exp')}`, `${timeOf(c.nbf)} to ${timeOf(c.exp)}`],
];
const statusRow = (c, L) => [L('status'), `place ${c.status.status_list.idx} on the list at ${c.status.status_list.uri}`];
const keyRow = (c, L) => [L('cnf'), `a public key, ${c.cnf.jwk.kty} ${c.cnf.jwk.crv}: only the holder of its private key can show it`];

// ---------------------------------------------------------------------------------------------------------------
// The examples.

const KEY_FILE = 'business-key-v0/example-claims.json';
/** A credential's claims as the text names them (Part 0 clause 9.1): the top level and the members of `obt`, as one flat object. */
const flatOf = (signed) => { const { obt, ...top } = signed; return { ...top, ...obt }; };

function keyBlock() {
  const signedKey = readJson(KEY_FILE);
  const c = flatOf(signedKey);
  const L = labelsOf('business-key-v0/type-metadata.json');
  coverAll(KEY_FILE, c, ['iss', 'iss_reg_id', 'nbf', 'exp', 'cnf', 'status', 'business', 'facts', 'checked'],
    ['vct', 'vct#integrity', 'iat', 'rev_id']);
  const checkOf = (member) => {
    const ch = c.checked[member];
    if (!ch) return '';
    const how = ch.evidence ? `, by ${evidenceWordsOf(ch.evidence.type)}` : '';
    return ` · checked on ${dayOf(ch.as_of)} from ${code(ch.source)}${how}`;
  };
  const valueOf = (v) => (typeof v === 'boolean' ? yesNo(v) : typeof v === 'number' ? String(v) : v);
  const rows = [];
  for (const k of Object.keys(c.business)) {
    const v = c.business[k];
    const shown = k === 'legal_form' || k === 'country' ? code(v) : v;
    rows.push([L(`business.${k}`), `${shown}${checkOf(`business.${k}`)}`]);
  }
  for (const k of Object.keys(c.facts)) {
    const v = c.facts[k];
    rows.push([L(`facts.${k}`), `${typeof v === 'string' ? code(v) : valueOf(v)}${checkOf(`facts.${k}`)}`]);
  }
  rows.push(...issuerRows(c, L), keyRow(c, L), statusRow(c, L));
  return {
    card: cardOf(rows),
    json: jsonOf(signedKey),
    jsonWords: 'the claims after disclosure processing, every disclosure shown',
    tryAt: ['try-key', 'the Business Key tab'],
  };
}

const PERMIT_FILE = 'agent-permit-v0/example-claims.json';
function permitBlock() {
  // The permit's claims as the text names them: the top level and the members of `obt`, as one flat object.
  const signed = readJson(PERMIT_FILE);
  const { obt, ...top } = signed;
  const c = { ...top, ...obt };
  const L = labelsOf('agent-permit-v0/type-metadata.json');
  coverAll(PERMIT_FILE, c, ['iss_reg_id', 'nbf', 'exp', 'adm_nbf', 'adm_exp', 'cnf', 'status', 'agent', 'subAttrs', 'acts',
    'ts12', 'approval'], ['vct', 'vct#integrity', 'iat', 'rev_id']);
  const rows = [];
  for (const s of c.subAttrs) {
    const a = s.attrs;
    const facts = present(a, ['country', 'legal_form', 'tax_id']).map((k) => `${mid(L(`subAttrs.*.attrs.${k}`))} ${code(a[k])}`);
    rows.push([L('subAttrs'), `the Business Key ${code(short(s.sub_id))}; ${facts.join(', ')}`]);
  }
  rows.push([L('agent'), `${mid(L('agent.app'))} ${code(c.agent.app)}, ${mid(L('agent.client_id'))} ${code(c.agent.client_id)}`]);
  rows.push([L('acts'), c.acts.map(code).join(', ')]);
  rows.push([`${L('adm_nbf')} / ${L('adm_exp')}`, `${timeOf(c.adm_nbf)} to ${timeOf(c.adm_exp)}`]);
  if (c.ts12) {
    rows.push([L('ts12'), `"${c.ts12.purpose}", ${dayOf(c.ts12.start_date)} to ${dayOf(c.ts12.end_date)}, `
      + `${mid(L('ts12.reference_number'))} ${code(c.ts12.reference_number)}`]);
  }
  if (c.approval) rows.push([L('approval'), `${code(c.approval.how)}, ${instantOf(c.approval.time)}`]);
  rows.push(...issuerRows(c, L), keyRow(c, L), statusRow(c, L));
  return {
    card: cardOf(rows),
    json: jsonOf(signed),
    jsonWords: 'the claims after disclosure processing, the tax number disclosed',
    tryAt: ['try-permit', 'the Agent Permit tab'],
  };
}

const RECEIPT_FILE = 'receipt-v0/example-claims.json';
function receiptRows(c, L) {
  const d = c.document;
  const cur = d.currency;
  const rows = [
    [L('document'), `${mid(L('document.type'))} ${code(d.type)}, ${mid(L('document.number'))} ${code(d.number)}`],
    [L('document.issue_date'), dayOf(d.issue_date)],
  ];
  if (d.supply_date) rows.push([L('document.supply_date'), dayOf(d.supply_date)]);
  rows.push([`${L('document.net')} / ${L('document.vat')} / ${L('document.gross')}`,
    `${moneyOf(d.net, cur)} / ${moneyOf(d.vat, cur)} / ${moneyOf(d.gross, cur)}`]);
  if (d.line_count !== undefined) rows.push([L('document.line_count'), String(d.line_count)]);
  rows.push([L('document.file_sha256'), code(short(`sha256:${d.file_sha256}`))]);
  for (const side of ['seller', 'buyer']) {
    const p = c[side];
    const bits = [code(p.country)];
    if (p.is_business !== undefined) bits.push(p.is_business ? `a business (${code(p.business_proof)})` : 'a person');
    if (p.tax_id) bits.push(`${mid(L(`${side}.tax_id`))} ${p.tax_id}${p.vat_id_on_document ? ', on the document' : ''}`);
    rows.push([L(side), bits.join(', ')]);
  }
  rows.push([L('governing_state'), code(c.governing_state)]);
  c.decisions.forEach((x, i) => {
    const n = c.decisions.length > 1 ? ` ${i + 1}` : '';
    rows.push([`${L('decisions')}${n}`, `${x.lines === 'all' ? 'all lines' : `lines ${x.lines.join(', ')}`}: `
      + `${moneyOf(x.net, cur)} net, ${moneyOf(x.vat, cur)} VAT at ${x.rate}%, `
      + `${mid(L('decisions.*.vat_category'))} ${code(x.vat_category)}${x.vatex ? ` (${code(x.vatex)})` : ''}`]);
    rows.push([L('decisions.*.place_of_supply'), `${code(x.place_of_supply.country)} (${code(x.place_of_supply.rule)})`]);
    if (x.liability) rows.push([L('decisions.*.liability'), `the ${x.liability.who} (${code(x.liability.basis)})`]);
    rows.push([L('decisions.*.law'), x.law.map((l) => `${actOf(l.act)} Art. ${l.article}${l.reading ? ` (${l.reading.replace(/_/g, ' ')})` : ''}`).join('; ')]);
    // Each entry's legal reference, when it has one (OBT-RCP-5.5-37), as the annexes' tables show it.
    for (const l of x.law.filter((e) => e.ref)) rows.push([`${L('decisions.*.law.*.ref')} (${actOf(l.act)} Art. ${l.article})`, code(l.ref)]);
    if (x.basis) rows.push([L('decisions.*.basis'), x.basis.facts.map((f) => `${code(f.kind)} (${f.source.replace(/_/g, ' ')})`).join(', ')]);
    if (x.engine) rows.push([L('decisions.*.engine'), `${code(x.engine.id)} ${x.engine.version}`]);
  });
  if (c.withholding) rows.push([L('withholding'), c.withholding.applies ? 'applies' : `none (known at ${c.withholding.known_at})`]);
  for (const ch of c.checks ?? []) {
    const result = typeof ch.result === 'string' ? ch.result : Object.entries(ch.result).map(([k, v]) => `${k} ${v}`).join(', ');
    rows.push([`${L('checks')}: ${code(ch.what)}`, `${code(ch.source)}: ${result}, ${instantOf(ch.time)}`]);
  }
  for (const r of c.report ?? []) {
    rows.push([`${L('report')}: ${code(r.to)}`, `${code(r.regime)}, by the ${r.by}: ${r.result}, ${instantOf(r.time)}`]);
  }
  if (c.made_by) rows.push([L('made_by'), `${code(c.made_by.kind)} ${code(c.made_by.app)}, may issue: ${yesNo(c.made_by.may_issue)}`]);
  if (c.assurance) rows.push([L('assurance'), `the treatment is ${c.assurance.treatment}, under ${c.assurance.terms}`]);
  rows.push(...issuerRows(c, L), statusRow(c, L));
  return rows;
}
function receiptBlock() {
  const signedReceipt = readJson(RECEIPT_FILE);
  const c = flatOf(signedReceipt);
  const L = labelsOf('receipt-v0/type-metadata.json');
  coverAll(RECEIPT_FILE, c, ['iss', 'iss_reg_id', 'nbf', 'exp', 'status', 'document', 'seller', 'buyer', 'governing_state', 'decisions',
    'withholding', 'checks', 'report', 'made_by', 'assurance'],
  ['vct', 'vct#integrity', 'jti', 'iat', 'rev_id', 'code_lists', 'pt', 'replaces']);
  return {
    card: cardOf(receiptRows(c, L)),
    json: jsonOf(signedReceipt),
    jsonWords: 'the claims after disclosure processing, both tax numbers disclosed; the `pt` blocks are Part 7\'s',
    tryAt: ['try-receipt', 'the Receipt tab'],
  };
}

/** Part 7: the `pt` blocks of the same receipt. */
function ptBlock() {
  const c = flatOf(readJson(RECEIPT_FILE));
  const L = labelsOf('receipt-v0/type-metadata.json');
  const rows = Object.entries(c.pt).map(([k, v]) => [L(`pt.${k}`), code(v)]);
  c.decisions.forEach((x, i) => {
    if (!x.pt) return;
    for (const [k, v] of Object.entries(x.pt)) {
      rows.push([`${L('decisions')}${c.decisions.length > 1 ? ` ${i + 1}` : ''}: ${L(`decisions.*.pt.${k}`)}`, k === 'mention' ? `"${v}"` : code(v)]);
    }
  });
  return {
    card: cardOf(rows),
    json: jsonOf({ obt: { pt: c.pt, decisions: c.decisions.map((x) => ({ pt: x.pt })) } }),
    jsonWords: 'the `pt` blocks only; the whole receipt is in Part 3 Annex B',
    tryAt: ['try-receipt', 'the Receipt tab'],
  };
}

const ES_RECEIPT_FILE = 'receipt-v0/example-claims-es.json';
const DE_RECEIPT_FILE = 'receipt-v0/example-claims-de.json';
/**
 * Part 7, a country's Annex E: the country blocks of its example receipt (`cc`: `es`, `de`), and each decision's `law`
 * entries of that country's acts, with their `ref`; `adjective` names them in words (`Spanish`). `articleWord` is the
 * word that the country's own law puts before an article: `Art.` (Spain's «artículo»), `§` (Germany's «Paragraph»).
 */
function annexExampleBlock(file, cc, adjective, articleWord = 'Art.') {
  const c = flatOf(readJson(file));
  const L = labelsOf('receipt-v0/type-metadata.json');
  const isNational = (l) => l.act.startsWith(`${cc.toUpperCase()}-`);
  const rows = Object.entries(c[cc]).map(([k, v]) => [L(`${cc}.${k}`), code(v)]);
  c.decisions.forEach((x, i) => {
    const at = `${L('decisions')}${c.decisions.length > 1 ? ` ${i + 1}` : ''}`;
    for (const [k, v] of Object.entries(x[cc] ?? {})) rows.push([`${at}: ${L(`decisions.*.${cc}.${k}`)}`, k === 'mention' ? `"${v}"` : code(v)]);
    for (const l of x.law.filter(isNational)) {
      rows.push([`${at}: ${L('decisions.*.law')}`, `${code(l.act)} ${articleWord} ${l.article}${l.reading ? ` (${l.reading.replace(/_/g, ' ')})` : ''}`]);
      if (l.ref) rows.push([`${at}: ${L('decisions.*.law.*.ref')}`, code(l.ref)]);
    }
  });
  for (const [k, v] of Object.entries(c.withholding?.[cc] ?? {})) rows.push([`${L('withholding')}: ${L(`withholding.${cc}.${k}`)}`, code(v)]);
  const decisions = c.decisions.map((x) => ({ vat_category: x.vat_category, vatex: x.vatex, [cc]: x[cc], law: x.law.filter(isNational) }));
  return {
    card: cardOf(rows),
    json: jsonOf({ obt: { [cc]: c[cc], decisions, ...(c.withholding?.[cc] ? { withholding: { [cc]: c.withholding[cc] } } : {}) } }),
    jsonWords: `the \`${cc}\` blocks and each decision's category and ${adjective} \`law\` entries only`,
  };
}

const MANDATE_FILE = 'agent-permit-v0/example-mandate.json';
function mandateBlock() {
  return {
    card: null,
    json: jsonOf(readJson(MANDATE_FILE)),
    jsonWords: 'the same mandate as bytes of clause 11.2, as `agent-permit-v0/mandate-v0.schema.json` reads it',
    tryAt: null,
  };
}

const PRESENT_FILE = 'present-v0/example.json';
function presentBlock() {
  const p = readJson(PRESENT_FILE);
  const kb = p.http.kb_jwt;
  const rows = [
    ['Shown with', `the ${kb.on === 'key' ? 'Business Key' : kb.on}, in the ${code('OBT-Key')} field`],
    ['Signed with', `the holder key of the Business Key (${code(kb.header.alg)})`],
    ['For', kb.payload.aud],
    ['Made at', timeOf(kb.payload.iat)],
    ['Nonce', code(kb.payload.nonce)],
    ['Over the key as shown', code(short(`sha256:${kb.payload.sd_hash}`))],
    ['Over this call', `${code(short(kb.payload.obt.call))}: the method, the address and the fields of clause 4.2`],
  ];
  return {
    card: cardOf(rows),
    json: jsonOf({ header: kb.header, payload: kb.payload }),
    jsonWords: 'the KB-JWT of the HTTP call, its header and its payload',
    tryAt: null,
  };
}

const VECTOR_FILE = '../../../packages/obt-checker/fixtures/permit-vectors.json';
/** Part 6: one permit vector, its long values cut (the full entry is in the file). */
function vectorBlock() {
  const v = readJson(VECTOR_FILE).vectors[0];
  // A token (no space, over 80 characters) is cut; words never are.
  const cut = (k, x) => (typeof x === 'string' && x.length > 80 && !/\s/.test(x) ? `${x.slice(0, 40)}… (${x.length.toLocaleString('en')} characters)` : x);
  const rows = [
    ['Name', v.name],
    ['About', v.about],
    ['What goes in', `a permit as the agent shows it (${v.permit.length.toLocaleString('en')} characters), the checker's time `
      + `${instantOf(v.options.now)}, the act ${code(v.options.act)}, the checker's address and nonce, the answer for the Business Key`],
    ['What must come out', `${code(v.expect.verdict)}; codes: ${Object.keys(v.expect.codes).length ? Object.keys(v.expect.codes).map(code).join(', ') : 'none'}; complete: ${yesNo(v.expect.complete)}`],
  ];
  return {
    card: cardOf(rows),
    json: jsonOf(JSON.parse(JSON.stringify(v, cut))),
    jsonWords: 'the first entry; each token longer than 80 characters is cut to its first 40, and the file holds it whole',
    tryAt: ['try-permit', 'the Agent Permit tab'],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Part 11: the deals, a table of steps each, and each kind of step as JSON once.

const STEPS_FILE = 'signed-terms-v0/examples.json';
const KIND_ORDER = ['standing', 'request', 'quote', 'offer', 'order', 'accept', 'decline', 'sealed', 'deliver', 'confirm'];
/**
 * Each member of a deal step: how a person writes it, or null when the table shows it in a column of its own (kind,
 * from, to, iat), above the table (deal), or with another member (currency with an amount; period_end with
 * period_start). Every member of `deal-step-v0.schema.json` has an entry (checked).
 */
/** The units the deals use (UN/ECE Recommendation 20), in words: a unit a deal uses with no words here stops this file. */
const UNIT_WORDS = { C62: ['unit', 'units'], MIN: ['minute', 'minutes'] };
const unitOf = (unit, n) => {
  const w = UNIT_WORDS[unit];
  if (!w) throw new Error(`no words for the unit ${unit}`);
  return n === 1 ? w[0] : w[1];
};
/** Each payment means of the step schema, in words (checked against the schema's list). */
const MEANS_WORDS = { card: 'card', bank_transfer: 'bank transfer', direct_debit: 'direct debit', token: 'token' };

const STEP_WORDS = {
  kind: null,
  deal: null,
  from: null,
  to: null,
  iat: null,
  currency: null,
  period_end: null,
  answers: (v, x) => `answers ${x.stepName(v)}`,
  permit: () => 'signed by an outside agent with a permit',
  terms: (v, x) => `terms: ${x.documentName(v.digest)}`,
  terms_form: (v) => (v === 'obt-text-1' ? 'a clean text' : code(v)),
  terms_uri: (v) => `published at ${v}`,
  terms_name: (v) => `"${v}"`,
  terms_version: (v) => `version ${v}`,
  status: () => 'a status entry',
  unit: null,
  amount: (v, x) => `amount ${moneyOf(v, x.payload.currency)}`,
  unit_price: (v, x) => `${moneyOf(trimmed(v, 2), x.payload.currency)} a ${unitOf(x.payload.unit, 1)}`,
  quantity: (v, x) => `${trimmed(v)} ${unitOf(x.payload.unit, Number(v))}`,
  cap: (v, x) => `at most ${moneyOf(v, x.payload.currency)}`,
  payer: (v, x) => `paid by the ${x.who(v)}`,
  payment_days: (v) => (v === 0 ? 'paid at once' : `paid in ${v} days`),
  payment_methods: (v) => `by ${v.map((m) => (m.asset ? `${MEANS_WORDS[m.means]} ${code(short(m.asset))}` : MEANS_WORDS[m.means])).join(' or ')}`,
  governing_law: (v) => `law ${code(v)}`,
  negotiable: (v) => (v ? 'negotiable' : 'not negotiable'),
  deliver_by: (v) => `deliver by ${timeOf(v)}`,
  until: (v) => `open until ${timeOf(v)}`,
  seal: (v, x) => `opens the sealed ${x.stepName(v)}`,
  sealed_until: (v) => `sealed until ${timeOf(v)}`,
  salt: () => 'a salt',
  ref: (v) => `reference ${code(short(v))}`,
  settles: (v) => `settles ${v.map(code).join(', ')}`,
  rail_ref: (v) => `the payment rail's reference ${code(short(v))}`,
  period_start: (v, x) => `for ${timeOf(v)} to ${timeOf(x.payload.period_end)}`,
  total: (v, x) => `total ${moneyOf(v, x.payload.currency)}`,
  parts: (v) => `${v.length} part notes`,
  commitment: (v) => `a commitment ${code(short(v))}`,
  document: (v) => `with the transport document ${code(short(v))}`,
  follows: (v, x) => `follows ${x.stepName(v)}`,
};

/** A step's members, as the text names them, from its payload as signed (Part 0 clause 9.1: `obt` and the top names). */
const membersOf = (signed) => {
  const { obt, ...top } = signed;
  return { ...obt, ...top };
};

function stepWorld() {
  const ex = readJson(STEPS_FILE);
  const schema = readJson('signed-terms-v0/deal-step-v0.schema.json');
  const { obt, ...topProps } = schema.properties;
  const props = { ...obt.properties, ...topProps };
  const unknown = Object.keys(props).filter((k) => !(k in STEP_WORDS));
  if (unknown.length) throw new Error(`STEP_WORDS has no entry for: ${unknown.join(', ')}`);
  const means = props.payment_methods.items.properties.means.enum;
  const offMeans = [...means.filter((m) => !(m in MEANS_WORDS)), ...Object.keys(MEANS_WORDS).filter((m) => !means.includes(m))];
  if (offMeans.length) throw new Error(`MEANS_WORDS and the step schema differ: ${offMeans.join(', ')}`);
  const names = new Map(ex.placeholders.map((p) => [p.value, p.name.split(':')[0]]));
  const docs = new Map(ex.documents.map((d) => [d.digest, d.name.replace(/:$/, '')]));
  return { ex, names, docs };
}

function dealBlock(world, deal) {
  const steps = new Map(deal.steps.map((s) => [s.step_digest, s.name]));
  const rows = deal.steps.map((s) => {
    const x = {
      payload: membersOf(s.payload),
      stepName: (d) => (steps.has(d) ? steps.get(d) : `a step of another deal (${code(short(d))})`),
      documentName: (d) => (world.docs.has(d) ? world.docs.get(d) : code(short(d))),
      who: (k) => world.names.get(k) ?? code(short(k)),
    };
    const said = Object.entries(x.payload).map(([k, v]) => {
      const words = STEP_WORDS[k];
      if (words === undefined) throw new Error(`${deal.id} ${s.name}: member ${k} has no words`);
      return words === null ? null : words(v, x);
    }).filter((w) => w !== null);
    return `| ${s.name} | ${cell(s.sent_by)} | ${code(x.payload.kind)} | ${cell(timeOf(x.payload.iat))} | ${cell(said.join('; '))} |`;
  });
  return ['| Step | Sent by | Kind | Signed | What it says |', '| --- | --- | --- | --- | --- |', ...rows].join('\n');
}

function kindsBlock(world) {
  const out = [];
  for (const kind of KIND_ORDER) {
    const hit = world.ex.deals.flatMap((d) => d.steps.map((s) => ({ d, s }))).find(({ s }) => membersOf(s.payload).kind === kind);
    if (!hit) {
      out.push(`${code(kind)}: no deal of this annex has one yet.`);
      continue;
    }
    out.push(`${code(kind)}, as ${hit.s.name} of deal ${hit.d.id}:`, '', jsonOf(hit.s.payload));
    out.push('');
  }
  return out.join('\n').replace(/\n+$/, '');
}

// ---------------------------------------------------------------------------------------------------------------
// Part 0: where each example is.

const INDEX_ROWS = [
  ['Part 1, Annex B', 'A Business Key: a Portuguese sole trader', `${TRY}try-key`],
  ['Part 2, Annex B', 'An Agent Permit for an agent of that sole trader', `${TRY}try-permit`],
  ['Part 2, Annex C.10', 'A mandate, with its answers', null],
  ['Part 3, Annex B', 'A Compliance Receipt: a service sold to a German business, reverse-charged', `${TRY}try-receipt`],
  ['Part 4, Annex A', 'A call with its proof (HTTP, MCP and A2A)', null],
  ['Part 6, clause 6.9', 'A test vector: a permit and the answer the check must give', `${TRY}try-permit`],
  ['Part 7, Annex E', 'The Portuguese blocks of that receipt', `${TRY}try-receipt`],
  ['Part 11, Annex A', 'Eight deals, step by step, and each kind of step as JSON', `${TRY}try-step`],
];
function indexBlock() {
  return ['| Where | The example | Try it |', '| --- | --- | --- |',
    ...INDEX_ROWS.map(([where, what, at]) => `| ${where} | ${what} | ${at ? `[on the OBT page](${at})` : '-'} |`)].join('\n');
}

// ---------------------------------------------------------------------------------------------------------------
// The blocks, each in its Part.

/** A card and its JSON as one block of text. */
function viewsOf({ card, json, jsonWords, tryAt }, from) {
  const out = [];
  if (card) {
    const tryWords = tryAt ? ` Try it: [${tryAt[1]}](${TRY}${tryAt[0]}) of the OBT page.` : '';
    out.push(`**As a person reads it.**${tryWords}`, '', card, '');
  }
  out.push(`**As software reads it** (${jsonWords}; from ${code(from)}).`, '', json);
  return out.join('\n');
}

function blocks() {
  const world = stepWorld();
  const list = [
    ['obt-part0-overview.md', 'index', indexBlock()],
    ['obt-part1-business-key.md', 'key', viewsOf(keyBlock(), KEY_FILE)],
    ['obt-part2-agent-permit.md', 'permit', viewsOf(permitBlock(), PERMIT_FILE)],
    ['obt-part2-agent-permit.md', 'mandate', viewsOf(mandateBlock(), MANDATE_FILE)],
    ['obt-part3-compliance-receipt.md', 'receipt', viewsOf(receiptBlock(), RECEIPT_FILE)],
    ['obt-part4-present-outline.md', 'present', viewsOf(presentBlock(), PRESENT_FILE)],
    ['obt-part6-checking-and-tests.md', 'vector', viewsOf(vectorBlock(), 'packages/obt-checker/fixtures/permit-vectors.json')],
    ['obt-part7-pt-annex.md', 'pt', viewsOf(ptBlock(), RECEIPT_FILE)],
    ['obt-part7-es-annex.md', 'es', viewsOf(annexExampleBlock(ES_RECEIPT_FILE, 'es', 'Spanish'), ES_RECEIPT_FILE)],
    ['obt-part7-de-annex.md', 'de', viewsOf(annexExampleBlock(DE_RECEIPT_FILE, 'de', 'German', '§'), DE_RECEIPT_FILE)],
  ];
  for (const deal of world.ex.deals) list.push(['obt-part11-signed-terms.md', `deal ${deal.id}`, dealBlock(world, deal)]);
  list.push(['obt-part11-signed-terms.md', 'kinds', kindsBlock(world)]);
  return list;
}

const begin = (id) => `<!-- begin example ${id}: made by ${MAKER}; never edit by hand -->`;
const end = (id) => `<!-- end example ${id} -->`;

/**
 * Each Part that holds an example, as this file makes it: file name → the whole text with every block filled.
 * Writes nothing (the drift test reads it).
 */
export function partsAsMade() {
  const kinds = evidenceKindsOfPart1();
  const off = [...kinds.filter((k) => !(k in EVIDENCE_WORDS)), ...Object.keys(EVIDENCE_WORDS).filter((k) => !kinds.includes(k))];
  if (off.length) throw new Error(`EVIDENCE_WORDS and Part 1 Annex A.2 differ: ${off.join(', ')}`);
  const byFile = new Map();
  for (const [file, id, body] of blocks()) {
    if (!byFile.has(file)) byFile.set(file, readFileSync(join(SPEC, file), 'utf8'));
    const text = byFile.get(file);
    const b = begin(id);
    const e = end(id);
    const i = text.indexOf(b);
    const j = text.indexOf(e);
    if (i < 0 || j < i || text.indexOf(b, i + 1) >= 0) throw new Error(`${file}: the markers of example ${id} are missing, out of order or twice`);
    byFile.set(file, `${text.slice(0, i + b.length)}\n\n${body}\n\n${text.slice(j)}`);
  }
  return byFile;
}

/** The try links of the blocks: each `#try-…` id a card links to (the drift test finds each on the OBT page). */
export function tryIdsLinked() {
  return [...new Set([...INDEX_ROWS.map((r) => r[2]), ...[keyBlock, permitBlock, receiptBlock, ptBlock, vectorBlock].map((f) => `${TRY}${f().tryAt[0]}`)]
    .filter(Boolean).map((u) => u.slice(TRY.length)))];
}

function main() {
  const check = process.argv.includes('--check');
  const byFile = partsAsMade();
  const stale = [];
  for (const [file, text] of byFile) {
    if (readFileSync(join(SPEC, file), 'utf8') === text) continue;
    stale.push(file);
    if (!check) writeFileSync(join(SPEC, file), text);
  }
  if (check) {
    if (stale.length) {
      console.error(`not what ${MAKER} makes: ${stale.join(', ')} (run node ${MAKER})`);
      process.exit(1);
    }
    console.log(`${byFile.size} Parts: every example block is what ${MAKER} makes`);
  } else {
    console.log(stale.length ? `wrote ${stale.join(', ')}` : 'nothing to write');
  }
}

// Run only as a command: a test imports this file and must write nothing.
if (process.argv[1] && fileURLToPath(import.meta.url) === resolvePath(process.argv[1])) main();
