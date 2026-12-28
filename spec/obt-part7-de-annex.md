# OBT Part 7, Annex DE: Germany

**Version:** v0 working draft, 28 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Executive summary

- This annex says how a receipt describes a German invoice («Rechnung»).
- It names Germany's document kinds: the invoice, the self-billed invoice («Gutschrift»), the invoice for a small
  amount, the ticket and the correction. Germany has no code table of its own for a line with no VAT, so Annex B maps
  the provisions of the Umsatzsteuergesetz to the EU VAT categories.
- It fixes the keeping period (8 calendar years) and the national currency (€). Germany has no region with rates of
  its own, no report of each document to an authority today, and no withholding in version 0.
- It says which number `seller.tax_id` holds for a German seller: the VAT identification number when the document
  states it, else the tax number («Steuernummer») in its 13-digit form.
- It names what the `de` blocks of a receipt hold, and nothing else.
- For information, clause 7 says what German law asks of the invoices of a session (Part 11 clause 12).

## 1 Scope

This annex fills, for Germany, the slots that Part 7 lists (`obt-part7-country-annexes.md`, clause 5). Its twin passes
the schema common to every country's twin (OBT-ANX-4-02).

Clauses 1 to 5 and Annexes A to D apply to a receipt whose governing State is Germany (Part 3 clause 3.1, Directive
Art. 219a). That is the receipt whose `governing_state` is `DE` (Part 3 OBT-RCP-4-02), for a document that the
Umsatzsteuergesetz (the VAT act, `DE-USTG`) governs. Clause 6 applies to a Business Key (Part 1) whose
`business.country` is `DE`. Clause 7 is informative: it covers the invoices of a session (Part 11 clause 12) under
German invoicing rules.

OBT-DE-3-02, 3-03 and 3-08 to 3-11 hold on every receipt, whatever State governs it (Part 3 OBT-RCP-4-04). A
decision placed in Germany, and a German act in `law`, are written in this annex's form on any receipt. Such a
decision that charges Germany's VAT also cites the German article that sets its rate (Part 3 OBT-RCP-5.5-18). That is
UStG § 12 Abs. 1 for the general rate («Die Steuer beträgt für jeden steuerpflichtigen Umsatz 19 Prozent der
Bemessungsgrundlage»), and the item of § 12 Abs. 2 for the reduced one (OBT-DE-3-09, 3-11).

The territory is the «Inland»: «das Gebiet der Bundesrepublik Deutschland mit Ausnahme des Gebiets von Büsingen, der
Insel Helgoland, der Freizonen im Sinne des Artikels 243 des Zollkodex der Union (Freihäfen), der Gewässer und Watten
zwischen der Hoheitsgrenze und der jeweiligen Strandlinie» (UStG § 1 Abs. 2 Satz 1). The same provision also leaves
out German ships and aircraft outside any customs territory. Büsingen and Heligoland are outside the territory of the
VAT Directive too (Art. 6(2)(a) and (b)). Some supplies in the free ports and the coastal waters are treated as
supplies in the Inland (§ 1 Abs. 3), at the German rates.

Germany's VAT pack is `de` (Part 6 clause 7.1): 23 cases of the Umsatzsteuergesetz in force on 1 September 2026. They
test where a service and where goods are placed (§§ 3, 3a, 3c) and the general rate. They also test an export and an
intra-Community supply (§§ 4, 6, 6a), when the customer is liable (§ 13b) and the small-business exemption (§ 19).
Each case quotes the words of the Umsatzsteuergesetz it rests on, at their place (`de:ustg@2026-09-01/...`). The pack
is not a Level 1 pack (OBT-CHK-7.4-03).

| Id | Requirement |
| --- | --- |
| OBT-DE-1-01 | The national currency is the euro: `vat_national`, when Part 3 clause 5.3-09 requires it, shall be in euro. «Werte in fremder Währung sind zur Berechnung der Steuer und der abziehbaren Vorsteuerbeträge auf Euro nach den Durchschnittskursen umzurechnen, die das Bundesministerium der Finanzen für den Monat öffentlich bekanntgibt, in dem die Leistung ausgeführt oder das Entgelt oder ein Teil des Entgelts vor Ausführung der Leistung ... vereinnahmt wird» (UStG § 16 Abs. 6 Satz 1). The tax office may allow the day's rate instead (Satz 3). |
| OBT-DE-1-02 | The keeping period is 8 calendar years after the year in which the invoice was issued. So `exp` shall be 1 January of year Y + 9, 00:00:00 UTC, where Y is the year of `document.issue_date`. The seller keeps «ein Doppel der Rechnung, die er selbst oder ein Dritter in seinem Namen und für seine Rechnung ausgestellt hat ... acht Jahre» (UStG § 14b Abs. 1 Satz 1). «Die Aufbewahrungsfrist beginnt mit dem Schluss des Kalenderjahres, in dem die Rechnung ausgestellt worden ist; § 147 Abs. 3 der Abgabenordnung bleibt unberührt» (Satz 3). Not covered: a longer keeping under the Abgabenordnung (§ 147 Abs. 3), and the two years in which a private customer of building work keeps its invoice (§ 14b Abs. 1 Satz 5), a duty of the customer, not of the seller. |
| OBT-DE-1-03 | Germany has no report of each document to an authority today (`report_regimes` is empty). So a German receipt's `report` holds no entry of a national regime (Part 3 OBT-RCP-5.8-06). `report_authority` is `DE-BZST`, the Bundeszentralamt für Steuern, which gives the VAT identification number (UStG § 27a Abs. 1) and receives the recapitulative statement (§ 18a). **[open: country]** Which German authority receives a report under the EU digital reporting (`EU-DRR`, Part 3 OBT-RCP-5.8-07): German law does not say yet. |
| OBT-DE-1-04 | A German document is final when it is issued: no authority answers it. From 1 January 2025, an invoice for a supply to another business for its business is an e-invoice when both businesses are established in Germany or in the areas of § 1 Abs. 3: it «ist als elektronische Rechnung nach Absatz 1 Satz 3 und 6 auszustellen, wenn der leistende Unternehmer und der Leistungsempfänger im Inland oder in einem der in § 1 Absatz 3 bezeichneten Gebiete ansässig sind» (UStG § 14 Abs. 2 Satz 2 Nr. 1). A supply exempt under § 4 Nr. 8 to 29 is left out: the duty holds «wenn der Umsatz nicht nach § 4 Nummer 8 bis 29 steuerfrei ist» (Satz 2). There is a time to move (§ 27 Abs. 38). An invoice may still go on paper, or in another electronic format with the recipient's consent, until 31 December 2026 for a supply of 2025 or 2026 (Nr. 1). The same applies until 31 December 2027 for a supply of 2027 where the issuer's total turnover (§ 19 Abs. 2) of the year before was at most €800 000 (Nr. 2). With the recipient's consent, an invoice in another electronic format may also be issued until 31 December 2027 for a supply of 2027 «wenn diese mittels elektronischem Datenaustausch (EDI) nach Artikel 2 der Empfehlung 94/820/EG der Kommission vom 19. Oktober 1994 über die rechtlichen Aspekte des elektronischen Datenaustausches ... übermittelt wird» (Nr. 3). That changes the form of the invoice, not when it is final. |
| OBT-DE-1-05 | The receipt's German name shall be «OBT-Beleg», never «Quittung» (a receipt of payment) or «Rechnung» (the invoice it describes). |
| OBT-DE-1-06 | The tax point (Part 3 clause 3.1) is the supply («Ausführung» of the Lieferung or the sonstige Leistung). The Umsatzsteuergesetz makes the tax arise («entsteht») «mit Ablauf des Voranmeldungszeitraums, in dem die Leistungen ausgeführt worden sind» (UStG § 13 Abs. 1 Nr. 1 Buchst. a Satz 1). That sets the period of the return, not another day, so `document.chargeable_date` is not the end of that period. A payment received before the supply is a tax point of its own: «Wird das Entgelt oder ein Teil des Entgelts vereinnahmt, bevor die Leistung oder die Teilleistung ausgeführt worden ist, so entsteht insoweit die Steuer mit Ablauf des Voranmeldungszeitraums, in dem das Entgelt oder das Teilentgelt vereinnahmt worden ist» (Satz 4). A seller that the tax office allows to account on payments received (§ 20) owes the tax for the period in which it receives the price (§ 13 Abs. 1 Nr. 1 Buchst. b): that tax point is the payment, which is not known when the receipt is sealed. Where the customer is liable, the tax arises at the end of the period of the supply (§ 13b Abs. 1), or with the invoice and at the latest at the end of the month after the supply (§ 13b Abs. 2). |

