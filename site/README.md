# openbusinesstrust.eu: the landing page and its checker

The Open Business Trust (OBT) landing page, with the receipt checker of OBT Part 3 (the compliance receipt) clause 8.2
in the page. It is served at https://openbusinesstrust.eu, built by the public repository's Pages workflow.

| File | What |
| --- | --- |
| `src/index.template.html` | The page: every section; each word is a `{{t:<key>}}` slot |
| `src/pageWords.ts` | Every word of the page |
| `src/siteWords.ts` | Every word of the page's script: the checker's answers and the header's lock |
| `src/checkerFlow.ts` | What the checker does with an input, and how its answer reads |
| `src/page.ts` | The page's script: the paste box, the drop zone, the examples, the result |
| `src/readerPlace.ts` | A reader who reloads or comes back is where they were, whatever length the scripts give the page |
| `src/lockFlow.ts` | The lock in the header: three real checks and how they show |
| `src/lockLight.ts` | The light behind the lock: one small shader |
| `src/stepsView.ts` | The list of checks in every answer, with its folds |
| `src/saleData.ts`, `src/saleFlow.ts`, `src/saleWords.ts` | The drawing "One sale, start to end"; each page carries its words in its own language only |
| `src/try*Flow.ts`, `src/try*Words.ts` | The tabs of "Try a part", each with its words |
| `src/tryShared.ts` | What the tabs share: signing, the check of an example key, the card of an answer |
| `src/tryAuditData.json`, `build/make-try-audit-data.mjs` | The example of the Audit tab of "Try a part" |
| `issuers.json` | The OBT issuer list the page checks against (Part 3 clause 10) |
| `implementations.json` | The VAT engine versions tested against the OBT VAT test sets |
| `index.html`, `pt/index.html`, `es/index.html` | BUILT: one file per language |
| `build/obtSite.ts`, `build/build.ts` | The build |
| `build/tree.ts` | Where the site stands in its tree, and how it loads a package's file |
| `build/design.ts` | THE ONE DESIGN: the colours, the letters, the logo, the top bar, the buttons |
| `build/art.ts` | The logo and the three rings, drawn from their formulas |
| `fonts/` | The two fonts, and their licence (SIL Open Font License 1.1) |
| `obt.md`, `llms.txt`, `robots.txt` | The Markdown twin, the index for agents, and the crawlers' file |
| `build/specSite.ts`, `build/specMarkdown.ts`, `build/pages.ts` | The whole site |
| `build/countries.ts` | THE ONE COUNTRY LIST: a new country is one entry in it |
| `build/countriesPage.ts` | The Countries page, and the links on each annex's page |
| `build/packs.ts`, `build/testsSite.ts` | The VAT test sets, read, and their pages |
| `build/make-open-points.mjs` | The open points page (`spec/obt-open-points.md`), made from the Parts |
| `build/make-examples-page.mjs`, `build/zipFiles.ts` | The examples page (`spec/obt-examples.md`), its decoded files and the zip of its folder |

Notes on the files:

- The two word files hold them in English, Portuguese (pt-PT) and Spanish. The build refuses a slot with no word and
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
- `llms.txt`, `obt.md` and the words of the landing page name no country by hand. `{countries}`, `{countries:annexes}`,
  `{countries:data}` and `{tests}` are places that the build fills.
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
hash in the CSP, no external script, font or style, and no long dash. They hold the design too: no page source writes a
colour or a font of its own, and each text can be read on its ground.

## The whole site

| Address | What |
| --- | --- |
| `/`, `/pt/`, `/es/` | The landing page with the checker, in English, Portuguese and Spanish |
| `/spec/` | The spec's start page: every part, its version, the machine-readable files |
| `/tests/`, `/tests/pt` (one per VAT test set) | The VAT test sets of `packages/obt-vat-conformance` |
| `/spec/countries` | Every country with an annex: its annex, its data file, its example and its VAT test set |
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

### A new country

Add its annex (`spec/obt-part7-<cc>-annex.md`), its data file (`spec/receipt-v0/<cc>-annex-v0.json`) and its VAT test set
(a pack named `<cc>`). Then add ONE entry to `build/countries.ts`: its code, its name in three languages, and what its
annex holds. The site then shows it everywhere: its page, the Countries page, the test sets, the sentences that name the
countries, the search, the sitemap and `llms.txt`. The build stops, and says what is missing, when an entry has not all
its files or an annex has no entry. Build the landing page again after it (`build/build.ts`).

Each spec page loads nothing from anywhere else: its one style block by its hash and one script by its hash (the search
box). It fetches only this site. Its JSON-LD is schema.org `TechArticle`. On a narrow screen the menu folds into one
"The parts and clauses" button.

The search box in the bar of every spec page reads `/spec/search.json` on first use. That file holds every part, every
clause heading and every rule with its words. A rule id comes first, then a heading, then a rule's words. Every word of
the query must match. Enter opens the first match. Without scripts the box stays hidden and the page reads as it is.

```
openbusinesstrust.eu/spec/part-3
+--------------------------------------------------------------------------------+
| (rings) Open Business Trust     Spec  Countries  Tests  GitHub  [ Search ... ]  |  black
|--------------------------------------------------------------------------------|
| The specification         | OBT Part 3: Compliance Receipt                     |
|                           | [ Print or save as PDF ]                           |
| The parts an agent uses   | +------------------------------------------------+ |
| 1   Business Key          | | In short ...                                   | |
| 2   Agent Permit          | +------------------------------------------------+ |
|[3   Compliance Receipt  ] |        VAT decided by        seals                 |
|     1 Scope               | [Invoice] ---------> [Issuer] ------> [Receipt] ... |
|     5 Data model ...      |                                                    |
| 4   Present (minimum)     | Terms used on this page (46)                       |
|                           |                                                    |
| The rules they share      | 5.2 The receipt                                    |
| 0   Overview ...          |   vct, vct#integrity | M | OBT-RCP-5.2-03          |
|                           |                                                    |
| Look things up            | For agents and programs:  this page in Markdown    |
| Countries, Glossary ...   |   llms.txt   the whole spec in one file            |
+--------------------------------------------------------------------------------+
```

