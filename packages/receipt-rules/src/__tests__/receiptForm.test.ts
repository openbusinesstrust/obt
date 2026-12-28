/**
 * OBT Part 3 OBT-RCP-5.1-12: a rule reads a member only in its form. A member out of its form is refused for its form
 * alone, and no other rule reads it.
 *
 * What that means for a checker's answer, and what this file holds, on the receipts that the schema takes as they are
 * (the valid claim vectors of the specification, the broken ones that a rule alone refuses, and the receipts of MORE):
 *   1. When ONE member is put out of its form, taken away, added out of its form, given a name out of its form, or
 *      moved or copied to the other level, the schema refuses the receipt there, and no rule says anything that it did
 *      not say before.
 *   2. A rule is silent only on a member that it reads: the table READS names, for each rule, the members whose form it
 *      needs. With any other member out of its form, each failure of the receipt is still there.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims } from '../receiptCheck.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
/** The spec's `receipt-v0` folder: the first `spec/receipt-v0` with a vectors file, at most three folders down from the repository root. */
function specReceiptDir(): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) {
      const candidate = path.join(dir, 'spec', 'receipt-v0');
      if (fs.existsSync(path.join(candidate, 'vectors.json'))) return candidate;
    }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
      .map((e) => path.join(dir, e.name)));
  }
  throw new Error('no spec/receipt-v0/vectors.json under the repository');
}
interface Vector { name: string; refused_by?: string; rule?: string; claims: Record<string, unknown> }
const vectors = JSON.parse(fs.readFileSync(path.join(specReceiptDir(), 'vectors.json'), 'utf8')) as { valid: Vector[]; invalid: Vector[] };
const isSchema = (failure: string): boolean => failure.startsWith('schema:');
const ruleOf = (failure: string): string => failure.slice(0, failure.indexOf(':'));

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
type Place = Array<string | number>;
const isContainer = (v: Json): v is Json[] | { [k: string]: Json } => typeof v === 'object' && v !== null;
const isObject = (v: Json | undefined): v is { [k: string]: Json } => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Every place of a value below its root, as a list of keys. */
function placesOf(value: Json, at: Place = []): Place[] {
  if (!isContainer(value)) return [];
  const keys: Place = Array.isArray(value) ? value.map((_, i) => i) : Object.keys(value);
  return keys.flatMap((k) => { const here = [...at, k]; return [here, ...placesOf((value as Record<string | number, Json>)[k], here)]; });
}
const valueAt = (root: Json, place: Place): Json | undefined => place.reduce<Json | undefined>((v, k) => (v === undefined || v === null ? undefined : (v as Record<string | number, Json>)[k]), root);
/** A copy of `root` with another value at `place` (a member that is not there yet is added). */
function withValue(root: Json, place: Place, value: Json): Json {
  const copy = structuredClone(root);
  const parent = valueAt(copy, place.slice(0, -1)) as Record<string | number, Json>;
  parent[place.at(-1) as string | number] = value;
  return copy;
}
/** A copy of `root` without the member at `place` (an entry of a list is cut out). */
function without(root: Json, place: Place): Json {
  const copy = structuredClone(root);
  const parent = valueAt(copy, place.slice(0, -1)) as Record<string | number, Json> | Json[];
  if (Array.isArray(parent)) parent.splice(place.at(-1) as number, 1);
  else delete parent[place.at(-1) as string];
  return copy;
}
/**
 * The same member out of its form. A value of another type. A value of its own type that no form takes. And values
 * that LOOK like the form of another member: money with a leading zero (of either sign), a negative zero, too many digits; a date
 * that is no date; a list that is too long; the other of yes and no. (A value that the schema takes at the member's
 * own place makes another receipt: the test counts a copy only when the schema refuses the changed member.)
 */
function outOfForm(value: Json): Json[] {
  if (Array.isArray(value)) return [7, {}, null, [7], [null], [...value, ...value, ...value, ...value, ...value, ...value, ...value, ...value, ...value]];
  if (isObject(value)) return [7, [], null, 'x'];
  if (typeof value === 'string') return [{}, null, 7, '\u0000 no form takes this text \u0000', '', '0999.00', '-0999.00', '-0.00', '1234567890123456789.00', '1.0', '9999-99-99', '2027-1-5', 'pt', 'EUR ', value.toLowerCase(), `${value} `];
  if (typeof value === 'number') return ['7', null, -1, 2 ** 53, 0.5, 253_402_300_800];
  if (typeof value === 'boolean') return ['true', 1, null, !value];
  return [7, 'x'];
}

/** A receipt as a test changes it: the members that the changes below name. */
type Members = Record<string, Json>;
interface Loose { obt: { governing_state: Json; document: Members; seller: Members; buyer: Members; decisions: Members[]; withholding: Members; pt: Members; report: Json; checks: Json } }
/** A vector by its name, as a copy to change. */
const copyOf = (name: string): Loose => {
  const v = [...vectors.valid, ...vectors.invalid].find((x) => x.name === name);
  if (!v) throw new Error(`no vector ${name}`);
  return structuredClone(v.claims) as unknown as Loose;
};
const W23 = 'a withholding of 23 % under CIRS Art. 101.º n.º 1 b)';
const SERVICE = 'a standard-rated mainland service at 23 %';
const PLATFORM = "a platform's facilitation service to a consumer on 1 July 2028, citing Art. 46a (OBT-RCP-5.5-38)";
const TWO_SYNTAXES = 'one invoice bound as its PDF and as its EN 16931 XML in two syntaxes (OBT-RCP-5.3-11, 5.3-18, 5.3-20)';
/**
 * More receipts to change: each puts a rule in a state that no vector has, where a member read out of its form would
 * make the rule speak, or where a rule speaks and a member that it does not read is put out of its form. The last
 * value is the rules that the receipt fails (a test holds each receipt to it: the schema takes every one).
 */
