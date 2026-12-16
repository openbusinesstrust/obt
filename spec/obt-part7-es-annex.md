# OBT Part 7, Annex ES: Spain

**Version:** v0 working draft, 15 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Executive summary

- This annex says how a receipt describes a Spanish invoice («factura»).
- It maps the AEAT's invoice types (F1 to R5) to the EU codes, and the AEAT's codes for a line with no VAT (S1, S2,
  N1, N2, E1 to E6) to the EU VAT categories.
- It fixes the keeping period (5 calendar years), the national currency (€) and the withholding codes of the IRPF.
  Spain has no region with rates of its own.
- It names the reporting regimes (SII, VERI\*FACTU, TicketBAI, Navarra's) and their tax authorities. A Spanish receipt
  need not wait for an authority's answer.
- It names what the `es` blocks of a receipt hold, and nothing else.
- For a Business Key (Part 1), it names the national source of a Spanish business's facts. It also says that a
  company's register number is not its tax number.
- For a session (Part 11 clause 12), clause 7 says, for information, what Spanish law asks of its invoices.

## 1 Scope

This annex fills, for Spain, the slots that Part 7 lists (`obt-part7-country-annexes.md`, clause 5). Its twin passes
the schema common to every country's twin (OBT-ANX-4-02).

Clauses 1 to 5 and Annexes A to D apply to a receipt whose governing State is Spain (Part 3 clause 3.1, Directive Art.
219a). In version 0, that is the receipt of a seller established in Spain, selected by `seller.country` = `ES`, whose
document the Ley del IVA governs (Ley 37/1992, `ES-LIVA`). Clause 6 applies to a Business Key (Part 1) whose
`business.country` is `ES`. Clause 7 is informative: it covers the invoices of a session (Part 11 clause 12) under
Spanish invoicing rules.

OBT-ES-3-02, 3-03 and 3-08 to 3-11 hold on every receipt, whatever State governs it (Part 3 OBT-RCP-4-04): a
decision placed in Spain, and a Spanish act in `law`, are written in this annex's form on any receipt. For example, a
German seller's sale into Spain through the Union OSS names no region and cites Spanish law in this form. Such a
decision that charges Spain's VAT also cites the Spanish article that sets its rate (Part 3 OBT-RCP-5.5-18): LIVA art.
90.Uno («El impuesto se exigirá al tipo del 21 por ciento, salvo lo dispuesto en el artículo siguiente») for the
general rate, the item of art. 91 for a reduced one (OBT-ES-3-09, 3-11).

Spain's VAT pack is `es` (Part 6 clause 7.1): 25 cases of the Ley del IVA in force on 4 December 2026. They test the
general rate and items of art. 91 with their conditions, exemptions of art. 20, where a service is placed (arts. 69
and 70) and the limit of art. 73, an intra-Community supply and an export (arts. 25 and 21), and when the customer is
liable (art. 84.Uno.2.º a), b), c) and f)). Each case quotes the words of the Ley del IVA it rests on, at their place
(`es:l.1992.37@2026-11-25/...`). It is not a Level 1 pack (OBT-CHK-7.4-03). **[open: build]** Cases for Canarias, Ceuta
and Melilla wait for the design question of OBT-ES-3-02.

**[open: country]** The Basque Country and Navarra apply the State's VAT rules. The Basque VAT «se regirá por las
mismas normas sustantivas y formales establecidas en cada momento por el Estado» (Concierto Económico, Ley 12/2002,
art. 26), and Navarra «aplicará los mismos principios básicos, normas sustantivas y formales vigentes en cada momento
en territorio del Estado» (Convenio Económico, Ley 28/1990, art. 32), through acts of their own. A decision cites the State's
act in version 0. Codes for the foral acts wait until those acts are read.

| Id | Requirement |
| --- | --- |
| OBT-ES-1-01 | The national currency is the euro: `vat_national`, when Part 3 clause 5.3-09 requires it, shall be in euro. The Reglamento por el que se regulan las obligaciones de facturación (the invoicing regulation, approved by Real Decreto 1619/2012) art. 12.1: «a condición de que el importe del Impuesto que, en su caso, se repercuta se exprese en euros». The rate is the Banco de España's selling rate in force at the tax point (LIVA art. 79.Once). |
| OBT-ES-1-02 | The keeping period is the 5 calendar years after the year of the document's tax point, or of the document if later. So `exp` shall be 1 January of year Y + 6, 00:00:00 UTC, where Y is the later of the year of `document.issue_date` and the year of the tax point (OBT-ES-1-06): `document.chargeable_date` when present, else the supply date (`supply_date`, or the end of `supply_period`). Under the cash accounting scheme (`document.cash_accounting`) with no `chargeable_date`, the tax point is the payment, not known when the receipt is sealed, so its year is taken as the year after the supply, the latest: «el 31 de diciembre del año inmediato posterior a aquel en que se haya realizado la operación» (LIVA art. 163 terdecies.Uno). The invoicing regulation keeps the invoice «durante el plazo previsto en la Ley 58/2003, de 17 de diciembre, General Tributaria» (art. 19.1). That law gives four years (art. 66 a)), counted «desde el día siguiente a aquel en que finalice el plazo reglamentario para presentar la correspondiente declaración o autoliquidación» (art. 67.1). The VAT of a tax point is declared in the return of its period, and the last VAT return of a year is due in January of the next year (RIVA art. 71.4), so the four years end in the fifth calendar year after the tax point's. Not covered: a business's six years for its books and papers under the Código de Comercio (art. 30), the ten years of LGT art. 66 bis for an amount carried forward, and an interruption of the period (art. 68). The type metadata says that after `exp` the invoice alone counts. |
| OBT-ES-1-03 | Spain's reports are those of `report_regimes`, each to its authority: `ES-SII` and `ES-VERIFACTU` to `ES-AEAT` (the Agencia Estatal de Administración Tributaria), `ES-TICKETBAI` to the Diputación Foral of the seller's territory (`ES-DFA` Álava, `ES-DFB` Bizkaia, `ES-DFG` Gipuzkoa), `ES-NAVARRA` to `ES-HTN` (the Hacienda Foral de Navarra). In the twin, that map is `national.regime_authorities` (Part 7 OBT-ANX-4-03). Each `report` entry's `to` shall be an authority of its regime in that map. A report under the EU digital reporting (`EU-DRR`, Part 3 OBT-RCP-5.8-07) shall go to one of the authorities of the map. **[open: country]** Which one, for a seller of each territory. `accepted` means the authority accepted the record of the document with no error: «Aceptado», in the words of the AEAT's VERI\*FACTU validations document (version 1.2.2, clause 4). A record «Aceptado con errores» is registered «pero deberán ser subsanados» (clause 4.3.1), so it is not `accepted`. **[open: country]** The answer words of the SII, TicketBAI and Navarra: their answer schemas are not yet read. |
| OBT-ES-1-04 | A Spanish document is final when it is issued: it exists before any authority answers. A VERI\*FACTU system makes the record «de forma simultánea o inmediatamente anterior a la expedición de cada factura» (Real Decreto 1007/2023, Reglamento, art. 9), and sends it after. The SII has «cuatro días naturales desde la expedición de la factura» (RIVA art. 69 bis.1 a)). So a receipt need not wait for an answer (Part 3 clause 7-01). A receipt made before the answer names no report. A receipt made after it may name the report (Part 3 clause 5.8). **[open: country]** The details of TicketBAI and of Navarra's regime: their acts are not read yet, and version 0 adds no check of its own for them. |
| OBT-ES-1-05 | The receipt's Spanish name shall be «Comprobante OBT», never «recibo» (a receipt of payment) or «factura» (the invoice it describes). |
| OBT-ES-1-06 | The tax point (Part 3 clause 3.1) is the «devengo» of LIVA art. 75. A supply of goods: «cuando tenga lugar su puesta a disposición del adquirente» (art. 75.Uno.1.º). A supply of services: «cuando se presten, ejecuten o efectúen las operaciones gravadas» (art. 75.Uno.2.º). A lease, a supply and every «operación de tracto sucesivo o continuado»: «en el momento en que resulte exigible la parte del precio que comprenda cada percepción» (art. 75.Uno.7.º), with 31 December of each year where no price or no time is fixed, or where the price falls due less often than once a year («o la misma se haya establecido con una periodicidad superior a un año natural»); a continuous supply of goods to another Member State (art. 25, apartados Uno and Tres), in the same cases and where the price falls due less often than once a month, on the last day of each month. Any other intra-Community supply of goods (art. 25): the 15th day of the month after the transport starts, or after the goods of a call-off stock are put at the buyer's disposal (art. 9 bis.Dos), «A efectos de las letras a) y b) anteriores, si con anterioridad a la citada fecha se hubiera expedido factura por dichas operaciones, el devengo del Impuesto tendrá lugar en la fecha de expedición de la misma» (art. 75.Uno.8.º a) and b)); for the goods of a call-off stock, also the day a condition of art. 9 bis.Tres fails, or the day after its 12 months end (art. 75.Uno.8.º c) and d)). A payment before the supply: «en el momento del cobro total o parcial del precio por los importes efectivamente percibidos» (art. 75.Dos), not for a supply of art. 25. A sale through a platform deemed the supplier (art. 8 bis): «con la aceptación del pago del cliente» (art. 75.Tres). Under the cash accounting scheme («régimen especial del criterio de caja»): at the payment, or on 31 December of the next year if none came (art. 163 terdecies.Uno). |

