# OBT Part 4: Present (outline)

**Version:** outline, 28 November 2026 · **Status:** informative, not normative · **Editor:** LJ (Tytle)

## 1 What it is

One compact proof inside one machine call. It says: this call comes from the agent named in the mandate, for the
business named in its key, for this receiver, now; and nobody changed the call on the way. It adds no new
cryptography: it puts the SD-JWT key binding and an HTTP message signature together, and says where they go in each
protocol.

```
POST /vat/v1/decide                       one call
  Content-Digest: sha-256=:...:           the body's hash
  OBT-Present: { key, mandate + KB-JWT }   the Business Key and the Agent Mandate, key-bound to this receiver
  Signature: ...                           the agent's signature over method, address, body hash and OBT-Present
```

## 2 Why it is useful

- **A call cannot be replayed or moved.** The key binding names the receiver and its nonce; the signature covers the
  method, the address and the body. A copied call fails at another receiver or a second time.
- **The receiver knows who pays, without an account.** The business behind the agent is proven in the call, so a paid
  API can bill that business and a seller can invoice it, with no sign-up first.
- **One proof for every protocol.** HTTP, MCP, A2A, UCP, x402 and MPP carry the same object, in a header or in the
  protocol's own field. A checker writes one check.
- **The agent's keys agree.** The mandate's key, the HTTP signature key and the OAuth DPoP key (when OAuth is used)
  are one key; the checker compares their thumbprints. A token stolen without the key is useless.

## 3 Where it is used

| Context | Where the proof goes | What the receiver does with it |
| --- | --- | --- |
| HTTP API call | The `OBT-Present`, `Signature-Input`, `Signature` and `Content-Digest` headers | Checks it, then bills the business behind the agent |
| MCP over HTTP | The same headers on the request | As HTTP |
| MCP without headers (stdio) | The call's `_meta`, under `eu.openbusinesstrust/present` | As HTTP, with the signature over the call's canonical form |
| A2A | The task request's metadata | Accepts the order as binding the business |
| UCP agent checkout | The checkout request | Decides the VAT of the sale with the buyer's checked facts (reverse charge), then invoices |
| x402 or MPP payment | Beside the payment payload | Knows which business pays, for its invoice |

## 4 How a checker reads it

1. The mandate: its seal, its status, now inside its dates (Part 2).
2. The key binding: signed with the mandate's `cnf` key; `aud` is this receiver; the nonce matches; it is fresh.
3. The HTTP signature: made with the same key, over the method, the address, the body hash and the `OBT-Present`
   header.
4. The Business Key: valid, and its digest is the mandate's `sub_id` (Part 1).
5. The act and the amount: the act is in the mandate's `acts`, and the amount is inside its `limits`.

## 5 Built on

| Standard | What it gives |
| --- | --- |
| RFC 9421 (HTTP Message Signatures) and RFC 9530 (Content-Digest) | The signature over the call |
| RFC 9901 key binding (KB-JWT) | The proof that the agent holds the mandate's key, for this receiver |
| OpenID4VP 1.0 | The rules for nonce and audience, reused outside a wallet flow |
| RFC 9449 (DPoP) | The same key when the call also carries an OAuth token |
| The OpenID agent work (documentation plan item D1) | Where Present becomes a profile others adopt |

## 6 What the normative text settles

- The exact signature base for each binding (which components; how MCP over stdio signs a call that has no HTTP
  request).
- Nonces: issued by the receiver (a challenge, one extra round trip) or a time plus a random value the receiver keeps
  for a short window (no round trip). The shape uses the second.
- Size: a key and a mandate in a header can be large; the limit, and a by-reference form for large ones.
- Version 0.5: an optional `power` member, a qualified "power to represent" credential (person P may act for company
  Y, checked against the company register).

## 7 Edge cases

| Case | Answer |
| --- | --- |
| A proxy changes a header the signature covers | The check fails; the binding names which headers a proxy may not touch |
| The receiver's clock is off | The key binding's `iat` window (300 seconds) and the signature's `created` share one tolerance |
| The agent calls many receivers at once | One key binding per receiver (each names its `aud`); the mandate is the same |
| A call with no mandate, only a Business Key | Proves the business's facts, not that an agent acts for it: the receiver may serve it as an unnamed caller |
