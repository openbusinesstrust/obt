import type { CheckOptions, CheckResult } from '../src/index.mjs';
/** The check of the example receipt. `change`: inputs to give in the place of the example's own. */
export function firstCheck(change?: Partial<CheckOptions>): Promise<CheckResult>;
