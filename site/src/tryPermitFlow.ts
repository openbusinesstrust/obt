/**
 * "TRY A PART" ON THE OBT LANDING PAGE, THE AGENT PERMIT TAB: the business of the key tab (tryKeyData.json) gives an
 * agent a permit for the acts the visitor picks. The page signs it in the browser with the business's holder key (OBT
 * Part 2 clause 7.2), with the permit's status list that the same key signs (clause 9). The agent is a key made here
 * for each try: it asks for one act and shows the permit with a KB-JWT for this page and its nonce (8.1, 8.3-06). A
 * break changes one thing, then the real checks run: checkKey for the Business Key that travels beside the permit
 * (8.1, 8.3-05), and checkPermit with the permit rules (8.3). No DOM here (page.ts wires it), so a test runs every
 * break in Node. Nothing is sent.
 */
import { checkKey, keyDigestOf } from '@openbusinesstrust/checker';
import { checkPermit, PERMIT_STEP_IDS, type PermitCheckResult, type PermitKey } from '@openbusinesstrust/checker/permit';
import { claimsOf } from '@openbusinesstrust/checker/claim';
import { checkKeyClaims } from '@openbusinesstrust/receipt-rules/key-check';
import { checkPermitClaims } from '@openbusinesstrust/receipt-rules/permit-check';
import { escapeHtmlValue } from '@openbusinesstrust/receipt-rules/view';
import { EXAMPLE_ISSUERS, EXAMPLE_POLICIES, fromBase64 } from './checkerFlow.js';
import { fillWord, SITE_WORDS, type SiteLang } from './siteWords.js';
import { shownKey, freshNonce, type TryKeyData } from './tryKeyFlow.js';
import { PERMIT_TRY_WORDS, type PermitTryWords } from './tryPermitWords.js';
import { NOT_REACHED, stepsHtml, type ShownStep, type StepTone } from './stepsView.js';

/** The acts the visitor may give, in the order of their numbers (OBT-PMT-5.5-01): a few of clause 5.5's fourteen. */
export const PERMIT_ACTS = ['quote', 'order', 'accept', 'issue_invoice', 'pay'] as const;
export type PermitAct = (typeof PERMIT_ACTS)[number];
/** The act "ask for an act it does not have" asks for when the permit holds every act of the tab. */
export const OTHER_ACT = 'sign';
export type AskedAct = PermitAct | typeof OTHER_ACT;

/** The breaks, in the order the page lists them. */
export const PERMIT_BREAKS = ['nothing', 'other_act', 'change_end', 'agent_signs', 'starts_later', 'cancel', 'key_cancelled', 'no_proof', 'other_checker', 'own_key'] as const;
export type PermitBreak = (typeof PERMIT_BREAKS)[number];

/** The checker another KB-JWT names, for "show it to another checker" (as the key tab). */
export const OTHER_CHECKER = 'https://other-checker.example';
/** Where the business publishes its list of permits (an example address: the page fetches nothing). */
export const PERMIT_LIST_URI = 'https://business.example/obt/permits/1';
/**
 * Every try makes a new permit with the same index in the list, the same `rev_id` and the same TS12 reference. A real
 * business never reuses them for a new permit (7-07, 5.2-08, 5.6-03); no check can see it, and a try lives for one
 * check.
 */
export const PERMIT_INDEX = 88;
/** The facts of the Business Key that travels beside the permit: every fact, so the card names the business. */
const KEY_SHOWN = ['name', 'tax_id', 'vat_id'] as const;

/** The tab's own data: the permit type's metadata, the bytes its `vct#integrity` names (OBT Part 2 clause 6.3). */
export interface TryPermitData { typeMetadata: Uint8Array }
export interface TryPermitRaw { typeMetadata: string }
export function tryPermitDataOf(raw: TryPermitRaw): TryPermitData {
  return { typeMetadata: fromBase64(raw.typeMetadata) };
}

