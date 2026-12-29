# Open Business Trust (OBT)

Open proof that a business, its AI agent and its invoice are what they claim.

OBT adds three credentials to the EU's digital identity tools:

- a Business Key: who this business is;
- an Agent Permit: what an outside AI agent may do for that business, and until when;
- a Compliance Receipt: how the VAT of a sale was decided, sealed by its issuer.

Each fact has its date and its source. OBT gives no ratings. Anyone can check a credential for free, and the check never
asks its issuer about it.

**Status:** version 0, a public working draft, open for comment. Any part can still change.
**Editor:** LJ, Tytle.

**New here?** [Check a receipt in ten minutes](START.md). The same page says which package is for what.

## What is here

| Folder | Package | What |
| --- | --- | --- |
| `spec/` | | The specification and its data |
| `packages/obt-checker` | `@openbusinesstrust/checker` | The checker, for browsers and Node |
| `packages/receipt-rules` | `@openbusinesstrust/receipt-rules` | The rules to run before you sign |
| `packages/obt-vat-conformance` | `@openbusinesstrust/vat-conformance` | Test sets for a VAT engine |
| `packages/obt-issuer-test` | `@openbusinesstrust/issuer-test` | The test an issuer passes to be listed |
| `packages/obt-test-kit` | `@openbusinesstrust/test-kit` | A test world on your own machine |
| `packages/obt-spec-data` | `@openbusinesstrust/spec-data` | The schemas and the test vectors |
| `site/` | | The sources and the build of openbusinesstrust.eu |

The six packages will be published to npm from one version tag, so one version of each belongs to one commit. None
is on npm yet: until the first version is out, `npm install` of them fails.

## The specification

`spec/` holds Parts 0 to 12. Two of them are less complete than the rest: Part 4 is a working minimum, and Part 12 is an
outline. The folder also has the glossary, the receipt's rulebook, the open points and an examples page.

The data folders hold the JSON Schemas, the examples and the test cases:

- `receipt-v0/`: the receipt, with the data of each country annex and the EN 16931 code lists
- `business-key-v0/`: the Business Key
- `agent-permit-v0/`: the Agent Permit, and an example mandate with its cases
- `signed-terms-v0/`: the deal steps, the part note and the parts file, with eight example deals
- `present-v0/`: one example call over HTTP, MCP and A2A
- `examples-v0/`: one made-up sale, with a signed file for each step and the checker's answer

The legal references of Part 10 use LexPin, a standard of its own: `github.com/lexpin-standard/lexpin`. The receipt
rules depend on its package.

## The packages

Each folder has a README with its install and a first use.

- **The checker** checks receipts, Business Keys, Agent Permits and deal steps. It also checks a passkey approval, the
  parts of a delivery, and an upload to the OBT host.
- **The receipt rules** are what an issuer or a signer runs before it signs.
- **The VAT test sets** ask a VAT engine for its answer to each case, and report which cases pass.
- **The issuer test** gives sales as EN 16931 instances, and says what the receipt of each one holds.
- **The test kit** makes a business with its Business Key and an agent with its Agent Permit. You hold their private
  keys. The kit is not an issuer: no checker trusts it unless you give that checker the kit's own options.
- **The specification's data** is the schemas, the cases and the signed test vectors, with no code.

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
(cd packages/receipt-rules && npm run bundle -- --check)                    # the checker's rules bundle is up to date
node .github/try-packed.mjs                                                # each packed package works in an empty project, and START.md is true
(cd packages/receipt-rules && npx tsx ../../site/build/build.ts --check)    # the landing page is up to date
node spec/receipt-v0/make-vectors.mjs --check                              # the claim vectors are up to date
node spec/business-key-v0/make-vectors.mjs --check                         # the Business Key's claim vectors are up to date
node spec/signed-terms-v0/make-examples.mjs --check                       # the deal step examples are up to date; the permit example is valid
node spec/agent-permit-v0/check-example-mandate.mjs                        # the example mandate gives each case its answer
node spec/agent-permit-v0/mandate-profile.mjs --check                      # the mandate's profile document and context are up to date
node spec/agent-permit-v0/type-metadata.mjs --check                        # the permit's type metadata is up to date
node spec/present-v0/make-example.mjs --check                              # the Present example is up to date
node site/build/make-open-points.mjs --check                               # the open points page is up to date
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
