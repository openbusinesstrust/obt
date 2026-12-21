# OBT Part 0: Overview and principles

**Version:** v0 working draft, 20 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

**The mark of an open point.** A point of this specification that is still open is marked **[open: kind]**, in the
Part that holds it. The kind is one of four:

| Kind | What it means |
| --- | --- |
| `design` | A question of design is open. A view from outside helps. |
| `waits` | The point waits for a registration, a law or another text. |
| `build` | The text says what comes. There is no question to answer. |
| `country` | The cover of a country, or a point of its national law. |

`obt-open-points.md` lists the open points of every Part. It is made from the text.

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code, schemas, test vectors and packs under Apache 2.0 (Part 9). The
editors' company seeks no patent on what this document describes. Part 9 gives the
royalty-free promise of every contributor (Regulation (EU) No 1025/2012, Annex II).

## Foreword

This document is Part 0 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track record. It follows the skeleton of ETSI
technical reports. Clause 6, the principles, binds every other part.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- Software agents start to buy and sell for businesses. Before an agent relies on a deal, it needs three answers:
  who is this business, may this agent act for it, and is the tax on this sale right?
- The EU already has the tools for such questions (digital identity wallets, attestations of attributes, signed
  status lists), but no agreed answer yet to these three.
- OBT adds what is missing, as profiles of those EU tools: a Business Key, an Agent Permit, a Compliance Receipt, and
  Present, a way to show them in a machine call.
- What a business lets its agent agree stays private. Only signed terms cross (Part 11).
- OBT states facts with their date and source, never a rating.
- Anyone can check an OBT credential for free. The issuer is never asked about the credential being checked.
- The text, the code and the tests are open.

## Introduction

A sale between two agents moves money and creates a tax duty, with no person in the loop when it happens. The
buyer's agent has to decide fast whether the seller is real, whether the agent in front of it may act for that
seller, and whether the invoice it gets treats the VAT right. Today each company answers these questions in its own
way, or not at all.

OBT answers them with credentials a business holds and shows. They are built only from the EU's own wallet
standards, so an EU wallet and an EU checker read them without new code.

## 1 Scope

The present document describes the OBT family: what an agent sale needs under EU law (clause 4), the parts and how
their credentials chain (clause 5), the principles that bind every part (clause 6) and the versions (clause 9). Annex A
follows one sale from end to end. Annex B gives the roles, Annex C related work, and Annex D the names that OBT asks
registries for.

It does not specify a credential: Parts 1 to 4 do.

## 2 References

### 2.1 Normative references

None: clause 6 binds the other parts; it uses no external text normatively.

### 2.2 Informative references

- [i.1] Regulation (EU) No 910/2014 as amended by Regulation (EU) 2024/1183 (eIDAS).
- [i.2] The European Digital Identity Wallet Architecture and Reference Framework (ARF), and the EU technical
  specifications TS1 to TS14 of the wallet.
- [i.3] ETSI TS 119 472-1, -2 and -3: profiles, presentation and issuance of electronic attestations of attributes.
- [i.4] IETF RFC 9901 (SD-JWT), the SD-JWT VC draft, the Token Status List draft; OpenID4VCI 1.0, OpenID4VP 1.0,
  OpenID4VC HAIP 1.0.
- [i.5] Council Directive 2006/112/EC (VAT), Council Implementing Regulation (EU) No 282/2011, Council Directive
  (EU) 2025/516 (VAT in the Digital Age, ViDA).
- [i.6] EN 16931-1:2017+A1:2019, the European standard on electronic invoicing.
- [i.7] Regulation (EU) 2016/679 (GDPR).
- [i.8] The proposal for a European Business Wallet, COM(2025) 838.
- [i.9] IETF RFC 7595: "Guidelines and Registration Procedures for URI Schemes".
- [i.10] IETF RFC 9110: "HTTP Semantics", clauses 16.3.1 and 16.4.1.
- [i.11] IETF RFC 8615: "Well-Known Uniform Resource Identifiers (URIs)".
- [i.12] IETF RFC 7519: "JSON Web Token (JWT)", clause 10.1.
- [i.13] IETF RFC 6838: "Media Type Specifications and Registration Procedures", clauses 3.1 and 3.2.
- [i.14] IETF RFC 7515: "JSON Web Signature (JWS)", clause 4.1.9.

## 3 Definition of terms, symbols and abbreviations

The terms of every part are gathered in the glossary (`obt-glossary.md`). Each part defines the terms it uses, and its definition governs.

## 4 What an agent sale needs in the EU

