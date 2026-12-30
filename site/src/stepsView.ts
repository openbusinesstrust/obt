/**
 * HOW A CHECK SHOWS ITS STEPS, the one list of every answer card (the checker, and each tab of "Try a part"). A check has
 * up to 13 steps, and most of them say the same: yes. So the list shows the steps that tell the story, the first, each
 * one that failed or was not made, and the last, and folds each run between them into one line with dots ("⋮ 6 more checks passed").
 * A press opens the run in its place. Plain HTML (`details`), so it needs no script, and every step is in the page.
 */
import { fillWord } from './siteWords.js';

export type StepTone = 'ok' | 'bad' | 'skip';
/** How far a step came: made and right, made and wrong, not made (a gap in the answer), or not reached at all. */
export interface StepSign { tone: StepTone; mark: string; reached: boolean }
/** One step: its sign, and its words (HTML, every value in it escaped by the caller). */
export interface ShownStep extends StepSign { html: string }
/** The words of a fold: `{n}` is how many steps it holds. `passed` when every one of them passed. */
export interface FoldWords { passed: string; other: string }

/** The sign of a step, from the check's own answer to it: `undefined` when a step before it said no and it was not reached. */
export function signOf(ok: boolean | null | undefined): StepSign {
  if (ok === undefined) return { tone: 'skip', mark: '·', reached: false };
  if (ok === null) return { tone: 'skip', mark: '–', reached: true };
  return ok ? { tone: 'ok', mark: '✓', reached: true } : { tone: 'bad', mark: '✗', reached: true };
}

/** A list this short is shown whole; and a fold holds two steps at the least. */
const SHOWN_WHOLE = 5;
const FOLD_MIN = 2;

const itemOf = (s: ShownStep): string => `<li class="${s.tone}"><span class="m" aria-hidden="true">${s.mark}</span><span>${s.html}</span></li>`;

/** The list of the steps, folded. The steps after one that failed were not reached: they fold too, but the last shows. */
export function stepsHtml(steps: readonly ShownStep[], words: FoldWords): string {
  const tells = (i: number): boolean => steps.length <= SHOWN_WHOLE || i === 0 || i === steps.length - 1 || steps[i].tone === 'bad' || (steps[i].tone === 'skip' && steps[i].reached);
  const out: string[] = [];
  let run: ShownStep[] = [];
  const close = (): void => {
    if (run.length >= FOLD_MIN) {
      const word = run.every((s) => s.tone === 'ok') ? words.passed : words.other;
      out.push(`<li class="fold"><details><summary><span class="m" aria-hidden="true">⋮</span><span>${fillWord(word, { n: String(run.length) })}</span></summary><ol class="steps">${run.map(itemOf).join('')}</ol></details></li>`);
    } else out.push(...run.map(itemOf));
    run = [];
  };
  steps.forEach((s, i) => { if (tells(i)) { close(); out.push(itemOf(s)); } else run.push(s); });
  close();
  return `<ol class="steps">${out.join('')}</ol>`;
}
