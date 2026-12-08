#!/usr/bin/env node
// Your first check: ONE example compliance receipt, with every input of the check written out.
//   node packages/obt-checker/examples/first-check.mjs
// The receipt, its issuer and its authority are EXAMPLES (none is real), and the files stand in for the network.
// Change one input and run it again: another document, another time, an issuer that is not on your list.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checkReceipt } from '../src/index.mjs';                  // from the package: '@openbusinesstrust/checker'
import { checkReceiptClaims } from '../rules/receipt-rules.mjs'; // from the package: '@openbusinesstrust/checker/rules'

const bytes = (name) => new Uint8Array(fs.readFileSync(new URL(`../fixtures/${name}`, import.meta.url)));
const text = (name) => fs.readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8');
const example = JSON.parse(text('fixtures.json'));

/** An amount with the sign of its currency, for a person to read. */
const money = (amount, currency) => `${{ EUR: '€', USD: '$', GBP: '£' }[currency] ?? `${currency} `}${amount}`;

/** The check of the example receipt. `change`: inputs to give in the place of the ones below. */
export function firstCheck(change = {}) {
  return checkReceipt(text('receipt-valid.sd-jwt'), {
    // WHO YOU TRUST. The OBT issuer list gives these three (readIssuerList and trustAnchorsAt of './issuer-list'):
    trustAnchors: [bytes('example-root.der')],                     // the certification authorities that the list names
    trustAnchorIssuers: [['VATPT-000000000']],                     // for each authority: the issuers that it may vouch for
    trustAnchorPolicies: [{ 'VATPT-000000000': ['2.999.1'] }],     // for each issuer: the certificate policies of its seals
    // WHEN you check.
    now: new Date(example.now),
    // THE RULES of a receipt's claims, and the file of its type.
    checkClaims: checkReceiptClaims,
    typeMetadata: bytes('type-metadata.json'),
    // WHAT YOU FETCH. Here a file answers; in your software a request does.
    fetchStatusList: async () => text('status-valid.jwt'),          // is the receipt still valid, or cancelled, or corrected?
    fetchCrl: async (uri) => bytes(uri === example.tsaCrlUri ? 'crl-tsa-valid.der' : 'crl-valid.der'), // was a certificate revoked?
    // WHAT YOU HOLD. The document that the receipt is for, and the receipt's time stamp with the authorities you trust for stamps.
    document: bytes('document.pdf'),
    timeStamp: bytes('stamp-valid.tsr'),
    timeStampAnchors: [bytes('example-tsa-root.der')],
    ...change,
  });
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const result = await firstCheck();
  console.log(`verdict: ${result.verdict}${result.complete ? ' (every step ran)' : ' (not every step ran)'}`);
  console.log(`issuer:  ${result.issuer?.name} (${result.issuer?.id})`);
  console.log(`status:  ${result.status}`);
  for (const step of result.steps) console.log(`  ${step.ok === true ? 'ok      ' : step.ok === false ? 'FAILED  ' : 'not made'} ${step.id.padEnd(12)} ${step.detail}`);
  const d = result.claims?.document;
  if (d) console.log(`document ${d.number}: net ${money(d.net, d.currency)}, VAT ${money(d.vat, d.currency)}, total ${money(d.gross, d.currency)}`);
}
