# OBT Part 11: Signed Terms

**Version:** v0 working draft, 5 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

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
own record: a chat log, an e-signature envelope, a redline file. None says, in a form a machine can check, which
business proposed which version, when, and which version both took. A deal step says it. It is the same object for an
instant purchase and for a contract: only the document behind it changes. It wraps what exists: a contract made in
any editor or signing tool is a document, and the step carries its digest over its exact bytes.

## 1 Scope

The present document specifies the deal step: its data model (clause 5), its encoding (clause 6), how it is signed,
sent and kept (clause 7), when steps make an agreement, how a delivery is stated and which businesses made parts of it (clause 8), how a step is checked (clause 9), the status of a
seller's standing step (clause 10), sealed offers (clause 11), pay per use sessions (clause 12), the clean text form
of a terms document (Annex C) and, informatively, how a payment names its deal (Annex I).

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
- **subcontractor:** a business that delivered to the seller of a deal work that the seller delivers in that deal, in
  part (8.8).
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
| 3 | Negotiated terms, then one or more invoices (a statement of work, a contract, intellectual property) | A document, redlined from version to version | The chain of deal steps: who proposed which version, who accepted which; each invoice names the agreement, and each gets its receipt |

A correction is no new level. A credit note or a debit note names the document it corrects (Part 3 `preceding`) and
gets its own receipt; the receipt of the corrected invoice stays valid. A refund moves money, which OBT does not do:
the credit note is its record.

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
its terms document, the plain members a machine needs, and its times. A signed price binds the business that signed
it. Many laws make a proposal binding once it is received, unless it says otherwise; a step of the present document says
otherwise in one way only: a later step of its signer in the same deal withdraws it once the other side gets that step
(8.2-02).
A first proposal has no such later step in version 0 (each later step answers one of the other side, 8.1-01, and a
deal starts once, 8.1-04): it stays open until its `until` passes or until an answer closes it (8.2-02), so its signer sets a short one, and no step cancels an
agreed order. Each version of the terms is a whole document, and its digest is in the step that proposes it: showing
what changed between two versions is the software's work, never the step's.

A step does not state: the signer's limits or price room, the reason for a step, a clause, a payment, or anything of the
signer's mandate. Each side's software checks each step against its own mandate before it signs (Part 2); the other
side sees only signed steps.

| Id | Requirement |
| --- | --- |
| OBT-TRM-4-01 | OBT reads no clause. No rule of the present document judges a term, and a checker shall check a step without reading its terms document, except its digest and its clean form (9-08). |
| OBT-TRM-4-02 | A step checks no payment, and OBT moves no money. A step shall not be used as a payment instruction or as a proof of payment. A `pay_to` (5.3-20) states where the seller takes a token price, as a term of the deal: it moves no money. |
| OBT-TRM-4-03 | A step shall carry no limit, price room or reason of its signer: only the terms it proposes or takes. [PRIV] |
| OBT-TRM-4-04 | Signed Terms is optional. No part of OBT shall require a deal step to issue or check a receipt or a Business Key. |

### 4.5 Pay per use

Many small payments (a stream paid by the minute, an API paid by the call over x402) are one session: over a standing
step, a sale of level 1 (4.2) with many payments. The terms are those of any deal (a standing step, or a deal agreed step by step); what is new is the rhythm: many payments, one order, an invoice for each period. Once, at the start, the buyer's
software checks the seller's Business Key and its standing step against its private mandate (Part 2: a unit price at
most, a cap for a session and for a period, the sellers and the governing laws it allows), shows who it is (Part 4),
and signs one `order` with a unit price, a unit, a cap, an `until` and how it pays: each unit as it is used, before the
units, or after them (`settles`, 12-09). Each payment then carries only the deal's identifier, or goes over the channel
the order names, and nothing of OBT is checked in its path. The money moves with the units, so the checks come in
another order than at level 2: the seller and its terms before the first payment, the receipt when the invoice comes.
For each invoice of units used, the seller signs a statement of the period's units, and the invoice agrees with it; the
buyer's software checks the invoice's receipt before the buyer books it. Or a prepayment invoice comes first, with its
receipt. Clause 12 has the rules.

## 5 Data model

### 5.1 General rules

| Id | Requirement |
| --- | --- |
| OBT-TRM-5.1-01 | The payload of a step shall be a JSON object [1] that validates against the schema of Annex E.1. It shall be I-JSON (RFC 7493 clause 2.3): a member name appears once in its object, at any depth. It is UTF-8 with no byte order mark (as Part 3 OBT-RCP-5.1-09). [SEC] |
| OBT-TRM-5.1-02 | A checker shall refuse a step with a member the present document does not define, a member in another form than its own, or a member its kind does not take (5.4). A new member comes with a new version (Part 0 principle C2). [SEC] |
| OBT-TRM-5.1-03 | Each member has one form (clause 5.3): one spelling for one value. A JSON number is written as an integer, with no fraction part, no exponent and no `-0`; version 0's reference checker does not read the spelling of a number, so two spellings of one value give two step digests. A member whose value is a word takes it from the closed lists of Annex E.2. A rule reads a member only in its form (as Part 1 OBT-KEY-5.1-05). |
| OBT-TRM-5.1-04 | `until`, `iat`, `sealed_until`, `deliver_by`, `period_start` and `period_end` shall be NumericDates (RFC 7519): JSON integers, the seconds since 1970-01-01T00:00:00Z, from 0 to 253402300799 (before the year 10000, as Part 1 OBT-KEY-5.1-04). A checker shall hold them in 64-bit integers. |
| OBT-TRM-5.1-05 | `amount` and `cap` shall be money as Part 3 OBT-RCP-5.1-03 has it (a JSON string with exactly two decimals and one spelling of zero, `"0.00"`), and never negative. |
| OBT-TRM-5.1-06 | `unit_price` and `quantity` shall be JSON strings: a whole part of 1 to 13 digits with no leading zero (one `0` below one), a full stop, and exactly six decimals. Never negative; a `quantity` is above zero. |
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
| OBT-TRM-5.2-01 | `kind` shall be one of the ten words of the table. Annex D numbers them for the field form only; a step carries the word. |
| OBT-TRM-5.2-02 | A step shall answer only a step of a kind its row names. A first step is a `request`, `quote`, `offer` or `order`. |
| OBT-TRM-5.2-03 | In one deal, every `quote` shall be signed by one business, the seller, and every `offer` and `order` by the other, the buyer. A `standing` step is signed by its seller, and an `offer` or `order` that answers it makes its signer the buyer of the new deal. A `request`, `accept` or `decline` may come from either; a `sealed` step comes from the business the sealed call was sent to. A `deliver` comes from the seller and a `confirm` from the buyer. |

### 5.3 Members

