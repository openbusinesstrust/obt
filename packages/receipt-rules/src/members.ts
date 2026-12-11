/**
 * Part 0 clause 9.1: a rule function of this package takes a document's members as one flat object (as its check reads
 * them), never its payload as signed. A value that holds `obt` is the caller's error: read as members, it would have
 * none, and a rule could answer from that with no error. The test is the checker's `notAsSigned` (`./claim`): `obt` is
 * never a member of a flat object.
 */
export function notAsSigned<T>(value: T, what: string): T {
  if (value !== null && typeof value === 'object' && Object.hasOwn(value, 'obt')) {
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
