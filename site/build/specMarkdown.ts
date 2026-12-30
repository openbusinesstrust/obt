/**
 * The spec's Markdown, written as HTML for the spec pages of openbusinesstrust.eu (specSite.ts).
 *
 * It reads the subset the parts are written in: headings, paragraphs, fenced code, tables (a `\|` is a pipe inside a
 * cell), block quotes, lists (nested by indent, with continuation lines), and inline code, links, bold and italics.
 * Every character of the text is escaped: no HTML in the Markdown reaches the page. Pure: no I/O; the caller says how
 * a requirement id and a file path become links.
 */

export const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** An OBT requirement id: `OBT-RCP-5.3-19`, `OBT-GOV-4-01`, and one with a letter after its number. */
export const REQ_ID = /\bOBT-[A-Z]{2,4}-[0-9A-Z]+(?:\.[0-9]+)*-[0-9]+[a-z]?\b/;
/** A requirement id pattern, as it matches in a text (global) and as a whole cell; made once for each pattern. */
const ID_FORMS = new WeakMap<RegExp, { g: RegExp; whole: RegExp }>();
const idForms = (id: RegExp = REQ_ID): { g: RegExp; whole: RegExp } => {
  let f = ID_FORMS.get(id);
  if (f === undefined) {
    f = { g: new RegExp(id.source, 'g'), whole: new RegExp(`^${id.source}$`) };
    ID_FORMS.set(id, f);
  }
  return f;
};

export interface Heading { level: number; text: string; id: string }

export interface RenderContext {
  /** The page a requirement id is defined on (`part-3`), or null when no page defines it. */
  pageOfRequirement(id: string): string | null;
  /** The slug of this page: an id defined here links to `#id`. */
  page: string;
  /** Where a code span that names a file, or a link target, points; null when it names nothing published. */
  hrefOfPath(target: string): string | null;
  /** Where a code span that is a LexPin points (its check, legalRefLinks.ts); null when it is none, or links are off. */
  hrefOfLegalRef(text: string): string | null;
  /** Told of a written link that `hrefOfPath` cannot place: it shows as plain words, so a build may want to stop. */
  lostLink?(target: string): void;
  /**
   * The pattern of a requirement id in this text; OBT's (`REQ_ID`) when absent. LexPin's pages (LexPin's own export)
   * give `LEXPIN-4-16`'s.
   */
  requirementId?: RegExp;
}

export interface RenderedDoc { html: string; headings: Heading[]; title: string; requirementIds: string[] }

interface Block { type: 'heading' | 'para' | 'code' | 'table' | 'quote' | 'list'; [k: string]: unknown }
interface ListItem { lines: string[] }

const splitRow = (line: string): string[] =>
  line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
const LIST_ITEM = /^(\s*)([-*+]|\d+\.)\s+(.*)$/;
const COMMENT_LINE = /^\s*<!--.*-->\s*$/;
const linesOf = (text: string): string => { const n = text.split('\n').length; return `${n} ${n === 1 ? 'line' : 'lines'}`; };

/** The blocks of a text, in order. A paragraph always takes its first line, so no line can stall the walk. */
export function parseBlocks(text: string): Block[] {
  const lines = text.split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*$/.test(line)) { i += 1; continue; }
    // A comment on a line of its own (a maker's marker, `<!-- begin example ... -->`) is not shown, as on GitHub.
    if (COMMENT_LINE.test(line)) { i += 1; continue; }
    const fence = line.match(/^\s*(```|~~~)(.*)$/);
    if (fence) {
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i += 1;
      blocks.push({ type: 'code', lang: fence[2].trim(), text: body.join('\n') });
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { blocks.push({ type: 'heading', level: h[1].length, text: h[2].trim() }); i += 1; continue; }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|\s*:?-{2,}/.test(lines[i + 1])) {
      const header = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(splitRow(lines[i++]));
      blocks.push({ type: 'table', header, rows });
      continue;
    }
    if (/^\s*>/.test(line)) {
      const body: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''));
      blocks.push({ type: 'quote', text: body.join('\n') });
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { i += 1; continue; }
    const li = line.match(LIST_ITEM);
    if (li && li[1].length <= 1) {
      const items: ListItem[] = [];
      const ordered = /\d/.test(li[2]);
      while (i < lines.length) {
        const m = lines[i].match(LIST_ITEM);
        if (m && m[1].length <= 1) {
          if (/\d/.test(m[2]) !== ordered) break;
          items.push({ lines: [lines[i]] });
          i += 1;
          continue;
        }
        if (items.length && /^\s+\S/.test(lines[i])) { items[items.length - 1].lines.push(lines[i]); i += 1; continue; }
        break;
      }
      blocks.push({ type: 'list', ordered, start: ordered ? Number(li[2].slice(0, -1)) : 1, items });
      continue;
    }
    const body = [lines[i++]];
    while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^#{1,6}\s/.test(lines[i]) && !/^\s*(```|~~~|\||>)/.test(lines[i])
      && !COMMENT_LINE.test(lines[i])
      && !(LIST_ITEM.test(lines[i]) && (lines[i].match(LIST_ITEM)?.[1].length ?? 9) <= 1)) body.push(lines[i++]);
    blocks.push({ type: 'para', text: body.map((l) => l.trim()).join(' ') });
  }
  return blocks;
}

