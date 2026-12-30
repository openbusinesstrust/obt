/**
 * THE ONE DESIGN OF openbusinesstrust.eu: its colours, its letters, its logo and the pieces that every page shares (the
 * bar at the top, the buttons, the focus ring). The landing page (obtSite.ts) and every page of the spec and of the test
 * sets (specSite.ts) read it here. No page writes a colour or a font of its own: the editors' tests, outside this
 * repository, hold that.
 *
 * How the colours are used:
 *   black   the bar, the header, the countries, the foot of the page; on white: letters, buttons, drawings;
 *   bone    a near-white: the letters on black, and the quiet grounds of the page;
 *   white   every place with a long text to read;
 *   green   only for yes: a check passed;
 *   coral   only for no: a check failed;
 *   yellow  only for "be careful": do not rely on it.
 * So a page is black and white, and a colour on it always means an answer. Text on green, coral and yellow is black.
 *
 * The letters: Geist Mono for titles, amounts and ids, Geist for the text (SIL Open Font License 1.1,
 * `site/fonts/OFL.txt`). Light letters on black look heavier than they are, so they are drawn thin. The two files hold
 * the Latin letters only. A browser asks this site for them and no other; a page opened from disk shows the letters of
 * the system.
 */
import { iconSvg, logoSvg } from './art.js';

export const COLORS = {
  black: '#08080a', 'black-soft': '#1d1d23', edge: '#34343d', shut: '#686873', bone: '#f4f3ee', 'bone-deep': '#eae9e2', ash: '#a9a8b1', white: '#ffffff',
  text: '#33333a', muted: '#5b5b63', faint: '#66666f', line: '#e2e0d8', 'line-strong': '#bdbbb1',
  green: '#2bf59a', 'green-soft': '#d6fdea', 'green-dark': '#00704a',
  coral: '#ff8f73', 'coral-soft': '#ffe9e2', 'coral-dark': '#a8260a',
  yellow: '#ffd21f', 'yellow-soft': '#fff3c2', 'yellow-dark': '#6b4a00',
} as const;
export type ColorName = keyof typeof COLORS;

/** What each colour is for. The receipt's view (packages/receipt-rules, receiptViewStyle.ts) reads these names too. */
const ROLES: Readonly<Record<string, ColorName>> = {
  bg: 'white', paper: 'white', card: 'bone', fg: 'black', accent: 'black', 'accent-ink': 'bone', 'accent-soft': 'bone-deep', 'code-bg': 'bone',
  'ok-fg': 'green-dark', 'ok-bg': 'green-soft', 'bad-fg': 'coral-dark', 'bad-bg': 'coral-soft', 'warn-fg': 'yellow-dark', 'warn-bg': 'yellow-soft', 'grey-fg': 'muted', 'grey-bg': 'bone-deep',
};

/** The two font files, in the site's folder `fonts/`. The number is Google Fonts' version of the family. */
export const FONT_FILES = ['fonts/geist-mono-v6.woff2', 'fonts/geist-v5.woff2'] as const;
export const FONT_LICENCE = 'fonts/OFL.txt';
const face = (family: string, file: string): string => `@font-face{font-family:"${family}";font-weight:400 700;font-display:swap;src:url(/${file}) format("woff2")}`;