/** What one try did and what the check said. */
export interface PermitTry {
  kind: PermitBreak;
  /** The acts the permit holds, and the act the agent asked for. */
  acts: PermitAct[];
  asked: AskedAct;
  /** The permit's claims as the business signed them (before a break changed the payload). */
  signed: Record<string, unknown>;
  /** The agent's dates as the permit shown to the check states them (after "more time" moved its end). */
  presented: { adm_nbf: unknown; adm_exp: unknown };
  result: PermitCheckResult;
  /** The verdict of the Business Key beside the permit. */
  keyVerdict: string;
  /** The business's name, from the key beside the permit. */
  business: string | null;
  at: Date;
  nonce: string;
  kb: { aud: string; nonce: string } | null;
  compact: string;
}

const enc = new TextEncoder();
const dec = new TextDecoder();
const fromB64url = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const toB64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const textB64url = (s: string): string => toB64url(enc.encode(s));
const ES256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const sha256 = async (b: Uint8Array): Promise<Uint8Array> => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
const isoSeconds = (s: number): string => `${new Date(s * 1000).toISOString().slice(0, 19)}Z`;
const utcDate = (s: number): string => new Date(s * 1000).toISOString().slice(0, 10);
/** The last second of the month `months` after the month of `s`, UTC. */
const endOfMonth = (s: number, months: number): number => {
  const d = new Date(s * 1000);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months + 1, 1) / 1000 - 1;
};

async function signJws(header: object, payload: object, key: CryptoKey): Promise<string> {
  const input = `${textB64url(JSON.stringify(header))}.${textB64url(JSON.stringify(payload))}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(input)));
  return `${input}.${toB64url(sig)}`;
}

/** zlib deflate (RFC 1950), the form of a Token Status List's `lst`, as the checker inflates it. */
async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The business's list of permits: one bit each, signed with its holder key, no certificate (OBT-PMT-9-03). */
async function permitListOf(cancelled: boolean, iat: number, holder: CryptoKey): Promise<string> {
  const bits = new Uint8Array(1024);
  if (cancelled) bits[PERMIT_INDEX >> 3] |= 1 << (PERMIT_INDEX & 7);
  const payload = { sub: PERMIT_LIST_URI, iat, exp: iat + 7200, ttl: 3600, status_list: { bits: 1, lst: toB64url(await deflate(bits)) } };
  return signJws({ typ: 'statuslist+jwt', alg: 'ES256' }, payload, holder);
}

/** A KB-JWT over what is shown (RFC 9901 clause 4.3; OBT-PMT-8.3-06), signed with the permit's `cnf` key. */
async function kbJwtOf(shown: string, o: { aud: string; nonce: string; iat: number; key: CryptoKey }): Promise<string> {
  const sdHash = toB64url(await sha256(enc.encode(shown)));
  return signJws({ typ: 'kb+jwt', alg: 'ES256' }, { iat: o.iat, aud: o.aud, nonce: o.nonce, sd_hash: sdHash }, o.key);
}

/** The act the agent asks for: the first act of the permit; for "ask for an act it does not have", the first it lacks. */
export function askedActOf(kind: PermitBreak, acts: readonly PermitAct[]): AskedAct {
  if (kind === 'other_act') return PERMIT_ACTS.find((a) => !acts.includes(a)) ?? OTHER_ACT;
  return acts[0] ?? PERMIT_ACTS[0];
}

/** The acts in the words of the permit's purpose: data for people, never read by a check (5.6-04). */
const PURPOSE_WORDS: Record<PermitAct, string> = { quote: 'quote', order: 'order', accept: 'accept', issue_invoice: 'issue invoices', pay: 'pay' };

/**
 * What the agent may do, in one sentence for people (OBT-PMT-5.6-04): the acts the permit holds, and no amount.
 * With no act the permit is refused by its rules, and the sentence names none.
 */
export function purposeOf(acts: readonly PermitAct[]): string {
  const words = acts.map((a) => PURPOSE_WORDS[a]);
  const list = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? 'act';
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} for the business (example, not real)`;
}

