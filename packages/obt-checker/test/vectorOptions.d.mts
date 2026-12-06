import type { CheckOptions, KeyCheckOptions } from '../src/index.mjs';
export const FIXTURES: string;
export function readVectors(): unknown;
export function optionsOf(vector: object, defaults: object, checkClaims: CheckOptions['checkClaims']): CheckOptions;
export function receiptOf(vector: { receipt: string }): string;
export function readKeyVectors(): unknown;
export function keyOptionsOf(vector: object, defaults: object, checkClaims: KeyCheckOptions['checkClaims']): KeyCheckOptions;
export function keyOf(vector: { key: string }): string;
