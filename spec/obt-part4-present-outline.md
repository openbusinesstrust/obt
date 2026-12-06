# OBT Part 4: Present (working minimum)

**Version:** working minimum, 5 December 2026 · **Status:** working minimum; its requirements (`OBT-PRS-*`) are normative for version 0 · **Editor:** LJ (Tytle)

**Future:** a working minimum, to be completed with discussion groups.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## 1 What it is

One compact proof inside one machine call. It says: this call comes from the business named in its Business Key
(signed by its software with the key's holder key), or from the agent its Agent Permit names; for this receiver, now;
and nobody changed the call on the way. A business's private mandate is never in it (Part 2); a deal step it carries is
signed on its own and outlives the call (Part 11). It adds no new cryptography: it is the key binding JWT (KB-JWT) of
RFC 9901, which already names the receiver and the receiver's nonce, with one more claim, the digest of the call. So one
signature proves who calls, for whom, now and what.

```
POST /vat/v1/decide                        one call
  OBT-Key: <Business Key>~<KB-JWT>          the key, and its key binding: aud = this receiver,
                                            nonce = this receiver's, obt_call = the digest of this call
  OBT-Step: <deal step>                     a deal step, when the call carries one (Part 11)
```

Version 0 has no reference code and no test vectors for Present: its rules are not tested by the open checker (Part
6). Annex A works one call of each binding through the digest, and its file is made by a script that computes it.

## 2 Why it is useful

- **A call cannot be replayed or moved.** The key binding names the receiver (its origin for HTTP, its endpoint for MCP
  and A2A) and its nonce, used once; it signs the call: for HTTP the method, the address and the content, for MCP and
  A2A the request. A copied call fails at another receiver or a second time (clause 9 names the one case of a local
  process).
- **The receiver knows who pays, without an account.** The business behind the agent is proven in the call, so a paid
  API can bill that business and a seller can invoice it, with no sign-up first.
- **One proof for every protocol.** HTTP, MCP and A2A carry the same proof, in a header or in the protocol's own field.
  A checker writes one check.
- **No limit crosses.** The proof says which business speaks, never how much it may spend: a business's price room
  stays in its own software (Part 2).

## 3 Where it is used

| Context | Where the proof goes | What the receiver does with it |
| --- | --- | --- |
| HTTP API call | The `OBT-Key`, `OBT-Permit` and `OBT-Step` header fields (5.1) | Checks it, then bills the business behind the agent |
| MCP call, on any transport | The request's `_meta`, under `eu.openbusinesstrust/present` (5.2) | As HTTP |
| A2A message | The A2A extension `https://openbusinesstrust.eu/a2a/present/v0`, in the message's `metadata` (5.3) | Takes each deal step it carries (Part 11) as binding the business that signed it |
| Agent checkout (level 1) | The checkout call, as HTTP | Decides the VAT of the sale with the buyer's checked facts, then invoices |
| A payment of a session over HTTP (x402) | Not in each payment: Present once, with the session's order (Part 11 clause 12). Each paying call names the deal in `OBT-Deal` (5.1-04), or goes over the channel the order names (Part 11 OBT-TRM-12-13) | Books the payment to the deal (Part 11 Annex I.3) |

## 4 The proof

### 4.1 Its members

| Id | Requirement |
| --- | --- |
| OBT-PRS-4.1-01 | A call that presents shall carry `key`: the caller's Business Key (Part 1), in its compact form. When an outside agent calls (Part 2 clause 8), it shall also carry `permit`: the agent's Agent Permit, and `key` shall be the Business Key the permit's `sub_id` names. |
| OBT-PRS-4.1-02 | A presentation shall hold exactly one KB-JWT: on `permit` when there is one (signed with the permit's `cnf` key, Part 2 OBT-PMT-6.1-01), and on `key` otherwise (signed with its `cnf` key, Part 1 OBT-KEY-8-04). The other shall carry none. |
| OBT-PRS-4.1-03 | The KB-JWT shall hold, beside the claims RFC 9901 [1] requires (`iat`, `aud`, `nonce`, `sd_hash`), the claim `obt_call`: the call digest of 4.2. The KB-JWT is the call's signature (Part 2 OBT-PMT-8.2-02 and 8.3-06): no other signature over the call is needed. |
| OBT-PRS-4.1-04 | `aud` shall be the receiver's id. For HTTP (5.1): the origin of the address the call goes to (RFC 6454 [5]: the scheme, `://`, the host, and `:` and the port when it is not the scheme's default). For MCP over Streamable HTTP: the URL of the endpoint the call is sent to; for A2A: the `url` of the agent interface the call is sent to. Each is written with its scheme and host in lower case, no port when it is the scheme's default, its path as the server names it, and no query and no fragment. For MCP over stdio, which has no address: `stdio:` and the value the server gives under `eu.openbusinesstrust/receiver` in its `initialize` result (5.2-02). |

NOTE: RFC 9901 clause 4.3 lets a KB-JWT carry more claims, and asks that this be avoided unless there is a compelling
reason. Binding the call is that reason: OpenID4VP 1.0 does the same to bind a presentation to a transaction
(`transaction_data_hashes`).

### 4.2 The call digest

| Id | Requirement |
| --- | --- |
| OBT-PRS-4.2-01 | `obt_call` shall be `sha256:` and the base64url (RFC 4648 clause 5), with no padding, of the SHA-256 of the call base: its lines in UTF-8, each ended by one LF (0x0A). Every base64url value of a call base is written with no padding too. |
| OBT-PRS-4.2-02 | HTTP (5.1). The call base shall have these lines: `obt-call-1`; `http`; the method as sent; the request target in origin form, as sent (the path and the query, never the fragment); the base64url, with no padding, of the SHA-256 of the content as sent (after any content coding, the bytes RFC 9530 `Content-Digest` covers; no content: the SHA-256 of zero bytes); the value of the `OBT-Step` field as sent, or an empty line when there is no such field; the value of the `OBT-Deal` field as sent, or an empty line when there is no such field; the line of 4.2-05. |
| OBT-PRS-4.2-03 | MCP (5.2). The call base shall have these lines: `obt-call-1`; `mcp`; the request's `method`; the JCS (RFC 8785 [2]) of its `params`, with the members `key` and `permit` taken out of `_meta`'s member `eu.openbusinesstrust/present`, that member taken out when it is then empty, and `_meta` taken out when it is then empty (no `params`: `{}`); the line of 4.2-05. So the deal steps an MCP call carries are in its digest. |
| OBT-PRS-4.2-04 | A2A (5.3). The call base shall have these lines: `obt-call-1`; `a2a`; `message`; the JCS of the request's `SendMessageRequest` (its `tenant`, `message`, `configuration` and `metadata`, as the call sends them: the JSON-RPC `params`, or the content of the HTTP+JSON binding with `tenant` taken from the request's path when the path names one, as A2A 1.0 routes `/{tenant}/message:send`), with the member `present` taken out of the extension's entry in the Message's `metadata` (5.3-03); the entry stays, even when it is then empty; the line of 4.2-05. |
| OBT-PRS-4.2-05 | The last line of every call base shall be, when the KB-JWT is on `permit`, the base64url, with no padding, of the SHA-256 of the UTF-8 bytes of `key` as sent; and an empty line otherwise. So no member of the call goes unsigned: the KB-JWT's `sd_hash` covers the presentation it ends, and this line covers the other. |

