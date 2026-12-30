# @openbusinesstrust/vat-conformance

The VAT conformance test sets (packs) of Open Business Trust (OBT), and their runner.

They are for the developer of a VAT engine, who writes one adapter; the runner asks it every case and reports which
cases pass.

```sh
npm install --save-dev @openbusinesstrust/vat-conformance
npx obt-vat-conformance --adapter ./my-adapter.mjs      # your adapter: see "The adapter"
```

The package is ES modules with types and no dependency, and needs Node 20.19 or newer. Version 0.1.1 is a draft of
version 0 of the standard. Licence: Apache 2.0 (`LICENSE`); the quoted texts keep their own terms
(`THIRD_PARTY_NOTICES.md`).

## The packs

| Pack | What it tests |
| --- | --- |
| `eu-core` | Where a supply is taxed, by whom, and how |
| `pt` | Portugal |
| `de` | Germany |
| `es` | Spain |
| `fr` | France |
| `honesty` | A fact the decision turns on is missing |
| `eu-commission` | The European Commission's own worked examples |

`eu-core` covers Directive 2006/112/EC Title V, Arts. 138, 195 and 196, and the Union OSS. It also covers:

- the travel-agent margin (Arts. 306 to 309);
- goods a consumer of another Member State collects (no distance sale, Art. 14(4)(1));
- the three-party sale (Arts. 141 and 197);
- goods sent to a consumer from outside the Community (Arts. 32 and 33(b), (c); the import scheme, Art. 369l);
- a platform deemed to be the supplier (Art. 14a).

`pt` covers:

- the regional rates;
- CIVA Lista I verba 2.27 and its materials rule (AT Ofício-Circulado 30135/2012);
- verba 2.11 and who the client is (OC 30122/2011);
- verba 2.14, mere carriage (ficha 12637/2017);
- Art. 9.º n.º 1 and the therapeutic purpose (OC 25073/2025);
- Lista II verba 3.1 and the excluded drinks (OC 25019/2024, 25018/2024);
- each reduced rate with the Annex III point that allows it (OBT-RCP-5.5-36);
- the small-enterprise exemption, also for a seller established in another Member State (CIVA Art. 53.º n.º 2,
  Directive Art. 284(2));
- call-off stock, each event of Directive Art. 17a (RITI Arts. 7.º and 7.º-A);
- the three-party sale with Portugal as the State of arrival, and the registration that Portugal's own law asks about
  (RITI Art. 15.º n.º 2 a));
- a short hire of a means of transport handed over outside the Community and used in Portugal (CIVA Art. 6.º n.º 12
  b), Directive Art. 59a(b)).

`de` covers the Umsatzsteuergesetz (UStG):

- where a service is (UStG § 3a Abs. 1 to 5, § 3b Abs. 3) and where goods are (§ 3 Abs. 6, § 3c);
- the €10 000 threshold for electronic services and distance sales, below and above it (§ 3a Abs. 5, § 3c Abs. 4);
- the general rate of 19 % (§ 12 Abs. 1);
- exports and intra-Community supplies (§ 4 Nr. 1, §§ 6 and 6a);
- the customer liable for a service of a business established elsewhere (§ 13b Abs. 1, Abs. 2 Nr. 1, Abs. 5);
- the small-business rule (§ 19).

The packs have no German fact words yet, so the cases of `de` use the shared words only: no `national_item`, no
`de.*` condition. Each case cites the Directive's articles and quotes the German words it rests on. A condition of
form, such as the recapitulative statement, the proof of export or a waiver not made, is taken as met.

`fr` covers the Code général des impôts as in force on 1 December 2026:

- the standard rate (art. 278), and the reduced rate of 10 % for admission to a fair (art. 279, b nonies);
- where a service is taxed (arts. 259, 259 A, 259 B, 259 D), and the rule of effective use (art. 259 C);
- where goods are taxed (art. 258), and intra-Community distance sales both ways (art. 258 A);
- the €10 000 threshold, below and above it, for a seller in France and for a seller in another Member State;
- when the customer is liable (art. 283, 1 and 2);
- exports and intra-Community supplies, with their conditions (arts. 262 and 262 ter);
- the Union One Stop Shop (art. 298 sexdecies G);
- the franchise en base (art. 293 B).

