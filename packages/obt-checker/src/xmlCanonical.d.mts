/** An element of the tree `parseXml` reads. */
export interface XmlElement {
  prefix: string;
  local: string;
  uri: string;
  qname: string;
  attrs: Array<{ prefix: string; local: string; uri: string; qname: string; value: string }>;
  children: Array<XmlElement | { text: string } | { pi: [string, string] }>;
}
/** The syntaxes of EN 16931-3 a receipt names, each with the root elements (namespace, local name) that have it. */
export const EINVOICE_SYNTAXES: Readonly<Record<'ubl-2.1' | 'cii-d16b', ReadonlyArray<readonly [string, string]>>>;
/** The largest e-invoice file that `readEinvoice` reads, in bytes (32 MB): a larger one is `ok: false`. */
export const MAX_EINVOICE_BYTES: number;
/** The longest canonical form that is written, in characters (four times the largest file): a longer one is not written (`exclusiveCanonical` throws, `readEinvoice` answers `ok: false`). */
export const MAX_CANONICAL_CHARS: number;
/**
 * The canonical form of a file is at most this many characters for each byte of the file (16): `readEinvoice` answers
 * `ok: false` for a file that grows more. A real invoice grows two to three times.
 */
export const MAX_CANONICAL_PER_FILE_BYTE: number;
/**
 * A caller's file as plain bytes (a plain `Uint8Array` over the same memory; a copy for bytes in a SharedArrayBuffer),
 * or null for a value that is no `Uint8Array`. It asks the engine what the value is, never the value's own members.
 */
export function fileBytesOf(value: unknown): Uint8Array | null;
/**
 * The most nodes of a file that are read (1,000,000 elements, attributes, texts and processing instructions): a file
 * with more is not read. A read keeps each node in memory: about 430 MB of heap in the worst case.
 */
export const MAX_XML_NODES: number;
/** The longest namespace name that is read, in characters (2048): a file with a longer one is not read. */
export const MAX_NAMESPACE_NAME_CHARS: number;
/**
 * The text of an XML file by the encoding that its XML declaration names: UTF-8, ISO-8859-1 (byte for byte) or
 * US-ASCII; throws on any other, on a declaration that does not end in the first 1024 bytes of the file, and on one
 * that is not in its form (the version 1.0, then the encoding, then standalone).
 */
export function decodeXml(bytes: Uint8Array): string;
/**
 * Reads XML text (no DOCTYPE, XML 1.0 namespaces) into its root element; throws on anything else (also: two hyphens
 * inside a comment, a processing instruction with no name or with the name `xml`, an XML declaration that is not in
 * its form, a namespace name that is no absolute URI), and on a text past a bound (`MAX_XML_NODES`, `MAX_NAMESPACE_NAME_CHARS`).
 */
export function parseXml(text: string): XmlElement;
/**
 * The element and its descendants in Exclusive XML Canonicalization, without comments. It throws for a form of more
 * than `most` characters (at most, and by default, `MAX_CANONICAL_CHARS`).
 */
export function exclusiveCanonical(apex: XmlElement, most?: number): string;
/**
 * An e-invoice file: its business document's syntax, BT-24, BT-23 and canonical bytes (OBT-RCP-5.3-18, 5.3-19). An
 * envelope with more than one business document is not read: the hash is over one element, and it names one invoice.
 * It never throws: a file that it does not read, for any reason, is `ok: false` with the reason (at most 300
 * characters and three dots). So is what is no `Uint8Array`, and a file past a bound of this reader.
 */
export function readEinvoice(bytes: Uint8Array):
  | { ok: true; syntax: 'ubl-2.1' | 'cii-d16b'; specification: string | null; process: string | null; canonical: Uint8Array }
  | { ok: false; why: string };
