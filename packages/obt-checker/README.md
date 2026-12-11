# OBT checker: receipts and Business Keys

The check a relying party runs on an Open Business Trust compliance receipt before it relies on it: OBT Part 3,
clause 8.2, in its order. And the check of a Business Key: OBT Part 1, clause 8.2 (below). Plain ES modules, no
dependency: it runs in a browser (the landing page's checker, which sends nothing anywhere) and in Node 20+, on
WebCrypto.

Not on npm yet (`private: true`).

**The naming rule (OBT Part 0), in the middle of its roll-out.** In an OBT document that is a JWT, the top level holds
only names that IANA registers and that OBT uses with the registered meaning (`iat`, `exp`, `iss`, ...), the names of
SD-JWT and SD-JWT VC, the claims of ETSI TS 119 472-1 that a credential uses, and one claim `obt`. Every name of OBT's own is a member of `obt`. `./claim` is the one module
that knows it (`readClaims`, `claimsOf`). The documents that are in that form today: the deal step
(`{ "iat": ..., "obt": { "kind": ..., "from": ..., "to": ..., ... } }`, and `status` at the top level of a standing step),
the part note (`{ "exp": ..., "obt": { "for", "from", "to", "shown" } }`), the got note, the refusal note and the payment
note (`{ "obt": { ... } }`: every member is OBT's own), and the cancel note
(`{ "iat": ..., "obt": { "from": ..., "permit": ... } }`), the door file
(`{ "iat": ..., "exp": ..., "obt": { "from", "key", "takes", "door", "standing" } }`) and the proof of a call: the KB-JWT of a
call holds exactly `iat`, `aud`, `nonce`, `sd_hash` and `obt`, and `obt` holds exactly `call`, the digest of the call
(before the rule: `obt_call` at the top level). `callNamedBy(kbClaims)` of `./present` is the one reader of it, and
`checkCall` holds a call to it. A KB-JWT that is no call's (a key or a permit shown to a checker) has no name of OBT's
own, so it needs no `obt`; the key check and the permit check do not read `obt` (the proof of a call passes them too).
A receiver that reads its own door file by hand finds `takes` in `obt`: an absent `takes` option of `receiveCall` means
"every version and kind", so take it from `checkDoor`'s answer. A document in the form of before the rule (its members at the
top level) is refused: `bad_payload` for a step, a note and a door file, `part_malformed` for a part note,
`call_changed` for the proof of a call. The answers of the
checks do not change: a check still names a document's members by their own names (`payload.kind`, `payload.from`,
`at`): `payload` in an answer is the document's claims as one flat object, the names of its top level and the members
of `obt`. `stepMembersOf(compact)` of `./step` gives the same for a step that you hold. A function that takes a step
by its members takes that flat object, never the payload as signed: `checkMandateStep`, `payCommitmentOf` and `signerOf`
of `./mandate`, `matchInvoice` of `./invoice` (its `terms`) and `version1OnlyOf` of `./step` answer a payload as signed
with a TypeError. The Agent Permit, the Business Key and the receipt follow.

## Try it in a minute

After a clone, with Node 20 or newer and no install:

```sh
node packages/obt-checker/demo.mjs                                  # a tour: twelve example cases, one line each
node packages/obt-checker/demo.mjs "cancelled on the status list"   # one case: each step of its check
node packages/obt-checker/demo.mjs --list                           # the name of every case
node packages/obt-checker/examples/first-check.mjs                  # the call itself, with every input written out
```

The tour runs the checker on cases of this package's vector files (`fixtures/`): an example receipt, Business Key
and Agent Permit, and what the checker says when one is changed, cancelled, under a website certificate, or from an
issuer on no list. None is real, and no network is read. `examples/first-check.mjs` is the check of one receipt with
each input named: who you trust, when you check, what you fetch and what you hold. Change one and run it again.

```js
import { checkReceipt } from '@openbusinesstrust/checker';
import { checkReceiptClaims } from '@openbusinesstrust/checker/rules';

const result = await checkReceipt(compactSdJwt, {
  trustAnchors: [rootCertificateDer],          // the OBT issuer list (Part 3 clause 10); none: "an unknown issuer"
  trustAnchorIssuers: [listedIssuers],        // for each anchor, the organizationIdentifiers the list names (10-06); required:
                                              // an anchor with no names admits no seal, and without the option every chain is "an unknown issuer"
  trustAnchorPolicies: [sealPolicies],        // for each anchor, { <organizationIdentifier>: [the certificate policy OIDs of that issuer's seals] }
                                              // (10-08); required: with no policies for the issuer, no certificate is a seal
  checkClaims: checkReceiptClaims,             // Annex A.1, clause 5 and the country annex
  typeMetadata: typeMetadataBytes,             // the file the receipt's vct names
  fetchStatusList: (uri) => fetch(uri).then((r) => r.text()),
  document: invoiceFileBytes,                  // the file in hand, for the binding
  timeStamp: stampBytes,                       // the bytes served at <address>/timestamp (OBT-RCP-7-04), when the holder has them
  timeStampAnchors: [qualifiedTsaRootDer],     // the time-stamp authorities a stamp is relied on from
  revocationLists: [crlDer],                   // CRLs the holder passes along (OBT-RCP-10-07)
  fetchCrl: (uri) => fetch(uri).then(async (r) => new Uint8Array(await r.arrayBuffer())), // always read too, once per address
});
// result.verdict: 'valid' | 'unknown_issuer' | 'do_not_rely' | 'not_valid'
// result.steps: [{ id, ok, code, detail }] for parse, header, signature, timestamp, revocation, disclosures, claims,
//               type, time, status, binding (ok null = not run, and the result is not complete)
```

