// The OBT VAT conformance runner (OBT Part 6, clause 7).
//
// A pack is a list of cases: facts in OBT's neutral words, the date, and the decision the law expects, with the
// provision it rests on. An adapter is the developer's one function: it takes a case's facts and date and answers in
// Part 3's words (OBT Part 3, the compliance receipt). The runner asks the adapter every case, compares, and returns a
// report. The expected answers come from the law, never from an engine's output.
//
// Dependency-free ESM for Node 20+ (node:crypto for the packs' SHA-256, node:fs to read them).
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPORT_FORMAT = 'obt-vat-conformance-report/v0';
/** The EU VAT Directive by its ELI: the act of every `eu_articles` entry. */
export const VAT_DIRECTIVE_ELI = 'http://data.europa.eu/eli/dir/2006/112/oj';

/**
 * The first tax point OBT's VAT tests cover (decided 29 November 2026). A receipt
 * is decided under the law in force at its tax point (Directive Art. 93), and OBT v0 tests that law from this day on: a
 * case dated earlier is refused when its pack is read. An engine may decide older dates; no pack tests them.
 */
export const COVERS_FROM = '2025-01-01';

const HERE = dirname(fileURLToPath(import.meta.url));
export const PACKS_DIR = join(HERE, '..', 'packs');

// The neutral words a case may use. Closed: a pack with any other key is refused, so packs stay engine-neutral.
const FACT_KEYS = {
  // small_enterprise_exempt_in: the States where a seller established elsewhere holds the small-enterprise exemption
  // (Art. 284(2), with its prior notification and EX number, 284(3), (4)); union_turnover_within_limit: Art. 284(2)(a),
  // the Union annual turnover does not exceed EUR 100 000; tbe_supplies_within_limit: Reg. 282/2011 Art. 24b second
  // subparagraph, the supplier's TBE services within EUR 100 000 (ea, 2026-11-30, the eu-commission pack's words).
  seller: [
    'country', 'region', 'oss_registered', 'union_threshold_exceeded', 'small_enterprise_exempt',
    'small_enterprise_exempt_in', 'union_turnover_within_limit', 'tbe_supplies_within_limit',
  ],
  // business_proof: Part 3's own words for a buyer outside the EU (Reg. 282/2011 Art. 18(3)). location_evidence: the items
  // of Reg. 282/2011 Art. 24f, each { kind (Part 3 Annex A.3's location_evidence.kinds), country, provided_by }.
  // acquisitions_taxed: the buyer's intra-Community acquisitions of goods are subject to VAT (Art. 2(1)(b)(i)), so a sale
  // of goods to it is no distance sale (Art. 14(4)); false: a person of Art. 3(1). location_presumption: Reg. 282/2011
  // Art. 24a or 24b places the customer, { article (Part 3 Annex A.3's location_evidence.presumption words), country }.
  buyer: [
    'country', 'postal_code', 'taxable_person', 'vat_number', 'vat_number_valid', 'business_proof', 'location_evidence',
    'acquisitions_taxed', 'location_presumption',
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
    // free_of_charge `for_business`: a service given free for the purposes of the business, which Art. 26(1)(b) does
    // not make a deemed supply (Art. 2(1)(c), "for consideration"). occasional_transaction: an occasional transaction of
    // Art. 12, which Art. 283(1)(a) keeps out of the small-enterprise scheme.
    'free_of_charge', 'occasional_transaction',
    // transported_by: who dispatches or transports the goods, itself or through someone on its behalf. For an export
    // it names the point of Art. 146(1): `supplier` is (a), "by or on behalf of the vendor"; `customer` is (b), "by or
    // on behalf of a customer not established within their respective territory".
    'transported_by',
  ],
};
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

