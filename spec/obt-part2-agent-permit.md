# OBT Part 2: Agent Permit

**Version:** v0 working draft, 15 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code and schemas under Apache 2.0 (Part 9). The editors' company seeks no
patent on what this document describes. Part 9 gives the royalty-free promise of every contributor (Regulation (EU)
No 1025/2012, Annex II).

## Foreword

This document is Part 2 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track record. It follows
the skeleton of ETSI technical specifications so that it can be taken up as it stands.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- An agent acts for a business in one of two ways.
- Inside the business's own software, the software checks each step against the business's private mandate, then
  signs it with the business's holder key (Part 1). The other side checks the Business Key and that signature, and
  nothing more.
- An agent outside that software, such as a general assistant of another company, shows an Agent Permit. The permit is
  a signed statement that this agent may act for this business, for these acts, until this date.
- A permit never holds an amount, a price or a limit. The agent holds the key it names, so only that agent can use it.
- The mandate is private. It is never sent in a deal, and the other side never sees it. Approvers sign each version
  of it; a fixed check, never a model, decides each step against it; and a replay of the software's log shows what was
  signed against it (clause 11). Its single form is a closed profile of ODRL (11.2).
- The business cancels a permit at once. Every checker sees the cancel at its next status fetch, without being told.
- Silence is never a yes: when no person approves a step in time, the software signs nothing.
- A person approves a mandate version, and a step the mandate sends to a person, with a passkey (clause 12). The
  record stays with the business.

## Introduction

Today an agent's call carries an API key or an OAuth token. Neither says which business stands behind the agent.

OBT keeps two things apart, as civil law does: the contract by which an agent acts for its principal, and the power to
represent it that others may rely on (in Portugal, Código Civil art. 1157.º and art. 262.º [i.9]).

The first is the business's private mandate: which acts, which price room, until when. The second is what crosses: a
step signed with the business's own key, or, for an agent outside the business's software, an Agent Permit in the EU
wallet format. So a seller or an API can tell which business stands behind a call, each side's price room stays on
its own side, and a business can cancel its agent at once.

## 1 Scope

The present document specifies the Agent Permit: its data model (clause 5), encoding (clause 6), who signs it and how
(clause 7), presentation and checking (clause 8), status (clause 9) and trust anchors (clause 10). It states the
duties of the software that signs for a business, the form in which a business signs its mandate, and the log and the
replay of what was signed (clause 11). It also states a person's approval (clause 12).

Version 0 does not cover:

- how much an agent may spend, in a permit: that is the business's own (its mandate, clause 11) and the payment
  service's;
- who may sign for a company, and a qualified permit (version 0.5, clause 10.3);
- a chain of delegations from one agent to another.

## 2 References

### 2.1 Normative references

- [1] to [8], [12], [13] and [15]: as in Part 3 clause 2.1 (ETSI TS 119 472-1 V1.2.1; RFC 9901 and SD-JWT draft 22;
  SD-JWT VC drafts 13 and 27; Token Status List drafts 14, 20 and 21; HAIP 1.0; RFC 3161; RFC 5280; RFC 7493
  (I-JSON); RFC 7515, 7518, 8259, 3339, 4648; eIDAS; JAdES; CIR (EU) 2024/2977 and 2024/2979 as amended by CIR (EU)
  2026/1731).
- [16] IETF RFC 7800: "Proof-of-Possession Key Semantics for JSON Web Tokens" (`cnf`).
- [17] OpenID for Verifiable Credential Issuance 1.0 (the proof of possession at issuance).
- [18] OpenID for Verifiable Presentations 1.0.
- [19] OBT Part 1: "Business Key" (`obt-part1-business-key.md`).
- [20] OBT Part 11: "Signed Terms" (`obt-part11-signed-terms.md`).
- [21] W3C Recommendation: "Web Authentication: An API for accessing Public Key Credentials, Level 3", 25 August 2026,
  https://www.w3.org/TR/2026/REC-webauthn-3-20260825/ (clause 12).
- [22] IETF RFC 8785: "JSON Canonicalization Scheme (JCS)" (clause 12).
- [23] IETF RFC 7519: "JSON Web Token (JWT)" (the NumericDate, clause 12).
- [24] W3C Recommendation: "ODRL Information Model 2.2", 15 February 2018 (clause 11.2).
- [25] W3C Recommendation: "ODRL Vocabulary & Expression 2.2", 15 February 2018 (clause 11.2).
- [26] IETF RFC 9278: "JWK Thumbprint URI" (clause 11.2), with IETF RFC 7638: "JSON Web Key (JWK) Thumbprint".
- [27] Publications Office of the European Union, EU Vocabularies: authority table "Currency"
  (`http://publications.europa.eu/resource/authority/currency`) (clause 11.2).
- [28] IETF RFC 9562: "Universally Unique IDentifiers (UUIDs)" (clause 11.2).
- [29] JSON Schema, draft 2020-12 (Annex A.3 and A.4), as Annex A.1 uses it.
- [30] IETF RFC 3986: "Uniform Resource Identifier (URI): Generic Syntax" (11.2-24).

### 2.2 Informative references

- [i.1] Regulation (EU) 2016/679 (GDPR).
- [i.2] OBT Parts 0, 3, 4, 5, 6, 8 and 9; the OBT glossary.
- [i.3] The EU Digital Identity Wallet's technical specification of the e-mandate (TS12).
- [i.4] AP2 (the Agent Payments Protocol), version 0.2.
- [i.5] IETF OAuth working group draft: draft-ietf-oauth-delegate-sd-jwt-00, "Delegate SD-JWT", 26 October 2026.
- [i.6] Regulation (EU) No 910/2014 as amended by Regulation (EU) 2024/1183 (eIDAS), Annex VI.
- [i.7] Proposal for a Regulation on European Business Wallets, COM(2025) 838 final.
- [i.8] Regulation (EU) 2024/1689 (the AI Act).
- [i.9] Código Civil (Portugal), art. 218.º, art. 262.º, art. 1157.º and art. 1161.º.
- [i.10] W3C ODRL Community Group: "ODRL V2.2 Profile Best Practices", Final Community Group Report, 8 August 2024.
- [i.11] W3C ODRL Community Group: "ODRL Formal Semantics", Draft Community Group Report, w3c/odrl commit a8080595dd
  of 2 December 2026, read on 7 December 2026. A draft that changes often; cited for its model of an evaluation only.
- [i.12] Eclipse Dataspace Working Group: "Eclipse Dataspace Protocol", release 2025-1.
- [i.13] IETF RFC 9396: "OAuth 2.0 Rich Authorization Requests", May 2023.
- [i.14] IETF RFC 9635: "Grant Negotiation and Authorization Protocol (GNAP)", October 2024.
- [i.15] Agentic Commerce Protocol, specification version 2026-04-17: the checkout and the delegate payment
  specifications.
- [i.16] IETF Internet-Draft draft-craig-oauth-rar-payment-mandates-00, 17 November 2026.
- [i.17] IETF Internet-Draft draft-hulea-wimse-agent-mandate-01, 1 November 2026.
- [i.18] IETF Internet-Draft draft-martinez-itp-agent-mandates-00, 28 October 2026.
- [i.19] IETF Internet-Draft draft-chen-oauth-agent-intent-token-04, 3 December 2026.
- [i.20] IETF WIMSE working group draft draft-ietf-wimse-aims-01, 2 November 2026.
- [i.21] Verifiable Intent, version 0.1-draft, 18 February 2026.
- [i.22] OpenID AAuth Budgets 1.0, draft 00, 6 December 2026.
- [i.23] Open Banking Standard, Read/Write API Specification version 4.0.1: variable recurring payments.
- [i.24] Trusted Agent Protocol, specification of 28 October 2025.
- [i.25] IETF Internet-Draft draft-mishra-oauth-agent-grants-02, "OAuth Profile for Delegated AI Agent Authorization",
  30 August 2026.
- [i.26] IETF Internet-Draft draft-oauth-ai-agents-on-behalf-of-user-02, "OAuth 2.0 Extension: On-Behalf-Of User
  Authorization for AI Agents", 26 August 2025 (expired 27 February 2026).
- [i.27] W3C Recommendation: "Verifiable Credentials Data Model v2.0", 15 May 2025.

## 3 Definition of terms, symbols and abbreviations

### 3.1 Terms

- **mandate:** a business's private instruction to its own agent: which acts, which price room, until when. It stays
  in the business's software and is never sent in a deal (4-01). Its form is a closed ODRL profile (11.2).
- **mandate version:** the bytes of one policy of a mandate that its approvers approved (11-08, 11.2-01).
- **mandate digest:** the name of a mandate version: `obt-mandate:sha256:` and the base64url of the SHA-256 of its
  bytes (11.2-02).
- **halt:** a mandate version with one prohibition, no assignee, no constraint and no permission, which keeps the
  approvers of the version it replaces: from its time, every answer is `no` (11.2-27).
- **fixed check:** the function that gives the answer `yes`, `no` or `ask` for a step from the bytes of a mandate
  version, the step and the logged facts only, and nothing else (11-09, 11.2).
- **log:** the kept steps and the decision record of a business's software (11.3).
- **decision record:** the chained entries a business's software writes for each version, fact, check, approval,
  signing and lapse (11.3-02, 11.3-03).
- **export:** the mandate versions, approval records, kept steps and decision record that a business gives a party it
  chooses (11.3-06, 11.3-07).
- **replay:** the fixed check run again over an export (11.3-08).
- **agent:** software acting for a business. An agent that sells for a business is its purveyor; an agent that buys
  for it is its procurer.
- **the business's software:** software that holds a holder key of the business's Business Key (Part 1), keeps its
  mandate, and signs for it.
- **outside agent:** an agent outside that software, which cannot sign with the business's key.
- **Agent Permit, permit:** a credential of the type `https://openbusinesstrust.eu/vct/permit/v0`: a signed statement
  that one outside agent may act for one business, for these acts, until this date. It holds no amount.
- **signer (of a permit):** the issuer that issues it on the business's approval (7.1), or the business itself, with
  its holder key (7.2).
- **act:** one thing a permit lets its agent do (5.5).
- **approver:** a person whose passkey a mandate version names as one that may approve versions and steps for the
  business (11.2-10, clause 12).
- **approval record:** the record of one approval made with a passkey (clause 12).

### 3.2 Abbreviations

- **AP2:** the Agent Payments Protocol.
- **IRI:** Internationalized Resource Identifier (RFC 3987).
- **ODRL:** Open Digital Rights Language (W3C).
- **JCS:** JSON Canonicalization Scheme (RFC 8785).
- **KB-JWT:** key binding JWT (RFC 9901).
- **RP ID:** relying party identifier (WebAuthn).
- **TS12:** the EU Digital Identity Wallet's technical specification of the e-mandate.
- **UP, UV:** the user present and user verified flags of a WebAuthn assertion.

## 4 General concepts

### 4.1 The mandate and the power to represent

- **The mandate is private.** It is a business's instruction to its own agent, and it stays in the business's own
  software. It is never sent in a deal, and the other side never sees it, so no checker of a deal reads it. For
  software that can show how it decided, its single form is that of clause 11.2.
- **What crosses is signed by the business.** An agent that works inside its business's software does not sign for the
  business itself. Before a quote, an offer, an order or an acceptance leaves, the software checks it against the
  mandate (clause 11). Only then does the software sign it, with the business's holder key (Part 1, `cnf`), for this
  one receiver, now (Part 4). Each such step of a deal is a deal step (Part 11). Whether a signed step binds the
  business is for the law that governs the deal (Part 11, OBT-TRM-4-05).
- **The Agent Permit is for an agent outside that software.** It says that this agent may act for this business:
  these acts, until this date. It never holds an amount. The agent holds the key it names.

