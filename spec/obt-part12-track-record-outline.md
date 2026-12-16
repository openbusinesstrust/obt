# OBT Part 12: Track Record (outline)

**Version:** outline, 13 December 2026 · **Status:** public working draft, open for comment; an outline, informative, not normative · **Editor:** LJ (Tytle)

**Future:** a working minimum, to be completed with discussion groups.

## 1 What it is

A Track Record is a short list of counted facts about the sales of one business, each with its period and its source.
An issuer counts them from documents that OBT already makes. These are the receipts it sealed for that business
(Part 3) and, when the two sides used them, the signed steps of their deals (Part 11). The business holds the record
and shows it, or a part of it, to anyone it chooses.

A Business Key says who a business is, and a receipt says that one invoice is right. Neither says how the business
performs. A Track Record says what its sealed documents show and nothing more. It is not a rating and holds no opinion
(Part 0, principle B2: facts, never ratings).

```
Track Record of the business in key obt-key:sha256:...      period: 1 December 2026 to 30 November 2027
  invoices sealed                 at least 20               source: the issuer's receipts
  different buyers                at least 10               source: the buyers' VAT numbers, each valid in VIES
  buyers that came back           at least 4
  invoices corrected or cancelled at most 5 in 100
  delivered by the agreed date    at least 90 in 100        source: deal steps (Part 11), 14 invoices
```

## 2 Why it is useful

- **A buyer's agent can choose a seller by facts.** Its private mandate (Part 2) holds its own rule, such as "at least
  10 different buyers and at least 90 in 100 delivered by the agreed date". The software checks the record against the
  rule. No person and no list scores the seller.
- **Each count rests on sealed invoices.** Each counted sale is an invoice the tax law governs, with a receipt. Where
  the country reports invoices to its tax authority and the report came first, the receipt says so (Part 3). A made-up
  sale is a made-up invoice, a tax act of its own. A count does not show that a sale was real: two businesses that
  invoice each other on purpose are counted. The record counts different buyers, each with a VAT number that the
  register said was valid when the receipt was sealed. Many sales to one friend therefore count as one buyer.
- **The seller cannot leave out a bad sale this issuer sealed.** The issuer counts every receipt it sealed for the
  business in the period. A sale it sealed no receipt for is not in the record. The record names the issuer that
  counted it (clause 8: a business with more than one issuer).
- **The list of clients stays private.** The record holds counts and names no buyer and no invoice.
- **A star rating adds nothing to it.** A review is an opinion that anyone can write. A returning buyer is a fact that
  only a second invoice, sealed with its receipt, makes.

## 3 The facts

| Fact | Counted from | Needs |
| --- | --- | --- |
| Invoices sealed in the period | The issuer's receipts for the business (Part 3) | Receipts |
| Different buyers | The buyers of those receipts, told apart by VAT number in the issuer's own records. A buyer counts when the receipt's `buyer_vat_number` check says `valid` (Part 3 clause 5.7) | Receipts |
| Buyers that came back | Buyers with invoices in two or more calendar months of the period | Receipts |
| Invoices corrected | Receipts of credit notes that name an invoice of the period | Receipts |
| Invoices cancelled | Receipts whose status is `invalid` (Part 3 clause 9.2) | Receipts |
| Deals delivered by the agreed date | A `deliver` step the buyer got at or before the deal's agreed `deliver_by` (Part 11 OBT-TRM-8.7-03). **[open: design]**: how the issuer counts it comes with this part's normative text. The seller does not hold the time the buyer got its `deliver`, nor always the time of the agreement | Deal steps |
| Days from the agreement to the delivery | The times of the agreement (Part 11 clause 8.3) and of the `deliver` step. **[open: design]**: which times the issuer counts comes with this part's normative text. The agreement's time is when its receiver got the step that made it (Part 11 OBT-TRM-8.3-03), and the seller does not always hold that time | Deal steps |
| Deliveries that the buyer confirmed | A `confirm` step of the buyer that answers the `deliver` step | Deal steps |

A part of a delivery (Part 11 clause 8.8) counts in no Track Record in version 0, for the seller or for a
subcontractor. **[open: design]**: whether, and for whom, a later version counts it.

The first five facts come from version 0 receipts. The last three come from two kinds of step and one member of
Part 11 version 0 (clause 8.7):

- `deliver`: the seller states that it delivered what the agreement names. It answers the step that made the
  agreement.
- `confirm`: the buyer states that it received what the `deliver` step states. (The word "accept" is taken: an
  `accept` step takes the terms of a proposal.)
- `deliver_by`: a date, as a plain member of a `quote`, `offer` or `order`. A checker reads no clause of the terms
  document (Part 11 OBT-TRM-4-01), so the agreed date is a member, or the record does not count it.

## 4 How it is made and shown

1. The business asks its issuer for a record. The issuer makes none unless it is asked.
2. The issuer counts the facts of clause 3 over one period, from its own receipts and from the deal steps the business
   gives it. It checks each step as Part 11 clause 9 says. Each fact from deal steps states how many of the period's
   invoices its deals cover. A business that gives only its good deals therefore shows a small cover.
3. It seals the record as a credential of the same family as the Business Key: the same format, the same seal, a
   status entry, a short life.
4. Each fact is a separate part that the business can show or keep (selective disclosure). A count is stated as a
   floor or a ceiling ("at least 10", "at most 5 in 100"). That way the business shows that it passes a rule without
   showing its exact numbers.
