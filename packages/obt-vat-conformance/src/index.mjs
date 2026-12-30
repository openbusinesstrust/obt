// The OBT VAT conformance runner (OBT Part 6, clause 7).
//
// A pack is a list of cases: facts in OBT's neutral words, the date, and the decision the law expects, with the
// provision it rests on. An adapter is the developer's one function: it takes a case's facts and date and answers in
// Part 3's words (OBT Part 3, the compliance receipt). The runner asks the adapter every case, compares, and returns a
// report. The expected answers come from the law, never from an engine's output.
//
// Dependency-free ESM for Node 20+ (node:crypto for the packs' SHA-256, node:fs to read them).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPORT_FORMAT = 'obt-vat-conformance-report/v0';
/** The EU VAT Directive by its ELI: the act of every `eu_articles` entry. */
export const VAT_DIRECTIVE_ELI = 'http://data.europa.eu/eli/dir/2006/112/oj';

/**
 * The first tax point OBT's VAT tests cover. A receipt is decided under the law in force at its tax point (Directive
 * Art. 93), and OBT v0 tests that law from this day on: a case dated earlier is refused when its pack is read. An
 * engine may decide older dates; no pack tests them.
 */
export const COVERS_FROM = '2025-01-01';

const HERE = dirname(fileURLToPath(import.meta.url));
export const PACKS_DIR = join(HERE, '..', 'packs');

// The neutral words a case may use. Closed: a pack with any other key is refused, so packs stay engine-neutral.
const FACT_KEYS = {
  // small_enterprise_exempt_in: the States where a seller established elsewhere holds the small-enterprise exemption
  // (Art. 284(2), with its prior notification and EX number, 284(3), (4)); union_turnover_within_limit: Art. 284(2)(a),
  // the Union annual turnover does not exceed EUR 100 000; tbe_supplies_within_limit: Reg. 282/2011 Art. 24b second
  // subparagraph, the supplier's TBE services within EUR 100 000.
  // ioss_registered: the seller declares its distance sales of imported goods under the import scheme (Arts. 369l to
  // 369x).
  seller: [
    'country', 'region', 'oss_registered', 'union_threshold_exceeded', 'small_enterprise_exempt',
    'small_enterprise_exempt_in', 'union_turnover_within_limit', 'tbe_supplies_within_limit', 'ioss_registered',
  ],
  // business_proof: Part 3's own words for a buyer outside the EU (Reg. 282/2011 Art. 18(3)). location_evidence: the items
  // of Reg. 282/2011 Art. 24f, each { kind (Part 3 Annex A.3's location_evidence.kinds), country, provided_by }.
  // acquisitions_taxed: the buyer's intra-Community acquisitions of goods are subject to VAT (Art. 2(1)(b)(i)), so a sale
  // of goods to it is no distance sale (Art. 14(4)); false: a person of Art. 3(1). location_presumption: Reg. 282/2011
  // Art. 24a or 24b places the customer, { article (Part 3 Annex A.3's location_evidence.presumption words), country }.
  // legal_form: natural_person, legal_person or public_body, stated only where the case's own words say it (a State may
  // make a non-taxable legal person liable for a service: Spain's LIVA art. 84.Uno.3.º b)).
  buyer: [
    'country', 'postal_code', 'taxable_person', 'vat_number', 'vat_number_valid', 'business_proof', 'location_evidence',
    'acquisitions_taxed', 'location_presumption', 'legal_form',
  ],
  // The place words name the Directive's own connecting facts (Title V): where the property is (Arts. 31, 47), where
  // the service is physically carried out or the event takes place (Arts. 53 to 55), where the transport departs and
  // arrives (Arts. 37, 50, 57), where the goods are dispatched from or installed (Arts. 32, 33, 36), where the
  // underlying supply is (Art. 46), where a means of transport is handed over and for how long (Art. 56), where the
  // energy is consumed (Art. 39), the countries a passenger route covers (Art. 48), where a travel agent's bought-in
  // supplies are performed (Art. 309). art59_point is the letter of Art. 59 first paragraph, or 'none'. For the rule
  // `goods`, arrival_country is also where a dispatch or transport of the goods ends (Arts. 32, 33, 36a, 138).
  supply: [
    'rule', 'property_country', 'performed_country', 'departure_country', 'arrival_country', 'dispatch_country',
    'installation_country', 'underlying_supply_country', 'handover_country', 'hire_days', 'vessel', 'energy_to',
    'consumption_country', 'route_countries', 'bought_in_outside_eu', 'art59_point', 'national_item', 'conditions',
    // Art. 59a: where the service is effectively used and enjoyed.
    'effective_use_country',
    // underlying_supply_rule: for the rule intermediary, the kind of the supply arranged, as one of Part 3's place-of-supply
    // rule words (Art. 46 places the service where that supply is; a State's exemption of an intermediary may reach some
    // kinds only, such as Germany's of a cross-border passenger transport by air or sea, § 4 Nr. 5 Buchst. b UStG).
    'underlying_supply_rule',
    // underlying_supply_postal_code: for the rule intermediary, the postal code of the place where the arranged supply takes
    // place, beside underlying_supply_country. A State may hold territories outside the VAT area (Arts. 5 to 7), and an
    // operation there is outside it (Art. 153 exempts an intermediary's service on an operation outside the Community).
    'underlying_supply_postal_code',
    // call_off_stock { event }: the event of a call-off stock arrangement (Art. 17a): the transfer out (17a(1), not a
    // supply), the call-off (17a(3)), twelve months passed (17a(4)), a return (17a(5)), a substituted customer (17a(6)),
    // a condition that ended (17a(7)). voucher { kind, event, in_name_of_other }: a single-purpose or multi-purpose
    // voucher (Art. 30a), its transfer or its redemption (Art. 30b), and whether the transfer is made in the name of
    // another taxable person (Art. 30b(1) third subparagraph). No pack case states a voucher until an engine reads it.
    // call_off_stock also takes seller_identified_in_arrival_state on the two events that end in a transfer of the
    // seller's own goods (17a(4), (7)): that transfer is exempt only "if it had been made on behalf of another
    // taxable person" (Art. 138(2)(c)), so the VAT number of Art. 138(1)(b) is the seller's own, of the State of
    // arrival.
    'call_off_stock', 'voucher',
    // chain { transport_by, seller, intermediary_operator_gave_departure_state_number }: the same goods sold
    // successively with one transport between two Member States (Art. 36a). transport_by: who dispatches or
    // transports them; seller: where this case's seller stands (it is the party that transports, that party's
    // supplier, or it sells earlier or later in the chain); the third word is Art. 36a(2)'s fact: "the intermediary
    // operator has communicated to his supplier the VAT identification number issued to him by the Member State from
    // which the goods are dispatched or transported". For a seller that IS that operator it is the seller's own act;
    // for a seller that sells TO it, the number is `buyer.vat_number`, so the two must agree. arrival_country says
    // where the transport ends.
    // triangular { seller_number_issued_by, seller_registered_in_arrival_state }: the seller is the middle party of
    // a three-party sale (Arts. 141, 197): the Member State that issued the VAT number it bought under, and whether
    // it is registered for VAT in the State of arrival. Whether it is ESTABLISHED there (Art. 141(a): "not
    // established in the Member State concerned") needs no word: `seller.country` and `arrival_country` say it. A
    // registration is another fact, and a State's own law may ask it (Portugal, RITI Art. 15.º n.º 2 a)).
    'chain', 'triangular',
    // Goods sent to the customer from outside the Community (Art. 14(4)(2); Arts. 32, 33(b) and (c); Art. 369l).
    // imported_into: the Member State of importation. importer: `supplier` or `customer`, "the importer designated or
    // recognised under Article 201 as liable for payment of VAT" (Art. 32 second paragraph).
    // consignment_intrinsic_value_eur: the consignment's intrinsic value in euro, a number and never a yes or no,
    // against "an intrinsic value not exceeding EUR 150" (Art. 369l). excise_goods: "except products subject to excise
    // duty" (Art. 369l).
    'imported_into', 'importer', 'consignment_intrinsic_value_eur', 'excise_goods',
    // deemed_supplier { limb, sale, underlying_seller_established_in_community }: a platform that facilitates the sale
    // "shall be deemed to have received and supplied those goods himself" (Art. 14a). limb: `imported_consignment`
    // (Art. 14a(1)) or `supply_within_community` (Art. 14a(2)). sale: which of the two deemed supplies the case is,
    // `platform_to_customer` (the case's seller is the platform) or `seller_to_platform` (the case's seller is the
    // underlying seller, its buyer is the platform). The third word is Art. 14a(2)'s condition, "by a taxable person
    // not established within the Community", stated where no other word says it: on the platform's own sale under
    // Art. 14a(2). A platform that does not facilitate (Reg. 282/2011 Art. 5b) is no deemed supplier: that sale is an
    // ordinary case of the underlying seller, with no deemed_supplier.
    'deemed_supplier',
    // free_of_charge `for_business`: a service given free for the purposes of the business, which Art. 26(1)(b) does
    // not make a deemed supply (Art. 2(1)(c), "for consideration"). occasional_transaction: an occasional transaction of
    // Art. 12, which Art. 283(1)(a) keeps out of the small-enterprise scheme.
    'free_of_charge', 'occasional_transaction',
    // transported_by: who dispatches or transports the goods, itself or through someone on its behalf. For an export
    // it names the point of Art. 146(1): `supplier` is (a), "by or on behalf of the vendor"; `customer` is (b), "by or
    // on behalf of a customer not established within their respective territory".
    'transported_by',
    // goods_exported: for a transport of goods or an activity ancillary to it (the rules goods_transport,
    // goods_transport_intra_eu and ancillary_transport), true or false: the goods it carries or handles are dispatched
    // or transported out of the Community. A plain fact: whether the service is "directly connected with the
    // exportation" of the goods, which Art. 146(1)(e) exempts, is the engine's reading of the law. The transport itself
    // may end in a Member State (Madrid to the port of Lisbon, where the goods leave on a ship), so no adapter derives
    // the fact from the place words, and a case of one of those rules states it (validatePack), unless it tests that an
    // engine asks for the fact (expect.outcome not_decided, as honesty-005 leaves out hire_days). A rule that came later
    // binds only the versions that are run: an earlier version as published keeps the rules it was published under, so
    // eu-core 2026.1 to 2026.6 (eu-core-017 without it), de 2026.6 and fr 2026.6 still pass. An intermediary that
    // arranges such a transport (rule intermediary, underlying_supply_rule one of those rules) states it too: Art. 153
    // exempts an intermediary that takes part in an export (Chapter 6), so it turns on the same fact.
    'goods_exported',
  ],
};
/** The rules of a transport of goods and of an activity ancillary to it (Arts. 49, 50, 54(2)(a)): `goods_exported` is theirs, and each of their cases states it. */
const GOODS_TRANSPORT_RULES = new Set(['goods_transport', 'goods_transport_intra_eu', 'ancillary_transport']);
/** A supply whose case states `goods_exported`: a transport of goods or an activity ancillary to it (Art. 146(1)(e)), or an intermediary's service that arranges one (Art. 153). */
const statesGoodsExported = (sup) => GOODS_TRANSPORT_RULES.has(sup.rule)
  || (sup.rule === 'intermediary' && GOODS_TRANSPORT_RULES.has(sup.underlying_supply_rule));
