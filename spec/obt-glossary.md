# OBT Glossary

**Version:** v0 working draft, 28 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0 (Part 9). The editors' company seeks no patent on what this document describes.

## Foreword

This document is the glossary of the Open Business Trust (OBT) family. It is informative.

## 1 Scope

The present document lists the terms and abbreviations that the OBT parts define or use, and the part that defines
each. Where two parts use a term in different scopes, the entry says how each part narrows it.

## 2 Terms

| Term | Meaning | Defined in |
| --- | --- | --- |
| account digest | Version 1 (draft): a salted SHA-256 digest of a bank account's IBAN, in a `bank_transfer` entry of a step, in place of the account. It counts only in a step signed with the seller's holder key. | Part 11 8.3-10 |
| act | One thing an Agent Permit lets its agent do: a kind of deal step, or issuing, sending, paying or signing. A closed list. | Part 2 |
| adapter | The function an engine's maker writes so the runner can ask the engine each case of a pack. | Part 6 |
| agent | Software acting for a business. | Part 0 Annex B |
| Agent Permit | A signed statement that one agent, outside its business's software, may act for that business: for these acts, until this date. It holds no amount. The agent holds the key it names. | Part 2 |
| approval record | The record of one approval by a person's passkey, of one or more deal steps, part notes or mandate versions: the approval object, the passkey's assertion and what was shown. It stays with the business. | Part 2 |
| approver | A person whose passkey a mandate version names as one that may approve versions and steps for the business. | Part 2 11.2-10, clause 12 |
| asset, threat, likelihood, impact, risk | As in ETSI TS 102 165-1. Risk is likelihood (1 to 3) times impact (1 to 3): 1 or 2 is minor, 3 or 4 major, 6 or 9 critical. | Part 8 |
| attested check | A check whose answer a trusted execution environment signed. | Part 3 clause 5.7.3 |
| binding | Where a credential travels (HTTP, MCP, A2A, e-mail, an e-invoice), specified apart from the credential itself. | Part 0 principle C1 |
| business | A natural person who carries on an economic activity in their own name, or a legal person. The holder of a Business Key. | Part 1 |
| Business Key | The credential a business holds and shows: who it is, and the facts an issuer checked, each with its date and source. | Part 1 |
| business's software | Software that holds a holder key of the business's Business Key, keeps its mandate and signs for it. | Part 2 |
| checker | One who checks an OBT credential or a signed OBT object: a relying party (eIDAS Art. 3(6)). Part 1 applies it to a key, Part 2 to a permit and an approval record, Part 3 to a receipt, and Part 11 to a deal step and a part note. Part 6 uses it for the software that runs such a check for a relying party. | Parts 1, 2, 3, 6, 11 |
| Compliance Receipt, receipt | The credential of the type `https://openbusinesstrust.eu/vct/receipt/v0`: the VAT decision for one invoice, credit note or debit note, with its law, its checks and its report to the tax authority. | Part 3 |
| contribution | A change to the text, the code, the schemas, the test vectors or the packs, proposed to the public repository. | Part 9 |
| copy (of a note) | Version 1 (draft): what a receiver sends, with the step and the receiver's Business Key (and its permit, when that signed), to the address that a permit names in `copies_to`: the got note or refusal note that it gives for a step that names that permit, or a got note signed with that permit's key that it takes. It is no call, and a receiver sends it on a best effort. Elsewhere "copy" keeps its plain sense, as in a copy of a status list that the standby key signs (Part 3 clause 9.6) or a broken copy of a pack (Part 6). | Part 2 clause 5.8, Part 4 OBT-PRS-5.1-12 |
| country annex | The part of Part 7 that defines one country's codes and rules. | Part 3 |
| country block | A member of a receipt named by a lower-case ISO 3166-1 alpha-2 code, whose members a country annex defines. | Part 3 |
| credential | A Business Key, an Agent Permit or a Compliance Receipt: each an electronic attestation of attributes (eIDAS Art. 3(44)). | Part 0 |
| deal | The deal steps between two businesses that share one `deal` identifier. | Part 11 |
| deal file | Version 1 (draft): one business's record of one deal, in a form a third party reads: the steps, when the business got or sent each, and the other side's notes. No one signs the file. Each step and note in it carries its own signature. | Part 11 Annex J |
| deal step | One signed step of a deal between two businesses, of one of ten kinds: a seller's standing offer to anyone, a request, a quote, an offer, an order, an acceptance, a refusal, a sealed answer, the seller's statement that it delivered, or the buyer's statement that it received; a proposal is over the digest of its terms document. An acceptance of the other side's step, or an order that takes a standing offer, is the agreement. | Part 11 |
| decision record | The chained entries a business's software writes for each mandate version, fact, check, approval, signing and lapse. | Part 2 11.3-02, 11.3-03 |
| decision | The VAT treatment the issuer decided for a set of the document's lines, or for one document-level charge or allowance. | Part 3 |
| directory | A lookup, by exact identifier, of the keys that businesses chose to list. | Part 1 |
| document | The invoice, credit note or debit note a receipt covers. | Part 3 |
| door, door file | Version 1 (draft): the single `https` address where a business takes steps, and the signed file at a known address on its host that names the door and what the business takes there. A copy names the receiver's door in the HTTP field `OBT-Door`, when its door file names one (Part 4 OBT-PRS-5.1-12). | Part 4 clause 5.4 |
| editors | The persons who accept or refuse contributions and publish versions. | Part 9 |
| evidence | The record of one check: its type, who made it, when, and a blinded digest of its proof. | Part 1 |
| export | The mandate versions, approval records, kept steps and decision record that a business gives a party it chooses. | Part 2 11.3-06, 11.3-07 |
| fact | One statement about the business, with one value, that the issuer checked. | Part 1 |
| fact profile | The rule for one fact: its values, its sources, how fresh its check is at issuance, how often the issuer checks it again and when it stops holding. | Part 1 |
| fixed check | The function that gives the answer `yes`, `no` or `ask` for one step from the bytes of a mandate version, the step and the logged facts only. | Part 2 11-09, 11.2 |
| got note | Version 1 (draft): a receiver's signed word that it took one step, and when. It is not a step. | Part 11 clause 7.1 |
| governing State | The Member State whose invoicing rules govern the document (Directive 2006/112/EC Art. 219a). | Part 3 |
| halt | A mandate version with one prohibition, no assignee, no constraint and no permission, which keeps the approvers of the version it replaces. From its time, every answer is `no`. | Part 2 11.2-27 |
| holder | One who holds a credential. For a Business Key, the business (Part 1). For a receipt, anyone who holds it: the seller, the buyer, their accountants, a financier (Part 3). | Parts 1, 3 |
| holder key | The key pair that holds a Business Key: the business's own, or one in software the business lets hold it (an agent's app). Its public key is in `cnf`. Holding it shows no power to represent the business: whether a step signed with it binds the business is for the law of the deal (Part 11, OBT-TRM-4-05). An agent outside that software shows an Agent Permit instead (Part 2). | Part 1 |
| implementation | Software that issues, presents or checks an OBT credential, or decides VAT for one. | Part 9 |
| issuer | The legal person that signs an OBT credential. For a Business Key it also checks the business (Part 1). For a receipt, Part 3 adds that in version 0 it also issued the document. An Agent Permit is signed by an issuer, or by the business itself with its holder key (Part 2). | Parts 1, 2, 3 |
| list operator | The body that issues and signs the OBT issuer list: in version 0, the operator of the OBT host. | Part 5 |
| log | The kept steps and the decision record of a business's software. | Part 2 11.3 |
| mandate | A business's private instruction to its own agent: which acts, which price room, until when. Its form is a closed ODRL profile. It stays with the business and is never sent in a deal. | Part 2 clause 11 |
| mandate digest | The name of a mandate version: `obt-mandate:sha256:` and the base64url of the SHA-256 of its bytes. | Part 2 11.2-02 |
| mandate version | The bytes of one policy of a mandate that its approvers approved. | Part 2 11-08, 11.2-01 |
| OBT host | The neutral server under `https://openbusinesstrust.eu` that stores and serves status lists. | Part 3 |
| OBT issuer list | The list of the issuers a checker trusts, each with the certification authority of its seal and the kinds of credential it is listed for. It is a list of trusted entities of ETSI TS 119 602, signed by its list operator, that keeps its history. | Part 5 |
| outside agent | An agent outside the business's software, which cannot sign with the business's key and shows an Agent Permit. | Part 2 |
| outside rule | A rule of another maker that a mandate names. It can only narrow an answer. | Part 2 11.2-24 |
| pack | A set of VAT cases, each with its facts, its date, the expected decision and the law it rests on. | Part 6 |
| part digest | The name of a part note: `obt-part:sha256:` and the base64url (43 characters, no padding) of the SHA-256 of its signing input. | Part 11 |
| part note | A subcontractor's signed word that it delivered to the seller, and that the seller may name it to its buyer. It names no deal and no buyer above the seller, and nothing of its own deal's price. It is not a deal step. | Part 11 |
| parts file | The file that carries the part notes a `deliver` names, each with the key presentation the note lets the seller pass on. | Part 11 |
| pay per use | Many small payments on one order, with a unit price, a unit and a cap. Each period gets a signed statement of its units and an invoice with its receipt. OBT checks no payment. | Part 11 |
| payment note | Version 1 (draft): a side's signed word that it sent, or took, money of a deal. It is not a step, and it proves no payment. | Part 11 clause 7.3 |
| plain member | A member of a deal step that states one term a machine needs: the price, the currency, the payment days and methods, the governing law, the time of delivery, the unit price, the unit, the quantity, the cap, the payer, how a session is paid. | Part 11 |
| Present | One compact proof inside one machine call: this call comes from the business named in its key, or from the agent its Agent Permit names, for this receiver, now, unchanged on the way. | Part 4 |
| procurer | An agent that buys for a business. | Part 2 |
| profile | A set of choices within existing standards that adds no new format. Every OBT credential is one. | Part 0 principle A1 |
| proposal | A deal step of kind `quote`, `offer` or `order`. A standing step is a proposal to any business. | Part 11 |
| purveyor | An agent that sells for a business. | Part 2 |
| refusal note | Version 1 (draft): a receiver's signed word that it refused one step, why, and when the step arrived. It is not a step. | Part 11 clause 7.2 |
| relying party | One who relies on a credential or another trust service (eIDAS Art. 3(6)). See checker. | Part 0 Annex B |
| replay | The fixed check run again over an export. | Part 2 11.3-08 |
| report (of a run) | The result of one run of the packs against one engine version. Not the member `report` of a receipt, which records the document's report to the tax authority (Part 3 clause 5.8). | Part 6 |
| seal key | The private key of an issuer's seal certificate, which signs its credentials and status lists. | Part 8 |
| sealed round | A request whose answers come first as digests and are opened after a close, so no answer is changed after another is seen. | Part 11 |
| session | An order with a unit price, a unit, a cap and how it is paid (each unit as used, before the units, or after them): many payments on one order, a statement and an invoice for each period. | Part 11 |
| sole trader | A business that is a natural person. | Part 1 |
| standby certificate | The X.509 certificate of the standby key that an issuer's seal key signs: how the issuer authorises that key in advance. | Part 3 OBT-RCP-9.6-01 |
| standby key | A key of the OBT host, named in the issuer list, that an issuer authorises in advance to sign fresh copies of its receipt and key lists if it stops. A checker reads such a copy as "valid as of the last list". It signs no permit list. | Part 3 clause 9.6, Part 5 Table 1 |
| standing step | A seller's terms for any business, published at its own address. An order over it is the agreement. | Part 11 |
| statement | A session's `deliver`, signed by the seller: the units used in one period, their price and the total so far. Its invoice agrees with it. | Part 11 |
| status list | A Token Status List published by the issuer. | Part 3 |
| step | In Part 6, one of the checks of a credential (Part 3 clause 8.2, Part 1 clause 8.2, Part 2 clause 8.3), as Part 6 clause 5.2 splits them: it passes, fails or is not run. In Part 11, a deal step. | Parts 6, 11 |
| step digest, terms digest | The name of a deal step (over its signing input) and of a terms document (over its bytes), by SHA-256. | Part 11 |
| subcontractor | A business that delivered to a seller work that the seller delivers in its own deal, in part. A seller may name it in its `deliver` by its part note. | Part 11 |
| tax point | The chargeable event of the supply (Directive 2006/112/EC Arts. 62 to 67), as the country annex reads it. | Part 3 |
| test vector | An input and the answer it shall get, as a plain data file. | Part 6 |
| track record | A sealed list of counted facts about one business's sales over a period (different buyers, buyers that came back, deliveries by the agreed date), each with its source. Never a rating, a score or a rank. | Part 12 (outline) |
| type metadata | The file the `vct` names, which states the credential type's members, promise and limits: a receipt's, a key's or a permit's. | Parts 1, 2, 3 |
| VAT engine | Software that decides the VAT of a supply. | Part 0 Annex B |
| verdict | The checker's single answer about a receipt, a key or a permit. A deal step, a part and an approval record get a code instead. | Part 6 clauses 5.1, 5.3, 6.9 |

