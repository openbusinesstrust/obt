/** I-JSON's one rule a parser hides (RFC 7493 clause 2.3; OBT Part 3 OBT-RCP-5.1-09). See iJson.mjs. */

/** The first member name that appears twice in one object of a valid JSON text, or null. Names compare decoded. */
export function duplicateMemberName(text: string): string | null;

/** JSON.parse that refuses a member name twice in one object. */
export function parseIJson(text: string): unknown;
