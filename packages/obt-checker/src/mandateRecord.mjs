// DRAFT. The decision record of a mandate (OBT Part 2 clause 11.3), read one way: the replay (./mandateReplay) and
// the AuthZEN decision point (./authzen) both read a record with these functions, so a decision point never reads a
// record otherwise than the replay that later judges it (except an approval object that is not base64url, which the
// decision point sets aside, `unreadApprovals`). Not an entry point of the package: no `exports` path names
// it, and it may change with any release.
//
// readRecordParts(exported, { rules, subtle, unreadApprovals })
//                                                 11.3-08 (1) to (4) but the walk: the versions and who approved
//                                                 each, the approval records by digest, the entries (each held to
//                                                 the chain of 11.3-02), the kept steps and the steps not sent. The
//                                                 export's form (Annex A.4) is the caller's to hold first.
//                                                 `unreadApprovals`: `refuse` (the replay) or `setAside` (the
//                                                 decision point) for an approval object that is not base64url.
// readEntry(item, chain, { rules, subtle })       one item of `record`, read against the chain so far (11.3-02).
// recordWalker(parts, { subtle, onSigned })       the walk of 11.3-08 (4), one entry at a time: what is in force,
//                                                 the facts, the checks, the approvals, the lapses and the signings,
//                                                 and what a check reads of the steps that count (11.2-22). A version
//                                                 that an approval object names with a step (its `oneTouch`) is held
//                                                 to 12-12 when its `mandate` entry puts it in force (wideningFaultOf),
//                                                 and to the members and the rules of 12-12 alone when its step's
//                                                 check lies before the start of a record from a start: the version
//                                                 the start names and each one before it, at the start, and the one
//                                                 that replaces the start's when the export shows no check of its
//                                                 step, or no `approved` entry for it and no fact of it (12-13).
// questionOf(v, k, at, facts, history, kept)      the question of the check of 11.2 for a step checked at `at`.
// approverOf({ ... })                             the approver that an approval record names for a step, or null.
//
// Each refusal is { ok: false, code, detail }, with a code of the replay (REPLAY_EXPORT_CODES, or a step's code).
//
// WHAT IS REFUSED WHOLE, AND WHAT IS SET ASIDE (11.3-12). What every step rests on is refused whole: the versions and
// their approval, and the chain of the record (each line, its `seq`, `prev` and `at`, the `mandate` entries). A fault
// in what one step rests on is set aside: an entry whose own members break 11.3-03 or 11.3-04 while the chain holds,
// a kept step or a step not sent that is no step of Part 11, an approval record whose object is not I-JSON. Each is
// named in `setAside`; an entry set aside is read as an entry left out, at its own time; the step that it names is
// `broken` when the fault is in the business's own entries. An entry set aside never takes a step out of the check of
// a version (12-12): honest software writes none (11.4-13), so it is no way to switch that check off. An approval object that is not base64url is refused whole
// by the replay (11.3-08 (1)); the decision point, which reads no export, sets it aside (11.4-08, `unreadApprovals`).
import { parseIJson } from './iJson.mjs';
import { failuresOfRules } from './obtClaim.mjs';
import { b64urlToBytes, bytesToB64url } from './index.mjs';
import { checkApproval } from './approval.mjs';
import { stepDigestOf, STEP_TYPS, version1OnlyOf, stepClaimsOf, IAT_TOLERANCE } from './step.mjs';
import { checkMandate, inWindowOf, isHalt, payCommitmentOf, signerOf as stepSignerOf, wideningFaultOf } from './mandate.mjs';

/** The operands that read a total or a count of the steps that count (11.2-22). */
export const TOTALS = new Set(['obt:monthTotal', 'obt:dayTotal', 'obt:monthCount', 'obt:dayCount', 'obt:hourCount']);
export const constraintsOf = (m) => [...(m.permission ?? []), ...(m.prohibition ?? [])].flatMap((r) => r.constraint ?? []);

