/**
 * How a rule's failure line shows a value of the claims. A rule can meet a value of any JSON type (the schema does
 * not hold every member to one type, and not every check passes over a member that its schema refused): text and numbers show as they are, a list or an
 * object by its kind (never "[object Object]", never the list's items run together). The same form as the checker's
 * own shownValue (packages/obt-checker).
 */
export function shownValue(v: unknown): string {
  if (typeof v === 'string') return v;
  if (v === null || v === undefined || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'bigint') return String(v);
  return Array.isArray(v) ? 'a list' : typeof v === 'object' ? 'an object' : `a ${typeof v}`;
}

/** A template tag for a failure line: each value it holds is shown by shownValue. */
export function say(strings: TemplateStringsArray, ...values: unknown[]): string {
  return strings.reduce((out, s, i) => out + s + (i < values.length ? shownValue(values[i]) : ''), '');
}
