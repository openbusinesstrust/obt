/**
 * THE CHECKER ON THE OBT LANDING PAGE: what it does with an input and how its answer reads. No DOM here (page.ts wires
 * it to the page), so a test runs it in Node over the examples.
 *
 * - The check is packages/obt-checker (Part 3 clause 8.2), the claims rules packages/receipt-rules (the issuer's own), the receipt
 *   in words the receipt page's own view (the same package's receiptView.ts, with its reference format). This file adds only the page's words for each answer.
 * - The network (OBT-RCP-8-01): the status list, and, when the visitor pastes the receipt's https address, the receipt and its
 *   time stamp at that address (OBT-RCP-6.1-03, 7-04: what a holder gets from the issuer, once). A pasted or dropped receipt
 *   never makes the page contact its issuer: its time stamp comes only as a dropped .tsr file. An example never touches
 *   the network.
 * - A time stamp is relied on only from an authority on the page's time-stamp list (time-stamp-authorities.json; an
 *   example's from the example authority); then the chain is checked at the stamp's time (OBT-RCP-10-04).
 * - An example is checked against the EXAMPLE authority only, and reads "Valid example"; anything pasted or dropped is
 *   checked against the OBT issuer list alone (OBT-RCP-10-02, 10-05).
 * - Every value is escaped (OBT-RCP-8-04: a receipt's values are data).
 * - Every word of ours in an answer is the page's language's (siteWords.ts, `flow`); English when none is named. A step's
 *   detail, where the answer shows it, is the checker's own, in English.
 */
import { checkReceipt, STEP_IDS, type CheckResult, type CheckStep, type StepId } from '@openbusinesstrust/checker';
import { checkReceiptClaims } from '@openbusinesstrust/receipt-rules/check';
import { renderReceiptBody, escapeHtmlValue } from '@openbusinesstrust/receipt-rules/view';
import { REFERENCE_RECEIPT_FORMAT } from '@openbusinesstrust/receipt-rules/view-format';
import { RECEIPT_PAGE_WORDS, type ReceiptStatusWord } from '@openbusinesstrust/receipt-rules/page-words';
import type { EngineListingEntry } from '@openbusinesstrust/receipt-rules/engine-test';
import { SITE_WORDS, fillWord, type FlowWords, type SiteLang } from './siteWords.js';
import { NOT_REACHED, stepsHtml, type ShownStep, type StepTone } from './stepsView.js';

export const EXAMPLE_NAMES = ['valid', 'cancelled', 'changed', 'forged'] as const;
/**
 * The issuers that the example issuer list names under the example authority: the organizationIdentifier of the
 * example seal (the seal of the checker's example fixtures and of the page's example key). A checker takes an
 * authority only with the issuers its entry names (Part 3 OBT-RCP-10-06): with none, every example would read
 * "signed by an unknown issuer".
 */
export const EXAMPLE_ISSUERS: readonly string[] = ['VATPT-000000000'];
/**
 * Part 3 OBT-RCP-10-08: the certificate policy of the example authority's seal certificates (a stand-in under the
 * example arc of ITU-T X.660), as the example issuer list names it for the example issuer. A certificate with no such
 * policy, or with an extended key usage for a website, a client or e-mail, is no seal.
 */
export const EXAMPLE_POLICIES: Readonly<Record<string, readonly string[]>> = { 'VATPT-000000000': ['2.999.1'] };
export type ExampleName = (typeof EXAMPLE_NAMES)[number];

/** What the page carries (built into index.html by the site build, build/obtSite.ts). */
export interface SiteData {
  /** The OBT issuer list (Part 3 clause 10): each anchor's name and DER certificate. */
  /** `ids`: the organizationIdentifiers the list names under the authority (OBT-RCP-10-06). */
  /** `policies`: for each identifier of `ids`, the certificate policy OIDs of that issuer's seals (the issuer list's `OBTSealPolicies`). */
  issuers: { name: string; der: Uint8Array; ids: string[]; policies?: Record<string, string[]> }[];
  /** The time-stamp authorities a stamp is relied on from (qualified, eIDAS Art. 42): each its name and root (DER). */
  timeStampAuthorities: { name: string; der: Uint8Array }[];
  example: {
    root: Uint8Array;
    /** The example time-stamp authority's root, and its stamp of the valid example receipt. */
    tsaRoot: Uint8Array;
    stamp: Uint8Array;
    /** The example authority's CRL (OBT-RCP-10-07): an example is checked offline, so its CRL comes with it, served as
     * what the example seal's CRL address holds. */
    crl: Uint8Array;
    /** The example time-stamp authority's CRL and the address its unit names (OBT-RCP-7-11: the stamp's chain is read
     * at the current time, by its CRLs), served there as the seal's CRL is served at the seal's address. */
    tsaCrl: Uint8Array;
    tsaCrlUri: string;
    /** The moment the examples are checked at: their status lists live two hours (OBT-RCP-9.3-02). */
    now: string;
    receipts: { valid: string; changed: string; forged: string };
    status: { valid: string; cancelled: string };
  };
  typeMetadata: Uint8Array;
  /** The engine versions tested against the OBT VAT test sets: what `implementations.json` lists, checked at build. */
  engineListing: EngineListingEntry[];
  /** The page's language; English when absent. */
  lang?: SiteLang;
}