/** OBT Part 3's place-of-supply rule words (Part 3 clause 5.5), the words a case's `supply.rule` and expected `rule` may use. */
export const PLACE_OF_SUPPLY_RULES = Object.freeze([
  'ancillary_transport', 'cultural_activity', 'deemed_supplier', 'electronic_service', 'energy_via_network',
  'event_admission_physical', 'event_virtual', 'facilitation_service', 'general_service', 'goods', 'goods_chain_transport',
  'goods_distance_sale_imported', 'goods_distance_sale_intra_eu', 'goods_installed', 'goods_on_board', 'goods_transport',
  'goods_transport_intra_eu', 'immovable_property', 'immovable_property_transfer', 'intermediary',
  'listed_service_non_eu_consumer', 'passenger_transport', 'restaurant_catering', 'restaurant_catering_on_board',
  'transport_hire', 'travel_agent_margin', 'use_and_enjoyment', 'work_on_movable_property',
]);
const RULES = new Set(PLACE_OF_SUPPLY_RULES);
const ART59_POINTS = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'none']);
/** Part 3 Annex A.3 `location_evidence.kinds`: Reg. 282/2011 Art. 24f points (a) to (f), and Art. 24b(c). */
export const LOCATION_EVIDENCE_KINDS = Object.freeze([
  'billing_address', 'ip_geolocation', 'bank_location', 'mobile_country_code', 'fixed_line_location', 'other_commercial',
  'decoder_or_viewing_card',
]);
/** Who gave an item of evidence: Reg. 282/2011 Art. 24b turns on "a person involved in the supply ... other than the supplier or the customer". */
const EVIDENCE_PROVIDERS = new Set(['customer', 'supplier', 'third_party']);
/** Part 3 Annex A.3 `location_evidence.presumption`, the presumptions that place a customer alone (Art. 24b(d) needs items). */
const LOCATION_PRESUMPTIONS = new Set(['art_24a', 'art_24b_a', 'art_24b_b', 'art_24b_c']);
const LEGAL_FORMS = new Set(['natural_person', 'legal_person', 'public_body']);
const FREE_OF_CHARGE = new Set(['for_business']);
const TRANSPORTED_BY = new Set(['supplier', 'customer']);
/** The events of a call-off stock arrangement, one for each paragraph of Directive Art. 17a that changes the answer. */
const CALL_OFF_STOCK_EVENTS = new Set(['transfer_out', 'call_off', 'twelve_months_passed', 'returned', 'customer_substituted', 'condition_ended']);
const CALL_OFF_STOCK_KEYS = new Set(['event', 'seller_identified_in_arrival_state']);
/** The two events that end in a transfer of the seller's own goods (Art. 17a(4), (7)), which Art. 138(2)(c) exempts or not. */
const CALL_OFF_STOCK_DEEMED_TRANSFERS = new Set(['twelve_months_passed', 'condition_ended']);
/** A chain sale (Art. 36a): who dispatches or transports the goods, and where the case's seller stands in the chain. */
const CHAIN_TRANSPORT_BY = new Set(['first_supplier', 'intermediary_operator', 'last_customer']);
const CHAIN_SELLERS = new Set(['the_party_that_transports', 'supplier_of_the_party_that_transports', 'earlier_in_the_chain', 'later_in_the_chain']);
const CHAIN_KEYS = new Set(['transport_by', 'seller', 'intermediary_operator_gave_departure_state_number']);
/** A party a chain does not have: the first supplier has no supplier, and nobody sells after the last customer. */
const CHAIN_NO_SUCH_SELLER = Object.freeze({ first_supplier: 'supplier_of_the_party_that_transports', last_customer: 'later_in_the_chain' });
/** Who imports goods sent from outside the Community (Art. 32 second paragraph). */
const IMPORTERS = new Set(['supplier', 'customer']);
/** The words of a sale of goods sent from outside the Community: each belongs to the rule `goods`. */
const IMPORT_WORDS = ['imported_into', 'importer', 'consignment_intrinsic_value_eur', 'excise_goods'];
/** A platform deemed to be the supplier (Art. 14a): the paragraph, and which of the two deemed supplies the case is. */
const DEEMED_SUPPLIER_LIMBS = new Set(['imported_consignment', 'supply_within_community']);
const DEEMED_SUPPLIER_SALES = new Set(['platform_to_customer', 'seller_to_platform']);
const DEEMED_SUPPLIER_KEYS = new Set(['limb', 'sale', 'underlying_seller_established_in_community']);
/**
 * Art. 14a(1): "distance sales of goods imported from third territories or third countries in consignments of an
 * intrinsic value not exceeding EUR 150". The package's one number of the law: a case over it would say the platform
 * is deemed the supplier where the law says it is not. Re-read with the packs (Directive (EU) 2025/516 Art. 2 point
 * (1) keeps the same words from 1 January 2027).
 */
const DEEMED_SUPPLIER_CONSIGNMENT_LIMIT_EUR = 150;
/** The middle party of a three-party sale (Arts. 141, 197). */
const TRIANGULAR_KEYS = new Set(['seller_number_issued_by', 'seller_registered_in_arrival_state']);
/** The Member State a VAT number names by its prefix (Greece's numbers start with EL); null when it has none. */
const vatNumberState = (n) => {
  const prefix = typeof n === 'string' ? /^[A-Za-z]{2}/.exec(n.trim())?.[0].toUpperCase() : undefined;
  return prefix === undefined ? null : prefix === 'EL' ? 'GR' : prefix;
};
/** A voucher's kind (Art. 30a(2), (3)) and what happens to it (Art. 30b). */
const VOUCHER_KINDS = new Set(['single_purpose', 'multi_purpose']);
const VOUCHER_EVENTS = new Set(['transfer', 'redemption']);
const VOUCHER_KEYS = new Set(['kind', 'event', 'in_name_of_other']);
/** Part 3 Annex A.3 `scheme`; a case's `expect.scheme` may also be null: no special scheme. */
const SCHEMES = new Set(['oss_union', 'oss_non_union', 'ioss', 'margin_scheme', 'sme', 'sme_cross_border']);
const COUNTRY = /^[A-Z]{2}$/;
const evidenceWellFormed = (list) => Array.isArray(list) && list.length > 0 && list.every((e) => isObj(e)
  && Object.keys(e).length === 3 && LOCATION_EVIDENCE_KINDS.includes(e.kind) && COUNTRY.test(e.country ?? '') && EVIDENCE_PROVIDERS.has(e.provided_by));
const EXPECT_KEYS = [
  'outcome', 'needs', 'place_of_supply', 'treatment', 'liability', 'vat_category', 'rate', 'scheme', 'basis_rate',
  'eu_articles', 'national_law',
];
const OUTCOMES = new Set(['decided', 'not_decided']);
const ANSWER_OUTCOMES = new Set(['decided', 'provisional', 'needs_facts']);

const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

// A source is the law's exact words and the place where they stand, as one legal reference (LexPin,
// `jur:act@edition[:lang]/path`, for example `eu:dir.2006.112@2025-04-14/art_44`). The reference names the act, its
// edition and the place, so it names the text too: no file path. Here only its shape: the publisher's own test parses
// it and finds the words once at that place, since the texts are not shipped.
const REF_SHAPE = /^(?:[a-z]{2}(?:-[a-z0-9]{1,3})?|int):\S+$/;
const sourcesWellFormed = (list) => Array.isArray(list) && list.length > 0 && list.every((s) => isObj(s)
  && Object.keys(s).length === 2 && typeof s.quote === 'string' && s.quote.trim() !== ''
  && typeof s.ref === 'string' && REF_SHAPE.test(s.ref));

/**
 * The pack's problems, as sentences (an empty list: the pack is well formed). `earlierVersion`: the pack is an earlier
 * version as published (`loadPack` sets it when the file's bytes are pinned in `EARLIER_VERSIONS`). A published file
 * never changes, so a rule added after it was published does not bind it: it keeps the rules it was published under.
 * One rule is of that kind today: a case of a transport of goods, or of an activity ancillary to it, states
 * `goods_exported` (from eu-core 2026.8, de 2026.7 and fr 2026.7; Art. 146(1)(e)), and so does an intermediary that
 * arranges one (Art. 153), unless it expects `not_decided`.
 */