**The two VERI\*FACTU dates.** Anyone may send VERI\*FACTU records now (Orden HAC/1177/2024 art. 17.1: «podrá
iniciar en cualquier momento»). The duty for the taxpayers of Real Decreto 1007/2023 art. 3.1 starts «cuando se
produzca el transcurso del plazo previsto en la letra b) del apartado 1 de la disposición final cuarta del Real Decreto
238/2026» (its disposición final cuarta, as Real Decreto-ley 43/2026 worded it, in force since 26 November 2026).
That plazo is «veinticuatro meses» after the order of Real Decreto 238/2026's disposición final tercera (Orden
HAC/1028/2026). **[open: waits]** The order's own text is not yet read. A ruling of the Dirección General de Tributos
(V5860-26, 20 October 2026) dates it 6 October 2026, which gives 6 October 2028. A seller under the SII does not use
VERI\*FACTU (Real Decreto 1007/2023, Reglamento, art. 3.3), and nor does a seller whose domicilio fiscal is in the
Basque Country or Navarra (art. 1.3).

## 2 The receipt's `es` block

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| (any other) | - | OBT-ES-2-01 | The block shall hold only the two members below. |
| `kind` | M | OBT-ES-2-02 | It shall be the AEAT's invoice type (list L2 of the VERI\*FACTU record designs; `ClaveTipoFactura`), and it shall fit `document.type`: F1 («Factura (art. 6, 7.2 y 7.3 del RD 1619/2012)») → 380 or 386 (a prepayment invoice, invoicing regulation art. 2.1); F2 («Factura Simplificada y Facturas sin identificación del destinatario art. 6.1.d) RD 1619/2012») → 380; F3 («Factura emitida en sustitución de facturas simplificadas facturadas y declaradas») → 380; R1 to R4 («Factura Rectificativa») → 381 or 383; R5 («Factura Rectificativa en facturas simplificadas») → 381 or 383. |
| `kind` = F2, R5 | - | OBT-ES-2-03 | `document.simplified` true shall go with the kind F2 or R5. The other way does not hold: F2 also holds a full invoice that does not name its buyer (invoicing regulation art. 6.1 d)). |
| `rectification` | C | OBT-ES-2-04 | It shall be present exactly when `kind` is R1 to R5, and it shall be `I`: a rectificativa «por diferencias» (list L3; `TipoRectificativa`), which states the change only. The invoicing regulation sets the two ways (art. 15.5, second paragraph): «bien indicando directamente el importe de la rectificación, con independencia de su signo, bien tal y como queden tras la rectificación efectuada»; only their codes, `I` and `S`, are the AEAT's. A rectificativa «por sustitución» (`S`) states the whole invoice again. It gets no receipt in version 0. **[open: design]** |
| - | - | OBT-ES-2-05 | Each `report` entry's `to` shall be an authority of its regime (OBT-ES-1-03). |

**Documents with no receipt in version 0.** A rectificativa «por sustitución» (OBT-ES-2-04). A document with the
«recargo de equivalencia» (LIVA arts. 148 to 163; the surcharge itself, arts. 156 to 161): the invoice adds the surcharge, apart from the VAT, to its total, so
Part 3 OBT-RCP-5.3-08 (gross = net + VAT) cannot hold it. **[open: design]** for both. A self-billed invoice
(«facturación por el destinatario», invoicing regulation art. 5) is not covered either.

## 3 The `es` block of a decision

