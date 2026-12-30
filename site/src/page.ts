/**
 * The OBT landing page's script: wires the checker (checkerFlow.ts) to the page. Its data (the issuer list, the
 * examples, the type metadata) is in the page as JSON (#obt-data). No storage, no cookie (the reader's place
 * is kept in the browser's own history entry: readerPlace.ts), no other request than the
 * ones checkerFlow names (the status list; the authority's revocation list; the receipt and its time stamp at a pasted https address). Never innerHTML of a value that is
 * not escaped: renderOutcome and renderProblem escape every value.
 */
import {
  classifyFile, fromBase64, renderOutcome, renderProblem, resolvePasted, runCheck, EXAMPLE_NAMES,
  type ExampleName, type Net, type SiteData, bodyOf, FETCH_TEXT_MAX, FETCH_BYTES_MAX } from './checkerFlow.js';
import { SITE_LANGS, SITE_WORDS, fillWord, wordsFrom, type SiteLang } from './siteWords.js';
import { shutGateOf, startLock } from './lockFlow.js';
import { startSaleFlow } from './saleFlow.js';
import { keepPlace } from './readerPlace.js';
import { RECEIPT_BREAKS, factPathOf, renderTry, tryReceipt } from './tryFlow.js';
import { KEY_BREAKS, KEY_FACTS, renderKeyTry, tryKey, tryKeyDataOf, type KeyBreak, type KeyFact, type TryKeyData, type TryKeyRaw } from './tryKeyFlow.js';
import { PERMIT_ACTS, PERMIT_BREAKS, renderPermitTry, tryPermit, tryPermitDataOf, type PermitBreak, type TryPermitData, type TryPermitRaw } from './tryPermitFlow.js';
import { STEP_BREAKS, renderStepTry, tryDeal, type StepBreak } from './tryStepFlow.js';
import { PART_BREAKS, renderPartsTry, tryParts, type PartBreak } from './tryPartsFlow.js';
import { AUDIT_BREAKS, renderAuditTry, tryAudit, type AuditBreak, type TryAuditData } from './tryAuditFlow.js';

interface RawData {
  issuers: { name: string; der: string; ids: string[]; policies: Record<string, string[]> }[];
  timeStampAuthorities: { name: string; der: string }[];
  example: {
    root: string; tsaRoot: string; stamp: string; crl: string; tsaCrl: string; tsaCrlUri: string; now: string; receipts: SiteData['example']['receipts']; status: SiteData['example']['status'];
  };
  typeMetadata: string;
  engineListing: SiteData['engineListing'];
  lang?: string;
  /** The drawing's words in the page's language, by their English; none on the English page (saleWords.ts). */
  sale: Record<string, string>;
  /** "Try a part", the Business Key tab (tryKeyFlow.ts). */
  tryKey: TryKeyRaw;
  /** "Try a part", the Agent Permit tab (tryPermitFlow.ts): the permit type's metadata; its business is the key tab's. */
  tryPermit: TryPermitRaw;
  /** "Try a part", the audit tab (tryAuditFlow.ts): two mandate exports of a test business, made by the OBT test kit. */
  tryAudit: TryAuditData;
}

const DOCUMENT_MAX = 50 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 10_000;

/** The page's data (#obt-data), read once: the checker's, and the Business Key, Agent Permit and audit tabs'. */
function pageData(): { data: SiteData; sale: Record<string, string>; tryKeyRaw: TryKeyRaw | undefined; tryPermitRaw: TryPermitRaw | undefined; tryAuditRaw: TryAuditData | undefined } {
  const raw = JSON.parse(document.getElementById('obt-data')?.textContent ?? '{}') as RawData;
  return { data: siteDataOf(raw), sale: raw.sale, tryKeyRaw: raw.tryKey, tryPermitRaw: raw.tryPermit, tryAuditRaw: raw.tryAudit };
}