export interface Net {
  /** GET an https address with this Accept header and no credentials; the body as text, or a thrown error. */
  fetchText(uri: string, accept: string): Promise<string>;
  /** GET an https address as bytes; null when it answers 404 (nothing there yet), a thrown error otherwise. */
  fetchBytes(uri: string, accept: string): Promise<Uint8Array | null>;
}

export interface CheckRequest {
  compact: string;
  document?: { name: string; bytes: Uint8Array };
  example?: ExampleName;
  /** The https address the receipt was fetched from: its time stamp is fetched from `<address>/timestamp`. */
  address?: string;
  /** A dropped .tsr file: the receipt's time stamp. */
  timeStamp?: { name: string; bytes: Uint8Array };
  /** An example only ("Try a part", tryFlow.ts): check it this many seconds after the example's own moment. */
  laterS?: number;
  /** An example only: check it without its time stamp. */
  noStamp?: boolean;
}

export interface CheckOutcome {
  result: CheckResult;
  example: boolean;
  /** The name of the anchor the chain reached, or null. */
  anchorName: string | null;
  /** The moment of the check. */
  at: Date;
  documentName: string | null;
  /** Where the time stamp came from, or why there is none. */
  stampSource: 'example' | 'address' | 'file' | 'not_stamped_yet' | 'unreachable' | 'none';
  /** The tested engine versions the card reads (the page's listing). */
  engineListing: readonly EngineListingEntry[];
}

export const RECEIPT_MEDIA_TYPE = 'application/dc+sd-jwt';
export const STATUS_LIST_MEDIA_TYPE = 'application/statuslist+jwt';
export const TIMESTAMP_REPLY_MEDIA_TYPE = 'application/timestamp-reply';
/** A CRL as RFC 5280 publishes it (DER; RFC 2585 media type). */
export const CRL_MEDIA_TYPE = 'application/pkix-crl';
/** A receipt's compact form: base64url parts, dots and tildes (RFC 9901), ending with "~". */
const COMPACT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+~([A-Za-z0-9_-]+~)*$/;
const HTTPS = /^https:\/\/[^\s]+$/;
/** A file this small whose text is a compact form is a receipt; anything else is the document to compare. */
const RECEIPT_FILE_MAX = 256 * 1024;
/** A time-stamp reply is a few kilobytes (a TSTInfo and the authority's certificates). */
const TIMESTAMP_FILE_MAX = 64 * 1024;

/** A stamp is a few KB (the checker reads at most 64 KB); a receipt or a status list at most the OBT host's 512 KiB token. */
export const FETCH_BYTES_MAX = 64 * 1024;
export const FETCH_TEXT_MAX = 512 * 1024;

/** The body, read in parts and stopped once it passes `max`: an address can never send this page more than that. */
export async function bodyOf(res: Response, max: number): Promise<Uint8Array> {
  const tooLarge = () => new Error(`it answered more than ${max / 1024} KB`);
  if (Number(res.headers.get('content-length') ?? 0) > max) throw tooLarge();
  if (!res.body) return new Uint8Array(0);
  const reader = res.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw tooLarge();
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}


export type ResolvedInput = { kind: 'receipt'; compact: string; address?: string } | { kind: 'problem'; message: string };

