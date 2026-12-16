/**
 * The equality of two JSON values that the rules bundles use for `uniqueItems`, in place of ajv's own
 * (`ajv/dist/runtime/equal`, the package fast-deep-equal). That one calls an object's own `toString` or `valueOf`, so
 * two items such as `{"toString": 0}` in one list made a checker THROW, where it must answer. This one reads JSON as
 * JSON (texts, numbers, true, false, null, lists, objects with their members) and calls nothing on a value. It walks
 * with its own list, so no depth asks the stack of the program.
 */
export default function jsonEqual(a: unknown, b: unknown): boolean {
  const todo: Array<[unknown, unknown]> = [[a, b]];
  while (todo.length > 0) {
    const [x, y] = todo.pop() as [unknown, unknown];
    if (x === y) continue;
    // NaN is equal to NaN, as in the equality it replaces (JSON has no NaN; a caller's own value may).
    if (typeof x === 'number' && typeof y === 'number' && Number.isNaN(x) && Number.isNaN(y)) continue;
    if (typeof x !== 'object' || typeof y !== 'object' || x === null || y === null) return false;
    if (Array.isArray(x) !== Array.isArray(y)) return false;
    if (Array.isArray(x)) {
      const ys = y as unknown[];
      if (x.length !== ys.length) return false;
      for (let i = 0; i < x.length; i += 1) todo.push([x[i], ys[i]]);
      continue;
    }
    const xo = x as Record<string, unknown>;
    const yo = y as Record<string, unknown>;
    const keys = Object.keys(xo);
    if (keys.length !== Object.keys(yo).length) return false;
    for (const k of keys) {
      if (!Object.prototype.hasOwnProperty.call(yo, k)) return false;
      todo.push([xo[k], yo[k]]);
    }
  }
  return true;
}
