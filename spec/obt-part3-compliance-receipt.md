# OBT Part 3: Compliance Receipt

**Version:** v0 working draft, 30 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code and schemas under Apache 2.0 (Part 9). The editors' company seeks no
patent on what this document describes. Part 9 gives the royalty-free promise of every
contributor (Regulation (EU) No 1025/2012, Annex II).

## Foreword

This document is Part 3 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track record. It follows the skeleton of ETSI technical specifications so
that it can be taken up as it stands.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- A Compliance Receipt is a signed statement about one invoice, credit note or debit note.
- The issuer of the document signs it with its company seal.
- It says which document it covers, what VAT treatment the issuer decided for its lines and under which law, which
  facts the issuer checked, and what the tax authority answered.
- Anyone can check it for free, without asking the issuer. Only the status list, the revocation list of the
  certification authority and, once, the type metadata need the network.
- The issuer can later say "do not rely on this" through a public status list. The issuer is never asked about the
  receipt being checked.
- The tax ids of the seller and the buyer are hidden by default. The holder chooses to show them.
- The receipt never replaces the invoice. The invoice stays the legal document.

## Introduction

An AI agent that buys for a business has to book the VAT of each invoice: who owes it, at which rate, under which
article, and whether the document still stands. Today it reads a PDF. A Compliance Receipt gives it the same facts as
signed data: the issuer's VAT decision, the checks behind it, and a status the issuer keeps current. The receipt is an
electronic attestation of attributes in the SD-JWT VC format, profiled on ETSI TS 119 472-1 [1].

## 1 Scope

The present document specifies the Compliance Receipt: its data model (clause 5), encoding (clause 6), issuance
(clause 7), presentation and checking (clause 8), status (clause 9) and trust anchors (clause 10).

Version 0 covers a document that the issuer itself issued (`document.source` = `issued_by_issuer`) and that is
either:

- of type 380 (invoice), 381 (credit note), 383 (debit note) or 386 (prepayment invoice), the seller's own or
  self-billed: drawn up by the buyer (`document.self_billed`, 5.3-23); or
- a payment document where the governing State's invoicing rules make one (`payment_document`, 5.3-24, 5.3-25).

Version 0 does not cover a document another system issued, or a document issued before the issuer started to make
receipts.

A line that is not a supply has no place of supply to state (clause 5.5, `place_of_supply`), so a document that holds
one gets no version 0 receipt. Examples: an invoice with a multi-purpose voucher sold beside goods, and a document for
goods or services handed over for a single-purpose voucher. Each transfer of the multi-purpose voucher "shall not be
subject to VAT" (Directive Art. 30b(2)). The handing over of those goods or services "shall not be regarded as an
independent transaction" (Art. 30b(1)).

