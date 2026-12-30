/**
 * The whole site of openbusinesstrust.eu, as files: the landing page (built by obtSite.ts, served as it is), a page per
 * part of the specification with its Markdown twin, the receipt's type metadata at its `vct` address, the spec's
 * machine-readable files, and the files an agent or a crawler looks for first (llms.txt, llms-full.txt, robots.txt,
 * sitemap.xml, /.well-known/security.txt).
 *
 * It reads only the public tree (this folder's parent), and refuses a tree that still holds a note the export drops,
 * so it never publishes a private note. Pure but for reading that tree: the caller writes the files (pages.ts). The
 * one input that is not a file is the day of the build, for security.txt's `Expires` (RFC 9116, at most a year ahead).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { esc, renderDoc, requirementIdsOf, requirementRowsOf, type Heading, type RenderContext } from './specMarkdown.js';
import { DESIGN_STYLE, FONT_FILES, FONT_LICENCE, ICON_LINK, topBarHtml, type SiteSection } from './design.js';
import { annexFileOf, annexSlugOf, COUNTRIES, countryProblems, fillCountries, twinFileOf } from './countries.js';
import { countriesIndexMd, countryLinksHtml, countryPagesOf } from './countriesPage.js';
import { useIndexMd } from './usePage.js';
import { PACKS_DIR } from './packs.js';
import { testPackPages, testsIndexMd, testsLlmsLines, type TestedEngine } from './testsSite.js';
import type { LegalRefHref } from './legalRefLinks.js';
import { flowHtml, READING_PATHS, shortHtml, SPEC_GUIDE } from './specGuide.js';
import { zipOf, type ZipEntry } from './zipFiles.js';
import { SITE_DIR } from './tree.js';

export const ORIGIN = 'https://openbusinesstrust.eu';
export const REPOSITORY = 'https://github.com/openbusinesstrust/obt';
const LEXPIN_REPOSITORY = 'https://github.com/lexpin-standard/lexpin';

/** The three groups of the menu: what an agent uses, the rules those parts share, and where to look something up. */
const MENU_GROUPS = ['The parts an agent uses', 'The rules they share', 'Look things up'] as const;
type MenuGroup = (typeof MENU_GROUPS)[number];
const [USED, SHARED, LOOK_UP] = MENU_GROUPS;
interface SpecPage { slug: string; file: string; name: string; group: MenuGroup; /** The number of a part. */ part?: number; country?: string }
const part = (n: number, file: string, name: string, group: MenuGroup): SpecPage => ({ slug: `part-${n}`, file: `spec/${file}`, name, group, part: n });

/** The pages of the specification, in their order. Every `.md` file under `spec/` is one of them. */
export const SPEC_PAGES: readonly SpecPage[] = [
  part(0, 'obt-part0-overview.md', 'Overview and principles', SHARED),
  part(1, 'obt-part1-business-key.md', 'Business Key', USED),
  part(2, 'obt-part2-agent-permit.md', 'Agent Permit', USED),
  { slug: 'part-2-mandate-profile', file: 'spec/agent-permit-v0/mandate-profile-conformance.md', name: 'The mandate profile and ODRL', group: LOOK_UP },
  part(3, 'obt-part3-compliance-receipt.md', 'Compliance Receipt', USED),
  part(4, 'obt-part4-present-outline.md', 'Present (minimum)', USED),
  part(5, 'obt-part5-trust-registry.md', 'Trust registry', SHARED),
  part(6, 'obt-part6-checking-and-tests.md', 'Checking and tests', SHARED),
  part(7, 'obt-part7-country-annexes.md', 'Country annexes', SHARED),
  // The country annexes, from the one country list (countries.ts). The menu holds them under its one line "Countries".
  ...COUNTRIES.map((c) => ({ slug: annexSlugOf(c), file: annexFileOf(c), name: `${c.names.en} annex`, group: LOOK_UP, country: c.code })),
  part(8, 'obt-part8-privacy-and-security.md', 'Privacy and security', SHARED),
  part(9, 'obt-part9-governance.md', 'Governance', SHARED),
  part(10, 'obt-part10-legal-references.md', 'Legal references', SHARED),
  part(11, 'obt-part11-signed-terms.md', 'Signed Terms', USED),
  part(12, 'obt-part12-track-record-outline.md', 'Track Record (outline)', USED),
  { slug: 'examples', file: 'spec/obt-examples.md', name: 'Examples', group: LOOK_UP },
  { slug: 'glossary', file: 'spec/obt-glossary.md', name: 'Glossary', group: LOOK_UP },
  { slug: 'open-points', file: 'spec/obt-open-points.md', name: 'Open points', group: LOOK_UP },
  { slug: 'rulebook-receipt', file: 'spec/rulebooks/obt-receipt-rulebook-v0.md', name: 'EU rulebook of the receipt', group: LOOK_UP },
];
/** How a sentence or the search names a page: "Part 3: Compliance Receipt". */
const pageNameOf = (p: SpecPage): string => (p.part === undefined ? p.name : `Part ${p.part}: ${p.name}`);

/** The examples' folder (the page `examples`), and the zip of it that the site serves in it (no zip is in the tree). */
export const EXAMPLES_DIR = 'spec/examples-v0';
export const EXAMPLES_ZIP = `${EXAMPLES_DIR}/obt-examples-v0.zip`;

/**
 * The entries of the examples' zip: every file of the folder, and each file outside it that its `check-options.json`
 * names (a `type_metadata`: the type metadata of the spec), each at its path under /spec/, so the options' paths hold
 * once it is unpacked. The same files give the same zip (zipFiles.ts).
 */
export function examplesZipEntries(root: string): ZipEntry[] {
  const dir = path.join(root, EXAMPLES_DIR);
  const inFolder = fs.readdirSync(dir).filter((n) => fs.statSync(path.join(dir, n)).isFile()).sort();
  const options: unknown = JSON.parse(fs.readFileSync(path.join(dir, 'check-options.json'), 'utf8'));
  const named = new Set<string>();
  const visit = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(visit);
    else if (v !== null && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'type_metadata' && typeof x === 'string') named.add(x); else visit(x); }
  };
  visit(options);
  const spec = path.join(root, 'spec');
  const outside = [...named].map((rel) => path.posix.normalize(`examples-v0/${rel}`)).filter((rel) => !rel.startsWith('examples-v0/'));
  for (const rel of outside) if (rel.startsWith('..') || !fs.existsSync(path.join(spec, rel))) throw new Error(`${EXAMPLES_DIR}/check-options.json names a file that is not in spec/: ${rel}`);
  return [...inFolder.map((n) => `examples-v0/${n}`), ...outside].map((name) => ({ name, bytes: fs.readFileSync(path.join(spec, name)) }));
}

