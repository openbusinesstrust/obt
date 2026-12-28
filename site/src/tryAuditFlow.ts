/**
 * "TRY A PART" ON THE OBT LANDING PAGE, THE AUDIT TAB: a TEST business of the OBT test kit lets its software buy for
 * it under a mandate (OBT Part 2 clause 11): the software buys alone up to a limit and within a month's total, and
 * above that the owner approves. The software bought twice from a test shop. The business gives its auditor an export
 * (clause 11.3): the mandate, the approvals, the kept steps, the shop's notes and the decision record. The auditor runs
 * the real replay, `replayMandate`, on it.
 *
 * The export is data that the test kit made (tryAuditData.json): this file signs nothing and makes no key. A break
 * changes one thing of the export, or of what the auditor holds, and the replay says what it sees. No DOM here
 * (page.ts wires it), so a test runs every break in Node. Nothing is sent.
 */
import { replayMandate, type ReplayStepCode } from '@openbusinesstrust/checker/mandate-replay';
import { stepDigestOf, stepMembersOf } from '@openbusinesstrust/checker/step';
import { checkExportData, checkMandateData, checkRecordEntryData, checkStepClaims } from '@openbusinesstrust/receipt-rules/mandate-check';
import { escapeHtmlValue } from '@openbusinesstrust/receipt-rules/view';
import { fillWord, SITE_WORDS, type SiteLang } from './siteWords.js';
import { AUDIT_TRY_WORDS, type AuditTryWords, type AuditVerdictWord } from './tryAuditWords.js';
import { PART2_ADDRESS } from './tryPermitFlow.js';
import { stepsHtml, type ShownStep } from './stepsView.js';

/** The breaks, in the order the page lists them. Each one changes one thing. */
export const AUDIT_BREAKS = [
  'nothing', 'no_approval', 'record_changed', 'rules_not_approved', 'quote_left_out', 'no_shop_key', 'notes_left_out',
] as const;
export type AuditBreak = (typeof AUDIT_BREAKS)[number];

/** An export as Part 2 Annex A.4 has it: the members that this tab reads or changes. */
export interface MandateExport {
  type: string;
  mandates: string[];
  approvals: { approval: string }[];
  kept: { step: string; at: number }[];
  notes?: string[];
  record: string[];
  timestamps: unknown[];
}

/** The tab's data (tryAuditData.json, made by the OBT test kit). */
export interface TryAuditData {
  /** The amounts of the test mandate and of the two buys, as decimal texts: the page's words name them. */
  amounts: { currency: string; alone: string; month: string; small: string; large: string };
  /** What a reader holds of the test shop after its own check of the shop's Business Key. */
  shop: { keyDigest: string; publicKey: JsonWebKey; nbf: number; exp: number };
  /** The export in which the owner approved the large buy, and the same case with no approval. */
  approved: MandateExport;
  unapproved: MandateExport;
}

export type AuditReplay = Awaited<ReturnType<typeof replayMandate>>;

/** The data rules of Part 2 clause 11 that the replay runs: the rules package's own, as every tab of this page takes its rules. */
const RULES = { checkMandateData, checkRecordEntryData, checkExportData, checkStepClaims };

/** What a step of the answer is: its kind, and for an accept the price of the quote that it answers (null: the export lacks that quote). */
export interface AuditStepShown {
  kind: string;
  price: { amount: string; currency: string } | null;
}

/** What one try did and what the replay said. */
export interface AuditTry {
  kind: AuditBreak;
  /** The export as the auditor got it. */
  exported: MandateExport;
  /** True when the auditor holds the shop's key. */
  shopKey: boolean;
  result: AuditReplay;
  /** What each step of `result.steps` is, in the same order. */
  shown: AuditStepShown[];
  amounts: TryAuditData['amounts'];
}

const dec = new TextDecoder();
const fromB64url = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const objectOf = (text: string): Record<string, unknown> => JSON.parse(text) as Record<string, unknown>;

