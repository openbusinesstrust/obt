// How a vector of fixtures/vectors.json becomes the checker's options: the one reading, for this package's test and
// for anyone who runs the vectors through their own checker (each name is a file in fixtures/).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), '../fixtures');
const bytes = (name) => new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)));
const text = (name) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');

export const readVectors = () => JSON.parse(text('vectors.json'));

// crl_at_distribution_point: a file name (the checker fetches, and every distribution point serves that file), null (it
// fetches, and the points cannot be reached) or false (it fetches none). Absent: the file's default.
// crl_at_distribution_points (optional): for each address that it names, the file served THERE (null: that address
// cannot be reached). Every other address is as crl_at_distribution_point says. A vector's own member takes the place
// of the default whole. Read only when the checker fetches.
const fetchCrlOf = (v) => {
  if (v.crl_at_distribution_point !== null && typeof v.crl_at_distribution_point !== 'string') return {};
  // Each file is read here, not inside the fetcher: a name that is not in the folder stops the vector, and is never
  // taken for "that address cannot be reached".
  const served = (file) => (file === null ? null : bytes(file));
  const others = served(v.crl_at_distribution_point);
  const each = new Map(Object.entries(v.crl_at_distribution_points ?? {}).map(([uri, file]) => [uri, served(file)]));
  return { fetchCrl: async (uri) => {
    const file = each.has(uri) ? each.get(uri) : others;
    if (file === null) throw new Error('the distribution point cannot be reached');
    return file;
  } };
};

/** The options of one vector: its own members over the file's defaults. `checkClaims` is the caller's claim rules. */
export function optionsOf(vector, defaults, checkClaims) {
  const v = { ...defaults, ...vector };
  return {
    trustAnchors: v.trust_anchors.map(bytes),
    ...(v.trust_anchor_issuers ? { trustAnchorIssuers: v.trust_anchor_issuers } : {}),
    // Part 3 OBT-RCP-10-08: for each authority, the certificate policies of the seals of each issuer that the list names under it.
    ...(v.trust_anchor_policies ? { trustAnchorPolicies: v.trust_anchor_policies } : {}),
    revocationLists: v.revocation_lists.map(bytes),
    // A checker that fetches gets this file at the certificates' distribution points (fetchCrlOf).
    ...fetchCrlOf(v),
    now: new Date(v.now),
    checkClaims,
    typeMetadata: bytes(v.type_metadata),
    // null: the status list cannot be read.
    fetchStatusList: async () => { if (v.status_list === null) throw new Error('the status list cannot be read'); return text(v.status_list); },
    ...(v.document === null ? {} : { document: bytes(v.document) }),
    ...(v.time_stamp ? { timeStamp: bytes(v.time_stamp), timeStampAnchors: v.time_stamp_anchors.map(bytes) } : {}),
  };
}

export const receiptOf = (vector) => text(vector.receipt);

/** The key vectors (fixtures/key-vectors.json, OBT Part 1 clause 8.2). */
export const readKeyVectors = () => JSON.parse(text('key-vectors.json'));

/**
 * The options of one key vector: as optionsOf, and the checker's audience and nonce (null: none given) and whether it
 * requires a KB-JWT. `checkClaims` is the caller's key rules.
 */
export function keyOptionsOf(vector, defaults, checkClaims) {
  const v = { ...defaults, ...vector };
  return {
    trustAnchors: v.trust_anchors.map(bytes),
    ...(v.trust_anchor_issuers ? { trustAnchorIssuers: v.trust_anchor_issuers } : {}),
    // Part 3 OBT-RCP-10-08: for each authority, the certificate policies of the seals of each issuer that the list names under it.
    ...(v.trust_anchor_policies ? { trustAnchorPolicies: v.trust_anchor_policies } : {}),
    revocationLists: v.revocation_lists.map(bytes),
    // A checker that fetches gets this file at the certificates' distribution points (fetchCrlOf).
    ...fetchCrlOf(v),
    now: new Date(v.now),
    checkClaims,
    typeMetadata: bytes(v.type_metadata),
    fetchStatusList: async () => { if (v.status_list === null) throw new Error('the status list cannot be read'); return text(v.status_list); },
    ...(v.audience === null ? {} : { audience: v.audience }),
    ...(v.nonce === null ? {} : { nonce: v.nonce }),
    ...(v.require_holder_binding ? { requireHolderBinding: true } : {}),
    // trust_anchor_facts: for each trust anchor, by its place, the facts that the list names for each issuer (10-01).
    ...(v.trust_anchor_facts === undefined ? {} : { trustAnchorFacts: v.trust_anchor_facts }),
    // beside: a place where the check does not read OBT-KEY-8-04. Its audience and nonce are null.
    ...(v.beside === undefined ? {} : { beside: v.beside }),
  };
}

export const keyOf = (vector) => text(vector.key);

/** The permit vectors (fixtures/permit-vectors.json, OBT Part 2 clause 8.3). A vector holds its permit and its inputs itself. */
export const readPermitVectors = () => JSON.parse(text('permit-vectors.json'));

/**
 * The inputs of one permit vector (its `options`), as a checker gives them. `checkClaims` is the caller's permit
 * rules. `fetched`: when the caller gives a list, each token that the fetcher gave is put in it (null: none).
 */
export function permitOptionsOf(o, checkClaims, fetched = []) {
  const options = { now: new Date(o.now), key: o.key, act: o.act, audience: o.audience, nonce: o.nonce, requireHolderBinding: o.require_holder_binding };
  if (!o.no_claims_rules) options.checkClaims = checkClaims;
  if (o.type_metadata_b64url !== undefined) options.typeMetadata = Uint8Array.from(Buffer.from(o.type_metadata_b64url, 'base64url'));
  if (!o.no_status_fetch) {
    options.fetchStatusList = async (uri) => {
      fetched.push(o.status_fetch_fails ? null : o.status_lists[uri] ?? null);
      if (o.status_fetch_fails) throw new Error('no network');
      return o.status_lists[uri] ?? null;
    };
  }
  // current_time: the checker's own clock, when `now` is a time in the past (a later checker).
  if (o.current_time !== undefined) options.currentTime = new Date(o.current_time);
  // cancel_notes: the cancel notes that the receiver took, as its store holds them ({ from, permit, at }). The hook
  // answers for the permit of THAT business only, as makeCancelStore().cancelledAt does.
  if (o.cancel_notes !== undefined) options.cancelledAt = (permit, from) => o.cancel_notes.find((n) => n.permit === permit && n.from === from)?.at ?? null;
  // A list that the receiver kept with a step (OBT-PMT-8.4-01): given as it is, also when it is no text.
  if (Object.hasOwn(o, 'status_list_kept')) options.statusListToken = o.status_list_kept;
  return options;
}
