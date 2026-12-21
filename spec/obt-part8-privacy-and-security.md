# OBT Part 8: Privacy and security

**Version:** v0 working draft, 20 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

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
- Each has a control in the parts. The key stays in hardware, a checker trusts only listed issuers, a receipt binds
  its document by hash, and receipts get fresh time stamps before an algorithm ages.
- A credential holds no free text except two members, a registered name and an Agent Permit's purpose. A checker
  shows them as data and never acts on them, so a credential cannot carry an instruction to an AI agent.
- Personal data is kept to a minimum. Tax numbers are hidden unless the holder shows them, and a receipt names no
  person.
- The issuer is never asked about the credential being checked.
- The open checker and test packs get a security policy and a private way to report a weakness.

## Introduction

Machines rely on OBT credentials at speed, often with no person looking. A forged or misused credential can move
money or tax at scale. This part analyses the threats to the family with the ETSI method. It states the security and
privacy requirements every part meets, and how the open code is kept safe.

## 1 Scope

The present document specifies the assets and actors of the family (clause 4) and its threat and risk analysis
(clause 5). Clauses 6 and 7 state the security and privacy requirements. Clause 8 states
the duties of the open checker and packs.

Parts 2 and 11 state their own security and privacy considerations, in their clauses 13 and 14. Part 4 states its
threats and their controls in its clause 9. The threats of Part 12 (Track Record) come with its normative text, and
their controls with them **[open: build]**.

## 2 References

### 2.1 Normative references

- [1] ETSI TS 102 165-1 V5.3.1 (2025-02): "Cyber Security (CYBER); Methods and protocols; Part 1: Method and pro forma
  for Threat, Vulnerability, Risk Analysis (TVRA)".
- [2] Regulation (EU) 2016/679 (GDPR).
- [3] Regulation (EU) No 910/2014 as amended by Regulation (EU) 2024/1183 (eIDAS).
- [4] Regulation (EU) 2024/2847 (Cyber Resilience Act).
- [5] OBT Part 1 (`obt-part1-business-key.md`), Part 2 (`obt-part2-agent-permit.md`), Part 3 (`obt-part3-compliance-receipt.md`), Part 6
  (`obt-part6-checking-and-tests.md`).
- [6] ETSI TS 119 312 V2.1.1 (2026-06): "Electronic Signatures and Trust Infrastructures (ESI); Cryptographic Suites".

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
| A holder's key | It proves that whoever shows the Business Key holds its holder key: the business, or software the business lets hold it (Part 1 clause 8.1) |
| A credential and the document it names | What a relying party relies on |
| The status lists | They say whether a credential still stands |
| The time stamps | They let a credential be checked after its certificate expires |
| The personal data of a sole trader or a buyer | A sole trader is a natural person; a tax number is personal data |
| The open checker, the rules bundle and the packs | Every checker and engine test relies on them |
| A business's mandate and its versions | They decide what its software may sign for it (Part 2 clause 11) |
| A business's log: its kept steps and its decision record | A replay of it shows what was signed against the mandate (Part 2 clause 11.3) |
| An approver's passkey | It approves mandate versions and steps (Part 2 clause 12) |

The actors are those of Part 0 Annex B. A threat agent may be a fraudster, a competitor, a curious checker, an
issuer's insider, or a well-resourced attacker with a future quantum computer.

## 5 Threat and risk analysis

The editors rate likelihood and impact as in [1] tables 3 and 14, and the risk as in its table 15, without the
control. The control is the clause that brings the risk down.

