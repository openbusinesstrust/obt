# OBT Part 9: Governance

**Version:** v0 working draft, 6 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code, schemas, test vectors and packs under Apache 2.0 (clause 4). The
editors' company seeks no patent on what this document describes.

## Foreword

This document is Part 9 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track record.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- Anyone may read, use, copy and build on OBT, free of charge.
- The text is CC BY 4.0. The code, schemas, test vectors and packs are Apache 2.0.
- The editors' company holds no patent on OBT and seeks none. Every contributor promises not to charge for a patent
  that OBT needs.
- A contributor signs off each change: "I wrote this, and I may give it".
- A change to a rule comes with its test, and a new meaning comes with a new version.
- Only an engine or an issuer that passes the published tests, and lists its signed report, may say "OBT
  conformant".
- Once two companies run OBT, the spec moves to a neutral home.

## Introduction

A standard is worth most when anyone may use it and nobody controls it alone. This part says under which licences
OBT stands, how a change is made, who decides, how the name may be used, who may claim conformance, and how OBT leaves
the company that started it.

## 1 Scope

The present document specifies the licences of OBT (clause 4), its patent policy (clause 5), contributions (clause 6),
the change process and versions (clause 7), the editors (clause 8), the use of the name (clause 9), conformance claims
(clause 10) and the path to a neutral home (clause 11). It covers OBT only: LexPin, the standard for legal
references, has its own home and its own governance.

## 2 References

### 2.1 Normative references

- [1] Creative Commons Attribution 4.0 International (CC BY 4.0).
- [2] Apache License, Version 2.0.
- [3] Developer Certificate of Origin, Version 1.1.
- [4] OBT Part 6: "Checking and tests" (`obt-part6-checking-and-tests.md`).

### 2.2 Informative references

- [i.1] Regulation (EU) No 1025/2012 on European standardisation, Art. 13 and Annex II (the requirements for the
  identification of ICT technical specifications).

## 3 Definition of terms, symbols and abbreviations

- **contribution**: a change to the text, the code, the schemas, the test vectors or the packs, proposed to the
  public repository.
- **editors**: the persons who accept or refuse a contribution and publish versions (clause 8).
- **implementation**: software that issues, presents or checks an OBT credential, or decides VAT for one.

## 4 Licences

| Id | Requirement |
| --- | --- |
| OBT-GOV-4-01 | The text of every part, its annexes and its registers is published under CC BY 4.0 [1]. |
| OBT-GOV-4-02 | The code, the schemas, the type metadata, the test vectors and the VAT packs are published under the Apache License 2.0 [2]. |
| OBT-GOV-4-03 | OBT is maintained in its public repository, `github.com/openbusinesstrust/obt`. Each file states its licence, or the repository's licence files cover it. |
| OBT-GOV-4-04 | Reading, implementing and checking OBT needs no account, no fee and no permission. |

## 5 Patents

| Id | Requirement |
| --- | --- |
| OBT-GOV-5-01 | The editors' company holds no patent on what OBT describes and seeks none. The published spec is prior art from the day it is published. |
| OBT-GOV-5-02 | By contributing, a contributor grants every implementer a perpetual, worldwide, royalty-free, irrevocable licence under each of its patent claims that an implementation of OBT necessarily infringes, for that implementation. For code, the patent licence of the Apache License 2.0 (its section 3) applies as well. |
| OBT-GOV-5-03 | A contributor who knows of a patent claim of another that an implementation of OBT would infringe says so in the public repository. The editors then decide whether the text changes. |

## 6 Contributions

| Id | Requirement |
| --- | --- |
| OBT-GOV-6-01 | Every contribution is made in the public repository, as a pull request or an issue. |
| OBT-GOV-6-02 | Each commit of a contribution carries a `Signed-off-by:` line with the contributor's name and e-mail address: the contributor's statement under the Developer Certificate of Origin 1.1 [3] that it wrote the change, or has the right to submit it, under the licences of clause 4. A commit without it is not accepted. |
| OBT-GOV-6-03 | No contributor licence agreement is asked. |

## 7 Changes and versions

