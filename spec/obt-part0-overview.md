# OBT Part 0: Overview and principles

**Version:** v0 working draft, 30 November 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code, schemas, test vectors and packs under Apache 2.0 (Part 9). The
editors' company seeks no patent on what this document describes (decision of 28 November 2026). Part 9 gives the
royalty-free promise of every contributor (Regulation (EU) No 1025/2012, Annex II).

## Foreword

This document is Part 0 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Mandate, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references. It follows the skeleton of ETSI
technical reports. Clause 6, the principles, binds every other part.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- Software agents start to buy and sell for businesses. Before an agent relies on a deal, it needs three answers:
  who is this business, may this agent act for it, and is the tax on this sale right?
- The EU already has the tools to answer such questions: digital identity wallets, attestations of attributes,
  signed status lists. It has no agreed answer yet for these three.
- OBT adds what is missing, as profiles of those EU tools: a Business Key, an Agent Mandate, a Compliance Receipt,
  and a way to show them in a machine call (Present).
- OBT states facts with their date and their source. It never states a rating.
- Anyone can check an OBT credential for free. The issuer is never asked about the credential being checked.
- The text, the code and the tests are open.

## Introduction

A sale between two agents moves money and creates a tax duty, with no person in the loop at the moment it happens.
The agent of the buyer has to decide fast whether the seller is real, whether the agent in front of it may act for
that seller, and whether the invoice it gets treats the VAT right. Today each company answers these questions in its
own way, or not at all.

OBT answers them with credentials a business holds and shows, built only from the EU's own wallet standards, so that
an EU wallet and an EU checker read them without new code. This part says what the family is, the rules every part
follows, who does what, and how the family grows.

## 1 Scope

The present document describes the OBT family: what an agent sale needs under EU law (clause 4), the parts and how
their credentials chain (clause 5), the principles that bind every part (clause 6), the roles (clause 7), related
work (clause 8) and the versions (clause 9). Annex A follows one sale from end to end.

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

## 3 Definition of terms, symbols and abbreviations

The terms of every part are gathered in the glossary (`obt-glossary.md`). Each part defines the terms it uses, and its definition governs.

## 4 What an agent sale needs in the EU

| Question | What EU law and standards give today | What is missing | OBT part |
| --- | --- | --- | --- |
| Who is the business? | Wallets and attestations of attributes (eIDAS); a legal person's identification data, keyed by the EUID of a company register; the European Business Wallet, proposed | A sole trader has no EUID, only a tax number. A business's checked facts (a valid VAT number, a registered activity) have no common form | Part 1, Business Key |
| May this agent act for it? | "Powers and mandates to represent" is an attribute a qualified provider may verify (eIDAS Annex VI); the wallet's e-mandate (TS12) serves payments | No profile binds an agent's key to what it may do, up to which amount, until when | Part 2, Agent Mandate |
| Is the VAT on this sale right? | The VAT Directive and Reg. 282/2011 decide; EN 16931 carries the result (the VAT category and the VATEX code) | Nothing carries the reason: the rule, its law, the facts checked and the report to the tax authority, sealed by the one who decided | Part 3, Compliance Receipt |
| How does an agent show it? | OpenID4VP serves a wallet and a checker | Agent calls (HTTP, MCP, A2A and others) have no agreed field for a credential, nor a signature over the request that stops a replay | Part 4, Present |
| Whom does a checker trust? | Trusted lists of qualified providers; the formats of lists of trusted entities (ETSI TS 119 602) | No list names the non-qualified issuers of these credentials | Part 5, trust registry |

## 5 The family

### 5.1 The parts

| Part | What it holds | v0 |
| --- | --- | --- |
| 0 | This overview and the principles | Written |
| 1 | Business Key: who a business is, and the facts an issuer checked, each with its date and source | Working draft; not built |
| 2 | Agent Mandate: which agent key may do what for a business, within which limits | Outline |
| 3 | Compliance Receipt: the VAT decision for one invoice or note, with its law, its checks and its report | Working draft; built |
| 4 | Present: one compact proof in a machine call, bound to the request | Outline |
| 5 | Trust registry: who may issue which credential | Later (v0.5) |
| 6 | Checking and tests: the check step by step, the vectors, the VAT packs, conformance | Working draft; built |
| 7 | Country annexes: national rules, codes and registers | Portugal |
| 8 | Privacy and security: threats, controls, personal data | Working draft; the full threat analysis in January 2027 |
| 9 | Governance: licences, contributions, changes, the name, conformance claims, the neutral home | Working draft |
| 10 | Legal references: the LexPin profile, for pinning a place in the law | Working draft |

### 5.2 How the credentials chain

