/**
 * Builds the OBT landing page as ONE file per language (`site/index.html`, `site/pt/index.html`, `site/es/index.html`;
 * the words: `site/src/pageWords.ts`): the template's sections, the page script bundled
 * (`site/src/page.ts` with the checker package, the receipt rules, the receipt view and its words), the view's
 * styles, and the page's data (the issuer list, the time-stamp authorities, the EXAMPLE receipts of the checker's
 * fixtures, the type metadata, the tested engine versions) inlined. Its colours, letters, logo and top bar are the one
 * design of the site (design.ts), its lock and rings are drawn by art.ts. Its Content Security Policy allows exactly
 * that script and that style block, by their hashes, fonts from this site only, and no script, style or image from
 * anywhere. The policy lets the script read over https, because a check reads the issuer's status list, the authority's
 * revocation list, and a receipt and its time stamp at an address that the visitor pastes: that the receipt and the files stay here is held by the page's own code and its tests.
 *
 * Its second line names the sha256 of its inputs, named the same in every checkout of the OBT tree
 * (`packages/receipt-rules/build/packages.ts`); a build that reads a file outside the public tree is refused. The
 * tested engine versions are what `packages/obt-vat-conformance` `checkImplementations` accepts from
 * `implementations.json`; the build refuses an entry it does not accept. No side effect on import beyond loading the
 * packages: the command is `build.ts`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lockSvg, ringSvg, TALK_COUNT, TALK_STYLE } from './art.js';
import { annexSlugOf, COUNTRIES, fillCountries } from './countries.js';
import { DESIGN_STYLE, ICON_LINK, topBarHtml } from './design.js';

/** This site's folder, and the tree's root: the nearest folder above it that holds the OBT packages. */
export const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SITE_PAGE = path.join(SITE_DIR, 'index.html');
/** Each language's page: English at the site's root, the others in a folder of their own. */
export const SITE_PAGES = { en: SITE_PAGE, pt: path.join(SITE_DIR, 'pt/index.html'), es: path.join(SITE_DIR, 'es/index.html') } as const;
export type SiteLang = keyof typeof SITE_PAGES;
export const ORIGIN = 'https://openbusinesstrust.eu';
function treeRootOf(from: string): string {
  for (let at = from; ; at = path.dirname(at)) {
    if (fs.existsSync(path.join(at, 'packages/receipt-rules/package.json'))) return at;
    if (path.dirname(at) === at) throw new Error(`no OBT tree above ${from}: packages/receipt-rules is not there`);
  }
}
export const TREE_ROOT = treeRootOf(SITE_DIR);
const RULES_DIR = path.join(TREE_ROOT, 'packages/receipt-rules');
const load = <T>(file: string): Promise<T> => import(pathToFileURL(file).href) as Promise<T>;

