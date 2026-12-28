/**
 * "TRY A PART" ON THE OBT LANDING PAGE, THE DEAL STEPS TAB: the business of the key tab (tryKeyData.json) sells a
 * translation to a buyer, in four signed steps (OBT Part 11, the shape of Annex A.8): the seller's quote, the buyer's
 * accept, the seller's deliver, the buyer's confirm. The seller signs with its holder key; the buyer is a key made here
 * for each try, its key digest a stand-in for its Business Key (as the step vectors do). Each step is checked by the
 * business that gets it, with that business's own record, by the real checkStep (Part 11 clause 9). A break changes one
 * thing; the deal stops at the first step its receiver refuses. No DOM here (page.ts wires it), so a test runs every
 * break in Node. Nothing is sent.
 */
import { checkKey, keyDigestOf } from '@openbusinesstrust/checker';
import { checkStep, stepDigestOf, type StepCheckOptions, type StepCheckResult, type StepKeySigner } from '@openbusinesstrust/checker/step';
import { claimsOf } from '@openbusinesstrust/checker/claim';
import { checkKeyClaims } from '@openbusinesstrust/receipt-rules/key-check';
import { escapeHtmlValue } from '@openbusinesstrust/receipt-rules/view';
import { EXAMPLE_ISSUERS, EXAMPLE_POLICIES } from './checkerFlow.js';
import { fillWord, SITE_WORDS, type SiteLang } from './siteWords.js';
import { shownKey, type KeyFact, type TryKeyData } from './tryKeyFlow.js';
import { STEP_TRY_WORDS, type StepTryWords } from './tryStepWords.js';
import { NOT_REACHED, stepsHtml, type ShownStep, type StepTone } from './stepsView.js';

/** The deal's steps, in their order (Annex A.8). */
export const DEAL_STEPS = ['quote', 'accept', 'deliver', 'confirm'] as const;
export type DealStep = (typeof DEAL_STEPS)[number];

/** The breaks, in the order the page lists them. Each one changes one thing, and one row of clause 9 refuses it. */
export const STEP_BREAKS = [
  'nothing', 'change_price', 'other_terms', 'after_key', 'late_accept', 'closed', 'not_for_us', 'buyer_delivers', 'second_deliver', 'other_deal',
] as const;
export type StepBreak = (typeof STEP_BREAKS)[number];

/** The quote's price, its currency and its law: an example (Annex A.8 has a translated catalogue too). */
const AMOUNT = '1200.00';
const CHANGED_AMOUNT = '120.00';
const CURRENCY = 'EUR';
/** The terms document both businesses hold (OBT-TRM-6.3-01). "Other terms": the buyer holds a copy with one word changed. */
export const TERMS_TEXT = 'Terms of the example deal (not real)\n\n1. The seller translates the product catalogue into Portuguese.\n2. Delivery within 30 days of the accept.\n3. Payment within 30 days of the confirm.\n';
const OTHER_TERMS_TEXT = TERMS_TEXT.replace('30 days of the confirm', '90 days of the confirm');

/** One step of the deal: what was signed, who checked it, and the answer. `result` is null for a step not made. */
export interface DealStepTry {
  step: DealStep;
  /** The side that signed it and the side that got and checked it. */
  from: 'seller' | 'buyer';
  to: 'seller' | 'buyer';
  compact: string | null;
  payload: Record<string, unknown> | null;
  receivedAt: number | null;
  result: StepCheckResult | null;
}

/** What one try did and what the checks said. */
export interface StepTry {
  kind: StepBreak;
  steps: DealStepTry[];
  /** The verdict of the seller's Business Key (the key tab's), checked at the moment of the try. */
  keyVerdict: string;
  seller: string | null;
  /**
   * The identifiers (tax_id, vat_id, euid, lei) the seller's key showed the buyer in this deal, each only when shown;
   * null when the key is not valid. The Parts tab holds a part against them (row 9-13, rule 7).
   */
  sellerIds: Record<string, string> | null;
  /** The quote as its receiver got it: the price, and the end of its offer. */
  amount: string;
  currency: string;
  until: number;
  at: Date;
}

