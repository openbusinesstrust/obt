/**
 * Every reader holds its input to one form, and answers.
 * The e-invoice reader answers for every file (never a throw). Its work is that of the file's size, and the file, its
 * nodes, a namespace name and the canonical form each have a bound. The encoding is the one that the XML declaration
 * names, read by its form. The revocation lists that a holder passes each count against their limit and are parsed
 * once in a check. A certificate and a revocation list are read in one form only, so a copy in another form is not
 * read at all. A time-stamp reply is read as before. The lists of every certificate of the longest chain are fetched.
 */
import { describe, it, expect } from 'vitest';
import { checkReceipt, checkSignerNow, bindingOf, decodeJws } from '../src/index.mjs';
import { parseCertificate, parseCrl, rawEcdsa, tlv, children, issuedBy } from '../src/x509.mjs';
import { readTimeStamp } from '../src/timestamp.mjs';
import { readEinvoice, decodeXml, parseXml, exclusiveCanonical, MAX_EINVOICE_BYTES, MAX_CANONICAL_CHARS, MAX_XML_NODES, MAX_NAMESPACE_NAME_CHARS } from '../src/xmlCanonical.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { readVectors, optionsOf, receiptOf } from './vectorOptions.mjs';
import { generatorOf, damagedCopy } from './damage.mjs';
import { der, makeChain } from './testSeal.mjs';

const enc = new TextEncoder();
const UBL = 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2';
const CBC = 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2';
/** One TLV in its shortest form, written with its length in a longer form: the same content. */
const longer = (one: Uint8Array): Uint8Array => {
  const node = tlv(one, 0);
  const length = node.end - node.start;
  const header = length < 0x80 ? [one[0]!, 0x81, length] : length < 0x100 ? [one[0]!, 0x82, 0x00, length] : [one[0]!, 0x83, 0x00, length >> 8, length & 0xff];
  return Uint8Array.from([...header, ...one.subarray(node.start, node.end)]);
};
interface Vector { receipt: string; time_stamp?: string; expect: { verdict: string; complete: boolean } }
const receipts = readVectors() as { defaults: Record<string, unknown>; vectors: Vector[] };
const optionsFor = (v: Vector) => optionsOf(v, receipts.defaults, checkReceiptClaims) as ReturnType<typeof optionsOf> & { trustAnchors: Uint8Array[]; revocationLists: Uint8Array[]; fetchCrl?: (uri: string) => Promise<Uint8Array>; now: Date };

