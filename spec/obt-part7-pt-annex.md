# OBT Part 7, Annex PT: Portugal

**Version:** v0 working draft, 18 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Executive summary

- This annex says how a receipt describes a Portuguese invoice.
- It maps AT's document kinds to the EU codes, and AT's 33 exemption codes to the EU VAT categories.
- It fixes the keeping period (10 calendar years), the national currency (€), the regions (mainland, Azores,
  Madeira) and the withholding codes.
- It says when the VAT of a Portuguese supply becomes chargeable, the tax point (OBT-PT-1-05).
- It names what the `pt` blocks of a receipt hold, and nothing else.
- For a Business Key (Part 1), it names the national source of a Portuguese business's facts. It also says that a
  company's register number is its tax number.
- For a session (Part 11 clause 12), clause 7 says, for information, what Portuguese law asks of its invoices.

## 1 Scope

This annex fills, for Portugal, the slots that Part 7 lists (`obt-part7-country-annexes.md`, clause 5). Its twin
passes the schema common to every country's twin (OBT-ANX-4-02).

Clauses 1 to 5 and Annexes A to D apply to a receipt whose governing State is Portugal (Part 3 clause 3.1, Directive
Art. 219a). In version 0, that is the receipt of a seller established in Portugal that issues through certified
invoicing software, selected by `seller.country` = `PT`. Clause 6 applies to a Business Key (Part 1) whose
`business.country` is `PT`. Clause 7 is informative: it covers the invoices of a session (Part 11 clause 12) under
Portuguese invoicing rules.

| Id | Requirement |
| --- | --- |
| OBT-PT-1-01 | The national currency is the euro: `vat_national`, when Part 3 clause 5.3-09 requires it, shall be in euro (CIVA Art. 16.º n.º 8 and 9 fix the rate). |
| OBT-PT-1-02 | The keeping period is the 10 calendar years after the year of the document (CIVA Art. 52.º n.º 1: "durante os 10 anos civis subsequentes"). So `exp` shall be 1 January of the year of `document.issue_date` + 11, 00:00:00 UTC. A longer period of Art. 52.º n.º 2 (capital goods) is not covered. The type metadata says that after `exp` the invoice alone counts. |
| OBT-PT-1-03 | Portugal's report is the entry with `to` = `PT-AT` and `regime` = `PT-EFATURA`: the communication of the elements of the document to AT (DL 198/2012 Art. 3.º n.º 1: in real time, by a SAF-T (PT) file or by entry on the Portal das Finanças; the system AT calls e-Fatura). `accepted` means AT received that communication from the certified software and its checks passed. A receipt shall be made only after that answer (Part 3 clause 7-01). |
| OBT-PT-1-04 | The receipt's Portuguese name shall be "Comprovativo OBT", never "recibo" (a payment receipt). |
| OBT-PT-1-05 | The tax point (Part 3 clause 3.1) is the moment the tax «torna-se exigível» under CIVA Arts. 7.º and 8.º (the Código do IVA as in force on 6 November 2026). By default the chargeable event and that moment are one (Art. 7.º n.º 1: «o imposto é devido e torna-se exigível»): for goods «no momento em que os bens são postos à disposição do adquirente», for services «no momento da sua realização». A continuous supply with successive payments is made «no termo do período a que se refere cada pagamento» (n.º 3), and at the end of each 12 months when no period, or a longer one, is fixed (n.º 9). A sale of a platform deemed the supplier (Art. 3.º n.os 9 and 10) is due «na data em que o pagamento tenha sido aceite» (n.º 16). When the supply needs an invoice (Art. 29.º), Art. 8.º n.º 1 moves the moment to the invoice (Directive Art. 66(a) and (c)): «a) Se o prazo previsto para a emissão da fatura for respeitado, no momento da sua emissão; b) Se o prazo previsto para a emissão não for respeitado, no momento em que termina». A payment before the invoice makes the tax chargeable «no momento do recebimento desse pagamento, pelo montante recebido» (n.º 1 c)), also when it comes before the supply (n.º 2). Two supplies keep another moment. A service taxed in another Member State under Art. 6.º n.º 6 a) keeps the moment of Art. 7.º (Art. 8.º n.º 3). An intra-Community supply of goods exempt under RITI Art. 14.º is chargeable at its invoice, or at the end of the invoice's deadline (RITI Art. 27.º n.º 2) when the invoice is late (Art. 8.º n.º 4). A seller under the regime do IVA de caixa (Decreto-Lei n.º 71/2013, de 30 de maio) is chargeable «no momento do recebimento total ou parcial do preço, pelo montante recebido» (Art. 2.º n.º 1 of the regime that the decree-law approves in its annex), and for an invoice still unpaid, in the 12th month after the invoice's date (n.º 3 a)). The rate is the one in force at that moment: «A taxa aplicável é a que vigora no momento em que o imposto se torna exigível» (CIVA Art. 18.º n.º 9; Directive Art. 93 second paragraph (a)). When that moment's day is not the supply date, it is the `chargeable_date` of Part 3 OBT-RCP-5.3-15. Clause 7 applies these moments to the invoices of a session. |

## 2 The receipt's `pt` block

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| (any other) | - | OBT-PT-2-01 | The block shall hold only the four members below. |
| `kind` | M | OBT-PT-2-02 | It shall be AT's document kind, and it shall fit `document.type`: FT → 380 or 386 (a prepayment invoice, CIVA Art. 36.º n.º 1 c)); FR → 380; FS → 380; NC → 381; ND → 383. RG (recibo) and the self-billed documents get no receipt in version 0. |
| `kind` = FS | - | OBT-PT-2-03 | `document.simplified` shall be true when `kind` is FS, and only then (CIVA Art. 40.º; Directive Arts. 220a, 226b). |
| `atcud` | M | OBT-PT-2-04 | It shall be the document's unique code: the series' validation code (8 or more upper-case letters and digits), `-`, the sequence number (Portaria 195/2020). A stamp outside the GOBL digest: a checker shall compare it with the document. |
| `hash_chars` | M | OBT-PT-2-06 | It shall be the four characters of the document's signature printed on it (Portaria 363/2010): base64 characters. |
| `certified_program` | M | OBT-PT-2-07 | It shall be AT's number of the certified program that signed the document ("Processado por programa certificado n.º …/AT"): 1 to 6 digits. |
| - | - | OBT-PT-2-05 | Each `report` entry's `to` shall be `PT-AT`. |

## 3 The `pt` block of a decision

