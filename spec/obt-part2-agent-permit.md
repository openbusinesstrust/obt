# OBT Part 2: Agent Permit

**Version:** v0 working draft, 28 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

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
duties of the software that signs for a business and the form in which a business signs its mandate (clause 11).
Clause 11 also states the log and the replay of what was signed, and how that software may offer its check as an
AuthZEN decision point. Clause 12 states a person's approval.

Version 0 does not cover:

- how much an agent may spend, in a permit: that is the business's own (its mandate, clause 11) and the payment
  service's;
- who may sign for a company, and a qualified permit (version 0.5, clause 10.3);
- a chain of delegations from one agent to another: permits never form one (4-05).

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
- [31] OpenID Foundation: "Authorization API 1.0", final specification, 11 January 2026 (AuthZEN, clause 11.4).
- [32] OpenID AuthZEN working group: "AuthZEN Access Request and Approval Profile", Draft 1, the text of the file
  `profiles/authzen-access-request-approval/authzen-access-request-approval-profile-1_0.md` at commit
  `83147c0009a4a609ad11ea5c1077ff86291eef86` of `https://github.com/openid/authzen` (2 October 2026). Clause 11.4
  takes the members, reasons and next actions that it names as they stand there.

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
- [i.28] Directive (EU) 2015/2366 on payment services in the internal market (PSD2), Art. 97.
- [i.29] Commission Delegated Regulation (EU) 2018/389: the regulatory technical standards for strong customer
  authentication and common and secure open standards of communication, Art. 5, 13, 14 and 17.
- [i.30] OpenID AAuth Supervision 1.0, draft 00, 6 December 2026.
- [i.31] OpenID AAuth Rich Resource Requests (R3) 1.0, draft 00, 6 December 2026.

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
- **helper:** a program, a model or an agent that the software that signs for a business runs or calls, and that
  holds no key that signs for the business (4.6).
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
- **Helper:** a program, a model or an agent, the software's own or another company's, that the software that signs
  runs or calls for its own work. It signs nothing itself (4.6).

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

### 4.6 Helpers, and other agents

The software that signs for a business (clause 11) may work with helpers: its own programs, or another company's model
or agent, that it runs or calls. A key store or a signing service that signs only what this software sends it is part
of that software, not a helper.

A party that is neither a helper nor software that the business lets hold its holder key (Part 1 clause 8.1) is
another party. It acts for the business only under a permit of its own. An agent that signs steps for the business
with the key of a permit of its own is another party when it signs, even when the business's software calls it as a
helper.

| Id | Requirement |
| --- | --- |
| OBT-PMT-4-04 | The software that signs for a business, with the holder key or with a permit's key, shall let a helper reach that key only through its own signing. It shall give no helper the key. It shall sign a step that a helper wrote only after the check of 11-01. It shall sign any other text that a helper asks for (a call, a payment, an invoice, a note, a permit, a status list, a cancel note) only when: the text carries or answers a step that passed that check (a call's key binding, 8.2-02; a payment note, Part 11 OBT-TRM-7-22); a rule of the present document has the software sign the text by itself (a status list that keeps every cancel, 9-01; a got note or a refusal note, Part 11 clauses 7.1 and 7.2; version 1 (draft), a cancel of 5.8-03, with its status list and its cancel notes); or a person of the business approved it in the software (12-06; a permit, 7-03; a part note, 11-07; a cancel note, 9.1-01). The rule of a text's form (such as 8.2-02, 9-03 or 9.1-01) says how the software signs it, never that a helper may ask for it. The software shall never sign a text on a helper's word alone. A step that a helper wrote is the step of the software that signs it. [SEC] |
| OBT-PMT-4-05 | The software that holds the holder key or a permit's key shall never give that key to another party (4.6). It shall sign with that key only what its own signing passes (4-04). Another party acts for the business only under a permit of its own (clause 7). A checker relies on a permit only when an issuer or the business's holder key signed it (8.3-01): no permit's key signs a permit, so permits never form a chain. [SEC] |

## 5 Data model

### 5.1 General rules

| Id | Requirement |
| --- | --- |
| OBT-PMT-5.1-01 | Part 3 clause 5.1 shall apply with "receipt" read as "permit", except OBT-RCP-5.1-03 (a permit holds no money), OBT-RCP-5.1-06 (a permit names no code-list edition; its country codes are those of Part 1 Annex A.1), OBT-RCP-5.1-10 (a permit's two levels are those of 5.1-04) and, for `ts12.purpose` alone, OBT-RCP-5.1-08 (5.6-04). |
| OBT-PMT-5.1-02 | A checker shall refuse a permit with a member the present document does not define. A new member comes with a new version of the type (Part 0 principle C2). [SEC] |
| OBT-PMT-5.1-03 | Part 1 OBT-KEY-5.1-03 to 5.1-05 shall apply with "key" read as "permit", and the key's two levels (5.1-06) read as the permit's (5.1-04): an absent member states nothing; dates and times are UTC and real, and `iat`, `nbf`, `exp`, `adm_nbf` and `adm_exp` are before 10000-01-01; a rule reads a member only in its form. |
| OBT-PMT-5.1-04 | The permit's claims shall be in two levels (Part 0 clause 9.1). The top level holds `iss`, `iss_reg_id`, `vct`, `vct#integrity`, `iat`, `nbf`, `exp`, `adm_nbf`, `adm_exp`, `cnf`, `status` and `subAttrs` (and `_sd_alg` as signed). These are registered claims, the names of SD-JWT VC, and the claims of ETSI TS 119 472-1 [1] that the permit uses by their names (`iss_reg_id`, `adm_nbf`, `adm_exp`, `subAttrs`). Whether `subAttrs` takes ETSI's own form is open (5.4-01). The claim `obt` shall hold OBT's own members: `rev_id`, `agent`, `acts`, `ts12`, `approval` and, in the version of the type that has the act `got` (version 1, draft), `copies_to` when there (5.8). A checker shall refuse a member at the other level (5.1-02). [SEC] |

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
| OBT-PMT-5.5-03 | A new act comes with a new version of the type (5.1-02). Version 1 (draft): The act `got` (15) comes with a new version of the type, a draft. A permit of version 0 shall not hold it. **[open: build]**: the `vct` and the type metadata file of that version (5.2-02, 6.3), with `copies_to` (5.8). |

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

### 5.8 `copies_to` (version 1, draft)

A receiver's got note and refusal note go back to the caller (Part 11 clauses 7.1 and 7.2). When a thief holds a
permit's key, the caller is the thief, and the business sees nothing until the other side invoices or delivers. Only a
party outside the thief's path can tell the business, and that party is the receiver.

A permit can name an address in the business's own software where the business takes a copy of what each receiver
says. The thief cannot change that address, as the permit is signed.

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `copies_to` | O | OBT-PMT-5.8-01 | Version 1 (draft): In the version of the type that has the act `got` (5.5-03), it is a member of `obt` (5.1-04). Its value shall be an `https` URI of the business's software (3.1), of at most 256 characters, in the form of a URL of a door file (Part 4 clause 5.4). It shall not be the business's door (Part 4 OBT-PRS-5.4-01): a copy is no call. It should name no person (no mailbox and no name of a person): that software tells a person (5.8-03). The signer shall set it only on the business's word: an issuer from the business's account with it (7.1), the business for a permit it signs (7.2). The signer shall not take it from the agent. An issuer shall give the business each permit that names `copies_to`. A permit of version 0 shall not hold it. A permit that names `copies_to` should not have the `cnf` key of a valid permit that does not: a thief of that key could call with the other one. [SEC] |

| Id | Requirement |
| --- | --- |
| OBT-PMT-5.8-02 | Version 1 (draft): The business's software shall take at `copies_to` the copies of Part 4 OBT-PRS-5.1-12, and shall accept fields up to the sizes of Part 4 OBT-PRS-5.1-02. It shall answer each `POST` there with the status 204 and no content, before it checks the copy, and whether it takes it or not: the answer and its time show the sender nothing. When it limits what it takes, it shall answer 429, never another status (Part 4 OBT-PRS-5.1-13 stops the copies of a permit for 24 hours after a status other than 204, 408, 429 or 5xx). It should limit by the network address that a copy comes from, never over all senders at once, so that one who floods `copies_to` (a thief reads it in the permit) does not use up the copies of the other receivers. It shall drop a copy that carries an OBT field twice or empty, or more than one step or note. It shall check a copy in this order, and drop it at the first check that fails. (1) One of its two texts is signed with the key of a permit of this business that names this `copies_to`, by its permit digest (6.4-01), among the permits the business signed or an issuer gave it: the step, in a copy of a note that the receiver gave (case (a) of Part 4 OBT-PRS-5.1-12); the got note, in a copy of a got note that the receiver took (case (b)). (2) The other text, the receiver's own, is signed with the `cnf` key of the Business Key in `OBT-Key`, or of the permit in `OBT-Permit`, and the note names the step by its step digest. (3) It holds no note of that kind for that step from that business: the note's `from` in case (a), the step's `from` in case (b). A further copy of a note it holds changes nothing, except that it reads that copy's `OBT-Door` when no copy of the note that it took named a door that passed 5.8-03. (4) In case (a), the note passes Part 11 OBT-TRM-7-12 or 7-18 as a third party checks it, with that key or permit for its time `at`. In case (b), the step passes Part 11 OBT-TRM-9-03 or 9-04 with that key or permit for the time `at` of the note, and the note passes Part 11 OBT-TRM-7-12 as a third party checks it. The key is checked in the place of a copy (Part 6 OBT-CHK-5.3-02). It shall read no network before (1) to (3) pass, and then read as Part 4 OBT-PRS-5.4-05 says. It shall keep each copy it takes, as Part 11 OBT-TRM-7-14 and 7-20 say for a note. [SEC] |
| OBT-PMT-5.8-03 | Version 1 (draft): For each copy it takes, the business's software should let a person of the business see the step. It should compare a copy of case (a) (5.8-02) with the record of each software that signs for the business with that permit's key (11.3). For that, it shall read each such record twice, at least 60 seconds apart, both times after the copy arrived. Each read shall be of the record itself, or of an export of it (11.3-06), that leaves out no entry (`left_out`) and starts at entry 1, or more than 300 seconds before the step's `iat`: by 11.3-04 such a record holds every entry of the step, whatever its `iat`. When no read holds a `signed` entry for the step, the software should cancel the permit at once and tell a person of the business. When it cannot read such a record, it should tell a person at once. It need not tell again for a further copy under that permit in the 24 hours after it told, unless a read of such a record of that software has succeeded since. A thief can choose an old `iat`, so that only a read of a long record covers it. For a copy of case (b), the software should tell a person at once when the kept steps of each such software (11.3-01) hold no such step as received (11-05), or when it cannot read those kept steps. After a read of those kept steps that fails, it need not tell again for a further copy under that permit in the 24 hours after it told, unless a read of them has succeeded since. It shall not cancel by itself for a copy of case (b). A cancel never ends (9-01): the software shall not cancel a permit by itself on any other ground of a copy. To cancel a permit that the business signed, it shall set the permit's status (7-08, clause 9). For a permit that an issuer issued, it should ask the issuer to cancel, as 7-08 says. **[open: design]**: a way for the software to ask an issuer for that with no person. When it cancels a permit of either kind, it shall at once send one cancel note (9.1), as Part 4 OBT-PRS-5.1-10 says, to each door that a copy that it took under that permit named (`OBT-Door`, Part 4 OBT-PRS-5.1-12) and that passes this check: the door has the form of a URL of a door file (Part 4 clause 5.4), and the door file, read at the door's host with the receiver's key digest (Part 4 OBT-PRS-5.4-02, 5.4-04), names that door and `cancel` in `takes.kinds`. For a permit that an issuer issued, it shall send them whether or not it can yet ask the issuer. It shall send no cancel note to a door until the door passes this check. Its notes of that cancel end at the first of these times: the permit's `exp` or `adm_exp`; for a permit that the business signed, the longest life of a list (Part 3 OBT-RCP-9.3-02) after it set the permit's status; for one that an issuer issued, the longest life of a list after the `iat` of a status list of the issuer that shows the permit invalid. Until that end, when it cannot read a door's door file, it shall read it again, at most once a minute and at least once every 10 minutes, until it reads it. It may check again, until then, a door whose door file it read and that did not pass. When a door answers a note with the word `again` (Part 4 OBT-PRS-5.1-10), or the note does not reach it (a failed connection, or a status of 408, 429 or 5xx), it shall send that door a note again, at most once a minute and at least once every 10 minutes, until the door takes one or that end comes. For a permit that an issuer issued, it shall also send each door that took a note of it (`OBT-Got`) a new note, signed when it sends it, before the last note that the door took is as old as the longest life of a list less 40 minutes, until that end: 9.1-04 holds a receiver to keep a note only that long, the issuer's lists show the permit valid until the issuer cancels it, and the 40 minutes leave room for three sends again at least every 10 minutes, the last at least 10 minutes before the door's hold of the last note ends (9.1-04). Each note that it sends shall have an `iat` at most the longest life of a list, less 300 seconds, before it sends it: it signs a new note when the last one is older, as a receiver drops a note as old as the longest life of a list when it takes it (9.1-04). It may also run the check of 11-01 on the step, with the mandate it gave the agent, as a hint for that person only: it holds neither the agent's facts nor its totals nor its approval records (11-09, 11-12, 11-13), so its answer is not the agent's. [SEC] |
| OBT-PMT-5.8-04 | Version 1 (draft): A copy proves that the receiver got or refused the step, and when, by the receiver's word (Part 11 OBT-TRM-7-13). It does not prove that the agent's software signed the step. A step signed with a stolen key looks the same, and only the agent's own record (11.3) tells them apart. A copy is sent on a best effort: a receiver may send none (Part 4 OBT-PRS-5.1-12). A business shall never read a missing copy as proof that no step was signed. **[open: build]**: the reference check of a copy, with its vectors. [SEC] |

## 6 Encoding

### 6.1 Format

| Id | Requirement |
| --- | --- |
| OBT-PMT-6.1-01 | A permit shall be an SD-JWT VC [3] in the compact form of RFC 9901 [2]. As stored and as issued it shall carry no KB-JWT. Shown in a call, it shall carry one, signed with its `cnf` key (8.1, Part 4). Beside a deal step signed with its key, it may carry none: the step's signature proves the key. Version 1 (draft): in a copy of a note (Part 4 OBT-PRS-5.1-12), it shall carry none: the copy's note or step, signed with its key, binds it. |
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
| OBT-PMT-8.3-01 | The permit's signature. For a permit an issuer issued, Part 1 OBT-KEY-8-01 shall apply with "key" read as "permit": the header (6.1-02); the chain from `x5c` to a certification authority the OBT issuer list names for permits (10-01), validated at the time of the check, revocation included; the signature; each disclosure; the claims against Annex A.1 and clause 5; and `vct` with `vct#integrity` against the type metadata. For a permit the business signed: the header (6.1-03), the signature by the holder key of the Business Key that `sub_id` names, each disclosure, the claims and `vct`. |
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
| OBT-PMT-9-02 | Part 3 clauses 9.3 (the status list token, with `bits` = 1) and 9.4 (indexes) shall apply. For a permit an issuer issued, Part 3 clause 9.5 shall apply too: on the OBT host its permit lists shall live under its folder's `permits/`. The issuer list has no service of permits. The OBT host reads the seal of a permit list against the issuer's receipt service and its Business Key service. A withdrawal of either service whose authority is on the seal's chain refuses the list's upload, whatever that service's status at the time of the upload (Part 3 OBT-RCP-9.5-02, Part 5 OBT-REG-6-04). A withdrawal of a service of the issuer under another authority does not. |
| OBT-PMT-9-03 | For a permit the business signed, the list shall be signed with the holder key that signed the permit, and served at an https address the business chooses. The list's header shall have `typ` = `statuslist+jwt`, `alg` = `ES256` and no other member. The header rule of Part 3 OBT-RCP-9.3-01 (its `x5c`), 9.3-03, 9.3-04 and clause 9.5 shall not apply. A checker shall refuse such a list when its `exp` is more than two hours after its `iat`, or its `ttl` is more than its `exp` minus its `iat` (Part 3 OBT-RCP-9.3-02). A list read for longer would let a cancelled permit read valid long after the cancel (7-08). The checker shall read no answer from an expired list, nor from one whose `iat` is more than 300 seconds after its own clock (`list_not_yet`), whatever it shows. So a list the business dated ahead before a cancel never outlives it. A list issued after the time a check is about (a past step) and not more than 300 seconds after the clock is read (8.4-01). The checker shall read a list in this order: the header, `sub`, the token's times (`iat` and `exp` whole numbers from 0 to 253402300799, as each date of a permit (5.1-03), `exp` after `iat`, and a `ttl` that is a positive whole number, Part 3 OBT-RCP-9.3-01), the signature, the two hours, then whether the list has expired, and the list itself last. So a list that does not verify, or that lives more than two hours, is refused even when it has expired, and an expired list gives no answer whatever it holds. A business should let a list of its permits live at most 10 minutes (`exp` at most 600 seconds after `iat`), with a `ttl` of at most 60 seconds: a cancel then reaches every receiver within a minute or so. A shorter life means more signatures with no person present (Part 8 OBT-SEC-6-13). When the business's signing service stops for longer than the life of a list, its permits read "do not rely" until it signs again. A checker shall still hold the two-hour limit. [SEC] |
| OBT-PMT-9-04 | When an issuer stops, no status of a permit shall be read from a list that the OBT standby key signed (Part 3 clause 9.6): an issuer that has stopped can no longer cancel a permit (7-08), so a stopped issuer's permits shall not stay valid on its last values. A permit of a stopped issuer gets "do not rely" once no authority on its permit list's chain is `granted`: no anchor of a stop is read for a permit list (Part 3 OBT-RCP-9.6-06 does not apply to it), and the chain is read against the authorities that the issuer list states `granted` now (Part 3 OBT-RCP-9.3-03). The OBT host signs no copy of a permit list: it knows one by its address, under `permits/` (9-02; Part 3 OBT-RCP-9.6-05). The business then gets a permit from another issuer, or signs one itself (9-03). [SEC] |
| OBT-PMT-9-05 | The bound of a cancel (7-08). A receiver that keeps a permit's status list refuses the permit at the latest `ttl` seconds after its last read of the list (Part 3 OBT-RCP-9.3-02). No step binds the business after the `exp` of the last list that showed the permit valid (8.4-01). The business chooses both times when it signs its lists (9-03): they are its risk. [SEC] |

A permit whose Business Key is cancelled fails 8.3-05 without a change to the permit's own status. Every call or step
signed under it fails, and the business need not cancel each permit.

### 9.1 The cancel note (version 1, draft)

A list takes time to reach a receiver. A receiver that keeps a list relies on it for up to its `ttl` (9-05). A cancel
note reaches at once the receivers a business deals with.

| Id | Requirement |
| --- | --- |
| OBT-PMT-9.1-01 | Version 1 (draft): A cancel note shall be a JWS in compact form (RFC 7515) whose header has exactly the members `alg` `ES256` and `typ` `obt-cancel+jwt`. The note's payload shall be I-JSON with exactly `iat` (a NumericDate) and `obt` (Part 0 clause 9.1), an object with exactly `from` (the key digest of the business's Business Key, Part 1 OBT-KEY-6.4-01) and `permit` (the permit digest of the permit it cancels). The note's `typ` names it; it has no version mark of its own. It shall be signed with the holder key of the Business Key that `from` names, and with no other key: no permit's key cancels a permit, its own or another's. A note is final, as a cancel is (9-01). [SEC] |
| OBT-PMT-9.1-02 | Version 1 (draft): A receiver shall count a note only for a permit whose `sub_id` is the note's `from`: a note of one business never cancels a permit of another business, whatever permit digest it names. [SEC] |
| OBT-PMT-9.1-03 | Version 1 (draft): A receiver shall take a note only from a business whose Business Key it holds. It shall check the note's form, that its `iat` is not more than 300 seconds after its clock, and its signature, and shall read no network. From the time it took it, it shall refuse the permit (`permit_cancelled`) in a call or a step as it arrives, whatever list it holds or reads, and shall read no list for it. [SEC] |
| OBT-PMT-9.1-04 | Version 1 (draft): A receiver shall keep a note for at least the longest life of a list (Part 3 OBT-RCP-9.3-02) from the time it takes it: after that, no list signed before the note is in force. A note whose `iat` is that long or longer before the receiver takes it changes nothing, and the receiver shall not keep it. A receiver shall refuse a permit from the time that it took the first note for it (9.1-03). A further note for that permit holds that refusal for at least the longest life of a list from the time that the receiver takes it, and the receiver's got note for it states that time (Part 11 OBT-TRM-7-25). The same note again changes nothing (Part 4 OBT-PRS-5.1-10). A receiver shall keep the notes of at most 64 permits of a business, and at most 8 notes of one permit whose `iat` is less than the longest life of a list before its clock; past either, it shall answer `busy`, and shall rely on no kept list of that business until the longest life of a list has passed since it last answered `busy` to a note of that business. A receiver compares no two clocks: a note it holds counts. [SEC] |
| OBT-PMT-9.1-05 | Version 1 (draft): A cancel note ends no agreement made before the receiver took it, and no open session: an order over a standing step stays an agreement up to its cap (Part 11 clause 12). |
| OBT-PMT-9.1-06 | Version 1 (draft): The reference code is `checkCancelNote` and `makeCancelStore` of `@openbusinesstrust/checker/cancel`, and the option `cancelledAt` of `checkPermit`; its vectors are `fixtures/cancel-vectors.json`. A note travels to a door as Part 4 OBT-PRS-5.1-10 says, and the receiver's got note that names it (Part 11 OBT-TRM-7-25) is the business's proof. **[open: build]**: its forms over MCP and A2A. |

