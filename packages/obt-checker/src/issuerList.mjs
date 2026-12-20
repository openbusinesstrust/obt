// The OBT issuer list (OBT Part 5): who may issue Compliance Receipts and Business Keys. A list of trusted entities of
// ETSI TS 119 602 in its JSON binding, signed by the list operator with a compact JWS (JAdES baseline B, ETSI TS 119
// 182-1). This module reads one list, tells the status of a service at a time, and gives the trust anchors and their
// pins in the form that checkReceipt and checkKey take (Part 3 OBT-RCP-10-06).
//
// readIssuerList(jws, options):
//   anchor        the list operator's signing certificate that the checker holds (DER): its trust anchor for the
//                 list (5-01). It is the certificate itself, not an authority above it.
//   lastSequence  the LoTESequenceNumber of the newest list that this checker read before (5-03); left out for a first
//                 read.
//   lastIssued    the ListIssueDateTime of the newest list that this checker read before (a Date: the `issued` that
//                 this reader answered for it). A list dated before it is not read (5-03: the list operator does not
//                 date a list before the list before it). Left out, the date is not checked.
//   fetchedFrom   the address that the checker read the list from; the OBT host's address of version 0 when it is
//                 left out (Table 1). The list's DistributionPoints is that address: "A checker holds the list to the
//                 address it reads it from." After a change of operator it is the location that the old operator's
//                 last list named (8-02).
//   now           the time of the read (a Date); the clock when it is left out.
//   subtle        WebCrypto's SubtleCrypto; the platform's when it is left out.
// The order of the check (the order of ISSUER_LIST_CODES): the form of the JWS; its header (4-05: ES256, `iat`, and the signing certificate named by
// `x5c` or `x5t#S256`); the certificate named is the anchor, and the anchor is in its validity at `now` (5-01); the
// signature (5-01); only then the payload is read: its type (4-06) and its form (4-01 to 4-04, 8-02); the certificate
// against the scheme (4-05: its country and its organization); the sequence number, then the date against `lastIssued`
// (5-03); ListIssueDateTime and NextUpdate against the time of the read (5-02: a list issued more than 300 seconds
// after it, and a list that has expired, are not read). The 300 seconds are the allowance for clocks of every OBT
// rule on a time (IAT_TOLERANCE).
// Nothing of the payload is read before the signature holds: a text that the list operator did not sign costs one
// hash, and no answer depends on what it holds.
// The answer: { ok: true, code: 'ok', list, sequence, issued, nextUpdate, nextAnchor } or
// { ok: false, code, rule, detail }. `list` is the `LoTE` object, frozen. `issued` and `nextUpdate` are Dates.
// `nextAnchor` is null, or { certificate, location, operatorName } when the list hands over the next anchor (8-02):
// the caller stores it, and reads the next list with it.
//
// statusAt(service, t): 'granted', 'stopped', 'withdrawn' or null: the status of one service of a list at the time t
// (5-04).
// trustAnchorsAt(list, t, kind, now): for kind 'receipt' or 'key', the certificates of the services of that kind that
// are granted at t, each with the organizationIdentifiers that it vouches for (5-05); for 'key' also, for each
// certificate, the facts that each issuer's service names (Part 1 OBT-KEY-10-01). `now` is the current time (the clock
// when it is left out): a checker may keep a list until its NextUpdate (5-06), and after it the list gives no anchor,
// for any t (5-02: "no issuer is listed for it").
// standbyAt(list, kind, now): what a checker needs to read a status list that the OBT standby key signed (Part 3
// clause 9.6, Part 5 OBT-REG-5-07), in the form of the option `standby` of checkReceipt and checkKey: { certificate,
// stopped }. `certificate` is the standby key's certificate that the list names (Table 1, SchemeExtensions), or null.
// `stopped` holds, for each issuer that has no service of `kind` granted at `now` and a service of `kind` stopped at
// `now` whose status before the stop was granted: its organizationIdentifier, the time of the stop (`at`, a Date),
// and the certificate of the authority (`trustAnchor`), the seal policies (`policies`) and, for a key, the facts
// (`facts`) of that last granted status. After the list's NextUpdate it gives no certificate and no issuer (5-02).
// servicesOf(list, organizationIdentifier, now): each service of the issuer, of either kind, whatever its status at
// `now`: its kind, its authority and the start of each `withdrawn` status that the list states (the OBT host's reading
// of an upload's signer, Part 3 OBT-RCP-9.5-02, Part 5 OBT-REG-6-04).
// nextUpdateOf(list): the list's NextUpdate, after which it gives nothing (5-02, 5-06).
// listIssueDateTimeOf(list): the list's ListIssueDateTime. A status that the list does not state starts at the
// ListIssueDateTime of a later list (6-03, Table 3), never before this one (5-03), so the OBT host reads with it which
// lists it keeps.
// statedStopsOf(list, organizationIdentifier, kind): the start of each `stopped` status of the issuer's services of
// `kind` that the list states (its current status and its ServiceHistory), whatever the time and whatever its other
// services: the stops whose last list the OBT host keeps (Part 3 OBT-RCP-9.6-05).
// All of them take only what readIssuerList gave: a list that was not checked gives no anchor.
import { parseCertificate, issuedBy, sameBytes, noCertificate, base64Bytes, toBase64 } from './x509.mjs';
import { parseIJson } from './iJson.mjs';
import { nowOf, b64urlToBytes, IAT_TOLERANCE } from './basics.mjs';
import { subtleOf } from './webCrypto.mjs';

const NS = 'https://openbusinesstrust.eu/ns/lote/v0/';
/** Table 1: the LoTEType of the OBT issuer list (4-06). */
export const ISSUER_LIST_TYPE = `${NS}IssuersList`;
/** Table 3: the two kinds of service, by the name that trustAnchorsAt takes. */
export const ISSUER_LIST_SERVICE_TYPES = Object.freeze({ receipt: `${NS}SvcType/Receipt/Issuance`, key: `${NS}SvcType/BusinessKey/Issuance` });
/** Table 3: `stopped` is the end of a service in order (6-03: its last statuses stand, Part 3 clause 9.6); `withdrawn` the end at once. */
const STATUS_WORDS = Object.freeze({ [`${NS}SvcStatus/granted`]: 'granted', [`${NS}SvcStatus/stopped`]: 'stopped', [`${NS}SvcStatus/withdrawn`]: 'withdrawn' });
const STATUS_DETERMINATION = `${ISSUER_LIST_TYPE}/StatusDetn`;
const SCHEME_RULES = `${ISSUER_LIST_TYPE}/schemerules`;
/** Table 1: where the list is read in version 0: the OBT host. */
export const ISSUER_LIST_ADDRESS = 'https://openbusinesstrust.eu/lists/issuers.jws';
/** 7-01: the folder of every list issued before; SchemeInformationURI (b). */
const ARCHIVE_FOLDER = 'https://openbusinesstrust.eu/lists/archive/';
const NEXT_UPDATE_DAYS = 31;
const HISTORY_PERIOD = 65535;
const LIST_MIME = 'application/jose';
/**
 * The facts and identifiers that a Business Key service may name in `OBTFacts` (Table 3): the first column of Part 1
 * Annex A.3. The key rules hold the same names (packages/receipt-rules, KEY_FACT_PROFILES); a test holds the two equal.
 */
