# OBT Part 1: Business Key

**Version:** v0 working draft, 28 November 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code and schemas under Apache 2.0 (Part 9). The editors' company seeks no
patent on what this document describes (decision of 28 November 2026). Part 9 gives the royalty-free promise of every
contributor (Regulation (EU) No 1025/2012, Annex II).

## Foreword

This document is Part 1 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Mandate, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references. It follows the skeleton of ETSI technical specifications so
that it can be taken up as it stands.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- A Business Key is a signed card that a business holds and shows.
- Its issuer checked the business first, and signs the card with its company seal.
- It states who the business is (country, legal form, name, identifiers) and facts such as "VAT number valid". Each
  fact has its date and its source.
- It never states a score, a rating, a risk band or a turnover figure.
- The business's own key is bound into it. So only the business can show it as its own.
- Anyone can check it for free, without asking the issuer. Only the status list, the revocation list of the
  certification authority and, once, the type metadata need the network.
- The issuer cancels it when a fact stops holding, or when the business leaves.
- A sole trader is a person. Their name and tax numbers are hidden until they choose to show them.
- It is not the EU's legal person identification data and not a qualified attestation. It carries the EU's business
  identifiers, so a checker can match it with them (clause 4.5).

## Introduction

An AI agent that deals with a business needs two answers before it buys, sells or pays: is this business real, and is
it the business it says? Today the agent reads a website, or asks each national register and VIES on its own. A
Business Key gives the answer as signed data: facts an issuer checked, each with its date and its source, held by the
business and shown with the business's own key. The Agent Mandate (Part 2) hangs from it: an agent acts for the
business whose Business Key its mandate names. The Compliance Receipt (Part 3) states what was decided on one
document; the Business Key states who the business is.

## 1 Scope

The present document specifies the Business Key: its data model (clause 5), its encoding (clause 6), its issuance
(clause 7), its presentation and checking (clause 8), its status (clause 9), its trust anchors (clause 10), and the
fact profiles that say how each fact is checked (Annex A.3).

Version 0 covers a key that an issuer issues to a business that is its own customer, after its own checks. The
business is a natural person who carries on an economic activity in their own name (a sole trader) or a legal person.
Version 0 does not cover:

- who may sign or act for the business (the Agent Mandate, Part 2, and a qualified profile, clause 10.4);
- a key about a business that is not the issuer's customer, or a key made from a register the issuer may not reuse
  (Annex D.3);
- the business's owners, beneficial owners or officers (clause 4.3).

The rules of a country (its legal forms, its national identifiers, its registers) are in that country's annex
(Part 7). The present document names no country in a normative rule.

## 2 References

### 2.1 Normative references

- [1] to [8], [12], [13] and [15]: as in Part 3 clause 2.1 (ETSI TS 119 472-1 V1.2.1; RFC 9901 and SD-JWT draft 22;
  SD-JWT VC drafts 13 and 27; Token Status List drafts 14, 20 and 21; HAIP 1.0; RFC 3161; RFC 5280; RFC 7515, 7518,
  8259, 3339, 4648; eIDAS; JAdES; CIR (EU) 2024/2977 and 2024/2979 as amended by CIR (EU) 2026/1731).
- [16] IETF RFC 7800: "Proof-of-Possession Key Semantics for JSON Web Tokens" (`cnf`), and RFC 7638 (JWK thumbprint).
- [17] OpenID for Verifiable Credential Issuance 1.0 (the proof of possession at issuance).
- [18] OpenID for Verifiable Presentations 1.0.
- [19] ISO 17442-1:2020: "Financial services - Legal entity identifier (LEI)".
- [20] Directive (EU) 2017/1132, Art. 16 (the European unique identifier, EUID) and Art. 19(2) (the basic company data
  free of charge through BRIS), and Commission Implementing Regulation (EU) 2021/1042, Annex point 9 (the EUID's format,
  compliant with ISO 6523: country code, register identifier, registration number, an optional verification digit).