/**
 * The permit's claims as the business signs them (Part 2 clause 5, Annex A.1): from the moment of the check, the
 * agent may act from ten minutes before it to the end of the second month after it. `startsLater` moves `adm_nbf` to
 * the next UTC midnight (5.2-05: never before `iat`).
 */
export function permitClaimsOf(o: {
  at: Date; keyDigest: string; business: { country: string; legal_form: string }; agent: JsonWebKey; acts: readonly PermitAct[];
  typeMetadataSri: string; vct: string; startsLater: boolean;
}): Record<string, unknown> {
  const t = Math.floor(o.at.getTime() / 1000);
  const iat = t - 600;
  // The next UTC midnight counted from the moment of the check, not from `iat`: in the first ten minutes of a day,
  // `iat` is still the day before, and its next midnight would not be after now.
  const admNbf = o.startsLater ? Math.floor(t / 86400) * 86400 + 86400 : iat;
  const admExp = endOfMonth(iat, 2);
  // The top level and OBT's own members in `obt` (Part 2 OBT-PMT-5.1-04): claimsOf holds the two levels apart.
  return claimsOf({
    vct: o.vct, 'vct#integrity': o.typeMetadataSri,
    iat, nbf: iat, exp: admExp + 1, adm_nbf: admNbf, adm_exp: admExp,
    cnf: { jwk: { kty: 'EC', crv: 'P-256', x: o.agent.x, y: o.agent.y } },
    status: { status_list: { idx: PERMIT_INDEX, uri: PERMIT_LIST_URI } },
    subAttrs: [{ sub_id: o.keyDigest, attrs: { country: o.business.country, legal_form: o.business.legal_form } }],
  }, {
    rev_id: '8261807092322174268',
    agent: { app: 'example_app', client_id: 'example-agent' },
    acts: [...o.acts],
    ts12: { start_date: utcDate(admNbf), end_date: utcDate(admExp), reference_number: 'obt-p-example', purpose: purposeOf(o.acts) },
    approval: { how: 'holder_key', time: isoSeconds(iat - 60) },
  });
}

/**
 * The permit as the business signs it (OBT-PMT-6.2-01, -02): the tax id hidden behind a disclosure, with two decoy
 * digests beside its own. Returns the issuer-signed JWT and the disclosure.
 */
async function signedPermitOf(claims: Record<string, unknown>, taxId: string, signer: CryptoKey): Promise<{ jwt: string; disclosure: string }> {
  const salt = toB64url(crypto.getRandomValues(new Uint8Array(16)));
  const disclosure = textB64url(JSON.stringify([salt, 'tax_id', taxId]));
  const decoy = (): string => toB64url(crypto.getRandomValues(new Uint8Array(32)));
  const sd = [toB64url(await sha256(enc.encode(disclosure))), decoy(), decoy()].sort();
  const payload = JSON.parse(JSON.stringify(claims)) as { subAttrs: Array<{ attrs: Record<string, unknown> }>; _sd_alg?: string };
  payload._sd_alg = 'sha-256';
  payload.subAttrs[0].attrs._sd = sd;
  return { jwt: await signJws({ typ: 'dc+sd-jwt', alg: 'ES256' }, payload, signer), disclosure };
}

/** "The agent gives itself more time": the signed payload's end moved one month later, the signature kept. */
export function laterEnd(jwt: string): string {
  const [h, p, s] = jwt.split('.');
  const body = JSON.parse(dec.decode(fromB64url(p))) as { adm_exp: number; exp: number; obt: { ts12: { end_date: string } } };
  body.adm_exp = endOfMonth(body.adm_exp, 1);
  body.exp = body.adm_exp + 1;
  body.obt.ts12.end_date = utcDate(body.adm_exp);
  return [h, textB64url(JSON.stringify(body)), s].join('.');
}