NOTE: JCS writes no white space and escapes a line feed inside a string, so a JCS line holds no LF of its own. The
request of an MCP or A2A call is I-JSON (6-01 (1)), so its JCS is one byte string.

### 4.3 The receiver's nonce

| Id | Requirement |
| --- | --- |
| OBT-PRS-4.3-01 | A receiver that takes Present shall give a nonce: at least 128 bits from a cryptographically secure random source, in base64url. A nonce is good for one presentation, for 300 seconds after it is given. [SEC] |
| OBT-PRS-4.3-02 | It shall give one in its answer to every call and in its refusal of one: HTTP, the `OBT-Nonce` response field; MCP, `eu.openbusinesstrust/nonce` in the `_meta` of its `initialize` result and of every result, and in the `data` of an error; A2A, `nonce` in its extension entry of the Message or Task it returns, and in the error of 5.3-04. |
| OBT-PRS-4.3-03 | A receiver shall refuse a nonce it did not give, one used before, and one given more than 300 seconds before. With the refusal it shall give a fresh nonce (4.3-02). |

NOTE: The first call to a receiver costs one round trip (a refusal with a nonce). Each later call uses the nonce of the
answer before. Calls made at the same time each take their own nonce.

## 5 Bindings

### 5.1 HTTP

| Id | Requirement |
| --- | --- |
| OBT-PRS-5.1-01 | The caller shall send `key` in the request field `OBT-Key`, `permit` in `OBT-Permit`, and the deal steps the call carries (Part 11) in `OBT-Step`: their compact forms, separated by a comma with no space, in the order the caller made them. Each OBT field (`OBT-Key`, `OBT-Permit`, `OBT-Step`, `OBT-Deal`) shall appear at most once in a request, and none shall be empty; a receiver shall refuse a request with a field twice or empty (`bad_form`). |
| OBT-PRS-5.1-02 | A receiver that takes Present shall accept request header fields of 32 768 bytes in all, and each OBT field of 16 384 bytes. |
| OBT-PRS-5.1-03 | A refusal (clause 6) shall be answered with the status 401, the field `WWW-Authenticate` with the challenge `OBT` and its parameter `nonce` (RFC 9110 clause 11.6.1: `WWW-Authenticate: OBT nonce="<nonce>"`; **[open]**: the scheme's registration in the IANA HTTP Authentication Scheme Registry), the field `OBT-Nonce` with the same nonce (4.3-02), and the field `OBT-Problem`, which holds one code of 6-02. |
| OBT-PRS-5.1-04 | A call that pays within a session (Part 11 clause 12), such as an x402 payment, shall name the deal in the field `OBT-Deal`: the `deal` value, as the steps write it, unless it goes over the channel the session's order names in `rail_ref` (Part 11 OBT-TRM-12-13). It need not present: the session's order did (clause 3). The deal goes in this field, never inside the payment protocol's own payload, whose members that protocol defines. |
| OBT-PRS-5.1-05 | A request that carries a `deliver` with `parts` (Part 11 OBT-TRM-8.8-08) in `OBT-Step` shall carry the parts file as its content, with `Content-Type: application/obt-parts+json`, and nothing else as content. A request carries at most one `deliver` with `parts`. The content line of the call base (4.2-02) covers it. A parts file is never sent in a field. |

NOTE: A proxy between the two cannot change the method, the request target, the content or an OBT field without the
check failing, as it should. A receiver behind a proxy knows its own origin and compares `aud` with it.

### 5.2 MCP

| Id | Requirement |
| --- | --- |
| OBT-PRS-5.2-01 | The caller shall put in the request's `params._meta`, under the key `eu.openbusinesstrust/present`, an object with `key`, `permit` when there is one, and `steps` when the call carries deal steps (an array of their compact forms). It does so on any transport, stdio and Streamable HTTP alike; on HTTP, the fields of 5.1 are not used for MCP. |
| OBT-PRS-5.2-02 | A server over stdio that takes Present shall give, under `eu.openbusinesstrust/receiver` in the `_meta` of its `initialize` result, 128 bits it drew from a cryptographically secure random source when it started, in base64url; its receiver id is `stdio:` and that value (4.1-04). A caller shall not present to a stdio server whose value is not of that form. |
| OBT-PRS-5.2-03 | A refusal (clause 6) shall be an error whose `data` holds `eu.openbusinesstrust/nonce` and `eu.openbusinesstrust/problem` (one code of 6-02). |
| OBT-PRS-5.2-04 | A call that carries a `deliver` with `parts` shall put the parts file (Part 11 OBT-TRM-8.8-08), as an object, in the member `parts` of the object of 5.2-01, beside `steps`. A call carries at most one `deliver` with `parts`. The call digest keeps it (4.2-03). |

### 5.3 A2A

| Id | Requirement |
| --- | --- |
| OBT-PRS-5.3-01 | The extension's URI is `https://openbusinesstrust.eu/a2a/present/v0`. An agent that takes Present shall list it in its Agent Card's `capabilities.extensions`; it shall set `required` to `true` when it takes deal steps only from a caller who presents. |
| OBT-PRS-5.3-02 | The caller shall turn the extension on for the request (the `A2A-Extensions` service parameter) and list its URI in the Message's `extensions`. |
| OBT-PRS-5.3-03 | The caller shall put in the Message's `metadata`, under the extension's URI, an object with `present` (an object with `key`, and `permit` when there is one) and `steps` when the message carries deal steps (an array of their compact forms). |
| OBT-PRS-5.3-04 | A refusal (clause 6) shall be an A2A error whose error details (A2A 1.0 clause 9.5: in JSON-RPC, the array `error.data`) hold one object of the type `google.rpc.ErrorInfo` (`@type` `type.googleapis.com/google.rpc.ErrorInfo`), with `domain` `openbusinesstrust.eu`, `reason` the code of 6-02 in capital letters (`BAD_NONCE` for `bad_nonce`), and `metadata` holding `nonce`. |
| OBT-PRS-5.3-05 | A message that carries a `deliver` with `parts` shall put the parts file (Part 11 OBT-TRM-8.8-08), as an object, in the member `parts` of the object of 5.3-03, beside `steps`. A message carries at most one `deliver` with `parts`. The call digest covers it (4.2-04). |

## 6 How a receiver checks a call

| Id | Requirement |
| --- | --- |
| OBT-PRS-6-01 | A receiver shall rely on a call as made by a business only when each of these holds: (1) the presentation has the form of 4.1-01 and 4.1-02, and the request of an MCP or A2A call is I-JSON (RFC 7493: no member name twice in one object, and no whole number whose magnitude is above 2^53 - 1) with each number written as JCS writes it (RFC 8785 clause 3.2.2.3), so that no two texts of one request give one digest; (2) the Business Key is valid (Part 1 clause 8.2), and with a permit, the permit is valid and its `sub_id` is that key's digest (Part 2 clause 8.3); (3) the KB-JWT is signed with the `cnf` key of 4.1-02, its `aud` is the receiver's own id, its `nonce` is one the receiver gave and holds (4.3-03), its `iat` is within 300 seconds of now, and its `sd_hash` is right; (4) its `obt_call` is the digest the receiver makes of the call as it got it (4.2); (5) each deal step the call carries passes Part 11 clause 9. A call asks no act of its own in version 0: the acts a permit grants are read on the deal steps the call carries (Part 11 OBT-TRM-9-04). |
| OBT-PRS-6-02 | A receiver that refuses a call shall name the first check that failed, with one code: `no_presentation` (no `key`), `bad_form` (1), `bad_key` or `bad_permit` (2), `bad_binding` (3: the signature, `iat` or `sd_hash`), `wrong_audience` (3), `bad_nonce` (3), `call_changed` (4), `bad_step` (5). |
| OBT-PRS-6-03 | A nonce is spent when a call that uses it is checked, whether the call passes or not. A receiver shall not take it again. [SEC] |

NOTE: When the call also carries an OAuth token bound to a key (DPoP, RFC 9449), that key should be the one that signs
the KB-JWT; a receiver can compare their thumbprints, so a token stolen without the key is useless.

## 7 Built on

| Standard | What it gives |
| --- | --- |
| RFC 9901 key binding (KB-JWT) | The proof that the caller holds the Business Key's holder key, or the key its Agent Permit names, for this receiver, now, and the signature over the call |
| RFC 8785 (JCS), RFC 7493 (I-JSON) and RFC 9530 (Content-Digest) | The exact bytes of an MCP or A2A call, and of an HTTP call's content |
| OpenID4VP 1.0 | The rules for nonce and audience, and the precedent of a transaction's digest in the KB-JWT |
| A2A 1.0 | The extension, its URI, its place in a message's metadata, and the form of an error's details |
| MCP (2025-11-25) | The `_meta` member and the form of its keys |
| RFC 9110 | The `WWW-Authenticate` challenge of a refusal |
| RFC 9449 (DPoP) | The same key when the call also carries an OAuth token |

## 8 Edge cases

| Case | Answer |
| --- | --- |
| A proxy changes the content, the path or an OBT field | The check fails (`call_changed` or `bad_binding`): the proof covers them |
| Clocks are off | The nonce is the receiver's own, so its clock alone decides the nonce's 300 seconds; `iat` compares the caller's clock with the receiver's, so a caller whose clock is off by more than 300 seconds is refused (`bad_binding`) |
| The agent calls many receivers at once | One KB-JWT per receiver (each names its `aud` and holds that receiver's nonce); the key or the permit is the same |
| Two MCP servers or A2A agents behind one origin | Each has its own receiver id, the endpoint URL (4.1-04); an A2A `tenant` is in the digest (4.2-04) |
| A call with only a Business Key | The main case: the business's own software signed it with the key's holder key, so the business speaks. Whether an agent wrote it is between the business and its software (Part 2) |
| The receiver asks for the caller's price room | Not given: no OBT document holds one (Part 2) |
| A stream of small payments (x402, by the minute or by the call) | Present once, at the session's start, with its order (Part 11 clause 12); each paying call names the deal in `OBT-Deal`, or goes over the order's channel, and is not checked again |
| A key or a permit longer than a field takes | Version 0 has no form by reference: the receiver answers 431 and the caller cannot present there |
| A call that is a reply in a running A2A task | Each message that carries a deal step presents; a message with no step need not |

## 9 Security

| Threat | Control |
| --- | --- |
| A call replayed at the same receiver | The nonce, given by the receiver and spent once (4.3-03, 6-03) |
| A call moved to another receiver | `aud` names the receiver: its origin for HTTP, its endpoint URL for MCP and A2A (4.1-04); an A2A `tenant` is in the digest (4.2-04) |
| A stdio server that claims the id of an https receiver and passes the call on | A stdio receiver id starts with `stdio:` (5.2-02), so it never equals an https id. A stdio server that itself starts another stdio server can still pass a call on to it: a stdio server is as trusted as the program that started it |
| A call changed on the way | `obt_call` covers the request (4.2), the deal steps of every binding, and the credential that carries no KB-JWT (4.2-05) |
| A member written twice, read one way by the caller and another by the receiver | The request is I-JSON, or refused (`bad_form`, 6-01 (1)) |
| A stranger's payment counted to a buyer's session | The seller counts only the payments it ties to the session's payer (Part 11 Annex I.3) |

## 10 What later versions settle

- A form of the proof as an HTTP Message Signature (RFC 9421), for receivers that already check one.
- A key or a permit by reference, for a call whose fields would be too long.
- Several nonces in one answer, for calls made at the same time.
- The gRPC binding of A2A, and the bindings of other protocols (UCP, MPP) by name; where a payment of a session over
  MCP or A2A names its deal.
- The error codes of a refusal in MCP.
- Reference code and test vectors for Present (Part 6).
- An optional `power` member: a qualified "power to represent" credential (person P may act for company Y, checked
  against the company register).

## Annex A (informative): a worked call

`present-v0/example.json` holds one call of each binding, made by `present-v0/make-example.mjs`, which computes each
call base and call digest by clause 4. The signatures are placeholders, and the Business Key and the Agent Permit are
placeholders whose digests are over the stated text. The HTTP call: the business's own software calls a VAT API.

```
POST /vat/v1/decide HTTP/1.1
Host: api.receiver.example
Content-Type: application/json
OBT-Key: <the Business Key, as shown>~<KB-JWT>

{"seller":{"country":"PT"},"buyer":{"country":"DE","is_business":true,"tax_id":"DE123456789"},"lines":[{"category":"consulting","net":"1000.00"}]}
```

Its call base (4.2-02), eight lines, each ended by LF: there is no `OBT-Step` field, no `OBT-Deal` field and no
permit, so the last three lines are empty.

```
obt-call-1
http
POST
/vat/v1/decide
FIYxPj2JYDECe9rH7OTq1Y2OK5_HeN67DF2sLSz9yhk
(empty)
(empty)
(empty)
```

`obt_call` is `sha256:ZQ6ZG7aQ8zABlpEkcJX6GqLG5W1k8XxelVG6b6hoa0w`. The payload of the KB-JWT, with `aud` the origin and
the receiver's nonce:

```
{"iat":1799920800,"aud":"https://api.receiver.example","nonce":"9WFBdpevU80zR1CYdIE-Eg",
 "sd_hash":"QMz4UhZOQ-tVU6PKO9bAJo4JvJzMnv_HAOm5A6RpyhA","obt_call":"sha256:ZQ6ZG7aQ8zABlpEkcJX6GqLG5W1k8XxelVG6b6hoa0w"}
```

The MCP call in the file is a `tools/call` with the same arguments, to the endpoint `https://mcp.receiver.example/mcp`;
its `_meta` holds only the key, so the digest's `params` has no `_meta`. The A2A call is a `SendMessage` from an outside
agent with a permit and a deal step (the request R1 of Part 11 Annex A.2), to the endpoint `https://agents.receiver.example/a2a/v1` with the tenant `sales`:
the KB-JWT is on the permit, so the last line of its call base is the digest of the key as sent (4.2-05), and the
entry keeps `steps`.

## References

- [1] IETF RFC 9901: Selective Disclosure for JSON Web Tokens (SD-JWT).
- [2] IETF RFC 8785: JSON Canonicalization Scheme (JCS).
- [3] IETF RFC 9530: Digest Fields.
- [4] A2A Protocol Specification, version 1.0.
- [5] IETF RFC 6454: The Web Origin Concept.
- [6] Model Context Protocol specification, version 2025-11-25.
- [7] IETF RFC 9449: OAuth 2.0 Demonstrating Proof of Possession (DPoP).
- [8] OpenID for Verifiable Presentations 1.0.
- [9] IETF RFC 7493: The I-JSON Message Format.
- [10] IETF RFC 4648: The Base16, Base32, and Base64 Data Encodings.
- [11] IETF RFC 9110: HTTP Semantics.

## History

| Version | Date | Change |
| --- | --- | --- |
| outline | 3 December 2026 | The agent model of Part 2: a call is signed with the business's key, or shown with an outside agent's Agent Permit; no limit or amount is in a call; A2A carries the proof and the deal steps of Part 11 in an extension and its typed metadata; a stream of small payments shows Present once, at its start. |
| outline | 3 December 2026 | The key binding proves that the caller holds the Business Key's holder key, or the key its Agent Permit names. |
| working minimum | 4 December 2026 | The proof is the KB-JWT of RFC 9901 with one more claim, `obt_call`, the digest of the call: one signature for who calls, for whom, now and what. Normative requirements `OBT-PRS-*`: the members (4.1), the call digest for HTTP, MCP and A2A (4.2), the receiver's nonce (4.3), the three bindings (clause 5), the receiver's check and its refusal codes (clause 6). The rest stays an outline, with what later versions settle (clause 9). |
| working minimum | 4 December 2026 | A call cannot be moved between receivers on one origin or tenant: for MCP over HTTP and for A2A, `aud` is the endpoint URL (4.1-04), and the A2A digest covers the whole `SendMessageRequest`, its `tenant` and `configuration` among them (4.2-04). A stdio receiver id is `stdio:` and 128 random bits, never an https id (5.2-02). The MCP digest keeps the deal steps (4.2-03). A new last line covers the key when the KB-JWT is on the permit (4.2-05). An MCP or A2A request is I-JSON, or refused (6-01). No padding in any base64url value (4.2-01, 4.2-02); an emptied A2A entry stays (4.2-04). A refusal over HTTP carries a `WWW-Authenticate` challenge (5.1-03); over A2A, a `google.rpc.ErrorInfo` detail (5.3-04). Every OBT field once and never empty, `OBT-Deal` too (5.1-01). Modal verbs terminology, and each duty written with "shall". New clause 9 (security). Annex A and `present-v0/example.json`, made by `make-example.mjs`, work one call of each binding through the digest; version 0 has no reference code or vectors for Present (clause 1). |
| working minimum | 5 December 2026 | The parts file of Part 11 clause 8.8 travels with the `deliver` it serves: over HTTP as the request's content (5.1-05), over MCP and A2A in a member `parts` beside `steps` (5.2-04, 5.3-05). Each is inside the call digest already; no call base changes. |
| working minimum | 5 December 2026 | 4.1-04: a receiver id has one written form, and an A2A one is the agent interface's `url`. 4.2-02: the HTTP call base has a line for `OBT-Deal`. 4.2-04: over A2A's HTTP+JSON binding, `tenant` comes from the request's path. 6-01: each number written as JCS writes it; a call asks no act of its own. A call carries at most one `deliver` with `parts`. Annex A follows. |
