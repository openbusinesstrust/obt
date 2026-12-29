# @openbusinesstrust/test-kit

Makes a **test world** on your own machine: a folder with a made-up business, its Business Key and its AI agent. Use it
to test a checker, a receiver or an agent for Open Business Trust (OBT).

```sh
npx @openbusinesstrust/test-kit make ./my-test-world
npx @openbusinesstrust/test-kit check ./my-test-world
```

Does `npx` say that it cannot find the package? Then its first version is not out yet: use the clone commands below.

You hold the business's holder key, so you can show its Business Key as a real business does. The world also has a
made-up authority and issuer, and a shop for the other side of a test deal.

The kit is not an issuer, and it makes no compliance receipt. It uses no network.

Nothing in a world is real. Its authority is on no issuer list, so no checker trusts a world by itself. A checker
trusts it only when you give it the world's own options. A real receiver never takes a test world: it gives its
checker the OBT issuer list, and the test authority is not on it.

The kit is plain ES modules and needs Node 20.19 or newer. After a clone, run it with no install:

```sh
node packages/obt-test-kit/make.mjs ./my-test-world          # makes the world (the folder is not there yet, or is empty)
node packages/obt-test-kit/check.mjs ./my-test-world         # the reference checker on its key: valid, every step ran; then a test deal, a cancel note and a test mandate export
node packages/obt-test-kit/check.mjs ./my-test-world --hide name,vat_id   # the holder keeps two members back
```

The `npx` commands above work with the package installed or not. Type the package's whole name after `npx`: a name
without `@openbusinesstrust/` is another package, and `npx` fetches that one from the registry.

`make` prints the command that checks the world. When `npx` started the kit, that command is `npx` with the package's
name and this kit's version. In every other case, it is `node` with the kit's own file.

## What a world holds

| File | What it is |
| --- | --- |
| `.gitignore` | Written first, holds `*` |
| `TEST-authority.der`, `TEST-seal.der`, `TEST-crl.der` | Test authority, test issuer's seal under it, authority's CRL |
| `TEST-business-key.sd-jwt` | The made-up business's Business Key, with every disclosure |
| `TEST-world.json` | What the world is, when made, when it ends |
| `TEST-agent-permit.sd-jwt` | The test agent's Agent Permit, signed with the business's holder key |
| `TEST-shop-business-key.sd-jwt` | The test shop's Business Key |
| `TEST-authority-key.private.json`, `TEST-seal-key.private.json`, `TEST-holder-key.private.json`, `TEST-agent-key.private.json`, `TEST-shop-holder-key.private.json` | The world's five private keys |

The `*` in `.gitignore` means git takes nothing of the folder. The test shop is a second made-up business under the
same test issuer, the other side of a test deal.

What the private keys sign:

- The test seal signs a fresh status list for each check. A status list lives two hours at most.
- The holder key signs what you show.
- The agent key signs what the agent shows.
- The shop's holder key signs the shop's steps and notes.

The keys are worth nothing outside the folder. **Never commit them.**

## How you can tell a world is a test

- The authority and the seal have `TEST` and `(not real)` in their names.
- Every address is under the reserved name `.example` (`https://issuer.example`, `https://ca.example`). The one
  exception is the identifiers of the key's type and of its evidence types. As in every Business Key, they are the
  standard's own (`https://openbusinesstrust.eu/...`).

  A test mandate (below) also names two identifiers of other standards, as every mandate does. These are the ODRL
  context (`www.w3.org`) and the EU's currency list (`publications.europa.eu`). They are names, and the kit fetches
  nothing from them.
- Every number is a stand-in: the issuer is `VATPT-000000000`, the business `PT000000000`, the shop `PT000000001`.
- The seal's certificate policy is in the example arc (`2.999.1`).
- The certificates and the key live 30 days, so a world ends by itself. Make a new one.

## In your own code

```js
import { makeWorld, loadWorld } from '@openbusinesstrust/test-kit';
import { checkKey } from '@openbusinesstrust/checker';
import { checkKeyClaims } from '@openbusinesstrust/checker/key-rules';

const world = await loadWorld('./my-test-world');           // or: await makeWorld('./my-test-world')
// The holder shows the key to your receiver, with a fresh KB-JWT for its audience and the nonce that it gave.
const shown = await world.presentKey({ audience: 'https://shop.example', nonce, hide: ['name'] });
// Your receiver checks it. The world's options hold its test authority as the one trust anchor.
const result = await checkKey(shown, { ...world.checkOptions(), checkClaims: checkKeyClaims, audience: 'https://shop.example', nonce, requireHolderBinding: true });
```

