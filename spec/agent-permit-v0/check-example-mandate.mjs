// The example mandate of OBT Part 2 Annex C.10, a mandate version in the form of clause 11.2, run against the steps of
// Part 11's example deals (Annex A) by the reference check (11.2-29): the package's checkMandate and checkMandateStep,
// never a copy of them. It answers "may the software sign this step?" with yes, no or ask, and names the constraints
// that decided.
//   node spec/agent-permit-v0/check-example-mandate.mjs [--table]
// It reads example-mandate.json, example-mandate-cases.json (beside it) and ../signed-terms-v0/examples.json, and
// writes nothing. Exit code 1 when the mandate is not a mandate version or an answer is not the expected one; --table
// prints the table of Annex C.10.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
/** The checker package: packages/obt-checker in the nearest folder above this one that holds it (as receipt-v0's scripts). */
const checkerDir = (() => {
  for (let dir = here; ; dir = path.dirname(dir)) {
    const pkg = path.join(dir, 'packages', 'obt-checker');
    if (fs.existsSync(path.join(pkg, 'package.json'))) return pkg;
    if (path.dirname(dir) === dir) throw new Error(`no packages/obt-checker in a folder above ${here}`);
  }
})();
const { checkMandate, checkMandateStep, payCommitmentOf, signerOf } = await import(pathToFileURL(path.join(checkerDir, 'src/mandate.mjs')).href);
const { checkMandateData } = await import(pathToFileURL(path.join(checkerDir, 'rules/mandate-rules.mjs')).href);
const { readClaims } = await import(pathToFileURL(path.join(checkerDir, 'src/obtClaim.mjs')).href);
const { STEP_TOP } = await import(pathToFileURL(path.join(checkerDir, 'src/step.mjs')).href);
const flag = process.argv[2];
const read = (p) => JSON.parse(fs.readFileSync(path.join(here, p), 'utf8'));
const examples = read('../signed-terms-v0/examples.json');
const cases = read('example-mandate-cases.json');

const checked = await checkMandate(new Uint8Array(fs.readFileSync(path.join(here, 'example-mandate.json'))), { rules: checkMandateData });
if (!checked.ok) {
  console.log(`FAIL the example is not a mandate version: ${checked.code} ${checked.detail}`);
  process.exit(1);
}
const { mandate } = checked;

const dealOf = (id) => {
  const deal = examples.deals.find((d) => d.id === id);
  if (!deal) throw new Error(`no deal ${id}`);
  return deal;
};
/** A step's members as ONE flat object (what checkMandateStep takes), from its payload as signed (Part 0 clause 9.1). */
const membersOf = (payload) => {
  const read = readClaims(payload, STEP_TOP);
  if (!read.ok) throw new Error(`an example step not in its two levels: ${read.detail}`);
  return read.claims;
};
const stepOf = (id, name) => {
  const step = dealOf(id).steps.find((s) => s.name === name);
  if (!step) throw new Error(`no step ${id} ${name}`);
  return { ...step, payload: membersOf(step.payload) };
};
const changed = (payload, change) => {
  const out = { ...payload };
  for (const [k, v] of Object.entries(change ?? {})) { if (v === null) delete out[k]; else out[k] = v; }
  return out;
};

/**
 * A case as the check's question. The case's `change` is made to the terms the rules read: the step's own, or for an
 * accept those of the step it answers. The logged time of the check is the case's `at`, else the step's `iat`. The
 * state of a case is its logged facts: the quotes held (from as many businesses), and the session orders signed
 * earlier, which payCommitmentOf turns into the history of the totals.
 */
function questionOf(c) {
  let step; let answered;
  if (c.sign.kind) {
    answered = changed(stepOf(c.sign.over.deal, c.sign.over.step).payload, c.change);
    step = { ...answered, kind: c.sign.kind, from: answered.to, to: answered.from, iat: c.sign.at };
  } else {
    step = stepOf(c.sign.deal, c.sign.step).payload;
    if (step.kind === 'accept') {
      answered = changed(membersOf(dealOf(c.sign.deal).steps.find((s) => s.step_digest === step.answers).payload), c.change);
    } else step = changed(step, c.change);
  }
  const time = c.at ?? c.sign.at ?? step.iat;
  const held = c.state?.quotes_held ?? 1;
  const quotes = Array.from({ length: held }, (_, i) => ({ from: `seller-${i}`, keyCheck: 'pass' }));
  const history = (c.state?.signed_orders ?? []).map((o) => {
    const p = payCommitmentOf({ kind: 'order', cap: o.cap, currency: 'EUR' });
    return { time: o.iat, amount: p.amount, currency: p.currency };
  });
  return { step, answered, signer: signerOf(step), time, quotes, history };
}

let bad = 0;
for (const c of cases) {
  const got = checkMandateStep(mandate, questionOf(c));
  const same = got.answer === c.expect && JSON.stringify(got.because) === JSON.stringify(c.because);
  if (!same) bad += 1;
  if (flag === '--table') console.log(`| ${c.id} | ${c.what} | \`${got.answer}\` | ${got.because.map((r) => `\`${r}\``).join(', ') || '-'} |`);
  else console.log(`${same ? 'ok  ' : 'FAIL'} ${String(c.id).padStart(2)} ${got.answer.padEnd(3)} ${got.because.join(',').padEnd(14)} ${c.what}${same ? '' : ` | expected ${c.expect} ${c.because.join(',')}`}`);
}
if (flag !== '--table') console.log(bad === 0 ? `ALL ${cases.length} ANSWERS ARE AS EXPECTED` : `${bad} ANSWERS DIFFER`);
process.exit(bad === 0 ? 0 : 1);