| Part 3 clause 8.2 step | Here |
| --- | --- |
| 1. Parse; refuse a key binding JWT | `parse` |
| 2. Header; the chain from `x5c` to a trust anchor; never a key from the issuer's domain | `header`: exactly `typ`, `alg`, `x5c` and the header's `iat`, equal to the claims' (6.1-02, 6.1-04: any other member, `crit` among them, is refused); the chain (below). An unanchored chain answers `unknown_issuer`, never `valid` (8-02) |
| 3. Signature; `iss` bound by the certificate | `signature`: ES256; `iss` among the certificate's URIs; `iss_reg_id`, when present, equal to its organizationIdentifier |
| 4. The time stamp, the chain at its time | `timestamp` (`src/timestamp.mjs`, read before step 2): an RFC 3161 reply, DER only; granted; a CMS SignedData over a TSTInfo of version 1 whose imprint is the SHA-256 of the issuer-signed JWT; one signer, its certificate in the token, its extended key usage critical and only timeStamping (RFC 3161 2.3), no CA; the signed attributes name the content type, the TSTInfo's digest and the signer's certificate by its hash (ESS signingCertificateV2 or signingCertificate); the signature valid (ECDSA P-256/P-384/P-521 or RSA PKCS#1 v1.5, SHA-2); the signer chained to a `timeStampAnchors` root at genTime; genTime not before the receipt's `iat` (5 minutes of clock skew) and not in the future. Then the seal's chain is checked at genTime, not now (10-04): a seal expired since stays valid. With no trusted stamp, a seal expired since is `seal_expired` (not checked, never failed) and the verdict is `do_not_rely`, never `valid`: only the receipt says when it sealed, and whoever holds the key of an expired seal writes any `iat`. A stamp that fails is `not_valid`; a good stamp from an authority not among the anchors, or in a form not read here (RSA-PSS, a curve it does not know), is not run and the chain is checked now; an anchor it cannot read is skipped, and every CA certificate with the right name is tried (a CA that rolled its key, a CA that moved from RSA to EC), an anchor may be the authority's own certificate (a trusted list that names it), and the search is bounded (copies dropped, at most 16 certificates and 32 signature checks: a token built to explore every path is "not read", at once). `ok: false` is broken; `ok: null` is an authority not on the list (its time is not relied on either), a stamp it cannot read (a reply over 64 KB is not parsed at all), or a chain that holds only when a critical extension it does not apply is ignored (nameConstraints, policyConstraints); a trusted authority's chain that holds only when the stamp's time is ignored (a certificate expired when it stamped) is broken. A chain that held when it stamped and has ended by the current time: `stamp_expired`, not relied on (OBT-RCP-7-10: the last stamp's chain holds at the current time, and this reader reads no archive time stamp), the chain is checked now. Then the stamp's own chain is checked at the current time by the CRLs of its authority, each certificate below the trusted one (10-07's rules for which CRL counts; a list that names the unit and the certificate that issued it: that one's CRL is read for the unit). A CRL that counts lists one: RFC 3161 clause 4 says whether the stamp stays. With the reason code unspecified (0), affiliationChanged (3), superseded (4) or cessationOfOperation (5) it stays when its genTime is before the revocation time (the invalidity date when earlier); with no reason code, any other one (a key compromise, a hold that stands), or a genTime not before that time: `stamp_revoked`. No CRL shows that a certificate of the chain is not revoked now (one read at its distribution point, or one of `revocationLists` given to a checker that cannot fetch it, current now): `stamp_not_checked`. Both are not relied on, never broken: the chain is checked now, as with no stamp (whoever holds the key of a revoked unit writes any time). This check is made for a receipt that a listed issuer's seal signed, its chain placed at the stamp's time (any other receipt ends not valid or with an unknown issuer whatever the stamp), and the authority's address is asked only when the check with no stamp ends at a listed issuer too: no CRL is read and no address is asked for a receipt that proves nothing. So a checker that fetches none needs the time-stamp authority's current CRL among `revocationLists`, beside the issuer's. No stamp given: not run, the chain is checked now. The same reader is `@openbusinesstrust/checker/timestamp`: the issuer's server keeps a stamp only when it reads as good there |
| 4, revocation: the chain at its time not revoked (10-07) | `revocation`: each certificate below the anchor by a CRL of its issuer (RFC 5280 5, `parseCrl` in `src/x509.mjs`): signed by the issuer with cRLSign allowed, no critical extension this reader does not apply (a delta CRL), an issuing distribution point only for the certificates of its scope (its URIs name the certificate's CRL address, its kind of certificate is the certificate's; another scope, such as some reasons only or an indirect CRL, does not count), issued by now; the CRLs given and, with `fetchCrl`, always the certificate's own distribution points too (so an older CRL given cannot hide a newer one; at most 8 given and 8 fetched, kept apart). Any CRL that counts may show a revocation. Only some show that the certificate was NOT revoked at the time checked: one fetched from its distribution point, when issued at or after that time or current now while the certificate is still valid; one given, only when the checker cannot fetch it (no `fetchCrl`, or a certificate with no distribution point) and only when issued at or after that time. When the point cannot be reached, a CRL given never shows the absence. A listing in any CRL that counts, at or before the time checked (a key compromise's earlier invalidity date when it has one; for any other reason the CRL's time), is `seal_revoked` (not valid), even when a newer CRL no longer lists it; with no trusted time stamp, a revocation from after the receipt's `iat` is `not_checked` instead (only a stamp proves the receipt sealed before it). Every certificate of the chain is read, and the answer is its earliest revocation: so a seal revoked after the receipt's `iat` never hides an intermediate revoked before it. A CRL's silence speaks for a certificate only when it was issued before the certificate expired, or keeps expired certificates' entries (expiredCertsOnCRL, `expiredCertsSince`, no later than the expiry); when none speaks, `not_checked`. A hold is read in time order: a later CRL that speaks for the certificate and has no entry takes it back (a hold taken back never counts), a CRL that lists it again holds it again, a hold that a later CRL lists under another reason stands from the hold's own time; a hold not taken back stands only when the newest CRL that lists it is current now, or was issued at or after the certificate expired (after that no CRL takes it back); otherwise it is `not_checked` (it may have been taken back since). removeFromCRL appears only in a delta CRL, which is not read. When the newest CRL that counts is past its next update, the answer says a revocation published since is not seen. No CRL that counts: `not_checked` (not complete, never passed). A certificate that a CRL lists from a time AFTER the one the receipt states, with no trusted time stamp in hand: the step is `revoked_time_unproven` (not failed: only a time stamp proves when it sealed) and the verdict is `do_not_rely`, never `valid` (but a hold of that kind whose newest listing is no longer current is `not_checked`, as any hold that may have been taken back): whoever holds a revoked key writes any `iat` |
| 5. Disclosures, then the claims | `disclosures` (RFC 9901), `claims` (the rules bundle) |
| 6. `vct` and `vct#integrity` | `type` |
| 7. `nbf`, `exp` | `time` |
| 8. The status list: signature, `sub`, `iat`, `exp`, the value | `status`: 4 bits per entry (Token Status List draft 20); a header of exactly `alg`, `typ` and `x5c` (9.3-01: any other member is `bad_status_list`), read first; then `exp`, required: past it, the list's answer is not read (`list_expired`: the receipt is not relied on, a key is `do_not_rely`), and neither is the answer of a list whose `iat` is more than 300 seconds after the check (`list_not_yet`), whatever its certificate (a stopped issuer's last list outlives its seal, 9.3-02); signed by the receipt's issuer (9.3-03): for a listed issuer, a certificate whose chain reaches the OBT issuer list under the issuer's pin and that names the same organizationIdentifier, whatever its key, with the receipt's `iss` among its URIs when it names any (a renewed seal counts; the same key under another identity, a seal bound to other origins only, or a chain to no listed authority, is `bad_status_list`), and whose certificate was not revoked at the time of the check (9.3-04: revoked, the list's answer is not used, `list_seal_revoked`; not known, a "valid" is `list_seal_not_checked`, never a passed step); for an unknown issuer, the same key, whose revocation no listed authority can tell (`list_seal_not_checked`); a reserved value is "do not rely" (9.2). The OBT standby key (9.6) is not accepted yet: such a list fails closed. Not refused yet: a list with no `ttl`, or whose `exp` is more than two hours after its `iat` (9.3-01, 9.3-02; OBT Part 6 clause 6.2). For an unknown issuer the list is not fetched (`not_run`): the address is that issuer's own word, and a checker reads no address that an unknown issuer names |
| 9. The binding to the document in hand | `binding`: the file's SHA-256 against `file_sha256`; an e-invoice against `einvoices` (OBT-RCP-5.3-18, 5.3-19): the SHA-256 of its business document in Exclusive XML Canonicalization (`src/xmlCanonical.mjs`, also exported as `@openbusinesstrust/checker/xml` for an issuer that makes the hash), then the entry's syntax, BT-24 and BT-23 against the XML; a GOBL envelope against `gobl` (its `uuid` and `dig`, and the body's digest by GOBL's short rule; a body the short rule does not confirm is "not confirmed", never a pass) |