function siteDataOf(raw: RawData): SiteData {
  return {
    issuers: raw.issuers.map((i) => ({ name: i.name, der: fromBase64(i.der), ids: i.ids, policies: i.policies })),
    timeStampAuthorities: raw.timeStampAuthorities.map((a) => ({ name: a.name, der: fromBase64(a.der) })),
    example: {
      ...raw.example, root: fromBase64(raw.example.root), tsaRoot: fromBase64(raw.example.tsaRoot), stamp: fromBase64(raw.example.stamp),
      crl: fromBase64(raw.example.crl), tsaCrl: fromBase64(raw.example.tsaCrl),
    },
    typeMetadata: fromBase64(raw.typeMetadata),
    engineListing: raw.engineListing,
    lang: (SITE_LANGS as readonly string[]).includes(raw.lang ?? '') ? raw.lang as SiteLang : 'en',
  };
}

/** One GET with no credentials, no referrer, no cache, and a time limit; `read` takes the answer. */
async function get<T>(uri: string, accept: string, read: (res: Response) => Promise<T>): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(uri, { headers: { Accept: accept }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: ctl.signal });
    return await read(res);
  } catch (err) {
    if (ctl.signal.aborted) throw new Error('no answer within 10 seconds');
    throw err instanceof TypeError ? new Error('it cannot be reached from this page') : err;
  } finally {
    clearTimeout(timer);
  }
}

const net: Net = {
  fetchText: (uri, accept) => get(uri, accept, async (res) => {
    if (!res.ok) throw new Error(`it answered ${res.status}`);
    return new TextDecoder().decode(await bodyOf(res, FETCH_TEXT_MAX));
  }),
  fetchBytes: (uri, accept) => get(uri, accept, async (res) => {
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`it answered ${res.status}`);
    return bodyOf(res, FETCH_BYTES_MAX);
  }),
};

/**
 * An answer into its place. A visitor who already reads below the section (its end is above the middle of the window)
 * keeps what they read where it is: the longer section grows upwards for them.
 */
function putAnswer(out: HTMLElement, html: string): void {
  const [win, root, section] = [out.ownerDocument.defaultView, out.ownerDocument.documentElement, out.closest('section') ?? out];
  const foot = (): number => section.getBoundingClientRect().bottom;
  const before = foot();
  root.style.overflowAnchor = 'none';
  out.innerHTML = html;
  const by = foot() - before;
  if (win && before <= win.innerHeight / 2 && by !== 0) win.scrollBy({ top: by, behavior: 'instant' });
  root.style.overflowAnchor = '';
}

/**
 * One tab of "Try a part": each call checks what is picked now and shows its answer in `out`, and its short line in the
 * one live region `said`, which it writes only while its tab is open (`isOpen`): a late answer of a tab the visitor
 * left never speaks over the open one. An answer shows only while it is still the last one asked for. `check` gives
 * null when nothing checkable is picked.
 */
function tryRunner(out: HTMLElement, said: HTMLElement, lang: SiteLang, isOpen: () => boolean, check: () => Promise<{ html: string; said: string }> | null): () => Promise<void> {
  let generation = 0;
  return async () => {
    const mine = ++generation;
    out.classList.add('stale');
    try {
      const pending = check();
      if (!pending) return;
      const answer = await pending;
      if (mine === generation) {
        putAnswer(out, answer.html);
        if (isOpen()) said.textContent = answer.said;
      }
    } catch (err) {
      if (mine === generation) {
        // The live line says the problem too, so a screen reader never keeps the last answer's line.
        const problem = fillWord(SITE_WORDS[lang].flow.problems.stopped, { d: err instanceof Error ? err.message : String(err) });
        putAnswer(out, renderProblem(problem, lang));
        if (isOpen()) said.textContent = problem;
      }
    } finally {
      if (mine === generation) out.classList.remove('stale');
    }
  };
}