## 10 Trust anchors

### 10.1 A permit an issuer issued

| Id | Requirement |
| --- | --- |
| OBT-PMT-10-01 | Part 1 clause 10.1 shall apply, with "key" read as "permit" and the certification authorities the OBT issuer list names for permits. **[open: design]**: Part 5 Table 3 allows no service type for permits, so version 0's issuer list names no authority for permits, a checker finds no listed authority for a permit whose header has `x5c` (6.1-02), and that permit is `unknown_issuer`. A later version can add a service type for permits to Part 5 Table 3, or read a permit's chain against the issuer's `Receipt/Issuance` or `BusinessKey/Issuance` service, as 9-02 reads the seal of a permit list. |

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
| OBT-PMT-11-08 | The software shall read only a mandate version that approvers approved, each with an approval record (clause 12) over its mandate digest that passes 12-07. The mandate digest names the version's exact bytes (11.2-02 for the form of 11.2). The first version shall be approved by an approver it names. A later version shall be approved by approvers that the version it replaces names: one for a halt, and for any other version as many as the replaced version says (`obt:approvalsNeeded` in the form of 11.2). A halt (a version that allows nothing, 11.2-27) changes nothing but its rules. The software shall never make or change a mandate version by itself: 12-12 is the one case where it writes a version's bytes, when an approver asks for it. [SEC] |
| OBT-PMT-11-09 | The software shall answer `yes`, `no` or `ask` by a fixed check: a function of the bytes of the mandate version in force, the step, and the facts logged before the check (11-15), and of nothing else. The same inputs give the same answer. For a mandate in the form of 11.2, the fixed check shall be the one of 11.2 ([i.9] art. 1161.º a)). [SEC] |
| OBT-PMT-11-10 | A model, or any other reader of text, may change a `yes` into an `ask`. It shall never change a `no` or an `ask` into a `yes`. [SEC] |
| OBT-PMT-11-11 | No text the software receives (a message, a terms document, a tool's answer, a business's name) is an approval, and none changes a mandate. Only an approval record that passes 12-07 approves a step, and only a mandate version that meets 11-08 changes the mandate. [SEC] |
| OBT-PMT-11-12 | The software shall sign a step that the check answers `ask` only after an approval record over that step's digest passes 12-07, for an approver that the answer names. It shall never sign a step that the check answers `no`: a person who wants such a step makes a new mandate version (11-08). [SEC] |
| OBT-PMT-11-13 | One software shall keep a mandate and its running totals, and check and sign the business's proposals under it one at a time, so that two steps never pass the same total at once. [SEC] |
| OBT-PMT-11-14 | From the time a halt is in force, the software shall sign no step for the business, and shall ask the signer of each permit of the business's agents to cancel it at once (7-08). [SEC] |
| OBT-PMT-11-15 | The software shall log each fact from outside the step that the check reads (a Business Key's check, a quote held, an outside rule's answer: 11.3-03) before the check reads it, with its source. It shall log each fact of a step before the step's first `checked` entry, and none after it: a later check of the step reads the same facts (11.4-04). The time of the check is the time its `checked` entry logs (11.3-03). [SEC] |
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
| OBT-PMT-11.2-29 | The reference code is `checkMandate(bytes, { rules })` (the form of a version), `checkMandateStep(mandate, question)` (the answer) and `wideningFaultOf(before, after, { question, approvers, whole })` (whether a version is the one that 12-12 makes) of `@openbusinesstrust/checker/mandate`, with the data rules of `@openbusinesstrust/checker/mandate-rules`. The step in `question` is given by its members, as the text names them (Part 0 clause 9.1). A payload as signed, which holds `obt`, is the caller's error (a TypeError), never read as a step with no members. Their vectors are Part 6 clause 6.10's. |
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
| OBT-PMT-11.3-01 | The kept steps shall be a list of `{ "step", "at" }`: each step the business received, and each step it signed, from its `signed` entry on (sent or not), as its compact JWS, and `at`, the NumericDate when it sent or received the step or, for a step signed and not sent, the time of its `signed` entry (11.4-13), in the order of those times. |
| OBT-PMT-11.3-02 | The decision record shall be a list of entries, each one line of UTF-8 I-JSON with no line feed inside it. Entry 1 shall have `seq` 1. Each later entry shall have the next `seq`, an `at` not before the one of the entry before it, and `prev`: `sha256:` and the base64url of the SHA-256 of the bytes of the entry before it. So an entry changed or taken out breaks the chain after it. [SEC] |
| OBT-PMT-11.3-03 | Each entry shall have exactly `seq`, `prev` (from entry 2), `at` (a NumericDate by the software's clock), `event`, and the members its kind lists here. `mandate`, with `mandate` (a mandate digest): the version is in force from `at` until the next `mandate` entry. The `mandate` entries shall name the versions in the order of the chain, from the first, none skipped. A `mandate` entry may also name the version in force again: nothing changes, and an export (11.3-06), or the record that the software gives its decision point (11.4-12), may start there. `fact`, with `step` (the step digest of the step to check), `fact` and its members. A `key_check` fact has `key` (a key digest) and `result` (`pass` or `fail`). A `quotes` fact has `quotes` (a list of 1 to 64 step digests of `quote`s). When the software matched senders as one business (Part 11 OBT-TRM-8.7-06), the fact also has `same_business`: 1 to 32 groups, each of 2 to 64 different Business Key digests, each the sender of a listed quote or the `assigner`, with no key in two groups. The software shall match the senders as businesses before it logs a `quotes` fact: keys it does not group count as different businesses. An `outside_rule` fact has `rule` (its URI) and `result` (`pass` or `fail`). `checked`, with `step`, `mandate`, `answer`, `because` and, for `ask`, `consent`: its `at` is the time of the check. `approved`, with `step` and `approval`: `sha256:` and the base64url of the SHA-256 of the approval object's bytes (12-02). `signed`, with `step`. `lapsed`, with `step` and `then`, the `obt:onSilence` of the version in force: no approver approved in time (11-02). |
| OBT-PMT-11.3-04 | The software shall write an entry before it acts on it: each `fact` of a step before the step's first `checked` entry (11-15), the `checked` entry before the `signed` one, and for an `ask` the `approved` entry before the `signed` one. A step it never signs has a `checked` entry and, for an `ask` no approver approved in time, a `lapsed` one. The software may also log `lapsed` for any other step it checked and will not sign, so that the step counts in no later total (11.2-22). A lapsed step shall never be signed. Each step the business sends shall have a `signed` entry, written before the step leaves the software (11.4-13 writes it with the signing). The software keeps the step from that entry on, sent or not (11.3-01). The `signed` entry is the step's last. The software shall write no entry for a step after that entry, so an approval of the step that it receives later is kept (12-05) and not logged. The replay reads this rule through 11.3-08 (5) and (8). A record from a start between the `signed` entry and a later entry holds an entry of a sent step after the start. With no `signed` entry for the step, it is `breach` (8). With a second `signed` entry, (5) reads the step as one whose check can be before the start, `not_checked`. The software shall write no entry for a step more than 300 seconds before the step's `iat` (a check is within 300 seconds of it, 11.4-04): so a record from a start (11.3-06) holds every entry of each step whose `iat` is more than 300 seconds after the start. [SEC] |
| OBT-PMT-11.3-05 | The software should take a qualified electronic time stamp (eIDAS Article 3(34), 41(2) and 42), in the form of RFC 3161 as ETSI EN 319 422 profiles it, over each mandate version, and from time to time over the last entry of its decision record, such as each `mandate` entry that names the version in force again (11.3-03). That way, a reader of an export that starts at such an entry knows its time. The time stamp's message imprint shall be the SHA-256 of the version's bytes, or of the entry's bytes. Without one, the times of a decision record are the business's own clock. A time stamp is checked as Part 3 checks one. The replay shall not read it. The software should renew each of these time stamps in the same way as Part 3 OBT-RCP-7-10. The imprint of a renewal is the SHA-256 of the version's bytes, or of the entry's bytes, followed by the DER bytes of each earlier time stamp of that version or entry, in order. [SEC] |
| OBT-PMT-11.3-06 | An export shall be one I-JSON object with exactly `type` (`obt-mandate-export-1`); `mandates`, every version from the first that a `mandate` entry put in force, in the order of the chain, each the base64url of its bytes (a version that waits, 12-13, is in no export until its `mandate` entry), at most 256 of them; `approvals`, the approval records (12-05) of those versions and of the steps the export covers, without the bytes shown, at most 4096 of them; `kept`, the kept steps it covers, at most 65 536 of them; `record`, the entries from entry 1, or from a `mandate` entry (the start: the export holds no entry before it, and its `prev` names one), at most 1 048 576 of them, each a JSON string holding its exact bytes, or, for an entry left out, `{ "left_out": <its digest> }`, never a `mandate` entry; `timestamps`, the time stamps it has (11.3-05), possibly none; and, when there, `not_sent`: the signing input (BASE64URL of the header, `.`, BASE64URL of the payload) of each step that the software checked `yes` or `ask` and never signed (one that lapsed, or still waits), each once, at most 65 536 of them, each at most 65 536 characters, so every step that counts in a total (11.2-22) is in the export; and, when there (version 1, draft), `notes`: the other side's got notes and refusal notes (Part 11 7.1, 7.2) for steps of the export that the business sent, each in its compact form, at most 65 536 of them, each at most 65 536 characters; a note of another deal shall stay out, as an entry of another deal does (11.3-07). A replay of version 0 shall answer `bad_export` for an export that carries `notes`. An export from a start holds in `kept` at least: every kept step that an entry of the record names; every kept step of each deal that such a step is of; each kept step that a step of such a deal answers (a standing step is in no deal); and each kept step that a `quotes` fact of the record names. Its `not_sent` holds at least the steps that an entry of the record names. Whatever its start, an export holds, in `kept` or in `not_sent`, each step that an approval object of the export names together with a version of the export, when the object's record passes 12-07 for that version, for an approver who decides on it (11-08), and the step that it answers (11.3-08 (4)). Its `mandates` and the approvals of the versions still start from the first version (11-08 approves a version by the approvers of the one before it). So `kept`, `not_sent` and `record` stay within their limits however long a business lives; `mandates` does not, and each one touch adds a version (12-12). **[open: design]**: a record from a start that also leaves out the versions before the one in force at the start, with what ties that version to the first approvers (a time stamp of 11.3-05 over the start, and the approval records of each version left out). |
| OBT-PMT-11.3-07 | The business shall give an export only to a party it chooses: its auditor, its insurer, a court or an arbiter. The other side of a deal never gets one. In a dispute, the business gives the export to the court or the arbiter only, with every entry of other deals left out, except the entries of each step that an approval object of the export names together with a mandate version (12-13), when the object's record passes 12-07 for that version, for an approver who decides on it (11-08). Those entries, that step and the step it answers are always in the export, so the replay can hold the version to 12-12 (11.3-08 (4)). An export shall never be published. An approval object in an export may name the digests of steps of other deals, and a left-out entry shows that an entry was there: that much an export shows of other deals. A step in `not_sent` was never sent to anyone: the export shows it to its own receiver only. [PRIV] |
| OBT-PMT-11.3-08 | The replay takes an export and nothing else. It refuses or answers in this order: of two refusals, the one of the lower number applies, wherever its fault lies in the export, and within (4) as (4) says. For 11.3-11 only, it also takes the keys the reader gives, so its codes and its verdict depend on the export alone. (1) The export meets Annex A.4, and each version text and each approval object is base64url, else `bad_export`. A kept step that does not meet Part 11 9-02 is set aside (11.3-12). (2) Each version meets 11.2, names the one before it by `obt:replaces` and `dct:replaces`, and a halt keeps the members 11.2-27 names, else `bad_mandate`. (3) Each version is approved as 11-08 says, by records that pass 12-07, and is in force from the time its last needed approver approved, else `version_not_approved`. An approval record whose object is not I-JSON is set aside (11.3-12): no record of it passes 12-07. (4) The decision record keeps 11.3-02 and 11.3-03 in what every step rests on. First, for every entry: it is one line of I-JSON whose `seq`, `prev`, `at` and `event` keep the chain, a `mandate` entry is in its form, and a record from a start starts at a `mandate` entry, else `bad_record`. Then, in the order of the record, the first fault decides: a `mandate` entry names a version the export holds, else `version_not_approved`; at the start of a record from a start, the versions before the one it names were approved before it, else `version_not_approved`; a `mandate` entry puts the versions in force in the order of the chain, else `bad_record`, and not before the version is in force (3), else `version_not_approved`; and a version that an approval object names with a step (12-13) is, for each such object whose record passes 12-07 for an approver who decides on that version (11-08: an approver of the version it replaces; for the first version, one of its own), the version that 12-12 makes for one step of that object, for the approver of one such object that names that step, else `bad_mandate`. Last, every version is put in force, else `bad_record`. A record that passes 12-07 for no approver who decides on a version makes no one touch of it. 12-12 makes no first version: a first version that such an object names is `bad_mandate`. Such an object names at most one version of the export, else `bad_mandate`: 12-12 makes one version from a check (12-13). The replay reads the step's latest check before the first `approved` entry, before that `mandate` entry, that names for the step any such object of that version, which 12-13 logs before that `mandate` entry: that check said `ask`, named that approver in `consent`, and named the version that the new one replaces, while it was in force; and that first `approved` entry comes before every `lapsed` entry of the step, as 12-13 logs none for a step that has lapsed. This order counts whatever the start, when the export holds both entries, a `lapsed` entry set aside or not. A later check of the step is not the check that the approval answers. So an object received after the version came into force, over the same step, by the same approver or another, reads the same check. An object that names the version with another step needs an `approved` entry of its own. The replay compares members and rules, not bytes (11.2-14, 11.2-25). It checks the permission that 12-12 picks, and the answer `yes` of the new version, only when it can run that check again (6) for the version that the check names and for the new version: a total or a count that either reads stops it when (6) says that the replay cannot know it. In a record from a start, a step whose `iat` is at most 300 seconds after the start's `at` stops it too. The facts that the step's check read can lie before the start, as any entry of such a step can (5). An export that lacks the step or the step it accepts is `bad_mandate`, whatever its start (11.3-06 and 11.3-07 keep them). The same holds for an export that lacks that `approved` entry or that check, except where they lie before the start of a record from a start. An entry set aside (11.3-12) takes no step out of this check. When that first `approved` entry, or the step's latest check before it, is set aside, the export lacks it, and the replay reads no other in its place. An `approved` entry of the step, set aside or not, whose `approval` names no object that the export holds (11.3-06), or cannot be read, can be that first entry: when it comes before the first one that the replay can read, the export lacks that first entry. The replay cannot tell an entry left out, or one set aside whose `step` it cannot read, from an entry of another deal: it reads the entries that it can read. 11.3-07 keeps every entry of such a step in the export. An export that leaves one out can pass where the whole record is `bad_mandate`, as a record from a start can: for example, one that leaves out the step's `lapsed` entry, its first `approved` entry while a later one stands in for it, or an entry before the check that can lie in the window of a total or a count that the check reads (6). An entry of the step after the check stops no check run again. The check lies before the start for the version that the start names and for each version before it. For the version that replaces the start's, it lies before the start in two cases: the export holds that `approved` entry, no `checked` entry for the step before it, and no `fact` for the step; or the export holds no such entry before that `mandate` entry, and no `fact` for the step. A `fact` counts here wherever it lies in the export, before or after that `mandate` entry, and a `fact` or a `checked` entry counts whether it is set aside or not. Each fact of a step comes before its first check (11-15), so an export that holds one holds every check and every `approved` entry of the step. A `checked` entry alone places nothing, as a step can be checked again after its `approved` entry. In each case, the step's `iat` is at most 300 seconds after the start: else every entry of the step is after the start (11.3-04), and the export holds them. So a version in force at the start whose step is so is `bad_mandate`: 12-13 logs the step's `signed` or `lapsed` entry before the version's `mandate` entry. The replay never reads the object's `time` for this: the clock of the business's software can step back (12-01), and the record's `at` cannot (11.4-13). A version that replaces one put in force after the start was checked after the start: the export holds that check. Then the replay holds the version to the members and the rules of 12-12 alone, for that step and approver: the members and the rules it keeps as they are, the single permission it adds, and how that permission is made from a permission of the version it replaces. It reads that step at the time of the start, for the version that the start names and each one before it, else at the time of that `mandate` entry. A permission of the version it replaces that can hold no more at that time may be kept as it is or taken out, as it may have ended after the check. It does not check what needs the check: the permission that 12-12 picks, and the answer `yes`. Such a version still turns only an `ask` into a `yes` (12.5 NOTE). So a record from a start can pass where the whole record is `bad_mandate`: a reader that needs a one touch held to all of 12-12 asks for an export from which the replay can run the check of each step that the object names again, for the version that the check names and for the new version, as (6) says: one that starts more than 300 seconds before the `iat` of each such step, so that it holds every entry of those steps (11.3-04); that starts before the window of each total or count that the version that the check names, or the new version, reads at the time of that check; that leaves out, or has set aside, no entry before the new version's `mandate` entry; and that lacks no step that an `accept` in such a window answers. The replay holds each version before the one that the start names to 12-12 in this way at the start. When a later version of the export was approved before the start, that version can have been in force before the start: a step checked under the start's version is `not_checked`, but what the record itself shows stays a `breach`, as (6) says. Of the record before a start the replay knows only that no entry of it is later than the start's `at`. What breaks for one step is set aside (11.3-12): an entry whose other members break 11.3-03; a fact after a `checked` entry of its step (11-15); a `lapsed` entry whose `then` is not the `obt:onSilence` of the version in force; a `signed` entry that names no kept step, or a kept step whose `from` is not the `assigner` of the version in force; a `checked` entry that says `yes` or `ask` for a step that the export neither keeps nor lists in `not_sent`; a text of `not_sent` that is no step of Part 11 9-02, or a step that the export also keeps. A step of `not_sent` counts in a total as a kept step does. (5) For each `signed` entry: a `checked` entry came before it, and the step did not lapse, by a `lapsed` entry before or after the `signed` one, else `breach` (except `not_checked` with no `checked` entry, for a step whose `iat` is at most 300 seconds after the start of a record from a start that holds no `fact` and no `checked` entry for it before its `signed` entry, set aside or not: its check can be before the start); the version that entry names was in force when it was checked and when the step was signed, else `version_not_in_force`; the step's `iat` is within 300 seconds of the check, and no entry for the step is more than 300 seconds before its `iat` (11.3-04), else `fact_mismatch`. In a record from a start, a step whose `iat` is at most 300 seconds after the start is then `breach` when its check says `no`, else `not_checked`. An entry for it can be before the start. Each listed quote is a kept `quote` of another business received before the check, and `same_business` names no key twice, no key that sent no listed quote and is not the `assigner`, and no sender of a listed quote in the `assigner`'s group, else `fact_mismatch`. (6) The replay cannot run the check again when the step is an `accept` of a step the export lacks (its amount is unknown), or when the version in force reads a total or a count and the replay cannot know it: a step that counts (11.2-22) in a window the version reads is an `accept` whose answered step the export lacks (its money is unknown), or an entry before the check that the export leaves out or that the replay set aside, or the record before the start, can lie in the window: its time is at most the `at` of the next entry that the export holds, its own `at` when it was set aside, or the start's `at`. Then the step is `not_checked`, but what the record itself shows stays a `breach`: a logged `no` that was signed, and a logged `ask` signed with no approval of an approver it named, when no entry between the check and the signing is left out. Else the replay computes the totals and counts from the kept steps and the `checked` entries as 11.2-22 says, runs the check of 11.2 again, and compares the answer, `because` and `consent` with the logged ones, else `answer_mismatch`. So an honest export that leaves out the entries of other deals (11.3-07) is `not_checked`, never `answer_mismatch`. (7) A `no` is `breach`. A `yes` or an `ask` is `not_checked` when an entry between its check and its signing is left out, or set aside and names no step, or when an outside rule decided it (the answer or its `consent` changes when each outside rule's logged answer is `fail`). Else a `yes` is `ok`, and an `ask` is `approved` when an `approved` entry before the `signed` one names an approval record over the step digest that passes 12-07 for an approver the answer named; else `breach`. (8) A kept step the business sent with no `signed` entry is `breach`, except one whose `iat` is at most 300 seconds after the start of a record from a start that holds no entry for it, set aside or not (its `signed` entry can be before the start); one with an entry of its own set aside is `bad_entry` (11.3-12). [SEC] |
| OBT-PMT-11.3-09 | The replay's codes, per step: `ok`, `approved`, `breach`, `not_checked`, `fact_mismatch`, `answer_mismatch`, `version_not_in_force`, `bad_entry` (11.3-12). Its verdict shall be `breach` when a step is `breach`, `fact_mismatch`, `answer_mismatch`, `version_not_in_force` or `bad_entry`; else `not_checked` when a step is, or when the replay set an item aside (11.3-12); else `ok`. For a record from a start, the replay shall give the start's `seq` and `at` with its verdict: the verdict speaks of the steps from there. An export it refuses shall get that refusal's code as its verdict: `bad_export`, `bad_mandate`, `version_not_approved` or `bad_record`. The replay shall name the first version's approvers, so a reader can hold those keys against the persons of the business. It shall read no network and hold no key of its own: the keys of 11.3-11 are the reader's. |
| OBT-PMT-11.3-10 | The reference code is `replayMandate(export, { rules, signerOf })` of `@openbusinesstrust/checker/mandate-replay`, with the data rules of `@openbusinesstrust/checker/mandate-rules`; `signerOf` gives the reader's key for a note's signer (11.3-11). It also answers `no_rules` when its caller gives it none. Its vectors are Part 6 clause 6.10's. |
| OBT-PMT-11.3-11 | Version 1 (draft): The replay also says what each step the business signed rests on beyond the business's own record: `got_note` when a got note of the other side for that step (Part 11 7.1) passes, `refusal_note` when a refusal note (7.2) passes, else `own_word`, with the reason: `no_note`, `note_not_checked` (the reader gives no key for the note's signer) or `note_refused` (a note for the step does not pass). A note passes when it meets its own check (Part 11 7.1, 7.2) and names the step and its two parties; its signature verifies with a key the reader gives for the other side (the reader's own trust in that side's Business Key or Agent Permit, never a key the export carries); that key had not ended at the note's time; and the note's time is not more than 300 seconds before the step's `at` among the kept steps. Of a got note and a refusal note that both pass, Part 11 7-19 decides with the times the notes state, since the export holds no time at which the business got either: a `final` refusal decides; after a refusal whose word is `again`, a got note whose stated time is later counts (the step came again and was taken), else the refusal decides. Of several got notes for a step the latest is read; of several refusal notes the first `final` one in the order of `notes`, else the latest. For each total or count that a step's check read (11.2-22), the replay says how many of the steps it counts rest on each. It gives no counts for a step whose code is `not_checked`. It marks a total incomplete (`complete` false) when an entry before the check was left out or a step in the total's window is an accept of a step the export lacks (the two cases of 11.3-08 (6)). The work an export can ask for is bounded: a note text is read once; the first 8 notes for one step, in the order of `notes`, are read further; a note is held to its own form and to the step's parties before the reader is asked for a key; the reader is asked at most once for each note read that far (so at most 8 times for one step); and a note is checked once. A note that backs no step is named, with its place in `notes` and the first code that applies, in this order: `note_twice` (the same text again), `not_a_note` (also a note whose payload is not in the two levels of Part 0 clause 9.1); for a note of a step of the result, `too_many_notes`, the code of the note's own form (Part 11 7.1, 7.2), `wrong_parties`, `no_signer`, the code of the note's own check, `signer_ended`, `before_send`; and `no_such_step` for a note of no step the business sent in the result (a step the business got is none). This changes no code and no verdict of 11.3-09: a step that rests on the business's own word is no breach. |
| OBT-PMT-11.3-12 | The replay refuses a whole export only for what every step rests on: the export's form (Annex A.4), the versions, their approval, and the chain of the record (11.3-08 (1) to (4)). It sets aside what breaks for one step, and judges the rest (11.3-08). A kept step or a text of `not_sent` that it cannot read as a step is read as one that the export does not hold; an approval record whose object is not I-JSON, as one that passes no 12-07; an entry, as an entry left out at its own `at`. The replay shall name each item it sets aside: an entry by its `seq` and the step it names, another item by its list and its place in that list, from 0. A step that the business signed or sent, and whose own entry was set aside for a fault of 11.3-03 or 11.3-04 (its form, a fact after a check of the step, a lapse with another `then`, a signing of a step that is not the business's, or of a step that the export does not keep), is `bad_entry`, whatever its other entries show. The replay cannot judge it, and the software broke the rules of its record (an honest export keeps each step it signs, 11.3-07). A step that the business neither signed nor sent is not judged: an entry of it set aside makes the verdict `not_checked` (11.3-09). The verdict of an export with an item set aside is never `ok` (11.3-09). [SEC] |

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

