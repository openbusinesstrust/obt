# OBT Part 2: Agent Permit

**Version:** v0 working draft, 5 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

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
- An agent outside that software, such as a general assistant of another company, shows an Agent Permit: a signed
  statement that this agent may act for this business, for these acts, until this date.
- A permit never holds an amount, a price or a limit. The agent holds the key it names, so only that agent can use it.
- The mandate is private. It is never sent, and the other side never sees it. OBT gives it common words (Annex C),
  never a form.
- The business cancels a permit at once; every checker sees it at its next status fetch, without being told.
- Silence is never a yes: when no person approves a step in time, the software signs nothing.
- An optional profile records a person's approval with a passkey. The record stays with the business.

## Introduction

Today an agent's call carries an API key or an OAuth token. Neither says which business stands behind the agent. OBT
keeps two things apart, as civil law does: the contract by which an agent acts for its principal, and the power to
represent it that others may rely on (in Portugal, Código Civil art. 1157.º and art. 262.º [i.9]). The first is the
business's private mandate: which acts, which price room, until when. The second is what crosses: a step signed with
the business's own key, or, for an agent outside the business's software, an Agent Permit in the EU wallet format.
So a seller or an API can tell which business stands behind a call, each side's price room stays on its own side, and
a business can cancel its agent at once.

## 1 Scope

The present document specifies the Agent Permit: its data model (clause 5), its encoding (clause 6), who signs it and
how (clause 7), its presentation and checking (clause 8), its status (clause 9) and its trust anchors (clause 10). It
states the duties of the software that signs for a business (clause 11) and an optional profile for a person's
approval (clause 12).

Version 0 does not cover:

- the form of a mandate: OBT does not set it, since nothing of it crosses (Annex C gives common words, informative);
- how much an agent may spend: that is the business's own (its mandate) and the payment service's;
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
- [21] W3C Recommendation: "Web Authentication: An API for accessing Public Key Credentials, Level 3" (clause 12).
- [22] IETF RFC 8785: "JSON Canonicalization Scheme (JCS)" (clause 12).
- [23] IETF RFC 7519: "JSON Web Token (JWT)" (the NumericDate, clause 12).

### 2.2 Informative references

- [i.1] Regulation (EU) 2016/679 (GDPR).
- [i.2] OBT Parts 0, 3, 4, 5, 6, 8 and 9; the OBT glossary.
- [i.3] The EU Digital Identity Wallet's technical specification of the e-mandate (TS12).
- [i.4] AP2 (the Agent Payments Protocol).
- [i.5] IETF OAuth working group draft: Delegate SD-JWT.
- [i.6] Regulation (EU) No 910/2014 as amended by Regulation (EU) 2024/1183 (eIDAS), Annex VI.
- [i.7] Proposal for a Regulation on European Business Wallets, COM(2025) 838 final.
- [i.8] Regulation (EU) 2024/1689 (the AI Act).
- [i.9] Código Civil (Portugal), art. 262.º and art. 1157.º.

## 3 Definition of terms, symbols and abbreviations

### 3.1 Terms

- **mandate:** a business's private instruction to its own agent: which acts, which price room, until when. It stays
  in the business's software and is never sent.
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
- **approver:** a person whose account the mandate names as one who may approve steps for the business.
- **approval record:** the record of one approval made with a passkey (clause 12).

### 3.2 Abbreviations

- **AP2:** the Agent Payments Protocol.
- **JCS:** JSON Canonicalization Scheme (RFC 8785).
- **KB-JWT:** key binding JWT (RFC 9901).
- **RP ID:** relying party identifier (WebAuthn).
- **TS12:** the EU Digital Identity Wallet's technical specification of the e-mandate.
- **UP, UV:** the user present and user verified flags of a WebAuthn assertion.

## 4 General concepts

### 4.1 The mandate and the power to represent

- **The mandate is private.** It is a business's instruction to its own agent. It stays in the business's own
  software. It is never sent, and the other side never sees it. OBT does not set its form: nothing of it crosses, so
  no checker reads it.
- **What crosses is signed by the business.** An agent that works inside its business's software does not sign for
  the business itself. Before a quote, an offer, an order or an acceptance leaves, the software checks it against the
  mandate (clause 11). Only then does it sign it, with the business's holder key (Part 1, `cnf`), for this one
  receiver, now (Part 4). Each such step of a deal is a deal step (Part 11). A signed price binds the business that
  signed it.
- **The Agent Permit is for an agent outside that software.** It says that this agent may act for this business:
  these acts, until this date. It never holds an amount. The agent holds the key it names.

