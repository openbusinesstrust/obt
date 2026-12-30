/**
 * THE LOCK IN THE HEADER OF THE OBT LANDING PAGE: an agent wants to pay an invoice, and the money goes in only when three
 * gates are open. Each gate is one REAL check of the page's own examples, offline (the checker package, as in "Try a
 * part"): the Business Key (tryKeyFlow.ts), the Agent Permit (tryPermitFlow.ts) and the Compliance Receipt (tryFlow.ts).
 * A gate opens only when its check says yes; a check that cannot run leaves its gate shut. A visitor can break one thing
 * (cancel the key, remove the agent's right, change the amount) and see which gate stays shut.
 *
 * `shutGateOf` has no DOM, so a test runs each case in Node. `startLock` shows the answer: it sets data attributes and
 * words only, and the page's style does the rest (the page's policy allows no inline style in its markup).
 */
import type { Net, SiteData } from './checkerFlow.js';
import { startLight, tearAt } from './lockLight.js';
import { SITE_WORDS, type SiteLang } from './siteWords.js';
import { tryReceipt } from './tryFlow.js';
import { tryKey, type TryKeyData } from './tryKeyFlow.js';
import { tryPermit, type TryPermitData } from './tryPermitFlow.js';

/** The gates, from the outside in. */
export const LOCK_GATES = ['key', 'permit', 'receipt'] as const;
export type LockGate = (typeof LOCK_GATES)[number];
/** What the visitor broke, or `ok`: nothing. */
export type LockCase = 'ok' | LockGate;

/**
 * The first gate whose check does not say yes, or null when all three do.
 * - `key`: the business's key is shown with its proof; broken: its issuer cancelled it.
 * - `permit`: the agent asks to issue an invoice; broken: its permit holds other acts only.
 * - `receipt`: the example receipt; broken: the invoice in hand is another document than the one the receipt names.
 */
export async function shutGateOf(what: LockCase, data: SiteData, keyData: TryKeyData, permitData: TryPermitData, net: Net): Promise<LockGate | null> {
  const [key, permit, receipt] = await Promise.all([
    tryKey(what === 'key' ? 'cancel' : 'nothing', ['tax_id', 'vat_id'], keyData),
    what === 'permit' ? tryPermit('other_act', ['quote', 'order', 'accept'], keyData, permitData) : tryPermit('nothing', ['issue_invoice'], keyData, permitData),
    tryReceipt(what === 'receipt' ? 'other_document' : 'nothing', data, net),
  ]);
  const shown = (r: { verdict: string; complete: boolean; holderBound: boolean | null }): boolean => r.verdict === 'valid' && r.complete && r.holderBound === true;
  if (!shown(key.result)) return 'key';
  if (!shown(permit.result)) return 'permit';
  return receipt.result.verdict === 'valid' ? null : 'receipt';
}

/** How long one gate takes, and how long the money waits before the first one (in milliseconds). */
const GATE_MS = 720;
const FIRST_MS = 160;

