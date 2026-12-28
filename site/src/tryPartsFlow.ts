/**
 * "Try a part" on the OBT landing page, the Parts tab (OBT Part 11 clause 8.8 and row 9-13): the business of the key tab
 * (the seller) names its subcontractors in its `deliver`. Each subcontractor signed a part note for the seller with the
 * holder key of its own Business Key; the seller gives the buyer a parts file (each note with the presentation of the
 * key it names). The buyer checks the `deliver` (checkStep: a part never changes it), then each part (checkParts, the
 * rules of 9-13 in their order). A break changes the first part one way; the second, when there is one, is left as it
 * was. Nothing here touches the page: a test runs every break in Node.
 *
 * The keys are the page's examples (tryKeyData.json `parts`), under the key tab's example authority. A subcontractor's
 * own deal with the seller is not shown: the `for` of its note is made over a stand-in step digest, which no checker
 * opens (8.8-05).
 */
import { checkKey, keyDigestOf, type KeyCheckResult } from '@openbusinesstrust/checker';
import { checkParts, forDigestOf, partDigestOf, shownDigestOf, type PartResult, type PartsResult } from '@openbusinesstrust/checker/part';
import { claimsOf } from '@openbusinesstrust/checker/claim';
import { checkKeyClaims } from '@openbusinesstrust/receipt-rules/key-check';
import { escapeHtmlValue } from '@openbusinesstrust/receipt-rules/view';
import { EXAMPLE_ISSUERS, EXAMPLE_POLICIES } from './checkerFlow.js';
import { fillWord, SITE_WORDS, type SiteLang } from './siteWords.js';
import { shownKey, type KeyFact, type TryKeyData } from './tryKeyFlow.js';
import { PARTS_TRY_WORDS, type PartsTryWords } from './tryPartsWords.js';
import { dealTimesOf, standInDigest, tryDeal, type DealStepTry } from './tryStepFlow.js';
import { NOT_REACHED, stepsHtml, type ShownStep } from './stepsView.js';

/** The breaks, in the page's order: each changes the first part one way, and one rule of 9-13 refuses it. */
export const PART_BREAKS = [
  'nothing', 'no_file', 'to_itself', 'other_seller', 'expired', 'other_presentation', 'other_signer', 'key_cancelled', 'seller_signs', 'seller_itself',
] as const;
export type PartBreak = (typeof PART_BREAKS)[number];

/** What a subcontractor lets the seller pass on: its name and its tax number (rule 7 reads the tax number). */
export const PART_SHOWN: readonly KeyFact[] = ['name', 'tax_id'];
/** What the seller's key showed the buyer: its name and its tax number, the identifiers rule 7 holds a part against. */
export const SELLER_SHOWN: readonly KeyFact[] = ['name', 'tax_id'];

const DAY = 86400;
const enc = new TextEncoder();
const ES256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const toB64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const textB64url = (s: string): string => toB64url(enc.encode(s));
const random = (n: number): Uint8Array => crypto.getRandomValues(new Uint8Array(n));

/**
 * The end of a note, from the moment the buyer gets it: the start of a UTC day (8.8-05), the first day of the next
 * month, which tells nothing of the day of signing (8.8-07) and is long before the end of the subcontractor's key.
 * "An expired note": the start of the day of the moment, so it has ended when the buyer gets it.
 */
export function noteExpOf(moment: number, kind: PartBreak): number {
  if (kind === 'expired') return Math.floor(moment / DAY) * DAY;
  const d = new Date(moment * 1000);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000;
}

/** A part note's payload as signed, in its two levels (Part 0 clause 9.1: `exp` at the top, the others in `obt`). */
function partNoteAsSigned(members: Record<string, unknown>): Record<string, unknown> {
  const { exp, ...own } = members;
  return claimsOf({ exp }, own);
}