| Id | Requirement |
| --- | --- |
| OBT-PT-3-01 | The block shall hold only `saft_exemption_code` and `mention`. |
| OBT-PT-3-02 | A decision whose `place_of_supply.country` is PT shall name its `region`: `mainland`, `azores` or `madeira`. Each region has its own rates (CIVA Art. 18.º n.º 3), and the place-of-supply rules apply between the regions (Art. 6.º n.º 16). This rule, OBT-PT-3-03, OBT-PT-3-10, OBT-PT-3-11 and OBT-PT-3-12 hold on every receipt, whatever State governs it (OBT-RCP-4-04). For example, a German seller's OSS sale into the Azores names its region and cites Portuguese law in this form. In version 0 a decision placed in the Azores or in Madeira shall cite CIVA Art. 18.º n.º 3 for its regional rate. It does not cite the act that fixes that rate: Annex A has no code for those acts yet. |
| OBT-PT-3-03 | A Portuguese act in `law` shall be cited by a code from Annex A of this annex. |
| OBT-PT-3-04 | A decision with no VAT (category Z, E, AE, K, G or O) shall carry `saft_exemption_code`; a decision with VAT shall carry none. AT: the code is mandatory whenever the line is exempt or VAT is not charged, and excludes a tax percentage. |
| OBT-PT-3-05 | `saft_exemption_code` shall be one of the 33 codes of AT's table (*Códigos de Motivo de Isenção*, V4.0 of 18 June 2026). |
| OBT-PT-3-06 | The code shall go with the decision's `vat_category` and, when both give one, its `vatex` (Annex B). |
| OBT-PT-3-07 | A code with a start date shall be used only on a document issued from that date (M35: from 1 July 2026). |
| OBT-PT-3-08 | `mention` shall be one of these: the words AT's table gives for the code; those words, ` - ` and a citation; or `Isento de IVA ao abrigo do ` or `Isento ` and a citation (the sentence an invoice prints for an Art. 9.º line, such as «Isento de IVA ao abrigo do artigo 9.º, n.º 15, alínea a) do CIVA»). A citation names a provision the decision cites, and nothing shall follow it. It is either an article or a title. An article is written `artigo`, `Artigo`, `art.º` or `Art.º`, then its number with `.º` (and its inserted-article letter, `36.º-A`, which shall be the cited article's), then, each only when present, its número (`n.º`), its alínea (`alínea` or `al.`), an item of a list (`- verba`) and ` do ` or ` da ` with `CIVA`, `RITI` or the title of the act; its number is the whole number of the article of one of the decision's `law` entries of that act (`6.º` is not read inside `16.º`). A title is the title of an act the decision cites as Annex A names it, or of the act that approves that act and prints it in its annex (the annex's `approving_acts`), with its date (`, de 28 de abril`) or not. For a decision of category AE, whose customer is liable, the words are «IVA - autoliquidação» whatever the code (CIVA Art. 36.º n.º 13: «nas demais situações em que o destinatário ou adquirente for o devedor do imposto, as faturas [...] devem conter a expressão 'IVA - autoliquidação'»; in the twin, the slot `customer_liable_mention`), alone or followed by ` - ` and a citation; the sentence of an Art. 9.º line never stands for them. **[open: country]** CIVA Art. 36.º n.º 5 e) asks for the reason, in no fixed words. An invoice can carry other wording that AT accepts, but a `mention` in such wording fails this rule until a later version of this annex names that form. The comparison shall replace AT's dash (–) by `-` and runs of spaces by one (the receipt's text form takes no other long dash). For M19, also the reason AT asks for Lei n.º 10-A/2022 (Ofício-Circulado 30246/2022, point 9). A mention on the receipt is a copy for comparison; the document carries the mention the law requires. For M21, AT's words end in «(ou expressão similar)» ("or a similar expression"): with it, AT accepts similar wording on the invoice, and an invoice does not print the phrase itself. So AT's words without that phrase also meet this rule. A checker does not judge whether other wording is similar: a `mention` in other wording fails this rule. |
| OBT-PT-3-09 | When the bound document is a CIUS-PT e-invoice (an entry of `document.einvoices`), a checker shall compare its BT-118 with `vat_category` through Annex C, and its BT-121 with `pt.saft_exemption_code`. CIUS-PT puts AT's code in BT-121 ("o valor é um alfanumérico (5)"); a VATEX code does not fit. The receipt itself always uses the EN 16931 code. |
| OBT-PT-3-10 | A Portuguese article in `law` shall be written in one form only: the article number with `.º` (and its inserted-article letter, `36.º-A`), then optionally ` n.º ` and the paragraph, then optionally the alínea with `)` (one letter, or the doubled letter that follows `z)`: `aa)`), then optionally the subalínea in roman numerals with `)`. `18.º n.º 1 c)` and `6.º n.º 6 a) ii)` are in this form. An item of CIVA's rate lists is `Lista I verba 2.32` or `Lista II verba 1.4.1`, with its lettered point when the item has them: `Lista I verba 2.5 a)`. It shall hold no word but `Lista` and `verba` (no `Artigo`, no `alínea`), no comma and no sign that looks like `º` (`°`, `o`). Pattern: `national_article_pattern` in `receipt-v0/pt-annex-v0.json`. |
| OBT-PT-3-11 | A decision placed in Portugal whose `basis.rate` is `national_list_item` (OBT-RCP-5.5-19) shall cite the item in `law`: a `PT-CIVA` entry in the list-item form of OBT-PT-3-10, `Lista I verba 2.27` (building work on a dwelling, materials at most 20 % of the contract), `Lista II verba 1.4.1`, or the lettered point that set the rate (`Lista I verba 2.5 a)`, medicines). Beside it, `law` shall cite the Directive point the item applies (OBT-RCP-5.5-36): `Annex III(10)` for verba 2.27, `Annex III(3)` for verba 2.5 a), and Art. 105a(3) for an item of Lista II that Annex III does not hold (the rate Portugal applied on 1 January 2021, not lower than 12 %). The item is the receipt's link from the rate to the line of the law that sets it. Pattern: `list_item_pattern` in `receipt-v0/pt-annex-v0.json`. |
| OBT-PT-3-12 | A decision placed in Portugal whose `liability.basis` is `art_198` (gold, Directive Art. 198) shall have `buyer.is_business` = true. Portugal makes the customer liable only when it is a taxable person with a right to deduct. Art. 10.º n.º 1 of the regime of investment gold (`PT-OURO`) reads: "o pagamento do imposto e demais obrigações [...] devem ser cumpridos pelo adquirente quando este seja um sujeito passivo dos mencionados na alínea a) do n.º 1 do artigo 2.º do Código do IVA, que tenha direito à dedução total ou parcial do imposto" (text as DRE's consolidated page gives it, captured 12 December 2026). Such a decision's mention is «IVA - autoliquidação» (3-08). The regime asks for the same mention: its Art. 5.º n.º 4 for investment gold whose seller opted to tax it, its Art. 10.º n.º 2 for gold material and semi-manufactured gold of a fineness of 325 thousandths or more. A decision placed in Portugal whose `liability.basis` is `art_194` (a supply by a seller not established there, Directive Art. 194) shall also have `buyer.is_business` = true: Portugal makes the customer liable only when it is a taxable person (CIVA Art. 2.º n.º 1 g)). That point reads: «As pessoas singulares ou colectivas referidas na alínea a), que sejam adquirentes em transmissões de bens ou prestações de serviços efectuadas no território nacional por sujeitos passivos que aqui não tenham sede, estabelecimento estável ou domicílio nem disponham de representante nos termos do artigo 30.º» (the CIVA as in force on 6 November 2026, as DRE's consolidation gives it). Such a decision shall also have `seller.country` other than `PT`: a seller of `PT` has its seat in Portugal, so g) does not reach it. No member shows whether a seller of another country has an establishment in Portugal that takes part in the supply, so a checker does not refuse a decision for that. For a service, Art. 2.º n.º 5 counts more persons as taxable: «Para efeitos das alíneas e) e g) do n.º 1, consideram-se sujeitos passivos do imposto, relativamente a todos os serviços que lhes sejam prestados no âmbito da sua actividade, as pessoas singulares ou colectivas referidas na alínea a) do n.º 1, bem como quaisquer outras pessoas colectivas que devam estar registadas para efeitos do artigo 25.º do Regime do IVA nas Transacções Intracomunitárias». For a service only, such a legal person is a business for `buyer.is_business`. For goods it is not. A decision placed in Portugal whose `liability.basis` is `art_195` (gas or electricity through a network, Directive Art. 195) or `art_395` (goods of a rule of Portugal's own, Directive Art. 395) shall also have `buyer.is_business` = true. Each rule of Portugal for them names only a taxable person. Art. 2.º n.º 1 h) names «As pessoas singulares ou colectivas referidas na alínea a), que sejam adquirentes dos bens indicados no n.º 4 do artigo 6.º». Art. 2.º n.º 1 m) (cork, wood, pine cones and pine nuts in the shell) and Art. 75.º-A n.º 1 (fuel, see Annex B) name the persons of n.º 1 a) too. Art. 2.º n.º 1 n) (electricity from a self-consumption unit) names a «Sujeito passivo revendedor de gás, de electricidade, de calor ou de frio» (Art. 1.º n.º 2 i)). Art. 2.º n.º 5 widens only e) and g), so a legal person that is not a taxable person is no customer under these rules, though Directive Art. 195 lets a State make one that is identified for VAT liable. |

**Call-off stock, vouchers and platforms in Portuguese law.** Part 3 says what `law` cites in the Directive for a
supply that the Directive deems, or regards as another supply (clause 5.5, the table after the member table). The
table below is its Portuguese half. It describes and sets no rule of its own. A check cannot see from a receipt that a
supply is a call-off, or that a voucher paid for it. For a platform, version 0 adds no rule that pairs Art. 14a with
its Portuguese article.

| The supply | `law` cites, beside the Directive article |
| --- | --- |
| The supply to the customer under call-off stock arrangements («regime de vendas à consignação em transferências intracomunitárias de bens») | `PT-RITI` `7.º-A n.º 4 a)`, with `14.º n.º 1 a)` |
| A transfer of a single-purpose voucher («vale de finalidade única») | `PT-CIVA` `7.º n.º 13` |
| The supply that a supplier who did not issue a single-purpose voucher is deemed to make to its issuer | The article of the supply itself. The CIVA has no words of its own for this supply: AT reads it so (Ofício-Circulado n.º 30208/2019, point III), which is doctrine |
| Goods or services handed over for a multi-purpose voucher («vale de finalidade múltipla») | `PT-CIVA` `7.º n.º 14`, and `16.º n.º 13` for the taxable amount (`16.º n.º 14` or `16.º n.º 15` where one of them sets it) |
| The sale by a platform deemed to be the supplier | `PT-CIVA` `3.º n.º 9` (an imported consignment) or `3.º n.º 10` (goods within the European Union) |
| A Portuguese seller's supply to such a platform: only of an imported consignment, since Art. 14a(2) concerns a seller not established in the Union | `PT-CIVA` `3.º n.º 9`, with `6.º n.º 1` read a contrario (the goods are outside Portugal) |

Three more points of Portuguese law:

- **An expired multi-purpose voucher.** When the holder's right ends and the price is not given back, Portuguese law
  has a supply of services of its own. The tax on it is due on the day the right ends (CIVA Art. 7.º n.º 15 b)). The
  Directive's Art. 30b has no such rule. CIVA Art. 29.º n.º 1 b) asks for an invoice for each supply of services, but
  AT's circular on vouchers does not speak of the document. When a document is issued for it, its receipt states an
  ordinary service, and `law` cites `PT-CIVA` `7.º n.º 15 b)`. AT applies the standard rate of Art. 18.º n.º 1 c) to
  it (Ofício-Circulado n.º 30208/2019, point V). That is AT's reading (doctrine), not the words of the law.
- **The end of the call-off stock regime.** When the year ends or a condition ends, RITI Art. 7.º n.º 4 counts the
  goods as transferred under Art. 7.º n.º 1. The transfer is exempt when the conditions of Art. 14.º n.º 1 c) hold. It
  is a transfer of the seller's own goods, which version 0 does not cover (Part 3 clause 5.4).
- **The supply to a platform under Art. 14a(2).** It is exempt under CIVA Art. 14.º n.º 1 x), AT's code M05. Only a
  seller not established in the European Union makes it (CIVA Art. 3.º n.º 10). Version 0 of this annex covers a
  seller established in Portugal, so it has no receipt for this supply. (Annex B maps M05 to G or E. This supply is
  E, with no VATEX code: Directive Art. 136a.)

## 4 The `pt` block of `withholding`

A buyer that has or must have organized accounts withholds IRS on many services of an individual seller (CIRS Art.
101.º n.º 1: «As entidades que disponham ou devam dispor de contabilidade organizada são obrigadas a reter»). IRC is
withheld on some income of a company seller (CIRC Art. 94.º n.º 1).

The law decides at payment, so the receipt states what was known at issue. IRS is withheld "no momento do respetivo
pagamento ou colocação à disposição" (CIRS Art. 101.º n.º 8). The duty to withhold IRC arises on the date the CIRS sets
for the same duty or, where it sets none, when the income is made available (CIRC Art. 94.º n.º 6).

