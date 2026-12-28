# @openbusinesstrust/receipt-rules

The data rules of the signed objects of the Open Business Trust (OBT), as one module. An issuer or a signer runs them
before it signs, and a checker runs them after it has checked the signature.

| Signed object | Rules from |
| --- | --- |
| The compliance receipt | Part 3 clause 5, the country annexes of Part 7 (Portugal, Spain, Germany, France) |
| The Business Key | Part 1 |
| The Agent Permit | Part 2 |
| The deal step | Part 11 row 9-02 |
| The part note and the parts file | Part 11 clause 8.8 |
| The mandate, a record entry and an export | Part 2 clauses 11.2 and 11.3 |

For the compliance receipt, the module also holds the check of a law entry's legal reference of Part 10.

```sh
npm install @openbusinesstrust/receipt-rules
```

The package is ES modules with types, and needs Node 20.19 or newer. Version 0.1.0 is a draft of version 0 of the
standard: a rule can change until version 0 is final. A checker does not need this package: the reference checker
(`@openbusinesstrust/checker`) holds the same rules, bundled.

```js
import { checkReceiptClaims } from '@openbusinesstrust/receipt-rules/check';

const result = checkReceiptClaims(claims); // the disclosed claims of a receipt
if (!result.ok) console.log(result.failures); // each one line: "<rule id>: <text>"
```

## What it checks

1. The JSON Schema of Annex A.1 (`src/data/receipt-v0.schema.json`).
2. The cross-member rules of clause 5 that a schema cannot state.
3. The governing State's annex (Portugal, Spain, Germany and France: `src/data/<cc>-annex-v0.json`), with the EN 16931
   code lists it names (`src/data/en16931-code-lists.json`). The rules of each country are in one file of its own
   (`src/countries/<cc>.ts`), and `src/receiptCheck.ts` holds the rules that all countries share.
4. A law entry's optional legal reference (Part 10 clause 7), through LexPin's reference string
   (`@lexpin-standard/lexpin`).

It checks the data only. The signature, the certificate chain, the status list and the time stamp are the steps of a
full checker (`@openbusinesstrust/checker`, Part 3 clause 8.2). The module is pure: no I/O, no clock.

## Entries

| Entry | Module |
| --- | --- |
| `.` | everything below |
| `./check` | `checkReceiptClaims`, the annexes (`RECEIPT_ANNEXES`), the Annex III points, the zero-VAT categories |
| `./key-check` | `checkKeyClaims`: a Business Key's schema and rules (Part 1) |
| `./permit-check` | `checkPermitClaims`: an Agent Permit's schema and rules (Part 2) |
| `./step-check` | `checkStepClaims`: a deal step's schema and the rules one step shows (Part 11 row 9-02) |
| `./part-check` | `checkPartNoteClaims` and `checkPartsFile` (Part 11 clause 8.8) |
| `./mandate-check` | a mandate version, a record entry and an export (Part 2 clauses 11.2 and 11.3) |
| `./i-json` | `duplicateMemberName` (RFC 7493 clause 2.3) |
| `./members` | the readers of a document's members that the other checks share |
| `./law-entry-ref` | the check of a law entry's legal reference |
| `./law-entry-ref-pt` | Portugal's side of it |
| `./law-entry-ref-es` | Spain's side of it |
| `./law-entry-ref-de` | Germany's side of it |
| `./law-entry-ref-fr` | France's side of it |
| `./schema-validator` | the schema, compiled once with ajv |
| `./view` | the receipt in words, as HTML (`renderReceiptBody`, `RECEIPT_VIEW_STYLE`) |
| `./view-format` | how a host writes an amount and a date (`ReceiptViewFormat`), and the reference one |
| `./page-words` | the view's words, in English, Portuguese and Spanish |
| `./engine-test` | whether a receipt's engine version was tested against the OBT VAT test sets |
| `./escape-html` | the single escape for every value the view puts into markup |

