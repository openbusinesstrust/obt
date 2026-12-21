// The published test set of the OBT issuer test (OBT Part 6 OBT-CHK-7.5-03), with Node's own test runner: the set
// has its form, each instance is the file that its item states, each sale has the facts and the expected decision of
// its case of the VAT packs, and each instance states the sale that its item says.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPublishedPacks, publishedPacks } from '@openbusinesstrust/vat-conformance';
import { readEinvoice, parseXml, decodeXml } from '@openbusinesstrust/checker/xml';
import * as api from '../src/index.mjs';

const { loadTestSet, validateTestSet, TEST_SET_FILE, TEST_SET_FORMAT, INSTANCE_FORMS, RECEIPT_DOCUMENT_TYPES, EXPECTED_STATUSES, MAX_LINES, MAX_DECISIONS, MAX_LINE_RANGES } = api;
const HERE = dirname(fileURLToPath(import.meta.url));
const set = loadTestSet();
const raw = () => JSON.parse(readFileSync(TEST_SET_FILE, 'utf8'));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const byId = (id) => set.items.find((i) => i.id === id);
const receipts = set.items.filter((i) => i.expects === 'receipt');
const refused = set.items.filter((i) => i.expects === 'no_receipt');
/** The version of each pack that the set was made from: live, or an earlier published one (a set names its packs). */
const PUBLISHED_PACKS = loadPublishedPacks();
const PACKS = new Map(set.packs.map((p) => [p.pack, PUBLISHED_PACKS.find((x) => x.pack === p.pack && x.version === p.version)]));
const caseOf = (c) => PACKS.get(c.pack).cases.find((x) => x.id === c.id);
/** The case of a sale: the one of its one decision, or the one of a sale that gets no receipt. */
const saleCase = (item) => (item.expects === 'receipt' ? item.decisions[0] : item);
const text = (item) => decodeXml(item.bytes);

test('the set: its format, its version, its sales, and every file of its folder', () => {
  assert.equal(set.format, TEST_SET_FORMAT);
  assert.equal(TEST_SET_FORMAT, 'obt-issuer-test-set/v0');
  assert.equal(set.version, '0.1');
  assert.equal(basename(TEST_SET_FILE), 'obt-issuer-test-set-0.1.json');
  assert.equal(set.governing_state, 'PT');
  assert.deepEqual(set.cen_validation, { artefacts: 'CEN EN 16931 validation artefacts (UBL)', version: '1.3.16', rule: 'no failed assertion with the flag fatal' });
  assert.deepEqual(validateTestSet(raw()), []);
  assert.deepEqual(set.items.map((i) => `${i.id}: ${i.expects === 'receipt' ? i.status : 'no receipt'}, ${saleCase(i).case.id}`), [
    'pt-standard-mainland: valid, pt-001', 'pt-standard-madeira: valid, pt-002', 'pt-standard-azores: valid, pt-003', 'pt-intermediate-meal: valid, pt-013',
    'pt-reduced-taxi: valid, pt-017', 'pt-exempt-health: valid, pt-018', 'eu-service-to-a-business: valid, eu-core-001', 'eu-goods-to-a-business: valid, eu-core-022',
    'outside-scope-us-business: valid, eu-core-006', 'pt-corrected-invoice: corrected, pt-001', 'pt-credit-note: valid, pt-001', 'pt-prepayment: valid, pt-001',
    'pt-self-billed: valid, pt-038', 'refused-type-384: no receipt, pt-001',
  ]);
  assert.deepEqual(set.items.map((i) => i.title), [
    'A service to a Lisbon consumer: the mainland standard rate',
    'A seller in Madeira, a Funchal consumer: the Madeira standard rate',
    'A seller in the Azores, a Ponta Delgada consumer: the Azores standard rate',
    'A meal served at a restaurant table: the intermediate rate (a national list item)',
    'A taxi ride within Lisbon: the reduced rate (a national list item)',
    'A psychologist\'s therapy session: exempt, with no right to deduct',
    'A service to a German business with a valid VAT number: the customer accounts for the VAT',
    'Goods shipped from Lisbon to a German business with a checked VAT number: an exempt intra-Community supply',
    'A service to a business in the United States: outside the scope of EU VAT',
    'The same sale as the first one; the next sale is a credit note that corrects it',
    'A credit note (381) for the whole of the sale before it: its receipt names that sale\'s receipt',
    'A prepayment invoice (386): a Lisbon consumer pays on account for a service that comes later; the mainland standard rate',
    'A service to a Lisbon business, invoiced by the business itself (self-billing): the mainland standard rate',
    'The first sale as a document of type 384 (corrected invoice)',
  ]);
  // The folder holds the set, its instances, and no other file.
  assert.deepEqual(readdirSync(dirname(TEST_SET_FILE)).sort(), ['obt-issuer-test-set-0.1.json', 'sales']);
  assert.deepEqual(readdirSync(join(dirname(TEST_SET_FILE), 'sales')).sort(), set.items.map((i) => `${i.id}.xml`).sort());
  for (const i of set.items) {
    assert.equal(i.file, `sales/${i.id}.xml`);
    assert.equal(i.form, 'ubl-2.1');
    assert.equal(i.cen_validated, set.cen_validation.version);
    assert.ok(i.bytes instanceof Uint8Array && !Buffer.isBuffer(i.bytes), i.id);
    assert.equal(sha256(i.bytes), i.sha256, i.id);
    assert.deepEqual(Buffer.from(i.bytes), readFileSync(join(dirname(TEST_SET_FILE), i.file)), i.id);
  }
  assert.equal(set.sha256, sha256(readFileSync(TEST_SET_FILE)));
  assert.equal(set.sha256, '7e37a25228e698975d4a19a8375c4d5e171684f34d803508d5aa635da2b87215', 'the bytes of the published set: a change of the set is a change of this line too');
  assert.deepEqual(INSTANCE_FORMS, { 'ubl-2.1': '.xml' });
  assert.deepEqual(RECEIPT_DOCUMENT_TYPES, ['380', '381', '383', '386']);
  assert.deepEqual(EXPECTED_STATUSES, ['valid', 'corrected']);
  // The limits are those of the receipt's own schema (OBT Part 3).
  assert.deepEqual([MAX_LINES, MAX_DECISIONS, MAX_LINE_RANGES], [1000000, 256, 512]);
  for (const fixed of [INSTANCE_FORMS, RECEIPT_DOCUMENT_TYPES, EXPECTED_STATUSES]) assert.ok(Object.isFrozen(fixed));
  // What the set says of itself.
  for (const sentence of [
    'It is a set of SALES.',
    'An instance is not the document that a receipt binds: no receipt is held to the number, the date of issue or the SHA-256 of an instance.',
    'The issuer\'s test build takes these facts as given:',
    'Where a fact is the answer of a check (`vat_number_valid`), the receipt states that check as it does for a real answer.',
    'For the sale of category O the set does not say whether the seller\'s VAT number is on the document:',
    'The amounts are without a sign.',
    'A refusal of the issuer passes when it names that rule.',
    'A decision states the region of its place of supply (`place_region`) where the place is in a State with regions and the case gives none.',
    'Each sale is of the day of its case: its supply is on that day, or its payment on account.',
    'the receipt then states that day (`chargeable_date`), and the set holds that member only where it states one.',
    'the day of a payment on account (`chargeable_date`)',
    'for a document that the buyer drew up, `self_billed`',
    'Every sale is an example: no real business and no real person.',
  ]) assert.ok(set.$comment.includes(sentence), sentence);
});

test('what the set reaches, and what it says that it leaves out', () => {
  assert.deepEqual([...new Set(receipts.map((i) => i.document.type))].sort(), ['380', '381', '386']);
  assert.deepEqual(receipts.filter((i) => i.document.self_billed === true).map((i) => i.id), ['pt-self-billed']);
  assert.deepEqual([...new Set(receipts.flatMap((i) => i.decisions.map((d) => d.expect.vat_category)))].sort(), ['AE', 'E', 'K', 'O', 'S']);
  const NO_CASE = 'no case of the VAT packs gives its values';
  const LEFT_OUT = 'the VAT packs give its values; this version of the set has no sale of it';
  assert.deepEqual(set.missing, [
    { path: 'a domestic reverse charge', why: NO_CASE },
    { path: 'an export of goods (category G)', why: NO_CASE },
    { path: 'the exemption for small enterprises', why: LEFT_OUT },
    { path: 'the one stop shops (the Union scheme, the import scheme)', why: LEFT_OUT },
    { path: 'the margin scheme', why: LEFT_OUT },
    { path: 'a debit note (383)', why: 'this version of the set has no sale of it' },
    { path: 'a sale governed by a State other than the set\'s', why: 'the VAT packs give no article of that State\'s law, which its receipt names (OBT Part 3 OBT-RCP-5.5-17)' },
    { path: 'an instance in the CII syntax', why: 'the instances of this version are UBL 2.1' },
    { path: 'a sale of two lines or more, and a document-level charge or allowance', why: 'each sale of this version has one line' },
    { path: 'a currency other than the euro', why: 'each sale of this version is in euro' },
    { path: 'a withholding', why: 'no sale of this version has one' },
    { path: 'a supply over a period', why: 'each sale of this version has one supply date' },
    { path: 'a simplified invoice', why: 'no sale of this version is one' },
    { path: 'cash accounting', why: 'no sale of this version is under it' },
    { path: 'every other case of the VAT packs', why: 'the VAT packs test the engine on every case (OBT Part 6 clause 7.1); this set tests the receipts of some' },
  ]);
  // Each reason is true of the packs that the set names, and of the set.
  const cases = set.packs.flatMap((p) => PACKS.get(p.pack).cases);
  const ofTheState = cases.filter((c) => c.facts.seller?.country === set.governing_state);
  assert.equal(cases.filter((c) => c.expect.vat_category === 'G').length, 0);
  assert.equal(ofTheState.filter((c) => c.expect.place_of_supply?.country === set.governing_state && c.expect.liability?.who === 'customer').length, 0);
  for (const scheme of ['sme', 'oss_union', 'ioss', 'margin_scheme']) {
    assert.ok(ofTheState.some((c) => c.expect.scheme === scheme), `a case of ${scheme}`);
    assert.ok(!receipts.some((i) => i.decisions.some((d) => d.expect.scheme === scheme)), `no sale of ${scheme}`);
  }
  assert.ok(receipts.every((i) => i.document.line_count === 1 && i.decisions.length === 1 && i.document.currency === 'EUR' && i.document.type !== '383'));
  // A sale that another State governs (OBT Part 3 OBT-RCP-4-02): a taxable supply that the seller of the governing
  // State makes in another Member State, the VAT its own, under no scheme. Such cases are in the packs, and none names
  // an article of that State's law, which a receipt names (OBT-RCP-5.5-17). No sale of the set is one.
  const governedElsewhere = (c) => c.expect.treatment === 'taxable' && c.expect.liability?.who === 'supplier' && !c.expect.scheme && c.expect.place_of_supply?.country !== set.governing_state;
  assert.deepEqual(ofTheState.filter(governedElsewhere).map((c) => c.id), ['eu-core-020', 'eu-core-033', 'eu-core-035', 'eu-core-041']);
  for (const c of ofTheState.filter(governedElsewhere)) assert.ok(!(c.expect.national_law ?? []).some((l) => l.act.split('-')[0] === c.expect.place_of_supply.country), c.id);
  assert.ok(!receipts.some((i) => i.decisions.some((d) => governedElsewhere(d))));
  assert.deepEqual([...new Set(set.items.map((i) => saleCase(i).case.id))].sort(), ['eu-core-001', 'eu-core-006', 'eu-core-022', 'pt-001', 'pt-002', 'pt-003', 'pt-013', 'pt-017', 'pt-018', 'pt-038']);
  // The set holds both kinds of sale.
  assert.deepEqual([receipts.length, refused.length], [13, 1]);
});

test('each sale has the facts and the expected decision of its case of the VAT packs, of the day of the sale; the set invents no law value', () => {
  assert.deepEqual(set.packs.map((p) => p.pack), ['pt', 'eu-core']);
  const published = publishedPacks();
  for (const p of set.packs) {
    assert.equal(published.get(`${p.pack}@${p.version}`)?.sha256, p.sha256, `${p.pack}@${p.version} is a published version`);
    const pack = PACKS.get(p.pack);
    assert.deepEqual(p, { pack: pack.pack, version: pack.version, sha256: pack.sha256, law_read_on: pack.law_read_on });
  }
  for (const item of set.items) {
    const sale = saleCase(item);
    const c = caseOf(sale.case);
    assert.ok(c, `${item.id}: the case ${sale.case.id}`);
    assert.deepEqual(sale.case, { pack: sale.case.pack, version: PACKS.get(sale.case.pack).version, id: c.id, date: c.date }, item.id);
    assert.deepEqual(sale.facts, c.facts, `${item.id}: the copy of the case's facts`);
    if (item.expects === 'no_receipt') { assert.ok(!Object.hasOwn(item, 'expect')); continue; }
    assert.deepEqual(sale.expect, c.expect, `${item.id}: the copy of the case's expect`);
    assert.equal(item.document.chargeable_date ?? item.document.supply_date, c.date, `${item.id}: the sale is of the day of its case`);
    // One decision for all the lines: its amounts are the document's.
    assert.deepEqual(item.decisions.map((d) => [d.lines, d.net, d.vat]), [['all', item.document.net, item.document.vat]], item.id);
    assert.equal(item.seller.country, set.governing_state, item.id);
    // The region of the place of supply: the case's own, or, where the place is in the governing State and the case
    // gives no region, the region that the goods leave from (the seller's, by the facts).
    const place = c.expect.place_of_supply;
    assert.equal(sale.place_region, place.country === set.governing_state && place.region === undefined ? c.facts.seller.region : undefined, `${item.id}: the region of the place`);
  }
  assert.deepEqual(receipts.filter((i) => i.decisions[0].place_region !== undefined).map((i) => [i.id, i.decisions[0].place_region]), [['eu-goods-to-a-business', 'mainland']]);
});