| Id | Requirement |
| --- | --- |
| OBT-GOV-7-01 | A change to a normative rule comes with its test in the same change: a broken copy that only the new rule refuses, or a vector for a new outcome (Part 6, OBT-CHK-6.1-02, 6.2-02). |
| OBT-GOV-7-02 | A rule's id is never used again for another rule. A rule that goes away keeps its id in the part's history. |
| OBT-GOV-7-03 | A change that gives a credential a new member or a new meaning comes with a new version of its type; a credential of the older type stays checkable (Part 0 principle C2). |
| OBT-GOV-7-04 | Each part names its version and its status (working draft, published, superseded), and keeps a history: each change, its date, and what it changed. |
| OBT-GOV-7-05 | A version is published with the list of what it holds (Part 0 clause 9) and the history of each part (7-04). |
| OBT-GOV-7-06 | A mistake in a published version is fixed in an erratum list of that version, and in the next version. An erratum never changes a type that credentials were issued under. |

## 8 Editors

| Id | Requirement |
| --- | --- |
| OBT-GOV-8-01 | The editors accept or refuse each contribution in the public repository and say why when they refuse. |
| OBT-GOV-8-02 | v0 has one editor, LJ (Tytle). The editors may add an editor. Once a second company runs OBT, an editor from it is asked to join. |
| OBT-GOV-8-03 | An editor says so when a decision is about a product of the editor's own company. |

## 9 The name

| Id | Requirement |
| --- | --- |
| OBT-GOV-9-01 | Anyone may say that a product implements an OBT part, naming the part and its version ("implements OBT Part 3 v0"). |
| OBT-GOV-9-02 | A changed copy of OBT shall not be called "Open Business Trust" or "OBT", and shall say what it changed. The licences allow the copy; the name stays with the spec. |
| OBT-GOV-9-03 | **[open]**: a word mark for the name. Whether one is filed, for which sign, and who holds it until the neutral home, is not written here. |

## 10 Conformance claims

| Id | Requirement |
| --- | --- |
| OBT-GOV-10-01 | Only a VAT engine version, or an issuer, that passes the published tests and lists its signed test report may say "OBT conformant". |
| OBT-GOV-10-02 | A VAT engine version passes when the list of tested engines holds it at a level (Part 6 clause 7.4). It says its level, and the version of the packs it passed. |
| OBT-GOV-10-03 | An issuer passes when it meets Part 6 OBT-CHK-8-03 and its engine is listed. **[open]**: the issuer's own public test and its listing are not built (Part 6). Until then no issuer may say "OBT conformant". |
| OBT-GOV-10-04 | A checker may say that it passes the OBT test vectors of a version, naming the version (Part 6 OBT-CHK-8-01). It does not say "OBT conformant". |
| OBT-GOV-10-05 | A claim names what it rests on: the part, the version, and the report or the test run. A claim with nothing to check is not allowed. |

## 11 The path to a neutral home

| Id | Requirement |
| --- | --- |
| OBT-GOV-11-01 | Once two companies run OBT (each issues or checks OBT credentials in its products), the editors move the spec, its repository and its name to a neutral home: a body that no single company controls. |
| OBT-GOV-11-02 | Until then, the editors' company keeps OBT open as clauses 4 to 10 say, and publishes every decision in the public repository. |
| OBT-GOV-11-03 | The move keeps the licences of clause 4 and the promise of clause 5 for everything published before it. |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | First text: the licences, the patent promise, the Developer Certificate of Origin, changes and versions, the editors, the name, who may say "OBT conformant" (an engine or an issuer that passes the published tests and lists its signed report), and the neutral home once two companies run OBT. Open: the word mark, an issuer's public test. |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). OBT-GOV-9-03 names no sign: whether a word mark is filed, for which sign, and who holds it stays open (it named "Open Business Trust"). |
| v0 working draft | 3 December 2026 | Editorial: the patent sentence names no date of decision. |
| v0 working draft | 5 December 2026 | Foreword: the list of the family names Part 12, Track Record. |
| v0 working draft | 6 December 2026 | OBT-GOV-7-05: a version is published with what it holds and each part's history; it names no event that opens it. |
