# The OBT checker in detail

The reference of `@openbusinesstrust/checker`: each check with its options, its steps, its codes and its test vectors.
New to the package? Read [README.md](README.md) first.

A receipt is checked by OBT Part 3 clause 8.2, in its order. A Business Key is checked by OBT Part 1 clause 8.2. The
specification is in the `spec/` folder of the public repository (https://github.com/openbusinesstrust/obt).

- [Import and types](#import-and-types)
- [Try it in a minute](#try-it-in-a-minute)
- [Draft parts of finished entry points](#draft-parts-of-finished-entry-points)
- [The naming rule](#the-naming-rule-obt-part-0-clause-91)
- [The receipt check](#the-receipt-check-obt-part-3-clause-82)
- [The Business Key](#the-business-key-obt-part-1)
- [An approval record](#an-approval-record-obt-part-2-clause-12-openbusinesstrustcheckerapproval)
- [A deal step](#a-deal-step-obt-part-11-clause-9-openbusinesstrustcheckerstep)
- [Version 1 of a deal step](#version-1-of-a-deal-step-draft)
- [A call](#a-call-obt-part-4-openbusinesstrustcheckerpresent-receive-collect)
- [An Agent Permit](#an-agent-permit-obt-part-2-clause-83-openbusinesstrustcheckerpermit)
- [The mandate as ODRL](#the-mandate-as-odrl-obt-part-2-clause-112-a-test-only)
- [The rules bundles](#the-rules-bundles)
- [The fixtures](#the-fixtures)
- [The OBT host's upload check](#the-obt-hosts-upload-check-openbusinesstrustcheckerhost)

## Import and types

The package is ES modules only, so `import` it. Node's `require` loads it from Node 20.19 and 22.12 (require of an ES
module).

Each check has its own entry point (`@openbusinesstrust/checker/permit`, `/step`, ...). TypeScript therefore needs
`"moduleResolution"` set to `node16`, `nodenext` or `bundler`. The old `node` (node10) resolution finds no entry point
but the main one.

The types need no DOM library. `SubtleCrypto`, `CryptoKey` and `JsonWebKey` come from the platform's own `crypto`,
which a browser project and a Node project with `types: ["node"]` both read. The main entry point exports all three.
`./package.json` is exported too.

Every list and table that the package exports is frozen, and a rules bundle gives each caller its own copy of its
lists and sets. So a caller that changes what it got changes no check.

## Try it in a minute

After a clone, with Node 20.19 or newer and no install:

```sh
node packages/obt-checker/demo.mjs                                  # a tour: twelve example cases, one line each
node packages/obt-checker/demo.mjs "cancelled on the status list"   # one case: each step of its check
node packages/obt-checker/demo.mjs --list                           # the name of every case
node packages/obt-checker/examples/first-check.mjs                  # the call itself, with every input written out
```

The tour runs the checker on cases from the vector files: an example receipt, Business Key and Agent Permit. The other
cases show what the checker says when one is changed, cancelled, under a website certificate, or from an issuer on no
list. None is real, and no network is read.

`examples/first-check.mjs` is the check of one receipt with each input named: who you trust, when you check, what you
fetch and what you hold. Change one and run it again.

The demo, the examples and the vector files (`fixtures/`) are in the repository, not in the npm package. The npm
package holds `src`, `rules`, the README, this file, the licence and the third-party notices. The vector files are also
published as the package `@openbusinesstrust/spec-data`.

## Draft parts of finished entry points

Some parts of the finished entry points are drafts too, for a version 1 deal step or for the cancel note. Their types
carry the tag `@experimental`, so an editor shows them so:

- the options `currentTime` and `cancelledAt` of `./permit`;
- the record's members for a version 1 step of `./step` (`dealDeclined`, `answeredRefused`, `delivered`, `followsHeld`
  and the ones beside them), with its `STEP_TYP_1`, `STEP_AGAIN` and `version1OnlyOf`;
- what a replay of `./mandate-replay` says a step rests on (`signerOf`, `rests`, `totals`, `notes`);
- the forms of a payment note in `./step-rules` (`stepFormHolds`);
- the place `copy` of a key that is shown beside something else (`beside` of `checkKey`).

Leave them out, and a check of a receipt, a key, a permit or a version 0 step is the finished one.

## The naming rule (OBT Part 0 clause 9.1)

In an OBT document that is a JWT, the top level holds only these names:

- the names that IANA registers and that OBT uses with the registered meaning (`iat`, `exp`, `iss`, ...);
- the names of SD-JWT and SD-JWT VC;
- the claims of ETSI TS 119 472-1 that a credential uses;
- one claim, `obt`.

Every name of OBT's own is a member of `obt`. `./claim` is the only module that knows this rule (`readClaims`,
`claimsOf`).

Every OBT document is in that form:

| Document | Form |
| --- | --- |
| Deal step | `{ "iat": ..., "obt": { "kind": ..., "from": ..., "to": ..., ... } }` |
| Part note | `{ "exp": ..., "obt": { "for", "from", "to", "shown" } }` |
| Got note, refusal note, payment note | `{ "obt": { ... } }` |
| Cancel note | `{ "iat": ..., "obt": { "from": ..., "permit": ... } }` |
| Door file | `{ "iat": ..., "exp": ..., "obt": { "from", "key", "takes", "door", "standing" } }` |
| Proof of a call (its KB-JWT) | exactly `iat`, `aud`, `nonce`, `sd_hash` and `obt` |

A standing step also has `status` at the top level. In the got note, the refusal note and the payment note, every
member is OBT's own. In the proof of a call, `obt` holds exactly `call`, the digest of the call. Before the rule, that
digest was `obt_call` at the top level.

`callNamedBy(kbClaims)` of `./present` is the only reader of that digest, and `checkCall` holds a call to it.
A KB-JWT that belongs to no call (a key or a permit shown to a checker) has no name of OBT's own, so it needs no `obt`.
The key check and the permit check do not read a KB-JWT's `obt` (the proof of a call passes them too).

A receiver that reads its own door file by hand finds `takes` in `obt`. An absent `takes` option of `receiveCall`
means "every version and kind", so take it from `checkDoor`'s answer.

A document in the form from before the rule (its members at the top level) is refused:

- `bad_payload` for a step, a note and a door file;
- `part_malformed` for a part note;
- `call_changed` for the proof of a call.

The answers of the checks do not change. A check still names a document's members by their own names
(`payload.kind`, `payload.from`, `at`). In an answer, `payload` is the document's claims as one flat object: the names
of its top level and the members of `obt`. `stepMembersOf(compact)` of `./step` gives the same for a step that you
hold.

A function that takes a step by its members takes that flat object, never the payload as signed. These answer a
payload as signed with a TypeError:

- `checkMandateStep`, `payCommitmentOf`, `signerOf` and `wideningFaultOf` (its `question`) of `./mandate`;
- `matchInvoice` of `./invoice` (its `terms`);
- `version1OnlyOf` of `./step`.

The three attestations keep the registered names and the names of SD-JWT VC at the top level, with these others:

| Attestation | Also at the top level | Members of `obt` |
| --- | --- | --- |
| Agent Permit | the attestation claims it uses (`adm_nbf`, `adm_exp`, `subAttrs`) | `rev_id`, `agent`, `acts`, `ts12`, `approval` |
| Business Key | `iss_reg_id` (`KEY_TOP`) | `rev_id`, `business`, `facts`, `checked` |
| Compliance Receipt | `iss_reg_id` (`RECEIPT_TOP`) | its own members; its country annex block (`pt`) |

`adm_nbf`, `adm_exp` and `subAttrs` are names of ETSI TS 119 472-1. They are a second list, `EAA_NAMES` of `./claim`,
with `iss_reg_id` for a credential that an issuer signs. `KEY_TOP` and `RECEIPT_TOP` are exports of the main entry
point. A receipt's own members are `document`, `seller`, `buyer`, `decisions`, `checks` and the others.

A permit outside its two levels is `bad_claims`; a digest in `obt` is `bad_disclosure`, a step before. `checkPermit`
answers `claims` as one flat object.

The digests of hidden members sit one level down or more. In a key, they sit in `obt.business`, `obt.facts` and
`obt.checked`. In a receipt, they sit in `obt.seller`, `obt.buyer` and an entry of `obt.checks`. A receipt hides
`tax_id` of a party and `provenance` of a check, and no other member (Part 3 OBT-RCP-6.3-01). So one sealed receipt
cannot show two amounts.

A digest in another place (the top level, `obt` itself, `obt.document`) is `bad_disclosure`. So is a key or a receipt
in the form from before the rule. A name outside its level is `bad_claims`.

The claim rules (`checkClaims`) get the claims as signed and answer `{ ok, failures }`. `checkKey` and `checkReceipt`
answer `claims` as one flat object (`claims.business.country`, `claims.document.net`).

A function that takes those claims takes the flat object. These answer a payload as signed with a TypeError:

- `checkPermit` (its `key.claims`);
- `membersNotShown` of `./present`;
- `matchInvoice` of `./invoice` (`receipt`, `key`, `buyerKey`);
- `checkPreceding` of `./preceding`.

`ruledClaims` of `./claim` is the claims step of the three attestations. It runs the rules on the claims as signed,
holds their answer to its form, then gives the flat object.

## The receipt check (OBT Part 3 clause 8.2)

```js
import { checkReceipt } from '@openbusinesstrust/checker';
import { readIssuerList } from '@openbusinesstrust/checker/issuer-list';
import { checkReceiptClaims } from '@openbusinesstrust/checker/rules';

// The signed OBT issuer list (Part 5), with its operator's certificate. Read it again by its NextUpdate (5-06).
const read = await readIssuerList(issuerListJws, { anchor: listOperatorCertificateDer });
if (!read.ok) throw new Error(read.detail);
const result = await checkReceipt(compactSdJwt, {
  issuerList: read.list,                       // every anchor from the list: of a trusted stamp's time, or of now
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
//                 'valid' leaves out no step but timestamp and binding: with no claim rules, no type metadata, no
//                 status read, or a revocation not checked, it is 'do_not_rely' (OBT Part 6 OBT-CHK-5.1-04)
// result.steps: [{ id, ok, code, detail }] for parse, header, signature, timestamp, revocation, disclosures, claims,
//               type, time, status, binding (ok null = not run, and the result is not complete)
```

| Part 3 clause 8.2 step | Step here |
| --- | --- |
| 1. Parse; refuse a key binding JWT | `parse` |
| 2. Header; the chain from `x5c` to a trust anchor; never a key from the issuer's domain | `header`; the chain (below) |
| 3. Signature; `iss` bound by the certificate | `signature` |
| 4. The time stamp, the chain at its time | `timestamp` (read before step 2) |
| 4, revocation: the chain at its time not revoked (10-07) | `revocation` |
| 5. Disclosures, then the claims | `disclosures` (RFC 9901), `claims` (the rules bundle) |
| 6. `vct` and `vct#integrity` | `type` |
| 7. `nbf`, `exp` | `time` |
| 8. The status list: signature, `sub`, `iat`, `exp`, the value | `status` |
| 9. The binding to the document in hand | `binding` |

`issuerList` is the option to use. The checker reads every set of anchors from the list that `readIssuerList`
answered. It reads each at one time: a trusted time stamp's time, or now (Part 5 OBT-REG-5-05). A time that the
receipt states (its `iat`) never picks the anchors: whoever holds the seal key writes it. So the checker reads (5-05,
5-07, 6-04):

- the receipt's chain against the authorities that the list states `granted` at the trusted time stamp's time (at the
  current time, with no such stamp);
- the status list's chain against those of now (Part 3 OBT-RCP-9.3-03);
- the issuers that have stopped, as `standby` gives them (below);
- the withdrawals of the service that vouches for the receipt (`withdrawnAt`, and a stop's `withdrawn`).

As the status list's chain is read against the anchors of now, an issuer that moved to another authority after its
time stamp keeps its receipts. The time-stamping authority's CRL may be fetched for it (7-11).

Take the service that vouches for the receipt. When the issuer list states it withdrawn after the receipt's seal
certificate began, the receipt is not relied on and its status list is not fetched (6-04). That holds with a time
stamp or with none, and in each of these cases:

- while the withdrawal is the service's status;
- after a stop that follows it;
- after a new grant.

When the chain reaches the service (at the stamp's time, now after a new grant, or through a stop), the receipt is
`do_not_rely` and the status step's code is `issuer_withdrawn`. With no stamp while the service is withdrawn, the
chain reaches no anchor of now, and the receipt is `unknown_issuer`.

The rule reads the seal certificate, not the time stamp: a stamp neither saves a receipt from it nor brings it on.

The checker cannot see a key. So a seal certificate that began after the withdrawal is relied on, even when it holds
the key of before (a renewal with the same key). Part 3 OBT-RCP-9.6-01 and 9.5-03 forbid such a renewal.

A certificate of another service that holds a lost key is relied on too, unless the list withdraws that service as
well or its authority has revoked the certificate. For this case, Part 5 OBT-REG-6-03 withdraws that service. Part 3
OBT-RCP-9.6-01 has the certificate revoked at once, which the checker reads (10-07).

The rule is the service's withdrawal only: an issuer listed now under another authority keeps what it sealed there.

A status list whose seal certificate began before such a withdrawal gives no status, for a receipt and for a key. The
code is `list_seal_revoked`, and the list's answer is not used (Part 3 OBT-RCP-9.3-04).

A set of anchors of one time cannot show a withdrawal.

Take a receipt whose seal has expired, with no trusted time stamp, and whose chain holds at the time it states. When
that chain reaches an anchor of now, the receipt is `do_not_rely` (`seal_expired`, Part 3 OBT-RCP-10-04). When it
reaches none, the receipt is `unknown_issuer`, as with a seal that has not expired.

Past the list's NextUpdate it gives no anchors, stops or withdrawals: every receipt is `unknown_issuer` until the list
is read again (Part 5 OBT-REG-5-06). `issuerList: null` is the option left out.

Without it, give one set of anchors, read at every time. The first three options are required, as
`trustAnchorsAt(list, now, 'receipt', now)` gives them:

- `trustAnchors`: the authorities (none: "an unknown issuer");
- `trustAnchorIssuers`: for each authority, the organizationIdentifiers that the list names under it (10-06);
- `trustAnchorPolicies`: for each authority,
  `{ <organizationIdentifier>: [the certificate policy OIDs of its seals] }` (10-08);
- `standby` (below).

`issuerList` beside any of them is a TypeError. Give the anchors of now: a receipt of an issuer that moved after its
time stamp is then `unknown_issuer`.

One set of anchors does not conform, as Part 6 clause 5.5 says. It is kept for tests and set-ups with no list, and it
has these costs:

- It shows no withdrawal. So after a withdrawal and a new grant, a receipt, a key or a status list whose seal
  certificate began before the withdrawal is relied on, with a stamp or with none.
- It reads a receipt stamped before its issuer's first grant against the anchors of now. The answer is `valid`, where
  the list in hand gives `unknown_issuer` (5-05).

Step 2 (`header`) takes a header of exactly `typ`, `alg`, `x5c` and the header's `iat`, equal to the claims' `iat`
(6.1-02, 6.1-04). Any other member, `crit` among them, is refused. An unanchored chain answers `unknown_issuer`, never
`valid` (8-02).

Step 3 (`signature`) checks an ES256 signature. It also checks that `iss` is among the certificate's URIs, and that
`iss_reg_id`, when present, is equal to the certificate's organizationIdentifier.

### The chain

The chain check takes the parts of RFC 5280 6.1 that a receipt needs:

- each certificate signed by the next, and the last by an anchor;
- every certificate above the seal a CA with keyCertSign, within its path length;
- the seal no CA, with digitalSignature or nonRepudiation;
- no unknown critical extension (name and policy constraints are not applied, so a certificate that makes them
  critical is refused);
- no self-signed certificate in `x5c` (6.1-02, 10-05);
- at most five certificates;
- each certificate valid at the time it is checked at: the receipt's time stamp when it has a trusted one, else now.

This reader takes certificates in ECDSA P-256 / P-384 and RSA (PKCS#1 v1.5), with SHA-256 / SHA-384. The receipt
itself is ES256 only.

### Step 4: the time stamp

The `timestamp` step (`src/timestamp.mjs`) is read before step 2. With no stamp given, it is not run, and the chain is
checked now. The same reader is `@openbusinesstrust/checker/timestamp`: the issuer's server keeps a stamp only when it
reads as good there.

The step checks the stamp:

- an RFC 3161 reply, DER only, granted;
- a CMS SignedData over a TSTInfo of version 1, whose imprint is the SHA-256 of the issuer-signed JWT;
- one signer, its certificate in the token, no CA, its extended key usage critical and only timeStamping (RFC 3161
  2.3);
- signed attributes that name the content type, the TSTInfo's digest and the signer's certificate by its hash (ESS
  signingCertificateV2 or signingCertificate);
- a valid signature (ECDSA P-256/P-384/P-521 or RSA PKCS#1 v1.5, SHA-2);
- the signer chained to a `timeStampAnchors` root at genTime;
- genTime not before the receipt's `iat` (5 minutes of clock skew) and not in the future.

Then the seal's chain is checked at genTime, not now (10-04). So a seal that has expired since stays valid.

With no trusted stamp, a seal that has expired since is `seal_expired` (not checked, never failed). The verdict is then
`do_not_rely`, never `valid`. Only the receipt says when it sealed, and whoever holds the key of an expired seal writes
any `iat`.

A stamp that fails is `not_valid`. A good stamp from an authority not among the anchors is not run, and the chain is
checked now. So is a stamp in a form not read here (RSA-PSS, a curve this reader does not know).

When the reader looks for the authority's chain, it skips an anchor it cannot read. It tries every CA certificate with
the right name (a CA that rolled its key, a CA that moved from RSA to EC). An anchor may be the authority's own
certificate (a trusted list that names it). The search is bounded: copies are dropped, with at most 16 certificates
and 32 signature checks. A token built to explore every path is "not read", at once.

In the step, `ok: false` is broken. `ok: null` is one of these:

- an authority not on the list (its time is not relied on either);
- a stamp this reader cannot read (a reply over 64 KB is not parsed at all);
- a chain that holds only when a critical extension this reader does not apply is ignored (nameConstraints,
  policyConstraints).

A trusted authority's chain that holds only when the stamp's time is ignored (a certificate expired when it stamped) is
broken.

A chain that held when it stamped and has ended by the current time is `stamp_expired`. The stamp is not relied on,
and the chain is checked now. By OBT-RCP-7-10 the last stamp's chain holds at the current time, and this reader reads
no archive time stamp.

Then the stamp's own chain is checked at the current time by the CRLs of its authority, each certificate below the
trusted one. Which CRL counts follows the rules of 10-07. When a list names the unit and the certificate that issued
it, that issuing certificate's CRL is read for the unit.

When a CRL that counts lists one of these certificates, RFC 3161 clause 4 says whether the stamp stays:

- With the reason code unspecified (0), affiliationChanged (3), superseded (4) or cessationOfOperation (5), it stays
  when its genTime is before the revocation time (the invalidity date, when earlier).
- With no reason code, any other one (a key compromise, a hold that stands), or a genTime not before that time, the
  step is `stamp_revoked`.

When no CRL shows that a certificate of the chain is not revoked now, the step is `stamp_not_checked`. A CRL that
shows this is current now. It is either read at the certificate's distribution point, or one of `revocationLists`
given to a checker that cannot fetch it.

`stamp_revoked` and `stamp_not_checked` are not relied on, and never broken. The chain is checked now, as with no
stamp (whoever holds the key of a revoked unit writes any time).

This CRL check is made for a receipt that a listed issuer's seal signed, its chain placed at the stamp's time. Any
other receipt ends not valid or with an unknown issuer, whatever the stamp.

The authority's address is asked only when the check with no stamp ends at a listed issuer too. No CRL is read and no
address is asked for a receipt that proves nothing. So a checker that fetches none needs the time-stamp authority's
current CRL among `revocationLists`, beside the issuer's.

### Step 4: revocation

The `revocation` step checks each certificate below the anchor by a CRL of its issuer (RFC 5280 5, `parseCrl` in
`src/x509.mjs`). A CRL counts when it meets each of these:

- signed by the issuer, with cRLSign allowed;
- with no critical extension this reader does not apply (a delta CRL);
- with an issuing distribution point, only for the certificates of its scope (its URIs name the certificate's CRL
  address, and its kind of certificate is the certificate's);
- issued by now.

A CRL of another scope, such as some reasons only or an indirect CRL, does not count.

The step reads the CRLs given. With `fetchCrl`, it always reads the certificate's own distribution points too, so an
older CRL given cannot hide a newer one. It reads at most 8 given CRLs (an entry that cannot be read counts too). It
fetches at most 10, two for each certificate of the longest chain, kept apart from the given ones.

Any CRL that counts may show a revocation. Only some show that the certificate was NOT revoked at the time checked:

- one fetched from its distribution point, when issued at or after that time, or current now while the certificate is
  still valid;
- one given, only when the checker cannot fetch it (no `fetchCrl`, or a certificate with no distribution point), and
  only when issued at or after that time.

When the distribution point cannot be reached, a CRL given never shows the absence.

A listing in any CRL that counts, at or before the time checked, is `seal_revoked` (not valid). That holds even when a
newer CRL no longer lists it. A listing counts from the CRL's time; a key compromise counts from its earlier
invalidity date when it has one. With no trusted time stamp, a revocation from after the receipt's `iat` is
`revoked_time_unproven` instead, as described below. Only a stamp proves the receipt sealed before it.

Every certificate of the chain is read, and the answer is the chain's earliest revocation. So a seal revoked after the
receipt's `iat` never hides an intermediate revoked before it.

A CRL's silence speaks for a certificate only when the CRL:

- was issued no later than the certificate's expiry (its `notAfter`, a time still within its validity, RFC 5280
  4.1.2.5); or
- keeps expired certificates' entries (expiredCertsOnCRL, `expiredCertsSince`, no later than the expiry).

When no CRL speaks, the step is `not_checked`.

A hold is read in time order:

- a later CRL that speaks for the certificate and has no entry takes it back (a hold taken back never counts);
- a CRL that lists it again holds it again;
- a hold that a later CRL lists under another reason stands from the hold's own time;
- CRLs of the same time are read in one order, whatever their order in hand. One with no entry comes first, then a
  hold (the earliest hold last; of one date, a current CRL last), then another reason. One with no entry takes no hold
  back while a CRL of the same time lists the certificate. So the CRL that lists the certificate wins.

A hold not taken back stands only when the newest CRL that lists it:

- is current now; or
- was issued no earlier than the certificate's expiry (after the expiry, only a CRL that keeps expired certificates'
  entries can take it back).

Otherwise it is `not_checked`, as it may have been taken back since. removeFromCRL appears only in a delta CRL, which
is not read.

When the newest CRL that counts is past its next update, the answer says that a revocation published since is not
seen. With no CRL that counts, the step is `not_checked` (not complete, never passed).

When a CRL lists a certificate from a time AFTER the one the receipt states, and no trusted time stamp is in hand, the
step is `revoked_time_unproven`. It is not failed, since only a time stamp proves when the receipt sealed. The
verdict is `do_not_rely`, never `valid`, because whoever holds a revoked key writes any `iat`. A hold of that kind
whose newest listing is no longer current is `not_checked`, as is any hold that may have been taken back.

### Step 8: the status list

The `status` step reads a list of 4 bits per entry (Token Status List draft 20). It reads the header first: exactly
`alg`, `typ` and `x5c`. Any other member is `bad_status_list` (9.3-01).

Then it reads `exp`, which is required. Past it, the list's answer is not read (`list_expired`): the receipt is not
relied on, and a key is `do_not_rely`. Nor is the answer of a list whose `iat` is more than 300 seconds after the
check (`list_not_yet`). Both hold whatever the list's certificate, since a stopped issuer's last list outlives its seal
(9.3-02).

The step checks that the receipt's issuer signed the list (9.3-03). For a listed issuer, the list is signed under a
certificate:

- whose chain reaches the OBT issuer list under the issuer's pin;
- that names the same organizationIdentifier, whatever its key;
- with the receipt's `iss` among its URIs, when it names any;
- that was not revoked at the time of the check (9.3-04).

A renewed seal counts. The same key under another identity, a seal bound to other origins only, or a chain to no
listed authority, is `bad_status_list`. When the list's certificate is revoked, the list's answer is not used
(`list_seal_revoked`). When its revocation is not known, a "valid" is `list_seal_not_checked`, never a passed step.

A reserved value is "do not rely" (9.2). These lists are `bad_status_list` (9.3-01, 9.3-02; OBT Part 6 clause 6.2):

- no `ttl`, or a `ttl` that is no positive whole number;
- an `exp` not after the `iat`, or more than two hours after it;
- a `ttl` longer than the list's life.

For an unknown issuer, the list is not fetched (`not_run`). The address is that issuer's own word, and a checker reads
no address that an unknown issuer names. A status list inflates to at most 1 MiB.

#### An issuer that has stopped (9.6)

Give the option `standby`: what `standbyAt(list, 'receipt', now)` of `./issuer-list` answers. It names its kind, the
OBT standby key and each issuer that has stopped. For each of these issuers, it gives (Part 5 OBT-REG-5-07):

- the time of the stop (`at`);
- the start of the granted run that ends at it (`from`);
- the authority and the policies of its last granted status.

A `standby` of the other kind is a TypeError. So is one built by hand with any of these:

- a receipt stop that names facts;
- a key stop that names none;
- no `from`, or a `from` after the stop;
- a stop more than 300 seconds after now.

The checker then reads as follows:

- A list whose first `x5c` certificate holds the standby key is read for a stopped issuer only, and only when it is
  dated at or after the stop (9.6-03). That first certificate is the standby certificate:
  - it is signed by the issuer's seal, which follows it in `x5c`;
  - it is no authority;
  - its `keyUsage`, when it has one, is `digitalSignature` alone;
  - it is valid at the time of the stop.

  The seal's chain reaches the issuer's last authority at the time of the stop, and its revocation is not read.
- The issuer's own list is read with its chain to that authority now. It is read only when it is dated at or before
  the stop and its seal certificate begins at or before the stop (9.6-06).
- Either way the step's pass code is `as_of_last_list`, and `result.statusAsOf` gives the time of the stop (an ISO
  text; else null).
- A receipt of a stopped issuer reaches its last authority only through a trusted time stamp in the granted run that
  ends at the stop (`from` <= the stamp's time < `at`). It does so only under the policies of its last granted status.
  With no such stamp, the receipt is `unknown_issuer`, whether or not its seal has expired since, and its list is not
  fetched.
- For a stopped issuer, the stop is the only reading: Part 5 OBT-REG-5-07 replaces 5-05 and narrows 6-04. Trust
  anchors in hand that still name the issuer (read before the stop, or those of the stamp's time) are not read for it.
  A receipt that chains only to them is `unknown_issuer`, as for a checker that holds no such anchors. That holds also
  when a stamp is from before `from` or the receipt's seal has expired since.
- A stop names the withdrawals of its service (`withdrawn`, as `standbyAt` gives them): a receipt whose seal
  certificate began before one is `issuer_withdrawn`, `do_not_rely` (6-04). A `standby` given with no `withdrawn` on a
  stop reads as none. Like one set of anchors, such a stop shows no withdrawal (Part 6 clause 5.5).
- One issuer can have two stops: it stopped, was later listed under another authority, then stopped again. The stop is
  then the one whose anchor the chain reaches, and the latest when it reaches more than one.

With no `standby` (`issuers.json` names no standby key), a list that the standby key signs is `bad_status_list`: the
check fails closed. A permit's list is never read from a standby list (Part 2 OBT-PMT-9-04).

### Step 9: the binding

The `binding` step holds the document in hand against the receipt:

- a file by its SHA-256, against `file_sha256`;
- an e-invoice against `einvoices` (OBT-RCP-5.3-18, 5.3-19), by the SHA-256 of its business document in Exclusive XML
  Canonicalization, then the entry's syntax, BT-24 and BT-23 against the XML;
- a GOBL envelope against `gobl`, by its `uuid` and `dig`, and the body's digest by GOBL's short rule.

A body the short rule does not confirm is "not confirmed", never a pass. The canonicalization is
`src/xmlCanonical.mjs`, also exported as `@openbusinesstrust/checker/xml` for an issuer that makes the hash.

## The Business Key (OBT Part 1)

`checkKey` checks a Business Key presentation: the compact form, with the business's KB-JWT.

```js
import { checkKey } from '@openbusinesstrust/checker';
import { checkKeyClaims } from '@openbusinesstrust/checker/key-rules';

const result = await checkKey(presentation, {     // the compact form, with the business's KB-JWT
  issuerList: read.list,                           // as for a receipt: the anchors and the facts of now
  checkClaims: checkKeyClaims,                     // Part 1 Annex A.1, clause 5 and Annex A.3
  typeMetadata: keyTypeMetadataBytes,              // the file the key's vct names
  fetchStatusList: (uri) => fetch(uri).then((r) => r.text()),
  fetchCrl: (uri) => fetch(uri).then(async (r) => new Uint8Array(await r.arrayBuffer())), // the authority's CRL (10-07)
  audience: 'https://checker.example',             // this checker, as the KB-JWT's aud names it
  nonce: myNonce,                                  // made fresh by this checker for this one presentation, used once
  requireHolderBinding: true,                      // in an OpenID4VP presentation (HAIP 1.0 clause 6.1.1.1)
});
// result.verdict: as a receipt's, with the holder step in the place of timestamp and binding: it is the one step
//                 that 'valid' may leave out. A key whose status was not read, or whose seal's or list signer's
//                 revocation could not be checked, is 'do_not_rely': a key is relied on now (OBT Part 6 OBT-CHK-5.3-03)
// result.keyDigest: the key's name (OBT-KEY-6.4-01), the same for every presentation
// result.holderBound: true when the KB-JWT holds (who shows the key holds its holder key: the business or software it
//                     let hold it; what it signs is the business's act, OBT Part 1 clause 8.1); false when there is none or it fails; null when not compared, or
//                     when the check stopped before the holder step
// result.steps: parse, header, signature, revocation, disclosures, claims, listed_facts, type, time, status, holder
// result.factsNotListed: with issuerList, or the option trustAnchorFacts (the facts that the signed issuer list names
//                 for each issuer: trustAnchorsAt(list, now, 'key') of ./issuer-list), the members of `business` and
//                 `facts` that the issuer's service does not name: not relied on, and not in result.claims (8-05,
//                 10-01). Empty when it names each one, and when neither is given (issuers.json names no facts)
```

| Part 1 clause 8.2 | Step |
| --- | --- |
| 8-01: parse, with the KB-JWT | `parse` |
| 8-01: Part 3 steps 2, 3, 5 and 6, "receipt" read as "key" | `header`, `signature`, `revocation`, `disclosures`, `claims`, `type` |
| 8-05, 10-01: the issuer is on the issuer list for each fact | `listed_facts` |
| 8-03, 8-07: `nbf`, `exp`, and `exp` not after the seal | `time` |
| 8-07: every `by` is the certificate's organization | `claims` |
| 8-02: the status, one bit per key | `status` |
| 8-04: the KB-JWT | `holder` |

`revocation` checks the chain at the time of the check. A key carries no time stamp, so a seal revoked or expired
since issue makes the key not valid. A revocation not checked makes it "do not rely".

`disclosures` also checks: only the members 6.2-01 lets a holder hide, no disclosable member or array
element elsewhere, and none of them in clear. It checks too that each digest appears once, and the digest counts of
6.2-02.

`claims` runs the key rules bundle. For 8-07 it runs the key rules (5.6-02: `by` is `iss_reg_id`), then this
checker's own comparison with the seal (the rules alone cannot see it).

With `trustAnchorFacts`, a member of `business` or `facts` that the issuer's service on the list does not name leaves
`result.claims`, with its entry of `checked`. `result.factsNotListed` names it. `listed_facts` passes with the code
`fact_not_listed`, and the verdict does not move. With no `trustAnchorFacts` (the list in hand is `issuers.json`),
every fact of Annex A.3 is covered. The step is not run for an issuer that is not on the list.

`status` reads a list of 1 bit per entry, signed by the key's issuer, with `sub` the key's list. A 1 is "do not
rely". A list not read is "do not rely" too: no fetcher, unreachable, past its `exp` (`list_expired`), or dated more
than 300 seconds after the check (`list_not_yet`).

A key of an issuer that has stopped (Part 1 OBT-KEY-9-03) needs the option `standby` (`standbyAt(list, 'key', now)`).
Its chain then reaches the issuer's last authority, now, under the policies of its last granted status. For 7 days
after the stop that its chain reaches (`KEY_STOPPED_WINDOW_S`), its status is read as a receipt's is (above):
`as_of_last_list`, with `result.statusAsOf`.

In each of these cases, `status` is `issuer_stopped`, the verdict is `do_not_rely`, and no list is fetched:

- from the end of those 7 days;
- when the key is dated after the stop;
- when its seal certificate begins after the stop.

Each stop of keys names the facts of its last granted status. A fact that the stop does not name is not relied on
(`fact_not_listed`). Trust anchors in hand that still name the issuer are not read for it (Part 5 OBT-REG-5-07). The
key is held to the stop, its anchor, its policies and its facts, or is `unknown_issuer`.

`keySealOf` takes `standby` too (give it the same as `checkKey`). It answers the first three steps alone, with no time
rule, and `issuer_withdrawn` (below).

A key is not relied on when its seal certificate began before a withdrawal of the service that vouches for it (Part 5
OBT-REG-6-04). The issuer list in hand, or a stop's `withdrawn`, shows the withdrawal. The rule holds also after a new
grant or a stop: `status` is `issuer_withdrawn`, the verdict is `do_not_rely`, and no list is fetched.

`keySealOf` answers `sealed: false` with the code `issuer_withdrawn`, so a receiver spends no nonce on a call under
such a key (Part 4 OBT-PRS-6-03).

While the service is withdrawn, with no new grant, the key's chain reaches no anchor of now. The key is then
`unknown_issuer` (`keySealOf`: `sealed: false`, `unknown_issuer`).

`holder` checks the KB-JWT:

- the header of OBT Part 3 OBT-RCP-8.3-01 (`typ` kb+jwt, `alg` ES256, no `crit`);
- signed by the `cnf` key (exactly `kty`, `crv`, `x`, `y`);
- `aud`, `nonce` and `sd_hash` present;
- `sd_hash` over what was shown, and `iat` within 300 seconds;
- `aud` and `nonce` the checker's.

With no KB-JWT, the step is not run (the key proves its facts, not who handed it), or refused when
`requireHolderBinding` is set. That option also refuses a check with no audience or nonce to compare.

Two rules are the relying party's own policy, and `result.claims` holds the facts:

- the other half of 8-05: each fact's `as_of` within the checker's policy;
- 8-06: match by identifier, never by name, and a missing fact is "not stated".

The nonce is the caller's to keep (8-04). Make it fresh and random for each presentation you ask for, give it to that
one presentation only, and use it once. A nonce you accept twice lets a recorded presentation be shown again within
its 300 seconds. This checker compares the KB-JWT's `nonce` with the one you pass. It cannot know whether you used it
before.

### A key shown with no presentation (`beside`)

The option `beside` names one of six places:

- beside a deal step;
- beside an Agent Permit;
- in a parts file;
- beside a standing deal step;
- in a copy of a note (version 1, draft);
- as issued, in the issuer test (Part 6 OBT-CHK-7.5-06).

In each, 8-04 is not read (OBT
Part 1 OBT-KEY-6.1-01; Part 6 OBT-CHK-5.3-02). Name the place, and the `holder` step is `not_run` without making the
check not complete:

```js
const key = await checkKey(keyCompact, { /* as above, with no audience, nonce or requireHolderBinding */ beside: 'permit' });
// beside: 'step' | 'permit' | 'part' | 'standing_step' | 'copy' | 'issued' (KEY_BESIDE). With any place but 'step' a key
// that carries a KB-JWT is refused at parse (key_binding); with 'step' a KB-JWT is read for its form only.
// audience, nonce or requireHolderBinding with beside: a TypeError (they ask for 8-04).
```

## An approval record (OBT Part 2 clause 12, `@openbusinesstrust/checker/approval`)

A business's software may park a deal step (OBT Part 11) until a person approves it with a passkey. The approval
object names the steps and what was shown. The passkey signs its SHA-256 as the WebAuthn challenge, so no server makes
the challenge, and the person may approve while the other side waits. The record stays with the business.

```js
import { checkApproval } from '@openbusinesstrust/checker/approval';

const r = await checkApproval(record, stepCompact, { publicKey: approverJwk, origin: 'https://app.business.example' });
// r.ok: true only when the record approves this step (OBT-PMT-12-07); r.code: 'ok' or why it fails
```

`checkApproval` reads no network. A record proves that the holder of the passkey approved, after the passkey verified
its user. It does not prove a power to bind the business.

The vectors of `checkApproval` are `fixtures/approval-vectors.json` (Part 6 clause 6.7). That clause lists every code
and what the check does not read: a lone surrogate in the client data, the backup flags and `topOrigin`.

## A deal step (OBT Part 11 clause 9, `@openbusinesstrust/checker/step`)

A deal step is one signed step of a deal between two businesses: a quote, an offer, an order, an accept, a delivery
and the rest (OBT Part 11). `checkStep` takes the step and what its receiver holds. It answers with the first row of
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
// r.ok, r.code ('ok' or a code of Part 11 9-12);
// when it passes (r.ok true): r.digest (the step digest), r.complete, and r.notChecked, the rows it did not make
// ('9-05', '5.2-03', '9-07', '9-08'); when it fails (r.ok false): r.rule (the row) and r.detail
```

`checkStep` does not check the Business Key or the Agent Permit that signed the step (Parts 1 and 2). The caller
checks the one it holds and gives the check what it needs of it.

The check keeps no deal state and reads no status list. What the receiver's record shows comes in `record`. A receiver that
does not give a fact a row needs gets `no_record` (a check that could not be made has not passed). A third party's
check that passes names the rows it could not make in `notChecked`.

For a session's statement (Part 11 clause 12), the record gives `agreed` and `session`. `agreed` is the step that
holds the agreed terms, when the deliver answers an accept. `session` holds `agreedAt` and the last statement (`null`
before the first). For a deliver or a confirm signed after a key was renewed, the record gives `sameBusiness`: the
keys the receiver matched as one business (Part 11 8.7-06).

`cleanText` is the cleaner of the clean text form `obt-text-1` (Part 11 Annex C). The vectors of `checkStep` are
`fixtures/step-vectors.json` (Part 6 clause 6.8). They hold the steps of Part 11 Annex A signed with test keys whose
private keys were thrown away, broken copies signed again, and the cleaner's own vectors.

## Version 1 of a deal step (DRAFT)

**Version 1 is a draft. Its rules, codes and forms can change before it becomes a version.**

Version 0 does not change, and its vectors are the same in `fixtures/step-vectors.json`: a step with the `typ`
`obt-step+jwt` gets the answer of version 0, forever.

A step with the `typ` `obt-step-1+jwt` is a version 1 step. `checkStep` checks it by the rules of version 0 and the
rules of version 1. The answer of a step that passes gives `version` (0 or 1).

The rules of version 1 read three more facts of the receiver's record: `dealDeclined`, `otherSealed` and
`answeredSignerValid`. They also read one fixed difference between two clocks, 300 seconds, the same for every
checker. A step dated after its receive time by more than that is refused, and a caller that names `tolerance` gets a
TypeError. A receiver that does not give a fact a rule needs gets `no_record`, as in version 0.

`STEP_AGAIN` lists the refusals that can pass when the same step comes again later. `againOrFinal(code)` gives the
word.

The modules around a step, each with its vectors in `fixtures/` (made by its maker with every expectation written by
hand). "Draft" marks an entry point that README.md lists under "Experimental modules":

| Module | What it checks | Vectors |
| --- | --- | --- |
| `@openbusinesstrust/checker/got` | Draft: a got note (`obt-got+jwt`, `checkGot`) | `got-vectors.json` |
| `@openbusinesstrust/checker/refused` | Draft: a refusal note (`obt-refused+jwt`, `checkRefused`) | `refused-vectors.json` |
| `@openbusinesstrust/checker/payment` | Draft: a payment note (`obt-payment+jwt`) | `payment-vectors.json` |
| `@openbusinesstrust/checker/preceding` | Draft: a credit or debit note's receipt | `preceding-vectors.json` |
| `@openbusinesstrust/checker/issuer-list` | The signed OBT issuer list (Part 5) | `fixtures/issuer-list-vectors.json` |
| `@openbusinesstrust/checker/certificate` | The package's reader of certificates | the example certificates |
| `@openbusinesstrust/checker/standing` | A standing step's status entry | `deal-file-vectors.json` |
| `@openbusinesstrust/checker/deal` | Draft: the state of a version 1 deal | `deal-vectors.json` |
| `@openbusinesstrust/checker/invoice` | Draft: an invoice's receipt against the agreed terms | `invoice-vectors.json` |
| `@openbusinesstrust/checker/pay-to` | Draft: the token accounts of the agreed terms | `pay-to-vectors.json` |
| `@openbusinesstrust/checker/replay` | Draft: a deal file, read by a third party | `deal-file-vectors.json` |
| `@openbusinesstrust/checker/mandate` | A signed mandate version, and one step | `mandate-vectors.json`, `mandate-step-vectors.json` |
| `@openbusinesstrust/checker/mandate-replay` | A mandate record export, replayed | `mandate-replay-vectors.json` |
| `@openbusinesstrust/checker/authzen` | Draft: the mandate check as an AuthZEN decision point | `authzen-vectors.json` |
| `@openbusinesstrust/checker/part` | The parts of a delivery | `part-vectors.json` |
| `@openbusinesstrust/checker/door` | Draft: a door file (`obt-door+jwt`) | `door-vectors.json` |

- `./got` checks a got note: the signed word of a receiver that it got a step, and when.
- `./refused` checks a refusal note: the signed word of a receiver that it refused a step, with the code and the time
  the step arrived. `refusalWordOf` gives the code's word.
- `./payment` checks a payment note (Part 11 clause 7.3): one side's signed word that it sent or took money of a
  deal. `checkPayment` checks its form, its signer (as a got note), and that its `agreement` is one that the record
  holds between the two sides. The note is a statement and proves no payment: the check reads no rail and holds no
  amount.
- `./preceding` checks a credit or debit note's receipt with the receipt of the document it corrects (`checkPreceding`,
  Part 6 5.4-01). The note's `preceding` entry that gives the other receipt's address states its number and its issue
  date. `checkPreceding` checks no seal and no status.
- `./issuer-list` checks the signed OBT issuer list: a list of trusted entities of ETSI TS 119 602, signed by the list
  operator. The host still serves `issuers.json`: no operator has signed a first list (Part 5 OBT-REG-9-02).
  - `readIssuerList` reads one list's signature, form, sequence number and `NextUpdate`, with the operator's
    certificate that the checker holds. Nothing of the list is read before its signature holds. A checker that keeps
    the newest list it read gives its `sequence` as `lastSequence` and its `issued` as `lastIssued`. A list with a
    lower sequence number, or dated before that list, is then `rolled_back` (Part 5 OBT-REG-5-03).
  - `statusAt` gives the status of a service at a time.
  - `trustAnchorsAt` gives the certificates and their pins at a time, in the form that `checkReceipt` and `checkKey`
    take. It gives none once the list's `NextUpdate` has passed. It takes the very object that `readIssuerList`
    answered. A copy (structuredClone, JSON) or a list read by another installed copy of the package is a TypeError.
    So only a list whose signature was verified gives anchors.
  - `withdrawnAt(list, kind, at, now)` gives the services of a kind that were `granted` at `at` and that the list
    states `withdrawn` one time or more (Part 5 OBT-REG-6-04). Each comes with its issuer, its authority's certificate
    and the start of each withdrawal (`withdrawn`, oldest first, before `at` or after it). One dated after `now` is
    given too: a list is read up to 300 seconds before its `ListIssueDateTime`. A credential that such a service
    vouches for is not relied on when its seal certificate began before one of those times, and no status of it is
    then read. `now` is required: a call without it is a TypeError.
  - `servicesOf(list, organizationIdentifier, now)` gives each service of one issuer, of either kind, whatever its
    status at `now` (also while it is `withdrawn`). For each, it gives the kind, the authority's certificate and the
    start of each withdrawal that the list states. The OBT host reads an upload's signer with it (Part 3
    OBT-RCP-9.5-02). `now` is required.
  - `nextUpdateOf(list)` gives the list's `NextUpdate`, after which the list gives nothing (Part 5 OBT-REG-5-02).
  - `listIssueDateTimeOf(list)` gives the list's `ListIssueDateTime`. A status that the list does not state starts at
    the `ListIssueDateTime` of a later list (Part 5 Table 3, OBT-REG-6-03), never before this one (5-03). So the OBT
    host reads with it which status lists it keeps (`listsToKeep`).
  - `statedStopsOf(list, organizationIdentifier, kind)` gives the start of each `stopped` status that the list states
    for the issuer's services of `kind`, oldest first. It reads their current statuses and their `ServiceHistory`,
    whatever the time and the issuer's other services (`standbyAt` answers only for an issuer stopped now). The OBT
    host keeps the last list of each stop (Part 3 OBT-RCP-9.6-05).
  - With the option `issuerList` of `checkReceipt`, `checkKey` and `keySealOf`, the checker asks
    `trustAnchorsAt` and `withdrawnAt` itself, at the one time that picks the anchors (a trusted stamp's time, or now).
    It asks `standbyAt` at the time of the check.
  - `standbyAt` gives the OBT standby key that the list names, and the issuers that have stopped for a kind now (Part
    5 OBT-REG-5-07). The answer is in the form of the option `standby` of `checkReceipt` and `checkKey`. `standbyAt`
    takes the same object as `trustAnchorsAt`.

    An issuer has stopped when all of these hold:
    - a service of the kind is `stopped`;
    - its status just before was `granted`;
    - no service of the kind was `granted` at the time of that stop;
    - no service of the kind is `granted` now.

    An issuer that moves to another authority has not stopped. A withdrawal of another service of the issuer does not
    take the stop away, as each withdrawal is that of one service.

    Each stop names:
    - `from`, the start of the granted run that ends at it (the granted statuses just before the stop that name the
      same policies as the last);
    - for keys, its facts;
    - `withdrawn`, the start of each withdrawal of its service that the list states, oldest first.
- `./certificate` is for a caller that checks a signature made with the key of a certificate (the sealed report of
  the OBT issuer test, Part 6 7.5-07). `certificateSpki` gives the SubjectPublicKeyInfo of a certificate.
  `certificateEs256Key` gives its public key for an ES256 signature: a P-256 key or a RangeError. Nothing more of the
  reader is given out.
- `./standing` checks the status entry of a standing step on its seller's list (`standingStatusAt`, Part 11 10-02 to
  10-06). The list has 4 bits per entry and is signed with the holder key of the seller's Business Key.
  `standingStatusAt` answers as below, and a deal file's `standingStatus` is read with it:
  - `true`: in force at the time asked and 0x00;
  - `false`: in force and another value;
  - `null` (no answer): a list that cannot be read, that expired, or that was issued after that time.
- `./deal` gives the state of a version 1 deal from one business's record (`newDeal`, `applyStep`, `dealState`), and
  the record a check asks (`recordFor`, `recordForSent`).
- `./invoice` checks an invoice's receipt against the agreed terms (`matchInvoice`). It names each difference, and has
  no amount rule. Draft:
  - the caller says that it read the invoice from the bound document (`bound`);
  - the buyer of the invoice is the deal's buyer;
  - the answer names why a person approves the transfer first (`approve`).
- `./pay-to` gives the token accounts of the agreed terms that the seller's holder key signed (`tokenPayTo`). Draft:
  a bank account that the agreed terms name by its digest (`bankPayTo`, `accountDigestOf`, `ibanOf`).
- `./replay` lets a third party read a deal file (`replayDeal`). The file's form is `obt-deal-file-draft-1`: a closed
  member list, entries in the order of their times, fixed limits. A file may carry the Business Keys and the Agent
  Permits of its steps (`keys`, `permits`). The reader finds a signer there first, with its own key check and permit
  check (`checkKey`, `checkPermit`), then in what it holds (`signerOf`).
- `./mandate` checks a signed mandate version (Part 2 clause 11.2, `checkMandate` with the data rules of
  `./mandate-rules`). `checkMandateStep` says whether it allows one step: `yes`, `no` or `ask`, with the rules that
  decided. `wideningFaultOf` says whether a new version is the version that Part 2 12-12 makes for a step. It gives
  `null`, or the reason it is not. The replay checks against it each version that an approval names together with a
  step.
- `./mandate-replay` lets a third party replay a mandate record export (Part 2 clause 11.3, `replayMandate`). For each
  kept step, it gives what the mandate in force said. It refuses a whole export only when what every step rests on
  breaks (the versions, their approval, the chain). An entry, a kept step, a step not sent or an approval record that
  breaks for one step is set aside and named in `setAside`.

  A step that the business signed or sent gets `bad_entry` when the fault is in its own entries. That holds also for a
  signed step that the export does not keep. A step it never signed or sent is not judged, and the verdict is
  `not_checked`.

  An export may start at a `mandate` entry instead of entry 1 (11.3-06). The result then gives `start`, and the
  verdict speaks of the steps from there.
- `./authzen` is for a software that offers its mandate check as an AuthZEN decision point (Part 2 clause 11.4).
  Draft: `decideAuthzen(state, body, { rules, clock, gather?, endpoint?, sign? })` is the whole decision point. It
  takes the business's record in the form of an export, and answers one request of the AuthZEN Authorization API 1.0.
  It gives the status and body to send, and what to write:
  - the entries (`append`);
  - the steps to add to `not_sent` (`held`);
  - for the software's own signing, the steps to sign (`signed`).

  Write all of it in one write, only when the record still ends with the entry it read and no step arrived since. Else
  write none of it and ask again (11.4-13). A 500 writes nothing.

  `yes` is `true` and `no` is `false`. An `ask` is a denial that says an approval may be asked for (the AuthZEN Access
  Request and Approval Profile).

  Before it answers, `decideAuthzen` logs `lapsed` for each held step in one of these cases:
  - the step closed;
  - its latest check said `no`;
  - its entry was set aside;
  - no check can pass it any more;
  - its hold ended (a check holds its step through the month after the check).

  Each answer except a 500 also gives `start`. The next call may give the record from that entry on, not from entry 1,
  so the record stays small however long the business lives (11.4-12). The decision point names the version in force
  again once a month, so such an entry is always near. The record from `start` also holds:
  - the kept steps of the deals the request names;
  - each kept step that such a step answers (the standing step of an order);
  - the quotes named in the step's facts.

  `authzenRequestOf` makes the request for a step from its signing input. The parts of the decision point are there
  too:
  - `readAuthzenRequest` reads a request;
  - `stepFreshAt` says whether a step may still be checked;
  - `closingTimeOf` says when a step closes;
  - `authzenDecisionOf` turns a `checked` entry into a decision;
  - `rfc3339Of` writes a NumericDate as the decision's times are written.

  The module reads no store and no network: the software keeps the record and writes what `decideAuthzen` gives.
- `./part` checks the parts of a delivery (Part 11 clause 8.8, `checkParts`): each part note and the parts file. It
  gives one answer for each entry of the deliver step's `parts`, and a part's code never changes the step's.
- `./door` checks a door file at `/.well-known/obt-door`: where a business takes steps, signed with the business's
  holder key, at most 65 536 bytes. The newest file of a business wins (`checkDoor` with `heldIat`, `peekDoor`,
  `standingFor`). Draft: what a business holds after it asked for a door file, and the versions of a first step it may
  send (`doorOutcomeOf`). For `doorOutcomeOf`, only 404 and 410 at the file's address say "no door file". The module
  reads no network.

`test/dealRunners.mjs` reads each vector file, and the tests of each module run it.

## A call (OBT Part 4: `@openbusinesstrust/checker/present`, `/receive`, `/collect`)

A call is a request to another business's software (OBT Part 4). It carries a Business Key, or an Agent Permit with
its Business Key, and their proof of who calls.

| Module | Exports | Vectors | Runner |
|---|---|---|---|
| `./present` | `checkCall`, `callBaseOf`, `callDigestOf`, `kbClaimsFor`, `receiverIdProblem`, `makeNonceStore`, `isDeal` | `fixtures/present-vectors.json` | `test/presentRunners.mjs` |
| `./receive` | `receiveCall`, `httpAnswerOf`, `mcpAnswerOf`, `a2aAnswerOf`, `refusalStatusOf` | `receive-vectors.json` | `receiveRunners.mjs` |
| `./collect` | `collectCall`, `httpCollectAnswerOf`, `takeCollected`, `nextFieldsOf` | `collect-vectors.json` | `collectRunners.mjs` |

The vectors follow OBT Part 6 clause 6.8. The keys and permits in them are stand-ins: a vector gives the result of
the key check and of the permit check.

`present` checks a call in each binding (HTTP, MCP, A2A):

- its form;
- the key and permit results that the receiver's own checks gave;
- the key binding, with the receiver's id and its nonce;
- the call base and its digest.

`receive` answers a call that carries deal steps. It checks each step, gives a got note for each step it takes, and
names each step it refuses with its code and word. It writes the answer of each binding, in one form for every
receiver, at a door or not.

`refusalStatusOf` gives the HTTP status of a refusal: 400, 401, 403 or 422, never a 5xx (OBT Part 4 5.1-03). A2A over
HTTP+JSON takes it too, since `a2aAnswerOf` gives no status.

`collect` is the collection of steps at a door (version 1, draft). It covers what a door gives on a `GET`, and what a
collector takes from the answer. A step that names a permit comes with that permit, in the answer's `permits`. The
collector checks the step with a permit it holds, or with the answer's permit when its own `checkPermit` says that
permit is valid.

**The door file (OBT Part 4 OBT-PRS-5.4-02, 5.4-04; version 1, draft).** `checkDoor` takes a door file fetched from
the well-known place, with or without the query `from=<key digest>`. `doorFileAddressOf(host, from)` writes that
address. A file of another key than the one asked is refused (`not_the_door_asked`).

In `takes`, a version is a whole number from 0, and a kind or a binding is a name. The answer's `takes` holds the
versions, kinds and bindings that this version knows. A value of a later version is ignored. So is a member of
`takes` that this version does not know, and the answer does not hold it. (A later version adds such a member, and
one door file serves every reader.)

When a list is left with no known value, `takesNothing` is true and `doorOutcomeOf` gives no version of a first step
(`why: 'takes_nothing'`). `takes.types` (1 to 16 `vct` URIs) is given as the file states it, or null.

**When a nonce is spent (OBT Part 4 OBT-PRS-6-03).** `checkCall` takes the nonce only for a call that meets both of
these:

- it passes the KB-JWT's signature and audience;
- its Business Key is sealed by an issuer on the OBT issuer list.

The receiver says whether the key is sealed with the option `keySealed`:
`async (key) => (await keySealOf(key, { issuerList, now })).sealed` (or the anchors of now and `standby`, as `checkKey`
gets them).
`keySealOf`, from the main module, makes the first three steps of the key check and reads no network.

So a caller with no key, or with a key that it made itself, cannot fill the store of used nonces. Such a call gets the
key check's own answer (`bad_key`), and its nonce is not taken.

**The nonce store (OBT Part 4 OBT-PRS-4.3-04, 4.3-05).** `makeNonceStore()` gives a receiver's nonces for one
process. `give` and `take` answer with a promise.

`give()` makes a nonce and keeps nothing. The nonce is 16 random bytes, the time, and the first 16 bytes of an
HMAC-SHA-256 over both under the store's key (54 base64url characters).

`take(nonce)` gives the time of a nonce when all of these hold:

- this store gave it;
- it was given at most 300 seconds before, and not after the store's clock;
- it was not used before.

It then keeps the nonce as used until 300 seconds after its time. A store with no room for one more used nonce
refuses (`undefined`). It never drops a nonce that it keeps, so a used nonce never passes again.

`replaceKey()` gives the store a new key. The key before it counts for 300 seconds more.

## An Agent Permit (OBT Part 2 clause 8.3, `@openbusinesstrust/checker/permit`)

An Agent Permit says that one outside agent may act for one business, for these acts, until this date (OBT Part 2).
Version 0 checks a permit that the business signed with its holder key (Part 2 clause 7.2). A permit that an issuer
issued reads `unknown_issuer`, because the OBT issuer list names no issuer for permits. Part 5 allows no service type
for them (Part 2 OBT-PMT-10-01, an open point of design).

The permit's only anchor is the Business Key that its `sub_id` names. Check that key first, and give its result to
the permit check.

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
if (permit.verdict !== 'valid' || permit.signer === null) throw new Error('the Agent Permit does not hold');
const step = await checkStep(stepCompact, { receivedAt, signer: permit.signer, own, record });
```

The permit check holds the `key` input to its `complete`. When the key result is not complete for a step other than
the key binding, the permit is `do_not_rely` (`key_not_complete`, OBT Part 2 OBT-PMT-8.3-05). That is the case when
the key check was given no claim rules or no type metadata. A key checked with `beside: 'permit'` is complete when
its other steps are made. A key result with no `complete` is read as before.

`permit.signer` is null unless the verdict is `valid`. It is the `signer` input of `checkStep` for a step that the
agent signed. A KB-JWT is read by the same function as a Business Key's (`holderBindingOf`).

`valid` needs the claim rules, the type metadata and the status, and without the first two the verdict is
`do_not_rely`. The steps and their codes are those of Part 6 clause 6.9.

A business's status list is refused in each of these cases (OBT Part 2 OBT-PMT-9-03):

- its `iat` or `exp` is no whole number from 0 to 253402300799;
- its `exp` is not after its `iat`, or is more than two hours after it;
- its `ttl` is no positive whole number.

The permit vectors are `fixtures/permit-vectors.json`. They hold permits signed with test keys whose private keys were
thrown away, broken copies signed again, and the inputs and verdict of each.

**How long a receiver keeps a status list.** Each check gives the `exp` and the `ttl` of the list that it read, as
`statusListExp` and `statusListTtl`. `standingStatusAt` gives them as `exp` and `ttl`.

A receiver that keeps a list relies on it until its `exp`, and for at most `ttl` seconds after it read it.
`statusListUsable({ exp, ttl }, readAt, now)`, from the main module, answers this for a kept list.

So after a business cancels a permit, a receiver that keeps lists refuses the permit at the latest `ttl` seconds after
its last read. The business chooses that time when it signs its lists. A short-lived list, for example, lives some
minutes and has a `ttl` of a minute.

Every status list (a receipt's, a key's, a permit's, a standing step's) is refused in each of these cases:

- its `ttl` is more than its life (`exp` minus `iat`);
- it has no `ttl`;
- its `exp` is not after its `iat`;
- it lives more than two hours.

The token's times are read before the expiry, so such a list is a broken list even when it has expired.

**The cancel note (version 1, draft).** A cancel note is a business's signed word that one of its Agent Permits is
cancelled. `checkCancelNote(note, { signer, now })` of `./cancel` checks one. The note is a JWS:

- with the header `alg` ES256 and `typ` `obt-cancel+jwt`;
- with `iat` at its top level;
- with exactly `from` and `permit` in its object `obt`;
- signed with the holder key of the Business Key that `from` names, and with no other key.

The `typ` names the note: it has no other version mark. `signer` is the Business Key that the receiver holds for that
business. A receiver takes a note from no other.

`makeCancelStore()` is what a receiver remembers:

- `take(checked)` gives the time it first took THIS note: the same note again gives the same time and changes nothing.
  A further note for the same permit gets the time of its own take. That note holds the permit's refusal for the
  longest life of a list from that time (Part 2 OBT-PMT-9.1-04, Part 11 OBT-TRM-7-25). The store holds the notes of at
  most 64 permits of one business, and at most 8 notes of one permit still in force. Past either, `take` answers
  `busy`, and `keptListsUsable(from)` is false for the longest life of a list after the last `busy`.
- `cancelledAt(permit, from)` is the hook that `checkPermit` asks (its option `cancelledAt`): the time of the first
  note for that permit. While the store holds a note, the status step fails with `permit_cancelled` and no list is
  read.

The hook is for the check of a call or a step as it arrives. A check for a past time is given none. A note counts
only for a permit of the business that signed it.

The store holds a note at least for the longest life of a list, and forgets none on a read. A note signed that long
ago or more is taken and needs no room (`kept` false): no list from before it is in force.

**What a receiver needs of a Business Key (version 1, draft).** A holder may hide seven members of its key (Part 1
OBT-KEY-6.2-01). `KEY_ASK_MEMBERS` of `./present` names them. A receiver says which of them a call must show. That
list is its ask: 1 to 7 of the members, each once, in that order (`needsFault`).

The ask goes out with every nonce. `receiveCall`'s option `needs` puts it in every result, and the answers carry it:

| Binding | Where the ask is |
|---|---|
| HTTP | The field `OBT-Needs` |
| MCP | Beside the nonce |
| A2A | In the entry |
| A2A, in a refusal | In the error detail's `metadata`, one JSON text |

A door file names the ask as `takes.needs`, and `checkDoor` answers `takes.needs`, or null.

A *reader* of an ask ignores a member name that it does not know. That covers an ask in a door file, in `OBT-Needs`,
and in an MCP or an A2A answer. `needsRead`, `needsOfList` and `needsOfText` read an ask of at most 32
names, each a member name, each once. They give the known ones in their order. A later version may add a member
that a holder may hide, and the door itself holds a call to its ask.

A receiver's *own* ask stays strict (`needsFault`).

`checkCall` with `needs` refuses a call whose key passes and does not show a named member. It refuses after the key
and before the call digest, with `member_not_shown` and:

- the word `again`: the call made again with a key that shows them may pass;
- `missing`, for the receiver: no binding carries it, and the caller reads the ask that comes with the refusal's new
  nonce.

For a caller, `needsOfText` reads the field. `askWithinDoor(ask, doorNeeds)` says whether an ask in an answer stays
within the signed door file. A caller shows no member for an ask that names more. `membersNotShown(claims, needs)`
reads what a checked key shows.

**A cancel note at a door (version 1, draft).** A door file says that its door takes a cancel note with `cancel` in
`takes.kinds`, after the kinds of step. `checkDoor` answers it as `takesCancel`. The note comes in a POST with the
field `OBT-Cancel` and no presentation.

`takeCancel(note, { now, takes, own, keyOf, store, signGot })` of `./cancel` is the door's whole word on it. It covers
the check, the store, and the receiver's signed word. That word is a got note with `note` (the name of the cancel
note) in the place of `got`. A refusal has a word, `final` or `again`.

The door gives the same answer, `not_verified`, when it holds no key of the business and when the signature does not
verify. Two answers would tell anyone whose key a receiver holds. `httpCancelAnswerOf` gives the HTTP answer.

The business checks the receiver's word with `checkCancelGot(note, { cancel, signer, sentAt, answeredAt })` of
`./got`, and keeps it.

**What a step of a mandate export rests on (version 1, draft).** An export is the business's own record. So
`replayMandate(export, { rules, signerOf })` of `./mandate-replay` also says what backs each step that the business
signed, beyond that record.

The export's optional member `notes` holds the other side's got notes and refusal notes for those steps. The replay
reads the notes there, and nowhere beside the export. The replay holds no key: `signerOf(payload, at)` gives the
Business Key or the permit that the *reader* holds for a note's signer.

The codes and the verdict depend on the export alone. What a step rests on also depends on the keys that the reader
gives. Each step gets `rests`:

| `rests` | Means |
|---|---|
| `got_note` | The other side signed that it took the step |
| `refusal_note` | The other side signed that it refused it |
| `own_word` | With `why`: `no_note`, `note_not_checked` or `note_refused` |

When a got note and a refusal note both pass (Part 11 OBT-TRM-7-19), a refusal whose word is `final` decides. After a
refusal whose word is `again`, a got note counts when the time that it states is later.

A step whose check read a total or a count gets `totals`:

- how many steps the total counts;
- how many of them the other side signed for;
- `complete`, false when the replay does not hold every step of the total.

A step whose code is `not_checked` gets no `totals`. The answer has the sums (`rests`) and each note that backs no
step (`notes`).

The work that an export can ask for is bounded:

- a note text is read once;
- at most 8 notes are read for one step (`REPLAY_NOTES_PER_STEP`);
- the reader's hook is asked at most once for each note that is read that far, with a payload that is in its form.

That form is the form of a note alone, with no step and no key (`gotFormOf` of `./got`, `refusedFormOf` of
`./refused`). No code and no verdict changes.

**Cancel notes in a deal file (version 1, draft).** A deal file may hold `cancels`: at most 64 entries
`{ note, got, sentAt?, notedAt? }`. Each entry is a cancel note with the receiver's signed word for it (and the
business's own call around that word).

`replayDeal` checks each entry. Its problems are `cancel_refused` and `cancel_word_refused`, which have no entry and
give `cancel`, the place in the list.

A step under a permit does not bind the permit's business when both of these hold:

- that business signed a cancel note of that permit;
- the receiver of the step got it after the time of that receiver's word on that note.

The problem is `after_cancel_note`, and the step is not of the record. A step that the receiver got in the same second
stands.

**The checker's own clock (version 1, draft).** `checkPermit`'s `now` is the time that the check is about. A check of
a call or a step as it arrives gives nothing more. A later checker, reading for the time of a past step, gives its own
clock as `currentTime`.

A permit's status list that is dated more than 300 seconds after that clock is not read (`list_not_yet`), whatever it
shows. Otherwise, a business that signed a list for a later hour before it cancelled a permit would show that permit
valid after the cancel.

A list from after `now` and not after the clock is read, as before (9-01). A standing step's list needs no such rule.
It counts only when its `iat` has passed (`standingStatusAt`).

**The kept status list (OBT Part 2 OBT-PMT-8.4-01).** `permit.statusListToken` is the status list token whose answer
the check read, as it came, or null. The receiver of a deal step keeps it with the step. It is the business's own
signed word that the permit was not cancelled then.

A later check gives it back as the option `statusListToken`. The check then fetches nothing, and reads the kept token
for `now` (the time the step was received) by every rule of 9-03. So a list that the business signs later, whatever
its `iat`, does not undo the step.

A checker sees a list's `iat`, never when it was signed. With no kept token, a later list with an older `iat` that
shows 1 reads "cancelled at that time".

`receiveCall` gives the token to `take` as `permitStatus`, for a step that the call's own permit signed. A deal file
carries it in an entry's `permitStatus`. `replayDeal` gives it to the reader's own permit check as its fourth argument,
`{ statusListToken }`.

## The mandate as ODRL (OBT Part 2 clause 11.2, a test only)

A test reads each mandate as ODRL and checks it against the profile. `test/mandateOdrl.test.ts` reads every mandate
that the profile's check takes: the vectors and the example of Annex C.10.

Each is read as JSON-LD, in safe mode, with local copies of the ODRL context and the profile's context
(`fixtures/odrl/`). Then an ODRL validator that knows the profile checks it. The test holds that no member is dropped,
no term is relative and the validator gives no result.

The test reaches no network. Its document loader serves the two local copies and throws on any other address.

The package's runtime has no dependency. The packages below are test tools only: `devDependencies` at exact
versions, installed with `npm ci --ignore-scripts`.

| Package | Version | Licence | What for |
| --- | --- | --- | --- |
| `jsonld` | 8.3.3 | BSD-3-Clause | JSON-LD 1.1: expansion and RDF, in safe mode |
| `n3` | 1.26.0 | MIT | Turtle and N-Quads |
| `odrl-validator` | 0.2.0 | MIT | ODRL 2.2 information model as SHACL shapes (R02 to R120), with profiles |

With what they need, the test tools add 503 packages to the lock file, and none to the runtime. No package already
in the lock file changed. Their licences:

| Licence | Packages |
| --- | --- |
| MIT | 472 |
| ISC | 10 |
| BSD-2-Clause | 8 |
| BlueOak-1.0.0 | 5 |
| BSD-3-Clause | 4 |
| Apache-2.0 | 3 |
| WTFPL or MIT | 1 |

One of the BSD-2-Clause packages, `negotiate`, states its licence only in its README, as the FreeBSD licence.

## The rules bundles

The receipt rules package (`@openbusinesstrust/receipt-rules`, in `packages/receipt-rules`) is the single module an
issuer runs before it signs. `rules/receipt-rules.mjs` is that package, built with its schema, annex and code lists.

Never edit this bundle. The package's bundle script writes it (`cd packages/receipt-rules && npm run bundle`), and the
bundle's first line names the sha256 of its inputs. The first issuer's tests fail when the bundle is not built from
today's inputs, or when it answers a claims case differently from the package.

The same script builds the package's other bundles the same way, with the same two locks:

| Bundle | Rules of the package | Source |
| --- | --- | --- |
| `rules/key-rules.mjs` | Business Key | `src/keyCheck.ts` |
| `rules/step-rules.mjs` | Deal step | `src/stepCheck.ts` |
| `rules/permit-rules.mjs` | Agent Permit | `src/permitCheck.ts` |
| `rules/part-rules.mjs` | Part note and parts file (Part 11 clause 8.8) | `src/partCheck.ts` |
| `rules/mandate-rules.mjs` | Mandate (Part 2 clauses 11.2 and 11.3) | `src/mandateCheck.ts` |

The deal step rules are the schema of Part 11 Annex E.1 and the rules of clause 5 that a schema cannot state. The
Agent Permit rules are the schema of Part 2 Annex A.1 and the rules of clause 5 that a schema cannot state. The
mandate rules cover a mandate version, a record entry and an export.

A bundle exports its module's functions and its own frozen copy of each list and table (for a set, a new set). A
caller that changes one of these copies changes no check. A bundle exports no compiled schema validator.

## The fixtures

`fixtures/` holds an example. It has an example root authority and an example issuer. It also has a receipt and
Business Keys that the issuer sealed (the `key-*` files, with `key-vectors.json`), their status lists (valid and
cancelled) and two documents. None of them is real.

The first issuer's own software made them (its SD-JWT issuer and receipt rules). That software is not part of this
repository. The fixtures' "now" is in `fixtures/fixtures.json`. The tests and the landing page's examples read them.

`npm test` runs the checker over the fixtures. The first issuer's own tests run it over a receipt that its real
issuing code made.

**What counts as a seal (OBT Part 3 OBT-RCP-10-08).** A certificate of a listed issuer under a listed authority counts
as the issuer's seal only when both of these hold:

- Its certificate policies hold an OID that the issuer's service names on the issuer list (Part 5 Table 3,
  `OBTSealPolicies`). `trustAnchorsAt` gives these OIDs as `trustAnchorPolicies`.
- Its extended key usage, when it has one, holds none of serverAuth, clientAuth, emailProtection and
  anyExtendedKeyUsage.

When either fails, the chain reads "signed by an unknown issuer". So a website or e-mail certificate that the same
authority issued to the same company never seals. The same holds for the certificate of a status list, and for that
of an upload to the OBT host.

The example authority's seals have the stand-in policy `2.999.1` (the example arc of ITU-T X.660). The files
`receipt-seal-<kind>.sd-jwt` are receipts under nine kinds of certificate of the example issuer: two are seals, seven
are not.

**A text as sent.** The checker trims nothing (Part 3 OBT-RCP-8.3-02, 9.3-01). It refuses a receipt, a Business Key, a
permit or a fetched status list token with white space before or after it, a line end too. The refusal is `malformed`
at parsing. A list served so is not read (`bad_status_list`).

So each `.sd-jwt` and `.jwt` file of this folder holds the text and no line end. Seven files hold white space on
purpose, and their names say so (`...-line-end-after`, `...-space-before`, `...-tab-before`).

A caller that reads a text from a file that an editor saved takes the line end away itself. `asSent(text)` gives the
text, or a RangeError when it has white space before or after it.

**The vectors, as data** (`fixtures/vectors.json`). There are 129 cases. Each is a receipt of this folder, with the
inputs a checker is given and what Part 3 clause 8.2 makes of it. The inputs are the issuer list, the CRLs, the time
stamp, the status list, the document and the time. What a vector leaves out is in `defaults`.

A checker conforms when it gives each vector's `expect.verdict` and `expect.complete`. `expect.steps` names the steps
of this checker that did not pass, by this checker's own codes. It is informative for another checker.

`test/vectorOptions.mjs` is the single reading of a vector into options. `test/vectors.test.ts` holds this checker to
every vector. `test/codeCoverage.test.ts` holds that a receipt or key vector reaches each code of Part 6 clause 5,
except the five that Part 6 clause 6.2 names. The claim rules alone have their own vectors, in the spec's
`receipt-v0/vectors.json`.

`type-metadata.json` is a byte copy of the spec's `receipt-v0/type-metadata.json`. The receipts' `vct#integrity` names
it, and the test checks that the copy is the file `vct#integrity` names.

**The key vectors** (`fixtures/key-vectors.json`). Each case is a Business Key of this folder (`key-*`) made
under the same example authority. They are read the same way (`keyOptionsOf`), and `test/keyVectors.test.ts`
holds the checker to them.

A vector may also give the checker's `audience`, `nonce` and `require_holder_binding`, or `beside`. A null `audience`
or `nonce` means none was given. `beside` is the place of a key shown with no presentation.

OBT Part 6 clause 6.6 lists the cases:

- a key as issued and as shown, with a member hidden;
- each way a KB-JWT fails;
- each way the payload, a disclosure, the seal or the key's list can be wrong;
- each code of Part 6 clause 5.3 that a signed key can reach.

`key-type-metadata.json` is a byte copy of the spec's `business-key-v0/type-metadata.json`. The claim rules alone have
their own vectors, in the spec's `business-key-v0/vectors.json`.

**The fuzz test's seeds.** `test/fuzz.test.ts` damages copies of every `.der` file of this folder (each certificate and
each CRL) and of every `.tsr` file. It checks that each reader answers, or throws only what it says it throws. A few
files are read only there, as seeds, and are kept on purpose: `crl-intermediate-valid.der`, `crl-root2-valid.der`,
`issuer-list-ca.der`, `issuer-list-chain-1.der` to `issuer-list-chain-7.der`, `issuer-list-leaf-of-operator.der`,
`issuer-list-other-signer.der` and `issuer-list-standby-p384.der`.

## The OBT host's upload check (`@openbusinesstrust/checker/host`)

This export checks a status list upload to the OBT host. Under OBT-RCP-9.5-02, the host accepts an upload to an
issuer's folder, with no password, when all of these hold:

- The token is signed by a key registered for that folder.
- The key's certificate names the folder's issuer (the registry's `issuer`, its organizationIdentifier).
- The key's chain reaches the OBT issuer list under that issuer's pin.
- The key's certificate did not begin before a withdrawal of the service that vouches for it now (with `issuerList`).
- The key's certificate is not revoked now.
- The token's `sub` equals the URI it is uploaded to.
- The token's `iat` is newer than the copy it replaces.
- The token's `exp` is in the future.

The host never changes a token. The host operator takes a revoked key off the folder's registry (9.5-03), and this
check refuses a revoked key whether or not it is still there. The operator also takes off a key that a seal
certificate of a withdrawn service of the issuer held, and never registers it again (9.5-03, Part 5 OBT-REG-6-04).

Give the check the issuer list in hand (`issuerList`, the `list` that `readIssuerList` answered). It then asks that
the signer's chain reaches the anchors of now of a kind of service of the address (`checkSignerNow`). The chain is
read with the code a checker uses.

With `issuerList`, the check also refuses a seal certificate that began before a withdrawal of a service
(`403 issuer_withdrawn`), when that service meets all of these:

- it is a service of the issuer that the seal certificate names;
- it is of a kind of service of the address;
- its authority is on the seal certificate's chain.

The seal certificate is refused whatever that service's status now (withdrawn still, or granted again), and whether or
not its key is still registered. The answer names that service's authority and the withdrawal time. The check reads
the withdrawal before any CRL.

The authorities on the chain are:

- each certificate of the chain;
- the anchor it reaches;
- upward, the authority of each service of the issuer whose key signed one of these (`servicesOf`).

A list in hand past its NextUpdate gives no anchor: the host's own fault, `500 no_issuer_list`.

Without `issuerList` (the three anchor options instead), the check takes one set of anchors of now and reads no
withdrawal. So a key of before that is still registered after a withdrawal and a new grant passes it.

The host reads only what the uploader's `x5c` and the issuer list show. An authority that no service of the issuer
names, left out of `x5c`, hides the authorities above it. An authority certified by two shows the path that `x5c`
gives. So another `x5c` may show more.

A checker reads only the service of the anchor that its chain reaches, from the same `x5c` (the host stores the token
as it came). So the host refuses at least each upload that a checker of the stored list would not rely on at the time
of the upload. Sometimes it refuses more: a seal under an authority whose own service is granted, below an authority
whose service of the issuer was withdrawn (Part 5 OBT-REG-6-04).

The kinds of service of an address: the Business Key service for a list under the folder's `keys/`, the receipt
service for any other list. The issuer list has no service of permits, so for a permit list (under `permits/`, Part 2
OBT-PMT-9-02) it is both. A withdrawal of either then refuses the seal when that service's authority is on its chain.
A service of the issuer under another authority does not.

```js
import { acceptStatusListUpload, spkiSha256 } from '@openbusinesstrust/checker/host';

const answer = await acceptStatusListUpload({
  uri: 'https://openbusinesstrust.eu/status/<folder>/receipts/1',  // where it is PUT, and served
  body,                                                             // the request body, exactly as it came
  registry: [{ folder: '<folder>', issuer: '<its organizationIdentifier>', keys: [await spkiSha256(sealCertificateDer)] }],
  current: stored ? { token: stored.token, iat: stored.iat } : null,
  now: new Date(),
  issuerList: list,                                                 // the `list` readIssuerList answered (or the anchor options)
  fetchCrl: (uri) => fetch(uri).then(async (r) => new Uint8Array(await r.arrayBuffer())), // the signer's revocation
});
// { ok: true, outcome: 'stored', token, iat, exp, replaces }: store `token` as it is (it is the body), and only while
//   `replaces` is still the stored copy (null: while none is); else check the upload again against the copy now there
// { ok: true, outcome: 'unchanged', token, iat, exp }: the stored copy again, nothing to write
// { ok: false, status: 400 | 403 | 409 | 413 | 422 | 500 | 503, code, detail }: answer `status` (503: the signer's
//   revocation could not be read, try again; 500: the host was given no issuer list, one past its NextUpdate, or the
//   folder no issuer;
//   403 issuer_withdrawn: the seal certificate began before a withdrawal of the service that vouches for it)
// A TypeError: the host's own fault (issuerList beside an anchor option, or a value readIssuerList did not answer).
```

An upload is checked at the current time. So only the authority's CRL fetched now shows that the upload's signer is
not revoked (OBT-RCP-10-07). While the distribution point cannot be reached, an upload waits (503) and the issuer tries
again. A CRL the host keeps in `revocationLists` still shows a revocation.

An issuer's lists expire two hours after their `iat`, so the issuer uploads the next one well before.

`acceptStatusListUpload` is a pure function, with no storage, no clock of its own and no network but the `fetchCrl`
it is given, so any host wraps it.

Beyond 9.5-02, it refuses a list that Part 3 clause 9.3 forbids, as the reference checker does when it reads a list:

- not `statuslist+jwt` with `x5c` and ES256;
- no `ttl`;
- not the list's bits per entry: 1 for a Business Key list (under the folder's `keys/`) and for a permit list (under
  its `permits/`, Part 2 OBT-PMT-9-02), 4 for any other (`listBitsOf`);
- `exp` not after `iat`, or more than two hours after it;
- a `ttl` of more than `exp` minus `iat`;
- a list that does not inflate;
- a signing certificate not valid now.

The check also refuses these addresses (`bad_uri`, `folderOf` answers null):

- An address whose segment after the folder is not `keys`, `permits` or `standby` but becomes one of them when its
  case is folded or the dots at its end are dropped (`Keys/1`, `STANDBY/x`, `permits./1`). A store that folds case, or
  drops those dots, would keep the list under `keys/`, `permits/` or `standby/`.
- An address that ends at one of them (`<folder>/keys`): lists live under `keys/` and `permits/`.

A body that is not exactly one compact JWS (a line end included) is refused, never trimmed. So is a part that is not
the single canonical base64url text of its bytes. Other trailing bits verify too, so anyone holding the token first
could block the issuer's own copy.

An upload of the stored copy again is `unchanged`. Another copy that is not newer is 409, so a stale list never
replaces a fresh one. The write is conditional on `replaces`, so two uploads at once never let the older one land
last.

### The OBT standby key (Part 3 clause 9.6)

An issuer signs a standby certificate with each seal certificate: the certificate of the standby key that the issuer
list names (9.6-01). It uploads it before its first list of that seal, to `<folder>/standby/<k>`, where `<k>` is the
seal key as the registry holds it (`spkiSha256`).

The body is the JSON array `[standby certificate, seal, its chain]` in base64 DER. Any JSON text of it is taken (white
space too), and the host keeps it in one form, with no white space (9.6-08). No list is stored under
`<folder>/standby/`.

The issuer makes its standby certificate with `makeStandbyCertificate` of `@openbusinesstrust/checker/standby`. It
gives its own signer: the seal's private key as a `CryptoKey`, or a function that signs the bytes it is given (a cloud
KMS key or an HSM). The package never holds the key. The answer is the certificate, the address and the body to
upload:

```js
import { readIssuerList } from '@openbusinesstrust/checker/issuer-list';
import { makeStandbyCertificate } from '@openbusinesstrust/checker/standby';

const read = await readIssuerList(issuerListJws, { anchor: listOperatorCertificateDer });
if (!read.ok) throw new Error(`the issuer list: ${read.code} ${read.detail}`);
const made = await makeStandbyCertificate({
  issuerList: read.list,     // the standby key is the one that the list names now
  x5c: sealX5c,              // the seal certificate and its chain, as the x5c of your lists holds them
  sign: async (bytes) => kms.signEcdsaSha256(sealKeyId, bytes),  // DER, as a KMS gives it; or r and s; or a CryptoKey
  folder: '<folder>',
});
// { ok: true, certificate, key, uri, body }: PUT `body` to `uri`
// { ok: false, code, detail }: no_issuer_list (read a fresh list), no_standby_key, wrong_signer (not the seal's key)
```

The certificate holds the standby key that the list names. Its issuer is the seal's subject, byte for byte, and its
subject is the subject of the standby key's own certificate. It is no certification authority, and its keyUsage is
`digitalSignature` alone, critical. It is valid from the seal's start to the seal's end. Its serial number is 16 bytes,
positive, with 126 random bits. The seal's key signs it (`ecdsa-with-SHA256`).

Before it answers, the maker reads what it made as the host and a checker read it. One function,
`standbyCertificateFault`, checks a standby certificate against its seal (9.6-01: an end entity, the seal's subject as
its issuer, the seal's signature). The host and the checker ask it too, and `./standby` exports it. Each reads the key
and the times itself, against its own key and its own time.

The signer function gets a copy of the bytes to sign. Its answer is taken as a `Uint8Array` (a Node `Buffer` too) or
an `ArrayBuffer`, in DER or as r and s, whichever verifies with the seal's key. An error that it throws comes back as
it is.

A wrong input is a TypeError:

- a list that `readIssuerList` did not read, or a `now` that is no `Date`;
- an `x5c` entry that is no certificate in the one base64 text of its bytes;
- a seal key that is no P-256 key, or a seal certificate that has ended or ends before it begins;
- a `sign` that is neither a key nor a function, or a signer that answers no ECDSA P-256 signature;
- a folder that the host does not take (lower-case letters, digits and hyphens).

The host checks the seal itself when it takes the upload: its registration, its chain, a withdrawal, a revocation. A
seal that has not begun yet is taken once it begins. One certificate is kept for each seal key:

- another one for the same seal and the same standby key is refused (`409 not_newer`), and is not needed;
- one for another standby key replaces it (9.6-07);
- one that ends later replaces it: a seal renewed with the same key gets a new one. When that renewal has another
  subject, the lists that the old seal certificate signed get no copy until the new one has signed a list at each
  address (9.6-01).

```js
import { acceptStandbyCertificateUpload, listsToKeep, standbyCopyOf } from '@openbusinesstrust/checker/host';
import { readIssuerList, standbyAt } from '@openbusinesstrust/checker/issuer-list';

const kept = await acceptStandbyCertificateUpload({
  uri: 'https://openbusinesstrust.eu/status/<folder>/standby/<k>', body, registry, current: storedBody ?? null,
  issuerList: list,  // the standby key that the list names, and the anchors of now of both kinds, withdrawals included
  now: new Date(), fetchCrl,
});
// { ok: true, outcome: 'stored' | 'unchanged', body, key, replaces }: keep `body`, only while `replaces` is still kept
// { ok: false, status, code, detail }: 409 no_standby_key, 409 not_newer, 422 other_standby_key, not_a_standby_certificate, ...

// At each address, after each list stored and each issuer list read: the lists to keep (drop the others).
const keep = listsToKeep({ uri, lists: storedLists, issuerList: list, registry, now: new Date() });

// Once the issuer list states the issuer stopped: a fresh copy of its last list at each address, with the standby key.
const copy = await standbyCopyOf({
  uri, last: keep, certificates: keptBodies, standbyKey, list, registry, now: new Date(),
});
// { ok: true, token, iat, exp, listIat }: serve `token` at `uri`; keep the issuer's own lists beside it
```

The seal of an upload is checked as a list's signer is (9.5-02):

- With `issuerList`, it is checked against the anchors of now of the receipt and the Business Key services, as a seal
  signs the lists of both kinds. A withdrawal of either service refuses it (`issuer_withdrawn`) when that service's
  authority is on its chain. The standby key is the one the list names (`standbyAt`), and `standbyCertificate` beside
  `issuerList` is a TypeError.
- Without it, the check is against the anchors given and `standbyCertificate` (the standby key the list names, or
  null). Give the anchors of the kind whose lists the seal signs (`trustAnchorsAt`), since a seal listed for keys
  alone is `not_listed` against the receipt anchors.

The standby certificate is checked as a checker checks it. It holds the key that the issuer list names, and is valid
now and until the seal certificate ends.

A kept certificate is replaced only in these cases (else `409 not_newer`):

- by one for another standby key;
- by one that ends later;
- when the one kept cannot be read.

Anyone may upload, and by this rule an older one never comes back.

`listsToKeep` says which lists to keep at an address. The aim is that, whenever the issuer list states the issuer
stopped, the newest list dated at or before the stop is kept. That holds also when the host learns of the stop late (a
list dated up to 300 seconds ahead is stored, 9.3-02).

A stop starts at the `ListIssueDateTime` of the first issuer list that states it (Part 5 Table 3, OBT-REG-6-03), and
the list operator dates no list before the list before it (5-03). So a stop that the issuer list in hand does not
state starts at or after its `ListIssueDateTime`.

`listsToKeep` keeps:

- the newest list (the one the host serves);
- each list dated after the issuer list's `ListIssueDateTime` less 300 seconds, and the newest dated at or before that
  time. The 300 seconds are 5-02's allowance for clocks: an operator's clock that steps back within it costs no copy;
- for each stop of the folder's issuer that the issuer list states for the kind of the address, the newest list dated
  at or before it. The stops are those of `statedStopsOf`: whatever the time, also one hidden now by another service
  of the issuer that is granted.

A copy holds the values of its list (`sub`, `ttl`, `status_list`, its life and its `x5c`) and no time of it: a checker
reads its status as of the stop. So of a run of lists one after the other whose values are the same text,
`listsToKeep` keeps only the first (and the newest). A copy of the first is the copy of each of them dated at or
before the stop, byte for byte, except for its `listIat`.

It keeps every list when the issuer list is past its `NextUpdate` or the registry names no issuer for the folder. At
an address under `permits/`, it keeps only the newest.

Each of these is a TypeError:

- an address that is not a list's;
- `lists` that are not an array of text;
- a token that is no JWS for the address with an `iat` and an `exp` in whole seconds;
- two lists with the same `iat`;
- an issuer list that `readIssuerList` did not read;
- a `now` that is no `Date` holding a time.

The host stored each list through `acceptStatusListUpload`, which refuses each of them.

`standbyCopyOf` takes the lists kept at the address (or one), in any order. Its list is the newest dated at or before
the issuer's latest stop for the kind, never an older one. A newer list can change a status: a receipt revoked after
an older list would read valid again. When that list fails a check below, there is no copy.

The code is `bad_last_list` when no list is dated at or before the stop, when a kept list cannot be read, or when two
have the same `iat`.

`standbyCopyOf` signs nothing unless all of these hold:

- the issuer list names a standby key and states the folder's issuer stopped for the kind of the address (`keys/` for
  keys, any other address for receipts). An address under `permits/` is never copied (`bad_uri`, Part 2 OBT-PMT-9-04);
- its list is one that a checker reads as the issuer's own:
  - its seal chains to the anchor of a stop at the time of that stop (`stoppedSealOf`; with two stops, the latest that
    it reaches);
  - it is dated at or before that stop (9.6-06);
  - its `status_list` has the bits of the address and inflates;
  - it lives no longer than 9.3-02 allows;
- a standby certificate of that seal, for the named key, is kept, and was valid at the stop.

The copy keeps its list's `sub`, `ttl`, `status_list` and life (`exp` minus `iat`), with a new `iat`. Its `x5c` is the
standby certificate, then its list's `x5c` (9.6-05). `listIat` is the `iat` of that list. The host checks the copy
with the standby certificate before it answers.

Only two inputs make `standbyCopyOf` throw: a `list` that `readIssuerList` did not read, and a `now` that is no `Date`
holding a time. Each is a TypeError, the host's own fault.

`stoppedSealOf(x5c, { standby, issuer, now })`, from the main module, says whether a seal's chain reaches the anchor
of one of the issuer's stops, at the time of that stop. It tries the latest stop first and reads no revocation. The
answer is `{ ok: true, at, from }` or `{ ok: false, code: 'not_stopped' | 'bad_chain' | 'not_listed' }`.