| Id | Requirement |
| --- | --- |
| OBT-PMT-4-01 | A mandate shall never be sent. No OBT document carries a mandate, a part of one, or a limit from one. [PRIV] |
| OBT-PMT-4-02 | A permit shall hold no amount, price, limit, budget or count of deals. How much an agent may spend is the business's own (its mandate) and the payment service's (for one, AP2's payment mandates). A checker refuses a permit whose members hold one (5.1-02); `ts12.purpose` holds none by its signer's duty (5.6-04). [SEC] |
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
| An agent checkout (UCP, a web shop's agent endpoint) | The buyer's side, as above | The seller's checkout | That a real, checked business buys, so the seller's invoice can apply reverse charge to it |
| A negotiation between agents (A2A): a purveyor and a procurer | Each side: each step of the deal, signed with its business's key or a permit's key (Part 11) | The other side | That each signed price or text binds the business that signed it. No limit crosses |
| An invoice an agent issued for its business | The issuer, in the receipt (`made_by`, `checks[app_may_issue]`) | The buyer, an auditor, a financier | That the issuer checked that the app may issue for the business |
| A payment an agent starts (AP2, x402, a bank's agent API) | The buyer's side, as above | The payment service | Which business pays. How much an agent may pay is the business's own (its mandate) and the payment service's |

The European Business Wallet proposal [i.7] asks for a "valid, auditable and revocable authorisation"; the AI Act's
transparency rules [i.8] ask that an agent can say whom it acts for. The business's signature, or its permit, is that
authorisation, in the EU wallet format. The mandate and a log of each signed act stay with the business, for its own
audit (11-05).

### 4.5 What a permit states, and what it does not

A permit states: its signer and its type; its technical dates and its own dates (`adm_nbf`, `adm_exp`); the agent's
key and the connected app; the business it acts for, by its Business Key, with the facts a checker needs from it
(country, legal form; the tax id only when shown); the acts, from a closed list; the same permit in the words of the
EU e-mandate; how the business approved it; and its status entry.

A permit does not state: an amount, a price, a limit or a budget (4-02); the mandate or any part of it (4-01); who
the person behind the business is; or a power to represent the business in law (4-03).

## 5 Data model

### 5.1 General rules

| Id | Requirement |
| --- | --- |
| OBT-PMT-5.1-01 | Part 3 clause 5.1 applies with "receipt" read as "permit", except OBT-RCP-5.1-03 (a permit holds no money), OBT-RCP-5.1-06 (a permit names no code-list edition; its country codes are those of Part 1 Annex A.1) and, for `ts12.purpose` alone, OBT-RCP-5.1-08 (5.6-04). |
| OBT-PMT-5.1-02 | A checker shall refuse a permit with a member the present document does not define. A new member comes with a new version of the type (Part 0 principle C2). [SEC] |
| OBT-PMT-5.1-03 | Part 1 OBT-KEY-5.1-03 to 5.1-05 apply with "key" read as "permit": an absent member states nothing; dates and times are UTC and real, and `iat`, `nbf`, `exp`, `adm_nbf` and `adm_exp` are before 10000-01-01; a rule reads a member only in its form. |

### 5.2 The frame

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `iss`, `iss_reg_id` | C | OBT-PMT-5.2-01 | A permit an issuer issued (7.1): as Part 1 OBT-KEY-5.2-01. A permit the business signed (7.2): both absent. |
| `vct` | M | OBT-PMT-5.2-02 | `https://openbusinesstrust.eu/vct/permit/v0`, with `vct#integrity` (clause 6.3). Once a permit is issued under it, its type metadata file shall never change: a change of its text comes with a new `vct` (as Part 1 OBT-KEY-5.2-02). |
| `iat`, `nbf` | M | OBT-PMT-5.2-03 | `nbf` equals `iat`. |
| `exp` | M | OBT-PMT-5.2-04 | After `iat` and at most 366 days after it; not before `adm_exp`; for a permit an issuer issued, not after the end of the seal certificate's validity. |
| `adm_nbf`, `adm_exp` | M | OBT-PMT-5.2-05 | The permit's own dates: the agent may act for the business from `adm_nbf` to `adm_exp`, both included. `adm_nbf` is not before `iat`, and `adm_exp` is after `adm_nbf`. |
| `cnf` | M | OBT-PMT-5.2-06 | `jwk`: the agent's public key [16], EC P-256, with exactly the members `kty`, `crv`, `x` and `y`, whose `x` and `y` are a point of the curve. The agent is the subject and the holder: it holds the private key. It shall not be the holder key of the Business Key that `sub_id` names. [SEC] |
| `status` | M | OBT-PMT-5.2-07 | `status_list` only (Part 3 clause 9.1), into a list of permits (clause 9). |
| `rev_id` | M | OBT-PMT-5.2-08 | As Part 1 OBT-KEY-5.2-07. |

### 5.3 `agent`

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `agent.app` | M | OBT-PMT-5.3-01 | The signer's identifier of the connected app: 3 to 64 ASCII letters, digits, `_` or `-`, the form of Part 3 `made_by.app`. One identifier for the app, whatever business it serves: never a customer number (Part 1 OBT-KEY-4-06). [PRIV] |
| `agent.client_id` | M | OBT-PMT-5.3-02 | The agent's OAuth client identifier, from its sign-in token: 1 to 255 characters of the pattern of Annex A.1. |

### 5.4 The business: `subAttrs`

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `subAttrs` | M | OBT-PMT-5.4-01 | A list of exactly one entry: the business the agent acts for, an entity other than the subject. One permit names one business; an agent that serves several holds one permit for each. **[open]**: the names `subAttrs`, `sub_id` and `attrs` are to be checked against ETSI TS 119 472-1's attributes of an entity other than the subject. |
| `subAttrs[0].sub_id` | M | OBT-PMT-5.4-02 | The key digest of that business's Business Key (Part 1 OBT-KEY-6.4-01). |
| `subAttrs[0].attrs.country`, `.legal_form` | M | OBT-PMT-5.4-03 | Equal to that key's `business.country` and `business.legal_form`. |
| `subAttrs[0].attrs.tax_id` | C | OBT-PMT-5.4-04 | Equal to that key's `business.tax_id`. Always selectively disclosable (6.2-01): every permit has it when issued, and its holder may hide it. [PRIV] |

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
| `sign` | 12 | Sign, with the permit's key, for the business, a document that no other act covers. **[open]**: which documents; a signature for a company that needs more than a business's key comes with a qualified permit (10.3) |
| `deliver` | 13 | Sign a deliver step: the business delivered what an agreement names (Part 11 clause 8.7) |
| `confirm` | 14 | Sign a confirm step: the business received what a deliver step states (Part 11 clause 8.7) |

| Id | Requirement |
| --- | --- |
| OBT-PMT-5.5-01 | `acts` shall hold 1 to 14 acts of the table, in the order of their numbers, none twice. The numbers are for a later field form; a permit carries the words. |
| OBT-PMT-5.5-02 | A deal step signed with a permit's key is refused when its kind is not in `acts` (8.4-01). A call that asks for an act not in `acts` is refused (8.3-04). |
| OBT-PMT-5.5-03 | A new act comes with a new version of the type (5.1-02). |

### 5.6 `ts12`

The same permit in the words of the EU e-mandate [i.3]: its dates, its reference and its purpose.

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `ts12.start_date` | M | OBT-PMT-5.6-01 | The UTC date of `adm_nbf`. |
| `ts12.end_date` | M | OBT-PMT-5.6-02 | The UTC date of `adm_exp`. |
| `ts12.reference_number` | M | OBT-PMT-5.6-03 | `obt-p-` and 6 to 58 base64url characters. A signer gives one reference to one permit only; a changed permit is a new permit, with a new reference. |
| `ts12.purpose` | M | OBT-PMT-5.6-04 | What the agent may do, in one sentence for people: 1 to 120 characters of the pattern of Annex A.1. It is the only text member: a checker shall show it as data, never act on it, and read the acts from `acts` alone. Its signer shall write no amount, price, limit or budget in it (4-02): a checker cannot find one in free text. [SEC] |

### 5.7 `approval`

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `approval.how` | M | OBT-PMT-5.7-01 | `issuer_connected_apps`: the business's owner approved the agent in the business's account with the issuer (7.1). `holder_key`: the business signed the permit with its holder key (7.2). |
| `approval.time` | M | OBT-PMT-5.7-02 | When the business approved it: a UTC time to the second, with `Z` (Part 3 OBT-RCP-5.1-04). Not after `iat`. |

## 6 Encoding

### 6.1 Format

| Id | Requirement |
| --- | --- |
| OBT-PMT-6.1-01 | A permit shall be an SD-JWT VC [3] in the compact form of RFC 9901 [2]. As stored and as issued it carries no KB-JWT. Shown in a call, it carries one, signed with its `cnf` key (8.1, Part 4). Beside a deal step signed with its key, it may carry none: the step's signature proves the key. |
| OBT-PMT-6.1-02 | For a permit an issuer issued, Part 3 OBT-RCP-6.1-02 to -04 and clause 6.2 apply (`typ` `dc+sd-jwt`, `alg` `ES256`, `x5c`, and `iat` in the header). |
| OBT-PMT-6.1-03 | For a permit the business signed, the header shall have exactly `typ` = `dc+sd-jwt` and `alg` = `ES256`, and no `x5c`, `x5u`, `jwk`, `kid` or `crit`: the signing key is the holder key of the Business Key that `sub_id` names (8.3-01). [SEC] |
| OBT-PMT-6.1-04 | Served by itself, a permit's media type is `application/dc+sd-jwt`. |

### 6.2 Selective disclosure

| Id | Requirement |
| --- | --- |
| OBT-PMT-6.2-01 | `subAttrs[0].attrs.tax_id` shall always be selectively disclosable. No other member shall be. [PRIV] |
| OBT-PMT-6.2-02 | Part 3 OBT-RCP-6.3-02 (salts) applies. The `_sd` array of `attrs` shall hold exactly 3 digests in every permit: the tax id and two decoys (Part 3 OBT-RCP-6.3-03), so the count shows nothing the holder hid. [PRIV] |
| OBT-PMT-6.2-03 | The signer shall give the agent the permit with every disclosure. |

### 6.3 Type metadata

The type metadata file is `agent-permit-v0/type-metadata.json`, served at the address `vct` names. Its `claims` say
`sd` = `always` for `subAttrs[0].attrs.tax_id` and `never` for every other member, and `mandatory` = true for every
member clause 5 marks M. The file states at least: the acts and their meaning; that a permit holds no amount, and that
a checker never reads one; that the mandate is private; that the agent may act from `adm_nbf` to `adm_exp`; that a
permit is not a qualified power to represent (4-03); that `ts12.purpose` is shown as data; that a status value a
checker does not know means "do not rely". `agent-permit-v0/type-metadata.mjs` makes it from the schema and the
tables of clause 5, never by hand, and `--check` fails when the file is not what it makes.

### 6.4 The permit digest

| Id | Requirement |
| --- | --- |
| OBT-PMT-6.4-01 | A permit is named by its digest: `obt-permit:sha256:` and the base64url of SHA-256 over the ASCII of its signed JWT's signing input (its header and payload, the part before the second `.`), 43 characters, as Part 1 OBT-KEY-6.4-01 names a key. It is one for every presentation of the permit, whatever is disclosed, and for either valid form of its signature. A deal step names its permit by it (Part 11 OBT-TRM-5.3-06). |

## 7 Issuance: who signs a permit

### 7.1 A permit an issuer issues

| Id | Requirement |
| --- | --- |
| OBT-PMT-7-01 | An issuer shall issue a permit only for a business that is its own customer, on the approval of that business's owner, given in the business's account with the issuer (`approval.how` = `issuer_connected_apps`). It shall never take that approval from the agent's own session. [SEC] |
| OBT-PMT-7-02 | The issuer shall seal the permit with its seal, as Part 1 has it for a key (6.1-02, clause 10.1). |

### 7.2 A permit the business signs

| Id | Requirement |
| --- | --- |
| OBT-PMT-7-03 | A business may sign a permit itself, with the holder key of a Business Key it holds: a delegation from its key to the agent's key. `sub_id` names that Business Key, and `approval.how` is `holder_key`. Its own software signs it, after an approver approved it there. |
| OBT-PMT-7-04 | **[open]**: ETSI TS 119 472-1 names an issuer by its certificate. Whether it admits an issuer named by a holder key, with no certificate, is not settled; until it is, a permit the business signed is an SD-JWT VC that may not be an electronic attestation of attributes under that profile. |

### 7.3 Both

| Id | Requirement |
| --- | --- |
| OBT-PMT-7-05 | An agent never grants itself a permit. A holder key that the agent's own software holds shall never sign that agent's permit, and the approval shall come from a person of the business, never from the agent. 5.2-06 makes the part a checker can see a check. [SEC] |
| OBT-PMT-7-06 | The agent shall prove possession of its key at issuance, by a proof over the signer's fresh nonce, as Part 1 OBT-KEY-7-02 has it for a holder key [17]. The signer puts that key in `cnf`. |
| OBT-PMT-7-07 | Each permit shall get a fresh status index (Part 3 clause 9.4). |
| OBT-PMT-7-08 | When the business disconnects the agent or asks to cancel the permit, the signer shall set the permit's status to invalid and publish the list that shows it at once, without waiting for the current list's `exp`. [SEC] |
| OBT-PMT-7-09 | The signer shall keep each permit's approval and the time of its cancel, at least while the permit is valid, and then as long as it keeps the business's records. [PRIV] |

## 8 Presentation and checking

### 8.1 Presentation

In a call, an outside agent shows its permit with a KB-JWT signed by the permit's `cnf` key, whose `aud` names the
receiver, whose `nonce` is the receiver's, and whose `obt_call` is the digest of the call: that KB-JWT is the call's
signature (Part 4). The Business Key that
`sub_id` names travels beside it, with no KB-JWT (Part 1 OBT-KEY-6.1-01). With a deal step, the agent signs the step
with the permit's key, and the permit and the Business Key travel beside it (Part 11 OBT-TRM-6.4-03).

### 8.2 A call signed with the business's key

| Id | Requirement |
| --- | --- |
| OBT-PMT-8.2-01 | The Business Key is valid (Part 1 clause 8.2). |
| OBT-PMT-8.2-02 | The key binding, which is the call's signature (Part 4 OBT-PRS-4.1-03), is made with that key's holder key (`cnf`), for this receiver, with this receiver's nonce (Part 4). |

### 8.3 A call by an outside agent

A checker shall take these steps, and shall rely on the call only when all pass:

| Id | Requirement |
| --- | --- |
| OBT-PMT-8.3-01 | The permit's signature. A permit an issuer issued: Part 1 OBT-KEY-8-01 applies with "key" read as "permit": the header (6.1-02), the chain from `x5c` to a certification authority the OBT issuer list names for permits, validated at the time of the check, revocation included, the signature, each disclosure, the claims against Annex A.1 and clause 5, and `vct` with `vct#integrity` against the type metadata. A permit the business signed: the header (6.1-03), the signature by the holder key of the Business Key that `sub_id` names, each disclosure, the claims and `vct`. |
| OBT-PMT-8.3-02 | The status is valid (clause 9), as Part 1 OBT-KEY-8-02 has it. A value other than 0 means "do not rely". |
| OBT-PMT-8.3-03 | `nbf` is not after now, `exp` is after now, and now is from `adm_nbf` to `adm_exp`. |
| OBT-PMT-8.3-04 | The act asked for is in `acts`. |
| OBT-PMT-8.3-05 | The Business Key whose digest is `sub_id` is valid (Part 1 clause 8.2), and `attrs` equal its `business` members, as far as both show them. |
| OBT-PMT-8.3-06 | The KB-JWT, which is the call's signature (Part 4 OBT-PRS-4.1-03), is made with the permit's `cnf` key, for this receiver, with this receiver's nonce, made fresh and accepted once, as Part 1 OBT-KEY-8-04 has it (Part 4). |
| OBT-PMT-8.3-07 | No step reads an amount: a check answers which business speaks and which acts its agent may do, never how much it may spend. |

### 8.4 A deal step signed with a permit's key

| Id | Requirement |
| --- | --- |
| OBT-PMT-8.4-01 | For a deal step (Part 11 OBT-TRM-9-04): the permit passes 8.3-01, 8.3-02 and 8.3-05 at the time the step is received; that time is from `adm_nbf` to `adm_exp` and before `exp`; its permit digest is the step's `permit`; its `sub_id` is the step's `from`; its `acts` hold the step's kind; the step's signature verifies with its `cnf` key; and the step's `until`, when it has one, is not after `adm_exp`. A later checker that cannot repeat the status check for that time relies on the receiver's record of it (Part 11 OBT-TRM-9-04). A list issued after the time of the check that shows 0 is read: an invalid permit never becomes valid again (9-01). One that shows 1 does not say when the cancel came, so the status at that time is not read. |

### 8.5 A document an agent made

| Id | Requirement |
| --- | --- |
| OBT-PMT-8.5-01 | A permit used for a document is judged at the time of the issuer's check of it, as the receipt records it, never at the receipt's `iat` (Part 3 OBT-RCP-5.7-04): that time is from `adm_nbf` to `adm_exp`, and the act (`issue_invoice`) is in `acts`. A document whose check came after `adm_exp` is refused, whatever date it carries. **[open]**: Part 3 version 0 names the connected app (`made_by`, `checks[app_may_issue]`); the check `agent_permit` it reserves comes with a later version of Part 3. |

## 9 Status

| Id | Requirement |
| --- | --- |
| OBT-PMT-9-01 | Permits shall have their own status lists, apart from keys and receipts. Each permit has one bit: 0 valid, 1 invalid (cancelled, 7-08). An invalid permit never becomes valid again. A permit that only reached its `adm_exp` or its `exp` keeps 0: its dates end it for every checker (8.3-03). |
| OBT-PMT-9-02 | Part 3 clauses 9.3 (the status list token, with `bits` = 1) and 9.4 (indexes) apply. For a permit an issuer issued, Part 3 clause 9.5 applies too: on the OBT host its permit lists live under its folder's `permits/`. |
| OBT-PMT-9-03 | For a permit the business signed, the list is signed with the holder key that signed the permit, with `typ` = `statuslist+jwt`, `alg` = `ES256` and no other header member, at an https address the business chooses. Part 3 OBT-RCP-9.3-03, 9.3-04 and clause 9.5 do not apply. A checker refuses such a list when its `exp` is more than two hours after its `iat` (Part 3 OBT-RCP-9.3-02): a list read for longer would let a cancelled permit read valid long after the cancel (7-08). It reads no answer from an expired one. It reads a list in this order: the header, `sub`, the token's times (`iat` and `exp` whole numbers from 0 to 253402300799, as each date of a permit (5.1-03), `exp` after `iat`, and a `ttl` that is a positive whole number, Part 3 OBT-RCP-9.3-01), the signature, the two hours, then whether the list has expired, and the list itself last; so a list that does not verify, or that lives more than two hours, is refused even when it has expired, and an expired list gives no answer whatever it holds. [SEC] |
| OBT-PMT-9-04 | When an issuer stops, Part 3 clause 9.6 applies. **[open]**: as for keys (Part 1 OBT-KEY-9-03), no checker accepts the standby key yet, so a permit of a stopped issuer gets "do not rely" once its last list expires. |

A permit whose Business Key is cancelled fails 8.3-05 without a change to the permit's own status: every call or step
signed under it fails, and the business need not cancel each permit.

## 10 Trust anchors

### 10.1 A permit an issuer issued

| Id | Requirement |
| --- | --- |
| OBT-PMT-10-01 | Part 1 clause 10.1 applies, with "key" read as "permit" and the certification authorities the OBT issuer list names for permits. **[open]**: version 0's issuer list names no issuer for permits yet, so a checker reads the header of a permit with `x5c` (6.1-02) and no certificate, and the permit is `unknown_issuer`. |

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
gave it and signs each step of a deal for the business. In this clause, "the software" is the one that signs. Its
duties below hold whatever form its mandate has.

| Id | Requirement |
| --- | --- |
| OBT-PMT-11-01 | The software shall check each step against the business's mandate before it signs it, whichever key it signs with (Part 11 OBT-TRM-7-01), and sign only a step the mandate allows or an approver approved. When the terms break a rule, it signs a `decline`, a step with other terms, or asks a person. |
| OBT-PMT-11-02 | Silence is never a yes. When a step needs a person and no approver approved it before the other side's step closes (its `until`), the software shall sign nothing for it, or a `decline` when the mandate says so. It shall never sign an `accept`, an `order` or any other proposal on a person's silence. [SEC] |
| OBT-PMT-11-03 | Only an approver may approve: a person whose account the mandate names for it, such as a second person when the owner is away. |
| OBT-PMT-11-04 | A person approves the step as the software will sign it: what the person approved and what the software signs have the same step digest (Part 11 OBT-TRM-6.2-01). [SEC] |
| OBT-PMT-11-05 | The software shall keep, beside the mandate, its dates and a log of each act it signed, with the steps it answered and when it received them (Part 11 OBT-TRM-7-04). They stay with the business, for its own audit. [PRIV] |
| OBT-PMT-11-06 | When a session reaches its cap, or its standing step reads "replaced" or "ended" (Part 11 clause 10), the buyer's software signs no new order for it until the mandate allows one or an approver approves it. An order already agreed does not change: its session runs to its `until` or its cap (Part 11 OBT-TRM-8.2-04, 10-05). |
| OBT-PMT-11-07 | The software shall sign a part note (Part 11 OBT-TRM-8.8-05) only with the holder key, only after an approver approved that note (11-03, 11-04 with its part digest in the place of a step digest), and log it (11-05): a note lets a third business see who the business is, which no mandate grants by itself. An outside agent never signs one. [PRIV] |

How an agent bargains inside its mandate (its tone, its first offer, the order of its steps) is its business's
instruction to it. OBT does not define it, and no check covers it.

## 12 The approval record (optional profile)

Software that parks a step for a person may record the approval with a passkey: the person's passkey signs a digest of
exactly what the person approved. The record stays with the business. It is evidence for the business's own audit,
or for a dispute. Software that keeps no record meets the present document.

### 12.1 The approval object

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-01 | An approval object shall have exactly three members. `steps`: a list of 1 to 16 entries, in the order of the bytes of `step`, none twice, each with exactly `step` (the step digest of a step the person approved, Part 11 OBT-TRM-6.2-01, or the part digest of a part note the person approved, Part 11 OBT-TRM-8.8-03: the prefix tells them apart) and `shown` (`sha256:` and the base64url of the SHA-256 of the bytes the software showed the person for that step: the terms document, or a page it made from the step and the document; for a part note, a page it made from the note and the facts the key presentation shows). `time`: a NumericDate [23] from 0 to 253402300799 (the last second of the year 9999), when the person approved, by the clock of the business's software. `type`: `obt-approval-1`. |
| OBT-PMT-12-02 | Its exact form is its JCS serialization (RFC 8785 [22]) in UTF-8. Its members are integers and ASCII strings with no character JSON escapes, so that form is the object written with no white space, its members in the order `steps`, `time`, `type`, and each entry's in the order `shown`, `step`: `{"steps":[{"shown":"sha256:...","step":"sha256:..."}],"time":1801306800,"type":"obt-approval-1"}`. |
| OBT-PMT-12-03 | The challenge is the SHA-256 of those bytes: 32 bytes. No server makes it, so a person may approve while the software is not in touch with the other side. |

### 12.2 The assertion and the record

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-04 | The software shall ask an approver's passkey for a WebAuthn assertion [21] with that challenge, with user verification required, for the relying party of the business's own software, where the passkey is registered for the approver's account with ES256 (COSE algorithm -7) only. |
| OBT-PMT-12-05 | The approval record holds the approval object's bytes, the credential id, the authenticator data, the client data JSON, the signature, and the bytes shown for each step. The business keeps it with its mandate and its log (11-05). It is never sent: no OBT document carries it. [PRIV] |
| OBT-PMT-12-06 | Software that keeps approval records shall sign a step, or a part note, only after its record passes 12-07 for that step or note. |

### 12.3 Checking a record

| Id | Requirement |
| --- | --- |
| OBT-PMT-12-07 | A checker of an approval record for one step is given the approver's registered public key, the origin of the business's own software, and its RP ID (by default the origin's host name, with no port). It holds the step approved only when all these pass. (1) The approval bytes are the form 12-02 gives of an object that meets 12-01. (2) The client data JSON is UTF-8 JSON with no member name twice in one object (RFC 7493 clause 2.3); its `type` is `webauthn.get`; its `challenge` is the base64url of the SHA-256 of the approval bytes; its `origin` is the given origin; its `crossOrigin` is absent or false. (3) The authenticator data's RP ID hash is the SHA-256 of the RP ID, and its flags say UP and UV. (4) The signature, in the DER form WebAuthn gives for ES256, verifies under the registered public key (COSE algorithm -7), over the authenticator data followed by the SHA-256 of the client data JSON. (5) The step digest of the step, or the part digest of the part note (Part 11 OBT-TRM-8.8-03), asked about is the `step` of an entry of `steps`. (6) For a step, `time` is not before its `iat`; a part note has no time to compare. A JWS whose header is the header of Part 11 OBT-TRM-8.8-05 is asked about as a part note, by its part digest; a JWS whose header is a JSON object that holds that `typ` and is not that header is no step and no part note; each other JWS is asked about as a step, and its payload is read as a step's is (Part 11 OBT-TRM-9-01). When the checker holds the bytes shown for that step, their digest is the entry's `shown`. [SEC] |
| OBT-PMT-12-08 | The reference code is the function `checkApproval(record, step, { publicKey, origin, rpId })` of the reference checker package (`@openbusinesstrust/checker/approval`), which takes the steps of 12-07 and answers a code for each way a record fails. Its vectors are Part 6 clause 6.7's. |

### 12.4 Limits

- The passkey's own prompt does not show the terms: the software's screen does, and `shown` names what it showed.
- A record proves that the holder of the passkey approved, after the passkey verified its user. It does not prove that
  the person may bind the business: that power is a qualified fact (version 0.5, clause 10.3).
- A record shows nothing to the other side, and it does not change whether a step is an agreement (Part 11 clause 8).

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

## 14 Privacy considerations [PRIV]

- The mandate is never sent (4-01), and a permit shows no price room.
- A permit names the business by its key digest, and its tax id only when the agent shows it (6.2-01), with decoys so
  that a hidden tax id leaves no trace (6.2-02).
- One permit links the calls its agent makes with it (its key, its signature, its `rev_id`).
- `agent.app` names the app, never a customer number (5.3-01).
- The log of signed acts and the approval records stay with the business (11-05, 12-05).
- The issuer is never asked about one permit: a checker fetches the status list whole (Part 3 OBT-RCP-8-01).

## Annex A (normative): schema and code lists

### A.1 Schema

`agent-permit-v0/permit-v0.schema.json` (JSON Schema 2020-12): the claims after disclosure processing, as Part 1
Annex A.1. The tax id may be hidden, so it is optional there. Its patterns are read as Part 1 OBT-KEY-5.1-04 says. The
rules a schema cannot state are a checker's own: 5.1-01 and 5.1-03 as they apply, 7-03 (`holder_key` for a permit the
business signed: the header shows the signer), 5.2-03,
5.2-04, 5.2-05, 5.2-06 (not the holder key), 5.2-08, 5.4-03, 5.4-04 (equal to the key), 5.5-01 (the order of the
acts), 5.6-01 to 5.6-03, 5.7-02, and clause 8. The example permit (`agent-permit-v0/example-claims.json`) validates
against it. The test vectors of a permit the business signed, valid variants and broken copies each refused by one
step, are Part 6 clause 6.9's.

### A.2 Code lists

| List | Values |
| --- | --- |
| `acts` | `standing` 1, `request` 2, `quote` 3, `offer` 4, `order` 5, `accept` 6, `decline` 7, `sealed` 8, `issue_invoice` 9, `send_invoice` 10, `pay` 11, `sign` 12, `deliver` 13, `confirm` 14 |
| `approval.how` | `issuer_connected_apps`, `holder_key` |
| `subAttrs[0].attrs.legal_form` | As Part 1 Annex A.2: `sole_trader`, `company`, `other_legal_person` |
| `subAttrs[0].attrs.country` | The ISO 3166-1 alpha-2 codes of Part 1 Annex A.1 |
| The approval object's `type` | `obt-approval-1` |

## Annex B (informative): example

`agent-permit-v0/example-claims.json`: a permit an issuer issued for the example sole trader of Part 1 (made up: the
names, numbers and keys are not real), on its owner's approval in its account with the issuer. Its agent may quote,
order, accept, and issue and send invoices, from 10 January to 31 March 2027. It shows the claims after disclosure
processing, with the tax id disclosed. `sub_id` is the key digest of the example sole trader in Part 11 Annex A, and
`cnf` a P-256 public key whose private key was thrown away; `vct#integrity` pins `agent-permit-v0/type-metadata.json`. Example approval records are the checker's approval vectors (Part 6 clause 6.7). Permits the
business signed, valid and broken, are the checker's permit vectors (Part 6 clause 6.9).

## Annex C (informative): the mandate's words

**Future:** a working minimum, to be completed with discussion groups.

What a mandate holds is the business's own choice: it has no format to keep to, since nothing of it crosses. So that
software and audit logs use the same words, this annex names them. They are words, not a form: nothing checks a
mandate but the business's own software.

### C.1 Rule kinds

| Kind | Meaning | Over |
| --- | --- | --- |
| `at_most`, `at_least` | A range: a price not over or not under an amount, payment within a number of days at most, a discount of at most a share | `amount`, `unit_price`, `cap`, `quantity`, `payment_days`, the length of validity (`until` minus `iat`) |
| `one_of` | An allowed list | `kind`, `currency`, `governing_law`, `unit`, the payment means, the token assets, the accounts a token price is paid to (`pay_to`), the other business (by its key digest, or any business with a valid Business Key), terms documents and single clauses by digest |
| `none_of` | A refused list | The members of `one_of` |
| `equals` | One value | `negotiable`, `terms_form` |
| `ask` | A person decides | Any member; every term the mandate does not name (intellectual property, liability, the governing law); wording a model reads |

Over the field form of a step (Part 11 Annex D), each of these kinds is a check a circuit can run later.

### C.2 Rules over the deal's state

| Kind | Meaning |
| --- | --- |
| `quotes_at_least` | At least N quotes, from N different businesses whose Business Keys the software checked, for the same request, before an order |
| `time_window` | No order before, or after, a given time |
| `target` | At or under the target, sign at once; between the target and the `at_most` limit, only when the `quotes_at_least` or `time_window` rule that the target names holds |

### C.3 A budget

`budget`: a total for a period, over the `cap` of the business's sessions (Part 11 clause 12). It is the one rule that
needs a running total, which the software keeps with the mandate:

- the running total of a period is the sum of the `cap` of each session order that the software signed in that period;
- before it signs a new order, the software adds that order's `cap`. A total above the budget breaks the rule: the
  software signs nothing and asks a person, or refuses, as the mandate says (11-06);
- a period is the business's own choice. The example of C.10 uses the calendar month in UTC, by the order's `iat`.

A cap counts in full from the order, so the total is never under the net the business may come to owe (a cap and a
budget are both before VAT). A business may
count a closed session at the `total` of its last statement (Part 11 OBT-TRM-12-10) in place of its cap. A budget
over the `amount` of fixed-price deals, and a count of deals, come with a later version.

### C.4 Rules over the text of the terms

From the safest to check:

- the plain members of a step (Part 11 clause 5.3), each by a range or a list;
- terms documents and single clauses by their digest: an allowed list a person of the business read and allowed once,
  and a refused list. A clause in the clean text form (Part 11 Annex C) keeps the same digest wherever it is copied;
- wording an AI model reads. A model can be wrong, so its reading is a filter only: a doubt goes to a person.

When the terms break a rule, the software signs a `decline`, a step with other terms, or asks a person (11-01).

### C.5 Who may approve, and asking once

The mandate names the accounts that may approve (11-03): a second person when the owner is away. An approval may add
a document's or a clause's digest to the allowed list, so the same text is not asked again.

### C.6 When no one answers

The mandate may say what the software does when no person approves before the other side's `until`: sign a `decline`,
never an `accept` (11-02). With no such rule it signs nothing, and the step closes at its `until`. Before that, it may
ask for more time, with no reason (Part 11 clause 8.4).

### C.7 What a mandate names first

Some terms touch what OBT itself reads, and a mandate names them first: the payment terms and the payment method
(they go on the invoice), the place and the date of the supply (facts of the VAT decision, Part 3), and the
counterparty (its Business Key).

### C.8 Pay per use

For a session (Part 11 clause 12), a mandate holds: a unit price at most; a cap for a session and one for a period;
the sellers and the governing laws it allows; the payment means it allows (a token by its network and asset); and
`ask` above a cap or when a seller's standing step is replaced (the terms changed). The software checks all of it
once, before it signs the order; each payment after that is inside the order and its cap.

### C.9 Rules and tactics

A mandate rule is a yes or no the software checks before it signs. A tactic (the tone, the first offer, the order of
the steps) is the business's instruction to its agent, outside OBT, and no check covers it. A rule whose breach costs
money belongs in the mandate; a matter of style is an instruction.

### C.10 An example mandate, with its answers

The mandate of the buyer of Part 11 Annex A, in the words of this annex. It is an example: a mandate has no format to
keep to. `agent-permit-v0/example-mandate.json` holds the same rules for a script, `example-mandate-cases.json` the
cases below, and `check-example-mandate.mjs` computes the answers from them and from the steps of
`signed-terms-v0/examples.json`.

| Rule | Kind | Over | Value | When broken |
| --- | --- | --- | --- | --- |
| `kinds` | `one_of` | `kind` | `request`, `offer`, `order`, `accept`, `decline`, `confirm` | no |
| `currency` | `one_of` | `currency` | `EUR` | no |
| `law` | `one_of` | `governing_law` | `PT`, `DE` | no |
| `means` | `one_of` | the payment means | a card, a bank transfer, one euro e-money token (by its CAIP-19 asset) | no |
| `clean-text` | `equals` | `terms_form` | `obt-text-1` | ask |
| `price` | `at_most` | `amount` | 1100.00 | no |
| `days` | `at_least` | `payment_days` | 14 | no |
| `target` | `target` | `amount` | 1000.00; above it, 2 quotes (`quotes_at_least`) | no |
| `dates` | `time_window` | an `accept` or an `order` | from 1 January to 31 December 2027 | no |
| `unit` | `one_of` | `unit` | `MIN` | no |
| `unit-price` | `at_most` | `unit_price` | 0.150000 | no |
| `sellers` | `one_of` | the other business | the seller's key digest | ask |
| `terms` | `one_of` | the terms document, by digest | the stream terms, version 1 | ask |
| `session-cap` | `at_most` | `cap` | 30.00 | ask |
| `month` | `budget` | `cap`, by calendar month | 50.00 | ask |

`price`, `days` and `target` are for a deal with an `amount`; the last six rules are for a session. The mandate names
two approvers (the owner's account, and a second account for when the owner is away), and says that the software signs
a `decline` when no one answers (C.6).

The question is always the same: may the software sign this step? An `accept` has no terms of its own, so the rules
read the terms of the step it answers. A broken rule that says "ask" sends the step to an approver. Any other broken
rule is a no: the software signs a `decline` or a step with other terms (11-01). A no wins over an ask. The payer's
`means` rule holds when one entry of the step's list is allowed, and the payment then uses an allowed means. `target`
reads an `accept` and an `order` only.

| Case | The step | Answer | Broken rule |
| --- | --- | --- | --- |
| 1 | A.2 R1: the request | yes | - |
| 2 | A.2: an accept of the first quote (€1,200.00, pay in 14 days) | no | `price` |
| 3 | A.2 F1: the offer (€900.00, pay in 60 days) | yes | - |
| 4 | A.2 A1: the accept of the second quote (€1,000.00, pay in 30 days) | yes | - |
| 5 | A.2 A1, but the quote is €1,050.00 and it is the only quote | no | `target` |
| 6 | The same, with a second quote from another business | yes | - |
| 7 | A.2 A1, but the quote asks payment in 7 days | no | `days` |
| 8 | A.2 A1, but the quote's terms are a PDF file, not a clean text | ask | `clean-text` |
| 9 | A.2 A1, but the quote names French law | no | `law` |
| 10 | A.4 O1: the session's order (€0.10 a minute, cap €30.00), the first of February | yes | - |
| 11 | A second session in February, cap €30.00 | ask | `month` |
| 12 | A second session in February, cap €20.00 | yes | - |
| 13 | A first session in March, cap €30.00 | yes | - |
| 14 | A.4 O1, but the cap is €40.00 | ask | `session-cap` |
| 15 | A.4 O1, but the standing price is €0.20 a minute | no | `unit-price` |
| 16 | A.4 O1, but the seller replaced its standing step: the terms are a new version | ask | `terms` |
| 17 | A.4 O1, but the terms allow a direct debit only | no | `means` |
| 18 | A.4 O1, signed after the mandate's last day | no | `dates` |

Cases 1, 3, 4 and 10 are the buyer's own steps of deals A.2 and A.4, as `signed-terms-v0/examples.json` has them. Each
other case changes one thing. In cases 11 and 12 the running total of February holds the €30.00 of case 10; in case 13
the month is new, so the total starts at zero.

## Annex D (informative): the holder key behind the mandate check

The business's software may keep its holder key in a secure enclave or a hardware security module that runs the
mandate check itself before it signs. The key then signs only the steps the check allows, even when the agent's own
code is changed. The enclave's attestation, which shows the code it runs, is kept at home with the mandate. No member
of a step, a key or a permit says so in version 0.

## Annex E (informative): mapping to other texts

| Text | What it gives | How the permit maps |
| --- | --- | --- |
| SD-JWT VC, ETSI TS 119 472-1 and -2, HAIP 1.0 | The format; the subject holds the key and signs the key binding | The permit's format (clause 6) |
| The EU e-mandate (TS12) [i.3] | A mandate's words: start and end date, reference number, purpose; its text says it may be extended to agentic commerce | `ts12` (5.6). **[open]**: the exact attribute names of TS12 and the full mapping table |
| AP2 [i.4] | Mandates for one checkout or one payment, in SD-JWT VC | The same format. The permit leaves a payment's own limits to them; `pay` says which business pays |
| Delegate SD-JWT [i.5] | A delegation chain from the business's key to the agent's key | A permit the business signs is a delegation of one step (7.2); a longer chain is not version 0 |
| eIDAS Annex VI [i.6] | "Powers and mandates to represent" as a qualified attribute | The qualified version (10.3), version 0.5 |
| Token Status List | Cancel at once, without the signer being asked about the permit being checked | Clause 9 |
| Other agent-mandate drafts | Their own shapes of an agent's authority | **[open]**: mapped before publication, so that the permit is a mapping and never a fork (Part 0 principle C3) |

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

A signer of permits states, per version: whether it is an issuer (7.1) or signs as a business (7.2); the acts it puts
in permits; how a business approves a permit with it; and where its status lists are hosted. A checker states which
steps of clauses 8.2 to 8.5 it takes. The business's software states that it meets clause 11, and whether it keeps
approval records (clause 12).

## History

| Version | Date | Change |
| --- | --- | --- |
| outline | 28 November 2026 | The Agent Mandate: a signed statement that an agent may act for a business, up to these amounts, shown to every checker. |
| outline | 3 December 2026 | The mandate is private: the business's instruction to its own agent (a purveyor sells, a procurer buys) stays in its own software and is never sent. What crosses is signed with the business's key. An agent outside that software shows an Agent Permit: whom it may act for, which acts, until when, and no amount. Requirement ids `OBT-PMT-*`. |
| outline | 3 December 2026 | What a private mandate holds for pay per use (Part 11): a unit price at most, a cap for a session and a period, the sellers, laws and payment means allowed, and a person above a cap or when the terms change; an edge case for a session at its cap. |
| outline | 3 December 2026 | The acts are each kind of deal step of Part 11, and four more; a step signed with a permit's key is refused when its kind is not in `acts`. A permit used for a document is judged at the issuer's check of it, never at the receipt's `iat` (Part 3 OBT-RCP-5.7-04). An agent never grants itself a permit. The example permit's acts follow. |
| outline | 3 December 2026 | What a private mandate holds about the text of the terms: the plain members, documents and clauses by their digest (an allowed and a refused list), and wording a model reads as a filter only; when the terms break a rule, a `decline`, another `offer` or a person. |
| v0 working draft | 4 December 2026 | First normative text, from the outline. Every member of the permit with its form and a requirement id; no amount, price or limit (4-02); the acts as a closed list in a fixed order, the kinds of deal step of Part 11 (with `sealed`) and four more; who signs a permit (an issuer on the owner's approval, or the business with its holder key, a delegation) and that an agent never grants itself one; the permit digest (`obt-permit:sha256:`); the checks of a call, of a deal step and of a document; status and cancel at once; the duties of the business's software, silence never a yes among them; the approval record with a passkey, an optional profile; the mandate's words as an informative annex (rule kinds, rules over the deal's state, a budget later, rules over the text, approvers, tactics outside OBT); the holder key behind the mandate check; the schema of the permit's claims. |
| v0 working draft | 4 December 2026 | 5.6-04 and 4-02: the signer writes no amount in `ts12.purpose`; 8.4-01: a later checker relies on the receiver's record; Annex B: the example's `sub_id`, `cnf` and `vct#integrity` explained, approval records in Part 6 clause 6.7. |
| v0 working draft | 4 December 2026 | Acts 13 `deliver` and 14 `confirm` (Part 11 clause 8.7); `acts` holds 1 to 14. Clause 11: the software that signs is the business's own or an outside agent's, and either keeps the mandate. Annex C, a working minimum: C.3 `budget` is a rule kind of version 0, over the caps of sessions; C.10 an example mandate with 18 cases and their answers, computed by `agent-permit-v0/check-example-mandate.mjs`. |
| v0 working draft | 4 December 2026 | Clause 12 says what the check reads: `time` from 0 to 253402300799 by the clock of the business's software (12-01), a passkey registered with ES256 only (12-04), client data with no member name twice (12-07 (2)) and the signature in WebAuthn's DER form (12-07 (4)). |
| v0 working draft | 4 December 2026 | 6.3: the permit's type metadata file is made (`agent-permit-v0/type-metadata.json`, from the schema and Part 2's own tables, by `type-metadata.mjs`), served at the address `vct` names; the example permit pins it. Annex A.2's `acts` row names all 14 acts, as clause 5.5 does (the script checks it). |
| v0 working draft | 4 December 2026 | Annex A.1 and Annex B: the vectors of a permit the business signed are made (Part 6 clause 6.9), no longer [open]; A.1 names 7-03 among the rules a schema cannot state (5.2-01 is in the schema). 9-03: a checker refuses a business's list whose `exp` is more than two hours after its `iat` (Part 3 OBT-RCP-9.3-02). |
| v0 working draft | 4 December 2026 | Annex C.3: a closed session counts at the `total` of its last statement (Part 11 OBT-TRM-12-10). The files of the permit are in `agent-permit-v0/`; the early example's folder `agent-mandate-v0/` is gone, and its address no longer answers. |
| v0 working draft | 4 December 2026 | Clause 8.1, 8.2-02 and 8.3-06: the KB-JWT, with its `obt_call`, is the call's signature (Part 4 OBT-PRS-4.1-03); there is no second signature. |
| v0 working draft | 4 December 2026 | 8.4-01: a list issued after the time of the check is read when it shows 0, and not read when it shows 1 (it does not say when the cancel came); the reference checker answers `cancelled_after` and "do not rely". |
| v0 working draft | 5 December 2026 | 11-07: a part note (Part 11 clause 8.8) is signed only with the holder key, after an approver approved it, and logged; never by an outside agent. 12-01: an approval entry's `step` may be a part digest, and its `shown` the page shown for the note; 12-07 (5) and (6) read a part note too (a note has no time to compare); 12-06: software signs a part note only after its record passes. |
| v0 working draft | 5 December 2026 | Annex C.3: a cap and a budget are both before VAT, so the total is never under the net owed. C.2: a price between the target and the limit passes only when the rule the target names holds. |
| v0 working draft | 5 December 2026 | Annex A.1: the example permit's `rev_id` is a value of 63 random bits, as 5.2-08 asks; so are the vectors' (Part 6 clause 6.9). |
| v0 working draft | 5 December 2026 | 9-03: the order in which a checker reads a permit's status list (the signature and the two hours before the expiry). 10-02: a key that is not `valid`, whether `not_valid` or `do_not_rely`, makes the permit one no checker relies on. 7-02 and 12-04 state their duties with "shall". 12-07: the default RP ID is the origin's host name, with no port. 5.2-06: the agent's key is a point of the curve. 9-03: a list's `iat` and `exp` are dates a calendar holds, `exp` after `iat`. 10-01: a permit with `x5c` is read for its header only, and is `unknown_issuer`. |
| v0 working draft | 5 December 2026 | Foreword: the list of the family names Part 12, Track Record. |
| v0 working draft | 5 December 2026 | 9-03: a status list's `iat` and `exp` are whole numbers from 0 to 253402300799, its `ttl` a positive whole number, and the list itself is read last, after the expiry. 11-06: at a session's cap, or over a standing step that reads "replaced" or "ended", the buyer's software signs no new order; an agreed order does not change. Annex C.1: `one_of` takes the accounts of `pay_to`. |