| Id | Requirement |
| --- | --- |
| OBT-PT-4-01 | The block shall hold no member but `basis` and `waiver`. |
| OBT-PT-4-02 | When `applies` is true, `basis` shall name the head of CIRS Art. 101.º n.º 1 and `rate` shall equal its rate: `cirs_101_1_a` 16.5 % (Category B income of Art. 3.º n.º 1 c), and the gains of Art. 9.º n.º 1 b) and c)); `cirs_101_1_b` 23 % (the professional activities of the Art. 151.º table); `cirs_101_1_c` 11.5 % (other Category B income of Art. 3.º n.º 1 b) and n.º 2 g) and i)); `cirs_101_1_d` 20 % (Category B income of a taxpayer under EBF Art. 58.º-A). For a company seller with its seat or place of effective management in Portugal, or with a permanent establishment there to which the income is attributable, `basis` shall name the head of CIRC Art. 94.º n.º 1 and `rate` shall equal its rate (n.º 4): `circ_94_1_a` 25 % (income from intellectual or industrial property, and from «informações respeitantes a uma experiência adquirida no setor industrial, comercial ou científico»); `circ_94_1_b` 25 % (the use of agricultural, industrial, commercial or scientific equipment); `circ_94_1_c_capital` 25 % (capital income, such as interest for paying later or late, CIRS Art. 5.º n.º 2 g)) and `circ_94_1_c_property` 25 % (rental income, «rendimentos prediais, tal como são definidos para efeitos de IRS»), each when the buyer is an IRC taxpayer, or the income is a cost of the business or professional activity of an IRS taxpayer that has or is obliged to have accounts («quando o seu devedor seja sujeito passivo de IRC ou quando os mesmos constituam encargo relativo à atividade empresarial ou profissional de sujeitos passivos de IRS que possuam ou devam possuir contabilidade»; n.º 1 c) holds both, and 4-05 reads them apart); `circ_94_1_d` 21.5 % (remuneration as a member of the statutory bodies of a company or other entity); `circ_94_1_g` 25 % (income «provenientes da intermediação na celebração de quaisquer contratos», and income of «outras prestações de serviços realizados ou utilizados em território português, com exceção dos relativos a transportes, comunicações e atividades financeiras»). These rates are those of a seller subject to IRC and not exempt from it. For a seller exempt from IRC (Arts. 9.º and 10.º, or the EBF) whose capital income is left out of its exemption, the withholding is final, at the rate of Art. 87.º that fits the seller (Art. 94.º n.º 3 a) and n.º 5). The rate of Art. 87.º n.os 1 and 5 is 19 % in a tax period that begins in 2026 and 18 % in one that begins in 2027 (Lei n.º 64/2025, Art. 3.º). This annex does not cover such a seller in this version, as for the seller of 4-04. The prizes of n.º 1 e) pay for no supply, so no document carries them. The income of n.º 1 f) is that of entities «não residentes». It is the income of Art. 4.º n.º 3 d), which n.º 3 lists apart from income attributable to a permanent establishment in Portugal («os que, não se encontrando nessas condições, a seguir se indicam»). So no seller of this clause has the income of n.º 1 f). **[open: country]** This annex does not say whether n.º 1 g) reaches a seller of this clause (seated in Portugal, or a permanent establishment there): no rule of this annex asks for it, and a checker does not judge it. A receipt whose payer withheld under n.º 1 g) names `circ_94_1_g`; its waiver for an entity subject to IRC but exempt from it is Art. 97.º n.º 1 d) (4-03). A checker does not pair `basis` with the seller's kind. `seller.tax_id`, when disclosed, may show whether the seller is an individual or an entity, but this version does not read the NIF's first digit. So an individual who names a CIRC basis, or an entity that names a CIRS one, is not refused. The issuer names a basis of the code that taxes the seller, CIRS Art. 101.º for an individual and CIRC Art. 94.º for an entity. No member states whether the buyer has or must have organized accounts (CIRS Art. 101.º n.º 1), and `buyer.is_business` states its VAT status only. So a checker does not refuse a withholding for the kind of buyer. When `applies` is false, `basis` shall be absent. |
| OBT-PT-4-03 | When no withholding applies because of a waiver, `waiver` shall name the point of CIRS Art. 101.º-B n.º 1: `cirs_101b_1_a` (Category B income expected below the CIVA Art. 53.º limit, other than intermediation commissions), `cirs_101b_1_b` (reimbursed expenses), `cirs_101b_1_c` (the Category B income of Art. 3.º n.º 2 c), d), e), f) and h)), `cirs_101b_1_d` (a withholding below €25). The waivers of points a) and b) are used by a mention on the receipt of payment (n.º 2: «Sem retenção, nos termos do n.º 1 do artigo 101.º-B do Código do IRS.»). The point a) waiver ends the month after the limit is reached (n.º 3 b)). So a payer re-checks at payment. For a company seller, `waiver` shall name the point of CIRC Art. 97.º n.º 1, or its n.º 2: `circ_97_1_a` (capital income, «com exceção de lucros e reservas distribuídos», of a financial institution subject to IRC but exempt from it); `circ_97_1_b` (interest for paying later or late, when the sale or service is that of an entity subject to IRC but exempt from it); `circ_97_1_d` (income of Art. 94.º n.º 1 b) or g) of an entity subject to IRC but exempt from it); `circ_97_1_e` (income from a company of the same group taxed under Art. 69.º, for the periods the regime applies); `circ_97_1_f` (the remuneration of n.º 1 d) of a firm of statutory auditors); `circ_97_1_g` (rental income of a company whose object is to manage its own immovable property and that is not under fiscal transparency, or of a real-estate investment fund); `circ_97_1_h` (interest on shareholder loans, commercial paper or bonds of a company in which the seller has held more than 10 % of the voting capital for the whole year before); `circ_97_1_i` (income from intellectual property of a company whose object is to create, publish, produce, promote, license, manage or distribute works or other content protected by copyright or related rights); `circ_97_1_j` (a withholding below €25); `circ_97_2` (an exemption of the seller, total or partial, that it proves to the payer by the end of the period for paying the tax over). Art. 97.º n.º 1 c) (distributed profits) pays for no supply. Art. 97.º asks for no words on the document. The proof of n.º 2 may come after issue (n.º 2), so a payer re-checks at payment. |
| OBT-PT-4-04 | This clause reads `withholding` for the sellers this annex covers (clause 1): an individual or a company established in Portugal. For a seller with no seat, place of effective management or permanent establishment in Portugal, this annex sets the withholding on its income (CIRC Art. 94.º n.º 3 b) and n.º 5, Art. 87.º n.º 4, Art. 98.º) in the same version that covers a receipt whose seller is such an entity. |
| OBT-PT-4-05 | When `applies` is true and `basis` is not `circ_94_1_c_property`, the payer shall be in Portugal: `buyer.country` or `buyer.establishment_country` shall be `PT`. A payer with neither its seat nor an establishment in Portugal pays abroad, and Portuguese tax law applies to facts that occur in Portugal (LGT Art. 13.º n.º 1). For a CIRC basis and a seller with its seat or place of effective management in Portugal, the income is not obtained in Portugal either. The IRC heads are income «obtidos em território português» (CIRC Art. 94.º n.º 1). For n.º 1 a), b), c) (capital income), d) and g), income obtained in Portugal is income «cujo devedor tenha residência, sede ou direção efetiva em território português ou cujo pagamento seja imputável a um estabelecimento estável nele situado» (Art. 94.º n.º 2, with Art. 4.º n.º 3 c) 1) to 4), 6) and 7)). A seller that is the permanent establishment in Portugal of an entity seated abroad (4-02) obtains there the income attributable to it, whoever pays it (Art. 4.º n.º 3, its opening words, with Art. 94.º n.º 2). So for that seller, the payer side decides. N.º 1 a), b), d) and g) put no condition on the debtor. A payer with neither its seat nor an establishment in Portugal has no duty under them (LGT Art. 13.º n.º 1). N.º 1 g) reads «rendimentos de outras prestações de serviços realizados ou utilizados em território português». Those words bind the other services (Art. 4.º n.º 3 c) 7)) and not intermediation (c) 6)). For those services, Art. 4.º n.º 4 leaves out the ones that, «sendo realizados integralmente fora do território português, não respeitem a bens situados nesse território nem estejam relacionados com estudos, projetos, apoio técnico ou à gestão, serviços de contabilidade ou auditoria e serviços de consultoria, organização, investigação e desenvolvimento em qualquer domínio». `place_of_supply` is the VAT place, not where a service was performed or used, so a checker cannot tell. Capital income under n.º 1 c) is the single case that the rule refuses though the law may ask for the withholding: as for rent, its duty arises when the debtor is itself an IRC or IRS taxpayer, which no member states, and no member tells a seller that is the permanent establishment in Portugal of an entity abroad from a seller seated in Portugal, whose capital income from a payer abroad is never obtained in Portugal. A payer with its seat in Portugal whose establishment abroad receives the supply meets the rule, though income that is a cost of that establishment is not obtained in Portugal (Art. 4.º n.º 4). The checker cannot tell whose cost it is. The rule leaves out `circ_94_1_c_property`: rental income of a property in Portugal is obtained there whoever pays it (Art. 4.º n.º 3 a)). N.º 1 c) subjects that income to withholding when its debtor is an IRC taxpayer or an IRS taxpayer that has or is obliged to have accounts. A payer abroad can be such a taxpayer through income of its own obtained in Portugal (an entity with no seat or place of effective management there, CIRC Art. 2.º n.º 1 c); a non-resident person, CIRS Art. 15.º n.º 2). No member of the receipt states that. |

## 5 Events the status follows in Portugal