/** The kept steps by their step digests, each with its members. */
async function keptByDigest(exported: MandateExport): Promise<Map<string, Record<string, unknown>>> {
  const out = new Map<string, Record<string, unknown>>();
  for (const k of exported.kept) {
    const members = stepMembersOf(k.step);
    if (members) out.set(await stepDigestOf(k.step), members);
  }
  return out;
}

/** The record's entry that sent a step to the owner (`checked`, `ask`): its place and its members. The test data holds one. */
function askedEntryOf(exported: MandateExport): { at: number; entry: Record<string, unknown> } {
  const entries = exported.record.map(objectOf);
  const at = entries.findIndex((e) => e.event === 'checked' && e.answer === 'ask');
  if (at < 0) throw new Error('the example record holds no step that the rules sent to the owner');
  return { at, entry: entries[at] };
}

/** The export of a break: one thing changed, the rest as the test kit made it. */
async function exportOf(kind: AuditBreak, data: TryAuditData): Promise<MandateExport> {
  const e = data.approved;
  if (kind === 'no_approval') return data.unapproved;
  if (kind === 'record_changed') {
    // The answer of the large buy, from "ask the owner" to "yes": what a business would change to hide a missing approval.
    const { at, entry } = askedEntryOf(e);
    const { consent: _consent, ...rest } = entry;
    const changed = JSON.stringify({ ...rest, answer: 'yes', because: [] });
    return { ...e, record: e.record.map((line, i) => (i === at ? changed : line)) };
  }
  if (kind === 'rules_not_approved') {
    // Without the approval record whose approval object names the mandate version (clause 12).
    const version = e.record.map(objectOf).find((x) => x.event === 'mandate')?.mandate;
    const names = (a: { approval: string }): boolean => {
      const steps = objectOf(dec.decode(fromB64url(a.approval))).steps;
      return Array.isArray(steps) && steps.some((s) => (s as { step?: unknown }).step === version);
    };
    return { ...e, approvals: e.approvals.filter((a) => !names(a)) };
  }
  if (kind === 'quote_left_out') {
    // Without the quote that the large buy accepts.
    const kept = await keptByDigest(e);
    const quote = kept.get(String(askedEntryOf(e).entry.step))?.answers;
    const digests = await Promise.all(e.kept.map((k) => stepDigestOf(k.step)));
    return { ...e, kept: e.kept.filter((_, i) => digests[i] !== quote) };
  }
  if (kind === 'notes_left_out') {
    const { notes: _notes, ...rest } = e;
    return rest;
  }
  return e;
}

/**
 * One try: the export of the break, replayed by the real `replayMandate` with the data rules of Part 2 clause 11.
 * The auditor's hook gives the shop's key for a note that the shop's holder key signed, at a time in the life of that
 * key; for `no_shop_key` the auditor has no hook.
 */
export async function tryAudit(kind: AuditBreak, data: TryAuditData): Promise<AuditTry> {
  const exported = await exportOf(kind, data);
  const { keyDigest, publicKey, nbf, exp } = data.shop;
  const shopKey = kind !== 'no_shop_key';
  const signerOf = (payload: Record<string, unknown>, at: number): { keyDigest: string; publicKey: JsonWebKey; exp: number } | undefined => (
    payload.from === keyDigest && payload.permit === undefined && at >= nbf && at < exp ? { keyDigest, publicKey, exp } : undefined
  );
  const result = await replayMandate(exported, { rules: RULES, ...(shopKey ? { signerOf } : {}) });
  const kept = await keptByDigest(exported);
  const shown = result.steps.map((s): AuditStepShown => {
    const members = kept.get(s.step);
    const kindOf = typeof members?.kind === 'string' ? members.kind : '';
    const quote = kindOf === 'accept' && typeof members?.answers === 'string' ? kept.get(members.answers) : undefined;
    const price = quote && typeof quote.amount === 'string' && typeof quote.currency === 'string' ? { amount: quote.amount, currency: quote.currency } : null;
    return { kind: kindOf, price };
  });
  return { kind, exported, shopKey, result, shown, amounts: data.amounts };
}