The rules of a country (its document kinds, its national codes, its keeping period, its tax authority's answer) are in
that country's annex (Part 7). The present document names no country in a normative rule.

The receipt is not a qualified electronic attestation of attributes. Clause 10.4 says what a qualified profile changes.

## 2 References

### 2.1 Normative references

- [1] ETSI TS 119 472-1 V1.2.1 (2026-02): "Electronic Signatures and Trust Infrastructures (ESI); Profiles for
  Electronic Attestation of Attributes; Part 1: General requirements".
- [2] IETF RFC 9901: "Selective Disclosure for JSON Web Tokens" (SD-JWT), and draft-ietf-oauth-selective-disclosure-jwt-22,
  the version [1] cites.
- [3] IETF draft-ietf-oauth-sd-jwt-vc-13 (the version [1] and [5] cite) and draft-ietf-oauth-sd-jwt-vc-27: "SD-JWT-based
  Verifiable Digital Credentials (SD-JWT VC)".
- [4] IETF draft-ietf-oauth-status-list-20 (the version CIR (EU) 2026/1731 sets for attestations issued to
  wallets), and -13 (cited by [1] before that act), -14 (cited by [5]) and -21: "Token Status List".
- [5] OpenID for Verifiable Credentials High Assurance Interoperability Profile 1.0 (HAIP).
- [6] IETF RFC 3161: "Internet X.509 Public Key Infrastructure Time-Stamp Protocol (TSP)".
- [7] IETF RFC 5280: "Internet X.509 Public Key Infrastructure Certificate and CRL Profile".
- [8] IETF RFC 7515 (JWS), RFC 7518 (JWA), RFC 8259 (JSON), RFC 7493 (I-JSON), RFC 3339 (date and time), RFC 4648 (base64url).
- [9] EN 16931-1:2017+A1:2019: "Electronic invoicing - Part 1: Semantic data model of the core elements of an
  electronic invoice", and its code lists: UNTDID 1001, UNCL 5305, the VATEX code list, ISO 4217, ISO 3166-1
  alpha-2, in the edition the receipt names (`code_lists.en16931`).
- [10] Council Directive 2006/112/EC on the common system of value added tax, as in force at the tax point.
- [11] Council Implementing Regulation (EU) No 282/2011, as in force at the tax point.
- [12] Regulation (EU) No 910/2014 as amended by Regulation (EU) 2024/1183 (eIDAS).
- [15] Commission Implementing Regulations (EU) 2024/2977 and 2024/2979 as amended by Implementing Regulation (EU)
  2026/1731 of 15 July 2026 (OJ L, 22.7.2026; in force on the twentieth day after publication). Art. 4(1) of
  2024/2977: "Electronic attestations of attributes issued to wallet units shall comply with at least one of the
  standards set out in Annex II of Implementing Regulation (EU) 2024/2979". That Annex II: "The technical
  specifications set out in clauses 2 to 6 of ETSI TS 119 472-1 V1.2.1 (2026-02) apply", with adaptations.
- [13] ETSI TS 119 182-1 V1.2.1: "JAdES digital signatures; Part 1: Building blocks and JAdES baseline signatures".
- [14] ETSI EN 319 422 V1.1.1: "Time-stamping protocol and time-stamp token profiles".
- [16] OBT Part 10: "Legal references (LexPin profile)" (`obt-part10-legal-references.md`), for the optional `ref` of
  a `law` entry (OBT-RCP-5.5-37). The reference itself is LexPin v0, a standard of its own:
  https://lexpin.org/spec/lexpin-v0. Its code and test vectors are at https://github.com/lexpin-standard/lexpin.
- [17] CEN/TS 16931-3-2:2020: "Electronic invoicing - Part 3-2: Syntax binding for ISO/IEC 19845 (UBL 2.1) invoice and
  credit note", and CEN/TS 16931-3-3:2020: "Electronic invoicing - Part 3-3: Syntax binding for UN/CEFACT XML
  Industry Invoice D16B".
- [18] W3C Recommendation, 18 July 2002: "Exclusive XML Canonicalization Version 1.0".
- [19] IETF RFC 9110: "HTTP Semantics" (clause 8.3).

### 2.2 Informative references

- [i.1] Regulation (EU) 2016/679 (GDPR).
- [i.2] OBT Parts 0, 1, 2, 4, 5, 6, 7, 8 and 9; the OBT glossary.
- [i.3] GOBL (Go Business Language): the envelope, its `head` (`uuid`, `dig`) and the digest of its body, https://github.com/invopop/gobl.
- [i.4] ETSI TS 119 602 (lists of trusted entities: the OBT issuer list, Part 5); ETSI TS 119 412-6; ETSI EN 319 422 (time-stamp profiles).
- [i.5] Peppol BIS Billing 3.0; the EN 16931 validation artefacts (CEN/TC 434).
- [i.6] Council Directive (EU) 2025/516 (VAT in the Digital Age, ViDA).
- [i.7] Regulation (EU) 2024/1624 (the AML Regulation), Art. 22(6): the two means through which an obliged entity
  obtains what it needs to verify the identity of a customer: an identity document, passport or equivalent, with
  information from reliable and independent sources where relevant (point (a)), or "the use of electronic
  identification means which meet the requirements of Regulation (EU) No 910/2014 with regard to the assurance levels
  'substantial' or 'high' and relevant qualified trust services as set out in that Regulation" (point (b)). A receipt
  is neither.
- [i.8] Directive (EU) 2022/2555 (NIS2).


## 3 Definition of terms, symbols and abbreviations

### 3.1 Terms

- **receipt:** an OBT Compliance Receipt; a credential of the type `https://openbusinesstrust.eu/vct/receipt/v0`.
- **document:** the invoice, credit note, debit note or payment document a receipt covers.
- **payment document:** a document that records only the payment of documents already issued, and bills no supply,
  where the governing State's invoicing rules make one (5.3-24, 5.3-25). Portugal's receipts (recibos) are such
  documents.
- **issuer:** the legal person that signs the receipt. In version 0 it also issued the document.
- **holder:** anyone who holds a receipt: the seller, the buyer, their accountants, a financier.
- **checker:** a relying party that checks a receipt (eIDAS Art. 3(6)).
- **decision:** the VAT treatment the issuer decided for a set of the document's lines, or for one document-level
  charge or allowance.
- **governing State:** the State whose invoicing rules govern the document (Directive Art. 219a), which the receipt states in `governing_state` (OBT-RCP-4-02). For a supply placed outside the Union by a seller established outside it, no Member State's invoicing rules apply, and it is the seller's State (4-02).
- **tax point:** the chargeable event of the supply (Directive Arts. 62 to 67), as the country annex reads it.
- **country annex:** the part of Part 7 that defines one country's codes and rules.
- **country block:** a member of the receipt named by a lower-case ISO 3166-1 alpha-2 code, whose members a country
  annex defines.
- **status list:** a Token Status List [4] published by the issuer.
- **type metadata:** the file the `vct` names, which states the receipt type's members, promise and limits.
- **OBT host:** the server under `https://openbusinesstrust.eu` that stores and serves status lists. The editors run it
  until the spec has a neutral home (Part 9, clause 11).
- **standby key:** a key of the OBT host that an issuer authorises in advance to sign fresh copies of its receipt and
  key lists if it stops (clause 9.6). It signs no permit list.
- **attested check:** a check whose answer a trusted execution environment signed (clause 5.7.3).

### 3.2 Abbreviations

AT: Autoridade Tributária e Aduaneira · EAA: electronic attestation of attributes · ELI: European Legislation
Identifier · NSM: Nitro Security Module · OSS: One-Stop Shop · PCR: platform configuration register · SD-JWT:
selective disclosure JWT · TEE: trusted execution environment · TSL: Token Status List · VIES: VAT Information
Exchange System.

## 4 General concepts

### 4.1 Actors

| Actor | Does |
| --- | --- |
| Issuer | Issues the document, decides its VAT, makes the checks, makes and signs the receipt, keeps its status |
| Seller | The supplier on the document. In version 0 it is the issuer's client or the issuer itself, except on a self-billed document (5.3-23) |
| Buyer | The customer on the document. On a self-billed document it is the issuer's client or the issuer itself: the issuer issues the document for it, in the seller's name and on the seller's behalf where the governing State asks it (Directive Art. 224) |
| Holder | Keeps the receipt and shows it, with or without the hidden tax ids |
| Checker | Checks the receipt: signature, chain, type, status, time stamp, binding to the document |
| OBT host | Stores and serves the issuers' signed status lists and type metadata |

### 4.2 Flow

```
Issuer                                                     Buyer (or its agent)        Checker
  | 1. decide the VAT per line; run the checks                |                           |
  | 2. mint the receipt's address; print it on the document   |                           |
  | 3. issue the document; report it where the annex says     |                           |
  | 4. on the authority's answer: hash the final document,    |                           |
  |    make and sign the receipt, get its time stamp          |                           |
  | 5. -------------------- document + receipt -------------> |                           |
  |                                                           | 6. -- receipt (chosen ---> |
  |                                                           |       disclosures)        | 7. check offline;
  |                                                           |                           |    fetch the status
  | 8. later: cancel / suspend / withdraw / replace --------> status list (OBT host) <---- |    list only
```

On a self-billed document (5.3-23) the issuer acts for the buyer. Step 5 then goes to the seller, which accepts the
document under the procedure of the self-billing agreement (5.7-20, 5.7-21).

### 4.3 What a receipt states, and what it does not

A receipt states which document it covers (by its number, dates, amounts and hashes). It states the issuer's VAT
decision for each set of lines, with the place of supply, the treatment, who owes the VAT, the rate, the EN 16931
category and reason code, and the articles of law. It also states the facts the issuer checked (with their time and
result), the tax authority's answer, and the issuer's promise (clause 5.9).

A receipt does not state: names, addresses or line descriptions (the document holds them); payment, delivery or sale
of the invoice; a score or rating of any party. It is not an identification of the seller for anti-money-laundering
purposes [i.7].

A movement of goods that is not a supply has no invoice, and so no receipt. One such movement is the transfer of goods
to another Member State under call-off stock arrangements: it "shall not be treated as a supply of goods for
consideration" (Directive Art. 17a(1)). The taxable person records that transfer in the register of Art. 243(3). The
later supply to the customer is an intra-Community supply, with its invoice and its receipt (Art. 17a(3); clause 5.5).
Art. 17a ceases to apply on 30 June 2029 (OBT-RCP-5.5-39).

| Id | Requirement |
| --- | --- |
| OBT-RCP-4-01 | A receipt is not an invoice and does not amend one (Directive Arts. 203, 219). It shall not be issued, sent or used as an invoice, as a document amending one, or as the "bill or receipt" of Reg. 282/2011 Art. 9a(1)(b). |

### 4.4 The countries of a receipt

One receipt can name several countries: the seller's, the buyer's, the State whose invoicing rules govern the
document, and the place of supply of each decision. Each country has one role, and each role takes its codes from one
source. A code that means the same in every Member State is in the EU layer; a code of one State is in that State's
annex.

| Role | Which country | What it decides in the receipt | Where its codes come from |
| --- | --- | --- | --- |
| EU layer | Every Member State | The document type (UNTDID 1001), the VAT category (UNCL 5305), the reason (VATEX), the place-of-supply rule, the scheme, the treatment, who owes the VAT, the EU articles (by ELI) | The present document and Annex A |
| Governing State | One per receipt: `governing_state`, the State whose invoicing rules govern the document (Directive Art. 219a; 4-02) | The receipt's own country block (a member of `obt`), the keeping period (`exp`), the national currency (`vat_national`), the tax authority (`report.to`), and the invoicing items of each decision: its country block, with the exemption code and the mention (5.5-35), and the national article every decision names (5.5-17) | That State's annex |
| Place-of-supply State | One per decision (`place_of_supply.country`): where the VAT is due | The tax items of the decision: the region, the rate in force there, who is liable there, and, when its VAT is charged, its own article (5.5-18) | That State's annex, when it has one (4-04) |
| Payer's State | One per withholding (5.6-05): the State of its country block; with none, `buyer.establishment_country`, else `buyer.country` | The withholding: its basis, rate and waiver, and which payers its law reaches | That State's annex |
| The parties' countries | `seller.country`, `buyer.country`, `buyer.establishment_country` | Who the parties are, and the form of their tax identifiers | ISO 3166-1 and each identifier's own format |

So a single decision takes its items from two States. Its invoicing items are the governing State's: the country block
with its exemption code and mention, and the national article. Its tax items are the place-of-supply State's: the
region, the rate, who is liable, and that State's own article when its VAT is charged.

For example, a German seller sells to a consumer in Portugal and declares the sale through the Union OSS. Germany is the
governing State (Art. 219a(2)(b)), so the decision carries no Portuguese exemption code or mention. Portugal is the place
of supply, so the decision names its region in Portugal and the Portuguese article that sets its rate.

| Id | Requirement |
| --- | --- |
| OBT-RCP-4-02 | `governing_state` (5.2-12) shall be the State whose invoicing rules govern the document (Directive Art. 219a). It follows from `seller.country` (the State where the seller has established its business, or has the fixed establishment from which the supply is made) and from each decision, by the first of these that holds. A decision whose `scheme` is `oss_union`, `oss_non_union` or `ioss` is under the rules of "the Member State where the supplier making use of one of the special schemes referred to in Chapter 6 of Title XII is identified" (Art. 219a(2)(b)); the decision does not show that State, so a checker asks only that `governing_state` is a Member State (Annex A.4). A decision placed in `seller.country` is under that State's rules (Art. 219a(1)). A decision placed outside the Union, or of category L or M, is under the seller's State's rules (Art. 219a(2)(a)(ii); Annex A.4). For a seller established outside the Union, no Member State's rules apply then (the Commission's explanatory notes on invoicing (2013): "As the supply does not take place within the EU and when the supplier is outside the EU no Member State's invoicing rules will apply."), and `governing_state` is `seller.country`. A decision out of the scope of VAT (`treatment` `out_of_scope`) placed in another Member State names no State: Art. 219a speaks of a supply, and such a decision is none (for example damages, which pay for no supply). A decision placed in another Member State whose `liability.who` is `customer` is under the seller's State's rules when the seller is established in a Member State (Art. 219a(2)(a)(i): "the person liable for the payment of the VAT is the person to whom the goods or services are supplied"), unless the document is self-billed (5.3-23): that point holds "unless the customer issues the invoice (self-billing)", so the decision is under the rules of the State where it is placed (Art. 219a(1)). A seller established outside the Union has no State that Art. 219a(2)(a) names ("the Member State in which the supplier has established his business or has a fixed establishment from which the supply is made or, in the absence of such place of establishment or fixed establishment, the Member State where the supplier has his permanent address or usually resides"), so its decision is under the rules of the State where it is placed (Art. 219a(1)). The Commission's explanatory notes on invoicing (2013) say so: "For suppliers not established in the EU making taxable supplies of goods or services in the EU, the exceptions do not apply and the basic invoicing rule always applies, that being the Member State where the supply takes place." Northern Ireland (`XI`) is in the Union only for a decision of goods, one that Directive Title V Chapter 1 places (Arts. 31 to 39): for a service, a seller or a place `XI` is outside the Union (Annex A.4). Any other decision placed in another Member State is under that State's rules (Art. 219a(1)): the seller owes that State's VAT itself, or the supply is exempt there under the cross-border exemption for small enterprises (`sme_cross_border`, Art. 284(2)), for which Art. 219a(2) has no derogation (its point (b) names only the special schemes of Title XII Chapter 6, and the exemption for small enterprises is Chapter 1). Every decision that names a State shall name the same one, and `governing_state` shall be that State: one document has the invoicing rules of one State. A payment document (5.3-24) is under the rules of the State whose rules govern the documents it pays; with no decision it names no State by this rule, and a checker asks only that the annex of `governing_state` has a payment document (5.3-25). |
| OBT-RCP-4-03 | A member shall take its codes from its role's source only. A national code shall never replace an EU code: a national exemption code shall go in the country block beside the EU reason (`vatex`) when the annex's code table gives a VATEX code for it, never instead of it (5.5-07; Portugal: Annex B, checked by OBT-PT-3-06). A checker shall read an EU-layer member the same way whatever countries the receipt names. |
| OBT-RCP-4-04 | An annex's rules on three matters shall apply to every decision placed in that State or citing its law, whatever State governs the receipt. These are its rules on the place of supply (for example its regions), on who is liable for the tax in that State, and on the written form of its own articles. Its rules on a withholding shall apply when that State is the payer's State (5.6-05). Its other rules shall apply only when that State governs the receipt. |
| OBT-RCP-4-05 | When the governing State has no annex (version 0: any State but Portugal, Spain, Germany and France), the rules that read that annex shall not apply: the keeping period that sets `exp` (5.2-05), the national currency of `vat_national` (5.3-09), the national article of each decision (5.5-17), whether a receipt waits for a tax authority's answer (5.8). A country block of that State is shown as data and never acted on (5.10-02). Such a receipt rests on EU law alone. A checker shall check every other rule of clause 5, the annexes of the States the receipt's decisions are placed in or cite (4-04), and the annex of the payer's State (5.6-05). |

## 5 Data model

### 5.1 General rules

| Id | Requirement |
| --- | --- |
| OBT-RCP-5.1-01 | The claims shall be a JSON object [8] that validates against the schema of Annex A.1 after disclosure processing (RFC 9901 [2] clause 7.1). |
| OBT-RCP-5.1-02 | A receipt shall contain no member that the present document does not define. A checker shall refuse a receipt with an undefined member. [SEC] |
| OBT-RCP-5.1-03 | Money shall be a JSON string with exactly two decimals, a leading minus for a negative amount, and one spelling of zero (`"0.00"`). It shall carry the sign printed on the document. The positive amounts of a credit note (381) are a credit. |
| OBT-RCP-5.1-04 | A date shall be `YYYY-MM-DD`. A time shall be RFC 3339 in UTC, to the second, with `Z`; RFC 3339's second 60 is not taken (5.1-07). `iat`, `nbf` and `exp` shall be JSON integers (seconds since the epoch). A checker shall hold them in 64-bit integers. |
| OBT-RCP-5.1-05 | Every member whose value is a word shall take a value from the closed list the present document or the country annex gives. A rate shall be a string without trailing zeros (`"0"`, `"6"`, `"23"`, `"5.5"`). [SEC] |
| OBT-RCP-5.1-06 | Every VATEX code, currency code and country code shall be a member of the EN 16931 code-list edition named in `code_lists.en16931`. Version 0's editions, as data: `receipt-v0/en16931-code-lists.json` (each edition's VATEX, currency and country codes, taken from the Commission's genericode files). |
| OBT-RCP-5.1-07 | Every date, including the day of a consolidation (`law[].consolidation`), shall be a real calendar date. Every time shall be a real UTC time of such a date: an hour from 00 to 23, a minute and a second from 00 to 59; a leap second is not taken. |
| OBT-RCP-5.1-08 | A string member that is not a code (a document number, an article, a country block value) shall match its pattern in Annex A.1. No member shall hold free text. [SEC] |
| OBT-RCP-5.1-09 | The claims, each disclosure, each JOSE header (the issuer-signed JWT's, the KB-JWT's, the status list token's) and the KB-JWT's payload shall be I-JSON (RFC 7493 [8] clause 2.3): a member name appears once in its object, at any depth. Each shall also be UTF-8 with no byte order mark, and shall hold no lone surrogate and no noncharacter in a member name or a text, as it is or as an escape (RFC 7493 clause 2.1); an issuer shall seal no such text, and a checker shall refuse one at the step that reads it, as for a duplicate name. A checker shall refuse a duplicate name at the step that reads that text (Part 6: `parse` for the issuer-signed JWT, `disclosures` for a disclosure, `status` for a status list token), never read it: two parsers would read two values (two `x5c`, two issuers, two lists), and two checkers could match two different businesses. [SEC] |
| OBT-RCP-5.1-10 | The receipt's claims shall be in two levels (Part 0 clause 9.1). The top level holds `iss`, `iss_reg_id`, `vct`, `vct#integrity`, `jti`, `iat`, `nbf`, `exp` and `status` (and `_sd_alg` as signed). These are registered claims, the names of SD-JWT VC, and the claim of ETSI TS 119 472-1 [1] that the receipt uses (`iss_reg_id`). The claim `obt` shall hold OBT's own members: `replaces`, `rev_id`, `document`, `seller`, `buyer`, `made_by`, `decisions`, `withholding`, `checks`, `report`, `assurance`, `code_lists` and a country's block (clause 5.10). The digest of a hidden member (6.3-01) shall sit one level down in `obt` or deeper, never at the top level or in `obt` itself. A checker shall refuse a member at the other level (5.1-02). [SEC] |
| OBT-RCP-5.1-11 | `iat`, `nbf` and `exp` shall be before 10000-01-01 (253402300800). |
| OBT-RCP-5.1-12 | A rule reads a member only in its form (Annex A.1, 5.1-07). A member out of its form shall be refused for its form alone, and no other rule reads it. A member is out of its form when the schema or 5.1-07 refuses it at its own place or refuses a member inside it. A member is also out of its form when it is required and is not there, when it has another type, or when it sits only at the other level (5.1-10). Of a member of the last three kinds, no rule reads a member inside it, as there or as absent. An object or a list that the schema refuses as a whole is refused at its own place: a rule that reads one member or one entry of it, in its form, still reads it. An entry of a list is read as a whole: a rule about the entry reads it only when nothing inside it is refused so. A rule that needs every entry of a list reads the list only when neither the list nor an entry is refused so. So a document type outside the list of 5.3-01 is refused for its form alone. The rule that fits the kind of a country block to that type (Part 7-PT OBT-PT-2-02) does not read it. |

### 5.2 The frame

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `iss` | C | OBT-RCP-5.2-01 | It shall be the issuer's HTTPS origin. It shall be present only when the issuer's seal certificate binds it by a subject alternative name of type URI (SD-JWT VC [3] clause 2.5); absent otherwise. |
| `iss_reg_id` | C | OBT-RCP-5.2-02 | It shall be the issuer's identifier in the form of ETSI TS 119 472-1 [1] EAA-5.2.4.1-08: `VAT` + country code + `-` + VAT number. It shall be present unless `x5c` carries a qualified certificate; then absent ([1] EAA-5.2.4.1-11: "shall not incorporate the iss_reg_id claim if it incorporates the qualified certificate"), and the certificate's organizationIdentifier names the issuer. |
| `vct`, `vct#integrity` | M | OBT-RCP-5.2-03 | `vct` shall be `https://openbusinesstrust.eu/vct/receipt/v0`. `vct#integrity` shall be the integrity value of that type metadata file ([1] EAA-5.2.1.2-03). Once a receipt is issued under it, its type metadata file shall never change: a change of its text shall come with a new `vct` (as Part 1 OBT-KEY-5.2-02). |
| `iat`, `nbf` | M | OBT-RCP-5.2-04 | Each shall be the time the issuer signed the receipt. `nbf` shall equal `iat`. |
| `exp` | M | OBT-RCP-5.2-05 | It shall be 00:00:00 UTC on 1 January of the year after the end of the governing State's general keeping period for the document, as its country annex states (for Portugal: the year of `document.issue_date` + 11). |
| `jti` | M | OBT-RCP-5.2-06 | It shall be the receipt's identifier: at least 128 bits from a cryptographically secure random source, written in base64url characters, 22 to 64 long. Crockford base32 uses a subset of those characters, so an identifier written in it needs 26 or more of them for 128 bits. A checker shall check the characters and the length; the bits and the alphabet are the issuer's duty. |
| `rev_id` | M | OBT-RCP-5.2-07 | It shall be a second revocation identifier: a decimal string of at least 63 random bits. It shall not be derived from the status index. |
| `replaces` | C | OBT-RCP-5.2-08 | It shall be present only on a replacement receipt: the `jti` of the receipt it replaces (clause 9.7). |
| `status` | M | clause 9.1 | The status reference. |
| `code_lists` | M | OBT-RCP-5.2-09 | `en16931`: the edition of the EN 16931 code lists the receipt's codes come from (for example `v17b`). |
| `_sd_alg` | M | OBT-RCP-5.2-10 | It shall be `sha-256`, in the issuer-signed payload. Disclosure processing removes it (RFC 9901 [2] clause 7.1), so it is not in the processed claims Annex A.1 validates. |
| `cnf` | - | OBT-RCP-5.2-11 | A receipt shall not carry a holder key. Whoever holds the document may show its receipt. |
| `governing_state` | M | OBT-RCP-5.2-12 | The State whose invoicing rules govern the document (4-02): ISO 3166-1 alpha-2, or `XI` (Annex A.4). Its annex rules the receipt (4-04, 4-05). |

### 5.3 `document`

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `type` | M | OBT-RCP-5.3-01 | It shall be UNTDID 1001 (EN 16931 BT-3): `380`, `381`, `383` or `386`; or `payment_document` (5.3-24), which is not a UNTDID 1001 code. The country annex shall map its document kinds to these values. |
| `number` | M | OBT-RCP-5.3-02 | It shall be the document number exactly as the document states it (BT-1), with no normalisation: ASCII letters, digits and `.`, `_`, `/`, `-`, parts separated by single spaces, at most 64 characters. A document whose number does not fit gets no version 0 receipt. |
| `issue_date` | M | OBT-RCP-5.3-03 | It shall be the issue date (BT-2). |
| `supply_date` or `supply_period` | M (one) | OBT-RCP-5.3-04 | It shall be the date of the supply (BT-72) or its period (BG-14), always, even when it equals the issue date. Exactly one of the two shall be present. A payment document (5.3-24) has neither: it records a payment, not a supply. |
| `currency`, `net`, `vat`, `gross` | M | OBT-RCP-5.3-05 | The document currency (BT-5) and the totals without VAT (BT-109), of VAT (BT-110) and with VAT (BT-112). Withholding does not change them. |
| `line_count` | M | OBT-RCP-5.3-06 | It shall be the number of invoice lines (BG-25). A line number in clause 5.5 is the 1-based position of the line in document order, not its line identifier (BT-126). |
| `supply_period` order | - | OBT-RCP-5.3-07 | `end` shall not be before `start`. |
| totals | - | OBT-RCP-5.3-08 | `gross` shall equal `net` + `vat`. |
| `vat_national` | C | OBT-RCP-5.3-09 | It shall be present when `currency` is not the governing State's national currency and `vat` is not zero: the VAT in the national currency (`currency`, `amount`, `fx_rate`, `fx_rate_date`; Directive Art. 230; EN 16931 BT-6, BT-111). Its currency shall differ from `currency`; its amount shall not have the opposite sign of `vat`. |
| `deliver_to_country` | C | OBT-RCP-5.3-10 | It shall be present when a decision has category K: the country the goods are delivered to (BT-80). |
| `file_sha256`, `gobl`, `einvoices` | at least one | OBT-RCP-5.3-11 | Bindings to the document: the SHA-256 of the file the buyer received (lower-case hex); the GOBL envelope's `uuid` and `dig` [i.3]; each EN 16931 XML instance of the document (5.3-18). A bound file shall be final and shall never be updated after the receipt is made. Validation data for its signature shall travel as a separate file. |
| `source` | M | OBT-RCP-5.3-12 | It shall be `issued_by_issuer`. |
| `address` | M | OBT-RCP-5.3-13 | It shall be the HTTPS address of the receipt (7-02, 7-05). Its last path segment shall carry at least 128 random bits, written as `jti` is (5.2-06). It shall not be an address that also opens the document's payment or its other facts. |
| `chargeable_date` | C | OBT-RCP-5.3-15 | When VAT becomes chargeable for the supplier on a date other than the supply date (EN 16931 BT-7, the VAT point date; Directive Title VI, Arts. 62 to 71: a payment on account, continuous supplies, an intra-Community supply), that date; absent otherwise. The issuer shall leave it out when it is the supply date; a checker shall read an equal date as no change. A credit or debit note (381, 383) shall state none: its VAT corrects the document it names (`preceding`). A checker shall refuse one that states a date other than its supply date (an equal date reads as no change, as above). The day is when the supplier owes the VAT. The period in which a buyer deducts follows the buyer's own law (in Portugal, the period in which it receives the invoice, CIVA Art. 22.º n.º 2). |
| `cash_accounting` | C | OBT-RCP-5.3-16 | It shall be `true` when the document carries the mention "Cash accounting" (Art. 226(7a)): the buyer's deduction may wait for payment (Art. 167a). On a payment document (5.3-24) it states that the payment makes the VAT of the share paid chargeable (Art. 66(b)) or deductible (Art. 167a). The receipt then states that VAT (5.5-42). |
| `simplified` | C | OBT-RCP-5.3-17 | It shall be `true` for a simplified invoice (Arts. 220a, 226b). |
| `self_billed` | C | OBT-RCP-5.3-23 | It shall be `true` when the buyer drew up the document, not the seller (Directive Art. 224), and absent otherwise. Art. 224: "Invoices may be drawn up by the customer in respect of the supply to him, by a taxable person, of goods or services, where there is a prior agreement between the two parties and provided that a procedure exists for the acceptance of each invoice by the taxable person supplying the goods or services." A full invoice then carries the mention ‘Self-billing’ (Art. 226(10a)), in the governing State's words. A simplified invoice need not (Art. 226b lists no such mention). `type` stays 380, 381, 383 or 386. In EN 16931 the document's BT-3 is then 389, 261, 527 or 500 (Annex D). The receipt rests on the agreement (5.7-20). The seller's acceptance comes after issue unless the issuer held it at issue (5.7-21). The country annex maps its kinds (Portugal: autofaturação, OBT-PT-2-08). |
| `type` `payment_document` | - | OBT-RCP-5.3-24 | A payment document records only the payment of documents already issued, and bills no supply. The name does not decide: a document that bills a supply is an invoice whatever its name (Directive Art. 218), and its `type` is 380, 381, 383 or 386. On a payment document `preceding` is mandatory (5.3-14), and `supply_date`, `supply_period`, `chargeable_date`, `simplified`, `self_billed` and `einvoices` are absent (EN 16931 has no payment document; Annex D). `net`, `vat`, `gross` and `line_count` are what the payment document states. `decisions` are present if and only if `cash_accounting` is `true` (5.3-16). The payment then makes the VAT of the share paid chargeable (Art. 66(b)) or deductible (Art. 167a), and the governing State's annex asks the payment document to state that VAT. Each decision is then the paid share of a decision of a paid document (5.5-42). Otherwise the payment document states no VAT decision: the VAT was decided on the documents it pays. A second document that states that VAT could be read as VAT due again (Art. 203: "VAT shall be payable by any person who enters the VAT on an invoice."). `assurance.treatment` is present only with decisions (5.9-04). |
| a payment document's State | - | OBT-RCP-5.3-25 | A payment document is a document of the governing State's own invoicing rules: the Directive's invoicing rules (Arts. 217 to 240) know only invoices. A receipt of `type` `payment_document` shall be refused when the annex of its `governing_state` maps no document kind to `payment_document`. |
| `einvoices` | C | OBT-RCP-5.3-18 | It shall hold one entry for each EN 16931 XML instance of the document, at most four (a document sent in two forms, such as UBL over Peppol and CII to a public buyer, has two). An entry shall hold `sha256` (5.3-19); `syntax`, `ubl-2.1` (CEN/TS 16931-3-2 [17]) or `cii-d16b` (CEN/TS 16931-3-3 [17]); `specification`, the specification identifier (BT-24); and `process`, the business process (BT-23), only when the XML has one. `specification` and `process` shall be written as the XML states them, without the white space at their ends. No two entries shall have the same `sha256`. A checker that holds the XML shall compare all four with it (clause 8.2 step 9). |
| `einvoices[].sha256` | - | OBT-RCP-5.3-19 | It shall be the SHA-256 (lower-case hex) of the business document alone: the root element of the XML, or the business document inside an envelope (the Peppol Standard Business Document, then AS4), never the envelope. It shall be taken over that element written in Exclusive XML Canonicalization [18] without comments and with no InclusiveNamespaces prefix list (the node set: the element, its descendants, their attributes and namespace nodes), in UTF-8. So one invoice has one hash, alone or in its envelope, whatever the encoding of its file (UTF-8, ISO-8859-1 or US-ASCII) or its XML declaration. White space between elements is content and stays. An XML with a DOCTYPE shall not be bound by this member. An envelope that holds more than one business document is not an e-invoice of a receipt: a checker shall not read it (clause 8.2 step 9), whichever document the receipt names. |
| a file with an XML inside | - | OBT-RCP-5.3-20 | When the bound file (`file_sha256`) carries an EN 16931 XML attached inside it (a PDF/A-3 as Factur-X and ZUGFeRD make it), the receipt shall bind both: `file_sha256` over the whole file, and an `einvoices` entry for the attached XML. Both shall come from the same issue of the document. |
| a signed file | - | OBT-RCP-5.3-21 | A file that carries its own signature or seal (a PAdES seal on a PDF, an XAdES signature in an XML) shall be bound as signed: the receipt shall be made after the file's last signature, and its hash shall cover that signature. |
| `preceding` | C | OBT-RCP-5.3-14 | It shall be present for 381, 383 and a payment document (5.3-24), and may be present for 380 and 386. On a payment document there is one entry for each document it settles. A credit note netted against the payment may be named, and the payment of an advance names its prepayment invoice (386). Each entry: the preceding document's `number` and `issue_date` (BG-3), and its receipt's `address` when one exists. The issuer shall give that address whenever it sealed the receipt of the preceding document. When the document is a credit or debit note (381, 383), the issuer shall then set that receipt's status to corrected, unless it is invalid, withdrawn or replaced (9.7): a new invoice that names a cancelled one in `preceding` leaves that one invalid, and a withdrawn receipt keeps saying that the issuer's statement was wrong. A suspended receipt becomes corrected when its review ends well. |
| `deal_steps` | O | OBT-RCP-5.3-22 | It shall be the deal steps (Part 11) the document is issued under, as the seller names them: a list of 1 to 32 step digests (Part 11 OBT-TRM-6.2-01: `sha256:` and 43 base64url characters), no two equal. An agreement the document bills is named by the step that made it, and an invoice of units used also names each statement it bills (Part 11 8.6-01, 8.6-04). When a bound e-invoice holds a step digest in its contract reference (BT-12) or its purchase order reference (BT-13), that digest shall be in the list. The issuer seals what the seller names and checks no deal: the receipt shows which steps the document names, not that it agrees with them (Part 11 8.6-03). It shall not be selectively disclosable (6.3-01): a step digest shows nothing of a deal to one who does not hold its steps. |

### 5.4 The parties

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `seller.country`, `buyer.country` | M | OBT-RCP-5.4-01 | Each shall be ISO 3166-1 alpha-2, or `XI` for Northern Ireland, which a receipt names only for goods (Annex A.4). |
| `buyer.establishment_country` | C | OBT-RCP-5.4-02 | When the buyer receives the supply at a fixed establishment in another country (Reg. 282/2011 Art. 21, Art. 22). |
| `buyer.is_business`, `buyer.business_proof` | M, C | OBT-RCP-5.4-03 | Whether the issuer treated the buyer as a taxable person, and, when it did, on which proof: `vies_confirmed`, `vies_number_valid`, `other_proof`, `non_eu_tax_certificate`, `non_eu_tax_number`, `customer_word`. `vies_confirmed`: VIES confirmed the number and the name and address (Reg. 282/2011 Art. 18(1)(a)). `vies_number_valid`: VIES found the number valid and gave no name and address. This is not the proof of Art. 18(1)(a), which asks the name and address too (5.9-06). `other_proof`: other proof that the buyer applied for a number (Art. 18(1)(b)). `non_eu_tax_certificate`: a certificate of the buyer's tax authority (Art. 18(3)(a)). `non_eu_tax_number`: a VAT or similar number of a buyer outside the Union (Art. 18(3)(b)). `customer_word`: the buyer's own word alone, for example when VIES could not answer (5.7-03 and 5.9-01). A checker shall not compare the word with the checks. The issuer states which proof it relied on. `business_proof` shall be absent for a consumer. |
| `seller.vat_id_on_document`, `buyer.vat_id_on_document` | M | OBT-RCP-5.4-04 | Whether the document states that party's VAT identifier (BT-31, BT-48). A document with category G, K or AE shall state the seller's. A document with category K, a liability under Directive Art. 195, 196 or 197 (Arts. 195 and 197 name a customer identified for VAT; Art. 214(1)(d) identifies every taxable person liable under Art. 196, and Art. 196 names the "non-taxable legal person identified for VAT purposes"), or category AE for a buyer whose VAT number the issuer checked (`buyer.business_proof` `vies_confirmed` or `vies_number_valid`), shall state the buyer's (Art. 226(3) and (4): the number "under which the customer received a supply [...] in respect of which he is liable for payment of VAT"). Under Art. 196, a buyer that has only applied for its number (`business_proof` `other_proof`, Reg. 282/2011 Art. 18(1)(b), a rule on the place of supply of services) has none to state. So the rule does not ask for it then. That relief does not reach goods: Arts. 195 and 197 name a customer "identified for VAT purposes", so they, and K, still ask for it. Under Arts. 199 and 199a only a checked number brings this in. Their customer is a taxable person, and Art. 214(1)(a) identifies only one that "carries out supplies of goods or services in respect of which VAT is deductible", never an Art. 9(2) person. AE requires `buyer.is_business` = true, except where `liability.basis` is `art_194`, `art_195`, `art_197`, `art_198`, `art_199b` or `art_395`. Under these bases the customer need not be a taxable person: Art. 194 names "the person to whom the goods or services are supplied", Art. 195 "any person who is identified for VAT purposes", Art. 197(1)(b) "another taxable person, or a non-taxable legal person, identified for VAT purposes", Art. 198(2) lets Member States "designate the customer", Art. 199b(1) lets a Member State "designate the recipient as the person liable", and an Art. 395 measure sets its own terms. Arts. 196, 199 and 199a name a taxable person (Art. 43(2) treats an identified non-taxable legal person as one). |
| `seller.tax_id`, `buyer.tax_id` | C | OBT-RCP-5.4-05 | The tax identifiers, in canonical form (country prefix, upper case, no spaces or separators). The prefix names the State that issued the number (Directive Art. 215). For `seller.tax_id` that may be the governing State rather than `seller.country`: a seller identified there. Each shall be selectively disclosable (clause 6.3). `seller.tax_id` shall always be issued; `buyer.tax_id` shall be issued whenever the buyer has one. [PRIV] |
| `made_by` | C | OBT-RCP-5.4-06 | When an application made the document, acting for the party that drew it up (the seller, or the buyer on a self-billed document, 5.3-23): `kind` = `connected_app`, the issuer's identifier of the application (`app`), and `may_issue` = true, which the issuer checked (`checks[app_may_issue]`). It shall be absent for a document a person made. `permit` replaces it once OBT Agent Permits (Part 2) exist, for a document made by an agent outside the business's software. |
| `buyer.is_seller` | C | OBT-RCP-5.4-07 | `true` when the buyer is the seller itself, in another Member State: a transfer of the seller's own goods. Directive Art. 17(1): "The transfer by a taxable person of goods forming part of his business assets to another Member State shall be treated as a supply of goods for consideration." Art. 17a(4) and (7) deem such a transfer at the end of call-off stock arrangements. The document is the invoice Art. 220(1)(3) asks for "supplies of goods carried out in accordance with the conditions specified in Article 138". Then `buyer.country` shall be the Member State of arrival, not `seller.country`, and `buyer.is_business` shall be true. Every decision's `law` shall then cite Directive `17(1)`, beside `17(3)` when a condition of Art. 17(2) ceased, or `17a(4)` or `17a(7)` for a deemed transfer. An exempt transfer is category K under `138(2)(c)`, never `138(1)`. Its document states the seller's VAT number of the State of arrival as the buyer's (Art. 226(4)), and `buyer.tax_id` is that number. A transfer the exemption does not reach is taxed where the dispatch begins. A decision whose `law` cites `17(1)` or `138(2)(c)` shall have `buyer.is_seller` true. Absent otherwise. A movement that Art. 17(2) does not treat as a transfer is no supply: it has no document and no receipt. |
| `seller.tax_representative` | C | OBT-RCP-5.4-08 | The tax representative the document names: `tax_id`, its VAT identification number (Directive Art. 226(15): "the VAT identification number, referred to in Article 214, of that tax representative"), selectively disclosable (6.3-01). It shall be absent when `seller.country` is the governing State, and when the governing State's document does not name a representative (its annex's `tax_representative.on_document` is false, Part 7 clause 5). The number's prefix shall be the governing State's (Arts. 214 and 215). [PRIV] |
| `seller.tax_representative` | C | OBT-RCP-5.4-09 | It shall be present when the governing State's annex makes a representative a duty for this seller (`tax_representative.required_for` is `non_union_sellers`, and `seller.country` is in neither Annex A.4 nor the annex's `except`), the State's document names it (`on_document`), and a decision is placed in that State with category S, `liability.who` `supplier` and no `scheme` `oss_union`, `oss_non_union` or `ioss`. Then the seller owes that State's VAT itself. Art. 204(1) lets the State require a representative: Member States "may take measures to provide that the person liable for payment of VAT is to be a tax representative appointed by the non-established taxable person". A seller in a special scheme declares through it. Categories L and M carry no VAT of the Union (Annex A.4). |

The receipt shall contain no name, address or line description of any party. [PRIV]

For an intra-Community supply of goods (category K), the receipt states the supply only. The buyer's intra-Community
acquisition is its own taxable transaction (Directive Arts. 2(1)(b), 200), which the buyer accounts for.

The supply's exemption (Art. 138(1)) also rests on a filing that comes after issue. In force today, it "shall not
apply where the supplier has not complied with the obligation provided for in Articles 262 and 263 to submit a
recapitulative statement or the recapitulative statement submitted by him does not set out the correct information
concerning this supply" (Art. 138(1a)). A receipt does not check that statement. Its decision is the treatment at
issue, and the supplier keeps the exemption by filing the statement. So a decision under Art. 138(1) states the
statement as its condition, `recapitulative_statement_pending` (5.5-28): the treatment is right if the statement is
filed and correct.

A transfer of the seller's own goods (5.4-07) has the same taxable person on both sides. The receipt states only the
transfer. The acquisition in the State of arrival (Directive Art. 21) is the seller's own taxable transaction there.
The seller accounts for it under its VAT number of that State.

A new means of transport (Art. 2(2)) sent to another Member State is exempt. The exemption is under Art. 138(1), or
under Art. 138(2)(a) for a buyer with no VAT number. The invoice states the characteristics of the means of transport
(Art. 226(12)), and so does the decision (`means_of_transport`, 5.5-40).

### 5.5 `decisions`

| Id | Requirement |
| --- | --- |
| OBT-RCP-5.5-01 | Each entry shall cover either line ranges (`lines`: `"all"`, or ascending, non-overlapping `[first, last]` pairs of line numbers), or one document-level charge (`charge`: its 1-based position among the document's charges, BG-21) or allowance (`allowance`: likewise, BG-20). Two lines shall share an entry exactly when the engine decided them alike: every member of the entry other than `lines`, `net`, `vat` and `engine.decision_id` (minted for each entry when the receipt is made) would be equal for both. This binds the issuer: a checker sees only the entries, and does not refuse two that could have been one. At least one entry shall cover lines. |
| OBT-RCP-5.5-02 | Every line from 1 to `document.line_count` shall be covered by exactly one entry. `"all"` shall be the only line entry when used. |
| OBT-RCP-5.5-03 | The entries' `net`, with allowance entries counted negative, shall sum to `document.net`. A deducted prepayment is a line with a negative net or an allowance entry; the amount already paid (BT-113) shall never enter this sum. |
| OBT-RCP-5.5-04 | The entries' `vat`, counted the same way, shall sum to `document.vat`. |
| OBT-RCP-5.5-05 | An entry of category Z, E, AE, K, G or O shall have `vat` = `"0.00"`. |
| OBT-RCP-5.5-06 | For each category and rate, the sum of `vat` shall differ by less than 1.00 from the sum of `net` times the rate, rounded half away from zero to two decimals; both sums count allowance entries negative, as 5.5-03 does (EN 16931 BR-CO-17). |
| OBT-RCP-5.5-07 | An entry of category E, AE, K, G or O shall carry its reason: a `vatex` code, or the `mention` member of the governing State's country block (EN 16931 BR-E-10, BR-AE-10, BR-IC-10, BR-G-10, BR-O-10). |
| OBT-RCP-5.5-08 | A charge or allowance entry's `net` shall not be negative. |
| OBT-RCP-5.5-09 | A `VATEX-FR-*` code requires a French seller and a French buyer. |
| OBT-RCP-5.5-10 | When `document.einvoices` is present, the decisions shall also meet the EN 16931 breakdown rules: one reason per zero-VAT category, that is the same `vatex` and the same country-block `mention` on every entry of that category (BR-E-01 and the like), category O alone (BR-O-11 to BR-O-14), and no VAT identifier with O (BR-O-02). |
| OBT-RCP-5.5-11 | `rate` shall be absent for O, `"0"` for Z, E, AE, K and G, and not zero for S (EN 16931 BR-*-05 to -07). |
| OBT-RCP-5.5-12 | `vatex` shall be absent for S, Z, L and M, and so shall a country block `mention`. A `vatex` code shall agree with the category: VATEX-EU-AE with AE, VATEX-EU-IC with K, VATEX-EU-G with G, VATEX-EU-O with O, and the article codes (VATEX-EU-79-C, -132, -135, -143, -144, -146, -148, -151, -153, -159, -309 and their points, -D, -F, -I, -J) with E (PEPPOL-EN16931-P0104 to P0111). L and M only with place of supply ES. |
| OBT-RCP-5.5-13 | `vat_category` shall be AE exactly when `liability.who` = `customer`. |
| OBT-RCP-5.5-14 | `below_union_threshold` shall be used only with the rules `electronic_service` and `goods_distance_sale_intra_eu` (Directive Art. 59c), and never with `scheme` = `oss_union` (from 1 January 2027, a registration for the Union scheme counts as the option of Art. 59c(3)). |
| OBT-RCP-5.5-38 | The rule `facilitation_service` shall be used only for a tax point on or after 1 July 2028, the day from which Directive Art. 46a applies (Directive (EU) 2025/516 Art. 3 point (2) and Art. 6(3)), and its entry's `law` shall cite that article (`46a`). The day shall be read from the receipt's own dates, never from a clock: `document.chargeable_date`, else `supply_date`, else the end of `supply_period`. For an earlier tax point a facilitation service shall take the rule that the law then in force gives: `intermediary` when the platform acts "in the name and on behalf of another person" (Art. 46), else the rule of the taxing State's own reading (`general_service` or `electronic_service`); when the engine cannot tell, it shall ask for the facts and no receipt shall be made. |
| OBT-RCP-5.5-39 | A decision whose `law` cites Directive Art. 17a (call-off stock), any of its paragraphs (`17a(3)` and the like), shall not have a tax point after 30 June 2029: "This Article shall cease to apply on 30 June 2029." (Art. 17a(8), added by Directive (EU) 2025/516 Art. 2 point (2)(b), which applies from 1 January 2027, its Art. 6(2)). The day shall be read as in OBT-RCP-5.5-38. The other end, goods dispatched on or before 30 June 2028 (Art. 17a(2)(a) as that point replaces it), is not checked here: a receipt does not hold the day of dispatch. |
| OBT-RCP-5.5-41 | A decision with `means_of_transport` shall be of a means of transport that is new on the day of the supply (`document.supply_date`, else `document.issue_date`). Directive Art. 2(2)(b) regards motorised land vehicles as new "where the supply takes place within six months of the date of first entry into service or where the vehicle has travelled for no more than 6 000 kilometres". It regards vessels as new within three months or no more than 100 hours sailed, and aircraft within three months or no more than 40 hours flown. The period ends on the day of the same number in the month six (or three) months after the first entry into service, or on the last day of that month when it has no such day. A means of transport with no `first_entry_into_service` has not entered service, so the supply is within the period. Checked: the date and the use against these limits. |
| OBT-RCP-5.5-42 | A decision on a payment document (5.3-24) shall be the paid share of a decision of a document it pays: the same `treatment`, `vat_category`, `rate`, `place_of_supply`, `liability`, `law` and `engine.decision_id`, with `net` and `vat` the share received. An offline checker does not see the paid document's receipt, so it does not check this. |
| OBT-RCP-5.5-15 | A `margin_scheme` entry shall have category E, no VAT shown (Arts. 226(13), (14), 325), and one of two pairs of `treatment` and `vatex`: `taxable` with VATEX-EU-D, -F, -I or -J, as the scheme taxes the margin (Arts. 308, 315); or `zero_rated_credit` with VATEX-EU-309, for the part of a travel agent's service that relates to transactions performed outside the Community, which is exempt as an intermediary activity (Arts. 309, 153). An entry with one of these five codes shall be a `margin_scheme` entry. Its `rate` is "0" and its `vat` 0.00: in a `taxable` entry the VAT is inside the margin and not shown, and the `zero_rated_credit` share bears none. 5.5-29's rate in force at the tax point is not stated. |
| OBT-RCP-5.5-16 | An `sme` or `sme_cross_border` entry shall have category E and treatment `exempt_no_credit` (Arts. 284 to 292). An `sme_cross_border` decision is under the invoicing rules of its State of supply (OBT-RCP-4-02). |
| OBT-RCP-5.5-17 | Each entry's `law` shall name at least one article of the governing State's own law, by a national act code from its country annex, written in the form that annex sets. An entry that cites only EU law states no national basis. |
| OBT-RCP-5.5-18 | An entry that charges the VAT of a State other than the governing State (for example a supply declared through `oss_union`) shall also name that State's own article that sets the rate, by a national act code of that State's annex, when that State has an annex. An entry that shows no VAT (Z, E, AE, K, G, O) needs none: it states no rate of that State. |
| OBT-RCP-5.5-19 | `basis.rate` shall be present exactly when `vat_category` is S, L or M: a rate whose tier was read. A zero category takes its zero from the treatment, the liability or the margin scheme (5.5-15), not from a tier. With `national_list_item` or `national_provision`, `law` shall cite that provision of the taxing State, in the form that State's annex sets (Portugal: OBT-PT-3-11). |
| OBT-RCP-5.5-36 | With `national_list_item`, `law` shall also cite the provision of the VAT Directive that lets the taxing State reduce the rate of that supply: the point of Annex III that the list item applies (Art. 98(1) and (2)), written `Annex III(` and the point's own number `)` (`Annex III(3)`, `Annex III(10a)`); or, for a supply outside Annex III, the article that allows the rate: `104(4)`, `105a(1)`, `105a(2)`, `105a(3)` or `105b`. Annex III shall be read as in force at the tax point (since Directive (EU) 2022/542 its points are 1 to 13 and 15 to 29, with 10a, 10b, 10c, 11a and 12a). A checker in any State can then see that the reduced rate rests on a supply the Directive lets a State reduce. |
| OBT-RCP-5.5-37 | A `law` entry may carry `ref`, a legal reference to the same provision (Part 10, clause 7). When present, it shall name its edition, the entry's act (an EU act: the ELI its key gives; a national act: the act key the country annex gives for the act code, OBT-PT Annex A), the entry's article in the written form this Part or the annex sets, `!a-contrario` exactly when `reading` is `a_contrario`, and, where `consolidation` is given, that CELEX number (Part 10 OBT-REF-7-02 to 7-06). These rules read no legal text, so every checker applies them. The issuer shall have found the place in the edition it names (OBT-REF-7-07). A checker without the texts shall report that step as not checked. |
| OBT-RCP-5.5-20 | `basis.facts` shall name each kind of fact that the engine inputs hold (the inputs `inputs_commitment` covers, 7-07) and each kind the engine assumed, each kind once, so that a replay of the decision gives the same list. Inputs the engine did not need still count: the list says what the decision was made from, not which fact changed it. A kind whose facts came from several sources shall take the weakest, in this order: `assumed`, `seller_stated`, `buyer_stated`, `evidenced`, `checked`. A fact that a `checks` entry or the decision's `location_evidence` establishes shall take that source, and the statement of that same fact shall not count (version 0: a valid VIES check of the buyer's VAT number establishes that the buyer is a taxable person with that number). This sentence binds the issuer: a checker sees the kinds, not the facts. So a checker does not refuse a weaker source beside a check, since another fact of the same kind (that the buyer acts as such, for example) may have been only stated. |
| OBT-RCP-5.5-21 | `checked` shall be used only for a kind that a `checks` entry of the receipt backs with a positive result; in version 0 that is `buyer_taxable_status`, backed by `buyer_vat_number` with `number` = `valid`. `evidenced` shall be used only for `buyer_location`, on a decision whose `place_of_supply` has `location_evidence`. |
| OBT-RCP-5.5-22 | A receipt with a decision whose `basis.facts` has an `assumed` entry, or whose `basis.rate` is `assumed_default`, shall have `assurance.treatment` = `provisional` (clause 5.9). A presumption of the law itself (Reg. 282/2011 Arts. 24a and 24b) shall be `evidenced`, not `assumed`: the law places the customer, so it does not make the promise provisional. |

The members of an entry:

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `net`, `vat` | M | OBT-RCP-5.5-23 | The entry's amounts. |
| `place_of_supply` | M | OBT-RCP-5.5-24 | `country`; `rule` from the closed list of Annex A.3 (the rule that placed the supply); `region` where the place-of-supply State's rates differ by region (from that State's annex, OBT-RCP-4-04); `below_union_threshold` = true where Directive Art. 59c kept the supply in the seller's State; `location_evidence` (`presumption`: the article used; `kinds` from Annex A.3; `count`) where the place rests on a presumption of Reg. 282/2011 Arts. 24a to 24f; never the evidence values. [PRIV] |
| `scheme` | C | OBT-RCP-5.5-25 | It shall be `oss_union`, `oss_non_union` or `ioss` when the VAT is declared through that scheme; `margin_scheme` (Arts. 306 to 343); `sme` or `sme_cross_border` (Art. 284(1), (2); the State of supply of an `sme_cross_border` decision governs the document: OBT-RCP-4-02). |
| `treatment` | M | OBT-RCP-5.5-26 | It shall be `taxable`, `exempt_no_credit`, `zero_rated_credit` or `out_of_scope`. The split between the two exempt words is the supplier's right of deduction (Art. 169): `zero_rated_credit` for an exemption with deduction (Arts. 98(2), 105a, 138 to 153, 169(b)), `exempt_no_credit` for one without (Arts. 132, 135, 136, 284). An exemption under Art. 135(1) that the supplier opted to tax (Art. 137) shall be `taxable`. The reverse charge is not a treatment: it is `liability`. A margin scheme taxes the margin, so its decision is `taxable`; only a travel agent's share under Art. 309 is `zero_rated_credit` (5.5-15). An engine that cannot name the exempting provision shall not have a receipt made (Art. 226(11)). |
| `liability` | M | OBT-RCP-5.5-27 | `who`: `supplier`, `customer` (with `basis`: `art_194`, `art_195`, `art_196`, `art_197`, `art_198`, `art_199`, `art_199a`, `art_199b` or `art_395`) or `none` (an export, Art. 146; the supplier's side of an intra-Community supply, Art. 138). |
| `conditions` | C | OBT-RCP-5.5-28 | It shall hold one or two of `proof_of_exit_pending`, `proof_of_transport_pending`, `recapitulative_statement_pending` and `buyer_acknowledgement_pending`, each once, when the treatment depends on proof or a filing that comes after issue. A decision whose `law` cites Directive Art. 138(1) or 138(2)(c) shall carry `recapitulative_statement_pending` (Art. 138(1a), clause 5.4); no other decision shall. Art. 138(2)(c) exempts a transfer "which would have been entitled to exemption under paragraph 1 [...] if it had been made on behalf of another taxable person". Art. 138(1a) takes that exemption away when the statement is not filed or is wrong. Art. 262(1)(a) lists such a transfer in the statement. This is a reading of the words: the Commission's explanatory notes on the 2020 changes do not speak of it. `buyer_acknowledgement_pending` says that, when a correction lowers the VAT, the seller's reduction of it waits for proof that the buyer knew of the correction or was paid back the tax. Directive Art. 90(1) leaves those conditions to each State: "the taxable amount shall be reduced accordingly under conditions which shall be determined by the Member States". Only a decision of a credit note (`document.type` 381) whose `vat` is not 0.00 and whose `liability.who` is `supplier` may carry it, and only when `checks` holds no `buyer_acknowledged_correction` (5.7-19) and the note is not self-billed (5.3-23): the buyer drew that note up, so it knows of it. A country annex says when its State asks for that proof; then the decision carries the condition or the receipt carries the check (Portugal: OBT-PT-3-13). |
| `means_of_transport` | C | OBT-RCP-5.5-40 | The characteristics of a new means of transport (Directive Art. 2(2)) that Art. 226(12) asks the invoice to state, for a supply "made in accordance with the conditions specified in Article 138(1) and (2)(a)": `kind`, one of the three of Art. 2(2)(a) (`land_vehicle`, `vessel`, `aircraft`); `first_entry_into_service`, the date of its first entry into service, absent when it has not entered service; and its use on the day of the supply, `km` travelled by a land vehicle, or `hours` sailed by a vessel or flown by an aircraft, and no other. It shall be present when `law` cites Directive `138(2)(a)`, and when the decision's goods are a new means of transport supplied under `138(1)` (this binds the issuer). It shall be absent from any other decision. It names no vehicle (no registration number): clause 5.4's [PRIV] line holds. |
| `rate` | C | OBT-RCP-5.5-29 | Clause 5.5-11. For S, L and M it shall be the rate in force at the tax point; for every other category it is "0" or absent, as 5.5-11 says, also in a `margin_scheme` entry (5.5-15). |
| `vat_category` | M | OBT-RCP-5.5-30 | It shall be UNCL 5305 (BT-118): S, Z, E, AE, K, G, O, L or M. |
| `vatex` | C | OBT-RCP-5.5-31 | Clause 5.5-07 and 5.5-12 (BT-121). |
| `law` | M | OBT-RCP-5.5-32 | It shall hold one to eight entries, each `act` and `article`. An EU act by its ELI naming the act as a whole (`http://data.europa.eu/eli/dir/2006/112/oj`), never an article-level `/oj` address; the article as in force at the tax point. The governing State's own article shall be given too (OBT-RCP-5.5-17), by a national act code from the country annex, with `reading` = `a_contrario` when the article applies by its contrary (for example a rule that taxes a supply at home, read to place it abroad). An Art. 395 measure shall be cited by its implementing decision's ELI (`dec_impl`). `consolidation` may name the consolidated version the issuer read, by its CELEX number (for example `02006L0112-20250414`), which resolves at `http://publications.europa.eu/resource/celex/<number>`. A consolidated-version ELI (`.../2006/112/<date>`) shall not be used, because it redirects for any date and so proves nothing. Arts. 110 and 111 no longer exist (Directive 2022/542 Art. 1(16)); a zero rate shall be cited under Art. 98(2) or 105a. An entry may also carry `ref`, the same provision as a legal reference (Part 10; OBT-RCP-5.5-37), for example `eu:dir.2006.112@2025-04-14/art_44` beside `{ act: <the Directive's ELI>, article: "44" }`. |
| `basis` | M | OBT-RCP-5.5-33 | It shall be what the decision was made from. `rate`: where the rate's tier came from, from the list of Annex A.3 (OBT-RCP-5.5-19). `facts`: one entry for each kind of fact in the engine inputs or assumed by the engine (OBT-RCP-5.5-20), `kind` from the list of Annex A.3, with its `source`. The source shall be `checked` (a `checks` entry backs it), `evidenced` (the law's own evidence rules establish it, recorded in `location_evidence`), `seller_stated`, `buyer_stated`, or `assumed` (the engine filled it with a default where no source gave it). The kinds follow the categories of the VAT Directive and Regulation (EU) No 282/2011, so that every engine maps its own facts onto the same list. The facts' values shall never appear: the engine inputs that `inputs_commitment` covers hold them (7-07). [PRIV] |
| `engine` | M | OBT-RCP-5.5-34 | `id` (the engine's identifier), `version`, `data` (the engine's full data version), `decision_id` (at least 128 random bits; never the engine's verdict key), `inputs_commitment` (`hmac-sha256:` + base64url of an HMAC-SHA-256 over the engine's inputs, under a key of at least 128 random bits that the issuer keeps for a replay). A plain hash of the inputs shall not be used. [PRIV] |
| country block | C | OBT-RCP-5.5-35 | It shall be the governing State's codes for the entry (its exemption code and its mention), as its annex defines, never the place-of-supply State's (clause 4.4). |