/** Starts the lock of the page. `check` gives the gate that stays shut; the page runs it once for each case shown. */
export function startLock(lang: SiteLang, check: (what: LockCase) => Promise<LockGate | null>): void {
  const hero = document.getElementById('hero');
  const lock = document.getElementById('lock');
  const said = document.getElementById('lock-said');
  if (!hero || !lock || !said) return;
  const W = SITE_WORDS[lang].flow.lock;
  const win = document.defaultView;
  const calm = (): boolean => win?.matchMedia('(prefers-reduced-motion: reduce)').matches === true;
  const rows = LOCK_GATES.map((gate) => {
    const row = hero.querySelector<HTMLElement>(`[data-gate="${gate}"]`);
    const [mark, say, button] = [row?.querySelector<HTMLElement>('.m'), row?.querySelector<HTMLElement>('.say'), row?.querySelector<HTMLButtonElement>('button')];
    if (!row || !mark || !say || !button) throw new Error(`the header has no row for the gate ${gate}`);
    return { gate, row, mark, say, button, breaks: button.textContent ?? '' };
  });
  const rings = [...lock.querySelectorAll<SVGElement>('.ring')];
  const sum = lock.querySelector<SVGElement>('.sum');
  const canvas = document.getElementById('light') as HTMLCanvasElement | null;
  const light = canvas && !calm() ? startLight(canvas) : null;
  if (light) canvas?.parentElement?.classList.add('lit');

  /** The glitch: the filter of the picture (build/art.ts), moved by the one rule of a tear (lockLight.ts), then off. */
  const torn = document.getElementById('torn');
  const [noise, tear, ghost] = ['feTurbulence', 'feDisplacementMap', 'feOffset'].map((name) => lock.querySelector(`#glitch ${name}`));
  let from = 0;
  const glitch = (): void => {
    if (calm() || !torn || !noise || !tear || !ghost) return;
    hero.classList.add('glitch');
    torn.setAttribute('filter', 'url(#glitch)');
    const mine = Date.now();
    from = mine;
    let look = 0;
    const next = (): void => {
      if (mine !== from) return;
      const { seed, by } = calm() ? { seed: 0, by: 0 } : tearAt(Date.now() - mine);
      if (seed === 0) { torn.removeAttribute('filter'); hero.classList.remove('glitch'); return; }
      if (seed !== look) {
        look = seed;
        noise.setAttribute('seed', String(seed * 7));
        tear.setAttribute('scale', String(Math.round(1500 * by)));
        ghost.setAttribute('dx', String(seed === 1 ? -170 : 60));
      }
      setTimeout(next, 16);
    };
    next();
  };

  /** `open`: how many gates the money went through (4: it is in). `shut`: the gate that said no. */
  const show = (what: LockCase, open: number, shut: LockGate | null, running: boolean, ran = true): void => {
    lock.dataset.at = String(open);
    const now = shut ? 'no' : open > LOCK_GATES.length ? 'in' : 'busy';
    if (now === 'no' && lock.dataset.is !== 'no') glitch();
    lock.dataset.is = now;
    light?.set(now);
    rows.forEach((r, i) => {
      const is = shut === r.gate ? 'no' : open > i ? 'yes' : running && open === i ? 'now' : 'wait';
      r.row.dataset.is = is;
      if (rings[i]) rings[i].dataset.is = is === 'yes' ? 'open' : is === 'no' ? 'no' : 'shut';
      r.mark.textContent = is === 'yes' ? '✓' : is === 'no' ? '✗' : String(i + 1);
      // Words only for a "no": why. A gate that is shut for a reason the visitor did not make says only that.
      r.say.textContent = is === 'no' ? (ran && what === r.gate ? W[r.gate] : W.other) : '';
      // The button says "Break it"; a screen reader, and a pointer that rests on it, also hear what it breaks.
      const word = what === r.gate ? W.fix : r.breaks;
      r.button.textContent = word;
      r.button.setAttribute('aria-label', `${word}: ${r.button.dataset.act ?? ''}`);
      r.button.title = r.button.dataset.act ?? '';
    });
    if (sum) sum.textContent = what === 'receipt' ? W.changedSum : W.sum;
  };

  let current = 0;
  let showing: LockCase = 'ok';
  const run = (what: LockCase, wait: number, pressed: boolean): void => {
    const mine = ++current;
    showing = what;
    said.textContent = '';
    show(what, 0, null, false);
    // The check starts at once; the drawing waits for its answer. A check that fails to run opens no gate.
    let ran = true;
    const answer = check(what).catch((err: unknown) => { console.error(err); ran = false; return LOCK_GATES[0] as LockGate; });
    const pause = (ms: number): Promise<void> => (calm() ? Promise.resolve() : new Promise((done) => { setTimeout(done, ms); }));
    void (async () => {
      await pause(wait);
      if (mine !== current) return;
      show(what, 0, null, true);
      const shut = await answer;
      const last = shut ? LOCK_GATES.indexOf(shut) : LOCK_GATES.length + 1;
      for (let open = 0; ; open += 1) {
        if (mine !== current) return;
        show(what, open, null, true);
        if (open === last && !shut) break;
        await pause(GATE_MS);
        if (mine !== current) return;
        if (open === last) { show(what, open, shut, false, ran); break; }
      }
      // A screen reader hears the end of what the visitor asked for, never the example that runs by itself.
      if (pressed) said.textContent = shut ? `${W.refused} ${rows[last].say.textContent ?? ''}` : W.paid;
    })();
  };
  for (const r of rows) {
    r.button.disabled = false;
    r.button.addEventListener('click', () => run(showing === r.gate ? 'ok' : r.gate, FIRST_MS, true));
  }

  // The intro is the page's own style (it needs no script). The example starts when it ends; a press, a key or a
  // scroll ends it at once.
  const intro = typeof document.body.getAnimations === 'function' ? document.body.getAnimations({ subtree: true }) : [];
  const leftOf = (a: Animation): number => Number(a.effect?.getComputedTiming().endTime ?? 0) - Number(a.currentTime ?? 0);
  const introLeft = (): number => Math.max(0, ...intro.filter((a) => a.playState === 'running').map(leftOf));
  run('ok', introLeft() + FIRST_MS, false);
  const skip = (): void => {
    if (introLeft() === 0) return;
    for (const a of intro) a.finish();
    run('ok', FIRST_MS, false);
  };
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchmove']) document.addEventListener(ev, skip, { passive: true });
  const replay = document.getElementById('replay');
  if (!replay || intro.length === 0) return;
  replay.hidden = false;
  replay.addEventListener('click', () => {
    win?.scrollTo({ top: 0, behavior: 'instant' });
    // The intro flies: not for a visitor who asked for less motion since the page opened.
    if (!calm()) for (const a of intro) { a.currentTime = 0; a.play(); }
    run('ok', introLeft() + FIRST_MS, false);
  });
}