/** The pasted text: a receipt, or its https address (fetched as the receipt, OBT-RCP-6.1-03). */
export async function resolvePasted(text: string, net: Net, lang: SiteLang = 'en'): Promise<ResolvedInput> {
  const P = SITE_WORDS[lang].flow.problems;
  const t = text.trim();
  if (t === '') return { kind: 'problem', message: P.empty };
  if (HTTPS.test(t)) {
    let body: string;
    try {
      // Read as served (Part 3 OBT-RCP-7-05, 8.3-02): a body with anything before or after the receipt is no receipt.
      body = await net.fetchText(t, RECEIPT_MEDIA_TYPE);
    } catch (err) {
      return { kind: 'problem', message: fillWord(P.unreadable, { d: err instanceof Error ? err.message : String(err) }) };
    }
    return COMPACT.test(body) ? { kind: 'receipt', compact: body, address: t } : { kind: 'problem', message: P.noReceipt };
  }
  if (/^http:\/\//i.test(t)) return { kind: 'problem', message: P.https };
  return COMPACT.test(t.replace(/\s+/g, ''))
    ? { kind: 'receipt', compact: t.replace(/\s+/g, '') }
    : { kind: 'problem', message: P.notReceipt };
}

/**
 * Whether bytes are a time-stamp reply: one DER SEQUENCE over the whole file whose first part is a SEQUENCE that starts
 * with an INTEGER (PKIStatusInfo). A PDF, XML or JSON document never starts so; the check reads it, never trusts it.
 */
function looksLikeTimeStampReply(bytes: Uint8Array): boolean {
  const lengthAt = (at: number): { len: number; head: number } | null => {
    const first = bytes[at + 1];
    if (first === undefined) return null;
    if (first < 0x80) return { len: first, head: 2 };
    const n = first & 0x7f;
    if (n === 0 || n > 3 || at + 2 + n > bytes.length) return null;
    let len = 0;
    for (let i = 0; i < n; i += 1) len = (len * 256) + bytes[at + 2 + i];
    return { len, head: 2 + n };
  };
  if (bytes.length < 8 || bytes.length > TIMESTAMP_FILE_MAX || bytes[0] !== 0x30) return false;
  const outer = lengthAt(0);
  if (!outer || outer.head + outer.len !== bytes.length || bytes[outer.head] !== 0x30) return false;
  const inner = lengthAt(outer.head);
  return inner !== null && bytes[outer.head + inner.head] === 0x02;
}

/** A dropped file: the receipt (a small file whose text is a compact form), its time stamp, or the document to compare. */
export function classifyFile(bytes: Uint8Array): { kind: 'receipt'; compact: string } | { kind: 'timestamp' } | { kind: 'document' } {
  if (bytes.length <= RECEIPT_FILE_MAX) {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes).trim();
    if (COMPACT.test(text)) return { kind: 'receipt', compact: text };
  }
  if (looksLikeTimeStampReply(bytes)) return { kind: 'timestamp' };
  return { kind: 'document' };
}

const b64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const fromBase64 = b64;

/**
 * OBT-RCP-7-04: `<address>/timestamp?for=<the hex SHA-256 of the receipt's issuer-signed JWT>`, the query and fragment of a
 * pasted address dropped (`?download=1`, `#...`). `for` asks for THIS receipt's stamp: an older, replaced receipt has
 * its own, and a replacement that lands between the two reads is never paired with this receipt.
 */
export function timeStampAddressOf(address: string, forSha256Hex: string): string {
  const u = new URL(address);
  u.search = '';
  u.hash = '';
  u.pathname = `${u.pathname.replace(/\/+$/, '')}/timestamp`;
  u.searchParams.set('for', forSha256Hex);
  return u.toString();
}