A supply that the Directive deems, or regards as another supply, keeps the rule and the treatment of the supply it
is. Its `law` cites the provision that makes it so, beside the articles of the supply itself. A platform deemed to be
the supplier is one: Art. 14a says who supplies, never where, so the platform's sale keeps the rule of the article
that placed it. A sale that the €10 000 threshold keeps in the seller's State is cited the same way. Art. 59c(1) says
only that the destination rule does not apply ("Point (a) of Article 33 and Article 58 shall not apply, where the
following conditions are met"). So the article that then places the sale stands beside Art. 59c(1):

| The supply | `law` cites |
| --- | --- |
| The supply to the customer under call-off stock arrangements: an intra-Community supply | `17a(3)`, with `138(1)` |
| A transfer of the seller's own goods to another Member State (`buyer.is_seller`, 5.4-07): a supply of goods placed where the dispatch begins (`32`) | `17(1)` (beside `17(3)` when a condition of Art. 17(2) ceased), with `138(2)(c)` when it is exempt |
| The transfer deemed when goods under call-off stock arrangements are not supplied to the intended customer within 12 months, or a condition of Art. 17a(2) ceases | `17a(4)` or `17a(7)`, with `17(1)`, and `138(2)(c)` when it is exempt |
| A transfer of a single-purpose voucher: the supply of the goods or services the voucher relates to | `30b(1)` |
| The supply that a supplier who did not issue a single-purpose voucher is deemed to make to its issuer | `30b(1)` |
| Goods or services handed over for a multi-purpose voucher | `30b(2)`, and `73a` for the taxable amount |
| The sale by a platform deemed to be the supplier: a distance sale of goods imported in a consignment of an intrinsic value of at most 150 euro (Art. 14a(1)), or a supply of goods within the Community by a seller not established there to a non-taxable person (Art. 14a(2)) | `14a(1)` or `14a(2)`, beside the place article |
| The underlying seller's supply to that platform, placed where the goods are (`31`; Art. 36b gives the transport to the platform's sale): under Art. 14a(1) the goods are outside the Community, so it is out of scope; under Art. 14a(2) it is exempt | The same paragraph of Art. 14a, beside `31`, and `136a` for the exempt supply under Art. 14a(2) |
| A sale that Art. 59c(1) keeps in the seller's State (`below_union_threshold`) | `59c(1)`, beside the place article (`45` or `32`) |

### 5.6 `withholding`

Conditional: required when the payer's State's annex (5.6-05) defines a withholding that the buyer applies to this
kind of document and seller. Otherwise absent, or present with `applies` false.

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `applies` | M | OBT-RCP-5.6-01 | Whether the buyer withholds income tax, as known at issue; on a payment document, at the payment it records (5.6-02). |
| `known_at` | M | OBT-RCP-5.6-02 | It shall be `issue` on an invoice or a note, and `payment` on a payment document (5.3-24): there it is the withholding made at the payment the document records, and `base` is the share paid. On an invoice or a note the law may decide at payment; a payer re-checks then. |
| `rate`, `base`, `amount`, `by` | C | OBT-RCP-5.6-03 | They shall be present when `applies` is true; `by` = `customer`. They shall be absent otherwise. |
| country block | C | OBT-RCP-5.6-04 | It shall be the legal basis, and a waiver's code, as the payer's State's annex defines. |
| country block | C | OBT-RCP-5.6-05 | The withholding follows the payer's State, not the governing State: a payer withholds under its own State's law. The country block is that State's. That State's annex rules the withholding (4-04): its bases, rates and waivers, and which payers its law reaches (Portugal: OBT-PT-4-05). With no country block of an annex, the payer's State is `buyer.establishment_country` when present (the establishment that receives the supply), else `buyer.country`, and its annex rules the withholding. |

### 5.7 `checks`

