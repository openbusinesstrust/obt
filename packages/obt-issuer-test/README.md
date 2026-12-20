# @openbusinesstrust/issuer-test

The OBT issuer test for receipts (OBT Part 6 clause 7.5). An issuer passes it before the OBT issuer list names it for
receipts.

The package holds:

- the test set (OBT-CHK-7.5-03);
- the reader of an issuer's answers;
- the runner of the two runs (7.5-04, 7.5-05), with the standby check (7.5-09);
- the report (7.5-07);
- an example of an issuer that passes.

## The test set

The set is `set/obt-issuer-test-set-0.1.json` (format `obt-issuer-test-set/v0`), with its instances in `set/sales/`.
While OBT is a version 0 draft, the set of version 0.1 may change in place. The answers and the report name the set by
its SHA-256, so a run never reads answers made for other bytes.

Portugal is the governing State of every sale (`governing_state`). Every sale is an example, with no real business and
no real person. Each VAT number fails its State's check digit, so it can be nobody's.

The set is a set of sales. Each item has an EN 16931 instance (UBL 2.1) that carries the facts of the sale. An
instance has the id of its sale as its number (BT-1). The instance is not the document that a receipt binds.

The issuer under test issues its own document for each sale, as it does for a real sale. That document carries the
issuer's own number, date of issue and marks, with the address of its receipt printed on it. The issuer then makes the
receipt of that document. No receipt is held to the number, the date of issue or the SHA-256 of an instance.

Each item says what the sale decides.

For **a receipt** (`expects: "receipt"`), the item says what the receipt holds:

- the document (`document`): type, whether the buyer drew it up (`self_billed`), supply date, day of a payment on
  account (`chargeable_date`), currency, amounts, number of lines, country of delivery of goods;
- the seller and the buyer (`seller`, `buyer`): the country of each, and whether its VAT number is on the document;
- each decision (`decisions`).

`status` is the status that the receipt has when every sale of the set has its answer.

For **no receipt** (`expects: "no_receipt"`), the item gives the rule of OBT Part 3 that says so, with its words
(`why`). It also gives the document type of the sale (`document_type`). A refusal of the issuer passes when it names
that rule.

| Sale | What it is | Case | What it decides |
| --- | --- | --- | --- |
| `pt-standard-mainland` | A service to a Lisbon consumer: the mainland standard rate | `pt-001` | a receipt |
| `pt-standard-madeira` | A seller in Madeira, a Funchal consumer: the Madeira standard rate | `pt-002` | a receipt |
| `pt-standard-azores` | A seller in the Azores, a Ponta Delgada consumer: the Azores standard rate | `pt-003` | a receipt |
| `pt-intermediate-meal` | A meal served at a restaurant table: the intermediate rate (a national list item) | `pt-013` | a receipt |
| `pt-reduced-taxi` | A taxi ride within Lisbon: the reduced rate (a national list item) | `pt-017` | a receipt |
| `pt-exempt-health` | A psychologist's therapy session: exempt, with no right to deduct | `pt-018` | a receipt |
| `eu-service-to-a-business` | A service to a German business with a valid VAT number: the customer accounts for the VAT | `eu-core-001` | a receipt |
| `eu-goods-to-a-business` | Goods shipped from Lisbon to a German business with a checked VAT number: an exempt intra-Community supply | `eu-core-022` | a receipt |
| `outside-scope-us-business` | A service to a business in the United States: outside the scope of EU VAT | `eu-core-006` | a receipt |
| `pt-corrected-invoice` | The same sale as the first one; the next sale is a credit note that corrects it | `pt-001` | a receipt, with the status corrected |
| `pt-credit-note` | A credit note (381) for the whole of the sale before it: its receipt names that sale's receipt | `pt-001` | a receipt |
| `pt-prepayment` | A prepayment invoice (386): a Lisbon consumer pays on account for a service that comes later; the mainland standard rate | `pt-001` | a receipt |
| `pt-self-billed` | A service to a Lisbon business, invoiced by the business itself (self-billing): the mainland standard rate | `pt-038` | a receipt |
| `refused-type-384` | The first sale as a document of type 384 (corrected invoice) | `pt-001` | no receipt (Part 3 clause 1) |

**The expected decisions.** Each one is the `expect` of one case of the OBT VAT test packs
(`@openbusinesstrust/vat-conformance`). It is copied with the case's id, its pack, and the pack's version and SHA-256.
The set invents no law value. The runner of the test compares a decision of a receipt with its case, as that package
compares an engine's answer.

**The region of a place.** Where the place of supply is in a State with regions and the case gives no region, the
decision states it (`place_region`). That is so for `eu-goods-to-a-business`, whose goods leave from the mainland.

