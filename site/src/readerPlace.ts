/**
 * THE READER'S PLACE on the landing page, kept over a reload and over Back. The page gets much of its length from its
 * script (the drawing, the tabs), so a browser that puts back a number of pixels lands in another part of the page. So the
 * page keeps the place by what is there: the part in the middle of the window, and where the top of that part was.
 *
 * It is kept in the browser's own entry of this page in its history (`history.state`), beside the browser's own number of
 * pixels: no storage, no cookie, nothing sent; it goes with the tab. A page opened by a link has no such entry, so it
 * starts where the link says.
 */
interface Place { part: string; top: number }

/** How often a page that scrolls writes its place, at the most: a browser allows about 100 writes in 30 seconds. */
const WRITE_MS = 400;
/** How long after it has loaded a page may still get a new length by itself: the first answers, the letters. */
const SETTLE_MS = 800;
/** What a reader does to move the page (a screen reader only clicks). After the first of these, the page is theirs. */
const HANDS = ['wheel', 'touchmove', 'pointerdown', 'keydown', 'click'] as const;

const nameOf = (part: HTMLElement): string => part.id || part.tagName.toLowerCase();

/**
 * Keeps the place from now on. Gives back the function that puts the reader where they were: the page calls it when its
 * parts have their length. While the page still settles, and until the reader moves it, the place is held: against a part
 * above it that gets longer, and against the browser's own move to the place in the address. For a page newly opened it
 * does nothing.
 */
export function keepPlace(win: Window & typeof globalThis): () => void {
  const { document, history } = win;
  const parts = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('section[id], footer')];
  const goTo = (place: Partial<Place> | null | undefined): void => {
    const part = parts().find((p) => nameOf(p) === place?.part);
    if (!part || typeof place?.top !== 'number') return;
    const by = part.getBoundingClientRect().top - place.top;
    if (Math.abs(by) >= 1) win.scrollTo({ top: win.scrollY + by, behavior: 'instant' });
  };
  const placeOf = (state: unknown): Partial<Place> | null | undefined => (state as { place?: Partial<Place> } | null)?.place;
  const kept = placeOf(history.state);
  // The browser's own way back would come after this one and move the page again.
  history.scrollRestoration = 'manual';

  let timer: number | null = null;
  const write = (): void => {
    if (timer !== null) win.clearTimeout(timer);
    timer = null;
    const middle = win.innerHeight / 2;
    const part = parts().filter((p) => p.getBoundingClientRect().top <= middle).pop();
    if (!part) return;
    const place: Place = { part: nameOf(part), top: Math.round(part.getBoundingClientRect().top) };
    // A browser that has had too many writes refuses this one: the next one tells it.
    try { history.replaceState({ ...(history.state as object | null), place }, ''); } catch { /* the place of a moment ago stays */ }
  };
  let held = Boolean(kept);
  const back = (): void => { if (held) goTo(kept); };
  const free = (): void => { held = false; };
  if (held) {
    for (const hand of HANDS) win.addEventListener(hand, free, { passive: true, capture: true, once: true });
    win.addEventListener('load', () => { back(); win.setTimeout(free, SETTLE_MS); }, { once: true });
  }
  // While the place is held it is the one that is written already.
  const later = (): void => { if (held) back(); else timer ??= win.setTimeout(write, WRITE_MS); };
  win.addEventListener('scroll', later, { passive: true });
  // At the end of a scroll at once: a reader may go Back right after a link has brought them somewhere.
  win.addEventListener('scrollend', () => { if (!held) write(); });
  // And when the reader leaves: the last write may be a moment old.
  win.addEventListener('pagehide', () => { if (!held) write(); });
  win.addEventListener('hashchange', later);
  // A part above the reader can get longer with no scroll: the first answer of "Try a part" does.
  if (typeof win.ResizeObserver === 'function') new win.ResizeObserver(later).observe(document.body);
  // Back and forward between the places of this page itself ("Check a receipt", then Back).
  win.addEventListener('popstate', (e) => goTo(placeOf(e.state)));
  return back;
}
