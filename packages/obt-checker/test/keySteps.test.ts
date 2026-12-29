/**
 * keyStepsNotMade and keyCheckGaps (src/index.mjs): the steps of a key's check, but `holder`, that were not made, and
 * what shows that a check left out more than the key binding. Rule 5 of a part (part.mjs) asks the first; the anchor
 * of a permit (permit.mjs, `key_not_complete`) and row (2) of a call (present.mjs) ask the second. The permit's own
 * answers are vectors of fixtures/permit-vectors.json (permit.test.ts). The rows are in keyStepsRunners.mjs: a node
 * tool runs the same.
 */
import { describe, it, expect } from 'vitest';
import * as index from '../src/index.mjs';
import type { KeyCheckResult, KeyStepId } from '../src/index.mjs';
import type { PermitCheckOptions, PermitKey } from '../src/permit.mjs';
import { runKeySteps } from './keyStepsRunners.mjs';

describe('🔴 which steps of a key check were not made (Part 1 clause 8.2)', () => {
  it('each row of the table', () => { expect(runKeySteps(index)).toEqual([]); });
  it('the types: a caller gives the complete and the steps of its key check to the permit check', () => {
    const key: PermitKey = { verdict: 'valid', keyDigest: null, claims: null, complete: false, steps: [{ id: 'claims', ok: null, code: 'not_run' }] };
    expect(index.keyStepsNotMade(key.steps)).toContain('claims');
    expect(key.complete).toBe(false);
    // The answer of checkKey is a key input as it is (the package's REFERENCE.md: `key, // as checkKey answered`).
    const asKey = (answer: KeyCheckResult): PermitCheckOptions => ({ key: answer });
    const notMade: Exclude<KeyStepId, 'holder'>[] = index.keyStepsNotMade(key.steps);
    const gaps: string[] = index.keyCheckGaps(key.steps);
    expect([typeof asKey, notMade, gaps]).toEqual(['function', ['parse', 'header', 'signature', 'revocation', 'disclosures', 'claims', 'listed_facts', 'type', 'time', 'status'], ['not made: parse, header, signature, revocation, disclosures, claims, listed_facts, type, time, status']]);
  });
});