| Event | Status (Part 3 clause 9.7) |
| --- | --- |
| The document is cancelled (anulado) | invalid |
| A credit note (NC) or debit note (ND) corrects it | corrected (Part 3 OBT-RCP-5.3-14, clause 9.7), when the same issuer sealed both; the note gets its own receipt, whose `preceding` names this one's `address` |
| A cancellation for a formal error, then a new document (OC 25120/2026, point 6) | invalid; the new receipt names the old document in `preceding` |
| The stored PDF copy is made again after a change of AT's QR code (allowed once) | replaced |
| A credit note in the seller's favour: the buyer's knowledge of the correction is needed first (CIVA Art. 78.º n.º 5) | the check `buyer_acknowledged_correction` is reserved for a later version |

A correction of the taxable value or the VAT needs a note, not a new invoice (CIVA Art. 29.º n.º 7; OC 25094/2025).

## 6 The Business Key in Portugal

| Id | Requirement |
| --- | --- |
| OBT-PT-6-01 | The national source code of a key's facts (Part 1 Annex A.2) is `PT-AT`, the Autoridade Tributária e Aduaneira: its portal login and its registration of the taxpayer. No other Portuguese code is a key's source in version 0. |
| OBT-PT-6-02 | A company's register number is its NIPC, which is also its tax number: the EUID is `PTIRNMJ`, a full stop and the NIPC (Regulamento do Registo Comercial Art. 8.º n.º 8, as Portaria n.º 80/2019 worded it). So the register's data through BRIS may back a Portuguese company's `business.tax_id` (Part 1 OBT-KEY-5.5-04). |
| OBT-PT-6-03 | The first digit of a NIF or NIPC does not decide `legal_form`. A NIPC that starts with 5 belongs to a legal person: a company, but also an association or a foundation in no business register (`other_legal_person`). An issuer shall state `company` only from the company's register (BRIS), and `sole_trader` only for a natural person whose activity AT's register shows open, read within the form's freshness (Part 1 Annex A.3). |
| OBT-PT-6-04 | `activity_registered_at_least_years` shall count from the start date of the activity as AT's register shows it ("Data de Início"), never from a date the business gave, in whole years after the end of that day. |

## 7 A session's invoices in Portugal (informative)

This clause sets out what Portuguese law says about the invoices of a session (Part 11 clause 12) when Portugal's
invoicing rules apply (Directive Art. 219a). It takes each way a session is paid in turn (`settles`, Part 11
OBT-TRM-12-09).

OBT checks none of it. The seller issues the invoices those rules ask for (Part 11 OBT-TRM-12-04), and its software
applies them. The quotes are from the Código do IVA as in force on 20 May 2026, and from the AT texts named below.

- **A customer taxed in Portugal: when the VAT becomes chargeable.** Where an invoice is due, the VAT becomes
  chargeable at the invoice, not at the supply. Art. 8.º n.º 1 says: "a) Se o prazo previsto para a emissão da fatura
  for respeitado, no momento da sua emissão; b) Se o prazo previsto para a emissão não for respeitado, no momento em
  que termina". A payment before the invoice makes the VAT chargeable "no momento do recebimento desse pagamento, pelo
  montante recebido" (Art. 8.º n.º 1 c)). Art. 8.º n.º 1 applies "sem prejuízo do previsto no artigo 2.º do regime do
  IVA de caixa". A seller under that regime (Decreto-Lei n.º 71/2013, de 30 de maio) has its own tax point, which this
  clause does not cover.
- **`each_unit` and `before`, for that customer.** The money comes with or before the units. The invoice is due "Na
  data do recebimento, no caso de pagamentos relativos a uma transmissão de bens ou prestação de serviços ainda não
  efetuada, bem como no caso em que o pagamento coincide com o momento em que o imposto é devido nos termos do artigo
  7.º" (Art. 36.º n.º 1 c)). So each payment has a tax point (Art. 8.º n.º 1 c)). It also has an invoice, unless the
  seller uses facturas globais. Art. 29.º n.º 6 allows "facturas globais, respeitantes a cada mês ou a períodos
  inferiores, desde que por cada transacção seja emitida guia ou nota de remessa e do conjunto dos dois documentos
  resultem os elementos referidos no n.º 5 do artigo 36.º". Facturas globais are processed within "cinco dias úteis do
  termo do período a que respeitam" (Art. 36.º n.º 2). A factura global changes the invoice only. Each payment comes
  before it, so each payment keeps its own tax point (Art. 8.º n.º 1 c)). **[open: country]**: the law does not say
  what that document of each transaction is for a service used by the minute. A payment is of `before` only when it is
  for this order. AT reads a payment in advance as a chargeable event "se, no momento do pagamento, todos os elementos
  relevantes da operação estiverem determinados, designadamente se for conhecido o bem ou serviço a fornecer"
  (Ofício-Circulado 25094/2025, of 5 December 2025, point 17). A balance kept for several orders names no single
  service.
- **`after`, for that customer.** The units come first. In services "de carácter continuado, resultantes de contratos
  que dêem lugar a pagamentos sucessivos", the service is made "no termo do período a que se refere cada pagamento"
  (Art. 7.º n.º 3). In `after`, that is the end of each period, and each taking of money by the seller ends the
  period. So the payment coincides with the moment the tax is due under Art. 7.º. The invoice is then due on the day
  of the taking, not "O mais tardar no 5.º dia útil seguinte" (Art. 36.º n.º 1 a)). Art. 36.º n.º 1 c) covers this
  case: "no caso em que o pagamento coincide com o momento em que o imposto é devido nos termos do artigo 7.º". The
  last period is the exception when the seller takes the money after the order's `until`. That period ends no later
  than the `until` (Part 11 OBT-TRM-12-10), so the tax is due at its end, before the taking, and the payment does not
  coincide with it. Its invoice is due "O mais tardar no 5.º dia útil seguinte ao do momento em que o imposto é devido
  nos termos do artigo 7.º" (Art. 36.º n.º 1 a)). The days count from the period's end, whenever the money comes. On
  the ground of Art. 7.º n.º 3, AT accepted one monthly invoice for many small services whose customer paid "apenas no
  final do mês". The ruling is a ficha doutrinária (processo n.º 20653, despacho of 1 July 2021). **[open: country]**:
  whether money locked in a payment channel is received when the payer signs a voucher, or only when the seller takes
  it. Part 11 reads it as received when taken (OBT-TRM-12-09).
- **A business customer in another Member State** (the service taxed there, Art. 6.º n.º 6 a)). For this customer "a
  exigibilidade ocorre nos termos do artigo 7.º" (Art. 8.º n.º 3), not at a payment. The invoice is due "O mais tardar
  no 15.º dia do mês seguinte àquele em que o imposto é devido nos termos do artigo 7.º" (Art. 36.º n.º 1 b)). In
  `each_unit`, each unit is paid as it is used (Part 11 OBT-TRM-12-09) and is a supply when it is used. In `after`,
  the service is made at the end of each period (Art. 7.º n.º 3). **[open: country]**: whether one invoice may hold a
  month's units without the document of each transaction of Art. 29.º n.º 6. Art. 36.º n.º 1 b) sets when the invoice
  is due, not how many supplies it holds, and Directive Art. 223 asks each Member State to allow summary invoices for
  a calendar month. Also open, in `before`: whether the invoice of a payment made before the service is due on receipt
  (Art. 36.º n.º 1 c)) or by the 15th day of the month after the supply (Art. 36.º n.º 1 b)).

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
| `PT-OURO` | Regime especial aplicável ao ouro para investimento (the annex of Decreto-Lei n.º 362/99) | none yet |
| `PT-DL-19-2017` | Decreto-Lei n.º 19/2017 (e-TaxFree) | `pt:dl.2017.19` |
| `PT-DL-97-2026` | Decreto-Lei n.º 97/2026 (housing construction) | `pt:dl.2026.97` |
| `PT-LEI-17-2023` | Lei n.º 17/2023 (food basket) | `pt:lei.2023.17` |
| `PT-LEI-10-A-2022` | Lei n.º 10-A/2022 | `pt:lei.2022.10-a` |
| `PT-OSS` | Regimes especiais do imposto sobre o valor acrescentado aplicáveis aos sujeitos passivos que prestem serviços a pessoas que não sejam sujeitos passivos, efetuem vendas à distância e determinadas transmissões internas de bens (the annex I of Lei n.º 47/2020: the one-stop shop and the import one-stop shop) | `pt:oss` |

The act key is the act part of a legal reference (LexPin LEXPIN-5-05). A `law` entry's optional `ref` names it. The
regime of `PT-RENUNCIA` is the annex of `PT-DL-21-2007`, and the annex data says so (`approving_acts`). So a mention
may name the decree-law for a decision that cites the regime (OBT-PT-3-08).

Decreto-Lei n.º 21/2007 and the regime that it approves and prints in its annex are two acts. The regime's articles
are numbered on their own. `PT-DL-21-2007` is the decree-law, with its own articles. `PT-RENUNCIA` is the regime. Its
artigo 6.º n.º 2 makes the buyer of a property account for the VAT when the seller opted to tax the sale (AT's code
M42). LexPin cites such a text by a name of its own, apart from the act that approves it (LEXPIN-5-07).

Lei n.º 47/2020 and the special regimes that it approves and prints in its annex I (the one-stop shop and the import
one-stop shop) are two acts in the same way. `PT-OSS` is the regimes, whose articles are numbered on their own: a
decision cites `PT-OSS` `4.º n.º 2`, never the law or its annex. `approving_acts` does not list Lei n.º 47/2020: no
mention of AT's table names it.

Decreto-Lei n.º 362/99 and the regime of investment gold are two acts in the same way: its Art. 1.º «É aprovado o
regime especial aplicável ao ouro para investimento, publicado em anexo ao presente diploma». `PT-DL-362-1999` is the
decree-law, with its own four articles. `PT-OURO` is the regime, whose articles are numbered on their own: a decision
cites `PT-OURO` `10.º n.º 1`, never the decree-law or its annex. `approving_acts` gives `PT-DL-362-1999` for it. The
LexPin register of Portugal does not hold the regime yet, so it has no act key: a `law` entry that cites it has no
`ref`, and a later version of this annex adds the key.

