import type { KeyCheckResult } from '../src/index.mjs';
import type { PermitCheckResult } from '../src/permit.mjs';
export function runRealCall(real: unknown, m: object, digests: Record<string, string>, checkKey: (key: string) => Promise<KeyCheckResult>): Promise<string[]>;
export function runRealPermitCall(real: unknown, m: object, digests: Record<string, string>, checks: {
  checkKey: (key: string) => Promise<KeyCheckResult>; checkKeyBeside: (key: string) => Promise<KeyCheckResult>; checkKeyNotWhole: (key: string) => Promise<KeyCheckResult>;
  checkPermit: (permit: string, key: KeyCheckResult) => Promise<PermitCheckResult>; checkPermitNoList: (permit: string, key: KeyCheckResult) => Promise<PermitCheckResult>;
  checkPermitCancelled: (permit: string, key: KeyCheckResult) => Promise<PermitCheckResult>; checkPermitOtherKey: (permit: string, key: KeyCheckResult) => Promise<PermitCheckResult>;
}): Promise<string[]>;
