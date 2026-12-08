/** A first look at the checker: see demo.mjs. */
export type DemoKind = 'receipt' | 'key' | 'permit';
export interface DemoStep { id: string; ok: boolean | null; code: string; detail: string }
export interface DemoCase {
  kind: DemoKind; name: string; verdict: string; complete: boolean;
  /** The first step that did not pass, or null. */
  decided: DemoStep | null;
  steps: DemoStep[];
}
/** The tour: for each kind, the names of the vectors that it shows. */
export const TOUR: Readonly<Record<DemoKind, readonly string[]>>;
export const VERDICT_WORDS: Readonly<Record<string, string>>;
/** Runs one case. A kind or a name that is not there is a RangeError. */
export function runCase(kind: string, name: string): Promise<DemoCase>;
/** Every case name, by kind. */
export function listCases(): Record<DemoKind, string[]>;
export function tourLines(): Promise<string[]>;
/** One case, for each kind that has a vector of that name. A name that no vector has is a RangeError. */
export function caseLines(name: string): Promise<string[]>;
