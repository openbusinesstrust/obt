# @openbusinesstrust/spec-data

The JSON Schemas and the test vectors of the Open Business Trust (OBT) specification. Use them to build or test a
checker, an issuer or a receiver in any language. The package holds data only, no code.

```sh
npm install @openbusinesstrust/spec-data
```

This is a draft of version 0 of the standard. A file can change until version 0 is final.

## Everything here is TEST material

Every certificate, key, status list, issuer list, Business Key and receipt in this package is made up. An example
authority that does not exist signed them, with keys that were thrown away. No file names a real business, a real
issuer or a real authority.

Never trust one of these files outside a test. Never put the example authority's certificate in a list of trusted
authorities of a running system.

## What is in the package

Each file has the same path as in the standard's public repository. When a file names another one, that path works in the
package too.

| Folder or file | What it holds |
| --- | --- |
| `spec/` | The JSON Schemas and the claim cases |
| `packages/obt-checker/fixtures/` | The checker's test vectors and their files |
| `index.json` | Path, kind, size and SHA-256 of each file |

`spec/` holds the schemas of the Business Key, the Agent Permit and the mandate, and the Compliance Receipt and its
country annex. It also holds those of the deal step and the part note. The claim cases of a Business Key and of a
Compliance Receipt (`vectors.json`, `cases-expected.json`) sit beside their schema.

`packages/obt-checker/fixtures/` holds:

- each test vector file of the reference checker (`*-vectors.json` and `vectors.json`);
- the files that those vectors use (a key, a receipt, a certificate, a list);
- each file and folder of the checker's test data that Part 6 of the specification names (`xml/`, `odrl/`, `gobl/`,
  the files of one real call).

The kind of a file in `index.json` is `schema`, `vectors` or `fixture`.

[Part 6 of the specification](https://openbusinesstrust.eu/spec/part-6.md) ("Checking and tests") says what each vector
set is for, and what conformance means. A
vector file says what a checker gets and what it answers. One of its first members says how to read it: `$comment`,
`description` or `about`. This is one vector of `vectors.json`:

```json
{
  "name": "a valid receipt, no time stamp given",
  "receipt": "receipt-valid.sd-jwt",
  "expect": { "verdict": "valid", "complete": false, "steps": { "timestamp": "not_run" } }
}
```

## Use it

Outside a Node project, `npm pack @openbusinesstrust/spec-data` gets the archive with no install.

Read `index.json` first, and check each file that you use against its SHA-256.

In code, find a file by its path in the package. You can read `./index.json`, `./spec/*`, `./packages/obt-checker/fixtures/*`
and `./package.json`. In an ES module:

```js
import fs from 'node:fs';

const index = JSON.parse(fs.readFileSync(new URL(import.meta.resolve('@openbusinesstrust/spec-data/index.json')), 'utf8'));
const file = (p) => fs.readFileSync(new URL(import.meta.resolve(`@openbusinesstrust/spec-data/${p}`))); // p: a path of index.json
```

## Where it comes from

The files are copies from the standard's public repository: the schemas and the claim cases from `spec/`, the vectors
from `packages/obt-checker/fixtures/`. `build.mjs` makes the copies when the package is packed, and a test holds each
copy to its source.

The list of files follows Part 6. The build stops when a data file that Part 6 names is missing.

npm shows the commit that a version was made from. The package has the version of the reference checker
(`@openbusinesstrust/checker`) and of the four other OBT packages, and the six come from one commit.

## Licence

Apache 2.0. The text of the specification is CC BY 4.0.