| Id | Requirement |
| --- | --- |
| OBT-PMT-4-01 | A mandate shall never be sent to the other side of a deal, nor published. No OBT document that crosses in a deal shall carry a mandate, a part of one, or a limit from one. An export (11.3) shall go only to a party the business chooses, and in a dispute to the court or the arbiter only, never to the other side (11.3-07). [PRIV] |
| OBT-PMT-4-02 | A permit shall hold no amount, price, limit, budget or count of deals. How much an agent may spend is the business's own (its mandate) and the payment service's (for example, AP2's payment mandates). A checker refuses a permit whose members hold one (5.1-02); `ts12.purpose` holds none by its signer's duty (5.6-04). [SEC] |
| OBT-PMT-4-03 | A permit is not a qualified attestation of a power to represent (eIDAS Annex VI [i.6]), and shall not be issued, presented or relied on as one. Who may sign for a company needs a qualified source (clause 10.3). |

### 4.2 Actors

- **Business:** holds its Business Key, keeps its mandate in its own software, and signs, or lets its issuer issue, a
  permit for an outside agent.
- **The business's software:** checks each step against the mandate and signs it (clause 11).
- **Outside agent:** holds its permit and the key the permit names; shows both in a call (Part 4).
- **Signer of the permit:** the issuer, on the business's approval (7.1), or the business (7.2).
- **Checker:** an API, a seller, a payment service or the other side of a deal, that checks a call or a step.

### 4.3 Two ways to act for a business

```
Business Key (Part 1)          the mandate (private)                Present (Part 4)
"who the business is"   ──▶    in the business's software:   ──▶    a quote, an offer or an order, signed
 held by the business           acts, price room, dates              with the business's key, for this
                                never sent                           receiver, now

                               Agent Permit (Part 2)                  an agent outside that software:
                               "this agent may act for it:   ──▶    its permit, and a signature with the
                                these acts, until this date"         permit's key, for this receiver, now
                                held by the agent, no amount
```

### 4.4 Where it is used

| Context | Who shows what | Who checks it | What the check answers |
| --- | --- | --- | --- |
| A paid MCP tool call or API call (a VAT API, a supplier's catalogue) | The buyer's software: its Business Key and a signature with it; or an outside agent: its permit and a signature with the permit's key (Part 4) | The API | Which business pays |
| An agent checkout (UCP, a web shop's agent endpoint) | The buyer's side, as above | The seller's checkout | That a real, checked business buys: the facts the seller's VAT decision needs, each with its source. Whether the seller may regard the buyer as a taxable person is for Reg. 282/2011 Art. 18 (Part 3, OBT-RCP-5.9-06) |
| A negotiation between agents (A2A): a purveyor and a procurer | Each side: each step of the deal, signed with its business's key or a permit's key (Part 11) | The other side | That each signed price or text was signed with the key of the business it names. Whether it binds that business is for the law of the deal (Part 11, OBT-TRM-4-05). No limit crosses |
| An invoice an agent issued for its business | The issuer, in the receipt (`made_by`, `checks[app_may_issue]`) | The buyer, an auditor, a financier | That the issuer checked that the app may issue for the business |
| A payment an agent starts (AP2, x402, a bank's agent API) | The buyer's side, as above | The payment service | Which business pays. How much an agent may pay is the business's own (its mandate) and the payment service's |

The European Business Wallet proposal [i.7] asks for a "valid, auditable and revocable authorisation". The business's
signature, or its permit, is that authorisation, in the EU wallet format.

The AI Act [i.8] asks that "the natural persons concerned are informed that they are interacting with an AI system,
unless this is obvious" (Art. 50(1)). The Act does not ask an agent to say whom it acts for. A signed step or a permit
says that.

The mandate and a log of each signed act stay with the business, for its own audit (11-05).

### 4.5 What a permit states, and what it does not

A permit states:

- its signer and its type;
- its technical dates and its own dates (`adm_nbf`, `adm_exp`);
- the agent's key and the connected app;
- the business it acts for, by its Business Key, with the facts a checker needs from it (country, legal form; the tax
  id only when shown);
- the acts, from a closed list;
- the same permit in the words of the EU e-mandate;
- how the business approved it;
- and its status entry.

A permit does not state:

- an amount, a price, a limit or a budget (4-02);
- the mandate or any part of it (4-01);
- who the person behind the business is;
- or a power to represent the business in law (4-03).

## 5 Data model

### 5.1 General rules

| Id | Requirement |
| --- | --- |
| OBT-PMT-5.1-01 | Part 3 clause 5.1 shall apply with "receipt" read as "permit", except OBT-RCP-5.1-03 (a permit holds no money), OBT-RCP-5.1-06 (a permit names no code-list edition; its country codes are those of Part 1 Annex A.1), OBT-RCP-5.1-10 (a permit's two levels are those of 5.1-04) and, for `ts12.purpose` alone, OBT-RCP-5.1-08 (5.6-04). |
| OBT-PMT-5.1-02 | A checker shall refuse a permit with a member the present document does not define. A new member comes with a new version of the type (Part 0 principle C2). [SEC] |
| OBT-PMT-5.1-03 | Part 1 OBT-KEY-5.1-03 to 5.1-05 apply with "key" read as "permit", and the key's two levels (5.1-06) read as the permit's (5.1-04): an absent member states nothing; dates and times are UTC and real, and `iat`, `nbf`, `exp`, `adm_nbf` and `adm_exp` are before 10000-01-01; a rule reads a member only in its form. |
| OBT-PMT-5.1-04 | The permit's claims shall be in two levels (Part 0 clause 9.1). The top level holds `iss`, `iss_reg_id`, `vct`, `vct#integrity`, `iat`, `nbf`, `exp`, `adm_nbf`, `adm_exp`, `cnf`, `status` and `subAttrs` (and `_sd_alg` as signed). These are registered claims, the names of SD-JWT VC, and the claims of ETSI TS 119 472-1 [1] that the permit uses by their names (`iss_reg_id`, `adm_nbf`, `adm_exp`, `subAttrs`). Whether `subAttrs` takes ETSI's own form is open (5.4-01). The claim `obt` shall hold OBT's own members: `rev_id`, `agent`, `acts`, `ts12` and `approval`. A checker shall refuse a member at the other level (5.1-02). [SEC] |

### 5.2 The frame

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `iss`, `iss_reg_id` | C | OBT-PMT-5.2-01 | A permit an issuer issued (7.1): as Part 1 OBT-KEY-5.2-01. A permit the business signed (7.2): both shall be absent. |
| `vct` | M | OBT-PMT-5.2-02 | It shall be `https://openbusinesstrust.eu/vct/permit/v0`, with `vct#integrity` (clause 6.3). Once a permit is issued under it, its type metadata file shall never change: a change of its text shall come with a new `vct` (as Part 1 OBT-KEY-5.2-02). |
| `iat`, `nbf` | M | OBT-PMT-5.2-03 | `nbf` shall equal `iat`. |
| `exp` | M | OBT-PMT-5.2-04 | It shall be after `iat` and at most 366 days after it; not before `adm_exp`; for a permit an issuer issued, not after the end of the seal certificate's validity. |
| `adm_nbf`, `adm_exp` | M | OBT-PMT-5.2-05 | The permit's own dates: the agent may act for the business from `adm_nbf` to `adm_exp`, both included. `adm_nbf` shall not be before `iat`, and `adm_exp` shall be after `adm_nbf`. |
| `cnf` | M | OBT-PMT-5.2-06 | It shall hold `jwk`: the agent's public key [16], EC P-256, with exactly the members `kty`, `crv`, `x` and `y`, whose `x` and `y` are a point of the curve. The agent is the subject and the holder: it holds the private key. The key shall not be the holder key of the Business Key that `sub_id` names. [SEC] |
| `status` | M | OBT-PMT-5.2-07 | It shall hold `status_list` only (Part 3 clause 9.1), into a list of permits (clause 9). |
| `rev_id` | M | OBT-PMT-5.2-08 | It shall be as Part 1 OBT-KEY-5.2-07. |
| `_sd_alg` | O | OBT-PMT-5.2-09 | It shall be as Part 1 OBT-KEY-5.2-08: `sha-256`, or absent (then SHA-256); a checker shall refuse any other value. |

### 5.3 `agent`

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `agent.app` | M | OBT-PMT-5.3-01 | It shall be the signer's identifier of the connected app: 3 to 64 ASCII letters, digits, `_` or `-`, the form of Part 3 `made_by.app`. It shall be one identifier for the app, whatever business it serves: never a customer number (Part 1 OBT-KEY-4-06). [PRIV] |
| `agent.client_id` | M | OBT-PMT-5.3-02 | It shall be the agent's OAuth client identifier, from its sign-in token: 1 to 255 characters of the pattern of Annex A.1. |

### 5.4 The business: `subAttrs`

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `subAttrs` | M | OBT-PMT-5.4-01 | It shall be a list of exactly one entry: the business the agent acts for, an entity other than the subject. One permit shall name one business. An agent that serves several holds one permit for each. **[open: design]**: the names `subAttrs`, `sub_id` and `attrs` are to be checked against ETSI TS 119 472-1's attributes of an entity other than the subject. |
| `subAttrs[0].sub_id` | M | OBT-PMT-5.4-02 | It shall be the key digest of that business's Business Key (Part 1 OBT-KEY-6.4-01). |
| `subAttrs[0].attrs.country`, `.legal_form` | M | OBT-PMT-5.4-03 | Equal to that key's `business.country` and `business.legal_form`. |
| `subAttrs[0].attrs.tax_id` | C | OBT-PMT-5.4-04 | It shall be equal to that key's `business.tax_id`. It shall always be selectively disclosable (6.2-01): every permit shall have it when issued, and its holder may hide it. [PRIV] |

### 5.5 `acts`

| Act | Number | Lets the agent |
| --- | --- | --- |
| `standing` | 1 | Sign a standing step (Part 11) |
| `request` | 2 | Sign a request |
| `quote` | 3 | Sign a quote |
| `offer` | 4 | Sign an offer |
| `order` | 5 | Sign an order |
| `accept` | 6 | Sign an accept |
| `decline` | 7 | Sign a decline |
| `sealed` | 8 | Sign a sealed step (Part 11 clause 11) |
| `issue_invoice` | 9 | Issue an invoice, a credit note or a debit note for the business. Its receipt names the app that made it (Part 3 OBT-RCP-5.4-06) |
| `send_invoice` | 10 | Send an issued document to its buyer |
| `pay` | 11 | Start a payment for the business (AP2, x402 or another rail): the payment service learns which business pays, never how much the agent may pay |
| `sign` | 12 | Sign, with the permit's key, for the business, a document that no other act covers. **[open: design]**: which documents; a signature for a company that needs more than a business's key comes with a qualified permit (10.3) |
| `deliver` | 13 | Sign a deliver step: the business delivered what an agreement names (Part 11 clause 8.7) |
| `confirm` | 14 | Sign a confirm step: the business received what a deliver step states (Part 11 clause 8.7) |

Version 1 (draft): a new version of the type, a draft, adds the act `got`, number 15 (5.5-03). With it, the agent
signs a got note (the business took a step, and when: Part 11 clause 7.1), a refusal note (the business refused a
step, why and when: Part 11 clause 7.2) and a payment note of money it took (Part 11 clause 7.3; a note of money it
sent needs the act `pay`), and collects the steps of a deal at another business's door (Part 4 OBT-PRS-5.1-08). The
holder key always may; no other act lets the agent do any of them. It is not a row of the table above: a permit of
version 0 does not hold it.

| Id | Requirement |
| --- | --- |
| OBT-PMT-5.5-01 | `acts` shall hold 1 to 14 acts of the table, in the order of their numbers, none twice. The numbers are for a later field form; a permit shall carry the words. Version 1 (draft): In the version of the type that has the act `got` (5.5-03), `acts` shall hold 1 to 15 acts. |
| OBT-PMT-5.5-02 | A deal step signed with a permit's key shall be refused when its kind is not in `acts` (8.4-01). A call that asks for an act not in `acts` shall be refused (8.3-04). |
| OBT-PMT-5.5-03 | A new act comes with a new version of the type (5.1-02). Version 1 (draft): The act `got` (15) comes with a new version of the type, a draft. A permit of version 0 shall not hold it. **[open: build]**: the `vct` and the type metadata file of that version (5.2-02, 6.3). |

### 5.6 `ts12`

The same permit in the words of the EU e-mandate [i.3]: its dates, its reference and its purpose.

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `ts12.start_date` | M | OBT-PMT-5.6-01 | It shall be the UTC date of `adm_nbf`. |
| `ts12.end_date` | M | OBT-PMT-5.6-02 | It shall be the UTC date of `adm_exp`. |
| `ts12.reference_number` | M | OBT-PMT-5.6-03 | It shall be `obt-p-` and 6 to 58 base64url characters. A signer shall give one reference to one permit only; a changed permit is a new permit and shall have a new reference. |
| `ts12.purpose` | M | OBT-PMT-5.6-04 | It shall be what the agent may do, in one sentence for people: 1 to 120 characters of the pattern of Annex A.1. It is the only text member: a checker shall show it as data, never act on it, and read the acts from `acts` alone. Its signer shall write no amount, price, limit or budget in it (4-02): a checker cannot find one in free text. [SEC] |

### 5.7 `approval`

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `approval.how` | M | OBT-PMT-5.7-01 | `issuer_connected_apps`: the business's owner approved the agent in the business's account with the issuer (7.1). `holder_key`: the business signed the permit with its holder key (7.2). |
| `approval.time` | M | OBT-PMT-5.7-02 | It shall be when the business approved it: a UTC time to the second, with `Z` (Part 3 OBT-RCP-5.1-04). It shall not be after `iat`. |

## 6 Encoding

### 6.1 Format

| Id | Requirement |
| --- | --- |
| OBT-PMT-6.1-01 | A permit shall be an SD-JWT VC [3] in the compact form of RFC 9901 [2]. As stored and as issued it shall carry no KB-JWT. Shown in a call, it shall carry one, signed with its `cnf` key (8.1, Part 4). Beside a deal step signed with its key, it may carry none: the step's signature proves the key. |
| OBT-PMT-6.1-02 | For a permit an issuer issued, Part 3 OBT-RCP-6.1-02 to -04 and clause 6.2 shall apply (exactly `typ` `dc+sd-jwt`, `alg` `ES256`, `x5c` and `iat` in the header; a checker refuses another member). |
| OBT-PMT-6.1-03 | For a permit the business signed, the header shall have exactly `typ` = `dc+sd-jwt` and `alg` = `ES256`, and no `x5c`, `x5u`, `jwk`, `kid` or `crit`: the signing key is the holder key of the Business Key that `sub_id` names (8.3-01). [SEC] |
| OBT-PMT-6.1-04 | Served by itself, a permit's media type shall be `application/dc+sd-jwt`. |

### 6.2 Selective disclosure

| Id | Requirement |
| --- | --- |
| OBT-PMT-6.2-01 | `subAttrs[0].attrs.tax_id` shall always be selectively disclosable. No other member shall be. [PRIV] |
| OBT-PMT-6.2-02 | Part 3 OBT-RCP-6.3-02 (salts) and 6.3-05 (one disclosure for each hidden member) shall apply. The `_sd` array of `attrs` shall hold exactly 3 digests in every permit: the tax id and two decoys (Part 3 OBT-RCP-6.3-03), so the count shows nothing the holder hid. [PRIV] |
| OBT-PMT-6.2-03 | The signer shall give the agent the permit with every disclosure. |

### 6.3 Type metadata

The type metadata file is `agent-permit-v0/type-metadata.json`, served at the address `vct` names. Its `claims` say
`sd` = `always` for `subAttrs[0].attrs.tax_id` and `never` for every other member, and `mandatory` = true for every
member clause 5 marks M.

The file states at least:

- the acts and their meaning;
- that a permit holds no amount, and that a checker never reads one;
- that the mandate is private;
- that the agent may act from `adm_nbf` to `adm_exp`;
- that a permit is not a qualified power to represent (4-03);
- that `ts12.purpose` is shown as data;
- that a status value a checker does not know means "do not rely".

`agent-permit-v0/type-metadata.mjs` makes the file from the schema and the tables of clause 5, never by hand, and
`--check` fails when the file is not what it makes.

### 6.4 The permit digest

| Id | Requirement |
| --- | --- |
| OBT-PMT-6.4-01 | A permit is named by its digest, as Part 1 OBT-KEY-6.4-01 names a key: `obt-permit:sha256:` and the base64url of SHA-256 over the ASCII of its signed JWT's signing input (its header and payload, the part before the second `.`), 43 characters. It is the same for every presentation of the permit, whatever is disclosed, and for either valid form of its signature. A deal step shall name its permit by it (Part 11 OBT-TRM-5.3-06). |

## 7 Issuance: who signs a permit

### 7.1 A permit an issuer issues

| Id | Requirement |
| --- | --- |
| OBT-PMT-7-01 | An issuer shall issue a permit only for a business that is its own customer, on the approval of that business's owner, given in the business's account with the issuer (`approval.how` = `issuer_connected_apps`). It shall never take that approval from the agent's own session. [SEC] |
| OBT-PMT-7-02 | The issuer shall seal the permit with its seal, as Part 1 has it for a key (6.1-02, clause 10.1). |

### 7.2 A permit the business signs

| Id | Requirement |
| --- | --- |
| OBT-PMT-7-03 | A business may sign a permit itself, with the holder key of a Business Key it holds: a delegation from its key to the agent's key. `sub_id` shall name that Business Key, and `approval.how` shall be `holder_key`. Its own software signs it, after an approver approved it there. |
| OBT-PMT-7-04 | **[open: design]**: ETSI TS 119 472-1 names an issuer by its certificate. Whether it admits an issuer named by a holder key, with no certificate, is not settled. Until it is, a permit the business signed is an SD-JWT VC that might not be an electronic attestation of attributes under that profile. |

### 7.3 Both

| Id | Requirement |
| --- | --- |
| OBT-PMT-7-05 | An agent shall never grant itself a permit. A holder key that the agent's own software holds shall never sign that agent's permit, and the approval shall come from a person of the business, never from the agent. 5.2-06 turns the part a checker can see into a check. [SEC] |
| OBT-PMT-7-06 | The agent shall prove possession of its key at issuance, by a proof over the signer's fresh nonce, as Part 1 OBT-KEY-7-02 has it for a holder key [17]. The signer shall put that key in `cnf`. |
| OBT-PMT-7-07 | Each permit shall get a fresh status index (Part 3 clause 9.4). |
| OBT-PMT-7-08 | When the business disconnects the agent or asks to cancel the permit, the signer shall set the permit's status to invalid and publish at once the list that shows it, without waiting for the current list's `exp`. [SEC] |
| OBT-PMT-7-09 | The signer shall keep each permit's approval and the time of its cancel, at least while the permit is valid, and then as long as it keeps the business's records. [PRIV] |

## 8 Presentation and checking

### 8.1 Presentation

In a call, an outside agent shows its permit with a KB-JWT signed by the permit's `cnf` key. The KB-JWT's `aud` names
the receiver, its `nonce` is the receiver's, and its `obt.call` is the digest of the call. That KB-JWT is the call's
signature (Part 4).

The Business Key that `sub_id` names travels beside the permit, with no KB-JWT (Part 1 OBT-KEY-6.1-01). A key that
carries one there is refused.

With a deal step, the agent signs the step with the permit's key, and the permit and the Business Key travel beside
the step (Part 11 OBT-TRM-6.4-03).

### 8.2 A call signed with the business's key

| Id | Requirement |
| --- | --- |
| OBT-PMT-8.2-01 | The Business Key is valid (Part 1 clause 8.2), by a check that made every step but the key binding, which is 8.2-02 (Part 4 OBT-PRS-6-01 (2)). |
| OBT-PMT-8.2-02 | The key binding, which is the call's signature (Part 4 OBT-PRS-4.1-03), is made with that key's holder key (`cnf`), for this receiver, with this receiver's nonce (Part 4). |

### 8.3 A call by an outside agent

A checker shall take these steps, and shall rely on the call only when all pass:

| Id | Requirement |
| --- | --- |
| OBT-PMT-8.3-01 | The permit's signature. For a permit an issuer issued, Part 1 OBT-KEY-8-01 shall apply with "key" read as "permit": the header (6.1-02); the chain from `x5c` to a certification authority the OBT issuer list names for permits, validated at the time of the check, revocation included; the signature; each disclosure; the claims against Annex A.1 and clause 5; and `vct` with `vct#integrity` against the type metadata. For a permit the business signed: the header (6.1-03), the signature by the holder key of the Business Key that `sub_id` names, each disclosure, the claims and `vct`. |
| OBT-PMT-8.3-02 | The status is valid (clause 9), as Part 1 OBT-KEY-8-02 has it. A value other than 0 means "do not rely". |
| OBT-PMT-8.3-03 | `nbf` is not after now, `exp` is after now, and now is from `adm_nbf` to `adm_exp`. |
| OBT-PMT-8.3-04 | The act asked for is in `acts`. |
| OBT-PMT-8.3-05 | The Business Key whose digest is `sub_id` is valid (Part 1 clause 8.2), and `attrs` equal its `business` members, as far as both show them. The key travels beside the permit with no KB-JWT, so its check makes every step of Part 1 clause 8.2 but the key binding (Part 6 OBT-CHK-5.3-02). A checker that is given the result of a key check that is not complete for another step does not rely on the permit (`key_not_complete`, Part 6 clause 6.9). |
| OBT-PMT-8.3-06 | The KB-JWT, which is the call's signature (Part 4 OBT-PRS-4.1-03), is made with the permit's `cnf` key, for this receiver, with this receiver's nonce, made fresh and accepted once, as Part 1 OBT-KEY-8-04 has it (Part 4). |
| OBT-PMT-8.3-07 | No step reads an amount: a check answers which business speaks and which acts its agent may do, never how much it may spend. |

### 8.4 A deal step signed with a permit's key

| Id | Requirement |
| --- | --- |
| OBT-PMT-8.4-01 | For a deal step (Part 11 OBT-TRM-9-04): the permit passes 8.3-01, 8.3-02 and 8.3-05 at the time the step is received; that time is from `adm_nbf` to `adm_exp` and before `exp`; its permit digest is the step's `permit`; its `sub_id` is the step's `from`; its `acts` hold the step's kind; the step's signature verifies with its `cnf` key; and the step's `until`, when it has one, is not after `adm_exp`. A later checker that cannot repeat the status check for that time relies on the receiver's record of it (Part 11 OBT-TRM-9-04): the receiver keeps, with the step, the status list token it read in that check. Version 1 (draft): a step the receiver got after the time of its signed word for a cancel note of that permit (9.1, Part 11 OBT-TRM-7-25) binds the business by no list: it is no agreement (Part 11 Annex J, `after_cancel_note`). A list in force when the step was received (its `iat` passed, its `exp` not) binds the business until its `exp`, whatever later list it signs, as Part 11 OBT-TRM-10-05 has it for a standing step. A list signed later that shows 1, whatever its `iat`, does not undo a step received while a list in force showed 0. The time the step was received is the receiver's own word: a third party relies on it, and so on the kept list, only with a time stamp of the step (Part 11 OBT-TRM-7-07). A list issued after the time of the check is read when it shows 0: an invalid permit never becomes valid again (9-01), so the permit was valid at that time too. One that shows 1 does not say when the cancel came, so the status at that time is not read. [SEC] |

### 8.5 A document an agent made

| Id | Requirement |
| --- | --- |
| OBT-PMT-8.5-01 | A permit used for a document is judged at the time of the issuer's check of it, as the receipt records it, never at the receipt's `iat` (Part 3 OBT-RCP-5.7-04): that time is from `adm_nbf` to `adm_exp`, and the act (`issue_invoice`) is in `acts`. A document whose check came after `adm_exp` is refused, whatever date it carries. **[open: build]**: Part 3 version 0 names the connected app (`made_by`, `checks[app_may_issue]`); the check `agent_permit` it reserves comes with a later version of Part 3. |

## 9 Status

| Id | Requirement |
| --- | --- |
| OBT-PMT-9-01 | Permits shall have their own status lists, apart from keys and receipts. Each permit shall have one bit: 0 valid, 1 invalid (cancelled, 7-08). An invalid permit shall never become valid again. A permit that only reached its `adm_exp` or its `exp` shall keep 0: its dates end it for every checker (8.3-03). |
| OBT-PMT-9-02 | Part 3 clauses 9.3 (the status list token, with `bits` = 1) and 9.4 (indexes) shall apply. For a permit an issuer issued, Part 3 clause 9.5 shall apply too: on the OBT host its permit lists shall live under its folder's `permits/`. |
| OBT-PMT-9-03 | For a permit the business signed, the list shall be signed with the holder key that signed the permit, and served at an https address the business chooses. The list's header shall have `typ` = `statuslist+jwt`, `alg` = `ES256` and no other member. The header rule of Part 3 OBT-RCP-9.3-01 (its `x5c`), 9.3-03, 9.3-04 and clause 9.5 shall not apply. A checker shall refuse such a list when its `exp` is more than two hours after its `iat`, or its `ttl` is more than its `exp` minus its `iat` (Part 3 OBT-RCP-9.3-02). A list read for longer would let a cancelled permit read valid long after the cancel (7-08). The checker shall read no answer from an expired list, nor from one whose `iat` is more than 300 seconds after its own clock (`list_not_yet`), whatever it shows. So a list the business dated ahead before a cancel never outlives it. A list issued after the time a check is about (a past step) and not more than 300 seconds after the clock is read (8.4-01). The checker shall read a list in this order: the header, `sub`, the token's times (`iat` and `exp` whole numbers from 0 to 253402300799, as each date of a permit (5.1-03), `exp` after `iat`, and a `ttl` that is a positive whole number, Part 3 OBT-RCP-9.3-01), the signature, the two hours, then whether the list has expired, and the list itself last. So a list that does not verify, or that lives more than two hours, is refused even when it has expired, and an expired list gives no answer whatever it holds. A business should let a list of its permits live at most 10 minutes (`exp` at most 600 seconds after `iat`), with a `ttl` of at most 60 seconds: a cancel then reaches every receiver within a minute or so. A shorter life means more signatures with no person present (Part 8 OBT-SEC-6-13). When the business's signing service stops for longer than the life of a list, its permits read "do not rely" until it signs again. A checker shall still hold the two-hour limit. [SEC] |
| OBT-PMT-9-04 | When an issuer stops, Part 3 clause 9.6 shall apply. **[open: build]**: as for keys (Part 1 OBT-KEY-9-03), no checker accepts the standby key yet, so a permit of a stopped issuer gets "do not rely" once its last list expires. |
| OBT-PMT-9-05 | The bound of a cancel (7-08). A receiver that keeps a permit's status list refuses the permit at the latest `ttl` seconds after its last read of the list (Part 3 OBT-RCP-9.3-02). No step binds the business after the `exp` of the last list that showed the permit valid (8.4-01). The business chooses both times when it signs its lists (9-03): they are its risk. [SEC] |

A permit whose Business Key is cancelled fails 8.3-05 without a change to the permit's own status. Every call or step
signed under it fails, and the business need not cancel each permit.

### 9.1 The cancel note (version 1, draft)

A list takes time to reach a receiver. A receiver that keeps a list relies on it for up to its `ttl` (9-05). A cancel
note reaches at once the receivers a business deals with.

| Id | Requirement |
| --- | --- |
| OBT-PMT-9.1-01 | Version 1 (draft): A cancel note shall be a JWS in compact form (RFC 7515) whose header has exactly the members `alg` `ES256` and `typ` `obt-cancel+jwt`. The note's payload shall be I-JSON with exactly `iat` (a NumericDate) and `obt` (Part 0 clause 9.1), an object with exactly `from` (the key digest of the business's Business Key, Part 1 OBT-KEY-6.4-01) and `permit` (the permit digest of the permit it cancels). The note's `typ` names it; it has no version mark of its own. It shall be signed with the holder key of the Business Key that `from` names, and with no other key: no agent cancels a permit, its own or another's. A note is final, as a cancel is (9-01). [SEC] |
| OBT-PMT-9.1-02 | Version 1 (draft): A receiver shall count a note only for a permit whose `sub_id` is the note's `from`: a note of one business never cancels a permit of another business, whatever permit digest it names. [SEC] |
| OBT-PMT-9.1-03 | Version 1 (draft): A receiver shall take a note only from a business whose Business Key it holds. It shall check the note's form, that its `iat` is not more than 300 seconds after its clock, and its signature, and shall read no network. From the time it took it, it shall refuse the permit (`permit_cancelled`) in a call or a step as it arrives, whatever list it holds or reads, and shall read no list for it. [SEC] |
| OBT-PMT-9.1-04 | Version 1 (draft): A receiver shall keep a note for at least the longest life of a list (Part 3 OBT-RCP-9.3-02): after that, no list signed before the note is in force. A note whose `iat` is that long or longer before the receiver takes it changes nothing, and the receiver shall not keep it. A receiver shall keep at most 64 notes of a business; past that it shall answer `busy`, and shall rely on no kept list of that business, until a note leaves its memory. A receiver compares no two clocks: a note it holds counts. [SEC] |
| OBT-PMT-9.1-05 | Version 1 (draft): A cancel note ends no agreement made before the receiver took it, and no open session: an order over a standing step stays an agreement up to its cap (Part 11 clause 12). |
| OBT-PMT-9.1-06 | Version 1 (draft): The reference code is `checkCancelNote` and `makeCancelStore` of `@openbusinesstrust/checker/cancel`, and the option `cancelledAt` of `checkPermit`; its vectors are `fixtures/cancel-vectors.json`. A note travels to a door as Part 4 OBT-PRS-5.1-10 says, and the receiver's got note that names it (Part 11 OBT-TRM-7-25) is the business's proof. **[open: build]**: its forms over MCP and A2A. |

## 10 Trust anchors

### 10.1 A permit an issuer issued

| Id | Requirement |
| --- | --- |
| OBT-PMT-10-01 | Part 1 clause 10.1 shall apply, with "key" read as "permit" and the certification authorities the OBT issuer list names for permits. **[open: build]**: version 0's issuer list names no issuer for permits yet, so a checker finds no listed authority for a permit whose header has `x5c` (6.1-02), and that permit is `unknown_issuer`. |

### 10.2 A permit the business signed

| Id | Requirement |
| --- | --- |
| OBT-PMT-10-02 | Its only anchor is the Business Key that `sub_id` names, checked as Part 1 clause 8.2 says. The permit is as trusted as that key, and fails when that key fails: when the key's verdict is not `valid`, whether `not_valid` or `do_not_rely`, no checker relies on the permit (Part 6 clause 6.9 gives the verdict). |

### 10.3 The qualified profile (not version 0)

A qualified permit would be a qualified electronic attestation of "powers and mandates to represent" (eIDAS Annex VI
[i.6]), issued by a QTSP and checked against an authentic source. It is for the acts that need more than the
business's key: signing for a company (eIDAS Annex VI item 9 and a QTSP). It comes with version 0.5, with the mapping
of Annex E.

## 11 Signing for the business

The software that signs a step for the business is the business's own software, which holds the business's holder
key, or an outside agent's software, which holds its permit's key (clause 8). Either one keeps the mandate the business
gave it and signs each step of a deal for the business. In this clause, "the software" is the one that signs.

Clause 11.1 holds for every such software. Clause 11.2 is the only form of a mandate that OBT defines. A replayable
software (11-16, Annex G) keeps its mandate in that form. Another software may keep its mandate in a form of its own,
and meets 11.1 the same way. Clause 11.3 is the log, the export and the replay. One software keeps a mandate: a
business whose steps are signed by more than one software gives each its own mandate (11-13).

### 11.1 The check

| Id | Requirement |
| --- | --- |
| OBT-PMT-11-01 | The software shall check each step against the business's mandate before it signs it, whichever key it signs with (Part 11 OBT-TRM-7-01; the agent acts within the mandate and its instructions, [i.9] art. 1161.º a)). It signs a step the check answers `yes`, and a step it answers `ask` only after an approver approved it (11-12). When the check answers `no`, it shall sign a `decline`, a step with other terms, or nothing. [SEC] |
| OBT-PMT-11-02 | Silence is never a yes ([i.9] art. 218.º: silence is a declaration only where the law, a usage or an agreement makes it one). When a step needs a person and no approver approved it before the other side's step closes (its `until`), the software shall sign nothing for it, or a `decline` when the mandate says so and the check answers `yes` for that `decline`. It shall never sign an `accept`, an `order` or any other proposal on a person's silence. [SEC] |
| OBT-PMT-11-03 | Only an approver may approve: a person whose account the mandate names for it, such as a second person when the owner is away. |
| OBT-PMT-11-04 | A person approves the step as the software will sign it: what the person approved and what the software signs shall have the same step digest (Part 11 OBT-TRM-6.2-01). [SEC] |
| OBT-PMT-11-05 | The software shall keep, beside the mandate and its versions, a log of each step it checked, with its answer and the mandate version it read, of each step it signed, of each step it held for a person and each that lapsed, and of each step it received with the time it received it (Part 11 OBT-TRM-7-04). They shall stay with the business, for its own audit and to give account of the mandate ([i.9] art. 1161.º d)). [PRIV] |
| OBT-PMT-11-06 | When a session reaches its cap, or its standing step reads "replaced" or "ended" (Part 11 clause 10), the buyer's software shall sign no new order for it until the mandate allows one or an approver approves it. An order already agreed does not change: its session runs to its `until` or its cap (Part 11 OBT-TRM-8.2-04, 10-05). |
| OBT-PMT-11-07 | The software shall sign a part note (Part 11 OBT-TRM-8.8-05) only with the holder key, only after an approver approved that note (11-03, 11-04 with its part digest in the place of a step digest), and log it (11-05): a note lets a third business see who the business is, which no mandate grants by itself. An outside agent shall never sign one. [PRIV] |
| OBT-PMT-11-08 | The software shall read only a mandate version that approvers approved, each with an approval record (clause 12) over its mandate digest that passes 12-07. The mandate digest names the version's exact bytes (11.2-02 for the form of 11.2). The first version shall be approved by an approver it names. A later version shall be approved by approvers that the version it replaces names: one for a halt, and for any other version as many as the replaced version says (`obt:approvalsNeeded` in the form of 11.2). A halt (a version that allows nothing, 11.2-27) changes nothing but its rules. The software shall never make or change a mandate version by itself. [SEC] |
| OBT-PMT-11-09 | The software shall answer `yes`, `no` or `ask` by a fixed check: a function of the bytes of the mandate version in force, the step, and the facts logged before the check (11-15), and of nothing else. The same inputs give the same answer. For a mandate in the form of 11.2, the fixed check shall be the one of 11.2 ([i.9] art. 1161.º a)). [SEC] |
| OBT-PMT-11-10 | A model, or any other reader of text, may change a `yes` into an `ask`. It shall never change a `no` or an `ask` into a `yes`. [SEC] |
| OBT-PMT-11-11 | No text the software receives (a message, a terms document, a tool's answer, a business's name) is an approval, and none changes a mandate. Only an approval record that passes 12-07 approves a step, and only a mandate version that meets 11-08 changes the mandate. [SEC] |
| OBT-PMT-11-12 | The software shall sign a step that the check answers `ask` only after an approval record over that step's digest passes 12-07, for an approver that the answer names. It shall never sign a step that the check answers `no`: a person who wants such a step makes a new mandate version (11-08). [SEC] |
| OBT-PMT-11-13 | One software shall keep a mandate and its running totals, and check and sign the business's proposals under it one at a time, so that two steps never pass the same total at once. [SEC] |
| OBT-PMT-11-14 | From the time a halt is in force, the software shall sign no step for the business, and shall ask the signer of each permit of the business's agents to cancel it at once (7-08). [SEC] |
| OBT-PMT-11-15 | The software shall log each fact from outside the step that the check reads (a Business Key's check, a quote held, an outside rule's answer: 11.3-03) before the check reads it, with its source. The time of the check is the time its `checked` entry logs (11.3-03). [SEC] |
| OBT-PMT-11-16 | A software that claims to be replayable (Annex G) shall keep its mandate versions in the form of 11.2, keep its log as 11.3 says, and give an export (11.3) whose replay gives, for each step it checked, the answer it logged. It may check with any engine of its own. |

How an agent bargains inside its mandate (its tone, its first offer, the order of its steps) is its business's
instruction to it. OBT does not define it, and no check covers it.

### 11.2 The mandate: a closed profile of ODRL

A mandate version is one ODRL 2.2 policy [24] [25] in the closed profile `https://openbusinesstrust.eu/ns/mandate/v0`,
of the profile's own policy subclass `obt:Mandate`. ODRL lets a profile add a policy subclass with constraints that a
processor must understand ([24] clauses 2.1 and 3.3), and lets a subclass require or exclude a member ([i.10] clauses
4.9 to 4.11); a profile does not declare a core term of ODRL forbidden for every policy ([i.10] clause 5). So the limits
below are the limits of `obt:Mandate` and of the rules and constraints it holds. It reads the
Core terms of ODRL (its policy and rule classes, its operators, `conflict` `prohibit`), adopts two terms of the ODRL
Common Vocabulary ([25] clause 4) with their own meaning, `obtainConsent` and `consentingParty`, and adds its own terms
in the namespace `https://openbusinesstrust.eu/ns/mandate/v0/terms#` (the prefix `obt:`), apart from the profile's own
IRI ([i.10] clause 6.1). Where ODRL leaves a meaning open (a set operator over many values, a
value that is not known), this clause gives the profile's own. A member or a term this clause does not list is
refused (11.2-30). The strings
that start with `obt-key:`, `obt-permit:` and `obt-mandate:` are OBT's own identifiers (Part 1 OBT-KEY-6.4-01; here 6.4-01
and 11.2-02), used as IRIs in a policy and never dereferenced. The check fetches nothing. **[open: waits]**: these three schemes
are not registered with IANA; a provisional registration (RFC 7595) is asked at the public release.

| Id | Requirement |
| --- | --- |
| OBT-PMT-11.2-01 | A mandate version is the bytes its approvers approved: one JSON object in UTF-8, I-JSON (RFC 7493: no member name twice in one object, no lone surrogate, no noncharacter), 65536 bytes at most, with at most 32 levels of arrays and objects (the policy itself is the first; RFC 8259 clause 9 lets a reader set such a limit). The check shall read these bytes as they are: no JSON-LD expansion, no RDF, no canonical form, and no fetch of a context or a profile. Bytes that are not this shall be `bad_json`. [SEC] |
| OBT-PMT-11.2-02 | Its mandate digest shall be `obt-mandate:sha256:` and the base64url, 43 characters with no padding, of the SHA-256 of those bytes. An approval record (clause 12), a log entry (11.3) and a later version (`obt:replaces`) shall name the version by it. |

The policy has exactly these members:

| Member | Id | Form |
| --- | --- | --- |
| `@context` | OBT-PMT-11.2-03 | A list of exactly two strings, in this order: `http://www.w3.org/ns/odrl.jsonld` and `https://openbusinesstrust.eu/ns/mandate/v0.jsonld`. Compared as strings, never fetched. |
| `@type` | OBT-PMT-11.2-04 | `obt:Mandate`: a subclass of the ODRL Policy class, disjoint with every other subclass but `Set` ([24] clause 3.3). |
| `uid` | OBT-PMT-11.2-05 | `urn:uuid:` and a version 4 UUID (RFC 9562 [28]) in lower case, drawn from a cryptographically secure random source for each version. So a mandate digest tells nothing of the rules. [PRIV] |
| `profile` | OBT-PMT-11.2-06 | The one string `https://openbusinesstrust.eu/ns/mandate/v0`. A processor that does not know a profile stops ([24] clause 3.2), so a version names this profile only. |
| `conflict` | OBT-PMT-11.2-07 | `prohibit`: a prohibition wins over a permission ([24] clause 2.10). |
| `assigner` | OBT-PMT-11.2-08 | The key digest of the business's Business Key (Part 1 OBT-KEY-6.4-01). It is shared by every rule of the policy ([24] clause 2.7.1). |
| `obt:replaces`, `dct:replaces` | OBT-PMT-11.2-09 | `obt:replaces`: the mandate digest of the version this one replaces; `dct:replaces`: that version's `uid` ([24] clause 2.8), read as an IRI (the profile's context gives it `@type` `@id`). Both absent in the first version, both present in every later one. |
| `obt:approvers` | OBT-PMT-11.2-10 | A list of 1 to 16 approvers, none twice. An approver has exactly: `uid`, the JWK thumbprint URI (RFC 9278 [26]), with SHA-256, of its `obt:publicKey`; `obt:method`, its approval method, `passkey` in version 0 (clause 12); `obt:publicKey`, the passkey's public key as a JWK with exactly `kty` `EC`, `crv` `P-256`, `x` and `y`; `obt:origin`, the origin of the business's own software; and `obt:rpId`, its RP ID (12-07). [PRIV] |
| `obt:approvalsNeeded` | OBT-PMT-11.2-11 | `1` or `2`, and not more than the number of approvers: how many approvers of this version approve any later version that is not a halt (11-08). |
| `obt:onSilence` | OBT-PMT-11.2-12 | `decline` or `nothing`: what the software signs when no approver approves a step in time (11-02). It signs a `decline` only when the check answers `yes` for it, else nothing. |
| `permission`, `prohibition` | OBT-PMT-11.2-13 | Lists of rules (11.2-14). Each may be absent; together they hold 1 to 64 rules. |

