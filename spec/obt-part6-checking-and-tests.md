# OBT Part 6: Checking and tests

**Version:** v0 working draft, 5 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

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

- A checker answers one question about a receipt: may I rely on it? It gives one of four answers.
- It takes the nine steps of Part 3 clause 8.2, in order, and stops at the first step that fails. Its answer names
  eleven step ids: step 4 is reported as the time stamp and the revocation, step 5 as the disclosures and the claims.
- A Business Key is checked by the steps of Part 1 clause 8.2: like a receipt, but with no time stamp and no document,
  and with one more step, the holder's key binding. A key whose status or seal revocation could not be read is not
  relied on.
- It needs the network only for the status list, the type metadata once, and the certification authority's revocation
  list (always read at the certificate's distribution point when the checker can fetch, beside any the holder gives).
  It never asks the issuer.
- The checker's rules have test vectors as plain data files: each rule of the claims a broken copy that only it
  refuses, and every code a step can answer a vector that reaches it, but for five that clause 6.2 names with the
  reason. A checker in any language tests itself against them. An issuer's own duties (how it issues, keeps and serves)
  are its own to test.
- A VAT engine is tested with public case packs. Each case's answer comes from the law, or from the European
  Commission's own published examples, never from an engine's answer.
- The engine's maker runs the packs and signs the report. OBT lists the engine when the report passes.
- A report gives counts for each pack. It never gives one number for an engine.

## Introduction

A receipt is only worth what a check of it proves. Part 3 defines the receipt and the steps of its check. This part
makes the check testable: it states what each step can answer, gives the vectors a checker runs, and says when a
checker, a VAT engine or an issuer conforms. Everything here is built, and every rule a checker applies has a test that
fails when the code and the text part (most of them a vector; clause 6.2 names the few that are tested otherwise or
that no input can show, and the rules the reference checker does not apply yet: a receipt's archive time stamps (Part 3
OBT-RCP-7-10 and 10-04), and three rules of a receipt's or a key's status list (a `ttl`, an `exp` after the `iat`, and
two hours at most between them, Part 3 OBT-RCP-9.3-01 and 9.3-02), which its reader of a permit's list applies, clause
6.9).

## 1 Scope

The present document specifies:

- the answers of a receipt check (the verdict and its completeness), and the outcomes of each step with their codes
  (clause 5);
- the check of a Business Key (Part 1 clause 8.2): its steps and their codes (clause 5.3);
- the test vectors of the receipt's claims, of signed receipts and of the e-invoice binding, of the Business Key's
  claims and of signed Business Keys, of approval records, of deal steps and of Agent Permits, and when a checker
  conforms to them (clause 6);
- the VAT conformance packs, how a case is judged, the signed report and the levels of a listed engine (clause 7);
- the conformance of a checker, a VAT engine and an issuer (clause 8).

It does not specify the receipt (Part 3), the Business Key (Part 1), the country rules (Part 7) or the legal reference
(Part 10). Who may say "OBT conformant" is Part 9. Present (Part 4) has no reference code and no test vectors in
version 0: no clause of the present document tests its rules.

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

### 2.2 Informative references

- [i.1] The reference checker: `packages/obt-checker` (its `README.md` maps each step to its code).
- [i.2] The VAT conformance packs and their runner: `packages/obt-vat-conformance` (its `README.md` gives the fact
  words and the adapter; `ENDPOINT.md` the live endpoint of Level 2).
- [i.3] LexPin v0's test vectors (`https://github.com/lexpin-standard/lexpin/blob/main/vectors/legal-reference-vectors.json`),
  for a checker that reads the optional `ref` of a `law` entry (Part 3 OBT-RCP-5.5-37, Part 10).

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

An input that is not given makes its step "not run" (clause 5.1). A check is then not complete, and says so. The time
of the check is the one exception: it is always there, and a value that holds no time (a date the caller could not
read) is never taken as one, since every comparison with it would pass. A checker gives no verdict for it: the
reference checker throws a TypeError, in the check of a receipt, a Business Key and a permit as in the check of a step
(clause 6.8), and the package's test `test/now.test.ts` holds it.

## 5 The receipt check

### 5.1 The verdict

| Verdict | It means | A relying party |
| --- | --- | --- |
| `valid` | Every step that ran passed, the chain reaches the OBT issuer list, and no status other than valid was read. A status that was not read, or whose list signer's revocation is not known, leaves `complete` false and `status` null (5.3-03 says when a key is still `do_not_rely`). | May rely on the receipt when `complete` is true, or when the only steps not made are the time stamp (none at hand yet: the chain was checked at the time of the check) and the document (none in hand). Otherwise it does not rely until the missing step is made (Part 3 clause 8.2). |
| `unknown_issuer` | Every step that ran passed, but the chain does not reach the OBT issuer list. | Is told "signed by an unknown issuer", never "valid" (Part 3 OBT-RCP-8-02). |
| `do_not_rely` | The receipt is sound, but its status is not valid: invalid, suspended, withdrawn, replaced, or a value the checker does not know. For a Business Key, also a status or a seal revocation the checker did not read (5.3-03). | Does not rely on it. A withdrawn receipt's document still stands until a note corrects it. |
| `not_valid` | A step failed. | Does not rely on it. |

| Id | Requirement |
| --- | --- |
| OBT-CHK-5.1-01 | A checker shall give exactly one of the four verdicts. |
| OBT-CHK-5.1-02 | A checker shall stop at the first step that fails (clause 5.2, or 5.3 for a Business Key, "stops"), and give `not_valid`. |
| OBT-CHK-5.1-03 | A checker shall say whether the check is complete: every step of clause 5.2 (5.3 for a Business Key) run, none "not run". A check without the time stamp, the status list or the document is not complete. |
| OBT-CHK-5.1-04 | A checker shall not show `valid` for an incomplete check without saying which steps did not run. |
| OBT-CHK-5.1-05 | A checker shall not contact the issuer (Part 3 OBT-RCP-8-01). It fetches only the status list, a CRL and, once, the type metadata. |

### 5.2 The steps and their codes

Each step has one of three results: passed, failed, or not run (the reference checker writes `ok` as true, false or
null). The codes are the reference checker's [i.1]. Clause 6.2 makes the verdict and its completeness normative; a
checker should use these codes for its steps, and may add its own words.