- `makeWorld(folder, { now, random })`: `random` gives the salts, the serial numbers, the `rev_id`s and the ids. The key
  pairs and the signatures come from WebCrypto, so the same `random` never makes the same world twice. To use one
  world again, keep its folder and `loadWorld` it.
- `world.checkOptions({ now })` gives the trust anchor, the issuer and its seal policy, the CRL and the type metadata.
  It also gives a status list that the test seal signs for `now` (ten minutes of life, a `ttl` of 60 seconds).
- `world.statusList({ now, cancelled: true })` gives a list on which the key reads invalid, to try a cancelled key.
  With `shopCancelled: true`, the test shop's key reads invalid.
- `world.presentKey({ audience, nonce, hide, now })`: `hide` names the members to keep back, from `name`, `tax_id` and
  `vat_id`. A member and its entry of `checked` go together.

## The test agent, and a call

A world has one agent with an Agent Permit. It may `request`, `offer`, `order`, `accept`, `decline` and `confirm` for
the test business, until the end of the day before the world ends.

```js
import { checkPermit } from '@openbusinesstrust/checker/permit';
import { checkPermitClaims } from '@openbusinesstrust/checker/permit-rules';
import { checkCall, makeNonceStore } from '@openbusinesstrust/checker/present';

// The permit, shown by the agent. Your receiver gives its own check of the Business Key as `key`.
const key = await checkKey(world.key, { ...world.checkOptions(), checkClaims: checkKeyClaims });
const permit = await checkPermit(await world.presentPermit({ audience, nonce }), { ...world.permitOptions(), key, checkClaims: checkPermitClaims, act: 'order', audience, nonce, requireHolderBinding: true });

// A whole call over HTTP, with a fresh proof for your receiver's nonce. `withPermit: true`: the agent calls.
const call = await world.httpCall({ target: '/orders', audience: 'https://shop.example', nonce, content, withPermit: true, hide: ['name'] });
```

- `world.permitOptions({ now })` gives the permit's type metadata, and a status list of the permits that the
  business's holder key signs for `now`.
- `world.permitStatusList({ now, cancelled: true })` gives a list on which the permit reads invalid.
- `world.httpCall(...)` gives `{ binding: 'http', method, target, fields, content }`. That is what the checker's
  `checkCall` and `receiveCall` take. Its `hide` keeps members of the key back, to try a receiver's ask (Part 4 clause
  4.4).
- `world.keyDigest` and `world.permitDigest` are the names of the key and of the permit.

## A test deal, and a test cancel note

A world has a second business, the test shop (`world.shop`), with its own Business Key under the same test issuer.
With it you get real deal steps (OBT Part 11) in the right order, and the other side's notes.

```js
import { checkStep } from '@openbusinesstrust/checker/step';
import { checkGot } from '@openbusinesstrust/checker/got';

// One small deal with made-up terms: the business asks, the shop quotes, the business accepts.
const deal = await world.deal();                              // { deal, request, quote, accept, texts }

// Your receiver (here: the shop's side) checks the accept as it arrives.
// `signer`: what it holds of the key that it checked. `receivedAt`: its clock, in SECONDS.
const ends = Math.floor(world.ends.getTime() / 1000);
const business = { keyDigest: world.keyDigest, publicKey: world.holderJwk, exp: ends };
const shop = { keyDigest: world.shop.keyDigest, publicKey: world.shop.holderJwk, exp: ends };
// `record`: what the receiver's OWN record says of the deal (Part 11 OBT-TRM-9-07). For this deal: the shop is the
// seller, the deal is new, no decline ended it, the answered step is open, and its signer was valid.
const record = { seller: world.shop.keyDigest, dealHeld: false, dealDeclined: false, answeredOpen: true, answeredSignerValid: true };
const receivedAt = Math.floor(Date.now() / 1000);
const step = await checkStep(deal.accept.compact, { receivedAt, signer: business, own: [world.shop.keyDigest], answered: deal.quote.compact, record });

// The shop's got note for the accept, and the business's check of that note.
const got = await world.gotNote(deal.accept);
const noted = await checkGot(got, { step: deal.accept.compact, signer: shop });

// A call over HTTP that carries a step, for a receiver that uses `receiveCall`: from the business, and from the shop.
const toShop = await world.httpCall({ target: '/obt/door', audience, nonce, steps: [deal.accept.compact] });
const toBusiness = await world.shop.httpCall({ target: '/obt/door', audience, nonce, steps: [deal.quote.compact] });
```

