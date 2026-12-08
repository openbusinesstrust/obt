#!/usr/bin/env node
// A first look at the OBT reference checker. It runs straight after a clone, with Node 20 or newer and no install:
//
//   node packages/obt-checker/demo.mjs               a tour: twelve cases, one line each
//   node packages/obt-checker/demo.mjs --list        the name of every case, by kind
//   node packages/obt-checker/demo.mjs "<a name>"    one case: each step of its check, with its code and its detail
//
// Every case is a test vector of this package (fixtures/vectors.json, key-vectors.json, permit-vectors.json): an
// EXAMPLE receipt, Business Key or Agent Permit (none is real) with the inputs of its check. This file holds no case
// and no expected answer of its own: it reads a vector as the package's own tests do (test/vectorOptions.mjs), runs
// the checker, and prints what the checker says. It reads no network.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { checkKey, checkReceipt } from './src/index.mjs';
import { checkPermit } from './src/permit.mjs';
import { checkReceiptClaims } from './rules/receipt-rules.mjs';
import { checkKeyClaims } from './rules/key-rules.mjs';
import { checkPermitClaims } from './rules/permit-rules.mjs';
import { keyOf, keyOptionsOf, optionsOf, permitOptionsOf, readKeyVectors, readPermitVectors, readVectors, receiptOf } from './test/vectorOptions.mjs';

/** The three kinds of case, each with its vectors and the check of one vector. */
function kinds() {
  const receipts = readVectors();
  const keys = readKeyVectors();
  const permits = readPermitVectors();
  return {
    receipt: { title: 'A compliance receipt (OBT Part 3)', vectors: receipts.vectors, check: (v) => checkReceipt(receiptOf(v), optionsOf(v, receipts.defaults, checkReceiptClaims)) },
    key: { title: 'A Business Key (OBT Part 1)', vectors: keys.vectors, check: (v) => checkKey(keyOf(v), keyOptionsOf(v, keys.defaults, checkKeyClaims)) },
    permit: { title: 'An Agent Permit (OBT Part 2)', vectors: permits.vectors, check: (v) => checkPermit(v.permit, permitOptionsOf(v.options, checkPermitClaims)) },
  };
}

/** The tour: for each kind, the names of the cases that it shows. Each is the name of a vector, letter for letter. */
export const TOUR = Object.freeze({
  receipt: Object.freeze([
    'a valid receipt with its stamp from a listed authority',
    'changed after it was sealed',
    'cancelled on the status list',
    'a certificate of the listed issuer with the named policy and the extended key usage serverAuth: a website certificate never seals',
    'another document in hand',
    'an issuer list without its authority',
  ]),
  key: Object.freeze([
    'a key shown with a KB-JWT for this checker and its nonce',
    'a KB-JWT signed by another key than the key\'s holder key',
    'a key its issuer made invalid on its list',
  ]),
  permit: Object.freeze([
    'shown in a call',
    'an act the permit does not hold',
    'a cancelled permit',
  ]),
});

/** What a verdict means for the one who checks, in a few words. */
export const VERDICT_WORDS = Object.freeze({
  valid: 'every check passed, as of the status list read', not_valid: 'a check failed: do not use it', do_not_rely: 'sound, but do not rely on it now', unknown_issuer: 'the issuer is on no OBT list',
});

/**
 * Runs one case. `kind`: receipt, key or permit; `name`: the name of a vector. It answers { kind, name, verdict,
 * complete, decided, steps }: `decided` is the first step that did not pass ({ id, code, detail }), or null.
 * A name that no vector of that kind has is a RangeError.
 */
export async function runCase(kind, name) {
  const k = kinds()[kind];
  if (k === undefined) throw new RangeError(`no such kind: ${kind} (receipt, key or permit)`);
  const v = k.vectors.find((x) => x.name === name);
  if (v === undefined) throw new RangeError(`no ${kind} case has the name "${name}"`);
  const r = await k.check(v);
  const steps = r.steps.map((s) => ({ id: s.id, ok: s.ok, code: s.code, detail: s.detail }));
  return { kind, name, verdict: r.verdict, complete: r.complete, decided: steps.find((s) => s.ok === false) ?? steps.find((s) => s.ok === null && s.code !== 'not_run') ?? null, steps };
}

/** Every case name, by kind. */
export function listCases() {
  return Object.fromEntries(Object.entries(kinds()).map(([kind, k]) => [kind, k.vectors.map((v) => v.name)]));
}

const short = (text, n) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);

/** The tour as lines of text. */
export async function tourLines() {
  const all = kinds();
  const lines = ['OBT reference checker: a tour of twelve example cases (none is real; no network is read).', ''];
  for (const [kind, names] of Object.entries(TOUR)) {
    lines.push(all[kind].title);
    for (const name of names) {
      const r = await runCase(kind, name);
      const why = r.decided === null ? (r.complete ? 'every step passed' : 'each step that ran passed') : `${r.decided.id}: ${r.decided.code}`;
      lines.push(`  ${r.verdict.padEnd(14)} ${short(name, 74).padEnd(74)}  ${why}`);
    }
    lines.push('');
  }
  lines.push('A verdict: valid = every check passed, as of the status list read (OBT Part 6 5.1-07: a verdict comes with what it covers); not_valid = a check failed: do not use it; do_not_rely = sound, but not now; unknown_issuer = the issuer is on no OBT list.');
  lines.push('');
  lines.push('Next:');
  lines.push('  node packages/obt-checker/demo.mjs "cancelled on the status list"    each step of one case');
  lines.push('  node packages/obt-checker/demo.mjs --list                            every case name');
  lines.push('  node packages/obt-checker/examples/first-check.mjs                   the call itself, to edit');
  return lines;
}

/** One case as lines of text: each step with its code and its detail. */
export async function caseLines(name) {
  const found = Object.entries(listCases()).filter(([, names]) => names.includes(name)).map(([kind]) => kind);
  if (found.length === 0) throw new RangeError(`no case has the name "${name}" (see --list)`);
  const lines = [];
  for (const kind of found) {
    const r = await runCase(kind, name);
    lines.push(`${kind}: ${name}`);
    lines.push(`verdict: ${r.verdict} (${VERDICT_WORDS[r.verdict] ?? r.verdict})${r.complete ? ', every step ran' : ', not every step ran'}`);
    for (const s of r.steps) lines.push(`  ${(s.ok === true ? 'ok' : s.ok === false ? 'FAILED' : 'not made').padEnd(8)} ${s.id.padEnd(13)} ${s.code.padEnd(20)} ${s.detail}`);
    lines.push('');
  }
  return lines;
}

async function main(args) {
  if (args.length === 0) return tourLines();
  if (args.length === 1 && args[0] === '--list') {
    return Object.entries(listCases()).flatMap(([kind, names]) => [`${kind} (${names.length} cases)`, ...names.map((n) => `  ${n}`), '']);
  }
  if (args.length === 1 && !args[0].startsWith('--')) return caseLines(args[0]);
  throw new RangeError('usage: demo.mjs | demo.mjs --list | demo.mjs "<the name of a case>"');
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  main(process.argv.slice(2)).then((lines) => { process.stdout.write(`${lines.join('\n')}\n`); }, (err) => { process.stderr.write(`${err.message}\n`); process.exitCode = 1; });
}
