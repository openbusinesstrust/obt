/**
 * Part 0 clause 9.1: a rule function of this package takes a document's members as one flat object (as its check reads
 * them), never its payload as signed. A value that holds `obt` is the caller's error: read as members, it would have
 * none, and a rule could answer from that with no error. The test is the checker's `notAsSigned` (`./claim`): `obt` is
 * never a member of a flat object.
 */
export function notAsSigned<T>(value: T, what: string): T {
  // `in`, not an own member only, as the checker's: an object with `obt` on its prototype is refused too.
  if (value !== null && typeof value === 'object' && 'obt' in value) {
    throw new TypeError(`${what} is a document's members as one flat object (as its check answers them), not its payload as signed: it holds \`obt\``);
  }
  return value;
}

/** The members of `obt` in a payload as signed: an object, or the caller's error. */
export function ownMembersOf(signed: unknown, what: string): Record<string, unknown> {
  const own = signed !== null && typeof signed === 'object' ? (signed as Record<string, unknown>).obt : undefined;
  if (own === null || typeof own !== 'object' || Array.isArray(own)) {
    throw new TypeError(`${what} is a payload as signed, with the document's own members in an object \`obt\` (Part 0 clause 9.1): it has none`);
  }
  return own as Record<string, unknown>;
}

/**
 * Claims as signed (Part 0 clause 9.1) read as one flat object: the names of the top level beside the members of `obt`
 * (the two levels share no name). A value that is no object gives {}; an `obt` that is no object gives the top level
 * alone. Never throws: the schema refuses what is out of form, and a rule reads only what it finds.
 */
export function flatOfSigned(input: unknown): Record<string, unknown> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return {};
  const { obt, ...top } = input as Record<string, unknown>;
  const own = obt !== null && typeof obt === 'object' && !Array.isArray(obt) ? (obt as Record<string, unknown>) : {};
  return { ...top, ...own };
}

/** A schema error's place in the claims as signed, as a place in the flat claims: `/obt/business/name` is `/business/name`. */
export function flatPointerOf(pointer: string): string {
  if (pointer === '/obt') return '';
  return pointer.startsWith('/obt/') ? pointer.slice('/obt'.length) : pointer;
}