| Question | What EU law and standards give today | What is missing | OBT part |
| --- | --- | --- | --- |
| Who is the business? | eIDAS wallets and attestations of attributes; a legal person's identification data, keyed by a company register's EUID; the proposed European Business Wallet | A sole trader has no EUID, only a tax number. A business's checked facts (a valid VAT number, a registered activity) have no common form | Part 1, Business Key |
| May this agent act for it? | "Powers and mandates to represent" is an attribute a qualified provider may verify (eIDAS Annex VI). The wallet's e-mandate (TS12) is for payments | No profile lets a business sign its agent's offers and orders with a checked key while its price room stays private. None names what an outside agent may do, and until when | Part 2, Agent Permit; Part 4, Present |
| Is the VAT on this sale right? | The VAT Directive and Reg. 282/2011 decide. EN 16931 carries the result (the VAT category and the VATEX code) | Nothing carries the reason: the rule, its law, the facts checked and the report to the tax authority, sealed by the party that decided | Part 3, Compliance Receipt |
| What did the two businesses agree? | Contract law; e-signature tools sign a whole document between people | No machine-readable signed record of who proposed which terms and which version both accepted, that an invoice can name | Part 11, Signed Terms |
| How does an agent show it? | OpenID4VP serves a wallet and a checker | Agent calls (HTTP, MCP, A2A and others) have no agreed field for a credential, nor a signature over the request that stops a replay | Part 4, Present |
| Whom does a checker trust? | Trusted lists of qualified providers; the formats of lists of trusted entities (ETSI TS 119 602) | No list names the non-qualified issuers of these credentials | Part 5, trust registry |

## 5 The family

### 5.1 The parts

| Part | What it holds | v0 |
| --- | --- | --- |
| 0 | This overview and the principles | Working draft |
| 1 | Business Key: who a business is, and the facts an issuer checked, each with its date and source | Working draft; the reference checker checks keys |
| 2 | Agent Permit: how an agent acts for a business under a private mandate, and what an outside agent shows (whom it acts for, which acts, until when; no amount) | Working draft |
| 3 | Compliance Receipt: the VAT decision for one invoice or note, with its law, its checks and its report | Working draft; built |
| 4 | Present: one compact proof in a machine call, bound to the request | Working minimum |
| 5 | Trust registry: who may issue which credential | Working draft; the reference checker reads the list |
| 6 | Checking and tests: the check step by step, the vectors, the VAT packs, conformance | Working draft; built |
| 7 | Country annexes: the slots each annex fills, and one annex per country with its national rules, codes and registers | The slots; Portugal |
| 8 | Privacy and security: threats, controls, personal data | Working draft; the full threat analysis in January 2027 |
| 9 | Governance: licences, contributions, changes, the name, conformance claims, the neutral home | Working draft |
| 10 | Legal references: the LexPin profile, for pinning a place in the law | Working draft |
| 11 | Signed Terms (optional): one signed object for each step of a deal (a price, payment terms, a statement of work, a contract), the agreement, the delivery and the subcontractors that made parts of it | Working draft |
| 12 | Track Record: counted facts about a business's sales, from the receipts its issuer sealed and its signed deal steps; never a rating | Outline |

### 5.2 How the credentials chain

```
  issuer ──checks──▶ business ──holds──▶ Business Key (Part 1)
                        │
                        ├──keeps──▶ its agent's mandate (private, never sent)
                        │
                        └──signs──▶ Agent Permit (Part 2) ──held by──▶ an outside agent
                                                                             │
  checker ◀──Present (Part 4): signed with the key, or the permit and its key──┘
     │
     └──reads──▶ the status lists (never the issuer)

  issuer ──decides the VAT of each invoice──▶ Compliance Receipt (Part 3) ──held by──▶ seller and buyer
```

A business is checked when its Business Key is issued, and again while the key is valid (Part 1 OBT-KEY-7-03). It
holds the key. Its own software keeps a private mandate for its agent and signs each quote, offer and order with the key.
An outside agent shows an Agent Permit. The checker confirms the key or the permit against the status lists, and
never sees the mandate. Each invoice gets a receipt, which the seller and the buyer hold and any checker can test
against the invoice in hand.

The family names its objects by digest, in four URI schemes of its own: `obt-key:` (Part 1 OBT-KEY-6.4-01),
`obt-permit:` (Part 2 OBT-PMT-6.4-01), `obt-mandate:` (Part 2 OBT-PMT-11.2-02) and `obt-part:` (Part 11
OBT-TRM-8.8-03). They are names, never addresses: a checker fetches nothing from them. **[open: waits]**: the four
schemes are not registered with IANA; a provisional registration of each [i.9] is asked for at the public release.

## 6 The principles

Every part of OBT shall meet each principle. A requirement that breaks one does not go in.

