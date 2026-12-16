// Each case breaks the example in one way; the receipt check must refuse every one, for the reason cases-expected.json
// names (its first failure), and accept the example and every valid variant. The cases are cases.mjs; the rules are
// the package @openbusinesstrust/receipt-rules (packages/receipt-rules).
// It also runs check.mjs on the example and on the first broken copy, so the command line answers the same.
// Usage: node check-negatives.mjs
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { clone, clean, cases, good, asSigned, cloneSigned, levelCases } from './cases.mjs';
import { loadReceiptCheck } from './load-receipt-check.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const checkReceiptClaims = await loadReceiptCheck();
const expected = JSON.parse(readFileSync(join(here, 'cases-expected.json'), 'utf8')).first_failure;
// A case mutates the members; the check reads the claims as signed, in two levels (Part 0 clause 9.1).
const run = (mutate) => {
  const c = clone();
  mutate(c);
  return checkReceiptClaims(asSigned(clean(c)));
};
const runLevel = (mutate) => {
  const c = cloneSigned();
  mutate(c);
  return checkReceiptClaims(c);
};
const firstWhy = (r) => (r.failures[0] ?? '').slice(0, 108);

let bad = 0;
const ok = run(() => {});
if (!ok.ok) { console.log('the example itself fails:\n- ' + ok.failures.join('\n- ')); bad++; }
for (const [name, mutate] of good) {
  const r = run(mutate);
  if (!r.ok) bad++;
  console.log(`${r.ok ? 'accepted' : 'REFUSED '}  ${name}${r.ok ? '' : `\n          because ${firstWhy(r)}`}`);
}
for (const [name, mutate] of cases) {
  const r = run(mutate);
  if (r.ok) bad++;
  console.log(`${!r.ok ? 'refused ' : 'ACCEPTED'}  ${name}${!r.ok ? `\n          because ${firstWhy(r)}` : ''}`);
  if (!r.ok && r.failures[0] !== expected[name]) {
    bad++;
    console.log(`          REASON CHANGED: cases-expected.json says ${expected[name] === undefined ? 'nothing (add the case)' : expected[name]}`);
  }
}
for (const [name, mutate] of levelCases) {
  const r = runLevel(mutate);
  if (r.ok || r.failures[0] !== expected[name]) bad++;
  console.log(`${!r.ok ? 'refused ' : 'ACCEPTED'}  ${name}${!r.ok ? `\n          because ${firstWhy(r)}` : ''}`);
}
for (const name of Object.keys(expected)) if (!cases.some(([n]) => n === name) && !levelCases.some(([n]) => n === name)) { bad++; console.log(`cases-expected.json names "${name}", which is no case`); }
// The command line: exit 0 on the example, exit 1 on the first broken copy.
const dir = mkdtempSync(join(tmpdir(), 'obt-rcp-'));
const cli = (mutate) => {
  const c = clone();
  mutate(c);
  const f = join(dir, 'c.json');
  writeFileSync(f, JSON.stringify(asSigned(clean(c))));
  return spawnSync(process.execPath, [join(here, 'check.mjs'), f], { encoding: 'utf8' }).status;
};
if (cli(() => {}) !== 0) { console.log('check.mjs does not pass the example'); bad++; }
if (cli(cases[0][1]) !== 1) { console.log(`check.mjs does not refuse "${cases[0][0]}"`); bad++; }
rmSync(dir, { recursive: true, force: true });
console.log(bad ? `\n${bad} case(s) wrong` : `\nall ${cases.length} broken copies refused; the example and ${good.length} valid variants accepted`);
process.exit(bad ? 1 : 0);
