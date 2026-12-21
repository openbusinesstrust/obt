# OBT Part 1: Business Key

**Version:** v0 working draft, 20 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code and schemas under Apache 2.0 (Part 9). The editors' company seeks no
patent on what this document describes. Part 9 gives the royalty-free promise of every
contributor (Regulation (EU) No 1025/2012, Annex II).

## Foreword

This document is Part 1 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track record. It follows the skeleton of ETSI technical specifications so
that it can be taken up as it stands.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- A Business Key is a signed card that a business holds and shows.
- Before the issuer signs the card with its company seal, it checks each fact the card states against the source the
  card names for it.
- It states who the business is (country, legal form, name, identifiers) and facts such as "VAT number valid". Each
  fact has its date and its source.
- It never states a score, a rating, a risk band or a turnover figure.
- A key the business holds is bound into the card: its own, or one in software it lets hold the key (the software its
  agent works in). So only that holder can show the card or sign with it.
- Whether what the holder signs binds the business is for the law of the deal (Part 11, OBT-TRM-4-05). The business
  sets what its software may sign for it in a private mandate that is never shown (Part 2).
- Anyone can check the card for free, without asking the issuer. Only the status list, the certification authority's
  revocation list and, once, the type metadata need the network.
- The issuer cancels the card when a fact stops holding or is not checked again in time, when the business reports its
  own key lost, or when the business leaves.
- A sole trader is a person. Their name and tax numbers are hidden until they choose to show them.
- It is not the EU's legal person identification data and not a qualified attestation. It carries the EU's business
  identifiers, so a checker can match it with them (clause 4.5).

## Introduction

Before it buys, sells or pays, an AI agent needs to know two things about the business it deals with: that it is
real, and that it is the business it says it is. Today the agent reads a website, or asks each national register and
VIES on its own.

A Business Key gives both as signed data. It carries facts an issuer checked, each with its date and its
source. The business holds the key and shows it with its own key.

The Agent Permit (Part 2) hangs from the Business Key. An agent outside the business's software acts for the business
whose Business Key its permit names. The Compliance Receipt (Part 3) states what was decided on one document; the
Business Key states who the business is.

## 1 Scope

The present document specifies the Business Key: its data model (clause 5), encoding (clause 6), issuance (clause 7),
presentation and checking (clause 8), status (clause 9) and trust anchors (clause 10). It also specifies the fact
profiles that say how each fact is checked (Annex A.3).

Version 0 covers a key that an issuer issues to a business that is its own customer, after its own checks. The
business is a natural person who carries on an economic activity in their own name (a sole trader) or a legal person.
Version 0 does not cover:

- who may sign or act for the business (the private mandate and the Agent Permit, Part 2, and a qualified profile,
  clause 10.4);
- a key about a business that is not the issuer's customer, or a key made from a register the issuer may not reuse
  (Annex D.3);
- the business's owners, beneficial owners or officers (clause 4.3).