| Id | Principle | What it means |
| --- | --- | --- |
| A1 | A profile, never a new format | Only the EU wallet stack (SD-JWT VC on SD-JWT, the ETSI attestation profiles, HAIP, OpenID4VCI and OpenID4VP, the Token Status List). No new cryptography. |
| A2 | Pinned versions, one list of algorithms | Each part names the exact version of each standard it profiles. Algorithms come from one list. A new algorithm comes with a new type of credential; a credential already issued stays checkable (Part 3 OBT-RCP-6.1-05). |
| A3 | Every proof is bound to a key | A credential is bound to its holder's key where the format allows it. A machine call carries a fresh signature over the request, so it cannot be replayed (Part 4). |
| B1 | Each clause names the law it serves | A requirement cites the article or the clause of the standard behind it, so a regulator can trace it. |
| B2 | Facts, never ratings | A credential states dated facts and their source. The issuer proves; the reader decides. |
| B3 | No over-claim | A non-qualified credential says it is one. A Business Key alone is not the due diligence the anti-money-laundering rules ask of a business. A receipt does not bind a tax authority. |
| C1 | A core, plus bindings | The credentials are the core. Where they travel (HTTP, MCP, A2A, e-mail, an e-invoice) is a binding, added with no change to the core. |
| C2 | Named versions; nothing unknown is accepted | A checker refuses a credential with a member its type does not define. A new member comes with a new version of the type, and a credential of the older type stays checkable. So a credential never carries a meaning a checker cannot see. This settles Part 1's open point on unknown members (OBT-KEY-5.1-02). |
| C3 | Annexes and mappings, never forks | Country rules live in annexes (Part 7). The same claims serve a non-qualified and a qualified credential; only the issuer changes. |
| D1 | Written like an ETSI specification | Scope, references, terms, requirements with numbered ids, conformance, annexes. |
| D2 | An EU rulebook for each credential | Each credential also gets a rulebook in the EU's template for the attestation catalogue. The receipt's is drafted (`rulebooks/obt-receipt-rulebook-v0.md`). The Business Key's and the Agent Permit's come with their versions. |
| D3 | Testable from day one | Each rule comes with test vectors and their expected answers, and an open checker (Part 6). |
| E1 | Every security or privacy requirement carries its tag | `[SEC]`, `[PRIV]` or both. |
| E2 | Security and privacy considerations in every part | Each part lists its threats with their controls, and the personal data it holds. Part 8 holds the whole threat analysis. |
| E3 | Private by default | Selective disclosure; tax numbers hidden unless the holder shows them; the issuer is never asked about one credential (whole status lists, no call home; a list on the OBT host hides even the fetch, Part 3 OBT-RCP-9.5-01); no personal data on a ledger or a chain, only salted commitments. |

## 7 Roles

Annex B gives each role of the family: who it is and what it does.

## 8 Related work

Annex C compares OBT with related work and shows how a wallet carries each credential (C.1).

## 9 Versions

The versions, and what each one holds.

| Version | Holds |
| --- | --- |
| v0 | Parts 0 to 3, 5, 6 and 8 to 11 and the glossary as working drafts; Part 4 a working minimum; Part 12 an outline; the Portugal annex; a reference checker; the VAT packs |
| v0.5 | Parts 1, 2, 4 and 5 normative and built; the Spain annex; Level 2 of the VAT packs; the Agent Permit proposed to the EU as an extension of the wallet's e-mandate |
| v1 | A neutral home (Part 9: once two companies run OBT); more EU country annexes; the qualified profiles; ViDA's e-invoicing and digital reporting from 1 July 2030 |

A credential type and its version. A new version of a type has its own `vct`, and a credential of the older type stays
checkable (principle C2). A receiver names the types it takes in its door file (Part 4, `takes.types`). With no door
file, or no `types` there, it takes the version 0 types. An issuer that issues a new version of a type shall issue the
older type too, to a business that asks for it, for at least 12 months after the new version is published, so that the
business can deal with receivers that take only the older one.

The names that carry a version, each with its Part and the family version that holds it. A name never changes what it
means: a new version is a new name. A row marked "version 1 (draft)" is a draft inside v0, in its Part's rows marked
"Version 1 (draft)". No family version makes it normative yet.