// ── The answer, in words ──────────────────────────────────────────────────────

/** The rows of Part 2 clause 11.3 that the card links to: the replay's order, its codes, and what a step rests on. */
export const REPLAY_ORDER_ROW = 'OBT-PMT-11.3-08';
export const REPLAY_CODES_ROW = 'OBT-PMT-11.3-09';
export const REPLAY_RESTS_ROW = 'OBT-PMT-11.3-11';

type Tone = 'ok' | 'warn' | 'bad';

/** The card's words for each verdict of the replay; a refusal of the export with no words of its own reads `other`. */
const VERDICT_WORD: Readonly<Record<AuditReplay['verdict'], AuditVerdictWord>> = {
  ok: 'ok', breach: 'breach', not_checked: 'not_checked', bad_record: 'bad_record', version_not_approved: 'version_not_approved',
  bad_export: 'other', bad_mandate: 'other', no_rules: 'other',
};
/** The verdicts of a replay that read the steps (OBT-PMT-11.3-09); any other is a refusal of the export (11.3-08). */
const READ_VERDICTS: readonly AuditReplay['verdict'][] = ['ok', 'breach', 'not_checked'];
const STEP_TONE: Readonly<Record<ReplayStepCode, 'ok' | 'bad' | 'skip'>> = {
  ok: 'ok', approved: 'ok', breach: 'bad', fact_mismatch: 'bad', answer_mismatch: 'bad', version_not_in_force: 'bad', bad_entry: 'bad', not_checked: 'skip',
};
const STEP_MARK = { ok: '✓', bad: '✗', skip: '!' } as const;

const priceOf = (lang: SiteLang, amount: string, currency: string): string => (
  new Intl.NumberFormat(SITE_WORDS[lang].flow.dateLocale, { style: 'currency', currency }).format(Number(amount))
);

/** A link to a row of Part 2, with the code that the row gives. */
function ruleLink(W: AuditTryWords, code: string, row: string): string {
  return `<code>${escapeHtmlValue(code)}</code>, <a href="${PART2_ADDRESS}#${row}">${escapeHtmlValue(fillWord(W.rule, { id: row }))}</a>`;
}

function auditVerdictOf(W: AuditTryWords, o: AuditTry): { tone: Tone; mark: string; title: string; line: string } {
  const v = o.result.verdict;
  const words = W.verdict[VERDICT_WORD[v]];
  const [tone, mark]: [Tone, string] = v === 'ok' ? ['ok', '✓'] : v === 'not_checked' ? ['warn', '!'] : ['bad', '✗'];
  return { tone, mark, title: words.title, line: fillWord(words.line, { d: o.result.detail.replace(/\.$/, '') }) };
}