/** The hex SHA-256 of the ASCII of a receipt's issuer-signed JWT (its first part): its time stamp's imprint. */
async function imprintHexOf(compact: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(compact.split('~')[0])));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Runs the check: an example against the example authority, offline; anything else against the issuer list. */
export async function runCheck(req: CheckRequest, data: SiteData, net: Net, now: Date = new Date()): Promise<CheckOutcome> {
  const example = req.example !== undefined;
  const at = example ? new Date(Date.parse(data.example.now) + (req.laterS ?? 0) * 1000) : now;
  const anchors = example ? [data.example.root] : data.issuers.map((i) => i.der);
  const names = example ? [SITE_WORDS[data.lang ?? 'en'].flow.exampleAuthority] : data.issuers.map((i) => i.name);
  const exampleStatus = req.example === 'cancelled' ? data.example.status.cancelled : data.example.status.valid;
  // The time stamp: the example's own; a dropped .tsr; or, for a receipt fetched from its address, `<address>/timestamp`.
  let stamp: Uint8Array | undefined;
  let stampSource: CheckOutcome['stampSource'] = 'none';
  if (example) { if (!req.noStamp) { stamp = data.example.stamp; stampSource = 'example'; } } else if (req.timeStamp) { stamp = req.timeStamp.bytes; stampSource = 'file'; } else if (req.address && HTTPS.test(req.address)) {
    try {
      const got = await net.fetchBytes(timeStampAddressOf(req.address, await imprintHexOf(req.compact)), TIMESTAMP_REPLY_MEDIA_TYPE);
      if (got) { stamp = got; stampSource = 'address'; } else stampSource = 'not_stamped_yet';
    } catch {
      stampSource = 'unreachable';
    }
  }
  const result = await checkReceipt(req.compact, {
    trustAnchors: anchors,
    // An authority vouches only for the issuers its entry names (OBT-RCP-10-06): the example authority for the example issuer.
    trustAnchorIssuers: example ? [EXAMPLE_ISSUERS] : data.issuers.map((i) => i.ids),
    // And only a certificate that is a seal of that issuer (OBT-RCP-10-08): with no policies for it, none is.
    trustAnchorPolicies: example ? [EXAMPLE_POLICIES] : data.issuers.map((i) => i.policies ?? {}),
    now: at,
    checkClaims: checkReceiptClaims as unknown as (claims: Record<string, unknown>) => { ok: boolean; failures: string[] },
    typeMetadata: data.typeMetadata,
    fetchStatusList: example
      ? async () => exampleStatus
      : async (uri) => {
        if (!HTTPS.test(uri)) throw new Error('the status list is not at an https address');
        return net.fetchText(uri, STATUS_LIST_MEDIA_TYPE);
      },
    // OBT-RCP-10-07: a CRL is read at its certificate's distribution point (https only; a CRL host that does not allow
    // the page leaves the check not made, never passed). An example's CRL comes with it, as what its address holds: a
    // CRL passed along shows that a certificate was not revoked only when issued at or after the time checked.
    revocationLists: [],
    fetchCrl: example
      ? async (uri: string) => (uri === data.example.tsaCrlUri ? data.example.tsaCrl : data.example.crl)
      : async (uri: string) => {
        if (!HTTPS.test(uri)) throw new Error('the CRL is not at an https address');
        const got = await net.fetchBytes(uri, CRL_MEDIA_TYPE);
        if (!got) throw new Error('no CRL at that address');
        return got;
      },
    document: req.document?.bytes,
    timeStamp: stamp,
    timeStampAnchors: example ? [data.example.tsaRoot] : data.timeStampAuthorities.map((a) => a.der),
  });
  const index = result.issuer?.anchorIndex ?? -1;
  return { result, example, anchorName: index >= 0 ? names[index] ?? null : null, at, documentName: req.document?.name ?? null, stampSource, engineListing: data.engineListing };
}

// ── The answer, in words ──────────────────────────────────────────────────────

const STEP_LABEL = (F: FlowWords, id: StepId): string => F.steps[id];

/** Why a check stopped, by the failing step's code; the step's own detail follows where it says more. */
const failureOf = (F: FlowWords, code: string, detail: string): string => fillWord(F.failure[code] ?? F.failureDefault, { d: detail });

const dateTime = (F: FlowWords, at: Date, timeZone: string): string => new Intl.DateTimeFormat(F.dateLocale, {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone, timeZoneName: 'short',
}).format(at);

type Tone = 'ok' | 'warn' | 'bad';

/**
 * The steps that were not made and matter (Part 3 clause 8.2): all but the time stamp (none at hand yet: the chain is
 * checked now), the document when none is in hand (`not_run`) and an unknown issuer's revocation (no listed authority to
 * ask). A document in hand whose binding could not be confirmed matters: no tick.
 */
function unmadeOf(r: CheckResult): CheckStep[] {
  return r.steps.filter((s) => s.ok === null && !(s.id === 'binding' && s.code === 'not_run') && s.id !== 'timestamp'
    && !(s.id === 'revocation' && s.code === 'not_run'));
}

/** The answer the page shows as a green "Valid": valid, and every check that matters made (`unmadeOf`). */
function wholeValid(r: CheckResult): boolean {
  return r.verdict === 'valid' && unmadeOf(r).length === 0;
}

