# OBT Part 11: Signed Terms

**Version:** v0 working draft, 18 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code and schemas under Apache 2.0 (Part 9). The editors' company seeks no
patent on what this document describes. Part 9 gives the royalty-free promise of every contributor (Regulation (EU)
No 1025/2012, Annex II).

## Foreword

This document is Part 11 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track record. It follows
the skeleton of ETSI technical specifications so that it can be taken up as it stands.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- Two businesses agree on terms through their agents: a purveyor sells, a procurer buys (Part 2).
- Each step of the deal is a deal step: one small object, signed with its business's key.
- A step names the terms it is about by the digest of a document, and the step it answers.
- The chain of steps is the record of the deal: who proposed which version, when, and who accepted which.
- An accept of the other side's open step, or an order that takes a seller's standing offer, is the agreement. A deal
  has at most one.
- After the agreement, the seller may state the delivery and the buyer confirm it, each with one step.
- Each invoice of the deal names the agreement, and each gets its receipt (Part 3).
- OBT reads no clause, checks no payment and moves no money. What a business may agree stays in its private mandate,
  which its own software checks before it signs (Part 2).
- Every member has one exact form, so that a later proof can show a rule holds over it (Annex D).
- Signed Terms is optional. Nobody needs it to issue or check a receipt or a Business Key.

## Introduction

Agents of two businesses agree on prices, payment terms, statements of work and contracts. Today each tool keeps its
own record: a chat log, an e-signature envelope, a redline file. None of them says, in a form a machine can check,
which business proposed which version, when, and which version both took. A deal step says it.

A deal step is the same object for an instant purchase and for a contract. Only the document behind it changes. The
step wraps what already exists: a contract made in any editor or signing tool is a document, and the step carries the
digest of the document's exact bytes.

## 1 Scope

The present document specifies the deal step: its data model (clause 5), its encoding (clause 6), and how it is
signed, sent and kept (clause 7). It specifies when steps make an agreement, how a delivery is stated and which
businesses made parts of it (clause 8), and how a step is checked (clause 9). It also specifies the status of a
seller's standing step (clause 10), sealed offers (clause 11), pay per use sessions (clause 12) and the clean text form
of a terms document (Annex C). Informatively, it specifies how a payment names its deal (Annex I).

Version 1 (draft): It also specifies the got note (7.1), the refusal note (7.2), the payment note (7.3) and the deal
file (Annex J).

Version 0 covers steps between two businesses that each hold a Business Key (Part 1), signed with the holder key of
that key or with the key of an Agent Permit (Part 2). Version 0 does not cover:

- reading, comparing or judging a clause: what a good term is, and what a business may agree, stay with the business;
- a payment: a step checks none, and OBT moves no money;
- a qualified electronic signature on a step, or a step signed by a person for the business (version 0.5, Annex H);
- a check that an invoice agrees with the agreement (8.6-03);
- a dispute over a delivery (8.7-05);
- what a part of a delivery is, a list of parts that is whole, and parts of parts (8.8): one level, named by the
  seller;
- a proof over a step's members: Annex D gives the form a later proof reads, and the proof comes with a later part.

## 2 References

### 2.1 Normative references

- [1] IETF RFC 7515: "JSON Web Signature (JWS)"; RFC 7518: "JSON Web Algorithms (JWA)"; RFC 7519: "JSON Web Token
  (JWT)" (the NumericDate); RFC 4648 (base64url); RFC 8259 (JSON); RFC 7493 (I-JSON); RFC 6838 (media types).
- [2] OBT Part 1: "Business Key" (`obt-part1-business-key.md`): the key digest (clause 6.4) and the check (clause 8.2).
- [3] OBT Part 2: "Agent Permit" (`obt-part2-agent-permit.md`): the permit digest (clause 6.4) and the check of a
  step signed with a permit's key (clause 8.4).
- [4] OBT Part 3: "Compliance Receipt" (`obt-part3-compliance-receipt.md`): money (clause 5.1), time stamps (clause
  7) and status lists (clause 9).
- [5] IETF Token Status List, the drafts Part 3 [4] names.
- [6] IETF RFC 3161: "Internet X.509 Public Key Infrastructure Time-Stamp Protocol (TSP)".
- [7] CAIP-19: "Asset Type and Asset ID Specification", and CAIP-10: "Account ID Specification" (Chain Agnostic
  Improvement Proposals; CAIP-10 is Final).
- [8] UN/ECE Recommendation No. 20: "Codes for Units of Measure Used in International Trade".
- [9] ISO 4217 (currency codes); ISO 3166-1 (country codes).
- [10] EN 16931-1:2017+A1:2019: "Electronic invoicing - Part 1: Semantic data model of the core elements of an
  electronic invoice".
- [11] The Unicode Standard, and Unicode Standard Annex #15: "Unicode Normalization Forms" (Annex C).
- [12] Council Directive 2006/112/EC, Art. 223 (a summary invoice) and Art. 230 (the VAT in the national currency).
- [13] CEN/TS 16931-3-2:2020 (the syntax binding for UBL 2.1) and CEN/TS 16931-3-3:2020 (the syntax binding for
  UN/CEFACT Cross Industry Invoice D16B).

### 2.2 Informative references

- [i.1] OBT Parts 0, 4, 6, 8 and 9; the OBT glossary.
- [i.2] A2A (the Agent2Agent protocol) and its extensions.
- [i.3] x402 and other payment rails for pay per use.
- [i.4] UCP (an agent checkout protocol) and AP2 (the Agent Payments Protocol).
- [i.5] Regulation (EU) No 910/2014 as amended by Regulation (EU) 2024/1183 (eIDAS): the qualified electronic
  signature (version 0.5).
- [i.6] European Payments Council, "SEPA Credit Transfer Scheme Customer-to-PSP Implementation Guidelines", EPC132-08,
  2025 version 1.0 (issued 28 November 2024, in force 5 October 2025): clause 1.4 (character set), index 2.81
  (`EndToEndId`) and 2.165 (`Ustrd`).
- [i.7] x402 Protocol Specification, protocol version 2, in the x402 repository since 11 December 2025, and its scheme
  files `scheme_exact.md` and `scheme_batch_settlement_evm.md`, as read on 4 December 2026.
- [i.8] GOBL (Go Business Language), `bill.Invoice`: its `ordering` with `contracts` and `purchases` (lists of
  document references, each with its `code`), https://github.com/invopop/gobl.
- [i.9] CIUS-PT 2.1.1, the Portuguese use of EN 16931 for public buyers: rules DT-CIUS-PT-011 and DT-CIUS-PT-012
  (BT-12 and BT-13 hold 1 to 20 characters) and BR-CIUS-PT-29 (BT-12 is always filled).
- [i.10] Regulation (EU) No 260/2012, Art. 5c(1) (verification of the payee), inserted by Regulation (EU) 2024/886.
- [i.11] ISO 13616-1:2020, Financial services: International bank account number (IBAN), Part 1.
- [i.12] Council Implementing Regulation (EU) No 282/2011, Art. 45a (the presumption of an intra-Community
  transport), inserted by Council Implementing Regulation (EU) 2018/1912.

## 3 Definition of terms, symbols and abbreviations

### 3.1 Terms

- **deal:** the steps between two businesses that share one `deal` identifier.
- **deal step, step:** one signed object of a deal (clause 5), or a seller's standing step.
- **kind:** what a step does: `standing`, `request`, `quote`, `offer`, `order`, `accept`, `decline`, `sealed`, `deliver`
  or `confirm`.
- **seller, buyer:** the business that signs the quotes of a deal, and the business that signs its offers and orders
  (5.2-03). An agent that sells for a business is its purveyor; one that buys is its procurer (Part 2).
- **standing step:** a seller's terms for any business, published at its own address.
- **proposal:** a step of kind `quote`, `offer` or `order`. A standing step is a proposal to any business.
- **first step:** a step that answers no step; it starts a deal.
- **open:** a proposal that can still be accepted (8.2).
- **agreement:** the step that makes the deal's agreement: an accept, or an order over a standing step (8.3).
- **statement:** a session's `deliver`: the units used in one period, their price and the total so far (12-10).
- **subcontractor:** a business that delivered to the seller of a deal some of the work that the seller delivers in that
  deal (8.8).
- **part note:** a subcontractor's signed word that it delivered to the seller, and that the seller may name it to its
  buyer (8.8). It is not a step.
- **part digest:** the name of a part note by SHA-256 (8.8-03).
- **parts file:** the object that carries the part notes a `deliver` names and the key presentations they name (8.8-08).
- **terms document:** the file whose bytes a step names by digest: the terms it proposes.
- **plain member:** a member that states one term a machine needs (the price, the currency, the payment days and
  methods, the governing law, the time of delivery, the unit price, the unit, the quantity, the cap, the payer, how a
  session is paid).
- **session:** an order with a unit price, a unit, a cap and how it is paid: many payments on one order, a statement
  and an invoice for each period (clause 12).
- **sealed round:** a request whose answers come first as digests and are opened after a close (clause 11).
- **step digest, terms digest:** the names of a step and of a terms document by SHA-256 (clause 6).
- **received:** the time a step reached its receiver, as the receiver records it.
- **receive time (version 1, draft):** in a version 1 deal, the time of the call in which the receiver took a step
  (7-11, 7-15). A step that the receiver refused has none. The words "receive time" of version 0 (8.2-03, clause 13)
  keep their meaning: when the step was received.
- **arrival time (version 1, draft):** the time a step reached its receiver, which the receiver keeps whether it took
  the step or refused it (7-04, 8.2-02).
- **account digest (version 1, draft):** a salted SHA-256 digest of a bank account's IBAN in a `bank_transfer` entry,
  in place of the account (8.3-10).
- **got note (version 1, draft):** a receiver's signed word that it took one step, and when (7.1). It is not a step.
- **payment note (version 1, draft):** a side's signed word that it sent, or took, money of a deal (7.3). It is not a
  step, and it proves no payment.
- **refusal note (version 1, draft):** a receiver's signed word that it refused one step, why, and when it arrived
  (7.2). It is not a step.
- **door file (version 1, draft):** a business's signed file that names where it takes steps, and what it takes there
  (Part 4 clause 5.4). It is not a step.
- **deal file (version 1, draft):** one business's record of one version 1 deal, in a form that a third party reads
  (Annex J).
- **mandate:** a business's private instruction to its own agent (Part 2).

### 3.2 Abbreviations

- **BN254:** the pairing-friendly elliptic curve whose scalar field Annex D uses.
- **CAIP:** Chain Agnostic Improvement Proposal.
- **JWS:** JSON Web Signature.
- **KB-JWT:** key binding JWT (RFC 9901).

## 4 General concepts

### 4.1 Actors

- **Seller and buyer:** the two businesses of a deal, each with its Business Key.
- **The business's software:** holds the business's holder key, keeps its private mandate, checks each step against
  it and signs the step (Part 2). An agent that works inside it does not sign for the business itself.
- **Outside agent:** an agent outside that software, which signs with the key of its Agent Permit (Part 2).
- **Tool:** software that makes or keeps the documents of a deal (a compare and redline tool, a contract manager, an
  e-signature tool, an agent framework). It holds no key: it asks the business's software to sign (Annex B).
- **Third party:** an auditor, a financier or a court that reads the steps later.

### 4.2 The three levels of a sale

Sales come at three levels, and the same receipt (Part 3) serves all three:

| Level | The sale | The terms | What OBT gives |
| --- | --- | --- | --- |
| 1 | An instant payment on the seller's standard terms (a shop, an API, an agent checkout) | The seller's published terms, one version at a time | The seller's standing step, its published terms signed once; one `order` that answers it is the agreement: which terms applied, proven. Without a deal step, the invoice and its receipt, as version 0 of Part 3 has them |
| 2 | An invoice with simple terms and a due date | On the invoice itself: the payment terms and the due date (EN 16931 BT-20 and BT-9) | The receipt seals the invoice by its digest, so its terms with it. No deal step is needed |
| 3 | Negotiated terms, then one or more invoices (a statement of work, a contract, intellectual property) | A document, redlined from version to version | The chain of deal steps: who proposed which version, who accepted which. Each invoice names the agreement and gets its receipt |

A correction is not a new level. A credit note or a debit note names the document it corrects (Part 3 `preceding`)
and gets its own receipt. The receipt of the corrected invoice stays valid. A refund moves money, which OBT does not
do: the credit note is its record. Version 1 (draft): a payment note with `back` states it (7.3).

### 4.3 Flow

```
procurer (buyer's software)                              purveyor (seller's software)
  request  ──────────────────────────────────────────▶
           ◀──────────────────────────────────────────  quote   terms v1: €1,200.00, pay in 14 days
  offer    terms v2: €900.00, pay in 60 days  ────────▶
           ◀──────────────────────────────────────────  quote   terms v3: €1,000.00, pay in 30 days
  accept   names that quote  ─────────────────────────▶
  each step: signed with its business's key; names its deal and the step it answers
```

### 4.4 What a step states, and what it does not

A step states its kind, its deal, the step it answers, the business that signs it and the one it is for, the digest of
its terms document, the plain members a machine needs, and its times. It shows which business's key signed it. Whether
it binds that business is for the law that governs the deal (4-05).

Many laws make a proposal binding once it is received, unless it says otherwise. A step of the present document says
otherwise in one way only: a later step of its signer in the same deal withdraws it once the other side gets that step
(8.2-02). A first proposal has no such later step in version 0 (each later step answers one of the other side, 8.1-01, and a
deal starts once, 8.1-04): it stays open until its `until` passes or until an answer closes it (8.2-02), so its signer sets a short one, and no step cancels an
agreed order.

Each version of the terms is a whole document, and its digest is in the step that proposes it. Showing what changed
between two versions is the software's work, never the step's.

A step does not state the signer's limits or price room, the reason for a step, a clause, a payment, or anything of the
signer's mandate. Each side's software checks each step against its own mandate before it signs (Part 2). The other
side sees only signed steps.

| Id | Requirement |
| --- | --- |
| OBT-TRM-4-01 | OBT reads no clause. No rule of the present document judges a term, and a checker shall check a step without reading its terms document, except its digest and its clean form (9-08). |
| OBT-TRM-4-02 | A step checks no payment, and OBT moves no money. A step shall not be used as a payment instruction or as a proof of payment. A `pay_to` (5.3-20) states where the seller takes a token price, as a term of the deal: it moves no money. |
| OBT-TRM-4-03 | A step shall carry no limit, price room or reason of its signer: only the terms it proposes or takes. [PRIV] |
| OBT-TRM-4-04 | Signed Terms is optional. No part of OBT shall require a deal step to issue or check a receipt or a Business Key. |
| OBT-TRM-4-05 | A step's signature is not a qualified electronic signature or seal. eIDAS [i.5] gives it this much: "An electronic seal shall not be denied legal effect and admissibility as evidence in legal proceedings solely on the grounds that it is in an electronic form or that it does not meet the requirements for qualified electronic seals" (Art. 35(1); Art. 25(1) says the same of an electronic signature). The presumption "of integrity of the data and of correctness of the origin of that data" is for a qualified seal (Art. 35(2)), and the "equivalent legal effect of a handwritten signature" for a qualified signature (Art. 25(2)). A step has neither. No rule of the present document decides whether a step binds the business it names, or whether the one who signed it could act for that business. That is for the law that governs the deal (`governing_law`, 5.3-21, where the steps state one). A power to represent a business is a qualified fact (Part 2, 10.3); holding a key shows none. |

### 4.5 Pay per use

Many small payments (a stream paid by the minute, an API paid by the call over x402) are one session. Over a standing
step, it is a sale of level 1 (4.2) with many payments. The terms are those of any deal (a standing step, or a deal
agreed step by step). What is new is the rhythm: many payments, one order, an invoice for each period.

Once, at the start, the buyer's software:

- checks the seller's Business Key and its standing step against its private mandate (Part 2: a unit price at most, a
  cap for a session and for a period, the sellers and the governing laws it allows);
- shows who it is (Part 4);
- signs one `order` with a unit price, a unit, a cap, an `until` and how it pays: each unit as it is used, before the
  units, or after them (`settles`, 12-09).

Each payment then carries only the deal's identifier, or goes over the channel the order names. Nothing of OBT is
checked in a payment's path. The money moves with the units, so the checks come in another order than at level 2: the
seller and its terms before the first payment, the receipt when the invoice comes.

For each invoice of units used, the seller signs a statement of the period's units, and the invoice agrees with it.
The buyer's software checks the invoice's receipt before the buyer books it. Or a prepayment invoice comes first, with
its receipt. Clause 12 has the rules.

## 5 Data model

### 5.1 General rules

| Id | Requirement |
| --- | --- |
| OBT-TRM-5.1-01 | The payload of a step shall be a JSON object [1] that validates against the schema of Annex E.1. It holds `iat` and, for a `standing` step, `status` at its top level, and every other member of this clause in one object `obt` (Part 0 clause 9.1). The tables of this clause name a step's members as the text reads them, inside `obt` except for those two. The payload shall be I-JSON (RFC 7493 clause 2.3): a member name appears once in its object, at any depth. It shall be UTF-8 with no byte order mark (as Part 3 OBT-RCP-5.1-09). [SEC] |
| OBT-TRM-5.1-02 | A checker shall refuse a step with a member the present document does not define, a member in another form than its own, or a member its kind does not take (5.4). A new member comes with a new version (Part 0 principle C2). [SEC] |
| OBT-TRM-5.1-03 | Each member has one form (clause 5.3): one spelling for one value. A JSON number shall be written as an integer, with no fraction part, no exponent and no `-0`. Version 0's reference checker does not read the spelling of a number, so two spellings of one value give two step digests. A member whose value is a word shall take it from the closed lists of Annex E.2. A rule reads a member only in its form (as Part 1 OBT-KEY-5.1-05). |
| OBT-TRM-5.1-04 | `until`, `iat`, `sealed_until`, `deliver_by`, `period_start` and `period_end` shall be NumericDates (RFC 7519): JSON integers, the seconds since 1970-01-01T00:00:00Z, from 0 to 253402300799 (before the year 10000, as Part 1 OBT-KEY-5.1-04). A checker shall hold them in 64-bit integers. |
| OBT-TRM-5.1-05 | `amount` and `cap` shall be money as Part 3 OBT-RCP-5.1-03 has it (a JSON string with exactly two decimals and one spelling of zero, `"0.00"`), and never negative. |
| OBT-TRM-5.1-06 | `unit_price` and `quantity` shall be JSON strings: a whole part of 1 to 13 digits with no leading zero (one `0` below one), a full stop, and exactly six decimals. Never negative; a `quantity` shall be above zero. |
| OBT-TRM-5.1-07 | A list shall hold at most its top length, be in the order its row says, and hold no value twice. |
| OBT-TRM-5.1-08 | A member that is absent states nothing. It is not zero, not false and not empty: a price of `"0.00"` is a price. |
| OBT-TRM-5.1-09 | `until` and `deliver_by` shall be after `iat`. |
| OBT-TRM-5.1-10 | The patterns of Annex E.1 are ECMA-262 regular expressions with the `u` flag, read as Part 1 OBT-KEY-5.1-04 says. |

### 5.2 Kinds

| Kind | Signed by | It answers | What it does |
| --- | --- | --- | --- |
| `standing` | The seller | Nothing | Its terms for any business, published at its own address (7-05) |
| `request` | Either | Nothing; or a `quote`, `offer` or `order` (more time, 8.4) | Asks for terms, opens a sealed round (clause 11), or asks for more time |
| `quote` | The seller | Nothing, a `request`, an `offer` or an `order` | Proposes terms |
| `offer` | The buyer | Nothing, a `request`, a `quote` or a `standing` step | Proposes terms |
| `order` | The buyer | Nothing, a `request`, a `quote` or a `standing` step | Proposes a purchase or a session; over a standing step, it is the agreement (8.3) |
| `accept` | Either | A `quote`, `offer` or `order` | Takes the terms of the step it names |
| `decline` | Either | A `request`, `quote`, `offer`, `order` or `sealed` step | Ends the deal (8.3-05) |
| `sealed` | The business a sealed call was sent to | A `request` with `sealed_until` | Carries the digest of its coming quote or offer (clause 11) |
| `deliver` | The seller | The step that made the agreement (8.3-01) | States that the seller delivered what the agreement names (8.7) |
| `confirm` | The buyer | A `deliver` | States that the buyer received it (8.7) |

NOTE: Part 12 (Track Record, an outline) counts the deliveries these two kinds state.

| Id | Requirement |
| --- | --- |
| OBT-TRM-5.2-01 | `kind` shall be one of the ten words of the table. Annex D numbers them for the field form only; a step shall carry the word. |
| OBT-TRM-5.2-02 | A step shall answer only a step of a kind its row names. A first step shall be a `request`, `quote`, `offer` or `order`. |
| OBT-TRM-5.2-03 | In one deal, every `quote` shall be signed by one business, the seller, and every `offer` and `order` by the other, the buyer. A `standing` step shall be signed by its seller, and an `offer` or `order` that answers it makes its signer the buyer of the new deal. A `request`, `accept` or `decline` may come from either; a `sealed` step shall come from the business the sealed call was sent to. A `deliver` shall come from the seller and a `confirm` from the buyer. |

### 5.3 Members