### 11.4 The check as an AuthZEN decision point (version 1, draft)

A gateway, an agent runtime or a tool server can use the AuthZEN Authorization API [31] to ask whether an act may go
ahead. The one that asks is the policy enforcement point (PEP). The one that answers is the policy decision point (PDP).

A software may offer its check (11.1) over that API, so that a PEP that speaks AuthZEN enforces the mandate. This
clause says how. It adds no new answer and no new kind of log entry. The PDP is the check of 11.1 and logs as 11.3
says.

An `ask` uses the AuthZEN Access Request and Approval Profile [32]: the PDP denies, and can say that an approval may be
asked for. A PEP that does not know [32] reads that as a denial and signs nothing, so it fails closed. **[open: waits]**
[32] is a draft. The rows on an `ask` (11.4-05, 11.4-06) follow its Draft 1, and change with it.

| Id | Requirement |
| --- | --- |
| OBT-PMT-11.4-01 | A software that offers its check over [31] shall be the PDP itself: it runs the check of 11.1 (for a mandate in the form of 11.2, the check of 11.2), writes the log of 11.3, and reads the approval records of clause 12. A PEP is the software's own signing, or a part of the business's own systems that hands the software a step to sign, such as a gateway in front of it. The software still checks each step before it signs it (11-01). That check is the one of 11.4-04: it writes no `checked` entry when the step already has one under the version in force. A model, or any other helper whose acts the mandate limits, is no PEP (4-04). The PDP shall answer only a caller that it authenticates as a PEP (by TLS client authentication, an OAuth access token, or a call inside one process), and give any other caller an error and no decision. A decision shows what the mandate allows: a caller that may ask could learn its limits one step at a time, and no document of a deal shows them (4-01, 12.4). [SEC] [PRIV] |
| OBT-PMT-11.4-02 | A PEP shall send each evaluation, after the defaults of [31] are applied (an evaluation's own `subject`, `action`, `resource` or `context` takes the place of the one at the top), with: `subject` `{ "type": "obt_signer", "id": <the signer> }`, with the signer as a rule's `assignee` names it (11.2-17): the permit digest, or `https://openbusinesstrust.eu/ns/mandate/v0/terms#own` for the holder key; `action` `{ "name": "obt:sign" }` (11.2-16); and `resource` `{ "type": "obt_step", "id": <the step digest>, "properties": { "signing_input": <the signing input> } }`, with the step digest of Part 11 OBT-TRM-6.2-01. The signing input is the step as the software would sign it: its header and its payload in base64url, joined by `.`, with no signature. The PDP shall compute the step digest from `signing_input` itself, and read the signer and the step's members from it. It shall give no decision (11.4-08) when: the signing input is not the header and payload of a step that meets Part 11 OBT-TRM-9-01 and 9-02 (a version 0 step with a member of version 1 included); the step's `from` is not the `assigner` of the version in force; `resource.id` is not that digest; `subject.id` is not that signer; `action.name` is not `obt:sign`; or `context.approval`, when there, is no object with an `id` that is a text [32]. So a PEP cannot have one step checked and sign another (11-04), have a step checked under the rules of another signer, or put in the record a step or an entry that the replay sets aside (11.3-08 (4), 11.3-12). [SEC] |
| OBT-PMT-11.4-03 | Of the request, the PDP shall read only what 11.4-02 names and, when the request names an approval, the `id` of `context.approval` (11.4-06). It shall take no time, amount, fact, total or approval from the request. It reads the mandate version in force, the facts logged before the check (11-15), the step that the step answers (from the steps the business keeps, 11.3-01) and the approval records from the business's own record. The time of the check is the `at` of its `checked` entry (11-15). So a request gets the answer of 11-09 whoever sends it, and a member that a PEP adds changes nothing ([31]: a receiver ignores a member it does not know). [SEC] |
| OBT-PMT-11.4-04 | For each evaluation it reads whole, the PDP shall answer from the step's `checked` entry under the version in force: a `checked` entry that names that version and was written while it was in force, as the replay reads it (11.3-08 (5)); an entry that names a version before its `mandate` entry is none. For a step that has a `signed` or `lapsed` entry, the PDP shall run no check: it answers from the step's latest `checked` entry, whatever version that entry names. The check of a signed step is the one the replay judges (11.3-08 (5)), and a lapsed step is never signed. When the record holds no `checked` entry under the version in force for any other step, the PDP shall run the check and write the entry before it answers (11.3-04), except for a step whose `iat` is more than 300 seconds from the time of that check: it shall run none and give no decision (11.4-08, `step_stale`, with the time of that check). If signed, such a step would be a `fact_mismatch` (11.3-08 (5)), so the PEP makes it again. When the record holds one, the PDP shall run no new check and write no `checked` entry (the `approved`, `lapsed` and `signed` entries of 11.4-06, 11.4-07 and 11.4-13 are still written). So an evaluation sent again gets the same entry, the step's hold counts once (11.2-22), and the check stays the one that the replay compares with the step's `iat` (11.3-08 (5)). A check under a later version reads the facts logged before the step's first check. The software logs no fact for a step that has a `checked` entry (11-15), and the replay sets such a fact aside (11.3-08 (4), 11.3-12). Every evaluation that the PDP answers from one entry is the same evaluation, with one `evaluation_id` [32]. Each is still a new decision: it reads the approval, the closing time and a lapse again, as [32] asks a decision at the time of enforcement to do. The decision is `true` for a `yes` and `false` for a `no`, except for a step that has lapsed (11.4-07); 11.4-05 and 11.4-06 give it for an `ask`. The PDP shall put in its `context`: `evaluation_id`, `sha256:` and the base64url of the SHA-256 of the bytes of that `checked` entry (the `prev` of the entry after it, 11.3-02); `evaluated_at`, the time of this evaluation in the form of RFC 3339 [8], in UTC, to the second, with `Z` ([32]: when the decision is made); and `obt`, that entry's `step`, `mandate`, `answer`, `because` and, for an `ask`, `consent`. For a `no` it shall also put `reason` `policy_denied`. [SEC] |
| OBT-PMT-11.4-05 | When the answer is `ask` and the request names no approval, the PDP shall answer `false`, with `reason` `approval_required`. When the software offers an access request endpoint [32], the PDP shall also give `access_request`, for a step that the software has not signed, with `expires_at` as 11.4-07 gives it (the closing time, or the end of the step's hold when that is earlier) and `endpoint` that endpoint; a software that offers none shall give no `access_request` [32]. The software shall run the access request service itself. The service shall take a request only for a step whose `checked` entry under the version in force answered `ask`, that has not closed or lapsed, and that the software has not signed; else it shall answer with the errors of [32] (`invalid_denial_binding`, `expired_denial`). Its approval page shall show the step (12-09, 12-10) to an approver the answer names in `consent`, ask that approver's passkey (12-04), and log `approved` (11.3-03) only while the step is still not signed, closed or lapsed: 11.3-04 logs no entry for a signed step, and no approval passes a closed or lapsed step (11.4-06). Its approval result shall have as `id` the approval digest (11.3-03), as `approved_at` the approval object's `time`, and as `approved_until` the value of 11.4-07; it shall read no `requested_until`, as an approval holds for its step until the step closes or its hold ends (11.4-07). So `evaluation_id` binds the request by reference (a deployment with shared state, [32]), and the PDP shall give no `binding_token`. When the approver also widens the mandate (12.5), the new version comes into force only after the step's `signed` or `lapsed` entry (12-13): when the PEP asks again and the software signs the step, or when the step closes unsigned and the software logs `lapsed` (11.4-07). A request that names no approval gets no `true` for an `ask`, even when the record holds an approval of the step. [32] binds an approval to the request it completes. [SEC] |
| OBT-PMT-11.4-06 | When the request names an approval (`context.approval`), the PDP shall read its `id` as an approval digest (11.3-03), find the approval records of that digest in the business's own record, and trust no other member of `context.approval` [32]. The requester of [32] is the signer that `subject` names, and the step names that signer: an approval of the step applies to it alone, through any PEP that the PDP answers, as each acts for the business. The PDP answers from the step's `checked` entry under the version in force (11.4-04). For a `yes`, the decision is `true`, except for a step that has lapsed: `false`, with `reason` `approval_expired` and `next_action` `none`. For a `no`, it is `false`, with `reason` `policy_denied` and `next_action` `none`. For an `ask`, it is: (1) `false`, with `reason` `approval_unverifiable` and `next_action` `none`, when no record has that digest; (2) else `false`, with `reason` `approval_expired` and `next_action` `none`, when the step has closed or lapsed (11.4-07); (3) else `false`, with `reason` `out_of_scope`, when the approval object names no step digest that is this step's (12-07 (5)), or when a record passes 12-07 for this step but for no approver that the answer names in `consent` (as when a later version names other approvers). Its `next_action` is `request`, with a new `access_request` (11.4-05); from a software that offers no access request endpoint, or for a step that the software has signed (11.4-05), it is `none` [32]; (4) else `true` when a record passes 12-07 for this step and for an approver that the answer names (11-12), with `context.approval`: its `id`, `approved_at` (the approval object's `time`, in the form of 11.4-04) and `approved_until` (11.4-07); (5) else `false`, with `reason` `approval_unverifiable` and `next_action` `none`. Before it answers `true` in (4), the PDP shall log `approved` for this step and this approval (11.3-03), when the record holds no `approved` entry for this step and this approval, and no `signed` entry for the step (11.3-04, 12-13): an approval object may list several steps (12-01), and the replay reads an `approved` entry for each step that the business signs (11.3-08 (7)). Each `next_action` is the one that [32] gives its reason, except for `approval_expired`: `none`, not `request`, as no approval helps a step that has closed (11-02). [SEC] |
| OBT-PMT-11.4-07 | A step's closing time is the earliest of its own `until` and, for a step that answers a proposal of the other side, the time that proposal closes: its `until` (11-02); for a sealed call, its `sealed_until`, as a step that answers a call is signed before the sealed step, which counts only before that time (Part 11 OBT-TRM-11-02, 11-03); or sooner, for a `quote`, an `offer` or an `order`, when the business's record shows that it closed sooner (Part 11 OBT-TRM-8.2-02: the business received a later step of its signer in the deal, or sent an answer to it other than a request for more time or an offer that Part 11 OBT-TRM-8.1-05 refuses: a step it keeps and sent, whose `signed` entry can lie before the start of the record, 11.4-12). Of two steps of one signer, the later is, in a version 1 deal, the one with the later `iat` (Part 11 OBT-TRM-8.2-02). In a version 0 deal, the later is the one the business got later (Part 11 OBT-TRM-8.2-03). The PDP reads only the closings that the record shows: a later step signed with another key of the same business, or a key or a permit that ended, is not read, so the step closes later, never sooner. The other side refuses an answer that comes after the close (Part 11 OBT-TRM-8.2-02). A standing step closes at its `until` only. It is open to any number of orders (Part 11 OBT-TRM-8.2-04), and its status, which can end it sooner, is not in the record (the seller refuses an order after that end). A `decline`, a `deliver` and a `confirm` may come after the step they answer closed (Part 11 OBT-TRM-9-06): no step that they answer closes them. A `decline` is the step that a software signs on silence, after that step closed (11-02). A `deliver` and a `confirm` follow an agreement (Part 11 OBT-TRM-8.7-01, 8.7-02). The PDP reads the step that the step answers from the steps the business keeps (11.3-01). When the PDP needs that step and does not hold it, it gives no decision (11.4-08, `answered_unknown`). A step is open before its closing time and closed at it (Part 11 OBT-TRM-5.3-23), judged at the time of the evaluation. A step with no closing time (a first `request`, a `decline`, a `deliver`, a `confirm`, each with no `until` of its own) is open to the last NumericDate, `9999-12-31T23:59:59Z` (Part 11 OBT-TRM-5.1-04). `expires_at` is the closing time, or the end of the step's hold when that is earlier, as [32] reads it: the hint expires at it. `approved_until` is the second before it, as [32] reads it: the approval holds through it; for a step with no closing time whose hold does not end, the last NumericDate. A check holds its step (11.2-22) through the calendar month (UTC) after the month of the check: the hold ends at the first second of the month after that. A step with a `lapsed` entry (11.3-04) has lapsed: it is never signed. The software shall sign no step that has closed, as the business's record shows it: an `accept` of a closed step is no agreement (Part 11 OBT-TRM-8.2-02), and the amount of a step that is never sent would stay held (11.2-22). So, before it answers any evaluation of a request, the PDP shall log `lapsed` (11.3-04) for each step of `not_sent` (11.3-06: a check said `yes` or `ask` for it, and its amount counts until a `lapsed` entry, 11.2-22) that has no `signed` or `lapsed` entry, when: an entry of the record for the step was set aside (11.3-12: it is never signed); its latest `checked` entry answered `no`; the step has closed; its hold has ended; or that entry is not under the version in force and the step's `iat` is more than 300 seconds from the time of the evaluation (no check can now pass it, 11.4-04). It shall do the same, before it decides, for the step of an evaluation that one of these now holds for. A hold so ends once its step can no longer be signed, whether a PEP asks about it again or not. For a step that has closed, has no `signed` or `lapsed` entry, and has no `checked` entry under the version in force, the PDP shall run no check and give no decision (11.4-08, `step_closed`). When the answer is `ask`, the request names no approval, and the step has closed or lapsed, the PDP shall answer `false`, with `reason` `step_closed` and no `access_request`; for a `yes` of a step that has lapsed, the same. A `yes` reads the lapse alone. As the PDP logs `lapsed` for each step not signed that has closed, a `yes` past its closing time is `true` only for a step that the software signed. A signed step never lapses (11.3-08 (5)): a PEP can ask again after the software signed the step. |
| OBT-PMT-11.4-08 | The PDP shall answer a request that this binding does not take with the HTTP status 400 and no decision: no JSON object; `evaluations` that is no list of objects, or a list of more than 64; `options` that is no object; an `evaluations_semantic` other than `execute_all` and `deny_on_first_deny` (11.4-09); or an evaluation with no `subject`, `action` or `resource`, its own or at the top, which [31] requires. A signing input of more than 65 536 characters, the longest text of `not_sent` (11.3-06), is no step (11.4-02). The PDP shall run no check for an evaluation that 11.4-02, 11.4-04 or 11.4-07 gives no decision. It shall answer such an evaluation alone with the status 400 and, as the body, its code, `: ` and a text; in a list, with `decision` `false` and `context.error`: `status` 400, `code`, `message` and, for `step_stale`, `time`, the time of the check that would have run, in the form of 11.4-04 ([31] gives an error in one evaluation with `status` and `message`; a receiver ignores a member it does not know). The codes are `bad_evaluation`, `not_a_step`, `wrong_business`, `wrong_step`, `wrong_signer` and `wrong_action` (11.4-02), `step_stale` (11.4-04), `step_closed` and `answered_unknown` (11.4-07), `bad_entry` (an entry of the record for the step was set aside, 11.3-12: the step is never signed) and `total_unknown` (a total or a count that the check reads can hold an entry set aside, or an `accept` whose answered step the software does not keep: the PEP sends the evaluation again once the software keeps that answered step, or makes the step again once no such entry lies in the window of that total, 11.2-22). When several codes apply to one evaluation, it gets the first of: `bad_evaluation`, `not_a_step`, `wrong_business`, `wrong_step`, `wrong_signer`, `wrong_action`, `bad_entry`, `answered_unknown`, `step_closed`, `step_stale`, `total_unknown`. A PEP shall act on the code, never on the text. An approval record of the record's state whose object is not base64url does not make the PDP answer 500 by itself. The PDP sets that record aside, as one whose object is not I-JSON (11.3-12), so the record approves no version and no step. When an object that the PDP can read names a step with a version (12-13), an `approved` entry of that step that names no approval record that the PDP can read (such a record, or one that the software no longer holds or that changed: an entry names a record by the SHA-256 of its object, 11.3-03), with no `approved` entry of the step before it that names a readable object of that version, can be the first one for that version (11.3-08 (4)): once that version is in force, the PDP cannot read it, and answers 500; while it waits (12-13), the PDP reads no such version. It also answers 500 when the records that it can read no longer approve a version in force (11.3-08 (3)). The software leaves it out of an export: the replay refuses an export that holds one (11.3-08 (1)). When the PDP cannot read what every step rests on (11.3-12: the versions, their approval, the chain of the record; an entry left out; no version in force; a record from a start that 11.4-12 does not allow), or the software cannot gather the facts of a check, or gathers facts that do not fit the step (11-15), the PDP shall answer the status 500, give no decision and write nothing: a decision is never made from what could not be read. It shall answer a caller that it does not authenticate as a PEP (11.4-01) with 401 or 403. So a `false` with a `reason` comes only from a check, an evaluation that gets no decision writes no `checked` entry, and a request refused whole writes no entry. [SEC] |
| OBT-PMT-11.4-09 | The PDP shall run the evaluations of one request one after another, in their order, each after the `checked` entry of the one before it (11-13). So each reads the hold of each `yes` or `ask` before it (11.2-22). [31] lets a PDP run them at the same time; this binding does not. With `deny_on_first_deny`, the list ends at the first `false` or error [31]: an evaluation after the end is not checked and writes no entry. The PDP shall refuse `permit_on_first_permit` (11.4-08): its list holds alternatives, of which the PEP signs one, and a check holds the amount of each step that it answers (11.4-11). [SEC] |
| OBT-PMT-11.4-10 | The PDP shall offer none of the search APIs of [31] (subject, resource, action): a search would list what the mandate allows (11.4-01). It shall name no search endpoint in its metadata [31]. When the software offers an access request endpoint [32], the metadata names it as `access_request_endpoint`, with the capability `urn:openid:authzen:capability:access-request`. The PDP should serve its metadata only to the PEPs it answers. A PEP shall give no decision, no part of its `context` and no text made from them to any party outside the business, the other side of a deal included: a denial's `because` names a limit of the mandate (11.2-26), and a `true` after an approval shows that a person approved (12.4). [SEC] [PRIV] |
| OBT-PMT-11.4-11 | [31] reads an evaluation as a question. A check is more: its `checked` entry holds the amount of a step that commits the business to pay, until a `lapsed` entry (11.2-22). So a PEP shall ask only about a step that the software would sign next (11-01), never to learn what the mandate allows. The software should log `lapsed` (11.3-04) for a step it asked about and will not sign, so that the hold ends; the PDP logs it itself once the step closes, or once no check can pass it (11.4-07). A hold that stays makes the check answer `no` or `ask` sooner, never `yes`. A step asked about again counts once (11.2-22): a PEP may send an evaluation again, and gets the answer of the same entry (11.4-04). A PEP is a part of the business's own systems (11.4-01). A PEP that asks about steps it does not sign holds the business's own budget until those steps close or their holds end, and the business answers for it. [SEC] |
| OBT-PMT-11.4-12 | The reference code is the module `@openbusinesstrust/checker/authzen` of the reference checker package. `decideAuthzen` is the PDP of this clause, run on a business's record in the form of an export (11.3-06) with no entry left out. It reads the versions that a `mandate` entry put in force (a version that waits, 12-13, may be given: it is read from its `mandate` entry on). It reads the record with the code of the replay (11.3-08), except that it sets aside an approval record whose object is not base64url (11.4-08). It answers one request and gives what 11.4-13 writes (the entries, the steps to add to `not_sent` and, for the software's own signing, the steps to sign). `authzenRequestOf` makes the request of 11.4-02 from a step's signing input. Their parts are there too: `readAuthzenRequest` reads a request as 11.4-02, 11.4-03 and 11.4-08 say; `stepFreshAt` says whether a step can still be checked at a time (11.4-04), and `closingTimeOf` gives a step's closing time (11.4-07); `authzenDecisionOf` makes the decision of 11.4-04 to 11.4-07 from what the PDP found. None of them reads a store or a network: the software keeps the record and writes what `decideAuthzen` gives. As it reads the record as an export, `decideAuthzen` serves a record within the limits of 11.3-06 (256 versions, 4 096 approval records, 65 536 kept steps, 65 536 steps not sent, 1 048 576 entries). Past those limits, it gives 500 (11.4-08). So the software may give the record from a start (11.3-06) instead of from entry 1. The start is a `mandate` entry whose `at` is before the calendar month (UTC) of the record's last entry, an hour or more before that entry, and before the first entry of each step held (11.4-07). Each check is at the time of the record's last entry or later (11.4-13), so no total or count of a check reaches the start (11.2-22). The record from a start holds in `kept` what 11.3-06 says. It also holds there every kept step of the deal of each step of the request, each kept step that such a step answers, and each kept step that the facts the software gathers for it name. It holds in `not_sent` the steps that a `checked`, `signed` or `lapsed` entry of the record names, and holds, in `kept` or in `not_sent`, each step of a one touch of a version that the record puts in force, and the step it answers (11.3-06). It gives the same answers as the whole record would give, with two exceptions. A step whose checks all lie before the start is no longer fresh: it gets `step_stale` or `step_closed`, never `true`. A version that an approval object names with a step, whose check lies before the start, is held to the members and the rules of 12-12 alone, and one whose step's `iat` is at most 300 seconds after the start is held to 12-12 without that check run again, as the facts it read can lie before the start (11.3-08 (4)): the record from a start can then be decided on where the whole record gives 500. Each answer of `decideAuthzen` gives such a start, `start`: the `seq` of the latest such entry of the record it read, before the first entry of each step held in that record, else the first entry of the record it read (entry 1, or its own start). So the start holds whether or not the software writes the answer. To keep one near, the PDP names the version in force again (11.3-03) in its first write of each calendar month (UTC), and a hold ends with the calendar month after its check (11.4-07). So the start is never more than a few months back. A record from a start that is not before the windows of a check at the time of its last entry, or that holds a step of `not_sent` with no `checked`, `signed` or `lapsed` entry, gets 500, except a step that no entry of the record names and that an approval object names together with a version that the record puts in force, whose record passes 12-07 for that version, for an approver who decides on it (11-08). The export holds such a step for 12-12 (11.3-06), and 12-13 logs its `signed` or `lapsed` entry before that version's `mandate` entry, so its entries lie before the start. Asked for, it gets `step_stale` or `step_closed`. A step that only a version that waits names, or only a record that passes 12-07 for no version, for an approver who decides on it, is given as any step is: with an entry of the record that names it. Their vectors are Part 6 clause 6.10's. |
| OBT-PMT-11.4-13 | The software shall write what one answer of the PDP adds (its entries, the steps it adds to `not_sent`, and the steps it signs) in one write, all of it or none, and only when nothing the PDP read has changed since: the record still ends with the entry that the PDP read, and the business keeps no step that the PDP did not read (a step that arrived since can close another, Part 11 8.2-02); else it shall write none of it and ask the PDP again, which reads the record anew. So two answers made at the same time cannot both use one budget (11.2-22), or both log a check of one step (11-13). The PDP shall write no entry that a replay would set aside (11.3-12). The `at` of each entry is the later of the software's clock and the `at` of the entry before it (11.3-02). A clock that goes back writes no entry before the one it follows, and the decision gives that `at` as `evaluated_at`. When the PEP is the software's own signing (11.4-01) and the decision is `true`, the software shall sign the step, keep it (11.3-01), take it out of `not_sent` and log `signed` (11.3-03) in that same write. So no later answer reads the step as not signed. The kept step's `at` is the time of its `signed` entry; a step that the software then cannot send stays kept and counts (11.2-22), as a step sent does. Only that call signs: a `true` to any other PEP writes no `signed` entry and signs nothing, and the software signs the step only on its own call, which decides again (11.4-01). A PEP that gets no answer sends the same signing input again, and gets the answer of the same entry (11.4-04). [SEC] |

