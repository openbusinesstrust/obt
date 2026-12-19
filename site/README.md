# openbusinesstrust.eu: the landing page and its checker

The Open Business Trust (OBT) landing page, with the receipt checker of OBT Part 3 (the compliance receipt) clause 8.2
in the page. It is served at https://openbusinesstrust.eu, built by the public repository's Pages workflow.

| File | What |
| --- | --- |
| `src/index.template.html` | The page: every section; each word is a `{{t:<key>}}` slot |
| `src/siteWords.ts` | Every word of the page and of the checker's answers |
| `src/checkerFlow.ts` | What the checker does with an input, and how its answer reads |
| `src/page.ts` | The page's script: the paste box, the drop zone, the examples, the result |
| `src/saleData.ts`, `src/saleFlow.ts`, `src/saleWords.ts` | The drawing "One sale, start to end" |
| `src/tryAuditData.json`, `build/make-try-audit-data.mjs` | The example of the Audit tab of "Try a part" |
| `issuers.json` | The OBT issuer list the page checks against (Part 3 clause 10) |
| `implementations.json` | The VAT engine versions tested against the OBT VAT test sets |
| `index.html`, `pt/index.html`, `es/index.html` | BUILT: one file per language |
| `build/obtSite.ts`, `build/build.ts` | The build |
| `obt.md`, `llms.txt`, `robots.txt` | The Markdown twin, the index for agents, and the crawlers' file |
| `build/specSite.ts`, `build/specMarkdown.ts`, `build/pages.ts` | The whole site |
| `build/make-open-points.mjs` | The open points page (`spec/obt-open-points.md`), made from the Parts |
| `build/make-examples-page.mjs`, `build/zipFiles.ts` | The examples page (`spec/obt-examples.md`), its decoded files and the zip of its folder |

Notes on the files:

- `src/siteWords.ts` holds them in English, Portuguese (pt-PT) and Spanish. The build refuses a slot with no word and
  a word no page uses. The editors' tests, outside this repository, hold the three lists to the same keys.
- The checker flow has no DOM, and it is tested in Node.
- The sale files hold the drawing's steps and documents (data), the engine that plays them, and their words in
  Portuguese and Spanish. The English is the key.
- `src/tryAuditData.json` holds two mandate exports of a test business, with test keys only. The script makes them
  with the OBT test kit: `node site/build/make-try-audit-data.mjs`. It needs no install. A new run makes new test
  keys, and the page is then built again.
- `issuers.json` is empty in v0, so every real receipt reads "signed by an unknown issuer" until an issuer is listed.
- `implementations.json` lists each engine version with its company's signed report under `reports/`. The test sets
  are in `packages/obt-vat-conformance`. In v0 the file is empty, so every receipt's engine reads "not tested for this
  version". The first issuer's build checks it into the engine listing that its receipt pages and this page read; then
  the page is rebuilt.
- Each built page has the script, its data and its styles inlined. Open it from disk or serve it as it is. The
  Portuguese and Spanish pages say that the spec is only in English and that they translate its summary.
- The build bundles the page script with the checker and the receipt rules, read as source. It checks the tested
  engine versions from `implementations.json` and hashes the inputs.
- `llms.txt` lists every part's Markdown twin. Under `robots.txt`, every crawler may read everything.
- The whole site is a page and a Markdown twin for each part of the spec. It also holds the spec's machine-readable
  files, the receipt's type metadata at its `vct` address, `llms-full.txt`, `sitemap.xml` and
  `/.well-known/security.txt`. `pages.ts --out <empty folder>` writes it. The public repository's Pages workflow runs
  it on each push and once a month.

The page is built again after any change here, in the checker package, or in the receipt rules, words or view. The
build runs with the receipt rules package's tools (esbuild, ajv):

```bash
cd packages/receipt-rules && npm ci
npx tsx ../../site/build/build.ts
```

The build reads only the files of this repository and the packages the receipt rules package installs. It refuses an
input from anywhere else, and an entry of `implementations.json` that the conformance package does not accept.

Each page names the sha256 of its inputs on its second line, so a stale page can be seen. The editors' tests, outside
this repository, also run the checker flow over the examples. They check the page's own rules too: one script, its
hash in the CSP, no external script, font or style, and no long dash.

## The whole site

