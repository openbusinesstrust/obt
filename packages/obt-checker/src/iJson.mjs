/**
 * I-JSON's rules that a parser hides (RFC 7493).
 * Clause 2.3 (OBT Part 3 OBT-RCP-5.1-09): a member name appears once in its object, at any depth. JSON.parse keeps the
 * last of two, so two checkers could read two values from one text. This checker stands alone, so it keeps its own
 * copy of the rules package's duplicateMemberName (packages/receipt-rules, src/iJson.ts); test/iJson.test.ts runs one
 * table of cases against both.
 * Clause 2.1: no member name and no text value holds a surrogate that is not one half of a pair, or a noncharacter,
 * written as it is or as an escape. JSON.parse reads both. Two readers do not agree on what such a text is (one
 * replaces the code point, one keeps it, one stops), so a digest or a compare of the text is not one answer.
 */

/** The first member name that appears twice in one object of a valid JSON text, or null. Names compare decoded. */
export function duplicateMemberName(text) {
  const objects = []; // one per open object; null for an open array
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      let k = j + 1;
      while (k < text.length && (text[k] === ' ' || text[k] === '\t' || text[k] === '\n' || text[k] === '\r')) k++;
      const names = objects[objects.length - 1];
      if (text[k] === ':' && names) {
        const name = JSON.parse(text.slice(i, j + 1));
        if (names.has(name)) return name;
        names.add(name);
      }
      i = j;
    } else if (c === '{') objects.push(new Set());
    else if (c === '[') objects.push(null);
    else if (c === '}' || c === ']') objects.pop();
  }
  return null;
}

/** A text that may hold one of the two: a surrogate or a BMP noncharacter as it is, or an escape that starts as one. */
const MAY_HOLD = /[\uD800-\uDFFF\uFDD0-\uFDEF\uFFFE\uFFFF]|\\u[dDfF]/;
const LONE_SURROGATE = /\p{Cs}/u;
const NONCHARACTER = /\p{Noncharacter_Code_Point}/u;
/**
 * What a parsed JSON value holds that I-JSON does not take (RFC 7493 clause 2.1), in a member name or a text value at
 * any depth: 'a surrogate that is no half of a pair', 'a noncharacter', or null. No recursion: a text nests as deep
 * as JSON.parse reads it.
 */
export function strayCodePointOf(value) {
  const stack = [value];
  const strayIn = (s) => (LONE_SURROGATE.test(s) ? 'a surrogate that is no half of a pair' : NONCHARACTER.test(s) ? 'a noncharacter' : null);
  while (stack.length > 0) {
    const v = stack.pop();
    if (typeof v === 'string') { const stray = strayIn(v); if (stray !== null) return stray; continue; }
    if (v === null || typeof v !== 'object') continue;
    if (Array.isArray(v)) { for (const x of v) stack.push(x); continue; }
    for (const name of Object.keys(v)) { const stray = strayIn(name); if (stray !== null) return stray; stack.push(v[name]); }
  }
  return null;
}

/**
 * JSON.parse that refuses what I-JSON does not take and JSON.parse reads: a member name twice in one object
 * (clause 2.3, OBT-RCP-5.1-09), and a surrogate that is no half of a pair or a noncharacter in a name or a text
 * (clause 2.1).
 */
export function parseIJson(text) {
  const value = JSON.parse(text);
  const twice = duplicateMemberName(text);
  if (twice !== null) throw new RangeError(`the member name "${twice}" appears twice in one object (I-JSON, RFC 7493)`);
  if (MAY_HOLD.test(text)) {
    const stray = strayCodePointOf(value);
    if (stray !== null) throw new RangeError(`a member name or a text holds ${stray} (I-JSON, RFC 7493 clause 2.1)`);
  }
  return value;
}