The cases of `fr` cite the Directive's articles and quote the CGI's words. One case names a French list item, in the
form of OBT Part 7-FR OBT-FR-3-08 (`FR:CGI 279, b nonies`). No case names a French condition word.

In `honesty`, the engine must say "provisional" or ask, never guess.

`eu-commission` holds the European Commission's own worked examples, from its Explanatory Notes and guides on:

- the e-commerce rules;
- the 2015 place-of-supply rules;
- the 2017 rules on services connected with immovable property;
- the 2020 quick fixes, with their chain sales (Art. 36a);
- the scheme for small enterprises, with the VAT Committee's guidelines on it;
- invoicing;
- the One Stop Shop.

Each example's facts are a case, and the Commission's conclusion is the answer. The Commission's words and the law's
are the case's `sources`. The pack measures the law, so it also holds examples that an engine may not yet decide as
the Commission does. It is not a Level 1 pack.

### What a case holds

Each case has:

- the facts, in OBT's neutral words (below);
- the date;
- the expected decision, in the words of OBT Part 3 (the compliance receipt);
- `rests_on`, the law it comes from.

The expected answers come from the law, never from an engine's output.

A case may also carry `sources`, a list of `{ quote, ref }`. Each item gives the law's exact words the case rests on
and the place where they stand, as one legal reference (LexPin). The reference names the act, its edition and the
place, so it names the text too. Two examples:

- `eu:dir.2006.112@2025-04-14/art_44`
- `pt:civa@2026-05-20/anx_lista-i/pnt_2.27`

The package checks the shape. The publisher's own test parses each reference and finds the words exactly once at that
place. An engine never receives `sources` or `rests_on`: it gets the facts and the date only.

### Pack files and versions

`packs/` holds the version of each pack that is run, as one file named `<pack>-<version>.json`. A pack gets a
release's name only when it changes in that release, so a pack's versions can skip one: `honesty` has no 2026.2.

A pack's earlier versions are kept in `packs/archive/`, each file unchanged, so a report that names one can still be
read against it. An earlier version that was published in `packs/` also stays at that address, unchanged, because an
address that was public keeps answering. A run does not read that file.

The runner's code pins the SHA-256 of each earlier version (`EARLIER_VERSIONS`). A file of the archive is a published
version only with that hash, so a file that is added or changed there is not one.

`packs/archive.sha256` holds the same hashes, at both addresses. To check them, run
`shasum -a 256 -c archive.sha256` in `packs/`.

A run does not read the archive (`loadPacks`). `loadPack(file)` reads one file of it, and `publishedPacks()` reads it
to say which versions a report may name.

### Dates

The tests cover tax points from 1 January 2025 (`COVERS_FROM`). A case dated earlier is refused when its pack is read.
An engine may decide older dates, but no pack tests them.

A case may be dated after today where the law for that day is adopted and published. Such a case tests that law, and
it expects no rate. For example, eu-core-045 tests Art. 14a(2) as Directive (EU) 2025/516 words it from 1 January
2027.

## The fact words (closed)

A case states its facts in these words. A pack with any other word is refused (`validatePack`), so packs stay
engine-neutral.

- `seller`: `country`, `region`, `oss_registered`, `union_threshold_exceeded`, `small_enterprise_exempt`,
  `small_enterprise_exempt_in`, `union_turnover_within_limit`, `tbe_supplies_within_limit`, `ioss_registered`
- `buyer`: `country`, `postal_code`, `taxable_person`, `vat_number`, `vat_number_valid`, `business_proof`,
  `location_evidence`, `acquisitions_taxed`, `location_presumption`, `legal_form`
