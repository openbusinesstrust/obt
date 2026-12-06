# OBT checker: receipts and Business Keys

The check a relying party runs on an Open Business Trust compliance receipt before it relies on it: OBT Part 3,
clause 8.2, in its order. And the check of a Business Key: OBT Part 1, clause 8.2 (below). Plain ES modules, no
dependency: it runs in a browser (the landing page's checker, which sends nothing anywhere) and in Node 20+, on
WebCrypto.

Not on npm yet (`private: true`).

```js
import { checkReceipt } from '@openbusinesstrust/checker';
import { checkReceiptClaims } from '@openbusinesstrust/checker/rules';

const result = await checkReceipt(compactSdJwt, {
  trustAnchors: [rootCertificateDer],          // the OBT issuer list (Part 3 clause 10); none: "an unknown issuer"
  trustAnchorIssuers: [listedIssuers],        // for each anchor, the organizationIdentifiers the list names (10-06)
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
| 2. Header; the chain from `x5c` to a trust anchor; never a key from the issuer's domain | `header`: `typ`, `alg`, `x5c`, the header's `iat` equal to the claims' (6.1-04); the chain (below). An unanchored chain answers `unknown_issuer`, never `valid` (8-02) |
| 3. Signature; `iss` bound by the certificate | `signature`: ES256; `iss` among the certificate's URIs; `iss_reg_id`, when present, equal to its organizationIdentifier |
| 4. The time stamp, the chain at its time | `timestamp` (`src/timestamp.mjs`, read before step 2): an RFC 3161 reply, DER only; granted; a CMS SignedData over a TSTInfo of version 1 whose imprint is the SHA-256 of the issuer-signed JWT; one signer, its certificate in the token, its extended key usage critical and only timeStamping (RFC 3161 2.3), no CA; the signed attributes name the content type, the TSTInfo's digest and the signer's certificate by its hash (ESS signingCertificateV2 or signingCertificate); the signature valid (ECDSA P-256/P-384/P-521 or RSA PKCS#1 v1.5, SHA-2); the signer chained to a `timeStampAnchors` root at genTime; genTime not before the receipt's `iat` (5 minutes of clock skew) and not in the future. Then the seal's chain is checked at genTime, not now (10-04): a seal expired since stays valid. A stamp that fails is `not_valid`; a good stamp from an authority not among the anchors, or in a form not read here (RSA-PSS, a curve it does not know), is not run and the chain is checked now; an anchor it cannot read is skipped, and every CA certificate with the right name is tried (a CA that rolled its key, a CA that moved from RSA to EC), an anchor may be the authority's own certificate (a trusted list that names it), and the search is bounded (copies dropped, at most 16 certificates and 32 signature checks: a token built to explore every path is "not read", at once). `ok: false` is broken; `ok: null` is an authority not on the list (its time is not relied on either), a stamp it cannot read (a reply over 64 KB is not parsed at all), or a chain that holds only when a critical extension it does not apply is ignored (nameConstraints, policyConstraints); a trusted authority's chain that holds only when the stamp's time is ignored (a certificate expired when it stamped) is broken. No stamp given: not run, the chain is checked now. The same reader is `@openbusinesstrust/checker/timestamp`: the issuer's server keeps a stamp only when it reads as good there |
| 4, revocation: the chain at its time not revoked (10-07) | `revocation`: each certificate below the anchor by a CRL of its issuer (RFC 5280 5, `parseCrl` in `src/x509.mjs`): signed by the issuer with cRLSign allowed, no critical extension this reader does not apply (a delta CRL), an issuing distribution point only for the certificates of its scope (its URIs name the certificate's CRL address, its kind of certificate is the certificate's; another scope, such as some reasons only or an indirect CRL, does not count), issued by now; the CRLs given and, with `fetchCrl`, always the certificate's own distribution points too (so an older CRL given cannot hide a newer one; at most 8 given and 8 fetched, kept apart). Any CRL that counts may show a revocation. Only some show that the certificate was NOT revoked at the time checked: one fetched from its distribution point, when issued at or after that time or current now while the certificate is still valid; one given, only when the checker cannot fetch it (no `fetchCrl`, or a certificate with no distribution point) and only when issued at or after that time. When the point cannot be reached, a CRL given never shows the absence. A listing in any CRL that counts, at or before the time checked (a key compromise's earlier invalidity date when it has one; for any other reason the CRL's time), is `seal_revoked` (not valid), even when a newer CRL no longer lists it; with no trusted time stamp, a revocation from after the receipt's `iat` is `not_checked` instead (only a stamp proves the receipt sealed before it). Every certificate of the chain is read, and the answer is its earliest revocation: so a seal revoked after the receipt's `iat` never hides an intermediate revoked before it. A CRL's silence speaks for a certificate only when it was issued before the certificate expired, or keeps expired certificates' entries (expiredCertsOnCRL, `expiredCertsSince`, no later than the expiry); when none speaks, `not_checked`. A hold is read in time order: a later CRL that speaks for the certificate and has no entry takes it back (a hold taken back never counts), a CRL that lists it again holds it again, a hold that a later CRL lists under another reason stands from the hold's own time; a hold not taken back stands only when the newest CRL that lists it is current now, or was issued at or after the certificate expired (after that no CRL takes it back); otherwise it is `not_checked` (it may have been taken back since). removeFromCRL appears only in a delta CRL, which is not read. When the newest CRL that counts is past its next update, the answer says a revocation published since is not seen. No CRL that counts: `not_checked` (not complete, never passed). The time-stamping authority's own certificate is not checked for revocation yet (Part 8 T19, open) |
| 5. Disclosures, then the claims | `disclosures` (RFC 9901), `claims` (the rules bundle) |
| 6. `vct` and `vct#integrity` | `type` |
| 7. `nbf`, `exp` | `time` |
| 8. The status list: signature, `sub`, `iat`, `exp`, the value | `status`: 4 bits per entry (Token Status List draft 20); `exp` required, and read first: past it, the list's answer is not read (`list_expired`: the receipt is not relied on, a key is `do_not_rely`), whatever its certificate (a stopped issuer's last list outlives its seal, 9.3-02); signed by the receipt's issuer (9.3-03): for a listed issuer, a certificate whose chain reaches the OBT issuer list under the issuer's pin and that names the same organizationIdentifier, whatever its key, with the receipt's `iss` among its URIs when it names any (a renewed seal counts; the same key under another identity, a seal bound to other origins only, or a chain to no listed authority, is `bad_status_list`), and whose certificate was not revoked at the time of the check (9.3-04: revoked, the list's answer is not used, `list_seal_revoked`; not known, a "valid" is `list_seal_not_checked`, never a passed step); for an unknown issuer, the same key, whose revocation no listed authority can tell (`list_seal_not_checked`); a reserved value is "do not rely" (9.2). The OBT standby key (9.6) is not accepted yet: such a list fails closed. Not refused yet: a list with no `ttl`, or whose `exp` is more than two hours after its `iat` (9.3-01, 9.3-02; OBT Part 6 clause 6.2) |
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
  trustAnchorIssuers: [listedIssuers],             // per anchor: the issuers the list names under it (OBT-RCP-10-06)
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
// result.steps: parse, header, signature, revocation, disclosures, claims, type, time, status, holder
```

| Part 1 clause 8.2 | Here |
| --- | --- |
| 8-01: parse, with the KB-JWT | `parse` |
| 8-01: Part 3 steps 2, 3, 5 and 6, "receipt" read as "key" | `header`, `signature`, `revocation` (the chain at the time of the check: a key carries no time stamp, so a seal revoked or expired since issue makes the key not valid, and a revocation not checked makes it "do not rely"), `disclosures` (also: only the members 6.2-01 lets a holder hide, no disclosable member or array element elsewhere, none of them in clear, each digest once, and the digest counts of 6.2-02), `claims` (the key rules bundle), `type` |
| 8-03, 8-07: `nbf`, `exp`, and `exp` not after the seal | `time` |
| 8-07: every `by` is the certificate's organization | `claims`: the key rules (5.6-02: `by` is `iss_reg_id`), then this checker's own comparison with the seal (the rules alone cannot see it) |
| 8-02: the status, one bit per key | `status`: a list of 1 bit per entry, signed by the key's issuer, `sub` the key's list; 1 is "do not rely". Not read (no fetcher, unreachable, or past its `exp`: `list_expired`): "do not rely" too |
| 8-04: the KB-JWT | `holder`: `typ` kb+jwt, ES256 by the `cnf` key (exactly `kty`, `crv`, `x`, `y`), no `crit`; `aud`, `nonce` and `sd_hash` present; `sd_hash` over what was shown, `iat` within 300 seconds, `aud` and `nonce` the checker's. No KB-JWT: not run (the key proves its facts, not who handed it), or refused when `requireHolderBinding`, which also refuses a check with no audience or nonce to compare |

8-05 (the issuer on the list for each fact, its `as_of` within the checker's policy) and 8-06 (match by identifier,
never by name; a missing fact is "not stated") are the relying party's own policy: `result.claims` holds the facts.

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

const key = await checkKey(keyCompact, { /* as above */ });
const permit = await checkPermit(permitCompact, {
  key,                                          // the Business Key that sub_id names, as checkKey answered
  now,                                          // for a deal step: the time the receiver got it
  checkClaims: checkPermitClaims,               // the permit's data rules (Annex A.1, clause 5)
  typeMetadata, fetchStatusList,                // the type metadata bytes; uri => the business's list token
  act: 'order',                                 // the act asked for (for a deal step: its kind)
  audience, nonce, requireHolderBinding: true,  // in a call: this receiver, its nonce, and a KB-JWT required
});
// permit.verdict: 'valid' | 'not_valid' | 'do_not_rely' | 'unknown_issuer'; permit.steps: each step and its code;
// permit.kbClaims: the KB-JWT's claims (a receiver reads obt_call and the nonce there, Part 4)
const step = await checkStep(stepCompact, { receivedAt, signer: permit.signer, own, record });
```

