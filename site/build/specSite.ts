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
import { fileURLToPath } from 'node:url';
import { esc, renderDoc, requirementIdsOf, requirementRowsOf, type Heading, type RenderContext } from './specMarkdown.js';
import { PACKS_DIR, testPackPages, testsIndexMd, type TestedEngine } from './testsSite.js';
import type { LegalRefHref } from './legalRefLinks.js';
import { flowSvg, READING_PATHS, shortHtml, SPEC_GUIDE } from './specGuide.js';
import { zipOf, type ZipEntry } from './zipFiles.js';

export const ORIGIN = 'https://openbusinesstrust.eu';
export const REPOSITORY = 'https://github.com/openbusinesstrust/obt';
const LEXPIN_REPOSITORY = 'https://github.com/lexpin-standard/lexpin';
const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** The pages of the specification, in the order of the menu. Every `.md` file under `spec/` is one of them. */
export const SPEC_PAGES = [
  { slug: 'part-0', file: 'spec/obt-part0-overview.md', menu: 'Part 0 · Overview and principles' },
  { slug: 'part-1', file: 'spec/obt-part1-business-key.md', menu: 'Part 1 · Business Key' },
  { slug: 'part-2', file: 'spec/obt-part2-agent-permit.md', menu: 'Part 2 · Agent Permit' },
  { slug: 'part-2-mandate-profile', file: 'spec/agent-permit-v0/mandate-profile-conformance.md', menu: 'Part 2 · The mandate profile and the ODRL practices' },
  { slug: 'part-3', file: 'spec/obt-part3-compliance-receipt.md', menu: 'Part 3 · Compliance Receipt' },
  { slug: 'part-4', file: 'spec/obt-part4-present-outline.md', menu: 'Part 4 · Present (minimum)' },
  { slug: 'part-5', file: 'spec/obt-part5-trust-registry.md', menu: 'Part 5 · Trust registry' },
  { slug: 'part-6', file: 'spec/obt-part6-checking-and-tests.md', menu: 'Part 6 · Checking and tests' },
  { slug: 'part-7', file: 'spec/obt-part7-country-annexes.md', menu: 'Part 7 · Country annexes' },
  { slug: 'part-7-pt', file: 'spec/obt-part7-pt-annex.md', menu: 'Part 7 · Portugal annex' },
  { slug: 'part-7-es', file: 'spec/obt-part7-es-annex.md', menu: 'Part 7 · Spain annex' },
  { slug: 'part-7-de', file: 'spec/obt-part7-de-annex.md', menu: 'Part 7 · Germany annex' },
  { slug: 'part-7-fr', file: 'spec/obt-part7-fr-annex.md', menu: 'Part 7 · France annex' },
  { slug: 'part-8', file: 'spec/obt-part8-privacy-and-security.md', menu: 'Part 8 · Privacy and security' },
  { slug: 'part-9', file: 'spec/obt-part9-governance.md', menu: 'Part 9 · Governance' },
  { slug: 'part-10', file: 'spec/obt-part10-legal-references.md', menu: 'Part 10 · Legal references' },
  { slug: 'part-11', file: 'spec/obt-part11-signed-terms.md', menu: 'Part 11 · Signed Terms' },
  { slug: 'part-12', file: 'spec/obt-part12-track-record-outline.md', menu: 'Part 12 · Track Record (outline)' },
  { slug: 'examples', file: 'spec/obt-examples.md', menu: 'Examples · one file for each step' },
  { slug: 'glossary', file: 'spec/obt-glossary.md', menu: 'Glossary' },
  { slug: 'open-points', file: 'spec/obt-open-points.md', menu: 'Open points' },
  { slug: 'rulebook-receipt', file: 'spec/rulebooks/obt-receipt-rulebook-v0.md', menu: 'EU rulebook · Compliance Receipt' },
] as const;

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