// The packages, by their files (the site has no node_modules of its own; the rules package holds esbuild and ajv).
export interface EngineListingEntry {
  engine: { id: string; version: string; data: string };
  level: 1;
  company: string;
  run_at: string;
  packs: Array<{ pack: string; version: string; cases: number; passed: number; current?: boolean }>;
}
interface EngineWords {
  tested: (level: number, company: string, day: string) => string;
  passes: (pack: string, version: string) => string;
  part: (pack: string, version: string, passed: number, cases: number) => string;
  earlier: string;
  pack: Record<string, string>;
}
const { bundleForBrowser } = await load<{
  bundleForBrowser: (entry: string, opts: { format: 'iife'; target: string; charset: 'utf8' }) => Promise<{ text: string; inputs: string[] }>;
}>(path.join(RULES_DIR, 'build/browserBundle.ts'));
const { inputsSha256, CHECKER_DIR, VAT_CONFORMANCE_DIR } = await load<{
  inputsSha256: (files: readonly string[], folders?: Readonly<Record<string, string>>) => string;
  CHECKER_DIR: string;
  VAT_CONFORMANCE_DIR: string;
}>(path.join(RULES_DIR, 'build/packages.ts'));
// The view's styles and words: two modules with no imports, so the build loads no receipt rule.
const VIEW_STYLE_FILE = path.join(RULES_DIR, 'src/receiptViewStyle.ts');
const WORDS_FILE = path.join(RULES_DIR, 'src/receiptPageWords.ts');
const { RECEIPT_VIEW_STYLE } = await load<{ RECEIPT_VIEW_STYLE: string }>(VIEW_STYLE_FILE);
const { RECEIPT_PAGE_WORDS } = await load<{ RECEIPT_PAGE_WORDS: Record<SiteLang, { engine: EngineWords }> }>(WORDS_FILE);
// The page's words and its script's words, in each language (no imports at run time: they import types only).
const PAGE_WORDS_FILE = path.join(SITE_DIR, 'src/pageWords.ts');
const SITE_WORDS_FILE = path.join(SITE_DIR, 'src/siteWords.ts');
/** The one country list: the page's sentence that names the countries. */
const COUNTRIES_FILE = path.join(SITE_DIR, 'build/countries.ts');
/** The one design of the site, and the art of the page. */
const DESIGN_FILES = ['build/design.ts', 'build/art.ts'].map((f) => path.join(SITE_DIR, f));
interface SiteWordsOf { htmlLang: string; path: string; name: string; flow: { dateLocale: string; engines: { noneTitle: string; noneText: string } } }
const { SITE_WORDS } = await load<{ SITE_WORDS: Record<SiteLang, SiteWordsOf> }>(SITE_WORDS_FILE);
const { PAGE_WORDS } = await load<{ PAGE_WORDS: Record<SiteLang, Record<string, string>> }>(PAGE_WORDS_FILE);
const CONFORMANCE_FILE = path.join(VAT_CONFORMANCE_DIR, 'src/index.mjs');

const TEMPLATE = path.join(SITE_DIR, 'src/index.template.html');
const ENTRY = path.join(SITE_DIR, 'src/page.ts');
const ISSUERS = path.join(SITE_DIR, 'issuers.json');
const TIME_STAMP_AUTHORITIES = path.join(SITE_DIR, 'time-stamp-authorities.json');
export const IMPLEMENTATIONS_FILE = path.join(SITE_DIR, 'implementations.json');
const REPORTS_DIR = path.join(SITE_DIR, 'reports');
const FIXTURES = path.join(CHECKER_DIR, 'fixtures');
const TYPE_METADATA = path.join(FIXTURES, 'type-metadata.json');
/** "Try a part", the Business Key tab: the page's own example key (site/src/tryKeyData.json, made once with fresh
 * keys) and the key type's metadata its `vct#integrity` names. */
const TRY_KEY_DATA = path.join(SITE_DIR, 'src/tryKeyData.json');
const KEY_TYPE_METADATA = path.join(FIXTURES, 'key-type-metadata.json');
/** "Try a part", the audit tab: two mandate exports of a test business (site/src/tryAuditData.json, made once by the
 * OBT test kit with fresh test keys). */
const TRY_AUDIT_DATA = path.join(SITE_DIR, 'src/tryAuditData.json');
/** "Try a part", the Agent Permit tab: the permit type's metadata its `vct#integrity` names (OBT Part 2 clause 6.3).
 * Its business and holder key are the key tab's; the agent's key is made in the page. */
const SPEC_DIR = path.join(SITE_DIR, '../spec');
const PERMIT_TYPE_METADATA = path.join(SPEC_DIR, 'agent-permit-v0/type-metadata.json');
const EXAMPLE_FILES = {
  root: 'example-root.der', now: 'fixtures.json', valid: 'receipt-valid.sd-jwt', changed: 'receipt-changed.sd-jwt',
  forged: 'receipt-forged-under-a-seal.sd-jwt', statusValid: 'status-valid.jwt', statusCancelled: 'status-cancelled.jwt',
  tsaRoot: 'example-tsa-root.der', stamp: 'stamp-valid.tsr', crl: 'crl-valid.der', tsaCrl: 'crl-tsa-valid.der',
} as const;
/** The spec's pages on the same site (specSite.ts): the address a visitor and a crawler use. */
export const SPEC_HREF = '/spec/';
const INPUTS_LINE = /^<!-- obt site; inputs sha256 ([0-9a-f]{64})\./m;