`permit.signer` is null unless the verdict is `valid`; it is the input `signer` of `checkStep` for a step the agent
signed. A KB-JWT is read by the same function as a Business Key's (`holderBindingOf`). A business's status list is
refused when its `iat` or `exp` is no whole number from 0 to 253402300799, its `exp` is not after its `iat` or is more
than two hours after it, or its `ttl` is no positive whole number (OBT Part 2 OBT-PMT-9-03). `valid` needs the claim rules, the type metadata and the
status: without the first two the verdict is `do_not_rely`. The steps and their codes are Part 6 clause 6.9's. Its
vectors are `fixtures/permit-vectors.json`: permits signed with test keys whose private keys were thrown away, broken
copies signed again, and the inputs and verdict of each.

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

**The vectors, as data** (`fixtures/vectors.json`): 122 cases, each a receipt of this folder, the inputs a checker is
given (the issuer list, the CRLs, the time stamp, the status list, the document, the time; what a vector leaves out is
in `defaults`) and what Part 3 clause 8.2 makes of it. A checker conforms when it gives each vector's `expect.verdict` and
`expect.complete`; `expect.steps` names the steps of this checker that did not pass, by its own codes (informative for
another checker). `test/vectorOptions.mjs` is the one reading of a vector into options, and `test/vectors.test.ts` holds
this checker to every vector; `test/codeCoverage.test.ts` holds that each code of Part 6 clause 5 is reached by a
receipt or key vector, but for the five Part 6 clause 6.2 names. The claim rules alone have their own vectors: the
spec's `receipt-v0/vectors.json`.
`type-metadata.json` is a byte copy of the spec's `receipt-v0/type-metadata.json` (the receipts' `vct#integrity` names
it); the test checks that it is the file `vct#integrity` names.