- `supply`: `rule`, the place words, `underlying_supply_rule`, `underlying_supply_postal_code`, `art59_point`,
  `national_item`, `conditions`, `effective_use_country`, `free_of_charge`, `occasional_transaction`,
  `transported_by`, `goods_exported`, `call_off_stock`, `chain`, `triangular`, `voucher`, the import words,
  `deemed_supplier`

In `seller`:

- `region`: a country annex's word, for Portugal `mainland`, `azores` or `madeira`.
- `union_threshold_exceeded`: Art. 59c.
- `small_enterprise_exempt_in`: the States where a seller established elsewhere holds the exemption (Art. 284(2)).
- `union_turnover_within_limit`: Art. 284(2)(a), €100,000.
- `tbe_supplies_within_limit`: Reg. 282/2011 Art. 24b, €100,000.
- `ioss_registered`: the seller declares its distance sales of imported goods under the import scheme (Arts. 369l to
  369x).

In `buyer`:

- `vat_number_valid`: VIES at the tax point.
- `business_proof`, outside the EU: `non_eu_tax_certificate`, `non_eu_tax_number` or `other_proof` (Reg. 282/2011
  Art. 18(3)).
- `location_evidence`: each item is `{ kind, country, provided_by }`. `kind` comes from OBT Part 3 Annex A.3
  (Reg. 282/2011 Art. 24f). `provided_by` is `customer`, `supplier` or `third_party` (Art. 24b).
- `acquisitions_taxed`: the buyer's intra-Community acquisitions of goods are subject to VAT (Art. 2(1)(b)(i)). False
  means a person of Art. 3(1).
- `location_presumption`: `{ article, country }`, where Reg. 282/2011 Art. 24a or 24b(a) to (c) places the customer.
  `article` comes from Annex A.3: `art_24a`, `art_24b_a`, `art_24b_b` or `art_24b_c`.
- `legal_form`: `natural_person`, `legal_person` or `public_body`, only where the case's own words say it. Spain
  makes a non-taxable legal person liable (LIVA art. 84.Uno.3.º b)).

In `supply`:

- `rule`: OBT Part 3's place-of-supply rule.
- The place words: `property_country`, `performed_country`, `departure_country`, `arrival_country`,
  `dispatch_country`, `installation_country`, `underlying_supply_country`, `handover_country`, `hire_days`, `vessel`,
  `energy_to`, `consumption_country`, `route_countries`, `bought_in_outside_eu`. A place word names the Member State
  as Art. 5(2) does, without its territories of Art. 6. A case in such a territory states that place's postal code
  word.
- `underlying_supply_rule`: for the rule `intermediary` only. The kind of the supply arranged, as one of OBT Part 3's
  place-of-supply rule words. A hotel room is `immovable_property`.
- `underlying_supply_postal_code`: for the rule `intermediary` only, beside `underlying_supply_country`. The postal
  code of the place where the arranged supply takes place, for a State with territories outside the VAT area
  (Arts. 5 to 7).
- `national_item`, by country:
  - Portugal: `PT:Lista I verba 2.27`, `PT:Lista I verba 2.11`, `PT:Lista I verba 2.14`, `PT:Lista II verba 3.1`,
    `PT:CIVA Art. 9.º n.º 1`, or `PT:CIVA Art. 9.º n.º 30` with `pt.transfer_subject_to_imt`.
  - Spain: `ES:LIVA <article>`, the article in the form of OBT Part 7-ES OBT-ES-3-08: `ES:LIVA 91.Uno.2.2.º`,
    `ES:LIVA 20.Uno.3.º`, `ES:LIVA 84.Uno.2.º f)`.
  - France: `FR:CGI <article>`, the article in the form of OBT Part 7-FR OBT-FR-3-08: `FR:CGI 279, b nonies`.
- `conditions`: a country pack's own (`pt.*`, `es.*`).
- `effective_use_country`: Art. 59a.
- `free_of_charge`: `for_business` means given free for the purposes of the business, so no deemed supply under
  Art. 26(1)(b).
- `occasional_transaction`: `true` means an occasional transaction of Art. 12, outside the small-enterprise scheme by
  Art. 283(1)(a).