const sha256b64 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('base64');
/** JSON that is safe inside a <script> element: no "<", no line or paragraph separator left raw. */
const scriptJson = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
/** A placeholder replaced once, by plain text (never a replacement pattern: minified code holds "$&"). */
function fill(html: string, key: string, value: string): string {
  const parts = html.split(`{{${key}}}`);
  if (parts.length < 2) throw new Error(`the template has no {{${key}}}`);
  return parts.join(value);
}

export interface IssuerEntry { name: string; certificate: string; for?: string[]; organization_identifiers?: string[]; seal_policies?: Record<string, string[]> }
interface TimeStampAuthorityEntry { name: string; certificate: string }

/** One issuers.json entry as the page's anchor. OBT-RCP-10-06: an entry for receipts names the issuers it vouches for. */
/** A certificate policy OID in dotted decimal (Part 5 Table 3, `OBTSealPolicies`): never `anyPolicy`. */
const POLICY_OID = /^[0-2](?:\.(?:0|[1-9][0-9]{0,38})){1,31}$/;
export function receiptIssuerAnchorOf(i: IssuerEntry): { name: string; der: string; ids: string[]; policies: Record<string, string[]> } {
  const ids = i.organization_identifiers;
  if (!Array.isArray(ids) || ids.length === 0 || !ids.every((x) => typeof x === 'string' && x.trim() !== '')) {
    throw new Error(`issuers.json: "${i.name}" names no organization_identifiers (OBT-RCP-10-06)`);
  }
  // OBT-RCP-10-08: a seal of an issuer counts only with a policy its entry names, so each identifier has its own.
  const policies: Record<string, string[]> = {};
  for (const id of ids) {
    const p = i.seal_policies?.[id];
    if (!Array.isArray(p) || p.length < 1 || p.length > 8 || new Set(p).size !== p.length
      || !p.every((x) => typeof x === 'string' && x.length <= 128 && POLICY_OID.test(x) && x !== '2.5.29.32.0')) {
      throw new Error(`issuers.json: "${i.name}" names no seal_policies for ${id}: 1 to 8 policy OIDs, each once, never anyPolicy (OBT-RCP-10-08)`);
    }
    policies[id] = [...p];
  }
  return { name: i.name, der: i.certificate, ids, policies };
}

const escHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The "VAT engines, tested in the open" list, in the receipt's own words in the page's language (the view's `engine`). */
export function testedEnginesHtml(listing: readonly EngineListingEntry[], lang: SiteLang = 'en'): string {
  const w = RECEIPT_PAGE_WORDS[lang].engine;
  const flow = SITE_WORDS[lang].flow;
  if (!listing.length) {
    return `<ul class="list"><li><b>${escHtml(flow.engines.noneTitle)}</b><span>${escHtml(flow.engines.noneText)}</span></li></ul>`;
  }
  const day = (iso: string): string => new Intl.DateTimeFormat(flow.dateLocale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
  const items = listing.map((e) => {
    const packs = e.packs.map((p) => {
      const name = w.pack[p.pack] ?? p.pack;
      const said = p.passed === p.cases ? w.passes(name, p.version) : w.part(name, p.version, p.passed, p.cases);
      return p.current === false ? `${said} ${w.earlier}` : said;
    }).join('; ');
    return `<li><b>${escHtml(`${e.engine.id} ${e.engine.version}`)}</b><span>${escHtml(`${w.tested(e.level, e.company, day(e.run_at))}: ${packs}`)}</span></li>`;
  });
  return `<ul class="list">${items.join('')}</ul>`;
}

/**
 * The tested engine versions: what `checkImplementations` accepts from implementations.json (each report's file,
 * SHA-256, company signature, engine and Level 1 packs), with the problems and every report file it read.
 */
export async function checkedEngineListing(): Promise<{ listing: EngineListingEntry[]; problems: string[]; read: string[] }> {
  const { checkImplementations, repeatedJsonMember } = await load<{
    checkImplementations: (list: unknown, read: (href: string) => string) => Promise<{ ok: boolean; problems: string[]; listing: EngineListingEntry[] }>;
    repeatedJsonMember: (text: string) => string | null;
  }>(CONFORMANCE_FILE);
  const read: string[] = [];
  // A member named twice is refused, as every OBT reader of JSON refuses it (Part 3 OBT-RCP-5.1-09): JSON.parse alone
  // keeps the last one without a sound.
  const text = fs.readFileSync(IMPLEMENTATIONS_FILE, 'utf8');
  const twice = repeatedJsonMember(text);
  if (twice !== null) return { listing: [], problems: [`implementations.json names a member twice: ${twice}`], read };
  const checked = await checkImplementations(JSON.parse(text) as unknown, (href) => {
    const p = path.resolve(SITE_DIR, href);
    if (!p.startsWith(REPORTS_DIR + path.sep)) throw new Error('outside reports/');
    read.push(p);
    return fs.readFileSync(p, 'utf8');
  });
  return { listing: checked.listing, problems: checked.problems, read };
}

/**
 * The template's words, filled from the page's language: each `{{t:<key>}}` once per use. A key with no word, or a word
 * no page uses, is refused. In an attribute (`="{{t:…}}"`) the word is escaped; elsewhere it is HTML written in
 * pageWords.ts.
 */
function fillWords(html: string, words: Record<string, string>, usedElsewhere: readonly string[]): string {
  const used = new Set<string>(usedElsewhere);
  const out = html.replace(/\{\{t:([A-Za-z0-9.]+)\}\}/g, (_m, key: string, at: number) => {
    if (!(key in words)) throw new Error(`the template names a word that pageWords.ts does not have: ${key}`);
    used.add(key);
    return /="[^"<>]*$/.test(html.slice(Math.max(0, at - 300), at)) ? escHtml(words[key]) : words[key];
  });
  const unused = Object.keys(words).filter((k) => !used.has(k));
  if (unused.length) throw new Error(`pageWords.ts has words no page uses: ${unused.join(', ')}`);
  return out;
}

/** The countries with an annex, one line each, in the page's language. More than six: smaller, side by side. */
export function landsHtml(countries: ReadonlyArray<Pick<(typeof COUNTRIES)[number], 'code' | 'names'>>, lang: SiteLang): string {
  return `<ul class="lands${countries.length > 6 ? ' many' : ''}">${countries.map((c) => `<li><a href="/spec/${annexSlugOf(c)}">${escHtml(c.names[lang])}</a></li>`).join('')}</ul>`;
}

/** The words that fly to the lock in the intro. */
function talkHtml(words: string): string {
  const list = words.split('|');
  if (list.length !== TALK_COUNT) throw new Error(`the intro has ${TALK_COUNT} places for words, not ${list.length}`);
  return list.map((w) => `<span><i>${escHtml(w)}</i></span>`).join('');
}

/** The top bar's language switch, the hreflang links, and the note that the English spec prevails. */
function languageParts(lang: SiteLang): { hreflang: string; switcher: string; note: string } {
  const langs = Object.keys(SITE_PAGES) as SiteLang[];
  const hreflang = [...langs.map((l) => `<link rel="alternate" hreflang="${SITE_WORDS[l].htmlLang}" href="${ORIGIN}${SITE_WORDS[l].path}">`),
    `<link rel="alternate" hreflang="x-default" href="${ORIGIN}/">`].join('\n');
  const switcher = `<nav class="langs" aria-label="${escHtml(PAGE_WORDS[lang]['nav.langs'])}">${langs.map((l) => {
    const w = SITE_WORDS[l];
    // `#top`: a visitor who changes the language has seen the intro (a link to a place on the page shows none).
    return `<a href="${w.path}#top" hreflang="${w.htmlLang}" lang="${w.htmlLang}" aria-label="${escHtml(w.name)}"${l === lang ? ' aria-current="page"' : ''}>${l.toUpperCase()}</a>`;
  }).join('')}</nav>`;
  const note = PAGE_WORDS[lang]['hero.langNote'];
  return { hreflang, switcher, note: note ? `<p>${note}</p>` : '' };
}

/** The Business Key tab's data as the page holds it: the example key's file, without its comment, and the type metadata. */
export function tryKeyRawOf(): Record<string, unknown> {
  const raw = JSON.parse(fs.readFileSync(TRY_KEY_DATA, 'utf8')) as Record<string, unknown>;
  delete raw.$comment;
  return { ...raw, typeMetadata: fs.readFileSync(KEY_TYPE_METADATA).toString('base64') };
}

/** The audit tab's data as the page holds it: the test kit's file, without its comment. */
export function tryAuditRawOf(): Record<string, unknown> {
  const raw = JSON.parse(fs.readFileSync(TRY_AUDIT_DATA, 'utf8')) as Record<string, unknown>;
  delete raw.$comment;
  return raw;
}

/** The Agent Permit tab's data as the page holds it: the permit type's metadata. */
export function tryPermitRawOf(): Record<string, unknown> {
  return { typeMetadata: fs.readFileSync(PERMIT_TYPE_METADATA).toString('base64') };
}

export async function buildObtSite(lang: SiteLang = 'en'): Promise<{ html: string; inputsSha256: string }> {
  const bundled = await bundleForBrowser(ENTRY, { format: 'iife', target: 'es2022', charset: 'utf8' });
  const script = bundled.text.trim();
  if (/<\/script/i.test(script) || /<!--/.test(script)) throw new Error('the bundled script holds "</script" or "<!--"');
  const engines = await checkedEngineListing();
  if (engines.problems.length) throw new Error(`implementations.json does not hold:\n  ${engines.problems.join('\n  ')}`);

  const fx = (name: string) => fs.readFileSync(path.join(FIXTURES, name));
  const issuers = (JSON.parse(fs.readFileSync(ISSUERS, 'utf8')) as { issuers: IssuerEntry[] }).issuers
    .filter((i) => !i.for || i.for.includes('receipt'))
    .map(receiptIssuerAnchorOf);
  const timeStampAuthorities = (JSON.parse(fs.readFileSync(TIME_STAMP_AUTHORITIES, 'utf8')) as { timeStampAuthorities: TimeStampAuthorityEntry[] })
    .timeStampAuthorities.map((a) => ({ name: a.name, der: a.certificate }));
  const data = {
    issuers,
    timeStampAuthorities,
    example: {
      root: fx(EXAMPLE_FILES.root).toString('base64'),
      tsaRoot: fx(EXAMPLE_FILES.tsaRoot).toString('base64'),
      stamp: fx(EXAMPLE_FILES.stamp).toString('base64'),
      crl: fx(EXAMPLE_FILES.crl).toString('base64'),
      tsaCrl: fx(EXAMPLE_FILES.tsaCrl).toString('base64'),
      tsaCrlUri: (JSON.parse(fx(EXAMPLE_FILES.now).toString('utf8')) as { tsaCrlUri: string }).tsaCrlUri,
      now: (JSON.parse(fx(EXAMPLE_FILES.now).toString('utf8')) as { now: string }).now,
      receipts: { valid: fx(EXAMPLE_FILES.valid).toString('utf8').trim(), changed: fx(EXAMPLE_FILES.changed).toString('utf8').trim(), forged: fx(EXAMPLE_FILES.forged).toString('utf8').trim() },
      status: { valid: fx(EXAMPLE_FILES.statusValid).toString('utf8').trim(), cancelled: fx(EXAMPLE_FILES.statusCancelled).toString('utf8').trim() },
    },
    typeMetadata: fs.readFileSync(TYPE_METADATA).toString('base64'),
    tryKey: tryKeyRawOf(),
    tryPermit: tryPermitRawOf(),
    tryAudit: tryAuditRawOf(),
    // The tested engine versions, so the page's card and its list read the same listing as an issuer's receipt page.
    engineListing: engines.listing,
    // The page's language: the script picks its words by it (siteWords.ts).
    lang,
  };

  const words = SITE_WORDS[lang];
  const parts = languageParts(lang);
  const pageWords = Object.fromEntries(Object.entries(PAGE_WORDS[lang]).map(([k, v]) => [k, fillCountries(v, lang)]));
  const inBar = ['nav.aria', 'nav.spec', 'nav.countries', 'nav.tests', 'nav.langs', 'brand.aria'];
  let html = fillWords(fs.readFileSync(TEMPLATE, 'utf8'), pageWords, [...inBar, 'hero.langNote', 'lock.aria', 'lock.sum', 'lock.paid', 'lock.talk']);
  html = fill(html, 'DESIGN', DESIGN_STYLE);
  html = fill(html, 'ICON', ICON_LINK);
  html = fill(html, 'TOP_BAR', topBarHtml({
    home: '#top', homeAria: escHtml(pageWords['brand.aria']), navAria: escHtml(pageWords['nav.aria']), end: parts.switcher,
    words: { spec: pageWords['nav.spec'], countries: pageWords['nav.countries'], tests: pageWords['nav.tests'] },
  }));
  html = fill(html, 'LOCK', lockSvg(escHtml(pageWords['lock.aria']), escHtml(pageWords['lock.sum']), escHtml(pageWords['lock.paid'])));
  html = fill(html, 'TALK_STYLE', TALK_STYLE);
  html = fill(html, 'TALK', talkHtml(pageWords['lock.talk']));
  [0, 1, 2].forEach((i) => { html = fill(html, `RING_${i}`, ringSvg(i)); });
  html = fill(html, 'LANDS', landsHtml(COUNTRIES, lang));
  html = fill(html, 'HTML_LANG', words.htmlLang);
  html = fill(html, 'CANONICAL', `${ORIGIN}${words.path}`);
  html = fill(html, 'HREFLANG', parts.hreflang);
  html = fill(html, 'LANG_NOTE', parts.note);
  html = fill(html, 'VIEW_STYLE', RECEIPT_VIEW_STYLE.trim());
  html = fill(html, 'SPEC_HREF', SPEC_HREF);
  // The tested engines, when one is listed; with none, nothing (the test sets' page says so).
  html = fill(html, 'TESTED_ENGINES', engines.listing.length ? testedEnginesHtml(engines.listing, lang) : '');
  html = fill(html, 'DATA_JSON', scriptJson(data));
  html = fill(html, 'SCRIPT', script);
  const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  if (styles.length !== 1 || scripts.length !== 1) throw new Error(`one style block and one script, not ${styles.length} and ${scripts.length}`);
  const csp = [
    "default-src 'none'", `script-src 'sha256-${sha256b64(scripts[0])}'`, `style-src 'sha256-${sha256b64(styles[0])}'`,
    "font-src 'self'", 'img-src data:', 'connect-src https:', "base-uri 'none'", "form-action 'none'",
  ].join('; ');
  html = fill(html, 'CSP', csp);

  const inputs = [
    ...bundled.inputs,
    TEMPLATE, ISSUERS, TIME_STAMP_AUTHORITIES, TYPE_METADATA, ...Object.values(EXAMPLE_FILES).map((f) => path.join(FIXTURES, f)),
    TRY_KEY_DATA, KEY_TYPE_METADATA, PERMIT_TYPE_METADATA, TRY_AUDIT_DATA,
    VIEW_STYLE_FILE, WORDS_FILE, PAGE_WORDS_FILE, SITE_WORDS_FILE, COUNTRIES_FILE, ...DESIGN_FILES, IMPLEMENTATIONS_FILE, ...engines.read, CONFORMANCE_FILE, fileURLToPath(import.meta.url),
  ];
  const sha = inputsSha256(inputs, { site: SITE_DIR, spec: SPEC_DIR });
  const line = `<!-- obt site; inputs sha256 ${sha}. Built from site/src by its build script (site/build/build.ts): never edit. -->`;
  html = html.replace(/^<!doctype html>\n/, () => `<!doctype html>\n${line}\n`);
  return { html, inputsSha256: sha };
}

/** The inputs sha256 a built page names, or null. */
export function siteInputsSha256Of(html: string): string | null {
  return INPUTS_LINE.exec(html)?.[1] ?? null;
}