/** The example business gives a permit for the picked acts, the agent asks for an act, broken one way, through the real checks. */
export async function tryPermit(kind: PermitBreak, picked: readonly string[], keyData: TryKeyData, data: TryPermitData, o: { nonce?: string } = {}): Promise<PermitTry> {
  const at = new Date(keyData.now);
  const t = Math.floor(at.getTime() / 1000);
  const nonce = o.nonce ?? freshNonce();
  const acts = PERMIT_ACTS.filter((a) => picked.includes(a));
  const asked = askedActOf(kind, acts);

  // The Business Key beside the permit, with no KB-JWT (OBT-PMT-8.1), checked as the key tab checks it.
  const key = await checkKey(shownKey(keyData.key, KEY_SHOWN), {
    trustAnchors: [keyData.root], trustAnchorIssuers: [EXAMPLE_ISSUERS], trustAnchorPolicies: [EXAMPLE_POLICIES], now: at,
    checkClaims: (claims) => checkKeyClaims(claims), typeMetadata: keyData.typeMetadata,
    fetchStatusList: async () => (kind === 'key_cancelled' ? keyData.status.cancelled : keyData.status.valid),
    revocationLists: [], fetchCrl: async () => keyData.crl.valid,
  });
  const businessOfKey = (key.claims?.business ?? {}) as { country?: string; legal_form?: string; tax_id?: string; name?: string };

  const holder = await crypto.subtle.importKey('jwk', keyData.holderKey, ES256, false, ['sign']);
  const hk = keyData.holderKey;
  const holderPublic: JsonWebKey = { kty: hk.kty, crv: hk.crv, x: hk.x, y: hk.y };
  // The agent's key: made here for each try. "Give the agent its own key": the business's holder key instead.
  const agentPair = await crypto.subtle.generateKey(ES256, false, ['sign', 'verify']);
  const agentPublic = kind === 'own_key' ? holderPublic : await crypto.subtle.exportKey('jwk', agentPair.publicKey);
  const agentKey = kind === 'own_key' ? holder : agentPair.privateKey;

  const meta = JSON.parse(dec.decode(data.typeMetadata)) as { vct: string };
  let b64 = '';
  for (const b of await sha256(data.typeMetadata)) b64 += String.fromCharCode(b);
  const signed = permitClaimsOf({
    at, keyDigest: await keyDigestOf(keyData.key), agent: agentPublic, acts, vct: meta.vct, typeMetadataSri: `sha256-${btoa(b64)}`,
    business: { country: String(businessOfKey.country ?? ''), legal_form: String(businessOfKey.legal_form ?? '') }, startsLater: kind === 'starts_later',
  });
  // "The agent signs its own permit": the agent's key signs where only the business's holder key may (7.2, 8.3-01).
  const made = await signedPermitOf(signed, String(businessOfKey.tax_id ?? ''), kind === 'agent_signs' ? agentKey : holder);
  const jwt = kind === 'change_end' ? laterEnd(made.jwt) : made.jwt;
  const shownPayload = JSON.parse(dec.decode(fromB64url(jwt.split('.')[1]))) as Record<string, unknown>;
  const shown = `${jwt}~${made.disclosure}~`;
  let kb: PermitTry['kb'] = null;
  let compact = shown;
  if (kind !== 'no_proof') {
    kb = { aud: kind === 'other_checker' ? OTHER_CHECKER : keyData.audience, nonce };
    compact = shown + await kbJwtOf(shown, { ...kb, iat: t, key: agentKey });
  }
  const list = await permitListOf(kind === 'cancel', t - 600, holder);

  const result = await checkPermit(compact, {
    key: { verdict: key.verdict, keyDigest: key.keyDigest, claims: key.claims as PermitKey['claims'] },
    now: at,
    checkClaims: (claims, opts) => checkPermitClaims(claims, opts),
    typeMetadata: data.typeMetadata,
    fetchStatusList: async () => list,
    act: asked,
    audience: keyData.audience,
    nonce,
    requireHolderBinding: true,
  });
  return {
    kind, acts, asked, signed, presented: { adm_nbf: shownPayload.adm_nbf, adm_exp: shownPayload.adm_exp }, result, keyVerdict: key.verdict, business: typeof businessOfKey.name === 'string' ? businessOfKey.name : null,
    at, nonce, kb, compact,
  };
}

