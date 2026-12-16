#!/usr/bin/env node
/**
 * Makes `spec/obt-open-points.md`: each point that the text of the specification marks as open, by its kind, and the
 * rules that hold a draft of version 1. The Parts are the one source. This maker reads them and writes that one page.
 *
 *   node site/build/make-open-points.mjs            writes the page
 *   node site/build/make-open-points.mjs --check    writes nothing; exit 1 when the page is not what the Parts give
 *
 * The mark of an open point is `[open: <kind>]`. Part 0 names the four kinds and what each means: this maker reads
 * them there. A mark in any other form (no kind, another kind, other letters) stops the maker, which names the line.
 * Not read: a row of a Part's History (it tells of a point that was open), the note that opens a Part, a block of
 * code, a mark inside code, and the mark's own name (`[open: kind]`).
 *
 * The issue of a design question, once it exists in the public repository, is named in `open-point-issues.json`
 * beside this file: the key of the point, the number of the issue, and some words of the point. The maker stops when
 * the point of that key does not hold those words, so an issue never moves to another question without a word.
 *
 * No install is needed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SPEC_DIR = path.resolve(HERE, '../../spec');
export const PAGE = 'obt-open-points.md';
export const ISSUES_FILE = path.join(HERE, 'open-point-issues.json');
/** The Part that defines the kinds, in a table whose rows are "| `kind` | what it means |". */
export const KINDS_FILE = 'obt-part0-overview.md';

/** The four kinds, in the order of the page, each with the title of its section. What a kind means is Part 0's. */
export const KIND_TITLES = Object.freeze({
  design: 'Design questions',
  waits: 'Points that wait for someone else',
  build: 'Work that is not built yet',
  country: 'Countries',
});

const MARK = /\[open: (design|waits|build|country)\]/g;
/** Anything that looks like the mark (a link's label, `[open ...](...)`, does not). What is not the mark, and not its own name, is a problem. */
const MARK_LIKE = /\[\s{0,3}open\b[^\]\n]{0,40}\](?!\()/gi;
const RULE_ID = /^`?(OBT-[A-Z]{2,4}-[0-9A-Z]+(?:\.[0-9]+)*-[0-9]+[a-z]?)`?$/;
/** A heading that says, in brackets, that what is below it is a draft of version 1. */
const DRAFT_HEADING = /\([^()]*(?:\bversion 1\b[^()]*\bdraft\b|\bdraft\b[^()]*\bversion 1\b)[^()]*\)/i;
/** The spellings of "a draft of version 1" inside a rule. */
const DRAFT_WORDS = /\bversion 1 \((?:a )?draft\b|\bversion 1,? draft\b|\bdraft of version 1\b/i;
/** A rule that is a draft as a whole starts with the words. */
const DRAFT_FIRST = /^(?:\*\*\[open: [a-z]+\]\*\*:?\s*)?\**version 1 \(draft\)/i;
/** "version 1" close to "draft": when no spelling above is there, the maker does not know the spelling, and says so. */
const DRAFT_NEAR = /\bversion 1\b[^.;|]{0,12}\bdraft\b|\bdraft\b[^.;|]{0,12}\bversion 1\b/i;
/** The most characters of a point's text on the page (some more with the signs of a cut). A longer text is cut at a word, never at the mark. */
const MOST = 1100;
const partNumberOf = (file) => { const m = /obt-part(\d+)/.exec(file); return m ? Number(m[1]) : Infinity; };

/** Every `.md` file under the folder of the specification, but this page: the Parts by their number, then the others. */
export function specFiles(dir = SPEC_DIR) {
  const out = [];
  const walk = (folder, prefix) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const name = prefix === '' ? entry.name : `${prefix}/${entry.name}`;
      if (entry.isDirectory()) walk(path.join(folder, entry.name), name);
      else if (entry.name.endsWith('.md') && name !== PAGE) out.push(name);
    }
  };
  walk(dir, '');
  return out.sort((a, b) => partNumberOf(a) - partNumberOf(b) || (a < b ? -1 : a > b ? 1 : 0));
}

