// The OBT issuer test for receipts (OBT Part 6 clause 7.5): the published test set (OBT-CHK-7.5-03).
// A set is one JSON file and the instances that it names. It is a set of SALES. Each item has an EN 16931 instance
// that carries the facts of the sale, and says what the sale decides: a receipt that holds the document type, the
// supply date, the day of a payment on account, the currency, the amounts, the number of lines, the two countries,
// whether each VAT number is on the document, the country of delivery of goods and each decision; or no receipt. The
// issuer under test issues its own document for each sale: no receipt is held to the number, the date of issue or
// the SHA-256 of an instance. Each expected decision is the `expect` of a case of the OBT VAT test packs, with the
// case's facts: what the decision turns on and an invoice does not state.
//
// validateTestSet checks the FORM of a set, as its file gives it. It does not run the receipt rules of OBT Part 3 on
// the expected values: a set of the right form can still expect what no receipt can hold.
// loadTestSet reads a set and its instances: it holds each instance to its SHA-256, each pack that the set names to
// the VAT packs in hand, and each sale to its case of those packs. It trusts the packs in hand.
// The answers of an issuer (answers.mjs), the runner (run.mjs), the test issuer list (testList.mjs) and the report
// (report.mjs) are their own files; this file gives them out too.
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { loadPublishedPacks, repeatedJsonMember, strayMemberOf } from '@openbusinesstrust/vat-conformance';

export const TEST_SET_FORMAT = 'obt-issuer-test-set/v0';
/** The test set that this package publishes. */
export const TEST_SET_FILE = fileURLToPath(new URL('../set/obt-issuer-test-set-0.1.json', import.meta.url));
/** The forms of an instance, each with the end of its file name. */
export const INSTANCE_FORMS = Object.freeze({ 'ubl-2.1': '.xml' });
/** OBT Part 3 OBT-RCP-5.3-01: the document types of a version 0 receipt. */
export const RECEIPT_DOCUMENT_TYPES = Object.freeze(['380', '381', '383', '386']);
/** The status that a sale's receipt has when every sale of the set has its answer: corrected for a sale that a later sale corrects. */
export const EXPECTED_STATUSES = Object.freeze(['valid', 'corrected']);
/** The limits of the receipt's own schema (OBT Part 3): the lines of a document, the decisions of a receipt, the line ranges of a decision. */
export const MAX_LINES = 1000000;
export const MAX_DECISIONS = 256;
export const MAX_LINE_RANGES = 512;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v) => typeof v === 'string' && v !== '' && v === v.trim();
const hasOnly = (o, names, required = names) => isObject(o) && Object.keys(o).every((n) => names.includes(n)) && required.every((n) => Object.hasOwn(o, n));
const isList = (v) => Array.isArray(v) && v.length > 0;
const matches = (re, v) => typeof v === 'string' && re.test(v);
const HEX = /^[0-9a-f]{64}$/;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COUNTRY = /^[A-Z]{2}$/;
const CURRENCY = /^[A-Z]{3}$/;
const DOCUMENT_TYPE = /^[0-9]{3}$/;
const SET_VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const CEN_VERSION = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
/** The rule of OBT Part 3 by which a sale gets no receipt: the id of a requirement (`OBT-RCP-4-02`), or a clause that has no ids (`Part 3 clause 1`). */
const RULE = /^(?:OBT-RCP-[0-9]+(?:\.[0-9]+)*-[0-9]{2}|Part 3 clause [0-9]+(?:\.[0-9]+)*)$/;
/** A region of a State, in the words of its country annex: `mainland`, `madeira`, `azores`. */
const REGION = /^[a-z]+(?:_[a-z]+)*$/;
/** A day of the calendar, `YYYY-MM-DD`. */
function isDate(v) {
  if (typeof v !== 'string') return false;
  // The day comes back as the text that went in: so `v` is `YYYY-MM-DD`, and the calendar has that day.
  const day = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().slice(0, 10) === v;
}
/**
 * OBT Part 3 OBT-RCP-5.1-03: two decimals, a leading minus for a negative amount, one spelling of zero; 15 digits
 * before the point at most. The amount in cents (a BigInt: a sum of amounts is exact); null for another text.
 */