/** A part note in its compact form: header exactly alg ES256 and typ obt-part+jwt (OBT-TRM-8.8-05). */
async function signNote(payload: Record<string, unknown>, key: CryptoKey): Promise<string> {
  const input = `${textB64url(JSON.stringify({ alg: 'ES256', typ: 'obt-part+jwt' }))}.${textB64url(JSON.stringify(payload))}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(input)));
  return `${input}.${toB64url(sig)}`;
}

/** The value of one disclosed fact of a key presentation (`name`, or `business.name`), or null. */
export function shownValueOf(presentation: string, fact: KeyFact): string | null {
  for (const d of presentation.split('~').slice(1)) {
    if (d === '') continue;
    try {
      const [, name, value] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(d.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))) as [string, string, unknown];
      if ((name === fact || name === `business.${fact}`) && typeof value === 'string') return value;
    } catch { /* not a disclosure: skipped */ }
  }
  return null;
}

/** One part the seller names: its note, the key presentation beside it, its part digest, and the name that key shows. */
export interface PartMade {
  note: string;
  key: string;
  digest: string;
  payload: Record<string, unknown>;
  name: string | null;
  /** The salt of `for`: 128 bits, drawn for this one note; the subcontractor gives it to the seller (8.8-07, 8.8-09). */
  salt: string;
}

/** What one try did and what the checks said. */
export interface PartsTry {
  kind: PartBreak;
  /** Whether the seller names a second subcontractor, left as it was. */
  second: boolean;
  /** The seller's deliver, as the buyer got it and checked it (checkStep). */
  deliver: DealStepTry;
  /** The parts in the order the seller made them (the deliver lists their digests sorted, 5.3-35). */
  made: PartMade[];
  /** The parts file the seller gave the buyer, or null ("no parts file"). */
  file: { parts: Array<{ note: string; key: string }> } | null;
  /** The answer of checkParts, or null when the deliver did not pass (a part is read only over a passed deliver, 9-13). */
  result: PartsResult | null;
  seller: string | null;
  /** The identifiers the seller's key showed the buyer in the deal (rule 7 holds each part against them). */
  sellerIds: Array<Record<string, string>>;
  /** The moment of the parts check: when the buyer first held the deliver and the notes (9-13). */
  moment: number;
}

/**
 * The example deal, with the parts of its delivery, broken one way: the seller names one or two subcontractors, the
 * buyer checks the deliver, then each part.
 */
export async function tryParts(kind: PartBreak, second: boolean, keyData: TryKeyData): Promise<PartsTry> {
  const t = Math.floor(new Date(keyData.now).getTime() / 1000);
  const P = keyData.parts;
  const S = await keyDigestOf(keyData.key);
  // The moment of the parts check: when the buyer gets the deliver of the Deal steps tab's deal (one minute after it
  // is signed); the notes' ends are counted from it.
  const moment = dealTimesOf(t, 'nothing', 0).iat.deliver + 60;
  const exp = noteExpOf(moment, 'nothing');
  // Another business: a key made here, never shown (its digest only), for "a note for another seller" and "another signer".
  const other = await standInDigest(await crypto.subtle.exportKey('jwk', (await crypto.subtle.generateKey(ES256, false, ['sign', 'verify'])).publicKey));

  /** A part note of one key, for the seller, with the one change a break makes. */
  const noteOf = async (issued: { key: string; holderKey: JsonWebKey }, change: {
    to?: 'self' | 'other'; from?: 'other'; expired?: true; signWith?: JsonWebKey; entryShows?: readonly KeyFact[];
  } = {}): Promise<PartMade> => {
    const shown = shownKey(issued.key, PART_SHOWN);
    const from = await keyDigestOf(shown);
    const salt = toB64url(random(16));
    const payload: Record<string, unknown> = {
      from: change.from === 'other' ? other : from,
      to: change.to === 'self' ? from : change.to === 'other' ? other : S,
      exp: change.expired ? noteExpOf(moment, 'expired') : exp,
      shown: await shownDigestOf(shown),
      // The salt (128 bits, 8.8-05) and the step digest of the subcontractor's own deliver to the seller: a stand-in here.
      for: await forDigestOf(salt, `sha256:${toB64url(random(32))}`),
    };
    const signer = await crypto.subtle.importKey('jwk', change.signWith ?? issued.holderKey, ES256, false, ['sign']);
    const signed = partNoteAsSigned(payload);
    const note = await signNote(signed, signer);
    const key = change.entryShows ? shownKey(issued.key, change.entryShows) : shown;
    return { note, key, digest: await partDigestOf(note), payload: signed, name: shownValueOf(key, 'name'), salt };
  };

  const firstOf = (): Promise<PartMade> => {
    const sub = P.subcontractors[0];
    switch (kind) {
      case 'to_itself': return noteOf(sub, { to: 'self' });
      case 'other_seller': return noteOf(sub, { to: 'other' });
      case 'expired': return noteOf(sub, { expired: true });
      case 'other_presentation': return noteOf(sub, { entryShows: ['name'] });
      case 'other_signer': return noteOf(sub, { from: 'other' });
      case 'seller_signs': return noteOf(sub, { signWith: keyData.holderKey });
      case 'seller_itself': return noteOf(P.sellerSecond);
      default: return noteOf(sub);
    }
  };
  const made = [await firstOf(), ...(second ? [await noteOf(P.subcontractors[1])] : [])];
  const file = kind === 'no_file' ? null : { parts: made.map((m) => ({ note: m.note, key: m.key })) };

  // The deal of the Deal steps tab, with no break: the seller's key shows the buyer its name and tax number, and its
  // deliver names the parts, sorted (5.3-35).
  const deal = await tryDeal('nothing', keyData, { parts: made.map((m) => m.digest).sort(), sellerShows: SELLER_SHOWN });
  const deliver = deal.steps[2];
  if (deliver.receivedAt !== moment) throw new Error('the deal\'s times moved: the moment of the parts check is the deliver\'s');

  // Rule 7 holds a part against the identifiers the seller's key showed the buyer in this deal: the one check the
  // deal made of that key. Rule 5: each part's key at the moment, with no key binding (Part 1 clause 8.2, OBT-KEY-6.1-01).
  const sellerIds = deal.sellerIds ? [deal.sellerIds] : [];
  const status = kind === 'key_cancelled' ? P.cancelled : keyData.status.valid;
  const keyCheck = (presentation: string, at: number): Promise<KeyCheckResult> => checkKey(presentation, {
    trustAnchors: [keyData.root], trustAnchorIssuers: [EXAMPLE_ISSUERS], trustAnchorPolicies: [EXAMPLE_POLICIES], now: new Date(at * 1000),
    checkClaims: (claims) => checkKeyClaims(claims), typeMetadata: keyData.typeMetadata,
    fetchStatusList: async () => status, revocationLists: [], fetchCrl: async () => keyData.crl.valid,
  });

  // The part check reads only what checkStep gave for the deliver, and only when it passed (9-13).
  const result = deliver.result?.ok ? await checkParts(deliver.result, file, {
    moment, record: { sameBusiness: [] }, sellerIds, kept: [], checkKey: keyCheck,
  }) : null;
  return { kind, second, deliver, made, file, result, seller: deal.seller, sellerIds, moment };
}

// ── The answer, in words ──────────────────────────────────────────────────────

export const PART11_ADDRESS = '/spec/part-11';
/** Every part links to row 9-13, the row that holds the rules of a part. */
export const PART_ROW = 'OBT-TRM-9-13';

type Tone = 'ok' | 'bad';

/** Each made part's answer, in the order the seller made them. */
function answersOf(o: PartsTry): Array<{ part: PartMade; answer: PartResult | null }> {
  return o.made.map((part) => ({ part, answer: o.result?.parts.find((r) => r.digest === part.digest) ?? null }));
}

/** Why a part is not relied on, in the page's language; a code the words do not name says the checker's own words. */
function refusalOf(W: PartsTryWords, r: PartResult): string {
  return fillWord((W.failure as Record<string, string>)[r.code] ?? W.failure.other, { d: r.detail.replace(/\.$/, '') });
}

function verdictOf(W: PartsTryWords, o: PartsTry): { tone: Tone; mark: string; title: string; line: string } {
  if (!o.result) return { tone: 'bad', mark: '✗', title: W.verdict.notValid, line: W.verdict.deliverRefused };
  const bad = answersOf(o).find((a) => a.answer?.code !== 'ok');
  if (!bad) return { tone: 'ok', mark: '✓', title: W.verdict.valid, line: W.verdict.validLine };
  return { tone: 'bad', mark: '✗', title: W.verdict.notValid, line: bad.answer ? refusalOf(W, bad.answer) : W.verdict.deliverRefused };
}

/** The rows: the seller, the deliver's own check, and the moment of the parts check. */
function rowsOf(W: PartsTryWords, o: PartsTry, lang: SiteLang): string {
  const A = W.rows;
  const moment = new Intl.DateTimeFormat(SITE_WORDS[lang].flow.dateLocale, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC', timeZoneName: 'short',
  } as Intl.DateTimeFormatOptions).format(new Date(o.moment * 1000));
  const rows: [string, string][] = [
    [A.seller, o.seller ?? A.hidden],
    [A.deliver, o.deliver.result?.ok ? A.deliverPassed : A.deliverRefused],
    [A.checkedAt, moment],
  ];
  return `<dl class="facts">${rows.map(([k, v]) => `<dt>${escapeHtmlValue(k)}</dt><dd>${escapeHtmlValue(v)}</dd>`).join('')}</dl>`;
}

/** Each part with the name its key shows, its answer, its code and its rule of row 9-13. */
function partsOf(W: PartsTryWords, o: PartsTry, lang: SiteLang): string {
  const items = answersOf(o).map(({ part, answer }, i): ShownStep => {
    const title = fillWord(W.subcontractor, { n: String(i + 1) });
    const who = part.name ?? W.rows.hidden;
    if (!answer) {
      return { tone: 'skip', mark: NOT_REACHED, html: `<b>${escapeHtmlValue(title)}</b> <span class="d">${escapeHtmlValue(who)}</span><br><span class="d">${escapeHtmlValue(W.notChecked)}</span>` };
    }
    const ok = answer.code === 'ok';
    const label = answer.rule === null ? W.row : fillWord(W.rule, { n: String(answer.rule) });
    return { tone: ok ? 'ok' : 'bad', mark: ok ? '✓' : '✗', html: `<b>${escapeHtmlValue(title)}</b> <span class="d">${escapeHtmlValue(who)}</span>`
      + `<br><span class="d">${escapeHtmlValue(ok ? W.passed : refusalOf(W, answer))}</span>`
      + `<br><span class="c"><code>${escapeHtmlValue(answer.code)}</code>, <a href="${PART11_ADDRESS}#${PART_ROW}">${escapeHtmlValue(label)}</a></span>` };
  });
  return stepsHtml(items, SITE_WORDS[lang].flow.fold);
}

/**
 * The answer of the Parts tab: what the break shows, then the card: the verdict, the rows, each part open with its
 * code and rule of row 9-13, and the deliver and the parts file as the buyer got them. No live region of its own: the
 * page's #try-said hears `said`, the verdict and the lesson in one short line.
 */
export function renderPartsTry(o: PartsTry, lang: SiteLang = 'en'): { html: string; said: string } {
  const W = PARTS_TRY_WORDS[lang];
  const v = verdictOf(W, o);
  const word = W.lesson[o.kind];
  const card = `<article class="answer tone-${v.tone}">`
    + `<header class="verdict"><span class="mark" aria-hidden="true">${escapeHtmlValue(v.mark)}</span><div><h3>${escapeHtmlValue(v.title)}</h3><p>${escapeHtmlValue(v.line)}</p></div></header>`
    + rowsOf(W, o, lang)
    + `<details class="how" open><summary>${escapeHtmlValue(W.how)}</summary>${partsOf(W, o, lang)}</details>`
    + `<details class="json"><summary>${escapeHtmlValue(W.json)}</summary><pre>${escapeHtmlValue(JSON.stringify({ deliver: o.deliver.payload, partsFile: o.file }, null, 2))}</pre></details>`
    + '</article>';
  return { html: `<p class="lesson">${escapeHtmlValue(word)}</p>${card}`, said: `${v.title}. ${word}` };
}