describe('the e-invoice reader: an answer for every file, in time', () => {
  it('a file whose canonical form would be far longer than the file is refused; a namespace name has a bound', () => {
    // One namespace name of 2,000 characters, used by 70,000 elements that each write it: 141 MB as one text.
    const file = enc.encode(`<Invoice xmlns="${UBL}" xmlns:p="urn:${'u'.repeat(1996)}">${'<p:a/>'.repeat(70000)}</Invoice>`);
    expect(file.length).toBeLessThan(500_000);
    const start = performance.now();
    // The bound of this file is 16 characters for each of its bytes: far under the bound of every file.
    expect(16 * file.length).toBeLessThan(MAX_CANONICAL_CHARS);
    expect(readEinvoice(file)).toEqual({ ok: false, why: `the canonical form of the business document is longer than ${16 * file.length} characters` });
    expect(performance.now() - start).toBeLessThan(5000);
    const withName = (n: number) => readEinvoice(enc.encode(`<Invoice xmlns="${UBL}" xmlns:p="urn:${'u'.repeat(n - 4)}"/>`));
    expect(withName(MAX_NAMESPACE_NAME_CHARS).ok).toBe(true);
    expect(withName(MAX_NAMESPACE_NAME_CHARS + 1)).toEqual({ ok: false, why: `a namespace name of more than ${MAX_NAMESPACE_NAME_CHARS} characters` });
  });

  it('the work of a read is that of the file: long white space, many attributes in one namespace', () => {
    const timed = <T,>(run: () => T): [T, number] => { const start = performance.now(); const answer = run(); return [answer, performance.now() - start]; };
    // White space inside BT-24: the reader takes it off at the two ends only.
    const [spaced, t1] = timed(() => readEinvoice(enc.encode(`<Invoice xmlns="${UBL}" xmlns:cbc="${CBC}"><cbc:CustomizationID>&#13; \t\n x${' '.repeat(300_000)}x \n\t &#13;</cbc:CustomizationID></Invoice>`)));
    expect(spaced.ok && spaced.specification).toBe(`x${' '.repeat(300_000)}x`);
    // White space in an end tag, before a character that is no part of it.
    const [endTag, t2] = timed(() => readEinvoice(enc.encode(`<Invoice xmlns="${UBL}"></Invoice${' '.repeat(300_000)}x>`)));
    if (endTag.ok) throw new Error('that end tag is no end tag');
    // A reason quotes a name of the file, never the file.
    expect([endTag.why.length, endTag.why.endsWith('...')]).toEqual([303, true]);
    // White space after the name of an end tag is a part of the tag.
    expect(readEinvoice(enc.encode(`<Invoice xmlns="${UBL}"></Invoice \n\t>`)).ok).toBe(true);
    // 4,000 elements with two attributes each, and one element with 3,000 attributes, in a namespace with a long name.
    const [many, t3] = timed(() => readEinvoice(enc.encode(`<Invoice xmlns="${UBL}" xmlns:q="urn:x:${'u'.repeat(2000)}" q:r="">${'<a q:b="" q:a=""/>'.repeat(4000)}<b${Array.from({ length: 3000 }, (_, k) => ` q:a${k}=""`).join('')}/></Invoice>`)));
    expect(many.ok).toBe(true);
    for (const [what, t] of [['BT-24', t1], ['the end tag', t2], ['the attributes', t3]] as const) expect(t, what).toBeLessThan(3000);
  });

  it('references and white space in a text and in an attribute value; two attributes of one name', () => {
    // In an attribute value a tab or a line feed that is written as itself is a space; one that a reference names stays.
    const root = parseXml('<r a="x&#9;y\tz\nw&amp;&lt;v" b="" c="&#65;">p&lt;q&#10;r\ts&amp;</r>') as unknown as { attrs: Array<{ value: string }>; children: Array<{ text: string }> };
    expect(root.attrs.map((a) => a.value)).toEqual(['x\ty z w&<v', '', 'A']);
    expect(root.children).toEqual([{ text: 'p<q\nr\ts&' }]);
    expect(() => parseXml('<r a="x<y"/>')).toThrow('a "<" inside text or an attribute value');
    // The first fault of a value is the one that is told.
    expect(() => parseXml('<r>a&bad;<</r>')).toThrow('the entity &bad; (only the five predefined ones and character references are read)');
    expect(() => parseXml('<r a="&bad;<"/>')).toThrow('the entity &bad; (only the five predefined ones and character references are read)');
    expect(() => parseXml('<r a="x<&bad;"/>')).toThrow('a "<" inside text or an attribute value');
    // Two attributes are the same by their namespace and their local name, not by their prefix.
    expect(() => parseXml('<r xmlns:a="urn:u" xmlns:b="urn:u" a:k="1" b:k="2"/>')).toThrow('two attributes named {urn:u}k on r');
    expect(exclusiveCanonical(parseXml('<r xmlns:a="urn:u" xmlns:b="urn:v" a:k="1" b:k="2" k="3"/>'))).toBe('<r xmlns:a="urn:u" xmlns:b="urn:v" k="3" a:k="1" b:k="2"></r>');
  });

  it('a text that is no XML is not read: two hyphens in a comment, a processing instruction with no name, a namespace name that is no absolute URI', () => {
    const read = (text: string) => { try { parseXml(text); return 'read'; } catch (e) { return (e as Error).message; } };
    // A comment: before the root, inside it, after it.
    for (const text of ['<!-- a - b --><r/>', '<r><!----><!-- - --></r>', '<r/><!--a-->', '<!--> a --><r/>']) expect(read(text), text).toBe('read');
    for (const text of ['<!-- a -- b --><r/>', '<r><!-- a -- b --></r>', '<r/><!-- a -- b -->', '<r><!-- a ---></r>']) expect(read(text), text).toBe('two hyphens inside a comment');
    expect(read('<r><!-- a </r>')).toBe('a comment that does not end');
    // One comment, and no root: a hyphen and then another character is no end of a comment.
    expect(read('<!---><r/>-->')).toBe('no root element');
    // A processing instruction before the root, and after it, is read as one inside it.
    for (const text of ['<?a?><r/>', '<?xml version="1.0"?><?xml-stylesheet href="a"?><r/><?a b?>']) expect(read(text), text).toBe('read');
    for (const text of ['<?;ml version="1.0"?><r/>', '<?xmln="1.0"?><r/>', '<!-- a --><?xml version="1.0"?><r/>', ' <?xml version="1.0"?><r/>', '<?XML version="1.0"?><r/>', '<r/><?xml version="1.0"?>', '<r/><?a:b c?>']) {
      expect(read(text), text).toBe('a processing instruction without a valid target');
    }
    expect(read('<?a?b?><r/>')).toBe('a processing instruction without a space after its target');
    // The XML declaration of a text is read by its form too.
    for (const text of ['<?xml vers version="1.0"?><r/>', '<?xml version="1.0""1.0"?><r/>', '<?xml version="1.0" encoding=""?><r/>']) {
      expect(read(text), text).toBe('an XML declaration that is not in its form (the version 1.0, then the encoding, then standalone)');
    }
    expect(read('<?xml version="1.1"?><r/>')).toBe('an XML version other than 1.0');
    // A namespace name is an absolute URI: a scheme and a colon at its start, no white space, no control character.
    const noName = 'a namespace name that is no absolute URI (a scheme and a colon at its start, no white space, no control character)';
    for (const name of ['rel/x', 'a', 'u rn:t:2', 'http://e x/a', ':urn:t:3', '!urn:t:3', '1a:b', 'urn:a&#9;b', 'urn:a&#x85;b', 'urn:a&#xA0;b', ' urn:a']) {
      expect(read(`<r xmlns:a="${name}"/>`), name).toBe(noName);
      expect(read(`<r xmlns="${name}"/>`), name).toBe(noName);
    }
    for (const name of ['urn:a', 'http://e.x/a#b', 'a+b.c-d:x', 'urn:\u00e9', 'x:']) expect(read(`<r xmlns:a="${name}" xmlns="${name}"/>`), name).toBe('read');
    // The empty name takes the default namespace away: it stays.
    expect(read('<r xmlns="urn:a"><c xmlns=""/></r>')).toBe('read');
  });

  it('attributes are in the order of their namespace names by code point, also past U+FFFF', () => {
    // U+FF5E is before U+10000 by code point. By the units of a text in memory (D800 DC00 for U+10000) it is after.
    const root = parseXml('<r xmlns:a="urn:\u{10000}" xmlns:b="urn:\uFF5E" xmlns:c="urn:\u{10001}" c:k="3" a:k="1" b:k="2"/>');
    expect(exclusiveCanonical(root)).toBe('<r xmlns:a="urn:\u{10000}" xmlns:b="urn:\uFF5E" xmlns:c="urn:\u{10001}" b:k="2" a:k="1" c:k="3"></r>');
  });

  it('the canonical form keeps one map of the namespaces that are written', () => {
    // The root writes 3,000 namespaces (its attributes use them); 60,000 elements are inside it.
    const file = enc.encode(`<Invoice xmlns="${UBL}"${Array.from({ length: 3000 }, (_, k) => ` xmlns:p${k}="urn:u${k}" p${k}:a=""`).join('')}>${'<a/>'.repeat(60000)}</Invoice>`);
    const start = performance.now();
    expect(readEinvoice(file).ok).toBe(true);
    // With a copy of that map for each element (60,000 copies of 3,000 entries) a read is some seconds.
    expect(performance.now() - start).toBeLessThan(3000);
  });

  it('the encoding is the one that the XML declaration names, read by its form', () => {
    const latin1 = (text: string) => Uint8Array.from(Buffer.from(text, 'latin1'));
    // A declaration that is longer than a first look: the encoding is still the one that it names.
    expect(decodeXml(latin1(`<?xml version="1.0"${' '.repeat(300)}encoding="ISO-8859-1"?><a>Caf\xe9</a>`)).endsWith('<a>Caf\u00e9</a>')).toBe(true);
    for (const declaration of ['<?xml version=\'1.0\' encoding=\'iso-8859-1\' standalone="yes" ?>', '<?xml\tversion = "1.0"\r\n encoding = "Latin1"?>']) {
      expect(decodeXml(latin1(`${declaration}<a>\xe9</a>`)).endsWith('<a>\u00e9</a>'), declaration).toBe(true);
    }
    // With no declaration, and with one that names no encoding: UTF-8.
    expect(decodeXml(enc.encode('<a>\u00e9</a>'))).toBe('<a>\u00e9</a>');
    expect(decodeXml(enc.encode('<?xml version="1.0"?><a>\u00e9</a>'))).toBe('<?xml version="1.0"?><a>\u00e9</a>');
    expect(() => decodeXml(latin1('<?xml version="1.0"?><a>\xe9</a>'))).toThrow('bytes that are not UTF-8');
    // A long file in ISO-8859-1 is read byte for byte; in US-ASCII a byte past 127 is refused, at any place.
    const head = '<?xml version="1.0" encoding="ISO-8859-1"?><a>';
    expect(decodeXml(latin1(`${head}${'\xe9z'.repeat(15000)}</a>`))).toBe(`${head}${'\u00e9z'.repeat(15000)}</a>`);
    const ascii = '<?xml version="1.0" encoding="US-ASCII"?><a>';
    expect(decodeXml(latin1(`${ascii}${'z'.repeat(20000)}</a>`))).toHaveLength(ascii.length + 20004);
    expect(() => decodeXml(latin1(`${ascii}${'z'.repeat(20000)}\xe9</a>`))).toThrow('a byte that is not US-ASCII');
    // A declaration that does not end in the head of the file, and one that is not in its form: the file is not read.
    expect(readEinvoice(latin1(`<?xml version="1.0"${' '.repeat(1100)}encoding="ISO-8859-1"?><Invoice xmlns="${UBL}"/>`))).toEqual({ ok: false, why: 'an XML declaration that does not end in the first 1024 bytes of the file' });
    for (const declaration of ['<?xml encoding="ISO-8859-1" version="1.0"?>', '<?xml version="1.0" note="encoding=\'ISO-8859-1\'"?>', '<?xml version="1.1" encoding="ISO-8859-1"?>', '<?xml version="1.0"encoding="ISO-8859-1"?>', '<?xml?>']) {
      expect(readEinvoice(latin1(`${declaration}<Invoice xmlns="${UBL}"/>`)), declaration).toEqual({ ok: false, why: 'an XML declaration that is not in its form (the version 1.0, then the encoding, then standalone)' });
    }
    // An encoding that is not read; the mark of UTF-8 before a file that names another encoding, and before one that names UTF-8.
    expect(readEinvoice(latin1(`<?xml version="1.0" encoding="UTF-16"?><Invoice xmlns="${UBL}"/>`))).toEqual({ ok: false, why: 'the encoding UTF-16 (UTF-8, ISO-8859-1 and US-ASCII are read)' });
    expect(readEinvoice(Uint8Array.from([0xef, 0xbb, 0xbf, ...latin1(`<?xml version="1.0" encoding="ISO-8859-1"?><Invoice xmlns="${UBL}"/>`)])).ok).toBe(false);
    expect(readEinvoice(Uint8Array.from([0xef, 0xbb, 0xbf, ...enc.encode(`<?xml version="1.0" encoding="UTF-8"?><Invoice xmlns="${UBL}"/>`)])).ok).toBe(true);
  });

  it('a file with thousands of namespace declarations and tens of thousands of elements: read, with the work of its size', async () => {
    const file = enc.encode(`<Invoice xmlns="${UBL}"${Array.from({ length: 4000 }, (_, i) => ` xmlns:p${i}="urn:u${i}"`).join('')}>${'<a/>'.repeat(40000)}</Invoice>`);
    const before = process.memoryUsage().heapUsed;
    const start = performance.now();
    const read = readEinvoice(file);
    expect(read.ok).toBe(true);
    expect(performance.now() - start).toBeLessThan(5000);
    // The reader keeps one map of the prefixes in scope. Before, each element had a copy of it: 40,000 copies of 4,000.
    expect(process.memoryUsage().heapUsed - before).toBeLessThan(256 * 1024 * 1024);
    if (read.ok) expect(new TextDecoder().decode(read.canonical)).toBe(`<Invoice xmlns="${UBL}">${`<a></a>`.repeat(40000)}</Invoice>`);
    // The step of a check that reads it answers too.
    expect(await bindingOf({ einvoices: [{ sha256: '0'.repeat(64), syntax: 'ubl-2.1' }] }, file)).toMatchObject({ ok: false, code: 'other_document' });
  });

  it('a prefix that an element declares again holds inside that element only', () => {
    const root = parseXml('<a:r xmlns:a="urn:u1" xmlns="urn:d1"><a:c xmlns:a="urn:u2"><a:d/><x xmlns="urn:d2"/><y/></a:c><a:e/><z xmlns:a="urn:u3" a:k="v"/><w a:k="v"/></a:r>');
    const names = (el: { qname: string; uri: string; attrs: Array<{ qname: string; uri: string }>; children: unknown[] }): string[] => [
      `${el.qname}=${el.uri}${el.attrs.map((a) => ` @${a.qname}=${a.uri}`).join('')}`,
      ...el.children.flatMap((c) => ((c as { qname?: string }).qname === undefined ? [] : names(c as never))),
    ];
    expect(names(root as never)).toEqual(['a:r=urn:u1', 'a:c=urn:u2', 'a:d=urn:u2', 'x=urn:d2', 'y=urn:d1', 'a:e=urn:u1', 'z=urn:d1 @a:k=urn:u3', 'w=urn:d1 @a:k=urn:u1']);
    expect(exclusiveCanonical(root)).toBe('<a:r xmlns:a="urn:u1"><a:c xmlns:a="urn:u2"><a:d></a:d><x xmlns="urn:d2"></x><y xmlns="urn:d1"></y></a:c><a:e></a:e><z xmlns="urn:d1" xmlns:a="urn:u3" a:k="v"></z><w xmlns="urn:d1" a:k="v"></w></a:r>');
    // The prefix `xml` is never written: every reader has it.
    expect(exclusiveCanonical(parseXml('<r xml:lang="pt"><c xml:space="preserve"/></r>'))).toBe('<r xml:lang="pt"><c xml:space="preserve"></c></r>');
    // A prefix that an element does not declare is not there after an element that declared it.
    expect(() => parseXml('<r><c xmlns:a="urn:u"/><a:d/></r>')).toThrow('the prefix a is not declared');
  });

  it('the bounds of a file, and anything that is no file: an answer, never a throw', async () => {
    const big = new Uint8Array(MAX_EINVOICE_BYTES + 1).fill(0x20);
    expect(readEinvoice(big)).toEqual({ ok: false, why: `a file of more than ${MAX_EINVOICE_BYTES} bytes is not read as an e-invoice` });
    for (const given of [undefined, null, 7, 'a text', {}, [], new ArrayBuffer(8), new DataView(new ArrayBuffer(8)), new Uint16Array(4), new Uint8Array([]), new Uint8Array([0xff, 0xfe, 0x00])]) {
      const read = readEinvoice(given as never);
      expect(read.ok, String(given)).toBe(false);
      if (!read.ok) expect(read.why, String(given)).not.toMatch(/Cannot read|undefined|is not a function|is not iterable/);
    }
    // The bound of a file is asked of bytes: a buffer, or a view of another kind, is no file in hand, of any size.
    expect(readEinvoice(new ArrayBuffer(MAX_EINVOICE_BYTES + 1) as never)).toEqual({ ok: false, why: 'the file in hand is no bytes (a Uint8Array)' });
    await expect(bindingOf({ einvoices: [{ sha256: '0'.repeat(64), syntax: 'ubl-2.1' }] }, new ArrayBuffer(8) as never)).rejects.toThrow(new TypeError('the file in hand (a check\'s option document) is bytes (a Uint8Array)'));
    // An object that only looks like bytes (a proxy of bytes) is no bytes.
    const looksLikeBytes = new Proxy(new Uint8Array([0x3c]), { get() { throw new Error('these bytes are not read'); }, getPrototypeOf() { return Uint8Array.prototype; } });
    expect(readEinvoice(looksLikeBytes)).toEqual({ ok: false, why: 'the file in hand is no bytes (a Uint8Array)' });
    // A fault that is no fault of the file's text (here: the engine cannot make the bytes of the canonical form) is an
    // answer too, in the reader's one wording for it.
    const small = enc.encode(`<Invoice xmlns="${UBL}"/>`);
    const encode = TextEncoder.prototype.encode;
    let unheld: unknown;
    TextEncoder.prototype.encode = () => { throw new RangeError('the engine cannot hold this'); };
    try { unheld = readEinvoice(small); } finally { TextEncoder.prototype.encode = encode; }
    expect(unheld).toEqual({ ok: false, why: 'the file cannot be read as an e-invoice' });
    // A reason quotes a name of the file, never the file.
    const named = readEinvoice(enc.encode(`<${'a'.repeat(900)} xmlns="urn:${'b'.repeat(900)}"/>`));
    if (named.ok) throw new Error('a root with that name is no invoice');
    expect([named.why.length, named.why.endsWith('...')]).toEqual([303, true]);
    expect([MAX_EINVOICE_BYTES, MAX_CANONICAL_CHARS, MAX_XML_NODES, MAX_NAMESPACE_NAME_CHARS]).toEqual([32 * 1024 * 1024, 128 * 1024 * 1024, 1_000_000, 2048]);
  });

  it('each node that the reader keeps counts against the bound on nodes', () => {
    const read = (text: string) => { try { parseXml(text); return 'read'; } catch (e) { return (e as Error).message; } };
    const tooMany = `more than ${MAX_XML_NODES} nodes (elements, attributes, texts, processing instructions)`;
    // The root is one node. Then MAX_XML_NODES of each kind.
    const kinds: Array<[string, () => string]> = [
      ['elements', () => `<r>${'<a/>'.repeat(MAX_XML_NODES)}</r>`],
      ['texts', () => `<r>${'t<!---->'.repeat(MAX_XML_NODES)}</r>`],
      ['CDATA sections', () => `<r>${'<![CDATA[]]>'.repeat(MAX_XML_NODES)}</r>`],
      ['processing instructions', () => `<r>${'<?a?>'.repeat(MAX_XML_NODES)}</r>`],
      ['attributes', () => `<r${Array.from({ length: MAX_XML_NODES }, (_, k) => ` a${k}=""`).join('')}/>`],
    ];
    for (const [kind, text] of kinds) expect(read(text()), kind).toBe(tooMany);
    // One node less is read.
    expect(read(`<r>${'t<!---->'.repeat(MAX_XML_NODES - 1)}</r>`)).toBe('read');
  }, 120_000);
});

