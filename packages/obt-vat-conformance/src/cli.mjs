#!/usr/bin/env node
// node src/cli.mjs --adapter ./my-adapter.mjs   (a module whose default export is the adapter)
// node src/cli.mjs --endpoint https://engine.example/obt/v0/decide [--key-env OBT_ENGINE_KEY] [--min-interval-ms 1000]
//   The test key is read from the named environment variable, never from the command line (a process list shows it).
// Prints the report as JSON. Exit 0 when every case passes, 1 when one fails, 2 on a usage error.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { runConformance, endpointAdapter, newReportKey, signReport } from './index.mjs';

// node src/cli.mjs --new-key                    a new P-256 key pair: keep `privateJwk` secret, list `publicJwk`
// ... --sign-key-env OBT_REPORT_KEY              prints the report signed with that private JWK (a compact JWS)
const args = process.argv.slice(2);
if (args.includes('--new-key')) {
  process.stdout.write(`${JSON.stringify(await newReportKey(), null, 2)}\n`);
  process.exit(0);
}
const valueOf = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
const modulePath = valueOf('--adapter');
const url = valueOf('--endpoint');
if (Boolean(modulePath) === Boolean(url)) {
  process.stderr.write('usage: cli.mjs --adapter <module> | --endpoint <url>\n');
  process.exit(2);
}
const keyEnv = valueOf('--key-env');
const key = keyEnv ? process.env[keyEnv] : undefined;
if (keyEnv && !key) {
  process.stderr.write(`the environment variable ${keyEnv} is not set\n`);
  process.exit(2);
}
const interval = valueOf('--min-interval-ms');
if (interval !== undefined && !/^\d+$/.test(interval)) {
  process.stderr.write('--min-interval-ms is a whole number of milliseconds\n');
  process.exit(2);
}
const adapter = url
  ? endpointAdapter(url, { key, ...(interval !== undefined ? { minIntervalMs: Number(interval) } : {}) })
  : (await import(pathToFileURL(resolve(modulePath)).href)).default;
if (typeof adapter !== 'function') {
  process.stderr.write('the adapter module has no default export function\n');
  process.exit(2);
}
const signEnv = valueOf('--sign-key-env');
let signKey;
if (signEnv) {
  try { signKey = JSON.parse(process.env[signEnv] ?? ''); } catch { signKey = undefined; }
  if (!signKey?.d) {
    process.stderr.write(`the environment variable ${signEnv} holds no private JWK\n`);
    process.exit(2);
  }
}
const report = await runConformance(adapter);
process.stdout.write(signKey ? `${await signReport(report, signKey)}\n` : `${JSON.stringify(report, null, 2)}\n`);
process.exit(report.totals.passed === report.totals.cases ? 0 : 1);