| Id | Requirement |
| --- | --- |
| OBT-ES-3-01 | The block shall hold only `aeat_code` and `mention`. |
| OBT-ES-3-02 | Spain has no region with rates of its own (`regions` is empty). Canarias, Ceuta and Melilla are outside the territory where the Ley del IVA applies: LIVA art. 3.Dos.1.º excludes «en el Reino de España, Ceuta y Melilla» (a)) and «En el Reino de España, Canarias» (b)), as Directive Art. 6(1)(b) and (2)(c) and (d) do. A supply placed there is outside Spain for VAT: goods go out as an export (E2), a service is not subject (N2). The categories L (IGIC, Canarias) and M (IPSI, Ceuta and Melilla) are those territories' own taxes, outside this annex. So a decision placed in Spain shall name no `place_of_supply.region` (Part 3 OBT-RCP-5.5-24). **[open: design]** The EU country code of these territories is ES, so a receipt cannot tell a place there from a place in Spain. |
| OBT-ES-3-03 | A Spanish act in `law` shall be cited by a code from Annex A of this annex. |
| OBT-ES-3-04 | A decision with no VAT (category Z, E, AE, K, G or O) shall carry `aeat_code`; a decision with VAT shall carry none. The code is what the AEAT's record of the line carries (`CalificacionOperacion` or `OperacionExenta`). |
| OBT-ES-3-05 | `aeat_code` shall be one of the ten codes of Annex B: S1, S2, N1, N2 (list L9) and E1 to E6 (list L10) of the AEAT's record designs (version 1.0 of 28 October 2024). E7 and E8 are of the IGIC (the validations document, clause 5.2.1), outside this annex. |
| OBT-ES-3-06 | The code shall go with the decision's `vat_category` and, when both give one, its `vatex` (Annex B). A decision of S1 with category E is a margin scheme: it shall carry `scheme` = `margin_scheme`, so Part 3 OBT-RCP-5.5-15 holds its `vatex` to VATEX-EU-D, F, I or J. The twin's `categories` holds one VATEX code per category, so S1's E is null there, and this rule holds the rest. |
| OBT-ES-3-07 | `mention` is optional. When `mention` is present and the document carries words the law fixes, it shall hold them, compared without regard to capital letters: «inversión del sujeto pasivo» for a decision of category AE, whose customer is liable, whatever its code (invoicing regulation art. 6.1 m): «En el caso de que el sujeto pasivo del Impuesto sea el adquirente o el destinatario de la operación, la mención “inversión del sujeto pasivo”»; in the twin, the slot `customer_liable_mention`); for a margin scheme, by its VATEX code, «régimen especial de las agencias de viajes» (VATEX-EU-D, art. 6.1 n)), «régimen especial de los bienes usados» (VATEX-EU-F), «régimen especial de los objetos de arte» (VATEX-EU-I) or «régimen especial de las antigüedades y objetos de colección» (VATEX-EU-J) (art. 6.1 o)); in the twin, `national.margin_scheme_mentions`, by VATEX code. The mention may hold more words, such as the article. For an exemption the law fixes no words: «una referencia a las disposiciones correspondientes de la Directiva 2006/112/CE [...] o a los preceptos correspondientes de la Ley del Impuesto o indicación de que la operación está exenta» (art. 6.1 j)). So a checker reads no words in the mention of an exempt decision. A mention on the receipt is a copy for comparison; the document carries the mention the law requires. |
| OBT-ES-3-08 | A Spanish article in `law` shall be written in one form only, the form in which the Spanish acts cite their own articles: the article number and its Latin insertion (`20 bis`, `163 duovicies`), then each level that the act prints, in its printed form. An apartado in words (`Uno` to `Dieciséis`; `Primero`, `Segundo`) and a number (`1`, `1.º`, `1.ª`, `2.º bis`) follow a point; a letra (`a)`, `ñ)`, `A)`) follows a point after the article or an apartado in words, and a space after a number or another letra; a level after a letra follows a space. Where the LexPin path has a párrafo (`sub`, LEXPIN-4-14), and nowhere else, the level after it follows `, párrafo `, the párrafo's ordinal word (`primero` to `décimo`; the párrafo with the place's label is the first) and `, `: before a letra in a place where two or more párrafos each print a list from a) (`79.Cinco, párrafo segundo, a)`; four places of the Ley del IVA and two of the RIVA), and before a número of RIVA art. 20, whose first apartado has no number (`20, párrafo primero, 1.º`). The acts add a párrafo to an article's form in the same way («91.dos.1.6.º, párrafo segundo»). `20.Uno.13.º b)`, `84.Uno.2.º a)`, `163 duovicies.Uno.c)` and `24.2 a)` (RIVA) are in this form. A number the act prints as `1º` is written `1.º`. A disposición adicional of the Ley del IVA is `disposición adicional` and its ordinal (`disposición adicional sexta`), and a level under it follows by the rules of a level under an article (`disposición adicional sexta.2.º`), under `ES-LIVA` only: the pattern, one for every act, takes these words under any code, and the check refuses them under another. Pattern: `national_article_pattern` in `receipt-v0/es-annex-v0.json`. It reads every article and level of the Ley del IVA, the RIVA and the invoicing regulation in force on 4 December 2026 or from 1 January 2027, and every disposición adicional of the Ley del IVA and its levels (2,802 places), except a level that the act marks with a prime (`a')`, `b'')`; 120 places: most are below a letra, and LIVA 20.Uno.23.º a´) to j´) and 9 bis.Tres a´) to c´), which a párrafo prints after the last letra, are levels of the número and of the apartado: the law cites «artículo 20.Uno.23.º, letra e’)», art. 91.Uno.2.2.º) and the two levels that LIVA art. 83.Dos.3.ª numbers `i.` and `ii.`. **[open: design]** The receipt's `article` (Part 3, Annex A.1) holds no prime sign, so in version 0 a decision cites such a level by the level above it (`84.Uno.2.º a)` for `84.Uno.2.º a) a')`, `20.Uno.23.º` for `20.Uno.23.º e')`). The law prints the prime as `'`, `´` or `’`. The same holds for `i.` and `ii.` (cited as `83.Dos.3.ª`). |
| OBT-ES-3-09 | A decision placed in Spain whose `basis.rate` is `national_list_item` (OBT-RCP-5.5-19) shall cite the item in `law`: an `ES-LIVA` entry with an item of art. 91. An item is a número of `91.Uno.1`, `91.Uno.2`, `91.Uno.3`, `91.Dos.1` or `91.Dos.2` (`91.Uno.2.1.º`, the transport of passengers and their luggage); `91.Uno.4` or one of its two números (an object of art delivered by its author is `91.Uno.4.1.º`); or `91.Uno.5`. Where a número's letras are items, the item is the letra (`91.Uno.1.6.º a)`, `91.Uno.1.6.º c)`, `91.Dos.1.1.º a)` «el pan común»); where they exclude or set conditions, the item is the número alone (`91.Uno.1.1.º`, `91.Uno.2.10.º`, `91.Dos.1.2.º`). `91.Uno.1.6.º b)` is repealed («Suprimida»). Beside it, `law` shall cite the Directive point the item applies (OBT-RCP-5.5-36): `Annex III(5)` for `91.Uno.2.1.º`, `Annex III(1)` for `91.Dos.1.1.º a)`. Pattern: `list_item_pattern` in `receipt-v0/es-annex-v0.json`; it takes these 45 items and no other form. |
| OBT-ES-3-10 | The place that a Spanish `law` entry's `ref` names (Part 3 OBT-RCP-5.5-37; Part 10 OBT-REF-7-04) shall be the path read from its `article`, level by level, by the kinds and the label rule of LexPin (LEXPIN-4-11, LEXPIN-4-12). The article is `art`, with its insertion (`20 bis` is `art_20-bis`). The first level under the article is an apartado, `par`, where the act prints it as a word (`Uno`, `Primero`) or as a number with no ordinal mark (the `2` of `24.2 a)`). Every other level is `pnt`: a número (`2.º`, `1.ª`, `2.º bis`, and a number under an apartado, the `2` of `91.Uno.2`), a word under a número (`Primero` in `22.Uno.3.º.Primero`) and a letra (`a)`, `ñ)`, `A)`). So `84.Uno.2.º a)` is `art_84/par_uno/pnt_2/pnt_a`, and `91.Uno.2.1.º` is `art_91/par_uno/pnt_2/pnt_1`. The check reads `article` into its path; it does not write a path into `article`, because the law prints a número as `2` (`91.Uno.2`, «número 2 del apartado uno del artículo 91») or as `13.º` (`20.Uno.13.º`), and a path keeps the label only. A disposición adicional is `dsp`, labelled by its series word and its ordinal, and its levels are read as an article's (`disposición adicional sexta.2.º` is `dsp_adicional-sexta/pnt_2`). A párrafo that the form names (OBT-ES-3-08) is `sub`, with its count (`79.Cinco, párrafo quinto, a)` is `art_79/par_cinco/sub_5/pnt_a`; `20, párrafo primero, 1.º` of the RIVA is `art_20/sub_1/pnt_1`). The check holds no text of the law, so a level written with another capital or ordinal mark than the act prints (`A)` for `a)`, `1.ª` for `1.º`) reads into the same path: the act's own printed form is the issuer's to write (OBT-ES-3-08). |
| OBT-ES-3-11 | A decision placed in Spain that charges Spain's VAT (a category other than Z, E, AE, K, G and O) on the receipt of a seller whose own State governs it (Part 3 OBT-RCP-5.5-18) shall cite, under `ES-LIVA`, the article that sets its rate: `90.Uno` for the general rate, or the item of art. 91 for a reduced one (OBT-ES-3-09). Another Spanish article, such as the place article `70.Uno.4.º a)` of an electronic service to a consumer in Spain, may be cited beside it and does not replace it. In the twin, the general rate's article is `national.general_rate_article`. |

