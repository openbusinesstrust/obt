/**
 * The VAT test sets as pages (openbusinesstrust.eu/tests/): one page per pack of `packages/obt-vat-conformance`, each
 * case with its tax point, its facts, the expected decision, the law it rests on and the law's own words; and a start
 * page with every pack and the tested engines. Markdown only: specSite.ts renders it as it renders a part of the spec,
 * and serves each pack's JSON beside its page.
 *
 * Every member of a case is shown. A pack or case member that packs.ts does not know is refused, so a new member of the
 * pack format can never go missing from a page unseen.
 *
 * `packs/` holds one file per pack, the version that is read; `packs/archive/` holds the earlier versions, as they were
 * published (the package's rule). A page shows the version that is read and links each earlier version's JSON, served
 * at /tests/archive/<file>, so a report that names an earlier version can still be checked.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ARCHIVE_DIR, packsOf, type Pack } from './packs.js';
import { annexSlugOf, countryOf } from './countries.js';
import { load, WORDS_FILE } from './tree.js';

const PACKAGE_DIR = 'packages/obt-vat-conformance';

export interface TestPackPage {
  /** The page's address under /tests/: the pack's name. */
  slug: string;
  /** What a person calls the set: its country's name, or its own (packNameOf). */
  name: string;
  /** The pack's JSON, served at /tests/<file>. */
  file: string;
  json: Buffer;
  title: string;
  md: string;
  cases: Array<{ id: string; title: string }>;
  /** The earlier versions of the pack, served at /tests/archive/<file>, oldest first. */
  earlier: Array<{ file: string; json: Buffer; version: string; cases: number }>;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** `2026-12-01` → `1 December 2026` (day first). */
export function dayOf(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`not a date: ${iso}`);
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

const code = (s: string): string => `\`${s.replace(/`/g, "'")}\``;
const oneLine = (s: string): string => s.replace(/\s+/g, ' ').trim();
/** Free text of a pack on one line, every Markdown sign as a literal (a law's footnote mark `**` stays two stars). */
const text = (s: string): string => oneLine(s).replace(/([\\`*_[\]|])/g, '\\$1');

/** Each leaf of an object, by its dotted path: `seller.country` = `PT`. A list or `null` is one leaf, as JSON. */
function membersOf(o: Record<string, unknown>): string {
  const out: string[] = [];
  const walk = (v: unknown, at: string): void => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [k, w] of Object.entries(v as Record<string, unknown>)) walk(w, at ? `${at}.${k}` : k);
    } else out.push(`${code(at)} = ${code(typeof v === 'string' ? v : JSON.stringify(v))}`);
  };
  walk(o, '');
  return out.join('; ');
}

/** The archived versions, by pack name, oldest first. An archived pack with no pack that is read is refused. */
function archiveOf(root: string, names: ReadonlySet<string>): Map<string, TestPackPage['earlier']> {
  const dir = path.join(root, ARCHIVE_DIR);
  const out = new Map<string, TestPackPage['earlier']>();
  if (!fs.existsSync(dir)) return out;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const json = fs.readFileSync(path.join(dir, file));
    const pack = JSON.parse(json.toString('utf8')) as Pack;
    if (!names.has(pack.pack)) throw new Error(`${ARCHIVE_DIR}/${file} is a version of the pack ${pack.pack}, which packs/ does not hold`);
    const list = out.get(pack.pack) ?? [];
    list.push({ file, json, version: pack.version, cases: pack.cases.length });
    out.set(pack.pack, list);
  }
  for (const list of out.values()) list.sort((a, b) => a.version.localeCompare(b.version, 'en', { numeric: true }));
  return out;
}

const { RECEIPT_PAGE_WORDS, testSetName } = await load<{
  RECEIPT_PAGE_WORDS: { en: { engine: { pack: Readonly<Record<string, string>> } } };
  testSetName: (own: Readonly<Record<string, string>>, id: string, locale: string) => string;
}>(WORDS_FILE);
/**
 * What a person calls a set: the name of its country (countries.ts), or the name a receipt and the list of the tested
 * engines show for it (`testSetName`): its own, or its country's, also before that country has an annex. A set with no
 * name stops the build: a reader would see a code.
 */
export function packNameOf(pack: string): string {
  const name = countryOf(pack)?.names.en ?? testSetName(RECEIPT_PAGE_WORDS.en.engine.pack, pack, 'en-GB');
  // Its code, as it is or as the browser's list of countries writes one it does not know ("EL").
  if (name === pack || name === pack.toUpperCase()) throw new Error(`the VAT test set ${pack} has no name: give it one in packages/receipt-rules/src/receiptPageWords.ts (engine.pack), in each language`);
  return name;
}

/** One page per pack, in Markdown, with an anchor on every case id. */
export function testPackPages(root: string, origin: string, repository: string): TestPackPage[] {
  const packs = packsOf(root);
  const archive = archiveOf(root, new Set(packs.map((p) => p.pack.pack)));
  return packs.map(({ file, json, pack }) => {
    const slug = pack.pack;
    const earlier = archive.get(slug) ?? [];
    const country = countryOf(slug);
    const lines: string[] = [
      `# VAT test set: ${pack.pack}, version ${pack.version}`,
      '',
      `${text(pack.title)}. ${pack.cases.length} cases; the law as read on ${dayOf(pack.law_read_on)}.`,
      '',
      'The expected answers come from the law, or from the European Commission\'s own worked examples of it, never from an engine\'s output: each case names what it rests on and quotes its words. An engine gets the facts and the tax point only.',
      '',
      `- The set as data: [${code(file)}](${origin}/tests/${file})`,
      ...(earlier.length ? [`- Earlier versions: ${earlier.map((e) => `[${code(e.file)}](${origin}/tests/archive/${e.file}) (${e.cases} case${e.cases === 1 ? '' : 's'})`).join(', ')}`] : []),
      `- Run it on your engine: [${code(PACKAGE_DIR)}](${repository}/tree/main/${PACKAGE_DIR}) (its README: the adapter, the fact words, how exact a citation must be)`,
      ...(country ? [`- The country's annex: [${country.names.en}](${origin}/spec/${annexSlugOf(country)})`] : []),
      `- [Every test set](${origin}/tests/)`,
      '',
    ];
    for (const c of pack.cases) {
      lines.push(`## ${c.id}: ${text(c.title)} {#${c.id}}`, '');
      lines.push(`- **Tax point:** ${dayOf(c.date)}`);
      lines.push(`- **Facts:** ${membersOf(c.facts)}`);
      lines.push(`- **Expected:** ${membersOf(c.expect)}`);
      lines.push(`- **Rests on:** ${text(c.rests_on)}`, '');
      for (const s of c.sources ?? []) lines.push(`> "${text(s.quote)}"`, `> ${code(s.ref)}`, '');
    }
    return { slug, name: packNameOf(slug), file, json, title: `VAT test set: ${pack.pack}`, md: lines.join('\n'), cases: pack.cases.map((c) => ({ id: c.id, title: oneLine(c.title) })), earlier };
  });
}

