/**
 * The mandate is ODRL 2.2 for independent tools (OBT Part 2 clause 11.2), offline: every mandate the profile's own check
 * passes (the valid form vectors, the step vectors' mandates, the replay vectors' mandates and the example of Annex
 * C.10) reads as JSON-LD with no member dropped and no relative term, and an ODRL validator holds it valid with the
 * profile document loaded. The reverse: a mandate broken where ODRL itself is broken is refused by both. Nothing here
 * reaches the network: the loader serves two local copies and throws on any other address.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { documentLoader, LOCAL_DOCUMENTS, ODRL_DIR, readAsOdrl, validatorFor, VALIDATOR_SHAPES } from './mandateOdrl.mjs';
import { applyChanges, mandateBytesOf, type Change } from './mandateRunners.mjs';
import { checkMandate } from '../src/mandate.mjs';
import { checkMandateData } from '../rules/mandate-rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) => JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures', name), 'utf8'));
/** The profile document and the example of Part 2 Annex C.10, as the spec publishes them (copied beside the contexts). */
const PROFILE_TTL = fs.readFileSync(path.join(ODRL_DIR, 'mandate-profile-v0.ttl'), 'utf8');
const EXAMPLE = path.join(ODRL_DIR, 'example-mandate.json');
const validator = validatorFor(PROFILE_TTL);
const b64 = (s: string) => Buffer.from(s, 'base64url').toString('utf8');

const takes = async (m: unknown) => (await checkMandate(new TextEncoder().encode(JSON.stringify(m)), { rules: checkMandateData })).code === 'ok';

/** Every mandate the profile's check takes, by name (a replay case may hold a mandate that is broken on purpose). */
async function mandates(): Promise<Array<[string, Record<string, unknown>]>> {
  const out: Array<[string, Record<string, unknown>]> = [];
  const form = fixture('mandate-vectors.json');
  for (const v of form.vectors) {
    if (v.expect?.code !== 'ok') continue;
    out.push([`form: ${v.name}`, JSON.parse(Buffer.from(mandateBytesOf(v, form)).toString('utf8'))]);
  }
  const step = fixture('mandate-step-vectors.json');
  for (const [k, m] of Object.entries(step.mandates as Record<string, { base: string; changes: Change[] }>)) {
    out.push([`step: ${k}`, applyChanges(step.bases[m.base], m.changes) as Record<string, unknown>]);
  }
  const replay = fixture('mandate-replay-vectors.json');
  for (const [k, m] of Object.entries(replay.pieces.mandates as Record<string, unknown>)) {
    const parsed = JSON.parse(typeof m === 'string' ? b64(m) : JSON.stringify(m));
    if (await takes(parsed)) out.push([`replay: ${k}`, parsed]);
  }
  out.push(['Annex C.10', JSON.parse(fs.readFileSync(EXAMPLE, 'utf8'))]);
  return out;
}

describe('🔒 offline: no mandate check reaches the network', () => {
  it('the loader serves exactly the two local copies, and throws on any other address', async () => {
    expect(Object.keys(LOCAL_DOCUMENTS).sort()).toEqual(['http://www.w3.org/ns/odrl.jsonld', 'https://openbusinesstrust.eu/ns/mandate/v0.jsonld']);
    await expect(documentLoader('https://www.w3.org/ns/odrl.jsonld')).rejects.toThrow(/offline/);
    await expect(documentLoader('https://example.org/any.jsonld')).rejects.toThrow(/offline/);
    const ctx = await documentLoader('http://www.w3.org/ns/odrl.jsonld');
    expect(ctx.document['@context']).toBeTypeOf('object');
  });
  it('the shapes are the validator\'s own, and the ODRL context is the one W3C serves', () => {
    expect(fs.readFileSync(path.join(ODRL_DIR, 'odrl-shapes.ttl'), 'utf8')).toBe(VALIDATOR_SHAPES);
    // The ODRL context, as W3C serves it (saved with its licence and sha256 beside the shapes).
    expect(createHash('sha256').update(fs.readFileSync(path.join(ODRL_DIR, 'odrl.jsonld'))).digest('hex'))
      .toBe('bb55ab32bc6041c6ef723cbce89510128a4dfb9bec6024777240791b112c8b6c');
  });
});

const all = await mandates();

describe('🔒 the fixture README states each file truly', () => {
  const rows = fs.readFileSync(path.join(ODRL_DIR, 'README.md'), 'utf8').split('\n').filter((l) => /^\| `[^`]+` \|/.test(l));
  it('names every file of the folder but itself, once', () => {
    const named = rows.map((l) => l.split('`')[1]).sort();
    expect(named).toEqual(fs.readdirSync(ODRL_DIR).filter((f) => f !== 'README.md').sort());
  });
  it.each(rows.map((l) => [l.split('`')[1], l]))('%s: its bytes and its SHA-256', (file, line) => {
    const bytes = fs.readFileSync(path.join(ODRL_DIR, file));
    const cells = line.split('|').map((c) => c.trim());
    expect(cells.at(-3)).toBe(String(bytes.length));
    expect(cells.at(-2)).toBe(`\`${createHash('sha256').update(bytes).digest('hex')}\``);
  });
});

describe('🔒 OBT-PMT-11.2: every mandate the profile takes is valid ODRL 2.2 for independent tools', () => {
  it('the set is large and holds the example', () => {
    expect(all.length).toBeGreaterThan(300);
    expect(all.some(([n]) => n === 'Annex C.10')).toBe(true);
  });
  it.each(all)('%s', async (_name, m) => {
    expect(await takes(m)).toBe(true);
    const r = await readAsOdrl(m, validator);
    expect(r.relative).toEqual([]);
    expect(r.results).toEqual([]);
    expect(r.valid).toBe(true);
  }, 60_000);
});

describe('🔒 the reverse: a mandate broken where ODRL is broken is refused by both', () => {
  const example = JSON.parse(fs.readFileSync(EXAMPLE, 'utf8')) as {
    uid: string; permission: Array<Record<string, unknown> & { constraint: Array<Record<string, unknown>> }>;
  };
  const broken: Array<[string, (m: typeof example) => void]> = [
    ['no permission and no prohibition', (m) => { delete (m as Partial<typeof example>).permission; }],
    ['a rule with no action', (m) => { delete m.permission[0].action; }],
    ['a constraint with no operator', (m) => { delete m.permission[1].constraint[0].operator; }],
    ['a constraint with no right operand', (m) => { delete m.permission[1].constraint[0].rightOperand; }],
    ['two right operands where one is allowed', (m) => { m.permission[1].constraint[1].rightOperand = ['EUR', 'USD']; }],
    ['an operator that is no ODRL operator', (m) => { m.permission[1].constraint[0].operator = 'between'; }],
  ];
  it.each(broken)('%s', async (_name, change) => {
    const m = structuredClone(example);
    change(m);
    expect((await checkMandate(new TextEncoder().encode(JSON.stringify(m)), { rules: checkMandateData })).ok).toBe(false);
    let refusedByOdrl: boolean;
    try { refusedByOdrl = !(await readAsOdrl(m, validator)).valid; } catch { refusedByOdrl = true; }
    expect(refusedByOdrl).toBe(true);
  }, 60_000);
});