/** The landing page's own files (its Portuguese and Spanish pages in their folders), served as they are but for the
 * places the country list and the test sets fill (LISTED). */
const SITE_ROOT_FILES = ['index.html', 'pt/index.html', 'es/index.html', 'obt.md', 'llms.txt', 'robots.txt', 'issuers.json', 'implementations.json', 'time-stamp-authorities.json'];
/** The receipt's type, at the address its `vct` names (Part 3, OBT-RCP-5.2-03). */
const VCT_FILES: Record<string, string> = {
  'vct/receipt/v0': 'spec/receipt-v0/type-metadata.json',
  // The schema the receipt type's `obt_schema` names, beside the type (a file and a folder cannot share one address).
  'vct/receipt/v0.schema.json': 'spec/receipt-v0/receipt-v0.schema.json',
  'vct/key/v0': 'spec/business-key-v0/type-metadata.json',
  'vct/key/v0.schema.json': 'spec/business-key-v0/business-key-v0.schema.json',
  'vct/permit/v0': 'spec/agent-permit-v0/type-metadata.json',
  'vct/permit/v0.schema.json': 'spec/agent-permit-v0/permit-v0.schema.json',
  // Each schema also at the address its own `$id` names, so the identifier answers too (the same bytes: the type's
  // `obt_schema#integrity` pins them).
  'schema/receipt/v0.json': 'spec/receipt-v0/receipt-v0.schema.json',
  'spec/business-key-v0/business-key-v0.schema.json': 'spec/business-key-v0/business-key-v0.schema.json',
  // The mandate's closed ODRL profile (Part 2 OBT-PMT-11.2-28), and its three schemas at their own `$id`. Published for
  // people and tools; a check fetches none. The host sets a file's media type from its ending only, so the profile IRI
  // is a folder whose page is for people (one anchor per term, so `…/v0/terms#amount` lands too), and the profile
  // document and the context have their endings: text/turtle and application/ld+json.
  'ns/mandate/v0/index.html': 'spec/agent-permit-v0/mandate-profile-v0.html',
  'ns/mandate/v0/terms.html': 'spec/agent-permit-v0/mandate-profile-v0.html',
  'ns/mandate/v0.ttl': 'spec/agent-permit-v0/mandate-profile-v0.ttl',
  'ns/mandate/v0.jsonld': 'spec/agent-permit-v0/mandate-v0.jsonld',
  'spec/agent-permit-v0/mandate-v0.schema.json': 'spec/agent-permit-v0/mandate-v0.schema.json',
  'spec/agent-permit-v0/mandate-record-entry-v0.schema.json': 'spec/agent-permit-v0/mandate-record-entry-v0.schema.json',
  'spec/agent-permit-v0/mandate-export-v0.schema.json': 'spec/agent-permit-v0/mandate-export-v0.schema.json',
};
/**
 * The places of `obt.md` and `llms.txt` that lists fill, so no country and no test set is written there by hand. A place
 * that no list fills is refused.
 */
const LISTED: ReadonlySet<string> = new Set(['obt.md', 'llms.txt']);
function fillLists(file: string, text: string, root: string): string {
  const lists: Record<string, () => string> = {
    'countries:annexes': () => COUNTRIES.map((c) => `- [Part 7: ${c.names.en} annex](${ORIGIN}/spec/${annexSlugOf(c)}.md): the country rules of ${c.names.en}, for an invoice's receipt and a business's key`).join('\n'),
    'countries:data': () => COUNTRIES.map((c) => `- [${c.names.en} annex data](${ORIGIN}/${twinFileOf(c)}): the machine-readable twin of Part 7`).join('\n'),
    tests: () => testsLlmsLines(root, ORIGIN),
  };
  return fillCountries(text, 'en').replace(/\{([a-z]+(?::[a-z]+)?)\}(?=\n)/g, (_m, key: string) => {
    if (!Object.hasOwn(lists, key)) throw new Error(`site/${file} names a list the site does not have: {${key}}`);
    return lists[key]();
  });
}
/** A note for the editors at the top of a part: no page is built from a part that holds one. */
const PRIVATE_NOTE = /^> \*\*For us (?:only)/m;
/** Where a test set page's relative links resolve from: the package of the sets. */
const PACKS_PAGE_DIR = 'packages/obt-vat-conformance';

export interface SiteFile { path: string; bytes: Buffer }

const sha256b64 = (s: string): string => createHash('sha256').update(s, 'utf8').digest('base64');
const plain = (md: string): string => md.replace(/`/g, '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
/** A text for a search engine: plain words, and never cut inside one. */
export function briefOf(md: string, max = 200): string {
  const text = plain(md);
  return text.length <= max ? text : `${text.slice(0, max + 1).replace(/[\s,;:(]*\s\S*$/, '')}...`;
}
const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : [p];
});

/** The glossary's terms (its clause 2 table): each row's words, its variants (a row may name several, split by ", "), and its anchor. */
interface GlossaryTerm { anchor: string; words: string; variants: string[] }
export function glossaryTermsOf(md: string): GlossaryTerm[] {
  const start = md.indexOf('\n## 2 Terms\n');
  if (start < 0) throw new Error('the glossary has no clause 2 Terms');
  const rest = md.slice(start + 1);
  const body = rest.slice(0, rest.search(/\n## /));
  const rows = body.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| ---')).slice(1);
  const seen = new Set<string>();
  return rows.map((l) => {
    const words = plain(l.slice(2).split(' | ')[0]);
    const anchor = `term-${words.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
    if (seen.has(anchor)) throw new Error(`two glossary rows have one anchor: ${anchor}`);
    seen.add(anchor);
    return { anchor, words, variants: words.split(', ').map((v) => v.trim()).filter(Boolean) };
  });
}

/** The glossary page with an anchor on each row of its terms table, in the order of the table's rows. */
function anchorGlossary(html: string, terms: readonly GlossaryTerm[]): string {
  const at = html.indexOf('id="clause-2"');
  const open = html.indexOf('<tbody>', at);
  const close = html.indexOf('</tbody>', open);
  if (at < 0 || open < 0 || close < 0) throw new Error('the glossary page has no terms table under clause 2');
  let n = 0;
  const body = html.slice(open, close).replace(/<tr>/g, () => {
    const t = terms[n++];
    if (!t) throw new Error('the glossary page has more term rows than its text');
    return `<tr id="${t.anchor}">`;
  });
  if (n !== terms.length) throw new Error(`the glossary page has ${n} term rows, its text ${terms.length}`);
  return html.slice(0, open) + body + html.slice(close);
}

