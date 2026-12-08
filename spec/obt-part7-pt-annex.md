# OBT Part 7, Annex PT: Portugal

**Version:** v0 working draft, 5 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Executive summary

- This annex says how a receipt describes a Portuguese invoice.
- It maps AT's document kinds to the EU codes, and AT's 33 exemption codes to the EU VAT categories.
- It fixes the keeping period (10 calendar years), the national currency (€), the regions (mainland, Azores,
  Madeira) and the withholding codes.
- It names what the `pt` blocks of a receipt hold, and nothing else.
- For a Business Key (Part 1), it names the national source of a Portuguese business's facts, and says that a
  company's register number is its tax number.
- For a session (Part 11 clause 12), it says, for information, what Portuguese law asks of its invoices (clause 7).

## 1 Scope

This annex fills, for Portugal, the slots that Part 7 lists (`obt-part7-country-annexes.md`, clause 5); its twin
passes the schema of every country's twin (OBT-ANX-4-02). Clauses 1 to 5 and Annexes A to D apply to a receipt whose
governing State (Part 3 clause 3.1, Directive Art. 219a) is Portugal: in version 0, a seller established in Portugal
that issues through certified invoicing software, selected by `seller.country` = `PT`. Clause 6 applies to a Business
Key (Part 1) whose `business.country` is `PT`. Clause 7 is informative: the invoices of a session (Part 11 clause 12)
under Portuguese invoicing rules.

| Id | Requirement |
| --- | --- |
| OBT-PT-1-01 | The national currency is the euro: `vat_national`, when Part 3 clause 5.3-09 requires it, is in euro (CIVA Art. 16.º n.º 8 and 9 fix the rate). |
| OBT-PT-1-02 | The keeping period is the 10 calendar years after the year of the document (CIVA Art. 52.º n.º 1: "durante os 10 anos civis subsequentes"). So `exp` = 1 January of the year of `document.issue_date` + 11, 00:00:00 UTC. A longer period of Art. 52.º n.º 2 (capital goods) is not covered; the type metadata says that after `exp` the invoice alone counts. |
| OBT-PT-1-03 | Portugal's report is the entry with `to` = `PT-AT` and `regime` = `PT-EFATURA`: the communication of the elements of the document to AT (DL 198/2012 Art. 3.º n.º 1: in real time, by a SAF-T (PT) file or by entry on the Portal das Finanças; the system AT calls e-Fatura). `accepted` means AT received that communication from the certified software and its checks passed. A receipt is made only after that answer (Part 3 clause 7-01). |
| OBT-PT-1-04 | The receipt's Portuguese name is "Comprovativo OBT", never "recibo" (a payment receipt). |

## 2 The top-level `pt` block

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| (any other) | - | OBT-PT-2-01 | The block holds only the four members below. |
| `kind` | M | OBT-PT-2-02 | AT's document kind, and it fits `document.type`: FT → 380 or 386 (a prepayment invoice, CIVA Art. 36.º n.º 1 c)); FR → 380; FS → 380; NC → 381; ND → 383. RG (recibo) and the self-billed documents get no receipt in version 0. |
| `kind` = FS | - | OBT-PT-2-03 | `document.simplified` = true exactly for an FS (CIVA Art. 40.º; Directive Arts. 220a, 226b). |
| `atcud` | M | OBT-PT-2-04 | The document's unique code: the series' validation code (8 or more upper-case letters and digits), `-`, the sequence number (Portaria 195/2020). A stamp outside the GOBL digest: a checker compares it with the document. |
| `hash_chars` | M | OBT-PT-2-06 | The four characters of the document's signature printed on it (Portaria 363/2010): base64 characters. |
| `certified_program` | M | OBT-PT-2-07 | AT's number of the certified program that signed the document ("Processado por programa certificado n.º …/AT"): 1 to 6 digits. |
| - | - | OBT-PT-2-05 | Each `report` entry's `to` is `PT-AT`. |

## 3 The `pt` block of a decision

