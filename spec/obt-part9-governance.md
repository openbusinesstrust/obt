# OBT Part 9: Governance

**Version:** v0 working draft, 28 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0. The code, schemas, test vectors and packs are licensed under Apache 2.0
(clause 4). The editors' company seeks no patent on what this document describes.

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
- The editors' company holds no patent on OBT and seeks none. Each contributor licenses, free of charge, its patents
  that OBT needs (clause 5).
- A contributor signs off each change under the Developer Certificate of Origin.
- A change to a rule comes with its test, and a new meaning comes with a new version.
- Only an engine or an issuer that passes the published tests, and lists its signed report, may say "OBT
  conformant".
- Once two companies run OBT, the spec moves to a neutral home.

## Introduction

This part sets out the licences of OBT, how a change is made, who decides, how the name may be used, who may claim
conformance, and how OBT leaves the company that started it.

## 1 Scope

The present document specifies how OBT is governed, in clauses 4 to 12: its licences, its patent policy,
contributions, changes and versions, the editors, the use of the name, conformance claims, the path to a neutral home
and the rules of the OBT issuer list. It covers OBT only. LexPin, the standard for legal references, has its own home
and governance.

## 2 References

### 2.1 Normative references

- [1] Creative Commons Attribution 4.0 International (CC BY 4.0).
- [2] Apache License, Version 2.0.
- [3] Developer Certificate of Origin, Version 1.1.
- [4] OBT Part 6: "Checking and tests" (`obt-part6-checking-and-tests.md`).
- [5] OBT Part 5: "Trust registry" (`obt-part5-trust-registry.md`).

### 2.2 Informative references

- [i.1] Regulation (EU) No 1025/2012 on European standardisation, Art. 13 and Annex II (the requirements for the
  identification of ICT technical specifications).

## 3 Definition of terms, symbols and abbreviations

- **contribution**: a change to the text, code, schemas, test vectors or packs, proposed to the public repository.
- **editors**: the persons who accept or refuse contributions and publish versions (clause 8).
- **implementation**: software that issues, presents or checks an OBT credential, or decides VAT for one.

## 4 Licences

| Id | Requirement |
| --- | --- |
| OBT-GOV-4-01 | The text of every part, with its annexes and registers, is published under CC BY 4.0 [1]. |
| OBT-GOV-4-02 | The code, schemas, type metadata, test vectors and VAT packs are published under the Apache License 2.0 [2]. |
| OBT-GOV-4-03 | OBT is maintained in its public repository, `github.com/openbusinesstrust/obt`. Each file states its licence, or the repository's licence files cover it. |
| OBT-GOV-4-04 | Reading, implementing and checking OBT needs no account, no fee and no permission. |

## 5 Patents

| Id | Requirement |
| --- | --- |
| OBT-GOV-5-01 | The editors' company holds no patent on what OBT describes and seeks none. The published spec is prior art from the day it is published. |
| OBT-GOV-5-02 | By contributing, a contributor grants every implementer a licence under each of its patent claims that an implementation of OBT necessarily infringes, for that implementation. The licence is perpetual, worldwide, royalty-free and irrevocable. For code, the patent licence of the Apache License 2.0 (its section 3) applies as well. |
| OBT-GOV-5-03 | A contributor who knows of a patent claim of another that an implementation of OBT would infringe says so in the public repository. The editors then decide whether the text changes. |

## 6 Contributions

| Id | Requirement |
| --- | --- |
| OBT-GOV-6-01 | Every contribution is made in the public repository, as a pull request or an issue. |
| OBT-GOV-6-02 | Each commit of a contribution shall carry a `Signed-off-by:` line with the contributor's name and e-mail address. With it, the contributor states under the Developer Certificate of Origin 1.1 [3] that it wrote the change, or has the right to submit it, under the licences of clause 4. A commit without the line shall not be accepted. |
| OBT-GOV-6-03 | No contributor licence agreement is asked for. |

## 7 Changes and versions

| Id | Requirement |
| --- | --- |
| OBT-GOV-7-01 | A change to a normative rule shall come with its test in the same change: a broken copy that only the new rule refuses, or a vector for a new outcome (Part 6, OBT-CHK-6.1-02, 6.2-02). |
| OBT-GOV-7-02 | A rule's id shall never be reused for another rule. A rule that is removed shall keep its id in the part's history. |
| OBT-GOV-7-03 | A change that gives a credential a new member or a new meaning comes with a new version of its type. A credential of the older type stays checkable (Part 0 principle C2). |
| OBT-GOV-7-04 | Each part shall name its version and its status (working draft, published or superseded). An outline and a working minimum are working drafts. It shall keep a history of each change, with its date and what it changed. |
| OBT-GOV-7-05 | A published version shall carry the list of what it holds (Part 0 clause 9) and the history of each part (7-04). |
| OBT-GOV-7-06 | The fix of a mistake in a published version shall go in that version's erratum list and in the next version. An erratum shall never change a type that credentials were issued under. |

