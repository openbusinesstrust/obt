// The reference checker, for the kit's own check of a world: by its package name when the checker is installed for this
// package, else from the folder beside this package (a clone of the repository, with no install).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CHECKER = '@openbusinesstrust/checker';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const isFolder = (at) => fs.statSync(at, { throwIfNoEntry: false })?.isDirectory() === true;
/**
 * The folder of the checker that is installed for a file in the folder `from`, or null when none is: the first folder
 * `node_modules/@openbusinesstrust/checker` that is there, in `from` and then in each folder above it. That is the
 * folder in which the `import` below looks for the package, so the two never differ: a folder that is there is the
 * installed checker, whatever is in it, and no other place counts (not NODE_PATH, which `import` does not read).
 */
export const installedCheckerFolder = (from = HERE, folderAt = isFolder) => {
  for (let dir = from; ; dir = path.dirname(dir)) {
    const at = path.join(dir, 'node_modules', ...CHECKER.split('/'));
    if (folderAt(at)) return at;
    if (path.dirname(dir) === dir) return null;
  }
};
/** Whether the checker is installed for this package. */
export const checkerInstalled = () => installedCheckerFolder() !== null;
const BESIDE = { '': 'src/index.mjs', 'key-rules': 'rules/key-rules.mjs', permit: 'src/permit.mjs', 'permit-rules': 'rules/permit-rules.mjs', present: 'src/present.mjs',
  step: 'src/step.mjs', got: 'src/got.mjs', refused: 'src/refused.mjs', cancel: 'src/cancel.mjs', receive: 'src/receive.mjs',
  mandate: 'src/mandate.mjs', 'mandate-rules': 'rules/mandate-rules.mjs', 'mandate-replay': 'src/mandateReplay.mjs', approval: 'src/approval.mjs',
  claim: 'src/obtClaim.mjs' };
/** A module of the reference checker (``, `key-rules`, `permit`, `permit-rules`, `present`, `step`, `got`, `refused`, `cancel`, `receive`, `mandate`, `mandate-rules`, `mandate-replay`, `approval`, `claim`). */
export const checkerModule = (part = '') => {
  if (!Object.hasOwn(BESIDE, part)) throw new RangeError(`the kit reads no module ${part} of the checker`);
  // An installed checker is the one that is read, and each fault of it is told: a module that it lacks inside is its
  // own fault, and the folder beside never stands in for it. With no installed checker, the folder beside is read.
  const name = `${CHECKER}${part === '' ? '' : `/${part}`}`;
  if (checkerInstalled()) return import(name);
  const beside = new URL(`../../obt-checker/${BESIDE[part]}`, import.meta.url);
  if (fs.statSync(fileURLToPath(beside), { throwIfNoEntry: false })?.isFile() === true) return import(beside.href);
  // Neither: the package name is still asked (an install with no node_modules folder, such as Yarn's Plug'n'Play,
  // finds it), and a checker found nowhere is told as one that is not installed, never by a path beside the kit.
  return import(name).catch((err) => {
    if (err?.code === 'ERR_MODULE_NOT_FOUND' && String(err.message).includes(CHECKER)) {
      throw new Error(`the reference checker is not installed: install ${CHECKER} with the kit (npm install ${CHECKER})`, { cause: err });
    }
    throw err;
  });
};
/**
 * The payload of the KB-JWT that a caller signs for a call (Part 4 OBT-PRS-4.1-03: `iat`, `aud`, `nonce`, `sd_hash`, and
 * `obt` with `call`, the digest of the call), by the reference checker's own `kbClaimsFor`: the kit writes no second
 * digest of a call.
 */
export const callProofOf = async (call, o, subtle) => (await checkerModule('present')).kbClaimsFor(call, o, subtle);
export const checkerOf = async () => {
  const [checker, rules] = await Promise.all([checkerModule(''), checkerModule('key-rules')]);
  return { checkKey: checker.checkKey, checkKeyClaims: rules.checkKeyClaims };
};