## 12 The approval record

An approval record is how an approver approves a mandate version (11-08), a step the check answers `ask` (11-12), or a
part note (11-07). The person's passkey signs a digest of exactly what the person approved. The record stays with the
business. It is evidence for the business's own audit, for a replay (11.3), or for a dispute.

### 12.1 The approval object

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-01 | An approval object shall have exactly three members. `steps`: a list of 1 to 16 entries, in the order of the bytes of `step`, none twice, each with exactly `step` (the step digest of a step the person approved, Part 11 OBT-TRM-6.2-01, the part digest of a part note the person approved, Part 11 OBT-TRM-8.8-03, or the mandate digest of a mandate version the person approved, 11.2-02: the prefix tells them apart) and `shown` (`sha256:` and the base64url of the SHA-256 of the bytes the software showed the person for that step: the terms document, or a page it made from the step and the document; for a part note, a page it made from the note and the facts the key presentation shows; for a mandate version, the page of 12-11, which it made from the version and the version it is compared with; when the object also names a step (12-13), the page of that step holds this page whole, marked as such). `time`: a NumericDate [23] from 0 to 253402300799 (the last second of the year 9999), when the person approved, by the clock of the business's software. `type`: `obt-approval-1`. |
| OBT-PMT-12-02 | Its exact form shall be its JCS serialization (RFC 8785 [22]) in UTF-8. Its members are integers and ASCII strings with no character JSON escapes, so that form is the object written with no white space, its members in the order `steps`, `time`, `type`, and each entry's in the order `shown`, `step`: `{"steps":[{"shown":"sha256:...","step":"sha256:..."}],"time":1801306800,"type":"obt-approval-1"}`. |
| OBT-PMT-12-03 | The challenge shall be the SHA-256 of those bytes: 32 bytes. No server makes it, so a person may approve while the software is not in touch with the other side. |

