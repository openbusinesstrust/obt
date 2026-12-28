/**
 * "TRY A PART" ON THE OBT LANDING PAGE, THE BUSINESS KEY TAB: pick the facts the business shows, show the example key
 * to this page with a KB-JWT signed in the browser by its holder key (OBT Part 1 clause 8.1), break it in one named way,
 * and run the real check (checkKey of packages/obt-checker, with the key rules, offline, against the page's example
 * authority). No DOM here (page.ts wires it), so a test runs every break in Node.
 *
 * The example key, its holder key, its status lists and its CRLs are the page's own (site/src/tryKeyData.json, made
 * once with fresh keys): an example authority no issuer list names. A break changes one
 * thing only: what is shown (a fact changed after it was shown, no KB-JWT), who signs the KB-JWT and for whom (another
 * holder key, another checker, an older nonce), or one input of the check (the status, the CRL, the moment).
 * Nothing is sent: the checker's nonce is made here, fresh for each check, as a checker makes it (OBT-KEY-8-04).
 */
import { checkKey, KEY_STEP_IDS, type KeyCheckResult, type KeyStepId } from '@openbusinesstrust/checker';
import { checkKeyClaims } from '@openbusinesstrust/receipt-rules/key-check';
import { escapeHtmlValue } from '@openbusinesstrust/receipt-rules/view';
import { EXAMPLE_ISSUERS, EXAMPLE_POLICIES, fromBase64 } from './checkerFlow.js';
import { SITE_WORDS, fillWord, type SiteLang } from './siteWords.js';
import { KEY_CARD_FACTS, KEY_TRY_WORDS, keyFactValueOf, type KeyTryWords } from './tryKeyWords.js';
import { NOT_REACHED, stepsHtml, type ShownStep, type StepTone } from './stepsView.js';

/** The facts the visitor may show or hide, in the page's order: the hidden members of the example key (OBT-KEY-6.2-01). */
export const KEY_FACTS = ['name', 'tax_id', 'vat_id'] as const;
export type KeyFact = (typeof KEY_FACTS)[number];

/** The breaks, in the order the page lists them. */
export const KEY_BREAKS = ['nothing', 'change_fact', 'no_proof', 'other_holder', 'other_checker', 'old_nonce', 'cancel', 'seal_revoked', 'expired'] as const;
export type KeyBreak = (typeof KEY_BREAKS)[number];

/** The checker another KB-JWT names, for "show it to another checker". */
export const OTHER_CHECKER = 'https://other-checker.example';

/** The page's example key and what its check reads, as page.ts decodes them from the page's data. */
export interface TryKeyData {
  /** The checker this page plays: a KB-JWT for it names this in `aud`. */
  audience: string;
  /** The moment the example is checked at, and a day after the key's `exp` (the "a year later" break). */
  now: string;
  later: string;
  /** The example authority's root (DER): the one trust anchor of this tab. */
  root: Uint8Array;
  /** The key as issued (an SD-JWT, every disclosure, no KB-JWT). */
  key: string;
  /** The key's holder key, private part included: an example key made only for this page. */
  holderKey: JsonWebKey;
  /** The marker beside it: example only, published on purpose, never to be bound (OBT-KEY-7-07). */
  holderKeyNote: string;
  status: { valid: string; cancelled: string; later: string };
  crl: { valid: Uint8Array; sealRevoked: Uint8Array; later: Uint8Array };
  /** The key type's metadata (OBT Part 1 clause 6.3), the bytes its `vct#integrity` names. */
  typeMetadata: Uint8Array;
  /** The Parts tab's keys (tryPartsFlow.ts), under the same authority, read with `status.valid` and `crl.valid`. */
  parts: TryPartsKeys;
}