| # | Threat | Asset | Likelihood | Impact | Risk | Control |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | The seal key is stolen, and receipts are forged | Seal key | 2 | 3 | 6 critical | OBT-SEC-6-02 (hardware, never exported); revocation with its time, checked at the time-stamp time (Part 3 OBT-RCP-10-07) |
| T2 | A fake issuer signs a credential | Issuer list | 3 | 3 | 9 critical | A chain to a listed authority only, else "unknown issuer" (Part 3 OBT-RCP-8-02, 10-02) |
| T3 | Another customer of a listed authority signs, or the issuer's own website or e-mail certificate under that authority signs | Issuer list | 2 | 3 | 6 critical | The issuer list pins each issuer's identifier (Part 3 OBT-RCP-10-06) and the policies of its seals; a website, client or e-mail certificate never seals (OBT-RCP-10-08) |
| T4 | A real receipt is shown with another document | Credential and document | 3 | 2 | 6 critical | The binding by hash; an e-invoice by its canonical form (Part 3 clause 8.2 step 9, OBT-RCP-5.3-19) |
| T5 | A receipt of a cancelled document is relied on | Status lists | 2 | 2 | 4 major | The status list (Part 3 clause 9) |
| T6 | A status list is forged or replayed, or a stolen seal key replaces an issuer's lists | Status lists | 2 | 3 | 6 critical | Signed by the issuer, short `exp`, a host that cannot change it; the list's chain checked as the credential's, under the issuer's pin and naming the issuer's `organizationIdentifier` whatever its key (a stolen key certified under another listed identity vouches for no one), and its signer's revocation read at the time of the check (Part 3 9.3-03, 9.3-04); the host takes only a signer on the issuer list and not revoked, and a revoked key leaves its registry (9.5-02, 9.5-03) |
| T7 | Words in a credential instruct an AI agent | Credential | 3 | 2 | 6 critical | No free text but a registered name, closed lists, an unknown member refused; a name or a terms document read as data (Part 0 principle C2; OBT-SEC-6-07) |
| T8 | Receipt addresses are guessed and read | Credential | 2 | 2 | 4 major | 128 random bits, a rate limit, no tax number at the address (Part 3 OBT-RCP-5.3-13, 7-05) |
| T9 | The issuer learns who checks, and when | Personal data | 2 | 2 | 4 major | No call home: status lists fetched whole (OBT-PRIV-7-04); a list on the OBT host also hides the fetch (Part 3, OBT-RCP-9.5-01) |
| T10 | A holder is followed across its presentations | Personal data | 2 | 2 | 4 major | Several holder keys (Part 1 OBT-KEY-7-07); zero-knowledge proofs later |
| T11 | A quantum computer breaks today's signatures within a receipt's life | Seal key, time stamps | 3 | 3 | 9 critical | OBT-SEC-6-09 and 6-14 to 6-17: archive time stamps (Part 3 OBT-RCP-7-10), a new algorithm by a new type (Part 3 OBT-RCP-6.1-05), the signal, the order of the move and the field sizes. Not at risk: a member that a holder keeps back is in a document only as a salted SHA-256 digest, and OBT signs and does not encrypt, so no document is kept today to be read later. [1] clause 6.8.0 classes a risk as critical when the time a protection has to last, plus the time to replace it and to trust its successor, exceeds the time to break it; its table 14 note 2 counts this attack as likely |
| T12 | A time-stamping certificate expires or is revoked within a receipt's life | Time stamps | 2 | 3 | 6 critical | Archive time stamps (Part 3 OBT-RCP-7-10) |
| T13 | A wrong VAT decision reaches many buyers | Credential | 2 | 3 | 6 critical | `suspended` at the next status fetch (Part 3 OBT-RCP-9.3-02); a tested engine version (Part 6 clause 7) |
| T14 | A changed checker or pack is published | Open code | 2 | 3 | 6 critical | Signed-off contributions and the editors' review (Part 9 clauses 6 and 8); the rules bundle tested against the issuer's own rules (Part 6 Annex A); clause 8 |
| T15 | A crafted input makes a checker run without end | Open code | 2 | 1 | 2 minor | Read limits (Part 6 OBT-CHK-5.2-04) |
| T16 | A holder's key is stolen | Holder key | 2 | 2 | 4 major | Kept in hardware, used only by its signing service (OBT-SEC-6-13); the key is cancelled within one day of the report (Part 1 OBT-KEY-7-04) |
| T17 | A presentation is replayed | Credential | 3 | 2 | 6 critical | The checker's nonce and audience (Part 1 OBT-KEY-8-04); a signature over the request (Part 4) |
| T18 | An agent acts beyond its mandate | Credential | 3 | 3 | 9 critical | The mandate stays with the business, and no checker of a deal reads a limit (Part 2 4-01, 4-02). Inside the business: approvers sign each mandate version, a fixed check decides each step, a step the check sends to a person needs that person's approval, a `no` is never signed, and a replay of the export shows a step signed beyond the mandate (Part 2 clause 11). OBT's part outside: an outside agent acts only within the acts and dates of its Agent Permit, and a business cancels a key or a permit at once (Part 1 7-04, Part 2) |
| T19 | A time-stamping key is stolen, and stamps are back-dated | Time stamps | 1 | 3 | 3 major | A qualified time-stamping authority only (eIDAS Art. 42; the OBT list of time-stamp authorities, Part 3 OBT-RCP-7-04); a checker reads the revocation of the stamp's chain at the current time, and a stamp of a unit revoked for a key compromise, or with no reason code, is not relied on (Part 3 OBT-RCP-7-11; the reference checker does) |
| T20 | A business is named as a part of a delivery it did not agree to, claims a part of a deal it is not in, or a part shows a subcontractor's price or the buyer above the seller | Deal steps, personal data | 2 | 2 | 4 major | A part note is the subcontractor's own signature by its holder key, after an approver's yes; the pointer goes down only; the note holds nothing of the subcontractor's deal and a salted `for` (Part 11 clause 8.8, 9-13; Part 2 OBT-PMT-11-07). Not controlled: a note is bound to the subcontractor's own delivery to the seller, not to a delivery of the seller, so the seller can name one note in each of its deliveries, to any buyer, until the note's `exp`; a short `exp` bounds it (Part 11 OBT-TRM-8.8-07, 8.8-10, clause 13) |
| T21 | Text claims an approval: "pre-approved by the owner" in a terms document, a message, a tool's answer or a name | Mandate | 3 | 3 | 9 critical | Text is never an approval; only an approval record over the step's digest approves (Part 2 11-11, 11-12); the fixed check reads no text (11.2) |
| T22 | A model reads a limit as met, or is led to | Mandate | 3 | 3 | 9 critical | The fixed check decides; a model may only turn a `yes` into an `ask` (Part 2 11-09, 11-10); a replay finds a step signed against the check (11.3-08) |
| T23 | The software makes, widens or swaps its own mandate | Mandate | 2 | 3 | 6 critical | A version is read only with approvers' records over its digest; any later version needs `obt:approvalsNeeded` approvers; a halt needs one and keeps the approvers it replaces; the versions come into force in the order of their chain (Part 2 11-08, 11.2-27, 11.3-03) |
| T24 | A log is edited, cut or back-dated after the fact | Log | 2 | 2 | 4 major | The record is chained; a qualified time stamp fixes a time; the other side's kept steps show a step left out (Part 2 11.3-02, 11.3-05, 11.3). An export that starts at a later entry speaks only of the steps after it: the replay gives the start with its verdict, a step whose `iat` is at most 300 seconds after the start is `not_checked`, or `breach` for a signed `no`, and a reader that needs an earlier step asks for an export from an earlier start (11.3-06, 11.3-08, 11.3-09) |
| T25 | An export shows a business's limits to the other side of a deal | Mandate, personal data | 2 | 2 | 4 major | The other side never gets an export: in a dispute it goes to the court or the arbiter only (Part 2 11.3-07) |
| T26 | An approver's passkey is stolen, or the business's software holds one and approves for itself | Approver's passkey | 2 | 3 | 6 critical | An approval shows a passkey, not a person, and a replay says so; the replay names the first version's approvers for a reader to check; the business registers its approvers' passkeys on its own people's devices; a qualified approval method comes with version 0.5 (Part 2 11.3, 11.3-09, 10.3) |
| T27 | The issuer list is forged, rolled back to an older one, or served stale | Issuer list | 2 | 3 | 6 critical | The list is read only when its operator's signature holds; an older sequence number or an expired list is not read; a service is never removed, only withdrawn, so its past status stays readable (Part 5 OBT-REG-5-01 to 5-03, 7-03) |
| T28 | The list operator lists an issuer that does not meet the rules, its own company among them | Issuer list | 2 | 3 | 6 critical | The criteria are public and the only ones; each decision is in a dated public log with the criterion it rests on; the operator's company is listed as any other, its report public (Part 5 clause 6, Part 9 OBT-GOV-12-01, 12-03, 12-04) |
| T29 | A listed issuer vouches for a shell or a missing trader: its own customer pays it, and a wrong key costs it little | Credential | 2 | 3 | 6 critical | The issuer checks the business before it issues and states each fact with its source and date (Part 1 clause 8); the list operator withdraws an issuer that issues against the rules of its kind (Part 5 OBT-REG-6-03). Not controlled: a key states a registration, never that the business still trades or pays the VAT it charges (Part 1 clause 8), and a receipt states a decision, never that the seller paid the VAT to the State; a buyer that relies on more checks it itself |
| T30 | A business claims steps the other side never got, or shows fewer steps to stay under a total | Log | 2 | 2 | 4 major | With the other side's notes in the export, a replay says which steps another party signed for, and how many of the steps each total counts rest on the business's own word (Part 2 11.3-11). Not controlled: a step the business never logged and never showed is seen only in the other side's own record; a record made again as a whole is found only against a time stamp of its last entry (Part 2 11.3-05) or another copy; a got note is the other side's word, so for a payment the payee's own; a note is only as good as the business that signed it (a business can send steps to a shell of its own, so a reader holds the note's business against the one the step should have gone to); a key compromised and revoked later can sign notes dated before its revocation, bounded only by a qualified time stamp over the note (as Part 11 7-07 has it for a step) |
| T31 | A signed key, permit, step or note is sent again in another valid text of the same signature (an ECDSA signature's s or n minus s, another last character of its base64url), so one thing would have two names | Credential, deal steps | 3 | 1 | 3 major | Every OBT name of a signed thing is a digest of its signing input, never of its signature: a key (Part 1 OBT-KEY-6.4-01), a permit (Part 2 OBT-PMT-6.4-01), a step (Part 11 OBT-TRM-6.2-01), a part note (Part 11 OBT-TRM-8.8-03), a cancel note (Part 11 OBT-TRM-7-25). A time stamp and a key binding cover the text as sent, so another text fails them (Part 3 OBT-RCP-8.3-02) |
| T32 | An approval page mixes the other side's text, or a model's summary, with the step's own members, so that an approver approves what a text says, not what the step holds | Mandate | 3 | 3 | 9 critical | Each text on the page names who wrote it; the members, the checked facts and the texts of fixed rules come first; a model's words are never marked as a member's own (Part 2 12-09, 12-10). Not controlled: an export carries no bytes shown (Part 2 11.3-06), so only the business's kept record shows the marks (12-05) |
| T33 | A new mandate version hides a widening, or swaps an approver for a passkey the software holds, in a long page, and an approver approves it unseen | Mandate | 2 | 3 | 6 critical | The page of a mandate version is a fixed function of its inputs; it shows the approvers and the rules, the changes first, and marks each widening, each approver added or changed, and each change it cannot judge (Part 2 12-11) |
| T34 | A helper of the software (a model, an agent it runs) gets the business's key to sign, or an agent gives its permit's key, or its signing, to another party | Holder key, credential | 2 | 3 | 6 critical | A helper reaches the key only through the software's signing: a step after the mandate check, any other text under its own rule; another party acts only under a permit of its own, and a permit signed with a permit's key fails (Part 2 4-04, 4-05, 8.3-01). Not controlled: a checker sees that the key signed, never who asked |
| T35 | A cache in front of a receiver keeps an answer to a call that presents, and gives it to another caller: its nonce, and content meant for one business | Credential, personal data | 2 | 2 | 4 major | Every HTTP answer to a request that carries an OBT field or a presentation, and every answer that carries a nonce, says `Cache-Control: no-store` (Part 4 OBT-PRS-4.3-06) |
| T36 | An approver widens the mandate by habit, one touch at a time, until the agent may do far more than anyone meant | Mandate | 2 | 3 | 6 critical | A widening comes only with a step that the check asked about, and only when the approver asks for it. Its new permission is the permission whose duty gave the `ask`, without that duty, narrowed to one signer, kind, side and currency, with a limit and an end, so no `no` becomes a `yes`. Its page marks it, the approvers of the version in force approve it, and the replay reads it (Part 2 12-11, 12-12, 12-13). Not controlled: how many steps pass under a widening that has no total; each widening is a version in the business's record |
| T37 | A caller asks the mandate's decision point about steps it makes up, to learn the mandate's limits one answer at a time (the price room), or to fill the business's totals with holds | Mandate | 2 | 3 | 6 critical | The decision point answers only the business's own policy enforcement points (PEPs), never a model, and it offers no search; no decision goes to a party outside the business (Part 2 11.4-01, 11.4-10). A PEP asks only about a step it would sign, a list of alternatives is refused, a list holds at most 64 evaluations, a step is checked once under a version, and each check is in the log (11.4-04, 11.4-08, 11.4-09, 11.4-11, 11-05). A hold that stays makes the check answer `no` or `ask` sooner, never `yes`, and it ends by itself once its step closes, no check can pass it, or the calendar month after its check has ended (11.4-07). The business trusts its own PEPs with its budget: a PEP that asks about steps it does not sign holds that budget until the holds end (11.4-11). Not controlled: a PEP of the business that is itself taken over; its checks are in the log, and its holds end when their steps close or their months end |
| T38 | A PEP presents an approval of another step, an approval it made up, or one that no longer applies, to turn an `ask` into a `true` | Mandate | 2 | 3 | 6 critical | The decision point reads only the approval's `id`, finds the record in the business's own record, and runs 12-07 for the step whose digest it computed, for an approver that the answer names; a step that has closed or lapsed gets no `true`, and the closing time is the earliest of the step's `until` and the time the proposal it answers closes: its `until`, a sealed call's `sealed_until`, or sooner as the business's record shows (Part 2 11.4-02, 11.4-03, 11.4-06, 11.4-07) |
| T39 | Two requests to the mandate's decision point at the same time, a clock that goes back, or a crash between a decision and its write, leave a record that says what did not happen: one budget used twice, a step checked twice, an entry before the one it follows, a step signed with no `signed` entry | Mandate, record | 2 | 3 | 6 critical | What one answer adds is written in one write, all of it or none, and only when nothing the decision point read has changed (the record's last entry, the steps the business keeps); else nothing is written and the decision point decides again. Only the software's own signing signs, and its own call is decided again before it signs. Each entry's `at` is the later of the clock and the entry before it, and the software's own signing logs `signed` in the same write as the step it keeps (Part 2 11.4-13, 11.3-02). A record that cannot be read gives no decision and no write (11.4-08). The decision point writes no entry that a replay would set aside (11.3-12). The replay finds any record that breaks this (11.3-08) |
| T40 | A thief of an Agent Permit's key signs steps within the permit's acts and dates, or collects the steps addressed to the business and takes them, and the business learns of it only when the other side invoices or delivers | Credential, deal steps, log | 2 | 3 | 6 critical | The permit names where the business takes copies (`copies_to`, Part 2 5.8, version 1 draft), and the thief cannot change it. Each receiver that serves a door can send there a copy of what it says about each step that the permit's key signed or took: its got note or refusal note, and a got note it took from a collector (Part 4 OBT-PRS-5.1-12). The business's software checks each copy, and, for a step the permit's key signed, reads the agent's own whole record twice after the copy came, from before the step's `iat`; it cancels the permit at once, with its status list and a cancel note to each door a copy named, only when neither read holds the step, and tells a person of a collected step that the record does not keep (Part 2 5.8-02, 5.8-03, 7-08, 9.1). A receiver sends a copy only for a permit that passed its check, so a caller with no valid permit aims no copies (Part 4 OBT-PRS-5.1-13). Not controlled: a receiver that sends no copy (a copy is best effort, and the cover grows with the receivers that serve a door); the steps that receivers took before the cancel reached them, which still bind (Part 2 9.1-05, 8.4-01); a flood of the `copies_to` address by the thief, who reads it in the permit, beyond what the business's software can take (it checks before it reads any network, and it limits by the network address a copy comes from, so the flood does not use up the copies of the other receivers, Part 2 5.8-02); a business that aims copies at an address not its own (at most 60 an hour for one permit and as many of steps refused before their signature was read, none for 24 hours after an answer that is not the business's, and at most 60 an hour over all permits to a host that answered no copy with 204 in the last 24 hours, Part 4 OBT-PRS-5.1-13); a thief that collects steps and gives no got note, which reads them unseen (the door gives them to the business's own collector too, Part 4 OBT-PRS-5.1-08); a payment note that the thief signs with the act `got` (Part 11 OBT-TRM-7-22), which no copy covers; a `copies_to` that a front proxy keeps unreachable, or that answers another status than 204 or 429, which stops each receiver's copies for 24 hours; an older valid permit with the same `cnf` key and no `copies_to`, which the thief can call with (Part 2 5.8-01); a step whose `iat` the thief sets so old that the agent's record cannot be read from before it, which a person is told of at once and the software does not cancel on (Part 2 5.8-03) |