| Member | Kinds (5.4) | Id | Form |
| --- | --- | --- | --- |
| `kind` | all | OBT-TRM-5.3-01 | It shall be one of the words of 5.2. |
| `deal` | all but `standing` | OBT-TRM-5.3-02 | It shall be 22 base64url characters that encode 128 bits from a cryptographically secure random source (the last character is `A`, `Q`, `g` or `w`). A step that starts a deal shall set it (7-03). Every other step shall repeat the `deal` of the step it answers (8.1-03). [SEC] |
| `answers` | 5.4 | OBT-TRM-5.3-03 | It shall be the step digest (6.2-01) of the step it answers: `sha256:` and 43 base64url characters. It shall be absent in a first step. An `order` or `offer` over a standing step shall name the standing step here. |
| `from` | all | OBT-TRM-5.3-04 | It shall be the key digest (Part 1 OBT-KEY-6.4-01) of the Business Key of the business that signs: `obt-key:sha256:` and 43 base64url characters. |
| `to` | all but `standing` | OBT-TRM-5.3-05 | It shall be the key digest of a Business Key of the business the step is for, in the form of `from`. It shall differ from `from`. |
| `permit` | all, when 6.4-02 | OBT-TRM-5.3-06 | It shall be the permit digest (Part 2 OBT-PMT-6.4-01): `obt-permit:sha256:` and 43 base64url characters. It shall be present exactly when the key of an Agent Permit signs the step. |
| `terms` | 5.4 | OBT-TRM-5.3-07 | It shall be an object with exactly two members: `digest`, the terms digest (6.3-01), and `media_type`, the media type of the terms document as the IANA register names it (RFC 6838). The value of `media_type` shall be a type, `/` and a subtype, in lower case, with no parameter, 127 bytes at most. |
| `terms_form` | with `terms` | OBT-TRM-5.3-08 | It shall be `obt-text-1` (Annex C), and only with a `terms.media_type` of `text/plain` or `text/markdown`. Absent: the document names no form. |
| `terms_uri` | `standing` | OBT-TRM-5.3-09 | It shall be an https URL of the pattern of Annex E.1 (no query, no fragment), 2048 bytes at most: where the bytes of this one version of the terms are served (7-05, 7-06). |
| `terms_name`, `terms_version` | `standing` | OBT-TRM-5.3-10 | Labels for people: one line of the clean text form (Annex C), with no TAB and no space at either end, in Normalization Form C, 1 to 31 bytes of UTF-8. A checker shall never compare them or act on them. [SEC] |
| `status` | `standing` | OBT-TRM-5.3-11 | `status_list`, with `idx` (a whole number below 2^32) and `uri` (an https URL of 256 bytes at most), and no other member, as the Token Status List [5] and Part 3 OBT-RCP-9.1-01 have it. Clause 10. |
| `amount` | 5.4 | OBT-TRM-5.3-12 | It shall be Money (5.1-05): the total price, before VAT, of what the step proposes (5.5). In a statement: the price, before VAT, of its period's units (12-10). |
| `currency` | with a price | OBT-TRM-5.3-13 | It shall be an ISO 4217 alphabetic code, three capital letters, on the EN 16931 currency list of edition v17b (Part 3 OBT-RCP-5.1-06: `receipt-v0/en16931-code-lists.json`). It shall be present exactly when `amount`, `unit_price` or `cap` is. |
| `unit_price` | 5.4 | OBT-TRM-5.3-14 | It shall be six decimals (5.1-06): the price, before VAT, of one unit of `unit`. |
| `unit` | with `unit_price` | OBT-TRM-5.3-15 | It shall be a code of UN/ECE Recommendation 20 [8], as EN 16931 uses it (BT-130), on the EN 16931 unit list of edition v17b (Recommendations 20 and 21: `signed-terms-v0/en16931-units.json`, from the Commission's genericode file). It is 2 or 3 capital letters or digits, such as `C62` (one), `SEC` (second), `MIN` (minute), `HUR` (hour). It shall be present exactly when `unit_price` is. |
| `quantity` | `order`, `deliver` | OBT-TRM-5.3-16 | It shall be six decimals, above zero (5.1-06): the number of units of `unit` bought. In a statement: the units used in its period (12-10). |
| `cap` | `order` | OBT-TRM-5.3-17 | It shall be Money (5.1-05): the most a session may cost before VAT (clause 12). |
| `payer` | `order` | OBT-TRM-5.3-18 | It shall be a key digest, in the form of `from`: the business that pays a session (5.5-07). |
| `payment_days` | 5.4 | OBT-TRM-5.3-19 | It shall be a JSON integer from 0 to 999: the days after an invoice's issue date (EN 16931 BT-2) within which it is due (BT-9). 0: due on issue. Only with `amount` or `unit_price`. |
| `payment_methods` | 5.4 | OBT-TRM-5.3-20 | It shall be a list of 1 to 8 entries, in the order of the number of `means` (Annex E.2), then of the bytes of `asset`, then of the bytes of `pay_to`, with no entry twice. An entry shall have `means` (`card`, `bank_transfer`, `direct_debit` or `token`) and, for `token` only, `asset` and `pay_to`. `asset`: a CAIP-19 [7] asset type or asset id, 128 bytes at most, in which any hexadecimal address shall be written in lower case after its `0x`. `pay_to`: the account on which the seller takes the price, as a CAIP-10 [7] account id on the chain that `asset` names (the CAIP-2 chain before its `/`). Any hexadecimal address in that account id shall be written in lower case after its `0x`. For an `eip155` chain the address shall be `0x` and exactly 40 hexadecimal digits in lower case. For another chain it shall be the address in the form that chain writes it. It is an account the seller takes money on, which need not be a key the seller holds (a payment service's deposit address for the seller). A word that stands for an account (x402's role constant "merchant") is no `pay_to`. The schema refuses such a word on an `eip155` chain, and on another chain neither side's software shall write or accept one (8.3-08). Two `token` entries of one `asset` shall be in the order of the bytes of `pay_to`. Version 1 (draft): a `bank_transfer` entry may also carry `account_salt` and `account_digest`, both or neither (8.3-10). With them, a step may carry up to 4 `bank_transfer` entries, each for its own account, in the order of the bytes of `account_digest`; an entry without them shall be the only `bank_transfer` entry of its step. |
| `governing_law` | 5.4 | OBT-TRM-5.3-21 | It shall be an ISO 3166-1 alpha-2 code from the list of Part 1 Annex A.1: the law the two sides state for the terms (8.5-03). |
| `negotiable` | `standing`, `quote` | OBT-TRM-5.3-22 | It shall be `false`, and no other value: the seller takes no `offer` on these terms (8.1-05). Absent: it may take offers. |
| `deliver_by` | 5.4 | OBT-TRM-5.3-30 | It shall be a NumericDate: the time by which the seller states it delivers what the step proposes (8.7-03). |
| `until` | 5.4 | OBT-TRM-5.3-23 | It shall be a NumericDate: the end of the step's validity. The step is valid before this time and closed at it; a proposal closes at it (8.2-02). In a `request`: the time it asks for (8.4) or the end of a sealed round (clause 11). |
| `iat` | all | OBT-TRM-5.3-24 | It shall be a NumericDate: when the signer says it signed the step. It is the signer's word (8.2-01). |
| `seal` | `sealed` | OBT-TRM-5.3-25 | It shall be the step digest of the `quote` or `offer` that will open the sealed step (clause 11). |
| `sealed_until` | `request` | OBT-TRM-5.3-26 | It shall be a NumericDate: the close of a sealed round (clause 11). |
| `salt` | `quote`, `offer` | OBT-TRM-5.3-27 | It shall be 22 base64url characters that encode 128 bits from a cryptographically secure random source, drawn for this one step (the last character is `A`, `Q`, `g` or `w`). Only in a step that opens a sealed step (11-02). [SEC] |
| `ref` | with `terms` | OBT-TRM-5.3-28 | It shall be the identifier a tool gives the version of the terms (such as the commit id of a version control system): 1 to 64 printable ASCII characters, with no space at either end. A checker shall never compare it. |
| `settles` | `standing`, `order` | OBT-TRM-5.3-31 | How a session's payments reach the seller (12-09). It shall be a list of 1 to 3 different words, in the order of Annex E.2: `each_unit`, `before`, `after`. A standing step lists the ones its seller takes; a session order shall name exactly one. |
| `rail_ref` | `order` | OBT-TRM-5.3-32 | It shall be the payment rail's own identifier of the channel or authorisation that carries a session's payments (12-13): 1 to 128 characters, each a letter A to Z or a to z, a digit, `.`, `_`, `:` or `-`. |
| `period_start`, `period_end` | `deliver` | OBT-TRM-5.3-33 | NumericDates: the period a statement covers (12-10), from `period_start`, which is in it, to `period_end`, which is not. |
| `total` | `deliver` | OBT-TRM-5.3-34 | It shall be Money (5.1-05): the sum of the `amount`s of the deal's statements so far, this one included (12-10). |
| `parts` | `deliver` | OBT-TRM-5.3-35 | It shall be a list of 1 to 32 part digests (8.8-03), each `obt-part:sha256:` and 43 base64url characters, in the order of the bytes of their strings, with none twice: the part notes of the subcontractors the seller names (8.8-01). |
| `document` | `deliver` | OBT-TRM-5.3-36 | Version 1 (draft): It shall be `sha256:` and 43 base64url characters: the digest of one file of the dispatch or transport of what the `deliver` states (8.7-08), the SHA-256 of its bytes as the seller holds them. |
| `follows` | 5.4 | OBT-TRM-5.3-37 | Version 1 (draft): It shall be the step digest (6.2-01) of the step that made an earlier agreement (8.3-01) that the new deal changes, renews or takes over (8.9): `sha256:` and 43 base64url characters. |
| `commitment` | none | OBT-TRM-5.3-29 | Reserved (5.6-01). |

NOTE: `ref` is a reference for the tool only, never the digest a checker compares. A Git id is computed over Git's
own form of the file (its type, its length and its content) and may still be SHA-1, so it cannot be computed again
from the file alone.

### 5.4 Members by kind

M: the kind shall carry it. O: it may. C: as the note says. -: it shall not.

| Member | `standing` | `request` | `quote` | `offer` | `order` | `accept` | `decline` | `sealed` | `deliver` | `confirm` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `kind`, `from`, `iat` | M | M | M | M | M | M | M | M | M | M |
| `deal`, `to` | - | M | M | M | M | M | M | M | M | M |
| `answers` | - | C1 | O | O | O | M | M | M | M | M |
| `permit` | C2 | C2 | C2 | C2 | C2 | C2 | C2 | C2 | C2 | C2 |
| `terms` | M | C3 | M | M | M | - | - | - | - | - |
| `terms_form`, `ref` | O | C3 | O | O | O | - | - | - | - | - |
| `terms_uri` | M | - | - | - | - | - | - | - | - | - |
| `terms_name`, `terms_version`, `status` | O | - | - | - | - | - | - | - | - | - |
| `amount` | - | - | O | O | C4 | - | - | - | C9 | - |
| `unit_price`, `unit` | O | - | - | - | C4 | - | - | - | C9 | - |
| `quantity` | - | - | - | - | C4 | - | - | - | C9 | - |
| `cap`, `payer` | - | - | - | - | C4 | - | - | - | - | - |
| `settles` | O | - | - | - | C4 | - | - | - | - | - |
| `rail_ref` | - | - | - | - | C4 | - | - | - | - | - |
| `period_start`, `period_end`, `total` | - | - | - | - | - | - | - | - | C9 | - |
| `parts` | - | - | - | - | - | - | - | - | C9 | - |
| `document` | - | - | - | - | - | - | - | - | C10 | - |
| `follows` | - | C11 | C11 | C11 | C11 | - | - | - | - | - |
| `currency` | C5 | - | C5 | C5 | C5 | - | - | - | C5 | - |
| `payment_days` | C6 | - | C6 | C6 | C6 | - | - | - | - | - |
| `payment_methods`, `governing_law` | O | - | O | O | O | - | - | - | - | - |
| `negotiable` | O | - | O | - | - | - | - | - | - | - |
| `deliver_by` | - | - | O | O | C8 | - | - | - | - | - |
| `until` | M | C1 | M | M | M | - | - | - | - | - |
| `sealed_until` | - | C1 | - | - | - | - | - | - | - | - |
| `salt` | - | - | C7 | C7 | - | - | - | - | - | - |
| `seal` | - | - | - | - | - | - | - | M | - | - |

- C1: a `request` has one of three forms. A first request: no `answers`, no `sealed_until` and no `until`. A request
  for more time (8.4): `answers` and `until`, and no `sealed_until`. A sealed call (clause 11): `sealed_until` and
  `until`, and no `answers`.
- C2: present exactly when the key of an Agent Permit signs the step (6.4-02).
- C3: optional in a first request and a sealed call (the document it asks terms for); absent in a request for more
  time.
- C4: an `order` has one of three forms. A total: `amount`, with no unit price. A purchase by quantity: `unit_price`,
  `unit`, `quantity` and `amount`. A session: `unit_price`, `unit`, `cap`, `payer` and `settles` with one word, and
  `rail_ref` when the rail has one (12-13), with no `amount` or `quantity`. Only a session carries `settles` or
  `rail_ref`. An order over a standing step with no unit price carries none of these (5.5-05).
- C5: present exactly when `amount`, `unit_price` or `cap` is.
- C6: optional with `amount` or `unit_price`; absent otherwise.
- C7: present exactly when the step opens a sealed step (11-02).
- C8: optional, but absent in an order over a standing step. A standing step names no date for every buyer, and the
  order over it is the agreement, so the buyer alone would set it.
- C9: a `deliver` that is a session's statement (12-10) carries all of `period_start`, `period_end`, `quantity`,
  `unit`, `unit_price`, `currency`, `amount` and `total`, and no `parts`. Any other `deliver` carries none of them, and
  may carry `parts` (8.8-01). Version 1 (draft): in a version 1 deal, a `deliver` that is no statement may also carry
  `quantity` (8.7-07).
- C10: version 1 (draft): optional in a `deliver` of a version 1 deal that is no statement (8.7-08); absent in version 0.
- C11: version 1 (draft): optional in a version 1 step that starts a deal (7-03): a first step, or an `order` or `offer`
  over a standing step (8.9-01). Absent in version 0 and in every other step. A `request` or a `quote` that answers a
  step and carries `follows` is not in its form (9-02). An `offer` or an `order` with `follows` over a step that is no
  standing step is refused with `follows_not_first` (9-06).

| Id | Requirement |
| --- | --- |
| OBT-TRM-5.4-01 | A step shall carry each member its kind's column marks M, may carry each it marks O, shall carry each it marks C as the note says, and shall carry none it marks -. |

### 5.5 Prices

| Id | Requirement |
| --- | --- |
| OBT-TRM-5.5-01 | `amount`, `total`, `unit_price` and `cap` shall be before VAT. The VAT follows from the VAT decision on the invoice (Part 3), which a step does not make. |
| OBT-TRM-5.5-02 | A standing step that states a price shall state it as `unit_price` and `unit`; a single item shall be one `C62`. It shall carry no `amount`. |
| OBT-TRM-5.5-03 | In a `quote`, an `offer` and an `order` of the form "a total", `amount` shall be the total price of the terms. |
| OBT-TRM-5.5-04 | In an order with a `quantity`, `amount` shall be `quantity` times `unit_price`, rounded half up to two decimals. |
| OBT-TRM-5.5-05 | An order that answers a standing step shall carry each of these members of the standing step, with the same value, and none of them that the standing step does not carry: `terms`, `terms_form`, `unit_price`, `unit`, `currency`, `payment_days`, `payment_methods` and `governing_law`. Over a standing step with a unit price, it shall add `quantity` and `amount` (a purchase), or `cap`, `payer` and `settles` with one of the standing step's words (a session, 5.5-08), and `rail_ref` when the rail has one (12-13). |
| OBT-TRM-5.5-06 | A session is an order with a `cap`. A deal shall hold at most one session (8.3-03). |
| OBT-TRM-5.5-07 | In version 0, `payer` shall equal the order's `from`. |
| OBT-TRM-5.5-08 | A session order that answers a standing step shall name in `settles` one of the words of the standing step's `settles`. A standing step with no `settles` takes no session order. |

### 5.6 Reserved member

| Id | Requirement |
| --- | --- |
| OBT-TRM-5.6-01 | The member name `commitment` is reserved for a later part on proofs (Annex D). A version 0 step shall not carry it, and a checker shall refuse one that does (5.1-02). |

## 6 Encoding

### 6.1 Format

| Id | Requirement |
| --- | --- |
| OBT-TRM-6.1-01 | A step shall be a JWS in the compact serialization (RFC 7515 clause 7.1): BASE64URL(header), `.`, BASE64URL(payload), `.`, BASE64URL(signature), with base64url as RFC 4648 clause 5 has it, without padding. |
| OBT-TRM-6.1-02 | The protected header shall have exactly two members: `alg` = `ES256` and `typ` = `obt-step+jwt`. It shall carry no `x5c`, `x5u`, `jwk`, `jku`, `kid`, `crit` or `b64`: the signing key is found as 6.4 says, and the payload is always base64url-encoded. [SEC] |
| OBT-TRM-6.1-03 | The signature shall be ECDSA over P-256 with SHA-256 (RFC 7518 clause 3.4), 64 bytes: R then S. |
| OBT-TRM-6.1-04 | `alg` is fixed for version 0. A new algorithm comes with a new `typ` and a new version, as Part 3 OBT-RCP-6.1-05 has it for receipts. |
| OBT-TRM-6.1-05 | Served by itself, a step's media type shall be `application/obt-step+jwt`. **[open: waits]**: its registration with IANA, in the tree that the open point of Part 0 Annex D settles (the standards tree, or the vendor tree with a new name). |
| OBT-TRM-6.1-06 | Version 1 (draft): A step of a later version of the present document has its own `typ`: `obt-step-<n>+jwt`, where `<n>` is a whole number from 1 that the version names. A version 1 step shall have the `typ` `obt-step-1+jwt`; `obt-step+jwt` is a version 0 step, and stays one. A version 1 step shall have the header of 6.1-02 with its own `typ`, and its `alg` shall be `ES256` (6.1-03, 6.1-04). Served by itself, a version 1 step's media type shall be `application/obt-step-1+jwt` (its `typ` is the short form). **[open: waits]**: its registration, as 6.1-05 says for a step's. |
| OBT-TRM-6.1-07 | Version 1 (draft): A checker shall check a step whole by the version that its `typ` names: the form of that version and its rules. A checker that takes version 1 shall check a version 0 step by the rules of version 0, and give it the answer of version 0. A checker shall refuse, at 9-01, a step whose `typ` it does not know, and shall read no member of it. |
| OBT-TRM-6.1-08 | Version 1 (draft): Every step of a deal shall have the `typ` of the step that started the deal. An `order` or an `offer` over a standing step shall have the `typ` of the standing step. A version 1 step that answers a step of another `typ` shall be refused (`version_mixed`, 9-06). A version 0 step that answers a version 1 step is refused by the check of version 0, which cannot read the step it answers (`answered_unreadable`, 9-06). More time (8.4) or a new quote in another version is a new deal. |
| OBT-TRM-6.1-09 | Version 1 (draft): A business that starts a deal with a first step shall use a version that the receiver takes. The receiver names them in its door file (`takes.versions`, Part 4 OBT-PRS-5.4-04). To a receiver with no door file, the business sends a version 0 step. A business that serves a door file shall start a deal only in a version that its own door file also names, since every answer comes to its own door (Part 4 OBT-PRS-6-09). With no version in common, it shall send that receiver no first step (so a business that takes only version 1 sends none to a receiver with no door file). A door file that the business could not read (no answer, an answer other than 404 or 410 at its address, or a file that fails its check, Part 4 clause 5.4) is not read, never "no door file". The business shall send that receiver no first step until it reads the file. A step over a standing step has the version of that step (6.1-08). |

NOTE (version 1, draft): `<n>` counts the forms and the rules of a step. It is not the name of a release of the present
document: a release that changes no step keeps the `typ`.

NOTE 2 (version 1, draft): With 6.1-07, the same signed bytes get the same answer from every checker that takes its
version. The rules that version 1 adds do not hold for a version 0 step (clause 13). A seller that wants them publishes
its standing steps with the `typ` `obt-step-1+jwt` and names only version 1 in `takes.versions` (Part 4 OBT-PRS-5.4-04).

NOTE 3 (version 1, draft): A got note (7.1), a part note (8.8.2), a status list (clause 10), a door file (Part 4 clause
5.4) and a deal file (Annex J) each have their own form. 6.1-08 is for steps.

### 6.2 The step digest

| Id | Requirement |
| --- | --- |
| OBT-TRM-6.2-01 | A step is named by its step digest: `sha256:` and the base64url of SHA-256 over the ASCII of its signing input (BASE64URL(header), `.`, BASE64URL(payload): the part before the second `.`), 43 characters. It is the same for either valid form of the signature, as Part 1 OBT-KEY-6.4-01 has it for a key. An ECDSA signature `(r, s)` is also valid as `(r, n - s)`, so a digest over the signature would give one step two names. `answers`, `seal` and an invoice (8.6-01) shall name a step by its step digest. |
| OBT-TRM-6.2-02 | Whoever keeps or forwards a step shall keep its compact form as it received it. A payload shall never be written again: its digest is over the bytes that were signed. [SEC] |

### 6.3 The terms digest

| Id | Requirement |
| --- | --- |
| OBT-TRM-6.3-01 | `terms.digest` shall be `sha256:` and the base64url of the SHA-256 of the terms document's exact bytes as stored, 43 characters: in any format (a PDF, a text, a structured file), never over a transfer coding or a content coding of them (a compressed or base64 copy). |

NOTE: A file opened and saved again is another version: its bytes change, so its digest does. A step names the bytes
it was given. A compare or redline tool's file is a file like any other. A comparison of two versions helps the
reader and is no part of the signed terms.

### 6.4 The key that signs, and how a receiver finds it

| Id | Requirement |
| --- | --- |
| OBT-TRM-6.4-01 | A step with no `permit` shall be signed with the holder key of the Business Key that `from` names: the key in its `cnf` (Part 1 OBT-KEY-5.2-05). |
| OBT-TRM-6.4-02 | A step with a `permit` shall be signed with the key in that permit's `cnf` (Part 2 OBT-PMT-5.2-06), and the permit's `sub_id` shall be `from`. |
| OBT-TRM-6.4-03 | A receiver shall find the key from what it holds, never from the step's header: the Business Key whose key digest is `from` (carried in a call by Present, Part 4; published beside a standing step, 7-05; or served by a directory, Part 1 OBT-KEY-10-04), or the permit whose permit digest is `permit`, carried beside the step. A receiver that holds neither cannot check the step, and shall not rely on it. A Business Key published beside a standing step shall carry no KB-JWT (Part 1 OBT-KEY-6.1-01). [SEC] |

### 6.5 Where a step travels

A step travels beside its file (a sidecar, `<file>.obt.jws`), in an A2A extension's typed metadata (level 3), with an
agent checkout request (level 1), or in an HTTP or MCP call as Present carries a proof (Part 4). The step itself
outlives the call.

| Id | Requirement |
| --- | --- |
| OBT-TRM-6.5-01 | A call that carries a step shall also carry Present's key binding for that receiver, now, and carry the step where Part 4 clause 5 says for its protocol (Part 4 OBT-PRS-6-01). |

## 7 Signing, sending and keeping

| Id | Requirement |
| --- | --- |
| OBT-TRM-7-01 | Before it signs a step, the software that signs it (the business's own, or an outside agent's with an Agent Permit) shall check it against the business's private mandate (Part 2 clause 11). A tool that makes a step shall never hold the business's key: it sends the step to that software (Annex B). |
| OBT-TRM-7-02 | A step signed with an Agent Permit's key shall have its `until`, when it has one, no later than the permit's `adm_exp` (Part 2). |
| OBT-TRM-7-03 | A business that starts a deal (with a first step, or an `order` or `offer` over a standing step) shall draw a new `deal` from a cryptographically secure random source. So two buyers of one standing step never share a deal. [SEC] |
| OBT-TRM-7-04 | Each side shall keep every step it sent or received, as 6.2-02 says, with the time it sent or received it: the steps are the evidence of the deal. Each side shall keep its own copy of each terms document; a step whose document is lost proves only its digest. Version 1 (draft): each side shall also keep the Business Key or the Agent Permit it checked each step and each got note with, in the form in which it got it (without a KB-JWT), so that the signature can still be checked when the key's issuer no longer serves it. |
| OBT-TRM-7-05 | A seller shall publish a standing step at its own address, with the Business Key that `from` names beside it (6.4-03). It shall serve at `terms_uri` the bytes whose digest is `terms.digest`, the same bytes until the step's `until` has passed. It should keep them reachable after that for as long as it keeps the deals made over the step. |
| OBT-TRM-7-06 | `terms_uri` shall name one file for one version of the terms, never a page built again at each deploy, as its bytes would change. A seller's web page of its terms is made from that file (Annex B). |
| OBT-TRM-7-07 | A receiver shall record when it got each step. A third party relies on that time only when the receiver holds an RFC 3161 [6] time stamp, from a qualified trust service provider, over the SHA-256 of the ASCII of the whole compact step, taken when it got the step, as Part 3 OBT-RCP-7-04 has it for a receipt. The party that keeps a step as evidence should renew that time stamp as Part 3 OBT-RCP-7-10 renews a receipt's. Before the certificate of the unit that signed the step's latest time stamp expires, and before its algorithm stops being fit for use, it takes an archive time stamp. Its imprint is the SHA-256 of the ASCII of the whole compact step followed by the DER bytes of each earlier time stamp of that step, in order. |
| OBT-TRM-7-08 | A step signed with a Business Key's holder key shall have its `until`, when it has one, no later than that key's `exp` (Part 1), so no step outlives the key that a checker needs for it. |

### 7.1 The got note (version 1, draft)

**Version 1 (draft):** The rows of this sub-clause change no step and no row of version 0.

| Id | Requirement |
| --- | --- |
| OBT-TRM-7-09 | Version 1 (draft): A got note is the signed word of a business that it took one step, and when: the step passed its check (clause 9). It does not state that the business agrees. A got note shall be a JWS in compact form, as a step is (6.1-01). Its header shall be a JSON object with exactly two members, `alg` `ES256` and `typ` `obt-got+jwt`, in either order. Its payload shall be I-JSON with exactly one member, `obt` (Part 0 clause 9.1), an object with exactly the members of the table below. Served by itself, its media type shall be `application/obt-got+jwt` (**[open: waits]**: its registration, as 6.1-05 says for a step's). It is not a step: it has no `kind`, starts no deal, answers no step, proposes nothing and has no field form. It may note a step of any version. |
| OBT-TRM-7-10 | Version 1 (draft): A got note shall be signed with the holder key of the Business Key that its `from` names, or with the key of an Agent Permit whose `sub_id` is `from` and whose `acts` hold `got` (Part 2 clause 5.5). A note signed with a permit's key shall carry `permit`; a note signed with the holder key shall carry none. No other act lets a permit's key sign a got note. |
| OBT-TRM-7-11 | Version 1 (draft): A receiver that serves a door file (Part 4 clause 5.4) shall give a got note for each step it took, and for no other. The receive time of a step is the time of the call in which the receiver took it. A step that the receiver refused is not taken: it gets no got note, and no row reads its time as a receive time. The receiver shall still keep it with the time it arrived (7-04). A step that came late is refused, and its code says so (8.2-02). The note's `at` shall be that receive time, as the receiver's record holds it (7-04). The receiver shall give the note in its answer to the call that carried the step (Part 4 OBT-PRS-6-05), and the same note when the same step comes again (Part 4 OBT-PRS-6-07). A business that collected the step at the other side's door shall give the note in its next call there (Part 4 OBT-PRS-5.1-09). A standing step gets no note: it is published, never sent. |
| OBT-TRM-7-12 | Version 1 (draft): The business that sent the step shall check a got note for it, in this order: the note's form (7-09); that it holds the step that `got` names, by its step digest (6.2-01), in the step's two levels (Part 0 clause 9.1; a held step in another form is no step, `step_missing`); that `from` is the step's `to`, and `to` the step's `from`; the key that signed the note, as 9-03 and 9-04 say for a step, with the Business Key or the Agent Permit it holds and checked for the time `at`, and the act `got` for a permit (7-10); and that `at` is not before the time it sent the step, and not after the time it got the answer that carried the note, by more than 300 seconds (for a step that the other side collected at its door, Part 4 OBT-PRS-5.1-09 holds `at`). It shall name the first that fails with a code of the table below. A third party, which holds neither time, shall not make the last check, and its result shall name it (`at`). A sender that gets no got note for its step holds, at the end of its own call, no signed word that the receiver took it, and shall not rely on that. |
| OBT-TRM-7-13 | Version 1 (draft): In a version 1 deal, a business reads when the other side got a step it sent from the other side's got note for that step: where 8.2-03, 8.3-04, 8.7-03, 10-05, 11-03 and 11-04 read the time the other side got a step, they read the `at` of its note. A step that the other side refused as late has no receive time and no got note. Its arrival time (7-04) closes what an arrival closes (8.2-02), and its sender holds no note for it and learns that it came late from the late code of the refusal (Part 4 OBT-PRS-6-06). In a version 1 deal, a third party reads a receive time from a got note; any other receive time is the word of one business (Annex J says whose). The other side got a noted step no later than the answer that carried the note: where a row reads when the other side got a step (8.2-02, 8.2-03, 8.3-04, 8.3-05 and the rows above), it reads the earlier of the note's `at` and the time the sender got that answer, by its own record (`notedAt`, Annex J). So a note cannot date a step after the answer that carried it: a later step or a `decline` of the note's signer that the sender got after that answer never closes, for the noted step, the proposal it answers, and the note's signer cannot make its own step late by its `at`. [SEC] The time stamp of 7-07 may be taken over the SHA-256 of the ASCII of the note's compact form. |
| OBT-TRM-7-14 | Version 1 (draft): Each side shall keep the got notes it gave and got, with the steps they note, as 7-04 says for a step. |
| OBT-TRM-7-15 | Version 1 (draft): A receive time (7-11) shall be a NumericDate: the time at which the receiver got the call, in whole seconds, rounded down. For a step it collects (Part 4 OBT-PRS-5.1-08), the receive time is the time at which the collector got the answer that carried it. |
| OBT-TRM-7-25 | Version 1 (draft): A got note may name a cancel note (Part 2 OBT-PMT-9.1-01) in place of a step: it shall then hold `note` (the cancel note's digest, `sha256:` and the base64url of the SHA-256 over the ASCII of its signing input, as a step digest is (6.2-01)) in place of `got`, exactly one of the two, its `to` shall be the business that signed the cancel note, and its `at` shall be the time the receiver first took the note. It is the business's proof that the receiver knew of the cancel from that time (Part 2 OBT-PMT-9.1-03). A step's check shall refuse a got note with `note`, and a cancel's check one with `got`. |

The members of a got note (version 1, draft):

| Member | Presence | Form |
| --- | --- | --- |
| `got` | M | The step digest (6.2-01) of the step the note is for. |
| `at` | M | A NumericDate, a whole number from 0 to 253402300799: the receive time of the step (7-11), as the receiver's record holds it (7-04). |
| `from` | M | The key digest of the receiver's Business Key: the `to` of the step. |
| `to` | M | The key digest of the Business Key of the step's signer: the `from` of the step. Not equal to `from`. |
| `permit` | C | The permit digest (Part 2 OBT-PMT-6.4-01) of the Agent Permit whose key signed the note. Present exactly when a permit's key signs it. |

The codes of the reference check of a got note (`checkGot`, version 1, draft), by row:

| Row | Codes |
| --- | --- |
| 7-09 | `not_compact`, `bad_base64url`, `not_json`, `bad_header`, `bad_payload` |
| 7-10 | `no_key`, `wrong_key`, `no_permit`, `wrong_permit`, `permit_of_another`, `act_not_permitted`, `bad_signature` |
| 7-12 | `step_missing`, `note_of_another`, `wrong_parties`, `at_outside_call` |

The reference check reads in the order of 7-12: the form, the step (`step_missing`, `note_of_another`, `wrong_parties`),
the key, then `at`. A note that passes is `ok`; its result names `got`, `at`, and the rows not made (`notChecked`: `at`
for a third party).

### 7.2 The refusal note (version 1, draft)

**Version 1 (draft):** The rows of this sub-clause change no step and no row of version 0.

| Id | Requirement |
| --- | --- |
| OBT-TRM-7-16 | Version 1 (draft): A refusal note is the signed word of a business that it refused one step, with the code it refused it for, and when the step arrived. A receiver that serves a door file (Part 4 clause 5.4) shall give one in its answer for each step in its form (9-01, 9-02) that it refuses in a call of the step's signer and whose `to` is a key of the receiver, beside the code (Part 4 OBT-PRS-6-06); a note shall be from the key that the step names in `to`. It shall be a JWS in compact form, as a got note is (7-09): its header shall have exactly `alg` `ES256` and `typ` `obt-refused+jwt`. Its payload shall be I-JSON with exactly one member, `obt` (Part 0 clause 9.1), an object with exactly the members of the table below. Served by itself, its media type shall be `application/obt-refused+jwt` (**[open: waits]**: its registration, as 6.1-05 says for a step's). It is not a step, and it does not end the deal: a `decline` does (8.3-05). |
| OBT-TRM-7-17 | Version 1 (draft): A refusal note shall be signed as a got note is (7-10): with the holder key of the Business Key that its `from` names, or with the key of an Agent Permit whose `sub_id` is `from` and whose `acts` hold `got` (Part 2 clause 5.5); a note signed with a permit's key shall carry `permit`. |
| OBT-TRM-7-18 | Version 1 (draft): The business that sent the step shall check a refusal note as 7-12 says for a got note, with `refused` in the place of `got`. It shall also check that `code` is a code of the table of clause 9 (9-12) or `not_taken` (Part 4 OBT-PRS-6-09). |
| OBT-TRM-7-19 | Version 1 (draft): Of a got note and a refusal note of one step by the same receiver, the one its sender got first decides whether the receiver took the step, by the sender's record (`notedAt`, `refusalNotedAt`, Annex J). With one time for both, the refusal note decides. A step whose sender got its `final` refusal note (9-12) first did not reach the receiver as a step it took. The step made no agreement (8.3-01), makes none later, and is no proposal for that receiver (8.3-01 (b)). A got note of it that came later does not count. A got note got first is not undone by a later refusal note: the step was taken. A refusal note with a final code that is not a late code says nothing of when the step arrived. Where a row reads when the other side got that step, the record holds no time for it, since no one but the receiver can check that refusal code. A step refused with a code whose word is `again` may pass when it comes again (Part 4 OBT-PRS-6-07): a got note of it counts when its sender got it after the refusal note. So a receiver that refused an `accept` as late cannot later hold it as made in time, and one that took it cannot later refuse it. [SEC] |
| OBT-TRM-7-20 | Version 1 (draft): Each side shall keep the refusal notes it gave and got, with the steps they note, as 7-04 says for a step. A receiver shall give a kept note again when the same step comes again (Part 4 OBT-PRS-6-07). |

The members of a refusal note (version 1, draft):

| Member | Presence | Form |
| --- | --- | --- |
| `refused` | M | The step digest (6.2-01) of the step the note is for. |
| `code` | M | The code the receiver refused the step for: a code of the table of clause 9, or `not_taken` (Part 4 OBT-PRS-6-09). |
| `at` | M | A NumericDate, a whole number from 0 to 253402300799: the time the step arrived, as the receiver's record holds it (7-04). |
| `from` | M | The key digest of the receiver's Business Key: the `to` of the step. |
| `to` | M | The key digest of the Business Key of the step's signer: the `from` of the step. Not equal to `from`. |
| `permit` | C | The permit digest (Part 2 OBT-PMT-6.4-01) of the Agent Permit whose key signed the note. Present exactly when a permit's key signs it. |

The codes of the reference check of a refusal note (`checkRefused`, version 1, draft) are those of a got note (7.1),
by the same rows, and `bad_code` (7-18).

NOTE 1 (version 1, draft): A receiver that gives neither a got note nor a refusal note for a step it got breaks 7-11
or 7-16. The step's sender then holds no signed word of either. A sender that wants that word in its own hands lets
the other side collect the step at its own door (Part 4 OBT-PRS-5.1-08). The collector's signed call is in the
sender's record, with its time. **[open: design]** A rule for a receiver that answers with neither note.

NOTE 2 (version 1, draft): A refusal note names a step by its digest. It shows that the receiver refused that text.
It does not show that the step's signer signed it: a step refused with `not_taken` or `bad_signature` was not checked
further.

### 7.3 The payment note (version 1, draft)

**Version 1 (draft):** The rows of this sub-clause change no step and no row of version 0.

| Id | Requirement |
| --- | --- |
| OBT-TRM-7-21 | Version 1 (draft): A payment note is the signed word of one side of a deal on money of the deal: `sent`, by the side that sent the money, or `taken`, by the side that took it. The buyer's money for the deal and the seller's money back (`back`, a refund) both have one. It is the remittance advice and the receipt of payment that businesses already give each other, in a signed form. It shall be a JWS in compact form, as a got note is (7-09): its header shall have exactly `alg` `ES256` and `typ` `obt-payment+jwt`. Its payload shall be I-JSON with exactly one member, `obt` (Part 0 clause 9.1), an object with exactly the members of the table below. Served by itself, its media type shall be `application/obt-payment+jwt` (**[open: waits]**: its registration, as 6.1-05 says for a step's). It is not a step: it opens and closes no step, and makes and ends no agreement. |
| OBT-TRM-7-22 | Version 1 (draft): A payment note shall be signed with the holder key of the Business Key that its `from` names, or with the key of an Agent Permit whose `sub_id` is `from` and whose `acts` hold `pay` for a `sent` note and `got` for a `taken` note (Part 2 clause 5.5); a note signed with a permit's key shall carry `permit`. So an agent that may only say it got a step cannot say that its business sent money. |
| OBT-TRM-7-23 | Version 1 (draft): A payment note states; it proves no payment. A checker shall check its form (7-21), its signer (7-22), and that its signer is the side that `said` names (`sent` by the buyer and `taken` by the seller; the other way with `back`), else `wrong_side`. It shall also check that `agreement` names an agreement that the checker's own record holds between the two sides, another key of the same business counting as that business (8.7-06), else `no_agreement`. It reads no rail, and holds no amount and no time to anything. Two notes of the two sides with the same `rail_ref` show that both said the same. |
| OBT-TRM-7-24 | Version 1 (draft): A side gives its payment note to the other side only, and keeps the notes it gave and got, as 7-04 says for a step. No row asks a side to give one. **[open: design]** How a binding of Part 4 carries a payment note, and a payment note in a deal file (Annex J). |

The members of a payment note (version 1, draft):

| Member | Presence | Form |
| --- | --- | --- |
| `said` | M | `sent` or `taken`. |
| `back` | O | `true`: the money went from the seller to the buyer (a refund). Absent otherwise. |
| `agreement` | M | The step digest (6.2-01) of the step that made the agreement (8.3-01) that the money is for. |
| `means` | M | `card`, `bank_transfer`, `direct_debit` or `token` (5.3-20). |
| `amount`, `currency` | C | For every `means` but `token`: the money, as Money (5.1-05), and its currency (5.3-13). |
| `asset`, `units` | C | For `token`: the asset, as 5.3-20 writes it, and the number of its smallest units, a whole number from 1 written as a JSON string of 1 to 78 digits with no leading zero. |
| `withheld` | O | In a `sent` note of the buyer with `amount`: the money the buyer withheld from the payment for a tax, under the law of the deal, as Money in the same currency. The price it paid is `amount` and `withheld` together. |
| `rail_ref` | M | The rail's own reference of the payment, 1 to 128 characters: for a `token` payment, its transaction id on its chain; for a SEPA credit transfer, its end-to-end identification [i.6]; else the payment service's reference. |
| `refund_to` | O | In a `sent` note of the buyer for a `token` payment: an account where the buyer takes money back, as 5.3-20 writes a `pay_to`. |
| `at` | M | A NumericDate, a whole number from 0 to 253402300799: when the side sent or took the money, as its own record holds it. |
| `from` | M | The key digest of the Business Key of the side that signs. |
| `to` | M | The key digest of the Business Key of the other side. Not equal to `from`. |
| `permit` | C | As in a got note (7.1). |

The codes of the reference check of a payment note (`checkPayment`, version 1, draft) are those of a got note for its
form and its signer (rows 7-21 and 7-22). The check also has `wrong_side` and `no_agreement` (7-23).

## 8 The agreement

### 8.1 Who answers which step

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.1-01 | Except an `order` or `offer` over a standing step (8.1-02) and a `deliver` (8.7-01), an answer shall be addressed between the same two businesses: its `from` is the `to` of the step it answers, and its `to` is that step's `from`. Only the business a step was addressed to can answer it. [SEC] |
| OBT-TRM-8.1-02 | An `order` or `offer` that answers a standing step may come from any business other than its seller. Its `to` shall be the standing step's `from`, and it starts a new deal (7-03). |
| OBT-TRM-8.1-03 | Every other answer shall carry the `deal` of the step it answers. |
| OBT-TRM-8.1-04 | A business shall refuse a step that starts a deal when it already holds a deal of that step's `deal`. [SEC] |
| OBT-TRM-8.1-05 | When a standing step or a quote carries `negotiable` = `false`, its seller takes no offer on those terms. The buyer's software shall send none (Part 2); an offer that answers such a step closes nothing (8.2-02), and its seller may answer it with a `decline`, with the same terms again, or not at all. |

### 8.2 Open and closed steps

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.2-01 | A step counts at the time its receiver got it, whatever its `iat` says. `iat` is the signer's word. |
| OBT-TRM-8.2-02 | A proposal is open from when it is sent until the first of: its `until` passes; its signer receives a step that answers it, other than a request for more time (8.4) or an offer that 8.1-05 refuses; a later step of its signer in the same deal reaches the other side. A step answers the other side's latest open step: an `accept` of a closed step is no agreement. Version 1 (draft): In a version 1 deal, of two steps of one business, the later is the one with the later `iat`; with the same `iat`, the one whose step digest is later in the byte order of its text. Every key of one business counts as one signer. A proposal that reaches the other side after a later step of its signer is closed from the start. A `sealed` step is no proposal and closes no step. A proposal also closes when the Business Key or the Agent Permit that signed it is no longer valid (Part 1 clause 8.2, Part 2 OBT-PMT-8.4-01). The late codes are `answered_closed`, `answered_expired`, `step_expired`, `deal_declined` and `answered_signer_cancelled`; an order refused with `standing_not_in_force` is not one of them. A step refused only because it came late (the late codes) arrived: the receiver keeps it with the time it arrived (7-04), and that arrival closes what an arrival closes (8.2-02). It is not taken: it gets no got note. |
| OBT-TRM-8.2-03 | Whether a proposal was still open when an answer reached its signer shall be decided by two receive times, each in its receiver's record (7-04): when the signer got the answer, and when the other side got the signer's later step, if there is one. A third party shall rely on either only as 7-07 says. A send time or an `iat` decides nothing (8.2-01). Version 1 (draft): In a version 1 deal an `iat` orders the steps of one business (8.2-02). Receive times still decide whether a proposal was open, and the sender reads the other side's from its got note (7-13). A step refused as late has no receive time and no got note: its arrival time (7-04) closes what an arrival closes (8.2-02), and its sender learns that it came late from the late code of the refusal. |
| OBT-TRM-8.2-04 | A standing step is open to any number of orders until its `until`. Its status may end it sooner for the orders received after (clause 10). A later standing step of the same seller does not close it. |

### 8.3 The agreement

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.3-01 | An agreement is one of two steps, each valid under clause 9. (a) An `accept` that names, by `answers`, a `quote`, `offer` or `order` of the other business in the same deal, and reaches that step's signer while that step is open (8.2-02, 8.2-03). (b) An `order` that answers a standing step of the other business, that the seller receives before the standing step's `until`, while its status allows (10-05) and before the order's own `until`, and that carries what 5.5-05 asks: the seller signed first, and the order takes its offer. Version 1 (draft): An `order` over a standing step that its seller got at or after the standing step's `until` is refused with the late code `answered_expired` (9-06): the seller keeps it as late, and its arrival closes what an arrival closes (8.2-02). It is no agreement, it is not open in the seller's record, and no `accept` of it is made. It stays in the buyer's record as its proposal until its own `until`, or until the buyer holds the seller's refusal note for it with a `final` code (7-19). A buyer that still wants the deal sends an order over a standing step in force, or an `offer`. |
| OBT-TRM-8.3-02 | The agreed terms are the `terms` and the plain members of the step the `accept` names, or of the `order`. An `accept` carries no terms of its own. |
| OBT-TRM-8.3-03 | A deal shall have at most one agreement: the first one, as the business that receives it records it. No later step of the same deal makes a second one. |
| OBT-TRM-8.3-04 | Of two accepts that cross, each accepting a step of the other side, the one its receiver got first makes the agreement when the step it names was still open then (8.2-02). The other names a step that closed when the first accept reached its receiver. When both were got at the same recorded time, neither makes one, and the two sides start again with a new step. Version 1 (draft): A `decline` and an `accept` of one deal got at the same recorded time make no agreement, as two accepts do not. |
| OBT-TRM-8.3-05 | A `decline` ends the deal: once its receiver got it, no step of the deal makes an agreement. It may answer any step of the other side in the deal that 5.2 lets it answer, open or closed. A decline received after the agreement changes nothing. |
| OBT-TRM-8.3-06 | In a session, a payment for units past its `cap` (the units paid for, times `unit_price`, above `cap`: both before VAT, 5.5-01), or for units used after the order's `until`, is outside the agreement. A payment shall be counted by the units it pays, not by when it moves: in `after`, a taking after `until` for units used before it is within the agreement (12-09). The seller shall take no such payment, and the buyer's software shall send none (Part 2). |
| OBT-TRM-8.3-07 | The buyer's software shall send, or lock, a token payment of a deal only to the `pay_to` of the agreed terms (8.3-02), for the `asset` of that entry, and only after an agreement it checked (clause 9): its own order over a standing step, with that standing step; the seller's `accept` of its own step; or its own `accept` of the seller's quote or offer, sent while that step was open by its own record (8.2-02), the risk that the accept came late being the buyer's (in a version 1 deal, 8.3-09 asks for the agreement as made). A payment that a rail sends in part to another receiver (a split of the price) is not a payment to `pay_to`. In either version, the buyer's software pays a `token` entry only when its own record of the deal holds a step of the seller signed with the holder key of the seller's Business Key, with no `permit`, that carries the same `asset` and the same `pay_to`, as 8.3-09 says which steps count: an outside agent may quote and accept for the seller, and only the holder key names where money goes. [SEC] A `bank_transfer` names no account in a step (the account of a sole trader is personal data). The buyer's software sends a bank transfer only to the payee account (EN 16931 BT-84) of an invoice of the deal's seller (the receipt's seller is the business that the seller's Business Key shows, matched by an identifier both carry as 8.7-06 says: an equal VAT number alone does not match them when a `tax_id`, `euid` or `lei` that both show differs) whose receipt it checked (Part 3 clause 8.2). The buyer's software reads that account only from the very document whose binding to that receipt it checked and found `ok` (Part 6 clause 5.2, `binding`). A copy that the receipt does not bind, or a receipt checked with no document, names no account the buyer pays [SEC]. So a prepayment invoice with its receipt comes first where the money comes before the units (12-04). Before it sends a transfer to an account that no step names (8.3-10), the buyer's software has a person of the buyer's business approve it when the receipt names `made_by` (an application, not a person, made the document: Part 3 OBT-RCP-5.4-06), or when the buyer's record holds no earlier transfer of the buyer to that account for that seller. A changed account is the usual fraud (clause 13). [SEC] Version 1 (draft): In a version 1 deal, a transfer may also go to an account that a `bank_transfer` entry of the agreed terms names by its digest, where a step of the seller's holder key carries that entry (8.3-10), wherever the buyer's software read the account and with no invoice first, once the record shows the agreement as made (8.3-09); it needs no person's approval for that account. A `card` or `direct_debit` payment goes where the payment service sends it, which no step states (clause 13). |
| OBT-TRM-8.3-08 | The seller's software shall accept a step, or take an order, that names a `pay_to` only when that account is one the seller takes money on: a `pay_to` that the buyer wrote in an `offer` or an `order` becomes the agreed account once the seller accepts it (8.3-02). [SEC] |
| OBT-TRM-8.3-09 | Version 1 (draft): In a version 1 deal, before it sends a bank transfer to the payee account of an invoice (8.3-07), the buyer's software holds the invoice to these, in this order: it holds the invoice's checked receipt (Part 3 clause 8.2) and the seller's checked Business Key (Part 1 clause 8.2); that key is the deal's seller's: its digest, or another Business Key that the buyer's record names as the same business (8.7-06), so a seller that renewed its key is still the seller; the document asks for money (its type is 380, 383 or 386); it names an agreement (8.6-01), in its receipt's `document.deal_steps` or in the contract reference (BT-12) or purchase order reference (BT-13) the buyer's software read in the document the receipt binds; when the receipt has `deal_steps`, a step digest read in BT-12 or BT-13 is in it (Part 3 OBT-RCP-5.3-22); one agreement it names is this deal's; the receipt shows the seller's tax identifier, and the key shows a `tax_id` or a `vat_id`; the receipt's identifier matches the key, compared by value (NOTE 2); when the receipt shows the buyer's tax identifier, it matches the buyer's own Business Key, or another key its record names as the same business (8.7-06), compared by value as NOTE 2 says, so an invoice to a sister company or to another VAT number of the buyer is not paid as this deal's; a receipt that says the document shows the buyer's VAT number (`buyer.vat_id_on_document`) and hides the buyer's tax identifier does not match; and when the agreed terms carry a `currency`, the invoice is in it; and it read the invoice's fields from the document whose binding passed, and holds the account to 8.3-07 (a person's approval) or 8.3-10 (an account digest). No rule holds the invoice's amount. A final invoice after a prepayment invoice states the rest or the whole (Part 3 OBT-RCP-5.5-03), so the buyer's software holds what it pays in all to its own limit (Part 2 clause 11). Before it sends, or locks, a token payment, the buyer's software pays a `token` entry of the agreed terms only when its own record of the deal holds a step of the seller with no `permit` (signed with the holder key of the seller's Business Key, 9-03) that carries the same `asset` and the same `pay_to`: the standing step the deal is over, or any step of the seller in the deal, one that came late included. A standing step of the seller that the deal is not over does not count, and an `accept` carries no terms (8.3-02). So an outside agent can quote and accept for the seller, and only the holder key names where money goes, as 8.8-06 has it for a part note. In a version 1 deal, the buyer's software sends, or locks, a token payment only when its record of the deal shows the agreement as made: by the seller's got note for its own `accept` or `order` (7-11, 7-12), whose receive time it holds to the answered step as 9-07 says, the key of that step included; or by the seller's `deliver` over that step (9-07). Its own accept or order that the seller has not said it got is not enough, and a record that holds a decline does not show the agreement as made until one of these does (8.3-05). The late accept's risk of 8.3-07 is the buyer's in version 0 only. Neither check refuses a step. |
| OBT-TRM-8.3-10 | Version 1 (draft): A `bank_transfer` entry (5.3-20) may name a bank account the seller takes the price on by its digest, never by the account itself (clause 14): `account_salt`, 16 bytes from a cryptographically secure random source in base64url (22 characters), drawn anew for each entry; and `account_digest`, the text `sha256:` and the base64url (43 characters) of the SHA-256 of the ASCII bytes of `account_salt`, a `.`, and the account's IBAN in its electronic form (ASCII upper-case letters and digits, no spaces; its check digits from 02 to 98) [i.11]. No two entries of one step share a salt. An entry with an account digest counts only where a step of the seller signed with the holder key of its Business Key, with no `permit`, carries the same entry, as 8.3-09 says which steps count for a `token` entry. So an outside agent, and an application that issues invoices for the seller, never name where a bank transfer goes. The buyer's software computes the digest of the account it read, with the entry's salt, and compares it with `account_digest`. **[open: design]** An account with no IBAN. [SEC] |

NOTE (version 1, draft): A business that answered a step with its own proposal, and then accepts that same step, makes
the agreement only when the other side got the accept before it got that proposal (8.2-02). The order in which the other
side got the two decides. The sender knows that order when it holds the other side's got notes.

NOTE 2 (how OBT-TRM-8.3-07 is read, in both versions): The identifiers are compared by value. A receipt shows one
identifier of the seller, `seller.tax_id` (Part 3 OBT-RCP-5.4-05), which may hold a tax number or a VAT number. It
matches when its value equals the key's `tax_id` or its `vat_id`. A version 0 receipt shows no `euid` and no `lei` of
its seller (Part 3 Annex A.1): they are not compared.

NOTE 3 (version 1, draft): Compared by value, the invoice of another member of the seller's VAT group that shows only
the group's VAT number matches a key that shows that VAT number. The members of a VAT group share one VAT number
(8.7-06).

The codes of the checks of 8.3-09 and 8.3-10 (version 1, draft):

| Check | Codes |
| --- | --- |
| A bank transfer (`matchInvoice`) | `no_receipt`, `not_bound`, `no_key`, `key_of_another`, `nothing_to_pay`, `names_no_agreement`, `names_differ`, `names_another`, `seller_id_hidden`, `key_id_hidden`, `invoice_not_of_seller`, `invoice_not_to_buyer`, `wrong_currency` |
| A bank account (`bankPayTo`) | `not_the_buyer`, `no_agreement`, `no_account_entry`, `account_not_by_holder`, `account_differs` |
| A token payment (`tokenPayTo`) | `not_the_buyer`, `no_agreement`, `no_token_entry`, `pay_to_not_by_holder` |

Version 1 (draft): An invoice or an entry that passes is `ok`. `tokenPayTo` also names the entries it may pay, each with
the step of the holder key that carries it, and the entries that no such step carries (`notByHolder`): the buyer's
software pays none of those. `tokenPayTo` answers `ok` only for an agreement that the record shows as made. It holds
the accounts first: agreed terms with no `token` entry are `no_token_entry`, and terms none of whose accounts the holder
key signed are `pay_to_not_by_holder`, whether the agreement is made or not. Then an agreement that is not made is
`no_agreement`.

Version 1 (draft): `matchInvoice` takes the agreed step's terms by their members, as the text names them (Part 0 clause
9.1: terms that hold `obt` are the caller's error). It also takes whether the caller read the invoice from the document
whose binding passed (`not_bound` when not), and whether the buyer's record holds an earlier transfer to the account
for that seller. An invoice that passes names what a person approves first (8.3-07): `made_by` when the receipt names
it, `new_account` for a first transfer; none when `bankPayTo` passed for that account. `bankPayTo` takes the record of
the deal and the account the buyer's software read. It holds the accounts first, as `tokenPayTo` does: agreed terms
with no `bank_transfer` entry that carries an account digest are `no_account_entry`; entries no step of the holder key
carries are `account_not_by_holder`; an account whose digest is none of them is `account_differs`. Then an agreement
that is not made is `no_agreement`.

NOTE 4 (version 1, draft): Where the payer's payment service provider verifies the payee (Regulation (EU) No 260/2012
Art. 5c(1) [i.10]), it compares the payee's name, or another identifier such as a tax number, an EUID or an LEI, with
the account before the payer authorises the transfer. It shows whose account it is, not that the seller named it for
this deal: it adds to 8.3-07 and 8.3-10, and replaces neither.