// ── The answer, in words ──────────────────────────────────────────────────────

/**
 * Where each step of the permit check is in the specification: its row of Part 2 clause 8.3 (each row's id is its
 * anchor on the spec page). 8.3-01 holds the steps of the permit's own signature and data; 8.3-05 its business's key.
 */
export const PERMIT_STEP_IN_PART2: Readonly<Record<string, string>> = {
  parse: 'OBT-PMT-8.3-01', header: 'OBT-PMT-8.3-01', anchor: 'OBT-PMT-8.3-05', signature: 'OBT-PMT-8.3-01',
  disclosures: 'OBT-PMT-8.3-01', claims: 'OBT-PMT-8.3-01', business: 'OBT-PMT-8.3-05', type: 'OBT-PMT-8.3-01',
  time: 'OBT-PMT-8.3-03', status: 'OBT-PMT-8.3-02', act: 'OBT-PMT-8.3-04', holder: 'OBT-PMT-8.3-06',
};
export const PART2_ADDRESS = '/spec/part-2';

type Tone = 'ok' | 'bad';

/** The green answer: valid, every step made, and shown by the agent that holds the permit's key (8.3-06). */
function wholeValid(r: PermitCheckResult): boolean {
  return r.verdict === 'valid' && r.complete && r.holderBound === true;
}

function permitVerdictOf(W: PermitTryWords, o: PermitTry): { tone: Tone; mark: string; title: string; line: string } {
  const r = o.result;
  const V = W.verdict;
  const act = W.acts[o.asked];
  const failed = r.steps.find((s) => s.ok === false);
  const why = (code: string, detail: string): string => fillWord((W.failure as Record<string, string>)[code] ?? W.failure.other, { d: detail.replace(/\.$/, ''), act });
  if (wholeValid(r)) return { tone: 'ok', mark: '✓', title: V.valid, line: fillWord(V.validLine, { act }) };
  if (r.verdict === 'do_not_rely') {
    const line = r.status === 'invalid' ? V.cancelledLine : failed ? why(failed.code, failed.detail) : V.notCheckedLine;
    return { tone: 'bad', mark: '!', title: V.doNotRely, line };
  }
  return { tone: 'bad', mark: '✗', title: V.notValid, line: failed ? why(failed.code, failed.detail) : V.notValid };
}

/**
 * Two groups of rows. The check: the business of the key beside the permit, the act asked for, the proof of the agent,
 * the status and the moment of the check. Then what the permit says (from when to when, which acts), as it was shown:
 * a refused permit's rows are its own words, never facts.
 */
function permitRowsOf(W: PermitTryWords, o: PermitTry, lang: SiteLang): string {
  const A = W.rows;
  const r = o.result;
  const locale = SITE_WORDS[lang].flow.dateLocale;
  const day = (s: unknown): string => (typeof s === 'number'
    ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(s * 1000))
    : '');
  const moment = new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC', timeZoneName: 'short',
  }).format(o.at);
  const holder = r.steps.find((s) => s.id === 'holder');
  const proof = r.holderBound === true ? A.proofOk : holder?.code === 'no_key_binding' ? A.proofNone : holder?.ok === false ? A.proofBad : A.proofNotReached;
  const status = r.status === 'valid' ? `${A.statusValid}${wholeValid(r) ? ' ✓' : ''}` : r.status === 'invalid' ? A.statusInvalid : A.statusNotRead;
  // With no act ticked the agent asks for none, unless the break is "ask for an act it does not have".
  const asks = o.acts.length === 0 && o.kind !== 'other_act' ? A.noActs : W.acts[o.asked];
  const dl = (rows: [string, string][]): string => `<dl class="facts">${rows.map(([k, v]) => `<dt>${escapeHtmlValue(k)}</dt><dd>${escapeHtmlValue(v)}</dd>`).join('')}</dl>`;
  // The business comes from the key beside the permit (the permit names it by its key's digest only): a row of the
  // check, not of what the permit says.
  return dl([[A.business, o.business ?? A.hidden], [A.asks, asks], [A.proof, proof], [A.status, status], [A.checkedAt, moment]])
    + `<h4 class="kf">${escapeHtmlValue(A.says)}</h4>`
    + dl([
      [A.dates, fillWord(A.datesValue, { from: day(o.presented.adm_nbf), to: day(o.presented.adm_exp) })],
      [A.acts, o.acts.length ? o.acts.map((a) => W.acts[a]).join(', ') : A.noActs],
    ]);
}