**[open: build]**: the full TVRA pro forma of [1] Annex A, with each vulnerability rated, comes in January 2027.

## 6 Security requirements

| Id | Requirement |
| --- | --- |
| OBT-SEC-6-01 | Each part takes its algorithms from one list. Version 0 seals a receipt with ES256 (Part 3 OBT-RCP-6.1-02) and takes an EC P-256 holder key (Part 1 OBT-KEY-5.2-05). A new algorithm comes with a new type, and a credential already issued stays checkable (Part 0 principle A2). [SEC] |
| OBT-SEC-6-02 | An issuer shall keep its seal key in hardware it cannot be exported from (a hardware security module or a cloud key service). It shall never write a private key to a file, a list, a log or a command line. [SEC] |
| OBT-SEC-6-03 | When a seal key may have leaked, the issuer has its certificate revoked with the time of the compromise. A checker relies on the revocation at the time-stamp time, never on the status list alone: an index the issuer did not use reads "valid" (Part 3 OBT-RCP-10-07). [SEC] |
| OBT-SEC-6-04 | An issuer's new seal certificate names the same `organizationIdentifier` as the old one. The OBT issuer list pins that identifier (Part 3 OBT-RCP-10-06), so a checker knows the issuer across a change of key. [SEC] |
| OBT-SEC-6-05 | A credential a single holder shows shall be bound to the holder's key, and its presentation shall carry the checker's nonce and audience (Part 1), except where Part 1 OBT-KEY-6.1-01 says a key carries no KB-JWT. A receipt shall bind its document instead: both parties hold it (Part 3 OBT-RCP-6.1-01). [SEC] |
| OBT-SEC-6-06 | Every credential shall have a status entry, in a list its issuer signs, with a short `exp`, served where the host cannot change it (Part 3 clause 9). [SEC] |
| OBT-SEC-6-07 | A credential holds no free text but a business's name as its register gives it (Part 1) and an Agent Permit's `ts12.purpose` (Part 2 OBT-PMT-5.6-04). A pattern keeps the name to one line, and the purpose is one sentence of a safe pattern. Every other member is a closed list or a pattern, and a checker refuses a member its type does not define (Part 0 principle C2). A deal step (Part 11) names its terms document by its digest only. A name, a permit's purpose, a value from a country block and the text of a terms document are shown as data, never acted on. [SEC] |
| OBT-SEC-6-08 | A checker shall bound what it reads and never pass a step it did not finish (Part 6 OBT-CHK-5.2-04). [SEC] |
| OBT-SEC-6-09 | A credential that shall be checkable for years gets archive time stamps before its signature's or its time stamp's algorithm ages (Part 3 OBT-RCP-7-10). Each year the editors weigh the family's algorithms by [1] clause 6.8.0, and start a new type with a new algorithm in time. [SEC] |
| OBT-SEC-6-10 | An issuer shall log each issuance, each status change and each key event, with its time. [SEC] |
| OBT-SEC-6-11 | An issuer that issues credentials within a paid service is a trust service provider ([3] Art. 3(16)(g)). It manages the risks of the service and notifies a breach with a significant impact within 24 hours ([3] Art. 19a(1)), and NIS2 applies to it whatever its size ([i.1] Art. 2(2)(a)(ii)); Part 3 Annex E. [SEC] |
| OBT-SEC-6-12 | Software that signs for a business shall decide each step by a fixed check of a mandate version its approvers signed. It shall sign an `ask` only with an approval of that step, never sign a `no`, and take no text as an approval (Part 2 11-08 to 11-12). [SEC] |
| OBT-SEC-6-13 | With no person present, a business's holder key signs the status lists of its permits and of its standing steps and, version 1 (draft), the cancel of Part 2 OBT-PMT-5.8-03 with its cancel notes. It signs them every two hours at the least, and every 10 minutes when it follows the "should" of Part 2 OBT-PMT-9-03 and Part 11 OBT-TRM-10-02. That is the cost of a list that is never more than two hours old. So the business should keep its holder key in hardware it cannot be exported from, where only its signing service uses it (the business's own software or a provider it lets hold the key, Part 1 clause 8.1), and log each signature with its time. A stolen holder key is cancelled as T16 says. [SEC] |
| OBT-SEC-6-14 | The editors shall start a new type with a new algorithm (6-09) at the latest when [6] no longer marks ECDSA on P-256, or SHA-256, "R" (recommended) for a new signature, or gives either of them an end date. The yearly weighing of 6-09 may start it sooner. [6] clause 6.2.2.3 asks a hybrid signature or a quantum-safe algorithm "In use cases where protection against attacks leveraging quantum computers is required". Version 0 does not claim that protection, and archive time stamps keep a credential checkable (6-09, Part 3 OBT-RCP-7-10). [SEC] |
| OBT-SEC-6-15 | A move to a new algorithm shall follow this order. First the time stamps: an issuer takes the archive time stamps of Part 3 OBT-RCP-7-10 from a unit that signs with the new algorithm. Then the seals: a new receipt type (Part 3 OBT-RCP-6.1-05), and the issuer list's signature (Part 5 OBT-REG-4-05). Then the holder keys: a new Business Key type (Part 1 OBT-KEY-5.2-05), and with it the Agent Permits, deal steps, notes and status lists that a holder key signs (Parts 2 and 11). **[open: design]** A type of the new algorithm may carry the new signature alone, or a hybrid one: today's and the new one, both of which shall hold ([6] clauses 6.2.2.3 and 6.4), whose digests are SHA-384 or longer ([6] clause 5.2.2). A test type measures both before a version decides. [SEC] |
| OBT-SEC-6-16 | Once the algorithm of a type is no longer fit for use, the signature alone no longer shows when a document of that type was signed. A checker shall then rely on such a document only with a time stamp taken while the algorithm was fit, and renewed in time (Part 3 OBT-RCP-7-10, Part 11 OBT-TRM-7-07, Part 2 OBT-PMT-11.3-05). [SEC] |
| OBT-SEC-6-17 | A type with a new algorithm shall come with field sizes in Part 4 (OBT-PRS-5.1-02) that hold a key of that type as shown and the steps a call may carry (OBT-PRS-5.1-01), or with another carriage than a field for them. Measured with ML-DSA-65: a signature is 3,309 bytes (64 today), and a Business Key as shown is 27,710 characters with the new signature alone and 28,342 with a hybrid (6,598 today). So the key alone exceeds the 16,384 bytes of one field, and the key with one step (4,900 to 5,300 characters) is 32,600 to 33,600 characters, at or past the 32,768 bytes of all fields. The certificates in `x5c` are its largest part. **[open: design]** How a type of the new algorithm carries a key and its steps (larger fields, a reference, or the body) is decided by the version that makes the type. [SEC] |