/** The glossary terms a page uses, each once, in the glossary's order. A term counts as a whole word, in any case. */
function termsUsed(md: string, terms: readonly GlossaryTerm[]): GlossaryTerm[] {
  const text = plain(md);
  return terms.filter((t) => t.variants.some((v) => new RegExp(`(?<![\\w-])${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`, 'i').test(text)));
}

/** What a page shows between its title and its text: the "In short" box, its drawing, the terms it uses, the print button. */
function leadHtml(slug: string, used: readonly GlossaryTerm[], links = ''): string {
  const guide = SPEC_GUIDE[slug];
  if (!guide) throw new Error(`the page ${slug} has no entry in specGuide.ts SPEC_GUIDE`);
  const terms = used.length
    ? `<details class="terms"><summary>Terms used on this page (${used.length})</summary><p>${used.map((t) => `<a href="/spec/glossary#${t.anchor}">${esc(t.words)}</a>`).join(', ')}</p></details>`
    : '';
  return `<p class="tools"><button type="button" class="btn" id="print" hidden>Print or save as PDF</button></p>${shortHtml(guide)}${links}${guide.flow ? flowHtml(guide.flow, slug) : ''}${terms}`;
}

/** The style of the spec's and the test sets' pages, after the one design of the site (design.ts). */
export const SPEC_STYLE = `${DESIGN_STYLE}
html{scroll-padding-top:92px}
code{background:var(--code-bg);border-radius:5px;padding:.08em .3em;overflow-wrap:anywhere}
pre{background:var(--code-bg);border:1px solid var(--line);border-radius:10px;padding:14px 16px;overflow-x:auto;line-height:1.5}
pre code{background:none;padding:0;overflow-wrap:normal}
.layout{max-width:1388px;margin:0 auto;padding:0 24px;display:grid;grid-template-columns:270px minmax(0,1fr);gap:56px}
.side{position:sticky;top:72px;align-self:start;max-height:calc(100vh - 72px);overflow-y:auto;padding:36px 0;font-size:16px;line-height:1.35}
.side ol,.menu-small ol{list-style:none;margin:0;padding:0}
.menu-h{margin:26px 0 6px;padding:0 12px;font:450 15px/1.3 var(--mono);letter-spacing:-.05em;color:var(--black)}
.side a,.menu-small a{display:flex;gap:10px;color:var(--black);text-decoration:none;padding:7px 12px;border-radius:8px}
.side a:hover,.menu-small a:hover{background:var(--bone-deep)}
.side a[aria-current],.menu-small a[aria-current]{background:var(--black);color:var(--bone)}
.no{flex:none;width:20px;font-variant-numeric:tabular-nums}
.side .toc{margin:4px 0 10px 22px;font-size:14.5px}
.side .toc a{padding:4px 10px;color:var(--text)}
.here{margin:3px 0 6px 18px!important}
.menu-small{display:none}
main{min-width:0;padding:40px 0 80px;max-width:1050px;overflow-wrap:break-word}
main h1{font-size:clamp(33px,4.6vw,60px);margin:0 0 20px;letter-spacing:-.06em;line-height:1.04}
main h2{font-size:clamp(25px,2.4vw,32px);margin:60px 0 14px}
main h3{font-size:20px;line-height:1.3;margin:34px 0 8px}
main h4,main h5,main h6{font-size:17px;margin:26px 0 6px}
main p,main li{max-width:78ch}
.self{visibility:hidden;text-decoration:none;color:var(--faint);font-weight:400}
h2:hover .self,h3:hover .self,h4:hover .self,.self:focus{visibility:visible}
blockquote{margin:18px 0;padding:6px 20px;border:1px solid var(--line-strong);border-radius:10px;color:var(--text)}
.table{overflow-x:auto;margin:20px 0}
table{border-collapse:collapse;width:100%;font-size:16px;line-height:1.45}
th,td{text-align:left;vertical-align:top;padding:12px 18px 12px 0;border-bottom:1px solid var(--line)}
th:last-child,td:last-child{padding-right:0}
th{font-weight:650;border-bottom-color:var(--black)}
tr:target{background:var(--yellow-soft)}
td.rid-cell{white-space:nowrap}
td code{overflow-wrap:normal}
a.rid{font-family:var(--mono);font-size:.86em}
.parts th:first-child{width:34%}.parts td:last-child{white-space:nowrap}
.countries td{padding-block:16px}
.countries td strong{font:450 24px/1.1 var(--mono);letter-spacing:-.055em}
.links{display:flex;flex-wrap:wrap;gap:4px 26px;margin:0 0 24px}
.meta{font-size:15px;color:var(--muted);border-top:1px solid var(--line-strong);margin-top:72px;padding-top:20px}
.meta p{margin:6px 0}
.search{position:relative}
.search input{display:block;width:264px;height:46px;padding:0 14px;border:0;border-radius:9px;background:var(--black-soft);color:var(--bone);box-shadow:0 0 0 1px var(--edge);font:inherit;font-size:16px}
.search input::placeholder{color:var(--ash);opacity:1}
.q-out{position:absolute;right:0;top:calc(100% + 8px);width:min(540px,calc(100vw - 32px));max-height:60vh;overflow-y:auto;background:var(--white);color:var(--black);border-radius:12px;box-shadow:var(--float);z-index:10}
.top .q-out a{display:block;padding:11px 16px;border-radius:0;border-bottom:1px solid var(--line)}
.top .q-out a:last-child{border-bottom:0}
.top .q-out a:hover,.top .q-out a:focus{background:var(--bone-deep);outline-offset:-3px;outline-color:var(--black)}
.q-out b{font-weight:650}
.q-out span{display:block;color:var(--muted);font-size:14px;margin-top:2px}
.q-out p{margin:0;padding:12px 16px;color:var(--muted)}
.short{margin:0 0 24px;padding:20px 24px;border-radius:12px;background:var(--bone-deep)}
.short-h{margin:0 0 6px;font-weight:650;font-size:18px}
.short ul{margin:0;padding-left:20px}.short li{margin:4px 0}
.flow{margin:32px 0}
.flow ol{display:flex;list-style:none;margin:0;padding:0;max-width:960px}
.flow .box{flex:1 1 0;display:grid;place-content:center;min-height:76px;padding:10px 12px;border-radius:10px;background:var(--black);color:var(--bone);text-align:center;font-weight:500;line-height:1.25}
.flow .to{position:relative;flex:0 0 124px;display:grid;grid-template-rows:1fr 10px 1fr;align-items:end;padding:0 10px;text-align:center;font-size:15px;line-height:1.2;color:var(--text)}
.flow .to::before{content:"";position:absolute;left:10px;right:12px;top:50%;height:2px;background:var(--black)}
.flow .to::after{content:"";position:absolute;right:12px;top:50%;width:9px;height:9px;margin-top:-4.5px;border:solid var(--black);border-width:2px 2px 0 0;transform:rotate(45deg)}
.flow figcaption{font-size:15.5px;color:var(--text);margin-top:14px;max-width:78ch}
.terms{margin:0 0 24px}
.terms summary{cursor:pointer;font-weight:600;color:var(--black)}
.terms p{margin:8px 0 0}
.tools{margin:0 0 24px}
.tools .btn{min-height:40px;padding:0 14px;font-size:15px}
@media print{
  .top,.side,.menu-small,.tools,.search,.self,.terms{display:none!important}
  body{background:var(--white);font-size:11pt}
  .layout{display:block;max-width:none;padding:0}
  main{max-width:none;padding:0}
  .table{overflow:visible;border:0}
  table{font-size:9.5pt}
  pre{white-space:pre-wrap}
  tr,figure,.short,pre{break-inside:avoid}
  h2,h3,h4{break-after:avoid}
  a{color:inherit;text-decoration:none}
  main a[href^="http"]::after{content:" (" attr(href) ")";font-size:.85em}
}
@media (max-width:900px){
  .search{order:4;flex-basis:100%;margin-bottom:6px}
  .search input{width:100%}
  .q-out{left:0;right:auto;width:100%}
  .layout{grid-template-columns:minmax(0,1fr);gap:0}
  .side{display:none}
  html{scroll-padding-top:16px}
  .menu-small{display:block;margin:0 0 28px;border-radius:10px;background:var(--bone-deep)}
  .menu-small summary{cursor:pointer;padding:13px 16px;font-weight:600}
  .menu-small nav{padding:0 6px 12px}
  .menu-small .menu-h{margin-top:16px}
  .menu-small .toc{display:none}
  main{padding-top:20px}
}
@media (max-width:640px){
  .parts thead,.countries thead{display:none}
  .parts table,.parts tbody,.countries tbody,.parts tr{display:block}
  .parts tr{padding:12px 0;border-bottom:1px solid var(--line)}
  .parts td{display:block;padding:2px 0;border:0;white-space:normal!important}
  .countries tr{display:flex;flex-wrap:wrap;gap:6px 20px;padding:16px 0;border-bottom:1px solid var(--line)}
  .countries td{padding:0;border:0}.countries td:first-child{flex-basis:100%}
  .countries td:last-child::before{content:"Law read on "}
  .flow ol{flex-direction:column}
  .flow .box{min-height:60px}
  .flow .to{flex-basis:auto;min-height:52px;grid-template-rows:auto;align-content:center;padding:0 0 0 calc(50% + 20px);text-align:left}
  .flow .to::before{left:50%;right:auto;top:6px;bottom:8px;width:2px;height:auto;margin-left:-1px}
  .flow .to::after{left:50%;right:auto;top:auto;bottom:8px;margin:0 0 0 -4.5px;transform:rotate(135deg)}
}`;

