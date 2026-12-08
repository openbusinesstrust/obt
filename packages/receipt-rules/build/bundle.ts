/**
 * Writes the OBT checker's rules bundles (browserBundle.ts): packages/obt-checker/rules/receipt-rules.mjs from
 * src/receiptCheck.ts, packages/obt-checker/rules/key-rules.mjs from src/keyCheck.ts,
 * packages/obt-checker/rules/step-rules.mjs from src/stepCheck.ts, packages/obt-checker/rules/permit-rules.mjs
 * from src/permitCheck.ts and packages/obt-checker/rules/part-rules.mjs from src/partCheck.ts. Run after any change to the
 * rules, a schema, the annex, the code lists, LexPin or ajv:
 *
 *   cd packages/receipt-rules && npm run bundle
 *
 * With `--check` it writes nothing and fails when a committed bundle was not built from today's inputs.
 */
import fs from 'node:fs';
import { bundleKeyRules, bundleMandateRules, bundlePartRules, bundlePermitRules, bundleReceiptRules, bundleStepRules, inputsSha256Of, KEY_RULES_BUNDLE, MANDATE_RULES_BUNDLE, PART_RULES_BUNDLE, PERMIT_RULES_BUNDLE, RULES_BUNDLE, STEP_RULES_BUNDLE } from './browserBundle.js';

let stale = false;
for (const [file, make] of [[RULES_BUNDLE, bundleReceiptRules], [KEY_RULES_BUNDLE, bundleKeyRules], [STEP_RULES_BUNDLE, bundleStepRules], [PERMIT_RULES_BUNDLE, bundlePermitRules], [PART_RULES_BUNDLE, bundlePartRules], [MANDATE_RULES_BUNDLE, bundleMandateRules]] as const) {
  const { text, inputsSha256 } = await make();
  if (process.argv.includes('--check')) {
    const committed = fs.existsSync(file) ? inputsSha256Of(fs.readFileSync(file, 'utf8')) : null;
    if (committed !== inputsSha256) {
      console.error(`${file} is not today's: it names ${committed ?? 'no inputs'}, today's inputs are ${inputsSha256}. Run npm run bundle.`);
      stale = true;
    } else console.log(`${file} is today's (inputs sha256 ${inputsSha256})`);
  } else {
    fs.writeFileSync(file, text);
    console.log(`wrote ${file} (inputs sha256 ${inputsSha256})`);
  }
}
if (stale) process.exit(1);
