/** Damaged copies of bytes and of JSON texts, the same for the same seed (damage.mjs). */

/** Numbers from 0 (included) to 1 (not included): the same sequence for the same seed. */
export function generatorOf(seed: number): () => number;
/** A whole number from 0 (included) to `n` (not included). */
export function below(next: () => number, n: number): number;
/** A copy of `bytes` with one to three changes; null when the copy holds the same bytes. */
export function damagedCopy(bytes: Uint8Array, next: () => number): Uint8Array | null;
/** Values that a JSON text can hold and that a reader must not trip on, each as its JSON text. */
export const HOSTILE_TEXTS: readonly string[];
/** The JSON text with one or two changes to a hostile value, at any depth; null when `text` is no JSON object or list, and when nothing changed. */
export function hostileJson(text: string, next: () => number): string | null;
