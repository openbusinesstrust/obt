#!/usr/bin/env node
// Checks the Business Key of a TEST world with the reference checker:   node packages/obt-test-kit/check.mjs <folder>
// With the kit's npm package:                                           npx @openbusinesstrust/test-kit check <folder>   (cli.mjs)
// The holder shows the key with a fresh KB-JWT for this check's own audience and nonce, and the checker is given the
// world's own options (its test authority as the one trust anchor). `--hide name,tax_id,vat_id`: members to keep back.
// Then, for a world with a test shop: the shop's key, a test deal of three steps, a cancel note for the test permit,
// and a test mandate export, read by the reference replay.
import { loadWorld } from './src/index.mjs';
import { checkerOf, checkerModule } from './src/checker.mjs';
import { startedHere } from './src/started.mjs';

/** What `check` takes, for a usage line. */
export const CHECK_TAKES = '<the folder of a test world> [--hide name,tax_id,vat_id]';

export const CHECK_AUDIENCE = 'https://checker.example';

/**
 * The test shop's key, a test deal and a cancel note, each by the reference checker: the lines to print, and whether
 * each one passed. Each step is checked as its receiver checks it.
 */
async function dealLines(world, { checkKey, checkKeyClaims }) {
  const [{ checkStep }, { checkGot }, { checkCancelNote }, { checkPermit }, { checkPermitClaims }] = await Promise.all(['step', 'got', 'cancel', 'permit', 'permit-rules'].map((m) => checkerModule(m)));
  const now = new Date(); const t = Math.floor(now.getTime() / 1000); const ends = Math.floor(world.ends.getTime() / 1000);
  const options = { ...world.checkOptions({ now }), checkClaims: checkKeyClaims };
  const [business, shop] = [await checkKey(world.key, options), await checkKey(world.shop.key, options)];
  // What a receiver holds of a key that it checked: its name, its public key, and its last second.
  const B = { keyDigest: world.keyDigest, publicKey: world.holderJwk, exp: ends }; const S = { keyDigest: world.shop.keyDigest, publicKey: world.shop.holderJwk, exp: ends };
  const deal = await world.deal({ now });
  // What the receiver's own record says for each step (Part 11 OBT-TRM-9-07): a new deal, not declined, the answered step open and its signer valid.
  const record = { seller: world.shop.keyDigest, dealHeld: false, dealDeclined: false, answeredOpen: true, answeredSignerValid: true };
  const steps = [
    ['request', await checkStep(deal.request.compact, { receivedAt: t, signer: B, own: [world.shop.keyDigest], record })],
    ['quote', await checkStep(deal.quote.compact, { receivedAt: t, signer: S, own: [world.keyDigest], answered: deal.request.compact, record })],
    ['accept', await checkStep(deal.accept.compact, { receivedAt: t, signer: B, own: [world.shop.keyDigest], answered: deal.quote.compact, record })],
  ];
  const got = await checkGot(await world.gotNote(deal.accept, { at: now }), { step: deal.accept.compact, signer: S });
  const cancel = await world.cancelNote({ now });
  const note = await checkCancelNote(cancel.compact, { signer: { keyDigest: world.keyDigest, publicKey: world.holderJwk }, now });
  // From the time a receiver took the note, it refuses the permit, whatever status list it holds.
  const after = await checkPermit(world.permit, { ...world.permitOptions({ now }), key: business, checkClaims: checkPermitClaims, act: 'order', cancelledAt: () => t });
  const status = after.steps.find((s) => s.id === 'status');
  // A test mandate export, read by the reference replay with the shop's key; and the same with the large accept not approved.
  const [{ replayMandate }, mandateRules] = await Promise.all([checkerModule('mandate-replay'), checkerModule('mandate-rules')]);
  const made = await world.mandateExport({ now });
  const replay = await replayMandate(made.export, { rules: mandateRules, signerOf: made.signerOf });
  const unapproved = await world.mandateExport({ now, unapproved: true });
  const breach = await replayMandate(unapproved.export, { rules: mandateRules, signerOf: unapproved.signerOf });
  const RESTS = { got_note: 'the shop\'s got note', refusal_note: 'the shop\'s refusal note', own_word: 'the business\'s own word' };
  const replayed = replay.steps.map((s) => `${s.code} (${RESTS[s.rests.on]})`).join(', ');
  return {
    lines: [
      `the test shop's key: ${shop.verdict}`,
      `a test deal, each step as its receiver checks it: ${steps.map(([kind, r]) => `${kind} ${r.code}`).join(', ')}`,
      `the shop's got note for the accept: ${got.code}`,
      `a cancel note for the test permit: ${note.code}; the permit after a receiver took it: ${status?.code ?? 'not checked'}`,
      `a test mandate export, replayed: ${replay.verdict}; its steps: ${replayed}`,
      `the same export with the large accept not approved: ${breach.verdict}`,
    ],
    ok: shop.verdict === 'valid' && steps.every(([, r]) => r.ok === true) && got.ok === true && note.ok === true && status?.code === 'permit_cancelled'
      && replay.verdict === 'ok' && replayed === 'ok (the shop\'s got note), ok (the shop\'s got note), approved (the business\'s own word)' && breach.verdict === 'breach',
  };
}