| Step | Part 3 clause 8.2 | Passed | Failed, and the check stops | Failed, and the check goes on | Not run |
| --- | --- | --- | --- | --- | --- |
| `parse` | 1 | `ok` | `key_binding` (a receipt carries no key binding JWT), `malformed` (also a member name twice in one object, Part 3 OBT-RCP-5.1-09) | - | - |
| `header` | 2 | `ok` | `bad_header` (`typ`, `alg`, `x5c`, the header's `iat` not the claims', or a `crit` member: RFC 7515 4.1.11), `bad_certificate`, `bad_chain` | `unknown_issuer` (the chain does not reach the issuer list), `seal_expired` (a certificate of the chain has expired and no trusted time stamp is in hand; the chain holds at the receipt's `iat`: Part 3 OBT-RCP-10-04) | - |
| `signature` | 3 | `ok` | `bad_signature`, `iss_not_bound` (`iss` or `iss_reg_id` not the certificate's) | - | - |
| `timestamp` | 4 | `ok` | `bad_timestamp` | - | `not_run` (none given), `unknown_tsa`, `unsupported_timestamp` (the chain is then checked at the current time) |
| `revocation` | 4 (10-07) | `ok` | `seal_revoked` | - | `not_run` (an unknown issuer), `not_checked` (no CRL covers the time) |
| `disclosures` | 5 | `ok` | `bad_disclosure` (also a member name twice in one object, Part 3 OBT-RCP-5.1-09; a digest twice, disclosed or not, RFC 9901 clause 7.1) | - | - |
| `claims` | 5 | `ok` | `bad_claims` (the first reasons of the receipt rules) | - | `not_run` (no rules given) |
| `type` | 6 | `ok` | `bad_type` | - | `not_run` (no type metadata given) |
| `time` | 7 | `ok` | `out_of_time` (`nbf`, `exp`) | - | - |
| `status` | 8 | `ok` | `no_status`, `bad_status_list` (also a member name twice in one object of the token, Part 3 OBT-RCP-5.1-09) | `status_invalid`, `status_suspended`, `status_withdrawn`, `status_replaced`, `status_unknown` (the verdict is then `do_not_rely`) | `not_run`, `unreachable`, `list_seal_revoked` (the list's signer was revoked: its answer is not used, Part 3 OBT-RCP-9.3-04), `list_seal_not_checked` ("valid", but whether the list's signer was revoked is not known), `list_expired` (the list's `exp` has passed: the issuer's list is out of date, and its answer is not read) |
| `binding` | 9 | `ok` | `other_document`, `einvoice_mismatch`, `xml_unreadable`, `gobl_rules_off` | - | `not_run` (no document given), `gobl_unconfirmed` (the envelope names the receipt; its body is not confirmed) |

| Id | Requirement |
| --- | --- |
| OBT-CHK-5.2-01 | A checker shall take the steps in the order of the table. A step that needs an earlier step's result (the chain, the claims) shall not run before it. |
| OBT-CHK-5.2-02 | A checker shall read the time stamp before it checks the chain, and check the chain at the time-stamp time when the stamp is good and its TSA trusted (Part 3 OBT-RCP-10-04). With no good stamp from a trusted TSA it checks the chain at the current time, and the `timestamp` step is not run. |
| OBT-CHK-5.2-03 | `binding` (Part 3 clause 8.2 step 9): the file's SHA-256 against `file_sha256`; an e-invoice by the hash of its business document in canonical form, then the entry's `syntax`, `specification` and `process` against the XML (Part 3 OBT-RCP-5.3-18, 5.3-19); a GOBL envelope by its `uuid` and `dig`. An XML the checker cannot read is `xml_unreadable` with the reason, never `other_document`. |
| OBT-CHK-5.2-04 | A checker shall bound what it reads: the reference checker reads a chain of at most five certificates, a status list that inflates to at most 1 MiB, an XML of at most 256 levels, and refuses an XML with a DOCTYPE. A checker that reads less says "not run" or fails; it never passes a step it did not finish. |

### 5.3 The Business Key check

A Business Key is checked by Part 1 clause 8.2. It gets one of the four verdicts of clause 5.1, by the same rules. Its
steps and their codes:

| Step | Part 1 clause 8.2 | Passed | Failed, and the check stops | Failed, and the check goes on | Not run |
| --- | --- | --- | --- | --- | --- |
| `parse` | 8-01 | `ok` | `malformed` | - | - |
| `header` | 8-01 (Part 3 step 2) | `ok` | `bad_header` (as clause 5.2), `bad_certificate`, `bad_chain` | `unknown_issuer` | - |
| `signature` | 8-01 (Part 3 step 3), 8-07 | `ok` | `bad_signature`, `iss_not_bound` (`iss` or `iss_reg_id` not the certificate's; an `iss_reg_id` under a seal that names no organizationIdentifier) | - | - |
| `revocation` | 8-01 | `ok` | `seal_revoked` | - | `not_run` (an unknown issuer), `not_checked` (the verdict is then `do_not_rely`, 5.3-03) |
| `disclosures` | 8-01 (Part 3 step 5), Part 1 OBT-KEY-6.2-01, 6.2-02 | `ok` | `bad_disclosure` (as clause 5.2; also a disclosure of a member a key never hides, a selectively disclosable member or array element outside `business`, `facts` and `checked`, a member that may be hidden shown in clear in the signed payload, a digest count that is not Part 1's) | - | - |
| `claims` | 8-01, 8-07 | `ok` | `bad_claims` (the first reasons of the key rules), `by_not_issuer` (a check's `by` is not the certificate's organization: the checker's own comparison with the seal, after the rules; the rules alone cannot see the seal) | - | `not_run` (no rules given) |
| `type` | 8-01 (Part 3 step 6) | `ok` | `bad_type` | - | `not_run` (no type metadata given) |
| `time` | 8-03, 8-07 | `ok` | `out_of_time` (`nbf`, `exp`, or `exp` after the end of the seal certificate) | - | - |
| `status` | 8-02 | `ok` | `no_status`, `bad_status_list` (also a list that is not 1 bit per entry) | `status_invalid` (the verdict is then `do_not_rely`) | `not_run`, `unreachable`, `list_seal_revoked`, `list_seal_not_checked`, `list_expired` (the verdict is then `do_not_rely`, 5.3-03) |
| `holder` | 8-04 | `ok` | `bad_key_binding` (the KB-JWT's header: `typ` kb+jwt, `alg` ES256, no `crit`; its signature by the `cnf` key, which holds exactly `kty`, `crv`, `x` and `y`; `aud`, `nonce` and `sd_hash` present; `sd_hash`, `iat`, `aud` or `nonce` wrong; an OpenID4VP presentation the checker gives no audience or nonce for), `no_key_binding` (no KB-JWT where one is required) | - | `not_run` (no KB-JWT: the key proves its facts, not who handed it), `not_compared` (signed and fresh, but the checker gave no audience or nonce to compare) |

| Id | Requirement |
| --- | --- |
| OBT-CHK-5.3-01 | A checker shall take a key's steps in the order of the table, and check the chain at the time of the check, revocation included: a key carries no time stamp (Part 1 OBT-KEY-8-01). |
| OBT-CHK-5.3-02 | A key's check is not complete when its `holder` step is not run or not compared: a key shown with no KB-JWT, or with one whose `aud` and `nonce` the checker did not compare (OBT-CHK-5.1-03, 5.1-04). |
| OBT-CHK-5.3-03 | A key whose chain reaches the OBT issuer list, and whose `status` step is `not_run`, `unreachable`, `list_seal_revoked`, `list_seal_not_checked` or `list_expired`, or whose `revocation` step is `not_checked`, gets `do_not_rely`, never `valid`: a key is relied on for what an agent does now, so a status or a seal revocation the checker could not read is not shown as valid (Part 1 OBT-KEY-8-01, 8-02). Whoever holds a stolen seal key can sign both a key and its status list: the certification authority's revocation list is then the one control left. A receipt keeps clause 5.1: `valid`, with the check not complete. |

## 6 Test vectors

### 6.1 The receipt's claims

`receipt-v0/vectors.json` (format `obt-receipt-claim-vectors/v0` in its `format` member, made by
`receipt-v0/make-vectors.mjs`, never by hand): the example receipt's claims, each valid variant, and each broken copy.
A broken copy names `refused_by`: the rule that refuses it (an OBT rule id), or `schema` when the JSON Schema of
Part 3 Annex A.1 refuses it, and then also `rule`, the rule of the text it breaks.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.1-01 | A checker's claim rules conform when they accept every vector of `valid`, and refuse every vector of `invalid` with its `refused_by` among their reasons, or, for `schema`, with its `rule`. The order of the reasons is the checker's own. |
| OBT-CHK-6.1-02 | A new rule of Part 3 or of a country annex comes with at least one broken copy that only it refuses, in the same change. |

### 6.2 Signed receipts

`packages/obt-checker/fixtures/vectors.json` (format `obt-receipt-vectors/v0`): each vector names a signed receipt of
that folder and the inputs a checker is given (a member left out takes `defaults`; a status list of `null` cannot be
read; a document of `null` is not in hand; `crl_at_distribution_point` is the CRL a checker that fetches gets at the
certificates' distribution points, by default the authority's current CRL, `false` when it fetches none, `null` when
it fetches and the points cannot be reached), and what the check makes of it: `expect.verdict`, `expect.complete` and
`expect.steps`, the steps that did not pass with the reference checker's codes. Everything there is an EXAMPLE: the
authorities, the issuer and the receipts are not real, and a test receipt is not a receipt (Part 3 OBT-RCP-10-05).

The vectors hold, among others: a receipt changed after it was sealed; a seal signed by another issuer's seal; a
self-signed seal; the root in `x5c`; a chain longer than its path length; an unknown critical extension; an expired
seal, and a revoked seal, each with and without the stamp of its time (with the stamp, the status list the revoked seal
signed is not used); an older CRL given while the authority's own names the revocation; a key compromise an older CRL
names that a newer one no longer lists; a hold that a newer CRL released, one the newest still lists, and one a newer
CRL turned into a key compromise; CRLs scoped by an issuing distribution point, of the seal's own CRL address and of
another; a status list signed by a renewed seal of the same issuer, by one that binds one more origin, by one that binds none, by
a seal of the same issuer bound to other origins only, by one that was revoked, by the seal's own key under
a certificate from an authority on no list, and by the seal's own key under a certificate naming another listed issuer;
a status list past its `exp`, and a stopped issuer's last list past its `exp` whose seal has expired since; for a seal
read after it expired, a hold taken back before it sealed, a hold only CRLs from before the sealing list (not checked),
one held again with no CRL after the sealing (not checked), one a CRL issued after the sealing still lists (revoked),
only a CRL issued after the expiry (not checked), and one that keeps expired certificates' entries (not revoked); the
rules of Part 3 OBT-RCP-10-07 one at a time: a CRL dated after the check, one scoped to CA certificates, one signed by
the authority's key under another name, one signed by an authority that may not sign CRLs, the revocation of an
intermediate certificate by its root, a hold of another date that replaces the first, a hold turned into a revocation
read after its CRLs ran out, a CRL issued before the stamp and current at it (it shows no absence), the same given while
the authority cannot be reached, a hold whose last listing is no longer current (not checked), and an expiredCertsOnCRL
time later than the expiry; an expired seal with no time stamp (not checked, never not valid); a
revocation for another reason than a key compromise with an earlier invalidity date (the CRL's time counts); a header
whose `typ` or `alg` is not the receipt's, and an `iss` the certificate does not name; a key compromise from before the
stamp; each kind of bad time stamp, a stamp from an authority on no list, and one with more certificates than a checker
reads; a receipt that carries a key binding JWT; each status value (cancelled, suspended, withdrawn, replaced, and a
reserved one); a status list of another issuer or with no `exp`; CRLs that are expired, signed by another key or carry
a critical extension the checker does not apply; an issuer list without the authority, one that pins another issuer,
and one that holds the authority twice, the second entry pinning this issuer; and another document in hand.

Each rule of the chain and of Part 3 OBT-RCP-10-04 and 10-07 has a vector that fails when that rule alone is taken out
of the reference checker. The chain: a link of `x5c` that the next certificate did not sign (another key put in); a
link signed by the right key that names another issuer; a last certificate that names another authority than the one
whose key signed it; a CA certificate as the seal; a seal whose key usage forbids signing; a seal not yet valid; an
authority whose own certificate has expired, and one whose certificate is no CA; a CA below an intermediate whose path
length is 0; a seal that names no organizationIdentifier, under an entry that pins issuers. The time: a trusted stamp
from after the seal expired, and an expired seal under an authority on no list with no stamp. Who may show that a
certificate was not revoked: a checker that fetches, while the authority cannot be reached, given a CRL issued after
the stamp (not checked); a checker that fetches none, given that CRL (not revoked) or one issued before the stamp and
current now (not checked); a CRL fetched after the stamp and past its next update (not revoked). With no time stamp:
a revocation after the receipt's `iat`, a retirement after it, and a hold placed after it, are not checked; a stamp from
an authority on no list counts as no stamp; a key compromise whose invalidity date is before `iat` is not valid. With a stamp, a revocation between `iat` and the stamp is not valid. And: an issuing
distribution point of a scope the checker does not apply; a critical extension that is no issuing distribution point;
a key compromise whose invalidity date is later than its revocation (the revocation's time counts); a hold placed
after the stamp; removeFromCRL in a full CRL (no revocation, and it takes no hold back); an expired seal's hold last
listed after the expiry (it stands); an intermediate's CA compromise, by its invalidity date; a root's CRL scoped to
end-entity certificates, which never counts for an intermediate; an expired seal that names its CRL address, whose CRL
current now was issued before the stamp (not checked: a CRL current now speaks only for a certificate still valid); a
seal under a revoked intermediate when the seal's own revocation cannot be settled (not valid: every certificate of the
chain is read, and a revocation of any one wins); with no time stamp, a seal revoked after the receipt's `iat` under an
intermediate revoked before it (not valid: the earliest revocation of the chain is the one compared with `iat`).

Three rules have no vector. A revocation exactly at the receipt's `iat`, with no time stamp, makes it not valid
(OBT-RCP-10-07: "at or before"); no CRL of the fixtures revokes at that second. A CRL past its next update still counts, and the answer then says that a revocation
published since is not seen (OBT-RCP-10-07): that is the step's detail, which a vector does not compare, so the
package's test `test/checker.test.ts` holds it. The chain is probed at the receipt's `iat` only when `iat` is no later
than the current time (10-04): no input can show it, since a certificate that has expired by now has also expired by
any later time.

Each code of clause 5's table is reached by a vector of this clause or of clause 6.6. The codes no vector reaches:
`no_status` (the claim rules refuse a receipt or a key with no status first), `einvoice_mismatch` and
`xml_unreadable` (the binding of an EN 16931 XML document, tested on the fixtures and expected values of the folder
`fixtures/xml`), `gobl_rules_off` and `gobl_unconfirmed` (the binding of a GOBL envelope, tested on the folder
`fixtures/gobl`). The package's test `test/codeCoverage.test.ts` fails when a code of the table has no vector and is not
named here.

The reference checker reads one time stamp. A receipt's archive time stamps (Part 3 OBT-RCP-7-10), and the chain of the
latest one at the current time (OBT-RCP-10-04), are not read by it yet, and no vector covers them: a checker that reads
them goes beyond it. Its reader of a receipt's or a key's status list reads no answer from an expired list (`list_expired`),
but does not yet refuse one with no `ttl` (Part 3 OBT-RCP-9.3-01), one whose `exp` is not after its `iat`, or one whose
`exp` is more than two hours after its `iat` (OBT-RCP-9.3-02); no vector covers those rules there. The reader of a
permit's list applies them (clause 6.9). It holds neither a LexPin
register nor the texts of the law, so it does not resolve a `ref` and does not make Part 10 OBT-REF-7-07 (whether its
edition was in force at the tax point): it never reports that rule as passed.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.2-01 | A checker conforms when it gives each vector's `expect.verdict` and `expect.complete`. `expect.steps` is exact for the reference checker and informative for another. |
| OBT-CHK-6.2-02 | A new code of clause 5.2 that a signed input can reach comes with a vector in the same change. |

### 6.3 The e-invoice binding

`packages/obt-checker/fixtures/xml/`: e-invoices that each hit a hard case of the canonical form (an envelope, an
undone default namespace, a prefix bound again below, CDATA, references, tabs and line feeds in an attribute, a
processing instruction, ISO-8859-1), and four that a checker refuses (a DOCTYPE, an encoding it does not read, an
undeclared prefix, no invoice). `expected.json` gives, for each readable file and for each of CIUS-PT's own samples,
the SHA-256 of its business document in Exclusive XML Canonicalization, as two other implementations write it
(libxml2 and xml-crypto), never as the reference checker does.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.3-01 | A checker that binds e-invoices conforms when it writes each file's hash of `expected.json`, writes the same hash for an invoice alone and inside its envelope, and refuses each `refused-` file. |

### 6.4 The legal reference

A checker that reads the optional `ref` of a `law` entry conforms to LexPin's own vectors [i.3]: each valid string to
its parts, each refused string to its error, each printed label to its label.

### 6.5 The Business Key's claims

`business-key-v0/vectors.json` (format `obt-key-claim-vectors/v0`, made by `business-key-v0/make-vectors.mjs` from
`cases.mjs`, never by hand): the example key's claims, each valid variant, and each broken copy, read as clause 6.1
reads the receipt's: `refused_by` is the rule of Part 1, or of a country annex (Part 7), that refuses it, or `schema` when the JSON Schema of Part 1
Annex A.1 refuses it, and then also `rule`, the rule of the text it breaks. Each broken copy breaks one rule only: no
other rule of the key check fails on it (a copy the schema refuses may fail its own `rule` in the check too). Where a
copy breaks a member's own row of Part 1 clause 5 and a general rule, `rule` names the row. A copy the schema refuses is
refused at one member (the same member of every `checked` entry counts as one). `issued_valid` and `issued_invalid` are
the issuer's own check of its full claims (Part 1 Annex A.1): the example passes it, and each copy there is valid as
shown but refused as issued, by its `refused_by`. `cases-expected.json` gives each copy's first failure in the rules
package's check. The key's seal, chain, status and key binding are steps of Part 1 clause 8.2, not vectors here.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.5-01 | A checker's key rules conform when they accept every vector of `valid` and refuse every vector of `invalid` as OBT-CHK-6.1-01 says. An issuer's check of its own claims conforms when it also accepts `issued_valid` and refuses every vector of `issued_invalid` for its `refused_by`. |
| OBT-CHK-6.5-02 | A new rule of Part 1 that the claims can show comes with at least one broken copy that only it refuses, in the same change. A rule only the issuer can keep (a fact stated only when it holds, 4-03) or only the signed key can show (clause 8.2) has none. |

### 6.6 Signed Business Keys

`packages/obt-checker/fixtures/key-vectors.json` (format `obt-key-vectors/v0`): read as clause 6.2 reads the signed
receipts. A vector may also give the checker's `audience` and `nonce` (`null`: none given) and
`require_holder_binding` (an OpenID4VP presentation). `key_digests` gives each key's name (Part 1 OBT-KEY-6.4-01),
the same for the key as issued, as shown and shown with a member hidden. The keys are made under the same EXAMPLE authority as the signed
receipts: by its example issuer, and for the chain cases by other example seals of it, for an example business. None
of them is real.

The vectors hold, among others: a key as issued and as shown, and shown with its name hidden; a KB-JWT for another
checker, with another nonce, too old, from the future, of another `typ`, signed by another key, over more than was
shown, with a critical extension, with no `aud` or with no `nonce`; no KB-JWT where one is required, and a presentation the checker gives no audience or nonce for; a key changed
after it was sealed; a member name twice; a header `iat` that is not the claims'; a certificate that cannot be read;
a member that may be hidden shown in clear, a member hidden that never is, a disclosable member at the top, a digest
twice, a digest count that is not Part 1's, a disclosure no digest names; a member named `__proto__`; checks made by
another organization than the seal's, with and without `iss_reg_id`; an `iss_reg_id` that is not the seal's, or under a
seal that names no organizationIdentifier; a `crit` header; the
receipt type's metadata; a key that ends after its seal certificate; a self-signed seal, an expired seal, a revoked
seal, no CRL that covers the time, an older CRL given while the authority's own names the revocation, a seal whose
revocation cannot be read while its list signer's can (OBT-CHK-5.3-03); a key made
invalid on its list, a list of 4 bits per entry, a list of another issuer, a list signed by a renewed seal, by one that
binds one more origin, by a seal of the same issuer bound to other origins only and by one that was revoked, an expired
list, the issuer's receipt list, a list that cannot be read; an issuer list without the authority,
and one that pins another issuer; a key checked before its `nbf` and after its `exp`.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.6-01 | A checker of Business Keys conforms when it gives each vector's `expect.verdict` and `expect.complete`. `expect.steps` is exact for the reference checker and informative for another. |
| OBT-CHK-6.6-02 | A new code of clause 5.3 that a signed key can reach comes with a vector in the same change. |

### 6.7 Approval records

`packages/obt-checker/fixtures/approval-vectors.json` (format `obt-approval-vectors/v0`): approval records of Part 2
clause 12, made with a software passkey whose private key was thrown away. Each vector names the record, the deal
step or part note asked about (Part 2 OBT-PMT-12-01), the approver's public key, the origin of the business's software (and its relying party id, when
it is not the origin's host), and the code the check gives: `ok`, or why the record fails. The codes: `bad_record` (a
member missing or not base64url, no origin, authenticator data shorter than 37 bytes, a public key that is not EC
P-256), `bad_step` (what is asked about is neither a compact step with an integer `iat` nor a part note: a compact JWS whose header holds exactly `alg` `ES256` and `typ` `obt-part+jwt`, Part 2 OBT-PMT-12-07), `bad_approval`,
`step_not_approved`, `approved_before_step`, `shown_mismatch`, `bad_client_data`, `wrong_challenge`, `wrong_origin`,
`cross_origin`, `wrong_rp`, `not_verified` and `bad_signature`. `bad_record` and `bad_step` are the caller's input, and
the package's test (`test/approval.test.ts`) reaches them; a vector reaches every other code.

The vectors hold, among others: an approval of three steps, asked about its first entry and another; an approval
made in the second the step was signed, and one before; `crossOrigin` absent, `false` and `true`; a relying party id
the business gives, honoured, and one the passkey did not sign for; user present but not verified, and verified but
not present; client data that names `origin` twice; a signature as R then S instead of DER, as WebAuthn gives it; an
approval of a part note, and one of a step and a part note, each asked about both; a part note under the digest a step
would have, and a step under the digest of a part note; a header with the `typ` of a part note and a member more, or
another `alg`; a payload behind a byte order mark.

The check does not read three things, and says why. A lone surrogate in the client data (I-JSON, RFC 7493 clause 2.1):
the members the check reads are compared exactly with ASCII values, so one there fails that comparison, and one in a
member the check does not read changes no answer (a member name twice is refused: two readers could take two values
from it). The backup flags BE and BS: they say whether the passkey may be copied to another device, not whether the
person approved, and the record keeps no registration to compare them with. `topOrigin`: WebAuthn sets it only in
another origin's frame, which the check refuses (`cross_origin`). Bytes after the 37 of the authenticator data, with
neither of the flags AT and ED set, are taken and not read.

Four rules of the approval check have no vector: a `time` after the year 9999 (Part 2 OBT-PMT-12-01:
`bad_approval`); a DER signature whose outer length is one too large (`bad_signature`); the default RP ID of an origin
with a port (the host name, with no port: Part 2 OBT-PMT-12-07); a step whose `iat` is not an integer (`bad_step`,
which the package's test reaches).

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.7-01 | A checker of approval records conforms when it holds the step, or the part note, approved for exactly the vectors whose code is `ok`. The codes are the reference checker's and informative for another. |

### 6.8 Deal steps

`packages/obt-checker/fixtures/step-vectors.json`: deal steps of Part 11, with the inputs of a check and the code it
gives (Part 11 clause 9, its codes by row in 9-12). The steps of Part 11 Annex A are signed with test keys whose private
keys were thrown away; a valid variant or a broken copy changes one thing of a valid step and is signed again, so that
one row of clause 9 refuses it. The inputs are those of the reference checker's `checkStep`: the time the receiver got
the step, the key that signed it (a Business Key's key digest, `cnf` key and `exp`, or a permit's digest, `cnf` key,
`sub_id`, `acts` and `adm_exp`), the receiver's own key digests, the step it answers, the facts of the receiver's own
record that rows 9-06, 9-07 and 9-10 read (for a session, the step that holds the agreed terms, the agreement's time and
the last statement; for a delivery, the keys the receiver matched as one business, Part 11 OBT-TRM-8.7-06; for a `deliver` over the receiver's own order, the standing step that order answers, Part 11
OBT-TRM-9-07), and the terms document when the checker holds it. A result says whether the checker made every row that applies, and names the
rows it did not make (Part 11 OBT-TRM-9-12). Seven rules no vector can show, since an earlier rule or the platform
refuses first: a signature that is not 64 bytes (WebCrypto refuses it); a sealed step over a step that is no request
(the sealed call refuses it); an opening after the round's end (`answered_expired` first); a lone surrogate in a terms
document (a strict UTF-8 decoder gives none); a date that is no whole number, a `terms_uri` over 2048 bytes and a label
with a space at an end (the schema refuses each). Nine words of the schema are stated twice, so no vector shows one
alone: `uniqueItems` of `settles` (the order rule of 5.3-31 refuses a word twice); `uniqueItems` of `parts` (the order
of their bytes, 5.1-07, refuses a digest twice); the `maxLength` of `pay_to` (its pattern holds it to 170 characters);
the lower case of an `eip155` address in `pay_to` (the `not` pattern refuses an upper-case hexadecimal digit too); a statement's required `unit`,
`unit_price` and `currency` (`quantity` asks `unit_price`, `unit_price` asks `unit`, and the price rule asks
`currency`); `cap: false` in a
`deliver` (`cap` asks `payer`, which a `deliver` does not carry); and a session order's required `cap` (`payer` asks
`cap`). A key digest in them
stands for a Business Key: no Business Key or permit is made, and their own checks are Parts 1 and 2. The vectors hold
at least one step for each code, and a third party's check (no own key; a record of the receiver, or none) beside the receiver's.

The same file holds the vectors of the cleaner of the clean text form `obt-text-1` (Part 11 Annex C): the bytes in, and
the clean bytes or a refusal, each named by the step of OBT-TRM-C-01 it is for.

`packages/obt-checker/fixtures/part-vectors.json` holds the vectors of the check of the parts of a delivery (Part 11
OBT-TRM-9-13, a working minimum as clause 8.8.2 is). Each holds a `deliver`, the parts file the checker holds (or none),
the inputs of the check (`options`: the moment, the receiver's record of the seller's keys, the identifiers each key of
the seller showed, and `kept`, the codes the receiver kept with their moments, Part 11 OBT-TRM-8.8-09), what the check
of each key presentation answers (`key_checks`), and the code of each entry of the deliver's `parts`, in their order. A
part whose kept code is not `part_not_held` keeps that code, and the vector says that it was not decided again. The
key presentations are stand-ins with no chain: the part check does not check a key itself, it takes the answer of the
key check of Part 1 clause 8.2 at the moment, and a vector states that answer. The vectors hold at least one part for
each code. No vector tests who made the answer of the step check that the part check is given, that a key's answer was
made at the moment (only a `valid` answer is held to the key's `nbf` and `exp`), or that `kept` is the receiver's true
record: these are the host's. `packages/obt-checker/fixtures/part-real-key.json` holds one part note signed with the
holder key of the example Business Key, with that key's presentation: the one part whose key the key check of Part 1
answers `valid`.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.8-01 | A checker of deal steps conforms when it relies on exactly the steps whose code is `ok` and whose check is complete, or, for a row it did not make (Part 11 9-12), on the receiver's record of that row (Part 11 9-03); a receiver gives `no_record` where its own record lacks a fact. The parts of a `deliver` it relies on are exactly those whose code is `ok`, a kept `ok` included (Part 11 9-13). The codes are the reference checker's and informative for another. |
| OBT-CHK-6.8-02 | A cleaner of `obt-text-1` conforms when it gives each cleaner vector's bytes, or refuses where the vector refuses. |
| OBT-CHK-6.8-03 | A new row of Part 11 clause 9, or a new code of the reference checker, comes with a vector in the same change. |

### 6.9 Agent Permits

`packages/obt-checker/fixtures/permit-vectors.json`: Agent Permits that a business signed with its holder key (Part 2
clause 7.2), each with the inputs of a check, the verdict, and the code of every step that does not answer `ok` (Part 2
clause 8.3). A valid variant or a broken copy changes one thing of a valid permit and is signed again, so that one step
refuses it. The inputs are those of the reference checker's `checkPermit`: the time of the check, the result of the
check of the Business Key that `sub_id` names (its verdict, its key digest, its `cnf` key and its `business` members;
no Business Key is made, and its own check is Part 1's), the bytes of the type metadata, the status list each address
serves, the act asked for, and the receiver's audience and nonce; a vector also says when the checker requires a
key binding, holds no claim rules, cannot fetch a status list, or fetches none. The keys are test keys whose private keys were thrown
away. A permit an issuer issued reads "unknown issuer": version 0's issuer list names no issuer for permits (Part 2
OBT-PMT-10-01), so the check reads its header (Part 2 OBT-PMT-6.1-02) and no certificate. Whether or not
claim rules are given, the check itself holds `nbf`, `exp`, `adm_nbf` and `adm_exp` to whole numbers from 0 to
253402300799 (the year 9999 at most), and the agent's key to a point of the curve. It finds a disclosure's digest at any depth and under any member name: two vectors hide
one under a member named `subAttrs[0].attrs` and one 10000 lists deep, each refused. A checker may refuse a payload
nested deeper than it reads (RFC 8259 clause 9): the verdict is the same. The vectors hold at least one permit for
each code.

The steps of the check, in their order, and the codes each gives when it does not pass:

| Step | Codes | Part 2 |
| --- | --- | --- |
| `parse` | `malformed` | 6.1-01 |
| `header` | `bad_header`, `unknown_issuer` | 6.1-02, 6.1-03, 10-01 |
| `anchor` | `no_key`, `wrong_key`, `key_not_valid` | 8.3-05, 10-02 |
| `signature` | `bad_signature` | 8.3-01, 7-05 |
| `disclosures` | `bad_disclosure` | 6.2-01, 6.2-02 |
| `claims` | `bad_claims`, `not_run` | Annex A.1, clause 5, 7-03 |
| `business` | `business_mismatch`, `agent_key_is_holder_key` | 5.4-03, 5.4-04, 5.2-06 |
| `type` | `bad_type`, `not_run` | 6.3 |
| `time` | `out_of_time`, `outside_permit_dates` | 8.3-03 |
| `status` | `no_status`, `bad_status_list`, `status_invalid`, `list_expired`, `cancelled_after`, `unreachable`, `not_run` | 8.3-02, 8.4-01, clause 9 |
| `act` | `act_not_permitted`, `not_run` | 8.3-04 |
| `holder` | `bad_key_binding`, `no_key_binding`, `not_compared`, `not_run` | 8.3-06, 6.1-01 |

The verdict is `valid` only when the claim rules, the type metadata and the status were all checked, the status is 0,
and every step that ran passed. A permit whose Business Key the checker does not hold, or holds another one, or holds one that is not `valid` (`no_key`,
`wrong_key`, `key_not_valid`), whose claims or type were not checked (no claim
rules, no type metadata), whose status list was not read (`not_run`, `unreachable`, `list_expired`, and
`cancelled_after`: a list issued after the time of the check that shows 1, Part 2 OBT-PMT-8.4-01), or whose status is
not 0, is `do_not_rely`. Any other refusal is `not_valid` (a permit an issuer issued reads `unknown_issuer`, as above), a status list that does not verify or is not well formed
(`bad_status_list`) among them. The answer also gives the KB-JWT's claims, when the holder step ran and did not refuse
it: a receiver reads `obt_call` and its nonce there (Part 4); the check reads neither.

Four rules of the permit check no vector can tell apart: the two keys compared as bytes (each coordinate has one
spelling, so equal bytes are equal texts); a KB-JWT of another algorithm (the Business Key vectors show it, through the
one reader both checks share); a `cnf` with more members (the claims step refuses it first); a signature that is not 64
bytes (WebCrypto refuses it). Five words of the permit's schema are also read by the check itself, so no vector tells
the schema's refusal from the check's, and each refusal of the check itself has its own vector, run with no claim
rules: the members of a key, its curve, the spelling of a coordinate, a date as a whole number and the form of
`sub_id`. The schema's bound of a date at the year 9999 has its vector: a permit checked on the last day of the year
9999 whose `exp` is in the year 10000. The times of a permit's status list have theirs (Part 2 OBT-PMT-9-03): an `iat` or an `exp` with a
fraction, an `iat` in a text, an `iat` before 1970 or in the year 10000, an `exp` in the year 10000, an `exp` equal to its
`iat`, a list with no `iat`, and a `ttl` that is missing, 0, below 0, a fraction or a text, each refused; and at the
edges, an `iat` of 0, an `exp` at the last second of the year 9999 and a `ttl` of one second, each read. The order in
which the list is read has its vectors too: an expired list that does not verify, one that lived more than two hours,
one with no `iat`, one that ends before it starts, and one with no `ttl`, each refused, since those rules come before
the expiry; and four expired lists whose list itself is not well formed, each read as `list_expired`, since the list is
read last.

| Id | Requirement |
| --- | --- |
| OBT-CHK-6.9-01 | A checker of Agent Permits conforms when it gives each permit vector's verdict. The codes are the reference checker's and informative for another. |
| OBT-CHK-6.9-02 | A new step of Part 2 clause 8.3's check, or a new code of the reference checker, comes with a vector in the same change. |
| OBT-CHK-6.9-03 | A permit is relied on only when its verdict is `valid`. Its `complete` is then false only for the act step or the holder step, not run beside a deal step, whose own check reads the acts (Part 11 OBT-TRM-9-04) and the key that signed it. A relying party that needs one of them runs it before it relies on the permit. |

## 7 The VAT conformance packs

### 7.1 The packs

| Pack | What it tests |
| --- | --- |
| `eu-core` | Where a supply is taxed, by whom and how: Directive 2006/112/EC Title V, Arts. 138, 195 and 196, the Union OSS, the travel agents' margin scheme. |
| `honesty` | A fact the decision turns on is missing: the engine says `provisional` or asks, and never guesses. |
| `eu-commission` | The European Commission's own worked examples: its Explanatory Notes and guides. |
| `pt` | Portugal: the regional rates, the lists of reduced rates and AT's doctrine on them, the exemptions. |

Each case gives the facts in OBT's closed fact words [i.2], the date, the expected decision in Part 3's words, and
`rests_on`, the law it comes from. A case may give `sources`: a list of at least one item, each with exactly two
members, `quote` (the law's exact words, not empty) and `ref` (the place in the act where they stand, a legal reference
of Part 10's form, such as `eu:dir.2006.112@2025-04-14/art_44`; it names the act and its edition, so it names the text
too). The tests cover tax points from 1 January 2025.

The VAT numbers in the cases of every pack that is run are made up: each fails its State's check digit on purpose
(`DE123456789`, `PT500000001`), so it can be nobody's number. The fact a decision turns on is `vat_number_valid`, what the
check of the number gave; no decision turns on the digits, so an adapter whose engine tests a number's form may give
the engine another number. An earlier version of a pack is kept exactly as it was published, at its first address and in the archive, its
numbers included (some of those pass their check digit).

| Id | Requirement |
| --- | --- |
| OBT-CHK-7.1-01 | An expected answer comes from the law, or from the European Commission's own published examples of applying it (its explanatory notes and guides, with its own conclusion as the answer), never from an engine's output. |
| OBT-CHK-7.1-02 | An engine receives the facts and the date only, never `rests_on` or `sources`. |
| OBT-CHK-7.1-03 | A pack uses only the closed fact words and Part 3's words. A pack with any other word is refused, so packs stay engine-neutral. |
| OBT-CHK-7.1-04 | A case's quote shall stand in its file exactly once, at its `ref` when it has one. The pack's publisher tests that. |

### 7.2 How a case is judged

The engine answers `decided`, `provisional` or `needs_facts`, with its decision or the facts it needs. The runner
compares the answer with the expected decision, member by member.

| Id | Requirement |
| --- | --- |
| OBT-CHK-7.2-01 | A case passes when every member of the expected decision holds in the answer. |
| OBT-CHK-7.2-02 | A citation is exact at the narrowest part of the article that is a rule of its own, or inside it. A citation of the article that holds that part is less exact: the case still passes, and the result says `less_exact`. A citation beside it, or none, fails. |
| OBT-CHK-7.2-03 | A report gives two counts for each pack: `passed` (the decision right) and `exact` (right, every citation at the law's own rule). It never gives one number for an engine. |

### 7.3 The report

| Id | Requirement |
| --- | --- |
| OBT-CHK-7.3-01 | A report (`obt-vat-conformance-report/v0`) names the engine (`id`, `version`, `data`, as its receipts name them), each pack with its version and SHA-256, and each case's result. A run whose engine changes between cases says so (`engine_changed`). One report covers one engine version. |
| OBT-CHK-7.3-02 | The engine's maker signs its own report with its own key: a compact JWS [3] with `alg` `ES256`, `typ` `obt-vat-conformance-report+jws`, and `kid` the RFC 7638 thumbprint of the key. OBT gives out no keys. |

### 7.4 The levels of a listed engine

| Level | Who runs the packs | Who signs | Needed |
| --- | --- | --- | --- |
| 1 | The engine's maker, with its adapter | The maker | `eu-core` and `honesty` passed in full |
| 2 | OBT, against the live engine (its endpoint) | OBT | as Level 1 **[open]**: not built |

A third level, a measured engine in a trusted execution environment, is planned and not built.

| Id | Requirement |
| --- | --- |
| OBT-CHK-7.4-01 | An entry of the list of tested engines names the engine, the level, the company with its public key, and the report's file and SHA-256. The list holds those members and no other (the file: `note` and `implementations`; an entry: `engine` with `id`, `version` and `data`, `level`, `company` with `name` and `key`, `report` with `href` and `sha256`), so no word beside an entry reads as OBT's. The list refuses an entry whose file, hash, signature or engine does not match, or whose report does not pass the level's packs in full. A report counts for the list only when it names whole published packs: each pack once, by its name, version and SHA-256 (the version run today or an earlier published one); its results hold every case of that pack once; and its counts are those of its results. A report that names a pack of a company's own, a version that was never published, or a part of a pack is refused. At Level 1 an entry is the company's own signed word that it ran those packs: the packs and their expected answers are public, so no report can prove a run. A listing checks the report's names and hashes against the published packs; it does not run the cases, so a report of no run, or of a run on an edited pack that declares the published names and hashes, is listed as the company's own word. Level 2 checks the engine itself, on its endpoint. An entry on an earlier version of the packs stays listed, and the list says so. |
| OBT-CHK-7.4-02 | A receipt's engine (Part 3, `engine`) is tested when the list holds that `id`, `version` and `data`. |
| OBT-CHK-7.4-03 | **[open]** Whether a level for a country also needs that country's pack in full. Today a report shows each country pack's counts beside the levels' packs. |

## 8 Conformance

| Id | Requirement |
| --- | --- |
| OBT-CHK-8-01 | A checker conforms when it meets clauses 5.1 and 5.2 and gives the answers of clauses 6.1 and 6.2, and of 6.3 and 6.4 when it binds e-invoices or reads legal references. A checker of Business Keys conforms when it meets clauses 5.1 and 5.3 and gives the answers of clauses 6.5 and 6.6. |
| OBT-CHK-8-02 | A VAT engine version is tested at a level when the list of tested engines holds it at that level (clause 7.4). |
| OBT-CHK-8-03 | An issuer conforms when every receipt it makes passes its own run of the receipt rules before it signs, the engine its receipts name is tested at Level 1 or above, and its receipts give `valid` with a conforming checker. **[open]**: a public test of an issuer from end to end (documents in, receipts out, each checked) is not written. |
| OBT-CHK-8-04 | Who may say "OBT conformant", and of what, is Part 9. |

## 9 Security considerations [SEC]

| Threat | Control |
| --- | --- |
| A fixture's example authority or key is trusted as real | Everything in the vectors is an example; no list of trusted issuers names it; a test receipt is not a receipt (Part 3 OBT-RCP-10-05). |
| A crafted input makes a checker read without end | The read limits of OBT-CHK-5.2-04; a step a checker did not finish never passes. |
| A checker is tricked into contacting the issuer, so the issuer learns which credential is checked, and by whom | OBT-CHK-5.1-05: the status list, a CRL and the type metadata only. |
| A report overstates an engine | A report is signed by its maker, covers one engine version and gives counts per pack; the list re-checks its file, hash, signature and level (OBT-CHK-7.4-01). |

## 10 Privacy considerations [PRIV]

The vectors and the packs hold no personal data: their tax numbers are examples; a case's facts name no person, and
the example Business Keys name an example person, marked "(not real)".
A report names an engine and the company that ran it, never a client of that company. A checker that runs in a
browser sends the receipt and the document nowhere.

## Annex A (informative): the reference implementations and their tests

| What | Where | Its own test |
| --- | --- | --- |
| The checker (clause 5) | `packages/obt-checker/src/index.mjs` (`checkReceipt`; `checkKey`, clause 5.3) | `test/checker.test.ts`, `test/vectors.test.ts`, `test/keyVectors.test.ts` |
| The time stamp reader | `packages/obt-checker/src/timestamp.mjs` | `test/checker.test.ts` |
| The e-invoice canonical form | `packages/obt-checker/src/xmlCanonical.mjs` | `test/xmlCanonical.test.ts` |
| The receipt rules | `packages/receipt-rules`: the claims check, the law entry's legal reference, the schema, and the receipt in words; bundled for a browser as `packages/obt-checker/rules/receipt-rules.mjs` | its `npm test` (the claim vectors); the bundle: it is today's, and it answers as the package does |
| The claim vectors | `receipt-v0/make-vectors.mjs`, `check-negatives.mjs` | `make-vectors.mjs --check` |
| The Business Key's rules and claim vectors | `packages/receipt-rules` (`./key-check`: Part 1's schema and rules; bundled for a browser as `packages/obt-checker/rules/key-rules.mjs`); `business-key-v0/make-vectors.mjs`; `business-key-v0/type-metadata.mjs` (its type metadata) | the package's `npm test`; `make-vectors.mjs --check`; the bundle: it is today's, and it answers as the package does |
| The signed vectors | Made by the first issuer's own software (signing, status list, time stamp, and its Business Key issuer), which is not part of this repository | `test/vectors.test.ts`, `test/keyVectors.test.ts` |
| The canonical-form answers | Written by libxml2 (`xmllint`) and xml-crypto, never by the checker, with a script that is not part of this repository | `test/xmlCanonical.test.ts` |
| The packs and the runner | `packages/obt-vat-conformance` | its `npm test`; the publisher's source test |
| The list of tested engines | `checkImplementations` in `packages/obt-vat-conformance` | the landing page's build |

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 30 November 2026 | Clauses 9 and 10: security and privacy considerations (Part 0 principle E2). |
| v0 working draft | 30 November 2026 | First text, from what is built: the verdicts and the steps with their codes (clause 5), the three sets of test vectors and the legal reference's (clause 6), the VAT packs, how a case is judged, the signed report and the levels (clause 7), conformance (clause 8). Open: the Business Key's check, Level 2, a level's country packs, an issuer's end-to-end test. |
| v0 working draft | 1 December 2026 | Annex A: the receipt rules are a package of their own (`packages/receipt-rules`), with the receipt in words. |
| v0 working draft | 2 December 2026 | OBT-CHK-7.1-01 and the executive summary name the second source of expected answers that the packs use: the European Commission's own worked examples (the pack `eu-commission`). A threat row says what a call home would show the issuer, instead of "who checks". |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 3 December 2026 | Clause 6.5: the Business Key's claim vectors (`business-key-v0/vectors.json`) and OBT-CHK-6.5-01 and -02, as clause 6.1 is for the receipt; Annex A names the key check (`packages/receipt-rules`, `./key-check`) and its vectors. |
| v0 working draft | 3 December 2026 | Clause 6.5, the key's machine parts: each broken key copy breaks one rule only (some broke two), `rule` names the member's own row where a copy breaks a row and a general rule, and `cases-expected.json` gives each first failure. OBT-CHK-6.5-02 says which rules have no copy (an issuer's rule, a step of the signed key). |
| v0 working draft | 3 December 2026 | Clause 6.5: a copy the schema refuses is refused at one member; the key vectors carry the issuer's own check (`issued_valid`, `issued_invalid`), and OBT-CHK-6.5-01 says how an issuer conforms on them. |
| v0 working draft | 3 December 2026 | A member name twice in one object (Part 3 OBT-RCP-5.1-09) is refused at the step that reads it: `parse` (`malformed`), `disclosures` (`bad_disclosure`) or `status` (`bad_status_list`), with three signed vectors (36 signed vectors). Clause 6.5 says a schema refusal at the same member of every `checked` entry counts as one member. |
| v0 working draft | 3 December 2026 | Clause 5.3: the Business Key's check, its steps and their codes (it was marked open in the scope). Clause 6.6: the signed Business Key vectors. OBT-CHK-8-01 says when a checker of Business Keys conforms. Annex A names the key checker, its rules bundle and its vectors. OBT-CHK-5.3-02 says what makes a key's check not complete (a failed holder step does not); the codes say what each one covers; a `crit` member, a digest twice and an `iss_reg_id` under a seal with no organizationIdentifier are refused for a receipt too; more key vectors; references to Part 1, RFC 9901 and HAIP 1.0. |
| v0 working draft | 3 December 2026 | OBT-CHK-5.3-03: a Business Key whose status the checker did not read gets `do_not_rely`, never `valid` (clause 5.1's table and the `status` row say so; the key vector "a key whose list cannot be read" now expects it). A receipt is unchanged. Clause 7.1 describes `sources` as the packages check it: at least one item, each exactly `quote` and `ref`, `ref` a legal reference of Part 10's form (it said "the file that holds them", which no case carries). |
| v0 working draft | 3 December 2026 | OBT-CHK-5.3-03 also covers a key whose seal revocation was not checked (`do_not_rely`; the vector "no CRL covers the time of the check" now expects it), since a stolen seal key can sign a key and its status list alike. Clause 6.6: `key_digests`, each key's name as data. The executive summary says what a key's check has and lacks, and that the type metadata is fetched once. |
| v0 working draft | 3 December 2026 | The `status` step's codes `list_seal_revoked` (a list whose signer was revoked gives no status, Part 3 OBT-RCP-9.3-04) and `list_seal_not_checked` (a "valid" whose signer's revocation is not known: not a passed check); for a key both give `do_not_rely` (5.3-03). The vectors' `crl_at_distribution_point` input; new vectors: an older CRL given while the authority's own names the revocation, a list signed by a renewed seal and by a revoked renewed seal (receipts and keys), and a KB-JWT with a critical extension, with no `aud` or with no `nonce`. The vector "revoked after it sealed, with the stamp of its time" is now not complete: its status list was signed by the revoked seal. |
| v0 working draft | 3 December 2026 | 5.1's `valid` says that a status not read leaves `complete` false and `status` null; 7.1 says the VAT numbers in the cases are made up and that no decision turns on their digits; 6.2 and 6.6 hold a list signed by the seal's own key under a certificate from an authority on no list (refused), a compromise an older CRL names and a newer one dropped, and a hold released or still listed. |
| v0 working draft | 3 December 2026 | The checker reads the authority's CRL whenever it can fetch (clause 1 and 4.2 said the holder's first); a status list past its `exp` is `list_expired`, not read (it was `bad_status_list`, so an issuer's outage made every receipt `not_valid`); a CRL with an issuing distribution point counts for the certificates of its scope; `valid` is relied on only when `complete` is true, the time stamp and the document aside; an archived pack is kept as published; a report counts only the published packs, by version and hash. |
| v0 working draft | 3 December 2026 | OBT-CHK-6.1-02 holds for every rule the claim rules apply: the claim vectors gain a broken copy that only its rule refuses for the rules that had none (BR-E-10, BR-IC-12, BR-E-01, OBT-PT-3-06, OBT-PT-3-11, OBT-RCP-5.3-01, 5.3-14, 5.5-12, 5.7-13) and for the Portuguese rules no copy named (OBT-PT-2-01, 2-05, 2-06, 2-07, 3-01, 4-01, OBT-RCP-5.3-07, 5.5-09). |
| v0 working draft | 3 December 2026 | Clause 1 and the introduction say what the vectors cover: every rule a checker applies (the claim rules by broken copies; the signature, chain, time stamp, revocation and status steps by their own vectors), not an issuer's own duties; the History row of OBT-CHK-6.1-02 says "every rule the claim rules apply". 6.2 names the new vectors (a renewed seal's origins, a stopped issuer's last list, a hold read in time order). |
| v0 working draft | 3 December 2026 | OBT-CHK-7.4-01: a report counts only as the record of whole runs (each pack once, every case of it once, the counts the results' own); a partial run is refused. 7.1: the numbers of every pack that is run fail their check digits; an earlier version keeps its published numbers. |
| v0 working draft | 3 December 2026 | OBT-CHK-7.4-01 says what Level 1 is: the company's own signed word that it ran the published packs (a report cannot prove a run, since the packs and their answers are public); Level 2 checks the engine. An entry on an earlier version of the packs stays listed and is shown as one. |
| v0 working draft | 3 December 2026 | Clause 6.2 lists the vectors added for the revocation rule read after a seal expired (OBT-RCP-10-07), an invalidity date for another reason than a key compromise, each status value, a time stamp with more certificates than a checker reads and a receipt with a key binding JWT; it names the five codes no vector reaches, and the package's test holds the table and the vectors together. The introduction says no more than that. |
| v0 working draft | 3 December 2026 | The executive summary says that a checker's answer names eleven step ids for the nine steps; the introduction and clause 6.2 name the rule the reference checker does not apply yet (archive time stamps); clause 6.2 lists the new vectors of OBT-RCP-10-07, one rule at a time, and of an expired seal with no time stamp; OBT-CHK-7.4-01 says what a listing does not see. |
| v0 working draft | 4 December 2026 | Clause 6.7: the approval record vectors (Part 2 clause 12) and OBT-CHK-6.7-01. |
| v0 working draft | 4 December 2026 | Clause 6.2: a vector for each rule of the chain and of OBT-RCP-10-04 and 10-07 that had none, each failing when that rule alone is taken out of the reference checker (the first: a link of `x5c` that the next certificate did not sign); the CRLs that may not count are read at the distribution point, where only their own fault keeps them out; `crl_at_distribution_point` is the authority's current CRL by default and `false` when the checker fetches none; the vectors follow Part 3's one reading of 10-07 and its rule for a revocation after `iat` with no time stamp; the two rules no vector tests are named. Clause 6.6: a key whose seal's revocation cannot be read while its list signer's can. Clause 6.7: every code of the approval check, eight more vectors, and what the check does not read and why. OBT-CHK-7.4-01: the list of tested engines holds the members it names and no other, so no word beside an entry reads as OBT's. |
| v0 working draft | 4 December 2026 | Clause 6.8: the deal step vectors and the cleaner vectors of Part 11 (clause 9, Annex C), OBT-CHK-6.8-01 to -03. |
| v0 working draft | 4 December 2026 | Clause 6.9: the vectors of an Agent Permit the business signed (Part 2 clause 8.3), the steps of its check with their codes, OBT-CHK-6.9-01 and -02. |
| v0 working draft | 4 December 2026 | Clause 6.2: vectors for a seal under a revoked intermediate whose own revocation cannot be settled (not valid: the reference checker reads every certificate of the chain), for a stamp from an authority on no list and a hold after `iat` with no stamp (not checked); a revocation exactly at `iat` is named as having no vector yet. Clause 6.8: the inputs of a session's statement and of a delivery by a renewed key, and a result that says whether it made every row. Clause 6.8: the seven rules no vector can show, each with its reason. Clause 6.9: the four permit rules no vector can tell apart. Clause 6.9: `valid` needs the claim rules, the type metadata and the status, so a check without claim rules or type metadata is `do_not_rely`; the new code `cancelled_after`; the answer gives the KB-JWT's claims; a status list that is not well formed is `not_valid`, as the reference checker gives it; OBT-CHK-6.9-03 (only the act and holder steps may be not run beside a deal step). Clause 1: Present has no reference code or vectors in version 0. |
| v0 working draft | 5 December 2026 | 6.9: five words of the permit's schema are read again by the check (the form of `approval.time` now has a vector that tells them apart). |
| v0 working draft | 5 December 2026 | 6.9: the schema's bound of a date at the year 9999 is refused first by another rule, so no vector tells it apart. |
| v0 working draft | 5 December 2026 | Introduction and 6.2: the reference checker does not yet refuse a status list that lives more than two hours (Part 3 OBT-RCP-9.3-02). 6.9 names the four inputs the vectors also set (a key binding required, no claim rules, a status fetch that fails, none). 6.2: the reference checker does not make Part 10 OBT-REF-7-07. |
| v0 working draft | 5 December 2026 | 6.8: the part vectors (`fixtures/part-vectors.json`, Part 11 9-13): their inputs, `kept` among them, a code for each part, at least one part for each code, and what no vector tests (the host's part). 6.8-01: a kept `ok` is relied on as an `ok`. 6.8 names the real-key part note, the standing step among the inputs, and a third party with a record. 6.7: an approval of a part note (`bad_step`, the vectors, 6.7-01). |
| v0 working draft | 5 December 2026 | 6.2: a seal revoked after `iat` under an intermediate revoked before it, with no time stamp (the earliest revocation is compared with `iat`); the two-hour rule is applied to a permit's list, not yet to a receipt's or a key's (Introduction too), and a receipt's or a key's list with no `ttl` is not refused yet. 6.8: six words of the step schema stated twice, which no vector shows alone. 6.9: the check's own refusals have vectors run with no claim rules; the year-9999 bound has a vector; the order of a permit's status list has two. 6.7: four rules of the approval check with no vector, and the bytes after the authenticator data's 37 that are not read. 6.9: a permit with `x5c` is read for its header (6.1-02); with no claim rules the check holds the dates and the agent's key itself; a digest is found at any depth, and a checker may refuse a payload nested deeper than it reads. |
| v0 working draft | 5 December 2026 | Foreword: the list of the family names Part 12, Track Record. |
| v0 working draft | 5 December 2026 | 4.2: the time of the check is an input; a value that holds no time gives no verdict. Introduction and 6.2: the rules the reference checker does not apply yet are named in full (a receipt's archive time stamps; a `ttl`, an `exp` after the `iat` and the two hours of a receipt's or a key's status list); an expired list reads no answer (`list_expired`); no claim on a later run of the fixtures. 6.8: nine words of the step schema stated twice (`parts` and `pay_to` added); the part vectors are a working minimum as clause 8.8.2 is. 6.9: the permit's dates and the agent's key are held whatever claim rules are given; `no_key` and `wrong_key` give `do_not_rely`; the vectors of the times of a permit's status list and of the order it is read in. |