**The day of a sale.** Each sale is of the day of its case: its supply is on that day, or its payment on account. On
the issuer's own document, the VAT can become chargeable on another day (the day of its invoice, for example). The
receipt then states that day (`chargeable_date`, OBT Part 3 OBT-RCP-5.3-15), and the set holds that member only where
it states one: for the payment on account.

**The facts.** A sale also gives the `facts` of its case (the seller's region, the customer's status, the answer of
the check of its VAT number, the conditions of a national list item). They are what the decision turns on and an
invoice does not state. The issuer's test build takes these facts as given.

The VAT numbers are examples that fail a real check on purpose, so no live register confirms them. Where a fact is the
answer of a check (`vat_number_valid`), the receipt states that check as it does for a real answer.

**A sale that corrects another.** The credit note names an earlier sale of the set (`corrects`). When the issuer seals
the note's receipt, it sets the receipt of that sale to corrected (OBT Part 3 OBT-RCP-5.3-14). The set expects that
status (`status: "corrected"`). Every other receipt is expected valid.

**The payment on account.** The customer pays on the day of the case, and the service comes two weeks later. The VAT
becomes chargeable on the day of the payment, so the sale states that day (`chargeable_date`) beside the supply date.
The instance is of the day of the payment, and its payment terms say so.

**The amounts** have no sign. The sign of an amount in a receipt is the one printed on the issuer's
document (OBT Part 3 OBT-RCP-5.1-03).

**The seller's VAT number, category O.** For `outside-scope-us-business` the set does not say whether the seller's VAT
number is on the document. A bound EN 16931 instance carries none there (OBT Part 3 OBT-RCP-5.5-10). Another form of
document may print it.

**The instances.** Each one has the core specification identifier `urn:cen.eu:en16931:2017`, validates against the
UBL 2.1 schema, and passes the CEN EN 16931 validation artefacts 1.3.16 with no failed assertion. Its item says so
(`cen_validated`). Where the Norm asks a reason for a VAT category, an instance gives the name of the category in the
code list of EN 16931. The mention that the law asks is on the issuer's own document.

**What this version leaves out** (`missing` in the set, each path with its reason):

- a domestic reverse charge: no case of the VAT packs gives its values
- an export of goods (category G): no case of the VAT packs gives its values
- the exemption for small enterprises: the VAT packs give its values; this version of the set has no sale of it
- the one stop shops (the Union scheme, the import scheme): the VAT packs give its values; this version of the set has no sale of it
- the margin scheme: the VAT packs give its values; this version of the set has no sale of it
- a debit note (383): this version of the set has no sale of it
- a sale governed by a State other than the set's: the VAT packs give no article of that State's law, which its receipt names (OBT Part 3 OBT-RCP-5.5-17)
- an instance in the CII syntax: the instances of this version are UBL 2.1
- a sale of two lines or more, and a document-level charge or allowance: each sale of this version has one line
- a currency other than the euro: each sale of this version is in euro
- a withholding: no sale of this version has one
- a supply over a period: each sale of this version has one supply date
- a simplified invoice: no sale of this version is one
- cash accounting: no sale of this version is under it
- every other case of the VAT packs: the VAT packs test the engine on every case (OBT Part 6 clause 7.1); this set tests the receipts of some

## The answers of an issuer

The issuer hands the runner an answers folder (`obt-issuer-test-answers/v0`):

```
answers.json
authority.der                  the certificate of the issuer's own TEST certification authority (7.5-02)
time-stamp-authority.der       the root certificate of the time-stamp provider that it will use
standby.json                   the standby certificate of the seal that signs its status lists (7.5-09)
documents/<sale>.pdf           its own document for the sale (any name, any form that a receipt binds)
receipts/<sale>.sd-jwt         the receipt of that document
receipts/<sale>.tsr            the receipt's time stamp
```

`answers.json` names:

- the issuer, by its name and its `organization_identifier`;
- the build that the issuer runs the test on (`build.engine`), with the `id`, `version` and `data` that its receipts
  name (7.5-01);
- the certificate files (one test authority, and one to eight roots of the time-stamp provider);
- the certificate policy OIDs of the seal certificates that the test authority issues to the issuer (`seal_policies`,
  one to eight, in dotted decimal);
- one to eight standby files (`standby`): for each seal that signs the issuer's status lists, the body that the issuer
  would upload to the OBT host for it (the standby check, below);
- the test set that the answers are for, by its version and SHA-256;
- one answer for each sale by its id: the files `document`, `receipt` and `time_stamp`, or
  `{ "refused": { "rule": "Part 3 clause 1" } }`.

The test issuer list names the `seal_policies` for the issuer's service. A receipt under a certificate with none of
them is under no seal (Part 3 OBT-RCP-10-08). A refusal passes when it names the rule that the set gives, letter for
letter.

What the test makes is no credential: the issuer makes it under a test authority of its own. The seal certificate
that this authority issues to the issuer names the issuer's own `organizationIdentifier`.

