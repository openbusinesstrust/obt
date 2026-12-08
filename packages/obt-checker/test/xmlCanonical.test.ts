/**
 * The e-invoice in a receipt (OBT-RCP-5.3-18, 5.3-19): the checker's own Exclusive XML Canonicalization against
 * the answers of two other implementations (fixtures/xml/expected.json: libxml2 and xml-crypto, written by a script
 * outside this repository, never by this code), over hand-made files that each hit a
 * hard case; then what the hash promises (one invoice, one hash: alone or in its Peppol
 * envelope, in any encoding the file declares), what is refused, and step 9 with an `einvoices` entry.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { readEinvoice, parseXml, exclusiveCanonical, decodeXml } from '../src/xmlCanonical.mjs';
import { bindingOf } from '../src/index.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const X = (name: string) => new Uint8Array(fs.readFileSync(path.join(HERE, '../fixtures/xml', name)));
const EXPECTED = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/xml/expected.json'), 'utf8')) as { files: Record<string, { sha256: string; by: string }> };
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const read = (b: Uint8Array) => {
  const r = readEinvoice(b);
  if (!r.ok) throw new Error(r.why);
  return r;
};

describe('🔒 the canonical form is the one two other implementations write', () => {
  it.each(Object.entries(EXPECTED.files))('%s', (file, want) => {
    const bytes = new Uint8Array(fs.readFileSync(path.join(REPO, file)));
    const r = readEinvoice(bytes);
    // A CIUS-PT status message is no invoice: its canonical form is still checked, through the same writer.
    const canonical = r.ok ? r.canonical : new TextEncoder().encode(exclusiveCanonical(parseXml(decodeXml(bytes))));
    expect(sha(canonical), want.by).toBe(want.sha256);
  });
  it('the list is every hand-made file, and only those', () => {
    const own = fs.readdirSync(path.join(HERE, '../fixtures/xml')).filter((f) => f.endsWith('.xml') && !f.startsWith('refused-'));
    expect(Object.keys(EXPECTED.files).sort()).toEqual(own.map((f) => `packages/obt-checker/fixtures/xml/${f}`).sort());
  });
});

describe('🔒 one invoice, one hash', () => {
  it('the same invoice alone and inside a Peppol envelope that declares its prefixes (and one it does not use)', () => {
    expect(sha(read(X('ubl-invoice-in-envelope.xml')).canonical)).toBe(sha(read(X('ubl-invoice.xml')).canonical));
  });
  it('the same text in ISO-8859-1 and in UTF-8: the canonical form is UTF-8', () => {
    expect(sha(read(X('ubl-invoice-latin1.xml')).canonical)).toBe(sha(read(X('ubl-invoice-utf8.xml')).canonical));
  });
  it('what the canonical form drops and what it keeps', () => {
    const t = new TextDecoder().decode(read(X('ubl-invoice.xml')).canonical);
    expect(t.startsWith('<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">')).toBe(true);
    expect(t).not.toContain('xmlns:ext');
    expect(t).not.toContain('<!--');
    expect(t).not.toContain('xml-model');
    expect(t).not.toContain('\r');
    expect(t).toContain('<cbc:Note xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"></cbc:Note>');
    expect(t).toContain('languageID="pt" xml:lang="pt">Serviços &amp; apoio AA \'x\' &lt;b&gt; &lt;cdata&gt; &amp; more</cbc:Note>');
    expect(t).toContain('listID="x y&#x9;z&#xA;w" unitCode="H87"');
  });
  it('a namespace undone (xmlns="") and a prefix bound to another value below', () => {
    const t = new TextDecoder().decode(read(X('namespace-edges.xml')).canonical);
    expect(t).toContain('<Extra xmlns=""><Inner a="1" b="2"></Inner></Extra>');
    expect(t).toContain('<cbc:Note xmlns:cbc="urn:example:other-cbc">other</cbc:Note>');
    expect(t).toContain('<cbc:Note xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">same</cbc:Note>');
  });
});

describe('🔒 syntax, BT-24 and BT-23 as EN 16931-3 binds them', () => {
  it('UBL: cbc:CustomizationID and cbc:ProfileID, white space around them taken off', () => {
    expect(read(X('ubl-invoice.xml'))).toMatchObject({ syntax: 'ubl-2.1', specification: 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0', process: 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0' });
  });
  it('CII: the ID of the guideline and of the business process of rsm:ExchangedDocumentContext', () => {
    expect(read(X('cii-invoice.xml'))).toMatchObject({ syntax: 'cii-d16b', specification: 'urn:cen.eu:en16931:2017', process: 'A1' });
  });
  it('a UBL invoice with no ProfileID has no process', () => {
    expect(read(X('namespace-edges.xml'))).toMatchObject({ specification: 'urn:example:spec', process: null });
  });
});

describe('🔒 what the checker refuses to read, and why', () => {
  it.each([
    ['refused-doctype.xml', 'a DOCTYPE (an e-invoice has none)'],
    ['refused-windows-1252.xml', 'the encoding windows-1252 (UTF-8, ISO-8859-1 and US-ASCII are read)'],
    ['refused-undeclared-prefix.xml', 'the prefix cbc is not declared'],
    ['refused-not-an-invoice.xml', 'no EN 16931 invoice (the business document is {urn:oasis:names:specification:ubl:schema:xsd:Order-2}Order)'],
    ['refused-envelope-two-documents.xml', 'an envelope with 2 business documents (a receipt names one e-invoice by one hash)'],
  ])('%s', (file, why) => {
    expect(readEinvoice(X(file))).toEqual({ ok: false, why });
  });
  it('malformed text: a mismatched end tag, an unknown entity, an attribute twice, a "<" in a value, too deep', () => {
    const why = (t: string) => { const r = readEinvoice(new TextEncoder().encode(t)); return r.ok ? 'read' : r.why; };
    const ubl = (inner: string) => `<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">${inner}</Invoice>`;
    expect(why(ubl('<a></b>'))).toBe('the end tag b where a ends');
    expect(why(ubl('&nbsp;'))).toBe('the entity &nbsp; (only the five predefined ones and character references are read)');
    expect(why(ubl('<a x="1" x="2"/>'))).toBe('the attribute x twice on a');
    expect(why(ubl('<a x="<"/>'))).toBe('a "<" inside text or an attribute value');
    expect(why(ubl('<a>'.repeat(300) + '</a>'.repeat(300)))).toBe('more than 256 levels of elements');
    expect(why(ubl('x') + 'y')).toBe('content after the root element');
    expect(why(ubl('&#0;'))).toBe('a character reference to a character XML does not allow (&#0;)');
  });
});

describe('🔒 step 9 with an e-invoice (Part 3 clause 8.2 step 9)', () => {
  const entry = { sha256: sha(read(X('ubl-invoice.xml')).canonical), syntax: 'ubl-2.1', specification: 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0', process: 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0' };
  it('the invoice alone and in its envelope are the document the receipt names', async () => {
    expect(await bindingOf({ einvoices: [entry] }, X('ubl-invoice.xml'))).toMatchObject({ ok: true, code: 'ok' });
    expect(await bindingOf({ einvoices: [entry] }, X('ubl-invoice-in-envelope.xml'))).toMatchObject({ ok: true, code: 'ok' });
  });
  it('🔴 an envelope with a second business document is not the document the receipt names, whichever comes first', async () => {
    // The first element is the invoice of the receipt, byte for byte; the second names another account to pay.
    const two = X('refused-envelope-two-documents.xml');
    expect(await bindingOf({ einvoices: [entry] }, two)).toMatchObject({ ok: false, code: 'xml_unreadable', detail: 'an envelope with 2 business documents (a receipt names one e-invoice by one hash)' });
    // The same two elements in the other order.
    const t = new TextDecoder().decode(two);
    const open = '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">';
    const [head, first, second] = t.split(open);
    const cut = second!.lastIndexOf('</sh:StandardBusinessDocument>');
    const swapped = `${head}${open}${second!.slice(0, cut)}${open}${first}${second!.slice(cut)}`;
    expect(readEinvoice(new TextEncoder().encode(swapped))).toEqual({ ok: false, why: 'an envelope with 2 business documents (a receipt names one e-invoice by one hash)' });
    // The control: the envelope with the one invoice is the document.
    expect(await bindingOf({ einvoices: [entry] }, X('ubl-invoice-in-envelope.xml'))).toMatchObject({ ok: true, code: 'ok' });
  });
  it('the file\'s raw bytes are not the hash: a hash over them names no e-invoice', async () => {
    expect(await bindingOf({ einvoices: [{ ...entry, sha256: sha(X('ubl-invoice.xml')) }] }, X('ubl-invoice.xml'))).toMatchObject({ ok: false, code: 'other_document' });
  });
  it('another invoice is another document; a right hash with a wrong syntax, BT-24 or BT-23 is a mismatch', async () => {
    expect(await bindingOf({ einvoices: [entry] }, X('cii-invoice.xml'))).toMatchObject({ ok: false, code: 'other_document' });
    expect(await bindingOf({ einvoices: [{ ...entry, syntax: 'cii-d16b' }] }, X('ubl-invoice.xml'))).toEqual({ ok: false, code: 'einvoice_mismatch', detail: 'it is ubl-2.1, the receipt says cii-d16b' });
    expect(await bindingOf({ einvoices: [{ ...entry, specification: 'urn:cen.eu:en16931:2017' }] }, X('ubl-invoice.xml'))).toMatchObject({ ok: false, code: 'einvoice_mismatch' });
    const { process: _p, ...noProcess } = entry;
    expect(await bindingOf({ einvoices: [noProcess] }, X('ubl-invoice.xml'))).toMatchObject({ ok: false, code: 'einvoice_mismatch' });
  });
  it('a second entry (the same invoice in another syntax) is found by its own hash', async () => {
    const cii = { sha256: sha(read(X('cii-invoice.xml')).canonical), syntax: 'cii-d16b', specification: 'urn:cen.eu:en16931:2017', process: 'A1' };
    expect(await bindingOf({ einvoices: [entry, cii] }, X('cii-invoice.xml'))).toMatchObject({ ok: true, code: 'ok' });
  });
  it('an XML the checker cannot read says why; a file that is no XML is another document', async () => {
    expect(await bindingOf({ einvoices: [entry] }, X('refused-doctype.xml'))).toEqual({ ok: false, code: 'xml_unreadable', detail: 'a DOCTYPE (an e-invoice has none)' });
    expect(await bindingOf({ einvoices: [entry] }, new TextEncoder().encode('%PDF-1.7'))).toMatchObject({ ok: false, code: 'other_document' });
  });
});
