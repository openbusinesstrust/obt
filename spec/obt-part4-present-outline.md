# OBT Part 4: Present (working minimum)

**Version:** working minimum, 28 December 2026 · **Status:** public working draft, open for comment; a working minimum, whose requirements (`OBT-PRS-*`) are normative for version 0 · **Editor:** LJ (Tytle)

**Future:** a working minimum, to be completed with discussion groups.

## Modal verbs terminology

In the present document "shall", "shall not", "should", "should not", "may", "need not", "will", "will not", "can"
and "cannot" are to be interpreted as described in clause 3.2 of the ETSI Drafting Rules (Verbal forms for the
expression of provisions). "must" and "must not" are not used except in direct citation.

## 1 What it is

Present is one compact proof inside one machine call. It says that the call comes from the business named in its
Business Key (signed by its software with the key's holder key), or from the agent its Agent Permit names. It also
says that the call is for this receiver, now, and that nobody changed the call on the way. A business's private
mandate is never in it (Part 2). A deal step it carries is signed on its own and outlives the call (Part 11).

Present adds no new cryptography. It is the key binding JWT (KB-JWT) of RFC 9901, which already names the receiver and
the receiver's nonce, plus one more claim: the digest of the call. So one signature proves who calls, for whom, now
and what.

```
POST /vat/v1/decide                        one call
  OBT-Key: <Business Key>~<KB-JWT>          the key, and its key binding: aud = this receiver,
                                            nonce = this receiver's, obt.call = the digest of this call
  OBT-Step: <deal step>                     a deal step, when the call carries one (Part 11)
```

Present has reference code and test vectors (Part 6 clause 6.8). The check of a call is in
`packages/obt-checker/src/present.mjs`: 6-01 (3) and (4), the call base and its digest, the receiver's id and its
nonces. The answer to a call that carries deal steps is in `src/receive.mjs`: clause 6 and the answer of each binding.
Annex A works one call of each binding through the digest. Its file is made by a script that computes it.

Version 1 (draft): The check of a door file (5.4) has draft reference code (`packages/obt-checker/src/door.mjs`) and
vectors (`packages/obt-checker/fixtures/door-vectors.json`, Part 6 clause 6.8). The door's part of the answer to a call
with steps (`src/receive.mjs`) and the collection of steps (5.1-08, 5.1-09: `src/collect.mjs`) have them too.

## 2 Why it is useful

- **A call cannot be replayed or moved.** The key binding names the receiver (its origin for HTTP, its endpoint for MCP
  and A2A) and its nonce, which is used once. It signs the call: for HTTP the method, the address and the content, for
  MCP and A2A the request. A copied call fails at another receiver or a second time (clause 9 names the single case of
  a local process).
- **The receiver knows who pays, without an account.** The business behind the agent is proven in the call, so a paid
  API can bill that business and a seller can invoice it, with no sign-up first.
- **One proof for every protocol.** HTTP, MCP and A2A carry the same proof, in a header or in the protocol's own field.
  A checker writes one check.
- **No limit crosses.** The proof says which business speaks, never how much it may spend. A business's price room
  stays in its own software (Part 2).

## 3 Where it is used

| Context | Where the proof goes | What the receiver does with it |
| --- | --- | --- |
| HTTP API call | The `OBT-Key`, `OBT-Permit` and `OBT-Step` header fields (5.1) | Checks it, then bills the business behind the agent |
| MCP call, on any transport | The request's `_meta`, under `eu.openbusinesstrust/present` (5.2) | As HTTP |
| A2A message | The A2A extension `https://openbusinesstrust.eu/a2a/present/v0`, in the message's `metadata` (5.3) | Checks each deal step it carries (Part 11): the key of the business it names signed it. Whether a step binds that business is for the law of the deal (Part 11, OBT-TRM-4-05) |
| Agent checkout (level 1) | The checkout call, as HTTP | Decides the VAT of the sale with the buyer's checked facts, then invoices |
| A payment of a session over HTTP (x402) | Not in each payment: Present once, with the session's order (Part 11 clause 12). Each paying call names the deal in `OBT-Deal` (5.1-04), or goes over the channel the order names (Part 11 OBT-TRM-12-13) | Books the payment to the deal (Part 11 Annex I.3) |

## 4 The proof

### 4.1 Its members

| Id | Requirement |
| --- | --- |
| OBT-PRS-4.1-01 | A call that presents shall carry `key`: the caller's Business Key (Part 1), in its compact form. When an outside agent calls (Part 2 clause 8), it shall also carry `permit`: the agent's Agent Permit, and `key` shall be the Business Key the permit's `sub_id` names. |
| OBT-PRS-4.1-02 | A presentation shall hold exactly one KB-JWT: on `permit` when there is one (signed with the permit's `cnf` key, Part 2 OBT-PMT-6.1-01), and on `key` otherwise (signed with its `cnf` key, Part 1 OBT-KEY-8-04). The other shall carry none. |
| OBT-PRS-4.1-03 | The KB-JWT shall hold exactly the claims RFC 9901 [1] requires (`iat`, `aud`, `nonce`, `sd_hash`) and `obt` (Part 0 clause 9.1), an object with exactly `call`: the call digest of 4.2. A KB-JWT whose top level or whose `obt` holds anything more, or that names the call another way, does not name this call (`call_changed`, 6-02). A `call` that is not a call digest in the form of 4.2-01 (`sha256:` and 43 base64url characters, in the one spelling of a 32-byte value) makes the KB-JWT no proof of a call in its form. Such a KB-JWT is refused at 6-01 (3), and its nonce is not spent (6-03). A KB-JWT that shows a Business Key and is no call's (Part 1 clause 8.1) has no `obt`. The KB-JWT is the call's signature (Part 2 OBT-PMT-8.2-02 and 8.3-06): no other signature over the call is needed. |
| OBT-PRS-4.1-04 | `aud` shall be the receiver's id. For HTTP (5.1): the origin of the address the call goes to (RFC 6454 [5]: the scheme, `://`, the host, and `:` and the port when it is not the scheme's default). For MCP over Streamable HTTP: the URL of the endpoint the call is sent to; for A2A: the `url` of the agent interface the call is sent to. Each shall be written with its scheme and host in lower case, no port when it is the scheme's default, its path as the server names it, and no query and no fragment. For MCP over stdio, which has no address: `stdio:` and the value the server gives under `eu.openbusinesstrust/receiver` in its `initialize` result (5.2-02). |

NOTE: RFC 9901 clause 4.3 lets a KB-JWT carry more claims, and asks that this be avoided unless there is a compelling
reason. Binding the call is that reason. OpenID4VP 1.0 does the same to bind a presentation to a transaction
(`transaction_data_hashes`).

### 4.2 The call digest

| Id | Requirement |
| --- | --- |
| OBT-PRS-4.2-01 | `obt.call` (the member `call` of the KB-JWT's claim `obt`) shall be `sha256:` and the base64url (RFC 4648 clause 5), with no padding, of the SHA-256 of the call base: its lines in UTF-8, each ended by one LF (0x0A). Every base64url value of a call base shall be written with no padding too. |
| OBT-PRS-4.2-02 | HTTP (5.1). The call base shall have these lines: `obt-call-1`; `http`; the method as sent; the request target in origin form, as sent (the path and the query, never the fragment); the base64url, with no padding, of the SHA-256 of the content as sent (after any content coding, the bytes RFC 9530 `Content-Digest` covers; no content: the SHA-256 of zero bytes); the value of the `OBT-Step` field as sent, or an empty line when there is no such field; the value of the `OBT-Deal` field as sent, or an empty line when there is no such field; the line of 4.2-05. |
| OBT-PRS-4.2-03 | MCP (5.2). The call base shall have these lines: `obt-call-1`; `mcp`; the request's `method`; the JCS (RFC 8785 [2]) of its `params`, with the members `key` and `permit` taken out of `_meta`'s member `eu.openbusinesstrust/present`, that member taken out when it is then empty, and `_meta` taken out when it is then empty (no `params`: `{}`); the line of 4.2-05. So the deal steps an MCP call carries are in its digest. |
| OBT-PRS-4.2-04 | A2A (5.3). The call base shall have these lines: `obt-call-1`; `a2a`; `message`; the JCS of the request's `SendMessageRequest` (its `tenant`, `message`, `configuration` and `metadata`, as the call sends them: the JSON-RPC `params`, or the content of the HTTP+JSON binding with `tenant` taken from the request's path when the path names one, as A2A 1.0 routes `/{tenant}/message:send`), with the member `present` taken out of the extension's entry in the Message's `metadata` (5.3-03); the entry stays, even when it is then empty; the line of 4.2-05. |
| OBT-PRS-4.2-05 | The last line of every call base shall be, when the KB-JWT is on `permit`, the base64url, with no padding, of the SHA-256 of the UTF-8 bytes of `key` as sent (Part 3 OBT-RCP-8.3-02: with no white space before or after it); and an empty line otherwise. So no member of the call goes unsigned: the KB-JWT's `sd_hash` covers the presentation it ends, and this line covers the other. |

NOTE: JCS writes no white space and escapes a line feed inside a string, so a JCS line holds no LF of its own. The
request of an MCP or A2A call is I-JSON (6-01 (1)), so its JCS is one byte string.

### 4.3 The receiver's nonce

| Id | Requirement |
| --- | --- |
| OBT-PRS-4.3-01 | A receiver that takes Present shall give a nonce: at least 128 bits from a cryptographically secure random source, in base64url. A nonce is good for one presentation, for 300 seconds after it is given. [SEC] |
| OBT-PRS-4.3-02 | It shall give one in its answer to every call and in its refusal of one: HTTP, the `OBT-Nonce` response field; MCP, `eu.openbusinesstrust/nonce` in the `_meta` of its `initialize` result and of every result, and in the `data` of an error; A2A, `nonce` in its extension entry of the Message or Task it returns, and in the error of 5.3-04. |
| OBT-PRS-4.3-03 | A receiver shall refuse a nonce it did not give, one spent before (6-03), and one given more than 300 seconds before. With the refusal it shall give a fresh nonce (4.3-02). |
| OBT-PRS-4.3-04 | A receiver should make its nonce so that it keeps nothing until the nonce is spent (6-03): 16 bytes from a cryptographically secure random source, then the time it gives it (a NumericDate, 8 bytes, big-endian), then the first 16 bytes of an HMAC-SHA-256 under a key of its own over those 24 bytes, all in base64url. It takes such a nonce when the MAC holds under its key, or under a key it replaced not more than 300 seconds before, and the time is not after its clock and not more than 300 seconds before it. [SEC] |
| OBT-PRS-4.3-05 | A receiver shall keep each nonce that was spent (6-03), and each nonce it gave in another form than 4.3-04, until 300 seconds after it gave it, and never forget one before. When it has no room to keep one more, it shall refuse the call that would need it (4.3-03, with a fresh nonce) and never drop a nonce it keeps. [SEC] |
| OBT-PRS-4.3-06 | A receiver shall send with `Cache-Control: no-store` every HTTP answer to a request that carries an OBT field (`OBT-Key`, `OBT-Permit`, `OBT-Step`, `OBT-Deal`, `OBT-Got`, `OBT-Step-Problem`, `OBT-Cancel`) or a presentation of 5.2 or 5.3, and every HTTP answer that carries a nonce of 4.3-02, in a field or in its content (MCP over Streamable HTTP, A2A over HTTP) (RFC 9111 [12] clause 5.2.2.5). RFC 9110 clause 16.4.2 asks a scheme whose credentials are not in `Authorization` to disallow caching. [SEC] |

NOTE: The first call to a receiver costs one round trip (a refusal with a nonce). Each later call uses the nonce of the
answer before. Calls made at the same time each take their own nonce.

NOTE 2: A shared cache protects the answer to a request that carries the field `Authorization` (RFC 9111 clause 3.5).
Present uses its own fields instead, so a cache in front of a receiver could keep an answer and give it to another
caller. One nonce would then go to many callers, and content meant for one business to another. Each answer gives a
new nonce, so no two answers are the same and `no-store` costs nothing.

### 4.4 What a receiver needs (version 1, draft)

A holder may hide some members of its Business Key (Part 1 OBT-KEY-6.2-01). A receiver says which of them it needs
before the first call, so a caller shows them, or knows it will be refused, without a guess.

| Id | Requirement |
| --- | --- |
| OBT-PRS-4.4-01 | Version 1 (draft): A receiver may name the members it needs a caller's Business Key to show: its ask, a list of 1 to 7 of the members that a holder may hide (Part 1 OBT-KEY-6.2-01: `business.name`, `business.tax_id`, `business.vat_id`, `business.euid`, `business.lei`, `facts.invoiced_net_at_least_eur`, `facts.volume_period`), each once, in that order. It shall name presence only, never a value. It shall give the ask with every nonce (4.3-02): over HTTP in the field `OBT-Needs`, right after `OBT-Nonce` (the names, separated by a comma with no space); over MCP as `eu.openbusinesstrust/needs` beside the nonce; over A2A as `needs` in its extension entry, and in a refusal as `needs` in the `metadata` of the error detail of 5.3-04, one JSON text (that `metadata` holds texts only, as 5.3-06 says). A receiver that serves a door file shall name the same list in `takes.needs` (5.4-04), and its answers shall give that list letter for letter. A reader of an ask (a caller, or a reader of a door file) shall ignore a name it does not know. A later version may ask for a member this version does not know, and the door refuses a call that does not show it. So a reader holds an ask to the form of every version: 1 to 32 names, each a member name (lower-case words of letters, digits and `_`, each starting with a letter, joined by a full stop, at most 64 characters), each once, the names it knows in the order above among themselves, a name it does not know at any place. An ask with no name it knows asks it for nothing, and an ask not in that form is none. |
| OBT-PRS-4.4-02 | Version 1 (draft): A receiver shall ask only for members that it uses, and shall refuse a call for a member not shown only when its ask named that member: it holds no requirement it did not state. [PRIV] |
| OBT-PRS-4.4-03 | Version 1 (draft): A call whose Business Key passes 6-01 (2), whose proof of possession holds (6-01 (3)), and whose key does not show a member that the ask names shall be refused with the code `member_not_shown`. The refusal gives a new nonce with the ask (5.1-03, 4.4-01), so the caller reads from the ask and its own key which members it did not show. No binding carries more. The call made again, with a key that shows them, can pass. A key that has no such member never does. The reference checker's answer gives the word `again` and names those members in `missing`, for the receiver. A caller whose proof of possession fails gets `bad_binding`, never this code. Only a caller that proved the key or the permit that signed the call (6-01 (3)) learns what its key did not show. |
| OBT-PRS-4.4-04 | Version 1 (draft): The caller's software shall show a hidden member to a receiver only when the business allows it for that receiver, never because a receiver asks. To a receiver that gave an ask, it shall show no hidden member that the ask does not name. [PRIV] |
| OBT-PRS-4.4-05 | Version 1 (draft): A caller that read a receiver's door file shall hold an ask in an answer to the file's signed `takes.needs`: it shall refuse an ask that names a member the file does not. An ask in an answer is no signed word. [SEC] |

## 5 Bindings

### 5.1 HTTP

| Id | Requirement |
| --- | --- |
| OBT-PRS-5.1-01 | The caller shall send `key` in the request field `OBT-Key`, `permit` in `OBT-Permit`, and the deal steps the call carries (Part 11) in `OBT-Step`: their compact forms, separated by a comma with no space, in the order the caller made them. Each OBT field (`OBT-Key`, `OBT-Permit`, `OBT-Step`, `OBT-Deal`) shall appear at most once in a request, and none shall be empty. A receiver shall refuse a request with a field twice or empty (`bad_form`). Version 1 (draft): A call to a business that serves a door file (5.4) shall carry at most 8 steps, within the field size of 5.1-02 (NOTE 2). A call with more fails check (1) of 6-01 and shall be refused as a whole (`bad_form`). |
| OBT-PRS-5.1-02 | A receiver that takes Present shall accept request header fields of 32 768 bytes in all, and each OBT field of 16 384 bytes. |
| OBT-PRS-5.1-03 | A receiver shall answer a refusal (clause 6) with the field `OBT-Nonce` (a fresh nonce, 4.3-02), the field `OBT-Problem` (one code of 6-02 and its word, joined by `;`: `bad_key;again`), and the status of the check that failed. The status is 400 for `bad_form`: the request is not in its form. It is 401 for `no_presentation` and for checks (3) and (4) of 6-01: the call holds no proof that passes for it. It is 403 for `member_not_shown`, `bad_key` and `bad_permit`, whatever their word: the receiver refuses the key or the permit (RFC 9110 [11] clause 15.5.4), also a key that no listed issuer sealed, whose nonce is not read (6-02). It is 422 for `bad_step` (5.1-07): OBT uses 422 for a refused step, though its steps are in a field and not in the content, as no other status says that the request was read and a step in it refused. No refusal has a 5xx status (NOTE 6). In a 401 the receiver shall give the field `WWW-Authenticate` with the challenge `OBT` and its parameter `nonce`, which holds the same nonce (RFC 9110 clause 11.6.1: `WWW-Authenticate: OBT nonce="<nonce>"`; **[open: waits]**: the scheme's registration in the IANA HTTP Authentication Scheme Registry, which takes an RFC of the IETF stream (RFC 9110 clause 16.4.1) that says why the credentials are in OBT's own fields and not in `Authorization`). It may give the challenges of other schemes beside it, and a caller finds `OBT` among them. In any other answer it shall give no challenge `OBT`. A request whose fields exceed 5.1-02 can be answered 431 by the HTTP layer before clause 6; that answer carries no nonce and no `OBT-Problem`. |
| OBT-PRS-5.1-04 | A call that pays within a session (Part 11 clause 12), such as an x402 payment, shall name the deal in the field `OBT-Deal`: the `deal` value, as the steps write it, unless it goes over the channel the session's order names in `rail_ref` (Part 11 OBT-TRM-12-13). It need not present: the session's order did (clause 3). The deal goes in this field, never inside the payment protocol's own payload, whose members that protocol defines. |
| OBT-PRS-5.1-05 | A request that carries a `deliver` with `parts` (Part 11 OBT-TRM-8.8-08) in `OBT-Step` shall carry the parts file as its content, with `Content-Type: application/obt-parts+json`, and nothing else as content. A request shall carry at most one `deliver` with `parts`. The content line of the call base (4.2-02) covers it. A parts file shall never be sent in a field. |
| OBT-PRS-5.1-06 | Version 1 (draft): The answer to a call at a door (5.4) shall carry the got notes of 6-05 in the field `OBT-Got`: their compact forms, separated by a comma with no space. It shall carry the steps it refused in the field `OBT-Step-Problem`: for each, the step digest, the code and the word of 6-06, joined by `;`, the entries separated by a comma with no space; and the refusal notes of 6-06 in the field `OBT-Refused`: their compact forms, separated by a comma with no space (Part 11 OBT-TRM-7-16). Each field shall appear at most once and never be empty: with no note, or no refused step, the field is not there. |
| OBT-PRS-5.1-07 | Version 1 (draft): At a door, when no step of the call was refused, the status is 200. When a step was refused and the presentation is good, the receiver shall answer with the status 422, `OBT-Problem` with the code `bad_step` and its word (6-02), `OBT-Nonce` with a fresh nonce (the call's nonce is spent, 6-03), `OBT-Step-Problem`, `OBT-Got` when it took a step of the call, and `OBT-Refused` when it refused one with a refusal note (5.1-06), and with no challenge `OBT`. A call refused before its steps is answered as 5.1-03 says. |
| OBT-PRS-5.1-08 | Version 1 (draft): A `GET` at the door with the field `OBT-Deal` asks for the steps of that deal. The caller shall present (clause 3). A `GET` that carries the field `OBT-Step`, or that has no field `OBT-Deal`, shall be refused with `bad_form` (6-02): a `GET` collects, a `POST` carries steps. The receiver shall check these forms after the presentation (clause 6). A standing step names no deal and is never collected, and no step is collected over MCP or A2A. The receiver shall give only the steps of that deal that it sent to the caller (their `to` is the caller's Business Key, or a key that the receiver's record holds as the same business, as 6-01 (5) does for `from`) and for which it holds no got note of the caller. It shall give them oldest first, in the order it sent them, at most 8 in one answer. The content shall be I-JSON with exactly the member `steps`, a list of their compact forms; the member `more` with the value `true` only when the receiver holds more of them; and the member `permits` when the receiver holds a permit that a step of the answer names in `permit`: the compact form of each such Agent Permit, each once, as the receiver holds it, with no KB-JWT (it ends with `~`), and at most 65 536 characters (Part 11 OBT-TRM-6.4-03: a permit is carried beside its step). A step whose permit the receiver does not hold shall be given all the same. The content's media type shall be `application/obt-steps+json` (**[open: waits]**: its registration, in the tree that the open point of Part 0 Annex D settles), with `Cache-Control: no-store`. When `more` is there, the caller collects again. A permit's key collects only when the permit's `acts` hold `got` (Part 2 clause 5.5). A caller that presents with a permit whose `acts` do not hold `got` shall be refused as Part 2 OBT-PMT-8.3-04 says, with the code `bad_permit` (6-02). A caller that is no party of the deal, and a caller that names a deal the receiver does not hold, shall get the same answer: the status 200 and an empty list. So a caller cannot learn that a deal is there. [SEC] |
| OBT-PRS-5.1-09 | Version 1 (draft): The caller shall take a collected step only when its `deal` is the deal it asked for and its `from` is the door's business (the key it called, or a key that its record holds as the same business). Otherwise it shall refuse the step with `not_from_door` (`final`), also when the step would pass, so that a door cannot hand over the step of another business or of another deal. [SEC] The caller shall take no step from an answer whose content is not as 5.1-08 says (I-JSON with exactly `steps` and, when there, `more` and `permits`; at most 8 compact forms in each; a permit with no KB-JWT and at most 65 536 characters; the media type `application/obt-steps+json`). It shall check each step it collects (Part 11 clause 9) at the time of the answer, in whole seconds, rounded down (Part 11 OBT-TRM-7-15). It shall check a step that names a permit with the permit its own record holds under that permit digest first, else with the permit of `permits` whose permit digest is that `permit`. A permit whose check does not pass is neither, and with neither it shall refuse the step with `no_permit` (Part 11 OBT-TRM-9-04). Of two texts with one digest (one credential shown twice), the first shall be read. A permit that no step of the answer names shall not be read. [SEC] In its next call to the door it shall give the got notes of the steps it took in the field `OBT-Got`, and the steps it refused in the field `OBT-Step-Problem`, in the forms of 5.1-06. The door shall check each got note by Part 11 clause 7.1 against the step it gave the caller (else `step_missing`): its signer is the caller's Business Key, or a permit of that business whose `acts` hold `got`, and the note's `from` business is the caller's (else `not_from_caller`); its `at` is within 300 seconds of a time at which the door gave that step to that caller (else `at_outside_call`; the door may give a step twice when a note was lost). A note that the door refuses does not fail the call: the answer shall name it in the field `OBT-Got-Problem`, which holds entries `<step digest>;<code>` separated by commas, with no word. The collector then collects the step again and signs a new note. In a request, `OBT-Got` and `OBT-Step-Problem` each shall appear at most once and hold at most 8 entries, separated by a comma with no space; an entry of `OBT-Step-Problem` shall be `<step digest>;<code>;<word>`. A field that breaks this, or a text in `OBT-Got` that is not in the form of a got note (Part 11 OBT-TRM-7-09), refuses the request with `bad_form`. The door shall read the got notes of a `POST` before its steps, so a call refused for a step (5.1-07) still gives the door its good notes. The field `OBT-Step-Problem` of a request informs the door's business only: it changes nothing that the door gives, and the door gives a step again until it holds a got note for it. [SEC] A got note is signed by its own signer; a call that loses it carries no got note, and no one can change one. A step counts when its receiver gets it (Part 11 OBT-TRM-8.2-01): a step that waits at the door has not arrived. |
| OBT-PRS-5.1-10 | Version 1 (draft): A business sends a cancel note (Part 2 OBT-PMT-9.1-01) to a door whose door file's `takes.kinds` holds `cancel`, in a `POST` with the field `OBT-Cancel` (its compact form) and no presentation: the note proves itself, and a note sent again changes nothing. The answer shall be 200 with `OBT-Got`, the receiver's got note that names the cancel note (Part 11 OBT-TRM-7-25), or 422 with `OBT-Problem`: `<code>;<word>`, where the code is `not_taken` (`final`: the door file names no `cancel`), a code of the note's form (`final`), `not_verified` (`final`), `not_yet` (`again`: its `iat` is more than 300 seconds after the receiver's clock) or `busy` (`again`, Part 2 OBT-PMT-9.1-04); it shall carry no nonce. `not_verified` shall be ONE answer for a note whose key the receiver does not hold, a note of another key, a bad signature and a note of the receiver's own business, so that a sender learns nothing of whose keys the receiver holds; a receiver should also give it in the same time. **[open: build]**: the forms of MCP and A2A. [SEC] |
| OBT-PRS-5.1-11 | A receiver that takes calls from web pages of other origins shall answer their CORS preflight requests (`OPTIONS`, the CORS protocol of the Fetch Standard [13]) as that protocol says, and never refuse one under clause 6: a preflight request carries no presentation, and its answer gives no nonce. In its preflight answer it shall name in `Access-Control-Allow-Headers` the OBT request fields it takes, and `Content-Type` when it takes a parts file (5.1-05), or cover them with `*`. A `*` covers them only when the request's credentials mode is not `include` (cookies, HTTP authentication or client certificates); with `include`, the Fetch Standard reads `*` as a field name. A `*` never covers `Authorization`. In each answer to such a call, a refusal too, it shall give `Access-Control-Allow-Origin` as that protocol says, and name in `Access-Control-Expose-Headers` the field `WWW-Authenticate` and the OBT fields it gives, or cover them with `*` as above, so that the page can read the nonce and the refusal. |
| OBT-PRS-5.1-12 | Version 1 (draft): A copy tells a business what a receiver said about a step that a permit of the business signed or took (Part 2 clause 5.8). A receiver that serves a door file (5.4) should send a copy, whatever binding carried the step, in two cases. Case (a): it gives a got note or a refusal note (Part 11 OBT-TRM-7-11, 7-16) for a step whose `permit` is the call's permit, which passed 6-01 (2), and whose signature it verified or that it refused before it read the signature. Case (b): it takes a got note signed with the key of the call's permit, which passed 6-01 (2), for a step that it gave the caller (5.1-08, 5.1-09). It shall send a copy only when that permit holds `copies_to` (Part 2 OBT-PMT-5.8-01), and only there, after its answer to the call. A copy shall be a `POST` with no content, no KB-JWT and no nonce. Of the OBT fields, it shall carry exactly `OBT-Step` (the step), `OBT-Got` or `OBT-Refused` (the one note), `OBT-Key` (the Business Key that the note's `from` names in (a), the step's `from` in (b)), `OBT-Permit` when the key of a permit of the receiver signed its note in (a) or its step in (b) (that permit), and `OBT-Door` (the receiver's door, when its door file names one: that URL as the file gives it, in the form of 5.4-04). The key and the permit shall carry no KB-JWT and shall show no member that a holder may hide (Part 1 OBT-KEY-6.2-01, Part 2 OBT-PMT-6.2-01): the receiver's note or step is signed with that key, so a copy needs no proof of possession. A receiver shall send no copy whose fields exceed the sizes of 5.1-02. A copy is no call: the receiver shall read the answer to a copy only as 5.1-13 says, and nothing else that it does shall depend on that answer. [SEC] [PRIV] |
| OBT-PRS-5.1-13 | Version 1 (draft): The receiver shall send a copy as 5.4-05 says a reader fetches, and shall read nothing of the answer except its status. It shall send each note in one copy. It should send that copy again, with the same fields, only after a failed connection or a status of 408, 429 or 5xx, at most 3 times within 1 hour. It may then drop it. After an answer whose status is not 204 and not one of those, it shall send no further copy for that permit for 24 hours: the business's software answers 204 (Part 2 OBT-PMT-5.8-02). It should send at most 60 copies an hour for one permit of steps whose signature it verified, and at most 60 more of steps it refused before it read the signature. The two limits are separate so that steps a caller makes to be refused early never use up the copies of signed ones. It should hold at most 4 copies open to one host at a time. It should send at most 60 copies an hour, first sends and sends again together, over all permits, to a host that has answered no copy with the status 204 in the last 24 hours. This limit is there so that permits signed to name another's address cannot make receivers flood that host. It may drop a copy rather than wait. It shall send no copy for a permit that did not pass 6-01 (2), so a caller with no valid permit cannot aim copies at an address. [SEC] |

NOTE: A proxy between the two cannot change the method, the request target, the content or an OBT field without the
check failing, as it should. A receiver behind a proxy knows its own origin and compares `aud` with it.

NOTE 2 (version 1, draft): The sizes measured on the vectors of version 1, in bytes. A sender of large steps sends fewer
in one call: for a request the field size of 5.1-02 binds before the number of steps.

| What | Bytes |
| --- | --- |
| A step that passes: the smallest, the median, 9 of 10, the largest | 487, 707, 1 019, 3 147 |
| A got note: signed with a holder key, signed with a permit's key | 415, 513 |
| One entry of `OBT-Step-Problem`, at most (a digest, the longest code, the word) | 82 |
| `OBT-Got` for 8 steps, for 16 steps (the largest note) | 4 111, 8 223 |
| `OBT-Step` for 8 steps: at the median, at the largest | 5 663, 25 183 |

NOTE 3 (version 1, draft): `OBT-Got` and `OBT-Step-Problem` in a request are not lines of the call base (4.2-02): a got
note carries its own signature (5.1-09).

NOTE 4 (version 1, draft): The `OBT-Step-Problem` that a collector gives in its next call (5.1-09) is not signed. It is
a hint only, as the refusal of a call is (5.1-03).

NOTE 5: Present uses no cookie. Each call proves itself with a signature. So an answer that every origin can read
(`Access-Control-Allow-Origin: *`, with no `Access-Control-Allow-Credentials`) shows a page only the answer to a
call that the page's own software signed, or a refusal with a nonce.

NOTE 6: The statuses follow RFC 9110. Only a 401 carries the challenge `OBT`. After a 401, RFC 9110 lets a client send a
request again with a new or replaced `Authorization` field (clause 15.5.2; OBT's proof is in its own fields). After a
403, RFC 9110 asks the client not to send the request again with the same credentials (clause 15.5.4). So code that
sends each request again after a 401 does not loop on a cancelled key. No refusal is a 5xx, for two reasons. First, a
caller can make the receiver's read of a status list fail: a business chooses where the list of its own permits lives
(Part 2 OBT-PMT-9-03). Monitors and load balancers count a 5xx as a fault of the receiver. Second, some HTTP clients and
proxies send a request again, unchanged, after a 5xx. That request holds a spent nonce, so it cannot pass. The word of
the refusal (6-02) tells an OBT caller more: `again` when the call, made again with a new nonce, can pass, and `final`
when it will not.

### 5.2 MCP

| Id | Requirement |
| --- | --- |
| OBT-PRS-5.2-01 | The caller shall put in the request's `params._meta`, under the key `eu.openbusinesstrust/present`, an object with `key`, `permit` when there is one, and `steps` when the call carries deal steps (an array of their compact forms). It shall do so on any transport, stdio and Streamable HTTP alike; on HTTP, the fields of 5.1 are not used for MCP. |
| OBT-PRS-5.2-02 | A server over stdio that takes Present shall give, under `eu.openbusinesstrust/receiver` in the `_meta` of its `initialize` result, 128 bits it drew from a cryptographically secure random source when it started, in base64url. Its receiver id is `stdio:` and that value (4.1-04). A caller shall not present to a stdio server whose value is not of that form. |
| OBT-PRS-5.2-03 | A receiver shall answer a refusal (clause 6) with an error whose `data` holds `eu.openbusinesstrust/nonce`, `eu.openbusinesstrust/problem` (one code of 6-02) and `eu.openbusinesstrust/word` (its word, 6-02). Over Streamable HTTP, the HTTP answer that carries the error shall have the status 200 and no challenge `OBT`: an MCP client reads a 401 as a start of its own OAuth discovery. |
| OBT-PRS-5.2-04 | A call that carries a `deliver` with `parts` shall put the parts file (Part 11 OBT-TRM-8.8-08), as an object, in the member `parts` of the object of 5.2-01, beside `steps`. A call shall carry at most one `deliver` with `parts`. The call digest keeps it (4.2-03). |
| OBT-PRS-5.2-05 | Version 1 (draft): A server whose door file names `mcp` in `takes.bindings` (5.4-04) shall give, in the `_meta` of its result or in the `data` of its error, under `eu.openbusinesstrust/present`, an object with `got` (an array of the compact forms of the got notes of 6-05) and, when it refused a step, `problems`: an array of objects with exactly the members `step` (the step digest), `code` (the code of 6-06) and `word` (its word, `again` or `final`), and `refused`: an array of the compact forms of the refusal notes of 6-06. A call to it shall carry at most 8 steps, as 5.1-01 says. A call with more shall be refused whole. |

### 5.3 A2A

| Id | Requirement |
| --- | --- |
| OBT-PRS-5.3-01 | The extension's URI is `https://openbusinesstrust.eu/a2a/present/v0`. An agent that takes Present shall list it in its Agent Card's `capabilities.extensions`; it shall set `required` to `true` when it takes deal steps only from a caller who presents. |
| OBT-PRS-5.3-02 | The caller shall turn the extension on for the request (the `A2A-Extensions` service parameter) and list its URI in the Message's `extensions`. |
| OBT-PRS-5.3-03 | The caller shall put in the Message's `metadata`, under the extension's URI, an object with `present` (an object with `key`, and `permit` when there is one) and `steps` when the message carries deal steps (an array of their compact forms). |
| OBT-PRS-5.3-04 | A receiver shall answer a refusal (clause 6) with an A2A error whose error details (A2A 1.0 clause 9.5: in JSON-RPC, the array `error.data`) hold one object of the type `google.rpc.ErrorInfo` (`@type` `type.googleapis.com/google.rpc.ErrorInfo`), with `domain` `openbusinesstrust.eu`, `reason` the code of 6-02 in capital letters (`BAD_NONCE` for `bad_nonce`), and `metadata` holding `nonce` and `word` (the word of the code, 6-02). Over the JSON-RPC binding of A2A, the HTTP status shall be 200. Over the HTTP+JSON binding of A2A, it shall give the HTTP status of 5.1-03, with the challenge `OBT` in a 401. In that binding, the error's `status` (google.rpc.Code) shall be `INVALID_ARGUMENT` for 400 and 422, `UNAUTHENTICATED` for 401 and `PERMISSION_DENIED` for 403. |
| OBT-PRS-5.3-05 | A message that carries a `deliver` with `parts` shall put the parts file (Part 11 OBT-TRM-8.8-08), as an object, in the member `parts` of the object of 5.3-03, beside `steps`. A message shall carry at most one `deliver` with `parts`. The call digest covers it (4.2-04). |
| OBT-PRS-5.3-06 | Version 1 (draft): An agent whose door file names `a2a` in `takes.bindings` (5.4-04) shall give `got` and, when it refused a step, `problems` and `refused`, as 5.2-05 has them: in the `metadata` of its answer Message under the extension's URI, or in the `metadata` of the error detail of 5.3-04, where each of the two is a JSON text in one entry (that `metadata` holds texts only). A call to it shall carry at most 8 steps, as 5.1-01 says. A call with more shall be refused whole. |

### 5.4 The door and the door file (version 1, draft)

**Version 1 (draft):** A business that takes steps names where, and what it takes there, in a signed file on its own
host. The file is not a register: each business serves its own. Where a row of clauses 5 and 6 marked
"Version 1 (draft)" binds a receiver, it binds one that serves a door file (5.4-02). A receiver with no door file
answers as version 0 does.

| Id | Requirement |
| --- | --- |
| OBT-PRS-5.4-01 | Version 1 (draft): A business that takes steps of version 1 over HTTP shall serve one door file (5.4-02) and have one door: one `https` URI. A `POST` there carries steps (5.1-01); a `GET` there collects them (5.1-08). |
| OBT-PRS-5.4-02 | Version 1 (draft): The business names its door, and what it takes, in a door file: a JWS in compact form whose header has exactly the members `alg` `ES256` and `typ` `obt-door+jwt`, served at `/.well-known/obt-door` (**[open: waits]**: the registration of the name, RFC 8615), on the host of its door when the file names a door; a host where more than one Business Key has a door serves the file of each key at `/.well-known/obt-door?from=<its key digest>`, and a reader asks with `from` = the key digest it looks for (the step's `to`); with the media type `application/obt-door+jwt` (**[open: waits]**: its registration, in the tree that the open point of Part 0 Annex D settles). A door file is at most 65 536 bytes; it is ASCII, so that is 65 536 characters. A door file is not a step. |
| OBT-PRS-5.4-03 | Version 1 (draft): The door file shall be signed with the holder key of the Business Key that its `from` names, and with no other key: it carries no permit, as Part 11 OBT-TRM-8.8-06 has it for a part note. So an outside agent cannot move a business's door. [SEC] |
| OBT-PRS-5.4-04 | Version 1 (draft): Its payload shall have exactly `iat` and `exp` at its top level and `obt` (Part 0 clause 9.1), an object with the other members of the first table below; each in its form, and each URL in it shall have the form of the second table. A reader shall not use a door file at or after its `exp`, as Part 1 OBT-KEY-8-03 has it for a key, nor a file whose `iat` is after the reader's clock by more than 300 seconds. A reader that fetched the file shall check that it fetched it from `https://<host>/.well-known/obt-door`, with or without the query `from`, where `<host>` is the host and the port of the door when the file names a door; a subdomain is another host. When it asked with `from`, it shall also check that the file's `from` is the one it asked for: a file of another key is not read (`not_the_door_asked`). A reader shall keep, for each `from`, the latest `iat` of a valid door file it read, and use no file with an older `iat` (`door_replaced`). It shall read the file again before the first step of a deal. A `for` text that is a URL shall be on the door's host and end with `/`. When two entries match a call, the one with the longest `for` text counts. A reader shall not send a step to a door that no valid door file of the step's `to` names. |
| OBT-PRS-5.4-05 | Version 1 (draft): A reader that takes version 1 (Part 11 OBT-TRM-6.1-07), when it fetches a door file, a Business Key at `key`, a standing step at a standing `uri`, a terms document at `terms_uri`, or a status list at a status `uri`, for a step of any version, shall use `https` only; shall send no credentials (no cookie, no `Authorization` field); shall follow no redirect: a 3xx answer is a failure; shall fetch no URL whose host is not a name: an IP address in any written form (dotted, a number, hex) is never fetched; shall not connect to a private, loopback or link-local address; shall give up after 10 seconds; and shall stop at 1 048 576 bytes. A reader of version 0 only should fetch no URL whose host is not a name. A sender shall follow no redirect of a call that carries a step to a door: a 3xx answer is a failure. [SEC] |

The members of a door file (version 1, draft):

| Member | Presence | Value |
| --- | --- | --- |
| `from` | M | The key digest of the business's Business Key. |
| `iat`, `exp` | M | NumericDates. `exp` is after `iat`, and at most 30 days (2 592 000 seconds) after it. |
| `door` | C | The door: an `https` URI on the host that serves the file, at most 256 characters, and not the path `/.well-known/obt-door`. Present exactly when `takes.bindings` holds `http`. |
| `key` | M | An `https` URI where the business serves its Business Key (Part 1), at most 256 characters. |
| `standing` | O | A list of 1 to 64 entries, each with exactly `uri` (an `https` URI where the standing step is served, Part 11 OBT-TRM-6.1-05, at most 2 048 characters), `step` (its step digest) and `for` (1 to 16 texts, each 1 to 256 visible ASCII characters and once in the entry: the URI prefixes, MCP tool names or A2A skill ids that the standing step prices). Each `uri` and each `step` is once in the file. |
| `takes` | M | An object with `versions` (the versions of a step the business takes: 1 or more whole numbers from 0, each once, lowest first; this version knows `0` and `1`, Part 11 OBT-TRM-6.1-06), `kinds` (the kinds of step it takes: 1 or more names of 1 to 32 lower-case letters, digits and `_`, each once; this version knows `request`, `quote`, `offer`, `order`, `accept`, `decline`, `sealed`, `deliver`, `confirm`, in the order of Part 11 Annex D, and lists them in that order before any other; after them, `cancel` names the cancel note (Part 2 OBT-PMT-9.1-01, 5.1-10), which is no step), `bindings` (the bindings it takes: 1 or more such names, each once; this version knows `http`, `mcp`, `a2a`, in that order before any other), optionally `needs` (the members a caller's Business Key needs to show, version 1 draft, 4.4-01) and, optionally, `types` (the credential types it takes for a Business Key and an Agent Permit: 1 to 16 `vct` values, each an `https` URI of at most 256 characters, each once; absent, it takes the version 0 types only: Part 1 and Part 2 clause 5.2). A reader ignores a value of `versions`, `kinds`, `bindings` or `types` that it does not know, so a later version adds a value without breaking an older reader. It ignores a member of `takes` that it does not know too, and its answer does not hold it, and a name of `needs` that it does not know (4.4-01), so a later version adds a member the same way. Such a member is one the door itself holds a call to (as `needs`: the door refuses a call that does not meet it). A member that only a reader can obey appears only in a door file whose `versions` lists no version that lacks it, so that door takes nothing from an older reader (`takes_nothing`). The payload's other members and an entry of `standing` stay exact. A `takes` left with no value the reader knows in one of the first three lists is a door that takes nothing from it (`takes_nothing`). |

The form of a URL in a door file (version 1, draft):

| Part | Form |
| --- | --- |
| Scheme | `https`. |
| Host | A name, never an address: two labels or more of letters, digits and hyphens; no label starts or ends with a hyphen; at most 63 characters a label and 253 in all; no dot at the end; the last label is not all digits, and not `0x` and hex digits. In lower case. |
| Port | At most 65535, with no zero first. Port 443 is not written. |
| Path | No segment that is `.` or `..`. A `%` is followed by two hex digits. |
| Other | No user part, no query, no fragment. |

Version 1 (draft): The URL that the reader fetched has a host that is a name too. Its host is compared with the door's
without case, and it may write `:443`.

NOTE (version 1, draft): `takes.kinds` holds no `standing`. A standing step is published, never sent to a door.

NOTE 2 (version 1, draft): `key` and a standing `uri` may be on another host than the door. What a reader fetches there
is held to a digest it already has (`from`, `step`). The fetch itself is held by 5.4-05.

NOTE 3 (version 1, draft): A door file with no `door` ties no MCP server and no A2A agent to the business. Such a
server cannot act on a step, since it holds no key and gives no got note. It can still read the price and the terms.

NOTE 4 (version 1, draft): A key digest names no host. A reader asks the host where it met the business (the host that
served a standing step, the API it calls, an Agent Card). The file then proves that this host's door is the business's
own (5.4-03, 5.4-04). A copy of the file on another host proves no door.

NOTE 5 (version 1, draft): A host that is a name can still point to a private address. Only the connect rule of 5.4-05
holds that: the reader reads the address the name gave at each connect. A check of the file's bytes reads no network.

NOTE 6 (version 1, draft): A reader that holds the Business Key of `from` does not fetch `key`. The fetch at `key` is
held by 5.4-05.

NOTE 7 (version 1, draft): After a new Business Key the business signs a new door file (5.4-03). A reader that gets
`wrong_key` reads `key` again.

NOTE 8 (version 1, draft): One door file can be written as more than one text. No step and no got note names a door file
by a digest, so this does no harm.

The codes of the reference check of a door file (`checkDoor`, version 1, draft), by row:

| Row | Codes |
| --- | --- |
| 5.4-02 | `not_compact`, `bad_base64url`, `not_json`, `bad_header`, `not_at_well_known` |
| 5.4-03 | `no_key` (a permit's key too), `wrong_key`, `bad_signature` |
| 5.4-04 | `bad_payload`, `door_on_another_host`, `iat_in_future`, `door_expired`, `door_replaced` |

Version 1 (draft): A file that passes is `ok`. The result names `from`, `door` (none for a file with no door), `key`,
`takes`, `standing`, `iat` and `exp`. It also names the rows not made: `served_at` for a reader that did not fetch the
file, `time` for a reader that states no clock. `peekDoor` gives the `from` and the `key` of a file in its form before
any key is held. Nothing in them is proven until the check passes. The reference check takes a text of at most 65 536
characters (`DOOR_MAX_CHARS`). The detail of a refusal holds no text of the file.

## 6 How a receiver checks a call

| Id | Requirement |
| --- | --- |
| OBT-PRS-6-01 | A receiver shall rely on a call as made by a business only when each of these holds: (1) the presentation has the form of 4.1-01 and 4.1-02, and the request of an MCP or A2A call is I-JSON (RFC 7493: no member name twice in one object, and no whole number whose magnitude is above 2^53 - 1) with each number written as JCS writes it (RFC 8785 clause 3.2.2.3), so that no two texts of one request give one digest, and nests at most 64 arrays and objects, one inside the other (the request is 1), so that every reader of it reads it whole; (2) the Business Key is valid (Part 1 clause 8.2) by a check that made every step but the key binding, which is (3) (Part 6 OBT-CHK-5.3-02): a key result that says `valid` and is not complete for another step is refused with `bad_key`: the fault is the receiver's own read, so the caller may call again (the word `again`, 6-02); and with a permit, the permit is valid and its `sub_id` is that key's digest (Part 2 clause 8.3); (3) the KB-JWT's header is as Part 3 OBT-RCP-8.3-01, it is signed with the `cnf` key of 4.1-02, it is the proof of a call in its form (4.1-03), its `aud` is the receiver's own id, its `nonce` is one the receiver gave and holds (4.3-03), its `iat` is within 300 seconds of now, and its `sd_hash` is right, over the presentation as sent (Part 3 OBT-RCP-8.3-02); (4) its `obt.call` is the digest the receiver makes of the call as it got it (4.2); (5) each deal step the call carries passes Part 11 clause 9. A receiver shall read no network for a call whose proof of possession fails. It shall make the checks of (3) with the `cnf` key as the credential states it before the checks of (2), and the signature check of (3) again with the `cnf` key that (2) read. A Business Key and a permit are no secret: whoever got one can send it again, but cannot sign for it. One read stays: a business with a valid Business Key chooses the address of its permits' status list (Part 2 clause 9), so a receiver reads that one address for its call. The read is bounded (Part 6 OBT-CHK-5.2-04), and the receiver knows which business asked. [SEC] A call asks no act of its own in version 0: the acts a permit grants are read on the deal steps the call carries (Part 11 OBT-TRM-9-04). Version 1 (draft): For a receiver that serves a door file (5.4), (5) shall be read step by step (6-04): the receiver relies on each step that passes and refuses each that does not. (5) also asks this. A receiver shall take a deal step only in a call whose Business Key (4.1-01) is the key that the step's `from` names, or a key that the receiver's record matched as that business (Part 11 OBT-TRM-8.7-06). It shall refuse another step with the code `not_from_caller` (6-06). It shall check each step in this order: the step's form (Part 11 OBT-TRM-9-01, 9-02), then the caller (`not_from_caller`), then whether it holds the step (6-07), then the rest of Part 11 clause 9, then whether it is a standing step (`not_for_us`, 6-04). So a step it holds, carried by another business, is refused with `not_from_caller`. |
| OBT-PRS-6-02 | A receiver that refuses a call shall name the first check that failed, in the order (1), (3), (2), (4), (5) (6-01: (3) before (2)), with one code: `no_presentation` (no `key`), `bad_form` (1), `bad_binding` (3: the signature, `iat` or `sd_hash`, also a key or a permit that cannot be read or states no `cnf` key), `call_changed` (3: a KB-JWT that is no proof of a call in its form, 4.1-03; it is named as soon as the signature holds, before `aud` and `nonce` are read), `wrong_audience` (3), `bad_nonce` (3), `bad_key` or `bad_permit` (2), `member_not_shown` (after (2) and (3), version 1 draft, 4.4-03), `call_changed` (4: a proof in its form that names another call), `bad_step` (5). A call whose signature, the form of its proof and its audience pass but whose Business Key no listed issuer sealed, or is `issuer_withdrawn` (6-03), shall be refused `bad_key` before its nonce is read (6-03: its nonce is not spent). With the code, the receiver shall give the code's word (`again` or `final`). The word is `again` when the call, made again with a new nonce, can pass: for `no_presentation`, made again with a presentation; for `bad_nonce`; for `bad_binding` when only the KB-JWT's `iat` is more than 300 seconds before the receiver's clock, and the form of the proof and its audience pass (made again, the call has a new `iat`; an `iat` more than 300 seconds after that clock, or more than 300 seconds before the time at which the receiver gave the nonce that the KB-JWT names, is the caller's clock, which a call made again does not change; a receiver that cannot read that time without taking the nonce may answer `again` for the second, and one whose read of that time fails, or gives a time after its own clock, shall answer `again`); for `bad_key` or `bad_permit` when the key check or the permit check answered `do_not_rely` because it could not read a status or did not make a step (Part 6 OBT-CHK-5.3-03, clause 6.9), or the check of the key was not whole (6-01 (2)); for `member_not_shown`, made again with a key that shows the members asked for (4.4-03); and for `bad_step` when the word of each step it refused is `again` (Part 11 OBT-TRM-9-12). The word is `final` for every other refusal. Among them are a key or a permit that the check read as cancelled, which is never valid again (Part 1 OBT-KEY-9-01, Part 2 OBT-PMT-9-01): a status of 1 on a list it read, also on one issued after the time of the check, or a cancel note it took (Part 2 OBT-PMT-9.1-03). Among them too is a permit that names another Business Key than the one of the call, or whose key names no holder key that the permit check can use (Part 6 clause 6.9, `wrong_key`, `key_not_valid`). |
| OBT-PRS-6-03 | A nonce is spent when a call that uses it passes the signature, the form of the proof and the audience of 6-01 (3) and its Business Key's chain reaches the OBT issuer list (Part 1 clause 8.2, a check that reads no network), and the key is not `issuer_withdrawn` (Part 1 OBT-KEY-8-02, read from the issuer list alone), whether the call then passes or not. A call refused before that (its form, its signature, the form of its proof, its audience, a key no listed issuer sealed or that is `issuer_withdrawn`) spends none. Nor does a call refused because the receiver did not take its nonce (4.3-03, 4.3-04) or had no room to keep it (4.3-05). So a caller with no key, or with a key it made itself, cannot fill the receiver's store of used nonces. A receiver shall not take a spent nonce again, and should limit the calls it checks from one caller. [SEC] |
| OBT-PRS-6-04 | Version 1 (draft): At a door, a receiver shall check the steps of a call in the order the call carries them (Part 11 clause 9), each at the time it got the call (Part 11 OBT-TRM-8.2-01). Each step shall be taken or refused by itself. A standing step that its own seller carries, and that passes Part 11 clause 9, shall be refused with `not_for_us` (`final`): it has no `to`, so no one can take it. A standing step that another business carries is refused `not_from_caller` first (6-01 (5)). |
| OBT-PRS-6-05 | Version 1 (draft): The receiver shall give a got note (Part 11 clause 7.1) in its answer for each step it took, and only for a step it took. The receive time of a step is the time of the call in which the receiver took it. A step that the receiver refused is not taken: it gets no got note, and no row reads its time as a receive time. The receiver shall still keep it with the time it arrived (Part 11 OBT-TRM-7-04). A step that came late shall be refused, and its code shall say so (Part 11 OBT-TRM-8.2-02). |
| OBT-PRS-6-06 | Version 1 (draft): For each step it refuses, the receiver shall give the step digest (Part 11 OBT-TRM-6.2-01), one code of Part 11 OBT-TRM-9-12, the code `not_from_caller` (6-01 (5)) or the code `not_taken` (6-09), and the word of that code: the word that Part 11 OBT-TRM-9-12 gives it, and `final` for `not_from_caller` and `not_taken`. For a step refused in a call of its signer, with a code of Part 11 OBT-TRM-9-12 or `not_taken` (6-09), it shall also give its refusal note (Part 11 OBT-TRM-7-16). `again` is the word when the same step can pass later with no change, `final` when it will not. |
| OBT-PRS-6-07 | Version 1 (draft): A step whose step digest the receiver holds already is that same step: the receiver shall answer as it did the first time, in a call of its signer (6-01 (5)), with the same got note, and record nothing. This makes a call safe to send again. A step that one call carries twice shall get one answer. A receiver holds a step that it took. A step that it refused with a code whose word is `final`, and gave a refusal note for (6-06), shall stay refused. When it comes again, the receiver shall answer as it did the first time, with the same refusal note, so that a sender never holds both a final refusal note and a got note of one step (Part 11 OBT-TRM-7-19). A step refused with a code whose word is `again` is not held: when it comes again, the receiver shall check it again. A step that came late shall be kept as evidence (Part 11 OBT-TRM-7-04), with its refusal note. [SEC] |
| OBT-PRS-6-08 | Version 1 (draft): A receiver shall not let a call into a session because it names the session's `deal` (5.1-04): a call that uses units presents (clause 3), or carries the proof of the rail the session's order names (Part 11 OBT-TRM-12-13). [SEC] |
| OBT-PRS-6-09 | Version 1 (draft): A receiver that serves a door file shall refuse a step in its form (Part 11 OBT-TRM-9-01, 9-02) whose version (its `typ`, Part 11 OBT-TRM-6.1-06) the file's `takes.versions` does not name, or whose `kind` its `takes.kinds` does not name, with the code `not_taken` and the word `final`, and check it no further. It shall read this after 6-01 (5) and after 6-07 (a step it holds, or refused for good, gets its first answer again), and before the step's own check (Part 11 clause 9). A standing step is never sent to a door (5.4), so `takes` does not apply to it. It shall refuse every such step of a deal, not only a first one. A business whose file names only version 1 takes no step of a version 0 deal, so an `accept` signed as version 0 never makes an agreement at its door. The signer picks a step's version; this row lets the receiver hold it to its own. [SEC] |

NOTE: When the call also carries an OAuth token bound to a key (DPoP, RFC 9449), that key should be the one that signs
the KB-JWT. A receiver can compare their thumbprints, so a token stolen without the key is useless.

## 7 Built on

| Standard | What it gives |
| --- | --- |
| RFC 9901 key binding (KB-JWT) | The proof that the caller holds the Business Key's holder key, or the key its Agent Permit names, for this receiver, now, and the signature over the call |
| RFC 8785 (JCS), RFC 7493 (I-JSON) and RFC 9530 (Content-Digest) | The exact bytes of an MCP or A2A call, and of an HTTP call's content |
| OpenID4VP 1.0 | The rules for nonce and audience, and the precedent of a transaction's digest in the KB-JWT |
| A2A 1.0 | The extension, its URI, its place in a message's metadata, and the form of an error's details |
| MCP (2025-11-25) | The `_meta` member and the form of its keys |
| RFC 9110 | The `WWW-Authenticate` challenge of a refusal, and the statuses 400, 401, 403 and 422 |
| RFC 9111 | `no-store`: no cache keeps an answer that carries a nonce |
| The Fetch Standard (CORS) | Calls from web pages of other origins |
| RFC 9449 (DPoP) | The same key when the call also carries an OAuth token |

## 8 Edge cases

| Case | Answer |
| --- | --- |
| A proxy changes the content, the path or an OBT field | The check fails (`call_changed` or `bad_binding`): the proof covers them |
| Clocks are off | The nonce is the receiver's own, so its clock alone decides the nonce's 300 seconds. `iat` compares the caller's clock with the receiver's, so a caller whose clock is off by more than 300 seconds is refused (`bad_binding`). The word is `final` when the caller's clock is ahead, or when the `iat` is more than 300 seconds before the time at which the receiver gave the nonce, where the receiver reads that time: a call made again has the same clock. It is `again` when the KB-JWT is only old: a call made again has a new `iat`. It is `again` too when the receiver's read of that time fails or gives a time after its own clock, and it may be `again` when the receiver cannot read that time (6-02). So a caller whose clock is behind by more than 300 seconds gets `again` while its `iat` is at most 300 seconds before the time at which the receiver gave the nonce. Once its `iat` is more than 300 seconds before that time, a receiver that reads that time, and finds it not after its own clock, answers `final` |
| The agent calls many receivers at once | One KB-JWT per receiver (each names its `aud` and holds that receiver's nonce). The key or the permit is the same |
| Two MCP servers or A2A agents behind one origin | Each has its own receiver id, the endpoint URL (4.1-04). An A2A `tenant` is in the digest (4.2-04) |
| A call with only a Business Key | The main case: the business's own software signed it with the key's holder key, so the business speaks. Whether an agent wrote it is between the business and its software (Part 2) |
| The receiver asks for the caller's price room | Not given: no OBT document holds one (Part 2) |
| A stream of small payments (x402, by the minute or by the call) | Present once, at the session's start, with its order (Part 11 clause 12). Each paying call names the deal in `OBT-Deal`, or goes over the order's channel, and is not checked again |
| A key or a permit longer than a field takes | Version 0 has no form by reference: the receiver answers 431 and the caller cannot present there |
| A call that is a reply in a running A2A task | Each message that carries a deal step presents. A message with no step need not |
| A cache or a content delivery network sits in front of the receiver | No answer that carries a nonce is kept (4.3-06) |
| A web page of another origin calls | The receiver answers its preflight and exposes the OBT fields (5.1-11) |
| The receiver also takes other schemes (`Bearer`, `DPoP`) | Its 401 holds each challenge, and the caller finds `OBT` among them (5.1-03) |
| The caller's HTTP code sends each request again after a 401 | Only a call with no proof that passes gets a 401. A refused key or permit is a 403 with no challenge, whatever its word, and a request not in its form a 400; the word says whether the call, with a new nonce, can pass (5.1-03, 6-02) |
| A caller makes the receiver's read fail, so that the receiver seems to be down | It gets a 403 with the word `again`: no refusal is a 5xx, which proxies and alarms read as a receiver that is down (5.1-03) |
| A caller calls again and again with a cancelled key or permit | Its word is `final` once the receiver's check read the cancel (6-02). A caller that still calls again meets the limit on the calls the receiver checks from one caller (6-03) |

## 9 Security

| Threat | Control |
| --- | --- |
| A call replayed at the same receiver | The nonce, given by the receiver and spent once (4.3-03, 6-03) |
| A call moved to another receiver | `aud` names the receiver: its origin for HTTP, its endpoint URL for MCP and A2A (4.1-04). An A2A `tenant` is in the digest (4.2-04) |
| A stdio server that claims the id of an https receiver and passes the call on | A stdio receiver id starts with `stdio:` (5.2-02), so it never equals an https id. A stdio server that itself starts another stdio server can still pass a call on to it: a stdio server is as trusted as the program that started it |
| An answer kept by a shared cache and given, with its nonce and its content, to another caller | `Cache-Control: no-store` on every answer that carries a nonce (4.3-06) |
| A call changed on the way | `obt.call` covers the request (4.2), the deal steps of every binding, and the credential that carries no KB-JWT (4.2-05) |
| A member written twice, read one way by the caller and another by the receiver | The request is I-JSON, or refused (`bad_form`, 6-01 (1)) |
| A stranger's payment counted to a buyer's session | The seller counts only the payments it ties to the session's payer (Part 11 Annex I.3) |
| Version 1 (draft): An outside agent, or a copy of the file on another host, moves a business's door | The holder key signs the door file, and no permit (5.4-03). The door is on the host that served the file (5.4-04) |
| Version 1 (draft): Two door files of one business name two doors | The reader uses the file with the latest `iat`, and reads it again before the first step of a deal (5.4-04, `door_replaced`) |
| Version 1 (draft): A file or a step makes a reader fetch from an address inside a network | 5.4-05: a host is a name, never an address; no private, loopback or link-local address at connect; no redirect |
| Version 1 (draft): A business carries another business's step to a door, and so chooses when it arrives | A receiver takes a step only in a call of the business that signed it (6-01 (5), `not_from_caller`) |
| Version 1 (draft): A call let into a session because it names the session's deal | 6-08 |
| Version 1 (draft): A call sent again after a lost answer | 6-07: the same answer and the same got note, and nothing recorded |
| Version 1 (draft): A business with no server never gets the other side's steps | It collects them at the other side's door (5.1-08). A step that waits there has not arrived (5.1-09) |

## 10 What later versions settle

- A form of the proof as an HTTP Message Signature (RFC 9421), for receivers that already check one.
- A key or a permit by reference, for a call whose fields would be too long.
- Several nonces in one answer, for calls made at the same time.
- The gRPC binding of A2A, and the bindings of other protocols (UCP, MPP) by name.
- Where a payment of a session over MCP or A2A names its deal.
- The error codes of a refusal in MCP.
- Version 1 (draft): the collection of steps over MCP and A2A (a tool or a skill that lists the steps of a deal), and
  the optional door file members `mcp` and `a2a`.
- An optional `power` member: a qualified "power to represent" credential (person P may act for company Y, checked
  against the company register).

## Annex A (informative): a worked call

`present-v0/example.json` holds one call of each binding. It is made by `present-v0/make-example.mjs`, which computes
each call base and call digest by clause 4. The signatures are placeholders. The Business Key and the Agent Permit are
placeholders too, with digests over the stated text.

In the HTTP call, the business's own software calls a VAT API.

```
POST /vat/v1/decide HTTP/1.1
Host: api.receiver.example
Content-Type: application/json
OBT-Key: <the Business Key, as shown>~<KB-JWT>

{"seller":{"country":"PT"},"buyer":{"country":"DE","is_business":true,"tax_id":"DE123456789"},"lines":[{"category":"consulting","net":"1000.00"}]}
```

Its call base (4.2-02) has eight lines, each ended by LF. There is no `OBT-Step` field, no `OBT-Deal` field and no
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

The call digest is `sha256:ZQ6ZG7aQ8zABlpEkcJX6GqLG5W1k8XxelVG6b6hoa0w`. The payload of the KB-JWT, with the origin
as `aud` and the receiver's nonce:

```
{"iat":1799920800,"aud":"https://api.receiver.example","nonce":"9WFBdpevU80zR1CYdIE-Eg",
 "sd_hash":"QMz4UhZOQ-tVU6PKO9bAJo4JvJzMnv_HAOm5A6RpyhA",
 "obt":{"call":"sha256:ZQ6ZG7aQ8zABlpEkcJX6GqLG5W1k8XxelVG6b6hoa0w"}}
```

The MCP call in the file is a `tools/call` with the same arguments, to the endpoint `https://mcp.receiver.example/mcp`.
Its `_meta` holds only the key, so the digest's `params` has no `_meta`.

The A2A call is a `SendMessage` from an outside
agent with a permit and a deal step (the request R1 of Part 11 Annex A.2), to the endpoint `https://agents.receiver.example/a2a/v1` with the tenant `sales`:
the KB-JWT is on the permit, so the last line of its call base is the digest of the key as sent (4.2-05), and the
entry keeps `steps`.

The proof of the HTTP call, as a person reads it and as software reads it:

<!-- begin example present: made by spec/examples-in-text.mjs; never edit by hand -->

**As a person reads it.**

| Field | Value |
| --- | --- |
| Shown with | the Business Key, in the `OBT-Key` field |
| Signed with | the holder key of the Business Key (`ES256`) |
| For | https://api.receiver.example |
| Made at | 14 January 2027, 10:00 UTC |
| Nonce | `9WFBdpevU80zR1CYdIE-Eg` |
| Over the key as shown | `sha256:QMz4UhZO…` |
| Over this call | `sha256:ZQ6ZG7aQ…`: the method, the address and the fields of clause 4.2 |

**As software reads it** (the KB-JWT of the HTTP call, its header and its payload; from `present-v0/example.json`).

```json fold
{
  "header": {
    "typ": "kb+jwt",
    "alg": "ES256"
  },
  "payload": {
    "iat": 1799920800,
    "aud": "https://api.receiver.example",
    "nonce": "9WFBdpevU80zR1CYdIE-Eg",
    "sd_hash": "QMz4UhZOQ-tVU6PKO9bAJo4JvJzMnv_HAOm5A6RpyhA",
    "obt": {
      "call": "sha256:ZQ6ZG7aQ8zABlpEkcJX6GqLG5W1k8XxelVG6b6hoa0w"
    }
  }
}
```

<!-- end example present -->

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
- [12] IETF RFC 9111: HTTP Caching.
- [13] WHATWG Fetch Standard (latest version, https://fetch.spec.whatwg.org/): the CORS protocol.

## History

| Version | Date | Change |
| --- | --- | --- |
| outline | 3 December 2026 | The agent model of Part 2: a call is signed with the business's key, or shown with an outside agent's Agent Permit, and holds no limit or amount. A2A carries the proof and the deal steps of Part 11 in an extension and its typed metadata. A stream of small payments uses Present once, at its start. |
| outline | 3 December 2026 | The key binding proves that the caller holds the Business Key's holder key, or the key its Agent Permit names. |
| working minimum | 4 December 2026 | The proof is the KB-JWT of RFC 9901 with one more claim, `obt_call`, the digest of the call: one signature for who calls, for whom, now and what. Normative requirements `OBT-PRS-*`: the members (4.1), the call digest for HTTP, MCP and A2A (4.2), the receiver's nonce (4.3), the three bindings (clause 5), the receiver's check and its refusal codes (clause 6). The rest stays an outline, with what later versions settle (clause 9). |
| working minimum | 4 December 2026 | A call cannot be moved between receivers on one origin or tenant. For MCP over HTTP and for A2A, `aud` is the endpoint URL (4.1-04), and the A2A digest covers the whole `SendMessageRequest`, including its `tenant` and `configuration` (4.2-04). A stdio receiver id is `stdio:` and 128 random bits, never an https id (5.2-02). The MCP digest keeps the deal steps (4.2-03). A new last line covers the key when the KB-JWT is on the permit (4.2-05). An MCP or A2A request is I-JSON, or refused (6-01). No base64url value has padding (4.2-01, 4.2-02), and an emptied A2A entry stays (4.2-04). A refusal carries a `WWW-Authenticate` challenge over HTTP (5.1-03) and a `google.rpc.ErrorInfo` detail over A2A (5.3-04). Every OBT field appears once and is never empty, `OBT-Deal` too (5.1-01). Modal verbs terminology, and each duty written with "shall". New clause 9 (security). Annex A and `present-v0/example.json`, made by `make-example.mjs`, work one call of each binding through the digest. Version 0 has no reference code or vectors for Present (clause 1). |
| working minimum | 5 December 2026 | The parts file of Part 11 clause 8.8 travels with the `deliver` it serves. Over HTTP it is the request's content (5.1-05); over MCP and A2A it goes in a member `parts` beside `steps` (5.2-04, 5.3-05). Each is inside the call digest already. No call base changes. |
| working minimum | 5 December 2026 | 4.1-04: a receiver id has one written form, and an A2A one is the agent interface's `url`. 4.2-02: the HTTP call base has a line for `OBT-Deal`. 4.2-04: over A2A's HTTP+JSON binding, `tenant` comes from the request's path. 6-01: each number written as JCS writes it; a call asks no act of its own. A call carries at most one `deliver` with `parts`. Annex A follows. |
| v1 working draft | 7 December 2026 | The door, a draft; its rows bind a receiver that serves a door file, and a receiver with none answers as version 0 does. One door file and one `https` door where a business takes steps of version 1 (`POST`, at most 8 in a call, a call with more refused whole with `bad_form`; the same cap over MCP and A2A, 5.2-05, 5.3-06) and lets a business with no server collect them (`GET` with `OBT-Deal`: only the steps sent to the caller, at most 8 in an answer, the oldest first, with the member `more` when there are more, a `GET` with `OBT-Step` or with no `OBT-Deal` refused with `bad_form`, no standing step and nothing over MCP or A2A collected, a step of another business or deal refused by the collector with `not_from_door`, `Cache-Control: no-store`, the same empty list to a caller that is no party and for a deal the door does not hold, a permit without the act `got` refused with `bad_permit`; the collector gives its got notes and its refusals in its next call, the door checks each note (its signer, its business, its `at` within 300 seconds of a time it gave the step) and names a refused one in `OBT-Got-Problem` without failing the call; the collector's `OBT-Step-Problem` is a hint only; 5.1-08, 5.1-09). The answer to a call with steps: a got note for each step the receiver took (`OBT-Got`, only for a step the receiver took; a refused step, a late one included, is not taken, gets none, and is kept with its arrival time), and each refused step with its code and the word `again` or `final` (`OBT-Step-Problem`); 200, or 422 with `bad_step` when a step was refused and the presentation is good; the MCP and A2A forms of the answer (5.2-05, 5.3-06, the member `word`). 6-01 (5): read step by step; a receiver takes a step only in a call of the business that signed it (`not_from_caller`), checked after the step's form and before a step it holds; a standing step last. The door file (`obt-door+jwt` at `/.well-known/obt-door`, 5.4-02 to 5.4-04): at most 65 536 bytes, signed with the holder key only; where the door and the Business Key are, the standing steps and what each prices, and the versions, kinds and bindings the business takes (1 or more of each); a host is a name, and one place has one text; the newest file wins (`door_replaced`) and is read again before the first step of a deal. Fetch rules for every URL a reader that takes version 1 fetches, no redirect, and the name rule as a should for a reader of version 0 only (5.4-05). The receiver's rows 6-04 to 6-08: steps in order, each by itself, and a standing step that its seller carries refused after clause 9 (`not_for_us`), one that another business carries refused `not_from_caller`; a held step answered again only in a call of its signer; the same step again, or twice in one call, the same answer; a refused or late step is checked again; a session's deal lets no call in. Clause 1: the door file has draft reference code and vectors. Clause 9: the threats of the door. |
| working minimum | 7 December 2026 | Clause 1: Present has reference code and test vectors (Part 6 clause 6.8). They cover the check of a call (`present.mjs`), the answer to a call with steps (`receive.mjs`) and, as a version 1 draft, the collection of steps (`collect.mjs`). Clause 10 drops the line on reference code and vectors. |
| working minimum | 7 December 2026 | 6-01 (2): the Business Key's check makes every step but the key binding. A key result that says `valid` and is not complete for another step is `bad_key`, and the caller may call again. 6-01 (3) and 4.2-05: the KB-JWT's header and a presentation "as sent" are the shared rules of Part 3 clause 8.3. |
| working minimum | 7 December 2026 | Annex A: the HTTP call's proof as a card and as JSON. `spec/examples-in-text.mjs` makes it from the example files, so it never drifts from them. |
| working minimum | 7 December 2026 | Clause 3, A2A: the receiver checks each deal step it carries. It no longer "takes" a step "as binding the business": whether a step binds is for the law of the deal (Part 11, OBT-TRM-4-05). |
| working minimum | 7 December 2026 | 6-01 [SEC]: a receiver reads no network for a call whose proof of possession fails: (3) with the `cnf` key as the credential states it comes before (2), and its signature check again with the key (2) read; the one read that stays (the permits' status list a business with a valid key names). 6-02: the order of the codes is (1), (3), (2), (4), (5); a key or a permit that cannot be read, or states no `cnf` key, is `bad_binding`. |
| working minimum | 7 December 2026 | 5.1-08 and 5.1-09 (version 1, draft): a collection answer carries `permits`, the permits its steps name, each once; the caller checks a step with its permit from there or from what it holds, else `no_permit`; a permit no step names is not read. |
| working minimum | 8 December 2026 | 6-06: a step refused in a call of its signer also gets its refusal note (Part 11 OBT-TRM-7-16). |
| working minimum | 8 December 2026 | 6-09 (new, version 1 draft): a receiver that serves a door file refuses, with `not_taken` (`final`), every step whose version or kind its `takes` does not name, not only a first step. 6-06 names the code and its refusal note. |
| working minimum | 8 December 2026 | 5.1-08 and 5.1-09: `permits` holds only permits the door holds, with no KB-JWT and at most 65 536 characters each. A step whose permit the door does not hold is given all the same. The collector checks a named permit with its own record's first, then the answer's. A permit whose check fails is neither (`no_permit`). Of two texts with one digest, the first is read. |
| working minimum | 8 December 2026 | 5.1-06, 5.2-05, 5.3-06: a door's answer carries the refusal notes of 6-06, in the HTTP field `OBT-Refused` beside `OBT-Got`, and in `refused` beside `got` over MCP and A2A. |
| working minimum | 8 December 2026 | 6-07: a step refused for good with a refusal note stays refused and gets the same note again (a sender never holds both a final refusal note and a got note of one step). 6-09: read after 6-01 (5) and 6-07, before the step's check; a standing step skips `takes`. |
| working minimum | 8 December 2026 | 4.3-04 and 4.3-05: a nonce the receiver checks by an HMAC over its time, so it keeps only the used ones; no nonce is dropped before its 300 seconds, and a full store refuses the call. A store of given nonces fills with every call, so a flood of calls could push out an honest caller's nonce. |
| working minimum | 8 December 2026 | 5.4-02, 5.4-04 and the `takes` member (version 1 draft): a host serves the door file of each of its keys at `/.well-known/obt-door?from=<key digest>`, and a reader checks the file's `from`. A reader ignores a `takes` value it does not know, so a later version adds one without breaking it. `takes.types` (optional) names the credential types a receiver takes, the version 0 types when absent. |
| working minimum | 8 December 2026 | 4.3-04: a nonce whose time is after the receiver's clock is refused. 5.4-04: a door file of another key than asked is `not_the_door_asked`. A `takes` with no known value in a list is `takes_nothing`. |
| working minimum | 8 December 2026 | `takes` names may hold digits (`a2a`). 4.3-04: a replaced key takes a nonce for not more than 300 seconds. 6-03: a nonce is spent only by a call whose signature and audience pass, so a caller with no key cannot fill the store, and a refused nonce is not spent. |
| working minimum | 8 December 2026 | 6-03: a nonce is spent only once the call's Business Key also chains to the OBT issuer list (no network read), so a self-made key cannot fill the store either. |
| working minimum | 8 December 2026 | 6-02: a call whose Business Key no listed issuer sealed gets `bad_key` before its nonce is read, as 6-03 spends no nonce for it. The reference code asks the receiver's `keySealed` once the signature and audience hold. |
| working minimum | 8 December 2026 | 4.3-03 to 4.3-05 say "spent" (6-03), not "used": a nonce in a call refused before 6-03 spends it may still be taken. 5.1-07: a 422 answer also carries `OBT-Refused` when a step was refused with a refusal note. |
| working minimum | 8 December 2026 | 5.1-10 (new, version 1 draft): a cancel note at a door, sent as a POST with `OBT-Cancel` and no presentation. The answer is 200 with the receiver's got note, or 422 with a code and its word. `not_verified` is a single answer for every case that would tell whose keys the receiver holds. `takes.kinds` may name `cancel` after the kinds of step. MCP and A2A stay [open]. |
| working minimum | 8 December 2026 | 4.4 (new, version 1 draft): what a receiver needs, an ask of the members a holder may hide. It is given with every nonce and in the door file's `takes.needs`. `member_not_shown` (6-02: after (2) and (3)), which a caller reads with the ask that comes with the refusal's new nonce. Four rules: no requirement not stated, asks only for what is used, the business decides what is shown, a door file's ask bounds an answer's. |
| working minimum | 9 December 2026 | 5.4, the door file's `takes`: a reader ignores a member it does not know (only one the door itself holds a call to; a member only a reader can obey appears only in a door file whose `versions` all have it), so `needs` breaks no older reader. The payload and `standing` stay exact. |
| working minimum | 9 December 2026 | 4.4-01: a reader of an ask, or of a door file's `takes.needs`, ignores a name it does not know (the door refuses a call that does not show it) and holds the ask to the form of every version. A receiver's own ask stays a list of the members this version knows. |
| working minimum | 11 December 2026 | 4.1-03 and 4.2-01, and the version 1 draft 5.4-04: the call proof holds the call digest as `obt.call`, its KB-JWT closed to the four claims of RFC 9901 and `obt`. A proof that names the call another way is `call_changed`. A door file holds `iat` and `exp` at its top level and its other members in `obt` (Part 0 clause 9.1). |
| working minimum | 11 December 2026 | 6-01 (3), 6-02, 6-03: the form of a call's proof (4.1-03) is checked as soon as the KB-JWT's signature holds, before its audience and its nonce. A KB-JWT in another form is `call_changed` at row (3), spends no nonce and is not told of an asked member. A proof in its form that names another call stays `call_changed` at row (4), after its nonce. A refusal names the row that refused. |
| working minimum | 12 December 2026 | Editorial: each open point names its kind (design, waits, build or country; Part 0). |
| working minimum | 13 December 2026 | Editorial: 6-07 says "Version 1 (draft)" once, at its start (a second label stood inside the row, which is a draft as a whole). |
| working minimum | 13 December 2026 | 6-01 (1): the request of an MCP or A2A call nests at most 64 arrays and objects deep (a checker had the limit; the row did not say it). |
| working minimum | 13 December 2026 | 4.1-03: a `call` not in the form of a call digest is refused with the form of the proof, at 6-01 (3), and spends no nonce (a checker did so; the row did not say it). |
| working minimum | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: the door file's `takes` names the members a caller's key needs to show (no "must"); clause 1 names checks 6-01 (3) and (4); 4.4-03 and 6-06 say "can pass" for a possibility. |
| v0 working draft | 13 December 2026 | Editorial: a paragraph of clause 5.2 that the plain-words pass left twice is there once. |
| working minimum | 13 December 2026 | Editorial: the status line names a status of Part 9 OBT-GOV-7-04 (public working draft); a working minimum is one. |
| working minimum | 15 December 2026 | 5.1-03: a refusal gives its code and its word in `OBT-Problem` (`bad_key;again`). Its status is 400 for a request not in its form and 401 when the call holds no proof that passes. It is 403 when the receiver refuses the key or the permit, 503 when its own read failed, and 422 for a refused step. Only a 401 carries the challenge `OBT`, beside the challenges of other schemes, and the open point says what the scheme's registration takes. 6-02: the word of each code (`no_presentation` is `again`); 6-01 (2) points to it. 5.1-07, 5.2-03 and 5.3-04 name the receiver. 5.2-03 and 5.3-04 carry the word, and A2A over HTTP+JSON takes the status of 5.1-03. 4.3-06 (new): `no-store` on every answer that carries a nonce (RFC 9110 clause 16.4.2). 5.1-11 (new): calls from web pages of other origins (CORS), refusals included. NOTEs 2, 5 and 6 and references [12] and [13] are new; clauses 7, 8 and 9 follow. |
| working minimum | 16 December 2026 | 5.1-03: a refused key or permit is a 403 whatever its word, and no refusal has a 5xx status. The 503 for a failed read by the receiver itself is gone: a caller can make that read fail, and a 5xx tells proxies and alarms that the receiver is down. NOTE 6 and clause 7 follow. 6-02: a key or a permit that the receiver's check read as cancelled (a status of 1, or a cancel note) gets the word `final`, not `again`: it is never valid again. 6-02 also gives `final` to a permit that names another Business Key, or whose key names no holder key the permit check can use. Every other `do_not_rely` (a status not read, a step not made) stays `again`. 5.1-11: `*` covers the CORS field names only when the request's credentials mode is not `include`, and never `Authorization`. Clause 8: one row changed (HTTP code that sends a request again after a 401) and two new (a caller that makes the receiver's read fail; a caller that calls again with a cancelled key or permit). |
| working minimum | 17 December 2026 | 4.3-06: `no-store` on every HTTP answer to a request that carries an OBT field or a presentation, not only on an answer with a nonce. 5.1-03: the 403 also for a key that no listed issuer sealed; why 422 for a refused step; a 431 of the HTTP layer carries no nonce. 5.2-03: over Streamable HTTP, the error has the status 200 and no challenge. 5.3-04: over JSON-RPC, the status 200; over HTTP+JSON, the google.rpc.Code of each status. 6-02: `bad_binding` is `again` when only the KB-JWT's `iat` is more than 300 seconds before the receiver's clock. An `iat` more than 300 seconds after it, or more than 300 seconds before the receiver gave the nonce that the KB-JWT names, is `final`: a call made again has the same clock. A read of that time that fails, or that gives a time after the receiver's clock, leaves `again`. Clause 8 says when a caller whose clock is behind gets `again`, and when a receiver that reads the time at which it gave the nonce, and finds it not after its own clock, answers `final`. Plain words in 5.1-11, NOTEs 5 and 6, 6-02 and clause 8. |
| working minimum | 17 December 2026 | 6-03: a Business Key whose seal certificate began before a withdrawal of the service that vouches for it (Part 5 OBT-REG-6-04) does not reach the OBT issuer list for a nonce. A call under it spends none. |
| working minimum | 18 December 2026 | 6-03: a key that is `issuer_withdrawn` (Part 1 OBT-KEY-8-02) is named beside the chain step and not in it, as Part 6 reads the two steps. 6-02 and 6-03 name it beside a key that no listed issuer sealed: it is refused `bad_key` before its nonce is read, and spends none. A nonce is spent in the same cases as before. |
| working minimum | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| working minimum | 20 December 2026 | 5.1-12 and 5.1-13 (new, version 1 draft): a receiver that serves a door can send the business a copy of what it says about a step that a permit of the business signed or took (Part 2 5.8). It copies a got note or a refusal note it gives, and a got note it takes from a collector under the call's permit that passed its check. A copy is a `POST` with no content, no KB-JWT and no nonce. Of the OBT fields it carries exactly the step, the note, the Business Key that the note's (or the step's) `from` names, the receiver's permit when its key signed, and, when its door file names one, its door in the new field `OBT-Door`, within the sizes of 5.1-02. `OBT-Door` holds the door's URL as the door file gives it. Each note goes in one copy, sent again only after a failed connection, 408, 429 or 5xx, at most 3 times within an hour. After any other answer that is not 204, no copy goes for that permit for 24 hours. A receiver sends at most 60 copies an hour for one permit of steps whose signature it verified, and 60 more of steps it refused before it read the signature. It holds at most 4 open to one host. Over all permits, it sends at most 60 copies an hour to a host that answered no copy with 204 in the last 24 hours, so that permits signed to name another's address cannot make receivers flood it. It sends a copy as 5.4-05 says a reader fetches, and only for a permit that passed its check. |
| working minimum | 20 December 2026 | Editorial: plainer words in the text added since 18 December 2026; no rule changed. |
| working minimum | 28 December 2026 | 5.1-12, a new duty: the receiver shall read the answer to a copy only as 5.1-13 says, and nothing else that it does shall depend on that answer. It said that the answer changes nothing at the receiver, which is not so under 5.1-13. |
