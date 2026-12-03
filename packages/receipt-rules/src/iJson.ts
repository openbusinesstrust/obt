/**
 * I-JSON's one rule a parser hides (RFC 7493 clause 2.3; OBT Part 3 OBT-RCP-5.1-09): a member name appears once in its
 * object, at any depth. `JSON.parse` keeps the last of two, so two parsers can read two values from one text, and two
 * checkers could match two different businesses. Run on a text that `JSON.parse` already read.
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
