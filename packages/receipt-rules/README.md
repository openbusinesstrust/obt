# @openbusinesstrust/receipt-rules

The OBT compliance receipt's data rules, as one module: what an issuer runs before it signs a receipt, and what a
checker runs after it has checked the seal. OBT Part 3 (the compliance receipt) clause 5, the Portugal annex of Part 7,
and the check of a law entry's legal reference of Part 10.

Not on npm yet (`private: true`).

```js
import { checkReceiptClaims } from '@openbusinesstrust/receipt-rules/check';

const result = checkReceiptClaims(claims); // the disclosed claims of a receipt
if (!result.ok) console.log(result.failures); // each one line: "<rule id>: <text>"
```

## What it checks

1. The JSON Schema of Annex A.1 (`src/data/receipt-v0.schema.json`).
2. The cross-member rules of clause 5 that a schema cannot state.
3. The governing State's annex (v0: Portugal, `src/data/pt-annex-v0.json`), with the EN 16931 code lists it names
   (`src/data/en16931-code-lists.json`).
4. A law entry's optional legal reference (Part 10 clause 7), through LexPin's reference string
   (`@lexpin-standard/lexpin`).

It checks the DATA only. The signature, the certificate chain, the status list and the time stamp are the steps of a
full checker (`@openbusinesstrust/checker`, Part 3 clause 8.2). The module is pure: no I/O, no clock.

## Entries

| Entry | Module |
| --- | --- |
| `.` | everything below |
| `./check` | `checkReceiptClaims`, the annexes (`RECEIPT_ANNEXES`), the Annex III points, the zero-VAT categories |
| `./law-entry-ref` | the check of a law entry's legal reference |
| `./law-entry-ref-pt` | Portugal's side of it: the act keys and the written form of a place |
| `./schema-validator` | the schema, compiled once with ajv |
| `./view` | the receipt in words, as HTML (`renderReceiptBody`, `RECEIPT_VIEW_STYLE`): what a receipt page shows |
| `./view-format` | how a host writes an amount and a date (`ReceiptViewFormat`), and the reference one |
| `./page-words` | the view's words, in English, Portuguese and Spanish |
| `./engine-test` | whether a receipt's engine version was tested against the OBT VAT test sets |
| `./escape-html` | the one escape every value the view puts into markup goes through |

## The view

`renderReceiptBody(view, lang, locale, timeZone, { format, engineListing })` writes a receipt's claims in words, with
every code the receipt carries in words and no party named. The host passes how it writes an amount and a date
(`format`: an issuer passes its own formatter, a page with none passes `REFERENCE_RECEIPT_FORMAT`) and the tested
engine versions (`engineListing`). The view uses Intl only, so it runs on a server and in a browser.

## In a browser

ajv compiles the schema at run time by making a function from a string, which a page with a strict Content Security
Policy refuses. A browser build swaps `src/receiptSchemaValidator.ts` for the same schema compiled ahead of time by
ajv's standalone code, with the same options (`AJV_OPTIONS`). The checker's rules bundle
(`@openbusinesstrust/checker/rules`) is built that way from this package.

## The builds

`build/` holds the builds that bundle this package for a browser, run with this package's own tools (esbuild, ajv,
tsx; `npm ci` first):

| File | What |
| --- | --- |
| `build/bundle.ts` | `npm run bundle`: writes the checker's rules bundle (`../obt-checker/rules/receipt-rules.mjs`) |
| `build/browserBundle.ts` | `bundleForBrowser`, the one way an OBT page bundles the rules (the landing page's build uses it too) |
| `build/standaloneSchema.ts` | the schema compiled ahead of time, for a page whose Content Security Policy refuses `new Function` |
| `build/packages.ts` | where the OBT packages and LexPin's are, and how a build names its inputs |

A build reads the OBT packages and LexPin's by their source, never a `dist/`, and names each input the same in every
checkout: a package's file by the package's name and its path there, with its bytes; any other installed package by
name and version. It refuses an input outside the OBT tree. The bundle's first line names the sha256 of its inputs.

## Data

The three files in `src/data/` are byte-equal copies of the specification's own files (`spec/receipt-v0/`). The
specification is the source: change it there, then copy the file here.

## Tests

`npm test` runs the specification's claim vectors (`spec/receipt-v0/vectors.json`) through the check: every valid
vector is accepted, and every broken one is refused for the rule the vector names. It also holds the data files equal
to the specification's.

## Licence

Apache 2.0.
