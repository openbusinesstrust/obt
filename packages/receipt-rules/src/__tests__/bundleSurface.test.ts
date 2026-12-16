/**
 * WHAT A RULES BUNDLE GIVES OUT: the entry's functions,
 * a caller's own frozen copy of each piece of data (a Set: a new Set), and no compiled schema validator. Run through
 * the real builder (esbuild, the wrapper of `publicSurfaceOf`) over a small entry, and over the six committed bundles.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, it, expect } from 'vitest';
import {
  bundleForBrowser, publicSurfaceOf, RULES_BUNDLE, KEY_RULES_BUNDLE, STEP_RULES_BUNDLE, PERMIT_RULES_BUNDLE, PART_RULES_BUNDLE, MANDATE_RULES_BUNDLE,
} from '../../build/browserBundle.js';

const ENTRY_SOURCE = `
const SEEN: Set<string> = new Set(['a']);
export const SEEN_SET: ReadonlySet<string> = SEEN;
export const LIST = ['x', ['y']];
export const TABLE = { k: ['v'], deep: { more: [1] } };
export const COUNT = 3;
export const WORD = 'w';
export function seen(v: string): boolean { return SEEN.has(v); }
export function firstOfList(): unknown { return LIST[0]; }
export function tableValue(): unknown { return TABLE.k[0]; }
export function fooSchemaValidator(): number { return 1; }
`;

const deepFrozen = (v: unknown): boolean =>
  v === null || typeof v !== 'object' || (Object.isFrozen(v) && Object.values(v as object).every(deepFrozen));

describe('🔒 a rules bundle gives out copies of its data, and no schema validator', () => {
  it('over a small entry: functions as they are, data frozen or a new Set, the validator left out', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-surface-'));
    try {
      const entry = path.join(dir, 'entry.ts');
      fs.writeFileSync(entry, ENTRY_SOURCE);
      const { exports } = await bundleForBrowser(entry, { format: 'esm' });
      expect(exports).toContain('fooSchemaValidator');
      const { text, inputs } = await bundleForBrowser(entry, { format: 'esm', wrap: publicSurfaceOf(entry, exports) });
      expect(inputs).toContain(entry);
      expect(inputs.some((f) => f.endsWith('public-surface.js'))).toBe(false);
      const out = path.join(dir, 'bundle.mjs');
      fs.writeFileSync(out, text);
      const m = (await import(pathToFileURL(out).href)) as Record<string, unknown>;
      expect(Object.keys(m).sort()).toEqual(['COUNT', 'LIST', 'SEEN_SET', 'TABLE', 'WORD', 'firstOfList', 'seen', 'tableValue']);
      expect([m.COUNT, m.WORD]).toEqual([3, 'w']);
      expect(deepFrozen(m.LIST) && deepFrozen(m.TABLE)).toBe(true);
      expect(() => { (m.LIST as unknown[]).push('z'); }).toThrow(TypeError);
      expect(() => { ((m.TABLE as { deep: { more: number[] } }).deep.more).push(2); }).toThrow(TypeError);
      const set = m.SEEN_SET as Set<string>;
      expect([...set]).toEqual(['a']);
      set.clear();
      set.add('b');
      // The bundle's own Set is not the one the caller holds.
      expect((m.seen as (v: string) => boolean)('a')).toBe(true);
      expect((m.seen as (v: string) => boolean)('b')).toBe(false);
      expect((m.firstOfList as () => unknown)()).toBe('x');
      expect((m.tableValue as () => unknown)()).toBe('v');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  it('a name that is no plain identifier is refused, never written into the module', () => {
    expect(() => publicSurfaceOf('entry.ts', ['ok', 'a-b'])).toThrow(/named exports only/);
    expect(() => publicSurfaceOf('entry.ts', ['default'])).toThrow(/named exports only/);
  });

  it.each([RULES_BUNDLE, KEY_RULES_BUNDLE, STEP_RULES_BUNDLE, PERMIT_RULES_BUNDLE, PART_RULES_BUNDLE, MANDATE_RULES_BUNDLE])(
    'the committed bundle %s: no schema validator, every piece of data frozen or a Set',
    async (bundle) => {
      const m = (await import(`${pathToFileURL(bundle).href}?surface`)) as Record<string, unknown>;
      expect(Object.keys(m).filter((n) => n.endsWith('SchemaValidator'))).toEqual([]);
      const open = Object.entries(m).filter(([, v]) => typeof v !== 'function' && !(v instanceof Set) && !deepFrozen(v)).map(([n]) => n);
      expect(open).toEqual([]);
    },
  );
});