## 8 Editors

| Id | Requirement |
| --- | --- |
| OBT-GOV-8-01 | The editors accept or refuse each contribution in the public repository. They give their reason for a refusal. |
| OBT-GOV-8-02 | v0 has one editor, LJ (Tytle). The editors may add an editor. Once a second company runs OBT, an editor from that company is invited to join. |
| OBT-GOV-8-03 | An editor shall declare it when a decision concerns a product of the editor's own company. |

## 9 The name

| Id | Requirement |
| --- | --- |
| OBT-GOV-9-01 | Anyone may say that a product implements an OBT part, naming the part and its version ("implements OBT Part 3 v0"). |
| OBT-GOV-9-02 | A changed copy of OBT shall not be called "Open Business Trust" or "OBT", and shall say what it changed. The licences allow the copy; the name stays with the spec. |
| OBT-GOV-9-03 | **[open: waits]**: a word mark for the name. Whether one is filed, for which sign, and who holds it until the neutral home is still open. |

## 10 Conformance claims

| Id | Requirement |
| --- | --- |
| OBT-GOV-10-01 | Only a VAT engine version, or an issuer, that passes the published tests and lists its signed test report may say "OBT conformant". |
| OBT-GOV-10-02 | A VAT engine version passes when the list of tested engines holds it at a level (Part 6 clause 7.4). Its claim shall state its level and the version of the packs it passed. At Level 1 it shall say "listed at Level 1 (the maker's own run)", never "tested" alone, because a Level 1 entry is only the maker's word that it ran the packs. |
| OBT-GOV-10-03 | An issuer passes when it meets Part 6 OBT-CHK-8-03: for each kind it issues, it passed the issuer test (Part 6 clause 7.5) and the OBT issuer list names it (Part 5); for receipts, its engine is listed too. |
| OBT-GOV-10-04 | A checker may say that it passes the OBT test vectors of a version, naming the version (Part 6 OBT-CHK-8-01). It shall not say "OBT conformant". |
| OBT-GOV-10-05 | A claim names what it rests on: the part, the version, and the report or the test run. A claim that gives nothing to check is not allowed. |
| OBT-GOV-10-06 | A checker of mandates, or a replay checker, may say that it passes the OBT mandate vectors of a version, naming the version (Part 6 OBT-CHK-6.10-01, 6.10-02). A software that signs for a business and is replayable may say the same when it meets Part 6 OBT-CHK-6.10-03. Neither shall say "OBT conformant". |

## 11 The path to a neutral home

| Id | Requirement |
| --- | --- |
| OBT-GOV-11-01 | Once two companies run OBT (each issues or checks OBT credentials in its products), the editors move the spec, its repository and its name to a neutral home: a body that no single company controls. |
| OBT-GOV-11-02 | Until then, the editors' company keeps OBT open as clauses 4 to 10 say, and publishes every decision in the public repository. |
| OBT-GOV-11-03 | The move keeps the licences of clause 4 and the promise of clause 5 for everything published before it. |

## 12 The OBT issuer list

Part 5 gives the list's form and how a checker reads it. This clause gives the rules that keep it fair.