- `world.deal({ now, version, amount, currency, withAgent })`: each step is `{ compact, digest, payload, members }`.
  - `payload` is the payload as signed, with `iat` at its top level and the step's own members in `obt` (OBT Part 0,
    the naming rule).
  - `members` is the same as one object (`members.kind`, `members.amount`), as a check reads it. The checker's
    `checkMandateStep` and `matchInvoice` take a step this way too: give them `members`, never `payload`.
  - The request is signed two minutes before `now`, the quote one minute before `now`, and the accept at `now`.
  - The quote is open for 7 days, and not past the end of the world: a step ends before its key.
  - A deal is made in the life of the world. No step is dated before the world's start, and after the world's end
    `deal` says to make a new world.
  - `version: 1` makes version 1 steps.
  - `texts` holds the two terms documents as texts. A step check takes their bytes
    (`terms: new TextEncoder().encode(deal.texts.quote)`).
- With `withAgent: true`, the test agent signs the business's steps, and each names the test permit. Your receiver
  then holds the PERMIT as the signer (`signer: permit.signer`, from its `checkPermit`). A call that carries such a
  step is the agent's (`withPermit: true`).
- A call carries the steps of the one that calls. `world.httpCall` is from the business (or its agent), and
  `world.shop.httpCall` is from the shop. The shop has no agent.
- `world.signStep(members, { by, version, asGiven })` signs a step of your own. Give its members as one object. The
  kit puts `iat` (and `status`) at the top level and the others in `obt`.
  - Any other name of the top level (`exp`, `nbf`, `iss`, ...) also goes to the top level, where the rule puts it.
    The checker's two lists hold these names: the registered JWT names, and the claims of an attestation such as
    `adm_exp`. A step holds none of them, so a receiver refuses that step.
  - `by` is `business` (default), `shop` or `agent`.
  - The kit checks no member, so you can also make a step that your receiver must refuse.
  - `asGiven: true` signs the object as it is, with nothing added, for a step that is not in its two levels. The
    agent's step then names no permit unless you write it. The step's `members` is then only a view of what was
    signed.
- `world.gotNote(step, { by, at })` and `world.refusalNote(step, code, { by, at })` give the note of the step's
  receiver (Part 11 clauses 7.1 and 7.2). `code` is a code of the step check, or `not_taken`. A checker refuses a note
  with any other code. The test agent's permit has no act `got`, so a checker refuses a note by the agent.
- `world.shop.presentKey(...)` gives the shop's key as its holder shows it. `world.shop.statusList({ cancelled: true })`
  gives a list on which that key reads invalid. `world.checkOptions()` checks the shop's key too.

A name of OBT's own never stands at the top level of a JWT (OBT Part 0, the naming rule). Where each kind puts its
names:

- A note has every member in the one claim `obt` (`{ "obt": { "got": ..., "at": ..., "from": ..., "to": ... } }`).
- A step has `iat` at the top level and its own members in `obt`.
- A cancel note has `iat` at the top level, and `from` and `permit` in `obt`.
- The test permit has at the top level its registered names and the claims of an attestation that OBT uses
  (`adm_nbf`, `adm_exp`, `subAttrs`). Its own members (`rev_id`, `agent`, `acts`, `ts12`, `approval`) are in `obt`.

A permit check answers its claims as one object (`claims.acts`).

A **cancel note** (OBT Part 2 clause 9.1; version 1, draft) is the business's signed word that the test permit is
cancelled. From the time a receiver took it, the receiver refuses the permit, whatever status list it holds.

```js
import { checkCancelNote, makeCancelStore } from '@openbusinesstrust/checker/cancel';

const cancel = await world.cancelNote();                      // { compact, digest }
const note = await checkCancelNote(cancel.compact, { signer: { keyDigest: world.keyDigest, publicKey: world.holderJwk }, now: new Date() });
const store = makeCancelStore();
store.take(note);                                             // your receiver remembers it
// `key`: your receiver's own check of the Business Key (see "The test agent, and a call").
const permit = await checkPermit(world.permit, { ...world.permitOptions(), key, checkClaims: checkPermitClaims, act: 'order', cancelledAt: store.cancelledAt });
// permit: its status step says `permit_cancelled`
const gotCancel = await world.gotNote(cancel);                // the got note of the one that took it (the shop)
```

- `world.cancelNote({ now, by })`: `by` is `business` (default). With `agent` or `shop`, the note is signed by a key
  that may not sign one, so a checker refuses it.

## A test mandate export

`world.mandateExport()` gives you a mandate export, ready to read, to try a tool that reads exports.

A **mandate** says what a business's own software may sign alone, and what its owner must approve first (OBT Part 2
clause 11). A mandate export is what the business gives to a party that it chose (its auditor, its insurer, a court).
With it, this party can run the check again: a replay (clause 11.3).

