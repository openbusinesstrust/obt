# OBT Part 8: Privacy and security

**Version:** v0 working draft, 5 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code, schemas, test vectors and packs under Apache 2.0 (Part 9). The
editors' company seeks no patent on what this document describes. Part 9 gives the
royalty-free promise of every contributor (Regulation (EU) No 1025/2012, Annex II).

## Foreword

This document is Part 8 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track record. Each part keeps its own security
and privacy considerations (Part 0 principle E2); this part holds the analysis for the whole family and the
requirements every part meets.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- The worst threats are a stolen issuer key, a fake issuer, a receipt shown with another document, and a future
  computer that breaks today's signatures while receipts are still checked.
- Each has a control in the parts: the key stays in hardware, a checker trusts only listed issuers, a receipt binds
  its document by hash, and receipts get fresh time stamps before an algorithm ages.
- A credential holds no free text but two members a checker shows as data and never acts on (a registered name and an
  Agent Permit's purpose), so it cannot carry an instruction to an AI agent.
- Personal data is kept to the least: tax numbers are hidden unless the holder shows them, and a receipt names no
  person.
- The issuer is never asked about the credential being checked.
- The open checker and test packs get a security policy and a private way to report a weakness.

## Introduction

OBT credentials are relied on by machines, at speed, often with no person looking. A forged or misused credential
can move money or tax at scale. This part analyses the threats to the family with the ETSI method, states the
security and privacy requirements every part meets, and says how the open code is kept safe.

## 1 Scope

The present document specifies the assets and actors of the family (clause 4), the threat and risk analysis
(clause 5), the security requirements (clause 6), the privacy requirements (clause 7) and the duties of the open
checker and packs (clause 8). Parts 2 and 11 state their own security and privacy considerations (their clauses 13 and 14). Part 4 states its
threats and their controls (its clause 9). The threats of Part 12 (Track Record) come with its normative text, and
their controls with them **[open]**.

## 2 References

### 2.1 Normative references

- [1] ETSI TS 102 165-1 V5.3.1 (2025-02): "Cyber Security (CYBER); Methods and protocols; Part 1: Method and pro forma
  for Threat, Vulnerability, Risk Analysis (TVRA)".
- [2] Regulation (EU) 2016/679 (GDPR).
- [3] Regulation (EU) No 910/2014 as amended by Regulation (EU) 2024/1183 (eIDAS).
- [4] Regulation (EU) 2024/2847 (Cyber Resilience Act).
- [5] OBT Part 1 (`obt-part1-business-key.md`), Part 3 (`obt-part3-compliance-receipt.md`), Part 6
  (`obt-part6-checking-and-tests.md`).

### 2.2 Informative references

- [i.1] Directive (EU) 2022/2555 (NIS2).
- [i.2] IETF RFC 9116: "A File Format to Aid in Security Vulnerability Disclosure" (`security.txt`).

## 3 Definition of terms, symbols and abbreviations

- **asset**, **threat**, **likelihood**, **impact**, **risk**: as in [1]. Risk is the product of likelihood (1 to 3)
  and impact (1 to 3): 1 or 2 is minor, 3 or 4 major, 6 or 9 critical ([1] clause 6.8.2, table 15).
- **seal key**: the private key of an issuer's seal certificate, which signs its credentials and status lists.

## 4 Assets and actors

| Asset | Why it matters |
| --- | --- |
| The issuer's seal key | It makes every credential and status list of that issuer |
| The OBT issuer list | It decides which issuers a checker trusts |
| A holder's key | It proves that the one who shows the Business Key holds its holder key: the business, or software the business lets hold it (Part 1 clause 8.1) |
| A credential and the document it names | What a relying party relies on |
| The status lists | They say whether a credential still stands |
| The time stamps | They let a credential be checked after its certificate expires |
| The personal data of a sole trader or a buyer | A sole trader is a natural person; a tax number is personal data |
| The open checker, the rules bundle and the packs | Every checker and engine test relies on them |

The actors are those of Part 0 clause 7. A threat agent may be a fraudster, a competitor, a curious checker, an
issuer's insider, or a well-resourced attacker with a future quantum computer.

## 5 Threat and risk analysis

Likelihood and impact as [1] tables 3 and 14, the risk as its table 15, judged by the editors without the control.
The control is the clause that brings the risk down.

| # | Threat | Asset | Likelihood | Impact | Risk | Control |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | The seal key is stolen, and receipts are forged | Seal key | 2 | 3 | 6 critical | OBT-SEC-6-02 (hardware, never exported); revocation with its time, checked at the time-stamp time (Part 3 OBT-RCP-10-07) |
| T2 | A fake issuer signs a credential | Issuer list | 3 | 3 | 9 critical | A chain to a listed authority only, else "unknown issuer" (Part 3 OBT-RCP-8-02, 10-02) |
| T3 | Another customer of a listed authority signs | Issuer list | 2 | 3 | 6 critical | The issuer list pins each issuer's identifier (Part 3 OBT-RCP-10-06) |
| T4 | A real receipt is shown with another document | Credential and document | 3 | 2 | 6 critical | The binding by hash; an e-invoice by its canonical form (Part 3 clause 8.2 step 9, OBT-RCP-5.3-19) |
| T5 | A receipt of a cancelled document is relied on | Status lists | 2 | 2 | 4 major | The status list (Part 3 clause 9) |
| T6 | A status list is forged or replayed, or a stolen seal key replaces an issuer's lists | Status lists | 2 | 3 | 6 critical | Signed by the issuer, short `exp`, a host that cannot change it; the list's chain checked as the credential's, under the issuer's pin and naming the issuer's `organizationIdentifier` whatever its key (a stolen key certified under another listed identity vouches for no one), and its signer's revocation read at the time of the check (Part 3 9.3-03, 9.3-04); the host takes only a signer on the issuer list and not revoked, and a revoked key leaves its registry (9.5-02, 9.5-03) |
| T7 | Words in a credential instruct an AI agent | Credential | 3 | 2 | 6 critical | No free text but a registered name, closed lists, an unknown member refused; a name or a terms document read as data (Part 0 principle C2; OBT-SEC-6-07) |
| T8 | Receipt addresses are guessed and read | Credential | 2 | 2 | 4 major | 128 random bits, a rate limit, no tax number at the address (Part 3 OBT-RCP-5.3-13, 7-05) |
| T9 | The issuer learns who checks, and when | Personal data | 2 | 2 | 4 major | No call home: status lists fetched whole (OBT-PRIV-7-04); a list on the OBT host also hides the fetch (Part 3, OBT-RCP-9.5-01) |
| T10 | A holder is followed across its presentations | Personal data | 2 | 2 | 4 major | Several holder keys (Part 1 OBT-KEY-7-07); zero-knowledge proofs later |
| T11 | A quantum computer breaks today's signatures within a receipt's life | Seal key, time stamps | 3 | 3 | 9 critical | OBT-SEC-6-09: archive time stamps (Part 3 OBT-RCP-7-10) and a new algorithm by a new type (Part 3 OBT-RCP-6.1-05). [1] clause 6.8.0 classes a risk as critical when the time a protection has to last, plus the time to replace it and to trust its successor, exceeds the time to break it; its table 14 note 2 counts this attack as likely |
| T12 | A time-stamping certificate expires or is revoked within a receipt's life | Time stamps | 2 | 3 | 6 critical | Archive time stamps (Part 3 OBT-RCP-7-10) |
| T13 | A wrong VAT decision reaches many buyers | Credential | 2 | 3 | 6 critical | `suspended` at the next status fetch (Part 3 OBT-RCP-9.3-02); a tested engine version (Part 6 clause 7) |
| T14 | A changed checker or pack is published | Open code | 2 | 3 | 6 critical | Signed-off contributions and the editors' review (Part 9 clauses 6 and 8); the rules bundle tested against the issuer's own rules (Part 6 Annex A); clause 8 |
| T15 | A crafted input makes a checker run without end | Open code | 2 | 1 | 2 minor | Read limits (Part 6 OBT-CHK-5.2-04) |
| T16 | A holder's key is stolen | Holder key | 2 | 2 | 4 major | The key is cancelled within one day of the report (Part 1 OBT-KEY-7-04) |
| T17 | A presentation is replayed | Credential | 3 | 2 | 6 critical | The checker's nonce and audience (Part 1 OBT-KEY-8-04); a signature over the request (Part 4) |
| T18 | An agent acts beyond its mandate | Credential | 3 | 3 | 9 critical | The mandate is the business's own, kept and checked by its own software before it signs (Part 2): no OBT document holds it, and no checker reads a limit. OBT's part: an outside agent acts only within the acts and dates of its Agent Permit, and a business cancels a key or a permit at once (Part 1 7-04, Part 2) |
| T19 | A time-stamping key is stolen, and stamps are back-dated | Time stamps | 1 | 3 | 3 major | A qualified time-stamping authority only (eIDAS Art. 42; the OBT list of time-stamp authorities, Part 3 OBT-RCP-7-04); **[open]**: a checker that reads the time-stamping certificate's revocation at the stamp's time (the reference checker does not yet) |
| T20 | A business is named as a part of a delivery it did not agree to, claims a part of a deal it is not in, or a part shows a subcontractor's price or the buyer above the seller | Deal steps, personal data | 2 | 2 | 4 major | A part note is the subcontractor's own signature by its holder key, after an approver's yes; the pointer goes down only; the note holds nothing of the subcontractor's deal and a salted `for` (Part 11 clause 8.8, 9-13; Part 2 OBT-PMT-11-07) |

**[open]**: the full TVRA pro forma of [1] Annex A, with each vulnerability rated, comes in January 2027.

## 6 Security requirements

| Id | Requirement |
| --- | --- |
| OBT-SEC-6-01 | Each part takes its algorithms from one list. Version 0 seals a receipt with ES256 (Part 3 OBT-RCP-6.1-02) and takes an EC P-256 holder key (Part 1 OBT-KEY-5.2-05). A new algorithm comes with a new type, and a credential already issued stays checkable (Part 0 principle A2). [SEC] |
| OBT-SEC-6-02 | An issuer keeps its seal key in hardware it cannot be exported from (a hardware security module or a cloud key service). It never writes a private key to a file, a list, a log or a command line. [SEC] |
| OBT-SEC-6-03 | When a seal key may have leaked, the issuer has its certificate revoked with the time of the compromise. A checker relies on the revocation at the time-stamp time, never on the status list alone: an index the issuer did not use reads "valid" (Part 3 OBT-RCP-10-07). [SEC] |
| OBT-SEC-6-04 | An issuer's new seal certificate names the same `organizationIdentifier` as the old one. The OBT issuer list pins that identifier (Part 3 OBT-RCP-10-06), so a checker knows the issuer across a change of key. [SEC] |
| OBT-SEC-6-05 | A credential a single holder shows is bound to the holder's key, and its presentation carries the checker's nonce and audience (Part 1). A receipt binds its document instead: both parties hold it (Part 3 OBT-RCP-6.1-01). [SEC] |
| OBT-SEC-6-06 | Every credential has a status entry, in a list its issuer signs, with a short `exp`, served where the host cannot change it (Part 3 clause 9). [SEC] |
| OBT-SEC-6-07 | A credential holds no free text but a business's name as its register gives it (Part 1), which a pattern keeps to one line, and an Agent Permit's `ts12.purpose` (Part 2 OBT-PMT-5.6-04), one sentence of a safe pattern: every other member is a closed list or a pattern, and a checker refuses a member its type does not define (Part 0 principle C2). A deal step (Part 11) names its terms document by its digest only. A name, a permit's purpose, a value from a country block and the text of a terms document are shown as data, never acted on. [SEC] |
| OBT-SEC-6-08 | A checker bounds what it reads and never passes a step it did not finish (Part 6 OBT-CHK-5.2-04). [SEC] |
| OBT-SEC-6-09 | A credential that shall be checkable for years gets archive time stamps before its signature's or its time stamp's algorithm ages (Part 3 OBT-RCP-7-10). Each year the editors weigh the family's algorithms by [1] clause 6.8.0, and start a new type with a new algorithm in time. [SEC] |
| OBT-SEC-6-10 | An issuer logs each issuance, each status change and each key event, with its time. [SEC] |
| OBT-SEC-6-11 | An issuer that issues credentials within a paid service is a trust service provider ([3] Art. 3(16)(g)). It manages the risks of the service and notifies a breach with a significant impact within 24 hours ([3] Art. 19a(1)), and NIS2 applies to it whatever its size ([i.1] Art. 2(2)(a)(ii)); Part 3 Annex E. [SEC] |

## 7 Privacy requirements

| Id | Requirement |
| --- | --- |
| OBT-PRIV-7-01 | A credential holds only the members its part defines, each needed for its purpose ([2] Art. 5(1)(c)). A receipt names no person, address or line description (Part 3 clause 5.4). [PRIV] |
| OBT-PRIV-7-02 | Tax numbers are selectively disclosable, hidden unless the holder shows them, with decoy digests ([2] Art. 25(2); Part 3 clause 6.3). [PRIV] |
| OBT-PRIV-7-03 | A sole trader is a natural person: its name and tax number are personal data, and each part treats them so. [PRIV] |
| OBT-PRIV-7-04 | A checker never asks the issuer about one credential: it fetches whole status lists, and contacts the issuer for nothing else (Part 6 OBT-CHK-5.1-05). An issuer that hosts its own list sees that the list was fetched, and from where, never which credential; a list on the OBT host (Part 3, OBT-RCP-9.5-01) hides the fetch too. [PRIV] |
| OBT-PRIV-7-05 | No personal data goes on a ledger or a chain: only salted commitments, whose salts the issuer can erase. [PRIV] |
| OBT-PRIV-7-06 | Each part says what its credential links: a receipt is linkable to its seller (Part 3 clause 12), a Business Key to its holder key (Part 1 clause 12). [PRIV] |
| OBT-PRIV-7-07 | An issuer keeps the personal data of its attestation service logically separate from its other data ([3] Art. 45h; Part 3 OBT-RCP-7-09). [PRIV] |
| OBT-PRIV-7-08 | A receipt is kept until its `exp`, which the governing State's keeping period sets (Part 3 OBT-RCP-5.2-05). Erasing the data a replay of its decision needs ends the replay, not the receipt (Part 3 OBT-RCP-7-07). [PRIV] |
| OBT-PRIV-7-09 | The public address of a receipt serves it without disclosures (Part 3 OBT-RCP-7-05). [PRIV] |
| OBT-PRIV-7-10 | A checker that runs in a browser sends the credential and the document nowhere. [PRIV] |

## 8 The open checker and packs

The reference checker, the rules bundle and the VAT packs are free and open-source software ([4] Art. 3, point (48)),
published under Apache 2.0 (Part 9).

| Id | Requirement |
| --- | --- |
| OBT-SEC-8-01 | The editors keep, for the open code, the duties [4] Art. 24 gives an open-source software steward, whatever role that law gives them: a documented cybersecurity policy that fosters secure development and the handling of vulnerabilities, voluntary reporting as Art. 15 describes, and cooperation with market surveillance authorities on request. [SEC] |
| OBT-SEC-8-02 | The editors report an actively exploited vulnerability in the open code as [4] Art. 14 asks of a manufacturer, whether or not that law binds them. Art. 14 applies from 11 September 2026, the rest of [4] from 11 December 2027 ([4] Art. 71(2)). [SEC] |
| OBT-SEC-8-03 | Each public repository says how to report a vulnerability in private: a security policy file (`SECURITY.md`) and the host's private reporting (on GitHub, its private vulnerability reporting), which needs no mailbox. The OBT site publishes a `security.txt` [i.2] at `https://openbusinesstrust.eu/.well-known/security.txt` that names the same contact, with an `Expires` less than a year ahead. [SEC] |
| OBT-SEC-8-04 | A fix of a vulnerability in the checker or the rules ships with a test that fails without it (Part 9 OBT-GOV-7-01). [SEC] |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | First text: assets and actors, eighteen threats rated by the TVRA method of ETSI TS 102 165-1 with their controls, eleven security and ten privacy requirements for every part, and the duties of the open checker and packs under the Cyber Resilience Act. Open: the full TVRA pro forma (January 2027), Parts 2 and 4's controls, the security contact. |
| v0 working draft | 2 December 2026 | OBT-SEC-8-03 is no longer open: the contact is each repository's private vulnerability reporting with its `SECURITY.md`, and the site's `security.txt` names it (it was "the contact address; no mailbox exists yet"). |
| v0 working draft | 2 December 2026 | OBT-PRIV-7-04, the executive summary and T9's control say what a status list fetch shows the issuer, instead of "the issuer never learns who checks" (an issuer may host its own list, Part 3 OBT-RCP-9.5-01). |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 3 December 2026 | T6 also covers a stolen seal key that replaces an issuer's lists, with its controls (the list's chain checked as the credential's, its signer's revocation, the host's own check, Part 3 9.3-03, 9.3-04, 9.5-02, 9.5-03). T19 (new): a stolen time-stamping key, its revocation check **[open]**. |
| v0 working draft | 3 December 2026 | A holder's key proves that the one who shows a Business Key holds its holder key (the business, or software it lets hold it), as Part 1 clause 8.1 says; T6's control names the issuer check of 9.3-03 and the host's of 9.5-02. |
| v0 working draft | 3 December 2026 | T6's control names the issuer check of a status list (Part 3 9.3-03: the pin and the issuer's identifier, whatever the key). |
| v0 working draft | 3 December 2026 | OBT-SEC-6-07 names the one free-text member, a business's registered name, and the terms document of a deal step (by its digest only); T7's control says the same. T18's control: the mandate stays with the business, and an outside agent acts only within its permit. |
| v0 working draft | 4 December 2026 | Parts 2 and 11 are working drafts with their own security and privacy clauses; OBT-SEC-6-07 also names an Agent Permit's `ts12.purpose`, the other text member. Part 12 (an outline) states its threats with its normative text. |
| v0 working draft | 4 December 2026 | The executive summary names the two text members a checker shows as data; "must" left out of the summary and T11. |
| v0 working draft | 4 December 2026 | Clause 1: Part 4 states its threats and their controls in its own clause 9. |
| v0 working draft | 5 December 2026 | T20: the parts of a delivery (Part 11 clause 8.8). |
| v0 working draft | 5 December 2026 | Foreword: the list of the family names Part 12, Track Record. |
