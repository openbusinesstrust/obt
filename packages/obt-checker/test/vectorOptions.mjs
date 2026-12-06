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
const fetchCrlOf = (v) => {
  if (v.crl_at_distribution_point === null) return { fetchCrl: async () => { throw new Error('the distribution point cannot be reached'); } };
  return typeof v.crl_at_distribution_point === 'string' ? { fetchCrl: async () => bytes(v.crl_at_distribution_point) } : {};
};

/** The options of one vector: its own members over the file's defaults. `checkClaims` is the caller's claim rules. */
export function optionsOf(vector, defaults, checkClaims) {
  const v = { ...defaults, ...vector };
  return {
    trustAnchors: v.trust_anchors.map(bytes),
    ...(v.trust_anchor_issuers ? { trustAnchorIssuers: v.trust_anchor_issuers } : {}),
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
  };
}

export const keyOf = (vector) => text(vector.key);