// ---------------------------------------------------------------- the instances
const kids = (node, local) => node.children.filter((c) => c.local === local);
const textOf = (node) => node.children.map((c) => c.text ?? '').join('');
/** The text of the first element at this path of local names under `root`, or undefined. */
function textAt(root, path) {
  let node = root;
  for (const name of path) { node = kids(node, name)[0]; if (!node) return undefined; }
  return textOf(node);
}
/** Every element under `node`, itself too. */
function elements(node, out = []) {
  out.push(node);
  for (const c of node.children) if (c.local) elements(c, out);
  return out;
}
const cents = (v) => { assert.match(v, /^\d+\.\d{2}$/); return Math.round(Number(v) * 100); };
/** What an instance states, read with the reference checker's own XML reader. */
function stated(item) {
  const root = parseXml(text(item));
  const credit = root.local === 'CreditNote';
  const party = (tag) => ({
    name: textAt(root, [tag, 'Party', 'PartyLegalEntity', 'RegistrationName']), registration: textAt(root, [tag, 'Party', 'PartyLegalEntity', 'CompanyID']),
    vat: textAt(root, [tag, 'Party', 'PartyTaxScheme', 'CompanyID']), street: textAt(root, [tag, 'Party', 'PostalAddress', 'StreetName']), city: textAt(root, [tag, 'Party', 'PostalAddress', 'CityName']),
    postal: textAt(root, [tag, 'Party', 'PostalAddress', 'PostalZone']), country: textAt(root, [tag, 'Party', 'PostalAddress', 'Country', 'IdentificationCode']),
  });
  const category = (node, tag) => ({ category: textAt(node, [tag, 'ID']), rate: textAt(node, [tag, 'Percent']), reason: textAt(node, [tag, 'TaxExemptionReason']) });
  return {
    root, credit,
    type: textAt(root, [credit ? 'CreditNoteTypeCode' : 'InvoiceTypeCode']), id: textAt(root, ['ID']), issue: textAt(root, ['IssueDate']), due: textAt(root, ['DueDate']),
    taxPoint: textAt(root, ['TaxPointDate']), terms: textAt(root, ['PaymentTerms', 'Note']), currency: textAt(root, ['DocumentCurrencyCode']), supply: textAt(root, ['Delivery', 'ActualDeliveryDate']),
    deliverTo: textAt(root, ['Delivery', 'DeliveryLocation', 'Address', 'Country', 'IdentificationCode']),
    corrects: textAt(root, ['BillingReference', 'InvoiceDocumentReference', 'ID']), correctsDate: textAt(root, ['BillingReference', 'InvoiceDocumentReference', 'IssueDate']),
    net: textAt(root, ['LegalMonetaryTotal', 'TaxExclusiveAmount']), lineTotal: textAt(root, ['LegalMonetaryTotal', 'LineExtensionAmount']),
    gross: textAt(root, ['LegalMonetaryTotal', 'TaxInclusiveAmount']), prepaid: textAt(root, ['LegalMonetaryTotal', 'PrepaidAmount']), payable: textAt(root, ['LegalMonetaryTotal', 'PayableAmount']),
    vat: textAt(root, ['TaxTotal', 'TaxAmount']),
    seller: party('AccountingSupplierParty'), buyer: party('AccountingCustomerParty'),
    lines: kids(root, credit ? 'CreditNoteLine' : 'InvoiceLine').map((l) => ({
      ...category(kids(l, 'Item')[0], 'ClassifiedTaxCategory'), number: textAt(l, ['ID']), quantity: textAt(l, [credit ? 'CreditedQuantity' : 'InvoicedQuantity']),
      name: textAt(l, ['Item', 'Name']), net: textAt(l, ['LineExtensionAmount']), price: textAt(l, ['Price', 'PriceAmount']),
    })),
    groups: kids(kids(root, 'TaxTotal')[0], 'TaxSubtotal').map((g) => ({ ...category(g, 'TaxCategory'), net: textAt(g, ['TaxableAmount']), vat: textAt(g, ['TaxAmount']) })),
  };
}
/** The name of a VAT category in the code list of EN 16931 (UNCL 5305): what an instance gives where the Norm asks a reason. */
const CATEGORY_NAME = { E: 'Exempt from tax', AE: 'VAT Reverse charge', K: 'VAT exempt for EEA intra-community supply of goods and services', O: 'Service outside scope of tax' };
/** The example seller: one name and one street, and a city and a postal code by its region of the case's facts. */
const SELLER = { name: 'Example Seller, Lda. (not real)', street: 'Rua do Exemplo 1' };
const PLACE_OF_REGION = { mainland: ['Lisboa', '1000-001'], madeira: ['Funchal', '9000-001'], azores: ['Ponta Delgada', '9500-001'] };
/** The example customers: a consumer of the seller's own city, a Lisbon business, a German business, a business of the United States. */
function buyerOf(facts, seller) {
  if (facts.buyer.taxable_person === false) return ['A consumer (not real)', 'Rua da Amostra 2', seller.city, seller.postal];
  return { PT: ['Exemplo Cliente, Lda. (not real)', 'Rua da Amostra 3', 'Lisboa', '1050-001'], DE: ['Beispiel GmbH (not real)', 'Beispielstrasse 1', 'Berlin', '10115'] }[facts.buyer.country]
    ?? ['Example Inc. (not real)', '1 Example Street', 'New York', '10001'];
}
/** The self-billed codes of BT-3 (UNCL 1001), each with the type that its receipt keeps (OBT Part 3 Annex D). */
const SELF_BILLED_OF = { 389: '380', 261: '381', 527: '383', 500: '386' };
/** What each sale sells, in the words of the one line of its instance: what the facts of its case say of the supply. */
const LINE_NAME = {
  'pt-intermediate-meal': 'A meal served at a restaurant table', 'pt-reduced-taxi': 'A taxi ride within Lisbon', 'pt-exempt-health': 'A psychologist\'s therapy session',
  'eu-goods-to-a-business': 'Goods',
};
/**
 * Every element that an instance of the set has, under its parent, in the order of UBL 2.1 (the Invoice schema and
 * the CreditNote schema: a credit note has no due date at its top). An element that is not here under that parent,
 * or that comes before one that this list puts first, is not in a file: no contact, no e-mail, no party identifier.
 */
const ORDER = {
  Invoice: ['CustomizationID', 'ID', 'IssueDate', 'DueDate', 'InvoiceTypeCode', 'DocumentCurrencyCode', 'AccountingSupplierParty', 'AccountingCustomerParty', 'Delivery', 'PaymentTerms', 'TaxTotal',
    'LegalMonetaryTotal', 'InvoiceLine'],
  CreditNote: ['CustomizationID', 'ID', 'IssueDate', 'CreditNoteTypeCode', 'DocumentCurrencyCode', 'BillingReference', 'AccountingSupplierParty', 'AccountingCustomerParty', 'Delivery', 'PaymentTerms',
    'TaxTotal', 'LegalMonetaryTotal', 'CreditNoteLine'],
  BillingReference: ['InvoiceDocumentReference'], InvoiceDocumentReference: ['ID', 'IssueDate'],
  AccountingSupplierParty: ['Party'], AccountingCustomerParty: ['Party'], Party: ['PostalAddress', 'PartyTaxScheme', 'PartyLegalEntity'],
  PostalAddress: ['StreetName', 'CityName', 'PostalZone', 'Country'], Country: ['IdentificationCode'], PartyTaxScheme: ['CompanyID', 'TaxScheme'], TaxScheme: ['ID'],
  PartyLegalEntity: ['RegistrationName', 'CompanyID'], Delivery: ['ActualDeliveryDate', 'DeliveryLocation'], DeliveryLocation: ['Address'], Address: ['Country'],
  PaymentTerms: ['Note'], TaxTotal: ['TaxAmount', 'TaxSubtotal'], TaxSubtotal: ['TaxableAmount', 'TaxAmount', 'TaxCategory'], TaxCategory: ['ID', 'Percent', 'TaxExemptionReason', 'TaxScheme'],
  LegalMonetaryTotal: ['LineExtensionAmount', 'TaxExclusiveAmount', 'TaxInclusiveAmount', 'PrepaidAmount', 'PayableAmount'],
  InvoiceLine: ['ID', 'InvoicedQuantity', 'LineExtensionAmount', 'Item', 'Price'], CreditNoteLine: ['ID', 'CreditedQuantity', 'LineExtensionAmount', 'Item', 'Price'],
  Item: ['Name', 'ClassifiedTaxCategory'], ClassifiedTaxCategory: ['ID', 'Percent', 'TaxScheme'], Price: ['PriceAmount'],
};
/** The example numbers of the set: three VAT numbers that fail their check digit, and a made-up registration, all zeros. */
const NUMBERS = ['DE123456789', 'EIN 00-0000000', 'PT123456780', 'PT500000001'];

test('each instance: the checker reads it as an EN 16931 UBL instance, and it carries the facts of its sale, with no other element, attribute, comment or identifier', () => {
  const seen = new Set();
  for (const item of set.items) {
    const read = readEinvoice(item.bytes);
    assert.equal(read.ok, true, item.id);
    assert.deepEqual([read.syntax, read.specification, read.process], ['ubl-2.1', 'urn:cen.eu:en16931:2017', null], item.id);
    // One XML declaration, then the elements: no comment, no document type, no CDATA, no processing instruction.
    const xml = text(item);
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<') && xml.split('<?').length === 2 && !xml.includes('<!'), `${item.id}: the instance holds elements only`);
    const s = stated(item);
    const { case: c, facts } = saleCase(item);
    const prepayment = item.id === 'pt-prepayment';
    // The instance has the id of its sale as its number, and the day of its case: it is not the issuer's document.
    assert.equal(s.id, item.id);
    assert.equal(s.issue, c.date, item.id);
    // The supply is on the day of the case. For the payment on account it is two weeks later, and the payment terms
    // say when the customer paid. No instance has a BT-7: an instance is of the day of its sale.
    assert.deepEqual([s.taxPoint, s.supply, s.terms], [undefined, prepayment ? '2026-12-15' : c.date, prepayment ? `The customer paid on account on ${c.date}.` : s.credit ? 'The amount goes back to the customer.' : undefined], item.id);
    // The parties: the example seller in the region of the facts, and the customer that the facts say.
    const [city, postal] = PLACE_OF_REGION[facts.seller.region];
    assert.deepEqual([s.seller.name, s.seller.street, s.seller.city, s.seller.postal, s.seller.country], [SELLER.name, SELLER.street, city, postal, facts.seller.country], `${item.id}: the seller of the facts`);
    assert.deepEqual([s.buyer.name, s.buyer.street, s.buyer.city, s.buyer.postal, s.buyer.country], [...buyerOf(facts, s.seller), facts.buyer.country], `${item.id}: the customer of the facts`);
    if (facts.buyer.postal_code !== undefined) assert.equal(s.buyer.postal, facts.buyer.postal_code, item.id);
    assert.equal(s.buyer.vat, facts.buyer.vat_number, `${item.id}: the customer's VAT number is on the instance when the facts give one, and only then`);
    assert.equal(s.buyer.registration, facts.buyer.business_proof === 'non_eu_tax_number' ? 'EIN 00-0000000' : undefined, `${item.id}: a tax number of a third country, when the facts say that the customer gave one`);
    // One line of one unit, one VAT group, and amounts that add up.
    assert.deepEqual([s.lines.length, s.groups.length, kids(s.root, 'TaxTotal').length], [1, 1, 1], item.id);
    const [line] = s.lines;
    const [group] = s.groups;
    assert.deepEqual([line.number, line.quantity, line.reason], ['1', '1', undefined], item.id);
    assert.deepEqual([line.category, line.rate], [group.category, group.rate], `${item.id}: the line and the group have one VAT category and one rate`);
    assert.deepEqual([line.net, line.price, group.net, s.lineTotal], [s.net, s.net, s.net, s.net], item.id);
    assert.equal(group.vat, s.vat, item.id);
    assert.equal(cents(s.net) + cents(s.vat), cents(s.gross), item.id);
    // What is left to pay: all of it, with a due date after the day of issue; or nothing, when the customer paid on
    // account. The credit note has its payment terms in words.
    assert.deepEqual([s.prepaid, s.payable], prepayment ? [s.gross, '0.00'] : [undefined, s.gross], item.id);
    if (s.credit || prepayment) assert.equal(s.due, undefined, item.id);
    else assert.deepEqual([s.due, s.due >= s.issue], ['2026-12-31', true], `${item.id}: the due date, not before the day of issue`);
    assert.equal(line.name, LINE_NAME[item.id] ?? 'A service', `${item.id}: what the sale sells`);
    assert.equal(facts.supply.national_item !== undefined, ['pt-intermediate-meal', 'pt-reduced-taxi', 'pt-exempt-health'].includes(item.id), `${item.id}: a sale of a national list item says what it sells`);
    if (group.category === 'S') {
      assert.equal(group.reason, undefined, item.id);
      assert.equal(Math.round(cents(s.net) * Number(group.rate) / 100), cents(s.vat), item.id);
    } else {
      assert.equal(group.reason, CATEGORY_NAME[group.category], `${item.id}: the reason is the name of the category, and names no law`);
      assert.deepEqual([group.rate, s.vat], [group.category === 'O' ? undefined : '0', '0.00'], item.id);
    }
    // Each element under its parent and in its order; no attribute but the currency and the unit; each tax scheme
    // is VAT; each identifier is one of the example numbers.
    for (const e of elements(s.root)) {
      const children = e.children.filter((k) => k.local).map((k) => k.local);
      const places = children.map((k) => (ORDER[e.local] ?? []).indexOf(k));
      assert.ok(places.every((at, n) => at !== -1 && (n === 0 || at > places[n - 1])), `${item.id}: ${e.local} holds ${children.join(', ')}`);
      for (const k of children) seen.add(`${e.local}/${k}`);
      const attrs = e.attrs.map((a) => `${a.qname}=${a.value}`);
      const want = /Amount$/.test(e.local) ? ['currencyID=EUR'] : /Quantity$/.test(e.local) ? ['unitCode=C62'] : [];
      assert.deepEqual(attrs, want, `${item.id}: the attributes of ${e.local}`);
      if (e.local === 'CompanyID') assert.ok(NUMBERS.includes(textOf(e)), `${item.id}: ${textOf(e)}`);
      if (e.local === 'TaxScheme') assert.equal(textAt(e, ['ID']), 'VAT', item.id);
    }
    // Category O: the Norm lets the instance carry no VAT number (BR-O-02), so the seller's number is its
    // registration there. Every other instance has the seller's VAT number, a refused one too.
    assert.deepEqual([s.seller.vat, s.seller.registration], group.category === 'O' ? [undefined, 'PT123456780'] : ['PT123456780', undefined], item.id);
    if (item.expects !== 'receipt') continue;
    // What the item says that the sale decides is what the instance states.
    // A self-billed instance has the self-billed code; its sale states the seller's own type and `self_billed`.
    assert.deepEqual(item.document, {
      type: SELF_BILLED_OF[s.type] ?? s.type, ...(SELF_BILLED_OF[s.type] === undefined ? {} : { self_billed: true }), supply_date: s.supply, ...(prepayment ? { chargeable_date: s.issue } : {}), currency: s.currency, net: s.net, vat: s.vat, gross: s.gross,
      line_count: s.lines.length, ...(s.deliverTo === undefined ? {} : { deliver_to_country: s.deliverTo }),
    }, item.id);
    const { expect } = item.decisions[0];
    assert.equal(group.category, expect.vat_category, `${item.id}: the VAT category of the case`);
    if (expect.rate !== undefined) assert.equal(group.rate, expect.rate, `${item.id}: the rate of the case`);
    else assert.notEqual(group.category, 'S', item.id);
    // Category O: the set does not say whether the issuer's own document states the seller's VAT number.
    assert.deepEqual(item.seller, group.category === 'O' ? { country: s.seller.country } : { country: s.seller.country, vat_id_on_document: true }, item.id);
    assert.deepEqual(item.buyer, { country: s.buyer.country, vat_id_on_document: s.buyer.vat !== undefined }, item.id);
    // Goods that leave: they start in the seller's State, and the country of delivery is the customer's. A service states none.
    assert.equal(s.deliverTo, group.category === 'K' ? facts.buyer.country : undefined, item.id);
    if (group.category === 'K') assert.equal(facts.supply.dispatch_country, s.seller.country, item.id);
    assert.equal(s.credit, item.document.type === '381', item.id);
    assert.equal(s.corrects, item.corrects, item.id);
  }
  // Every place of the list is used by a file of the set.
  assert.deepEqual([...seen].sort(), Object.entries(ORDER).flatMap(([parent, list]) => list.map((k) => `${parent}/${k}`)).sort());
});