### 12.2 The assertion and the record

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-04 | The software shall ask an approver's passkey for a WebAuthn assertion [21] with that challenge, with user verification required, for the relying party of the software that signs for the business (clause 11), where the passkey is registered for the approver's account with ES256 (COSE algorithm -7) only. |
| OBT-PMT-12-05 | The approval record shall hold the approval object's bytes, the credential id, the authenticator data, the client data JSON, the signature, and the bytes shown for each step. The business shall keep it with its mandate and its log (11-05). It shall never be sent in a deal: no OBT document of a deal shall carry it. An export carries it, without the bytes shown (11.3-06, 11.3-07). [PRIV] |
| OBT-PMT-12-06 | The software shall read a mandate version, sign a step the check answers `ask`, or sign a part note, only after an approval record passes 12-07 for that version, step or note (11-07, 11-08, 11-12). |
| OBT-PMT-12-09 | The bytes shown for a step (`shown`, 12-01) shall be a page that the software that signs for the business makes (clause 11), never a document of the other side alone. For a step that makes an agreement or answers one, the page shall show, before any text of a terms document: the plain members of the agreed terms (Part 11 OBT-TRM-8.3-02; for an `accept`, those of the step it accepts, as an `accept` carries none of its own), each amount with its currency, and every `pay_to` entry; and the other side's identifiers as its checked Business Key shows them, beside the identifier that the business's software holds for that business from a source of its own (its record of the supplier or the customer, the contract, the order), and whether they are equal; for the first payment to a business, the page shall show that no such identifier is held, when none is. A `valid` key shows that the other side is a business. Only that comparison shows that it is the business the approver means. When one approval covers more than one step (12-01: up to 16), the page shall show each step's members apart, and the sum of the amounts for each currency. So an amount in a terms document that differs from the step's is seen beside the step's own. [SEC] |
| OBT-PMT-12-10 | The software shall mark each text on a page it shows an approver (`shown`, 12-01) with who wrote it, the mark in the approver's language: the step, the part note or the mandate version itself (its own members); a checked credential (the facts a Business Key or a permit shows, with its verdict and its signer); the business's own records; a person of the business (a note to the approver); the software by a fixed rule (a member in words, a sum, a comparison, the check's answer, a change and its mark under 12-11); the other side (a terms document, a message, a name); another party (a payment service, a price source); the software or a model in any other way (a summary, a hint, a recommendation); or an outside rule (11.3-03). It shall show the members, the checked facts and the texts of fixed rules before any text of the other side, of another party, or of the software or a model that no fixed rule made. It shall never mark words that a model made as a member's own, show them in the place of a member, or show them as the word of the business, of a signer of a credential or of the other side. [SEC] |
| OBT-PMT-12-11 | The software shall make the page for a mandate version (12-01) by a fixed function of the version's bytes, the bytes of the version it is compared with, the approver's language and the version of the software, and of nothing else: every table it reads (words, number and date forms) is part of that version of the software, and it shows times in UTC. On the page it shall show in words each rule (Annex C gives words for most), and the version's `assigner`, each approver of `obt:approvers` (its key, origin and RP ID), `obt:approvalsNeeded` and `obt:onSilence`, and name the version of the software and the language. For a version that replaces another, it shall show first each of these that was added, taken out or changed, beside what it replaces; a rule is matched with the rule of the same name (11.2-14). It shall compare a version that replaces a halt (11.2-27) with the last version before it that is not a halt, and name that version. It shall mark as a widening each change that can give `yes` where the compared version gave `no` or `ask`, or `ask` where it gave `no` (a higher limit, a later end, one more counterparty or kind of step); each approver added or changed; each duty that names another approver (11.2-19); a lower `obt:approvalsNeeded`; a changed `assigner`; and `obt:onSilence` changed from `nothing` to `decline`. It shall also mark each change of which it cannot tell whether it widens the mandate. [SEC] |

### 12.3 Checking a record

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-07 | A checker of an approval record for one step is given the approver's registered public key, the origin of the software that signs for the business (clause 11), and its RP ID (by default the origin's host name, with no port). It shall hold the step approved only when all these pass. (1) The approval bytes are the form 12-02 gives of an object that meets 12-01. (2) The client data JSON is UTF-8 JSON with no member name twice in one object (RFC 7493 clause 2.3). Its `type` is `webauthn.get`; its `challenge` is the base64url of the SHA-256 of the approval bytes; its `origin` is the given origin; its `crossOrigin` is absent or false. (3) The authenticator data's RP ID hash is the SHA-256 of the RP ID, and its flags say UP and UV. (4) The signature, in the DER form WebAuthn gives for ES256, verifies under the registered public key (COSE algorithm -7), over the authenticator data followed by the SHA-256 of the client data JSON. (5) The step digest of the step, the part digest of the part note (Part 11 OBT-TRM-8.8-03), or the mandate digest of the mandate version (11.2-02) asked about is the `step` of an entry of `steps`. (6) For a step, `time` is not before its `iat`; a part note and a mandate version have no time to compare. A mandate version is asked about by its bytes (11.2-01); a step or a part note, by its JWS or by its signing input (its header and payload, with no signature). A JWS whose header is the header of Part 11 OBT-TRM-8.8-05 is asked about as a part note, by its part digest. A JWS whose header is a JSON object that holds that `typ` and is not that header is no step and no part note. Each other JWS is asked about as a step, and its payload is read as a step's is (Part 11 OBT-TRM-9-01). When the checker holds the bytes shown for that step, their digest is the entry's `shown`. [SEC] |
| OBT-PMT-12-08 | The reference code is the function `checkApproval(record, step, { publicKey, origin, rpId })` of the reference checker package (`@openbusinesstrust/checker/approval`), which takes the steps of 12-07 and answers a code for each way a record fails. `step` is a step or a part note as its compact JWS or as its signing input (its header and payload, with no signature: a decision point checks an approval before the step is signed, 11.4-06), or `{ mandate: <the version's bytes> }`. Its vectors are Part 6 clause 6.7's, and for a mandate version clause 6.10's. |

