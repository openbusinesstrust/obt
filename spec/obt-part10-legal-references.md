# OBT Part 10: Legal references (LexPin profile)

**Version:** v0 working draft, 30 November 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code and schemas under Apache 2.0 (Part 9). The editors' company seeks no
patent on what this document describes (decision of 28 November 2026). Part 9 gives the royalty-free promise of every
contributor (Regulation (EU) No 1025/2012, Annex II).

## Foreword

This document is Part 10 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Mandate, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references. It is a profile of LexPin. It
follows the skeleton of ETSI technical specifications so that it can be taken up as it stands.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- A Compliance Receipt (Part 3) may give a legal reference, a LexPin, beside each `law` entry. If it gives one, the
  reference must pass the check of clause 7. Receipt version 0 stays version 0.
- A conformance pack may give one beside a quoted source (clause 8).
- What a reference is, its one spelling, its registers and its check are LexPin v0, not this part.

## 1 Scope

This part specifies the optional use of a LexPin reference beside a `law` entry of a Compliance Receipt (clause 7) and
in an OBT conformance pack (clause 8). It specifies nothing of the reference itself.

## 2 References

### 2.1 Normative references

- LexPin v0, the standard for pinning a place in the law: `https://github.com/lexpin-standard/lexpin/blob/main/lexpin-v0.md`. A receipt of version 0 follows
  LexPin v0. A clause or a rule id that this part cites with "LexPin" before it is of that document.
- OBT Part 3, Compliance Receipt.
- OBT Part 7, the country annexes.

## 3 to 6 (not used)

These numbers are kept free. The clauses that had them are LexPin's clauses 3 to 6, with the same numbers.

## 7 Use in a Compliance Receipt

A `law` entry of a decision (Part 3 OBT-RCP-5.5-32) keeps its frozen shape: `act`, `article`, `reading`,
`consolidation`. This clause adds one optional member.

| Id | Requirement |
| --- | --- |
| OBT-REF-7-01 | A `law` entry may carry `ref`, a reference to the same place. An issuer need not give one. A `law` entry with no `ref` is checked as before. |
| OBT-REF-7-02 | A `ref` shall be well formed and shall name its edition: the edition of the text the issuer read for the decision, as `consolidation` names the consolidated version the issuer read (Part 3 OBT-RCP-5.5-32). The edition shall not be dated after the tax point: an issuer that read only a later text gives no `ref` (the member is optional). That the provision applied at the tax point is what the entry itself states (Part 3: "the article as in force at the tax point"), not what the edition proves: a consolidated text does not say for every place when its words took effect (a rate list carries no amendment notes). A checker that reads the tax point from the country annex may check the date. |
| OBT-REF-7-03 | A `ref` shall name the act of the entry. For an EU act, the ELI derived from its key (LexPin LEXPIN-5-04) equals `act`. For a national act, the act key that the country annex gives for the entry's act code (for Portugal, Part 7 Annex A) equals the act key of `ref`. |
| OBT-REF-7-04 | A `ref` shall name the place of the entry: the path, rendered in the written form that Part 3 (for EU law) or the country annex (for national law) sets for `article`, equals `article`. For example, `eu:dir.2006.112@2025-04-14/art_54/par_1` renders `54(1)`; `eu:dir.2006.112@2025-04-14/anx_iii/pnt_10` renders `Annex III(10)`; `pt:civa@2026-05-20/art_18/par_1/pnt_c` renders `18.º n.º 1 c)`. |
| OBT-REF-7-05 | A `ref` carries `!a-contrario` exactly when the entry's `reading` is `a_contrario`. |
| OBT-REF-7-06 | When the entry gives `consolidation`, the CELEX number derived from the `ref`'s key and edition (LexPin LEXPIN-5-04) equals it. |
| OBT-REF-7-07 | An issuer that gives `ref` shall have resolved it (LexPin clause 6.2) against the edition it names before it issues. It may do so before release, by a test that resolves every reference its software can write: an issuer's server need not hold the texts. A checker that holds the register and the texts should resolve it too. A checker that does not hold them reports the step as not checked, never as passed. |
| OBT-REF-7-08 | The member is optional and adds no meaning to the entry: receipt version 0 stays version 0. A `ref` that fails OBT-REF-7-02 to 7-06 makes the receipt fail its check, as any other member that breaks its rule. |

## 8 Use in an OBT conformance pack

| Id | Requirement |
| --- | --- |
| OBT-REF-8-01 | A quoted source of a conformance case (`{ file, quote }`) may carry `ref`. When it does, the reference is quoted (LexPin clause 6.3) against the edition whose text is `file`, or the folder that holds it. |
| OBT-REF-8-02 | A pack that adds `ref` to its sources keeps its version: the member changes no fact and no expected answer. |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | First text, as "Part 10: Legal References (LexPin)": the string, the register, the check, and the optional `ref` on a receipt's `law` entry and on a conformance pack's source. Decided the same day: its own OBT part, optional at first; an engine may give the string beside each law entry, and if it gives one, it shall pass the check. |
| v0 working draft | 30 November 2026 | This part is a profile of LexPin, a standard of its own. The string, the register, the check, the label rule, the vectors and the registers are LexPin v0 (`https://github.com/lexpin-standard/lexpin/blob/main/`), with their history. This part keeps clauses 7 and 8 whole, with their ids. Where they cite a rule of LexPin, the id has its new form (LEXPIN-5-04, LEXPIN-5-05), and "clause 6.2" and "clause 6.3" are LexPin's. OBT-REF-7-03 names the country annex's act keys by their own place (for Portugal, Part 7 Annex A), as LexPin no longer speaks of an OBT annex. |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
