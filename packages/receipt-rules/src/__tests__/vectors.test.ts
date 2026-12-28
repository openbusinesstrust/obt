/**
 * The receipt rules against the specification's own files: the claim vectors (`spec/receipt-v0/vectors.json`, made
 * from the spec's cases) and the data the rules read, which are copies of the spec's. A checker in another language
 * proves itself on the same vectors.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkReceiptClaims } from '../receiptCheck.js';
import { checkKeyClaims, keySchemaValidator, KEY_COMPANY_FORM_FROM_REGISTER, KEY_FACT_PROFILES, KEY_NATIONAL_SOURCES, KEY_REGISTER_NUMBER_IS_TAX_ID, KEY_SOURCE_KINDS } from '../keyCheck.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');

/** The spec's `receipt-v0` folder: the first `spec/receipt-v0` with a vectors file, at most three folders down from the repository root. */
function specReceiptDir(): string {
  let level = [ROOT];
  for (let depth = 0; depth < 3; depth += 1) {
    for (const dir of level) {
      const candidate = path.join(dir, 'spec', 'receipt-v0');
      if (fs.existsSync(path.join(candidate, 'vectors.json'))) return candidate;
    }
    level = level.flatMap((dir) => fs.readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
      .map((e) => path.join(dir, e.name)));
  }
  throw new Error('no spec/receipt-v0/vectors.json under the repository');
}

const SPEC = specReceiptDir();
interface Vector { name: string; refused_by?: string; rule?: string; claims: Record<string, unknown> }
const vectors = JSON.parse(fs.readFileSync(path.join(SPEC, 'vectors.json'), 'utf8')) as { format: string; valid: Vector[]; invalid: Vector[] };
/** A failure's rule: the name before its first ":" ("OBT-RCP-5.2-05: exp ...", "schema: /decisions/0 ..."). */
const ruleOf = (failure: string) => failure.slice(0, failure.indexOf(':'));

describe('the receipt rules say what the spec\'s claim vectors say', () => {
  it('the vectors file is v0, with valid and broken claims', () => {
    expect(vectors.format).toBe('obt-receipt-claim-vectors/v0');
    expect(vectors.valid.length).toBeGreaterThan(5);
    expect(vectors.invalid.length).toBeGreaterThan(90);
  });
  it('every valid vector is accepted', () => {
    expect(vectors.valid.filter((v) => !checkReceiptClaims(v.claims).ok).map((v) => v.name)).toEqual([]);
  });
  it('every broken vector is refused, with its rule among the reasons', () => {
    const wrong = vectors.invalid.filter((v) => {
      const r = checkReceiptClaims(v.claims);
      return r.ok || !r.failures.map(ruleOf).includes(v.refused_by ?? '');
    }).map((v) => v.name);
    expect(wrong).toEqual([]);
  });
});

describe('the data the rules read are the spec\'s files, byte for byte', () => {
  // Every country's annex, as the two folders hold them: a new country's copy is held too.
  const annexesIn = (dir: string): string[] => fs.readdirSync(dir).filter((f) => /^[a-z]{2}-annex-v0\.json$/.test(f)).sort();
  it('the package has each annex of the specification, and no other', () => {
    expect(annexesIn(path.join(HERE, '../data'))).toEqual(annexesIn(SPEC));
    expect(annexesIn(SPEC).length).toBeGreaterThanOrEqual(4);
  });
  it.each(['receipt-v0.schema.json', ...annexesIn(SPEC), 'en16931-code-lists.json'])('%s', (file) => {
    expect(fs.readFileSync(path.join(HERE, '../data', file)).equals(fs.readFileSync(path.join(SPEC, file)))).toBe(true);
  });
});

describe('the copies of the other parts\' data are the spec\'s files, byte for byte', () => {
  it.each([
    ['signed-terms-v0', 'deal-step-v0.schema.json'],
    ['signed-terms-v0', 'en16931-units.json'],
    ['signed-terms-v0', 'part-note-v0.schema.json'],
    ['signed-terms-v0', 'parts-file-v0.schema.json'],
    ['agent-permit-v0', 'permit-v0.schema.json'],
  ])('%s/%s', (dir, file) => {
    expect(fs.readFileSync(path.join(HERE, '../data', file)).equals(fs.readFileSync(path.join(SPEC, '..', dir, file)))).toBe(true);
  });
});

