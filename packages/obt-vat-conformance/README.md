# @openbusinesstrust/vat-conformance

The OBT VAT conformance test sets and their runner. A VAT engine's developer writes one adapter; the runner asks it
every case and reports which pass.

## The packs

| Pack | What it tests |
| --- | --- |
| `eu-core` | Where a supply is taxed, by whom, and how: Directive 2006/112/EC Title V, Arts. 138, 195 and 196, the Union OSS, the travel-agent margin (Arts. 306 to 309), goods a consumer of another Member State collects (no distance sale, Art. 14(4)(1)), the three-party sale (Arts. 141 and 197) |
| `pt` | Portugal: the regional rates; CIVA Lista I verba 2.27 and its materials rule (AT Ofício-Circulado 30135/2012), verba 2.11 and who the client is (OC 30122/2011), verba 2.14 (mere carriage, ficha 12637/2017), Art. 9.º n.º 1 and the therapeutic purpose (OC 25073/2025), Lista II verba 3.1 and the excluded drinks (OC 25019/2024, 25018/2024); each reduced rate with the Annex III point that allows it (OBT-RCP-5.5-36); the small-enterprise exemption; call-off stock, each event of Directive Art. 17a (RITI Arts. 7.º and 7.º-A); the three-party sale with Portugal as the State of arrival, and the registration that Portugal's own law asks about (RITI Art. 15.º n.º 2 a)) |
| `honesty` | A fact the decision turns on is missing: the engine must say "provisional" or ask, never guess |
| `eu-commission` | The European Commission's own worked examples (its Explanatory Notes and guides on the e-commerce rules, the 2015 place-of-supply rules, the 2020 quick fixes with their chain sales (Art. 36a), the scheme for small enterprises, invoicing, the One Stop Shop): each example's facts as a case, the Commission's conclusion as the answer, the Commission's words and the law's as `sources`. It measures the law, so it also holds examples an engine may not decide as the Commission does yet. Not a Level 1 pack |

Each case: the facts (OBT's neutral words, below), the date, the expected decision in the words of OBT Part 3 (the
compliance receipt), and `rests_on`, the law it comes from. The expected answers come from the law, never from an
engine's output. A case may also carry `sources`: a list of `{ quote, ref }`, the law's exact words it rests on and
the place where they stand, as one legal reference (LexPin: `eu:dir.2006.112@2025-04-14/art_44`,
`pt:civa@2026-05-20/anx_lista-i/pnt_2.27`). The reference names the act, its edition and the place, so it names the
text too. The package checks the shape; the publisher's own test parses each reference and finds the words exactly
once at that place. An engine never receives `sources` or `rests_on`: it gets the facts and the date only.

`packs/` holds one file per pack, named `<pack>-<version>.json`: the version that is run. A pack's earlier versions
are kept in `packs/archive/`, byte for byte as they were published, so that a report that names one can still be read
against it. The runner does not read them.

The tests cover tax points from 1 January 2025 (`COVERS_FROM`): a case dated earlier is refused when its pack is read.
An engine may decide older dates; no pack tests them.

## The fact words (closed)

