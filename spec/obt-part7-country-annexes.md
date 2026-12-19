# OBT Part 7: Country annexes

**Version:** v0 working draft, 18 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code and schemas under Apache 2.0 (Part 9). The editors' company seeks no
patent on what this document describes. Part 9 gives the royalty-free promise of every contributor (Regulation (EU)
No 1025/2012, Annex II).

## Foreword

This document is Part 7 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track
record. It follows the skeleton of ETSI technical specifications, so that it can be taken up as it stands. Each
country's annex is a document of its own in this Part (clause 7).

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- The other Parts name no country in their rules. When a rule needs a country's own value (its currency, how long an
  invoice is kept, its document kinds, its exemption codes, how it writes an article of its law), it reads it from
  that country's annex.
- This document lists every such place: a slot, the rule that reads it, and where the value sits (clause 5).
- A country's annex fills the slots for that country, in words and in one machine-readable file, its twin. One
  schema checks every twin (clause 4).
- A member that only one country has goes in the twin's `national` block, never at its top.
- For a State with no annex, the rules that read an annex do not apply. The rest of each Part still does (clause 6).
- Portugal and Spain have an annex today. France is next (clause 7).

## Introduction

A VAT decision rests on EU law, but an invoice is governed by the rules of one Member State [i.1]. Those rules set
the document kinds, the keeping period, the exemption codes and the reports to the tax authority. A Business Key's
facts also come from national registers.

The Parts state each rule once, for every country. An annex gives one country's values for the rules that need them.
So a second country adds an annex and changes no Part. A checker built for one country reads the next country's twin
with the same code (Part 0, principle C3: annexes and mappings, never forks).

## 1 Scope

The present document specifies what a country annex is (clause 4) and the slots it fills, each with the rule that
reads it (clause 5). It also specifies what applies to a State with no annex (clause 6) and which annexes exist (clause 7).
Each State's values are in its own annex.

## 2 References

### 2.1 Normative references

- [1] OBT Part 3: Compliance Receipt (`obt-part3-compliance-receipt.md`).
- [2] OBT Part 1: Business Key (`obt-part1-business-key.md`).
- [3] OBT Part 10: Legal references (`obt-part10-legal-references.md`).
- [4] JSON Schema, draft 2020-12.

### 2.2 Informative references