describe('the Business Key rules say what the spec\'s key vectors say (Part 1)', () => {
  const KEY_SPEC = path.join(SPEC, '../business-key-v0');
  const keys = JSON.parse(fs.readFileSync(path.join(KEY_SPEC, 'vectors.json'), 'utf8')) as {
    format: string; valid: Vector[]; invalid: Vector[]; issued_valid: Vector[]; issued_invalid: Vector[];
  };
  it('the vectors file is v0, with valid and broken claims', () => {
    expect(keys.format).toBe('obt-key-claim-vectors/v0');
    expect(keys.valid.length).toBeGreaterThanOrEqual(13);
    expect(keys.invalid.length).toBeGreaterThanOrEqual(92);
    expect(keys.issued_invalid.length).toBeGreaterThanOrEqual(3);
  });
  it('every valid vector is accepted', () => {
    expect(keys.valid.filter((v) => !checkKeyClaims(v.claims).ok).map((v) => v.name)).toEqual([]);
  });
  it('every broken vector is refused by its one rule, and by no other (OBT-CHK-6.5-02)', () => {
    // A copy the schema refuses may also fail its own rule in the check (a source the spec does not list is both the
    // schema's and 5.5-04's), never another; any other copy fails its refused_by alone.
    const wrong = keys.invalid.filter((v) => {
      const r = checkKeyClaims(v.claims);
      const rules = new Set(r.failures.map(ruleOf));
      if (r.ok || !rules.has(v.refused_by ?? '')) return true;
      if (v.refused_by === 'schema') return [...rules].some((x) => x !== 'schema' && x !== v.rule);
      return rules.size !== 1;
    }).map((v) => v.name);
    expect(wrong).toEqual([]);
  });
  it('a copy the schema refuses is refused at one member (the same member of each checked entry counts once)', () => {
    const validate = keySchemaValidator();
    // A level case (Part 0 clause 9.1) breaks the two levels themselves, not one member: the schema names each level.
    const wrong = keys.invalid.filter((v) => v.refused_by === 'schema' && !v.name.includes('Part 0 clause 9.1')).filter((v) => {
      validate(v.claims);
      return new Set((validate.errors ?? []).map((e) => e.instancePath.replace(/^\/obt\/checked\/[^/]+\//, '/obt/checked/*/'))).size !== 1;
    }).map((v) => v.name);
    expect(wrong).toEqual([]);
  });
  it('the issuer\'s own check: the example passes it, each issued copy is valid as shown and refused as issued by its one rule', () => {
    expect(keys.issued_valid.filter((v) => !checkKeyClaims(v.claims, { issued: true }).ok).map((v) => v.name)).toEqual([]);
    const wrong = keys.issued_invalid.filter((v) => {
      const issued = new Set(checkKeyClaims(v.claims, { issued: true }).failures.map(ruleOf));
      return !checkKeyClaims(v.claims).ok || issued.size !== 1 || !issued.has(v.refused_by ?? '');
    }).map((v) => v.name);
    expect(wrong).toEqual([]);
  });
  it('every broken vector gives the first failure cases-expected.json names', () => {
    const expected = JSON.parse(fs.readFileSync(path.join(KEY_SPEC, 'cases-expected.json'), 'utf8')) as { first_failure: Record<string, string> };
    const wrong = [
      ...keys.invalid.filter((v) => checkKeyClaims(v.claims).failures[0] !== expected.first_failure[v.name]),
      ...keys.issued_invalid.filter((v) => checkKeyClaims(v.claims, { issued: true }).failures[0] !== expected.first_failure[v.name]),
    ].map((v) => v.name);
    expect(wrong).toEqual([]);
    expect(Object.keys(expected.first_failure).sort()).toEqual([...keys.invalid, ...keys.issued_invalid].map((v) => v.name).sort());
  });
  it('the issuer\'s own check of its full claims needs the members a holder may hide (OBT-KEY-5.3-03 to 5.3-05)', () => {
    // The claims as signed: the key's own members in `obt` (Part 1 OBT-KEY-5.1-06).
    const example = keys.valid[0].claims as { obt: { business: Record<string, unknown>; checked: Record<string, unknown> } };
    expect(checkKeyClaims(example, { issued: true })).toEqual({ ok: true, failures: [] });
    for (const [member, rule] of [['name', 'OBT-KEY-5.3-03'], ['tax_id', 'OBT-KEY-5.3-04']] as const) {
      const c = structuredClone(example);
      delete c.obt.business[member];
      delete c.obt.checked[`business.${member}`];
      expect(checkKeyClaims(c).ok).toBe(true);
      expect(checkKeyClaims(c, { issued: true }).failures.map(ruleOf)).toEqual([rule]);
    }
  });
  it('the issuer\'s own check reads a member only in its form too (OBT-KEY-5.1-05)', () => {
    const c = structuredClone(keys.valid[0].claims) as { obt: { business: Record<string, unknown>; facts: Record<string, unknown>; checked: Record<string, unknown> } };
    delete c.obt.business.vat_id;
    delete c.obt.checked['business.vat_id'];
    c.obt.facts.vat_number_valid = false;
    expect(checkKeyClaims(c, { issued: true }).failures.map(ruleOf)).toEqual(['schema']);
  });
  it('the fact profiles are Annex A.3\'s: freshness and evidence kinds, row by row', () => {
    const text = fs.readFileSync(path.join(SPEC, '../obt-part1-business-key.md'), 'utf8');
    const annex = text.slice(text.indexOf('### A.3 Fact profiles'), text.indexOf('## Annex B'));
    const rows = annex.split('\n').filter((l) => l.startsWith('| `'));
    const seen = new Set<string>();
    for (const row of rows) {
      const cells = row.split(' | ').map((c) => c.replace(/^\| |\|$/g, '').trim());
      const paths = [...cells[0].matchAll(/`([a-z_]+\.[a-z_]+)`/g)].map((m) => m[1]);
      const fresh = cells[2] === 'When the period closes' ? 'period_closed' : Number(/^(\d+) days?$/.exec(cells[2])?.[1]);
      const kinds = [...cells[5].matchAll(/`([a-z-]+)`/g)].map((m) => m[1]).sort();
      const sources = [...cells[1].matchAll(/`([A-Za-z_]+)`/g)].map((m) => m[1]).filter((x) => Object.hasOwn(KEY_SOURCE_KINDS, x)).sort();
      for (const p of paths) {
        const profile = KEY_FACT_PROFILES[p as keyof typeof KEY_FACT_PROFILES];
        expect(profile, p).toBeDefined();
        expect(profile.freshDays, p).toBe(fresh);
        expect([...profile.evidence].sort(), p).toEqual(kinds);
        expect([...profile.sources].sort(), p).toEqual(sources);
        expect(Boolean(profile.companyOnly), `${p}: "for a company"`).toBe(cells[1].includes('for a company'));
        expect(Boolean(profile.taxNumberRegister), `${p}: the register number is the tax number`).toBe(cells[1].includes('register number is the tax number'));
        seen.add(p);
      }
    }
    expect([...seen].sort()).toEqual(Object.keys(KEY_FACT_PROFILES).sort());
  });
  it('Annex A.2\'s sources and their evidence kinds are the check\'s', () => {
    const text = fs.readFileSync(path.join(SPEC, '../obt-part1-business-key.md'), 'utf8');
    const table = text.slice(text.indexOf('The evidence kinds each source gives'), text.indexOf('### A.3'));
    const read: Record<string, string[]> = {};
    for (const row of table.split('\n').filter((l) => l.startsWith('| `'))) {
      const [sources, kinds] = row.replace(/^\| | \|$/g, '').split(' | ');
      for (const m of sources.matchAll(/`([A-Za-z_]+)`/g)) read[m[1]] = [...kinds.matchAll(/`([a-z-]+)`/g)].map((k) => k[1]).sort();
    }
    expect(read).toEqual(Object.fromEntries(Object.entries(KEY_SOURCE_KINDS).map(([k, v]) => [k, [...v].sort()])));
  });
  it('the national key sources, the register-number rule and the company-form rule are Part 7\'s (OBT-PT-6-01 to 6-03)', () => {
    const text = fs.readFileSync(path.join(SPEC, '../obt-part7-pt-annex.md'), 'utf8');
    const row = (id: string) => text.split('\n').find((l) => l.startsWith(`| ${id} |`)) ?? '';
    expect(KEY_NATIONAL_SOURCES).toEqual({ PT: ['PT-AT'] });
    expect(row('OBT-PT-6-01')).toContain('`PT-AT`');
    expect([...KEY_REGISTER_NUMBER_IS_TAX_ID]).toEqual(['PT']);
    expect(row('OBT-PT-6-02')).toContain('`business.tax_id`');
    expect([...KEY_COMPANY_FORM_FROM_REGISTER]).toEqual(['PT']);
    expect(row('OBT-PT-6-03')).toContain('`company` only from the company\'s register (BRIS)');
  });
  it('the type metadata is what its script writes, and the example key pins it (vct#integrity)', async () => {
    const gen = await import(path.join(KEY_SPEC, 'type-metadata.mjs')) as { fileText: string; sri: (b: Uint8Array) => string };
    expect(fs.readFileSync(path.join(KEY_SPEC, 'type-metadata.json'), 'utf8')).toBe(gen.fileText);
    const example = JSON.parse(fs.readFileSync(path.join(KEY_SPEC, 'example-claims.json'), 'utf8')) as Record<string, unknown>;
    expect(example['vct#integrity']).toBe(gen.sri(fs.readFileSync(path.join(KEY_SPEC, 'type-metadata.json'))));
  });
  it('the schema the key check reads is the spec\'s, byte for byte', () => {
    expect(fs.readFileSync(path.join(HERE, '../data/business-key-v0.schema.json')).equals(fs.readFileSync(path.join(KEY_SPEC, 'business-key-v0.schema.json')))).toBe(true);
  });
});