const MORE_SPEC: Array<[string, string, (c: Loose) => void, string[]]> = [
  // A simplified invoice (FS) with its flag: OBT-PT-2-03 reads document.simplified.
  ['an FS with the simplified flag', 'an FS without the simplified flag', (c) => { c.obt.document.simplified = true; }, []],
  // An exemption code with a first day (M35, from 1 July 2026), on a later invoice: OBT-PT-3-07 reads document.issue_date.
  ['M35 on an invoice after 1 July 2026', 'M35 on an invoice before 1 July 2026', (c) => { c.obt.document.issue_date = '2026-07-02'; c.obt.document.supply_date = '2026-07-02'; }, []],
  // An e-invoice with two decisions of one category and one reason: OBT-RCP-5.5-10 reads every decision's reason.
  ['an e-invoice with two decisions in E and one reason', 'an e-invoice with two exemption reasons in E (BR-E-01)', (c) => {
    for (const d of c.obt.decisions) d.pt = { saft_exemption_code: 'M07', mention: 'Isento artigo 9.º do CIVA' };
  }, []],
  // An e-invoice out of scope (O) with no VAT identifier on the document: OBT-RCP-5.5-10 (BR-O-02) reads the two flags.
  ['an e-invoice out of scope, no VAT identifier on it', 'M40 on a service to a business outside the EU (O, VATEX-EU-O)', (c) => {
    c.obt.document.einvoices = structuredClone(copyOf(TWO_SYNTAXES).obt.document.einvoices);
    c.obt.seller.vat_id_on_document = false; c.obt.buyer.vat_id_on_document = false;
  }, []],
  // The same receipt with a VAT identifier on it and no e-invoice: BR-O-02 does not apply, until `einvoices` is there.
  ['out of scope with a VAT identifier, no e-invoice', 'M40 on a service to a business outside the EU (O, VATEX-EU-O)', () => undefined, []],
  // A French national VATEX code between French parties: OBT-RCP-5.5-09 reads both countries. The customer owes the VAT,
  // so France, the seller's State, governs (OBT-RCP-4-02): its report goes to the DGFiP (OBT-FR-2-04) and its decision
  // cites French law.
  ['a French VATEX code between French parties', 'the example', (c) => {
    c.obt.decisions[0].vatex = 'VATEX-FR-AE'; c.obt.seller.country = 'FR'; c.obt.buyer.country = 'FR'; c.obt.governing_state = 'FR';
    c.obt.report = (c.obt.report as Members[]).map((r) => ({ ...r, to: 'FR-DGFIP', regime: 'FR-EREPORTING' }));
    const law = c.obt.decisions[0].law as Members[];
    c.obt.decisions[0].law = [...law.filter((l) => !String(l.act).startsWith('PT-')), { act: 'FR-CIBS', article: 'L. 211-92' }];
  }, []],
  // A supply over a period, alone and with a chargeable date: OBT-RCP-5.3-07 and the tax point read them.
  ['a supply over a period', 'the example', (c) => { delete c.obt.document.supply_date; c.obt.document.supply_period = { start: '2027-01-01', end: '2027-01-13' }; }, []],
  ['a supply over a period with a chargeable date', 'the example', (c) => { delete c.obt.document.supply_date; c.obt.document.supply_period = { start: '2027-01-01', end: '2027-01-13' }; c.obt.document.chargeable_date = '2027-01-13'; }, []],
  // A document in another currency: OBT-RCP-5.3-09 reads `vat_national`, the two currencies and the VAT.
  ['a document in US dollars with VAT, and its VAT in euro', SERVICE, (c) => { c.obt.document.currency = 'USD'; c.obt.document.vat_national = { currency: 'EUR', amount: '212.50', fx_rate: '0.9239', fx_rate_date: '2027-01-14' }; }, []],
  ['a document in US dollars with VAT, its national VAT in pounds', SERVICE, (c) => { c.obt.document.currency = 'USD'; c.obt.document.vat_national = { currency: 'GBP', amount: '212.50', fx_rate: '0.9239', fx_rate_date: '2027-01-14' }; }, ['OBT-RCP-5.3-09']],
  ['a document in US dollars with VAT and no national VAT', SERVICE, (c) => { c.obt.document.currency = 'USD'; }, ['OBT-RCP-5.3-09']],
  ['a document in US dollars with no VAT', 'the example', (c) => { c.obt.document.currency = 'USD'; }, []],
  // The withholding: OBT-PT-4-02 and 4-03 read whether it applies, its basis, its rate and its waiver.
  ['a withholding that applies, with a waiver that the annex does not have', W23, (c) => { (c.obt.withholding.pt as Members).waiver = 'no_such_waiver'; }, ['OBT-PT-4-03']],
  ['a withholding that applies, with a waiver of the annex', W23, (c) => { (c.obt.withholding.pt as Members).waiver = 'cirs_101b_1_a'; }, ['OBT-PT-4-03']],
  ['no withholding, with a basis', 'the example', (c) => { c.obt.withholding.pt = { basis: 'cirs_101_1_b' }; }, ['OBT-PT-4-02']],
  // A credit note with its preceding document: 5.1-07 reads the date of each preceding document.
  ['a credit note (NC, 381) with its preceding document', 'the example', (c) => { c.obt.document.type = '381'; c.obt.pt.kind = 'NC'; c.obt.document.preceding = [{ number: 'FT 2027/1', issue_date: '2027-01-02' }]; }, []],
  // The EU digital reporting on a document of July 2030: OBT-RCP-5.8-07 reads document.issue_date.
  ['the EU digital reporting on a document of July 2030', 'the example', (c) => {
    c.obt.document.issue_date = '2030-07-02'; c.obt.document.supply_date = '2030-07-01'; (c as unknown as Members).exp = Date.UTC(2041, 0, 1) / 1000;
    (c.obt.report as Json[]).push({ to: 'PT-AT', regime: 'EU-DRR', by: 'issuer', result: 'accepted', time: '2030-07-02T10:00:00Z' });
  }, []],
  // The tax point (OBT-RCP-5.5-38): the first date that is there of the chargeable date, the supply date, the period's end.
  ['a facilitation service supplied on 30 June 2028, chargeable on 1 July 2028', PLATFORM, (c) => { c.obt.document.supply_date = '2028-06-30'; c.obt.document.chargeable_date = '2028-07-01'; }, []],
  ['a facilitation service chargeable on 30 June 2028, supplied on 1 July 2028', PLATFORM, (c) => { c.obt.document.chargeable_date = '2028-06-30'; c.obt.document.supply_date = '2028-07-01'; }, ['OBT-RCP-5.5-38']],
  // No iss_reg_id; a buyer with an establishment country; a buyer's own word under a provisional promise.
  ['no iss_reg_id', 'the example', (c) => { delete (c as unknown as Members).iss_reg_id; }, []],
  ['a buyer with an establishment country', 'the example', (c) => { c.obt.buyer.establishment_country = 'DE'; }, []],
  // Two entries of a list, the first with a failure of its own: a second entry out of its form silences no rule about it.
  ['two decisions, the first with no exemption code', 'an e-invoice with two exemption reasons in E (BR-E-01)', (c) => {
    c.obt.decisions[0].pt = { mention: 'Isento artigo 9.º do CIVA' }; c.obt.decisions[1].pt = { saft_exemption_code: 'M07', mention: 'Isento artigo 9.º do CIVA' };
  }, ['OBT-PT-3-04']],
  ['two reports, the first under a regime that the annex does not have', 'the example', (c) => { const r = c.obt.report as Members[]; r.push(structuredClone(r[0])); r[0].regime = 'PT-NOPE'; (r[1] as Members).regime = 'PT-NOPE2'; }, ['OBT-RCP-5.8-06']],
  ['two checks, the first by another party', 'the example', (c) => { const k = c.obt.checks as Members[]; k[0].by = 'VATDE-123456789'; }, ['OBT-RCP-5.7-05']],
];
const MORE: Vector[] = MORE_SPEC.map(([name, from, change]) => { const claims = copyOf(from); change(claims); return { name, claims: claims as unknown as Record<string, unknown> }; });
const ALL: Vector[] = [...vectors.valid, ...vectors.invalid, ...MORE];
/**
 * The receipts that the tests below change: those that the schema takes as they are (the valid ones, and the broken
 * ones that a rule alone refuses). A receipt that the schema refuses may hold a second fault that the gate keeps
 * silent; a change that takes the schema's refusal away would bring it out, and that is no new failure.
 */