// The check digit of a VAT number, by State: true when the number passes it (it could be a real one), false when it
// fails it, undefined for a form that the rule does not know. The same rules as the test of the VAT packs
// (the package obt-vat-conformance): no number that passes is written in this package.
const PASSES_CHECK = {
  // Portugal: 9 digits, the last one modulo 11 over the weights 9 to 2.
  PT: (n) => {
    if (!/^\d{9}$/.test(n)) return undefined;
    const r = [...n.slice(0, 8)].reduce((sum, d, i) => sum + Number(d) * (9 - i), 0) % 11;
    return Number(n[8]) === (r < 2 ? 0 : 11 - r);
  },
  // Germany: 9 digits, the last one by ISO 7064 MOD 11,10.
  DE: (n) => {
    if (!/^\d{9}$/.test(n)) return undefined;
    let p = 10;
    for (const d of n.slice(0, 8)) { const s = (Number(d) + p) % 10 || 10; p = (2 * s) % 11; }
    return Number(n[8]) === (11 - p) % 10;
  },
};

test('every VAT number of the set fails its State\'s check digit, so it can be nobody\'s', () => {
  // Each rule tells numbers apart: of the numbers that differ in the check digit only, exactly one passes.
  for (const [state, body] of [['PT', '50000000'], ['DE', '12345678']]) assert.equal([...'0123456789'].filter((e) => PASSES_CHECK[state](body + e)).length, 1, `${state}${body}`);
  const numbers = new Map();
  for (const item of set.items) {
    for (const m of text(item).matchAll(/<cbc:CompanyID[^>]*>([^<]*)<\/cbc:CompanyID>/g)) numbers.set(m[1], item.id);
    if (typeof saleCase(item).facts.buyer?.vat_number === 'string') numbers.set(saleCase(item).facts.buyer.vat_number, `${item.id} (facts)`);
  }
  assert.deepEqual([...numbers.keys()].sort(), NUMBERS);
  for (const [number, at] of numbers) {
    if (number === 'EIN 00-0000000') continue; // the business of the United States has no VAT number: a made-up registration
    const passes = PASSES_CHECK[number.slice(0, 2)]?.(number.slice(2));
    assert.notEqual(passes, undefined, `${at}: ${number} has a form with no check digit rule in this test; add its rule`);
    assert.equal(passes, false, `${at}: ${number} passes its State's check digit, so it could be a real number; use one that fails it`);
  }
  // No VAT number that the set does not list is in the set's own file.
  assert.deepEqual([...new Set(readFileSync(TEST_SET_FILE, 'utf8').match(/\b[A-Z]{2}\d{8,12}\b/g))].sort(), ['DE123456789', 'PT500000001']);
});

/** The first sale, with another id and another document type: the instance that a sale of the same facts has. */
const likeTheFirst = (id, type = '380') => text(byId('pt-standard-mainland')).replace('<cbc:ID>pt-standard-mainland</cbc:ID>', `<cbc:ID>${id}</cbc:ID>`)
  .replace('<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>', `<cbc:InvoiceTypeCode>${type}</cbc:InvoiceTypeCode>`);

test('the invoice that a credit note corrects, the note, and the prepayment invoice', () => {
  // One sale is expected corrected: the one that the credit note names. Every other receipt is expected valid.
  assert.deepEqual(receipts.filter((i) => i.status !== 'valid').map((i) => [i.id, i.status]), [['pt-corrected-invoice', 'corrected']]);
  assert.deepEqual(receipts.filter((i) => i.corrects !== undefined).map((i) => [i.id, i.corrects, i.document.type]), [['pt-credit-note', 'pt-corrected-invoice', '381']]);
  assert.ok(set.items.indexOf(byId('pt-corrected-invoice')) < set.items.indexOf(byId('pt-credit-note')));
  // The corrected invoice is the first sale again, with its own id.
  assert.equal(text(byId('pt-corrected-invoice')), likeTheFirst('pt-corrected-invoice'));
  const { id: _id, title: _title, file: _file, sha256: _sha, status: _status, bytes: _bytes, ...firstSale } = byId('pt-standard-mainland');
  const { id: _id2, title: _title2, file: _file2, sha256: _sha2, status: _status2, bytes: _bytes2, ...correctedSale } = byId('pt-corrected-invoice');
  assert.deepEqual(correctedSale, firstSale);
  // The note is for the whole of that invoice: the same amounts, positive (OBT Part 3 OBT-RCP-5.1-03: a credit), and it names the sale.
  const note = byId('pt-credit-note');
  const s = stated(note);
  assert.deepEqual([s.credit, s.type, s.corrects, s.correctsDate], [true, '381', 'pt-corrected-invoice', stated(byId('pt-corrected-invoice')).issue]);
  assert.deepEqual([note.document.net, note.document.vat, note.document.gross], [correctedSale.document.net, correctedSale.document.vat, correctedSale.document.gross]);
  assert.deepEqual(note.decisions[0].expect, correctedSale.decisions[0].expect);
  assert.equal(textAt(s.root, ['PaymentTerms', 'Note']), 'The amount goes back to the customer.');
  // The prepayment invoice is the first sale, paid on account: the type 386, no due date, the supply two weeks
  // later, the day of the payment in the payment terms, the whole amount paid and nothing left to pay.
  assert.equal(text(byId('pt-prepayment')), likeTheFirst('pt-prepayment', '386')
    .replace('  <cbc:DueDate>2026-12-31</cbc:DueDate>\n', '')
    .replace('<cbc:ActualDeliveryDate>2026-12-01</cbc:ActualDeliveryDate>', '<cbc:ActualDeliveryDate>2026-12-15</cbc:ActualDeliveryDate>')
    .replace('  </cac:Delivery>\n', '  </cac:Delivery>\n  <cac:PaymentTerms><cbc:Note>The customer paid on account on 2026-12-01.</cbc:Note></cac:PaymentTerms>\n')
    .replace('    <cbc:PayableAmount currencyID="EUR">123.00</cbc:PayableAmount>', '    <cbc:PrepaidAmount currencyID="EUR">123.00</cbc:PrepaidAmount>\n    <cbc:PayableAmount currencyID="EUR">0.00</cbc:PayableAmount>'));
  assert.deepEqual(byId('pt-prepayment').document, { type: '386', supply_date: '2026-12-15', chargeable_date: '2026-12-01', currency: 'EUR', net: '100.00', vat: '23.00', gross: '123.00', line_count: 1 });
  assert.deepEqual(receipts.filter((i) => i.document.chargeable_date !== undefined).map((i) => i.id), ['pt-prepayment']);
});

/** OBT Part 3 where it is: in `spec/` beside the packages, or in a `spec/` folder one level under `docs/`. */
const PART3 = (() => {
  const name = 'obt-part3-compliance-receipt.md';
  const root = join(HERE, '../../..');
  const docs = join(root, 'docs');
  const under = existsSync(docs) ? readdirSync(docs).map((d) => join(docs, d, 'spec', name)) : [];
  return [join(root, 'spec', name), ...under].find((f) => existsSync(f));
})();

test('the sales that get no receipt: the document type and the case of each, and the words of OBT Part 3', () => {
  assert.deepEqual(refused.map((i) => [i.id, i.why.rule, i.document_type]), [['refused-type-384', 'Part 3 clause 1', '384']]);
  assert.ok(PART3, 'obt-part3-compliance-receipt.md beside the packages');
  const lines = readFileSync(PART3, 'utf8').split('\n');
  for (const i of refused) {
    assert.equal(lines.filter((l) => l.includes(i.why.words)).length, 1, `${i.id}: the words are one line of OBT Part 3, word for word`);
    // The words are the rule's own: in the row of that requirement, or in that clause (after its heading, before the next one).
    const at = lines.findIndex((l) => l.includes(i.why.words));
    const clause = /^Part 3 clause (\d+)$/.exec(i.why.rule);
    if (clause === null) assert.ok(lines[at].startsWith(`| ${i.why.rule} |`), `${i.id}: the words are of the row ${i.why.rule}`);
    else {
      const start = lines.findIndex((l) => l.startsWith(`## ${clause[1]} `));
      const end = lines.findIndex((l, n) => n > start && l.startsWith('## '));
      assert.ok(start !== -1 && start < at && at < end, `${i.id}: the words are of clause ${clause[1]}`);
    }
    assert.equal(stated(i).type, i.document_type, `${i.id}: the document type of the sale is the one of its instance`);
  }
  // A corrected invoice (384, a code of EN 16931 BT-3): the first sale, but for the document type, a type that clause 1
  // does not cover. Nothing else is a ground to refuse it.
  assert.equal(text(byId('refused-type-384')), likeTheFirst('refused-type-384', '384'));
  assert.ok(!RECEIPT_DOCUMENT_TYPES.includes('384') && !Object.hasOwn(SELF_BILLED_OF, '384'));
  assert.deepEqual(byId('refused-type-384').facts, byId('pt-standard-mainland').decisions[0].facts);
  assert.deepEqual(byId('refused-type-384').case, byId('pt-standard-mainland').decisions[0].case);
});

test('the self-billed sale: the first sale to a Lisbon business that draws up the invoice itself (OBT Part 3 OBT-RCP-5.3-23)', () => {
  const self = byId('pt-self-billed');
  // Its case is the first sale's case with a business as the buyer: the same day, the same expected decision.
  const c = caseOf(self.decisions[0].case);
  const firstCase = caseOf(byId('pt-standard-mainland').decisions[0].case);
  assert.deepEqual([c.id, c.title], ['pt-038', 'A service to a Lisbon business: the mainland standard rate']);
  assert.deepEqual({ ...c.facts, buyer: firstCase.facts.buyer }, firstCase.facts);
  assert.deepEqual(c.facts.buyer, { country: 'PT', postal_code: '1050-001', taxable_person: true, vat_number: 'PT500000001', vat_number_valid: true });
  assert.deepEqual([c.date, c.expect, c.rests_on, c.sources], [firstCase.date, firstCase.expect, firstCase.rests_on, firstCase.sources]);
  // The instance: the first sale's, with the self-billed code 389 and the business, its VAT number on the document.
  const s = stated(self);
  assert.equal(s.type, '389');
  assert.deepEqual([s.buyer.name, s.buyer.city, s.buyer.postal, s.buyer.country, s.buyer.vat], ['Exemplo Cliente, Lda. (not real)', 'Lisboa', '1050-001', 'PT', 'PT500000001']);
  const { id: _i, title: _t, file: _f, sha256: _h, bytes: _b, decisions: [d], ...rest } = self;
  const { id: _i2, title: _t2, file: _f2, sha256: _h2, bytes: _b2, decisions: [d1], ...firstRest } = byId('pt-standard-mainland');
  // The sale states the seller's own type, 380, and that the buyer drew it up; the rest is the first sale's.
  assert.deepEqual(rest, { ...firstRest, document: { ...firstRest.document, self_billed: true }, buyer: { country: 'PT', vat_id_on_document: true } });
  assert.deepEqual(Object.keys(rest.document), ['type', 'self_billed', 'supply_date', 'currency', 'net', 'vat', 'gross', 'line_count']);
  assert.deepEqual({ ...d, case: d1.case, facts: d1.facts }, d1);
  assert.equal(d.expect.place_of_supply.region, 'mainland');
});