```js
import fs from 'node:fs';
import path from 'node:path';
import { replayMandate } from '@openbusinesstrust/checker/mandate-replay';
import * as rules from '@openbusinesstrust/checker/mandate-rules';

const made = await world.mandateExport();   // { export, signerOf, shopSigner, mandate, approver, steps, texts, answers }
const replay = await replayMandate(made.export, { rules, signerOf: made.signerOf });
// replay.verdict is 'ok'. replay.steps: the request 'ok', the small accept 'ok', the large accept 'approved'.
// Each step has `rests`: 'got_note' for the two steps of the first deal, 'own_word' for the large accept.
// replay.firstApprovers[0] is made.approver.uid: the owner's key, which a reader holds against the person.

// One file, for a tool of your own. In the world's folder git takes nothing, and the name says that it is a test.
fs.writeFileSync(path.join(world.folder, 'TEST-mandate-export.json'), JSON.stringify(made.export, null, 1));

const bad = await world.mandateExport({ unapproved: true });  // the same, and the owner did not approve the large accept
// replayMandate(bad.export, ...) says 'breach'
```

Everything in the export is made up. **An export has no member that says "test"**, because its form is closed (OBT
Part 2 Annex A.4). What marks it is the owner's address under `.example`, the test keys, and the name that you give its
file. Keep it in the world's folder.

What the export holds:

| Part | What it is |
| --- | --- |
| One mandate version | What the software signs alone, and what needs the owner |
| The test owner | A passkey, made inside the call and thrown away |
| Two test deals with the test shop | €120.00 (`yes`), then €900.00 (`ask`, approved) |
| The decision record | A hash chain |
| The other side's notes | The shop's got notes |

In the mandate version, the test business's software signs a request, a decline and a confirm with no question. It
signs an accept alone up to €500.00, within €1,000.00 in a calendar month. Any other accept in euros needs the owner's
consent. For every other step, the answer is no (`TEST_MANDATE`).

The test owner's public key is in the mandate. Its two approvals (of the mandate, and of the large accept) are in the
export. No file holds its private key, so each export has an owner and a mandate of its own.

The first of the two test deals is a request, a quote of €120.00 and an accept (the check answers `yes`). Then come a
quote of €900.00 and an accept. That accept is over the limit for one accept, and with the first it takes the month
over its total. The check answers `ask` and names both reasons (`because`: `month`, `price`), and the owner approves
it.

The decision record starts with the entry that puts the mandate in force. Then, for each step that the business
signed, it holds the check, the owner's approval when the check asked for it, and the signature.

The other side's notes are the shop's got notes for the request and for the small accept. The large accept has none,
so a replay says that it rests on the business's own word.

- The kit writes no check of its own. Each check's answer in the record is the answer of the reference checker's fixed
  check (`checkMandateStep` of `@openbusinesstrust/checker/mandate`), as real software logs it.
- `made.signerOf` is the reader's hook of the replay: what a reader holds of the shop after its own check of the
  shop's Business Key. Without it, the verdict and the codes are the same, and each note is named as not checked
  (`no_signer`). The two steps then rest on the business's own word.
- A function is lost when you write a file. `made.shopSigner` is the same key as data
  (`{ keyDigest, publicKey, nbf, exp }`), to keep beside the export.
- A replay says whether each step fits the mandate. It does not check a step's signature, and it does not say who
  holds the owner's passkey. A step is checked by `checkStep`, a key by `checkKey`.
- `made.texts` holds the three terms documents as texts, and `made.steps` the five steps, each
  `{ compact, digest, payload, members }`.
- `world.mandateExport({ now })`: `now` is in the life of the world, as for a deal. The steps and the entries are dated
  in the ten minutes before `now`, none after it and none before the world's start. The call writes no file.
- Change the export by hand to see other answers of the replay:
  - Change one character of a line of `record` other than the last → `bad_record`. The last line is named by no later
    one (Part 2 OBT-PMT-11.3-05).
  - Take the first entry out of `approvals` → `version_not_approved`.
  - Take the large quote out of `kept` → `not_checked` for the large accept.
- This export never holds a refusal note, a step that was checked and not sent, or an entry that is left out. It also
  never holds a second mandate version or a halt, or a time stamp. For each of them, see the replay's own test data
  in the checker (`fixtures/mandate-replay-vectors.json`).

## Loading a world

A world that an earlier kit made does not load, and `loadWorld` says so. Its Business Key is in the form of before
the naming rule (OBT Part 0 clause 9.1). Make a new world.

A world with neither file of the test shop loads. `world.shop` is null, the world's own key and its agent work, and a
function that needs the shop says so.
