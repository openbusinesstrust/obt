/**
 * The e-invoice in a receipt (OBT-RCP-5.3-18 and 5.3-19): read an EN 16931 XML, find its business document (the
 * file's root element, or the business document inside a Peppol envelope), and write that element as W3C Exclusive XML
 * Canonicalization writes it, without comments (https://www.w3.org/TR/xml-exc-c14n/, the node set: that element, its
 * descendants, their attributes and namespace nodes). An `einvoices` entry's `sha256` is over those bytes, so the same
 * invoice has the same hash alone or inside an envelope, whatever its XML declaration, attribute order, quote marks,
 * empty-element form, comments or unused namespace declarations. White space between elements is content: it stays.
 *
 * Dependency-free, for browsers and Node. It reads the XML that e-invoices are, and refuses the rest rather than guess:
 * UTF-8, ISO-8859-1 or US-ASCII (CIUS-PT's own samples are ISO-8859-1; the canonical form is UTF-8 whatever the file's
 * encoding, so the hash does not change with it), no DOCTYPE (so no entity but the five predefined ones and character references), XML 1.0 namespaces,
 * well formed, at most MAX_DEPTH levels, and within the bounds below (the file, its nodes, a namespace name, the XML
 * declaration, the canonical form). A file that it does not read is an answer (`ok: false`), never a throw. Its work is that of
 * the file's size: no text is read again for each of its characters, no map is copied for each element, no long
 * namespace name is compared again for each pair of attributes, and the canonical form is at most a fixed number of
 * times the file. A text
 * that is no XML is not read: two hyphens inside a comment, a processing instruction with no name or with the name
 * `xml`, an XML declaration that is not in its form. A namespace name that is no absolute URI is not read. So no
 * other reader reads another document from the same file.
 *
 * Held to two other implementations of the same algorithm (libxml2's `xmllint --exc-c14n` and xml-crypto's
 * ExclusiveCanonicalization), whose answers fixtures/xml/expected.json records: test/xmlCanonical.test.ts.
 */

const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/';
const MAX_DEPTH = 256;
/**
 * The largest e-invoice file that is read, in bytes. An EN 16931 invoice is some tens of KB; one that carries its
 * attachments inside it is some MB.
 */
export const MAX_EINVOICE_BYTES = 32 * 1024 * 1024;
/**
 * The longest canonical form that is written, in characters: four times the largest file. This is the bound for a
 * large file. A small file that is made to grow is held by MAX_CANONICAL_PER_FILE_BYTE.
 */
export const MAX_CANONICAL_CHARS = 4 * MAX_EINVOICE_BYTES;
/**
 * The canonical form of a file is at most this many characters for each byte of the file. (Its bytes are at most
 * three for each of its characters.) The canonical form writes a namespace on each element that uses it where no
 * element above it did, so it is longer than the file: under 1.5 times for the fixtures of this package, two to
 * three times for a compact UBL invoice, whose root declares what its children use. A file that grows more was made
 * to grow: one long namespace name, and many elements that each write it (300 times and more). Such a file is
 * refused before the form is one text.
 */
export const MAX_CANONICAL_PER_FILE_BYTE = 16;

// What a typed array is, and where its bytes are, as the engine itself says it: never by a member of the value.
const TYPED_ARRAY = Object.getPrototypeOf(Uint8Array.prototype);
const kindOf = Object.getOwnPropertyDescriptor(TYPED_ARRAY, Symbol.toStringTag).get;
const bufferOf = Object.getOwnPropertyDescriptor(TYPED_ARRAY, 'buffer').get;
const offsetOf = Object.getOwnPropertyDescriptor(TYPED_ARRAY, 'byteOffset').get;
const sizeOf = Object.getOwnPropertyDescriptor(TYPED_ARRAY, 'byteLength').get;
const sharedSizeOf = typeof SharedArrayBuffer === 'function' ? Object.getOwnPropertyDescriptor(SharedArrayBuffer.prototype, 'byteLength').get : null;
/**
 * A caller's file as plain bytes, or null for a value that is no Uint8Array. What the value is, and where its bytes
 * are, is asked of the engine, never of the value's own members: an object that only looks like bytes is no bytes, and
 * bytes whose `length` says another number are read by their true length. The answer is a plain Uint8Array over the
 * same memory. Bytes in memory that another thread can change (a SharedArrayBuffer) are copied first.
 */
