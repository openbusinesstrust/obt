/**
 * Writes packages/obt-checker/rules/receipt-rules.mjs from src/receiptCheck.ts (browserBundle.ts). Run after any change
 * to the receipt rules, the schema, the annex, the code lists, LexPin or ajv:
 *
 *   cd packages/receipt-rules && npm run bundle
 *
 * With `--check` it writes nothing and fails when the committed bundle was not built from today's inputs.
 */
import fs from 'node:fs';
import { bundleReceiptRules, inputsSha256Of, RULES_BUNDLE } from './browserBundle.js';

const { text, inputsSha256 } = await bundleReceiptRules();
if (process.argv.includes('--check')) {
  const committed = fs.existsSync(RULES_BUNDLE) ? inputsSha256Of(fs.readFileSync(RULES_BUNDLE, 'utf8')) : null;
  if (committed !== inputsSha256) {
    console.error(`${RULES_BUNDLE} is not today's: it names ${committed ?? 'no inputs'}, today's inputs are ${inputsSha256}. Run npm run bundle.`);
    process.exit(1);
  }
  console.log(`${RULES_BUNDLE} is today's (inputs sha256 ${inputsSha256})`);
} else {
  fs.writeFileSync(RULES_BUNDLE, text);
  console.log(`wrote ${RULES_BUNDLE} (inputs sha256 ${inputsSha256})`);
}
