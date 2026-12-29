# Check a receipt in ten minutes

A compliance receipt goes with an invoice. It states how the VAT of that sale was decided, and its issuer seals it.

Here you check one with the packages of Open Business Trust (OBT) from npm. It is a test receipt: every business in it
is made up, and your program sends nothing anywhere.

You need Node.js 20.19 or newer.

The packages are not on npm yet. Until their first version is out, the install below fails. To see the same check now,
clone this repository and run `node packages/obt-checker/examples/first-check.mjs`. That needs no install.

## 1. Install

In an empty folder:

```sh
npm init -y
npm install @openbusinesstrust/checker @openbusinesstrust/spec-data
```

`checker` does the check. `spec-data` brings the test receipt and the files that go with it.

## 2. Check a receipt

Save this as `check-receipt.mjs`, then run `node check-receipt.mjs`:

```js
// check-receipt.mjs
import fs from 'node:fs';
import { checkReceipt } from '@openbusinesstrust/checker';
import { checkReceiptClaims } from '@openbusinesstrust/checker/rules';

// A test file of the data package, as bytes or as text.
const at = (name) => new URL(import.meta.resolve(`@openbusinesstrust/spec-data/packages/obt-checker/fixtures/${name}`));
const bytes = (name) => new Uint8Array(fs.readFileSync(at(name)));
const text = (name) => fs.readFileSync(at(name), 'utf8');

const receipt = text('receipt-valid.sd-jwt');
const options = {
  // Who you trust: an authority, and the issuer that it may vouch for. The last line is the number of the policy that
  // the issuer's seal certificates carry (2.999.1 is an example number).
  trustAnchors: [bytes('example-root.der')],
  trustAnchorIssuers: [['VATPT-000000000']],
  trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.1'] }],
  // When you check. The test receipt lives in January 2027. In your software, leave `now` out: it is the clock.
  now: new Date('2027-01-14T11:30:00Z'),
  // The rules of a receipt's content, and the file that describes its type.
  checkClaims: checkReceiptClaims,
  typeMetadata: bytes('type-metadata.json'),
  // What you fetch: is the receipt cancelled, and is a certificate revoked? Here a file answers.
  fetchStatusList: async () => text('status-valid.jwt'),
  fetchCrl: async (uri) => bytes(uri.includes('tsa') ? 'crl-tsa-valid.der' : 'crl-valid.der'),
  // What you hold: the invoice, and the receipt's time stamp with the authority that you trust for stamps.
  document: bytes('document.pdf'),
  timeStamp: bytes('stamp-valid.tsr'),
  timeStampAnchors: [bytes('example-tsa-root.der')],
};

const good = await checkReceipt(receipt, options);
console.log(`${good.verdict}, every step ran: ${good.complete}`);
console.log(`issuer: ${good.issuer.name}`);
console.log(`total: €${good.claims.document.gross}`);

// The same receipt, now cancelled by its issuer.
const cancelled = await checkReceipt(receipt, { ...options, fetchStatusList: async () => text('status-cancelled.jwt') });
console.log(`cancelled: ${cancelled.verdict}, status ${cancelled.status}`);

// The same receipt beside another invoice.
const other = await checkReceipt(receipt, { ...options, document: new TextEncoder().encode('another invoice') });
console.log(`another invoice: ${other.verdict}, step ${other.steps.find((step) => step.ok === false).id}`);
```

It prints:

```text
valid, every step ran: true
issuer: Example Issuer, Lda. (not real)
total: €1000.00
cancelled: do_not_rely, status invalid
another invoice: not_valid, step binding
```

## 3. Read the answer

Rely on a receipt only when the verdict is `valid`.

| `verdict` | Meaning |
| --- | --- |
| `valid` | Every step that the check needs passed |
| `do_not_rely` | Cancelled or replaced by its issuer, or a proof is missing |
| `unknown_issuer` | No issuer that you trust sealed it |
| `not_valid` | Broken, changed, expired, or for another document |

`do_not_rely` has three kinds of reason:

- the receipt's status is cancelled, replaced, corrected, suspended or withdrawn;
- a step that the check needs was not made;
- the seal has expired or was revoked later, and no trusted time stamp proves that the receipt was sealed before.

**The receipt is for your invoice only when the step `binding` has `ok: true`.** The verdict alone does not tell you
that. It can be `valid` with no invoice in hand, and also when the checker cannot confirm the invoice that you gave.

`steps` names each step with its result. A step that makes the receipt `not_valid` ends the check, so the later steps
are not in the list. Show a step's `detail` to a person, and let your software read its `code`.

When `complete` is false, at least one step was not made. A `valid` receipt can have that: with no invoice, for example.

## 4. Check a real receipt

There is no real receipt to rely on yet, because no issuer is on the OBT issuer list. The first signed list is still to
come.

When it is there, change every input below. A test input that you leave in gives wrong answers for a real receipt. The
test authorities are made up: never trust them.

- **Who you trust.** Give `issuerList` in place of the three `trustAnchor...` options. It is the `list` that
  `readIssuerList` of `@openbusinesstrust/checker/issuer-list` gives you for the signed OBT issuer list.
- **When.** Leave out `now`: the checker then uses the clock.
- **Status and revocation.** Fetch the address that each function gets.
- **The invoice.** Give the bytes of the file that you received.
- **The time stamp.** Give the stamp of this receipt and the authorities that you trust for stamps. With no stamp, leave
  out `timeStamp` and `timeStampAnchors`.
- **The type.** Give the bytes of https://openbusinesstrust.eu/vct/receipt/v0.

The [checker's reference](packages/obt-checker/REFERENCE.md#the-receipt-check-obt-part-3-clause-82) has the detail.

## Which package do I need?

| You want to | Package |
| --- | --- |
| Check a receipt, a key or a permit | `@openbusinesstrust/checker` |
| Test a checker in any language | `@openbusinesstrust/spec-data` |
| Try your software with a test business | `@openbusinesstrust/test-kit` |
| Issue receipts | `@openbusinesstrust/receipt-rules` |
| Test your VAT engine | `@openbusinesstrust/vat-conformance` |
| Get listed as an issuer | `@openbusinesstrust/issuer-test` |

Use the same version of all of them.

## Drafts

OBT is at version 0, a public working draft, so a rule can still change. Some parts of the checker belong to the next
version. Your editor shows them as `@experimental`, and the checker's README lists them. Do not build a product on
those yet.