export function fileBytesOf(value) {
  try {
    if (kindOf.call(value) !== 'Uint8Array') return null;
    const buffer = bufferOf.call(value);
    const view = new Uint8Array(buffer, offsetOf.call(value), sizeOf.call(value));
    let shared = false;
    if (sharedSizeOf !== null) { try { sharedSizeOf.call(buffer); shared = true; } catch { shared = false; } }
    return shared ? new Uint8Array(view) : view;
  } catch { return null; }
}
/**
 * The most nodes of a file that are read: its elements, attributes (a namespace declaration is one), texts and
 * processing instructions. The reader keeps each node in memory (some hundreds of bytes for an element), so the
 * count holds the memory of a read, whatever the file holds. An invoice of 10,000 lines has under 1,000,000 nodes.
 */
export const MAX_XML_NODES = 1_000_000;
/** The longest namespace name that is read, in characters. The names of EN 16931 syntaxes are under 150. */
export const MAX_NAMESPACE_NAME_CHARS = 2048;
/**
 * A namespace name that is read: a scheme and a colon at its start (a letter, then letters, digits, "+", "-", "."),
 * and no white space or control character. The canonical form has no form for a relative name, so another reader
 * refuses the document; this one does too.
 */
const NAMESPACE_NAME = /^[A-Za-z][A-Za-z0-9+.-]*:[^\s\u0000-\u001f\u007f-\u009f]*$/;
const NO_NAMESPACE_NAME = 'a namespace name that is no absolute URI (a scheme and a colon at its start, no white space, no control character)';
/**
 * An XML declaration ends inside this many bytes of the file, or the file is not read. The encoding that the
 * declaration names is found by reading the declaration whole: a reader that looks at its first bytes only reads
 * another text than one that reads all of it.
 */
const MAX_DECLARATION_BYTES = 1024;
/** An XML declaration in its form: the version 1.0, then the encoding and `standalone` where they are there. */
const XML_DECLARATION = /^<\?xml[ \t\r\n]+version[ \t\r\n]*=[ \t\r\n]*(?:"1\.0"|'1\.0')(?:[ \t\r\n]+encoding[ \t\r\n]*=[ \t\r\n]*(?:"([A-Za-z][A-Za-z0-9._-]*)"|'([A-Za-z][A-Za-z0-9._-]*)'))?(?:[ \t\r\n]+standalone[ \t\r\n]*=[ \t\r\n]*(?:"(?:yes|no)"|'(?:yes|no)'))?[ \t\r\n]*\?>$/;
const NOT_A_DECLARATION = 'an XML declaration that is not in its form (the version 1.0, then the encoding, then standalone)';
/** The longest reason that the reader gives, in characters: a reason may quote a name of the file, never the file. */
const MAX_WHY_CHARS = 300;

/** The e-invoice syntaxes of EN 16931-3 a receipt names (`einvoices[].syntax`), by the root element that has them. */
export const EINVOICE_SYNTAXES = Object.freeze(Object.fromEntries(Object.entries({
  'ubl-2.1': [
    ['urn:oasis:names:specification:ubl:schema:xsd:Invoice-2', 'Invoice'],
    ['urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2', 'CreditNote'],
  ],
  'cii-d16b': [['urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100', 'CrossIndustryInvoice']],
}).map(([k, roots]) => [k, Object.freeze(roots.map((r) => Object.freeze(r)))])));

const SBDH_NS = 'http://www.unece.org/cefact/namespaces/StandardBusinessDocumentHeader';
const CBC_NS = 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2';
const RSM_NS = 'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100';
const RAM_NS = 'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100';

class XmlError extends Error {}
const clipped = (why) => {
  if (why.length <= MAX_WHY_CHARS) return why;
  // Never half of a character: a character past U+FFFF is two units of a text, and a cut after its first unit is one
  // unit sooner.
  const end = (why.charCodeAt(MAX_WHY_CHARS - 1) & 0xfc00) === 0xd800 ? MAX_WHY_CHARS - 1 : MAX_WHY_CHARS;
  return `${why.slice(0, end)}...`;
};
const fail = (why) => { throw new XmlError(clipped(why)); };

