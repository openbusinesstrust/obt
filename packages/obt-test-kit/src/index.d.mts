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
/** The made-up business of a world. */
export const TEST_BUSINESS: Readonly<{ country: string; legal_form: string; name: string; tax_id: string; vat_id: string }>;
/** The files of a world. Each name starts with `TEST-`. */
export const WORLD_FILES: Readonly<Record<'world' | 'authority' | 'seal' | 'crl' | 'key' | 'authorityKey' | 'sealKey' | 'holderKey' | 'permit' | 'agentKey', string>>;
/** A member of the test Business Key that its holder may keep back. */
export type HideableMember = 'name' | 'tax_id' | 'vat_id';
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
  /** A status list token of the key's list for `now` (ten minutes, a ttl of 60 seconds). `cancelled`: the key reads invalid. */
  statusList(o?: { now?: Date; cancelled?: boolean }): Promise<string>;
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
   * `withPermit` true: the agent calls, and the proof is on the permit; else the proof is on the key.
   */
  httpCall(o: { method?: string; target: string; audience: string; nonce: string; content?: Uint8Array; contentType?: string; hide?: HideableMember[]; withPermit?: boolean; now?: Date }):
    Promise<{ binding: 'http'; method: string; target: string; fields: Array<[string, string]>; content?: Uint8Array }>;
}
/** Makes a test world in `folder` (not there yet, or empty). It writes a `.gitignore` that holds `*` first. */
export function makeWorld(folder: string, options?: { now?: Date; random?: (n: number) => Uint8Array; subtle?: SubtleCrypto }): Promise<TestWorld>;
/** Reads a world from its folder. */
export function loadWorld(folder: string, options?: { subtle?: SubtleCrypto }): Promise<TestWorld>;