The chain (RFC 5280 6.1, the parts a receipt needs): each certificate signed by the next and the last by an anchor;
every certificate above the seal a CA with keyCertSign, within its path length; the seal no CA, with digitalSignature
or nonRepudiation; no unknown critical extension (name and policy constraints are not applied, so a certificate that
makes them critical is refused); no self-signed certificate in `x5c` (6.1-02, 10-05); at most five certificates; each
valid at the time it is checked at (the receipt's time stamp when it has a trusted one, else now). Certificates: ECDSA P-256 / P-384 and RSA (PKCS#1 v1.5) with SHA-256 / SHA-384; the receipt itself is ES256
only. Limits: a status list inflates to at most 1 MiB.

## The Business Key (OBT Part 1)

```js
import { checkKey } from '@openbusinesstrust/checker';
import { checkKeyClaims } from '@openbusinesstrust/checker/key-rules';

const result = await checkKey(presentation, {     // the compact form, with the business's KB-JWT
  trustAnchors: [rootCertificateDer],              // the authorities the OBT issuer list names for keys
  trustAnchorIssuers: [listedIssuers],             // per anchor: the issuers the list names under it (OBT-RCP-10-06); required, as for a receipt
  trustAnchorPolicies: [sealPolicies],             // per anchor: the certificate policies of each issuer's seals (Part 3 OBT-RCP-10-08); required
  checkClaims: checkKeyClaims,                     // Part 1 Annex A.1, clause 5 and Annex A.3
  typeMetadata: keyTypeMetadataBytes,              // the file the key's vct names
  fetchStatusList: (uri) => fetch(uri).then((r) => r.text()),
  fetchCrl: (uri) => fetch(uri).then(async (r) => new Uint8Array(await r.arrayBuffer())), // the authority's CRL (10-07)
  audience: 'https://checker.example',             // this checker, as the KB-JWT's aud names it
  nonce: myNonce,                                  // made fresh by this checker for this one presentation, used once
  requireHolderBinding: true,                      // in an OpenID4VP presentation (HAIP 1.0 clause 6.1.1.1)
});
// result.verdict: as a receipt's, except that a key whose status was not read (no fetcher, or the list unreachable),
//                 or whose seal's or list signer's revocation could not be checked, or whose list was signed by a revoked
//                 seal, or whose list expired, is 'do_not_rely', never 'valid':
//                 a key is relied on now (OBT Part 6 OBT-CHK-5.3-03)
// result.keyDigest: the key's name (OBT-KEY-6.4-01), the same for every presentation
// result.holderBound: true when the KB-JWT holds (who shows the key holds its holder key: the business or software it
//                     let hold it; what it signs is the business's act, OBT Part 1 clause 8.1); false when there is none or it fails; null when not compared, or
//                     when the check stopped before the holder step
// result.steps: parse, header, signature, revocation, disclosures, claims, listed_facts, type, time, status, holder
// result.factsNotListed: with the option trustAnchorFacts (the facts that the signed issuer list names for each
//                 issuer: trustAnchorsAt(list, now, 'key') of ./issuer-list), the members of `business` and `facts`
//                 that the issuer's service does not name: not relied on, and not in result.claims (8-05, 10-01).
//                 Empty when it names each one, and when the option is left out (issuers.json names no facts)
```

| Part 1 clause 8.2 | Here |
| --- | --- |
| 8-01: parse, with the KB-JWT | `parse` |
| 8-01: Part 3 steps 2, 3, 5 and 6, "receipt" read as "key" | `header`, `signature`, `revocation` (the chain at the time of the check: a key carries no time stamp, so a seal revoked or expired since issue makes the key not valid, and a revocation not checked makes it "do not rely"), `disclosures` (also: only the members 6.2-01 lets a holder hide, no disclosable member or array element elsewhere, none of them in clear, each digest once, and the digest counts of 6.2-02), `claims` (the key rules bundle), `type` |
| 8-05, 10-01: the issuer is on the issuer list for each fact | `listed_facts`: with `trustAnchorFacts`, a member of `business` or `facts` that the issuer's service on the list does not name leaves `result.claims` (with its entry of `checked`) and is named in `result.factsNotListed`; the step passes with the code `fact_not_listed`, and the verdict does not move. With no `trustAnchorFacts` (the list in hand is `issuers.json`), every fact of Annex A.3 is covered. Not run for an issuer that is not on the list |
| 8-03, 8-07: `nbf`, `exp`, and `exp` not after the seal | `time` |
| 8-07: every `by` is the certificate's organization | `claims`: the key rules (5.6-02: `by` is `iss_reg_id`), then this checker's own comparison with the seal (the rules alone cannot see it) |
| 8-02: the status, one bit per key | `status`: a list of 1 bit per entry, signed by the key's issuer, `sub` the key's list; 1 is "do not rely". Not read (no fetcher, unreachable, past its `exp`: `list_expired`, or dated more than 300 seconds after the check: `list_not_yet`): "do not rely" too |
| 8-04: the KB-JWT | `holder`: the header of OBT Part 3 OBT-RCP-8.3-01 (`typ` kb+jwt, `alg` ES256, no `crit`), signed by the `cnf` key (exactly `kty`, `crv`, `x`, `y`); `aud`, `nonce` and `sd_hash` present; `sd_hash` over what was shown, `iat` within 300 seconds, `aud` and `nonce` the checker's. No KB-JWT: not run (the key proves its facts, not who handed it), or refused when `requireHolderBinding`, which also refuses a check with no audience or nonce to compare |

The other half of 8-05 (each fact's `as_of` within the checker's policy) and 8-06 (match by identifier, never by
name; a missing fact is "not stated") are the relying party's own policy: `result.claims` holds the facts.

**A key shown with no presentation** (`beside`). Beside a deal step, beside an Agent Permit, in a parts file and beside
a standing deal step, 8-04 is not read (OBT Part 1 OBT-KEY-6.1-01; Part 6 OBT-CHK-5.3-02). Name the place, and the
`holder` step is `not_run` without making the check not complete:

```js
const key = await checkKey(keyCompact, { /* as above, with no audience, nonce or requireHolderBinding */ beside: 'permit' });
// beside: 'step' | 'permit' | 'part' | 'standing_step' (KEY_BESIDE). With 'permit', 'part' or 'standing_step' a key
// that carries a KB-JWT is refused at parse (key_binding); with 'step' a KB-JWT is read for its form only.
// audience, nonce or requireHolderBinding with beside: a TypeError (they ask for 8-04).
```

The nonce is the caller's to keep (8-04): make it fresh and random for each presentation you ask for, give it to that
one presentation only, and use it once - a nonce you accept twice lets a recorded presentation be shown again within
its 300 seconds. This checker compares the KB-JWT's `nonce` with the one you pass; it cannot know whether you used it
before.

## An approval record (OBT Part 2 clause 12, `@openbusinesstrust/checker/approval`)

A business's software may park a deal step (OBT Part 11) until a person approves it with a passkey. The approval
object names the steps and what was shown; the passkey signs its SHA-256 as the WebAuthn challenge, so no server
makes the challenge and the person may approve while the other side waits. The record stays with the business.

```js
import { checkApproval } from '@openbusinesstrust/checker/approval';

const r = await checkApproval(record, stepCompact, { publicKey: approverJwk, origin: 'https://app.business.example' });
// r.ok: true only when the record approves this step (OBT-PMT-12-07); r.code: 'ok' or why it fails
```

It reads no network. Its vectors are `fixtures/approval-vectors.json` (Part 6 clause 6.7, which lists every code and
what the check does not read: a lone surrogate in the client data, the backup flags, `topOrigin`). A record proves that the
holder of the passkey approved, after the passkey verified its user; it does not prove a power to bind the business.

## A deal step (OBT Part 11 clause 9, `@openbusinesstrust/checker/step`)

A deal step is one signed step of a deal between two businesses: a quote, an offer, an order, an accept, a delivery and
the rest (OBT Part 11). The check takes the step and what its receiver holds, and answers with the first row of
clause 9 that did not pass:

```js
import { checkStep } from '@openbusinesstrust/checker/step';

const r = await checkStep(stepCompact, {
  receivedAt,                                   // when the receiver got the step (a NumericDate): a step counts then
  signer: { keyDigest, publicKey, exp },        // the Business Key that `from` names, as the caller checked it
  own: [ourKeyDigest],                          // the receiver's own key digests (leave out: a third party)
  answered: answeredStepCompact,                // the step `answers` names
  record: { seller, answeredOpen: true },       // facts of the receiver's own record that rows 9-06, 9-07, 9-10 read
});
// r.ok, r.code ('ok' or a code of Part 11 9-12), r.rule (the row), r.digest (the step digest);
// when it passes: r.complete, and r.notChecked, the rows it did not make ('9-05', '5.2-03', '9-07', '9-08')
```

It does not check the Business Key or the Agent Permit that signed the step (Parts 1 and 2): the caller checks the
one it holds and gives the check what it needs of it. It keeps no deal state and reads no status list: what the
receiver's record shows comes in `record`, and a receiver that does not give a fact a row needs gets `no_record` (a
check that could not be made has not passed). For a session's statement (Part 11 clause 12) the record gives `agreed`
(the step that holds the agreed terms, when the deliver answers an accept) and `session` (`agreedAt` and the last
statement, `null` before the first); for a deliver or a confirm signed after a key was renewed, `sameBusiness` (the
keys the receiver matched as one business, Part 11 8.7-06). A third party's check that passes names the rows it could
not make in `notChecked`. `cleanText` is the cleaner of the clean text form `obt-text-1` (Part 11
Annex C). Its vectors are `fixtures/step-vectors.json` (Part 6 clause 6.8): the steps of Part 11 Annex A signed with
test keys whose private keys were thrown away, broken copies signed again, and the cleaner's own vectors.