function verdictOf(F: FlowWords, W: (typeof RECEIPT_PAGE_WORDS)[SiteLang], o: CheckOutcome, timeZone: string): { tone: Tone; mark: string; title: string; line: string } {
  const r = o.result;
  const V = F.verdict;
  if (r.verdict === 'valid') {
    // A check that matters was not made: no tick, and not to be relied on until it is (Part 3 8.2, Part 6 5.1).
    if (unmadeOf(r).length > 0) return { tone: 'warn', mark: '!', title: V.validIncomplete, line: V.validIncompleteLine };
    return o.example
      ? { tone: 'ok', mark: '✓', title: V.validExample, line: fillWord(V.validExampleLine, { at: dateTime(F, o.at, timeZone) }) }
      : { tone: 'ok', mark: '✓', title: V.valid, line: V.validLine };
  }
  if (r.verdict === 'unknown_issuer') {
    return { tone: 'warn', mark: '?', title: V.unknownIssuer, line: V.unknownIssuerLine };
  }
  if (r.verdict === 'do_not_rely') {
    // Revoked after the time the receipt states, with no time stamp from before (Part 3 OBT-RCP-10-07): say why.
    if (r.steps.some((x) => x.id === 'revocation' && x.code === 'revoked_time_unproven')) {
      return { tone: 'bad', mark: '!', title: V.sealRevokedLater, line: V.sealRevokedLaterLine };
    }
    // An expired seal with no time stamp (Part 3 OBT-RCP-10-04): say why.
    if (r.steps.some((x) => x.id === 'header' && x.code === 'seal_expired')) {
      return { tone: 'bad', mark: '!', title: V.sealExpiredSince, line: V.sealExpiredSinceLine };
    }
    // No step failed, and a check that matters was not made: the checker does not rely on the receipt until it is
    // (Part 6 OBT-CHK-5.1-04). The same words as a "valid" with such a step: not fully checked.
    if (!r.steps.some((x) => x.ok === false) && unmadeOf(r).length > 0) {
      return { tone: 'warn', mark: '!', title: V.validIncomplete, line: V.validIncompleteLine };
    }
    const s = (r.status ?? 'unknown') as Exclude<ReceiptStatusWord, 'valid'>;
    return { tone: 'bad', mark: '!', title: s === 'unknown' ? V.statusUnknown : W.status[s], line: W.statusLine[s] ?? W.statusLine.unknown };
  }
  // The step that made it "not valid". An unknown issuer alone reads "signed by an unknown issuer", so it is named
  // only when no other step failed.
  const failed = r.steps.find((s) => s.ok === false && !(s.id === 'header' && s.code === 'unknown_issuer')) ?? r.steps.find((s) => s.ok === false);
  const why = failed ? failureOf(F, failed.code, failed.detail.replace(/\.$/, '')) : V.couldNotCheck;
  return { tone: 'bad', mark: '✗', title: V.notValid, line: why };
}

function stepOf(r: CheckResult, id: StepId): CheckStep | undefined {
  return r.steps.find((s) => s.id === id);
}

/** The time stamp's facts row: when and by whom, or why it is not relied on, or why there is none. */
function stampRowOf(F: FlowWords, o: CheckOutcome, timeZone: string, sandbox = false): string {
  const step = stepOf(o.result, 'timestamp');
  const A = F.facts;
  if (o.result.timeStamp) return fillWord(A.stampAt, { at: dateTime(F, new Date(o.result.timeStamp.at), timeZone), tsa: o.result.timeStamp.tsa });
  if (step?.ok === false) return `${step.detail} ✗`;
  if (step?.code === 'unknown_tsa') return A.stampUnknownTsa;
  if (step?.code === 'unsupported_timestamp') return A.stampUnsupported;
  if (step?.code === 'stamp_expired') return A.stampExpired;
  if (step?.code === 'stamp_revoked') return A.stampRevoked;
  if (step?.code === 'stamp_not_checked') return A.stampNotChecked;
  return {
    not_stamped_yet: A.stampNotYet,
    unreachable: A.stampUnreachable,
    none: sandbox ? A.stampNoneTry : A.stampNone,
    example: A.stampNoneShort, address: A.stampNoneShort, file: A.stampNoneShort,
  }[o.stampSource];
}