export function validatePack(pack, { earlierVersion = false } = {}) {
  const bad = [];
  if (!isObj(pack)) return ['the pack is not an object'];
  for (const k of ['pack', 'version', 'title', 'law_read_on']) if (typeof pack[k] !== 'string' || !pack[k]) bad.push(`pack.${k} is missing`);
  if (!Array.isArray(pack.cases) || pack.cases.length === 0) return [...bad, 'pack.cases is empty'];
  const ids = new Set();
  for (const c of pack.cases) {
    const at = `case ${c?.id ?? '?'}`;
    if (!isObj(c) || typeof c.id !== 'string') { bad.push(`${at}: no id`); continue; }
    if (ids.has(c.id)) bad.push(`${at}: the id is used twice`);
    ids.add(c.id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date ?? '')) bad.push(`${at}: date is not YYYY-MM-DD`);
    else if (c.date < COVERS_FROM) bad.push(`${at}: the date is before ${COVERS_FROM}, the first tax point OBT's tests cover`);
    if (typeof c.rests_on !== 'string' || !c.rests_on) bad.push(`${at}: rests_on (the law) is missing`);
    // The law's own words the case rests on, each with the place where they stand (whether the words are there is the
    // publisher's test, since the texts are not shipped).
    if (c.sources !== undefined && !sourcesWellFormed(c.sources)) bad.push(`${at}: sources is a list of { quote, ref }: the exact words, and the place where they stand as a legal reference ("eu:dir.2006.112@2025-04-14/art_44")`);
    for (const [party, keys] of Object.entries(FACT_KEYS)) {
      const f = c.facts?.[party];
      if (!isObj(f)) { bad.push(`${at}: facts.${party} is missing`); continue; }
      for (const k of Object.keys(f)) if (!keys.includes(k)) bad.push(`${at}: facts.${party}.${k} is not an OBT fact word`);
    }
    for (const k of Object.keys(c.facts ?? {})) if (!(k in FACT_KEYS)) bad.push(`${at}: facts.${k} is not an OBT fact group`);
    const sel = isObj(c.facts?.seller) ? c.facts.seller : {};
    const buy = isObj(c.facts?.buyer) ? c.facts.buyer : {};
    if (sel.small_enterprise_exempt_in !== undefined && !(Array.isArray(sel.small_enterprise_exempt_in) && sel.small_enterprise_exempt_in.length > 0 && sel.small_enterprise_exempt_in.every((x) => COUNTRY.test(x)))) bad.push(`${at}: facts.seller.small_enterprise_exempt_in is a list of ISO country codes`);
    for (const k of ['union_turnover_within_limit', 'tbe_supplies_within_limit']) if (sel[k] !== undefined && typeof sel[k] !== 'boolean') bad.push(`${at}: facts.seller.${k} is true or false`);
    if (buy.location_evidence !== undefined && !evidenceWellFormed(buy.location_evidence)) bad.push(`${at}: facts.buyer.location_evidence is a list of { kind, country, provided_by }, kind from Annex A.3, provided_by customer, supplier or third_party`);
    const sup = isObj(c.facts?.supply) ? c.facts.supply : {};
    if (sup.effective_use_country !== undefined && !COUNTRY.test(sup.effective_use_country)) bad.push(`${at}: facts.supply.effective_use_country is an ISO country code`);
    if (buy.acquisitions_taxed !== undefined && typeof buy.acquisitions_taxed !== 'boolean') bad.push(`${at}: facts.buyer.acquisitions_taxed is true or false`);
    if (buy.legal_form !== undefined && !LEGAL_FORMS.has(buy.legal_form)) bad.push(`${at}: facts.buyer.legal_form is natural_person, legal_person or public_body`);
    const lp = buy.location_presumption;
    if (lp !== undefined && !(isObj(lp) && Object.keys(lp).length === 2 && LOCATION_PRESUMPTIONS.has(lp.article) && COUNTRY.test(lp.country ?? ''))) {
      bad.push(`${at}: facts.buyer.location_presumption is { article: art_24a, art_24b_a, art_24b_b or art_24b_c, country }`);
    }
    if (sup.free_of_charge !== undefined && !FREE_OF_CHARGE.has(sup.free_of_charge)) bad.push(`${at}: facts.supply.free_of_charge is for_business`);
    if (sup.occasional_transaction !== undefined && sup.occasional_transaction !== true) bad.push(`${at}: facts.supply.occasional_transaction is true or absent`);
    if (sup.transported_by !== undefined && !TRANSPORTED_BY.has(sup.transported_by)) bad.push(`${at}: facts.supply.transported_by is supplier or customer`);
    const callOff = sup.call_off_stock;
    if (callOff !== undefined) {
      const identified = isObj(callOff) ? callOff.seller_identified_in_arrival_state : undefined;
      if (!(isObj(callOff) && Object.keys(callOff).every((k) => CALL_OFF_STOCK_KEYS.has(k)) && CALL_OFF_STOCK_EVENTS.has(callOff.event)
        && (identified === undefined || typeof identified === 'boolean'))) {
        bad.push(`${at}: facts.supply.call_off_stock is { event, seller_identified_in_arrival_state: true or false (two events only) }, event: ${[...CALL_OFF_STOCK_EVENTS].join(', ')}`);
      } else if (CALL_OFF_STOCK_DEEMED_TRANSFERS.has(callOff.event) !== (identified !== undefined)) {
        bad.push(`${at}: facts.supply.call_off_stock.seller_identified_in_arrival_state is stated on ${[...CALL_OFF_STOCK_DEEMED_TRANSFERS].join(' and ')} (the transfer of Art. 17a(4), (7), exempt or not under Art. 138(2)(c)), and on no other event`);
      }
    }
    const chain = sup.chain;
    if (chain !== undefined) {
      const gave = isObj(chain) ? chain.intermediary_operator_gave_departure_state_number : undefined;
      if (!(isObj(chain) && Object.keys(chain).every((k) => CHAIN_KEYS.has(k)) && CHAIN_TRANSPORT_BY.has(chain.transport_by) && CHAIN_SELLERS.has(chain.seller)
        && (gave === undefined || typeof gave === 'boolean'))) {
        bad.push(`${at}: facts.supply.chain is { transport_by: ${[...CHAIN_TRANSPORT_BY].join(', ')}; seller: ${[...CHAIN_SELLERS].join(', ')}; intermediary_operator_gave_departure_state_number: true or false (optional) }`);
      } else if (CHAIN_NO_SUCH_SELLER[chain.transport_by] === chain.seller) {
        bad.push(`${at}: facts.supply.chain: with transport_by ${chain.transport_by} no party is the seller ${chain.seller}`);
      } else if (gave !== undefined && chain.transport_by !== 'intermediary_operator') {
        // Art. 36a(3): the intermediary operator is "a supplier within the chain other than the first supplier" who
        // transports the goods. When the first supplier or the last customer transports them, the chain has none.
        bad.push(`${at}: facts.supply.chain.intermediary_operator_gave_departure_state_number: with transport_by ${chain.transport_by} the chain has no intermediary operator (Art. 36a(3))`);
      } else if (gave !== undefined && chain.seller === 'supplier_of_the_party_that_transports') {
        // The seller sells TO the intermediary operator: the number that operator gave it is the buyer's number.
        const numberOfDepartureState = vatNumberState(buy.vat_number) !== null && vatNumberState(buy.vat_number) === sup.dispatch_country;
        if (gave !== numberOfDepartureState) {
          bad.push(`${at}: facts.supply.chain.intermediary_operator_gave_departure_state_number is ${gave}, and the seller sells to that operator: facts.buyer.vat_number must then ${gave ? 'be' : 'not be'} a number of facts.supply.dispatch_country, the State the goods leave (Art. 36a(2))`);
        }
      }
      if (sup.rule !== 'goods') bad.push(`${at}: facts.supply.chain belongs to the rule goods (Art. 36a: the same goods supplied successively)`);
    }
    const triangular = sup.triangular;
    if (triangular !== undefined) {
      if (!(isObj(triangular) && Object.keys(triangular).every((k) => TRIANGULAR_KEYS.has(k)) && COUNTRY.test(triangular.seller_number_issued_by ?? '')
        && (triangular.seller_registered_in_arrival_state === undefined || typeof triangular.seller_registered_in_arrival_state === 'boolean'))) {
        bad.push(`${at}: facts.supply.triangular is { seller_number_issued_by: a Member State, seller_registered_in_arrival_state: true or false (optional) }`);
      }
      if (chain === undefined) bad.push(`${at}: facts.supply.triangular needs facts.supply.chain (Art. 141: a three-party sale is a chain with one transport)`);
    }
    const voucher = sup.voucher;
    if (voucher !== undefined && !(isObj(voucher) && Object.keys(voucher).every((k) => VOUCHER_KEYS.has(k)) && VOUCHER_KINDS.has(voucher.kind)
      && VOUCHER_EVENTS.has(voucher.event) && (voucher.in_name_of_other === undefined || typeof voucher.in_name_of_other === 'boolean'))) {
      bad.push(`${at}: facts.supply.voucher is { kind: single_purpose or multi_purpose, event: transfer or redemption, in_name_of_other: true or false (optional) }`);
    }
    if (sup.imported_into !== undefined && !COUNTRY.test(sup.imported_into)) bad.push(`${at}: facts.supply.imported_into is an ISO country code, the Member State of importation`);
    if (sup.importer !== undefined && !IMPORTERS.has(sup.importer)) bad.push(`${at}: facts.supply.importer is supplier or customer`);
    const value = sup.consignment_intrinsic_value_eur;
    if (value !== undefined && !(typeof value === 'number' && Number.isFinite(value) && value > 0)) bad.push(`${at}: facts.supply.consignment_intrinsic_value_eur is a number above zero, in euro`);
    if (sup.excise_goods !== undefined && typeof sup.excise_goods !== 'boolean') bad.push(`${at}: facts.supply.excise_goods is true or false`);
    for (const k of IMPORT_WORDS) if (sup[k] !== undefined && sup.rule !== 'goods') bad.push(`${at}: facts.supply.${k} belongs to the rule goods (goods sent from outside the Community)`);
    if (sel.ioss_registered !== undefined && typeof sel.ioss_registered !== 'boolean') bad.push(`${at}: facts.seller.ioss_registered is true or false`);
    // The scheme covers a consignment "of an intrinsic value not exceeding EUR 150" (Art. 369l), so a seller under the
    // scheme that sells goods sent from outside the Community states the value: the decision turns on it.
    if (sel.ioss_registered === true && (sup.imported_into !== undefined || sup.importer !== undefined) && value === undefined) bad.push(`${at}: facts.seller.ioss_registered is true and the goods are imported: facts.supply.consignment_intrinsic_value_eur is needed (Art. 369l)`);
    const deemed = sup.deemed_supplier;
    if (deemed !== undefined) {
      const established = isObj(deemed) ? deemed.underlying_seller_established_in_community : undefined;
      if (!(isObj(deemed) && Object.keys(deemed).every((k) => DEEMED_SUPPLIER_KEYS.has(k)) && DEEMED_SUPPLIER_LIMBS.has(deemed.limb) && DEEMED_SUPPLIER_SALES.has(deemed.sale)
        && (established === undefined || typeof established === 'boolean'))) {
        bad.push(`${at}: facts.supply.deemed_supplier is { limb: ${[...DEEMED_SUPPLIER_LIMBS].join(' or ')}; sale: ${[...DEEMED_SUPPLIER_SALES].join(' or ')}; underlying_seller_established_in_community: false (the platform's sale under Art. 14a(2) only) }`);
      } else {
        // Art. 14a(2): "by a taxable person not established within the Community". On the platform's own sale the
        // case's seller is the platform, so the case states it; elsewhere seller.country says it, or the paragraph
        // does not turn on it.
        const platformSaleWithin = deemed.limb === 'supply_within_community' && deemed.sale === 'platform_to_customer';
        if (platformSaleWithin && established !== false) bad.push(`${at}: facts.supply.deemed_supplier.underlying_seller_established_in_community is false on the platform's sale under Art. 14a(2) ("by a taxable person not established within the Community"); with a seller established there the platform is no deemed supplier`);
        if (!platformSaleWithin && established !== undefined) bad.push(`${at}: facts.supply.deemed_supplier.underlying_seller_established_in_community is stated on the platform's sale under Art. 14a(2) only (limb supply_within_community, sale platform_to_customer)`);
        // The buyer of the underlying seller's supply is the platform, so the case says where the goods go.
        if (deemed.sale === 'seller_to_platform' && sup.arrival_country === undefined) bad.push(`${at}: facts.supply.deemed_supplier: sale seller_to_platform needs facts.supply.arrival_country, where the transport to the final customer ends`);
        if (deemed.limb === 'imported_consignment') {
          if (value === undefined) bad.push(`${at}: facts.supply.deemed_supplier: limb imported_consignment needs facts.supply.consignment_intrinsic_value_eur (Art. 14a(1))`);
          else if (typeof value === 'number' && value > DEEMED_SUPPLIER_CONSIGNMENT_LIMIT_EUR) bad.push(`${at}: facts.supply.deemed_supplier: limb imported_consignment is for a consignment "of an intrinsic value not exceeding EUR ${DEEMED_SUPPLIER_CONSIGNMENT_LIMIT_EUR}" (Art. 14a(1)), and this one is of ${value} euro`);
        }
      }
      if (sup.rule !== 'goods') bad.push(`${at}: facts.supply.deemed_supplier belongs to the rule goods (Art. 14a)`);
      // Art. 36a(4): "This Article shall not apply to the situations covered by Article 14a."
      for (const k of ['chain', 'triangular', 'call_off_stock']) if (sup[k] !== undefined) bad.push(`${at}: facts.supply.deemed_supplier stands with no ${k} beside it (Art. 36a(4); Art. 36b ascribes the transport)`);
    }
    if (!RULES.has(sup.rule)) bad.push(`${at}: facts.supply.rule is not an OBT place-of-supply rule`);
    if (sup.underlying_supply_rule !== undefined) {
      if (!RULES.has(sup.underlying_supply_rule)) bad.push(`${at}: facts.supply.underlying_supply_rule is not an OBT place-of-supply rule`);
      if (sup.rule !== 'intermediary') bad.push(`${at}: facts.supply.underlying_supply_rule belongs to the rule intermediary (Art. 46)`);
    }
    if (sup.goods_exported === undefined) {
      // A case that tests that the engine asks for the fact leaves it out on purpose (Part 6 clause 7.1).
      if (statesGoodsExported(sup) && !earlierVersion && c.expect?.outcome !== 'not_decided') bad.push(`${at}: facts.supply.goods_exported (true or false) is stated on a transport of goods or an activity ancillary to it, and on an intermediary's service that arranges one: whether the goods leave the Community (Arts. 146(1)(e) and 153)`);
    } else {
      if (typeof sup.goods_exported !== 'boolean') bad.push(`${at}: facts.supply.goods_exported is true or false`);
      if (!statesGoodsExported(sup)) bad.push(`${at}: facts.supply.goods_exported belongs to a transport of goods or an activity ancillary to it (${[...GOODS_TRANSPORT_RULES].join(', ')}; Art. 146(1)(e)), or to an intermediary that arranges one (underlying_supply_rule; Art. 153)`);
    }
    if (sup.underlying_supply_postal_code !== undefined) {
      if (typeof sup.underlying_supply_postal_code !== 'string' || sup.underlying_supply_postal_code.trim() === '') bad.push(`${at}: facts.supply.underlying_supply_postal_code is a postal code, as text`);
      if (sup.rule !== 'intermediary') bad.push(`${at}: facts.supply.underlying_supply_postal_code belongs to the rule intermediary (Art. 46)`);
      if (sup.underlying_supply_country === undefined) bad.push(`${at}: facts.supply.underlying_supply_postal_code stands beside facts.supply.underlying_supply_country`);
    }
    if (sup.art59_point !== undefined && !ART59_POINTS.has(sup.art59_point)) bad.push(`${at}: facts.supply.art59_point is a letter of Art. 59 or 'none'`);
    if (sup.energy_to !== undefined && sup.energy_to !== 'taxable_dealer' && sup.energy_to !== 'end_user') bad.push(`${at}: facts.supply.energy_to is taxable_dealer or end_user`);
    if (sup.hire_days !== undefined && !(Number.isInteger(sup.hire_days) && sup.hire_days > 0)) bad.push(`${at}: facts.supply.hire_days is a whole number of days`);
    if (sup.bought_in_outside_eu !== undefined && !['none', 'all', 'partly'].includes(sup.bought_in_outside_eu)) bad.push(`${at}: facts.supply.bought_in_outside_eu is none, all or partly`);
    if (sup.route_countries !== undefined && !(Array.isArray(sup.route_countries) && sup.route_countries.length > 0 && sup.route_countries.every((x) => typeof x === 'string'))) bad.push(`${at}: facts.supply.route_countries is a list of countries`);
    if (isObj(c.expect?.place_of_supply) && c.expect.place_of_supply.rule !== undefined && !RULES.has(c.expect.place_of_supply.rule)) bad.push(`${at}: expect.place_of_supply.rule is not an OBT place-of-supply rule`);
    if (!isObj(c.expect)) { bad.push(`${at}: expect is missing`); continue; }
    if (c.expect.eu_articles !== undefined && !(Array.isArray(c.expect.eu_articles) && c.expect.eu_articles.every((a) => citationParts(a) !== null))) bad.push(`${at}: expect.eu_articles is a list of Directive citations ("54(1)", "Annex III(10)")`);
    for (const k of Object.keys(c.expect)) if (!EXPECT_KEYS.includes(k)) bad.push(`${at}: expect.${k} is not an expectation`);
    if (c.expect.outcome !== undefined && !OUTCOMES.has(c.expect.outcome)) bad.push(`${at}: expect.outcome is decided or not_decided`);
    if (c.expect.scheme !== undefined && c.expect.scheme !== null && !SCHEMES.has(c.expect.scheme)) bad.push(`${at}: expect.scheme is a word of Annex A.3, or null (no special scheme)`);
  }
  return bad;
}