function cents(v) {
  const m = typeof v === 'string' ? /^(-?)(0|[1-9]\d{0,14})\.(\d{2})$/.exec(v) : null;
  if (m === null) return null;
  const n = BigInt(m[2]) * 100n + BigInt(m[3]);
  if (m[1] === '-') return n === 0n ? null : -n;
  return n;
}
/**
 * OBT Part 3 OBT-RCP-5.5-01: `"all"`, or `[first, last]` pairs of line numbers that go up and do not overlap. The
 * ranges that it covers in a document of `count` lines; null when it has not that form.
 */
function rangesOf(lines, count) {
  if (lines === 'all') return [[1, count]];
  if (!isList(lines) || lines.length > MAX_LINE_RANGES) return null;
  let last = 0;
  for (const pair of lines) {
    if (!Array.isArray(pair) || pair.length !== 2 || !Number.isSafeInteger(pair[0]) || !Number.isSafeInteger(pair[1]) || pair[0] <= last || pair[1] < pair[0] || pair[1] > count) return null;
    last = pair[1];
  }
  return lines;
}
/** Whether the ranges, of every decision together, hold each line from 1 to `count` once. */
function coverEachLineOnce(ranges, count) {
  let next = 1;
  for (const [first, last] of [...ranges].sort((a, b) => a[0] - b[0])) {
    if (first !== next) return false;
    next = last + 1;
  }
  return next === count + 1;
}
/** The case of the VAT packs that a sale takes its facts and its values from: what breaks its form, or null. */
function caseProblem(c, packs) {
  if (!hasOnly(c, ['pack', 'version', 'id', 'date']) || !isText(c.id) || !isDate(c.date)) return 'the pack, its version, the id of the case and its day';
  return packs.some((p) => p.pack === c.pack && p.version === c.version) ? null : 'it names a pack that the set does not name';
}
const isFilled = (v) => isObject(v) && Object.keys(v).length > 0;
/** The country of a party in the facts of a case, in the words of the VAT packs; undefined when the facts give none. */
const countryOf = (facts, who) => (isObject(facts[who]) && typeof facts[who].country === 'string' ? facts[who].country : undefined);

const ALWAYS = ['id', 'title', 'file', 'form', 'sha256', 'cen_validated', 'expects'];
const FOR_A_RECEIPT = ['status', 'document', 'seller', 'buyer', 'decisions'];
const FOR_NO_RECEIPT = ['why', 'document_type', 'case', 'facts'];
const DOCUMENT = ['type', 'supply_date', 'currency', 'net', 'vat', 'gross', 'line_count'];

