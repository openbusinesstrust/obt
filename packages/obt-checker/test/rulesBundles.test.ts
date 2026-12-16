// The rules bundles (rules/*.mjs), as a browser and a reader of the package load them.
// 1. No bundle carries a code compiler: no `new Function` and no `eval(` (a page with a strict content security policy
//    refuses both, and a schema validator compiled at run time is code that no one reviewed).
// 2. A rule function that takes a document's members (Part 0 clause 9.1) refuses a payload as signed with a TypeError:
//    read as members, it would have none, and a rule could answer "no problems" from that.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as stepRules from '../rules/step-rules.mjs';
import * as partRules from '../rules/part-rules.mjs';
import * as permitRules from '../rules/permit-rules.mjs';

const rulesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'rules');
const bundles = fs.readdirSync(rulesDir).filter((f) => f.endsWith('.mjs'));

describe('🔴 the rules bundles carry no code compiler', () => {
  it('there are bundles to check', () => expect(bundles.length).toBeGreaterThanOrEqual(6));
  for (const file of bundles) {
    it(`${file}: no new Function, no eval(`, () => {
      const text = fs.readFileSync(path.join(rulesDir, file), 'utf8');
      expect(text.includes('new Function')).toBe(false);
      expect(/\beval\(/.test(text)).toBe(false);
    });
  }
});

describe('🔴 a rule function on members refuses a payload as signed (Part 0 clause 9.1)', () => {
  const signedStep = { iat: 1797010922, obt: { kind: 'quote', payment_methods: [{ means: 'bank_transfer' }] } };
  it('stepClaimProblems: a payload as signed is a TypeError, never no problems', () => {
    expect(() => stepRules.stepClaimProblems(signedStep as never)).toThrow(TypeError);
    expect(() => stepRules.stepClaimProblems({ iat: 1, obt: {} } as never)).toThrow(/holds `obt`/);
  });
  it('stepMembersOf: a payload with no object obt (the old flat form) is a TypeError, never only { iat }', () => {
    for (const flat of [{ iat: 1, kind: 'quote' }, { iat: 1, obt: null }, { iat: 1, obt: [] }, { iat: 1, obt: 'x' }]) {
      expect(() => stepRules.stepMembersOf(flat as never), JSON.stringify(flat)).toThrow(TypeError);
    }
    expect(stepRules.stepMembersOf({ iat: 1, status: 's', obt: { kind: 'quote' } } as never)).toEqual({ kind: 'quote', iat: 1, status: 's' });
  });
  it('partNoteClaimProblems: a payload as signed is a TypeError; its members are read', () => {
    expect(() => partRules.partNoteClaimProblems({ exp: 1, obt: { from: 'a', to: 'a' } } as never)).toThrow(TypeError);
    expect(partRules.partNoteClaimProblems({ exp: 1, from: 'a', to: 'a', shown: 's', for: 'f' } as never)).toEqual(['9-13 rule 1: to is equal to from']);
  });
});

describe('🔴 a permit with a very long list of acts is refused at once', () => {
  it('300,000 acts: refused for the length of the list, in well under a second (the schema compares each pair of acts)', () => {
    const acts = Array.from({ length: 300_000 }, (_, i) => `act-${i}`);
    const started = Date.now();
    const r = permitRules.checkPermitClaims({ obt: { acts } }, { signer: 'business' });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(r.ok).toBe(false);
    expect(r.failures).toEqual(['schema: /obt/acts must NOT have more than 14 items']);
  });
});