5. The business shows the record with its key, inside a call (Part 4) or in a deal.

## 5 How a reader uses it

1. It checks the record as it checks a Business Key: the seal, the issuer on the OBT issuer list, the status and the
   dates. It also checks that the record is of the business whose key signs the call.
2. It reads the facts that are shown, with the period and the source of each.
3. It applies its own rule. OBT gives no rule, no threshold and no result.

## 6 What it never is

- **Not a rating and not a score.** No part of OBT turns the facts into a single number, a rank, a band or stars. No
  OBT list sorts or filters businesses by them.
- **Not a statement on quality.** It says that a delivery was made, when, and whether the buyer confirmed it. It does
  not say that the work was good.
- **Not a payment record.** A deal step is no proof of payment and OBT moves no money (Part 11 OBT-TRM-4-02). The
  record states no fact about who paid, when, or how much.
- **Not a record about a buyer.** It counts the sales of the business that asks for it and states nothing about any
  one of its buyers.
- **Not a duty.** A business with no record is one that shows none. Having no record is not a bad fact.

## 7 Built on

| Part or standard | What it gives |
| --- | --- |
| Part 1 (Business Key) | Who the business is; the key the record is bound to; the credential format and its selective disclosure |
| Part 3 (Compliance Receipt) | The counted sales: one receipt per invoice or credit note, with the buyer's checked VAT number and a status |
| Part 11 (Signed Terms) | The agreement and its time; the two new kinds of step |
| Part 2 (Agent Permit) | Where the reader's rule lives: in its private mandate, never in a credential |
| RFC 9901 (SD-JWT) | One disclosure per fact |

## 8 What the normative text settles

- The exact list of facts, the form of each (a floor, a ceiling, the steps between two floors) and its requirement id.
- The period: its length, and how old a record may be when it is shown.
- What a late or a missing `confirm` means for a count (the two kinds of step themselves are in Part 11 clause 8.7).
- A buyer that disputes a delivery: a third kind of step, or no `confirm`.
- A business with receipts from more than one issuer: one record per issuer, and how a reader adds them without
  counting a buyer twice.
- Deals the business does not give: whether an invoice that names a deal with no `deliver` step counts as not
  delivered by the agreed date, or only lowers the cover of clause 4.
- The data of two services: the record is made from the receipts an issuer sealed, and an issuer of attestations keeps
  the data of each of its services apart and does not combine them (eIDAS, Art. 45h). Whether the record is a part of
  the receipt service, or is made only from what the business itself presents, is settled with the normative text.
- A later version: a zero-knowledge proof over the field form of Part 11 Annex D (its commitment comes with a later
  part), so the business proves a count without any issuer reading its deal steps. No zero-knowledge proof is part of
  version 0 (Part 1, Part 8 T10).
- The privacy assessment of Part 8 for this credential: a sole trader is a person.

## 9 Edge cases

| Case | Answer |
| --- | --- |
| A new business | No record, or one with small counts. Its Business Key still states its dated registration facts. A buyer can start with a small order |
| Two businesses invoice each other to raise their counts | Each such invoice is reported and taxed. Each of the two counts as one buyer for the other, whatever the number of invoices |
| A business sells only to consumers | The first, fourth and fifth facts are counted. A consumer has no VAT number, so "different buyers" and "buyers that came back" are not counted, and the record says so |
| A deal with no Signed Terms | Its invoice counts in the first five facts, not in the last three. Their source line says how many of the period's invoices they cover |
| The buyer never sends a `confirm` | The delivery counts as made and as not confirmed. It is not counted against the seller |
| A credit note that corrects a price by agreement | It counts as a corrected invoice. The record gives the count, not a reason |
| A reader asks for the names of the buyers | Not given: the record holds none |

## History

| Version | Date | Change |
| --- | --- | --- |
| outline | 4 December 2026 | First outline: counted facts from receipts and deal steps, and no rating. Two planned kinds of step, `deliver` and `confirm`, and a member `deliver_by`. |
| outline | 4 December 2026 | Claims made exact: a returning buyer is a second invoice sealed with its receipt; a counted sale is an invoice the tax law governs, reported where the country reports it; a bad sale is in the record when this issuer sealed it; cover is counted in invoices; a seller to consumers has no count of buyers that came back. |
| outline | 4 December 2026 | The kinds `deliver` and `confirm` and the member `deliver_by` are in Part 11 version 0 (clause 8.7); a delivery is in time by the buyer's receive time. The working-minimum mark. |
| outline | 4 December 2026 | Clause 2: the receipt says that an invoice was reported only when the report came before the receipt (Part 3). |
| outline | 4 December 2026 | Clause 3: counting a delivery by the agreed date from the seller's steps alone is marked open. |
| outline | 5 December 2026 | Clause 3: a part of a delivery (Part 11 clause 8.8) counts in no Track Record in version 0; open for later. The days from the agreement to the delivery are marked open: the seller does not always hold the agreement's time. |
| outline | 7 December 2026 | Clause 2: "It is hard to fake" and "often costs real tax" are withdrawn. A count rests on sealed invoices and does not show that a sale was real; two businesses that invoice each other on purpose are counted. |
| outline | 12 December 2026 | Editorial: each open point names its kind, one of design, waits, build or country (Part 0). |
| outline | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| outline | 13 December 2026 | Editorial: the status line names a status of Part 9 OBT-GOV-7-04 (public working draft); an outline is one. |
