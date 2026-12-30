# @openbusinesstrust/checker

Checks an Open Business Trust (OBT) document before you rely on it. It reads a compliance receipt, a Business Key, an
Agent Permit or a deal step.

It runs in Node 20.19 or newer and in a browser, with no dependencies.

## Install

```sh
npm install @openbusinesstrust/checker
```

New here? [Check your first receipt in ten minutes](https://github.com/openbusinesstrust/obt/blob/main/START.md), with a
program to copy and test files to run it on.

## Check a receipt

A compliance receipt goes with an invoice. It states how the VAT of that sale was decided, and its issuer seals it.

```js
import { checkReceipt } from '@openbusinesstrust/checker';
import { checkReceiptClaims } from '@openbusinesstrust/checker/rules';

const result = await checkReceipt(receipt, { // the receipt, as text
  issuerList,                      // who you trust (below)
  checkClaims: checkReceiptClaims, // the rules of a receipt's content
  typeMetadata,                    // the bytes of https://openbusinesstrust.eu/vct/receipt/v0
  document: invoiceBytes,          // the invoice that you hold
  timeStamp,                       // the receipt's time stamp, when you have it
  timeStampAnchors,                // the authorities that you trust for time stamps
  fetchStatusList: (uri) => fetch(uri).then((r) => r.text()),
  fetchCrl: (uri) => fetch(uri).then(async (r) => new Uint8Array(await r.arrayBuffer())),
});
const forThisInvoice = result.steps.find((step) => step.id === 'binding')?.ok === true;
console.log(result.verdict, forThisInvoice);
```

| `verdict` | Meaning |
| --- | --- |
| `valid` | Every step that the check needs passed |
| `do_not_rely` | Cancelled or replaced by its issuer, or a proof is missing |
| `unknown_issuer` | No issuer that you trust sealed it |
| `not_valid` | Broken, changed, expired, or for another document |

Rely on a receipt only when the verdict is `valid`. `do_not_rely` has three kinds of reason:

- the receipt's status is cancelled, replaced, corrected, suspended or withdrawn;
- a step that the check needs was not made;
- the seal has expired or was revoked later, and no trusted time stamp proves that the receipt was sealed before.

**The receipt is for your invoice only when the step `binding` has `ok: true`.** The verdict alone does not tell you that.
It can be `valid` with no `document`, and also when the checker cannot confirm the document that you gave.

`issuerList` is the `list` that `readIssuerList` of `./issuer-list` gives you. No signed OBT issuer list exists yet, so
no real receipt reads `valid` today. The start guide uses a made-up authority in its place. Never trust that one in your
software.

## The main entry points

| Entry point | What it checks |
| --- | --- |
| `.` | A receipt (`checkReceipt`), a Business Key (`checkKey`) |
| `./permit` | What an agent may do for a business |
| `./step` | One signed step of a deal, such as an order |
| `./part` | The parts of a delivery |
| `./approval` | A person's passkey approval of a step |
| `./mandate`, `./mandate-replay` | A business's rules for its agent, and their log |
| `./issuer-list` | The signed OBT issuer list |
| `./host` | An upload to an OBT host |

A `valid` Business Key does not show who sent it. To know that, give `checkKey` an `audience`, a fresh `nonce` and
`requireHolderBinding: true`.

The rules of a document's content are separate modules: `./rules` for a receipt, `./key-rules`, `./permit-rules` and
`./mandate-rules`. Give them to the check: as `checkClaims` for a receipt, a key or a permit, and as `rules` for a
mandate. `./step` and `./part` bring their own (`./step-rules`, `./part-rules`).

[REFERENCE.md](REFERENCE.md) has the detail of every check. In the specification,
[Part 6](https://openbusinesstrust.eu/spec/part-6.md) lists the steps and codes of a receipt, a key and a permit.
[Part 11](https://openbusinesstrust.eu/spec/part-11.md) has those of a deal step and a part.

## TypeScript

Set `moduleResolution` to `node16`, `nodenext` or `bundler`. The types need no DOM library.

## Experimental modules

Fourteen entry points are drafts of the next version of the standard. Their exports, codes and forms may change in any
release of this package, and their types carry the tag `@experimental`. They are `./got`, `./refused`, `./deal`,
`./door`, `./present`, `./receive`, `./collect`, `./cancel`, `./invoice`, `./payment`, `./pay-to`, `./preceding`,
`./replay` and `./authzen`.

Some options of the finished entry points are drafts too, with the same tag. REFERENCE.md names them. `./step` also
accepts version 1 steps, which are drafts: read `version` in its answer.

## Version and licence

Version 0.1.1 is a draft of version 0 of the standard, so a rule can still change. Use the same version of every
`@openbusinesstrust` package.

Apache 2.0 (`LICENSE`). The specification and the test vectors are at https://github.com/openbusinesstrust/obt.