/** The card's rows: whose record it is, and over the steps that the replay read, how many the shop signed for. */
function auditRowsOf(W: AuditTryWords, o: AuditTry): string {
  const A = W.rows;
  const r = o.result.rests;
  const read = READ_VERDICTS.includes(o.result.verdict);
  const of = (m: number): string => fillWord(A.of, { m: String(m), n: String(r.steps) });
  const rows: [string, string][] = [
    [A.business, escapeHtmlValue(A.businessValue)],
    [A.shop, escapeHtmlValue(A.shopValue)],
    ...(read ? [
      [A.steps, escapeHtmlValue(String(r.steps))], [A.shopSigned, escapeHtmlValue(of(r.gotNote))], [A.ownWord, escapeHtmlValue(of(r.ownWord))],
    ] as [string, string][] : []),
    [A.verdict, ruleLink(W, o.result.verdict, read ? REPLAY_CODES_ROW : REPLAY_ORDER_ROW)],
  ];
  return `<dl class="facts">${rows.map(([k, v]) => `<dt>${escapeHtmlValue(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
}

/** The steps that the replay read, each with what it is, what the replay says of it, what it rests on, and its codes. */
function auditStepsOf(W: AuditTryWords, o: AuditTry, lang: SiteLang): string {
  const list = new Intl.ListFormat(SITE_WORDS[lang].flow.dateLocale, { style: 'long', type: 'conjunction' });
  const items = o.result.steps.map((s, i): ShownStep => {
    const shown = o.shown[i];
    const label = shown.kind === 'request' ? W.step.request
      : shown.kind === 'accept' ? (shown.price ? fillWord(W.step.accept, { price: priceOf(lang, shown.price.amount, shown.price.currency) }) : W.step.acceptNoPrice)
        : fillWord(W.step.other, { kind: shown.kind });
    const lines: string[] = [];
    if (s.answer === 'ask') {
      const why = (s.because ?? []).map((name) => (name === 'price' || name === 'month' ? W.because[name] : fillWord(W.becauseOther, { name })));
      lines.push(why.length ? fillWord(W.asked, { why: list.format(why) }) : W.askedPlain);
      lines.push(s.code === 'breach' ? W.code.breachAsk : W.code[s.code]);
    } else {
      lines.push(W.code[s.code]);
    }
    const rests = s.rests;
    lines.push(rests.on === 'own_word' ? W.rests[rests.why] : W.rests[rests.on]);
    for (const t of s.totals ?? []) {
      if (t.operand !== 'obt:monthTotal' || t.steps === 0) continue;
      lines.push(fillWord(W.total, { n: String(t.steps), m: String(t.gotNote) }));
      if (!t.complete) lines.push(W.totalIncomplete);
    }
    const tone = STEP_TONE[s.code];
    const codes = `${ruleLink(W, s.code, REPLAY_CODES_ROW)}; ${ruleLink(W, rests.on === 'own_word' ? `${rests.on}, ${rests.why}` : rests.on, REPLAY_RESTS_ROW)}`;
    return { tone, mark: STEP_MARK[tone], html: `<b>${escapeHtmlValue(label)}</b>`
      + lines.map((l) => `<br><span class="d">${escapeHtmlValue(l)}</span>`).join('')
      + `<br><span class="c">${codes}</span>` };
  });
  return stepsHtml(items, SITE_WORDS[lang].flow.fold);
}

/**
 * The answer of the audit tab: what the break shows, then the card: the verdict, whose record it is and how many
 * steps the shop signed for, each step open with its codes and its rows of Part 2 clause 11.3, and the replay's own
 * answer. No live region of its own: the page's #try-said hears `said`, the verdict and the lesson in one short line.
 */
export function renderAuditTry(o: AuditTry, lang: SiteLang = 'en'): { html: string; said: string } {
  const W = AUDIT_TRY_WORDS[lang];
  const v = auditVerdictOf(W, o);
  const word = fillWord(W.lesson[o.kind], { large: priceOf(lang, o.amounts.large, o.amounts.currency) });
  const card = `<article class="answer tone-${v.tone}">`
    + `<header class="verdict"><span class="mark" aria-hidden="true">${escapeHtmlValue(v.mark)}</span><div><h3>${escapeHtmlValue(v.title)}</h3><p>${escapeHtmlValue(v.line)}</p></div></header>`
    + auditRowsOf(W, o)
    + (o.result.steps.length ? `<details class="how" open><summary>${escapeHtmlValue(W.how)}</summary>${auditStepsOf(W, o, lang)}</details>` : '')
    + `<details class="json"><summary>${escapeHtmlValue(W.json)}</summary><pre>${escapeHtmlValue(JSON.stringify(o.result, null, 2))}</pre></details>`
    + '</article>';
  return { html: `<p class="lesson">${escapeHtmlValue(word)}</p>${card}`, said: `${v.title}. ${word}` };
}