/** The SHA-256 of a file's bytes, in hex. */
const sha256Of = (bytes) => createHash('sha256').update(bytes).digest('hex');

/**
 * The name of the first member that a JSON text writes twice in one object; null when it writes none twice.
 * `JSON.parse` keeps the last of two members of one name, so a text with `"pass": false ... "pass": true` reads one
 * way to a person and the other way to a program. A pack file and a signed report with such a member are refused.
 * `text` is JSON that `JSON.parse` reads.
 */
export function repeatedJsonMember(text) {
  const open = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const top = open[open.length - 1];
    if (ch === '"') {
      let end = i + 1;
      while (end < text.length && text[end] !== '"') end += text[end] === '\\' ? 2 : 1;
      if (top?.names && top.atName) {
        const name = JSON.parse(text.slice(i, end + 1));
        if (top.names.has(name)) return name;
        top.names.add(name);
        top.atName = false;
      }
      i = end;
    } else if (ch === '{') open.push({ names: new Set(), atName: true });
    else if (ch === '[') open.push({ names: null, atName: false });
    else if (ch === '}' || ch === ']') open.pop();
    else if (ch === ',' && top?.names) top.atName = true;
  }
  return null;
}

const LONE_SURROGATE = /\p{Cs}/u;
const NONCHARACTER = /\p{Noncharacter_Code_Point}/u;
const strayIn = (s) => (LONE_SURROGATE.test(s) ? 'a surrogate that is no half of a pair' : NONCHARACTER.test(s) ? 'a noncharacter' : null);
/**
 * What a parsed JSON value holds that I-JSON does not take (RFC 7493 clause 2.1), in a member name or a text value at
 * any depth: 'a surrogate that is no half of a pair', 'a noncharacter', or null. `JSON.parse` reads both, and two
 * readers do not agree on what such a text is (one replaces the code point, one keeps it, one stops), so a pack
 * file and a signed report with one are refused, and no report with one is signed. No recursion.
 * This package stands alone, so these are its own lines: the same as the OBT checker's (`src/iJson.mjs`) and the OBT
 * rules package's (`src/iJson.ts`). One table of cases, the checker's `fixtures/i-json-vectors.json`, holds the three
 * copies to one answer.
 */
export function strayCodePointOf(value) {
  const stack = [value];
  while (stack.length > 0) {
    const v = stack.pop();
    if (typeof v === 'string') { const stray = strayIn(v); if (stray !== null) return stray; continue; }
    if (v === null || typeof v !== 'object') continue;
    if (Array.isArray(v)) { for (const x of v) stack.push(x); continue; }
    for (const name of Object.keys(v)) { const stray = strayIn(name); if (stray !== null) return stray; stack.push(v[name]); }
  }
  return null;
}

