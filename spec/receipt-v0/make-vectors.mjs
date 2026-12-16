// The receipt claim vectors as plain data (vectors.json), for a checker written in any language: the example, every
// valid variant, and every broken copy of cases.mjs, each as the whole claims object it is. A broken copy names the
// rule that refuses it (`refused_by`: an OBT rule name, or "schema" when receipt-v0.schema.json refuses it), from
// cases-expected.json. A broken copy the schema refuses also names, as `rule`, the rule of the text it breaks (the most
// exact one, else OBT-RCP-5.1-01: cases-expected.json `schema_rule`). A checker conforms when it accepts every valid
// vector and refuses every broken one with its refused_by among its reasons, or, for "schema", with its `rule` (the
// order of its reasons is its own).
// Usage: node make-vectors.mjs           (writes vectors.json)
//        node make-vectors.mjs --check   (exit 1 when vectors.json is not current)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clone, clean, cases, good, asSigned, cloneSigned, levelCases } from './cases.mjs';

const here = dirname(fileURLToPath(import.meta.url));
export const VECTORS_FILE = join(here, 'vectors.json');
const RULE = /^(OBT-[A-Z]+-\d+(?:\.\d+)?-\d+):/;
const RULE_NAME = /^OBT-[A-Z]+-\d+(?:\.\d+)?-\d+$/;

/** The claims a mutation of the members makes, as signed (two levels, Part 0 clause 9.1), as JSON (no undefined members). */
const claimsOf = (mutate) => {
  const c = clone();
  mutate(c);
  return JSON.parse(JSON.stringify(asSigned(clean(c))));
};
/** The claims a level case makes: the example as signed, its levels broken. */
const levelClaimsOf = (mutate) => {
  const c = cloneSigned();
  mutate(c);
  return JSON.parse(JSON.stringify(c));
};

/** The rule a first failure names: an OBT rule name, or "schema". */
export function refusedByOf(firstFailure) {
  if (typeof firstFailure !== 'string') throw new Error('no reason in cases-expected.json');
  if (firstFailure.startsWith('schema:')) return 'schema';
  const m = RULE.exec(firstFailure);
  if (!m) throw new Error(`a reason that names no rule: ${firstFailure}`);
  return m[1];
}

/** vectors.json's text: one vector per line, so a change shows as the lines it changes. */
export function vectorsText() {
  const file = JSON.parse(readFileSync(join(here, 'cases-expected.json'), 'utf8'));
  const expected = file.first_failure;
  const schemaRule = file.schema_rule ?? {};
  const valid = [{ name: 'the example', claims: claimsOf(() => {}) }, ...good.map(([name, m]) => ({ name, claims: claimsOf(m) }))];
  const invalid = cases.map(([name, m]) => {
    let refused_by;
    try { refused_by = refusedByOf(expected[name]); } catch (e) { throw new Error(`${name}: ${e.message}`); }
    const rule = schemaRule[name];
    if (refused_by === 'schema' && !RULE_NAME.test(rule ?? '')) throw new Error(`${name}: the schema refuses it, and schema_rule names no rule of the text for it`);
    if (refused_by !== 'schema' && rule !== undefined) throw new Error(`${name}: schema_rule names a rule for a copy the schema does not refuse`);
    return { name, refused_by, ...(rule ? { rule } : {}), claims: claimsOf(m) };
  });
  for (const [name, m] of levelCases) {
    const refused_by = refusedByOf(expected[name]);
    const rule = schemaRule[name];
    if (refused_by !== 'schema' || !RULE_NAME.test(rule ?? '')) throw new Error(`${name}: a level case is the schema's to refuse, with its rule`);
    invalid.push({ name, refused_by, rule, claims: levelClaimsOf(m) });
  }
  const unused = Object.keys(schemaRule).filter((n) => !cases.some(([c]) => c === n) && !levelCases.some(([c]) => c === n));
  if (unused.length) throw new Error(`schema_rule names cases that do not exist: ${unused.join('; ')}`);
  const lines = (list) => list.map((v) => `    ${JSON.stringify(v)}`).join(',\n');
  return [
    '{',
    `  "$comment": ${JSON.stringify('OBT Part 3 receipt claim vectors (v0), made by make-vectors.mjs from cases.mjs and cases-expected.json: do not edit by hand. A checker conforms when it accepts every vector in "valid" and refuses every vector in "invalid" with its refused_by among its reasons: an OBT rule name, or "schema" when receipt-v0.schema.json refuses it, and then its "rule" names the rule of the text it breaks (a checker that names rules may give that instead). The claims are the disclosed claims of a receipt (the SD-JWT\'s payload with its disclosures resolved), checked against Annex A.1, clause 5 and the PT annex (pt-annex-v0.json); a signed receipt\'s seal, chain and status are vectors of packages/obt-checker/fixtures.')},`,
    '  "format": "obt-receipt-claim-vectors/v0",',
    '  "schema": "receipt-v0.schema.json",',
    '  "valid": [',
    lines(valid),
    '  ],',
    '  "invalid": [',
    lines(invalid),
    '  ]',
    '}',
    '',
  ].join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const text = vectorsText();
  if (process.argv.includes('--check')) {
    let now = '';
    try { now = readFileSync(VECTORS_FILE, 'utf8'); } catch { /* none yet */ }
    if (now !== text) { console.error('vectors.json is not current: run node make-vectors.mjs'); process.exit(1); }
    console.log('vectors.json is current');
  } else {
    writeFileSync(VECTORS_FILE, text);
    console.log(`wrote ${VECTORS_FILE}`);
  }
}