### 8.4 More time

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.4-01 | A business that wants more time on an open `quote`, `offer` or `order` of the other side may send a `request` that answers it, with the `until` it asks for, later than that step's `until`. The request shall carry no terms and no reason. A reason would show the business's mandate. [PRIV] |
| OBT-TRM-8.4-02 | A request for more time closes nothing: the step it names stays open until its own `until` (8.2-02). |
| OBT-TRM-8.4-03 | A signer that gives more time shall answer the request with a new step of the same kind as the step it names, with the same members except `answers` (the request), `until` (a time of its choice, later than that of the step it names), `iat` and `permit`. The new step closes the step it names (8.2-02). |
| OBT-TRM-8.4-04 | A step that answers a request for more time and changes any other member is a new proposal like any other. A signer that gives no more time may send nothing: the step closes at its `until`. |

### 8.5 Plain members and the terms document

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.5-01 | The plain members are agreed terms. Where a step's terms document states another value for one of them, the plain member is the agreed term: its signer signed both, and no checker reads a clause (4-01). A receiver that sees such a conflict should not accept the step or order over it. |
| OBT-TRM-8.5-02 | Money paid in another unit than the step's `currency` (a token, another currency) counts at the rate and the time the terms name, rounded to the minor unit of the currency (ISO 4217). A token worth one unit of that currency by law needs no rate. |
| OBT-TRM-8.5-03 | `governing_law` records only what the two sides stated. The present document does not say what law applies where the steps say nothing. |

### 8.6 What an invoice names

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.6-01 | An invoice of a deal with an agreement shall name the agreement by the step digest of the step that made it (the `accept`, or the `order` over a standing step). That digest names the deal, the agreed step and its terms. The invoice's receipt shall name it in `document.deal_steps` (Part 3 OBT-RCP-5.3-22). An EN 16931 invoice shall also name it in its contract reference (BT-12), or, when BT-12 holds another reference, in its purchase order reference (BT-13), where the rules the invoice follows let a step digest fit: in UBL `cac:ContractDocumentReference/cbc:ID` and `cac:OrderReference/cbc:ID`; in CII `ram:ContractReferencedDocument/ram:IssuerAssignedID` and `ram:BuyerOrderReferencedDocument/ram:IssuerAssignedID` in `ram:ApplicableHeaderTradeAgreement` [13]; in GOBL the `code` of an entry of `ordering.contracts` or `ordering.purchases` [i.8]. A step digest has 50 characters. CIUS-PT allows 20 in BT-12 and BT-13 and asks BT-12 for the buyer's own contract [i.9]. Such an invoice, a PDF and a GOBL invoice without these entries name the agreement in their receipt alone. One invoice may name several agreements (a summary invoice, Directive Art. 223 [12]): BT-12 and BT-13 hold one each, `deal_steps` every one. |
| OBT-TRM-8.6-02 | Each invoice of the deal (a deposit, a milestone, the last one) shall name the agreement, and each shall get its receipt (Part 3). A credit or debit note shall name the document it corrects (Part 3 `preceding`). |
| OBT-TRM-8.6-03 | Version 0 does not check that an invoice agrees with the agreement: the receipt seals the invoice, and the invoice names the agreement. Clause 12 says what a session's invoice agrees with: its statement (12-05). |
| OBT-TRM-8.6-04 | An invoice of units used shall name, beside the agreement, each statement it bills (12-10), by its step digest, in its receipt's `deal_steps`. |

### 8.7 Delivery

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.7-01 | After the agreement, the seller may sign one `deliver`: it states that the seller delivered what the agreement names. It shall answer the step that made the agreement (8.3-01), whoever signed that step; its `from` shall be the seller and its `to` the buyer. A deal that is no session shall hold at most one `deliver`; a receiver shall refuse a second. Version 1 (draft): except the parts of a delivery in parts (8.7-07). A session's `deliver`s are its statements, one for each period (12-10). |
| OBT-TRM-8.7-02 | The buyer may answer the `deliver` with one `confirm`: it states that the buyer received what the `deliver` states. It states receipt only: nothing of quality, and it waives no right the law of the sale gives. Each `deliver` shall have at most one `confirm`. |
| OBT-TRM-8.7-03 | When the agreed terms carry `deliver_by` (8.3-02), the delivery was in time when the buyer got the `deliver` at or before `deliver_by`, as the buyer's record holds it (8.2-01, 7-04). The `deliver`'s `iat` decides nothing. |
| OBT-TRM-8.7-04 | A session's (5.5-06) `deliver` shall be its statement of one period (12-10): the units used in the period, their price and the total so far. |
| OBT-TRM-8.7-05 | A `deliver` and a `confirm` propose nothing: they open and close no step (8.2-02), and a `decline` does not answer them. A buyer who disputes a delivery does so outside the steps in version 0. |
| OBT-TRM-8.7-06 | In a `deliver` and a `confirm`, the seller and the buyer are the businesses. Such a step may be from, or to, another Business Key of the same business, which the receiver checked under Part 1 and matched as that business by an identifier both keys carry (Part 1 clause 4.4, OBT-KEY-4-09); a `vat_id` of one key equal to a `vat_id` or a `tax_id` of the other joins them only when no `tax_id`, `euid` or `lei` that both show differs, since the members of a VAT group share one VAT number (9-13 rule 7). The receiver's record names the keys it matched as one group: no key is one business with another, the receiver's own keys included, unless the record names them so. So a statement or a confirm signed after a key was renewed still holds. Every other kind compares key digests. |
| OBT-TRM-8.7-07 | Version 1 (draft): In a version 1 deal whose agreed terms carry `quantity` (a purchase by quantity, C4), the seller may deliver in parts: it signs one `deliver` for each part, each with `quantity`, the units of the agreed `unit` that this step states it delivered. Their quantities together shall be at most the agreed `quantity`: a receiver shall refuse a `deliver` that takes them over it (`delivered_over`), and a `deliver` after they reach it (`second_deliver`). A `deliver` with no `quantity` states that the seller delivered what the agreement names, or the rest of it, and is the last one: a receiver shall refuse a `deliver` after it (`second_deliver`). A receiver shall refuse a `deliver` with `quantity` in a deal whose agreed terms carry none (`quantity_not_agreed`). Each `deliver` has its own `confirm` (8.7-02). A return of goods is no step: a credit note states it (Part 3 OBT-RCP-5.3-14). Two parts with the same members and the same `iat` are one step (one step digest): the seller shall sign each part with its own `iat`. |
| OBT-TRM-8.7-08 | Version 1 (draft): A `deliver` that is no statement may carry `document`: the digest of one file of the dispatch or transport of what it states, as the seller holds it, such as a signed CMR note, a bill of lading, an air waybill or the carrier's invoice (Implementing Regulation (EU) No 282/2011, Art. 45a(3)(a)) [i.12]. The step names the file and does not carry it: the file stays with the two businesses, and the seller shows it to whom it chooses. A reader shall hold a file to the step by its digest. The step shows that the seller named this file for this delivery, not that the transport took place. |