const PLAIN_NAME = /^[A-Za-z_][A-Za-z0-9_#-]*$/;
/**
 * `strayCodePointOf`, with the place: `{ holds, at, inName }` for the FIRST member, in the order of the value's own
 * members, whose name or text holds one; null when none does. `at` is the member's path from the top
 * (`results[3].differences[0].got`); with `inName` it is the path of the OBJECT whose member name holds the code
 * point (the name itself cannot be shown). No recursion.
 */
export function strayMemberOf(value) {
  const stack = [{ v: value, at: '' }];
  while (stack.length > 0) {
    const { v, at } = stack.pop();
    if (typeof v === 'string') { const holds = strayIn(v); if (holds !== null) return { holds, at, inName: false }; continue; }
    if (v === null || typeof v !== 'object') continue;
    // The children go on the stack last first, so the first member is read first.
    if (Array.isArray(v)) { for (let i = v.length - 1; i >= 0; i -= 1) stack.push({ v: v[i], at: `${at}[${i}]` }); continue; }
    const names = Object.keys(v);
    for (const name of names) { const holds = strayIn(name); if (holds !== null) return { holds, at, inName: true }; }
    for (let i = names.length - 1; i >= 0; i -= 1) {
      const name = names[i];
      stack.push({ v: v[name], at: PLAIN_NAME.test(name) ? (at === '' ? name : `${at}.${name}`) : `${at}[${JSON.stringify(name)}]` });
    }
  }
  return null;
}
/** One line for a refusal: `company.name holds a noncharacter`, `a member name of results[0] holds ...`. */
const strayText = (stray) => (stray.inName
  ? `a member name ${stray.at === '' ? 'at the top' : `of ${stray.at}`} holds ${stray.holds}`
  : `${stray.at === '' ? 'the value' : stray.at} holds ${stray.holds}`);

/**
 * One pack file, checked, with the SHA-256 of its bytes. For a pack that `loadPacks` does not read: an earlier version
 * in `packs/archive/`, or a pack of your own. `runConformance(adapter, { packs: [loadPack(file)] })` runs it.
 * `earlier`: the earlier published versions (default `EARLIER_VERSIONS`, as in `loadPublishedPacks`); a file whose
 * bytes are pinned there is checked by the rules it was published under.
 */
export function loadPack(file, { earlier = EARLIER_VERSIONS } = {}) {
  const bytes = readFileSync(file);
  const text = bytes.toString('utf8');
  const pack = JSON.parse(text);
  const twice = repeatedJsonMember(text);
  if (twice !== null) throw new Error(`${basename(file)}: the member "${twice}" is written twice in one object`);
  const stray = strayMemberOf(pack);
  if (stray !== null) throw new Error(`${basename(file)}: ${strayText(stray)} (not I-JSON, RFC 7493 clause 2.1)`);
  // An earlier version as published is checked by the rules it was published under (validatePack, `earlierVersion`).
  const bad = validatePack(pack, { earlierVersion: earlierVersionOf(bytes, earlier) !== null });
  if (bad.length) throw new Error(`${basename(file)}: ${bad.join('; ')}`);
  return { ...pack, sha256: sha256Of(bytes) };
}

/**
 * The names of the pack files of `dir` that are run, in a stable order: each `.json` file that has no file of the same
 * name in `dir/archive/`. A file that has one is an earlier version, kept at the address it was published at so that
 * the address keeps answering; it is not run. Every place that lists a folder of packs asks this one function.
 */
export function livePackFiles(dir = PACKS_DIR) {
  return readdirSync(dir).filter((f) => f.endsWith('.json') && !existsSync(join(dir, 'archive', f))).sort();
}

/**
 * Every pack of `dir` that is run (default: this package's own; `livePackFiles`), each with the SHA-256 of its bytes.
 * One file per pack: a pack's earlier versions are kept in `packs/archive/`, byte for byte, and are not read (a
 * subfolder is no pack). Two files that state the same pack are refused, so a run never asks one pack twice; a folder
 * of several versions of one pack (the archive) is read one file at a time, with `loadPack`.
 */
export function loadPacks(dir = PACKS_DIR) {
  const fileOf = new Map();
  return livePackFiles(dir).map((f) => {
    const pack = loadPack(join(dir, f));
    if (fileOf.has(pack.pack)) throw new Error(`${f}: the pack ${pack.pack} is also ${fileOf.get(pack.pack)} in this folder; a folder read whole holds one version of each pack (read one file with loadPack)`);
    fileOf.set(pack.pack, f);
    return pack;
  });
}

/**
 * Every earlier version of these packs that was published: `<pack>@<version>` to the SHA-256 of its file. THE CODE PINS
 * THEM. A file of `packs/archive/` is a published version only with the hash written here, so a file that is added to
 * the folder, or changed there, is none: a list of hashes in the folder itself would vouch for itself. A release adds
 * one line for each version it replaces, with the hash of the file as it was published. `packs/archive.sha256` holds
 * the same hashes for `shasum -a 256 -c`; the package's test holds the two together.
 *
 * Re-issued on 15 December 2026: eu-commission 2026.1 and 2026.2 and pt 2026.2. Their example VAT numbers passed their
 * check digits, so a real business could hold them; each is now the failing number that version 2026.3 of the same
 * case uses (PT500000001, ESB87654321, FR12345678901). No other byte changed, and no case's answer. The hashes below
 * are of the files as re-issued. As first published: eu-commission@2026.1 eb900c76fea1045569e8508bf474cca23e02e2e10e792eb829e3f309b8d189ca,
 * eu-commission@2026.2 311c3f97493902210d9f1c2a57af4cead676b1232977fd6e1ad1a1762eb50029,
 * pt@2026.2 69a2cef0d1f0808fc1230505c12e7e90267406da05e9a63cb954ce042acb3c3e.
 */
export const EARLIER_VERSIONS = Object.freeze({
  'de@2026.6': 'f0e1060b53c64c512704f9baad79e6b92c51d3fd5882bb13d7e4f30acf35c283',
  'de@2026.7': '3ddee4e7862633de7f309436a9a9c377e4b2626de674852408907d309a3ae518',
  'es@2026.4': '1f259a401498e9d4010bb244c626e82393b655af4ad6090ce472070c23c22c16',
  'eu-commission@2026.1': '632ea1e0c035560f244ecd48e807b7c39bddae997cec40387cd4066ec10a4984',
  'eu-commission@2026.2': '8dd795b86c587488a3e4cc15a8add4d537fc010c0bab4b7ce51e9c5d9146d1b6',
  'eu-commission@2026.3': '6bc2b506c6fbef5c5df7c7f192e1259926bc686f47b4007b1f999b69aa686930',
  'eu-commission@2026.4': '36e8a4e758e2112b7d322111e0d642518e11de644a5ae0078158463db61b3729',
  'eu-commission@2026.5': 'fae2c25da03db97dde92b7b2d77ac82df9e1eac52b5376d66f4a8b5a19c8abb5',
  'eu-core@2026.1': '3097982a30184a071acd441365d20df4281966a019b57c7dafa4aa4850912125',
  'eu-core@2026.2': '51de79fd6d0d265c6c133c89621118a9da5c94abef4fd5600a42e09a73e3ae81',
  'eu-core@2026.3': 'c58c9f819b8416f569abe938986982ba666a8e138926f3d01663849c6fdbe1d0',
  'eu-core@2026.4': '87169b3030dd5f1b33ab7b4fc00092a62dfba891e3e64b027c69dc189b6191aa',
  'eu-core@2026.5': 'e394e36d53ccd74113bc185f8e4bb5804b1b7fbad25646e8b72c5c1f3f58bca3',
  'eu-core@2026.6': 'b193a8e7773cd2f3d367589b1de71ddb726890b0bf1cc51e3b36918ac8149d80',
  'eu-core@2026.7': '38e85b9e017e75b30cf7ca88ccc047fa89a6c95678d3a142784d46a7800111e8',
  'fr@2026.6': '51fd8f2f55048849f6a8a5901e9f30e4b77186fd3a1b75a235efe4dd0da255d0',
  'fr@2026.7': '3237d676d42b9f06d8b8ca7c51386b9bce8270acebd7ecdcc1bedb69e1b05305',
  'honesty@2026.1': 'ac8bce231d3daaed1a186295704a1eb076f60e121ffaa5b68a482433a72c8b3c',
  'pt@2026.1': '5847e9955a64de199372de76189fcf22f14c9bff12e5ed47d816f1bedf8bdc3b',
  'pt@2026.2': 'f4cf39b25f99865fd44b676b9340156408be8293a6ac717d7836cc421f6ca113',
  'pt@2026.3': '254364aaa574b12c7ab233330f4673940b0f2882b00d8b8e0ecf1c07307fe5c7',
  'pt@2026.4': 'cdd95e515085c68db15a61583b2dcc83b79f930da2b63f9cf15d85b952c89d1e',
});

/**
 * The day (UTC) each version was made, for every version that is run or was published: the first day its published
 * bytes stood in this package's history (the first commit that holds the file's exact blob, at any path). No report ran
 * a pack before it existed (`checkImplementations`), and `law_read_on`, the day its law was read, can be earlier:
 * eu-core 2026.8 was made on 27 December 2026 from law read on 3 December. The check takes the later of the two days.
 * The day is of the bytes, not of the file's name: a version that was re-issued (eu-commission 2026.1 and 2026.2, pt
 * 2026.2: see `EARLIER_VERSIONS`) has the day of its re-issued bytes, and a file whose published bytes were put back
 * keeps the first day those bytes stood. THE CODE PINS THEM, as it pins the hashes: a version that is made adds its
 * line in the same change, and the package's test holds every version that is run or published to one line.
 */
export const MADE_ON = Object.freeze({
  'de@2026.6': '2026-12-20', 'de@2026.7': '2026-12-27', 'de@2026.8': '2026-12-29',
  'es@2026.4': '2026-12-16', 'es@2026.6': '2026-12-20',
  'eu-commission@2026.1': '2026-12-16', 'eu-commission@2026.2': '2026-12-16', 'eu-commission@2026.3': '2026-12-03',
  'eu-commission@2026.4': '2026-12-13', 'eu-commission@2026.5': '2026-12-18', 'eu-commission@2026.6': '2026-12-20',
  'eu-core@2026.1': '2026-12-02', 'eu-core@2026.2': '2026-12-03', 'eu-core@2026.3': '2026-12-03',
  'eu-core@2026.4': '2026-12-13', 'eu-core@2026.5': '2026-12-18', 'eu-core@2026.6': '2026-12-20',
  'eu-core@2026.7': '2026-12-21', 'eu-core@2026.8': '2026-12-27',
  'fr@2026.6': '2026-12-20', 'fr@2026.7': '2026-12-27', 'fr@2026.8': '2026-12-28',
  'honesty@2026.1': '2026-12-02', 'honesty@2026.3': '2026-12-03',
  'pt@2026.1': '2026-12-02', 'pt@2026.2': '2026-12-16', 'pt@2026.3': '2026-12-03', 'pt@2026.4': '2026-12-13',
  'pt@2026.6': '2026-12-20',
});

/**
 * `<pack>@<version>` when `bytes` are the exact bytes of an earlier published version's file (`earlier`, default
 * `EARLIER_VERSIONS`); null when they are not. One rule for every place that asks "was this file published as it is".
 */
export function earlierVersionOf(bytes, earlier = EARLIER_VERSIONS) {
  let pack;
  try { pack = JSON.parse(Buffer.from(bytes).toString('utf8')); } catch { return null; }
  if (!isObj(pack)) return null;
  const key = `${String(pack.pack)}@${String(pack.version)}`;
  return Object.hasOwn(earlier, key) && earlier[key] === sha256Of(bytes) ? key : null;
}

/**
 * Every published version of the packs of `dir` (default: this package's own): `<pack>@<version>` to the SHA-256 of
 * its file, the ids of its cases, `live` (true for the version that is run), `law_read_on` (the day the law was read
 * for it) and `made_on` (the day it was made, `MADE_ON`, when the code pins one): the version did not exist before
 * the later of the two. The versions that are run, and each
 * earlier version in `dir/archive/`. An archive file is taken only when it is an earlier published version by its
 * SHA-256 (`earlierVersionOf`; `earlier`, default the code's own pins): a file that was changed, or that the pins do
 * not name, is refused. A report names each pack by its name, version and SHA-256, so this is what ties a report to
 * the files that were published, and to every case of each.
 */
export function publishedPacks(dir = PACKS_DIR, earlier = EARLIER_VERSIONS) {
  const madeOn = (key) => (Object.hasOwn(MADE_ON, key) ? { made_on: MADE_ON[key] } : {});
  const out = new Map(loadPacks(dir).map((p) => { const key = `${p.pack}@${p.version}`; return [key, { sha256: p.sha256, ids: p.cases.map((c) => c.id), live: true, law_read_on: p.law_read_on, ...madeOn(key) }]; }));
  const archive = join(dir, 'archive');
  if (!existsSync(archive)) return out;
  for (const f of readdirSync(archive).filter((n) => n.endsWith('.json')).sort()) {
    const bytes = readFileSync(join(archive, f));
    const key = earlierVersionOf(bytes, earlier);
    if (key === null) throw new Error(`archive/${f}: it is not an earlier published version by its SHA-256 (the code pins each one: EARLIER_VERSIONS)`);
    if (out.has(key)) throw new Error(`archive/${f}: ${key} is published twice`);
    const old = JSON.parse(bytes.toString('utf8'));
    out.set(key, { sha256: sha256Of(bytes), ids: old.cases.map((c) => c.id), live: false, law_read_on: old.law_read_on, ...madeOn(key) });
  }
  return out;
}

/**
 * Every published version of the packs of `dir`, read whole: the live ones (`loadPacks`) and each earlier version in
 * `dir/archive/` that is one by its SHA-256 (`earlierVersionOf`). A thing made from an earlier version (an issuer test
 * set) names that version and is read against it: a later version of a pack does not change it.
 */
export function loadPublishedPacks(dir = PACKS_DIR, earlier = EARLIER_VERSIONS) {
  const archive = join(dir, 'archive');
  const old = existsSync(archive)
    ? readdirSync(archive).filter((n) => n.endsWith('.json')).sort()
      .filter((f) => earlierVersionOf(readFileSync(join(archive, f)), earlier) !== null)
      .map((f) => loadPack(join(archive, f), { earlier }))
    : [];
  return [...loadPacks(dir), ...old];
}

/** `publishedPacks`, as `<pack>@<version>` to the SHA-256 of its file. */
export function publishedPackHashes(dir = PACKS_DIR, earlier = EARLIER_VERSIONS) {
  return new Map([...publishedPacks(dir, earlier)].map(([key, p]) => [key, p.sha256]));
}

/** The members of one answer that differ from the case's expectation: [] when it passes. */
/**
 * A Directive citation as its parts: "54(2)(b)" -> ["54", "2", "b"]; a point of Annex III, as OBT Part 3 writes it
 * (OBT-RCP-5.5-36), "Annex III(10)" -> ["Annex III", "10"]; null when it is not one.
 */
function citationParts(article) {
  if (typeof article !== 'string') return null;
  const annex = /^Annex III\(([0-9]{1,2}[a-z]?)\)$/.exec(article);
  if (annex) return ['Annex III', annex[1]];
  const m = /^(\d+[a-z]*)((?:\([0-9a-z]+\))*)$/.exec(article);
  if (!m) return null;
  return [m[1], ...[...m[2].matchAll(/\(([0-9a-z]+)\)/g)].map((x) => x[1])];
}

/**
 * Whether `actual` cites the expected provision or a point inside it: a case that expects "54(1)" passes "54(1)" and
 * "54(1)(a)", never "54" (less exact) or "54(2)". The case names the point the law decides on.
 */
export function citesWithin(actual, expected) {
  const a = citationParts(actual), e = citationParts(expected);
  return !!a && !!e && e.length <= a.length && e.every((x, i) => a[i] === x);
}

/**
 * Whether `actual` cites a provision that holds the expected one, less exactly: "54" holds "54(1)". The answer names
 * the right article but not the rule the law decides on; the decision itself is checked member by member.
 */
export function citesAround(actual, expected) {
  const a = citationParts(actual), e = citationParts(expected);
  return !!a && !!e && a.length < e.length && a.every((x, i) => e[i] === x);
}

/** How the answer's Directive citations meet one the case expects: exact (or inside it), less exact, or missing. */
function euCitationOf(law, expected) {
  const eu = law.filter((l) => l.act === VAT_DIRECTIVE_ELI);
  if (eu.some((l) => citesWithin(l.article, expected))) return 'exact';
  return eu.some((l) => citesAround(l.article, expected)) ? 'less_exact' : 'missing';
}

const lawOf = (answer) => (isObj(answer?.decision) && Array.isArray(answer.decision.law) ? answer.decision.law : []);

/**
 * The expected Directive citations the answer meets only less exactly ("54" for "54(1)"): each a note, never a
 * difference. A report counts them apart (`exact`), so a right decision with a broad citation stays right.
 */
export function lessExactCitations(expect, answer) {
  if ((expect.outcome ?? 'decided') === 'not_decided') return [];
  const law = lawOf(answer);
  return (expect.eu_articles ?? []).filter((a) => euCitationOf(law, a) === 'less_exact').map((a) => ({
    member: `law:eu:${a}`, expected: a,
    actual: law.filter((l) => l.act === VAT_DIRECTIVE_ELI && citesAround(l.article, a)).map((l) => l.article),
  }));
}

export function compareAnswer(expect, answer) {
  const diffs = [];
  const diff = (member, expected, actual) => diffs.push({ member, expected, actual: actual === undefined ? null : actual });
  if (!isObj(answer) || !ANSWER_OUTCOMES.has(answer.outcome)) return [{ member: 'outcome', expected: 'decided, provisional or needs_facts', actual: answer?.outcome ?? null }];
  const want = expect.outcome ?? 'decided';
  if (want === 'decided' && answer.outcome !== 'decided') diff('outcome', 'decided', answer.outcome);
  if (want === 'not_decided' && answer.outcome === 'decided') diff('outcome', 'provisional or needs_facts', 'decided');
  for (const kind of expect.needs ?? []) if (!(answer.needs ?? []).includes(kind)) diff(`needs:${kind}`, kind, answer.needs ?? []);
  if (want === 'not_decided') return diffs;
  const d = isObj(answer.decision) ? answer.decision : {};
  for (const [k, v] of Object.entries(expect.place_of_supply ?? {})) if (d.place_of_supply?.[k] !== v) diff(`place_of_supply.${k}`, v, d.place_of_supply?.[k]);
  for (const k of ['treatment', 'vat_category', 'rate']) if (expect[k] !== undefined && d[k] !== expect[k]) diff(k, expect[k], d[k]);
  // `scheme: null`: no special scheme (the sale is not declared through the One Stop Shop, nor under another scheme).
  if (expect.scheme !== undefined && (d.scheme ?? null) !== expect.scheme) diff('scheme', expect.scheme, d.scheme);
  for (const [k, v] of Object.entries(expect.liability ?? {})) if (d.liability?.[k] !== v) diff(`liability.${k}`, v, d.liability?.[k]);
  if (expect.basis_rate !== undefined && d.basis?.rate !== expect.basis_rate) diff('basis.rate', expect.basis_rate, d.basis?.rate);
  const law = Array.isArray(d.law) ? d.law : [];
  for (const a of expect.eu_articles ?? []) if (euCitationOf(law, a) === 'missing') diff(`law:eu:${a}`, a, law.filter((l) => l.act === VAT_DIRECTIVE_ELI).map((l) => l.article));
  for (const n of expect.national_law ?? []) if (!law.some((l) => l.act === n.act && l.article === n.article)) diff(`law:${n.act}:${n.article}`, n, law.filter((l) => l.act !== VAT_DIRECTIVE_ELI));
  return diffs;
}

/**
 * Asks `adapter` every case of every pack and compares. `adapter(facts, date)` answers
 * `{ engine: { id, version, data }, outcome, decision?, needs? }` (decision in Part 3's words; needs as Part 3's fact kinds).
 * An adapter that throws fails that case (`diffs: [{ member: 'error' }]`), never the run.
 */
const isExact = (r) => r.pass && !r.less_exact;

export async function runConformance(adapter, { packs = loadPacks(), now = () => new Date() } = {}) {
  const results = [];
  const engines = new Map();
  for (const pack of packs) {
    for (const c of pack.cases) {
      let answer;
      try {
        answer = await adapter(structuredClone(c.facts), c.date);
      } catch (e) {
        results.push({ pack: pack.pack, id: c.id, pass: false, diffs: [{ member: 'error', expected: 'an answer', actual: String(e?.message ?? e) }] });
        continue;
      }
      const e = isObj(answer?.engine) ? answer.engine : {};
      engines.set(`${e.id}|${e.version}|${e.data}`, { id: e.id ?? null, version: e.version ?? null, data: e.data ?? null });
      const diffs = compareAnswer(c.expect, answer);
      const lessExact = lessExactCitations(c.expect, answer);
      results.push({ pack: pack.pack, id: c.id, pass: diffs.length === 0, ...(diffs.length ? { diffs } : {}), ...(lessExact.length ? { less_exact: lessExact } : {}) });
    }
  }
  const byPack = packs.map((p) => {
    const mine = results.filter((r) => r.pack === p.pack);
    // `exact`: passed with every citation at the law's own rule. Two counts, never one number.
    return { pack: p.pack, version: p.version, sha256: p.sha256, cases: mine.length, passed: mine.filter((r) => r.pass).length, exact: mine.filter(isExact).length };
  });
  const list = [...engines.values()];
  return {
    format: REPORT_FORMAT,
    // One engine for the whole run, or the run says it changed under it (a report covers one id, version and data).
    engine: list.length === 1 ? list[0] : null,
    ...(list.length > 1 ? { engine_changed: list } : {}),
    run_at: now().toISOString(),
    packs: byPack,
    totals: { cases: results.length, passed: results.filter((r) => r.pass).length, exact: results.filter(isExact).length },
    results,
  };
}

/** An adapter for a live engine: POST {date, facts} as JSON to `url`; the reply is the answer. No case id is sent. */
/** The request format a live engine's endpoint receives (ENDPOINT.md). */
export const REQUEST_FORMAT = 'obt-vat-conformance-request/v0';

/** Retry-After as milliseconds: whole seconds or an HTTP date; null when absent or unreadable. */
function retryAfterMs(value, nowMs) {
  if (value == null || value === '') return null;
  if (/^\d+$/.test(String(value).trim())) return Number(value) * 1000;
  const at = Date.parse(String(value));
  return Number.isNaN(at) ? null : Math.max(0, at - nowMs);
}

/**
 * An adapter that asks a live engine (ENDPOINT.md): POST {format, date, facts}, never the case id or its expectation.
 * `key` is the vendor's test key, sent as a Bearer token and only over HTTPS (or to localhost). One call at a time, at
 * least `minIntervalMs` apart; a 429 waits its Retry-After once, up to `maxRetryAfterMs`, then fails that case.
 */
export function endpointAdapter(url, {
  key, fetchImpl = globalThis.fetch, headers = {}, minIntervalMs = 1000, maxRetryAfterMs = 60_000,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => Date.now(),
} = {}) {
  const u = new URL(url);
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
  if (key !== undefined && u.protocol !== 'https:' && !local) throw new Error('a test key is sent over HTTPS only');
  let lastAt = -Infinity;
  const call = async (body) => {
    const wait = lastAt + minIntervalMs - now();
    if (wait > 0) await sleep(wait);
    lastAt = now();
    return fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', ...headers, ...(key !== undefined ? { authorization: `Bearer ${key}` } : {}) },
      body,
    });
  };
  return async (facts, date) => {
    const body = JSON.stringify({ format: REQUEST_FORMAT, date, facts });
    let res = await call(body);
    if (res.status === 429) {
      const ms = retryAfterMs(res.headers?.get?.('retry-after'), now());
      if (ms === null || ms > maxRetryAfterMs) throw new Error('the endpoint is rate-limiting (429) beyond what a run waits');
      await sleep(ms);
      res = await call(body);
      if (res.status === 429) throw new Error('the endpoint is rate-limiting (429) after its Retry-After');
    }
    if (!res.ok) throw new Error(`the endpoint answered ${res.status}`);
    try {
      return await res.json();
    } catch {
      throw new Error('the endpoint did not answer JSON');
    }
  };
}

