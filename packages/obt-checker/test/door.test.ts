/**
 * DRAFT. The door file (src/door.mjs: a business's signed word on where it takes steps, and what it takes there) on its
 * vectors (fixtures/door-vectors.json): files that pass, and a broken file for each code.
 * Each expectation is written by hand in the generator of the vectors (not published).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as door from '../src/door.mjs';
import { runCodeTable, runDoorThrow, runDoorVector, runStandingFor, runStandingForThrow, runDoorOutcome } from './dealRunners.mjs';
import type { DoorThrow, DoorVector, StandingForRow, DoorOutcomeRow } from './dealRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/door-vectors.json'), 'utf8')) as {
  codes: Record<string, string | null>; constants: Record<string, unknown>; vectors: DoorVector[]; throws: DoorThrow[];
  standing_for: StandingForRow[]; standing_for_throws: Array<{ name: string; standing: unknown; call: unknown }>;
};

describe('🔴 DRAFT, the door file: each vector gets its code', () => {
  it('each name once; every code of the check has a vector', () => {
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const codes = new Set(file.vectors.map((v) => v.expect.code));
    for (const code of Object.keys(door.DOOR_CODES)) expect(codes, code).toContain(code);
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(await runDoorVector(v, door)).toEqual([]);
  });
  it('the codes with their rows, and the limits, are the ones the vectors were written for', () => {
    expect(runCodeTable(door.DOOR_CODES, file.codes, 'DOOR_CODES')).toEqual([]);
    for (const [name, value] of Object.entries(file.constants)) expect((door as Record<string, unknown>)[name], name).toBe(value);
  });
  it.each(file.throws.map((t) => [t.name, t] as const))('the reader\'s own error, never an answer: %s', async (_name, t) => {
    expect(await runDoorThrow(t, door)).toEqual([]);
  });
});

describe('🔴 DRAFT, the door file: what a business holds after it asked for one (Part 11 OBT-TRM-6.1-09)', () => {
  const rows = (file as unknown as { outcomes: DoorOutcomeRow[] }).outcomes;
  it('each name once; each way to read is there: a door, no door file, not read', () => {
    expect(new Set(rows.map((r) => r.name)).size).toBe(rows.length);
    for (const read of ['door', 'no_door_file', 'not_read']) expect(rows.map((r) => r.expect.read), read).toContain(read);
  });
  it.each(rows.map((r) => [r.name, r] as const))('%s', async (_name, r) => {
    expect(await runDoorOutcome(r, door)).toEqual([]);
  });
});

describe('🔴 DRAFT, the door file: which standing steps price a call (the longest `for` text counts)', () => {
  it('each name once', () => {
    const names = [...file.standing_for, ...file.standing_for_throws].map((r) => r.name);
    expect(new Set(names).size).toBe(names.length);
  });
  it.each(file.standing_for.map((r) => [r.name, r] as const))('%s', (_name, r) => {
    expect(runStandingFor(r, door)).toEqual([]);
  });
  it.each(file.standing_for_throws.map((r) => [r.name, r] as const))('the caller\'s own error: %s', async (_name, r) => {
    expect(await runStandingForThrow(r, door)).toEqual([]);
  });
});

describe('🔒 DRAFT, the door file of one key of a host (Part 4 OBT-PRS-5.4-02): the address a reader asks', () => {
  const KEY = 'obt-key:sha256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  it('the well-known place of the host, with the query from = the key digest', () => {
    expect(door.doorFileAddressOf('shop.example', KEY)).toBe(`https://shop.example/.well-known/obt-door?from=${KEY}`);
    expect(door.doorFileAddressOf('shop.example:8443', KEY)).toBe(`https://shop.example:8443/.well-known/obt-door?from=${KEY}`);
    expect(door.DOOR_MAX_TYPES).toBe(16);
  });
  it('a host that is no name in its one text, and a from that is no key digest, are the caller\'s own errors', () => {
    for (const host of ['Shop.example', 'shop.example:443', 'shop.example:0443', '127.0.0.1', 'intranet', 'shop.example/x', 'shop.example?x', '', 7, null]) expect(() => door.doorFileAddressOf(host as never, KEY), String(host)).toThrow(TypeError);
    for (const from of ['shop', '', `${KEY}A`, KEY.replace('obt-key:', ''), 7, null]) expect(() => door.doorFileAddressOf('shop.example', from as never), String(from)).toThrow(TypeError);
  });
});