A rule has exactly these members (ODRL [24] clause 2.6):

| Member | Id | Form |
| --- | --- | --- |
| `uid` | OBT-PMT-11.2-14 | The policy's `uid`, `#`, and a name of 1 to 32 characters, each `a` to `z`, `0` to `9` or `-`. No two rules share a name, and no rule shares a name with a constraint, so a name in `because` names one thing. A constraint's `uid` is its rule's `uid`, `.`, and the constraint's name, formed the same way: so each constraint is its own node in RDF, and one limit keeps one name in every rule it is in. Two constraints share a name only when they are the same limit, every member but `uid` equal. |
| `target` | OBT-PMT-11.2-15 | `https://openbusinesstrust.eu/ns/mandate/v0/terms#step`: the step the software would sign. A request to an evaluator names the same target ([i.11]: a request's target is the rule's target). |
| `action` | OBT-PMT-11.2-16 | `obt:sign`: to sign the step for the business, a profile action included in `use` ([24] clause 3.3). The check draws no inference from an action. |
| `assignee` | OBT-PMT-11.2-17 | Optional. A party, written `{ "@type": "Party", "uid": <IRI> }` as ODRL writes one ([24] clause 2.3), with no other member. Its `uid` is a permit digest (6.4-01) or the address below. A permit digest: the rule is read for a step signed with that permit's key, so it names the agent that holds that key. `https://openbusinesstrust.eu/ns/mandate/v0/terms#own`: the rule is read for a step signed with the holder key. Absent: for every step. The signer of a step is the one the step names: its `permit`, or the holder key when it names none; a checker reads it from the step, never from its caller. |
| `constraint` | OBT-PMT-11.2-18 | Optional: a list of 1 to 32 constraints (11.2-20), which all hold for the rule to hold ([24] clause 2.5). A rule with no constraint always holds. |
| `duty` | OBT-PMT-11.2-19 | In a permission only, optional: a list of exactly one duty with exactly `action` `obtainConsent` and `consentingParty`, the `uid` of one approver of this version ([25] clauses 4.4.31 and 4.3.5: "to obtain verifiable consent"). An approval record (clause 12) of that approver is that consent: when 11.2-25 gives `ask`, it names that approver in `consent`. ODRL reads a duty with two consenting parties as two duties, both to be fulfilled ([24] clauses 2.6.5 and 2.7): so "any one of these approvers" is one permission for each of them. |

A rule's `assignee` and the policy's `assigner` name a permit and a Business Key by digest: exact, and never used for
another. So a renewed permit or a renewed Business Key needs a new mandate version, and a new `assignee` widens the
mandate (11-08).