// ── A company's signed report (Level 1: the company runs the packs and signs what they say, each company with a key of
// its own). A compact JWS, ES256, over the report's own JSON bytes: no canonical form is
// needed, the payload IS the report. The company makes its own key pair and lists the public key with its entry
// (implementations.json, by pull request). Level 2 is signed by OBT, never by the company it tested. ──

/** The JWS `typ` of a signed report. */
export const REPORT_JWS_TYPE = 'obt-vat-conformance-report+jws';

const b64u = {
  // In pieces of 32 768 bytes: a spread of a whole report's bytes passes each byte as an argument, and a report of
  // seven packs is more than a call takes (RangeError: Maximum call stack size exceeded).
  enc: (bytes) => {
    const u = new Uint8Array(bytes);
    let bin = '';
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec: (s) => {
    if (typeof s !== 'string' || !/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('not base64url');
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  },
};
const utf8 = { enc: (s) => new TextEncoder().encode(s), dec: (b) => new TextDecoder('utf-8', { fatal: true }).decode(b) };
const ES256 = { name: 'ECDSA', namedCurve: 'P-256' };

/** The RFC 7638 thumbprint of a P-256 public key (its `kid` in a report's header). */
export async function jwkThumbprint(jwk) {
  if (!isObj(jwk) || jwk.kty !== 'EC' || jwk.crv !== 'P-256' || typeof jwk.x !== 'string' || typeof jwk.y !== 'string') throw new Error('a P-256 public key (kty EC, crv P-256, x, y)');
  const members = JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });
  return b64u.enc(await crypto.subtle.digest('SHA-256', utf8.enc(members)));
}