**The key vectors** (`fixtures/key-vectors.json`): 58 cases, each a Business Key of this folder (`key-*`), made under
the same example authority, read the same way (`keyOptionsOf`), held by `test/keyVectors.test.ts`. A vector may also
give the checker's `audience` and `nonce` (null: none given) and `require_holder_binding`. OBT Part 6 clause 6.6 lists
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
  trustAnchors, trustAnchorIssuers,                                 // the OBT issuer list, as a checker takes it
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
Part 3 clause 9.3 forbids, even where the reference checker does not yet refuse it when it reads a list (no `ttl`, an
`exp` not after its `iat`, and the two hours: OBT Part 6 clause 6.2): not `statuslist+jwt` with `x5c` and ES256, no `ttl`, not the list's bits per entry (1 for a
Business Key list, under the folder's `keys/`; 4 for any other: `listBitsOf`), `exp` not after `iat` or more than two hours after
it, a list that does not inflate, a signing certificate not valid now. A body that is not exactly one compact JWS (a
line end included) is refused, never trimmed, and so is a part that is not the one canonical base64url text of its
bytes (other trailing bits verify too, so anyone holding the token first could block the issuer's own copy). The
stored copy again is `unchanged`; another copy that is not newer is 409, so a stale list never replaces a fresh one.
The write is conditional on `replaces`, so two uploads at once never let the older one land last.