## 7 Privacy requirements

| Id | Requirement |
| --- | --- |
| OBT-PRIV-7-01 | A credential shall hold only the members its part defines, each needed for its purpose ([2] Art. 5(1)(c)). A receipt shall name no person, address or line description (Part 3 clause 5.4). [PRIV] |
| OBT-PRIV-7-02 | Tax numbers shall be selectively disclosable, hidden unless the holder shows them, with decoy digests ([2] Art. 25(2); Part 3 clause 6.3). [PRIV] |
| OBT-PRIV-7-03 | A sole trader is a natural person: its name and tax number are personal data, and each part shall treat them so. [PRIV] |
| OBT-PRIV-7-04 | A checker shall never ask the issuer about one credential: it shall fetch whole status lists, and contact the issuer for nothing else (Part 6 OBT-CHK-5.1-05). An issuer that hosts its own list sees that the list was fetched, and from where, never which credential. A list on the OBT host (Part 3, OBT-RCP-9.5-01) hides the fetch too. [PRIV] |
| OBT-PRIV-7-05 | No party shall put personal data on a ledger or a chain other than salted commitments, whose salts can be erased. While its salt exists, a commitment is pseudonymised personal data ([2] Recital 26). Once the salt is erased, nothing links it to the person. [PRIV] |
| OBT-PRIV-7-06 | Each part shall say what its credential links: a receipt is linkable to its seller (Part 3 clause 12), a Business Key to its holder key (Part 1 clause 12). [PRIV] |
| OBT-PRIV-7-07 | An issuer shall keep the personal data of its attestation service logically separate from its other data ([3] Art. 45h; Part 3 OBT-RCP-7-09). [PRIV] |
| OBT-PRIV-7-08 | A receipt is kept until its `exp`, which the governing State's keeping period sets (Part 3 OBT-RCP-5.2-05). Erasing the data a replay of its decision needs ends the replay, not the receipt (Part 3 OBT-RCP-7-07). [PRIV] |
| OBT-PRIV-7-09 | The public address of a receipt serves it without disclosures (Part 3 OBT-RCP-7-05). [PRIV] |
| OBT-PRIV-7-10 | A checker that runs in a browser sends the credential and the document nowhere. [PRIV] |
| OBT-PRIV-7-11 | A business's software shall keep a mandate and its log with the business, and give an export only as Part 2 11.3-07 says: a mandate version names its approvers by their passkeys' public keys, origins and RP IDs, which are personal data of persons, and an export holds no more than its reader needs (GDPR [2] Article 5(1)(c)). [PRIV] |
| OBT-PRIV-7-12 | Version 1 (draft): A permit's `copies_to` is shown to every receiver of its steps and every door it collects from (Part 2 OBT-PMT-5.8-01). It names an address of the business's software, not a person. A copy shows the receiver's Business Key and permit with no member that a holder may hide, and goes only to the business about its own steps (Part 4 OBT-PRS-5.1-12). [PRIV] |

