import type { CheckOptions } from '../src/index.mjs';
export const FIXTURES: string;
export function readVectors(): unknown;
export function optionsOf(vector: object, defaults: object, checkClaims: CheckOptions['checkClaims']): CheckOptions;
export function receiptOf(vector: { receipt: string }): string;
