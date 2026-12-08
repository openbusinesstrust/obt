/**
 * The status entry of a standing step on its seller's list (Part 11 OBT-TRM-10-02 to 10-06): a list of 4 bits per
 * entry that the seller signs with its holder key. Nothing is mocked: WebCrypto and inflate run, and the lists are
 * made in the test with keys that are thrown away. The work is in standingRunners.mjs, which a node tool calls too.
 */
import fs from 'node:fs';
import path from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as standing from '../src/standing.mjs';
import { runStanding, fourBitList } from './standingRunners.mjs';

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), '../fixtures');
const text = (name: string): string => fs.readFileSync(path.join(FIXTURES, name), 'utf8');
const FX = JSON.parse(text('fixtures.json')) as { idx: number };

describe('🔒 the status entry of a standing step (Part 11 clause 10)', () => {
  it('4 bits per entry, the low half of a byte first', () => {
    expect([...fourBitList([0, 1, 12, 3, 0, 15, 2])]).toEqual([0x10, 0x3c, 0xf0, 0x02]);
  });

  it('in force at the time asked and 0x00: true; in force and another value: false; any other list: no answer', async () => {
    // Lists that the issuer's own program made (the example receipt's lists, 4 bits): the layout of an entry.
    const receiptLists = [['status-valid.jwt', 0], ['status-cancelled.jwt', 1], ['status-suspended.jwt', 2], ['status-withdrawn.jwt', 3], ['status-replaced.jwt', 12], ['status-corrected.jwt', 13]]
      .map(([name, value]) => ({ token: text(name as string), idx: FX.idx, value: value as number }));
    const problems = await runStanding(standing, { deflate: (b) => new Uint8Array(deflateSync(b)), inflate: (b) => new Uint8Array(inflateSync(b)), receiptLists });
    expect(problems).toEqual([]);
  });
});
