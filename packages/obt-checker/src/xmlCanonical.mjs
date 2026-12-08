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
 * well formed, at most MAX_DEPTH levels.
 *
 * Held to two other implementations of the same algorithm (libxml2's `xmllint --exc-c14n` and xml-crypto's
 * ExclusiveCanonicalization), whose answers fixtures/xml/expected.json records: test/xmlCanonical.test.ts.
 */

const XML_NS = 'http://www.w3.org/XML/1998/namespace';
const XMLNS_NS = 'http://www.w3.org/2000/xmlns/';
const MAX_DEPTH = 256;

/** The e-invoice syntaxes of EN 16931-3 a receipt names (`einvoices[].syntax`), by the root element that has them. */
export const EINVOICE_SYNTAXES = Object.freeze({
  'ubl-2.1': [
    ['urn:oasis:names:specification:ubl:schema:xsd:Invoice-2', 'Invoice'],
    ['urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2', 'CreditNote'],
  ],
  'cii-d16b': [['urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100', 'CrossIndustryInvoice']],
});

const SBDH_NS = 'http://www.unece.org/cefact/namespaces/StandardBusinessDocumentHeader';
const CBC_NS = 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2';
const RSM_NS = 'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100';
const RAM_NS = 'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100';

class XmlError extends Error {}
const fail = (why) => { throw new XmlError(why); };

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
  let out = '';
  for (let i = 0; i < raw.length;) {
    const c = raw[i];
    if (c === '&') { const [t, next] = reference(raw, i); out += t; i = next; continue; }
    if (c === '<') fail('a "<" inside text or an attribute value');
    out += inAttribute && (c === '\t' || c === '\n') ? ' ' : c;
    i += 1;
  }
  return out;
}

function splitName(qname) {
  const parts = qname.split(':');
  if (parts.length > 2 || parts.some((p) => p === '' || !NAME.test(p))) fail(`not a namespace-well-formed name: ${qname}`);
  return parts.length === 2 ? [parts[0], parts[1]] : ['', parts[0]];
}

/**
 * Reads the text of an XML file into its element tree. Comments are dropped (the canonical form is without
 * comments), and so is everything outside the root element. A node: { prefix, local, uri, qname, attrs, ns, children }
 * with children elements, `{ text }` and `{ pi: [target, data] }`.
 */
