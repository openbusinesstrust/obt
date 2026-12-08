/** An element of the tree `parseXml` reads. */
export interface XmlElement {
  prefix: string;
  local: string;
  uri: string;
  qname: string;
  attrs: Array<{ prefix: string; local: string; uri: string; qname: string; value: string }>;
  ns: Map<string, string>;
  children: Array<XmlElement | { text: string } | { pi: [string, string] }>;
}
/** The syntaxes of EN 16931-3 a receipt names, each with the root elements (namespace, local name) that have it. */
export const EINVOICE_SYNTAXES: Readonly<Record<'ubl-2.1' | 'cii-d16b', ReadonlyArray<readonly [string, string]>>>;
/** The text of an XML file by the encoding it declares: UTF-8, ISO-8859-1 (byte for byte) or US-ASCII; throws on any other. */
export function decodeXml(bytes: Uint8Array): string;
/** Reads XML text (no DOCTYPE, XML 1.0 namespaces) into its root element; throws on anything else. */
export function parseXml(text: string): XmlElement;
/** The element and its descendants in Exclusive XML Canonicalization, without comments. */
export function exclusiveCanonical(apex: XmlElement): string;
/**
 * An e-invoice file: its business document's syntax, BT-24, BT-23 and canonical bytes (OBT-RCP-5.3-18, 5.3-19). An
 * envelope with more than one business document is not read: the hash is over one element, and it names one invoice.
 */
export function readEinvoice(bytes: Uint8Array):
  | { ok: true; syntax: 'ubl-2.1' | 'cii-d16b'; specification: string | null; process: string | null; canonical: Uint8Array }
  | { ok: false; why: string };
