# OBT receipt checker

The check a relying party runs on an Open Business Trust compliance receipt before it relies on it: OBT Part 3,
clause 8.2, in its order. Plain ES modules, no dependency: it runs in a browser (the landing page's checker, which sends
nothing anywhere) and in Node 20+, on WebCrypto.

Not on npm yet (`private: true`).

```js
import { checkReceipt } from '@openbusinesstrust/checker';
import { checkReceiptClaims } from '@openbusinesstrust/checker/rules';

const result = await checkReceipt(compactSdJwt, {
  trustAnchors: [rootCertificateDer],          // the OBT issuer list (Part 3 clause 10); none: "an unknown issuer"
  checkClaims: checkReceiptClaims,             // Annex A.1, clause 5 and the country annex
  typeMetadata: typeMetadataBytes,             // the file the receipt's vct names
  fetchStatusList: (uri) => fetch(uri).then((r) => r.text()),
  document: invoiceFileBytes,                  // the file in hand, for the binding
  timeStamp: stampBytes,                       // the bytes served at <address>/timestamp (OBT-RCP-7-04), when the holder has them
  timeStampAnchors: [qualifiedTsaRootDer],     // the time-stamp authorities a stamp is relied on from
  revocationLists: [crlDer],                   // CRLs the holder passes along (OBT-RCP-10-07), tried first
  fetchCrl: (uri) => fetch(uri).then(async (r) => new Uint8Array(await r.arrayBuffer())), // the seal's CRL point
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
| 4, revocation: the chain at its time not revoked (10-07) | `revocation`: each certificate below the anchor by a CRL of its issuer (RFC 5280 5, `parseCrl` in `src/x509.mjs`): signed by the issuer with cRLSign allowed, no critical extension this reader does not apply (an issuing distribution point, a delta CRL), issued by now, and issued at or after the time checked or current at it; given CRLs first, then the certificate's distribution points (`fetchCrl`). The newest decides; a listing at or before the time checked, or a key compromise's earlier invalidity date, is `seal_revoked` (not valid). No CRL that counts: `not_checked` (not complete, never passed) |
| 5. Disclosures, then the claims | `disclosures` (RFC 9901), `claims` (the rules bundle) |
| 6. `vct` and `vct#integrity` | `type` |
| 7. `nbf`, `exp` | `time` |
| 8. The status list: signature, `sub`, `iat`, `exp`, the value | `status`: 4 bits per entry (Token Status List draft 20); signed by the receipt's issuer (the same key, or a renewed seal with the same organizationIdentifier and URIs, 9.3-03); `exp` required and not past; a reserved value is "do not rely" (9.2). The OBT standby key (9.6) is not accepted yet: such a list fails closed |
| 9. The binding to the document in hand | `binding`: the file's SHA-256 against `file_sha256`; an e-invoice against `einvoices` (OBT-RCP-5.3-18, 5.3-19): the SHA-256 of its business document in Exclusive XML Canonicalization (`src/xmlCanonical.mjs`, also exported as `@openbusinesstrust/checker/xml` for an issuer that makes the hash), then the entry's syntax, BT-24 and BT-23 against the XML; a GOBL envelope against `gobl` (its `uuid` and `dig`, and the body's digest by GOBL's short rule; a body the short rule does not confirm is "not confirmed", never a pass) |