| Name | What it names | Part | Its version | In |
| --- | --- | --- | --- | --- |
| `https://openbusinesstrust.eu/vct/key/v0` | The Business Key's type | 1 | 0 | v0 |
| `https://openbusinesstrust.eu/vct/permit/v0` | The Agent Permit's type | 2 | 0 | v0; its version 1 (the act `got`) is a draft, its `vct` **[open: build]** |
| `https://openbusinesstrust.eu/vct/receipt/v0` | The Compliance Receipt's type | 3 | 0 | v0 |
| `https://openbusinesstrust.eu/ns/mandate/v0` | The mandate profile | 2 | 0 | v0 |
| `obt-approval-1` | An approval object's `type` | 2 | 1 | v0 |
| `obt-mandate-export-1` | A mandate export's `type` | 2 | 1 | v0 |
| `obt-call-1` | The first line of a call base | 4 | 1 | v0 |
| `https://openbusinesstrust.eu/a2a/present/v0` | Present's A2A extension | 4 | 0 | v0 |
| `obt-door+jwt` | A door file | 4 | version 1 (draft) | v0, draft |
| `obt-steps+json` | The answer that collects a deal's steps at a door | 4 | version 1 (draft) | v0, draft |
| `https://openbusinesstrust.eu/ns/lote/v0` | The OBT issuer list's LoTE profile | 5 | 0 | v0 |
| `obt-issuer-test-answers/v0`, `obt-issuer-test-key-answers/v0`, `obt-issuer-test-report/v0` | The issuer test's answers folders (receipts, Business Keys) and its report | 6 | 0 | v0 |
| `obt-vat-conformance-report/v0` | A VAT engine's test report | 6 | 0 | v0 |
| `obt-step+jwt` | A deal step | 11 | 0 | v0 |
| `obt-step-1+jwt` | A deal step | 11 | version 1 (draft) | v0, draft |
| `obt-got+jwt`, `obt-refused+jwt`, `obt-payment+jwt` | The got, refusal and payment notes | 11 | version 1 (draft) | v0, draft |
| `obt-cancel+jwt` | A cancel note | 2 | version 1 (draft) | v0, draft |
| `obt-part+jwt`, `obt-parts+json` | A part note and a parts file | 11 | 0 (a working minimum) | v0 |
| `obt-text-1` | The clean text form | 11 | 1 | v0 |
| `obt-deal-file-draft-1` | A deal file | 11 | version 1 (draft) | v0, draft |

The test vector files name their own form (`obt-key-vectors/v0` and the like, Part 6). `statuslist+jwt` is the type of
the IETF Token Status List, not OBT's own.

### 9.1 The names in a JWT: one claim `obt`

The IANA "JSON Web Token Claims" registry is a single list of names for every protocol. So an OBT document that is a
JWT keeps OBT's own names in one claim of its own, `obt`, and OBT needs one name in that registry.

The rule holds for the Business Key, the Agent Permit and the Compliance Receipt (each an SD-JWT VC), a deal step, a
part note, a got note, a refusal note, a payment note, a cancel note, a door file, and the key binding JWT of a call
(Part 4). Every document of this list follows the rule in this draft.

The rule changes no version number: the types and `vct` values of clause 9 stay as they are. Version 0 is a working
draft (Part 9 OBT-GOV-7-04), and no document of these types is issued outside tests. So this change of form keeps the
names. From a published version on, a change of form comes with a new version of the type (OBT-GOV-7-03).

- The top level of such a document holds only: the registered claims that OBT uses with their registered meaning
  (`iss`, `iat`, `nbf`, `exp`, `jti`, `aud`, `cnf`, `status`, `nonce`, `sd_hash`); the names of SD-JWT and SD-JWT VC
  (`_sd`, `_sd_alg`, `vct`, `vct#integrity`); the claims of ETSI TS 119 472-1 [i.3] for an electronic attestation of
  attributes that a credential of OBT uses, by their names (`iss_reg_id`, `adm_nbf`, `adm_exp`, `subAttrs`; whether
  OBT's `subAttrs` takes ETSI's own form is open, Part 2 OBT-PMT-5.4-01); and `obt`. Each document's Part lists which
  of them it holds, and its top level holds exactly those and `obt`.
