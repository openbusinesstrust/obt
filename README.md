# Open Business Trust (OBT)

Open proof that a business, its AI agent and its invoice are what they claim.

OBT adds three credentials to the EU's digital identity tools:

- a Business Key: who this business is;
- an Agent Permit: what an agent outside the business's software may do for it, with no amount;
- a Compliance Receipt: the tax decision on a sale, sealed by its issuer.

OBT states facts with their date and their source, never a rating. Anyone can check an OBT credential for free, and
the issuer is never asked about the credential being checked.

**Status:** v0, a public working draft, open for comment. Nothing here is a published standard yet, and any part can still change.
**Editor:** LJ, Tytle.

**New here?** [START.md](START.md) checks a receipt in ten minutes, and says which package is for what.

## What is here

| Folder | Package | What |
| --- | --- | --- |
| `spec/` | | The specification and its data |
| `packages/obt-checker` | `@openbusinesstrust/checker` | The checker, for browsers and Node |
| `packages/receipt-rules` | `@openbusinesstrust/receipt-rules` | The data rules, and the receipt in words |
| `packages/obt-vat-conformance` | `@openbusinesstrust/vat-conformance` | VAT test sets for a VAT engine, and their runner |
| `packages/obt-issuer-test` | `@openbusinesstrust/issuer-test` | The issuer test's set of sales |
| `packages/obt-test-kit` | `@openbusinesstrust/test-kit` | A test world on your own machine |
| `packages/obt-spec-data` | `@openbusinesstrust/spec-data` | The specification's data as one package |
| `site/` | | The site openbusinesstrust.eu |

The six packages will be published to npm from one version tag, so one version of each belongs to one commit. None
is on npm yet: until the first version is out, `npm install` of them fails.

`spec/` holds Part 0 (overview and principles) to Part 12 (track record, an outline), the glossary, the receipt's
rulebook, the open points (`obt-open-points.md`) and the examples page (`obt-examples.md`). Part 4 is a working
minimum. Its data folders:

- `receipt-v0/` (the receipt): the JSON Schema, the type metadata, each country annex's data, the EN 16931 code lists
  and the claim vectors.
- `business-key-v0/` (the Business Key): the JSON Schema, the type metadata and the claim vectors.
- `agent-permit-v0/` (the Agent Permit): the JSON Schema, the type metadata, an example, and an example mandate with
  its cases and the script that answers them.
- `signed-terms-v0/` (the deal steps): the JSON Schemas of a deal step, a part note and a parts file, the eight example
  deals and the script that makes and checks them.
- `present-v0/` (Present): one example call over HTTP, MCP and A2A, and the script that makes it.
- `examples-v0/` (the examples page): one made-up sale with a signed file for each step, its decoded twin and the
  reference checker's answer.

`packages/obt-checker` holds the checker of receipts (Part 3 clause 8.2) and of Business Keys (Part 1), for browsers
and Node, with their signed test vectors. It also holds these checks, each with its signed vectors:

- a person's passkey approval of a deal step (Part 2 clause 12);
- a deal step (Part 11 clause 9);
- the parts of a delivery (Part 11 clause 9.1);
- an Agent Permit (Part 2 clause 8.3).

The checker package also holds the OBT host's upload check.

`packages/receipt-rules` holds the data rules of the receipt, of the Business Key, of a deal step, of a part note and
of an Agent Permit. An issuer or a signer runs them before it signs.

Each sale in `packages/obt-issuer-test` (Part 6 clause 7.5) comes with an EN 16931 instance and what its receipt holds.
The package also holds the reader of a set.

The test world of `packages/obt-test-kit` (Part 6 clause 6.11) holds a made-up business's Business Key, whose holder
key you hold. It also holds a test agent with an Agent Permit. Use the test world to try a checker, a receiver or an
agent. It is not an issuer: no checker trusts it unless you give it the world's options.

`packages/obt-spec-data` holds the specification's schemas, type metadata, cases and test vectors, and the checker's
signed test vectors.

`site/` holds the landing page with the checker in it (its sources, its build, the built page). It also holds the
build of the whole site, with a page and a Markdown twin for each part of the specification.

The legal references (Part 10) use LexPin, a standard of its own: `github.com/lexpin-standard/lexpin`. The receipt
rules depend on its package.

## Run the tests

The tests need Node.js 22 or later. The npm packages need Node.js 20.19 or later.

```bash
(cd packages/receipt-rules && npm ci)                                       # the checker's tests read its sources
(cd packages/obt-checker && npm ci --ignore-scripts && npm test)
(cd packages/obt-vat-conformance && npm ci && npm test)
(cd packages/obt-issuer-test && npm ci && npm test)
(cd packages/obt-test-kit && npm ci && npm test)                            # after the checker's install: the kit uses it
(cd packages/obt-spec-data && npm test)                                     # the data package holds every file it names
(cd packages/receipt-rules && npm ci && npm run build && npm test)
(cd packages/receipt-rules && npm run bundle -- --check)                    # the checker's rules bundle is today's
node .github/try-packed.mjs                                                # each packed package works in an empty project, and START.md is true
(cd packages/receipt-rules && npx tsx ../../site/build/build.ts --check)    # the landing page is today's
node spec/receipt-v0/make-vectors.mjs --check                              # the claim vectors are today's
node spec/business-key-v0/make-vectors.mjs --check                         # the Business Key's claim vectors are today's
node spec/signed-terms-v0/make-examples.mjs --check                       # the deal step examples are today's; the permit example is valid
node spec/agent-permit-v0/check-example-mandate.mjs                        # the example mandate gives each case its answer
node spec/agent-permit-v0/mandate-profile.mjs --check                      # the mandate's profile document and context are today's
node spec/agent-permit-v0/type-metadata.mjs --check                        # the permit's type metadata is today's
node spec/present-v0/make-example.mjs --check                              # the Present example is today's
node site/build/make-open-points.mjs --check                               # the open points page is today's
node site/build/make-examples-page.mjs --check                             # the examples page and its decoded files are what the signed files give
(cd packages/receipt-rules && npx tsx ../../site/build/pages.ts --out /tmp/obt-site)   # the whole site builds
```

## The site

https://openbusinesstrust.eu is built from this repository. GitHub Pages publishes it on each push to `main`
(`.github/workflows/pages.yml`).

Each part of the spec has a Markdown twin: add `.md` to its address. The landing page's twin is `/obt.md`. The files
`llms.txt`, `llms-full.txt`, `robots.txt` and `sitemap.xml` are for agents and crawlers. The type metadata of the
receipt, the Business Key and the Agent Permit is at the address each `vct` names.

## Licences

- The text of the specification: CC BY 4.0 (`LICENSE-CC-BY-4.0`).
- The code, the schemas, the test vectors and the test sets: Apache 2.0 (`LICENSE`).
- The two fonts of the site, by the Geist project: SIL Open Font License 1.1 (`site/fonts/OFL.txt`).

Part 9 (governance) says how the work is decided, and gives the royalty-free promise of every contributor.
`CONTRIBUTING.md` is its short form. Report a vulnerability in private: `SECURITY.md`.