The 0 % rate of LIVA art. 91.Cuatro (goods given to a non-profit entity of Ley 49/2002 art. 2) is a rate of a
provision, not of a list item: a decision of category Z cites `ES-LIVA` `91.Cuatro`, with `aeat_code` S1.

## 4 The `es` block of `withholding`

The buyer withholds IRPF (the personal income tax) on the professional and some other income of an individual seller
(Ley 35/2006, LIRPF, art. 99; Reglamento del IRPF, Real Decreto 439/2007, RIRPF, arts. 75 and 76). The duty «nacerá
en el momento en que se satisfagan o abonen las rentas correspondientes» (RIRPF art. 78.1), so the receipt states what
was known at issue. The invoicing regulation asks no IRPF item on the invoice (art. 6.1).

| Id | Requirement |
| --- | --- |
| OBT-ES-4-01 | The block shall hold no member but `basis` and `waiver`. |
| OBT-ES-4-02 | When `applies` is true, `basis` shall name the head of the RIRPF and `rate` shall equal its rate. `rirpf_95_1_professional` 15 % (art. 95.1: «se aplicará el tipo de retención del 15 por ciento sobre los ingresos íntegros satisfechos»); `rirpf_95_1_professional_start` 7 % (the year a professional activity starts and the two after it, art. 95.1, second paragraph); 7 % for the four cases of art. 95.1, fourth paragraph: `rirpf_95_1_a_municipal_collector` («Recaudadores municipales»), `rirpf_95_1_b_insurance_intermediary`, `rirpf_95_1_c_lottery_delegate`, `rirpf_95_1_d_low_income_activity` (the IAE groups of letter d), or a service of the performing, audiovisual and musical arts, when last year's income of those activities was below €15,000 and more than 75 % of the seller's work and business income); `rirpf_95_4_1_pig_poultry` 1 % and `rirpf_95_4_2_agriculture_livestock` 2 % (art. 95.4); `rirpf_95_5_forestry` 2 % (art. 95.5); `rirpf_95_6_objective_estimation` 1 % (the businesses of art. 95.6.2.º under the objective estimation); `rirpf_100_urban_lease` 19 % (art. 100, the lease of urban property, VAT left out of the base); `rirpf_101_1_image_rights` 24 % (art. 101.1); `rirpf_101_2_other` 19 % (art. 101.2: industrial property, technical assistance, the lease of movable goods, of a business or of mines); `rirpf_101_2_intellectual_property` 15 %, `rirpf_101_2_intellectual_property_reduced` 7 % and `rirpf_101_2_author_advance` 7 % (art. 101.2). When `applies` is false, `basis` shall be absent. |
| OBT-ES-4-03 | When the income gives a right to the deduction of LIRPF art. 68.4 (Ceuta and Melilla), the rates of art. 95.1 «se reducirán en un 60 por ciento», and so does the rate of art. 100 for a property in Ceuta or Melilla: `rirpf_95_1_professional_ceuta_melilla` 6 %, `rirpf_95_1_reduced_ceuta_melilla` 2.8 % (each 7 % of art. 95.1), `rirpf_100_urban_lease_ceuta_melilla` 7.6 %. The law prints the cut, not the rates: 6, 2.8 and 7.6 are 40 % of 15, 7 and 19. |
| OBT-ES-4-04 | When no withholding applies because the law excepts the income, `waiver` shall name the exception: `rirpf_75_3_a_exempt_income` (RIRPF art. 75.3 a): «Las rentas exentas y las dietas y gastos de viaje exceptuados de gravamen»); `rirpf_75_3_g_1_employee_housing`, `rirpf_75_3_g_2_lease_max_900` (a lessee pays one lessor at most €900 a year) and `rirpf_75_3_g_3_lessor_without_zero_quota` (art. 75.3 g) 1.º to 3.º); `rirpf_95_6_3_direct_estimation` (a business of art. 95.6.2.º that tells the payer it uses the direct estimation, art. 95.6.3.º); `lirpf_99_2_diplomatic_mission` (LIRPF art. 99.2: «En ningún caso estarán obligadas a practicar retención o ingreso a cuenta las misiones diplomáticas u oficinas consulares en España de Estados extranjeros»). The law asks no words on the document for any of them: each rests on a communication to the payer, or on proof given to the payer (`withholding_waivers`, all null). A buyer who is not a withholder (RIRPF art. 76.1: a private person; a foreign buyer with no permanent establishment) is no waiver: `applies` is false, with no `waiver`. |
| OBT-ES-4-05 | Version 0 sets `withholding` for an individual seller only. A company seller's withholding under the corporate income tax is not covered yet. **[open: country]** A seller in the Basque Country or Navarra: the withholding may go to its Diputación Foral or to Navarra (Concierto Económico arts. 8 and 11; Convenio Económico arts. 11 and 13), under their own rules, which are not read yet. **[open: country]** Industrial property or technical assistance billed in a professional activity: art. 101.2 (19 %, «cualquiera que sea su calificación») and art. 95.1 (15 %) can both be read to apply. |

## 5 Events the status follows in Spain

