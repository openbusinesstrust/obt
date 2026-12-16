import type { SubtleCrypto } from './webCrypto.mjs';
/** Part 11 OBT-TRM-10-02: a standing step's status list has 4 bits per entry. */
export const STANDING_STATUS_BITS: 4;
/** Part 11 OBT-TRM-10-03: the one value of an entry that is "in force". */
export const STANDING_IN_FORCE: 0;
export interface StandingStatusOptions {
  /** The `status` member of the standing step: `{ status_list: { idx, uri } }` (OBT-TRM-5.3-11). */
  status: unknown;
  /** The holder key of the seller's Business Key (its `cnf.jwk`). */
  publicKey: unknown;
  /** A NumericDate: the time at which the seller got the order (10-05), or the buyer's time now (10-06). */
  at: number;
  subtle?: SubtleCrypto;
}
export interface StandingStatus {
  /** true: in force at `at` and 0x00. false: in force at `at` and another value. null: the list gives no answer for `at`. */
  inForce: boolean | null;
  value: number | null;
  iat: number | null;
  exp: number | null;
  /** The list's `ttl`: a reader that keeps the list relies on it for at most that long after its read (`statusListUsable`). */
  ttl: number | null;
  detail: string;
}
/**
 * The status entry of a standing step on its seller's list, for the time `at` (Part 11 OBT-TRM-10-02 to 10-06). A
 * list that was issued after `at` does not count. A TypeError only for `at`.
 */
export function standingStatusAt(token: unknown, options: StandingStatusOptions): Promise<StandingStatus>;