/**
 * A heading's anchor: its clause number (`clause-5.3`, `annex-a`, `clause-a.1`) where it starts with one, else its words.
 * A heading that ends with `{#id}` names its anchor itself (renderBlocks).
 */
export function headingIdOf(text: string): string {
  const plain = text.replace(/`/g, '');
  const annex = plain.match(/^Annex ([A-Z])\b/);
  if (annex) return `annex-${annex[1].toLowerCase()}`;
  const clause = plain.match(/^([0-9]+(?:\.[0-9]+)*|[A-Z](?:\.[0-9]+)+)\s/);
  if (clause) return `clause-${clause[1].toLowerCase()}`;
  return plain.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'section';
}

function linkTo(href: string, inner: string): string {
  const external = /^https?:/.test(href) && !href.startsWith('https://openbusinesstrust.eu/');
  return `<a href="${esc(href)}"${external ? ' rel="noopener"' : ''}>${inner}</a>`;
}

/**
 * One line of inline Markdown. Code spans and links are set aside first (each as a mark that no text holds), so that
 * bold and italics may hold them (`**The `x` attribute.**`), then the words are escaped and the marks put back.
 */
export function inline(text: string, ctx: RenderContext): string {
  const held: string[] = [];
  const hold = (html: string): string => `\u0000${held.push(html) - 1}\u0001`;
  // A backslash escape (`\*`, `\_`, `\|` and the like) is a literal character, held like a code span so that no bold or
  // italics reads it.
  const set = text.replace(/\u0000|\u0001/g, '').replace(/\\([*_`|\\[\]])/g, (_m, c: string) => hold(esc(c))).replace(/(`+)([\s\S]+?)\1|\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, ticks: string | undefined, code: string, label: string, target: string) => {
    if (ticks !== undefined) {
      const c = code.replace(/^ (.*) $/, '$1');
      const href = ctx.hrefOfPath(c) ?? ctx.hrefOfLegalRef(c);
      return hold(href ? linkTo(href, `<code>${esc(c)}</code>`) : `<code>${esc(c)}</code>`);
    }
    const href = /^(https?:|mailto:|#)/.test(target) ? target : ctx.hrefOfPath(target);
    if (!href) ctx.lostLink?.(target);
    return hold(href ? linkTo(href, inline(label, ctx)) : inline(label, ctx));
  });
  let h = esc(set);
  h = h.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  h = h.replace(/(^|[\s(«"])\*(?!\s)([^*]+?)(?<!\s)\*(?=[\s).,;:»"]|$)/g, '$1<em>$2</em>');
  h = h.replace(idForms(ctx.requirementId).g, (id) => {
    const page = ctx.pageOfRequirement(id);
    if (!page) return id;
    // From any page of the site (the spec's, the test sets'): the rule's own page, by its address from the root.
    return `<a class="rid" href="${page === ctx.page ? '' : `/spec/${esc(page)}`}#${id}">${id}</a>`;
  });
  return h.replace(/\u0000(\d+)\u0001/g, (_m, i: string) => held[Number(i)]);
}

/** A list item's own text: its first line, then its continuation lines; an indented list inside it is a nested list. */
function listItemHtml(item: ListItem, ctx: RenderContext): string {
  const first = item.lines[0].match(LIST_ITEM)?.[3] ?? '';
  const rest = item.lines.slice(1);
  const indent = Math.min(...rest.filter((l) => l.trim()).map((l) => l.match(/^\s*/)?.[0].length ?? 0), 99);
  const nestedAt = rest.findIndex((l) => LIST_ITEM.test(l));
  const textLines = [first, ...(nestedAt < 0 ? rest : rest.slice(0, nestedAt))].map((l) => l.trim());
  let html = inline(textLines.join(' '), ctx);
  if (nestedAt >= 0) {
    const nested = rest.slice(nestedAt).map((l) => l.slice(Math.min(indent, l.match(/^\s*/)?.[0].length ?? 0))).join('\n');
    html += renderBlocks(parseBlocks(nested), ctx, []);
  }
  return html;
}

function renderBlocks(blocks: Block[], ctx: RenderContext, headings: Heading[], ids: string[] = []): string {
  const used = new Set(headings.map((h) => h.id));
  const out: string[] = [];
  for (const b of blocks) {
    if (b.type === 'heading') {
      const level = b.level as number;
      // An explicit anchor (`## A title {#pt-001}`, as Pandoc writes it): the id is exactly that, and must be unique.
      const explicit = /^(.*?)\s+\{#([a-z0-9][a-z0-9.-]*)\}$/.exec(b.text as string);
      const text = explicit ? explicit[1] : b.text as string;
      let id = explicit ? explicit[2] : headingIdOf(text);
      if (explicit && used.has(id)) throw new Error(`the anchor #${id} is given twice`);
      for (let n = 2; used.has(id); n += 1) id = `${headingIdOf(text)}-${n}`;
      used.add(id);
      headings.push({ level, text, id });
      if (level === 1) continue;
      out.push(`<h${level} id="${esc(id)}">${inline(text, ctx)} <a class="self" href="#${esc(id)}" aria-label="Link to this section">#</a></h${level}>`);
    } else if (b.type === 'para') {
      out.push(`<p>${inline(b.text as string, ctx)}</p>`);
    } else if (b.type === 'code') {
      const code = `<pre><code>${esc(b.text as string)}</code></pre>`;
      // A block whose info string carries the word `fold` (```json fold, a worked example's JSON) opens on a click.
      const info = (b.lang as string).split(/\s+/);
      out.push(info.includes('fold')
        ? `<details class="json"><summary>${esc(info[0] === 'json' ? 'The JSON' : 'The text')} (${linesOf(b.text as string)})</summary>${code}</details>`
        : code);
    } else if (b.type === 'quote') {
      out.push(`<blockquote>${renderBlocks(parseBlocks(b.text as string), ctx, headings, ids)}</blockquote>`);
    } else if (b.type === 'list') {
      const items = (b.items as ListItem[]).map((it) => `<li>${listItemHtml(it, ctx)}</li>`).join('');
      const start = b.start as number;
      out.push(b.ordered ? `<ol${start !== 1 ? ` start="${start}"` : ''}>${items}</ol>` : `<ul>${items}</ul>`);
    } else if (b.type === 'table') {
      const header = b.header as string[];
      const rows = b.rows as string[][];
      const whole = idForms(ctx.requirementId).whole;
      const idCol = idColumnOf(header);
      const head = `<thead><tr>${header.map((c) => `<th scope="col">${inline(c, ctx)}</th>`).join('')}</tr></thead>`;
      const body = rows.map((r) => {
        const rid = idCol >= 0 && whole.test(r[idCol] ?? '') ? r[idCol] : null;
        if (rid) ids.push(rid);
        const cells = header.map((_, c) => {
          const cell = r[c] ?? '';
          if (c === idCol && rid) return `<td class="rid-cell"><a class="rid" href="#${rid}">${rid}</a></td>`;
          return `<td>${inline(cell, ctx)}</td>`;
        }).join('');
        return `<tr${rid ? ` id="${rid}"` : ''}>${cells}</tr>`;
      }).join('');
      out.push(`<div class="table"><table>${head}<tbody>${body}</tbody></table></div>`);
    }
  }
  return out.join('\n');
}