/** The steps, each with its answer, its code and a link to its row of Part 2 clause 8.3. */
function permitStepsOf(W: PermitTryWords, r: PermitCheckResult, lang: SiteLang): string {
  const items = PERMIT_STEP_IDS.map((id): ShownStep => {
    const s = r.steps.find((x) => x.id === id);
    const [mark, tone, detail]: [string, StepTone, string] = !s ? [NOT_REACHED, 'skip', W.notReached] : s.ok === true ? ['✓', 'ok', s.detail] : s.ok === false ? ['✗', 'bad', s.detail] : ['–', 'skip', s.detail];
    const rule = PERMIT_STEP_IN_PART2[id];
    const more = `<br><span class="c">${s ? `<code>${escapeHtmlValue(s.code)}</code>, ` : ''}<a href="${PART2_ADDRESS}#${rule}">${escapeHtmlValue(fillWord(W.rule, { id: rule }))}</a></span>`;
    return { tone, mark, html: `<b>${escapeHtmlValue(W.steps[id] ?? id)}</b><br><span class="d">${escapeHtmlValue(detail)}</span>${more}` };
  });
  return stepsHtml(items, SITE_WORDS[lang].flow.fold);
}

/**
 * The answer of the permit tab: what the break shows, then the answer card: the verdict, the permit's rows, the steps
 * open with their codes and rows of Part 2 clause 8.3, and the claims the check read. No live region of its own: the
 * page's #try-said hears `said`, the verdict and the lesson in one short line.
 */
export function renderPermitTry(o: PermitTry, lang: SiteLang = 'en'): { html: string; said: string } {
  const W = PERMIT_TRY_WORDS[lang];
  const r = o.result;
  const v = permitVerdictOf(W, o);
  // "No act": only when the permit's rules refused it (5.5-01); a step before them speaks for its own break.
  const noActs = o.acts.length === 0 && r.steps.some((s) => s.id === 'claims' && s.ok === false);
  const word = noActs ? W.lesson.no_acts : W.lesson[o.kind];
  const act = W.acts[o.asked];
  const lesson = fillWord(escapeHtmlValue(word), { act: `<b>${escapeHtmlValue(act)}</b>` });
  const card = `<article class="answer tone-${v.tone}">`
    + `<header class="verdict"><span class="mark" aria-hidden="true">${escapeHtmlValue(v.mark)}</span><div><h3>${escapeHtmlValue(v.title)}</h3><p>${escapeHtmlValue(v.line)}</p></div></header>`
    + permitRowsOf(W, o, lang)
    + `<details class="how" open><summary>${escapeHtmlValue(W.how)}</summary>${permitStepsOf(W, r, lang)}</details>`
    + (r.claims ? `<details class="json"><summary>${escapeHtmlValue(W.json)}</summary><pre>${escapeHtmlValue(JSON.stringify(r.claims, null, 2))}</pre></details>` : '')
    + '</article>';
  return { html: `<p class="lesson">${lesson}</p>${card}`, said: `${v.title}. ${fillWord(word, { act })}` };
}
