/** I-JSON's rules that a parser hides (RFC 7493 clauses 2.1 and 2.3; OBT Part 3 OBT-RCP-5.1-09). See iJson.mjs. */

/** The first member name that appears twice in one object of a valid JSON text, or null. Names compare decoded. */
export function duplicateMemberName(text: string): string | null;

/**
 * What a parsed JSON value holds that I-JSON does not take (RFC 7493 clause 2.1), in a member name or a text value at
 * any depth: a surrogate that is no half of a pair, or a noncharacter. null when it holds none.
 */
export function strayCodePointOf(value: unknown): 'a surrogate that is no half of a pair' | 'a noncharacter' | null;

/** JSON.parse that refuses a member name twice in one object, and a surrogate that is no half of a pair or a noncharacter in a name or a text. */
export function parseIJson(text: string): unknown;