describe('the revocation lists that a holder passes: each counts, and each is parsed once in a check', () => {
  const vector = receipts.vectors.find((v) => v.expect.verdict === 'valid' && v.expect.complete && v.time_stamp !== undefined)!;
  /** A list that the reader cannot read, and that counts the reads of its length (the reader asks it at the start of a read). */
  const counting = (count: { reads: number }): Uint8Array => new Proxy(new Uint8Array([0x30, 0x00]), {
    get(target, key) { if (key === 'length') count.reads += 1; const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value; },
    getPrototypeOf() { return Uint8Array.prototype; },
  });

  it('a list that cannot be read is read once in a check, also when the check walks its lists three times', async () => {
    const one = { reads: 0 };
    expect(() => parseCrl(counting(one))).toThrow(RangeError);
    expect(one.reads).toBeGreaterThan(0);
    const o = optionsFor(vector);
    const count = { reads: 0 };
    const list = counting(count);
    const r = await checkReceipt(receiptOf(vector), { ...o, revocationLists: [list, ...o.revocationLists] });
    expect(r.verdict).toBe('valid');
    expect(count.reads).toBe(one.reads);
    // The next check reads the same object anew: the note of what was read is the check's own, since a caller may
    // put other bytes into that object.
    await checkReceipt(receiptOf(vector), { ...o, revocationLists: [list, ...o.revocationLists] });
    expect(count.reads).toBe(2 * one.reads);
  });

  it('at most eight lists are read, one that cannot be read too: a longer list is not walked', async () => {
    const o = optionsFor(vector);
    const one = { reads: 0 };
    expect(() => parseCrl(counting(one))).toThrow(RangeError);
    const count = { reads: 0 };
    const many = Array.from({ length: 40 }, () => counting(count));
    await checkReceipt(receiptOf(vector), { ...o, revocationLists: [...many, ...o.revocationLists] });
    expect(count.reads).toBe(8 * one.reads);
    // A checker that cannot fetch reads the lists that it is given: the first eight entries. A list in the eighth place
    // is read. One in the ninth place is not, and then the revocation that it shows is not seen.
    const held = receipts.vectors.find((v) => (v as { name?: string }).name?.includes('a hold the newest CRL still lists'))!;
    const off = { ...optionsFor(held), fetchCrl: undefined };
    expect(off.revocationLists).toHaveLength(1);
    const junk = () => new Uint8Array([0x30, 0x00]);
    const revocation = async (lists: Uint8Array[]) => { const r = await checkReceipt(receiptOf(held), { ...off, revocationLists: lists }); const s = r.steps.find((x) => x.id === 'revocation')!; return `${s.ok} ${s.code}`; };
    expect(await revocation(off.revocationLists)).toBe('false seal_revoked');
    expect(await revocation([...off.revocationLists, ...Array.from({ length: 20 }, junk)])).toBe('false seal_revoked');
    expect(await revocation([...Array.from({ length: 7 }, junk), ...off.revocationLists])).toBe('false seal_revoked');
    expect(await revocation([...Array.from({ length: 8 }, junk), ...off.revocationLists])).toBe('null not_checked');
  });
});