function factsOf(F: FlowWords, W: (typeof RECEIPT_PAGE_WORDS)[SiteLang], o: CheckOutcome, timeZone: string, sandbox = false): string {
  const r = o.result;
  const A = F.facts;
  const rows: [string, string][] = [];
  if (r.issuer) rows.push([A.sealedBy, [r.issuer.name, r.issuer.id].filter(Boolean).join(', ') || A.noOrgName]);
  const header = stepOf(r, 'header');
  // A tick only when the header step passed: a seal that expired since, with no time stamp at hand, was not checked.
  if (header) rows.push([A.chain, o.anchorName ? `${fillWord(A.chainTo, { name: o.anchorName })}${header.ok ? ' ✓' : ''}` : header.code === 'unknown_issuer' ? A.chainNone : header.ok ? header.detail : `${header.detail} ✗`]);
  const stampStep = stepOf(r, 'timestamp');
  if (stampStep && (r.verdict !== 'not_valid' || stampStep.ok === false)) rows.push([A.stamp, stampRowOf(F, o, timeZone, sandbox)]);
  const status = stepOf(r, 'status');
  // A tick only under the green "Valid" answer (the verdict's own rule, `wholeValid`): "valid" on the list beside "Not
  // valid" or "Not fully checked" is the list's word, never the receipt's.
  const whole = wholeValid(r);
  if (status) {
    rows.push([A.status, r.status
      ? `${W.status[r.status as ReceiptStatusWord]}${r.statusListIat ? fillWord(A.statusList, { at: dateTime(F, new Date(r.statusListIat * 1000), timeZone) }) : ''}${r.status === 'valid' ? (whole ? ' ✓' : '') : ' ✗'}`
      : status.ok === false ? `${status.detail} ✗`
        : status.code === 'list_seal_revoked' ? A.statusListSealRevoked
          : status.code === 'list_seal_not_checked' ? A.statusListSealNotChecked
            : status.code === 'list_expired' ? A.statusListExpired
              : status.code === 'list_not_yet' ? A.statusListNotYet : A.statusNotRead]);
  }
  const binding = stepOf(r, 'binding');
  if (binding) {
    const name = o.documentName ? `${o.documentName}: ` : '';
    rows.push([A.doc, binding.ok === true ? fillWord(A.docSame, { name })
      : binding.code === 'other_document' ? fillWord(A.docOther, { name })
        : binding.code === 'gobl_unconfirmed' ? fillWord(A.docGoblUnconfirmed, { name })
          : binding.code === 'gobl_rules_off' || binding.code === 'einvoice_mismatch' || binding.code === 'xml_unreadable' ? `${name}${binding.detail} ✗` : sandbox ? A.docNoneTry : A.docNone]);
  }
  return `<dl class="facts">${rows.map(([k, v]) => `<dt>${escapeHtmlValue(k)}</dt><dd>${escapeHtmlValue(v)}</dd>`).join('')}</dl>`;
}

/**
 * Where each step of the check is in the specification: its number in the list of Part 3 clause 8.2 (whose heading's
 * anchor is `clause-8.2`, by specMarkdown.ts headingIdOf). The time stamp and the chain's revocation are both step 4,
 * the disclosures and the claims both step 5.
 */
export const STEP_IN_PART3: Readonly<Record<StepId, number>> = {
  parse: 1, header: 2, signature: 3, timestamp: 4, revocation: 4, disclosures: 5, claims: 5, type: 6, time: 7, status: 8, binding: 9,
};
export const PART3_CHECK_ADDRESS = '/spec/part-3#clause-8.2';

/** The steps, each with its answer; with `codes`, each also with its code and a link to its step in Part 3 clause 8.2. */
function stepsOf(F: FlowWords, r: CheckResult, codes = false): string {
  const items = STEP_IDS.map((id): ShownStep => {
    const s = stepOf(r, id);
    const [mark, tone, detail]: [string, StepTone, string] = !s ? [NOT_REACHED, 'skip', F.render.notReached] : s.ok === true ? ['✓', 'ok', s.detail] : s.ok === false ? ['✗', 'bad', s.detail] : ['–', 'skip', s.detail];
    const more = !codes ? '' : `<br><span class="c">${s ? `<code>${escapeHtmlValue(s.code)}</code>, ` : ''}<a href="${PART3_CHECK_ADDRESS}">${escapeHtmlValue(fillWord(F.render.rule, { n: String(STEP_IN_PART3[id]) }))}</a></span>`;
    return { tone, mark, html: `<b>${escapeHtmlValue(STEP_LABEL(F, id))}</b><br><span class="d">${escapeHtmlValue(detail)}</span>${more}` };
  });
  return stepsHtml(items, F.fold);
}