### 2.2 Informative references

- [i.1] Regulation (EU) 2016/679 (GDPR).
- [i.2] OBT Parts 0, 2 to 9; the OBT glossary (A2); the business registry plan.
- [i.3] Proposal for a Regulation on European Business Wallets, COM(2025) 838 final, procedure 2025/0358(COD): the
  Council's general approach of 9 June 2026, the Parliament's mandate of 7 October 2026, trilogues since October
  2026; not law on 28 November 2026 (`research/H-eu-business-identity-2026-11-28.md` 1.5).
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
- **holder key:** the key pair the business holds. Its public key is in `cnf`.
- **fact:** one statement about the business, with one value, that the issuer checked.
- **fact profile:** the rule for one fact: its values, its sources, how fresh its check is at issuance, how often the
  issuer checks it again, when it stops holding, and the evidence the issuer keeps (Annex A.3).
- **evidence:** the record of one check: its type, who made it, when, and a blinded digest of its proof.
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
- **Business (holder):** holds the key and its holder key, and shows the key with a key binding.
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

A key does not state: a score, a rating, a risk band or a credit opinion; a turnover figure (a volume fact is a yes
over a threshold, and only when the business chose to show it); that the business is "active" or "open" (an issuer sees
a registration, not that the business still trades); who may act for the business (Part 2); the business's owners,
beneficial owners or officers; or any fact about another person.

| Id | Requirement |
| --- | --- |
| OBT-KEY-4-01 | A key is not an identification or verification of the business, its owners or its officers for anti-money-laundering purposes [i.5]. It shall not be issued, presented or relied on as one. |
| OBT-KEY-4-02 | A key shall state no fact on the word of a party other than the business itself, a public register or the issuer's own check. A seller's, a customer's or another business's statement about the business is never a source. |
| OBT-KEY-4-03 | A key shall state only facts of Annex A.3, and only the values their profiles allow. A fact is stated only when it holds: a key never states that a fact is false. |

### 4.4 The identifiers of a business

| Identifier | Who has one | In the key | Checked by |
| --- | --- | --- | --- |
| National tax identifier | Every business | `business.tax_id` (mandatory) | The tax authority's portal (the business's own login) or a register |
| VAT identification number | A business identified for VAT (Directive Art. 214) | `business.vat_id` (conditional) | VIES |
| EUID | A limited-liability company or its branch in a register connected to BRIS; a partnership from 31 July 2028 (Directive (EU) 2025/25). Never a sole trader [20] | `business.euid` (conditional) | The register's free basic data through BRIS (Directive 2017/1132 Art. 19(2)); from 31 July 2028 also the EU Company Certificate [i.7] |
| LEI | A business that has one | `business.lei` (conditional) | The LEI data of the Global LEI Foundation |
| The identifier of the Business Wallet proposal | Proposed only: the EUID where the business has one; for a business without one (a sole trader), a unique identifier that a Commission implementing act will define, created on the business's request (COM(2025) 838 Art. 9, Council text) [i.3] | Reserved: `business.eu_business_id`, not used in version 0 | **[open]**: until the regulation and its implementing act exist |
| The issuer's own customer number | - | Never | - |

| Id | Requirement |
| --- | --- |
| OBT-KEY-4-04 | Each identifier shall be in its canonical form: a tax identifier and a VAT number with their country prefix, upper case, with no spaces or separators (as Part 3 OBT-RCP-5.4-05); an EUID as BRIS writes it; an LEI as its 20 characters, upper case. |
| OBT-KEY-4-05 | A key shall state only an identifier the issuer checked. Each one has its entry in `checked` (clause 5.5). |
| OBT-KEY-4-06 | A key shall never carry an identifier that only the issuer uses (a customer number, an account id, a pseudonym): it would link every presentation to the issuer's records. |

### 4.5 The Business Key and the EU's business identity

