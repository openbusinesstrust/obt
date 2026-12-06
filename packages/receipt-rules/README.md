# @openbusinesstrust/receipt-rules

The data rules of OBT's signed objects, as one module: what an issuer or a signer runs before it signs, and what a
checker runs after it has checked the signature. The compliance receipt (Part 3 clause 5, the Portugal annex of Part 7,
and the check of a law entry's legal reference of Part 10), the Business Key (Part 1), the Agent Permit (Part 2), the
deal step (Part 11 row 9-02), and the part note and the parts file (Part 11 clause 8.8).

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
| `./key-check` | `checkKeyClaims`: a Business Key's schema and rules (Part 1), and the national sources and fact profiles they read |
| `./permit-check` | `checkPermitClaims`: an Agent Permit's schema and rules (Part 2), for a permit the business or an issuer signs |
| `./step-check` | `checkStepClaims`: a deal step's schema and the rules of clause 5, 11-01, 12-10 and 12-11 that one step shows (Part 11 row 9-02) |
| `./part-check` | `checkPartNoteClaims` and `checkPartsFile`: a part note's and a parts file's schema, and that a note's `to` is not its `from` (Part 11 clause 8.8) |
| `./i-json` | `duplicateMemberName`: the one reader of a member name twice in one object (RFC 7493 clause 2.3) |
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
Policy refuses. A browser build swaps `src/receiptSchemaValidator.ts` (the receipt's) and `src/keySchemaValidator.ts`
(the Business Key's) for the same schema compiled ahead of time by ajv's standalone code, with the same options
(`AJV_OPTIONS`). The checker's rules bundles (`@openbusinesstrust/checker/rules` and
`@openbusinesstrust/checker/key-rules`) are built that way from this package.

## The builds

`build/` holds the builds that bundle this package for a browser, run with this package's own tools (esbuild, ajv,
tsx; `npm ci` first):

| File | What |
| --- | --- |
| `build/bundle.ts` | `npm run bundle`: writes the checker's rules bundles (`../obt-checker/rules/`: `receipt-rules.mjs`, `key-rules.mjs`, `step-rules.mjs`, `permit-rules.mjs` and `part-rules.mjs`) |
| `build/browserBundle.ts` | `bundleForBrowser`, the one way an OBT page bundles the rules (the landing page's build uses it too) |
| `build/standaloneSchema.ts` | the schemas compiled ahead of time, for a page whose Content Security Policy refuses `new Function` |
| `build/packages.ts` | where the OBT packages and LexPin's are, and how a build names its inputs |

A build reads the OBT packages and LexPin's by their source, never a `dist/`, and names each input the same in every
checkout: a package's file by the package's name and its path there, with its bytes; any other installed package by
name and version. It refuses an input outside the OBT tree. A bundle's first line names the sha256 of its inputs.

## Data

The files in `src/data/` are byte-equal copies of the specification's own files: the receipt's schema, the Portugal
annex and the EN 16931 code lists (`spec/receipt-v0/`); the Business Key's schema (`spec/business-key-v0/`); the
schemas of a deal step, a part note and a parts file, and the EN 16931 units (`spec/signed-terms-v0/`); the Agent
Permit's schema (`spec/agent-permit-v0/`). The specification is the source: change it there, then copy the file here.

## Tests

`npm test` runs the specification's claim vectors (`spec/receipt-v0/vectors.json`) through the check: every valid
vector is accepted, and every broken one is refused for the rule the vector names. It also holds each file of
`src/data/` equal to the specification's.

## Licence

Apache 2.0.
