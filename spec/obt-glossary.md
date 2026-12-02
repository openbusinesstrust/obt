# OBT Glossary

**Version:** v0 working draft, 30 November 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0 (Part 9). The editors' company seeks no patent on what this document describes
(decision of 28 November 2026).

## Foreword

This document is the glossary of the Open Business Trust (OBT) family. It is informative.

## 1 Scope

The present document lists, in one place, the terms and abbreviations that the OBT parts define or use, with the part
that defines each. Where two parts use a term in different scopes, the entry says how each part narrows it.

## 2 Terms

| Term | Meaning | Defined in |
| --- | --- | --- |
| adapter | The function an engine's maker writes so the runner can ask the engine each case of a pack. | Part 6 |
| agent | Software acting for a business. | Part 0 clause 7 |
| Agent Mandate | A signed statement that one agent may act for one business: for these acts, up to these amounts, until this date. The agent holds the key it names. | Part 2 |
| asset, threat, likelihood, impact, risk | As in ETSI TS 102 165-1. Risk is likelihood (1 to 3) times impact (1 to 3): 1 or 2 is minor, 3 or 4 major, 6 or 9 critical. | Part 8 |
| attested check | A check whose answer a trusted execution environment signed. | Part 3 clause 5.7.3 |
| binding | Where a credential travels (HTTP, MCP, A2A, e-mail, an e-invoice), specified apart from the credential itself. | Part 0 principle C1 |
| business | A natural person who carries on an economic activity in their own name, or a legal person. The holder of a Business Key. | Part 1 |
| Business Key | The credential a business holds and shows: who it is, and the facts an issuer checked, each with its date and source. | Part 1 |
| checker | One who checks an OBT credential: a relying party (eIDAS Art. 3(6)). Part 1 says it of a key and Part 3 of a receipt. Part 6 uses it for the software that runs the check of a receipt for a relying party. | Parts 1, 3, 6 |
| Compliance Receipt, receipt | The credential of the type `https://openbusinesstrust.eu/vct/receipt/v0`: the VAT decision for one invoice, credit note or debit note, with its law, its checks and its report to the tax authority. | Part 3 |
| contribution | A change to the text, the code, the schemas, the test vectors or the packs, proposed to the public repository. | Part 9 |
| country annex | The part of Part 7 that defines one country's codes and rules. | Part 3 |
| country block | A member of a receipt named by a lower-case ISO 3166-1 alpha-2 code, whose members a country annex defines. | Part 3 |
| credential | A Business Key, an Agent Mandate or a Compliance Receipt: each an electronic attestation of attributes (eIDAS Art. 3(44)). | Part 0 |
| decision | The VAT treatment the issuer decided for a set of the document's lines, or for one document-level charge or allowance. | Part 3 |
| directory | A lookup, by exact identifier, of the keys that businesses chose to list. | Part 1 |
| document | The invoice, credit note or debit note a receipt covers. | Part 3 |
| editors | The persons who accept or refuse a contribution and publish versions. | Part 9 |
| evidence | The record of one check: its type, who made it, when, and a blinded digest of its proof. | Part 1 |
| fact | One statement about the business, with one value, that the issuer checked. | Part 1 |
| fact profile | The rule for one fact: its values, its sources, how fresh its check is at issuance, how often the issuer checks it again and when it stops holding. | Part 1 |
| governing State | The Member State whose invoicing rules govern the document (Directive 2006/112/EC Art. 219a). | Part 3 |
| holder | One who holds a credential. For a Business Key, the business (Part 1). For a receipt, anyone who holds it: the seller, the buyer, their accountants, a financier (Part 3). | Parts 1, 3 |
| holder key | The key pair the business holds. Its public key is in `cnf`. | Part 1 |
| implementation | Software that issues, presents or checks an OBT credential, or decides VAT for one. | Part 9 |
| issuer | The legal person that signs an OBT credential. For a Business Key it also checks the business (Part 1). For a receipt, Part 3 adds that in version 0 it also issued the document. | Parts 1, 3 |
| OBT host | The neutral server under `https://openbusinesstrust.eu` that stores and serves status lists. | Part 3 |
| pack | A set of VAT cases, each with its facts, its date, the expected decision and the law it rests on. | Part 6 |
| Present | One compact proof inside one machine call: this call comes from the agent named in the mandate, for the business named in its key, for this receiver, now, unchanged on the way. | Part 4 |
| profile | A set of choices within existing standards that adds no new format. Every OBT credential is one. | Part 0 principle A1 |
| relying party | One who relies on a credential or another trust service (eIDAS Art. 3(6)). See checker. | Part 0 clause 7 |
| report (of a run) | The result of one run of the packs against one engine version. Not the member `report` of a receipt, which records the document's report to the tax authority (Part 3 clause 5.8). | Part 6 |
| seal key | The private key of an issuer's seal certificate, which signs its credentials and status lists. | Part 8 |
| sole trader | A business that is a natural person. | Part 1 |
| standby key | A key of the OBT host that an issuer authorises in advance to sign fresh copies of its lists if it stops. | Part 3 clause 9.6 |
| status list | A Token Status List published by the issuer. | Part 3 |
| step | One of the checks of Part 3 clause 8.2, as Part 6 clause 5.2 splits them. A step passes, fails or is not run. | Part 6 |
| tax point | The chargeable event of the supply (Directive 2006/112/EC Arts. 62 to 67), as the country annex reads it. | Part 3 |
| test vector | An input and the answer it shall get, as a plain data file. | Part 6 |
| type metadata | The file the `vct` names, which states the receipt type's members, promise and limits. | Part 3 |
| VAT engine | Software that decides the VAT of a supply. | Part 0 clause 7 |
| verdict | The checker's one answer about a receipt. | Part 6 clause 5.1 |

## 3 Abbreviations

| Abbreviation | Meaning | Used in |
| --- | --- | --- |
| AT | Autoridade Tributária e Aduaneira, Portugal's tax authority | Parts 3, 7 |
| CRL | certificate revocation list | Parts 3, 6 |
| EAA | electronic attestation of attributes | Part 3 |
| ELI | European Legislation Identifier | Part 3 |
| EUID | European unique identifier of a company in the business registers interconnection system (BRIS) | Part 1 |
| JWS | JSON Web Signature | Part 6 |
| KB-JWT | key binding JWT (RFC 9901) | Part 1 |
| LEI | Legal Entity Identifier (ISO 17442) | Part 1 |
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
| v0 working draft | 30 November 2026 | First text: 42 entries (46 terms) and 19 abbreviations from clause 3 of each part. "checker", "holder" and "issuer" get one family meaning, with how each part narrows it; "report" of a run is told apart from a receipt's `report`. |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
