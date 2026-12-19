// The issuer list's LoTEPolicy (Part 5 Table 1, PolicyOrLegalNotice) links a clause of an OBT Part on the site. The
// site gives each heading its id (`clause-<number>` for a clause: headingIdOf of the site's build, read here, not
// restated), so a link to `#12` lands at the top of the page. Each made issuer list (fixtures/issuer-list-*.jws) and
// the issuer test's own list (packages/obt-issuer-test/src/testList.mjs) link a heading that the Part has.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(HERE, '../fixtures');
/** A folder where it is: beside the packages (the public tree), or in a folder of `docs/` (this tree); '' if none. */
const besideThePackages = (folder: string, file: string): string => {
  const root = path.join(HERE, '../../..');
  const docs = path.join(root, 'docs');
  const under = fs.existsSync(docs) ? fs.readdirSync(docs).map((d) => path.join(docs, d, folder)) : [];
  return [path.join(root, folder), ...under].find((d) => fs.existsSync(path.join(d, file))) ?? '';
};
const SPEC = besideThePackages('spec', 'obt-part9-governance.md');
const SITE_BUILD = besideThePackages(path.join('site', 'build'), 'specMarkdown.ts');
/** The site's own rule for a heading's id. */
const { headingIdOf } = await import(pathToFileURL(path.join(SITE_BUILD, 'specMarkdown.ts')).href) as { headingIdOf: (text: string) => string };
const SITE = 'https://openbusinesstrust.eu/spec/part-';

/**
 * The ids of a Part's headings on the site: a heading's own `{#id}`, else headingIdOf of its text (a clause:
 * `clause-<number>`).
 */
const idsOf = (part: string): Set<string> => {
  const file = fs.readdirSync(SPEC).find((f) => f.startsWith(`obt-part${part}-`) && f.endsWith('.md'));
  if (file === undefined) return new Set();
  const text = fs.readFileSync(path.join(SPEC, file), 'utf8');
  return new Set([...text.matchAll(/^#{1,6} (.+)$/gm)].map((m) => {
    const explicit = /\s\{#([a-z0-9][a-z0-9.-]*)\}$/.exec(m[1]!);
    return explicit ? explicit[1]! : headingIdOf(m[1]!);
  }));
};
/** A link to a Part on the site with a fragment names the id of one of that Part's headings. */
const faultOf = (link: string): string | null => {
  const m = /^(\d+)#(.*)$/.exec(link.slice(SITE.length));
  if (m === null) return null;
  return idsOf(m[1]!).has(m[2]!) ? null : `Part ${m[1]} has no heading with the id ${m[2]}`;
};
/** The LoTEPolicy links of a made list; none for a vector whose payload is no JSON (a list broken on purpose). */
const policiesOf = (jws: string): string[] => {
  let payload;
  try { payload = JSON.parse(Buffer.from(jws.trim().split('.')[1] ?? '', 'base64url').toString('utf8')); } catch { return []; }
  const notices = payload?.LoTE?.ListAndSchemeInformation?.PolicyOrLegalNotice;
  return Array.isArray(notices) ? notices.map((n) => n?.LoTEPolicy?.uriValue).filter((u): u is string => typeof u === 'string') : [];
};

describe('🔴 the issuer list\'s LoTEPolicy links a clause that its Part has (Part 5 Table 1, PolicyOrLegalNotice)', () => {
  it('each made issuer list: a link to a Part on the site with a fragment names a clause of it as the site ids it', () => {
    const files = fs.readdirSync(FIXTURES).filter((f) => /^issuer-list-.*\.jws$/.test(f));
    expect(files.length).toBeGreaterThan(300);
    const links = files.flatMap((f) => policiesOf(fs.readFileSync(path.join(FIXTURES, f), 'utf8')).map((u) => [f, u] as const))
      .filter(([, u]) => u.startsWith(SITE) && u.includes('#'));
    expect(links.length).toBeGreaterThan(300);
    expect(links.map(([f, u]) => [f, u, faultOf(u)]).filter(([, , fault]) => fault !== null)).toEqual([]);
  });
  it('the issuer test\'s own list links the same clause', () => {
    const source = fs.readFileSync(path.join(HERE, '../../obt-issuer-test/src/testList.mjs'), 'utf8');
    const links = [...source.matchAll(/LoTEPolicy: uri\('([^']+)'\)/g)].map((m) => m[1]!);
    expect(links).toEqual([`${SITE}9#clause-12`]);
    expect(faultOf(links[0]!)).toBeNull();
  });
  it('the check itself: #12 and a clause that Part 9 does not have are faults; #clause-12 is none', () => {
    expect(SPEC, 'the Parts beside the packages').not.toBe('');
    expect(SITE_BUILD, 'the site\'s build beside the packages').not.toBe('');
    expect(headingIdOf('12 The OBT issuer list')).toBe('clause-12');
    expect(faultOf(`${SITE}9#12`)).toBe('Part 9 has no heading with the id 12');
    expect(faultOf(`${SITE}9#clause-99`)).toBe('Part 9 has no heading with the id clause-99');
    expect(faultOf(`${SITE}9#clause-12`)).toBeNull();
  });
});