| Event | Status (Part 3 clause 9.7) |
| --- | --- |
| A rectificativa «por diferencias» (R1 to R5, `rectification` = `I`) corrects the document (invoicing regulation art. 15) | corrected (Part 3 OBT-RCP-5.3-14, clause 9.7), when the same issuer sealed both; the rectificativa gets its own receipt, whose `preceding` names this one's `address` |
| A rectificativa «por sustitución» (`S`) replaces the document | **[open: design]**: it gets no receipt in version 0 (OBT-ES-2-04) |
| A VERI\*FACTU record of cancellation («registro de facturación de anulación»): the invoice was issued in error (Real Decreto 1007/2023, Reglamento, art. 11.1: «cuando se haya emitido erróneamente una factura») | invalid |
| An F3 replaces simplified invoices («en sustitución o canje de facturas simplificadas», not a rectificativa, invoicing regulation art. 15.6) | the F3's receipt names the simplified invoices in `preceding`; what becomes of their receipts is **[open: design]** |

Only a rectificativa changes an invoice: «Únicamente tendrán la consideración de facturas rectificativas las que se
expidan por alguna de las causas previstas en los apartados 1 y 2» (invoicing regulation art. 15.6).

## 6 The Business Key in Spain

| Id | Requirement |
| --- | --- |
| OBT-ES-6-01 | The national source code of a key's facts (Part 1 Annex A.2) is `ES-AEAT`, the Agencia Estatal de Administración Tributaria: the login to its Sede electrónica and its «Censo de Empresarios, Profesionales y Retenedores» (Real Decreto 1065/2007, arts. 3.2 and 16.1: «Corresponde a la Agencia Estatal de Administración Tributaria la formación y el mantenimiento de los censos»; the certificate of the «situación censal», art. 70.2). No other Spanish code is a key's source in version 0. **[open: country]** A business whose domicilio fiscal is in Álava, Bizkaia, Gipuzkoa or Navarra files its census declarations with its Diputación Foral or with Navarra, and with the AEAT only where it files returns there (Real Decreto 1065/2007, disposición adicional cuarta; Concierto Económico art. 46.Tres; Convenio Económico art. 46.3). The AEAT's census may not hold it. The foral administrations' codes wait. |
| OBT-ES-6-02 | A Spanish company's register number is not its tax number. The AEAT assigns the NIF (Real Decreto 1065/2007 art. 22.1). The Registro Mercantil keeps the company's «hoja registral» and gives through BRIS «su número de registro y su Identificador Único Europeo (EUID)», not its NIF (Código de Comercio art. 17.5, as Ley 11/2023 art. 35 worded it). A NIF is given before the company is entered in the register, and stays provisional until the register's certificate (Real Decreto 1065/2007 art. 24.2). So the register's data through BRIS may back a Spanish company's `business.euid`, never its `business.tax_id` (Part 1 OBT-KEY-5.5-04). **[open: country]** The EUID's form for Spain's registers. |
| OBT-ES-6-03 | The first character of a NIF does not decide `legal_form`. An entity's letter shows the form the AEAT was told (Orden EHA/451/2008 art. 3: «A. Sociedades anónimas. B. Sociedades de responsabilidad limitada», G an association, J a «sociedad civil» with or without legal personality, and so on). A NIF is given before the company is entered in the register (OBT-ES-6-02), and the letters N and W show no form (arts. 4 and 5). An issuer shall state `company` only from the company's register (BRIS). It shall state `sole_trader` only for a natural person (Real Decreto 1065/2007 arts. 19 and 20) whose business or professional activity the census shows with a declaración de alta and no declaración de baja (arts. 3.2 a), 9 and 11), read within the form's freshness (Part 1 Annex A.3). An entity with no legal personality has no form in version 0 (Part 1 OBT-KEY-5.3-02). **[open: country]** A «sociedad cooperativa» (F), and whether the census's own form and date of entry in the register (arts. 7 c) and 4.2 g)) may back `company`. |
| OBT-ES-6-04 | `activity_registered_at_least_years` shall count from the start date of the activity as the AEAT's census shows it, never from a date the business gave, in whole years after the end of that day. A declaración de baja ends it (Real Decreto 1065/2007 art. 11). **[open: country]** Which date of the census: the census data of arts. 4 to 8 name none, and art. 9.4 has the alta filed «con anterioridad al inicio de las correspondientes actividades». The order that approves the census forms (modelos 036 and 037) and the certificate of the situación censal settle it. |

## 7 A session's invoices in Spain (informative)

This clause sets out what Spanish law says about the invoices of a session (Part 11 clause 12) when Spain's invoicing
rules apply (Directive Art. 219a). It takes each way a session is paid in turn (`settles`, Part 11 OBT-TRM-12-09).

OBT checks none of it. The seller issues the invoices those rules ask for (Part 11 OBT-TRM-12-04), and its software
applies them. The quotes are from the Ley del IVA and the invoicing regulation as in force on 4 December 2026.

- **When the invoice is due.** «Las facturas deberán ser expedidas en el momento de realizarse la operación. No
  obstante, cuando el destinatario de la operación sea un empresario o profesional que actúe como tal, las facturas
  deberán expedirse antes del día 16 del mes siguiente a aquél en que se haya producido el devengo del Impuesto
  correspondiente a la citada operación» (invoicing regulation art. 11.1).
- **One invoice for a month.** «Podrán incluirse en una sola factura distintas operaciones realizadas en distintas
  fechas para un mismo destinatario, siempre que las mismas se hayan efectuado dentro de un mismo mes natural» (art.
  13.1). It is issued «como máximo el último día del mes natural en el que se hayan efectuado las operaciones», or,
  for a business customer, «antes del día 16 del mes siguiente» (art. 13.2).
- **`each_unit` and `before`.** The money comes with or before the units. A payment before the supply is a tax point
  of its own, «por los importes efectivamente percibidos» (LIVA art. 75.Dos), and it has its invoice: «También deberá
  expedirse factura y copia de esta por los pagos recibidos con anterioridad a la realización de las entregas de
  bienes o prestaciones de servicios» (invoicing regulation art. 2.1). **[open: country]** Whether one invoice of art.
  13 may hold a month's payments made before their units, or each payment needs its own invoice.
- **`after`.** The units come first. A service supplied over a time, whose price falls due in parts, is an «operación de
  tracto sucesivo o continuado», with its tax point «en el momento en que resulte exigible la parte del precio que
  comprenda cada percepción» (LIVA art. 75.Uno.7.º). A service supplied at once and paid in parts is not: its tax point
  is its supply (art. 75.Uno.2.º), or each payment made before it (art. 75.Dos). In `after`, each taking of money by the
  seller ends a period (Part 11 OBT-TRM-12-09). **[open: country]** Whether the part of the price is «exigible» when the
  period ends or when the seller takes the money.
- **A business customer in another Member State** (the service taxed there, LIVA art. 69.Uno.1.º). Its invoice is due
  before the 16th day of the month after the tax point (invoicing regulation art. 11.1), and the document carries
  «inversión del sujeto pasivo» (art. 6.1 m)).

## Annex A (normative): Spanish act codes

