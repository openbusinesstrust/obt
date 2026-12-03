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
  };
  buyer: {
    country: string; postal_code?: string; taxable_person: boolean; vat_number?: string; vat_number_valid?: boolean;
    business_proof?: 'non_eu_tax_certificate' | 'non_eu_tax_number' | 'other_proof';
    location_evidence?: Array<{ kind: LocationEvidenceKind; country: string; provided_by: 'customer' | 'supplier' | 'third_party' }>;
    acquisitions_taxed?: boolean;
    location_presumption?: { article: 'art_24a' | 'art_24b_a' | 'art_24b_b' | 'art_24b_c'; country: string };
  };
  supply: {
    rule: PlaceOfSupplyRule; property_country?: string; performed_country?: string; departure_country?: string; arrival_country?: string;
    dispatch_country?: string; installation_country?: string; underlying_supply_country?: string; handover_country?: string;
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

export interface ConformanceCase { id: string; title: string; date: string; facts: CaseFacts; expect: CaseExpectation; rests_on: string }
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

export declare function validatePack(pack: unknown): string[];
export declare function loadPacks(dir?: string): Pack[];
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
  packs: Array<{ pack: string; version: string; cases: number; passed: number }>;
}
export declare function checkImplementations(
  list: unknown, readReport: (href: string) => string | Promise<string>,
): Promise<{ ok: boolean; problems: string[]; listing: ListingEntry[] }>;