/** What breaks the form of one item, as texts; `at` names the item. */
function itemProblems(item, at, { packs, cen, state }) {
  const out = [];
  const bad = (text) => out.push(`${at}: ${text}`);
  if (!hasOnly(item, [...ALWAYS, ...FOR_A_RECEIPT, 'corrects', ...FOR_NO_RECEIPT], ALWAYS)) return [`${at}: an item has id, title, file, form, sha256, cen_validated, expects, and what its kind asks`];
  if (!matches(ID, item.id)) bad('id is small letters and digits, parts joined by "-"');
  if (!isText(item.title)) bad('title is a text');
  if (typeof item.form !== 'string' || !Object.hasOwn(INSTANCE_FORMS, item.form)) bad(`form is one of ${Object.keys(INSTANCE_FORMS).join(', ')}`);
  else if (typeof item.id !== 'string' || item.file !== `sales/${item.id}${INSTANCE_FORMS[item.form]}`) bad('file is sales/<id> with the end of its form');
  if (!matches(HEX, item.sha256)) bad('sha256 is 64 small hex digits');
  if (item.cen_validated !== cen) bad('cen_validated is the version of the CEN artefacts that the set names');
  if (item.expects !== 'receipt' && item.expects !== 'no_receipt') { bad('expects is receipt or no_receipt'); return out; }

  if (item.expects === 'no_receipt') {
    if ([...FOR_A_RECEIPT, 'corrects'].some((n) => Object.hasOwn(item, n))) bad('a sale that gets no receipt states no value of a receipt');
    if (!hasOnly(item.why, ['rule', 'words']) || !matches(RULE, item.why.rule) || !isText(item.why.words)) bad('why: the rule of OBT Part 3 that says so (an id as OBT-RCP-4-02, or Part 3 clause 1), and its words');
    if (!matches(DOCUMENT_TYPE, item.document_type)) bad('document_type is the document type of the sale, three digits');
    const problem = caseProblem(item.case, packs);
    if (problem !== null) bad(`case: ${problem}`);
    if (!isFilled(item.facts)) bad('facts: the facts of the case');
    return out;
  }

  if (FOR_NO_RECEIPT.some((n) => Object.hasOwn(item, n))) bad('why, document_type, case and facts are for a sale that gets no receipt');
  if (!FOR_A_RECEIPT.every((n) => Object.hasOwn(item, n))) { bad('a sale that gets a receipt states status, document, seller, buyer and decisions'); return out; }
  if (!EXPECTED_STATUSES.includes(item.status)) bad(`status is one of ${EXPECTED_STATUSES.join(', ')}`);
  const d = item.document;
  let count = null;
  let document = null;
  let day = null;
  if (!hasOnly(d, [...DOCUMENT, 'self_billed', 'chargeable_date', 'deliver_to_country'], DOCUMENT)) {
    bad('document: type, supply_date, currency, net, vat, gross, line_count; self_billed when the buyer drew it up; chargeable_date when it is another day; deliver_to_country for goods that are delivered');
  } else {
    if (!RECEIPT_DOCUMENT_TYPES.includes(d.type)) bad(`document.type is one of ${RECEIPT_DOCUMENT_TYPES.join(', ')}`);
    // OBT Part 3 OBT-RCP-5.3-23: `true` when the buyer drew up the document, and absent otherwise.
    if (Object.hasOwn(d, 'self_billed') && d.self_billed !== true) bad('document.self_billed is true, or absent');
    if (!isDate(d.supply_date)) bad('document.supply_date is a day');
    else day = d.supply_date;
    // OBT Part 3 OBT-RCP-5.3-15: the day the VAT becomes chargeable, when it is another day than the supply date. A
    // set states it for a payment on account; the sale is then of that day.
    if (Object.hasOwn(d, 'chargeable_date')) {
      if (!isDate(d.chargeable_date) || d.chargeable_date === d.supply_date) { bad('document.chargeable_date is a day other than the supply date'); day = null; } else if (day !== null) day = d.chargeable_date;
    }
    if (!matches(CURRENCY, d.currency)) bad('document.currency is three capital letters');
    const amounts = ['net', 'vat', 'gross'].map((n) => { const c = cents(d[n]); if (c === null) bad(`document.${n} is an amount with two decimals`); return c; });
    if (!amounts.includes(null)) {
      document = { net: amounts[0], vat: amounts[1] };
      if (amounts[0] + amounts[1] !== amounts[2]) bad('document.gross is net and vat together');
    }
    if (!Number.isSafeInteger(d.line_count) || d.line_count < 1 || d.line_count > MAX_LINES) bad(`document.line_count is a whole number from 1 to ${MAX_LINES}`);
    else count = d.line_count;
    if (Object.hasOwn(d, 'deliver_to_country') && !matches(COUNTRY, d.deliver_to_country)) bad('document.deliver_to_country is a country code');
    const note = d.type === '381' || d.type === '383';
    if (Object.hasOwn(item, 'corrects') && !matches(ID, item.corrects)) bad('corrects is the id of another sale');
    if (note !== Object.hasOwn(item, 'corrects')) bad('a credit or debit note names the sale that it corrects (corrects), and no other document does');
  }
  const country = {};
  for (const who of ['seller', 'buyer']) {
    // Whether the VAT number is on the document: a set may leave it out where the issuer's own document decides it.
    if (!hasOnly(item[who], ['country', 'vat_id_on_document'], ['country']) || !matches(COUNTRY, item[who].country) || (Object.hasOwn(item[who], 'vat_id_on_document') && typeof item[who].vat_id_on_document !== 'boolean')) {
      bad(`${who}: its country, and whether its VAT number is on the document`);
      continue;
    }
    country[who] = item[who].country;
    // Every sale of a set is of one governing State (`governing_state`), and its seller is established there: this
    // reader checks the seller's country. It does not check that the set's State governs each sale (OBT Part 3
    // OBT-RCP-4-02: not a supply the seller makes in another Member State, for one): a set may leave out the liability
    // that the rule reads. That is the duty of the set's maker; a set of this format has no sale another State governs.
    if (who === 'seller' && item.seller.country !== state) bad('seller.country is the governing State of the set');
  }
  if (!isList(item.decisions) || item.decisions.length > MAX_DECISIONS) { bad(`decisions is a list of 1 to ${MAX_DECISIONS} entries`); return out; }
  const ranges = [];
  let whole = true;
  let net = 0n;
  let vat = 0n;
  item.decisions.forEach((x, i) => {
    if (!hasOnly(x, ['lines', 'net', 'vat', 'place_region', 'case', 'facts', 'expect'], ['lines', 'net', 'vat', 'case', 'facts', 'expect'])) { bad(`decisions[${i}]: lines, net, vat, case, facts, expect, and place_region where the case gives no region`); whole = false; return; }
    const covers = count === null ? [] : rangesOf(x.lines, count);
    if (covers === null) { bad(`decisions[${i}].lines is "all", or pairs [first, last] of line numbers that go up and do not overlap`); whole = false; } else ranges.push(...covers);
    const n = cents(x.net);
    const v = cents(x.vat);
    if (n === null || v === null) { bad(`decisions[${i}]: net and vat are amounts with two decimals`); whole = false; } else { net += n; vat += v; }
    const problem = caseProblem(x.case, packs);
    if (problem !== null) bad(`decisions[${i}].case: ${problem}`);
    else if (day !== null && x.case.date !== day) bad(`decisions[${i}].case: the sale is of the day of its case`);
    if (!isFilled(x.facts)) bad(`decisions[${i}].facts: the facts of the case`);
    else if (['seller', 'buyer'].some((who) => country[who] !== undefined && countryOf(x.facts, who) !== undefined && countryOf(x.facts, who) !== country[who])) bad(`decisions[${i}].facts: the seller and the buyer are of the countries that the sale states`);
    if (!isFilled(x.expect)) bad(`decisions[${i}].expect: what the case expects`);
    // The region of the place of supply: the set states it where the case gives none. Two words for one region are one too many.
    else if (Object.hasOwn(x, 'place_region') && (!matches(REGION, x.place_region) || (isObject(x.expect.place_of_supply) && Object.hasOwn(x.expect.place_of_supply, 'region')))) bad(`decisions[${i}].place_region is a region, for a place of supply whose region the case does not give`);
    // OBT Part 3 OBT-RCP-5.3-10: goods of category K state the country that they are delivered to.
    if (isFilled(x.expect) && x.expect.vat_category === 'K' && isObject(d) && !Object.hasOwn(d, 'deliver_to_country')) bad(`decisions[${i}].expect: a sale of category K states document.deliver_to_country`);
  });
  if (whole && count !== null && !coverEachLineOnce(ranges, count)) bad('decisions: each line of the document is in one decision');
  if (whole && document !== null && (net !== document.net || vat !== document.vat)) bad('decisions: their net and their vat add up to the document\'s');
  return out;
}