export const ISSUER_LIST_FACTS = Object.freeze([
  'business.country', 'business.tax_id', 'business.name', 'business.legal_form', 'business.vat_id', 'business.euid', 'business.lei',
  'facts.vat_number_valid', 'facts.vat_scheme', 'facts.activity_registered_at_least_years', 'facts.holder_identity_assurance',
  'facts.tax_portal_access_proven', 'facts.invoiced_net_at_least_eur', 'facts.volume_period',
]);
/**
 * Each code with the requirement of Part 5 that it comes from; `ok` has none. The codes are IN THE ORDER OF THE READ:
 * the reader answers the first one that it finds (Part 6 clause 5.5 has the same table, in the same order; a test
 * holds the two equal). A `bad_list` answer names the row of the table that it found broken: one of
 * ISSUER_LIST_BAD_LIST_ROWS.
 */
export const ISSUER_LIST_CODES = Object.freeze({
  ok: null,
  not_compact: '4-05', bad_base64url: '4-05', bad_header: '4-05',
  wrong_signer: '5-01', signer_expired: '5-01', bad_signature: '5-01',
  not_json: '4-01', not_the_list: '4-06', bad_list: '4-01', signer_not_operator: '4-05', rolled_back: '5-03', not_yet_issued: '5-02', expired: '5-02',
});
/** The rows that a `bad_list` answer names: the list itself (4-01), Tables 1 to 3 (4-02 to 4-04), the pointer (8-02). */
export const ISSUER_LIST_BAD_LIST_ROWS = Object.freeze(['4-01', '4-02', '4-03', '4-04', '8-02']);

const enc = new TextEncoder();
const strictText = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/** A text for a person: not empty, no control character, no space at its start or its end. */
const isText = (v) => typeof v === 'string' && v !== '' && !/\p{Cc}/u.test(v) && v.trim() === v;
/** ETSI TS 119 602 clause 6.1.4: a language tag of RFC 5646, in lower case. */
const isLang = (v) => typeof v === 'string' && /^[a-z]{2,3}(?:-[a-z0-9]{1,8})*$/.test(v);
/** Clause 6.1.4: "Lists of trusted entities shall be issued supporting at least the UK English language, using the 'en' language code". */
const hasEnglish = (list) => list.some((x) => x.lang === 'en');
/** Each member of `o` is one of `names`, and each of `required` is there. */
const hasOnly = (o, names, required = names) => isObject(o) && Object.keys(o).every((n) => names.includes(n)) && required.every((n) => Object.hasOwn(o, n));
/** A list with an entry at each place (no hole), and at least one. */
const isList = (v) => Array.isArray(v) && v.length > 0 && [...v].every((x) => x !== undefined);
/** Table 3: a service names at most this many certificate policies of its issuer's seals. */
export const ISSUER_LIST_MAX_SEAL_POLICIES = 8;
/**
 * A certificate policy OID in dotted decimal, as the checker's reader of certificates writes one (x509.mjs `oidOf`):
 * two arcs or more, no zero first in an arc, the first arc 0, 1 or 2, the second below 40 under 0 and 1, an arc of at
 * most 39 digits (an OID under 2.25 holds a UUID as one arc), 128 characters in all. Never
 * anyPolicy (2.5.29.32.0, RFC 5280 4.2.1.4): every certificate with policies could claim it.
 */
