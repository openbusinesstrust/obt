# @openbusinesstrust/receipt-rules

The data rules of Open Business Trust (OBT) documents. Run them before you sign one, to see if it follows
the rules. They check the data, not whether the facts are true.

```sh
npm install @openbusinesstrust/receipt-rules
```

```js
import { checkReceiptClaims } from '@openbusinesstrust/receipt-rules/check';

const result = checkReceiptClaims(claims); // the disclosed claims of a receipt
if (!result.ok) console.log(result.failures);
// [ 'OBT-RCP-5.3-08: gross 1.00 is not net 1000.00 + vat 0.00' ]
```

A checker runs the same rules after it has checked the signature. The reference checker brings
them along as `@openbusinesstrust/checker/rules`, so a checker does not need this package.

The package is ES modules with types, and needs Node 20.19 or newer. Version 0.1.1 is a draft of version 0 of the
standard: a rule can change until version 0 is final.

## The documents

| Document | Rules from |
| --- | --- |
| The compliance receipt | Part 3 clause 5, Part 7 (country annexes) |
| The Business Key | Part 1 |
| The Agent Permit | Part 2 |
| The deal step | Part 11 row 9-02 |
| The part note and the parts file | Part 11 clause 8.8 |
| The mandate, a record entry and an export | Part 2 clauses 11.2 and 11.3 |

The countries of the annexes are Portugal, Spain, Germany and France. For a receipt, the package also checks the legal
reference of a law entry (Part 10).

## What it checks in a receipt

1. The JSON Schema of Annex A.1 (`src/data/receipt-v0.schema.json`).
2. The cross-member rules of clause 5 that a schema cannot state.
3. The governing State's annex (Portugal, Spain, Germany and France: `src/data/<cc>-annex-v0.json`), with the EN 16931
   code lists it names (`src/data/en16931-code-lists.json`). The rules of each country are in one file of its own
   (`src/countries/<cc>.ts`), and `src/receiptCheck.ts` holds the rules that all countries share.
4. A law entry's optional legal reference (Part 10 clause 7), through LexPin's reference string
   (`@lexpin-standard/lexpin`).

It checks the data only. It reads no file, no network and no clock. The signature, the certificate chain, the status
list and the time stamp are the work of a full checker (Part 3 clause 8.2).

## Entries

| Entry | Module |
| --- | --- |
| `.` | everything below |
| `./check` | `checkReceiptClaims`: a receipt (Part 3) |
| `./key-check` | `checkKeyClaims`: a Business Key (Part 1) |
| `./permit-check` | `checkPermitClaims`: an Agent Permit (Part 2) |
| `./step-check` | `checkStepClaims`: a deal step (Part 11 row 9-02) |
| `./part-check` | `checkPartNoteClaims` and `checkPartsFile` (Part 11 clause 8.8) |
| `./mandate-check` | a mandate version, a record entry, an export |
| `./i-json` | `duplicateMemberName` (RFC 7493 clause 2.3) |
| `./members` | the readers of a document's members that the other checks share |
| `./law-entry-ref` | the check of a law entry's legal reference |
| `./law-entry-ref-pt` | Portugal's side of it |
| `./law-entry-ref-es` | Spain's side of it |
| `./law-entry-ref-de` | Germany's side of it |
| `./law-entry-ref-fr` | France's side of it |
| `./schema-validator` | the schema, compiled once with ajv |
| `./view` | the receipt in words, as HTML (`renderReceiptBody`, `RECEIPT_VIEW_STYLE`) |
| `./view-format` | how a host writes an amount and a date |
| `./page-words` | the view's words, in English, Portuguese and Spanish |
| `./engine-test` | was the receipt's engine version tested |
| `./escape-html` | the escape for every value in the view |

Notes on some entries:

- `./check` also holds the annexes (`RECEIPT_ANNEXES`), the Annex III points and the zero-VAT categories.
- `./key-check` also holds the national sources and fact profiles that a Business Key's schema and rules read.
- `./permit-check` is for a permit the business or an issuer signs.
- `./step-check` checks a step's schema, and the rules of clause 5, 11-01, 12-10 and 12-11 that one step shows.
- `./part-check` checks a part note's and a parts file's schema, and that a note's `to` is not its `from`.
- `./mandate-check` follows Part 2 clauses 11.2 and 11.3.
- `./i-json` finds a member name that stands twice in one object.
- `./law-entry-ref-pt` holds Portugal's act keys and the written form of a place.
- `./law-entry-ref-es` holds Spain's act keys and the reading of a place from its written form.
- `./law-entry-ref-de` holds Germany's act keys and the reading of a place from its written form.
- `./law-entry-ref-fr` holds France's act keys and the reading of a place from its written form.
- `./view` is what a receipt page shows. `./view-format` has the type `ReceiptViewFormat` and the reference format.
- `./engine-test` reads the listing of engine versions tested against the OBT VAT test sets.

## The view

`renderReceiptBody(view, lang, locale, timeZone, { format, engineListing })` writes a receipt's claims in words. Every
code the receipt carries comes out in words, and no party is named.

The host passes `format` and `engineListing`:

- `format` is how it writes an amount and a date. An issuer passes its own formatter, and a page with none passes
  `REFERENCE_RECEIPT_FORMAT`.
- `engineListing` is the tested engine versions.

The view uses Intl only, so it runs on a server and in a browser.

## In a browser

ajv compiles the schema at run time: it makes a function from a string. A page with a strict Content Security Policy
refuses that.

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

A build reads the source of the OBT packages and of LexPin, never a `dist/`. The name of an input does not depend on
where the repository is on your disk:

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
