#!/usr/bin/env node
// Makes a TEST world in a folder of its own:   node packages/obt-test-kit/make.mjs <folder>
// With the kit's npm package:                  npx @openbusinesstrust/test-kit make <folder>   (cli.mjs)
// See README.md. Nothing in a world is real, and nothing leaves this machine.
import fs from 'node:fs';
import { makeWorld, WORLD_DAYS, WORLD_FILES } from './src/index.mjs';
import { nodeCommand, shown, startedHere } from './src/started.mjs';

/** What `make` takes, for a usage line. */
export const MAKE_TAKES = '<a folder that is not there yet, or is empty>';

/**
 * Makes a world, and gives the lines to print. `name`: how the one who started the kit names this command (the usage
 * line says it). `checkCommand`: the command that checks a world, for that same one. As a file: `node` and this
 * kit's check.mjs, by its path from the working folder.
 */
export async function main(args, { name = 'make.mjs', checkCommand = nodeCommand(new URL('./check.mjs', import.meta.url)) } = {}) {
  if (args.length !== 1 || args[0].startsWith('-')) throw new RangeError(`usage: ${name} ${MAKE_TAKES}`);
  const world = await makeWorld(args[0]);
  return [
    `A TEST world is in ${world.folder}. Nothing in it is real. It ends on ${world.ends.toISOString().slice(0, 10)} (${WORLD_DAYS} days).`,
    '',
    ...fs.readdirSync(world.folder).sort().map((name) => `  ${name}${name.includes('.private.') ? '   a private key of this TEST world: never commit it' : name === '.gitignore' ? '   holds *: git takes nothing of this folder' : ''}`),
    '',
    `The Business Key is ${WORLD_FILES.key}: a made-up sole trader. Its holder key is ${WORLD_FILES.holderKey}.`,
    `The test shop's Business Key is ${WORLD_FILES.shopKey}: a made-up company, the other side of a test deal. Its holder key is ${WORLD_FILES.shopHolderKey}.`,
    'No checker trusts this world by itself: its authority is on no issuer list. Give a checker the options of loadWorld(folder).checkOptions().',
    '',
    `Next:  ${checkCommand} ${shown(args[0])}`,
  ];
}

if (startedHere(import.meta.url)) {
  main(process.argv.slice(2)).then((lines) => { process.stdout.write(`${lines.join('\n')}\n`); }, (err) => { process.stderr.write(`${err.message}\n`); process.exitCode = 1; });
}