const enc = new TextEncoder();
const sha256 = async (subtle, bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
const no = (code, detail) => ({ ok: false, code, detail });
const json = (bytes) => parseIJson(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
const bytesOf = (b64) => { try { return b64urlToBytes(b64); } catch { return null; } };
/**
 * Does the header of a step (the first part of its compact form, or of its signing input) name version 1? Only such a
 * header lets a member of version 1 through: a header that names version 0, another `typ`, or that is not read, names
 * no version 1.
 */
const isVersion1 = (text) => { try { const h = json(b64urlToBytes(text.split('.')[0])); return h !== null && typeof h === 'object' && typeof h.typ === 'string' && Object.hasOwn(STEP_TYPS, h.typ) && STEP_TYPS[h.typ] === 1; } catch { return false; } };
/** JSON with every object's members in the order of their names: two values with the same members compare equal. */
const canonical = (v) => (Array.isArray(v) ? `[${v.map(canonical).join(',')}]`
  : v !== null && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`
    : JSON.stringify(v));

/**
 * A chain read from its start: the next item is entry `count + 1`. `leftOut`: the entries so far that the replay
 * cannot tie to a step (left out, or set aside with no step it can read): an entry between a check and its signing is
 * read so (11.3-08 (6), (7)). `start`: { seq, at } of the first entry when the record starts at a `mandate` entry after
 * entry 1 (11.3-06), else null.
 */
export const newChain = () => ({ count: 0, prev: null, leftOut: 0, lastAt: -Infinity, start: null });

const DIGEST = /^sha256:[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;
const LAST_TIME = 253402300799;
/**
 * The members that place an entry in the chain (11.3-02, 11.3-03): read before the rest of its form, so that an entry
 * whose other members break 11.3-03 is set aside while the chain holds (11.3-12). A fault here is the chain's.
 */
const headFaultOf = (e) => {
  if (e === null || typeof e !== 'object' || Array.isArray(e)) return 'is not a JSON object';
  if (!Number.isSafeInteger(e.seq) || e.seq < 1) return 'has no seq';
  if (!Number.isSafeInteger(e.at) || e.at < 0 || e.at > LAST_TIME) return 'has no at';
  if (e.seq > 1 && !(typeof e.prev === 'string' && DIGEST.test(e.prev))) return 'has no prev';
  if (typeof e.event !== 'string') return 'has no event';
  return null;
};

/**
 * OBT-PMT-11.3-02 and 11.3-03: one item of `record`, read against the chain so far: an entry's text, or
 * { left_out: <its digest> }. The entry has its members, `leftOutBefore` (the entries before it that the replay cannot
 * tie to a step) and `entryDigest` (the digest of its bytes: the `prev` of the entry after it); null for an entry left
 * out. An entry whose place in the chain holds but whose other members break 11.3-03 is `setAside` (11.3-12): { seq,
 * at, step (the step digest it names, or null), detail }; a `mandate` entry is never set aside.
 */
export async function readEntry(item, chain, { rules, subtle }) {
  let i = chain.count;
  chain.count += 1;
  if (typeof item !== 'string') { chain.prev = item.left_out; chain.leftOut += 1; return { ok: true, entry: null }; }
  if (item.includes('\n')) return no('bad_record', `entry ${i + 1} holds a line feed`);
  const bytes = enc.encode(item);
  let e;
  try { e = json(bytes); } catch (err) { return no('bad_record', `entry ${i + 1} is not I-JSON: ${err.message}`); }
  const head = headFaultOf(e);
  if (head !== null) return no('bad_record', `entry ${i + 1} ${head}`);
  // A record from a start (11.3-06): its first item is a `mandate` entry after entry 1, whose `prev` names an entry the
  // export does not hold. The chain is read from there.
  const isStart = i === 0 && e.seq > 1;
  if (isStart) {
    if (e.event !== 'mandate') return no('bad_record', `the record starts at entry ${e.seq}, which is not a mandate entry (11.3-06)`);
    i = e.seq - 1; chain.count = e.seq; chain.start = { seq: e.seq, at: e.at };
  }
  if (e.seq !== i + 1) return no('bad_record', `entry ${i + 1} says seq ${e.seq}`);
  if (i > 0 && !isStart && e.prev !== chain.prev) return no('bad_record', `entry ${i + 1}'s prev is not the digest of entry ${i}`);
  if (e.at < chain.lastAt) return no('bad_record', `entry ${i + 1}'s at goes back`);
  const data = failuresOfRules(() => rules.checkRecordEntryData(e), 'the rules could not be run on this entry');
  if (data.length > 0 && e.event === 'mandate') return no('bad_record', `entry ${i + 1}: ${data.join('; ')}`);
  chain.lastAt = e.at;
  chain.prev = `sha256:${bytesToB64url(await sha256(subtle, bytes))}`;
  if (data.length > 0) {
    const step = typeof e.step === 'string' && DIGEST.test(e.step) ? e.step : null;
    if (step === null) chain.leftOut += 1;
    const approval = e.event === 'approved' && typeof e.approval === 'string' ? { approval: e.approval } : {};
    return { ok: true, entry: null, setAside: { seq: e.seq, at: e.at, event: e.event, step, ...approval, detail: `entry ${i + 1} breaks 11.3-03: ${data.join('; ')}` } };
  }
  return { ok: true, entry: { ...e, leftOutBefore: chain.leftOut, entryDigest: chain.prev } };
}

/**
 * OBT-PMT-11.3-08 (1) to (4), but the walk: the parts of an export whose form (Annex A.4) holds. `unreadApprovals`
 * 'setAside' (the decision point, 11.4-08): an approval object that is not base64url is set aside, as one that is not
 * I-JSON, and the record is read on; the replay's default, 'refuse', gives `bad_export` (11.3-08 (1)).
 */
export async function readRecordParts(exported, { rules, subtle, unreadApprovals = 'refuse' }) {
  // (1) The mandate versions, from the first: each one of 11.2; each later one names the one before it (its digest and
  // its uid); a halt changes the rules only (11.2-27).
  // The export's form first, wherever the fault lies (11.3-08 (1) before (2)): each version text and each approval
  // object is base64url, else no digest can be read.
  const texts = [];
  for (const [i, b64] of exported.mandates.entries()) {
    const bytes = bytesOf(b64);
    if (!bytes) return no('bad_export', `version ${i + 1} is not base64url`);
    texts.push(bytes);
  }
  const objects = [];
  for (const [i, record] of exported.approvals.entries()) {
    const raw = bytesOf(record.approval);
    if (!raw && unreadApprovals !== 'setAside') return no('bad_export', `the approval object of record ${i + 1} is not base64url`);
    objects.push(raw ?? null);
  }
  const versions = [];
  for (const [i, bytes] of texts.entries()) {
    const m = await checkMandate(bytes, { rules: rules.checkMandateData, subtle });
    if (!m.ok) return no('bad_mandate', `version ${i + 1}: ${m.code}: ${m.detail}`);
    const before = versions[i - 1];
    if (i === 0 && m.mandate['obt:replaces'] !== undefined) return no('bad_mandate', 'the first version names a version it replaces');
    if (i > 0 && (m.mandate['obt:replaces'] !== before.digest || m.mandate['dct:replaces'] !== before.mandate.uid)) {
      return no('bad_mandate', `version ${i + 1} does not name version ${i} in obt:replaces and dct:replaces`);
    }
    if (i > 0 && isHalt(m.mandate)) {
      for (const member of ['assigner', 'obt:approvers', 'obt:approvalsNeeded', 'obt:onSilence']) {
        if (canonical(m.mandate[member]) !== canonical(before.mandate[member])) return no('bad_mandate', `version ${i + 1} is a halt that changes ${member}`);
      }
    }
    versions.push({ bytes, mandate: m.mandate, digest: m.digest });
  }
  // The approval records: each one's object read once, so a record is tried only for what it names.
  // An object that is not I-JSON is set aside, and named (11.3-12): no record of it passes 12-07, so a step that an
  // `approved` entry names it for has no approval by it.
  const setAside = [];
  const records = [];
  const approvalByDigest = new Map();
  for (const [item, record] of exported.approvals.entries()) {
    const raw = objects[item];
    if (raw === null) {
      // The decision point only (11.4-08): no record of it passes 12-07, so it can approve no version and no step.
      setAside.push({ part: 'approvals', item, detail: 'the approval object is not base64url' });
      continue;
    }
    let object;
    try { object = json(raw); } catch {
      setAside.push({ part: 'approvals', item, detail: 'the approval object is not I-JSON' });
      continue;
    }
    const names = new Set(Array.isArray(object?.steps) ? object.steps.map((x) => x?.step) : []);
    // One approval object may carry several records: each is one approver's (12.4), over the same bytes, so the same
    // digest. Every record of a digest is kept: the one of an approver the answer names may be any of them.
    const d = `sha256:${bytesToB64url(await sha256(subtle, raw))}`;
    records.push({ record, time: object?.time, names, digest: d });
    approvalByDigest.set(d, [...(approvalByDigest.get(d) ?? []), { record, names, time: object?.time }]);
  }
  // (2) Who approved each version (11-08): the first, an approver it names; a later one, approvers of the one before it,
  // one for a halt, else as many as that one's obt:approvalsNeeded. In force from the time the last needed one approved.
  // `oneTouch`: each approval that names the version with a step (12-13), { digest, approver, steps }: the version
  // is then the one that 12-12 makes for one of those steps, held when the version comes into force (recordWalker).
  const versionDigests = new Set(versions.map((x) => x.digest));
  for (const [i, v] of versions.entries()) {
    const deciding = i === 0 ? v.mandate : versions[i - 1].mandate;
    const needed = i === 0 || isHalt(v.mandate) ? 1 : deciding['obt:approvalsNeeded'];
    const approvedBy = new Map();
    v.oneTouch = [];
    for (const { record, time, names, digest } of records) {
      if (!names.has(v.digest)) continue;
      const steps = [...names].filter((n) => typeof n === 'string' && DIGEST.test(n));
      for (const a of deciding['obt:approvers']) {
        const r = await checkApproval(record, { mandate: v.bytes }, { publicKey: a['obt:publicKey'], origin: a['obt:origin'], rpId: a['obt:rpId'], subtle });
        if (r.ok && (!approvedBy.has(a.uid) || approvedBy.get(a.uid) > time)) approvedBy.set(a.uid, time);
        // `time`: when the approver approved (12-01); `versions`: how many versions of the export the object names.
        if (r.ok && steps.length > 0) v.oneTouch.push({ digest, approver: a.uid, steps, time, versions: [...names].filter((n) => versionDigests.has(n)).length });
      }
    }
    if (approvedBy.size < needed) return no('version_not_approved', `version ${i + 1} has ${approvedBy.size} approval(s) of the ${needed} it needs`);
    v.approvedAt = [...approvedBy.values()].sort((x, y) => x - y)[needed - 1];
  }
  const versionOf = new Map(versions.map((v) => [v.digest, v]));
  const businesses = new Set(versions.map((v) => v.mandate.assigner));

  // (3) The decision record: each entry one line of I-JSON of its kind; `seq` from 1; each `prev` the digest of the
  // entry before; `at` never goes back.
  const chain = newChain();
  const entries = [];
  for (const item of exported.record) {
    const r = await readEntry(item, chain, { rules, subtle });
    if (!r.ok) return r;
    entries.push(r.setAside !== undefined ? { setAside: r.setAside } : r.entry);
  }

  // The kept steps, by step digest: each a step of Part 11 (its data rules, 9-02), else the export cannot be read.
  // A kept step that is no step of Part 11 is set aside: read as a step the export does not keep (11.3-12).
  const kept = new Map();
  for (const [item, k] of exported.kept.entries()) {
    const payload = stepPayloadOf(k.step, rules);
    if (typeof payload === 'string') { setAside.push({ part: 'kept', item, detail: `the kept step is not a step of Part 11: ${payload}` }); continue; }
    kept.set(await stepDigestOf(k.step, subtle), { compact: k.step, payload, at: k.at });
  }
  // The steps that a check answered `yes` or `ask` and that the business never sent (`not_sent`), by step digest: each
  // as its signing input, for it has no signature that left the business. With them the export holds every step that
  // counts in a total (11.2-22): a `checked` entry that says `yes` or `ask` for a step the export does not hold is no
  // export a replay can read (below). A step is kept (it was sent or received) or not sent, never both.
  const notSent = new Map();
  for (const [item, text] of (exported.not_sent ?? []).entries()) {
    const payload = stepPayloadOf(text, rules);
    if (typeof payload === 'string') { setAside.push({ part: 'not_sent', item, detail: `the step is not a step of Part 11: ${payload}` }); continue; }
    const digest = `sha256:${bytesToB64url(await sha256(subtle, enc.encode(text)))}`; // the step digest: over the signing input (Part 11 6.2-01)
    // A step is kept (it was sent or received) or not sent, never both: the kept one is read.
    if (kept.has(digest)) { setAside.push({ part: 'not_sent', item, detail: 'the export also keeps the step as sent or received' }); continue; }
    notSent.set(digest, { payload });
  }

  return { ok: true, versions, versionOf, businesses, records, approvalByDigest, entries, chain, kept, notSent, setAside };
}

/**
 * The claims of a step (its compact form, or its signing input) as one flat object, held to the data rules of Part 11
 * (9-02): the payload, or a string that says why it is no step of Part 11.
 */
function stepPayloadOf(text, rules) {
  let signed;
  try { signed = json(b64urlToBytes(text.split('.')[1])); } catch { return 'its payload is not I-JSON'; }
  // The data rules on the payload as signed; the claims are then one flat object (step.mjs).
  const claims = stepClaimsOf(signed, rules.checkStepClaims);
  if (!claims.ok) return claims.failures[0];
  if (!isVersion1(text) && version1OnlyOf(claims.claims) !== null) return version1OnlyOf(claims.claims);
  return claims.claims;
}

/**
 * OBT-PMT-11.3-08 (4): the walk of the decision record, one item at a time (an entry, null for an entry left out, or
 * { setAside } for one that readEntry set aside). `add` gives null, a refusal of the whole record ({ ok: false }), or
 * { ok: true, setAside } for an entry set aside here (11.3-12). `onSigned`, when given, is called for each `signed`
 * entry with the step and what its check read (the replay judges it there). The maps hold what the entries so far
 * say; `readBy` is what a check at a `seq` reads of the steps that count, and `hiddenFor` whether a total of an
 * operand at a check may read an entry that the replay cannot read.
 */
export function recordWalker(parts, { subtle, onSigned = null } = {}) {
  const { versions, versionOf, businesses, kept, notSent, approvalByDigest } = parts;
  let inForce = null;
  let nextVersion = 0;
  /** The entries set aside in the walk (11.3-12), in the order of the record. */
  const setAside = [];
  /** The steps whose own entries break 11.3-03 or 11.3-04: never `ok` (the replay's `bad_entry`), never signed. */
  const broken = new Set();
  /** A step's digest -> the seq of its first `signed` entry that was set aside (11.3-12): the business signed it. */
  const signedSetAside = new Map();
  /** Each step that an entry set aside names (11.3-12): the decision point never signs it (11.4-07). */
  const namedSetAside = new Set();
  /**
   * Each step that a `fact` or a `checked` entry of the record names, set aside or not. Each fact of a step comes before
   * its first check (11-15), and a check before its approval and its signing (11.3-04): in a record from a start, a step
   * with such an entry was checked after the start, so its check is in the record, or the export lacks it. Only a step
   * with no such entry can have its check before the start (11.3-08 (4), (5)).
   */
  const checkedAfterStart = new Set();
  /**
   * The steps that a `fact` entry ANYWHERE in the export names (one set aside too, when its `step` can be read). Each
   * fact of a step is logged before its first check (11-15): a step that has one, before or after a `mandate` entry,
   * has every check and every `approved` entry in the export (11.3-08 (4)).
   */
  const factsInExport = new Set();
  for (const x of parts.entries ?? []) {
    const e = x?.setAside ?? x;
    if (e !== null && typeof e === 'object' && e.event === 'fact' && typeof e.step === 'string') factsInExport.add(e.step);
  }
  /**
   * A step's digest -> the `seq` of its first `approved` entry, set aside or not, whose `approval` names no approval
   * object that the export holds, or cannot be read: the export lacks that object (11.3-06), so the first `approved`
   * entry of a one touch may be that one (11.3-08 (4)).
   */
  const unknownApproved = new Map();
  /** A step's digest -> the `seq` of its first `lapsed` entry, set aside or not: 12-13 logs no `approved` entry after it. */
  const lapsedAny = new Map();
  /**
   * A record from a start whose version is not the latest that the export holds approved at the start's `at`: a later
   * version may have been in force before the start (11.3-08 (4)). A step checked under the start's version is then
   * `not_checked`, but for a `no` it signed.
   */
  let startVersion = null;
  /** The index of the version that the start names, in a record from a start; else null. */
  let startIndex = null;
  /**
   * The entries that the replay cannot read: left out, or set aside. Each { seq, bound }: `bound` is the latest time it
   * can hold. A set-aside entry's is its own `at`; a left-out entry's is the `at` of the next entry that the export
   * holds (times never go back, 11.3-02), null until that entry is read.
   */
  const gaps = [];
  let lastSeq = 0;
  /** A step's digest -> { seq, at } of the first entry that names it: no entry is more than 300 s before its iat (11.3-04). */
  const firstOf = new Map();
  /** The `mandate` entries read, { seq, at }, in order: where a later export may start (11.3-06). */
  const mandateEntries = [];
  const facts = new Map();
  const checked = new Map();
  const approved = new Map();
  /**
   * `${step} ${approval digest}` -> the first `approved` entry that names that approval for the step, set aside or not:
   * { seq, setAside, check, checkSetAside, seen }. `check`: the step's latest check before it; `checkSetAside`: that
   * check is set aside (11.3-12), so the export lacks it; `seen`: the export holds a fact or a check of the step before
   * it, set aside or not.
   */
  const approvedCheck = new Map();
  /** The steps whose latest `checked` entry so far is set aside (11.3-12). */
  const checkSetAside = new Set();
  const lapsed = new Map(); // a step's digest -> the seq of its first `lapsed` entry
  const signedAt = new Map(); // a step's digest -> the seq of its first `signed` entry
  // OBT-PMT-11.2-22: the steps that count, in the order of the record: a step's digest -> the `seq` and the `at` of
  // EACH of its `checked` entries that say `yes` or `ask`, signed or not. A step that waits for an approval holds its
  // amount.
  const counted = new Map();
  /**
   * What a check reads of the steps that count: those checked before it in the record and not lapsed before it, the
   * step under check left out (the check adds it). The record's ORDER decides "before", not the time alone: the
   * software cannot have read an entry that it wrote later, and two entries may hold one second.
   *
   * A step that was checked more than once counts once, with the time of its LATEST such check before this one. The
   * 300 seconds between a step's `iat` and its check bind the last check alone, so a first check may lie well after
   * the step's `iat`, or (against 11.3-04) before it: with the first check's time such a step could be in no total of
   * the month in which it was signed. The record's times never go back, so the latest check is in a window whenever
   * any check of the step is.
   *
   * A step the business SIGNED before this check counts whatever the record says of a lapse: it was sent, and its
   * money is committed. (Such a step is a breach itself: "a lapsed step is never signed", 11.3-04.) So a `lapsed`
   * entry never frees the amount of a step that was sent.
   *
   * `history`: the steps of the business that commit it to pay, each from its step in the export (kept, or not
   * sent). `unknown`: an `accept` whose answered step the export lacks: the replay cannot say how much it commits the
   * business to pay. (A step that counts and that the export does not hold at all is `bad_export`, above.)
   */
  const readBy = (check) => {
    const history = [];
    const unknown = [];
    const countedSteps = []; // the same steps as `history`, by digest: for what a total rests on
    for (const [digest, checks] of counted) {
      if (checks[0].seq >= check.seq) break; // `counted` is in the order of each step's first such check
      if (digest === check.step) continue;
      const sent = (signedAt.get(digest) ?? Infinity) < check.seq;
      if (!sent && (lapsed.get(digest) ?? Infinity) < check.seq) continue;
      let latest = checks[0];
      for (const x of checks) if (x.seq < check.seq) latest = x;
      const k = kept.get(digest) ?? notSent.get(digest);
      if (k && !businesses.has(k.payload.from)) continue; // a step it received is no step of the business
      const answered = k?.payload.kind === 'accept' ? kept.get(k.payload.answers)?.payload : undefined;
      if (!k) continue; // not reached: a step that counts is in the export, or the export was refused
      if (k.payload.kind === 'accept' && !answered) { unknown.push(latest.at); continue; }
      const p = payCommitmentOf(k.payload, answered);
      if (p.pays) { history.push({ time: latest.at, amount: p.amount, currency: p.currency }); countedSteps.push({ step: digest, time: latest.at }); }
    }
    return { history, unknown, countedSteps };
  };
  /** For a step whose check read a total or a count: the digests that each such operand counts at that check. */
  const totalsRead = new Map();
  const readsOf = (check, k, { countedSteps, unknown }) => {
    const v = versionOf.get(check.mandate);
    if (!v) return [];
    const operands = [...new Set(constraintsOf(v.mandate).map((x) => x.leftOperand).filter((operand) => TOTALS.has(operand)))];
    const answered = k.payload.kind === 'accept' ? kept.get(k.payload.answers)?.payload : undefined;
    const own = payCommitmentOf(k.payload, answered).pays ? [check.step] : [];
    // Not complete: an entry before the check that the replay cannot read may lie in the window (it may hold a step
    // that counts), or a step in the window is an accept of a step that the export lacks (its money is unknown): the
    // same two cases as `not_checked` reads.
    return operands.map((operand) => ({ operand, steps: [...countedSteps.filter((h) => inWindowOf(operand, h.time, check.at)).map((h) => h.step), ...own],
      complete: !hiddenFor(operand, check) && !unknown.some((at) => inWindowOf(operand, at, check.at)) }));
  };
  /**
   * May the total or the count of `operand`, read by a check (its `seq` and `at`), hold an entry that the replay cannot
   * read? A gap before the check whose time can be in the window (11.2-22): its money or its lapse is unknown.
   */
  const hiddenFor = (operand, check) => gaps.some((g) => g.seq < check.seq && (g.bound === null || inWindowOf(operand, g.bound, check.at)));
  const factsOf = (d) => { if (!facts.has(d)) facts.set(d, { keys: new Map(), quotes: null, outside: {} }); return facts.get(d); };
  /** An entry set aside here: read as an entry left out at its own time (11.3-12). */
  const setAsideEntry = (e, detail, isBroken) => {
    const item = { part: 'record', seq: e.seq, step: e.step, detail: `entry ${e.seq}: ${detail}` };
    setAside.push(item);
    gaps.push({ seq: e.seq, bound: e.at });
    if (isBroken) broken.add(e.step);
    namedSetAside.add(e.step);
    if (e.event === 'checked') checkSetAside.add(e.step);
    if (e.event === 'signed' && !signedSetAside.has(e.step)) signedSetAside.set(e.step, e.seq);
    if (e.event === 'lapsed' && !lapsedAny.has(e.step)) lapsedAny.set(e.step, e.seq);
    return { ok: true, setAside: item };
  };
  /** The time of an entry that the export holds bounds each entry left out before it. */
  const timeIs = (at) => { for (const g of gaps) if (g.bound === null) g.bound = at; };
  /**
   * 11.3-08 (4), 12-12: when the version `versions[i]` comes into force and approval objects name it with a step
   * (12-13), each object whose record passes 12-07 for an approver of the version it replaces (11-08), it is, for EACH
   * such object, the version that 12-12 makes for one of the object's steps and the approver of one of its records.
   * The check of a step is anchored per step and version: the step's latest check before the first `approved` entry,
   * before the version's `mandate` entry, that names for the step any object that names this version with it, which
   * 12-13 asks before that `mandate` entry. So an object received later over the same step reads the same check; an
   * object that names the version with another step needs an `approved` entry of its own. An object that names a step
   * with two versions of the export is `bad_mandate`: 12-12 makes one version from a check; so is one that names the
   * first version with a step. It answers null when the version is 12-12's, else why not. The replay needs the step and
   * the step it answers in every export, whatever its start (11.3-06, 11.3-07), and the `approved` entry and the check
   * when the record can hold them: an export that lacks them is `bad_mandate`. An entry set aside (11.3-12) takes no
   * step out of this check: when that first `approved` entry, or the step's latest check before it, is set aside, the
   * export lacks it. The check lies before the start of a record from a start for the version that the start names and
   * each one before it (`early`), and for the version that replaces the start's when: the export holds that `approved`
   * entry and no `fact` and no `checked` entry of the step before it; or it holds no such entry and no `fact` of the
   * step (a fact is logged before the step's first check, 11-15); in each case with the step's `iat` at most 300 s
   * after the start (11.3-04). Without that entry, the whole record, or one that shows a fact of the step, is
   * `bad_mandate`. The object's `time` places nothing: the software's clock can step back, and the record's `at` cannot
   * (11.4-13). A version that replaces one put in force after the start has its check after the start, in the export.
   * Where the check lies before the start, the object is held to the members and the rules of 12-12 alone
   * (wideningFaultOf with `lateTime`, at `at`, a time at or after the check): what needs the check (the permission that
   * 12-12 picks, the answer `yes`) is not held, and by 12.5 NOTE such a version still turns only an `ask` into a `yes`.
   * So a record from a start can pass where the whole record is `bad_mandate`. The facts and the steps that count of a
   * check decide the permission that 12-12 picks and the answer `yes`: they are read only when the replay can read them
   * whole, as for the check itself (11.3-08 (6)).
   */
  /**
   * The anchor of a step for a version (11.3-08 (4)): the first `approved` entry so far, set aside or not, that names
   * for the step an object that names this version with it and whose record passes 12-07 for it (`oneTouch`).
   */
  const anchorOf = (v, s) => {
    let best;
    for (const t of v.oneTouch) {
      if (!t.steps.includes(s)) continue;
      const x = approvedCheck.get(`${s} ${t.digest}`);
      if (x !== undefined && (best === undefined || x.seq < best.seq)) best = x;
    }
    // An earlier `approved` entry of the step whose object the export lacks, or cannot read, can be the first one for
    // this version: the export lacks that entry's object (11.3-06), so it lacks the anchor.
    const u = unknownApproved.get(s);
    if (u !== undefined && (best === undefined || u < best.seq)) return { seq: u, setAside: false, unknown: true, check: undefined, checkSetAside: false, seen: true };
    return best;
  };
  const wideningOf = (i, { at, early }) => {
    const v = versions[i];
    if (v.oneTouch.length === 0) return null;
    // 12-12 makes a version from the one before it: an approval object that names the first version with a step names
    // no version that 12-12 made (12-13).
    if (i === 0) return `version 1 is named with a step in the approval object ${v.oneTouch[0].digest}, and 12-12 makes no first version (12-13)`;
    const before = versions[i - 1];
    const start = parts.chain.start;
    const byObject = new Map();
    for (const t of v.oneTouch) byObject.set(t.digest, [...(byObject.get(t.digest) ?? []), t]);
    // 12-12 makes the version for one step and one approver; 12-13 lets each object that names the version with that
    // step approve it, the first and any later one. So the version is judged per step: for each approver of an object
    // that names it with the step, once (`fitOf`); an object needs one of its steps for which it fits.
    const fitCache = new Map();
    const fitOf = (s) => {
      if (!fitCache.has(s)) fitCache.set(s, fitFor(s));
      return fitCache.get(s);
    };
    const fitFor = (s) => {
      const approvers = [...new Set(v.oneTouch.filter((t) => t.steps.includes(s)).map((t) => t.approver))];
      let fault = null;
      for (const approver of approvers) {
        const k = kept.get(s) ?? notSent.get(s);
        const answered = k?.payload.kind === 'accept' ? kept.get(k.payload.answers)?.payload : undefined;
        // The check that 12-12 reads: the step's latest check before the first `approved` entry, so far (before this
        // `mandate` entry), that names for the step any object that names this version with it (`anchor`), which 12-13
        // asks before this `mandate` entry. It lies before the start (`hidden`): for a version that the start names or
        // one before it (no entry of the record is before its `mandate` entry); when the export holds that `approved`
        // entry, no fact of the step and no check of the step before it; and, in a record from a start, when the export
        // holds neither that entry nor a fact of the step. A fact of the step anywhere in the export, before or after
        // this `mandate` entry, places every check and every `approved` entry of the step in the export: each fact is
        // logged before the step's first check (11-15). The object's `time` places nothing: the software's clock can
        // step back, and the record's `at` cannot (11.4-13).
        let c;
        let hidden;
        let noEntry = false;
        const anchor = anchorOf(v, s);
        const lacking = anchor !== undefined && (anchor.setAside || anchor.checkSetAside || anchor.unknown === true);
        if (early) hidden = true;
        else if (lacking) hidden = false;
        else if (anchor) { c = anchor.check; hidden = !c && !anchor.seen && !factsInExport.has(s); }
        else { noEntry = true; hidden = start !== null && !factsInExport.has(s); }
        let why;
        if (!k) why = 'the export does not hold the step (11.3-07)';
        else if (k.payload.kind === 'accept' && !answered) why = 'the export does not hold the step it accepts (11.3-07)';
        // The order of the first `approved` entry and the step's `lapsed` entry counts whatever the start, when the export
        // holds both: 12-13 logs no `approved` entry for a step that has lapsed.
        else if (anchor !== undefined && !lacking && (lapsedAny.get(s) ?? Infinity) < anchor.seq) why = 'its first `approved` entry for this version is after the step\'s `lapsed` entry: for a step that has lapsed the software logs no `approved` entry, and drops the version (12-13)';
        // A check under a version that came into force after the start is after the start too: the export holds it.
        // A step whose `iat` is more than 300 s after the start has every entry after it (11.3-04): its check, its
        // `approved` entry and its `signed` or `lapsed` entry, which 12-13 asks before this `mandate` entry, are in the
        // export, also for a version in force at the start.
        else if (!c && hidden && start !== null && (early || i - 1 <= startIndex) && k.payload.iat - IAT_TOLERANCE <= start.at) {
          // Its check lies before the start: the members and the rules alone.
          why = wideningFaultOf(before.mandate, v.mandate, { question: { step: k.payload, ...(answered ? { answered } : {}), time: at, signer: stepSignerOf(k.payload) }, approvers: [approver], lateTime: true });
        } else if (early) why = `the step's iat is more than ${IAT_TOLERANCE} seconds after the start, so its entries are all after it (11.3-04), and the version came into force before them (12-13)`;
        else if (anchor?.setAside) why = 'the first `approved` entry for the step and this version before this `mandate` entry is set aside, so the export lacks it (11.3-12, 12-13)';
        else if (anchor?.checkSetAside) why = 'the step\'s latest check before its first `approved` entry is set aside, so the export lacks it (11.3-12, 11.3-07)';
        else if (anchor?.unknown) why = 'an `approved` entry of the step, before this `mandate` entry and not after the first one for this version, names an approval object that the export does not hold, or cannot be read, so the export lacks it (11.3-06, 12-13)';
        else if (noEntry) why = 'the export holds no `approved` entry, before this `mandate` entry, that names the step with an approval object of this version (12-13)';
        else if (!c) why = 'the export holds no check of the step (11.3-07)';
        else if (c.answer !== 'ask') why = `its check answers ${c.answer}, not ask`;
        else if (!(c.consent ?? []).includes(approver)) why = 'its check does not name that approver in its consent';
        else if (c.mandate !== before.digest || c.inForce !== before) why = 'the step was not checked under the version it replaces, in force';
        else {
          // In a record from a start, an entry of a step whose `iat` is at most 300 seconds after the start may lie before
          // it, a fact too (11.3-04, 11-15): the replay runs the check of such a step again for no step (5). It holds the
          // version to the check's answer, consent and version, and to the members and the rules of 12-12 alone.
          const beforeStart = start !== null && k.payload.iat - IAT_TOLERANCE <= start.at;
          const operands = [...constraintsOf(before.mandate), ...constraintsOf(v.mandate)].map((x) => x.leftOperand).filter((x) => TOTALS.has(x));
          const now = readBy(c);
          const hidden = beforeStart || now.unknown.some((t) => operands.some((x) => inWindowOf(x, t, c.at))) || operands.some((x) => hiddenFor(x, c));
          const asked = hidden ? null : questionOf(before, k, c.at, facts.get(s), now.history, kept);
          const question = asked?.ok ? asked.question : { step: k.payload, ...(answered ? { answered } : {}), time: c.at, signer: stepSignerOf(k.payload) };
          why = wideningFaultOf(before.mandate, v.mandate, { question, approvers: [approver], whole: asked?.ok === true });
        }
        if (why === null) return null;
        fault ??= `version ${i + 1}, approved in one touch with the step ${s}, is not the version that 12-12 makes for it: ${why}`;
      }
      return fault;
    };
    for (const [digest, touches] of byObject) {
      // 12-13: one approval object names a step with the one version that 12-12 made for it. 12-12 makes a version from
      // the version that the step's check names: two versions of one chain are never both made from one check.
      if (touches[0].versions > 1) return `version ${i + 1}: the approval object ${digest} names a step together with ${touches[0].versions} versions of the export, and 12-12 makes one version from a check (12-13)`;
      // Each object: one of its steps for which the version fits.
      let fault = null;
      for (const s of new Set(touches.flatMap((t) => t.steps))) {
        const f = fitOf(s);
        if (f === null) { fault = null; break; }
        fault ??= f;
      }
      if (fault !== null) return fault;
    }
    return null;
  };
  async function add(e) {
    if (e === null) { lastSeq += 1; gaps.push({ seq: lastSeq, bound: null }); return null; }
    if (e.setAside !== undefined) {
      const x = e.setAside;
      lastSeq = x.seq;
      timeIs(x.at);
      const item = { part: 'record', seq: x.seq, ...(x.step !== null ? { step: x.step } : {}), detail: x.detail };
      setAside.push(item);
      gaps.push({ seq: x.seq, bound: x.at });
      if (x.step !== null) { broken.add(x.step); namedSetAside.add(x.step); }
      if (x.step !== null && (x.event === 'fact' || x.event === 'checked')) checkedAfterStart.add(x.step);
      if (x.step !== null && x.event === 'checked') checkSetAside.add(x.step);
      // The first `approved` entry for a step and an approval, set aside: the export lacks it (11.3-08 (4)).
      if (x.step !== null && x.event === 'approved' && typeof x.approval === 'string' && !approvedCheck.has(`${x.step} ${x.approval}`)) approvedCheck.set(`${x.step} ${x.approval}`, { seq: x.seq, setAside: true, check: undefined, checkSetAside: false, seen: true });
      // An `approved` entry whose `approval` cannot be read, or names no object that the export holds (11.3-06).
      if (x.step !== null && x.event === 'approved' && (typeof x.approval !== 'string' || !approvalByDigest.has(x.approval)) && !unknownApproved.has(x.step)) unknownApproved.set(x.step, x.seq);
      if (x.step !== null && x.event === 'signed' && !signedSetAside.has(x.step)) signedSetAside.set(x.step, x.seq);
      if (x.step !== null && x.event === 'lapsed' && !lapsedAny.has(x.step)) lapsedAny.set(x.step, x.seq);
      return { ok: true, setAside: item };
    }
    lastSeq = e.seq;
    timeIs(e.at);
    if (typeof e.step === 'string' && !firstOf.has(e.step)) firstOf.set(e.step, { seq: e.seq, at: e.at });
    if (typeof e.step === 'string' && (e.event === 'fact' || e.event === 'checked')) checkedAfterStart.add(e.step);
    if (e.event === 'mandate') {
      const v = versionOf.get(e.mandate);
      if (!v) return no('version_not_approved', `the record names ${e.mandate}, which the export does not hold`);
      mandateEntries.push({ seq: e.seq, at: e.at });
      if (parts.chain.start?.seq === e.seq) {
        // The start (11.3-06): the versions before its version came into force before it, in order; what the record
        // holds before it is unknown, and no entry of it is later than the start's `at`.
        nextVersion = versions.indexOf(v);
        startIndex = nextVersion;
        gaps.push({ seq: e.seq, bound: e.at });
        const early = versions.slice(0, nextVersion).find((x) => x.approvedAt > e.at);
        if (early) return no('version_not_approved', `the record starts at entry ${e.seq}, at ${e.at}, under ${e.mandate}: ${early.digest}, a version before it, is approved only at ${early.approvedAt}`);
        if (versions.slice(nextVersion + 1).some((x) => x.approvedAt <= e.at)) startVersion = v;
      } else if (v === inForce) {
        return null; // the version in force, named again (11.3-03): a place a later export may start from
      }
      if (v !== versions[nextVersion]) return no('bad_record', `entry ${e.seq} puts in force a version out of the order of the chain`);
      if (v.approvedAt > e.at) return no('version_not_approved', `${e.mandate} is in force at ${e.at}, before its approval at ${v.approvedAt}`);
      // At the start, each version before the start's own came into force before it: its one touch is held to the
      // members and the rules of 12-12 at the start's time, in the order of the chain, then the start's own (11.3-08 (4)).
      const atStart = parts.chain.start?.seq === e.seq;
      for (let j = atStart ? 0 : nextVersion; j <= nextVersion; j += 1) {
        const fault = wideningOf(j, { at: e.at, early: atStart });
        if (fault !== null) return no('bad_mandate', fault);
      }
      nextVersion += 1;
      inForce = v;
    } else if (e.event === 'fact') {
      if (checked.has(e.step)) return setAsideEntry(e, 'a fact logged after the check that reads it (11.3-04)', true);
      const f = factsOf(e.step);
      if (e.fact === 'key_check') f.keys.set(e.key, e.result);
      else if (e.fact === 'quotes') { f.quotes = e.quotes; f.sameBusiness = e.same_business ?? null; }
      else f.outside[e.rule] = e.result;
    } else if (e.event === 'checked') {
      // A step that a check passed is in the export: kept when the business sent it, else among those not sent.
      // Else the export lacks a step that counts in a total (11.2-22): its money is unknown from the time of the check.
      if ((e.answer === 'yes' || e.answer === 'ask') && !kept.has(e.step) && !notSent.has(e.step)) return setAsideEntry(e, `says ${e.answer} for ${e.step}, which the export does not hold (kept, or not_sent)`, false);
      checked.set(e.step, { ...e, inForce });
      checkSetAside.delete(e.step);
      if (e.answer === 'yes' || e.answer === 'ask') counted.set(e.step, [...(counted.get(e.step) ?? []), { seq: e.seq, at: e.at }]);
    } else if (e.event === 'approved') {
      approved.set(e.step, [...(approved.get(e.step) ?? []), e.approval]);
      // The check that 12-12 reads for a one touch (11.3-08 (4)), and whether the export shows a fact or a check of the
      // step before this entry: with neither, that check lies before the start.
      if (!approvedCheck.has(`${e.step} ${e.approval}`)) approvedCheck.set(`${e.step} ${e.approval}`, { seq: e.seq, setAside: false, check: checked.get(e.step), checkSetAside: checkSetAside.has(e.step), seen: checkedAfterStart.has(e.step) });
      if (!approvalByDigest.has(e.approval) && !unknownApproved.has(e.step)) unknownApproved.set(e.step, e.seq);
    } else if (e.event === 'lapsed') {
      if (!inForce || e.then !== inForce.mandate['obt:onSilence']) return setAsideEntry(e, 'a lapsed step\'s then is not the obt:onSilence of the version in force', true);
      if (!lapsed.has(e.step)) lapsed.set(e.step, e.seq);
      if (!lapsedAny.has(e.step)) lapsedAny.set(e.step, e.seq);
    } else if (e.event === 'signed') {
      const k = kept.get(e.step);
      // An honest export keeps each step whose `signed` entry it holds (11.3-06, 11.3-07): the fault is the business's.
      if (!k) return setAsideEntry(e, 'signs a step that the export does not keep', true);
      if (!inForce || k.payload.from !== inForce.mandate.assigner) return setAsideEntry(e, 'signs a step that is not of the business the version in force names', true);
      if (!signedAt.has(e.step)) signedAt.set(e.step, e.seq);
      if (onSigned) {
        const c = checked.get(e.step);
        const readNow = c ? readBy(c) : { history: [], unknown: [], countedSteps: [] };
        if (c && !totalsRead.has(e.step)) totalsRead.set(e.step, readsOf(c, k, readNow));
        await onSigned(e, k, { checked: c, checkedAfterStart: checkedAfterStart.has(e.step), inForceAtSigning: inForce, facts: facts.get(e.step), approvals: approved.get(e.step) ?? [], lapsed, kept, history: readNow.history, unknown: readNow.unknown, hiddenFor, approvalByDigest, leftOutNow: e.leftOutBefore, first: firstOf.get(e.step), start: parts.chain.start, versionUnsure: startVersion !== null && c?.inForce === startVersion ? 'start' : null, subtle });
      }
    }
    return null;
  }
  return {
    add, facts, checked, approved, lapsed, signedAt, counted, readBy, hiddenFor, totalsRead, setAside, broken, signedSetAside, namedSetAside, checkedAfterStart, firstOf, mandateEntries,
    get inForce() { return inForce; },
    get nextVersion() { return nextVersion; },
  };
}

/**
 * OBT-PMT-11.3-08 (5): the question of the check of 11.2 for the kept or not sent step `k` ({ payload }) under the
 * version `v`, checked at `at`, with the facts logged for it and the steps that count before it (`history`).
 * { ok: true, question, facts } or { ok: false, code: 'not_checked' | 'fact_mismatch', detail }.
 */
export function questionOf(v, k, at, facts, history, kept) {
  const f = facts ?? { keys: new Map(), quotes: null, outside: {} };
  const quotes = [];
  for (const d of f.quotes ?? []) {
    const q = kept.get(d);
    if (!q || q.payload.kind !== 'quote' || q.payload.from === v.mandate.assigner || q.at > at) {
      return no('fact_mismatch', `the listed quote ${d} is not a kept quote of another business received before the check`);
    }
    quotes.push({ from: q.payload.from, keyCheck: f.keys.get(q.payload.from) ?? 'fail', ...(q.payload.until !== undefined ? { until: q.payload.until } : {}) });
  }
  // The keys that the software matched as one business (`same_business`, Part 11 OBT-TRM-8.7-06). Each one is the
  // sender of a listed quote or the business's own key, and a key is in one group. A sender in the group of the
  // business's own key sent no quote of another business (the same answer as for the business's own key above).
  const groups = f.sameBusiness ?? [];
  const grouped = groups.flat();
  const senders = new Set(quotes.map((x) => x.from));
  if (new Set(grouped).size !== grouped.length || grouped.some((key) => key !== v.mandate.assigner && !senders.has(key))) {
    return no('fact_mismatch', 'the quotes fact names as one business a key that sent no listed quote and is not the business\'s own, or it names a key twice');
  }
  const ownGroup = groups.find((g) => g.includes(v.mandate.assigner));
  const ownSender = ownGroup?.find((key) => senders.has(key));
  if (ownSender !== undefined) return no('fact_mismatch', `a listed quote is from ${ownSender}, which the fact names as the business itself: it is no quote of another business`);
  // After the facts (a fact that does not fit is `fact_mismatch` whatever the export holds): the step it accepts.
  let answered;
  if (k.payload.kind === 'accept') {
    answered = kept.get(k.payload.answers)?.payload;
    if (!answered) return no('not_checked', 'the step it accepts is not in the export');
  }
  return { ok: true, question: { step: k.payload, answered, time: at, quotes, ...(groups.length ? { sameBusiness: groups } : {}), history, outside: f.outside, signer: stepSignerOf(k.payload) }, facts: f };
}

/**
 * OBT-PMT-11.3-08 (7) and 11.4-06: the first approver of `approvers` (each an approver of a mandate version) that one
 * of the approval records of the approval digests `digests` approved the step `step` for (12-07), or null. `compact`:
 * the step's compact form or its signing input (./approval reads either).
 */
export async function approverOf({ digests, approvalByDigest, step, compact, approvers, subtle }) {
  for (const digest of digests) {
    for (const found of approvalByDigest.get(digest) ?? []) {
      if (!found.names.has(step)) continue;
      for (const a of approvers) {
        const r = await checkApproval(found.record, compact, { publicKey: a['obt:publicKey'], origin: a['obt:origin'], rpId: a['obt:rpId'], subtle });
        if (r.ok) return a.uid;
      }
    }
  }
  return null;
}