export function parseXml(text) {
  let s = text.replace(/\r\n?/g, '\n');
  checkChars(s);
  let i = 0;
  const skipSpace = () => { while (i < s.length && isSpace(s[i])) i += 1; };
  const startsWith = (t) => s.startsWith(t, i);
  // A comment's opener is tested as "<" then "!--": the landing page inlines this file in a script element, where HTML
  // does not allow the opener's four characters together (a bundler folds any spelling of them back into one string).
  const atComment = () => s[i] === '<' && s.startsWith('!--', i + 1);

  if (startsWith('<?xml') && (isSpace(s[i + 5]) || s[i + 5] === '?')) {
    const end = s.indexOf('?>', i);
    if (end < 0) fail('the XML declaration does not end');
    const decl = s.slice(i + 5, end);
    const ver = /\bversion\s*=\s*(["'])([^"']*)\1/.exec(decl);
    if (!ver || ver[2] !== '1.0') fail('an XML version other than 1.0');
    i = end + 2;
  }

  const misc = () => {
    for (;;) {
      skipSpace();
      if (atComment()) { const e = s.indexOf('-->', i + 4); if (e < 0) fail('a comment that does not end'); i = e + 3; continue; }
      if (startsWith('<!DOCTYPE') || startsWith('<!doctype')) fail('a DOCTYPE (an e-invoice has none)');
      if (startsWith('<?')) { const e = s.indexOf('?>', i + 2); if (e < 0) fail('a processing instruction that does not end'); i = e + 2; continue; }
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
      rawAttrs.push([an[0], unescape(s.slice(i + 1, end), true)]);
      i = end + 1;
    }
  };

  /** The element from its start tag: names resolved against its parent's namespaces. */
  const open = (tag, parentNs) => {
    const ns = new Map(parentNs);
    const seen = new Set();
    const plain = [];
    for (const [name, value] of tag.rawAttrs) {
      if (seen.has(name)) fail(`the attribute ${name} twice on ${tag.qname}`);
      seen.add(name);
      if (name === 'xmlns') {
        if (value === XML_NS || value === XMLNS_NS) fail('the default namespace bound to a reserved name');
        ns.set('', value);
      } else if (name.startsWith('xmlns:')) {
        const p = name.slice(6);
        if (!NAME.test(p) || p.includes(':')) fail(`a namespace prefix that is not a name: ${p}`);
        if (p === 'xmlns') fail('the prefix xmlns declared');
        if (value === '') fail(`the prefix ${p} undeclared (XML 1.1 only)`);
        if ((p === 'xml') !== (value === XML_NS)) fail('the prefix xml bound wrongly');
        if (value === XMLNS_NS) fail('a prefix bound to the xmlns namespace');
        ns.set(p, value);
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
      const key = `${auri} ${al}`;
      if (expanded.has(key)) fail(`two attributes named {${auri}}${al} on ${tag.qname}`);
      expanded.add(key);
      attrs.push({ prefix: ap, local: al, uri: auri, qname: name, value });
    }
    return { prefix, local, uri, qname: tag.qname, attrs, ns, children: [] };
  };

  misc();
  if (s[i] !== '<' || startsWith('</') || startsWith('<!')) fail('no root element');
  const rootTag = startTag();
  const root = open(rootTag, new Map([['xml', XML_NS]]));
  const stack = rootTag.empty ? [] : [root];
  while (stack.length) {
    if (stack.length > MAX_DEPTH) fail(`more than ${MAX_DEPTH} levels of elements`);
    const top = stack[stack.length - 1];
    if (i >= s.length) fail(`the element ${top.qname} does not end`);
    if (startsWith('</')) {
      const end = s.indexOf('>', i);
      if (end < 0) fail(`the end tag of ${top.qname} does not end`);
      const name = s.slice(i + 2, end).replace(/[ \t\n]+$/, '');
      if (name !== top.qname) fail(`the end tag ${name} where ${top.qname} ends`);
      i = end + 1;
      stack.pop();
    } else if (atComment()) {
      const e = s.indexOf('-->', i + 4);
      if (e < 0) fail('a comment that does not end');
      i = e + 3;
    } else if (startsWith('<![CDATA[')) {
      const e = s.indexOf(']]>', i + 9);
      if (e < 0) fail('a CDATA section that does not end');
      top.children.push({ text: s.slice(i + 9, e) });
      i = e + 3;
    } else if (startsWith('<?')) {
      top.children.push(pi());
    } else if (startsWith('<!')) {
      fail('a declaration inside the document');
    } else if (s[i] === '<') {
      const tag = startTag();
      const el = open(tag, top.ns);
      top.children.push(el);
      if (!tag.empty) stack.push(el);
    } else {
      const next = s.indexOf('<', i);
      const raw = s.slice(i, next < 0 ? s.length : next);
      if (raw.includes(']]>')) fail('"]]>" in text');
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
  const x = [...a];
  const y = [...b];
  for (let k = 0; k < Math.min(x.length, y.length); k += 1) {
    const d = x[k].codePointAt(0) - y[k].codePointAt(0);
    if (d !== 0) return d;
  }
  return x.length - y.length;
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
export function exclusiveCanonical(apex) {
  const out = [];
  const work = [{ el: apex, written: new Map() }];
  while (work.length) {
    const item = work.pop();
    if (typeof item === 'string') { out.push(item); continue; }
    const { el, written } = item;
    const used = new Set([el.prefix]);
    for (const a of el.attrs) if (a.prefix !== '') used.add(a.prefix);
    const decls = [];
    const inner = new Map(written);
    for (const p of used) {
      if (p === 'xml') continue;
      const uri = el.ns.get(p) ?? '';
      if ((written.get(p) ?? '') === uri) continue;
      decls.push([p, uri]);
      inner.set(p, uri);
    }
    decls.sort((a, b) => byCodePoint(a[0], b[0]));
    const attrs = [...el.attrs].sort((a, b) => byCodePoint(a.uri, b.uri) || byCodePoint(a.local, b.local));
    let tag = `<${el.qname}`;
    for (const [p, uri] of decls) tag += p === '' ? ` xmlns="${escAttr(uri)}"` : ` xmlns:${p}="${escAttr(uri)}"`;
    for (const a of attrs) tag += ` ${a.qname}="${escAttr(a.value)}"`;
    out.push(`${tag}>`);
    work.push(`</${el.qname}>`);
    for (let k = el.children.length - 1; k >= 0; k -= 1) {
      const c = el.children[k];
      if (c.text !== undefined) work.push(escText(c.text));
      else if (c.pi) work.push(`<?${c.pi[0]}${c.pi[1] === '' ? '' : ` ${c.pi[1]}`}?>`);
      else work.push({ el: c, written: inner });
    }
  }
  return out.join('');
}

const syntaxOf = (el) => Object.keys(EINVOICE_SYNTAXES).find((k) => EINVOICE_SYNTAXES[k].some(([u, l]) => el.uri === u && el.local === l)) ?? null;
const childrenNamed = (el, uri, local) => el.children.filter((c) => c.local === local && c.uri === uri);
const textOf = (el) => el.children.map((c) => (c.text !== undefined ? c.text : c.local !== undefined ? textOf(c) : '')).join('');
const trimmed = (el) => (el ? textOf(el).replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, '') : null);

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
  let head = '';
  for (let k = 0; k < Math.min(bytes.length, 256); k += 1) head += String.fromCharCode(bytes[k]);
  const decl = /^(?:\xEF\xBB\xBF)?<\?xml[ \t\r\n][^?]*?\bencoding[ \t\r\n]*=[ \t\r\n]*(["'])([A-Za-z0-9._-]+)\1/.exec(head);
  const name = decl ? decl[2].toUpperCase() : 'UTF-8';
  const kind = ENCODINGS[name];
  if (!kind || (bom && kind !== 'utf-8')) fail(`the encoding ${decl ? decl[2] : '?'} (UTF-8, ISO-8859-1 and US-ASCII are read)`);
  if (kind === 'utf-8') {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { fail('bytes that are not UTF-8'); }
  }
  let out = '';
  for (let k = 0; k < bytes.length; k += 1) {
    if (kind === 'ascii' && bytes[k] > 0x7f) fail('a byte that is not US-ASCII');
    out += String.fromCharCode(bytes[k]);
  }
  return out;
}

/**
 * Reads an e-invoice file: its business document (the root, or the business document of a Peppol envelope: the one
 * element beside the StandardBusinessDocumentHeader), its syntax, BT-24 and BT-23, and the business document's
 * canonical bytes. `{ ok: false, why }` when the bytes are not an XML this reads, carry no EN 16931 invoice, or are
 * an envelope with more than one business document. The hash is over `canonical`: whoever reads a field of the
 * invoice after the check reads it there, or in that one element, never in another part of the file.
 */
export function readEinvoice(bytes) {
  let root;
  try { root = parseXml(decodeXml(bytes)); } catch (e) {
    if (e instanceof XmlError) return { ok: false, why: e.message };
    throw e;
  }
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
  if (!syntax) return { ok: false, why: `no EN 16931 invoice (the business document is {${doc.uri}}${doc.local})` };
  return { ok: true, syntax, ...contextOf(doc, syntax), canonical: new TextEncoder().encode(exclusiveCanonical(doc)) };
}
