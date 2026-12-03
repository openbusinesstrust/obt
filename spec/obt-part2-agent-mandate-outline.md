# OBT Part 2: Agent Mandate (outline)

**Version:** outline, 28 November 2026 · **Status:** informative, not normative · **Editor:** LJ (Tytle)

## 1 What it is

A signed statement that one AI agent may act for one business: for these acts, up to these amounts, until this date.
The business signs it, or its issuer signs it on the business's approval. The agent holds the key it names, so only
that agent can use it.

```
Business Key (Part 1)            Agent Mandate (Part 2)                  Present (Part 4)
"who the business is"   ──▶      "this agent may act for it:     ──▶     "this call comes from that agent,
 held by the business             these acts, these limits,               now, for this receiver"
                                   until this date"
                                   held by the agent
```

## 2 Why it is useful

- **A seller or an API can tell who pays.** Today an agent's call carries an API key or an OAuth token. Neither says
  which business stands behind the agent, nor what it may spend. A mandate says both, in a form anyone can check.
- **Limits a business sets once, enforced everywhere.** "Quote and invoice, at most €1 500 per document, €2 000 per
  month, until 31 March": every checker reads the same limits. Tytle's MCP server enforces them today from the
  Connected apps card; a mandate carries them to other services.
- **Cancel at once.** The business disconnects the app; the status list cancels the mandate; every checker sees it on
  its next status fetch, without being told.
- **An invoice an agent made can be traced to the business's approval.** The receipt (Part 3 `made_by`) names the app;
  the mandate proves the business allowed it, for that amount, at that time.
- **It meets what the EU asks of agent acts.** The European Business Wallet proposal asks for a "valid, auditable and
  revocable authorisation"; the AI Act's transparency rules ask that an agent can say whom it acts for. A mandate is
  that authorisation, in the EU wallet format.

## 3 Where it is used

| Context | Who shows it | Who checks it | What the check answers |
| --- | --- | --- | --- |
| A paid MCP tool call or API call (Tytle's VAT API, a supplier's catalogue) | The buyer's agent, inside OBT Present | The API | Which business pays, and whether this call is inside its limits |
| An agent checkout (UCP, a web shop's agent endpoint) | The buyer's agent | The seller's checkout | That a real, checked business buys, so the seller's invoice can apply reverse charge to it |
| Agent-to-agent orders (A2A) | Each agent | The other agent | That the order binds the business, inside its limits |
| An invoice an agent issued for its business | The issuing agent (its signature on the document) | The buyer, an auditor, a financier | That the business allowed this agent to issue this document, at its time, for its total |
| A payment an agent starts (x402, MPP, a bank's agent API) | The agent | The payment service | That the business allowed this payment kind and amount |

## 4 What it states

From the first notes on the formats:

- the issuer (`iss`, `iss_reg_id`), the type (`vct` = `https://openbusinesstrust.eu/vct/mandate/v0`), the technical
  dates (`iat`, `nbf`, `exp`) and the mandate's own dates (`adm_nbf`, `adm_exp`);
- the agent's key (`cnf`): the agent is the subject and the holder;
- the agent (`agent.app`, `agent.client_id`: the connected app, from its sign-in token);
- the business it acts for, by its Business Key (`subAttrs[].sub_id`: the key digest of Part 1 clause 6.4) and the facts the checker
  needs from it (country, legal form; the tax id only when shown);
- the acts (`quote`, `issue_invoice`, `send_invoice`, `buy`, `pay`, `sign`: a closed list);
- the limits, optional (per document, per month, currency, counterparties); none by default (decided 9 November 2026);
- the same mandate in the words of the EU e-mandate (TS12: start and end date, reference number, purpose);
- how the business approved it (`approval.how`, `approval.time`), and its status entry.

## 5 How a checker reads it

1. The seal or the business's signature, and its status.
2. Now is inside `adm_nbf` to `adm_exp`. For a document, the receipt's `iat` is, not now (`gobl-binding.md` 5).
3. The act asked for is in `acts`; the amount is inside `limits`, in the same currency (no exchange rate).
4. The Business Key whose digest is `sub_id` is valid too (Part 1 clause 8.2).
5. In a call: the key binding is signed by the `cnf` key, for this receiver, with this receiver's nonce (Part 4).

## 6 Built on

| Standard | What it gives |
| --- | --- |
| SD-JWT VC, ETSI TS 119 472-1 and -2, HAIP 1.0 | The format; the subject holds the key and signs the key binding |
| The EUDI e-mandate (TS12) | The mandate's words (dates, reference, purpose); its text says it may be extended to agentic commerce |
| Delegate SD-JWT (IETF OAuth draft) | A delegation chain from the business's key to the agent's key (documentation plan item D3) |
| eIDAS Annex VI | "Powers and mandates to represent" as a qualified attribute: the later, qualified version |
| Token Status List | Cancel at once, without the issuer being asked about the mandate being checked |

## 7 What the normative text settles

- Who signs: the business's own holder key (a delegation from its Business Key), or the issuer on the business's
  approval. The shape has the issuer sign; a delegation from the business's key needs no issuer in the loop.
- The closed list of acts, and which acts a qualified mandate needs (signing for a company: eIDAS Annex VI item 9 and a
  QTSP, version 0.5).
- How limits count across checkers (a per-month limit needs one counter; a checker sees only its own calls), and so
  which limits are the issuer's to enforce and which a checker reads only as a cap.
- The mapping table to the TS12 e-mandate and to the other agent-mandate drafts (Part 0 axiom C3).

## 8 Edge cases

| Case | Answer |
| --- | --- |
| The agent keeps its key after the mandate ends | The mandate's dates and status govern; a document dated after `adm_exp` is refused (`gobl-binding.md` 5) |
| One agent serves many businesses | One mandate per business; the agent shows the one for the business it acts for now |
| An employee connects an agent for a company | Version 0 states who approved it (the logged-in owner). Who may sign for the company needs a qualified source (version 0.5) |
| A limit in another currency than the document | Refused; no exchange rate is used (decided 18 November 2026) |
| The business's key is cancelled | Every mandate that names it fails step 4, without a change to the mandate |