| Member | Kinds (5.4) | Id | Form |
| --- | --- | --- | --- |
| `kind` | all | OBT-TRM-5.3-01 | One of the words of 5.2. |
| `deal` | all but `standing` | OBT-TRM-5.3-02 | 22 base64url characters that encode 128 bits from a cryptographically secure random source (the last character is `A`, `Q`, `g` or `w`). A step that starts a deal sets it (7-03); every other step repeats the `deal` of the step it answers (8.1-03). [SEC] |
| `answers` | 5.4 | OBT-TRM-5.3-03 | The step digest (6.2-01) of the step it answers: `sha256:` and 43 base64url characters. Absent in a first step. An `order` or `offer` over a standing step names the standing step here. |
| `from` | all | OBT-TRM-5.3-04 | The key digest (Part 1 OBT-KEY-6.4-01) of the Business Key of the business that signs: `obt-key:sha256:` and 43 base64url characters. |
| `to` | all but `standing` | OBT-TRM-5.3-05 | The key digest of a Business Key of the business the step is for, in the form of `from`. It shall differ from `from`. |
| `permit` | all, when 6.4-02 | OBT-TRM-5.3-06 | The permit digest (Part 2 OBT-PMT-6.4-01): `obt-permit:sha256:` and 43 base64url characters. Present exactly when the key of an Agent Permit signs the step. |
| `terms` | 5.4 | OBT-TRM-5.3-07 | An object with exactly two members: `digest`, the terms digest (6.3-01), and `media_type`, the media type of the terms document as the IANA register names it (RFC 6838): a type, `/` and a subtype, in lower case, with no parameter, 127 bytes at most. |
| `terms_form` | with `terms` | OBT-TRM-5.3-08 | `obt-text-1` (Annex C), and only with a `terms.media_type` of `text/plain` or `text/markdown`. Absent: the document names no form. |
| `terms_uri` | `standing` | OBT-TRM-5.3-09 | An https URL of the pattern of Annex E.1 (no query, no fragment), 2048 bytes at most: where the bytes of this one version of the terms are served (7-05, 7-06). |
| `terms_name`, `terms_version` | `standing` | OBT-TRM-5.3-10 | Labels for people: one line of the clean text form (Annex C), with no TAB and no space at either end, in Normalization Form C, 1 to 31 bytes of UTF-8. A checker shall never compare them or act on them. [SEC] |
| `status` | `standing` | OBT-TRM-5.3-11 | `status_list`, with `idx` (a whole number below 2^32) and `uri` (an https URL of 256 bytes at most), and no other member, as the Token Status List [5] and Part 3 OBT-RCP-9.1-01 have it. Clause 10. |
| `amount` | 5.4 | OBT-TRM-5.3-12 | Money (5.1-05): the total price, before VAT, of what the step proposes (5.5). In a statement: the price, before VAT, of its period's units (12-10). |
| `currency` | with a price | OBT-TRM-5.3-13 | An ISO 4217 alphabetic code, three capital letters, on the EN 16931 currency list of edition v17b (Part 3 OBT-RCP-5.1-06: `receipt-v0/en16931-code-lists.json`). Present exactly when `amount`, `unit_price` or `cap` is. |
| `unit_price` | 5.4 | OBT-TRM-5.3-14 | Six decimals (5.1-06): the price, before VAT, of one unit of `unit`. |
| `unit` | with `unit_price` | OBT-TRM-5.3-15 | A code of UN/ECE Recommendation 20 [8], as EN 16931 uses it (BT-130), on the EN 16931 unit list of edition v17b (Recommendations 20 and 21: `signed-terms-v0/en16931-units.json`, from the Commission's genericode file): 2 or 3 capital letters or digits, such as `C62` (one), `SEC` (second), `MIN` (minute), `HUR` (hour). Present exactly when `unit_price` is. |
| `quantity` | `order`, `deliver` | OBT-TRM-5.3-16 | Six decimals, above zero (5.1-06): the number of units of `unit` bought. In a statement: the units used in its period (12-10). |
| `cap` | `order` | OBT-TRM-5.3-17 | Money (5.1-05): the most a session may cost before VAT (clause 12). |
| `payer` | `order` | OBT-TRM-5.3-18 | A key digest, in the form of `from`: the business that pays a session (5.5-07). |
| `payment_days` | 5.4 | OBT-TRM-5.3-19 | A JSON integer from 0 to 999: the days after an invoice's issue date (EN 16931 BT-2) within which it is due (BT-9). 0: due on issue. Only with `amount` or `unit_price`. |
| `payment_methods` | 5.4 | OBT-TRM-5.3-20 | A list of 1 to 8 entries, in the order of the number of `means` (Annex E.2), then of the bytes of `asset`, then of the bytes of `pay_to`, with no entry twice. An entry has `means` (`card`, `bank_transfer`, `direct_debit` or `token`) and, for `token` only, `asset` and `pay_to`. `asset`: a CAIP-19 [7] asset type or asset id, 128 bytes at most, in which any hexadecimal address is written in lower case after its `0x`. `pay_to`: the account on which the seller takes the price, as a CAIP-10 [7] account id on the chain that `asset` names (the CAIP-2 chain before its `/`), with any hexadecimal address in lower case after its `0x`. For an `eip155` chain the address is `0x` and exactly 40 hexadecimal digits in lower case; for another chain it is the address in the form that chain writes it. It is an account the seller takes money on, which need not be a key the seller holds (a payment service's deposit address for the seller). A word that stands for an account (x402's role constant "merchant") is no `pay_to`: the schema refuses one on an `eip155` chain, and on another chain neither side's software writes or accepts one (8.3-08). Two `token` entries of one `asset` are in the order of the bytes of `pay_to`. |
| `governing_law` | 5.4 | OBT-TRM-5.3-21 | An ISO 3166-1 alpha-2 code from the list of Part 1 Annex A.1: the law the two sides state for the terms (8.5-03). |
| `negotiable` | `standing`, `quote` | OBT-TRM-5.3-22 | `false`, and no other value: the seller takes no `offer` on these terms (8.1-05). Absent: it may take offers. |
| `deliver_by` | 5.4 | OBT-TRM-5.3-30 | A NumericDate: the time by which the seller states it delivers what the step proposes (8.7-03). |
| `until` | 5.4 | OBT-TRM-5.3-23 | A NumericDate: the end of the step's validity. The step is valid before this time and closed at it; a proposal closes at it (8.2-02). In a `request`: the time it asks for (8.4) or the end of a sealed round (clause 11). |
| `iat` | all | OBT-TRM-5.3-24 | A NumericDate: when the signer says it signed the step. It is the signer's word (8.2-01). |
| `seal` | `sealed` | OBT-TRM-5.3-25 | The step digest of the `quote` or `offer` that will open the sealed step (clause 11). |
| `sealed_until` | `request` | OBT-TRM-5.3-26 | A NumericDate: the close of a sealed round (clause 11). |
| `salt` | `quote`, `offer` | OBT-TRM-5.3-27 | 22 base64url characters that encode 128 bits from a cryptographically secure random source, drawn for this one step (the last character is `A`, `Q`, `g` or `w`). Only in a step that opens a sealed step (11-02). [SEC] |
| `ref` | with `terms` | OBT-TRM-5.3-28 | The identifier a tool gives the version of the terms (such as the commit id of a version control system): 1 to 64 printable ASCII characters, with no space at either end. A checker shall never compare it. |
| `settles` | `standing`, `order` | OBT-TRM-5.3-31 | How a session's payments reach the seller (12-09): a list of 1 to 3 different words, in the order of Annex E.2: `each_unit`, `before`, `after`. A standing step lists the ones its seller takes; a session order names exactly one. |
| `rail_ref` | `order` | OBT-TRM-5.3-32 | The payment rail's own identifier of the channel or authorisation that carries a session's payments (12-13): 1 to 128 characters, each a letter A to Z or a to z, a digit, `.`, `_`, `:` or `-`. |
| `period_start`, `period_end` | `deliver` | OBT-TRM-5.3-33 | NumericDates: the period a statement covers (12-10), from `period_start`, which is in it, to `period_end`, which is not. |
| `total` | `deliver` | OBT-TRM-5.3-34 | Money (5.1-05): the sum of the `amount`s of the deal's statements so far, this one included (12-10). |
| `parts` | `deliver` | OBT-TRM-5.3-35 | A list of 1 to 32 part digests (8.8-03), each `obt-part:sha256:` and 43 base64url characters, in the order of the bytes of their strings, with none twice: the part notes of the subcontractors the seller names (8.8-01). |
| `commitment` | none | OBT-TRM-5.3-29 | Reserved (5.6-01). |

NOTE: `ref` is a reference for the tool only, never the digest a checker compares: a Git id is computed over Git's own
form of the file (its type, its length and its content) and may still be SHA-1, so it cannot be computed again from the
file alone.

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
- C8: optional, but absent in an order over a standing step: a standing step names no date for every buyer, and the
  order over it is the agreement, so the buyer alone would set it.
- C9: a `deliver` that is a session's statement (12-10) carries all of `period_start`, `period_end`, `quantity`,
  `unit`, `unit_price`, `currency`, `amount` and `total`, and no `parts`; any other `deliver` carries none of them, and
  may carry `parts` (8.8-01).

| Id | Requirement |
| --- | --- |
| OBT-TRM-5.4-01 | A step shall carry each member its kind's column marks M, may carry each it marks O, shall carry each it marks C as the note says, and shall carry none it marks -. |

### 5.5 Prices

| Id | Requirement |
| --- | --- |
| OBT-TRM-5.5-01 | `amount`, `total`, `unit_price` and `cap` are before VAT. The VAT follows from the VAT decision on the invoice (Part 3), which a step does not make. |
| OBT-TRM-5.5-02 | A standing step that states a price states it as `unit_price` and `unit`; a single item is one `C62`. It carries no `amount`. |
| OBT-TRM-5.5-03 | In a `quote`, an `offer` and an `order` of the form "a total", `amount` is the total price of the terms. |
| OBT-TRM-5.5-04 | In an order with a `quantity`, `amount` shall be `quantity` times `unit_price`, rounded half up to two decimals. |
| OBT-TRM-5.5-05 | An order that answers a standing step shall carry each of these members of the standing step, with the same value, and none of them that the standing step does not carry: `terms`, `terms_form`, `unit_price`, `unit`, `currency`, `payment_days`, `payment_methods` and `governing_law`. Over a standing step with a unit price, it adds `quantity` and `amount` (a purchase), or `cap`, `payer` and `settles` with one of the standing step's words (a session, 5.5-08), and `rail_ref` when the rail has one (12-13). |
| OBT-TRM-5.5-06 | A session is an order with a `cap`. A deal holds at most one session (8.3-03). |
| OBT-TRM-5.5-07 | In version 0, `payer` shall equal the order's `from`. |
| OBT-TRM-5.5-08 | A session order that answers a standing step names in `settles` one of the words of the standing step's `settles`. A standing step with no `settles` takes no session order. |

### 5.6 Reserved member

| Id | Requirement |
| --- | --- |
| OBT-TRM-5.6-01 | The member name `commitment` is reserved for a later part on proofs (Annex D). A version 0 step shall not carry it, and a checker refuses one that does (5.1-02). |

## 6 Encoding

### 6.1 Format

| Id | Requirement |
| --- | --- |
| OBT-TRM-6.1-01 | A step shall be a JWS in the compact serialization (RFC 7515 clause 7.1): BASE64URL(header), `.`, BASE64URL(payload), `.`, BASE64URL(signature), with base64url as RFC 4648 clause 5 has it, without padding. |
| OBT-TRM-6.1-02 | The protected header shall have exactly two members: `alg` = `ES256` and `typ` = `obt-step+jwt`. It shall carry no `x5c`, `x5u`, `jwk`, `jku`, `kid`, `crit` or `b64`: the signing key is found as 6.4 says, and the payload is always base64url-encoded. [SEC] |
| OBT-TRM-6.1-03 | The signature is ECDSA over P-256 with SHA-256 (RFC 7518 clause 3.4), 64 bytes: R then S. |
| OBT-TRM-6.1-04 | `alg` is fixed for version 0. A new algorithm comes with a new `typ` and a new version, as Part 3 OBT-RCP-6.1-05 has it for receipts. |
| OBT-TRM-6.1-05 | Served by itself, a step's media type is `application/obt-step+jwt`. **[open]**: its registration with IANA. |

### 6.2 The step digest

| Id | Requirement |
| --- | --- |
| OBT-TRM-6.2-01 | A step is named by its step digest: `sha256:` and the base64url of SHA-256 over the ASCII of its signing input (BASE64URL(header), `.`, BASE64URL(payload): the part before the second `.`), 43 characters. It is one for either valid form of the signature (an ECDSA signature `(r, s)` is also valid as `(r, n - s)`, so a digest over the signature would give one step two names), as Part 1 OBT-KEY-6.4-01 has it for a key. `answers`, `seal` and an invoice (8.6-01) name a step by it. |
| OBT-TRM-6.2-02 | Whoever keeps or forwards a step shall keep its compact form as it received it. A payload is never written again: its digest is over the bytes that were signed. [SEC] |

### 6.3 The terms digest

| Id | Requirement |
| --- | --- |
| OBT-TRM-6.3-01 | `terms.digest` is `sha256:` and the base64url of the SHA-256 of the terms document's exact bytes as stored, 43 characters: in any format (a PDF, a text, a structured file), never over a transfer coding or a content coding of them (a compressed or base64 copy). |

NOTE: A file opened and saved again is another version: its bytes change, so its digest does. A step names the bytes
it was given. A compare or redline tool's file is a file like any other; a comparison of two versions helps the
reader and is no part of the signed terms.

### 6.4 The key that signs, and how a receiver finds it

| Id | Requirement |
| --- | --- |
| OBT-TRM-6.4-01 | A step with no `permit` shall be signed with the holder key of the Business Key that `from` names: the key in its `cnf` (Part 1 OBT-KEY-5.2-05). |
| OBT-TRM-6.4-02 | A step with a `permit` shall be signed with the key in that permit's `cnf` (Part 2 OBT-PMT-5.2-06), and the permit's `sub_id` shall be `from`. |
| OBT-TRM-6.4-03 | A receiver finds the key from what it holds, never from the step's header: the Business Key whose key digest is `from` (carried in a call by Present, Part 4; published beside a standing step, 7-05; or served by a directory, Part 1 OBT-KEY-10-04), or the permit whose permit digest is `permit`, carried beside the step. A receiver that holds neither cannot check the step, and shall not rely on it. A Business Key published beside a standing step carries no KB-JWT (Part 1 OBT-KEY-6.1-01). [SEC] |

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
| OBT-TRM-7-01 | Before it signs a step, the software that signs it (the business's own, or an outside agent's with an Agent Permit) shall check it against the business's private mandate (Part 2 clause 11). A tool that makes a step never holds the business's key: it sends the step to that software (Annex B). |
| OBT-TRM-7-02 | A step signed with an Agent Permit's key shall have its `until`, when it has one, no later than the permit's `adm_exp` (Part 2). |
| OBT-TRM-7-03 | A business that starts a deal (with a first step, or an `order` or `offer` over a standing step) shall draw a new `deal` from a cryptographically secure random source. So two buyers of one standing step never share a deal. [SEC] |
| OBT-TRM-7-04 | Each side shall keep every step it sent or received, as 6.2-02 says, with the time it sent or received it: the steps are the evidence of the deal. Each side keeps its own copy of each terms document; a step whose document is lost proves only its digest. |
| OBT-TRM-7-05 | A seller shall publish a standing step at its own address, with the Business Key that `from` names beside it (6.4-03). It shall serve at `terms_uri` the bytes whose digest is `terms.digest`, the same bytes until the step's `until` has passed, and should keep them reachable after that for as long as it keeps the deals made over the step. |
| OBT-TRM-7-06 | `terms_uri` shall name one file for one version of the terms, never a page built again at each deploy, as its bytes would change. A seller's web page of its terms is made from that file (Annex B). |
| OBT-TRM-7-07 | A receiver shall record when it got each step. A third party relies on that time only when the receiver holds an RFC 3161 [6] time stamp, from a qualified trust service provider, over the SHA-256 of the ASCII of the whole compact step, taken when it got the step, as Part 3 OBT-RCP-7-04 has it for a receipt. |
| OBT-TRM-7-08 | A step signed with a Business Key's holder key shall have its `until`, when it has one, no later than that key's `exp` (Part 1), so no step outlives the key that a checker needs for it. |

## 8 The agreement

### 8.1 Who answers which step

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.1-01 | Except an `order` or `offer` over a standing step (8.1-02) and a `deliver` (8.7-01), an answer shall be addressed between the same two businesses: its `from` is the `to` of the step it answers, and its `to` is that step's `from`. Only the business a step was addressed to can answer it. [SEC] |
| OBT-TRM-8.1-02 | An `order` or `offer` that answers a standing step may come from any business but its seller. Its `to` is the standing step's `from`, and it starts a new deal (7-03). |
| OBT-TRM-8.1-03 | Every other answer shall carry the `deal` of the step it answers. |
| OBT-TRM-8.1-04 | A business that receives a step that starts a deal with a `deal` it already holds shall refuse that step. [SEC] |
| OBT-TRM-8.1-05 | When a standing step or a quote carries `negotiable` = `false`, its seller takes no offer on those terms. The buyer's software shall send none (Part 2); an offer that answers such a step closes nothing (8.2-02), and its seller may answer it with a `decline`, with the same terms again, or not at all. |

### 8.2 Open and closed steps

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.2-01 | A step counts at the time its receiver got it, whatever its `iat` says. `iat` is the signer's word. |
| OBT-TRM-8.2-02 | A proposal is open from when it is sent until the first of: its `until` passes; its signer receives a step that answers it, other than a request for more time (8.4) or an offer that 8.1-05 refuses; a later step of its signer in the same deal reaches the other side. A step answers the other side's latest open step: an `accept` of a closed step is no agreement. |
| OBT-TRM-8.2-03 | Whether a proposal was still open when an answer reached its signer shall be decided by two receive times, each in its receiver's record (7-04): when the signer got the answer, and when the other side got the signer's later step, if there is one. A third party relies on either only as 7-07 says. A send time or an `iat` decides nothing (8.2-01). |
| OBT-TRM-8.2-04 | A standing step is open to any number of orders until its `until`. Its status may end it sooner for the orders received after (clause 10). A later standing step of the same seller does not close it. |

### 8.3 The agreement

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.3-01 | An agreement is one of two steps, each valid under clause 9. (a) An `accept` that names, by `answers`, a `quote`, `offer` or `order` of the other business in the same deal, and reaches that step's signer while that step is open (8.2-02, 8.2-03). (b) An `order` that answers a standing step of the other business, that the seller receives before the standing step's `until`, while its status allows (10-05) and before the order's own `until`, and that carries what 5.5-05 asks: the seller signed first, and the order takes its offer. |
| OBT-TRM-8.3-02 | The agreed terms are the `terms` and the plain members of the step the `accept` names, or of the `order`. An `accept` carries no terms of its own. |
| OBT-TRM-8.3-03 | A deal shall have at most one agreement: the first one, as the business that receives it records it. No later step of the same deal makes a second one. |
| OBT-TRM-8.3-04 | Of two accepts that cross, each of the other side's step, the one its receiver got first makes the agreement when the step it names was still open then (8.2-02); the other names a step that closed when the first accept reached its receiver. When both were got at the same recorded time, neither makes one, and the two sides start again with a new step. |
| OBT-TRM-8.3-05 | A `decline` ends the deal: once its receiver got it, no step of the deal makes an agreement. It may answer any step of the other side in the deal that 5.2 lets it answer, open or closed. A decline received after the agreement changes nothing. |
| OBT-TRM-8.3-06 | In a session, a payment for units past its `cap` (the units paid for, times `unit_price`, above `cap`: both before VAT, 5.5-01), or for units used after the order's `until`, is outside the agreement. A payment is counted by the units it pays, not by when it moves: in `after`, a taking after `until` for units used before it is within the agreement (12-09). The seller shall take none, and the buyer's software shall send none (Part 2). |
| OBT-TRM-8.3-07 | The buyer's software shall send, or lock, a token payment of a deal only to the `pay_to` of the agreed terms (8.3-02), for the `asset` of that entry, and only after an agreement it checked (clause 9): its own order over a standing step, with that standing step; the seller's `accept` of its own step; or its own `accept` of the seller's quote or offer, sent while that step was open by its own record (8.2-02), the risk that the accept came late being the buyer's. A payment that a rail sends in part to another receiver (a split of the price) is not a payment to `pay_to`. A `bank_transfer` names no account in a step (the account of a sole trader is personal data): the buyer's software sends one only to the payee account (EN 16931 BT-84) of an invoice of the deal's seller (the receipt's seller is the business that the seller's Business Key shows, matched by an identifier both carry as 8.7-06 says: an equal VAT number alone does not match them when a `tax_id`, `euid` or `lei` that both show differs) whose receipt it checked (Part 3 clause 8.2), so a prepayment invoice with its receipt comes first where the money comes before the units (12-04). A `card` or `direct_debit` payment goes where the payment service sends it, which no step states (clause 13). |
| OBT-TRM-8.3-08 | The seller's software shall accept a step, or take an order, that names a `pay_to` only when that account is one the seller takes money on: a `pay_to` that the buyer wrote in an `offer` or an `order` becomes the agreed account once the seller accepts it (8.3-02). [SEC] |

### 8.4 More time

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.4-01 | A business that wants more time on an open `quote`, `offer` or `order` of the other side may send a `request` that answers it, with the `until` it asks for, later than that step's `until`. The request carries no terms and no reason: a reason would show the business's mandate. [PRIV] |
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
| OBT-TRM-8.6-01 | An invoice of a deal with an agreement shall name the agreement by the step digest of the step that made it (the `accept`, or the `order` over a standing step), in its contract reference (EN 16931 BT-12), or, when BT-12 holds another reference, in its purchase order reference (BT-13). That digest names the deal, the agreed step and its terms. |
| OBT-TRM-8.6-02 | Each invoice of the deal (a deposit, a milestone, the last one) names the agreement, and each gets its receipt (Part 3). A credit or debit note names the document it corrects (Part 3 `preceding`). |
| OBT-TRM-8.6-03 | Version 0 does not check that an invoice agrees with the agreement: the receipt seals the invoice, and the invoice names the agreement. Clause 12 says what a session's invoice agrees with: its statement (12-05). |

### 8.7 Delivery

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.7-01 | After the agreement, the seller may sign one `deliver`: it states that the seller delivered what the agreement names. It answers the step that made the agreement (8.3-01), whoever signed that step; its `from` is the seller and its `to` the buyer. A deal that is no session holds at most one `deliver`; a receiver refuses a second. A session's `deliver`s are its statements, one for each period (12-10). |
| OBT-TRM-8.7-02 | The buyer may answer the `deliver` with one `confirm`: it states that the buyer received what the `deliver` states. It states receipt only: nothing of quality, and it waives no right the law of the sale gives. Each `deliver` has at most one `confirm`. |
| OBT-TRM-8.7-03 | When the agreed terms carry `deliver_by` (8.3-02), the delivery was in time when the buyer got the `deliver` at or before `deliver_by`, as the buyer's record holds it (8.2-01, 7-04); the `deliver`'s `iat` decides nothing. |
| OBT-TRM-8.7-04 | A session's (5.5-06) `deliver` is its statement of one period (12-10): the units used in the period, their price and the total so far. |
| OBT-TRM-8.7-05 | A `deliver` and a `confirm` propose nothing: they open and close no step (8.2-02), and a `decline` does not answer them. A buyer who disputes a delivery does so outside the steps in version 0. |
| OBT-TRM-8.7-06 | In a `deliver` and a `confirm`, the seller and the buyer are the businesses: the step may be from, or to, another Business Key of the same business, which the receiver checked under Part 1 and matched as that business by an identifier both keys carry (Part 1 clause 4.4, OBT-KEY-4-09); a `vat_id` of one key equal to a `vat_id` or a `tax_id` of the other joins them only when no `tax_id`, `euid` or `lei` that both show differs, since the members of a VAT group share one VAT number (9-13 rule 7). The receiver's record names the keys it matched as one group: no key is one business with another, the receiver's own keys included, unless the record names them so. So a statement or a confirm signed after a key was renewed still holds. Every other kind compares key digests. |

### 8.8 The parts of a delivery

A seller whose delivery holds work that other businesses made for it (its subcontractors) may name them in its
`deliver`, each by a part note that the subcontractor signed. The pointer goes down only: no step and no part note names
a deal, a delivery or a buyer above the seller. So no business can claim to be part of a deal (only the seller's signed
`parts` names a part), and a part note shows nothing of the deal between the subcontractor and the seller: no `deal`
identifier, no agreement and no price.

#### 8.8.1 What a `deliver` names

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.8-01 | A `deliver` that is no statement may carry `parts` (5.3-35). By it the seller states that each business whose part note an entry names made a part of what the `deliver` states. It states nothing more: not what each one made, that the list is whole, that a part is in the delivered work, or that the subcontractor was paid. A `confirm` that answers such a `deliver` confirms nothing of a part. |
| OBT-TRM-8.8-02 | The buyer shall show a `deliver` with `parts`, its part notes and the key presentations they name only to a third party that checks the deal for it (an auditor, a financier, a court: 4.1). A subcontractor that is shown such a `deliver` finds its own part digest there, and so learns who the seller delivered to. [PRIV] |
| OBT-TRM-8.8-03 | A part digest is `obt-part:sha256:` and the base64url, 43 characters with no padding, of the SHA-256 over the ASCII of the part note's signing input (BASE64URL(header), `.`, BASE64URL(payload)), as 6.2-01 has it for a step: the second form of a signature gives no second part digest. |
| OBT-TRM-8.8-04 | A checker of a step reads `parts` for its form only (9-02): a step's code, its `complete` and its `notChecked` (9-12) read no part note. A business shall rely on a part only when the check of 9-13 gave that part the code `ok`. |

#### 8.8.2 The part note, the parts file and keeping

**Future:** a working minimum, to be completed with discussion groups.

The rows of 8.8.2 and the check of a part (clause 9.1) may change in a later version under a new `typ`, with no change
of a step.

| Id | Requirement |
| --- | --- |
| OBT-TRM-8.8-05 | A part note is a JWS in compact form (RFC 7515), as a step is (6.1-01): its header is a JSON object with exactly two members, `alg` `ES256` and `typ` `obt-part+jwt`, in either order, and its payload is I-JSON with exactly the members of the table below. Served by itself, its media type is `application/obt-part+jwt` (**[open]**: its registration, as 6.1-05 says for a step's). It is not a step: it has no `kind`, starts no deal, answers no step, proposes nothing and has no field form. |
| OBT-TRM-8.8-06 | A part note shall be signed with the holder key of the Business Key that its `from` names, and with no other key: to let a third business see who it is, is the business's own act. So a part note carries no permit, an outside agent cannot give one, and its check fetches nothing at an address the subcontractor chose. [SEC] |
| OBT-TRM-8.8-07 | The subcontractor's software shall sign a part note only after a person approved it (Part 2 clause 11), and only when `to` is a key digest of a Business Key of the buyer of the `deliver` that `for` is made over: so a business above the seller cannot get a note that names it in the seller's place. It chooses `exp` not after the `exp` of its own Business Key, and never at a fixed span after the signing, which would tell the day of signing: the end of a month, or the last day of its key, tells nothing of that day. A signed note cannot be taken back: it has no status, and `exp` is its bound. A new note has a new part digest, so it helps only before the seller signs its `deliver` (8.7-01). It draws the salt of `for` and gives it to the seller with the note. A subcontractor whose deal with the seller has no deal steps has no `deliver` for `for`, and gives no note in version 0. |
| OBT-TRM-8.8-08 | The seller shall give its buyer, with a `deliver` that carries `parts`, one parts file: I-JSON with exactly the member `parts`, a list of 1 to 32 entries, each with exactly `note` (a part note in its compact form) and `key` (the presentation of the subcontractor's Business Key whose digest is the note's `shown`). A note finds its entry of `parts` by its part digest; a note that no entry names is not read. A parts file that does not validate (Annex E.1), or that holds one part digest twice, is not read. It travels in the call that carries the `deliver`, never among its steps, and a call carries at most one `deliver` with `parts` (Part 4 OBT-PRS-5.1-05, 5.2-04, 5.3-05; over HTTP the parts file is the request's content, so that `deliver` travels in a request of its own); beside a file, as a sidecar (6.5, Annex B), it is `<file>.obt-parts.json` next to the step's `<file>.obt.jws`; carried as a JSON value in an MCP or A2A call, it is I-JSON as the whole request is (Part 4 OBT-PRS-6-01); its media type is `application/obt-parts+json` (**[open]**: its registration). A part that fails, or a note that arrives after its `exp`, is never mended: the `deliver` holds its `parts` for good. |
| OBT-TRM-8.8-09 | The seller and the subcontractor shall keep the part note and the salt of its `for`; the buyer shall keep the parts file, and each part's code with its moment (9-13), as 7-04 says for a step. A third party relies on that moment only with the time stamp of 7-07, taken over the SHA-256 of the parts file's JCS form (RFC 8785), whichever binding carried it; the receiver keeps the parts file in that form. |

The members of a part note:

| Member | Presence | Form |
| --- | --- | --- |
| `from` | M | The key digest (Part 1 OBT-KEY-6.4-01) of the subcontractor's Business Key. |
| `to` | M | The key digest of the seller's Business Key: the business the subcontractor delivered to. Not equal to `from`. |
| `exp` | M | A NumericDate that is a multiple of 86400 (the start of a UTC day): the note has ended from 00:00 UTC of that day. It is the one time a part note tells. |
| `shown` | M | `sha256:` and the base64url, 43 characters, of the SHA-256 over the ASCII of one presentation of the subcontractor's Business Key in the form of RFC 9901 with no key binding (the issuer-signed JWT, then each disclosure, each followed by `~`): the facts of itself that the subcontractor lets the seller pass on. |
| `for` | M | `sha256:` and the base64url, 43 characters, of the SHA-256 over the ASCII of a salt (22 base64url characters that encode 128 bits from a cryptographically secure random source, drawn for this one note), a full stop, and the step digest of the subcontractor's `deliver` to the seller. No checker opens it: either of the two may, in a dispute, to show which delivery the note was for. Whoever is shown the opening sees that `deliver`, with its deal value and the digest of its agreement. |

## 9 Checking a step

A receiver, and any checker that holds a step, shall take the steps 9-01 to 9-12, and shall rely on the step only when
all pass. A step that could not be made, such as a status list that could not be read, has not passed, as in Part 3
clause 8.2. The parts of a `deliver` (9.1) have codes of their own and never change the step's.

| Id | Requirement |
| --- | --- |
| OBT-TRM-9-01 | Parse the compact form (6.1-01). The header and the payload are I-JSON (5.1-01), and the header is as 6.1-02 says. |
| OBT-TRM-9-02 | The payload validates against Annex E.1, and meets the rules of clause 5 (5.1, 5.2, 5.4, 5.5) that the step shows alone (those that need the step it answers are 9-06's), 11-01, and the rules of 12-10 and 12-11 that a statement shows alone (a period that is not empty, an `amount` that is `quantity` times `unit_price`, a `total` not below `amount`, a `period_end` not after its `iat`). It reads `parts` for its form only (8.8-04). |
| OBT-TRM-9-03 | With no `permit`: the checker holds the Business Key whose key digest is `from`; that key was valid when the step was received (Part 1 clause 8.2, with OBT-KEY-8-04 only when the key carries a KB-JWT); the signature verifies with its `cnf` key; the step's `until`, when it has one, is not after that key's `exp` (7-08); a checker that does not hold that `exp` has not checked the step. A later checker that cannot repeat the status check for that time relies on the receiver's record of it. |
| OBT-TRM-9-04 | With a `permit`: the checker holds the permit whose permit digest is `permit`; it was valid when the step was received (Part 2 OBT-PMT-8.4-01); its `sub_id` is `from`; its `acts` hold the step's kind; the signature verifies with its `cnf` key; the step's `until`, when it has one, is not after its `adm_exp`; a checker that does not hold that `adm_exp` has not checked the step. A later checker that cannot repeat the status check for that time relies on the receiver's record of it. |
| OBT-TRM-9-05 | A receiver checks that `to` is the key digest of a Business Key of its own business. A standing step has no `to`. |
| OBT-TRM-9-06 | The checker holds the step `answers` names. Its kind may be answered by this one (5.2-02), the roles hold (5.2-03), 8.1-01 (for an `order` or `offer` over a standing step, 8.1-02) and 8.1-03 hold, and, unless this step is a `decline`, a `deliver` or a `confirm` (8.3-05, 8.7), this step was received before that step's `until`, when it has one; for a `deliver`, 8.7-01 holds in place of 8.1-01. Every step, a first step too, was received before its own `until`, when it has one (5.3-23): a step got at that time or later is closed, so a late order makes no agreement and a late proposal proposes nothing; a third party reads the receiver's time (9-03). 5.5-05 and C4 hold for an `order`. For a `deliver` and a `confirm`, the roles and the parties compare businesses, as 8.7-06 says. For an `order` over a standing step: it carries no `deliver_by` (5.4 C8), and a session order names in `settles` one of the standing step's (5.5-08). The checker reads the answered step as it holds it: it checked that step's signature when it got it, and does not check it again. It holds that step to 9-01 and 9-02 again (its compact form, its header and its form), and so the steps a record holds (the agreed terms, the last statement and the step that the receiver's own order answers, for 9-07; the sealed step, for 9-10). When one fails them, the reference checker answers `answered_unreadable` under 9-06 for the answered step, `no_record` under 9-07 for the first three, and `not_in_round` under 9-10 for the sealed step. |
| OBT-TRM-9-07 | When the answered step is the receiver's own proposal (a `quote`, `offer` or `order`) and this step is not a `decline`, a `deliver` or a `confirm` (8.7-05), it was open when this step was received (8.2-02, 8.2-03); a step over the receiver's own `request`, or over its own sealed call, asks nothing here (9-06 holds the `until`, 9-10 the round). For an order over its own standing step that names a status entry, a list of its own that shows the entry 0x00 was in force when the order was received (10-05). For a `deliver`: the step it names made the deal's agreement. When that step is the receiver's own `accept`, the `deliver` is the seller's statement that it made the agreement; when it is the receiver's own `order`, the receiver holds the standing step that order answers (8.3-01 b), and the `deliver` is the seller's statement that the order reached it in time; in both, the agreement's time is when the receiver sent that step; otherwise the receiver's record holds that it did (8.3-03) and when it got that step; in a deal that is no session, the deal holds no other `deliver` (8.7-01); in a session, it is a statement (5.4 C9) that holds 12-10, with the agreed terms read from the step that holds them (8.3-02), and the agreement's time (as above) and the last statement the receiver holds read from its record. Whether a deal is a session is read from the agreed terms: an order with a `cap`. For a `confirm`: the `deliver` it answers holds no other `confirm` (8.7-02). For a session order with a `rail_ref`: the receiver holds no other deal with that `rail_ref` (12-13). For a step that starts a deal (a first step, or an `order` or `offer` over a standing step): the receiver does not already hold its `deal` (8.1-04). A receiver that lacks a fact of its record that this row needs has not checked the step; a third party relies on the receiver's record of it (9-03). |
| OBT-TRM-9-08 | When the checker holds the terms document: its digest is `terms.digest`. When the step names `obt-text-1`: the file is its own clean form, byte for byte (Annex C); a step whose file is not, or whose file the cleaner refuses, is refused. |
| OBT-TRM-9-09 | Before it signs an order over a standing step with a `status`, the buyer's software reads the whole status list and orders only over a step in force (10-06). |
| OBT-TRM-9-10 | In a sealed round, 11-03 and 11-04 hold. A `salt` appears only in a step that opens a sealed step (5.4 C7). |
| OBT-TRM-9-11 | No step of the check reads a clause, or holds an amount to any limit: that is each business's own mandate (Part 2). The members of a request for more time and of its answer (8.4-01, 8.4-03) are the receiver's to read: no row of this clause checks them. Before it accepts or orders, the business's software compares the plain members with the terms document (8.5-01). |
| OBT-TRM-9-12 | The reference checker names the first row of this clause that did not pass with one code of the table below; another checker may use its own words. When the step passes, its result also says whether it made every row that applies (`complete`) and names the rows it did not make: 9-05, 5.2-03 and 9-07 for a third party, which relies on the receiver's record (9-03), and 9-08 when it holds no terms document. 9-10 is never a row not made: a checker that does not hold the sealed step that counts in the round (11-03), the receiver or a third party, gets `no_record`. A receiver whose record lacks a fact that a row of 9-06 or 9-07 reads gets `no_record` too: it never skips a row. Within 9-07, for a `deliver`, the rule of the agreement comes first (a receiver without the record it reads gets `no_record`; a third party does not make it); then, for a statement, the rules that read signed steps only, then those that read the record, so a third party gets the first of them too. What conformance means for a checker of deal steps, and its test vectors, are in Part 6 clause 6.8 and Annex E.3. The codes of a part (9-13) are a list of their own, beside the step's code. |

The codes of the reference checker, by row (9-12):

| Row | Codes |
| --- | --- |
| 9-01 | `not_compact`, `bad_base64url`, `not_json`, `bad_header` |
| 9-02 | `bad_payload` |
| 9-03 | `no_key`, `wrong_key`, `bad_signature`, `until_after_key` |
| 9-04 | `no_permit`, `wrong_permit`, `permit_of_another`, `act_not_permitted`, `bad_signature`, `until_after_permit` |
| 9-05 | `not_for_us` |
| 9-06 | `answered_missing`, `answered_unreadable`, `answered_mismatch`, `wrong_answer_kind`, `wrong_role`, `wrong_parties`, `wrong_deal`, `answered_expired`, `step_expired`, `bad_order_form`, `order_not_as_standing`, `deliver_by_over_standing`, `standing_takes_no_session`, `settles_not_offered`, `no_record` (the deal's seller) |
| 9-07 | `no_record`, `deal_reused`, `rail_ref_reused`, `answered_closed`, `standing_not_in_force`, `not_the_agreement`, `second_deliver`, `second_confirm`, `statement_missing`, `statement_outside_session`, `statement_not_as_agreed`, `period_before_agreement`, `period_overlap`, `period_not_ended`, `period_after_until`, `total_mismatch`, `over_cap` |
| 9-08 | `terms_mismatch`, `terms_not_clean` |
| 9-10 | `sealed_late`, `not_in_round`, `salt_outside_round`, `no_record` (the sealed step that counts) |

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
| 7 | Its signer is another business than the seller: its `from` is no key digest of the seller's group (the `deliver`'s `from`, or a key the receiver's record holds for the seller), and, held against all the identifiers that any key of the seller's group showed the receiver, taken together, the note's key shows no equal `tax_id`, `euid` or `lei`. A `vat_id` of one side equal to a `vat_id` or a `tax_id` of the other fails the part only when no `tax_id`, `euid` or `lei` that both sides show differs; two VAT numbers that differ do not count, since one business may hold a VAT number in each State where it is registered | `part_of_the_seller` |

NOTE: Rule 7, as 8.7-06, does not let a VAT number alone make two businesses one, since a Member State "may regard as
a single taxable person any persons established in the territory of that Member State who, while legally independent,
are closely bound to one another by financial, economic and organisational links" (Directive 2006/112/EC Art. 11). It
reads identifiers that only rules 4 to 6 prove, so it is last. It cannot see through a key that hides every identifier
(Part 1 OBT-KEY-6.2-01): a seller with one such key of its own can name itself as a part (clause 13). A part whose key
shows no identifier is a part of a Business Key, not of a named business: a buyer that needs the name asks for a note
whose key shows one.

## 10 The status of a standing step

| Id | Requirement |
| --- | --- |
| OBT-TRM-10-01 | A standing step may name a status entry (`status`), so that its seller can end it before its `until`. No other kind carries one. |
| OBT-TRM-10-02 | The status list shall be a Token Status List token as Part 3 OBT-RCP-9.3-01 (with `bits` = 4) and OBT-RCP-9.3-02 (`exp` at most two hours after `iat`, `ttl` one hour) have it. It is signed with the holder key of the Business Key that the standing step's `from` names, with `typ` = `statuslist+jwt`, `alg` = `ES256` and no other header member. Part 3 OBT-RCP-9.3-03, 9.3-04 and clause 9.5 do not apply: a checker checks the list's signature with that key, which it holds to check the step (9-03). [SEC] |
| OBT-TRM-10-03 | The values are those of Part 3 clause 9.2: 0x00, in force; 0x01, the seller ended the offer; 0x0C, a newer standing step replaced it. A seller shall use no other value, and an entry that left 0x00 shall never return to it. A buyer treats any other value as "not in force". |
| OBT-TRM-10-04 | Part 3 OBT-RCP-9.4-01 and -02 apply: each standing step gets a fresh index, chosen at random. The list lives at an https address its seller chooses. [PRIV] |
| OBT-TRM-10-05 | An order over a standing step whose seller names a status entry is an agreement only when, at the time the seller got it, a list of that seller that shows the entry 0x00 was in force (its `iat` passed, its `exp` not). A list in force binds its seller until its `exp`, whatever later list the seller publishes: the life of a list is the seller's risk. |
| OBT-TRM-10-06 | The buyer's software shall read the whole list, never ask about one entry, and order only over a step whose entry is 0x00 on a list whose `exp` has not passed. A list it cannot read gives no answer: it does not order. [PRIV] |
| OBT-TRM-10-07 | A seller that names no status entry is bound by each standing step until its `until`. |

NOTE: A seller that changes its price before the `until` sets the old step's entry to 0x0C and publishes a new
standing step; an order names the step it took. A short `ttl` keeps short the time between a change and the orders it
stops.

## 11 Sealed offers (optional)

A business that asks several others for terms can ask for sealed ones. Each answers first with only the digest of its
coming quote or offer, and shows that step after a close. No one can change its terms after it has seen another's,
and the caller cannot show one answer to another before the close. A deal is between two businesses, so each answer is
in its own deal; the caller's round is its sealed calls with the same close.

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
| OBT-TRM-11-02 | A business that takes part shall answer the call, before `sealed_until`, with a `sealed` step whose `seal` is the step digest of the `quote` (to a buyer's call) or the `offer` (to a seller's call) that will open it. That step answers the call, carries a `salt`, and is made and signed before the sealed step. |
| OBT-TRM-11-03 | Of the sealed steps of one deal, only the latest one that its receiver got before `sealed_until` counts. |
| OBT-TRM-11-04 | A quote or an offer opens the sealed step that counts when its step digest is that step's `seal` and its receiver got it at or after `sealed_until` and before the call's `until`. A quote or an offer that answers a sealed call and opens no sealed step of its deal is not in the round: it is closed from the start, and an `accept` of it is no agreement. |
| OBT-TRM-11-05 | A `salt` shall be drawn from a cryptographically secure random source for that one step, and never used again. Without it, a reader could test guessed terms against the `seal`. [SEC] |

NOTE: The step digest of the opening covers its `salt`, so the `seal` is a salted SHA-256 of the coming step. A
business that does not open its sealed step by the call's `until` is out of the round. A sealed step shows that the
business answered, and when, but no term. After the round the deal goes on as any other: the caller may accept an
opening, answer it with an offer, or decline it.

## 12 Pay per use: a session

| Id | Requirement |
| --- | --- |
| OBT-TRM-12-01 | A session is an order of the form "a session" (5.4 C4). Over a standing step it is the agreement (8.3-01 b); otherwise an `accept` of the seller makes it one. |
| OBT-TRM-12-02 | Each payment of a session names the deal (its `deal` value), or goes over the channel or authorisation the order names in `rail_ref` (12-13); it names nothing else of OBT. A payment may use any means the terms allow, a token among them. OBT checks no payment (4-02). |
| OBT-TRM-12-03 | A session's payments count for the units used from the agreement until the order's `until`, and up to its `cap`, counted before VAT (8.3-06). A payment carries the price of its units as the terms say, with VAT where the terms add it; the cap counts the units, never the VAT. |
| OBT-TRM-12-04 | The seller shall issue the invoices that the invoicing rules of the supply ask (Directive 2006/112/EC Art. 219a), each with its receipt (Part 3), each naming the agreement (8.6-01), and each invoice of units used with its statement (12-10). Directive Art. 223 has each Member State allow one summary invoice for supplies whose VAT becomes chargeable in the same calendar month, and lets it allow a longer period; the conditions are that State's (Part 7 clause 7 for Portugal). Or a prepayment invoice first, with its receipt. |
| OBT-TRM-12-05 | An invoice of units used agrees with its statement (12-10): its lines for the session state the statement's `unit` (EN 16931 BT-130), `unit_price` (BT-146) and `quantity` (BT-129), and their net amount is the statement's `amount`. |
| OBT-TRM-12-06 | Where the payment means has the payer sign, with each payment, the most the seller may take so far (a ceiling, such as a voucher of a payment channel), the session's invoices together, with VAT (EN 16931 BT-112), shall be at most the last ceiling the payer signed, counted in the invoice's currency (8.5-02), but for the rounding of the payments one by one: at most one minor unit of that currency for each payment. What the seller took is the seller's or the rail's number, not the payer's. OBT checks no payment; a checker given the invoices and that ceiling may compare them. |
| OBT-TRM-12-07 | The invoice and its receipt are in an ISO 4217 currency (Part 3), with the VAT in the national currency where the law asks it (Directive Art. 230). A token worth one euro by law (an e-money token in euro) needs no rate on a euro invoice. |
| OBT-TRM-12-08 | The buyer's software should check each invoice's receipt (Part 3 clause 8.2), and that the invoice agrees with its statement (12-05), before the buyer books it. |
| OBT-TRM-12-09 | A session order names in `settles` how its payments reach the seller. `each_unit`: each unit, or each small group of units, is paid to the seller as it is used. `before`: the buyer pays the seller under this order before the units the payment is for are used; a balance the buyer holds for several orders, or money another party holds, is not this mode. `after`: the units are used first, and the seller takes the money for them later; money the buyer locks with another party (a deposit in a payment channel, an escrow) is no payment to the seller until the seller takes it. In `after`, each taking of money by the seller ends a statement's period (12-10), so each taking has its statement and its invoice; a taking after the order's `until` pays only units used before it, and ends the last period. A standing step lists the modes its seller takes (5.5-08). |
| OBT-TRM-12-10 | The seller shall state a session's units in statements: each a `deliver` with its period (5.4 C9), one for each invoice of units used (a prepayment invoice has none). A statement's period starts no earlier than the end of the last statement's period, or, for the first, than the agreement, as the receiver's record holds them; it ends no later than when the buyer got the statement, and no later than the order's `until`. The receiver reads `period_end` against its own clock, with no tolerance, so a seller should end a period some seconds before it signs. Its `unit`, `unit_price` and `currency` are the agreement's; its `quantity` is the units used in the period; its `amount` is `quantity` times `unit_price`, rounded half up to two decimals; its `total` is the last statement's `total` (0.00 before the first) plus its `amount`, and is never above `cap`. |
| OBT-TRM-12-11 | A unit the seller learns of after it signed the statement of its period goes in no later statement. The seller corrects the invoice outside the steps in version 0: a credit note or a debit note, each with its receipt (Part 3). So a seller signs a statement once it holds every unit of the period. |
| OBT-TRM-12-12 | The buyer may answer each statement with one `confirm` (8.7-02). The invoice does not wait for it, and the buyer's silence confirms nothing. A buyer who disputes a statement does so outside the steps in version 0 (8.7-05). |
| OBT-TRM-12-13 | Where the payment rail opens a channel or an authorisation of its own for the session, the order may name the rail's identifier of it in `rail_ref`. One `rail_ref` serves one deal: a receiver refuses an order whose `rail_ref` it holds for another deal (9-07). OBT makes nothing of the rail from the deal: no key, salt or identifier of the rail is made from the `deal` value, which a bank statement shows (Annex I.4). |

NOTE: A session at its cap stops: the part past the cap has no agreement, so the seller stops, or the buyer signs a new
order. A standing step that reads "replaced" or "ended" changes no order already agreed over it (8.2-04, 10-05): the
session runs to its `until` or its cap. What stops is the buyer's software: it signs no new order until its mandate
allows one or an approver approves it (Part 2 OBT-PMT-11-06).

NOTE 2: The mode says when the money reaches the seller; when the VAT becomes chargeable follows the law of the supply.
Under the Directive, a payment made before the service is completed is a payment on account: its VAT becomes
chargeable on receipt, on the amount received (Art. 65), and a taxable customer gets an invoice for it (Art. 220(1),
point 5). In `each_unit` and `before` the money comes with or before the units; in `after` it comes once they are
used. Which supplies one summary invoice may hold, and when an invoice is due, follow the rules of the supply: Part 7
clause 7 states Portugal's.

## 13 Security considerations [SEC]

| Threat | Control |
| --- | --- |
| A forged step | The signature by the holder key that `from` names, or by a permit's key with the act in its `acts` (6.4, 9-03, 9-04) |
| A step shown to a business it was not for | `to` (9-05); in a call, Present's key binding for that receiver (6.5-01) |
| A step moved into another deal, or a third business that answers a step addressed to another | `deal`, `answers` and the addressing rule (8.1-01, 8.1-03, 9-06) |
| An accept of an old version, or two accepts that cross | A later step of a signer closes its earlier proposal once the other side gets it; receive times decide (8.2-02, 8.2-03, 8.3-04). Open in version 0: no signed word shows when a step was got, so each side reads the receive times of its own record, and two sides can read a crossing two ways |
| A proposer that regrets an agreement and back-dates a later step, or a status list | A step counts when the other side gets it, never at its `iat` or its send time (8.2-01, 8.2-03); a list in force binds its seller until its `exp` (10-05). Open in version 0: the time a side got a step is its own record's word (7-04), and a third party relies on it only with a time stamp (7-07) |
| An accept dated before the `until` but sent after it | A step counts when its receiver got it (8.2-01); a third party needs a time stamp (7-07) |
| A terms file changed after it was signed | The digest over its exact bytes (6.3-01) |
| A text that hides characters the eye cannot see (direction controls, zero-width characters) | The clean text form refuses them (Annex C); a label shows as data (5.3-10) |
| Words in a terms document that instruct an AI agent | OBT reads no clause (4-01); the business's software reads a model's reading of wording as a filter only (Part 2 Annex C) |
| A signature in its second valid form | The step digest is over the signing input (6.2-01) |
| A header that changes the algorithm or brings its own key | The header is fixed, and no key is taken from it (6.1-02, 6.4-03) |
| An agent signs beyond its mandate | The business's software checks each step before it signs (7-01); an outside agent acts only within its permit's acts and dates (9-04). Open in version 0: a permit names acts and dates, not amounts or accounts, so within them an outside agent that signs for the seller can name another `pay_to`; a business limits its agents by the acts it grants and by its own mandate |
| The other side learns a business's limits | No member holds a limit or a reason (4-03); more time carries no reason (8.4-01) |
| A caller shows one seller's terms to another | A sealed round (clause 11). Open in version 0: the round is the caller's own record, so the caller can count, leave out or re-time a sealed step, and a bidder may send more than one (11-03 counts the latest); a sealed round keeps the bids from each other, not from the caller |
| A seller changes its price under a buyer | The status entry (clause 10); without one, the seller is bound until `until` (10-07) |
| A status list held back or replayed | A short `exp`, and an order only on a current list (10-02, 10-06) |
| A session's payments past its cap | Outside the agreement; neither side takes or sends them (8.3-06) |
| A side that needs to withdraw a first proposal, end a session early or cancel an order | Open in version 0: no step does it (4.4); a first proposal closes at its `until` or when it is answered, a session at its `until` or its cap, so each side sets a short `until` |
| An agent that is not the seller's serves the seller's public standing step, takes the order and names its own account for the payments | The seller signs where it takes a token price (`pay_to`, 5.3-20), the order repeats it (5.5-05), and the buyer's software pays only there, after an agreement it checked (8.3-07); a bank transfer goes only to the account of an invoice of the deal's seller whose receipt it checked (8.3-07). Open: a `card` or `direct_debit` payment goes where the payment service sends it, which no step states; and a seller whose holder key is stolen |
| A buyer writes its own account as `pay_to` in an `offer` or an `order`, and the seller accepts it | The seller's software accepts only an account it takes money on (8.3-08) |
| A seller that says it never got an order over its standing step | Open in version 0: no signed answer shows that the seller got it (8.3-01 b). With `pay_to`, a payment for such an order still reaches the seller, so it is a dispute between the two businesses, not a loss to a third party. The seller's first statement (12-10), or a receipt that names the agreement, shows that it got the order |
| A business claims that it made a part of a deal it is not in | Nothing points up: only the seller's signed `parts` names a part (8.8) |
| The buyer above learns the price of a subcontractor's deal | A part note holds nothing of that deal, and its `for` is salted with 128 random bits (8.8-05) |
| A seller names a subcontractor that did not agree | A part note is the subcontractor's own signature, by its holder key, after a person approved it (8.8-06, 8.8-07) |
| A seller passes on more facts of a subcontractor than it agreed to show | The part fails (`shown`, 9-13 rule 4); the facts are shown all the same: not stopped |
| A buyer passes a part note up to its own buyer | It fails there (9-13 rule 2): one level |
| A seller names one part note in two deliveries | Not stopped before the note's `exp`: that a part went into this delivery is the seller's signed word, and `for` lets the two settle it (8.8-05) |
| A seller names itself as its own subcontractor | 9-13 rule 7, as far as the keys show an identifier. Under one key of its own that hides every identifier: not stopped, and such a part names a key, not a business (the NOTE under 9-13) |
| A part note read as a step, a status list or a permit that the same key signed | Its header is fixed, with its own `typ`, and its payload has no `kind` (8.8-05) |
| A deal identifier that repeats | 128 random bits (7-03), and a receiver refuses a known one at the start of a deal (8.1-04) |
| A salt that a reader guesses | 128 random bits, one per step (11-05) |

## 14 Privacy considerations [PRIV]

- A step names Business Keys by their digest. One key links the deals made with it; a business that needs deals that
  cannot be linked uses several keys (Part 1 OBT-KEY-7-07).
- A step goes only to the other business of its deal. A standing step is public, and names its seller's key digest.
- The terms document stays with the two businesses; the step carries its digest only. A digest of a document a reader
  can guess (a published standard text) shows which document it is.
- A sole trader is a person. A step names its key digest, not its name; its key shows the name only when the sole
  trader shows it (Part 1).
- The mandate never crosses: no member holds a limit, and a request for more time gives no reason (4-03, 8.4-01).
- Each side keeps the steps and the times it received them (7-04). An approval record of a person stays with the
  business and is never sent (Part 2 clause 12).
- A status list is read whole, never one entry (10-06).
- The field form (Annex D) prepares a later proof that shows a rule holds without showing the members (Part 8, T10).
- A part note is private by default: no note, no name, and a seller that does not want its buyer to see its
  subcontractors names no `parts`. A note shows the seller's buyer the subcontractor's key digest, the day the note
  ends, and the facts its key presentation shows, which are never fewer than those a key cannot hide (Part 1
  OBT-KEY-6.2-01). A subcontractor learns who the seller delivered to only when it is shown the seller's `deliver`
  (8.8-02): no object tells it, and the check fetches nothing at its address (8.8-06). Shown the `deliver`, it also
  sees the step digest of the agreement it answers; over a public standing step, the order's quantity and amount can
  then be found by trying, so a buyer shows a `deliver` with `parts` only to whom 8.8-02 names.
- A `pay_to` in a public standing step ties the business to an account on a public chain, as each payment to that
  account already does. A seller that wants its standing steps apart uses an account for each.

## Annex A (informative): eight deals

The businesses are the example sole trader of Part 1 (the seller, Portugal) and a company in Germany (the buyer);
their agents work inside each business's own software, except in A.2, where the buyer's steps are signed by an outside
agent with an Agent Permit. Each step's payload is in `signed-terms-v0/examples.json`, with its signing input, its
step digest and its field form, all made by `signed-terms-v0/make-examples.mjs`, which checks each payload against
Annex E.1. The keys, the permit, the deal identifiers and the salt are placeholders computed over stated sentences;
each document's digest is over its stated bytes. A.5 and A.6 show clauses 11 and 8.4; A.4 and A.7 show clause 12;
A.8 shows clause 8.8, with two subcontractors whose keys are placeholders too.

**A.1 An instant purchase.** The seller's shop publishes a `standing` step for its standard terms (version 2027-01, a
clean text): a report at €49.00 (`unit_price` `49.000000`, `unit` `C62`), `governing_law` `PT`, `negotiable` `false`,
a status entry, `until` the end of the year. The buyer's procurer reads the terms; its mandate allows `PT` as governing
law and €100 a purchase, so its software signs an `order` that answers the standing step with `quantity` `1.000000`
and `amount` `49.00`: that is the agreement, with no second step. The invoice names the order's digest.

**A.2 A price and payment days.** The procurer, an outside agent with a permit, sends a `request` for a consulting
service. The purveyor answers a `quote`: €1,200.00, pay in 14 days. The procurer's private mandate allows up to €1,100
and asks for 14 days or more, so it answers an `offer`: €900.00, pay in 60 days. The purveyor's mandate is not under
€950 and at most 30 days, so it answers a new `quote`: €1,000.00, pay in 30 days. Both terms are inside the procurer's
mandate: it signs an `accept` that names that quote. Neither side ever saw the other's limits. Each step of the buyer
names the permit, and its `until` is inside the permit's `adm_exp`.

**A.3 A statement of work, redlined twice, paid in two invoices.** The purveyor's `quote` carries a statement of work
(version 1, a PDF): a website for €12,000.00, the seller keeps the rights and gives a licence. Intellectual property is
"ask a person" in the procurer's mandate: the buyer's person redlines it to version 2 (the rights pass to the buyer),
and the software sends it as an `offer`. On the seller's side the same rule stops the purveyor; its person answers
with version 3 (the rights pass once the last invoice is paid; €13,500.00), a new `quote` that answers the offer. The
buyer's person approves, and the procurer signs the `accept`. The seller issues two invoices, a deposit of 30% and the
rest on delivery; each names the `accept`'s digest, and each gets its receipt. The last quote sets `deliver_by` 30
April. When the site is live, the purveyor signs a `deliver` that answers the `accept`, and the procurer's software
answers a `confirm`: the record shows a delivery in time, confirmed (8.7). The chain of four steps shows who
proposed each version, and which one both sides signed. Q1 and F1 carry a `ref`, the version's id in the tool; a `ref` is optional, and Q2 has none.

**A.4 Pay per use: a stream paid by the minute.** The buyer's agent watches a training stream that the seller sells at
€0.10 a minute (`unit_price` `0.100000`, `unit` `MIN`), on its standing terms. At the start, the buyer's software shows
its Business Key (Part 4) and signs one `order`: `cap` €30.00, `payer` itself, `until` the end of the month, and
`settles` `each_unit`, one of the two modes the standing step takes (`each_unit` and `after`). The terms name the
seller's account for the token (`pay_to`), and the order repeats it. Each minute, a payment over x402 names the deal and
nothing more, and goes to that account only (8.3-07). On 1 March the seller signs a statement for February: 214 minutes, €21.40,
`total` €21.40; the buyer's software answers a `confirm`. The seller's invoice for February agrees with the statement,
with its receipt; the invoice names the agreement (8.6), and the buyer's software checks the receipt before the buyer books it. A euro e-money token on
a named network (a made-up CAIP-19 asset in the example) may pay each minute, as the terms allow it; the invoice and
its receipt are in euro, with no rate. The buyer is a business in another Member State: the VAT on each minute is the buyer's to
account for (reverse charge, Directive 2006/112/EC Art. 196), and the law of a seller in Portugal asks its invoice by the 15th day of the next month; Part 7
clause 7 marks open whether one invoice may hold the month's minutes there.

**A.5 A sealed round.** The buyer asks for a German translation with a sealed call: `sealed_until` 8 April, `until` 9
April. The seller makes and signs its quote (€640.00, with a `salt`), keeps it, and sends a `sealed` step whose `seal`
is that quote's step digest. After the close it sends the quote; its digest is the seal, so it is in the round, and
the buyer accepts it.

**A.6 More time.** The seller's quote is open for two days. The buyer's person is away, so the buyer's software sends a
`request` that names the quote and asks for 12 May, with no reason. The seller answers with the same quote and the new
`until`, which closes the old one. The person approves, and the software accepts the new quote.

**A.7 Pay per use over a payment channel.** The seller sells calls to its API at €0.002 a call (`unit` `C62`), paid
after use only (`settles` `after`). The buyer's software makes a payment channel on the rail whose receiver is the
seller's `pay_to`, and signs an `order`: `cap` €50.00, `until` the end of March, `settles` `after`, and the channel's
identifier in `rail_ref`. The order over the standing step is the agreement, so only then does it lock money in the
channel (8.3-07). Each call carries a
voucher of the channel, which raises the most the seller may take; the buyer's deposit stays the buyer's money. On 14
March the channel's rule makes the seller take money: that ends the first period. The seller signs a statement for 1
to 14 March (9,000 calls, €18.00, `total` €18.00) and invoices it; the buyer confirms. On 1 April the second statement
covers the rest of March (6,500 calls, €13.00, `total` €31.00), with its invoice and a `confirm`. The two invoices
together are at most the last voucher (12-06).

**A.8 The parts of a delivery.** The seller translates a product catalogue for €8,000.00 and gives the French part
to one subcontractor and the German part to another. Each subcontractor made its own deal with the seller, with its own
`deliver`. When it delivers to the seller, each signs a part note with the holder key of its own Business Key: `to` the
seller, `exp` 1 September 2027, `shown` the digest of the key presentation it lets the seller pass on, and `for` the
salted digest of its own `deliver`. The seller's `deliver` D1 names the two part digests in `parts`, in byte order,
and goes to the buyer with the parts file. The buyer's checker gives each part `ok`; it sees the subcontractors' key
digests and the facts their presentations show, and nothing of their deals with the seller. The buyer's `confirm`
confirms the delivery, and nothing of a part. No note names the buyer: each names only the seller it delivered to.

## Annex B (informative): a generic adapter

A tool that makes or keeps the documents of a deal (a compare and redline tool, a contract manager, an e-signature
tool, an agent framework) can carry deal steps without holding a key. An adapter has these calls:

1. **Make a step**: its kind, the bytes of the terms document, the step it answers, the plain members, the tool's
   `ref`.
2. **Sign it**: the tool sends the step to its business's OBT software, which holds the key, checks the step against
   the private mandate (Part 2) and signs it, or asks a person first. The tool is a connected app, as a receipt's
   `made_by` already names one (Part 3); it never holds the business's key.
3. **Check a step against a file**: who signed it, that the file in hand has the step's digest, which step it answers,
   and whether its `until` has passed.
4. **Read a chain**: the steps of one `deal` in order; the agreement, if there is one; the open quotes and offers; a
   `decline`.
5. **Clean a text**: the clean form of a plain text (Annex C), to give back the bytes of a copy an editor or a mail
   program changed, or to test that a file that names the form `obt-text-1` is its own clean form.
6. **Ask a person**: make the approval challenge for one or more steps or part notes, and check an approval record
   (Part 2 clause 12).
7. **Make a part note**: for a subcontractor, the note of 8.8-05 over its own `deliver` to the seller, signed by the
   business's OBT software after a person approved it; and **check parts**: the code of each entry of a `deliver`'s
   `parts`, from its parts file (9-13).

A step travels beside its file (a sidecar, `<file>.obt.jws`), in an A2A extension's metadata, or in an HTTP or MCP call
as Present carries a proof (Part 4). A tool that does this may say that it implements OBT Part 11 and its version
(Part 9); "compatible" is the tool's own word, never OBT's, and the present document requires no product (a NOTE of 5.3 names Git only as an example of a tool's own id).

A seller's terms page, made from the terms file, can show beside it, outside the file: the version, the file's SHA-256
and the address of its standing step. A person then sees that the page and the signed file are the same text.

## Annex C (normative): the clean text form `obt-text-1`

The digest of a step is always over the exact bytes of the file. The clean text form adds one thing: a plain text that
names the form `obt-text-1` is its own clean form, and anyone can test that. The cleaner is for a person or a tool that
holds a copy an editor or a mail program changed: it gives back the same bytes, so the same digest.

One principle: the cleaner removes only a difference the eye cannot see, and it refuses a character the eye cannot
see. It never repairs. Its input is plain text only (Markdown counts as characters): HTML, PDF and word processor files
are never its input, because what a reader sees there is the rendering, not the bytes, and text that a style hides is
in the bytes and not on the screen. A seller keeps its terms as one clean text file; its web page of the terms is made
from that file and shows the file's digest, so a reader of the page can find the bytes it signed.

| Id | Requirement |
| --- | --- |
| OBT-TRM-C-01 | Version 1 of the cleaner takes these steps, in order. (1) The bytes are UTF-8, or the text is refused; one byte order mark at the start is dropped, and one anywhere else is refused by step 2. (2) A character is refused when it is a control character other than TAB, LF and CR, a format character, a default ignorable character, a private use, surrogate or unassigned code point, or a line or paragraph separator (the Unicode properties Cc, Cf, Default_Ignorable_Code_Point, Co, Cs, Cn, Zl and Zp). (3) CR LF and CR become LF. (4) The text is put in Normalization Form C [11]. (5) Every space separator (the property Zs, the no-break space among them) becomes U+0020. (6) No space or TAB ends a line: those at a line's end are removed. (7) Every LF at the end of the text is removed, then one LF is added: the text ends with exactly one LF. |
| OBT-TRM-C-02 | The cleaner does nothing else: no change of case, of quotes or of spaces inside a line, and no compatibility normalization. When step 1 or 2 refuses, there is no clean form. |
| OBT-TRM-C-03 | A file that names the form `obt-text-1` (5.3-08) shall be its own clean form: the cleaner gives back the same bytes. A checker that holds such a file refuses the step when the cleaner refuses the file or gives back other bytes (9-08). |
| OBT-TRM-C-04 | A version of the form never changes; a new rule is a new form, with a new name. |
| OBT-TRM-C-05 | The reference cleaner is `cleanText` of the reference checker, with the cleaner vectors of Annex E.3. It reads the character properties of the Unicode version of the JavaScript engine that runs it. **[open]**: the Unicode version that version 1 of the form fixes. |

Step 2 refuses every direction control, zero-width character, variation selector, filler and tag. A cleaner built on a
later Unicode version knows more assigned characters, so it may accept one an earlier cleaner refuses; Unicode's
normalization stability keeps Normalization Form C the same for every character both know, so the outcome can be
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

A step is 81 elements. Not in the field form, since no rule a proof would check reads them: `terms.media_type`,
`terms_uri`, `terms_name`, `terms_version`, `status.status_list.uri` and `ref`.

The rules a business's mandate can hold (Part 2 Annex C) are of kinds a circuit can check over these elements: a
range (`at_most`, `at_least`), membership of a set (`one_of`, `none_of`) and equality (`equals`).

## Annex E (normative): schema and code lists

### E.1 Schema

`signed-terms-v0/deal-step-v0.schema.json` (JSON Schema 2020-12) validates the payload of a step: the members, their
forms, which kind takes which member, and the conditions between members that a schema can state. Its patterns are read
as 5.1-10 says. The rules a schema cannot state are a checker's own: 5.1-01 (I-JSON), 5.1-04 (64-bit integers),
5.1-07 (the order of `payment_methods`, and of `parts` with 5.3-35), 5.1-09, 5.2-02, 5.2-03, 5.3-05 (`to` differs from `from`), 5.3-09 (2048
bytes), 5.3-10 (Normalization Form C, 31 bytes), 5.5-04, 5.5-05, 5.5-07, 5.3-13 and 5.3-15 (a `currency` and a `unit` on their EN 16931 lists, E.2), 5.3-20 (`pay_to` on the chain of its `asset`), 5.3-31 (the order of `settles`), 5.5-08, the rules of 12-10 and 12-11 that a statement shows alone (9-02), C4 for an `order` (its form depends on the step it answers), C7 and C8 (they read the round and the answered step), and clauses 6 to 12 and Annex C. The example
deals of Annex A validate against it.

`signed-terms-v0/part-note-v0.schema.json` validates the payload of a part note (8.8-05), and
`signed-terms-v0/parts-file-v0.schema.json` a parts file (8.8-08); both are a working minimum, as clause 8.8.2 is. A
checker holds what they cannot state: the header of 8.8-05, `to` differs from `from`, no part digest twice in a parts
file, and the rules of 9-13. The part notes of Annex A.8 validate against the first.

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
| A second `deliver` in a deal that is no session, or a second `confirm` of one `deliver` | Refused (8.7-01, 8.7-02) |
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

Software that signs steps for a business states, per version: the kinds it signs; whether it signs with an Agent
Permit's key; whether it takes part in sealed rounds and gives more time; whether its standing steps name a status
entry, and where the list is hosted. A checker states which steps of clause 9 it takes, and whether it checks the clean
text form (Annex C). A tool that only carries steps states which calls of Annex B it has.

## Annex H (informative): mapping to standards

| Standard | What it gives |
| --- | --- |
| JWS (RFC 7515), ES256 | The step's signature, by the same key as the Business Key's holder key binding |
| A2A | A step travels in an A2A extension's typed metadata (Part 4): level 3 |
| x402 and other payment rails | A payment names the deal it pays; OBT checks no payment |
| UCP (an agent checkout protocol), with AP2 for the payment | Level 1: the `order` travels with the checkout request (Part 4), and the payment's own mandates stay AP2's |
| EN 16931 | An invoice names the agreement in its contract reference (BT-12) or its purchase order reference (BT-13); a session's lines in BT-129, BT-130 and BT-146 |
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

Example, the deal of Annex A.4: step form `9-WR9KcrU3P9d2bFdjEljA`, bank form `OBTF7E591F4A72B5373FD7766C57631258C`.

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

An `eip155` address is written with a mixed case as a checksum in x402 (EIP-55) and in lower case in `pay_to`: the
two are compared on their hexadecimal digits, whatever the case, and the chain of `pay_to` with the rail's CAIP-2
`network`.

### I.3 What the seller's software does with it

It counts a payment that names a deal it holds to that deal's session, and a payment over a channel that an order
names in `rail_ref` to that order's session. The deal is no secret (I.4), so it counts to a session only a payment it
ties to the session's payer: one over the channel or authorisation `rail_ref` names; one from the token address or the
account of a payment made in the call that presented the order (Part 4); or one from an account the seller already
ties to that payer (the account of an earlier payment of the payer that the seller matched, or one the terms name). So
a bank transfer with no `rail_ref`, in `before` or in `after`, counts only from such an account. A payment that names
the deal from elsewhere is outside the session, and the seller treats it as any payment it cannot match, until it ties
that account to the payer by its own means. A payment that names no deal, or a deal the
seller does not hold, is outside OBT: the seller treats it as any payment it cannot match.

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

## History

| Version | Date | Change |
| --- | --- | --- |
| outline | 3 December 2026 | First outline: one signed object for any terms, the deal step; the agreement; the three levels of a sale; three worked deals; a generic adapter for tools. |
| outline | 3 December 2026 | The standing step (a seller's terms for anyone) and the order that takes it as the agreement; payments and sessions (one order with a unit price, a unit and a cap; one summary invoice; OBT checks no payment); any payment means, a stablecoin among them, with the invoice in an ISO 4217 currency; a fourth worked deal, a stream paid by the minute. |
| outline | 3 December 2026 | Pay per use named as its own pattern, with the order of its checks and the limits a private mandate holds for it; a standing step's labels (`terms_name`, `terms_version`), one file for each version at `terms_uri`, and an optional status entry with Part 3's values (0x01 cancelled, 0x0C replaced): an order received after the list shows the change is no agreement; a token named by its network and asset (CAIP-19 or ISO 24165); the form `obt-text-1` a step may name, which a checker tests; Annex B's fifth call, "clean", and a seller's terms page; Annex C, the clean text form. |
| outline | 3 December 2026 | The agreement's rules: only the business a step was addressed to answers it; a standing step has no deal, and each order over it starts its own; a step answers the latest open step, and a deal has one agreement; times are NumericDate and an answer counts when received; the terms digest is `sha256:` and base64url over the stored bytes; plain members are agreed terms; a step names its permit, and its `until` is inside the permit's; an order over a standing step repeats its terms, currency, law and price; a session names its payer, one per deal, and money in another unit is counted at the terms' rate. Annex C: a seller's terms page is made from its clean file and shows its digest. |
| outline | 3 December 2026 | `negotiable`: a `standing` step or a `quote` may say that the seller takes no `offer` on its terms, so an agent does not spend rounds on it. |
| v0 working draft | 4 December 2026 | First normative text, from the outline. Every member has one exact form and a requirement id, every list a top length and an order; the kinds are a closed list (a new kind, `sealed`); the presence of each member by kind; prices before VAT, a standing step priced by `unit_price` and `unit`, an order of three forms (a total, a purchase by quantity, a session); the header (`typ` `obt-step+jwt`, `alg` `ES256`, no key in it) and how a receiver finds the key; the step digest over the signing input and the terms digest over the stored bytes; who answers which step, when a step is open, the agreement, one per deal, crossing accepts; more time with no reason; what an invoice names; the check in twelve steps; the status of a standing step signed with the seller's holder key; sealed offers; the session's money and its summary invoice; Annex C normative; Annex D, the field form for a later proof over BN254, with `commitment` reserved; Annex E, the schema and the example deals as payloads. Tokens are named by CAIP-19 only. |
| v0 working draft | 4 December 2026 | A note under 5.2: Part 12 (an outline) plans two more kinds, `deliver` and `confirm`, and a member `deliver_by`; not part of version 0. Annex A's title says six deals. |
| v0 working draft | 4 December 2026 | Receive times decide: a proposal closes when the other side gets its signer's later step, never at a send time (8.2-02, 8.2-03, 4.4); crossing accepts: the one got first agrees (8.3-04); an order over a standing step agrees while a list that shows 0x00 is in force (10-05, 9-07). 8.1-01 and 9-06 name the exception of 8.1-02. The plain member wins over a terms document that states another value (8.5-01). A refused offer under `negotiable` closes nothing (8.1-05). A step's `until` within its key's `exp` (7-08, 9-03); a later checker of a permit relies on the receiver's record (9-04). 12-04 the invoice names the agreement; 12-06 the payments' rounding; clause 12 NOTE cites Part 2 11-06; E.1 names 5.3-13, 5.3-15 and C4 as a checker's own; Annex A.3's refs; Annex B; Annex F. |
| v0 working draft | 4 December 2026 | Delivery in version 0: two more kinds, `deliver` (the seller, over the step that made the agreement, one per deal) and `confirm` (the buyer, over the `deliver`, one per deal), and the member `deliver_by` (in a quote, an offer or an order, never in an order over a standing step); clause 8.7, 5.2, 5.3-30, 5.4 (two columns, C8), 9-06, 9-07, Annex D (kinds 9 and 10, position 26, 57 elements), E.2, A.3 and its two new example steps, Annex F. 6.5-01 and 6.4-03 point to Part 4's bindings and to Part 1 OBT-KEY-6.1-01, with no open point left. 7-01: the software that signs may be an outside agent's. 8.1-05: the seller may also decline. Annex I (informative, a working minimum): how each payment means names its deal, with a bank form of `deal` for SEPA. |
| v0 working draft | 4 December 2026 | The check of a step is built: 9-12 lists the reference checker's codes by row, E.3 names its signed vectors, C-05 its cleaner. 5.3-23: a step is valid before its `until` and closed at it. 9-02 names 11-01; 9-06 names 8.7-04 and reads the answered step as the checker holds it; 9-07 names 8.1-04, and a receiver that lacks a fact of its record has not checked the step; 9-10 names 5.4 C7. |
| v0 working draft | 4 December 2026 | 5.3-13 and 5.3-15: `currency` and `unit` are read against the EN 16931 lists of edition v17b (the receipt's code list file for currencies, `signed-terms-v0/en16931-units.json` for units), not by their form alone; the reference checker reads them (row 9-02). |
| v0 working draft | 4 December 2026 | 12-04: a session's invoices are those the invoicing rules of the supply ask (Directive Art. 219a); one summary invoice per calendar month only where those rules allow it, under that State's conditions (Art. 223 and its second paragraph; Part 7 clause 7 for Portugal). NOTE 2 of clause 12: a unit is paid after it is used; a payment before it is a payment on account (Arts. 65, 220). A.4 says its buyer is a business in another Member State, with its invoice date. |
| v0 working draft | 4 December 2026 | Sessions are paid in one of three ways, named by the new member `settles` (5.3-31): `each_unit`, `before` or `after` (12-09); a standing step lists the ways its seller takes, and a session order names one (5.5-08). A session's `deliver` is its statement of one period: `period_start` and `period_end` (5.3-33), `quantity`, the agreement's unit, unit price and currency, `amount` and `total` (5.3-34), all or none (5.4 C9; 12-10); one statement for each invoice of units used, and the invoice agrees with it (12-05); in `after`, each taking of money by the seller ends a period; a late unit is corrected by a credit or debit note (12-11); one `confirm` for each statement (12-12, 8.7-02); in a `deliver` and a `confirm` the seller and the buyer are the businesses, so a renewed key still holds (8.7-06); whether a deal is a session is read from the agreed terms (9-07). `rail_ref` (5.3-32, 12-13): the rail's own identifier of the session's channel, one per deal; OBT makes nothing of the rail from the deal. 12-06: the payer signs a ceiling, not a total, so the invoices are at most the last ceiling. 12-04: Art. 223 asks every Member State to allow a summary invoice for a calendar month. NOTE 2: Art. 220(1) point 5 only. Annex I: the paragraph on x402's `payment-identifier` is gone (it put the deal inside x402's own payload, against Part 4 OBT-PRS-5.1-04, and a stranger who knew the deal could use the next identifier first); a payment over a channel named in `rail_ref` needs no deal reference. Annex A.4 has a statement and a confirm; new A.7 (`after`, over a payment channel). Annex D: 63 elements. 9-03 and 9-04: a checker that lacks the key's `exp` or the permit's `adm_exp` has not checked the step; 9-12: a result says whether it made every row that applies, and which rows it did not make. "One summary invoice" is no longer stated as a rule (3.1, 4.5, 8.6-03). |
| v0 working draft | 4 December 2026 | The seller signs where it takes a token price: `pay_to` (5.3-20), a CAIP-10 account id on the chain of the entry's `asset`, in every `token` entry; the order repeats it (5.5-05); the buyer's software sends or locks a token payment only to it, after an agreement it checked, and a bank transfer only to the account of an invoice whose receipt it checked (8.3-07); 4-02 says a `pay_to` moves no money. A party that serves a seller's standing step and names its own account is a threat with its control (clause 13); card and direct debit payments stay open. Clause 14: a `pay_to` ties a business to a public account. Annex I.2: the receiver in x402's `exact` and `batch-settlement`. Annex D: 79 elements. Annexes A, E and F follow. |
| v0 working draft | 4 December 2026 | 5.1-03: a JSON number is an integer, with no fraction part, no exponent and no `-0`; the reference checker does not read the spelling. 5.1-04 names the period dates. 9-06: 8.7-01 holds for a `deliver` in place of 8.1-01, and 5.5-05 and C4 for an `order`. 9-07: over the receiver's own `accept`, the `deliver` is the seller's statement that it made the agreement. 9-11: the members of a request for more time are not checked. E.3: the vector generator is the editors' and is not published. |
| v0 working draft | 5 December 2026 | Clause 13: an order over a standing step has no signed answer, so a buyer cannot show that the seller got it; named as open, with what shows it later. |
| v0 working draft | 5 December 2026 | The parts of a delivery (new 8.8: a delivery can name the businesses that made parts of it, and no step names the deal a business is a part of): a `deliver` that is no statement may name, in `parts` (5.3-35), the part notes of its subcontractors by their part digests (8.8-03); the pointer goes down only. Core: 8.8-01 to 8.8-04, 5.4 C9 (a statement carries no `parts`), 9-02 (`parts` read for its form only). Working minimum: the part note (8.8-05 to 8.8-07: its header, members, holder key only, the subcontractor's duties), the parts file (8.8-08), keeping (8.8-09), and the check of a part (9-13) with nine codes beside the step's code. Scope, 3.1 (subcontractor, part note, part digest, parts file), clauses 13 and 14, Annex A (A.8, eight deals), Annex B, D (`parts` at 32: 81 elements), E.1 (two new schemas) and F follow. |
| v0 working draft | 5 December 2026 | 8.3-07: the buyer's software also pays after its own `accept` of the seller's quote or offer, sent while that step was open by its own record (a late accept is its risk). 8.3-08 (new): the seller's software accepts a step, or takes an order, that names a `pay_to` only for an account it takes money on. 8.3-06 and 12-03: a session's payment counts by the units it pays; 12-09: a taking after `until` pays only units used before it, and ends the last period. 8.7-06: an equal `vat_id` alone joins two keys only when no other identifier that both show differs. 9-02: a statement's `period_end` is not after its `iat` (12-11). 9-07: the open check reads only the checker's own proposal; a `deliver` over the receiver's own `accept`, or over its own `order` on a standing step it holds, is the seller's statement that it made the agreement, at the time the receiver sent that step. 9-12: 9-10 is never a row not made, and a receiver whose record lacks a fact gets `no_record`. 12-04: Directive Art. 223's summary invoice is told as what the Directive asks of each Member State, not as a rule of OBT. 8.3-05: a `decline` answers only a step that 5.2 lets it answer. 12-10: the receiver reads `period_end` by its own clock, with no tolerance; the seller's duty is stated with "shall". 5.3-28 names no product (the NOTE of 5.3 keeps its example). 4.5: a session over a standing step is a sale of level 1. 5.5-05: a session order over a standing step carries `settles`, and `rail_ref` when the rail has one. Annex A.4: the invoice names the agreement; A.7: the buyer locks money only after the order is the agreement. Annex I.2: a lower-case `pay_to` and an EIP-55 `payTo` compare on their hexadecimal digits. Annex I.3: which payments tie to a session's payer, a bank transfer with no `rail_ref` among them. 3.1: a plain member names the time of delivery. Annex E.3 names the part vectors. 9-13 rule 7 names the identifiers that make two sides other businesses (`tax_id`, `euid`, `lei`; two VAT numbers that differ do not), and 8.7-06 likewise; a receiver's own keys are one business only when its record names them as one group. 9-06: the answered step and the steps a record holds are held to 9-01 and 9-02 again. 9-07: a `deliver` and a `confirm` ask nothing of "open". 9-12: the order of the agreement rule and the statement rules. 8.8 has two sub-clauses, 8.8.1 (core) and 8.8.2 (a working minimum, marked Future), and 9-13 is in its own sub-clause 9.1, marked Future. |
| v0 working draft | 5 December 2026 | Foreword: the list of the family names Part 12, Track Record. |
| v0 working draft | 5 December 2026 | Words that say what version 0 does not stop: 4.4 (a first proposal cannot be withdrawn, and no step cancels an agreed order); clause 13 marks as open that no signed word shows when a step was got, that a permit names no amount and no account, that the caller of a sealed round holds its record, and that no step ends a session early. 8.3-07: a bank transfer goes only to an invoice of the deal's seller, matched as 8.7-06 says. The NOTE under clause 12: a replaced standing step changes no agreed order; what stops is the buyer's software. 4.4: a first proposal stays open until its `until` passes or until it is answered. Clause 9's lead names 9-01 to 9-12. 9-06: every step, a first step too, is refused when it was got at or after its own `until` (`step_expired`, in 9-12's table); the steps a checker holds are held to their header again, and the rows their codes are reported under are named. 9-07 reads the receiver's own proposal. 8.7-06: a `vat_id` of one key equal to a `tax_id` of the other, as 9-13 rule 7. 9-13: a checker that is not the receiver gives a part the receiver's kept code, and makes no rule of it. |
