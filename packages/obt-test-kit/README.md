# OBT test kit: a test world on your own machine

A **test world** is a folder with everything you need to try a checker, a receiver or an agent with a Business Key
whose holder key you hold: a made-up authority, a made-up issuer, a made-up business and its Business Key.

**It is not an issuer, and not a second reference issuer.** It makes what the reference checker takes, for tests.
Nothing in a world is real, and no checker trusts a world by itself: its authority is on no issuer list. A checker
trusts it only when you give it the world's own options. Nothing here reads or writes a network.

Plain ES modules, Node 20 or newer. After a clone, with no install:

```sh
node packages/obt-test-kit/make.mjs ./my-test-world          # makes the world (the folder is not there yet, or is empty)
node packages/obt-test-kit/check.mjs ./my-test-world         # the reference checker on its key: valid, every step ran
node packages/obt-test-kit/check.mjs ./my-test-world --hide name,vat_id   # the holder keeps two members back
```

## What a world holds

| File | |
| --- | --- |
| `.gitignore` | Written first. It holds `*`: git takes nothing of the folder |
| `TEST-authority.der`, `TEST-seal.der`, `TEST-crl.der` | The test authority, the test issuer's seal under it, and the authority's CRL |
| `TEST-business-key.sd-jwt` | The Business Key of the made-up business, with every disclosure |
| `TEST-world.json` | What the world is, when it was made, and when it ends |
| `TEST-agent-permit.sd-jwt` | The Agent Permit of the world's test agent, which the business signed with its holder key |
| `TEST-authority-key.private.json`, `TEST-seal-key.private.json`, `TEST-holder-key.private.json`, `TEST-agent-key.private.json` | Four private keys of the world. The agent key signs what the agent shows. The test seal signs a fresh status list for each check (a status list lives two hours at most). The holder key signs what you show. They are worth nothing outside the folder. **Never commit them** |

## How you can tell that a world is a test

- The authority and the seal have `TEST` and `(not real)` in their names.
- Every address is under the reserved name `.example` (`https://issuer.example`, `https://ca.example`). The one
  exception: the identifiers of the key's type and of its evidence types are the standard's own
  (`https://openbusinesstrust.eu/...`), as in every Business Key.
- Every number is a stand-in: the issuer is `VATPT-000000000`, the business `PT000000000`.
- The seal's certificate policy is in the example arc (`2.999.1`).
- The certificates and the key live 30 days: a world ends by itself. Make a new one.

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

- `world.checkOptions({ now })`: the trust anchor, the issuer and its seal policy, the CRL, the type metadata, and a
  status list that the test seal signs for `now` (ten minutes of life, a `ttl` of 60 seconds).
- `world.statusList({ now, cancelled: true })`: a list on which the key reads invalid, to try a cancelled key.
- `world.presentKey({ audience, nonce, hide, now })`: `hide` names members of `name`, `tax_id`, `vat_id`. A member
  and its entry of `checked` go together.

## The test agent, and a call

A world has one agent with an Agent Permit: it may `request`, `offer`, `order`, `accept`, `decline` and `confirm` for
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

- `world.permitOptions({ now })`: the permit's type metadata, and a status list of the permits that the business's
  holder key signs for `now`. `world.permitStatusList({ now, cancelled: true })`: a list on which the permit reads
  invalid.
- `world.httpCall(...)` gives `{ binding: 'http', method, target, fields, content }`: what `checkCall` and
  `receiveCall` of the checker take. `hide` keeps members of the key back, to try a receiver's ask (Part 4 clause 4.4).
- `world.keyDigest`, `world.permitDigest`: the names of the key and of the permit.

A real receiver never takes a test world: it gives its checker the OBT issuer list, and the test authority is not
on it.