### 12.4 Limits

- The passkey's own prompt does not show the terms: the software's screen does, and `shown` names what it showed.
- The words and the layout of a page are the software's own. OBT states what a page shows first, and that each text
  names who wrote it (12-09, 12-10). The page of a mandate version is fixed (12-11). A reader that runs that version
  of the software, in that language, can make the page again and compare its digest with `shown`. The approval record
  names neither the version of the software nor the language, so the business gives them beside the export.
- One record is one approver. A step that the check answers `ask` is approved by the one approver its duty names
  (11.2-19): version 0 has no rule that asks two approvers for one step, as `obt:approvalsNeeded` does for a new
  mandate version (11.2-11). **[open: design]** Two approvers for a step.
- A record proves that the holder of the passkey approved, after the passkey verified its user. It does not prove that
  the person may bind the business: that power is a qualified fact (version 0.5, clause 10.3).
- A record shows nothing to the other side, and it does not change whether a step is an agreement (Part 11 clause 8).
- A step carries no mark that a person approved it. Over many deals, such a mark would show the other side the amount
  above which the business asks a person. That amount is a limit from the mandate, which no document of a deal carries
  (4-01). **[open: design]** A receiver that needs a person's yes for its own reasons. A form that shows nothing of the
  mandate: the receiver asks for it, and the business's software then asks a person for every step to that receiver
  (a `yes` may become an `ask`, 11-10). So the mark says only that the receiver asked.
- A record is not the strong customer authentication that a payment service applies to a payment (Directive (EU)
  2015/2366 [i.28] Art. 97; Delegated Regulation (EU) 2018/389 [i.29]). It binds a person's yes to the exact step, as
  Art. 5 of that Regulation binds an authentication code to the amount and the payee. But its relying party is the
  software that signs for the business, and the payment service never sees it (12-05). For a payment that an agent
  starts with the act `pay` (5.5), the payment service applies its own authentication, or one of that Regulation's
  exemptions (for example Art. 13, 14 or 17).
- The challenge is the digest of what the person approves (12-03), so that an approval needs no server. WebAuthn asks
  for a random challenge, and this one is not random. A replayed assertion approves only the same object again, which changes
  nothing.
- The check reads neither the backup flags of the authenticator data nor its signature counter: it keeps no
  registration to compare them with, and runs with no server.

### 12.5 Approve a step and widen the mandate

When the check answers `ask` for a step, the software may also offer a wider mandate version on the page of that step.
That version allows, from now on, the same kind of step with the same other side, up to a limit, until an end, with no
person. One approval object names the step and the new version (12-01), and one passkey assertion approves both. So an
approver who would say yes to the same step again and again can stop being asked each time.

Each widening stays a version: bytes with a digest, approved as 11-08 says, shown on its page with the change marked
(12-11), and read by the replay (11.3).

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-12 | The software shall offer a wider version only with a `quote`, `offer`, `order` or `accept` that the check answered `ask` and whose amount the check derives (11.2-21). It shall make one only when an approver asks for it on the page of that step, never by default (11-08). It shall make it from the version that the step's `checked` entry names, while that version is in force, by a fixed function of the step, that version, the limits that the approver chose and a new random `uid` (11.2-05): that version with one more permission and without the permissions that can no longer hold (below), and no other change except the `uid`s that 11.2-14 derives from the new one, and `obt:replaces` and `dct:replaces` naming that version (11.2-09). It shall take out each permission that can no longer hold: one with an `obt:checkTime` constraint `lt` a time not after the step's `checked` time, or `lteq` a time before it. The new permission has a name of its own: no rule of the version it replaces has that name, so the page of 12-11 shows it as added. It is made from the permission with a duty that held for the step and names this approver (11.2-25 (3); of several, the one whose `uid` sorts first), without its duty and with all its constraints, each under its own name. The new permission has these added: the step's signer as its `assignee` (11.2-17); the step's kind (`obt:stepKind`), its other side (`obt:counterparty`) and its currency (`obt:currency`), each with that one value; the approver's limit for each step, `obt:amount` with `lteq` for a step that commits the business to pay (11.2-22), else with `gteq`, within each bound on `obt:amount` that the permission holds; an end (`obt:checkTime` with `lt`); and any total or count of 11.2-22 that the approver chose. The software shall offer the version only when it meets 11.2 and its fixed check (11-09) answers `yes` for that step, at the logged time of the step's `checked` entry and with the facts and the counted steps that this check read. It shall log no `checked` entry for this trial. The new version needs the approvals of 11-08, as any version does (12-13). The replay checks the version against this rule (11.3-08 (4)). [SEC] |
| OBT-PMT-12-13 | One approval object may name the step and the new version (12-01); a checker checks the record for each by itself (12-07). The software shall name a mandate version together with a step in one approval object only when 12-12 made that version for that step: a replay reads such a version as one that 12-12 made (11.3-08 (4)). The step passes by its own approval, under the version it was checked under (11-12). When the software receives such an approval object for a step that it has not signed, and that has not closed or lapsed, it shall log the `approved` entry that names the object for the step before any later entry of the step: the replay reads the check before it (11.3-08 (4)). The decision point logs it before its `true` (11.4-06). For a step that has closed or lapsed, the software logs none: a first `approved` entry for the step and the version after the step's `lapsed` entry is `bad_mandate` (11.3-08 (4)). For a step that it has signed, it logs none either. A step's `signed` entry is its last (11.3-04). A record from a start that holds an entry of a sent step after the start and no `signed` entry for it is `breach` (11.3-08 (8)). The export keeps the object (11.3-06). The software shall log the step's `signed` or `lapsed` entry before the new version's `mandate` entry: a step checked under one version, and signed under the next with no check under it, fails the replay (11.3-08 (5)). The replay reads this order only so: a step checked again under the new version (11.4-04) and signed under it passes, as that version lets it pass. It shall put the new version in force only when the record holds that `approved` entry, the step's latest check before it is the check that 12-12 made the version from, and that entry and every `approved` entry of the step before it name an approval record that the software holds and can read (11.3-08 (4), 11.4-08). Otherwise it shall drop the version, and tell the approver. An object received after the version came into force, over the same step, by the same approver or another, approves that version again. The replay reads the same check, and holds the version to 12-12 for the approver of one such object (11.3-08 (4)). The new version comes into force as 11-08 says: after that entry, when the `obt:approvalsNeeded` of the version it replaces is 1; else when a second approver approves it too, on its own page (12-11). The software shall write its `mandate` entry with an `at` not before the `time` of the approval that puts it in force (11.3-08 (3)): when its clock reads earlier, it shall wait until its clock reaches that `time`. It shall put in force no version whose approval `time` is more than 300 seconds after its clock, as the `at` of every later entry would follow it (11.4-13). It shall drop such a version, and tell the approver. The software shall put it in force only while the version it replaces is in force, as the versions form one chain (11.3-03); else it shall drop it, and tell the approver. [SEC] |

NOTE: The new permission is the permission whose duty gave the `ask`, without that duty, narrowed to one signer, kind,
side and currency, up to a limit, until an end. It holds only where that permission held, and a prohibition still wins
(11.2-07). So one approval turns some `ask` answers into `yes`, and never a `no` into a `yes`. It adds no total of its
own unless the approver chooses one. An approver who wants a wider change makes a new version on its own page (11-08).

## 13 Security considerations [SEC]

