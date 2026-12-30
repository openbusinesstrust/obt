/** The OBT VAT conformance runner (OBT Part 6, clause 7). */
export declare const REPORT_FORMAT: 'obt-vat-conformance-report/v0';
export declare const VAT_DIRECTIVE_ELI: 'http://data.europa.eu/eli/dir/2006/112/oj';
/** The first tax point OBT's VAT tests cover: a case dated earlier is refused. */
export declare const COVERS_FROM: '2025-01-01';
export declare const PACKS_DIR: string;

/** A case's facts, in OBT's neutral words (closed: validatePack refuses any other key). */
export interface CaseFacts {
  seller: {
    country: string; region?: string; oss_registered?: boolean; union_threshold_exceeded?: boolean; small_enterprise_exempt?: boolean;
    small_enterprise_exempt_in?: string[]; union_turnover_within_limit?: boolean; tbe_supplies_within_limit?: boolean;
    /** The seller declares its distance sales of imported goods under the import scheme (Arts. 369l to 369x). */
    ioss_registered?: boolean;
  };
  buyer: {
    country: string; postal_code?: string; taxable_person: boolean; vat_number?: string; vat_number_valid?: boolean;
    business_proof?: 'non_eu_tax_certificate' | 'non_eu_tax_number' | 'other_proof';
    location_evidence?: Array<{ kind: LocationEvidenceKind; country: string; provided_by: 'customer' | 'supplier' | 'third_party' }>;
    acquisitions_taxed?: boolean;
    legal_form?: 'natural_person' | 'legal_person' | 'public_body';
    location_presumption?: { article: 'art_24a' | 'art_24b_a' | 'art_24b_b' | 'art_24b_c'; country: string };
  };
  supply: {
    rule: PlaceOfSupplyRule; property_country?: string; performed_country?: string; departure_country?: string; arrival_country?: string;
    dispatch_country?: string; installation_country?: string; underlying_supply_country?: string; underlying_supply_rule?: string; underlying_supply_postal_code?: string; handover_country?: string;
    hire_days?: number; vessel?: boolean; energy_to?: 'taxable_dealer' | 'end_user'; consumption_country?: string;
    route_countries?: string[]; bought_in_outside_eu?: 'none' | 'all' | 'partly';
    art59_point?: 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'none';
    national_item?: string; conditions?: Record<string, string | number | boolean>; effective_use_country?: string;
    free_of_charge?: 'for_business'; occasional_transaction?: true; transported_by?: 'supplier' | 'customer';
    /** The event of a call-off stock arrangement (Directive Art. 17a). */
    call_off_stock?: {
      event: 'transfer_out' | 'call_off' | 'twelve_months_passed' | 'returned' | 'customer_substituted' | 'condition_ended';
      /** On `twelve_months_passed` and `condition_ended` only: the seller holds a VAT number of the State of arrival (Art. 138(2)(c)). */
      seller_identified_in_arrival_state?: boolean;
    };
    /** A chain sale with one transport between two Member States (Art. 36a). */
    chain?: {
      transport_by: 'first_supplier' | 'intermediary_operator' | 'last_customer';
      seller: 'the_party_that_transports' | 'supplier_of_the_party_that_transports' | 'earlier_in_the_chain' | 'later_in_the_chain';
      /** Art. 36a(2): the intermediary operator gave its supplier the VAT number that the State of departure issued to it (with `transport_by: intermediary_operator` only). */
      intermediary_operator_gave_departure_state_number?: boolean;
    };
    /**
     * The seller is the middle party of a three-party sale (Arts. 141, 197): the Member State of the VAT number it
     * bought under, and whether it is registered for VAT in the State of arrival (a State's own law may ask it).
     */
    triangular?: { seller_number_issued_by: string; seller_registered_in_arrival_state?: boolean };
    /**
     * Goods sent from outside the Community (Arts. 32, 33(b) and (c), 369l): the Member State of importation, who the
     * importer is, the consignment's intrinsic value in euro (a number), and whether the goods are subject to excise duty.
     */
    imported_into?: string; importer?: 'supplier' | 'customer'; consignment_intrinsic_value_eur?: number; excise_goods?: boolean;
    /**
     * A platform deemed to be the supplier (Art. 14a): the paragraph, which of the two deemed supplies the case is, and,
     * on the platform's own sale under Art. 14a(2) only, that the underlying seller is not established in the Community.
     */
    deemed_supplier?: {
      limb: 'imported_consignment' | 'supply_within_community';
      sale: 'platform_to_customer' | 'seller_to_platform';
      underlying_seller_established_in_community?: false;
    };
    /** A voucher (Art. 30a), its transfer or redemption (Art. 30b), and whether the transfer is in another taxable person's name. */
    voucher?: { kind: 'single_purpose' | 'multi_purpose'; event: 'transfer' | 'redemption'; in_name_of_other?: boolean };
  };
}

