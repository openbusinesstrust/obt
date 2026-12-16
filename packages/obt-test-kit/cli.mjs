#!/usr/bin/env node
// The test kit's one command, for its npm package:   npx @openbusinesstrust/test-kit make <folder>
//                                                    npx @openbusinesstrust/test-kit check <folder> [--hide name,tax_id,vat_id]
// It runs make.mjs or check.mjs. See README.md. Type the package's whole name after npx: for a name that is not
// installed, npx takes a package of that name from the registry, and a name without its scope is another package.
import fs from 'node:fs';
import path from 'node:path';
import { main as make, MAKE_TAKES } from './make.mjs';
import { main as check, CHECK_TAKES } from './check.mjs';
import { nodeCommand, startedHere } from './src/started.mjs';

const PACKAGE = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
export const USAGE = `usage: make ${MAKE_TAKES}\n       check ${CHECK_TAKES}`;

/**
 * The start of the command that reaches this kit again, for the one who started it. `startedAs` is the path that
 * started the program (process.argv[1]).
 *
 * `npx`, the package's whole name and this kit's version: only when npm's own `npx` (or `npm exec`) started the kit by
 * the package's command in a `node_modules/.bin` folder. npm says that it runs `exec` in the environment of what it
 * starts (`npm_command`). With the version, `npx` takes this kit again, also when the registry has a later one.
 *
 * In every other case: `node` and this file. That is right however the kit was started: as a file, by a link of the
 * user's own, by a command of an install that `npx` in the working folder would not find.
 */
export const kitCommand = (startedAs, env = process.env) => {
  const bin = path.dirname(startedAs);
  const byNpx = env.npm_command === 'exec' && Object.hasOwn(PACKAGE.bin, path.basename(startedAs))
    && path.basename(bin) === '.bin' && path.basename(path.dirname(bin)) === 'node_modules';
  return byNpx ? `npx ${PACKAGE.name}@${PACKAGE.version}` : nodeCommand(import.meta.url);
};

/** Runs one command of the kit: the lines to print, and the exit code (2: a check whose answer is not "valid"). */
export async function run(args, startedAs, env = process.env) {
  const [command, ...rest] = args;
  if (command === 'make') return { lines: await make(rest, { name: 'make', checkCommand: `${kitCommand(startedAs, env)} check` }), code: 0 };
  if (command === 'check') { const { lines, valid } = await check(rest, { name: 'check' }); return { lines, code: valid ? 0 : 2 }; }
  throw new RangeError(USAGE);
}

if (startedHere(import.meta.url)) {
  run(process.argv.slice(2), process.argv[1]).then(({ lines, code }) => { process.stdout.write(`${lines.join('\n')}\n`); process.exitCode = code; }, (err) => { process.stderr.write(`${err.message}\n`); process.exitCode = 1; });
}
