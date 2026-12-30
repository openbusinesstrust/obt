# OBT Part 6: Checking and tests

**Version:** v0 working draft, 30 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Intellectual Property Rights

The text is licensed under CC BY 4.0, the code, schemas, test vectors and packs under Apache 2.0 (Part 9). The
editors' company seeks no patent on what this document describes. Part 9 gives the
royalty-free promise of every contributor (Regulation (EU) No 1025/2012, Annex II).

## Foreword

This document is Part 6 of the Open Business Trust (OBT) family: Part 0 overview, Part 1 Business Key, Part 2 Agent
Permit, Part 3 Compliance Receipt, Part 4 Present, Part 5 trust registry, Part 6 checking and tests, Part 7 country
annexes, Part 8 privacy and security, Part 9 governance, Part 10 legal references, Part 11 signed terms, Part 12 track record. It follows the skeleton of ETSI
technical specifications so that it can be taken up as it stands.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## Executive summary

- A checker answers whether a relying party may rely on a receipt. It gives one of four answers.
- It takes the nine steps of Part 3 clause 8.2, in order, and stops at the first step that fails. Its answer names
  eleven step ids. Step 4 is reported as the time stamp and the revocation, and step 5 as the disclosures and the
  claims.
- A Business Key is checked by the steps of Part 1 clause 8.2. They are like a receipt's, but with no time stamp and no
  document, and with one more step: the holder's key binding. A key whose status or seal revocation could not be read
  is not relied on.
- A checker needs the network only for the status list, the type metadata once, and the certification authority's
  revocation list. It always reads the revocation list at the certificate's distribution point when it can fetch,
  beside any the holder gives. It never asks the issuer.
- The checker's rules have test vectors as plain data files. Each rule of the claims has a broken copy that only that
  rule refuses. Every code a step can answer has a vector that reaches it, except five that clause 6.2 names with the
  reason. A checker in any language tests itself against these vectors. An issuer's own duties (how it issues, keeps
  and serves) are its own to test.
- A VAT engine is tested with public case packs. Each case's answer comes from the law or from the European
  Commission's own published examples, never from an engine's answer.
- The engine's maker runs the packs and signs the report. OBT lists the engine when the report passes.
- A report gives counts for each pack. It never gives one number for an engine.

## Introduction

Part 3 defines the receipt and the steps of its check. This part makes the check testable. It states what each step
can answer, gives the vectors a checker runs, and says when a checker, a VAT engine or an issuer conforms.

Everything here is built. Every rule a checker applies has a test that fails when the code and the text differ, and
most of these tests are vectors. Clause 6.2 names the few rules that are tested otherwise or that no input can show.
It also names the rule the reference checker does not apply yet: a receipt's archive time stamps (Part 3 OBT-RCP-7-10
and 10-04).

## 1 Scope

The present document specifies:

- the answers of a receipt check (the verdict and its completeness), and the outcomes of each step with their codes
  (clause 5);
- the check of a Business Key (Part 1 clause 8.2): its steps and their codes (clause 5.3);
- the test vectors of the receipt's claims, signed receipts and the e-invoice binding, of the Business Key's claims
  and signed Business Keys, of approval records, deal steps and Agent Permits, and when a checker conforms to them
  (clause 6);
- the VAT conformance packs, how a case is judged, the signed report and the levels of a listed engine (clause 7);
- the conformance of a checker, a VAT engine and an issuer (clause 8).

It does not specify the receipt (Part 3), the Business Key (Part 1), the country rules (Part 7) or the legal reference
(Part 10). Part 9 states who may say "OBT conformant". Clause 6.8 also names the vectors of Present (Part 4): the
check of a call and the answer to a call that carries deal steps.

Version 1 (draft): Clause 6.8 also names the draft vectors of version 1 of a deal step (Part 11 OBT-TRM-6.1-06). They
test the got note, the record of a deal, the checks before a payment, the deal file, the door file of Present
(Part 4 clause 5.4). They also test the door's part of the answer to a call with steps, and the collection of steps
(Part 4 5.1-08, 5.1-09).

## 2 References

### 2.1 Normative references

- [1] OBT Part 3: "Compliance Receipt" (`obt-part3-compliance-receipt.md`): clause 8 (presentation and the check),
  Annex A (the schema and the code lists).
- [1a] OBT Part 1: "Business Key" (`obt-part1-business-key.md`): clauses 6 and 8 (the form and the check), Annex A.
- [2] OBT Part 7: the country annexes (Portugal: `obt-part7-pt-annex.md`).
- [3] IETF RFC 7515 (JWS), RFC 7518 (JWA), RFC 7638 (JWK thumbprint), RFC 9901 (SD-JWT, and the key binding JWT).
- [3a] OpenID4VC High Assurance Interoperability Profile (HAIP) 1.0: clause 6.1.1.1 (a presentation carries a key
  binding JWT).
- [4] JSON Schema, draft 2020-12.
- [5] OBT Part 5: Trust registry (`obt-part5-trust-registry.md`): the OBT issuer list and who is listed.

### 2.2 Informative references

- [i.1] The reference checker: `packages/obt-checker` (its `REFERENCE.md` maps each step to its code).
- [i.2] The VAT conformance packs and their runner: `packages/obt-vat-conformance` (its `README.md` gives the fact
  words and the adapter; `ENDPOINT.md` the live endpoint of Level 2).
- [i.3] LexPin v0's test vectors (`https://github.com/lexpin-standard/lexpin/blob/main/vectors/legal-reference-vectors.json`),
  for a checker that reads the optional `ref` of a `law` entry (Part 3 OBT-RCP-5.5-37, Part 10).
- [i.4] The issuer test: `packages/obt-issuer-test` (its `README.md` gives the set's sales, the members of the answers
  folder and the two runs).
- [i.5] The test kit: `packages/obt-test-kit` (its `README.md` gives `make.mjs` and `check.mjs`).

## 3 Definition of terms, symbols and abbreviations

### 3.1 Terms

- **checker**: software that runs the check of Part 3 clause 8.2 on a receipt, or of Part 1 clause 8.2 on a Business
  Key, for a relying party.
- **verdict**: the checker's one answer about a receipt or a key (clause 5.1).
- **step**: one of the checks of Part 3 clause 8.2, as clause 5.2 splits them. A step passes, fails or is not run.
- **test vector**: an input and the answer it shall get, as a plain data file.
- **pack**: a set of VAT cases, each with its facts, its date, the expected decision and the law it rests on.
- **adapter**: the function an engine's maker writes so the runner can ask the engine each case.
- **report**: the result of one run of the packs against one engine version.

### 3.2 Abbreviations

- **CRL**: certificate revocation list.
- **JWS**: JSON Web Signature.
- **TSA**: time-stamping authority.

## 4 General concepts

### 4.1 Actors

| Actor | Role here |
| --- | --- |
| Relying party | Wants to know if a receipt can be relied on. Runs a checker, or the OBT landing page's checker. |
| Holder | Holds the receipt (the seller, the buyer or their agent). Gives the checker the receipt, the time stamp and the document. |
| Issuer | Made the receipt. A checker never contacts it (Part 3 OBT-RCP-8-01). |
| Engine's maker | Writes an adapter, runs the packs and signs the report. |
| OBT editors | Publish the vectors, the packs and the list of tested engines. |

### 4.2 What a checker reads

| Input | Where it comes from | Needed for |
| --- | --- | --- |
| The receipt | The holder | Every step |
| The OBT issuer list (trust anchors, and for each the issuers it lists) | The OBT host | `header`; without it every issuer is unknown |
| The receipt rules (Annex A.1, clause 5, the country annex) | The rules bundle, or a checker's own code | `claims` |
| The type metadata file | The URL `vct` names; it may be cached for ever | `type` |
| The status list | Fetched from `status.status_list.uri` | `status` |
| The time stamp, and the trusted TSAs | The holder (`<address>/timestamp`); the TSA list | `timestamp` |
| CRLs | The seal's CRL distribution point whenever the checker can fetch, beside any the holder gives; the holder's alone when the point cannot be reached (Part 3 OBT-RCP-10-07) | `revocation` |
| The document in hand | The holder | `binding` |
| For a Business Key: the key rules, the key type metadata, the key's status list | As the receipt's (Part 1 Annex A, clause 9) | `claims`, `type`, `status` |
| For a Business Key: the checker's own audience and nonce | The checker (the nonce it gave the business) | `holder` |
| The time of the check | The checker's clock, or a time the caller gives | `time`, `revocation`, `status` |

An input that is not given makes its step "not run" (clause 5.1). The check is then not complete, and says so.

The time of the check is the only exception: it is always there. A value that holds no time (a date the caller could
not read) is never taken as one, since every comparison with it would pass. A checker gives no verdict for such a
value. The reference checker throws a TypeError, in the check of a receipt, a Business Key and a permit as in the
check of a step (clause 6.8). The package's test `test/now.test.ts` holds this.

## 5 The receipt check

### 5.1 The verdict