/** Part 3 Annex A.3 `location_evidence.kinds` (Reg. 282/2011 Art. 24f points (a) to (f), and Art. 24b(c)). */
export type LocationEvidenceKind = 'billing_address' | 'ip_geolocation' | 'bank_location' | 'mobile_country_code' | 'fixed_line_location' | 'other_commercial' | 'decoder_or_viewing_card';
export declare const LOCATION_EVIDENCE_KINDS: readonly LocationEvidenceKind[];

export interface CaseExpectation {
  outcome?: 'decided' | 'not_decided';
  needs?: string[];
  place_of_supply?: { country?: string; rule?: string; region?: string };
  treatment?: string;
  liability?: { who?: string; basis?: string };
  vat_category?: string;
  rate?: string;
  /** A word of Annex A.3, or null: no special scheme. */
  scheme?: string | null;
  basis_rate?: string;
  eu_articles?: string[];
  national_law?: Array<{ act: string; article: string }>;
}

/** The law's exact words a case rests on, and the place where they stand as a legal reference (OBT Part 10). */
export interface CaseSource { quote: string; ref: string }
export interface ConformanceCase { id: string; title: string; date: string; facts: CaseFacts; expect: CaseExpectation; rests_on: string; sources?: CaseSource[] }
export interface Pack { pack: string; version: string; title: string; law_read_on: string; cases: ConformanceCase[]; sha256?: string }

/** What an adapter answers for one case: the decision in Part 3's words (OBT Part 3), the fact kinds it still needs. */
export interface ConformanceAnswer {
  engine: { id: string; version: string; data: string };
  outcome: 'decided' | 'provisional' | 'needs_facts';
  decision?: {
    place_of_supply?: { country?: string; rule?: string; region?: string };
    treatment?: string;
    liability?: { who?: string; basis?: string };
    vat_category?: string;
    rate?: string;
    scheme?: string;
    law?: Array<{ act: string; article: string }>;
    basis?: { rate?: string; facts?: Array<{ kind: string; source: string }> };
  };
  needs?: string[];
}
export type Adapter = (facts: CaseFacts, date: string) => ConformanceAnswer | Promise<ConformanceAnswer>;

export interface CaseResult {
  pack: string; id: string; pass: boolean; diffs?: Array<{ member: string; expected: unknown; actual: unknown }>;
  /** Expected Directive citations met only less exactly ("54" for "54(1)"): notes, not differences. */
  less_exact?: Array<{ member: string; expected: string; actual: string[] }>;
}
export interface ConformanceReport {
  format: typeof REPORT_FORMAT;
  engine: { id: string | null; version: string | null; data: string | null } | null;
  engine_changed?: Array<{ id: string | null; version: string | null; data: string | null }>;
  run_at: string;
  /** `passed`: the decision right; `exact`: right, every citation at the law's own rule. */
  packs: Array<{ pack: string; version: string; sha256?: string; cases: number; passed: number; exact: number }>;
  totals: { cases: number; passed: number; exact: number };
  results: CaseResult[];
}

export declare function validatePack(pack: unknown, options?: { earlierVersion?: boolean }): string[];
/** One pack file, checked: an earlier version in `packs/archive/`, or a pack of your own. */
export declare function loadPack(file: string, options?: { earlier?: Readonly<Record<string, string>> }): Pack;
export declare function loadPacks(dir?: string): Pack[];
/** Every published version of the packs of `dir`: the live ones and each earlier one of `dir/archive/` that is one by its SHA-256. */
export declare function loadPublishedPacks(dir?: string, earlier?: Readonly<Record<string, string>>): Pack[];
/** The pack files of `dir` that are run: each `.json` file with no file of the same name in `dir/archive/`. */
export declare function livePackFiles(dir?: string): string[];
/** The name of the first member a JSON text writes twice in one object; null when it writes none twice. */
export declare function repeatedJsonMember(text: string): string | null;
/**
 * What a parsed JSON value holds that I-JSON does not take (RFC 7493 clause 2.1), in a member name or a text value at
 * any depth: a surrogate that is no half of a pair, or a noncharacter. null when it holds none. A pack file and a
 * signed report with one are refused, and no report with one is signed.
 */
export declare function strayCodePointOf(value: unknown): 'a surrogate that is no half of a pair' | 'a noncharacter' | null;
/**
 * `strayCodePointOf`, with the place: the first member, in the order of the value's own members, whose name or text
 * holds one. `at`: the member's path from the top; with `inName`, the path of the object whose member name holds it.
 */
export declare function strayMemberOf(value: unknown): { holds: 'a surrogate that is no half of a pair' | 'a noncharacter'; at: string; inName: boolean } | null;
/** Every earlier published version of these packs, pinned in the code: `<pack>@<version>` to the SHA-256 of its file. */
export declare const EARLIER_VERSIONS: Readonly<Record<string, string>>;
/** `<pack>@<version>` to the first day (UTC, YYYY-MM-DD) its published bytes stood in the package, for every version that is run or was published. */
export declare const MADE_ON: Readonly<Record<string, string>>;
/** `<pack>@<version>` when `bytes` are the exact bytes of an earlier published version's file; null when not. */
export declare function earlierVersionOf(bytes: Uint8Array, earlier?: Readonly<Record<string, string>>): string | null;
/**
 * One published version of a pack: the SHA-256 of its file, the ids of its cases, if it is the version that is run, and
 * the day its law was read (the version did not exist before that day).
 */