/** The Parts tab's keys: each key as issued (every disclosure, no KB-JWT) and its holder key, an example only (OBT-KEY-7-07). */
export interface TryPartsKeys {
  /** The two subcontractors of the example business. */
  subcontractors: Array<{ key: string; holderKey: JsonWebKey }>;
  /** A second key of the example business itself: the same business, the same tax number. */
  sellerSecond: { key: string; holderKey: JsonWebKey };
  /** The status list on which the first subcontractor's key is cancelled. */
  cancelled: string;
  /** What each holder key here is: an example published on purpose, which counts as lost (OBT-KEY-7-07). */
  holderKeyNote: string;
}

/** The tab's data as the page holds it (#obt-data, its bytes in base64): tryKeyData.json and the key type's metadata. */
export interface TryKeyRaw extends Omit<TryKeyData, 'root' | 'crl' | 'typeMetadata'> {
  root: string;
  crl: { valid: string; sealRevoked: string; later: string };
  typeMetadata: string;
}

/** The tab's data, its bytes decoded: the one decoder for the page and its tests. */
export function tryKeyDataOf(raw: TryKeyRaw): TryKeyData {
  return {
    audience: raw.audience, now: raw.now, later: raw.later, key: raw.key, holderKey: raw.holderKey, holderKeyNote: raw.holderKeyNote, status: raw.status,
    parts: raw.parts,
    root: fromBase64(raw.root),
    crl: { valid: fromBase64(raw.crl.valid), sealRevoked: fromBase64(raw.crl.sealRevoked), later: fromBase64(raw.crl.later) },
    typeMetadata: fromBase64(raw.typeMetadata),
  };
}