| Id | Requirement |
| --- | --- |
| OBT-PT-3-01 | The block holds only `saft_exemption_code` and `mention`. |
| OBT-PT-3-02 | A decision whose `place_of_supply.country` is PT names its `region`: `mainland`, `azores` or `madeira`. Each region has its own rates (CIVA Art. 18.º n.º 3), and the place-of-supply rules apply between the regions (Art. 6.º n.º 16). This rule, OBT-PT-3-03, OBT-PT-3-10 and OBT-PT-3-11 hold on every receipt, whatever State governs it (OBT-RCP-4-04): a German seller's OSS sale into the Azores names its region and cites Portuguese law in this form. In version 0 a decision placed in the Azores or in Madeira cites CIVA Art. 18.º n.º 3 for its regional rate. It does not cite the act that fixes that rate: Annex A has no code for those acts yet. |
| OBT-PT-3-03 | A Portuguese act in `law` is cited by a code from Annex A of this annex. |
| OBT-PT-3-04 | A decision with no VAT (category Z, E, AE, K, G or O) carries `saft_exemption_code`; a decision with VAT carries none. AT: the code is mandatory whenever the line is exempt or VAT is not charged, and excludes a tax percentage. |
| OBT-PT-3-05 | `saft_exemption_code` is one of the 33 codes of AT's table (*Códigos de Motivo de Isenção*, V4.0 of 18 June 2026). |
| OBT-PT-3-06 | The code goes with the decision's `vat_category` and, when both give one, its `vatex` (Annex B). |
| OBT-PT-3-07 | A code with a start date is used only on a document issued from that date (M35: from 1 July 2026). |
| OBT-PT-3-08 | `mention` is the words AT's table gives for the code, compared after replacing long dashes by `-` and runs of spaces by one. For M19, also the reason AT asks for Lei n.º 10-A/2022 (Ofício-Circulado 30246/2022, point 9). A mention on the receipt is a copy for comparison; the document carries the mention the law requires. For M21, AT's words include «(ou expressão similar)»: the receipt copies the table's words and never judges a similar expression. |
| OBT-PT-3-09 | When the bound document is a CIUS-PT e-invoice (an entry of `document.einvoices`), a checker compares its BT-118 with `vat_category` through Annex C, and its BT-121 with `pt.saft_exemption_code` (CIUS-PT puts AT's code there: "o valor é um alfanumérico (5)"; a VATEX code does not fit). The receipt itself always uses the EN 16931 code. |
| OBT-PT-3-10 | A Portuguese article in `law` is written in one form only: the article number with `.º` (and its inserted-article letter, `36.º-A`), then optionally ` n.º ` and the paragraph, then optionally the alínea with `)` (one letter, or the doubled letter that follows `z)`: `aa)`), then optionally the subalínea in roman numerals with `)`: `18.º n.º 1 c)`, `6.º n.º 6 a) ii)`. An item of CIVA's rate lists is `Lista I verba 2.32` or `Lista II verba 1.4.1`, with its lettered point when the item has them: `Lista I verba 2.5 a)`. Never a word (`Artigo`, `alínea`), a comma, or a sign that looks like `º` (`°`, `o`). Pattern: `national_article_pattern` in `receipt-v0/pt-annex-v0.json`. |
| OBT-PT-3-11 | A decision placed in Portugal whose `basis.rate` is `national_list_item` (OBT-RCP-5.5-19) cites the item in `law`: a `PT-CIVA` entry in the list-item form of OBT-PT-3-10, `Lista I verba 2.27` (building work on a dwelling, materials at most 20 % of the contract), `Lista II verba 1.4.1`, or the lettered point that set the rate (`Lista I verba 2.5 a)`, medicines). Beside it, `law` cites the Directive point the item applies (OBT-RCP-5.5-36): `Annex III(10)` for verba 2.27, `Annex III(3)` for verba 2.5 a), and Art. 105a(3) for an item of Lista II that Annex III does not hold (the rate Portugal applied on 1 January 2021, not lower than 12 %). The item is the receipt's link from the rate to the line of the law that sets it. Pattern: `list_item_pattern` in `receipt-v0/pt-annex-v0.json`. |

**Call-off stock, vouchers and platforms in Portuguese law.** Part 3 says what `law` cites in the Directive for a supply that the
Directive deems, or regards as another supply (clause 5.5, the table after the member table). The table below is its
Portuguese half. It describes; it is no rule of its own: a check cannot see from a receipt that a supply is a
call-off or that a voucher paid for it, and for a platform version 0 adds no rule that pairs Art. 14a with its
Portuguese article.

| The supply | `law` cites, beside the Directive article |
| --- | --- |
| The supply to the customer under call-off stock arrangements («regime de vendas à consignação em transferências intracomunitárias de bens») | `PT-RITI` `7.º-A n.º 4 a)`, with `14.º n.º 1 a)` |
| A transfer of a single-purpose voucher («vale de finalidade única») | `PT-CIVA` `7.º n.º 13` |
| The supply that a supplier who did not issue a single-purpose voucher is deemed to make to its issuer | The article of the supply itself. The CIVA has no words of its own for this supply: AT reads it so (Ofício-Circulado n.º 30208/2019, point III), which is doctrine |
| Goods or services handed over for a multi-purpose voucher («vale de finalidade múltipla») | `PT-CIVA` `7.º n.º 14`, and `16.º n.º 13` for the taxable amount (`16.º n.º 14` or `16.º n.º 15` where one of them sets it) |
| The sale by a platform deemed to be the supplier | `PT-CIVA` `3.º n.º 9` (an imported consignment) or `3.º n.º 10` (goods within the European Union) |
| A Portuguese seller's supply to such a platform: only of an imported consignment, since Art. 14a(2) concerns a seller not established in the Union | `PT-CIVA` `3.º n.º 9`, with `6.º n.º 1` read a contrario (the goods are outside Portugal) |

Three more things of Portuguese law:

- **An expired multi-purpose voucher.** When the holder's right ends and the price is not given back, Portuguese law
  has a supply of services of its own, due on the day the right ends (CIVA Art. 7.º n.º 15 b)). The Directive's
  Art. 30b has no such rule. CIVA Art. 29.º n.º 1 b) asks for an invoice for each supply of services; AT's circular on
  vouchers does not speak of the document. When a document is issued for it, its receipt states an ordinary service,
  and `law` cites `PT-CIVA` `7.º n.º 15 b)`. AT applies the standard rate of Art. 18.º n.º 1 c) to it
  (Ofício-Circulado n.º 30208/2019, point V): that is AT's reading (doctrine), not the words of the law.