const oneLine = (text) => text.replace(/\s+/g, ' ').trim();
/** The same text with each piece of inline code as spaces: a place in the one is the same place in the other. */
const codeAsSpaces = (text) => text.replace(/`[^`]*`/g, (code) => ' '.repeat(code.length));

/** A point after which a new sentence starts: not after "Art.", "No.", "e.g.", a single letter; not before a small letter or a digit. */
const NO_END = /(?:\b(?:Art|Arts|No|Nos|cf|vs|para|paras|cl|ch|Reg|e\.g|i\.e)|\b[A-Za-z])$/;
function sentenceStartsOf(text) {
  const starts = [0];
  for (const found of text.matchAll(/[.!?]["')\]]*\s+(?=[A-Z`*[("'])/g)) {
    if (found[0][0] === '.' && NO_END.test(text.slice(0, found.index))) continue;
    starts.push(found.index + found[0].length);
  }
  return starts;
}

/** For each place of `text`: is it inside a piece of inline code? */
function codePlaces(text) {
  const inside = new Array(text.length).fill(false);
  for (const code of text.matchAll(/`[^`]*`/g)) inside.fill(true, code.index, code.index + code[0].length);
  return inside;
}

/**
 * `text` with at most `most` characters, cut at its end at a word that is not inside code, with " ..." after it. A
 * text that is longer by a few characters only is left whole: a cut that saves little hides more than it gives.
 */
function clip(text, most) {
  if (text.length <= most + 60) return text;
  const inside = codePlaces(text);
  let cut = most;
  while (cut > 0 && (text[cut] !== ' ' || inside[cut])) cut -= 1;
  return cut === 0 ? text : `${text.slice(0, cut)} ...`;
}

/**
 * The text of a point: `text` is its unit (a cell, a paragraph, an item of a list); the mark is at [from, to).
 * Its own words run from the start of the mark's sentence to the end of the unit, or to where the next point starts.
 * A mark in brackets is a remark inside a sentence: its own words are its clause, between two "; " or the sentence's
 * ends. Before them stand what a reader needs to read them alone: the first sentence of the unit (what the unit is
 * about), and, when the mark starts its sentence, the two sentences before it. A sentence before the mark that is
 * long is left out whole, never shown in part; no piece holds another point's mark. Text that is left out between two
 * pieces is shown as "...". About MOST characters at most: the point's own words have the room first.
 * It answers { words, own, after, lead }: the text for the page; the point's own words whole; of them, the words
 * after the mark and the words before it (for the key).
 */
function textOf(text, from, to) {
  const seen = codeAsSpaces(text);
  const starts = sentenceStartsOf(text);
  const at = starts.filter((s) => s <= from).length - 1;
  const sentenceEnd = starts[at + 1] ?? text.length;
  let depth = 0;
  for (const c of seen.slice(starts[at], from)) depth += c === '(' ? 1 : c === ')' && depth > 0 ? -1 : 0;
  let ownStart = starts[at]; let ownEnd = text.length; let before = [];
  if (depth > 0) {
    const semi = seen.lastIndexOf('; ', from);
    ownStart = semi >= starts[at] ? semi + 2 : starts[at];
    const next = seen.indexOf('; ', to);
    ownEnd = next >= 0 && next < sentenceEnd ? next : sentenceEnd;
  } else if (/^[\s*]*$/.test(text.slice(starts[at], from))) {
    before = [at - 2, at - 1].filter((n) => n >= 1);
  }
  // The point's own words end where the next point starts: at the sentence of the next mark, or, in one sentence,
  // before that mark and the bracket that opens it.
  const otherMark = (start, end) => { MARK_LIKE.lastIndex = 0; const m = MARK_LIKE.exec(seen.slice(start, end)); MARK_LIKE.lastIndex = 0; return m === null ? -1 : start + m.index; };
  const later = otherMark(to, ownEnd);
  if (later >= 0) {
    const nextSentence = starts.filter((s) => s <= later).pop();
    ownEnd = nextSentence > from ? nextSentence : text.slice(0, later).replace(/[\s*(]+$/, '').length;
  }
  const own = oneLine(text.slice(ownStart, ownEnd));
  const pieces = [];
  const sentence = (n) => ({ start: starts[n], end: starts[n + 1] ?? text.length });
  // The first sentence of the unit, to the point's own words or to another point's mark (and its bracket).
  if (ownStart > 0) {
    const end = Math.min(sentence(0).end, ownStart);
    const other = otherMark(0, end);
    const whole = oneLine(text.slice(0, other < 0 ? end : text.slice(0, other).replace(/[\s*(]+$/, '').length));
    const shown = clip(whole, 260);
    if (whole !== '') pieces.push({ start: 0, end, text: shown.replace(/ \.\.\.$/, ''), cutStart: false, cutEnd: shown !== whole || other >= 0 });
  }
  // The two sentences before the mark's: each whole, or not at all.
  for (const n of before) {
    const whole = oneLine(text.slice(sentence(n).start, sentence(n).end));
    if (whole !== '' && whole.length <= 320 && otherMark(sentence(n).start, sentence(n).end) < 0) pieces.push({ ...sentence(n), text: whole, cutStart: false, cutEnd: false });
  }
  // The point's own words. A mark far inside them: they are shown from a word some way before it.
  const used = pieces.reduce((sum, piece) => sum + piece.text.length + 5, 0);
  const lead = oneLine(text.slice(ownStart, from));
  let ownShown = own; let ownCut = false;
  if (lead.length > 400) {
    const inside = codePlaces(own);
    let cut = lead.length - 300;
    while (cut < lead.length && (own[cut] !== ' ' || inside[cut])) cut += 1;
    if (cut < lead.length) { ownShown = own.slice(cut + 1); ownCut = true; }
  }
  const shown = clip(ownShown, Math.max(420, MOST - used));
  pieces.push({ start: ownStart, end: ownEnd, text: shown.replace(/ \.\.\.$/, ''), cutStart: ownCut, cutEnd: shown !== ownShown });
  let words = '';
  pieces.forEach((piece, n) => {
    const prior = pieces[n - 1];
    const joined = prior !== undefined && oneLine(text.slice(prior.end, piece.start)) === '' && !prior.cutEnd && !piece.cutStart;
    words += `${n === 0 ? (piece.cutStart ? '... ' : '') : joined ? ' ' : ' ... '}${piece.text}`;
  });
  if (pieces[pieces.length - 1].cutEnd) words += ' ...';
  return { words, own, after: oneLine(text.slice(to, ownEnd)), lead };
}

/** Some words of a point for its key: the first `most` after the mark in the point's own words, or the last before it. */
function slugOf(after, lead, most = 5) {
  const words = (part) => part.replace(/`/g, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const taken = words(after).length > 0 ? words(after).slice(0, most) : words(lead).slice(-most);
  return taken.join('-').slice(0, most * 10).replace(/-$/, '');
}

/**
 * What one file of the specification holds: its open points, its rules that are a draft of version 1 as a whole
 * (`drafts`), its rules of version 0 that hold a draft sentence (`mixed`), and each mark that is not in its form
 * (`problems`). `text` is the file's text; `file` its name under the folder of the specification.
 */
export function readPart(file, text) {
  // One form of line end: a Windows line end, or a line separator, is a line end as any other.
  const lines = text.replace(/\r\n?|\u2028|\u2029/g, '\n').split('\n');
  const first = lines.find((line) => line.startsWith('# '));
  const part = first === undefined ? file : first.slice(2).replace(/^OBT /, '').trim();
  const fileKey = file.replace(/^obt-/, '').replace(/\.md$/, '');
  const points = []; const drafts = new Set(); const mixed = new Set(); const problems = [];
  // The headings above the line, each with its level: a rule is a draft when one of them says so.
  let above = [];
  // The cells of the first row of the table that is read now: a cell that holds the mark alone names its column.
  let tableHead = null;
  let inTable = false;
  let seenSection = false;
  for (let i = 0; i < lines.length;) {
    const line = lines[i];
    // A block of code is not text of the specification: not a heading, not a rule, not a point.
    const fence = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      const closes = (l) => { const m = /^\s*(`{3,}|~{3,})\s*$/.exec(l); return m !== null && m[1][0] === fence[1][0] && m[1].length >= fence[1].length; };
      let end = i + 1;
      while (end < lines.length && !closes(lines[end])) end += 1;
      if (end === lines.length) { problems.push(`${file}:${i + 1}: a block of code is not closed: what is below it is not read`); break; }
      i = end + 1; continue;
    }
    if (/^\s*<!--.*-->\s*$/.test(line)) { i += 1; continue; }
    const title = /^(#{1,6}) (.*)$/.exec(line);
    if (title) {
      const level = title[1].length;
      if (level >= 2) seenSection = true;
      inTable = false;
      // A heading is where a point is, never the point: a mark in it would be lost.
      MARK_LIKE.lastIndex = 0;
      if (!above.some((h) => h.text === 'History') && title[2].trim() !== 'History' && MARK_LIKE.test(codeAsSpaces(title[2]))) problems.push(`${file}:${i + 1}: a mark in a heading is not read: put it in the text below the heading`);
      MARK_LIKE.lastIndex = 0;
      above = [...above.filter((h) => h.level < level), { level, text: title[2].trim() }];
      i += 1; continue;
    }
    if (line.trim() === '') { inTable = false; i += 1; continue; }
    // One unit of text: a row of a table (also a quoted or an indented one), an item of a list, or a paragraph.
    // `pieces`: where each line of the unit starts in it, so a mark has its own line.
    const quoted = /^\s*>/.test(line);
    const bare = (l) => l.replace(/^\s*>\s?/, '');
    const isRow = (l) => bare(l).trimStart().startsWith('|');
    const isItem = (l) => /^\s*(?:[-*+]|\d+[.)])\s+/.test(bare(l));
    const pieces = [];
    let unit;
    if (isRow(line)) { unit = bare(line).trim(); pieces.push({ at: 0, line: i + 1 }); i += 1; } else {
      const held = [];
      do {
        const piece = bare(lines[i]).trim().replace(held.length === 0 ? /^(?:[-*+]|\d+[.)])\s+/ : /^$/, '');
        pieces.push({ at: held.join(' ').length + (held.length > 0 ? 1 : 0), line: i + 1 });
        held.push(piece); i += 1;
      } while (i < lines.length && lines[i].trim() !== '' && !isRow(lines[i]) && !isItem(lines[i]) && !/^#{1,6} /.test(lines[i]) && !/^\s*(`{3,}|~{3,})/.test(lines[i]));
      unit = held.join(' ');
    }
    const lineOf = (index) => pieces.filter((piece) => piece.at <= index).pop().line;
    const at = pieces[0].line;
    const heading = above.length > 0 ? above[above.length - 1].text : part;
    if (above.some((h) => h.text === 'History')) continue;
    // The note that opens a Part (before its first clause) is not text of the specification.
    if (quoted && !seenSection) continue;
    // The cells of a row, each with its place in the row. A pipe in code, and `\|`, are not the end of a cell.
    let cells = null;
    if (unit.startsWith('|')) {
      const plain = codeAsSpaces(unit).replace(/\\\|/g, '  ');
      const bars = [...plain.matchAll(/\|/g)].map((m) => m.index);
      // A row with no closing pipe: the end of the line ends its last cell.
      if (plain.slice(bars[bars.length - 1] + 1).trim() !== '') bars.push(unit.length);
      cells = bars.slice(0, -1).map((bar, n) => ({ from: bar + 1, to: bars[n + 1] })).map((c) => ({ ...c, text: unit.slice(c.from, c.to) }));
    }
    const isHead = cells !== null && !inTable;
    if (cells === null) inTable = false;
    else { if (isHead) tableHead = cells.map((c) => c.text.trim()); inTable = true; }
    const idCell = cells === null ? undefined : cells.find((c) => RULE_ID.test(c.text.trim()));
    const rule = idCell === undefined ? null : RULE_ID.exec(idCell.text.trim())[1];
    if (rule !== null) {
      const body = cells.filter((c) => c !== idCell).map((c) => c.text.trim());
      const whole = above.some((h) => DRAFT_HEADING.test(h.text)) || body.some((c) => DRAFT_FIRST.test(c));
      if (whole) drafts.add(rule);
      else if (body.some((c) => DRAFT_WORDS.test(c))) mixed.add(rule);
      else if (body.some((c) => DRAFT_NEAR.test(c))) problems.push(`${file}:${at}: ${rule} holds "version 1" close to "draft" in a spelling that this maker does not know: is the rule a draft?`);
    }
    const seen = codeAsSpaces(unit);
    for (const found of seen.matchAll(MARK_LIKE)) {
      if (found[0] === '[open: kind]') continue;
      MARK.lastIndex = 0;
      const mark = MARK.exec(found[0]);
      if (mark === null || mark[0] !== found[0]) {
        problems.push(`${file}:${lineOf(found.index)}: ${found[0]} is not the mark of an open point: it is [open: design], [open: waits], [open: build] or [open: country]`);
        continue;
      }
      const kind = mark[1];
      const holder = cells === null ? { from: 0, to: unit.length, text: unit } : cells.find((c) => found.index >= c.from && found.index < c.to);
      const from = found.index - holder.from;
      const told = textOf(holder.text, from, from + found[0].length);
      let words = told.words;
      // A row that is no rule: the cells before the mark's cell say what the row is about (a State, a level, a type);
      // a cell that holds the mark alone also names its column.
      let subject = [];
      if (cells !== null && rule === null) {
        subject = cells.filter((c) => c.to <= holder.from).map((c) => clip(c.text.trim(), 80)).filter((c) => c !== '' && c !== '-');
        const column = tableHead === null ? undefined : tableHead[cells.indexOf(holder)];
        if (told.after.replace(/[\s*]/g, '') === '' && told.lead.replace(/[\s*]/g, '') === '' && column !== undefined && column !== '' && !isHead) subject.push(column);
        if (subject.length > 0) words = `${subject.join(' / ')}: ${words}`;
      }
      if (words.replace(/\*\*\[open: [a-z]+\]\*\*:?/, '').trim() === '') { problems.push(`${file}:${lineOf(found.index)}: ${found[0]} stands alone: no words say what is open`); continue; }
      if ((words.match(/\[open: [a-z]+\]/g) ?? []).length !== 1) { problems.push(`${file}:${lineOf(found.index)}: two marks stand in one sentence: the maker cannot tell their words apart. Give each its own sentence, or put one in brackets`); continue; }
      const clause = /^(?:Annex )?[0-9A-Z]+(?:\.[0-9]+)*\b/.exec(heading);
      const whereKey = rule ?? (clause ? clause[0].replace(/\s+/g, '-') : heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''));
      // A cell that holds the mark alone has no words for the key: the cells before it have.
      const slug = slugOf(told.after, told.lead) || slugOf(subject.join(' '), '') || 'point';
      const more = slugOf(told.after, told.lead, 10) || slug;
      points.push({ file, line: lineOf(found.index), part, where: rule === null ? heading : `rule ${rule}`, kind, words, own: told.own, key: `${fileKey}/${whereKey}/${slug}`, longKey: `${fileKey}/${whereKey}/${more}` });
    }
  }
  for (const rule of drafts) mixed.delete(rule);
  // Two points with one key: each takes more of its words; two that are still the same get `#2` by their order.
  // A key starts with its file, so the keys of one file are made its own here.
  const times = points.reduce((count, point) => count.set(point.key, (count.get(point.key) ?? 0) + 1), new Map());
  const seenKeys = new Map();
  for (const point of points) {
    if (times.get(point.key) > 1) point.key = point.longKey;
    delete point.longKey;
    const n = (seenKeys.get(point.key) ?? 0) + 1;
    seenKeys.set(point.key, n);
    if (n > 1) point.key = `${point.key}#${n}`;
  }
  return { part, points, drafts: [...drafts], mixed: [...mixed], problems };
}