- [i.1] Council Directive 2006/112/EC (the VAT Directive), Art. 219a (which State's invoicing rules apply).
- [i.2] OBT Part 11: Signed Terms (`obt-part11-signed-terms.md`), clause 12.
- [i.3] OBT Part 6: Checking and tests (`obt-part6-checking-and-tests.md`), clause 7.

## 3 Definition of terms, symbols and abbreviations

- **country annex:** a document of Part 7 that fills the slots of clause 5 for one State.
- **slot:** a place where a rule of another Part needs one State's value.
- **twin:** the machine-readable file of an annex, which a checker reads.
- **country block:** a member of a receipt named by a lower-case ISO 3166-1 alpha-2 code, whose members the annex of
  that State defines (Part 3 clause 5.10).

## 4 What an annex is

| Id | Requirement |
| --- | --- |
| OBT-ANX-4-01 | A country annex shall be one document of Part 7 for one State, `obt-part7-<cc>-annex.md` ("Part 7, Annex <CC>"), with requirement ids `OBT-<CC>-<clause>-<nn>`. It shall fill every slot of clause 5 for its State, or say that the State has none of it. |
| OBT-ANX-4-02 | An annex shall have one twin, `receipt-v0/<cc>-annex-v0.json`, and the twin shall pass `receipt-v0/country-annex-v0.schema.json`. The text shall give the law and the reason; the twin gives what a checker reads. They shall state the same values: a change of one shall be a change of both, in the same change, with its broken copies (Part 6 OBT-CHK-6.1-02). A value of the twin that a receipt carries (an act code, a report target or regime, a withholding rate, a category, a VATEX code) shall have the form of that member in Part 3 Annex A.1. |
| OBT-ANX-4-03 | A member that only one State has shall go in the twin's `national`, never at its top, and the annex's text shall define it. A checker that does not know a State shall read its `national` as data only. A slot that a second State fills shall be added to clause 5 and to the schema, never to one annex's `national`. |
| OBT-ANX-4-04 | An annex maps; it never forks. It shall not replace an EU code (Part 3 OBT-RCP-4-03) or change a rule of another Part: its rules only state what those rules leave to the State. |
| OBT-ANX-4-05 | A national list that changes (a tax authority's code table) shall be named by its address, version and integrity value (Part 3 OBT-RCP-5.10-03). An entry that applies only from a date shall carry that date. |
| OBT-ANX-4-06 | National words shall stay in the State's language, with their accents; the text shall give the English next to them. |

## 5 The slots

Each row is one slot: what the annex states, the twin's member that holds it (or "text" where only the annex's text
does), the rule that reads it, and where Portugal's and Spain's annexes fill it.

| Slot | Twin | The rule that reads it | Portugal | Spain |
| --- | --- | --- | --- | --- |
| The national currency | `national_currency` | Part 3 OBT-RCP-5.3-09 (`vat_national`) | Rule OBT-PT-1-01 | Rule OBT-ES-1-01 |
| The keeping period of the document | `keeping_period` | Part 3 `exp` (5.2-05) | Rule OBT-PT-1-02 | Rule OBT-ES-1-02 |
| The document kinds, each with its UNTDID 1001 codes | `document_kinds` | Part 3 OBT-RCP-5.3-01 (`type`) | Rule OBT-PT-2-02 | Rule OBT-ES-2-02 |
| The kinds that are a simplified invoice | `simplified_kinds` | Part 3 OBT-RCP-5.3-17 (`simplified`) | Rule OBT-PT-2-03 | Rule OBT-ES-2-03 |
| The regions with their own rates | `regions` | Part 3 OBT-RCP-5.5-24 (`place_of_supply.region`), OBT-RCP-4-04 | Rule OBT-PT-3-02 | Rule OBT-ES-3-02 |
| The acts of its law a decision may cite | `national_acts` | Part 3 OBT-RCP-5.5-17, OBT-RCP-5.5-37; Part 10 OBT-REF-7-03 (each act code's act key) | OBT-PT-3-03, Annex A | OBT-ES-3-03, Annex A |
| Optional: an act of its law that another act of it approves and prints in its annex, with that approving act (a slot, not a `national` member: Spain's VAT Regulation is "aprobado por el Real Decreto 1624/1992") | `approving_acts` | Part 7 PT OBT-PT-3-08 (a mention may name the approving act) | OBT-PT-3-08, Annex A | Annex A |
| The one written form of an article of its law | `national_article_pattern` | Part 3 OBT-RCP-5.5-17; Part 10 OBT-REF-7-04 | Rule OBT-PT-3-10 | OBT-ES-3-08, OBT-ES-3-10 |
| The lists of reduced rates: their act and the form of an item | `list_item_act`, `list_item_pattern` | Part 3 OBT-RCP-5.5-19 (`national_list_item`) | Rule OBT-PT-3-11 | Rule OBT-ES-3-09 |
| Its exemption codes, each with its words, its EU category with what the category rests on, and its VATEX code, and the table they come from | `exemption_codes`, `exemption_codes_source` | Part 3 OBT-RCP-4-03, OBT-RCP-5.10-03 | OBT-PT-3-04 to 3-08, Annex B | OBT-ES-3-04 to 3-06, Annex B |
| The words a document carries when the customer is liable (Directive Art. 226 point (11a), in the State's language) | `customer_liable_mention` | Part 7 PT OBT-PT-3-08 | OBT-PT-3-08 («IVA - autoliquidação», CIVA Art. 36.º n.º 13) | Rule OBT-ES-3-07 |
| The members of its country block, and the form of each | `block_members`, `patterns` | Part 3 OBT-RCP-5.10-02 | Clauses 2, 3 and 4 | Clauses 2, 3 and 4 |
| Its tax authority and its reporting regimes | `report_authority`, `report_regimes` | Part 3 OBT-RCP-5.8-01, OBT-RCP-5.8-06 | OBT-PT-1-03, OBT-PT-2-05 | OBT-ES-1-03, OBT-ES-2-05 |
| When a document is final, and whether a receipt waits for the authority's answer | text | Part 3 OBT-RCP-7-01, clause 5.8 | Rule OBT-PT-1-03 | Rule OBT-ES-1-04 |
| A withholding on the sale, its bases with their rates, its waivers | `withholding_bases`, `withholding_waivers` | Part 3 clause 5.6 (OBT-RCP-5.6-04) | Clause 4 | Clause 4 |
| The events of a document that its receipt's status follows | text | Part 3 clause 9.7 | Clause 5 | Clause 5 |
| The tax point, as the State reads it | text | Part 3 clause 3.1 (tax point) | OBT-PT-1-05 (the «exigibilidade», CIVA Arts. 7.º and 8.º) | OBT-ES-1-06 (the «devengo», LIVA art. 75) |
| The receipt's name in the State's language | text | Part 3 clause 6.4 (the type metadata's `display`) | Rule OBT-PT-1-04 | Rule OBT-ES-1-05 |
| Members only this State has | `national` | The annex's own rules (4-03) | Annex C (`cius_pt_bt118`, `cius_pt_source`) | Annex C (`regime_authorities`, `margin_scheme_mentions`, `general_rate_article`, `corporate_tax_nif_letters`, `rirpf_withholding_bases`) |
| The national source of a Business Key's facts | text | Part 1 OBT-KEY-5.5-04, Annex A.2 | Rule OBT-PT-6-01 | Rule OBT-ES-6-01 |
| Whether a company's register number is its tax number, and its EUID | text | Part 1 OBT-KEY-5.5-04 (`BRIS` for `tax_id`) | Rule OBT-PT-6-02 | Rule OBT-ES-6-02 |
| The State's own rules for a key's facts | text | Part 1 Annex A.1 (a country annex's rules for keys) | OBT-PT-6-03, OBT-PT-6-04 | OBT-ES-6-03 to OBT-ES-6-05 |
| The register of its acts for a legal reference | text | Part 10 OBT-REF-7-03 | Annex D | Annex D |
| The invoices of a session under its rules (informative) | text | Part 11 OBT-TRM-12-04 | Clause 7 | Clause 7 |
| Its VAT pack | a pack of Part 6 clause 7.1 | Part 6 OBT-CHK-7.4-03 | The Portugal pack | The pack `es`: 25 cases of the Ley del IVA |
| An example | text | - | Annex E | Annex E |

An exemption code's EU category rests on the law. Its `category_source` is `law` when the provisions of the VAT
Directive that the code's national provision applies give the category. It is `convention` when the annex chooses the
category and says why: EN 16931 has no category for what the law does (the tax collected another way, a margin scheme,
a supply whose tax comes later), the supply cannot meet the rule of the category the law gives (an intra-Community
supply to a buyer with no VAT number cannot be K, BR-IC-02), or no Directive provision was found for the national one.
A code with a category of each kind is `convention`. It is `authority_text` when the category rests on the words of the
State's tax authority. The annex's text names the Directive provisions for each code (OBT-ANX-4-02: the twin holds only
what a checker reads). A VAT engine is checked against the category, never the other way round.

**[open: build]** The Business Key's slots are text only: the key's rules read the national source code from Part 1 Annex
A.2. Spain is the second State to fill them (OBT-ES-6-01 to 6-05). Spain's rules apply once Part 1 admits Spain: in
version 0, Part 1 names a source for keys for Portugal only (Part 1 OBT-KEY-5.3-04). Their members of the twin come next.

## 6 A State with no annex

| Id | Requirement |
| --- | --- |
| OBT-ANX-6-01 | For a receipt whose governing State has no annex, Part 3 OBT-RCP-4-05 applies: the rules that read an annex do not apply, and every other rule does. |
| OBT-ANX-6-02 | A State with no annex for keys has no national source code for a Business Key (Part 1 OBT-KEY-5.5-04): its key's facts rest on the EU sources of Part 1 Annex A.2. Its key carries no national tax identifier, but a VAT number, an EUID or an LEI (Part 1 OBT-KEY-4-10, the counterpart of Part 3 OBT-RCP-4-05). |

## 7 The annexes

| State | Annex | Twin | Status |
| --- | --- | --- | --- |
| Portugal | `obt-part7-pt-annex.md` | `receipt-v0/pt-annex-v0.json` | v0 working draft |
| Spain | `obt-part7-es-annex.md` | `receipt-v0/es-annex-v0.json` | v0 working draft |
| France | - | - | **[open: country]**: after Spain |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 7 December 2026 | First text: what an annex is (4-01 to 4-06), every slot with the rule that reads it (clause 5), a State with no annex (clause 6), the annexes (clause 7). One schema for every twin, `receipt-v0/country-annex-v0.schema.json`; Portugal's twin passes it, its CIUS-PT category words (Annex C) now in its `national` block. |
| v0 working draft | 7 December 2026 | 6-02: a key of a business of a State with no annex for keys rests on Part 1 OBT-KEY-4-10. It carries a VAT number, an EUID or an LEI, and no national tax identifier. |
| v0 working draft | 12 December 2026 | Editorial: each open point names one of the four kinds of Part 0 (design, waits, build or country). |
| v0 working draft | 13 December 2026 | Clause 5: the optional slot `approving_acts`, for an act that another act approves and prints in its annex. Portugal's case is the regime of renúncia, which Decreto-Lei n.º 21/2007 approves. |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | OBT-ANX-4-02: a value of the twin that a receipt carries has the receipt's form. The schema took wider forms: a report target of 16 characters, an act code in lower case or of 32, a rate with any number of decimals, the category `B`, which no receipt holds. `block_members.top` is the block as a member of `obt`. |
| v0 working draft | 13 December 2026 | Clause 5: `approving_acts` says why it is a slot and not Portugal's `national` member (OBT-ANX-4-03): Spain's VAT Regulation is approved by Real Decreto 1624/1992, a second case. |
| v0 working draft | 13 December 2026 | Clause 5: the slot `customer_liable_mention`, the words a document carries when the customer is liable. Every State has them (Directive Art. 226 point (11a)), so they are a slot and not Portugal's `national` member (4-03). |
| v0 working draft | 14 December 2026 | Twin: an exemption code's `category_source` is `authority_text` when its EU category rests on the words of the State's tax authority (the authority of `report_authority`). This value replaces `at_text`, which named Portugal's. Spain's annex uses the same value. |
| v0 working draft | 14 December 2026 | Clause 5: a column for Spain, where its annex fills each slot or marks it open. Clause 7: Spain's annex and its twin. The Business Key's slots: Spain is the second State to fill them, so their members of the twin are now **[open: build]**. Editorial: a cell of clause 5 that names one rule of an annex reads «Rule …», so no column of the table is read as rules that Part 7 defines. Before, the site linked Portugal's rules to Part 7, not to its annex. |
| v0 working draft | 14 December 2026 | Twin: an exemption code's `category_source` may also be `law`, when the provisions of the VAT Directive that the code's national provision applies give its EU category. It may also be `convention`, when EN 16931 has no category for what the law does (the tax collected another way, a margin scheme, a supply whose tax comes later) and the annex chooses one, saying why. The annex's text names the Directive provisions for each code. `engine` (the category a VAT engine renders) is left for Spain until its annex moves. A category rests on the law, and an engine is checked against it (a country's 3-06 rule), never the other way round. Clause 5 says so under its table, and its exemption codes row names what a category rests on. Clause 5's tax point cell for Portugal is OBT-PT-1-05. |
| v0 working draft | 14 December 2026 | Clause 5: `convention` also covers a supply that cannot meet the rule of the category the law gives (an intra-Community supply to a buyer with no VAT number, BR-IC-02) and a national provision with no Directive provision found, as Portugal's Annex B uses it. A code with a `law` and a `convention` category is `convention`. |
| v0 working draft | 14 December 2026 | Clause 5: Spain's Annex B rests on the law (each code's `category_source` is `law` or `convention`), so the [open: country] on Spain's categories is closed. |
| v0 working draft | 14 December 2026 | Twin: `category_source` no longer takes `engine` (the category a VAT engine renders): no annex rests a category on one. |
| v0 working draft | 15 December 2026 | Clause 5: Spain's VAT pack is `es`, 25 cases of the Ley del IVA in force on 4 December 2026, so the [open: build] on Spain's pack is closed. |
| v0 working draft | 17 December 2026 | Clause 5: the row of `national` names Spain's members, as it names Portugal's. Spain's new ones are `corporate_tax_nif_letters` and `rirpf_withholding_bases` (Part 7 ES OBT-ES-4-06: a sociedad anónima or limitada pays the corporate income tax, so it names no head of the IRPF regulation). The row of a State's own rules for a key's facts names Spain's OBT-ES-6-05 (when a Spanish VAT number exists). Clause 5: Spain's key rules (OBT-ES-6-01 to 6-05) apply once Part 1 admits Spain. |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
