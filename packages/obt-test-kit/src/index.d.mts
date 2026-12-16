/** The OBT test kit: a test world on a developer's own machine. See world.mjs and README.md. It is no issuer. */
export const WORLD_FORMAT: 'obt-test-world/v0';
/** How long a world lives, in days: its certificates, its CRL and its key end then. */
export const WORLD_DAYS: number;
export const TEST_ISSUER: string;
export const TEST_ISSUER_ID: string;
export const TEST_SEAL_POLICY: string;
export const TEST_CRL_URI: string;
export const TEST_KEY_STATUS_URI: string;
export const TEST_KEY_STATUS_IDX: number;
/** The status list of the test business's permits, which its holder key signs, and the place of the permit in it. */
export const TEST_PERMIT_STATUS_URI: string;
export const TEST_PERMIT_STATUS_IDX: number;
/** What the agent of a world may do. */
export const TEST_PERMIT_ACTS: readonly string[];
/** The made-up rules of the test mandate: what the software signs alone, the monthly total, and the prices of the two test deals. */
export const TEST_MANDATE: Readonly<{ currency: string; alone: string; month: string; small: string; large: string }>;
/** Where the test owner's passkey is registered: under the reserved name `.example`. */
export const TEST_OWNER_ORIGIN: string;
export const TEST_OWNER_RP_ID: string;
/** The made-up business of a world. */
export const TEST_BUSINESS: Readonly<{ country: string; legal_form: string; name: string; tax_id: string; vat_id: string }>;
/** The second made-up business of a world: the test shop, the other side of a test deal. */
export const TEST_SHOP: Readonly<{ country: string; legal_form: string; name: string; tax_id: string; vat_id: string }>;
/** The place of the test shop's key in the same status list as the business's key. */
export const TEST_SHOP_KEY_STATUS_IDX: number;
/** The files of a world. Each name starts with `TEST-`. */
export const WORLD_FILES: Readonly<Record<'world' | 'authority' | 'seal' | 'crl' | 'key' | 'authorityKey' | 'sealKey' | 'holderKey' | 'permit' | 'agentKey' | 'shopKey' | 'shopHolderKey', string>>;
/** A member of the test Business Key that its holder may keep back. */
export type HideableMember = 'name' | 'tax_id' | 'vat_id';
/** Who signs a step or a note of a world: the business's holder key, the test shop's holder key, or the test agent's key (with the test permit). */
export type TestSigner = 'business' | 'shop' | 'agent';
/**
 * A deal step that the kit signed: its compact form, its name (Part 11 OBT-TRM-6.2-01), the payload as signed (read
 * back from the step: `iat` and `status` at its top level, the step's own members in `obt`), and `members`: the same
 * as ONE object, as a check reads them (`members.kind`, `members.from`, `members.iat`). For a step made with `asGiven`
 * that is not in its two levels, `members` is only a view of what was signed: a check refuses that step.
 */