- `transported_by`: `supplier` or `customer`, the one who dispatches or transports the goods, itself or through
  someone on its behalf. For an export, this is the point of Art. 146(1), (a) or (b).
- `goods_exported`: for the rules `goods_transport`, `goods_transport_intra_eu` and `ancillary_transport`, and for the
  rule `intermediary` when its `underlying_supply_rule` is one of them, only. `true` or `false`: the goods the service
  carries or handles are dispatched or transported out of the Community.
  - This is a plain fact. Whether the service is directly connected with the exportation, which Art. 146(1)(e)
    exempts, is the engine's reading of the law.
  - The transport itself may end in a Member State, such as at a port where the goods leave on a ship. So no adapter
    derives this fact from the place words: every case of these three rules states it. The exception is a case that
    tests that the engine asks for it (`expect.outcome` `not_decided`).
  - This rule came after some versions were published. It binds the versions that are run, and an earlier version as
    published keeps the rules it was published under. So eu-core 2026.1 to 2026.6, de 2026.6 and fr 2026.6 still pass
    without it.
  - An intermediary that arranges such a transport states it too. Art. 153 exempts an intermediary that takes part
    in an export, so it turns on the same fact.
- `call_off_stock`: `{ event, seller_identified_in_arrival_state }` (Art. 17a).
  - `event` is `transfer_out`, `call_off`, `twelve_months_passed`, `returned`, `customer_substituted` or
    `condition_ended`.
  - `seller_identified_in_arrival_state`, true or false, is stated on `twelve_months_passed` and `condition_ended`
    only.
  - The transfer of Art. 17a(4) and (7) is exempt under Art. 138(2)(c) when the seller holds a VAT number of the State
    of arrival.
- `chain`: `{ transport_by, seller, intermediary_operator_gave_departure_state_number }` (Art. 36a).
  - `transport_by` is `first_supplier`, `intermediary_operator` or `last_customer`.
  - `seller` is where the case's seller stands: `the_party_that_transports`, `supplier_of_the_party_that_transports`,
    `earlier_in_the_chain` or `later_in_the_chain`.
  - `intermediary_operator_gave_departure_state_number`, true or false, is the fact of Art. 36a(2).
- `triangular`: `{ seller_number_issued_by, seller_registered_in_arrival_state }` (Arts. 141 and 197).
  - `seller_number_issued_by` is the Member State that issued the VAT number the seller bought under.
  - `seller_registered_in_arrival_state` is whether the seller is registered for VAT in the State of arrival.
- `voucher`: `{ kind, event, in_name_of_other }` (Arts. 30a and 30b). No case states one yet.
- The import words, for goods sent from outside the Community:
  - `imported_into`: the Member State of importation;
  - `importer`: `supplier` or `customer` (Art. 32 second paragraph);
  - `consignment_intrinsic_value_eur`: a number, against the €150 of Art. 369l;
  - `excise_goods`: Art. 369l.
- `deemed_supplier`: `{ limb, sale, underlying_seller_established_in_community }` (Art. 14a).
  - `limb` is `imported_consignment` (Art. 14a(1)) or `supply_within_community` (Art. 14a(2)).
  - `sale` is `platform_to_customer` or `seller_to_platform`.
  - `underlying_seller_established_in_community`, false, is stated on the platform's own sale under Art. 14a(2) only.

`supply.rule` and an expected `place_of_supply.rule` must be one of OBT Part 3's 28 place-of-supply rule words
(`PLACE_OF_SUPPLY_RULES`).

An expected `scheme` is a word of Annex A.3, or `null`. `null` means no special scheme, for example a sale that is not
declared through the One Stop Shop. An answer that gives a scheme then differs.

### The VAT numbers are made up

Each `vat_number` in a pack that is run fails its State's check digit on purpose (`PT500000001`, `DE123456789`), so
it can be nobody's number. This package's test holds that. An earlier version of a pack is kept as it was published.

The fact a decision turns on is `vat_number_valid`, what the check of the number gave. No decision turns on the
digits. So an adapter whose engine tests a number's form may give the engine another number.