const OPEN: Vector[] = ALL.filter((v) => !checkReceiptClaims(v.claims).failures.some((f) => f.startsWith('schema:')));
/** A failure line with no entry number: a list that is made longer has more entries, each with the lines of its like. */
const noEntryNumber = (failure: string): string => failure.replace(/\b(report|decision|law|check) \d+/g, '$1 N');

/** Every member that some vector has, as a place where list entries are entry 0: where a member can be added. */
const KNOWN: Place[] = (() => {
  const seen = new Map<string, Place>();
  for (const v of ALL) for (const place of placesOf(v.claims as Json)) { const flat = place.map((k) => (typeof k === 'number' ? 0 : k)); seen.set(JSON.stringify(flat), flat); }
  return [...seen.values()];
})();
const TOP = ['iss', 'iss_reg_id', 'vct', 'vct#integrity', 'jti', 'iat', 'nbf', 'exp', 'status'];

/**
 * What the receipt check says of `changed` that it did not say of the receipt before, beside the schema's lines; and
 * whether the schema refuses the member at `place` itself (a line of the schema names that place, or a place inside
 * it), or says `saying` of the place above it. Only then is the member out of its form: a schema line about another
 * place means that the changed value is in its own form and makes another receipt.
 */
function newRuleFailures(before: ReadonlySet<string>, changed: Json, place: Place, saying?: string): { refused: boolean; fresh: string[] } {
  const failures = checkReceiptClaims(changed).failures;
  const known = new Set([...before].map(noEntryNumber));
  const at = `/${place.join('/')}`;
  const above = `/${place.slice(0, -1).join('/')}`;
  const refused = failures.some((f) => !before.has(f) && (saying === undefined ? f.startsWith(`schema: ${at} `) || f.startsWith(`schema: ${at}/`) : f === `schema: ${above} ${saying}`));
  return { refused, fresh: failures.filter((f) => !isSchema(f) && !known.has(noEntryNumber(f))) };
}

/** A place of the claims as signed, as a place of the flat claims (the rules' own): `obt/document/type` is `/document/type`. */
const flatOf = (place: Place): string => { const rest = place[0] === 'obt' ? place.slice(1) : place; return rest.length > 0 ? `/${rest.join('/')}` : ''; };
/**
 * The places that the schema refuses, from its lines, as places of the flat claims; with each, whether no rule reads a
 * place inside it (a member of another type; a member that must be there and is not, named with its object).
 */
function refusedPlaces(failures: string[]): Array<[string, boolean]> {
  return failures.filter(isSchema).map((f): [string, boolean] => {
    const [, pointer, says] = /^schema: (\S+) (.*)$/.exec(f) ?? ['', '/', ''];
    const missing = /^must have required property '(.*)'$/.exec(says);
    const signed = `${pointer === '/' ? '' : pointer}${missing ? `/${missing[1]}` : ''}`;
    const flat = signed === '/obt' ? '' : signed.startsWith('/obt/') ? signed.slice('/obt'.length) : signed;
    return [flat, missing !== null || /^must be (object|array|string|number|integer|boolean|null)$/.test(says)];
  });
}
/** Whether a refused place puts a member out of its form: the member itself, a place inside it, or a closed place above it. */
const outOfFormBy = ([place, closes]: [string, boolean], member: string): boolean => place === member || place.startsWith(`${member}/`) || (closes && member.startsWith(`${place}/`));
/** The governing State's annex is chosen by `governing_state` (OBT-RCP-4-02): every rule of the annex needs it in its form. */
const ANNEX = '/governing_state';
/** The payer's State, which rules a withholding with no country block (OBT-RCP-5.6-05). */
const PAYER = ['/buyer/country', '/buyer/establishment_country'];
/** Whether the buyer drew up the document (OBT-RCP-5.3-23), which 4-02, 5.5-28, 5.7-19 to 5.7-21 and OBT-PT-3-13 read. */
const SELF_BILLED = '/document/self_billed';
/** The tax point (OBT-RCP-5.5-38, 5.5-39): the first that is there of the chargeable date, the supply date, the period's end. */
const taxPointOf = (_line: string, claims: Json): string[] => {
  const doc = (claims as { obt: { document: Members } }).obt.document;
  if (doc.chargeable_date !== undefined) return ['/document/chargeable_date'];
  if (doc.supply_date !== undefined) return ['/document/supply_date'];
  return ['/document/supply_period'];
};
/**
 * WHICH RULE IS SILENT ON WHAT. For each rule, the members whose form it needs, as places of the flat claims; a rule
 * whose failure line names an entry ("decision 0", "report 1") needs that entry too, as a whole. A rule is silent
 * when the schema refuses one of these, a place inside one, or (as another type, or as a member that must be there and
 * is not) a member that holds one. With any other member out of its form, its failure is still there (the test below).
 */