| Code | Act | Act key (LexPin) |
| --- | --- | --- |
| `ES-LIVA` | Ley 37/1992, de 28 de diciembre, del Impuesto sobre el Valor Añadido | `es:l.1992.37` |
| `ES-RIVA` | Reglamento del Impuesto sobre el Valor Añadido | `es:riva` |
| `ES-RD-1624-1992` | Real Decreto 1624/1992, de 29 de diciembre (it approves the RIVA and prints it) | `es:rd.1992.1624` |

The act key is the act part of a legal reference (LexPin LEXPIN-5-05). A `law` entry's optional `ref` names it. The
RIVA is the text that Real Decreto 1624/1992 approves, and the annex data says so (`approving_acts`): two acts, each
with its own articles (LexPin LEXPIN-5-07).

A disposición adicional of the Ley del IVA is cited under `ES-LIVA` with its own form (OBT-ES-3-08): it is a part of
that act, not an act of its own. The invoicing regulation (approved by Real Decreto 1619/2012) and the VERI\*FACTU
regulation (approved by Real Decreto 1007/2023) have no code: a decision cites neither. **[open: waits]** Their act
keys, until LexPin's register for Spain names them.

## Annex B (normative): the AEAT's codes and the EU VAT categories

The words of each code are the AEAT's (`es-annex-v0.json`, `exemption_codes.*.mentions`), from the lists L9 and L10 of
its record designs. S2 has the law's words instead («inversión del sujeto pasivo», invoicing regulation art. 6.1 m)).
A checker compares only the words the law fixes (OBT-ES-3-07). In the data file, `categories` maps each allowed
category to its VATEX code (`null`: the category alone).

The column "Source" says what gives a row its category (in the data file, `category_source`):

- **Law** (`law`): the law gives the category. The column "Directive" names the provisions of the VAT Directive that
  the code's provisions of the Ley del IVA apply. An exemption is E. Goods that leave the EU under Arts. 146 and 147
  are G. An intra-Community supply under Art. 138(1), to a buyer that gives its VAT number, a transfer of own goods
  under Art. 138(2)(c), or a supply from a call-off stock (Art. 17a(3) with Art. 138(1)), is K. A supply for which the
  customer is liable (Arts. 194 to 199a) is AE. A supply that no Member State taxes is O. A VATEX code in the row is the
  one that the CEF VATEX code list (version of 15 May 2026) gives for those provisions. When no Directive provision was
  found for one part of the code, the row names that part; its category is the one that the Ley del IVA's own words
  give («Estarán exentas»: E; «No estarán sujetas»: O; goods «expedidos o transportados fuera de la Comunidad»: G).
- **Convention** (`convention`): EN 16931 has no category for what the law does, the supply cannot meet the rule of the
  category the law gives, or no Directive provision was found. The row names the category that this annex uses. The
  list after the table says why.

A row with a Law category and a Convention category says which is which. In the data file, such a code is
`convention`.

A VAT engine is not a source. OBT-ES-3-06 checks the category of each issuer, the first issuer included, against this
table. When a row has two or more categories, the decision takes the one that fits its supply.

| Code | The AEAT's words | Legal basis | Directive | Category | VATEX | Source |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | Operación Sujeta y No exenta - Sin inversión del sujeto pasivo. | A taxed supply, the seller liable; here only a line with no VAT: the 0 % rate on goods given to a non-profit entity (LIVA art. 91.Cuatro) or a margin scheme (arts. 135 to 139; arts. 141 to 147) | 91.Cuatro: none found. A margin scheme: Arts. 306 to 310 (travel agents), Arts. 311 to 325 (second-hand goods, works of art, collectors' items and antiques) | Z (the 0 % rate), or E in a margin scheme only (OBT-ES-3-06) | -, or VATEX-EU-D, F, I or J | Convention |
| S2 | Operación Sujeta y No exenta - Con Inversión del sujeto pasivo | LIVA art. 84.Uno.2.º, 3.º and 4.º | 2.º a): Arts. 194 and 196. b): Art. 198(2). c): Art. 199(1)(d) with Annex VI. d): Art. 199a(1)(a) and (b), until 31 December 2026. e): Art. 199(1)(c), (e) and (g). f): Art. 199(1)(a) and (b). g): Art. 199a(1)(c), (h) and (j), until 31 December 2026. 3.º a): Arts. 141 and 197. 3.º b): Art. 196 for the services of art. 69 (Directive Art. 44), Art. 194 for those of art. 70. 4.º: Art. 195 | AE | VATEX-EU-AE | Law |
| N1 | Operación No Sujeta artículo 7, 14, otros. | LIVA art. 7 and others (art. 14, an intra-Community acquisition) | 7.1.º: Arts. 19 and 29. 7.2.º and 7.4.º: Art. 16. 7.3.º, 7.7.º and 7.10.º: Arts. 16 and 26(1), a contrario. 7.5.º: Art. 10. 7.8.º: Art. 13. Art. 14: Art. 3. 7.6.º, 7.9.º, 7.11.º and 7.12.º: none found (O: «No estarán sujetas al impuesto», art. 7) | O | VATEX-EU-O | Law |
| N2 | Operación No Sujeta por Reglas de localización. | LIVA arts. 68 to 72: a supply placed outside Spain | Arts. 31 to 39 and 43 to 59a (the place); Arts. 194 and 196 with AE (the customer liable in its Member State) | AE (a business in another Member State, which owes the VAT) or O (no Member State taxes the supply) | VATEX-EU-AE with AE, VATEX-EU-O with O | Law |
| E1 | Exenta por el artículo 20 | LIVA art. 20 | 20.Uno: 1.º to 7.º: Art. 132(1)(a) to (g). 8.º: Art. 132(1)(g) and (h). 9.º: Art. 132(1)(h) and (i). 10.º to 14.º: Art. 132(1)(j) to (n). 15.º: Art. 132(1)(p). 16.º: Art. 135(1)(a). 17.º: Art. 135(1)(h). 18.º: Art. 135(1)(b) to (g). 19.º: Art. 135(1)(i). 20.º: Art. 135(1)(k). 22.º: Art. 135(1)(j). 23.º: Art. 135(1)(l). 24.º and 25.º: Art. 136(a) and (b). 26.º (services of authors): Art. 376 with Annex X Part B(2). 28.º: Art. 132(1)(o) | E | - | Law |
| E2 | Exenta por el artículo 21 | LIVA art. 21 | 1.º, 2.º and 4.º: Art. 146(1)(a) to (c) and Art. 147. 3.º and 5.º: Art. 146(1)(d) and (e). 6.º: Art. 153. 7.º: none found (G: goods «expedidos o transportados fuera de la Comunidad», art. 21.7.º) | G (goods that leave the EU: 1.º, 2.º, 4.º and 7.º) or E (the services: 3.º, 5.º and 6.º) | VATEX-EU-G with G; none named with E | Law |
| E3 | Exenta por el artículo 22 | LIVA art. 22 | Uno to Siete: Art. 148. Ocho to Once: Art. 151. Doce: Art. 152. Catorce: Art. 142. Quince: Art. 153. Trece: Art. 371 with Annex X Part B(10), as the DGT reads it (V0406-18); Art. 371 is for a State that exempted the transactions on 1 January 1978, and Art. 376 gives Spain points (2), (11) and (12) of Annex X Part B only | E | - | Law |
| E4 | Exenta por los artículos 23 y 24 | LIVA arts. 23 and 24 | Arts. 155 to 161 | E | - | Law |
| E5 | Exenta por el artículo 25 | LIVA art. 25 | Uno: Art. 138(1); excise goods to a person of art. 14.Uno (art. 14.Tres): Art. 138(2)(b). Dos: Art. 138(2)(a). Tres: Art. 138(2)(c). Cuatro: Art. 17a(3) with Art. 138(1) | K (a buyer that gives its VAT number, a transfer of own goods, a call-off stock: Uno, Tres and Cuatro) or E (a new means of transport to a buyer with no VAT number: Dos) | VATEX-EU-IC with K; none named with E | Law (K); Convention (E) |
| E6 | Exenta por otros | LIVA, another article: art. 20 bis (goods a platform facilitates), art. 140 bis (investment gold), art. 143 (travel agents, journeys outside the EU), and others | Arts. 136a, 346, 347 (art. 140 bis.Uno.2.º, an agent) and 309 (with Art. 153); for another article, the provision it applies | E | - | Law |