const enc = new TextEncoder();
const toB64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const textB64url = (s: string): string => toB64url(enc.encode(s));
const ES256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const sha256 = async (b: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
const DAY = 86400;

/**
 * A step in its compact form: header exactly alg ES256 and typ obt-step+jwt (OBT-TRM-6.1-02). The step is written by its
 * members; it is signed in its two levels (Part 0 clause 9.1: `iat` and `status` at the top, the others in `obt`).
 */
async function signStep(members: Record<string, unknown>, key: CryptoKey): Promise<string> {
  const { iat, status, ...own } = members;
  const payload = claimsOf({ iat, ...(status !== undefined ? { status } : {}) }, own);
  const input = `${textB64url(JSON.stringify({ alg: 'ES256', typ: 'obt-step+jwt' }))}.${textB64url(JSON.stringify(payload))}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(input)));
  return `${input}.${toB64url(sig)}`;
}

/** The payload of a step in its compact form. */
const payloadOf = (compact: string): Record<string, unknown> => JSON.parse(new TextDecoder().decode(
  Uint8Array.from(atob(compact.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
)) as Record<string, unknown>;

/** "Change the price after it is signed": the quote's amount changed in the payload, its header and signature kept. */
export function changedPrice(compact: string): string {
  const [h, , s] = compact.split('.');
  const body = payloadOf(compact);
  (body.obt as Record<string, unknown>).amount = CHANGED_AMOUNT;
  return [h, textB64url(JSON.stringify(body)), s].join('.');
}

/** A key digest that stands for a Business Key: obt-key:sha256: and the SHA-256 of the key's RFC 7638 form. */
export async function standInDigest(jwk: JsonWebKey): Promise<string> {
  return `obt-key:sha256:${toB64url(await sha256(enc.encode(`{"crv":"P-256","kty":"EC","x":"${jwk.x}","y":"${jwk.y}"}`)))}`;
}

/** A deal identifier: 16 random bytes (OBT-TRM-5.2-01). */
const dealId = (): string => toB64url(crypto.getRandomValues(new Uint8Array(16)));

/**
 * The times of the deal, counted back from the moment of the check: the quote 18 minutes before, the accept 14, the
 * deliver 6, the confirm 2; each got one minute after it was signed. So every step is got while the seller's key is
 * valid and its status list is in force (the key tab's key starts 30 minutes before the check, its list 20: 9-03 asks a
 * valid key when the step was received). The quote is open for 30 days; "accept it late": it closed two minutes before
 * the accept arrived.
 */
export function dealTimesOf(t: number, kind: StepBreak, keyExp: number): { iat: Record<DealStep, number>; until: number } {
  const iat = { quote: t - 18 * 60, accept: t - 14 * 60, deliver: t - 6 * 60, confirm: t - 2 * 60 };
  const until = kind === 'after_key' ? keyExp + DAY : kind === 'late_accept' ? iat.accept - 60 : iat.quote + 30 * DAY;
  return { iat, until };
}

/**
 * The example business sells to a buyer in four steps, broken one way; each receiver checks its step with checkStep.
 * `parts`: the part digests the seller's deliver names (Part 11 clause 8.8, the Parts tab), sorted; none by default.
 * `sellerShows`: the facts the seller's key shows the buyer; its name only by default.
 */
export async function tryDeal(kind: StepBreak, keyData: TryKeyData, extra: { parts?: readonly string[]; sellerShows?: readonly KeyFact[] } = {}): Promise<StepTry> {
  const at = new Date(keyData.now);
  const t = Math.floor(at.getTime() / 1000);

  // The seller's Business Key, checked as the key tab checks it: the caller of checkStep holds a valid key (9-03).
  const key = await checkKey(shownKey(keyData.key, extra.sellerShows ?? ['name']), {
    trustAnchors: [keyData.root], trustAnchorIssuers: [EXAMPLE_ISSUERS], trustAnchorPolicies: [EXAMPLE_POLICIES], now: at,
    checkClaims: (claims) => checkKeyClaims(claims), typeMetadata: keyData.typeMetadata,
    fetchStatusList: async () => keyData.status.valid, revocationLists: [], fetchCrl: async () => keyData.crl.valid,
  });
  const claims = (key.claims ?? {}) as { exp?: number; business?: Record<string, unknown> & { name?: string }; cnf?: { jwk?: JsonWebKey } };
  const shownIds = Object.fromEntries(['tax_id', 'vat_id', 'euid', 'lei']
    .filter((n) => typeof claims.business?.[n] === 'string').map((n) => [n, claims.business?.[n] as string]));
  const keyExp = Number(claims.exp);
  // The page signs with the example's holder key; the receivers know the seller only by the key it checked: the public
  // key is the checked key's cnf, and a key that is not valid gives no signer, so its steps are refused (no_key, 9-03).
  const sellerKey = await crypto.subtle.importKey('jwk', keyData.holderKey, ES256, false, ['sign']);
  const S = await keyDigestOf(keyData.key);
  const cnf = claims.cnf?.jwk;
  const seller: StepKeySigner | undefined = key.verdict === 'valid' && cnf
    ? { keyDigest: S, publicKey: { kty: cnf.kty, crv: cnf.crv, x: cnf.x, y: cnf.y }, exp: keyExp }
    : undefined;
  // The buyer: a key made here for each try. Its Business Key is not made: its digest stands for one, and its end is the seller's.
  const buyerPair = await crypto.subtle.generateKey(ES256, false, ['sign', 'verify']);
  const buyerPublic = await crypto.subtle.exportKey('jwk', buyerPair.publicKey);
  const buyer: StepKeySigner = { keyDigest: await standInDigest(buyerPublic), publicKey: { kty: 'EC', crv: 'P-256', x: buyerPublic.x, y: buyerPublic.y }, exp: keyExp };
  const another = await standInDigest(await crypto.subtle.exportKey('jwk', (await crypto.subtle.generateKey(ES256, false, ['sign', 'verify'])).publicKey));

  const deal = dealId();
  const terms = enc.encode(TERMS_TEXT);
  const termsDigest = `sha256:${toB64url(await sha256(terms))}`;
  const { iat, until } = dealTimesOf(t, kind, keyExp);
  const B = buyer.keyDigest;

  const steps: DealStepTry[] = [];
  let stopped = false;
  /** Sign a step, then its receiver checks it; after a refusal no step is made. */
  const run = async (step: DealStep, from: 'seller' | 'buyer', to: 'seller' | 'buyer', payload: Record<string, unknown>, options: (compact: string) => Omit<StepCheckOptions, 'receivedAt'>, edit?: (c: string) => string): Promise<DealStepTry> => {
    if (stopped) {
      const none: DealStepTry = { step, from, to, compact: null, payload: null, receivedAt: null, result: null };
      steps.push(none);
      return none;
    }
    const signed = await signStep(payload, from === 'seller' ? sellerKey : buyerPair.privateKey);
    const compact = edit ? edit(signed) : signed;
    const receivedAt = (payload.iat as number) + 60;
    const result = await checkStep(compact, { receivedAt, ...options(compact) });
    if (!result.ok) stopped = true;
    // The payload as the receiver got it (after a break that changed it).
    const made: DealStepTry = { step, from, to, compact, payload: payloadOf(compact), receivedAt, result };
    steps.push(made);
    return made;
  };

  // The quote: the seller to the buyer. The buyer checks it with the terms document it holds (9-08).
  const quote = await run('quote', 'seller', 'buyer', {
    kind: 'quote', deal, from: S, to: B, terms: { digest: termsDigest, media_type: 'text/plain' }, amount: AMOUNT, currency: CURRENCY,
    governing_law: 'PT', until, iat: iat.quote,
  }, () => ({ signer: seller, own: [B], record: { seller: S, dealHeld: false }, terms: kind === 'other_terms' ? enc.encode(OTHER_TERMS_TEXT) : terms }),
  kind === 'change_price' ? changedPrice : undefined);

  // The accept: the buyer to the seller, over the quote. The seller's record says whether its quote is still open
  // (8.2-02): not after its until ("accept it late"), and not once the buyer answered it ("a quote already answered":
  // the buyer's own offer closed it; a first quote has no later step of its seller in version 0, clause 4.4).
  const quoteDigest = quote.compact ? await stepDigestOf(quote.compact) : '';
  const accept = await run('accept', 'buyer', 'seller', {
    kind: 'accept', deal, answers: quoteDigest, from: B, to: kind === 'not_for_us' ? another : S, iat: iat.accept,
  }, () => ({ signer: buyer, own: [S], answered: quote.compact ?? '', record: { seller: S, answeredOpen: kind !== 'closed' && kind !== 'late_accept' } }));

  // The deliver: the seller to the buyer, over the buyer's own accept; the agreed terms are the quote's (8.3-02).
  // "The buyer signs the deliver": the buyer's key signs a deliver to the seller, who checks it.
  const acceptDigest = accept.compact ? await stepDigestOf(accept.compact) : '';
  const byBuyer = kind === 'buyer_delivers';
  const deliver = await run('deliver', byBuyer ? 'buyer' : 'seller', byBuyer ? 'seller' : 'buyer', {
    kind: 'deliver', deal, answers: acceptDigest, from: byBuyer ? B : S, to: byBuyer ? S : B,
    ...(extra.parts ? { parts: [...extra.parts] } : {}), iat: iat.deliver,
  }, () => ({
    signer: byBuyer ? buyer : seller, own: [byBuyer ? S : B], answered: accept.compact ?? '',
    record: { seller: S, agreed: quote.compact ?? '', otherDeliver: kind === 'second_deliver' },
  }));

  // The confirm: the buyer to the seller, over the deliver.
  const deliverDigest = deliver.compact ? await stepDigestOf(deliver.compact) : '';
  await run('confirm', 'buyer', 'seller', {
    kind: 'confirm', deal: kind === 'other_deal' ? dealId() : deal, answers: deliverDigest, from: B, to: S, iat: iat.confirm,
  }, () => ({ signer: buyer, own: [S], answered: deliver.compact ?? '', record: { seller: S, otherConfirm: false } }));

  return {
    kind, steps, keyVerdict: key.verdict, seller: typeof claims.business?.name === 'string' ? claims.business.name : null,
    sellerIds: key.verdict === 'valid' ? shownIds : null,
    amount: kind === 'change_price' ? CHANGED_AMOUNT : AMOUNT, currency: CURRENCY, until, at,
  };
}

// ── The answer, in words ──────────────────────────────────────────────────────

export const PART11_ADDRESS = '/spec/part-11';
/** A step that passed links to clause 9 as a whole; a refused one to the row that refused it. */
export const CLAUSE9_ANCHOR = 'clause-9';

type Tone = 'ok' | 'bad';

/** The first step a receiver refused, if any. */
function refusedOf(o: StepTry): DealStepTry | undefined {
  return o.steps.find((s) => s.result && !s.result.ok);
}

/** Why a receiver refused a step, in the page's language; a code the words do not name says the checker's own words. */
function refusalOf(W: StepTryWords, r: Extract<StepCheckResult, { ok: false }>): string {
  return fillWord((W.failure as Record<string, string>)[r.code] ?? W.failure.other, { d: r.detail.replace(/\.$/, '') });
}

function stepVerdictOf(W: StepTryWords, o: StepTry): { tone: Tone; mark: string; title: string; line: string } {
  const bad = refusedOf(o);
  if (!bad || !bad.result || bad.result.ok) {
    const whole = o.steps.every((s) => s.result?.ok === true && s.result.complete);
    return whole ? { tone: 'ok', mark: '✓', title: W.verdict.valid, line: W.verdict.validLine } : { tone: 'bad', mark: '!', title: W.verdict.notValid, line: W.verdict.notChecked };
  }
  return { tone: 'bad', mark: '✗', title: W.verdict.notValid, line: refusalOf(W, bad.result) };
}

/** The deal's rows: the two businesses, the price and the end of the offer as the quote states them, the moment. */
function stepRowsOf(W: StepTryWords, o: StepTry, lang: SiteLang): string {
  const A = W.rows;
  const locale = SITE_WORDS[lang].flow.dateLocale;
  const moment = (s: number | Date, withTime: boolean): string => new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' } : {}),
  } as Intl.DateTimeFormatOptions).format(typeof s === 'number' ? new Date(s * 1000) : s);
  const price = new Intl.NumberFormat(locale, { style: 'currency', currency: o.currency }).format(Number(o.amount));
  const dl = (rows: [string, string][]): string => `<dl class="facts">${rows.map(([k, v]) => `<dt>${escapeHtmlValue(k)}</dt><dd>${escapeHtmlValue(v)}</dd>`).join('')}</dl>`;
  return dl([
    [A.seller, o.seller ?? A.hidden], [A.buyer, A.buyerValue], [A.price, price], [A.until, moment(o.until, true)], [A.checkedAt, moment(o.at, true)],
  ]);
}

/** The steps of the deal, each with who signed it, who got it and when, its answer, its code and its row of clause 9. */
function dealStepsOf(W: StepTryWords, o: StepTry, lang: SiteLang): string {
  const timeOf = (s: number): string => new Intl.DateTimeFormat(SITE_WORDS[lang].flow.dateLocale, {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC', timeZoneName: 'short',
  } as Intl.DateTimeFormatOptions).format(new Date(s * 1000));
  const items = o.steps.map((s): ShownStep => {
    const r = s.result;
    const [mark, tone, detail]: [string, StepTone, string] = !r ? [NOT_REACHED, 'skip', W.notMade]
      : r.ok ? (r.complete ? ['✓', 'ok', W.passed] : ['!', 'skip', W.verdict.notChecked])
        : ['✗', 'bad', refusalOf(W, r)];
    const sides = { from: W.sides[s.from], to: W.sides[s.to] };
    const who = s.receivedAt === null ? fillWord(W.who, sides) : fillWord(W.whoAt, { ...sides, t: timeOf(s.receivedAt) });
    const row = r && !r.ok ? r.rule : CLAUSE9_ANCHOR;
    const label = r && !r.ok ? fillWord(W.rule, { id: r.rule }) : W.clause9;
    const more = r ? `<br><span class="c"><code>${escapeHtmlValue(r.code)}</code>, <a href="${PART11_ADDRESS}#${row}">${escapeHtmlValue(label)}</a></span>` : '';
    return { tone, mark, html: `<b>${escapeHtmlValue(W.kinds[s.step])}</b> <span class="d">${escapeHtmlValue(who)}</span><br><span class="d">${escapeHtmlValue(detail)}</span>${more}` };
  });
  return stepsHtml(items, SITE_WORDS[lang].flow.fold);
}

/**
 * The answer of the deal steps tab: what the break shows, then the card: the verdict, the deal's rows, the four steps
 * open with their codes and rows of Part 11 clause 9, and the payloads the steps carried. No live region of its own:
 * the page's #try-said hears `said`, the verdict and the lesson in one short line.
 */
export function renderStepTry(o: StepTry, lang: SiteLang = 'en'): { html: string; said: string } {
  const W = STEP_TRY_WORDS[lang];
  const v = stepVerdictOf(W, o);
  // A seller key that is not valid: no step is taken, whatever the break; the page's own key never gives it.
  const word = o.keyVerdict === 'valid' ? W.lesson[o.kind] : W.failure.no_key;
  const payloads = o.steps.filter((s) => s.payload).map((s) => s.payload);
  const card = `<article class="answer tone-${v.tone}">`
    + `<header class="verdict"><span class="mark" aria-hidden="true">${escapeHtmlValue(v.mark)}</span><div><h3>${escapeHtmlValue(v.title)}</h3><p>${escapeHtmlValue(v.line)}</p></div></header>`
    + stepRowsOf(W, o, lang)
    + `<details class="how" open><summary>${escapeHtmlValue(W.how)}</summary>${dealStepsOf(W, o, lang)}</details>`
    + `<details class="json"><summary>${escapeHtmlValue(W.json)}</summary><pre>${escapeHtmlValue(JSON.stringify(payloads, null, 2))}</pre></details>`
    + '</article>';
  return { html: `<p class="lesson">${escapeHtmlValue(word)}</p>${card}`, said: `${v.title}. ${word}` };
}