```
  issuer ──checks──▶ business ──holds──▶ Business Key (Part 1)
                        │
                        └──signs──▶ Agent Mandate (Part 2) ──held by──▶ agent
                                                                         │
  checker ◀──Present (Part 4): the key, the mandate, a signature over the request──┘
     │
     └──reads──▶ the status lists (never the issuer)

  issuer ──decides the VAT of each invoice──▶ Compliance Receipt (Part 3) ──held by──▶ seller and buyer
```

A business is checked once and holds its Business Key. It signs a mandate for its agent. The agent shows the key and
the mandate in a call, signed over that call, and the checker confirms them against the status lists. Each invoice
gets a receipt, which the seller and the buyer hold and any checker can test against the invoice in hand.

## 6 The principles

Every part of OBT shall meet each principle. A requirement that breaks one does not go in.

| Id | Principle | What it means |
| --- | --- | --- |
| A1 | A profile, never a new format | Only the EU wallet stack (SD-JWT VC on SD-JWT, the ETSI attestation profiles, HAIP, OpenID4VCI and OpenID4VP, the Token Status List). No new cryptography. |
| A2 | Pinned versions, one list of algorithms | Each part names the exact version of each standard it profiles. Algorithms come from one list. A new algorithm comes with a new type of credential; a credential already issued stays checkable (Part 3 OBT-RCP-6.1-05). |
| A3 | Every proof is bound to a key | A credential is bound to its holder's key where the format allows it; a machine call carries a fresh signature over the request, so it cannot be replayed (Part 4). |
| B1 | Each clause names the law it serves | A requirement cites the article or the clause of the standard behind it, so a regulator can trace it. |
| B2 | Facts, never ratings | A credential states dated facts and their source. The issuer proves; the reader decides. |
| B3 | No over-claim | A non-qualified credential says it is one. A Business Key alone is not the due diligence the anti-money-laundering rules ask of a business. A receipt does not bind a tax authority. |
| C1 | A core, plus bindings | The credentials are the core. Where they travel (HTTP, MCP, A2A, e-mail, an e-invoice) is a binding, added with no change to the core. |
| C2 | Named versions; nothing unknown is accepted | A checker refuses a credential with a member its type does not define. A new member comes with a new version of the type; a credential of the older type stays checkable. So a credential never carries a meaning a checker cannot see. This settles Part 1's open point on unknown members (OBT-KEY-5.1-02). |
| C3 | Annexes and mappings, never forks | Country rules live in annexes (Part 7). The same claims serve a non-qualified and a qualified credential; only the issuer changes. |
| D1 | Written like an ETSI specification | Scope, references, terms, requirements with numbered ids, conformance, annexes. |
| D2 | An EU rulebook for each credential | Each credential also gets a rulebook in the EU's template for the attestation catalogue. The receipt's is drafted (`rulebooks/obt-receipt-rulebook-v0.md`); the Business Key's and the Agent Mandate's come with their versions. |
| D3 | Testable from day one | Each rule comes with test vectors and their expected answers, and an open checker (Part 6). |
| E1 | Every security or privacy requirement carries its tag | `[SEC]`, `[PRIV]` or both. |
| E2 | Security and privacy considerations in every part | Each part lists its threats with their controls, and the personal data it holds; Part 8 holds the whole threat analysis. |
| E3 | Private by default | Selective disclosure; tax numbers hidden unless the holder shows them; the issuer is never asked about one credential (whole status lists, no call home; a list on the OBT host hides even the fetch, Part 3 OBT-RCP-9.5-01); no personal data on a ledger or a chain, only salted commitments. |

## 7 Roles

| Role | Who | Does |
| --- | --- | --- |
| Issuer | A company that checks businesses and decides VAT, with an X.509 seal certificate | Checks, issues, keeps the status lists, makes receipts |
| Business (holder) | A company or a sole trader | Holds its Business Key and its receipts; signs mandates |
| Agent | Software acting for a business | Holds a mandate; shows the key and the mandate in a call |
| Relying party (checker) | Anyone who relies on a credential: a buyer's agent, a bank, an auditor, an authority | Checks a credential (Part 6), never asking the issuer |
| VAT engine | Software that decides the VAT of a supply | Its version is named in each receipt and tested by the packs (Part 6) |
| Trust registry | The OBT host, then a neutral body | Lists the issuers a checker trusts (Part 5) |
| Tax authority | The governing State's authority | Receives the report of each document; is not bound by a receipt |

## 8 Related work

| Work | What it is | How OBT relates |
| --- | --- | --- |
| The EU wallet (eIDAS, ARF, TS1 to TS14, the ETSI attestation profiles) | The law, the design and the profiles of wallets and attestations | OBT is a profile of it (A1) |
| The wallet's e-mandate (TS12) | A mandate for payments with the wallet | The Agent Mandate maps to it, for an agent's key (Part 2) |
| The European Business Wallet | A proposed wallet for businesses | The Business Key maps to its identifiers once they are set |
| GLEIF vLEI | A verifiable form of the Legal Entity Identifier | A Business Key may name a business's LEI |
| Agent protocols (MCP, A2A, agent payment and commerce protocols) | How agents call tools, each other and payment systems | Present binds a credential to each (Part 4) |
| EN 16931 and Peppol | The EU invoice and its network | A receipt binds an e-invoice by its hash, and travels in it by reference (Part 3) |
| ViDA | The EU's VAT rules for the digital age, from 2025 to 2035 | Part 3 Annex D maps each change by date |