NOTE (version 1, draft): A `confirm` states receipt only. It is not the acquirer's written statement of Implementing
Regulation (EU) No 282/2011, Art. 45a(1)(b)(i) [i.12]: it states no date and place of arrival and no person who
accepted the goods. A receipt's `proof_of_transport_pending` (Part 3 OBT-RCP-5.5-28) is the issuer's word at issue. A
`deliver` with `document`, and its `confirm`, are evidence the seller holds, and the receipt does not change when the
seller gets them. **[open: design]** A `confirm` that carries the members of that statement.

### 8.8 The parts of a delivery

A seller whose delivery holds work that other businesses made for it (its subcontractors) may name them in its
`deliver`, each by a part note that the subcontractor signed. The pointer goes down only: no step and no part note names
a deal, a delivery or a buyer above the seller. So no business can claim to be part of a deal (only the seller's signed
`parts` names a part). A part note shows nothing of the deal between the subcontractor and the seller: no `deal`
identifier, no agreement and no price.

#### 8.8.1 What a `deliver` names

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.8-01 | A `deliver` that is no statement may carry `parts` (5.3-35). By it the seller states that each business whose part note an entry names made a part of what the `deliver` states. It states nothing more: not what each one made, that the list is whole, that a part is in the delivered work, or that the subcontractor was paid. A `confirm` that answers such a `deliver` confirms nothing of a part. |
| OBT-TRM-8.8-02 | The buyer shall show a `deliver` with `parts`, its part notes and the key presentations they name only to a third party that checks the deal for it (an auditor, a financier, a court: 4.1). A subcontractor that is shown such a `deliver` finds its own part digest there, and so learns who the seller delivered to. [PRIV] |
| OBT-TRM-8.8-03 | A part digest shall be `obt-part:sha256:` and the base64url, 43 characters with no padding, of the SHA-256 over the ASCII of the part note's signing input (BASE64URL(header), `.`, BASE64URL(payload)), as 6.2-01 has it for a step. The second form of a signature gives no second part digest. |
| OBT-TRM-8.8-04 | A checker of a step shall read `parts` for its form only (9-02): a step's code, its `complete` and its `notChecked` (9-12) read no part note. A business shall rely on a part only when the check of 9-13 gave that part the code `ok`. |

#### 8.8.2 The part note, the parts file and keeping

**Future:** a working minimum, to be completed with discussion groups.

