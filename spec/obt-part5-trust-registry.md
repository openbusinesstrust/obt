# OBT Part 5: Trust registry

**Version:** v0 working draft, 20 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

> **A first text.** It gives the OBT issuer list the form of ETSI TS 119 602 (a list of trusted entities), with its
> signer, address, history and rules of admission. Its time limits are the editors' first proposal: at most 31 days
> until a list's next update, at least 90 days' notice, and an issuer test at least every 12 months.
> Points still open are marked **[open: kind]** (Part 0 names the four kinds).

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code and schemas under Apache 2.0 (Part 9). The editors' company seeks no
patent on what this document describes. Part 9 gives the royalty-free promise of every contributor (Regulation (EU)
No 1025/2012, Annex II).

## Foreword

This document is Part 5 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track
record. It follows the skeleton of ETSI technical specifications, so that it can be taken up as it stands.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- This Part specifies the OBT issuer list. A checker relies on a receipt or a Business Key only when its seal chains
  to a certification authority that the list names for that issuer (Part 3 clause 10).
- The list is a list of trusted entities of ETSI TS 119 602 in JSON, signed by the list operator. Each entry is one
  issuer, and each of its services is one kind of credential under one certification authority.
- The list keeps its history. Each status has the time it took effect, and no earlier status is removed. Years later,
  a receipt is still checked against the list as it was at the receipt's time stamp.
- The rules of admission are public (clause 6). An issuer passes the issuer test (Part 6 clause 7.5) before it is
  listed.
- Every list ever issued stays online (clause 7).
- A change of the list operator, or of its key, is announced in the list itself, 90 days before (clause 8).

## Introduction

A seal proves who signed. It does not prove that the signer is an issuer a checker should trust, because a public
certification authority seals for many companies (Part 3 OBT-RCP-10-06). The EU trusted lists name qualified trust
service providers, not the issuers of these credentials (Part 0 clause 4).

So OBT publishes its own list, in the format the EU uses for lists of trusted entities: ETSI TS 119 602 [1]. The EU
Digital Identity Wallet's rules ask the scheme of a non-qualified attestation to say how a relying party gets the
trust anchors of its providers "in a trustworthy manner". They point to this format ([i.1] ARB_26 and its note), and
the Wallet's relying parties read it ([i.1] OIA_15b). A checker that already reads lists of trusted entities reads
this one too.

## 1 Scope

The present document specifies the OBT issuer list: its form as a profile of ETSI TS 119 602 (clause 4), how a checker
reads it (clause 5), who is listed and who is withdrawn (clause 6), its dated log (clause 7), its operator and a
change of operator (clause 8), and the list of version 0 (clause 9).

Trust in time-stamp authorities is out of scope. A time stamp comes from a qualified trust service provider (Part 3
OBT-RCP-7-04), which the EU trusted lists name ([i.2]).

## 2 References

### 2.1 Normative references

- [1] ETSI TS 119 602 V1.1.1 (2025-11): Electronic Signatures and Trust Infrastructures (ESI); Lists of trusted
  entities; Data model.
- [2] The JSON schema of [1], ETSI forge, repository `esi/x19_60201_lists_of_trusted_entities`, tag `v1.1.1`, file
  `1960201_json_schema/1960201_json_schema.json`, and the file it names for a public key value,
  `rfcs/rfc7517.json` (`#/definitions/jwk`), of the same tag.
- [3] ETSI TS 119 182-1: JAdES digital signatures; Part 1: Building blocks and JAdES baseline signatures.
- [4] ETSI EN 319 412-1: Certificate Profiles; Part 1: Overview and common data structures (the
  `organizationIdentifier`).
- [5] OBT Part 3: Compliance Receipt (`obt-part3-compliance-receipt.md`).
- [6] OBT Part 1: Business Key (`obt-part1-business-key.md`).
- [7] OBT Part 6: Checking and tests (`obt-part6-checking-and-tests.md`).
- [8] OBT Part 9: Governance (`obt-part9-governance.md`).

### 2.2 Informative references

- [i.1] The European Digital Identity Wallet Architecture and Reference Framework (ARF), Annex 2, high-level
  requirements. ARB_26: "The Scheme Provider for an Attestation Rulebook describing a type of attestation that is a
  non-qualified EAA SHOULD define in the Rulebook the mechanism(s) allowing a Relying Party to obtain, in a
  trustworthy manner, the trust anchor(s) of the EAA Providers issuing this type of EAA"; its note: "[Technical
  Specification 11], section 4.3.1, recommends the use of the List of trusted entities (LoTE) data model as defined in
  [ETSI TS 119 602] for non-qualified EAAs". OIA_15b: "Relying Parties and Relying Party Instances SHALL support both
  Trusted Lists complying with [ETSI TS 119 612] and LoTEs complying with [ETSI TS 119 602]".
- [i.2] ETSI TS 119 612: Trusted Lists (the EU trusted lists of qualified trust service providers).