On a phone the drawing's boxes stand one under the other, at full size, and the menu folds into "The parts".

## What the page promises, and why it holds

The receipt and the files never leave the browser. The page loads no script and no style: they are in the one file, and
its Content Security Policy allows only that script (by its hash). The two fonts come from this site (`/fonts/`), and
the policy allows no other place; a page opened from disk shows the system's letters. The only other network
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

One design holds for every page (`build/design.ts`): near-black and near-white. A colour always means an answer: green for
yes, coral for no, yellow for "do not rely on it". The bar, the header, the countries and the foot of the page are
black; every long text is black on white. Titles are in Geist Mono, text in Geist, both thin. No label stands above a
title, and no dots stand between words.

The header is a lock with three rings, one for each answer. Each ring has one gate. A gate opens only when the real check
of the example says yes; the money then goes to the middle, turns into a green circle that says "Paid", and a green
light comes up behind the lock. A visitor can break one thing and see which gate stays shut, and why. A "no" tears the picture for a
short moment. The light is one small shader (`src/lockLight.ts`). A browser that cannot draw it shows a plain light. A short intro
(rings and words that fly in) plays once, when the page opens: a press, a key or a scroll ends it. It does not play for
a visitor who asked for less motion, or who follows a link to a place on the page.

```
openbusinesstrust.eu
+----------------------------------------------------------------------------------+
| (rings) Open Business Trust       Spec  Countries  Tests  GitHub   EN PT ES      |  black
|                                                                                  |
|  Before an AI agent                                    . - ~ ~ ~ - .             |
|  pays, it needs                                    .  ~  . - ~ - .  ~  .         |
|  three answers.                                   ~   .  ~  . - .  ~ .   ~       |
|                                                   ======  ====  === .-------.    |
|  Example: an agent pays invoice FT 2027/118                         |€1,000 |    |  green
|  ------------------------------------------                         | Paid  |    |
|  ✓  Who is this business?       [Break it]        ======  ====  === '-------'    |
|  ✓  May this agent act for it?  [Break it]        ~   .  ~  . - .  ~ .   ~       |
|  ✓  Is the VAT right?           [Break it]          .  ~  . - ~ - .  ~  .        |
|                                                        ' - ~ ~ ~ - '             |
|  [ Read the spec ] [ Check a receipt ]                                           |
|----------------------------------------------------------------------------------|
|  One proof for each answer                                                       |
|  (ring 8)            (ring 5)             (ring 3)                               |
|  Business Key        Agent Permit         Compliance Receipt                     |
|  Who the business    How its AI agent     The VAT decision on an invoice, and    |
|  is, with proof.     acts for it ...      the law behind it.                     |
|  Present  How its key is shown inside a call.                                    |
|  (each links to its part: /spec/part-1 to /spec/part-4)                          |
|----------------------------------------------------------------------------------|
|  One sale, start to end   (four situations)   (three outcomes)                   |  light
|  The procurer orders ...     what happens in this step         See its file      |
|  [Seller]                                                      [Buyer]           |
|     :                    - - Public sources - -                   :              |
|  [Seller's software] ===[Registers] [OBT lists]=== [Buyer's software]            |
|  (>) Key  Mandate  Order  Accept  Invoice  Receipt ... Later             Skip    |
|----------------------------------------------------------------------------------|
|  Try a part            six tabs: make an example, break it, see the check        |
|  Check a receipt       the checker, on a warm grey                               |
|----------------------------------------------------------------------------------|
|  Portugal               One spec, country by country                             |  black
|  Spain                  The rules name no country. Each country has its own ...  |
|  Germany                [ See the countries ] [ See the test sets ]              |
|  France                                                                          |
|----------------------------------------------------------------------------------|
|  Questions              What OBT is not, and seven answers, each folded          |
|----------------------------------------------------------------------------------|
|  Free to use. Text CC BY 4.0 ...   For agents: obt.md llms.txt   Play the intro  |  black
+----------------------------------------------------------------------------------+

After "Break it" in the third row:
|  ✗  Is the VAT right?           [ Fix it ]        the third ring turns away, in coral
|     The receipt says €1,000.                      the block of money says €9,000
```

"One sale" starts with the fixed price, the simplest flow. It stays on the screen while the page scrolls past it, and the scroll moves its time: down goes on, up goes back.
The bar, a step, a dot and the play button go to the same moments. It stays only where all of it fits (a window of about
1000 by 640 or more, and a tall tablet). On a phone, and for a visitor who asked for less motion, it is a drawing in the
page, as before. A visitor can ask for less motion during the visit too: then play stops and the drawing stands in the page.

An answer's list of checks (`src/stepsView.ts`) shows the first check, each one that failed or was not made, and the last. The
others are folded into one line, "⋮ 9 more checks passed". A press opens it. `signOf` there is the one rule for the sign of a check.

A tested engine shows under "One spec, country by country" once `implementations.json` lists one. With none, nothing shows there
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
|            (not real),           |       +----------------------------------+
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