describe('the revocation lists that a check fetches', () => {
  it('a chain of five certificates with two addresses each: every list is fetched, and the signer is checked', async () => {
    const now = new Date('2027-01-14T11:30:00Z');
    // The longest chain that is read: the seal and four authorities in the header, under a root that the checker holds.
    const chain = await makeChain({ now, iss: 'https://issuer.example', authorities: 5, points: 2 });
    expect([chain.x5c.length, chain.lists.size]).toEqual([5, 10]);
    const asked: string[] = [];
    const fetchCrl = async (uri: string) => { asked.push(uri); return chain.lists.get(uri)!; };
    const answer = await checkSignerNow(chain.x5c, { ...chain.anchors, now, fetchCrl } as never);
    expect(answer.ok, answer.detail).toBe(true);
    expect([...new Set(asked)].sort()).toEqual([...chain.lists.keys()].sort());
  });
});

describe('a certificate and a revocation list are read in one form only', () => {
  const vector = receipts.vectors.find((v) => v.expect.verdict === 'valid' && v.time_stamp === undefined)!;
  const o = optionsFor(vector);
  const x5c = (decodeJws(receiptOf(vector).trim().split('~')[0]!).header as { x5c: string[] }).x5c;
  const seal = new Uint8Array(Buffer.from(x5c[0]!, 'base64'));
  const crl = o.revocationLists[0]!;
  /** The three parts of a certificate or a list: the signed part, the algorithm, the signature. */
  const partsOf = (bytes: Uint8Array) => { const [signed, algorithm, signature] = children(bytes, tlv(bytes, 0)); return { signed: bytes.subarray(signed!.at, signed!.next), algorithm: bytes.subarray(algorithm!.at, algorithm!.next), signature: bytes.subarray(signature!.at, signature!.next) }; };
  /** The same thing with its parts written anew: the signed part stays byte for byte. */
  const again = (parts: Uint8Array[]): Uint8Array => der(0x30, ...parts);
  /** Other forms of the wrapper of one signature. Each holds the same signed part and a signature of the same value. */
  const otherForms = (bytes: Uint8Array): Array<[string, Uint8Array]> => {
    const p = partsOf(bytes);
    const sig = tlv(p.signature, 0);
    const value = p.signature.subarray(sig.start + 1, sig.end); // the DER SEQUENCE { r, s } of an ECDSA signature
    const [r, s] = children(value, tlv(value, 0));
    const rBytes = value.subarray(r!.start, r!.end);
    const sBytes = value.subarray(s!.start, s!.end);
    const bitString = (unused: number, ...content: Uint8Array[]) => der(0x03, Uint8Array.from([unused]), ...content);
    const algorithmOf = (...more: Uint8Array[]) => der(0x30, ...children(p.algorithm, tlv(p.algorithm, 0)).map((n) => p.algorithm.subarray(n.at, n.next)), ...more);
    const signature = (...integers: Uint8Array[]) => again([p.signed, p.algorithm, bitString(0, der(0x30, ...integers))]);
    return [
      ['one more part after the signature', again([p.signed, p.algorithm, p.signature, der(0x05)])],
      ['the algorithm outside with one more member (a NULL)', again([p.signed, algorithmOf(der(0x05)), p.signature])],
      ['unused bits in the signature', again([p.signed, p.algorithm, bitString(1, value)])],
      ['a byte after the two integers of the signature', again([p.signed, p.algorithm, bitString(0, value, Uint8Array.from([0x00]))])],
      ['a third integer in the signature', signature(der(0x02, rBytes), der(0x02, sBytes), der(0x02, Uint8Array.from([0x01])))],
      ['r with one more zero byte before it', signature(der(0x02, Uint8Array.from([0x00, ...rBytes])), der(0x02, sBytes))],
      ['s as a negative integer', signature(der(0x02, rBytes), der(0x02, Uint8Array.from([0x80, ...sBytes])))],
      ['an integer with no bytes', signature(der(0x02), der(0x02, sBytes))],
      ['the two integers with the tag of a text', signature(der(0x0c, rBytes), der(0x0c, sBytes))],
      ['a SET where the SEQUENCE of the two integers is', again([p.signed, p.algorithm, bitString(0, der(0x31, der(0x02, rBytes), der(0x02, sBytes)))])],
      ['the length of the two integers in a longer form', again([p.signed, p.algorithm, bitString(0, longer(value))])],
      ['the length of r in a longer form', signature(longer(der(0x02, rBytes)), der(0x02, sBytes))],
      ['the length of the signature in a longer form', again([p.signed, p.algorithm, longer(p.signature)])],
      ['the outer length in a longer form', longer(bytes)],
    ];
  };

  it('the certificate as it is, and a list as it is, are read', async () => {
    // Each fixture is in its shortest form: the other forms below are made from that.
    for (const bytes of [seal, crl]) expect(Buffer.from(again(Object.values(partsOf(bytes)))).equals(Buffer.from(bytes))).toBe(true);
    expect(parseCertificate(seal).subject).toBeDefined();
    expect(parseCrl(crl).thisUpdate).toBeInstanceOf(Date);
    expect((await checkSignerNow(x5c, o as never)).ok).toBe(true);
  });

  it('each other form of the wrapper is not read, for a certificate and for a list; and the signer check does not vet it', async () => {
    for (const [what, read, bytes] of [['a certificate', parseCertificate, seal], ['a list', parseCrl, crl]] as const) {
      for (const [name, other] of otherForms(bytes)) {
        // The signed part is the same: only the form of the wrapper is another.
        expect(Buffer.from(partsOf(other).signed).equals(Buffer.from(partsOf(bytes).signed)), `${what}, ${name}`).toBe(true);
        expect(Buffer.from(other).equals(Buffer.from(bytes)), `${what}, ${name}`).toBe(false);
        expect(() => read(other), `${what}, ${name}`).toThrow(RangeError);
        if (what === 'a certificate') expect((await checkSignerNow([Buffer.from(other).toString('base64'), ...x5c.slice(1)], o as never)).ok, `${what}, ${name}`).toBe(false);
      }
    }
  });

  it('the two texts of one certificate (an ECDSA signature has two values) are one anchor of a time stamp', async () => {
    // The vector whose list names the authority that issued the time-stamping unit. The unit's own certificate is in the token.
    const stamped = receipts.vectors.find((v) => (v as { name?: string }).name?.includes('whose unit was revoked too'))!;
    const so = optionsFor(stamped) as ReturnType<typeof optionsFor> & { timeStamp: Uint8Array; timeStampAnchors: Uint8Array[] };
    const issuerJwt = receiptOf(stamped).trim().split('~')[0]!;
    const read = await readTimeStamp(so.timeStamp, { issuerJwt, anchors: so.timeStampAnchors, now: so.now });
    if (read.ok !== true) throw new Error('the stamp of the vector is read');
    const unit = read.certificates[0]!;
    const issuer = so.timeStampAnchors[0]!;
    // The other text: the same signed part, and the signature (r, n minus s) on the curve P-256.
    const N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
    const p = partsOf(unit);
    const outer = tlv(p.signature, 0);
    const value = p.signature.subarray(outer.start + 1, outer.end);
    const [r, sOld] = children(value, tlv(value, 0));
    let hex = (N - BigInt(`0x${Buffer.from(value.subarray(sOld!.start, sOld!.end)).toString('hex')}`)).toString(16);
    if (hex.length % 2 === 1) hex = `0${hex}`;
    const sNew = Buffer.from(hex, 'hex');
    const other = der(0x30, p.signed, p.algorithm, der(0x03, Uint8Array.from([0]), der(0x30, value.subarray(r!.at, r!.next), der(0x02, sNew[0]! & 0x80 ? Uint8Array.from([0, ...sNew]) : new Uint8Array(sNew)))));
    expect(parseCertificate(unit).signatureAlgorithm).toBe('1.2.840.10045.4.3.2');
    expect(Buffer.from(other).equals(Buffer.from(unit))).toBe(false);
    expect(Buffer.from(parseCertificate(other).tbs as Uint8Array).equals(Buffer.from(parseCertificate(unit).tbs as Uint8Array))).toBe(true);
    // Both texts are in the one form, and the issuer's key signed both.
    expect([await issuedBy(parseCertificate(unit), parseCertificate(issuer)), await issuedBy(parseCertificate(other), parseCertificate(issuer))]).toEqual([true, true]);
    const stampWith = async (anchors: Uint8Array[]) => { const a = await readTimeStamp(so.timeStamp, { issuerJwt, anchors, now: so.now }); return a.ok === true ? `relied on, a chain of ${a.certificates.length}` : `${a.ok} ${a.code}`; };
    const stepWith = async (anchors: Uint8Array[]) => { const a = await checkReceipt(receiptOf(stamped), { ...so, timeStampAnchors: anchors }); const step = a.steps.find((x) => x.id === 'timestamp')!; return `${a.verdict}: ${step.ok} ${step.code}`; };
    // A list that names the unit by its other text names the unit: alone, and beside the certificate that issued it.
    expect(await stampWith([unit])).toBe('relied on, a chain of 1');
    expect(await stampWith([other])).toBe(await stampWith([unit]));
    expect(await stampWith([other, issuer])).toBe(await stampWith([unit, issuer]));
    expect(await stepWith([other])).toBe(await stepWith([unit]));
    for (const anchors of [[issuer, other], [other, issuer]]) expect(await stepWith(anchors)).toBe(await stepWith([issuer, unit]));
    expect(await stepWith([issuer, unit])).toBe('do_not_rely: null stamp_revoked');
  });

  it('a serial number that is no INTEGER; the readers of one TLV and of a signature alone are as they were', () => {
    // The serial number is the first part of the signed part after the version: its tag written as a text.
    const signed = tlv(seal, tlv(seal, 0).start);
    const first = children(seal, signed);
    const serial = first[0]!.tag === 0xa0 ? first[1]! : first[0]!;
    const withTag = Uint8Array.from(seal);
    withTag[serial.at] = 0x0c;
    expect(() => parseCertificate(withTag)).toThrow(new RangeError('X.509: the serial number is no INTEGER'));
    // The one form is asked of a certificate and of a list. The reader of one TLV takes a length in a longer form,
    // and the reader of a signature alone (the one of a time-stamp token) takes zero bytes before an integer.
    expect(tlv(new Uint8Array([0x30, 0x81, 0x02, 0x05, 0x00]), 0).end).toBe(5);
    const one = der(0x02, Uint8Array.from([0x01]));
    expect(rawEcdsa(der(0x30, der(0x02, Uint8Array.from([0x00, 0x00, 0x01])), one), 32)).toHaveLength(64);
  });

  it('a time-stamp reply is read as before: a length that nothing signs in a longer form, one more certificate, a zero byte before s', async () => {
    const stamped = receipts.vectors.find((v) => v.expect.verdict === 'valid' && v.expect.complete && v.time_stamp !== undefined)!;
    const so = optionsFor(stamped) as ReturnType<typeof optionsFor> & { timeStamp: Uint8Array; timeStampAnchors: Uint8Array[] };
    /** `one` (one TLV) written anew, with the part at `path` (the places of its children, level by level) changed. */
    const rewritten = (one: Uint8Array, path: number[], change: (part: Uint8Array) => Uint8Array): Uint8Array => {
      if (path.length === 0) return change(one);
      const parts = children(one, tlv(one, 0)).map((n) => one.subarray(n.at, n.next));
      parts[path[0]!] = rewritten(parts[path[0]!]!, path.slice(1), change);
      return der(one[0]!, ...parts);
    };
    const stamp = so.timeStamp;
    // The places of a reply: the status; in the token's signed data the digest algorithms, the certificates, and the
    // signature of the first signer. The reply writes back as it is, so each form below changes only what it names.
    const [STATUS, DIGESTS, CERTIFICATES, SIGNATURE] = [[0], [1, 1, 0, 1], [1, 1, 0, 3], [1, 1, 0, 4, 0, 5]];
    const tagAt = (path: number[]) => { let tag = -1; rewritten(stamp, path, (part) => { tag = part[0]!; return part; }); return tag; };
    expect([tagAt(STATUS!), tagAt(DIGESTS!), tagAt(CERTIFICATES!), tagAt(SIGNATURE!)]).toEqual([0x30, 0x31, 0xa0, 0x04]);
    expect(Buffer.from(rewritten(stamp, SIGNATURE!, (part) => part)).equals(Buffer.from(stamp))).toBe(true);
    const root = so.timeStampAnchors[0]!;
    const forms: Array<[string, Uint8Array]> = [
      ['the status part with its length in a longer form', rewritten(stamp, STATUS!, longer)],
      ['the set of digest algorithms with its length in a longer form', rewritten(stamp, DIGESTS!, longer)],
      ['one more certificate in the token, in a form that the reader of certificates does not take', rewritten(stamp, CERTIFICATES!, (set) => der(set[0]!, ...children(set, tlv(set, 0)).map((n) => set.subarray(n.at, n.next)), longer(root)))],
      ['one more zero byte before s in the signature of the unit', rewritten(stamp, SIGNATURE!, (signature) => {
        const value = signature.subarray(tlv(signature, 0).start);
        const [r, s] = children(value, tlv(value, 0));
        return der(0x04, der(0x30, value.subarray(r!.at, r!.next), der(0x02, Uint8Array.from([0x00, ...value.subarray(s!.start, s!.end)]))));
      })],
    ];
    expect(() => parseCertificate(longer(root))).toThrow(RangeError);
    const answer = async (timeStamp: Uint8Array) => { const r = await checkReceipt(receiptOf(stamped), { ...so, timeStamp }); const step = r.steps.find((x) => x.id === 'timestamp')!; return `${r.verdict} ${r.complete}: ${step.ok} ${step.code}`; };
    const asItIs = await answer(stamp);
    expect(asItIs.startsWith('valid true: true ')).toBe(true);
    for (const [name, reply] of forms) {
      expect(Buffer.from(reply).equals(Buffer.from(stamp)), name).toBe(false);
      expect(await answer(reply), name).toBe(asItIs);
    }
  });

  it('no damaged copy of a seal certificate is vetted (a seeded run)', async () => {
    const next = generatorOf(64);
    let tried = 0;
    const vetted: string[] = [];
    for (let n = 0; n < 4000; n += 1) {
      const copy = damagedCopy(seal, next);
      if (copy === null) continue;
      tried += 1;
      try { parseCertificate(copy); } catch { continue; }
      if ((await checkSignerNow([Buffer.from(copy).toString('base64'), ...x5c.slice(1)], o as never)).ok) vetted.push(`#${n}`);
    }
    expect(tried).toBeGreaterThan(3900);
    expect(vetted).toEqual([]);
  }, 120_000);
});