## 3 Definition of terms, symbols and abbreviations

- **list operator:** the body that issues and signs the OBT issuer list (the scheme operator of [1]).
- **entry:** one trusted entity of the list: one issuer.
- **service:** one kind of credential an issuer is listed for, under one certification authority.
- **listed:** an issuer is listed for a kind at a time when its service of that kind has the status `granted` at that
  time (clause 5).
- **LoTE:** list of trusted entities ([1]).

## 4 The list

| Id | Requirement |
| --- | --- |
| OBT-REG-4-01 | The OBT issuer list shall be a list of trusted entities of [1], with an explicit scheme, in the JSON binding of [1] Annex A.1. It shall be one JSON object with a single member `LoTE`, valid against [2], and I-JSON (RFC 7493, its clauses 2.1 and 2.3, as Part 3 OBT-RCP-5.1-09 says for a receipt). The present document is a LoTE profile ([1] clause 4.7). Its rules add to those of [1] and never make optional a component that [1] requires. |
| OBT-REG-4-02 | The scheme information (`ListAndSchemeInformation`) shall be as Table 1. |
| OBT-REG-4-03 | Each listed issuer is one `TrustedEntity`, its `TrustedEntityInformation` as Table 2. |
| OBT-REG-4-04 | Each service of an issuer (`TrustedEntityService`) is one kind of credential under one certification authority, its `ServiceInformation` as Table 3. An issuer listed for two kinds, or under two authorities, has a service for each. |
| OBT-REG-4-05 | The list operator shall sign the list with a compact JAdES baseline B signature [3]: a JWS whose payload is the JSON of 4-01 ([1] clause 6.8.0). The certificate of the signature shall name in its subject the country code of `SchemeTerritory` and, as its organization, one value of `SchemeOperatorName` ([1] clause 6.8.0). The header shall have `alg` `ES256`, `iat`, and name that certificate by `x5c` (a chain, each certificate after the first certifying the one before it) or by `x5t#S256`. It shall name no key by `x5t`, `x5u`, `jwk` or `jku`, and shall carry no `crit` naming a parameter this profile does not define. A reader shall not read a list whose header carries a `crit` it does not know. The payload shall not be detached. A reader shall read no member of the payload before the signature holds. [SEC] |
| OBT-REG-4-06 | The URIs that the tables give under `https://openbusinesstrust.eu/ns/lote/v0/` are this profile's own ([1] clause 6.3.3: each LoTE profile owner keeps its LoTE type URI unique). A list with another `LoTEType` is not the OBT issuer list. |

Table 1: Scheme information

| Component ([1] clause) | Value |
| --- | --- |
| `LoTEVersionIdentifier` (6.3.1) | `1` |
| `LoTESequenceNumber` (6.3.2) | `1` for the first list; each new list, the number of the previous list plus 1. A number is never used again. |
| `LoTEType` (6.3.3) | `https://openbusinesstrust.eu/ns/lote/v0/IssuersList` |
| `SchemeOperatorName`, `SchemeOperatorAddress` (6.3.4, 6.3.5) | The list operator (clause 8): its name, its postal address, an email address and a web page. |
| `SchemeName` (6.3.6) | In English, `<CC>:OBT issuer list`, `<CC>` being the code of `SchemeTerritory`. |
| `SchemeInformationURI` (6.3.7) | (a) The address of the present document; (b) the address of the folder of every list issued before (clause 7). |
| `StatusDeterminationApproach` (6.3.8) | `https://openbusinesstrust.eu/ns/lote/v0/IssuersList/StatusDetn`: the criteria and the procedure of clause 6. |
| `SchemeTypeCommunityRules` (6.3.9) | `https://openbusinesstrust.eu/ns/lote/v0/IssuersList/schemerules` |
| `SchemeTerritory` (6.3.10) | The country code that the list operator's signing certificate names (4-05). The list names issuers of every Member State. |
| `PolicyOrLegalNotice` (6.3.11) | `LoTEPolicy`: the address of Part 9 clause 12. |
| `HistoricalInformationPeriod` (6.3.12) | `65535`: no history is ever removed. |
| `PointersToOtherLoTE` (6.3.13) | Absent, except at a change of operator or of its key (clause 8). |
| `ListIssueDateTime` (6.3.14) | The time the list operator signs the list. It is not before the `ListIssueDateTime` of the list before it (5-03). |
| `NextUpdate` (6.3.15) | At most 31 days after `ListIssueDateTime`. The list operator issues a new list before it, even when nothing changed. |
| `DistributionPoints` (6.3.16) | The list operator's distribution point: `https://openbusinesstrust.eu/lists/issuers.jws` in version 0; after a change of the list operator, the location that the old operator's last list named in its pointer (8-02). A checker holds the list to the one it reads the list from. |
| `SchemeExtensions` (6.3.17) | One extension, `{ "OBTStandbyKey": "..." }`: the base64 of the DER of a certificate of the OBT standby key (Part 3 clause 9.6), a P-256 key. A checker reads only its public key. Absent when the list names no standby key: then a checker reads no list that a standby key signed. |