- **The end of the call-off stock regime.** When the year ends or a condition ends, the goods count as transferred
  under RITI Art. 7.º n.º 1 (Art. 7.º n.º 4), exempt when the conditions of Art. 14.º n.º 1 c) hold. That is a
  transfer of the seller's own goods, which version 0 does not cover (Part 3 clause 5.4).
- **The supply to a platform under Art. 14a(2).** It is exempt by CIVA Art. 14.º n.º 1 x), AT's code M05. Only a
  seller not established in the European Union makes it (CIVA Art. 3.º n.º 10), so version 0 of this annex, which
  covers a seller established in Portugal, has no receipt for it. (Annex B maps M05 to G alone; this supply would
  be E, with no VATEX code.)

## 4 The `pt` block of `withholding`

The buyer withholds IRS on many services of an individual seller (CIRS Art. 101.º n.º 1); the law decides at payment
("no momento do respetivo pagamento ou colocação à disposição", n.º 8), so the receipt states what was known at issue.

| Id | Requirement |
| --- | --- |
| OBT-PT-4-01 | The block holds no member but `basis` and `waiver`. |
| OBT-PT-4-02 | When `applies` is true, `basis` names the head of CIRS Art. 101.º n.º 1 and `rate` equals its rate: `cirs_101_1_a` 16.5 % (Category B income of Art. 3.º n.º 1 c), and the gains of Art. 9.º n.º 1 b) and c)); `cirs_101_1_b` 23 % (the professional activities of the Art. 151.º table); `cirs_101_1_c` 11.5 % (other Category B income of Art. 3.º n.º 1 b) and n.º 2 g) and i)); `cirs_101_1_d` 20 % (Category B income of a taxpayer under EBF Art. 58.º-A). When `applies` is false, no `basis`. |
| OBT-PT-4-03 | When no withholding applies because of a waiver, `waiver` names the point of CIRS Art. 101.º-B n.º 1: `cirs_101b_1_a` (annual Category B income below the CIVA Art. 53.º limit), `cirs_101b_1_b` (reimbursed expenses), `cirs_101b_1_c` (the Category B income of Art. 3.º n.º 2 c), d), e), f) and h)), `cirs_101b_1_d` (a withholding below €25). The waivers of points a) and b) are used by a mention on the receipt of payment (n.º 2: «Sem retenção, nos termos do n.º 1 do artigo 101.º-B do Código do IRS.»), and the point a) waiver ends the month after the limit is reached (n.º 3 b)); so a payer re-checks at payment. |
| OBT-PT-4-04 | Version 0 sets `withholding` for an individual seller only. A company seller's IRC withholding (CIRC Art. 94.º) is not covered yet. |

## 5 Events the status follows in Portugal

| Event | Status (Part 3 clause 9.7) |
| --- | --- |
| The document is cancelled (anulado) | invalid |
| A credit note (NC) or debit note (ND) corrects it; a correction of the taxable value or the VAT needs a note, not a new invoice (CIVA Art. 29.º n.º 7; OC 25094/2025) | corrected (Part 3 OBT-RCP-5.3-14, clause 9.7), when the same issuer sealed both; the note gets its own receipt, whose `preceding` names this one's `address` |
| A cancellation for a formal error, then a new document (OC 25120/2026, point 6) | invalid; the new receipt names the old document in `preceding` |
| The stored PDF copy is made again after a change of AT's QR code (allowed once) | replaced |
| A credit note in the seller's favour: the buyer's knowledge of the correction is needed first (CIVA Art. 78.º n.º 5) | the check `buyer_acknowledged_correction` is reserved for a later version |

## 6 The Business Key in Portugal

| Id | Requirement |
| --- | --- |
| OBT-PT-6-01 | The national source code of a key's facts (Part 1 Annex A.2) is `PT-AT`, the Autoridade Tributária e Aduaneira: its portal login and its registration of the taxpayer. No other Portuguese code is a key's source in version 0. |
| OBT-PT-6-02 | A company's register number is its NIPC, which is also its tax number: the EUID is `PTIRNMJ`, a full stop and the NIPC (Regulamento do Registo Comercial Art. 8.º n.º 8, as Portaria n.º 80/2019 worded it). So the register's data through BRIS may back a Portuguese company's `business.tax_id` (Part 1 OBT-KEY-5.5-04). |
| OBT-PT-6-03 | The first digit of a NIF or NIPC does not decide `legal_form`. A NIPC that starts with 5 belongs to a legal person: a company, but also an association or a foundation in no business register (`other_legal_person`). An issuer states `company` only from the company's register (BRIS), and `sole_trader` only for a natural person whose activity AT's register shows open, read within the form's freshness (Part 1 Annex A.3). |
| OBT-PT-6-04 | `activity_registered_at_least_years` counts from the start date of the activity as AT's register shows it ("Data de Início"), never from a date the business gave, in whole years after the end of that day. |

## 7 A session's invoices in Portugal (informative)