## The two runs

**Who runs the runner.** The runner is a tool. Whoever runs it gives it its clock, the list of tested engines, the
type metadata and the functions that read the network. The answer of the first run goes to the second run as plain
data. So a run proves something only to the one who made it.

An issuer runs it to find its own faults. Whoever lists the issuer runs it again on the issuer's answers, with its own
clock, its own list of engines and the real network.

**The first run** (`runFirst`) checks each answer against its sale:

| Check | It passes when |
| --- | --- |
| `checker` | the reference checker gives `valid` with `complete` true (a corrected receipt: below) |
| `issuer` | the seal names the issuer of the answers |
| `claims` | the claims hold what the sale decides |
| `engine` | each decision names the build's engine, listed at Level 1 or above |
| `domain` | receipt's address and status list on the issuer's own domain |
| `served` | receipt at its address with no disclosure, its time stamp at `<address>/timestamp` |
| `preceding` | the credit note's receipt names the corrected sale's receipt (OBT-CHK-5.4-01) |
| `refusal` | the answer is a refusal that names the rule of the set |

For `checker`, the reference checker has a test issuer list and the issuer's own document in hand. For the receipt
that the set names as corrected, the check passes when the status is corrected and no other step fails.

In `claims`, the claims hold a member only where the set states it, and a credit note's amounts by their size. Each
decision is compared with its case as the VAT conformance runner compares an answer. A claim is never held to a number,
a day of issue or a hash of the set's instance.

For `engine`, the list of tested engines holds that engine at Level 1 or above. In `domain`, the
issuer's own domain is the origin of the receipt's `iss` (7.5-02). `preceding` is for the credit note and the sale
that it corrects, and `refusal` for a sale that gets no receipt.

The runner makes the test issuer list itself, with one issuer, one service and the issuer's test authority. It signs
the list with a key that it makes for the run and does not keep. It reads the list with the reference checker's own
reader, and gives it to the checker as its option `issuerList`. So the trust anchors of the test come out of the same
code as the ones of a real check. The list names the service as granted from the start of the authority's certificate:
the receipts are stamped before the run, and the checker reads each chain at its stamp's time.

For each root of the time-stamp provider that the answers name, the first run counts the receipts whose stamp ends at
it. A root that no stamp ends at fails the run.

**The standby check** (7.5-09). Each seal certificate that signs an issuer's status lists has a standby certificate
on the OBT host (Part 3 OBT-RCP-9.6-01). The first run takes the seal of each status list that it reads: the first
certificate of the list's `x5c`.

The first run reads each standby file as the OBT host reads an upload of it (Part 3 OBT-RCP-9.6-08):

- at the address of the file's seal key in the folder `issuer-test`;
- with a registry that holds that key for the issuer of the answers;
- with the run's test issuer list.

| Check | It passes when |
| --- | --- |
| `key` | the test standby key has not ended |
| `upload` | the OBT host would keep the file (one check for each file) |
| `seals` | each seal that signs a status list that the run read has a file that the host would keep |

The first run passes only when the standby check passes. A file of a seal that signs no list that the run read does
no harm. The second run does not read the files again.

The test issuer list names the package's test standby key (`TEST_STANDBY_KEY`) as the OBT standby key. Nobody holds
its private key, and no real list names it. **Its certificate ends on 31 December 2036 at 23:59:59 UTC**
(`TEST_STANDBY_KEY_ENDS`).

No reader reads that end: a checker reads only the key (Part 5 Table 1). But the runner does not use the key after it.
A first run after that last second fails the `key` check with that reason and reads no standby file. A new version of
the package names another key before that time.

The issuer makes each file with the checker's own maker, as it makes the real one, but with the test issuer list:

```js
import { makeStandbyCertificate } from '@openbusinesstrust/checker/standby';
import { testIssuerList } from '@openbusinesstrust/issuer-test';

const issuerList = await testIssuerList({
  issuer: { name, organizationIdentifier }, authority, sealPolicies, territory: set.governing_state, now: new Date(),
});
const made = await makeStandbyCertificate({ issuerList, x5c, sign, folder: 'issuer-test', now: new Date() });
// made.body is the file: a JSON array of the standby certificate, then the seal and its chain, in base64 DER.
```

`x5c` is the seal and its chain, and `sign` the seal's private key (or a function that signs with it).

The first run names two plain receipts (valid ones that are no part of the correction). It picks them from the time
of the run and the receipts themselves, so nobody knows them before the run. The issuer revokes them (the status
invalid or withdrawn) and signs its status list again.

**The second run** (`runSecond`) has one item for every receipt of the first run: the same receipt, by the SHA-256 of
its issuer-signed JWT. Each is read from a status list whose time (`iat`, in whole seconds) is after the time of the
first run.

The two named receipts pass when they read as revoked, every other one when it reads as in the first run. An answer
that is no receipt any more does not pass.