The rules of a country (its legal forms, its national identifiers, its registers) are in that country's annex
(Part 7). The present document names a country in a normative rule only for the form of an identifier (Greece's
`EL`, Northern Ireland's `XI`) and for the States whose registers BRIS connects.

## 2 References

### 2.1 Normative references

- [1] to [8], [12], [13] and [15]: as in Part 3 clause 2.1 (ETSI TS 119 472-1 V1.2.1; RFC 9901 and SD-JWT draft 22;
  SD-JWT VC drafts 13 and 27; Token Status List drafts 14, 20 and 21; HAIP 1.0; RFC 3161; RFC 5280; RFC 7493 (I-JSON);
  RFC 7515, 7518, 8259, 3339, 4648; eIDAS; JAdES; CIR (EU) 2024/2977 and 2024/2979 as amended by CIR (EU) 2026/1731).
- [16] IETF RFC 7800: "Proof-of-Possession Key Semantics for JSON Web Tokens" (`cnf`), and RFC 7638 (JWK thumbprint).
- [17] OpenID for Verifiable Credential Issuance 1.0 (the proof of possession at issuance).
- [18] OpenID for Verifiable Presentations 1.0.
- [19] ISO 17442-1:2020: "Financial services - Legal entity identifier (LEI)".
- [20] Directive (EU) 2017/1132, Art. 16 (the European unique identifier, EUID) and Art. 19(2) (the basic company data
  free of charge through BRIS), and Commission Implementing Regulation (EU) 2021/1042, Annex point 9 (the EUID's format,
  compliant with ISO 6523: country code, register identifier, registration number, an optional verification digit).

### 2.2 Informative references

- [i.1] Regulation (EU) 2016/679 (GDPR).
- [i.2] OBT Parts 0, 2 to 9; the OBT glossary.
- [i.3] Proposal for a Regulation on European Business Wallets, COM(2025) 838 final, procedure 2025/0358(COD): the
  Council's general approach of 9 June 2026, the Parliament's mandate of 7 October 2026, trilogues since October
  2026; not law on 28 November 2026.
- [i.4] Council Regulation (EU) No 904/2010, Art. 31 (the confirmation of a VAT identification number) and the VIES
  notice on reuse.
- [i.5] Regulation (EU) 2024/1624 (the AML Regulation).
- [i.6] Commission Implementing Regulation (EU) 2023/138 (high-value datasets; the companies dataset).
- [i.7] Directive (EU) 2019/1151 and Directive (EU) 2025/25 (digital tools in company law; the EU Company Certificate
  of Art. 16b, applying from 31 July 2028).
- [i.8] Commission Implementing Regulation (EU) 2024/2977, Annex, section 2: the legal person identification data
  (LPID): a current legal name and a unique identifier, mandatory; an address, a VAT number, a tax reference number, an
  EUID, an LEI, an EORI number and an excise number, optional.
- [i.9] Judgment of the Court of Justice of 22 November 2022, joined cases C-37/20 and C-601/20 (public access to
  beneficial-ownership data invalid), and Directive (EU) 2024/1640, Arts. 11 to 13 (access by authorities, obliged
  entities and persons with a legitimate interest).

## 3 Definition of terms, symbols and abbreviations

### 3.1 Terms

- **business:** a natural person who carries on an economic activity in their own name, or a legal person. The holder
  of a Business Key.
- **sole trader:** a business that is a natural person.
- **holder key:** the key pair that holds the key: the business's own, or one in software the business lets hold it
  (an agent's app). Its public key is in `cnf`.
- **fact:** one statement about the business, with one value, that the issuer checked.
- **fact profile:** the rule for one fact: its values, its sources, how fresh its check is at issuance, how often the
  issuer checks it again, when it stops holding, and the evidence the issuer keeps (Annex A.3).
- **evidence:** the record of one check: its kind, who made it, and a blinded digest of what the issuer keeps of it;
  its date is the `as_of` of the entry that holds it.
- **issuer:** the legal person that checks the business and signs its key.
- **checker:** anyone who checks a key.
- **directory:** a lookup, by exact identifier, of the keys that businesses chose to list (Part 5).

### 3.2 Abbreviations

- **EUID:** European unique identifier of a company in the business registers interconnection system (BRIS).
- **LEI:** Legal Entity Identifier (ISO 17442).
- **LPID:** legal person identification data (eIDAS).
- **KB-JWT:** key binding JWT (RFC 9901).
- **QTSP:** qualified trust service provider.

## 4 General concepts

### 4.1 Actors

- **Issuer:** checks the business, signs the key, keeps its status, checks the facts again while the key is valid.
- **Business (holder):** holds the key and its holder key, itself or through software it lets hold them (an agent's
  app), and shows the key with a key binding.
- **Checker:** an agent, a seller, a buyer, a bank or a platform that checks a key before it deals with the business.
- **Directory (optional):** answers a lookup by exact identifier for a business that chose to be listed (Part 5).
- **Issuer list (Part 5):** names, per fact, the issuers that may state it.

### 4.2 Flow

```
issuer                                  business (holder)                     checker
  | 1. checks each fact (Annex A.3)
  | 2. <---- the business proves it holds its key (proof of possession)
  | 3. signs the key ------------------>  stores it (wallet, app, server)
  |                                         | 4. shows it, key-bound -------->  5. checks seal, status, dates,
  |                                         |    (the checker's nonce               key binding, and the facts
  |                                         |     and audience)                     it needs
  | 6. checks each fact again at its profile's interval
  | 7. a fact stops holding: status "invalid"; a new key states the facts that still hold
```

### 4.3 What a key states, and what it does not

A key states who the business is (its country, legal form, name and identifiers) and facts the issuer checked, each
with its date and source.

A key does not state:

- a score, a rating, a risk band or a credit opinion;
- a turnover figure (a volume fact is a yes over a threshold, and only when the business chose to show it);
- that the business is "active" or "open" (an issuer sees a registration, not that the business still trades);
- that the business pays the VAT it charges, or files its returns;
- who may act for the business (Part 2);
- the business's owners, beneficial owners or officers;
- or any other fact about another person (5.4-04 states only the level at which the issuer verified the person who
  controls the account, never who that person is).

| Id | Requirement |
| --- | --- |
| OBT-KEY-4-01 | A key is not an identification or verification of the business, its owners or its officers for anti-money-laundering purposes [i.5]. It shall not be issued, presented or relied on as one. |
| OBT-KEY-4-02 | A key shall state no fact on the word of a party other than the business itself, a public register or the issuer's own check. A seller's, a customer's or another business's statement about the business shall never be a source. |
| OBT-KEY-4-03 | A key shall state a fact only when it holds, as its profile says (Annex A.3). It shall never state that a fact is false: no value of clause 5.4 means "no". |

### 4.4 The identifiers of a business

| Identifier | Who has one | In the key | Checked by |
| --- | --- | --- | --- |
| National tax identifier | Every business | `business.tax_id` (conditional: mandatory where Annex A.2 holds a national source for keys of the business's State; with none, 4-10) | The tax authority's portal (the business's own login) or a register |
| VAT identification number | A business identified for VAT (Directive Art. 214) | `business.vat_id` (conditional) | VIES |
| EUID | A limited-liability company or its branch in a register connected to BRIS; a partnership from 31 July 2028 (Directive (EU) 2025/25). Never a sole trader [20] | `business.euid` (conditional) | The register's free basic data through BRIS (Directive 2017/1132 Art. 19(2)); from 31 July 2028 also the EU Company Certificate [i.7] |
| LEI | A business that has one | `business.lei` (conditional) | The LEI data of the Global LEI Foundation |
| The identifier of the Business Wallet proposal | Proposed only: the EUID where the business has one; for a business without one (a sole trader), a unique identifier that a Commission implementing act will define, created on the business's request (COM(2025) 838 Art. 9, Council text) [i.3] | Reserved: `business.eu_business_id`, not used in version 0 | **[open: waits]**: until the regulation and its implementing act exist |
| The issuer's own customer number | - | Never | - |

| Id | Requirement |
| --- | --- |
| OBT-KEY-4-04 | Each identifier shall be in its canonical form: a tax identifier and a VAT number with their country prefix (Greece writes `EL`, as VIES does; a Northern Ireland VAT number `XI`), upper case, with no spaces or separators (as Part 3 OBT-RCP-5.4-05); an EUID as BRIS writes it (the register's code, a full stop, the registration number: for example `PTIRNMJ.500000001`); an LEI as its 20 characters, upper case. |
| OBT-KEY-4-05 | A key shall state only an identifier the issuer checked. Each one shall have its entry in `checked` (clause 5.5). |
| OBT-KEY-4-06 | A key shall never carry an identifier that only the issuer uses (a customer number, an account id, a pseudonym). Such an identifier would link every presentation to the issuer's records. |
| OBT-KEY-4-10 | A business of a State with no national source for keys in Annex A.2 (Part 7 OBT-ANX-6-02; version 0: every State but Portugal) has no source of Annex A.2 that checks its national tax identifier. So its key carries no `business.tax_id` (4-05, 5.5-04) and none of the facts that only a national source gives. Its key stands on the EU sources: an issued key shall carry at least one of `business.vat_id` (VIES), `business.euid` (BRIS) and `business.lei` (GLEIF). Every other rule of this Part applies as it stands, as Part 3 OBT-RCP-4-05 has it for a receipt. |

### 4.5 The Business Key and the EU's business identity

The EU builds no central register of all businesses. It connects the national registers, which stay the authentic
sources (BRIS for companies, the beneficial-ownership registers, the insolvency registers, VIES for VAT numbers). It
also adds signed evidence that a national register issues. A Business Key sits beside four pieces of that work:

- **Legal person identification data (LPID) [i.8]:** issued into EU wallets by a Member State or on its behalf. It
  names a legal person by its current legal name and a unique identifier. A VAT number, a tax reference number, an
  EUID and an LEI are optional. It does not cover a sole trader as a business: a sole trader is a natural person, with
  a person identification.
- **The EU Company Certificate [i.7]:** from 31 July 2028, a register-signed, wallet-compatible proof of a company
  (name, legal form, number, EUID, status, representatives), accepted in every Member State. Not for sole traders.
- **The European Business Wallet [i.3], proposed:** a wallet for every economic operator, sole traders included. Its
  owner identification data may be issued only by a qualified trust service provider, a public body responsible for
  an authentic source, or the Commission (Art. 8). It reuses the EUID and creates an identifier only where there is
  none (Art. 9). Its directory is open to wallet owners and providers only (Art. 10). The proposal would also make the
  EU wallet one for natural persons only (Art. 20) and move legal persons to the Business Wallet.
- **Beneficial owners [i.9]:** not public since the Court's judgment of 22 November 2022; open to authorities,
  obliged entities and persons with a legitimate interest. A Business Key never states them (4.3).

A Business Key is an electronic attestation of attributes (eIDAS Art. 3(44)), not a qualified one, in the EU wallet
format. It adds what the identification data and the Company Certificate do not state: the VAT status, the age of
the activity, and the checks behind each fact with their dates. It is also the same card for a sole trader as for a
company.

| Id | Requirement |
| --- | --- |
| OBT-KEY-4-07 | Where the business has an EU identifier (an EUID, or later the European business identifier), the key shall carry it when the issuer checked it. A checker can then match the key with an LPID or a business wallet credential by identifier, never by name. |
| OBT-KEY-4-08 | A key shall never state or suggest that it is an LPID, a Business Wallet credential, an EU Company Certificate or an official register extract. |
| OBT-KEY-4-09 | The identifiers a key carries (clause 4.4) are the optional identifiers of the LPID [i.8] (a VAT number, a tax reference number, an EUID, an LEI). So a key and an LPID, a Business Wallet credential or an EU Company Certificate of the same business can be matched by one of them. |

## 5 Data model

### 5.1 General rules

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.1-01 | Part 3 clause 5.1 shall apply with "receipt" read as "key", except as clause 5.3 says for `business.name`, except OBT-RCP-5.1-06: a key shall name no code-list edition, and its country codes are the list of Annex A.1 (5.3-01), and except OBT-RCP-5.1-10: a key's two levels shall be those of 5.1-06. |
| OBT-KEY-5.1-02 | A checker shall refuse a key with a member the present document does not define. [SEC] A new member comes with a new version of the type (Part 0 principle C2, as Part 3 OBT-RCP-5.1-02). |
| OBT-KEY-5.1-03 | A member that is absent states nothing. A checker shall never read an absent fact or identifier as false. |
| OBT-KEY-5.1-04 | Dates and times shall be UTC. `as_of` shall be the UTC date of the check, the day of `iat` is its UTC date, and a year is a UTC calendar year. Every date shall be a real calendar date, and `iat`, `nbf` and `exp` shall be before 10000-01-01 (253402300800). The patterns of Annex A.1 are ECMA-262 regular expressions with the `u` flag. Two points matter in another language. First, `$` matches only at the end of the string, never before a final line feed (Python `\Z`; Java and .NET `\z`). Second, each pattern names the characters it means, with no `\s`, `\d`, `\w` or surrogate range, since engines read those differently. |
| OBT-KEY-5.1-05 | A rule reads a member only in its form (Annex A.1, 5.1-04). A member out of its form shall be refused for its form alone, and no other rule reads it. Part 3 OBT-RCP-5.1-12 (applied by 5.1-01) says when a member is out of its form, with the two levels of 5.1-06: a member that sits only at the other level is out of its form, and of a `business` or `facts` that is not there, has another type or sits only at the other level, no member is read as absent. So a country that is not an ISO code is refused by 5.3-01 alone, and a source that 5.5-04 refuses is not paired with its evidence kind (5.5-05). |
| OBT-KEY-5.1-06 | The key's claims shall be in two levels (Part 0 clause 9.1), not those of Part 3 OBT-RCP-5.1-10. The top level holds `iss`, `iss_reg_id`, `vct`, `vct#integrity`, `iat`, `nbf`, `exp`, `cnf` and `status` (and `_sd_alg` as signed). These are registered claims, the names of SD-JWT VC, and the claim of ETSI TS 119 472-1 [1] that the key uses (`iss_reg_id`). The claim `obt` shall hold OBT's own members: `rev_id`, `business`, `facts` and `checked`, and a country's block when an annex defines one (5.7-01). The digests of the members a holder may hide shall sit in `obt.business`, `obt.facts` and `obt.checked` (6.2-01), never in `obt` itself. A checker shall refuse a member at the other level (5.1-02). [SEC] |

### 5.2 The frame

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `iss`, `iss_reg_id` | C | OBT-KEY-5.2-01 | As Part 3 OBT-RCP-5.2-01 (`iss`: the issuer's HTTPS origin, no path) and OBT-RCP-5.2-02 (`iss_reg_id`: `VAT`, the country code, `-` and the VAT number; absent with a qualified seal). |
| `vct` | M | OBT-KEY-5.2-02 | It shall be `https://openbusinesstrust.eu/vct/key/v0`, with `vct#integrity` (clause 6.3). Once a key is issued under it, its type metadata file shall never change: a change of its text comes with a new `vct` (as Part 3 OBT-RCP-5.2-03). |
| `iat`, `nbf` | M | OBT-KEY-5.2-03 | `nbf` shall equal `iat`. |
| `exp` | M | OBT-KEY-5.2-04 | It shall be after `iat` and at most 366 days after it, and not after the end of the seal certificate's validity (clause 8.2 checks the last against the certificate). |
| `cnf` | M | OBT-KEY-5.2-05 | It shall hold `jwk`: the holder key's public key [16], EC P-256 [5], with exactly the members `kty`, `crv`, `x` and `y`. |
| `status` | M | OBT-KEY-5.2-06 | It shall hold `status_list` only (Part 3 clause 9.1), into a list of keys (clause 9). |
| `rev_id` | M | OBT-KEY-5.2-07 | It shall be as Part 3 OBT-RCP-5.2-07 (a decimal string of at least 63 random bits, never derived from the status index), and also: no leading zero, and at most 64 bits. |
| `_sd_alg` | O | OBT-KEY-5.2-08 | It shall be `sha-256`, in the issuer-signed payload. When it is absent, the digests are SHA-256 too (RFC 9901 [2] clause 4.1.1). A checker shall refuse any other value. Disclosure processing removes it (RFC 9901 [2] clause 7.1), so it is not in the processed claims Annex A.1 validates. |

### 5.3 `business`

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `country` | M | OBT-KEY-5.3-01 | It shall be ISO 3166-1 alpha-2 (Annex A.1 holds the list). It shall be the State whose national tax identifier the key states, that is, the State where the business is registered for tax (a company: where its register holds it; a sole trader: where its activity is registered). `business.tax_id` shall carry its prefix (4-04: Greece is `GR` here and `EL` in its identifiers). |
| `legal_form` | M | OBT-KEY-5.3-02 | It shall be `sole_trader`, `company` (a legal person entered in a business register) or `other_legal_person` (a legal person in no business register: an association, a foundation, a public body). The national legal form is in the country block (clause 5.7). **[open: waits]**: a partnership without legal personality has no form in version 0, so an issuer issues it no key yet; it comes with its EUID (from 31 July 2028, clause 4.4). |
| `name` | M | OBT-KEY-5.3-03 | It shall be the legal name: a company's as in its register; a sole trader's full name as in their tax registration. It shall be Unicode NFC, 1 to 200 code points, with at least one letter or digit (General Category L or N); no space at either end (the spaces Annex A.1's pattern lists); no code point of General Category Cc, Cf, Co, Cs, Zl or Zp, no Default_Ignorable_Code_Point (variation selectors, the Hangul fillers and the combining grapheme joiner among them) and no noncharacter, except U+200C and U+200D (the joiners some scripts write names with), each between two characters that are not joiners (Unicode 15.1 or a later version). The pattern of Annex A.1 states the part of this rule that a portable pattern can; a checker shall check the rest. It is the only text member: a checker shall show it as data and never act on it. [SEC] |
| `tax_id` | C | OBT-KEY-5.3-04 | It shall be the national tax identifier (clause 4.4). It shall always be in an issued key of a business of a State with a national source for keys in Annex A.2 (Part 7; version 0: Portugal); never in one of a business of another State (4-10). |
| `vat_id` | C | OBT-KEY-5.3-05 | It shall be the VAT identification number, with a prefix VIES knows (a Member State's, Greece `EL`, or `XI`). It shall be present only with `facts.vat_number_valid`, and in an issued key always with it (a holder may hide it). It may equal `tax_id`. |
| `euid` | C | OBT-KEY-5.3-06 | It shall be the EUID [20] of the company itself (not of a branch). It shall be present only with `legal_form` = `company`, of a State whose registers BRIS connects (the EU Member States, Iceland, Liechtenstein, Norway): a sole trader has none, nor has a legal person in no business register (clause 4.4). Its first two letters shall name the register's State: `business.country` (for Greece, `EL` or `GR`). **[open: country]**: a company in a register that BRIS does not connect (for example in the United Kingdom or Switzerland) has no member for its register number in version 0; a later version of the type may add one. |
| `lei` | C | OBT-KEY-5.3-07 | It shall be the LEI [19]. Its two check digits shall be right (ISO 7064 MOD 97-10). |

`name` is in every key an issuer issues, and `tax_id` in every key it issues to a business whose country annex names
a source for keys (5.3-04, 4-10). A holder may hide them (6.2-01). So the schema of Annex A.1,
which reads the disclosed claims, leaves them out of its required members, and the issuer checks its full claims for
them before the seal (Annex A.1).

### 5.4 `facts`

Each fact is one member with one plain value, so a proof can show one fact by name. Version 0 has these facts; Annex
A.3 gives each one's profile. The values column is the rule: a checker refuses any other value under the fact's own Id.

| Member | Values | Id | Meaning |
| --- | --- | --- | --- |
| `vat_number_valid` | `true` | OBT-KEY-5.4-01 | VIES confirmed `business.vat_id` as valid on the date in `checked`. |
| `vat_scheme` | `standard`, `sme_exempt` | OBT-KEY-5.4-02 | The business charges VAT under the normal rules, or is exempt as a small enterprise (VAT Directive 2006/112/EC Art. 284). |
| `activity_registered_at_least_years` | `1`, `3`, `5` | OBT-KEY-5.4-03 | The tax authority's record shows the activity registered at least that many years before `iat` (the largest value that holds). |
| `holder_identity_assurance` | `substantial`, `high` | OBT-KEY-5.4-04 | The identity of the natural person who controls the business's account with the issuer was verified with an electronic identification means of that eIDAS level of assurance: an EU wallet's PID (a wallet is "provided under an electronic identification scheme with assurance level high", eIDAS Art. 5a(11)), or a means of "an electronic identification scheme notified pursuant to Article 9(1)" (eIDAS Art. 8(1)). Only such a means has an eIDAS level: a check by any other means (a video call, a scanned document) is not stated as this fact. |
| `tax_portal_access_proven` | `true` | OBT-KEY-5.4-05 | The business proved access to the tax authority's portal account of `business.tax_id`. |
| `invoiced_net_at_least_eur` | `10000`, `50000`, `100000`, `250000`, `1000000` | OBT-KEY-5.4-06 | The net amount the business invoiced in `volume_period`, credit notes deducted, reached at least that amount in euro (the largest value that holds). Present only when the business chose to show it. |
| `volume_period` | `YYYY` | OBT-KEY-5.4-07 | A calendar year (UTC) that ended before `iat`: the year `invoiced_net_at_least_eur` counts. Present exactly when that fact is, and disclosed with it (6.2-04). |

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.4-08 | No fact shall be stated that Annex A.3 does not list: no score, rating, band of risk, turnover figure, "active" or "open". |

### 5.5 `checked`

An object with one entry per stated member of `business` and `facts`, keyed by its path (for example
`"business.tax_id"`, `"facts.vat_number_valid"`). Each entry:

| Member | Presence | Requirement |
| --- | --- | --- |
| `as_of` | M | The UTC date of the check that the key states (5.1-04). |
| `source` | M | A code of Annex A.2: `VIES`, `GLEIF`, `BRIS`, `issuer_kyc`, `issuer_ledger`, `eudi_wallet_pid`, or a national source code that Annex A.2 holds (version 0: `PT-AT`). |
| `evidence` | M | The record of the check (clause 5.6). |

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.5-01 | Every member of `business` and `facts` that the key states shall have exactly one entry in `checked`, and `checked` shall have no other entry. |
| OBT-KEY-5.5-02 | The days from `as_of` to the day of `iat` shall be within the profile's freshness (Annex A.3), and `as_of` shall not be after the day of `iat`. For the volume fact of a closed year (5.4-07), `as_of` shall be after the end of `volume_period`. |
| OBT-KEY-5.5-03 | The entry of a disclosable member shall be disclosable too, and disclosed with it (clause 6.2). |
| OBT-KEY-5.5-04 | `source` shall be one that the member's fact profile names (Annex A.3) for this business: where a profile says "for a company", that source only for a company; `BRIS` only for a business of a State whose registers BRIS connects (5.3-06); and `BRIS` for `tax_id` only where the country annex says the register number is the tax number. A national source code shall be one that the country annex of `business.country` lists for keys (Annex A.2). |
| OBT-KEY-5.5-05 | `evidence` shall be present. Its `type` shall be a kind that the member's fact profile keeps (Annex A.3; where it says "for a company", that kind only for a company), and one that its source gives (Annex A.2). |

### 5.6 `evidence`

An object in each entry of `checked`: the record of the check behind that member. One check that backs several members
(a tax portal login backs the tax identifier, the country and the portal access) is in the entry of each, with the same
`proof_digest`. So a member the holder hides takes its check with it. [PRIV]

| Member | Presence | Requirement |
| --- | --- | --- |
| `type` | M | `https://openbusinesstrust.eu/evidence/<kind>/v0`, a kind of Annex A.2. |
| `by` | M | Who made the check: its organization's semantics identifier of ETSI EN 319 412-1 clause 5.1.4 (`VAT`, `NTR`, `PSD` or `LEI`, the country code, `-` and the number). In version 0, the issuer. |
| `proof_digest` | M | As Part 3 OBT-RCP-5.7-16: `blinded-sha256:` and the base64url of SHA-256(blinding ‖ SHA-256(record)), the blinding at least 128 random bits, the record and the blinding kept by the issuer (7-09). |
| `provenance` | O | As Part 3 clause 5.7.3. |

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.6-01 | An evidence entry shall carry no address a checker would fetch, no time finer than `as_of` and no reference of the source. A proof page would tell the issuer which key is checked, and by whom. A VIES consultation number names the VAT number it checked. An exact time picks the check out of the source's own log. [PRIV] |
| OBT-KEY-5.6-02 | In version 0 every `by` shall be the issuer: equal to `iss_reg_id`, or, when a qualified seal leaves `iss_reg_id` out, to the `organizationIdentifier` of the seal certificate (clause 8.2). So all the `by` of a key are one. |
| OBT-KEY-5.6-03 | In version 0 a `provenance` shall be `stated`. A `tee_attested` one gives the address of its attestation, one per check (Part 3 OBT-RCP-5.7-07), which 5.6-01 forbids in a key. A checker that fetched that address would tell the issuer which key it checks. An attested check that travels by value, with no address, comes with a later version. |
| OBT-KEY-5.6-04 | `proof_digest` shall be the blinded digest: a plain hash of the record shall not be used, since a reader could guess the record and test it. Each key shall have its own blinding for each record, so a digest never repeats across keys and cannot link a business's keys (7-07). [PRIV] |

### 5.7 Country blocks

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.7-01 | A country block may appear only as a member of `obt` (5.1-06), for `business.country`, and only when that country's annex defines a block for keys. A block comes with a new version of the type (5.1-02): a checker shall refuse a block that its version does not define. Part 3 OBT-RCP-5.10-03 shall apply. **[open: country]**: no annex defines one in version 0; the Portuguese annex's block (the national legal form, a company's CAE codes) comes with a later version. |

## 6 Encoding

### 6.1 Format

| Id | Requirement |
| --- | --- |
| OBT-KEY-6.1-01 | A key shall be an SD-JWT VC [3] in the compact form of RFC 9901 [2]. As stored and as issued it shall carry no KB-JWT. Shown by its holder, it carries one (8.1; in an OpenID4VP presentation always, HAIP 1.0 clause 6.1.1.1). Carried by an outside agent with its Agent Permit (Part 2), it shall carry none (Part 4 OBT-PRS-4.1-02). Published beside a standing deal step (Part 11 OBT-TRM-7-05), it shall carry none. Version 1 (draft): sent by its holder in a copy of a note (Part 4 OBT-PRS-5.1-12), it shall carry none: the copy's note or step, signed with its holder key or with the key of a permit beside it, binds the key. Served by a directory (10-04), it may carry none. The agent proves itself by its permit, and a published or served key proves only its facts (8.1). Handed on in a parts file beside a part note (Part 11 OBT-TRM-8.8-08), it shall carry none: the part note, signed with the holder key, names it by digest. Handed as issued to the runner of the issuer test (Part 6 OBT-CHK-7.5-06), it shall carry none. A checker shall refuse a key that carries a KB-JWT beside an Agent Permit, beside a standing deal step, in a parts file, as issued in the issuer test or, version 1 (draft), in a copy of a note (Part 6 OBT-CHK-5.3-02, `key_binding`). Beside a deal step a key may carry one: the checker reads its form only and does not apply 8-04 to it, since the step is signed with the key's own holder key (Part 11 OBT-TRM-9-03). |
| OBT-KEY-6.1-02 | Part 3 OBT-RCP-6.1-02 to -04 and clause 6.2 shall apply. |

### 6.2 Selective disclosure

| Id | Requirement |
| --- | --- |
| OBT-KEY-6.2-01 | `business.name`, `business.tax_id`, `business.vat_id`, `business.euid`, `business.lei`, `facts.invoiced_net_at_least_eur` and `facts.volume_period`, and their `checked` entries (each with its evidence), shall always be selectively disclosable. No other member shall be. Version 1 (draft): a receiver may say which of them it needs before a call (Part 4 OBT-PRS-4.4-01); the business decides what it shows. |
| OBT-KEY-6.2-02 | Part 3 OBT-RCP-6.3-02 (salts) shall apply. The `_sd` arrays of `business`, `facts` and `checked` shall hold exactly 7, 4 and 9 digests in every key: the members of 6.2-01 hidden there, and decoys for the rest, at least two (Part 3 OBT-RCP-6.3-03; RFC 9901 clause 10.4). So the count shows nothing a holder hid. [PRIV] |
| OBT-KEY-6.2-03 | The issuer shall give the business the key with every disclosure. |
| OBT-KEY-6.2-04 | A holder shall disclose a member of 6.2-01 and its `checked` entry together, and `facts.invoiced_net_at_least_eur` with `facts.volume_period`. A checker shall refuse one without the other (5.5-01, 5.4-07). A verifier that asks for a member (for example by an OpenID4VP DCQL query) shall ask for both paths. |
| OBT-KEY-6.2-05 | Part 3 OBT-RCP-6.3-05 shall apply: the issuer shall make exactly one disclosure for each hidden member. No object of the key but `business`, `facts` and `checked` shall hold a digest (6.2-02). [SEC] |

### 6.3 Type metadata

The type metadata file is `business-key-v0/type-metadata.json`, served at the address `vct` names. It is made by
`business-key-v0/type-metadata.mjs` from the schema and from the tables of clause 5.4 and Annex A.3, never by hand. It
has the members Part 3 clause 6.4 lists.

The file's `claims` shall say `sd` = `always` for the members of OBT-KEY-6.2-01 and their entries and `never` for
every other, and `mandatory` = true for every member clause 5 marks M, those a holder may hide included (SD-JWT VC
[3] draft 27 clause 5.6.3: a mandatory claim may be selectively disclosable).

The file shall state at least:

- the facts and their meaning;
- for each fact and identifier, how often the issuer checks it again (Annex A.3);
- that dates are UTC;
- that a member and its entry are disclosed together;
- that a key shown without a KB-JWT does not prove who shows it;
- that an absent fact states nothing;
- that the key states no score;
- that the key is not an AML identification, an LPID or a register extract (4-01, 4-08);
- that a status value a checker does not know means "do not rely".

### 6.4 The key digest

| Id | Requirement |
| --- | --- |
| OBT-KEY-6.4-01 | A key is named by its digest: `obt-key:sha256:` and the base64url of SHA-256 over the ASCII of its issuer-signed JWT's signing input (its header and payload, the part before the second `.`), 43 characters. It is one for every presentation of the key, whatever is disclosed, and for either valid form of its signature. An ECDSA signature `(r, s)` is also valid as `(r, n - s)`, so a digest over the signature would give one key two names. An Agent Permit names the key of the business it acts for by this digest (Part 2). |

## 7 Issuance

| Id | Requirement |
| --- | --- |
| OBT-KEY-7-01 | The issuer shall issue a key only to its own customer, after it checked each stated member as its fact profile requires. |
| OBT-KEY-7-02 | The holder shall prove possession of the holder key at issuance, by a proof over the issuer's fresh nonce [17]. The issuer shall make each nonce for the one business that asked for it, and shall accept a proof over it only in an ask for that business. So a proof seen by another party cannot bind the holder key to another business. The issuer shall put that key in `cnf`. Software that holds a holder key shall sign a proof only over a nonce it fetched itself from the issuer it asks. A proof over a nonce another party handed the software could bind the holder key in that party's ask. |
| OBT-KEY-7-03 | While a key is valid, the issuer shall check each fact again at least as often as its profile says. Where the profile gives that interval in days, a fact with no check within it, counted from its newest check, stops holding (7-04), unless its profile names a longer time (Annex A.3). A try with no answer is not a check: "service unavailable", a page the issuer could not read, a login the portal refused. |
| OBT-KEY-7-04 | When a fact stops holding (its profile says when), when the business stops being the issuer's customer, or when the business reports its holder key lost or asks the issuer to cancel the key, the issuer shall set the key's status to invalid within one day of the check, the report or the request that shows it. A fact whose change only the next check can see stops holding at that check (7-03 says how often it comes). An issuer may treat a request to cancel as a report that the holder key is lost (7-07). It may then issue a new key with the facts that still hold. |
| OBT-KEY-7-05 | A change that makes a fact stronger (a VAT registration, a new band) needs no cancellation: the issuer may issue a new key, and the old one stays valid until it ends. A holder key holds one valid key at a time (7-07), so the new key needs a new holder key. |
| OBT-KEY-7-06 | Each key shall get a fresh status index (Part 3 clause 9.4). |
| OBT-KEY-7-07 | An issuer shall not have two valid keys with the same holder key. A business may hold several keys at once: from several issuers, or one per holder key. A holder key whose key the business cancelled as lost (7-04) shall not be bound again, for that business or any other, while the issuer keeps the record of that cancel: whoever holds the holder key now may not act for the business. The issuer shall keep that record at least as long as it keeps the business's records. |
| OBT-KEY-7-08 | Part 3 OBT-RCP-7-08 (issuance into an EU wallet) and -09 (data kept apart, eIDAS Art. 45h) shall apply. An issuer that also gives keys to a business's own software (an agent's app) by other means shall still offer the EU wallet (7-08). [PRIV] |
| OBT-KEY-7-09 | The issuer shall keep each check's record and its blinding, and the date and outcome of each check again (7-03), at least while the key is valid. After that it shall keep them until it erases the business's data; the key's status shall be kept even then (9-01). [PRIV] |

## 8 Presentation and checking

### 8.1 Presentation

The holder shows the key with a KB-JWT signed by its holder key, whose `aud` names the checker, whose `nonce` is the
checker's, and whose `sd_hash` covers what it shows. It drops the disclosures the checker does not need. In a machine
call the key travels in OBT Present (Part 4): signed over the call with its holder key by the business's software, or
carried by an outside agent with its Agent Permit. It discloses each member with its `checked` entry (6.2-04).

A KB-JWT proves that the one who shows the key holds its holder key: the business, or software the business let hold
it. Whether what that holder signs binds the business is for the law of the deal (Part 11, OBT-TRM-4-05). What an
agent may agree for it is set in the business's private mandate, which its software checks before it signs (Part 2).
A key without a KB-JWT proves facts about a business, but not who shows it.

### 8.2 The check

A checker shall take these steps, and shall rely on the key only when all pass:

| Id | Requirement |
| --- | --- |
| OBT-KEY-8-01 | Parse the compact form, with its KB-JWT when the business shows it (6.1-01). Then Part 3 clause 8.2 steps 2, 3, 5 and 6 shall apply to the issuer-signed JWT, with "receipt" read as "key": the header (clause 6.1) and the chain from `x5c` to a certification authority the OBT issuer list names for keys, validated at the time of the check, revocation included (clause 10.1); the signature, and `iss` bound by the certificate when present; each disclosure's digest, then the claims against Annex A.1, clause 5 and Annex A.3; `vct` and `vct#integrity` against the type metadata (clause 6.3). Refused: a disclosure of a path that 6.2-01 does not name; a member of 6.2-01 in the payload in clear; `_sd` counts other than those of 6.2-02; a member name twice in one object (Part 3 OBT-RCP-5.1-09). |
| OBT-KEY-8-02 | The status is valid (clause 9): Part 3 clause 8.2 step 8 (the status list token's signature, `sub`, `iat` and `exp`, its signer's revocation at the time of the check (OBT-RCP-9.3-04), then the key's bit; a list signed by a revoked certificate gives no status, so the key is "do not rely"), OBT-RCP-8-01 (a checker never asks the issuer about one key) and OBT-RCP-8-02 (a chain to an authority the issuer list does not name for this issuer is "signed by an unknown issuer") shall apply. A value other than 0 means "do not rely". A checker shall not rely on a key whose seal certificate began before the start of a `withdrawn` status that the issuer list in hand states for the service that vouches for it (in its `ServiceStatus` or its `ServiceHistory`, whatever its start, Part 5 OBT-REG-6-04), also when a stop or a new grant followed the withdrawal (`issuer_withdrawn`; while the service is withdrawn, the anchors of now reach no authority for it: "signed by an unknown issuer", Part 5 OBT-REG-6-04). [SEC] |
| OBT-KEY-8-03 | `nbf` is not after now and `exp` is after now. |
| OBT-KEY-8-04 | When the key carries a KB-JWT: its header is as Part 3 OBT-RCP-8.3-01, it is signed by the `cnf` key, its `aud` is the checker, its `nonce` is the checker's own, made fresh for this one presentation and accepted once only, its `iat` is within 300 seconds of now, and its `sd_hash` is right, over the key as sent (Part 3 OBT-RCP-8.3-02). A key with no KB-JWT proves its facts, never who handed it (8.1); in an OpenID4VP presentation a checker shall refuse a key with no KB-JWT (HAIP 1.0 clause 6.1.1.1). |
| OBT-KEY-8-05 | For each fact the checker relies on: the issuer is on the issuer list for that fact (10-01), and its `as_of` meets the checker's own policy. |
| OBT-KEY-8-06 | A checker shall match a business by identifier only, never by name. A missing key, fact or identifier means "not stated", never "false" or "fake". |
| OBT-KEY-8-07 | `exp` is not after the end of the seal certificate's validity (5.2-04); `iss_reg_id`, when present, is the certificate's `organizationIdentifier`; and every `by` of the evidence is the certificate's organization: equal to `iss_reg_id`, or, when it is absent, to the certificate's `organizationIdentifier` (5.6-02). |

## 9 Status

| Id | Requirement |
| --- | --- |
| OBT-KEY-9-01 | Keys shall have their own status lists, apart from receipts. Each key shall have one bit: 0 valid, 1 invalid (cancelled, 7-04). An invalid key shall never become valid again. A key that only reached its `exp` shall keep 0: its `exp` ends it for every checker (8-03). |
| OBT-KEY-9-02 | Part 3 clauses 9.3 (the status list token, with `bits` = 1), 9.4 (indexes) and 9.5 (hosting) shall apply. On the OBT host an issuer's key lists live under its folder's `keys/` (`https://openbusinesstrust.eu/status/<issuer>/keys/...`), its permit lists under `permits/` (Part 2 OBT-PMT-9-02), and its receipt lists elsewhere in the folder. |
| OBT-KEY-9-03 | When an issuer stops, Part 3 clause 9.6 applies with one change: since a key's facts are no longer checked again, a checker shall treat a key of a stopped issuer as "do not rely" (`issuer_stopped`) once 7 days have passed since the stop: the start of the `stopped` status that the issuer list states for its service (the `ListIssueDateTime` of the first issuer list that states it, Part 5 OBT-REG-6-03), after which the issuer signs no list (Part 3 OBT-RCP-9.6-06). 7 days is the shortest "again" interval of Annex A.3: a checker cannot read an issuer's shorter one (Annex C), and one time for every key needs no table of facts. Until then the key is "valid as of the last list" (`as_of_last_list`), and the checker shall say so. A checker shall check the key's chain against the anchor of the stop (the certificate of the last `granted` status, Part 5 OBT-REG-5-07), at the current time (8-01): a key whose seal has expired is not valid, at the chain. The 7 days run from the stop whose anchor the key's chain reaches. A checker shall not read, for that key, trust anchors in hand that still name the issuer (Part 5 OBT-REG-5-07): the key is held to the stop, with the policies and the facts of its last `granted` status. A key whose `iat` is after the stop, or whose seal certificate begins after it (`notBefore`), is not relied on (`issuer_stopped`): an issuer that has stopped for keys shall issue no key. [SEC] |

## 10 Trust anchors

### 10.1 The seal

Part 3 clause 10 applies, with "receipt" read as "key" (10-02: the certification authorities the OBT issuer list names
for keys): the issuer's seal certificate, found through `x5c` only. A key has no time stamp, so the chain is validated
at the time of the check, revocation included (OBT-RCP-10-04 and 10-07 at that time).

A checker that can fetch reads the authority's own CRL as well as any the holder passes, so the holder cannot hide a
revocation behind an older CRL. A key is refused once its seal certificate has expired or was revoked. Its `exp` is
never later than the certificate's end (5.2-04). A seal certificate that is not qualified carries its
`organizationIdentifier` in the VAT form, as `iss_reg_id` is then (Part 3 OBT-RCP-5.2-02), so 8-07 can compare the
two.

### 10.2 Who may state which fact

| Id | Requirement |
| --- | --- |
| OBT-KEY-10-01 | The issuer list (Part 5) shall name, for each fact profile, the issuers that may state that fact: a service of a key's issuer names its facts (Part 5 OBT-REG-5-05, the extension `OBTFacts`). A checker shall rely on a fact only from an issuer listed for it. **[open: build]**: version 0's `issuers.json` (Part 3 OBT-RCP-10-02, Part 5 OBT-REG-9-01) names the credentials an entry is listed for, not the facts. Until it names them, an entry listed for keys covers every fact of Annex A.3. A fact that the issuer's service does not name is not relied on: the check gives the key's claims back without it and names it (`factsNotListed`; Part 6 step `listed_facts`). The key's verdict and its other facts do not move. |
| OBT-KEY-10-02 | To join the list for a fact, an issuer shall make a self-assessment against its profile. OBT samples the keys it publishes. A third-party audit comes with qualified status. |

### 10.3 The directory

| Id | Requirement |
| --- | --- |
| OBT-KEY-10-03 | A directory (Part 5) shall answer by one exact identifier (`tax_id`, `vat_id`, `euid` or `lei`), never by name, never a list. For an identifier it does not hold it shall answer "unknown to OBT", with the official source to ask (for a VAT number, VIES). |
| OBT-KEY-10-04 | An issuer shall push the entry of a company unless the company turns listing off, and the entry of a sole trader only when they turn it on (10-05). For a listing, the directory shall serve the key's issuer-signed JWT with only the disclosures the business chose to list, and the key's status. |
| OBT-KEY-10-05 | Each issuer pushes signed entries; the directory shall store and serve them and cannot change them. Two issuers' entries for one business shall stay apart; no entry shall replace another. |

### 10.4 The qualified profile (not version 0)

A qualified profile would let a QTSP issue the key as a qualified electronic attestation of attributes, with its facts
checked against an authentic source (eIDAS Art. 45d and Annex VI). It would also let the QTSP add who may represent a
company. It would make the qualified seal a requirement (version 0 allows it, 5.6-02) and name the authentic source of
each fact. It is not specified in version 0.

## 11 Security considerations [SEC]

| Threat | Control |
| --- | --- |
| A look-alike business ("Beispiel GmbH" and "Beispiel GmbH & Co") | Match by identifier only (8-06); the directory never answers by name (10-03) |
| An agent claims to act for a business and shows its key | The key alone does not say who acts. With a KB-JWT, the one who shows it holds the holder key: the business, or software it lets hold the key. Whether what that holder signs binds the business is for the law of the deal (Part 11, OBT-TRM-4-05). An agent outside that software holds no such key: it shows an Agent Permit (Part 2) |
| A stolen holder key | The business reports it; the key is cancelled within one day (7-04), and that holder key is not bound again while the issuer keeps the record of that cancel (7-07). The business also ends the access of the software that held it: a new key needs the business's own ask (7-02) |
| A fact that went stale | Each fact has its date; the issuer checks again at the profile's interval and cancels when it stops holding or is not checked again in time (7-03, 7-04) |
| Words in the name that instruct an AI agent | The name is the only text; it is shown as data and never acted on (5.3-03) |
| A replayed presentation | The checker's nonce, fresh for each presentation and accepted once, and its audience in the KB-JWT (8-04) |
| Scraping the directory | Exact lookup only, never a list (10-03) |

## 12 Privacy considerations [PRIV]

- A sole trader is a person. Their name, tax identifier and VAT number are always disclosable (6.2-01), and they are
  listed in a directory only when they turn it on (10-04).
- One key links its presentations (its holder key, its signature, its `rev_id`). A business that needs unlinkable
  presentations holds several keys, one per holder key (7-07). A zero-knowledge proof is not part of v0 (Part 8, T10).
- The issuer is never asked about one key: the status list is fetched whole, and no evidence names an address to fetch
  (5.6-01).
- A volume fact is a yes over a threshold, never a figure, and only when the business chose to show it.
- Each check's evidence sits in the `checked` entry of its member, so hiding a member hides its check too (5.6). The
  evidence has no time finer than the date and no reference of the source (5.6-01).
- Each key has its own blindings (5.6-04) and the same digest counts (6.2-02), so its digests neither link a
  business's keys nor show what a holder hid. Keys of one business still share what they show: the country, the legal
  form, the visible facts and their dates, the issuer and its status list. Checkers who compare those can link them. A
  business that needs keys they cannot link asks for them at different times, and shows as little as each needs.

## Annex A (normative): code lists and fact profiles

### A.1 Schema

`business-key-v0/business-key-v0.schema.json` (JSON Schema 2020-12) is the schema of the claims after disclosure
processing, in their two levels (5.1-06), as in Part 3 Annex A.1. A member the holder did not disclose is absent. So
the members of OBT-KEY-6.2-01 are optional in the schema, `business.name` and `business.tax_id` included.

The issuer's own check of its full claims, before the seal, asks for `business.name`. It also asks for
`business.tax_id` where Annex A.2 holds a national source for keys of the business's State, and for one EU identifier
where it holds none (4-10). With the VIES fact, it asks for `business.vat_id` (5.3-03 to 5.3-05).

The schema's patterns are read as 5.1-04 says, and a rule reads a member only in its form (5.1-05). The rules that a
schema cannot state (4-10, 5.1-04, 5.1-05, 5.2-03, 5.2-04, 5.2-07, 5.3-01, 5.3-03, 5.3-05 to 5.3-07, 5.4-07, 5.5-01,
5.5-02, 5.5-04, 5.5-05, 5.6-02) are a checker's own. So are a country annex's rules for keys (Portugal: Part 7
OBT-PT-6-01 to 6-04).

The test cases are in `business-key-v0/vectors.json` (Part 6 clause 6.5), made from `cases.mjs` by
`make-vectors.mjs`. They hold the example, its valid variants, broken copies and the cases for the issuer's own check.
Each broken copy is refused by one rule only, which it names. A checker conforms when it accepts every valid vector
and refuses every broken one for its rule.

### A.2 Code lists

| List | Values |
| --- | --- |
| `legal_form` | `sole_trader`, `company`, `other_legal_person` |
| `checked.*.source` | `VIES`, `GLEIF`, `BRIS`, `issuer_kyc`, `issuer_ledger`, `eudi_wallet_pid`, and the national source codes for keys that this Part admits: in version 0, Portugal's `PT-AT` (Part 7 OBT-PT-6-01). A code that a country annex names but this list does not hold (Spain's `ES-AEAT`, Part 7 OBT-ES-6-01) comes with a later version of this Part. A checker refuses a national code that this list does not hold (5.5-04). Annex A.3 writes a national code as `national`. Reserved, not used in version 0: `eu_company_certificate` (from 31 July 2028), `eu_business_wallet` (when that regulation applies) |
| Evidence kinds | `vies`, `tax-register`, `tax-portal-login`, `kyc`, `ledger`, `lei`, `business-register` |

The evidence kinds each source gives (5.5-05):

| Source | Evidence kinds |
| --- | --- |
| `national` | `tax-register`, `tax-portal-login` |
| `VIES` | `vies` |
| `GLEIF` | `lei` |
| `BRIS` | `business-register` |
| `issuer_kyc`, `eudi_wallet_pid` | `kyc` |
| `issuer_ledger` | `ledger` |

### A.3 Fact profiles (version 0)

Freshness is the most days from `as_of` to the day of `iat` (5.5-02, UTC). "Again" is how often the issuer checks again
while the key is valid. "Stops holding" says when the issuer cancels the key (7-04). A fact also stops holding when it
is not checked again in time (7-03). "For a company" limits a source or an evidence kind to a company (5.5-04, 5.5-05).

| Fact or identifier | Source | Freshness | Again | Stops holding when | Evidence kept |
| --- | --- | --- | --- | --- | --- |
| `business.country` | The tax portal login (`national`), or, for a company, its register through BRIS (`BRIS`) | 90 days | Every 90 days | Source `BRIS`: the register no longer holds the company. Source `national`: 7-03 (no login the portal accepted within 90 days), or the business ends the issuer's access to that portal account | `tax-portal-login` or, for a company, `business-register` |
| `business.tax_id` | The tax portal login (`national`), or, for a company, its register through BRIS (`BRIS`) where the country annex says the register number is the tax number | 90 days | Every 90 days | Source `BRIS`: the register no longer holds the company. Source `national`: 7-03 (no login the portal accepted within 90 days), or the business ends the issuer's access to that portal account | `tax-portal-login` or, for a company, `business-register` |
| `business.name`, `business.legal_form` | The tax registration or the tax portal login (`national`), or, for a company, its register through BRIS (`BRIS`) | 90 days | Every 90 days | The registered name or form changes (for a sole trader, the activity ends) | `tax-register`, `tax-portal-login` or, for a company, `business-register` |
| `business.euid` | The register's basic data through BRIS (`BRIS`), with the company's status: not closed, struck off or wound up | 90 days | Every 90 days | The register no longer holds the company, or its status becomes closed, struck off or wound up | `business-register` |
| `business.lei` | GLEIF's LEI data (`GLEIF`): entity status active, registration issued | 30 days | Every 30 days | The LEI is retired, annulled or merged | `lei` |
| `facts.vat_number_valid` (with `business.vat_id`) | VIES (`VIES`) | 1 day | Every 7 days | VIES answers "invalid" twice, at least 24 hours apart, or gives no "valid" answer for 30 days. "Service unavailable" is no answer | `vies` (the consultation number stays with the issuer, 5.6-01) |
| `facts.vat_scheme` | The tax authority's registration, read with the business's consent (`national`) | 30 days | Every 30 days | The scheme changes | `tax-register` |
| `facts.activity_registered_at_least_years` | The tax authority's start date of activity (`national`) | 30 days | Every 30 days | A read of the tax authority's record shows that the activity ended, or a later start date that makes the band smaller | `tax-register` |
| `facts.holder_identity_assurance` | A KYC provider that used a notified means of that level (`issuer_kyc`), or an EU wallet's PID (`eudi_wallet_pid`) | 365 days | When its result expires | The result is withdrawn or expires | `kyc` |
| `facts.tax_portal_access_proven` | The tax portal login (`national`) | 90 days | Every 90 days | 7-03 (no login to the portal account of `business.tax_id` that the portal accepted within 90 days), or the business ends the issuer's access to that account | `tax-portal-login` |
| `facts.invoiced_net_at_least_eur` (with `facts.volume_period`) | The issuer's ledger (`issuer_ledger`): the documents the issuer issued for the business and those its tax authority's records list for it, credit notes deducted, once those records of the period were read whole | When the period closes | When a document of the period changes | A credit note takes the sum below the stated value | `ledger` |

NOTE: A login the portal refused is no answer. The issuer cannot always tell a business that withdrew its access from a
fault on its own side (a lock its own retries caused, a page it could not read).

## Annex B (informative): example

`business-key-v0/example-claims.json` is the key of a Portuguese sole trader. It is made up: the name, numbers and
issuer are fictitious. A Portuguese issuer issued it after a VIES check, a tax portal login, a read of the tax
registration and a KYC check.

The file shows the claims after disclosure processing, with every disclosure shown. On the wire, the members of 6.2-01
are digests and travel as disclosures.

The Agent Permit example (`agent-permit-v0/example-claims.json`, an early draft) names this key. The Present example
(`present-v0/example.json`) carries the key in one call, signed with its holder key.

Two keys, sealed and decoded, are the first step of one made-up sale. One is a Portuguese sole trader's, the other a
German company's with no tax number (4-10). See [Examples, the Business Keys](https://openbusinesstrust.eu/spec/examples#key).

<!-- begin example key: made by spec/examples-in-text.mjs; never edit by hand -->

**As a person reads it.** Try it: [the Business Key tab](https://openbusinesstrust.eu/#try-key) of the OBT page.

| Field | Value |
| --- | --- |
| Country | `PT` · checked on 10 January 2027 from `PT-AT`, by a tax portal login |
| Legal form | `sole_trader` · checked on 10 January 2027 from `PT-AT`, by a tax portal login |
| Legal name | Marta Costa (not real) · checked on 10 January 2027 from `PT-AT`, by a tax portal login |
| Tax number | PT123456780 · checked on 10 January 2027 from `PT-AT`, by a tax portal login |
| VAT number | PT123456780 · checked on 10 January 2027 from `VIES`, by a VIES check |
| VAT number valid (VIES) | yes · checked on 10 January 2027 from `VIES`, by a VIES check |
| VAT scheme | `standard` · checked on 10 January 2027 from `PT-AT`, by a read of the tax register |
| Activity registered for at least (years) | 1 · checked on 10 January 2027 from `PT-AT`, by a read of the tax register |
| Identity of the account holder verified (eIDAS level) | `substantial` · checked on 8 January 2027 from `issuer_kyc`, by a KYC check |
| Access to the tax portal proven | yes · checked on 10 January 2027 from `PT-AT`, by a tax portal login |
| Issuer | https://issuer.example (`VATPT-000000000`) |
| Valid from / Valid until | 10 January 2027, 10:00 UTC to 10 January 2028, 10:00 UTC |
| Holder key | a public key, EC P-256: only the holder of its private key can show it |
| Status | place 4127 on the list at https://openbusinesstrust.eu/status/issuer-example/keys/1 |

**As software reads it** (the claims after disclosure processing, every disclosure shown; from `business-key-v0/example-claims.json`).

```json fold
{
  "iss": "https://issuer.example",
  "iss_reg_id": "VATPT-000000000",
  "vct": "https://openbusinesstrust.eu/vct/key/v0",
  "vct#integrity": "sha256-B0vaSoLj8DiRzR3lna4JvgtwBQ/oLNQbINs2D+odaNA=",
  "iat": 1799575200,
  "nbf": 1799575200,
  "exp": 1831111200,
  "cnf": {
    "jwk": {
      "kty": "EC",
      "crv": "P-256",
      "x": "f83OJ3D2xF1Bg8vub9tLe1gHMzV76e8Tus9uPHvRVEU",
      "y": "x_FEzRu9m36HLN_tue659LNpXW6pCyStikYjKIWI5a0"
    }
  },
  "status": {
    "status_list": {
      "idx": 4127,
      "uri": "https://openbusinesstrust.eu/status/issuer-example/keys/1"
    }
  },
  "obt": {
    "rev_id": "4701725362197956335",
    "business": {
      "country": "PT",
      "legal_form": "sole_trader",
      "name": "Marta Costa (not real)",
      "tax_id": "PT123456780",
      "vat_id": "PT123456780"
    },
    "facts": {
      "vat_number_valid": true,
      "vat_scheme": "standard",
      "activity_registered_at_least_years": 1,
      "holder_identity_assurance": "substantial",
      "tax_portal_access_proven": true
    },
    "checked": {
      "business.country": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:fhpGjU6dMdP5x-wh8ucPx5FK6C1zWeA-54Zlf0t390o"
        }
      },
      "business.legal_form": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:fhpGjU6dMdP5x-wh8ucPx5FK6C1zWeA-54Zlf0t390o"
        }
      },
      "business.name": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:fhpGjU6dMdP5x-wh8ucPx5FK6C1zWeA-54Zlf0t390o"
        }
      },
      "business.tax_id": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:fhpGjU6dMdP5x-wh8ucPx5FK6C1zWeA-54Zlf0t390o"
        }
      },
      "business.vat_id": {
        "as_of": "2027-01-10",
        "source": "VIES",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/vies/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:YLGO2_EJVdnxVKhwGzuUJg_6rp169MJCGOlVm0k3FVA"
        }
      },
      "facts.vat_number_valid": {
        "as_of": "2027-01-10",
        "source": "VIES",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/vies/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:YLGO2_EJVdnxVKhwGzuUJg_6rp169MJCGOlVm0k3FVA"
        }
      },
      "facts.vat_scheme": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-register/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:HdPvDmm2o68TipxzBR5OhtRG06fmI2zVsaSFa6FJMxA"
        }
      },
      "facts.activity_registered_at_least_years": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-register/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:HdPvDmm2o68TipxzBR5OhtRG06fmI2zVsaSFa6FJMxA"
        }
      },
      "facts.holder_identity_assurance": {
        "as_of": "2027-01-08",
        "source": "issuer_kyc",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/kyc/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:_thh69UsTZkHjlIgI1gJw0opZAidf05P5MH3p6Hzojk"
        }
      },
      "facts.tax_portal_access_proven": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:fhpGjU6dMdP5x-wh8ucPx5FK6C1zWeA-54Zlf0t390o"
        }
      }
    }
  }
}
```

<!-- end example key -->

## Annex C (normative): conformance statement

An issuer states, per version:

- the clauses it meets;
- the facts it states and, for each, its source and its "again" interval if shorter than Annex A.3's;
- the EU wallets it issues into and how (7-08); and
- where its status lists are hosted.

A checker states which steps of clause 8.2 it takes and its freshness policy per fact (8-05).

## Annex D (informative): mapping to EU law and standards

### D.1 eIDAS and ETSI

| Topic | Where |
| --- | --- |
| A Business Key is an electronic attestation of attributes (Art. 3(44)), not a qualified one (Art. 3(45)) | eIDAS Art. 3(44), (45); Arts. 45e to 45h |
| Its format and profile | ETSI TS 119 472-1 V1.2.1, as CIR (EU) 2026/1731 adapts it; HAIP 1.0 |
| Issued into an EU wallet on request | eIDAS Art. 45g(1) (7-08) |
| Data kept apart | eIDAS Art. 45h(1), (2) (7-08) |
| A qualified version, from an authentic source | eIDAS Art. 45d, Annex VI (10.4) |

### D.2 Business identifiers and registers

| EU piece | Status, 28 November 2026 | Covers sole traders | What the key does with it |
| --- | --- | --- | --- |
| BRIS and the EUID (Directive 2017/1132; Impl. Reg. 2021/1042) | In force | No | Carries the EUID; checks it in the register's free data |
| Partnerships in BRIS (Directive 2025/25) | Adopted; applies 31 July 2028 | No | The same, from that date |
| EU Company Certificate (Directive 2025/25 Art. 16b) | Adopted; applies 31 July 2028 | No | A future source for a company's facts (`eu_company_certificate`) |
| High-value datasets, companies (Impl. Reg. 2023/138) | In force since 9 June 2024 | No | An open source a country annex may name |
| LPID (Impl. Reg. 2024/2977) | In force | No (a person has a PID) | Shares its identifiers (4-09); never claims to be one (4-08) |
| European Business Wallets (COM(2025) 838) | Proposal, in trilogue | Yes | Reserves its identifier (4.4); never claims to be its credential |
| Beneficial-ownership registers (AMLD6) | Adopted; access by legitimate interest | No | Never states owners (4.3) |
| VIES (Reg. 904/2010 Art. 31) | In force | Yes, when VAT-identified | The source of `vat_number_valid` |


### D.3 Registers a key may not be built from

The registers set their own terms:

- VIES answers are passed on only as part of the business's own card (the VIES notice forbids other retransmission).
- The Portuguese company register (RNPC, IRN) needs IRN's written consent for reuse.
- The German, Dutch, Belgian, Italian and Spanish registers forbid or limit a parallel register.
- The open registers (Ireland CRO, France SIRENE, Norway) may be reused under their licences, with their credit line.

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 28 November 2026 | First normative text, from an outline of the formats and of a register of businesses. Against that outline: `activity_open` was never stated and the activity fact is a band (1, 3, 5 years); `identity` became the fact `holder_identity_assurance`; evidence carries a blinded digest, never a proof address; the agent keys a business allows moved to Part 2; `eu_id` split into `euid` and a reserved `eu_business_id`; facts are stated only when they hold (4-03). |
| v0 working draft | 28 November 2026 | After research on the EU's business identity: the EUID's reference and scope (companies now, partnerships from 31 July 2028, never sole traders) and its check through BRIS's free data; the Business Wallet proposal's identifier, issuers and state; clause 4.5 rewritten (no central EU register; LPID, the EU Company Certificate, the Business Wallet, beneficial owners); OBT-KEY-4-09 (the key's identifiers are the LPID's optional ones); the reserved sources `eu_company_certificate` and `eu_business_wallet`; Annex D.2 as a table. Annex B moved to `business-key-v0/example-claims.json` (one copy), with an early Agent Mandate example and a Present example beside it |
| v0 working draft | 30 November 2026 | 5.1-02 is no longer open: Part 0 principle C2 now says a checker refuses an unknown member, and a new member comes with a new version of the type. |
| v0 working draft | 2 December 2026 | The executive summary names every list a check reads over the network, as Part 3 does (was "offline. Only the status list needs the network"). Clause 12 and OBT-KEY-5.6-01 say what a fetch would show the issuer (which key is checked, and by whom), instead of "who checks". |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 3 December 2026 | Annex A.1 is no longer open: the JSON Schema (`business-key-v0/business-key-v0.schema.json`), the type metadata (`type-metadata.json`, served at the `vct` address; 5.2-02 now names clause 6.3, not 6.4) and the test vectors (`vectors.json`, from `cases.mjs`: the example, 5 valid variants, 32 broken copies). New rules for what the schema cannot say: 5.5-04 (each `source` is one its fact profile names; a national code is of `business.country`), 5.5-05 (each `evidence` index names an entry of a kind its profile keeps), 5.6-03 (a `provenance` is `stated` in version 0: a `tee_attested` one gives an address per check, which 5.6-01 forbids). 5.3-06: an EUID only for a company. 5.2-07 reads Part 3's rule as it is (63 random bits, not 64). 5.6-02 says who the verifier is when a qualified seal leaves `iss_reg_id` out (the seal certificate's `organizationIdentifier`). Annex A.3 names `business.country` in the row of `business.tax_id`: the country follows the tax number (5.3-01), so it has the same check. The example's evidence digests have the 43 characters of a SHA-256 in base64url, and the VAT scheme and the activity rest on a read of the tax registration (`tax-register`), as Annex A.3 asks, not on the portal login. |
| v0 working draft | 3 December 2026 | The evidence of a check now sits in the `checked` entry of its member (5.5, 5.6), so a hidden member hides its check (it was a top-level array that stayed visible: a hidden LEI or volume fact left its trace). The evidence now holds no time and no source reference (5.6-01: a VIES consultation number names the VAT number; an exact time picks the check out of a log). `verifier` is `by`, in any EN 319 412-1 form (5.6-02 could need an `NTR` one). New: 5.6-04 (the blinded digest), 5.1-04 (UTC; real dates; dates before 10000; the patterns' `$`) and 6.2-04 (a member and its entry are disclosed together). Clause 8.2 took Part 3's step 1, which refuses a KB-JWT, and lacked the digests, the claim rules and the type metadata: 8-01 is rewritten, and 8-07 checks `exp` and `by` against the seal certificate. Tightened: the country is an ISO code (the list is in the schema), and the name refuses invisible and direction-changing characters and edge spaces. Also tightened: `cnf.jwk` has exactly four members, `rev_id` at most 64 bits, an EUID only of its own State's register, a national source only of the annex's list, BRIS and the business register only for a company. Loosened: a tax identifier of 16 characters after its prefix (an Italian codice fiscale), an EUID as its register writes it, and a name from the tax registration (Annex A.3 contradicted itself). 4-03 and 5.4-08 no longer repeat the rows of 5.4, and 9-02 says `bits` = 1. 5.7-01 no longer takes Part 3 5.10-02 (a block comes with a new version). 4.3 and 5.4-04 agree, and 5.3-02 says a partnership without legal personality gets no key yet. The type metadata marks the M members mandatory, those a holder may hide included. The vectors: 10 valid variants and 65 broken copies, each refused by one rule only (the example's issue time is now after its checks, the company's EUID is the Portuguese register's `PTIRNMJ` form). |
| v0 working draft | 3 December 2026 | Clause 8.2 again checks the seal certificate's chain at the time of the check, revocation included, to an authority listed for keys (8-01, 10.1: a key has no time stamp). It refuses a 6.2-01 member in clear, other `_sd` counts and a duplicate member name, and 8-07 compares `iss_reg_id` with the certificate. 6.1-01, 8.1 and 8-04 say when a key carries a KB-JWT (shown by the business itself) and when not (carried by an agent with its mandate, or served by a directory). New: 5.1-05 (a rule reads a member only in its form); 6.2-02's fixed digest counts (7, 4, 9), so a count shows nothing hidden; 5.6-04's own blinding per key, so digests do not link keys. Also new: a VAT number's prefix is one VIES knows (5.3-05), and an issued key with the VIES fact has the VAT number. The name now refuses every code point of General Category Cc, Cf, Co, Cs, Zl and Zp and the noncharacters, but allows U+200C and U+200D. Its pattern names its spaces and no surrogate range (.NET and Java read those differently). An EUID and BRIS are now only for a State whose registers BRIS connects, and BRIS for `tax_id` only where Part 7 says the register number is the tax number (OBT-PT-6-02). Each source comes with the evidence kinds it gives (A.2). A.3 names each source's code and splits the country from the tax number. 5.1-04 names Python's `\Z`. The vectors: 12 valid, 78 broken (each refused by one rule, a schema refusal at one member), and 3 for the issuer's own check. |
| v0 working draft | 3 December 2026 | 5.2-02: once a key is issued under it, its type metadata file never changes (a change comes with a new `vct`), as Part 3 says for receipts. 5.1-05 is now kept by the check too: a member out of its form is read by no other rule (a lower-case tax identifier, LEI or EUID, a legal form in another case, a fraction of a second). The name also refuses every Default_Ignorable_Code_Point (variation selectors, the Hangul fillers, the combining grapheme joiner), the joiners U+200C and U+200D at either end, and a name with no letter or digit; a joiner sits only between two characters that are not joiners. New 6.4: the key digest (`obt-key:sha256:` and SHA-256 of the issuer-signed JWT), by which an Agent Mandate names a key. 8-02 takes Part 3's status step 8 and OBT-RCP-8-01 and 8-02; 8-04 reads "when the key carries a KB-JWT", and in OpenID4VP a key without one is refused; 10.1 says a seal certificate that is not qualified carries the VAT form, so 8-07 can compare it with `iss_reg_id`. Clause 12 says what keys of one business still share. That BRIS connects the State is checked under 5.5-04 (5.3-06 still names it, as the condition for an `euid`). 5.4-02 names the VAT Directive in full; A.3's EUID row reads plainly; 2.1 names RFC 7493; the text no longer points at internal documents (the research report, the registry plan, its decisions, a build step), and says where it names a country. The vectors: 13 valid, 92 broken (14 new: a VAT number with a prefix VIES does not know, a lower-case tax identifier, LEI, EUID and issuer number, a legal form in another case, a fraction of a second, an `iat` past the largest exact JSON integer, no `nbf`, a lone joiner, a Hangul filler, the combining grapheme joiner, a joiner at the end, two joiners side by side), 3 issued. |
| v0 working draft | 3 December 2026 | 7-03: a fact stops holding when it is not checked again in time, counted from its newest check, unless its profile names a longer time; a try with no answer, a refused portal login included, is not a check, since a refusal can come from the issuer's own side. Annex A.3: the portal facts stop holding 90 days after the newest accepted login, not at a refused one, and a BRIS source keeps its own event; a sole trader's form ends with its activity; the activity band also stops at a later start date that makes the band smaller; VIES also stops after 30 days with no "valid" answer. A.3's intro and a NOTE after its table say so. 7-09 keeps the date and outcome of each check again. The executive summary and the stale-fact row of clause 11 follow. |
| v0 working draft | 3 December 2026 | 7-07: a holder key reported lost is never bound again, for any business. 7-08: an issuer that gives keys to a business's own software still offers the EU wallet, and Annex C asks which wallets and how. 7-09: the check records are kept at least while the key is valid, then until the business's data is erased. 8-04: the checker's nonce is made for one presentation and accepted once. 9-01: bit 1 is a cancel, and a key that only reached its `exp` keeps 0. 9-02: key lists live under the folder's `keys/` on the OBT host. 9.6 moves to 9-03, where a key of a stopped issuer is not relied on once its shortest "again" interval has passed. 5.2-07 names the two rules it adds to Part 3's. Clause 11 and the summary follow. The History is in date order. |
| v0 working draft | 3 December 2026 | Who holds the key: the holder key is the business's own or one in software the business lets hold it (an agent's app); a KB-JWT proves who holds it, never authority, which an agent's mandate gives (the summary, the definition in clause 3, the roles, 6.1-01, 8.1, clause 11). 7-04: the key turns invalid within a day of the check, report or request that shows the change, and a request to cancel may count as a lost holder key. 7-07: a holder key whose key was cancelled as lost is not bound again while the issuer keeps that record. 10-01: **[open]** until Part 5 gives the issuer list per fact (an entry listed for keys covers every fact meanwhile); 8-05 points there. Small fixes: what 4.5's comparison is with, and a History row on 5.3-06. |
| v0 working draft | 3 December 2026 | 7-02: the holder proves possession (not "the business"), and each nonce is made for the single business that asked. A proof over the nonce is accepted only in that business's ask. |
| v0 working draft | 3 December 2026 | 8-02: the status list's signer is checked for revocation (Part 3 OBT-RCP-9.3-04). A list signed by a revoked certificate gives no status, and the key is "do not rely". 10.1: a checker that can fetch reads the authority's own CRL too. Clause 11: a lost holder key is not bound again while the issuer keeps the record (it said "never", which 7-07 does not promise), and the business ends the software's access. 9-03 is **[open]** until checkers accept the standby key. Annex A.1 names the country annex's key rules among a checker's own. The vectors: 13 valid, 93 broken (the 93rd: a Portuguese company's form from the tax authority, Part 7 OBT-PT-6-03). |
| v0 working draft | 3 December 2026 | Annex A.3's portal rows also stop when the business ends the issuer's access to the portal account (it said "only" 7-03). 5.3-01: `country` is where the business is registered for tax. 7-02: software signs a proof only over a nonce it fetched itself. 7-05: a stronger key needs a new holder key. Example tax numbers fail their check digit (`PT500000001`, `PT123456780`), and the example person is marked not real. |
| v0 working draft | 3 December 2026 | 9-03: a key of a stopped issuer gets "do not rely" once its last list expires, as the reference checker answers (it said "not valid"). A key's status list is checked as Part 3 9.3-02 and 9.3-03 now say (the pin, the identifier, the key's `iss` among the list certificate's origins). |
| v0 working draft | 3 December 2026 | OBT-KEY-9-03: a key of a stopped issuer whose seal has expired is not valid at the chain (a key is checked at the current time), not "do not rely". The clause no longer says otherwise. |
| v0 working draft | 3 December 2026 | The agent model of Part 2 (6.1-01, 6.4-01, 8.1, the summary, clause 4, clause 12): what the holder signs with the holder key is the business's act, within the business's private mandate, which is never shown. An agent outside the business's software shows an Agent Permit. |
| v0 working draft | 3 December 2026 | Annex A: the yearly sales count the documents the tax authority's records list for the business (not only those imported), once those records of the period were read whole. |
| v0 working draft | 4 December 2026 | OBT-KEY-6.4-01: the key digest is the SHA-256 of the issuer JWT's signing input (its header and payload), no longer of the whole JWT, so a signature in its second valid form names the same key. The digest of every key changes. |
| v0 working draft | 4 December 2026 | OBT-KEY-6.1-01: a key published beside a standing deal step (Part 11 OBT-TRM-7-05) carries no KB-JWT, and proves only its facts. |
| v0 working draft | 4 December 2026 | OBT-KEY-6.1-01: a key carried beside an Agent Permit carries no KB-JWT (Part 4 OBT-PRS-4.1-02). A key served by a directory or published beside a standing step may carry none. |
| v0 working draft | 5 December 2026 | 6.1-01: a key handed on in a parts file beside a part note (Part 11 clause 8.8) carries no KB-JWT; the note names it by digest. A key published beside a standing step carries none, as Part 11 OBT-TRM-6.4-03 says. |
| v0 working draft | 5 December 2026 | Foreword: the list of parts names Part 12, Track Record. |
| v0 working draft | 7 December 2026 | 5.3-06, an **[open]** point: a company in a register outside BRIS has no member for its register number in version 0. |
| v0 working draft | 7 December 2026 | 6.1-01: a checker refuses a key that carries a KB-JWT beside an Agent Permit, beside a standing deal step or in a parts file (`key_binding`). Beside a deal step, the checker reads a KB-JWT's form only and does not apply 8-04. 5.2-08 (new): `_sd_alg` is `sha-256` or absent (then SHA-256). 8-04: the KB-JWT's header and the key as sent are the shared rules of Part 3 clause 8.3. |
| v0 working draft | 7 December 2026 | Erratum, through 6.1-02: a key's header holds exactly `typ`, `alg`, `x5c` and `iat` (Part 3 OBT-RCP-6.1-02), and a key list's exactly `alg`, `typ` and `x5c` (Part 3 OBT-RCP-9.3-01). A checker refuses another member. |
| v0 working draft | 7 December 2026 | Annex B: the example key as a card (each member by its type metadata label) and as JSON. It is made by `spec/examples-in-text.mjs` from the example files, so it never drifts from them. |
| v0 working draft | 7 December 2026 | Executive summary, 8.1 and clause 11 (an agent claims to act for a business): "what the holder signs is the business's act" is withdrawn. Whether what the holder signs binds the business is for the law of the deal (Part 11, OBT-TRM-4-05). |
| v0 working draft | 7 December 2026 | `holder_identity_assurance` (5.4-04, Annex A.2): `substantial` or `high` only for an identity verified with an EU wallet's PID or a means of a scheme notified under eIDAS Art. 9(1), the only means with an eIDAS level (Art. 8(1)). A KYC check by other means is not stated as this fact. |
| v0 working draft | 7 December 2026 | Executive summary: the issuer checked each fact it states, against the source it names (it said "checked the business", more than a key states). |
| v0 working draft | 7 December 2026 | 4-10, new: a business of a State whose annex names no national source for keys (every State but Portugal) has no checked tax identifier. So its key carries none, and an issued key carries a VAT number, an EUID or an LEI instead. The rule is Part 3 OBT-RCP-4-05's counterpart (Part 7 OBT-ANX-6-02). `tax_id` is C in 5.3 and in 4.4, so the type metadata no longer marks it mandatory (6.4): its `vct#integrity` moves. Annex A.1: the issuer's own check asks for `tax_id` or the EU identifier. |
| v0 working draft | 7 December 2026 | 10-01: a key issuer's service names its facts (Part 5 OBT-REG-5-05, `OBTFacts`). 10-01 is open only for version 0's `issuers.json`, which does not name them yet. |
| v0 working draft | 8 December 2026 | 10-01: a fact the issuer's service on the signed list does not name is not relied on (`factsNotListed`, Part 6 step `listed_facts`). The verdict and the other facts do not move. |
| v0 working draft | 8 December 2026 | Clause 8: a key does not state that the business pays the VAT it charges or files its returns. |
| v0 working draft | 8 December 2026 | 6.2-01: a receiver may say which hidden members it needs (Part 4 4.4, version 1 draft); the business decides what it shows. |
| v0 working draft | 11 December 2026 | 5.1-06 (new), 5.1-01 (Part 3 OBT-RCP-5.1-10 does not apply: 5.1-06 gives a key's levels), 5.7-01 (a country block is a member of `obt`), Annex A.1 and B: the key's claims are in two levels (Part 0 clause 9.1). The registered, SD-JWT VC and ETSI TS 119 472-1 claims are at the top level. `rev_id`, `business`, `facts` and `checked` are in `obt`, with the hidden members' digests one level down. The key's schema, type metadata (`vct#integrity` pins the new file), example and claim vectors are in that form. No version number changes. |
| v0 working draft | 12 December 2026 | 6.2-05 (new): the issuer makes exactly one disclosure for each hidden member (Part 3 OBT-RCP-6.3-05), and no object of the key but `business`, `facts` and `checked` holds a digest. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind: design, waits, build or country (Part 0). |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: the note under the 5.3 table says `tax_id` is in every key issued to a business whose country annex names a source for keys (5.3-04, 4-10), no longer in every key. |
| v0 working draft | 13 December 2026 | Annex A.1: a date of a key (`iat`, `nbf`, `exp`) is before 10000-01-01 in the schema too (at most 253402300799), as 5.1-04 says. The check keeps its own line for the bound, for a date that sits in `obt`: the schema refuses such a date at `obt`, not at the date. A valid key of the last second and three broken copies, one for each date, hold the bound. The schema is new, so the type metadata is new too (`obt_schema#integrity`): `vct#integrity` is `sha256-B0vaSoLj8DiRzR3lna4JvgtwBQ/oLNQbINs2D+odaNA=`. The example, the claim vectors and every fixture that holds a key are made again. No version number changes. |
| v0 working draft | 14 December 2026 | 5.1-05 names Part 3 OBT-RCP-5.1-12 for when a member is out of its form (it applied by 5.1-01): a member that sits only at the other level is out of its form, and of a `business` or `facts` out of its form no member is read as absent. The reference checker reads a key so (it read a date that sat only in `obt` in place of the top level's, and read the members of a `business` of another type as absent). No vector's answer moves. |
| v0 working draft | 15 December 2026 | Editorial: 10-04 names who lists a business (the issuer, which pushes the entry, 10-05) and who serves the listing (the directory). 5.1-05 is in plainer words, and 5.1-06 names the country block of 5.7-01 among the members of `obt`. No rule changed. |
| v0 working draft | 17 December 2026 | 9-03: the OBT standby key is built (Part 3 clause 9.6). A key of a stopped issuer is "valid as of the last list" (`as_of_last_list`) for 7 days after the stop, then "do not rely" (`issuer_stopped`). It said "its shortest 'again' interval (Annex A.3, or the issuer's shorter one) since the last list". A checker cannot read an issuer's shorter interval or the time of the last list. So the rule now names one time: the shortest interval of Annex A.3, from the stop that the issuer list states. The key's chain is checked against the anchor of the stop that it reaches, at the current time, with the policies and the facts of its last `granted` status. Trust anchors in hand that still name the issuer are not read for it. A key issued after the stop, or sealed by a certificate that begins after it, is not relied on. 9-02 names `permits/`. The open point is closed. |
| v0 working draft | 17 December 2026 | 8-02: a key whose seal certificate began before a withdrawal of the service that vouches for it is "do not rely" (`issuer_withdrawn`, Part 5 OBT-REG-6-04). This holds also after a stop or a new grant (while the service is withdrawn, "signed by an unknown issuer"). |
| v0 working draft | 18 December 2026 | Annex B: a new line points to the examples page (`obt-examples.md`). There, two keys (a Portuguese sole trader's, and a German company's with no tax number) are the first step of one made-up sale. |
| v0 working draft | 18 December 2026 | 4-10, 5.3-04 and Annex A.2: a State has a national source for keys when Annex A.2 holds its code (version 0: Portugal's `PT-AT`), not when its country annex names one, so Spain's `ES-AEAT` (Part 7 OBT-ES-6-01) waits for a later version of this Part. The reference code and the key vectors already read it so (a key with `ES-AEAT` is refused by 5.5-04). |
| v0 working draft | 18 December 2026 | 9-03: as before, now said plainly: the 7 days run from the start of the `stopped` status (the `ListIssueDateTime` of the first issuer list that states it). "A checker shall check the key's chain", "A checker shall not read, for that key" and "an issuer that has stopped for keys shall issue no key" (no modal before). 8-02: the withdrawal is the start of a `withdrawn` status that the issuer list in hand states for the service, in its `ServiceStatus` or its `ServiceHistory`, whatever its start (Part 5 OBT-REG-6-04). |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 20 December 2026 | 6.1-01: version 1 (draft), a key sent by its holder in a copy of a note (Part 4 OBT-PRS-5.1-12) carries no KB-JWT, and a checker refuses one that carries one there. A key handed as issued to the runner of the issuer test (Part 6 OBT-CHK-7.5-06) carries none either. |