/**
 * What breaks the form of a test set, as texts: an empty list when it has its form. It reads no file. `set` is the
 * set as its file gives it (`JSON.parse`): the set that `loadTestSet` returns has two members more.
 */
export function validateTestSet(set) {
  const top = ['format', 'version', 'governing_state', 'cen_validation', 'packs', 'missing', 'items'];
  if (!hasOnly(set, ['$comment', ...top], top)) return ['a test set has format, version, governing_state, cen_validation, packs, missing and items'];
  const out = [];
  if (Object.hasOwn(set, '$comment') && !isText(set.$comment)) out.push('$comment is a text');
  if (set.format !== TEST_SET_FORMAT) out.push(`format is ${TEST_SET_FORMAT}`);
  if (!matches(SET_VERSION, set.version)) out.push('version is two numbers with a "." between them');
  if (!matches(COUNTRY, set.governing_state)) out.push('governing_state is a country code');
  const cen = hasOnly(set.cen_validation, ['artefacts', 'version', 'rule']) && isText(set.cen_validation.artefacts) && matches(CEN_VERSION, set.cen_validation.version) && isText(set.cen_validation.rule);
  if (!cen) out.push('cen_validation: the artefacts, their version (three numbers) and the rule');
  const packs = isList(set.packs) && set.packs.every((p) => hasOnly(p, ['pack', 'version', 'sha256', 'law_read_on']) && isText(p.pack) && isText(p.version) && matches(HEX, p.sha256) && isDate(p.law_read_on)) ? set.packs : null;
  if (packs === null) out.push('packs: each pack, its version, the SHA-256 of its file and the day its law was read');
  else if (new Set(packs.map((p) => p.pack)).size !== packs.length) out.push('packs: a pack is named once');
  if (!Array.isArray(set.missing) || !set.missing.every((x) => hasOnly(x, ['path', 'why']) && isText(x.path) && isText(x.why))) out.push('missing: each path that is not in the set, and why');
  else if (new Set(set.missing.map((x) => x.path)).size !== set.missing.length) out.push('missing: a path is named once');
  if (!isList(set.items)) { out.push('items is a list with one item at least'); return out; }
  const context = { packs: packs ?? [], cen: cen ? set.cen_validation.version : undefined, state: set.governing_state };
  const idOf = (x) => (isObject(x) && typeof x.id === 'string' ? x.id : undefined);
  set.items.forEach((item, i) => out.push(...itemProblems(item, `items[${i}]${idOf(item) === undefined ? '' : ` (${idOf(item)})`}`, context)));
  // The place of each id: the first item that has it.
  const placeOf = new Map();
  const twice = new Set();
  set.items.forEach((item, i) => {
    const id = idOf(item);
    if (id === undefined) return;
    if (placeOf.has(id)) twice.add(id);
    else placeOf.set(id, i);
  });
  for (const id of twice) out.push(`the id ${id} is twice`);
  // A sale that corrects: it names an EARLIER sale, and that sale's receipt is expected corrected. And the other way:
  // a receipt is expected corrected only for a sale that a later sale corrects.
  const corrected = new Set();
  set.items.forEach((item, i) => {
    if (!isObject(item) || typeof item.corrects !== 'string') return;
    const at = placeOf.get(item.corrects);
    if (at === undefined || at >= i || set.items[at].status !== 'corrected') out.push(`${String(idOf(item))}: corrects names an earlier sale of the set whose receipt is expected corrected`);
    else corrected.add(item.corrects);
  });
  for (const item of set.items) if (isObject(item) && item.status === 'corrected' && !corrected.has(idOf(item))) out.push(`${String(idOf(item))}: the status corrected is for a sale that a later sale corrects`);
  return out;
}

