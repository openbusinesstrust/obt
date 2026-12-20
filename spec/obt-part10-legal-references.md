# OBT Part 10: Legal references (LexPin profile)

**Version:** v0 working draft, 19 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code and schemas under Apache 2.0 (Part 9). The editors' company seeks no
patent on what this document describes. Part 9 gives the royalty-free promise of every
contributor (Regulation (EU) No 1025/2012, Annex II).

## Foreword

This document is Part 10 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track record. It is a profile of LexPin. It
follows the skeleton of ETSI technical specifications so that it can be taken up as it stands.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- A Compliance Receipt (Part 3) may give a legal reference, a LexPin, beside each `law` entry. If it gives one, the
  reference passes the check of clause 7. Receipt version 0 stays version 0.
- A quoted source in a conformance pack gives one beside its words (clause 8).
- What a reference is, its single spelling, its registers and its check are set by LexPin v0, not by this part.

## 1 Scope

This part specifies the optional use of a LexPin reference beside a `law` entry of a Compliance Receipt (clause 7) and
its use in a quoted source of an OBT conformance pack (clause 8). It does not specify the reference itself.

## 2 References

### 2.1 Normative references

- LexPin v0, the standard for pinning a place in the law: https://lexpin.org/spec/lexpin-v0 (a public working
  draft). Its code and test vectors are at https://github.com/lexpin-standard/lexpin. A receipt of version 0 follows
  LexPin v0. A clause or a rule id that this part cites with "LexPin" before it belongs to LexPin v0.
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
| OBT-REF-7-02 | A `ref` shall be well formed and shall name its edition: the edition of the text the issuer read for the decision, as `consolidation` names the consolidated version the issuer read (Part 3 OBT-RCP-5.5-32). The edition shall be in force at the tax point. An edition's day is the day of its text, not the day it enters into force (LexPin LEXPIN-5-03). For example, an act dated 30 December may enter into force on 1 January. So the day alone never shows that an edition was in force at the tax point. That is checked with the texts (7-07). A change whose words apply from a day before it entered into force (a limit LexPin states, clause 6.4) does not put its edition in force at an earlier tax point. The issuer names the edition in force at that tax point. An issuer that read only a text not in force at the tax point shall give no `ref` (the member is optional). The entry itself states that the provision applied at the tax point (Part 3: "the article as in force at the tax point"). The edition does not prove it, because a consolidated text does not say for every place when its words took effect (a rate list carries no amendment notes). An `orig` edition names no day. Its first day, the day the act entered into force, comes from the register (LexPin LEXPIN-5-03). No rule compares an edition's day with `iat`: a publisher may show, before that day, an edition dated by the day from which its newer parts apply (LexPin LEXPIN-4-09). |
| OBT-REF-7-03 | A `ref` shall name the act of the entry. For an EU act, the ELI derived from its key (LexPin LEXPIN-5-04) shall equal `act`. For a national act, the act key that the country annex gives for the entry's act code (for Portugal, Part 7 Annex A; for Spain, Part 7 Annex ES, Annex A) shall equal the act key of `ref`. |
| OBT-REF-7-04 | A `ref` shall name the place of the entry: the path, rendered in the written form that Part 3 (for EU law) or the country annex (for national law) sets for `article`, shall equal `article`. For example, `eu:dir.2006.112@2025-04-14/art_54/par_1` renders `54(1)`; `eu:dir.2006.112@2025-04-14/anx_iii/pnt_10` renders `Annex III(10)`; `pt:civa@2026-05-20/art_18/par_1/pnt_c` renders `18.º n.º 1 c)`. Where the country annex's form prints one level in more than one way, the annex reads `article` into a path instead, and that path shall equal the path of `ref`. Spain is such a State (Part 7 OBT-ES-3-10): its law prints a número as `2` (`91.Uno.2`) or as `13.º` (`20.Uno.13.º`). So `84.Uno.2.º a)` reads `art_84/par_uno/pnt_2/pnt_a`, and `es:l.1992.37@2026-11-25/art_84/par_uno/pnt_2/pnt_a` names it. |
| OBT-REF-7-05 | A `ref` shall carry `!a-contrario` exactly when the entry's `reading` is `a_contrario`. |
| OBT-REF-7-06 | When the entry gives `consolidation`, the CELEX number derived from the `ref`'s key and edition (LexPin LEXPIN-5-04) shall equal it. |
| OBT-REF-7-07 | An issuer that gives `ref` shall have resolved it (LexPin clause 6.2) against the edition it names before it issues. It may do so before release, by a test that resolves every reference its software can write: an issuer's server need not hold the texts. A checker that holds the register and the texts should resolve it too, with the tax point as its day where the register gives the edition's period in force (LexPin LEXPIN-6-05): an edition not in force at the tax point fails 7-02. A checker that does not hold them, or whose check cannot tell whether the edition was in force then (LexPin `in_force_not_known`), has not checked this rule, and shall never report it as passed. The reference checker holds neither the register nor the texts: it does not make this rule (Part 6 clause 6.2). |
| OBT-REF-7-08 | The member is optional and adds no meaning to the entry: receipt version 0 stays version 0. A `ref` that fails OBT-REF-7-02 to 7-06 makes the receipt fail its check, as any other member that breaks its rule. |