## Version 1 of a deal step (DRAFT)

**Version 1 is a draft. Its rules, codes and forms can change before it becomes a version.** Version 0 does not
change: a step with the `typ` `obt-step+jwt` gets the answer of version 0, forever (its vectors are the same in
`fixtures/step-vectors.json`). A step with the `typ` `obt-step-1+jwt` is a version 1 step: `checkStep` checks it by the
rules of version 0 and the rules of version 1, and gives `version` (0 or 1) in the answer of a step that passes. The
rules of version 1 read three more facts of the receiver's record (`dealDeclined`, `otherSealed`,
`answeredSignerValid`) and one fixed difference between two clocks, 300 seconds, the same for every checker: a step
dated after its receive time by more than that is refused. A caller that names `tolerance` gets a TypeError. A receiver that does not give a fact a rule needs gets `no_record`, as in version 0.
`STEP_AGAIN` lists the refusals that can pass when the same step comes again later; `againOrFinal(code)` gives the
word.

The draft modules (each with its vectors in `fixtures/`, made by its maker with every expectation written by hand):

| Module | What it checks | Vectors |
| --- | --- | --- |
| `@openbusinesstrust/checker/got` | A got note (`obt-got+jwt`): the signed word of a receiver that it got a step, and when (`checkGot`) | `got-vectors.json` |
| `@openbusinesstrust/checker/refused` | A refusal note (`obt-refused+jwt`): the signed word of a receiver that it refused a step, with the code and the time the step arrived (`checkRefused`; `refusalWordOf` gives the code's word) | `refused-vectors.json` |
| `@openbusinesstrust/checker/payment` | Draft: a payment note (`obt-payment+jwt`, Part 11 clause 7.3): one side's signed word that it sent or took money of a deal (`checkPayment`). Its form, its signer (as a got note), and that its `agreement` is one that the record holds between the two sides. It states, and proves no payment: the check reads no rail and holds no amount | `payment-vectors.json` |
| `@openbusinesstrust/checker/preceding` | Draft: a credit or debit note's receipt with the receipt of the document it corrects (`checkPreceding`, Part 6 5.4-01): the note's `preceding` entry that gives the other receipt's address states its number and its issue date. It checks no seal and no status | `preceding-vectors.json` |
| `@openbusinesstrust/checker/issuer-list` | Draft: the signed OBT issuer list (Part 5): a list of trusted entities of ETSI TS 119 602, signed by the list operator. `readIssuerList` reads one list with the operator's certificate that the checker holds (its signature, its form, its sequence number, its `NextUpdate`); Nothing of the list is read before its signature holds. `statusAt` gives the status of a service at a time; `trustAnchorsAt` gives the certificates and their pins at a time, in the form that `checkReceipt` and `checkKey` take, and none once the list's `NextUpdate` has passed. Vectors: `fixtures/issuer-list-vectors.json`. The host still serves `issuers.json`: no operator has signed a first list (Part 5 OBT-REG-9-02). |
| `@openbusinesstrust/checker/certificate` | The package's reader of certificates, for a caller that checks a signature made with the key of a certificate (the sealed report of the OBT issuer test, Part 6 7.5-07): the SubjectPublicKeyInfo of a certificate (`certificateSpki`) and its public key for an ES256 signature (`certificateEs256Key`, a P-256 key or a RangeError). Nothing more of the reader is given out | the example certificates |
| `@openbusinesstrust/checker/standing` | Draft: the status entry of a standing step on its seller's list (`standingStatusAt`, Part 11 10-02 to 10-06): a list of 4 bits per entry, signed with the holder key of the seller's Business Key. In force at the time asked and 0x00: `true`; in force and another value: `false`; a list that cannot be read, that expired, or that was issued after that time: no answer (`null`). A deal file's `standingStatus` is read with it | `deal-file-vectors.json` |
| `@openbusinesstrust/checker/deal` | The state of a version 1 deal from one business's record (`newDeal`, `applyStep`, `dealState`), and the record a check asks (`recordFor`, `recordForSent`) | `deal-vectors.json` |
| `@openbusinesstrust/checker/invoice` | An invoice's receipt against the agreed terms (`matchInvoice`): it names each difference, and has no amount rule. Draft: the caller says that it read the invoice from the bound document (`bound`), the buyer of the invoice is the deal's buyer, and the answer names why a person approves the transfer first (`approve`) | `invoice-vectors.json` |
| `@openbusinesstrust/checker/pay-to` | The token accounts of the agreed terms that the seller's holder key signed (`tokenPayTo`). Draft: a bank account that the agreed terms name by its digest (`bankPayTo`, `accountDigestOf`, `ibanOf`) | `pay-to-vectors.json` |
| `@openbusinesstrust/checker/replay` | A third party reads a deal file (`replayDeal`; the form `obt-deal-file-draft-1`: a closed member list, entries in the order of their times, fixed limits). A file may carry the Business Keys and the Agent Permits of its steps (`keys`, `permits`): the reader finds a signer there first, with its own key check and permit check (`checkKey`, `checkPermit`), then in what it holds (`signerOf`) | `deal-file-vectors.json` |
| `@openbusinesstrust/checker/door` | A door file (`obt-door+jwt`, at `/.well-known/obt-door`): where a business takes steps, signed with its holder key, at most 65 536 bytes; the newest file of a business wins (`checkDoor` with `heldIat`, `peekDoor`, `standingFor`). Draft: what a business holds after it asked for a door file, and the versions of a first step it may send (`doorOutcomeOf`: only 404 and 410 at the file's address say "no door file"). It reads no network | `door-vectors.json` |

`test/dealRunners.mjs` reads each vector file; the tests of each module run it.

## A call (OBT Part 4: `@openbusinesstrust/checker/present`, `/receive`, `/collect`)

A call is a request to another business's software that carries a Business Key, or an Agent Permit with its Business
Key, and their proof of who calls (OBT Part 4). `present` checks a call in each binding (HTTP, MCP, A2A): its form,
the key and permit results the receiver's own checks gave, the key binding with the receiver's id and its nonce, and the
call base and its digest (`checkCall`, `callBaseOf`, `callDigestOf`, `kbClaimsFor`, `receiverIdProblem`,
`makeNonceStore`, `isDeal`). `receive` answers a call that carries deal steps: it checks each step, gives a got note
for each step it takes, names each one it refuses with its code and word, and writes the answer of each binding
(`receiveCall`, `httpAnswerOf`, `mcpAnswerOf`, `a2aAnswerOf`); a receiver that serves a door file answers as a door
(version 1, draft). `collect` is the collection of steps at a door (version 1, draft): what a door gives on a `GET`,
and what a collector takes from the answer (`collectCall`, `httpCollectAnswerOf`, `takeCollected`, `nextFieldsOf`).
A step that names a permit comes with that permit (`permits` of the answer): the collector checks the step with a
permit it holds, or with the one of the answer when its own permit check (`checkPermit`) says that permit is valid.
Their vectors are `fixtures/present-vectors.json`, `receive-vectors.json` and `collect-vectors.json` (OBT Part 6
clause 6.8), read by `test/presentRunners.mjs`, `receiveRunners.mjs` and `collectRunners.mjs`. The keys and permits in
them are stand-ins: a vector gives the result of the key check and of the permit check.

**The door file (OBT Part 4 OBT-PRS-5.4-02, 5.4-04; version 1, draft).** `checkDoor` takes a file that was fetched
from the well-known place with or without the query `from=<key digest>` (`doorFileAddressOf(host, from)` writes that
address); a file of another key than the one asked is refused (`not_the_door_asked`). In `takes`, a version is a whole
number from 0 and a kind or a binding is a name; the answer's `takes` holds the versions, kinds and bindings that this
version knows, and a value of a later version is ignored. So is a member of `takes` that this version does not know
(a later version adds one, and one door file serves every reader): the answer does not hold it. A list left with no
known value: `takesNothing` is true, and `doorOutcomeOf` gives no version of a first step (`why: 'takes_nothing'`).
`takes.types` (1 to 16 `vct` URIs) is given as the file states it, or null.

**When a nonce is spent (OBT Part 4 OBT-PRS-6-03).** `checkCall` takes the nonce only for a call that passes the
KB-JWT's signature and audience AND whose Business Key is sealed by an issuer on the OBT issuer list. The receiver
says so with the option `keySealed`: `async (key) => (await keySealOf(key, { trustAnchors, trustAnchorIssuers,
trustAnchorPolicies, now })).sealed`. `keySealOf` (the main module) makes the first three steps of the key check and
reads no network. So a caller with no key, or with a key that it made itself, cannot fill the store of used nonces:
such a call gets the key check's own answer (`bad_key`), and its nonce is not taken.

**The nonce store (OBT Part 4 OBT-PRS-4.3-04, 4.3-05).** `makeNonceStore()` gives a receiver's nonces for one process.
`give()` makes a nonce and keeps nothing: 16 random bytes, the time, and the first 16 bytes of an HMAC-SHA-256 over
both under the store's key (54 base64url characters). `take(nonce)` gives the time of a nonce of this store that was
given at most 300 seconds before, not after the store's clock, and not used before; it then keeps the nonce as used
until 300 seconds after its time. A store with no room for one more used nonce refuses (`undefined`): it never drops
a nonce that it keeps, so a used nonce never passes again. `replaceKey()` gives the store a new key; the key before
it counts for 300 seconds more. `give` and `take` answer with a promise.

## An Agent Permit (OBT Part 2 clause 8.3, `@openbusinesstrust/checker/permit`)

An Agent Permit says that one outside agent may act for one business, for these acts, until this date (OBT Part 2).
Version 0 checks a permit the business signed with its holder key (Part 2 clause 7.2); a permit an issuer issued reads
`unknown_issuer`, because the OBT issuer list names no issuer for permits yet. The permit's only anchor is the
Business Key its `sub_id` names: check that key first, and give the check its result.

```js
import { checkKey } from '@openbusinesstrust/checker';
import { checkPermit } from '@openbusinesstrust/checker/permit';
import { checkPermitClaims } from '@openbusinesstrust/checker/permit-rules';
import { checkStep } from '@openbusinesstrust/checker/step';

const key = await checkKey(keyCompact, { /* as above, with no audience, nonce or requireHolderBinding */ beside: 'permit' });
const permit = await checkPermit(permitCompact, {
  key,                                          // the Business Key that sub_id names, as checkKey answered
  now,                                          // for a deal step: the time the receiver got it
  checkClaims: checkPermitClaims,               // the permit's data rules (Annex A.1, clause 5)
  typeMetadata, fetchStatusList,                // the type metadata bytes; uri => the business's list token
  act: 'order',                                 // the act asked for (for a deal step: its kind)
  audience, nonce, requireHolderBinding: true,  // in a call: this receiver, its nonce, and a KB-JWT required
});
// permit.verdict: 'valid' | 'not_valid' | 'do_not_rely' | 'unknown_issuer'; permit.steps: each step and its code;
// permit.kbClaims: the KB-JWT's payload as signed (a receiver reads the nonce there, and the call with callNamedBy of ./present; checkCall does both)
const step = await checkStep(stepCompact, { receivedAt, signer: permit.signer, own, record });
```

The `key` input is held to its `complete`: when the key check says it is not complete for a step other than the key
binding (no claim rules or no type metadata given to it), the permit is `do_not_rely` (`key_not_complete`, OBT
Part 2 OBT-PMT-8.3-05). A key checked with `beside: 'permit'` is complete when its other steps are made. A key result
with no `complete` is read as before.

`permit.signer` is null unless the verdict is `valid`; it is the input `signer` of `checkStep` for a step the agent
signed. A KB-JWT is read by the same function as a Business Key's (`holderBindingOf`). A business's status list is
refused when its `iat` or `exp` is no whole number from 0 to 253402300799, its `exp` is not after its `iat` or is more
than two hours after it, or its `ttl` is no positive whole number (OBT Part 2 OBT-PMT-9-03). `valid` needs the claim rules, the type metadata and the
status: without the first two the verdict is `do_not_rely`. The steps and their codes are Part 6 clause 6.9's. Its
vectors are `fixtures/permit-vectors.json`: permits signed with test keys whose private keys were thrown away, broken
copies signed again, and the inputs and verdict of each.

**How long a receiver keeps a status list.** Each check gives the `exp` and the `ttl` of the list that it read
(`statusListExp`, `statusListTtl`; `exp` and `ttl` of `standingStatusAt`). A receiver that keeps a list relies on it
until its `exp`, and for at most `ttl` seconds after it read it: `statusListUsable({ exp, ttl }, readAt, now)` (the
main module) says so. So after a business cancels a permit, a receiver that keeps lists refuses the permit at the
latest `ttl` seconds after its last read; the business chooses that time when it signs its lists (a short list:
some minutes of life, a `ttl` of a minute). Every status list (a receipt's, a key's, a permit's, a
standing step's) is refused when its `ttl` is more than its life (`exp` minus `iat`), when it has no `ttl`, when its
`exp` is not after its `iat`, and when it lives more than two hours; the token's times are read before the expiry, so
such a list is a broken list also when it has expired.

**The cancel note (version 1, draft).** `./cancel`: `checkCancelNote(note, { signer, now })` checks a business's
signed word that one of its Agent Permits is cancelled: a JWS with the header `alg` ES256 and `typ` `obt-cancel+jwt`, with
`iat` at its top level, and in its object `obt` exactly `from` and `permit` (the `typ` names the note: it has no other
version mark), signed with the holder key of the Business Key that
`from` names and with no other key. `signer` is the Business Key that the receiver holds for that business: a receiver
takes a note from no other. `makeCancelStore()` is what a receiver remembers: `take(checked)` gives the time it first
took a note for that permit (at most 64 notes of one business; past it `busy`, and `keptListsUsable(from)` is false),
and `cancelledAt(permit, from)` is the hook that `checkPermit` asks (its option `cancelledAt`): while the store holds
a note the status step fails with `permit_cancelled` and no list is read. The hook is for the check of a call or a
step as it arrives; a check for a past time is given none. A note counts only for a permit of the business that
signed it. The store holds a note at least for the longest life of a list, and forgets none on a read. A note that
was signed that long ago or more is taken and needs no room (`kept` false): no list from before it is in force.

**What a receiver needs of a Business Key (version 1, draft).** A holder may hide seven members of its key (Part 1
OBT-KEY-6.2-01: `KEY_ASK_MEMBERS` of `./present`). A receiver says which of them a call must show: its ask, a list of
1 to 7 of them, each once, in that order (`needsFault`). The ask goes out with every nonce: `receiveCall`'s option
`needs` puts it in every result, and the answers carry it (HTTP: the field `OBT-Needs`; MCP: beside the nonce; A2A: in
the entry, and in a refusal in the error detail's `metadata`, one JSON text). A door file names it as `takes.needs` (`checkDoor` answers `takes.needs`, or null). A READER of an ask (a door file, `OBT-Needs`, the ask of an MCP or an A2A answer) ignores a member name
that it does not know (`needsRead`, `needsOfList`, `needsOfText`: at most 32 names, each a member name, each once, the known ones in their order): a later version may add a member that a holder may hide, and the door itself holds a call to its ask. A receiver's OWN ask stays strict (`needsFault`). `checkCall` with
`needs` refuses a call whose key passes and does not show a named member: `member_not_shown`, with the word `again`
(the call made again with a key that shows them may pass) and `missing` (for the receiver: no binding carries it;
the caller reads the ask that comes with the refusal's new nonce), after the key and before the call digest. For a caller: `needsOfText` reads the field, and
`askWithinDoor(ask, doorNeeds)` says whether an ask in an answer stays within the signed door file: a caller shows no
member for an ask that names more. `membersNotShown(claims, needs)` reads what a checked key shows.

**A cancel note at a door (version 1, draft).** A door file says that its door takes a cancel note with `cancel` in
`takes.kinds`, after the kinds of step (`checkDoor` answers `takesCancel`). The note comes in a POST with the field
`OBT-Cancel` and no presentation. `takeCancel(note, { now, takes, own, keyOf, store, signGot })` of `./cancel` is the
door's whole word on it: the check, the store, and the receiver's signed word, which is a got note with `note` (the
name of the cancel note) in the place of `got`. A refusal has a word, `final` or `again`. The door gives ONE answer,
`not_verified`, when it holds no key of the business and when the signature does not verify: two answers would tell
anyone whose key a receiver holds. `httpCancelAnswerOf` gives the HTTP answer. The business checks the receiver's
word with `checkCancelGot(note, { cancel, signer, sentAt, answeredAt })` of `./got`, and keeps it.

**What a step of a mandate export rests on (version 1, draft).** An export is the business's own record. So
`replayMandate(export, { rules, signerOf })` of `./mandate-replay` also says, for each step that the business
signed, what backs it beyond that record. The export's optional member `notes` holds the other side's got notes and
refusal notes for those steps: the replay reads the notes there, and nowhere beside the export. `signerOf(payload, at)`:
the Business Key or the permit that the READER holds for a note's signer (the replay holds no key). The codes and the
verdict depend on the export alone; what a step rests on also depends on the keys that the reader gives. Each step
gets `rests`: `got_note` (the other side signed that it took the step), `refusal_note` (it signed that it refused it)
or `own_word` with `why` (`no_note`, `note_not_checked`, `note_refused`). Of a got note and a refusal note that both
pass (Part 11 OBT-TRM-7-19): a refusal whose word is `final` decides; after a refusal whose word is `again`, a got
note counts when the time that it states is later. A step whose check read a total or a count gets `totals`: how many
steps the total counts, how many of them the other side signed for, and `complete` (false when the replay does not
hold every step of the total); a step whose code is `not_checked` gets none. The answer has the sums (`rests`) and
each note that backs no step (`notes`). The work that an export can ask for is bounded: a note text is read once, at
most 8 notes are read for one step (`REPLAY_NOTES_PER_STEP`), and the reader's hook is asked at most once for each
note that is read that far, with a payload that is in its form (`gotFormOf` of `./got`, `refusedFormOf` of `./refused`:
the form of a note alone, with no step and no key). No code and no verdict changes.

**Cancel notes in a deal file (version 1, draft).** A deal file may hold `cancels`: at most 64 entries
`{ note, got, sentAt?, notedAt? }`, a cancel note with the receiver's signed word for it (and the business's own call
around that word). `replayDeal` checks each (`cancel_refused`, `cancel_word_refused`: problems with no entry, and
`cancel`, the place in the list). A step under a permit that its receiver got AFTER the time of that receiver's word,
for a cancel note of that permit that the permit's business signed, does not bind that business: the problem is
`after_cancel_note`, and the step is not of the record. A step that the receiver got in the same second stands.

**The checker's own clock (version 1, draft).** `checkPermit`'s `now` is the time that the check is about. A check
of a call or a step as it arrives gives nothing more. A later checker, which reads for the time of a past step, gives
its own clock as `currentTime`. A permit's status list that is dated more than 300 seconds after that clock is not
read (`list_not_yet`), whatever it shows: a business that signed a list for a later hour before it cancelled a permit
would else show that permit valid after the cancel. A list from after `now` and not after the clock is read, as before
(9-01). A standing step's list needs no such rule: it counts only when its `iat` has passed (`standingStatusAt`).

**The kept status list (OBT Part 2 OBT-PMT-8.4-01).** `permit.statusListToken` is the status list token whose answer
the check read, as it came (else null). The receiver of a deal step keeps it with the step: it is the business's own
signed word that the permit was not cancelled then. A later check gives it back as the option `statusListToken`: the
check then fetches nothing, and reads the kept token for `now` (the time the step was received) by every rule of
9-03. So a list that the business signs later, whatever its `iat`, does not undo the step. A checker sees a list's
`iat`, never when it was signed: with no kept token, a later list with an older `iat` that shows 1 reads "cancelled at
that time". `receiveCall` gives the token to `take` as `permitStatus`, for a step that the call's own permit signed; a
deal file carries it in an entry's `permitStatus`, and `replayDeal` gives it to the reader's own permit check as its
fourth argument, `{ statusListToken }`.

## The mandate as ODRL (OBT Part 2 clause 11.2, a test only)

`test/mandateOdrl.test.ts` reads every mandate the profile's check takes (the vectors and the example of Annex C.10) as
JSON-LD with local copies of the ODRL context and the profile's context (`fixtures/odrl/`), in safe mode, and checks it
with an ODRL validator that knows the profile: no member dropped, no relative term, no result. It reaches no network:
its document loader serves the two local copies and throws on any other address. The package's runtime has no
dependency; these are test tools only (`devDependencies`, exact versions, installed with `npm ci --ignore-scripts`):

| Package | Version | Licence | What for |
| --- | --- | --- | --- |
| `jsonld` | 8.3.3 | BSD-3-Clause | JSON-LD 1.1: expansion and RDF, in safe mode |
| `n3` | 1.26.0 | MIT | Turtle and N-Quads |
| `odrl-validator` | 0.2.0 | MIT | The ODRL 2.2 information model as SHACL shapes (R02 to R120), with profiles |

With what they need, they add 503 packages to the lock file, none of them to the runtime. Their licences: MIT (472),
ISC (10), BSD-2-Clause (8, one of them stated only in its README: `negotiate`, FreeBSD licence), BlueOak-1.0.0 (5),
BSD-3-Clause (4), Apache-2.0 (3), WTFPL or MIT (1). No package already in the lock file changed.

## The rules bundles

`rules/receipt-rules.mjs` is the receipt rules package (`@openbusinesstrust/receipt-rules`, `packages/receipt-rules`:
the one module an issuer runs before it signs), built with its schema, annex and code lists. Never edit it: the
package's bundle script writes it (`cd packages/receipt-rules && npm run bundle`), and its first line names the sha256
of its inputs. The first issuer's tests fail when the bundle is not built from today's inputs, or when it answers a
claims case differently from the package. `rules/key-rules.mjs` is the same package's Business Key rules
(`src/keyCheck.ts`), and `rules/step-rules.mjs` its deal step rules (`src/stepCheck.ts`: the schema of Part 11 Annex
E.1 and the rules of clause 5 a schema cannot state), and `rules/permit-rules.mjs` its Agent Permit rules
(`src/permitCheck.ts`: the schema of Part 2 Annex A.1 and the rules of clause 5 a schema cannot state), built the same
way by the same script, with the same two locks.

## The fixtures

`fixtures/` holds an EXAMPLE: an example root authority, an example issuer, a receipt and Business Keys it sealed (the
`key-*` files, with `key-vectors.json`), their status lists (valid and cancelled) and two documents. None of them is
real. They were made by the
first issuer's own software (its SD-JWT issuer and receipt rules), which is not part of this repository; their
"now" is in `fixtures/fixtures.json`. The tests and the landing page's examples read them.

`npm test` runs the checker over them; the first issuer's own tests run it over a receipt its real issuing code made.

**A seal is a seal (OBT Part 3 OBT-RCP-10-08).** A certificate of a listed issuer under a listed authority counts as
its seal only when its certificate policies hold an OID that the issuer's service names on the issuer list (Part 5
Table 3, `OBTSealPolicies`; `trustAnchorsAt` gives them as `trustAnchorPolicies`) and its extended key usage, when it
has one, holds none of serverAuth, clientAuth, emailProtection and anyExtendedKeyUsage. Else the chain reads "signed
by an unknown issuer": a website or e-mail certificate that the same authority issued to the same company never
seals. The same holds for the certificate of a status list and of an upload to the OBT host. The example authority's
seals have the stand-in policy `2.999.1` (the example arc of ITU-T X.660); `receipt-seal-<kind>.sd-jwt` are receipts
under nine kinds of certificate of the example issuer (two are seals, seven are not).

**A text as sent.** The checker trims nothing (Part 3 OBT-RCP-8.3-02, 9.3-01): a receipt, a Business Key, a permit or a
fetched status list token with white space before or after it, a line end too, is refused (`malformed` at parsing; a
list served so is not read: `bad_status_list`). So each `.sd-jwt` and `.jwt` file of this folder holds the text and no
line end. Seven files hold white space on purpose, and their names say so (`...-line-end-after`, `...-space-before`,
`...-tab-before`). A caller that reads a text from a file that an editor saved takes the line end away itself;
`asSent(text)` gives the text, or a RangeError when it has white space before or after it.

**The vectors, as data** (`fixtures/vectors.json`): 129 cases, each a receipt of this folder, the inputs a checker is
given (the issuer list, the CRLs, the time stamp, the status list, the document, the time; what a vector leaves out is
in `defaults`) and what Part 3 clause 8.2 makes of it. A checker conforms when it gives each vector's `expect.verdict` and
`expect.complete`; `expect.steps` names the steps of this checker that did not pass, by its own codes (informative for
another checker). `test/vectorOptions.mjs` is the one reading of a vector into options, and `test/vectors.test.ts` holds
this checker to every vector; `test/codeCoverage.test.ts` holds that each code of Part 6 clause 5 is reached by a
receipt or key vector, but for the five Part 6 clause 6.2 names. The claim rules alone have their own vectors: the
spec's `receipt-v0/vectors.json`.
`type-metadata.json` is a byte copy of the spec's `receipt-v0/type-metadata.json` (the receipts' `vct#integrity` names
it); the test checks that it is the file `vct#integrity` names.

**The key vectors** (`fixtures/key-vectors.json`): 76 cases, each a Business Key of this folder (`key-*`), made under
the same example authority, read the same way (`keyOptionsOf`), held by `test/keyVectors.test.ts`. A vector may also
give the checker's `audience` and `nonce` (null: none given) and `require_holder_binding`, or `beside` (the place of
a key shown with no presentation). OBT Part 6 clause 6.6 lists
the cases: a key as issued and as shown, with a member hidden; each way a KB-JWT fails; each way the payload, a
disclosure, the seal or the key's list can be wrong; each code of Part 6 clause 5.3 that a signed key can reach. `key-type-metadata.json` is
a byte copy of the spec's `business-key-v0/type-metadata.json`. The claim rules alone have their own vectors: the
spec's `business-key-v0/vectors.json`.

## The OBT host's upload check (`@openbusinesstrust/checker/host`)

OBT-RCP-9.5-02: the OBT host accepts an upload to an issuer's folder, with no password, when the token is signed by a
key registered for that folder, whose certificate names the folder's issuer (`issuer` in the registry: its
organizationIdentifier), whose chain reaches the OBT issuer list under that issuer's pin and whose certificate is not
revoked now, its `sub` equals the URI it is uploaded to, its `iat` is newer than the copy it replaces, and its `exp`
is in the future. It never changes a token. The host operator takes a revoked key off the folder's registry (9.5-03);
this check refuses it whether or not it is still there.

