// The status list of a standing step (OBT Part 11 clause 10: OBT-TRM-10-02 to 10-06).
//
// A standing step may name a status entry (`status`: { status_list: { idx, uri } }, 5.3-11), so that its seller can
// end the offer before its `until`. The list is a Token Status List token with 4 bits per entry, signed with the
// holder key of the Business Key that the standing step's `from` names, with no certificate (10-02).
//
//   standingStatusAt(token, { status, publicKey, at, subtle })
//     token      the list, as served: compact, nothing before or after it (Part 3 OBT-RCP-9.3-01)
//     status     the `status` member of the standing step
//     publicKey  the holder key of the seller's Business Key (its `cnf.jwk`), which the reader holds to check the step
//     at         a NumericDate: for 10-05 the time at which the seller got the order; for 10-06 (a buyer before it
//                orders) the buyer's time now
//   It answers { inForce, value, iat, exp, ttl, detail } (`ttl`: the list's own; a buyer that keeps the list relies on
//   it for at most that long after it read it: statusListUsable of index.mjs):
//     inForce true    the list was in force at `at` (its `iat` passed, its `exp` not) and shows the entry 0x00
//     inForce false   the list was in force at `at` and shows any other value (10-03: 0x01, the seller ended the
//                     offer; 0x0C, a newer standing step replaced it; any other value is "not in force")
//     inForce null    the list gives no answer for `at`: it cannot be read, it is not the seller's, it expired, or it
//                     was issued after `at`. `value` is then null. 10-06: "A list it cannot read gives no answer".
// A list that was issued after `at` does not count, also when it shows 0x00: 10-05 asks a list in force at that time,
// and the life of a list is the seller's risk. (A permit's list is read otherwise: Part 2 OBT-PMT-8.4-01.)
// The reader reads the whole list that it was given and asks nobody about one entry (10-06).
// A TypeError is for the caller's own parts only (`at`). A token, a `status` and a key from outside never make one.
import { readHolderStatusList } from './permit.mjs';
import { subtleOf } from './webCrypto.mjs';

/** Part 11 OBT-TRM-10-02: a standing step's status list has 4 bits per entry (Part 3 OBT-RCP-9.3-01). */
export const STANDING_STATUS_BITS = 4;
/** Part 11 OBT-TRM-10-03: the one value of an entry that is "in force". */
export const STANDING_IN_FORCE = 0x00;

const WORDS = Object.freeze({
  rule: 'Part 11 OBT-TRM-10-02', bitsRule: 'Part 11 OBT-TRM-10-02',
  signer: 'the holder key of the Business Key that the standing step\'s `from` names', entry: 'the standing step\'s index',
});
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const none = (detail, times = {}) => ({ inForce: null, value: null, iat: times.iat ?? null, exp: times.exp ?? null, ttl: times.ttl ?? null, detail });
const iso = (seconds) => new Date(seconds * 1000).toISOString();

export async function standingStatusAt(token, options = {}) {
  const { status, publicKey, at, subtle = subtleOf() } = options;
  if (!Number.isSafeInteger(at) || at < 0 || at > 253402300799) throw new TypeError('at is a NumericDate: the time for which the list is read');
  const entry = isObject(status) ? status.status_list : undefined;
  // The address is held here: a list with no `sub` would else be "the list of no address". The reader holds the index.
  if (!isObject(entry) || typeof entry.uri !== 'string') return none('the standing step names no status entry (OBT-TRM-5.3-11)');
  if (typeof token !== 'string') return none('no status list token');
  let read;
  try {
    read = await readHolderStatusList(subtle, token, { uri: entry.uri, idx: entry.idx, holderJwk: isObject(publicKey) ? publicKey : {}, now: new Date(at * 1000), bits: STANDING_STATUS_BITS, words: WORDS });
  } catch (e) { return none(`the status list cannot be read: ${e.message}`); }
  if (!read.ok) return none(read.detail);
  if (read.expired) return none(read.detail, read);
  // "In force" (10-05): its `iat` passed. A list that the seller signed later says nothing of that time.
  if (read.iat > at) return none(`the status list was issued at ${iso(read.iat)}, after ${iso(at)}: a list issued later does not count (OBT-TRM-10-05)`, read);
  const inForce = read.value === STANDING_IN_FORCE;
  return { inForce, value: read.value, iat: read.iat, exp: read.exp, ttl: read.ttl, detail: `the entry shows 0x${read.value.toString(16).padStart(2, '0').toUpperCase()} on the list of ${iso(read.iat)}, in force until ${iso(read.exp)}` };
}