/**
 * The search box: hidden until this script shows it (a page without scripts reads as it is), it fetches the site's
 * own /spec/search.json on first use and lists up to 12 matches: a rule id first, then a heading, then a rule's
 * words. Every word of the query must match. It says when the file is on its way, and when it could not load. It writes only text (textContent), never markup.
 */
export const SPEC_SCRIPT = `(function(){
var pr=document.getElementById('print');if(pr&&window.print){pr.hidden=false;pr.addEventListener('click',function(){window.print();});}
var wrap=document.getElementById('search'),box=document.getElementById('q'),out=document.getElementById('q-out'),data=null,pending=null;
if(!wrap||!box||!out||!window.fetch)return;
wrap.hidden=false;
function load(){if(data)return Promise.resolve(data);if(!pending){pending=fetch('/spec/search.json').then(function(r){if(!r.ok)throw new Error(String(r.status));return r.json();}).then(function(d){data=d;return d;}).catch(function(){pending=null;return null;});}return pending;}
function say(m){var n=document.createElement('p');n.textContent=m;out.appendChild(n);out.hidden=false;}
function render(){out.textContent='';var q=box.value.trim().toLowerCase();if(!q){out.hidden=true;return;}
if(!data){say(pending?'Loading the search':'The search could not load. Type again to try once more.');return;}
var words=q.split(/\\s+/),hits=[];
for(var i=0;i<data.length;i++){var e=data[i],id=(e.i||'').toLowerCase(),t=(e.t||'').toLowerCase(),all=id+' '+t+' '+(e.x||'').toLowerCase(),ok=true;
for(var w=0;w<words.length;w++){if(all.indexOf(words[w])<0){ok=false;break;}}
if(ok)hits.push([id===q?0:id&&id.indexOf(q)===0?1:t.indexOf(q)>=0?2:3,i]);}
hits.sort(function(a,b){return a[0]-b[0]||a[1]-b[1];});
hits.slice(0,12).forEach(function(h){var e=data[h[1]],a=document.createElement('a'),b=document.createElement('b'),s=document.createElement('span');
a.href=e.h;b.textContent=e.i?e.i:e.t;s.textContent=e.i?(e.x||'').slice(0,160):e.p;a.appendChild(b);a.appendChild(s);out.appendChild(a);});
if(!hits.length)say('No match');
out.hidden=false;}
box.addEventListener('focus',load);
box.addEventListener('input',function(){load().then(render);if(!data)render();});
out.addEventListener('click',function(ev){if(ev.target.closest('a')&&!ev.metaKey&&!ev.ctrlKey&&!ev.shiftKey)out.hidden=true;});
box.addEventListener('keydown',function(ev){if(ev.key==='Enter'){var f=out.querySelector('a');if(f){ev.preventDefault();out.hidden=true;location.href=f.href;}}
else if(ev.key==='Escape'){box.value='';out.hidden=true;}});
document.addEventListener('click',function(ev){if(!wrap.contains(ev.target))out.hidden=true;});
})();`;

/** The page's Content Security Policy: its one style block and its one script by their hashes; it fetches only this site. */
export const SPEC_CSP = `default-src 'none'; style-src 'sha256-${sha256b64(SPEC_STYLE)}'; script-src 'sha256-${sha256b64(SPEC_SCRIPT)}'; connect-src 'self'; font-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'`;

interface PageIn {
  slug: string; title: string; description: string; body: string; mdPath: string;
  /** What comes between the title and the text: the "In short" box, the drawing, the terms (specGuide.ts). */
  lead?: string;
  jsonLd: Record<string, unknown> | null; source: string | null; canonical: string | null;
  /** The VAT test sets' pages have their own menu and their own place in the top bar. */
  section?: SiteSection; menu?: string;
}