What Portuguese law says of the invoices of a session (Part 11 clause 12) when Portugal's invoicing rules apply
(Directive Art. 219a), for each way a session is paid (`settles`, Part 11 OBT-TRM-12-09). OBT checks none of it: the seller
issues the invoices those rules ask (Part 11 OBT-TRM-12-04), and its software applies them. The quotes are from the Código do IVA as in force on 20 May 2026,
and from AT's texts named below.

- **A customer taxed in Portugal: when the VAT becomes chargeable.** Where an invoice is due, the VAT becomes chargeable
  at the invoice, not at the supply: "a) Se o prazo previsto para a emissão da fatura for respeitado, no momento da sua
  emissão; b) Se o prazo previsto para a emissão não for respeitado, no momento em que termina" (Art. 8.º n.º 1); and
  a payment before the invoice makes it chargeable "no momento do recebimento desse pagamento, pelo montante recebido"
  (Art. 8.º n.º 1 c)). Art. 8.º n.º 1 applies "sem prejuízo do previsto no artigo 2.º do regime do IVA de caixa": a
  seller under that regime (Decreto-Lei n.º 71/2013, de 30 de maio) has its own tax point, which this clause does not
  cover.
- **`each_unit` and `before`, for that customer.** The money comes with or before the units. The invoice is due "Na
  data do recebimento, no caso de pagamentos relativos a uma transmissão de bens ou prestação de serviços ainda não
  efetuada, bem como no caso em que o pagamento coincide com o momento em que o imposto é devido nos termos do artigo
  7.º" (Art. 36.º n.º 1 c)). So each payment has a tax point (Art. 8.º n.º 1 c)), and an invoice, unless the seller
  uses "facturas globais,
  respeitantes a cada mês ou a períodos inferiores, desde que por cada transacção seja emitida guia ou nota de remessa
  e do conjunto dos dois documentos resultem os elementos referidos no n.º 5 do artigo 36.º" (Art. 29.º n.º 6),
  processed within "cinco dias úteis do termo do período a que respeitam" (Art. 36.º n.º 2). A factura global changes
  the invoice only: each payment comes before it, so each payment keeps its own tax point (Art. 8.º n.º 1 c)). **[open]**: the law does
  not say what that document of each transaction is for a service used by the minute. A payment is of `before` only
  when it is for this order: AT reads a payment in advance as a chargeable event "se, no momento do pagamento, todos os
  elementos relevantes da operação estiverem determinados, designadamente se for conhecido o bem ou serviço a
  fornecer" (Ofício-Circulado 25094/2025, of 5 December 2025, point 17). A balance kept for several orders names no
  one service.
- **`after`, for that customer.** The units come first. In services "de carácter continuado, resultantes de contratos
  que dêem lugar a pagamentos sucessivos", the service is made "no termo do período a que se refere cada pagamento"
  (Art. 7.º n.º 3): in `after`, at the end of each period, which each taking of money by the seller ends. So the
  payment coincides with the moment the tax is due under Art. 7.º, and the invoice is due on the day of the taking
  ("no caso em que o pagamento coincide com o momento em que o imposto é devido nos termos do artigo 7.º", Art. 36.º
  n.º 1 c)), not "O mais tardar no 5.º dia útil seguinte" (Art. 36.º n.º 1 a)). The last period is the exception
  when the seller takes the money after the order's `until`: that period ends no later than the `until` (Part 11
  OBT-TRM-12-10), so the tax is due at its end, before the taking, and the payment does not coincide with it. Its
  invoice is due "O mais tardar no 5.º dia útil seguinte ao do momento em que o imposto é devido nos termos do artigo
  7.º" (Art. 36.º n.º 1 a)), counted from the period's end, whenever the money comes.
  On the ground of Art. 7.º n.º 3, AT accepted one monthly invoice for many small services whose customer paid "apenas
  no final do mês" (ficha doutrinária, processo n.º 20653, despacho of 1 July 2021). **[open]**: whether money locked
  in a payment channel is received when the payer signs a voucher, or only when the seller takes it; Part 11 reads it
  as received when taken (OBT-TRM-12-09).
- **A business customer in another Member State** (the service taxed there, Art. 6.º n.º 6 a)). "a exigibilidade
  ocorre nos termos do artigo 7.º" (Art. 8.º n.º 3), not at a payment, and the invoice is due "O mais tardar no 15.º
  dia do mês seguinte àquele em que o imposto é devido nos termos do artigo 7.º" (Art. 36.º n.º 1 b)). In `each_unit`
  each unit is paid as it is used (Part 11 OBT-TRM-12-09), and is a supply when it is used; in `after`, the end of
  each period (Art. 7.º n.º 3).
  **[open]**: whether one invoice may hold a month's units without the document of each transaction of Art. 29.º n.º 6
  (Art. 36.º n.º 1 b) sets when the invoice is due, not how many supplies it holds; Directive Art. 223 asks each Member
  State to allow summary invoices for a calendar month); and, in `before`, whether the invoice of a payment made before
  the service is due on receipt (Art. 36.º n.º 1 c)) or by the 15th day of the month after the supply (Art. 36.º n.º 1
  b)).

