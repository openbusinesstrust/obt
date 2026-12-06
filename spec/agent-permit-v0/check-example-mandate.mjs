// The example mandate of OBT Part 2 Annex C.10, in the words of Annex C, run against the steps of Part 11's example
// deals (Annex A). It answers "may the software sign this step?" with yes, no or ask, and names the rule that decided.
//   node spec/agent-permit-v0/check-example-mandate.mjs [--table]
// It reads example-mandate.json, example-mandate-cases.json (beside it) and ../signed-terms-v0/examples.json, and
// writes nothing. Exit code 1 when an answer is not the expected one; --table prints the table of Annex C.10.
// Money is counted in whole units of its smallest decimal (a BigInt), never as a floating-point number.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const flag = process.argv[2];
const read = (p) => JSON.parse(fs.readFileSync(path.join(here, p), 'utf8'));
const examples = read('../signed-terms-v0/examples.json');
const mandate = read('example-mandate.json');
const cases = read('example-mandate-cases.json');

const dealOf = (id) => {
  const deal = examples.deals.find((d) => d.id === id);
  if (!deal) throw new Error(`no deal ${id}`);
  return deal;
};
const stepOf = (id, name) => {
  const step = dealOf(id).steps.find((s) => s.name === name);
  if (!step) throw new Error(`no step ${id} ${name}`);
  return step;
};
/** A money string with exactly `decimals` decimals, as a whole number of its smallest decimal. */
const units = (text, decimals) => {
  const m = new RegExp(`^(0|[1-9][0-9]*)\\.([0-9]{${decimals}})$`).exec(String(text));
  if (!m) throw new Error(`not a number with ${decimals} decimals: ${text}`);
  return BigInt(m[1] + m[2]);
};
const DECIMALS = { amount: 2, cap: 2, unit_price: 6 };
const monthOf = (epoch) => new Date(epoch * 1000).toISOString().slice(0, 7);
const sameMeans = (a, b) => a.means === b.means && (a.asset ?? null) === (b.asset ?? null);

/**
 * What a case asks about: the kind of the step to sign, the terms it would bind the business to, the other business,
 * and the time of signing. An accept has no terms of its own: its terms are those of the step it answers.
 */
function questionOf(c) {
  let kind; let terms; let other; let at;
  if (c.sign.kind) {
    const answered = stepOf(c.sign.over.deal, c.sign.over.step).payload;
    kind = c.sign.kind; terms = answered; other = answered.from; at = c.sign.at;
  } else {
    const step = stepOf(c.sign.deal, c.sign.step).payload;
    kind = step.kind; at = step.iat; other = step.to;
    if (kind === 'accept') {
      const answered = dealOf(c.sign.deal).steps.find((s) => s.step_digest === step.answers);
      if (!answered) throw new Error(`case ${c.id}: the answered step is not in the deal`);
      terms = answered.payload; other = answered.payload.from;
    } else terms = step;
  }
  terms = { ...terms };
  for (const [k, v] of Object.entries(c.change ?? {})) { if (v === null) delete terms[k]; else terms[k] = v; }
  return { kind, terms, other, at: c.at ?? at, state: c.state ?? {} };
}

const inScope = (rule, q) => !rule.when
  || (rule.when === 'session' && q.terms.cap !== undefined)
  || (rule.when === 'amount' && q.terms.amount !== undefined && q.terms.cap === undefined);

/** True when the rule holds or does not apply. */
function holds(rule, q, rules) {
  const t = q.terms;
  switch (rule.kind) {
    case 'one_of': {
      if (rule.over === 'kind') return rule.values.includes(q.kind);
      if (rule.over === 'other_business') return rule.values.includes(q.other);
      if (rule.over === 'terms.digest') return t.terms === undefined || rule.values.includes(t.terms.digest);
      // The payer needs one means it may use: one entry of the step's list on the allowed list is enough.
      if (rule.over === 'payment_methods') return t.payment_methods === undefined || t.payment_methods.some((m) => rule.values.some((v) => sameMeans(m, v)));
      return t[rule.over] === undefined || rule.values.includes(t[rule.over]);
    }
    case 'equals':
      // Only a step that names a terms document has a form to check.
      return t.terms === undefined || t[rule.over] === rule.value;
    case 'at_most':
    case 'at_least': {
      if (t[rule.over] === undefined) return true;
      const d = DECIMALS[rule.over];
      const have = d === undefined ? BigInt(t[rule.over]) : units(t[rule.over], d);
      const limit = d === undefined ? BigInt(rule.value) : units(rule.value, d);
      return rule.kind === 'at_most' ? have <= limit : have >= limit;
    }
    case 'target': {
      // At or under the target: sign at once. Between the target and the limit: only with enough quotes (C.2).
      if (!['accept', 'order'].includes(q.kind) || t[rule.over] === undefined) return true;
      const have = units(t[rule.over], 2);
      const limit = units(rules.find((r) => r.id === rule.limit).value, 2);
      if (have <= units(rule.value, 2) || have > limit) return true; // above the limit, the limit's own rule answers
      return (q.state.quotes_held ?? 1) >= rule.quotes_at_least;
    }
    case 'time_window':
      return !['accept', 'order'].includes(q.kind) || (q.at >= rule.not_before && q.at <= rule.not_after);
    case 'budget': {
      // The running total: the caps of the orders signed earlier in the same calendar month (UTC), plus this one.
      if (t[rule.over] === undefined) return true;
      const before = (q.state.signed_orders ?? []).filter((o) => monthOf(o.iat) === monthOf(q.at)).reduce((sum, o) => sum + units(o.cap, 2), 0n);
      return before + units(t[rule.over], 2) <= units(rule.value, 2);
    }
    default:
      throw new Error(`unknown rule kind ${rule.kind}`);
  }
}

/** yes, no or ask: a broken rule that says "ask" asks a person; any other broken rule is a no; a no wins. */
function answerOf(c) {
  const q = questionOf(c);
  const broken = mandate.rules.filter((r) => inScope(r, q) && !holds(r, q, mandate.rules));
  const no = broken.filter((r) => (r.else ?? 'no') === 'no');
  const ask = broken.filter((r) => r.else === 'ask');
  if (no.length) return { answer: 'no', because: no.map((r) => r.id) };
  if (ask.length) return { answer: 'ask', because: ask.map((r) => r.id) };
  return { answer: 'yes', because: [] };
}

let bad = 0;
for (const c of cases) {
  const got = answerOf(c);
  const same = got.answer === c.expect && JSON.stringify(got.because) === JSON.stringify(c.because);
  if (!same) bad += 1;
  if (flag === '--table') console.log(`| ${c.id} | ${c.what} | ${got.answer} | ${got.because.map((r) => `\`${r}\``).join(', ') || '-'} |`);
  else console.log(`${same ? 'ok  ' : 'FAIL'} ${String(c.id).padStart(2)} ${got.answer.padEnd(3)} ${got.because.join(',').padEnd(12)} ${c.what}${same ? '' : ` | expected ${c.expect} ${c.because.join(',')}`}`);
}
if (flag !== '--table') console.log(bad === 0 ? `ALL ${cases.length} ANSWERS ARE AS EXPECTED` : `${bad} ANSWERS DIFFER`);
process.exit(bad === 0 ? 0 : 1);