| Id | Requirement |
| --- | --- |
| OBT-GOV-12-01 | The criteria for a listing are public: Part 5 clause 6 [5]. The list operator applies no criterion that Part 5 does not state. A criterion changes only in a new version of Part 5 (clause 7), with its history row. |
| OBT-GOV-12-02 | A change of the criteria shall apply to an issuer already listed only from 90 days after the version that makes it is published. An immediate withdrawal (Part 5 OBT-REG-6-03) needs no notice. |
| OBT-GOV-12-03 | The list operator shall publish a dated log of its decisions next to the archive of the lists (Part 5 OBT-REG-7-01). Each entry shall give the date, the issuer (its name and `organizationIdentifier`), the kind and the facts. It shall also give the decision (listed, refused, withdrawn or entry changed), the criterion it rests on, and the sequence number of the list where it took effect. A refusal shall be logged without the applicant's name, unless the applicant asks for it. An ask and a run of a test again (Part 5 OBT-REG-6-05), and a run that the list operator missed with the new time that it names for it (Part 6 OBT-CHK-7.5-07), shall be logged too: the entry gives the date, the issuer, the kind and the facts and, instead of a decision, a criterion and a list number: for an ask, the time that it names and each change that it covers; for a run, the build and the result; for a missed run, the time missed and the new time. A missed run of a listing (Part 5 OBT-REG-6-02) is logged without the applicant's name, as a refusal is, until the applicant is listed or asks for its name. A change that an ask covers and that the list operator learns of after the ask's entry gets an entry of its own. No line of the log shall be removed. |
| OBT-GOV-12-04 | Until the move of clause 11, the list operator is the editors' company, which is also an issuer. It shall not list itself other than as Part 5 clause 6 lists any issuer, and its report shall be public like every other one. Each decision about itself shall say so (8-03). |
| OBT-GOV-12-05 | At the move of clause 11, the list moves with the spec, as Part 5 OBT-REG-8-02 says: announced 90 days before, with a pointer to the new list in the last old one. Its sequence numbers and history continue. |
| OBT-GOV-12-06 | The list operator and the OBT host shall keep no record that links a fetch of the issuer list, a status list or a type metadata file to the one who made it. The only exception is the logs a server needs against abuse, which shall be kept for 7 days at most. The host then learns no more than the issuer would (Part 8 T9). [PRIV] |
| OBT-GOV-12-07 | The list operator rules that an issuer has stopped (Part 3 OBT-RCP-9.6-01) in these two cases only: on the issuer's own notice, or when the issuer no longer serves current status lists and does not answer the list operator in writing within 30 days. The ruling is a decision under 12-03, logged with its reason. |
| OBT-GOV-12-08 | An issuer may ask for a review of a decision about it, or of a run of its test (for a listing or a test again) that the list operator missed (Part 6 OBT-CHK-7.5-07). The list operator shall answer in writing within 30 days, naming the criterion that a decision rests on (Part 5 OBT-REG-6-06), or for a missed run why it missed it and the new time, and log the review and its answer (12-03). **[open: design]**: the list operator's liability for a wrong decision, and a review by a body other than the list operator before the move of clause 11. |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | First text: licences, patents, the Developer Certificate of Origin, changes and versions, editors, the name, who may say "OBT conformant" (an engine or an issuer that passes the published tests and lists its signed report), and the neutral home once two companies run OBT. Open: the word mark, an issuer's public test. |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line said "not published"). OBT-GOV-9-03 names no sign: whether a word mark is filed, for which sign and who holds it stays open (it named "Open Business Trust"). |
| v0 working draft | 3 December 2026 | Editorial: the patent sentence names no date of decision. |
| v0 working draft | 5 December 2026 | Foreword: the list of parts names Part 12, Track Record. |
| v0 working draft | 6 December 2026 | OBT-GOV-7-05: a version is published with what it holds and each part's history; it names no event that opens it. |
| v0 working draft | 6 December 2026 | OBT-GOV-10-06 (new): who may say it passes the OBT mandate vectors (Part 6 clause 6.10). |
| v0 working draft | 7 December 2026 | 10-02: an engine at Level 1 says "listed at Level 1 (the maker's own run)", never "tested" alone. |
| v0 working draft | 7 December 2026 | Clause 12 (new), the OBT issuer list: public criteria and no other (12-01), 90 days' notice of a change of the criteria (12-02), a dated public log of each decision (12-03), the operator's own company listed as any other (12-04), the list's move to the neutral home (12-05). 10-03: an issuer passes the issuer test and is listed. |
| v0 working draft | 8 December 2026 | 10-03: the issuer test of receipts is published (Part 6 7.5-08); only the Business Key runner stays [open]. |
| v0 working draft | 8 December 2026 | 12-06 to 12-08 (new): no record ties a fetch to its maker beyond 7 days of abuse logs; the list operator rules that an issuer has stopped, on its notice or after 30 days without current lists or an answer; an issuer may ask for a review, answered within 30 days and logged; the operator's liability and an outside review stay [open]. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind: design, waits, build or country (Part 0). |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | OBT-GOV-7-04: an outline and a working minimum are working drafts (Parts 4 and 12 named statuses the rule did not list). |
| v0 working draft | 13 December 2026 | Rows that stated a duty with no verb now use "shall" ("shall not" for "no issuer may"): 7-05, 7-06, 10-02, 10-03, 12-04, 12-06; 12-07 names its two cases as the only ones. No duty changed. |
| v0 working draft | 20 December 2026 | 10-03: the runner of the Business Key test is built (Part 6 OBT-CHK-7.5-08), so its open point is closed. "Its engine is listed" is for receipts only: an issuer of Business Keys has no engine (Part 6 OBT-CHK-8-03). |
| v0 working draft | 28 December 2026 | 12-03: the log also holds each ask and each run of a test again of Part 5 OBT-REG-6-05, and each run that the list operator missed: for an ask, the time that it names and each change that it covers (a change learned of later gets an entry of its own); for a run, the build and the result; for a missed run, the time missed and the new time (it held decisions only). A missed run of a listing is logged without the applicant's name until it is listed. 12-08: an issuer may also ask for a review of a run that the list operator missed, for a listing or a test again, and the answer says why it was missed and the new time (it named decisions only). |