// ---------------------------------------------------------------- the form of a set
const item = (s, id) => s.items.find((i) => i.id === id);
const first = (s) => item(s, 'pt-standard-mainland');
const note = (s) => item(s, 'pt-credit-note');
const refusedSale = (s) => item(s, 'refused-type-384');
const AT_FIRST = 'items[0] (pt-standard-mainland)';
const AT_NOTE = 'items[10] (pt-credit-note)';
const AT_REFUSED = 'items[13] (refused-type-384)';
const TOP = 'a test set has format, version, governing_state, cen_validation, packs, missing and items';
const ITEM = 'an item has id, title, file, form, sha256, cen_validated, expects, and what its kind asks';
const DECISION = 'decisions[0]: lines, net, vat, case, facts, expect, and place_region where the case gives no region';
const WHY = 'why: the rule of OBT Part 3 that says so (an id as OBT-RCP-4-02, or Part 3 clause 1), and its words';
const PLACE_REGION = 'decisions[0].place_region is a region, for a place of supply whose region the case does not give';
const AT_GOODS = 'items[7] (eu-goods-to-a-business)';
const CASE = 'the pack, its version, the id of the case and its day';
const DOCUMENT = 'document: type, supply_date, currency, net, vat, gross, line_count; self_billed when the buyer drew it up; chargeable_date when it is another day; deliver_to_country for goods that are delivered';
const FACTS_COUNTRIES = 'decisions[0].facts: the seller and the buyer are of the countries that the sale states';
const LINES = 'decisions[0].lines is "all", or pairs [first, last] of line numbers that go up and do not overlap';
/** A sale of three lines in two decisions: lines 1 to 2, and line 3. */
function threeLines(s, lines = [[[1, 2]], [[3, 3]]]) {
  const f = first(s);
  f.document.line_count = 3;
  f.decisions = [{ ...structuredClone(f.decisions[0]), lines: lines[0], net: '60.00', vat: '13.80' }, { ...structuredClone(f.decisions[0]), lines: lines[1], net: '40.00', vat: '9.20' }];
}

