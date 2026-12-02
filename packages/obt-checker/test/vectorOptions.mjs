// How a vector of fixtures/vectors.json becomes the checker's options: the one reading, for this package's test and
// for anyone who runs the vectors through their own checker (each name is a file in fixtures/).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), '../fixtures');
const bytes = (name) => new Uint8Array(fs.readFileSync(path.join(FIXTURES, name)));
const text = (name) => fs.readFileSync(path.join(FIXTURES, name), 'utf8');

export const readVectors = () => JSON.parse(text('vectors.json'));

/** The options of one vector: its own members over the file's defaults. `checkClaims` is the caller's claim rules. */
export function optionsOf(vector, defaults, checkClaims) {
  const v = { ...defaults, ...vector };
  return {
    trustAnchors: v.trust_anchors.map(bytes),
    ...(v.trust_anchor_issuers ? { trustAnchorIssuers: v.trust_anchor_issuers } : {}),
    revocationLists: v.revocation_lists.map(bytes),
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