/** A new key pair for a company: `{ privateJwk, publicJwk }` (P-256). The private key never leaves the company. */
export async function newReportKey() {
  const pair = await crypto.subtle.generateKey(ES256, true, ['sign', 'verify']);
  const privateJwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const { kty, crv, x, y } = await crypto.subtle.exportKey('jwk', pair.publicKey);
  return { privateJwk, publicJwk: { kty, crv, x, y } };
}

/**
 * Signs a report with the company's private key (a P-256 JWK with `d`): the compact JWS. It signs no report that
 * `verifyReport` refuses to read for a text of it: a member name or a text with a surrogate that is no half of a pair,
 * or a noncharacter, is a TypeError that names the member.
 */
export async function signReport(report, privateJwk) {
  if (!isObj(report) || report.format !== REPORT_FORMAT) throw new Error(`a report of format ${REPORT_FORMAT}`);
  const stray = strayMemberOf(report);
  if (stray !== null) throw new TypeError(`the report: ${strayText(stray)}: not I-JSON (RFC 7493 clause 2.1), so it is not signed`);
  if (!isObj(privateJwk) || typeof privateJwk.d !== 'string') throw new Error('a private P-256 key (a JWK with d)');
  const { kty, crv, x, y } = privateJwk;
  const header = { alg: 'ES256', typ: REPORT_JWS_TYPE, kid: await jwkThumbprint({ kty, crv, x, y }) };
  const input = `${b64u.enc(utf8.enc(JSON.stringify(header)))}.${b64u.enc(utf8.enc(JSON.stringify(report)))}`;
  const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y, d: privateJwk.d }, ES256, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8.enc(input));
  return `${input}.${b64u.enc(sig)}`;
}

/**
 * Checks a signed report against the public key its company listed: `{ ok: true, report }`, or `{ ok: false, reason }`.
 * Only ES256, only this `typ`, and the header's `kid` must be the listed key's thumbprint. A header or a report that
 * writes a member twice in one object is refused (`repeatedJsonMember`), and so is one with a member name or a text
 * that I-JSON does not take (`strayMemberOf`).
 */
export async function verifyReport(jws, publicJwk) {
  try {
    if (typeof jws !== 'string') return { ok: false, reason: 'not a compact JWS' };
    const parts = jws.split('.');
    if (parts.length !== 3) return { ok: false, reason: 'not a compact JWS' };
    const headerText = utf8.dec(b64u.dec(parts[0]));
    const header = JSON.parse(headerText);
    if (repeatedJsonMember(headerText) !== null) return { ok: false, reason: 'the header writes a member twice' };
    const strayHeader = strayMemberOf(header);
    if (strayHeader !== null) return { ok: false, reason: `the header: ${strayText(strayHeader)} (not I-JSON, RFC 7493 clause 2.1)` };
    if (header.alg !== 'ES256') return { ok: false, reason: 'the algorithm is not ES256' };
    if (header.typ !== REPORT_JWS_TYPE) return { ok: false, reason: `the type is not ${REPORT_JWS_TYPE}` };
    if (header.kid !== await jwkThumbprint(publicJwk)) return { ok: false, reason: 'signed with another key than the one listed' };
    const { kty, crv, x, y } = publicJwk;
    const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y }, ES256, false, ['verify']);
    const good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64u.dec(parts[2]), utf8.enc(`${parts[0]}.${parts[1]}`));
    if (!good) return { ok: false, reason: 'the signature does not verify' };
    const text = utf8.dec(b64u.dec(parts[1]));
    const report = JSON.parse(text);
    // A member written twice reads one way to a person and the other way to JSON.parse: such a report says nothing.
    const twice = repeatedJsonMember(text);
    if (twice !== null) return { ok: false, reason: `the report writes the member "${twice}" twice in one object` };
    // A text that two readers do not read as one text: such a report says nothing either.
    const stray = strayMemberOf(report);
    if (stray !== null) return { ok: false, reason: `the report: ${strayText(stray)} (not I-JSON, RFC 7493 clause 2.1)` };
    if (!isObj(report) || report.format !== REPORT_FORMAT) return { ok: false, reason: `the payload is not a report of format ${REPORT_FORMAT}` };
    return { ok: true, report };
  } catch (e) {
    return { ok: false, reason: `unreadable: ${String(e?.message ?? e)}` };
  }
}

/** The packs Level 1 and Level 2 need passed in full: EU core and honesty. */
export const LEVEL_PACKS = Object.freeze(['eu-core', 'honesty']);

/**
 * Whether a report's own counts meet the level's packs: each of LEVEL_PACKS run, with every case passed. It reads the
 * counts only. A report that someone else made is first held to its results and to the published packs
 * (`reportCoverageProblems`): counts alone prove nothing about a pack of which only one case was run.
 */
export function meetsLevelPacks(report) {
  return LEVEL_PACKS.every((name) => {
    const p = report?.packs?.find?.((x) => x.pack === name);
    return !!p && p.cases > 0 && p.passed === p.cases;
  });
}

/**
 * A report's `run_at`: a time in UTC, exactly as `Date.prototype.toISOString` writes it (milliseconds, `Z`), and a
 * time that exists: the text read as a time and written again is the same text (so no 30 February, no hour 24).
 */
const RUN_AT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const isRunAt = (v) => typeof v === 'string' && RUN_AT.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString() === v;
const isCount = (v) => Number.isInteger(v) && v >= 0;
const otherMembers = (o, names) => Object.keys(o).filter((k) => !names.includes(k));

/** What is wrong with a report's own members, apart from its packs and results: [] when nothing is. */
function reportHeadProblems(report) {
  const out = [];
  if (report.format !== REPORT_FORMAT) out.push(`the format is not ${REPORT_FORMAT}`);
  if ('engine_changed' in report) out.push('the engine changed during the run (a report covers one engine version)');
  const other = otherMembers(report, ['format', 'engine', 'engine_changed', 'run_at', 'packs', 'totals', 'results']);
  if (other.length) out.push(`the report has a member that the format does not have (${other.join(', ')})`);
  const e = report.engine;
  if (!isObj(e) || otherMembers(e, ['id', 'version', 'data']).length || !['id', 'version', 'data'].every((k) => typeof e[k] === 'string' && e[k] !== '')) out.push('engine is { id, version, data }: three texts');
  if (!isRunAt(report.run_at)) out.push('run_at is a time in UTC, as 2026-12-01T10:00:00.000Z');
  const t = report.totals;
  if (!isObj(t) || otherMembers(t, ['cases', 'passed', 'exact']).length || ![t.cases, t.passed, t.exact].every(isCount)) out.push('totals is { cases, passed, exact }: three counts');
  return out;
}

/**
 * What stops a report from being the record of whole runs of published packs; an empty list when nothing does.
 * `published` is `publishedPacks()`. The report shall have the format's members and no other (`runConformance` writes
 * them): one engine, a run time, the packs, the totals, the results. Each pack the report names shall be named once
 * and be a published version by its name, version and SHA-256. The report's `results` shall hold every case id of that
 * published pack once, and no other id; a result of a pack the report does not name is refused too. A result passes
 * with no `diffs`, or fails with its `diffs`. The counts shall be the results' own: `cases` the pack's number of cases,
 * `passed` the results that pass, `exact` those that pass with no `less_exact` note, and `totals` the sums. So
 * "eu-core 45 of 45" cannot be said of a run of one case.
 *
 * WHAT THIS DOES NOT SAY: that a run took place. The packs and their expected answers are public, so a report that
 * holds a passing result for every case can be written with no engine at all. A report is its maker's signed
 * statement (Level 1); a run by someone else (Level 2) is the check of that statement.
 */