export interface TestStep { compact: string; digest: string; payload: Record<string, unknown>; members: Record<string, unknown> }
/** A TEST mandate export of a world, and what a reader needs beside it. */
export interface TestMandateExport {
  /** The export: one object in the form of Part 2 Annex A.4, which the reference replay reads. Write it as JSON for a tool of your own. */
  export: { type: 'obt-mandate-export-1'; mandates: string[]; approvals: Array<Record<string, string>>; kept: Array<{ step: string; at: number }>; notes: string[]; record: string[]; timestamps: never[] };
  /**
   * The reader's hook of the replay (`signerOf`): what a reader holds of the test shop after its own check of the
   * shop's Business Key, for a note that the shop's holder key signed. `at` given: only for a time in the life of that
   * key. undefined: no key for this signer, or for this time.
   */
  signerOf(payload: Record<string, unknown>, at?: number): { keyDigest: string; publicKey: { kty: string; crv: string; x: string; y: string }; exp: number } | undefined;
  /** The same key as data, to keep beside an export that is written to a file: its name, its public key, and the two ends of its life (seconds). */
  shopSigner: { keyDigest: string; publicKey: { kty: string; crv: string; x: string; y: string }; nbf: number; exp: number };
  /** The mandate version: its digest and its name. */
  mandate: { digest: string; uid: string };
  /** The test owner: the approver that the mandate names. Its private key is thrown away: no file holds it. */
  approver: { uid: string; publicKey: { kty: string; crv: string; x: string; y: string }; origin: string; rpId: string };
  steps: { request: TestStep; quote: TestStep; accept: TestStep; largeQuote: TestStep; largeAccept: TestStep };
  /** The three made-up terms documents, as texts (a step check takes their bytes). */
  texts: { request: string; quote: string; largeQuote: string };
  /** What the reference checker's fixed check answered for each step that the business signed. */
  answers: { request: 'yes' | 'ask'; accept: 'yes' | 'ask'; largeAccept: 'yes' | 'ask' };
}
/** The test shop of a world: a second made-up business under the same test issuer. */
export interface TestShop {
  /** Its Business Key as issued: with every disclosure, and no KB-JWT. `checkOptions` of the world checks it too. */
  key: string; keyDigest: string; holderJwk: { kty: string; crv: string; x: string; y: string };
  presentKey(o: { audience: string; nonce: string; hide?: HideableMember[]; now?: Date }): Promise<string>;
  /** A status list token of the keys' list for `now`. `cancelled`: the shop's key reads invalid. */
  statusList(o?: { now?: Date; cancelled?: boolean }): Promise<string>;
  /** A call over HTTP FROM the shop (Part 4): as the world's `httpCall`, with the shop's key and no agent (no `withPermit`). */
  httpCall(o: { method?: string; target: string; audience: string; nonce: string; content?: Uint8Array; contentType?: string; hide?: HideableMember[]; steps?: string[]; now?: Date }):
    Promise<{ binding: 'http'; method: string; target: string; fields: Array<[string, string]>; content?: Uint8Array }>;
}
export interface TestWorld {
  folder: string; made: Date; ends: Date;
  /** The Business Key as its issuer gives it: with every disclosure, and no KB-JWT. */
  key: string;
  /** The holder's public key. */
  holderJwk: { kty: string; crv: string; x: string; y: string };
  /** The options of the reference checker's `checkKey` for this world. The caller adds `checkClaims`, `audience` and `nonce`. */
  checkOptions(o?: { now?: Date }): {
    trustAnchors: Uint8Array[]; trustAnchorIssuers: string[][]; trustAnchorPolicies: Array<Record<string, string[]>>;
    revocationLists: Uint8Array[]; fetchCrl: () => Promise<Uint8Array>; now: Date; typeMetadata: Uint8Array; fetchStatusList: () => Promise<string>;
  };
  /** A status list token of the keys' list for `now` (ten minutes, a ttl of 60 seconds). `cancelled`: the key reads invalid; `shopCancelled`: the shop's key does. */
  statusList(o?: { now?: Date; cancelled?: boolean; shopCancelled?: boolean }): Promise<string>;
  /** The test shop. null in a world that an earlier kit made: a function that needs the shop then says so (RangeError). */
  shop: TestShop | null;
  /**
   * A deal step (Part 11). `members`: the step's members as one object; the kit puts them in their two levels (each
   * name of the checker's two lists (a registered JWT name, or a claim of an attestation) at the top level, every other
   * member in `obt`). `by`: who signs (default the business); the
   * agent's step names the test permit. `version`: 0 (default) or 1. The kit checks no member. `asGiven` true: the
   * object is signed as it is, with nothing added (no permit for the agent), for a step that is not in its two levels.
   */
  signStep(members: Record<string, unknown>, o?: { by?: TestSigner; version?: 0 | 1; asGiven?: boolean }): Promise<TestStep>;
  /**
   * One small deal with made-up terms: the business (or its agent) asks two minutes before `now`, the shop quotes one
   * minute before `now` (open for 7 days, and not past the end of the world), the business accepts at `now`.
   * `now` is in the life of the world: before its start or at or after its end, a RangeError says so ("this world
   * ended on ...: make a new one"). No step is dated before the world's start.
   * `texts`: the two terms documents, as texts (a step check takes their bytes).
   */
  deal(o?: { now?: Date; version?: 0 | 1; amount?: string; currency?: string; withAgent?: boolean }): Promise<{ deal: string; request: TestStep; quote: TestStep; accept: TestStep; texts: { request: string; quote: string } }>;
  /** The got note of the step's receiver (Part 11 clause 7.1), compact. For a cancel note: the got note of the one that took it (`by`, default the shop). */
  gotNote(step: string | { compact: string }, o?: { by?: TestSigner; at?: Date }): Promise<string>;
  /** The refusal note of the step's receiver, with the code that it refused the step for (Part 11 clause 7.2), compact. A checker takes a code of the step check, or `not_taken`. */
  refusalNote(step: string | { compact: string }, code: string, o?: { by?: TestSigner; at?: Date }): Promise<string>;
  /** The business's cancel note for the test permit (Part 2 clause 9.1; version 1, draft), and its name. */
  cancelNote(o?: { now?: Date; by?: TestSigner }): Promise<{ compact: string; digest: string }>;
  /**
   * A TEST mandate export (Part 2 clause 11.3), for a developer of an audit tool: one mandate version of the test
   * business, approved by a test owner's passkey that lives for this call only; two test deals with the test shop (a
   * small accept that the check answers `yes`, a large one that it answers `ask` and that the owner approves); the
   * decision record; the kept steps; and the shop's got notes for the steps of the first deal. The answer of each check
   * in the record is the reference checker's own. `now` is in the life of the world; nothing is dated after it.
   * `unapproved` true: the large accept has no approval, and a replay says `breach`. It writes no file.
   */
  mandateExport(o?: { now?: Date; unapproved?: boolean }): Promise<TestMandateExport>;
  /** The key as its holder shows it, with a fresh KB-JWT. `hide`: the members to keep back. */
  presentKey(o: { audience: string; nonce: string; hide?: HideableMember[]; now?: Date }): Promise<string>;
  /** The name of the key (Part 1 OBT-KEY-6.4-01). */
  keyDigest: string;
  /** The Agent Permit of the test agent as the business signed it with its holder key: with its tax id, and no KB-JWT. */
  permit: string;
  permitDigest: string;
  /** The agent's public key (the permit's `cnf` key). */
  agentJwk: { kty: string; crv: string; x: string; y: string };
  /**
   * The options of the reference checker's `checkPermit` for this world: the type metadata, and a status list that the
   * business's holder key signs for `now`. The caller adds `key` (the answer of its own check of the Business Key),
   * `checkClaims`, the act, and for a permit that is shown the `audience` and the `nonce`.
   */
  permitOptions(o?: { now?: Date }): { now: Date; typeMetadata: Uint8Array; fetchStatusList: () => Promise<string> };
  /** A status list token of the permits' list for `now`. `cancelled`: the permit reads invalid. */
  permitStatusList(o?: { now?: Date; cancelled?: boolean }): Promise<string>;
  /** The permit as the agent shows it, with a fresh KB-JWT of the agent's key. */
  presentPermit(o: { audience: string; nonce: string; now?: Date }): Promise<string>;
  /**
   * A call over HTTP that presents (Part 4). `audience`: the receiver's id; `nonce`: the nonce that the receiver gave.
   * `withPermit` true: the agent calls, and the proof is on the permit; else the proof is on the key. `steps`: the deal
   * steps that the call carries, each in its compact form (the field `OBT-Step`).
   */
  httpCall(o: { method?: string; target: string; audience: string; nonce: string; content?: Uint8Array; contentType?: string; hide?: HideableMember[]; withPermit?: boolean; steps?: string[]; now?: Date }):
    Promise<{ binding: 'http'; method: string; target: string; fields: Array<[string, string]>; content?: Uint8Array }>;
}
/**
 * Makes a test world in `folder` (not there yet, or empty). It writes a `.gitignore` that holds `*` first. `random`
 * gives the salts, the serial numbers, the rev_ids and the ids; the key pairs and the signatures come from WebCrypto,
 * so the same `random` never makes the same world twice (keep the folder, and loadWorld it).
 */
export function makeWorld(folder: string, options?: { now?: Date; random?: (n: number) => Uint8Array; subtle?: import('node:crypto').webcrypto.SubtleCrypto }): Promise<TestWorld>;
/** Reads a world from its folder. */
export function loadWorld(folder: string, options?: { subtle?: import('node:crypto').webcrypto.SubtleCrypto }): Promise<TestWorld>;