/** The value of the picked radio named `name` inside `box`, when it is one of `allowed`. */
function pickedOf<T extends string>(box: HTMLElement, name: string, allowed: readonly T[]): T | null {
  const v = box.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value;
  return v !== undefined && (allowed as readonly string[]).includes(v) ? v as T : null;
}

/**
 * "Try a part": a tab for each part (tryKeyFlow.ts, the Business Key; tryPermitFlow.ts, the Agent Permit; tryStepFlow.ts,
 * the deal steps; tryPartsFlow.ts, the parts of a delivery; tryFlow.ts, the receipt; tryAuditFlow.ts, the replay of a
 * mandate export). Each change in a tab
 * runs the real check on its example, offline. The first check of the open tab runs when the section comes into view,
 * so a visitor who never scrolls there makes none; another tab runs its first check when it is opened. A browser with
 * no IntersectionObserver checks at the first pick only. The tabs follow the ARIA tabs pattern: the arrow keys, Home
 * and End move between them.
 */
function startTry(data: SiteData, keyData: TryKeyData | null, permitData: TryPermitData | null, auditData: TryAuditData | null, lang: SiteLang, timeZone: string): void {
  const section = document.getElementById('try');
  const said = document.getElementById('try-said');
  const receiptBox = document.getElementById('try-breaks');
  const receiptOut = document.getElementById('try-result');
  const keyPanel = document.getElementById('try-key');
  const keyOut = document.getElementById('try-key-result');
  const permitPanel = document.getElementById('try-permit');
  const permitOut = document.getElementById('try-permit-result');
  const stepPanel = document.getElementById('try-step');
  const stepOut = document.getElementById('try-step-result');
  const partsPanel = document.getElementById('try-parts');
  const partsOut = document.getElementById('try-parts-result');
  const auditPanel = document.getElementById('try-audit');
  const auditOut = document.getElementById('try-audit-result');
  if (!section || !said || !receiptBox || !receiptOut || !keyPanel || !keyOut || !permitPanel || !permitOut || !stepPanel || !stepOut || !partsPanel || !partsOut || !auditPanel || !auditOut) return;
  const receiptPanel = document.getElementById('try-receipt');
  const isOpen = (panel: HTMLElement | null) => (): boolean => panel !== null && !panel.hidden;
  const runs: Record<string, () => Promise<void>> = {
    'try-receipt': tryRunner(receiptOut, said, lang, isOpen(receiptPanel), () => {
      const kind = pickedOf(receiptBox, 'try-receipt', RECEIPT_BREAKS);
      if (!kind) return null;
      return Promise.all([tryReceipt(kind, data, net), factPathOf(data.example.receipts.valid, kind)])
        .then(([o, fact]) => renderTry(o, kind, fact, timeZone, lang));
    }),
    'try-key': tryRunner(keyOut, said, lang, isOpen(keyPanel), () => {
      const kind = pickedOf<KeyBreak>(keyPanel, 'try-key', KEY_BREAKS);
      if (!kind || !keyData) return null;
      const shown = [...keyPanel.querySelectorAll<HTMLInputElement>('input[name="try-key-fact"]:checked')]
        .map((i) => i.value).filter((v): v is KeyFact => (KEY_FACTS as readonly string[]).includes(v));
      return tryKey(kind, shown, keyData).then((o) => renderKeyTry(o, lang));
    }),
    'try-permit': tryRunner(permitOut, said, lang, isOpen(permitPanel), () => {
      const kind = pickedOf<PermitBreak>(permitPanel, 'try-permit', PERMIT_BREAKS);
      if (!kind || !keyData || !permitData) return null;
      const acts = [...permitPanel.querySelectorAll<HTMLInputElement>('input[name="try-permit-act"]:checked')]
        .map((i) => i.value).filter((v) => (PERMIT_ACTS as readonly string[]).includes(v));
      return tryPermit(kind, acts, keyData, permitData).then((o) => renderPermitTry(o, lang));
    }),
    'try-step': tryRunner(stepOut, said, lang, isOpen(stepPanel), () => {
      const kind = pickedOf<StepBreak>(stepPanel, 'try-step', STEP_BREAKS);
      if (!kind || !keyData) return null;
      return tryDeal(kind, keyData).then((o) => renderStepTry(o, lang));
    }),
    'try-parts': tryRunner(partsOut, said, lang, isOpen(partsPanel), () => {
      const kind = pickedOf<PartBreak>(partsPanel, 'try-parts', PART_BREAKS);
      if (!kind || !keyData) return null;
      const second = partsPanel.querySelector<HTMLInputElement>('input[name="try-parts-second"]')?.checked === true;
      return tryParts(kind, second, keyData).then((o) => renderPartsTry(o, lang));
    }),
    'try-audit': tryRunner(auditOut, said, lang, isOpen(auditPanel), () => {
      const kind = pickedOf<AuditBreak>(auditPanel, 'try-audit', AUDIT_BREAKS);
      if (!kind || !auditData) return null;
      return tryAudit(kind, auditData).then((o) => renderAuditTry(o, lang));
    }),
  };
  const ran = new Set<string>();
  const run = (panel: string): void => { ran.add(panel); void runs[panel]?.(); };
  receiptBox.addEventListener('change', () => run('try-receipt'));
  keyPanel.addEventListener('change', () => run('try-key'));
  permitPanel.addEventListener('change', () => run('try-permit'));
  stepPanel.addEventListener('change', () => run('try-step'));
  partsPanel.addEventListener('change', () => run('try-parts'));
  auditPanel.addEventListener('change', () => run('try-audit'));

  let seen = false;
  const tabs = [...section.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  let current: HTMLButtonElement | null = null;
  const select = (tab: HTMLButtonElement, focus: boolean): void => {
    // Another tab: the live line holds nothing of the one left.
    if (current !== null && tab !== current) said.textContent = '';
    current = tab;
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls') ?? '');
      if (panel) panel.hidden = !on;
    }
    if (focus) tab.focus();
    const panel = tab.getAttribute('aria-controls') ?? '';
    if (seen && !ran.has(panel)) run(panel);
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t, false));
    t.addEventListener('keydown', (e: KeyboardEvent) => {
      const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
      if (to === null) return;
      e.preventDefault();
      select(tabs[(to + tabs.length) % tabs.length], true);
    });
  });
  // A link to one tab (`#try-key`, from a worked example on a spec page) opens that tab and shows it.
  // Through `document`, never the bare globals `location` and `window`: the page runs where only `document` is given.
  const linked = (): HTMLButtonElement | undefined => tabs.find((t) => document.location?.hash === `#${t.getAttribute('aria-controls') ?? ''}`);
  const open = linked() ?? tabs.find((t) => t.getAttribute('aria-selected') === 'true') ?? tabs[0];
  if (open) select(open, false);
  const showLinked = (): void => {
    const tab = linked();
    if (!tab) return;
    select(tab, false);
    document.getElementById(tab.getAttribute('aria-controls') ?? '')?.scrollIntoView();
  };
  if (linked()) showLinked();
  document.defaultView?.addEventListener('hashchange', showLinked);
  if (typeof IntersectionObserver !== 'function') return;
  // Only for a visitor who sees it and stays: an answer that opens under the top bar, or while a link scrolls past,
  // would push away the place the visitor asked for.
  let stay: ReturnType<typeof setTimeout> | undefined;
  const placeOf = (): number => Math.round(section.getBoundingClientRect().top);
  const view = new IntersectionObserver((entries) => {
    clearTimeout(stay);
    if (!entries[entries.length - 1].isIntersecting) return;
    const look = (from: number): void => { stay = setTimeout(() => (placeOf() === from ? first() : look(placeOf())), 300); };
    const first = (): void => {
      view.disconnect();
      seen = true;
      const panel = tabs.find((t) => t.getAttribute('aria-selected') === 'true')?.getAttribute('aria-controls');
      if (panel && !ran.has(panel)) run(panel);
    };
    look(placeOf());
  }, { rootMargin: '-120px 0px -15% 0px' });
  view.observe(section);
}