| Address | What |
| --- | --- |
| `/`, `/pt/`, `/es/` | The landing page with the checker, in English, Portuguese and Spanish |
| `/spec/` | The spec's start page: every part, its version, the machine-readable files |
| `/tests/`, `/tests/pt` (one per VAT test set) | The VAT test sets of `packages/obt-vat-conformance` |
| `/spec/part-3` (one per part, the glossary and the receipt's rulebook) | The part, with a menu of the parts and of its clauses |
| `/spec/part-3.md` | Its Markdown twin: the part's own text |
| `/spec/receipt-v0/...` | The spec's machine-readable files, as they are |
| `/vct/receipt/v0` | The receipt's type metadata (Part 3, OBT-RCP-5.2-03) |
| `/vct/key/v0` | The Business Key's type metadata (Part 1, OBT-KEY-5.2-02) |
| `/vct/permit/v0` | The Agent Permit's type metadata (Part 2, clause 6.3) |
| `/llms.txt`, `/llms-full.txt` | The index for agents, and the whole spec in one file |
| `/spec/search.json` | The search box's index: each part, clause heading and rule, with its address |
| `/robots.txt`, `/sitemap.xml` | Every crawler may read everything; every page and twin is listed |
| `/.well-known/security.txt` | Where to report a vulnerability (RFC 9116; Part 8, OBT-SEC-8-03) |

Notes on the addresses:

- The landing page has a switch between its languages in the top bar, and `hreflang` links between them. Its Markdown
  twin is `/obt.md` (English).
- A test set page shows every case with its facts, the expected decision, the law it rests on and the law's own words.
  Every case id has an anchor (`/tests/pt#pt-001`). Each page's Markdown twin and the set's JSON
  (`/tests/pt-2026.3.json`) are there too. `build/testsSite.ts` builds these pages, and it refuses a pack member it does
  not show.
- A part page has an anchor on every rule id (`/spec/part-3#OBT-RCP-5.2-03`).
- Each type metadata file is at the address its credential's `vct` names.

The build refuses a part that holds a note for the editors.

Each spec page loads nothing from anywhere: its one style block by its hash and one script by its hash (the search
box). It fetches only this site. Its JSON-LD is schema.org `TechArticle`. On a narrow screen the menu folds into one
"The parts and clauses" button.

The search box in the bar of every spec page reads `/spec/search.json` on first use. That file holds every part, every
clause heading and every rule with its words. A rule id comes first, then a heading, then a rule's words. Every word of
the query must match. Enter opens the first match. Without scripts the box stays hidden and the page reads as it is.

```
openbusinesstrust.eu/spec/part-3
+--------------------------------------------------------------------------+
| Open Business Trust  Checker Spec Tests GitHub For agents [Search: ...]  |
|--------------------------------------------------------------------------|
| The specification         | OBT Part 3: Compliance Receipt               |
| Part 0 · Overview and ... | Version: v0 working draft, 28 November 2026  |
| Part 1 · Business Key     |                                              |
| Part 2 · Agent Permit ... | 5.2 The receipt                              |
|>Part 3 · Compliance Rec.. |  vct, vct#integrity | M | OBT-RCP-5.2-03 |   |
|   1 Scope                 |   vct shall be https://openbusinesstrust.eu/ |
|   5 Data model            |   vct/receipt/v0 ...                         |
|   ...                     |                                              |
| Glossary                  | For agents and programs: this page in        |
| EU rulebook · Compliance  | Markdown · llms.txt · the whole spec in one  |
|                           | file                                         |
+--------------------------------------------------------------------------+
```

## What the page promises, and why it holds

The receipt and the files never leave the browser. The page loads no font, no script and no style from anywhere.
Everything is in the one file, and its Content Security Policy allows only that script (by its hash). The only network
the checker uses is the one OBT-RCP-8-01 allows:

- the issuer's public status list;
- the certification authority's revocation list, when the authority lets a browser read it;
- the receipt itself, when the visitor pastes its address.

An example is never "valid". The examples are sealed under an EXAMPLE authority (`packages/obt-checker/fixtures`, none
real). The page checks them against that authority only when a visitor presses an example, and then says "Valid
example". A pasted receipt is checked against `issuers.json` alone. So a test receipt reads "signed by an unknown
issuer", as OBT-RCP-10-05 asks.

The receipt in words is the receipt page's. The card under the verdict is the receipt rules package's view
(`packages/receipt-rules`, `./view`). An issuer's receipt address shows the same view, so both say the same.

## The screens

The desktop first view has less information, only the essentials, and lots of space. It has no label above a title and
no dots between words. Its four sections are the four parts an agent uses, one sale from start to end (a drawing), the
checker and the test sets.

```
openbusinesstrust.eu
+----------------------------------------------------------------------------+
| Open Business Trust                       Spec  Tests  GitHub    EN PT ES  |
|----------------------------------------------------------------------------|
|                                                                            |
|  Open proof that a business,                                               |
|  its AI agent and its invoice                                              |
|  are what they claim.                                                      |
|                                                                            |
|  An open specification, built on the EU wallet standards.                  |
|  Free to use, free to check.                                               |
|                                                                            |
|  [ Read the spec ]  [ Check a receipt ]                                    |
|                                                                            |
|                                                                            |
|  ---------------  ---------------  ------------------  ---------------     |
|  Business Key     Agent Permit     Compliance Receipt  Present             |
|  Who the          How its AI       The VAT decision    How its key is      |
|  business is,     agent acts for   on an invoice, and  shown inside a      |
|  with proof.      it, with its     the law behind it.  call.               |
|                   limits private.                                          |
|  v0 draft         v0 draft         v0 draft            v0 minimum          |
|  (each column links to its part: /spec/part-1 to /spec/part-4)             |
|                                                                            |
|  Check a receipt                                                           |
|  See whether a receipt is sealed by a listed issuer, unchanged, and still  |
|  in force.                                                                 |
|  +----------------------------------------------------------------------+  |
|  | (lock) It runs in your browser. The receipt and your files stay here.|  |
|  | Paste a receipt (it starts with eyJ) or its address (https://...)    |  |
|  | Or drop the receipt here ...                        [ Choose files ] |  |
|  | Try: (A valid receipt) (A cancelled invoice) (A changed receipt)     |  |
|  |      (A forged seal)                                    [ Check -> ] |  |
|  +----------------------------------------------------------------------+  |
|                                                                            |
|  Tested in the open                                                        |
|  Public test sets for VAT engines. Each case cites the law it comes from.  |
|  See the test sets ->                                                      |
|                                                                            |
|  Free to use. Text CC BY 4.0, code Apache 2.0. For agents: obt.md llms.txt |
|  Started by Tytle.                                                         |
|  OBT is not an EU initiative, and no EU body endorses it.                  |
+----------------------------------------------------------------------------+
```

A tested engine shows under "Tested in the open" once `implementations.json` lists one. With none, nothing shows there
(the test sets' page says so).

The roadmap, the standards, who runs it, the code sample and how it is run are not on the page. They are in the
Markdown twin (`obt.md`) and in the spec (Part 0, Part 9).

Below are the answers as built (screenshots of 28 Nov 2026). The card under a sealed answer is the receipt's own page
view.

```
"A valid receipt"                          "A changed receipt"
+----------------------------------+       +----------------------------------+
| ✓ Valid example                  |       | ✗ Not valid                      |
|   Checked against the example    |       |   The seal does not match.       |
|   authority, as of 14 Jan 2027,  |       |   Someone changed this receipt   |
|   11:30 GMT. A real receipt is   |       |   after it was sealed. Ask the   |
|   checked against the OBT issuer |       |   seller for a new one.          |
|   list.                          |       |----------------------------------|
|----------------------------------|       | > How we checked (the steps of   |
| Sealed by  Example Issuer, Lda.  |       |   Part 3, clause 8.2)            |
|            (not real) ·          |       +----------------------------------+
|            VATPT-000000000       |
| Chain      to the example        |       "A forged seal"
|            authority (not real) ✓|       +----------------------------------+
| Time       14 Jan 2027, 11:00    |       | ✗ Not valid                      |
| stamp      GMT, by OBT Example   |       |   Its certificate chain is not   |
|            Time-Stamp Authority  |       |   allowed: a certificate in x5c  |
|            (not real) ✓ (the     |       |   that signs another is not a CA.|
|            chain is checked at   |       +----------------------------------+
|            that time)            |
| Status     Valid, list of 14 Jan |       "A cancelled invoice"
|            2027, 11:10 GMT ✓     |       +----------------------------------+
| Your       not given: drop the   |
| document   invoice to compare    |
|----------------------------------|
| (shield) VAT compliance receipt  |       | ! Cancelled                      |
|          Valid                   |       |   The document was cancelled. Do |
| Document  Invoice FT 2027/118    |       |   not rely on this receipt.      |
|           Net €1,000.00 VAT €0.00|       | ... the facts and the card, with |
|           Total €1,000.00        |       |     the badge "Cancelled"        |
| Seller    Portugal · tax number  |       +----------------------------------+
|           hidden                 |
| Buyer     Germany · a business   |       A receipt pasted from a real issuer,
| VAT       Reverse charge · All   |       while the issuer list is empty
| decision  lines; The buyer owes  |       +----------------------------------+
|           the VAT; > Law         |       | ? Signed by an unknown issuer    |
| Tax       Communicated to the    |       |   The seal checks out, but its   |
| authority Portuguese Tax         |       |   issuer is not on the OBT       |
|           Authority (AT)         |       |   issuer list. Do not rely on it |
|----------------------------------|       |   as an OBT receipt.             |
| > How we checked (the steps...) |       | > What it says (from an unknown  |
| > The disclosed details (JSON)   |       |   issuer)                        |
+----------------------------------+       +----------------------------------+
```

Times are in the visitor's own time zone, with its name.

On a phone (about 400 px) the page is one column. The buttons and the example chips wrap, and the facts list stacks its
labels above their values.