/** One line of a menu: its number, when it has one, its words, and what stands under it. */
const menuLine = (href: string, words: string, current: boolean, under = '', no?: number): string => `<li><a href="${href}"${current ? ' aria-current="page"' : ''}>${no === undefined ? '' : `<span class="no">${no}</span>`}<span>${esc(words)}</span></a>${under}</li>`;

/** The menu of the test sets' pages: the start page, then each set. */
function testsMenuHtml(current: string, packs: ReadonlyArray<{ slug: string; name: string }>): string {
  return `<ol>${menuLine('/tests/', 'The VAT test sets', current === 'index')}</ol><p class="menu-h">Each set</p><ol>${packs.map((p) => menuLine(`/tests/${p.slug}`, p.name, p.slug === current)).join('')}</ol>`;
}

/** The Countries page: every country with its annex, its data and its test set. Its slug is no part's. */
export const COUNTRIES_SLUG = 'countries';

/**
 * The menu of the spec's pages: the start page, then the three groups. The countries are ONE line, "Countries", so the
 * menu stays as long as it is with every new country; a country's own page shows itself, with its clauses, under it.
 */
function menuHtml(current: string, headings: Heading[]): string {
  const toc = headings.length
    ? `<ol class="toc">${headings.filter((h) => h.level === 2).map((h) => `<li><a href="#${esc(h.id)}">${esc(plain(h.text))}</a></li>`).join('')}</ol>`
    : '';
  const line = (slug: string, words: string, under = '', no?: number): string => menuLine(`/spec/${slug}`, words, slug === current, (slug === current ? toc : '') + under, no);
  const country = COUNTRIES.find((c) => annexSlugOf(c) === current);
  const countries = line(COUNTRIES_SLUG, 'Countries', country ? `<ol class="here">${line(current, country.names.en)}</ol>` : '');
  const groups = MENU_GROUPS.map((g) => {
    const lines = SPEC_PAGES.filter((p) => p.group === g && !p.country).map((p) => line(p.slug, p.name, '', p.part)).join('');
    return `<p class="menu-h">${esc(g)}</p><ol>${g === LOOK_UP ? countries : ''}${lines}</ol>`;
  });
  return `<ol>${menuLine('/spec/', 'The specification', current === 'index')}</ol>${groups.join('')}`;
}

const SEARCH_BOX = '<div class="search" id="search" hidden><input id="q" type="search" placeholder="Search a rule, a case, a word" aria-label="Search the spec and the test sets" autocomplete="off" spellcheck="false"><div id="q-out" class="q-out" hidden></div></div>';