The rows of 8.8.2 and the check of a part (clause 9.1) may change in a later version under a new `typ`, with no change
of a step.

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.8-05 | A part note shall be a JWS in compact form (RFC 7515), as a step is (6.1-01). Its header shall be a JSON object with exactly two members, `alg` `ES256` and `typ` `obt-part+jwt`, in either order. Its payload shall be I-JSON with exactly two members, `exp` and `obt` (Part 0 clause 9.1), and `obt` shall hold exactly the other members of the table below. Served by itself, its media type shall be `application/obt-part+jwt` (**[open: waits]**: its registration, as 6.1-05 says for a step's). It is not a step: it has no `kind`, starts no deal, answers no step, proposes nothing and has no field form. |
| OBT-TRM-8.8-06 | A part note shall be signed with the holder key of the Business Key that its `from` names, and with no other key: letting a third business see who it is stays the business's own act. So a part note carries no permit, an outside agent cannot give one, and its check fetches nothing at an address the subcontractor chose. [SEC] |
| OBT-TRM-8.8-07 | The subcontractor's software shall sign a part note only after a person approved it (Part 2 clause 11), and only when `to` is a key digest of a Business Key of the buyer of the `deliver` that `for` is made over: so a business above the seller cannot get a note that names it in the seller's place. It shall choose `exp` not after the `exp` of its own Business Key, and never at a fixed span after the signing, which would tell the day of signing. The end of a month, or the last day of its key, tells nothing of that day. It should choose the nearest such day that covers its work: until `exp`, the seller can name the note in any of its deliveries (8.8-10). A signed note cannot be taken back: it has no status, and `exp` is its bound. A new note has a new part digest, so it helps only before the seller signs its `deliver` (8.7-01). It shall draw the salt of `for` and give it to the seller with the note. A subcontractor whose deal with the seller has no deal steps has no `deliver` for `for`, and gives no note in version 0. |
| OBT-TRM-8.8-08 | The seller shall give its buyer, with a `deliver` that carries `parts`, one parts file: I-JSON with exactly the member `parts`, a list of 1 to 32 entries, each with exactly `note` (a part note in its compact form) and `key` (the presentation of the subcontractor's Business Key whose digest is the note's `shown`). A note finds its entry of `parts` by its part digest. A note that no entry names shall not be read. A parts file that does not validate (Annex E.1), or that holds one part digest twice, shall not be read. It shall travel in the call that carries the `deliver`, never among its steps. A call shall carry at most one `deliver` with `parts` (Part 4 OBT-PRS-5.1-05, 5.2-04, 5.3-05; over HTTP the parts file is the request's content, so that `deliver` travels in a request of its own). Beside a file, as a sidecar (6.5, Annex B), the parts file shall be `<file>.obt-parts.json` next to the step's `<file>.obt.jws`. Carried as a JSON value in an MCP or A2A call, it shall be I-JSON as the whole request is (Part 4 OBT-PRS-6-01). Its media type shall be `application/obt-parts+json` (**[open: waits]**: its registration, as 6.1-05 says for a step's). A part that fails, or a note that arrives after its `exp`, shall never be mended: the `deliver` holds its `parts` for good. |
| OBT-TRM-8.8-09 | The seller and the subcontractor shall keep the part note and the salt of its `for`; the buyer shall keep the parts file, and each part's code with its moment (9-13), as 7-04 says for a step. A third party shall rely on that moment only with the time stamp of 7-07, taken over the SHA-256 of the parts file's JCS form (RFC 8785), whichever binding carried it. The receiver shall keep the parts file in that form. |
| OBT-TRM-8.8-10 | **[open: design]** A part note binds the subcontractor's own delivery to the seller (`for`), not a delivery of the seller: the seller can name one note in each of its deliveries, to any buyer, until the note's `exp` (clause 13). A later version may bind a note to one deal of the seller by a member that holds the SHA-256 of a salt and that deal's `deal` value, which the seller gives the subcontractor before it signs, with the salt in the parts file's entry: the subcontractor learns nothing of the deal, and a checker holds the value against the `deliver`. Its cost: an approved note for each deal of the seller (8.8-07). |

The members of a part note:

| Member | Presence | Form |
| --- | --- | --- |
| `from` | M | The key digest (Part 1 OBT-KEY-6.4-01) of the subcontractor's Business Key. |
| `to` | M | The key digest of the seller's Business Key: the business the subcontractor delivered to. Not equal to `from`. |
| `exp` | M | A NumericDate that is a multiple of 86400 (the start of a UTC day): the note has ended from 00:00 UTC of that day. It is the only time a part note tells. |
| `shown` | M | `sha256:` and the base64url, 43 characters, of the SHA-256 over the ASCII of one presentation of the subcontractor's Business Key in the form of RFC 9901 with no key binding (the issuer-signed JWT, then each disclosure, each followed by `~`): the facts of itself that the subcontractor lets the seller pass on. |
| `for` | M | `sha256:` and the base64url, 43 characters, of the SHA-256 over the ASCII of a salt (22 base64url characters that encode 128 bits from a cryptographically secure random source, drawn for this one note), a full stop, and the step digest of the subcontractor's `deliver` to the seller. No checker opens it. Either of the two may open it in a dispute, to show which delivery the note was for. Whoever is shown the opening sees that `deliver`, with its deal value and the digest of its agreement. |

### 8.9 What follows an agreement (version 1, draft)

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.9-01 | Version 1 (draft): A step that starts a version 1 deal may carry `follows`: the step digest of the step that made an earlier agreement that the new deal changes, renews or takes over: a new price, a new period, or the same supply from a business that took over the activity of the earlier one. The new deal is a deal of its own, with its own terms (6.1-08: a new quote is a new deal). `follows` names the link, and nothing more. |
| OBT-TRM-8.9-02 | Version 1 (draft): `follows` ends nothing and changes nothing of the earlier agreement. What stays of it is for its terms and the law of the deal (4-05). A business that wants the earlier agreement to end when the new one is made says so in the terms document of the new deal (8.5). |
| OBT-TRM-8.9-03 | Version 1 (draft): The earlier agreement may be one of another business: the one whose activity the sender took over (a sole trader that became a company). The receiver's `accept`, or its own step that makes the agreement, is its consent to deal with the new business. It does not move the earlier agreement to that business, which is for the law of the deal (4-05). |
| OBT-TRM-8.9-04 | Version 1 (draft): A checker shall not refuse a step for its `follows`. It shall say whether its record holds the agreement that `follows` names with the receiver as a party (`followsHeld`: `true` or `false`). A reader shall show the link only when it is held. [SEC] |

NOTE (version 1, draft): Ending an agreement early, cancelling an order and a notice of termination are not steps
(clause 13). A business says them under the terms and the law of the deal.

## 9 Checking a step

A receiver, and any checker that holds a step, shall take the steps 9-01 to 9-12, and shall rely on the step only when
all pass. A step that could not be made, such as a status list that could not be read, has not passed, as in Part 3
clause 8.2. The parts of a `deliver` (9.1) have codes of their own and never change the step's.

| Id | Requirement |
| --- | --- |
| OBT-TRM-9-01 | Parse the compact form (6.1-01). The header and the payload shall be I-JSON (5.1-01), and the header shall be as 6.1-02 says. Version 1 (draft): A header with the `typ` `obt-step-1+jwt` is the header of a version 1 step (6.1-06), and the rest of the check is the check of version 1 (6.1-07). A header with any other `typ` than the two shall be refused here (`bad_header`), and no member of the step shall be read. |
| OBT-TRM-9-02 | The payload validates against Annex E.1 in its two levels (Part 0 clause 9.1: a step in another form is not in its form). Its members meet the rules of clause 5 (5.1, 5.2, 5.4, 5.5) that the step shows alone (those that need the step it answers are 9-06's), and 11-01. They also meet the rules of 12-10 and 12-11 that a statement shows alone (a period that is not empty, an `amount` that is `quantity` times `unit_price`, a `total` not below `amount`, a `period_end` not after its `iat`). It reads `parts` for its form only (8.8-04). |
| OBT-TRM-9-03 | With no `permit`: the checker holds the Business Key whose key digest is `from`; that key was valid when the step was received, by a check that made every step of Part 1 clause 8.2 but the key binding. Beside a deal step, a KB-JWT that the key carries is read for its form only, and OBT-KEY-8-04 is not applied to it: the step is signed with the key's own holder key, which already binds it (Part 6 OBT-CHK-5.3-02). A checker that holds no such key refuses the step (`no_key`). The signature verifies with the key's `cnf` key. The step's `until`, when it has one, is not after that key's `exp` (7-08); a checker that does not hold that `exp` has not checked the step. A later checker that cannot repeat the status check for that time relies on the receiver's record of it. |
| OBT-TRM-9-04 | With a `permit`: the checker holds the permit whose permit digest is `permit`; it was valid when the step was received (Part 2 OBT-PMT-8.4-01), by a check that made every step of Part 2 clause 8.3 but the key binding (OBT-PMT-8.3-06), since the step is signed with the permit's own `cnf` key, and the act (OBT-PMT-8.3-04), which this row reads. A checker that holds no such permit refuses the step (`no_permit`); its `sub_id` is `from`; its `acts` hold the step's kind; the signature verifies with its `cnf` key; the step's `until`, when it has one, is not after its `adm_exp`; a checker that does not hold that `adm_exp` has not checked the step. A later checker that cannot repeat the status check for that time relies on the receiver's record of it: the permit's status list token that the receiver read and kept with the step (Part 2 OBT-PMT-8.4-01). |
| OBT-TRM-9-05 | A receiver shall check that `to` is the key digest of a Business Key of its own business. A standing step has no `to`. |
| OBT-TRM-9-06 | The checker holds the step `answers` names. Its kind may be answered by this one (5.2-02), the roles hold (5.2-03), and 8.1-01 (for an `order` or `offer` over a standing step, 8.1-02) and 8.1-03 hold. Unless this step is a `decline`, a `deliver` or a `confirm` (8.3-05, 8.7), this step was received before that step's `until`, when it has one; for a `deliver`, 8.7-01 holds in place of 8.1-01. Every step, a first step too, was received before its own `until`, when it has one (5.3-23): a step got at that time or later is closed, so a late order makes no agreement and a late proposal proposes nothing. A third party reads the receiver's time (9-03). 5.5-05 and C4 hold for an `order`. For a `deliver` and a `confirm`, the roles and the parties compare businesses, as 8.7-06 says. For an `order` over a standing step: it carries no `deliver_by` (5.4 C8), and a session order names in `settles` one of the standing step's (5.5-08). The checker reads the answered step as it holds it: it checked that step's signature when it got it, and does not check it again. It holds that step to 9-01 and 9-02 again (its compact form, its header and its form). It does the same with the steps a record holds: the agreed terms, the last statement and the step that the receiver's own order answers, for 9-07; the sealed step, for 9-10. When one fails them, the reference checker answers `answered_unreadable` under 9-06 for the answered step, `no_record` under 9-07 for the first three, and `not_in_round` under 9-10 for the sealed step. Version 1 (draft): Before the checker reads the step that `answers` names, a version 1 step's `iat` is not later than the time it was received by more than 300 seconds (`iat_in_future`). This holds for a first step and a standing step too: the reader of a standing step takes the time it read the step as its receive time. A step with an old `iat` passes (8.2-01). The step has the `typ` of the step it answers (6.1-08, `version_mixed`). The checker reads this after it found that the step it holds is the one `answers` names (`answered_mismatch`). The checker reads the step it answers by the form of that step's own version, and the steps a record holds by the form of the version of this step. A held step of another version fails 9-01 and 9-02 as this row says. An `order` over a standing step has its `until`, when it has one, not after the standing step's `until` (`until_after_standing`). The checker reads this after `order_not_as_standing`. |
| OBT-TRM-9-07 | When the answered step is the receiver's own proposal (a `quote`, `offer` or `order`) and this step is not a `decline`, a `deliver` or a `confirm` (8.7-05), it was open when this step was received (8.2-02, 8.2-03). A step over the receiver's own `request`, or over its own sealed call, asks nothing here (9-06 holds the `until`, 9-10 the round). For an order over its own standing step that names a status entry, a list of its own that shows the entry 0x00 was in force when the order was received (10-05). For a `deliver`: the step it names made the deal's agreement. When that step is the receiver's own `accept`, the `deliver` is the seller's statement that it made the agreement. When that step is the receiver's own `order`, the receiver holds the standing step that order answers (8.3-01 b), and the `deliver` is the seller's statement that the order reached it in time. In both, the agreement's time is when the receiver sent that step. Otherwise, the receiver's record holds that that step made the agreement (8.3-03), and when the receiver got it. In a deal that is no session, the deal holds no other `deliver` (8.7-01), except, in a version 1 deal, the parts of 8.7-07 up to the agreed quantity (the record gives what the parts it holds state together, `delivered`). In a session, this step is a statement (5.4 C9) that holds 12-10, with the agreed terms read from the step that holds them (8.3-02), and the agreement's time (as above) and the last statement the receiver holds read from its record. Whether a deal is a session is read from the agreed terms: an order with a `cap`. For a `confirm`: the `deliver` it answers holds no other `confirm` (8.7-02). For a session order with a `rail_ref`: the receiver holds no other deal with that `rail_ref` (12-13). For a step that starts a deal (a first step, or an `order` or `offer` over a standing step): the receiver does not already hold its `deal` (8.1-04). A receiver that lacks a fact of its record that this row needs has not checked the step. A third party relies on the receiver's record of it (9-03). Version 1 (draft): Two more facts of the receiver's record. (1) For a step that answers a step of the deal other than a standing step: no `decline` that the receiver got ended the deal (8.3-05, `deal_declined`). The checker reads this after `deal_reused`. A decline that the receiver got after the agreement ended nothing (8.3-05), and gives no `deal_declined`. (2) Where this row reads that the receiver's own proposal was open, and for a step over the receiver's own standing step: the Business Key or the Agent Permit that signed the step answered was valid when this step was received, as 9-03 and 9-04 say for a step's own signer (`answered_signer_cancelled`). The checker reads this after `answered_closed`, or after `standing_not_in_force`. A receiver that does not say a fact gets `no_record`. A third party relies on the receiver's record (9-03). An agreement that rests on fact (2) is undecided until the record holds that fact: a check that could not be made has not passed. Version 1 (draft): (3) The step answered was not refused for good by this step's own signer: a step that answers a step its signer refused with a `final` refusal note that the receiver's record holds (7-19) is refused with `answered_refused`. So a seller does not deliver over an `accept` it refused, nor a buyer confirm a `deliver` it refused. |
| OBT-TRM-9-08 | When the checker holds the terms document: its digest shall be `terms.digest`. When the step names `obt-text-1`: the file shall be its own clean form, byte for byte (Annex C); a step whose file is not, or whose file the cleaner refuses, shall be refused. |
| OBT-TRM-9-09 | Before it signs an order over a standing step with a `status`, the buyer's software shall read the whole status list and order only over a step in force (10-06). |
| OBT-TRM-9-10 | In a sealed round, 11-03 and 11-04 hold. A `salt` appears only in a step that opens a sealed step (5.4 C7). Version 1 (draft): A deal holds one `sealed` step. For a version 1 `sealed` step received before the close, the checker says whether the deal already holds a sealed step: when it does, the step is refused (`second_sealed`). A checker that does not say, the receiver or a third party, gets `no_record`. A version 1 `quote` or `offer` that carries a `salt`, whose step digest is the `seal` of the sealed step that counts, and that was received before `sealed_until`, is refused with `opened_early`. The same step passes when it comes again at or after the close and before the end of the round (11-04). Every other step that is not in the round is `not_in_round`. |
| OBT-TRM-9-11 | No step of the check reads a clause, or holds an amount to any limit: that is each business's own mandate (Part 2). The members of a request for more time and of its answer (8.4-01, 8.4-03) are the receiver's to read: no row of this clause checks them. Before it accepts or orders, the business's software compares the plain members with the terms document (8.5-01). |
| OBT-TRM-9-12 | The reference checker names the first row of this clause that did not pass with one code of the table below; another checker may use its own words. When the step passes, its result also says whether it made every row that applies (`complete`) and names the rows it did not make: 9-05, 5.2-03 and 9-07 for a third party, which relies on the receiver's record (9-03), and 9-08 when it holds no terms document. 9-10 is never a row not made: a checker that does not hold the sealed step that counts in the round (11-03), the receiver or a third party, gets `no_record`. A receiver whose record lacks a fact that a row of 9-06 or 9-07 reads gets `no_record` too: it never skips a row. Within 9-07, for a `deliver`, the rule of the agreement comes first (a receiver without the record it reads gets `no_record`; a third party does not make it). Then, for a statement, come the rules that read signed steps only, then those that read the record, so a third party gets the first of them too. What conformance means for a checker of deal steps, and its test vectors, are in Part 6 clause 6.8 and Annex E.3. The codes of a part (9-13) are a list of their own, beside the step's code. Version 1 (draft): 9-10 stays a row that is never "not made": a checker that cannot say whether the deal holds another sealed step gets `no_record`. |

The codes of the reference checker, by row (9-12):

| Row | Codes |
| --- | --- |
| 9-01 | `not_compact`, `bad_base64url`, `not_json`, `bad_header` |
| 9-02 | `bad_payload` |
| 9-03 | `no_key`, `wrong_key`, `bad_signature`, `until_after_key` |
| 9-04 | `no_permit`, `wrong_permit`, `permit_of_another`, `act_not_permitted`, `bad_signature`, `until_after_permit` |
| 9-05 | `not_for_us` |
| 9-06 | `answered_missing`, `answered_unreadable`, `answered_mismatch`, `wrong_answer_kind`, `wrong_role`, `wrong_parties`, `wrong_deal`, `answered_expired`, `step_expired`, `bad_order_form`, `order_not_as_standing`, `deliver_by_over_standing`, `standing_takes_no_session`, `settles_not_offered`, `no_record` (the deal's seller), `iat_in_future` (version 1, draft), `version_mixed` (version 1, draft), `until_after_standing` (version 1, draft), `follows_not_first` (version 1, draft) |
| 9-07 | `no_record`, `deal_reused`, `rail_ref_reused`, `answered_closed`, `standing_not_in_force`, `not_the_agreement`, `answered_refused` (version 1, draft), `second_deliver`, `delivered_over` (version 1, draft), `quantity_not_agreed` (version 1, draft), `second_confirm`, `statement_missing`, `statement_outside_session`, `statement_not_as_agreed`, `period_before_agreement`, `period_overlap`, `period_not_ended`, `period_after_until`, `total_mismatch`, `over_cap`, `deal_declined` (version 1, draft), `answered_signer_cancelled` (version 1, draft) |
| 9-08 | `terms_mismatch`, `terms_not_clean` |
| 9-10 | `sealed_late`, `not_in_round`, `salt_outside_round`, `no_record` (the sealed step that counts), `second_sealed` (version 1, draft), `opened_early` (version 1, draft) |

Version 1 (draft): A refusal is `final` (the same step will not pass later), except these codes, which are `again` (the
same step may pass later with no change, at a later time or when the checker can say a fact it cannot say now), for a
step of either version: `no_key`, `no_permit`, `answered_missing`, `no_record`, `period_not_ended`, `iat_in_future` and
`opened_early` (the reference checker's `STEP_AGAIN`).

NOTE (version 1, draft): A version 0 step refused with `not_in_round` because it came before the close passes when it
comes again after the close (11-04). Version 0 answers do not move, so the word of `not_in_round` stays `final`.
Version 1 names that case `opened_early`, whose word is `again`.

9-09 is a duty of the buyer's software before it signs, and 9-11 a statement: neither checks a received step.

### 9.1 The parts of a `deliver`

**Future:** a working minimum, to be completed with discussion groups.

| Id | Requirement |
| --- | --- |
| OBT-TRM-9-13 | For each entry of the `parts` of a `deliver` that passed the check of a step (9-01 to 9-10), a checker shall make the rules of the table below in their order (a working minimum, as 8.8.2 is); the first that fails gives the part its code, and a part that passes them all is `ok`. A checker that holds no parts file, or one it does not read (8.8-08), gives every entry `part_not_held`. A part's code never changes the step's: a `deliver` with `parts` passes or fails as any `deliver`. The moment of rules 3 and 5 is when the checker first held both the `deliver` and the note; the receiver keeps it with each code (8.8-09). Rules 2, 3, 5 and 7 read the receiver's record (the seller's keys and the identifiers they showed it) and its moment. So a checker that is not the receiver gives a part the code the receiver kept for it, other than `part_not_held`, and makes no rule of that part itself, as 9-03 says for a step; for any other part, it makes rules 0 to 7 as the receiver does, with the receiver's moment, record and identifiers of the seller, and a checker that does not hold these facts does not check the parts (the reference checker refuses the call). `part_not_held` is the one code that can change later, when the parts file arrives: a part whose code the receiver kept, other than `part_not_held`, keeps that code, and a later check of the same `deliver` makes no rule of it again (8.8-08: a part that failed is never mended). |

The rules and codes of a part (9-13):

| Rule | The part passes when | Code when it fails |
| --- | --- | --- |
| 0 | The checker holds a note whose part digest is the entry | `part_not_held` |
| 1 | The note has the header of 8.8-05, its header and payload are I-JSON, its payload validates against its schema (Annex E.1), and its `to` is not its `from` | `part_malformed` |
| 2 | Its `to` is the `from` of this `deliver`, or a key digest that the receiver's record holds for this deal's seller (8.7-06) | `part_not_for_the_seller` |
| 3 | The moment is before the note's `exp` | `part_expired` |
| 4 | The entry's `key` has the digest `shown`; then, the key digest of that Business Key is the note's `from` | `part_key_not_as_shown`, then `part_wrong_key` |
| 5 | That Business Key passes Part 1 clause 8.2 at the moment, every step of it but the key binding, which a key in a parts file does not carry (Part 1 OBT-KEY-6.1-01); a step that could not be made has not passed | `part_key_not_valid` |
| 6 | The note's signature verifies with that key's `cnf` key | `part_bad_signature` |
| 7 | Its signer is another business than the seller: its `from` is no key digest of the seller's group (the `deliver`'s `from`, or a key the receiver's record holds for the seller), and, held against all the identifiers that any key of the seller's group showed the receiver, taken together, the note's key shows no equal `tax_id`, `euid` or `lei`. A `vat_id` of one side equal to a `vat_id` or a `tax_id` of the other fails the part only when no `tax_id`, `euid` or `lei` that both sides show differs. Two VAT numbers that differ do not count, since one business may hold a VAT number in each State where it is registered | `part_of_the_seller` |

NOTE: Rule 7, as 8.7-06, does not let a VAT number alone make two businesses one. This is because a Member State "may
regard as a single taxable person any persons established in the territory of that Member State who, while legally
independent, are closely bound to one another by financial, economic and organisational links" (Directive 2006/112/EC
Art. 11). Rule 7 reads identifiers that only rules 4 to 6 prove, so it is last. It cannot see through a key that hides
every identifier (Part 1 OBT-KEY-6.2-01): a seller with one such key of its own can name itself as a part (clause 13).
A part whose key shows no identifier is a part of a Business Key, not of a named business. A buyer that needs the name
asks for a note whose key shows one.

## 10 The status of a standing step

| Id | Requirement |
| --- | --- |
| OBT-TRM-10-01 | A standing step may name a status entry (`status`), so that its seller can end it before its `until`. No other kind shall carry one. |
| OBT-TRM-10-02 | The status list shall be a Token Status List token as Part 3 OBT-RCP-9.3-01 (with `bits` = 4) and OBT-RCP-9.3-02 (`exp` at most two hours after `iat`, `ttl` one hour) have it. It shall be signed with the holder key of the Business Key that the standing step's `from` names, with `typ` = `statuslist+jwt`, `alg` = `ES256` and no other header member. Part 3 OBT-RCP-9.3-03, 9.3-04 and clause 9.5 shall not apply: a checker shall check the list's signature with that key, which it holds to check the step (9-03). A seller should let a list of its standing steps live at most 10 minutes, with a `ttl` of at most 60 seconds, as Part 2 OBT-PMT-9-03 advises for permits and for the same costs; a `ttl` above the list's life shall be refused (Part 3 OBT-RCP-9.3-02). [SEC] |
| OBT-TRM-10-03 | The values are those of Part 3 clause 9.2: 0x00, in force; 0x01, the seller ended the offer; 0x0C, a newer standing step replaced it. A seller shall use no other value, and an entry that left 0x00 shall never return to it. A buyer shall treat any other value as "not in force". |
| OBT-TRM-10-04 | Part 3 OBT-RCP-9.4-01 and -02 shall apply: each standing step gets a fresh index, chosen at random. The list shall live at an https address its seller chooses. [PRIV] |
| OBT-TRM-10-05 | An order over a standing step whose seller names a status entry is an agreement only when, at the time the seller got it, a list of that seller that shows the entry 0x00 was in force (its `iat` passed, its `exp` not). A list in force binds its seller until its `exp`, whatever later list the seller publishes: the life of a list is the seller's risk. |
| OBT-TRM-10-06 | The buyer's software shall read the whole list, never ask about one entry, and order only over a step whose entry is 0x00 on a list whose `exp` has not passed. A list it cannot read gives no answer: it does not order. It relies on a list it keeps for at most `ttl` seconds after it read it, and never at or after its `exp` (Part 3 OBT-RCP-9.3-02). [PRIV] |
| OBT-TRM-10-07 | A seller that names no status entry is bound by each standing step until its `until`. Version 1 (draft): In a version 1 deal, the seller is bound by a standing step only while the Business Key or the Agent Permit that signed it is valid (8.2-02, 9-07). |

NOTE: A seller that changes its price before the `until` sets the old step's entry to 0x0C and publishes a new
standing step. An order names the step it took. A short `ttl` keeps short the time between a change and the orders it
stops.

## 11 Sealed offers (optional)

A business that asks several others for terms can ask for sealed ones. Each answers first with only the digest of its
coming quote or offer, and shows that step after a close. No one can change its terms after it has seen another's,
and the caller cannot show one answer to another before the close. A deal is between two businesses, so each answer is
in its own deal. The caller's round is its sealed calls with the same close.

```
caller (buyer)                                         each seller called
  request  sealed_until T1, until T2  ───────────────▶
                                                        makes and signs its quote Q, with a salt; keeps it
           ◀───────────────────────────────────────────  sealed   seal = the step digest of Q   (before T1)
           ◀───────────────────────────────────────────  quote Q  (at or after T1, before T2)
  accept   names Q  ──────────────────────────────────▶
```

| Id | Requirement |
| --- | --- |
| OBT-TRM-11-01 | A sealed call is a first `request` with `sealed_until` (the close) and `until` (the end of the round). `sealed_until` shall be before `until`. |
| OBT-TRM-11-02 | A business that takes part shall answer the call, before `sealed_until`, with a `sealed` step whose `seal` is the step digest of the `quote` (to a buyer's call) or the `offer` (to a seller's call) that will open it. That step shall answer the call, carry a `salt`, and be made and signed before the sealed step. |
| OBT-TRM-11-03 | Of the sealed steps of one deal, only the latest one that its receiver got before `sealed_until` counts. Version 1 (draft): A version 1 deal holds one `sealed` step (9-10): it is the sealed step that counts when its receiver got it before `sealed_until`. |
| OBT-TRM-11-04 | A quote or an offer opens the sealed step that counts when its step digest is that step's `seal` and its receiver got it at or after `sealed_until` and before the call's `until`. A quote or an offer that answers a sealed call and opens no sealed step of its deal is not in the round: it is closed from the start, and an `accept` of it is no agreement. |
| OBT-TRM-11-05 | A `salt` shall be drawn from a cryptographically secure random source for that one step, and never used again. Without it, a reader could test guessed terms against the `seal`. [SEC] |

NOTE: The step digest of the opening covers its `salt`, so the `seal` is a salted SHA-256 of the coming step. A
business that does not open its sealed step by the call's `until` is out of the round. A sealed step shows that the
business answered, and when, but no term. After the round, the deal goes on as any other: the caller may accept an
opening, answer it with an offer, or decline it.

## 12 Pay per use: a session

| Id | Requirement |
| --- | --- |
| OBT-TRM-12-01 | A session is an order of the form "a session" (5.4 C4). Over a standing step it is the agreement (8.3-01 b); otherwise an `accept` of the seller makes it one. |
| OBT-TRM-12-02 | Each payment of a session shall name the deal (its `deal` value), or go over the channel or authorisation the order names in `rail_ref` (12-13); it shall name nothing else of OBT. A payment may use any means the terms allow, a token among them. OBT checks no payment (4-02). |
| OBT-TRM-12-03 | A session's payments count for the units used from the agreement until the order's `until`, and up to its `cap`, counted before VAT (8.3-06). A payment carries the price of its units as the terms say, with VAT where the terms add it; the cap counts the units, never the VAT. |
| OBT-TRM-12-04 | The seller shall issue the invoices that the invoicing rules of the supply ask (Directive 2006/112/EC Art. 219a), each with its receipt (Part 3), each naming the agreement (8.6-01), and each invoice of units used with its statement (12-10). Directive Art. 223 has each Member State allow one summary invoice for supplies whose VAT becomes chargeable in the same calendar month, and lets it allow a longer period until Directive (EU) 2025/516 Art. 5 applies, on 1 July 2030 (from then, Art. 223 has no longer period, the summary invoice of a supply of Art. 222 is issued no later than 10 days after the end of its month, and a Member State can exclude summary invoices in certain fraud-sensitive sectors); the conditions are that State's (Part 7 clause 7 for Portugal). Or a prepayment invoice first, with its receipt. |
| OBT-TRM-12-05 | An invoice of units used shall agree with its statement (12-10): its lines for the session state the statement's `unit` (EN 16931 BT-130), `unit_price` (BT-146) and `quantity` (BT-129), and their net amount is the statement's `amount`. |
| OBT-TRM-12-06 | Where the payment means has the payer sign, with each payment, the most the seller may take so far (a ceiling, such as a voucher of a payment channel), the session's invoices together, with VAT (EN 16931 BT-112), shall be at most the last ceiling the payer signed, counted in the invoice's currency (8.5-02), but for the rounding of the payments one by one: at most one minor unit of that currency for each payment. What the seller took is the seller's or the rail's number, not the payer's. OBT checks no payment. A checker given the invoices and that ceiling may compare them. |
| OBT-TRM-12-07 | The invoice and its receipt shall be in an ISO 4217 currency (Part 3), with the VAT in the national currency where the law asks it (Directive Art. 230). A token worth one euro by law (an e-money token in euro) needs no rate on a euro invoice. |
| OBT-TRM-12-08 | The buyer's software should check each invoice's receipt (Part 3 clause 8.2), and that the invoice agrees with its statement (12-05), before the buyer books it. |
| OBT-TRM-12-09 | A session order shall name in `settles` how its payments reach the seller. `each_unit`: each unit, or each small group of units, is paid to the seller as it is used. `before`: the buyer pays the seller under this order before the units the payment is for are used; a balance the buyer holds for several orders, or money another party holds, is not this mode. `after`: the units are used first, and the seller takes the money for them later; money the buyer locks with another party (a deposit in a payment channel, an escrow) is no payment to the seller until the seller takes it. In `after`, each taking of money by the seller ends a statement's period (12-10), so each taking has its statement and its invoice; a taking after the order's `until` pays only units used before it, and ends the last period. A standing step lists the modes its seller takes (5.5-08). |
| OBT-TRM-12-10 | The seller shall state a session's units in statements: each a `deliver` with its period (5.4 C9), one for each invoice of units used (a prepayment invoice has none). A statement's period shall start no earlier than the end of the last statement's period, or, for the first, than the agreement, as the receiver's record holds them. The period shall end no later than when the buyer got the statement, and no later than the order's `until`. The receiver shall read `period_end` against its own clock, with no tolerance, so a seller should end a period some seconds before it signs. A statement's `unit`, `unit_price` and `currency` shall be the agreement's, and its `quantity` shall be the units used in the period. Its `amount` shall be `quantity` times `unit_price`, rounded half up to two decimals. Its `total` shall be the last statement's `total` (0.00 before the first) plus its `amount`, and shall never be above `cap`. |
| OBT-TRM-12-11 | A unit the seller learns of after it signed the statement of its period shall go in no later statement. The seller corrects the invoice outside the steps in version 0: a credit note or a debit note, each with its receipt (Part 3). So a seller signs a statement once it holds every unit of the period. |
| OBT-TRM-12-12 | The buyer may answer each statement with one `confirm` (8.7-02). The invoice does not wait for it, and the buyer's silence confirms nothing. A buyer who disputes a statement does so outside the steps in version 0 (8.7-05). |
| OBT-TRM-12-13 | Where the payment rail opens a channel or an authorisation of its own for the session, the order may name the rail's identifier of it in `rail_ref`. One `rail_ref` serves one deal: a receiver refuses an order whose `rail_ref` it holds for another deal (9-07). OBT makes nothing of the rail from the deal: no key, salt or identifier of the rail is made from the `deal` value, which a bank statement shows (Annex I.4). |

NOTE: A session at its cap stops. The part past the cap has no agreement, so the seller stops, or the buyer signs a new
order. A standing step that reads "replaced" or "ended" changes no order already agreed over it (8.2-04, 10-05): the
session runs to its `until` or its cap. What stops is the buyer's software. It signs no new order until its mandate
allows one or an approver approves it (Part 2 OBT-PMT-11-06).

NOTE 2: The mode says when the money reaches the seller. The time the VAT becomes chargeable follows the law of the
supply. Under the Directive, a payment made before the service is completed is a payment on account. Its VAT becomes
chargeable on receipt, on the amount received (Art. 65), and a taxable customer gets an invoice for it (Art. 220(1),
point 5). In `each_unit` and `before`, the money comes with or before the units; in `after`, it comes once they are
used. Which supplies one summary invoice may hold, and when an invoice is due, follow the rules of the supply. Part 7
clause 7 states Portugal's.

## 13 Security considerations [SEC]

| Threat | Control |
| --- | --- |
| A forged step | The signature by the holder key that `from` names, or by a permit's key with the act in its `acts` (6.4, 9-03, 9-04) |
| A step shown to a business it was not for | `to` (9-05); in a call, Present's key binding for that receiver (6.5-01) |
| A step moved into another deal, or a third business that answers a step addressed to another | `deal`, `answers` and the addressing rule (8.1-01, 8.1-03, 9-06) |
| An accept of an old version, or two accepts that cross | A later step of a signer closes its earlier proposal once the other side gets it; receive times decide (8.2-02, 8.2-03, 8.3-04). Open in version 0: no signed word shows when a step was got, so each side reads the receive times of its own record, and two sides can read a crossing two ways |
| A proposer that regrets an agreement and back-dates a later step, or a status list | A step counts when the other side gets it, never at its `iat` or its send time (8.2-01, 8.2-03). A list in force binds its seller until its `exp` (10-05). Open in version 0: the time a side got a step is its own record's word (7-04), and a third party relies on it only with a time stamp (7-07) |
| An accept dated before the `until` but sent after it | A step counts when its receiver got it (8.2-01). A third party needs a time stamp (7-07) |
| A terms file changed after it was signed | The digest over its exact bytes (6.3-01) |
| A text that hides characters the eye cannot see (direction controls, zero-width characters) | The clean text form refuses them (Annex C). A label shows as data (5.3-10) |
| Words in a terms document that instruct an AI agent | OBT reads no clause (4-01). The business's software reads a model's reading of wording as a filter only (Part 2 Annex C) |
| A signature in its second valid form | The step digest is over the signing input (6.2-01) |
| A header that changes the algorithm or brings its own key | The header is fixed, and no key is taken from it (6.1-02, 6.4-03) |
| An agent signs beyond its mandate | The business's software checks each step before it signs (7-01). An outside agent acts only within its permit's acts and dates (9-04). A permit names acts and dates, not amounts or accounts: an outside agent that signs for the seller can name another `pay_to`, and the buyer's software pays no `token` entry that a step of the seller's holder key does not carry, in either version (8.3-07). A business limits its agents by the acts it grants and by its own mandate |
| The other side learns a business's limits | No member holds a limit or a reason (4-03). More time carries no reason (8.4-01) |
| A caller shows one seller's terms to another | A sealed round (clause 11). Open in version 0: the round is the caller's own record, so the caller can count, leave out or re-time a sealed step, and a bidder may send more than one (11-03 counts the latest); a sealed round keeps the bids from each other, not from the caller |
| A bidder seals several bids under several Business Keys of its own, and opens only the one that a caller in league with it says is enough | Not stopped: each key answers in a deal of its own, so the round cannot see that they are one business. A caller that wants to show that its round was fair matches the bidders' keys as businesses (by the identifiers of 8.7-06) and counts a business that sealed under two keys as one bidder that sealed twice |
| A seller changes its price under a buyer | The status entry (clause 10); without one, the seller is bound until `until` (10-07) |
| A status list held back or replayed | A short `exp`, and an order only on a current list (10-02, 10-06) |
| A session's payments past its cap | Outside the agreement; neither side takes or sends them (8.3-06) |
| A side that needs to withdraw a first proposal, end a session early or cancel an order | Open in version 0: no step does it (4.4); a first proposal closes at its `until` or when it is answered, a session at its `until` or its cap, so each side sets a short `until` |
| An agent that is not the seller's serves the seller's public standing step, takes the order and names its own account for the payments | The seller signs where it takes a token price (`pay_to`, 5.3-20), the order repeats it (5.5-05), and the buyer's software pays only there, after an agreement it checked (8.3-07). A bank transfer goes only to the account of an invoice of the deal's seller whose receipt the buyer's software checked, read from the document the receipt binds (8.3-07), or to an account that a step of the seller's holder key names by its digest (8.3-10). Open: a `card` or `direct_debit` payment goes where the payment service sends it, which no step states; and a seller whose holder key is stolen |
| A party in the middle changes the account in an invoice file, or an application that issues invoices for the seller names its own account | The buyer's software reads an account only from the document whose binding to the checked receipt passed (8.3-07). A document an application made (`made_by`), or a first transfer to an account, waits for a person of the buyer, unless a step of the seller's holder key names the account by its digest (8.3-10). A payment service that verifies the payee checks the name against the account (NOTE 4 of 8.3). Open in version 0: no step names an account, so a first transfer always waits for a person |
| A buyer writes its own account as `pay_to` in an `offer` or an `order`, and the seller accepts it | The seller's software accepts only an account it takes money on (8.3-08) |
| A seller that says it never got an order over its standing step | Open in version 0: no signed answer shows that the seller got it (8.3-01 b). With `pay_to`, a payment for such an order still reaches the seller, so it is a dispute between the two businesses, not a loss to a third party. The seller's first statement (12-10), or a receipt that names the agreement, shows that it got the order |
| A business claims that it made a part of a deal it is not in | Nothing points up: only the seller's signed `parts` names a part (8.8) |
| The buyer above learns the price of a subcontractor's deal | A part note holds nothing of that deal, and its `for` is salted with 128 random bits (8.8-05) |
| A seller names a subcontractor that did not agree | A part note is the subcontractor's own signature, by its holder key, after a person approved it (8.8-06, 8.8-07) |
| A seller passes on more facts of a subcontractor than it agreed to show | The part fails (`shown`, 9-13 rule 4); the facts are shown all the same: not stopped |
| A buyer passes a part note up to its own buyer | It fails there (9-13 rule 2): one level |
| A seller names one part note in two deliveries | Not stopped before the note's `exp`: that a part went into this delivery is the seller's signed word, and `for` lets the two settle it (8.8-05); a short `exp` bounds it (8.8-07); **[open: design]** a note bound to one deal of the seller (8.8-10) |
| A seller names itself as its own subcontractor | 9-13 rule 7, as far as the keys show an identifier. Under one key of its own that hides every identifier: not stopped, and such a part names a key, not a business (the NOTE under 9-13) |
| A part note read as a step, a status list or a permit that the same key signed | Its header is fixed, with its own `typ`, and its payload has no `kind` (8.8-05) |
| A deal identifier that repeats | 128 random bits (7-03), and a receiver refuses a known one at the start of a deal (8.1-04) |
| A salt that a reader guesses | 128 random bits, one per step (11-05) |
| Version 1 (draft): A receiver that says it took a step at another time than it did, or never took it | The got note (version 1): the receiver signs when it took each step, in its answer to the call that carried it, and the sender holds that time against its own call (7-11, 7-12), so both sides and a third party read one time (7-13). Open: a receiver that gives no note, which its sender sees at the end of its own call; a version 0 deal stays as the row "An accept of an old version, or two accepts that cross" says |
| Two buyers send the same amount to one `pay_to`, or a buyer withholds a tax and pays less than the invoice | Version 1 (draft): the buyer's payment note names the agreement, the rail's reference and what it withheld; the seller's note names what it took (7.3). They state; nobody checks them against the rail. Version 0: the rail's own reference only |
| Where a refund goes | Version 1 (draft): a buyer's payment note for a `token` payment may name `refund_to` (7.3); a bank transfer shows the seller the account it came from. Open: a refund to another account |
| A price change, a renewal, or a business that takes over the activity of another | Version 1 (draft): `follows` names the earlier agreement (8.9); the new deal has its own terms, and the earlier one stays as its terms and the law say |
| Goods delivered in parts, or with a transport document | Version 1 (draft): one `deliver` per part, with `quantity`, up to the agreed one, and a `document` digest (8.7-07, 8.7-08). Open: the acquirer's statement of Implementing Regulation (EU) No 282/2011, Art. 45a (NOTE of 8.7) |

Version 1 (draft): A version 0 deal has none of the rules that version 1 adds. The check of a version 0 step refuses
none of these: a step after a `decline` that ended the deal, a second `sealed` step, an answer to a step whose key or
permit was cancelled, an order that ends after its standing step, and a step dated after the time its receiver got it.
A business that wants those rules names only version 1 in its door file, and publishes its standing steps as version 1
steps (6.1-09, NOTE 2 of 6.1).

## 14 Privacy considerations [PRIV]

- A step names Business Keys by their digest. One key links the deals made with it. A business that needs deals that
  cannot be linked uses several keys (Part 1 OBT-KEY-7-07).
- A step goes only to the other business of its deal. A standing step is public, and names its seller's key digest.
- The terms document stays with the two businesses, and the step carries its digest only. A digest of a document a
  reader can guess (a published standard text) shows which document it is.
- A sole trader is a person. A step names its key digest, not its name. The key shows the name only when the sole
  trader shows it (Part 1).
- The mandate never crosses: no member holds a limit, and a request for more time gives no reason (4-03, 8.4-01).
- Each side keeps the steps and the times it received them (7-04). An approval record of a person stays with the
  business and is never sent (Part 2 clause 12).
- A status list is read whole, never one entry (10-06).
- The field form (Annex D) prepares a later proof that shows a rule holds without showing the members (Part 8, T10).
- A part note is private by default: no note, no name. A seller that does not want its buyer to see its
  subcontractors names no `parts`. A note shows the seller's buyer the subcontractor's key digest, the day the note
  ends, and the facts its key presentation shows. These facts are never fewer than those a key cannot hide (Part 1
  OBT-KEY-6.2-01). A subcontractor learns who the seller delivered to only when it is shown the seller's `deliver`
  (8.8-02): no object tells it, and the check fetches nothing at its address (8.8-06). Shown the `deliver`, the
  subcontractor also sees the step digest of the agreement that the `deliver` answers. Over a public standing step,
  the order's quantity and amount can then be found by trying, so a buyer shows a `deliver` with `parts` only to whom
  8.8-02 names.
- Version 1 (draft): An account digest (8.3-10) of a sole trader's account is personal data. A reader that holds the
  step can test a guess of the account, and the account numbers of one bank are few enough to try them all. The salt
  is drawn anew for each entry, so two steps do not show one account by one digest. A step goes only to the other
  business of its deal. A standing step is public, so an account digest in it is as good as the account, and a sole
  trader names there only an account it would publish.
- Version 1 (draft): A payment note names amounts, a tax withheld and a rail's reference, and a token transaction id
  links the deal to accounts on a public chain. It goes only to the other side of the deal (7-24).
- Version 1 (draft): `follows` links two deals, and a business that keeps its deals apart names none. A `document`
  digest names a transport file, which stays with the two businesses. A digest of a file a reader can guess shows which
  file it is.
- A `pay_to` in a public standing step ties the business to an account on a public chain, as each payment to that
  account already does. A seller that wants its standing steps apart uses an account for each. Every buyer of that
  step pays to that one account, so the chain shows who paid it, how much and when. A public `pay_to` publishes the
  seller's customers. A seller should therefore name a `pay_to` on a public chain in a `quote` or an `offer` to one
  buyer, an account for each buyer, and leave it out of a standing step.
- Version 1 (draft): A got note and a deal file hold times and the key digests of both sides of a deal (7.1, Annex J). A
  business gives a deal file only to a party it chooses, and to no register (J-06). A door file is public by design
  (Part 4 clause 5.4): it names a business's key digest, its addresses and what it takes, and no person.

## Annex A (informative): eight deals

The seller is the example sole trader of Part 1, in Portugal, and the buyer is a company in Germany. Their agents work
inside each business's own software, except in A.2, where an outside agent with an Agent Permit signs the buyer's
steps.

`signed-terms-v0/examples.json` holds each step's payload, with its signing input, its step digest and its field form.
`signed-terms-v0/make-examples.mjs` makes them all and checks each payload against Annex E.1. The keys, the permit,
the deal identifiers and the salt are placeholders computed over stated sentences. Each document's digest is over its
stated bytes.

The examples page follows one made-up sale through its steps: a request, a quote, an offer, a new quote, an order
and its acceptance. Each step is signed with a key of its own, not a placeholder, and checked as its receiver checks
it. See [Examples, the request](https://openbusinesstrust.eu/spec/examples#ask).

A.4 and A.7 show clause 12. A.5 shows clause 11, and A.6 clause 8.4. A.8 shows clause 8.8, with two subcontractors
whose keys are placeholders too. Under each deal, a table gives its steps in words. A.9 gives each kind of step as
JSON.

**A.1 An instant purchase.** The seller's shop publishes a `standing` step for its standard terms (version 2027-01, a
clean text): a report at €49.00 (`unit_price` `49.000000`, `unit` `C62`), `governing_law` `PT`, `negotiable` `false`,
a status entry, and `until` the end of the year. The buyer's procurer reads the terms. Its mandate allows `PT` as
governing law and €100 a purchase, so its software signs an `order` that answers the standing step with `quantity`
`1.000000` and `amount` `49.00`. That order is the agreement, with no second step. The invoice names the order's
digest.

<!-- begin example deal A.1: made by spec/examples-in-text.mjs; never edit by hand -->

| Step | Sent by | Kind | Signed | What it says |
| --- | --- | --- | --- | --- |
| S1 | seller | `standing` | 2 January 2027, 09:00 UTC | terms: A.1 standard terms, version 2027-01; a clean text; published at https://shop.seller.example/terms/standard-2027-01.txt; "Standard terms of sale"; version 2027-01; €49.00 a unit; paid at once; by card or bank transfer; law `PT`; not negotiable; open until 31 December 2027, 23:59:59 UTC; a status entry |
| O1 | buyer | `order` | 15 February 2027, 10:00 UTC | answers S1; terms: A.1 standard terms, version 2027-01; a clean text; €49.00 a unit; 1 unit; amount €49.00; paid at once; by card or bank transfer; law `PT`; open until 15 February 2027, 11:00 UTC |

<!-- end example deal A.1 -->

**A.2 A price and payment days.** The procurer, an outside agent with a permit, sends a `request` for a consulting
service. The purveyor answers a `quote`: €1,200.00, pay in 14 days. The procurer's private mandate allows up to €1,100
and asks for 14 days or more, so it answers an `offer`: €900.00, pay in 60 days. The purveyor's mandate allows a price of €950 or more, and at most 30 days, so it answers a new `quote`: €1,000.00, pay in 30 days. Both terms are inside the
procurer's mandate, so it signs an `accept` that names that quote. Neither side ever saw the other's limits. Each step
of the buyer names the permit, and its `until` is inside the permit's `adm_exp`.

<!-- begin example deal A.2: made by spec/examples-in-text.mjs; never edit by hand -->

| Step | Sent by | Kind | Signed | What it says |
| --- | --- | --- | --- | --- |
| R1 | buyer | `request` | 1 February 2027, 08:00 UTC | signed by an outside agent with a permit; terms: A.2 the request: what the buyer asks for; a clean text |
| Q1 | seller | `quote` | 1 February 2027, 09:00 UTC | answers R1; terms: A.2 consulting terms, version 1; a clean text; amount €1,200.00; paid in 14 days; by bank transfer; law `PT`; open until 8 February 2027, 09:00 UTC |
| F1 | buyer | `offer` | 2 February 2027, 10:00 UTC | answers Q1; signed by an outside agent with a permit; terms: A.2 consulting terms, version 2; a clean text; amount €900.00; paid in 60 days; by bank transfer; law `PT`; open until 9 February 2027, 10:00 UTC |
| Q2 | seller | `quote` | 3 February 2027, 11:00 UTC | answers F1; terms: A.2 consulting terms, version 3; a clean text; amount €1,000.00; paid in 30 days; by bank transfer; law `PT`; open until 10 February 2027, 11:00 UTC |
| A1 | buyer | `accept` | 4 February 2027, 12:00 UTC | answers Q2; signed by an outside agent with a permit |

<!-- end example deal A.2 -->

**A.3 A statement of work, redlined twice, paid in two invoices.** The purveyor's `quote` carries a statement of work
(version 1, a PDF): a website for €12,000.00, where the seller keeps the rights and gives a licence. The procurer's
mandate says "ask a person" for intellectual property. So the buyer's person redlines the statement of work to version 2 (the
rights pass to the buyer), and the software sends it as an `offer`. On the seller's side the same rule stops the
purveyor. Its person answers with version 3 (the rights pass once the last invoice is paid; €13,500.00), a new
`quote` that answers the offer. The buyer's person approves, and the procurer signs the `accept`.

The seller issues two invoices: a deposit of 30%, and the rest on delivery. Each names the `accept`'s digest, and each
gets its receipt. The last quote sets `deliver_by` 30 April. When the site is live, the purveyor signs a `deliver`
that answers the `accept`, and the procurer's software answers a `confirm`. The record shows a delivery in time,
confirmed (8.7).

The chain of four steps shows who proposed each version, and which one both sides signed. Q1 and F1 carry a `ref`,
the version's id in the tool. A `ref` is optional, and Q2 has none.

<!-- begin example deal A.3: made by spec/examples-in-text.mjs; never edit by hand -->

| Step | Sent by | Kind | Signed | What it says |
| --- | --- | --- | --- | --- |
| Q1 | seller | `quote` | 1 March 2027, 09:00 UTC | terms: A.3 statement of work, version 1 (the seller keeps the rights and gives a licence; €12,000.00); amount €12,000.00; law `PT`; open until 31 March 2027, 23:59:59 UTC; reference `3f9c2e1a…` |
| F1 | buyer | `offer` | 5 March 2027, 14:00 UTC | answers Q1; terms: A.3 statement of work, version 2 (the rights pass to the buyer; €12,000.00); amount €12,000.00; law `PT`; open until 5 April 2027, 23:59:59 UTC; reference `sow-v2-b…` |
| Q2 | seller | `quote` | 10 March 2027, 09:30 UTC | answers F1; terms: A.3 statement of work, version 3 (the rights pass once the last invoice is paid; €13,500.00); amount €13,500.00; law `PT`; deliver by 30 April 2027, 23:59:59 UTC; open until 10 April 2027, 23:59:59 UTC |
| A1 | buyer | `accept` | 12 March 2027, 16:00 UTC | answers Q2 |
| D1 | seller | `deliver` | 28 April 2027, 17:00 UTC | answers A1 |
| C1 | buyer | `confirm` | 29 April 2027, 10:00 UTC | answers D1 |

<!-- end example deal A.3 -->

**A.4 Pay per use: a stream paid by the minute.** The buyer's agent watches a training stream that the seller sells
on its standing terms, at €0.10 a minute (`unit_price` `0.100000`, `unit` `MIN`). At the start, the buyer's software
shows its Business Key (Part 4) and signs one `order`: `cap` €30.00, `payer` itself, `until` the end of the month,
and `settles` `each_unit`. That is one of the two modes the standing step takes (`each_unit` and `after`). The terms
name the seller's account for the token (`pay_to`), and the order repeats it. Each minute, a payment over x402 names
the deal and nothing more, and goes to that account only (8.3-07).

On 1 March the seller signs a statement for February: 214 minutes, €21.40, `total` €21.40. The buyer's software
answers a `confirm`. The seller's invoice for February, with its receipt, agrees with the statement. The invoice names
the agreement (8.6), and the buyer's software checks the receipt before the buyer books it.

A euro e-money token on a named network (a made-up CAIP-19 asset in the example) may pay each minute, as the terms
allow it; the invoice and its receipt are in euro, with no rate.

The buyer is a business in another Member State, so the VAT on each minute is the buyer's to account for (reverse
charge, Directive 2006/112/EC Art. 196). For the same reason, the law of a seller in Portugal asks for its invoice by
the 15th day of the next month. Part 7 clause 7 marks open whether one invoice may hold the month's minutes there.

<!-- begin example deal A.4: made by spec/examples-in-text.mjs; never edit by hand -->

| Step | Sent by | Kind | Signed | What it says |
| --- | --- | --- | --- | --- |
| S1 | seller | `standing` | 5 January 2027, 08:00 UTC | terms: A.4 stream terms, version 1; a clean text; published at https://stream.seller.example/terms/stream-1.md; "Training stream terms"; version 1; €0.10 a minute; settles `each_unit`, `after`; by card or token `eip155:1/erc20:0x000000…`; law `PT`; open until 31 December 2027, 23:59:59 UTC |
| O1 | buyer | `order` | 1 February 2027, 18:00 UTC | answers S1; terms: A.4 stream terms, version 1; a clean text; €0.10 a minute; at most €30.00; paid by the buyer; settles `each_unit`; by card or token `eip155:1/erc20:0x000000…`; law `PT`; open until 28 February 2027, 23:59:59 UTC |
| D1 | seller | `deliver` | 1 March 2027, 09:00 UTC | answers O1; for 1 February 2027, 18:00:01 UTC to 28 February 2027, 23:59:59 UTC; 214 minutes; €0.10 a minute; amount €21.40; total €21.40 |
| C1 | buyer | `confirm` | 1 March 2027, 12:00 UTC | answers D1 |

<!-- end example deal A.4 -->

**A.5 A sealed round.** The buyer asks for a German translation with a sealed call: `sealed_until` 8 April, `until` 9
April. The seller makes and signs its quote (€640.00, with a `salt`), keeps it, and sends a `sealed` step whose `seal`
is that quote's step digest. After the close it sends the quote. The quote's digest is the seal, so the quote is in
the round, and the buyer accepts it.

<!-- begin example deal A.5: made by spec/examples-in-text.mjs; never edit by hand -->

| Step | Sent by | Kind | Signed | What it says |
| --- | --- | --- | --- | --- |
| R1 | buyer | `request` | 1 April 2027, 09:00 UTC | terms: A.5 the call: what the buyer asks for; a clean text; open until 9 April 2027, 12:00 UTC; sealed until 8 April 2027, 12:00 UTC |
| Q1 | seller | `quote` | 3 April 2027, 10:00 UTC | answers R1; terms: A.5 the seller's translation terms; a clean text; amount €640.00; paid in 30 days; by bank transfer; law `PT`; open until 30 April 2027, 23:59:59 UTC; a salt |
| S1 | seller | `sealed` | 3 April 2027, 10:00:05 UTC | answers R1; opens the sealed Q1 |
| A1 | buyer | `accept` | 10 April 2027, 09:00 UTC | answers Q1 |

<!-- end example deal A.5 -->

**A.6 More time.** The seller's quote is open for two days. The buyer's person is away, so the buyer's software sends a
`request` that names the quote and asks for 12 May, with no reason. The seller answers with the same quote and the new
`until`, which closes the old one. The person approves, and the software accepts the new quote.

<!-- begin example deal A.6: made by spec/examples-in-text.mjs; never edit by hand -->

| Step | Sent by | Kind | Signed | What it says |
| --- | --- | --- | --- | --- |
| Q1 | seller | `quote` | 3 May 2027, 09:00 UTC | terms: A.6 design terms; a clean text; amount €2,500.00; paid in 30 days; by bank transfer; law `PT`; open until 5 May 2027, 09:00 UTC |
| R1 | buyer | `request` | 4 May 2027, 07:00 UTC | answers Q1; open until 12 May 2027, 09:00 UTC |
| Q2 | seller | `quote` | 4 May 2027, 08:00 UTC | answers R1; terms: A.6 design terms; a clean text; amount €2,500.00; paid in 30 days; by bank transfer; law `PT`; open until 12 May 2027, 09:00 UTC |
| A1 | buyer | `accept` | 10 May 2027, 15:00 UTC | answers Q2 |

<!-- end example deal A.6 -->

**A.7 Pay per use over a payment channel.** The seller sells calls to its API at €0.002 a call (`unit` `C62`), paid
after use only (`settles` `after`). The buyer's software makes a payment channel on the rail whose receiver is the
seller's `pay_to`. It signs an `order`: `cap` €50.00, `until` the end of March, `settles` `after`, and the channel's
identifier in `rail_ref`. The order over the standing step is the agreement, so the software locks money in the
channel only then (8.3-07).

Each call carries a voucher of the channel, which raises the most the seller may take; the buyer's deposit stays the
buyer's money. On 14 March the channel's rule makes the seller take money, and that ends the first period. The seller
signs a statement for 1 to 14 March (9,000 calls, €18.00, `total` €18.00) and invoices it. The buyer confirms. On 1
April the second statement covers the rest of March (6,500 calls, €13.00, `total` €31.00), with its invoice and a
`confirm`. The two invoices together are at most the last voucher (12-06).

<!-- begin example deal A.7: made by spec/examples-in-text.mjs; never edit by hand -->

| Step | Sent by | Kind | Signed | What it says |
| --- | --- | --- | --- | --- |
| S1 | seller | `standing` | 5 January 2027, 08:00 UTC | terms: A.7 API terms, version 1; a clean text; published at https://api.seller.example/terms/api-1.txt; "API terms"; version 1; €0.002 a unit; settles `after`; by token `eip155:1/erc20:0x000000…`; law `PT`; open until 31 December 2027, 23:59:59 UTC |
| O1 | buyer | `order` | 1 March 2027, 08:00 UTC | answers S1; terms: A.7 API terms, version 1; a clean text; €0.002 a unit; at most €50.00; paid by the buyer; settles `after`; the payment rail's reference `0x181247…`; by token `eip155:1/erc20:0x000000…`; law `PT`; open until 31 March 2027, 23:59:59 UTC |
| D1 | seller | `deliver` | 14 March 2027, 12:00 UTC | answers O1; for 1 March 2027, 08:00:01 UTC to 14 March 2027, 12:00 UTC; 9000 units; €0.002 a unit; amount €18.00; total €18.00 |
| C1 | buyer | `confirm` | 14 March 2027, 13:00 UTC | answers D1 |
| D2 | seller | `deliver` | 1 April 2027, 09:00 UTC | answers O1; for 14 March 2027, 12:00 UTC to 31 March 2027, 23:59:59 UTC; 6500 units; €0.002 a unit; amount €13.00; total €31.00 |
| C2 | buyer | `confirm` | 1 April 2027, 10:00 UTC | answers D2 |

<!-- end example deal A.7 -->

**A.8 The parts of a delivery.** The seller translates a product catalogue for €8,000.00. It gives the French part to
one subcontractor and the German part to another. Each subcontractor made its own deal with the seller, with its own
`deliver`.

When it delivers to the seller, each subcontractor signs a part note with the holder key of its own Business Key. The
note's `to` is the seller, and its `exp` 1 September 2027. Its `shown` is the digest of the key presentation that the
subcontractor lets the seller pass on. Its `for` is the salted digest of the subcontractor's own `deliver`.

The seller's `deliver` D1 names the two part digests in `parts`, in byte order, and goes to the buyer with the parts
file. The buyer's checker gives each part `ok`. The checker sees the subcontractors' key digests and the facts their
presentations show, and nothing of their deals with the seller. The buyer's `confirm` confirms the delivery, and
nothing of a part. No note names the buyer: each names only the seller it delivered to.

<!-- begin example deal A.8: made by spec/examples-in-text.mjs; never edit by hand -->

| Step | Sent by | Kind | Signed | What it says |
| --- | --- | --- | --- | --- |
| Q1 | seller | `quote` | 3 May 2027, 09:00 UTC | terms: A.8 a translated product catalogue, terms version 1; amount €8,000.00; law `PT`; open until 31 May 2027, 23:59:59 UTC |
| A1 | buyer | `accept` | 5 May 2027, 11:00 UTC | answers Q1 |
| D1 | seller | `deliver` | 25 June 2027, 16:00 UTC | answers A1; 2 part notes |
| C1 | buyer | `confirm` | 28 June 2027, 10:00 UTC | answers D1 |

<!-- end example deal A.8 -->

**A.9 Each kind of step, as software reads it.** The first step of each kind in the deals above: its payload, as
JSON. Its signing input, its step digest and its field form are in `signed-terms-v0/examples.json`.

<!-- begin example kinds: made by spec/examples-in-text.mjs; never edit by hand -->

`standing`, as S1 of deal A.1:

```json fold
{
  "iat": 1798880400,
  "status": {
    "status_list": {
      "idx": 7,
      "uri": "https://shop.seller.example/obt/status/standing/1"
    }
  },
  "obt": {
    "kind": "standing",
    "from": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg",
    "terms": {
      "digest": "sha256:YW0My46C7soqZfdKP0-T-1KRh8KusVLteRta40C2Quk",
      "media_type": "text/plain"
    },
    "terms_form": "obt-text-1",
    "terms_uri": "https://shop.seller.example/terms/standard-2027-01.txt",
    "terms_name": "Standard terms of sale",
    "terms_version": "2027-01",
    "unit_price": "49.000000",
    "unit": "C62",
    "currency": "EUR",
    "payment_days": 0,
    "payment_methods": [
      {
        "means": "card"
      },
      {
        "means": "bank_transfer"
      }
    ],
    "governing_law": "PT",
    "negotiable": false,
    "until": 1830297599
  }
}
```

`request`, as R1 of deal A.2:

```json fold
{
  "iat": 1801468800,
  "obt": {
    "kind": "request",
    "deal": "1exzJSwdyGM8Ti8dRuaTZQ",
    "from": "obt-key:sha256:9mXTtpAUWg6O9-ZH8i6v3K4SHlcG2fZUo7OsG6qwiLE",
    "to": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg",
    "permit": "obt-permit:sha256:Q79YmNmuTpwjdDCOcBftLBj7fziy8IzVNd6NXc1YC_0",
    "terms": {
      "digest": "sha256:1bjWKjQnX7HyTIulKyPP_gWqU6Lzd6Gp1qe260f-upA",
      "media_type": "text/plain"
    },
    "terms_form": "obt-text-1"
  }
}
```

`quote`, as Q1 of deal A.2:

```json fold
{
  "iat": 1801472400,
  "obt": {
    "kind": "quote",
    "deal": "1exzJSwdyGM8Ti8dRuaTZQ",
    "answers": "sha256:9TdEgC4dDINuSxXu3SHrjzu8N3XZNJFOwxnCbcQa_mA",
    "from": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg",
    "to": "obt-key:sha256:9mXTtpAUWg6O9-ZH8i6v3K4SHlcG2fZUo7OsG6qwiLE",
    "terms": {
      "digest": "sha256:eoa17lT03SI23pUUXWTOpBXqVxRyyp9EWhzG0Am-OU8",
      "media_type": "text/plain"
    },
    "terms_form": "obt-text-1",
    "amount": "1200.00",
    "currency": "EUR",
    "payment_days": 14,
    "payment_methods": [
      {
        "means": "bank_transfer"
      }
    ],
    "governing_law": "PT",
    "until": 1802077200
  }
}
```

`offer`, as F1 of deal A.2:

```json fold
{
  "iat": 1801562400,
  "obt": {
    "kind": "offer",
    "deal": "1exzJSwdyGM8Ti8dRuaTZQ",
    "answers": "sha256:gL-4B1PgYkdp-MXB5nedXZ54OFlW5qiYYYjmQWOBnHo",
    "from": "obt-key:sha256:9mXTtpAUWg6O9-ZH8i6v3K4SHlcG2fZUo7OsG6qwiLE",
    "to": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg",
    "permit": "obt-permit:sha256:Q79YmNmuTpwjdDCOcBftLBj7fziy8IzVNd6NXc1YC_0",
    "terms": {
      "digest": "sha256:LW5xN8zuQsGSDlWL5HSE0kAcAY5OkUOPZVPyd_c3Wbs",
      "media_type": "text/plain"
    },
    "terms_form": "obt-text-1",
    "amount": "900.00",
    "currency": "EUR",
    "payment_days": 60,
    "payment_methods": [
      {
        "means": "bank_transfer"
      }
    ],
    "governing_law": "PT",
    "until": 1802167200
  }
}
```

`order`, as O1 of deal A.1:

```json fold
{
  "iat": 1802685600,
  "obt": {
    "kind": "order",
    "deal": "yRegml4fSSecozgav7qcHA",
    "answers": "sha256:69yu6TlGWvi9NHV0m0mOgJApiCct306QLl4v7KLpzHA",
    "from": "obt-key:sha256:9mXTtpAUWg6O9-ZH8i6v3K4SHlcG2fZUo7OsG6qwiLE",
    "to": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg",
    "terms": {
      "digest": "sha256:YW0My46C7soqZfdKP0-T-1KRh8KusVLteRta40C2Quk",
      "media_type": "text/plain"
    },
    "terms_form": "obt-text-1",
    "unit_price": "49.000000",
    "unit": "C62",
    "currency": "EUR",
    "quantity": "1.000000",
    "amount": "49.00",
    "payment_days": 0,
    "payment_methods": [
      {
        "means": "card"
      },
      {
        "means": "bank_transfer"
      }
    ],
    "governing_law": "PT",
    "until": 1802689200
  }
}
```

`accept`, as A1 of deal A.2:

```json fold
{
  "iat": 1801742400,
  "obt": {
    "kind": "accept",
    "deal": "1exzJSwdyGM8Ti8dRuaTZQ",
    "answers": "sha256:AIow-IkjQ4NfGiYj2PeNgQU1yuhYfxPv4oGwkYY4Qes",
    "from": "obt-key:sha256:9mXTtpAUWg6O9-ZH8i6v3K4SHlcG2fZUo7OsG6qwiLE",
    "to": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg",
    "permit": "obt-permit:sha256:Q79YmNmuTpwjdDCOcBftLBj7fziy8IzVNd6NXc1YC_0"
  }
}
```

`decline`: no deal of this annex has one yet.
`sealed`, as S1 of deal A.5:

```json fold
{
  "iat": 1806746405,
  "obt": {
    "kind": "sealed",
    "deal": "YwcxkFe88-Xb1Aw6f3X8lw",
    "answers": "sha256:Gm09FKqwGuMjk8TB0kNsFPBn0UVCXozSDQT4OIbFdGo",
    "from": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg",
    "to": "obt-key:sha256:9mXTtpAUWg6O9-ZH8i6v3K4SHlcG2fZUo7OsG6qwiLE",
    "seal": "sha256:70tAPbEcZzqT4eE-4HbCPTWASQwHFyOp4RMhO3BnfFo"
  }
}
```

`deliver`, as D1 of deal A.3:

```json fold
{
  "iat": 1808931600,
  "obt": {
    "kind": "deliver",
    "deal": "hw9dS3brH2X5mnMcIwukpw",
    "answers": "sha256:x6aLg-JKJljn4Tsaj3sTtoud544BLxVKFSURO6Vxa_Q",
    "from": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg",
    "to": "obt-key:sha256:9mXTtpAUWg6O9-ZH8i6v3K4SHlcG2fZUo7OsG6qwiLE"
  }
}
```

`confirm`, as C1 of deal A.3:

```json fold
{
  "iat": 1808992800,
  "obt": {
    "kind": "confirm",
    "deal": "hw9dS3brH2X5mnMcIwukpw",
    "answers": "sha256:aPTnXnoZ6imU-acdyjxKGZ_KD53EL-iMEZODXucgvYA",
    "from": "obt-key:sha256:9mXTtpAUWg6O9-ZH8i6v3K4SHlcG2fZUo7OsG6qwiLE",
    "to": "obt-key:sha256:fBifI3FBUW5-f5Gh9-LL3OirYMmC8kVLGfSOVyh0Xqg"
  }
}
```

<!-- end example kinds -->

## Annex B (informative): a generic adapter

A tool that makes or keeps the documents of a deal (a compare and redline tool, a contract manager, an e-signature
tool, an agent framework) can carry deal steps without holding a key. An adapter has these calls:

1. **Make a step**: its kind, the bytes of the terms document, the step it answers, the plain members, the tool's
   `ref`.
2. **Sign it**: the tool sends the step to its business's OBT software. That software holds the key, checks the step
   against the private mandate (Part 2) and signs it, or asks a person first. The tool is a connected app, as a
   receipt's `made_by` already names one (Part 3). It never holds the business's key.
3. **Check a step against a file**: who signed it, that the file in hand has the step's digest, which step it answers,
   and whether its `until` has passed.
4. **Read a chain**: the steps of one `deal` in order; the agreement, if there is one; the open quotes and offers; a
   `decline`.
5. **Clean a text**: the clean form of a plain text (Annex C). It is used to give back the bytes of a copy that an
   editor or a mail program changed, or to test that a file that names the form `obt-text-1` is its own clean form.
6. **Ask a person**: make the approval challenge for one or more steps or part notes, and check an approval record
   (Part 2 clause 12).
7. **Make a part note**: for a subcontractor, the note of 8.8-05 over its own `deliver` to the seller, signed by the
   business's OBT software after a person approved it. Also **check parts**: the code of each entry of a `deliver`'s
   `parts`, from its parts file (9-13).

A step travels beside its file (a sidecar, `<file>.obt.jws`), in an A2A extension's metadata, or in an HTTP or MCP call
as Present carries a proof (Part 4). A tool that does this may say that it implements OBT Part 11 and its version
(Part 9); "compatible" is the tool's own word, never OBT's. The present document requires no product (a NOTE of 5.3
names Git only as an example of a tool's own id).

A seller's terms page, made from the terms file, can show beside it, outside the file: the version, the file's SHA-256
and the address of its standing step. A person then sees that the page and the signed file are the same text.

## Annex C (normative): the clean text form `obt-text-1`

The digest of a step is always over the exact bytes of the file. The clean text form adds one thing: a plain text that
names the form `obt-text-1` is its own clean form, and anyone can test that. The cleaner is for a person or a tool that
holds a copy that an editor or a mail program changed. It gives back the same bytes, and so the same digest.

The cleaner removes only a difference the eye cannot see, and it refuses a character the eye cannot see. It never
repairs. Its input is plain text only (Markdown counts as characters). HTML, PDF and word processor files are never its input, because what a reader sees there is the rendering, not the bytes, and text that a style hides is in the bytes and not
on the screen.

A seller keeps its terms as one clean text file. Its web page of the terms is made from that file and shows the file's
digest, so a reader of the page can find the bytes it signed.

| Id | Requirement |
| --- | --- |
| OBT-TRM-C-01 | Version 1 of the cleaner shall take these steps, in order. (1) The bytes are UTF-8, or the text is refused; one byte order mark at the start is dropped, and one anywhere else is refused by step 2. (2) A character is refused when it is a control character other than TAB, LF and CR, a format character, a default ignorable character, a private use, surrogate or unassigned code point, or a line or paragraph separator (the Unicode properties Cc, Cf, Default_Ignorable_Code_Point, Co, Cs, Cn, Zl and Zp). (3) CR LF and CR become LF. (4) The text is put in Normalization Form C [11]. (5) Every space separator (the property Zs, the no-break space among them) becomes U+0020. (6) No space or TAB ends a line: those at a line's end are removed. (7) Every LF at the end of the text is removed, then one LF is added: the text ends with exactly one LF. |
| OBT-TRM-C-02 | The cleaner shall do nothing else: no change of case, of quotes or of spaces inside a line, and no compatibility normalization. When step 1 or 2 refuses, there is no clean form. |
| OBT-TRM-C-03 | A file that names the form `obt-text-1` (5.3-08) shall be its own clean form: the cleaner gives back the same bytes. A checker that holds such a file shall refuse the step when the cleaner refuses the file or gives back other bytes (9-08). |
| OBT-TRM-C-04 | A version of the form never changes; a new rule is a new form, with a new name. |
| OBT-TRM-C-05 | The reference cleaner is `cleanText` of the reference checker, with the cleaner vectors of Annex E.3. It reads the character properties of the Unicode version of the JavaScript engine that runs it. **[open: design]**: the Unicode version that version 1 of the form fixes. |

Step 2 refuses every direction control, zero-width character, variation selector, filler and tag. A cleaner built on a
later Unicode version knows more assigned characters, so it may accept one that an earlier cleaner refuses; Unicode's
normalization stability keeps Normalization Form C the same for every character both know. So the outcome can be
"cannot clean", never another digest. Version 1 is for the scripts that need no joiners: refusing the zero-width
joiners leaves out some scripts and some emoji.

## Annex D (informative): the field form

The field form is how a later proof reads a step: each member as a fixed number of elements of the scalar field of
BN254, in one fixed order. It never changes what a checker compares today, and no step carries it. The commitment
over it (the reserved member `commitment`, 5.6-01), its hash, its domain tag and its parameters come with a later part
on proofs, with their own test vectors.

The field's modulus is p = 21888242871839275222246405745257275088548364400416034343698204186575808495617. Every
element below is less than p. Rules:

- A whole number is itself. A NumericDate is itself (below 2^38).
- Money (`amount`, `cap`, `total`) is its number of hundredths, and six decimals (`unit_price`, `quantity`) its number of
  millionths: each below 2^64.
- A digest (`answers`, `from`, `to`, `permit`, `terms.digest`, `payer`, `seal`) is its 32 bytes in two elements: the
  first 16 bytes, then the last 16 bytes, each read as a big-endian whole number (128 bits). The prefix (`sha256:`,
  `obt-key:sha256:`, `obt-permit:sha256:`) is not in it: the member says which kind of digest it is.
- 128 random bits (`deal`, `salt`) are their 16 bytes read as a big-endian whole number.
- A code (`currency`, `unit`, `governing_law`) is its ASCII bytes read as a big-endian whole number (`EUR` is
  4543826).
- A word from a closed list is its number from the table below; 0 means absent. A list of words (`settles`) is the
  sum of the numbers of its words.
- A member that is absent is 0 in each of its elements, and its bit in the presence mask is 0.
- The presence mask is the last element: bit i (from the least significant bit, i from 0) is 1 when the member at
  position i + 1 of the order is present.

| Position | Member | Elements | Field form |
| --- | --- | --- | --- |
| 1 | `kind` | 1 | `standing` 1, `request` 2, `quote` 3, `offer` 4, `order` 5, `accept` 6, `decline` 7, `sealed` 8, `deliver` 9, `confirm` 10 |
| 2 | `deal` | 1 | 128 bits |
| 3 | `answers` | 2 | a digest |
| 4 | `from` | 2 | a digest |
| 5 | `to` | 2 | a digest |
| 6 | `permit` | 2 | a digest |
| 7 | `terms` | 2 | `terms.digest`; `media_type` is not in the field form |
| 8 | `terms_form` | 1 | `obt-text-1` 1 |
| 9 | `status` | 1 | `status_list.idx`; `uri` is not in the field form |
| 10 | `amount` | 1 | hundredths |
| 11 | `currency` | 1 | a code |
| 12 | `unit_price` | 1 | millionths |
| 13 | `unit` | 1 | a code |
| 14 | `quantity` | 1 | millionths |
| 15 | `cap` | 1 | hundredths |
| 16 | `payer` | 2 | a digest |
| 17 | `payment_days` | 1 | itself |
| 18 | `payment_methods` | 40 | 8 entries of 5 elements, in the list's order, the unused ones 0: `means` (`card` 1, `bank_transfer` 2, `direct_debit` 3, `token` 4), then the SHA-256 of the ASCII of `asset` as a digest, then that of `pay_to` (0 and 0 for each when none) |
| 19 | `governing_law` | 1 | a code |
| 20 | `negotiable` | 1 | `false` 1 |
| 21 | `until` | 1 | itself |
| 22 | `iat` | 1 | itself |
| 23 | `seal` | 2 | a digest |
| 24 | `sealed_until` | 1 | itself |
| 25 | `salt` | 1 | 128 bits |
| 26 | `deliver_by` | 1 | itself |
| 27 | `settles` | 1 | `each_unit` 1, `before` 2, `after` 4 |
| 28 | `rail_ref` | 2 | the SHA-256 of its ASCII, as a digest |
| 29 | `period_start` | 1 | itself |
| 30 | `period_end` | 1 | itself |
| 31 | `total` | 1 | hundredths |
| 32 | `parts` | 2 | the SHA-256 of the ASCII of its entries in their order, with nothing between them, as a digest |
| 33 | presence mask | 1 | 32 bits |

A step is 81 elements. The field form leaves out `terms.media_type`, `terms_uri`, `terms_name`, `terms_version`,
`status.status_list.uri` and `ref`, since no rule a proof would check reads them.

The rules a business's mandate can hold (Part 2 Annex C) are of kinds a circuit can check over these elements: a
range (`at_most`, `at_least`), membership of a set (`one_of`, `none_of`) and equality (`equals`).

## Annex E (normative): schema and code lists

### E.1 Schema

`signed-terms-v0/deal-step-v0.schema.json` (JSON Schema 2020-12) validates the payload of a step as signed, in its two
levels (Part 0 clause 9.1): the members, their forms, which kind takes which member, and the conditions between members
that a schema can state. Its patterns are read as 5.1-10 says. The example deals of Annex A validate against it.

The rules a schema cannot state are a checker's own:

- 5.1-01 (I-JSON), 5.1-04 (64-bit integers), 5.1-07 (the order of `payment_methods`, and of `parts` with 5.3-35),
  5.1-09, 5.2-02 and 5.2-03;
- 5.3-05 (`to` differs from `from`), 5.3-09 (2048 bytes) and 5.3-10 (Normalization Form C, 31 bytes);
- 5.3-13 and 5.3-15 (a `currency` and a `unit` on their EN 16931 lists, E.2), 5.3-20 (`pay_to` on the chain of its
  `asset`) and 5.3-31 (the order of `settles`);
- 5.5-04, 5.5-05, 5.5-07 and 5.5-08;
- the rules of 12-10 and 12-11 that a statement shows alone (9-02);
- C4 for an `order` (its form depends on the step it answers), and C7 and C8 (they read the round and the answered
  step);
- clauses 6 to 12, and Annex C.

`signed-terms-v0/part-note-v0.schema.json` validates the payload of a part note (8.8-05), and
`signed-terms-v0/parts-file-v0.schema.json` a parts file (8.8-08). Both are a working minimum, as clause 8.8.2 is. A
checker holds what they cannot state: the header of 8.8-05, that `to` differs from `from`, that no part digest is twice
in a parts file, and the rules of 9-13. The part notes of Annex A.8 validate against the first.

### E.2 Code lists

| List | Values |
| --- | --- |
| `kind` | `standing`, `request`, `quote`, `offer`, `order`, `accept`, `decline`, `sealed`, `deliver`, `confirm` (numbered 1 to 10 in Annex D) |
| `payment_methods[].means` | `card` 1, `bank_transfer` 2, `direct_debit` 3, `token` 4 (the order of 5.3-20) |
| `terms_form` | `obt-text-1` |
| `negotiable` | `false` |
| `settles` | `each_unit` 1, `before` 2, `after` 4 (the order of 5.3-31, and Annex D) |
| Status values of a standing step | 0x00 in force, 0x01 ended by the seller, 0x0C replaced (10-03) |
| `unit` | The codes of UN/ECE Recommendations 20 and 21 [8], as the EN 16931 unit list of edition v17b holds them |
| `currency` | The alphabetic codes of ISO 4217 [9], as the EN 16931 currency list of edition v17b holds them |
| `governing_law` | The ISO 3166-1 alpha-2 codes of Part 1 Annex A.1 |

### E.3 Test vectors

The deal step vectors are `packages/obt-checker/fixtures/step-vectors.json`, made by the editors' generator (not
published): the steps of Annex A signed with test keys whose private keys were thrown away, valid variants, and broken
copies, each changed in one thing and signed again so that one row of clause 9 refuses it, with the inputs of the
check and its code (9-12); and the vectors of the clean text form's cleaner (Annex C). A key digest in them stands for
a Business Key: it is the SHA-256 of the test key's JWK thumbprint input (RFC 7638), since the vectors make no
Business Key. The vectors of the check of a part (9-13) are `packages/obt-checker/fixtures/part-vectors.json`: the
`deliver` of A.8 signed again with a test key, parts files, the codes the receiver kept, the answers of the key check
they stand for, and each part's code. Part 6 clause 6.8 says what a checker does with them.

Version 1 (draft): `step-vectors.json` also holds steps of version 1 (the header's `typ` is `obt-step-1+jwt`, 6.1-06):
the steps of Annex A as version 1 steps, the vectors of the rules that version 1 adds, and, under a name that starts
with `version 0:`, the step of the vector before it as a version 0 step, with the answer of version 0. The file's member
`versions` says so. The other vector files of version 1 are in `packages/obt-checker/fixtures/`, each made by the
editors' makers (not published), with every expectation written by hand:

- `got-vectors.json`: got notes (7.1), the inputs of their check, and its code.
- `deal-vectors.json`: whole version 1 deals as one business's record (clause 8), and the state the record gives.
- `invoice-vectors.json`: an invoice's receipt held against the agreement of a deal, and the code of the check before
  a bank transfer (8.3-09).
- `pay-to-vectors.json`: whole deals as the buyer's record, and the `token` entries the buyer's software may pay
  (8.3-09).
- `deal-file-vectors.json`: deal files (Annex J), and what a third party reads from each.

Version 1 (draft): `door-vectors.json`, in the same folder, holds the vectors of the door file (Part 4 clause 5.4). Part
6 clause 6.8 says what a checker does with each file.

## Annex F (informative): edge cases

| Case | Answer |
| --- | --- |
| Both sides send a step at the same time | Each answers the step it saw; the deal closes only at an `accept` of the other side's step that reaches its signer while that step is open (8.2, 8.3-01) |
| Two `accept`s cross, each of the other side's step | The one its receiver got first is the agreement, when the step it names was still open; got at the same recorded time, neither is, and the two sides start again (8.3-04) |
| A third business signs an `accept` of a step addressed to another | No agreement: an answer's `from` is the answered step's `to` (8.1-01) |
| An `accept` of version 1 after version 3 was proposed | No agreement when the accept's sender had got version 3 before its accept reached the signer: version 1 closed then (8.2-02) |
| An `accept` dated before the `until`, received after it | No agreement: a step counts when its receiver got it, whatever its `iat` says (8.2-01) |
| A step accepted after its `until` | No agreement (8.2-02) |
| The same terms in two deals | Two `deal` identifiers: two agreements |
| A term the mandate does not name | The software stops and a person decides in the business's own software; the next step is signed the same way (Part 2) |
| The seller's standard terms change | A new document, so a new digest; an order names the version its buyer was given |
| The terms document is lost | The step proves only its digest; each side keeps its own documents (7-04) |
| A file is opened and saved again | Another version: its bytes change, so its digest does (6.3) |
| A compare or redline tool's file | A file like any other: a checker checks the signature and that the file in hand has the digest; it never opens the file |
| What law applies where the steps say nothing | OBT does not say (8.5-03) |
| An invoice that does not match the agreement | Version 0 does not check it (8.6-03) |
| A side ends the deal | A `decline`: the deal ends with a signed record, not with silence (8.3-05) |
| An order over a standing step whose `until` has passed | No agreement (8.3-01) |
| The seller publishes new standard terms | A new `standing` step; an order names the one it took |
| A session goes past its cap | The part past the cap has no agreement: the seller stops, or the buyer signs a new order (8.3-06) |
| A payment in a stablecoin or another token | As the terms allow, named by its network and asset, and paid only to the seller's `pay_to` (5.3-20, 8.3-07); the invoice and its receipt stay in an ISO 4217 currency (12-07) |
| A central list of every business's terms | None: each seller publishes its own `standing` steps, and each side keeps the bytes it signed over |
| The seller changes its price before the `until` | Status 0x0C and a new standing step; a seller with no status entry is bound until the `until` (10-07) |
| The seller ends a standing offer | Status 0x01; an order the seller gets while an earlier list that shows 0x00 is still in force stays an agreement, so a short `ttl` ends it sooner (10-05) |
| `terms_uri` names a web page built again at each deploy | Not allowed: the step names one file, and the page is made from it (7-06) |
| A file that names `obt-text-1` and is not its own clean form | Refused (C-03) |
| A copy of a text whose editor or mail program changed it | The holder cleans it (Annex C): the same bytes come back, so the same digest |
| An offer to a standing step marked `negotiable` `false` | It closes nothing; the seller may answer with a `decline`, with the same terms again, or not at all (8.1-05) |
| The buyer's person is away while a quote is open | The software asks for more time with no reason (8.4); if no person approves before the `until`, it signs nothing (Part 2 clause 11) |
| A quote in a sealed round sent before the close, or with no sealed step | Not in the round (11-04) |
| A seller in a sealed round never opens its sealed step | It is out of the round (clause 11) |
| A `deliver` before the agreement, or over a step that made no agreement | Refused (9-07) |
| A second `deliver` in a deal that is no session, or a second `confirm` of one `deliver` | Refused (8.7-01, 8.7-02). Version 1 (draft): a `deliver` with `quantity` may follow another, up to the agreed `quantity` (8.7-07) |
| The buyer never confirms | The record shows a delivery the seller stated, not confirmed (8.7-02) |
| The buyer disputes a delivery | Outside the steps in version 0 (8.7-05) |
| A `deliver` the buyer got after `deliver_by` | A late delivery, by the buyer's receive time, never by the `deliver`'s `iat` (8.7-03) |
| A session | Its `deliver`s are its statements, one for each invoice of units used (8.7-04, 12-10) |
| A session's units found after their period's statement | Corrected outside the steps: a credit note or a debit note, with its receipt (12-11) |
| A payment channel whose rule makes the seller take money in the middle of a month | In `after`, that taking ends a period: a statement and an invoice for it (12-09) |
| A statement whose total is above the cap, or whose period starts before the last one ended | Refused (12-10, 9-07) |
| An order whose `rail_ref` the seller holds for another deal | Refused (12-13) |
| A party that serves a seller's standing step names another account for the payment | The buyer's software pays only to the `pay_to` the seller signed (8.3-07) |
| An order that names another `pay_to` than its standing step | Refused (5.5-05, 9-06) |
| A `deliver` names parts, and the parts file did not come with it | Each part is `part_not_held`; the step passes or fails as any `deliver` (9-13, 8.8-04) |
| A part note arrives after its `exp`, or after the subcontractor's key ended | The part fails (`part_expired`, `part_key_not_valid`), and no new note mends it: the `deliver` holds its `parts` for good (8.8-08) |
| A subcontractor renews its Business Key after it signed its note | The note names the old key; it holds while that key was valid at the moment of 9-13 |
| The seller renewed its key before its deal with the buyer began | Notes made to the old key fail (`part_not_for_the_seller`) unless the receiver's record holds that key for the seller (8.7-06); the subcontractors sign new notes before the `deliver` |
| A session's statement names parts | Refused: a statement carries no `parts` (5.4 C9) |
| A `deliver_by` before the step's `until`, or before the agreement | Not refused: the delivery is then late from the start (8.7-03). The business's software reads it before it agrees (9-11) |
| A subcontractor's own deal with the seller had no deal steps | It has no `deliver` for `for`, and gives no note in version 0 (8.8-07) |
| A session order over a standing step with no `settles`, or with a mode the standing step does not list | Refused (5.5-08) |
| A session's payment over x402 | It names the deal in Part 4's `OBT-Deal` field, never inside the x402 payload (Annex I) |

## Annex G (normative): conformance statement

Software that signs steps for a business states, per version:

- the kinds it signs;
- whether it signs with an Agent Permit's key;
- whether it takes part in sealed rounds and gives more time;
- whether its standing steps name a status entry, and where the list is hosted.

A checker states which steps of clause 9 it takes, and whether it checks the clean text form (Annex C). A tool that
only carries steps states which calls of Annex B it has.

Version 1 (draft): A checker also states which versions of a step it takes (6.1-07), and a business names the versions
it takes in its door file (6.1-09).

## Annex H (informative): mapping to standards

| Standard | What it gives |
| --- | --- |
| JWS (RFC 7515), ES256 | The step's signature, by the same key as the Business Key's holder key binding |
| A2A | A step travels in an A2A extension's typed metadata (Part 4): level 3 |
| x402 and other payment rails | A payment names the deal it pays; OBT checks no payment |
| UCP (an agent checkout protocol), with AP2 for the payment | Level 1: the `order` travels with the checkout request (Part 4), and the payment's own mandates stay AP2's |
| EN 16931 | An invoice names the agreement in its receipt's `deal_steps`, and in its contract reference (BT-12) or its purchase order reference (BT-13) where a step digest fits; a session's lines in BT-129, BT-130 and BT-146 |
| CAIP-19 | A token's network and asset in `payment_methods` |
| UN/ECE Recommendation 20 | The `unit` of a unit price |
| Token Status List | The status of a standing step (clause 10) |
| Qualified electronic signature (eIDAS) | Version 0.5: where the law asks a text to be signed by more than a business's key, the same step carries a qualified signature |

Version 0.5 also adds a step signed by a person for the business, and says who may sign for a company.

## Annex I (informative): how a payment names its deal

**Future:** a working minimum, to be completed with discussion groups.

Each payment of a session names the deal, and nothing else of OBT (12-02). This annex says where, for each means of
5.3-20. It adds no check: OBT checks no payment and moves no money (4-02). The reference lets the seller's software
count a payment to its session (12-03), and lets a later reader pair a payment with the agreement that the invoice
names (8.6-01).

### I.1 One value, two written forms

| Form | What it is | Length | For |
| --- | --- | --- | --- |
| The step form | The 22 base64url characters of `deal`, as a step carries them (5.3-02) | 22 | A channel that keeps upper and lower case and takes `-` and `_` |
| The bank form | `OBT`, then the 32 hexadecimal digits of the same 16 bytes, in upper case | 35 | A channel limited to the SEPA Latin character set |

The character set that every payment service provider in SEPA supports has no `_`, and a reference there may not start
or end with `/` [i.6]. The step form can hold `_`, and two step forms that differ only in the case of a letter are two
values. The bank form has neither problem: a reader takes its digits in either case and compares the 16 bytes. Its
length, 35, is the most that `EndToEndId` takes.

For example, the deal of Annex A.4 has the step form `9-WR9KcrU3P9d2bFdjEljA` and the bank form
`OBTF7E591F4A72B5373FD7766C57631258C`.

### I.2 Where, for each means

| Means (5.3-20) | Where the payment names the deal | Form |
| --- | --- | --- |
| `token`, paid in an HTTP call (x402 [i.7], or another protocol over HTTP) | In the request field `OBT-Deal` of the call that carries the payment (Part 4 OBT-PRS-5.1-04). Nothing of OBT is written on a chain | Step form |
| `card` | In the call that starts the payment (an agent checkout call, Part 4). This annex names no field of a card network's own messages | Step form |
| `bank_transfer` (a SEPA credit transfer, instant or not) | In the unstructured remittance information (`Ustrd`), alone or beside other text. For a deal paid once it may instead be the end-to-end identification (`EndToEndId`), which it fills exactly; never for a session, since that identification is one for each transfer [i.6] | Bank form |
| `direct_debit` | In the remittance information that the creditor gives with the collection | Bank form |
| `token`, over a channel or an authorisation the order names in `rail_ref` (12-13) | Nowhere: the channel itself is the session's | None |

The receiver of a token payment is the `pay_to` of the agreed terms (8.3-07). In two schemes of x402 [i.7]:

- `exact`: the `payTo` of the payment requirements, to which settlement "MUST produce exactly one identifiable transfer
  of `amount` of `asset`" (its scheme file, "Transfer correctness", a requirement of the facilitator-submitted methods). A `payTo` that is a word for an account ("Recipient
  wallet address or role constant", x402 clause 5.1.2) is no `pay_to`. A split leg (`extra.splits`) goes to another
  recipient: it is no payment to `pay_to`.
- `batch-settlement` (EVM): the `receiver` of the channel's `ChannelConfig`, since "`settle` sweeps all
  claimed-but-unsettled funds to the `receiver` in one transfer", and the channel's id is `EIP712Hash(ChannelConfig)`.
  With that id as `rail_ref`, the buyer's software checks that the config it hashes names `pay_to` as its `receiver`
  before it locks money in the channel.

An `eip155` address is written in mixed case as a checksum in x402 (EIP-55), and in lower case in `pay_to`. The two
are compared on their hexadecimal digits, whatever the case. The chain of `pay_to` is compared with the rail's CAIP-2
`network`.

### I.3 What the seller's software does with it

The seller's software counts a payment that names a deal it holds to that deal's session, and a payment over a channel
that an order names in `rail_ref` to that order's session. The deal is no secret (I.4), so the software counts to a
session only a payment it ties to the session's payer:

- one over the channel or authorisation `rail_ref` names;
- one from the token address or the account of a payment made in the call that presented the order (Part 4); or
- one from an account the seller already ties to that payer (the account of an earlier payment of the payer that the
  seller matched, or one the terms name).

So a bank transfer with no `rail_ref`, in `before` or in `after`, counts only from such an account.

A payment that names the deal from elsewhere is outside the session, and the seller treats it as any payment it cannot
match, until it ties that account to the payer by its own means. A payment that names no deal, or a deal the seller
does not hold, is outside OBT: the seller treats it as any payment it cannot match.

### I.4 Privacy

The reference is a random value (5.3-02). It names no business and no term. A person who sees it on a bank statement
learns only that two payments belong together. OBT writes nothing on a public chain, so it does not link the payments
of one session in public. A value a payer writes in public on a chain (a memo, a ledger's invoice field) never holds
the deal. A `rail_ref` is the rail's own identifier: OBT adds nothing to it, and makes nothing of the rail from the
deal (12-13).

### I.5 What later versions settle

- How a checker reads a rail's own record of the money the seller took, to compare it with the statements (12-06).
- Which field is the receiver in the other schemes and rails (x402's `upto` and `auth-capture`, and other protocols):
  this annex has not read them.
- Whether a structured creditor reference (ISO 11649) can hold the value; this annex uses the unstructured text only.
- The SEPA direct debit guideline, which this annex has not read yet: the row above assumes the character set and the
  remittance element of a credit transfer.
- Whether to name a field of a payment service provider's own interface for a card.

## Annex J (normative, version 1, draft): the deal file

**Version 1 (draft):** A deal file changes no step.

| Id | Requirement |
| --- | --- |
| OBT-TRM-J-01 | Version 1 (draft): A deal file is one business's record of one version 1 deal (7-04), in a form that a third party reads: the steps, when the business got or sent each, the other side's got notes and refusal notes for the steps it sent (7.1, 7.2), and the facts of its record that no step holds. It is the record that a third party relies on (9-03, 9-07). No one signs the file: each step and each note in it carries its own signature. Version 1 (draft): that a key or a permit was valid when its step was got is the business's own word. The file holds the key and the permit as got, never their status at that time. |
| OBT-TRM-J-02 | Version 1 (draft): A deal file shall be a JSON object with exactly the members `form` (the text `obt-deal-file-draft-1`), `own` (a list of 1 or more texts: the key digests of the Business Keys of the business whose record it is), when there `keys` and `permits` (lists of texts: the Business Keys and the Agent Permits that the business checked the steps and the got notes of the file with, each in the form in which it got or made it, a key or a permit, each without a KB-JWT; of two texts with one digest, the first shall be read; 7-04), `entries` (the record: a list of entries, each with members of the table below only, in the order of their times: no entry's `at` is before the `at` of the entry before it) and, when there, `cancels`: a list of 1 to 64 objects, each with exactly `note` (a cancel note, Part 2 OBT-PMT-9.1-01), `got` (the receiver's got note that names it, 7-25) and, both or neither, `sentAt` and `notedAt` (the business's own call around that word, as 7-13 has them). It shall name no group of keys of one business: a reader shall take those from the Business Keys it holds and checked (8.7-06). A reader shall refuse a file, or an entry, with a member that the present document does not name (`sameBusiness` among them), as 5.1-02 has it for a step's payload, and a file whose entries are not in the order of their times (`bad_file`). |
| OBT-TRM-J-03 | Version 1 (draft): Every reader shall take at most 1024 entries, 16 keys in `own`, 64 texts in each of `keys` and `permits`, 64 entries in `cancels`, and 65 536 characters in a step, a got note, a refusal note, a cancel note, a key, a permit, a `permitStatus` or a `standingStatus` (the reference reader's `DEAL_FILE_LIMITS`), so that one file reads the same everywhere. A file that is not in the form of J-02, or that is over these limits, shall be refused (`bad_file`), and nothing of it shall be read. |
| OBT-TRM-J-04 | Version 1 (draft): A reader shall check each step of the file as a third party does (clause 9). It shall check a step the business got, with the facts of the business's record that the file holds up to that entry, at the entry's `at` (its receive time, or, for an entry marked `refused`, its arrival time). It shall check a step the business sent, with the facts of the other side's record as far as the file shows them, at the `at` of the other side's got note, or at `reached`, or else at the send time. It shall find the key or the permit that signed a step or a got note in the file's `keys` and `permits` first, then in what it holds (6.4-03). It shall check each got note as 7-12 says for a third party, with that key or permit for the note's `at`, and hold the note's `at` to be not before the entry's `at` by more than 300 seconds. Version 1 (draft): it shall check a refusal note the same way, as 7-18 says, and 7-19 then decides whether a got note beside it counts. It shall name, for each step, whose word the time of its receiver is: `record` (the business's own, for a step it got: a receive time, or the arrival time of a step it refused), `got_note` (the other side's signed note), `claimed` (the business's word, with no note), `none` (no time of the other side). For the step that made the agreement, it shall name whose word that time rests on (`deliver`, `confirm`, `got_note`, `claimed`, `record`) and the key that signed it. It shall also name what decides that agreement and is the word of the business alone (`whole`: that the file holds every step; `got_times`: when it got the other side's steps; `outside_facts`: a fact that no step holds). An agreement that rests on a fact of 9-07 that the file does not hold (`answeredSignerValid`) is undecided (9-07). |
| OBT-TRM-J-05 | Version 1 (draft): A reader refuses no deal from a file. It names what it holds against the file, by entry, with one code of the list below; a file with none is `ok`. A file from outside never makes a reader stop with an error of its own. |
| OBT-TRM-J-06 | Version 1 (draft): A business gives its deal file, or steps of it, only to a party it chooses, for that party's own reading. It gives it to no register, and the present document names no place where deal files are kept. The keys in a file show what each holder disclosed to the business, and no more. [PRIV] |
| OBT-TRM-J-07 | Version 1 (draft): A deal file as a text shall be I-JSON (RFC 7493), as 5.1-01 says for a step's payload. **[open: build]**: its media type. |

The entries of a deal file (version 1, draft):

| Member | Presence | Value |
| --- | --- | --- |
| `step` | M | A step of the deal, in the compact form in which the business got it or sent it (6.2-02). |
| `at` | M | A whole number from 0: when the business got the step, or sent it, on its own clock (7-04). For a step the business got and took, its receive time (7-11); for an entry marked `refused`, its arrival time, never a receive time. |
| `got` | O | For a step the business sent: the other side's got note for it (7.1), in compact form. |
| `reached` | O | For a step the business sent: when the other side got it, as the business's record holds it. With `got`, it is the note's `at`. |
| `notedAt` | O | Version 1 (draft): With `got` only: when the business got the answer that carried the got note, on its own clock, a NumericDate not before `at` (7-13, 7-19). |
| `refusedNote` | O | Version 1 (draft): For a step the business sent: the other side's refusal note for it (7.2), in compact form. With `got` too, the note the business got first decides (7-19). |
| `refusalNotedAt` | O | Version 1 (draft): With `refusedNote` only: when the business got the answer that carried the refusal note, on its own clock, a NumericDate not before `at` (7-19). |
| `refused` | O | For a step the business got: `true` when its check refused it only because it came late (the late codes, 8.2-02). The entry's `at` is then the time the step arrived (7-04). |
| `standingInForce`, `railRefHeld`, `answeredSignerValid` | O | `true` or `false`: facts of the record that no step holds and that 9-07 reads (10-05, 12-13, and the validity of the signer of the step answered). |
| `permitStatus` | O | Version 1 (draft): For a step signed under a permit (9-04): the permit's status list token that the receiver read in its check of the step, in compact form (Part 2 OBT-PMT-8.4-01). A reader holds the permit's status at the step's receive time to it: a list in force then binds until its `exp`, whatever a later list shows, and a list issued later that shows the permit valid is read too (Part 2 OBT-PMT-9-01: an invalid permit never becomes valid again). The receive time is the business's own word, so a third party relies on it only with the step's time stamp (7-07). **[open: build]**: a kept list for a got note or a refusal note signed under a permit. |
| `standingStatus` | O | Version 1 (draft): For an `order` or an `offer` over a standing step that names a status entry (10-01): the seller's status list token that was in force when the seller got it (10-05), in compact form. A reader computes 10-05 from it, and reads `standingInForce` only for an entry that holds no `standingStatus`; a list issued after that time does not count. |

What a reader holds against a file (J-05; the reference reader's `REPLAY_PROBLEMS`, version 1, draft):

| Code | The reader found |
| --- | --- |
| `bad_file` | The file is not in its form, its entries are not in the order of their times, or it is over the limits (J-02, J-03). |
| `step_refused` | The check refuses a step of the file, and not only because it came late. |
| `step_twice` | The file holds a step a second time: nothing of that entry is read. |
| `signer_ended` | The key or the permit that signed a step had ended when its receiver got it (9-03, 9-04). |
| `late_not_marked` | A step the business got came late by its check, and the entry does not say `refused`. |
| `marked_late` | The entry says `refused`, and the check passes the step. |
| `note_on_got_step` | A got note or a refusal note on a step the business got: a note is for a step it sent. |
| `note_refused` | The got note does not pass 7-12, or its key or permit had ended at the note's `at`. |
| `refusal_note_refused` | The refusal note does not pass 7-18, or its key or permit had ended at the note's `at`. |
| `got_after_final_refusal` | The entry holds a got note beside a refusal note whose code is `final`, and the business got the refusal note first (or both at one time); or one whose code is `again`, got after the got note: the got note does not count (7-19). |
| `reached_before_send` | The other side is said to have got a step before the business sent it. |
| `reached_not_as_note` | `reached` is not the `at` of the got note. |
| `not_recorded` | The record cannot hold the step (it is of another version, or comes out of the order of the deal). |
| `standing_status_refused` | The entry's `standingStatus` is not a status list of the standing step's seller that 10-02 lets a reader read (its form, its signature by the holder key of the Business Key that the standing step's `from` names, its times): 10-05 is not computed, and `standingInForce` is not read either. |
| `kept_list_out_of_place` | The entry holds `permitStatus` for a step that no permit signed, or `standingStatus` for a step that is not an `order` or an `offer` over a standing step that names a status entry: that member is not read, and the rest of the entry is. |
| `cancel_refused` | A cancel note of `cancels` does not pass Part 2 OBT-PMT-9.1-01 and 9.1-03 at the time of the receiver's word (its form, its signature by the holder key of its business, that key valid then, its `iat` not more than 300 seconds after that time). It names its place in `cancels`. |
| `cancel_word_refused` | The got note of an entry of `cancels` does not pass 7-25 (its form, the cancel note it names, its parties, its signer, its time against the business's call). It names its place in `cancels`. |
| `after_cancel_note` | A step under a permit that its receiver got AFTER the time of that receiver's word (7-25) for a cancel note of that permit, signed by the business the permit is of (Part 2 OBT-PMT-9.1-02): the step is not of the record, and no agreement comes from it (Part 2 OBT-PMT-8.4-01). A step got in the same second as the word stands: the record cannot show it came after. |

NOTE (version 1, draft): A list in a deal file is the seller's own signature. In the seller's own file, a list it
signed later with an earlier `iat` cannot be told apart from the one it served then. The buyer's proof is the list it
read before it ordered (10-06), kept in its own file as `standingStatus`. A list that shows the standing step not in
force makes the order no agreement (`standing_not_in_force`, a `step_refused`).

## History

| Version | Date | Change |
| --- | --- | --- |
| outline | 3 December 2026 | First outline: one signed object for any terms, the deal step; the agreement; the three levels of a sale; three worked deals; a generic adapter for tools. |
| outline | 3 December 2026 | The standing step (a seller's terms for anyone) and the order that takes it as the agreement. Payments and sessions (one order with a unit price, a unit and a cap; one summary invoice; OBT checks no payment). Any payment means, a stablecoin among them, with the invoice in an ISO 4217 currency. A fourth worked deal, a stream paid by the minute. |
| outline | 3 December 2026 | Pay per use named as its own pattern, with the order of its checks and the limits a private mandate holds for it. A standing step's labels (`terms_name`, `terms_version`), one file for each version at `terms_uri`, and an optional status entry with Part 3's values (0x01 cancelled, 0x0C replaced): an order received after the list shows the change is no agreement. A token named by its network and asset (CAIP-19 or ISO 24165). The form `obt-text-1` a step may name, which a checker tests. Annex B's fifth call, "clean", and a seller's terms page. Annex C, the clean text form. |
| outline | 3 December 2026 | The agreement's rules: only the business a step was addressed to answers it. A standing step has no deal, and each order over it starts its own. A step answers the latest open step, and a deal has one agreement. Times are NumericDate, and an answer counts when received. The terms digest is `sha256:` and base64url over the stored bytes. Plain members are agreed terms. A step names its permit, and its `until` is inside the permit's. An order over a standing step repeats its terms, currency, law and price. A session names its payer, one per deal, and money in another unit is counted at the terms' rate. Annex C: a seller's terms page is made from its clean file and shows its digest. |
| outline | 3 December 2026 | `negotiable`: a `standing` step or a `quote` may say that the seller takes no `offer` on its terms, so an agent does not spend rounds on it. |
| v0 working draft | 4 December 2026 | First normative text, from the outline. Every member has one exact form and a requirement id, and every list a top length and an order. The kinds are a closed list (a new kind, `sealed`). The presence of each member is set by kind. Prices are before VAT, a standing step is priced by `unit_price` and `unit`, and an order takes one of three forms (a total, a purchase by quantity, a session). The header (`typ` `obt-step+jwt`, `alg` `ES256`, no key in it) and how a receiver finds the key. The step digest is over the signing input, and the terms digest over the stored bytes. Who answers which step, when a step is open, the agreement (one per deal) and crossing accepts. More time with no reason, what an invoice names, and the check in twelve steps. The status of a standing step signed with the seller's holder key, sealed offers, and the session's money and its summary invoice. Annex C is normative. Annex D: the field form for a later proof over BN254, with `commitment` reserved. Annex E: the schema and the example deals as payloads. Tokens are named by CAIP-19 only. |
| v0 working draft | 4 December 2026 | A note under 5.2: Part 12 (an outline) plans two more kinds, `deliver` and `confirm`, and a member `deliver_by`, which are not part of version 0. Annex A's title says six deals. |
| v0 working draft | 4 December 2026 | Receive times decide: a proposal closes when the other side gets its signer's later step, never at a send time (8.2-02, 8.2-03, 4.4). Of crossing accepts, the one got first agrees (8.3-04). An order over a standing step agrees while a list that shows 0x00 is in force (10-05, 9-07). 8.1-01 and 9-06 name the exception of 8.1-02. The plain member wins over a terms document that states another value (8.5-01). A refused offer under `negotiable` closes nothing (8.1-05). A step's `until` is within its key's `exp` (7-08, 9-03), and a later checker of a permit relies on the receiver's record (9-04). 12-04: the invoice names the agreement. 12-06: the payments' rounding. The clause 12 NOTE cites Part 2 11-06. E.1 names 5.3-13, 5.3-15 and C4 as a checker's own. Annex A.3's refs, Annex B and Annex F. |
| v0 working draft | 4 December 2026 | Delivery in version 0: two more kinds, `deliver` (the seller, over the step that made the agreement, one per deal) and `confirm` (the buyer, over the `deliver`, one per deal). Also the member `deliver_by` (in a quote, an offer or an order, never in an order over a standing step). It touches clause 8.7, 5.2, 5.3-30, 5.4 (two columns, C8), 9-06, 9-07, Annex D (kinds 9 and 10, position 26, 57 elements), E.2, A.3 and its two new example steps, and Annex F. 6.5-01 and 6.4-03 point to Part 4's bindings and to Part 1 OBT-KEY-6.1-01, with no open point left. 7-01: the software that signs may be an outside agent's. 8.1-05: the seller may also decline. Annex I (informative, a working minimum): how each payment means names its deal, with a bank form of `deal` for SEPA. |
| v0 working draft | 4 December 2026 | The check of a step is built: 9-12 lists the reference checker's codes by row, E.3 names its signed vectors, C-05 its cleaner. 5.3-23: a step is valid before its `until` and closed at it. 9-02 names 11-01. 9-06 names 8.7-04 and reads the answered step as the checker holds it. 9-07 names 8.1-04, and a receiver that lacks a fact of its record has not checked the step. 9-10 names 5.4 C7. |
| v0 working draft | 4 December 2026 | 5.3-13 and 5.3-15: `currency` and `unit` are read against the EN 16931 lists of edition v17b (the receipt's code list file for currencies, `signed-terms-v0/en16931-units.json` for units), not by their form alone. The reference checker reads them (row 9-02). |
| v0 working draft | 4 December 2026 | 12-04: a session's invoices are those the invoicing rules of the supply ask (Directive Art. 219a). One summary invoice per calendar month only where those rules allow it, under that State's conditions (Art. 223 and its second paragraph; Part 7 clause 7 for Portugal). NOTE 2 of clause 12: a unit is paid after it is used, and a payment before it is a payment on account (Arts. 65, 220). A.4 says its buyer is a business in another Member State, with its invoice date. |
| v0 working draft | 4 December 2026 | Sessions are paid in one of three ways, named by the new member `settles` (5.3-31): `each_unit`, `before` or `after` (12-09). A standing step lists the ways its seller takes, and a session order names one (5.5-08). A session's `deliver` is its statement of one period: `period_start` and `period_end` (5.3-33), `quantity`, the agreement's unit, unit price and currency, `amount` and `total` (5.3-34), all or none (5.4 C9; 12-10). One statement for each invoice of units used, and the invoice agrees with it (12-05). In `after`, each taking of money by the seller ends a period. A late unit is corrected by a credit or debit note (12-11). One `confirm` for each statement (12-12, 8.7-02). In a `deliver` and a `confirm` the seller and the buyer are the businesses, so a renewed key still holds (8.7-06). Whether a deal is a session is read from the agreed terms (9-07). `rail_ref` (5.3-32, 12-13): the rail's own identifier of the session's channel, one per deal. OBT makes nothing of the rail from the deal. 12-06: the payer signs a ceiling, not a total, so the invoices are at most the last ceiling. 12-04: Art. 223 asks every Member State to allow a summary invoice for a calendar month. NOTE 2: Art. 220(1) point 5 only. Annex I: the paragraph on x402's `payment-identifier` is gone (it put the deal inside x402's own payload, against Part 4 OBT-PRS-5.1-04, and a stranger who knew the deal could use the next identifier first). In Annex I, a payment over a channel named in `rail_ref` needs no deal reference. Annex A.4 has a statement and a confirm. New A.7 (`after`, over a payment channel). Annex D: 63 elements. 9-03 and 9-04: a checker that lacks the key's `exp` or the permit's `adm_exp` has not checked the step. 9-12: a result says whether it made every row that applies, and which rows it did not make. "One summary invoice" is no longer stated as a rule (3.1, 4.5, 8.6-03). |
| v0 working draft | 4 December 2026 | The seller signs where it takes a token price: `pay_to` (5.3-20), a CAIP-10 account id on the chain of the entry's `asset`, in every `token` entry, and the order repeats it (5.5-05). The buyer's software sends or locks a token payment only to that account, after an agreement it checked, and a bank transfer only to the account of an invoice whose receipt it checked (8.3-07). 4-02 says a `pay_to` moves no money. A party that serves a seller's standing step and names its own account is a threat with its control (clause 13). Card and direct debit payments stay open. Clause 14: a `pay_to` ties a business to a public account. Annex I.2: the receiver in x402's `exact` and `batch-settlement`. Annex D: 79 elements. Annexes A, E and F follow. |
| v0 working draft | 4 December 2026 | 5.1-03: a JSON number is an integer, with no fraction part, no exponent and no `-0`. The reference checker does not read the spelling. 5.1-04 names the period dates. 9-06: 8.7-01 holds for a `deliver` in place of 8.1-01, and 5.5-05 and C4 for an `order`. 9-07: over the receiver's own `accept`, the `deliver` is the seller's statement that it made the agreement. 9-11: the members of a request for more time are not checked. E.3: the vector generator is the editors' and is not published. |
| v0 working draft | 5 December 2026 | Clause 13: an order over a standing step has no signed answer, so a buyer cannot show that the seller got it; named as open, with what shows it later. |
| v0 working draft | 5 December 2026 | The parts of a delivery (new 8.8): a delivery can name the businesses that made parts of it, and no step names the deal a business is a part of. A `deliver` that is no statement may name, in `parts` (5.3-35), the part notes of its subcontractors by their part digests (8.8-03). The pointer goes down only. Core: 8.8-01 to 8.8-04, 5.4 C9 (a statement carries no `parts`), 9-02 (`parts` read for its form only). Working minimum: the part note (8.8-05 to 8.8-07: its header, members, holder key only, the subcontractor's duties), the parts file (8.8-08), keeping (8.8-09), and the check of a part (9-13) with nine codes beside the step's code. Scope, 3.1 (subcontractor, part note, part digest, parts file), clauses 13 and 14, Annex A (A.8, eight deals), Annex B, D (`parts` at 32: 81 elements), E.1 (two new schemas) and F follow. |
| v0 working draft | 5 December 2026 | 8.3-07: the buyer's software also pays after its own `accept` of the seller's quote or offer, sent while that step was open by its own record (a late accept is its risk). 8.3-08 (new): the seller's software accepts a step, or takes an order, that names a `pay_to` only for an account it takes money on. 8.3-06 and 12-03: a session's payment counts by the units it pays; 12-09: a taking after `until` pays only units used before it, and ends the last period. 8.7-06: an equal `vat_id` alone joins two keys only when no other identifier that both show differs. 9-02: a statement's `period_end` is not after its `iat` (12-11). 9-07: the open check reads only the checker's own proposal; a `deliver` over the receiver's own `accept`, or over its own `order` on a standing step it holds, is the seller's statement that it made the agreement, at the time the receiver sent that step. 9-12: 9-10 is never a row not made, and a receiver whose record lacks a fact gets `no_record`. 12-04: Directive Art. 223's summary invoice is told as what the Directive asks of each Member State, not as a rule of OBT. 8.3-05: a `decline` answers only a step that 5.2 lets it answer. 12-10: the receiver reads `period_end` by its own clock, with no tolerance; the seller's duty is stated with "shall". 5.3-28 names no product (the NOTE of 5.3 keeps its example). 4.5: a session over a standing step is a sale of level 1. 5.5-05: a session order over a standing step carries `settles`, and `rail_ref` when the rail has one. Annex A.4: the invoice names the agreement; A.7: the buyer locks money only after the order is the agreement. Annex I.2: a lower-case `pay_to` and an EIP-55 `payTo` compare on their hexadecimal digits. Annex I.3: which payments tie to a session's payer, a bank transfer with no `rail_ref` among them. 3.1: a plain member names the time of delivery. Annex E.3 names the part vectors. 9-13 rule 7 names the identifiers that make two sides other businesses (`tax_id`, `euid`, `lei`; two VAT numbers that differ do not), and 8.7-06 likewise; a receiver's own keys are one business only when its record names them as one group. 9-06: the answered step and the steps a record holds are held to 9-01 and 9-02 again. 9-07: a `deliver` and a `confirm` ask nothing of "open". 9-12: the order of the agreement rule and the statement rules. 8.8 has two sub-clauses, 8.8.1 (core) and 8.8.2 (a working minimum, marked Future), and 9-13 is in its own sub-clause 9.1, marked Future. |
| v0 working draft | 5 December 2026 | Foreword: the list of the family names Part 12, Track Record. |
| v0 working draft | 5 December 2026 | Words that say what version 0 does not stop: 4.4 (a first proposal cannot be withdrawn, and no step cancels an agreed order); clause 13 marks as open that no signed word shows when a step was got, that a permit names no amount and no account, that the caller of a sealed round holds its record, and that no step ends a session early. 8.3-07: a bank transfer goes only to an invoice of the deal's seller, matched as 8.7-06 says. The NOTE under clause 12: a replaced standing step changes no agreed order; what stops is the buyer's software. 4.4: a first proposal stays open until its `until` passes or until it is answered. Clause 9's lead names 9-01 to 9-12. 9-06: every step, a first step too, is refused when it was got at or after its own `until` (`step_expired`, in 9-12's table); the steps a checker holds are held to their header again, and the rows their codes are reported under are named. 9-07 reads the receiver's own proposal. 8.7-06: a `vat_id` of one key equal to a `tax_id` of the other, as 9-13 rule 7. 9-13: a checker that is not the receiver gives a part the receiver's kept code, and makes no rule of it. |
| v0 working draft | 7 December 2026 | 9-03 and 9-04: the key or the permit that signed a step was checked with every step but the key binding. Beside a deal step, a key's KB-JWT is read for its form only, and OBT-KEY-8-04 is not applied. A checker that holds no such key or permit refuses the step (`no_key`, `no_permit`). |
| v1 working draft | 7 December 2026 | Version 1 of a step, a draft; no version 0 row changes. 6.1-06 to 6.1-09: the `typ` names the version (`obt-step+jwt` is version 0, `obt-step-1+jwt` version 1, served as `application/obt-step-1+jwt`), a step is checked whole by the rules of its version, one deal has one version (`version_mixed`), and a first step uses a version that the receiver's door file names (`takes.versions`, Part 4). 8.2-02 and 8.2-03: in a version 1 deal an `iat` orders the steps of one business (then the step digest), a proposal closes when the key or the permit that signed it ends, and a step refused only because it came late (the late codes) arrived, is kept with its arrival time, and closes what an arrival closes; it is not taken, has no receive time and no got note, and its sender learns that it came late from the late code (8.2-03, 7-13). 8.3-01: an order got at or after its standing step's `until` is refused `answered_expired`, a late code, and kept as late: no agreement, not open in the seller's record, no `accept` of it, and it stays in the buyer's record as its proposal; a NOTE on an accept after the business's own answer; 8.3-04: a decline and an accept got at one time make no agreement. Clause 9: a step dated after its receive time by more than 300 seconds (`iat_in_future`), an order that ends after its standing step (`until_after_standing`), a step after a `decline` that ended the deal (`deal_declined`), an answer to a step whose key or permit was no longer valid (`answered_signer_cancelled`; an agreement that rests on that fact is undecided until the record holds it), a second `sealed` step (`second_sealed`), and an opening before the close (`opened_early`); the seven codes (these six and `version_mixed`) join their rows of the table of 9-12; each code has the word `again` or `final`, with a NOTE on `not_in_round`. New 7.1, the got note (`obt-got+jwt`): the receiver's signed word that it took a step, and when, given by a receiver that serves a door file; a refused step, a late one included, is not taken and gets no note, and is kept with its arrival time; a receive time is the time of the call in whole seconds, rounded down, and for a collected step the time the collector got the answer (7-15); the rows that read its time; Part 2 gains the act `got`. 8.3-09: two checks before a payment that refuse no step: an invoice of the deal's seller, of this agreement and in its currency, with no amount rule; a token payment only to a `pay_to` that the seller's holder key signed. NOTE 2 under 8.3: 8.3-07 is read by value in both versions (the receipt's one seller identifier equal to the key's `tax_id` or `vat_id`; an `euid` or a `lei` that both show, equal too); NOTE 3: a VAT group. 10-07 and 11-03: a standing step binds while its signer is valid, and a deal holds one sealed step. New Annex J, the deal file (`obt-deal-file-draft-1`): exactly its members, entries in the order of their times, the same limits for every reader, I-JSON, given to a party the business chooses and to no register. Clause 13: the got note's control, and what a version 0 deal does not stop. E.3: the vectors of version 1. Annex G: a checker states the versions it takes. 3.1: the terms receive time (in a version 1 deal; the version 0 words keep their meaning), arrival time, got note, door file and deal file. Clause 1: the got note and the deal file. Clause 14: what a got note, a deal file and a door file show. |
| v1 working draft | 7 December 2026 | Annex A: under each deal its steps in words, and A.9, each kind of step as JSON. It is made by `spec/examples-in-text.mjs` from the example files, so it never drifts from them. |
| v1 working draft | 7 December 2026 | 4.4 and 4-05, new: a step shows which business's key signed it. Whether it binds that business, and whether its signer could act for it, is for the law that governs the deal, not for the present document. 4-05 states what eIDAS gives a step's signature that is not qualified (Art. 25(1), 35(1)) and what it does not (Art. 25(2), 35(2)). The words "a signed price binds the business that signed it" are withdrawn: they claimed a legal effect the law decides. |
| v1 working draft | 7 December 2026 | 12-04: a Member State may allow a summary invoice over more than one calendar month only until 1 July 2030. On that day, Directive (EU) 2025/516 Art. 5 replaces Directive Art. 223 (one calendar month; for a supply of Art. 222, no later than 10 days after it). |
| v1 working draft | 7 December 2026 | 8.3-09: while the buyer's record holds a decline and does not show the agreement as made (a got note of its accept or order, 7-12, or the seller's deliver over it, 9-07), the buyer's software sends no token payment (8.3-05). The reference checker answered an agreement it could not decide as payable even after a decline. |
| v1 working draft | 7 December 2026 | 8.3-09 (version 1, draft): a token payment only on an agreement the buyer's record shows as made (the seller's got note for its accept or order, held to the answered step as 9-07 says, or the seller's `deliver` over it). A record with a decline waits for one of these (8.3-05). 8.3-07 points to 8.3-09: the late accept's risk is the buyer's in version 0 only. |
| v1 working draft | 7 December 2026 | 8.3-09: the key that the buyer holds an invoice to is the deal's seller's when its digest is the seller's, or when the buyer's record names the two keys as one business (8.7-06): a seller that renewed its key is still paid. |
| v1 working draft | 7 December 2026 | 7-04 (version 1, draft): each side keeps the key or the permit it checked each step and got note with, as it got it. Annex J: a deal file may carry `keys` and `permits` (J-02), with their limits (J-03), and a reader finds a signer there first (J-04). A signer's validity when its step was got is the business's word (J-01). The keys show only what each holder disclosed (J-06). |
| v1 working draft | 7 December 2026 | 8.6-01: an invoice names its agreement in its receipt's `document.deal_steps`, and in BT-12 or BT-13 where a step digest (50 characters) fits, with where each sits in UBL, CII and GOBL. CIUS-PT allows 20 characters and asks BT-12 for the buyer's own contract, so such an invoice, a PDF and a GOBL invoice without these entries name the agreement in their receipt alone. A summary invoice names every agreement it bills. 8.6-04 (new): an invoice of units used names each statement it bills. References: [13] the CEN syntax bindings, [i.8] GOBL `ordering`, [i.9] CIUS-PT. The EN 16931 row of the mapping names `deal_steps`. |
| v1 working draft | 7 December 2026 | 8.3-09: the invoice names its agreement in its receipt's `document.deal_steps` or in the BT-12 or BT-13 the buyer's software read. When the receipt has `deal_steps`, a step digest read in BT-12 or BT-13 is in it, else the new code `names_differ`. NOTE 2 and NOTE 3 of 8.3: a version 0 receipt shows no `euid` and no `lei` of its seller, so the two sentences that compared them are replaced by that fact. |
| v1 working draft | 8 December 2026 | 7.2 (new), the refusal note: a receiver that serves a door file gives a signed refusal note (`obt-refused+jwt`: `refused`, `code`, `at`, `from`, `to`, `permit`) for each step it refuses in a call of its signer (7-16 to 7-18, 7-20). A step refused with a `final` code makes no agreement then or later, and a got note of it by the same receiver does not count against the refusal note; one refused `again` counts from a got note after the refusal (7-19). NOTE: a receiver's silence, and how a sender protects itself (let the other side collect at its door); its rule is open. 7-13: a step of the note's signer that the sender got after the answer that carried the note never closes the noted step's proposal, whatever the note's `at`. Annex J: an entry may carry `refusedNote`. The reader checks the note (7-18, 7-19) and holds `refusal_note_refused` and `got_after_final_refusal` against a file. J-01, J-03 and the scope name the refusal note, and it gets a term. |
| v1 working draft | 8 December 2026 | 8.3-07: in either version, the buyer's software pays a `token` entry only when a step of the seller's holder key (no `permit`) carries the same `asset` and `pay_to` (the rule 8.3-09 had for version 1 only). The open row of clause 13 on an agent naming another `pay_to` says so. 6.1-09: a door file that could not be read is not read, never "no door file". No first step until it is read. The refusal note's `code` may be `not_taken` (Part 4 6-09). |
| v1 working draft | 8 December 2026 | The bank account. 8.3-07: the buyer's software reads a payee account only from the document whose binding to the checked receipt passed; a document with `made_by`, or a first transfer to an account, waits for a person of the buyer, unless a step names the account (both versions). 8.3-10 (new): a `bank_transfer` entry may carry `account_salt` and `account_digest` (SHA-256 over the salt, `.`, the IBAN). It counts only where a step of the seller's holder key carries it. With it, a version 1 transfer needs no invoice first and no person's approval. 5.3-20: up to 4 `bank_transfer` entries with digests. 8.3-09 and its codes: `not_bound`, the `approve` reasons, the check `bankPayTo`. NOTE 4: the payee verification of Regulation (EU) No 260/2012 Art. 5c adds to these and replaces neither. Clause 13: a new row (a changed account). Clause 14: an account digest is personal data, and in a public standing step it is as good as the account. A term; references [i.10], [i.11]. |
| v1 working draft | 8 December 2026 | What follows an agreement, goods in parts, and money. 8.7-07 (new): in a deal whose agreed terms carry `quantity`, the seller may deliver in parts, one `deliver` with `quantity` per part, up to the agreed quantity (`delivered_over`, `second_deliver`; `quantity_not_agreed` where the terms carry none). A `deliver` with no `quantity` is the last, and a return is a credit note. 8.7-08 (new) and 5.3-36: `document`, the digest of one transport file (Implementing Regulation (EU) No 282/2011, Art. 45a(3)(a)). A NOTE says a `confirm` is not the acquirer's statement of Art. 45a(1)(b)(i) (**[open]**). C9, C10. 8.9 (new) and 5.3-37, C11: `follows` in a step that starts a deal names an earlier agreement that the new deal changes, renews or takes over. It ends and moves nothing, and a checker refuses nothing for it and says `followsHeld`. A NOTE: ending early, cancelling and termination stay outside the steps. 7.3 (new): the payment note (`obt-payment+jwt`), a side's signed word that it `sent` or `taken` money of a deal (`back` for a refund; `withheld`; `rail_ref`; `refund_to` for a token payment). It states and proves no payment; `checkPayment`. Clause 4.2: a refund with `back`. Clause 13: four rows; clause 14: two bullets; a term; reference [i.12]. |
| v1 working draft | 8 December 2026 | 8.3-09: when the receipt shows the buyer's tax identifier, it matches the buyer's own Business Key (or another key of the same business in its record), compared by value. An invoice to a sister company or to another VAT number of the buyer is `invoice_not_to_buyer`. A receipt that shows no buyer identifier is not held to the match. |
| v1 working draft | 8 December 2026 | J-02: a deal file's `keys` and `permits` hold a key or a permit, each without a KB-JWT. Of two texts with one digest, the first is read. |
| v1 working draft | 8 December 2026 | Which note decides, and when a noted step arrived. 7-19: of a got note and a refusal note of one step, the one the sender got first decides (a refusal note on a tie). A got note in hand is not undone by a later refusal note, and a step refused for good first is no proposal for that receiver. 7-13: the other side got a noted step no later than the answer that carried the note. A row that reads that time reads the earlier of the note's `at` and when the sender got the answer, for 8.2-02, 8.2-03, 8.3-04 and 8.3-05 alike. 9-07: fact (3), a step over a step its own signer refused for good is `answered_refused`. 8.3-01: a late order over a standing step stays the buyer's proposal only until the buyer holds the seller's final refusal note. Annex J: entry members `notedAt` and `refusalNotedAt`, and `got_after_final_refusal` follows 7-19. |
| v1 working draft | 8 December 2026 | 7-16: a refusal note only for a step in its form, from its signer's call, whose `to` is a key of the receiver (the note is from that key). |
| v1 working draft | 8 December 2026 | 7-19: a non-late final refusal holds no arrival time. 7-20: a kept refusal note is given again. NOTE 2 of 7.2: a refusal note shows the text was refused, not who signed it. 8.3-09: a receipt that hides the buyer's identifier while the document shows a buyer VAT number does not match. 8.3-10: the IBAN's form and check digits, one salt per entry. 6.1-09: a business that takes only version 1 sends no first step to a receiver with no door file. |
| v1 working draft | 8 December 2026 | 6.1-09: a business that serves a door file starts a deal only in a version its own door file also names. With no version in common, it sends no first step. |
| v1 working draft | 8 December 2026 | 8.7-01 and 9-07 name the parts of 8.7-07 (`delivered`). 8.7-07: two equal parts with one `iat` are one step. 7-22: a permit signs a `sent` payment note with the act `pay`, a `taken` one with `got`. 7-23: `wrong_side`, another key of the same business counts, no amount and no time is held. C11: `follows_not_first` (9-06). |
| v1 working draft | 8 December 2026 | 9-04: the receiver's record of a permit's status check is the list token it read and kept with the step. A list in force then binds the business until its `exp` (Part 2 OBT-PMT-8.4-01). |
| v1 working draft | 8 December 2026 | 8.8-07: a subcontractor should choose the nearest end of a month (or day) that covers its work as a part note's `exp`. 8.8-10 (new, [open]): a note is not bound to a delivery of the seller. A later version may bind it to one deal of the seller by a salted hash of that deal's `deal` value, at the cost of an approved note per deal. |
| v1 working draft | 8 December 2026 | Clause 13: a bidder that seals several bids under several Business Keys and opens the one a caller in league with it tips is not stopped by a sealed round. A caller that wants to show its round was fair matches the keys as businesses. |
| v1 working draft | 8 December 2026 | Clause 14: a `pay_to` on a public chain in a standing step publishes the seller's customers (every buyer pays the same account). A seller should name one in a quote or an offer to one buyer, an account for each buyer. |
| v1 working draft | 8 December 2026 | Annex J (version 1, draft): an entry may carry `permitStatus` (the permit's status list token its receiver read, Part 2 8.4-01) and `standingStatus` (the seller's list in force when it got the order, 10-05), so a third party computes them. `standingInForce` is read only without `standingStatus`. |
| v1 working draft | 8 December 2026 | Annex J (version 1, draft): J-03 limits `permitStatus` and `standingStatus` to 65 536 characters. A new problem, `standing_status_refused` (a list that is not the seller's, by 10-02). A NOTE: a list in the seller's own file cannot prove its time, the buyer's kept list does, and a list showing the step not in force makes the order no agreement. |
| v1 working draft | 8 December 2026 | Annex J: `permitStatus` also reads a later list that shows the permit valid (Part 2 9-01), and binds a third party only with the step's time stamp (7-07). A kept list for a note under a permit is [open]. A kept list on a step it does not fit is the problem `kept_list_out_of_place` (the member is not read, the entry is). |
| v1 working draft | 8 December 2026 | 10-02: a list of standing steps should live at most 10 minutes with a `ttl` of at most 60 seconds. A `ttl` above its life is refused. 10-06: the buyer's software relies on a kept list for at most `ttl` seconds, never at or after its `exp`. |
| v1 working draft | 8 December 2026 | 7-25 (new, version 1 draft, in clause 7.1): a got note may name a cancel note (`note` in place of `got`), the business's proof that the receiver knew of the cancel from the time it first took it. |
| v1 working draft | 8 December 2026 | Annex J (version 1, draft): a deal file may hold `cancels` (at most 64: the cancel note, the receiver's got note, the business's call times). New problems `cancel_refused`, `cancel_word_refused` and `after_cancel_note` (a step its receiver got after its word for a cancel of that permit is not of the record; the same second stands). |
| v1 working draft | 10 December 2026 | 7-09, 7-16 and 7-21: a got note, a refusal note and a payment note hold their members in one claim `obt` (Part 0 clause 9.1). A note's payload has exactly that member. |
| v1 working draft | 10 December 2026 | 5.1-01, 9-02, 8.8-05, Annex E.1: a deal step holds `iat` and, for a standing step, `status` at its top level, and every other member in one claim `obt`. A part note holds `exp` and `obt` (Part 0 clause 9.1). The schemas validate the payload as signed, in both levels. 7-12: a held step in another form is `step_missing`. The examples of Annex A show the two levels. |
| v1 working draft | 12 December 2026 | Editorial: each open point names its kind: design, waits, build or country (Part 0). |
| v1 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v1 working draft | 13 December 2026 | 7-25 (draft): a got note names a cancel note by the digest of its signing input, as a step digest is (6.2-01), no longer of its compact form, so the other valid text of the same signature names the same note; the reference checker already did so. |
| v0 working draft | 13 December 2026 | Editorial: three History rows lose stray labels; the version 1 step row names its seven codes (the six listed and `version_mixed`). |
| v0 working draft | 13 December 2026 | 7-07: the time stamp of a step kept as evidence should be renewed as a receipt's (Part 3 OBT-RCP-7-10; Part 8 OBT-SEC-6-16). |
| v0 working draft | 13 December 2026 | The term "subcontractor", 7-13 ("In a version 1 deal" for "There"), 7-23 (the checker's own record), 8.1-04, 8.3-04, 8.3-06 ("no such payment") and 8.8-06 read one way. 12-04: from 1 July 2030 a Member State may also exclude summary invoices in certain fraud-sensitive sectors (Directive (EU) 2025/516, the new Art. 223). |
| v0 working draft | 15 December 2026 | Editorial: 7-19 and 12-09 state an effect ("decides", "ends"), not a duty of a thing. 12-04 says "can" for what the Directive lets a Member State do. No rule changed. |
| v0 working draft | 16 December 2026 | 6.1-05: the open point on the step's media type waits for the open point of Part 0 Annex D on the tree. |
| v0 working draft | 17 December 2026 | 8.8-08: the open point on the media type of a parts file waits for the registration that 6.1-05 names, as those of the notes do. 6.1-05 in plain words. |
| v0 working draft | 18 December 2026 | Annex A: a line that points to the examples page (`obt-examples.md`), where the steps of one made-up sale are signed and checked. |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