const READS: Record<string, string[] | ((line: string, claims: Json) => string[])> = {
  // Clause 5.1 to 5.4: the document, the parties, the top level.
  'OBT-RCP-5.1-06': (line) => ['/code_lists', ...(line.includes(': currency ') ? ['/document/currency', '/document/vat_national/currency'] : []),
    ...(line.includes(': country ') ? ['/governing_state', '/seller/country', '/buyer/country', '/buyer/establishment_country', '/document/deliver_to_country'] : [])],
  'OBT-RCP-5.1-07': (line, claims) => {
    const own = (claims as { obt: { report?: Members[]; checks?: Members[]; decisions?: Array<{ law?: Members[] }> } }).obt;
    // A time: the entry (a report, a check) that holds it.
    const time = / (\S+) is not a UTC calendar time$/.exec(line)?.[1];
    if (time !== undefined) return [...(own.report ?? []).flatMap((r, i) => (r.time === time ? [`/report/${i}`] : [])), ...(own.checks ?? []).flatMap((c, i) => (c.time === time ? [`/checks/${i}`] : []))];
    // The day of a consolidation: its decision. Any other date: each place of a date.
    const day = (/ (\S+) is not a calendar date$/.exec(line)?.[1] ?? '').replaceAll('-', '');
    const held = (own.decisions ?? []).flatMap((d, i) => ((d.law ?? []).some((l) => typeof l.consolidation === 'string' && l.consolidation.endsWith(`-${day}`)) ? [`/decisions/${i}`] : []));
    return held.length > 0 ? held : ['/document/issue_date', '/document/supply_date', '/document/supply_period', '/document/chargeable_date', '/document/vat_national/fx_rate_date', '/document/preceding'];
  },
  'OBT-RCP-5.2-04': ['/iat', '/nbf'],
  // Spain's period counts from the later of the document's year and its tax point's (OBT-ES-1-02).
  'OBT-RCP-5.2-05': (_line, claims) => ['/exp', '/document/issue_date', ANNEX,
    ...((claims as { obt: { governing_state?: unknown } }).obt.governing_state === 'ES' ? ['/document/chargeable_date', '/document/supply_date', '/document/supply_period', '/document/cash_accounting'] : [])],
  'OBT-RCP-5.3-07': ['/document/supply_period'],
  'OBT-RCP-5.3-08': ['/document/net', '/document/vat', '/document/gross'],
  'OBT-RCP-5.3-25': ['/document/type', ANNEX],
  'OBT-RCP-5.3-09': (line) => {
    if (line.includes('is required')) return ['/document/currency', '/document/vat', '/document/vat_national', ANNEX];
    if (line.includes('opposite sign')) return ['/document/vat', '/document/vat_national/amount'];
    if (line.includes('must be in')) return ['/document/vat_national/currency', ANNEX];
    return ['/document/vat_national/currency', '/document/currency'];
  },
  'OBT-RCP-5.3-10': ['/document/deliver_to_country', '/decisions'],
  'OBT-RCP-5.3-15': ['/document/type', '/document/chargeable_date', '/document/supply_date'],
  'OBT-RCP-5.3-18': ['/document/einvoices'],
  'OBT-RCP-5.4-04': ['/decisions', '/seller/vat_id_on_document', '/buyer/vat_id_on_document', '/buyer/is_business', '/buyer/business_proof'],
  'OBT-RCP-5.4-07': ['/buyer/is_seller', '/buyer/country', '/seller/country', '/buyer/is_business'],
  // The tax representative: the seller's State beside the governing one, and the representative's number.
  'OBT-RCP-5.4-08': (line) => (line.includes('number is one of') ? ['/seller/tax_representative', ANNEX] : ['/seller/tax_representative', '/seller/country', ANNEX]),
  'OBT-RCP-5.4-09': ['/seller/tax_representative', '/seller/country', ANNEX],
  // Clause 5.5: the rules that need every decision, then the rules about one decision.
  'OBT-RCP-5.5-02': ['/decisions', '/document/line_count'],
  'OBT-RCP-5.5-03': ['/decisions', '/document/net'],
  'OBT-RCP-5.5-04': ['/decisions', '/document/vat'],
  'OBT-RCP-5.5-06': ['/decisions'],
  'OBT-RCP-5.5-10': ['/decisions', '/document/einvoices', ANNEX],
  'OBT-RCP-5.5-05': [],
  'OBT-RCP-5.5-07': [ANNEX],
  'OBT-RCP-5.5-08': [],
  'OBT-RCP-5.5-09': ['/seller/country', '/buyer/country'],
  'OBT-RCP-5.5-17': [ANNEX],
  'OBT-RCP-5.5-18': [ANNEX],
  'OBT-RCP-5.5-19': [],
  'OBT-RCP-5.5-20': [],
  'OBT-RCP-5.5-21': ['/checks'],
  'OBT-RCP-5.5-22': ['/assurance/treatment', '/decisions'],
  // The credit note's condition reads the document's type, and the check that the proof was in hand at issue.
  'OBT-RCP-5.5-28': (line) => (line.includes('buyer_acknowledgement_pending is only') || line.includes('buyer_acknowledgement_pending is not for a self-billed')
    ? ['/document/type', SELF_BILLED] : line.includes('nothing waits') ? ['/document/type', SELF_BILLED, '/checks'] : []),
  'OBT-RCP-5.5-40': [],
  'OBT-RCP-5.5-36': [],
  'OBT-RCP-5.5-37': [],
  'OBT-RCP-5.5-38': taxPointOf,
  'OBT-RCP-5.5-39': taxPointOf,
  // The day of the supply: the supply date, else the issue date.
  'OBT-RCP-5.5-41': (_line, claims) => ((claims as { obt: { document: Members } }).obt.document.supply_date !== undefined ? ['/document/supply_date'] : ['/document/supply_date', '/document/issue_date']),
  'OBT-RCP-4-02': ['/seller/country', ANNEX, '/decisions', SELF_BILLED],
  // Clause 5.7 and 5.8.
  'OBT-RCP-5.7-05': (line, claims) => {
    const what = / check (\S+) by /.exec(line)?.[1];
    const entry = ((claims as { obt: { checks?: Members[] } }).obt.checks ?? []).findIndex((k) => k.what === what);
    return ['/iss_reg_id', entry < 0 ? '/checks' : `/checks/${entry}`];
  },
  'OBT-RCP-5.7-19': ['/document/type', SELF_BILLED],
  'OBT-RCP-5.7-20': [SELF_BILLED, '/checks'],
  'OBT-RCP-5.7-21': [SELF_BILLED, '/checks'],
  'OBT-RCP-5.8-06': [ANNEX],
  'OBT-RCP-5.8-07': ['/document/issue_date'],
  'OBT-RCP-5.8-08': ['/report'],
  // Part 7-PT.
  'OBT-PT-2-01': (line) => [ANNEX, `/pt/${/ pt\.(\S+) is not a member/.exec(line)?.[1] ?? ''}`],
  'OBT-PT-2-02': [ANNEX, '/pt/kind', '/document/type'],
  'OBT-PT-2-03': [ANNEX, '/pt/kind', '/document/simplified'],
  'OBT-PT-2-04': [ANNEX, '/pt/atcud'],
  'OBT-PT-2-05': [ANNEX],
  'OBT-PT-2-06': [ANNEX, '/pt/hash_chars', '/document/type'],
  'OBT-PT-2-07': [ANNEX, '/pt/certified_program'],
  'OBT-PT-2-09': [ANNEX, '/document/type', '/pt/kind', '/document/cash_accounting', '/buyer/is_business', '/report'],
  'OBT-PT-3-01': [ANNEX],
  'OBT-PT-3-02': [ANNEX],
  'OBT-PT-3-03': [ANNEX],
  'OBT-PT-3-04': [ANNEX],
  'OBT-PT-3-05': [ANNEX],
  'OBT-PT-3-06': [ANNEX],
  'OBT-PT-3-07': [ANNEX, '/document/issue_date'],
  'OBT-PT-3-08': [ANNEX],
  'OBT-PT-3-10': [ANNEX],
  'OBT-PT-3-11': [ANNEX],
  'OBT-PT-3-12': ['/decisions', '/buyer/is_business', '/seller/country'],
  'OBT-PT-3-13': [ANNEX, '/document/type', '/checks', SELF_BILLED],
  'OBT-PT-3-14': [ANNEX],
  // The e-DIC is asked only on a receipt Portugal governs; the day of the fuel chain is held to the tax point.
  'OBT-PT-3-15': (line, claims) => (line.includes('so the decision\'s pt.edic') || line.includes('only on a receipt that Portugal governs') ? [ANNEX] : line.includes('applies to a tax point from') ? taxPointOf(line, claims) : []),
  // A withholding's rules are its block's State's, or with no block the payer's State's (OBT-RCP-5.6-05).
  'OBT-PT-4-01': (line) => ['/withholding/pt', `/withholding/pt/${/ withholding\.pt\.(\S+) is not a member/.exec(line)?.[1] ?? ''}`],
  // 4-02 and 4-03 read the seller's State (a seller abroad has the rates of CIRC Art. 87.º n.º 4) and each other's member
  // (a waiver of CIRC Art. 98.º or CIRS Art. 101.º-C may relieve the withholding in part); 4-06 reads the seller's State.
  'OBT-PT-4-02': ['/withholding/pt', '/withholding/applies', '/withholding/pt/basis', '/withholding/rate', '/withholding/pt/waiver', '/seller/country', ...PAYER],
  'OBT-PT-4-03': ['/withholding/pt', '/withholding/applies', '/withholding/pt/waiver', '/withholding/pt/basis', '/withholding/rate', '/seller/country', ...PAYER],
  'OBT-PT-4-05': ['/withholding/pt', '/withholding/applies', '/withholding/pt/basis', ...PAYER],
  'OBT-PT-4-06': ['/withholding/pt', '/withholding/pt/waiver', '/seller/country'],
  'OBT-PT-4-07': ['/withholding/pt', '/withholding/pt/basis', '/seller/country'],
  // Part 7-ES: the rules a vector fails. 3-06 holds where Spain governs; 3-08, 3-11 and 3-13 on every receipt (OBT-RCP-4-04),
  // 3-11 for a receipt another State governs, 3-13 reading only the decision; 4-02 asks a withholding's basis; 4-06 reads
  // the seller's NIF beside its basis and waiver; 4-07 reads the payer's seat and establishment and its stated case; 4-08
  // reads the stated administration beside the basis and waiver.
  'OBT-ES-3-06': [ANNEX],
  'OBT-ES-3-07': [ANNEX],
  'OBT-ES-3-08': [],
  'OBT-ES-3-11': ['/governing_state'],
  'OBT-ES-3-13': [],
  'OBT-ES-4-02': ['/withholding/es', '/withholding/applies', '/withholding/es/basis', '/withholding/rate', ...PAYER],
  'OBT-ES-4-06': ['/withholding/es', '/withholding/applies', '/withholding/es/basis', '/withholding/es/waiver', '/seller/tax_id', ...PAYER],
  'OBT-ES-4-07': ['/withholding/es', '/withholding/applies', '/withholding/es/basis', '/withholding/es/payer_case', ...PAYER],
  'OBT-ES-4-08': ['/withholding/es', '/withholding/applies', '/withholding/es/basis', '/withholding/es/waiver', '/withholding/es/administration'],
  // Part 7-DE: where Germany governs (ANNEX), the blocks and 2-04's tax number; 3-02, 3-03, 3-08, 3-09 and 3-11 on every
  // receipt (OBT-RCP-4-04), reading only the decision, and 3-11 the seller's State; 4-01 wherever a `de` block is
  // (OBT-RCP-5.6-05: the block's State rules it).
  'OBT-DE-2-01': (line) => [ANNEX, `/de/${/ de\.(\S+) is not a member/.exec(line)?.[1] ?? ''}`],
  // A payment document that Spain governs (OBT-RCP-5.3-25): no Spanish kind fits it.
  'OBT-ES-2-02': [ANNEX, '/es/kind', '/document/type'],
  'OBT-DE-2-02': [ANNEX, '/de/kind', '/document/type'],
  'OBT-DE-2-03': [ANNEX, '/de/kind', '/document/simplified', '/document/currency', '/document/gross', '/decisions'],
  'OBT-DE-2-04': [ANNEX, '/seller/tax_id', '/seller/vat_id_on_document'],
  'OBT-DE-2-05': [ANNEX, '/seller/tax_representative'],
  'OBT-DE-2-06': [ANNEX, '/de/kind', '/document/self_billed'],
  'OBT-DE-3-01': [ANNEX],
  'OBT-DE-3-02': [],
  'OBT-DE-3-03': [],
  'OBT-DE-3-07': [ANNEX],
  'OBT-DE-3-08': [],
  'OBT-DE-3-09': [],
  'OBT-DE-3-11': ['/governing_state'],
  'OBT-DE-4-01': (line) => ['/withholding/de', `/withholding/de/${/ withholding\.de\.(\S+) is not a member/.exec(line)?.[1] ?? ''}`],
  // Part 7-FR: the rules a vector fails. Clause 2, 3-01 and 3-07 hold where France governs; 3-02, 3-03, 3-08 and 3-11 on
  // every receipt (OBT-RCP-4-04), 3-11 for a seller of another State; 4-01 on a `fr` withholding block wherever it is
  // (OBT-RCP-5.6-05). 2-03 reads the document's net, currency, type and preceding documents, and every decision's scheme.
  'OBT-FR-2-01': (line) => [ANNEX, `/fr/${/ fr\.(\S+) is not a member/.exec(line)?.[1] ?? ''}`],
  'OBT-FR-2-02': [ANNEX, '/document/type'],
  'OBT-FR-2-03': [ANNEX, '/document/simplified', '/document/type', '/document/currency', '/document/net', '/document/preceding', '/decisions'],
  'OBT-FR-2-04': [ANNEX],
  'OBT-FR-3-01': [ANNEX],
  'OBT-FR-3-02': [],
  'OBT-FR-3-03': [],
  // 3-05 reads the document's type; 3-09 and 3-11 the tax point, which decides the code (the CGI, or from 1 January 2027 the CIBS).
  'OBT-FR-3-05': [ANNEX, '/document/type'],
  'OBT-FR-3-07': [ANNEX],
  'OBT-FR-3-08': [],
  'OBT-FR-3-09': taxPointOf,
  'OBT-FR-3-11': (line, claims) => ['/governing_state', ...taxPointOf(line, claims)],
  'OBT-FR-4-01': (line) => ['/withholding/fr', `/withholding/fr/${/ withholding\.fr\.(\S+) is not a member/.exec(line)?.[1] ?? ''}`],
};
const ENTRY: Readonly<Record<string, string>> = { decision: 'decisions', report: 'report', check: 'checks' };
/** The members whose form the rule of a failure line needs. */
function readsOf(line: string, claims: Json): string[] {
  const row = READS[ruleOf(line)];
  if (row === undefined) throw new Error(`READS has no row for ${ruleOf(line)}`);
  const entry = /\b(decision|report|check) (\d+)/.exec(line);
  return [...(entry ? [`/${ENTRY[entry[1]]}/${entry[2]}`] : []), ...(typeof row === 'function' ? row(line, claims) : row)];
}
/** The same member out of its form, in the ways that the schema refuses by different words (a type, a pattern, a bound). */
function refusedForms(value: Json): Json[] {
  if (Array.isArray(value) || isObject(value)) return [7, null];
  if (typeof value === 'string') return [7, null, '\u0000 no form takes this text \u0000'];
  if (typeof value === 'number') return ['7', null, -1];
  return ['true', null];
}