```js
import { acceptStatusListUpload, spkiSha256 } from '@openbusinesstrust/checker/host';

const answer = await acceptStatusListUpload({
  uri: 'https://openbusinesstrust.eu/status/<folder>/receipts/1',  // where it is PUT, and served
  body,                                                             // the request body, exactly as it came
  registry: [{ folder: '<folder>', issuer: '<its organizationIdentifier>', keys: [await spkiSha256(sealCertificateDer)] }],
  current: stored ? { token: stored.token, iat: stored.iat } : null,
  now: new Date(),
  trustAnchors, trustAnchorIssuers, trustAnchorPolicies,            // the OBT issuer list, as a checker takes it (all three required)
  fetchCrl: (uri) => fetch(uri).then(async (r) => new Uint8Array(await r.arrayBuffer())), // the signer's revocation
});
// { ok: true, outcome: 'stored', token, iat, exp, replaces }: store `token` as it is (it is the body), and only while
//   `replaces` is still the stored copy (null: while none is); else check the upload again against the copy now there
// { ok: true, outcome: 'unchanged', token, iat, exp }: the stored copy again, nothing to write
// { ok: false, status: 400 | 403 | 409 | 413 | 422 | 500 | 503, code, detail }: answer `status` (503: the signer's
//   revocation could not be read, try again; 500: the host was given no issuer list, or the folder no issuer)
```

