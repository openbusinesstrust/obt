/**
 * OBT Part 6 OBT-CHK-5.2-04: a checker bounds what it reads. The most values (each object, array, text, number, true,
 * false and null, the outer value too) that the rules read in one document's claims. A real receipt, key, permit,
 * step or part note holds some hundreds. The Business Key schema's check of an object with many names it refuses grows
 * faster than their count (40,000 names refused in `checked`: seconds), and the rules that follow read the claims
 * again; so a larger input is refused before the schema runs, with these words, and no rule reads it.
 */
export const MAX_CLAIM_VALUES = 10_000;

/** The failure line of a document whose claims hold more values than MAX_CLAIM_VALUES. */
export const TOO_MANY_VALUES = `OBT-CHK-5.2-04: the claims hold more than ${MAX_CLAIM_VALUES} values; they are not read`;

/**
 * A receipt's own bound: its schema allows 256 decisions, each with its lists, so a real receipt can hold tens of
 * thousands of values. A larger receipt is refused before the schema runs. (The schema's check does not grow in line
 * with the values: the bounds below hold the lists, the objects and the texts that make it grow faster.)
 */
export const MAX_RECEIPT_CLAIM_VALUES = 100_000;

/** The failure line of a receipt whose claims hold more values than MAX_RECEIPT_CLAIM_VALUES. */
export const TOO_MANY_RECEIPT_VALUES = `OBT-CHK-5.2-04: the claims hold more than ${MAX_RECEIPT_CLAIM_VALUES} values; they are not read`;

/** Whether a parsed JSON value holds more than `max` values. It stops as soon as it knows: it never walks the rest. */
export function tooManyValues(value: unknown, max: number = MAX_CLAIM_VALUES): boolean {
  let seen = 1;
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const v = stack.pop();
    if (v === null || typeof v !== 'object') continue;
    const children: unknown[] = Array.isArray(v) ? v : Object.values(v as Record<string, unknown>);
    seen += children.length;
    if (seen > max) return true;
    for (const c of children) stack.push(c);
  }
  return false;
}

/**
 * The other bounds of what a check reads of one document's claims (Part 6 OBT-CHK-5.2-04). The entries, the members and
 * the depth are well above what a schema of the claims takes (the longest list of a schema holds 512 entries); the
 * characters are not: a receipt of very many long texts that its schema takes is refused, as the count of values
 * refuses one (a checker may read less and fail, Part 6). A schema's check grows faster than its input where many
 * entries of one list are refused (each joins the list of all failures anew) and where a list holds no two equal
 * entries (every pair is compared); a text of millions of characters ends a pattern's search with an error, and a
 * value nested ten thousand deep ends a walk with one. Inside these bounds the worst input found is answered in about
 * two seconds: a list that holds no two equal entries, of 1,024 objects of many members each, whose entries the schema
 * gives no type (every pair is compared deeply). The other worst inputs take a fraction of a second (claimBounds.test.ts).
 */
export const MAX_LIST_ENTRIES = 1_024;
export const MAX_OBJECT_MEMBERS = 1_024;
/** The characters (UTF-16 code units) of all texts and member names of the claims together. */
export const MAX_CLAIM_CHARACTERS = 1_048_576;
/** Part 0 clause 9.1: the claims nest at most 64 objects and lists, one in another (the payload is 1). */
export const MAX_CLAIM_DEPTH = 64;

export const TOO_MANY_ENTRIES = `OBT-CHK-5.2-04: a list of the claims holds more than ${MAX_LIST_ENTRIES} entries; they are not read`;
export const TOO_MANY_MEMBERS = `OBT-CHK-5.2-04: an object of the claims holds more than ${MAX_OBJECT_MEMBERS} members; they are not read`;
export const TOO_MANY_CHARACTERS = `OBT-CHK-5.2-04: the texts and the names of the claims hold more than ${MAX_CLAIM_CHARACTERS} characters; they are not read`;
export const TOO_DEEP = `OBT-CHK-5.2-04: the claims nest deeper than ${MAX_CLAIM_DEPTH} objects and lists; they are not read`;

/**
 * Why a parsed JSON value is too large to read, as its failure line, or null. One walk, before the schema runs: the
 * count of values (`maxValues`), the entries of one list, the members of one object, the characters of all texts and
 * names, the depth. It stops at the first bound that it meets and never walks the rest.
 */
export function tooLargeToRead(value: unknown, maxValues: number = MAX_CLAIM_VALUES): string | null {
  let seen = 1;
  let characters = 0;
  const stack: unknown[] = [value];
  const levels: number[] = [1];
  while (stack.length > 0) {
    const v = stack.pop();
    const level = levels.pop() as number;
    if (typeof v === 'string') {
      characters += v.length;
      if (characters > MAX_CLAIM_CHARACTERS) return TOO_MANY_CHARACTERS;
      continue;
    }
    if (v === null || typeof v !== 'object') continue;
    if (level > MAX_CLAIM_DEPTH) return TOO_DEEP;
    if (Array.isArray(v)) {
      if (v.length > MAX_LIST_ENTRIES) return TOO_MANY_ENTRIES;
      seen += v.length;
      if (seen > maxValues) return `OBT-CHK-5.2-04: the claims hold more than ${maxValues} values; they are not read`;
      for (const child of v as unknown[]) { stack.push(child); levels.push(level + 1); }
      continue;
    }
    const names = Object.keys(v);
    if (names.length > MAX_OBJECT_MEMBERS) return TOO_MANY_MEMBERS;
    seen += names.length;
    if (seen > maxValues) return `OBT-CHK-5.2-04: the claims hold more than ${maxValues} values; they are not read`;
    for (const name of names) { characters += name.length; stack.push((v as Record<string, unknown>)[name]); levels.push(level + 1); }
    if (characters > MAX_CLAIM_CHARACTERS) return TOO_MANY_CHARACTERS;
  }
  return null;
}

/**
 * The most failure lines that one answer lists. A hostile input can break a rule many thousand times (an export with
 * 40,000 entries that are no entries gave 240,000 lines, 16 MB of text); an answer of megabytes helps nobody. The
 * first lines are kept as they are, in their order, and one line says how many more there were.
 */
export const MAX_FAILURES_LISTED = 64;

/** `failures` as an answer lists them: all of them up to MAX_FAILURES_LISTED, else the first ones and a count of the rest. */
export function listedFailures(failures: string[]): string[] {
  if (failures.length <= MAX_FAILURES_LISTED) return failures;
  const more = failures.length - MAX_FAILURES_LISTED;
  return [...failures.slice(0, MAX_FAILURES_LISTED), `OBT-CHK-5.2-04: ${more} more ${more === 1 ? 'failure' : 'failures'}, not listed`];
}