## 8 The open checker and packs

The reference checker, the rules bundle and the VAT packs are free and open-source software ([4] Art. 3, point (48)),
published under Apache 2.0 (Part 9).

| Id | Requirement |
| --- | --- |
| OBT-SEC-8-01 | The editors keep, for the open code, the duties [4] Art. 24 gives an open-source software steward: a documented cybersecurity policy that fosters secure development and the handling of vulnerabilities, voluntary reporting as Art. 15 describes, and cooperation with market surveillance authorities on request. They keep these duties whatever role that law gives them. [SEC] |
| OBT-SEC-8-02 | The editors report an actively exploited vulnerability in the open code as [4] Art. 14 asks of a manufacturer, whether or not that law binds them. Art. 14 applies from 11 September 2026, the rest of [4] from 11 December 2027 ([4] Art. 71(2)). [SEC] |
| OBT-SEC-8-03 | Each public repository says how to report a vulnerability in private: a security policy file (`SECURITY.md`) and the host's private reporting (on GitHub, its private vulnerability reporting), which needs no mailbox. The OBT site publishes a `security.txt` [i.2] at `https://openbusinesstrust.eu/.well-known/security.txt` that names the same contact, with an `Expires` less than a year ahead. [SEC] |
| OBT-SEC-8-04 | A fix of a vulnerability in the checker or the rules shall ship with a test that fails without it (Part 9 OBT-GOV-7-01). The test shows how to use the flaw, so it shall be published with the fixed release, never before it. [SEC] |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | First text: assets and actors, eighteen threats rated by the TVRA method of ETSI TS 102 165-1 with their controls, eleven security and ten privacy requirements for every part, and the duties of the open checker and packs under the Cyber Resilience Act. Open: the full TVRA pro forma (January 2027), Parts 2 and 4's controls, the security contact. |
| v0 working draft | 2 December 2026 | OBT-SEC-8-03 is no longer open. The contact is each repository's private vulnerability reporting with its `SECURITY.md`, and the site's `security.txt` names it. |
| v0 working draft | 2 December 2026 | OBT-PRIV-7-04, the executive summary and T9's control say what a status list fetch shows the issuer. They no longer say "the issuer never learns who checks", since an issuer may host its own list (Part 3 OBT-RCP-9.5-01). |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 3 December 2026 | T6 also covers a stolen seal key that replaces an issuer's lists, with its controls (Part 3 9.3-03, 9.3-04, 9.5-02, 9.5-03). T19 (new): a stolen time-stamping key, its revocation check **[open]**. |
| v0 working draft | 3 December 2026 | A holder's key proves that whoever shows a Business Key holds its holder key, the business or software it lets hold it (Part 1 clause 8.1). T6's control names the issuer check of 9.3-03 and the host's of 9.5-02. |
| v0 working draft | 3 December 2026 | T6's control names the issuer check of a status list (Part 3 9.3-03: the pin and the issuer's identifier, whatever the key). |
| v0 working draft | 3 December 2026 | OBT-SEC-6-07 names the only free-text member, a business's registered name, and the terms document of a deal step (by its digest only). T7's control says the same. T18's control: the mandate stays with the business, and an outside agent acts only within its permit. |
| v0 working draft | 4 December 2026 | Parts 2 and 11 are working drafts with their own security and privacy clauses, and Part 12 (an outline) states its threats with its normative text. OBT-SEC-6-07 also names an Agent Permit's `ts12.purpose`, the other text member. |
| v0 working draft | 4 December 2026 | The executive summary names the two text members a checker shows as data. The word "must" is left out of the summary and T11. |
| v0 working draft | 4 December 2026 | Clause 1: Part 4 states its threats and their controls in its own clause 9. |
| v0 working draft | 5 December 2026 | T20: the parts of a delivery (Part 11 clause 8.8). |
| v0 working draft | 5 December 2026 | Foreword: the list of parts names Part 12, Track Record. |
| v0 working draft | 6 December 2026 | T18's control names the signed mandate, the fixed check and the replay (Part 2 clause 11); OBT-SEC-6-12 and OBT-PRIV-7-11 are new. T21 to T25 (new): text that claims an approval, a model that reads a limit as met, software that makes its own mandate, a log edited after the fact, an export that shows limits. |
| v0 working draft | 7 December 2026 | Assets: a mandate, a log, an approver's passkey. T23's control names the halt that keeps its approvers and the order of the versions, and T25 says an export never goes to the other side. T26 (new): a stolen passkey, or one the software holds. OBT-PRIV-7-11 states the duty and its GDPR article, and reference [5] names Part 2. |
| v0 working draft | 7 December 2026 | OBT-PRIV-7-11: the GDPR is reference [2]; it was cited as [i.1], which is NIS2. |
| v0 working draft | 7 December 2026 | T27 (the issuer list forged, rolled back or stale) and T28 (an issuer listed against the rules, the operator's own company among them). Their controls are in Parts 5 and 9. |
| v0 working draft | 8 December 2026 | T19: closed. A checker reads the stamp chain's revocation at the current time (Part 3 OBT-RCP-7-11), and the reference checker does. |
| v0 working draft | 8 December 2026 | OBT-SEC-6-13 (new): the holder key signs status lists every two hours with no person present, the stated cost of a fresh list. The business should keep it in hardware, used only by its signing service, and log each signature; T16's control names it. |
| v0 working draft | 8 December 2026 | T20's control no longer reads as complete. A part note is not bound to a delivery of the seller, so one note can be named in each delivery until its `exp` (Part 11 8.8-10 [open]). |
| v0 working draft | 8 December 2026 | T3: the issuer's own website or e-mail certificate under the same authority, and its control (Part 3 OBT-RCP-10-08). |
| v0 working draft | 8 December 2026 | T29 (new): a listed issuer vouches for a shell or a missing trader, with what controls it and what does not (a key never states that the business trades or pays its VAT). |
| v0 working draft | 8 December 2026 | 6-13: with the short lists that Part 2 9-03 and Part 11 10-02 advise, the holder key signs every 10 minutes. |
| v0 working draft | 9 December 2026 | Clause 5, T30 (new): a business that claims steps the other side never got, or shows fewer steps to stay under a total. Its control is the other side's notes in the export (Part 2 11.3-11). What stays unseen: a step never logged, a record made again, a shell's notes, a key compromised before its revocation. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind, one of design, waits, build or country (Part 0). |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | Clause 5: threat T31, a signed thing sent again in another valid text of its signature, and the rules that name each signed thing by its signing input. |
| v0 working draft | 13 December 2026 | Clause 4 points to Part 0 Annex B for the actors (Part 0's roles moved there from its clause 7). |
| v0 working draft | 13 December 2026 | Editorial: T31 names Part 11 with its ids. |
| v0 working draft | 13 December 2026 | Clause 6: 6-14 to 6-17, the plan of the move to a new signature algorithm. The signal is in [6], ETSI TS 119 312 (a new normative reference): P-256 or SHA-256 no longer "R", or an end date. The order is time stamps, seal, holder keys. A document of an aged algorithm is relied on only through its renewed time stamp, and Part 4's field sizes follow the new type. One signature or two is an open design point. T11 names the rows, and what is not at risk. |
| v0 working draft | 13 December 2026 | OBT-PRIV-7-05: "shall", and a salted commitment is pseudonymised personal data while its salt exists (it said "no personal data"). OBT-SEC-8-04: the test of a fix is published with the fixed release, never before it. 8-02's dates checked against [4] Art. 71(2): unchanged (its Chapter IV, on notified bodies, applies from 11 June 2026 and does not concern OBT). |
| v0 working draft | 13 December 2026 | 6-17 states the measured sizes for both forms, the new signature alone and a hybrid (about 2 % apart). The key alone exceeds the limit of one field of Part 4 OBT-PRS-5.1-02, and the key with one step is at or past the limit of all fields. How a type of the new algorithm carries a key and its steps is an open design point. |
| v0 working draft | 13 December 2026 | OBT-PRIV-7-05: "no personal data ... other than salted commitments" ("nothing that names a person" was narrower than the rule before it). 6-14: [6] clause 6.2.2.3's line on use cases that require protection against quantum attacks, which version 0 does not claim. 6-15: "shall follow this order"; the issuer list's signature with the seals; the permits, steps, notes and status lists with the holder keys; a hybrid's digests SHA-384 or longer ([6] clause 5.2.2). 6-17: the key with one step is 32,600 to 33,600 characters, at or past the 32,768 bytes (it said "passes"). OBT-SEC-8-04: "shall be published". |
| v0 working draft | 15 December 2026 | OBT-SEC-6-05: the presentation carries the checker's nonce and audience except where Part 1 OBT-KEY-6.1-01 says a key carries no KB-JWT (beside an Agent Permit, beside a standing deal step, in a parts file). The words of 13 December left that case out. OBT-PRIV-7-05 binds every party again, as before 13 December (it had come to bind only an issuer). 6-17: "exceeds". No other rule changed. |
| v0 working draft | 15 December 2026 | T32 to T35 (new). T32: an approval page that mixes another author's text with the step's members. T33: a widening or a swapped approver hidden in a new mandate version. T34: a helper or another party that gets an agent's key to sign. T35: a cache that gives one caller's answer to another. Their controls are in Part 2 (4-04, 4-05, 12-10, 12-11) and Part 4 (4.3-06). T32 and T34 also say what stays uncontrolled. |
| v0 working draft | 16 December 2026 | T36 (new): an approver widens the mandate by habit, one touch at a time. Its controls are in Part 2 (12-11, 12-12, 12-13). |
| v0 working draft | 16 December 2026 | T37 (new): a caller that asks the mandate's AuthZEN decision point about made-up steps to learn its limits or fill its totals. T38 (new): a PEP that presents an approval of another step, a made-up one or one that no longer applies. Their controls are in Part 2 clause 11.4. |
| v0 working draft | 16 December 2026 | T39 (new): two requests to the mandate's decision point at once, a clock that goes back, or a crash between a decision and its write. Its control is the single write of Part 2 11.4-13, which is made only when no step was kept after the decision point read the record, and only the software's own signing signs. T37: a list holds at most 64 evaluations, and a hold ends by itself once its step closes or no check can pass it. T38: a closed or lapsed step gets no `true`, a `yes` included. |
| v0 working draft | 16 December 2026 | T39: the decision point writes no entry that a replay would set aside (Part 2 11.3-12). |
| v0 working draft | 16 December 2026 | T24: an export from a start speaks only of the steps after it (Part 2 11.3-06, 11.3-08, 11.3-09). |
| v0 working draft | 17 December 2026 | T24: a step near the start of an export is `not_checked`, or `breach` for a signed `no`. T35: `no-store` on every answer to a request with an OBT field or a presentation (Part 4 OBT-PRS-4.3-06). T36: the new permission is the one whose duty gave the `ask`. T37: a hold also ends with the calendar month after its check, and the business trusts its own PEPs with its budget (Part 2 11.4-07, 11.4-11). T39 in plain words. |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 20 December 2026 | T40 (new): a thief of an Agent Permit's key, who signs steps or collects the steps addressed to the business. Its control is the copies of what the receivers say, compared with the agent's own whole record (Part 2 5.8, Part 4 OBT-PRS-5.1-12, 5.1-13, version 1 draft). The row also names what is not controlled. OBT-PRIV-7-12 (new): what `copies_to` and a copy show. OBT-SEC-6-13: the cancel of Part 2 5.8-03 is signed with no person present. T40 names the limit by the network address that a copy comes from (Part 2 OBT-PMT-5.8-02). It also names the cap for a host that answered no copy with 204 (Part 4 OBT-PRS-5.1-13). |
| v0 working draft | 20 December 2026 | Editorial: plainer words in the text added since 18 December 2026; no rule changed. |