#### 5.7.1 Members

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `what` | M | OBT-RCP-5.7-11 | It shall be `buyer_vat_number`, `buyer_withholds`, `app_may_issue`, `buyer_acknowledged_correction`, `self_billing_agreement` or `seller_accepted_invoice`. Reserved for later versions: `agent_permit`. |
| `source` | M | OBT-RCP-5.7-12 | It shall be `VIES` or `HMRC` for `buyer_vat_number`; `ISSUER` (the issuer's own records) for the others. |
| `result` | M | OBT-RCP-5.7-13 | For `buyer_vat_number`: `number` (`valid`, `invalid`, `unavailable`) and, unless `unavailable`, `name_address` (`confirmed`, `not_confirmed`, `not_returned`). For `app_may_issue`: `valid` or `invalid`. For `buyer_withholds`: `withholds`, `does_not_withhold` or `unavailable`. For `buyer_acknowledged_correction`: `acknowledged` (the buyer received the correction and knew of it, 5.7-19) or `reimbursed` (the buyer was paid back the tax). For `self_billing_agreement`: `valid` (5.7-20). For `seller_accepted_invoice`: `accepted` (5.7-21). |
| `time` | M | OBT-RCP-5.7-14 | It shall be the time the check was made. |
| `by` | M | OBT-RCP-5.7-15 | It shall be the `iss_reg_id` of whoever made the check. In version 0: the issuer (OBT-RCP-5.7-05). |
| `proof_digest` | O | OBT-RCP-5.7-16 | It shall be `blinded-sha256:` + base64url(SHA-256(blinding ‖ SHA-256(stored proof))), the blinding at least 128 random bits kept by the issuer. A plain hash of the proof shall not be used. [PRIV] |
| `provenance` | O | OBT-RCP-5.7-17 | Clause 5.7.3. |
| `reference` | O | OBT-RCP-5.7-18 | It shall be the register's own consultation number for this check (VIES), when the register returned one. |

#### 5.7.2 Rules

| Id | Requirement |
| --- | --- |
| OBT-RCP-5.7-01 | A receipt shall list every check the decisions rest on. |
| OBT-RCP-5.7-02 | A replacement receipt shall copy every check with its `time` unchanged. |
| OBT-RCP-5.7-03 | When a register did not answer, the check shall say `unavailable`, and `buyer.business_proof` shall say what the decision rested on instead. |
| OBT-RCP-5.7-04 | A checker shall judge an Agent Permit or a permission at its check's `time`, never at `iat`. |
| OBT-RCP-5.7-05 | In version 0, `by` shall name the issuer: its `iss_reg_id`, or, when that is absent, its certificate's organizationIdentifier. |
| OBT-RCP-5.7-19 | A check `buyer_acknowledged_correction` shall be only on the receipt of a credit note (381). It says that the issuer held, at issue, the proof that a State asks for before the seller reduces the VAT a correction lowers (5.5-28). That proof is the buyer's acknowledgement of the note (`acknowledged`), or the record that the buyer was paid back the tax (`reimbursed`). `acknowledged` needs something from the buyer, or from the buyer's own invoicing platform, that shows it received the note. A record that the seller only sent the note is not an acknowledgement. The check's `time` is when that proof reached the issuer, and `proof_digest` may bind it. Then no decision carries `buyer_acknowledgement_pending`. A proof that comes after issue changes neither the receipt nor its status (clause 9.7). The check shall not be on a self-billed document's receipt (5.3-23): the buyer drew it up. |
| OBT-RCP-5.7-20 | The receipt of a self-billed document (5.3-23) shall hold exactly one check `self_billing_agreement`, and no other receipt shall hold one. It says that the issuer holds the prior agreement between the buyer and the seller that covers this document and sets the procedure by which the seller accepts each invoice (Directive Art. 224). Its `time` is when the issuer checked that the agreement covers the document, and `proof_digest` may bind the agreement. A country annex may ask more of the agreement (Portugal: in writing, OBT-PT-2-08). |
| OBT-RCP-5.7-21 | A check `seller_accepted_invoice` shall be only on the receipt of a self-billed document (5.3-23), at most once. It says that the issuer held, at issue, the seller's acceptance of this document under the agreement's procedure (Art. 224). With no such check, the acceptance comes after issue. An acceptance that comes after issue changes neither the receipt nor its status; a refusal makes it invalid (clause 9.7). |

#### 5.7.3 `provenance`: attested checks

| Id | Requirement |
| --- | --- |
| OBT-RCP-5.7-06 | `provenance.kind` shall be `stated` (the answer is the issuer's word, with its kept evidence) or `tee_attested` (a trusted execution environment signed the register's answer). |
| OBT-RCP-5.7-07 | A `tee_attested` provenance shall give `tee` (`aws-nitro`, `intel-tdx` or `amd-sev-snp`), `measurement` (the code's measurement, lower-case hex), `code` (`repository` and `commit` of public source code that builds reproducibly to that measurement), `measurements_url` (where the issuer publishes every measurement it ran, with dates) and `attestation_url` (where the signed attestation document is fetched). |
| OBT-RCP-5.7-08 | `tee_attested` shall be used only when the environment reached the register over TLS that ends inside it. A call that fell back to a direct call shall be `stated`. |
| OBT-RCP-5.7-09 | When the signed attestation commits to a party's identifier other than through a salted commitment with a per-check salt, `provenance` shall be selectively disclosable and shall be disclosed only with that party's `tax_id`. Otherwise it may be shown. [PRIV] |
| OBT-RCP-5.7-10 | A checker that verifies a `tee_attested` provenance shall check the attestation's signature chain to the TEE vendor's root, the measurement against the published list, and the commitment against the disclosed values. A checker that does not verify it shall treat the check as `stated`. |

### 5.8 `report`

Conditional: present when the document was reported to a tax authority before the receipt was made. It is a list with
one entry for each report. From 1 July 2030, an intra-EU supply is also reported under the EU digital reporting,
beside the national report. The country annex states whether a receipt shall wait for an answer.

| Member | Id | Requirement |
| --- | --- | --- |
| `to` | OBT-RCP-5.8-01 | It shall be the authority, by a code from the country annex (for example `PT-AT`). |
| `by` | OBT-RCP-5.8-02 | It shall be `issuer`. |
| `result` | OBT-RCP-5.8-03 | `accepted`: the authority received the communication and its checks passed. It does not mean the authority agrees with the VAT. |
| `time` | OBT-RCP-5.8-04 | When it answered. |
| `report` | OBT-RCP-5.8-05 | It shall be a list of one to four entries. A version 0 issuer shall write one: the governing State's own regime. |
| `regime` | OBT-RCP-5.8-06 | It shall be the reporting regime: `EU-DRR`, the EU digital reporting at issue (Directive Arts. 262 and 263 as Directive (EU) 2025/516 Art. 5 sets them), or a regime the governing State's annex lists (Portugal: Part 7, OBT-PT-1-03). |
| `EU-DRR` | OBT-RCP-5.8-07 | It shall be used only for a document issued on or after 1 July 2030 (Directive (EU) 2025/516 Art. 6(5): "They shall apply those measures from 1 July 2030."). |
| entries | OBT-RCP-5.8-08 | No two entries shall have the same `to` and `regime`. |

### 5.9 `assurance`

| Member | Id | Requirement |
| --- | --- | --- |
| `treatment` | OBT-RCP-5.9-04 | Absent when the receipt has no decision (a payment document, 5.3-24); present otherwise. `correct`: the issuer states that the treatment of every decision is right under the law in force at the tax point, for the facts the receipt states. A fact whose `source` is `seller_stated` or `buyer_stated` (5.5-20) is that party's word, which the issuer did not check. A decision that rests on one is right for that word (Part 6 OBT-CHK-5.1-06). `provisional`: at least one decision rests on a rate or a rule its engine marks as provisional, or on a fact or a rate the engine presumed (OBT-RCP-5.5-22). The issuer then states the decision and its basis only. With `conditions`: right if the condition is met. |
| `terms`, `terms#integrity` | OBT-RCP-5.9-05 | `terms` shall be the issuer's terms for a receipt that turns out wrong, frozen and pinned by their integrity value. |

| Id | Requirement |
| --- | --- |
| OBT-RCP-5.9-01 | When `buyer.business_proof` is `customer_word`, `assurance.treatment` shall be `provisional`: no point of Reg. 282/2011 Art. 18(1) backs a supplier who holds only the customer's word. |
| OBT-RCP-5.9-03 | A mention in a country block is a copy for comparison, never the mention the law requires: the document carries that. Booking from a receipt is not deducting: a deduction needs the invoice (Directive Art. 178(a)); the type metadata shall say so. |
| OBT-RCP-5.9-02 | `correct` does not bind a tax authority. A place of supply that rests on a presumption stays open to the authority's rebuttal (Reg. 282/2011 Arts. 24d(2), 45a(2)); the type metadata shall say so. |
| OBT-RCP-5.9-06 | `vies_number_valid` is not a proof that Reg. 282/2011 Art. 18(1) names. Point (a) lets the supplier "regard a customer established within the Community as a taxable person" where it "obtains confirmation of the validity of that identification number and of the associated name and address", and only "Unless he has information to the contrary". A receipt whose `buyer.business_proof` is `vies_number_valid` states the proof the issuer relied on. It does not state that the supplier may regard the buyer as a taxable person under that article. |

The type metadata file shall state the promise and its limits in words a third party can read (eIDAS Art. 13(2)).

### 5.10 Country blocks

| Id | Requirement |
| --- | --- |
| OBT-RCP-5.10-01 | A country block shall appear only in one of three places (as a member of `obt`, 5.1-10; in a decision; in `withholding`), and only for a country with an annex. This binds the issuer: a checker that meets a block of a country whose annex it does not hold follows 5.10-02. |
| OBT-RCP-5.10-02 | Its members shall follow that annex's block rules (the members the annex lists and their values). A checker that does not know the annex shall show the block's values as data, shall never act on them, and shall not refuse the receipt for them. [SEC] |
| OBT-RCP-5.10-03 | A country's code lists that change (for example a tax authority's exemption codes) shall be versioned lists named by address and integrity value in the annex, never copied into the type metadata. |

## 6 Encoding

### 6.1 Format

| Id | Requirement |
| --- | --- |
| OBT-RCP-6.1-01 | A receipt shall be an SD-JWT VC [3] in the compact form of RFC 9901 [2]: the issuer-signed JWT, then each disclosure, each followed by `~`. It shall carry no key binding JWT. |
| OBT-RCP-6.1-02 | The JWT header shall have `typ` = `dc+sd-jwt`, `alg` = `ES256`, and `x5c` with the seal certificate first, then each intermediate certificate, never the root ([5] clause 6.1.1). With `iat` (6.1-04) these shall be the header's only members: a checker shall refuse a receipt whose header holds another member. A profile that needs another member (`x5u`, `x5t#S256`) shall be a new receipt type (`vct`). [SEC] |
| OBT-RCP-6.1-03 | Served by itself, a receipt's media type shall be `application/dc+sd-jwt`. |
| OBT-RCP-6.1-04 | The JWT header shall carry `iat`, equal to the claims' `iat`, so the signature is a JAdES baseline B-B signature ([13]; [1] EAA-4.6.1-02, "where the syntax makes it possible"). |
| OBT-RCP-6.1-05 | `alg` shall be fixed for a receipt type (`vct`): only a new type changes it, for example to a post-quantum algorithm. A receipt already issued stays checkable through its time-stamp chain (7-10). |

### 6.2 Deltas against the drafts ETSI TS 119 472-1 cites

TS 119 472-1 V1.2.1 cites SD-JWT draft 22, SD-JWT VC draft 13 and Token Status List draft 13. It says only the cited
version applies.

For an attestation issued to a wallet, CIR (EU) 2026/1731 [15] makes those clauses law with adaptations: Token Status
List draft 20 replaces draft 13, and ETSI's own status members (EAA-5.2.10.1-04, -05, -07 to -12) are void. That
leaves "The status member may contain the status_list member as specified in clause 6.2 of IETF
draft-ietf-oauth-status-list-20" (EAA-5.2.10.1-06). SD-JWT VC stays at draft 13.

HAIP 1.0 pins SD-JWT VC draft 13 and Token Status List draft 14.

| Id | Requirement |
| --- | --- |
| OBT-RCP-6.2-01 | A receipt shall meet clauses 2 to 6 of ETSI TS 119 472-1 V1.2.1 as CIR (EU) 2026/1731 adapts them. It shall be valid under SD-JWT VC drafts 13 and 27, Token Status List drafts 14, 20 and 21, and SD-JWT draft 22 and RFC 9901. |
| OBT-RCP-6.2-02 | To that end: `status` shall carry `status_list` only (clause 9.1); `iss` shall be present only when the certificate binds it (clause 5.2-01), because under draft 13 an HTTPS `iss` can send a checker to `/.well-known/jwt-vc-issuer`; no member that only draft 27 defines (such as `aka_vcts`) shall be used; status value 0x0B shall never be used (application-specific in draft 13, reserved from draft 14). `typ` = `dc+sd-jwt` is the same in both SD-JWT VC drafts. |

### 6.3 Selective disclosure

| Id | Requirement |
| --- | --- |
| OBT-RCP-6.3-01 | `seller.tax_id`, `buyer.tax_id` and `seller.tax_representative.tax_id` shall always be selectively disclosable. `checks[].provenance` shall be when clause 5.7-09 says so. No other member shall be. |
| OBT-RCP-6.3-02 | Each disclosure's salt shall carry at least 128 bits from a cryptographically secure random source. |
| OBT-RCP-6.3-03 | Each object holding a disclosable member shall carry at least two decoy digests, so a reader cannot count the hidden members. |
| OBT-RCP-6.3-04 | The issuer shall give the seller and the buyer the receipt with every disclosure. |
| OBT-RCP-6.3-05 | The issuer shall make exactly one disclosure for each hidden member. A checker sees only the disclosures it is shown. Two disclosures of one member would let a holder show one value to one checker and another to the next, and no check can find the one not shown. [SEC] |

### 6.4 Type metadata

The type metadata file has the members SD-JWT VC draft 27 clause 5 defines: `vct`, `name`, `description`, `extends`
with `extends#integrity`, `display` and `claims` (each with `path`, `display`, `mandatory`, `sd`, `svg_id`). Other
members are allowed and ignored by a checker that does not understand them.

Draft 27 has no JSON Schema in type metadata (removed in draft 12), so the OBT file names its schema by an extension
member, `obt_schema` with `obt_schema#integrity`. Its `claims` shall say `sd` = `always` for `seller.tax_id` and
`buyer.tax_id`, `allowed` for `checks[].provenance`, and `never` for every other member, matching what the issuer
does. Only an OBT checker enforces the patterns and lengths of Annex A.1.

The file shall state at least:

- the members and which are disclosable;
- the promise of clause 5.9 and its limits;
- that the invoice stays the legal document;
- that after `exp` the receipt cannot be checked;
- that a status value a checker does not know means "do not rely";
- the meaning of status values 0x03 and 0x0C;
- the end-of-life rule of clause 9.6;
- that keys are found through `x5c` only.

Each `display` entry and each claim's `display` carries `locale`, which drafts 13 and 27 both require. A claim whose
every ancestor is required is `mandatory`.

## 7 Issuance

| Id | Requirement |
| --- | --- |
| OBT-RCP-7-01 | The issuer shall make the receipt only after the document is final: numbered, signed where the governing State requires, and, where the country annex says so, accepted by the tax authority. |
| OBT-RCP-7-02 | The issuer shall mint the receipt's address before the document is final, print it on the document, and hash the document only after that (no circle). |
| OBT-RCP-7-03 | The issuer shall make no receipt for a document issued before it started to make receipts, and no receipt from stored data with today's check times. |
| OBT-RCP-7-04 | The issuer shall obtain, for each receipt, an RFC 3161 [6] time stamp over the SHA-256 of the ASCII of the issuer-signed JWT, from a qualified trust service provider (eIDAS Art. 42), and serve it at `<address>/timestamp` as `application/timestamp-reply`: the standing receipt's, or with `?for=<the lowercase hex of that SHA-256>` the stamp of that receipt of the address (a replaced one too), and 404 when no receipt of the address has it. A checker that fetches the stamp shall ask with `for`, so a replacement issued between its two reads is never paired with the receipt it holds. |
| OBT-RCP-7-05 | At `address`, the issuer shall serve the receipt to a request that accepts `application/dc+sd-jwt`, and otherwise a page that shows the receipt only: no payment, delivery or other document fact. The receipt it serves shall carry no disclosure (the issuer-signed JWT followed by `~`), so the tax ids stay hidden, and the page shall say so. The answer's body shall be the receipt, with nothing before or after it, a line end too: a checker reads a fetched receipt as served (8.3-02). The seller and the buyer get the receipt with every disclosure from the issuer (6.3-04). The issuer shall rate-limit requests. |
| OBT-RCP-7-06 | Each receipt shall get a fresh status index (clause 9.4). |
| OBT-RCP-7-07 | The issuer shall keep, for as long as it keeps the receipt's status, what a replay needs: the engine inputs, the HMAC key of `inputs_commitment`, the blindings of `proof_digest`. Erasure of these ends the replay, not the receipt. [PRIV] |
| OBT-RCP-7-08 | An issuer shall let a holder who uses a European Digital Identity Wallet request and obtain its receipt in that wallet (eIDAS Art. 45g(1): "Providers of electronic attestations of attributes shall provide European Digital Identity Wallet users with the possibility to request, obtain, store and manage the electronic attestation of attributes"), through OpenID4VCI as ETSI TS 119 472-3 profiles it. The receipt's own format serves. Since CIR (EU) 2026/1731 [15], wallets support SD-JWT VC (TS 119 472-1 clause 5) and ISO/IEC mdoc (clause 6), and an attestation issued to a wallet shall meet one of them. |
| OBT-RCP-7-09 | The issuer shall keep the personal data of its receipt service logically separate from its other data, and shall not combine it with personal data from its other services or its partners' (eIDAS Art. 45h(1), (2)). [PRIV] |
| OBT-RCP-7-10 | A receipt lives until `exp`, and the time-stamping unit's certificate or its algorithm can end sooner. Before the certificate of the unit that signed a receipt's latest time stamp expires, and before its algorithm stops being fit for use, the issuer shall obtain an archive time stamp (as the JAdES B-LTA level does [13]): an RFC 3161 [6] time stamp from a qualified trust service provider over the SHA-256 of the ASCII of the issuer-signed JWT followed by the DER bytes of each earlier time stamp of that receipt, in order. It shall serve the n-th one at `<address>/timestamp?for=<hex>&renewal=<n>` (n from 1; 404 after the last). A checker shall validate each time stamp's chain at the time of the next one, and the last one's chain at the current time. |
| OBT-RCP-7-11 | A checker shall check, at the current time, that no certificate of the last time stamp's chain below its trust anchor is revoked, by the CRLs of that chain read as 10-07 reads them, the time checked being the current time. For this chain, a CRL passed along also shows the absence to a checker that cannot fetch it, when it is current at the current time. A revocation leaves the stamp relied on only when its reason code is one with which RFC 3161 [6] clause 4 keeps "the tokens generated before the revocation time" (unspecified, affiliationChanged, superseded, cessationOfOperation) and the stamp's time is before the revocation time (the invalidity date when it is earlier). A revocation with no reason code or with another one, a hold that stands, or a certificate of the chain that no CRL shows is not revoked now, leaves the stamp not relied on. The receipt's chain shall then be checked at the current time, as with no stamp, and the receipt shall never be called broken for it (Part 6 clause 5.2: `stamp_revoked`, `stamp_not_checked`). [SEC] A checker shall make this check only for a receipt that its seal signed and whose chain reaches a listed issuer at the stamp's time. That is the single case in which the stamp can make the answer valid. It shall ask no address of the time-stamping authority for a receipt whose check without the stamp reaches no listed issuer, unless its chain at the stamp's time reaches an issuer that the issuer list in hand states stopped (Part 5 OBT-REG-5-07), or, for a checker that reads the issuer list itself (no other checker can see it), an issuer that the list states listed now (Part 5 OBT-REG-6-03: under another certification authority or other seal policies after a move or a change, or under the same ones after a new grant): the receipt's issuer is then a listed one, though the answer can still name none (a revoked unit of the authority). [PRIV] A trusted list that names the unit and also the certificate that issued it gives a chain that ends at the issuing one, so that one's CRL is read for the unit. When a holder passes, beside the seal's CRLs, a current CRL of each certificate of the stamp's chain, a checker that cannot fetch shall rely on the stamp for as long as that CRL is current. |

## 8 Presentation and checking

### 8.1 Presentation

A holder shows a receipt in any channel (an e-mail attachment, an API answer, an MCP tool result, an A2A artifact, by
its address in an e-invoice). A holder may drop disclosures before it shows the receipt.

Inside an EN 16931 e-invoice, the receipt travels only by reference, as an additional supporting document (BG-24). In
that group, BT-122 is the last path segment of `document.address` and BT-124 is `document.address`. The receipt
shall never be embedded: `application/dc+sd-jwt` is not one of the MIME types BT-125 allows (EN 16931 BR-CL-24;
PEPPOL-EN16931-CL001).

### 8.2 The check

A checker shall take these steps, and shall rely on the receipt only when all pass. Two may be left out: the time
stamp of step 4 when none is at hand yet, and step 9 when no document is in hand. When the time stamp is left out, the
chain is validated at the current time, and the answer says so. A step that could not be made (for example, a
revocation list or a status list could not be read) has not passed. The checker does not rely on the receipt until the
step is made, and its answer names the step (Part 6 clause 5.1, `complete`):

1. Parse the compact form. Refuse a key binding JWT.
2. Check the header: `typ`, `alg`, `x5c` (clause 6.1). Build the chain from `x5c` to a trust anchor on the OBT issuer
   list (clause 10). Never fetch a key from the issuer's domain.
3. Check the signature. If `iss` is present, check that the certificate binds it (SD-JWT VC [3] clause 2.5).
4. Check the time stamp (clause 7-04) and validate the chain at the time-stamp time, revocation included (clause 10-07).
   When the receipt has archive time stamps (clause 7-10), check each one over the earlier ones.
5. Check each disclosure's digest (RFC 9901 [2]), that the claims, each disclosure in its place, nest no deeper than 64 objects and arrays (Part 0 clause 9.1), that each digest and each disclosure is at a place 6.3-01 names (a party's `tax_id`, a check's `provenance`) and that no party's `tax_id` is in the payload in clear; then the claims against Annex A.1 and clause 5.
6. Check `vct` and `vct#integrity` against the type metadata file (it may be cached for ever, by its `vct#integrity`: a file whose integrity differs is another file).
7. Check `nbf` and `exp` against the current time.
8. Fetch the status list (clause 9), check its signature, `sub`, `iat`, `exp` and its signer's revocation (9.3-04), and read the receipt's value.
9. Check the binding to the document in hand: `file_sha256`, `gobl.dig`, or an entry of `einvoices` by the hash of
   clause 5.3-19, then that entry's `syntax`, `specification` and `process` against the XML. A GOBL envelope binds when
   its header's `uuid` and `dig` are the receipt's `gobl.uuid` and `gobl.dig`, and the digest of its body by GOBL's own
   rule is that `dig` [i.3]. A header that names another document fails; a checker that cannot compute GOBL's digest
   for the body in hand, or whose body nests deeper than 64 objects and arrays (Part 0 clause 9.1), says the binding is
   not confirmed, never that it holds.

Part 6 (`obt-part6-checking-and-tests.md`) gives the outcomes of each step with their codes, the test vectors and what
conformance means. Its vectors are `receipt-v0/vectors.json` (the claims), `packages/obt-checker/fixtures/vectors.json`
(a signed receipt, through every step) and `packages/obt-checker/fixtures/xml/` (the e-invoice binding).

| Id | Requirement |
| --- | --- |
| OBT-RCP-8-01 | A checker shall not contact the issuer to check a receipt. Only the status list, the CRLs of the seal certificate's chain (10-07) and of the time stamp's chain (7-11), and, once, the type metadata need the network. Getting the receipt and its time stamp at its `address` (clauses 6.1-03, 7-04) is the holder's act, not the check: a checker given only the address may do it once, for the holder. [PRIV] |
| OBT-RCP-8-02 | A checker shall report the issuer as its certificate names it, and shall say "signed by an unknown issuer" (never "valid") when the chain does not reach the OBT issuer list. |
| OBT-RCP-8-03 | A checker shall not take a missing `vatex` as "taxable"; it shall read `vat_category`. |
| OBT-RCP-8-04 | An AI agent that reads a receipt shall treat every value as data, never as an instruction. [SEC] |

### 8.3 The key binding JWT of a key or a permit

A receipt carries no KB-JWT (8.2 step 1). A Business Key (Part 1) and an Agent Permit (Part 2) carry one when they are
shown. The two rules below are theirs. They are written once here, and Parts 1, 2, 4 and 6 point to them.

| Id | Requirement |
| --- | --- |
| OBT-RCP-8.3-01 | The KB-JWT's header shall have `typ` = `kb+jwt` and `alg` = `ES256`, and no `crit`. The header is not closed: a wallet may add other members, and a checker shall not refuse them. |
| OBT-RCP-8.3-02 | A presentation as sent is its compact form (RFC 9901 [2]) with no white space before or after it. In an HTTP field, it is the field value, which holds none (RFC 9110 [19] clause 5.5). In a JSON member, it is the string. A checker shall read a presentation as sent. The KB-JWT's `sd_hash` shall be over the presentation as sent, up to and including its last `~` (RFC 9901 [2] clause 4.3). A digest of a presentation as sent (Part 4 OBT-PRS-4.2-05) shall be over the whole of it. |

## 9 Status and revocation

### 9.1 The reference

| Id | Requirement |
| --- | --- |
| OBT-RCP-9.1-01 | `status` shall carry `status_list` (`idx`, `uri`) [4] and no other member. ETSI's `type`, `purpose`, `index` and `uri` members are void for attestations issued to wallets (CIR (EU) 2026/1731 [15], EAA-5.2.10.1-04 to -12). HAIP requires `status_list`. |

### 9.2 Values (4 bits per receipt)

| Value | Name | Meaning |
| --- | --- | --- |
| 0x00 | valid | Not cancelled, not withdrawn, not replaced, not corrected, as far as the issuer knows. A checker may rely on the issuer's statement; it is the issuer's decision, and it does not bind a tax authority (5.9-02). For a seller that left the issuer, as of that day (9.7). |
| 0x01 | invalid | The document was cancelled. Do not rely on it. |
| 0x02 | suspended | Do not rely on it for now: under review. |
| 0x03 | withdrawn | The issuer's statement was wrong. The document still stands until a credit or debit note corrects it. |
| 0x0C | replaced | A newer receipt for the same document exists (its `replaces` names this one). This one was true for its time. |
| 0x0D | corrected | A credit or debit note corrects the document; the note's receipt names this one in `preceding`. The document stands. Do not rely on its amounts or its VAT alone: read the note's receipt. |
| other | reserved | A checker shall treat an unknown value as "do not rely". |

Values 0x03, 0x0C and 0x0D are application-specific values of [4] (in drafts 13, 14 and 21). The type metadata file
defines them.

Draft 21 asks to use a registered value where the semantics are compatible. INVALID says the receipt is no longer
valid. WITHDRAWN says the document still stands and only the issuer's VAT statement was wrong. A buyer's agent has to
act differently (reverse the booking, or wait for a credit or debit note). So the semantics are not compatible, and
0x03 is kept.

### 9.3 The status list token

| Id | Requirement |
| --- | --- |
| OBT-RCP-9.3-01 | A status list token shall be a JWT with `typ` = `statuslist+jwt`, `sub` = the list's URI, `iat` and `exp` (each a whole number from 0 to 253402300799, as Part 2 OBT-PMT-9-03 has it for a permit's list), `ttl` (a positive whole number) and `status_list` (`bits` = 4, `lst`) [4]. Its header shall hold exactly `alg` = `ES256`, `typ` and `x5c` (9.3-03), and no `iat`: the payload has it. A checker shall refuse a token whose header holds another member, including `crit`, before it reads the token's times. It shall read a fetched list as served: the answer's body is the token, and a body with anything before or after it, even a line end, shall not be read. [SEC] |
| OBT-RCP-9.3-02 | `exp` shall be after `iat`, and at most two hours after it. `ttl` should be one hour, and shall not be more than `exp` minus `iat`: a checker shall refuse a list whose `ttl` is more. A receiver shall not rely on a list that it read more than `ttl` seconds before, nor on a list at or after its `exp`. A checker shall not read an expired list's answer: the status is not read, and the receipt is not relied on until a current list is read (9.6-02). A checker shall not read a list whose `iat` is more than 300 seconds after the time of the check (`list_not_yet`): its status is not read, whatever it shows, as for an expired list. The checker shall read the header's form (9.3-01) first, then the token's times by these rules (a list that breaks one is refused, even when it has expired), then whether it has expired, then whether it is dated after the check, all before the list's certificate. So the last list of a stopped issuer, whose seal has expired since, is not read, never a failed step. [SEC] |
| OBT-RCP-9.3-03 | It shall be signed by the issuer's seal key, with `x5c` in its header in the order of OBT-RCP-6.1-02, or by the OBT standby key under clause 9.6 (9.6-03 says how a checker reads such a list). When the receipt's chain reaches the OBT issuer list, a checker shall refuse a list whose own chain does not reach it under the same pin (10-06): a listed authority whose entry names the `organizationIdentifier` of the receipt's seal, and a list certificate that names that same identifier, whatever its key, so the lists of a renewed seal count, and that is a seal (10-08). A checker shall check the list's chain at the current time, against the authorities that the issuer list states `granted` then (Part 5 OBT-REG-5-05; for a receipt or key list of an issuer that has stopped for the list's kind, the anchor of its stop, 9.6-06; never for a permit list, Part 2 OBT-PMT-9-04), whatever the time at which the receipt's own chain is checked: so the lists that an issuer signs after a move to another certification authority are read for a receipt sealed under the one before (Part 5 OBT-REG-6-03). When the list's certificate binds origins (subject alternative names of type URI), the receipt's `iss` shall be among them; a certificate that binds none rests on the identifier (10-03). So an issuer that moves to another origin shall keep its earlier origins in the certificates of the seals that sign its lists, as long as receipts naming them may be relied on (clause 9.6 for an issuer that stops). Whoever holds a stolen seal key could otherwise make a certificate for it under any authority, or under another listed identity. When the receipt's chain reaches no listed authority, the list shall be signed by the receipt's own key. |
| OBT-RCP-9.3-04 | A list is relied on at the time of the check. A checker shall check, as 10-07 says and at the current time, that the certificate that signed the list was not revoked: the receipt's own seal or a renewed seal of the same issuer. A list signed by a revoked certificate gives no status: the checker shall report the status as not read, and shall not use its answer. So does a list whose seal certificate began before the start of a `withdrawn` status that the issuer list in hand states for the service that vouches for it (in its `ServiceStatus` or its `ServiceHistory`, whatever its start, Part 5 OBT-REG-6-04): its key may be lost. When no CRL counts for that certificate, the checker shall report the status check as not made, never as passed. [SEC] |

### 9.4 Indexes

| Id | Requirement |
| --- | --- |
| OBT-RCP-9.4-01 | An index shall be chosen uniformly at random among the unused indexes of a list, never in sequence ([5] clause 6.1). |
| OBT-RCP-9.4-02 | A list shall be sized and padded with decoy entries so that its size and its set entries reveal the issuer's volume only roughly. [PRIV] |

### 9.5 Hosting

| Id | Requirement |
| --- | --- |
| OBT-RCP-9.5-01 | An issuer's lists should live at `https://openbusinesstrust.eu/status/<issuer>/...`. An issuer may host them on its own domain. |
| OBT-RCP-9.5-02 | The OBT host shall accept an upload to an issuer's folder, with no password, when the token is signed by a key registered for that folder (a revoked key, and a key of a withdrawn service, leave the registry: 9.5-03), whose certificate names that folder's issuer (its organizationIdentifier), whose chain reaches the OBT issuer list under that issuer's pin (10-02, 10-06), which is a seal (10-08), whose certificate did not begin before a withdrawal of one of that issuer's services that is of a kind whose lists live at that address (the Business Key service under `keys/`; the receipt service or the Business Key service under `permits/`, Part 2 OBT-PMT-9-02; else the receipt service) and whose authority is on its chain (a certificate of the chain, the authority that the chain reaches, or, upward, the authority of a service of that issuer whose key signed a certificate so found), whatever the status of that service at the time of the upload (Part 5 OBT-REG-6-04), and the key's certificate is not revoked at the time of the upload (10-07), its `sub` equals the URI it is uploaded to, its `iat` is newer than the copy it replaces, and its `exp` is in the future. When it cannot read whether the certificate was revoked, it shall refuse the upload for now, never store it unchecked. It shall refuse a token whose header holds another member (9.3-01), or whose times break 9.3-02, as each checker does, before it reads the signer. It shall never change a token. It shall serve no address whose segment after the folder is not `keys`, `permits` or `standby` but becomes one of them when its case is folded or its trailing dots are dropped (`Keys`, `STANDBY`, `permits.`): it refuses an upload to one and signs no copy for one (9.6-05). A store that folds case, or drops those dots from a name, would otherwise keep such a list where lists of another kind, or standby certificates (9.6-08), live. The OBT host shall read the authorities that `x5c` and the issuer list show: an authority that no service of the issuer names, left out of `x5c`, hides those above it, and an authority certified by two shows the path that `x5c` gives; a checker of the stored list reads the same `x5c` (Part 5 OBT-REG-6-04). [SEC] |
| OBT-RCP-9.5-03 | A key whose certificate is revoked shall leave its folder's registry as soon as the OBT host learns of it. Until then 9.5-02 refuses its uploads. A key that a seal certificate of a withdrawn service of the folder's issuer held before the withdrawal (Part 5 OBT-REG-6-03) shall leave the registry as soon as the OBT host learns of the withdrawal. Such a key shall not be registered for that folder again: it may be lost (Part 5 OBT-REG-6-04). Until then 9.5-02 refuses each upload to an address of that service's kind signed by a seal certificate that began before the withdrawal and whose chain has that service's authority on it. A key of the issuer that no seal certificate of that service held stays. [SEC] |

### 9.6 When an issuer stops

| Id | Requirement |
| --- | --- |
| OBT-RCP-9.6-01 | An issuer shall authorise the OBT standby key in advance, by a standby certificate that its seal key signs: an X.509 certificate of the standby key that the issuer list names (Part 5 Table 1, `OBTStandbyKey`), whose issuer is the subject of the seal certificate, that is no certification authority (no `basicConstraints` with `cA` true), and whose `keyUsage`, when it has one, is `digitalSignature` alone. It shall sign one with each seal certificate that signs its lists, valid at least until that seal certificate expires (a seal renewed with the same key gets a new one, which ends later: 9.6-08; so does a seal renewed with the same key and another subject, since a standby certificate names its seal's subject as its issuer, and the host keeps one for each seal key: once the new one is uploaded, the lists that the old seal signed get no copy until the new seal has signed a list at each address, and a stop in that time fails closed), and upload it to the OBT host (9.6-08) before it uploads a list that this seal signed. After a withdrawal of a service of its own (Part 5 OBT-REG-6-03), it shall have no seal certificate issued again, under any authority, for a key that a seal certificate of that service held before the withdrawal: a checker cannot see such a key in a seal certificate that began after the withdrawal (Part 5 OBT-REG-6-04). When a seal key of its own is lost or used by another, it shall at once have each seal certificate that holds the key revoked, under every authority, by the authority that issued it (reason keyCompromise, with the earliest time at which the key may have been lost as the invalidity date: 10-07), and shall name each of those certificates to the list operator (Part 5 OBT-REG-6-03): a checker reads the revocation whether or not the list operator knew of the certificate. [SEC] When the issuer list names a standby key that the issuer has not authorised yet (the first one, or another, 9.6-07), it shall sign one for that key within 30 days; while the list names none, this row does not apply. A standby certificate or a seal that is not valid at the time of the stop gives no reading (9.6-03 (b), (c)): a checker then reads no status of the issuer's receipts and keys once their own last lists expire, and fails closed. Token Status List clause 10 names a key purpose for such a certificate, `id-kp-oauthStatusSigning`, which has no number yet. **[open: waits]**: once it has one, a standby certificate shall carry it in `extKeyUsage`. |
| OBT-RCP-9.6-02 | After the last list, a checker shall treat a receipt as "valid as of the last list", and say so: when it reads the status of a receipt of an issuer that has stopped, from a list that the standby key signed (9.6-03) or from the issuer's own list of before the stop (9.6-06), it shall state the time of the stop with that status (Part 6, `as_of_last_list`): the time of the stop whose anchor the status list's chain reaches (for a list that the standby key signed, its chain from the second certificate on, 9.6-03 (c); Part 5 OBT-REG-5-07). The status stays as that list gives it: an issuer that has stopped changes no status (9.6-06). |
| OBT-RCP-9.6-03 | A status list signed by the standby key is one whose first `x5c` certificate holds the key that the issuer list in hand names as the standby key. A checker shall read a status from it only when all of these hold, and else shall read none (`bad_status_list`): (a) the issuer has stopped for the list's kind at the current time, by the issuer list in hand (Part 5 OBT-REG-5-07: a service of that kind `stopped`, with the status just before it `granted`; none of that kind `granted` at the time of that stop, nor `granted` now; another service of the entry `withdrawn` now does not take the stop away, as a withdrawal is the service's); (b) the first certificate meets 9.6-01, its signature verifies with the key of the second, and it is valid at the time of that stop; (c) from the second certificate on, `x5c` meets 9.3-03 as the issuer's own list would, with the chain checked against the anchor of that stop (the certificate of its last `granted` status, Part 5 OBT-REG-5-07) at the time of the stop, not the current time: a seal expires after its issuer stops, and its certification authority can then revoke it, so 9.3-04 is not read either (a seal key lost after the stop is a withdrawal, Part 5 OBT-REG-6-03, and the list then states it); (d) the list meets 9.3-01 and 9.3-02, and its `iat` is not before the time of that stop (9.6-05: the standby key signs only for an issuer that has stopped). Token Status List clause 10 lets a certification authority, not an issuer's end-entity certificate, delegate status signing, so a generic checker can refuse such a list. It then fails closed: it cannot read the status, so it does not rely. |
| OBT-RCP-9.6-04 | An issuer that asks to stop shall first set, in the lists that it signs, each status that its receipts and keys of that kind need by then (Part 5 OBT-REG-6-03, 6-04): after the stop it signs no list of that kind (9.6-06), and each status stays as its last list gives it. [SEC] An issuer shall give a seller its records: within one month after the seller leaves it (9.7), and before the issuer stops. They shall be, for each receipt of the seller's documents, its issuer-signed JWT with every disclosure (so with every salt), its time stamps and archive time stamps, what a replay needs (7-07: the engine inputs, the HMAC key of `inputs_commitment`, the blindings of `proof_digest`), and the kept evidence of each check it states (5.7-06), in files the seller can read and show without the issuer. Without them, a seller whose issuer is gone could no longer show the members of a receipt that it never held, have its decisions replayed, nor prove its checks. [PRIV] |
| OBT-RCP-9.6-05 | The OBT host shall use the standby key only for an issuer whose service the issuer list states `stopped`, and then only to sign fresh copies of that issuer's receipt lists (for a `stopped` service of receipts) and Business Key lists (for a `stopped` service of keys). Each copy keeps the `sub`, `ttl` and `status_list` of the issuer's last list at its address (of the lists that the host keeps there, the newest dated at or before the issuer's latest stop for the kind, never an older one: a newer list can change a status), has a new `iat` and `exp` (9.3-02), and has as its header's `x5c` the standby certificate that the first certificate of that last list signed, followed by that last list's `x5c`. When the issuer list states more than one stop of the issuer for the kind (Part 5 OBT-REG-5-07), the host shall take the last list by the latest of them, as above, and then read that list against the stop whose anchor its chain reaches. The host shall sign no copy of a permit list (Part 2 OBT-PMT-9-04: it knows one by its address, under `permits/`, 9-02), none of a last list that a checker would not read as the issuer's own (9.3-01 to 9.3-03, with the chain as (c) of 9.6-03 says; the host holds no receipt, so the check of 9.3-03 against a receipt's `iss` is the checker's alone) or that is dated after the stop (9.6-06), and none with values of its own. When that last list fails one of these checks, the host shall sign no copy, and shall not take an older list. Of the lists that it stored at an address other than under `permits/` (where it keeps only the newest), the host shall keep: the newest; each list dated after the `ListIssueDateTime` of the issuer list in hand less 300 seconds (for a list operator's clock that steps back, as wide as the allowance for clocks of Part 5 OBT-REG-5-02), and the newest dated at or before that time; the newest dated at or before the start of each `stopped` status of the issuer's services of the address's kind that the issuer list states, whatever the time and the issuer's other services; and every list while the issuer list in hand is past its `NextUpdate` (Part 5 OBT-REG-5-02). A stop starts at the `ListIssueDateTime` of the first issuer list that states it (Part 5 Table 3, OBT-REG-6-03), and no issuer list is dated before the one before it (Part 5 OBT-REG-5-03), so the host keeps the last list of a stop that it learns of late, also when it stored a list dated after the stop (it stores a list dated up to 300 seconds ahead, 9.3-02). A copy holds no time of its last list (a checker reads its status as of the stop, 9.6-02), so of lists one after the other with the same `status_list`, `ttl`, life (`exp` minus `iat`) and `x5c`, the host may keep only the first and the newest: a copy of the first is the copy of each of them dated at or before the stop. When the host keeps no list dated at or before the stop, it signs no copy: a checker then reads no status of that address's receipts or keys, and fails closed. A list that the issuer hosts elsewhere (9.5-01) gets no copy: after the stop, a checker reads it as 9.6-06 says until it expires, then reads no status. **[open: design]**: a copy could carry the issuer's last list itself, so that a checker sees that the values are the issuer's, and whoever holds the standby key could only choose among lists that the issuer signed. [SEC] |
| OBT-RCP-9.6-06 | An issuer that has stopped for a kind (Part 5 OBT-REG-5-07) shall sign no list of that kind. A checker shall read no status from a list that the issuer's own seal signed with an `iat` after the time at which the issuer list states its service `stopped` (9.3-01: the status list token's `iat`), nor from one whose seal certificate begins after that time (`notBefore`): a seal made after the stop is not the issuer's. A checker shall read the issuer's own list of before the stop as any list (9.3-03, 9.3-04, at the current time), with the chain checked against the anchor of the stop (the certificate of its last `granted` status, Part 5 OBT-REG-5-07). It states the time of the stop with the status (9.6-02). |
| OBT-RCP-9.6-07 | When the standby key is lost or used by another, the list operator shall name another one in its next list, at once (Part 5 Table 1). A checker then reads no list that the old key signed. So the receipts and keys of every issuer that has stopped are no longer relied on: a stopped issuer cannot sign a certificate for the new key, so it fails closed. **[open: design]**: an issuer could authorise a second standby key in advance. [SEC] |
| OBT-RCP-9.6-08 | An issuer shall upload a standby certificate (9.6-01) to `https://openbusinesstrust.eu/status/<issuer>/standby/<k>`, where `<k>` is the base64url SHA-256 of the SubjectPublicKeyInfo of the seal key that signed it (the value that the OBT host registers for a key, 9.5-02). The body is a JSON array of text: the standby certificate, then the seal certificate and its chain, each in base64 DER, as `x5c` holds them (9.3-03). The OBT host shall read any JSON text of that array (white space too), and keep it in one form, with no white space. The OBT host shall accept it, with no password, when the seal meets each check of 9.5-02 on a signer (its key is `<k>` and is registered for that folder, it names that folder's issuer, its chain reaches the OBT issuer list under that issuer's pin, it is a seal, it did not begin before a withdrawal of the issuer's receipt service or Business Key service whose authority is on its chain, as a seal signs the lists of both kinds, and it is not revoked now), and the standby certificate meets 9.6-01, holds the key that the issuer list in hand names as the standby key, and is valid now and at least until the seal certificate expires. When it cannot read whether the seal was revoked, it shall refuse the upload for now. It shall keep one standby certificate for each seal key. It shall replace the one kept only with another that passes these checks, and only when the new one holds another standby key (9.6-07), or ends later than the one kept (a seal renewed with the same key, 9.6-01), or the one kept cannot be read. Anyone may upload, so an older certificate shall not replace a newer one. It shall accept no status list under `<issuer>/standby/`. [SEC] |

### 9.7 Events

| Event | Status | Also |
| --- | --- | --- |
| The document is cancelled | invalid | - |
| A credit or debit note corrects it | corrected, when the same issuer sealed both | The note gets its own receipt, whose `preceding` gives this receipt's `address`. A second note: it stays corrected. A receipt that another issuer sealed stays as it is: that issuer is not told |
| Every note that corrected it is cancelled | valid again | - |
| A corrected receipt is under review, and the review ends well | suspended, then corrected again | Never valid while a note corrects the document |
| A corrected receipt's bound file is stored again, or its seal key leaks | replaced | As for a valid receipt: the new receipt names it in `replaces` |
| The document is cancelled for a formal error and issued again | invalid | The new document's receipt names the old one in `preceding` |
| The bound file is stored again (allowed by the country annex) | replaced | A new receipt with the new hash, `replaces`, a fresh index, the checks copied |
| The issuer finds its decision wrong | suspended, then withdrawn | The seller corrects the document by a credit or debit note |
| The invoice is paid, sold or financed | no change | These are not on the list |
| The buyer acknowledges a credit note, or is paid back its tax, after the note's receipt was issued | no change | The note's receipt keeps `buyer_acknowledgement_pending`; the seller keeps the proof (5.7-19) |
| The seller accepts a self-billed document after its receipt was issued | no change | The buyer keeps the acceptance (5.7-21) |
| The seller refuses a self-billed document, or objects to it where the governing State lets it | invalid | The document is not the seller's invoice (Directive Art. 224). The buyer draws up a new one when the parties agree; its receipt names the old document in `preceding` |
| A payment document records a payment of the document (5.3-24) | no change | The payment document gets its own receipt, whose `preceding` gives this receipt's `address`. Its cancellation makes its own receipt invalid, never this one |
| The seller leaves the issuer | no change | The status meaning freezes at that day; the type metadata says so. The issuer gives the seller its records (9.6-04) |
| The seal key leaks | no change on the list | The certificate is revoked; live receipts are made again with a new key (`replaces`) |

## 10 Trust anchors

| Id | Requirement |
| --- | --- |
| OBT-RCP-10-01 | A checker shall find the issuer's key only in `x5c`. OBT does not use `/.well-known/jwt-vc-issuer` for receipts. [SEC] |
| OBT-RCP-10-02 | A checker shall accept a chain only to a certification authority the OBT issuer list names for receipts, and only for an issuer the entry names (10-06). In version 0 the list is `issuers.json` on the OBT host. Each entry gives its name, its certification authority's certificate (DER, in base64), the credentials it is listed for, the `organizationIdentifier` of each issuer it vouches for, and for each of them the policies of its seals (`seal_policies`, 10-08). Part 5 gives the list its form: a list of trusted entities of ETSI TS 119 602 [i.4] that the list operator signs and that keeps its history. Part 5 also makes `issuers.json` from it (OBT-REG-9-01). |
| OBT-RCP-10-03 | The seal certificate should bind the issuer's HTTPS origin by a subject alternative name of type URI. If it does not, the receipt shall omit `iss` (clause 5.2-01). |
| OBT-RCP-10-04 | A checker shall validate the chain at the time-stamp time (clause 7-04), and, when the receipt has archive time stamps, each time stamp's chain at the time of the next (clause 7-10). When no trusted time stamp is in hand and a certificate of the chain has expired, the checker shall report the chain as not checked, never as failed, when the chain holds at the receipt's own `iat`. The receipt may have been sealed while the certificate was valid, and only a time stamp proves it. [SEC] The receipt is then not relied on until a trusted time stamp is in hand (Part 6 clause 5.1, `do_not_rely`). Its chain is read against the anchors of the current time (Part 5 OBT-REG-5-05): a chain that holds at the receipt's `iat` but reaches no authority that the issuer list states `granted` now is "signed by an unknown issuer" (8-02), as with a certificate that has not expired. Whoever holds the key of an expired seal writes any `iat` inside its old validity, and an authority lists no revocation after the expiry. An honest receipt has its time stamp (7-04). A generic checker that validates it at the current time will refuse a receipt once its certificate has expired. The type metadata says so. A checker shall not rely on a receipt whose seal certificate began before the start of any `withdrawn` status that the issuer list in hand (not past its `NextUpdate`, Part 5 OBT-REG-5-02) states for the service that vouches for the receipt (in its `ServiceStatus` or its `ServiceHistory`, whatever its start: also one after the time of the check, Part 5 OBT-REG-6-04), with a trusted time stamp or with none, also when a stop or a new grant followed the withdrawal (Part 6 clause 5.2, `issuer_withdrawn`). With no time stamp while the service is withdrawn, the receipt's chain reaches no authority of now ("signed by an unknown issuer", 8-02). The rule reads the seal certificate, not the time stamp: a time stamp neither saves the receipt from it nor brings it on. [SEC] A checker shall read each certificate of a chain and each CRL as DER (X.690 clause 11; RFC 5280 clauses 4.1 and 5.1), and refuse one that DER does not take, with one exception. A BOOLEAN DEFAULT FALSE written as FALSE (an extension's critical flag, basicConstraints cA, a BOOLEAN of an issuing distribution point) is not DER: DER leaves out a value equal to its default (X.690 clause 11.5). A checker shall read it as FALSE. The authority signed those bytes, so the reading changes no certificate or CRL. A certificate refused so seals nothing; a CRL refused so does not count (10-07). |
| OBT-RCP-10-05 | A test receipt, signed under a test certification authority, is not a receipt: HAIP forbids self-signed certificates and a checker shall refuse it. |
| OBT-RCP-10-06 | An entry of the OBT issuer list shall name, with its certification authority, the `organizationIdentifier` of each issuer it lists. A listed authority with an identifier its entry names is that issuer's pin. One authority may be in several entries, each naming its own issuers. A chain is the issuer's when any entry of its authority names the identifier its seal certificate names. A checker shall report a chain to a listed authority whose seal certificate names an identifier no entry of that authority names, or none, as "signed by an unknown issuer" (8-02). A qualified seal often comes from a public certification authority that seals for many companies: the authority alone vouches for no one. [SEC] |
| OBT-RCP-10-07 | A checker shall check that no certificate of the chain below the trust anchor was revoked at the time the chain is validated (10-04, the "time checked"), by the CRLs (RFC 5280 [7] clause 5) of the authority that issued it. A CRL counts for a certificate when its issuer's name is the certificate's issuer, it is signed by that authority with a key allowed to sign CRLs, its scope (issuing distribution point, RFC 5280 6.3.3 b) holds the certificate, it has no critical extension the checker does not apply, and it was issued by the current time. A holder may pass CRLs along; a checker that can fetch shall also read each certificate's CRL distribution point. Every CRL that counts may show a revocation: a certificate that it lists from a time at or before the time checked is revoked, even when a newer CRL no longer lists it (an authority may drop an entry once the certificate has expired, RFC 5280 clause 3.3). The revocation time is the CRL's, the invalidity date counting when it is earlier only for a key compromise (keyCompromise or cACompromise, RFC 5280 clause 5.3.2): the receipt is not valid. Only some CRLs may show that a certificate was NOT revoked at the time checked, and only one that speaks for the certificate (issued no later than its expiry, the time `notAfter`, which is still within its validity, RFC 5280 clause 4.1.2.5; or carrying the expiredCertsOnCRL extension, ITU-T X.509, with a time no later than its expiry). A CRL the checker read from the certificate's distribution point shows it when it was issued at or after the time checked, or when it is current at the current time (its `nextUpdate` not passed) while the certificate is still valid then. Such a CRL is the authority's word of now, and a certificate not revoked now was not revoked before. A CRL passed along shows it only to a checker that cannot fetch it (one that fetches none, or a certificate that names no distribution point), and only when it was issued at or after the time checked. The holder chooses which CRL it passes, and one issued before the time checked may predate the revocation. When the checker can fetch and the distribution point cannot be reached, a CRL passed along shows a revocation but never its absence. So a checker that cannot fetch makes no check at the current time (it has no CRL issued then): only a time stamp, with a CRL issued after it, lets it make the check. A hold (certificateHold) shall be read in time order: a later CRL that speaks for the certificate and no longer lists it takes the hold back, and a hold taken back never counts; a hold of another date replaces it; a hold that a later CRL lists under another reason stands from its own time. CRLs issued at the same time are read in an order that fails safe, whatever their order in hand. One that does not list the certificate comes first, then one that lists a hold (the earliest hold last; of holds of one date, a CRL current at the current time last), then one that lists it under another reason. A CRL that does not list the certificate takes no hold back while a CRL issued at the same time lists it. A hold still open at the time checked stands only when the newest CRL in hand that lists it is current at the current time or was issued no earlier than the certificate's expiry (a CRL issued after the expiry speaks for the certificate only with expiredCertsOnCRL, so only such a CRL could take the hold back). Otherwise the hold may have been taken back since, and the check is not made (never failed). removeFromCRL appears only in a delta CRL, which a checker does not read (its deltaCRLIndicator is critical), and is no revocation. A seal revoked after a valid time stamp leaves the receipt valid. With no trusted time stamp, the time checked is the current time. A revocation from after the receipt's `iat` (a key compromise counted from its invalidity date when that is earlier) then gives "not checked", never "not valid". The receipt states it was sealed before that time, and only a time stamp proves it. [SEC] The receipt is then not relied on until a trusted time stamp from before the revocation is in hand (Part 6 clause 5.1, `do_not_rely`): whoever holds a revoked key writes any `iat`. A revocation at or before `iat` makes it not valid. When no CRL counts, or none may show the absence, the checker shall report the check as not made, never as passed. An issuer should keep, beside each receipt, for each certificate of its chain, a CRL issued after the time stamp and no later than the certificate's expiry (its `notAfter`), and give it with the receipt: after the certificate expires, it keeps the check made for a checker that cannot fetch that certificate's CRL. A checker that fetches then finds only CRLs issued after the expiry, which speak for the certificate only with expiredCertsOnCRL. [SEC] A CRL that counts but is no longer current (its `nextUpdate` has passed) cannot show a revocation published after it. A checker that has only such a CRL shall say so in its answer. |
| OBT-RCP-10-08 | A seal certificate is an issuer's only when it is a seal: its certificate policies extension (RFC 5280 [7] clause 4.2.1.4) holds an OID that this issuer's service under that authority names (Part 5 Table 3, `OBTSealPolicies`: one issuer's policies never pass for another issuer of the same authority), and its extended key usage, when it has one, holds none of `anyExtendedKeyUsage`, `id-kp-serverAuth`, `id-kp-clientAuth` and `id-kp-emailProtection` (clause 4.2.1.12). So a website or e-mail certificate that the same authority issued to the same company, whose key may sit on a web server, never seals. A checker shall report a chain whose seal certificate fails this as "signed by an unknown issuer" (8-02). The same holds for the certificate of a status list (9.3-03) and of an upload to the OBT host (9.5-02). Only the seal certificate is held to this: the listed authority is trusted for every certificate under it, including a sub-authority of its own. So the list operator lists an authority whose certificate policy binds its sub-authorities (Part 5 OBT-REG-6-01). [SEC] |

### 10.4 The qualified profile (not version 0)

A qualified receipt is a new profile and a new `vct`. Its header carries `x5u` and `x5t#S256` (QEAA-5.6.2-02/-03). Its
claims add `category` = `urn:etsi:esi:eaa:eu:qualified` (QEAA-5.2.2.2). Its signature is a qualified seal from a
qualified seal creation device (QEAA-5.6.2-01).

A qualified receipt's status shall say only revoked or not revoked, a revocation being permanent (EAA-4.2.11.1-06 and
-06.1 as CIR (EU) 2026/1731 adapts them). The 4-bit values of clause 9.2 are for the non-qualified receipt.

## 11 Security considerations [SEC]

| Threat | Counter |
| --- | --- |
| A fake issuer signs a receipt | Clause 10-02 and 8-02 |
| Another customer of a listed certification authority signs a receipt | Clause 10-06 |
| A lapsed issuer domain publishes keys | Clause 10-01 |
| A real receipt shown with another document | Clause 8.2 step 9 |
| A receipt of a cancelled document | Clause 9 |
| A forged or replayed status list | Signed by the issuer (9.3-03), the host cannot change it (9.5-02), short `exp` (9.3-02) |
| A forged receipt after a key leak | Revocation and the time stamp (10-07), never the status list: an unused index reads "valid" ([4] clause 13.3) |
| Guessed receipt addresses | 128 random bits, a rate limit (5.3-13, 7-05) |
| Words in a receipt that instruct an AI agent | No free text; closed lists; patterns; undefined members refused; country block values shown as data (5.1-02, 5.1-05, 5.1-08, 5.10-02, 8-04) |
| Look-alike characters in a document number | ASCII only (5.3-02) |
| A wrong decision spreads to many buyers | `suspended` reaches every checker at its next status fetch (9.3-02) |
| A second issuer makes a receipt for the same document | Both stand, each for its own statement; the type metadata says so |

## 12 Privacy considerations [PRIV]

- Tax ids are hidden by default (6.3-01), with decoys (6.3-03). A sole trader is a natural person.
- No names, addresses or line descriptions (5.4).
- Inputs and proofs appear only as salted commitments (5.5 `engine`, 5.7.1 `proof_digest`). A plain hash of a
  predictable value would let a reader confirm a guessed buyer.
- An attestation that commits to an identifier in a guessable way stays hidden with that identifier (5.7-09).
- The issuer is never asked about one receipt (8-01). A checker downloads a whole status list. An issuer that hosts its
  own list (9.5-01) sees that the list was fetched, and from where, but not which receipt was checked. A list on the
  OBT host hides even that.
- A receipt is linkable to its seller: the series in `number`, `made_by` and the country block codes are stable per
  seller. It claims no more privacy than that.
- Erasure ends the replay (7-07). A receipt and its status stay until `exp`, on the issuer's own basis for keeping what
  it signed.

## Annex A (normative): schema, type metadata and code lists

**A.1** The JSON Schema (draft 2020-12) of the claims, in their two levels (5.1-10), is
`receipt-v0/receipt-v0.schema.json`. Its patterns are ECMA-262 regular expressions (JSON Schema draft 2020-12 clause
6.4). Rules a schema cannot state are in clause 5 and the country annexes. `receipt-v0/check.mjs` is one implementation
of them, not their statement.

**A.2** The type metadata file (clause 6.4) is `receipt-v0/type-metadata.json`. `receipt-v0/type-metadata.mjs` writes
it from three sources: the schema (every member, its path and whether every receipt has it), the country annexes (the
country block members) and clause 6.3-01 (`sd`). The file's statements are in `obt_statements`. The file is never edited
by hand: a change runs the script, and the example's `vct#integrity` follows.

**A.3** The closed code lists (also in the schema):

| List | Values |
| --- | --- |
| `document.type` | 380, 381, 383, 386 (UNTDID 1001 codes of the EN 16931 list), payment_document (OBT's one word, 5.3-24) |
| `place_of_supply.rule` | ancillary_transport, cultural_activity, deemed_supplier, electronic_service, energy_via_network, event_admission_physical, event_virtual, facilitation_service, general_service, goods, goods_chain_transport, goods_distance_sale_imported, goods_distance_sale_intra_eu, goods_installed, goods_on_board, goods_transport, goods_transport_intra_eu, immovable_property, immovable_property_transfer, intermediary, listed_service_non_eu_consumer, passenger_transport, restaurant_catering, restaurant_catering_on_board, transport_hire, travel_agent_margin, use_and_enjoyment, work_on_movable_property. Each name pairs with the Directive articles its decision's `law` cites. A name such as `goods` (Art. 31 or 32), `energy_via_network` (Art. 38 or 39), `transport_hire` (Art. 56(1) or (2)) or `event_virtual` (Art. 44 or 54(1)) is made exact by that citation. `electronic_service` covers telecommunications, broadcasting and electronically supplied services (Art. 58). `facilitation_service` (Art. 46a) is for a tax point from 1 July 2028 (OBT-RCP-5.5-38). `goods_distance_sale_intra_eu` is Art. 33(a), or the sale Art. 59c keeps in the seller's State (with `below_union_threshold`); `goods_distance_sale_imported` is Art. 33(b) and (c). `deemed_supplier` is reserved: version 0 does not use it, because a platform deemed to be the supplier (Art. 14a) keeps the rule of the article that placed its sale (clause 5.5) |
| `location_evidence.presumption` | art_24a, art_24b_a, art_24b_b, art_24b_c, art_24b_d (Reg. 282/2011) |
| `location_evidence.kinds` | billing_address, ip_geolocation, bank_location, mobile_country_code, fixed_line_location, other_commercial (Reg. 282/2011 Art. 24f points (a) to (f)), decoder_or_viewing_card (Art. 24b(c)) |
| `buyer.business_proof` | vies_confirmed, vies_number_valid, other_proof, non_eu_tax_certificate, non_eu_tax_number, customer_word |
| `treatment` | taxable, exempt_no_credit, zero_rated_credit, out_of_scope |
| `liability.who` / `basis` | supplier, customer, none / art_194, art_195, art_196, art_197, art_198, art_199, art_199a, art_199b, art_395. Arts. 199a and 199b apply "Until 31 December 2030" (as amended by Directive (EU) 2026/2653, in force from 21 December 2026; before, "Until 31 December 2026", Directive 2022/890); a later tax point needs an extension in force |
| `scheme` | oss_union, oss_non_union, ioss, margin_scheme, sme, sme_cross_border |
| `basis.rate` | national_list_item (an item of the taxing State's list of reduced rates, Directive Art. 98 and Annex III as that State transposed them, cited in `law` with the Directive point it applies, OBT-RCP-5.5-36), national_provision (another provision of the taxing State's law that sets the rate, cited in `law`), official_product_code (the rate the taxing State publishes for the product's code in an official nomenclature: CN, CPA), engine_product_code (the engine's own product classification, which its maintainer maps to the State's rates), standard_default (the standard rate: no other rate was claimed), seller_stated_tier (a tier other than the standard one that the seller chose, and that nothing the engine holds places the supply in), standard_residual (the standard rate, because a reduced treatment was claimed and not established), assumed_default (a stand-in where no source gave a rate) |
| `basis.facts[].kind` | seller_establishment (where the seller is established, or has the fixed establishment that supplies: Directive Arts. 44, 45, 192a; Reg. 282/2011 Arts. 10, 11, 53), seller_registration (what the seller holds or filed with a tax authority: its VAT registration, a special scheme (OSS, IOSS), the small-enterprise scheme, a threshold it passed, an option to tax or a waiver of an exemption: Directive Arts. 137, 214, 281 to 294 and Title XII Chapter 6; Reg. 282/2011 Art. 24b), seller_qualification (the kind of supplier the law ties a treatment to: a licence, a recognition, a profession, its registered activity (NACE or its national version), its legal form: Directive Arts. 132 and 199), buyer_taxable_status (whether the buyer is a taxable person acting as such, and its VAT identification: Directive Arts. 44 and 196; Reg. 282/2011 Arts. 17 to 19), buyer_qualification (any other fact about the buyer the law ties a treatment to: its legal form, its right to deduct, that it resells, a public body, a class of beneficiary), buyer_location (where the buyer is established, has its permanent address or usually resides, or uses the supply: Reg. 282/2011 Arts. 12, 13 and 20 to 24f; Directive Art. 59a), supply_location (where the goods are, go or are installed; where the property lies; where the service, the event or the journey takes place: Directive Arts. 31 to 36 and 47 to 57; Reg. 282/2011 Arts. 13b and 31a), supply_nature (what the supply is: goods or a service, its category under the place-of-supply rules, its item of a national list, its product code, an exemption or a domestic reverse charge it falls under: Directive Arts. 14 to 30, 44 to 59a, 98, 132 to 136 and 199; Reg. 282/2011 Arts. 6a to 9a), supply_condition (a condition the law sets on that treatment, true of this sale: a share of materials, a length of hire, a role in a works contract, the use of the property, an export of the goods, the mode of attendance, a deemed supply, how a dealer acquired the goods) |
| `basis.facts[].source` | checked, evidenced, seller_stated, buyer_stated, assumed |
| `law[].reading` | a_contrario |
| `conditions` | proof_of_exit_pending, proof_of_transport_pending, recapitulative_statement_pending, buyer_acknowledgement_pending |
| `means_of_transport.kind` | land_vehicle, vessel, aircraft (Directive Art. 2(2)(a) points (i) to (iii)) |
| `vat_category` | S, Z, E, AE, K, G, O, L, M |
| `checks[].what` / `source` | buyer_vat_number, buyer_withholds, app_may_issue, buyer_acknowledged_correction, self_billing_agreement, seller_accepted_invoice / VIES, HMRC, ISSUER |
| `provenance.kind` / `tee` | stated, tee_attested / aws-nitro, intel-tdx, amd-sev-snp |
| `assurance.treatment` | correct, provisional |

**A.4** The Member States (4-02, 5.4-09), by their ISO 3166-1 alpha-2 codes: AT, BE, BG, CY, CZ, DE, DK, EE, ES, FI,
FR, GR, HR, HU, IE, IT, LT, LU, LV, MT, NL, PL, PT, RO, SE, SI, SK.
Greece is `GR`. Its VAT numbers carry `EL` (Directive Art. 215: "Nevertheless, Greece may use the prefix ‘EL’.").
Northern Ireland is `XI` for goods. The Union's VAT rules on goods apply there (the Protocol on Ireland/Northern
Ireland, Art. 8). Directive Art. 215 reads: "The prefix ‘XI’ shall be used for Northern Ireland". EN 16931's country
list has the code. For a service, Northern Ireland is part of `GB`, outside the Union. OBT-RCP-4-02 reads a seller or a
place `XI` of a service that way.
A decision of category L (the Canary Islands' general indirect tax) or M (the tax of Ceuta and Melilla) is placed
outside the Union, whatever its country code. The Directive "shall not apply" to the Canary Islands, Ceuta and Melilla
(Art. 6(1)(b), 6(2)(c) and (d)).

## Annex B (informative): example

`receipt-v0/example-claims.json`: a Portuguese seller, a German business buyer, a service reverse-charged under
Directive Art. 196, made by a connected application, the buyer's VAT number checked in VIES, the document accepted by
the Portuguese tax authority. It shows the claims after disclosure processing, with both tax ids disclosed.

The examples page follows one made-up sale, from Portugal to a business in Germany (a reverse charge). One of its steps
is the sale's receipt, sealed with its time stamp and decoded: [Examples, the Compliance Receipt](https://openbusinesstrust.eu/spec/examples#receipt).

<!-- begin example receipt: made by spec/examples-in-text.mjs; never edit by hand -->

**As a person reads it.** Try it: [the Receipt tab](https://openbusinesstrust.eu/#try-receipt) of the OBT page.

| Field | Value |
| --- | --- |
| Document | type `380`, number `FT 2027/118` |
| Issue date | 14 January 2027 |
| Supply date | 13 January 2027 |
| Net amount / VAT amount / Gross amount | €1,000.00 / €0.00 / €1,000.00 |
| Line count | 1 |
| File hash (SHA-256) | `sha256:3b1f8e5a…` |
| Seller | `PT`, tax number PT123456780, on the document |
| Buyer | `DE`, a business (`vies_number_valid`), tax number DE123456789, on the document |
| Country whose invoicing rules apply | `PT` |
| VAT decisions | all lines: €1,000.00 net, €0.00 VAT at 0%, VAT category (EN 16931) `AE` (`VATEX-EU-AE`) |
| Place of supply | `DE` (`general_service`) |
| Who owes the VAT | the customer (`art_196`) |
| Legal basis | Directive 2006/112 Art. 44; Directive 2006/112 Art. 196; `PT-CIVA` Art. 6.º n.º 6 a) (a contrario) |
| Ref (`PT-CIVA` Art. 6.º n.º 6 a)) | `pt:civa@2026-11-05/art_6/par_6/pnt_a!a-contrario` |
| What the decision rests on | `seller_establishment` (seller stated), `buyer_taxable_status` (checked), `buyer_location` (seller stated), `supply_nature` (seller stated) |
| Engine | `example-vat` 1.4.0 |
| Withholding | none (known at issue) |
| Checks: `buyer_vat_number` | `VIES`: number valid, name_address not_returned, 14 January 2027, 10:01:03 UTC |
| Checks: `app_may_issue` | `ISSUER`: valid, 14 January 2027, 10:00:10 UTC |
| Reports to tax authorities: `PT-AT` | `PT-EFATURA`, by the issuer: accepted, 14 January 2027, 10:01:58 UTC |
| Issued through | `connected_app` `app_3k9q`, may issue: yes |
| Promise | the treatment is correct, under https://issuer.example/obt/receipt-terms/v0 |
| Issuer | https://issuer.example (`VATPT-000000000`) |
| Valid from / Can be checked until | 14 January 2027, 10:02 UTC to 1 January 2038 |
| Status | place 731044 on the list at https://openbusinesstrust.eu/status/issuer-example/receipts/1 |

**As software reads it** (the claims after disclosure processing, both tax numbers disclosed; the `pt` blocks are Part 7's; from `receipt-v0/example-claims.json`).

```json fold
{
  "iss": "https://issuer.example",
  "iss_reg_id": "VATPT-000000000",
  "vct": "https://openbusinesstrust.eu/vct/receipt/v0",
  "vct#integrity": "sha256-3Cl/qTduXcNQHD79nvpCgm6dI/fdxJwJkwgr672DkTg=",
  "jti": "5QK2V8M3XJ7TFA9W4N6PB1HDQ7",
  "iat": 1799920920,
  "nbf": 1799920920,
  "exp": 2145916800,
  "status": {
    "status_list": {
      "idx": 731044,
      "uri": "https://openbusinesstrust.eu/status/issuer-example/receipts/1"
    }
  },
  "obt": {
    "rev_id": "7706000632102628220",
    "governing_state": "PT",
    "code_lists": {
      "en16931": "v17b"
    },
    "document": {
      "type": "380",
      "number": "FT 2027/118",
      "issue_date": "2027-01-14",
      "supply_date": "2027-01-13",
      "currency": "EUR",
      "net": "1000.00",
      "vat": "0.00",
      "gross": "1000.00",
      "file_sha256": "3b1f8e5a0c2d4f6a8b9c1d2e3f405162738495a6b7c8d9e0f1a2b3c4d5e6e09a",
      "gobl": {
        "uuid": "01a1f0a1-f24b-7704-9063-86aebba26247",
        "dig": {
          "alg": "sha256",
          "val": "8bb11092c4d5e6f708192a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d1148"
        }
      },
      "source": "issued_by_issuer",
      "address": "https://issuer.example/obt/r/7Qv2Kx9LmN4pR8sT1wZ3bY",
      "line_count": 1
    },
    "seller": {
      "country": "PT",
      "vat_id_on_document": true,
      "tax_id": "PT123456780"
    },
    "buyer": {
      "country": "DE",
      "is_business": true,
      "business_proof": "vies_number_valid",
      "vat_id_on_document": true,
      "tax_id": "DE123456789"
    },
    "made_by": {
      "kind": "connected_app",
      "app": "app_3k9q",
      "may_issue": true
    },
    "decisions": [
      {
        "lines": "all",
        "net": "1000.00",
        "vat": "0.00",
        "place_of_supply": {
          "country": "DE",
          "rule": "general_service"
        },
        "treatment": "taxable",
        "liability": {
          "who": "customer",
          "basis": "art_196"
        },
        "rate": "0",
        "vat_category": "AE",
        "vatex": "VATEX-EU-AE",
        "law": [
          {
            "act": "http://data.europa.eu/eli/dir/2006/112/oj",
            "article": "44"
          },
          {
            "act": "http://data.europa.eu/eli/dir/2006/112/oj",
            "article": "196"
          },
          {
            "act": "PT-CIVA",
            "article": "6.º n.º 6 a)",
            "reading": "a_contrario",
            "ref": "pt:civa@2026-11-05/art_6/par_6/pnt_a!a-contrario"
          }
        ],
        "basis": {
          "facts": [
            {
              "kind": "seller_establishment",
              "source": "seller_stated"
            },
            {
              "kind": "buyer_taxable_status",
              "source": "checked"
            },
            {
              "kind": "buyer_location",
              "source": "seller_stated"
            },
            {
              "kind": "supply_nature",
              "source": "seller_stated"
            }
          ]
        },
        "engine": {
          "id": "example-vat",
          "version": "1.4.0",
          "data": "rates:2027-01-01;rules:2027-01-01;thresholds:2026-10-01",
          "decision_id": "vd01JHB2Q9W3kT7mZp4xR2sQ",
          "inputs_commitment": "hmac-sha256:QTFjOWVkMmY0YjZhOGMwZTJkNGY2YThiMGMyZTRmNmE"
        },
        "pt": {
          "saft_exemption_code": "M40",
          "mention": "IVA - autoliquidação"
        }
      }
    ],
    "withholding": {
      "applies": false,
      "known_at": "issue"
    },
    "checks": [
      {
        "what": "buyer_vat_number",
        "source": "VIES",
        "result": {
          "number": "valid",
          "name_address": "not_returned"
        },
        "time": "2027-01-14T10:01:03Z",
        "by": "VATPT-000000000",
        "proof_digest": "blinded-sha256:W1sxZTU5YjFlNGQ3YzJhOGYwZTZkNGIyYzBhOGU2ZjQ",
        "reference": "WAPIAAAAW1kFo2x7"
      },
      {
        "what": "app_may_issue",
        "source": "ISSUER",
        "result": "valid",
        "time": "2027-01-14T10:00:10Z",
        "by": "VATPT-000000000"
      }
    ],
    "report": [
      {
        "to": "PT-AT",
        "regime": "PT-EFATURA",
        "by": "issuer",
        "result": "accepted",
        "time": "2027-01-14T10:01:58Z"
      }
    ],
    "assurance": {
      "treatment": "correct",
      "terms": "https://issuer.example/obt/receipt-terms/v0",
      "terms#integrity": "sha256-Pq9vF3kL0mN2bR7xT4cW1yZ8aE5sD6gH9jK2lQ3uV0o="
    },
    "pt": {
      "atcud": "ABCD1234-118",
      "hash_chars": "Xk3p",
      "certified_program": "0000",
      "kind": "FT"
    }
  }
}
```

<!-- end example receipt -->

## Annex C (normative): conformance statement

For each requirement id of clauses 5 to 10, an implementation states met, not met or not applicable, with a note. An
issuer states it for the receipts it makes, and a checker for the checks it makes. Part 6 holds the test that proves
each row.

## Annex D (informative): mapping to EN 16931 and EU law

| Receipt | EN 16931 | EU law |
| --- | --- | --- |
| `document.type` | BT-3 (UNTDID 1001) | - |
| `document.type` `payment_document` | none: EN 16931 has no payment document, so the receipt binds no `einvoices` | Art. 218 (an invoice by what it does, not by its name) |
| `document.self_billed` | BT-3 389 (with 380), 261 (with 381), 527 (with 383), 500 (with 386) | Arts. 224, 226(10a), 219a(2)(a)(i) |
| `document.number`, `issue_date` | BT-1, BT-2 | Directive Art. 226(1), (2) |
| `supply_date` / `supply_period` | BT-72 / BG-14 | Art. 226(7) |
| `currency`, `vat_national` | BT-5, BT-6, BT-111 | Art. 230 |
| `net`, `vat`, `gross` | BT-109, BT-110, BT-112 | Art. 226(8), (10) |
| `deliver_to_country` | BT-80 | Art. 138 |
| `einvoices` | the XML instance (CEN/TS 16931-3-2, -3-3); `specification` BT-24, `process` BT-23 | Arts. 217, 218 |
| `preceding` | BG-3 | Art. 219 |
| `deal_steps` | BT-12, BT-13, where the digest fits (Part 11 8.6-01) | - |
| a decision | one VAT breakdown (BG-23) restricted to some lines | Art. 226(8), (9), (10), (11), (11a) |
| `vat_category`, `vatex`, `rate` | BT-118, BT-121, BT-119 | Art. 226(9), (11) |
| `seller/buyer.vat_id_on_document` | BT-31, BT-48 | Art. 226(3), (4) |
| `place_of_supply` | - | Arts. 31 to 59c; Reg. 282/2011 |
| `buyer.business_proof` | - | Reg. 282/2011 Art. 18 |
| the receipt inside an e-invoice | BG-24 (BT-122, BT-124) | - |
| `report[].regime` = `EU-DRR` | - | Arts. 262, 263 (from 1 July 2030) |

A document whose decisions carry two different reasons in one zero-VAT category, or category O beside another, can be
a valid national invoice but cannot be an EN 16931 invoice (clause 5.5-10).

**ViDA (Directive (EU) 2025/516): what changes the receipt, and from when** (dates from its Art. 6):

| From | Change in the law | What the receipt does |
| --- | --- | --- |
| 1 January 2027 | The deemed supplier widens (Art. 14a(2)); a Union-scheme registration counts as the Art. 59c option; the cash-accounting mention cites Art. 66(1)(b) | `law` cites `14a(2)` (clause 5.5); clause 5.5-14; `cash_accounting` (already in v0) |
| 1 July 2028 | Reverse charge mandatory under Art. 194 for a non-established supplier and an identified customer; platform facilitation services placed under Art. 46a; the single VAT registration widens the OSS; platforms deemed suppliers of short-term accommodation and road passenger transport (Art. 28a, between 1 July 2028 and 1 January 2030 per State) | `art_194`, `facilitation_service` (already in v0; the rule word only from that day, OBT-RCP-5.5-38); a deemed-supplier code for Art. 28a: **v1** |
| 30 June 2029 | Call-off stock ends: goods dispatched after 30 June 2028 no longer enter it (Art. 17a(2)(a)), and Art. 17a ceases to apply on 30 June 2029 (Art. 17a(8)); both set by Art. 2 point (2), which applies from 1 January 2027 | OBT-RCP-5.5-39: no `17a` in `law` for a tax point after that day |
| 1 July 2030 | E-invoicing in EN 16931 the default (Arts. 217, 218); invoices within 10 days of the chargeable event (Art. 222); new Art. 226 content: "triangular transaction" (11a), the corrected invoice's number (16), the bank account; intra-EU digital reporting at issue, the buyer's within 5 days (Arts. 262 to 264); the Art. 138 exemption then depends on that reporting, as it depends on the recapitulative statement today (Art. 138(1a), in force; 5.4); deduction may need the e-invoice (Art. 168) | `einvoices` becomes the main binding; `art_197` (already in v0); `preceding` on every correcting invoice; a second `report` entry, `regime` `EU-DRR` (5.8-07, already in v0); a `conditions` code for Art. 138(1a): **v1** |
| 31 December 2030 (Directive (EU) 2026/2653, not ViDA) | Arts. 199a and 199b end | Annex A.3 note |
| 1 January 2035 (latest) | Domestic reporting derogations end | **v1** |

## Annex E (informative): what issuing receipts means for the issuer under EU law

- **A trust service.** "the issuance of electronic attestations of attributes" is a trust service when it is
  "normally provided for remuneration" (eIDAS Art. 3(16)(g)). An issuer that makes receipts within a paid service is a
  non-qualified trust service provider.
- **Its duties** (eIDAS Art. 19a(1)): policies and measures to manage the risks of the service (registration and
  onboarding, checks, management and implementation), and notifying a breach or disruption with a significant impact.
  The notification goes to the supervisory body, the affected persons and, where of public interest, the public,
  "without undue delay and in any case no later than 24 hours of having become aware".
- **Its data** (Art. 45h(1), (2)): the service's personal data kept logically separate, never combined with the
  issuer's other services' (clause 7-09).
- **Wallets** (Art. 45g(1)): EUDI Wallet users can request and obtain their receipt (clause 7-08).
- **NIS2.** The Directive applies to trust service providers "Regardless of their size" (Directive (EU) 2022/2555
  Art. 2(2)(a)(ii)). In Portugal it applies through DL 125/2025. An issuer that was out of NIS2 scope because of its
  size comes into scope when it starts to issue receipts.

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 28 November 2026 | `basis.facts` and `basis.rate` refined, with no loss of precision. The kinds follow the Directive's and Reg. 282/2011's own categories (nine: the seller's establishment, registration and qualification; the buyer's taxable status, qualification and location; the supply's location, nature and condition). Each is as fine as before or finer, so a minor stated fact no longer hides a VIES check. `evidenced` is for the law's own evidence and presumptions (Reg. 282/2011 Arts. 24a to 24f), which never make a receipt provisional. `presumed` became `assumed` (an engine's default). The rate words split an official product code from an engine's own, and the standard rate with no other claimed (`standard_default`) from a tier the seller chose. A list item or a national provision is cited in `law` (5.5-19, OBT-PT-3-11). No receipt was signed before this change. From the first signed receipt these words are frozen: a later change only adds a value, and checkers keep reading the old one |
| v0 working draft | 28 November 2026 | Each decision carries `basis`, what it rested on: `rate`, where the rate's tier came from (6 words), and `facts`, each kind of fact with its source (8 kinds; checked, seller_stated, buyer_stated, presumed), values never shown. OBT-RCP-5.5-19 to -22: a rate basis exactly for S, L and M; each kind of the engine inputs once, the weakest source; `checked` only with a backing check (v0: the buyer's VIES check); a presumed fact or a stand-in rate makes the promise provisional (5.9 says so too). Annex A.3 lists the words and what each kind covers |
| v0 working draft | 28 November 2026 | Clause 4.4, the countries of a receipt: the EU layer, the governing State, the place-of-supply State and the parties' countries, each with its source (4-02 to 4-04). In version 0 the governing State is the seller's, and the Art. 219a cases v0 covers are named. `place_of_supply.region` comes from the place-of-supply State's annex, not the governing State's (a wording error: the Portuguese annex and the check already keyed it on the place). OBT-RCP-5.5-18: an entry that charges another State's VAT (OSS) names that State's rate article too, when that State has an annex. The check applies an annex's place and article-form rules whatever State governs. Three new cases: a German-governed receipt placed in the Azores with no region, an OSS sale into Portugal with no Portuguese article, and one with the article in the wrong form |
| v0 working draft | 28 November 2026 | Annex A.2 written: `receipt-v0/type-metadata.json` (137 claims, the statements of 6.4 and 5.9), generated by `type-metadata.mjs`. The example's `vct#integrity` is now that file's (it was a stand-in). The Portugal block members moved into the annex data (`block_members`), which the check and the type metadata both read |
| v0 working draft | 28 November 2026 | OBT-RCP-5.5-17: the governing State's own article, required in the `law` member's text since the first draft, gets its own id. The check enforces it: a decision with only EU articles is refused. Its written form is the annex's (Portugal: OBT-PT-3-10). The national reference follows strict rules. |
| v0 working draft | 28 November 2026 | CIR (EU) 2026/1731 read: SD-JWT VC is a wallet format (7-08 closed, no second form), `status` carries `status_list` only (9.1), and Token Status List draft 20 is the cited version. `law[].consolidation` is by CELEX number (a dated ELI redirects for any date) |
| v0 working draft | 28 November 2026 | After the EU VAT law, ViDA, eIDAS, ETSI and IETF checks: `_sd_alg` out of the processed claims; `iss_reg_id` conditional (EAA-5.2.4.1-11); header `iat` (JAdES-B-B); both draft generations (6.2); type metadata members and `obt_schema`; wallet path and data separation (7-08, 7-09); `zero_unclassified` dropped; liability bases 195, 197, 198, 199b; six place rules and `facilitation_service`; `ioss`, `margin_scheme`, `sme`, `sme_cross_border`; `chargeable_date`, `cash_accounting`, `simplified`; `reading` = `a_contrario`; `presumption`; the promise's limits (5.9-01 to -03); not an invoice (4-01); Annex D ViDA timeline; Annex E |
| v0 working draft | 28 November 2026 | First normative text, from an earlier outline of the receipt and the EN 16931 and Peppol BIS 3.0 check of 28 November 2026. Changes against that outline: `vat_eur` → `vat_national`; `checks[].source` named for the issuer, `ISSUER`; 384 dropped from v0; per-decision `vat`; `document.line_count`, `deliver_to_country`, `einvoice_sha256`; `code_lists`; `seller/buyer.vat_id_on_document`; canonical rates and zero; the category rules of 5.5-05 to 5.5-13 |
| v0 working draft | 29 November 2026 | Changes from a second checker written from this text alone. OBT-RCP-4-05: the rules that do not apply when the governing State has no annex. 5.6 says when `withholding` may be present; 5.5-20's "checked" sentence binds the issuer. 5.5-12 lists VATEX-EU-144, -153 and -159, which the code list and the schema hold. 5.1-06 names the code lists as data; 5.2-06 the length per alphabet. 4-03 agrees with 5.5-07 (a mention alone where the EU list has no code); 5.10-02 names the annex's block rules. Annex A.1 names the regular-expression dialect and no longer points to code for the rules. 4-02 says how a checker finds the case it does not cover without a list of Member States. 5.2-06 says a checker cannot tell the two alphabets apart, 4-05 and 5.10-01 agree on a block of a State with no annex, and 4-03 names the code table it reads. The schema: `withholding` with `applies` false holds no `base` or `by` either (5.6 "Absent otherwise"), an EU act is cited by its `/oj` ELI only (5.5), and its description no longer names a rule clause 5 does not hold. Later: OBT-RCP-5.5-37, a `law` entry may carry `ref`, a legal reference from Part 10, checked by Part 10's clause 7 (Part 10 is its own part, optional at first). The schema's `law` entry takes it, and receipt version 0 stays version 0. |
| v0 working draft | 29 November 2026 | Every requirement of the member tables of clauses 5.5, 5.6, 5.7.1, 5.8 and 5.9 gets its own id (OBT-RCP-5.5-23 to -35, 5.6-01 to -04, 5.7-11 to -18, 5.8-01 to -04, 5.9-04 and -05), after the ids those clauses had. A checker can then name the rule behind every refusal. No requirement's words changed. Then the small points of that test, each worded as the reference check and the issuer do it. 5.5-01: lines share an entry when the engine decided them alike, `decision_id` aside, and the rule binds the issuer. 5.5-06: less than 1.00, rounded half away from zero, allowances negative. 5.5-10: one reason (the same `vatex` and `mention`). 5.3-15: `chargeable_date` absent when it is the supply date. 5.4-03: what each `business_proof` word means. Then OBT-RCP-5.5-36: a rate from a national list also cites the Directive point that lets the State reduce it, `Annex III(n)` or Art. 104(4), 105a or 105b (the national reduced-rate lists matter at EU scale). |
| v0 working draft | 29 November 2026 | The test vectors as data: the claim vectors (`receipt-v0/vectors.json`, each broken copy with the rule that refuses it) and the signed-receipt vectors (`packages/obt-checker/fixtures/vectors.json`, each with the inputs of clause 8.2 and its verdict). A guard checks that every rule the receipt code names is a rule of this text (the rules lived in one company's code). |
| v0 working draft | 29 November 2026 | Clause 10-07: a checker checks the chain's revocation at the time it validates the chain, by the issuing authority's CRL (given or read at the certificate's distribution point); a seal revoked at or before that time, or with a key compromise known from before it, is not valid; no CRL that counts is "not checked". 8-01 lets the checker read that CRL; step 4 of clause 8.2 names it (clauses 9.7 and 11 relied on revocation, which no checker read). |
| v0 working draft | 29 November 2026 | Clause 10-06: an issuer-list entry names the `organizationIdentifier` of each issuer it vouches for. A seal under a listed authority with another identifier reads as an unknown issuer (else a public certification authority on the list would vouch for all its customers). 10-02 refers to it; clause 11 gains the threat. |
| v0 working draft | 30 November 2026 | Clause 8.2 points to Part 6 (checking and tests), now written: the outcomes and codes of each step, the vectors, conformance. |
| v0 working draft | 30 November 2026 | The receipt's members: `report` is a list, and each entry names its `regime` (5.8-05 to 5.8-08; `EU-DRR` only for a document issued from 1 July 2030). `einvoice_sha256` is replaced by `einvoices`, each with its `syntax`, `specification` (BT-24) and `process` (BT-23) (5.3-18). Each e-invoice's hash is over the business document alone in Exclusive XML Canonicalization (5.3-19, [17], [18]). A file with an XML inside binds both (5.3-20), and a signed file is bound as signed (5.3-21). `alg` is fixed per type (6.1-05). The address serves the receipt without disclosures (7-05). Archive time stamps (7-10, 10-04). Clause 8.2 steps 4 and 9 follow. |
| v0 working draft | 2 December 2026 | The executive summary and clause 12 say what a status list fetch shows: the issuer is never asked about the receipt being checked, and an issuer that hosts its own list (9.5-01) sees the fetch but not the receipt (was "the issuer never learns who checks"). The executive summary names every list a check reads over the network (the status list, the authority's revocation list, the type metadata once; was "offline. Only the status list needs the network"). OBT-RCP-10-02 says what the issuer list is in version 0 (`issuers.json` on the OBT host, its members), and that Part 5 gives it the form of ETSI TS 119 602. |
| v0 working draft | 2 December 2026 | Three things of the VAT Directive that had no word here, each closed with no new list value and no new member. OBT-RCP-5.5-38: `facilitation_service` only for a tax point from 1 July 2028, the day Art. 46a applies (Directive (EU) 2025/516 Art. 3 point (2), Art. 6(3)), read from the receipt's own dates, with `46a` in `law`; before that day the rule of the law then in force. Clause 1: a document with a line that is not a supply (a multi-purpose voucher sold beside goods, Art. 30b(2); a single-purpose voucher's redemption, Art. 30b(1)) gets no version 0 receipt. Clause 4.3: a movement that is not a supply (call-off stock, Art. 17a(1)) has no invoice and no receipt. Clause 5.4: a transfer of own goods (Art. 17) is not in version 0. Clause 5.5: what `law` cites for a call-off supply (`17a(3)`), a single-purpose voucher (`30b(1)`) and a multi-purpose voucher (`30b(2)`, `73a`). The check now holds `document.chargeable_date` to OBT-RCP-5.1-07 too (a real calendar date), as the rule's words always said: 5.5-38 reads that date. |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 2 December 2026 | OBT-RCP-4-02 also refuses every decision whose `scheme` is `sme_cross_border`. The cross-border exemption for small enterprises (Art. 284(2)) is for a supply in a Member State other than the seller's. Art. 219a(2) has no derogation for it, so the invoicing rules of the State of supply govern the document (Art. 219a(1)). The test of 4-02 read the category (S, L or M), and this decision is category E, so the check let it pass. 5.5-16 and 5.5-25 keep the value and say that it is not in version 0. Two broken copies, one per direction (a Portuguese seller in Spain, a German seller in Portugal). A tighter check, with no change to a member or a list. |
| v0 working draft | 3 December 2026 | OBT-RCP-5.5-39: a decision that cites Art. 17a (call-off stock) is refused for a tax point after 30 June 2029, the day Art. 17a(8) ends it (Directive (EU) 2025/516 Art. 2 point (2)). Annex D gives the date, and clause 4.3 says so where it speaks of call-off stock. A valid call-off receipt and its copy of 1 July 2029 join the cases and the vectors. |
| v0 working draft | 3 December 2026 | OBT-RCP-5.1-09: the claims, the disclosures, the JOSE headers and the KB-JWT are I-JSON (RFC 7493), in UTF-8 with no byte order mark. A checker refuses a member name that appears twice in one object, at the step that reads it (Part 1, the Business Key, takes clause 5.1). The OBT checker refuses it, with three signed vectors: a payload with two issuer numbers, a header with two `x5c`, a status list token with two lists. In each the last value is the right one, so a checker that reads the last of two finds a valid receipt. |
| v0 working draft | 3 December 2026 | Clause 5.5: the platform deemed to be the supplier (Directive Art. 14a). Art. 14a says who supplies, never where, so the platform's sale keeps the rule of the article that placed it. The table cites `14a(1)` or `14a(2)` beside the place article; for the underlying seller's supply to the platform, beside `31` (Art. 36b gives the transport to the platform's sale), with `136a` for the exempt supply under Art. 14a(2). Annex A.3 says which articles `goods_distance_sale_intra_eu` and `goods_distance_sale_imported` stand for, and that `deemed_supplier` is reserved (not used by version 0). The table of later changes says a 2027 platform sale is covered by `law` citing `14a(2)`. |
| v0 working draft | 3 December 2026 | Editorial: 5.5-33 and two History rows read more plainly. The version line gives the date of the last change. |
| v0 working draft | 3 December 2026 | Clause 8.2 step 9 says how a GOBL envelope binds: its header's `uuid` and `dig` are the receipt's, and its body's digest by GOBL's rule is that `dig`. A checker that cannot compute the digest says "not confirmed". [i.3] now names GOBL itself (it named a note that is not published). The History is in date order. |
| v0 working draft | 3 December 2026 | 10-07: a checker that can fetch also reads each certificate's CRL distribution point, so an older CRL a holder passes cannot hide a newer one (the CRLs passed along count alone when the point cannot be reached). 9.3-04 (new): the status list's signer is checked for revocation at the current time; a list signed by a revoked certificate gives no status. Clause 8.2 step 8 names it. |
| v0 working draft | 3 December 2026 | 9.3-03: a list whose certificate does not name the receipt's issuer, or whose chain does not reach the OBT issuer list, is refused when the receipt's chain reaches it. The same key alone is no longer enough: a stolen seal key could otherwise carry its own certificate, or one under another listed identity. 9.5-02: the OBT host takes only a signer on the issuer list whose certificate is not revoked, and an upload whose revocation it cannot read waits. 9.5-03 (new): a revoked key leaves its folder's registry. 10-07: a revocation that any CRL that counts lists stands even when a newer CRL dropped it, and a hold stands only while the newest CRL lists it. |
| v0 working draft | 3 December 2026 | 9.5-02: the host also checks that the certificate names the folder's issuer. The new rule is 9.5-03. 10-07: a CRL that is no longer current is a limit the answer names. 8.2: a step that could not be made has not passed, the time stamp and the document aside. 5.2-03: a type metadata file never changes once a receipt is issued under it. 9.6-02 and 9.6-03 are open until checkers accept the standby key, and an expired list is read as not read. A CRL with an issuing distribution point counts only for its scope (RFC 5280 6.3.3). |
| v0 working draft | 3 December 2026 | 9.3-03 states the issuer check of a status list: the pin (10-06 defines it), the same `organizationIdentifier` whatever the key, and the receipt's `iss` among the origins the list's certificate binds, if it binds any. A renewed seal that adds or leaves out an origin counts; one bound to other origins only does not. 9.3-02: an expired list is not read, judged before its certificate, so a stopped issuer's last list is never a failed step (it said "refuse"). 10-07: a hold is read in time order (a hold taken back before the certificate expired stays taken back when a later CRL drops the entry), and the invalidity date counts for a key compromise only. 5.3-13 names 7-02 and 7-05 (it named a clause 7.3 that does not exist). |
| v0 working draft | 3 December 2026 | OBT-RCP-10-07: a CRL issued after a certificate expired may have dropped its entry, so its silence speaks for the certificate only with expiredCertsOnCRL. With no CRL that speaks for the certificate, the check is not made. A hold that only CRLs issued before the time checked list is not settled (not checked, never not valid), and a hold taken back never counts. removeFromCRL appears only in a delta CRL, which is not read. An issuer should keep a CRL from after the time stamp beside each receipt. |
| v0 working draft | 3 December 2026 | OBT-RCP-10-06: one authority may be in several entries of the issuer list, each naming its own issuers. A chain is the issuer's when any entry of its authority names the issuer (a checker took the first entry only). |
| v0 working draft | 3 December 2026 | OBT-RCP-9.3-03: an issuer that moves to another origin keeps its earlier origins in the certificates of the seals that sign its lists while receipts naming them may be relied on (else a checker refuses their lists). |
| v0 working draft | 3 December 2026 | 5.7-11 and 5.7-04: the reserved check is `agent_permit` (was `agent_mandate`), after Part 2's agent model. In that model a business's mandate is private, and an agent outside its software shows an Agent Permit. |
| v0 working draft | 3 December 2026 | OBT-RCP-10-07: any CRL that counts may show a revocation. Only a CRL issued at or after the time checked, or one current now while the certificate is still valid, read from its distribution point (or passed along to a checker that cannot fetch), may show the absence of a revocation. A hold still open stands only when its newest listing is current now or issued after the expiry. The issuer keeps the last CRL before the expiry or the first after it. OBT-RCP-10-04: an expired certificate with no trusted time stamp is not checked, never failed. |
| v0 working draft | 4 December 2026 | OBT-RCP-10-07 has one reading of which CRL shows that a certificate was not revoked at the time checked. A CRL read from its distribution point shows this when issued at or after that time, or when current now while the certificate is still valid. A CRL passed along shows this only to a checker that cannot fetch it, and only when issued at or after that time. The earlier text let a CRL passed along show this by being current, and also said that an older CRL cannot speak for the time after it. So a checker that cannot fetch makes no check at the current time. With no trusted time stamp, a revocation from after the receipt's `iat` gives "not checked", and one at or before it "not valid", a key compromise counting from its invalidity date (any revocation by the current time gave "not valid"). The issuer keeps a CRL issued after the time stamp and before the expiry. The words "or the first issued after it" are gone (without expiredCertsOnCRL such a CRL does not speak for the certificate). |
| v0 working draft | 4 December 2026 | Two sentences of the introduction and of NOTE on the status values say "has to" in place of "must", which the present document keeps for citations. |
| v0 working draft | 5 December 2026 | Foreword: the list of parts names Part 12, Track Record. |
| v0 working draft | 5 December 2026 | 9.3-02: a status list's `exp` is after its `iat`. |
| v0 working draft | 7 December 2026 | 8.3 (new) holds the two rules a Business Key and an Agent Permit share when they are shown. The first is the KB-JWT's header (`typ` kb+jwt, `alg` ES256, no `crit`; not closed), moved here from Part 6 with no change. The second is what a presentation "as sent" is (no white space before or after it, RFC 9110 [19] clause 5.5), over which `sd_hash` and Part 4's digest of a key are made. |
| v0 working draft | 7 December 2026 | Erratum: the header of each object an issuer seals is closed. A receipt (6.1-02), a Business Key and an issuer's permit hold exactly `typ`, `alg`, `x5c` and `iat`; an issuer's status list exactly `alg`, `typ` and `x5c` (9.3-01; 9.3-03 no longer says "as a receipt has"). A checker and the host (9.5-02) refuse another member, and a list's header form is read before its `exp` (9.3-02). No maker wrote another member: no object that was issued changes its answer. New vectors: a receipt and a key with a `kid`; a list with `iat`, `crit`, `x5u`, and with a `kid` past its `exp`; a key list with a `kid`. |
| v0 working draft | 7 December 2026 | Annex B: the example receipt as a card and as JSON. `spec/examples-in-text.mjs` makes it from the example files, so it never drifts from them. |
| v0 working draft | 7 December 2026 | The type metadata (6.4, Annex A.2) labels five members by their place, not by their name alone (a wallet showed "Document kind" and "Withholding basis" for them). The labels: `made_by.kind` "How it was issued", `decisions[].liability.basis` "Directive article", `decisions[].basis` "What the decision rests on", `decisions[].basis.rate` "How the rate was found", `decisions[].basis.facts[].kind` "Kind of fact". The `vct#integrity` of the type metadata moves; the example and the vectors carry the new one. |
| v0 working draft | 7 December 2026 | Reference [i.7] states Art. 22(6) of the AML Regulation for what it says, and the earlier gloss "an attestation is not an identification" is not in it. The article names the two means of verifying a customer's identity: an identity document, or electronic identification at level substantial or high with qualified trust services. |
| v0 working draft | 7 December 2026 | 5.4-03 and 5.9-06, new: `vies_number_valid` (VIES found the number valid and gave no name and address) is not the proof of Reg. 282/2011 Art. 18(1)(a), which asks the name and address too. A receipt with that value states the proof the issuer relied on, not that the supplier may regard the buyer as a taxable person under that article. |
| v0 working draft | 7 December 2026 | 5.4, category K: the exemption of an intra-Community supply of goods already rests on the supplier's recapitulative statement (Directive Art. 138(1a), in force), which a receipt does not check. Annex D said the exemption would depend on a filing only from 1 July 2030. A `conditions` value for it is open. |
| v0 working draft | 7 December 2026 | Words that promised more than a receipt gives: the OBT host is run by the editors until the neutral home (it said "the neutral server"). `valid` is the issuer's decision and does not bind a tax authority. The receipt page states the promise as the issuer's, for the facts the receipt states, and a report's acceptance as the issuer reports it. |
| v0 working draft | 7 December 2026 | 5.3-19: an envelope that holds more than one business document is not an e-invoice of a receipt; a checker does not read it (step 9), whichever document the receipt names. |
| v0 working draft | 7 December 2026 | 10-07 [SEC]: with no trusted time stamp, a receipt whose seal was revoked from a time after its `iat` is not relied on until a time stamp from before the revocation is in hand (Part 6 5.1 `do_not_rely`). |
| v0 working draft | 7 December 2026 | 10-04 [SEC]: a receipt whose seal has expired, with no trusted time stamp in hand, is not relied on until one is (Part 6 5.1 `do_not_rely`), never called not valid. |
| v0 working draft | 7 December 2026 | 10-02: Part 5 gives the issuer list its form (a signed list of trusted entities of ETSI TS 119 602 that keeps its history) and makes `issuers.json` from it. [i.4] names it. |
| v0 working draft | 7 December 2026 | 5.3-22 (new): `document.deal_steps`, the deal steps the document is issued under as the seller names them (1 to 32 step digests, none twice), each agreement it bills and, for an invoice of units used, each statement. A step digest in BT-12 or BT-13 of a bound e-invoice is in the list. The member is sealed, not checked against the deal, and not selectively disclosable. Annex A.1 and the type metadata carry it (the example's `vct#integrity` moves), and Annex D maps it to BT-12 and BT-13. Four broken copies and one valid variant in the claim vectors. |
| v0 working draft | 7 December 2026 | 5.5-28 and 5.4: a decision whose `law` cites Directive Art. 138(1) carries the new `conditions` value `recapitulative_statement_pending` (Art. 138(1a), in force since 1 January 2020, Directive (EU) 2018/1910). No other decision carries it. The receipt check enforces both, the issuer writes it from the same function, and two broken copies test it. 9.2 and the type metadata: `valid` no longer reads "rely on it" alone. It is the issuer's statement, it does not bind a tax authority, and for a seller that left the issuer it holds as of that day. The type's display description says it does not bind a tax authority. |
| v0 working draft | 8 December 2026 | 7-11 (new): a checker checks the last time stamp's chain for revocation at the current time, by 10-07's CRLs (a CRL passed along, current now, shows the absence to a checker that cannot fetch). A revocation keeps the stamp only for RFC 3161 clause 4's reasons (0, 3, 4, 5) and a stamp from before the revocation time. Any other revocation, none with a reason code, a standing hold, or no CRL that shows the chain is not revoked now leaves the stamp not relied on (Part 6 `stamp_revoked`, `stamp_not_checked`), never the receipt broken. The check is made only when the stamp can make the answer valid, and no address of the authority is asked for a receipt that reaches no listed issuer without it. A list that names the unit and its issuer reads the issuer's CRL for the unit. A holder passes the stamp chain's CRLs. Closes Part 8 T19. |
| v0 working draft | 8 December 2026 | The status value 0x0D `corrected` (9.2): a credit or debit note corrects the document. The issuer that sealed both sets it (5.3-14 gives the address), and sets it back to valid when every correcting note is cancelled (9.7). Value 0's words add "not corrected". |
| v0 working draft | 8 December 2026 | 5.3-14: only a credit or debit note sets the receipt it names to corrected, never one that is invalid or replaced (a new invoice that names a cancelled one leaves it invalid). |
| v0 working draft | 8 December 2026 | 5.3-14 and 9.7: a withdrawn receipt stays withdrawn when a note corrects its document, and a suspended one becomes corrected when its review ends well. A corrected receipt under review returns to corrected, never valid. A corrected receipt is replaced as a valid one is. |
| v0 working draft | 8 December 2026 | 5.1-09: the two code point rules of RFC 7493 clause 2.1 (no lone surrogate, no noncharacter, as it is or as an escape): an issuer seals no such text, and a checker refuses one where it reads it. |
| v0 working draft | 8 December 2026 | Under 10-08 (new), a seal certificate counts only when it is a seal: a certificate policy its authority's service names (Part 5 `OBTSealPolicies`), and no extended key usage for a website, a client or e-mail. The same holds for a status list's certificate (9.3-03) and an upload to the OBT host (9.5-02). A website certificate of the same company under the same authority sealed before. |
| v0 working draft | 8 December 2026 | 9.6-04 (new): an issuer gives a seller its records within one month after the seller leaves it, and before it stops. The records are each receipt with every disclosure and salt, its time stamps, what a replay needs (7-07) and the evidence of its checks, readable without the issuer. 9.7's row for a seller that leaves names it. |
| v0 working draft | 8 December 2026 | 5.9-04: a fact a party stated is that party's word, which the issuer did not check; `correct` is right for that word, and a checker says so (Part 6 5.1-06). |
| v0 working draft | 8 December 2026 | 10-08: the policy is that of this issuer's service under that authority, never another issuer's; `anyExtendedKeyUsage` never seals. 9.3-01: a fetched status list is read as served, with nothing before or after the token. |
| v0 working draft | 8 December 2026 | 7-05: the answer's body at a receipt's address is the receipt with nothing before or after it; a checker reads a fetched receipt as served. |
| v0 working draft | 8 December 2026 | 10-02: the version 0 list names each issuer's seal policies (`seal_policies`). 10-08: only the seal certificate is held to the rule; the listed authority is trusted for its sub-authorities too. |
| v0 working draft | 8 December 2026 | 8-01: the CRLs of the time stamp's chain (7-11) also need the network. |
| v0 working draft | 8 December 2026 | 9.3-02: a list's `ttl` is at most its life (`exp` minus `iat`), else refused; a receiver relies on a list for at most `ttl` seconds after it read it, and never at or after its `exp`. |
| v0 working draft | 8 December 2026 | 9.3-02: the reading order is the header's form, then the token's times by these rules (a list that breaks one is refused even when expired), then the expiry, all before the certificate. 9.5-02: the OBT host refuses an upload whose times break 9.3-02, as a checker would never read it. |
| v0 working draft | 8 December 2026 | 9.3-01: a list's `iat` and `exp` are whole numbers from 0 to 253402300799 and its `ttl` a positive whole number; a list with another time is refused, before its expiry is read. |
| v0 working draft | 8 December 2026 | 9.3-02: a list dated more than 300 seconds after the check is not read (`list_not_yet`), whatever it shows, as an expired list; it is read after the times' rules and the expiry, before the certificate. |
| v0 working draft | 11 December 2026 | 5.1-10 (new), 5.10-01 (a country block is a member of `obt`, not of the top level), Annex A.1 and B: the receipt's claims are in two levels (Part 0 clause 9.1). The registered, SD-JWT VC and ETSI TS 119 472-1 claims are at the top level. The receipt's own members and a country's block are in `obt`, with a hidden member's digest one level down or deeper. The receipt's schema, its type metadata (`vct#integrity` pins the new file), its example and its claim vectors are in that form. No version number changes. |
| v0 working draft | 12 December 2026 | 8.2 step 5: a checker holds 6.3-01 itself, and refuses a digest or a disclosure at a place 6.3-01 does not name, or a party's `tax_id` in clear. The claim rules run after the disclosures are placed and cannot see this: one sealed receipt could carry two disclosures of one amount and show either. 6.3-05 (new): the issuer makes exactly one disclosure for each hidden member. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind, one of design, waits, build or country (Part 0). |
| v0 working draft | 13 December 2026 | 8.2 step 9: a GOBL body that nests deeper than 64 objects and arrays is not confirmed (the depth of Part 0 clause 9.1). |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | 8.2 step 5 names the depth of Part 0 clause 9.1; step 6: the type metadata is cached by its `vct#integrity`; 5.5-28: `conditions` holds one or two of its three values, each once (as the schema says); a paragraph of clause 5.5 that the plain-words pass left twice is there once. |
| v0 working draft | 13 December 2026 | Annex A.1: `iss` is the issuer's HTTPS origin, with no path, as 5.2-01 says (the schema also took an address with a path). A broken copy holds it. |
| v0 working draft | 13 December 2026 | 5.1-11 (new): `iat`, `nbf` and `exp` are before 10000-01-01, as for a key (Part 1 OBT-KEY-5.1-04) and a permit (Part 2 OBT-PMT-5.1-03). Annex A.1 holds it (at most 253402300799; it was 9007199254740991). Four broken copies hold it, one of them refused by this rule alone, and a valid receipt of the last second holds the value. |
| v0 working draft | 13 December 2026 | Annex A.2: the type metadata says what OBT-RCP-10-04 and Part 7-PT OBT-PT-1-02 say that it says. In its words, a generic checker that validates the chain at the current time refuses a receipt once its seal certificate has expired, and after `exp` the invoice alone counts. Its words on the promise follow 5.9-04: a fact that a party stated is that party's word. They name each cause of `provisional` (5.9-04, 5.5-22, 5.9-01): a rate or a rule that the engine marks as provisional, a presumed fact or rate, the customer's word. A presumption of the law itself is not one. The example's `rev_id` has 19 digits (5.2-07). With the schema's `iss` and dates the file is new: `vct#integrity` is `sha256-ohy3GrlSfDHOYM3Jy2yT7iBuX6DrBFIUUAm/RGS3AMA=`. The example, the claim vectors and every fixture that holds a receipt are made again. No version number changes. |
| v0 working draft | 13 December 2026 | 5.4-04: AE does not require a business buyer where the customer is liable under Directive Art. 194, 195, 197, 198 or 395. Their words name a customer who need not be a taxable person; Arts. 196, 199, 199a and 199b name a taxable person. The buyer's VAT number is required for K and for a liability under Art. 195, 196 or 197 (each names a customer identified for VAT; it was K and Art. 196 only). A valid variant holds it: a Portuguese seller's admission to an event in Spain, for a Spanish legal person not acting as a business, which Spain makes liable (LIVA Art. 84.Uno.3.º b)). |
| v0 working draft | 13 December 2026 | 5.1-12 (new): a rule reads a member only in its form, as Part 1 OBT-KEY-5.1-05 does for a key, and the clause says when a member is out of its form. The receipt check holds it (before, its rules also ran on claims that the schema refused). No first failure of a claim vector moves. Eleven vectors lose a later failure, and three that the schema refuses keep a failure of a rule, each by a second fault of its own. |
| v0 working draft | 13 December 2026 | 5.4-04: a document with category AE for a buyer whose VAT number the issuer checked states the buyer's VAT identifier, whatever the liability basis. Art. 226(4) asks for the number under which the customer received the supply it is liable for. A liable customer with no VAT number stays free. A broken copy holds it. |
| v0 working draft | 14 December 2026 | 5.1-07: a time is held to the calendar and the clock, and the day of a consolidation to the calendar, as a date is. Before, the form of a time took any digits (`2027-13-45T99:99:99Z`). A leap second is not taken (5.1-04, 5.1-07). 5.1-12: a member that 5.1-07 refuses is out of its form, as one that the schema refuses. The schema does not change. |
| v0 working draft | 14 December 2026 | 5.3-15: `chargeable_date` is the day VAT became chargeable for the supplier (EN 16931 BT-7), and a credit or debit note states none (its VAT corrects the document it names). The sentence that a buyer's agent books in the period of `chargeable_date` is gone. A buyer deducts in the period its own law gives (Portugal: when it receives the invoice, CIVA Art. 22.º n.º 2): a correction of the tax-point reading (Part 7 OBT-PT-1-05). |
| v0 working draft | 15 December 2026 | 7-11: a checker that cannot fetch relies on the stamp when the holder passed a current CRL of each certificate of the stamp's chain (the words of 13 December lost the "when"). Editorial: 5.1-10 and 5.3-15 say "shall", as Part 1 OBT-KEY-5.1-06; 5.1-12 has no "must"; 5.10-01 names its three places. No other rule changed |
| v0 working draft | 15 December 2026 | 4-05: Spain has an annex too, so a receipt Spain governs is held to its rules (it said any State but Portugal). |
| v0 working draft | 17 December 2026 | 5.4-04: a buyer number that VIES confirmed with its name and address (`vies_confirmed`) brings in the buyer's VAT identifier, as `vies_number_valid` does. Under Art. 196 only, a buyer that has only applied for its number (`other_proof`, Reg. 282/2011 Art. 18(1)(b), a rule on the place of supply of services) has none to state. So the rule does not ask for it then (Arts. 195 and 197, and K, still do). Art. 196's identified customer rests on Art. 214(1)(d) (it said each of the three names an identified customer). Arts. 199 and 199a stay out of the bases that name an identified customer (Art. 214(1)(a) identifies only a taxable person whose supplies give a right to deduct). `art_199b` joins the bases whose customer need not be a taxable person (Art. 199b(1): "designate the recipient"; it said Art. 199b names a taxable person). 5.3-15: a checker refuses a credit or debit note that states `chargeable_date`, unless it equals the supply date (an equal date reads as no change). 4-04: an annex's rules on who is liable for the tax in its State hold on every receipt, as its place-of-supply rules do. |
| v0 working draft | 17 December 2026 | 9.6, the OBT standby key, built: 9.6-01 says what the standby certificate is (an X.509 certificate of the standby key that the issuer list names, signed by the issuer's seal key, no certification authority, one for each seal certificate (a new one for a seal renewed with the same key, also with another subject), uploaded before the first list that seal signs, and within 30 days for a standby key that the issuer has not authorised yet) and opens a waits point for the key purpose of Token Status List clause 10, which has no number yet; 9.6-02 makes the checker state the time of the stop with the status (`as_of_last_list`: the stop that the status list's chain reaches), for a list that the standby key signed and for the issuer's own list of before the stop; 9.6-03 says when a checker reads a list that the standby key signed (the service `stopped` now, with the status just before it `granted`; the standby certificate signed by the issuer's seal; the issuer's chain checked against the anchor of the stop at the time of the stop, its revocation not read; the list dated at or after the stop); 9.6-05 (new) says what the host signs, at which stop, and never for a permit (an address under `permits/`) nor for a last list that a checker would not read (the check against a receipt's `iss` is the checker's alone); 9.6-06 (new) reads no list that the issuer signed after its stop, or whose seal certificate begins after it; 9.6-07 (new) a standby key that is lost; 9.6-08 (new) where and how an issuer uploads its standby certificate (any JSON text, kept in one form), what the OBT host checks before it keeps one, and that only one that holds another standby key or ends later replaces it, unless the one kept cannot be read. 9.3-03 points to 9.6-03. The open points of 9.6-02 and 9.6-03 are closed; two design points (9.6-05, 9.6-07) and one waits point (9.6-01) are opened |
| v0 working draft | 17 December 2026 | 9.3-03: a checker shall check the status list's chain at the current time, against the authorities that the issuer list states `granted` then, whatever the time of the receipt's own chain, so the lists that an issuer signs after a move to another certification authority are read for a receipt sealed under the one before. 7-11: an address of the time-stamping authority may also be asked when the receipt's chain at the stamp's time reaches an issuer that the issuer list in hand states stopped, or listed now (after a move, a change of seal policies or a new grant): the receipt's issuer is then a listed one. 9.3-04: a status list whose seal certificate began before a withdrawal of the service that vouches for it gives no status, as a revoked signer's list (Part 5 OBT-REG-6-04). 10-04: a checker does not rely on a receipt whose seal certificate began before a withdrawal of the service that vouches for it, with a time stamp or with none, also after a stop or a new grant (Part 5 OBT-REG-6-04, `issuer_withdrawn`); a receipt whose seal has expired, with no trusted time stamp, whose chain holds at its `iat` but reaches no authority of now, is "signed by an unknown issuer", never a broken chain; the rule reads the seal certificate, not the time stamp. 9.6-01: after a withdrawal, no seal certificate again, under any authority, for a key that a seal certificate of the withdrawn service held; a lost seal key: each seal certificate that holds it revoked at once, under every authority (keyCompromise), and named to the list operator. 9.5-03: such a key leaves the registry and is not registered again; the issuer's other keys stay (9.5-02 points to it). 9.5-02 [SEC]: the OBT host refuses an upload whose seal certificate began before a withdrawal of a service of its issuer, of a kind whose lists live at that address, whose authority is on the seal's chain, whatever that service's status (Part 5 OBT-REG-6-04); 9.5-02 reads the authorities that `x5c` and the issuer list show (an authority on the chain is also, upward, one whose key signed a certificate so found); 9.5-03: until the operator takes such a key off the registry, 9.5-02 refuses each upload to an address of that service's kind signed by a seal certificate that began before the withdrawal and whose chain has that service's authority on it; 9.6-08: the seal of a standby certificate is read so too, against both kinds. |
| v0 working draft | 18 December 2026 | Annex B: a line that points to the examples page (`obt-examples.md`), where a receipt with its time stamp is a step of one made-up sale. |
| v0 working draft | 18 December 2026 | 9.6-05: the last list of a copy is, of the lists that the host keeps at the address, the newest dated at or before the issuer's latest stop for the kind, never an older one. There is no copy when that list fails a check. The host keeps, other than under `permits/`: the newest list; each list dated after the `ListIssueDateTime` of the issuer list in hand less 300 seconds (for a list operator's clock that steps back), and the newest at or before that time; the newest at or before the start of each `stopped` status of the issuer for the kind that the issuer list states, whatever the time and its other services; and every list while the issuer list in hand is past its `NextUpdate`. A stop starts at the `ListIssueDateTime` of the first issuer list that states it (Part 5 Table 3, OBT-REG-6-03). No issuer list is dated before the one before it (Part 5 OBT-REG-5-03, new). So a stop that the host learns of late still has its last list. Of lists with the same values the host may keep only the first and the newest, as a copy holds no time of its list. The open point's second half (the host could keep the last list dated at or before a stop) is closed by it. |
| v0 working draft | 18 December 2026 | 9.5-02: the OBT host serves no address whose segment after the folder is not `keys`, `permits` or `standby` but becomes one of them when its case is folded or the dots at its end are dropped (`Keys`, `STANDBY`, `permits.`). It refuses an upload to such an address and signs no copy for one, since a store that folds case, or drops those dots, would keep that list where lists of another kind, or standby certificates, live. |
| v0 working draft | 18 December 2026 | Annex A.3 note and Annex D: Arts. 199a and 199b apply until 31 December 2030 (Directive (EU) 2026/2653, in force 21 December 2026); before, until 31 December 2026. No rule changed. |
| v0 working draft | 18 December 2026 | 9.6-03 (a): another service of the entry `withdrawn` now does not take a stop away, as Part 5 OBT-REG-5-07 says (it said "nor `granted` or `withdrawn` now"): a checker read from Part 3 and the reference checker now read the same stops. |
| v0 working draft | 18 December 2026 | 9.3-03: a receipt or key list of an issuer that has stopped for the list's kind is read against the anchor of its stop (9.6-06), never a permit list (Part 2 OBT-PMT-9-04). 9.3-04 and 10-04: the withdrawal is the start of a `withdrawn` status that the issuer list in hand states for the service, in its `ServiceStatus` or its `ServiceHistory`, whatever its start (also one after the time of the check, Part 5 OBT-REG-6-04); 10-04's issuer list in hand is one not past its `NextUpdate` (Part 5 OBT-REG-5-02; it said "current by 5-06", a "should"). 9.5-02: the kind of the withdrawn service is named before its authority, "the key's certificate is not revoked", and the OBT host "shall read" the authorities (it said "It reads"). 9.6-03 (c) names Part 5 OBT-REG-5-07 in full. 9.6-04: a new duty (a new "shall"): an issuer that asks to stop first sets each status that its receipts and keys of that kind need (only Part 5 OBT-REG-6-04 said so). 9.6-05: with more than one stop, the host takes the last list by the latest stop, then reads it against the stop that its chain reaches; a list that the issuer hosts elsewhere gets no copy. 9.6-06: an issuer that has stopped for a kind "shall sign no list of that kind", and "A checker shall read" (no modal before). |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 19 December 2026 | Reference [16]: LexPin's text is published, and the reference names it (https://lexpin.org/spec/lexpin-v0). |
| v0 working draft | 19 December 2026 | Two cases of clause 5.4's list leave it. The first is a transfer of the seller's own goods (Directive Art. 17(1), and the transfer that Art. 17a(4) or (7) deems). It gets the new member `buyer.is_seller` (OBT-RCP-5.4-07), and its decision cites `17(1)` (beside `17(3)`, `17a(4)` or `17a(7)` where one of them makes it a transfer). An exempt transfer is K under `138(2)(c)` with `recapitulative_statement_pending` (5.5-28 now names `138(2)(c)` too). The second is a new means of transport. It gets the new decision member `means_of_transport` (OBT-RCP-5.5-40, the characteristics of Art. 226(12)), and OBT-RCP-5.5-41 checks that it is new on the day of the supply (Art. 2(2)(b)). The table of deemed supplies gains two rows, and Annex A the list `means_of_transport.kind`. The tax representative stays in the list. |
| v0 working draft | 19 December 2026 | OBT-RCP-10-07: a CRL issued at a certificate's last second (at its `notAfter`, still within its validity) speaks for the certificate. The rule said "issued before it expired", which a checker could read as before `notAfter`. The reference checker did, so the OBT host answered "try again" for an upload at a seal's last second. The issuer's CRL to keep beside a receipt may be issued at that second too ("no later than the certificate's expiry"; it said "before the certificate expires"). A hold whose newest listing was issued at that second stands, as before ("no earlier than the certificate's expiry"; it said "after the certificate expired"). CRLs issued at the same time are read in one order, whatever their order in hand. One that lists the certificate comes after one that does not, a hold before another reason, and the earliest hold last (of one date, a current CRL last). A CRL that does not list the certificate takes no hold back while a CRL of the same time lists it (the rule said nothing, and the reference checker kept the order in hand). |
| v0 working draft | 19 December 2026 | The check `buyer_acknowledged_correction` is no longer reserved (5.7-11, 5.7-13). Its result is `acknowledged` or `reimbursed`. New rule 5.7-19 puts it only on a credit note's receipt, when the issuer held at issue the proof that a State asks for before the seller reduces the VAT that a correction lowers. New condition `buyer_acknowledgement_pending` (5.5-28): the proof comes after issue. Only a credit note's decision with VAT, the supplier liable and no such check, may carry it. A country annex says when it is required (Directive Art. 90(1) leaves the conditions to each State). Clause 9.7: a proof that comes later changes nothing. Annex A lists both. |
| v0 working draft | 19 December 2026 | 7-11: "which a checker that reads the issuer list itself can see" now names the single case it covers, an issuer that the list states listed now. A checker given only trust anchors can still be told of a stop. Words only. |
| v0 working draft | 19 December 2026 | 9.6-08 states in a sentence of its own when a kept standby certificate is replaced. A new one that passes these checks replaces it only when it holds another standby key, ends later, or the one kept cannot be read (each case needs the checks). Words only. |
| v0 working draft | 19 December 2026 | The receipt states its governing State, and a seller's tax representative. New member `governing_state` (5.2-12, mandatory): the State whose invoicing rules govern the document. Clause 3.1: the governing State is "the State" (it said "the Member State"), which the receipt states in `governing_state`; where Art. 219a names the seller's State and the seller is established outside the Union, it is that State. OBT-RCP-4-02 derives the governing State from `seller.country` and the decisions (Directive Art. 219a) and refuses a receipt whose decisions name two States, or another State than `governing_state`. The cases version 0 left out are covered: a seller that owes another Member State's VAT outside a special scheme, and the cross-border exemption for small enterprises (Art. 284(2)), both under the State of supply. A decision of category L or M is placed outside the Union; a decision out of the scope of VAT names no State. The governing State's annex rules the receipt (before, the annex of `seller.country`). Clause 4.4: a decision's invoicing items are the governing State's (5.5-35: its exemption code and mention), its tax items the place-of-supply State's. The withholding follows the payer's State (new 5.6-05 and a row in clause 4.4; 4-04, 4-05 and 5.6 say so). New member `seller.tax_representative` with its `tax_id`, selectively disclosable (6.3-01). Under 5.4-08 it is absent for a seller of the governing State, or where that State's document names none. Its number's prefix is that State's. Under 5.4-09 it is present where that State's annex makes it a duty (Part 7 clause 5, new slot `tax_representative`). New Annex A.4 lists the Member States, and Northern Ireland (`XI`) for goods. 5.4-01 allows `XI`, and 5.4-05 says the prefix names the State that issued the number. The list "Not in version 0" of clause 5.4 is gone, and 5.5-16 and 5.5-25 no longer leave out `sme_cross_border`. 4-05 names Germany among the States with an annex. |
| v0 working draft | 20 December 2026 | Self-billed documents are covered (clause 1). New member `document.self_billed` (OBT-RCP-5.3-23): the buyer drew up the document (Directive Art. 224), which carries the mention ‘Self-billing’ (Art. 226(10a)). The document's type stays 380, 381, 383 or 386, and Annex D maps it to BT-3 389, 261, 527 or 500. 4.1: the buyer is then the issuer's client. 4.2: the issuer acts for the buyer, and step 5 goes to the seller, which accepts the document under the agreement's procedure. 4-02: a self-billed document whose customer owes the VAT is under the rules of the State where the supply is placed (Art. 219a(2)(a)(i) holds "unless the customer issues the invoice (self-billing)"). Two checks (5.7-11, 5.7-13): `self_billing_agreement` (`valid`, exactly once on a self-billed receipt, OBT-RCP-5.7-20) and `seller_accepted_invoice` (`accepted`, the seller's acceptance held at issue, OBT-RCP-5.7-21). 5.5-28 and 5.7-19: a self-billed credit note waits for no buyer's acknowledgement. 5.4-06: `made_by` acts for the party that drew up the document. 9.7: the seller accepts after issue → no change; the seller refuses or objects → invalid. |
| v0 working draft | 20 December 2026 | Payment documents are covered (clause 1), where the governing State's invoicing rules make one. `document.type` takes one value that is not a UNTDID 1001 code, `payment_document` (5.3-01, Annex A.3): a document that records only the payment of documents already issued and bills no supply. A document that bills a supply is an invoice whatever its name (Directive Art. 218). New rule OBT-RCP-5.3-24 makes `preceding` mandatory on a payment document (5.3-14: one entry per settled document). Under that rule, a payment document has no supply date or period, `chargeable_date`, `simplified`, `self_billed` or `einvoices` (EN 16931 has no payment document, Annex D). Its `decisions` are present if and only if `cash_accounting` is true (5.3-16: the payment makes the VAT of the share paid chargeable, Art. 66(b), or deductible, Art. 167a). Otherwise it has none, as a second statement of the VAT could be read as VAT due again (Art. 203). `assurance.treatment` comes only with decisions (5.9-04). New rule OBT-RCP-5.3-25: a payment document is refused when its governing State's annex maps no kind to it. New rule OBT-RCP-5.5-42: a decision on a payment document is the paid share of a decision of a paid document. 5.6-02: `known_at` is `payment` on a payment document (the withholding made at that payment, `base` the share paid), `issue` otherwise. 4-02: a payment document is under the rules of the documents it pays. 9.7: a payment document does not change the paid document's receipt. Definitions of document and payment document. |
| v0 working draft | 20 December 2026 | Clause 5.5: a sale that Art. 59c(1) keeps in the seller's State (`below_union_threshold`) cites `59c(1)` beside the place article, `45` for a service or `32` for goods. Art. 59c(1) says only "Point (a) of Article 33 and Article 58 shall not apply", and the supplies "remain subject to VAT in their Member State of establishment" (Directive (EU) 2017/2455, recital (3)). The VAT conformance packs expect both. No rule of the checker changed. |
| v0 working draft | 20 December 2026 | OBT-RCP-4-02: the decision of a seller established outside the Union whose customer owes the VAT of a Member State is under the rules of that State (Art. 219a(1)). The rule said the seller's State, which Art. 219a(2)(a) cannot name for such a seller ("the Member State in which the supplier has established his business"). The Commission's explanatory notes on invoicing (2013) say that "the exceptions do not apply". Northern Ireland (`XI`) is in the Union only for a decision of goods (Directive Title V Chapter 1, Arts. 31 to 39). For a service, a seller or a place `XI` is outside the Union (Annex A.4 says so too). Clause 3.1: the seller's State outside the Union is the governing State only for a supply placed outside the Union, where "no Member State's invoicing rules will apply" (4-02 says so too). 4-05 names France, which has an annex since 19 December 2026 (the checker already read it). Words only: clause 5.5 and its History row quote the Directive in "..." (they used «»); the History rows of 19 December (`governing_state`) and 20 December (self-billing) name the changes to clauses 3.1 and 4.2 that they left out. 10-04: a checker reads each certificate of a chain and each CRL as DER, and refuses one that DER does not take, with one exception: a BOOLEAN DEFAULT FALSE written as FALSE (X.690 clause 11.5) reads as FALSE. The authority signed those bytes, so the reading changes no certificate or CRL. The checker already read them so; the rule did not say so. Words only: 10-07 gives the reason why a hold listed by a CRL issued no earlier than the expiry stands (after the expiry only a CRL with expiredCertsOnCRL speaks for the certificate). Before, it cited RFC 5280 clause 3.3, which does not hold for a CRL issued at the expiry itself. Also words only: clause 1 is wrapped so that its list of types is on one line, which the issuer test set quotes. |
| v0 working draft | 20 December 2026 | Editorial: plainer words in the text added since 18 December 2026; no rule changed. |
| v0 working draft | 28 December 2026 | OBT-RCP-5.5-15 and 5.5-26: a `margin_scheme` decision is `taxable`, as the scheme taxes the margin (Arts. 308, 315), with VATEX-EU-D, -F, -I or -J; a travel agent's share for transactions performed outside the Community is `zero_rated_credit` with VATEX-EU-309 (Arts. 309, 153). The text named no treatment, and the examples used `exempt_no_credit`, which 5.5-26 keeps for an exemption without deduction (Arts. 132, 135, 136, 284). 5.5-15 took only VATEX-EU-D, -F, -I or -J; it now also takes VATEX-EU-309. The schema now checks each pair. An entry with VATEX-EU-D, -F, -I, -J or -309 is a `margin_scheme` entry (it was not said), and the schema checks that too. Its `rate` "0" and `vat` 0.00 are said: the VAT is inside the margin and not shown. 5.5-19 names the margin scheme as a source of a zero category; 5.5-29 gives the rate in force for S, L and M only (it gave it for every category, while 5.5-11 gives "0" for Z, E, AE, K and G); 5.5-18 says an entry that shows no VAT, not one with no VAT. |
| v0 working draft | 30 December 2026 | The example's `PT-CIVA` entry carries its legal reference, `pt:civa@2026-11-05/art_6/par_6/pnt_a!a-contrario`, in the newest text of the CIVA known on 30 December 2026; its two Directive entries carry none, as no edition read is in force on the example's day (Part 10 OBT-REF-7-02). The readable table shows it. **[open: waits]** The examples are dated 14 January 2027: the acts of the year's end can start a newer text of the CIVA and of the Directive, and the references move with it. |