- `obt` is an object that holds every name of OBT's own: exactly the members its Part lists, with that Part's own
  rule for a member it does not know (as a door file's `takes`, Part 4 clause 5.4).
- In a document that follows the rule, a member path in the Parts' text and in an ask (Part 4 clause 4.4) is a path
  inside `obt`. So a door file's `takes.needs` is `obt.takes.needs` in its schema. The schemas and the type metadata
  carry the whole path.
- `obt` is never selectively disclosable. A member inside it that a Part makes disclosable is disclosable one level
  down: in the Business Key, `obt.business` holds the `_sd` digests of the business's members.
- A reader refuses, with the code its document has for a payload not in its form: no `obt`, or an `obt` that is no
  object; a name at the top level that its document does not list and that is not `obt`; a name of the top level's
  list inside `obt`; and an `obt` inside `obt`.
- A reader of a Business Key, an Agent Permit or a Compliance Receipt refuses it, with the code its document has for
  a disclosure not in its form, when its claims, each disclosure in its place, nest deeper than 64 objects and arrays,
  one inside the other (the payload is 1). Every reader refuses at that same depth, whatever the stack of its program.
  A document of OBT nests under ten deep.
- A document that is no JWT (a mandate version, an approval object, a decision record entry, a mandate export, a deal
  file, a parts file) has no `obt` claim: its `type` makes its members OBT's own.
- A digest of a document (a step digest, a key digest, a permit digest) is over its bytes as signed, in this form.

## Annex A (informative): one sale, end to end

A Portuguese freelancer sells a €1,000.00 consulting service to a German company, whose purchasing agent buys it.
The facts are those of the example receipt of Part 3 (`receipt-v0/example-claims.json`). All names, numbers and keys
are examples.

The examples page (`obt-examples.md`) shows a similar sale as files. Each step is signed, decoded as JSON and checked.
In that sale, the seller is a Portuguese sole trader and the buyer a German company. Each holds a Business Key.

| Step | What happens | Part | In v0 |
| --- | --- | --- | --- |
| 1 | The issuer checked the freelancer's registration and VAT number. The freelancer holds a Business Key | 1 | Working draft |
| 2 | The German company's software keeps a private mandate for its procurer: buy services, up to €5,000 per order, until year end. It is never sent | 2 | Working draft |
| 3 | The procurer asks for the service, and the company's software signs the request with its Business Key. The freelancer's side answers with its Business Key, signed over its quote | 4 | Working minimum |
| 4 | The freelancer issues invoice FT 2027/118 for €1,000.00 on 14 January 2027, for a service supplied on 13 January | 3 | Built |
| 5 | Before it decides, the issuer checks the buyer's VAT number in VIES: valid | 3 | Built |
| 6 | The VAT engine decides: the place of supply is Germany (Directive Art. 44), the buyer owes the VAT (Art. 196), so the invoice charges none (category AE) and Portugal does not tax it (CIVA Art. 6.º n.º 6 a), read a contrario) | 3 | Built |
| 7 | The invoice is communicated to the Portuguese Tax Authority, which accepts it (`report`, regime `PT-EFATURA`) | 3, 7 | Built |
| 8 | The issuer seals the receipt, gets a qualified time stamp for it, and prints its address on the invoice | 3 | Built; the time-stamp provider is being chosen |
| 9 | The buyer's agent checks the receipt against the invoice in hand, without asking the issuer: `valid` | 6 | Built |
| 10 | The German company books the purchase and accounts for the German VAT itself, citing the receipt | - | - |

Each piece of this sale has a worked example in its Part: a card, as a person reads it, and the JSON, as software
reads it.

<!-- begin example index: made by spec/examples-in-text.mjs; never edit by hand -->