function start(): void {
  const back = document.defaultView ? keepPlace(document.defaultView) : () => undefined;
  const { data, sale, tryKeyRaw, tryPermitRaw, tryAuditRaw } = pageData();
  const lang: SiteLang = data.lang ?? 'en';
  // The lock in the header (lockFlow.ts) runs the real checks on the page's own examples, offline.
  try {
    if (tryKeyRaw && tryPermitRaw) {
      const [keyData, permitData] = [tryKeyDataOf(tryKeyRaw), tryPermitDataOf(tryPermitRaw)];
      startLock(lang, (what) => shutGateOf(what, data, keyData, permitData, net));
    }
  } catch (err) { console.error(err); }
  // The drawing of one sale (saleFlow.ts) is its own part of the page: a fault there never stops the checker.
  try { startSaleFlow(wordsFrom(sale), back); } catch (err) { console.error(err); }
  const F = SITE_WORDS[lang].flow;
  const input = document.getElementById('receipt-input') as HTMLTextAreaElement;
  const files = document.getElementById('files') as HTMLInputElement;
  const drop = document.getElementById('drop') as HTMLElement;
  const docChip = document.getElementById('doc-chip') as HTMLElement;
  const docName = document.getElementById('doc-name') as HTMLElement;
  const docClear = document.getElementById('doc-clear') as HTMLButtonElement;
  const button = document.getElementById('check') as HTMLButtonElement;
  const result = document.getElementById('result') as HTMLElement;
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  // "Try a part" is its own part of the page: a fault there never stops the checker.
  try {
    startTry(data, tryKeyRaw ? tryKeyDataOf(tryKeyRaw) : null, tryPermitRaw ? tryPermitDataOf(tryPermitRaw) : null, tryAuditRaw ?? null, lang, timeZone);
  } catch (err) { console.error(err); }

  const stampChip = document.getElementById('stamp-chip') as HTMLElement;
  const stampName = document.getElementById('stamp-name') as HTMLElement;
  const stampClear = document.getElementById('stamp-clear') as HTMLButtonElement;

  let doc: { name: string; bytes: Uint8Array } | null = null;
  let stamp: { name: string; bytes: Uint8Array } | null = null;
  let example: ExampleName | null = null;
  // Moved on by every change of the inputs and by every new check. A check shows its answer only while its own number
  // is still the current one: the answer of a check whose inputs changed, or that a newer check overtook, is dropped.
  let generation = 0;
  // The receipt in the box, as the check reads it (white space dropped). A time stamp is over one receipt: when the
  // receipt in the box changes, the stamp given for the one before goes, or an honest receipt would read "the stamp is
  // over another receipt". A stamp given while the box was empty waits for its receipt.
  const receiptOfBox = (): string => input.value.replace(/\s+/g, '');
  let receiptInBox = receiptOfBox();
  const receiptChanged = (): void => {
    const now = receiptOfBox();
    if (receiptInBox !== '' && now !== receiptInBox) stamp = null;
    receiptInBox = now;
  };

  const showDoc = (): void => {
    docChip.hidden = doc === null;
    docName.textContent = doc ? doc.name : '';
    stampChip.hidden = stamp === null;
    stampName.textContent = stamp ? stamp.name : '';
  };
  const busy = (on: boolean): void => {
    button.disabled = on;
    button.textContent = on ? F.busy.checking : F.busy.check;
    result.setAttribute('aria-busy', on ? 'true' : 'false');
    // The last answer stays in place, dimmed, until the new one replaces it: never read as the new one.
    result.classList.toggle('stale', on);
  };
  const show = (html: string): void => {
    result.innerHTML = html;
    result.hidden = false;
    // Smooth only for a visitor who did not ask for reduced motion (read at each answer: the setting can change).
    const calm = document.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
    result.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' });
  };
  // An answer is of the inputs it was given: a change to the receipt, the document or the time stamp takes it away, so
  // an old "Valid" is never read as the answer for what is now in the box. The change moves the generation on, so a
  // check still running for the old inputs shows nothing when it ends, and the button is free for the new ones.
  const forget = (): void => {
    generation += 1;
    busy(false);
    result.innerHTML = '';
    result.hidden = true;
  };

  async function check(): Promise<void> {
    const mine = ++generation;
    const answer = (html: string): void => { if (mine === generation) show(html); };
    busy(true);
    try {
      if (example) {
        const compact = example === 'cancelled' ? data.example.receipts.valid : data.example.receipts[example];
        answer(renderOutcome(await runCheck({ compact, example, document: doc ?? undefined }, data, net), timeZone, lang));
        return;
      }
      const resolved = await resolvePasted(input.value, net, lang);
      if (resolved.kind === 'problem') { answer(renderProblem(resolved.message, lang)); return; }
      answer(renderOutcome(await runCheck({
        compact: resolved.compact, document: doc ?? undefined, address: resolved.address, timeStamp: stamp ?? undefined,
      }, data, net), timeZone, lang));
    } catch (err) {
      answer(renderProblem(fillWord(F.problems.stopped, { d: err instanceof Error ? err.message : String(err) }), lang));
    } finally {
      // A newer check, or a change of the inputs, has taken the button over: only the current check frees it.
      if (mine === generation) busy(false);
    }
  }

  async function take(list: FileList | null): Promise<void> {
    // A stamp dropped together with a receipt is over that receipt: it stays, whichever of the two files comes first.
    // A stamp dropped beside an example leaves the example, as a typed edit does: an example has its own stamp, and a
    // chip names only a stamp the check reads.
    let dropped: { name: string; bytes: Uint8Array } | null = null;
    for (const file of Array.from(list ?? [])) {
      if (file.size > DOCUMENT_MAX) { show(renderProblem(fillWord(F.problems.tooLarge, { name: file.name }), lang)); continue; }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const kind = classifyFile(bytes);
      if (kind.kind === 'receipt') { input.value = kind.compact; example = null; receiptChanged(); if (dropped) stamp = dropped; } else if (kind.kind === 'timestamp') { dropped = { name: file.name, bytes }; stamp = dropped; example = null; } else { doc = { name: file.name, bytes }; }
      forget();
    }
    showDoc();
  }

  button.addEventListener('click', () => { void check(); });
  input.addEventListener('input', () => { example = null; receiptChanged(); showDoc(); forget(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void check(); } });
  files.addEventListener('change', () => { void take(files.files); files.value = ''; });
  docClear.addEventListener('click', () => { doc = null; showDoc(); forget(); });
  stampClear.addEventListener('click', () => { stamp = null; showDoc(); forget(); });
  for (const ev of ['dragenter', 'dragover'] as const) drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); });
  for (const ev of ['dragleave', 'drop'] as const) drop.addEventListener(ev, () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); void take(e.dataTransfer?.files ?? null); });
  for (const chip of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-example]'))) {
    chip.addEventListener('click', () => {
      const name = chip.dataset.example as ExampleName;
      if (!EXAMPLE_NAMES.includes(name)) return;
      input.value = name === 'cancelled' ? data.example.receipts.valid : data.example.receipts[name];
      // An example carries its own time stamp: a dropped one goes, whatever the box held.
      stamp = null;
      receiptChanged();
      example = name;
      showDoc();
      forget();
      void check();
    });
  }
  showDoc();
  button.disabled = false;
  // Every part has its length now: a reader who comes back is where they were.
  back();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
