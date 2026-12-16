import type { SubtleCrypto } from './webCrypto.mjs';
// EXPERIMENTAL: The door file (OBT Part 4, the door): where a business takes steps, and what it takes there. See door.mjs.
/** @experimental */
export type DoorKind = 'request' | 'quote' | 'offer' | 'order' | 'accept' | 'decline' | 'sealed' | 'deliver' | 'confirm';
/** @experimental */
export type DoorBinding = 'http' | 'mcp' | 'a2a';
/** @experimental */
export type DoorCode = 'ok' | 'not_compact' | 'bad_base64url' | 'not_json' | 'bad_header' | 'not_at_well_known'
  | 'no_key' | 'wrong_key' | 'bad_signature' | 'bad_payload' | 'door_on_another_host' | 'not_the_door_asked' | 'door_replaced' | 'iat_in_future' | 'door_expired';
/**
 * A row the check did not make: where the file was served (no `fetchedFrom`), its time (no `now`).
 * @experimental
 */
export type DoorRowNotChecked = 'served_at' | 'time';
/**
 * What a door takes, as this version reads it (OBT-PRS-5.4-04): the versions, kinds and bindings that it KNOWS (a value
 * of a later version is ignored, and so is a member of `takes` of a later version: the answer does not hold it), and `types`: the credential types (`vct`) that the file names, or null when it names
 * none (the version 0 types). The reader does not filter `types`.
 * @experimental
 */
export interface DoorTakes {
  versions: Array<0 | 1>; kinds: DoorKind[]; bindings: DoorBinding[]; types: string[] | null;
  /** `takes.needs` (version 1, draft): the members of a caller's Business Key that a call at this door must show, of those that this version knows (a name of a later version is ignored); null: none of them. */
  needs: string[] | null;
}
/**
 * `takes.types` names at most this many credential types.
 * @experimental
 */
export const DOOR_MAX_TYPES: 16;
/**
 * The address at which a host serves the door file of one of its keys (5.4-02): with the query `from=<key digest>`.
 * @experimental
 */
export function doorFileAddressOf(host: string, from: string): string;
/**
 * A standing step the business lists: where it is served, its step digest, and what it prices.
 * @experimental
 */
export interface DoorStanding { uri: string; step: string; for: string[] }
/** @experimental */
export interface DoorOptions {
  /** The Business Key the reader holds for the business it wants to reach. The reader checked it (Part 1). Never a permit. */
  signer?: { keyDigest: string; publicKey: { x: string; y: string } };
  /** The https URL the reader got the file from. Left out: the row `served_at` is not checked. */
  fetchedFrom?: string;
  /** The reader's clock, a NumericDate. Left out: the row `time` is not checked. */
  now?: number;
  /** The latest `iat` of a door file of this business that the reader has read before. A file with an earlier `iat` is refused (`door_replaced`). */
  heldIat?: number;
  subtle?: SubtleCrypto;
}
/** @experimental */
export type DoorResult =
  | { ok: true; code: 'ok'; from: string; /** null: the business takes no HTTP calls (`takes.bindings` holds no `http`). */ door: string | null; key: string; takes: DoorTakes; /** true: one of versions, kinds and bindings holds no value that this version knows: the door takes nothing from this reader. */ takesNothing: boolean; /** true: `takes.kinds` of the file holds `cancel`: the door takes a cancel note (Part 2 clause 9.1, version 1, draft). */ takesCancel: boolean; standing: DoorStanding[]; iat: number; exp: number; complete: boolean; notChecked: DoorRowNotChecked[] }
  | { ok: false; code: Exclude<DoorCode, 'ok'>; rule: string; detail: string };
/**
 * The first check that did not pass, or the file's content. It reads no network and holds no key.
 * @experimental
 */
export function checkDoor(compact: unknown, options?: DoorOptions): Promise<DoorResult>;
/**
 * Part 11 OBT-TRM-6.1-09: what a business holds after it asked for a receiver's door file. `fetched`: the status and
 * the body as the address answered, or null when there was no answer. `versions`: the versions of a FIRST step that
 * it may send there: those the file names; [0] with no door file (404, 410 at the well-known place of an https
 * host); none while the file is not read. `options`: those of checkDoor, with `fetchedFrom` (the URL the business
 * asked) and `now` given: either left out is a TypeError. `ownVersions`: what the caller's own door file names in
 * `takes.versions`; then `versions` holds only the versions that both take, and none in common gives
 * `why: 'no_version_in_common'`.
 * @experimental
 */
export type DoorOutcome =
  | { read: 'door'; versions: number[]; door: Extract<DoorResult, { ok: true }>; why: null | 'no_version_in_common' | 'takes_nothing' }
  | { read: 'no_door_file'; versions: [0] | []; door: null; why: null | 'no_version_in_common' }
  | { read: 'not_read'; versions: []; door: Extract<DoorResult, { ok: false }> | null; why: string };
/** @experimental */
export function doorOutcomeOf(fetched: { status: number; body?: unknown } | null | undefined, options: DoorOptions & { fetchedFrom: string; now: number; ownVersions?: number[] }): Promise<DoorOutcome>;
/**
 * The entries of `standing` that price one call: an HTTP call by its URL, an MCP tool or an A2A skill by its name.
 * When entries with different `for` texts match, the longest text counts. An empty list: no entry prices the call.
 * @experimental
 */
export function standingFor(standing: readonly DoorStanding[], call: { url: string } | { name: string }): DoorStanding[];
/**
 * The `from` and the `key` of a file in its form. NOT proven: the signature is not checked.
 * @experimental
 */
export function peekDoor(compact: unknown): { ok: true; code: 'ok'; from: string; key: string } | { ok: false; code: 'not_compact' | 'bad_base64url' | 'not_json' | 'bad_header' | 'bad_payload'; rule: string; detail: string };
/** @experimental */
export const DOOR_TYP: 'obt-door+jwt';
/**
 * The names of the top level of a door file: `iat` and `exp`. Every other member is a member of `obt` (OBT Part 0, the naming rule).
 * @experimental
 */
export const DOOR_TOP: readonly ['iat', 'exp'];
/** @experimental */
export const DOOR_PATH: '/.well-known/obt-door';
/** @experimental */
export const DOOR_MAX_LIFE: 2592000;
/** @experimental */
export const DOOR_MAX_CHARS: 65536;
/** @experimental */
export const DOOR_KINDS: readonly DoorKind[];
/** @experimental */
export const DOOR_BINDINGS: readonly DoorBinding[];
/** @experimental */
export const DOOR_VERSIONS: readonly [0, 1];
/** @experimental */
export const DOOR_CODES: Readonly<Record<DoorCode, string | null>>;
/**
 * The value of `takes.kinds` that says that the door takes a cancel note.
 * @experimental
 */
export const DOOR_CANCEL: 'cancel';
