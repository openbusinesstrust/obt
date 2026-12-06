/**
 * WHETHER A RECEIPT'S ENGINE VERSION WAS TESTED against the OBT VAT test sets (packages/obt-vat-conformance). One
 * pure function, read by every page that shows a receipt: an issuer's receipt page and the OBT landing page's checker.
 *
 * The listing is the host's: what packages/obt-vat-conformance `checkImplementations` accepted from the landing page's
 * implementations.json. A version is tested only when the listing names that exact engine: the same id, version and
 * data, as Part 3 clause 5.5's `engine` names them. Any other version, an older one included, is "not tested".
 */

export interface EngineListingEntry {
  engine: { id: string; version: string; data: string };
  level: 1;
  company: string;
  run_at: string;
  /** `current`: false when the pack's version is an earlier one than the version run today (Part 6 OBT-CHK-7.4-01). */
  packs: Array<{ pack: string; version: string; cases: number; passed: number; current?: boolean }>;
}
export type EngineTest = { tested: true; entry: EngineListingEntry } | { tested: false };

/** The test of one decision's engine (Part 3 clause 5.5 `engine`: id, version, data). Unknown or partial: not tested. */
export function engineTestOf(engine: unknown, listing: readonly EngineListingEntry[]): EngineTest {
  const e = typeof engine === 'object' && engine !== null ? engine as Record<string, unknown> : {};
  const entry = listing.find((x) => x.engine.id === e.id && x.engine.version === e.version && x.engine.data === e.data);
  return entry ? { tested: true, entry } : { tested: false };
}