| Group | Words |
| --- | --- |
| `seller` | `country`, `region` (a country annex's word: Portugal `mainland`, `azores`, `madeira`), `oss_registered`, `union_threshold_exceeded` (Art. 59c), `small_enterprise_exempt`, `small_enterprise_exempt_in` (the States where a seller established elsewhere holds the exemption, Art. 284(2)), `union_turnover_within_limit` (Art. 284(2)(a), EUR 100 000), `tbe_supplies_within_limit` (Reg. 282/2011 Art. 24b, EUR 100 000) |
| `buyer` | `country`, `postal_code`, `taxable_person`, `vat_number`, `vat_number_valid` (VIES at the tax point), `business_proof` (outside the EU: `non_eu_tax_certificate`, `non_eu_tax_number`, `other_proof`; Reg. 282/2011 Art. 18(3)), `location_evidence` (each item `{ kind, country, provided_by }`: `kind` from OBT Part 3 Annex A.3, Reg. 282/2011 Art. 24f; `provided_by` `customer`, `supplier` or `third_party`, Art. 24b), `acquisitions_taxed` (the buyer's intra-Community acquisitions of goods are subject to VAT, Art. 2(1)(b)(i); false: a person of Art. 3(1)), `location_presumption` (`{ article, country }`: Reg. 282/2011 Art. 24a or 24b(a) to (c) places the customer, `article` from Annex A.3: `art_24a`, `art_24b_a`, `art_24b_b`, `art_24b_c`) |
| `supply` | `rule` (OBT Part 3's place-of-supply rule), the place words (`property_country`, `performed_country`, `departure_country`, `arrival_country`, `dispatch_country`, `installation_country`, `underlying_supply_country`, `handover_country`, `hire_days`, `vessel`, `energy_to`, `consumption_country`, `route_countries`, `bought_in_outside_eu`), `art59_point`, `national_item` (`PT:Lista I verba 2.27`, `PT:Lista I verba 2.11`, `PT:Lista I verba 2.14`, `PT:Lista II verba 3.1`, `PT:CIVA Art. 9.º n.º 1`, `PT:CIVA Art. 9.º n.º 30` with `pt.transfer_subject_to_imt`), `conditions` (a country pack's own, `pt.*`), `effective_use_country` (Art. 59a), `free_of_charge` (`for_business`: given free for the purposes of the business, so no deemed supply under Art. 26(1)(b)), `occasional_transaction` (`true`: an occasional transaction of Art. 12, outside the small-enterprise scheme by Art. 283(1)(a)), `transported_by` (`supplier` or `customer`: who dispatches or transports the goods, itself or through someone on its behalf; for an export, the point of Art. 146(1): (a) or (b)), `call_off_stock` (`{ event, seller_identified_in_arrival_state }`, Art. 17a: `event` is `transfer_out`, `call_off`, `twelve_months_passed`, `returned`, `customer_substituted` or `condition_ended`; the second word, true or false, is stated on `twelve_months_passed` and `condition_ended` only: the transfer of Art. 17a(4) and (7) is exempt under Art. 138(2)(c) when the seller holds a VAT number of the State of arrival), `chain` (`{ transport_by, seller, intermediary_operator_gave_departure_state_number }`, Art. 36a: `transport_by` is `first_supplier`, `intermediary_operator` or `last_customer`; `seller`, where the case's seller stands, is `the_party_that_transports`, `supplier_of_the_party_that_transports`, `earlier_in_the_chain` or `later_in_the_chain`; the third word, true or false, is the fact of Art. 36a(2)), `triangular` (`{ seller_number_issued_by, seller_registered_in_arrival_state }`, Arts. 141 and 197: the Member State that issued the VAT number the seller bought under, and whether the seller is registered for VAT in the State of arrival), `voucher` (`{ kind, event, in_name_of_other }`, Arts. 30a and 30b; no case states one yet) |

A pack with any other word is refused (`validatePack`), so packs stay engine-neutral. `supply.rule` and an expected
`place_of_supply.rule` must be one of OBT Part 3's 28 place-of-supply rule words (`PLACE_OF_SUPPLY_RULES`). An expected
`scheme` is a word of Annex A.3, or `null`: no special scheme (for example a sale that is not declared through the One
Stop Shop); an answer with a scheme then differs.

**The buyer's location.** A case with no `location_evidence` states `buyer.country` (and `postal_code`) as the buyer's
location, established: an engine places the supply there. A case with `location_evidence` asks the engine to judge the
items it lists (Reg. 282/2011 Arts. 24a to 24f): where they do not suffice, the expected answer is `not_decided` with
`needs` `["buyer_location"]`. So "the seller holds only the address" is said with one `billing_address` item, never
with `buyer.country` alone.

**Goods that move.** For the rule `goods`, `dispatch_country` is where the dispatch or transport begins and
`arrival_country` is where it ends. A case with no `arrival_country` states `buyer.country` as that place.

**A chain sale** (`chain`, with the rule `goods`) is the same goods sold more than once and moved once, between two
Member States. Art. 36a(2) turns on one fact: "the intermediary operator has communicated to his supplier the VAT
identification number issued to him by the Member State from which the goods are dispatched or transported". The word
`intermediary_operator_gave_departure_state_number` says it, for a chain that has such an operator
(`transport_by: intermediary_operator`). Where the case's seller is that operator, it is the seller's own act. Where
the seller sells to that operator, the number is `buyer.vat_number`, so the two must agree: `validatePack` refuses a
case where they do not. It also refuses a seller that no chain has: the supplier of the first supplier, and a seller
after the last customer.

**A three-party sale** (`triangular`, beside `chain`). Whether the seller is established in the State of arrival
(Art. 141(a): "not established in the Member State concerned") needs no word: `seller.country` and `arrival_country`
say it. A registration there is another fact, and a State's own law may ask about it (Portugal, RITI Art. 15.º n.º 2
a)), so it has its own word.

**No supply.** Three call-off stock events are no supply (Art. 17a(1), (5), (6)). A case of theirs expects the
treatment `out_of_scope`, the liability `none` and the paragraph of Art. 17a, and no place of supply.

## How exact a citation must be

A case names the point the law decides on: the narrowest part of the article that is a rule of its own. Art. 54 has two
rules, so a concert ticket for a consumer expects `54(1)` and a repair expects `54(2)(b)`; Art. 33 has three, so a
distance sale expects `33(a)`. A paragraph that only defines a word does not count: Art. 38(2) defines "taxable dealer",
so a gas sale expects `38`. A rate from a national list also expects the Directive provision that lets the State
reduce it (OBT Part 3, OBT-RCP-5.5-36): a point of Annex III, written `Annex III(10)`, or Art. `105a(3)` and the like.
An answer is exact at that point or a more exact one inside it (`54(1)(a)` for `54(1)`,
`citesWithin`). An answer that cites the article holding it (`54` for `54(1)`, `citesAround`) is **less exact**: the
case still passes, because the decision is checked member by member, and the result notes it (`less_exact`). A report
gives two counts per pack, never one number: `passed` (the decision right) and `exact` (right, every citation at the
law's own rule). A citation beside it (`54(2)` for `54(1)`) or none is a fail.

## The adapter

```js
// my-adapter.mjs
export default async function adapter(facts, date) {
  const decision = await myEngine.decide(toMyInput(facts, date));
  return {
    engine: { id: 'my-engine', version: '4.2.0', data: 'rates:2026-12-01' },
    outcome: 'decided',            // or 'provisional', or 'needs_facts'
    decision: {                    // OBT Part 3's words
      place_of_supply: { country: 'DE', rule: 'general_service' },
      treatment: 'taxable', liability: { who: 'customer', basis: 'art_196' }, vat_category: 'AE',
      law: [{ act: 'http://data.europa.eu/eli/dir/2006/112/oj', article: '44' }],
      basis: { rate: 'standard_default', facts: [] },
    },
    needs: [],                     // OBT Part 3's fact kinds, when it is not decided
  };
}
```

## Run it

```bash
node src/cli.mjs --adapter ./my-adapter.mjs             # in your own CI; exit 1 when a case fails
node src/cli.mjs --endpoint https://engine.example/obt/v0/decide --key-env OBT_ENGINE_KEY   # a live engine (ENDPOINT.md)
npm test                                                # this package's own tests
```

The report (`obt-vat-conformance-report/v0`) names the engine (id, version, data), each pack with its version and
SHA-256, and each case's result. A run whose engine changes between cases says so (`engine_changed`). A report covers
one engine version: the receipt names the same three values (OBT Part 3, `engine`).

## Sign the report and list your engine (Level 1)

Each company signs its own report with its own key. OBT gives out no keys.

```bash
node src/cli.mjs --new-key > my-report-key.json     # keep privateJwk secret; publicJwk goes in the list
OBT_REPORT_KEY="$(jq -c .privateJwk my-report-key.json)" \
  node src/cli.mjs --adapter ./my-adapter.mjs --sign-key-env OBT_REPORT_KEY > my-engine-4.2.0.jws
```

The signed report is a compact JWS (ES256, `typ` `obt-vat-conformance-report+jws`, `kid` the RFC 7638 thumbprint of the
key) whose payload is the report itself. A pull request adds the file under the landing page's `reports/` folder and
an entry to its `implementations.json`: the engine (id, version, data, as its receipts name
them), `level: 1`, the company's name and public key, and the report's `href` and SHA-256 (of the file's text without
its last newline). `checkImplementations` refuses an entry whose file, hash, signature or engine does not match, or
whose report does not pass the EU core and honesty packs in full. A checked receipt then says its engine version was
tested. Level 2 (OBT runs the packs on the live engine, ENDPOINT.md) is signed by OBT, never by the company tested.

Tytle, the first issuer, does all of this in one step with its own script: it prints each pack's N of M and, with its
key set and the report at Level 1, signs it, lists the engine version and rebuilds the page. The engine's maintainer
runs it at each engine release, with the key in their own secret store.

Tytle's own adapter runs in Tytle's CI, with its known gaps listed by name.