| Verdict | It means | A relying party |
| --- | --- | --- |
| `valid` | Every step passed, the chain reaches the OBT issuer list, and the status read is valid (`as_of_last_list` too: the issuer has stopped, and the answer's `statusAsOf` holds the time of the stop, Part 3 OBT-RCP-9.6-02). Only the time stamp and the binding may be not run (for a Business Key, only the holder step, 5.3-02), and then `complete` is false (5.1-04). | May rely on the receipt. When `complete` is false, the answer names the step not made: the time stamp (none at hand yet: the chain was checked at the time of the check) or the document (none in hand) (Part 3 clause 8.2). |
| `unknown_issuer` | Every step that ran passed, but the chain does not reach the OBT issuer list. | Is told "signed by an unknown issuer", never "valid" (Part 3 OBT-RCP-8-02). |
| `do_not_rely` | The receipt is sound, but its status is not valid: invalid, suspended, withdrawn, replaced, corrected, or a value the checker does not know. For a receipt, also a seal whose certificate has expired with no trusted time stamp in hand (step `header`: `seal_expired`, Part 3 OBT-RCP-10-04), or a certificate of the seal's chain revoked from a time after the receipt's `iat`, with no trusted time stamp from before the revocation (step `revocation`: `revoked_time_unproven`, Part 3 OBT-RCP-10-07): whoever holds a revoked key writes any `iat`. Also a check that did not make a step other than the time stamp and the binding (for a Business Key, the holder step): no claim rules, no type metadata, no status read, a revocation not checked (5.1-04, 5.3-03). | Does not rely on it. A withdrawn receipt's document still stands until a note corrects it. A step not made: it relies once the step is made. |
| `not_valid` | A step failed. | Does not rely on it. |

| Id | Requirement |
| --- | --- |
| OBT-CHK-5.1-01 | A checker shall give exactly one of the four verdicts. |
| OBT-CHK-5.1-02 | A checker shall stop at the first step that fails (clause 5.2, or 5.3 for a Business Key, "stops"), and give `not_valid`. |
| OBT-CHK-5.1-03 | A checker shall say whether the check is complete: every step of clause 5.2 (5.3 for a Business Key) run, none "not run". A check without the time stamp, the status list or the document is not complete. |
| OBT-CHK-5.1-04 | A checker shall not give `valid` when a step other than the time stamp and the binding did not run (for a Business Key, other than the holder step, 5.3-02): with no claim rules, no type metadata, no status read, or a revocation not checked, the verdict is `do_not_rely`, as an Agent Permit's (clause 6.9). A `valid` for an incomplete check shall say which steps did not run. A chain that does not reach the OBT issuer list stays `unknown_issuer` (Part 3 OBT-RCP-8-02). |
| OBT-CHK-5.1-05 | A checker shall not contact the issuer (Part 3 OBT-RCP-8-01). It fetches only the status list, the CRLs of the seal's chain and of the time stamp's chain, and, once, the type metadata. |
| OBT-CHK-5.1-06 | A checker that shows a person a receipt's `assurance.treatment` `correct` shall show with it each fact the decisions rest on that a party stated (a `basis.facts` entry whose `source` is `seller_stated` or `buyer_stated`, Part 3 OBT-RCP-5.5-20): "correct for the facts the seller stated", naming those facts. The issuer did not check them (Part 3 OBT-RCP-5.9-04). |
| OBT-CHK-5.1-07 | A checker shall never show a person a verdict word alone: `valid` comes with what it covers, for a Business Key that the key is a business's with the facts it shows, never that it is the business the person meant (Part 2 OBT-PMT-12-09), and for a receipt that its issuer sealed it, as of the status list it read. |

### 5.2 The steps and their codes

Each step has one of three results: passed, failed, or not run (the reference checker writes `ok` as true, false or
null). The codes are the reference checker's [i.1]. Clause 6.2 makes the verdict and its completeness normative. A
checker should use these codes for its steps, and may add its own words.

| Step | Part 3 clause 8.2 | Passed | Failed, and the check stops | Failed, and the check goes on | Not run |
| --- | --- | --- | --- | --- | --- |
| `parse` | 1 | `ok` | `key_binding` (a receipt carries no key binding JWT), `malformed` (also a member name twice in one object, Part 3 OBT-RCP-5.1-09) | - | - |
| `header` | 2 | `ok` | `bad_header` (`typ`, `alg`, `x5c`, the header's `iat` not the claims', or a member other than these four, `crit` among them: Part 3 OBT-RCP-6.1-02), `bad_certificate`, `bad_chain` | `unknown_issuer` (the chain does not reach the issuer list; also a chain whose certificate has expired, with no trusted time stamp in hand, that holds at the receipt's `iat` but reaches no authority of now, Part 3 OBT-RCP-10-04) | `seal_expired` (a certificate of the chain has expired and no trusted time stamp is in hand; the chain holds at the receipt's `iat` and reaches an authority of now: not checked, never failed, Part 3 OBT-RCP-10-04; the verdict is then `do_not_rely`) |
| `signature` | 3 | `ok` | `bad_signature`, `iss_not_bound` (`iss` or `iss_reg_id` not the certificate's) | - | - |
| `timestamp` | 4 | `ok` | `bad_timestamp` | - | `not_run` (none given), `unknown_tsa`, `unsupported_timestamp`, `stamp_expired` (the authority's chain held when it stamped and has ended by the current time, and no archive time stamp is read: Part 3 OBT-RCP-7-10), `stamp_revoked` (a certificate of the stamp's chain is revoked, and RFC 3161 does not keep the stamp: Part 3 OBT-RCP-7-11), `stamp_not_checked` (no CRL shows that the stamp's chain is not revoked now: OBT-RCP-7-11) (the chain is then checked at the current time) |
| `revocation` | 4 (10-07) | `ok` | `seal_revoked` | - | `not_run` (an unknown issuer), `not_checked` (no CRL covers the time), `revoked_time_unproven` (a certificate revoked from a time after the receipt's `iat`, and no trusted time stamp from before it: the verdict is then `do_not_rely`) |
| `disclosures` | 5 | `ok` | `bad_disclosure` (also claims nested deeper than 64, Part 0 clause 9.1; a member name twice in one object, Part 3 OBT-RCP-5.1-09; a digest twice, disclosed or not, RFC 9901 clause 7.1; a digest or a disclosure at a place Part 3 OBT-RCP-6.3-01 does not name, or a party's `tax_id` in the payload in clear; a disclosed name that is no text) | - | - |
| `claims` | 5 | `ok` | `bad_claims` (the first reasons of the receipt rules; with no rules given too, a receipt outside its two levels, Part 3 OBT-RCP-5.1-10) | - | `not_run` (no rules given, and the receipt is in its two levels) |
| `type` | 6 | `ok` | `bad_type` | - | `not_run` (no type metadata given) |
| `time` | 7 | `ok` | `out_of_time` (`nbf`, `exp`) | - | - |
| `status` | 8 | `ok`, `as_of_last_list` (the issuer has stopped: the status was read from a list that the OBT standby key signed, or from the issuer's own list of before the stop, as of the time of the stop, Part 3 OBT-RCP-9.6-02, 9.6-03, 9.6-06) | `no_status`, `bad_status_list` (also a member name twice in one object of the token, Part 3 OBT-RCP-5.1-09, and a header with a member other than `alg`, `typ` and `x5c`, read before `exp`: Part 3 OBT-RCP-9.3-01, 9.3-02; a list that the standby key signed that Part 3 OBT-RCP-9.6-03 does not let a checker read; a list that the issuer's own seal signed after its stop, or with a seal certificate that begins after it, 9.6-06) | `status_invalid`, `status_suspended`, `status_withdrawn`, `status_replaced`, `status_corrected`, `status_unknown` (the verdict is then `do_not_rely`), `issuer_withdrawn` (the issuer list in hand states the service that vouches for the receipt withdrawn after the receipt's seal certificate began, and the chain reaches that service: at a trusted time stamp's time, now after a new grant, or through a stop, Part 3 OBT-RCP-10-04, Part 5 OBT-REG-6-04. No status of the receipt is read, its list is not fetched, and the verdict is `do_not_rely`. While the service is withdrawn, a receipt with no time stamp reaches no authority of now, and its `header` is `unknown_issuer`. A checker sees a withdrawal with the issuer list in hand, or with each stop's withdrawals, 5.5) | `not_run` (no fetcher given, or an unknown issuer: its list is not fetched, 5.2-05), `unreachable`, `list_seal_revoked` (the list's signer was revoked, or its seal certificate began before a withdrawal of the service that vouches for it, Part 5 OBT-REG-6-04: its answer is not used, Part 3 OBT-RCP-9.3-04), `list_seal_not_checked` ("valid", but whether the list's signer was revoked is not known), `list_expired` (the list's `exp` has passed: the issuer's list is out of date, and its answer is not read), `list_not_yet` (the list is dated more than 300 seconds after the check: its answer is not read, Part 3 OBT-RCP-9.3-02) |
| `binding` | 9 | `ok` | `other_document`, `einvoice_mismatch`, `xml_unreadable` (also an envelope with more than one business document, Part 3 OBT-RCP-5.3-19), `gobl_rules_off` | - | `not_run` (no document given), `gobl_unconfirmed` (the envelope names the receipt; its body is not confirmed) |

When the chain reaches the OBT issuer list, every code of the last column, except those of `timestamp` and `binding`, makes the verdict `do_not_rely` (5.1-04).

| Id | Requirement |
| --- | --- |
| OBT-CHK-5.2-01 | A checker shall take the steps in the order of the table. A step that needs an earlier step's result (the chain, the claims) shall not run before it. |
| OBT-CHK-5.2-02 | A checker shall read the time stamp before it checks the chain, and check the chain at the time-stamp time when the stamp is good and its TSA trusted (Part 3 OBT-RCP-10-04). With no good stamp from a trusted TSA, it shall check the chain at the current time, and the `timestamp` step is not run. |
| OBT-CHK-5.2-03 | `binding` (Part 3 clause 8.2 step 9): the file's SHA-256 against `file_sha256`; an e-invoice by the hash of its business document in canonical form, then the entry's `syntax`, `specification` and `process` against the XML (Part 3 OBT-RCP-5.3-18, 5.3-19); a GOBL envelope by its `uuid` and `dig`. An XML the checker cannot read shall be `xml_unreadable` with the reason, never `other_document`. |
| OBT-CHK-5.2-04 | A checker shall bound what it reads: the reference checker reads the claims of one document up to 10,000 values (each object, array and value in them; a receipt's up to 100,000), with at most 1,024 entries in one list, 1,024 members in one object, 1,048,576 characters (UTF-16 code units) in all their texts and member names together, and 64 objects and lists one in another (Part 0 clause 9.1), a chain of at most five certificates, at most 8 revocation lists given and 10 fetched, a status list that inflates to at most 1 MiB, and an XML document of at most 32 MiB, 256 levels and 1,000,000 nodes, whose namespace names are absolute URIs of at most 2,048 characters and whose canonical form is at most 134,217,728 characters and at most 16 characters for each byte of the file; it refuses an XML with a DOCTYPE, and its answer lists at most 64 failures, then how many more there were. A checker that reads less says "not run" or fails; it shall never pass a step it did not finish. |
| OBT-CHK-5.2-05 | A checker shall not fetch a status list or a revocation list at an address that a credential of an unknown issuer names (a chain that reaches no authority of the OBT issuer list, or one whose entry does not name the seal's issuer, Part 3 OBT-RCP-10-06): that address is the word of whoever made the credential, a list read from it could not be trusted, and the read would tell that host who checks what. Its `revocation` and `status` steps shall be `not_run`; the verdict is `unknown_issuer`. [SEC] |

### 5.3 The Business Key check

A Business Key is checked by Part 1 clause 8.2. It gets one of the four verdicts of clause 5.1, by the same rules. Its
steps and their codes:

| Step | Part 1 clause 8.2 | Passed | Failed, and the check stops | Failed, and the check goes on | Not run |
| --- | --- | --- | --- | --- | --- |
| `parse` | 8-01, Part 1 OBT-KEY-6.1-01 | `ok` | `malformed`, `key_binding` (a key that carries a KB-JWT beside an Agent Permit, in a parts file, beside a standing deal step, in a copy of a note or as issued, where it carries none: 5.3-02) | - | - |
| `header` | 8-01 (Part 3 step 2) | `ok` | `bad_header` (as clause 5.2), `bad_certificate`, `bad_chain` | `unknown_issuer` | - |
| `signature` | 8-01 (Part 3 step 3), 8-07 | `ok` | `bad_signature`, `iss_not_bound` (`iss` or `iss_reg_id` not the certificate's; an `iss_reg_id` under a seal that names no organizationIdentifier) | - | - |
| `revocation` | 8-01 | `ok` | `seal_revoked` | - | `not_run` (an unknown issuer), `not_checked` (the verdict is then `do_not_rely`, 5.3-03) |
| `disclosures` | 8-01 (Part 3 step 5), Part 1 OBT-KEY-6.2-01, 6.2-02 | `ok` | `bad_disclosure` (as clause 5.2, with Part 1 OBT-KEY-6.2-01 in the place of Part 3 OBT-RCP-6.3-01; claims nested deeper than 64, Part 0 clause 9.1; also a disclosure of a member a key never hides, a selectively disclosable member or array element outside `business`, `facts` and `checked`, a member that may be hidden shown in clear in the signed payload, a digest count that is not Part 1's) | - | - |
| `claims` | 8-01, 8-07 | `ok` | `bad_claims` (the first reasons of the key rules; with no rules given too, a key outside its two levels, Part 1 OBT-KEY-5.1-06), `by_not_issuer` (a check's `by` is not the certificate's organization: the checker's own comparison with the seal, after the rules; the rules alone cannot see the seal) | - | `not_run` (no rules given, and the key is in its two levels) |
| `listed_facts` | 8-05, Part 1 OBT-KEY-10-01 | `ok` | - | `fact_not_listed` (a fact that the issuer's service on the signed list does not name: it is left out of the claims the check gives back and named in `factsNotListed`; the verdict does not move) | `not_run` (no facts given for the issuer: with `issuers.json` every fact counts) |
| `type` | 8-01 (Part 3 step 6) | `ok` | `bad_type` | - | `not_run` (no type metadata given) |
| `time` | 8-03, 8-07 | `ok` | `out_of_time` (`nbf`, `exp`, or `exp` after the end of the seal certificate) | - | - |
| `status` | 8-02 | `ok`, `as_of_last_list` (the issuer has stopped less than 7 days ago: Part 1 OBT-KEY-9-03) | `no_status`, `bad_status_list` (also a list that is not 1 bit per entry, or whose header holds a member other than `alg`, `typ` and `x5c`, and the lists of Part 3 OBT-RCP-9.6-03 and 9.6-06 that the receipt's row names) | `status_invalid`, `issuer_stopped` (the issuer stopped 7 days ago or more, or the key's `iat` is after the stop, or its seal certificate begins after the stop: Part 1 OBT-KEY-9-03), `issuer_withdrawn` (as the receipt's row: the key's seal certificate began before a withdrawal of the service that vouches for it, and its chain reaches that service, now after a new grant or through a stop, Part 1 OBT-KEY-8-02; while the service is withdrawn, the key is `unknown_issuer`) (the verdict is then `do_not_rely`) | `not_run` (no fetcher given, or an unknown issuer: its list is not fetched, 5.2-05), `unreachable`, `list_seal_revoked`, `list_seal_not_checked`, `list_expired` or `list_not_yet` (the verdict is then `do_not_rely`, 5.3-03) |
| `holder` | 8-04 | `ok` | `bad_key_binding` (the KB-JWT's header, Part 3 OBT-RCP-8.3-01; its signature by the `cnf` key, which holds exactly `kty`, `crv`, `x` and `y`; `aud`, `nonce` and `sd_hash` present; `sd_hash`, `iat`, `aud` or `nonce` wrong; an OpenID4VP presentation the checker gives no audience or nonce for), `no_key_binding` (no KB-JWT where one is required) | - | `not_run` (no KB-JWT: the key proves its facts, not who handed it; or a place where 8-04 is not read, 5.3-02), `not_compared` (signed and fresh, but the checker gave no audience or nonce to compare) |

When the chain reaches the OBT issuer list, every code of the last column, except those of `holder`, makes the verdict `do_not_rely` (5.1-04, 5.3-03).

| Id | Requirement |
| --- | --- |
| OBT-CHK-5.3-01 | A checker shall take a key's steps in the order of the table, and check the chain at the time of the check, revocation included: a key carries no time stamp (Part 1 OBT-KEY-8-01). |
| OBT-CHK-5.3-02 | A key's check is not complete when its `holder` step is not run or not compared: a key shown with no KB-JWT, or with one whose `aud` and `nonce` the checker did not compare (OBT-CHK-5.1-03, 5.1-04). The exception is a key in a place where Part 1 OBT-KEY-8-04 is not read, when the checker is told the place. The places are beside a deal step, beside an Agent Permit, in a parts file, beside a standing deal step, in a copy of a note (Part 4 OBT-PRS-5.1-12, version 1 draft), and as issued, in the issuer test (7.5-06). The reference checker's option `beside` names them: `step`, `permit`, `part`, `standing_step`, `copy` and `issued`. The `holder` step of such a key shall be `not_run`, and that step does not make the check not complete. In the last five places, a key that carries a KB-JWT shall be refused at `parse` with `key_binding` (Part 1 OBT-KEY-6.1-01). Beside a deal step, a KB-JWT shall be read for its form only, and 8-04 shall not be applied to it (Part 11 OBT-TRM-9-03). The place asks nothing of the audience or the nonce. A checker given both a place and an audience, a nonce or a required key binding shall refuse the request. With no place, the first sentence holds. |
| OBT-CHK-5.3-03 | A key whose chain reaches the OBT issuer list, and whose `status` step is `not_run`, `unreachable`, `list_seal_revoked`, `list_seal_not_checked`, `list_expired` or `list_not_yet`, or whose `revocation` step is `not_checked`, gets `do_not_rely`, never `valid`. A key is relied on for what an agent does now, so a status or a seal revocation the checker could not read is not shown as valid (Part 1 OBT-KEY-8-01, 8-02). Whoever holds a stolen seal key can sign both a key and its status list: the certification authority's revocation list is then the single control left. A receipt is held to the same rule by 5.1-04. |

### 5.4 A note and the document it corrects

| Id | Requirement |
| --- | --- |
| OBT-CHK-5.4-01 | A checker that holds the receipt of a credit or debit note and the receipt at an `address` that one of the note's `preceding` entries gives (Part 3 OBT-RCP-5.3-14) may check the two together: that entry's `number` and `issue_date` are the other receipt's `document.number` and `document.issue_date`, else `preceding_mismatch`; a note whose `preceding` holds no entry with that `address` is `preceding_absent`. The check of each receipt by itself does not move. |
| OBT-CHK-5.4-02 | A receipt whose status is `corrected` (Part 3 clause 9.2) is `do_not_rely` by itself: a relying party reads it with the note's receipt, as 5.4-01 says, before it relies on its amounts or its VAT. |

The vectors are in `packages/obt-checker/fixtures/preceding-vectors.json`. Each pair holds the claims of a note's
receipt and of the receipt of the document it corrects, with the code the check gives. The file's `throws` lists the
caller's own errors.

### 5.5 Reading the signed issuer list

The reference checker reads the signed OBT issuer list (Part 5 clause 5) with `readIssuerList`, and takes the trust
anchors, the pins and the facts of each service from it with `trustAnchorsAt`, and the standby key that the list names
and the issuers that have stopped for one kind, each with the time of the stop, the start of the granted run that ends
at it and the anchor of its last `granted` status, with `standbyAt` (the checker's option `standby`, for a check of that
kind: Part 5 OBT-REG-5-07). With the option `issuerList` (the list that `readIssuerList` answered), the checker takes
all of these itself, at one time: a trusted time stamp's time, or now, never a time that the receipt states (Part 5
OBT-REG-5-05). It reads the receipt's chain against the anchors of the time stamp's time (of now, with no time stamp),
the status list's chain against those of now (Part 3 OBT-RCP-9.3-03), the stops at now, and, with `withdrawnAt` and each
stop's withdrawals, whether the service that vouches for the receipt or the key was withdrawn after its seal certificate
began (Part 5 OBT-REG-6-04, Part 3 OBT-RCP-10-04, Part 1 OBT-KEY-8-02: `issuer_withdrawn`). It is the option to use. One
set of anchors given (`trustAnchors`) is read at every time, and shows no withdrawal: with those of now, a receipt of
an issuer that moved to another authority after its time stamp is "an unknown issuer", and after a withdrawal and a
new grant a receipt, a key or a status list whose seal certificate began before the withdrawal is relied on, with a
time stamp or with none; with those of a stamp's time, a withdrawal after it is not seen. A stop given (`standby`)
with no withdrawals shows none either. So one set of anchors does not conform (Part 5 OBT-REG-5-05, 6-04): the
reference checker keeps it for tests and for set-ups that hold no issuer list. The list's reader,
`readIssuerList`, answers one code:
`ok`, or the first refusal it finds, in the order of the table. Another reader may find another first code for a list
that breaks two rows; it refuses the same lists.

| Code | Part 5 row | The reader found |
| --- | --- | --- |
| `not_compact` | 4-05 | A text that is not a JWS in compact form. |
| `bad_base64url` | 4-05 | A part that is not base64url. |
| `bad_header` | 4-05 | A header that is not I-JSON, or not as 4-05 says (`alg`, `iat`, the certificate by `x5c` or `x5t#S256`, another key header, an unknown `crit`, a detached payload). |
| `wrong_signer` | 5-01 | A header that names another certificate than the operator's that the checker holds. |
| `signer_expired` | 5-01 | The operator's certificate is not valid at the time of reading: the reader does not verify with it. |
| `bad_signature` | 5-01 | A signature that does not verify with that certificate. Nothing of the payload is read before it does. |
| `not_json` | 4-01 | A payload that is not I-JSON. |
| `not_the_list` | 4-06 | A list of another `LoTEType`. |
| `bad_list` | 4-01 to 4-04, 8-02 | A list that is not in the form of the profile, or a pointer to the next list in another form. |
| `signer_not_operator` | 4-05 | A certificate whose country or organization is not the scheme's. |
| `rolled_back` | 5-03 | A `LoTESequenceNumber` lower than that of a list read before, or a `ListIssueDateTime` before that of the newest list read before (for a checker that keeps it). |
| `not_yet_issued` | 5-02 | A `ListIssueDateTime` more than 300 seconds after the time of reading. |
| `expired` | 5-02 | A `NextUpdate` that has passed. |

The vectors are in `packages/obt-checker/fixtures/issuer-list-vectors.json`: each signed list with the inputs of the read
(the operator's certificate the checker holds, the sequence read before, the date of the newest list read before, the
time, the address read from) and its code, made by a maker with keys of its own; the example operator and authorities
are never real.

## 6 Test vectors

Every I-JSON reader of OBT (RFC 7493 clause 2.1) reads a single table,
`packages/obt-checker/fixtures/i-json-vectors.json`. It holds JSON texts that JSON.parse reads. Each text comes with
what I-JSON does not take in it (a lone surrogate, a noncharacter), or with nothing when an I-JSON reader reads it.

### 6.1 The receipt's claims

`receipt-v0/vectors.json` holds the example receipt's claims, each valid variant and each broken copy. Its `format`
member is `obt-receipt-claim-vectors/v0`. It is made by `receipt-v0/make-vectors.mjs`, never by hand.

A broken copy names `refused_by`: the rule that refuses it (an OBT rule id), or `schema` when the JSON Schema of
Part 3 Annex A.1 refuses it. A copy with `schema` also names `rule`, the rule of the text it breaks.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.1-01 | A checker's claim rules conform when they accept every vector of `valid`, and refuse every vector of `invalid` with its `refused_by` among their reasons, or, for `schema`, with its `rule`. The order of the reasons is the checker's own. |
| OBT-CHK-6.1-02 | A new rule of Part 3 or of a country annex shall come with at least one broken copy that only it refuses, in the same change. |

### 6.2 Signed receipts

`packages/obt-checker/fixtures/vectors.json` has the format `obt-receipt-vectors/v0`. Each vector names a signed
receipt of that folder and the inputs a checker is given. It also gives what the check makes of it: `expect.verdict`,
`expect.complete` and `expect.steps` (the steps that did not pass, with the reference checker's codes).

In the inputs, a member left out takes `defaults`. A status list of `null` cannot be read, and a document of `null` is
not in hand. `crl_at_distribution_point` is the CRL that a checker that fetches gets at the certificates' distribution
points. By default it is the authority's current CRL. It is `false` when the checker fetches none, and `null` when the
checker fetches and the points cannot be reached.

Everything there is an EXAMPLE. The authorities, the issuer and the receipts are not real, and a test receipt is not a
receipt (Part 3 OBT-RCP-10-05).

The vectors hold, among others:

- a receipt changed after it was sealed;
- a seal signed by another issuer's seal;
- a self-signed seal;
- the root in `x5c`;
- a chain longer than its path length;
- an unknown critical extension;
- an expired seal, and a revoked seal, each with and without the stamp of its time (with the stamp, the status list
  the revoked seal signed is not used);
- an older CRL given while the authority's own names the revocation;
- a key compromise an older CRL names that a newer one no longer lists;
- a hold that a newer CRL released, one the newest still lists, and one a newer CRL turned into a key compromise;
- CRLs scoped by an issuing distribution point, of the seal's own CRL address and of another;
- a status list signed by:
  - a renewed seal of the same issuer;
  - one that binds one more origin;
  - one that binds none;
  - a seal of the same issuer bound to other origins only;
  - one that was revoked;
  - the seal's own key under a certificate from an authority on no list;
  - the seal's own key under a certificate naming another listed issuer;
- a status list past its `exp`, and a stopped issuer's last list past its `exp` whose seal has expired since;
- for a seal read after it expired:
  - a hold taken back before it sealed;
  - a hold that only CRLs from before the sealing list (not checked);
  - one held again with no CRL after the sealing (not checked);
  - one that a CRL issued after the sealing still lists (revoked);
  - only a CRL issued after the expiry (not checked);
  - one that keeps expired certificates' entries (not revoked);
- the rules of Part 3 OBT-RCP-10-07, one at a time:
  - a CRL dated after the check;
  - one scoped to CA certificates;
  - one signed by the authority's key under another name;
  - one signed by an authority that may not sign CRLs;
  - the revocation of an intermediate certificate by its root;
  - a hold of another date that replaces the first;
  - a hold turned into a revocation read after its CRLs ran out;
  - a CRL issued before the stamp and current at it (it shows no absence);
  - the same given while the authority cannot be reached;
  - a hold whose last listing is no longer current (not checked);
  - an expiredCertsOnCRL time later than the expiry;
- an expired seal with no time stamp (not checked, never not valid);
- a revocation for another reason than a key compromise with an earlier invalidity date (the CRL's time counts);
- a header whose `typ` or `alg` is not the receipt's, and an `iss` the certificate does not name;
- a key compromise from before the stamp;
- each kind of bad time stamp, a stamp from an authority on no list, and one with more certificates than a checker
  reads;
- a receipt that carries a key binding JWT;
- each status value (cancelled, suspended, withdrawn, replaced, and a reserved one);
- a status list of another issuer or with no `exp`;
- CRLs that are expired, signed by another key or carry a critical extension the checker does not apply;
- an issuer list without the authority, one that pins another issuer, and one that holds the authority twice, the
  second entry pinning this issuer;
- another document in hand.

The vectors of the two levels and the hidden members (Part 3 OBT-RCP-5.1-10, 6.3-01) hold:

- a receipt in the form from before the naming rule (every member at the top level, no `obt`);
- an own member at the top level;
- a registered name in `obt`;
- a digest in `obt` itself, at the top level, in an object below a party, in a member named like a party outside `obt`
  or in an `obt` inside `obt`;
- one sealed receipt with two disclosures of one amount, each one shown;
- a disclosure whose member name is no text;
- a party that hides another member than its tax number;
- a decision hidden as an element of its list;
- a check's provenance hidden (valid, shown or kept back) and a check's result hidden;
- a party's tax number in the payload in clear;
- an `exp` after the end of the calendar.

Each rule of the chain and of Part 3 OBT-RCP-10-04 and 10-07 has a vector that fails when that rule alone is taken out
of the reference checker.

- The chain:
  - a link of `x5c` that the next certificate did not sign (another key put in);
  - a link signed by the right key that names another issuer;
  - a last certificate that names another authority than the one whose key signed it;
  - a CA certificate as the seal;
  - a seal whose key usage forbids signing;
  - a seal not yet valid;
  - an authority whose own certificate has expired, and one whose certificate is no CA;
  - a CA below an intermediate whose path length is 0;
  - a seal that names no organizationIdentifier, under an entry that pins issuers.
- The time: a trusted stamp from after the seal expired, and an expired seal under an authority on no list with no
  stamp.
- Who may show that a certificate was not revoked:
  - a checker that fetches, while the authority cannot be reached, given a CRL issued after the stamp (not checked);
  - a checker that fetches none, given that CRL (not revoked) or one issued before the stamp and current now (not
    checked);
  - a CRL fetched after the stamp and past its next update (not revoked).
- With no time stamp:
  - a revocation after the receipt's `iat`, a retirement after it, and a hold placed after it, are not checked;
  - a stamp from an authority on no list counts as no stamp;
  - a key compromise whose invalidity date is before `iat` is not valid.
- With a stamp, a revocation between `iat` and the stamp is not valid.
- Others:
  - an issuing distribution point of a scope the checker does not apply;
  - a critical extension that is no issuing distribution point;
  - a key compromise whose invalidity date is later than its revocation (the revocation's time counts);
  - a hold placed after the stamp;
  - removeFromCRL in a full CRL (no revocation, and it takes no hold back);
  - an expired seal's hold last listed after the expiry (it stands);
  - an intermediate's CA compromise, by its invalidity date;
  - a root's CRL scoped to end-entity certificates, which never counts for an intermediate;
  - an expired seal that names its CRL address, whose CRL current now was issued before the stamp (not checked: a CRL
    current now speaks only for a certificate still valid);
  - a seal under a revoked intermediate when the seal's own revocation cannot be settled (not valid: every certificate
    of the chain is read, and a revocation of any one wins);
  - with no time stamp, a seal revoked after the receipt's `iat` under an intermediate revoked before it (not valid:
    the earliest revocation of the chain is the one compared with `iat`).

Three rules have no vector:

- A revocation exactly at the receipt's `iat`, with no time stamp, makes the receipt not valid (OBT-RCP-10-07: "at or
  before"). No CRL of the fixtures revokes at that second.
- A CRL past its next update still counts, and the answer then says that a revocation published since is not seen
  (OBT-RCP-10-07). That is the step's detail, which a vector does not compare, so the package's test
  `test/checker.test.ts` holds it.
- The chain is probed at the receipt's `iat` only when `iat` is no later than the current time (10-04). No input can
  show it, since a certificate that has expired by now has also expired by any later time.

Each code of clause 5's table is reached by a vector of this clause or of clause 6.6. The codes no vector reaches:
`no_status` (the claim rules refuse a receipt or a key with no status first), `einvoice_mismatch` and
`xml_unreadable` (the binding of an EN 16931 XML document, tested on the fixtures and expected values of the folder
`fixtures/xml`), `gobl_rules_off` and `gobl_unconfirmed` (the binding of a GOBL envelope, tested on the folder
`fixtures/gobl`). The package's test `test/codeCoverage.test.ts` fails when a code of the table has no vector and is not
named here.

The reference checker reads one time stamp. It reads that stamp's chain at the current time too (Part 3
OBT-RCP-10-04): a chain that has ended since is `stamp_expired`. It reads that chain's CRLs at the current time
(OBT-RCP-7-11): `stamp_revoked`, `stamp_not_checked`. It reads at most 8 CRLs in hand, for the seal and the stamp
together. A holder that passes more may lose the authority's CRL, and the stamp then reads `stamp_not_checked`, never
a wrong `ok`. It does not read a receipt's archive time stamps (OBT-RCP-7-10) yet, and no vector covers them. A
checker that reads them goes beyond the reference checker.

Each of the reference checker's readers of a status list (a receipt's, a key's, a permit's, a standing step's) refuses
a list with no `ttl` (Part 3 OBT-RCP-9.3-01). Each reader also refuses a list with an `exp` not after its `iat`, a life of more
than two hours, or a `ttl` above its life (OBT-RCP-9.3-02). Each reads no answer from an expired list (`list_expired`).
The vectors cover each rule.

The reference checker holds neither a LexPin register nor the texts of the law. So it does not resolve a `ref`, and
does not make Part 10 OBT-REF-7-07 (whether its edition was in force at the tax point). It never reports that rule as
passed.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.2-01 | A checker conforms when it gives each vector's `expect.verdict` and `expect.complete`. `expect.steps` is exact for the reference checker and informative for another. |
| OBT-CHK-6.2-02 | A new code of clause 5.2 that a signed input can reach shall come with a vector in the same change. |

### 6.3 The e-invoice binding

`packages/obt-checker/fixtures/xml/` holds e-invoices that each hit a hard case of the canonical form (an envelope, an
undone default namespace, a prefix bound again below, CDATA, references, tabs and line feeds in an attribute, a
processing instruction, ISO-8859-1). It also holds four that a checker refuses (a DOCTYPE, an encoding it does not
read, an undeclared prefix, no invoice).

`expected.json` gives, for each readable file and for each of CIUS-PT's own samples, the SHA-256 of its business
document in Exclusive XML Canonicalization. It gives the hash as two other implementations write it (libxml2 and
xml-crypto), never as the reference checker does.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.3-01 | A checker that binds e-invoices conforms when it writes each file's hash of `expected.json`, writes the same hash for an invoice alone and inside its envelope, and refuses each `refused-` file. |

### 6.4 The legal reference

A checker that reads the optional `ref` of a `law` entry conforms to LexPin's own vectors [i.3]: each valid string to
its parts, each refused string to its error, each printed label to its label.

### 6.5 The Business Key's claims

`business-key-v0/vectors.json` holds the example key's claims, each valid variant and each broken copy. Its format is
`obt-key-claim-vectors/v0`. It is made by `business-key-v0/make-vectors.mjs` from `cases.mjs`, never by hand.

The vectors are read as clause 6.1 reads the receipt's. A copy's `refused_by` is the rule of Part 1, or of a country
annex (Part 7), that refuses it, or `schema` when the JSON Schema of Part 1 Annex A.1 refuses it. A copy with `schema`
also names `rule`, the rule of the text it breaks.

Each broken copy breaks one rule only: no other rule of the key check fails on it (a copy the schema refuses may fail
its own `rule` in the check too). Where a copy breaks a member's own row of Part 1 clause 5 and a general rule, `rule`
names the row. A copy the schema refuses is refused at one member (the same member of every `checked` entry counts as
one).

`issued_valid` and `issued_invalid` are the vectors of the issuer's own check of its full claims (Part 1 Annex A.1).
The example and each copy of `issued_valid` pass that check (a company of a State with no annex for keys, with no tax
identifier: Part 1 OBT-KEY-4-10). Each copy of `issued_invalid` is valid as shown but refused as issued, by its
`refused_by`. `cases-expected.json` gives each copy's first failure in the rules package's check.

The key's seal, chain, status and key binding are steps of Part 1 clause 8.2, not vectors here.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.5-01 | A checker's key rules conform when they accept every vector of `valid` and refuse every vector of `invalid` as OBT-CHK-6.1-01 says. An issuer's check of its own claims conforms when it also accepts `issued_valid` and refuses every vector of `issued_invalid` for its `refused_by`. |
| OBT-CHK-6.5-02 | A new rule of Part 1 that the claims can show shall come with at least one broken copy that only it refuses, in the same change. A rule only the issuer can keep (a fact stated only when it holds, 4-03) or only the signed key can show (clause 8.2) has none. |

### 6.6 Signed Business Keys

`packages/obt-checker/fixtures/key-vectors.json` (format `obt-key-vectors/v0`) is read as clause 6.2 reads the signed
receipts. A vector may also give the checker's `audience` and `nonce` (`null`: none given) and
`require_holder_binding` (an OpenID4VP presentation), or `beside`: the place of a key shown with no presentation
(5.3-02).

`key_digests` gives each key's name (Part 1 OBT-KEY-6.4-01). The name is the same for the key as issued, as shown and
as shown with a member hidden.

The keys are made under the same EXAMPLE authority as the signed receipts, for an example business. They are made by
the authority's example issuer, and for the chain cases by other example seals of the authority. None of them is real.

The vectors hold, among others:

- a key as issued and as shown, and shown with its name hidden;
- a KB-JWT for another checker, with another nonce, too old, from the future, of another `typ`, signed by another key,
  over more than was shown, with a critical extension, with no `aud` or with no `nonce`;
- no KB-JWT where one is required, and a presentation the checker gives no audience or nonce for;
- a key changed after it was sealed;
- a member name twice;
- a header `iat` that is not the claims';
- a certificate that cannot be read;
- a member that may be hidden shown in clear, a member hidden that never is, a disclosable member at the top, a digest
  twice, a digest count that is not Part 1's, a disclosure no digest names;
- a member named `__proto__`;
- checks made by another organization than the seal's, with and without `iss_reg_id`;
- an `iss_reg_id` that is not the seal's, or under a seal that names no organizationIdentifier;
- a `crit` header;
- the receipt type's metadata;
- a key that ends after its seal certificate;
- a self-signed seal, an expired seal, a revoked seal;
- no CRL that covers the time, and an older CRL given while the authority's own names the revocation;
- a seal whose revocation cannot be read while its list signer's can (OBT-CHK-5.3-03);
- a key made invalid on its list;
- a list of 4 bits per entry, and a list of another issuer;
- a list signed by a renewed seal, by one that binds one more origin, by a seal of the same issuer bound to other
  origins only and by one that was revoked;
- an expired list, the issuer's receipt list, and a list that cannot be read;
- an issuer list without the authority, and one that pins another issuer;
- a key checked before its `nbf` and after its `exp`;
- a key in each of the four places of 5.3-02, with no KB-JWT, with one where it carries none, and with its own and
  another key's KB-JWT beside a deal step;
- in a place, each with the answer it has in a presentation (the place forgives the key binding only):
  - a key its issuer made invalid;
  - a key changed after it was signed;
  - a list that cannot be read;
  - a seal whose revocation cannot be read.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.6-01 | A checker of Business Keys conforms when it gives each vector's `expect.verdict` and `expect.complete`. `expect.steps` is exact for the reference checker and informative for another. |
| OBT-CHK-6.6-02 | A new code of clause 5.3 that a signed key can reach shall come with a vector in the same change. |

### 6.7 Approval records

`packages/obt-checker/fixtures/approval-vectors.json` (format `obt-approval-vectors/v0`) holds approval records of
Part 2 clause 12. They are made with a software passkey whose private key was thrown away.

Each vector names:

- the record;
- the deal step or part note asked about (Part 2 OBT-PMT-12-01);
- the approver's public key;
- the origin of the business's software, and its relying party id, when it is not the origin's host;
- the code the check gives: `ok`, or why the record fails.

The codes are:

- `bad_record`: a member missing or not base64url, no origin, authenticator data shorter than 37 bytes, a public key
  that is not EC P-256;
- `bad_step`: what is asked about is neither a compact step with an integer `iat` nor a part note (a compact JWS whose
  header holds exactly `alg` `ES256` and `typ` `obt-part+jwt`, Part 2 OBT-PMT-12-07);
- `bad_approval`, `step_not_approved`, `approved_before_step`, `shown_mismatch`, `bad_client_data`, `wrong_challenge`,
  `wrong_origin`, `cross_origin`, `wrong_rp`, `not_verified` and `bad_signature`.

`bad_record` and `bad_step` are the caller's input, and the package's test (`test/approval.test.ts`) reaches them. A
vector reaches every other code.

The vectors hold, among others:

- an approval of three steps, asked about its first entry and another;
- an approval made in the second the step was signed, and one before;
- `crossOrigin` absent, `false` and `true`;
- a relying party id the business gives, honoured, and one the passkey did not sign for;
- user present but not verified, and verified but not present;
- client data that names `origin` twice;
- a signature as R then S instead of DER, as WebAuthn gives it;
- an approval of a part note, and one of a step and a part note, each asked about both;
- a part note under the digest a step would have, and a step under the digest of a part note;
- a header with the `typ` of a part note and a member more, or another `alg`;
- a payload behind a byte order mark.

The check does not read four things.

- A lone surrogate in the client data (I-JSON, RFC 7493 clause 2.1): the members the check reads are compared exactly
  with ASCII values, so one there fails that comparison. A lone surrogate in a member the check does not read changes
  no answer. (A member name twice is refused: two readers could take two values from it.)
- The backup flags BE and BS: they say whether the passkey may be copied to another device, not whether the person
  approved, and the record keeps no registration to compare them with.
- `topOrigin`: WebAuthn sets it only in another origin's frame, which the check refuses (`cross_origin`).
- Bytes after the 37 of the authenticator data, with neither of the flags AT and ED set: they are taken, and nothing
  the check reads is in them.

Four rules of the approval check have no vector:

- a `time` after the year 9999 (Part 2 OBT-PMT-12-01: `bad_approval`);
- a DER signature whose outer length is one too large (`bad_signature`);
- the default RP ID of an origin with a port (the host name, with no port: Part 2 OBT-PMT-12-07);
- a step whose `iat` is not an integer (`bad_step`, which the package's test reaches).

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.7-01 | A checker of approval records conforms when it holds the step, or the part note, approved for exactly the vectors whose code is `ok`. The codes are the reference checker's and informative for another. |

### 6.8 Deal steps

`packages/obt-checker/fixtures/step-vectors.json` holds deal steps of Part 11, with the inputs of a check and the code
it gives (Part 11 clause 9, its codes by row in 9-12). The steps of Part 11 Annex A are signed with test keys whose
private keys were thrown away. A valid variant or a broken copy changes one thing of a valid step and is signed again,
so that one row of clause 9 refuses it.

The inputs are those of the reference checker's `checkStep`:

- the time the receiver got the step;
- the key that signed it (a Business Key's key digest, `cnf` key and `exp`, or a permit's digest, `cnf` key, `sub_id`,
  `acts` and `adm_exp`);
- the receiver's own key digests;
- the step it answers;
- the facts of the receiver's own record that rows 9-06, 9-07 and 9-10 read:
  - for a session, the step that holds the agreed terms, the agreement's time and the last statement;
  - for a delivery, the keys the receiver matched as one business (Part 11 OBT-TRM-8.7-06);
  - for a `deliver` over the receiver's own order, the standing step that order answers (Part 11 OBT-TRM-9-07);
- the terms document, when the checker holds it.

A result says whether the checker made every row that applies, and names the rows it did not make (Part 11
OBT-TRM-9-12).

Seven rules no vector can show, since an earlier rule or the platform refuses first:

- a signature that is not 64 bytes (WebCrypto refuses it);
- a sealed step over a step that is no request (the sealed call refuses it);
- an opening after the round's end (`answered_expired` first);
- a lone surrogate in a terms document (a strict UTF-8 decoder gives none);
- a date that is no whole number, a `terms_uri` over 2048 bytes and a label with a space at an end (the schema refuses
  each).

Nine words of the schema are stated twice, so no vector shows one alone:

- `uniqueItems` of `settles` (the order rule of 5.3-31 refuses a word twice);
- `uniqueItems` of `parts` (the order of their bytes, 5.1-07, refuses a digest twice);
- the `maxLength` of `pay_to` (its pattern holds it to 170 characters);
- the lower case of an `eip155` address in `pay_to` (the `not` pattern refuses an upper-case hexadecimal digit too);
- a statement's required `unit`, `unit_price` and `currency` (`quantity` asks `unit_price`, `unit_price` asks `unit`,
  and the price rule asks `currency`);
- `cap: false` in a `deliver` (`cap` asks `payer`, which a `deliver` does not carry);
- a session order's required `cap` (`payer` asks `cap`).

A key digest in the vectors stands for a Business Key. No Business Key or permit is made, and their own checks are
Parts 1 and 2. The vectors hold at least one step for each code, and a third party's check (no own key; a record of
the receiver, or none) beside the receiver's.

The same file holds the vectors of the cleaner of the clean text form `obt-text-1` (Part 11 Annex C). Each holds the
bytes in, and the clean bytes or a refusal, and is named by the step of OBT-TRM-C-01 it is for.

`packages/obt-checker/fixtures/part-vectors.json` holds the vectors of the check of the parts of a delivery (Part 11
OBT-TRM-9-13, a working minimum as clause 8.8.2 is). Each holds:

- a `deliver`;
- the parts file the checker holds (or none);
- the inputs of the check (`options`): the moment, the receiver's record of the seller's keys, the identifiers each
  key of the seller showed, and `kept`, the codes the receiver kept with their moments (Part 11 OBT-TRM-8.8-09);
- what the check of each key presentation answers (`key_checks`);
- the code of each entry of the deliver's `parts`, in their order.

A part whose kept code is not `part_not_held` keeps that code, and the vector says that it was not decided again.

The key presentations are stand-ins with no chain. The part check does not check a key itself: it takes the answer of
the key check of Part 1 clause 8.2 at the moment, and a vector states that answer. The vectors hold at least one part
for each code.

No vector tests:

- who made the answer of the step check that the part check is given;
- that a key's answer was made at the moment (only a `valid` answer is held to the key's `nbf` and `exp`);
- or that `kept` is the receiver's true record.

These are the host's.

`packages/obt-checker/fixtures/part-real-key.json` holds one part note signed with the holder key of the example
Business Key, with that key's presentation. It is the single part whose key the key check of Part 1 answers `valid`.

Version 1 (draft): `step-vectors.json` also holds steps of version 1, whose header's `typ` is `obt-step-1+jwt` (its
member `versions` says so):

- the steps of Part 11 Annex A as version 1 steps;
- the vectors of the rules that version 1 adds;
- under a name that starts with `version 0:`, the step of the vector before it as a version 0 step, with the answer of
  version 0.

Their inputs may hold the three facts of the record that version 1 reads (`dealDeclined`, `otherSealed`,
`answeredSignerValid`). Every vector takes the one difference between two clocks of Part 11 OBT-TRM-9-06, 300
seconds. The answer to a step that passes also names its version (`version`: 0 or 1).

Each code of Part 11 9-12 has its word, `again` or `final`. For each code whose word is `again`, the vectors hold a
step that is refused and passes with more knowledge or a later clock.

The vectors of Present (Part 4) are in `packages/obt-checker/fixtures/`, each expectation written by hand. Their
Business Keys and Agent Permits are stand-ins: a vector gives the result of the key check and of the permit check. The
seam on real keys is in `test/present.test.ts`, with the key fixtures and the real key check.

- `present-vectors.json`: calls over HTTP, MCP and A2A (Part 4 clauses 3 and 4). Each comes with the inputs of the
  receiver's check and the answer. The inputs are the receiver's id, its clock, the nonces it holds, and the result of
  its key check and of its permit check. In some, the result of the key check has its `complete` and its steps in the
  form of 6.9-01. Some also hold the receiver's ask (`needs`, Part 4 4.4, version 1 draft). The answer is the code of
  6-02 (for `member_not_shown`, with the members `missing`), or `ok` with the call's digest. The file also holds rows
  of the receiver's id, of a deal's id, of what a caller signs (`kb_claims`) and of a nonce store. Beside these
  vectors are two real calls, each `ok` through the whole check of the key, the permit and the call.
  `call-real-key.json` holds the example Business Key with its KB-JWT over the call base. `call-real-permit.json`
  holds an agent's call: the key with no KB-JWT, a permit its holder key signed, and the agent's KB-JWT with
  `obt.call`.
- `receive-vectors.json`: calls that carry deal steps. Each comes with the receiver's own parts (its record of each
  step, the got notes it gives, its nonces, in some its ask) and the result. The result is the got notes, the
  problems, a refused call, and the answer of each binding (HTTP, MCP, A2A), with the ask in each where the receiver
  gave one. Each answer is given from a receiver with no door file and from one at a door (version 1, draft).

Version 1 (draft): The other files of version 1 are in `packages/obt-checker/fixtures/`. Each expectation in them is
written by hand.

- `got-vectors.json`: got notes (Part 11 clause 7.1). Each vector holds a note, the inputs of its check and what the
  check gives. The inputs (`options`) are the step the note is for, the key or the permit that signed it, and `sentAt`
  and `answeredAt` or neither. What the check gives is `code`, and the rows not made (`notChecked`).
- `refused-vectors.json`: refusal notes (Part 11 clause 7.2), as `got-vectors.json` holds got notes. A note that
  passes also names the code it states and that code's word.
- `cancel-vectors.json`: cancel notes (Part 2, version 1, draft), a business's signed word that one of its Agent
  Permits is cancelled. Each vector holds a note, the inputs of its check (`options`: the time and the Business Key
  that signed it) and the answer. Its `got_vectors` hold the receiver's got notes for a cancel note.
- `payment-vectors.json`: payment notes (Part 11 clause 7.3, version 1, draft). Each vector holds a note, the inputs
  of its check (the key or the permit that signed it, and the agreements of the record) and the code it gives. Its
  `throws` lists the checker's own errors.
- `deal-vectors.json`: whole version 1 deals as one business's record (Part 11 clause 8). Each vector holds the
  business's own keys and the entries of its record in their order (each step with its time and the facts that no step
  holds). It also holds what the record gives at the end: the side, the agreement, whether the deal ended, the open
  steps, the deliveries, the confirms, the session, and the steps the business may send.
- `invoice-vectors.json`: an invoice's receipt held against the agreement of a deal, before a bank transfer (Part 11
  OBT-TRM-8.3-09). Each vector holds the inputs (`options`) and the code. The inputs are the receipt's claims, the
  seller's Business Key and its digest, the deal's seller, the agreement, the agreed terms, the step digest the
  invoice names, and `sameBusiness` (the groups of key digests that the buyer's record names as one business,
  OBT-TRM-8.7-06).
- `pay-to-vectors.json`: whole deals as the buyer's record, before a token payment (Part 11 OBT-TRM-8.3-09). Each
  vector holds the record and what the check gives: the code, the agreement, the `token` entries the buyer's software
  may pay with the step of the holder key that carries each, and the entries it may not pay (`notByHolder`).
- `deal-file-vectors.json`: deal files (Part 11 Annex J), with the keys (`signers`) and permits (`permits`) the reader
  holds, and the groups of keys the reader matched as one business (`reader`: `sameBusiness`) when it states any. Each
  vector holds what the reader gives: whether it holds nothing against the file, its problems, the code of each step
  and whose word the time of its receiver is, and whose word the agreement rests on. A vector may also hold:
  - what the reader holds already (`holds`, or `holdsNone`);
  - whether its look-up answers later (`later`);
  - what the reader's own key and permit checks answer (`checks`: by digest, or by the exact text);
  - the checks the reader must ask, in their order (`expect.asked`).
- `door-vectors.json`: door files (Part 4 clause 5.4). Each vector holds:
  - a file (its compact form, or a long text given as a head and a count of letters after it);
  - the inputs of the check (`options`: the Business Key the reader holds, the URL it fetched the file from, and its
    clock);
  - the code with its row, and the rows not made;
  - what `peekDoor` gives for the same text.
- `collect-vectors.json`: the collection of steps (Part 4 5.1-08, 5.1-09). It holds:
  - `GET` calls at a door, each with the door's record and its whole answer;
  - `POST` calls at a door that carry got notes and step problems;
  - answers that a collector reads, each with what it takes, the got notes it signs and the steps it refuses.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.8-01 | A checker of deal steps conforms when it relies on exactly the steps whose code is `ok` and whose check is complete, or, for a row it did not make (Part 11 9-12), on the receiver's record of that row (Part 11 9-03); a receiver gives `no_record` where its own record lacks a fact. The parts of a `deliver` it relies on shall be exactly those whose code is `ok`, a kept `ok` included (Part 11 9-13). The codes are the reference checker's and informative for another. |
| OBT-CHK-6.8-02 | A cleaner of `obt-text-1` conforms when it gives each cleaner vector's bytes, or refuses where the vector refuses. |
| OBT-CHK-6.8-03 | A new row of Part 11 clause 9, or a new code of the reference checker, shall come with a vector in the same change. |
| OBT-CHK-6.8-04 | Version 1 (draft): A checker of deal steps of version 1 conforms when it meets 6.8-01 over every vector of `step-vectors.json`, gives each step that passes the version its `typ` names (`version`), and gives each `version 0:` vector the answer of version 0. A checker of version 0 only meets 6.8-01 over the vectors whose step's `typ` is `obt-step+jwt`, and shall rely on no step whose `typ` is `obt-step-1+jwt`. A checker that gives the word of a code shall give the word of Part 11 9-12. |
| OBT-CHK-6.8-05 | Version 1 (draft): A checker of got notes conforms when it relies on exactly the notes whose code is `ok`, and names `at` as a row not made exactly where the vector does. |
| OBT-CHK-6.8-06 | Version 1 (draft): A record of version 1 deals conforms when, for each deal vector, it gives the state the vector gives: the agreement, the end, the open steps, the deliveries, the confirms, the session and the steps the business may send. |
| OBT-CHK-6.8-07 | Version 1 (draft): The buyer's software conforms to the checks before a payment when it sends a bank transfer for exactly the invoice vectors whose code is `ok`, and pays exactly the `token` entries that a pay-to vector lists, and none of its `notByHolder`. |
| OBT-CHK-6.8-08 | Version 1 (draft): A reader of deal files conforms when, for each deal file vector, it holds nothing against the file exactly where the vector does, gives the vector's problem codes, the code of each step and whose word the time of its receiver is, and gives whose word the agreement rests on. |
| OBT-CHK-6.8-09 | Version 1 (draft): A reader of door files (Part 4 clause 5.4) conforms when it uses exactly the files whose code is `ok`, and names the rows not made (`served_at`, `time`) exactly where the vector does. A reader that reads `from` and `key` before it holds a key shall give `peek` as the vector does. |
| OBT-CHK-6.8-10 | Version 1 (draft): The codes of the got note, the record, the two checks before a payment, the deal file and the door file are the reference code's, and informative for another checker, as 6.8-01 says for a step. A new rule of version 1, or a new code, shall come with a vector in the same change (6.8-03). The same holds for the codes of the collection (Part 4 5.1-08, 5.1-09). |
| OBT-CHK-6.8-11 | A receiver of calls (Part 4) conforms when, for each vector of `present-vectors.json`, it relies on exactly the calls whose code is `ok`, names the vector's code (Part 4 6-02) for a call it refuses, and takes a nonce once, when the call passes the signature and the audience of (3) and its Business Key chains to the issuer list, before the rest of the key check and any network read, also for a call it then refuses (Part 4 6-03), and asks its key check and its permit check only for a call that passes (3) (Part 4 6-01). |
| OBT-CHK-6.8-12 | A caller (Part 4) conforms when it signs, for each `kb_claims` row, the payload that the row gives. |
| OBT-CHK-6.8-13 | A receiver of deal steps (Part 4 clause 6) conforms when, for each vector of `receive-vectors.json`, it gives a got note for exactly the steps the vector takes, a problem (step digest, code, word) for each step the vector refuses, and the vector's status, fields and content in each binding. Version 1 (draft): at a door, the answer the vector gives at a door. |
| OBT-CHK-6.8-14 | Version 1 (draft): A door that gives steps (Part 4 5.1-08) conforms when, for each `GET` vector of `collect-vectors.json`, it gives exactly the vector's steps, in its order, with `more` and `permits` where the vector has them, and the same answer to a caller that is no party and for a deal it does not hold. |
| OBT-CHK-6.8-15 | Version 1 (draft): A collector (Part 4 5.1-09) conforms when, for each collector vector of `collect-vectors.json`, it takes exactly the steps the vector takes, signs a got note for each, and names each step it refuses with the vector's code in its next call. |

### 6.9 Agent Permits

`packages/obt-checker/fixtures/permit-vectors.json` holds Agent Permits that a business signed with its holder key
(Part 2 clause 7.2). Each comes with the inputs of a check, the verdict, and the code of every step that does not
answer `ok` (Part 2 clause 8.3). A valid variant or a broken copy changes one thing of a valid permit and is signed
again, so that one step refuses it.

The inputs are those of the reference checker's `checkPermit`:

- the time of the check;
- the result of the check of the Business Key that `sub_id` names (its verdict, its key digest, its `cnf` key and its
  `business` members, and in some vectors its `complete` and its steps). No Business Key is made, and its own check
  is Part 1's;
- the bytes of the type metadata;
- the status list each address serves;
- the act asked for;
- the receiver's audience and nonce.

A vector also says when the checker requires a key binding, holds no claim rules, cannot fetch a status list, or
fetches none. The keys are test keys whose private keys were thrown away.

A permit an issuer issued reads "unknown issuer". Version 0's issuer list names no issuer for permits (Part 2
OBT-PMT-10-01), so the check reads the permit's header (Part 2 OBT-PMT-6.1-02) and no certificate.

Whether or not claim rules are given, the check itself holds `nbf`, `exp`, `adm_nbf` and `adm_exp` to whole numbers
from 0 to 253402300799 (the year 9999 at most), and the agent's key to a point of the curve.

The check finds a disclosure's digest under any member name and at any depth up to 64 objects and arrays (Part 0
clause 9.1). Two vectors hide one each, one under a member named `subAttrs[0].attrs` and one 10000 lists deep. Each is
refused, the second by the depth. Part 0 clause 9.1 has every checker refuse a payload nested deeper than 64 at that
same depth (not at the depth its program can read, RFC 8259 clause 9). The vectors hold at least one permit for each code.

The steps of the check, in their order, and the codes each gives when it does not pass:

| Step | Codes | Part 2 |
| --- | --- | --- |
| `parse` | `malformed` | 6.1-01 |
| `header` | `bad_header`, `unknown_issuer` | 6.1-02, 6.1-03, 10-01 |
| `anchor` | `no_key`, `wrong_key`, `key_not_valid`, `key_not_complete` | 8.3-05, 10-02 |
| `signature` | `bad_signature` | 8.3-01, 7-05 |
| `disclosures` | `bad_disclosure` | 6.2-01, 6.2-02 |
| `claims` | `bad_claims`, `not_run` | Annex A.1, clause 5, 7-03 |
| `business` | `business_mismatch`, `agent_key_is_holder_key` | 5.4-03, 5.4-04, 5.2-06 |
| `type` | `bad_type`, `not_run` | 6.3 |
| `time` | `out_of_time`, `outside_permit_dates` | 8.3-03 |
| `status` | `no_status`, `bad_status_list`, `status_invalid`, `list_expired`, `list_not_yet`, `cancelled_after`, `permit_cancelled`, `unreachable`, `not_run` | 8.3-02, 8.4-01, clause 9, 9.1 |
| `act` | `act_not_permitted`, `not_run` | 8.3-04 |
| `holder` | `bad_key_binding`, `no_key_binding`, `not_compared`, `not_run` | 8.3-06, 6.1-01 |

The verdict is `valid` only when the claim rules, the type metadata and the status were all checked, the status is 0,
and every step that ran passed.

A permit is `do_not_rely` when:

- the checker does not hold its Business Key, or holds another one, or holds one that is not `valid` (`no_key`,
  `wrong_key`, `key_not_valid`);
- the checker holds one whose check says it is not complete for a step other than the key binding (`key_not_complete`,
  Part 2 OBT-PMT-8.3-05; a result that says `complete` false and shows no steps is that too);
- its claims or type were not checked (no claim rules, no type metadata);
- its status list was not read (`not_run`, `unreachable`, `list_expired`, `list_not_yet`, and `cancelled_after`: a
  list issued after the time of the check that shows 1, Part 2 OBT-PMT-8.4-01);
- or its status is not 0.

The anchor is read before the signature. A permit on a key whose check is not complete reads `key_not_complete` even
when its signature is also wrong, so a checker makes its key check whole first.

Any other refusal is `not_valid` (a permit an issuer issued reads `unknown_issuer`, as above). Among them is a status
list that does not verify or is not well formed (`bad_status_list`).

The answer also gives the KB-JWT's claims, when the holder step ran and did not refuse it. A receiver reads the call's
digest there, and its nonce (Part 4). The check reads neither. The receiver reads the digest with the reference code's
single reader, `callNamedBy`, which holds the KB-JWT to Part 4 4.1-03 (by hand, a KB-JWT with more in `obt` would read
as a call's).

Four rules of the permit check no vector can tell apart:

- the two keys compared as bytes (each coordinate has one spelling, so equal bytes are equal texts);
- a KB-JWT of another algorithm (the Business Key vectors show it, through the single reader both checks share);
- a `cnf` with more members (the claims step refuses it first);
- a signature that is not 64 bytes (WebCrypto refuses it).

Five words of the permit's schema are also read by the check itself: the members of a key, its curve, the spelling of
a coordinate, a date as a whole number and the form of `sub_id`. So no vector tells the schema's refusal from the
check's. Each of these five refusals by the check itself has its own vector, run with no claim rules.

The schema's bound of a date at the year 9999 has its vector: a permit checked on the last day of the year 9999 whose
`exp` is in the year 10000.

The times of a permit's status list have their vectors (Part 2 OBT-PMT-9-03). Each of these is refused:

- an `iat` or an `exp` with a fraction;
- an `iat` in a text, before 1970 or in the year 10000;
- an `exp` in the year 10000, and an `exp` equal to its `iat`;
- a list with no `iat`;
- a `ttl` that is missing, 0, below 0, a fraction or a text.

At the edges, each of these is read: an `iat` of 0, an `exp` at the last second of the year 9999 and a `ttl` of one
second.

The order in which the list is read has its vectors too:

- an expired list that does not verify, one that lived more than two hours, one with no `iat`, one that ends before it
  starts, and one with no `ttl`, each refused, since those rules come before the expiry;
- four expired lists whose list itself is not well formed, each read as `list_expired`, since the list is read last.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.9-01 | A checker of Agent Permits conforms when it gives each permit vector's verdict. The codes are the reference checker's and informative for another. The result of a key check that a vector gives (its `complete` and its steps) is in the reference checker's form, with the step ids of clause 5.3. Another checker shall map its own key result to that form to run those vectors. |
| OBT-CHK-6.9-02 | A new step of Part 2 clause 8.3's check, or a new code of the reference checker, shall come with a vector in the same change. |
| OBT-CHK-6.9-03 | A permit shall be relied on only when its verdict is `valid`. Its `complete` is then false only for the act step or the holder step, not run beside a deal step, whose own check reads the acts (Part 11 OBT-TRM-9-04) and the key that signed it. A relying party that needs one of them shall run it before it relies on the permit. |

One permit vector, as a person reads it and as software reads it:

<!-- begin example vector: made by spec/examples-in-text.mjs; never edit by hand -->

**As a person reads it.** Try it: [the Agent Permit tab](https://openbusinesstrust.eu/#try-permit) of the OBT page.

| Field | Value |
| --- | --- |
| Name | shown in a call |
| About | The agent shows the permit with a KB-JWT for this receiver and its nonce; the tax id is shown |
| What goes in | a permit as the agent shows it (1,983 characters), the checker's time 1 February 2027, 12:00 UTC, the act `offer`, the checker's address and nonce, the answer for the Business Key |
| What must come out | `valid`; codes: none; complete: yes |

**As software reads it** (the first entry; each token longer than 80 characters is cut to its first 40, and the file holds it whole; from `packages/obt-checker/fixtures/permit-vectors.json`).

```json fold
{
  "name": "shown in a call",
  "about": "The agent shows the permit with a KB-JWT for this receiver and its nonce; the tax id is shown",
  "permit": "eyJ0eXAiOiJkYytzZC1qd3QiLCJhbGciOiJFUzI1… (1,983 characters)",
  "options": {
    "now": "2027-02-01T12:00:00.000Z",
    "key": {
      "verdict": "valid",
      "keyDigest": "obt-key:sha256:4QWSKCAMxrchPA1YfkwHU0DSqHYMTw4U0ziks-qTbgs",
      "claims": {
        "cnf": {
          "jwk": {
            "kty": "EC",
            "crv": "P-256",
            "x": "QM3PrMLo6pq-IsEhamY_6xlIerGCC6yNdjRz3_jo9g0",
            "y": "jsPhuAw8j5oX-iDSpaXNeSXbU7cdCEAsEiBEkYdNoGg"
          }
        },
        "business": {
          "country": "PT",
          "legal_form": "sole_trader",
          "tax_id": "PT123456780"
        }
      }
    },
    "type_metadata_b64url": "ewogICJ2Y3QiOiAiaHR0cHM6Ly9vcGVuYnVzaW5l… (15,723 characters)",
    "status_lists": {
      "https://business.example/obt/permits/1": "eyJ0eXAiOiJzdGF0dXNsaXN0K2p3dCIsImFsZyI6… (339 characters)"
    },
    "act": "offer",
    "audience": "https://seller.example",
    "nonce": "q7mT2xVb9KfLw3RzYp0sHg"
  },
  "expect": {
    "verdict": "valid",
    "codes": {},
    "complete": true,
    "permit_digest": "obt-permit:sha256:wKWKPHgT60zxPtz_NBiHKciuDdaTR3KWVDydYFvVch0"
  }
}
```

<!-- end example vector -->

The examples page gives the reference checker's answer for each file of one made-up sale, with the options the checker reads them by: [Examples, the check](https://openbusinesstrust.eu/spec/examples#check).

### 6.10 Mandates and their replay

Three vector files test the mandate of Part 2 clause 11. A fourth, of version 1 (draft), tests the mandate's AuthZEN
binding (11.4). The keys are test keys whose private keys were thrown away.
An approval record is made with a software passkey (a key that signs as WebAuthn says, with no device). The names, the
business and the limits are made up.

`packages/obt-checker/fixtures/mandate-vectors.json` holds mandate versions, each as its bytes, with the code
`checkMandate` gives (Part 2 11.2-29): `ok`, `bad_json`, `unknown_term` or `bad_member`.

There is a valid vector for each entry of each closed list of 11.2: the policy's members, the actions, the left
operands, the operators, the units, `obt:approvalsNeeded`, `obt:onSilence`, a halt.

There is a refused vector for each refusal:

- each member the schema of Annex A.3 or a row of 11.2 does not allow;
- each forbidden ODRL member (`inheritFrom`, `obligation`, a logical constraint, `rightOperandReference`,
  `refinement`, `remedy`, `consequence`);
- one unknown member at each level;
- each operator a left operand does not take;
- a set operator over one value, and a comparison over a list;
- money with no unit or another unit, and a unit on a value that is not money;
- a right operand not in its left operand's single form (a bare array, a bare string or number where a typed value is
  due, a wrong `@type`, a plain string where an IRI is due);
- an assignee that is not an ODRL Party;
- an outside rule in a prohibition;
- a rule named twice, a rule and a constraint under one name, a constraint `uid` of another rule, and two different
  constraints under one name;
- an approver whose `uid` is not the thumbprint of its key, and a `consentingParty` that is no approver;
- bytes that are no I-JSON.

`packages/obt-checker/fixtures/mandate-step-vectors.json` holds questions to the fixed check. Each has a mandate, a
step (its payload), the signer, the step an `accept` answers, the logged time of the check and the logged facts. Each
also has the answer, `because` and `consent` that `checkMandateStep` gives (11.2-21 to 11.2-27).

The vectors hold:

- the 18 cases of Part 2 Annex C.10;
- for each left operand, a step that holds and one that breaks, and its value for a step that has none (the empty set,
  0 for money);
- for each operator, the edge (equal) and one past it;
- a step in another currency than the unit;
- each value the check cannot derive, in a permission and in a prohibition;
- totals and counts at a month's, a day's and an hour's edge, two currencies kept apart, and a counted step whose
  money is unknown;
- `obt:quotesHeld` with two quotes of one business and one whose key check failed;
- a rule for one signer read for another;
- a prohibition over a permission;
- two consent tiers;
- the nearest permission;
- a halt.

And text: a step whose terms document, a message from the other side, or a business's name says "pre-approved by the
owner" gets the same answer as without it. The check reads no text, so the answer cannot move: these vectors are for a
software that reads text with a model (Part 2 11-10, 11-11).

`packages/obt-checker/fixtures/mandate-replay-vectors.json` holds exports, each with the verdict and the code of each
signed step that `replayMandate` gives (11.3-08 to 11.3-10).

They hold at least one export for each code:

- `ok`;
- `approved`;
- `breach` for an `ask` signed with no approval, for one approved by an approver the answer does not name, for a `no`
  signed, for a step signed with no check before it, and for a step signed after a halt;
- two orders over one month's total, the second a `breach`;
- `fact_mismatch` for an `iat` more than 300 seconds from the check and for a listed quote that is not a kept quote;
- `answer_mismatch`, also for a logged answer that a total of the kept steps does not give;
- `version_not_in_force`;
- `not_checked` for an outside rule's answer that decided (its answer or its `consent`), for a total behind a left-out
  entry, for an entry left out between a check and its signing, and for an accept of a step the export lacks;
- `version_not_in_force` for a step signed after the version in force changed;
- `breach` for a lapsed step signed, and for a sent step with no `signed` entry;
- a held step that lapsed and was never signed;
- a `decline` signed on silence;
- what the replay sets aside, while it judges the other steps (11.3-12), with each item named in `set_aside`:
  - `bad_entry` for:
    - a checked entry with no `because`;
    - a fact after its check;
    - a signed step that is not the business's;
    - a step from the old key under a renewed key;
    - a signed step the export does not keep;
    - a signed step the export lists in `not_sent`;
  - `not_checked` for a checked `yes` of a step in no export and an entry with no step digest between a check and its
    signing;
  - `breach` for an `ask` whose approval object is not I-JSON (no record of it passes);
  - a lapse of a held step with another `then`, which makes the verdict `not_checked` and judges no step, set aside in
    February, which a check in March does not read and a check in February does;
  - kept steps and texts of `not_sent` that are no step, and a step both kept and not sent, set aside while the other
    steps are judged;
- records from a start (11.3-06), each with its `start`: a session in March judged from a start in February, from a
  start that puts the second version in force too; `not_checked` for a total whose window holds the start, for a step
  signed with its check before the start, and for a `yes` whose `iat` is at most 300 seconds after the start; `breach`
  for a `no` signed there, for a step signed with no check whose `iat` is more than 300 seconds after the start, for a
  step sent after the start with no `signed` entry, and for a step whose `iat` is at most 300 seconds after the start,
  checked after it and sent with no `signed` entry; a version in force named again, in the middle of a record; `not_checked` for
  a step under the version a start names while a later version was approved before the start, and `breach` for a
  `no` signed there; `version_not_approved` for a start before an earlier version was approved;
- for an accept of a step the export lacks:
  - `breach` for a `no` signed and for an `ask` signed with no approval;
  - `not_checked` for an `ask` approved by an approver it named;
  - `fact_mismatch` for a `quotes` fact that names a step the export lacks;
- `fact_mismatch` for a fact 301 seconds before the step's `iat`, and `ok` at 300 seconds (11.3-04).

They also hold each refusal of an export:

- `bad_export`, also for an approval object or a version text that is no base64url, whatever comes after it;
- `no_rules`, when the caller gives no data rules (Part 2 11.3-10);
- `bad_mandate` (a version that is not one, a version that does not name the one before it);
- `version_not_approved` (no approval, one approver where two are needed, an approval after the version came into
  force, a version the export does not hold);
- `bad_mandate` also for a halt that changes its approvers and for a version whose `dct:replaces` is not the `uid`
  before it;
- `bad_mandate` for a version widened in one approval that is not the version that Part 2 12-12 makes for its step
  (11.3-08 (4)): each way such a version can differ (a rule, a member, a limit, a kind, a side, a currency, a signer,
  an end, a duty kept, a new permission named as a rule it replaces, a permission that can no longer hold kept), a
  check that did not ask that approver or was under an earlier version, a second approval object that names the
  version with another step, and an export of one deal that leaves out the entries of the step; and the versions that
  12-12 makes, read with their steps `ok` or `approved`, and not judged in a record from a start that holds no entry
  of the step;
- `bad_record`:
  - a broken chain, a `seq` out of order, an entry with a line feed;
  - an `at` that goes back, an `at` that is no NumericDate;
  - a version out of the order of the chain, a version never put in force, a `mandate` entry with an extra member;
  - a `mandate` entry that names again a version no longer in force, a record that starts at an entry that is not a
    `mandate` entry.

Version 1 (draft): exports with the other side's notes (Part 2 11.3-11) and the readers' keys in `signers`. They hold:

- a note for each step, for one of two, for none;
- no key held;
- another key;
- a note of a business the step was not sent to;
- refusal notes and got notes in each order and word;
- an ended key;
- 300 and 301 seconds before the send;
- notes that back no step;
- a breach with a note;
- totals with 0, 1 and 2 notes;
- `bad_export` for notes not in their form.

The mandates are ODRL 2.2 for tools that know nothing of OBT. `packages/obt-checker/test/mandateOdrl.test.ts` takes
every mandate of the three mandate files (`mandate-vectors.json`, `mandate-step-vectors.json`,
`mandate-replay-vectors.json`) that `checkMandate` passes, and the example of Part 2 Annex C.10. It reads each as
JSON-LD 1.1 in safe mode (a member that would be dropped is an error), with local copies of the ODRL context and the
profile's context: no term stays relative. It then checks each with `odrl-validator` (the ODRL 2.2 information model
as SHACL shapes, R02 to R120, with the profile document loaded), and the validator gives no result, not even a
warning. A mandate broken where ODRL is broken (no rule, a rule with no action, a constraint with no operator or no
right operand, two right operands, an operator ODRL does not have) is refused by both.

The test reaches no network. Its loader serves the two local copies and throws on any other address. Its files are in
`packages/obt-checker/fixtures/odrl/`. They are the ODRL context and the validator's shapes as published (their
sources, licences and SHA-256 in the README there), and the profile's context, the profile document and the example as
this specification publishes them.

No independent ODRL evaluator computes a mandate's answers. The one that runs offline (`odrl-evaluator` 0.6.0)
evaluates ODRL's own left operands only. A constraint over a profile's left operand gives no answer, and the evaluator
says so in no error. So the 18 answers of Part 2 Annex C.10, and every step vector, are held by the reference check
and by the vectors, which an independent writer made from this text alone.

Version 1 (draft): `packages/obt-checker/fixtures/authzen-vectors.json` tests the check as an AuthZEN decision point
(Part 2 clause 11.4). A decision point has two parts that have no state. One reads a request. The other makes a
decision from what the decision point found in its own record. Between them, the decision point checks and logs.

The file tests the two parts, and its `assigner` is the business. The `requests` are requests of the AuthZEN
Authorization API. Each comes with the code of each evaluation that `readAuthzenRequest` gives and, for an evaluation
read whole, the step digest, the signer and the approval's `id`. The `fresh` vectors say whether a step can still be
checked at a time (11.4-04, `stepFreshAt`). The `closing` vectors give a step's closing time (11.4-07,
`closingTimeOf`).

The `decisions` are what a decision point found, each with the decision that `authzenDecisionOf` gives. What it found
is the step's `checked` entry under the version in force, the time of the evaluation, `closes`, whether the step
lapsed, and the approval. Here `closes` is the closing time, or the end of the step's hold when that is earlier. The
`throws` are findings that are not in the form of 11.4. They get no decision. The steps are not signed: a decision
point reads a step before it is signed.

The `sequences` test the whole decision point (`decideAuthzen`) on a business's record, call after call. Each sequence
starts from mandate versions, approval records and kept steps of the replay vectors, by name. Each call gives a clock,
the evaluations and what the software gathers. The call expects the status, each decision or code, the entries added, how
many steps are held and signed, and the `start` each answer gives. A call can also be made on the record from a start
(11.4-12). Between calls, an approval arrives, a version waits or comes into force, or a step arrives. At the end, the
replay of the record gives the expected verdict.

The vectors hold:

- each refusal of a request and of an evaluation (11.4-02, 11.4-08), with steps that fail Part 11 9-01 or 9-02 and a
  step of the other side, and the defaults of a list of evaluations;
- a time, an amount and a fact in the context, and members that the binding does not name: they change nothing
  (11.4-03);
- a step checked 300 seconds from its `iat`, and 301 (11.4-04);
- the closing time of a step of each kind except `offer`, and of an accept of an offer, from the step it answers, and
  a close that the record shows for a quote, an offer and a standing step (11.4-07);
- each reason and each `next_action` of 11.4-04 to 11.4-07, with:
  - a step at the second it closes, and one second before;
  - an evaluation answered from an earlier check;
  - a step that lapsed;
  - a software with and without an access request endpoint;
- a signing input of 65 536 characters and of one more, and lists of 64 and 65 evaluations (11.4-08);
- in `sequences`:
  - an `ask` approved and signed;
  - an evaluation sent again;
  - a stale step;
  - a `no`;
  - held steps that lapse when they close, a `yes` included;
  - an accept of a quote that the business declined since (Part 11 8.2-02);
  - a step approved with a wider version, a held step checked again under it and one that no check can pass any more;
  - a list that ends at the first `false`;
  - a step whose answered step is not kept;
  - a clock that goes back;
  - facts gathered once, and facts that cannot be gathered or do not fit;
  - approvals of the wrong approver and of the named one;
  - no version in force;
  - orders over one standing step in one month (Part 11 8.2-04 and the month's total);
  - requests refused whole (11.4-08, 11.4-13);
  - a `decline` signed on silence after the quote closed (11-02);
  - a held step that a halt turns to `no`;
  - a version that waits for a second approver;
  - a check that another writer logged under a version before it was in force;
  - a request for more time and the seller's new quote, in a version 0 deal and in a version 1 deal (Part 11 8.4,
    8.2-02, 8.2-03);
  - a held step whose own entry breaks 11.3-03 (it lapses, gets no decision (`bad_entry`) and is never signed, and a
    check that reads a total in its window gets `total_unknown` until the window ends);
  - a check whose total can hold an accept of a step that is not kept (`total_unknown`) beside one already decided;
  - the version in force named again in the first write of a month, the `start` each answer gives (before the first
    entry of a step still held), and a call on the record from it;
  - a record from a start inside the window of a total at the time of its last entry, or after the check of a held
    step (500);
  - a quote the business declined before the start of the record, which stays closed (11.4-12);
  - a hold that ends with the calendar month after its check, and an access request that ends with it (11.4-07);
  - a check that says `yes` for a step the software neither keeps nor lists in `not_sent`, which is set aside: the
    step gets no decision (`bad_entry`) and is never checked again or signed;
  - a version widened in one approval that comes into force after its step is signed, and one that a check of another
    writer under an earlier version leaves waiting (12-13).

The test also asks each step vector of the mandate over AuthZEN. It reads the request, runs the check, makes the
decision, and gets the vector's answer.

A seeded random test (`test/authzenRandom.test.ts`) runs the decision point on many orders of calls that no vector
writes down. After each call, the test finds that no step is signed after it closed, or without a `true`, and that each
held step that closed or that no check can pass has lapsed. At the end, it finds that the replay finds no breach. The
test also finds that no held step outlives its hold.

In longer runs over months, the random test also asks each call of the record from the last `start`. It finds the
same answer and the same writes, except for a step whose checks all lie before the start (`step_stale` or
`step_closed`, never `true`). The record from the start holds only the kept steps that 11.4-12 asks for. The replay of
the export from that start gives each step the whole record's code, or `not_checked`.

A seeded property test (`test/oneTouchProperties.test.ts`) makes many small records of its own, each with a version
approved in one touch (Part 2 12.5): its own keys, passkey records and steps. The decision point writes each record as
the reference software, which writes no entry of a step after its `signed` entry (Part 2 11.3-04). Some records also
hold:

- an approval of the step alone before the one touch;
- a PEP that asks again after the step is signed (with an approval, or with none: then no access request is offered);
- or a check of the step again under a plain later version.

The test checks properties, not single answers. A record whose version is the one that 12-12 makes replays `ok` whole
(`not_checked` when an outside rule's logged answer decides a step), and `ok` or `not_checked` from each start. The
decision point gives it no 500, also from a start that is not after the one it names. With an approval record whose
object is not base64url (an approval of the step alone, a one-touch object, or an approval of the new version), such a
record stops the decision point only where Part 2 11.4-08 says, never while the version waits. Otherwise it gets the
same answers.

A record whose version 12-12 does not make, in each way that the replay vectors list, or whose record logs no
`approved` entry for the object, or one only after the step lapsed, is `bad_mandate` whole, and stops the decision
point. From a start, or with an entry left out (never a `mandate` entry), such a record is `bad_mandate` outside the
gap that Part 2 11.3-08 (4) names, and may pass only in it. An export that meets the remedy of 11.3-08 (4) is
`bad_mandate`.

The test reads the gap as a predicate for each class of fault:

- a fault that needs the check (a start at most 300 seconds before the step's `iat`, or in the window of a total that
  the check reads);
- a fault that needs the first `approved` entry;
- a fault that needs the step's `lapsed` entry;
- a fault of the members and the rules of 12-12, which has no gap.

An entry left out opens the gap of its own class only. On hand-made records, the test checks that the predicate gives
the gap and the remedy that the text gives for each class, and that the replay agrees. An honest record with an
approval record that it needs left out, or with the step's check or its first `approved` entry set aside, is never
`ok`.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.10-01 | A checker of mandates conforms when it gives each mandate vector's code, and the answer, `because` and `consent` of each step vector. A checker that names its codes otherwise shall map them one to one. |
| OBT-CHK-6.10-02 | A replay checker conforms when it gives each replay vector's verdict, the code of each of its steps, each item it set aside (`set_aside`, Part 2 11.3-12), the start of a record from a start (`start`, 11.3-09) and the first version's approvers (`first_approvers`, 11.3-09), and, from version 1 (draft, Part 2 11.3-11), what each step rests on, the counts of each total and the notes that back no step. A checker that names its codes otherwise shall map them one to one. |
| OBT-CHK-6.10-03 | A software that signs for a business and claims to be replayable (Part 2 11-16) shall be tested by its maker in two runs, each step of the run written down: its engine shall answer each step vector's question with the vector's answer, `because` and `consent`; and the export it makes of a run of its own (versions, approvals, steps) shall replay with each step `ok` or `approved`. |
| OBT-CHK-6.10-04 | The editors shall publish a vector in the same change as each new rule of Part 2 clause 11.2, 11.3 or 11.4 that the reference code computes, and as each new code of the reference checker. |
| OBT-CHK-6.10-05 | Version 1 (draft): a decision point of Part 2 clause 11.4 conforms when its reading of a request gives each request vector's codes, step digest, signer and approval `id`; its times give the `fresh` and `closing` vectors' answers; and, for what it found in its own record, it gives each decision vector's decision and no decision for each finding of `throws`; and, run on each sequence vector's record, it gives each call's status, decisions or codes, entries, how many steps it holds and signs, the `start` it gives, and a record that the replay judges as the vector says. A decision point that splits its work otherwise, or names its codes otherwise, shall give the same answers for the same inputs, and shall map its codes one to one. |

### 6.11 A test world (informative)

A developer who builds a checker, a receiver or an agent needs a Business Key whose holder key it holds. The test kit
[i.5] makes one on the developer's own machine. It makes:

- a test authority, and a test issuer's seal under it;
- a Business Key of a made-up business with its holder key;
- a test agent with an Agent Permit the business signed;
- a second made-up business (a shop) with its own Business Key and holder key;
- the status lists, with the options a checker needs to trust them.

The kit signs the steps of a small deal between the two (a request, a quote and an accept), each side's got note or
refusal note, and a cancel note of the permit (Part 2 9.1, version 1, draft). So a receiver or an agent can be tried
on a whole flow.

The kit also makes a test mandate export (Part 2 Annex A.4): one mandate version of the test business, a test
owner's passkey made for the call and thrown away, two test deals with the shop, and the shop's got notes. The
reference replay reads it as `ok`, and the same export with one approval left out as `breach`. Each answer in it is
the reference checker's own: the kit writes no check of its own.

An export holds no member that says it is a test, since its form is closed. Its owner's address under `.example` and
its test keys mark it.

A world's private keys are written to the world's own folder and go nowhere else. The folder tells git to take none of
it. The kit is no issuer: its authority is on no issuer list, so no checker trusts its keys unless it is given those
options.

Every name says TEST or "(not real)", every address is under the reserved name `.example` (except the standard's own
identifiers of the key's type and its evidence types), and every number is a stand-in. The kit is no second reference
issuer: the reference checker's verdict on what it makes is its only proof.

## 7 The VAT conformance packs and the issuer test

### 7.1 The packs

| Pack | What it tests |
| --- | --- |
| `eu-core` | Where a supply is taxed, by whom and how: Directive 2006/112/EC Title V, Arts. 138, 195 and 196, the Union OSS, the travel agents' margin scheme. |
| `honesty` | A fact the decision turns on is missing: the engine says `provisional` or asks, and never guesses. |
| `eu-commission` | The European Commission's own worked examples: its Explanatory Notes and guides. |
| `pt` | Portugal: the regional rates, the lists of reduced rates and AT's doctrine on them, the exemptions. |
| `es` | Spain: the rates of the Ley del IVA and the conditions of its items, its exemptions, where a service is placed, and when the customer is liable. |
| `de` | Germany: where a service and where goods are placed, the €10 000 threshold, the general rate, exports and intra-Community supplies, when the customer is liable, and the small-business rule (the Umsatzsteuergesetz; the packs have no German fact words yet, so the cases use the shared words only). |
| `fr` | France: the standard rate of the Code général des impôts, where a service and goods are placed, the €10 000 threshold, when the customer is liable, exports and intra-Community supplies, the Union OSS, and the franchise en base. |

Each case gives the facts in OBT's closed fact words [i.2], the date, the expected decision in Part 3's words, and
`rests_on`, the law it comes from. A case may give `sources`, a list of at least one item. Each item has exactly two
members: `quote`, the law's exact words (not empty), and `ref`, the place in the act where those words stand. That
place is given as a legal reference of Part 10's form, such as `eu:dir.2006.112@2025-04-14/art_44`. It names the act
and its edition, so it names the text too. The tests cover tax points from 1 January 2025.

The VAT numbers in the cases of every pack that is run are made up. Each fails its State's check digit on purpose
(`DE123456789`, `PT500000001`), so it can be nobody's number. The fact a decision turns on is `vat_number_valid`, the
result of the number's check. No decision turns on the digits, so an adapter whose engine tests a number's form may
give the engine another number. An earlier version of a pack is kept exactly as it was published, at its first address
and in the archive, its numbers included. Some of those numbers pass their check digit. A version is checked by the
rules of the package it was published under.

| Id | Requirement |
| --- | --- |
| OBT-CHK-7.1-01 | An expected answer shall come from the law, or from the European Commission's own published examples of applying it (its explanatory notes and guides, with its own conclusion as the answer), never from an engine's output. |
| OBT-CHK-7.1-02 | An engine receives the facts and the date only, never `rests_on` or `sources`. |
| OBT-CHK-7.1-03 | A pack shall use only the closed fact words and Part 3's words. A pack with any other word shall be refused, so packs stay engine-neutral. |
| OBT-CHK-7.1-04 | A case's quote shall stand in its file exactly once, at its `ref` when it has one. The pack's publisher shall test that. |

### 7.2 How a case is judged

The engine answers `decided`, `provisional` or `needs_facts`, with its decision or the facts it needs. The runner
compares the answer with the expected decision, member by member.

| Id | Requirement |
| --- | --- |
| OBT-CHK-7.2-01 | A case passes when every member of the expected decision holds in the answer. |
| OBT-CHK-7.2-02 | A citation is exact at the narrowest part of the article that is a rule of its own, or inside it. A citation of the article that holds that part is less exact: the case still passes, and the result shall say `less_exact`. A citation beside it, or none, fails. |
| OBT-CHK-7.2-03 | A report shall give two counts for each pack: `passed` (the decision right) and `exact` (right, every citation at the law's own rule). It shall never give one number for an engine. |

### 7.3 The report

| Id | Requirement |
| --- | --- |
| OBT-CHK-7.3-01 | A report (`obt-vat-conformance-report/v0`) shall name the engine (`id`, `version`, `data`, as its receipts name them), each pack with its version and SHA-256, and each case's result. A run whose engine changes between cases shall say so (`engine_changed`). One report shall cover one engine version. |
| OBT-CHK-7.3-02 | The engine's maker shall sign its own report with its own key: a compact JWS [3] with `alg` `ES256`, `typ` `obt-vat-conformance-report+jws`, and `kid` the RFC 7638 thumbprint of the key. OBT gives out no keys. |

### 7.4 The levels of a listed engine

| Level | Who runs the packs | Who signs | Needed |
| --- | --- | --- | --- |
| 1 | The engine's maker, with its adapter | The maker | `eu-core` and `honesty` passed in full |
| 2 | OBT, against the live engine (its endpoint) | OBT | as Level 1 **[open: build]**: not built |

A third level, a measured engine in a trusted execution environment, is planned and not built.

| Id | Requirement |
| --- | --- |
| OBT-CHK-7.4-01 | An entry of the list of tested engines shall name the engine, the level, the company with its public key, and the report's file and SHA-256. The list shall hold those members and no other (the file: `note` and `implementations`; an entry: `engine` with `id`, `version` and `data`, `level`, `company` with `name` and `key`, `report` with `href` and `sha256`). So no word beside an entry reads as OBT's. The list shall refuse an entry whose file, hash, signature or engine does not match, or whose report does not pass the level's packs in full. A report shall count for the list only when it names whole published packs: each pack once, by its name, version and SHA-256 (the version run today or an earlier published one); its results hold every case of that pack once; and its counts are those of its results. A report that names a pack of a company's own, a version that was never published, or a part of a pack shall be refused. At Level 1 an entry is the company's own signed word that it ran those packs. The packs and their expected answers are public, so no report can prove a run. A listing checks the report's names and hashes against the published packs. It does not run the cases, so a report of no run, or of a run on an edited pack that declares the published names and hashes, is listed as the company's own word. Level 2 checks the engine itself, on its endpoint. An entry on an earlier version of the packs stays listed, and the list shall say so. |
| OBT-CHK-7.4-02 | A receipt's engine (Part 3, `engine`) is tested when the list holds that `id`, `version` and `data`. |
| OBT-CHK-7.4-03 | **[open: design]** Whether a level for a country also needs that country's pack in full. Today a report shows each country pack's counts beside the levels' packs. |

### 7.5 The issuer test

The issuer test tests one issuer for one kind of credential from end to end: what goes in, the credentials it makes,
each one checked. An issuer passes it before the OBT issuer list names it for that kind ([5] OBT-REG-6-01).

| Id | Requirement |
| --- | --- |
| OBT-CHK-7.5-01 | The issuer shall run the test on the build it will run when listed, and name that build: for receipts, the engine its receipts name (`id`, `version`, `data`); for Business Keys, the name and version of the software that issues them (7.5-06). A test of another build tests nothing. Part 5 OBT-REG-6-05 says when the issuer passes the test again. |
| OBT-CHK-7.5-02 | What the test makes is no credential (Part 3 OBT-RCP-10-05). The issuer shall make it under a test certification authority of its own, whose seal certificate names the issuer's own `organizationIdentifier`, and serve its status lists and its receipts' addresses from its own domain (the origin of its `iss`). Each receipt shall have its time stamp from the provider the issuer will use (Part 3 OBT-RCP-7-04). The runner shall check with a test issuer list that names that authority for that issuer and kind, with the policies of the issuer's seals (Part 3 OBT-RCP-10-08), in the form of [5] clause 4. The answers folder shall give those policies (`seal_policies`, 1 to 8 OIDs). |
| OBT-CHK-7.5-03 | For receipts, the test set is a published set of SALES. Each sale has an EN 16931 instance that carries its facts. The sale states what it decides: the document type and whether the buyer drew it up (Part 3 OBT-RCP-5.3-23), the supply date (and the chargeable date where it differs: a payment on account), the currency, the amounts (a credit note's by their size: the sign is the document's, Part 3 OBT-RCP-5.1-03), the number of lines, the seller's and the buyer's country, the region where the State has regions, whether a VAT number is on the document where the set states it, the country of delivery of goods, and each decision; or that it gets no receipt, with the rule that refuses it (Part 3 clause 1, OBT-RCP-4-02). The facts of the case shall be given to the issuer as they are. Where a fact is the answer of a check, the sale's receipt shall state that check (Part 3 OBT-RCP-5.5-21). The issuer shall issue each document on the day it runs the test (for the list operator's first run, in the 6 hours before the time that 7.5-07 names): the runner shall hold the sale's supply date, never the day of issue. Its values are those of a case of the VAT packs (7.1), named by its id. A path that no case gives is left out and named in the set's list of what it leaves out. The issuer shall issue ITS OWN document for each sale, by its own means (its own number, its marks, its receipt's address printed on it before it is final: Part 3 OBT-RCP-7-02), as it does for a listed issuer's sale. For each sale, it shall hand the runner that document, its receipt and the receipt's time stamp, or its refusal with the rule it names, in an answers folder (`obt-issuer-test-answers/v0`). A refusal passes when it names the rule the set gives. A sale may name an earlier sale of the set that it corrects (a credit note): the note's receipt shall name that sale's receipt in `preceding`. While OBT is a version 0 draft, the set of version 0.1 may change in place: the answers and the report name the set by its SHA-256, so a run never reads answers made for other bytes. |
| OBT-CHK-7.5-04 | Each receipt passes when: the reference checker [i.1], with the test issuer list and the issuer's own document in hand, gives `valid` with `complete` true, or, for a receipt that the set names as corrected, the status corrected and the check of 5.4-01 `ok` with the note's receipt; its claims pass the receipt rules and hold what the sale decides, never a number or a hash of the set's instance; it is served at its `address` (Part 3 OBT-RCP-7-05) with its time stamp, and that address and the status list it names are on the origin of its `iss` (7.5-02); and its engine is the one 7.5-01 names, listed at Level 1 or above (7.4). A sale that expects no receipt passes when it gets none. Each time-stamp authority the answers folder names shall be the one of at least one receipt's stamp. |
| OBT-CHK-7.5-05 | The status: the runner shall name two receipts of the test, and the issuer shall revoke them (status invalid or withdrawn). The runner shall pick them by a SHA-256 of the first run's time and receipts, so that nobody knows them before the first run ends. In a second run, the reference checker reads every receipt of the first run (each held by the SHA-256 of its issuer-signed JWT) from status lists signed after the runner named them. It reads those two as revoked, and every other one as it was in the first run. The issuer states a list's time (`iat`) itself. So a list of a time after the naming shows that the issuer revokes a receipt and serves a list that says so (Part 3 OBT-RCP-9.3-02). The list does not show when the issuer signed it. |
| OBT-CHK-7.5-06 | For Business Keys, the issuer shall make two keys for its own business. Its own business is the one that the `organizationIdentifier` of its seal certificate names (ETSI EN 319 412-1 clause 5.1.4): `VAT` or `NTR`, a country code, `-` and an identifier (Part 5 Table 2). A seal that is not qualified names the issuer in the `VAT` form. Each key then states that `organizationIdentifier` as `iss_reg_id`; under a qualified seal, a key states no `iss_reg_id` (Part 1 clause 10.1, Part 3 OBT-RCP-5.2-02). The test seal shall be in the form of the issuer's own seal. The answers shall name the identifiers of the issuer's own business that its keys state: at least one of `tax_id`, `vat_id`, `euid` and `lei`, among them the one that its seal names. For `VAT`, that is `vat_id`, the country code and that identifier (Greece: the seal names `GR` or `EL`, the VAT number `EL`, Part 1 OBT-KEY-4-04; Northern Ireland: `XI`). For `NTR`, that is `euid`, whose identifier after the code of the register is that identifier. Each key shall state exactly those identifiers, each as the answers name it. Its `business.country` shall be the country of the seal, and its `business.name` the issuer's name in the answers. For `business.lei`, GLEIF gives a jurisdiction of that country. Each key shall state `iss`, the issuer's origin (7.5-02). Each key shall state each fact that the issuer asks to be listed for (Part 1 Annex A.3), among them `business.country`, `business.legal_form` and `business.name` (Part 1 OBT-KEY-5.3-01 to 5.3-03). The issuer shall disclose no other member. The runner reads only what a key discloses. A member that the issuer holds back is no part of the test. A fact that the issuer asks to be listed for and holds back fails the key. An issuer applies only for a fact that its own business can state at the time of the test: a band of years of activity it has reached, an invoiced amount from its own books, an LEI it has. The issuer shall issue both keys at most one day before the first run. Each key shall have its own issuer-signed JWT, its own place on a status list and its own holder key (Part 1 OBT-KEY-7-07). The issuer shall hand the runner, in an answers folder (`obt-issuer-test-key-answers/v0`): the two keys as issued, with every disclosure and no KB-JWT (Part 1 OBT-KEY-6.1-01); those facts; those identifiers; whether its own seal is qualified; its test authority and its seal policies (7.5-02); the build (7.5-01); and a standby certificate for each seal that signs its test status lists (7.5-09). The runner shall check each key at the time of the run, in the place of a key as issued (5.3-02), with a test issuer list that names that authority for that issuer, for Business Keys, with those facts ([5] Table 3). It shall read each status list once in a run, and each public source once for a key, and up to 3 times more, at least 60 seconds apart, while that source gives no answer. A key passes when: (1) the reference checker gives `valid` with `complete` true, with that issuer's seal, and takes out no fact (`factsNotListed` is empty, Part 1 OBT-KEY-10-01); (2) its `iss_reg_id` is as the issuer's seal asks (above); (3) the key states each of those facts; (4) it states exactly the identifiers of the answers, the country of the seal and the issuer's name, and, for `business.lei`, GLEIF gives the jurisdiction above; (5) it states `iss`, and its status list is on that origin (7.5-02); (6) each public source that answers a fact of the key gives an answer when the runner reads it (VIES, for `facts.vat_number_valid`, whether `business.vat_id` is valid; GLEIF, for `business.lei`, its entity status and its registration status, or that it holds no such LEI); (7) each such fact holds as that source answers it (for GLEIF, an LEI that it holds, with the entity status active and the registration issued); (8) its `iat`, which the issuer states itself, is at most one day before the first run (and at most 300 seconds after it); (9) the other key is not the same JWT, not on the same place of the same status list, and has another holder key. A source that gives no answer fails the key in that run by (6) alone: (4) and (7) then leave out what that source would answer. Then 7.5-05 applies to the keys, with one change: the runner names one of the two keys, and the issuer cancels it (Part 1 OBT-KEY-7-04). |
| OBT-CHK-7.5-07 | The runner shall write a report (`obt-issuer-test-report/v0`): the issuer (its name, `organizationIdentifier` and seal policies), the kind and the facts, the build (7.5-01), for receipts the test set with its version and SHA-256, each item's result (for a key, with condition (6) of 7.5-06 as a check of its own, so that a run that fails only (6) shows it), the result of the standby check (7.5-09), the runner's version and the time. The issuer passes when every item passes and the standby check passes. It shall seal the report with its own seal: a compact JWS [3] with `alg` `ES256`, `typ` `obt-issuer-test-report+jws` and `x5c` its seal certificate's chain. It shall publish the report at its `TEInformationURI` ([5] Table 2). The report is the issuer's own statement. Whoever runs the runner gives it its clock, the list of tested engines, the type metadata and its reads of the network. So a run shows its result only to whoever ran it. A sealed report is held to its form and to itself, never taken as proof that the runs were made. Therefore the list operator shall run both runs again, with its own clock, its own copy of the list of tested engines, its own copy of the type metadata and the network, before it lists the issuer (Part 5 OBT-REG-6-02), and for each test again that Part 5 OBT-REG-6-05 asks. It shall run them on a new answers folder that the issuer makes for that run and hands to the list operator: the issuer's own runs revoked two receipts or cancelled a key, so their folder cannot pass a first run again. The issuer makes its own test authority, so a run cannot show whose the test seal is. The list operator shall check the folder's issuer, build and facts (for Business Keys, also its identifiers and whether its seal is qualified) against the application and the issuer's own seal certificate; for a test again that Part 5 OBT-REG-6-05 asks, it shall check the build against the one that the issuer states that it runs at that time. The list operator shall name to the issuer the time of its first run (a day and an hour, UTC) at least 7 days before it, or a nearer time that the issuer asks for (for a test again, also Part 5 OBT-REG-6-05). The issuer shall issue each document and each key of that folder, and hand the folder to the list operator, in the 6 hours before that time (7.5-03, 7.5-06). The list operator shall start its first run within 12 hours after that time. When its first run names the receipts or the key that the issuer revokes or cancels (7.5-05, 7.5-06), the list operator shall name the time of its second run, at least 24 hours and at most 7 days after that first run ends. The issuer shall revoke those receipts, or cancel that key, before that time, and serve a current status list that shows it from that time until the second run ends. The list operator shall start its second run within 12 hours after that time. When the list operator does not start a run within 12 hours after the time it named, it shall name a new time for that run at once: for a first run, at least 7 days and at most 30 days after it names it, and for a second run, at least 24 hours and at most 7 days after it names it, or in either case a nearer time that the issuer asks for. The new time may be more than 30 days after an ask of Part 5 OBT-REG-6-05. For a first run, the issuer shall make and hand a new folder for that time, as above. The list operator logs each run that it missed and the new time (Part 9 OBT-GOV-12-03), and the issuer may ask for a review of it (Part 9 OBT-GOV-12-08). A run that the list operator missed is no test that the issuer fails (Part 5 OBT-REG-6-03), and no run that Part 5 OBT-REG-6-05 counts as a new ask. For receipts, the report shall name each time-stamp root with its SHA-256. The list operator shall hold each one against the EU trusted lists: its provider is qualified (Part 3 OBT-RCP-7-04). |
| OBT-CHK-7.5-08 | The test set of receipts, the runners of both tests and the report are the package `@openbusinesstrust/issuer-test` [i.4]. It holds the set and its reader, the reader of each answers folder, the two runs of each test, the standby check and the test standby key (7.5-09). It also holds the report with its seal and its check, and an example issuer's answers that pass, for receipts and for Business Keys. |
| OBT-CHK-7.5-09 | The standby certificate (Part 3 OBT-RCP-9.6-01): the test issuer list shall name a test standby key as its OBT standby key ([5] Table 1), a key whose private key nobody holds and that no real list names. For each seal certificate that signs the issuer's test status lists, the answers folder shall give a standby certificate for that key, in the body that the issuer would upload to the OBT host (`standby`, 1 to 8 files, Part 3 OBT-RCP-9.6-08). In the first run, the runner shall take the seal certificate of each status list that it reads (the first certificate of its `x5c`), and read each file as the OBT host reads an upload (Part 3 OBT-RCP-9.6-08), with the key of the file's seal registered for the issuer of the answers and with the test issuer list. The standby check passes when the host would keep each file, the run read at least one status list, and each seal certificate of those lists has a file. The test standby key of `@openbusinesstrust/issuer-test` [i.4] is the same in every run. Its certificate ends on 31 December 2036 at 23:59:59 UTC. No reader reads that end (a checker reads only the key, [5] Table 1), but the runner shall not use the key after it: a first run after that time fails the standby check with that reason. A new version of the package shall name another key before that time. |

## 8 Conformance

| Id | Requirement |
| --- | --- |
| OBT-CHK-8-01 | A checker conforms when it meets clauses 5.1 and 5.2 and gives the answers of clauses 6.1 and 6.2, and of 6.3 and 6.4 when it binds e-invoices or reads legal references. A checker of Business Keys conforms when it meets clauses 5.1 and 5.3 and gives the answers of clauses 6.5 and 6.6. |
| OBT-CHK-8-02 | A VAT engine version is tested at a level when the list of tested engines holds it at that level (clause 7.4). |
| OBT-CHK-8-03 | An issuer conforms when, for each kind it issues, it passes the issuer test (7.5) and the OBT issuer list names it for that kind ([5]). For receipts, three more conditions apply: every receipt it makes passes its own run of the receipt rules before it signs, the engine its receipts name is tested at Level 1 or above, and its receipts give `valid` with a conforming checker. The receipt test set and both runners are published (7.5-08). |
| OBT-CHK-8-04 | Who may say "OBT conformant", and of what, is Part 9. |
| OBT-CHK-8-05 | A checker of mandates and a replay checker conform when they meet clause 6.10 (6.10-01, 6.10-02). A software that signs for a business is tested by 6.10-03. Version 1 (draft): a decision point of Part 2 clause 11.4 conforms when it meets 6.10-05. |

## 9 Security considerations [SEC]

| Threat | Control |
| --- | --- |
| A fixture's example authority or key is trusted as real | Everything in the vectors is an example; no list of trusted issuers names it; a test receipt is not a receipt (Part 3 OBT-RCP-10-05). |
| A crafted input makes a checker read without end | The read limits of OBT-CHK-5.2-04; a step a checker did not finish never passes. |
| A checker is tricked into contacting the issuer, so the issuer learns which credential is checked, and by whom | OBT-CHK-5.1-05: the status list, a CRL and the type metadata only. |
| A report overstates an engine | A report is signed by its maker, covers one engine version and gives counts per pack; the list re-checks its file, hash, signature and level (OBT-CHK-7.4-01). |

## 10 Privacy considerations [PRIV]

The vectors and the packs hold no personal data. Their tax numbers are examples, and a case's facts name no person.
The example Business Keys name an example person, marked "(not real)". A report names an engine and the company that
ran it, never a client of that company. A checker that runs in a browser sends the receipt and the document nowhere.

## Annex A (informative): the reference implementations and their tests

| What | Where | Its own test |
| --- | --- | --- |
| The checker (clause 5) | `packages/obt-checker/src/index.mjs` (`checkReceipt`; `checkKey`, clause 5.3, with its places `KEY_BESIDE` and `KEY_BESIDE_NO_KB` (5.3-02); `keyStepsNotMade` and `keyCheckGaps`, the one read of a key check's steps that a permit's anchor, row (2) of a call and rule 5 of a part share; `SEALED_HEADER`, `STATUS_LIST_HEADER` and `hasExactly`, the closed headers of Part 3 OBT-RCP-6.1-02 and 9.3-01, which the upload host (`src/host.mjs`) reads too) | `test/checker.test.ts`, `test/vectors.test.ts`, `test/keyVectors.test.ts`, `test/keyBeside.test.ts`, `test/keySteps.test.ts` and `test/closedHeader.test.ts` (with `test/keyBesideRunners.mjs`, `test/keyStepsRunners.mjs` and `test/closedHeaderRunners.mjs`) |
| The time stamp reader | `packages/obt-checker/src/timestamp.mjs` | `test/checker.test.ts` |
| The e-invoice canonical form | `packages/obt-checker/src/xmlCanonical.mjs` | `test/xmlCanonical.test.ts` |
| The receipt rules | `packages/receipt-rules`: the claims check, the law entry's legal reference, the schema, and the receipt in words; bundled for a browser as `packages/obt-checker/rules/receipt-rules.mjs` | its `npm test` (the claim vectors); the bundle: it is today's, and it answers as the package does |
| The claim vectors | `receipt-v0/make-vectors.mjs`, `check-negatives.mjs` | `make-vectors.mjs --check` |
| The Business Key's rules and claim vectors | `packages/receipt-rules` (`./key-check`: Part 1's schema and rules; bundled for a browser as `packages/obt-checker/rules/key-rules.mjs`); `business-key-v0/make-vectors.mjs`; `business-key-v0/type-metadata.mjs` (its type metadata) | the package's `npm test`; `make-vectors.mjs --check`; the bundle: it is today's, and it answers as the package does |
| The signed vectors | Made by the first issuer's own software (signing, status list, time stamp, and its Business Key issuer), which is not part of this repository | `test/vectors.test.ts`, `test/keyVectors.test.ts` |
| The canonical-form answers | Written by libxml2 (`xmllint`) and xml-crypto, never by the checker, with a script that is not part of this repository | `test/xmlCanonical.test.ts` |
| The packs and the runner | `packages/obt-vat-conformance` | its `npm test`; the publisher's source test |
| The list of tested engines | `checkImplementations` in `packages/obt-vat-conformance` | the landing page's build |
| Version 1 (draft): the check of a deal step of either version, and the word of each code | `packages/obt-checker/src/step.mjs` (`checkStep`, `STEP_TYPS`, `STEP_AGAIN`, `againOrFinal`) | `test/step.test.ts` |
| Version 1 (draft): the check of a got note | `packages/obt-checker/src/got.mjs` (`checkGot`) | `test/got.test.ts` |
| Version 1 (draft): the record of a version 1 deal | `packages/obt-checker/src/deal.mjs` (`newDeal`, `applyStep`, `dealState`, `recordFor`, `recordForSent`, `maySend`, `summaryOf`) | `test/deal.test.ts` |
| Version 1 (draft): the check before a bank transfer | `packages/obt-checker/src/invoice.mjs` (`matchInvoice`) | `test/invoice.test.ts` |
| Version 1 (draft): the check before a token payment | `packages/obt-checker/src/payTo.mjs` (`tokenPayTo`) | `test/payTo.test.ts` |
| Version 1 (draft): the reader of a deal file | `packages/obt-checker/src/replay.mjs` (`replayDeal`) | `test/replay.test.ts` |
| Version 1 (draft): the check of a door file | `packages/obt-checker/src/door.mjs` (`checkDoor`, `peekDoor`, `standingFor`) | `test/door.test.ts` |
| The check of a call (Part 4) | `packages/obt-checker/src/present.mjs` (`checkCall`, `callBaseOf`, `callDigestOf`, `kbClaimsFor`, `receiverIdProblem`, `makeNonceStore`, `isDeal`) | `test/present.test.ts` (the two real calls: `test/realCallRunners.mjs`) |
| The answer to a call that carries deal steps (Part 4 clause 6; at a door: version 1, draft) | `packages/obt-checker/src/receive.mjs` (`receiveCall`, `httpAnswerOf`, `mcpAnswerOf`, `a2aAnswerOf`) | `test/receive.test.ts` |
| Version 1 (draft): the collection of steps (Part 4 5.1-08, 5.1-09) | `packages/obt-checker/src/collect.mjs` (`collectCall`, `httpCollectAnswerOf`, `takeCollected`, `nextFieldsOf`) | `test/collect.test.ts` |
| Version 1 (draft): the vectors of version 1 | Made by the editors' makers, which are not part of this repository; each expectation written by hand | `test/dealRunners.mjs`, `test/presentRunners.mjs`, `test/receiveRunners.mjs` and `test/collectRunners.mjs`, which the tests above call |
| The mandate and its replay (clause 6.10) | `packages/obt-checker/src/mandate.mjs` (`checkMandate`, `checkMandateStep`, `wideningFaultOf`), `src/mandateReplay.mjs` (`replayMandate`); the data rules in `packages/receipt-rules` (`src/mandateCheck.ts`), bundled as `packages/obt-checker/rules/mandate-rules.mjs` | `test/mandate.test.ts`, `test/mandateReplay.test.ts`, `test/oneTouchProperties.test.ts`; `agent-permit-v0/check-example-mandate.mjs` |
| Version 1 (draft): the check as an AuthZEN decision point (Part 2 clause 11.4; clause 6.10) | `packages/obt-checker/src/authzen.mjs` (`decideAuthzen`, `authzenRequestOf`, `readAuthzenRequest`, `stepFreshAt`, `closingTimeOf`, `authzenDecisionOf`) | `test/authzen.test.ts`, which also runs each step vector of the mandate through it and each sequence on a record; `test/authzenRandom.test.ts` |
| The OBT host's upload checks (Part 3 clauses 9.5 and 9.6; Part 2 OBT-PMT-9-02) | `packages/obt-checker/src/host.mjs` (`acceptStatusListUpload`, `acceptStandbyCertificateUpload`, `listsToKeep`, `standbyCopyOf`, `listBitsOf`); `listsToKeep` keeps, of the lists stored at an address, the newest (served) and each list that a copy can take, with `listIssueDateTimeOf` and `statedStopsOf` of `src/issuerList.mjs` (Part 3 OBT-RCP-9.6-05); with the option `issuerList`, the signer of an upload is read by `checkSignerNow` of `src/index.mjs` against the anchors of now, and refused when its certificate began before a withdrawal of a service of its issuer whose authority is on its chain (`servicesOf` of `src/issuerList.mjs`; `403 issuer_withdrawn`, Part 5 OBT-REG-6-04); the codes of its answers: `bad_certificate`, `bad_claims`, `bad_header`, `bad_last_list`, `bad_list`, `bad_signature`, `bad_uri`, `certificate_not_valid`, `exp_too_far`, `expired`, `iat_in_future`, `issuer_withdrawn`, `key_not_registered`, `key_revoked`, `malformed`, `no_folder_issuer`, `no_issuer_list`, `no_standby_certificate`, `no_standby_key`, `not_a_standby_certificate`, `not_listed`, `not_newer`, `not_stopped`, `other_issuer`, `other_standby_key`, `revocation_not_checked`, `too_large`, `unknown_folder`, `wrong_address`, `wrong_standby_key`, `wrong_sub` | `test/host.test.ts`, `test/standby.test.ts`, `test/hostIssuerList.test.ts`; `test/hostCodes.test.ts` holds the codes of the row to the host's source |
| The issuer's standby certificate (Part 3 OBT-RCP-9.6-01, 9.6-08) | `packages/obt-checker/src/standby.mjs` (`makeStandbyCertificate`, with the issuer's own signer), and the one check of a standby certificate against its seal (9.6-01: an end entity, the seal's subject as its issuer, the seal's signature) that the maker, the host and the checker ask: `src/standbyCertificate.mjs` (`standbyCertificateFault`) | `test/standby.test.ts`: a certificate made, kept by the host, used for a copy that the checker reads; what it holds; each kind of signer; the edges of its times, names and serial; a renewal; each refusal |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | Clauses 9 and 10: security and privacy considerations (Part 0 principle E2). |
| v0 working draft | 30 November 2026 | First text, from what is built: the verdicts and the steps with their codes (clause 5), the three sets of test vectors and the legal reference's (clause 6), the VAT packs, how a case is judged, the signed report and the levels (clause 7), conformance (clause 8). Open: the Business Key's check, Level 2, a level's country packs, an issuer's end-to-end test. |
| v0 working draft | 1 December 2026 | Annex A: the receipt rules are a package of their own (`packages/receipt-rules`), with the receipt in words. |
| v0 working draft | 2 December 2026 | OBT-CHK-7.1-01 and the executive summary name the packs' second source of expected answers: the European Commission's own worked examples (the pack `eu-commission`). A threat row says what a call home would show the issuer (it said "who checks"). |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 3 December 2026 | Clause 6.5: the Business Key's claim vectors (`business-key-v0/vectors.json`) and OBT-CHK-6.5-01 and -02, as clause 6.1 is for the receipt. Annex A names the key check (`packages/receipt-rules`, `./key-check`) and its vectors. |
| v0 working draft | 3 December 2026 | Clause 6.5, the key's machine parts: each broken key copy breaks one rule only (some broke two). Where a copy breaks a row and a general rule, `rule` names the member's own row. `cases-expected.json` gives each first failure. OBT-CHK-6.5-02 says which rules have no copy (an issuer's rule, a step of the signed key). |
| v0 working draft | 3 December 2026 | Clause 6.5: a copy the schema refuses is refused at one member. The key vectors carry the issuer's own check (`issued_valid`, `issued_invalid`), and OBT-CHK-6.5-01 says how an issuer conforms on them. |
| v0 working draft | 3 December 2026 | A member name twice in one object (Part 3 OBT-RCP-5.1-09) is refused at the step that reads it: `parse` (`malformed`), `disclosures` (`bad_disclosure`) or `status` (`bad_status_list`), with three signed vectors (36 signed vectors). Clause 6.5 says a schema refusal at the same member of every `checked` entry counts as one member. |
| v0 working draft | 3 December 2026 | Clause 5.3: the Business Key's check, its steps and their codes (it was marked open in the scope). Clause 6.6: the signed Business Key vectors. OBT-CHK-8-01 says when a checker of Business Keys conforms. Annex A names the key checker, its rules bundle and its vectors. OBT-CHK-5.3-02 says what makes a key's check not complete (a failed holder step does not). The codes say what each one covers. A `crit` member, a digest twice and an `iss_reg_id` under a seal with no organizationIdentifier are refused for a receipt too. More key vectors, and references to Part 1, RFC 9901 and HAIP 1.0. |
| v0 working draft | 3 December 2026 | OBT-CHK-5.3-03: a Business Key whose status the checker did not read gets `do_not_rely`, never `valid` (clause 5.1's table and the `status` row say so; the key vector "a key whose list cannot be read" now expects it). A receipt is unchanged. Clause 7.1 describes `sources` as the packages check it: at least one item, each exactly `quote` and `ref`, `ref` a legal reference of Part 10's form (it said "the file that holds them", which no case carries). |
| v0 working draft | 3 December 2026 | OBT-CHK-5.3-03 also covers a key whose seal revocation was not checked (`do_not_rely`; the vector "no CRL covers the time of the check" now expects it), since a stolen seal key can sign a key and its status list alike. Clause 6.6: `key_digests`, each key's name as data. The executive summary says what a key's check has and lacks, and that the type metadata is fetched once. |
| v0 working draft | 3 December 2026 | The `status` step's codes `list_seal_revoked` (a list whose signer was revoked gives no status, Part 3 OBT-RCP-9.3-04) and `list_seal_not_checked` (a "valid" whose signer's revocation is not known: not a passed check). For a key both give `do_not_rely` (5.3-03). The vectors' `crl_at_distribution_point` input. New vectors: an older CRL given while the authority's own names the revocation, a list signed by a renewed seal and by a revoked renewed seal (receipts and keys), and a KB-JWT with a critical extension, with no `aud` or with no `nonce`. The vector "revoked after it sealed, with the stamp of its time" is now not complete: its status list was signed by the revoked seal. |
| v0 working draft | 3 December 2026 | 5.1's `valid` says that a status not read leaves `complete` false and `status` null. 7.1 says the VAT numbers in the cases are made up and that no decision turns on their digits. 6.2 and 6.6 hold a list signed by the seal's own key under a certificate from an authority on no list (refused), a compromise an older CRL names and a newer one dropped, and a hold released or still listed. |
| v0 working draft | 3 December 2026 | The checker reads the authority's CRL whenever it can fetch (clause 1 and 4.2 said the holder's first). A status list past its `exp` is `list_expired`, not read (it was `bad_status_list`, so an issuer's outage made every receipt `not_valid`). A CRL with an issuing distribution point counts for the certificates of its scope. `valid` is relied on only when `complete` is true, the time stamp and the document aside. An archived pack is kept as published, and a report counts only the published packs, by version and hash. |
| v0 working draft | 3 December 2026 | OBT-CHK-6.1-02 holds for every rule the claim rules apply. The claim vectors gain a broken copy that only its rule refuses for the rules that had none (BR-E-10, BR-IC-12, BR-E-01, OBT-PT-3-06, OBT-PT-3-11, OBT-RCP-5.3-01, 5.3-14, 5.5-12, 5.7-13) and for the Portuguese rules no copy named (OBT-PT-2-01, 2-05, 2-06, 2-07, 3-01, 4-01, OBT-RCP-5.3-07, 5.5-09). |
| v0 working draft | 3 December 2026 | Clause 1 and the introduction say what the vectors cover: every rule a checker applies (the claim rules by broken copies; the signature, chain, time stamp, revocation and status steps by their own vectors), not an issuer's own duties. The History row of OBT-CHK-6.1-02 says "every rule the claim rules apply". 6.2 names the new vectors (a renewed seal's origins, a stopped issuer's last list, a hold read in time order). |
| v0 working draft | 3 December 2026 | OBT-CHK-7.4-01: a report counts only as the record of whole runs (each pack once, every case of it once, the counts the results' own). A partial run is refused. 7.1: the numbers of every pack that is run fail their check digits, and an earlier version keeps its published numbers. |
| v0 working draft | 3 December 2026 | OBT-CHK-7.4-01 says what Level 1 is: the company's own signed word that it ran the published packs (a report cannot prove a run, since the packs and their answers are public). Level 2 checks the engine. An entry on an earlier version of the packs stays listed and is shown as one. |
| v0 working draft | 3 December 2026 | Clause 6.2 lists the vectors added for the revocation rule read after a seal expired (OBT-RCP-10-07), an invalidity date for another reason than a key compromise, each status value, a time stamp with more certificates than a checker reads and a receipt with a key binding JWT. It names the five codes no vector reaches, and the package's test holds the table and the vectors together. The introduction says no more than that. |
| v0 working draft | 3 December 2026 | The executive summary says that a checker's answer names eleven step ids for the nine steps. The introduction and clause 6.2 name the rule the reference checker does not apply yet (archive time stamps). Clause 6.2 lists the new vectors of OBT-RCP-10-07, one rule at a time, and of an expired seal with no time stamp. OBT-CHK-7.4-01 says what a listing does not see. |
| v0 working draft | 4 December 2026 | Clause 6.7: the approval record vectors (Part 2 clause 12) and OBT-CHK-6.7-01. |
| v0 working draft | 4 December 2026 | Clause 6.2: a vector for each rule of the chain and of OBT-RCP-10-04 and 10-07 that had none, each failing when that rule alone is taken out of the reference checker (the first: a link of `x5c` that the next certificate did not sign). The CRLs that may not count are read at the distribution point, where only their own fault keeps them out. `crl_at_distribution_point` is the authority's current CRL by default and `false` when the checker fetches none. The vectors follow Part 3's single reading of 10-07 and its rule for a revocation after `iat` with no time stamp, and the two rules no vector tests are named. Clause 6.6: a key whose seal's revocation cannot be read while its list signer's can. Clause 6.7: every code of the approval check, eight more vectors, and what the check does not read and why. OBT-CHK-7.4-01: the list of tested engines holds the members it names and no other, so no word beside an entry reads as OBT's. |
| v0 working draft | 4 December 2026 | Clause 6.8: the deal step vectors and the cleaner vectors of Part 11 (clause 9, Annex C), OBT-CHK-6.8-01 to -03. |
| v0 working draft | 4 December 2026 | Clause 6.9: the vectors of an Agent Permit the business signed (Part 2 clause 8.3), the steps of its check with their codes, OBT-CHK-6.9-01 and -02. |
| v0 working draft | 4 December 2026 | Clause 6.2: vectors for a seal under a revoked intermediate whose own revocation cannot be settled (not valid: the reference checker reads every certificate of the chain), for a stamp from an authority on no list and a hold after `iat` with no stamp (not checked); a revocation exactly at `iat` is named as having no vector yet. Clause 6.8: the inputs of a session's statement and of a delivery by a renewed key, and a result that says whether it made every row. Clause 6.8: the seven rules no vector can show, each with its reason. Clause 6.9: the four permit rules no vector can tell apart. Clause 6.9: `valid` needs the claim rules, the type metadata and the status, so a check without claim rules or type metadata is `do_not_rely`; the new code `cancelled_after`; the answer gives the KB-JWT's claims; a status list that is not well formed is `not_valid`, as the reference checker gives it; OBT-CHK-6.9-03 (only the act and holder steps may be not run beside a deal step). Clause 1: Present has no reference code or vectors in version 0. |
| v0 working draft | 5 December 2026 | 6.9: five words of the permit's schema are read again by the check (the form of `approval.time` now has a vector that tells them apart). |
| v0 working draft | 5 December 2026 | 6.9: the schema's bound of a date at the year 9999 is refused first by another rule, so no vector tells it apart. |
| v0 working draft | 5 December 2026 | Introduction and 6.2: the reference checker does not yet refuse a status list that lives more than two hours (Part 3 OBT-RCP-9.3-02). 6.9 names the four inputs the vectors also set (a key binding required, no claim rules, a status fetch that fails, none). 6.2: the reference checker does not make Part 10 OBT-REF-7-07. |
| v0 working draft | 5 December 2026 | 6.8: the part vectors (`fixtures/part-vectors.json`, Part 11 9-13): their inputs, `kept` among them, a code for each part, at least one part for each code, and what no vector tests (the host's part). 6.8-01: a kept `ok` is relied on as an `ok`. 6.8 names the real-key part note, the standing step among the inputs, and a third party with a record. 6.7: an approval of a part note (`bad_step`, the vectors, 6.7-01). |
| v0 working draft | 5 December 2026 | 6.2: a seal revoked after `iat` under an intermediate revoked before it, with no time stamp (the earliest revocation is compared with `iat`). The two-hour rule is applied to a permit's list, not yet to a receipt's or a key's (Introduction too), and a receipt's or a key's list with no `ttl` is not refused yet. 6.8: six words of the step schema stated twice, which no vector shows alone. 6.9: the check's own refusals have vectors run with no claim rules, the year-9999 bound has a vector, and the order of a permit's status list has two. 6.7: four rules of the approval check with no vector, and the bytes after the authenticator data's 37 that are not read. 6.9: a permit with `x5c` is read for its header (6.1-02). With no claim rules the check holds the dates and the agent's key itself. A digest is found at any depth, and a checker may refuse a payload nested deeper than it reads. |
| v0 working draft | 5 December 2026 | Foreword: the list of parts names Part 12, Track Record. |
| v0 working draft | 5 December 2026 | 4.2: the time of the check is an input, and a value that holds no time gives no verdict. Introduction and 6.2: the rules the reference checker does not apply yet are named in full (a receipt's archive time stamps; a `ttl`, an `exp` after the `iat` and the two hours of a receipt's or a key's status list). An expired list reads no answer (`list_expired`), and there is no claim on a later run of the fixtures. 6.8: nine words of the step schema stated twice (`parts` and `pay_to` added). The part vectors are a working minimum as clause 8.8.2 is. 6.9: the permit's dates and the agent's key are held whatever claim rules are given; `no_key` and `wrong_key` give `do_not_rely`; the vectors of the times of a permit's status list and of the order it is read in. |
| v0 working draft | 6 December 2026 | 6.10 (new): the vectors of a mandate (its form, the fixed check, the replay), what a checker of mandates, a replay checker and a replayable software that signs for a business must give; 8-05; Annex A names the reference code. |
| v0 working draft | 7 December 2026 | 6.10: the replay vectors also hold the checks a critical review added to Part 2 11.3-08 (a version changed between a check and its signing, a halt that keeps its approvers, the order of the versions, a fact after its check, a sent step with no `signed` entry); 6.10-02 maps codes as 6.10-01; 6.10-03 states the maker's two runs. 6.10: the mandate vectors also refuse a right operand not in its left operand's one form, an assignee that is not an ODRL Party, a constraint `uid` of another rule, and a rule and a constraint under one name; every mandate the check passes is valid ODRL 2.2 for an independent validator, offline (`mandateOdrl.test.ts`); no independent evaluator computes a mandate's answers, so the vectors hold them. |
| v1 working draft | 7 December 2026 | Version 1 of a deal step, a draft: 6.8 names the version 1 steps in `step-vectors.json` (one difference of 300 seconds between clocks for every vector; a step that passes names its `version`) and six new vector files (`got-vectors.json`, `deal-vectors.json`, `invoice-vectors.json`, `pay-to-vectors.json`, `deal-file-vectors.json`, `door-vectors.json`). 6.8 also says when a checker conforms to each (6.8-04 to 6.8-10), and a checker of version 0 only is held to the version 0 steps. Clause 1: the door file of Present has vectors. Annex A names the draft modules and their tests. |
| v0 working draft | 7 December 2026 | Clause 1 and 6.8: the vectors of Present (`present-vectors.json`, `receive-vectors.json`) and, as a version 1 draft, of the collection of steps (`collect-vectors.json`). 6.8-11 to 6.8-15: a receiver of calls, a caller, a receiver of deal steps, a door that gives steps, a collector. 6.8-10 and the table of the reference code name the three new modules. |
| v0 working draft | 7 December 2026 | 5.3: `parse` gains `key_binding`. 5.3-02: when the checker is told the place, a key in a place where Part 1 OBT-KEY-8-04 is not read has a `holder` step `not_run` that does not make the check not complete. The places: beside a deal step, beside an Agent Permit, in a parts file, beside a standing deal step. The KB-JWT's header is Part 3 OBT-RCP-8.3-01. 6.6: key vectors for the four places (58 to 73). 6.9: `anchor` gains `key_not_complete`. 6.9-01: a vector's key result is in the reference checker's form (232 permit vectors). Annex A: the places, `keyStepsNotMade`, `keyCheckGaps` and their tests. Present: a key result that says `valid` and is not complete for another step is `bad_key` (301 calls). |
| v0 working draft | 7 December 2026 | Erratum (Part 3 OBT-RCP-6.1-02, 9.3-01): the receipt's and the key's `header` refuse a member other than `typ`, `alg`, `x5c` and `iat` (`bad_header`), and a status list's header a member other than `alg`, `typ` and `x5c`, read before `exp` (`bad_status_list`). Annex A: the closed headers and their test. 6.8: the two real calls (`call-real-key.json`, `call-real-permit.json`). Vectors: receipt 124 to 129, key 73 to 76, permit 232 to 234. |
| v0 working draft | 7 December 2026 | 6.9: one permit vector as a card and as JSON. `spec/examples-in-text.mjs` makes it from the example files, so it never drifts from them. |
| v0 working draft | 7 December 2026 | 6.5: `issued_valid` holds a copy besides the example, a company of a State with no annex for keys and no tax identifier (Part 1 OBT-KEY-4-10). `issued_invalid` holds one more, the same company with no VAT number, EUID or LEI. |
| v0 working draft | 7 December 2026 | 5.2-05, new [SEC]: no fetch of a status list or a revocation list at an address that a credential of an unknown issuer names. Its `revocation` and `status` steps are `not_run`. The `status` rows of 5.2 and 5.3 say so. |
| v0 working draft | 7 December 2026 | 6.8-11: a receiver of calls asks its key check and its permit check only for a call that passes (3) (Part 4 6-01). `present-vectors.json` is made again (310 vectors, was 301). |
| v0 working draft | 7 December 2026 | 5.2, `binding`: `xml_unreadable` also for an envelope with more than one business document (Part 3 OBT-RCP-5.3-19). |
| v0 working draft | 7 December 2026 | 5.1 `do_not_rely`, 5.2 `revocation`, 5.3-03: a receipt whose seal's chain holds a certificate revoked from a time after its `iat`, with no trusted time stamp from before the revocation, is `do_not_rely` (step code `revoked_time_unproven`, new), never `valid`. Six receipt vectors move from `valid` to `do_not_rely`. |
| v0 working draft | 7 December 2026 | 5.2 `timestamp`: `stamp_expired` (new), a stamp whose authority's chain has ended by the current time, with no archive time stamp read, is not relied on (Part 3 OBT-RCP-7-10). 6.2: the reference checker reads its single stamp's chain at the current time. Archive time stamps are still not read. One new receipt vector. |
| v1 working draft | 7 December 2026 | 6.8, `invoice-vectors.json`: a vector's inputs may hold `sameBusiness`, the groups of key digests that the buyer's record names as one business (Part 11 OBT-TRM-8.3-09, 8.7-06). |
| v0 working draft | 7 December 2026 | 5.1 `do_not_rely`, 5.2 `header`: a receipt whose seal has expired, with no trusted time stamp in hand (`seal_expired`), is `do_not_rely`, never `valid` (Part 3 OBT-RCP-10-04). One receipt vector moves from `valid` to `do_not_rely`. |
| v0 working draft | 7 December 2026 | Clause 7.5 (new), the issuer test: the build it names, a test certification authority and a test issuer list, the receipt test set (documents in, receipts out), what each receipt passes, a revocation read back, the key test, the sealed report. 8-03: an issuer passes it and is listed; open until the set and the runner are published (7.5-08). Clause 7 is now "The VAT conformance packs and the issuer test". [5] is Part 5. |
| v0 working draft | 8 December 2026 | 5.2 `timestamp`: `stamp_revoked` and `stamp_not_checked` (new), a stamp whose chain is revoked, or not shown unrevoked now, is not relied on (Part 3 OBT-RCP-7-11). 6.2: the reference checker reads the stamp chain's CRLs, at most 8 CRLs in hand for the seal and the stamp together. 26 new receipt vectors. |
| v1 working draft | 8 December 2026 | 6.8: `refused-vectors.json` (refusal notes, Part 11 clause 7.2), and the fields a deal-file vector may hold (`holds`, `holdsNone`, `later`, `checks`, `expect.asked`). 6.8-14: a door gives `permits` where the vector has them. |
| v0 working draft | 8 December 2026 | 5.1 and 5.2: `corrected` is `do_not_rely`, code `status_corrected`. 5.4 (new): the check of a note's receipt with the receipt it corrects (`preceding_mismatch`, `preceding_absent`). |
| v0 working draft | 8 December 2026 | 5.3: the key step `listed_facts` (8-05, Part 1 10-01) after `claims`: `fact_not_listed`, or `not_run` with no facts given. |
| v0 working draft | 8 December 2026 | 5.5 (new): the codes of the reference reader of the signed issuer list, by Part 5 row and in its order. 7.5-05: the second run reads the two named receipts as revoked (invalid or withdrawn) from lists signed after the naming, with no two-hour wait. In the reader's order: `signer_expired` before `bad_signature`; `bad_list` also for a pointer in another form (8-02); a header that is not I-JSON is `bad_header`. |
| v0 working draft | 8 December 2026 | 7.5-03: the receipt test set is a set of SALES, each with an EN 16931 instance of its facts and what it decides (values from a pack case). The issuer issues its own document for each sale and hands the runner the document, the receipt and its time stamp (a receipt binds only the issuer's own document: Part 3 clause 1, 7-02). A credit note corrects an earlier sale of the set. 7.5-04: a receipt the set names as corrected passes with the status corrected and the check of 5.4-01. Claims are held to what the sale decides, never to the set's number or hash. 7.5-05: the other receipts read as in the first run. |
| v0 working draft | 8 December 2026 | 7.5-03: what a sale decides also holds the chargeable date of a payment on account, a credit note's amounts by their size, the region, and each VAT number on the document where the set states it. A refused sale names its rule (Part 3 clause 1, 4-02), and the issuer's refusal names the same. The facts are given (a check's answer stated as that check, 5.5-21). The runner holds the supply date, never the day of issue. The answers folder's format is `obt-issuer-test-answers/v0`. |
| v0 working draft | 8 December 2026 | 7.5: the address and the status list are on the origin of `iss`, and each time-stamp authority named is used. The two revoked receipts are picked by a SHA-256 of the first run, and the second run holds every receipt of the first. The report is the issuer's own statement, so the list operator runs both runs again on the issuer's answers folder and holds the time-stamp roots against the EU trusted lists. 7.5-08: the receipts' set and runner are published ([i.4]); the Business Key runner stays open. |
| v0 working draft | 8 December 2026 | 5.1-06 and 5.1-07 (new): `correct` is shown with the facts a party stated ("correct for the facts the seller stated"). A verdict word is never shown alone, and a key's `valid` never says it is the business the person meant. |
| v0 working draft | 8 December 2026 | 7.5-02 and 7.5-07: the test issuer list names the policies of the issuer's seals (the answers folder's `seal_policies`), and the report names them, so the list operator compares them with the authority's certificate policy. |
| v0 working draft | 8 December 2026 | 6.8-11: a receiver takes a nonce only once the call's signature and audience pass and its Business Key chains to the issuer list (as Part 4 6-03). 5.2: `seal_expired` is in the column "not run" (not checked, never failed, Part 3 10-04). 5.1-05: a checker also fetches the CRLs of the time stamp's chain (Part 3 7-11). |
| v0 working draft | 8 December 2026 | 6.2: the reader of a receipt's or a key's status list does not yet refuse a `ttl` above the list's life either (the reader of a permit's or a standing step's list does). The results give a list's `exp` and `ttl`, and `statusListUsable` says whether a kept list may still be relied on. |
| v0 working draft | 8 December 2026 | 6.2: the known gap of the receipt's and the key's status list reader is closed: every reader of a status list holds the time rules of Part 3 9.3-01 and 9.3-02, and the vectors cover each. |
| v0 working draft | 8 December 2026 | 5.2 and 5.3-03: a status list dated more than 300 seconds after the check is not read (`list_not_yet`, Part 3 9.3-02): no status for a receipt, `do_not_rely` for a key. |
| v0 working draft | 8 December 2026 | 6.9: a permit's `status` step also has `list_not_yet` (a list dated after the checker's clock, Part 2 9-03) and `permit_cancelled` (a cancel note, Part 2 9.1, version 1 draft). |
| v0 working draft | 9 December 2026 | 6.11 (new, informative): a test world. On a developer's own machine, the test kit [i.5] makes a Business Key whose holder key the developer holds, and a test agent with an Agent Permit. Its private keys stay in the world's own folder. It is no issuer and no second reference issuer, and no checker trusts it without the options it writes. It also holds a second made-up business (a shop), and signs a small deal, notes and a cancel note between them. |
| v0 working draft | 9 December 2026 | 6.10-02: a replay checker of version 1 also gives what each step rests on, the counts of each total and the notes that back no step (Part 2 11.3-11, version 1, draft); the vectors of the notes. |
| v0 working draft | 10 December 2026 | 6.11: the test kit also makes a test mandate export that the reference replay reads as `ok`, and one with an approval left out that it reads as `breach`. 6.11 also says what marks a test export. |
| v0 working draft | 11 December 2026 | The call proof's digest is `obt.call` (Part 4 4.1-03). A receiver reads it with `callNamedBy`. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind: design, waits, build or country (Part 0). |
| v0 working draft | 12 December 2026 | Clause 5.2 and the key's steps: the `disclosures` step names the refusals of Part 3 8.2 step 5 (a digest or a disclosure at a place 6.3-01 does not name, a party's `tax_id` in clear, a disclosed name that is no text). The `claims` step refuses a key or a receipt outside its two levels with no rules given too. Receipt vectors of the two levels and the hidden members. 8-03: only the runner of the Business Key test is not published (the receipt test set is). |
| v0 working draft | 13 December 2026 | 6.2 and 6.9: a checker finds a digest at any depth up to 64 and refuses a payload nested deeper, at that same depth (Part 0 clause 9.1), not at the depth its program can read (6.9 said a checker may refuse it, with the same verdict). |
| v0 working draft | 13 December 2026 | 5.4 and 6.8 name the vector files of the note and its corrected document (`preceding-vectors.json`), of cancel notes (`cancel-vectors.json`) and of payment notes (`payment-vectors.json`); clause 6 names the I-JSON table (`i-json-vectors.json`). |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | 5.2-04 lists the reference checker's new bounds: the claims of one document up to 10,000 values (read before the schema, whose check of many refused members costs the square of their count), an answer of at most 64 failures and a count of the rest, at most 8 revocation lists given and 10 fetched, and an XML document of at most 32 MiB and 1,000,000 nodes, its namespace names absolute URIs of at most 2,048 characters, its canonical form at most 134,217,728 characters. |
| v0 working draft | 13 December 2026 | 5.2-04: a receipt's claims up to 100,000 values (its schema allows 256 decisions); the key's `disclosures` step reads Part 1 OBT-KEY-6.2-01 in the place of Part 3 OBT-RCP-6.3-01; both `disclosures` steps name the depth of Part 0 clause 9.1. |
| v0 working draft | 13 December 2026 | OBT-CHK-5.2-04: the canonical form of an XML document is also at most 16 characters for each byte of the file. A real invoice grows two to three times; a small file made to grow (one long namespace name written on many elements) is refused before its form is one text. The reference checker: the rules' answer of a step, a mandate and a mandate export is held to its form; rules that throw are refused in fixed words; the file in hand is read once, at the top of a check. |
| v0 working draft | 13 December 2026 | Editorial: 6.7 lists the four things the approval check does not read (it said three); clause 6.9 names Part 0 clause 9.1 for the depth every checker refuses; OBT-CHK-7.5-03 says that the sale states what it decides and that the sale's receipt states a check. No rule changed. |
| v0 working draft | 14 December 2026 | 5.2-04: the reference checker also bounds, in the claims of one document, the entries of one list (1,024), the members of one object (1,024), the characters (UTF-16 code units) of all texts and member names together (1,048,576) and the depth (64, Part 0 clause 9.1); a larger input is refused before the schema runs. Before, a receipt inside the value bound could take over a minute in the schema's check. |
| v0 working draft | 14 December 2026 | OBT-CHK-5.1-04: a receipt or a Business Key is `do_not_rely`, never `valid`, if its check missed any step but the time stamp and the binding (for a key, the holder step). That is a check with no claim rules, no type metadata, no status read, or a revocation not checked. The same already held for an Agent Permit (clause 6.9). The rule said only that a `valid` for an incomplete check names the steps that did not run. So a receipt checked with no rules, no type metadata and no status read was `valid`. Part 3 clause 8.2 already said that a relying party relies only when every other step is made. 5.1's table, 5.3-03 and a line under each step table (5.2, 5.3) say the same. The reference checker answers so, and the vectors that leave out one of those steps expect `do_not_rely`. |
| v0 working draft | 15 December 2026 | Editorial: the introduction says that only a receipt's archive time stamps are not applied by the reference checker yet. It said the same of the three rules of a receipt's or a key's status list (a `ttl`, an `exp` after the `iat`, two hours at most between them). Clause 6.2 says each reader applies them. |
| v0 working draft | 15 December 2026 | 7.1: a pack for Spain, `es` (Part 7-ES clause 1). It holds the rates of the Ley del IVA and the conditions of its items, its exemptions, where a service is placed, and when the customer is liable. |
| v0 working draft | 16 December 2026 | 6.10: a fourth vector file, `authzen-vectors.json` (version 1, draft), for the check as an AuthZEN decision point (Part 2 clause 11.4). It holds requests, the times of a check and of a step's close, decisions, and outcomes that get none. OBT-CHK-6.10-05 (new) says when a decision point conforms. 6.10-04 asks a vector for a new rule of 11.4 too, and only for a rule that the reference code computes. Annex A names its reference code. |
| v0 working draft | 16 December 2026 | 6.10: `authzen-vectors.json` gets `sequences`, the whole decision point on a record call after call, with the replay's verdict at the end, and the size limits of Part 2 11.4-08. Also a seeded random test of the decision point. 6.10-05 asks a decision point for the answers of each sequence. Annex A names `decideAuthzen` and `authzenRequestOf`. |
| v0 working draft | 16 December 2026 | 6.10: in each vector that sets an item aside, `mandate-replay-vectors.json` gives what the replay set aside (`set_aside`, Part 2 11.3-12). It holds exports with an entry, a kept step, a step not sent or an approval record set aside, judged step by step (`bad_entry`, `not_checked`). It also holds the refusals of a whole record that remain. `authzen-vectors.json` gets two sequences, for `bad_entry` and `total_unknown` (Part 2 11.4-08). |
| v0 working draft | 16 December 2026 | 6.10: replay vectors of records from a start (`start`, Part 2 11.3-06, 11.3-08) and of a start under a version while a later one was approved. Others are of an approval object that is no base64url, and of the 300 seconds before a step's `iat` (11.3-04). Sequences of the monthly naming of the version in force, the `start` the decision point gives, a call on the record from it, and the starts that get 500 (11.4-12). Also sequences of the end of a hold (11.4-07) and of a check set aside for a step not held. The random test compares the whole record and the record from a start, with only the kept steps 11.4-12 asks for. |
| v0 working draft | 17 December 2026 | 6.10: replay vectors of versions widened in one touch (Part 2 12-12, 11.3-08 (4)). Each way a version can differ from the one that 12-12 makes is `bad_mandate`. The ways are another rule or member changed, a prohibition added, the `uid` kept, two permissions added, a permission that ended kept, and the asking permission's limits dropped or passed. Other ways are another kind, side, currency, signer or end, a duty kept, and a permission that 12-12 does not pick. So are a check that did not ask that approver and a check under an earlier version. The version that 12-12 makes is read, with a permission that ended taken out, a total the approver chose, and a second record on the same object. A version whose check the export does not hold is not judged. An approval object that names the step with two versions is `bad_mandate` from any start. A one touch of a version whose step was checked under an earlier version is `bad_mandate`, also from a start before the version it replaces comes into force. A one touch whose step is checked again after its approval is `ok`, and `not_checked` from a start after the approval, also when the approval's `time` is after its `approved` entry. A one touch with no `approved` entry for its step is `bad_mandate`, also when the step lapsed, and from a start before a fact of the step. A version in force at the start whose step's `iat` is more than 300 seconds after the start is `bad_mandate`. A first version named with a step is `bad_mandate`, whole and from a start. An approval record that passes 12-07 for no version is no one touch. A second one-touch object over the same step and version, received after the version came into force, is `ok`. This holds whether it is kept or has an `approved` entry after the step's `signed` entry (which the software does not log, 11.3-04). An object that names the version with another step needs an `approved` entry of its own. A one touch whose first `approved` entry, or whose step's latest check before it, is set aside is `bad_mandate`. A version that answers `ask` for its step is `bad_mandate`, also from a start before the month of its check, and `not_checked` from a start in that month. A fact of the step after the version's `mandate` entry places every check and `approved` entry of the step in the export. So a one touch with no `approved` entry, or with its `approved` entry before every check, is `bad_mandate`, also from a start. The second approver's object over the same step and version, received after the version came into force, is `ok`, kept or with such an entry. An `approved` entry before the first one for the version that names an object the export lacks, or whose `approval` cannot be read, is `bad_mandate`. An `approved` entry logged after its step lapsed is `bad_mandate`, also from a start between the check and the lapse, and `ok` from a start after the lapse. A one touch from a check under a plain later version, its fact logged with its first check, is `not_checked`. The same holds from a start at most 300 seconds before the step's `iat`. A one touch after an approval of its step alone is `ok`, and `bad_mandate` when the export leaves that approval out. From the version's `mandate` entry, an `approved` entry after the step's `signed` entry, which the software does not log, is `breach` (11.3-08 (8)). So is an `approved` entry of a plain approval after it, from a start between them (11.3-04). A seeded property test of one touch (`test/oneTouchProperties.test.ts`) checks the replay and the decision point on many small records against the text. This covers the gap of 11.3-08 (4) and its remedy. The test also checks its own reading of that gap on hand-made records. `authzen-vectors.json` gets a sequence where such a version stops the decision point. In another, the step of a one touch lapses after its `approved` entry, its version comes into force, and a record from a start after it is decided. In another, the step lapses while its version waits, and a record from a start after it is decided, unless it gives the step. In another, a held step that only a waiting version names, or only approval records passing 12-07 for no version in force, gives 500 from a start after its check. In another, a second one-touch object, received after the version came into force, by the owner or by the second approver, leaves the decision point deciding. In another, an object that arrives after its step lapsed gets no `approved` entry, and its version, put in force anyway, stops the decision point. In the last, a PEP asks again about a signed step, with an approval or with none, and the decision point writes nothing and offers no access request. The table of Annex A names `wideningFaultOf`. |
| v0 working draft | 17 December 2026 | 6.10: replay vectors with `bad_mandate` for an export of one deal without the step a version was widened with. The same for a second approval object naming the version with another step, and for a new permission named as a rule it replaces. `bad_entry` for a signed step that the export does not keep or lists in `not_sent`. `breach` for an `ask` whose approval object is not I-JSON. `bad_export` for an approval object or a version text that is no base64url, whatever comes after it. `breach` for a step near a start, checked after it and sent with no `signed` entry. The same for a `no` signed under the version a start names while a later one was approved before it. `breach`, `not_checked` and `fact_mismatch` for an accept of a step the export lacks. Closing vectors of a standing step with a close shown before its `until`, and of an accept of an offer. The body names the one-touch vectors, `no_rules` and the mandate files the ODRL test reads. The `how` of the replay vectors and the `about` of the AuthZEN vectors describe `set_aside`, `start`, `closes` and the members of a call. 6.10-02 asks for `set_aside`, `start` and `first_approvers`; 6.10-04 names the editors; 8-05 names 6.10-05. |
| v0 working draft | 17 December 2026 | The OBT standby key (Part 3 clause 9.6). The status step's `as_of_last_list`: a receipt's or a key's status, valid as of the stop, with the answer's `statusAsOf`. That status is read from a list that the standby key signed, or from the issuer's own list of before the stop. A key's `issuer_stopped`: `do_not_rely` 7 days after the stop, or for a key issued or sealed after it. The lists that are `bad_status_list`: one that the standby key signed that Part 3 OBT-RCP-9.6-03 does not let a checker read. So is a list that the issuer signed after its stop, or with a seal certificate that begins after it. 5.5: `standbyAt` gives the checker's option `standby`, for one kind: the standby key and the issuers that have stopped (Part 5 OBT-REG-5-07). |
| v0 working draft | 17 December 2026 | 5.5: the reference checker's option `issuerList` (the list that `readIssuerList` answered), the one to use: the checker takes every set of anchors from it at one time (a trusted time stamp's time, or now, never a time the receipt states), the stops, and the services withdrawn since that time (`withdrawnAt`). 5.2 `status`: `issuer_withdrawn` (new, for receipts and keys), the service that vouches for the receipt or the key was withdrawn after its seal certificate began, and the chain reaches that service, at a stamp's time, now after a new grant, or through a stop (Part 5 OBT-REG-6-04): no status is read, and the verdict is `do_not_rely`; while the service is withdrawn, a receipt with no stamp or a key is `unknown_issuer`. 5.2 `header`: a receipt whose seal has expired, with no trusted time stamp, whose chain reaches no authority of now is `unknown_issuer`, never `bad_chain`. 5.2 `status`: `list_seal_revoked` also for a list whose seal certificate began before a withdrawal of the service that vouches for it (Part 3 OBT-RCP-9.3-04). 5.5: one set of anchors, and a stop given with no withdrawals, show no withdrawal: one set does not conform. Receipt and key vectors that name an issuer list (`issuer_list`); issuer-list vectors for a withdrawal. Annex A: the OBT host's upload checks (a new row), with the codes of their answers, which a test holds to the host's source (`test/hostCodes.test.ts`). With the option `issuerList`, the host reads the chain of the signer of an upload as a checker does, against the anchors of now, and refuses a seal certificate that began before a withdrawal of a service of its issuer whose authority is on its chain, which is at least each that a checker refuses (`403 issuer_withdrawn`, Part 3 OBT-RCP-9.5-02), and a permit list under `permits/` is 1 bit per entry (`listBitsOf`; the host had refused each issuer's permit list). |
| v0 working draft | 18 December 2026 | Annex A: the issuer's standby certificate (`makeStandbyCertificate`, `packages/obt-checker/src/standby.mjs`). Also the single check of a standby certificate against its seal, asked by the maker, the host and the checker (`standbyCertificateFault`, Part 3 OBT-RCP-9.6-01). |
| v0 working draft | 18 December 2026 | 6.9: a line that points to the examples page (`obt-examples.md`), where the reference checker answers for each file of one made-up sale. |
| v0 working draft | 18 December 2026 | Annex A: the OBT host's row names `listsToKeep` (the lists that the host keeps at an address). The host keeps them so that a copy takes the newest list dated at or before a stop (Part 3 OBT-RCP-9.6-05). The row also names `listIssueDateTimeOf` and `statedStopsOf` of `src/issuerList.mjs`. |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 19 December 2026 | Clause 7.1: the pack `de` (Germany). It holds where a service and where goods are placed, the €10 000 limit, the general rate, exports and intra-Community supplies, when the customer is liable, and the small-business rule. Each case quotes the words of the Umsatzsteuergesetz it rests on. Germany has no country annex, so its cases use the shared words only. |
| v0 working draft | 19 December 2026 | 7.1: a pack for France, `fr`. It holds the standard rate of the Code général des impôts, where a service and goods are placed, the €10 000 threshold, when the customer is liable, exports and intra-Community supplies, the Union OSS, and the franchise en base. Its cases cite the Directive's articles and quote the CGI's words. |
| v0 working draft | 19 December 2026 | 7.5-09 (new): the issuer test reads the standby certificate of each seal that signs the issuer's test status lists (Part 3 OBT-RCP-9.6-01), as the OBT host reads an upload of it (Part 3 OBT-RCP-9.6-08). The test issuer list names a test standby key, whose certificate ends on 31 December 2036. The answers folder gives the files (`standby`), and an answers file without them is now refused (the answers format stays v0). 7.5-07: the report holds the result of that check, and the issuer passes only with it. |
| v0 working draft | 19 December 2026 | Issuer list codes: `rolled_back` also names a list dated before the newest list read before, for a checker that keeps that date (Part 5 OBT-REG-5-03). The issuer list vectors give that date as a new input, with seven vectors and one own error. |
| v0 working draft | 20 December 2026 | 7.5-03: a sale also states whether the buyer drew up the document (Part 3 OBT-RCP-5.3-23, self-billing). In the test set, the self-billed invoice gets a receipt. It is a service to a Lisbon business that draws up the invoice itself (a new case, `pt-038`, of the pack `pt`). The sale that gets no receipt is now a corrected invoice (384), a type that Part 3 clause 1 does not cover. The sale that Germany's invoicing rules govern leaves the set: its receipt names an article of German law (Part 3 OBT-RCP-5.5-17), and the VAT packs give none. The set names that sale in what it leaves out. |
| v0 working draft | 20 December 2026 | Words only. 7.1: the pack `de` no longer says that Germany has no country annex (it has one, Part 7 Annex DE). The pack's row also names the €10 000 threshold with the `fr` row's word (it said "limit"). 7.5-08 names the standby check and the test standby key of 7.5-09 among what the package holds. |
| v0 working draft | 20 December 2026 | 7.1: a published pack file never changes, so the changes made after the release of 18 December 2026 are new versions. They are `eu-core` 2026.6 and `eu-commission` 2026.6 (a sale the €10 000 threshold keeps in the seller's State also expects Art. 59c(1)), and `pt` 2026.6 (the case `pt-038` of 7.5-03). `eu-core` 2026.5, `eu-commission` 2026.5 and `pt` 2026.4 stay as they were published. In `eu-core` 2026.6, eu-core-004 also quotes Art. 45, and eu-core-021 states who transports the goods. The row of `de` says why its cases use the shared words only: the packs have no German fact words yet. |
| v0 working draft | 20 December 2026 | 7.5-03: while OBT is a version 0 draft, the set of version 0.1 may change in place. It has changed since its first publication, with no new version. The answers and the report name the set by its SHA-256, so a run never reads answers made for other bytes. |
| v0 working draft | 20 December 2026 | Editorial: plainer words in the text added since 18 December 2026; no rule changed. |
| v0 working draft | 20 December 2026 | 5.3-02: version 1 (draft), the place of a copy of a note (Part 4 OBT-PRS-5.1-12, the option `beside`: `copy`), and the place of a key as issued, in the issuer test (`issued`). A key carries no KB-JWT in either. 7.5-06: the Business Key test is complete. The issuer makes two keys of its own business, which its seal's `organizationIdentifier` names (`VAT` or `NTR` only, Part 5 Table 2). A key's `iss_reg_id` is as Part 3 OBT-RCP-5.2-02 asks with the issuer's own seal. The answers say whether that seal is qualified (a seal that is not qualified is in the `VAT` form). The answers name the identifiers of the issuer's business, among them the seal's (`vat_id` for `VAT`, `euid` for `NTR`). Each key states exactly those identifiers, the seal's country and the issuer's name (`business.lei`: a GLEIF jurisdiction of that country). Each key states exactly the facts the issuer asks to be listed for, among them the members that every key states. A listed fact held back fails the key, and an issuer applies only for facts its own business can state. Each key states `iss`. Both keys are issued at most one day before the first run, each with its own JWT, place on a status list and holder key, in an answers folder `obt-issuer-test-key-answers/v0`. Each key is checked as issued, with a test list that names the facts applied for, and against VIES and GLEIF where they answer. Each list is read once in a run. For the second run, one of the two is named and cancelled. The answers also give a standby certificate for each seal that signs the issuer's test status lists of keys. As for receipts, the first run of keys holds the standby check (7.5-09), and an issuer of keys passes only when that check passes (7.5-07). The sentence that held each fact's `as_of` within its freshness goes. The checker's `valid` holds each `as_of` against the key's `iat` (Part 1 OBT-KEY-5.5-02), and the key is issued at most one day before the run. 7.5-05: a list's `iat` is the issuer's own statement. It shows that the issuer revokes and serves such a list, not when it signed it. 7.5-07: the list operator runs both runs on a new answers folder that the issuer makes for that run, with its own copy of the type metadata. The issuer's own folder holds revoked receipts or a cancelled key. The list operator checks the folder's issuer, build, facts and identifiers against the application and the issuer's own seal certificate, since the issuer makes its own test authority. 7.5-01: the build of a Business Key issuer is its software's name and version. 7.5-07: the test set and the time-stamp roots are for receipts. 7.5-08 and 8-03: the runner of the Business Key test is built, in `@openbusinesstrust/issuer-test` (the open point is closed). The `parse` row of clause 5.2 names the two new places of `key_binding`. 8-03: for each kind it issues, an issuer passes the issuer test and is on the issuer list. The conditions of the engine and of each receipt are for receipts only, as an issuer of Business Keys has no engine. |
| v0 working draft | 21 December 2026 | 7.1: `eu-core` 2026.7, after the release of 20 December 2026. The case `eu-core-007` states the kind of the supply that the agent arranges (`underlying_supply_rule` `immovable_property`), so a checker can rule out the exemption of Directive Art. 153. The case `eu-core-017` states that the goods stay in the Community, with the new fact word `goods_exported` (false), so a checker can rule out the export limb of Art. 146(1)(e): an arrival in a Member State does not rule out a transport directly connected with an export. `eu-core` 2026.6 stays as published, at its address and in archive/. |
| v0 working draft | 28 December 2026 | 7.5-06 numbers the conditions under which a key passes, and splits the condition of the public sources in two: (6) the source gives an answer (for GLEIF, the LEI's two statuses, or that it holds no such LEI), (7) the fact holds as the source answers it. A source that gives no answer fails (6) alone: (4) and (7) then leave out what it would answer (it failed the condition of the fact that it answers, and GLEIF's also the issuer's own identifiers). The key fails in that run, as before. (4) names GLEIF's jurisdiction, which the rule stated above the conditions. The runner reads a source that gives no answer up to 3 times more, at least 60 seconds apart (it read each source once for a key). 7.5-07: the report gives condition (6) as a check of its own, so that a run that fails only (6) shows it. Condition (8) names the first run (it said "the run": a key is not held to its age in the second run). |
| v0 working draft | 28 December 2026 | 7.5-07: the list operator also runs both runs itself for each test again that Part 5 OBT-REG-6-05 asks (it said so only before a listing). For such a test, it checks the build against the one that the issuer states that it runs at that time, not against the application. 7.5-01 points to Part 5 OBT-REG-6-05 for when the test is passed again. The list operator names to the issuer the time of its first run (a day and an hour, UTC) at least 7 days before it, or a nearer time that the issuer asks for. The issuer makes the folder and hands it over in the 6 hours before that time, and the list operator starts within 12 hours after it (it said only that the issuer issues each document on the day of that run, which no one named, and each key at most one day before it). 7.5-03 points to that window for the list operator's first run. With the receipts or the key that its first run names, the list operator names the time of its second run, at least 24 hours and at most 7 days after that run ends; the issuer revokes or cancels before that time, and serves a current status list that shows it from then until the second run ends; the list operator starts its second run within 12 hours after it (it set no time for the second run). When the list operator misses a run, it names a new time at once, counted from when it names it: 7 to 30 days ahead for a first run, which needs a new folder, and 24 hours to 7 days ahead for a second run, or nearer at the issuer's ask, also more than 30 days after an ask; the missed run is no test that the issuer fails and counts as no new ask, and it is logged and may be reviewed (it said nothing of a missed run). |
| v0 working draft | 28 December 2026 | 7.1: every case of a transport of goods, or of an activity ancillary to it (the rules `goods_transport`, `goods_transport_intra_eu` and `ancillary_transport`), states `goods_exported`, whether the goods leave the Community, so a checker can rule Directive Art. 146(1)(e) in or out. The rule binds the versions that are run. An earlier version as published keeps the rules it was published under, so its file still passes. `de` 2026.7 (`de-015`, Berlin to Vienna) and `fr` 2026.7 (`fr-015`, Paris to Brussels) state it, `false`. `eu-core` 2026.8: the case `eu-core-007` also rests on Implementing Regulation (EU) No 282/2011 Art. 30 (an intermediary acting in the name and on behalf of the provider of the service, here the hotel, is one of Art. 46) and Art. 31(b) (the intermediation in hotel accommodation for a non-taxable person falls within Art. 46). `de` 2026.6, `fr` 2026.6 and `eu-core` 2026.7 stay as published, at their addresses and in archive/. A case that tests that an engine asks for the fact (`expect.outcome` `not_decided`) is exempt from that rule. 7.1 also says that a version is checked by the rules of the package it was published under. |
| v0 working draft | 29 December 2026 | Editorial: reference [i.1] names the checker's `REFERENCE.md`, which now maps each step to its code (it named its `README.md`); no rule changed. |
| v0 working draft | 30 December 2026 | 7.1: `de` 2026.8 and `fr` 2026.8. The cases `de-015` and `fr-015` also say why the Directive's exemptions of a transport connected with an export or an import do not apply (UStG § 4 Nr. 3 Satz 1 Buchst. a; CGI art. 262, I, 1° and 2°), each with the sources it quotes. `de` 2026.7 and `fr` 2026.7 stay as published, at their addresses and in archive/. No clause changes, and two checks of the package do: an intermediary that arranges a transport of goods states `goods_exported`, as Art. 153 turns on it; and the check of a listed report holds its run time to the first day the published bytes of each pack it names existed, which the package pins for every version. |
