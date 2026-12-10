#!/usr/bin/env node
// Makes a TEST world in a folder of its own:   node packages/obt-test-kit/make.mjs <folder>
// See README.md. Nothing in a world is real, and nothing leaves this machine.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { makeWorld, WORLD_DAYS, WORLD_FILES } from './src/index.mjs';

export async function main(args) {
  if (args.length !== 1 || args[0].startsWith('-')) throw new RangeError('usage: make.mjs <a folder that is not there yet, or is empty>');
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
    `Next:  node packages/obt-test-kit/check.mjs ${args[0]}`,
  ];
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  main(process.argv.slice(2)).then((lines) => { process.stdout.write(`${lines.join('\n')}\n`); }, (err) => { process.stderr.write(`${err.message}\n`); process.exitCode = 1; });
}