/**
 * What each kind means, as Part 0 says it: { design: '...', ... }, and what is wrong with its table. The table is the
 * first one whose head is "| Kind | What it means |"; its rows are "| `kind` | what it means |".
 */
export function readKinds(text) {
  const meanings = {}; const problems = [];
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const history = lines.findIndex((line) => /^#{1,6} History\s*$/.test(line));
  const first = lines.findIndex((line) => /^\|\s*Kind\s*\|\s*What it means\s*\|\s*$/.test(line));
  const head = history >= 0 && first > history ? -1 : first;
  for (let i = head + 1; head >= 0 && i < lines.length && lines[i].startsWith('|'); i += 1) {
    const row = /^\| `([a-z]+)` \| (.+?) \|\s*$/.exec(lines[i]);
    if (row === null) continue;
    if (Object.hasOwn(KIND_TITLES, row[1])) meanings[row[1]] = row[2].trim();
    else problems.push(`${KINDS_FILE}: its table of the kinds names \`${row[1]}\`, which is none of the four`);
  }
  if (head < 0) problems.push(`${KINDS_FILE} has no table with the head "| Kind | What it means |"`);
  else for (const kind of Object.keys(KIND_TITLES)) if (!Object.hasOwn(meanings, kind)) problems.push(`${KINDS_FILE}: its table of the kinds has no row for \`${kind}\``);
  return { meanings, problems };
}

/**
 * The open points and the draft rules of the whole text. `problems`: each mark that is not in its form, and what is
 * wrong with Part 0's table of the kinds; an empty list when the text is right.
 */
export function openPointsOf(dir = SPEC_DIR) {
  const points = []; const drafts = []; const mixed = []; const problems = [];
  const read = (file) => fs.readFileSync(path.join(dir, file), 'utf8');
  for (const file of specFiles(dir)) {
    const part = readPart(file, read(file));
    points.push(...part.points); problems.push(...part.problems);
    if (part.drafts.length > 0) drafts.push({ file, part: part.part, rules: part.drafts });
    if (part.mixed.length > 0) mixed.push({ file, part: part.part, rules: part.mixed });
  }
  const kinds = fs.existsSync(path.join(dir, KINDS_FILE)) ? readKinds(read(KINDS_FILE)) : { meanings: {}, problems: [`${KINDS_FILE} is not there: it names the kinds`] };
  problems.push(...kinds.problems);
  return { points, drafts, mixed, meanings: kinds.meanings, problems };
}

/**
 * The issues that the file beside this maker names, held to the points: { repository, issues: { <key>: <number> } }
 * and `problems`, one for each entry that names no design question, or whose words the point does not hold.
 */
export function readIssues(points, file = ISSUES_FILE) {
  const name = path.basename(file);
  let data;
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return { repository: '', issues: {}, problems: [`${name} is not there, or is no JSON`] }; }
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (!isObject(data) || typeof data.repository !== 'string' || !/^https:\/\/github\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/.test(data.repository) || !isObject(data.issues)) {
    return { repository: '', issues: {}, problems: [`${name} is { "repository": "https://github.com/<owner>/<name>", "issues": { ... } }`] };
  }
  const issues = {}; const problems = [];
  for (const [key, entry] of Object.entries(data.issues)) {
    const point = points.find((p) => p.key === key && p.kind === 'design');
    const formed = isObject(entry) && Number.isSafeInteger(entry.issue) && entry.issue > 0 && typeof entry.words === 'string' && entry.words.length >= 12;
    if (!formed) problems.push(`${name}: the entry of ${key} is { "issue": <number>, "words": "<at least 12 characters of the point>" }`);
    else if (point === undefined) problems.push(`${name}: ${key} is no design question of the text`);
    else if (!point.own.includes(entry.words)) problems.push(`${name}: the point of ${key} does not hold the words "${entry.words}": is issue ${entry.issue} still its issue?`);
    else issues[key] = entry.issue;
  }
  return { repository: data.repository, issues, problems };
}

