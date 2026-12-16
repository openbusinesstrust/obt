// How the kit prints a command for the one who started it, and how a file of the kit knows that Node started it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const POSIX = path.sep === '/';
// A text that a command line takes as it is. With `/` as the separator, `=` is not the first character: zsh reads
// `=name` as the path of a command. Any other text goes in quotes.
const PLAIN = POSIX ? /^[A-Za-z0-9_@%+:,./-][A-Za-z0-9_@%+=:,./-]*$/ : /^[A-Za-z0-9_@+=:,./\\-]+$/;
/**
 * A path or a folder as a command line takes it: as it is, or in quotes. With `/` as the separator: single quotes, in
 * which a shell reads every character as it is (a `'` of the text closes them, is written `\'`, and opens them again).
 * With `\` as the separator: double quotes.
 */
export const shown = (text) => (PLAIN.test(text) ? text : POSIX ? `'${text.replaceAll('\'', '\'\\\'\'')}'` : `"${text}"`);

/**
 * `node` and a file of this kit (its URL), by the file's path from the folder `from`. A path that starts with `-`
 * gets `./` before it: Node reads it as a file then, not as an option.
 */
export const nodeCommand = (fileUrl, from = process.cwd()) => {
  const file = path.relative(from, fileURLToPath(fileUrl));
  return `node ${shown(file.startsWith('-') ? `.${path.sep}${file}` : file)}`;
};

/**
 * Whether Node started the file `fileUrl` as the program: `process.argv[1]` names it, by its own path or by a link to
 * it. When `process.argv[1]` names no file (a program that is given as text has its first argument there), nothing
 * started the file.
 */
export const startedHere = (fileUrl) => {
  try { return process.argv[1] !== undefined && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(fileUrl)); } catch { return false; }
};