const sha256Of = (bytes) => createHash('sha256').update(bytes).digest('hex');
/** Whether each entry of a list passes; an empty place of the list is an entry that does not (`every` leaves it out). */
const eachOf = (list, test) => { for (const x of list) if (!test(x)) return false; return true; };
const isPack = (p) => isObject(p) && typeof p.pack === 'string' && typeof p.version === 'string' && typeof p.sha256 === 'string' && Array.isArray(p.cases) && eachOf(p.cases, (c) => isObject(c) && typeof c.id === 'string');

/**
 * Reads a test set and its instances: the set, with `sha256` (of the set's own file) and, in each item, `bytes` (the
 * instance). `file` is the path of the set's file, a text. `packs` are the VAT packs in hand, as `loadPacks` of the
 * package `@openbusinesstrust/vat-conformance` gives them (default: that package's own); they are trusted. A wrong
 * argument is a TypeError. Else it throws an Error that names the file, and the sale where there is one, when: the
 * file is not there, is not UTF-8 or not JSON; a member name is written twice in one object, or a text is not I-JSON;
 * the set has not its form; a pack that the set names is not, by its version and its SHA-256, one of the packs in
 * hand; the facts or the expected decision of a sale are not those of its case; an instance cannot be read, is
 * reached through a symbolic link below the set's own folder, or has not the SHA-256 that its item states. The
 * instances are read beside the path that `file` gives.
 */