/** The colours, the letters and the shared pieces, as the first rules of every page's style. */
export const DESIGN_STYLE = `${face('Geist Mono', FONT_FILES[0])}
${face('Geist', FONT_FILES[1])}
:root{
  ${Object.entries(COLORS).map(([k, v]) => `--${k}:${v}`).join(';')};
  ${Object.entries(ROLES).map(([k, v]) => `--${k}:var(--${v})`).join(';')};
  --sans:Geist,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;
  --mono:"Geist Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
  --lift:0 1px 2px rgb(8 8 10/.22);--float:0 18px 50px rgb(8 8 10/.28);--soft:0 1px 2px rgb(8 8 10/.07);
  color-scheme:light}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--fg);font:17px/1.55 var(--sans);-webkit-text-size-adjust:100%}
h1,h2,h3{text-wrap:balance}
h1,h2{font-family:var(--mono);font-weight:450;letter-spacing:-.055em;line-height:1.1}
a{color:var(--accent);text-underline-offset:3px}
a:hover{text-decoration-thickness:2px}
code,pre{font-family:var(--mono);font-size:.88em}
:focus-visible{outline:3px solid var(--black);outline-offset:3px}
.on-black,.top{background:var(--black);color:var(--bone);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
.top{position:sticky;top:0;z-index:5}
.top .in{display:flex;align-items:center;flex-wrap:wrap;gap:4px 34px;max-width:1388px;min-height:72px;margin:0 auto;padding:10px max(24px,env(safe-area-inset-right,0px)) 10px max(24px,env(safe-area-inset-left,0px))}
.top a{color:inherit;text-decoration:none;border-radius:4px}
.top :focus-visible,.on-black :focus-visible{outline-color:var(--bone)}
.brand{display:inline-flex;align-items:center;gap:12px;font:450 17.5px/1.2 var(--mono);letter-spacing:-.055em}
.logo{flex:none}
.top nav{display:flex;flex-wrap:wrap;gap:0 28px;margin-left:auto;font-weight:450}
.top nav a{padding:10px 0;text-decoration:underline transparent 1.5px;text-underline-offset:7px}
.top nav a:hover,.top nav a[aria-current]{text-decoration-color:currentColor}
.top nav a.use{padding:8px 14px;margin:2px 0;border-radius:9px;box-shadow:inset 0 0 0 1.5px currentColor;text-decoration:none}
.top nav a.use:hover,.top nav a.use[aria-current]{background:var(--bone);color:var(--black)}
/* On a phone the bar keeps one row: narrower gaps and button, and GitHub steps aside (each page links to its source). */
@media (max-width:480px){.top nav{gap:0 14px}.top nav a.use{padding:6px 10px}.top nav a.gh{display:none}}
.top nav.langs{gap:0 14px;margin-left:0;color:var(--ash)}
.top nav.langs a[aria-current]{color:var(--bone)}
/* From page to page: the bar stays, the rest changes fast, with no white flash. */
@view-transition{navigation:auto}
::view-transition-old(root),::view-transition-new(root){animation-duration:.14s}
@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 20px;border:0;border-radius:9px;background:transparent;color:inherit;box-shadow:inset 0 0 0 1.5px currentColor;font:500 16px/1.2 var(--sans);text-decoration:none;cursor:pointer;transition:background-color .15s,color .15s,transform .1s}
.btn:hover{background:var(--bone-deep)}
.btn:active{transform:translateY(1px)}
.btn.primary{background:var(--black);color:var(--bone);box-shadow:var(--lift)}
.btn.primary:hover{background:var(--edge)}
.on-black .btn{box-shadow:inset 0 0 0 1.5px var(--shut)}
.on-black .btn:hover{background:var(--black-soft);box-shadow:inset 0 0 0 1.5px var(--ash)}
.on-black .btn.primary{background:var(--bone);color:var(--black);box-shadow:none}
.on-black .btn.primary:hover{background:var(--white)}
.btn[disabled]{opacity:.6;cursor:progress}
@media (max-width:900px){.top{position:static}.top .in{min-height:64px;column-gap:10px}.top nav:not(.langs){order:3;flex-basis:100%;margin-left:0;gap:0 18px}.top nav.langs{margin-left:auto}}
@media (max-width:420px){.brand{gap:9px;font-size:17px}.top nav{font-size:16px}}
@media (prefers-reduced-motion:reduce){.btn{transition:none}}`;

/** The page's icon, inside the page itself: a browser asks for no file to show it. */
export const ICON_LINK = `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${encodeURIComponent(iconSvg(COLORS.black, COLORS.bone))}">`;

export type SiteSection = 'spec' | 'countries' | 'tests' | 'use';
export interface TopBar {
  /** Where the logo leads, and what a screen reader says of it (nothing: the name itself). */
  home: string;
  homeAria?: string;
  navAria: string;
  words: Readonly<Record<SiteSection, string>>;
  /** The section the page is in, or none. */
  here?: SiteSection;
  /** What stands at the end of the bar: the languages, or the search box. */
  end: string;
}
const SECTIONS: ReadonlyArray<readonly [SiteSection, string]> = [['spec', '/spec/'], ['countries', '/spec/countries'], ['tests', '/tests/']];

/** The bar at the top, the same on every page. */
export function topBarHtml(b: TopBar): string {
  const links = SECTIONS.map(([k, href]) => `<a href="${href}"${b.here === k ? ' aria-current="page"' : ''}>${b.words[k]}</a>`).join('');
  // "Use it": the packages on npm, last in the bar and drawn as a button, the one thing a visitor is asked to do.
  const use = `<a class="use" href="/use/"${b.here === 'use' ? ' aria-current="page"' : ''}>${b.words.use}</a>`;
  return `<header class="top"><div class="in">
<a class="brand" href="${b.home}"${b.homeAria ? ` aria-label="${b.homeAria}"` : ''}>${logoSvg(36)}Open Business Trust</a>
<nav aria-label="${b.navAria}">${links}<a href="https://github.com/openbusinesstrust/obt" class="gh" rel="noopener noreferrer">GitHub</a>${use}</nav>
${b.end}
</div></header>`;
}