| Threat | Control |
| --- | --- |
| An agent claims to act for a business | Inside the business's software: the signature with the holder key (8.2). Outside it: the permit, its status and dates, and a signature with its key for this receiver (8.3) |
| A permit read as a spending limit | A permit holds no amount (4-02); one that holds one is refused (5.1-02) |
| An agent grants itself a permit | The approval comes from a person of the business (7-01, 7-05); the agent's key is never the holder key (5.2-06) |
| A stolen agent key | The business cancels the permit at once (7-08); its dates end it (8.3-03). Version 1 (draft): each receiver that serves a door can send the business a copy of what it says about each step that the permit's key signed or took (5.8, Part 4 OBT-PRS-5.1-12), so the business learns of a step that its agent's record does not hold in minutes, not at an invoice or a delivery |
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
| An approval page mixes the other side's text, or a model's summary, with the step's own members, so that an approver approves what a text says | Each text names who wrote it; the members, the checked facts and the texts of fixed rules come first; a model's words are never marked as a member's own (12-10). Not seen by a checker: an export carries no bytes shown (11.3-06), and only the kept record shows the marks (12-05) |
| An approver widens the mandate by habit, one touch at a time | The software offers a widening only with a step that the check asked about, and only when the approver asks for it. The new permission is the permission whose duty gave the `ask`, without that duty, narrowed to a signer, a kind, a side and a currency, with a limit and an end, so no `no` becomes a `yes`. Its page marks it, the approvers of 11-08 approve it, and the replay reads it (12-11, 12-12, 12-13) |
| A new mandate version hides a widening, or swaps an approver, in a long page | The page shows the approvers and the rules, the changes first, beside what they replace; it marks each widening, each approver added or changed, and each change it cannot judge (12-11) |
| A helper (a model, an agent the software runs) signs for the business, or hands the software a text to sign | A helper reaches the key only through the software's signing: a step after the check, any other text under its own rule (4-04). Not seen by a checker: the software's duty, stated under Annex G |
| An agent gives its permit's key to another party, or signs for it | Not seen by a checker: the software's duty (4-05), stated under Annex G. A permit signed with a permit's key fails 8.3-01, so permits never form a chain |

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
- Version 1 (draft): a permit's `copies_to` is shown to every receiver of its steps and every door it collects from
  (5.8-01). It names an address of the business's software. That address should name no person. A copy goes to the
  business and is about the business's own steps. It shows the receiver's Business Key and permit with no member that a
  holder may hide (Part 4 OBT-PRS-5.1-12).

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

- 11.3-02 (`seq` from 1, or from the start's `seq` in a record from a start; `prev` in each entry after entry 1;
  the chain);