const POLICY_OID = /^(?:[01]\.(?:[0-9]|[1-3][0-9])|2\.(?:0|[1-9][0-9]{0,38}))(?:\.(?:0|[1-9][0-9]{0,38}))*$/u;
const isPolicyOid = (v) => typeof v === 'string' && v.length <= 128 && POLICY_OID.test(v) && v !== '2.5.29.32.0';
/** The characters of a URI (RFC 3986 clause 2), with no rule on their order. */
const URI_CHARACTERS = /^[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+$/;
const isHttps = (v) => typeof v === 'string' && v.startsWith('https://') && v.length > 8 && URI_CHARACTERS.test(v);
/** `mailto:`, a name, "@", a host. Read in one pass: no pattern that a long text makes slow. */
const isMailto = (v) => {
  if (typeof v !== 'string' || !v.startsWith('mailto:') || !URI_CHARACTERS.test(v)) return false;
  const at = v.indexOf('@', 7);
  return at > 7 && at < v.length - 1;
};
const isCountry = (v) => typeof v === 'string' && /^[A-Z]{2}$/.test(v);
/** ETSI EN 319 412-1: the legal person's identifier: VAT or NTR, the country code, "-", the identifier. */
const ORGANIZATION_IDENTIFIER = /^(?:VAT|NTR)[A-Z]{2}-[!-~]{1,64}$/;
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;
/** ETSI TS 119 602 clause 6.1.3: UTC, to the second, with "Z". The time in seconds, or null for another form or no real date. */
function secondsOf(v) {
  const m = typeof v === 'string' ? DATE_TIME.exec(v) : null;
  if (m === null) return null;
  const date = new Date(0);
  date.setUTCFullYear(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  date.setUTCHours(Number(m[4]), Number(m[5]), Number(m[6]), 0);
  // A real date and time reads back as it was written (no 31 February, no hour 24, no second 60).
  return date.toISOString() === `${v.slice(0, 19)}.000Z` ? date.getTime() / 1000 : null;
}
/** A name in one or more languages, one of them English: [{ lang, value }]. */
const isNames = (v) => isList(v) && v.every((x) => hasOnly(x, ['lang', 'value']) && isLang(x.lang) && isText(x.value)) && hasEnglish(v);
/** Addresses in one or more languages, one of them English: [{ lang, uriValue }], each `uriValue` one that `takes` accepts. */
const isUris = (v, takes) => isList(v) && v.every((x) => hasOnly(x, ['lang', 'uriValue']) && isLang(x.lang) && takes(x.uriValue)) && hasEnglish(v);
const isPostal = (v) => isList(v) && v.every((x) => hasOnly(x, ['lang', 'StreetAddress', 'Locality', 'StateOrProvince', 'PostalCode', 'Country'], ['lang', 'StreetAddress', 'Country'])
  && isLang(x.lang) && isCountry(x.Country) && Object.values(x).every(isText)) && hasEnglish(v);
/** A postal address, an email address and a web page (Tables 1 and 2). */
const isAddress = (v, postal, electronic) => hasOnly(v, [postal, electronic]) && isPostal(v[postal])
  && isUris(v[electronic], (u) => isMailto(u) || isHttps(u)) && v[electronic].some((x) => isMailto(x.uriValue)) && v[electronic].some((x) => isHttps(x.uriValue));

const b64url = (bytes) => toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/**
 * DER, read strictly: one value that fills the bytes, each length in its shortest form and inside its parent, no
 * length left open, no tag of more than one byte. "The base64 of its DER" (Table 3): one certificate has one text, so
 * two entries that differ in a byte are two certificates. No recursion.
 */
function isStrictDer(bytes) {
  const ranges = [[0, bytes.length, true]];
  while (ranges.length > 0) {
    const [from, end, top] = ranges.pop();
    let at = from;
    let count = 0;
    while (at < end) {
      if (at + 2 > end) return false;
      const tag = bytes[at];
      if ((tag & 0x1f) === 0x1f) return false;
      let length = bytes[at + 1];
      let header = 2;
      if (length & 0x80) {
        const n = length & 0x7f;
        if (n === 0 || n > 4 || at + 2 + n > end || bytes[at + 2] === 0) return false;
        length = 0;
        for (let i = 0; i < n; i += 1) length = length * 256 + bytes[at + 2 + i];
        if (length < 0x80) return false;
        header = 2 + n;
      }
      const next = at + header + length;
      if (next > end) return false;
      if (tag & 0x20) ranges.push([at + header, next, false]);
      at = next;
      count += 1;
    }
    if (top && count !== 1) return false;
  }
  return bytes.length > 0;
}
/** A certificate in strict DER with exactly its three parts (what was signed, the algorithm, the signature); or null. */
function certificateIn(der) {
  if (der === null || !isStrictDer(der)) return null;
  let cert;
  try { cert = parseCertificate(der); } catch { return null; }
  // The three parts, and no fourth: the parser reads the first three.
  let parts = 0;
  for (let at = der[1] & 0x80 ? 2 + (der[1] & 0x7f) : 2; at < der.length; parts += 1) {
    const long = der[at + 1] & 0x80;
    let length = long ? 0 : der[at + 1];
    for (let i = 0; long && i < (der[at + 1] & 0x7f); i += 1) length = length * 256 + der[at + 2 + i];
    at += (long ? 2 + (der[at + 1] & 0x7f) : 2) + length;
  }
  return parts === 3 ? cert : null;
}
/** The one certificate of a digital identity `{ X509Certificates: [{ val }] }` (Table 3): { der, cert }; or null. */
function certificateOf(identity) {
  if (!hasOnly(identity, ['X509Certificates']) || !Array.isArray(identity.X509Certificates) || identity.X509Certificates.length !== 1) return null;
  const [entry] = identity.X509Certificates;
  if (!hasOnly(entry, ['val'])) return null;
  const der = base64Bytes(entry.val);
  const cert = certificateIn(der);
  return cert === null ? null : { der, cert };
}
/** One authority, whatever certificate of it is shown: its name and its key (4-04: a service for each authority). */
const sameAuthority = (a, b) => sameBytes(a.subjectRaw, b.subjectRaw) && sameBytes(a.spki, b.spki);
/** A certification authority that may sign certificates: the CA flag, and the key usage keyCertSign when it names one. */
const isAuthority = (c) => c.isCa && (c.keyUsage === null || c.keyUsage.has(5)) && c.unknownCritical.length === 0;
/** A certificate whose key may sign a list: no key usage named, or digitalSignature or nonRepudiation; no critical extension that this reader does not know. */
const maySign = (c) => (c.keyUsage === null || c.keyUsage.has(0) || c.keyUsage.has(1)) && c.unknownCritical.length === 0;
/** Every value of one attribute of a name (`C`, `O`), in the order of the name. */
const valuesOf = (name, type) => name.flatMap((rdn) => rdn.filter((atv) => atv.type === type).map((atv) => atv.value));

const INFO_ALWAYS = Object.freeze(['LoTEVersionIdentifier', 'LoTESequenceNumber', 'LoTEType', 'SchemeOperatorName', 'SchemeOperatorAddress', 'SchemeName',
  'SchemeInformationURI', 'StatusDeterminationApproach', 'SchemeTypeCommunityRules', 'SchemeTerritory', 'PolicyOrLegalNotice', 'HistoricalInformationPeriod',
  'ListIssueDateTime', 'NextUpdate', 'DistributionPoints']);
/** What breaks Table 1 (4-02), as a text; or null. `out` gets the times and, when the list has one, the pointer of 8-02. */
function schemeFault(info, out, fetchedFrom) {
  if (!hasOnly(info, [...INFO_ALWAYS, 'PointersToOtherLoTE', 'SchemeExtensions'], INFO_ALWAYS)) return 'the scheme information has exactly the components of Table 1 (PointersToOtherLoTE only at a change of the operator or of its certificate; SchemeExtensions only to name the OBT standby key)';
  if (info.LoTEVersionIdentifier !== 1) return 'LoTEVersionIdentifier is 1';
  if (!Number.isSafeInteger(info.LoTESequenceNumber) || info.LoTESequenceNumber < 1) return 'LoTESequenceNumber is a whole number from 1';
  if (!isNames(info.SchemeOperatorName)) return 'SchemeOperatorName is a list of names, each with its language';
  if (!isAddress(info.SchemeOperatorAddress, 'SchemeOperatorPostalAddress', 'SchemeOperatorElectronicAddress')) return 'SchemeOperatorAddress is a postal address, an email address and a web page';
  if (!isCountry(info.SchemeTerritory)) return 'SchemeTerritory is a country code';
  if (!isNames(info.SchemeName) || !info.SchemeName.some((n) => n.lang === 'en' && n.value === `${info.SchemeTerritory}:OBT issuer list`)) return 'SchemeName is, in English, the code of SchemeTerritory and ":OBT issuer list"';
  if (!isUris(info.SchemeInformationURI, isHttps) || !info.SchemeInformationURI.some((u) => u.uriValue === ARCHIVE_FOLDER) || !info.SchemeInformationURI.some((u) => u.uriValue !== ARCHIVE_FOLDER)) return `SchemeInformationURI is the address of Part 5 and the folder of every list issued before (${ARCHIVE_FOLDER})`;
  if (info.StatusDeterminationApproach !== STATUS_DETERMINATION) return `StatusDeterminationApproach is ${STATUS_DETERMINATION}`;
  if (!isUris(info.SchemeTypeCommunityRules, isHttps) || !info.SchemeTypeCommunityRules.some((u) => u.uriValue === SCHEME_RULES)) return `SchemeTypeCommunityRules holds ${SCHEME_RULES}`;
  if (!isList(info.PolicyOrLegalNotice) || !info.PolicyOrLegalNotice.every((x) => hasOnly(x, ['LoTEPolicy']) && hasOnly(x.LoTEPolicy, ['lang', 'uriValue']) && isLang(x.LoTEPolicy.lang) && isHttps(x.LoTEPolicy.uriValue))
    || !info.PolicyOrLegalNotice.some((x) => x.LoTEPolicy.lang === 'en')) return 'PolicyOrLegalNotice is a list of LoTEPolicy addresses, one of them in English';
  if (info.HistoricalInformationPeriod !== HISTORY_PERIOD) return `HistoricalInformationPeriod is ${HISTORY_PERIOD}: no history is ever removed`;
  out.issued = secondsOf(info.ListIssueDateTime);
  out.nextUpdate = secondsOf(info.NextUpdate);
  if (out.issued === null || out.nextUpdate === null) return 'ListIssueDateTime and NextUpdate are times in UTC to the second, with "Z" (ETSI TS 119 602 clause 6.1.3)';
  if (!(out.nextUpdate > out.issued) || out.nextUpdate - out.issued > NEXT_UPDATE_DAYS * 86400) return `NextUpdate is after ListIssueDateTime, and at most ${NEXT_UPDATE_DAYS} days after it`;
  if (!Array.isArray(info.DistributionPoints) || info.DistributionPoints.length !== 1 || info.DistributionPoints[0] !== fetchedFrom) return `DistributionPoints is the one address that the checker read the list from (${fetchedFrom})`;
  // Table 1: SchemeExtensions, when the list has it, is one extension that names the OBT standby key (Part 3 clause
  // 9.6) by a certificate of it. Only its key is read: a P-256 key, in a certificate that can be read.
  if (Object.hasOwn(info, 'SchemeExtensions')) {
    const e = info.SchemeExtensions;
    const der = Array.isArray(e) && e.length === 1 && hasOnly(e[0], ['OBTStandbyKey']) ? base64Bytes(e[0].OBTStandbyKey) : null;
    const cert = der === null ? null : certificateIn(der);
    if (cert === null || !isP256(cert)) return 'SchemeExtensions is one extension, OBTStandbyKey: the base64 of the DER of a certificate of a P-256 key, the OBT standby key (Table 1)';
    out.standby = der;
  }
  return null;
}
/** What breaks the one pointer of 8-02, as a text; or null. `out.nextAnchor` gets what it hands over. */
function pointerFault(pointers, out, anchor) {
  if (!Array.isArray(pointers) || pointers.length !== 1) return 'PointersToOtherLoTE holds one entry';
  const [p] = pointers;
  if (!hasOnly(p, ['LoTELocation', 'ServiceDigitalIdentities', 'LoTEQualifiers']) || !isHttps(p.LoTELocation)) return 'the pointer is LoTELocation (an https address), ServiceDigitalIdentities and LoTEQualifiers';
  const next = Array.isArray(p.ServiceDigitalIdentities) && p.ServiceDigitalIdentities.length === 1 ? certificateOf(p.ServiceDigitalIdentities[0]) : null;
  if (next === null) return 'the pointer\'s ServiceDigitalIdentities is one identity with one certificate: the new signing certificate';
  const q = Array.isArray(p.LoTEQualifiers) && p.LoTEQualifiers.length === 1 ? p.LoTEQualifiers[0] : null;
  if (!hasOnly(q, ['LoTEType', 'SchemeOperatorName', 'MimeType']) || q.LoTEType !== ISSUER_LIST_TYPE || !isNames(q.SchemeOperatorName) || q.MimeType !== LIST_MIME) return `the pointer's LoTEQualifiers is one entry: the LoTEType of Table 1, the new SchemeOperatorName and ${LIST_MIME}`;
  // The certificate that is handed over is one that the next list can be read with (4-05, 5-01): another certificate
  // than the one in hand, with a key for ES256 that may sign, whose organization is the new operator's name.
  if (sameBytes(next.der, anchor)) return 'the pointer names the certificate that signed this list: it hands over nothing';
  if (!isP256(next.cert) || !maySign(next.cert)) return 'the pointer\'s certificate has no P-256 key that may sign a list';
  const organizations = valuesOf(next.cert.subject, 'O');
  if (organizations.length !== 1 || !q.SchemeOperatorName.some((n) => n.value === organizations[0])) return 'the organization of the pointer\'s certificate is no value of the pointer\'s SchemeOperatorName';
  out.nextAnchor = { certificate: next.der, location: p.LoTELocation, operatorName: q.SchemeOperatorName.map((n) => ({ lang: n.lang, value: n.value })) };
  return null;
}

/** One status of a service (the current one, or an instance of its history): { status, at, facts } or a text that says what breaks it. */
function instanceOf(x, kind, authority, type) {
  const named = certificateOf(x.ServiceDigitalIdentity);
  if (named === null || !isAuthority(named.cert)) return 'ServiceDigitalIdentity is X509Certificates with one entry, `val` the base64 of the DER of a certification authority\'s certificate';
  if (authority !== null && !sameAuthority(named.cert, authority)) return 'an instance of ServiceHistory names the authority of its service (another authority is another service, 4-04)';
  if (type !== null && Object.hasOwn(x, 'ServiceTypeIdentifier') && x.ServiceTypeIdentifier !== type) return 'an instance of ServiceHistory has the type of its service';
  if (!isNames(x.ServiceName)) return 'ServiceName holds a name in English';
  // A text first: a list or an object would be read as the text that it turns into.
  if (typeof x.ServiceStatus !== 'string' || !Object.hasOwn(STATUS_WORDS, x.ServiceStatus)) return 'ServiceStatus is granted, stopped or withdrawn (Table 3)';
  const at = secondsOf(x.StatusStartingTime);
  if (at === null) return 'StatusStartingTime is a time in UTC to the second, with "Z"';
  // Table 3: every service names the certificate policies of the seal certificates that its authority issues to
  // its issuer (Part 3 OBT-RCP-10-08). A Business Key service names the facts too, after them.
  const e = x.ServiceInformationExtensions;
  if (!Array.isArray(e) || e.length !== (kind === 'key' ? 2 : 1) || !hasOnly(e[0], ['OBTSealPolicies'])) return kind === 'key' ? 'a Business Key service has two extensions, in this order: OBTSealPolicies, then OBTFacts' : 'a service has one extension, OBTSealPolicies';
  const oids = e[0].OBTSealPolicies;
  if (!isList(oids) || oids.length > ISSUER_LIST_MAX_SEAL_POLICIES || !oids.every(isPolicyOid) || new Set(oids).size !== oids.length) return 'OBTSealPolicies holds 1 to 8 certificate policy OIDs in dotted decimal, each once, and never anyPolicy';
  const policies = Object.freeze([...oids]);
  let facts = null;
  if (kind === 'key') {
    const names = hasOnly(e[1], ['OBTFacts']) ? e[1].OBTFacts : null;
    if (!isList(names) || !names.every((f) => ISSUER_LIST_FACTS.includes(f)) || new Set(names).size !== names.length) return 'the second extension of a Business Key service is OBTFacts: names of Part 1 Annex A.3, each once';
    facts = Object.freeze([...names]);
  }
  return { status: STATUS_WORDS[x.ServiceStatus], at, facts, policies, certificate: named.der, authority: named.cert };
}
const SERVICE_INFO = Object.freeze(['ServiceTypeIdentifier', 'ServiceName', 'ServiceDigitalIdentity', 'ServiceStatus', 'StatusStartingTime']);
const HISTORY_INSTANCE = Object.freeze(['ServiceName', 'ServiceDigitalIdentity', 'ServiceStatus', 'StatusStartingTime']);
/** One service (Table 3): { kind, certificate, instances } (the current status first, then its history, newest first), or a text. */
function serviceOf(s, issued) {
  if (!hasOnly(s, ['ServiceInformation', 'ServiceHistory'], ['ServiceInformation'])) return 'a service is ServiceInformation, and ServiceHistory when its status changed';
  const info = s.ServiceInformation;
  if (!hasOnly(info, [...SERVICE_INFO, 'ServiceInformationExtensions'], SERVICE_INFO)) return 'ServiceInformation has exactly the components of Table 3';
  const kind = Object.keys(ISSUER_LIST_SERVICE_TYPES).find((k) => ISSUER_LIST_SERVICE_TYPES[k] === info.ServiceTypeIdentifier);
  if (kind === undefined) return 'ServiceTypeIdentifier is one of the two of Table 3';
  const now = instanceOf(info, kind, null, null);
  if (typeof now === 'string') return now;
  const instances = [now];
  if (Object.hasOwn(s, 'ServiceHistory')) {
    if (!isList(s.ServiceHistory)) return 'ServiceHistory is a list of its earlier statuses';
    for (const h of s.ServiceHistory) {
      if (!hasOnly(h, [...HISTORY_INSTANCE, 'ServiceTypeIdentifier', 'ServiceInformationExtensions'], HISTORY_INSTANCE)) return 'an instance of ServiceHistory has the components of ETSI TS 119 602 clause 6.7';
      const then = instanceOf(h, kind, now.authority, info.ServiceTypeIdentifier);
      if (typeof then === 'string') return then;
      if (!(then.at < instances[instances.length - 1].at)) return 'ServiceHistory is newest first, each status before the one that came after it';
      instances.push(then);
    }
  }
  // 6-02, 6-04: a status takes effect when the list operator signs the list that states it, never later.
  if (now.at > issued) return 'a status does not start after the ListIssueDateTime of the list that states it';
  // Each status with the certificate of the authority that was named for it (ETSI TS 119 602 clause 6.7).
  return { kind, authority: now.authority, instances: Object.freeze(instances.map(({ status, at, facts, policies, certificate }) => ({ status, at, facts, policies, certificate }))) };
}
const ENTITY_INFO = Object.freeze(['TEName', 'TETradeName', 'TEAddress', 'TEInformationURI']);
/** What breaks the entries (4-03, 4-04), as { rule, detail }; or null. `index` gets each entry, read. */
function entitiesFault(entities, issued, index, services) {
  if (!isList(entities)) return { rule: '4-01', detail: 'TrustedEntitiesList is a list of entries; it is left out when no issuer is listed' };
  const seen = new Set();
  for (const e of entities) {
    if (!hasOnly(e, ['TrustedEntityInformation', 'TrustedEntityServices'])) return { rule: '4-03', detail: 'an entry is TrustedEntityInformation and TrustedEntityServices' };
    const t = e.TrustedEntityInformation;
    if (!hasOnly(t, ENTITY_INFO) || !isNames(t.TEName) || !isNames(t.TETradeName)) return { rule: '4-03', detail: 'TrustedEntityInformation has exactly the components of Table 2, with the names of the issuer (one of them in English)' };
    const ids = [...new Set(t.TETradeName.map((n) => n.value).filter((v) => ORGANIZATION_IDENTIFIER.test(v)))];
    if (ids.length !== 1) return { rule: '4-03', detail: 'TETradeName holds the issuer\'s organizationIdentifier (VAT or NTR, the country code, "-", the identifier), and only one' };
    if (seen.has(ids[0])) return { rule: '4-03', detail: `the issuer ${ids[0]} has two entries: each listed issuer is one entry` };
    seen.add(ids[0]);
    if (!isAddress(t.TEAddress, 'TEPostalAddress', 'TEElectronicAddress')) return { rule: '4-03', detail: 'TEAddress is a postal address, an email address and a web page' };
    if (!isUris(t.TEInformationURI, isHttps) || t.TEInformationURI.length < 2) return { rule: '4-03', detail: 'TEInformationURI is the page of the issuer\'s terms and the address of its signed report' };
    if (!isList(e.TrustedEntityServices)) return { rule: '4-04', detail: 'an entry has one service at least' };
    const entry = { organizationIdentifier: ids[0], services: [] };
    for (const s of e.TrustedEntityServices) {
      const read = serviceOf(s, issued);
      if (typeof read === 'string') return { rule: '4-04', detail: read };
      if (entry.services.some((o) => o.kind === read.kind && sameAuthority(o.authority, read.authority))) return { rule: '4-04', detail: 'an issuer has one service for each kind under each authority' };
      entry.services.push(read);
      services.set(s, read);
    }
    index.push(entry);
  }
  return null;
}

function deepFreeze(v) {
  if (v !== null && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const x of Object.values(v)) deepFreeze(x); }
  return v;
}
/** The lists and the services that readIssuerList gave, with what it read of each. */
const READ_LISTS = new WeakMap();
const READ_SERVICES = new WeakMap();
const MAX_X5C = 8;
const isP256 = (c) => c.keyAlgorithm === '1.2.840.10045.2.1' && c.namedCurve === '1.2.840.10045.3.1.7';
/**
 * Header parameters that name a key or a certificate in a way that this reader does not compare with the anchor
 * (RFC 7515 clause 4.1; ETSI TS 119 182-1 clause 5.2.2), a payload that is not base64url or not in the JWS
 * (`b64`, `sigD`), and `crit`: the reader knows no critical extension.
 */
const HEADER_NOT_TAKEN = Object.freeze(['crit', 'b64', 'sigD', 'x5t', 'x5t#o', 'sigX5ts', 'x5u', 'jwk', 'jku']);
/** One part of a compact JWS: its bytes when it is base64url with no padding and no stray bit, or null. */
function partBytes(text) {
  if (!/^[A-Za-z0-9_-]+$/.test(text) || text.length % 4 === 1) return null;
  let bytes;
  try { bytes = b64urlToBytes(text); } catch { return null; }
  return b64url(bytes) === text ? bytes : null;
}
/** A part read as I-JSON (as every OBT text): the object, or null. */
function objectOf(bytes) {
  let value;
  try { value = parseIJson(strictText.decode(bytes)); } catch { return null; }
  return isObject(value) ? value : null;
}

export async function readIssuerList(jws, options = {}) {
  if (!isObject(options)) throw new TypeError('options is an object');
  const { anchor, lastSequence, lastIssued, fetchedFrom = ISSUER_LIST_ADDRESS, subtle = subtleOf() } = options;
  if (!(anchor instanceof Uint8Array)) throw new TypeError('anchor is the list operator\'s certificate that the checker holds (DER bytes)');
  let signer;
  // The one certificate that the list rests on: with it unreadable there is nothing to go on with, so it is the
  // caller's fault, in the words of anchorsOf.
  try { signer = parseCertificate(anchor); } catch { throw new TypeError(noCertificate('anchor')); }
  if (lastSequence !== undefined && !(Number.isSafeInteger(lastSequence) && lastSequence >= 0)) throw new TypeError('lastSequence is the sequence number of the newest list read before; or it is left out');
  // A Date that holds no time compares false with every time, so a list dated before it would be read: a TypeError.
  if (lastIssued !== undefined && (Object.prototype.toString.call(lastIssued) !== '[object Date]' || Number.isNaN(lastIssued.getTime()))) {
    throw new TypeError('lastIssued is the issue time (a Date that holds a time) of the newest list read before; or it is left out');
  }
  if (!isHttps(fetchedFrom)) throw new TypeError('fetchedFrom is the https address that the checker read the list from; or it is left out for the OBT host\'s address');
  const now = nowOf(options);
  const fail = (code, detail, rule = ISSUER_LIST_CODES[code]) => ({ ok: false, code, rule, detail });

  // ---- the JWS: three parts, each in base64url; the header (4-05). The payload is not read yet. ----
  if (typeof jws !== 'string') return fail('not_compact', 'a list is a text: a compact JWS');
  const parts = jws.split('.');
  if (parts.length !== 3) return fail('not_compact', 'a compact JWS has three parts');
  const [headerBytes, payloadBytes, signature] = parts.map(partBytes);
  if (headerBytes === null || payloadBytes === null || signature === null) return fail('bad_base64url', 'a part is not base64url without padding, in its one form');
  const h = objectOf(headerBytes);
  if (h === null) return fail('bad_header', 'the header is not one I-JSON object');
  if (h.alg !== 'ES256') return fail('bad_header', 'alg is ES256');
  if (!Number.isSafeInteger(h.iat) || h.iat < 0 || h.iat > 253402300799) return fail('bad_header', 'iat is the claimed signing time, a NumericDate with no fraction (ETSI TS 119 182-1 clause 5.1.11)');
  for (const name of HEADER_NOT_TAKEN) if (Object.hasOwn(h, name)) return fail('bad_header', `the header holds ${name}: this reader takes the list inside the JWS, in base64url, with no critical extension, signed by the certificate that x5c or x5t#S256 names`);
  const hasChain = Object.hasOwn(h, 'x5c');
  const hasThumbprint = Object.hasOwn(h, 'x5t#S256');
  if (!hasChain && !hasThumbprint) return fail('bad_header', 'the header names the signing certificate: x5c, or x5t#S256');
  let first = null;
  if (hasChain) {
    // RFC 7515 clause 4.1.6: the certificate of the key first; each one after it certifies the one before it.
    const ders = Array.isArray(h.x5c) && h.x5c.length >= 1 && h.x5c.length <= MAX_X5C ? [...h.x5c].map(base64Bytes) : [null];
    const chain = ders.map(certificateIn);
    if (chain.includes(null)) return fail('bad_header', `x5c is a list of 1 to ${MAX_X5C} certificates, each the base64 of its DER`);
    for (let i = 1; i < chain.length; i += 1) {
      if (!await issuedBy(chain[i - 1], chain[i], subtle)) return fail('bad_header', 'x5c: each certificate after the first certifies the one before it (RFC 7515 clause 4.1.6)');
    }
    [first] = ders;
  }
  if (hasThumbprint && (typeof h['x5t#S256'] !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(h['x5t#S256']))) return fail('bad_header', 'x5t#S256 is the SHA-256 of a certificate, in base64url');

  // ---- the certificate named is the anchor, in its validity; the signature (5-01) ----
  if (first !== null && !sameBytes(first, anchor)) return fail('wrong_signer', 'the first certificate of x5c is not the list operator\'s certificate that this checker holds');
  if (hasThumbprint && h['x5t#S256'] !== b64url(new Uint8Array(await subtle.digest('SHA-256', anchor)))) return fail('wrong_signer', 'x5t#S256 does not name the list operator\'s certificate that this checker holds');
  if (now < signer.notBefore || now > signer.notAfter) return fail('signer_expired', 'the list operator\'s certificate that this checker holds is not in its validity at this time');
  let signed = false;
  if (isP256(signer) && maySign(signer) && signature.length === 64) {
    try {
      const key = await subtle.importKey('spki', signer.spki, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      signed = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, signature, enc.encode(`${parts[0]}.${parts[1]}`));
    } catch { signed = false; }
  }
  if (!signed) return fail('bad_signature', 'the signature does not verify with the list operator\'s certificate (ES256, a key that may sign)');

  // ---- the payload, now that the list operator signed it: its type (4-06), then its form (4-01 to 4-04, 8-02) ----
  const payload = objectOf(payloadBytes);
  if (payload === null) return fail('not_json', 'the payload is not one I-JSON object');
  const lote = isObject(payload.LoTE) ? payload.LoTE : null;
  const info = lote !== null && isObject(lote.ListAndSchemeInformation) ? lote.ListAndSchemeInformation : null;
  // The type first, wherever the scheme information can be read: a list with another LoTEType, or with none, is not
  // the OBT issuer list (4-06), whatever else it holds. Then the form of the list itself (4-01).
  if (info !== null && info.LoTEType !== ISSUER_LIST_TYPE) return fail('not_the_list', `the LoTEType is not ${ISSUER_LIST_TYPE}: this is not the OBT issuer list`);
  if (info === null || !hasOnly(payload, ['LoTE']) || !hasOnly(lote, ['ListAndSchemeInformation', 'TrustedEntitiesList'], ['ListAndSchemeInformation'])) {
    return fail('bad_list', 'the payload is one object with the one member LoTE: ListAndSchemeInformation, and TrustedEntitiesList when an issuer is listed');
  }
  const read = { issued: null, nextUpdate: null, nextAnchor: null, standby: null };
  const scheme = schemeFault(info, read, fetchedFrom);
  if (scheme !== null) return fail('bad_list', scheme, '4-02');
  if (Object.hasOwn(info, 'PointersToOtherLoTE')) {
    const pointer = pointerFault(info.PointersToOtherLoTE, read, anchor);
    if (pointer !== null) return fail('bad_list', pointer, '8-02');
  }
  const index = [];
  const services = new Map();
  if (Object.hasOwn(lote, 'TrustedEntitiesList')) {
    const fault = entitiesFault(lote.TrustedEntitiesList, read.issued, index, services);
    if (fault !== null) return fail('bad_list', fault.detail, fault.rule);
  }

  // ---- the certificate against the scheme (4-05): its one country, and its one organization ----
  const countries = valuesOf(signer.subject, 'C');
  const organizations = valuesOf(signer.subject, 'O');
  if (countries.length !== 1 || countries[0] !== info.SchemeTerritory || organizations.length !== 1 || !info.SchemeOperatorName.some((n) => n.value === organizations[0])) {
    return fail('signer_not_operator', 'the certificate\'s subject does not name one country, the one of SchemeTerritory, and one organization, a value of SchemeOperatorName');
  }
  // ---- an older list (5-03); a list issued after the time of the read, an expired list (5-02) ----
  if (lastSequence !== undefined && info.LoTESequenceNumber < lastSequence) return fail('rolled_back', `the list has the sequence number ${info.LoTESequenceNumber}; this checker read ${lastSequence} before`);
  // The list operator does not date a list before the list before it (5-03): the OBT host keeps its status lists by
  // that date (Part 3 OBT-RCP-9.6-05). No allowance for clocks applies: both dates are the list operator's to set, and
  // 5-03 binds a new operator too (its first list follows the last list of the one before, 8-02).
  if (lastIssued !== undefined && read.issued * 1000 < lastIssued.getTime()) return fail('rolled_back', `the list's ListIssueDateTime (${info.ListIssueDateTime}) is before that of the newest list this checker read before (${lastIssued.toISOString()})`);
  // A list issued after the time of the read is not read: its NextUpdate would bound nothing. A clock may be 300
  // seconds off, as for every OBT rule on a time: the list is refused when it is issued MORE than that after the read.
  if (read.issued - now.getTime() / 1000 > IAT_TOLERANCE) return fail('not_yet_issued', `the list's ListIssueDateTime (${info.ListIssueDateTime}) is more than ${IAT_TOLERANCE} seconds after the time of the read`);
  if (now.getTime() / 1000 > read.nextUpdate) return fail('expired', `the list's NextUpdate (${info.NextUpdate}) has passed`);

  deepFreeze(lote);
  READ_LISTS.set(lote, Object.freeze({ entries: Object.freeze(index), issued: read.issued, nextUpdate: read.nextUpdate, standby: read.standby }));
  for (const [service, what] of services) READ_SERVICES.set(service, what);
  return {
    ok: true, code: 'ok', list: lote, sequence: info.LoTESequenceNumber,
    issued: new Date(read.issued * 1000), nextUpdate: new Date(read.nextUpdate * 1000), nextAnchor: read.nextAnchor,
  };
}

/**
 * The time that a caller asks for, in seconds. It is always given: a time that is left out, or that holds no time, is
 * a TypeError, never the clock (an anchor "at the receipt's time" read at the current time would be another answer).
 */
function timeOf(t) {
  if (Object.prototype.toString.call(t) !== '[object Date]' || Number.isNaN(t.getTime())) throw new TypeError('t is the time to ask for: a Date that holds a time');
  return t.getTime() / 1000;
}
/** 5-04: the status whose StatusStartingTime is the latest one not after t; null when the service has none from before t. */
const instanceAt = (service, seconds) => service.instances.find((i) => i.at <= seconds) ?? null;
/** The list that readIssuerList read, and the kind asked for; a TypeError for any other. */
function readListOf(list, kind) {
  const read = isObject(list) ? READ_LISTS.get(list) : undefined;
  if (read === undefined) throw new TypeError('list is the list that readIssuerList read');
  if (typeof kind !== 'string' || !Object.hasOwn(ISSUER_LIST_SERVICE_TYPES, kind)) throw new TypeError(`kind is one of ${Object.keys(ISSUER_LIST_SERVICE_TYPES).join(', ')}`);
  return read;
}

/**
 * 5-04: what the list says of one service at the time t. It reads the list as it was signed: whether the list may
 * still be relied on (its NextUpdate) is asked by trustAnchorsAt.
 */
export function statusAt(service, t) {
  const read = isObject(service) ? READ_SERVICES.get(service) : undefined;
  if (read === undefined) throw new TypeError('service is a service of a list that readIssuerList read');
  const at = instanceAt(read, timeOf(t));
  return at === null ? null : at.status;
}

export function trustAnchorsAt(list, t, kind, now) {
  const read = readListOf(list, kind);
  const seconds = timeOf(t);
  const current = nowOf({ now }).getTime() / 1000;
  const trustAnchors = [];
  const trustAnchorIssuers = [];
  const trustAnchorFacts = [];
  // Part 3 OBT-RCP-10-08: for each authority, the certificate policies of the seals of each issuer under it.
  const trustAnchorPolicies = [];
  // 5-02, 5-06: a list is kept until its NextUpdate; after it no issuer is listed, for any time asked.
  for (const entry of current > read.nextUpdate ? [] : read.entries) {
    for (const service of entry.services) {
      if (service.kind !== kind) continue;
      const at = instanceAt(service, seconds);
      if (at === null || at.status !== 'granted') continue;
      let place = trustAnchors.findIndex((c) => sameBytes(c, at.certificate));
      if (place < 0) { place = trustAnchors.length; trustAnchors.push(at.certificate.slice()); trustAnchorIssuers.push([]); trustAnchorFacts.push({}); trustAnchorPolicies.push({}); }
      trustAnchorIssuers[place].push(entry.organizationIdentifier);
      // An issuer has one service of a kind under one authority (4-04), so one list of policies.
      trustAnchorPolicies[place][entry.organizationIdentifier] = [...at.policies];
      if (kind === 'key') trustAnchorFacts[place][entry.organizationIdentifier] = [...at.facts];
    }
  }
  return kind === 'key' ? { trustAnchors, trustAnchorIssuers, trustAnchorPolicies, trustAnchorFacts } : { trustAnchors, trustAnchorIssuers, trustAnchorPolicies };
}

/**
 * Part 5 OBT-REG-6-04: the services of `kind` that the list states `granted` at the time `at` and `withdrawn` at one
 * time or more: [{ organizationIdentifier, certificate, withdrawn }], the issuer and the authority of the service as it
 * was granted at `at`, and the start of each `withdrawn` status of it that the list states, oldest first (a withdrawal
 * before `at`, followed by a new grant, included; one dated after `now` too: a list is read up to 300 seconds before
 * its ListIssueDateTime, 5-02, and no status it states starts after that, Table 3). A withdrawal says that the seal key
 * may have been lost, and maybe before it was found: a checker relies on no credential whose seal certificate began
 * before a withdrawal of the service that vouches for it, with a time stamp or with none (6-04). So a withdrawal counts
 * while it is the current status, after a stop that follows it (5-07: a service stopped just after a withdrawal gives
 * no reading), and after a new grant. It is a service's, never the whole entry's: an issuer that the list states listed
 * now under another authority (6-03) keeps the credentials sealed there. `at` is the time that picks the anchors (5-05:
 * a trusted time stamp's time, or the current time); `now` is the current time, and is never left out. After the list's
 * NextUpdate it gives none (5-02, 5-06).
 */
export function withdrawnAt(list, kind, at, now) {
  const read = readListOf(list, kind);
  if (Object.prototype.toString.call(at) !== '[object Date]' || Number.isNaN(at.getTime())) throw new TypeError('at is the time that picks the anchors: a Date that holds a time');
  if (now === undefined) throw new TypeError('now is the current time: withdrawnAt answers nothing after the list\'s NextUpdate, and is never asked without it');
  const seconds = at.getTime() / 1000;
  const current = nowOf({ now }).getTime() / 1000;
  if (current > read.nextUpdate) return [];
  const out = [];
  for (const entry of read.entries) {
    for (const service of entry.services) {
      if (service.kind !== kind) continue;
      const then = instanceAt(service, seconds);
      if (then === null || then.status !== 'granted') continue;
      const times = service.instances.filter((i) => i.status === 'withdrawn').map((i) => i.at).sort((a, b) => a - b);
      if (times.length > 0) out.push({ organizationIdentifier: entry.organizationIdentifier, certificate: then.certificate.slice(), withdrawn: times.map((t) => new Date(t * 1000)) });
    }
  }
  return out;
}

/**
 * Part 5 OBT-REG-6-04, for a signer read at `now` (the OBT host's upload check, Part 3 OBT-RCP-9.5-02): each service
 * of the issuer `organizationIdentifier` that the list names, of either kind, whatever its status at `now`, also while
 * it is `withdrawn`: [{ kind, certificate, withdrawn }], its kind ('receipt' or 'key'), its authority (DER; one
 * service has one authority, 4-04) and the start of each `withdrawn` status of it that the list states, oldest first
 * (one dated after `now` too, as withdrawnAt gives it). [] when
 * the list names no service of the issuer, and after the list's NextUpdate (5-02, 5-06). withdrawnAt answers for the
 * services granted at a time, as a checker reads them; this answers for every service of one issuer, granted now or not.
 */
export function servicesOf(list, organizationIdentifier, now) {
  const read = isObject(list) ? READ_LISTS.get(list) : undefined;
  if (read === undefined) throw new TypeError('list is the list that readIssuerList read');
  if (typeof organizationIdentifier !== 'string') throw new TypeError('organizationIdentifier is the issuer\'s organizationIdentifier');
  if (now === undefined) throw new TypeError('now is the current time: servicesOf answers nothing after the list\'s NextUpdate, and is never asked without it');
  const current = nowOf({ now }).getTime() / 1000;
  if (current > read.nextUpdate) return [];
  return read.entries.filter((e) => e.organizationIdentifier === organizationIdentifier).flatMap((e) => e.services).map((s) => ({
    kind: s.kind,
    certificate: s.authority.der.slice(),
    withdrawn: s.instances.filter((i) => i.status === 'withdrawn').map((i) => i.at).sort((a, b) => a - b).map((t) => new Date(t * 1000)),
  }));
}
/**
 * Part 3 OBT-RCP-9.6-05: the start of each `stopped` status of the issuer's services of `kind` that a list that
 * readIssuerList read states, in its current statuses and its ServiceHistory, oldest first, whatever the time and
 * whatever the issuer's other services (standbyAt answers only for an issuer stopped now, and a stop hidden by another
 * service granted now can come back when that one ends). The OBT host keeps the last list of each (listsToKeep).
 */
export function statedStopsOf(list, organizationIdentifier, kind) {
  const read = readListOf(list, kind);
  if (typeof organizationIdentifier !== 'string' || organizationIdentifier === '') throw new TypeError('organizationIdentifier is the issuer\'s organizationIdentifier');
  const at = new Set();
  for (const entry of read.entries) {
    if (entry.organizationIdentifier !== organizationIdentifier) continue;
    for (const service of entry.services) {
      if (service.kind !== kind) continue;
      for (const instance of service.instances) if (instance.status === 'stopped') at.add(instance.at);
    }
  }
  return [...at].sort((a, b) => a - b).map((t) => new Date(t * 1000));
}
/**
 * 6-03, 5-03: the ListIssueDateTime of a list that readIssuerList read. A status that the list does not state starts
 * at the ListIssueDateTime of a later list (Table 3, StatusStartingTime), never before this one.
 */
export function listIssueDateTimeOf(list) {
  const read = isObject(list) ? READ_LISTS.get(list) : undefined;
  if (read === undefined) throw new TypeError('list is the list that readIssuerList read');
  return new Date(read.issued * 1000);
}
/** 5-02, 5-06: the NextUpdate of a list that readIssuerList read, after which the list gives nothing. */
export function nextUpdateOf(list) {
  const read = isObject(list) ? READ_LISTS.get(list) : undefined;
  if (read === undefined) throw new TypeError('list is the list that readIssuerList read');
  return new Date(read.nextUpdate * 1000);
}

/**
 * Part 5 OBT-REG-5-07, Part 3 clause 9.6: the standby key that the list names, and each issuer that has stopped for
 * `kind` at `now`. A service of that kind gives a stop when it is stopped at `now`, the status just before the stop
 * was granted, and no service of that kind of the entry was granted at the time of the stop (a move to another
 * authority is no stop) nor is at `now`. It is the service's: a service withdrawn, or stopped just after a withdrawal,
 * gives none, and another service of the entry withdrawn does not take the stop away (6-04: the withdrawal is the
 * service's, 6-03). The stop's anchor is that last granted status's authority, policies and facts,
 * as the list stated them while the issuer was listed; `from` is when the granted run that ends at the stop began
 * (the earliest of the granted statuses just before it, with none other between, that name the same policies as the
 * last; one service has one authority, 4-04): a time stamp chains to the stop's anchor only from then (5-07, which
 * replaces 5-05 after a stop: a stamp in an earlier run is read under no anchor). After the list's NextUpdate the list
 * gives nothing (5-02, 5-06). Each stop also gives the start of each `withdrawn` status of its service that the list
 * states (`withdrawn`, oldest first, one dated after `now` too): 6-04 relies on no credential sealed by a certificate
 * that began before one. The answer
 * names its `kind`: a reader of the other kind refuses it.
 */
export function standbyAt(list, kind, now) {
  const read = readListOf(list, kind);
  const current = nowOf({ now }).getTime() / 1000;
  if (current > read.nextUpdate) return { kind, certificate: null, stopped: [] };
  const stopped = [];
  for (const entry of read.entries) {
    const ofKind = entry.services.filter((service) => service.kind === kind);
    if (ofKind.some((service) => instanceAt(service, current)?.status === 'granted')) continue;
    for (const service of ofKind) {
      const k = service.instances.findIndex((i) => i.at <= current);
      const before = k < 0 ? undefined : service.instances[k + 1];
      if (k < 0 || service.instances[k].status !== 'stopped' || before === undefined || before.status !== 'granted') continue;
      const stopAt = service.instances[k].at;
      if (ofKind.some((other) => instanceAt(other, stopAt)?.status === 'granted')) continue;
      // The granted run that ends at the stop, under the policies of its last granted status (one service has one
      // authority, 4-04): a receipt stamped before it (under other policies, before a withdrawal or an earlier stop)
      // is read under none of them (5-07).
      const same = (i) => i?.status === 'granted' && [...i.policies].sort().join(' ') === [...before.policies].sort().join(' ');
      let first = k + 1;
      while (same(service.instances[first + 1])) first += 1;
      stopped.push({
        organizationIdentifier: entry.organizationIdentifier, at: new Date(stopAt * 1000), from: new Date(service.instances[first].at * 1000),
        trustAnchor: before.certificate.slice(), policies: [...before.policies], ...(kind === 'key' ? { facts: [...before.facts] } : {}),
        // Each withdrawal of the service that the list states, oldest first: one before the granted run that ends at
        // the stop, followed by a new grant (6-04: a credential sealed by a certificate that began before it is not
        // relied on), and one dated after `now`, which a list read before its ListIssueDateTime can state.
        withdrawn: service.instances.filter((i) => i.status === 'withdrawn').map((i) => i.at).sort((x, y) => x - y).map((t) => new Date(t * 1000)),
      });
    }
  }
  return { kind, certificate: read.standby === null ? null : read.standby.slice(), stopped };
}