## Annex B (normative): AT's exemption codes and the EU VAT categories

The words of each code are AT's (`pt-annex-v0.json`, `exemption_codes.*.mentions`), with AT's own dash (–). A checker
compares them after it replaces that dash by `-`. In the data file, `categories` maps each allowed category to its
VATEX code (`null`: the category alone).

The column "Source" says what gives a row its category (in the data file, `category_source`):

- **Law** (`law`): the law gives the category. The column "Directive" names the provisions of the VAT Directive that
  the code's national provision applies. An exemption is E. Goods that leave the EU under Arts. 146 and 147 are G. An
  intra-Community supply under Art. 138(1), to a buyer that gives its VAT number, or a transfer of own goods under Art.
  138(2)(c), is K. A supply for which the customer is liable (Arts. 194 to 199b) is AE. A supply that no Member State
  taxes is O. A VATEX code in the row is the one the CEF VATEX code list (version of 15 May 2026) gives for those
  provisions. When no Directive provision was found for one part of the code, the row names that part. The category of
  that part is the one the national law's own word gives ("isento": E).
- **Convention** (`convention`): EN 16931 has no category for what the law does, the supply cannot meet the rule of the
  category the law gives, or no Directive provision was found. The row names the category this annex uses. The list
  after the table says why.

A row with a Law category and a Convention category says which is which. In the data file, such a code is
`convention`.

A VAT engine is not a source. OBT-PT-3-06 checks the category of each issuer, the first issuer included, against this
table. When a row has two or more categories, the decision takes the one that fits its supply.

CIUS-PT 2.1.1
(read 28 November 2026) has no table that maps a code to a category, and it
predates M19 to M46, so it confirms none of these rows. Its examples file M99 under E ("Isento ou não sujeito"); this
annex keeps O, because M99 is "Não sujeito ou não tributado" and EN 16931 category O is "not subject to VAT". **[open: waits]**
the "Convention" rows, until AT or eSPap publishes a mapping.

| Code | Legal basis (AT) | Directive | Category | VATEX | Source |
| --- | --- | --- | --- | --- | --- |
| M01 | Artigo 16.º n.º 6 alíneas a) a d) do CIVA | Art. 135(1)(b) (interest, alínea a)); Arts. 2(1) and 73 (damages, alínea a)); Art. 79(a) and (b) (alínea b)); Art. 79(c) (alínea c)); Art. 92(a) (alínea d)) | E (interest for deferred payment, alínea a), a credit; an amount paid in the customer's name, alínea c)) or O (damages that a court declared, alínea a): they pay for no supply) | with E, none named in the data file: VATEX-EU-135-1 (interest) or VATEX-EU-79-C (alínea c)); VATEX-EU-O with O | Law (E for interest); Convention (the rest) |
| M02 | Artigo 6.º do Decreto-Lei n.º 198/90 | none found (Art. 164(1)(a) is the nearest) | E | - | Convention |
| M04 | Artigo 13.º do CIVA | Arts. 143 and 144 | E | - | Law |
| M05 | Artigo 14.º do CIVA | Arts. 146 and 147 with G; Arts. 136a, 148, 149, 151, 152 and 153, and Art. 377 with Annex X Part B(10), with E | G (goods that leave the EU: alíneas a), b) and o)) or E (the other alíneas) | VATEX-EU-G with G; none named with E | Law |
| M06 | Artigo 15.º do CIVA | Arts. 155 to 161; n.º 10 (goods given free for people in need or animals, books given free, goods given free to a museum): none found | E | - | Law |
| M07 | Artigo 9.º do CIVA | Arts. 132, 135 and 136 (n.º 32); Art. 377 with Annex X Part B(2) (n.os 15 and 16) and (4) (n.º 26) | E | - | Law |
| M09 | Artigo 62.º alínea b) do CIVA | Art. 281 | E | - | Convention |
| M10 | Artigo 53.º n.º 1 do CIVA | Arts. 284(1) and 289 | E | - | Law |
| M11 | Decreto-Lei n.º 346/85 | none found | E | - | Convention |
| M12 | Decreto-Lei n.º 221/85 | Arts. 306 to 310 | E | VATEX-EU-D | Convention |
| M13 | Decreto-Lei n.º 199/96 | Arts. 311 to 325 | E | VATEX-EU-F | Convention |
| M14 | Decreto-Lei n.º 199/96 | Arts. 311 to 325 | E | VATEX-EU-I | Convention |
| M15 | Decreto-Lei n.º 199/96 | Arts. 311 to 325 | E | VATEX-EU-J | Convention |
| M16 | Artigo 14.º do RITI | Art. 138(1) and (2)(c) with K; Art. 138(2)(a) and (b) with E | K (a buyer that gives its VAT number, or a transfer of own goods: alíneas a) and c)) or E (a new means of transport, or goods subject to excise duty, to a buyer with no VAT number: alíneas b) and d)) | VATEX-EU-IC with K; none named with E | Law (K); Convention (E) |
| M19 | Isenções temporárias determinadas em diploma próprio | each law its own; not checked | E | - | Convention |
| M20 | Artigo 59.º-D n.º 2 do CIVA | Arts. 295 to 305 | E | - | Convention |
| M21 | Artigo 72.º n.º 4 do CIVA | none found | E or O | VATEX-EU-O with O | Convention |
| M25 | Artigo 38.º n.º 1 alínea a) do CIVA | Art. 14(2)(c) | O | - | Convention |
| M26 | Lei n.º 17/2023 | Art. 98(2) with Annex III(1) | E | - | Convention |
| M30 to M35 | Artigo 2.º n.º 1 alíneas i), j), l), m), n) do CIVA (M35: j), verba 2.42, from 1 July 2026) | M30: Art. 199(1)(d) with Annex VI. M31 and M35: Art. 199(1)(a). M32: Art. 199a(1)(a), until 31 December 2030 (Directive (EU) 2026/2653 Art. 1(1)). M33 and M34: none found | AE | VATEX-EU-AE | Law (M30 to M32, M35); Convention (M33, M34) |
| M40 | Artigo 6.º n.º 6 alínea a) do CIVA, a contrário | Arts. 44 and 196 | AE (a business in another Member State, which owes the VAT) or O (a business outside the EU: no Member State taxes the supply) | VATEX-EU-AE with AE, VATEX-EU-O with O | Law |
| M41 | Artigo 8.º n.º 3 do RITI | Arts. 141 and 197 | AE | VATEX-EU-AE | Law |
| M42 | Decreto-Lei n.º 21/2007 | Arts. 137 and 199(1)(c) | AE | VATEX-EU-AE | Law |
| M43 | Decreto-Lei n.º 362/99 | Arts. 348 to 350 and 198(1) and (2) | AE | VATEX-EU-AE | Law |
| M44 | Artigo 6.º do CIVA, regras específicas | Arts. 47 to 59a (the place); with AE, Art. 194, or Art. 199(1)(a) for construction work | AE or O | VATEX-EU-AE with AE, VATEX-EU-O with O | Law |
| M45 | Artigo 58.º-A do CIVA | Art. 284(2) | E | - | Law; outside version 0 |
| M46 | Decreto-Lei n.º 19/2017 | Arts. 146(1)(b) and 147 | G | VATEX-EU-G | Law |
| M99 | Outras situações de não liquidação do imposto | Arts. 13(1), 16, 19 and 29 with O; Arts. 31 and 194 with AE (goods in another Member State, whose law makes the customer liable); Arts. 38(1) and 195 with AE (gas or electricity to a dealer in another Member State, CIVA Art. 6.º n.º 5 a)) | AE or O | VATEX-EU-AE with AE, VATEX-EU-O with O | Law |

Why each "Convention" row has its category:

- **A margin scheme.** M12 is for travel agents, and M13 to M15 are for second-hand goods, works of art, collectors'
  items and antiques. EN 16931 has no category for a margin scheme. The CEF VATEX list says that VATEX-EU-D, -F, -I
  and -J are for use with category E only.
- **A flat-rate or simplified scheme.** M09 is for a small retailer that pays the tax with a coefficient on its
  purchases (CIVA Art. 60.º n.º 1). M20 is for a flat-rate farmer (CIVA Arts. 59.º-A to 59.º-E). With either code,
  the invoice charges no VAT. EN 16931 has no category for these schemes. This annex uses E.
- **Another person accounts for the tax, or the tax comes later.**
  - M11 is for manufactured tobacco. The producer or the importer pays the tax once, on the retail price (Decreto-Lei
    n.º 346/85). This annex uses E.
  - M21 is for fuel that a reseller delivers on a distributor's account. The delivery is the distributor's supply,
    taxed in Portugal, and CIVA Art. 70.º n.º 3 leaves it out of the reseller's sales. The reseller's document charges
    no tax and says so (Art. 72.º n.º 4). This annex uses E or O.
  - M25 is for goods sent on consignment. CIVA Art. 3.º n.º 3 c) makes the sending a supply. The tax becomes due when
    the consignee makes the goods available to its buyer (Art. 7.º n.º 5), or when they are not returned within a year
    (Arts. 3.º n.º 3 d) and 7.º n.º 6). This annex uses O.
- **An amount that is not a price.** M01 is for an amount that CIVA Art. 16.º n.º 6 leaves out of the taxable amount.
  Interest for deferred payment is a credit, exempt under Art. 135(1)(b). Its category is E with VATEX-EU-135-1, as the
  law gives it. For an amount paid in the customer's name, the CEF VATEX list says of VATEX-EU-79-C: "Repayment of
  expenditure is not an exemption ... but may be handled as such". Damages that a court declared pay for no supply.
  Their category is O. The data file names no VATEX code for M01 with E, so a checker accepts either code.
- **A category whose rule the supply cannot meet.** This is the case of M16 with E. RITI Art. 14.º n.º 1 b) and d)
  (Directive Art. 138(2)(a) and (b)) are intra-Community supplies. But K needs the buyer's VAT number (BR-IC-02), and
  such a buyer gives none. This annex uses E.