/** The landing page's own files (its Portuguese and Spanish pages in their folders), served as they are. */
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
/** A note for the editors at the top of a part: no page is built from a part that holds one. */
const PRIVATE_NOTE = /^> \*\*For us (?:only)/m;
/** Where a test set page's relative links resolve from: the package of the sets. */
const PACKS_PAGE_DIR = 'packages/obt-vat-conformance';

export interface SiteFile { path: string; bytes: Buffer }

const sha256b64 = (s: string): string => createHash('sha256').update(s, 'utf8').digest('base64');
const plain = (md: string): string => md.replace(/`/g, '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();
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
function leadHtml(slug: string, used: readonly GlossaryTerm[]): string {
  const guide = SPEC_GUIDE[slug];
  if (!guide) throw new Error(`the page ${slug} has no entry in specGuide.ts SPEC_GUIDE`);
  const terms = used.length
    ? `<details class="terms"><summary>Terms used on this page (${used.length})</summary><p>${used.map((t) => `<a href="/spec/glossary#${t.anchor}">${esc(t.words)}</a>`).join(', ')}</p></details>`
    : '';
  return `<p class="tools"><button type="button" id="print" hidden>Print or save as PDF</button></p>${shortHtml(guide)}${guide.flow ? flowSvg(guide.flow, slug) : ''}${terms}`;
}

const BRAND = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>';

export const SPEC_STYLE = `:root{
  --bg:#f7f7f4;--paper:#ffffff;--line:#e3e3dd;--line-strong:#cfcfc7;--fg:#1a1a18;--muted:#5a5a55;--accent:#106b5e;--accent-soft:#e3f1ee;--code-bg:#f0f0ec;
  --mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;color-scheme:light}
*{box-sizing:border-box}
html{scroll-padding-top:72px}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-text-size-adjust:100%}
a{color:var(--accent);text-underline-offset:2px}
code,pre{font-family:var(--mono);font-size:.86em}
code{background:var(--code-bg);border-radius:4px;padding:.08em .3em;overflow-wrap:anywhere}
pre{background:var(--code-bg);border:1px solid var(--line);border-radius:8px;padding:12px 14px;overflow-x:auto;line-height:1.45}
pre code{background:none;padding:0;overflow-wrap:normal}
.top{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line)}
.top .in{max-width:1280px;margin:0 auto;padding:8px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:56px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;font-weight:650;color:var(--fg);text-decoration:none}
.brand svg{color:var(--accent);flex:none}
.top nav{display:flex;gap:4px 18px;flex-wrap:wrap;font-size:14.5px;margin-left:auto}
.top nav a{color:var(--muted);text-decoration:none}.top nav a:hover,.top nav a[aria-current]{color:var(--fg)}
.layout{max-width:1280px;margin:0 auto;padding:0 16px;display:grid;grid-template-columns:270px minmax(0,1fr);gap:40px}
.side{position:sticky;top:64px;align-self:start;max-height:calc(100vh - 72px);overflow-y:auto;padding:24px 0;font-size:14px}
.side ol{list-style:none;margin:0;padding:0}
.side li{margin:2px 0}
.side a{display:block;color:var(--muted);text-decoration:none;padding:3px 8px;border-radius:6px}
.side a:hover{color:var(--fg);background:var(--paper)}
.side a[aria-current]{color:var(--fg);font-weight:600;background:var(--accent-soft)}
.side .toc{margin:4px 0 8px 10px;border-left:1px solid var(--line);padding-left:6px;font-size:13px}
.side h2{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:16px 8px 6px}
.menu-small{display:none}
main{min-width:0;padding:28px 0 64px;max-width:860px}
main h1{font-size:clamp(26px,4vw,36px);line-height:1.15;margin:0 0 12px;letter-spacing:-.01em}
main h2{font-size:22px;margin:40px 0 10px;padding-top:12px;border-top:1px solid var(--line)}
main h3{font-size:18px;margin:28px 0 8px}
main h4,main h5,main h6{font-size:16px;margin:22px 0 6px}
.self{visibility:hidden;text-decoration:none;color:var(--muted);font-weight:400}
h2:hover .self,h3:hover .self,h4:hover .self,.self:focus{visibility:visible}
blockquote{margin:16px 0;padding:4px 16px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--muted)}
.table{overflow-x:auto;margin:14px 0;border:1px solid var(--line);border-radius:8px;background:var(--paper)}
table{border-collapse:collapse;width:100%;font-size:14.5px}
th,td{text-align:left;vertical-align:top;padding:8px 10px;border-bottom:1px solid var(--line)}
th{font-weight:600;background:var(--bg)}
tbody tr:last-child td{border-bottom:0}
tr:target{background:var(--accent-soft)}
td.rid-cell{white-space:nowrap}
td code{overflow-wrap:normal}
a.rid{font-family:var(--mono);font-size:.86em}
.meta{font-size:13.5px;color:var(--muted);border-top:1px solid var(--line);margin-top:48px;padding-top:14px}
.meta p{margin:4px 0}
.parts td:first-child{white-space:nowrap}
.search{position:relative}
.search input{font:inherit;font-size:14.5px;width:240px;padding:6px 10px;border:1px solid var(--line-strong);border-radius:8px;background:var(--paper);color:var(--fg)}
.q-out{position:absolute;right:0;top:calc(100% + 6px);width:min(520px,calc(100vw - 32px));max-height:60vh;overflow-y:auto;background:var(--paper);border:1px solid var(--line-strong);border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.12);z-index:10}
.q-out a{display:block;padding:8px 12px;text-decoration:none;color:var(--fg);border-bottom:1px solid var(--line)}
.q-out a:last-child{border-bottom:0}
.q-out a:hover,.q-out a:focus{background:var(--accent-soft)}
.q-out b{font-weight:600}
.q-out span{display:block;color:var(--muted);font-size:13px;margin-top:2px}
.q-out p{margin:0;padding:10px 12px;color:var(--muted);font-size:14px}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.short{margin:8px 0 18px;padding:12px 16px;border:1px solid var(--line);border-radius:8px;background:var(--paper)}
.short-h{margin:0 0 4px;font-weight:650}
.short ul{margin:0;padding-left:20px}
.flow{margin:0 0 18px}
.flow svg{display:block;width:100%;height:auto;max-width:860px}
.fl-box{fill:var(--accent-soft);stroke:var(--accent);stroke-width:1.5}
.fl-box-t{font:600 15px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;fill:var(--fg)}
.fl-arrow{stroke:var(--muted);stroke-width:1.5}
.fl-head{fill:var(--muted)}
.fl-arrow-t{font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;fill:var(--muted)}
.flow figcaption{font-size:14px;color:var(--muted);margin-top:4px}
.terms{margin:0 0 18px;font-size:14px}
.terms summary{cursor:pointer;color:var(--muted)}
.terms p{margin:6px 0 0}
.tools{margin:0 0 12px}
.tools button{font:inherit;font-size:14px;padding:4px 10px;border:1px solid var(--line-strong);border-radius:6px;background:var(--paper);color:var(--fg);cursor:pointer}
@media print{
  .top,.side,.menu-small,.tools,.search,.self,.terms{display:none!important}
  body{background:#fff;font-size:11pt}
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
  .search{flex-basis:100%}
  .search input{width:100%}
  .q-out{left:0;right:auto;width:100%}
  .layout{grid-template-columns:minmax(0,1fr);gap:0}
  .side{display:none}
  html{scroll-padding-top:120px}
  .menu-small{display:block;margin:16px 0 20px;border:1px solid var(--line);border-radius:8px;background:var(--paper);font-size:14.5px}
  .menu-small summary{cursor:pointer;padding:10px 14px;font-weight:600}
  .menu-small ol{list-style:none;margin:0;padding:0 8px 10px}
  .menu-small a{display:block;padding:6px 8px;color:var(--muted);text-decoration:none}
  .menu-small a[aria-current]{color:var(--fg);font-weight:600}
  .menu-small .toc{display:none}
  main{padding-top:16px}
}`;

/**
 * The search box: hidden until this script shows it (a page without scripts reads as it is), it fetches the site's
 * own /spec/search.json on first use and lists up to 12 matches: a rule id first, then a heading, then a rule's
 * words. Every word of the query must match. It writes only text (textContent), never markup.
 */
export const SPEC_SCRIPT = `(function(){
var pr=document.getElementById('print');if(pr&&window.print){pr.hidden=false;pr.addEventListener('click',function(){window.print();});}
var wrap=document.getElementById('search'),box=document.getElementById('q'),out=document.getElementById('q-out'),data=null,pending=null;
if(!wrap||!box||!out||!window.fetch)return;
wrap.hidden=false;
function load(){if(data)return Promise.resolve(data);if(!pending){pending=fetch('/spec/search.json').then(function(r){if(!r.ok)throw new Error(String(r.status));return r.json();}).then(function(d){data=d;return d;}).catch(function(){pending=null;return null;});}return pending;}
function render(){out.textContent='';var q=box.value.trim().toLowerCase();if(!q||!data){out.hidden=true;return;}
var words=q.split(/\\s+/),hits=[];
for(var i=0;i<data.length;i++){var e=data[i],id=(e.i||'').toLowerCase(),t=(e.t||'').toLowerCase(),all=id+' '+t+' '+(e.x||'').toLowerCase(),ok=true;
for(var w=0;w<words.length;w++){if(all.indexOf(words[w])<0){ok=false;break;}}
if(ok)hits.push([id===q?0:id&&id.indexOf(q)===0?1:t.indexOf(q)>=0?2:3,i]);}
hits.sort(function(a,b){return a[0]-b[0]||a[1]-b[1];});
hits.slice(0,12).forEach(function(h){var e=data[h[1]],a=document.createElement('a'),b=document.createElement('b'),s=document.createElement('span');
a.href=e.h;b.textContent=e.i?e.i:e.t;s.textContent=e.i?(e.x||'').slice(0,160):e.p;a.appendChild(b);a.appendChild(s);out.appendChild(a);});
if(!hits.length){var n=document.createElement('p');n.textContent='No match';out.appendChild(n);}
out.hidden=false;}
box.addEventListener('focus',load);
box.addEventListener('input',function(){load().then(render);});
box.addEventListener('keydown',function(ev){if(ev.key==='Enter'){var f=out.querySelector('a');if(f){ev.preventDefault();location.href=f.href;}}
else if(ev.key==='Escape'){box.value='';out.hidden=true;}});
document.addEventListener('click',function(ev){if(!wrap.contains(ev.target))out.hidden=true;});
})();`;

/** The page's Content Security Policy: its one style block and its one script by their hashes; it fetches only this site. */
export const SPEC_CSP = `default-src 'none'; style-src 'sha256-${sha256b64(SPEC_STYLE)}'; script-src 'sha256-${sha256b64(SPEC_SCRIPT)}'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'`;

interface PageIn {
  slug: string; title: string; description: string; body: string; mdPath: string;
  /** What comes between the title and the text: the "In short" box, the drawing, the terms (specGuide.ts). */
  lead?: string;
  jsonLd: Record<string, unknown> | null; source: string | null; canonical: string | null;
  /** The VAT test sets' pages have their own menu and their own place in the top bar. */
  section?: 'spec' | 'tests'; menu?: string;
}

/** The menu of the test sets' pages: the start page, then each set. */
function testsMenuHtml(current: string, packs: ReadonlyArray<{ slug: string }>): string {
  const items = packs.map((p) => `<li><a href="/tests/${p.slug}"${p.slug === current ? ' aria-current="page"' : ''}>${esc(p.slug)}</a></li>`).join('');
  return `<ol><li><a href="/tests/"${current === 'index' ? ' aria-current="page"' : ''}>The VAT test sets</a></li>${items}</ol>`;
}

function menuHtml(current: string, headings: Heading[]): string {
  const items = SPEC_PAGES.map((p) => {
    const here = p.slug === current;
    const toc = here && headings.length
      ? `<ol class="toc">${headings.filter((h) => h.level === 2).map((h) => `<li><a href="#${esc(h.id)}">${esc(plain(h.text))}</a></li>`).join('')}</ol>`
      : '';
    return `<li><a href="/spec/${p.slug}"${here ? ' aria-current="page"' : ''}>${esc(p.menu)}</a>${toc}</li>`;
  }).join('');
  return `<ol><li><a href="/spec/"${current === 'index' ? ' aria-current="page"' : ''}>The specification</a></li>${items}</ol>`;
}

function pageHtml(p: PageIn, headings: Heading[]): string {
  const tests = p.section === 'tests';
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
<title>${esc(plain(p.title))} · Open Business Trust</title>
<meta name="description" content="${esc(p.description)}">
${p.canonical ? `<link rel="canonical" href="${p.canonical}">\n` : ''}<link rel="alternate" type="text/markdown" href="${esc(p.mdPath)}">
<style>${SPEC_STYLE}</style>${ld}
</head>
<body>
<header class="top"><div class="in">
<a class="brand" href="/">${BRAND}Open Business Trust</a>
<nav aria-label="Site"><a href="/#checker">Checker</a><a href="/spec/"${tests ? '' : ' aria-current="page"'}>Spec</a><a href="/tests/"${tests ? ' aria-current="page"' : ''}>Tests</a><a href="${REPOSITORY}" rel="noopener">GitHub</a><a href="/llms.txt">For agents</a></nav>
<div class="search" id="search" hidden><input id="q" type="search" placeholder="Search: a rule id, a test case or words" aria-label="Search the spec and the test sets" autocomplete="off" spellcheck="false"><div id="q-out" class="q-out" hidden></div></div>
</div></header>
<div class="layout">
<aside class="side" aria-label="${tests ? 'The test sets' : 'The parts'}">${menu}</aside>
<main>
<details class="menu-small"><summary>${tests ? 'The test sets' : 'The parts and clauses'}</summary>${menu}</details>
<h1>${p.title}</h1>
${p.lead ?? ''}${p.body}
<div class="meta">
<p>For agents and programs: <a href="${esc(p.mdPath)}">this page in Markdown</a> · <a href="/llms.txt">llms.txt</a> · <a href="/llms-full.txt">the whole spec in one file</a></p>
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
  const missing = [...pageFiles].filter((f) => !specFiles.includes(f));
  if (missing.length) throw new Error(`a page's file is not in the tree: ${missing.join(', ')}`);
  for (const f of SPEC_PAGES) {
    if (PRIVATE_NOTE.test(read(f.file))) throw new Error(`${f.file} holds a note for the editors: no page is built from it`);
  }

  const served = new Set<string>();
  for (const f of specFiles) if (!f.endsWith('.md')) served.add(`/${f}`);
  for (const f of SITE_ROOT_FILES) served.add(`/${f}`);
  served.add(`/${EXAMPLES_ZIP}`);
  for (const v of Object.keys(VCT_FILES)) {
    served.add(`/${v}`);
    // The host answers a folder by its index.html (`/a` and `/a/`) and a page without its ending (`/a/b` for b.html).
    if (v.endsWith('/index.html')) { served.add(`/${v.slice(0, -'/index.html'.length)}`); served.add(`/${v.slice(0, -'index.html'.length)}`); }
    else if (v.endsWith('.html')) served.add(`/${v.slice(0, -'.html'.length)}`);
  }
  for (const p of SPEC_PAGES) { served.add(`/spec/${p.slug}`); served.add(`/spec/${p.slug}.md`); }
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
  for (const p of SPEC_PAGES) for (const id of requirementIdsOf(read(p.file))) if (!pageOfId.has(id)) pageOfId.set(id, p.slug);

  /** A code span or link target: a page, a served file, a file of the repository, or one of our own addresses. */
  const hrefOf = (docFile: string) => (target: string): string | null => {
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
      if (page) return `/spec/${page.slug}`;
      if (served.has(`/${rel}`)) return `/${rel}`;
      const isDir = fs.statSync(path.join(root, rel)).isDirectory();
      return `${REPOSITORY}/${isDir ? 'tree' : 'blob'}/main/${rel}`;
    }
    return null;
  };

  const sitemap: string[] = [`${ORIGIN}/`, `${ORIGIN}/pt/`, `${ORIGIN}/es/`, `${ORIGIN}/obt.md`, `${ORIGIN}/spec/`, `${ORIGIN}/spec/index.md`];
  const full: string[] = [];
  const indexRows: Array<{ slug: string; title: string; version: string }> = [];
  /** The search index: a page, each of its clause headings, each of its rules with its words. */
  const search: Array<{ i?: string; t?: string; x?: string; h: string; p: string }> = [];
  const glossary = glossaryTermsOf(read('spec/obt-glossary.md'));
  for (const p of SPEC_PAGES) {
    const md = read(p.file);
    const ctx: RenderContext = { page: p.slug, pageOfRequirement: (id) => pageOfId.get(id) ?? null, hrefOfPath: hrefOf(p.file), hrefOfLegalRef: opts.legalRefHref };
    const doc = renderDoc(md, ctx);
    const version = md.match(/^\*\*Version:\*\*\s*([^·\n]+)/m)?.[1].trim() ?? '';
    const scope = doc.headings.find((h) => /^clause-1$/.test(h.id));
    const scopePara = scope ? md.split(/^#+\s.*$/m)[doc.headings.indexOf(scope) + 1]?.split('\n\n').map((s) => s.trim()).find((s) => s && !s.startsWith('|') && !s.startsWith('>')) : undefined;
    const description = (scopePara ? plain(scopePara) : `${plain(doc.title)}, ${version}`).slice(0, 220);
    const jsonLd = {
      '@context': 'https://schema.org', '@type': 'TechArticle', headline: plain(doc.title), url: `${ORIGIN}/spec/${p.slug}`,
      version, inLanguage: 'en', license: 'https://creativecommons.org/licenses/by/4.0/',
      isPartOf: { '@type': 'CreativeWork', name: 'Open Business Trust', url: `${ORIGIN}/spec/` },
      encoding: { '@type': 'MediaObject', contentUrl: `${ORIGIN}/spec/${p.slug}.md`, encodingFormat: 'text/markdown' },
    };
    const isGlossary = p.file === 'spec/obt-glossary.md';
    const body = isGlossary ? anchorGlossary(doc.html, glossary) : doc.html;
    const lead = leadHtml(p.slug, isGlossary ? [] : termsUsed(md, glossary));
    add(`spec/${p.slug}.html`, pageHtml({ slug: p.slug, title: esc(plain(doc.title)), description, body, lead, mdPath: `/spec/${p.slug}.md`, jsonLd, source: p.file, canonical: `${ORIGIN}/spec/${p.slug}` }, doc.headings));
    if (isGlossary) for (const t of glossary) search.push({ t: t.words, h: `/spec/glossary#${t.anchor}`, p: p.menu });
    add(`spec/${p.slug}.md`, md);
    sitemap.push(`${ORIGIN}/spec/${p.slug}`, `${ORIGIN}/spec/${p.slug}.md`);
    full.push(`<!-- ${ORIGIN}/spec/${p.slug}.md -->\n\n${md.trim()}\n`);
    indexRows.push({ slug: p.slug, title: plain(doc.title), version });
    search.push({ t: plain(doc.title), h: `/spec/${p.slug}`, p: p.menu });
    for (const h of doc.headings) if (h.level === 2 || h.level === 3) search.push({ t: plain(h.text), h: `/spec/${p.slug}#${h.id}`, p: p.menu });
    for (const r of requirementRowsOf(md)) search.push({ i: r.id, x: plain(r.cells.join(' · ')), h: `/spec/${p.slug}#${r.id}`, p: p.menu });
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
    ...indexRows.map((r) => `| [${r.title}](${ORIGIN}/spec/${r.slug}) | ${SPEC_GUIDE[r.slug]?.proves ?? ''} | ${r.version} |`),
    '',
    '## Where to start',
    '',
    'Read the parts in this order, for what you do.',
    '',
    '| You | Read, in this order |',
    '| --- | --- |',
    ...READING_PATHS.map((r) => `| ${r.who} | ${r.pages.map((s) => { const pg = SPEC_PAGES.find((x) => x.slug === s); if (!pg) throw new Error(`a reading path names no page: ${s}`); return `[${pg.menu.split(' · ')[0]}](${ORIGIN}/spec/${s})`; }).join(' → ')} |`),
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
  const indexCtx: RenderContext = { page: 'index', pageOfRequirement: (id) => pageOfId.get(id) ?? null, hrefOfPath: hrefOf('spec/index.md'), hrefOfLegalRef: opts.legalRefHref };
  const indexDoc = renderDoc(indexMd, indexCtx);
  add('spec/index.html', pageHtml({ slug: 'index', title: esc(plain(indexDoc.title)), description: 'Every part of the Open Business Trust specification, its version, and its machine-readable files.', body: indexDoc.html.replace('<div class="table"><table>', '<div class="table"><table class="parts">'), mdPath: '/spec/index.md', jsonLd: null, source: null, canonical: `${ORIGIN}/spec/` }, []));
  add('spec/index.md', indexMd);

  // The VAT test sets: each set's page, its twin and its JSON, then their start page.
  const testsMenu = (current: string): string => testsMenuHtml(current, testPages);
  for (const t of testPages) {
    const ctx: RenderContext = { page: `tests-${t.slug}`, pageOfRequirement: (id) => pageOfId.get(id) ?? null, hrefOfPath: hrefOf(`${PACKS_PAGE_DIR}/${t.slug}.md`), hrefOfLegalRef: opts.legalRefHref };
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
    for (const c of t.cases) search.push({ i: c.id, x: c.title, h: `/tests/${t.slug}#${c.id}`, p: `VAT tests: ${t.slug}` });
  }
  const testsMd = testsIndexMd(root, ORIGIN, REPOSITORY, opts.engines);
  const testsDoc = renderDoc(testsMd, { page: 'tests-index', pageOfRequirement: (id) => pageOfId.get(id) ?? null, hrefOfPath: hrefOf(`${PACKS_PAGE_DIR}/index.md`), hrefOfLegalRef: opts.legalRefHref });
  add('tests/index.html', pageHtml({ slug: 'index', title: esc(plain(testsDoc.title)), description: 'The OBT VAT test sets: every set, its cases, how to run them, and the tested engines.', body: testsDoc.html, mdPath: '/tests/index.md', jsonLd: null, source: null, canonical: `${ORIGIN}/tests/`, section: 'tests', menu: testsMenu('index') }, []));
  add('tests/index.md', testsMd);
  sitemap.push(`${ORIGIN}/tests/`, `${ORIGIN}/tests/index.md`);

  // The spec's machine-readable files, and the receipt's type at its address.
  for (const f of dataFiles) add(f, fs.readFileSync(path.join(root, f)));
  add(EXAMPLES_ZIP, zipOf(examplesZipEntries(root)));
  for (const [to, from] of Object.entries(VCT_FILES)) add(to, fs.readFileSync(path.join(root, from)));

  // The landing page's files, as they are.
  for (const f of SITE_ROOT_FILES) add(f, fs.readFileSync(path.join(root, 'site', f)));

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
  return files;
}