| Where | The example | Try it |
| --- | --- | --- |
| Part 1, Annex B | A Business Key: a Portuguese sole trader | [on the OBT page](https://openbusinesstrust.eu/#try-key) |
| Part 2, Annex B | An Agent Permit for an agent of that sole trader | [on the OBT page](https://openbusinesstrust.eu/#try-permit) |
| Part 2, Annex C.10 | A mandate, with its answers | - |
| Part 3, Annex B | A Compliance Receipt: a service sold to a German business, reverse-charged | [on the OBT page](https://openbusinesstrust.eu/#try-receipt) |
| Part 4, Annex A | A call with its proof (HTTP, MCP and A2A) | - |
| Part 6, clause 6.9 | A test vector: a permit and the answer the check must give | [on the OBT page](https://openbusinesstrust.eu/#try-permit) |
| Part 7, Annex E | The Portuguese blocks of that receipt | [on the OBT page](https://openbusinesstrust.eu/#try-receipt) |
| Part 11, Annex A | Eight deals, step by step, and each kind of step as JSON | [on the OBT page](https://openbusinesstrust.eu/#try-step) |

<!-- end example index -->


## Annex B (informative): roles

| Role | Who | Does |
| --- | --- | --- |
| Issuer | A company that checks businesses and decides VAT, with an X.509 seal certificate | Checks, issues, keeps the status lists, makes receipts |
| Business (holder) | A company or a sole trader | Holds its Business Key and its receipts; keeps its agents' mandates private; signs what its agents agree, or an Agent Permit |
| Agent | Software acting for a business: a purveyor sells, a procurer buys | Works inside its business's software under a private mandate; outside it, shows an Agent Permit in a call |
| Relying party (checker) | Anyone who relies on a credential: a buyer's agent, a bank, an auditor, an authority | Checks a credential (Part 6), never asking the issuer |
| VAT engine | Software that decides the VAT of a supply | Its version is named in each receipt and tested by the packs (Part 6) |
| Trust registry | The OBT host, then a neutral body | Lists the issuers a checker trusts (Part 5) |
| Tax authority | The governing State's authority | Receives the report of each document; is not bound by a receipt |

## Annex C (informative): related work

| Work | What it is | How OBT relates |
| --- | --- | --- |
| The EU wallet (eIDAS, ARF, TS1 to TS14, the ETSI attestation profiles) | The law, the design and the profiles of wallets and attestations | OBT is a profile of it (A1) |
| The wallet's e-mandate (TS12) | A mandate for payments with the wallet | The Agent Permit maps to it, for an agent's key (Part 2) |
| The European Business Wallet | A proposed wallet for businesses | The Business Key maps to its identifiers once they are set |
| GLEIF vLEI | A verifiable form of the Legal Entity Identifier | A Business Key may name a business's LEI |
| A2A | How two agents find each other and talk; it takes extensions | OBT's proofs and deal steps travel in an A2A extension and its typed metadata, with no change to A2A (Parts 4 and 11) |
| AP2 (the Agent Payments Protocol) | How an agent pays for a person, with mandates for one payment | OBT covers a business and its tax. The Agent Permit uses the same credential format as an AP2 mandate (SD-JWT VC) (Part 2) |
| x402 and other pay per use rails | Many small payments, by the call or by the minute | OBT checks no payment. One signed order opens the session. For each period the seller signs a statement of its units, and an invoice with its receipt agrees with it (Part 11, pay per use) |
| MCP, HTTP APIs and other agent protocols | How an agent calls a tool, an API or a commerce or payment system | The same signed proof travels in the request, so the receiver knows which business calls (Part 4) |
| EN 16931 and Peppol | The EU invoice and its network | A receipt binds an e-invoice by its hash, and travels in it by reference (Part 3) |
| ViDA | The EU's VAT rules for the digital age, from 2025 to 2035 | Part 3 Annex D maps each change by date |

### C.1 How a wallet carries each credential

Each credential is an SD-JWT VC under the ETSI attestation profile (A1), with no new cryptography. So a wallet that
holds electronic attestations of attributes in that format can hold each one that has a holder, as one more type of
attestation. This includes a European Business Wallet, proposed and not yet law [i.8].

| Credential | Who holds it | How it gets there, and how it is shown |
| --- | --- | --- |
| Business Key (Part 1) | The business, bound to its holder key (`cnf`, OBT-KEY-5.2-05): its own, or one in software it lets hold the key (an agent's app) | Issued after the holder proves it holds that key, by the proof of OpenID4VCI (OBT-KEY-7-02). Shown with a key binding. It sits beside the legal person identification data a wallet already holds (Part 1 clause 4.5) |
| Agent Permit (Part 2) | An outside agent: the permit names the agent's key, and the agent is its holder | Signed by the business, or by its issuer on the business's approval. Shown inside an agent's call (Part 4). It holds no amount |
| Compliance Receipt (Part 3) | No one: a receipt carries no holder key (OBT-RCP-5.2-11) | It travels in its e-invoice by reference, and whoever holds the document may show it. A wallet may keep it with the document, as a file |

## Annex D (informative): registrations

This annex lists the names that OBT defines and that a public registry can hold. For each name it gives the registry
and its registration procedure, and the state of the request. Some names need no registry. Each is a URI or a key on
the domain `openbusinesstrust.eu`, or a `type` value inside an OBT document (such as `obt-approval-1` or
`obt-mandate-export-1`).

| Name | Kind | Defined in | Registry, and its registration procedure | State |
| --- | --- | --- | --- | --- |
| `OBT-Key`, `OBT-Permit`, `OBT-Step`, `OBT-Deal`, `OBT-Nonce`, `OBT-Problem`, `OBT-Needs`, `OBT-Got`, `OBT-Step-Problem`, `OBT-Refused`, `OBT-Got-Problem`, `OBT-Cancel`, `OBT-Door` | HTTP fields | Part 4 clause 5.1 (`OBT-Needs`: 4.4-01) | IANA HTTP Field Name Registry, on the advice of its experts. A provisional entry needs no specification; a permanent one is Specification Required (RFC 9110 [i.10] clause 16.3.1) | Not asked. The provisional entries are asked for at the public release |
| `OBT` | HTTP authentication scheme | Part 4 OBT-PRS-5.1-03 | IANA HTTP Authentication Scheme Registry: IETF Review, so an RFC of the IETF stream (RFC 9110 clause 16.4.1) | Not asked: the open point of Part 4 OBT-PRS-5.1-03 |
| `obt-door` | Well-known URI | Part 4 clause 5.4 | IANA Well-Known URIs: Specification Required; status provisional for a text that is not an open standard (RFC 8615 [i.11] clauses 3.1 and 5.1) | Not asked |
| `obt-key:`, `obt-permit:`, `obt-mandate:`, `obt-part:` | URI schemes | Clause 5.2 | IANA URI Schemes: a provisional registration (RFC 7595 [i.9]) | Not asked: the open point of clause 5.2 |
| `obt` | JWT claim | Clause 9.1 | IANA JSON Web Token Claims: Specification Required, on the advice of its experts (RFC 7519 [i.12] clause 10.1) | Not asked |
| The `typ` of each OBT JWS: `obt-step+jwt`, `obt-step-1+jwt`, `obt-part+jwt`, `obt-got+jwt`, `obt-refused+jwt`, `obt-payment+jwt`, `obt-cancel+jwt`, `obt-door+jwt`, `obt-vat-conformance-report+jws`, `obt-issuer-test-report+jws`; and `application/obt-steps+json`, `application/obt-parts+json` | Media types (a `typ` is the media type with no `application/`, RFC 7515 [i.14] clause 4.1.9) | Parts 2, 4, 6 and 11 | IANA Media Types. A name with no facet is in the standards tree, which takes an IETF document or a standards body that the IESG recognizes (RFC 6838 [i.13] clause 3.1). The vendor tree (`vnd.`, clause 3.2) takes a registration from anyone, after a review by an expert. The suffixes `+jwt`, `+jws` and `+json` are registered | Not asked: the open point of Part 11 OBT-TRM-6.1-05. **[open: design]**: the tree. The standards tree needs an IETF document, or OBT's move to a recognized standards body; the vendor tree needs new names, with `vnd.` |
| `eu.openbusinesstrust/present`, `eu.openbusinesstrust/receiver`, `eu.openbusinesstrust/nonce`, `eu.openbusinesstrust/problem`, `eu.openbusinesstrust/word`, `eu.openbusinesstrust/needs` | MCP `_meta` keys | Part 4 clause 5.2 (`eu.openbusinesstrust/needs`: 4.4-01) | None: the prefix is the domain, its labels in reverse order | Needs none |
| `https://openbusinesstrust.eu/a2a/present/v0` | A2A extension | Part 4 clause 5.3 | None: an A2A extension is named by its URI | Needs none |
| The `vct` of each credential, the mandate profile and its context, the LoTE profile's URIs | https URIs | Parts 1, 2, 3 and 5 | None: each is an https URI on the domain | Needs none |

`statuslist+jwt`, `kb+jwt` and `dc+sd-jwt` are the IETF's own names, which OBT uses as they are.

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | First text: the law map, the family and its chain, the 15 principles in normative words, the roles, related work, the versions, one sale end to end. C2 now says that a checker refuses an unknown member and a new member needs a new version of the type, as Parts 1 and 3 do. |
| v0 working draft | 2 December 2026 | The promise on checks says what the parts guarantee: the issuer is never asked about the credential being checked (the executive summary and E3; was "the issuer never learns who checks", which an issuer that hosts its own status list, as OBT-RCP-9.5-01 allows, can see). New clause 8.1: how a wallet carries each credential, from Parts 1 to 3. Annex A step 9: the buyer's agent checks without asking the issuer (was "offline"). |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 3 December 2026 | The roadmap's v1 names more EU country annexes, not a Brazil annex: OBT covers EU Member States only. |
| v0 working draft | 3 December 2026 | The Business Key row: the holder key may sit in software the business lets hold it (an agent's app). The key is issued after the proof of OpenID4VCI (Part 1 7-02). |
| v0 working draft | 3 December 2026 | The Business Key's row: the reference checker checks keys (it said "not built"). |
| v0 working draft | 3 December 2026 | Editorial: the patent sentence names no date of decision. |
| v0 working draft | 3 December 2026 | Clause 5: a business is checked when its key is issued and again while the key is valid (Part 1 OBT-KEY-7-03), not once. |
| v0 working draft | 3 December 2026 | The agent model (Part 2): an agent's mandate is private, kept in its business's software and never sent; what crosses is signed with the business's key; an agent outside that software shows an Agent Permit (whom it acts for, which acts, until when; no amount). Part 2 is the Agent Permit. Clause 8 names A2A and AP2 apart. |
| v0 working draft | 3 December 2026 | Clause 8 names x402 and the other pay per use rails. OBT checks no payment; one order opens the session, one summary invoice and its receipt close the period (Part 11). |
| v0 working draft | 4 December 2026 | Parts 2 (Agent Permit) and 11 (Signed Terms) are working drafts, no longer outlines. Part 12 (Track Record) is a new outline. |
| v0 working draft | 4 December 2026 | Annex A, step 2: Part 2 is a working draft. |
| v0 working draft | 4 December 2026 | Part 4 (Present) is a working minimum: its requirements for HTTP, MCP and A2A are normative for version 0, the rest stays an outline. |
| v0 working draft | 4 December 2026 | The pay per use row: a signed statement and an invoice for each period (Part 11 clause 12). The Agent Permit row names Part 4 without "outline". |
| v0 working draft | 5 December 2026 | The Part 11 row names the delivery and the subcontractors that made parts of it (Part 11 clause 8.8). |
| v0 working draft | 5 December 2026 | Foreword: the list of the family names Part 12, Track Record. 5.1 and clause 9: Part 0 and Parts 3, 6, 8, 9 and 10 are working drafts in version 0, as their status lines say. |
| v0 working draft | 6 December 2026 | Clause 9 lists the versions and what each one holds; it no longer names what opens the next one. |
| v0 working draft | 7 December 2026 | 5.2: the family's four URI schemes (`obt-key:`, `obt-permit:`, `obt-mandate:`, `obt-part:`) are names, never addresses; **[open]** their provisional registration with IANA (RFC 7595, [i.9]) at the public release. |
| v0 working draft | 7 December 2026 | Annex A: where each Part's worked example is, and where to try it; made by `spec/examples-in-text.mjs` from the example files, so it never drifts from them. |
| v0 working draft | 7 December 2026 | The family, Part 7: the country annexes now open with the slots each annex fills (`obt-part7-country-annexes.md`). Portugal's annex is one of them. |
| v0 working draft | 7 December 2026 | Part 5 (trust registry) is a working draft in v0: the OBT issuer list as a list of trusted entities of ETSI TS 119 602. |
| v0 working draft | 8 December 2026 | Clause 9: a receiver names the credential types it takes (Part 4 `takes.types`; the version 0 types when it names none). An issuer of a new version of a type issues the older one too, on request, for at least 12 months. |
| v0 working draft | 8 December 2026 | Clause 9: one table of every name that carries a version, with its Part, its own version and the family version that holds it; the "Version 1 (draft)" rows are drafts inside v0. |
| v0 working draft | 8 December 2026 | Clause 5.1: Part 5 is a working draft in v0, and the reference checker reads its list (it said "Later (v0.5)"). |
| v0 working draft | 8 December 2026 | Clause 9: the table names `obt-cancel+jwt`, the cancel note of Part 2 clause 9.1 (version 1, draft). |
| v0 working draft | 10 December 2026 | 9.1 (new): OBT's own names in a JWT go in one claim `obt`; the top level holds only the registered claims OBT uses with their registered meaning, the names of SD-JWT and SD-JWT VC, the claims of ETSI TS 119 472-1 a credential uses (`iss_reg_id`, `adm_nbf`, `adm_exp`, `subAttrs`), and `obt`. No version number changes: version 0 is a working draft and no document of these types is issued outside tests. In this draft it holds for the deal step, the part note, the notes, the cancel note, the door file and the call proof; the Agent Permit, the Business Key and the Compliance Receipt follow in the next draft. |
| v0 working draft | 12 December 2026 | 9.1: the Agent Permit (Part 2 OBT-PMT-5.1-04), the Business Key (Part 1 OBT-KEY-5.1-06) and the Compliance Receipt (Part 3 OBT-RCP-5.1-10) follow the rule, with the claims of ETSI TS 119 472-1 they use at the top level by their names. Every document of the list follows it now. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind (design, waits, build or country), defined below the opening note. `obt-open-points.md` lists the open points of every Part. |
| v0 working draft | 13 December 2026 | 9.1: the claims of a Business Key, an Agent Permit or a Compliance Receipt nest at most 64 objects and arrays deep, each disclosure in its place. Every reader refuses a deeper one at that same depth. |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | The roles (clause 7) and related work (clause 8, with 8.1 on how a wallet carries each credential) move, with their words lightly edited, to the informative Annexes B and C (C.1); clauses 7 and 8 point to them, so the front of the document is a short overview. |
| v0 working draft | 13 December 2026 | 9.1 names the open point of Part 2 OBT-PMT-5.4-01 (whether `subAttrs` takes ETSI's own form). |
| v0 working draft | 16 December 2026 | Annex D (new, informative): the names that OBT asks registries for (the HTTP fields, the `OBT` authentication scheme, the well-known URI, the four URI schemes, the claim `obt`, the media types of every OBT `typ`), the registry and the procedure of each, and the names that need none. An open point on the media types: the standards tree needs an IETF document or a recognized standards body, the vendor tree new names. Clause 1 names Annex D; references [i.10] to [i.14]. |
| v0 working draft | 17 December 2026 | Annex D: a `type` value inside an OBT document needs no registry. The https row names Part 5's LoTE profile, `obt-door` cites RFC 8615 clauses 3.1 and 5.1, and the MCP row names where `needs` is defined. The opening sentence is in plain words. |
| v0 working draft | 18 December 2026 | Annex A points to the examples page (`obt-examples.md`): one made-up sale with a file for each step. |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 20 December 2026 | Annex D names the HTTP field `OBT-Door` too (Part 4 OBT-PRS-5.1-12, version 1 draft). |
| v0 working draft | 20 December 2026 | The table of formats names `obt-issuer-test-key-answers/v0`, the answers folder of the Business Key test (Part 6 OBT-CHK-7.5-06). |
| v0 working draft | 20 December 2026 | Editorial: plainer words in the text added since 18 December 2026; no rule changed. |