- **An exemption with a right to deduct.** M19 is in this group when its law gives that right, such as
  Lei n.º 10-A/2022 Art. 4.º n.º 3. That provision was n.º 2 in its first wording (AT, Ofício-Circulado
  n.º 30246/2022, point 8). M26 is for Lei n.º 17/2023 (Art. 1.º: «isenção de Imposto sobre o Valor Acrescentado (IVA) com direito à dedução
  (taxa zero)»), in force from 18 April 2023 to 4 January 2024 (its Art. 3.º). The Directive calls such an exemption
  "an exemption with deductibility" (Art. 98(2)), and EN 16931 has Z for a zero rate. But an invoice in Portugal states
  why it charges no tax (CIVA Art. 36.º n.º 5 e)), and a Z line states no reason (BR-Z-10; Part 3 OBT-RCP-5.5-12). So
  this annex uses E.
- **No Directive provision found.** This is the case of M02, M19 (as its law says), M33 and M34. M02 is for a sale to a
  Portuguese exporter of goods that it exports in the same state, an exemption with a right to deduct. M33 is for cork,
  wood, pine cones and pine nuts in the shell, and M34 for electricity from a self-consumption unit of up to 1 MW. For
  M33 and M34, AE follows from the national law, which makes the customer liable (CIVA Art. 2.º n.º 1 m) and n)).

A margin-scheme decision (M12 to M15) also has `scheme` = `margin_scheme` (Part 3 clause 5.5-15). M10 has `sme`, and
M45 has `sme_cross_border` (clause 5.5-16). A document with an M45 line is outside version 0. Its supply is in another
Member State, and that State's invoicing rules govern the document (Part 3 OBT-RCP-4-02). The row stays because the
code is in AT's table.

The other way round, a seller established in another Member State that is exempt in Portugal under CIVA Art. 53.º n.º
2 is released from the Code's obligations, including the invoice of Art. 29.º n.º 1 b). Art. 59.º n.º 2 says: "estão
dispensados das obrigações previstas no presente diploma, incluindo a estabelecida na alínea b) do n.º 1 do artigo
29.º" (also AT, Ofício-Circulado n.º 25065 of 8 April 2025, point 32). So no code of this table applies to its sale.
Its permanent establishment in Portugal, if it has one, still invoices (Art. 59.º n.º 3); which code that invoice
carries is **[open: country]**.

**[open: country]** Fuel from 1 January 2027. Lei n.º 65/2026 adds CIVA Arts. 75.º-A to 75.º-C. A customer that may
deduct is liable for petrol, diesel and «petróleo carburante» that a registered, temporarily registered or certified
consignee released for consumption, in every sale from that release to the last operator of the chain (Art. 75.º-A n.os
1 and 2). The rules apply to supplies whose tax becomes chargeable
«a partir do trimestre seguinte à sua data de entrada em vigor, 6 de novembro de 2026» (Declaração de Retificação n.º
39-B/2026/1), so from 1 January 2027. The invoice carries «IVA devido pelo adquirente - artigo 75.º-A do CIVA» and the
number and date of the e-DIC (Art. 75.º-B n.º 1). This version does not cover these sales. AT's table of 18 June 2026
(3-05) has no code for them, so a later AT code fails 3-05. A `mention` in the words of Art. 75.º-B fails 3-08.
«IVA - autoliquidação» meets 3-08, and Art. 36.º n.º 13 asks for it
«nas demais situações em que o destinatário ou adquirente for o devedor do imposto». No Directive list names fuel (Arts.
199 and 199a), and this annex has found no measure under Directive Art. 395 for it, so the `liability.basis` of such a
decision is open. Under `art_395`, 3-12 asks for a business buyer.

## Annex C (normative): CIUS-PT category words

CIUS-PT lets BT-118 hold Portuguese words beside UNTDID 5305: "valores admitidos: AA, S, E, RED, INT, NOR, ISE, OUT,
NA, Z, AE, IC, G e O". In the twin, these words are `national.cius_pt_bt118`, and their CIUS-PT version is
`national.cius_pt_source`. Only Portugal has these members (Part 7 OBT-ANX-4-03).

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
| `OUT` | Outros, regimes especiais de IVA | E with the scheme's AT code (M11 to M15, M20). **[open: country]** a special scheme that charges VAT |

## Annex D (normative): the register for Portugal (LexPin)

