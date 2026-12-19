// How a vector of fixtures/vectors.json becomes the checker's options: the one reading, for this package's test and
// for anyone who runs the vectors through their own checker (each name is a file in fixtures/).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readIssuerList } from '../src/issuerList.mjs';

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

// standby (Part 3 clause 9.6, Part 5 OBT-REG-5-07): what `standbyAt` of the issuer list gives, by file names. Its
// `kind` is the kind asked; its `certificate` a file (the standby key's certificate that the list names) or null; each
// entry of `stopped` names an issuer that has stopped: its organization_identifier, the time of the stop (`at`), when
// the granted run that ends at it began (`from`), the file of the authority of its last granted status
// (`trust_anchor`), that status's seal `policies` and, for a key, its `facts`. Absent: none given.
const standbyOf = (s) => (s === undefined ? {} : {
  standby: {
    kind: s.kind,
    certificate: s.certificate === null ? null : bytes(s.certificate),
    stopped: s.stopped.map((e) => ({
      organizationIdentifier: e.organization_identifier, at: new Date(e.at), from: new Date(e.from), trustAnchor: bytes(e.trust_anchor), policies: e.policies,
      ...(e.facts === undefined ? {} : { facts: e.facts }),
    })),
  },
});
// issuer_list: the OBT issuer list in hand, by file names: `list` (the signed list) and `anchor` (its operator's
// certificate). The checker reads it itself (its option `issuerList`), and takes from it every set of anchors and the
// stops (Part 5 OBT-REG-5-05, 5-07, 6-04): the vector's trust anchors, their issuers, policies and facts, and its
// `standby`, are then not given, the file's defaults included. Each list is read here once, at the vector's `now`, by
// the reference reader; a list that the reader refuses stops the vectors.
const issuerListKey = (l, now) => `${l.list} ${l.anchor} ${now}`;
const ISSUER_LISTS = new Map();
for (const name of ['vectors.json', 'key-vectors.json']) {
  const file = JSON.parse(text(name));
  for (const vector of file.vectors) {
    if (vector.issuer_list === undefined) continue;
    const now = vector.now ?? file.defaults.now;
    const key = issuerListKey(vector.issuer_list, now);
    if (ISSUER_LISTS.has(key)) continue;
    const read = await readIssuerList(text(vector.issuer_list.list).trim(), { anchor: bytes(vector.issuer_list.anchor), now: new Date(now) });
    if (!read.ok) throw new Error(`the issuer list of the vector "${vector.name}" (${vector.issuer_list.list}): ${read.code} ${read.detail}`);
    ISSUER_LISTS.set(key, read.list);
  }
}
/** A vector's anchors: the issuer list in hand (issuer_list), or the trust anchors, their pins and `standby` given. */
const anchorOptionsOf = (v, key) => (v.issuer_list !== undefined ? { issuerList: ISSUER_LISTS.get(issuerListKey(v.issuer_list, v.now)) } : {
  trustAnchors: v.trust_anchors.map(bytes),
  ...(v.trust_anchor_issuers ? { trustAnchorIssuers: v.trust_anchor_issuers } : {}),
  // Part 3 OBT-RCP-10-08: for each authority, the certificate policies of the seals of each issuer that the list names
  // under it.
  ...(v.trust_anchor_policies ? { trustAnchorPolicies: v.trust_anchor_policies } : {}),
  // trust_anchor_facts: for each trust anchor, by its place, the facts that the list names for each issuer (10-01).
  ...(key && v.trust_anchor_facts !== undefined ? { trustAnchorFacts: v.trust_anchor_facts } : {}),
  ...standbyOf(v.standby),
});
/** The files that a vector's `issuer_list` names. */
export const issuerListFiles = (l) => (l === undefined ? [] : [l.list, l.anchor]);
/** The files that a vector's `standby` names (its certificate, and each stopped issuer's authority). */
export const standbyFiles = (s) => (s === undefined ? [] : [...(s.certificate === null ? [] : [s.certificate]), ...s.stopped.map((e) => e.trust_anchor)]);

/** The options of one vector: its own members over the file's defaults. `checkClaims` is the caller's claim rules. */
export function optionsOf(vector, defaults, checkClaims) {
  const v = { ...defaults, ...vector };
  return {
    ...anchorOptionsOf(v, false),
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
    ...anchorOptionsOf(v, true),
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
