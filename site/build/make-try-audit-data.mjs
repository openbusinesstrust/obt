/**
 * Writes the landing page's EXAMPLE of an audit for "Try a part" (this site's src/tryAuditData.json):
 * two mandate exports (OBT Part 2 clause 11.3) of a TEST business of the OBT test kit (packages/obt-test-kit). In the
 * first the owner approved the step that the rules sent to the owner; the second is the same case with no approval.
 * With them: what a reader holds of the test shop after its own check of the shop's Business Key (the key's digest,
 * its public key, its life), so that the page's replay can check the shop's notes; and the amounts of the test
 * mandate, which the page's words name.
 *
 * The kit makes everything: this file writes no mandate, no step, no note and no check. Every key is a TEST key, made
 * fresh in a temp folder that this file removes; the data file holds no private key. Before it writes, it runs the
 * real replay on both exports and stops when an answer is not the one that the page shows.
 *
 * It needs no install: the test kit and the reference checker are plain modules of this tree. Run it from any folder;
 * the output is committed (a new run makes new test keys), and the page is built again after it (build/build.ts):
 *
 *   node site/build/make-try-audit-data.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** This site's folder, and the tree's root: the nearest folder above it that holds the OBT packages. */
const SITE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const treeRootOf = (from) => {
  for (let at = from; ; at = path.dirname(at)) {
    if (fs.existsSync(path.join(at, 'packages/obt-test-kit/package.json'))) return at;
    if (path.dirname(at) === at) throw new Error(`no OBT tree above ${from}: packages/obt-test-kit is not there`);
  }
};
const REPO = treeRootOf(SITE_DIR);
const OUT = path.join(SITE_DIR, 'src/tryAuditData.json');
const { makeWorld, TEST_MANDATE } = await import(path.join(REPO, 'packages/obt-test-kit/src/index.mjs'));
const { replayMandate } = await import(path.join(REPO, 'packages/obt-checker/src/mandateReplay.mjs'));
const rules = await import(path.join(REPO, 'packages/obt-checker/rules/mandate-rules.mjs'));

/**
 * The codes, what each step rests on, and why the rules sent a step to the owner, in the order of the answer: what the
 * page's words say. (Both buys are in one calendar month, whatever the moment of the run: the kit writes the whole
 * record at one moment. The limits that the large buy is over are checked here all the same.)
 */
const shapeOf = (r) => `${r.verdict}: ${r.steps.map((s) => `${s.code}/${s.rests.on}${s.answer === 'ask' ? `(${(s.because ?? []).join('+')})` : ''}`).join(' ')}`;
const WANT = {
  approved: 'ok: ok/got_note ok/got_note approved/own_word(month+price)',
  unapproved: 'breach: ok/got_note ok/got_note breach/own_word(month+price)',
};

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'obt-site-try-audit-'));
try {
  const world = await makeWorld(path.join(root, 'world'));
  const approved = await world.mandateExport();
  const unapproved = await world.mandateExport({ unapproved: true });
  const { keyDigest, publicKey, nbf, exp } = approved.shopSigner;
  if (unapproved.shopSigner.keyDigest !== keyDigest) throw new Error('the two exports name two shops');
  for (const [name, made] of Object.entries({ approved, unapproved })) {
    const got = shapeOf(await replayMandate(made.export, { rules, signerOf: made.signerOf }));
    if (got !== WANT[name]) throw new Error(`the replay of the ${name} export answers "${got}", not "${WANT[name]}"`);
  }
  const data = {
    $comment: 'The landing page\'s EXAMPLE of an audit for "Try a part" (not real), made by this site\'s build/make-try-audit-data.mjs with the OBT test kit and fresh TEST keys: '
      + 'two mandate exports of a test business (`approved`: the owner approved the large buy; `unapproved`: the same case with no approval), '
      + 'what a reader holds of the test shop (`shop`: its key digest, its public key, that key\'s life), and the amounts of the test mandate. '
      + 'It holds no private key. Never use any of it for anything else.',
    amounts: { ...TEST_MANDATE },
    shop: { keyDigest, publicKey: { ...publicKey }, nbf, exp },
    approved: approved.export,
    unapproved: unapproved.export,
  };
  const text = `${JSON.stringify(data, null, 1)}\n`;
  // A private JWK names `d`; no part of an export or of the reader's key does.
  if (/"d"\s*:/.test(text)) throw new Error('the data would hold a private key part');
  fs.writeFileSync(OUT, text);
  console.log(`${text.length} bytes -> ${path.relative(REPO, OUT)}. Build the page again (build/build.ts).`);
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