The chain (RFC 5280 6.1, the parts a receipt needs): each certificate signed by the next and the last by an anchor;
every certificate above the seal a CA with keyCertSign, within its path length; the seal no CA, with digitalSignature
or nonRepudiation; no unknown critical extension (name and policy constraints are not applied, so a certificate that
makes them critical is refused); no self-signed certificate in `x5c` (6.1-02, 10-05); at most five certificates; each
valid now. Certificates: ECDSA P-256 / P-384 and RSA (PKCS#1 v1.5) with SHA-256 / SHA-384; the receipt itself is ES256
only. Limits: a status list inflates to at most 1 MiB.

## The rules bundle

`rules/receipt-rules.mjs` is the receipt rules package (`@openbusinesstrust/receipt-rules`, `packages/receipt-rules`:
the one module an issuer runs before it signs), built with its schema, annex and code lists. Never edit it: the
package's bundle script writes it (`cd packages/receipt-rules && npm run bundle`), and its first line names the sha256
of its inputs. The first issuer's tests fail when the bundle is not built from today's inputs, or when it answers a
claims case differently from the package.

## The fixtures

`fixtures/` holds an EXAMPLE: an example root authority, an example issuer and a receipt it sealed, its status lists
(valid and cancelled) and two documents. None of them is real. They were made by the
first issuer's own software (its SD-JWT issuer and receipt rules), which is not part of this repository; their
"now" is in `fixtures/fixtures.json`. The tests and the landing page's examples read them.

`npm test` runs the checker over them; the first issuer's own tests run it over a receipt its real issuing code made.

**The vectors, as data** (`fixtures/vectors.json`): 36 cases, each a receipt of this folder, the inputs a checker is
given (the issuer list, the CRLs, the time stamp, the status list, the document, the time; what a vector leaves out is
in `defaults`) and what Part 3 clause 8.2 makes of it. A checker conforms when it gives each vector's `expect.verdict` and
`expect.complete`; `expect.steps` names the steps of this checker that did not pass, by its own codes (informative for
another checker). `test/vectorOptions.mjs` is the one reading of a vector into options, and `test/vectors.test.ts` holds
this checker to every vector. The claim rules alone have their own vectors: the spec's `receipt-v0/vectors.json`.
`type-metadata.json` is a byte copy of the spec's `receipt-v0/type-metadata.json` (the receipts' `vct#integrity` names
it); the test checks that it is the file `vct#integrity` names.

## The OBT host's upload check (`@openbusinesstrust/checker/host`)

OBT-RCP-9.5-02: "The OBT host shall accept an upload to an issuer's folder, with no password, when the token is
signed by a key registered for that folder, its `sub` equals the URI it is uploaded to, its `iat` is newer than the copy
it replaces, and its `exp` is in the future. It shall never change a token."

```js
import { acceptStatusListUpload, spkiSha256 } from '@openbusinesstrust/checker/host';

const answer = await acceptStatusListUpload({
  uri: 'https://openbusinesstrust.eu/status/<folder>/receipts/1',  // where it is PUT, and served
  body,                                                             // the request body, exactly as it came
  registry: [{ folder: '<folder>', keys: [await spkiSha256(sealCertificateDer)] }],
  current: stored ? { token: stored.token, iat: stored.iat } : null,
  now: new Date(),
});
// { ok: true, outcome: 'stored', token, iat, exp, replaces }: store `token` as it is (it is the body), and only while
//   `replaces` is still the stored copy (null: while none is); else check the upload again against the copy now there
// { ok: true, outcome: 'unchanged', token, iat, exp }: the stored copy again, nothing to write
// { ok: false, status: 400 | 403 | 409 | 413 | 422, code, detail }: answer `status`
```

A pure function: no storage, no network, no clock of its own, so any host wraps it. Beyond 9.5-02 it refuses what a
checker would (Part 3 clause 9.3): not `statuslist+jwt` with `x5c` and ES256, no `ttl`, not 4 bits, `exp` more than two hours after
`iat`, a list that does not inflate, a signing certificate not valid now. A body that is not exactly one compact JWS (a
line end included) is refused, never trimmed, and so is a part that is not the one canonical base64url text of its
bytes (other trailing bits verify too, so anyone holding the token first could block the issuer's own copy). The
stored copy again is `unchanged`; another copy that is not newer is 409, so a stale list never replaces a fresh one.
The write is conditional on `replaces`, so two uploads at once never let the older one land last.