A signed example list in this form names the two issuers of one made-up sale: [Examples, the lists](https://openbusinesstrust.eu/spec/examples#lists).

Table 2: An issuer (`TrustedEntityInformation`)

| Component ([1] clause) | Value |
| --- | --- |
| `TEName` (6.5.1) | The issuer's legal name, as the `organizationName` of its seal certificate gives it. |
| `TETradeName` (6.5.2) | Includes the issuer's `organizationIdentifier` as [4] writes it (`VAT` or `NTR`, country code, `-`, identifier), the one its seal certificate names (Part 3 OBT-RCP-10-06). |
| `TEAddress` (6.5.3) | The issuer's postal address, and an email address and a web page for matters of the credentials it issues. |
| `TEInformationURI` (6.5.4) | (a) The web page of the issuer's terms for the credentials it issues; (b) the address of its signed issuer test report (clause 6). |
| `TEInformationExtensions` (6.5.5) | Absent. |

Table 3: A service (`ServiceInformation`)

| Component ([1] clause) | Value |
| --- | --- |
| `ServiceTypeIdentifier` (6.6.1) | One of these, to the exclusion of any other: `https://openbusinesstrust.eu/ns/lote/v0/SvcType/Receipt/Issuance` (Compliance Receipts, Part 3); `https://openbusinesstrust.eu/ns/lote/v0/SvcType/BusinessKey/Issuance` (Business Keys, Part 1). |
| `ServiceName` (6.6.2) | A name in English, such as "Compliance Receipts". |
| `ServiceDigitalIdentity` (6.6.3) | `X509Certificates`: one entry, the certificate of the certification authority that issues the issuer's seal certificates (`val`: the base64 of its DER). The authority vouches only for the issuers whose entries name it (Part 3 OBT-RCP-10-06). |
| `ServiceStatus` (6.6.4) | `https://openbusinesstrust.eu/ns/lote/v0/SvcStatus/granted`, `https://openbusinesstrust.eu/ns/lote/v0/SvcStatus/stopped` (the service has ended, 6-03: its last statuses stand, Part 3 clause 9.6; while another service of the kind is `granted`, the issuer moved to another certification authority and has not stopped, 5-07) or `https://openbusinesstrust.eu/ns/lote/v0/SvcStatus/withdrawn` |
| `StatusStartingTime` (6.6.5) | The time the status took effect. It is not before the `ListIssueDateTime` of the first list that states it ([1] clause 6.6.5). |
| `ServiceHistory` (6.4.3, 6.7) | Each earlier status of the service, newest first. No instance is removed. |
| `ServiceInformationExtensions` (6.6.9) | For every service, one extension `{ "OBTSealPolicies": [ ... ] }`: 1 to 8 certificate policy OIDs that the authority puts in the seal certificates it issues to this service's issuer, by its certificate policy (Part 3 OBT-RCP-10-08). Each OID is in dotted decimal (each arc at most 39 digits, as a UUID arc under 2.25 has; at most 128 characters), appears once, and is never `anyPolicy` (2.5.29.32.0). A list with a service that has none, or that names `anyPolicy`, is not read (`bad_list`). For a Business Key service, also one extension `{ "OBTFacts": [ ... ] }`, after `OBTSealPolicies`: the facts and identifiers of Part 1 Annex A.3 that the issuer is listed to state, each as the first column of that table names it (`business.tax_id`, `facts.vat_number_valid`). |

## 5 How a checker reads the list

| Id | Requirement |
| --- | --- |
| OBT-REG-5-01 | A checker shall read the list only when its signature verifies with the list operator's certificate that the checker holds, that certificate is valid at the time of reading, the signature's certificate meets 4-05, and the list meets 4-01 to 4-04 and has the `LoTEType` of Table 1. Otherwise it reads no list. The list operator's certificate that the checker holds is the checker's trust anchor for the list (clause 8 says how it changes). When that certificate has expired, the list shall not be read. [SEC] |
| OBT-REG-5-02 | A list whose `NextUpdate` has passed has expired ([1] clause 6.3.15). A checker shall not read it, and a list it read before gives no trust anchor for any time once its `NextUpdate` has passed. A list whose `ListIssueDateTime` is more than 300 seconds after the time of reading shall not be read either (an allowance for clocks, as in the other clock rules of OBT). When a checker has no list that it may read, no issuer is listed for it: every chain is "signed by an unknown issuer" (Part 3 OBT-RCP-8-02). [SEC] |
| OBT-REG-5-03 | A checker shall not read a list whose `LoTESequenceNumber` is lower than that of a list it read before. An older list may still name an issuer withdrawn since. The list operator shall not date a list (its `ListIssueDateTime`) before the list before it: a status that a list does not state then starts at or after its `ListIssueDateTime` (6-03, Table 3), and the OBT host keeps its status lists by it (Part 3 OBT-RCP-9.6-05). A checker that also keeps the `ListIssueDateTime` of the newest list it read shall not read a list dated before it; a checker that keeps only the `LoTESequenceNumber` does not check the list operator's dating duty. [SEC] |
| OBT-REG-5-04 | The status of a service at a time t is the status whose `StatusStartingTime` is the latest one not after t, among the current status and the `ServiceHistory`. A service with no status from before t has none at t. |
| OBT-REG-5-05 | For a receipt checked at time t (Part 3 OBT-RCP-10-04: the time stamp's time, or the current time), the trust anchors are the certificates of the services of type `Receipt/Issuance` whose status at t is `granted`. Each anchor vouches for the `organizationIdentifier` of each entry that holds such a service with that certificate (Part 3 OBT-RCP-10-06). Each issuer's seals under an anchor are read with the `OBTSealPolicies` of its service's status at t (Part 3 OBT-RCP-10-08). For a Business Key, the same applies with the type `BusinessKey/Issuance` at the current time. A checker shall rely on a fact of the key only when the extension `OBTFacts` of that service names it (Part 1 OBT-KEY-10-01). A checker shall never take a time that the signed object states (its `iat`, or any other member) as the time of the anchors: whoever holds the seal key writes it. For an issuer that has stopped, 5-07 replaces this rule. |
| OBT-REG-5-06 | A checker may keep a list until its `NextUpdate`. It should read the list again at least once a day when it can. A withdrawal then reaches it within a day. |
| OBT-REG-5-07 | An issuer has stopped for a kind at a time t when its entry has a service of that kind that is `stopped` at t, with the status just before it in that service's history `granted`, and no service of that kind is `granted` at the start of that `stopped` status nor at t. Another service of the entry `withdrawn` at t does not take the stop away: a withdrawal is the service's (6-04). The time of the stop is the start of that `stopped` status. A service `stopped` while another of the kind is `granted` at the same time is a move to another certification authority, not a stop: the issuer still signs its lists. An entry can give more than one stop of a kind (an issuer that stopped, was later listed under another authority, then stopped again). Each stop is read on its own. A receipt or key list (never a permit list: Part 2 OBT-PMT-9-04), a receipt or a key chains to the stop whose anchor its chain reaches, and, when its chain reaches the anchors of more than one stop, to the latest of those. A checker shall read a status list that the OBT standby key signed (Part 3 OBT-RCP-9.6-03) only for an issuer that has stopped at the current time in the list in hand, and only with the standby key that the list in hand names (Table 1, `SchemeExtensions`). It shall check the issuer's chain against the service as it was before the stop: the certificate that its last `granted` status names (the anchor of the stop), with that status's `OBTSealPolicies`. For a Business Key, it shall also read that status's `OBTFacts`: a fact that they do not name is not relied on (Part 1 OBT-KEY-10-01). A receipt with a trusted time stamp in the granted run that ends at the stop chains to the anchor of the stop the same way. A key (Part 1 OBT-KEY-9-03) and the issuer's own lists of before the stop (Part 3 OBT-RCP-9.6-06) chain to the anchor of the stop too, with no run test: neither has a time stamp. The granted run is counted back from the stop: each `granted` status of that service that names the same `OBTSealPolicies` as the last one (the same OIDs, in any order), with no other status between. It runs from the earliest of them to before the stop. A service has one authority (4-04). The stop is read against the certificate of its last `granted` status: a time stamp from before that certificate's `notBefore` (the anchor's) chains to no listed issuer. For an issuer that has stopped, this reading replaces the anchors of 5-05 and 6-04. A checker shall read no other trust anchors for that issuer, neither those of the list at an earlier time (the time stamp's time, 5-05) nor trust anchors in hand that were read before the stop. So a receipt stamped outside that granted run (in an earlier run, while the service was withdrawn, under other policies, or under another authority), or with no trusted time stamp, chains to no listed issuer. A key is held to the stop: its anchor, the policies and the facts of its last `granted` status, and the 7 days of Part 1 OBT-KEY-9-03. For an issuer that has stopped, this replaces 5-05 and narrows 6-04, so that two conforming checkers give the same answer, whichever earlier list they hold. It fails closed for a receipt stamped in a granted period before that run. Such a receipt is valid while the issuer is listed, and chains to no listed issuer once it has stopped. That is so for every receipt stamped before a withdrawal, before a change of policies, or before a move to another authority (6-03), of an issuer that later stops. A service that is `withdrawn`, or `stopped` just after a withdrawal, gives no such reading. [SEC] **[open: design]**: a checker that reads the issuer list itself (Part 6 clause 5.5) could read a receipt stamped in an earlier granted period against the list's own history at the stamp's time. It could then keep that receipt after the stop. Two such checkers agree only when they hold the same list. |

## 6 Who is listed

| Id | Requirement |
| --- | --- |
| OBT-REG-6-01 | The criteria are public: this clause and Part 9 clause 12. The list operator shall list for a kind an issuer that meets all of them, and no other: (a) the issuer is a legal person, and its seal certificate names its `organizationIdentifier` (Part 3 OBT-RCP-10-06); (b) its seal certificate chains to the certification authority it applies with, which is no test or example authority (Part 3 OBT-RCP-10-05), and whose certificate policy binds every sub-authority under it as it binds the authority (Part 3 OBT-RCP-10-08: the list trusts the authority for every certificate under it); (c) it passed the issuer test of Part 6 clause 7.5 for that kind, and for a Business Key for each fact it applies for, and it publishes its signed report at its `TEInformationURI`; (d) for receipts, the VAT engine its receipts name is tested at Level 1 or above (Part 6 OBT-CHK-8-02). |
| OBT-REG-6-02 | An issuer applies to the list operator's email address (Table 1). Its application shall hold Table 2's values, the certificate of its certification authority, the kinds and the facts it applies for, and its report of the issuer test. The list operator shall check each criterion, run the issuer test again on a new answers folder that the issuer makes for that run (Part 6 OBT-CHK-7.5-07), check that folder's issuer, build and facts (for Business Keys, also its identifiers and whether its seal is qualified) against the application and the issuer's seal certificate, and keep its decision with its date. When it grants the application, it shall list the issuer in the next list. The status of the issuer's service shall be `granted` from the time the list operator signs that list. An issuer is listed before its first credential of that kind. |
| OBT-REG-6-03 | The list operator shall end a service, from the time it signs the list that states it: as `stopped` when the issuer asks (also when it moves to another certification authority: its new service is then `granted` from the same time, 5-07), when it no longer meets 6-01 (a test it fails, an engine no longer listed), and under 6-05; as `withdrawn` at once, with no notice, when the issuer's seal key is lost or used by another, or the issuer issued a credential that the rules of its kind forbid. It shall change a `stopped` service to `withdrawn` at once when one of these is found after the stop. It shall state a change of a service's `OBTSealPolicies` as a new `granted` status of that service, from the time it signs the list that states it. When it withdraws a service because a seal key is lost or used by another, it shall at once withdraw each other service whose seal certificates hold that key (one key may be certified under two authorities, or for two issuers). It knows those keys from the issuer tests and the seal certificates that it saw at each grant (6-01 (b), (c)). It also knows them from the issuer, which names each seal certificate that holds a lost key (Part 3 OBT-RCP-9.6-01). A seal certificate that it never saw (one renewed between two grants), and whose service it might therefore not withdraw, is kept out by its revocation: a checker does not rely on that certificate at a time checked at or after the invalidity date that the revocation states, the earliest time at which the key may have been lost. The issuer has had that revocation made at once (Part 3 OBT-RCP-9.6-01), and a checker reads it (Part 3 OBT-RCP-10-07). After a withdrawal, the list operator shall grant a service of that issuer again only on an issuer test (6-01 (c)) sealed with a key that no seal certificate of the withdrawn service held. A checker reads each withdrawal per service, and does not see whether either duty is met or broken (6-04). [SEC] |
| OBT-REG-6-04 | A change of status shall never be dated before the list that states it ([1] clause 6.6.5). A receipt's chain is checked against the list at the time that 5-05 gives. A receipt with a trusted time stamp from before the end of the service still chains to the issuer as listed then (for an issuer that has stopped, only in the granted run that ends at the stop: 5-07 narrows this rule). Its status list is relied on at the current time (Part 3 OBT-RCP-9.3-03, 9.3-04). An issuer that has stopped for a kind (5-07) signs no list of that kind after the stop (Part 3 OBT-RCP-9.6-06), so it sets each status that its receipts and keys need before a stop that it asks for (Part 3 OBT-RCP-9.6-04), and the OBT host signs fresh copies of the issuer's last lists that it keeps, with the standby key (Part 3 clause 9.6; a list that the issuer hosts elsewhere gets none, Part 3 OBT-RCP-9.6-05). A service that is `withdrawn`: its seal key may have been lost, and maybe before the list stated it. A checker shall not rely on a receipt or a key whose seal certificate began before the start of a `withdrawn` status that the list states for the service that vouches for it (in its `ServiceStatus` or its `ServiceHistory`, whatever its start: also one after the time of the check, as a list is read up to 300 seconds before its `ListIssueDateTime`, 5-02), with a trusted time stamp or with none: while the withdrawal is the service's status, after a stop that follows it (5-07), and after a new grant (the result for a receipt: Part 3 OBT-RCP-10-04; for a key: Part 1 OBT-KEY-8-02). The rule reads the seal certificate, not the time stamp: a time stamp neither saves a receipt from it nor brings it on. A status list whose seal certificate began before such a withdrawal gives no status (Part 3 OBT-RCP-9.3-04), and the OBT host refuses its upload (Part 3 OBT-RCP-9.5-02). For nested authorities a checker reads the service of the anchor that its chain reaches, and relies on the duty of 6-03 (a withdrawal for a lost key reaches each service whose seal certificates hold that key); the OBT host also reads the services of the issuer whose authorities its upward walk finds (Part 3 OBT-RCP-9.5-02: those that `x5c` and the issuer list show, between the seal and that anchor or above it), so it can refuse the upload of a status list that a checker would rely on. A checker relies on a seal certificate that began after the withdrawal, and cannot see whether it holds the key of before: a seal renewed with the same key would bring a lost key back. Nor can it see a seal certificate of another service that holds the lost key. The duties of Part 3 OBT-RCP-9.6-01 (no seal certificate again for such a key; each seal certificate of a lost key revoked at once, under every authority), 9.5-03 (no such key registered again) and this Part's 6-03 (each other service whose seal certificates hold a lost key withdrawn with it; a new grant only on an issuer test sealed with another key) keep that key out, and a checker reads the revocation (Part 3 OBT-RCP-10-07). None reaches every key of the issuer: each names the keys that a seal certificate of the withdrawn service held, or the lost key. The withdrawal is the service's: an issuer listed now under another certification authority keeps what it sealed there (6-03), unless a seal certificate there holds the lost key (that service is withdrawn too, 6-03, and the certificate revoked). The anchors of the current time reach no service while it is `withdrawn`, but reach it again after a new grant, and a set of anchors of one time shows no withdrawal after that time: only the list itself shows each withdrawal (Part 6 clause 5.5). **[open: design]**: the issuer list could name the lost keys of a withdrawn service (their thumbprints), so that a checker refuses them itself; after v0. [SEC] |
| OBT-REG-6-05 | The list operator shall ask each listed issuer to pass the issuer test again at least once every 12 months, and after a change of the major version of the VAT engine its receipts name. A service whose issuer does not pass it within 30 days shall be `stopped` under 6-03. |
| OBT-REG-6-06 | The list operator shall give the issuer the reason for each refusal and each withdrawal in writing. The issuer may apply again. |

## 7 The dated log

| Id | Requirement |
| --- | --- |
| OBT-REG-7-01 | Each list that the list operator issues shall be kept unchanged, as it was signed, at `https://openbusinesstrust.eu/lists/archive/issuers-<n>.jws`, `<n>` being its `LoTESequenceNumber`. That folder is `SchemeInformationURI` (b). No list shall be removed. |
| OBT-REG-7-02 | Each change of a service shall be in its `ServiceHistory` (Table 3). The list operator's record of its decision (6-02) shall name the sequence number of the list in which the change took effect. |
| OBT-REG-7-03 | An entry and its services, once listed, shall stay in every later list. A withdrawal changes a service's status and never removes the service, so a checker can still read the status it had at an earlier time (5-04). [SEC] |

## 8 The list operator, and a change of it

| Id | Requirement |
| --- | --- |
| OBT-REG-8-01 | In version 0 the list operator is the operator of the OBT host (Part 9 clause 11). |
| OBT-REG-8-02 | A change of the list operator, or of its signing certificate, shall be announced in `PolicyOrLegalNotice` at least 90 days before it applies. The last list signed with the old certificate shall hold one `PointersToOtherLoTE` entry: `LoTELocation`, the new distribution point; `ServiceDigitalIdentities`, the new signing certificate; `LoTEQualifiers`, the `LoTEType` of Table 1, the new `SchemeOperatorName` and `application/jose`. A checker that read and checked that list shall take the new certificate as its anchor for the list (5-01). The first list signed with the new certificate shall continue the sequence numbers and the history. [SEC] |
| OBT-REG-8-03 | A checker that missed the change (it read no list in the 90 days) shall get the new certificate the way it got the first one, never from a list it cannot check. |

## 9 Version 0: the list and `issuers.json`

| Id | Requirement |
| --- | --- |
| OBT-REG-9-01 | Until the list operator signs its first list, `issuers.json` on the OBT host (Part 3 OBT-RCP-10-02) is the list. From then on, the OBT host shall serve `issuers.json` made from the latest list. The file shall have one entry for each certificate and kind. Each entry shall have `name`, `certificate` (the base64 of its DER) and `for` (that one kind: `receipt` or `key`). Each entry shall also have `organization_identifiers` (the `organizationIdentifier` of each issuer whose service of that kind names the certificate and is `granted` now) and `seal_policies` (for each of those identifiers, the `OBTSealPolicies` of its service, Table 3). The file shall hold the present only. It names no standby key and no stopped service: a checker that reads only `issuers.json` reads no list that the standby key signed. A checker that checks at an earlier time, or a stopped issuer's credentials, shall read the signed list. |
| OBT-REG-9-02 | The reference checker reads the signed list (`readIssuerList`, `trustAnchorsAt`; Part 6) and gives the trust anchors, the pins and, for a key, the facts each service names, in the form its checks take. It also reads `issuers.json`. **[open: build]** The list operator has not signed a first list, and no issuer is listed. |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 7 December 2026 | First text: the OBT issuer list as a profile of ETSI TS 119 602 (clause 4: scheme information, an issuer, a service, the signature), how a checker reads it (clause 5: the signature, an expired list, a roll-back, the status at a time, the anchors and pins, a fact of a key), who is listed and withdrawn (clause 6), the dated log (clause 7), the list operator and a change of it (clause 8), version 0 and `issuers.json` (clause 9). |
| v0 working draft | 8 December 2026 | Table 1: `DistributionPoints` is the OBT host's address in version 0 and, after a change of the list operator, the location the old operator's last list named (8-02). A checker holds the list to the address it read it from. |
| v0 working draft | 8 December 2026 | 4-01: I-JSON. 4-05: the header (ES256, `iat`, the operator's certificate by an `x5c` chain or `x5t#S256`, no other key header, no unknown `crit`, no detached payload), and no payload read before the signature. 5-01: the operator's certificate is valid at the time of reading. 5-02: a list read before gives no anchor after its `NextUpdate`, and a list issued after the time of reading is not read. 9-02: the reference checker reads the signed list. |
| v0 working draft | 8 December 2026 | 5-02: a list issued more than 300 seconds after the time of reading is not read (an allowance for clocks). |
| v0 working draft | 8 December 2026 | 6-02: for receipts, the issuer sends its answers folder of the issuer test with its report. The list operator runs the test again on it (Part 6 7.5-07). |
| v0 working draft | 8 December 2026 | Table 3: every service has the extension `OBTSealPolicies`, the certificate policy OIDs of the issuer's seal certificates under that authority. A checker holds the seal against them (Part 3 OBT-RCP-10-08). |
| v0 working draft | 8 December 2026 | Table 3: `OBTSealPolicies` holds each OID once and never `anyPolicy`. A service without it, or with `anyPolicy`, makes the list `bad_list`. For a Business Key service it comes before `OBTFacts`. |
| v0 working draft | 8 December 2026 | Table 3: a seal policy OID has arcs of at most 39 digits and at most 128 characters. |
| v0 working draft | 8 December 2026 | 6-01 (b): the authority's certificate policy binds every sub-authority under it, as the list trusts the authority for every certificate under it (Part 3 10-08). |
| v0 working draft | 8 December 2026 | 9-01: `issuers.json` names each issuer's `seal_policies`, as Part 3 10-02 says. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind (design, waits, build or country; Part 0). |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: the Introduction cites Part 0 clause 4 (its table's last row) for the trusted lists that do not name these issuers. |
| v0 working draft | 13 December 2026 | 4-05: the list operator's duty is back, beside the reader's refusal. The operator carries no `crit` naming a parameter this profile does not define ("the reader does not know" was a duty the operator could not check). |
| v0 working draft | 15 December 2026 | 6-02: the list operator lists an issuer only when it grants the application. The words of 13 December added this condition under a row that said no rule changed. Before them, the text read as listing every applicant it checked. |
| v0 working draft | 17 December 2026 | The OBT standby key (Part 3 clause 9.6): Table 1's `SchemeExtensions` names it (`OBTStandbyKey`, absent before), and Table 3 gains the status `stopped`. 6-03 ends a service as `stopped` when the issuer asks, no longer meets 6-01 or does not pass the test again (6-05). It ends one as `withdrawn` at once (a lost key, a forbidden credential), and turns a `stopped` service `withdrawn` when such a fault is found later. 6-04 says what each means for a receipt's and a key's status. 5-07 (new) says when an issuer has stopped (a move to another certification authority is no stop; a service `withdrawn` now gives none) and the time of the stop. It says which stop a chain reaches (the latest, when it reaches more than one) and when a time stamp counts (in the granted run that ends at the stop, under the policies of its last `granted` status). It also says when a checker reads a list that the standby key signed. For an issuer that has stopped, it replaces the anchors of 5-05 and 6-04: no trust anchors in hand, and no anchors of an earlier time, are read for it. 5-05 and 6-04 now point to the new rule. 9-01: `issuers.json` names neither, so a checker that reads only that file reads no such list. A withdrawal that the issuer asked for, or under 6-05, was the issuer's stop before. It is now the status `stopped`. |
| v0 working draft | 17 December 2026 | 5-05: a time that the signed object states is never the time of the anchors. 6-04: a checker does not rely on a receipt or a key whose seal certificate began before a withdrawal of the service that vouches for it, with a time stamp or with none, also when a stop or a new grant follows the withdrawal (Part 3 OBT-RCP-10-04, Part 1 OBT-KEY-8-02: `issuer_withdrawn`), and a status list sealed so gives no status (Part 3 OBT-RCP-9.3-04); the rule reads the seal certificate, not the time stamp; a seal certificate that began after the withdrawal is relied on, and the duties of Part 3 OBT-RCP-9.6-01, 9.5-03 and 6-03 keep a lost key out, with a design open point, whether the issuer list names the lost keys; a withdrawal is the service's, and an issuer listed now under another authority keeps what it sealed there; a set of anchors of one time cannot show a withdrawal (Part 6 clause 5.5). 6-03: at a withdrawal for a lost or misused seal key, each other service whose seal certificates hold that key is withdrawn too; after a withdrawal, a new grant only on an issuer test sealed with a key that no seal certificate of the withdrawn service held (the operator knows those keys from the tests and the certificates of each grant, and from the issuer, which names each certificate of a lost key; one it never saw is revoked at once, Part 3 9.6-01). 5-07: another service of the entry `withdrawn` no longer takes a stop away (a withdrawal is the service's), and a design open point, whether a checker that reads the issuer list itself could keep a receipt stamped in an earlier granted period after a stop. 6-04: the OBT host refuses the upload of a status list whose seal certificate began before such a withdrawal (Part 3 OBT-RCP-9.5-02); for nested authorities a checker reads the service of the anchor that its chain reaches and relies on the duty of 6-03, while the host also reads the services on the seal's chain that `x5c` and the issuer list show. |
| v0 working draft | 18 December 2026 | Clause 4 gains a line that points to the examples page (`obt-examples.md`), where an example list in this form names the two issuers of one made-up sale. |
| v0 working draft | 18 December 2026 | 5-03: a new duty on the list operator (a new "shall"). It shall not date a list (its `ListIssueDateTime`) before the list before it. So a status that a list does not state starts at or after its `ListIssueDateTime` (6-03, Table 3), and the OBT host keeps its status lists by it (Part 3 OBT-RCP-9.6-05). A checker reads one list, and does not check this duty. Table 1's `ListIssueDateTime` row says so. |
| v0 working draft | 18 December 2026 | 5-07: the time t that is asked and the start of the `stopped` status are named apart; "shall check" and "shall also read" (no modal before); "the latest of those" stops whose anchors the chain reaches (it said "the latest such stop"); a receipt or key list chains to a stop, never a permit list (Part 2 OBT-PMT-9-04); a key and the issuer's own lists chain to the anchor of the stop with no run test; "the same OIDs, in any order"; the anchor's `notBefore`; what a key is held to. As the second row of 17 December says, and unlike the first, another service of the entry `withdrawn` does not take a stop away (Part 3 OBT-RCP-9.6-03 (a) now says so too). 6-03: a new duty (a new "shall"): the list operator states a change of a service's `OBTSealPolicies` as a new `granted` status. 6-04: the withdrawal is the start of a `withdrawn` status that the list states, in its `ServiceStatus` or its `ServiceHistory`, whatever its start (also one after the time of the check); an issuer that has stopped (it said "a service that is `stopped`", which a move is not) sets each status before a stop that it asks for (Part 3 OBT-RCP-9.6-04); "can refuse" (it said "may"); "this Part's 6-03"; a list that the issuer hosts elsewhere gets no copy. 5-03: a checker keeps the sequence numbers, not the dates; the dating duty is the list operator's. 5-05: "A checker shall never take" (no modal before); an issuer's seals are read with the `OBTSealPolicies` of its service's status at t (Part 3 OBT-RCP-10-08), as before, now said in this rule. 9-01: "shall serve". |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 19 December 2026 | 5-03: a new duty on a checker that keeps the date of the newest list it read (a new "shall"). It shall not read a list dated before it (it said that a checker keeps the sequence numbers, not the dates, and does not check the list operator's dating duty). The reference reader takes that date as `lastIssued`, beside `lastSequence`. |
| v0 working draft | 19 December 2026 | 6-03: a seal certificate that the list operator never saw, and whose service it might therefore not withdraw, is kept out by its revocation: a checker does not rely on that certificate at a time checked at or after the invalidity date (it said "is kept out by its revocation", which did not say out of what). Words only. |
| v0 working draft | 20 December 2026 | Words only. 6-03 (and its History row of 19 December): a seal certificate "whose service it might therefore not withdraw" (it said "may", which reads as a permission). The version line says the date of the newest History row. |
| v0 working draft | 20 December 2026 | Editorial: plainer words in the text added since 18 December 2026; no rule changed. |
| v0 working draft | 20 December 2026 | 6-02: the list operator runs the issuer test again on a new answers folder that the issuer makes for that run, for each kind (Part 6 OBT-CHK-7.5-07). The issuer's own folder holds revoked receipts or a cancelled key, so it cannot pass a first run again. The application no longer holds that folder. The list operator checks the new folder's issuer, build, facts and identifiers against the application and the issuer's seal certificate, since the issuer makes its own test authority. |