export function loadTestSet(file = TEST_SET_FILE, options = {}) {
  if (typeof file !== 'string' || file === '') throw new TypeError('loadTestSet: file is the path of the set, a text');
  if (!isObject(options)) throw new TypeError('loadTestSet: the options are an object');
  // Default: every published version of the packs (a set names the version it was made from, live or archived).
  const packs = options.packs === undefined ? loadPublishedPacks() : options.packs;
  if (!Array.isArray(packs) || !eachOf(packs, isPack)) throw new TypeError('loadTestSet: packs is a list of packs, as loadPacks gives them');
  const name = basename(file);
  let bytes;
  try { bytes = readFileSync(file); } catch (e) { throw new Error(`${name}: the set cannot be read (${e?.code ?? 'error'})`); }
  let text;
  try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); } catch { throw new Error(`${name}: the set is not UTF-8`); }
  let set;
  try { set = JSON.parse(text); } catch { throw new Error(`${name}: the set is not JSON`); }
  const twice = repeatedJsonMember(text);
  if (twice !== null) throw new Error(`${name}: the member "${twice}" is written twice in one object`);
  const stray = strayMemberOf(set);
  if (stray !== null) throw new Error(`${name}: ${stray.inName ? `a member name${stray.at === '' ? '' : ` of ${stray.at}`}` : stray.at} holds ${stray.holds} (not I-JSON, RFC 7493 clause 2.1)`);
  const problems = validateTestSet(set);
  if (problems.length > 0) throw new Error(`${name}: ${problems.join('; ')}`);

  const inHand = new Map();
  for (const named of set.packs) {
    const pack = packs.find((p) => p.pack === named.pack && p.version === named.version);
    if (!pack || pack.sha256 !== named.sha256) {
      // The version the set names when it is in hand (its SHA-256 differs), else every version of that pack in hand.
      const held = (pack ? [pack] : packs.filter((p) => p.pack === named.pack)).map((p) => `${p.version} (SHA-256 ${p.sha256})`);
      throw new Error(`${name}: the set names the pack ${named.pack} ${named.version} (SHA-256 ${named.sha256}); the VAT packs in hand have ${held.length > 0 ? held.join(', ') : 'no such pack'}`);
    }
    inHand.set(named.pack, new Map(pack.cases.map((c) => [c.id, c])));
  }
  const holdToCase = (id, where, sale) => {
    const c = inHand.get(sale.case.pack).get(sale.case.id);
    if (!c) throw new Error(`${name}: ${id}: ${where} names the case ${sale.case.id}, and the pack ${sale.case.pack} has no such case`);
    if (c.date !== sale.case.date) throw new Error(`${name}: ${id}: ${where} gives the case ${c.id} the day ${sale.case.date}; the pack gives it ${c.date}`);
    if (!isDeepStrictEqual(sale.facts, c.facts)) throw new Error(`${name}: ${id}: ${where} has not the facts of the case ${c.id}`);
    if (Object.hasOwn(sale, 'expect') && !isDeepStrictEqual(sale.expect, c.expect)) throw new Error(`${name}: ${id}: ${where} has not the expected decision of the case ${c.id}`);
  };

  const folder = realpathSync(dirname(file));
  const items = set.items.map((item) => {
    if (item.expects === 'receipt') item.decisions.forEach((x, i) => holdToCase(item.id, `decisions[${i}]`, x));
    else holdToCase(item.id, 'the sale', item);
    // `file` is sales/<id> with the end of its form (validateTestSet), so its name cannot leave the folder; a link can.
    const at = join(folder, item.file);
    let real;
    let instance;
    try { real = realpathSync(at); instance = new Uint8Array(readFileSync(at)); } catch (e) { throw new Error(`${name}: ${item.id}: ${item.file} cannot be read (${e?.code ?? 'error'})`); }
    if (real !== at) throw new Error(`${name}: ${item.id}: ${item.file} is reached through a link; an instance is a plain file under the folder of the set`);
    const hash = sha256Of(instance);
    if (hash !== item.sha256) throw new Error(`${name}: ${item.id}: ${item.file} has the SHA-256 ${hash}, and the set states ${item.sha256}`);
    return { ...item, bytes: instance };
  });
  return { ...set, sha256: sha256Of(bytes), items };
}

export { ANSWERS_FILE, ANSWERS_FORMAT, MAX_ANSWER_FILE_BYTES, MAX_STANDBY_FILES, MAX_TIME_STAMP_AUTHORITIES, loadAnswers, validateAnswers } from './answers.mjs';
export { RECEIPT_MEDIA_TYPE, REVOKED_STATUSES, STANDBY_TEST_FOLDER, TIME_STAMP_MEDIA_TYPE, claimDifferences, domainProblem, engineProblem, runFirst, runSecond, validateFirstRun, validateSecondRun } from './run.mjs';
export { MAX_SEAL_CHAIN, REPORT_FORMAT, REPORT_JWS_TYPE, REPORT_KINDS, RUNNER, checkSealedReport, keyReportOf, reportOf, sealReport, validateKeyReport, validateReport } from './report.mjs';
export { TEST_KINDS, TEST_LIST_OPERATOR, makeTestIssuerList, testIssuerList, testTrustAnchors } from './testList.mjs';
export { TEST_STANDBY_KEY, TEST_STANDBY_KEY_ENDS } from './testStandbyKey.mjs';
// The Business Key test (Part 6 OBT-CHK-7.5-06).
export { KEY_ANSWERS_FORMAT, KEY_COUNT, KEY_IDENTIFIERS, KEY_IDS, KEY_MEMBERS_STATED, identifiersProblem, loadKeyAnswers, ownBusinessProblem, validateKeyAnswers } from './keyAnswers.mjs';
export { CANCELLED_KEY_STATUS, GLEIF_HOLDS, KEY_FIRST_CHECKS, KEY_ISSUED_WITHIN_S, runKeyFirst, runKeySecond, validateKeyFirstRun, validateKeySecondRun } from './keyRun.mjs';