## Annex A (normative): Portuguese act codes

| Code | Act | Act key (LexPin) |
| --- | --- | --- |
| `PT-CIVA` | Código do IVA | `pt:civa` |
| `PT-RITI` | Regime do IVA nas Transações Intracomunitárias | `pt:riti` |
| `PT-CIRS` | Código do IRS | `pt:cirs` |
| `PT-EBF` | Estatuto dos Benefícios Fiscais | `pt:ebf` |
| `PT-DL-198-1990` | Decreto-Lei n.º 198/90 | `pt:dl.1990.198` |
| `PT-DL-346-1985` | Decreto-Lei n.º 346/85 (tobacco) | `pt:dl.1985.346` |
| `PT-DL-221-1985` | Decreto-Lei n.º 221/85 (travel agents) | `pt:dl.1985.221` |
| `PT-DL-199-1996` | Decreto-Lei n.º 199/96 (second-hand goods, art, antiques) | `pt:dl.1996.199` |
| `PT-DL-21-2007` | Decreto-Lei n.º 21/2007 (immovable property) | `pt:dl.2007.21` |
| `PT-RENUNCIA` | Regime da renúncia à isenção do IVA nas operações relativas a bens imóveis (the annex of Decreto-Lei n.º 21/2007) | `pt:renuncia` |
| `PT-DL-362-1999` | Decreto-Lei n.º 362/99 (gold) | `pt:dl.1999.362` |
| `PT-DL-19-2017` | Decreto-Lei n.º 19/2017 (e-TaxFree) | `pt:dl.2017.19` |
| `PT-DL-97-2026` | Decreto-Lei n.º 97/2026 (housing construction) | `pt:dl.2026.97` |
| `PT-LEI-17-2023` | Lei n.º 17/2023 (food basket) | `pt:lei.2023.17` |
| `PT-LEI-10-A-2022` | Lei n.º 10-A/2022 | `pt:lei.2022.10-a` |

The act key is the act part of a legal reference (LexPin LEXPIN-5-05): a `law` entry's optional `ref` names it.

Decreto-Lei n.º 21/2007 and the regime that it approves and prints in its annex are two acts: the regime's articles are
numbered on their own. `PT-DL-21-2007` is the decree-law, with its own articles. `PT-RENUNCIA` is the regime: its
artigo 6.º n.º 2 makes the buyer of a property account for the VAT when the seller opted to tax the sale (AT's code
M42). LexPin cites such a text by a name of its own, apart from the act that approves it (LEXPIN-5-07).

## Annex B (normative): AT's exemption codes and the EU VAT categories

The words of each code are AT's (`pt-annex-v0.json`, `exemption_codes.*.mentions`), with AT's own dash (–); a
checker compares them after it replaces that dash by `-`. In the data file, `categories` maps each allowed category to
its VATEX code (`null`: the category alone). "Engine" = the category the first
issuer's VAT engine renders for that code (its EN 16931 category and its SAF-T (PT) exemption code, checked
28 November 2026; M12 to M15 on 30 November 2026: a margin-scheme line renders as both, under the engine's own
test). "AT text" = read from AT's table alone. CIUS-PT 2.1.1
(read 28 November 2026) has no table that maps a code to a category, and it
predates M19 to M46, so it confirms none of these rows. Its examples file M99 under E ("Isento ou não sujeito"); this
annex keeps O, because M99 is "Não sujeito ou não tributado" and EN 16931 category O is "not subject to VAT". **[open]**
the "AT text" rows, until AT or eSPap publishes a mapping, or the engine renders the code.

| Code | Legal basis (AT) | Category | VATEX | Source |
| --- | --- | --- | --- | --- |
| M01 | Artigo 16.º n.º 6 alíneas a) a d) do CIVA | E | VATEX-EU-79-C | AT text |
| M02 | Artigo 6.º do Decreto-Lei n.º 198/90 | E | - | AT text |
| M04 | Artigo 13.º do CIVA | E | - | AT text |
| M05 | Artigo 14.º do CIVA | G | VATEX-EU-G | Engine |
| M06 | Artigo 15.º do CIVA | E | - | AT text |
| M07 | Artigo 9.º do CIVA | E | - | Engine |
| M09 | Artigo 62.º alínea b) do CIVA | E | - | AT text |
| M10 | Artigo 53.º n.º 1 do CIVA | E | - | Engine |
| M11 | Decreto-Lei n.º 346/85 | E | - | AT text |
| M12 | Decreto-Lei n.º 221/85 | E | VATEX-EU-D | Engine |
| M13 | Decreto-Lei n.º 199/96 | E | VATEX-EU-F | Engine |
| M14 | Decreto-Lei n.º 199/96 | E | VATEX-EU-I | Engine |
| M15 | Decreto-Lei n.º 199/96 | E | VATEX-EU-J | Engine |
| M16 | Artigo 14.º do RITI | K | VATEX-EU-IC | Engine |
| M19 | Isenções temporárias determinadas em diploma próprio | E | - | Engine |
| M20 | Artigo 59.º-D n.º 2 do CIVA | E | - | AT text |
| M21 | Artigo 72.º n.º 4 do CIVA | E | - | AT text |
| M25 | Artigo 38.º n.º 1 alínea a) do CIVA | O | - | AT text |
| M26 | Lei n.º 17/2023 | E | - | AT text |
| M30 to M35 | Artigo 2.º n.º 1 alíneas i), j), l), m), n) do CIVA (M35: j), verba 2.42, from 1 July 2026) | AE | VATEX-EU-AE | Engine |
| M40 | Artigo 6.º n.º 6 alínea a) do CIVA, a contrário | AE (a business in another Member State, which owes the VAT) or O (a business outside the EU: no Member State taxes the supply) | VATEX-EU-AE with AE, VATEX-EU-O with O | Engine (both) |
| M41 | Artigo 8.º n.º 3 do RITI | AE | VATEX-EU-AE | AT text |
| M42 | Decreto-Lei n.º 21/2007 | AE | VATEX-EU-AE | Engine |
| M43 | Decreto-Lei n.º 362/99 | AE | VATEX-EU-AE | AT text |
| M44 | Artigo 6.º do CIVA, regras específicas | O | VATEX-EU-O | Engine |
| M45 | Artigo 58.º-A do CIVA | E | - | Engine; outside version 0 |
| M46 | Decreto-Lei n.º 19/2017 | G | VATEX-EU-G | AT text |
| M99 | Outras situações de não liquidação do imposto | O | VATEX-EU-O | Engine |