## 3 Abbreviations

| Abbreviation | Meaning | Used in |
| --- | --- | --- |
| AT | Autoridade Tributária e Aduaneira, Portugal's tax authority | Parts 3, 7 |
| CRL | certificate revocation list | Parts 1, 3, 6 |
| EAA | electronic attestation of attributes | Part 3 |
| ELI | European Legislation Identifier | Part 3 |
| EUID | European unique identifier of a company in the business registers interconnection system (BRIS) | Part 1 |
| JWS | JSON Web Signature | Part 6 |
| KB-JWT | key binding JWT (RFC 9901) | Part 1 |
| LEI | Legal Entity Identifier (ISO 17442) | Part 1 |
| LoTE | list of trusted entities (ETSI TS 119 602) | Part 5 |
| LPID | legal person identification data (eIDAS) | Part 1 |
| NSM | Nitro Security Module | Part 3 |
| OSS | One-Stop Shop | Part 3 |
| PCR | platform configuration register | Part 3 |
| QTSP | qualified trust service provider | Part 1 |
| SD-JWT | selective disclosure JWT | Part 3 |
| TEE | trusted execution environment | Part 3 |
| TSA | time-stamping authority | Part 6 |
| TSL | Token Status List. Not a trusted list of qualified providers, which OBT names in words | Part 3 |
| TVRA | Threat, Vulnerability, Risk Analysis (ETSI TS 102 165-1) | Part 8 |
| VIES | VAT Information Exchange System | Part 3 |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | First text: 42 entries (46 terms) and 19 abbreviations from clause 3 of each part. The terms "checker", "holder" and "issuer" get one family meaning, with how each part narrows it; a run's "report" is told apart from a receipt's `report`. |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 3 December 2026 | holder key: the business's own key, or one in software the business lets hold it (an agent's app); holding it proves no authority (Part 1 clause 8.1). |
| v0 working draft | 3 December 2026 | "checker" and "verdict" also cover the Business Key check (Part 6 clause 5.3); CRL is in Part 1 too. |
| v0 working draft | 3 December 2026 | Agent Permit replaces Agent Mandate (no amount); mandate, procurer, purveyor and deal step added; Present names the business's key or the permit. |
| v0 working draft | 3 December 2026 | holder key: what is signed with it is the business's act (Part 1 clause 8.1), so the earlier "holding it proves no authority" is withdrawn; pay per use added. |
| v0 working draft | 4 December 2026 | From the working drafts of Parts 2 and 11: act, approval record, approver, business's software, deal, outside agent, plain member, proposal, sealed round, session, standing step, step digest and terms digest; deal step names the sealed answer. From the outline of Part 12: track record. |
| v0 working draft | 4 December 2026 | Pay per use and session: a statement and an invoice for each period, and how a session is paid. New entry: statement (Part 11). |
| v0 working draft | 5 December 2026 | From Part 11 clause 8.8: part digest, part note, parts file, subcontractor. Deal step names its ten kinds; plain member names the time of delivery and how a session is paid. Checker, issuer, step, type metadata and verdict cover the permit, the deal step and the part note; step is one entry with its two senses. |
| v0 working draft | 6 December 2026 | From Part 2 clause 11: mandate (its form), mandate digest, mandate version, fixed check, halt, log, export, outside rule, replay; approval record also approves a mandate version. |
| v0 working draft | 7 December 2026 | approver (a passkey a version names), fixed check (the function), halt (keeps its approvers), log, export; decision record (new). |
| v0 working draft | 7 December 2026 | holder key: "what is signed with it is the business's act" is withdrawn, as it claimed a legal effect the law decides. Holding it shows no power to represent the business, and whether a signed step binds is for the law of the deal (Part 11, OBT-TRM-4-05). |
| v0 working draft | 7 December 2026 | From Part 5: OBT issuer list, list operator; LoTE. |
| v0 working draft | 8 December 2026 | Six terms of the version 1 drafts: account digest, deal file, door and door file, got note, payment note, refusal note. |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | agent, relying party, VAT engine: defined in Part 0 Annex B (Part 0's roles moved there from its clause 7). |
| v0 working draft | 17 December 2026 | "standby certificate" (new) and "standby key" (Part 3 clause 9.6, built). The issuer list names the key, and a checker reads a copy it signs as "valid as of the last list". The key signs no permit list. |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 28 December 2026 | "copy (of a note)" (new, version 1 draft): what a receiver sends to the address that a permit names in `copies_to` (Part 2 clause 5.8). Elsewhere "copy" keeps its plain sense. "door, door file": a copy names the receiver's door in the HTTP field `OBT-Door`, when its door file names one. |
