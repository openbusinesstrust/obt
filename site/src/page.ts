/**
 * The OBT landing page's script: wires the checker (checkerFlow.ts) to the page. Its data (the issuer list, the
 * examples, the type metadata) is in the page as JSON (#obt-data). No storage, no cookie, no other request than the
 * ones checkerFlow names (the status list; the receipt and its time stamp at a pasted https address). Never innerHTML of a value that is
 * not escaped: renderOutcome and renderProblem escape every value.
 */
import {
  classifyFile, fromBase64, renderOutcome, renderProblem, resolvePasted, runCheck, EXAMPLE_NAMES,
  type ExampleName, type Net, type SiteData, bodyOf, FETCH_TEXT_MAX, FETCH_BYTES_MAX } from './checkerFlow.js';
import { SITE_LANGS, SITE_WORDS, fillWord, type SiteLang } from './siteWords.js';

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

function start(): void {
  const data = siteData();
  const lang: SiteLang = data.lang ?? 'en';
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

  const stampChip = document.getElementById('stamp-chip') as HTMLElement;
  const stampName = document.getElementById('stamp-name') as HTMLElement;
  const stampClear = document.getElementById('stamp-clear') as HTMLButtonElement;

  let doc: { name: string; bytes: Uint8Array } | null = null;
  let stamp: { name: string; bytes: Uint8Array } | null = null;
  let example: ExampleName | null = null;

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
    result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  async function check(): Promise<void> {
    busy(true);
    try {
      if (example) {
        const compact = example === 'cancelled' ? data.example.receipts.valid : data.example.receipts[example];
        show(renderOutcome(await runCheck({ compact, example, document: doc ?? undefined }, data, net), timeZone, lang));
        return;
      }
      const resolved = await resolvePasted(input.value, net, lang);
      if (resolved.kind === 'problem') { show(renderProblem(resolved.message, lang)); return; }
      show(renderOutcome(await runCheck({
        compact: resolved.compact, document: doc ?? undefined, address: resolved.address, timeStamp: stamp ?? undefined,
      }, data, net), timeZone, lang));
    } catch (err) {
      show(renderProblem(fillWord(F.problems.stopped, { d: err instanceof Error ? err.message : String(err) }), lang));
    } finally {
      busy(false);
    }
  }

  async function take(list: FileList | null): Promise<void> {
    for (const file of Array.from(list ?? [])) {
      if (file.size > DOCUMENT_MAX) { show(renderProblem(fillWord(F.problems.tooLarge, { name: file.name }), lang)); continue; }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const kind = classifyFile(bytes);
      if (kind.kind === 'receipt') { input.value = kind.compact; example = null; } else if (kind.kind === 'timestamp') { stamp = { name: file.name, bytes }; } else { doc = { name: file.name, bytes }; }
    }
    showDoc();
  }

  button.addEventListener('click', () => { void check(); });
  input.addEventListener('input', () => { example = null; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); void check(); } });
  files.addEventListener('change', () => { void take(files.files); files.value = ''; });
  docClear.addEventListener('click', () => { doc = null; showDoc(); });
  stampClear.addEventListener('click', () => { stamp = null; showDoc(); });
  for (const ev of ['dragenter', 'dragover'] as const) drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); });
  for (const ev of ['dragleave', 'drop'] as const) drop.addEventListener(ev, () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); void take(e.dataTransfer?.files ?? null); });
  for (const chip of Array.from(document.querySelectorAll<HTMLButtonElement>('[data-example]'))) {
    chip.addEventListener('click', () => {
      const name = chip.dataset.example as ExampleName;
      if (!EXAMPLE_NAMES.includes(name)) return;
      example = name;
      input.value = name === 'cancelled' ? data.example.receipts.valid : data.example.receipts[name];
      void check();
    });
  }
  showDoc();
  button.disabled = false;
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