describe('OBT-RCP-5.1-12: a member out of its form is refused for its form alone', () => {
  it('the receipts of this file are what their names say: the schema takes each, and each fails the rules named', () => {
    for (const [i, [name, , , rules]] of MORE_SPEC.entries()) {
      const failures = checkReceiptClaims(MORE[i].claims).failures;
      expect(failures.filter(isSchema), name).toEqual([]);
      expect([...new Set(failures.map(ruleOf))].sort(), name).toEqual([...rules].sort());
    }
    // The receipts that the tests change: the valid vectors, the broken ones that a rule alone refuses, and these.
    expect(OPEN.length).toBe(vectors.valid.length + vectors.invalid.filter((v) => v.refused_by !== 'schema').length + MORE.length);
  });

  it('one member of a receipt out of its form: the schema refuses it there, and no rule says anything new', () => {
    const wrong: string[] = [];
    let tried = 0;
    let refused = 0;
    for (const v of OPEN) {
      const before = new Set(checkReceiptClaims(v.claims).failures);
      for (const place of placesOf(v.claims as Json)) {
        for (const value of outOfForm(valueAt(v.claims as Json, place) as Json)) {
          tried += 1;
          const r = newRuleFailures(before, withValue(v.claims as Json, place, value), place);
          // A value that the schema takes at this place is another receipt, not a member out of its form.
          if (!r.refused) continue;
          refused += 1;
          if (r.fresh.length > 0) wrong.push(`${v.name}: /${place.join('/')} = ${JSON.stringify(value)}: ${r.fresh.join(' | ')}`);
        }
      }
    }
    expect(wrong.slice(0, 40)).toEqual([]);
    // The test did its work: some hundred thousand copies, most of them refused by the schema at the changed member.
    expect(tried).toBeGreaterThan(100_000);
    expect(refused).toBeGreaterThan(tried / 2);
  }, 600_000); // a minute of work; a busy machine takes more

  it('one member taken away, added out of its form, named out of its form, or moved or copied to the other level: no rule says anything new', () => {
    const wrong: string[] = [];
    const counts = { away: 0, added: 0, named: 0, moved: 0, copied: 0 };
    for (const v of OPEN) {
      const claims = v.claims as Json;
      const before = new Set(checkReceiptClaims(v.claims).failures);
      const tryIt = (kind: keyof typeof counts, what: string, changed: Json, place: Place, saying?: string): void => {
        const r = newRuleFailures(before, changed, place, saying);
        if (!r.refused) return;
        counts[kind] += 1;
        if (r.fresh.length > 0) wrong.push(`${v.name}: ${what}: ${r.fresh.join(' | ')}`);
      };
      // Taken away: a member that must be there is then out of its form; one that may be absent is another receipt.
      for (const place of placesOf(claims)) {
        if (typeof place.at(-1) === 'number') continue;
        tryIt('away', `without /${place.join('/')}`, without(claims, place), place, `must have required property '${String(place.at(-1))}'`);
      }
      // Added: a member that some vector has and this one has not, with a value that no form takes.
      for (const place of KNOWN) {
        if (valueAt(claims, place) !== undefined || !isObject(valueAt(claims, place.slice(0, -1)))) continue;
        for (const value of [7, null, 'x', '', [7], [null], {}, false] as Json[]) tryIt('added', `/${place.join('/')} added as ${JSON.stringify(value)}`, withValue(claims, place, value), place);
      }
      // A member of a country block whose NAME is out of its form: the block's rule of names (OBT-PT-2-01, 4-01) does
      // not read it.
      for (const block of [['obt', 'pt'], ['obt', 'withholding', 'pt']]) {
        if (!isObject(valueAt(claims, block))) continue;
        for (const name of ['X', 'Bad-Name', 'a/b', 'a~b', '']) for (const value of [1, {}] as Json[]) tryIt('named', `/${block.join('/')} with a member named ${JSON.stringify(name)}`, withValue(claims, [...block, name], value), [...block, name], 'property name must be valid');
      }
      // At the other level. A COPY: a name of `obt` at the top level too, or a name of the top level in `obt` too, with
      // the value of its own level, another value, and a value that no form takes. A MOVE: the member at the other
      // level only (whether it is absent at its own is then not known: no rule says that it is).
      const obt = (claims as { obt?: Json }).obt;
      if (isObject(obt)) {
        for (const [name, value] of Object.entries(obt)) {
          for (const other of [value, ...outOfForm(value)]) tryIt('copied', `${name} at the top level too, as ${JSON.stringify(other).slice(0, 40)}`, withValue(claims, [name], other), [name], 'must NOT have additional properties');
          tryIt('moved', `${name} moved to the top level`, withValue(without(claims, ['obt', name]), [name], value), [name], 'must NOT have additional properties');
        }
        for (const name of TOP) {
          const own = valueAt(claims, [name]);
          for (const other of [own ?? 7, 5, 'x', null, {}] as Json[]) tryIt('copied', `${name} in obt too, as ${JSON.stringify(other).slice(0, 40)}`, withValue(claims, ['obt', name], other), ['obt', name], 'must NOT have additional properties');
          if (own !== undefined) tryIt('moved', `${name} moved into obt`, withValue(without(claims, [name]), ['obt', name], own), ['obt', name], 'must NOT have additional properties');
        }
      }
    }
    expect(wrong.slice(0, 40)).toEqual([]);
    for (const [kind, n] of Object.entries(counts)) expect(n, kind).toBeGreaterThan(1_000);
  }, 600_000);

  it('a date that no calendar holds is refused for that alone (5.1-07): no rule reads it', () => {
    // 30 February, in each date of each receipt that passes: the schema takes it (it has the form of a date), 5.1-07
    // refuses it, and no rule that reads the date speaks (the keeping period, the tax point, a code's first day).
    const DATE = /^\d{4}-\d{2}-\d{2}$/;
    let dates = 0;
    for (const v of [...vectors.valid, ...MORE]) {
      const before = new Set(checkReceiptClaims(v.claims).failures);
      for (const place of placesOf(v.claims as Json)) {
        const value = valueAt(v.claims as Json, place);
        if (typeof value !== 'string' || !DATE.test(value) || !['issue_date', 'supply_date', 'start', 'end', 'chargeable_date', 'fx_rate_date'].includes(String(place.at(-1)))) continue;
        dates += 1;
        const unreal = `${value.slice(0, 4)}-02-30`;
        const failures = checkReceiptClaims(withValue(v.claims as Json, place, unreal)).failures.filter((f) => !before.has(f));
        expect(failures, `${v.name}: /${place.join('/')}`).toEqual([`OBT-RCP-5.1-07: ${unreal} is not a calendar date`]);
      }
    }
    expect(dates).toBeGreaterThan(80);
    // A preceding document that the schema refuses (its number is no text) is read as a whole: 5.1-07 says nothing of
    // its date.
    const credit = structuredClone(MORE.find((v) => v.name.startsWith('a credit note'))?.claims) as unknown as Loose;
    credit.obt.document.preceding = [{ number: 7, issue_date: '2027-02-30' }];
    const said = checkReceiptClaims(credit).failures;
    expect(said.filter(isSchema)).toEqual(['schema: /obt/document/preceding/0/number must be string']);
    expect(said.filter((f) => !isSchema(f))).toEqual([]);
  });

  it('a rule is silent only on a member that it reads (the table READS)', () => {
    const wrong = new Map<string, string>();
    let held = 0;
    let silent = 0;
    for (const v of OPEN) {
      const claims = v.claims as Json;
      const base = checkReceiptClaims(v.claims).failures;
      if (base.length === 0) continue;
      const before = new Set(base);
      /** With the member at `place` out of its form (`saying`: what the schema says of the place above it). */
      const judge = (changed: Json, place: Place, saying?: string): void => {
        const after = checkReceiptClaims(changed).failures;
        const at = `/${place.join('/')}`;
        const above = `/${place.slice(0, -1).join('/')}`;
        if (!after.some((f) => !before.has(f) && (saying === undefined ? f.startsWith(`schema: ${at} `) || f.startsWith(`schema: ${at}/`) : f === `schema: ${above} ${saying}`))) return;
        const changedPlace = flatOf(place);
        // What the schema refuses now: the changed member, and any member that the schema ties to it (an `if`).
        const refusedNow = refusedPlaces(after.filter((f) => !before.has(f)));
        for (const line of base) {
          if (after.includes(line)) { held += 1; continue; }
          if (readsOf(line, claims).some((member) => refusedNow.some((r) => outOfFormBy(r, member)))) { silent += 1; continue; }
          const key = `${ruleOf(line)} is silent with ${changedPlace.replace(/\/\d+/g, '/N')} out of its form`;
          if (!wrong.has(key)) wrong.set(key, `${key} (${v.name}: ${line.slice(0, 90)})`);
        }
      };
      for (const place of placesOf(claims)) {
        for (const value of refusedForms(valueAt(claims, place) as Json)) judge(withValue(claims, place, value), place);
        if (typeof place.at(-1) !== 'number') judge(without(claims, place), place, `must have required property '${String(place.at(-1))}'`);
      }
      // What silences nothing at all: a member that the document does not define, in six places; a member at the other
      // level too, with the value of its own level or another; and a member, at either level, whose NAME is the place
      // of another member (a name is one part of a place, whatever it holds).
      const nothingLost = (what: string, changed: Json): void => {
        const after = new Set(checkReceiptClaims(changed).failures);
        if (![...after].some(isSchema)) return;
        const lost = base.filter((f) => !after.has(f));
        if (lost.length > 0) wrong.set(`${v.name}: ${what}`, `${v.name}: ${what}: no longer ${lost.join(' | ').slice(0, 200)}`);
        held += base.length - lost.length;
      };
      for (const place of [[], ['obt'], ['obt', 'document'], ['obt', 'seller'], ['obt', 'buyer'], ['obt', 'assurance']] as Place[]) {
        if (isObject(valueAt(claims, place))) nothingLost(`a member that is not defined in /${place.join('/')}`, withValue(claims, [...place, 'obt_test_no_such_member'], 1));
      }
      const obt = (claims as { obt?: Json }).obt;
      if (isObject(obt)) {
        for (const name of TOP) { const own = valueAt(claims, [name]); if (own !== undefined) nothingLost(`${name} in obt too`, withValue(claims, ['obt', name], own)); }
        for (const [name, own] of Object.entries(obt)) nothingLost(`${name} at the top level too`, withValue(claims, [name], own));
        for (const name of ['iat', 'nbf', 'exp']) nothingLost(`${name} in obt as 5`, withValue(claims, ['obt', name], 5));
        nothingLost('decisions at the top level as 1', withValue(claims, ['decisions'], 1));
        for (const place of placesOf(claims)) {
          const name = flatOf(place).slice(1);
          if (!name.includes('/') || place.length > 4) continue;
          nothingLost(`a member named "${name}" at the top level`, withValue(claims, [name], 1));
          nothingLost(`a member named "${name}" in obt`, withValue(claims, ['obt', name], 1));
        }
      }
    }
    expect([...wrong.values()].slice(0, 60)).toEqual([]);
    expect(held).toBeGreaterThan(20_000);
    expect(silent).toBeGreaterThan(1_000);
  }, 600_000);

  it('a list of charges, each in its form: the list is refused, and the rules still read each charge', () => {
    // No decision has lines: the schema refuses the list (it holds no entry with lines) and says of each entry that it
    // has none. That is no refusal of the entry: a rule about one decision still speaks.
    const v = vectors.invalid.find((x) => x.name === 'only a charge, no line (BR-16)');
    expect(v).toBeDefined();
    const claims = structuredClone(v?.claims) as unknown as Loose;
    const base = checkReceiptClaims(claims).failures;
    expect(base.filter((f) => !isSchema(f))).toEqual([]);
    delete (claims.obt.decisions[0].pt as Members).saft_exemption_code;
    const after = checkReceiptClaims(claims).failures.filter((f) => !isSchema(f));
    expect(after.map(ruleOf)).toContain('OBT-PT-3-04');
  });

  it('an empty country block is refused as a whole, and the rules still say which members are not there', () => {
    // The schema refuses a block with no member, at the block's own place. Each member of the block is absent, and an
    // absent member that may be absent is in its form: the rules of Part 7-PT read it and say so, as for a receipt
    // with no block at all.
    const rulesOf = (c: Loose): string[] => [...new Set(checkReceiptClaims(c).failures.filter((f) => !isSchema(f)).map(ruleOf))].sort();
    const none = structuredClone(vectors.valid[0].claims) as unknown as Loose;
    delete (none.obt as Partial<Loose['obt']>).pt;
    const empty = structuredClone(vectors.valid[0].claims) as unknown as Loose;
    empty.obt.pt = {};
    expect(checkReceiptClaims(none).failures.filter(isSchema)).toEqual([]);
    expect(checkReceiptClaims(empty).failures.filter(isSchema)).toEqual(['schema: /obt/pt must NOT have fewer than 1 properties']);
    expect(rulesOf(empty)).toEqual(rulesOf(none));
    expect(rulesOf(empty)).toEqual(['OBT-PT-2-02', 'OBT-PT-2-04', 'OBT-PT-2-06', 'OBT-PT-2-07']);
  });

  it('a broken vector that the schema refuses fails a rule beside it only by a second fault of its own (the list)', () => {
    // An object that the schema refuses as a whole is refused at its own place: a rule that reads one member of it,
    // in its form, still reads that member. These copies hold a second fault by their content, and show both.
    const TWO_FAULTS: Readonly<Record<string, string[]>> = {
      'a consumer with a business proof': ['OBT-RCP-5.4-04'],
      'a credit note with no preceding document': ['OBT-PT-2-02'],
      'a withholding that applies with no amount': ['OBT-PT-4-02'],
    };
    const found: Record<string, string[]> = {};
    for (const v of vectors.invalid.filter((x) => x.refused_by === 'schema')) {
      const rules = new Set(checkReceiptClaims(v.claims).failures.filter((f) => !isSchema(f)).map(ruleOf));
      rules.delete(v.rule ?? '');
      if (rules.size > 0) found[v.name] = [...rules].sort();
    }
    expect(found).toEqual(TWO_FAULTS);
  });

  it('claims that are no object, or whose lists and blocks are of another type, are refused by the schema alone', () => {
    const example = vectors.valid[0].claims as { obt: Record<string, Json> } & Record<string, Json>;
    const decision = (example.obt.decisions as Json[])[0] as Members;
    const { obt: _own, ...topAlone } = example;
    const copies: Array<[string, unknown]> = [
      ['null', null], ['a number', 7], ['a text', 'x'], ['a list', []], ['an empty object', {}], ['obt is null', { ...example, obt: null }], ['obt is a list', { ...example, obt: [] }],
      ['no obt', topAlone], ['obt with no member', { ...example, obt: {} }],
      ['a decision that is null', { ...example, obt: { ...example.obt, decisions: [null] } }],
      ['a decision that is a list', { ...example, obt: { ...example.obt, decisions: [[]] } }],
      ['a law entry that is null', { ...example, obt: { ...example.obt, decisions: [{ ...decision, law: [null] }] } }],
      ['a law that is a text', { ...example, obt: { ...example.obt, decisions: [{ ...decision, law: 'CIVA' }] } }],
      ['lines that are a number', { ...example, obt: { ...example.obt, decisions: [{ ...decision, lines: 5 }] } }],
      ['checks with a null', { ...example, obt: { ...example.obt, checks: [null] } }],
      ['a report that is null', { ...example, obt: { ...example.obt, report: [null] } }],
      ['e-invoices with a null', { ...example, obt: { ...example.obt, document: { ...(example.obt.document as object), einvoices: [null, null] } } }],
      ['preceding with a null', { ...example, obt: { ...example.obt, document: { ...(example.obt.document as object), preceding: [null] } } }],
      ['the Portuguese block as a text', { ...example, obt: { ...example.obt, pt: 'FT' } }],
      ['the document as a text', { ...example, obt: { ...example.obt, document: 'FT 2027/118' } }],
      ['the seller as a list', { ...example, obt: { ...example.obt, seller: ['PT'] } }],
      ['the withholding as a text', { ...example, obt: { ...example.obt, withholding: 'none' } }],
      ['the form of before the two levels, with a member of the wrong type', { ...example, ...example.obt, obt: undefined, document: 7, decisions: 'x' }],
    ];
    for (const [name, claims] of copies) {
      const r = checkReceiptClaims(claims);
      expect(r.ok, name).toBe(false);
      expect(r.failures.filter((f) => !isSchema(f)), name).toEqual([]);
    }
  });
});