### The buyer's location

A case with no `location_evidence` states `buyer.country` (and `postal_code`) as the buyer's location, established:
an engine places the supply there.

A case with `location_evidence` asks the engine to judge the items it lists (Reg. 282/2011 Arts. 24a to 24f). Where
they do not suffice, the expected answer is `not_decided` with `needs` `["buyer_location"]`. So "the seller holds
only the address" is said with one `billing_address` item, never with `buyer.country` alone.

### Goods that move

For the rule `goods`, `dispatch_country` is where the dispatch or transport begins and `arrival_country` is where it
ends. A case with no `arrival_country` states `buyer.country` as that place.

### A chain sale

A chain sale (`chain`, with the rule `goods`) is the same goods sold more than once and moved once, between two
Member States.

Art. 36a(2) turns on one fact:

> "the intermediary operator has communicated to his supplier the VAT identification number issued to him by the Member
> State from which the goods are dispatched or transported"

The word `intermediary_operator_gave_departure_state_number` says it, for a chain that has such an operator
(`transport_by: intermediary_operator`).

Where the case's seller is that operator, the communication is the seller's own act. Where the seller sells to that
operator, the number is `buyer.vat_number`, so the two must agree. `validatePack` refuses a case where they do not. It
also refuses a seller that no chain has: the supplier of the first supplier, and a seller after the last customer.

### A three-party sale

A case of a three-party sale has `triangular` beside `chain`. Whether the seller is established in the State of
arrival needs no word, because `seller.country` and `arrival_country` say it. Art. 141(a) has the words "not
established in the Member State concerned".

A registration there is another fact with its own word, because a State's own law may ask about it. In Portugal, RITI
Art. 15.º n.º 2 a) does.

### Goods from outside the Community

`dispatch_country` is the third country and `arrival_country` is where the transport ends. `imported_into` is the
Member State of importation. Art. 33(b) and (c) turn on whether `arrival_country` and `imported_into` are the same
State.

The consignment's value is stated as a number, never as "within the limit". The limit is the law's, and an engine
applies it. A seller under the import scheme (`ioss_registered`) that sells such goods states the value, and
`validatePack` refuses a case that does not.

### A platform as the deemed supplier

A case of this kind has `deemed_supplier`, with the rule `goods`. Art. 14a splits one sale in two: the underlying
seller supplies the platform, and the platform supplies the customer. A case is one of the two, and `sale` says which.

- On `platform_to_customer`, the case's seller is the platform.
- On `seller_to_platform`, the case's seller is the underlying seller and its buyer is the platform. `arrival_country`
  says where the goods go.

Art. 14a(2) is for goods of "a taxable person not established within the Community". On the platform's own sale, the
case states that fact (`underlying_seller_established_in_community: false`). On the seller's supply, `seller.country`
says it.

Art. 14a(1) is for a consignment "of an intrinsic value not exceeding EUR 150". The case states the value, and
`validatePack` refuses one over it.

A platform that does not facilitate the sale (Reg. 282/2011 Art. 5b) is no deemed supplier. That sale is an ordinary
case of the underlying seller.

A case with `deemed_supplier` expects its paragraph of Art. 14a beside the place article.

### No supply

Three call-off stock events are no supply (Art. 17a(1), (5), (6)). A case of one of them expects the treatment
`out_of_scope`, the liability `none` and the paragraph of Art. 17a. It expects no place of supply.

## How exact a citation must be

A case names the point the law decides on: the narrowest part of the article that is a rule of its own.

- Art. 54 has two rules, so a concert ticket for a consumer expects `54(1)` and a repair expects `54(2)(b)`.
- Art. 33 has three, so a distance sale expects `33(a)`.
- A paragraph that only defines a word does not count. Art. 38(2) defines "taxable dealer", so a gas sale expects
  `38`.
- A rate from a national list also expects the Directive provision that lets the State reduce it (OBT Part 3,
  OBT-RCP-5.5-36). This is a point of Annex III, written `Annex III(10)`, or Art. `105a(3)` and the like.