/** A pipe in a cell of the page is escaped, once: text of a Part's own table has it escaped already. */
const cell = (text) => text.replace(/(?<!\\)\|/g, '\\|');
const count = (parts) => parts.reduce((sum, part) => sum + part.rules.length, 0);

/** The page, as text. It holds no date: the same Parts give the same page. */
export function pageOf({ points, drafts, mixed, meanings }, { repository, issues }) {
  const of = (kind) => points.filter((point) => point.kind === kind);
  const out = [
    '# OBT: the open points',
    '',
    '> This page is made from the text of the specification by `site/build/make-open-points.mjs`. Do not change it by',
    '> hand: change the Part, then make the page again. Each row holds words of the Part itself, with the mark in them.',
    '',
    `The text marks each point that is still open with **[open: kind]** (Part 0). This page lists the ${points.length} points`,
    'by their kind. Then it lists the rules that hold a draft of version 1.',
    '',
    '| Kind | What it means | Points |',
    '| --- | --- | --- |',
    ...Object.keys(KIND_TITLES).map((kind) => `| \`${kind}\` | ${cell(meanings[kind])} | ${of(kind).length} |`),
    '',
    'A design question gets an issue in the public repository, for comments (Part 9).',
  ];
  for (const [kind, title] of Object.entries(KIND_TITLES)) {
    const rows = of(kind);
    const withIssue = kind === 'design';
    out.push('', `## ${title} (${rows.length})`, '',
      `| Part | Where | The text |${withIssue ? ' Issue |' : ''}`,
      `| --- | --- | --- |${withIssue ? ' --- |' : ''}`,
      ...rows.map((point) => {
        const number = issues[point.key];
        const issue = !withIssue ? '' : ` ${number === undefined ? 'Not open yet' : `[#${number}](${repository}/issues/${number})`} |`;
        return `| ${cell(point.part)} | ${cell(point.where)} | ${cell(point.words)} |${issue}`;
      }));
  }
  const list = (parts) => parts.map((part) => `- ${part.part} (${part.rules.length}): ${part.rules.join(', ')}`);
  out.push('', `## The rules of version 1 that are a draft (${count(drafts)})`, '',
    'The whole rule is a draft of version 1. It can still change.', '', ...list(drafts),
    '', `## The rules of version 0 that hold a draft of version 1 (${count(mixed)})`, '',
    'The rule is a rule of version 0. Some words in it are a draft of version 1: only those words can still change.', '', ...list(mixed), '');
  return out.join('\n');
}

/**
 * The command. `args`: the words after the file's name. It answers the exit code: 0, or 1 when the text has a
 * problem, an issue names no point, or (`--check`) the page is not what the Parts give. `--spec <dir>` and
 * `--issues <file>` name another folder of the specification and another issues file.
 */
export function run(args, say = console.log, complain = console.error) {
  const given = { check: false, spec: SPEC_DIR, issues: ISSUES_FILE };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--check') given.check = true;
    else if ((args[i] === '--spec' || args[i] === '--issues') && typeof args[i + 1] === 'string' && args[i + 1] !== '' && !args[i + 1].startsWith('--')) { given[args[i].slice(2)] = path.resolve(args[i + 1]); i += 1; }
    else { complain(`not a word of this command: ${args[i]}. It takes --check, --spec <folder> and --issues <file>`); return 1; }
  }
  if (!fs.existsSync(given.spec) || !fs.statSync(given.spec).isDirectory()) { complain(`no folder of the specification: ${given.spec}`); return 1; }
  const read = openPointsOf(given.spec);
  const issues = readIssues(read.points, given.issues);
  const problems = [...read.problems, ...issues.problems];
  if (problems.length > 0) { complain(problems.join('\n')); return 1; }
  const page = pageOf(read, issues);
  const target = path.join(given.spec, PAGE);
  const isFile = fs.existsSync(target) && fs.statSync(target).isFile();
  if (fs.existsSync(target) && !isFile) { complain(`${target} is no file`); return 1; }
  if (given.check) {
    if (!isFile || fs.readFileSync(target, 'utf8') !== page) { complain(`${PAGE} is not what the Parts give. Make it again: node site/build/make-open-points.mjs`); return 1; }
    say(`${PAGE} is what the Parts give: ${read.points.length} open points`);
    return 0;
  }
  fs.writeFileSync(target, page);
  say(`${read.points.length} open points; ${count(read.drafts)} draft rules of version 1; ${count(read.mixed)} rules of version 0 with a draft in them -> spec/${PAGE}`);
  return 0;
}

// Run as a command: the real paths are compared, so a start through a linked folder is seen too.
if (process.argv[1] !== undefined && fs.realpathSync(path.resolve(process.argv[1])) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  process.exitCode = run(process.argv.slice(2));
}
