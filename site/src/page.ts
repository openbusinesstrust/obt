/**
 * The OBT landing page's script: wires the checker (checkerFlow.ts) to the page. Its data (the issuer list, the
 * examples, the type metadata) is in the page as JSON (#obt-data). No storage, no cookie, no other request than the
 * ones checkerFlow names (the status list; the authority's revocation list; the receipt and its time stamp at a pasted https address). Never innerHTML of a value that is
 * not escaped: renderOutcome and renderProblem escape every value.
 */
import {
  classifyFile, fromBase64, renderOutcome, renderProblem, resolvePasted, runCheck, EXAMPLE_NAMES,
  type ExampleName, type Net, type SiteData, bodyOf, FETCH_TEXT_MAX, FETCH_BYTES_MAX } from './checkerFlow.js';
import { SITE_LANGS, SITE_WORDS, fillWord, type SiteLang } from './siteWords.js';
import { startSaleFlow } from './saleFlow.js';
import { saleWordsOf } from './saleWords.js';
import { RECEIPT_BREAKS, factPathOf, renderTry, tryReceipt, type ReceiptBreak } from './tryFlow.js';

interface RawData {
  issuers: { name: string; der: string; ids: string[] }[];
  timeStampAuthorities: { name: string; der: string }[];
  example: {
    root: string; tsaRoot: string; stamp: string; crl: string; now: string; receipts: SiteData['example']['receipts']; status: SiteData['example']['status'];
  };
  typeMetadata: string;
  engineListing: SiteData['engineListing'];
  lang?: string;
}

const DOCUMENT_MAX = 50 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 10_000;

function siteData(): SiteData {
  const raw = JSON.parse(document.getElementById('obt-data')?.textContent ?? '{}') as RawData;
  return {
    issuers: raw.issuers.map((i) => ({ name: i.name, der: fromBase64(i.der), ids: i.ids })),
    timeStampAuthorities: raw.timeStampAuthorities.map((a) => ({ name: a.name, der: fromBase64(a.der) })),
    example: {
      ...raw.example, root: fromBase64(raw.example.root), tsaRoot: fromBase64(raw.example.tsaRoot), stamp: fromBase64(raw.example.stamp),
      crl: fromBase64(raw.example.crl),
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
 * "Try a part" (tryFlow.ts): each change of the break runs the real check on the example, offline. The first check runs
 * when the part comes into view, so a visitor who never scrolls there makes none. An answer shows only while its break
 * is still the one picked.
 */
function startTry(data: SiteData, lang: SiteLang, timeZone: string): void {
  const box = document.getElementById('try-breaks');
  const out = document.getElementById('try-result');
  const said = document.getElementById('try-said');
  if (!box || !out || !said) return;
  let generation = 0;
  const run = async (): Promise<void> => {
    const picked = box.querySelector<HTMLInputElement>('input[name="try-receipt"]:checked')?.value;
    if (!picked || !(RECEIPT_BREAKS as readonly string[]).includes(picked)) return;
    const kind = picked as ReceiptBreak;
    const mine = ++generation;
    out.classList.add('stale');
    try {
      const [o, fact] = await Promise.all([tryReceipt(kind, data, net), factPathOf(data.example.receipts.valid, kind)]);
      if (mine === generation) {
        const answer = renderTry(o, kind, fact, timeZone, lang);
        out.innerHTML = answer.html;
        said.textContent = answer.said;
      }
    } catch (err) {
      if (mine === generation) out.innerHTML = renderProblem(fillWord(SITE_WORDS[lang].flow.problems.stopped, { d: err instanceof Error ? err.message : String(err) }), lang);
    } finally {
      if (mine === generation) out.classList.remove('stale');
    }
  };
  box.addEventListener('change', () => { void run(); });
  // A browser with no IntersectionObserver checks at the first pick only.
  if (typeof IntersectionObserver !== 'function') return;
  const seen = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { seen.disconnect(); void run(); }
  });
  seen.observe(out);
}

function start(): void {
  const data = siteData();
  const lang: SiteLang = data.lang ?? 'en';
  // The drawing of one sale (saleFlow.ts) is its own part of the page: a fault there never stops the checker.
  try { startSaleFlow(saleWordsOf(lang)); } catch (err) { console.error(err); }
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
  try { startTry(data, lang, timeZone); } catch (err) { console.error(err); }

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
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