/** Checks a world, and gives the lines to print and whether every answer is the valid one. `name`: how the one who started the kit names this command. */
export async function main(args, { name = 'check.mjs' } = {}) {
  const hideAt = args.indexOf('--hide');
  const hide = hideAt < 0 ? [] : String(args[hideAt + 1] ?? '').split(',');
  const rest = hideAt < 0 ? args : [...args.slice(0, hideAt), ...args.slice(hideAt + 2)];
  if (rest.length !== 1 || rest[0].startsWith('-')) throw new RangeError(`usage: ${name} ${CHECK_TAKES}`);
  const world = await loadWorld(rest[0]);
  const { checkKey, checkKeyClaims } = await checkerOf();
  const nonce = Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(16))).toString('base64url');
  const shown = await world.presentKey({ audience: CHECK_AUDIENCE, nonce, hide });
  const result = await checkKey(shown, { ...world.checkOptions(), checkClaims: checkKeyClaims, audience: CHECK_AUDIENCE, nonce, requireHolderBinding: true });
  const lines = [`verdict: ${result.verdict}${result.complete ? ' (every step ran)' : ' (not every step ran)'}`, `status:  ${result.status}`];
  for (const step of result.steps) lines.push(`  ${step.ok === true ? 'ok      ' : step.ok === false ? 'FAILED  ' : 'not made'} ${step.id.padEnd(13)} ${step.detail}`);
  const business = result.claims?.business ?? {};
  lines.push(`the key shows: ${Object.keys(business).filter((k) => k !== '_sd').sort().map((k) => `${k} = ${business[k]}`).join('; ')}`);
  // A world that an earlier kit made has no test shop: its key is checked as before, and no deal is tried.
  if (world.shop === null) return { lines: [...lines, 'this world has no test shop (an earlier kit made it): make a new world to try a test deal'], valid: result.verdict === 'valid' && result.complete === true };
  // A world lives 30 days: after its end (or before its start, by this machine's clock) no test deal is made.
  const clock = Date.now();
  if (clock >= world.ends.getTime()) return { lines: [...lines, `this world ended on ${world.ends.toISOString().slice(0, 10)}: make a new one`], valid: false };
  if (clock < world.made.getTime()) return { lines: [...lines, `this world starts on ${world.made.toISOString().slice(0, 10)}: this machine's clock is before it`], valid: false };
  const more = await dealLines(world, { checkKey, checkKeyClaims });
  return { lines: [...lines, ...more.lines], valid: result.verdict === 'valid' && result.complete === true && more.ok };
}

if (startedHere(import.meta.url)) {
  main(process.argv.slice(2)).then(({ lines, valid }) => { process.stdout.write(`${lines.join('\n')}\n`); if (!valid) process.exitCode = 2; }, (err) => { process.stderr.write(`${err.message}\n`); process.exitCode = 1; });
}