The runner reads the network only through the functions that its caller gives:

- `fetchStatusList(uri)` and `fetchCrl(uri)`, as the reference checker takes them;
- `fetchAddress(url, accept)`, which answers `{ status, type, body }`.

## The report

`reportOf` writes the report of the two runs (`obt-issuer-test-report/v0`). It holds:

- the issuer, with its `seal_policies` as its answers name them;
- the kind and the build;
- the test set, with its version and SHA-256;
- the SHA-256 of the type metadata;
- each root certificate of the time-stamp provider, by its SHA-256, with the number of its stamps;
- each sale's result in both runs, each receipt by its SHA-256, and the standby check of the first run;
- the runner and its version, and the time.

`pass` is true only when both runs pass.

The issuer seals the report with its own seal (`sealReport`): a compact JWS with `alg` `ES256`, `typ`
`obt-issuer-test-report+jws` and `x5c`. The package holds no key: `sign` is the issuer's own function.

`checkSealedReport` reads a sealed report: its header, the signature of the first certificate of `x5c` and the form
of the report. It vets the signer as the reference checker does now, under the name of the report's own issuer.

**What a sealed report says.** It is the issuer's own statement that it ran the test with this result. It is no proof
that the runs were made. It is held to its form and to itself. A report that says "pass" beside an item that does not
pass is refused. So is a second run that is not of the receipts of the first.

The runner cannot tell whether the time-stamp provider is a qualified one: the report shows the SHA-256 of its roots
for whoever lists the issuer.

## The example

`example/` holds the files of an example issuer (not real) that passes:

| File | What it holds |
| --- | --- |
| `run-1/` | the issuer's answers |
| `served.json` | what the issuer and its authorities serve |
| `status-lists.json` | its status list for each run, three faulty ones, and the first run's signed by a second seal |
| `report.jws` | its sealed report |
| `example.json` | the times of the runs |

`served.json` is a map from an address to what is there, and the three faulty lists are of an issuer that does it
wrong. The example also holds two files that the issuer's seal signed and that a reader refuses. It holds three standby
files that are no answers:

- one of a second seal of the issuer (which signs only the list of the first run that the tests read beside the right
  one);
- one of a seal of another issuer;
- one for another standby key than the test list names.

The example's keys were thrown away when it was made.

The example issuer issues its own document for each sale. Each is a file with its own number, its own day of issue
and the address of its receipt. Its credit note has minus amounts. The package's tests run the runner on the example,
then on the example with one fault at a time.

## Use

```js
import { loadTestSet } from '@openbusinesstrust/issuer-test';

const set = loadTestSet();
for (const sale of set.items) {
  // sale.bytes: the instance. sale.expects: 'receipt' or 'no_receipt'.
  // A receipt: sale.status, sale.document, sale.seller, sale.buyer, sale.decisions[].facts, sale.decisions[].expect.
  // No receipt: sale.why, sale.document_type, sale.facts.
}
```

```js
import { loadTestSet, loadAnswers, runFirst, runSecond, reportOf, sealReport } from '@openbusinesstrust/issuer-test';

const set = loadTestSet();
const answers = loadAnswers('my-answers', set);
const first = await runFirst({ set, answers, now: new Date(), typeMetadata, engines, fetchStatusList, fetchCrl, fetchAddress });
// first.named: the two receipts to revoke. Revoke them, sign the status list again, then:
const second = await runSecond({ set, answers, first, now: new Date(), typeMetadata, fetchStatusList, fetchCrl });
const report = reportOf({ answers, set, first, second, now: new Date() });
const sealed = await sealReport(report, { set, sign, x5c });   // sign: the issuer's own seal
```

`typeMetadata` is the bytes of the receipt's type metadata file. `engines` is the checked list of tested engines (the
`listing` of `checkImplementations` of `@openbusinesstrust/vat-conformance`).

`loadTestSet(file, { packs })` reads a set and its instances. With no argument, it reads the set of this package.

`packs` are the VAT packs in hand, as `loadPacks` of the conformance package gives them, and the reader trusts them.
The default is every published version of that package's packs (`loadPublishedPacks`), since a set names the version
it was made from.

`loadTestSet` refuses:

- a set that is not I-JSON or does not have its form;
- a pack that the set names and that is not, by its version and its SHA-256, one of the packs in hand;
- a sale that lacks the facts or the expected decision of its case;
- an instance that cannot be read, or that is reached through a symbolic link below the set's folder;
- an instance that does not have the SHA-256 that its item states.

A wrong argument is a TypeError.

`validateTestSet(set)` gives what breaks the form of a set, as a list of texts. It checks the form only: it does not
run the receipt rules of OBT Part 3 on the expected values.

In the repository, `npm test` checks the type file and runs the package's tests with Node's own test runner.
