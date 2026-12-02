/**
 * The signed-receipt vectors as data (fixtures/vectors.json; independent review of 2026-11-29, finding 2: "the vectors
 * as data"): each vector, read through test/vectorOptions.mjs, gives exactly the verdict, the completeness and the steps
 * the file says. Another checker runs the same file through its own options reader and compares the verdict and the
 * completeness.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { checkReceipt } from '../src/index.mjs';
import { checkReceiptClaims } from '../rules/receipt-rules.mjs';
import { readVectors, optionsOf, receiptOf, FIXTURES } from './vectorOptions.mjs';

interface Vector { name: string; receipt: string; expect: { verdict: string; complete: boolean; steps: Record<string, string> } }
const file = readVectors() as { format: string; defaults: Record<string, unknown>; vectors: Vector[] };

describe('🔴 the signed-receipt vectors say what the checker does', () => {
  it('the file is the v0 format, every vector named once, every file it names in the folder', () => {
    expect(file.format).toBe('obt-receipt-vectors/v0');
    const names = file.vectors.map((v) => v.name);
    expect(new Set(names).size).toBe(names.length);
    const named = new Set<string>();
    const add = (x: unknown) => { if (typeof x === 'string') named.add(x); else if (Array.isArray(x)) x.forEach(add); };
    for (const v of [file.defaults, ...file.vectors]) for (const [k, x] of Object.entries(v)) if (k !== 'name' && k !== 'now' && k !== 'expect' && k !== 'trust_anchor_issuers') add(x);
    expect([...named].filter((n) => !fs.existsSync(path.join(FIXTURES, n)))).toEqual([]);
  });
  it('the type metadata beside the vectors is the file the receipts\' vct#integrity names', () => {
    const [, body] = fs.readFileSync(path.join(FIXTURES, 'receipt-valid.sd-jwt'), 'utf8').split('~')[0]!.split('.');
    const payload = JSON.parse(Buffer.from(body!, 'base64url').toString('utf8')) as Record<string, unknown>;
    const integrity = `sha256-${createHash('sha256').update(fs.readFileSync(path.join(FIXTURES, 'type-metadata.json'))).digest('base64')}`;
    expect(payload['vct#integrity']).toBe(integrity);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const r = await checkReceipt(receiptOf(v), optionsOf(v, file.defaults, checkReceiptClaims));
    expect({ verdict: r.verdict, complete: r.complete, steps: Object.fromEntries(r.steps.filter((s) => s.ok !== true).map((s) => [s.id, s.code])) })
      .toEqual(v.expect);
  });
});
