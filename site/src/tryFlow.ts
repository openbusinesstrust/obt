/**
 * "TRY A PART" ON THE OBT LANDING PAGE, THE RECEIPT TAB: take the example receipt, break it in one named way, and run
 * the real check on it (runCheck of checkerFlow.ts: packages/obt-checker with the issuer's claim rules, offline, against
 * the example authority). No DOM here (page.ts wires it), so a test runs every break in Node.
 *
 * A break changes one thing only: the receipt's text (a fact, a disclosure left out, a bit of the signature), or one
 * input of the check (the status the issuer gives, the moment of the check, the time stamp, the document in hand).
 * Nothing is sent: every input is the page's own example data.
 */
import { escapeHtmlValue } from '@openbusinesstrust/receipt-rules/view';
import { renderOutcome, runCheck, verdictWordsOf, type CheckOutcome, type Net, type SiteData } from './checkerFlow.js';
import { SITE_WORDS, fillWord, type SiteLang } from './siteWords.js';

/** The breaks, in the order the page lists them. */
export const RECEIPT_BREAKS = ['nothing', 'change_fact', 'hide_fact', 'change_signature', 'cancel', 'later', 'no_stamp', 'other_document'] as const;
export type ReceiptBreak = (typeof RECEIPT_BREAKS)[number];

/** How long after the example's moment the "later" break checks it: a day, well past its status list's two hours. */
export const LATER_S = 24 * 3600;

/** The document in hand for "another document": any bytes that are not the invoice the receipt names. */
export const OTHER_DOCUMENT = { name: 'another-invoice.pdf', bytes: new TextEncoder().encode('%PDF-1.7\nanother invoice\n') };

const fromB64url = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const toB64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** A disclosure of an object member, as RFC 9901 writes it: [salt, name, value]. Null for anything else. */
function memberOf(disclosure: string): [string, string, unknown] | null {
  try {
    const a: unknown = JSON.parse(new TextDecoder().decode(fromB64url(disclosure)));
    return Array.isArray(a) && a.length === 3 && typeof a[0] === 'string' && typeof a[1] === 'string' ? [a[0], a[1], a[2]] : null;
  } catch {
    return null;
  }
}

/** The receipt's text a break makes. Only three breaks change the text; the others change an input of the check. */
export function brokenCompact(compact: string, kind: ReceiptBreak): string {
  const [jws, ...rest] = compact.split('~');
  const disclosures = rest.filter((d) => d !== '');
  const join = (j: string, ds: string[]): string => [j, ...ds, ''].join('~');
  if (kind === 'change_fact') {
    // The first disclosed fact whose value is a text: its last character changes, its salt and name stay.
    const i = disclosures.findIndex((d) => typeof memberOf(d)?.[2] === 'string');
    if (i < 0) throw new Error('the example receipt discloses no text');
    const [salt, name, value] = memberOf(disclosures[i]) as [string, string, string];
    const last = value.slice(-1);
    const changed = value.slice(0, -1) + (last === '1' ? '2' : '1');
    const out = [...disclosures];
    out[i] = toB64url(new TextEncoder().encode(JSON.stringify([salt, name, changed])));
    return join(jws, out);
  }
  if (kind === 'hide_fact') {
    if (disclosures.length === 0) throw new Error('the example receipt has no disclosure');
    return join(jws, disclosures.slice(1));
  }
  if (kind === 'change_signature') {
    const [h, p, s] = jws.split('.');
    const sig = fromB64url(s);
    sig[sig.length >> 1] ^= 1;
    return join([h, p, toB64url(sig)].join('.'), disclosures);
  }
  return compact;
}

/** The disclosure "change_fact" and "hide_fact" act on, or null for the other breaks. */
function actedOn(compact: string, kind: ReceiptBreak): string | null {
  const disclosures = compact.split('~').slice(1).filter((d) => d !== '');
  if (kind === 'change_fact') return disclosures.find((d) => typeof memberOf(d)?.[2] === 'string') ?? null;
  if (kind === 'hide_fact') return disclosures[0] ?? null;
  return null;
}

/**
 * Where the fact a break acts on is in the receipt, as a path (`seller.tax_id`): the member's name after the names of
 * the objects that hold it. Found by the disclosure's digest (RFC 9901: SHA-256 of its text) in the `_sd` of the signed
 * claims, so the seller's tax number and the buyer's are never confused. Null for the breaks that act on no fact.
 */
export async function factPathOf(compact: string, kind: ReceiptBreak): Promise<string | null> {
  const disclosure = actedOn(compact, kind);
  const member = disclosure ? memberOf(disclosure) : null;
  if (!disclosure || !member) return null;
  const digest = toB64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(disclosure))));
  const payload: unknown = JSON.parse(new TextDecoder().decode(fromB64url(compact.split('~')[0].split('.')[1])));
  const find = (node: unknown, path: string[]): string[] | null => {
    if (!node || typeof node !== 'object') return null;
    const sd = (node as { _sd?: unknown })._sd;
    if (Array.isArray(sd) && sd.includes(digest)) return path;
    for (const [k, v] of Object.entries(node)) {
      const found = find(v, Array.isArray(node) ? path : [...path, k]);
      if (found) return found;
    }
    return null;
  };
  const at = find(payload, []);
  // The receipt's own members are in `obt` (Part 3 OBT-RCP-5.1-10); a path is named inside it, as the text names it.
  const inside = at && at[0] === 'obt' ? at.slice(1) : at;
  return inside ? [...inside, member[1]].join('.') : member[1];
}

/** The example receipt, broken one way, through the real check. */
export function tryReceipt(kind: ReceiptBreak, data: SiteData, net: Net): Promise<CheckOutcome> {
  const valid = data.example.receipts.valid;
  return runCheck({
    compact: brokenCompact(valid, kind),
    example: kind === 'cancel' ? 'cancelled' : 'valid',
    ...(kind === 'later' ? { laterS: LATER_S } : {}),
    ...(kind === 'no_stamp' ? { noStamp: true } : {}),
    ...(kind === 'other_document' ? { document: OTHER_DOCUMENT } : {}),
  }, data, net);
}

/**
 * The answer of the tab: what the break shows, in the page's words (the fact's path as code), then the answer card
 * with its steps open, each with its code and its step of Part 3 clause 8.2; for "hide a fact", the disclosed details
 * open too, where the fact is gone. `said` is the one short line a screen reader hears: the verdict and the lesson.
 */
export function renderTry(o: CheckOutcome, kind: ReceiptBreak, fact: string | null, timeZone: string, lang: SiteLang = 'en'): { html: string; said: string } {
  const word = SITE_WORDS[lang].flow.tryLesson[kind];
  const lesson = fillWord(escapeHtmlValue(word), { fact: `<code>${escapeHtmlValue(fact ?? '')}</code>` });
  const card = renderOutcome(o, timeZone, lang, { stepsOpen: true, jsonOpen: kind === 'hide_fact', sandbox: true });
  return { html: `<p class="lesson">${lesson}</p>${card}`, said: `${verdictWordsOf(o, timeZone, lang).title}. ${fillWord(word, { fact: fact ?? '' })}` };
}