Why each "Convention" category has its category:

- **The 0 % rate** (S1 with Z; LIVA art. 91.Cuatro: «Se aplicará el tipo del 0 por ciento a las entregas de bienes realizadas en
  concepto de donativos a las entidades sin fines lucrativos»): no Directive provision was found. EN 16931 has Z for a
  zero rate. A Z line states no reason (BR-Z-10; Part 3 OBT-RCP-5.5-12), and a Spanish invoice needs none here: it
  states the rate (invoicing regulation art. 6.1 g)), and a reason only for an exempt operation (art. 6.1 j)). So this
  annex uses Z.
- **A margin scheme** (S1 with E): EN 16931 has no category for a margin scheme. The CEF VATEX list says that
  VATEX-EU-D, -F, -I and -J are for use with category E only.
- **A category whose rule the supply cannot meet** (E5 with E): LIVA art. 25.Dos (Directive Art. 138(2)(a)) is an
  intra-Community supply of a new means of transport to a person of art. 14.Uno (a flat-rate farmer, a business whose
  supplies are all exempt, a legal person not acting as a business) or to any other person that is not a business. K
  needs the buyer's VAT number (BR-IC-02). For a buyer with no VAT number, this annex uses E.

No Spanish code is Z where its law asks the invoice for a reason: the exemptions (E1 to E6) state one under art. 6.1
j), with E, and so does a margin scheme (art. 6.1 n) and o)).

A decision of S1 with E shall have `scheme` = `margin_scheme` (OBT-ES-3-06), so Part 3 OBT-RCP-5.5-15 holds its VATEX
code to D, F, I or J; the twin holds one VATEX code per category, so S1's E is null there. The table is list L9
and list L10 of «Diseños de registro de facturación (v1.0)», `DsRegistroVeriFactu.xlsx`, version 1.0 of 28 October
2024 (SHA-256 `40ce191aa1def6e44a5f1e86d7ece727258745b34e3fe4d6abe1468252dac2ca`), and the meaning of each code is the
AEAT's validations document, version 1.2.2, clauses 5.1.1 and 5.2.1. The SII uses the same codes.

## Annex C (normative): the members only Spain has

`national.regime_authorities` maps each reporting regime to the codes of the authorities its reports go to
(OBT-ES-1-03): `ES-SII` and `ES-VERIFACTU` to `ES-AEAT`; `ES-TICKETBAI` to `ES-DFA`, `ES-DFB` and `ES-DFG`;
`ES-NAVARRA` to `ES-HTN`.

`national.margin_scheme_mentions` maps the VATEX code of each margin scheme to the words the invoice carries for it
(OBT-ES-3-07; invoicing regulation art. 6.1 n) and o)): `VATEX-EU-D` «régimen especial de las agencias de viajes»,
`VATEX-EU-F` «régimen especial de los bienes usados», `VATEX-EU-I` «régimen especial de los objetos de arte»,
`VATEX-EU-J` «régimen especial de las antigüedades y objetos de colección».

Only Spain has these members (Part 7 OBT-ANX-4-03).

## Annex D (normative): the register for Spain (LexPin)

