import type { KeyCheckOptions } from '../src/index.mjs';
export function runKeyBeside(m: object, optionsOf: (vector: object) => KeyCheckOptions, keyText: (file: string) => string): Promise<string[]>;