/** The sets' lines of `llms.txt`, one for each set: its name, its Markdown and what it tests. */
export const testsLlmsLines = (root: string, origin: string): string => packsOf(root)
  .map(({ pack }) => `- [${packNameOf(pack.pack)}](${origin}/tests/${pack.pack}.md): ${oneLine(pack.title)}`).join('\n');

/** One tested engine as the checked list gives it (obtSite.ts `checkedEngineListing`, OBT-CHK-7.4-01). */
export interface TestedEngine {
  engine: { id: string; version: string };
  level: number;
  company: string;
  run_at: string;
  packs: ReadonlyArray<{ pack: string; version: string; cases: number; passed: number; current?: boolean }>;
}

/**
 * The start page: every pack, how to run them, and the tested engines. `engines` is the CHECKED list of
 * `site/implementations.json` (never the file read as it is): each pack with its version, and an entry on an earlier
 * version of a pack says so (OBT-CHK-7.4-01).
 */
export function testsIndexMd(root: string, origin: string, repository: string, engines: readonly TestedEngine[]): string {
  const packs = packsOf(root);
  const total = packs.reduce((n, p) => n + p.pack.cases.length, 0);
  return [
    '# VAT test sets',
    '',
    `Public test sets for VAT engines: ${packs.length} sets, ${total} cases. Each case cites the law it comes from and quotes its words. A company runs them on its engine and signs the report; the checker on the OBT page shows whether a receipt's engine version is on the list, and at which level; at Level 1 a listing is the maker's own word ([Part 6](${origin}/spec/part-6)).`,
    '',
    '| Set | What it tests | Version | Cases | The law as read on |',
    '| --- | --- | --- | --- | --- |',
    ...packs.map(({ pack }) => `| [${packNameOf(pack.pack)}](${origin}/tests/${pack.pack}) | ${text(pack.title)} | ${pack.version} | ${pack.cases.length} | ${dayOf(pack.law_read_on)} |`),
    '',
    '## Run them',
    '',
    `The runner and the sets are the package [${code(PACKAGE_DIR)}](${repository}/tree/main/${PACKAGE_DIR}): an engine's developer writes one adapter, and the runner asks it every case. A report gives two counts per set: the decisions that are right, and those right with every citation at the law's own rule.`,
    '',
    '## Tested engines',
    '',
    ...(engines.length
      ? engines.map((e) => `- ${code(e.engine.id)} ${e.engine.version}: level ${e.level}, ${e.company}, run ${e.run_at.slice(0, 10)}: ${e.packs
        .map((p) => `${p.pack} ${p.version}, ${p.passed} of ${p.cases} passed${p.current === false ? ' (an earlier version of the set)' : ''}`).join('; ')}`)
      : ['No engine is listed yet. A pull request lists an engine version with its signed report (`site/implementations.json`).']),
    '',
  ].join('\n');
}