A margin-scheme decision (M12 to M15) also has `scheme` = `margin_scheme` (Part 3 clause 5.5-15); M10 has `sme` and
M45 `sme_cross_border` (clause 5.5-16). A document with an M45 line is outside version 0: the supply is in another
Member State, and that State's invoicing rules govern the document (Part 3 OBT-RCP-4-02). The row stays, because
the code is in AT's table.

The other way round, a seller established in another Member State that is exempt in Portugal under CIVA Art. 53.º
n.º 2 is released from the Code's obligations, the invoice of Art. 29.º n.º 1 b) included (Art. 59.º n.º 2: "estão
dispensados das obrigações previstas no presente diploma, incluindo a estabelecida na alínea b) do n.º 1 do artigo
29.º"; AT, Ofício-Circulado n.º 25065 of 8 April 2025, point 32), so no code of this table applies to its sale. Its
permanent establishment in Portugal, if it has one, still invoices (Art. 59.º n.º 3); which code that invoice
carries is **[open]**.

## Annex C (normative): CIUS-PT category words

CIUS-PT lets BT-118 hold Portuguese words beside UNTDID 5305: "valores admitidos: AA, S, E, RED, INT, NOR, ISE, OUT, NA,
Z, AE, IC, G e O". In the twin, these words are `national.cius_pt_bt118` and their CIUS-PT version
`national.cius_pt_source`: members only Portugal has (Part 7 OBT-ANX-4-03).

| CIUS-PT BT-118 | Its meaning in CIUS-PT | The receipt's `vat_category` |
| --- | --- | --- |
| `S`, `NOR` | Taxa normal | S |
| `AA`, `RED` | Taxa reduzida | S (EN 16931 and Peppol BIS 3.0 have no reduced-rate code: the rate tells) |
| `INT` | Taxa intermédia | S |
| `Z` | IVA taxa zero | Z |
| `E`, `ISE` | Isenta | E |
| `AE` | IVA autoliquidado | AE |
| `IC` | IVA intracomunitário | K |
| `G` | IVA exportações | G |
| `O` | Não sujeito ou não tributado | O |
| `NA` | Não sujeição a IVA ou IS; also a receipt of payment with no tax shown | O |
| `OUT` | Outros, regimes especiais de IVA | E with the scheme's AT code (M11 to M15, M20). **[open]** a special scheme that charges VAT |

## Annex D (normative): the register for Portugal (LexPin)

