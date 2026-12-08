/**
 * I-JSON's rules that a parser hides (RFC 7493).
 * Clause 2.3 (OBT Part 3 OBT-RCP-5.1-09): a member name appears once in its object, at any depth. `JSON.parse` keeps
 * the last of two, so two parsers can read two values from one text, and two checkers could match two different
 * businesses. Run `duplicateMemberName` on a text that `JSON.parse` already read.
 * Clause 2.1: no member name and no text value holds a surrogate that is no half of a pair, or a noncharacter, written
 * as it is or as an escape. `JSON.parse` reads both. Run `strayCodePointOf` on the value that `JSON.parse` gave.
 * A signer runs `strayMemberOf` on the value it is about to sign: the same rule, with the member's place.
 * The standalone checker keeps its own copy of both (packages/obt-checker/src/iJson.mjs); one table of cases
 * (packages/obt-checker/fixtures/i-json-vectors.json) holds every copy to one answer.
 */

/** The first member name that appears twice in one object of a valid JSON text, or null. Names compare decoded. */
export function duplicateMemberName(text: string): string | null {
  const objects: Array<Set<string> | null> = []; // one per open object; null for an open array
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      let k = j + 1;
      while (k < text.length && (text[k] === ' ' || text[k] === '\t' || text[k] === '\n' || text[k] === '\r')) k++;
      const names = objects[objects.length - 1];
      if (text[k] === ':' && names) {
        const name = JSON.parse(text.slice(i, j + 1)) as string;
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

const LONE_SURROGATE = /\p{Cs}/u;
const NONCHARACTER = /\p{Noncharacter_Code_Point}/u;
/**
 * What a parsed JSON value holds that I-JSON does not take (RFC 7493 clause 2.1), in a member name or a text value at
 * any depth: 'a surrogate that is no half of a pair', 'a noncharacter', or null. No recursion: a text nests as deep
 * as `JSON.parse` reads it.
 */
export function strayCodePointOf(value: unknown): 'a surrogate that is no half of a pair' | 'a noncharacter' | null {
  const stack: unknown[] = [value];
  const strayIn = (s: string) => (LONE_SURROGATE.test(s) ? 'a surrogate that is no half of a pair' as const : NONCHARACTER.test(s) ? 'a noncharacter' as const : null);
  while (stack.length > 0) {
    const v = stack.pop();
    if (typeof v === 'string') { const stray = strayIn(v); if (stray !== null) return stray; continue; }
    if (v === null || typeof v !== 'object') continue;
    if (Array.isArray(v)) { for (const x of v) stack.push(x); continue; }
    for (const name of Object.keys(v)) { const stray = strayIn(name); if (stray !== null) return stray; stack.push((v as Record<string, unknown>)[name]); }
  }
  return null;
}

/** What `strayMemberOf` found, and where. */
export interface StrayMember {
  holds: 'a surrogate that is no half of a pair' | 'a noncharacter';
  /**
   * The path of the member, from the top of the value: `business.name`, `decisions[0].law[1].article`,
   * `checked["business.tax_id"]`. Empty for the value itself. When `inName` is true, the path of the OBJECT whose
   * member name holds the code point (the name itself is not written: it cannot be shown).
   */
  at: string;
  inName: boolean;
}

const PLAIN_NAME = /^[A-Za-z_][A-Za-z0-9_#-]*$/;
/**
 * `strayCodePointOf`, with the place: the FIRST member, in the order of the value's own members, whose name or text
 * holds what I-JSON does not take (RFC 7493 clause 2.1); null when none does. For a signer: it refuses to sign such a
 * value, and names the member (an issuer never makes what every checker refuses to read). No recursion.
 */
export function strayMemberOf(value: unknown): StrayMember | null {
  const strayIn = (s: string) => (LONE_SURROGATE.test(s) ? 'a surrogate that is no half of a pair' as const : NONCHARACTER.test(s) ? 'a noncharacter' as const : null);
  const stack: Array<{ v: unknown; at: string }> = [{ v: value, at: '' }];
  while (stack.length > 0) {
    const { v, at } = stack.pop() as { v: unknown; at: string };
    if (typeof v === 'string') { const holds = strayIn(v); if (holds !== null) return { holds, at, inName: false }; continue; }
    if (v === null || typeof v !== 'object') continue;
    // The children go on the stack last first, so the first member is read first.
    if (Array.isArray(v)) { for (let i = v.length - 1; i >= 0; i -= 1) stack.push({ v: v[i], at: `${at}[${i}]` }); continue; }
    const names = Object.keys(v);
    for (const name of names) { const holds = strayIn(name); if (holds !== null) return { holds, at, inName: true }; }
    for (let i = names.length - 1; i >= 0; i -= 1) {
      const name = names[i];
      stack.push({ v: (v as Record<string, unknown>)[name], at: PLAIN_NAME.test(name) ? (at === '' ? name : `${at}.${name}`) : `${at}[${JSON.stringify(name)}]` });
    }
  }
  return null;
}

/** One line for a refusal: `business.name holds a noncharacter`, `a member name of business holds ...`. */
export function strayMemberText(stray: StrayMember): string {
  if (stray.inName) return `a member name ${stray.at === '' ? 'at the top' : `of ${stray.at}`} holds ${stray.holds}`;
  return `${stray.at === '' ? 'the value' : stray.at} holds ${stray.holds}`;
}