/** The pack's problems, as sentences (an empty list: the pack is well formed). */
export function validatePack(pack) {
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
    if (!RULES.has(sup.rule)) bad.push(`${at}: facts.supply.rule is not an OBT place-of-supply rule`);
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

/**
 * Every pack in `dir` (default: this package's own), each with the SHA-256 of its bytes. One file per pack: a pack's
 * earlier versions are kept in `packs/archive/`, byte for byte, and are not read (a subfolder is no pack). Two files
 * that state the same pack are refused, so a run never asks one pack twice.
 */
export function loadPacks(dir = PACKS_DIR) {
  const fileOf = new Map();
  return readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const bytes = readFileSync(join(dir, f));
    const pack = JSON.parse(bytes.toString('utf8'));
    const bad = validatePack(pack);
    if (bad.length) throw new Error(`${f}: ${bad.join('; ')}`);
    if (fileOf.has(pack.pack)) throw new Error(`${f}: the pack ${pack.pack} is also ${fileOf.get(pack.pack)}; an earlier version belongs in archive/`);
    fileOf.set(pack.pack, f);
    return { ...pack, sha256: createHash('sha256').update(bytes).digest('hex') };
  });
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
  enc: (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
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

/** Signs a report with the company's private key (a P-256 JWK with `d`): the compact JWS. */
export async function signReport(report, privateJwk) {
  if (!isObj(report) || report.format !== REPORT_FORMAT) throw new Error(`a report of format ${REPORT_FORMAT}`);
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
 * Only ES256, only this `typ`, and the header's `kid` must be the listed key's thumbprint.
 */
export async function verifyReport(jws, publicJwk) {
  try {
    if (typeof jws !== 'string') return { ok: false, reason: 'not a compact JWS' };
    const parts = jws.split('.');
    if (parts.length !== 3) return { ok: false, reason: 'not a compact JWS' };
    const header = JSON.parse(utf8.dec(b64u.dec(parts[0])));
    if (header.alg !== 'ES256') return { ok: false, reason: 'the algorithm is not ES256' };
    if (header.typ !== REPORT_JWS_TYPE) return { ok: false, reason: `the type is not ${REPORT_JWS_TYPE}` };
    if (header.kid !== await jwkThumbprint(publicJwk)) return { ok: false, reason: 'signed with another key than the one listed' };
    const { kty, crv, x, y } = publicJwk;
    const key = await crypto.subtle.importKey('jwk', { kty, crv, x, y }, ES256, false, ['verify']);
    const good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64u.dec(parts[2]), utf8.enc(`${parts[0]}.${parts[1]}`));
    if (!good) return { ok: false, reason: 'the signature does not verify' };
    const report = JSON.parse(utf8.dec(b64u.dec(parts[1])));
    if (!isObj(report) || report.format !== REPORT_FORMAT) return { ok: false, reason: `the payload is not a report of format ${REPORT_FORMAT}` };
    return { ok: true, report };
  } catch (e) {
    return { ok: false, reason: `unreadable: ${String(e?.message ?? e)}` };
  }
}

/** The packs Level 1 and Level 2 need passed in full (plan section 3): EU core and honesty. */
export const LEVEL_PACKS = Object.freeze(['eu-core', 'honesty']);

/** Whether a report meets the level's packs: each of LEVEL_PACKS run, with every case passed. */
export function meetsLevelPacks(report) {
  return LEVEL_PACKS.every((name) => {
    const p = report?.packs?.find?.((x) => x.pack === name);
    return !!p && p.cases > 0 && p.passed === p.cases;
  });
}

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sameEngine = (a, b) => isObj(a) && isObj(b) && a.id === b.id && a.version === b.version && a.data === b.data;

/**
 * Checks the list of tested engines (the landing page's `implementations.json`). Each entry names the engine
 * (id, version, data), the level, the company and its public key, and its signed report (`href`, `sha256`).
 * `readReport(href)` returns the report file's text. Every entry must hold: the file's SHA-256, the company's signature,
 * the same engine in the report as in the entry, and the level's packs passed in full. v0 lists Level 1 only: Level 2
 * is OBT's signature and Level 3 a TEE's measurement, neither built yet. Returns the listing a page shows.
 */
export async function checkImplementations(list, readReport) {
  const problems = [];
  const listing = [];
  if (!isObj(list) || !Array.isArray(list.implementations)) return { ok: false, problems: ['the file holds no implementations array'], listing };
  const seen = new Set();
  for (const [i, e] of list.implementations.entries()) {
    const at = `implementations[${i}]`;
    if (!isObj(e) || !isObj(e.engine) || !isObj(e.company) || !isObj(e.report)) { problems.push(`${at}: engine, company and report are objects`); continue; }
    const key = `${e.engine.id}|${e.engine.version}|${e.engine.data}`;
    if (seen.has(key)) problems.push(`${at}: the same engine version is listed twice`);
    seen.add(key);
    if (e.level !== 1) { problems.push(`${at}: v0 lists Level 1 only (Level 2 is signed by OBT, Level 3 needs a TEE)`); continue; }
    if (typeof e.company.name !== 'string' || !e.company.name.trim()) { problems.push(`${at}: company.name is missing`); continue; }
    if (typeof e.report.href !== 'string' || !/^reports\/[a-z0-9._-]+\.jws$/.test(e.report.href)) { problems.push(`${at}: report.href is reports/<name>.jws`); continue; }
    let text;
    try { text = await readReport(e.report.href); } catch { problems.push(`${at}: ${e.report.href} cannot be read`); continue; }
    const digest = hex(await crypto.subtle.digest('SHA-256', utf8.enc(String(text).trim())));
    if (digest !== e.report.sha256) { problems.push(`${at}: the report's SHA-256 is ${digest}, not ${e.report.sha256}`); continue; }
    const v = await verifyReport(String(text).trim(), e.company.key);
    if (!v.ok) { problems.push(`${at}: ${v.reason}`); continue; }
    if (!sameEngine(v.report.engine, e.engine)) { problems.push(`${at}: the report names another engine than the entry`); continue; }
    if (!meetsLevelPacks(v.report)) { problems.push(`${at}: Level 1 needs ${LEVEL_PACKS.join(' and ')} passed in full`); continue; }
    listing.push({
      engine: e.engine, level: 1, company: e.company.name, run_at: v.report.run_at,
      packs: v.report.packs.map((p) => ({ pack: p.pack, version: p.version, cases: p.cases, passed: p.passed })),
    });
  }
  return { ok: problems.length === 0, problems, listing };
}