/** The answer card: the verdict, the facts, what was not checked, the receipt in words, how it was checked, the JSON. */
/**
 * The options of "Try a part" (tryFlow.ts): `stepsOpen` shows the steps open, each with its code and its place in Part 3;
 * `jsonOpen` opens the disclosed details; `sandbox` leaves out what only the checker section has (pasting an address,
 * dropping a file) and the card's own live region (the tab says the verdict and its lesson in one short line).
 */
export interface OutcomeOptions { stepsOpen?: boolean; jsonOpen?: boolean; sandbox?: boolean }

/** The verdict's title and line, in the page's language: what the answer card's header says. */
export function verdictWordsOf(o: CheckOutcome, timeZone: string, lang: SiteLang = 'en'): { title: string; line: string } {
  const v = verdictOf(SITE_WORDS[lang].flow, RECEIPT_PAGE_WORDS[lang], o, timeZone);
  return { title: v.title, line: v.line };
}

export function renderOutcome(o: CheckOutcome, timeZone: string, lang: SiteLang = 'en', opts: OutcomeOptions = {}): string {
  const F = SITE_WORDS[lang].flow;
  const W = RECEIPT_PAGE_WORDS[lang];
  const r = o.result;
  const v = verdictOf(F, W, o, timeZone);
  // The time stamp and the binding have their own facts rows; the rest that did not run are named once here.
  // An unknown issuer's revocation was never asked (no listed authority): the verdict says so, not "could not be read".
  const notRun = r.verdict === 'not_valid' ? [] : unmadeOf(r)
    .map((s) => F.notRunCode[s.code as keyof typeof F.notRunCode] ?? F.notRun[s.id] ?? STEP_LABEL(F, s.id).toLowerCase());
  const sealed = stepOf(r, 'signature')?.ok === true && stepOf(r, 'disclosures')?.ok === true && r.claims !== null;
  // The receipt's badge says "Valid" only under the green "Valid" answer; a status that is not valid keeps its badge
  // (it agrees with "Do not rely").
  const badge = r.status === 'valid' && !wholeValid(r) ? null : (r.status as ReceiptStatusWord | null) ?? null;
  const view = sealed
    ? renderReceiptBody({ status: badge, holder: r.issuer?.name ?? '', claims: r.claims as Record<string, unknown> }, lang, F.viewLocale, timeZone, { zoneName: true, footer: false, format: REFERENCE_RECEIPT_FORMAT, engineListing: o.engineListing })
    : '';
  const card = !view ? '' : r.verdict === 'unknown_issuer'
    ? `<details class="said"><summary>${escapeHtmlValue(F.render.unknownIssuerSays)}</summary><div class="rv">${view}</div></details>`
    : `<div class="rv">${view}</div>`;
  return `<article class="answer tone-${v.tone}"${opts.sandbox ? '' : ' aria-live="polite"'}>`
    + `<header class="verdict"><span class="mark" aria-hidden="true">${escapeHtmlValue(v.mark)}</span><div><h3>${escapeHtmlValue(v.title)}</h3><p>${escapeHtmlValue(v.line)}</p></div></header>`
    + factsOf(F, W, o, timeZone, opts.sandbox === true)
    + (notRun.length ? `<p class="notrun">${escapeHtmlValue(fillWord(F.render.notChecked, { list: notRun.join('; ') }))}</p>` : '')
    + card
    + `<details class="how"${opts.stepsOpen ? ' open' : ''}><summary>${escapeHtmlValue(F.render.how)}</summary>${stepsOf(F, r, opts.stepsOpen === true)}</details>`
    + (sealed ? `<details class="json"${opts.jsonOpen ? ' open' : ''}><summary>${escapeHtmlValue(F.render.json)}</summary><pre>${escapeHtmlValue(JSON.stringify(r.claims, null, 2))}</pre></details>` : '')
    + '</article>';
}

/** A problem before any check (nothing pasted, an address that did not answer): one plain line. */
export function renderProblem(message: string, lang: SiteLang = 'en'): string {
  return `<article class="answer tone-warn" aria-live="polite"><header class="verdict"><span class="mark" aria-hidden="true">?</span><div><h3>${escapeHtmlValue(SITE_WORDS[lang].flow.render.nothingYet)}</h3><p>${escapeHtmlValue(message)}</p></div></header></article>`;
}