function pageHtml(p: PageIn, headings: Heading[]): string {
  const tests = p.section === 'tests';
  const menuName = tests ? 'The test sets' : p.section === 'use' ? 'Use it' : 'The parts';
  const menu = p.menu ?? menuHtml(p.slug, headings);
  const ld = p.jsonLd ? `\n<script type="application/ld+json">${JSON.stringify(p.jsonLd).replace(/</g, '\\u003c')}</script>` : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light">
<meta http-equiv="Content-Security-Policy" content="${SPEC_CSP}">
<meta name="referrer" content="no-referrer">
<title>${esc(plain(p.title))} | Open Business Trust</title>
<meta name="description" content="${esc(p.description)}">
${p.canonical ? `<link rel="canonical" href="${p.canonical}">\n` : ''}<link rel="alternate" type="text/markdown" href="${esc(p.mdPath)}">
${ICON_LINK}
<style>${SPEC_STYLE}</style>${ld}
</head>
<body>
${topBarHtml({ home: '/#top', navAria: 'Site', words: { spec: 'Spec', countries: 'Countries', tests: 'Tests', use: 'Use it <span aria-hidden="true">→</span>' }, here: p.section ?? 'spec', end: SEARCH_BOX })}
<div class="layout">
<aside class="side"><nav aria-label="${menuName}">${menu}</nav></aside>
<main${p.section === 'countries' ? ' class="countries"' : ''}>
<details class="menu-small"><summary>${menuName}</summary><nav aria-label="${menuName}">${menu}</nav></details>
<h1>${p.title}</h1>
${p.lead ?? ''}${p.body}
<div class="meta">
<p class="links"><span>For agents and programs:</span><a href="${esc(p.mdPath)}">this page in Markdown</a><a href="/llms.txt">llms.txt</a><a href="/llms-full.txt">the whole spec in one file</a></p>
<p>Text CC BY 4.0. Code, schemas and test vectors Apache 2.0. Editor: LJ, Tytle.${p.source ? ` <a href="${REPOSITORY}/blob/main/${esc(p.source)}" rel="noopener">Source on GitHub</a>.` : ''}</p>
</div>
</main>
</div>
<script>${SPEC_SCRIPT}</script>
</body>
</html>
`;
}

export interface BuildOptions {
  /** The public tree: the folder with `spec/`, `site/` and `packages/`. Default: this site folder's parent. */
  root?: string;
  /** The day of the build (YYYY-MM-DD), for security.txt's `Expires`. */
  day: string;
  /** The tested engines, as the checked list gives them (obtSite.ts `checkedEngineListing`): the /tests/ page lists them. */
  engines: readonly TestedEngine[];
  /** Where a LexPin on a page links (legalRefLinks.ts): `legalRefLinksOf`, or `NO_LEGAL_REF_LINKS` while the switch is off. */
  legalRefHref: LegalRefHref;
}

export function buildSpecSite(opts: BuildOptions): SiteFile[] {
  const root = path.resolve(opts.root ?? path.join(SITE_DIR, '..'));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(opts.day)) throw new Error(`the day of the build is not YYYY-MM-DD: ${opts.day}`);
  const read = (rel: string): string => fs.readFileSync(path.join(root, rel), 'utf8');
  const exists = (rel: string): boolean => fs.existsSync(path.join(root, rel));
  const files: SiteFile[] = [];
  const add = (p: string, bytes: Buffer | string): void => { files.push({ path: p, bytes: Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes, 'utf8') }); };

  // The spec's own files: each `.md` is a page, every other file is served at /spec/<its path>.
  const specFiles = walk(path.join(root, 'spec')).map((f) => path.relative(root, f).split(path.sep).join('/'));
  const pageFiles = new Set<string>(SPEC_PAGES.map((p) => p.file));
  const strayMd = specFiles.filter((f) => f.endsWith('.md') && !pageFiles.has(f));
  if (strayMd.length) throw new Error(`a Markdown file of the spec has no page: ${strayMd.join(', ')}. Add it to SPEC_PAGES.`);
  if (specFiles.includes(EXAMPLES_ZIP)) throw new Error(`${EXAMPLES_ZIP} is in the tree: the site makes it, and no zip is kept in git`);
  const lacking = countryProblems(root);
  if (lacking.length) throw new Error(`the country list and the tree do not agree: ${lacking.join('; ')}`);
  const missing = [...pageFiles].filter((f) => !specFiles.includes(f));
  if (missing.length) throw new Error(`a page's file is not in the tree: ${missing.join(', ')}`);
  for (const f of SPEC_PAGES) {
    if (PRIVATE_NOTE.test(read(f.file))) throw new Error(`${f.file} holds a note for the editors: no page is built from it`);
  }

  const served = new Set<string>();
  for (const f of specFiles) if (!f.endsWith('.md')) served.add(`/${f}`);
  for (const f of SITE_ROOT_FILES) served.add(`/${f}`);
  served.add(`/${EXAMPLES_ZIP}`);
  for (const f of [...FONT_FILES, FONT_LICENCE]) served.add(`/${f}`);
  for (const v of Object.keys(VCT_FILES)) {
    served.add(`/${v}`);
    // The host answers a folder by its index.html (`/a` and `/a/`) and a page without its ending (`/a/b` for b.html).
    if (v.endsWith('/index.html')) { served.add(`/${v.slice(0, -'/index.html'.length)}`); served.add(`/${v.slice(0, -'index.html'.length)}`); }
    else if (v.endsWith('.html')) served.add(`/${v.slice(0, -'.html'.length)}`);
  }
  for (const p of SPEC_PAGES) { served.add(`/spec/${p.slug}`); served.add(`/spec/${p.slug}.md`); }
  served.add(`/spec/${COUNTRIES_SLUG}`); served.add(`/spec/${COUNTRIES_SLUG}.md`);
  served.add('/spec/'); served.add('/spec/index.md'); served.add('/spec/search.json'); served.add('/llms-full.txt'); served.add('/sitemap.xml');
  // The VAT test sets: a page per set, its Markdown twin and its JSON; their start page.
  const testPages = testPackPages(root, ORIGIN, REPOSITORY);
  served.add('/tests/'); served.add('/tests/index.md');
  for (const t of testPages) {
    served.add(`/tests/${t.slug}`); served.add(`/tests/${t.slug}.md`); served.add(`/tests/${t.file}`);
    // An earlier version is served under archive/, and also at the address it had while it was the one read (a report
    // or a link that names /tests/<file> keeps working after the next version).
    for (const e of t.earlier) { served.add(`/tests/archive/${e.file}`); served.add(`/tests/${e.file}`); }
  }

  // Where each requirement id is defined.
  const pageOfId = new Map<string, string>();
  for (const p of SPEC_PAGES) for (const id of requirementIdsOf(read(p.file))) {
    const before = pageOfId.get(id);
    if (before !== undefined) throw new Error(`two places define the rule ${id}: ${before} and ${p.slug}. A link and the search can go to one only`);
    pageOfId.set(id, p.slug);
  }
  /** A written link that has no target: the build stops and names each one (a reader would see plain words). */
  const lost: string[] = [];

  /** A code span or link target: a page, a served file, a file of the repository, or one of our own addresses. */
  const hrefOf = (docFile: string) => (whole: string): string | null => {
    // A place on another page: `obt-part5-trust-registry.md#clause-4`.
    const [, target, place] = /^([^#]*)(#[\w.-]+)?$/.exec(whole) ?? [whole, whole, undefined];
    if (target.startsWith(`${ORIGIN}/`)) {
      const p = target.slice(ORIGIN.length).replace(/[#?].*$/, '');
      return served.has(p) ? p : null;
    }
    if (target.startsWith(`${REPOSITORY}/`) || target.startsWith(`${LEXPIN_REPOSITORY}/`)) return target;
    if (!/^[\w.@-]+(?:\/[\w.@-]+)*\/?$/.test(target) || !(/\//.test(target) || /\.(md|json|mjs|js|ts|txt|html|yml)$/.test(target))) return null;
    for (const base of [path.posix.dirname(docFile), '']) {
      const rel = path.posix.normalize(path.posix.join(base, target)).replace(/\/$/, '');
      if (rel.startsWith('..') || !exists(rel)) continue;
      const page = SPEC_PAGES.find((p) => p.file === rel);
      if (page) return `/spec/${page.slug}${place ?? ''}`;
      if (served.has(`/${rel}`)) return `/${rel}${place ?? ''}`;
      const isDir = fs.statSync(path.join(root, rel)).isDirectory();
      return `${REPOSITORY}/${isDir ? 'tree' : 'blob'}/main/${rel}${place ?? ''}`;
    }
    return null;
  };

  const sitemap: string[] = [`${ORIGIN}/`, `${ORIGIN}/pt/`, `${ORIGIN}/es/`, `${ORIGIN}/obt.md`, `${ORIGIN}/spec/`, `${ORIGIN}/spec/index.md`];
  const full: string[] = [];
  const indexRows: Array<{ slug: string; title: string; version: string }> = [];
  /** The search index: a page, each of its clause headings, each of its rules with its words. */
  const search: Array<{ i?: string; t?: string; x?: string; h: string; p: string }> = [];
  const glossary = glossaryTermsOf(read('spec/obt-glossary.md'));
  const countryPages = countryPagesOf(root);
  for (const p of SPEC_PAGES) {
    const md = read(p.file);
    const ctx: RenderContext = { page: p.slug, pageOfRequirement: (id) => pageOfId.get(id) ?? null, hrefOfPath: hrefOf(p.file), hrefOfLegalRef: opts.legalRefHref, lostLink: (target) => lost.push(`${p.file}: ${target}`) };
    const doc = renderDoc(md, ctx);
    const version = md.match(/^\*\*Version:\*\*\s*([^·\n]+)/m)?.[1].trim() ?? '';
    // What a search engine and a link preview show: the first words of the page's own "In short".
    const description = briefOf(SPEC_GUIDE[p.slug].short[0]);
    const jsonLd = {
      '@context': 'https://schema.org', '@type': 'TechArticle', headline: plain(doc.title), url: `${ORIGIN}/spec/${p.slug}`,
      version, inLanguage: 'en', license: 'https://creativecommons.org/licenses/by/4.0/',
      isPartOf: { '@type': 'CreativeWork', name: 'Open Business Trust', url: `${ORIGIN}/spec/` },
      encoding: { '@type': 'MediaObject', contentUrl: `${ORIGIN}/spec/${p.slug}.md`, encodingFormat: 'text/markdown' },
    };
    const isGlossary = p.file === 'spec/obt-glossary.md';
    const body = isGlossary ? anchorGlossary(doc.html, glossary) : doc.html;
    const country = countryPages.find((c) => c.code === p.country);
    const lead = leadHtml(p.slug, isGlossary ? [] : termsUsed(md, glossary), country ? countryLinksHtml(country) : '');
    add(`spec/${p.slug}.html`, pageHtml({ slug: p.slug, title: esc(plain(doc.title)), description, body, lead, mdPath: `/spec/${p.slug}.md`, jsonLd, source: p.file, canonical: `${ORIGIN}/spec/${p.slug}` }, doc.headings));
    if (isGlossary) for (const t of glossary) search.push({ t: t.words, h: `/spec/glossary#${t.anchor}`, p: pageNameOf(p) });
    add(`spec/${p.slug}.md`, md);
    sitemap.push(`${ORIGIN}/spec/${p.slug}`, `${ORIGIN}/spec/${p.slug}.md`);
    full.push(`<!-- ${ORIGIN}/spec/${p.slug}.md -->\n\n${md.trim()}\n`);
    // The start page lists the countries as one row (below), not one row for each.
    if (!p.country) indexRows.push({ slug: p.slug, title: plain(doc.title), version });
    if (p.slug === 'part-7') indexRows.push({ slug: COUNTRIES_SLUG, title: 'Countries', version: '' });
    search.push({ t: plain(doc.title), h: `/spec/${p.slug}`, p: pageNameOf(p) });
    for (const h of doc.headings) if (h.level === 2 || h.level === 3) search.push({ t: plain(h.text), h: `/spec/${p.slug}#${h.id}`, p: pageNameOf(p) });
    for (const r of requirementRowsOf(md)) search.push({ i: r.id, x: plain(r.cells.join(', ')), h: `/spec/${p.slug}#${r.id}`, p: pageNameOf(p) });
  }

  // The spec's start page and its twin.
  const dataFiles = specFiles.filter((f) => !f.endsWith('.md')).sort();
  const indexMd = [
    '# The Open Business Trust specification',
    '',
    'Open proof that a business, its AI agent and its invoice are what they claim: OBT adds three credentials to the EU\'s digital identity tools, a Business Key, an Agent Permit and a Compliance Receipt, and a way to present them. Each part is its own specification, with its own version and its own tests.',
    '',
    '| Part | What it proves | Version |',
    '| --- | --- | --- |',
    ...indexRows.map((r) => `| [${r.title}](${ORIGIN}/spec/${r.slug}) | ${r.slug === COUNTRIES_SLUG ? 'Each country with an annex: its annex, its data file and its VAT test set' : SPEC_GUIDE[r.slug]?.proves ?? ''} | ${r.version} |`),
    '',
    '## Where to start',
    '',
    'Read the parts in this order, for what you do.',
    '',
    '| You | Read, in this order |',
    '| --- | --- |',
    ...READING_PATHS.map((r) => `| ${r.who} | ${r.pages.map((s) => { const pg = SPEC_PAGES.find((x) => x.slug === s); if (!pg) throw new Error(`a reading path names no page: ${s}`); return `[${pg.part === undefined ? pg.name : `Part ${pg.part}`}](${ORIGIN}/spec/${s})`; }).join(' → ')} |`),
    '',
    '## Machine-readable files',
    '',
    `- [The Compliance Receipt's type metadata](${ORIGIN}/vct/receipt/v0), at the address its \`vct\` names`,
    `- [The Business Key's type metadata](${ORIGIN}/vct/key/v0), at the address its \`vct\` names`,
    `- [The Agent Permit's type metadata](${ORIGIN}/vct/permit/v0), at the address its \`vct\` names`,
    ...dataFiles.map((f) => `- [\`${f}\`](${ORIGIN}/${f})`),
    `- [\`${EXAMPLES_ZIP}\`](${ORIGIN}/${EXAMPLES_ZIP}): every file of \`${EXAMPLES_DIR}\` in one zip, with the type metadata its options name (the page [Examples](${ORIGIN}/spec/examples))`,
    '',
    '## For agents',
    '',
    `- [\`llms.txt\`](${ORIGIN}/llms.txt): the index; [\`llms-full.txt\`](${ORIGIN}/llms-full.txt): the whole specification in one file. Every page has its Markdown twin: add \`.md\` to its address.`,
    `- The legal references of Part 10 use LexPin, a standard of its own: ${LEXPIN_REPOSITORY}.`,
    `- The VAT test sets, a page and the JSON of each: [${ORIGIN}/tests/](${ORIGIN}/tests/).`,
    `- The source of every file: ${REPOSITORY}.`,
    '',
  ].join('\n');
  const indexCtx: RenderContext = { page: 'index', pageOfRequirement: (id) => pageOfId.get(id) ?? null, hrefOfPath: hrefOf('spec/index.md'), hrefOfLegalRef: opts.legalRefHref, lostLink: (target) => lost.push(`the page made here: ${target}`) };
  const indexDoc = renderDoc(indexMd, indexCtx);
  add('spec/index.html', pageHtml({ slug: 'index', title: esc(plain(indexDoc.title)), description: 'Every part of the Open Business Trust specification, its version, and its machine-readable files.', body: indexDoc.html.replace('<div class="table"><table>', '<div class="table"><table class="parts">'), mdPath: '/spec/index.md', jsonLd: null, source: null, canonical: `${ORIGIN}/spec/` }, []));
  add('spec/index.md', indexMd);

  // The Countries page and its twin.
  const countriesMd = countriesIndexMd(countryPages, ORIGIN);
  const countriesDoc = renderDoc(countriesMd, { ...indexCtx, page: COUNTRIES_SLUG });
  add(`spec/${COUNTRIES_SLUG}.html`, pageHtml({ slug: COUNTRIES_SLUG, title: esc(plain(countriesDoc.title)), description: 'Each country with an OBT annex: its annex, its data file, its example and its VAT test set.', body: countriesDoc.html, mdPath: `/spec/${COUNTRIES_SLUG}.md`, jsonLd: null, source: null, canonical: `${ORIGIN}/spec/${COUNTRIES_SLUG}`, section: 'countries' }, []));
  add(`spec/${COUNTRIES_SLUG}.md`, countriesMd);
  sitemap.push(`${ORIGIN}/spec/${COUNTRIES_SLUG}`, `${ORIGIN}/spec/${COUNTRIES_SLUG}.md`);
  search.push({ t: 'Countries', x: COUNTRIES.map((c) => c.names.en).join(' '), h: `/spec/${COUNTRIES_SLUG}`, p: 'Every country and its annex' });

  // The VAT test sets: each set's page, its twin and its JSON, then their start page.
  const testsMenu = (current: string): string => testsMenuHtml(current, testPages);
  for (const t of testPages) {
    const ctx: RenderContext = { page: `tests-${t.slug}`, pageOfRequirement: (id) => pageOfId.get(id) ?? null, hrefOfPath: hrefOf(`${PACKS_PAGE_DIR}/${t.slug}.md`), hrefOfLegalRef: opts.legalRefHref, lostLink: (target) => lost.push(`tests/${t.slug}: ${target}`) };
    const doc = renderDoc(t.md, ctx);
    const description = `The OBT VAT test set ${t.slug}: ${t.cases.length} cases, each with its facts, the expected decision and the law it rests on.`;
    const jsonLd = {
      '@context': 'https://schema.org', '@type': 'Dataset', name: plain(doc.title), url: `${ORIGIN}/tests/${t.slug}`, description,
      license: 'https://www.apache.org/licenses/LICENSE-2.0', isPartOf: { '@type': 'CreativeWork', name: 'Open Business Trust', url: `${ORIGIN}/tests/` },
      distribution: { '@type': 'DataDownload', contentUrl: `${ORIGIN}/tests/${t.file}`, encodingFormat: 'application/json' },
    };
    add(`tests/${t.slug}.html`, pageHtml({ slug: t.slug, title: esc(plain(doc.title)), description, body: doc.html, mdPath: `/tests/${t.slug}.md`, jsonLd, source: `${PACKS_DIR}/${t.file}`, canonical: `${ORIGIN}/tests/${t.slug}`, section: 'tests', menu: testsMenu(t.slug) }, doc.headings));
    add(`tests/${t.slug}.md`, t.md);
    add(`tests/${t.file}`, t.json);
    sitemap.push(`${ORIGIN}/tests/${t.slug}`, `${ORIGIN}/tests/${t.slug}.md`, `${ORIGIN}/tests/${t.file}`);
    for (const e of t.earlier) { add(`tests/archive/${e.file}`, e.json); add(`tests/${e.file}`, e.json); sitemap.push(`${ORIGIN}/tests/archive/${e.file}`); }
    search.push({ t: plain(doc.title), h: `/tests/${t.slug}`, p: 'VAT tests' });
    for (const c of t.cases) search.push({ i: c.id, x: c.title, h: `/tests/${t.slug}#${c.id}`, p: `VAT tests: ${t.name}` });
  }
  const testsMd = testsIndexMd(root, ORIGIN, REPOSITORY, opts.engines);
  const testsDoc = renderDoc(testsMd, { page: 'tests-index', pageOfRequirement: (id) => pageOfId.get(id) ?? null, hrefOfPath: hrefOf(`${PACKS_PAGE_DIR}/index.md`), hrefOfLegalRef: opts.legalRefHref, lostLink: (target) => lost.push(`tests: ${target}`) });
  add('tests/index.html', pageHtml({ slug: 'index', title: esc(plain(testsDoc.title)), description: 'The OBT VAT test sets: every set, its cases, how to run them, and the tested engines.', body: testsDoc.html, mdPath: '/tests/index.md', jsonLd: null, source: null, canonical: `${ORIGIN}/tests/`, section: 'tests', menu: testsMenu('index') }, []));
  add('tests/index.md', testsMd);
  sitemap.push(`${ORIGIN}/tests/`, `${ORIGIN}/tests/index.md`);

  // The Use it page: the six packages on npm, from their own package.json (usePage.ts).
  const useMd = useIndexMd(root, ORIGIN, REPOSITORY);
  const useDoc = renderDoc(useMd, { ...indexCtx, page: 'use', hrefOfPath: hrefOf('use/index.md') });
  const useMenu = `<ol>${menuLine('/use/', 'Use it', true)}${menuLine(`${REPOSITORY}/blob/main/START.md`, 'The start guide', false)}${menuLine('/spec/', 'The specification', false)}</ol>`;
  add('use/index.html', pageHtml({ slug: 'use', title: esc(plain(useDoc.title)), description: 'The six Open Business Trust packages on npm: what each does, and where to start.', body: useDoc.html, mdPath: '/use/index.md', jsonLd: null, source: 'site/build/usePage.ts', canonical: `${ORIGIN}/use/`, section: 'use', menu: useMenu }, []));
  add('use/index.md', useMd);
  sitemap.push(`${ORIGIN}/use/`, `${ORIGIN}/use/index.md`);
  search.push({ t: 'Use it', x: 'npm packages checker receipt-rules spec-data test-kit vat-conformance issuer-test install', h: '/use/', p: 'The packages on npm' });

  // The spec's machine-readable files, and the receipt's type at its address.
  for (const f of dataFiles) add(f, fs.readFileSync(path.join(root, f)));
  add(EXAMPLES_ZIP, zipOf(examplesZipEntries(root)));
  for (const [to, from] of Object.entries(VCT_FILES)) add(to, fs.readFileSync(path.join(root, from)));

  // The letters of every page, with their licence.
  for (const f of [...FONT_FILES, FONT_LICENCE]) add(f, fs.readFileSync(path.join(root, 'site', f)));

  // The landing page's files.
  for (const f of SITE_ROOT_FILES) add(f, LISTED.has(f) ? fillLists(f, read(`site/${f}`), root) : fs.readFileSync(path.join(root, 'site', f)));

  add('spec/search.json', `${JSON.stringify(search)}\n`);
  add('llms-full.txt', `# Open Business Trust: the whole specification\n\n> Every part of the OBT specification, in Markdown, in the order of ${ORIGIN}/spec/. Text CC BY 4.0.\n\n${full.join('\n---\n\n')}`);
  add('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.map((u) => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
  const expires = new Date(`${opts.day}T00:00:00Z`);
  expires.setUTCDate(expires.getUTCDate() + 180);
  add('.well-known/security.txt', [
    `Contact: ${REPOSITORY}/security/advisories/new`,
    `Expires: ${expires.toISOString().replace(/\.\d{3}Z$/, 'Z')}`,
    `Policy: ${REPOSITORY}/blob/main/SECURITY.md`,
    'Preferred-Languages: en, pt',
    `Canonical: ${ORIGIN}/.well-known/security.txt`,
    '',
  ].join('\n'));
  add('404.html', pageHtml({ slug: '404', title: 'Not found', description: 'This address has no page.', body: '<p>This address has no page. Start at <a href="/">the home page</a> or <a href="/spec/">the specification</a>.</p>', mdPath: '/spec/index.md', jsonLd: null, source: null, canonical: null }, []));
  add('CNAME', 'openbusinesstrust.eu\n');
  add('.nojekyll', '');
  if (lost.length) throw new Error(`a written link has no target, so a reader would see plain words:\n  ${lost.join('\n  ')}`);
  return files;
}