The EU builds no central register of all businesses. It connects the national registers, which stay the authentic
sources (BRIS for companies, the beneficial-ownership registers, the insolvency registers, VIES for VAT numbers), and
it adds signed evidence that a national register issues. A Business Key sits beside four pieces of that work
(`research/H-eu-business-identity-2026-11-28.md`):

- **Legal person identification data (LPID) [i.8]:** issued into EU wallets by a Member State or on its behalf. It
  names a legal person by its current legal name and a unique identifier; a VAT number, a tax reference number, an EUID
  and an LEI are optional. It does not cover a sole trader as a business: a sole trader is a natural person, with a
  person identification.
- **The EU Company Certificate [i.7]:** from 31 July 2028, a register-signed, wallet-compatible proof of a company
  (name, legal form, number, EUID, status, representatives), accepted in every Member State. Not for sole traders.
- **The European Business Wallet [i.3], proposed:** a wallet for every economic operator, sole traders included. Its
  owner identification data may be issued only by a qualified trust service provider, a public body responsible for
  an authentic source, or the Commission (Art. 8). It reuses the EUID and creates an identifier only where there is
  none (Art. 9). Its directory is open to wallet owners and providers only (Art. 10). The proposal would also make the
  EU wallet one for natural persons only (Art. 20), moving legal persons to the Business Wallet.
- **Beneficial owners [i.9]:** not public since the Court's judgment of 22 November 2022; open to authorities,
  obliged entities and persons with a legitimate interest. A Business Key never states them (4.3).

A Business Key is an electronic attestation of attributes (eIDAS Art. 3(44)), not a qualified one, in the EU wallet
format. It
adds what those two do not state: the VAT status, the age of the activity, the checks behind each fact and their dates,
and the same card for a sole trader as for a company.

| Id | Requirement |
| --- | --- |
| OBT-KEY-4-07 | Where the business has an EU identifier (an EUID, or later the European business identifier), the key shall carry it when the issuer checked it, so a checker can match the key with an LPID or a business wallet credential by identifier, never by name. |
| OBT-KEY-4-08 | A key shall never state or suggest that it is an LPID, a Business Wallet credential, an EU Company Certificate or an official register extract. |
| OBT-KEY-4-09 | The identifiers a key carries (clause 4.4) are the optional identifiers of the LPID [i.8] (a VAT number, a tax reference number, an EUID, an LEI). So a key and an LPID, a Business Wallet credential or an EU Company Certificate of the same business can be matched by one of them. |

## 5 Data model

### 5.1 General rules

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.1-01 | Part 3 clause 5.1 applies with "receipt" read as "key", except as clause 5.3 says for `business.name`. |
| OBT-KEY-5.1-02 | A checker shall refuse a key with a member the present document does not define. [SEC] A new member comes with a new version of the type (Part 0 principle C2, as Part 3 OBT-RCP-5.1-02). |
| OBT-KEY-5.1-03 | A member that is absent states nothing. A checker shall never read an absent fact or identifier as false. |

### 5.2 The frame

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `iss`, `iss_reg_id` | C | OBT-KEY-5.2-01 | As Part 3 OBT-RCP-5.2-01 and its clause on `iss_reg_id`. |
| `vct` | M | OBT-KEY-5.2-02 | `https://openbusinesstrust.eu/vct/key/v0`, with `vct#integrity` (clause 6.4). |
| `iat`, `nbf` | M | OBT-KEY-5.2-03 | `nbf` equals `iat`. |
| `exp` | M | OBT-KEY-5.2-04 | At most 366 days after `iat`, and not after the end of the seal certificate's validity. |
| `cnf` | M | OBT-KEY-5.2-05 | `jwk`: the holder key's public key [16], EC P-256 [5]. |
| `status` | M | OBT-KEY-5.2-06 | `status_list` only (Part 3 clause 9.1), into a list of keys (clause 9). |
| `rev_id` | M | OBT-KEY-5.2-07 | As Part 3: at least 64 random bits, never derived from the status index. |

