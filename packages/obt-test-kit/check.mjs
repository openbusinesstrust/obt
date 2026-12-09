#!/usr/bin/env node
// Checks the Business Key of a TEST world with the reference checker:   node packages/obt-test-kit/check.mjs <folder>
// The holder shows the key with a fresh KB-JWT for this check's own audience and nonce, and the checker is given the
// world's own options (its test authority as the one trust anchor). `--hide name,tax_id,vat_id`: members to keep back.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadWorld } from './src/index.mjs';
import { checkerOf } from './src/checker.mjs';

export const CHECK_AUDIENCE = 'https://checker.example';

export async function main(args) {
  const hideAt = args.indexOf('--hide');
  const hide = hideAt < 0 ? [] : String(args[hideAt + 1] ?? '').split(',');
  const rest = hideAt < 0 ? args : [...args.slice(0, hideAt), ...args.slice(hideAt + 2)];
  if (rest.length !== 1 || rest[0].startsWith('-')) throw new RangeError('usage: check.mjs <the folder of a test world> [--hide name,tax_id,vat_id]');
  const world = await loadWorld(rest[0]);
  const { checkKey, checkKeyClaims } = await checkerOf();
  const nonce = Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(16))).toString('base64url');
  const shown = await world.presentKey({ audience: CHECK_AUDIENCE, nonce, hide });
  const result = await checkKey(shown, { ...world.checkOptions(), checkClaims: checkKeyClaims, audience: CHECK_AUDIENCE, nonce, requireHolderBinding: true });
  const lines = [`verdict: ${result.verdict}${result.complete ? ' (every step ran)' : ' (not every step ran)'}`, `status:  ${result.status}`];
  for (const step of result.steps) lines.push(`  ${step.ok === true ? 'ok      ' : step.ok === false ? 'FAILED  ' : 'not made'} ${step.id.padEnd(13)} ${step.detail}`);
  const business = result.claims?.business ?? {};
  lines.push(`the key shows: ${Object.keys(business).filter((k) => k !== '_sd').sort().map((k) => `${k} = ${business[k]}`).join('; ')}`);
  return { lines, valid: result.verdict === 'valid' && result.complete === true };
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  main(process.argv.slice(2)).then(({ lines, valid }) => { process.stdout.write(`${lines.join('\n')}\n`); if (!valid) process.exitCode = 2; }, (err) => { process.stderr.write(`${err.message}\n`); process.exitCode = 1; });
}
