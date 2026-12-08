/**
 * The first look at the checker (demo.mjs, examples/first-check.mjs): what a newcomer runs straight after a clone.
 * The demo holds no expected answer of its own: this test holds each case that it shows to the vector file that the
 * case comes from, and the command itself is run as a newcomer runs it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { TOUR, VERDICT_WORDS, caseLines, listCases, runCase, tourLines } from '../demo.mjs';
import { firstCheck } from '../examples/first-check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(HERE, '../fixtures');
const read = (name: string) => JSON.parse(fs.readFileSync(path.join(FIXTURES, name), 'utf8')) as { vectors: Array<{ name: string; expect: { verdict: string; steps?: Record<string, string>; codes?: Record<string, string> } }> };
const FILES = { receipt: read('vectors.json'), key: read('key-vectors.json'), permit: read('permit-vectors.json') } as const;
const run = (...args: string[]) => spawnSync(process.execPath, [path.join(HERE, '../demo.mjs'), ...args], { encoding: 'utf8' });
/** Text for a person: no long dash, and a currency by its sign, never by its code. */
const plain = (text: string) => { expect(text).not.toMatch(/[\u2013\u2014]/); expect(text).not.toMatch(/\b(EUR|USD|GBP)\b/); };

describe('🔒 the first look at the checker: a tour that is read from the vector files', () => {
  it('each case of the tour is a vector of its file, by its name, and the demo gives the verdict and the step that the file expects', async () => {
    expect(Object.keys(TOUR)).toEqual(['receipt', 'key', 'permit']);
    expect(Object.values(TOUR).flat().length).toBe(12);
    for (const [kind, names] of Object.entries(TOUR) as Array<[keyof typeof FILES, readonly string[]]>) {
      for (const name of names) {
        const vector = FILES[kind].vectors.filter((v) => v.name === name);
        expect(vector.length, `${kind}: ${name}`).toBe(1);
        const r = await runCase(kind, name);
        expect(r.verdict, name).toBe(vector[0]!.expect.verdict);
        // The step that decided: the first step that the file says is not ok and was made (a step that was not run decides nothing).
        const notOk = Object.entries(vector[0]!.expect.steps ?? vector[0]!.expect.codes ?? {}).filter(([, code]) => code !== 'not_run');
        expect(r.decided === null ? [] : [[r.decided.id, r.decided.code]], name).toEqual(notOk.slice(0, 1));
      }
    }
    // The tour shows each kind of verdict that a first reader must know, and at least one case that passes for each kind.
    const verdicts = await Promise.all(Object.entries(TOUR).flatMap(([kind, names]) => names.map(async (n) => (await runCase(kind, n)).verdict)));
    expect([...new Set(verdicts)].sort()).toEqual(Object.keys(VERDICT_WORDS).sort());
    for (const kind of Object.keys(TOUR) as Array<keyof typeof TOUR>) expect((await runCase(kind, TOUR[kind][0]!)).verdict, kind).toBe('valid');
  });

  it('--list names every vector of the three files, and no other case', () => {
    const listed = listCases();
    for (const kind of ['receipt', 'key', 'permit'] as const) expect(listed[kind]).toEqual(FILES[kind].vectors.map((v) => v.name));
  });

  it('the command, as a newcomer runs it: the tour, one case, the list, and a wrong argument', async () => {
    const tour = run();
    expect([tour.status, tour.stderr]).toEqual([0, '']);
    expect(tour.stdout).toBe(`${(await tourLines()).join('\n')}\n`);
    for (const name of Object.values(TOUR).flat()) expect(tour.stdout, name).toContain(name.slice(0, 60));
    expect(tour.stdout.split('\n').filter((l) => /^ {2}(valid|not_valid|do_not_rely|unknown_issuer) /.test(l)).length).toBe(12);
    plain(tour.stdout);
    const one = run('cancelled on the status list');
    expect(one.status).toBe(0);
    expect(one.stdout).toBe(`${(await caseLines('cancelled on the status list')).join('\n')}\n`);
    expect(one.stdout).toMatch(/^receipt: cancelled on the status list\nverdict: do_not_rely \(sound, but do not rely on it now\)/);
    expect(one.stdout).toMatch(/\n {2}FAILED {3}status {8}status_invalid/);
    plain(one.stdout);
    const list = run('--list');
    expect(list.status).toBe(0);
    expect(list.stdout.split('\n').filter((l) => l.startsWith('  ')).length).toBe(FILES.receipt.vectors.length + FILES.key.vectors.length + FILES.permit.vectors.length);
    for (const wrong of [['--nope'], ['no such case'], ['a', 'b']]) {
      const r = run(...wrong);
      expect([r.status, r.stdout], wrong.join(' ')).toEqual([1, '']);
      expect(r.stderr.trim().split('\n').length).toBe(1); // one line of words, no stack of the program
    }
    // A name that two files have (a key's case and a permit's case): the command shows both, each under its kind.
    const twice = 'a KB-JWT with another nonce';
    expect(Object.entries(listCases()).filter(([, names]) => names.includes(twice)).map(([kind]) => kind)).toEqual(['key', 'permit']);
    const both = await caseLines(twice);
    expect(both.filter((l) => /^(receipt|key|permit): /.test(l))).toEqual([`key: ${twice}`, `permit: ${twice}`]);
    await expect(runCase('receipt', 'no such case')).rejects.toThrow(RangeError);
    await expect(runCase('invoice', 'x')).rejects.toThrow(RangeError);
  });
});

describe('🔒 the first check: one example receipt with every input written out', () => {
  it('it is valid and every step ran; one changed input changes the answer at its own step', async () => {
    const r = await firstCheck();
    expect([r.verdict, r.complete, r.status, r.steps.every((s) => s.ok === true)]).toEqual(['valid', true, 'valid', true]);
    const failedAt = async (change: Record<string, unknown>) => { const x = await firstCheck(change); return [x.verdict, x.steps.find((s) => s.ok === false)?.id ?? null]; };
    expect(await failedAt({ document: new TextEncoder().encode('another document') })).toEqual(['not_valid', 'binding']);
    expect(await failedAt({ trustAnchorIssuers: [['VATPT-000000009']] })).toEqual(['unknown_issuer', 'header']);
    expect(await failedAt({ trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.2'] }] })).toEqual(['unknown_issuer', 'header']);
    expect((await firstCheck({ fetchStatusList: async () => fs.readFileSync(path.join(FIXTURES, 'status-cancelled.jwt'), 'utf8') })).verdict).toBe('do_not_rely');
  });
  it('the script, as a newcomer runs it: plain words, the amounts with the sign of their currency', () => {
    const out = execFileSync(process.execPath, [path.join(HERE, '../examples/first-check.mjs')], { encoding: 'utf8' });
    expect(out).toMatch(/^verdict: valid \(every step ran\)\nissuer: {2}Example Issuer, Lda\. \(not real\) \(VATPT-000000000\)\nstatus: {2}valid\n/);
    expect(out.split('\n').filter((l) => l.startsWith('  ok ')).length).toBe(11);
    expect(out).toMatch(/\ndocument FT 2027\/118: net €1000\.00, VAT €0\.00, total €1000\.00\n$/);
    plain(out);
  });
});
