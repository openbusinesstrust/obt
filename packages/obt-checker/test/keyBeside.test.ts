/**
 * The `beside` option of checkKey (Part 1 OBT-KEY-6.1-01 for three of its places): the places, the caller's own errors,
 * and that the option forgives the holder step only. The vectors of fixtures/key-vectors.json hold the answers of a
 * key in each place (keyVectors.test.ts). The checks are in keyBesideRunners.mjs: a node tool runs the same function.
 */
import { describe, it, expect } from 'vitest';
import * as index from '../src/index.mjs';
import type { KeyBeside, KeyCheckOptions } from '../src/index.mjs';
import { checkKeyClaims } from '../rules/key-rules.mjs';
import { readKeyVectors, keyOptionsOf, keyOf } from './vectorOptions.mjs';
import { runKeyBeside } from './keyBesideRunners.mjs';

const file = readKeyVectors() as { defaults: Record<string, unknown> };

describe('🔴 a key in a place where OBT-KEY-8-04 is not read (the option beside)', () => {
  it('the places, the own errors, and the holder step is the one step the option forgives', async () => {
    expect(await runKeyBeside(index, (v) => keyOptionsOf(v, file.defaults, checkKeyClaims), (name) => keyOf({ key: name }))).toEqual([]);
  });
  it('the types: a place is one of the names of KEY_BESIDE', () => {
    const places: KeyBeside[] = ['step', 'permit', 'part', 'standing_step', 'copy', 'issued'];
    const options: KeyCheckOptions = { beside: places[1] };
    expect(Object.keys(index.KEY_BESIDE)).toEqual(places);
    expect(options.beside).toBe('permit');
  });
});