- 11.3-04 (the order of the entries; an entry after the step's `signed` entry as 11.3-08 (5) and (8) read it);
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

A permit the business signed, decoded and checked, is a step of one made-up sale: [Examples, the Agent Permit](https://openbusinesstrust.eu/spec/examples#mandate).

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
| AAuth Supervision [i.30] | A supervision server answers each act of an agent: allow, deny, or ask the person, with a summary and a recommendation; a person's answer may reach this act only, a mission, or every act "of this kind", which the server alone defines | Allow, deny and ask are `yes`, `no` and `ask`. A summary or a recommendation is the software's or a model's text, marked so on the approval page (12-10). An approval reaches the step digests it names and no more (12-01); a wider reach is a new mandate version, with its own bytes and approvers (11-08, 12-12), never an open "always" |
| AAuth R3 [i.31] | Operations named in a vocabulary the agent knows, content-addressed documents that say what an operation is, and a document made for one call with its parameters | A step is such a document for one call: its digest names its exact members (Part 11 OBT-TRM-6.2-01), and the check and the approval read those members. R3's annotations say what credential a call needs, not what it does; the mandate reads what a step does (its kind, amount, counterparty) |
| AuthZEN Authorization API 1.0 [31] | A PEP asks a PDP whether a subject may do an action on a resource: a decision `true` or `false`, with a context; lists of evaluations; searches; metadata | The check is a PDP (11.4): `yes` is `true` and `no` is `false`; the subject is the signer, the action `obt:sign`, the resource the step, whose digest the PDP computes itself. A step is checked once under a version, and an evaluation sent again gets the same entry. A list is checked in order (11.4-09); `permit_on_first_permit` is refused, as it asks about alternatives. The searches are not offered: they would list the mandate's limits |
| AuthZEN Access Request and Approval Profile, Draft 1 [32] | A denial that says an approval may be asked for; an access request and its task; a new evaluation with the approval; reasons and next actions | An `ask` is such a denial (11.4-05), with an `access_request` when the software offers an endpoint. The access request service is the software's own approval page; the approval is an approval record, checked by 12-07 at each new evaluation; its scope is the steps it names, for an approver the answer names (11.4-06). It holds through the second before the step closes or its hold ends, whichever comes first (11.4-05, 11.4-07) |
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
| An outside agent agrees a price outside its business's price room | The permit shows no price room, so the other side cannot see that. The agent's software checks each step against the mandate the business gave it before it signs it (11-01), and a replayable software gives the business an export (11-16) |
| The other side asks for the price room | No OBT document holds one (4-01). A signed price is the answer |
| A permit that holds an amount | Refused (4-02, 5.1-02) |
| Pay per use reaches the session's cap | The software stops paying; a new order needs the mandate again, or a person (11-06) |
| The business's key is cancelled | Every permit that names it fails 8.3-05, and every call signed with it fails 8.2-01, without a change to the permit |
| No person answers before the other side's step closes | The software signs nothing, or a `decline` when the mandate says so; never an `accept` (11-02) |
| The owner is away | A second approver the mandate names may approve (11-03); or the software asks for more time (Part 11 clause 8.4) |
| An approver says yes to the same kind of step again and again | The page of the step may offer a wider version with it: the permission whose duty gave the `ask`, without that duty, for that signer, kind, side and currency, with a limit and an end (12-12) |
| A halt comes into force while a wider version waits for its second approver | The wider version is dropped: it names the version the halt replaced (12-13) |
| A receiver asks to see that a person approved a step | No document carries such a mark: it would show the mandate's limit (12.4) |
| An approval of several steps at once | One approval object lists them; a check asks about one step (12-07) |
| A gateway that knows AuthZEN, but not the approval profile, gets an `ask` | It reads `false`, and the step is not signed: it fails closed (11.4) |
| A PEP sends the step's amount, a time or a fact in the AuthZEN context | The PDP reads none of them: it reads its own record (11.4-03) |
| A PEP has one step checked, and then signs another | The PDP computes the digest of the step it checks, and an approval names that digest (11.4-02, 11-04) |
| A PEP sends the same evaluation twice | One check, one entry and one hold: the second gets the answer of the first (11.4-04, 11.2-22) |
| An approver approves twenty minutes after the check, and the PEP asks again | The PDP answers from the entry of the first check, so the replay compares the step's `iat` with that check (11.4-04, 11.3-08 (5)) |
| A PEP hands over a step made an hour ago | It is not checked: signed, it would be a `fact_mismatch`; the PEP makes it again (11.4-04) |
| An approval object lists two steps, and the approval page logged `approved` for one | The PDP logs `approved` for the other before its `true` (11.4-06, 11.3-08 (7)) |
| A step was asked about, not signed, and logged `lapsed`; a PEP asks about it again | `false`: a lapsed step is never signed (11.4-07, 11.3-04) |
| One request asks about two orders that fit the month's total only one at a time | They are checked in order: the second reads the first one's hold (11.4-09) |
| An approver approves after the quote that the business would accept has closed | `approval_expired`: a new step is needed (11.4-06, 11-02) |
| The business's order is open until noon, and the quote it answers closes at ten | The step closes at ten: the earlier of the two (11.4-07, 11-02) |
| A `deliver` is asked about after the order's `until` | No `until` closes it: it follows the agreement (11.4-07) |
| The seller sends a new quote at 09:40, and the business's accept of the first quote is approved at 09:50 | The first quote closed at 09:40: `approval_expired` (11.4-07, Part 11 OBT-TRM-8.2-02) |
| A PEP asks again after the software signed the step, and the step has closed | `approval_expired`, and no `lapsed` entry: a signed step never lapses (11.4-07) |

## Annex G (normative): conformance statement

A signer of permits states, per version:

- whether it is an issuer (7.1) or signs as a business (7.2);
- the acts it puts in permits;
- how a business approves a permit with it;
- where its status lists are hosted.

A checker states which steps of clauses 8.2 to 8.5 it takes.

The software that signs for a business (the business's own, or an outside agent's) states that it meets clauses 4.6,
11.1 and 12. It also states whether it is replayable:
whether it keeps its mandate versions in the form of 11.2 and gives an export as 11.3 says (11-16). Replayable
software states the version of the mandate vectors it passes (Part 6 clause 6.10).

A checker of mandates states that it gives the answers of the mandate and step vectors of a version, and a replay
checker those of the replay vectors (Part 6 clause 6.10).

Software that offers its check as an AuthZEN decision point states that it meets clause 11.4, and the version of the
AuthZEN vectors it passes (Part 6 clause 6.10).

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
| v0 working draft | 15 December 2026 | Editorial: 9.1-02 names the receiver that counts a note. In 9.1-04 and 11-08, a note or a halt "changes nothing" (an effect, not a duty of a thing). 5.1-03 reads the key's two levels as the permit's. 6.2-02 says "for each hidden member", as Part 3 OBT-RCP-6.3-05 does. No rule changed. |
| v0 working draft | 15 December 2026 | 4.6 (new): a helper reaches the signing key only through the software's signing (a step after the check, any other text under its own rule), and a key store is no helper (4-04). A permit's key never goes to another party, and permits never form a chain (4-05); clause 1, 3.1 (helper) and 4.2 follow. 12-10 (new): each text on an approval page names who wrote it, with the members, the checked facts and the texts of fixed rules first. 12-11 (new): the page of a mandate version is a fixed function of its inputs. It shows the approvers and the rules, the changes first, and marks each widening and each approver change. 12-01, 12.4, clause 13 and Annex G (the software that signs, an outside agent's too) follow. |
| v0 working draft | 16 December 2026 | 12.5 (new): approve a step and widen the mandate in one touch. The software offers it only with a `quote`, `offer`, `order` or `accept` that the check answered `ask`, and only when an approver asks for it. The new version is the version the step was checked under, with one more permission. That permission is the one that asked, without its duty, narrowed to the step's signer, kind, other side and currency, with the approver's limit for each step and an end. So no `no` becomes a `yes`. The new version is offered only when its check answers `yes` for the step at that step's check (12-12). The step passes by its own approval and is logged before the new version comes into force, which happens as 11-08 says and only while the version it replaces is in force (12-13). An open point: a replay that checks the shape of 12-12. 11-08 names 12-12 as the only case where the software writes a version's bytes. 12.4: a step carries no mark that a person approved it, with an open point for a receiver that needs one. A record is not a payment service's strong customer authentication. Clause 13, Annex F and references [i.28] and [i.29] follow. |
| v0 working draft | 16 December 2026 | 11.4 (new, version 1, draft): the check as an AuthZEN decision point ([31]; for an `ask`, the approval profile [32]). The PDP is the check itself and answers only the business's own PEPs. An evaluation names the signer, `obt:sign` and the step by its signing input, whose digest the PDP computes. The PDP reads no time, amount or fact from the request. The answer `yes` is `true` and `no` is `false`, and an `ask` is a denial that says an approval may be asked for. A step is checked once under a version, and a step whose `iat` is more than 300 seconds from that check is not checked. A new evaluation names the approval, which the PDP finds and checks by 12-07, and the PDP logs `approved` before its `true`. The closing time is the earliest of the step's `until` and the time the proposal it answers closes (its `until`, a sealed call's `sealed_until`, or sooner as the record shows). `evaluated_at` is the time of the evaluation. A step that has closed or lapsed gets no `true` on an `ask`, and a lapsed step none at all. A list is checked in order, and `permit_on_first_permit` is refused. The PDP offers no search. Scope, references [31], [32], [i.30] and [i.31], Annex E (four rows), Annex F (fourteen rows) and Annex G follow. |
| v0 working draft | 16 December 2026 | 11.4 is made safe under load and over time. 11.4-13 (new) writes what one answer adds in one write, all or none, only on the record the PDP read. Each `at` is the later of the clock and the entry before it, and the software's own signing logs `signed` in that write. 11.4-07: the PDP logs `lapsed` for each held step that has closed, or that no check under the version in force can now pass, before it answers. The software signs no closed step, a `yes` included. A standing step closes at its `until` only (Part 11 OBT-TRM-8.2-04), and an offer that 8.1-05 refuses closes nothing. 11.4-08: at most 64 evaluations and a signing input of at most 65 536 characters. Each evaluation that gets no decision has a code (`step_stale` with the time of the check). A record that cannot be read, or facts that cannot be gathered or do not fit, give 500 and no write. 11.4-12 names `decideAuthzen` and `authzenRequestOf`. 11.3-06: an export holds the versions put in force. 12-08: an approval is checked against a step's signing input too. 12-13: a `mandate` entry is not before the time of its approval. 11.4-07 also: a `decline` takes no closing time from the step it declines, as it may come after that step closed (Part 11 9-06; the `decline` signed on silence, 11-02). A held step whose latest check says `no` lapses. Of two steps of one signer, the later is by `iat` in a version 1 deal, and by the time the business got it in a version 0 deal. A `yes` reads the lapse alone. 11.4-04: a check under the version in force names it and was written while it was in force. 11.4-12: `decideAuthzen` reads the versions put in force, and serves a record within the limits of 11.3-06. 11.4-13: the single write is made only when no step was kept after the PDP read the record, and only the software's own signing signs. |
| v0 working draft | 16 December 2026 | 11.3-12 (new): an item that breaks for one step affects only that step. The replay refuses a whole export only for what every step rests on (the export's form, the versions, their approval, the chain of the record). An entry, a kept step, a text of `not_sent` or an approval record that breaks for one step is set aside, named, and read as left out. The rest is judged. A step whose own entry breaks 11.3-03 or 11.3-04 is `bad_entry` (a new code of 11.3-09, a breach). A signed step that the export does not keep is `not_checked`, and an `ask` whose approval record was set aside is `not_checked` too. An export with an item set aside is never `ok`. 11.3-08: (1), (2) and (4) list what is refused whole and what is set aside. A total is not checked only when an entry left out or set aside may lie in its window. 11.4-07: a held step whose own entry was set aside lapses. 11.4-08: two codes, `bad_entry` and `total_unknown`. The 500 is kept for what every step rests on. 11.4-13: the decision point writes no entry that a replay would set aside. |
| v0 working draft | 16 December 2026 | A record from a start, so a business that lives long stays within the export's limits. 11.3-03: a `mandate` entry may name again the version in force. 11.3-04: no entry for a step more than 300 seconds before its `iat` (`fact_mismatch`). 11.3-05: a time stamp over such an entry. 11.3-06: `record` from entry 1 or from a `mandate` entry (the start), with every version from the first, each kept step an entry names and the kept steps of its deal, each step such a step answers and each quote a `quotes` fact names, and the steps not sent that an entry names. 11.3-08: the start (the versions before it approved before it, else `version_not_approved`; a step under the start's version `not_checked` when a later version was approved before the start), an approval object that is no base64url (`not_checked`), and what the replay judges after the start (a step whose `iat` is at most 300 seconds after the start is `not_checked`, or `breach` for a signed `no`; a total whose window holds the start is `not_checked`; such a step sent with no `signed` entry is not judged). 11.3-09: the replay gives the start. 11.4-12: the decision point may read the record from a start before the calendar month of the record's last entry, an hour or more before that entry and before the first entry of each held step, with the kept steps of the request's deals and of the quotes its facts name, and the steps not sent whose check, signing or lapse is in the record; it gives the same answers but for a step whose checks all lie before the start (`step_stale` or `step_closed`); each answer gives the next `start`, read on the record before its write; the PDP names the version in force again in its first write of each month; a start that 11.4-12 does not allow gets 500 (11.4-08). 11.4-07: an answer the business sent closes a quote whether or not the record from a start shows its `signed` entry; a hold ends with the calendar month after its check (the PDP logs `lapsed`; `expires_at` and `approved_until` end no later). 11.4-05: an approval holds until the step closes or its hold ends. |
| v0 working draft | 17 December 2026 | The replay checks a version widened in one approval against 12-12 (11.3-08 (4)), and the open build point of 12.5 is closed. When its `mandate` entry puts in force a version that an approval object names with a step, the version is the one that 12-12 makes for one such step and that object's approver, else `bad_mandate`: the step's check said `ask` and named that approver, under the version that the new one replaces, in force; the new version keeps every member and every rule of that version but the `uid`s, takes out each permission that can hold no more, and adds one permission, made from a permission with a duty that names the approver, without the duty, with the step's signer, kind, other side and currency, a limit within that permission's own, an end, and any total or count the approver chose. The permission that 12-12 picks, and the answer `yes`, are held when the replay can run the check again. 12-13: the software names a mandate version together with a step in one approval object only for one touch. 11.2-29 names `wideningFaultOf`. |
| v0 working draft | 17 December 2026 | 4-04 [SEC]: a helper's ask alone never gets a text signed: the software signs a text other than a step only when it carries or answers a step that passed the check, when a rule has the software sign it by itself, or when a person of the business approved it; 4-05: the holder key is never given away either. The helper's definition holds no duty; 4.6: an agent that signs with a permit of its own is another party. Clause 12 names the relying party and the origin of the software that signs for the business (clause 11), the business's own or an outside agent's, as Annex G says; Annex F: an outside agent's software checks each step against its mandate. 11.3-06 states every limit of an export, and that `mandates` grows with each version; every export keeps the step of each one touch (an approval object whose record passes 12-07 for a version that it names with a step, for an approver who decides on it) and the step it answers, whatever its start; `not_sent` holds the steps checked and never signed; an open point for a record from a start that also leaves out the versions before it. 11.3-07: an export keeps the entries and the steps of each step that an approval object names with a version, when its record passes 12-07 for an approver who decides on that version. 11.3-08: the order of the refusals; each version text and approval object is base64url, else `bad_export`; a version widened in one approval is `bad_mandate` when its step or the step it accepts is missing, whatever its start, or its check, except where that check lies before the start of a record from a start, whatever entry is set aside, and each approval object that names it with a step is held to 12-12; an approval object whose record passes 12-07 for an approver who decides on a version, and that names a step, names at most one version of the export, and never a first version; the version is the one that 12-12 makes for one step of each such object, for the approver of one such object that names that step, so a later object over the same step, by the same approver or another, reads the same check; the replay reads the step's latest check before the first `approved` entry, before the version's `mandate` entry, that names for the step any such object of that version, which 12-13 asks for and logs before the step's `signed` or `lapsed` entry, and never the object's `time`; that first entry comes before every `lapsed` entry of the step, whatever the start, when the export holds both; when that entry or that check is set aside, or an `approved` entry of the step before it names an object that the export lacks, the export lacks it; an export that leaves out an entry of the step can pass, as a record from a start can (for example without the step's `lapsed` entry, without its first `approved` entry while a later one stands in for it, or without an entry in a window that the check reads); where that check lies before the start (the version that the start names, each version before it, and the version that replaces the start's when the export holds that `approved` entry, no check of the step before it and no fact of the step, or holds neither that entry, before the version's `mandate` entry, nor a fact of the step, a fact counting wherever it lies; in each case while the step's `iat` is at most 300 seconds after the start, else a version in force at the start is `bad_mandate`; never a version that replaces one put in force after the start), the version is held to the members and the rules of 12-12 alone, and a version whose step's `iat` is at most 300 seconds after the start is held without that check run again, as its facts can lie before the start, so a record from a start can pass where the whole record is `bad_mandate`, and an export from which the replay can run the step's check again (one that starts more than 300 seconds before the `iat` of each step that the object names, and before the window of each total or count that the version the check names, or the new version, reads at that check, leaves out or sets aside no entry before the new version's `mandate` entry, and lacks no step that an accept in such a window answers) is held to all of 12-12; a step checked under the start's version while a later version was approved before the start keeps the breaches of (6); a fact after any `checked` entry of its step is set aside (11-15, 11.3-04); an accept of a step the export lacks stays a `breach` for a signed `no` or an `ask` signed with no approval; an `ask` whose approval object is not I-JSON is `breach`; the exception of (8) holds only when the record from a start holds no entry for the step, set aside or not, and the exception of (5) for a step with no check only when it holds no fact and no check of it before its `signed` entry. 11.3-01 and 11.3-04: the `signed` entry is written before the step leaves the software, and the step is kept from that entry on, sent or not; it is the step's last entry, so an approval received after it is kept and not logged (from a start between the two, 11.3-08 (8) reads the record as `breach`, and (5) a second `signed` entry as `not_checked`). 11.3-12: a signed step that the export does not keep is `bad_entry`, and so is a step sent with an entry of its own set aside; `bad_entry` is only for a step that was signed or sent. 11.4-04: a signed or lapsed step is answered from its latest check; 11.4-05: `expires_at` is also the end of the hold; the access request service takes a request only for a step that is not signed, closed or lapsed, and the PDP gives no `access_request` for a signed step; 11.4-06: no `approved` entry for a step that the software has signed, and `next_action` `none` for it; 11.4-07 cites Part 11's rules by their Part; 11.4-08: the order of the codes, and the remedy of `total_unknown`; an approval record whose object is not base64url gives no 500 by itself: the PDP sets it aside, but an `approved` entry that names it, with no `approved` entry of the step before it that names a readable one-touch object, stops that version once it is in force (500), and so does a version in force that the records it can read no longer approve; 11.4-11: a PEP holds the business's budget; 11.4-12: the start when no `mandate` entry is before the windows; a record from a start holds the steps of each one touch of a version that the record puts in force, and such a step with no entry in it gets no 500 when the record of its object passes 12-07 for that version, for an approver who decides on it; a step that only a version that waits names is given as any step; a one touch whose check, or the facts that it read, can lie before the start is held as the replay holds it; 11.4-13: the kept `at` of a step the software signs. 12-01: the page of a version named with a step; 12-07: a step or a part note by its JWS or its signing input; 12-12: the new permission has a name of its own and needs the approvals of 11-08; 12-13: the software logs the `approved` entry of a one touch for its step as soon as it receives the object, and none for a step that it has signed, or that has closed or lapsed (the decision point logs it before its `true`, and the access request page only for a step that is not signed, closed or lapsed); the software drops a waiting version when the one touch's `approved` entry, or one of the step before it, names no approval record that it holds and can read; the order of the step's `signed` or `lapsed` entry and the version's `mandate` entry is read only through 11.3-08 (5); a later object over the same step, by the same approver or another, approves the version again; the software puts the version in force only when the record holds that entry and the step's latest check before it is the check that 12-12 made the version from, waits for its clock to reach the approval time, and drops a version approved more than 300 seconds ahead of it. [32] cites a fixed commit. Annex A.4: `seq` and `prev` from a start. Annex E: the hold's end, and 11.4-09. Plain words in many rules (shall for a party's duty, can for a possibility, except for "but for"). |
| v0 working draft | 17 December 2026 | 9-04: a permit's status is never read from a list that the OBT standby key signed. A stopped issuer can no longer cancel a permit, so its permits get "do not rely" once their last list expires, as before. The OBT host signs no copy of a permit list: it knows one by its address, under `permits/` (9-02). The open point is closed: the standby key is built for receipts and keys only (Part 3 clause 9.6). 9-02: the issuer list has no service of permits. So on the OBT host, a withdrawal of the issuer's receipt service or Business Key service whose authority is on the chain of a permit list's seal refuses that list, whatever that service's status (Part 3 OBT-RCP-9.5-02). A withdrawal of a service under another authority does not. |
| v0 working draft | 18 December 2026 | Annex B: a line that points to the examples page (`obt-examples.md`), where a permit the business signed is a step of one made-up sale. |
| v0 working draft | 18 December 2026 | 9-04: a permit of a stopped issuer gets "do not rely" once no authority on its permit list's chain is `granted`, as no anchor of a stop is read for a permit list (it said: once its last list expires, at the latest two hours after the stop, which no rule gave for permit lists). 10-01: the open point is one of design (it said build): Part 5 allows no service type for permits; a later version adds one, or reads a permit's chain against the issuer's receipt or Business Key service. 8.3-01 points to 10-01. 5.1-03: "shall apply" (no modal before). |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 20 December 2026 | 5.8 (new, version 1 draft): a permit may name `copies_to`, an address of the business's own software that is not its door and names no person. Receivers can send there a copy of what they say about each step that the permit's key signed or took. 5.8-02: the business's software answers 204 before it checks (429 when it limits), drops a malformed copy and checks each copy in a fixed order. It keeps one note of each kind per step and sending business before any network read, and reads no network before the signatures hold. 5.8-03: for a step the permit's key signed, it reads twice, at least 60 seconds apart, the whole record of each software that holds that key. Each read starts at entry 1 or more than 300 seconds before the step's `iat`, and is of the record itself or of an export. The software cancels the permit at once only when no read holds the step, and tells a person when it cannot read such a record. For a collected step, it tells a person and never cancels by itself. A cancel never ends, so the software cancels on no other ground of a copy. It sends one cancel note to each door that a copy named and that the receiver's door file confirms. For an issued permit, a way to ask the issuer with no person is open. 5.8-04: a copy proves what the receiver said, not that the agent signed, and a missing copy proves nothing. 4-04 (the software signs that cancel by itself), 5.1-04, 5.5-03, 6.1-01 (no KB-JWT in a copy), clause 13 and clause 14 name the new member. The business's software should limit what it takes by the network address a copy comes from, never over all senders (5.8-02). |
| v0 working draft | 20 December 2026 | Editorial: plainer words in the text added since 18 December 2026; no rule changed. The row of 5.8-01 has the four cells of its table: it had six, so the site gave the rule no anchor. |
| v0 working draft | 28 December 2026 | 5.8-01, new duties: `copies_to` shall be an `https` URI of the business's software (3.1; it takes the copies, 5.8-02), in the same form; it said "of the business's own software". It should name no person; it said that it names the software, not a person (clause 14 says "should" too). 5.8-03 has new duties and permissions (it said that the software sets the status, sends the notes all the same and asks the issuer). To cancel a permit that the business signed, the software shall set the permit's status. For a permit that an issuer issued, it should ask the issuer. When it cancels a permit of either kind, it shall at once send a cancel note to each door that a copy it took under that permit named, once the door passes the door file check, and to no door before. For a permit that an issuer issued, it shall send the notes whether or not it can yet ask the issuer. Its notes of a cancel end at the permit's `exp` or `adm_exp`, or, when that comes first, at the longest life of a list after a status list shows the permit invalid (the business's, from the time it set the status; the issuer's, from that list's `iat`). Until then: when it cannot read a door's door file, it shall read it again, at most once a minute and at least once every 10 minutes, until it reads it; it may check again a door whose door file it read and that did not pass; when a door answers a note with `again`, or the note does not reach it, it shall send that door a note again, at most once a minute and at least once every 10 minutes, until the door takes one; and, for a permit that an issuer issued, it shall send each door that took one a new note before the last that the door took is as old as the longest life of a list less 40 minutes. Each note that it sends shall have an `iat` at most the longest life of a list, less 300 seconds, before it sends it (9.1-04). While it cannot read the agent's record, it need not tell a person again for a further copy under the same permit for 24 hours (it told a person for each copy). For a copy of case (b), it should also tell a person when it cannot read the kept steps of the agent's software, and need not tell again for 24 hours while no read of them succeeds. |
| v0 working draft | 28 December 2026 | 5.8-02 names the statuses after which Part 4 OBT-PRS-5.1-13 stops the copies of a permit for 24 hours: any status other than 204, 408, 429 or 5xx (it said: any other than 429). 9.1-01, editorial: "no permit's key cancels a permit" (it said "no agent", while the business's own software is an agent that cancels under 5.8-03; this changes no rule). 9.1-04: a receiver keeps a note for at least the longest life of a list from the time it takes it (it did not say from when). It refuses a permit from its first note; a further note for that permit holds the refusal for the longest life of a list from the time the receiver takes it, and the receiver's got note for it states that time; the same note again changes nothing (it said nothing of a further note, and counted each note against the 64 of a business: it now counts the permits). It keeps at most 8 notes of one permit still in force; past that, it answers `busy`, as past the 64 permits. After a `busy`, it relies on no kept list of that business until the longest life of a list has passed since its last `busy` (it said: until a note leaves its memory). |