const NAME = /^[A-Za-z_À-ÖØ-öø-˿Ͱ-ͽͿ-῿‌‍⁰-↏Ⰰ-⿯、-퟿豈-﷏ﷰ-�][-.0-9A-Za-z_·À-ÖØ-öø-ͽͿ-῿‌‍‿⁀⁰-↏Ⰰ-⿯、-퟿豈-﷏ﷰ-�]*$/;
const PREDEFINED = { lt: '<', gt: '>', amp: '&', apos: '\'', quot: '"' };
const isSpace = (c) => c === ' ' || c === '\t' || c === '\n';

/** A character XML 1.0 allows (production [2]). */
function allowedChar(cp) {
  return cp === 0x9 || cp === 0xa || cp === 0xd || (cp >= 0x20 && cp <= 0xd7ff) || (cp >= 0xe000 && cp <= 0xfffd) || (cp >= 0x10000 && cp <= 0x10ffff);
}

function checkChars(s) {
  for (const ch of s) if (!allowedChar(ch.codePointAt(0))) fail(`a character XML does not allow (U+${ch.codePointAt(0).toString(16).toUpperCase()})`);
}

/** `&...;` at s[i] → [the text it stands for, the index after it]. */
function reference(s, i) {
  const end = s.indexOf(';', i);
  if (end < 0 || end - i > 12) fail('a "&" that starts no reference');
  const body = s.slice(i + 1, end);
  let cp;
  if (/^#x[0-9A-Fa-f]+$/.test(body)) cp = parseInt(body.slice(2), 16);
  else if (/^#[0-9]+$/.test(body)) cp = parseInt(body.slice(1), 10);
  else if (Object.hasOwn(PREDEFINED, body)) return [PREDEFINED[body], end + 1];
  else fail(`the entity &${body}; (only the five predefined ones and character references are read)`);
  if (!allowedChar(cp)) fail(`a character reference to a character XML does not allow (&${body};)`);
  return [String.fromCodePoint(cp), end + 1];
}

/** Character data or an attribute value with its references read. In an attribute value a literal tab or line feed is a space (XML 1.0 clause 3.3.3; with no DTD every attribute is CDATA). */
function unescape(raw, inAttribute) {
  // The text between two references is taken as one run: the work and the memory are those of the text, not of
  // each of its characters. A tab or a line feed that is written as itself becomes a space; one that a reference
  // names stays. The runs and the references are read in their order, so the first fault of a value is the one that
  // is told.
  const run = (text) => {
    if (text.includes('<')) fail('a "<" inside text or an attribute value');
    return inAttribute ? text.replace(/[\t\n]/g, ' ') : text;
  };
  let at = raw.indexOf('&');
  if (at < 0) return run(raw);
  const parts = [];
  let from = 0;
  for (; at >= 0; at = raw.indexOf('&', from)) {
    parts.push(run(raw.slice(from, at)));
    const [text, next] = reference(raw, at);
    parts.push(text);
    from = next;
  }
  parts.push(run(raw.slice(from)));
  return parts.join('');
}

function splitName(qname) {
  const parts = qname.split(':');
  if (parts.length > 2 || parts.some((p) => p === '' || !NAME.test(p))) fail(`not a namespace-well-formed name: ${qname}`);
  return parts.length === 2 ? [parts[0], parts[1]] : ['', parts[0]];
}

/**
 * Reads the text of an XML file into its element tree. Comments are dropped (the canonical form is without
 * comments), and so is everything outside the root element. A node: { prefix, local, uri, qname, attrs, children }
 * with children elements, `{ text }` and `{ pi: [target, data] }`. An element and each attribute hold the namespace
 * that their prefix names (`uri`): the reader keeps ONE map of the prefixes in scope, changes it where an element
 * declares one and puts it back where that element ends. So its work does not grow with the declarations.
 */
export function parseXml(text) {
  let s = text.replace(/\r\n?/g, '\n');
  checkChars(s);
  let i = 0;
  const skipSpace = () => { while (i < s.length && isSpace(s[i])) i += 1; };
  const startsWith = (t) => s.startsWith(t, i);
  // Each node that the reader keeps is counted: an element, an attribute, a text, a processing instruction.
  let nodes = 0;
  const kept = () => { nodes += 1; if (nodes > MAX_XML_NODES) fail(`more than ${MAX_XML_NODES} nodes (elements, attributes, texts, processing instructions)`); };
  // A comment's opener is tested as "<" then "!--": the landing page inlines this file in a script element, where HTML
  // does not allow the opener's four characters together (a bundler folds any spelling of them back into one string).
  const atComment = () => s[i] === '<' && s.startsWith('!--', i + 1);
  /** Past the comment at i. Two hyphens are the end of a comment: the first two after its opener, or the text is no XML. */
  const comment = () => {
    const e = s.indexOf('--', i + 4);
    if (e < 0) fail('a comment that does not end');
    if (s[e + 2] !== '>') fail('two hyphens inside a comment');
    i = e + 3;
  };

  if (startsWith('<?xml') && (isSpace(s[i + 5]) || s[i + 5] === '?')) {
    const end = s.indexOf('?>', i);
    if (end < 0) fail('the XML declaration does not end');
    const decl = s.slice(i + 5, end);
    const ver = /\bversion\s*=\s*(["'])([^"']*)\1/.exec(decl);
    if (!ver || ver[2] !== '1.0') fail('an XML version other than 1.0');
    if (!XML_DECLARATION.test(s.slice(i, end + 2))) fail(NOT_A_DECLARATION);
    i = end + 2;
  }

  const misc = () => {
    for (;;) {
      skipSpace();
      if (atComment()) { comment(); continue; }
      if (startsWith('<!DOCTYPE') || startsWith('<!doctype')) fail('a DOCTYPE (an e-invoice has none)');
      // A processing instruction outside the root element is read as one inside it, and then dropped: its target is a
      // name, and never `xml` (the XML declaration is at the start of the text only).
      if (startsWith('<?')) { pi(); continue; }
      return;
    }
  };

  const pi = () => {
    const e = s.indexOf('?>', i + 2);
    if (e < 0) fail('a processing instruction that does not end');
    const body = s.slice(i + 2, e);
    i = e + 2;
    const m = /^([^\s?]+)([\s\S]*)$/.exec(body);
    if (!m || !NAME.test(m[1]) || m[1].toLowerCase() === 'xml' || m[1].includes(':')) fail('a processing instruction without a valid target');
    if (m[2] !== '' && !isSpace(m[2][0])) fail('a processing instruction without a space after its target');
    return { pi: [m[1], m[2].replace(/^[ \t\n]+/, '')] };
  };

  /** The start tag at i → { qname, rawAttrs, empty }. */
  const startTag = () => {
    kept();
    i += 1;
    const nm = /^[^\s/>]+/.exec(s.slice(i, i + 1024));
    if (!nm) fail('a "<" that starts no element');
    const qname = nm[0];
    i += qname.length;
    const rawAttrs = [];
    for (;;) {
      const before = i;
      skipSpace();
      if (startsWith('/>')) { i += 2; return { qname, rawAttrs, empty: true }; }
      if (startsWith('>')) { i += 1; return { qname, rawAttrs, empty: false }; }
      if (i === before) fail(`no space before an attribute of ${qname}`);
      const an = /^[^\s=/>]+/.exec(s.slice(i, i + 1024));
      if (!an) fail(`an attribute of ${qname} without a name`);
      i += an[0].length;
      skipSpace();
      if (s[i] !== '=') fail(`the attribute ${an[0]} without "="`);
      i += 1;
      skipSpace();
      const q = s[i];
      if (q !== '"' && q !== '\'') fail(`the attribute ${an[0]} without quotes`);
      const end = s.indexOf(q, i + 1);
      if (end < 0) fail(`the attribute ${an[0]} does not end`);
      kept();
      rawAttrs.push([an[0], unescape(s.slice(i + 1, end), true)]);
      i = end + 1;
    }
  };

  // The prefixes in scope where the reader is, and for each open element what it changed (to put it back).
  const ns = new Map([['xml', XML_NS]]);
  const declare = (undo, prefix, value) => {
    if (value.length > MAX_NAMESPACE_NAME_CHARS) fail(`a namespace name of more than ${MAX_NAMESPACE_NAME_CHARS} characters`);
    // The empty name takes the default namespace away: it stays.
    if (value !== '' && !NAMESPACE_NAME.test(value)) fail(NO_NAMESPACE_NAME);
    undo.push([prefix, ns.get(prefix)]);
    ns.set(prefix, value);
  };
  const putBack = (undo) => { for (let k = undo.length - 1; k >= 0; k -= 1) { if (undo[k][1] === undefined) ns.delete(undo[k][0]); else ns.set(undo[k][0], undo[k][1]); } };
  // A number for each namespace name of the file: two attributes of one element are the same by that number and
  // their local name, so no long name is kept once more for each attribute.
  const numbers = new Map();
  const numberOf = (uri) => { if (!numbers.has(uri)) numbers.set(uri, numbers.size); return numbers.get(uri); };

  /** The element from its start tag: names resolved against the namespaces in scope. `undo` gets what it declares. */
  const open = (tag, undo) => {
    const seen = new Set();
    const plain = [];
    for (const [name, value] of tag.rawAttrs) {
      if (seen.has(name)) fail(`the attribute ${name} twice on ${tag.qname}`);
      seen.add(name);
      if (name === 'xmlns') {
        if (value === XML_NS || value === XMLNS_NS) fail('the default namespace bound to a reserved name');
        declare(undo, '', value);
      } else if (name.startsWith('xmlns:')) {
        const p = name.slice(6);
        if (!NAME.test(p) || p.includes(':')) fail(`a namespace prefix that is not a name: ${p}`);
        if (p === 'xmlns') fail('the prefix xmlns declared');
        if (value === '') fail(`the prefix ${p} undeclared (XML 1.1 only)`);
        if ((p === 'xml') !== (value === XML_NS)) fail('the prefix xml bound wrongly');
        if (value === XMLNS_NS) fail('a prefix bound to the xmlns namespace');
        declare(undo, p, value);
      } else plain.push([name, value]);
    }
    const [prefix, local] = splitName(tag.qname);
    const uri = prefix === '' ? (ns.get('') ?? '') : prefix === 'xml' ? XML_NS : ns.get(prefix);
    if (uri === undefined) fail(`the prefix ${prefix} is not declared`);
    const attrs = [];
    const expanded = new Set();
    for (const [name, value] of plain) {
      const [ap, al] = splitName(name);
      const auri = ap === '' ? '' : ap === 'xml' ? XML_NS : ns.get(ap);
      if (auri === undefined) fail(`the prefix ${ap} is not declared`);
      const key = `${numberOf(auri)} ${al}`;
      if (expanded.has(key)) fail(`two attributes named {${auri}}${al} on ${tag.qname}`);
      expanded.add(key);
      attrs.push({ prefix: ap, local: al, uri: auri, qname: name, value });
    }
    return { prefix, local, uri, qname: tag.qname, attrs, children: [] };
  };

  misc();
  if (s[i] !== '<' || startsWith('</') || startsWith('<!')) fail('no root element');
  const rootTag = startTag();
  const rootUndo = [];
  const root = open(rootTag, rootUndo);
  const stack = rootTag.empty ? [] : [root];
  // For each open element, what it declared.
  const undos = rootTag.empty ? [] : [rootUndo];
  while (stack.length) {
    if (stack.length > MAX_DEPTH) fail(`more than ${MAX_DEPTH} levels of elements`);
    const top = stack[stack.length - 1];
    if (i >= s.length) fail(`the element ${top.qname} does not end`);
    if (startsWith('</')) {
      const end = s.indexOf('>', i);
      if (end < 0) fail(`the end tag of ${top.qname} does not end`);
      // The name, without the white space after it: found from the end, one look at each character.
      let nameEnd = end;
      while (nameEnd > i + 2 && isSpace(s[nameEnd - 1])) nameEnd -= 1;
      const name = s.slice(i + 2, nameEnd);
      if (name !== top.qname) fail(`the end tag ${name} where ${top.qname} ends`);
      i = end + 1;
      stack.pop();
      putBack(undos.pop());
    } else if (atComment()) {
      comment();
    } else if (startsWith('<![CDATA[')) {
      const e = s.indexOf(']]>', i + 9);
      if (e < 0) fail('a CDATA section that does not end');
      kept();
      top.children.push({ text: s.slice(i + 9, e) });
      i = e + 3;
    } else if (startsWith('<?')) {
      kept();
      top.children.push(pi());
    } else if (startsWith('<!')) {
      fail('a declaration inside the document');
    } else if (s[i] === '<') {
      const tag = startTag();
      const undo = [];
      const el = open(tag, undo);
      top.children.push(el);
      if (tag.empty) putBack(undo); else { stack.push(el); undos.push(undo); }
    } else {
      const next = s.indexOf('<', i);
      const raw = s.slice(i, next < 0 ? s.length : next);
      if (raw.includes(']]>')) fail('"]]>" in text');
      kept();
      top.children.push({ text: unescape(raw, false) });
      i = next < 0 ? s.length : next;
    }
  }
  misc();
  if (i < s.length) fail('content after the root element');
  return root;
}

/** Unicode code point order (XML C14N clause 2.2: attributes and namespaces sort by code point, not by UTF-16 unit). */
function byCodePoint(a, b) {
  // With no copy of the two texts: the place where they first differ, then the code points there. A character past
  // U+FFFF is two units of a text in memory (a pair). Where two texts differ in the first unit of a pair, the code
  // point is read whole; where they differ in its second unit, the order of the units is that of the code points.
  // (A text of the reader holds no half of a pair alone: checkChars.)
  if (a === b) return 0;
  const n = Math.min(a.length, b.length);
  let k = 0;
  while (k < n && a.charCodeAt(k) === b.charCodeAt(k)) k += 1;
  if (k === n) return a.length - b.length;
  return a.codePointAt(k) - b.codePointAt(k);
}

const escText = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\r/g, '&#xD;');
const escAttr = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  .replace(/\t/g, '&#x9;').replace(/\n/g, '&#xA;').replace(/\r/g, '&#xD;');

/**
 * The element and its descendants as Exclusive XML Canonicalization writes them, without comments and with no
 * InclusiveNamespaces PrefixList. A namespace is written on an element only where it is visibly used (the element's
 * own prefix, or an attribute's) and not already written with the same value on an output ancestor; `xmlns=""` only
 * where an element in no namespace sits under an output ancestor that wrote a default namespace.
 */
export function exclusiveCanonical(apex, most = MAX_CANONICAL_CHARS) {
  // The bound of this call: `most` when it is a number under the bound of every call, else that bound.
  const bound = typeof most === 'number' && most < MAX_CANONICAL_CHARS ? most : MAX_CANONICAL_CHARS;
  // The place of each namespace name among the names of this tree's attributes, by code point. It is found once, at
  // the first element with two attributes: so a long name is not compared again for each pair of attributes.
  let places = null;
  const placeOf = (uri) => {
    if (places === null) {
      const names = new Set();
      const todo = [apex];
      while (todo.length) {
        const el = todo.pop();
        for (const a of el.attrs) names.add(a.uri);
        for (const c of el.children) if (c.local !== undefined) todo.push(c);
      }
      places = new Map([...names].sort(byCodePoint).map((name, place) => [name, place]));
    }
    return places.get(uri);
  };
  const out = [];
  let length = 0;
  const write = (text) => {
    length += text.length;
    if (length > bound) fail(`the canonical form of the business document is longer than ${bound} characters`);
    out.push(text);
  };
  // The namespaces that the output elements above the one in work wrote: ONE map, changed where an element writes a
  // declaration and put back where that element ends.
  const written = new Map();
  const work = [{ el: apex }];
  while (work.length) {
    const item = work.pop();
    if (typeof item === 'string') { write(item); continue; }
    if (item.end !== undefined) {
      write(item.end);
      for (let k = item.undo.length - 1; k >= 0; k -= 1) { if (item.undo[k][1] === undefined) written.delete(item.undo[k][0]); else written.set(item.undo[k][0], item.undo[k][1]); }
      continue;
    }
    const { el } = item;
    // The prefixes that the element visibly uses, each with the namespace that it names there.
    const used = new Map([[el.prefix, el.uri]]);
    for (const a of el.attrs) if (a.prefix !== '') used.set(a.prefix, a.uri);
    const decls = [];
    const undo = [];
    for (const [p, uri] of used) {
      if (p === 'xml') continue;
      if ((written.get(p) ?? '') === uri) continue;
      decls.push([p, uri]);
      undo.push([p, written.get(p)]);
      written.set(p, uri);
    }
    decls.sort((a, b) => byCodePoint(a[0], b[0]));
    // The attributes by their namespace name, then by their local name. The place of a name is looked up once for
    // each attribute.
    const attrs = el.attrs.length < 2 ? el.attrs : el.attrs.map((a) => [placeOf(a.uri), a]).sort((x, y) => x[0] - y[0] || byCodePoint(x[1].local, y[1].local)).map((x) => x[1]);
    let tag = `<${el.qname}`;
    for (const [p, uri] of decls) tag += p === '' ? ` xmlns="${escAttr(uri)}"` : ` xmlns:${p}="${escAttr(uri)}"`;
    for (const a of attrs) tag += ` ${a.qname}="${escAttr(a.value)}"`;
    write(`${tag}>`);
    work.push({ end: `</${el.qname}>`, undo });
    for (let k = el.children.length - 1; k >= 0; k -= 1) {
      const c = el.children[k];
      if (c.text !== undefined) work.push(escText(c.text));
      else if (c.pi) work.push(`<?${c.pi[0]}${c.pi[1] === '' ? '' : ` ${c.pi[1]}`}?>`);
      else work.push({ el: c });
    }
  }
  return out.join('');
}

const syntaxOf = (el) => Object.keys(EINVOICE_SYNTAXES).find((k) => EINVOICE_SYNTAXES[k].some(([u, l]) => el.uri === u && el.local === l)) ?? null;
const childrenNamed = (el, uri, local) => el.children.filter((c) => c.local === local && c.uri === uri);
const textOf = (el) => el.children.map((c) => (c.text !== undefined ? c.text : c.local !== undefined ? textOf(c) : '')).join('');
const isXmlSpace = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r';
/** The text of an element without the white space around it: found from the two ends, one look at each character. */
const trimmed = (el) => {
  if (!el) return null;
  const text = textOf(el);
  let from = 0;
  let to = text.length;
  while (from < to && isXmlSpace(text[from])) from += 1;
  while (to > from && isXmlSpace(text[to - 1])) to -= 1;
  return text.slice(from, to);
};

/** The specification identifier (BT-24) and the process (BT-23) of a business document, as EN 16931-3 binds them. */
function contextOf(doc, syntax) {
  if (syntax === 'ubl-2.1') {
    return { specification: trimmed(childrenNamed(doc, CBC_NS, 'CustomizationID')[0]), process: trimmed(childrenNamed(doc, CBC_NS, 'ProfileID')[0]) };
  }
  const ctx = childrenNamed(doc, RSM_NS, 'ExchangedDocumentContext')[0];
  const idIn = (name) => {
    const p = ctx ? childrenNamed(ctx, RAM_NS, name)[0] : undefined;
    return p ? trimmed(childrenNamed(p, RAM_NS, 'ID')[0]) : null;
  };
  return { specification: idIn('GuidelineSpecifiedDocumentContextParameter'), process: idIn('BusinessProcessSpecifiedDocumentContextParameter') };
}

/** The encodings `decodeXml` reads, by the name an XML declaration gives them (upper case). */
const ENCODINGS = Object.freeze({ 'UTF-8': 'utf-8', 'ISO-8859-1': 'latin1', ISO_8859_1: 'latin1', 'LATIN-1': 'latin1', LATIN1: 'latin1', 'US-ASCII': 'ascii', ASCII: 'ascii' });

/**
 * The text of an XML file, by the encoding its XML declaration names (XML 1.0 Appendix F): UTF-8 when it names none
 * or starts with the UTF-8 byte order mark; ISO-8859-1 byte for byte (never windows-1252, which a browser's decoder
 * reads for that name); US-ASCII. Anything else is refused.
 */
export function decodeXml(bytes) {
  const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
  // The XML declaration, whole: from the start of the file to its "?>". The encoding is the one that it names.
  let head = '';
  for (let k = bom ? 3 : 0; k < Math.min(bytes.length, MAX_DECLARATION_BYTES); k += 1) head += String.fromCharCode(bytes[k]);
  let encoding = null;
  if (/^<\?xml[ \t\r\n?]/.test(head)) {
    const end = head.indexOf('?>');
    if (end < 0) fail(`an XML declaration that does not end in the first ${MAX_DECLARATION_BYTES} bytes of the file`);
    // The declaration is read by its form, or the file is not read: a name that only looks like the encoding (inside
    // another value, after a part that is no part of a declaration) is never taken for it.
    const declaration = XML_DECLARATION.exec(head.slice(0, end + 2));
    if (!declaration) fail(NOT_A_DECLARATION);
    encoding = declaration[1] ?? declaration[2] ?? null;
  }
  const kind = ENCODINGS[encoding === null ? 'UTF-8' : encoding.toUpperCase()];
  if (!kind || (bom && kind !== 'utf-8')) fail(`the encoding ${encoding} (UTF-8, ISO-8859-1 and US-ASCII are read)`);
  if (kind === 'utf-8') {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { fail('bytes that are not UTF-8'); }
  }
  // One character for each byte, some thousands at a time: the memory is that of the text.
  const parts = [];
  for (let k = 0; k < bytes.length; k += 8192) {
    const some = bytes.subarray(k, k + 8192);
    if (kind === 'ascii' && some.some((b) => b > 0x7f)) fail('a byte that is not US-ASCII');
    parts.push(String.fromCharCode.apply(null, some));
  }
  return parts.join('');
}

/**
 * Reads an e-invoice file: its business document (the root, or the business document of a Peppol envelope: the one
 * element beside the StandardBusinessDocumentHeader), its syntax, BT-24 and BT-23, and the business document's
 * canonical bytes. `{ ok: false, why }` when the bytes are not an XML this reads (also: a file, a namespace name or a
 * canonical form past its bound), carry no EN 16931 invoice, or are an envelope with more than one business document.
 * It never throws. The hash is over `canonical`: whoever reads a field of the
 * invoice after the check reads it there, or in that one element, never in another part of the file.
 */
export function readEinvoice(given) {
  try {
    // The caller's value as plain bytes: read by their true length, whatever the value says of itself.
    const bytes = fileBytesOf(given);
    if (bytes === null) return { ok: false, why: 'the file in hand is no bytes (a Uint8Array)' };
    if (bytes.length > MAX_EINVOICE_BYTES) return { ok: false, why: `a file of more than ${MAX_EINVOICE_BYTES} bytes is not read as an e-invoice` };
    const root = parseXml(decodeXml(bytes));
    let doc = root;
    if (root.uri === SBDH_NS && root.local === 'StandardBusinessDocument') {
      const docs = root.children.filter((c) => c.local !== undefined && !(c.uri === SBDH_NS && c.local === 'StandardBusinessDocumentHeader'));
      if (docs.length === 0) return { ok: false, why: 'an envelope with no business document' };
      // One e-invoice has one hash, and the hash is over one element. An envelope with a second element beside its
      // header is two documents in one file: the receipt would name one, and another reader could read the other.
      if (docs.length > 1) return { ok: false, why: `an envelope with ${docs.length} business documents (a receipt names one e-invoice by one hash)` };
      [doc] = docs;
    }
    const syntax = syntaxOf(doc);
    if (!syntax) return { ok: false, why: clipped(`no EN 16931 invoice (the business document is {${doc.uri}}${doc.local})`) };
    return { ok: true, syntax, ...contextOf(doc, syntax), canonical: new TextEncoder().encode(exclusiveCanonical(doc, MAX_CANONICAL_PER_FILE_BYTE * bytes.length)) };
  } catch (e) {
    // Every fault is an answer. The reader's own word for a file that it refuses; one wording for any other fault (a
    // text that the engine cannot hold, a fault of this reader's own code): never the engine's words.
    return { ok: false, why: e instanceof XmlError ? e.message : 'the file cannot be read as an e-invoice' };
  }
}