/**
 * The column of a table that DEFINES rules: the one named "Id", as every rule table of the specification has it. A cell
 * of any other column that holds a rule's id only names a rule of another place (Part 7's table of the slots does).
 */
export const idColumnOf = (header: readonly string[]): number => header.findIndex((h) => h.trim().toLowerCase() === 'id');

/** The requirements a text defines: each row of a table whose id column holds a rule id, with the row's other cells. */
export function requirementRowsOf(text: string, requirementId: RegExp = REQ_ID): Array<{ id: string; cells: string[] }> {
  const whole = idForms(requirementId).whole;
  const out: Array<{ id: string; cells: string[] }> = [];
  for (const b of parseBlocks(text)) {
    const nested = b.type === 'quote' ? parseBlocks(b.text as string) : [b];
    for (const t of nested) {
      if (t.type !== 'table') continue;
      const rows = t.rows as string[][];
      const idCol = idColumnOf(t.header as string[]);
      if (idCol < 0) continue;
      for (const r of rows) if (whole.test(r[idCol] ?? '')) out.push({ id: r[idCol], cells: r.filter((_, c) => c !== idCol) });
    }
  }
  return out;
}

/** The requirement ids a text defines: each cell of an id column of a table. */
export function requirementIdsOf(text: string, requirementId: RegExp = REQ_ID): string[] {
  return requirementRowsOf(text, requirementId).map((r) => r.id);
}

/** A whole document: its HTML (without its first-level heading), its headings and its title. */
export function renderDoc(text: string, ctx: RenderContext): RenderedDoc {
  const headings: Heading[] = [];
  const requirementIds: string[] = [];
  const html = renderBlocks(parseBlocks(text), ctx, headings, requirementIds);
  const h1 = headings.find((h) => h.level === 1);
  return { html, headings, title: h1 ? h1.text : '', requirementIds };
}
