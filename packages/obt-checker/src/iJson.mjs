/**
 * I-JSON's one rule a parser hides (RFC 7493 clause 2.3; OBT Part 3 OBT-RCP-5.1-09): a member name appears once in its
 * object, at any depth. JSON.parse keeps the last of two, so two checkers could read two values from one text. This
 * checker stands alone, so it keeps its own copy of the rules package's duplicateMemberName (packages/receipt-rules,
 * src/iJson.ts); test/iJson.test.ts runs one table of cases against both.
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

/** JSON.parse that refuses a member name twice in one object (OBT-RCP-5.1-09). */
export function parseIJson(text) {
  const value = JSON.parse(text);
  const twice = duplicateMemberName(text);
  if (twice !== null) throw new RangeError(`the member name "${twice}" appears twice in one object (I-JSON, RFC 7493)`);
  return value;
}