test('a set that has not its form is refused, each fault by its own words and by no other', () => {
  const broken = [
    // the set
    ['a list', () => [], [TOP]],
    ['null', () => null, [TOP]],
    ['a text', () => 'a set', [TOP]],
    ['one member more', (s) => { s.extra = 1; }, [TOP]],
    ['no missing list', (s) => { delete s.missing; }, [TOP]],
    ['a $comment that is no text', (s) => { s.$comment = 1; }, ['$comment is a text']],
    ['another format', (s) => { s.format = 'obt-issuer-test-set/v1'; }, ['format is obt-issuer-test-set/v0']],
    ['a version of three numbers', (s) => { s.version = '0.1.0'; }, ['version is two numbers with a "." between them']],
    ['a version with a text before it', (s) => { s.version = 'v0.1'; }, ['version is two numbers with a "." between them']],
    ['a version with a zero before a number', (s) => { s.version = '0.01'; }, ['version is two numbers with a "." between them']],
    ['a version with a zero before its first number', (s) => { s.version = '00.1'; }, ['version is two numbers with a "." between them']],
    ['a governing State in small letters', (s) => { s.governing_state = 'pt'; }, ['governing_state is a country code', ...s14('seller.country is the governing State of the set')]],
    ['a governing State of three letters', (s) => { s.governing_state = 'PRT'; }, ['governing_state is a country code', ...s14('seller.country is the governing State of the set')]],
    ['a governing State with a digit', (s) => { s.governing_state = 'P1'; }, ['governing_state is a country code', ...s14('seller.country is the governing State of the set')]],
    ['another governing State', (s) => { s.governing_state = 'ES'; }, s14('seller.country is the governing State of the set')],
    ['no version of the CEN artefacts', (s) => { delete s.cen_validation.version; }, ['cen_validation: the artefacts, their version (three numbers) and the rule', ...all14('cen_validated is the version of the CEN artefacts that the set names')]],
    ['a version of the CEN artefacts with a letter before it', (s) => { s.cen_validation.version = 'v1.3.16'; for (const i of s.items) i.cen_validated = 'v1.3.16'; }, ['cen_validation: the artefacts, their version (three numbers) and the rule', ...all14('cen_validated is the version of the CEN artefacts that the set names')]],
    ['a version of the CEN artefacts with a word after it', (s) => { s.cen_validation.version = '1.3.16-beta'; for (const i of s.items) i.cen_validated = '1.3.16-beta'; }, ['cen_validation: the artefacts, their version (three numbers) and the rule', ...all14('cen_validated is the version of the CEN artefacts that the set names')]],
    ['a version of the CEN artefacts with a zero before a number', (s) => { s.cen_validation.version = '1.03.16'; for (const i of s.items) i.cen_validated = '1.03.16'; }, ['cen_validation: the artefacts, their version (three numbers) and the rule', ...all14('cen_validated is the version of the CEN artefacts that the set names')]],
    ['a version of the CEN artefacts of two numbers', (s) => { s.cen_validation.version = '1.3'; for (const i of s.items) i.cen_validated = '1.3'; }, ['cen_validation: the artefacts, their version (three numbers) and the rule', ...all14('cen_validated is the version of the CEN artefacts that the set names')]],
    ['no rule of the CEN validation', (s) => { s.cen_validation.rule = ''; }, ['cen_validation: the artefacts, their version (three numbers) and the rule', ...all14('cen_validated is the version of the CEN artefacts that the set names')]],
    ['no name of the CEN artefacts', (s) => { s.cen_validation.artefacts = ' '; }, ['cen_validation: the artefacts, their version (three numbers) and the rule', ...all14('cen_validated is the version of the CEN artefacts that the set names')]],
    ['one member more in cen_validation', (s) => { s.cen_validation.more = 'x'; }, ['cen_validation: the artefacts, their version (three numbers) and the rule', ...all14('cen_validated is the version of the CEN artefacts that the set names')]],
    ['no pack', (s) => { s.packs = []; }, ['packs: each pack, its version, the SHA-256 of its file and the day its law was read', ...all14case('it names a pack that the set does not name')]],
    ['a pack with a SHA-256 in capital letters', (s) => { s.packs[0].sha256 = s.packs[0].sha256.toUpperCase(); }, ['packs: each pack, its version, the SHA-256 of its file and the day its law was read', ...all14case('it names a pack that the set does not name')]],
    ['a pack with a SHA-256 of 65 digits', (s) => { s.packs[0].sha256 += '0'; }, ['packs: each pack, its version, the SHA-256 of its file and the day its law was read', ...all14case('it names a pack that the set does not name')]],
    ['a pack with no day of its law', (s) => { delete s.packs[1].law_read_on; }, ['packs: each pack, its version, the SHA-256 of its file and the day its law was read', ...all14case('it names a pack that the set does not name')]],
    ['a pack with a day that is no day', (s) => { s.packs[1].law_read_on = '2026-02-30'; }, ['packs: each pack, its version, the SHA-256 of its file and the day its law was read', ...all14case('it names a pack that the set does not name')]],
    ['a pack with no name', (s) => { s.packs[0].pack = ''; }, ['packs: each pack, its version, the SHA-256 of its file and the day its law was read', ...all14case('it names a pack that the set does not name')]],
    ['a pack with no version', (s) => { s.packs[0].version = ''; }, ['packs: each pack, its version, the SHA-256 of its file and the day its law was read', ...all14case('it names a pack that the set does not name')]],
    ['a pack with one member more', (s) => { s.packs[0].cases = 3; }, ['packs: each pack, its version, the SHA-256 of its file and the day its law was read', ...all14case('it names a pack that the set does not name')]],
    ['a pack twice, with two hashes', (s) => { s.packs.push({ ...s.packs[0], sha256: '0'.repeat(64) }); }, ['packs: a pack is named once']],
    ['a pack twice, in two versions', (s) => { s.packs.push({ ...s.packs[0], version: '2026.2', sha256: '0'.repeat(64) }); }, ['packs: a pack is named once']],
    ['a pack with a SHA-256 that has a letter after f', (s) => { s.packs[0].sha256 = `g${s.packs[0].sha256.slice(1)}`; }, ['packs: each pack, its version, the SHA-256 of its file and the day its law was read', ...all14case('it names a pack that the set does not name')]],
    ['missing that is no list', (s) => { s.missing = {}; }, ['missing: each path that is not in the set, and why']],
    ['a missing path with no reason', (s) => { s.missing[0].why = ''; }, ['missing: each path that is not in the set, and why']],
    ['a missing path with no path', (s) => { delete s.missing[1].path; }, ['missing: each path that is not in the set, and why']],
    ['a missing path with an empty path', (s) => { s.missing[1].path = ''; }, ['missing: each path that is not in the set, and why']],
    ['a missing path with one member more', (s) => { s.missing[1].since = '0.1'; }, ['missing: each path that is not in the set, and why']],
    ['a missing path twice', (s) => { s.missing.push({ ...s.missing[0], why: 'another reason' }); }, ['missing: a path is named once']],
    ['no item', (s) => { s.items = []; }, ['items is a list with one item at least']],
    ['items that is no list', (s) => { s.items = { 0: first(s) }; }, ['items is a list with one item at least']],
    ['an id twice', (s) => { s.items[1].id = s.items[0].id; s.items[1].file = s.items[0].file; }, ['the id pt-standard-mainland is twice']],
    ['an id twice, with another sale between the two', (s) => { s.items[2].id = s.items[0].id; s.items[2].file = s.items[0].file; }, ['the id pt-standard-mainland is twice']],
    ['the id of the corrected sale again, on a later sale: the note still names the earlier one', (s) => { Object.assign(item(s, 'pt-prepayment'), { id: 'pt-corrected-invoice', file: 'sales/pt-corrected-invoice.xml' }); }, ['the id pt-corrected-invoice is twice']],
    ['an id three times', (s) => { for (const n of [1, 3]) Object.assign(s.items[n], { id: s.items[0].id, file: s.items[0].file }); }, ['the id pt-standard-mainland is twice']],
    // an item
    ['an item that is null', (s) => { s.items[0] = null; }, [`items[0]: ${ITEM}`]],
    ['an item with one member more', (s) => { first(s).number = 'FT 2026/1'; }, [`${AT_FIRST}: ${ITEM}`]],
    ['an item with no title', (s) => { delete first(s).title; }, [`${AT_FIRST}: ${ITEM}`]],
    ['an item with an empty title', (s) => { first(s).title = ''; }, [`${AT_FIRST}: title is a text`]],
    ['a title with a line end after it', (s) => { first(s).title += '\n'; }, [`${AT_FIRST}: title is a text`]],
    ['an id that is a number', (s) => { first(s).id = 7; }, ['items[0]: id is small letters and digits, parts joined by "-"', 'items[0]: file is sales/<id> with the end of its form']],
    ['an id with a capital letter', (s) => { Object.assign(first(s), { id: 'Pt-1', file: 'sales/Pt-1.xml' }); }, ['items[0] (Pt-1): id is small letters and digits, parts joined by "-"']],
    ['an id with a dot', (s) => { Object.assign(first(s), { id: 'pt.1', file: 'sales/pt.1.xml' }); }, ['items[0] (pt.1): id is small letters and digits, parts joined by "-"']],
    ['an id with two dashes in a row', (s) => { Object.assign(first(s), { id: 'pt--1', file: 'sales/pt--1.xml' }); }, ['items[0] (pt--1): id is small letters and digits, parts joined by "-"']],
    ['an id with a dash at its end', (s) => { Object.assign(first(s), { id: 'pt-', file: 'sales/pt-.xml' }); }, ['items[0] (pt-): id is small letters and digits, parts joined by "-"']],
    ['an id that leaves the folder', (s) => { Object.assign(first(s), { id: 'a/../../b', file: 'sales/a/../../b.xml' }); }, ['items[0] (a/../../b): id is small letters and digits, parts joined by "-"']],
    ['an id with a line end after it', (s) => { Object.assign(first(s), { id: 'pt-1\n', file: 'sales/pt-1\n.xml' }); }, ['items[0] (pt-1\n): id is small letters and digits, parts joined by "-"']],
    ['a file outside the folder of the sales', (s) => { first(s).file = '../sales/pt-standard-mainland.xml'; }, [`${AT_FIRST}: file is sales/<id> with the end of its form`]],
    ['a file of another sale', (s) => { first(s).file = 'sales/pt-standard-madeira.xml'; }, [`${AT_FIRST}: file is sales/<id> with the end of its form`]],
    ['a form that the set does not know', (s) => { first(s).form = 'pdf'; }, [`${AT_FIRST}: form is one of ubl-2.1`]],
    ['a form that is a member of every object', (s) => { first(s).form = 'constructor'; }, [`${AT_FIRST}: form is one of ubl-2.1`]],
    ['a SHA-256 with a capital letter', (s) => { first(s).sha256 = `A${first(s).sha256.slice(1)}`; }, [`${AT_FIRST}: sha256 is 64 small hex digits`]],
    ['a SHA-256 with a letter after f', (s) => { first(s).sha256 = `z${first(s).sha256.slice(1)}`; }, [`${AT_FIRST}: sha256 is 64 small hex digits`]],
    ['a SHA-256 with a line end after it', (s) => { first(s).sha256 += '\n'; }, [`${AT_FIRST}: sha256 is 64 small hex digits`]],
    ['another version of the CEN artefacts in an item', (s) => { first(s).cen_validated = 'not validated'; }, [`${AT_FIRST}: cen_validated is the version of the CEN artefacts that the set names`]],
    ['an item that expects another thing', (s) => { first(s).expects = 'refusal'; }, [`${AT_FIRST}: expects is receipt or no_receipt`]],
    ['an item that expects another thing, with a value of a receipt that is wrong: its kind is not known', (s) => { first(s).expects = 'refusal'; first(s).status = 'gone'; }, [`${AT_FIRST}: expects is receipt or no_receipt`]],
    // a sale that gets no receipt
    ['a refused sale with a document', (s) => { refusedSale(s).document = first(s).document; }, [`${AT_REFUSED}: a sale that gets no receipt states no value of a receipt`]],
    ['a refused sale with a status', (s) => { refusedSale(s).status = 'valid'; }, [`${AT_REFUSED}: a sale that gets no receipt states no value of a receipt`]],
    ['a refused sale that corrects', (s) => { refusedSale(s).corrects = 'pt-corrected-invoice'; }, [`${AT_REFUSED}: a sale that gets no receipt states no value of a receipt`]],
    ['a refused sale with no why', (s) => { delete refusedSale(s).why; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with no rule', (s) => { delete refusedSale(s).why.rule; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with an empty rule', (s) => { refusedSale(s).why.rule = ''; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with a rule that names OBT before the part', (s) => { refusedSale(s).why.rule = 'OBT Part 3 clause 1'; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with a rule that has words after it', (s) => { refusedSale(s).why.rule = 'Part 3 clause 1 (scope)'; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with a rule id of one digit at its end', (s) => { refusedSale(s).why.rule = 'OBT-RCP-4-2'; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with a rule id of another part', (s) => { refusedSale(s).why.rule = 'OBT-CHK-7.5-03'; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with a rule id with a text before it', (s) => { refusedSale(s).why.rule = 'see OBT-RCP-4-02'; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with a rule that is a list', (s) => { refusedSale(s).why.rule = ['OBT-RCP-4-02']; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with the part, not the rule', (s) => { const w = refusedSale(s).why; w.part = w.rule; delete w.rule; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with no words', (s) => { delete refusedSale(s).why.words; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with empty words', (s) => { refusedSale(s).why.words = ''; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with one member more in its why', (s) => { refusedSale(s).why.since = '0.1'; }, [`${AT_REFUSED}: ${WHY}`]],
    ['a refused sale with no case', (s) => { delete refusedSale(s).case; }, [`${AT_REFUSED}: case: ${CASE}`]],
    ['a refused sale with a case of another pack', (s) => { refusedSale(s).case.pack = 'honesty'; }, [`${AT_REFUSED}: case: it names a pack that the set does not name`]],
    ['a refused sale with empty facts', (s) => { refusedSale(s).facts = {}; }, [`${AT_REFUSED}: facts: the facts of the case`]],
    ['a refused sale with facts that are a list', (s) => { refusedSale(s).facts = [1]; }, [`${AT_REFUSED}: facts: the facts of the case`]],
    ['a refused sale with no document type', (s) => { delete refusedSale(s).document_type; }, [`${AT_REFUSED}: document_type is the document type of the sale, three digits`]],
    ['a refused sale with a document type of two digits', (s) => { refusedSale(s).document_type = '38'; }, [`${AT_REFUSED}: document_type is the document type of the sale, three digits`]],
    ['a refused sale with a document type of four digits', (s) => { refusedSale(s).document_type = '3890'; }, [`${AT_REFUSED}: document_type is the document type of the sale, three digits`]],
    ['a refused sale with a document type that is a number', (s) => { refusedSale(s).document_type = 389; }, [`${AT_REFUSED}: document_type is the document type of the sale, three digits`]],
    ['a refused sale with an expected decision', (s) => { refusedSale(s).expect = first(s).decisions[0].expect; }, [`${AT_REFUSED}: ${ITEM}`]],
    ['a refused sale with a note', (s) => { refusedSale(s).note = 'A note.'; }, [`${AT_REFUSED}: ${ITEM}`]],
    // a sale that gets a receipt
    ['a receipt sale with a why', (s) => { first(s).why = refusedSale(s).why; }, [`${AT_FIRST}: why, document_type, case and facts are for a sale that gets no receipt`]],
    ['a receipt sale with a document_type', (s) => { first(s).document_type = '380'; }, [`${AT_FIRST}: why, document_type, case and facts are for a sale that gets no receipt`]],
    ['a receipt sale with facts of its own', (s) => { first(s).facts = first(s).decisions[0].facts; }, [`${AT_FIRST}: why, document_type, case and facts are for a sale that gets no receipt`]],
    ['a receipt sale with no status', (s) => { delete first(s).status; }, [`${AT_FIRST}: a sale that gets a receipt states status, document, seller, buyer and decisions`]],
    ['a receipt sale with no buyer', (s) => { delete first(s).buyer; }, [`${AT_FIRST}: a sale that gets a receipt states status, document, seller, buyer and decisions`]],
    ['a status that a set does not expect', (s) => { first(s).status = 'invalid'; }, [`${AT_FIRST}: status is one of valid, corrected`]],
    ['a document with a number', (s) => { first(s).document.number = 'FT 2026/1'; }, [`${AT_FIRST}: ${DOCUMENT}`]],
    ['a document with a date of issue', (s) => { first(s).document.issue_date = '2026-12-01'; }, [`${AT_FIRST}: ${DOCUMENT}`]],
    ['a document with no supply date', (s) => { delete first(s).document.supply_date; }, [`${AT_FIRST}: ${DOCUMENT}`]],
    ['a document type that gets no receipt', (s) => { first(s).document.type = '389'; }, [`${AT_FIRST}: document.type is one of 380, 381, 383, 386`]],
    ['a document type that is a number', (s) => { first(s).document.type = 380; }, [`${AT_FIRST}: document.type is one of 380, 381, 383, 386`]],
    ['self_billed false (OBT Part 3 OBT-RCP-5.3-23: true or absent)', (s) => { first(s).document.self_billed = false; }, [`${AT_FIRST}: document.self_billed is true, or absent`]],
    ['self_billed as a text', (s) => { first(s).document.self_billed = 'true'; }, [`${AT_FIRST}: document.self_billed is true, or absent`]],
    ['a supply date that is no day', (s) => { first(s).document.supply_date = '2026-13-45'; }, [`${AT_FIRST}: document.supply_date is a day`]],
    ['a supply date that is a month', (s) => { first(s).document.supply_date = '2026-12'; }, [`${AT_FIRST}: document.supply_date is a day`]],
    ['a day the VAT becomes chargeable that is the supply date', (s) => { first(s).document.chargeable_date = '2026-12-01'; }, [`${AT_FIRST}: document.chargeable_date is a day other than the supply date`]],
    ['a day the VAT becomes chargeable that is no day', (s) => { first(s).document.chargeable_date = '2026-11-31'; }, [`${AT_FIRST}: document.chargeable_date is a day other than the supply date`]],
    ['a day the VAT becomes chargeable that is no day, on a sale of another day than its case: the day of the sale is not known', (s) => { Object.assign(first(s).document, { supply_date: '2026-12-02', chargeable_date: '2026-11-31' }); }, [`${AT_FIRST}: document.chargeable_date is a day other than the supply date`]],
    ['a supply date that is no day, beside a chargeable day that is not the day of the case: the day of the sale is not known', (s) => { Object.assign(first(s).document, { supply_date: 'x', chargeable_date: '2026-11-30' }); }, [`${AT_FIRST}: document.supply_date is a day`]],
    ['a day the VAT becomes chargeable that is not the day of the case', (s) => { first(s).document.chargeable_date = '2026-11-30'; }, [`${AT_FIRST}: decisions[0].case: the sale is of the day of its case`]],
    ['a payment on account whose supply date is the day of the case', (s) => { Object.assign(item(s, 'pt-prepayment').document, { supply_date: '2026-12-01', chargeable_date: '2026-11-30' }); }, ['items[11] (pt-prepayment): decisions[0].case: the sale is of the day of its case']],
    ['a supply date with a time', (s) => { first(s).document.supply_date = '2026-12-01T00:00:00Z'; }, [`${AT_FIRST}: document.supply_date is a day`]],
    ['a currency in small letters', (s) => { first(s).document.currency = 'eur'; }, [`${AT_FIRST}: document.currency is three capital letters`]],
    ['a currency with a digit', (s) => { first(s).document.currency = 'EU1'; }, [`${AT_FIRST}: document.currency is three capital letters`]],
    ['a currency of four letters', (s) => { first(s).document.currency = 'EURO'; }, [`${AT_FIRST}: document.currency is three capital letters`]],
    ['an amount with one decimal', (s) => { first(s).document.net = '100.0'; }, [`${AT_FIRST}: document.net is an amount with two decimals`]],
    ['an amount with a zero before it', (s) => { first(s).document.vat = '023.00'; }, [`${AT_FIRST}: document.vat is an amount with two decimals`]],
    ['an amount that is a number', (s) => { first(s).document.gross = 123; }, [`${AT_FIRST}: document.gross is an amount with two decimals`]],
    ['an amount with a text after it', (s) => { first(s).document.gross = '123.00 EUR'; }, [`${AT_FIRST}: document.gross is an amount with two decimals`]],
    ['a zero with a minus', (s) => { first(s).document.vat = '-0.00'; }, [`${AT_FIRST}: document.vat is an amount with two decimals`]],
    ['a gross amount that is not net and VAT together', (s) => { first(s).document.gross = '123.01'; }, [`${AT_FIRST}: document.gross is net and vat together`]],
    ['negative amounts with a positive gross amount', (s) => { Object.assign(first(s).document, { net: '-100.00', vat: '-23.00' }); Object.assign(first(s).decisions[0], { net: '-100.00', vat: '-23.00' }); }, [`${AT_FIRST}: document.gross is net and vat together`]],
    ['an amount of sixteen digits', (s) => { first(s).document.net = '1234567890123456.00'; }, [`${AT_FIRST}: document.net is an amount with two decimals`]],
    ['an amount that is a list of one text', (s) => { first(s).document.net = ['100.00']; }, [`${AT_FIRST}: document.net is an amount with two decimals`]],
    ['an amount with a plus', (s) => { first(s).document.net = '+100.00'; }, [`${AT_FIRST}: document.net is an amount with two decimals`]],
    ['an amount of three decimals', (s) => { first(s).document.net = '100.000'; }, [`${AT_FIRST}: document.net is an amount with two decimals`]],
    ['an amount with two minus signs', (s) => { first(s).document.vat = '--23.00'; }, [`${AT_FIRST}: document.vat is an amount with two decimals`]],
    ['a gross amount that is too small', (s) => { first(s).document.gross = '122.99'; }, [`${AT_FIRST}: document.gross is net and vat together`]],
    ['negative amounts with cents, and a gross amount that adds the cents', (s) => { Object.assign(first(s).document, { net: '-100.50', vat: '-23.12', gross: '-122.38' }); Object.assign(first(s).decisions[0], { net: '-100.50', vat: '-23.12' }); }, [`${AT_FIRST}: document.gross is net and vat together`]],
    ['a gross amount that is not the net amount, with no VAT', (s) => { Object.assign(first(s).document, { vat: '0.00' }); first(s).decisions[0].vat = '0.00'; }, [`${AT_FIRST}: document.gross is net and vat together`]],
    ['a total of large amounts that is two cents off', (s) => { manyLarge(s, '209999999999999.77'); }, [`${AT_FIRST}: decisions: their net and their vat add up to the document's`]],
    ['no line', (s) => { first(s).document.line_count = 0; }, [`${AT_FIRST}: document.line_count is a whole number from 1 to 1000000`]],
    ['half a line', (s) => { first(s).document.line_count = 1.5; }, [`${AT_FIRST}: document.line_count is a whole number from 1 to 1000000`]],
    ['a line count that is a text', (s) => { first(s).document.line_count = '1'; }, [`${AT_FIRST}: document.line_count is a whole number from 1 to 1000000`]],
    ['a line more than the schema takes', (s) => { first(s).document.line_count = 1000001; }, [`${AT_FIRST}: document.line_count is a whole number from 1 to 1000000`]],
    ['a country of delivery in small letters', (s) => { first(s).document.deliver_to_country = 'de'; }, [`${AT_FIRST}: document.deliver_to_country is a country code`]],
    ['a seller with no country', (s) => { delete first(s).seller.country; }, [`${AT_FIRST}: seller: its country, and whether its VAT number is on the document`]],
    ['a seller with a VAT number', (s) => { first(s).seller.vat_id = 'PT123456780'; }, [`${AT_FIRST}: seller: its country, and whether its VAT number is on the document`]],
    ['a buyer whose VAT number is a text', (s) => { first(s).buyer.vat_id_on_document = 'no'; }, [`${AT_FIRST}: buyer: its country, and whether its VAT number is on the document`]],
    ['a buyer with a country of three letters', (s) => { first(s).buyer.country = 'PRT'; }, [`${AT_FIRST}: buyer: its country, and whether its VAT number is on the document`]],
    ['a buyer with a country that has a digit', (s) => { first(s).buyer.country = 'P1'; }, [`${AT_FIRST}: buyer: its country, and whether its VAT number is on the document`]],
    ['a buyer with one member more', (s) => { first(s).buyer.tax_id = 'x'; }, [`${AT_FIRST}: buyer: its country, and whether its VAT number is on the document`]],
    ['a seller of another State', (s) => { first(s).seller.country = 'ES'; }, [`${AT_FIRST}: seller.country is the governing State of the set`, `${AT_FIRST}: ${FACTS_COUNTRIES}`]],
    ['a buyer of another country than the facts say', (s) => { first(s).buyer.country = 'FR'; }, [`${AT_FIRST}: ${FACTS_COUNTRIES}`]],
    ['a buyer of the facts in small letters', (s) => { first(s).decisions[0].facts.buyer.country = 'pt'; }, [`${AT_FIRST}: ${FACTS_COUNTRIES}`]],
    ['goods of category K whose document is null', (s) => { item(s, 'eu-goods-to-a-business').document = null; }, [`items[7] (eu-goods-to-a-business): ${DOCUMENT}`]],
    ['a second decision of category K with no country of delivery', (s) => { threeLines(s); first(s).decisions[1].expect.vat_category = 'K'; }, [`${AT_FIRST}: decisions[1].expect: a sale of category K states document.deliver_to_country`]],
    ['goods of category K with no country of delivery', (s) => { delete item(s, 'eu-goods-to-a-business').document.deliver_to_country; }, ['items[7] (eu-goods-to-a-business): decisions[0].expect: a sale of category K states document.deliver_to_country']],
    ['no decision', (s) => { first(s).decisions = []; }, [`${AT_FIRST}: decisions is a list of 1 to 256 entries`]],
    ['decisions that are no list', (s) => { first(s).decisions = { 0: first(s).decisions[0] }; }, [`${AT_FIRST}: decisions is a list of 1 to 256 entries`]],
    ['a decision more than the schema takes', (s) => { first(s).document.line_count = 257; first(s).decisions = Array.from({ length: 257 }, (_, n) => ({ ...first(s).decisions[0], lines: [[n + 1, n + 1]], net: '0.00', vat: '0.00' })); }, [`${AT_FIRST}: decisions is a list of 1 to 256 entries`]],
    ['a decision with one member more', (s) => { first(s).decisions[0].charge = 1; }, [`${AT_FIRST}: ${DECISION}`]],
    ['a decision with no facts member', (s) => { delete first(s).decisions[0].facts; }, [`${AT_FIRST}: ${DECISION}`]],
    ['a decision with empty facts', (s) => { first(s).decisions[0].facts = {}; }, [`${AT_FIRST}: decisions[0].facts: the facts of the case`]],
    ['a region of the place beside the region that the case gives', (s) => { first(s).decisions[0].place_region = 'mainland'; }, [`${AT_FIRST}: ${PLACE_REGION}`]],
    ['a region of the place with a capital letter', (s) => { item(s, 'eu-goods-to-a-business').decisions[0].place_region = 'Mainland'; }, [`${AT_GOODS}: ${PLACE_REGION}`]],
    ['a region of the place with a space after it', (s) => { item(s, 'eu-goods-to-a-business').decisions[0].place_region = 'mainland '; }, [`${AT_GOODS}: ${PLACE_REGION}`]],
    ['a region of the place that is a number', (s) => { item(s, 'eu-goods-to-a-business').decisions[0].place_region = 1; }, [`${AT_GOODS}: ${PLACE_REGION}`]],
    ['a region of the place that is empty', (s) => { item(s, 'eu-goods-to-a-business').decisions[0].place_region = ''; }, [`${AT_GOODS}: ${PLACE_REGION}`]],
    ['a decision whose expectation is null', (s) => { first(s).decisions[0].expect = null; }, [`${AT_FIRST}: decisions[0].expect: what the case expects`]],
    ['a decision whose facts are null', (s) => { first(s).decisions[0].facts = null; }, [`${AT_FIRST}: decisions[0].facts: the facts of the case`]],
    ['a decision that expects nothing', (s) => { first(s).decisions[0].expect = {}; }, [`${AT_FIRST}: decisions[0].expect: what the case expects`]],
    ['a decision with an expectation that is a list', (s) => { first(s).decisions[0].expect = ['S']; }, [`${AT_FIRST}: decisions[0].expect: what the case expects`]],
    ['a decision with an amount of one decimal', (s) => { first(s).decisions[0].net = '100.0'; }, [`${AT_FIRST}: decisions[0]: net and vat are amounts with two decimals`]],
    ['a decision with a VAT amount that is a number', (s) => { first(s).decisions[0].vat = 23; }, [`${AT_FIRST}: decisions[0]: net and vat are amounts with two decimals`]],
    ['a decision whose net amount is not the document\'s', (s) => { first(s).decisions[0].net = '99.00'; }, [`${AT_FIRST}: decisions: their net and their vat add up to the document's`]],
    ['a decision whose VAT amount is not the document\'s', (s) => { first(s).decisions[0].vat = '22.00'; }, [`${AT_FIRST}: decisions: their net and their vat add up to the document's`]],
    ['a case with no id', (s) => { first(s).decisions[0].case.id = ''; }, [`${AT_FIRST}: decisions[0].case: ${CASE}`]],
    ['a case with no pack', (s) => { delete first(s).decisions[0].case.pack; }, [`${AT_FIRST}: decisions[0].case: ${CASE}`]],
    ['a case with a pack that is no text', (s) => { first(s).decisions[0].case.pack = 1; }, [`${AT_FIRST}: decisions[0].case: it names a pack that the set does not name`]],
    ['a case with a day that is no day', (s) => { first(s).decisions[0].case.date = '2026-12-32'; }, [`${AT_FIRST}: decisions[0].case: ${CASE}`]],
    ['a case with one member more', (s) => { first(s).decisions[0].case.title = 'x'; }, [`${AT_FIRST}: decisions[0].case: ${CASE}`]],
    ['a case of a pack that the set does not name', (s) => { first(s).decisions[0].case.pack = 'honesty'; }, [`${AT_FIRST}: decisions[0].case: it names a pack that the set does not name`]],
    ['a case of another version of its pack', (s) => { first(s).decisions[0].case.version = '2026.2'; }, [`${AT_FIRST}: decisions[0].case: it names a pack that the set does not name`]],
    ['a sale of a later day than its case', (s) => { first(s).document.supply_date = '2026-12-02'; }, [`${AT_FIRST}: decisions[0].case: the sale is of the day of its case`]],
    ['a sale of an earlier day than its case', (s) => { first(s).document.supply_date = '2026-11-30'; }, [`${AT_FIRST}: decisions[0].case: the sale is of the day of its case`]],
    ['a second decision of another day than the sale', (s) => { threeLines(s); first(s).decisions[1].case.date = '2026-12-02'; }, [`${AT_FIRST}: decisions[1].case: the sale is of the day of its case`]],
    ['a second decision with a buyer of another country', (s) => { threeLines(s); first(s).decisions[1].facts.buyer.country = 'FR'; }, [`${AT_FIRST}: decisions[1].facts: the seller and the buyer are of the countries that the sale states`]],
    // the lines of a decision (OBT Part 3 OBT-RCP-5.5-01)
    ['lines that are line numbers, not pairs', (s) => { first(s).decisions[0].lines = [1]; }, [`${AT_FIRST}: ${LINES}`]],
    ['lines that are an empty list', (s) => { first(s).decisions[0].lines = []; }, [`${AT_FIRST}: ${LINES}`]],
    ['lines that are another word', (s) => { first(s).decisions[0].lines = 'every'; }, [`${AT_FIRST}: ${LINES}`]],
    ['a pair that is an object with a length', (s) => { first(s).decisions[0].lines = [{ 0: 1, 1: 1, length: 2 }]; }, [`${AT_FIRST}: ${LINES}`]],
    ['a pair more than the schema takes', (s) => { first(s).document.line_count = 513; first(s).decisions[0].lines = Array.from({ length: 513 }, (_, n) => [n + 1, n + 1]); }, [`${AT_FIRST}: ${LINES}`]],
    ['a pair of three numbers', (s) => { first(s).decisions[0].lines = [[1, 1, 1]]; }, [`${AT_FIRST}: ${LINES}`]],
    ['a pair that starts at line 0', (s) => { first(s).decisions[0].lines = [[0, 1]]; }, [`${AT_FIRST}: ${LINES}`]],
    ['a pair past the last line', (s) => { first(s).decisions[0].lines = [[1, 2]]; }, [`${AT_FIRST}: ${LINES}`]],
    ['a pair that goes down', (s) => { threeLines(s, [[[2, 1]], [[3, 3]]]); }, [`${AT_FIRST}: ${LINES}`]],
    ['a pair of half lines', (s) => { threeLines(s, [[[1, 1.5]], [[3, 3]]]); }, [`${AT_FIRST}: ${LINES}`]],
    ['a pair that starts at half a line', (s) => { threeLines(s, [[[1.5, 2]], [[3, 3]]]); }, [`${AT_FIRST}: ${LINES}`]],
    ['pairs that overlap in one decision', (s) => { threeLines(s, [[[1, 2], [2, 2]], [[3, 3]]]); }, [`${AT_FIRST}: ${LINES}`]],
    ['pairs that do not go up', (s) => { threeLines(s, [[[2, 2], [1, 1]], [[3, 3]]]); }, [`${AT_FIRST}: ${LINES}`]],
    ['a line in two decisions', (s) => { threeLines(s, [[[1, 2]], [[2, 3]]]); }, [`${AT_FIRST}: decisions: each line of the document is in one decision`]],
    ['a line in no decision', (s) => { threeLines(s, [[[1, 1]], [[3, 3]]]); }, [`${AT_FIRST}: decisions: each line of the document is in one decision`]],
    ['two decisions that both cover all the lines', (s) => { threeLines(s, ['all', 'all']); }, [`${AT_FIRST}: decisions: each line of the document is in one decision`]],
    ['the last line in no decision', (s) => { threeLines(s, [[[1, 1]], [[2, 2]]]); }, [`${AT_FIRST}: decisions: each line of the document is in one decision`]],
    ['a line in two decisions and a line in none', (s) => { threeLines(s, [[[1, 2]], [[2, 2]]]); }, [`${AT_FIRST}: decisions: each line of the document is in one decision`]],
    // a sale that corrects another
    ['a credit note that names no sale', (s) => { delete note(s).corrects; }, [`${AT_NOTE}: a credit or debit note names the sale that it corrects (corrects), and no other document does`, 'pt-corrected-invoice: the status corrected is for a sale that a later sale corrects']],
    ['an invoice that corrects', (s) => { first(s).corrects = 'pt-corrected-invoice'; }, [`${AT_FIRST}: a credit or debit note names the sale that it corrects (corrects), and no other document does`, 'pt-standard-mainland: corrects names an earlier sale of the set whose receipt is expected corrected']],
    ['corrects that is no id', (s) => { note(s).corrects = 'The invoice'; }, [`${AT_NOTE}: corrects is the id of another sale`, 'pt-credit-note: corrects names an earlier sale of the set whose receipt is expected corrected', 'pt-corrected-invoice: the status corrected is for a sale that a later sale corrects']],
    ['a note that corrects a sale that is not in the set', (s) => { note(s).corrects = 'pt-gone'; }, ['pt-credit-note: corrects names an earlier sale of the set whose receipt is expected corrected', 'pt-corrected-invoice: the status corrected is for a sale that a later sale corrects']],
    ['a note that corrects itself', (s) => { note(s).corrects = 'pt-credit-note'; }, ['pt-credit-note: corrects names an earlier sale of the set whose receipt is expected corrected', 'pt-corrected-invoice: the status corrected is for a sale that a later sale corrects']],
    ['a note that corrects a later sale', (s) => { note(s).corrects = 'pt-prepayment'; item(s, 'pt-prepayment').status = 'corrected'; item(s, 'pt-corrected-invoice').status = 'valid'; }, ['pt-credit-note: corrects names an earlier sale of the set whose receipt is expected corrected', 'pt-prepayment: the status corrected is for a sale that a later sale corrects']],
    ['a note that corrects a sale that gets no receipt', (s) => { const at = s.items.indexOf(refusedSale(s)); s.items.unshift(...s.items.splice(at, 1)); note(s).corrects = 'refused-type-384'; item(s, 'pt-corrected-invoice').status = 'valid'; }, ['pt-credit-note: corrects names an earlier sale of the set whose receipt is expected corrected']],
    ['a note that corrects a sale whose receipt is expected valid', (s) => { item(s, 'pt-corrected-invoice').status = 'valid'; }, ['pt-credit-note: corrects names an earlier sale of the set whose receipt is expected corrected']],
    ['a receipt that is expected corrected, and no sale corrects it', (s) => { first(s).status = 'corrected'; }, ['pt-standard-mainland: the status corrected is for a sale that a later sale corrects']],
  ];
  for (const [title, change, want] of broken) {
    const s = raw();
    const out = change(s);
    assert.deepEqual(validateTestSet(out === undefined ? s : out), want, title);
  }
  // Values that are not of JSON: an answer, never a throw.
  for (const value of [undefined, 7, Symbol('set'), () => {}]) assert.deepEqual(validateTestSet(value), [TOP]);
  const odd = raw();
  first(odd).id = Symbol('id');
  note(odd).corrects = Symbol('id');
  assert.deepEqual(validateTestSet(odd), ['items[0]: id is small letters and digits, parts joined by "-"', 'items[0]: file is sales/<id> with the end of its form', `${AT_NOTE}: corrects is the id of another sale`, 'pt-corrected-invoice: the status corrected is for a sale that a later sale corrects']);

  // What a set may also hold.
  const fine = [
    ['no $comment', (s) => { delete s.$comment; }],
    ['nothing missing', (s) => { s.missing = []; }],
    ['a version of two numbers of two digits', (s) => { s.version = '10.12'; }],
    ['only sales that get a receipt', (s) => { s.items = s.items.filter((i) => i.expects === 'receipt'); }],
    ['only sales that get none', (s) => { s.items = s.items.filter((i) => i.expects === 'no_receipt'); }],
    ['facts that give no country of the buyer', (s) => { delete first(s).decisions[0].facts.buyer.country; }],
    ['facts that give no buyer and no seller', (s) => { delete first(s).decisions[0].facts.buyer; first(s).decisions[0].facts.seller = 'PT'; }],
    ['negative amounts whose cents carry', (s) => { Object.assign(first(s).document, { net: '-0.60', vat: '-0.60', gross: '-1.20' }); Object.assign(first(s).decisions[0], { net: '-0.60', vat: '-0.60' }); }],
    ['negative amounts with cents', (s) => { Object.assign(first(s).document, { net: '-100.50', vat: '-23.12', gross: '-123.62' }); Object.assign(first(s).decisions[0], { net: '-100.50', vat: '-23.12' }); }],
    ['a note in another currency than the sale that it corrects (no rule of OBT says)', (s) => { note(s).document.currency = 'USD'; }],
    ['a note that corrects a sale two places before it', (s) => { const at = s.items.indexOf(item(s, 'pt-prepayment')); const [moved] = s.items.splice(at, 1); s.items.splice(at - 1, 0, moved); }],
    ['a refused sale by a requirement of a clause with a point in its number', (s) => { refusedSale(s).why.rule = 'OBT-RCP-5.3-02'; }],
    ['a refused sale by a clause with a point in its number', (s) => { refusedSale(s).why.rule = 'Part 3 clause 5.3'; }],
    ['goods with no region of the place (the reader of the form does not ask it)', (s) => { delete item(s, 'eu-goods-to-a-business').decisions[0].place_region; }],
    ['a region of two words', (s) => { item(s, 'eu-goods-to-a-business').decisions[0].place_region = 'canary_islands'; }],
    ['a region of the place where the case gives no place', (s) => { const d = item(s, 'eu-goods-to-a-business').decisions[0]; delete d.expect.place_of_supply; }],
    ['a party with no word on its VAT number', (s) => { delete first(s).buyer.vat_id_on_document; delete first(s).seller.vat_id_on_document; }],
    ['a refused sale of another document type', (s) => { refusedSale(s).document_type = '751'; }],
    ['a day the VAT becomes chargeable after the supply date', (s) => { Object.assign(first(s).document, { supply_date: '2026-11-20', chargeable_date: '2026-12-01' }); }],
    ['an amount of fifteen digits', (s) => { Object.assign(first(s).document, { net: '999999999999999.00', vat: '0.99', gross: '999999999999999.99' }); Object.assign(first(s).decisions[0], { net: '999999999999999.00', vat: '0.99' }); }],
    ['a total of large amounts, to the cent', (s) => { manyLarge(s, '209999999999999.79'); }],
    ['256 decisions', (s) => { first(s).document.line_count = 256; first(s).decisions = Array.from({ length: 256 }, (_, n) => ({ ...first(s).decisions[0], lines: [[n + 1, n + 1]], net: n === 0 ? '100.00' : '0.00', vat: n === 0 ? '23.00' : '0.00' })); }],
    ['512 pairs in one decision', (s) => { first(s).document.line_count = 512; first(s).decisions[0].lines = Array.from({ length: 512 }, (_, n) => [n + 1, n + 1]); }],
    ['a member more in the facts and in the expected decision (the reader of the form does not know the packs)', (s) => { first(s).decisions[0].facts.more = 1; first(s).decisions[0].expect.more = 1; }],
    ['a debit note that corrects', (s) => { note(s).document.type = '383'; }],
    ['a country of delivery', (s) => { first(s).document.deliver_to_country = 'DE'; }],
    ['negative amounts (OBT Part 3 OBT-RCP-5.1-03: a leading minus)', (s) => { Object.assign(first(s).document, { net: '-100.00', vat: '-23.00', gross: '-123.00' }); Object.assign(first(s).decisions[0], { net: '-100.00', vat: '-23.00' }); }],
    ['an amount of zero', (s) => { Object.assign(first(s).document, { vat: '0.00', gross: '100.00' }); first(s).decisions[0].vat = '0.00'; }],
    ['the one line as a pair', (s) => { first(s).decisions[0].lines = [[1, 1]]; }],
    ['three lines in two decisions', (s) => { threeLines(s); }],
    ['three lines in one decision that covers all', (s) => { first(s).document.line_count = 3; }],
    ['three lines in one decision, as one pair', (s) => { first(s).document.line_count = 3; first(s).decisions[0].lines = [[1, 3]]; }],
    ['three lines, the second decision in two pairs', (s) => { threeLines(s, [[[2, 2]], [[1, 1], [3, 3]]]); }],
    ['a million lines in one decision that covers all', (s) => { first(s).document.line_count = 1000000; }],
    ['a million lines in one decision, as one pair', (s) => { first(s).document.line_count = 1000000; first(s).decisions[0].lines = [[1, 1000000]]; }],
  ];
  for (const [title, change] of fine) { const s = raw(); change(s); assert.deepEqual(validateTestSet(s), [], title); }
});
/** A sale of 21 lines, each a decision of 9999999999999.99 with no VAT: a sum that a double does not hold to the cent. */
function manyLarge(s, total) {
  const f = first(s);
  Object.assign(f.document, { line_count: 21, net: total, vat: '0.00', gross: total });
  f.decisions = Array.from({ length: 21 }, (_, n) => ({ ...structuredClone(f.decisions[0]), lines: [[n + 1, n + 1]], net: '9999999999999.99', vat: '0.00' }));
}
/** The words `text` for each sale of the set that gets a receipt (twelve). */
function s14(text) { return raw().items.flatMap((i, n) => (i.expects === 'receipt' ? [`items[${n}] (${i.id}): ${text}`] : [])); }
/** The words `text` for each of the fourteen sales of the set. */
function all14(text) { return raw().items.map((i, n) => `items[${n}] (${i.id}): ${text}`); }
/** The words `text` for the case of every sale: of its one decision, or of the sale itself when it gets no receipt. */
function all14case(text) { return raw().items.map((i, n) => `items[${n}] (${i.id}): ${i.expects === 'receipt' ? 'decisions[0].case' : 'case'}: ${text}`); }

// ---------------------------------------------------------------- the reader of a set
/**
 * The one folder of this file's tests in the temp folder of the machine: each copy below is a new folder in it, and
 * it is removed when the tests of this file end. So a run leaves nothing behind.
 */
const WORK = mkdtempSync(join(tmpdir(), 'obt-issuer-test-'));
after(() => rmSync(WORK, { recursive: true, force: true }));
/** A copy of the set and its instances in a new folder: the path of the copy of the set's file. */
function copy() {
  const dir = mkdtempSync(join(WORK, 'copy-'));
  cpSync(dirname(TEST_SET_FILE), join(dir, 'set'), { recursive: true });
  return join(dir, 'set', basename(TEST_SET_FILE));
}
/** A copy of the set with one change of its JSON. */
function changed(change) {
  const file = copy();
  const s = JSON.parse(readFileSync(file, 'utf8'));
  change(s);
  writeFileSync(file, `${JSON.stringify(s, null, 1)}\n`);
  return file;
}
/** The message of the Error that the read of `file` throws: the reader's own, with the name of the set's file first. */
function refusal(file, options) {
  try { loadTestSet(file, options); } catch (e) {
    assert.ok(e instanceof Error && e.constructor === Error, String(e));
    assert.ok(e.message.startsWith('obt-issuer-test-set-0.1.json: '), e.message);
    return e.message.slice('obt-issuer-test-set-0.1.json: '.length);
  }
  return assert.fail('the set was read');
}

test('loadTestSet reads a copy of the set; it holds each instance to its SHA-256, and reads no file through a link', () => {
  const file = copy();
  const read = loadTestSet(file);
  assert.deepEqual(read, set);
  // The folder of the set may be reached through a link: the instances are still plain files under it.
  const link = join(dirname(dirname(file)), 'link');
  symlinkSync(dirname(file), link);
  assert.deepEqual(loadTestSet(join(link, basename(file))), set);

  const instance = join(dirname(file), 'sales', 'pt-standard-mainland.xml');
  const bytes = readFileSync(instance);
  writeFileSync(instance, Buffer.concat([bytes, Buffer.from(' ')]));
  assert.equal(refusal(file), `pt-standard-mainland: sales/pt-standard-mainland.xml has the SHA-256 ${sha256(Buffer.concat([bytes, Buffer.from(' ')]))}, and the set states ${sha256(bytes)}`);
  // The same bytes, outside the folder, reached through a link at the place of the instance.
  const outside = join(dirname(dirname(file)), 'outside.xml');
  writeFileSync(outside, bytes);
  unlinkSync(instance);
  symlinkSync(outside, instance);
  assert.equal(refusal(file), 'pt-standard-mainland: sales/pt-standard-mainland.xml is reached through a link; an instance is a plain file under the folder of the set');
  unlinkSync(instance);
  assert.equal(refusal(file), 'pt-standard-mainland: sales/pt-standard-mainland.xml cannot be read (ENOENT)');
  mkdirSync(instance);
  assert.equal(refusal(file), 'pt-standard-mainland: sales/pt-standard-mainland.xml cannot be read (EISDIR)');

  // The folder of the instances as a link to a folder outside the set.
  const second = copy();
  renameSync(join(dirname(second), 'sales'), join(dirname(dirname(second)), 'elsewhere'));
  symlinkSync(join(dirname(dirname(second)), 'elsewhere'), join(dirname(second), 'sales'));
  assert.equal(refusal(second), 'pt-standard-mainland: sales/pt-standard-mainland.xml is reached through a link; an instance is a plain file under the folder of the set');

  // A link to a file INSIDE the folder of the set, with the bytes of the instance: still no plain file.
  const third = copy();
  const thirdInstance = join(dirname(third), 'sales', 'pt-standard-mainland.xml');
  writeFileSync(join(dirname(third), 'sales', 'kept.xml'), readFileSync(thirdInstance));
  unlinkSync(thirdInstance);
  symlinkSync(join(dirname(third), 'sales', 'kept.xml'), thirdInstance);
  assert.equal(refusal(third), 'pt-standard-mainland: sales/pt-standard-mainland.xml is reached through a link; an instance is a plain file under the folder of the set');

  assert.equal(refusal(join(dirname(file), 'no-such-folder', basename(file))), 'the set cannot be read (ENOENT)');
  assert.equal(refusal(join(dirname(file), 'sales', '..', basename(file))), 'pt-standard-mainland: sales/pt-standard-mainland.xml cannot be read (EISDIR)');
});

test('loadTestSet refuses a file that is not I-JSON or has not the form of a set, in its own words', () => {
  const write = (bytes) => { const file = copy(); writeFileSync(file, bytes); return file; };
  const good = readFileSync(TEST_SET_FILE);
  assert.equal(refusal(write('{ "format": ')), 'the set is not JSON');
  assert.equal(refusal(write(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), good]))), 'the set is not JSON');
  assert.equal(refusal(write(Buffer.concat([good.subarray(0, 40), Buffer.from([0xff]), good.subarray(40)]))), 'the set is not UTF-8');
  // One member name twice in one object: a person reads the first, a program the last.
  const twice = good.toString('utf8').replace('"expects": "receipt"', '"expects": "no_receipt",\n   "expects": "receipt"');
  assert.notEqual(twice, good.toString('utf8'));
  assert.deepEqual(validateTestSet(JSON.parse(twice)), []);
  assert.equal(refusal(write(twice)), 'the member "expects" is written twice in one object');
  // A text that is not I-JSON (RFC 7493 clause 2.1): the JSON escape of a noncharacter, and of half a pair.
  assert.equal(refusal(write(good.toString('utf8').replace('"A service to a Lisbon consumer: ', '"A service\\ufffe to a Lisbon consumer: '))), 'items[0].title holds a noncharacter (not I-JSON, RFC 7493 clause 2.1)');
  assert.equal(refusal(write(good.toString('utf8').replace('"why": {', '"why\\ud800": {'))), 'a member name of items[13] holds a surrogate that is no half of a pair (not I-JSON, RFC 7493 clause 2.1)');
  assert.equal(refusal(write(good.toString('utf8').replace('"format":', '"format\\uffff":'))), 'a member name holds a noncharacter (not I-JSON, RFC 7493 clause 2.1)');
  // The form: every problem, in one message.
  assert.equal(refusal(changed((s) => { s.version = 'x'; first(s).title = ''; })), `version is two numbers with a "." between them; ${AT_FIRST}: title is a text`);
});

test('loadTestSet holds the packs that the set names, and each sale, to the VAT packs in hand', () => {
  const pt = PACKS.get('pt');
  const zeros = '0'.repeat(64);
  assert.equal(refusal(changed((s) => { s.packs[0].sha256 = zeros; })), `the set names the pack pt ${pt.version} (SHA-256 ${zeros}); the VAT packs in hand have ${pt.version} (SHA-256 ${pt.sha256})`);
  assert.equal(refusal(changed((s) => { s.packs[0].version = '2026.2'; for (const i of s.items) if (saleCase(i).case.pack === 'pt') saleCase(i).case.version = '2026.2'; })),
    `the set names the pack pt 2026.2 (SHA-256 ${pt.sha256}); the VAT packs in hand have 2026.2 (SHA-256 ${PUBLISHED_PACKS.find((p) => p.pack === 'pt' && p.version === '2026.2').sha256})`);
  assert.equal(refusal(TEST_SET_FILE, { packs: [PACKS.get('pt')] }), `the set names the pack eu-core ${PACKS.get('eu-core').version} (SHA-256 ${PACKS.get('eu-core').sha256}); the VAT packs in hand have no such pack`);
  assert.equal(refusal(TEST_SET_FILE, { packs: [] }), `the set names the pack pt ${pt.version} (SHA-256 ${pt.sha256}); the VAT packs in hand have no such pack`);
  // The name of a pack is held to the letter.
  assert.equal(refusal(TEST_SET_FILE, { packs: [{ ...pt, pack: 'PT' }, PACKS.get('eu-core')] }), `the set names the pack pt ${pt.version} (SHA-256 ${pt.sha256}); the VAT packs in hand have no such pack`);
  // Packs given by the caller are the packs in hand.
  assert.deepEqual(loadTestSet(TEST_SET_FILE, { packs: [...PACKS.values()].reverse() }), set);

  assert.equal(refusal(changed((s) => { first(s).decisions[0].case.id = 'pt-999'; })), 'pt-standard-mainland: decisions[0] names the case pt-999, and the pack pt has no such case');
  assert.equal(refusal(changed((s) => { first(s).decisions[0].case.id = 'eu-core-001'; })), 'pt-standard-mainland: decisions[0] names the case eu-core-001, and the pack pt has no such case');
  assert.equal(refusal(changed((s) => { first(s).decisions[0].case.date = '2026-12-02'; first(s).document.supply_date = '2026-12-02'; })), 'pt-standard-mainland: decisions[0] gives the case pt-001 the day 2026-12-02; the pack gives it 2026-12-01');
  assert.equal(refusal(changed((s) => { first(s).decisions[0].facts.buyer.taxable_person = true; })), 'pt-standard-mainland: decisions[0] has not the facts of the case pt-001');
  assert.equal(refusal(changed((s) => { first(s).decisions[0].facts.more = 1; })), 'pt-standard-mainland: decisions[0] has not the facts of the case pt-001');
  assert.equal(refusal(changed((s) => { first(s).decisions[0].expect.rate = '22'; })), 'pt-standard-mainland: decisions[0] has not the expected decision of the case pt-001');
  assert.equal(refusal(changed((s) => { delete first(s).decisions[0].expect.basis_rate; })), 'pt-standard-mainland: decisions[0] has not the expected decision of the case pt-001');
  assert.equal(refusal(changed((s) => { first(s).decisions[0].case.id = 'pt-002'; })), 'pt-standard-mainland: decisions[0] has not the facts of the case pt-002');
  assert.equal(refusal(changed((s) => { refusedSale(s).facts.seller.region = 'madeira'; })), 'refused-type-384: the sale has not the facts of the case pt-001');
  assert.equal(refusal(changed((s) => { refusedSale(s).case.id = 'pt-000'; })), 'refused-type-384: the sale names the case pt-000, and the pack pt has no such case');
  // A member more than the case has, at the top or deeper, is not the case's.
  assert.equal(refusal(changed((s) => { first(s).decisions[0].expect.more = 1; })), 'pt-standard-mainland: decisions[0] has not the expected decision of the case pt-001');
  assert.equal(refusal(changed((s) => { first(s).decisions[0].expect.place_of_supply.rule = 'general_service'; })), 'pt-standard-mainland: decisions[0] has not the expected decision of the case pt-001');
  assert.equal(refusal(changed((s) => { first(s).decisions[0].facts.seller.more = 1; })), 'pt-standard-mainland: decisions[0] has not the facts of the case pt-001');
  // Every decision of a sale is held, not the first one only.
  assert.equal(refusal(changed((s) => { threeLines(s); first(s).decisions[1].facts.supply.rule = 'goods'; })), 'pt-standard-mainland: decisions[1] has not the facts of the case pt-001');
  assert.equal(refusal(changed((s) => { threeLines(s); first(s).decisions[1].expect.rate = '13'; })), 'pt-standard-mainland: decisions[1] has not the expected decision of the case pt-001');
  assert.equal(refusal(changed((s) => { threeLines(s); first(s).decisions[1].case.id = 'pt-000'; })), 'pt-standard-mainland: decisions[1] names the case pt-000, and the pack pt has no such case');
  // A sale of three lines in two decisions, each the case's own, loads.
  assert.equal(loadTestSet(changed((s) => { threeLines(s); })).items[0].decisions.length, 2);
  // The day of a case is the pack's, earlier or later.
  assert.equal(refusal(changed((s) => { first(s).decisions[0].case.date = '2026-11-30'; first(s).document.supply_date = '2026-11-30'; })), 'pt-standard-mainland: decisions[0] gives the case pt-001 the day 2026-11-30; the pack gives it 2026-12-01');
});

test('loadTestSet: a wrong argument is a TypeError in the reader\'s own words', () => {
  const wrong = (call, words) => assert.throws(call, (e) => e instanceof TypeError && e.message === words, words);
  for (const file of [new URL(`file://${TEST_SET_FILE}`), Buffer.from(TEST_SET_FILE), null, 7, '']) wrong(() => loadTestSet(file), 'loadTestSet: file is the path of the set, a text');
  for (const options of [null, [], 'packs', 7]) wrong(() => loadTestSet(TEST_SET_FILE, options), 'loadTestSet: the options are an object');
  const pt = PACKS.get('pt');
  // eslint-disable-next-line no-sparse-arrays
  for (const packs of [null, {}, 'pt', [null], new Array(2), [, pt, PACKS.get('eu-core')], [{ ...pt, cases: new Array(1) }, PACKS.get('eu-core')], [{ ...pt, cases: undefined }], [{ ...pt, cases: [null] }], [{ ...pt, cases: [{ id: 7 }] }], [{ ...pt, pack: 7 }], [{ ...pt, version: undefined }], [{ ...pt, sha256: 7 }]]) {
    wrong(() => loadTestSet(TEST_SET_FILE, { packs }), 'loadTestSet: packs is a list of packs, as loadPacks gives them');
  }
  // No options, and options with no packs: the packs of the conformance package.
  assert.deepEqual(loadTestSet(TEST_SET_FILE, {}), set);
  assert.deepEqual(loadTestSet(undefined, { packs: undefined }), set);
  // The set that the reader gives has two members more than its file: the reader of the form says so.
  assert.deepEqual(validateTestSet(set), ['a test set has format, version, governing_state, cen_validation, packs, missing and items']);
});

test('the type file declares every export, and these members; the README has the row of each sale and each path that the set leaves out, word for word', () => {
  const declared = readFileSync(join(HERE, '../src/index.d.mts'), 'utf8');
  assert.deepEqual(Object.keys(api).sort(), ['ANSWERS_FILE', 'ANSWERS_FORMAT', 'CANCELLED_KEY_STATUS', 'EXPECTED_STATUSES', 'GLEIF_HOLDS', 'INSTANCE_FORMS', 'KEY_ANSWERS_FORMAT', 'KEY_COUNT', 'KEY_FIRST_CHECKS', 'KEY_IDENTIFIERS', 'KEY_IDS',
    'KEY_ISSUED_WITHIN_S', 'KEY_MEMBERS_STATED', 'MAX_ANSWER_FILE_BYTES', 'MAX_DECISIONS', 'MAX_LINES', 'MAX_LINE_RANGES', 'MAX_SEAL_CHAIN', 'MAX_STANDBY_FILES', 'MAX_TIME_STAMP_AUTHORITIES',
    'RECEIPT_DOCUMENT_TYPES', 'RECEIPT_MEDIA_TYPE', 'REPORT_FORMAT', 'REPORT_JWS_TYPE', 'REPORT_KINDS', 'REVOKED_STATUSES', 'RUNNER', 'STANDBY_TEST_FOLDER', 'TEST_KINDS', 'TEST_LIST_OPERATOR',
    'TEST_SET_FILE', 'TEST_SET_FORMAT', 'TEST_STANDBY_KEY', 'TEST_STANDBY_KEY_ENDS', 'TIME_STAMP_MEDIA_TYPE', 'checkSealedReport', 'claimDifferences', 'domainProblem', 'engineProblem',
    'identifiersProblem', 'keyReportOf', 'loadAnswers', 'loadKeyAnswers', 'loadTestSet', 'makeTestIssuerList', 'ownBusinessProblem', 'reportOf', 'runFirst', 'runKeyFirst', 'runKeySecond', 'runSecond',
    'sealReport', 'testIssuerList', 'testTrustAnchors', 'validateAnswers', 'validateFirstRun', 'validateKeyAnswers', 'validateKeyFirstRun', 'validateKeyReport', 'validateKeySecondRun', 'validateReport',
    'validateSecondRun', 'validateTestSet']);
  for (const name of Object.keys(api)) assert.match(declared, new RegExp(`^export (?:declare )?(?:function|const) ${name}\\b`, 'm'), `${name} has no declaration in src/index.d.mts`);
  for (const [member, times] of [["expects: 'receipt';", 1], ["expects: 'no_receipt';", 1], ["status: 'valid' | 'corrected';", 1], ['corrects?: string;', 1],
    ["type: '380' | '381' | '383' | '386'; self_billed?: true; supply_date: string; chargeable_date?: string; currency: string; net: string; vat: string; gross: string; line_count: number;", 1],
    ['deliver_to_country?: string;', 1], ['country: string; vat_id_on_document?: boolean', 1], ['document_type: string;', 1], ["lines: 'all' | Array<[number, number]>;", 1],
    ['why: { rule: string; words: string };', 1], ['  place_region?: string;', 1], ['  case: TestSetCase;', 2], ['  facts: Record<string, unknown>;', 2], ['  expect: Record<string, unknown>;', 1], ['seller: TestSetParty;', 1], ['buyer: TestSetParty;', 1],
    ['decisions: TestSetDecision[];', 1], ['items: TestSetItem[];', 1], ["export type LoadedTestSet = Omit<TestSet, 'items'> & { sha256: string; items: Array<TestSetItem & { bytes: Uint8Array }> };", 1],
    ['export declare function validateTestSet(set: unknown): string[];', 1], ['export declare function loadTestSet(file?: string, options?: { packs?: ReadonlyArray<PackInHand> }): LoadedTestSet;', 1],
    ['MAX_LINES: 1000000;', 1], ['MAX_DECISIONS: 256;', 1], ['MAX_LINE_RANGES: 512;', 1]]) assert.equal(declared.split(member).length - 1, times, `the type file says: ${member}`);
  const readme = readFileSync(join(HERE, '../README.md'), 'utf8');
  // The table: one row for each sale, in the order of the set, in the words of the set.
  const aboutTheSet = readme.slice(0, readme.indexOf('## The answers of an issuer'));
  assert.ok(aboutTheSet.length > 1000 && aboutTheSet.length < readme.length);
  assert.deepEqual(aboutTheSet.split('\n').filter((l) => /^\| `/.test(l)), set.items.map((i) => {
    const decides = i.expects === 'receipt' ? `a receipt${i.status === 'corrected' ? ', with the status corrected' : ''}` : `no receipt (${i.why.rule})`;
    return `| \`${i.id}\` | ${i.title} | \`${saleCase(i).case.id}\` | ${decides} |`;
  }));
  // What the set leaves out: each path with its reason, and no other line of a list after that heading.
  const after = aboutTheSet.slice(aboutTheSet.indexOf('**What this version leaves out**'));
  assert.deepEqual(after.split('\n').filter((l) => l.startsWith('- ')), set.missing.map((m) => `- ${m.path}: ${m.why}`));
  const words = readme.replace(/\s+/g, ' ');
  for (const sentence of [
    'The instance is not the document that a receipt binds.',
    'No receipt is held to the number, the date of issue or the SHA-256 of an instance.',
    'Each sale is of the day of its case: its supply is on that day, or its payment on account.',
    'The receipt then states that day (`chargeable_date`, OBT Part 3 OBT-RCP-5.3-15), and the set holds that member only where it states one: for the payment on account.',
    'The issuer\'s test build takes these facts as given.',
    'Where a fact is the answer of a check (`vat_number_valid`), the receipt states that check as it does for a real answer.',
    'Every other receipt is expected valid.',
    'A refusal of the issuer passes when it names that rule.',
    'Where the place of supply is in a State with regions and the case gives no region, the decision states it (`place_region`).',
    'The VAT becomes chargeable on the day of the payment, so the sale states that day (`chargeable_date`) beside the supply date.',
    'For `outside-scope-us-business` the set does not say whether the seller\'s VAT number is on the document.',
    `passes the CEN EN 16931 validation artefacts ${set.cen_validation.version} with no failed assertion`,
    'A refusal passes when it names the rule that the set gives, letter for letter.',
    'What the test makes is no credential:',
    'The runner reads the network only through the functions that its caller gives:',
    'So a run proves something only to the one who made it.',
    'Whoever lists the issuer runs both runs again, with its own clock, its own list of engines, its own type metadata and the real network.',
    'It runs them on a new answers folder that the issuer makes for that run: the issuer\'s own runs have revoked two receipts or cancelled a key, so their folder cannot pass a first run again.',
    'The list operator checks the folder\'s issuer, build and facts (for keys, also its identifiers and whether its seal is qualified) against the application and the issuer\'s own seal certificate.',
    'It is no proof that the runs were made.',
    'An answer that is no receipt any more does not pass.',
    'A root that no stamp ends at fails the run.',
    'The package holds no key: `sign` is the issuer\'s own function.',
    'It checks the form only: it does not run the receipt rules of OBT Part 3 on the expected values.',
  ]) assert.ok(words.includes(sentence), sentence);
});
