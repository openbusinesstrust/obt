# Start here: check a receipt in ten minutes

You check one compliance receipt with the packages from npm. Everything in it is made up, and nothing is sent anywhere.
You need Node.js 20.19 or newer.

The packages are not on npm yet. Until their first version is out, the install below fails.

## 1. Install

In an empty folder:

```sh
npm init -y
npm install @openbusinesstrust/checker @openbusinesstrust/spec-data
```

`checker` is the check. `spec-data` holds test receipts, with the files that a check of them needs.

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
  // Who you trust: an authority, the issuer that it may vouch for, and the kind of certificate that issuer seals with.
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

Rely on a receipt only when the verdict is `valid`. And when you check it beside an invoice, look at the step `binding`
too: only when it passed is the receipt of that invoice. With no invoice in hand, `valid` says that the receipt is good.
It then says nothing about your invoice.

| `verdict` | What it means |
| --- | --- |
| `valid` | Each step that a check may not leave out passed |
| `do_not_rely` | It is cancelled, replaced, corrected or withdrawn, or a step that you need was not made |
| `unknown_issuer` | The seal is not from an issuer that you trust |
| `not_valid` | A step failed: for example, the receipt was changed, or it is not for this document |

`complete` is false when a step was not made, for example with no invoice in hand. `steps` names each step with its
result and its reason. Show the reason to a person, and let your software read `code`.

## 4. Check a real receipt

Change **each** input of this table. A test input that stays gives a wrong answer for a real receipt, and the test
authorities are made up: never trust them.

| Input | In the test | In your software |
| --- | --- | --- |
| Who you trust | Three options, written by hand | One option in their place, `issuerList`: the signed OBT issuer list, read with `readIssuerList` of `@openbusinesstrust/checker/issuer-list`. There is no signed list yet (below) |
| When | A day in January 2027 | Leave `now` out |
| Status and revocation | A file | A request to the address that the function gets |
| The invoice | `document.pdf` | The bytes of the file that you received |
| The time stamp | `stamp-valid.tsr` and a test authority | The stamp of this receipt, and the authorities that you trust for stamps. When you have no stamp, leave out `timeStamp` and `timeStampAnchors` |
| The type | `type-metadata.json` | The file at the address in the receipt's `vct` |

No signed OBT issuer list exists yet: the standard is a draft, and no issuer is listed. So there is no real receipt to
rely on today. When the first list is signed, you give it as `issuerList`. A receipt whose issuer is not on it reads
`unknown_issuer`.
The checker's README has the whole call, with each option ("The receipt check").

## Which package do I need?

| You want to | Package |
| --- | --- |
| Check a receipt, a Business Key or an Agent Permit | `@openbusinesstrust/checker` |
| Test your own checker, in any language | `@openbusinesstrust/spec-data` |
| Try your software with a test business, its key and its agent | `@openbusinesstrust/test-kit` |
| Issue receipts: check their content before you seal them | `@openbusinesstrust/receipt-rules` |
| Prove that your VAT engine decides right | `@openbusinesstrust/vat-conformance` |
| Get listed as an issuer: take the issuer test | `@openbusinesstrust/issuer-test` |

Give all of them the same version.

## Drafts

This is version 0 of the standard, a public working draft, so a rule can still change. Some parts of the checker are
drafts of the next version. The checker's README lists them ("Experimental modules"), and your editor shows them as
`@experimental`. Do not build a product on those yet.