A constraint has exactly `uid` (its rule's `uid`, `.`, and its name: 11.2-14), `leftOperand`, `operator` and
`rightOperand`, and `unit` for a money left operand. It has no `dataType`, `status`, `rightOperandReference` or logical operand; none of them is needed,
and each is a second way to state a value or a fetch.

| Id | Requirement |
| --- | --- |
| OBT-PMT-11.2-20 | `leftOperand` shall be one of the table below, and `operator` one its row allows. `rightOperand` shall be one value, in the form its left operand takes, one way only: money and `obt:quantity` `{ "@value": "<decimal>", "@type": "xsd:decimal" }`; `obt:checkTime` `{ "@value": "YYYY-MM-DDThh:mm:ssZ", "@type": "xsd:dateTime" }`; a whole number from 0 to 999999999, with no leading zero, `{ "@value": "<digits>", "@type": "xsd:integer" }`; a party, an account or a rule (`obt:counterparty`, `obt:payTo`, `obt:outsideRule`) `{ "@id": "<IRI>" }`, as ODRL names a party; every other a string. For `isAnyOf`, `isNoneOf` and `isPartOf` the one value shall be a list of 1 to 64 entries, none twice, each in that form, written `{ "@list": [ ... ] }` as ODRL writes a list ([24] clause 2.5.2): so an RDF reader reads one list, typed values and IRIs, never many values or plain text. A constraint shall have no `dataType`: the type is in the value. `unit` shall be present exactly for a money left operand: `http://publications.europa.eu/resource/authority/currency/` and a code of the EN 16931 currency list (Part 11 OBT-TRM-5.3-13) [27]. **[open: design]** Version 1 (draft): no left operand reads the account digests of Part 11 OBT-TRM-8.3-10; a business limits bank transfers by its own payment software. |

In this table, the terms of a step are those of the step an `accept` answers (Part 11 OBT-TRM-8.3-02), and the step's
own for every other kind. Empty is the empty set, a known value. Money is a decimal string with the decimals of the
step member it compares with (two, or six for `obt:unitPrice`).

| Left operand | Operators | Value |
| --- | --- | --- |
| `obt:stepKind` | `isAnyOf`, `isNoneOf` | The step's `kind` |
| `obt:counterparty` | `isAnyOf`, `isNoneOf` | The step's `to`; empty for a `standing` step |
| `obt:amount` | `eq`, `lt`, `lteq`, `gt`, `gteq` | Money: the price of the terms the step binds the business to (11.2-21). The profile's own term: ODRL's `payAmount` ([25] 4.5.16) is the amount of a payment, an `xsd:decimal` |
| `obt:unitPrice` | `eq`, `lt`, `lteq`, `gt`, `gteq` | Money: the terms' `unit_price`; 0 when they carry none |
| `obt:cap` | `eq`, `lt`, `lteq`, `gt`, `gteq` | Money: the terms' `cap`; 0 when they carry none |
| `obt:currency` | `isAnyOf`, `isNoneOf` | The terms' `currency`; empty when they carry none |
| `obt:quantity` | `eq`, `lt`, `lteq`, `gt`, `gteq` | The terms' `quantity`, as a decimal string of six decimals; empty when they carry none |
| `obt:unit` | `isAnyOf`, `isNoneOf` | The terms' `unit`; empty when they carry none |
| `obt:paymentDays` | `eq`, `lt`, `lteq`, `gt`, `gteq` | The terms' `payment_days`; empty when they carry none |
| `obt:validity` | `eq`, `lt`, `lteq`, `gt`, `gteq` | The step's `until` minus its `iat`, in seconds; empty when it has no `until` |
| `obt:governingLaw` | `isAnyOf`, `isNoneOf` | The terms' `governing_law`; empty when they carry none |
| `obt:paymentMeans` | `isAnyOf`, `isNoneOf`, `isPartOf` | The terms' `payment_methods` entries, each written as its `means`, or for a token as `token`, a space and its `asset`; empty when they carry none |
| `obt:payTo` | `isAnyOf`, `isNoneOf`, `isPartOf` | The `pay_to` of the terms' token entries; empty when they carry none |
| `obt:termsDigest` | `isAnyOf`, `isNoneOf` | The terms' `terms.digest`; empty when they carry none |
| `obt:termsForm` | `eq`, `neq` | The terms' `terms_form`; empty when they carry none. The right operand is `obt-text-1` |
| `obt:checkTime` | `lt`, `lteq`, `gt`, `gteq` | The logged time of the check (11-15), compared with a right operand of the form `YYYY-MM-DDThh:mm:ssZ`. The profile's own term: ODRL's `dateTime` ([25] 4.5.6) takes an `xsd:dateTime` |
| `obt:quotesHeld` | `eq`, `lt`, `lteq`, `gt`, `gteq` | The number of different businesses among the senders of the `quote`s that the check's `quotes` fact lists (11.3-03), counting only a sender whose Business Key check passed (a `key_check` fact `pass`), and only a quote still open at the time of the check (its `until` not reached, Part 11 OBT-TRM-8.4-04). Keys that the fact's `same_business` names as one group are one business; with no group, each key is a business by itself. A sender that is the mandate's `assigner`, or in its group, is the business itself and is not counted. |
| `obt:monthTotal`, `obt:dayTotal` | `lt`, `lteq` | Money: 11.2-22 |
| `obt:monthCount`, `obt:dayCount`, `obt:hourCount` | `lt`, `lteq` | 11.2-22 |
| `obt:outsideRule` | `eq` | The logged answer of the outside rule whose https URI is the right operand (11.2-24) |

| Id | Requirement |
| --- | --- |
| OBT-PMT-11.2-21 | `obt:amount` is, for a `quote`, an `offer` or an `order`: its `amount`; for a session order, its `cap`. For an `accept`: the value of the step it answers. For a `standing`, `request`, `decline`, `deliver` or `confirm` step: 0, in every currency. The check cannot derive it for a `sealed` step, for a `quote` or `offer` with no `amount`, and for an order over a standing step with neither `amount` nor `cap`. A money value is in the terms' `currency`; 0 is in every currency. |
| OBT-PMT-11.2-22 | A step of the business that commits it to pay is an `offer` or an `order` it signs, or an `accept` it signs of a `quote` (a buyer's steps, Part 11 OBT-TRM-5.2-03). Such a step counts from its check, signed or not: each such step whose `checked` entry (11.3-03) says `yes` or `ask`, under any version of the mandate, from that entry on, until a `lapsed` entry for it; once it is signed it counts always, and a `lapsed` entry never frees it. A step counts once, however many times it was checked, at the logged time of its latest check that said `yes` or `ask` before this check in the record. "Before" is by the record's order (11.3-02), not by the time alone: of two entries of one second, the later reads the earlier, never the other way. A `lapsed` entry takes the step out of every check after it in the record, and out of no check before it. A step signed on a logged `no`, or signed with no check, is in no total: it is a breach itself (11.3-08). A step that waits for an approval so holds its amount: two steps that wait cannot both pass a total that only one fits. `obt:monthTotal` is the sum of the `obt:amount` of each step that counts whose time is in the same calendar month (UTC) as this check's logged time, this step included when it is one; a session order counts at its `cap` in full (Annex C.3). `obt:dayTotal`: the same for the calendar day (UTC). A counted step in another currency than the constraint's `unit` is not added, but when the step under check commits to pay a non-zero amount in another currency the total is one the check cannot derive (11.2-23); a counted step whose `obt:amount` the check cannot derive makes the total one it cannot derive. `obt:monthCount`, `obt:dayCount` and `obt:hourCount` are the number of steps that count in the same month, the same day, and the hour that ends at this check's logged time t (a time after t minus 3600 and not after t), this step included when it is one. In version 0 a step counts always, also when its deal closed with no agreement. [SEC] |
| OBT-PMT-11.2-23 | Each left operand gives a set of values: one value is a set of one; `obt:paymentMeans` and `obt:payTo` may give more; empty gives none. ODRL defines its set operators over one value; this profile's own meaning: `isAnyOf` holds when at least one value is in the right operand's list, `isNoneOf` when none is, and `isPartOf` when every value is. `eq`, `neq`, `lt`, `lteq`, `gt` and `gteq` compare the one value with the right operand. Over the empty set, `isAnyOf` is false, `isNoneOf` true, `isPartOf` true, and every comparison false. Money shall be compared as whole numbers of its smallest decimal, never as a floating-point number; `obt:quantity` as whole numbers of millionths. A value the check cannot derive (11.2-21, 11.2-22, money in another currency than the constraint's `unit`, an outside rule with no logged answer): in a permission the constraint does not hold, in a prohibition it holds. So what the check cannot see makes the answer stricter. ODRL's formal semantics assumes every value is known ([i.11]): this rule is the profile's own. [SEC] |
| OBT-PMT-11.2-24 | An outside rule is a constraint with the left operand `obt:outsideRule`, the operator `eq` and, as right operand, an absolute https URI (RFC 3986 [30]) of 1 to 512 characters with no space, which names a rule of another maker; two outside rules are the same when their URIs are the same string. It holds only when a logged fact gives that rule's answer `pass` for this step (11-15). It shall be in a permission only, so it can only stop a permission from holding: an outside rule makes an answer stricter, never looser. [SEC] |
| OBT-PMT-11.2-25 | The check reads the rules whose `assignee` is the signer of the step (the permit the step's `permit` names, or `#own` when it names none) or that have none. Its answer is: (1) `no` when a prohibition holds; (2) else `yes` when a permission with no duty holds; (3) else `ask` when one or more permissions with a duty hold, and the answer's `consent` names the approver of each, sorted; (4) else `no`: what no rule permits is not permitted (a closed world). Each `ask` needs its own approval of its own step digest (11-12). The order of the rules and of the constraints in the bytes changes no answer. [SEC] |
| OBT-PMT-11.2-26 | With its answer the check shall give `because`: for a `no` by a prohibition, the names of the prohibitions that held; else the names of the constraints that did not hold in the nearest permission with no duty: of those the check reads (11.2-25) whose `obt:stepKind` constraints hold (or that have none), the one with the fewest constraints that did not hold, and of two with as many the one whose `uid` sorts first. Each name once, sorted. With no such permission, `because` shall be empty. |
| OBT-PMT-11.2-27 | A halt is a mandate version whose rules are exactly one prohibition, with no `assignee` and no constraint, and no permission. Its `assigner`, `obt:approvers`, `obt:approvalsNeeded` and `obt:onSilence` shall be those of the version it replaces: a halt changes the rules only, so the one approver who may halt cannot also name new approvers. From the time it is in force (11.3-03), every answer is `no` (11-14). One approver of the version it replaces approves it (11-08); a later version that is not a halt ends it. [SEC] |
| OBT-PMT-11.2-28 | `agent-permit-v0/mandate-profile.mjs` makes three files from this clause's tables: the profile document (Turtle), the JSON-LD context, and a page for people. The profile IRI `https://openbusinesstrust.eu/ns/mandate/v0` answers with the page for people, which has one anchor for each term, its local name (so `https://openbusinesstrust.eu/ns/mandate/v0/terms#amount` lands on `obt:amount`), and names the other two as its alternates. The profile document is at `https://openbusinesstrust.eu/ns/mandate/v0.ttl`, the context at `https://openbusinesstrust.eu/ns/mandate/v0.jsonld`. The document gives each term with a definition ([24] clause 3.3 recommends one) and the profile's SKOS collections of the terms it uses ([i.10] clause 6.3), and describes its resources, each with its role and its media type ([i.11]). The check never fetches any of them. The profile changes only with a new IRI. |
| OBT-PMT-11.2-29 | The reference code is `checkMandate(bytes, { rules })` (the form of a version) and `checkMandateStep(mandate, question)` (the answer) of `@openbusinesstrust/checker/mandate`, with the data rules of `@openbusinesstrust/checker/mandate-rules`. The step in `question` is given by its members, as the text names them (Part 0 clause 9.1); a payload as signed, which holds `obt`, is the caller's error (a TypeError), never read as a step with no members. Their vectors are Part 6 clause 6.10's. |
| OBT-PMT-11.2-30 | The form of a version shall answer `ok` or one code: `bad_json` (11.2-01); `unknown_term`, for a member name, an action, a left operand or an operator that neither this profile nor ODRL 2.2 defines; and `bad_member`, for every other refusal (a term of ODRL or of this profile where this clause does not allow it, a member that is missing, a value this clause does not allow). When both of the last two apply, `unknown_term`. The reference code also answers `no_rules` when its caller gives it no data rules. |

The rules an approval table holds become permissions: one with no duty for what the software signs alone, then one
with a duty for each approver of each group above it. A rule whose breach is a `no` goes into each of them.
A choice between two limits (a target, or a limit with enough quotes, Annex C.2) is two permissions. Annex C.10 is an
example.

### 11.3 The log, the export and the replay

The log has two parts (11-05): the kept steps, which Part 11 OBT-TRM-7-04 asks each side to keep, and the decision
record, the software's own entries. They are two objects, so that the kept steps of a deal can be shown without the
decision record. The decision record and the mandate never cross in a deal (4-01).

The decision record and the export are not credentials and never cross in a deal. So Part 0 principle A1's credential
stack does not apply to them. They use I-JSON and SHA-256 only.

| Id | Requirement |
| --- | --- |
| OBT-PMT-11.3-01 | The kept steps shall be a list of `{ "step", "at" }`: each step the business sent or received, as its compact JWS, and `at`, the NumericDate when it sent or received it, in the order it sent or received them. |
| OBT-PMT-11.3-02 | The decision record shall be a list of entries, each one line of UTF-8 I-JSON with no line feed inside it. Entry 1 shall have `seq` 1. Each later entry shall have the next `seq`, an `at` not before the one of the entry before it, and `prev`: `sha256:` and the base64url of the SHA-256 of the bytes of the entry before it. So an entry changed or taken out breaks the chain after it. [SEC] |
| OBT-PMT-11.3-03 | Each entry shall have exactly `seq`, `prev` (from entry 2), `at` (a NumericDate by the software's clock), `event`, and the members its kind lists here. `mandate`, with `mandate` (a mandate digest): the version is in force from `at` until the next `mandate` entry; the `mandate` entries shall name the versions in the order of the chain, from the first, none skipped. `fact`, with `step` (the step digest of the step to check), `fact` and its members. A `key_check` fact has `key` (a key digest) and `result` (`pass` or `fail`). A `quotes` fact has `quotes` (a list of 1 to 64 step digests of `quote`s) and, when the software matched senders as one business (Part 11 OBT-TRM-8.7-06), `same_business`: 1 to 32 groups, each of 2 to 64 different Business Key digests, each the sender of a listed quote or the `assigner`, with no key in two groups. The software shall match the senders as businesses before it logs a `quotes` fact: keys it does not group count as different businesses. An `outside_rule` fact has `rule` (its URI) and `result` (`pass` or `fail`). `checked`, with `step`, `mandate`, `answer`, `because` and, for `ask`, `consent`: its `at` is the time of the check. `approved`, with `step` and `approval`: `sha256:` and the base64url of the SHA-256 of the approval object's bytes (12-02). `signed`, with `step`. `lapsed`, with `step` and `then`, the `obt:onSilence` of the version in force: no approver approved in time (11-02). |
| OBT-PMT-11.3-04 | The software shall write an entry before it acts on it: each `fact` before the `checked` entry that reads it, the `checked` entry before the `signed` one, and for an `ask` the `approved` entry before the `signed` one. A step it never signs has a `checked` entry and, for an `ask` no approver approved in time, a `lapsed` one. The software may also log `lapsed` for any other step it checked and will not sign, so that the step counts in no later total (11.2-22). A lapsed step shall never be signed. Each step the business sends shall have a `signed` entry. [SEC] |
| OBT-PMT-11.3-05 | The software should take a qualified electronic time stamp (eIDAS Article 3(34), 41(2) and 42), in the form of RFC 3161 as ETSI EN 319 422 profiles it, over each mandate version, and from time to time over the last entry of its decision record. Its message imprint shall be the SHA-256 of the version's bytes, or of the entry's bytes. Without one, the times of a decision record are the business's own clock. A time stamp is checked as Part 3 checks one. The replay shall not read it. The software should renew each of these time stamps in the same way as Part 3 OBT-RCP-7-10. The imprint of a renewal is the SHA-256 of the version's bytes, or of the entry's bytes, followed by the DER bytes of each earlier time stamp of that version or entry, in order. [SEC] |
| OBT-PMT-11.3-06 | An export shall be one I-JSON object with exactly `type` (`obt-mandate-export-1`); `mandates`, every version from the first, in the order of the chain, each the base64url of its bytes; `approvals`, the approval records (12-05) of those versions and of the steps the export covers, without the bytes shown; `kept`, the kept steps it covers; `record`, the entries from entry 1, each a JSON string holding its exact bytes, or, for an entry left out, `{ "left_out": <its digest> }`, never a `mandate` entry; `timestamps`, the time stamps it has (11.3-05), possibly none; and, when there, `not_sent`: the signing input (BASE64URL of the header, `.`, BASE64URL of the payload) of each step that the software checked `yes` or `ask` and the business never sent (one that lapsed, or still waits), each once, at most 65 536 of them, each at most 65 536 characters, so every step that counts in a total (11.2-22) is in the export; and, when there (version 1, draft), `notes`: the other side's got notes and refusal notes (Part 11 7.1, 7.2) for steps of the export that the business sent, each in its compact form, at most 65 536 of them, each at most 65 536 characters; a note of another deal shall stay out, as an entry of another deal does (11.3-07). A replay of version 0 shall answer `bad_export` for an export that carries `notes`. |
| OBT-PMT-11.3-07 | The business shall give an export only to a party it chooses: its auditor, its insurer, a court or an arbiter. The other side of a deal never gets one: in a dispute, the business gives it to the court or the arbiter only, with every entry of other deals left out. An export shall never be published. An approval object in an export may name the digests of steps of other deals, and a left-out entry shows that an entry was there: that much an export shows of other deals. A step in `not_sent` was never sent to anyone: the export shows it to its own receiver only. [PRIV] |
| OBT-PMT-11.3-08 | The replay takes an export and nothing else, and refuses or answers in this order. For 11.3-11 only, it also takes the keys the reader gives, so its codes and its verdict depend on the export alone. (1) The export meets Annex A.4, each kept step meets Part 11 9-02, else `bad_export`. (2) Each version meets 11.2, names the one before it by `obt:replaces` and `dct:replaces`, and a halt keeps the members 11.2-27 names, else `bad_mandate`. (3) Each version is approved as 11-08 says, by records that pass 12-07, and in force from the time its last needed approver approved; a `mandate` entry names a version the export holds; else `version_not_approved`. (4) The decision record keeps 11.3-02 and 11.3-03 (the chain, `seq`, `at`, the order of `mandate` entries, every version put in force, a fact before its check, a lapsed `then`), else `bad_record`. A `signed` entry names a kept step whose `from` is the `assigner` of the version in force, else `bad_export`. A `checked` entry that says `yes` or `ask` names a step that the export keeps or lists in `not_sent`, a step is never both, and each text of `not_sent` is a step that meets Part 11 9-02, else `bad_export`. A step of `not_sent` counts in a total as a kept step does. (5) For each `signed` entry: a `checked` entry came before it, and the step did not lapse, by a `lapsed` entry before or after the `signed` one, else `breach`; the version that entry names was in force when it was checked and when the step was signed, else `version_not_in_force`; the step's `iat` is within 300 seconds of the check, and each listed quote is a kept `quote` of another business received before the check, and `same_business` names no key twice, no key that sent no listed quote and is not the `assigner`, and no sender of a listed quote in the `assigner`'s group, else `fact_mismatch`; an `accept` of a step the export lacks is `not_checked`. (6) When the version in force reads a total or a count and the replay cannot know it, the step is `not_checked`: a step that counts (11.2-22) in a window the version reads is an `accept` whose answered step the export lacks (its money is unknown), or an entry before the check is left out. In that state, what the record itself shows stays a `breach`: a logged `no` that was signed, and a logged `ask` signed with no approval of an approver it named, when no entry between the check and the signing is left out. Else the replay computes the totals and counts from the kept steps and the `checked` entries as 11.2-22 says, runs the check of 11.2 again, and compares the answer, `because` and `consent` with the logged ones, else `answer_mismatch`. So an honest export that leaves out the entries of other deals (11.3-07) is `not_checked`, never `answer_mismatch`. (7) A `no` is `breach`. A `yes` or an `ask` is `not_checked` when an entry between its check and its signing is left out, or when an outside rule decided it (the answer or its `consent` changes when each outside rule's logged answer is `fail`). Else a `yes` is `ok`, and an `ask` is `approved` when an `approved` entry before the `signed` one names an approval record over the step digest that passes 12-07 for an approver the answer named, else `breach`. (8) A kept step the business sent with no `signed` entry is `breach`. [SEC] |
| OBT-PMT-11.3-09 | The replay's codes, per step: `ok`, `approved`, `breach`, `not_checked`, `fact_mismatch`, `answer_mismatch`, `version_not_in_force`. Its verdict shall be `breach` when a step is `breach`, `fact_mismatch`, `answer_mismatch` or `version_not_in_force`; else `not_checked` when a step is; else `ok`. An export it refuses shall get that refusal's code as its verdict: `bad_export`, `bad_mandate`, `version_not_approved` or `bad_record`. It shall name the first version's approvers, so a reader can hold those keys against the persons of the business. It shall read no network and hold no key of its own: the keys of 11.3-11 are the reader's. |
| OBT-PMT-11.3-10 | The reference code is `replayMandate(export, { rules, signerOf })` of `@openbusinesstrust/checker/mandate-replay`, with the data rules of `@openbusinesstrust/checker/mandate-rules`; `signerOf` gives the reader's key for a note's signer (11.3-11). It also answers `no_rules` when its caller gives it none. Its vectors are Part 6 clause 6.10's. |
| OBT-PMT-11.3-11 | Version 1 (draft): The replay also says what each step the business signed rests on beyond the business's own record: `got_note` when a got note of the other side for that step (Part 11 7.1) passes, `refusal_note` when a refusal note (7.2) passes, else `own_word`, with the reason: `no_note`, `note_not_checked` (the reader gives no key for the note's signer) or `note_refused` (a note for the step does not pass). A note passes when it meets its own check (Part 11 7.1, 7.2) and names the step and its two parties; its signature verifies with a key the reader gives for the other side (the reader's own trust in that side's Business Key or Agent Permit, never a key the export carries); that key had not ended at the note's time; and the note's time is not more than 300 seconds before the step's `at` among the kept steps. Of a got note and a refusal note that both pass, Part 11 7-19 decides with the times the notes state, since the export holds no time at which the business got either: a `final` refusal decides; after a refusal whose word is `again`, a got note whose stated time is later counts (the step came again and was taken), else the refusal decides. Of several got notes for a step the latest is read; of several refusal notes the first `final` one in the order of `notes`, else the latest. For each total or count that a step's check read (11.2-22), the replay says how many of the steps it counts rest on each. It gives no counts for a step whose code is `not_checked`. It marks a total incomplete (`complete` false) when an entry before the check was left out or a step in the total's window is an accept of a step the export lacks (the two cases of 11.3-08 (6)). The work an export can ask for is bounded: a note text is read once; the first 8 notes for one step, in the order of `notes`, are read further; a note is held to its own form and to the step's parties before the reader is asked for a key; the reader is asked at most once for each note read that far (so at most 8 times for one step); and a note is checked once. A note that backs no step is named, with its place in `notes` and the first code that applies, in this order: `note_twice` (the same text again), `not_a_note` (also a note whose payload is not in the two levels of Part 0 clause 9.1); for a note of a step of the result, `too_many_notes`, the code of the note's own form (Part 11 7.1, 7.2), `wrong_parties`, `no_signer`, the code of the note's own check, `signer_ended`, `before_send`; and `no_such_step` for a note of no step the business sent in the result (a step the business got is none). This changes no code and no verdict of 11.3-09: a step that rests on the business's own word is no breach. |

What a replay shows, and what it does not:

- It shows that each step of the export the business signed fits a mandate version that the approvers' passkeys
  approved, or an approval of that step by a passkey the version names. It does not show who holds those passkeys.
  The first version names them itself, so software that holds the log could start a new chain with passkeys of its
  own. A reader holds the first version's approvers (11.3-09) against the persons of the business. A qualified time
  stamp over the first version (11.3-05) fixes when it existed. Who may bind the business in law is a qualified fact
  (10.3).
- A software passkey passes 12-07 as a device passkey does: an approval shows a passkey, not a person in front of it.
- Without a qualified time stamp, the times of a decision record are the business's own clock.
- A step signed by software that skipped the check is found by a replay. A version left out of the export with its
  entry is found only when another copy of the decision record, or a time stamp of its last entry, is compared. So is
  a change of the last entry, which no later entry names, or of the entries after the last time stamp with their
  digests made again.
- The business itself decides which quotes are for the same need. A replay checks each listed quote, not the
  grouping.
- It reads no kept step's signature and holds no key of its own: it takes each kept step as the export gives it
  (11.3-08 (1) checks its form only). So a business can list quotes it signed itself, under keys of its own, as quotes
  of another business. A reader that relies on a kept step, above all a listed quote, checks it by Part 11 clause 9
  itself. It also holds the Business Key of the step's sender against the business the quote is said to come from.
- The only signature of another party it reads is the other side's note for a step (11.3-11), with a key the reader
  gives. Without the notes, every step rests on the business's own word. The replay shows that the mandate allowed
  each step, not that the other side got it. A step that the business never logged and never showed is seen only in
  the other side's own record.
- A note is the word of the business the step was sent to. A business can send steps to a shell of its own. So a
  reader holds the business that a note's `by` names against the one the step should have gone to, as for a listed
  quote. A got note is the other side's word, so for a payment it is the payee's own; a third party's word is a sealed
  receipt (Part 3).
- An outside rule's own answer is not checked: such a step is `not_checked`.

## 12 The approval record

An approval record is how an approver approves a mandate version (11-08), a step the check answers `ask` (11-12), or a
part note (11-07). The person's passkey signs a digest of exactly what the person approved. The record stays with the
business. It is evidence for the business's own audit, for a replay (11.3), or for a dispute.

### 12.1 The approval object

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-01 | An approval object shall have exactly three members. `steps`: a list of 1 to 16 entries, in the order of the bytes of `step`, none twice, each with exactly `step` (the step digest of a step the person approved, Part 11 OBT-TRM-6.2-01, the part digest of a part note the person approved, Part 11 OBT-TRM-8.8-03, or the mandate digest of a mandate version the person approved, 11.2-02: the prefix tells them apart) and `shown` (`sha256:` and the base64url of the SHA-256 of the bytes the software showed the person for that step: the terms document, or a page it made from the step and the document; for a part note, a page it made from the note and the facts the key presentation shows; for a mandate version, a page it made from the version). `time`: a NumericDate [23] from 0 to 253402300799 (the last second of the year 9999), when the person approved, by the clock of the business's software. `type`: `obt-approval-1`. |
| OBT-PMT-12-02 | Its exact form shall be its JCS serialization (RFC 8785 [22]) in UTF-8. Its members are integers and ASCII strings with no character JSON escapes, so that form is the object written with no white space, its members in the order `steps`, `time`, `type`, and each entry's in the order `shown`, `step`: `{"steps":[{"shown":"sha256:...","step":"sha256:..."}],"time":1801306800,"type":"obt-approval-1"}`. |
| OBT-PMT-12-03 | The challenge shall be the SHA-256 of those bytes: 32 bytes. No server makes it, so a person may approve while the software is not in touch with the other side. |

### 12.2 The assertion and the record

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-04 | The software shall ask an approver's passkey for a WebAuthn assertion [21] with that challenge, with user verification required, for the relying party of the business's own software, where the passkey is registered for the approver's account with ES256 (COSE algorithm -7) only. |
| OBT-PMT-12-05 | The approval record shall hold the approval object's bytes, the credential id, the authenticator data, the client data JSON, the signature, and the bytes shown for each step. The business shall keep it with its mandate and its log (11-05). It shall never be sent in a deal: no OBT document of a deal shall carry it. An export carries it, without the bytes shown (11.3-06, 11.3-07). [PRIV] |
| OBT-PMT-12-06 | The software shall read a mandate version, sign a step the check answers `ask`, or sign a part note, only after an approval record passes 12-07 for that version, step or note (11-07, 11-08, 11-12). |
| OBT-PMT-12-09 | The bytes shown for a step (`shown`, 12-01) shall be a page that the business's own software makes, never a document of the other side alone. For a step that makes an agreement or answers one, the page shall show, before any text of a terms document: the plain members of the agreed terms (Part 11 OBT-TRM-8.3-02; for an `accept`, those of the step it accepts, as an `accept` carries none of its own), each amount with its currency, and every `pay_to` entry; and the other side's identifiers as its checked Business Key shows them, beside the identifier that the business's software holds for that business from a source of its own (its record of the supplier or the customer, the contract, the order), and whether they are equal; for the first payment to a business, the page shall show that no such identifier is held, when none is. A `valid` key shows that the other side is a business. Only that comparison shows that it is the business the approver means. When one approval covers more than one step (12-01: up to 16), the page shall show each step's members apart, and the sum of the amounts for each currency. So an amount in a terms document that differs from the step's is seen beside the step's own. [SEC] |

### 12.3 Checking a record

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-07 | A checker of an approval record for one step is given the approver's registered public key, the origin of the business's own software, and its RP ID (by default the origin's host name, with no port). It shall hold the step approved only when all these pass. (1) The approval bytes are the form 12-02 gives of an object that meets 12-01. (2) The client data JSON is UTF-8 JSON with no member name twice in one object (RFC 7493 clause 2.3); its `type` is `webauthn.get`; its `challenge` is the base64url of the SHA-256 of the approval bytes; its `origin` is the given origin; its `crossOrigin` is absent or false. (3) The authenticator data's RP ID hash is the SHA-256 of the RP ID, and its flags say UP and UV. (4) The signature, in the DER form WebAuthn gives for ES256, verifies under the registered public key (COSE algorithm -7), over the authenticator data followed by the SHA-256 of the client data JSON. (5) The step digest of the step, the part digest of the part note (Part 11 OBT-TRM-8.8-03), or the mandate digest of the mandate version (11.2-02) asked about is the `step` of an entry of `steps`. (6) For a step, `time` is not before its `iat`; a part note and a mandate version have no time to compare. A mandate version is asked about by its bytes (11.2-01). A JWS whose header is the header of Part 11 OBT-TRM-8.8-05 is asked about as a part note, by its part digest; a JWS whose header is a JSON object that holds that `typ` and is not that header is no step and no part note; each other JWS is asked about as a step, and its payload is read as a step's is (Part 11 OBT-TRM-9-01). When the checker holds the bytes shown for that step, their digest is the entry's `shown`. [SEC] |
| OBT-PMT-12-08 | The reference code is the function `checkApproval(record, step, { publicKey, origin, rpId })` of the reference checker package (`@openbusinesstrust/checker/approval`), which takes the steps of 12-07 and answers a code for each way a record fails. `step` is a step or a part note as its compact JWS, or `{ mandate: <the version's bytes> }`. Its vectors are Part 6 clause 6.7's, and for a mandate version clause 6.10's. |

### 12.4 Limits

- The passkey's own prompt does not show the terms: the software's screen does, and `shown` names what it showed.
- One record is one approver. A step that the check answers `ask` is approved by the one approver its duty names
  (11.2-19): version 0 has no rule that asks two approvers for one step, as `obt:approvalsNeeded` does for a new
  mandate version (11.2-11). **[open: design]** Two approvers for a step.
- A record proves that the holder of the passkey approved, after the passkey verified its user. It does not prove that
  the person may bind the business: that power is a qualified fact (version 0.5, clause 10.3).
- A record shows nothing to the other side, and it does not change whether a step is an agreement (Part 11 clause 8).
- The challenge is the digest of what the person approves (12-03), so that an approval needs no server. WebAuthn asks
  for a random challenge, and this one is not random. A replayed assertion approves only the same object again, which changes
  nothing.
- The check reads neither the backup flags of the authenticator data nor its signature counter: it keeps no
  registration to compare them with, and runs with no server.

## 13 Security considerations [SEC]

| Threat | Control |
| --- | --- |
| An agent claims to act for a business | Inside the business's software: the signature with the holder key (8.2). Outside it: the permit, its status and dates, and a signature with its key for this receiver (8.3) |
| A permit read as a spending limit | A permit holds no amount (4-02); one that holds one is refused (5.1-02) |
| An agent grants itself a permit | The approval comes from a person of the business (7-01, 7-05); the agent's key is never the holder key (5.2-06) |
| A stolen agent key | The business cancels the permit at once (7-08); its dates end it (8.3-03) |
| The agent keeps its key after the permit ends | The dates and the status govern (8.3-03); a document is judged at the issuer's check (8.5-01) |
| The business's key is cancelled | Every permit that names it fails 8.3-05, and every call signed with it fails 8.2-01 |
| A replayed call | The receiver's nonce and audience, and a signature over the call (8.3-06, Part 4) |
| Words in `ts12.purpose` that instruct an AI agent | Shown as data, never acted on; the acts come from `acts` (5.6-04) |
| An agent signs beyond its mandate | The business's software checks each step first (11-01); an outside agent acts only within its acts and dates (Part 8 T18) |
| A step signed because no one answered | Silence is never a yes (11-02) |
| An approval moved to another step | The challenge covers each step digest; a checker asks for the step in the list (12-01, 12-07) |
| An approval taken on another site | The origin and the RP ID in the check (12-07) |
| A forged permit the business signed | The signature by the holder key of the Business Key that `sub_id` names (8.3-01, 10-02) |
| Text claims an approval ("pre-approved by the owner" in a terms document, a message, a name) | Text is never an approval (11-11); only a record that passes 12-07 approves, and the check reads no text (11.2) |
| A model reads a limit as met | The fixed check decides (11-09); a model may only turn a `yes` into an `ask` (11-10) |
| The software makes or widens its own mandate | A version is read only with approvers' records over its digest (11-08); any later version needs `obt:approvalsNeeded` approvers; a halt needs one, and keeps the approvers it replaces (11.2-27) |
| A mandate changed after its approval | The digest covers its bytes (11.2-02); a changed byte fails 12-07 (5) |
| A limit an approver lifts for one step | A `no` is never signed (11-12); a person who wants the step makes a new version, which the replay shows |
| Two steps pass the same budget at once | One running total, one step at a time (11-13); a replay finds the second (11.2-22) |
| One purchase split into many small ones | Counts per hour, day and month (11.2-22) |
| A step the check cannot see into (a sealed step, a price with no amount, another currency) | The answer gets stricter (11.2-23) |
| An outside rule that would widen a mandate | Allowed in a permission only, so it only narrows (11.2-24) |
| The software keeps signing after a person stops it | A halt (11.2-27): every answer `no`, and the permits cancelled at once (11-14) |
| A log edited or cut after the fact | The decision record is chained and its times never go back (11.3-02); a qualified time stamp fixes a time (11.3-05); a sent step with no `signed` entry is a breach (11.3-08) |
| An approver's passkey stolen, or held by the software itself | An approval shows a passkey, not a person (11.3, what a replay shows). The business registers its approvers' passkeys on its own people's devices, and a replay names the first version's approvers for a reader to check (11.3-09). A qualified approval method comes with version 0.5 (10.3) |
| Software that skips the check | Found by a replay (11.3-08) |

## 14 Privacy considerations [PRIV]

- The mandate is never sent (4-01), and a permit shows no price room.
- A permit names the business by its key digest. It names the business's tax id only when the agent shows it
  (6.2-01), with decoys so that a hidden tax id leaves no trace (6.2-02).
- One permit links the calls its agent makes with it (its key, its signature, its `rev_id`).
- `agent.app` names the app, never a customer number (5.3-01).
- The log of signed acts and the approval records stay with the business (11-05, 12-05).
- A mandate version names its approvers by their passkeys' public keys, origins and RP IDs (11.2-10). These are
  personal data of persons, in the mandate and in an export. An export goes only to a party the business chooses, and
  to the other side only in a dispute about its deal, with every other deal left out (11.3-07).
- A mandate's `uid` is random, so its digest tells nothing of its rules (11.2-05).
- The issuer is never asked about one permit: a checker fetches the status list whole (Part 3 OBT-RCP-8-01).

## Annex A (normative): schema and code lists

### A.1 Schema

`agent-permit-v0/permit-v0.schema.json` (JSON Schema 2020-12): the claims after disclosure processing, in their two
levels (5.1-04), as Part 1 Annex A.1. The tax id may be hidden, so it is optional there. The schema's patterns are read
as Part 1 OBT-KEY-5.1-04 says.

The rules a schema cannot state are a checker's own:

- 5.1-01 and 5.1-03, as they apply;
- 7-03 (`holder_key` for a permit the business signed: the header shows the signer);
- 5.2-03, 5.2-04, 5.2-05, 5.2-06 (not the holder key) and 5.2-08;
- 5.4-03, and 5.4-04 (equal to the key);
- 5.5-01 (the order of the acts);
- 5.6-01 to 5.6-03, and 5.7-02;
- clause 8.

The example permit (`agent-permit-v0/example-claims.json`) validates against the schema. Part 6 clause 6.9 gives the
test vectors of a permit the business signed: valid variants, and broken copies each refused by one step.

### A.2 Code lists

| List | Values |
| --- | --- |
| `acts` | `standing` 1, `request` 2, `quote` 3, `offer` 4, `order` 5, `accept` 6, `decline` 7, `sealed` 8, `issue_invoice` 9, `send_invoice` 10, `pay` 11, `sign` 12, `deliver` 13, `confirm` 14 |
| `approval.how` | `issuer_connected_apps`, `holder_key` |
| `subAttrs[0].attrs.legal_form` | As Part 1 Annex A.2: `sole_trader`, `company`, `other_legal_person` |
| `subAttrs[0].attrs.country` | The ISO 3166-1 alpha-2 codes of Part 1 Annex A.1 |
| The approval object's `type` | `obt-approval-1` |

Version 1 (draft): the draft version of the type adds `got` 15 to the code list of `acts` (5.5-03).

### A.3 The mandate version

`agent-permit-v0/mandate-v0.schema.json` (JSON Schema 2020-12): the structure of the bytes of a mandate version (clause
11.2), read as I-JSON with no JSON-LD processing.

The rules a schema cannot state are a checker's own:

- 11.2-01 (the bytes, at most 65536);
- 11.2-10 (each approver's `uid` is the thumbprint of its key, none twice);
- 11.2-13 (at most 64 rules);
- 11.2-14 (each rule's name after the policy's `uid`, each constraint's after its rule's; no two rules, and no rule and
  constraint, share a name; two constraints share one only as the same limit);
- 11.2-19 (`consentingParty` names approvers of the version);
- 11.2-20 (each left operand's operators, right operand and unit);
- 11.2-24 (an outside rule in a permission only).

The example mandate (`agent-permit-v0/example-mandate.json`) validates against the schema.

### A.4 The decision record entry and the export

`agent-permit-v0/mandate-record-entry-v0.schema.json`: one entry of a record (11.3-03), one schema per `event`.
`agent-permit-v0/mandate-export-v0.schema.json`: an export (11.3-06).

The rules a schema cannot state are the replay's own:

- 11.3-02 (`seq` from 1, `prev` from entry 2, the chain);
- 11.3-04 (the order of the entries);
- each entry string as one line of I-JSON in UTF-8.

The mandate's code lists are:

- the left operands and operators of 11.2-20's table;
- the kinds of Part 11 clause 5.2;
- the currencies of the EN 16931 currency list of edition v17b, as Part 11 5.3-13 reads it;
- the units of the EN 16931 unit list of the same edition, as Part 11 5.3-15 reads them;
- the countries of Part 1 Annex A.1.

## Annex B (informative): example

`agent-permit-v0/example-claims.json`: a permit an issuer issued for the example sole trader of Part 1 (made up: the
names, numbers and keys are not real), on its owner's approval in its account with the issuer. Its agent may quote,
order, accept, and issue and send invoices, from 10 January to 31 March 2027. It shows the claims after disclosure
processing, with the tax id disclosed. `sub_id` is the key digest of the example sole trader in Part 11 Annex A, and
`cnf` a P-256 public key whose private key was thrown away. `vct#integrity` pins `agent-permit-v0/type-metadata.json`.

Example approval records are the checker's approval vectors (Part 6 clause 6.7). Permits the business signed, valid
and broken, are the checker's permit vectors (Part 6 clause 6.9).

<!-- begin example permit: made by spec/examples-in-text.mjs; never edit by hand -->

**As a person reads it.** Try it: [the Agent Permit tab](https://openbusinesstrust.eu/#try-permit) of the OBT page.

| Field | Value |
| --- | --- |
| The business | the Business Key `obt-key:sha256:fBifI3FB…`; country `PT`, legal form `sole_trader`, tax number `PT123456780` |
| Agent | app `app_3k9q`, client id `cl_7Hn2Qw9xZ4` |
| Acts | `quote`, `order`, `accept`, `issue_invoice`, `send_invoice` |
| May act from / May act until | 10 January 2027, 10:30 UTC to 31 March 2027, 23:59:59 UTC |
| Mandate words (TS12) | "Quote, invoice and buy for the business", 10 January 2027 to 31 March 2027, reference number `obt-p-7Q4K2M` |
| Approval | `issuer_connected_apps`, 10 January 2027, 10:30 UTC |
| Issuer registration number | `VATPT-000000000` |
| Valid from / Valid until | 10 January 2027, 10:30 UTC to 10 April 2027 |
| Agent key | a public key, EC P-256: only the holder of its private key can show it |
| Status | place 88 on the list at https://openbusinesstrust.eu/status/issuer-example/permits/1 |

**As software reads it** (the claims after disclosure processing, the tax number disclosed; from `agent-permit-v0/example-claims.json`).

```json fold
{
  "iss_reg_id": "VATPT-000000000",
  "vct": "https://openbusinesstrust.eu/vct/permit/v0",
  "vct#integrity": "sha256-iIHkVBOqmi3S6IpjI4zF96JA+s03+1MEGCUH3wsVBHs=",
  "iat": 1799577000,
  "nbf": 1799577000,
  "exp": 1807315200,
  "adm_nbf": 1799577000,
  "adm_exp": 1806537599,
  "cnf": {
    "jwk": {
      "kty": "EC",
      "crv": "P-256",
      "x": "QO2UDEfYuk79dOlcjeb6iVbMnXUxpeCaJBoGLvzwgh8",
      "y": "8tzxSocVhNRJ8bfiNx3kOA8irqhCxILChh4XKqpHYdA"
    }
  },
  "status": {
    "status_list": {
      "idx": 88,
      "uri": "https://openbusinesstrust.eu/status/issuer-example/permits/1"
    }
  },
  "subAttrs": [
    {
      "sub_id": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg",
      "attrs": {
        "country": "PT",
        "legal_form": "sole_trader",
        "tax_id": "PT123456780"
      }
    }
  ],
  "obt": {
    "rev_id": "8261807092322174268",
    "agent": {
      "app": "app_3k9q",
      "client_id": "cl_7Hn2Qw9xZ4"
    },
    "acts": [
      "quote",
      "order",
      "accept",
      "issue_invoice",
      "send_invoice"
    ],
    "ts12": {
      "start_date": "2027-01-10",
      "end_date": "2027-03-31",
      "reference_number": "obt-p-7Q4K2M",
      "purpose": "Quote, invoice and buy for the business"
    },
    "approval": {
      "how": "issuer_connected_apps",
      "time": "2027-01-10T10:30:00Z"
    }
  }
}
```

<!-- end example permit -->

## Annex C (informative): the mandate's words

The normative form of a mandate is clause 11.2: a closed ODRL profile, checked by the fixed check. This annex keeps the
words behind it, how they map to 11.2, and an example.

| Word of this annex | In clause 11.2 |
| --- | --- |
| `at_most`, `at_least` | A constraint with `lteq` or `gteq` |
| `one_of`, `none_of` | A constraint with `isAnyOf` or `isNoneOf` (`isPartOf` when every entry must be allowed) |
| `equals` | A constraint with `eq` |
| `ask`, a rule whose breach asks a person | A permission with an `obtainConsent` duty that leaves that rule out |
| `target`, `quotes_at_least` | Two permissions: one with the target as its limit, one with the higher limit and `obt:quotesHeld` |
| `time_window` | Two constraints over `obt:checkTime` |
| `budget` | A constraint over `obt:monthTotal` or `obt:dayTotal`; a count over `obt:monthCount`, `obt:dayCount`, `obt:hourCount` |
| approvers (C.5) | `obt:approvers` and `consentingParty` |
| when no one answers (C.6) | `obt:onSilence` |
| rules over the text of the terms (C.4) | `obt:termsDigest` and `obt:termsForm` only; a model's reading of the text is never part of the check (11-10) |

### C.1 Rule kinds

| Kind | Meaning | Over |
| --- | --- | --- |
| `at_most`, `at_least` | A range: a price not over or not under an amount, payment within a number of days at most | `amount`, `unit_price`, `cap`, `quantity`, `payment_days`, the length of validity (`until` minus `iat`); a discount share has no form in 11.2 yet |
| `one_of` | An allowed list | `kind`, `currency`, `governing_law`, `unit`, the payment means, the token assets, the accounts a token price is paid to (`pay_to`), the other business by its key digest, terms documents by digest; "any business with a valid Business Key" and single clauses have no form in 11.2 yet |
| `none_of` | A refused list | The members of `one_of` |
| `equals` | One value | `negotiable` (no form in 11.2 yet), `terms_form` |
| `ask` | A person decides | A permission with an `obtainConsent` duty (11.2-19); a term the mandate does not name gives `no`, never `ask` (the closed world of 11.2-25) |

Over the field form of a step (Part 11 Annex D), each of these kinds is a check a circuit can run later.

### C.2 Rules over the deal's state

| Kind | Meaning |
| --- | --- |
| `quotes_at_least` | At least N quotes, from N different businesses whose Business Keys the software checked, for the same request, before an order |
| `time_window` | No order before, or after, a given time |
| `target` | At or under the target, sign at once; between the target and the `at_most` limit, only when the `quotes_at_least` or `time_window` rule that the target names holds |

### C.3 A budget

`budget`: a total for a period. In clause 11.2 it is `obt:monthTotal` or `obt:dayTotal`, and a count of deals is
`obt:monthCount`, `obt:dayCount` or `obt:hourCount` (11.2-22). The software keeps the running totals with the mandate
(11-13):

- a total counts each step that commits the business to pay: its `offer`s and `order`s, and its `accept`s of a
  `quote`;
- a session order counts at its `cap` in full, so the total is never under the net the business may come to owe (a
  cap and a budget are both before VAT);
- the period is the calendar month or day in UTC, or the last hour, by the logged time of each step's check;
- in version 0 a step always counts, even when its deal closed with no agreement.

### C.4 Rules over the text of the terms

From the safest to check:

- the plain members of a step (Part 11 clause 5.3), each by a range or a list;
- terms documents by their digest (`obt:termsDigest`): an allowed list a person of the business read and allowed once,
  and a refused list. A clause-level list needs a clause form, which comes with a later version;
- wording a model reads. A model can be wrong, so its reading is never part of the check: it may only turn a `yes`
  into an `ask` (11-10).

When the terms break a rule, the check answers `no` or `ask` as the mandate says (11.2-25). For a `no` the software
signs a `decline`, a step with other terms, or nothing. It never asks a person to lift a `no` (11-12).

### C.5 Who may approve

A mandate version names its approvers (11.2-10): a second person for when the owner is away. A permission with a duty
names the approver whose approval makes it hold, with one permission for each approver of a group (11.2-19). An
approval approves one step and changes no mandate: a document a person wants to allow every time goes into a new
mandate version (11-08, 11-11).

### C.6 When no one answers

Every mandate version says what the software signs when no person approves in time (`obt:onSilence`, 11.2-12): a
`decline`, when the check answers `yes` for it, or nothing; never an `accept`. Before that, the software may ask for
more time, with no reason (Part 11 clause 8.4).

### C.7 What a mandate names first

Some terms touch what OBT itself reads, and a mandate names them first:

- the payment terms and the payment method (they go on the invoice);
- the place and the date of the supply (facts of the VAT decision, Part 3);
- the counterparty (its Business Key).

### C.8 Pay per use

For a session (Part 11 clause 12), a mandate holds:

- a unit price at most;
- a cap for a session and one for a period;
- the sellers and the governing laws it allows;
- the payment means it allows (a token by its network and asset);
- `ask` above a cap or when a seller's standing step is replaced (the terms changed).

The software checks all of it once, before it signs the order. Each payment after that is inside the order and its cap.

### C.9 Rules and tactics

A mandate rule is a yes or no the software checks before it signs. A tactic (the tone, the first offer, the order of
the steps) is the business's instruction to its agent, outside OBT, and no check covers it. A rule whose breach costs
money belongs in the mandate. A matter of style is an instruction.

### C.10 An example mandate, with its answers

This is the mandate of the buyer of Part 11 Annex A, in the form of clause 11.2. It is an example: the names, the keys
and the limits are made up. `agent-permit-v0/example-mandate.json` holds it, and `example-mandate-cases.json` the
cases below. `check-example-mandate.mjs` computes the answers with the reference check (11.2-29), from these two files
and from the steps of `signed-terms-v0/examples.json`.

Its constraints, each written once and named; a money constraint's `unit` is the euro's IRI:

| Name | Left operand | Operator | Right operand |
| --- | --- | --- | --- |
| `free-kinds` | `obt:stepKind` | `isAnyOf` | `request`, `decline`, `confirm` |
| `offer` | `obt:stepKind` | `isAnyOf` | `offer` |
| `deal` | `obt:stepKind` | `isAnyOf` | `accept`, `order` |
| `session-kind` | `obt:stepKind` | `isAnyOf` | `order` |
| `not-session` | `obt:cap` | `eq` | 0.00 |
| `session` | `obt:cap` | `gt` | 0.00 |
| `currency` | `obt:currency` | `isAnyOf` | `EUR` |
| `law` | `obt:governingLaw` | `isAnyOf` | `PT`, `DE` |
| `means` | `obt:paymentMeans` | `isAnyOf` | `card`, `bank_transfer`, one euro e-money token (by its CAIP-19 asset) |
| `clean-text` | `obt:termsForm` | `eq` | `obt-text-1` |
| `price` | `obt:amount` | `lteq` | 1100.00 |
| `target` | `obt:amount` | `lteq` | 1000.00 |
| `quotes` | `obt:quotesHeld` | `gteq` | 2 |
| `days` | `obt:paymentDays` | `gteq` | 14 |
| `dates-from`, `dates-until` | `obt:checkTime` | `gteq`, `lteq` | 2027-01-01T00:00:00Z, 2027-12-31T23:59:59Z |
| `unit` | `obt:unit` | `isAnyOf` | `MIN` |
| `unit-price` | `obt:unitPrice` | `lteq` | 0.150000 |
| `sellers` | `obt:counterparty` | `isAnyOf` | the seller's key digest |
| `terms` | `obt:termsDigest` | `isAnyOf` | the stream terms, version 1 |
| `session-cap` | `obt:cap` | `lteq` | 30.00 |
| `month` | `obt:monthTotal` | `lteq` | 50.00 |

The first five of its permissions have no duty. Each of the last eight has an `obtainConsent` duty that names one
approver: the owner, or a second person for when the owner is away. So either of them may approve. A rule whose breach
asked a person in the words of this annex (`clean-text`, `sellers`, `terms`, `session-cap`, `month`) is in the
permission with no duty and left out of the one with a duty.

| Permission | Constraints |
| --- | --- |
| `no-money` | `free-kinds` |
| `offer-alone` | `offer`, `currency`, `law`, `means`, `price`, `days`, `clean-text` |
| `deal-target` | `deal`, `not-session`, `currency`, `law`, `means`, `target`, `days`, `dates-from`, `dates-until`, `clean-text` |
| `deal-quotes` | `deal`, `not-session`, `currency`, `law`, `means`, `price`, `quotes`, `days`, `dates-from`, `dates-until`, `clean-text` |
| `session-alone` | `session-kind`, `session`, `currency`, `law`, `means`, `unit`, `unit-price`, `dates-from`, `dates-until`, `sellers`, `terms`, `session-cap`, `month`, `clean-text` |
| `offer-ask-owner`, `offer-ask-second` | as `offer-alone`, without `clean-text` |
| `deal-target-ask-owner`, `deal-target-ask-second` | as `deal-target`, without `clean-text` |
| `deal-quotes-ask-owner`, `deal-quotes-ask-second` | as `deal-quotes`, without `clean-text` |
| `session-ask-owner`, `session-ask-second` | as `session-alone`, without `sellers`, `terms`, `session-cap`, `month` and `clean-text` |

`obt:onSilence` is `decline`: the software signs a `decline` when no one answers (C.6). `obt:approvalsNeeded` is 1.

Each case asks whether the software may sign the step. An `accept` has no terms of its own, so the constraints read
the terms of the step it answers. Cases 1, 3, 4 and 10 are the buyer's own steps of deals A.2 and A.4, as
`signed-terms-v0/examples.json` has them. Each other case changes one thing. In cases 11 and 12 the month's total
holds the €30.00 of case 10. In case 13 the month is new, so the total starts at zero.

The broken constraints are those of the nearest permission (11.2-26). An `ask` names both approvers in its `consent`.

| Case | The step | Answer | Broken constraints |
| --- | --- | --- | --- |
| 1 | A.2 R1: the request | `yes` | - |
| 2 | A.2: an accept of the first quote (€1,200.00, pay in 14 days) | `no` | `target` |
| 3 | A.2 F1: the offer (€900.00, pay in 60 days) | `yes` | - |
| 4 | A.2 A1: the accept of the second quote (€1,000.00, pay in 30 days) | `yes` | - |
| 5 | A.2 A1, but the quote is €1,050.00 and it is the only quote | `no` | `quotes` |
| 6 | The same, with a second quote from another business | `yes` | - |
| 7 | A.2 A1, but the quote asks payment in 7 days | `no` | `days` |
| 8 | A.2 A1, but the quote's terms are a PDF file, not a clean text | `ask` | `clean-text` |
| 9 | A.2 A1, but the quote names French law | `no` | `law` |
| 10 | A.4 O1: the session's order (€0.10 a minute, cap €30.00), the first of February | `yes` | - |
| 11 | A second session in February, cap €30.00 | `ask` | `month` |
| 12 | A second session in February, cap €20.00 | `yes` | - |
| 13 | A first session in March, cap €30.00 | `yes` | - |
| 14 | A.4 O1, but the cap is €40.00 | `ask` | `session-cap` |
| 15 | A.4 O1, but the standing price is €0.20 a minute | `no` | `unit-price` |
| 16 | A.4 O1, but the seller replaced its standing step: the terms are a new version | `ask` | `terms` |
| 17 | A.4 O1, but the terms allow a direct debit only | `no` | `means` |
| 18 | A.4 O1, signed after the mandate's last day | `no` | `dates-until` |

The same mandate as software reads it:

<!-- begin example mandate: made by spec/examples-in-text.mjs; never edit by hand -->

**As software reads it** (the same mandate as bytes of clause 11.2, as `agent-permit-v0/mandate-v0.schema.json` reads it; from `agent-permit-v0/example-mandate.json`).

```json fold
{
  "@context": [
    "http://www.w3.org/ns/odrl.jsonld",
    "https://openbusinesstrust.eu/ns/mandate/v0.jsonld"
  ],
  "@type": "obt:Mandate",
  "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30",
  "profile": "https://openbusinesstrust.eu/ns/mandate/v0",
  "conflict": "prohibit",
  "assigner": "obt-key:sha256:9mXTtpAUWg6O9-ZH8i6v3K4SHlcG2fZUo7OsG6qwiLE",
  "obt:approvers": [
    {
      "uid": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:ocNpTFPin46dG-aOtVJX7cf-hUcCpgqCCQBqGWsuQP0",
      "obt:method": "passkey",
      "obt:publicKey": {
        "kty": "EC",
        "crv": "P-256",
        "x": "4ZfGX4Qx7xc7EHzShmffRVV_IFStT8ckyzQ10CUX9Yk",
        "y": "tdHceBQ1O-9KBzqfPpUjaIRunGlChFWa2YfbFeW3JNo"
      },
      "obt:origin": "https://app.buyer.example",
      "obt:rpId": "app.buyer.example"
    },
    {
      "uid": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:r4xNVfl0WvfN-Ub3Oe3V3pe-hCp4k4yUWWKjE905lyg",
      "obt:method": "passkey",
      "obt:publicKey": {
        "kty": "EC",
        "crv": "P-256",
        "x": "JX9glRbaKu-lJY3TQgOgvCt5qGCH839DS0bbcphb-Rs",
        "y": "js6AJtJYXy72r17GDC82ikWxCXKcCc_9bMCCFihiWu8"
      },
      "obt:origin": "https://app.buyer.example",
      "obt:rpId": "app.buyer.example"
    }
  ],
  "obt:approvalsNeeded": 1,
  "obt:onSilence": "decline",
  "permission": [
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#no-money",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#no-money.free-kinds",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "request",
              "decline",
              "confirm"
            ]
          }
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-alone",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-alone.offer",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "offer"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-alone.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-alone.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-alone.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-alone.price",
          "leftOperand": "obt:amount",
          "operator": "lteq",
          "rightOperand": {
            "@value": "1100.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-alone.days",
          "leftOperand": "obt:paymentDays",
          "operator": "gteq",
          "rightOperand": {
            "@value": "14",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-alone.clean-text",
          "leftOperand": "obt:termsForm",
          "operator": "eq",
          "rightOperand": "obt-text-1"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.deal",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "accept",
              "order"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.not-session",
          "leftOperand": "obt:cap",
          "operator": "eq",
          "rightOperand": {
            "@value": "0.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.target",
          "leftOperand": "obt:amount",
          "operator": "lteq",
          "rightOperand": {
            "@value": "1000.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.days",
          "leftOperand": "obt:paymentDays",
          "operator": "gteq",
          "rightOperand": {
            "@value": "14",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.dates-from",
          "leftOperand": "obt:checkTime",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2027-01-01T00:00:00Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.dates-until",
          "leftOperand": "obt:checkTime",
          "operator": "lteq",
          "rightOperand": {
            "@value": "2027-12-31T23:59:59Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target.clean-text",
          "leftOperand": "obt:termsForm",
          "operator": "eq",
          "rightOperand": "obt-text-1"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.deal",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "accept",
              "order"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.not-session",
          "leftOperand": "obt:cap",
          "operator": "eq",
          "rightOperand": {
            "@value": "0.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.price",
          "leftOperand": "obt:amount",
          "operator": "lteq",
          "rightOperand": {
            "@value": "1100.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.quotes",
          "leftOperand": "obt:quotesHeld",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.days",
          "leftOperand": "obt:paymentDays",
          "operator": "gteq",
          "rightOperand": {
            "@value": "14",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.dates-from",
          "leftOperand": "obt:checkTime",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2027-01-01T00:00:00Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.dates-until",
          "leftOperand": "obt:checkTime",
          "operator": "lteq",
          "rightOperand": {
            "@value": "2027-12-31T23:59:59Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes.clean-text",
          "leftOperand": "obt:termsForm",
          "operator": "eq",
          "rightOperand": "obt-text-1"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.session-kind",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "order"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.session",
          "leftOperand": "obt:cap",
          "operator": "gt",
          "rightOperand": {
            "@value": "0.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.unit",
          "leftOperand": "obt:unit",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "MIN"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.unit-price",
          "leftOperand": "obt:unitPrice",
          "operator": "lteq",
          "rightOperand": {
            "@value": "0.150000",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.dates-from",
          "leftOperand": "obt:checkTime",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2027-01-01T00:00:00Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.dates-until",
          "leftOperand": "obt:checkTime",
          "operator": "lteq",
          "rightOperand": {
            "@value": "2027-12-31T23:59:59Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.sellers",
          "leftOperand": "obt:counterparty",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              {
                "@id": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg"
              }
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.terms",
          "leftOperand": "obt:termsDigest",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "sha256:DVUNO_O7E18TgDrxiKV7yhGVSnz8ZOIO72DPKAvVDdE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.session-cap",
          "leftOperand": "obt:cap",
          "operator": "lteq",
          "rightOperand": {
            "@value": "30.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.month",
          "leftOperand": "obt:monthTotal",
          "operator": "lteq",
          "rightOperand": {
            "@value": "50.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-alone.clean-text",
          "leftOperand": "obt:termsForm",
          "operator": "eq",
          "rightOperand": "obt-text-1"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-owner",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-owner.offer",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "offer"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-owner.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-owner.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-owner.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-owner.price",
          "leftOperand": "obt:amount",
          "operator": "lteq",
          "rightOperand": {
            "@value": "1100.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-owner.days",
          "leftOperand": "obt:paymentDays",
          "operator": "gteq",
          "rightOperand": {
            "@value": "14",
            "@type": "xsd:integer"
          }
        }
      ],
      "duty": [
        {
          "action": "obtainConsent",
          "consentingParty": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:ocNpTFPin46dG-aOtVJX7cf-hUcCpgqCCQBqGWsuQP0"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-second",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-second.offer",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "offer"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-second.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-second.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-second.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-second.price",
          "leftOperand": "obt:amount",
          "operator": "lteq",
          "rightOperand": {
            "@value": "1100.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#offer-ask-second.days",
          "leftOperand": "obt:paymentDays",
          "operator": "gteq",
          "rightOperand": {
            "@value": "14",
            "@type": "xsd:integer"
          }
        }
      ],
      "duty": [
        {
          "action": "obtainConsent",
          "consentingParty": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:r4xNVfl0WvfN-Ub3Oe3V3pe-hCp4k4yUWWKjE905lyg"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner.deal",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "accept",
              "order"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner.not-session",
          "leftOperand": "obt:cap",
          "operator": "eq",
          "rightOperand": {
            "@value": "0.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner.target",
          "leftOperand": "obt:amount",
          "operator": "lteq",
          "rightOperand": {
            "@value": "1000.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner.days",
          "leftOperand": "obt:paymentDays",
          "operator": "gteq",
          "rightOperand": {
            "@value": "14",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner.dates-from",
          "leftOperand": "obt:checkTime",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2027-01-01T00:00:00Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-owner.dates-until",
          "leftOperand": "obt:checkTime",
          "operator": "lteq",
          "rightOperand": {
            "@value": "2027-12-31T23:59:59Z",
            "@type": "xsd:dateTime"
          }
        }
      ],
      "duty": [
        {
          "action": "obtainConsent",
          "consentingParty": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:ocNpTFPin46dG-aOtVJX7cf-hUcCpgqCCQBqGWsuQP0"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second.deal",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "accept",
              "order"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second.not-session",
          "leftOperand": "obt:cap",
          "operator": "eq",
          "rightOperand": {
            "@value": "0.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second.target",
          "leftOperand": "obt:amount",
          "operator": "lteq",
          "rightOperand": {
            "@value": "1000.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second.days",
          "leftOperand": "obt:paymentDays",
          "operator": "gteq",
          "rightOperand": {
            "@value": "14",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second.dates-from",
          "leftOperand": "obt:checkTime",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2027-01-01T00:00:00Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-target-ask-second.dates-until",
          "leftOperand": "obt:checkTime",
          "operator": "lteq",
          "rightOperand": {
            "@value": "2027-12-31T23:59:59Z",
            "@type": "xsd:dateTime"
          }
        }
      ],
      "duty": [
        {
          "action": "obtainConsent",
          "consentingParty": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:r4xNVfl0WvfN-Ub3Oe3V3pe-hCp4k4yUWWKjE905lyg"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.deal",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "accept",
              "order"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.not-session",
          "leftOperand": "obt:cap",
          "operator": "eq",
          "rightOperand": {
            "@value": "0.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.price",
          "leftOperand": "obt:amount",
          "operator": "lteq",
          "rightOperand": {
            "@value": "1100.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.quotes",
          "leftOperand": "obt:quotesHeld",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.days",
          "leftOperand": "obt:paymentDays",
          "operator": "gteq",
          "rightOperand": {
            "@value": "14",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.dates-from",
          "leftOperand": "obt:checkTime",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2027-01-01T00:00:00Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-owner.dates-until",
          "leftOperand": "obt:checkTime",
          "operator": "lteq",
          "rightOperand": {
            "@value": "2027-12-31T23:59:59Z",
            "@type": "xsd:dateTime"
          }
        }
      ],
      "duty": [
        {
          "action": "obtainConsent",
          "consentingParty": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:ocNpTFPin46dG-aOtVJX7cf-hUcCpgqCCQBqGWsuQP0"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.deal",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "accept",
              "order"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.not-session",
          "leftOperand": "obt:cap",
          "operator": "eq",
          "rightOperand": {
            "@value": "0.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.price",
          "leftOperand": "obt:amount",
          "operator": "lteq",
          "rightOperand": {
            "@value": "1100.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.quotes",
          "leftOperand": "obt:quotesHeld",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.days",
          "leftOperand": "obt:paymentDays",
          "operator": "gteq",
          "rightOperand": {
            "@value": "14",
            "@type": "xsd:integer"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.dates-from",
          "leftOperand": "obt:checkTime",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2027-01-01T00:00:00Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#deal-quotes-ask-second.dates-until",
          "leftOperand": "obt:checkTime",
          "operator": "lteq",
          "rightOperand": {
            "@value": "2027-12-31T23:59:59Z",
            "@type": "xsd:dateTime"
          }
        }
      ],
      "duty": [
        {
          "action": "obtainConsent",
          "consentingParty": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:r4xNVfl0WvfN-Ub3Oe3V3pe-hCp4k4yUWWKjE905lyg"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner.session-kind",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "order"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner.session",
          "leftOperand": "obt:cap",
          "operator": "gt",
          "rightOperand": {
            "@value": "0.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner.unit",
          "leftOperand": "obt:unit",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "MIN"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner.unit-price",
          "leftOperand": "obt:unitPrice",
          "operator": "lteq",
          "rightOperand": {
            "@value": "0.150000",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner.dates-from",
          "leftOperand": "obt:checkTime",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2027-01-01T00:00:00Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-owner.dates-until",
          "leftOperand": "obt:checkTime",
          "operator": "lteq",
          "rightOperand": {
            "@value": "2027-12-31T23:59:59Z",
            "@type": "xsd:dateTime"
          }
        }
      ],
      "duty": [
        {
          "action": "obtainConsent",
          "consentingParty": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:ocNpTFPin46dG-aOtVJX7cf-hUcCpgqCCQBqGWsuQP0"
        }
      ]
    },
    {
      "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second",
      "target": "https://openbusinesstrust.eu/ns/mandate/v0/terms#step",
      "action": "obt:sign",
      "constraint": [
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second.session-kind",
          "leftOperand": "obt:stepKind",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "order"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second.session",
          "leftOperand": "obt:cap",
          "operator": "gt",
          "rightOperand": {
            "@value": "0.00",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second.currency",
          "leftOperand": "obt:currency",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "EUR"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second.law",
          "leftOperand": "obt:governingLaw",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "PT",
              "DE"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second.means",
          "leftOperand": "obt:paymentMeans",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "card",
              "bank_transfer",
              "token eip155:1/erc20:0x00000000000000000000000000000000000000e1"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second.unit",
          "leftOperand": "obt:unit",
          "operator": "isAnyOf",
          "rightOperand": {
            "@list": [
              "MIN"
            ]
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second.unit-price",
          "leftOperand": "obt:unitPrice",
          "operator": "lteq",
          "rightOperand": {
            "@value": "0.150000",
            "@type": "xsd:decimal"
          },
          "unit": "http://publications.europa.eu/resource/authority/currency/EUR"
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second.dates-from",
          "leftOperand": "obt:checkTime",
          "operator": "gteq",
          "rightOperand": {
            "@value": "2027-01-01T00:00:00Z",
            "@type": "xsd:dateTime"
          }
        },
        {
          "uid": "urn:uuid:5f0c3a9e-8d21-4b7e-9c4a-2e6f1d8b7a30#session-ask-second.dates-until",
          "leftOperand": "obt:checkTime",
          "operator": "lteq",
          "rightOperand": {
            "@value": "2027-12-31T23:59:59Z",
            "@type": "xsd:dateTime"
          }
        }
      ],
      "duty": [
        {
          "action": "obtainConsent",
          "consentingParty": "urn:ietf:params:oauth:jwk-thumbprint:sha-256:r4xNVfl0WvfN-Ub3Oe3V3pe-hCp4k4yUWWKjE905lyg"
        }
      ]
    }
  ]
}
```

<!-- end example mandate -->

## Annex D (informative): the holder key behind the mandate check

The business's software may keep its holder key in a secure enclave or a hardware security module that runs the
mandate check itself before it signs. The key then signs only the steps the check allows, even when the agent's own
code is changed. The enclave's attestation, which shows the code it runs, is kept at home with the mandate. No member
of a step, a key or a permit says so in version 0.

## Annex E (informative): mapping to other texts

| Text | What it gives | How the permit maps |
| --- | --- | --- |
| SD-JWT VC, ETSI TS 119 472-1 and -2, HAIP 1.0 | The format; the subject holds the key and signs the key binding | The permit's format (clause 6) |
| The EU e-mandate (TS12) [i.3] | A mandate's words: start and end date, reference number, purpose; its text says it may be extended to agentic commerce | `ts12` (5.6). **[open: waits]**: the exact attribute names of TS12 and the full mapping table |
| AP2 [i.4] | Signed mandates (SD-JWT) for a checkout or for payments within limits | The same format family. The permit leaves a payment's own limits to them; `pay` says which business pays |
| Delegate SD-JWT [i.5] | A delegation chain from the business's key to the agent's key, now an OAuth working group draft | A permit the business signs is a delegation of one step (7.2); a longer chain is not version 0 |
| eIDAS Annex VI [i.6] | "Powers and mandates to represent" as a qualified attribute | The qualified version (10.3), version 0.5 |
| Token Status List | Cancel at once, without the signer being asked about the permit being checked | Clause 9 |
| OAuth 2.0 Rich Authorization Requests [i.13] | Typed rights in an access token (`authorization_details`: `type`, `actions`, `locations`, and fields of each type, such as `instructedAmount` and a creditor's account in its payment example); no way to compare two requests | The `actions` are like `obt:stepKind`; an `instructedAmount` maps to `obt:amount` `eq` with `unit`. A step names no bank account (Part 11 8.3-07). The mandate's own: totals, the ask, the closed world, a replay |
| GNAP [i.14] | Access rights as a union of typed objects, an expiry, tokens bound to the client's key, approval that may come later, by N of M resource owners; the owner's policy is out of its scope | Permissions as a union; the expiry as `obt:checkTime`; a key-bound token as a rule's `assignee`; a later approval as an `ask` approved before the step is signed (11-12). N of M fits a mandate version (`obt:approvalsNeeded`), not a step. No money |
| Agentic Commerce Protocol [i.15] | A one-time allowance on a payment token: a maximum amount, a currency, a merchant, an expiry; the seller may ask the buyer to review | One to one: the maximum (`obt:amount` `lteq`), the currency (`obt:currency`), the merchant (`obt:counterparty`, by key digest), the expiry (`obt:checkTime`). Its one use and its session have no term: the mandate counts per calendar period and binds each approval to a step digest |
| Payment mandates in rich authorization requests [i.16] | Payees, a limit per payment and per calendar period (amount and count), approval above an amount, validity, and hash-chained signed receipts kept by the bank | Close: the limits map to `obt:amount`, `obt:monthTotal`, `obt:dayTotal`, `obt:monthCount`, `obt:dayCount`; approval above an amount is a permission with a duty; the receipts are like the decision record (11.3). There the bank enforces it and keeps the record; here the business's software does, and a replay shows it |
| Agent mandates across trust domains [i.17] | Typed permissions with predicates (equal, in, maximum, minimum, window), a rolling sum, and co-signature above an amount | The predicates map to `eq`, `isAnyOf`, `lteq`, `gteq`, `obt:checkTime`; co-signature is a duty. A rolling sum is the profile's `obt:hourCount` for an hour, never a calendar month |
| Agent mandates for invoice actions [i.18] | A business's limits for issuing, accepting, rejecting, disputing and paying invoices, held by a named node; an approval signed over the document's digest | The actions map to `obt:stepKind`, the amount to `obt:amount`, the counterparties to `obt:counterparty`, approval above an amount to a duty. There a rejection releases a reservation; in version 0 a step always counts (11.2-22). There the mandate is shown to counterparties; here never |
| Agent intent tokens [i.19] | An upper bound on amounts, a cumulative cap per intent, and actions that return to the user | The amount and the return to the user (a duty) map. Its caps count per intent, the mandate's per calendar period |
| AI agent authentication and authorization [i.20] | Best practice: the policy format is open, but versioned, reviewable and evaluated the same way each time; a local confirmation alone is no authorization | The mandate is one such format: versioned (11-08), fixed (11-09), replayable (11.3); an approval is a passkey record over the step digest (clause 12) |
| Verifiable Intent [i.21] | The limits of AP2, plus a minimum per payment, start and end dates and recurring payments; the network keeps the totals | As AP2's row; its start and end dates map to `obt:checkTime` |
| AAuth Budgets [i.22] | A budget at one resource, kept by that resource; a person's ceiling that no wire format carries; usage counters by calendar period in UTC | The same private ceiling and the same UTC calendar periods (11.2-22). It meters one service; the mandate checks deal steps |
| Open Banking variable recurring payments [i.23] | A maximum per payment and periodic limits by day to year, aligned to the consent or the calendar | The maximum per payment and the calendar day and month map (`obt:amount`, `obt:dayTotal`, `obt:monthTotal`). The mandate has no week, no year and no pro-rating |
| Trusted Agent Protocol [i.24] | An agent's identity bound to a site and an operation | No limits: nothing maps. The permit's key and its Business Key (Part 1) answer who acts |
| OAuth profile for delegated agents [i.25] | One resource per token, scopes, a duration, the agent's key, narrower delegation; budgets and policy languages left to other documents; an automated policy may narrow, never replace a person's approval; an operator's own hash chain is no evidence independent of the operator | Scopes are like `obt:stepKind`, the duration maps to `obt:checkTime`, the agent's key to a rule's `assignee`. Money is not covered there. Its two warnings hold here: approvers approve each mandate version (11-08), and a decision record's times are the business's own clock without a qualified time stamp (11.3) |
| On-behalf-of user authorization for agents [i.26] | The agent named in the token (`act.sub`) under a user's consent to scopes; expired as a draft | The actor maps to a rule's `assignee` (the permit). No limits |
| Verifiable Credentials 2.0 [i.27] | A holder may act for a subject; authorization and delegation are left to frameworks built on top; an issuer's or a holder's terms of use | A permit is such a credential, held by the agent that acts for the business (clauses 5 and 6). The mandate is that framework's private limits, which no credential carries (4-01) |
| ODRL 2.2 [24] [25] | A W3C language for policies: permissions, prohibitions, duties, constraints | The mandate is a closed profile of it (11.2): its own policy subclass, terms and set meanings; the ask is ODRL's own `obtainConsent` duty, one approver to a duty |
| The ODRL Community Group's formal semantics [i.11] | An evaluation as a function of a policy, a request and a state of the world | The step is the request and the logged facts the state of the world (11-15); the check's answer is the result, and the replay runs it again and compares (11.3-08). Unknown values and set operators are the profile's own (11.2-23) |
| The Dataspace Protocol [i.12] | Contracts between two parties negotiated as ODRL offers and agreements | The same policy language; a mandate is a business's own policy, never an offer |
| AP2 open mandates [i.4] (version 0.2) | A user's signed limits for an agent's checkout and payments, shown to its verifiers; an unknown constraint fails | Feature by feature, against version 0. Yes: the amount range and its currency (`obt:amount` with `unit`, `obt:currency`); the mandate's dates (`obt:checkTime`); the agent's key (a rule's `assignee`); an unknown constraint fails (the closed world, 11.2-25, and 11.2-30). In part: the budget and the number of uses, over the mandate's life there, per calendar month or day or the last hour here (11.2-22); payees and merchants, by id, name and website there, by Business Key digest here (`obt:counterparty`); the payer's instruments by id there, the means of payment here (`obt:paymentMeans`). No: the spacing between uses, the payment initiation providers, the execution date of a payment, a payment bound to the checkout by digest (here a step is bound by its approval over its digest, 11-04, and Part 11 8.3-07), limits per line item. **[open: design]**: the spacing between uses and limits per line item, for a later version. By design: an AP2 mandate is shown to verifiers; an OBT mandate is never sent in a deal (4-01) |
| The European Business Wallets proposal [i.7], annex on access control (point 12 in the Council's general approach of 9 June 2026 and the Parliament's report of 22 September 2026) | A wallet provider's access control: roles, powers of attorney, the scope, validity and constraints of a mandate, over-delegation stopped in real time, and "all access and execution events ... logged, timestamped, and bound to cryptographically verifiable proofs of authorisation"; its policy language is for implementing acts to set | A candidate input for that policy language, for an agent's mandate: 11.2 states the business's limits, 11.3 the log, whose every entry carries its time, and its replay; a qualified time stamp is a "should" (11.3-05) |

What the mandate gives that these texts do not, together:

- a fixed check that gives the same answer every time (11-09);
- a decision record, chained, that a party the business chooses can replay (11.3);
- approvals by passkey bound to the exact step and the bytes shown (clause 12);
- a closed world in which what the check cannot see makes the answer stricter (11.2-23, 11.2-25);
- a halt (11.2-27);
- more than one approver to widen a mandate (11-08).

## Annex F (informative): edge cases

| Case | Answer |
| --- | --- |
| The agent keeps its key after the permit ends | The permit's dates and status govern (8.3-03); a document whose issuer's check came after `adm_exp` is refused (8.5-01) |
| One agent serves many businesses | One permit per business; the agent shows the one for the business it acts for now (5.4-01) |
| An employee connects an agent for a company | Version 0 states how it was approved (`approval.how`: the logged-in owner). Who may sign for the company needs a qualified source (version 0.5) |
| An outside agent agrees a price outside its business's price room | The permit shows no price room, so the other side cannot see that. A business that wants each price checked against its room keeps its agent inside its own software, which checks it before it signs |
| The other side asks for the price room | No OBT document holds one (4-01). A signed price is the answer |
| A permit that holds an amount | Refused (4-02, 5.1-02) |
| Pay per use reaches the session's cap | The software stops paying; a new order needs the mandate again, or a person (11-06) |
| The business's key is cancelled | Every permit that names it fails 8.3-05, and every call signed with it fails 8.2-01, without a change to the permit |
| No person answers before the other side's step closes | The software signs nothing, or a `decline` when the mandate says so; never an `accept` (11-02) |
| The owner is away | A second approver the mandate names may approve (11-03); or the software asks for more time (Part 11 clause 8.4) |
| An approval of several steps at once | One approval object lists them; a check asks about one step (12-07) |

## Annex G (normative): conformance statement

A signer of permits states, per version:

- whether it is an issuer (7.1) or signs as a business (7.2);
- the acts it puts in permits;
- how a business approves a permit with it;
- where its status lists are hosted.

A checker states which steps of clauses 8.2 to 8.5 it takes.

The business's software states that it meets clause 11.1 and clause 12. It also states whether it is replayable:
whether it keeps its mandate versions in the form of 11.2 and gives an export as 11.3 says (11-16). Replayable
software states the version of the mandate vectors it passes (Part 6 clause 6.10).

A checker of mandates states that it gives the answers of the mandate and step vectors of a version, and a replay
checker those of the replay vectors (Part 6 clause 6.10).

## History

| Version | Date | Change |
| --- | --- | --- |
| outline | 28 November 2026 | The Agent Mandate: a signed statement that an agent may act for a business, up to these amounts, shown to every checker. |
| outline | 3 December 2026 | The mandate is private: the business's instruction to its own agent (a purveyor sells, a procurer buys) stays in its own software and is never sent. What crosses is signed with the business's key. An agent outside that software shows an Agent Permit: whom it may act for, which acts, until when, and no amount. Requirement ids `OBT-PMT-*`. |
| outline | 3 December 2026 | What a private mandate holds for pay per use (Part 11): a unit price at most, a cap for a session and a period, and the sellers, laws and payment means allowed. Above a cap or when the terms change, it holds a person. Also an edge case for a session at its cap. |
| outline | 3 December 2026 | The acts are each kind of deal step of Part 11, and four more. A step signed with a permit's key is refused when its kind is not in `acts`. A permit used for a document is judged at the issuer's check of it, never at the receipt's `iat` (Part 3 OBT-RCP-5.7-04). An agent never grants itself a permit. The example permit's acts follow. |
| outline | 3 December 2026 | What a private mandate holds about the text of the terms: the plain members, documents and clauses by their digest (an allowed and a refused list). It also holds wording a model reads as a filter only. When the terms break a rule: a `decline`, another `offer` or a person. |
| v0 working draft | 4 December 2026 | First normative text, from the outline. Every member of the permit with its form and a requirement id, and no amount, price or limit (4-02). The acts as a closed list in a fixed order: the kinds of deal step of Part 11 (with `sealed`) and four more. Who signs a permit (an issuer on the owner's approval, or the business with its holder key, a delegation), and that an agent never grants itself one. The permit digest (`obt-permit:sha256:`), the checks of a call, of a deal step and of a document, and status and cancel at once. The duties of the business's software, among them that silence is never a yes. The approval record with a passkey, an optional profile. The mandate's words as an informative annex (rule kinds, rules over the deal's state, a budget later, rules over the text, approvers, tactics outside OBT). The holder key behind the mandate check, and the schema of the permit's claims. |
| v0 working draft | 4 December 2026 | 5.6-04 and 4-02: the signer writes no amount in `ts12.purpose`. 8.4-01: a later checker relies on the receiver's record. Annex B: the example's `sub_id`, `cnf` and `vct#integrity` explained, and approval records in Part 6 clause 6.7. |
| v0 working draft | 4 December 2026 | Acts 13 `deliver` and 14 `confirm` (Part 11 clause 8.7). `acts` holds 1 to 14. Clause 11: the software that signs is the business's own or an outside agent's, and either keeps the mandate. Annex C, a working minimum: C.3 `budget` is a rule kind of version 0, over the caps of sessions. C.10 is an example mandate with 18 cases and their answers, computed by `agent-permit-v0/check-example-mandate.mjs`. |
| v0 working draft | 4 December 2026 | Clause 12 says what the check reads: `time` from 0 to 253402300799 by the clock of the business's software (12-01), and a passkey registered with ES256 only (12-04). It also reads client data with no member name twice (12-07 (2)) and the signature in WebAuthn's DER form (12-07 (4)). |
| v0 working draft | 4 December 2026 | 6.3: the permit's type metadata file is made (`agent-permit-v0/type-metadata.json`, from the schema and Part 2's own tables, by `type-metadata.mjs`) and served at the address `vct` names. The example permit pins the file. Annex A.2's `acts` row names all 14 acts, as clause 5.5 does (the script checks it). |
| v0 working draft | 4 December 2026 | Annex A.1 and Annex B: the vectors of a permit the business signed are made (Part 6 clause 6.9), no longer [open]. A.1 names 7-03 among the rules a schema cannot state (5.2-01 is in the schema). 9-03: a checker refuses a business's list whose `exp` is more than two hours after its `iat` (Part 3 OBT-RCP-9.3-02). |
| v0 working draft | 4 December 2026 | Annex C.3: a closed session counts at the `total` of its last statement (Part 11 OBT-TRM-12-10). The files of the permit are in `agent-permit-v0/`. The early example's folder `agent-mandate-v0/` is gone, and its address no longer answers. |
| v0 working draft | 4 December 2026 | Clause 8.1, 8.2-02 and 8.3-06: the KB-JWT, with its `obt_call`, is the call's signature (Part 4 OBT-PRS-4.1-03). There is no second signature. |
| v0 working draft | 4 December 2026 | 8.4-01: a list issued after the time of the check is read when it shows 0, and not read when it shows 1 (it does not say when the cancel came). The reference checker answers `cancelled_after` and "do not rely". |
| v0 working draft | 5 December 2026 | 11-07: a part note (Part 11 clause 8.8) is signed only with the holder key, after an approver approved it, and logged. An outside agent never signs one. 12-01: an approval entry's `step` may be a part digest, and its `shown` the page shown for the note. 12-07 (5) and (6) read a part note too (a note has no time to compare). 12-06: software signs a part note only after its record passes. |
| v0 working draft | 5 December 2026 | Annex C.3: a cap and a budget are both before VAT, so the total is never under the net owed. C.2: a price between the target and the limit passes only when the rule the target names holds. |
| v0 working draft | 5 December 2026 | Annex A.1: the example permit's `rev_id` is a value of 63 random bits, as 5.2-08 asks; so are the vectors' (Part 6 clause 6.9). |
| v0 working draft | 5 December 2026 | 9-03: the order in which a checker reads a permit's status list (the signature and the two hours before the expiry). 10-02: a key that is not `valid`, whether `not_valid` or `do_not_rely`, makes the permit one no checker relies on. 7-02 and 12-04 state their duties with "shall". 12-07: the default RP ID is the origin's host name, with no port. 5.2-06: the agent's key is a point of the curve. 9-03: a list's `iat` and `exp` are dates a calendar holds, `exp` after `iat`. 10-01: a permit with `x5c` is read for its header only, and is `unknown_issuer`. |
| v0 working draft | 5 December 2026 | Foreword: the list of parts names Part 12, Track Record. |
| v0 working draft | 5 December 2026 | 9-03: a status list's `iat` and `exp` are whole numbers from 0 to 253402300799, its `ttl` a positive whole number, and the list itself is read last, after the expiry. 11-06: at a session's cap, or over a standing step that reads "replaced" or "ended", the buyer's software signs no new order. An agreed order does not change. Annex C.1: `one_of` takes the accounts of `pay_to`. |
| v0 working draft | 6 December 2026 | The mandate is signed, checked by fixed code, and can be replayed. Clause 11 gets three sub-clauses. 11.1: rows 11-01 to 11-07 keep their ids. 11-01 signs a `yes`, and an `ask` only after an approval, never a `no`. 11-05 logs each step checked, held and lapsed, with the mandate version it read. New rows: 11-08 (approvers approve each mandate version, one for a halt, `obt:approvalsNeeded` for a widening) and 11-09 (a fixed check that gives the same answer for the same inputs). Also new: 11-10 (a model may only turn a `yes` into an `ask`), 11-11 (text is never an approval) and 11-12 (an `ask` needs an approval of its own step; a `no` is never signed). New as well: 11-13 (one running total, one step at a time), 11-14 (a halt), 11-15 (outside facts logged first) and 11-16 (a replayable software). 11.2: the mandate is a closed profile of ODRL 2.2 with its own policy subclass `obt:Mandate`. 11.2 also gives the members, rules and constraints the mandate allows, each left operand's value for every kind of step, and the empty set and what the check cannot derive (stricter). It adds totals and counts over the steps that commit the business to pay, outside rules that only narrow, the answer and the nearest permission's broken constraints, the halt and the profile document. 11.3: the kept steps and the record, chained; the export and who may have it; the replay and its codes. Clause 12 is no longer optional: an approval record approves a mandate version (prefix `obt-mandate:`), an `ask` and a part note. 4-01: a mandate is never sent in a deal, and an export goes only as 11.3-07 says. References [24] to [28], [i.10] to [i.12]; terms; security and privacy rows; Annex A.3 and A.4 (three schemas). Annex C maps its words to 11.2, and C.10 is the example in the form of 11.2 with its 18 answers unchanged. Annex E maps ODRL, its formal semantics, the Dataspace Protocol, AP2's open mandates and the European Business Wallets proposal. Annex G states the replayable class. |
| v0 working draft | 7 December 2026 | After a critical review of clause 11: the mandate's own terms `obt:amount` and `obt:checkTime` (ODRL's `payAmount` and `dateTime` keep their own meaning) in the namespace `https://openbusinesstrust.eu/ns/mandate/v0/terms#`; one approver to a duty, as ODRL reads two (11.2-19); `consent` names every approver whose permission holds, and `because` the nearest permission, both independent of order (11.2-25, 11.2-26); `obt:widenBy` renamed `obt:approvalsNeeded`, never more than the approvers (11.2-11); `dct:replaces` beside `obt:replaces` (11.2-09); a halt keeps its approvers (11.2-27); a decline on silence only when the check allows it (11-02, 11.2-12); outside rules by an https URI (11.2-24); 11.2-30 codes an ODRL term `bad_member`; 11.3: the decision record (its times never go back), the versions in force in the order of their chain, the version in force when a step is checked and signed, a sent step with no `signed` entry, an export never to the other side (4-01, 11.3-07), the replay's steps with their codes (11.3-08), what a replay shows (a passkey, not a person); 12-05 and 12.4 (the challenge, the flags); Annex C.1 and C.3 to C.6 follow 11.2; Annex E's ODRL, AP2 and Business Wallets rows; Annex G names a checker of mandates; Código Civil art. 218.º and 1161.º; references [29], [30]. After an independent ODRL review, so that ODRL tools read a mandate as its check does: each right operand is one value in one form only (11.2-20): a set operator's an ODRL list (`{ "@list": [ ... ] }`), money and quantities `xsd:decimal`, a check time `xsd:dateTime`, a whole number `xsd:integer` from 0 to 999999999, a party, an account or an outside rule an IRI (`{ "@id" }`); a constraint's `uid` names its rule, so each constraint is its own node, and no rule shares a name with a constraint (11.2-14); an assignee is an ODRL Party (11.2-17); `dct:replaces` is read as an IRI (11.2-09); a request names the rule's target (11.2-15); the profile reads ODRL's Core terms and adds its own (the sentence corrected); the profile document is an OWL ontology with its metadata, one SKOS collection per kind of term, a domain and a range for each member, disjoint rule classes, and `skos:closeMatch` from `obt:amount` and `obt:checkTime` to ODRL's `payAmount` and `dateTime`; the unregistered schemes an [open] line. Annex E: a row for each agent-limit specification, the AP2 row feature by feature (spacing between uses and limits per line item [open]), and what the mandate gives that they do not. References [i.13] to [i.27]. 11.2-28: the profile IRI answers with a page for people, one anchor per term; the profile document is at `.../v0.ttl` and the context at `.../v0.jsonld`, each named in the document with its role and media type. |
| v0 working draft | 7 December 2026 | 5.2-09 (new): `_sd_alg` as Part 1 OBT-KEY-5.2-08. 8.1: a Business Key that carries a KB-JWT beside a permit is refused. 8.2-01 and 8.3-05: the Business Key's check makes every step but the key binding. A key check that is not complete for another step gives `key_not_complete`, and the permit is not relied on. |
| v0 working draft | 7 December 2026 | Erratum, 6.1-02: an issuer's permit holds exactly `typ`, `alg`, `x5c` and `iat` in its header (Part 3 OBT-RCP-6.1-02). A checker refuses another member. |
| v1 working draft | 7 December 2026 | A new version of the type, a draft, adds the act `got` (15): an agent's key signs a got note (Part 11 clause 7.1) and collects the steps of a deal at another business's door (Part 4 OBT-PRS-5.1-08). In that version `acts` holds 1 to 15 (5.5-01). A permit of version 0 does not hold `got`, and the `vct` of the new version is open (5.5-03). Annex A.2 follows. |
| v1 working draft | 7 December 2026 | Annex B: the example permit as a card and as JSON; C.10: the example mandate as JSON; made by `spec/examples-in-text.mjs` from the example files, so it never drifts from them. |
| v1 working draft | 7 December 2026 | 4.1 and 4.4: "a signed price binds the business that signed it" is withdrawn. A signed step shows the key of the business it names. Whether it binds that business is for the law of the deal (Part 11, OBT-TRM-4-05). |
| v1 working draft | 7 December 2026 | 4.4: the AI Act is cited for what it asks, that a person is informed that they interact with an AI system (Art. 50(1)). The earlier words said it asks that an agent can say whom it acts for, which it does not. |
| v1 working draft | 7 December 2026 | 4.4, an agent checkout: a checked business no longer "lets the seller's invoice apply reverse charge". It gives the facts the VAT decision needs. Whether the seller may regard the buyer as a taxable person is for Reg. 282/2011 Art. 18 (Part 3, OBT-RCP-5.9-06). |
| v1 working draft | 7 December 2026 | 11.2-17: the signer of a step is the one the step names (its `permit`, or the holder key when it names none). A checker reads the signer from the step, never from its caller. |
| v1 working draft | 7 December 2026 | `obt:quotesHeld` counts businesses, not keys. The `quotes` fact may name `same_business` groups (11.3-03; the record schema gets the member). A sender in the `assigner`'s group is not counted, and a quote that has ended by the check is not counted. 11.3-08 (5): `fact_mismatch` for a wrong group. |
| v1 working draft | 8 December 2026 | 12-09 (new): the bytes shown for a step are a page of the business's own software. Before any text of a terms document, the page shows the plain members of the agreed terms (for an `accept`, those of the step it accepts), each amount with its currency, every `pay_to` entry and the other side's identifiers. One approval of several steps shows each apart and the sums per currency. 12.4: one record is one approver; two approvers for one step is open. |
| v1 working draft | 8 December 2026 | The act `got` (15) of the draft version also lets the agent sign a refusal note (Part 11 clause 7.2). |
| v1 working draft | 8 December 2026 | The act `got` (15) of the draft version also lets the agent sign a payment note (Part 11 clause 7.3). |
| v0 working draft | 8 December 2026 | 11.2-22: a step that commits to pay counts from its `yes` or `ask` check, signed or not, until a `lapsed` entry, and always once signed. It counts once, at its latest such check before this check in the record (by the record's order). A `lapsed` entry counts for the checks after it only. A step signed on a `no` or with no check is in no total. A non-zero step in another currency makes the total underivable. 11.3-04: the software may log `lapsed` for any step it will not sign. 11.3-08: (5) a `lapsed` entry before or after the `signed` one. (6) first whether the replay can know the totals (a counted step not kept, an `accept` whose answered step is missing, an entry left out: `not_checked`), then the compare. In those cases, the record's own `no` signed and `ask` signed with no approval are still `breach`. (7) keeps the other `not_checked` cases. |
| v0 working draft | 8 December 2026 | 11.3-06 and 11.3-08: the export may carry `not_sent`, the signing input of each step checked `yes` or `ask` and never sent, so every step that counts in a total is in it. A `checked` `yes`/`ask` entry whose step the export neither keeps nor lists, a step that is both, or a text of `not_sent` that is no step is `bad_export`. A listed step counts as a kept one. (6) keeps as unknown only an `accept` whose answered step is missing and an entry left out. 11.3-07: a step in `not_sent` is shown to the export's receiver only. |
| v0 working draft | 8 December 2026 | Clause 11.3, what a replay does not show: it reads no step's signature, so a quote "of another business" in an export may be the business's own. A reader checks a kept step it relies on by Part 11 clause 9. |
| v1 working draft | 8 December 2026 | 11.2-20: **[open]** a left operand over the account digests of Part 11 8.3-10. |
| v1 working draft | 8 December 2026 | The act `got` lets an agent sign a payment note of money it took; a note of money sent needs the act `pay` (Part 11 OBT-TRM-7-22). |
| v1 working draft | 8 December 2026 | 8.4-01: a business signs its own permit lists, so it could sign one later that cancels backwards. A list in force when the step was received binds the business until its `exp` (as Part 11 10-05 for a standing step). The receiver keeps the list token it read with the step. |
| v1 working draft | 8 December 2026 | 12-09: the approval page shows the other side's identifiers beside the one the business's software holds from its own source. The page also shows whether they are equal, or that the software holds none before a first payment: a valid key shows a business, not the one the approver means. |
| v1 working draft | 8 December 2026 | 8.4-01: a step's receive time, and so its kept list, binds a third party only with the step's time stamp (Part 11 7-07). |
| v1 working draft | 8 December 2026 | 9-03: a list the business signs has no `x5c`, so the header rule of Part 3 9.3-01 does not apply to it, as 9.3-03 and 9.3-04 do not. |
| v1 working draft | 8 December 2026 | 9-05 (new): the bound of a cancel. A receiver refuses the permit at the latest `ttl` seconds after its last read, and no step binds after the `exp` of the last list that showed it valid. 9-03: a list of permits should live at most 10 minutes with a `ttl` of at most 60 seconds. The cost is more unattended signatures, and "do not rely" sooner when the signing service stops. A `ttl` above the list's life is refused. |
| v1 working draft | 8 December 2026 | Clause 9.1 (new, version 1 draft): the cancel note, with its form (`obt-cancel+jwt`; `obt`, `from`, `permit`, `iat`; signed by the holder key only). A cancel note counts only for the business's own permits. The clause gives the receiver's check, and what the receiver keeps and for how long (64 notes a business, then `busy`). A cancel note ends no earlier agreement or open session. How it travels to a door stays [open]. |
| v1 working draft | 8 December 2026 | 9-03: a permit's list whose `iat` is more than 300 seconds after the checker's own clock is not read (`list_not_yet`), so a list the business dated ahead never outlives a cancel. A list issued after a past step and not after the clock is read as before. |
| v1 working draft | 8 December 2026 | 9.1-06: a cancel note travels to a door by Part 4 5.1-10 and the receiver's got note (Part 11 7-25) is the proof. Only the MCP and A2A forms stay [open]. |
| v1 working draft | 8 December 2026 | 8.4-01 (version 1 draft): a step its receiver got after its signed word for a cancel note of that permit binds the business by no list. |
| v1 working draft | 9 December 2026 | 11.3-06 and 11.3-11 (new, version 1, draft): an export may carry the other side's got notes and refusal notes (`notes`). The replay says what each step rests on (`got_note`, `refusal_note`, `own_word`) and how many counted steps of each total rest on each. No code and no verdict changes. 11.3-10 names `signerOf`. 11.3-08 and 11.3-09: the codes and the verdict depend on the export alone; the keys of 11.3-11 are the reader's. A replay of version 0 refuses an export with `notes`. The list of what a replay shows says what it reads of the other side, what stays unseen, and that a note is only as good as the business that signed it. |
| v1 working draft | 10 December 2026 | 9.1-01: a cancel note holds `from` and `permit` in one claim `obt` (Part 0 clause 9.1), beside `iat`, and has no version mark (its `typ` names it). 11.3-11: a note not in those two levels is `not_a_note`. |
| v1 working draft | 11 December 2026 | 11.2-29: `checkMandateStep` takes a step by its members; a payload as signed (with `obt`) is the caller's error, never read as a step with no members. |
| v1 working draft | 11 December 2026 | 8.1: the KB-JWT of an agent's call names the call as `obt.call` (Part 4 4.1-03, Part 0 clause 9.1). |
| v1 working draft | 11 December 2026 | Clause 11.3, the limits: a change of the decision record's last entry, or of the entries after its last time stamp with their digests made again, is found only against another copy or a time stamp (11.3-05). |
| v0 working draft | 11 December 2026 | 5.1-04 (new), 5.1-01 (Part 3 OBT-RCP-5.1-10 does not apply: 5.1-04 gives a permit's levels), Annex A.1 and B: the permit's claims are in two levels (Part 0 clause 9.1). The registered, SD-JWT VC and ETSI TS 119 472-1 claims are at the top level, and `rev_id`, `agent`, `acts`, `ts12` and `approval` are in `obt`. The permit's schema, type metadata (`vct#integrity` pins the new file) and example are in that form. No version number changes. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind (design, waits, build or country; Part 0). |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: 7-04 says "might not be" (a possibility); 9-03 says the list is served, not signed, at the address the business chooses; 5.2-06 names the key it means. |
| v0 working draft | 13 December 2026 | 6.2-02: Part 3 OBT-RCP-6.3-05 applies too (one disclosure for each hidden member), as the checker already held. |
| v0 working draft | 13 December 2026 | Editorial: 11.2-17 gives `#own` a sentence of its own, so the profile's definition of `obt:own` is that sentence (it held the permit digest's case too). |
| v0 working draft | 13 December 2026 | 11.3-05: the time stamps of a mandate version and of the decision record should be renewed as a receipt's (Part 3 OBT-RCP-7-10; Part 8 OBT-SEC-6-16). |
| v0 working draft | 13 December 2026 | Editorial: 8.4-01, 10-01, 11.3-03 and 11.3-05 read one way. 8.4-01: a later list is read when it shows 0. 10-01: no authority is listed for a permit with `x5c`. 11.3-03: each kind of fact has its own sentence, so `outside_rule` is a fact again. 11.3-05: "from time to time" is for the last entry only. No rule changed. |
| v0 working draft | 13 December 2026 | Editorial: 11.2-19 says the answer `ask` comes from 11.2-25 (it read as unconditional). No rule changed. |
| v0 working draft | 15 December 2026 | Editorial: 9.1-02 names the receiver that counts a note; in 9.1-04 and 11-08 a note or a halt "changes nothing" (an effect, not a duty of a thing); 5.1-03 reads the key's two levels as the permit's; 6.2-02 says "for each hidden member", as Part 3 OBT-RCP-6.3-05. No rule changed |