### 5.3 `business`

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| `country` | M | OBT-KEY-5.3-01 | ISO 3166-1 alpha-2: the State whose national tax identifier the key states, where the business has its registered office or, for a sole trader, its principal place of business. |
| `legal_form` | M | OBT-KEY-5.3-02 | `sole_trader`, `company` (a legal person entered in a business register) or `other_legal_person` (a legal person in no business register: an association, a foundation, a public body). The national legal form is in the country block (clause 5.7). |
| `name` | M | OBT-KEY-5.3-03 | The legal name: a company's as in its register; a sole trader's full name as in their tax registration. Unicode NFC, 1 to 200 characters, no control character. It is the only text member: a checker shall show it as data and never act on it. [SEC] |
| `tax_id` | M | OBT-KEY-5.3-04 | The national tax identifier (clause 4.4). |
| `vat_id` | C | OBT-KEY-5.3-05 | The VAT identification number, present only with `facts.vat_number_valid`. It may equal `tax_id`. |
| `euid` | C | OBT-KEY-5.3-06 | The EUID [20]. |
| `lei` | C | OBT-KEY-5.3-07 | The LEI [19]. Its two check digits shall be right (ISO 7064 MOD 97-10). |

### 5.4 `facts`

Each fact is one member with one plain value, so a proof can show one fact by name. Version 0 has these facts; Annex
A.3 gives each one's profile.

| Member | Values | Id | Meaning |
| --- | --- | --- | --- |
| `vat_number_valid` | `true` | OBT-KEY-5.4-01 | VIES confirmed `business.vat_id` as valid on the date in `checked`. |
| `vat_scheme` | `standard`, `sme_exempt` | OBT-KEY-5.4-02 | The business charges VAT under the normal rules, or is exempt as a small enterprise (Directive Art. 284). |
| `activity_registered_at_least_years` | `1`, `3`, `5` | OBT-KEY-5.4-03 | The tax authority's record shows the activity registered at least that many years before `iat` (the largest value that holds). |
| `holder_identity_assurance` | `substantial`, `high` | OBT-KEY-5.4-04 | The issuer verified the identity of the natural person who controls the business's account with it, at that eIDAS level of assurance (eIDAS Art. 8). |
| `tax_portal_access_proven` | `true` | OBT-KEY-5.4-05 | The business proved access to the tax authority's portal account of `business.tax_id`. |
| `invoiced_net_at_least_eur` | `10000`, `50000`, `100000`, `250000`, `1000000` | OBT-KEY-5.4-06 | The net amount the business invoiced in `volume_period`, credit notes deducted, reached at least that amount in euro (the largest value that holds). Present only when the business chose to show it. |
| `volume_period` | `YYYY` | OBT-KEY-5.4-07 | The closed calendar year `invoiced_net_at_least_eur` counts. Present exactly when that fact is. |

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.4-08 | No fact shall be stated that Annex A.3 does not list, and no value its profile does not allow. In particular no score, rating, band of risk, turnover figure, "active" or "open". |

### 5.5 `checked`

An object with one entry per stated member of `business` and `facts`, keyed by its path (for example
`"business.tax_id"`, `"facts.vat_number_valid"`). Each entry:

| Member | Presence | Requirement |
| --- | --- | --- |
| `as_of` | M | The date of the check that the key states (clause 5.1). |
| `source` | M | A code of Annex A.2: `VIES`, `GLEIF`, `BRIS`, `issuer_kyc`, `issuer_ledger`, `eudi_wallet_pid`, or a national source code of the country annex (for example `PT-AT`). |
| `evidence` | C | The index of the entry in `evidence` that records the check, when the profile keeps one. |

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.5-01 | Every member of `business` and `facts` that the key states shall have exactly one entry in `checked`, and `checked` shall have no other entry. |
| OBT-KEY-5.5-02 | `as_of` shall be within the fact profile's freshness before `iat` (Annex A.3). |
| OBT-KEY-5.5-03 | The entry of a disclosable member shall be disclosable too (clause 6.3). |

