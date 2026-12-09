# Open Business Trust (OBT)

Open proof that a business, its AI agent and its invoice are what they claim. OBT adds three credentials to the EU's
digital identity tools: a **Business Key** (who this business is), an **Agent Permit** (what an agent outside
the business's software may do for it, with no amount) and a **Compliance Receipt** (the tax decision on a sale, sealed by its issuer). It states facts with their date
and their source, never a rating. Anyone can check an OBT credential for free, and the issuer is never asked about the credential being checked.

**Status:** v0, a public working draft, open for comment. Nothing here is a published standard yet, and any part can still change.
**Editor:** LJ, Tytle.

## What is here

| Folder | What |
| --- | --- |
| `spec/` | The specification: Part 0 (overview and principles) to Part 12 (track record, an outline; Part 4 is a working minimum), the glossary, the receipt's rulebook, the receipt's data (`receipt-v0/`: the JSON Schema, the type metadata, the Portugal annex, the EN 16931 code lists, the claim vectors), the Business Key's (`business-key-v0/`: the JSON Schema, the type metadata, the claim vectors), the Agent Permit's (`agent-permit-v0/`: the JSON Schema, the type metadata, an example, and an example mandate with its cases and the script that answers them), the deal steps' (`signed-terms-v0/`: the JSON Schemas of a deal step, a part note and a parts file, the eight example deals and the script that makes and checks them) and Present's (`present-v0/`: one example call over HTTP, MCP and A2A, and the script that makes it) |
| `packages/obt-checker` | `@openbusinesstrust/checker`: the checker of receipts (Part 3 clause 8.2) and of Business Keys (Part 1), for browsers and Node, with their signed test vectors, the check of a person's passkey approval of a deal step (Part 2 clause 12), the check of a deal step (Part 11 clause 9), of the parts of a delivery (Part 11 clause 9.1) and of an Agent Permit (Part 2 clause 8.3), each with its signed vectors, and the OBT host's upload check |
| `packages/receipt-rules` | `@openbusinesstrust/receipt-rules`: the data rules of the receipt, of the Business Key, of a deal step, of a part note and of an Agent Permit (what an issuer or a signer runs before it signs) and the receipt in words |
| `packages/obt-vat-conformance` | `@openbusinesstrust/vat-conformance`: the VAT test sets for a VAT engine, and their runner |
| `packages/obt-issuer-test` | `@openbusinesstrust/issuer-test`: the issuer test's set of sales (Part 6 clause 7.5), each with an EN 16931 instance and what its receipt holds, and the reader of a set |
| `packages/obt-test-kit` | `@openbusinesstrust/test-kit`: a test world on your own machine (Part 6 clause 6.11): a made-up business's Business Key whose holder key you hold, and a test agent with an Agent Permit, for trying a checker, a receiver or an agent. Not an issuer: no checker trusts it unless you give it the world's options |
| `site/` | The site openbusinesstrust.eu: the landing page with the checker in it (its sources, its build, the built page) and the build of the whole site, with a page and a Markdown twin for each part of the specification |

The legal references (Part 10) use LexPin, a standard of its own: `github.com/lexpin-standard/lexpin`. The receipt
rules depend on its package.

## Run the tests

Node.js 22 or later.

```bash
(cd packages/receipt-rules && npm ci)                                       # the checker's tests read its sources
(cd packages/obt-checker && npm ci --ignore-scripts && npm test)
(cd packages/obt-vat-conformance && npm ci && npm test)
(cd packages/obt-issuer-test && npm ci && npm test)
(cd packages/obt-test-kit && npm ci && npm test)                            # after the checker's install: the kit uses it
(cd packages/receipt-rules && npm ci && npm run build && npm test)
(cd packages/receipt-rules && npm run bundle -- --check)                    # the checker's rules bundle is today's
(cd packages/receipt-rules && npx tsx ../../site/build/build.ts --check)    # the landing page is today's
node spec/receipt-v0/make-vectors.mjs --check                              # the claim vectors are today's
node spec/business-key-v0/make-vectors.mjs --check                         # the Business Key's claim vectors are today's
node spec/signed-terms-v0/make-examples.mjs --check                       # the deal step examples are today's; the permit example is valid
node spec/agent-permit-v0/check-example-mandate.mjs                        # the example mandate gives each case its answer
node spec/agent-permit-v0/mandate-profile.mjs --check                      # the mandate's profile document and context are today's
node spec/agent-permit-v0/type-metadata.mjs --check                        # the permit's type metadata is today's
node spec/present-v0/make-example.mjs --check                              # the Present example is today's
(cd packages/receipt-rules && npx tsx ../../site/build/pages.ts --out /tmp/obt-site)   # the whole site builds
```

## The site

https://openbusinesstrust.eu is built from this repository and published by GitHub Pages (`.github/workflows/pages.yml`)
on each push to `main`. Each part of the spec has a Markdown twin (add `.md` to its address), the landing page `/obt.md`; `llms.txt`, `llms-full.txt`,
`robots.txt` and `sitemap.xml` are for agents and crawlers; the type metadata of the receipt, the Business Key and the Agent Permit is at the address each `vct`
names.

## Licences

- The text of the specification: CC BY 4.0 (`LICENSE-CC-BY-4.0`).
- The code, the schemas, the test vectors and the test sets: Apache 2.0 (`LICENSE`).

Part 9 (governance) says how the work is decided, and gives the royalty-free promise of every contributor.
`CONTRIBUTING.md` is its short form. Report a vulnerability in private: `SECURITY.md`.
