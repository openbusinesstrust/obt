/**
 * DRAFT. The deal state (src/deal.mjs) on its vectors (fixtures/deal-vectors.json): whole deals as ONE business's record.
 * A step the business got goes recordFor -> checkStep -> applyStep; a step it sent goes applyStep (dealRunners.mjs).
 * Each expectation is written by hand in the generator of the vectors (not published).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as step from '../src/step.mjs';
import * as deal from '../src/deal.mjs';
import { runDealVector } from './dealRunners.mjs';
import type { DealVectorFile } from './dealRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/deal-vectors.json'), 'utf8')) as DealVectorFile;

describe('🔴 DRAFT, the deal state: each whole-deal vector reads as its maker wrote it', () => {
  it('each name once; each late code is the check of a step in a vector; a replay and a checked record are both there', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const checks = new Set(file.vectors.flatMap((v) => v.entries.map((e) => e.check ?? 'ok')));
    for (const code of deal.LATE_CODES) expect(checks, code).toContain(code);
    expect(file.vectors.some((v) => v.mode === 'replay')).toBe(true);
    expect(file.vectors.some((v) => v.mode === undefined)).toBe(true);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runDealVector(v, file, { ...step, ...deal })).toEqual([]);
  });
  // OBT-TRM-7-19: `refusal` is the caller's own part: what a refusal note that passed its check carries. Any other value
  // is the caller's error, never a state.
  it('a refusal that is no { code, at } of a refusal note, or that is for a step the business got, is the caller\'s error', async () => {
    const v = file.vectors.find((x) => x.entries.some((e) => e.refusal !== undefined))!;
    const sent = v.entries.findIndex((e) => e.refusal !== undefined);
    let state = deal.newDeal({ own: v.own });
    for (const e of v.entries.slice(0, sent)) { const r = await deal.applyStep(state, e.step, e.at, {}); if (r.ok) state = r.state; }
    const e = v.entries[sent]!;
    const good = e.refusal!;
    expect((await deal.applyStep(state, e.step, e.at, { refusal: good })).ok).toBe(true);
    for (const refusal of [null, 'answered_expired', [], { code: 'ok', at: good.at }, { code: 'too_expensive', at: good.at }, { code: 'bad_code', at: good.at }, { code: good.code }, { code: good.code, at: -1 }, { code: good.code, at: 1.5 }, { code: good.code, at: String(good.at) }]) {
      await expect(deal.applyStep(state, e.step, e.at, { refusal } as never), JSON.stringify(refusal)).rejects.toThrow(TypeError);
    }
    // A step the business GOT has no refusal note of the other side: the first entry of that record is one it got.
    const got = v.entries[sent - 1]!;
    const before = deal.newDeal({ own: v.own });
    let held = before;
    for (const x of v.entries.slice(0, sent - 1)) { const r = await deal.applyStep(held, x.step, x.at, {}); if (r.ok) held = r.state; }
    await expect(deal.applyStep(held, got.step, got.at, { refusal: good })).rejects.toThrow(TypeError);
  });
});