**[open]** until LexPin's text is published; its code and test vectors hold the register until then, and the LexPin
rule ids Annex A cites are of that text. The register of Portugal's acts for a legal reference is LexPin's (LexPin v0, https://github.com/lexpin-standard/lexpin; its text is not published yet). It was
this annex until 30 November 2026. It holds the kinds of act, the rule that makes a key from an act's official number,
the codes cited by a name, and the worked examples. Annex A of this part gives the act key of each act code.

## Annex E (informative): example

The `pt` blocks of the receipt of Part 3 Annex B (a Portuguese seller, a German business buyer, a service
reverse-charged), as a person reads them and as software reads them.

<!-- begin example pt: made by spec/examples-in-text.mjs; never edit by hand -->

**As a person reads it.** Try it: [the Receipt tab](https://openbusinesstrust.eu/#try-receipt) of the OBT page.

| Field | Value |
| --- | --- |
| ATCUD | `ABCD1234-118` |
| Signature characters | `Xk3p` |
| Certified program number | `0000` |
| Document kind | `FT` |
| VAT decisions: AT exemption code | `M40` |
| VAT decisions: Mention on the document | "IVA - autoliquidação" |

**As software reads it** (the `pt` blocks only; the whole receipt is in Part 3 Annex B; from `receipt-v0/example-claims.json`).

```json fold
{
  "pt": {
    "atcud": "ABCD1234-118",
    "hash_chars": "Xk3p",
    "certified_program": "0000",
    "kind": "FT"
  },
  "decisions": [
    {
      "pt": {
        "saft_exemption_code": "M40",
        "mention": "IVA - autoliquidação"
      }
    }
  ]
}
```

<!-- end example pt -->

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 28 November 2026 | OBT-PT-3-11: a rate read from one of CIVA's lists cites its item; it holds on every receipt, with 3-02, 3-03 and 3-10 |
| v0 working draft | 28 November 2026 | OBT-PT-3-10: the one written form of a Portuguese article (with Part 3's new OBT-RCP-5.5-17), checked against every article heading of CIVA, CIRS, EBF and RITI on disk; the OBT-PT-3-09 row rejoined to its table (a blank line had cut it off). Strict rules for the national reference. |
| v0 working draft | 28 November 2026 | CIUS-PT 2.1.1 read (its published pack): it holds AT's code in BT-121 (5 characters), lets BT-118 hold Portuguese words (Annex C, OBT-PT-3-09), and maps no code to a category, so the "AT text" rows of Annex B stay open; M99 stays O |
| v0 working draft | 28 November 2026 | M40 takes AE or O, as the engine renders it (an EU business owes the VAT; outside the EU no State taxes it); the receipt's text pattern accepts AT's dash (–), found by a valid M13 case |
| v0 working draft | 28 November 2026 | First text: scope, the `pt` blocks, the 33 codes with their categories (engine-checked where the engine renders them), the withholding heads and waivers of CIRS Arts. 101.º and 101.º-B (2025 consolidation), the status events |
| v0 working draft | 29 November 2026 | OBT-PT-3-10 and 3-11: a rate-list item's lettered point (`Lista I verba 2.5 a)`): CIVA's verbas 2.5, 2.38 and 4.2 have them, and the engine names the point that set the rate. OBT-PT-3-11 also names the Directive point beside the item (OBT-RCP-5.5-36). Annex A gives each act code its act key, the act part of a legal reference (Part 10 LEXPIN-5-05; Part 10 is its own part). Annex D: the register for Portugal (Part 10 LEXPIN-5-07): the kinds with the rule that makes a key from the official number, the four codes cited by name, worked examples. |
| v0 working draft | 29 November 2026 | From a second checker written from the text alone: OBT-PT-4-01 says the block holds no other member (both may be absent); OBT-PT-3-08 says how M21's «(ou expressão similar)» is read |
| v0 working draft | 30 November 2026 | Annex B: M12 to M15 (the margin schemes) are rendered by the engine, as E with VATEX-EU-D, F, I and J; their rows say "Engine", and `pt-annex-v0.json` says `engine` for them. Thirteen rows stay "AT text". |
| v0 working draft | 30 November 2026 | With Part 3's `report` list and `einvoices`: Portugal's report has the regime `PT-EFATURA` (1-03, the three ways of DL 198/2012 Art. 3.º n.º 1); 2-05 holds for each entry; 3-09 names an `einvoices` entry. `pt-annex-v0.json` lists the regime (`report_regimes`). |
| v0 working draft | 30 November 2026 | Annex D, the register for Portugal of a legal reference, is LexPin's register for Portugal (LexPin is a standard of its own). This part keeps one sentence that points to it. Annex A names LexPin for its act keys (LEXPIN-5-05). No rule of this part changed. |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line; it said "not published"). |
| v0 working draft | 2 December 2026 | Annex A: the act code `PT-RENUNCIA` (`pt:renuncia`), the regime of the option to tax a property that Decreto-Lei n.º 21/2007 approves in its annex. The decree-law and the regime are two acts (LexPin LEXPIN-5-07), and `PT-DL-21-2007` stays the decree-law. A receipt can now cite the regime's artigo 6.º n.º 2 (AT's code M42) with no doubt about which artigo 6.º it names. `pt-annex-v0.json` lists the code (`national_acts`). |
| v0 working draft | 2 December 2026 | Clause 3: the Portuguese half of Part 3's table for call-off stock and vouchers (RITI Art. 7.º-A n.º 4 a) with Art. 14.º n.º 1 a); CIVA Art. 7.º n.º 13 and n.º 14, Art. 16.º n.º 13 to n.º 15), as a description with no rule id; the expired multi-purpose voucher, a supply of services of Portuguese law alone (CIVA Art. 7.º n.º 15 b); the rate is AT's reading, Ofício-Circulado n.º 30208/2019); the end of the call-off stock regime (RITI Art. 7.º n.º 4), not in version 0. OBT-PT-3-02: a regional rate cites CIVA Art. 18.º n.º 3 and not the act that fixes it. Annex B: an M45 document is outside version 0 (Part 3 OBT-RCP-4-02). No rule, list or member changes. |
| v0 working draft | 3 December 2026 | Clause 6: the Business Key in Portugal. OBT-PT-6-01 names `PT-AT` as the national source of a key's facts (it was only an example in Part 1 Annex A.2); OBT-PT-6-02 says a company's register number is its NIPC and tax number, so BRIS may back its `tax_id`. |
| v0 working draft | 3 December 2026 | The title and clause 1 cover the Business Key too: clauses 1 to 5 and the annexes apply to a receipt whose governing State is Portugal, clause 6 to a key whose `business.country` is `PT`. OBT-PT-6-02 writes the EUID as `PTIRNMJ`, a full stop and the NIPC. |
| v0 working draft | 3 December 2026 | Clause 3: platforms deemed to be the supplier in Portuguese law. The platform's sale cites CIVA Art. 3.º n.º 9 (an imported consignment, Directive Art. 14a(1)) or n.º 10 (goods within the European Union, Art. 14a(2)); a Portuguese seller's supply to such a platform is only of an imported consignment and cites n.º 9 with Art. 6.º n.º 1 read a contrario. A note says the exempt supply to a platform under Art. 14a(2) (CIVA Art. 14.º n.º 1 x), M05) is made only by a seller not established in the Union, so version 0 has no receipt for it. |
| v0 working draft | 3 December 2026 | OBT-PT-6-03: the first digit of a tax number does not decide a key's legal form (a NIPC starting with 5 may be an association or a foundation); `company` comes from the register, `sole_trader` from AT's record of an open activity. OBT-PT-6-04: a key's years of activity count from AT's own start date. 1-04 and the History read more plainly. |
| v0 working draft | 3 December 2026 | Editorial: Annex B's lead text and two History rows read more plainly. |
| v0 working draft | 3 December 2026 | Annex B: a seller of another Member State exempt in Portugal is released from invoicing (CIVA Art. 59.º n.º 2; Ofício-Circulado 25065, point 32), so no code applies; its permanent establishment still invoices (n.º 3), its code **[open]**. |
| v0 working draft | 3 December 2026 | OBT-PT-2-04 named three rows; `hash_chars` is now OBT-PT-2-06 and `certified_program` OBT-PT-2-07, one id per rule (OBT-GOV-7-02). Each has a broken copy only it refuses. |
| v0 working draft | 3 December 2026 | OBT-PT-6-02 has broken copies: a Portuguese company's EUID in another form than `PTIRNMJ` and a nine-digit NIPC, and one naming another NIPC than the key's `tax_id`; a checker refuses both. |
| v0 working draft | 3 December 2026 | Annex D names LexPin v0 by its repository; the register's text is not published yet, so this part links to no file of it. |
| v0 working draft | 3 December 2026 | Annex D is open until LexPin's text is published; its code and test vectors hold the register until then. |
| v0 working draft | 4 December 2026 | Clause 7 (informative): a session's invoices in Portugal (Part 11 clause 12): a payment before the invoice is a tax point with its invoice (CIVA Arts. 8.º n.º 1 c), 36.º n.º 1 c)), facturas globais and their conditions (Arts. 29.º n.º 6, 36.º n.º 2; what the document of each transaction is for a service by the minute is [open]), a session paid once a month (Art. 7.º n.º 3, AT ruling 20653 of 2021), and a business customer in another Member State (Arts. 8.º n.º 3, 36.º n.º 1 b)). |
| v0 working draft | 4 December 2026 | Clause 7 by way of payment (Part 11 OBT-TRM-12-09): the tax point is at the invoice (Art. 8.º n.º 1 a) and b)) or at a payment before it (c)); Art. 36.º n.º 1 c) quoted whole, with its condition (a payment for a supply not yet made, or one that coincides with the moment of Art. 7.º); `before` is only a payment for this order (Ofício-Circulado 25094/2025, point 17); `after` with Art. 7.º n.º 3 and Art. 36.º n.º 1 a). Open: money locked in a payment channel; one monthly invoice for a business customer in another Member State; the invoice of a payment made before such a service. The version line says 4 December. |
| v0 working draft | 5 December 2026 | Clause 7: Art. 8.º n.º 1 applies without prejudice to the regime do IVA de caixa (Decreto-Lei n.º 71/2013), whose tax point this clause does not cover; a factura global changes the invoice only, and each payment keeps its tax point; in `after`, each taking of money is the moment of Art. 7.º, so its invoice is due that day (Art. 36.º n.º 1 c)). The clause cites Part 11 OBT-TRM-12-04 for who applies it. The summary names clause 7. 1-01 says euro in prose. |
| v0 working draft | 5 December 2026 | Clause 7, `after`: the last period, when the money is taken after the order's `until`, has its invoice by the 5th working day after the period's end (Art. 36.º n.º 1 a)). `each_unit` cites Part 11 OBT-TRM-12-09. |
| v0 working draft | 7 December 2026 | Annex E, new: the `pt` blocks of the example receipt as a card and as JSON; made by `spec/examples-in-text.mjs` from the example files, so it never drifts from them. |
| v0 working draft | 7 December 2026 | Clause 1: this annex fills the slots of Part 7 (`obt-part7-country-annexes.md`), and its twin passes the one schema of every twin. The twin's CIUS-PT category words (Annex C) move into its `national` block (`national.cius_pt_bt118`, `national.cius_pt_source`); no value changes. |
| v0 working draft | 8 December 2026 | Clause 5: a credit or debit note makes the receipt it corrects `corrected` (Part 3 5.3-14 and 9.7), no longer "stays valid". |