export interface PublishedPack { sha256: string; ids: readonly string[]; live?: boolean; law_read_on?: string; made_on?: string }
/** `<pack>@<version>` to its published version: the versions that are run, and the earlier ones the code pins (`EARLIER_VERSIONS`). */
export declare function publishedPacks(dir?: string, earlier?: Readonly<Record<string, string>>): Map<string, PublishedPack>;
/** `publishedPacks`, as `<pack>@<version>` to the SHA-256 of its file. */
export declare function publishedPackHashes(dir?: string, earlier?: Readonly<Record<string, string>>): Map<string, string>;
/** What stops a report from being the record of whole runs of published packs; an empty list when nothing does. */
export declare function reportCoverageProblems(report: unknown, published?: ReadonlyMap<string, PublishedPack>): string[];
export declare function compareAnswer(expect: CaseExpectation, answer: unknown): Array<{ member: string; expected: unknown; actual: unknown }>;
export declare function runConformance(adapter: Adapter, opts?: { packs?: Pack[]; now?: () => Date }): Promise<ConformanceReport>;
export declare const REQUEST_FORMAT: 'obt-vat-conformance-request/v0';
export declare function endpointAdapter(url: string, opts?: {
  key?: string; fetchImpl?: typeof fetch; headers?: Record<string, string>; minIntervalMs?: number; maxRetryAfterMs?: number;
  sleep?: (ms: number) => Promise<void>; now?: () => number;
}): Adapter;

/** OBT Part 3's place-of-supply rule words (Part 3 clause 5.5). */
export type PlaceOfSupplyRule =
  | 'ancillary_transport' | 'cultural_activity' | 'deemed_supplier' | 'electronic_service' | 'energy_via_network'
  | 'event_admission_physical' | 'event_virtual' | 'facilitation_service' | 'general_service' | 'goods' | 'goods_chain_transport'
  | 'goods_distance_sale_imported' | 'goods_distance_sale_intra_eu' | 'goods_installed' | 'goods_on_board' | 'goods_transport'
  | 'goods_transport_intra_eu' | 'immovable_property' | 'immovable_property_transfer' | 'intermediary'
  | 'listed_service_non_eu_consumer' | 'passenger_transport' | 'restaurant_catering' | 'restaurant_catering_on_board'
  | 'transport_hire' | 'travel_agent_margin' | 'use_and_enjoyment' | 'work_on_movable_property';
export const PLACE_OF_SUPPLY_RULES: readonly PlaceOfSupplyRule[];
/** Whether `actual` cites the expected Directive provision or a point inside it ("54(1)" within "54(1)(a)"). */
export function citesWithin(actual: string, expected: string): boolean;
/** Whether `actual` holds the expected provision, less exactly ("54" holds "54(1)"). */
export function citesAround(actual: string, expected: string): boolean;
/** The expected Directive citations an answer meets only less exactly: notes, never differences. */
export function lessExactCitations(expect: CaseExpectation, answer: unknown): NonNullable<CaseResult['less_exact']>;

/** A JSON Web Key (RFC 7517) with the members of an EC key. Written out here: a Node project has no DOM library. */
export interface JsonWebKey { kty?: string; crv?: string; x?: string; y?: string; d?: string; kid?: string; alg?: string; use?: string; key_ops?: string[]; ext?: boolean }
export interface PublicJwk { kty: 'EC'; crv: 'P-256'; x: string; y: string }
export declare const REPORT_JWS_TYPE: 'obt-vat-conformance-report+jws';
export declare const LEVEL_PACKS: readonly string[];
export declare function jwkThumbprint(jwk: PublicJwk): Promise<string>;
export declare function newReportKey(): Promise<{ privateJwk: JsonWebKey; publicJwk: PublicJwk }>;
export declare function signReport(report: ConformanceReport, privateJwk: JsonWebKey): Promise<string>;
export declare function verifyReport(jws: string, publicJwk: PublicJwk): Promise<{ ok: true; report: ConformanceReport } | { ok: false; reason: string }>;
export declare function meetsLevelPacks(report: ConformanceReport): boolean;
export interface ListingEntry {
  engine: { id: string; version: string; data: string }; level: 1; company: string; run_at: string;
  /** `current`: the pack's version is the one that is run today (false: the report is of an earlier version). */
  packs: Array<{ pack: string; version: string; cases: number; passed: number; current: boolean }>;
}
/** Level 1 is the company's own signed statement: the list holds it to the published packs; it runs no engine. */
export declare function checkImplementations(
  list: unknown, readReport: (href: string) => string | Promise<string>, published?: ReadonlyMap<string, PublishedPack>,
  options?: { now?: () => Date },
): Promise<{ ok: boolean; problems: string[]; listing: ListingEntry[] }>;