**[open: waits]** until LexPin's text is published; its code and test vectors hold the register until then, and the LexPin
rule ids Annex A cites are of that text. The register of Portugal's acts for a legal reference is LexPin's (LexPin v0, https://github.com/lexpin-standard/lexpin; its text is not published yet). It was
this annex until 30 November 2026. It holds the kinds of act, the rule that makes a key from an act's official number,
the codes cited by a name, and the worked examples. Annex A of this part gives the act key of each act code.

## Annex E (informative): example

The `pt` blocks of the receipt of Part 3 Annex B, as a person reads them and as software reads them. In that receipt,
a Portuguese seller supplies a German business buyer with a reverse-charged service.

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
  "obt": {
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
}
```

<!-- end example pt -->

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 28 November 2026 | OBT-PT-3-11: a rate read from one of CIVA's lists cites its item; it holds on every receipt, with 3-02, 3-03 and 3-10 |
| v0 working draft | 28 November 2026 | OBT-PT-3-10: a Portuguese article has a single written form (with Part 3's new OBT-RCP-5.5-17), checked against every article heading in the official texts of CIVA, CIRS, EBF and RITI. The OBT-PT-3-09 row rejoined its table (a blank line had cut it off). |
| v0 working draft | 28 November 2026 | CIUS-PT 2.1.1 read (its published pack): it holds AT's code in BT-121 (5 characters), lets BT-118 hold Portuguese words (Annex C, OBT-PT-3-09) and maps no code to a category. So the "AT text" rows of Annex B stay open. M99 stays O. |
| v0 working draft | 28 November 2026 | M40 takes AE (an EU business owes the VAT) or O (outside the EU, no State taxes it). The receipt's text pattern accepts AT's dash (–), found by a valid M13 case. |
| v0 working draft | 28 November 2026 | First text: scope, the `pt` blocks, the 33 codes with their categories, the withholding heads and waivers of CIRS Arts. 101.º and 101.º-B (2025 consolidation), and the status events. The categories were checked against a VAT engine where it renders those codes. |
| v0 working draft | 29 November 2026 | OBT-PT-3-10 and 3-11: a rate-list item's lettered point (`Lista I verba 2.5 a)`). CIVA's verbas 2.5, 2.38 and 4.2 have them, and a VAT engine can name the point that set the rate. OBT-PT-3-11 also names the Directive point beside the item (OBT-RCP-5.5-36). Annex A gives each act code its act key, the act part of a legal reference (Part 10 LEXPIN-5-05; Part 10 is its own part). Annex D holds the register for Portugal (Part 10 LEXPIN-5-07): the kinds with the rule that makes a key from the official number, the four codes cited by name, and worked examples. |
| v0 working draft | 29 November 2026 | From a second checker written from the text alone: OBT-PT-4-01 says the block holds no other member (both may be absent); OBT-PT-3-08 says how M21's «(ou expressão similar)» is read |
| v0 working draft | 30 November 2026 | Annex B: a VAT engine renders M12 to M15 (the margin schemes) as E with VATEX-EU-D, F, I and J, so their rows say "Engine" (`engine` in `pt-annex-v0.json`). Thirteen rows stay "AT text". |
| v0 working draft | 30 November 2026 | With Part 3's `report` list and `einvoices`: Portugal's report has the regime `PT-EFATURA` (1-03, the three ways of DL 198/2012 Art. 3.º n.º 1), 2-05 holds for each entry, and 3-09 names an `einvoices` entry. `pt-annex-v0.json` lists the regime (`report_regimes`). |
| v0 working draft | 30 November 2026 | Annex D now points, in one sentence, to LexPin's register for Portugal (LexPin is a standard of its own). Annex A names LexPin for its act keys (LEXPIN-5-05); no rule of this part changed. |
| v0 working draft | 2 December 2026 | Published as a public working draft, open for comment (the status line said "not published"). |
| v0 working draft | 2 December 2026 | Annex A: the act code `PT-RENUNCIA` (`pt:renuncia`), the regime of the option to tax a property that Decreto-Lei n.º 21/2007 approves in its annex. The decree-law and the regime are two acts (LexPin LEXPIN-5-07), and `PT-DL-21-2007` stays the decree-law. A receipt can now cite the regime's artigo 6.º n.º 2 (AT's code M42) with no doubt about which artigo 6.º it names. `pt-annex-v0.json` lists the code (`national_acts`). |
| v0 working draft | 2 December 2026 | Clause 3: the Portuguese half of Part 3's table for call-off stock and vouchers (RITI Art. 7.º-A n.º 4 a) with Art. 14.º n.º 1 a); CIVA Art. 7.º n.º 13 and n.º 14, Art. 16.º n.º 13 to n.º 15), as a description with no rule id; the expired multi-purpose voucher, a supply of services of Portuguese law alone (CIVA Art. 7.º n.º 15 b); the rate is AT's reading, Ofício-Circulado n.º 30208/2019); the end of the call-off stock regime (RITI Art. 7.º n.º 4), not in version 0. OBT-PT-3-02: a regional rate cites CIVA Art. 18.º n.º 3 and not the act that fixes it. Annex B: an M45 document is outside version 0 (Part 3 OBT-RCP-4-02). No rule, list or member changes. |
| v0 working draft | 3 December 2026 | Clause 6: the Business Key in Portugal. OBT-PT-6-01 names `PT-AT` as the national source of a key's facts (it was only an example in Part 1 Annex A.2); OBT-PT-6-02 says a company's register number is its NIPC and tax number, so BRIS may back its `tax_id`. |
| v0 working draft | 3 December 2026 | The title and clause 1 cover the Business Key too: clauses 1 to 5 and the annexes apply to a receipt whose governing State is Portugal, clause 6 to a key whose `business.country` is `PT`. OBT-PT-6-02 writes the EUID as `PTIRNMJ`, a full stop and the NIPC. |
| v0 working draft | 3 December 2026 | Clause 3: platforms deemed to be the supplier in Portuguese law. The platform's sale cites CIVA Art. 3.º n.º 9 (an imported consignment, Directive Art. 14a(1)) or n.º 10 (goods within the European Union, Art. 14a(2)); a Portuguese seller's supply to such a platform is only of an imported consignment and cites n.º 9 with Art. 6.º n.º 1 read a contrario. A note says the exempt supply to a platform under Art. 14a(2) (CIVA Art. 14.º n.º 1 x), M05) is made only by a seller not established in the Union, so version 0 has no receipt for it. |
| v0 working draft | 3 December 2026 | OBT-PT-6-03: the first digit of a tax number does not decide a key's legal form (a NIPC starting with 5 may be an association or a foundation); `company` comes from the register, `sole_trader` from AT's record of an open activity. OBT-PT-6-04: a key's years of activity count from AT's own start date. 1-04 and the History read more plainly. |
| v0 working draft | 3 December 2026 | Editorial: Annex B's lead text and two History rows read more plainly. |
| v0 working draft | 3 December 2026 | Annex B: a seller of another Member State exempt in Portugal is released from invoicing (CIVA Art. 59.º n.º 2; Ofício-Circulado 25065, point 32), so no code applies; its permanent establishment still invoices (n.º 3), its code **[open]**. |
| v0 working draft | 3 December 2026 | OBT-PT-2-04 named three rows. `hash_chars` is now OBT-PT-2-06 and `certified_program` OBT-PT-2-07, one id per rule (OBT-GOV-7-02), each with a broken copy only it refuses. |
| v0 working draft | 3 December 2026 | OBT-PT-6-02 has broken copies: a Portuguese company's EUID in another form than `PTIRNMJ` and a nine-digit NIPC, and one naming another NIPC than the key's `tax_id`; a checker refuses both. |
| v0 working draft | 3 December 2026 | Annex D names LexPin v0 by its repository. The register's text is not published yet, so this part links to no file of it. |
| v0 working draft | 3 December 2026 | Annex D is open until LexPin's text is published; its code and test vectors hold the register until then. |
| v0 working draft | 4 December 2026 | Clause 7 (informative): a session's invoices in Portugal (Part 11 clause 12): a payment before the invoice is a tax point with its invoice (CIVA Arts. 8.º n.º 1 c), 36.º n.º 1 c)), facturas globais and their conditions (Arts. 29.º n.º 6, 36.º n.º 2; what the document of each transaction is for a service by the minute is [open]), a session paid once a month (Art. 7.º n.º 3, AT ruling 20653 of 2021), and a business customer in another Member State (Arts. 8.º n.º 3, 36.º n.º 1 b)). |
| v0 working draft | 4 December 2026 | Clause 7 by way of payment (Part 11 OBT-TRM-12-09): the tax point is at the invoice (Art. 8.º n.º 1 a) and b)) or at a payment before it (c)); Art. 36.º n.º 1 c) quoted whole, with its condition (a payment for a supply not yet made, or one that coincides with the moment of Art. 7.º); `before` is only a payment for this order (Ofício-Circulado 25094/2025, point 17); `after` with Art. 7.º n.º 3 and Art. 36.º n.º 1 a). Open: money locked in a payment channel; one monthly invoice for a business customer in another Member State; the invoice of a payment made before such a service. The version line says 4 December. |
| v0 working draft | 5 December 2026 | Clause 7: Art. 8.º n.º 1 applies without prejudice to the regime do IVA de caixa (Decreto-Lei n.º 71/2013), whose tax point this clause does not cover. A factura global changes the invoice only, and each payment keeps its tax point; in `after`, each taking of money is the moment of Art. 7.º, so its invoice is due that day (Art. 36.º n.º 1 c)). The clause cites Part 11 OBT-TRM-12-04 for who applies it, the summary names clause 7, and 1-01 says euro in prose. |
| v0 working draft | 5 December 2026 | Clause 7, `after`: the last period, when the money is taken after the order's `until`, has its invoice by the 5th working day after the period's end (Art. 36.º n.º 1 a)). `each_unit` cites Part 11 OBT-TRM-12-09. |
| v0 working draft | 7 December 2026 | Annex E (new): the `pt` blocks of the example receipt as a card and as JSON. `spec/examples-in-text.mjs` makes it from the example files, so it never drifts from them. |
| v0 working draft | 7 December 2026 | Clause 1: this annex fills the slots of Part 7 (`obt-part7-country-annexes.md`), and its twin passes the schema common to every twin. The twin's CIUS-PT category words (Annex C) move into its `national` block (`national.cius_pt_bt118`, `national.cius_pt_source`); no value changes. |
| v0 working draft | 8 December 2026 | Clause 5: a credit or debit note makes the receipt it corrects `corrected` (Part 3 5.3-14 and 9.7), no longer "stays valid". |
| v0 working draft | 12 December 2026 | Annex A: the act code `PT-OSS` (`pt:oss`), the special regimes (one-stop shop, import one-stop shop) that Lei n.º 47/2020 approves and prints in its annex I. They number their articles on their own, so a decision cites `PT-OSS` `4.º n.º 2`, never the law's annex. |
| v0 working draft | 12 December 2026 | Editorial: each open point names its kind (design, waits, build or country; Part 0). |
| v0 working draft | 12 December 2026 | Clause 2's title says the receipt's `pt` block, a member of `obt` (Part 3 OBT-RCP-5.10-01). It said "the top-level `pt` block". |
| v0 working draft | 13 December 2026 | 3-08: a mention may add, after ` - `, the provision the decision cites (an article of its `law`, or the title of an act it cites). That is how an issuer prints AT's words followed by the article («IVA – regime de isenção - Art.º 53.º do CIVA», «Outras isenções - Lei n.º 10-A/2022, de 28 de abril»). Any other words after the dash are refused. A text that ends in AT's «(ou expressão similar)» (M21) is also accepted without it. The act that approves a cited act counts as cited: «IVA - autoliquidação - Decreto-Lei n.º 21/2007» for a decision that cites `PT-RENUNCIA` (the annex's new member `approving_acts`). |
| v0 working draft | 13 December 2026 | Editorial: plainer words throughout; no rule changed. |
| v0 working draft | 13 December 2026 | Editorial: requirements written as plain statements now use "shall"; no rule changed. |
| v0 working draft | 13 December 2026 | 3-08: the forms of a mention are written out (AT's words alone; AT's words, ` - ` and a citation; or `Isento de IVA ao abrigo do ` or `Isento ` and a citation, the per-número sentence an invoice prints for an Art. 9.º line, which the rule refused before), and a citation is an article or an act's title naming a provision the decision cites, with nothing after it (before, any words that held a cited article number or title passed). |
| v0 working draft | 13 December 2026 | Editorial: in Annex B and Annex D, the paragraphs the plain-words pass left twice are there once. 3-08 marks as open the wording an issuer may print that is not one of its forms (CIVA Art. 36.º n.º 5 e) fixes no words). |
| v0 working draft | 13 December 2026 | Editorial: 3-08's comparison names AT's dash (–); it said "long dashes", but the receipt's text form refuses every other. |
| v0 working draft | 13 December 2026 | Annex A: the text says that a decision cites `PT-OSS` by the regimes' own articles, never Lei n.º 47/2020 or its annex (it was only in the History row of 12 December). |
| v0 working draft | 13 December 2026 | Rows that stated a duty with no verb now use "shall": 1-02 (`exp`), 2-03 (`document.simplified` when `kind` is FS, and only then), 3-10 (no word, comma or look-alike sign), 4-02 (`basis` absent when `applies` is false) and 6-03 (`company` and `sole_trader`). No duty changed. |
| v0 working draft | 13 December 2026 | Annex B: M44 goes with AE (VATEX-EU-AE) as well as O: a line placed abroad by an exception of CIVA Art. 6.º n.º 7 and following, whose customer is liable there (Directive Art. 194). Spain is an example, for a legal person not acting as a business (LIVA Art. 84.Uno.3.º b)). 3-08: a decision of category AE carries «IVA - autoliquidação» whatever its code (CIVA Art. 36.º n.º 13). The twin names those words, now in the slot `customer_liable_mention` (Part 7 clause 5). A valid variant and a broken copy hold it. |
| v0 working draft | 13 December 2026 | Annex B: M99 goes with AE (VATEX-EU-AE) as well as O: goods taxed in another State whose customer is liable there (that State's option of Directive Art. 194, or Art. 199). With AE, the document carries «IVA - autoliquidação» (3-08). A valid variant and a broken copy hold it. |
| v0 working draft | 13 December 2026 | 3-08: the words for a customer who is liable stand before the open point, as a settled rule. They appear alone or with ` - ` and a citation, never as the sentence of an Art. 9.º line. They are the twin's slot `customer_liable_mention` (clause 5 of the template), not a `national` member. A citation's inserted-article letter is the cited article's, and `Artigo` is one of the written forms. 3-10: no word but `Lista` and `verba`. Annex A says why `approving_acts` does not list Lei n.º 47/2020. The History rows of M44 and M99 name the Spanish case exactly (a legal person not acting as a business). |
| v0 working draft | 13 December 2026 | 3-12 (new): a decision placed in Portugal under Directive Art. 198 (gold) needs a business buyer. DL 362/99, anexo, Art. 10.º n.º 1 shifts the VAT only to a taxable person with a right to deduct (Part 3 OBT-RCP-5.4-04 lets Art. 198 name any customer, as Art. 198(2) does). A valid variant (investment gold for a Portuguese business, M43) and a broken copy (for a consumer) hold it. |
| v0 working draft | 14 December 2026 | 1-05 (new): the tax point in Portugal (Part 7 clause 5's slot "The tax point, as the State reads it"). It is the moment the tax becomes chargeable under CIVA Arts. 7.º and 8.º. That is the supply by default, the invoice when one is due (Art. 8.º n.º 1, Directive Art. 66(a)), or a payment before it. For a service taxed in another Member State, it is the moment of Art. 7.º (Art. 8.º n.º 3). For an exempt intra-Community supply of goods, it is the invoice or its deadline (n.º 4). Under the regime do IVA de caixa, it is the payment. The rate is the one in force at that moment (Art. 18.º n.º 9). A text row: no member and no check change. |
| v0 working draft | 14 December 2026 | Annex B rests on the law. Each row names the Directive provisions that its code's national provision applies (new column "Directive"). Its source is "Law" (17 codes) or "Convention" (16 codes: no EN 16931 category for what the law does, a category whose rule the supply cannot meet, or no Directive provision found). The reasons for a Convention follow the table, and a code with both is `convention` in the twin. A VAT engine is no longer a source, and the open point waits only on the Convention rows. Categories were added and none removed, so no receipt valid before is refused. The added Law category is M05 with E, an Art. 14.º exemption that is no export (Directive Arts. 136a, 148, 149, 151, 152, 153, and 377 with Annex X Part B(10)). The added Conventions are M16 with E, M01 with O and M21 with O. M16 with E is for a new means of transport or excise goods to a buyer with no VAT number (Art. 138(2)(a) and (b)): K needs that number (BR-IC-02). M01 with O and VATEX-EU-O is for damages that a court declared, which pay for no supply. M21 with O and VATEX-EU-O is for the distributor's delivery, left out of the reseller's sales (CIVA Art. 70.º n.º 3). M01 with E names no VATEX code: interest for deferred payment is a credit, exempt under Art. 135(1)(b) (VATEX-EU-135-1), and an amount paid in the customer's name keeps VATEX-EU-79-C. M19 and M26, an exemption with a right to deduct, stay E: a Z line states no reason (BR-Z-10), and Portugal's invoice states one (CIVA Art. 36.º n.º 5 e)). Clause 3: the supply to a platform under Art. 14a(2) is M05 with E. Twin: `category_source` is `law` or `convention`. Five valid variants (M05, M16, M01 with O, M01 with VATEX-EU-135-1, M21) and a broken copy (M26 with Z) hold it. |
| v0 working draft | 15 December 2026 | Clause 4 covers a company seller established in Portugal. 4-02 gives the IRC heads of CIRC Art. 94.º n.º 1 with their rates (n.º 4): `circ_94_1_a`, `circ_94_1_b` and `circ_94_1_c` 25 %, `circ_94_1_d` 21.5 %. N.º 1 e) pays for no supply, and f) and g) are the income of an entity not resident in Portugal (Art. 4.º n.º 3). 4-03: the IRC waivers of Art. 97.º n.º 1 a), b), d) to j) and n.º 2 (no words on the document; c), distributed profits, pays for no supply). 4-04 no longer leaves out the company seller. It names the withholding on a non-resident's income (Art. 94.º n.º 3 b), Art. 87.º n.º 4, Art. 98.º) as set with such a seller's receipt. Two valid variants (an IRC withholding of 25 % under n.º 1 a); no IRC withholding under Art. 97.º n.º 1 j)) and a broken copy (board remuneration at 25 %, where n.º 4 sets 21.5 %) hold it. |
| v0 working draft | 15 December 2026 | Words only, no rule moves. 3-08: the open point says that a `mention` in other wording AT accepts fails the rule until a later version names that form. The M21 sentence says plainly what «(ou expressão similar)» means and that other wording fails. 4-02: "is obliged to have organized accounts" (CIRC Art. 94.º n.º 1 c): «devam possuir»). 4-04 says whose receipt sets the withholding of a seller not established in Portugal. Six History rows no longer name one software engine ("a VAT engine", or nothing). |
| v0 working draft | 15 December 2026 | 4-05 (new): a withholding needs a payer in Portugal: `buyer.establishment_country`, else `buyer.country`, is `PT` (LGT Art. 13.º n.º 1; CIRC Art. 94.º n.º 2 with Art. 4.º n.º 3 c)). It does not read `circ_94_1_c`, because rent of a property in Portugal is income obtained there whoever pays it (Art. 4.º n.º 3 a)). The withholding variants are sales to a Portuguese business, the €25 waiver variant has a net of 80.00 (CIRC Art. 97.º n.º 1 j)), and a broken copy holds 4-05. Annex A: the act code `PT-OURO`, the regime of investment gold that Decreto-Lei n.º 362/99 approves and prints in its annex, with articles of its own. `approving_acts` gives the decree-law, and the regime has no LexPin act key yet. 3-12 cites `PT-OURO` Art. 10.º n.º 1, and names the regime's Art. 5.º n.º 4 (investment gold) beside its Art. 10.º n.º 2 (gold material) for the mention. Words: 1-05 cites Directive Art. 66(a) and (c); the cash-accounting rule cites the regime's Art. 2.º n.º 1; 4-03 `circ_97_1_a` keeps «com exceção de lucros e reservas distribuídos»; a History row no longer says "on disk". |
| v0 working draft | 17 December 2026 | 4-02 and 4-05: CIRC Art. 94.º n.º 1 c) is two bases, `circ_94_1_c_capital` and `circ_94_1_c_property` (`circ_94_1_c` is gone). 4-02 names the IRS half of n.º 1 c) whole (the income is a cost of the business or professional activity of an IRS taxpayer that has or is obliged to have accounts). It also says that its rates are those of a seller subject to IRC and not exempt from it (an exempt seller: Art. 94.º n.º 3 a) and n.º 5, with the transitional rates of Lei n.º 64/2025, Art. 3.º). 4-05 leaves out `circ_94_1_c_property` in its own condition. The debtor under that basis is an IRC or IRS taxpayer, which a payer abroad can be (CIRC Art. 2.º n.º 1 c); CIRS Art. 15.º n.º 2), and no member states that. The row of 15 December gave Art. 4.º n.º 3 a), which says where rental income is obtained, not who withholds. 4-05 states its grounds: LGT Art. 13.º n.º 1 for every basis, and for a CIRC basis the place of the income (Art. 94.º n.º 1 and n.º 2, with Art. 4.º n.º 3 c) and n.º 4). 4-05 says why a seller that is a permanent establishment in Portugal still needs a payer in Portugal. It names the single case it refuses though the law may ask for the withholding: capital income from a payer abroad that is itself an IRC or IRS taxpayer. 4-05 now refuses only a payer with neither `buyer.country` nor `buyer.establishment_country` `PT`. A company seated in Portugal that receives the supply at its establishment abroad is bound by CIRS Art. 101.º n.º 1, and the row of 15 December refused it. Vectors: a German payer under `circ_94_1_a` and under `circ_94_1_c_capital` is refused (know-how, and late interest that a court declared on a service invoice). A German company that sub-lets a flat in Lisbon, under `circ_94_1_c_property`, is accepted. So is a Portuguese company that receives a service at its establishment in Spain, under `cirs_101_1_b`. In the vectors, a company seller carries a company's number. |
| v0 working draft | 17 December 2026 | 4-02 adds `circ_94_1_g` 25 % (intermediation and other services made or used in Portugal, CIRC Art. 94.º n.º 1 g)), for a receipt whose payer withheld under it. It had left n.º 1 g) out by reading Art. 4.º n.º 3 as an entity abroad's alone, but Art. 94.º n.º 2 places every head of n.º 1 by it. The annex does not say whether n.º 1 g) reaches a seller of clause 4: no rule asks for it, and a checker does not judge it. N.º 1 f) stays out by its own words («obtidos por entidades não residentes»). 4-02 names a gap: this version does not read the NIF's first digit, so a checker does not pair the basis with the seller's kind. 4-05 reads g) as it reads a) to d) (Art. 4.º n.º 3 c) 6) and 7)). It says that a checker cannot tell where one of the other services of g) was performed or used (Art. 94.º n.º 1 g), Art. 4.º n.º 3 c) 7) and n.º 4). 3-12: `art_194` placed in Portugal needs a business buyer (CIVA Art. 2.º n.º 1 g)). For a service, a legal person that Art. 2.º n.º 5 counts (one that must register under RITI Art. 25.º) is a business. 3-02: 3-12 holds on every receipt, as the checker already read it (OBT-RCP-4-04 now names the rules on who is liable). The category note says Arts. 194 to 199b. |
| v0 working draft | 18 December 2026 | Editorial: plainer words in the text added or changed since 13 December 2026, History rows included; no rule changed. |
| v0 working draft | 18 December 2026 | After the push review. 3-12: an `art_194` decision placed in Portugal also needs `seller.country` other than `PT` (CIVA Art. 2.º n.º 1 g)), and one under `art_195` or `art_395` needs a business buyer (Art. 2.º n.º 1 h), m) and n), Art. 75.º-A n.º 1); the Art. 2.º n.º 5 sentence holds for a service only. Annex B: the fuel rules of Lei n.º 65/2026 (CIVA Arts. 75.º-A to 75.º-C, from 1 January 2027) are an open point, with their two mentions, the missing AT code and the open basis; M32 runs until 31 December 2030 (Directive (EU) 2026/2653); M99 also names Arts. 38(1) and 195 (CIVA Art. 6.º n.º 5 a)). Clause 4: the IRS payer is a buyer that has or must have organized accounts (CIRS Art. 101.º n.º 1), and 4-02 says that a checker does not judge the buyer's kind; n.º 1 g) for a seller of clause 4 is marked open; "an individual" for "a person". 4-03: the point a) waiver reads the income expected and leaves out intermediation commissions. 4-05 names the seller it means. Cases: three broken copies (3-12) and two valid variants. |
