// Checks a receipt's claims (after disclosure processing) against OBT Part 3 (obt-part3-compliance-receipt.md):
// the JSON Schema of Annex A.1, the cross-member rules of clause 5 that a schema cannot state, and the governing
// State's annex (Part 7; v0: Portugal, obt-part7-pt-annex.md, read from pt-annex-v0.json).
// It checks the DATA rules only; the signature, the certificate chain, the status list and the time stamp are
// clause 8 steps 1 to 6, done by a full checker (Part 6).
// The rules exist once, in the package @openbusinesstrust/receipt-rules (packages/receipt-rules; an issuer runs the same
// module before it signs); this file only reads the claims and prints the answer.
// Usage: node check.mjs <claims.json>   (exit 0: PASS; exit 1: FAIL, one line per failure)
// Needs the package's packages (ajv, tsx): run npm install in packages/receipt-rules first.
import { readFileSync } from 'node:fs';
import { loadReceiptCheck } from './load-receipt-check.mjs';

const checkReceiptClaims = await loadReceiptCheck();
const { failures } = checkReceiptClaims(JSON.parse(readFileSync(process.argv[2], 'utf8')));
if (failures.length) {
  console.log(`FAIL (${failures.length})`);
  for (const f of failures) console.log(`- ${f}`);
  process.exit(1);
}
console.log('PASS');