### 5.6 `evidence`

An array. Each entry records one check:

| Member | Presence | Requirement |
| --- | --- | --- |
| `type` | M | `https://openbusinesstrust.eu/evidence/<kind>/v0`, a kind of Annex A.2. |
| `verifier` | M | Who made the check, in the form of `iss_reg_id`. In version 0, the issuer. |
| `time` | M | When the check was made (clause 5.1). |
| `proof_digest` | M | `blinded-sha256:` and the base64url of SHA-256 over a random blinding of at least 128 bits and the record the issuer keeps (as Part 3 clause 5.7). |
| `reference` | C | The source's own reference for the check, where it gives one (for example the VIES consultation number). |
| `provenance` | C | As Part 3 clause 5.7.3: an attested check. |

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.6-01 | An evidence entry shall carry no address a checker would fetch: a proof page would tell the issuer which key is checked, and by whom. [PRIV] |
| OBT-KEY-5.6-02 | In version 0 every `verifier` shall equal `iss_reg_id`. |

### 5.7 Country blocks

| Id | Requirement |
| --- | --- |
| OBT-KEY-5.7-01 | A country block may appear at the top level only, for `business.country`, and only when that country's annex defines a block for keys. Part 3 OBT-RCP-5.10-02 and -03 apply. **[open]**: no annex defines one in version 0; the Portuguese annex's block (the national legal form, a company's CAE codes) comes with build step R1. |

## 6 Encoding

### 6.1 Format

| Id | Requirement |
| --- | --- |
| OBT-KEY-6.1-01 | A key shall be an SD-JWT VC [3] in the compact form of RFC 9901 [2]. As stored and as issued it carries no KB-JWT; as presented it does (clause 8.1). |
| OBT-KEY-6.1-02 | Part 3 OBT-RCP-6.1-02 to -04 and clause 6.2 apply. |

### 6.2 Selective disclosure

| Id | Requirement |
| --- | --- |
| OBT-KEY-6.2-01 | `business.name`, `business.tax_id`, `business.vat_id`, `business.euid`, `business.lei`, `facts.invoiced_net_at_least_eur` and `facts.volume_period`, and their `checked` entries, shall always be selectively disclosable. No other member shall be. |
| OBT-KEY-6.2-02 | Part 3 OBT-RCP-6.3-02 (salts) and -03 (decoys) apply. |
| OBT-KEY-6.2-03 | The issuer shall give the business the key with every disclosure. |

### 6.3 Type metadata

The type metadata file has the members Part 3 clause 6.4 lists. Its `claims` shall say `sd` = `always` for the members
of OBT-KEY-6.2-01 and `never` for every other. The file shall state at least: the facts and their meaning; for each
fact, how often the issuer checks it again (Annex A.3); that an absent fact states nothing; that the key states no
score; that it is not an AML identification, an LPID or a register extract (4-01, 4-08); that a status value a
checker does not know means "do not rely".

## 7 Issuance

| Id | Requirement |
| --- | --- |
| OBT-KEY-7-01 | The issuer shall issue a key only to its own customer, after it checked each stated member as its fact profile requires. |
| OBT-KEY-7-02 | The business shall prove possession of the holder key at issuance, by a proof over the issuer's fresh nonce [17]. The issuer shall put that key in `cnf`. |
| OBT-KEY-7-03 | While a key is valid, the issuer shall check each fact again at least as often as its profile says. |
| OBT-KEY-7-04 | When a fact stops holding (its profile says when), when the business stops being the issuer's customer, or when the business reports its holder key lost, the issuer shall set the key's status to invalid within one day. It may then issue a new key with the facts that still hold. |
| OBT-KEY-7-05 | A change that makes a fact stronger (a VAT registration, a new band) needs no cancellation: the issuer may issue a new key, and the old one stays valid until it ends. |
| OBT-KEY-7-06 | Each key shall get a fresh status index (Part 3 clause 9.4). |
| OBT-KEY-7-07 | An issuer shall not have two valid keys with the same holder key. A business may hold several keys at once: from several issuers, or one per holder key. |
| OBT-KEY-7-08 | Part 3 OBT-RCP-7-08 (issuance into an EU wallet) and -09 (data kept apart, eIDAS Art. 45h) apply. [PRIV] |
| OBT-KEY-7-09 | The issuer shall keep each check's record and its blinding for as long as it keeps the key's status. [PRIV] |

## 8 Presentation and checking

### 8.1 Presentation

A business shows its key with a KB-JWT signed by its holder key, whose `aud` names the checker, whose `nonce` is the
checker's, and whose `sd_hash` covers what it shows. It drops the disclosures the checker does not need. In a machine
call the key travels in OBT Present (Part 4). A key shown without a KB-JWT proves facts about a business, but not that
the one who shows it is that business.

### 8.2 The check

A checker shall take these steps, and shall rely on the key only when all pass:

| Id | Requirement |
| --- | --- |
| OBT-KEY-8-01 | Steps 1 to 3 of Part 3 clause 8.2 (the size limit, the signature and the seal certificate's chain to an anchor of clause 10) apply. |
| OBT-KEY-8-02 | The status is valid (clause 9). |
| OBT-KEY-8-03 | `nbf` is not after now and `exp` is after now. |
| OBT-KEY-8-04 | When the checker needs to know that it deals with the business itself: the KB-JWT is signed by the `cnf` key, its `aud` is the checker, its `nonce` is the checker's own, its `iat` is within 300 seconds of now, and its `sd_hash` is right. |
| OBT-KEY-8-05 | For each fact the checker relies on: the issuer is on the issuer list for that fact (Part 5), and its `as_of` meets the checker's own policy. |
| OBT-KEY-8-06 | A checker shall match a business by identifier only, never by name. A missing key, fact or identifier means "not stated", never "false" or "fake". |

## 9 Status

| Id | Requirement |
| --- | --- |
| OBT-KEY-9-01 | Keys shall have their own status lists, apart from receipts. Each key has one bit: 0 valid, 1 invalid. An invalid key never becomes valid again. |
| OBT-KEY-9-02 | Part 3 clauses 9.3 (the status list token), 9.4 (indexes), 9.5 (hosting) and 9.6 (when an issuer stops) apply. |

## 10 Trust anchors

### 10.1 The seal

Part 3 clause 10 applies: the issuer's seal certificate, found through `x5c` only.

### 10.2 Who may state which fact

| Id | Requirement |
| --- | --- |
| OBT-KEY-10-01 | The issuer list (Part 5) shall name, for each fact profile, the issuers that may state that fact. A checker shall rely on a fact only from an issuer listed for it. |
| OBT-KEY-10-02 | An issuer joins the list for a fact by a self-assessment against its profile. OBT samples the keys it publishes. A third-party audit comes with qualified status. |

### 10.3 The directory

| Id | Requirement |
| --- | --- |
| OBT-KEY-10-03 | A directory (Part 5) answers by one exact identifier (`tax_id`, `vat_id`, `euid` or `lei`), never by name, never a list. For an identifier it does not hold it answers "unknown to OBT", with the official source to ask (for a VAT number, VIES). |
| OBT-KEY-10-04 | A company is listed unless it turns listing off; a sole trader is listed only when they turn it on (decision R-1). A listing serves the key's issuer-signed JWT with only the disclosures the business chose to list, and the key's status. |
| OBT-KEY-10-05 | Each issuer pushes signed entries; the directory stores and serves them and cannot change them (decision R-4). Two issuers' entries for one business stay apart; no entry replaces another. |

### 10.4 The qualified profile (not version 0)

A qualified profile would let a QTSP issue the key as a qualified electronic attestation of attributes, its facts
checked against an authentic source (eIDAS Art. 45d and Annex VI), and add who may represent a company. It changes the
seal to a qualified one and names the authentic source of each fact. It is not specified in version 0.

## 11 Security considerations [SEC]

| Threat | Control |
| --- | --- |
| A look-alike business ("Beispiel GmbH" and "Beispiel GmbH & Co") | Match by identifier only (8-06); the directory never answers by name (10-03) |
| An agent claims to act for a business and shows its key | The key alone does not say who acts; the KB-JWT proves the holder key, and Part 2 proves an agent's mandate |
| A stolen holder key | The business reports it; the key is cancelled within one day (7-04) |
| A fact that went stale | Each fact has its date; the issuer checks again at the profile's interval and cancels when it stops holding (7-03, 7-04) |
| Words in the name that instruct an AI agent | The name is the only text; it is shown as data and never acted on (5.3-03) |
| A replayed presentation | The checker's nonce and audience in the KB-JWT (8-04) |
| Scraping the directory | Exact lookup only, no list, a rate limit per caller (10-03) |

## 12 Privacy considerations [PRIV]

- A sole trader is a person. Their name, tax identifier and VAT number are always disclosable (6.2-01), and they are
  listed in a directory only when they turn it on (10-04).
- One key links its presentations (its holder key, its signature, its `rev_id`). A business that needs unlinkable
  presentations holds several keys, one per holder key (7-07), or shows a zero-knowledge proof (Part 8).
- The issuer is never asked about one key: the status list is fetched whole, and no evidence names an address to fetch
  (5.6-01).
- A volume fact is a yes over a threshold, never a figure, and only when the business chose to show it.

## Annex A (normative): code lists and fact profiles

### A.1 Schema

**[open]**: the JSON Schema of the claims, with build step R1 (as Part 3 Annex A.1).

### A.2 Code lists

| List | Values |
| --- | --- |
| `legal_form` | `sole_trader`, `company`, `other_legal_person` |
| `checked.*.source` | `VIES`, `GLEIF`, `BRIS`, `issuer_kyc`, `issuer_ledger`, `eudi_wallet_pid`, and the national source codes of each country annex (Portugal: `PT-AT`, the Autoridade Tributária e Aduaneira). Reserved, not used in version 0: `eu_company_certificate` (from 31 July 2028), `eu_business_wallet` (when that regulation applies) |
| Evidence kinds | `vies`, `tax-register`, `tax-portal-login`, `kyc`, `ledger`, `lei`, `business-register` |

### A.3 Fact profiles (version 0)

Freshness is the longest time between the check and `iat`. "Again" is how often the issuer checks again while the key
is valid. "Stops holding" says when the issuer cancels the key (7-04).

| Fact or identifier | Source | Freshness | Again | Stops holding when | Evidence kept |
| --- | --- | --- | --- | --- | --- |
| `business.tax_id` | The tax portal login, or a register | 90 days | Every 90 days | The portal refuses the business's access, or the register no longer holds the business | `tax-portal-login` or `business-register` |
| `business.name`, `business.legal_form` | The tax registration; for a company, its register | 90 days | Every 90 days | The registered name or form changes | As `business.tax_id` |
| `business.euid` | The register's basic data through BRIS (its status: not closed, struck off or wound up) | 90 days | Every 90 days | The register no longer holds the company, or its status becomes closed, struck off or wound up | `business-register` |
| `business.lei` | GLEIF's LEI data: entity status active, registration issued | 30 days | Every 30 days | The LEI is retired, annulled or merged | `lei` |
| `facts.vat_number_valid` (with `business.vat_id`) | VIES | 1 day | Every 7 days | VIES answers "invalid" twice, at least 24 hours apart. "Service unavailable" is no answer | `vies`, with the consultation number when the issuer gave its own VAT number |
| `facts.vat_scheme` | The tax authority's registration, read with the business's consent | 30 days | Every 30 days | The scheme changes | `tax-register` |
| `facts.activity_registered_at_least_years` | The tax authority's start date of activity | 30 days | Every 30 days | The issuer learns that the activity ended | `tax-register` |
| `facts.holder_identity_assurance` | A KYC provider, or an EU wallet's PID (`eudi_wallet_pid`) | 365 days | When its result expires | The result is withdrawn or expires | `kyc` |
| `facts.tax_portal_access_proven` | The tax portal login | 90 days | Every 90 days | The portal refuses the business's access | `tax-portal-login` |
| `facts.invoiced_net_at_least_eur` (with `volume_period`) | `issuer_ledger`: the documents the issuer issued for the business and those the business imported from its tax authority's records, credit notes deducted | When the period closes | When a document of the period changes | A credit note takes the sum below the stated value | `ledger` |

## Annex B (informative): example

`business-key-v0/example-claims.json`: a Portuguese sole trader's key, issued by a Portuguese issuer after a VIES
check, a tax portal login and a KYC check. It shows the claims after disclosure processing, with every disclosure
shown; on the wire the members of 6.2-01 are digests and travel as disclosures. The Agent Mandate example
(`agent-mandate-v0/example-claims.json`, an early draft) names this key, and the Present example
(`present-v0/example.json`) carries both in one call.

## Annex C (normative): conformance statement

An issuer states, per version: the clauses it meets; the facts it states and, for each, its source and its "again"
interval if shorter than Annex A.3's; whether it issues into EU wallets (7-08); and where its status lists are hosted.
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

The full report, with dates, articles and sources: `research/H-eu-business-identity-2026-11-28.md`.

### D.3 Registers a key may not be built from

From the registry plan, section 4: VIES answers are passed on only as part of the business's own card (its notice
forbids other retransmission); the Portuguese company register (RNPC, IRN) needs IRN's written consent for reuse;
the German, Dutch, Belgian, Italian and Spanish registers forbid or limit a parallel register; the open registers
(Ireland CRO, France SIRENE, Norway) may be reused under their licences, with their credit line.

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | 5.1-02 is no longer open: Part 0 principle C2 now says a checker refuses an unknown member, and a new member comes with a new version of the type. |
| v0 working draft | 28 November 2026 | After the EU business-identity research (`research/H-eu-business-identity-2026-11-28.md`): the EUID's reference and scope (companies now, partnerships from 31 July 2028, never sole traders) and its check through BRIS's free data; the Business Wallet proposal's identifier, issuers and state; clause 4.5 rewritten (no central EU register; LPID, the EU Company Certificate, the Business Wallet, beneficial owners); OBT-KEY-4-09 (the key's identifiers are the LPID's optional ones); the reserved sources `eu_company_certificate` and `eu_business_wallet`; Annex D.2 as a table. Annex B moved to `business-key-v0/example-claims.json` (one copy), with an early Agent Mandate example and a Present example beside it |
| v0 working draft | 28 November 2026 | First normative text, from the first notes on the formats and the business registry plan (R-1 to R-4). Against the shape: `activity_open` was never stated and the activity fact is a band (1, 3, 5 years); `identity` became the fact `holder_identity_assurance`; evidence carries a blinded digest, never a proof address; the agent keys a business allows moved to Part 2; `eu_id` split into `euid` and a reserved `eu_business_id`; facts are stated only when they hold (4-03). |
| v0 working draft | 2 December 2026 | The executive summary names every list a check reads over the network, as Part 3 does (was "offline. Only the status list needs the network"). Clause 12 and OBT-KEY-5.6-01 say what a fetch would show the issuer (which key is checked, and by whom), instead of "who checks". |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