An upload is checked at the current time, so only the authority's CRL fetched now shows that its signer is not revoked
(OBT-RCP-10-07): while the distribution point cannot be reached, an upload waits (503) and the issuer tries again. A CRL
the host keeps in `revocationLists` still shows a revocation. An issuer's lists expire two hours after their `iat`, so
it uploads the next one well before.

A pure function: no storage, no clock of its own, and no network but the `fetchCrl` it is given, so any host wraps it. Beyond 9.5-02 it refuses a list that
Part 3 clause 9.3 forbids, as the reference checker does when it reads a list: not `statuslist+jwt` with `x5c` and ES256, no `ttl`, not the list's bits per entry (1 for a
Business Key list, under the folder's `keys/`; 4 for any other: `listBitsOf`), `exp` not after `iat` or more than two hours after
it, a `ttl` of more than `exp` minus `iat`, a list that does not inflate, a signing certificate not valid now. A body that is not exactly one compact JWS (a
line end included) is refused, never trimmed, and so is a part that is not the one canonical base64url text of its
bytes (other trailing bits verify too, so anyone holding the token first could block the issuer's own copy). The
stored copy again is `unchanged`; another copy that is not newer is 409, so a stale list never replaces a fresh one.
The write is conditional on `replaces`, so two uploads at once never let the older one land last.

