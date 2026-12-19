import type { CheckOptions, KeyCheckOptions } from '../src/index.mjs';
import type { PermitCheckOptions } from '../src/permit.mjs';
export const FIXTURES: string;
export function readVectors(): unknown;
export function optionsOf(vector: object, defaults: object, checkClaims: CheckOptions['checkClaims']): CheckOptions;
export function receiptOf(vector: { receipt: string }): string;
/** The files that a vector's `standby` names (its standby certificate and the authorities of its stopped issuers). */
export function standbyFiles(standby: unknown): string[];
/** The files that a vector's `issuer_list` names (the list and its operator's certificate). */
export function issuerListFiles(issuerList: unknown): string[];
export function readKeyVectors(): unknown;
export function keyOptionsOf(vector: object, defaults: object, checkClaims: KeyCheckOptions['checkClaims']): KeyCheckOptions;
export function keyOf(vector: { key: string }): string;
export function readPermitVectors(): unknown;
/** The inputs of one permit vector (its `options`). `fetched`: each token that the fetcher gave is put in it. */
export function permitOptionsOf(options: object, checkClaims: PermitCheckOptions['checkClaims'], fetched?: Array<string | null>): PermitCheckOptions;