**[open: waits]** until LexPin's text is published; its code and test vectors hold the register until then. The
register of Spain's acts for a legal reference is LexPin's (LexPin v0, https://github.com/lexpin-standard/lexpin). It
holds the kinds of act, the rule that makes a key from an act's official number, the codes cited by a name and the
worked examples. Annex A of this annex gives the act key of each act code.

## Annex E (informative): example

Spain's example receipt (`receipt-v0/example-claims-es.json`): a Spanish seller supplies a German business buyer with a
service. The customer is liable in Germany (LIVA art. 69.Uno.1.º, read a contrario; Directive Arts. 44 and 196). The
decision's Spanish `law` entry carries its `ref` (OBT-ES-3-10), which names the BOE's consolidated text of the LIVA that
states «Última actualización, publicada el 25/11/2026» (LexPin LEXPIN-4-09). The seller's tax number `ESB12345675` is a
counting pattern that fails its check digit, as `PT123456780` in Part 3's example does: it is no business's number. The other
members are as in Part 3 Annex B.

<!-- begin example es: made by spec/examples-in-text.mjs; never edit by hand -->

**As a person reads it.**

| Field | Value |
| --- | --- |
| Document kind | `F1` |
| VAT decisions: AEAT code | `N2` |
| VAT decisions: Mention on the document | "Inversión del sujeto pasivo" |
| VAT decisions: Legal basis | `ES-LIVA` Art. 69.Uno.1.º (a contrario) |
| VAT decisions: Ref | `es:l.1992.37@2026-11-25/art_69/par_uno/pnt_1!a-contrario` |

**As software reads it** (the `es` blocks and each decision's category and Spanish `law` entries only; from `receipt-v0/example-claims-es.json`).

```json fold
{
  "obt": {
    "es": {
      "kind": "F1"
    },
    "decisions": [
      {
        "vat_category": "AE",
        "vatex": "VATEX-EU-AE",
        "es": {
          "aeat_code": "N2",
          "mention": "Inversión del sujeto pasivo"
        },
        "law": [
          {
            "act": "ES-LIVA",
            "article": "69.Uno.1.º",
            "reading": "a_contrario",
            "ref": "es:l.1992.37@2026-11-25/art_69/par_uno/pnt_1!a-contrario"
          }
        ]
      }
    ]
  }
}
```

<!-- end example es -->

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 14 December 2026 | First text: scope, the `es` blocks, the AEAT's ten codes with their categories (engine-checked where the engine renders them), the reporting regimes and their authorities, the keeping period, the tax point, the IRPF withholding heads and exceptions, the status events, the Business Key in Spain, a session's invoices (informative) and the act codes. |
| v0 working draft | 14 December 2026 | OBT-ES-3-10: Spain's form of a place in a `ref` (it said that a Spanish entry carries no `ref` in version 0). The check reads `article` into a LexPin path by LexPin's kinds and label rule; a disposición adicional still names none (**[open: waits]**). Annex E shows a `law` entry with its `ref`. |
| v0 working draft | 14 December 2026 | Review. Scope: OBT-ES-3-02, 3-03, 3-08, 3-09 and 3-10 hold on every receipt (Part 3 OBT-RCP-4-04), and a decision that charges Spain's VAT on a receipt another State governs cites the Spanish article that sets its rate (Part 3 OBT-RCP-5.5-18, which asks it since Spain has an annex): LIVA art. 90.Uno or the item of art. 91. Spain's VAT pack: none yet (**[open: build]**). OBT-ES-3-06: S1 with category E carries `scheme` = `margin_scheme` (the twin keeps E null: one VATEX code per category). OBT-ES-3-08: a disposición adicional under `ES-LIVA` only. OBT-ES-3-09 and `list_item_pattern`: exactly the 45 items of art. 91, with `91.Uno.4`'s two números and each número's letra where its letras are items. OBT-ES-3-10: a capital or an ordinal mark is the issuer's to write as the act prints it; the six RIVA forms that name two or three places (a second list of letras in a párrafo of its own) are **[open: waits]** until LexPin says when a path writes a párrafo before a letra; OBT-ES-3-08 counts places (2,710 and 120). Annex E: the LIVA's edition is 2026-11-25, the day the BOE's consolidated text states (it said 2026-02-28, the day of an older copy). |
| v0 working draft | 14 December 2026 | Annex B rests on the law, as Portugal's: each code names the provisions of the VAT Directive that its articles of the Ley del IVA apply (a new column "Directive"; E1 by número of art. 20.Uno), and its source is Law (S2, N1, N2, E1 to E4, E6) or Convention (S1: no Directive provision was found for the 0 % rate of art. 91.Cuatro, and EN 16931 has no category for a margin scheme; E5, whose E is a Convention); a part of a Law code with no Directive provision found takes the category of the Ley del IVA's own words. A VAT engine is no longer a source, and the [open: waits] on the "Authority text" rows is closed. E5 also takes E, for a new means of transport to a buyer with no VAT number (art. 25.Dos, Directive Art. 138(2)(a); K needs the buyer's VAT number, BR-IC-02). S2 names art. 84.Uno.4.º (gas and electricity from a seller not established in Spain, Directive Art. 195). No Spanish code is Z where its law asks the invoice for a reason. |
| v0 working draft | 14 December 2026 | OBT-ES-3-08 counts 2,714 places (was 2,710): the list of places had missed four levels of the Ley del IVA that the act prints with a degree sign («4.°», «3°.», «2.°», «3.°»): 84.Uno.4.º, 92.Uno.3.º, 119.Dos.2.º and 119.Dos.3.º; the letras a) and b) under 119.Dos.2.º were listed under 1.º. |
| v0 working draft | 14 December 2026 | OBT-ES-3-08 counts 2,755 places (was 2,714), read again from the BOE's consolidated texts: 13 places of the Ley del IVA (the second and third lists of letras of 13.2.ª, 20.Uno.22.º B) 2.º, 48.Uno.2.º and 79.Cinco, and 87.Cinco.1) and 28 of the RIVA (the números printed «1º.» in arts. 10, 14, 18, 20 and 61; arts. 26 bis.Dos and 26 bis.Dos.1, which the list had read as part of apartado Uno) were missing. RIVA 74.1: the list a) to c) is inside letra b). OBT-ES-3-10: the places with two or three lists of letras are four of the Ley del IVA and two of the RIVA (it named RIVA 26 bis.Uno.2.º.2 and 74.1). |
| v0 working draft | 14 December 2026 | OBT-ES-3-08: the pattern takes the articles that the text in force from 1 January 2027 adds (LIVA arts. 163 novovicies to 163 duotricies, RIVA art. 61 octodecies), and the list of places covers that text too (2,786 places; it adds 31 and removes none). The two levels of LIVA art. 83.Dos.3.ª numbered `i.` and `ii.` are outside the form, as a primed level is. OBT-ES-3-10: RIVA art. 20's first apartado, which has no number, is a párrafo in LexPin. |
| v0 working draft | 14 December 2026 | OBT-ES-3-08: a level that the LexPin path writes under a párrafo follows `, párrafo <ordinal word>, ` (LEXPIN-4-14): the letras of the six places where two or more párrafos each print a list from a), and the números of RIVA art. 20, whose first apartado has no number. So no form is printed at two places. A level under a disposición adicional follows its ordinal by the rules of an article (`disposición adicional sexta.2.º`), and the list of places holds the Ley del IVA's eight disposiciones adicionales and their levels (16 places; 2,802 in the form). OBT-ES-3-10: a disposición adicional is `dsp` and a párrafo is `sub`; its two [open: waits] are closed. |
| v0 working draft | 15 December 2026 | Annex E: Spain has an example receipt of its own (`receipt-v0/example-claims-es.json`), and the annex shows its `es` blocks and its Spanish `law` entry as made from that file. The receipt's type metadata names the members of the `es` blocks, as those of the `pt` blocks (Part 3 Annex A.2). |
| v0 working draft | 15 December 2026 | Clause 1: Spain has a VAT pack, `es` (Part 6 clause 7.1), 25 cases of the Ley del IVA in force on 4 December 2026, each quoting the words it rests on (it said there was none). |
| v0 working draft | 15 December 2026 | OBT-ES-1-06: the tax point of an intra-Community supply is the invoice's date when the invoice comes before the 15th of the next month (LIVA art. 75.Uno.8.º a) and b)), with the two other days of a call-off stock (c) and d)); a lease or continuous supply whose price falls due less often than once a year, and a continuous intra-Community supply (the last day of each month), from art. 75.Uno.7.º. OBT-ES-1-02: `exp` counts from the later of the document's year and its tax point's year, under the cash accounting scheme from the year after the supply (art. 163 terdecies.Uno); it counted from the document's year only. OBT-ES-2-04: the invoicing regulation sets the two ways of a rectificativa (art. 15.5); only their codes are the AEAT's. OBT-ES-3-07: the law's words bind a `mention` that is present. OBT-ES-3-08: the primed letras of LIVA 20.Uno.23.º and 9 bis.Tres are levels of the número and of the apartado (it read `20.Uno.23.º b) e')`). OBT-ES-3-11: a seller of another State cites the Spanish article that sets the rate, 90.Uno or the item of art. 91 (clause 1 said so, and the check took any Spanish article). Clause 7: a service paid in parts is a «tracto sucesivo» only when it is supplied over a time. The recargo de equivalencia is arts. 148 to 163. Two open marks say what is not yet read. Status: public working draft. The pack es-2026.4, same version: es-015, admission to a commercial fair, takes 10 % under art. 91.Uno.2.9.º (it said 21 %); es-004 and es-012 quote the words at the número's level; es-012 no longer expects the exemption article. |
