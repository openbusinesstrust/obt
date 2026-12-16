# @openbusinesstrust/spec-data

The data of the Open Business Trust (OBT) specification: its JSON Schemas and its test vectors. No code. Use it to
build or test a checker, an issuer or a receiver in any language.

This is a draft of version 0 of the standard. A file can change until version 0 is final.

## Everything here is TEST material

Every certificate, key, status list, issuer list, Business Key and receipt in this package is made up. An example
authority that does not exist signed them, with keys that were thrown away. No file names a real business, a real
issuer or a real authority.

Never trust one of these files outside a test. Never put the example authority's certificate in a list of trusted
authorities of a running system.

## What is in the package

Each file sits at the path it has in the standard's public repository. So a file that names another one, by that
path or as a file beside it, finds it in the package.

| Folder or file | What it holds |
| --- | --- |
| `spec/` | Each JSON Schema, in the folder of its part, and the claim cases |
| `packages/obt-checker/fixtures/` | The reference checker's test vectors and the files they name |
| `index.json` | Each file with its path, kind, size in bytes and SHA-256 |

`spec/` holds the schemas of the Business Key, the Agent Permit and the mandate, and the Compliance Receipt and its
country annex. It also holds those of the deal step and the part note. The claim cases of a Business Key and of a
Compliance Receipt (`vectors.json`, `cases-expected.json`) sit beside their schema.

`packages/obt-checker/fixtures/` holds:

- each test vector file of the reference checker (`*-vectors.json` and `vectors.json`);
- each file that a vector file names by its name (a key, a receipt, a certificate, a list);
- each file and folder of the checker's test data that Part 6 of the specification names (`xml/`, `odrl/`, `gobl/`,
  the files of one real call).

The kind of a file in `index.json` is `schema`, `vectors` or `fixture`.

Part 6 of the specification ("Checking and tests") says what each vector set is for, and what conformance means. A
vector file says what a checker gets and what it answers, and one of its first members says how to read it:
`$comment`, `description` or `about`.

## Get it

```
npm install @openbusinesstrust/spec-data
```

Or get the archive with no install: `npm pack @openbusinesstrust/spec-data`.

Read `index.json` first, and check each file that you use against its SHA-256.

In code, find a file by its path in the package. The package has no code of its own. Its entries are its files:
`./index.json`, `./spec/*`, `./packages/obt-checker/fixtures/*` and `./package.json`. In an ES module:

```js
import fs from 'node:fs';

const index = JSON.parse(fs.readFileSync(new URL(import.meta.resolve('@openbusinesstrust/spec-data/index.json')), 'utf8'));
const file = (p) => fs.readFileSync(new URL(import.meta.resolve(`@openbusinesstrust/spec-data/${p}`))); // p: a path of index.json
```

## Where it comes from

The files are copies from the standard's public repository: the schemas and the claim cases from `spec/`, the vectors
from `packages/obt-checker/fixtures/`. `build.mjs` makes the copies when the package is packed, and a test holds each
copy to its source.

The list of files follows Part 6. A data file that Part 6 names and the build does not find stops the build.

npm shows the commit that a version was made from. The package has the version of the reference checker
(`@openbusinesstrust/checker`) and of the test kit (`@openbusinesstrust/test-kit`), and the three come from one
commit.

## Licence

Apache 2.0. The text of the specification is CC BY 4.0.