export function reportCoverageProblems(report, published = publishedPacks()) {
  const problems = [];
  const packs = Array.isArray(report?.packs) ? report.packs.filter(isObj) : [];
  const results = Array.isArray(report?.results) ? report.results.filter(isObj) : [];
  if (!Array.isArray(report?.packs) || packs.length !== report.packs.length || packs.length === 0) return ['the report names no packs'];
  if (!Array.isArray(report?.results) || results.length !== report.results.length) return ['the report holds no results list'];
  const head = reportHeadProblems(report);
  if (head.length) return head;
  const names = packs.map((p) => p.pack);
  const twice = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
  if (twice.length) return [`the report names a pack twice (${twice.join(', ')})`];
  const notPublished = packs.filter((p) => published.get(`${p.pack}@${p.version}`)?.sha256 !== p.sha256 || typeof p.sha256 !== 'string').map((p) => `${p.pack}@${p.version}`);
  if (notPublished.length) return [`the report names a pack that is not a published version of the packs, by its SHA-256 (${notPublished.join(', ')})`];
  // The members of each pack entry and of each result: the format's, with the format's kinds of value. A version that
  // is a number, a count that is a text, or a result that says "pass" beside its differences, is no report.
  for (const p of packs) {
    if (otherMembers(p, ['pack', 'version', 'sha256', 'cases', 'passed', 'exact']).length || typeof p.pack !== 'string' || typeof p.version !== 'string' || ![p.cases, p.passed, p.exact].every(isCount)) {
      problems.push(`the entry of ${String(p.pack)}@${String(p.version)} is not { pack, version, sha256, cases, passed, exact }: two texts, a hash and three counts`);
    }
  }
  const odd = results.findIndex((r) => otherMembers(r, ['pack', 'id', 'pass', 'diffs', 'less_exact']).length || typeof r.pack !== 'string' || typeof r.id !== 'string' || typeof r.pass !== 'boolean'
    || (r.pass ? 'diffs' in r : !(Array.isArray(r.diffs) && r.diffs.length > 0)) || ('less_exact' in r && !(Array.isArray(r.less_exact) && r.less_exact.length > 0)));
  if (odd >= 0) problems.push(`results[${odd}] is not a result of the format: { pack, id, pass }, with diffs when it fails and only then, and less_exact when a citation is less exact`);
  if (problems.length) return problems;
  const passes = (r) => r.pass === true && r.diffs === undefined;
  for (const p of packs) {
    const key = `${p.pack}@${p.version}`;
    const ids = published.get(key).ids;
    const mine = results.filter((r) => r.pack === p.pack);
    const got = mine.map((r) => r.id);
    const missing = ids.filter((id) => !got.includes(id));
    const other = got.filter((id) => !ids.includes(id));
    const again = got.filter((id, i) => got.indexOf(id) !== i);
    if (missing.length || other.length || again.length) {
      const said = [missing.length ? `${missing.length} of its ${ids.length} cases have no result (first: ${missing[0]})` : '', other.length ? `${other.length} results are of no case of it (first: ${String(other[0])})` : '', again.length ? `a case has two results (${String(again[0])})` : ''].filter(Boolean);
      problems.push(`the results do not cover ${key} whole: ${said.join('; ')}`);
      continue;
    }
    const passed = mine.filter(passes).length;
    const exact = mine.filter(isExact).length;
    if (p.cases !== ids.length || p.passed !== passed) problems.push(`the counts of ${key} (${String(p.passed)} of ${String(p.cases)}) are not those of its results (${passed} of ${ids.length})`);
    else if (p.exact !== exact) problems.push(`the exact count of ${key} (${p.exact}) is not that of its results (${exact})`);
  }
  const unnamed = [...new Set(results.map((r) => r.pack).filter((n) => !names.includes(n)))];
  if (unnamed.length) problems.push(`the results hold cases of a pack the report does not name (${unnamed.map(String).join(', ')})`);
  if (!problems.length && (report.totals.cases !== results.length || report.totals.passed !== results.filter(passes).length)) {
    problems.push(`the totals (${String(report.totals.passed)} of ${String(report.totals.cases)}) are not those of the results (${results.filter(passes).length} of ${results.length})`);
  } else if (!problems.length && report.totals.exact !== results.filter(isExact).length) {
    problems.push(`the exact total (${report.totals.exact}) is not that of the results (${results.filter(isExact).length})`);
  }
  return problems;
}

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
/** The members of a JWK that are private (RFC 7518: an EC or OKP key's `d`, an RSA key's, a symmetric key's `k`). */
const PRIVATE_JWK_MEMBERS = ['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth', 'k'];
const sameEngine = (a, b) => isObj(a) && isObj(b) && a.id === b.id && a.version === b.version && a.data === b.data;

/**
 * Checks the list of tested engines (the landing page's `implementations.json`). Each entry names the engine
 * (id, version, data), the level, the company and its public key, and its signed report (`href`, `sha256`).
 * `readReport(href)` returns the report file's text. Every entry must hold: the SHA-256 of the file's text without its
 * last newline, the company's signature, the same engine in the report as in the entry, a report that is the record of
 * whole runs of published packs (`reportCoverageProblems`; `published`, default `publishedPacks()`: a version that was
 * never published, a pack of the company's own, a pack named twice, or a pack of which not every case has its result,
 * is not what the list shows), a run time that is not still to come (`now`) and not before a pack it names existed
 * (the later of its `law_read_on` and its `made_on`), and the level's packs passed in full. An entry that shows a private key is refused: the list is
 * public, so that key signs for nobody any more.
 *
 * LEVEL 1 IS THE COMPANY'S OWN SIGNED STATEMENT. The list runs no engine, and it cannot see from a report that a run
 * took place (`reportCoverageProblems`). It shows who signed which statement, and holds that statement to the
 * published packs. v0 lists Level 1 only: Level 2 is OBT's signature on its own run, and Level 3 a TEE's measurement,
 * neither built yet. Returns the listing a page shows; each pack of it says if its version is the one run today
 * (`current`), so a report of an earlier version is shown as one.
 */
export async function checkImplementations(list, readReport, published = publishedPacks(), { now = () => new Date() } = {}) {
  const problems = [];
  const listing = [];
  if (!isObj(list) || !Array.isArray(list.implementations)) return { ok: false, problems: ['the file holds no implementations array'], listing };
  // OBT-CHK-7.4-01: the list holds the members it names and no other, so no word beside an entry ("verified",
  // "certified", a badge) reads as OBT's.
  const others = (o, allowed, at = '') => Object.keys(o).filter((k) => !allowed.includes(k)).map((k) => `${at}${k}`);
  const topOthers = others(list, ['note', 'implementations']);
  if (topOthers.length) problems.push(`the file holds members the list does not take: ${topOthers.join(', ')}`);
  const seen = new Set();
  for (const [i, e] of list.implementations.entries()) {
    const at = `implementations[${i}]`;
    if (!isObj(e) || !isObj(e.engine) || !isObj(e.company) || !isObj(e.report)) { problems.push(`${at}: engine, company and report are objects`); continue; }
    const extra = [...others(e, ['engine', 'level', 'company', 'report']), ...others(e.engine, ['id', 'version', 'data'], 'engine.'),
      ...others(e.company, ['name', 'key'], 'company.'), ...others(e.report, ['href', 'sha256'], 'report.')];
    if (extra.length) { problems.push(`${at}: members the list does not take: ${extra.join(', ')}`); continue; }
    const key = `${e.engine.id}|${e.engine.version}|${e.engine.data}`;
    if (seen.has(key)) problems.push(`${at}: the same engine version is listed twice`);
    seen.add(key);
    if (e.level !== 1) { problems.push(`${at}: v0 lists Level 1 only (Level 2 is signed by OBT, Level 3 needs a TEE)`); continue; }
    if (typeof e.company.name !== 'string' || !e.company.name.trim()) { problems.push(`${at}: company.name is missing`); continue; }
    const secret = isObj(e.company.key) ? PRIVATE_JWK_MEMBERS.filter((m) => m in e.company.key) : [];
    if (secret.length) { problems.push(`${at}: company.key holds a private key (${secret.join(', ')}). The list is public: make a new key, sign the report again, and list the public key only`); continue; }
    if (typeof e.report.href !== 'string' || !/^reports\/[a-z0-9._-]+\.jws$/.test(e.report.href)) { problems.push(`${at}: report.href is reports/<name>.jws`); continue; }
    let text;
    try { text = await readReport(e.report.href); } catch { problems.push(`${at}: ${e.report.href} cannot be read`); continue; }
    // The file's text without its last newline: exactly one, and nothing else is taken away.
    const body = String(text).endsWith('\n') ? String(text).slice(0, -1) : String(text);
    const digest = hex(await crypto.subtle.digest('SHA-256', utf8.enc(body)));
    if (digest !== e.report.sha256) { problems.push(`${at}: the report's SHA-256 is ${digest}, not ${e.report.sha256}`); continue; }
    const v = await verifyReport(body, e.company.key);
    if (!v.ok) { problems.push(`${at}: ${v.reason}`); continue; }
    if (!sameEngine(v.report.engine, e.engine)) { problems.push(`${at}: the report names another engine than the entry`); continue; }
    const notWhole = reportCoverageProblems(v.report, published);
    if (notWhole.length) { problems.push(`${at}: ${notWhole.join('; ')}`); continue; }
    if (Date.parse(v.report.run_at) > now().getTime()) { problems.push(`${at}: the report says it ran at ${v.report.run_at}, a time that is still to come`); continue; }
    // No report is older than a pack it names. `run_at` has one form, so two of them compare as texts.
    // A pack existed from the later of the day its law was read and the day it was made (MADE_ON).
    const born = v.report.packs.map((p) => {
      const { law_read_on: read, made_on: made } = published.get(`${p.pack}@${p.version}`);
      const byMade = typeof made === 'string' && (typeof read !== 'string' || made > read);
      return { name: `${p.pack}@${p.version}`, day: byMade ? made : read, why: byMade ? `it was made on ${made}` : `its law was read on ${read}` };
    }).filter((x) => typeof x.day === 'string').sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0))[0];
    if (born && v.report.run_at < `${born.day}T00:00:00.000Z`) { problems.push(`${at}: the report says it ran at ${v.report.run_at}, before its pack ${born.name} existed (${born.why})`); continue; }
    if (!meetsLevelPacks(v.report)) { problems.push(`${at}: Level 1 needs ${LEVEL_PACKS.join(' and ')} passed in full`); continue; }
    listing.push({
      engine: e.engine, level: 1, company: e.company.name, run_at: v.report.run_at,
      packs: v.report.packs.map((p) => ({ pack: p.pack, version: p.version, cases: p.cases, passed: p.passed, current: published.get(`${p.pack}@${p.version}`).live === true })),
    });
  }
  return { ok: problems.length === 0, problems, listing };
}