## 8 Use in an OBT conformance pack

| Id | Requirement |
| --- | --- |
| OBT-REF-8-01 | A quoted source of a conformance case is `{ quote, ref }`: the exact words, and the place where they stand as a legal reference. The reference is quoted (LexPin clause 6.3) against the edition it names. |
| OBT-REF-8-02 | A pack whose quoted sources were written before `ref` was asked, and that adds it to them, shall keep its version: the member changes no fact and no expected answer. |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | First text, as "Part 10: Legal References (LexPin)", its own OBT part and optional at first. It held the string, register and check, and the optional `ref` on a receipt's `law` entry and on a conformance pack's source. An engine may give the string beside each law entry; if it gives one, it shall pass the check. |
| v0 working draft | 30 November 2026 | This part is a profile of LexPin, a standard of its own. The string, the register, the check, the label rule, the vectors and the registers are LexPin v0's, with their history. This part keeps clauses 7 and 8 whole, with their ids. Where they cite a rule of LexPin, the id has its new form (LEXPIN-5-04, LEXPIN-5-05), and "clause 6.2" and "clause 6.3" are LexPin's. OBT-REF-7-03 names the country annex's act keys by their own place (for Portugal, Part 7 Annex A), as LexPin no longer speaks of an OBT annex. |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line said "not published"). |
| v0 working draft | 3 December 2026 | Editorial: the patent sentence names no date of decision. |
| v0 working draft | 3 December 2026 | OBT-REF-8-01 says what a pack's source is, as the runner reads it: `{ quote, ref }`, `ref` required (it said `{ file, quote }` with `ref` optional). |
| v0 working draft | 3 December 2026 | LexPin v0 is named by its repository, which holds its code and test vectors. Its text is not published yet, so this part links to no file of it. |
| v0 working draft | 3 December 2026 | Clause 2.1: the requirements that cite a LexPin clause or rule id are open until LexPin's text is published. Until then, its code and test vectors hold. |
| v0 working draft | 4 December 2026 | The executive summary says "passes" for a rule it summarises; "must" is kept for direct citation. |
| v0 working draft | 5 December 2026 | 7-02: the edition is in force at the tax point (it said "not dated after the tax point"). An edition's day is the day of its text, not the day it enters into force (LexPin LEXPIN-5-03), so only the check with the texts shows it was in force. A change that applies from an earlier day does not put its edition in force at an earlier tax point. 7-02 also says that an `orig` edition names no day, and that no rule compares an edition's day with `iat`. Clause 2.1 names 7-02 among the rules that cite LexPin. 7-07: a checker that holds the texts resolves the reference with the tax point as its day where the register gives the edition's period in force (LexPin LEXPIN-6-05). When the check cannot tell (`in_force_not_known`), the step is not checked. |
| v0 working draft | 5 December 2026 | Foreword: the list of parts names Part 12, Track Record. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind: design, waits, build or country (Part 0). |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: the executive summary and the scope say that a quoted source of a conformance pack gives a reference, as 8-01 and Part 6 clause 7.1 require. |
| v0 working draft | 13 December 2026 | Editorial: OBT-REF-7-04 says "shall equal", as 7-03 and 7-06 do; no rule changed. |
| v0 working draft | 13 December 2026 | OBT-REF-8-02 names the packs it is for: those whose quoted sources were written before `ref` was asked (it read as every pack that adds `ref`). |
| v0 working draft | 14 December 2026 | OBT-REF-7-03 names Spain's act keys (Part 7 Annex ES, Annex A). OBT-REF-7-04: where a country annex's form prints one level in more than one way (Spain, Part 7 OBT-ES-3-10), the annex reads `article` into a path. That path shall equal the path of `ref`. A Spanish example is added. A path that renders into `article` still renders, as before. |
| v0 working draft | 14 December 2026 | Editorial: OBT-REF-7-04's Spanish example names the Ley del IVA's edition 2026-11-25, the day the BOE's consolidated text states (it said 2026-02-28, the day of an older copy). No rule changed. |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 19 December 2026 | Clause 2.1: LexPin's text is published (https://lexpin.org/spec/lexpin-v0). The requirements that cite it (OBT-REF-7-02, 7-03, 7-06, 7-07 and 8-01) are no longer open: they cite its text. No rule changed. |