## 2 The receipt's `de` block

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| (any other) | - | OBT-DE-2-01 | The block shall hold only the member below. |
| `kind` | M | OBT-DE-2-02 | It shall be a German document kind of `document_kinds`. It shall fit `document.type`: `RE`, a «Rechnung», «jedes Dokument, mit dem über eine Lieferung oder sonstige Leistung abgerechnet wird, gleichgültig, wie dieses Dokument im Geschäftsverkehr bezeichnet wird» (UStG § 14 Abs. 1 Satz 1) → 380, or 386 for a payment received before the supply (§ 14 Abs. 5 Satz 1); `GS`, a «Gutschrift», an invoice that the customer issues for the seller's supply, «sofern dies vorher vereinbart wurde» (§ 14 Abs. 2 Satz 5) → 380, or 381, 383 or 386 when the customer bills a correction or an advance payment in the same way (OBT-DE-2-06); `KB`, an invoice «deren Gesamtbetrag 250 Euro nicht übersteigt» (Umsatzsteuer-Durchführungsverordnung, UStDV, § 33 Satz 1) → 380; `FA`, a ticket for the carriage of persons («Fahrausweis», UStDV § 34) → 380; `BE`, a correction («Berichtigung»), a document «das spezifisch und eindeutig auf die Rechnung bezogen ist» (UStDV § 31 Abs. 5 Satz 2) → 381 or 383. |
| `kind` = KB, FA; `document.simplified` | - | OBT-DE-2-03 | `document.simplified` true shall go with the kind `KB` or `FA` (Directive Arts. 220a and 226b), or with an invoice of any kind whose every decision is the small-business exemption (an `sme` decision, Part 3 OBT-RCP-5.5-16): «Unternehmer, die die Steuerbefreiung für Kleinunternehmer nach § 19 Abs. 1 UStG anwenden, können vereinfachte Rechnungen ausstellen» (UStAE 14.7a Abs. 1 Satz 1; guidance, not law), with the items of UStDV § 34a, as the Directive allows «where the taxable person is benefitting from the exemption for small enterprises provided for in Article 284» (Art. 220a(1)(c)). The other way does not hold: an invoice of up to €250 may carry every item of a full invoice. A `KB` is an invoice «deren Gesamtbetrag 250 Euro nicht übersteigt» (UStDV § 33 Satz 1). So its `document.gross` shall be at most €250.00; the rule reads it when `document.currency` is EUR, as a receipt does not hold the gross in euro of a document in another currency. A simplified invoice is never for a supply of § 3c, § 6a or § 13b: «Die Sätze 1 und 2 gelten nicht für Rechnungen über Leistungen im Sinne der §§ 3c, 6a und 13b des Gesetzes» (UStDV § 33 Satz 3). The Directive bars a simplified invoice for a distance sale, an intra-Community supply and a supply whose customer owes the VAT to a seller not established there (Art. 220a(2)). So no decision of a simplified invoice is of category K or AE, or a distance sale that § 3c places: the rule `goods_distance_sale_imported`, or `goods_distance_sale_intra_eu` without `below_union_threshold` (§ 3c Abs. 4 keeps a sale under the threshold out of § 3c). |
| `kind` = GS | - | OBT-DE-2-06 | `de.kind` shall be `GS` if and only if `document.self_billed` is true (Part 3 OBT-RCP-5.3-23). In Germany the self-billed document is the «Gutschrift»: an invoice the customer issues for the seller's supply, «sofern dies vorher vereinbart wurde (Gutschrift)» (UStG § 14 Abs. 2 Satz 5), whose mention is «Gutschrift» (§ 14 Abs. 4 Satz 1 Nr. 10). `self_billed` true states that the document carries that mention. A correction that the customer issues to its own Gutschrift is a Gutschrift too, as only the issuer corrects an invoice: «Die Berichtigung einer Rechnung kann nur durch den Rechnungsaussteller selbst vorgenommen werden» (UStAE 14.11 Abs. 2 Satz 1), and the customer issued the Gutschrift. With an e-invoice, the customer may also correct the seller's own invoice by a Gutschrift, «unter der Voraussetzung einer vorherigen Vereinbarung und einer spezifischen und eindeutigen Bezugnahme auf die ursprüngliche Rechnung» (Satz 7): that document is a Gutschrift too. A seller's own credit note is not: «Keine Gutschrift ist die im allgemeinen Sprachgebrauch ebenso bezeichnete Stornierung oder Korrektur der ursprünglichen Rechnung» (UStAE 14.3 Abs. 2 Satz 5); it is a `BE`. Only a customer named in § 14 Abs. 2 Satz 2 Nr. 1 or 2 may issue a Gutschrift: a business buying for its business, or a legal person that is not a business (UStAE 14.3 Abs. 1 Satz 3). A receipt cannot tell the second from a consumer (both have `buyer.is_business` false), so no rule reads it. |
| `seller.tax_id` | - | OBT-DE-2-04 | For a German seller, `seller.tax_id` (Part 3 OBT-RCP-5.4-05) shall be the number of UStG § 14 Abs. 4 Satz 1 Nr. 2 that the document states: «die dem leistenden Unternehmer vom Finanzamt erteilte Steuernummer oder die ihm vom Bundeszentralamt für Steuern erteilte Umsatzsteuer-Identifikationsnummer». When `seller.vat_id_on_document` is true, it is the VAT identification number. Else it is the tax number in ELSTER's 13-digit form with the prefix `DE`: 13 digits, the fifth of which is 0 («Die 5. Stelle der Steuernummer im ELSTER-Steuernummerformat muss per Definition immer 0 sein», ELSTER's description of the tax number, Stand 16 November 2026; guidance, not law). In the twin, that form is `national.steuernummer_pattern` (Annex C). The tax number that a letter of the tax office prints is in its Land's own form. It maps to the 13-digit form by the Land's rule in that description (Berlin's `FF/BBB/UUUUP`, for example, is `11FF0BBBUUUUP`). A seller exempt under § 19 may state its small-business identification number («Kleinunternehmer-Identifikationsnummer», UStG § 19a Abs. 1 Satz 2) on its invoice instead (UStDV § 34a Nr. 2). **[open: country]** Its form, and whether `seller.tax_id` may hold it: version 0 takes the tax number only. |
| `seller.tax_representative` | - | OBT-DE-2-05 | Germany makes no seller appoint a tax representative, so Part 3 OBT-RCP-5.4-09 never asks for one. A business that has its residence, its seat, its management or a branch neither in Germany nor in the areas of § 1 Abs. 3 may have a Fiskalvertreter, and only when it «im Inland ausschließlich steuerfreie Umsätze ausführt und keine Vorsteuerbeträge abziehen kann, kann sich im Inland durch einen Fiskalvertreter vertreten lassen» (UStG § 22a Abs. 1). A taxable supply in Germany ends the Fiskalvertretung (UStAE 22a.1 Abs. 4 Satz 4). So a receipt that names `seller.tax_representative` shall have no decision placed in Germany other than one of category E (exempt), K (an intra-Community supply), G (an export) or O (outside the scope): a reverse charge (AE), the 0 % rate of § 12 Abs. 3 (Z) and a margin scheme that taxes the margin (written E with its VATEX code and `treatment` `taxable`: § 25 Abs. 3, § 25a Abs. 3) are taxable supplies. The share of § 25 Abs. 2 is a margin decision too, yet exempt (`zero_rated_credit`, OBT-DE-3-06): it counts as category E. When a Fiskalvertreter acts, the invoice states «den Hinweis auf die Fiskalvertretung», «den Namen und die Anschrift des Fiskalvertreters» and «die dem Fiskalvertreter nach § 22d Abs. 1 erteilte Umsatzsteuer-Identifikationsnummer» (§ 22c Nr. 1 bis 3). That number is German, so `seller.tax_representative.tax_id` starts with `DE` (Part 3 OBT-RCP-5.4-08). In the twin, the slot `tax_representative` is `required_for` `none` and `on_document` true. |

Germany has no reporting regime, so the block has no member for a report. The tax number goes in `seller.tax_id`, not
in the block: Part 3 lets a holder disclose `seller.tax_id` selectively (OBT-RCP-6.3-01), and a member of a country
block is never disclosable.

In German business use, «Gutschrift» often means a credit note. In the Umsatzsteuergesetz it means a self-billed
invoice (§ 14 Abs. 2 Satz 5), which carries «die Angabe „Gutschrift“» (§ 14 Abs. 4 Satz 1 Nr. 10). A credit note is
a `BE`, with `self_billed` false, even when it is called «Gutschrift» (OBT-DE-2-06).

Germany has no payment document (Part 3 OBT-RCP-5.3-24): «Rechnung ist jedes Dokument, mit dem über eine Lieferung
oder sonstige Leistung abgerechnet wird, gleichgültig, wie dieses Dokument im Geschäftsverkehr bezeichnet wird» (UStG
§ 14 Abs. 1 Satz 1). So no kind maps to `payment_document`, and Part 3 OBT-RCP-5.3-25 refuses one. A payment received
before the supply is billed by an invoice of type 386 (§ 14 Abs. 5 Satz 1).

A second document that states the VAT of the same
supply again makes the seller owe it again: «Sind für ein und dieselbe Leistung mehrere Rechnungen ausgestellt worden,
ohne dass sie als Duplikat oder Kopie gekennzeichnet wurden, schuldet der leistende Unternehmer den hierin gesondert
ausgewiesenen Steuerbetrag» (UStAE 14c.1 Abs. 4 Satz 5, on § 14c Abs. 1).

The duty to issue a till receipt under the tax code (Abgabenordnung, AO, § 146a Abs. 2, the «Belegausgabepflicht») is
a rule of record keeping, outside version 0.

## 3 The `de` block of a decision

| Id | Requirement |
| --- | --- |
| OBT-DE-3-01 | The block shall hold only `mention`. |
| OBT-DE-3-02 | Germany has no region with rates of its own (`regions` is empty). Büsingen and Heligoland are outside the Inland (UStG § 1 Abs. 2) and outside the territory of the VAT Directive (Art. 6(2)(a) and (b)): a supply placed there is outside Germany for VAT. The free ports have no rate of their own (§ 1 Abs. 3). So a decision placed in Germany shall name no `place_of_supply.region` (Part 3 OBT-RCP-5.5-24). |
| OBT-DE-3-03 | A German act in `law` shall be cited by a code from Annex A of this annex. |
| OBT-DE-3-04 | Germany has no code table for a line with no VAT, so the block carries no code. A decision with no VAT (category Z, E, AE, K, G or O) states its reason as Part 3 OBT-RCP-5.5-07 says: a `vatex` code, or a `mention`. |
| OBT-DE-3-05 | A decision's `vat_category`, and its `vatex` when it gives one, shall be those that Annex B gives for the German provision it cites in `law`. The twin holds no table of the provisions (`exemption_codes` is empty), so a checker that reads only the twin does not check this rule. |
| OBT-DE-3-06 | A decision taxed on the margin under UStG § 25 Abs. 1 and 3 or § 25a Abs. 1 to 4 shall carry `scheme` = `margin_scheme`, category E and the VATEX code of Annex B (Part 3 OBT-RCP-5.5-15). So shall a decision exempt under § 25 Abs. 2 (Directive Art. 309), the part of a travel service whose travel services bought in are supplied outside the Community: it is part of the travel agents' scheme, and its `treatment` is `zero_rated_credit`, as § 15 Abs. 3 Nr. 1 Buchst. a keeps the right to deduct for it. A decision exempt under § 19 Abs. 1 shall carry `scheme` = `sme` (Part 3 OBT-RCP-5.5-16). As for OBT-DE-3-05, a checker that reads only the twin does not check this rule: the scheme follows the paragraph and the Absatz the decision rests on, and a waiver of § 25a Abs. 8 is no margin decision. |
| OBT-DE-3-07 | `mention` is optional. When `mention` is present and the document carries words the law fixes, it shall hold them, compared without regard to capital letters: «Steuerschuldnerschaft des Leistungsempfängers» for a decision of category AE, whose customer is liable, in Germany or in another Member State (UStG § 14a Abs. 1 Satz 1 and Abs. 5 Satz 1; in the twin, the slot `customer_liable_mention`); for a margin scheme, by its VATEX code, «Sonderregelung für Reisebüros» (VATEX-EU-D, § 25; and VATEX-EU-309, the share of § 25 Abs. 2: § 14a Abs. 6 Satz 1 asks for them in the whole of § 25 («In den Fällen der Besteuerung von Reiseleistungen nach § 25»), as Directive Art. 226(13) asks for them wherever the travel agents' scheme applies, Art. 309 included; the twin keys the words to VATEX-EU-D), «Gebrauchtgegenstände/Sonderregelung» (VATEX-EU-F), «Kunstgegenstände/Sonderregelung» (VATEX-EU-I) or «Sammlungsstücke und Antiquitäten/Sonderregelung» (VATEX-EU-J) (§ 25a; § 14a Abs. 6 Satz 1; in the twin, the slot `margin_scheme_mentions`). The mention may hold more words. The law fixes no words for an exemption («einen Hinweis darauf, dass für die Lieferung oder sonstige Leistung eine Steuerbefreiung gilt», § 14 Abs. 4 Satz 1 Nr. 8), for the small-business exemption («einem Hinweis darauf, dass für die Lieferung oder sonstige Leistung die Steuerbefreiung für Kleinunternehmer gilt», UStDV § 34a Nr. 5) or for a triangular sale (UStG § 14a Abs. 7 Satz 1). |
| OBT-DE-3-08 | A German article in `law` shall be written in one form only: the Paragraph's number with its letter (`3a`, `13b`), with no `§` and no act, then each level the citation names, each after a space, as its word and its number or letter: `Abs.` and the Absatz (`1`, `1a`), `Satz` and the sentence (`2`), `Nr.` and the Nummer (`3`, `3a`), `Buchst.` and the Buchstabe (`b`), `Doppelbuchst.` and the Doppelbuchstabe (`aa`). An Anlage is `Anlage` and its number, then `Nr.` and its row, then `Buchst.` and `Doppelbuchst.` where the row has them. So `3a Abs. 4 Satz 2 Nr. 3`, `4 Nr. 1 Buchst. a` (§ 4 has no Absatz) and `Anlage 2 Nr. 54 Buchst. c Doppelbuchst. aa`. The act itself writes «Absatz» and «Nummer» in some places and «Abs.» and «Nr.» in others: the form takes the short words, which the tax offices' own texts use. Pattern: `national_article_pattern` in `receipt-v0/de-annex-v0.json`. |
| OBT-DE-3-09 | A decision placed in Germany whose `basis.rate` is `national_list_item` (OBT-RCP-5.5-19) shall cite the item in `law`: a `DE-USTG` entry with an item of the list of § 12 Abs. 2. For goods, and for their letting, the list is Anlage 2 (§ 12 Abs. 2 Nr. 1 and 2). There the item is the row, or, where the row's letters each name goods, the letter (`Anlage 2 Nr. 1 Buchst. c`, domestic cattle), and in row 54 letter c the double letter (`Anlage 2 Nr. 54 Buchst. c Doppelbuchst. bb`, coins of base metal). For a service, the item is the Nummer of § 12 Abs. 2 from 3 to 15 (`12 Abs. 2 Nr. 11`, the short-term letting of rooms), or its letter where the Nummer's letters each name a service (`12 Abs. 2 Nr. 7 Buchst. a`, the entry to theatres, concerts and museums). A row or a Nummer that is repealed («(weggefallen)») is no item. Beside the item, `law` shall cite the Directive point the item applies (OBT-RCP-5.5-36): `Annex III(1)` for `Anlage 2 Nr. 1 Buchst. c`. Pattern: `list_item_pattern` in `receipt-v0/de-annex-v0.json`; it takes these 115 items and no other form. A decision of a category with no rate tier takes no `basis.rate` at all (OBT-RCP-5.5-19). |
| OBT-DE-3-10 | The place that a German `law` entry's `ref` names (Part 3 OBT-RCP-5.5-37; Part 10 OBT-REF-7-04) shall be the path read from its `article`, level by level, by the kinds and the label rule of LexPin (LEXPIN-4-11, LEXPIN-4-12): the Paragraph is `art` (`3a` is `art_3a`), an Absatz `par`, a Satz `snt`, and a Nummer, a Buchstabe and a Doppelbuchstabe `pnt`. So `3a Abs. 3 Nr. 3a Buchst. b` is `art_3a/par_3/pnt_3a/pnt_b`, and `4 Nr. 1 Buchst. a` is `art_4/pnt_1/pnt_a`. An Anlage is `anx` and its number. A row of an Anlage is `pnt`, as a part under a § is: its laufende Nummer, then a Buchstabe and a Doppelbuchstabe, as LexPin's register for Germany keys the rows. So `Anlage 2 Nr. 54 Buchst. c Doppelbuchst. bb` is `anx_2/pnt_54/pnt_c/pnt_bb`. The check reads `article` into its path. It does not write a path into `article`, because a path keeps the kind of a level, not its word (`Nr.` and `Buchst.` are both `pnt`). |
| OBT-DE-3-11 | A decision placed in Germany that charges Germany's VAT (a category other than Z, E, AE, K, G and O) on a receipt that another State governs (Part 3 OBT-RCP-4-02 and 5.5-18: an OSS supply, which the State of identification governs, Directive Art. 219a(2)(b)) shall cite, under `DE-USTG`, the article that sets its rate: `12 Abs. 1` for the general rate, or the item of the list of § 12 Abs. 2 for the reduced one (OBT-DE-3-09). Another German article, such as the place article `3a Abs. 5 Satz 1` of an electronic service to a consumer in Germany, may be cited beside it and does not replace it. A rate that another provision sets (`basis.rate` `national_provision`), such as the average rates for a farm of § 24 Abs. 1 Satz 1 («wird die Steuer ... wie folgt festgesetzt»: 5.5 %, 19 % and 7.8 %), cites that provision instead (Part 3 OBT-RCP-5.5-19). The rule does not read that decision: a checker reads no list of the provisions that set such a rate. It reads the governing State, not the seller's. A seller of another State that owes Germany's VAT outside the OSS is on a receipt Germany governs (Directive Art. 219a(1)), where the rest of this annex holds. In the twin, the general rate's article is the slot `general_rate_article`. |

The rate of 0 % of UStG § 12 Abs. 3 (solar panels and their installation for a dwelling or a building used for the
common good) is set by a provision, not by a list item: «Die Steuer ermäßigt sich auf 0 Prozent für die folgenden
Umsätze». A decision of category Z that applies it cites `DE-USTG` `12 Abs. 3 Nr. 1` or `12 Abs. 3 Nr. 4`, and the
Directive's `98(2)` with `Annex III(10c)`.

## 4 Withholding in Germany

In version 0, a German receipt carries no withholding block (`withholding_bases` and `withholding_waivers` are empty,
and the `de` block of `withholding` has no member). A `de` block of `withholding` is Germany's on any receipt, whatever
State governs it, and so is a withholding with no block whose payer is in Germany (Part 3 OBT-RCP-5.6-05).

| Id | Requirement |
| --- | --- |
| OBT-DE-4-01 | The `de` block of `withholding` shall hold no member. |

**[open: country]** Two German withholdings fall on an invoice's payment, and version 0 states neither. A business or
public buyer of building work withholds 15 % of the payment: «Erbringt jemand im Inland eine Bauleistung ... an einen
Unternehmer im Sinne des § 2 des Umsatzsteuergesetzes oder an eine juristische Person des öffentlichen Rechts
(Leistungsempfänger), ist der Leistungsempfänger verpflichtet, von der Gegenleistung einen Steuerabzug in Höhe von 15
Prozent für Rechnung des Leistenden vorzunehmen» (Einkommensteuergesetz, EStG, § 48 Abs. 1 Satz 1). That
withholding does not apply if the builder gives a certificate of exemption, or if the payments of the year stay under
€5 000 or €15 000 (§ 48 Abs. 2). The buyer of some services of a seller with no residence in Germany withholds the tax
of § 50a EStG.

## 5 Events the status follows in Germany

| Event | Status (Part 3 clause 9.7) |
| --- | --- |
| A correction (`BE`) gives the missing or wrong items of the invoice (UStDV § 31 Abs. 5), or a credit or debit note changes its amount (UStG § 17 Abs. 1) | corrected (Part 3 OBT-RCP-5.3-14, clause 9.7), when the same issuer sealed both; the correction gets its own receipt, whose `preceding` names this one's `address` |
| The seller, who receives the «Gutschrift», objects to it (Part 3 clause 9.7: Germany lets the seller object): «Die Gutschrift verliert die Wirkung einer Rechnung, sobald der Empfänger der Gutschrift dem ihm übermittelten Dokument widerspricht» (UStG § 14 Abs. 2 Satz 6). No reason is needed and no time limit runs: «Es genügt, dass der Widerspruch eine wirksame Willenserklärung darstellt», and «er ist damit grundsätzlich unbefristet möglich» (UStAE 14.3 Abs. 4 Satz 4 and 9). For the buyer's input VAT too, it takes effect in the period in which it is declared (Satz 7) | invalid |
| The invoice shows more VAT than the law owes, and the seller corrects the amount to the customer («Berichtigt er den Steuerbetrag gegenüber dem Leistungsempfänger, ist § 17 Abs. 1 entsprechend anzuwenden», UStG § 14c Abs. 1 Satz 2) | corrected, by the correction's receipt; until then the seller owes the higher amount («schuldet er auch den Mehrbetrag», Satz 1) |

## 6 The Business Key in Germany

This clause says what a German business's key holds once Part 1 admits Germany. **[open: build]** In version 0, Part
1 names a source for keys for Portugal only (Part 1 OBT-KEY-5.3-04, 4-10, Annex A.2). A German business's key therefore
carries no `business.tax_id` and none of the facts that only a national source gives. It stands on the EU sources.
Germany's source in Annex A.2, the reference checker's reading of it and their review come next.

| Id | Requirement |
| --- | --- |
| OBT-DE-6-01 | The national source code of a key's facts (Part 1 Annex A.2) is `DE-BZST`, the Bundeszentralamt für Steuern, which gives the VAT identification number (UStG § 27a Abs. 1). No other German code is a key's source. **[open: country]** What a German key may read from it: the BZSt confirms on request the number of another Member State, with its holder's name and address (§ 18e Nr. 1), not a German one; the Land's tax office gives the tax number, and keeps no register a third party may read. |
| OBT-DE-6-02 | A German business has a VAT identification number only when it asks for one: «Das Bundeszentralamt für Steuern erteilt Unternehmern im Sinne des § 2 auf Antrag eine Umsatzsteuer-Identifikationsnummer» (UStG § 27a Abs. 1 Satz 1). So an issuer shall state `business.vat_id` and `facts.vat_number_valid` (Part 1 OBT-KEY-5.3-05) only from VIES's answer (Part 1 Annex A.3), never from a tax number. |

**[open: country]** This annex states none of these yet: whether a German company's register number is its tax
number, and its EUID (Part 1 OBT-KEY-5.5-04), and Germany's other rules for a key's facts (Part 1 Annex A.1).

## 7 A session's invoices in Germany (informative)

This clause sets out what German law says about the invoices of a session (Part 11 clause 12) when Germany's invoicing
rules apply (Directive Art. 219a). OBT checks none of it. The seller issues the invoices those rules ask for (Part 11
OBT-TRM-12-04), and its software applies them. The quotes are from the Umsatzsteuergesetz and the UStDV as in force on
1 September 2026.

- **When the invoice is due.** For a supply to another business, to a legal person that is not a business, or of
  building work, the seller issues the invoice «innerhalb von sechs Monaten nach Ausführung der Leistung» (UStG § 14
  Abs. 2 Satz 2). For a service to a business in another Member State, whose customer is liable there, «so ist die
  Rechnung bis zum fünfzehnten Tag des Monats, der auf den Monat folgt, in dem der Umsatz ausgeführt worden ist,
  auszustellen» (§ 14a Abs. 1 Satz 2). That invoice carries «Steuerschuldnerschaft des Leistungsempfängers»
  (Satz 1).
- **A month on one invoice.** The invoice may name the calendar month as the time of the supply: «Als Zeitpunkt der
  Lieferung oder sonstigen Leistung ... kann der Kalendermonat angegeben werden, in dem die Leistung ausgeführt wird»
  (UStDV § 31 Abs. 4).
- **`each_unit` and `before`.** The money comes with or before the units. A payment before the supply is a tax point
  of its own (UStG § 13 Abs. 1 Nr. 1 Buchst. a Satz 4). The invoice rules apply to it: «Vereinnahmt der
  Unternehmer das Entgelt oder einen Teil des Entgelts für eine noch nicht ausgeführte Lieferung oder sonstige
  Leistung, gelten die Absätze 1 bis 4 sinngemäß» (§ 14 Abs. 5 Satz 1). An invoice for such a payment states the day
  the payment was received, where that is known and is not its issue date (§ 14 Abs. 4 Satz 1 Nr. 6). A final invoice
  deducts the payments invoiced before and their VAT (§ 14 Abs. 5 Satz 2).
- **`after`.** The units come first. A service supplied in parts whose prices are agreed separately is supplied part
  by part: «Das gilt auch für Teilleistungen. Sie liegen vor, wenn für bestimmte Teile einer wirtschaftlich teilbaren
  Leistung das Entgelt gesondert vereinbart wird» (§ 13 Abs. 1 Nr. 1 Buchst. a Sätze 2 and 3). Each part is a tax
  point when it is supplied, whatever day the seller takes the money.

## Annex A (normative): German act codes

| Code | Act | Act key (LexPin) |
| --- | --- | --- |
| `DE-USTG` | Umsatzsteuergesetz | `de:ustg` |

The act key is the act part (`jur:act`) of a legal reference (LexPin clause 3). A `law` entry's optional `ref` names
it.

The Umsatzsteuer-Durchführungsverordnung (UStDV) has no code: a decision cites none of it. The UStDV sets the
invoice for a small amount (§ 33), the ticket (§ 34) and the correction (§ 31 Abs. 5). If a decision must cite it,
the UStDV first gets a code and a row of LexPin's register.

## Annex B (normative): the provisions of the Umsatzsteuergesetz and the EU VAT categories

Germany has no code table for a line with no VAT. A German invoice states the rate and the tax, or, for an exemption,
«einen Hinweis darauf, dass für die Lieferung oder sonstige Leistung eine Steuerbefreiung gilt» (UStG § 14 Abs. 4
Satz 1 Nr. 8). So this table maps the provisions of the Umsatzsteuergesetz to the EU VAT categories. The twin holds no
copy of it (`exemption_codes` is empty), and the decision carries the provision in `law` (OBT-DE-3-05).

The column "Source" says what gives a row its category, as in Spain's and Portugal's annexes:

- **Law**: the law gives the category. The column "Directive" names the provisions of the VAT Directive that the
  provision of the Umsatzsteuergesetz applies, as this annex reads them. An exemption is E. Goods that leave the EU
  under Arts. 146 and 147 are G. An intra-Community supply under Art. 138(1) to a buyer that gives its VAT number is
  K. So are a transfer of own goods under Art. 138(2)(c) and a supply from a call-off stock (Art. 17a(3) with
  Art. 138(1)). A supply for which the customer is liable (Arts. 194 to 199b) is AE. A supply that no Member State
  taxes is O. A VATEX code in the row is the one that the CEF VATEX code list (version of 15 May 2026) gives for those
  provisions. When no Directive provision was found, the row says so. The Umsatzsteuergesetz's own words then give its
  category («steuerfrei»: E).
- **Convention**: EN 16931 has no category for what the law does, or the supply cannot meet the rule of the category
  the law gives. The row names the category that this annex uses, and the list after the table says why.

Each row of § 4 Nr. 1 to 7 below is exempt with the right to deduct: the exclusion of § 15 Abs. 2 «tritt nicht ein,
wenn die Umsätze ... nach § 4 Nr. 1 bis 7 ... steuerfrei sind» (UStG § 15 Abs. 3 Nr. 1 Buchst. a). The exemptions of
§ 4 Nr. 8 to 29 give no right to deduct (§ 15 Abs. 2 Satz 1 Nr. 1). EN 16931 has no category for the right to deduct:
both kinds are E, but an export is G and an intra-Community supply is K.

| Provision | What it is | Directive | Category | VATEX | Source |
| --- | --- | --- | --- | --- | --- |
| § 4 Nr. 1 Buchst. a with § 6 | An export («Ausfuhrlieferung») | Arts. 146(1)(a) to (c) and 147 | G | VATEX-EU-G | Law |
| § 4 Nr. 1 Buchst. a with § 7 | Work on goods for export («Lohnveredelung») | Art. 146(1)(d) | E | - | Law |
| § 4 Nr. 1 Buchst. b with § 6a Abs. 1 | An intra-Community supply to a buyer that gives a VAT number of another Member State (§ 6a Abs. 1 Satz 1 Nr. 2 Buchst. a and b, Nr. 4) | Art. 138(1); excise goods: Art. 138(2)(b) | K | VATEX-EU-IC | Law |
| § 4 Nr. 1 Buchst. b with § 6a Abs. 1 Satz 1 Nr. 2 Buchst. c | A new means of transport to any other buyer | Art. 138(2)(a) | E (a buyer with no VAT number) | - | Convention |
| § 4 Nr. 1 Buchst. b with § 6a Abs. 2 | A transfer of own goods to another Member State (§ 3 Abs. 1a) | Art. 138(2)(c) | K | VATEX-EU-IC | Law |
| § 4 Nr. 1 Buchst. b with § 6b | A supply from a call-off stock | Art. 17a(3) with Art. 138(1) | K | VATEX-EU-IC | Law |
| § 4 Nr. 2 with § 8 | Supplies for sea-going ships and for aircraft in international traffic | Art. 148 | E | VATEX-EU-148 | Law |
| § 4 Nr. 3 Buchst. a | Transport and other services directly connected with the export or the import of goods | Arts. 146(1)(e) and 144 | E | VATEX-EU-146-1E (export) or VATEX-EU-144 (import) | Law |
| § 4 Nr. 3 Buchst. b | The transport of goods to and from the Azores and Madeira | Art. 142 | E | - | Law |
| § 4 Nr. 3 Buchst. c | Services on imported goods under temporary use, for a customer abroad | Art. 161(a) | E | - | Law |
| § 4 Nr. 4 | Gold to central banks | Art. 152 | E | - | Law |
| § 4 Nr. 4b | A supply that comes before an import, where the buyer imports the goods | none found | E | - | Law |
| § 4 Nr. 4c | Goods to a business that supplies them on through its electronic interface (§ 3 Abs. 3a Satz 1) | Art. 136a | E | - | Law |
| § 4 Nr. 5 | Intermediaries in the supplies of § 4 Nr. 1 Buchst. a, Nr. 2 to 4b, 6 and 7, and in supplies outside the Community | Art. 153 | E | VATEX-EU-153 | Law |
| § 4 Nr. 6 Buchst. c | Imported goods under temporary use, to a customer in a third country | Art. 161(a) | E | - | Law |
| § 4 Nr. 6 Buchst. a, d and e | The federal railways at border stations; ferries to Heligoland; food and drink on sea-going ships between ports | none found | E | - | Law |
| § 4 Nr. 7 | Supplies to the forces of NATO States (Buchst. a, b), to diplomatic missions and to international bodies in another Member State (Buchst. c, d), and to the forces of Member States in a defence effort of the Union (Buchst. e, f) | Art. 151(1): Buchst. a: point (c); b: point (d); c: point (a); d: point (b); e: point (ba); f: point (bb) | E | Buchst. a: VATEX-EU-151-1C; b: VATEX-EU-151-1D; c: VATEX-EU-151-1A; d: VATEX-EU-151-1B; e and f: - | Law |
| § 4 Nr. 8 to 29 | The exemptions without the right to deduct (finance, insurance, letting of land, health, care, education, culture and others) | Arts. 132, 135 and 136; **[open: build]** the Directive point of each Nummer | E | - | Law |
| § 19 Abs. 1 | The small-business exemption («Kleinunternehmer»): last year's turnover at most €25 000 and this year's at most €100 000 | Arts. 284 to 292 | E (`scheme` = `sme`) | - | Law |
| § 13b | The customer is liable | Arts. 194 to 199b; **[open: build]** the Directive article of each case of § 13b Abs. 1 and 2 | AE | VATEX-EU-AE | Law |
| § 25 Abs. 1 and 3 | The travel agents' scheme, taxed on the margin | Arts. 306 to 308 | E (`scheme` = `margin_scheme`) | VATEX-EU-D | Convention |
| § 25 Abs. 2 | The part of a travel service whose travel services bought in are supplied outside the Community («im Drittlandsgebiet») | Art. 309 | E (`scheme` = `margin_scheme`) | VATEX-EU-309 | Law |
| § 25a Abs. 1 to 4 | The margin scheme for second-hand goods, works of art, collectors' items and antiques; not where the reseller waives it (§ 25a Abs. 8) | Arts. 311 to 325 | E (`scheme` = `margin_scheme`) | VATEX-EU-F, -I or -J | Convention |
| § 12 Abs. 3 Nr. 1 and 4 | The rate of 0 % for solar panels and their installation | Art. 98(2) with Annex III(10c) | Z | - | Law |
| §§ 3 to 3e and 3g (a supply placed outside Germany) | A supply that the place rules put in another State | Arts. 31 to 39 and 43 to 59a (the place); Arts. 194 to 197 with AE (the customer liable in its Member State); Art. 193 with S (the seller liable in that Member State), through the Union scheme of § 18j (Arts. 369a to 369k) or under that State's own number | AE (a business in another Member State, which owes the VAT), S at that State's rate (the seller owes that State's VAT, as with an OSS supply to a consumer there, § 3a Abs. 5 Satz 1 or § 3c Abs. 1) or O (no Member State taxes the supply) | VATEX-EU-AE with AE, VATEX-EU-O with O; none with S | Law |

Why this annex uses each "Convention" category:

- **A margin scheme** (§ 25 Abs. 1 and 3, § 25a Abs. 1 to 4): EN 16931 has no category for a margin scheme. The CEF
  VATEX list says that VATEX-EU-D, -F, -I and -J are for use with category E only.
- **A category whose rule the supply cannot meet** (§ 6a Abs. 1 Satz 1 Nr. 2 Buchst. c with E): the supply of a new
  means of transport to a buyer that gives no VAT number (Directive Art. 138(2)(a)). K needs the buyer's VAT number
  (BR-IC-02). For such a buyer, this annex uses E.

## Annex C (normative): the members only Germany has

`national.steuernummer_pattern` is the form of a German seller's tax number in `seller.tax_id` (OBT-DE-2-04): `DE`
and the 13 digits of ELSTER's form, the fifth of which is 0. It says nothing of the Land's check digit, which ELSTER's
description computes by one of three methods, depending on the Land.

Only Germany has this member (Part 7 OBT-ANX-4-03).

## Annex D (normative): the register for Germany (LexPin)

The register of Germany's acts for a legal reference is LexPin's register for Germany (LexPin LEXPIN-5-07):
https://lexpin.org/spec/registers/lexpin-register-de. It holds the kinds of act, the rule that makes a key from an act's
official number, the codes cited by a name and the worked examples. Annex A of this annex gives the act key of each act
code. The LexPin rule ids that this annex cites are of LexPin v0 (https://lexpin.org/spec/lexpin-v0).

## Annex E (informative): example

In Germany's example receipt (`receipt-v0/example-claims-de.json`), a German seller supplies a service to a French
business buyer. The customer is liable in France (UStG § 3a Abs. 2 Satz 1; Directive Arts. 44 and 196). The document
carries «Steuerschuldnerschaft des Leistungsempfängers» (UStG § 14a Abs. 1 Satz 1).

The decision's German `law` entry carries its `ref` (OBT-DE-3-10), which names the Umsatzsteuergesetz in force on
1 September 2026 (LexPin LEXPIN-4-09). A German receipt makes no report (OBT-DE-1-03), so it has no `report`.

The seller's VAT number `DE123456789` fails its check digit, and the buyer's `FR00123456789` fails its key, as
`PT123456780` in Part 3's example does. Neither is a business's number. The other members are as in Part 3 Annex B.

<!-- begin example de: made by spec/examples-in-text.mjs; never edit by hand -->

**As a person reads it.**

| Field | Value |
| --- | --- |
| Document kind | `RE` |
| VAT decisions: Mention on the document | "Steuerschuldnerschaft des Leistungsempfängers" |
| VAT decisions: Legal basis | `DE-USTG` § 3a Abs. 2 Satz 1 |
| VAT decisions: Ref | `de:ustg@2026-09-01/art_3a/par_2/snt_1` |

**As software reads it** (the `de` blocks and each decision's category and German `law` entries only; from `receipt-v0/example-claims-de.json`).

```json fold
{
  "obt": {
    "de": {
      "kind": "RE"
    },
    "decisions": [
      {
        "vat_category": "AE",
        "vatex": "VATEX-EU-AE",
        "de": {
          "mention": "Steuerschuldnerschaft des Leistungsempfängers"
        },
        "law": [
          {
            "act": "DE-USTG",
            "article": "3a Abs. 2 Satz 1",
            "ref": "de:ustg@2026-09-01/art_3a/par_2/snt_1"
          }
        ]
      }
    ]
  }
}
```

<!-- end example de -->

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 19 December 2026 | First text: scope, the `de` blocks, the document kinds, the number in `seller.tax_id`, the provisions of the Umsatzsteuergesetz with their categories, the keeping period and the tax point. It also said there is no report and no withholding in version 0, and gave the status events, the Business Key in Germany, a session's invoices (informative) and the act code. |
| v0 working draft | 19 December 2026 | Annex D: the address of LexPin's register for Germany, now published (https://lexpin.org/spec/registers/lexpin-register-de). Its open point is closed. |
| v0 working draft | 19 December 2026 | OBT-DE-3-10: the row of an Anlage is in the path a `law` entry's `ref` names (`Anlage 2 Nr. 54 Buchst. c Doppelbuchst. bb` is `anx_2/pnt_54/pnt_c/pnt_bb`), now that LexPin's register for Germany keys the rows. Before, the path stopped at the Anlage (`anx_2`). |
| v0 working draft | 19 December 2026 | Clause 1: the annex applies to a receipt whose `governing_state` is `DE` (Part 3 OBT-RCP-4-02), no longer one selected by `seller.country`. Twin: the slot `tax_representative` of Part 7 clause 5 (UStG § 22a Abs. 1 and § 22c Nr. 1 bis 3: a right, never a duty). Clause 4: the `de` block of `withholding` is Germany's wherever it is (Part 3 OBT-RCP-5.6-05), so OBT-DE-4-01 holds on every receipt that has one. |
| v0 working draft | 20 December 2026 | OBT-DE-3-11 reads the governing State (Part 3 OBT-RCP-4-02), not the seller's country: a receipt another State governs (an OSS supply) cites the German rate article. A seller of another State that owes Germany's VAT outside the OSS is on a receipt Germany governs, where the rest of this annex holds. New rule OBT-DE-2-05: a receipt that names `seller.tax_representative` makes no taxable supply in Germany (UStG § 22a Abs. 1; UStAE 22a.1 Abs. 4 Satz 4), and the twin's `tax_representative.source` quotes the condition. |
| v0 working draft | 20 December 2026 | Self-billed documents (Part 3 OBT-RCP-5.3-23): new rule OBT-DE-2-06, `de.kind` `GS` if and only if `document.self_billed`. `GS` fits 380, 381, 383 and 386: a correction the customer issues to its own Gutschrift is one (UStAE 14.11 Abs. 2 Satz 1), and so is the customer's correction of the seller's e-invoice (Satz 7). A seller's credit note called «Gutschrift» is a `BE` (UStAE 14.3 Abs. 2 Satz 5). The customers who may issue a self-billed document are described in words (§ 14 Abs. 2 Satz 5, UStAE 14.3 Abs. 1 Satz 3). The objection row of clause 5 points to Part 3 clause 9.7 and gives UStAE 14.3 Abs. 4. |
| v0 working draft | 20 December 2026 | Clause 2: Germany has no payment document (Part 3 OBT-RCP-5.3-24, 5.3-25): a document that bills a supply is an invoice whatever its name (UStG § 14 Abs. 1 Satz 1); a payment before the supply is billed by a 386 (§ 14 Abs. 5 Satz 1); a second statement of the same VAT is owed again (UStAE 14c.1 Abs. 4 Satz 5); the till receipt of AO § 146a Abs. 2 is outside version 0. No rule changed. |
| v0 working draft | 20 December 2026 | OBT-DE-2-03, after a review: a small business may issue a simplified invoice of any kind and amount, so `document.simplified` true also goes with an invoice whose every decision is `sme` (UStAE 14.7a Abs. 1 Satz 1; Directive Art. 220a(1)(c)). A `KB` is at most €250.00 in all when the document is in euro (UStDV § 33 Satz 1). A simplified invoice has no decision of category K or AE and no distance sale that § 3c places (UStDV § 33 Satz 3; Directive Art. 220a(2)). OBT-DE-1-04: the e-invoice duty holds when both businesses are established in Germany or in the areas of § 1 Abs. 3, and not for a supply exempt under § 4 Nr. 8 to 29 (UStG § 14 Abs. 2 Satz 2). The time to move gives § 27 Abs. 38 Nr. 3 (EDI, with the recipient's consent, to 31 December 2027). OBT-DE-2-06: a correction the customer issues to its own Gutschrift cites UStAE 14.11 Abs. 2 Satz 1 (only the issuer corrects an invoice), not Satz 2. Satz 7 is the customer's correction of the seller's e-invoice. Annex B: a supply placed in another State may be S at that State's rate, where the seller owes that VAT (Art. 193; the Union scheme of § 18j). Twin: its `$comment` names `governing_state`, not `seller.country`. |
| v0 working draft | 20 December 2026 | OBT-DE-3-11 does not read a decision whose `basis.rate` is `national_provision`, as OBT-PT-3-14 does: such a rate, such as the average rates of UStG § 24 Abs. 1 Satz 1 for a farm, cites the provision that sets it (Part 3 OBT-RCP-5.5-19), and a checker reads no list of those provisions. |
| v0 working draft | 20 December 2026 | Editorial: plainer words in the text added since 18 December 2026; no rule changed. |
| v0 working draft | 28 December 2026 | Part 3 OBT-RCP-5.5-15 makes the travel agent's share for transactions outside the Community a `margin_scheme` decision (VATEX-EU-309, `zero_rated_credit`). So OBT-DE-3-06 and Annex B write the share of UStG § 25 Abs. 2 (Directive Art. 309) with `scheme` = `margin_scheme`; it was a plain exemption. OBT-DE-2-05 counts a margin decision as a taxable supply only when its `treatment` is `taxable`, so the exempt share leaves a Fiskalvertretung standing. OBT-DE-3-07: a mention on that share holds «Sonderregelung für Reisebüros», as for VATEX-EU-D (§ 14a Abs. 6 Satz 1: «In den Fällen der Besteuerung von Reiseleistungen nach § 25»; Directive Art. 226(13)). |
