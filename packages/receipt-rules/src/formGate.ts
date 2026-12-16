/**
 * The form gate: which members of a document's claims a rule may read (Part 3 OBT-RCP-5.1-12; for a key, Part 1
 * OBT-KEY-5.1-01 and 5.1-05, which apply it). ONE gate for the receipt check and the key check: each runs its schema,
 * then asks this module for the claims as the rules read them and for `inForm`.
 *
 * A member is out of its form when the schema refused it at its own place or refused something inside it, when it must
 * be there and is not, when it has another type, or when it sits only at the other level (Part 0 clause 9.1). Of a
 * member of the last three kinds no rule reads a member inside it, as there or as absent. An object that the schema
 * refuses as a whole (its members do not go together) is refused at its own place: a rule that reads one member of it
 * still reads that member. A rule may refuse a member too (`refuse`, as Part 3 OBT-RCP-5.1-07 does): no later rule
 * reads it.
 */
import { flatPointerOf } from './members.js';

/** Whether a member of the flat claims, by its JSON pointer, is in its form. */
export type InForm = (pointer: string) => boolean;

/** One error of the schema, as Ajv gives it: only what the gate reads. */
export interface SchemaError {
  instancePath: string;
  schemaPath: string;
  keyword: string;
  params: unknown;
  message?: string;
}

/** The claims as the rules read them, and what the gate says of them. */
export interface FormGate {
  /** The claims as one flat object, each member from its own level. */
  claims: Record<string, unknown>;
  inForm: InForm;
  /** Refuses a member for its form from a rule: no later rule reads it. */
  refuse: (pointer: string) => void;
  /** The schema's own failure lines, one per error, in its order. */
  schemaFailures: string[];
}

/** A member's name as a part of a JSON pointer: "~" is written "~0" and "/" is written "~1". */
export const pointerPart = (name: string): string => name.replaceAll('~', '~0').replaceAll('/', '~1');

/**
 * The claims as the rules read them: one flat object, each member from its own level (Part 0 clause 9.1). A name that
 * the schema does not define at the level where it sits (`strayTop`: at the top level; `strayOwn`: in `obt`) is not
 * read from there: it never takes the place of the member at its own level. A value that is no object gives {}; an
 * `obt` that is no object gives the top level alone. Never throws.
 */
function membersOf(input: unknown, strayTop: ReadonlySet<string>, strayOwn: ReadonlySet<string>): Record<string, unknown> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return {};
  const { obt, ...top } = input as Record<string, unknown>;
  const own = obt !== null && typeof obt === 'object' && !Array.isArray(obt) ? (obt as Record<string, unknown>) : {};
  return Object.fromEntries([...Object.entries(top).filter(([name]) => !strayTop.has(name)), ...Object.entries(own).filter(([name]) => !strayOwn.has(name))]);
}

/**
 * The gate of one document's claims, from the claims as signed, its schema's errors (none when the schema took them)
 * and the names its schema defines at the top level (Part 0 clause 9.1: every other member is `obt`'s). Never throws.
 * When the claims are no object, every member is out of its form; when `obt` is not there or is no object, every
 * member of `obt` is (no rule reads one as there or as absent), and the top level's members are read as they are.
 * The places the schema refused, and every place above one, are sets: "is this member in its form" is one lookup,
 * never a walk of every error (a document with thousands of refused names would cost the square of its size).
 */
export function formGateOf(input: unknown, errors: readonly SchemaError[] | null | undefined, topNames: ReadonlySet<string>): FormGate {
  const refused = new Set<string>();
  const aboveRefused = new Set<string>();
  const closed = new Set<string>();
  const strayTop = new Set<string>();
  const strayOwn = new Set<string>();
  const schemaFailures: string[] = [];
  // The claims themselves, or `obt`, of another type or not there: their place in the flat claims is the empty
  // pointer for both, so the gate keeps them apart (`closed` holds places below the top).
  let claimsClosed = false;
  let ownClosed = false;
  const refuse = (at: string): void => {
    refused.add(at);
    for (let i = at.lastIndexOf('/'); i > 0; i = at.lastIndexOf('/', i - 1)) aboveRefused.add(at.slice(0, i));
  };
  for (const e of errors ?? []) {
    schemaFailures.push(`schema: ${e.instancePath || '/'} ${e.message}`);
    // What `contains` says of one entry is no refusal of that entry (a list of charges has no entry with lines, and
    // each charge is in its form): the list is refused, at its own place.
    if (e.schemaPath.includes('/contains/')) continue;
    const params = (e.params ?? {}) as { missingProperty?: unknown; additionalProperty?: unknown; propertyName?: unknown };
    // A name that a level of the claims does not define is not read from that level (membersOf).
    if (e.keyword === 'additionalProperties' && typeof params.additionalProperty === 'string' && (e.instancePath === '' || e.instancePath === '/obt')) {
      (e.instancePath === '' ? strayTop : strayOwn).add(params.additionalProperty);
      continue;
    }
    // The place of the refusal is the member itself. For a member that must be there and is not, and for a member
    // whose name is out of its form, the schema names the object: the place is the object's place and the name.
    const name = e.keyword === 'required' ? params.missingProperty : e.keyword === 'propertyNames' ? params.propertyName : undefined;
    const signedAt = typeof name === 'string' ? `${e.instancePath}/${pointerPart(name)}` : e.instancePath;
    const at = flatPointerOf(signedAt);
    refuse(at);
    // No rule reads a place INSIDE a member of another type (it has no members to read) or inside a member that must
    // be there and is not (a rule would read every member of it as absent).
    if (e.keyword === 'type' || e.keyword === 'required') {
      if (signedAt === '') claimsClosed = true;
      else if (signedAt === '/obt') ownClosed = true;
      else closed.add(at);
    }
  }
  const claims = membersOf(input, strayTop, strayOwn);
  // A member that sits at the other level and not at its own: whether it is absent is not known. It is out of its
  // form at its own place too, and no rule reads that place (or says that the member is not there).
  for (const name of [...strayTop, ...strayOwn]) {
    if (Object.hasOwn(claims, name)) continue;
    refuse(`/${pointerPart(name)}`);
    closed.add(`/${pointerPart(name)}`);
  }
  /** The name of the top-level member a pointer is in (`/business/name` is in `business`). */
  const firstName = (pointer: string): string => {
    const end = pointer.indexOf('/', 1);
    return (end < 0 ? pointer.slice(1) : pointer.slice(1, end)).replaceAll('~1', '/').replaceAll('~0', '~');
  };
  const insideClosed = (pointer: string): boolean => {
    if (claimsClosed) return true;
    if (ownClosed && !topNames.has(firstName(pointer))) return true;
    if (closed.size === 0) return false;
    for (let i = pointer.lastIndexOf('/'); i > 0; i = pointer.lastIndexOf('/', i - 1)) if (closed.has(pointer.slice(0, i))) return true;
    return false;
  };
  const inForm: InForm = (pointer) => !refused.has(pointer) && !aboveRefused.has(pointer) && !insideClosed(pointer);
  return { claims, inForm, refuse, schemaFailures };
}