Notes on some entries:

- `./key-check` also holds the national sources and fact profiles that a Business Key's schema and rules read.
- `./permit-check` is for a permit the business or an issuer signs.
- `./step-check` checks the rules of clause 5, 11-01, 12-10 and 12-11 that one step shows.
- `./part-check` checks a part note's and a parts file's schema, and that a note's `to` is not its `from`.
- `./i-json` is the single reader of a member name twice in one object.
- `./law-entry-ref-pt` holds Portugal's act keys and the written form of a place.
- `./law-entry-ref-es` holds Spain's act keys and the reading of a place from its written form.
- `./law-entry-ref-de` holds Germany's act keys and the reading of a place from its written form.
- `./law-entry-ref-fr` holds France's act keys and the reading of a place from its written form.
- `./view` is what a receipt page shows.

## The view

`renderReceiptBody(view, lang, locale, timeZone, { format, engineListing })` writes a receipt's claims in words. Every
code the receipt carries comes out in words, and no party is named.

The host passes `format` and `engineListing`:

- `format` is how it writes an amount and a date. An issuer passes its own formatter, and a page with none passes
  `REFERENCE_RECEIPT_FORMAT`.
- `engineListing` is the tested engine versions.

The view uses Intl only, so it runs on a server and in a browser.

## In a browser

ajv compiles the schema at run time by making a function from a string, which a page with a strict Content Security
Policy refuses.

So a browser build swaps out `src/receiptSchemaValidator.ts` (the receipt's) and `src/keySchemaValidator.ts` (the
Business Key's). In their place it uses the same schema compiled ahead of time by ajv's standalone code, with the same
options (`AJV_OPTIONS`). The checker's rules bundles are built that way from this package:
`@openbusinesstrust/checker/rules` and `@openbusinesstrust/checker/key-rules`.

## The builds

`build/` holds the builds that bundle this package for a browser. They run with this package's own tools (esbuild,
ajv, tsx), after `npm ci`.

| File | What |
| --- | --- |
| `build/bundle.ts` | `npm run bundle`: writes the checker's rules bundles (`../obt-checker/rules/`) |
| `build/browserBundle.ts` | `bundleForBrowser`: how an OBT page bundles the rules |
| `build/standaloneSchema.ts` | the schemas compiled ahead of time |
| `build/packages.ts` | where the OBT packages and LexPin's are, and how a build names its inputs |

The rules bundles are `receipt-rules.mjs`, `key-rules.mjs`, `step-rules.mjs`, `permit-rules.mjs`, `part-rules.mjs` and
`mandate-rules.mjs`.
`bundleForBrowser` is the only way an OBT page bundles the rules, and the landing page's build uses it too. The schemas
compiled ahead of time are for a page whose Content Security Policy refuses `new Function`.

A build reads the OBT packages and LexPin's by their source, never a `dist/`. It names each input the same in every
checkout:

- a package's file by the package's name and its path there, with its bytes;
- any other installed package by name and version.

It refuses an input outside the OBT tree. A bundle's first line names the sha256 of its inputs.

## Data

The files in `src/data/` are byte-equal copies of the specification's own files:

- from `spec/receipt-v0/`, the receipt's schema, the country annexes and the EN 16931 code lists;
- from `spec/business-key-v0/`, the Business Key's schema;
- from `spec/signed-terms-v0/`, the schemas of a deal step, a part note and a parts file, and the EN 16931 units;
- from `spec/agent-permit-v0/`, the schemas of the Agent Permit and of the mandate.

The specification is the source: change it there, then copy the file here.

## Tests

`npm test` runs the specification's claim vectors (`spec/receipt-v0/vectors.json`) through the check. Every valid
vector is accepted, and every broken one is refused for the rule the vector names. `npm test` also holds each file of
`src/data/` equal to the specification's.

## Licence

Apache 2.0 (`LICENSE`).
