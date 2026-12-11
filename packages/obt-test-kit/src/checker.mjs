// The reference checker, for the kit's own check of a world: by its package name when the kit is installed, else from
// the folder beside this package (a clone of the repository, with no install).
const BESIDE = { '': 'src/index.mjs', 'key-rules': 'rules/key-rules.mjs', permit: 'src/permit.mjs', 'permit-rules': 'rules/permit-rules.mjs', present: 'src/present.mjs',
  step: 'src/step.mjs', got: 'src/got.mjs', refused: 'src/refused.mjs', cancel: 'src/cancel.mjs', receive: 'src/receive.mjs',
  mandate: 'src/mandate.mjs', 'mandate-rules': 'rules/mandate-rules.mjs', 'mandate-replay': 'src/mandateReplay.mjs', approval: 'src/approval.mjs' };
/** A module of the reference checker (``, `key-rules`, `permit`, `permit-rules`, `present`, `step`, `got`, `refused`, `cancel`, `receive`, `mandate`, `mandate-rules`, `mandate-replay`, `approval`). */
export const checkerModule = (part = '') => {
  if (!Object.hasOwn(BESIDE, part)) throw new RangeError(`the kit reads no module ${part} of the checker`);
  return pick(`@openbusinesstrust/checker${part === '' ? '' : `/${part}`}`, `../../obt-checker/${BESIDE[part]}`);
};
const pick = async (name, beside) => {
  try { return await import(name); } catch (err) {
    if (err?.code !== 'ERR_MODULE_NOT_FOUND') throw err;
    return import(new URL(beside, import.meta.url).href);
  }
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