/** What one try did and what the check said. */
export interface KeyTry {
  kind: KeyBreak;
  shown: KeyFact[];
  result: KeyCheckResult;
  /** The moment of the check, the nonce this page gave, and the `aud` and `nonce` the KB-JWT names (null: none). */
  at: Date;
  nonce: string;
  kb: { aud: string; nonce: string } | null;
  /** The fact "change a fact" changed, by its place in the key (`business.tax_id`); null for the other breaks. */
  changed: string | null;
  /** How it was changed: a shown fact's disclosure, or a fact in clear in the signed payload (none was shown). */
  changedWhere: 'disclosure' | 'clear' | null;
  /** The text shown to the check. */
  compact: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const fromB64url = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const toB64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const textB64url = (s: string): string => toB64url(enc.encode(s));
const ES256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;

/** A disclosure's name: an object member's [salt, name, value]; null for anything else. */
function nameOf(disclosure: string): string | null {
  try {
    const a: unknown = JSON.parse(dec.decode(fromB64url(disclosure)));
    return Array.isArray(a) && a.length === 3 && typeof a[1] === 'string' ? a[1] : null;
  } catch {
    return null;
  }
}

/**
 * The key as the business shows it: the issuer-signed JWT and only the disclosures of the facts it picked, each fact with
 * its `checked` entry (OBT-KEY-6.2-04: `tax_id` and `business.tax_id` together). Ends with "~", ready for a KB-JWT.
 */
export function shownKey(key: string, shown: readonly KeyFact[]): string {
  const [jws, ...rest] = key.split('~');
  const keep = new Set<string>(shown.flatMap((m) => [m, `business.${m}`]));
  return `${[jws, ...rest.filter((d) => d !== '' && keep.has(nameOf(d) ?? ''))].join('~')}~`;
}

/**
 * "Change a fact": the first fact shown, its value's last character changed (its salt and name kept); with no fact
 * shown, the activity years in the signed payload, in clear, raised by two (the signature kept). Returns the changed
 * text and the fact's place in the key. The KB-JWT, when there is one, is kept as the holder signed it.
 */
export function changedFact(compact: string): { compact: string; changed: string; changedWhere: 'disclosure' | 'clear' } {
  const parts = compact.split('~');
  for (let i = 1; i < parts.length - 1; i++) {
    const a = JSON.parse(dec.decode(fromB64url(parts[i]))) as [string, string, unknown];
    if (typeof a[2] !== 'string' || !(KEY_FACTS as readonly string[]).includes(a[1])) continue;
    const v = a[2];
    const last = v.slice(-1);
    parts[i] = textB64url(JSON.stringify([a[0], a[1], v.slice(0, -1) + (last === '1' ? '2' : last === ')' ? ']' : '1')]));
    return { compact: parts.join('~'), changed: `business.${a[1]}`, changedWhere: 'disclosure' };
  }
  const [h, p, s] = parts[0].split('.');
  // The key's own members are in `obt` (Part 1 OBT-KEY-5.1-06): its facts are `obt.facts`.
  const body = JSON.parse(dec.decode(fromB64url(p))) as { obt: { facts: Record<string, unknown> } };
  body.obt.facts.activity_registered_at_least_years = Number(body.obt.facts.activity_registered_at_least_years ?? 0) + 2;
  parts[0] = [h, textB64url(JSON.stringify(body)), s].join('.');
  return { compact: parts.join('~'), changed: 'facts.activity_registered_at_least_years', changedWhere: 'clear' };
}

/** A fresh nonce, as a checker makes one for each presentation (OBT-KEY-8-04): 16 random bytes. */
export function freshNonce(): string {
  return toB64url(crypto.getRandomValues(new Uint8Array(16)));
}

/** A KB-JWT over what is shown (RFC 9901 clause 4.3; OBT-KEY-8-04): `sd_hash` over the SD-JWT up to its last "~". */
async function kbJwtOf(shown: string, o: { aud: string; nonce: string; iat: number; key: CryptoKey }): Promise<string> {
  const sdHash = toB64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(shown))));
  const input = `${textB64url(JSON.stringify({ typ: 'kb+jwt', alg: 'ES256' }))}.${textB64url(JSON.stringify({ iat: o.iat, aud: o.aud, nonce: o.nonce, sd_hash: sdHash }))}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, o.key, enc.encode(input)));
  return `${input}.${toB64url(sig)}`;
}

/** The example key, shown with the picked facts and broken one way, through the real check. */
export async function tryKey(kind: KeyBreak, shown: readonly KeyFact[], data: TryKeyData, o: { nonce?: string } = {}): Promise<KeyTry> {
  const at = new Date(kind === 'expired' ? data.later : data.now);
  const iat = Math.floor(at.getTime() / 1000);
  const nonce = o.nonce ?? freshNonce();
  const picked = KEY_FACTS.filter((f) => shown.includes(f));
  const sd = shownKey(data.key, picked);
  let kb: KeyTry['kb'] = null;
  let compact = sd;
  if (kind !== 'no_proof') {
    // The holder key signs; for "another holder key", a key made here now, which the key's `cnf` does not name.
    const key = kind === 'other_holder'
      ? (await crypto.subtle.generateKey(ES256, false, ['sign', 'verify'])).privateKey
      : await crypto.subtle.importKey('jwk', data.holderKey, ES256, false, ['sign']);
    kb = { aud: kind === 'other_checker' ? OTHER_CHECKER : data.audience, nonce: kind === 'old_nonce' ? freshNonce() : nonce };
    compact = sd + await kbJwtOf(sd, { ...kb, iat, key });
  }
  let changed: string | null = null;
  let changedWhere: KeyTry['changedWhere'] = null;
  if (kind === 'change_fact') ({ compact, changed, changedWhere } = changedFact(compact));
  const result = await checkKey(compact, {
    trustAnchors: [data.root],
    // The example authority vouches for the example issuer only (as the receipt's example, checkerFlow.ts; OBT-RCP-10-06).
    trustAnchorIssuers: [EXAMPLE_ISSUERS],
    trustAnchorPolicies: [EXAMPLE_POLICIES],
    now: at,
    checkClaims: (claims) => checkKeyClaims(claims),
    typeMetadata: data.typeMetadata,
    fetchStatusList: async () => (kind === 'cancel' ? data.status.cancelled : kind === 'expired' ? data.status.later : data.status.valid),
    // The CRL at the seal's distribution point, as the example authority holds it that day (OBT-RCP-10-07).
    revocationLists: [],
    fetchCrl: async () => (kind === 'seal_revoked' ? data.crl.sealRevoked : kind === 'expired' ? data.crl.later : data.crl.valid),
    audience: data.audience,
    nonce,
  });
  return { kind, shown: picked, result, at, nonce, kb, changed, changedWhere, compact };
}

// ── The answer, in words ──────────────────────────────────────────────────────

/**
 * Where each step of the key check is in the specification: its row of Part 1 clause 8.2 (each row's id is its anchor
 * on the spec page). 8-01 holds the steps a receipt's check shares (Part 3 clause 8.2 steps 1 to 6); 8-02 the status,
 * 8-03 the dates, 8-04 the KB-JWT.
 */
export const KEY_STEP_IN_PART1: Readonly<Record<KeyStepId, string>> = {
  parse: 'OBT-KEY-8-01', header: 'OBT-KEY-8-01', signature: 'OBT-KEY-8-01', revocation: 'OBT-KEY-8-01', disclosures: 'OBT-KEY-8-01',
  claims: 'OBT-KEY-8-01', listed_facts: 'OBT-KEY-8-05', type: 'OBT-KEY-8-01', time: 'OBT-KEY-8-03', status: 'OBT-KEY-8-02', holder: 'OBT-KEY-8-04',
};
export const PART1_ADDRESS = '/spec/part-1';

type Tone = 'ok' | 'warn' | 'bad';

/** The green answer: valid, every step made, and shown by its holder (OBT-KEY-8-04). */
function wholeValid(r: KeyCheckResult): boolean {
  return r.verdict === 'valid' && r.complete && r.holderBound === true;
}

function keyVerdictOf(W: KeyTryWords, r: KeyCheckResult): { tone: Tone; mark: string; title: string; line: string } {
  const V = W.verdict;
  const failed = r.steps.find((s) => s.ok === false);
  const why = (code: string, detail: string): string => fillWord((W.failure as Record<string, string>)[code] ?? W.failure.other, { d: detail.replace(/\.$/, '') });
  if (wholeValid(r)) return { tone: 'ok', mark: '✓', title: V.valid, line: V.validLine };
  // Valid with no KB-JWT: the facts hold, who shows the key does not (OBT Part 1 clause 8.1).
  if (r.verdict === 'valid') return { tone: 'warn', mark: '!', title: V.noProof, line: V.noProofLine };
  if (r.verdict === 'do_not_rely') {
    return { tone: 'bad', mark: '!', title: V.cancelled, line: r.status === 'invalid' ? V.cancelledLine : failed ? why(failed.code, failed.detail) : V.cancelledLine };
  }
  return { tone: 'bad', mark: '✗', title: V.notValid, line: failed ? why(failed.code, failed.detail) : V.notValid };
}

/** Who sealed the key, the proof of its holder and its status: three rows. */
function keyRowsOf(W: KeyTryWords, r: KeyCheckResult): string {
  const A = W.facts;
  const holder = r.steps.find((s) => s.id === 'holder');
  const proof = r.holderBound === true ? A.proofOk : holder?.code === 'not_run' ? A.proofNone : r.holderBound === false ? A.proofBad : A.proofNotReached;
  // A tick beside "valid" only under the green answer: the list's word is never the key's (as the receipt's card).
  const status = r.status === 'valid' ? `${A.statusValid}${wholeValid(r) ? ' ✓' : ''}` : r.status === 'invalid' ? A.statusInvalid : A.statusNotRead;
  const rows: [string, string][] = [];
  if (r.issuer) rows.push([A.sealedBy, [r.issuer.name, r.issuer.id].filter(Boolean).join(', ')]);
  rows.push([A.proof, proof], [A.status, status]);
  return `<dl class="facts">${rows.map(([k, v]) => `<dt>${escapeHtmlValue(k)}</dt><dd>${escapeHtmlValue(v)}</dd>`).join('')}</dl>`;
}

/** What the key shows: each fact of the card, its value, or "hidden" for a fact the business did not show. */
function keyFactsOf(W: KeyTryWords, claims: Record<string, unknown>): string {
  const business = (claims.business ?? {}) as Record<string, unknown>;
  const facts = (claims.facts ?? {}) as Record<string, unknown>;
  const rows = KEY_CARD_FACTS.map((f) => {
    const hideable = (KEY_FACTS as readonly string[]).includes(f);
    const value = f in business ? business[f] : facts[f];
    if (value === undefined && !hideable) return '';
    const shown = value === undefined
      ? `<dd class="hid">${escapeHtmlValue(W.facts.hidden)}</dd>`
      : `<dd>${escapeHtmlValue(keyFactValueOf(W, f, value))}</dd>`;
    return `<dt>${escapeHtmlValue(W.facts.labels[f])}</dt>${shown}`;
  }).join('');
  return `<h4 class="kf">${escapeHtmlValue(W.facts.title)}</h4><dl class="facts">${rows}</dl><p class="fine">${escapeHtmlValue(W.facts.idsNote)}</p>`;
}

/** The steps, each with its answer, its code and a link to its row of Part 1 clause 8.2. */
function keyStepsOf(W: KeyTryWords, r: KeyCheckResult, lang: SiteLang): string {
  const items = KEY_STEP_IDS.map((id): ShownStep => {
    const s = r.steps.find((x) => x.id === id);
    const [mark, tone, detail]: [string, StepTone, string] = !s ? [NOT_REACHED, 'skip', W.notReached] : s.ok === true ? ['✓', 'ok', s.detail] : s.ok === false ? ['✗', 'bad', s.detail] : ['–', 'skip', s.detail];
    const rule = KEY_STEP_IN_PART1[id];
    const more = `<br><span class="c">${s ? `<code>${escapeHtmlValue(s.code)}</code>, ` : ''}<a href="${PART1_ADDRESS}#${rule}">${escapeHtmlValue(fillWord(W.rule, { id: rule }))}</a></span>`;
    return { tone, mark, html: `<b>${escapeHtmlValue(W.steps[id])}</b><br><span class="d">${escapeHtmlValue(detail)}</span>${more}` };
  });
  return stepsHtml(items, SITE_WORDS[lang].flow.fold);
}

/**
 * The answer of the key tab: what the break shows (the changed fact's place as code), then the answer card: the verdict,
 * three rows (sealed by, the proof of the holder, the status), what the key shows (a fact not shown reads "hidden"), the
 * steps open with their codes and rows of Part 1 clause 8.2, and the facts the check read. No live region of its own: the
 * page's #try-said hears `said`, the verdict and the lesson in one short line.
 */
export function renderKeyTry(o: KeyTry, lang: SiteLang = 'en'): { html: string; said: string } {
  const W = KEY_TRY_WORDS[lang];
  const r = o.result;
  const v = keyVerdictOf(W, r);
  const lessonKey = o.changedWhere === 'clear' ? 'change_fact_clear' : o.kind;
  const word = W.lesson[lessonKey];
  const lesson = fillWord(escapeHtmlValue(word), { fact: `<code>${escapeHtmlValue(o.changed ?? '')}</code>` });
  const card = `<article class="answer tone-${v.tone}">`
    + `<header class="verdict"><span class="mark" aria-hidden="true">${escapeHtmlValue(v.mark)}</span><div><h3>${escapeHtmlValue(v.title)}</h3><p>${escapeHtmlValue(v.line)}</p></div></header>`
    + keyRowsOf(W, r)
    + (r.claims ? keyFactsOf(W, r.claims) : '')
    + `<details class="how" open><summary>${escapeHtmlValue(W.how)}</summary>${keyStepsOf(W, r, lang)}</details>`
    + (r.claims ? `<details class="json"><summary>${escapeHtmlValue(W.json)}</summary><pre>${escapeHtmlValue(JSON.stringify(r.claims, null, 2))}</pre></details>` : '')
    + '</article>';
  return { html: `<p class="lesson">${lesson}</p>${card}`, said: `${v.title}. ${fillWord(word, { fact: o.changed ?? '' })}` };
}