### 8.1 How a wallet carries each credential

Each credential is an SD-JWT VC under the ETSI attestation profile (A1), with no new cryptography. So a wallet that
holds electronic attestations of attributes in that format can hold each one that has a holder, as one more type of
attestation. This includes a European Business Wallet, which is proposed and not yet law [i.8].

| Credential | Who holds it | How it gets there, and how it is shown |
| --- | --- | --- |
| Business Key (Part 1) | The business, bound to its holder key (`cnf`, OBT-KEY-5.2-05) | Issued with OpenID4VCI after the business proves it holds that key (OBT-KEY-7-02); shown with a key binding. It sits beside the legal person identification data that a wallet already holds (Part 1 clause 4.5) |
| Agent Mandate (Part 2, outline) | The agent: the mandate names the agent's key, and the agent is its holder | Signed by the business, or by its issuer on the business's approval; shown inside an agent's call (Part 4, outline) |
| Compliance Receipt (Part 3) | No one: a receipt carries no holder key (OBT-RCP-5.2-11) | It travels in its e-invoice by reference, and whoever holds the document may show it. A wallet may keep it with the document, as a file |

## 9 Versions

Each version is opened by a gate, not a date.

| Version | Holds | Gate to the next |
| --- | --- | --- |
| v0 | Parts 0, 3, 6, 8, 9 and 10 and the glossary written; Part 1 a working draft; Parts 2 and 4 outlines; the Portugal annex; a reference checker; the VAT packs | The first EU agent sale with a key and a receipt |
| v0.5 | Parts 1, 2, 4 and 5 normative and built; the Spain annex; Level 2 of the VAT packs; the Agent Mandate proposed to the EU as an extension of the wallet's e-mandate | A second company issues or checks under the spec |
| v1 | A neutral home (Part 9: once two companies run OBT); more EU country annexes; the qualified profiles; ViDA's e-invoicing and digital reporting from 1 July 2030 | - |

## Annex A (informative): one sale, end to end

A Portuguese freelancer sells a €1,000.00 consulting service to a German company. The German company's purchasing
agent buys it. The facts are those of the example receipt of Part 3 (`receipt-v0/example-claims.json`); all names,
numbers and keys are examples.

| Step | What happens | Part | In v0 |
| --- | --- | --- | --- |
| 1 | The issuer checked the freelancer's registration and VAT number; the freelancer holds a Business Key | 1 | Draft |
| 2 | The German company signed a mandate for its agent: buy services, up to €5,000 per order, until year end | 2 | Outline |
| 3 | The agent asks for the service. The freelancer's side shows its Business Key, signed over the request | 4 | Outline |
| 4 | The freelancer issues invoice FT 2027/118 for €1,000.00 on 14 January 2027, for a service supplied on 13 January | 3 | Built |
| 5 | Before it decides, the issuer checks the buyer's VAT number in VIES: valid | 3 | Built |
| 6 | The VAT engine decides: the place of supply is Germany (Directive Art. 44), the buyer owes the VAT (Art. 196), so the invoice charges none (category AE) and Portugal does not tax it (CIVA Art. 6.º n.º 6 a), read a contrario) | 3 | Built |
| 7 | The invoice is communicated to the Portuguese Tax Authority, which accepts it (`report`, regime `PT-EFATURA`) | 3, 7 | Built |
| 8 | The issuer seals the receipt, gets a qualified time stamp for it, and prints its address on the invoice | 3 | Built; the time-stamp provider is being chosen |
| 9 | The buyer's agent checks the receipt against the invoice in hand, without asking the issuer: `valid` | 6 | Built |
| 10 | The German company books the purchase and accounts for the German VAT itself, citing the receipt | - | - |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | First text: the law map, the family and its chain, the 15 principles in normative words (C2 now says that a checker refuses an unknown member and a new member needs a new version of the type, as Parts 1 and 3 do), the roles, related work, the versions, one sale end to end. |
| v0 working draft | 2 December 2026 | The promise on checks says what the parts guarantee: the issuer is never asked about the credential being checked (the executive summary and E3; was "the issuer never learns who checks", which an issuer that hosts its own status list, as OBT-RCP-9.5-01 allows, can see). New clause 8.1: how a wallet carries each credential, from Parts 1 to 3. Annex B step 9: the buyer's agent checks without asking the issuer (was "offline"). |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 3 December 2026 | The roadmap's v1 names more EU country annexes, not a Brazil annex: OBT covers EU Member States only. |