For a case that expects `54(1)`, an answer's citation gives these results:

| The answer cites | Example | Result |
| --- | --- | --- |
| That point, or a more exact one inside it | `54(1)(a)` | Exact (`citesWithin`) |
| The article holding it | `54` | Less exact (`citesAround`) |
| A point beside it | `54(2)` | Fail |
| Nothing | none | Fail |

With a less exact answer the case still passes, because the decision is checked member by member. The result notes
it (`less_exact`).

A report gives two counts per pack, never one number: `passed` (the decision right) and `exact` (right, with every
citation at the law's own rule).

## The adapter

The adapter is a module. Its default export takes a case's facts and date, and returns the engine's answer.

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
npx obt-vat-conformance --adapter ./my-adapter.mjs      # in your own CI; exit 1 when a case fails
npx obt-vat-conformance --endpoint https://engine.example/obt/v0/decide --key-env OBT_ENGINE_KEY   # a live engine (ENDPOINT.md)
```

In the repository, the same command is `node src/cli.mjs`, and `npm test` runs this package's own tests.

The report (`obt-vat-conformance-report/v0`) names the engine (id, version, data), each pack with its version and
SHA-256, and each case's result. A run whose engine changes between cases says so (`engine_changed`).

A report covers one engine version. The receipt names the same three values (OBT Part 3, `engine`).

## Sign the report and list your engine (Level 1)

Each company signs its own report with its own key. OBT gives out no keys.

```bash
npx obt-vat-conformance --new-key > my-report-key.json     # keep privateJwk secret; publicJwk goes in the list
OBT_REPORT_KEY="$(jq -c .privateJwk my-report-key.json)" \
  npx obt-vat-conformance --adapter ./my-adapter.mjs --sign-key-env OBT_REPORT_KEY > my-engine-4.2.0.jws
```

The signed report is a compact JWS (ES256, `typ` `obt-vat-conformance-report+jws`, `kid` the RFC 7638 thumbprint of
the key). Its payload is the report itself.

A pull request adds the file under the landing page's `reports/` folder and an entry to its `implementations.json`.
The entry holds:

- the engine (id, version, data, as its receipts name them);
- `level: 1`;
- the company's name and public key;
- the report's `href` and SHA-256 (of the file's text without its last newline).

**Level 1 is the company's own signed statement.** The list runs no engine. It cannot see from a report that a run
took place, because the packs and their expected answers are public.

`checkImplementations` holds the statement to the published packs. It refuses an entry when one of these does not
hold:

- the file has the SHA-256 the entry gives, and the listed key signed it;
- the entry shows no private key (the list is public);
- the report names the entry's engine, and one engine for the whole run;
- the report's run time is in the format's own form and exists. It is not still to come, and not before a pack it
  names existed: the later of the day its law was read (`law_read_on`) and the first day its published bytes stood
  in the package (`MADE_ON`, which the code pins for every version that is run or was published);
- the report has the members of its format and no other, and writes no member twice;
- the report holds no member name and no text that I-JSON does not take (RFC 7493 clause 2.1). That is a surrogate
  that is no half of a pair, or a noncharacter;
- each pack it names is a published version of these packs by its name, version and SHA-256, and is named once.
  The published versions (`publishedPacks()`) are the versions that are run and the earlier ones the code pins;
- its `results` hold every case of each pack once, and the counts are those of the results
  (`reportCoverageProblems`);
- the EU core and honesty packs are passed in full.

So a report that names a pack of your own, a version that was never published, or a part of a pack, is not listed.

A listing checks the report's names and hashes against the published packs. It does not run the cases. So a report of
no run is listed as the company's own word. So is a report of a run on an edited pack that declares the published
names and hashes.

The list says, for each pack, if its version is the one that is run today (`current`). A checked receipt then says its
engine version was tested.

Level 2 is the check of that word: OBT runs the packs on the live engine (ENDPOINT.md). OBT signs Level 2, never the
company tested.
