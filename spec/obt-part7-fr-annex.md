# OBT Part 7, Annex FR: France

**Version:** v0 working draft, 28 December 2026 · **Status:** public working draft, open for comment · **Editor:** LJ (Tytle)

## Executive summary

- This annex says how a receipt describes a French invoice («facture»).
- A French receipt carries the EU's document codes: an invoice (380), a credit note («avoir», 381) and a prepayment
  invoice («facture d'acompte», 386). France has no document kinds of its own.
- This annex fixes the keeping period: 10 calendar years, as the law gives it from 1 January 2027, also for earlier
  documents. It also fixes the national currency (€) and the two regions with rates of their own in this version: the
  mainland and Corsica.
- It names the two reporting regimes of the e-invoicing reform (the e-invoice and the e-reporting) and their tax
  authority. A French receipt need not wait for an authority's answer.
- It names what the `fr` block of a decision holds: the words the document carries, and nothing else.
- It sets a single written form for a French article (`259 D, I, 2`, `278-0 bis, A, 1°, a`, `L. 213-151`) and reads
  that form into a LexPin path.
- For a Business Key (Part 1), clause 6 names what waits. For a session (Part 11 clause 12), clause 7 says, for
  information, what French law asks of its invoices.

## 1 Scope

This annex fills, for France, the slots that Part 7 lists (`obt-part7-country-annexes.md`, clause 5). Its twin passes
the schema common to every country's twin (OBT-ANX-4-02).

Clauses 1 to 5 and Annexes A to D apply to a receipt whose governing State is France (Part 3 clause 3.1, Directive Art.
219a). That is the receipt whose `governing_state` is `FR` (Part 3 OBT-RCP-4-02), for a document that the Code général
des impôts governs (`FR-CGI`) and, from 1 January 2027, the Code des impositions sur les biens et services
(`FR-CIBS`). On that day France's VAT law moves from the CGI to the CIBS.
Ordonnance n° 2025-1247 du 17 décembre 2025 «portant recodification de la taxe sur la
valeur ajoutée et diverses modifications du code des impositions sur les biens et services» makes the move. It repeals
the CGI's VAT articles (art. 9) and writes them into the CIBS. Art. 242 nonies A of the CGI's annexe II, which lists the
mentions of an invoice, is not among them: on 21 December 2026 LEGI records its version of 1 January 2025 (décret
n° 2024-1195 du 21 décembre 2024, art. 1) in force, with no end and no act that repeals it, while arts. 269 and 289 A
carry the repeal of art. 9. So the rules that cite art. 242 nonies A cite it for a tax point from 1 January 2027 too.

Clause 6 applies to a Business Key (Part 1) whose `business.country` is `FR`. Clause 7 is informative: it covers the
invoices of a session (Part 11 clause 12) under French invoicing rules.

OBT-FR-3-02, 3-03 and 3-08 to 3-11 hold on every receipt, whatever State governs it (Part 3 OBT-RCP-4-04). A decision
placed in France, and a French act in `law`, are written in this annex's form on any receipt. For example, a German
seller's sale into France through the Union OSS names its French region and cites French law in this form. Such a
decision that charges France's VAT also cites the French article that sets its rate (Part 3 OBT-RCP-5.5-18). For a tax
point to 31 December 2026, that is CGI art. 278 for the general rate («Le taux normal de la taxe sur la valeur ajoutée est
fixé à 20 %.»). From 1 January 2027 it is CIBS art. L. 213-151, whose table gives the general rate in the row «Taux
normal», «20 %», «8,5 %». A reduced rate cites its item (OBT-FR-3-09, 3-11).

France's VAT pack is `fr` (Part 6 clause 7.1): 26 cases of the CGI in force on 7 December 2026. Each case quotes the
words of the CGI it rests on, at their place in the edition in force that day: the edition of 21 November 2026
(`fr:cgi@2026-11-21/...`). The cases test:

- the standard rate (art. 278) and the reduced rate of an admission to a fair (art. 279, b nonies)
- where a service is placed (arts. 259 to 259 D) and where goods are (arts. 258, 258 A)
- the €10 000 threshold both ways
- when the customer is liable (art. 283, 1 and 2)
- exports and intra-Community supplies (arts. 262 and 262 ter)
- the Union OSS (art. 298 sexdecies G)
- the franchise en base (art. 293 B)

The pack is not a Level 1 pack (OBT-CHK-7.4-03).

**[open: design]** A seller established in Monaco. The Principality of Monaco is in France's VAT area. A supply from or
to Monaco is treated as a supply from or to France (Directive Art. 7(1) and (2)). CGI art. 290, I, 4°, a counts «les
prestations de services lorsque le preneur est un assujetti qui est établi dans la Principauté de Monaco» among the
data a French seller reports. A Monegasque seller states `seller.country` = `MC`, and its VAT number has the prefix FR.
In version 0 this annex applies to the receipt whose `governing_state` is `FR` (Part 3 OBT-RCP-4-02). Part 3 names
Monaco by its own code. So a Monegasque seller's supply placed in Monaco (`MC`) has no governing annex. Whether `MC`
reads as `FR` is open.

| Id | Requirement |
| --- | --- |
| OBT-FR-1-01 | The national currency is the euro: `vat_national`, when Part 3 clause 5.3-09 requires it, shall be in euro. CGI art. 289, IV: «Les montants figurant sur la facture peuvent être exprimés dans toute monnaie, pour autant que le montant de taxe à payer ou à régulariser soit déterminé en euros en utilisant le mécanisme de conversion prévu au 1 bis de l'article 266.» |
| OBT-FR-1-02 | The keeping period is the 10 calendar years after the year of the document. So `exp` shall be 1 January of year Y + 11, 00:00:00 UTC, where Y is the year of `document.issue_date`. France counts the period from the document's own date: the documents «sont conservés pendant un délai de dix ans à compter de la date de la dernière opération mentionnée sur les livres ou registres ou de la date à laquelle les documents ou pièces ont été établis» (Livre des procédures fiscales, art. L. 102 B, I, in the version in force from 1 January 2027). LOI n° 2026-534 du 25 juin 2026 relative à la lutte contre les fraudes sociales et fiscales, art. 36, I, gave the article these words. Ten years from a day in year Y end in year Y + 10, so the 10 calendar years after Y hold them. To 31 December 2026 the article says six years. The ten years also hold a document made before 2027, as the NOTA of art. L. 102 B says: «Conformément aux I et II de l'article 36 de la loi n° 2026-534 du 25 juin 2026, ces dispositions, dans leur rédaction issue du I de l'article 36 précité ainsi que de l'ordonnance n° 2025-1247 du 17 décembre 2025, s'appliquent aux documents et aux pièces dont le délai de conservation expire après le 1er janvier 2027.» So a receipt issued now counts ten years: the six years of its document end after that day. **[open: design]** A document whose six years end by 1 January 2027, such as one of 2020, keeps six years only. Version 0 counts ten years for its receipt too. |
| OBT-FR-1-03 | France's reports are those of `report_regimes`, each to `FR-DGFIP` (the Direction générale des finances publiques). `FR-EINVOICING` is the e-invoice: between two taxable persons established in France, «L'émission, la transmission et la réception des factures électroniques s'effectuent en recourant à une plateforme agréée.» (CGI art. 289 bis, I). `FR-EREPORTING` is the e-reporting: the data of the other operations (CGI art. 290, I: «communiquent à l'administration sous forme électronique ... les données relatives aux opérations suivantes») and the data of the payments where the tax is due when the price is received (art. 290 A, I). Each `report` entry's `to` shall be `FR-DGFIP`. The duty starts with the invoices issued from 1 September 2026, and from 1 September 2027 for the invoices of micro, small and medium enterprises that are not members of an «assujetti unique». These dates are those of LOI n° 2022-1157 du 16 août 2022, art. 26, III (A for the e-invoice, B for the e-reporting), as LOI n° 2023-1322 du 29 décembre 2023, art. 91, worded it. The version in force since 21 February 2026 keeps both dates. A plateforme agréée sends the invoice's data to the administration. The receipt's `report` names the regime and the authority, never the platform. |
| OBT-FR-1-04 | A French document is final when it is issued: it exists before any authority answers. The platform's first status comes after the invoice: «La facture du fournisseur est transmise à sa plateforme agréée d’émission (PAE), qui atteste que la facture est contrôlée et conforme» (status 200 «Déposée», the DGFiP's external specifications, v3.2, general file, Tableau 8). The data go to the administration «dans un délai de 24h à compter de l’émission du cycle de vie du statut « Déposée »» (same file, 3.6.5). So a French receipt need not wait for the authority's answer (Part 3 clause 5.8). The statuses that come later are events (clause 5). |
| OBT-FR-1-05 | The receipt's French name shall be «Justificatif OBT», never «reçu» (a receipt of payment) or «facture» (the invoice it describes). |
| OBT-FR-1-06 | The tax point (Part 3 clause 3.1) is the «exigibilité» of CGI art. 269, 2. That tax point follows the «fait générateur» of art. 269, 1: «Le fait générateur de la taxe se produit : a) Au moment où la livraison, l'acquisition intracommunautaire du bien ou la prestation de services est effectué». A supply of goods of art. 269, 1, a and a ter: «lors de la réalisation du fait générateur», and a payment made before it at the moment it is received, «à concurrence du montant encaissé» (art. 269, 2, a). A supply of services: «Pour les prestations de services autres que celles visées au b bis, lors de l'encaissement des acomptes, du prix, de la rémunération ou, sur option du redevable, d'après les débits» (art. 269, 2, c). A service whose customer is liable (art. 283, 2): «lors du fait générateur, ou lors de l'encaissement des acomptes» (art. 269, 2, b bis). A supply or a transfer exempt under art. 262 ter, I: «le 15 du mois suivant celui au cours duquel s'est produit le fait générateur», or the invoice's issue when it comes before (art. 269, 2, d). So a service's tax point is the payment unless the seller opted to pay the tax on the invoices. The invoice then says so: «Option pour le paiement de la taxe d'après les débits» (CGI annexe II, art. 242 nonies A, I, 11° bis). The keeping period does not depend on the tax point (OBT-FR-1-02). |
| OBT-FR-1-07 | The tax representative (Part 7 clause 5, slot `tax_representative`; Part 3 OBT-RCP-5.4-08, 5.4-09). A seller established outside the Union that owes French VAT shall have a representative in France: «Lorsqu'une personne non établie dans l'Union européenne est redevable de la taxe sur la valeur ajoutée ou doit accomplir des obligations déclaratives, elle est tenue de faire accréditer auprès du service des impôts un représentant assujetti établi en France qui s'engage à remplir les formalités incombant à cette personne et, en cas d'opérations imposables, à acquitter la taxe à sa place» (CGI art. 289 A, I). From 1 January 2027 the duty is CIBS art. L. 215-28, which applies art. L. 152-1 to L. 152-6 as ordonnance n° 2025-1247, art. 1, 11° to 14°, writes them; art. L. 215-29 leaves out operations, not countries. The invoice names the representative: «Lorsque le redevable de la taxe est un représentant fiscal au sens de l'article 289 A du code précité, le numéro individuel d'identification attribué à ce représentant fiscal en application de l'article 286 ter du même code, ainsi que son nom complet et son adresse» (CGI annexe II, art. 242 nonies A, I, 5°), so `on_document` is true. **[open: country]** The duty leaves out a seller established in a State «avec lequel la France dispose d'un instrument juridique relatif à l'assistance mutuelle» (art. 289 A, I, 1°; from 1 January 2027 CIBS art. L. 152-2, 2°), whose list the arrêté du 15 mai 2013 sets. That list is not read yet, so `except` is empty and OBT-RCP-5.4-09 reads a seller of such a State as one that needs a representative. |
| OBT-FR-1-08 | A member of an «assujetti unique» (CGI art. 256 C). For a supply a member makes, `seller.tax_id` shall be the group's number, and `seller.tax_representative` shall be absent. The group is the taxable person: «Tout membre d'un assujetti unique n'est plus un assujetti au sens de l'article 256 A. Il en constitue un secteur d'activité» (art. 256 C, III, 3). From 1 January 2027 CIBS art. L. 234-12 says the same: «Le membre d'un assujetti unique, ou d'un assujetti unique étranger, n'est pas considéré, dans le cadre de ces mêmes activités, comme une entité indépendante partie aux opérations relevant d'activités économiques.» The invoice states the group's number, the one «sous lequel il a effectué la livraison de biens ou la prestation de services» (CGI annexe II, art. 242 nonies A, I, 2°), and the mention «Membre d'un assujetti unique» with the member's name, address and number (5° bis). The DGFiP's rule G1.76 puts the member's data in the seller's block (BG-4), so the member's number in the seller's VAT identifier (BT-31), and the group's data, other than its SIREN, in the block of the seller's tax representative (BG-11; rule G6.13), so the group's number in BT-63. `seller.tax_id` takes the number of BT-63, and the member's number of BT-31 is not in the receipt. The group has no représentant fiscal: art. 289 A, I applies to «une personne non établie dans l'Union européenne» (OBT-FR-1-07), and the group is made of persons established in France: «Les personnes assujetties qui ont en France le siège de leur activité économique ou un établissement stable ou, à défaut, leur domicile ou leur résidence habituelle [...] peuvent demander [...] à constituer un seul assujetti au sens de l'article 256 A» (art. 256 C, I). The «représentant» that the members name among themselves (art. 256 C, III, 2; from 1 January 2027 CIBS art. L. 234-23) is not a «représentant fiscal au sens de l'article 289 A» (CGI annexe II, art. 242 nonies A, I, 5°). No checker holds this rule: a receipt does not say that its seller is a member. Part 3 OBT-RCP-5.4-08 refuses a tax representative whenever `seller.country` is the governing State. |

## 2 The receipt's `fr` block

The block holds nothing in version 0. A French document's kind is its UNTDID 1001 code, which `document.type` already
holds. The twin's `document_kinds` maps each code to itself and maps no kind to `payment_document` (OBT-FR-2-02).

| Member | Presence | Id | Requirement |
| --- | --- | --- | --- |
| (any) | - | OBT-FR-2-01 | The block shall hold no member. |
| - | - | OBT-FR-2-02 | `document.type` shall be 380, 381 or 386. The DGFiP's rule G1.01 (its external specifications, Annex 7, «Règles de gestion», V1.9 of 30 April 2026) lists the types a French e-invoice may take: «Facture commerciale (380)», «Facture d'acompte (386)», «Avoir (381)», and twelve others. It adds: «Les autres types de factures définis dans la norme (UNTDID 1001) ne doivent pas être utilisés». Type 383 is not among the types the rule lists. France has no payment document (Part 3 OBT-RCP-5.3-24). No kind maps to `payment_document`, so a payment document that France governs is refused (5.3-25). French law asks an invoice for a supply, and for a payment received before it: «Pour les acomptes qui lui sont versés avant que l'une des opérations visées aux a et b ne soit effectuée» (CGI art. 289, I, 1, c). From 1 January 2027 the source is CIBS art. L. 216-32: «pour toute contrepartie d'une opération effectuée à titre onéreux relevant de l'article L. 216-30 perçue avant l'intervention du fait générateur de cette opération». An invoice for a payment received before the supply is a 386. French law asks no document for the payment of an invoice already issued. Where that payment makes the VAT chargeable (a service, art. 269, 2, c, OBT-FR-1-06), the payment is sent as data, not as a document: «Les données relatives au paiement des opérations ... pour lesquelles la taxe est exigible à l'encaissement ... sont communiquées à l'administration sous forme électronique ... par la plateforme agréée choisie par l'assujetti» (CGI art. 290 A, I). From 1 January 2027 the source is CIBS art. L. 216-48: «les informations nécessaires à la détermination de l'exigibilité de la taxe sur la valeur ajoutée et relatives à l'encaissement des contreparties». Rule G1.01 lists no type for a payment. |
| `simplified` | - | OBT-FR-2-03 | `document.simplified` true shall go with a document of the kind 380, 381 or 386 whose net amount is at most €150, or whose every decision is the franchise en base (an `sme` decision, Part 3 OBT-RCP-5.5-16), or with a credit note (381) that names the invoice it changes in `document.preceding`, at any amount. Such a document may leave out the seller's VAT number and the exemption reference (2° and 12°): «Les factures dont le montant est inférieur ou égal à 150 € hors taxe ainsi que celles établies par les assujettis bénéficiant du régime de franchise en base prévu aux articles 293 B et 293 B ter du code général des impôts et celles mentionnées au 5 du I de l'article 289 du même code peuvent ne pas comporter les mentions énoncées aux 2° et 12° du I du présent article.» (CGI annexe II, art. 242 nonies A, II). The third case is a document that changes an invoice: «Tout document ou message qui modifie la facture initiale, émise en application de cet article, et qui fait référence à la facture initiale de façon spécifique et non équivoque est assimilé à une facture.» (CGI art. 289, I, 5). The tax office names it «facture simplifiée» (BOI-TVA-DECLA-40-10-20, § 55). The rule does not hold for an intra-Community supply exempt under CGI art. 262 ter, I (art. 242 nonies A, II, b). So a decision with `vatex` VATEX-EU-IC shall not be on a simplified document. A distance sale (II, a) and a supply of art. 289-0, II, 1° (II, c) are excepted too. This version does not read them. The amount is read from `document.net` when the document's currency is the euro. A receipt does not hold the net in euro of a document in another currency. Such a document is therefore simplified only where every decision is the franchise en base, or where it is a credit note that names its invoice. |
| - | - | OBT-FR-2-04 | Each `report` entry's `to` shall be `FR-DGFIP` (OBT-FR-1-03). |
| `document.self_billed` | - | OBT-FR-2-05 | It shall be `true` for an invoice or a credit note that the customer drew up in the seller's name and on its behalf (Part 3 OBT-RCP-5.3-23): «Les factures peuvent être matériellement émises par le client ou par un tiers lorsque l'assujetti leur donne mandat à cet effet. Sous réserve de son acceptation par l'assujetti, chaque facture est alors émise en son nom et pour son compte» (CGI art. 289, I, 2). From 1 January 2027 CIBS art. L. 216-35 says the same: «Le fournisseur d'une opération peut remplir l'obligation de facturation en mandatant une autre personne afin qu'elle effectue matériellement l'émission de la facture. L'obligation de facturation est alors remplie du fait de l'acceptation de la facture par le fournisseur.» The mandate is the prior agreement that the check `self_billing_agreement` states (5.7-20). The seller's acceptance is the check `seller_accepted_invoice` when the issuer held it at issue (5.7-21). The document carries the mention «Autofacturation»: «Lorsque l'acquéreur ou le preneur émet la facture au nom et pour le compte de l'assujetti, la mention : " Autofacturation "» (CGI annexe II, art. 242 nonies A, I, 14°). OBT does not check these words: OBT-FR-3-07 checks only the words it lists. An invoice that a third party draws up is not self-billed. The DGFiP's rule G1.01 names the types «Facture auto-facturée» (389), «Facture d’acompte auto-facturée» (500) and «Avoir auto-facturé» (261). Part 3 Annex D maps them from `document.type` 380, 386 and 381. |

**Documents with no receipt in version 0.** The other types of rule G1.01: a factored invoice («Facture affacturée»,
393), a corrective invoice («Facture rectificative», 384), their self-billed and factored forms (471 to 473, 501, 502
and 396), and a credit note of a prepayment invoice («Avoir de facture d'acompte», 503).
**[open: design]** for each. A self-billed invoice (389), its prepayment invoice (500) and its credit note (261) have a
receipt (OBT-FR-2-05).

## 3 The `fr` block of a decision

| Id | Requirement |
| --- | --- |
| OBT-FR-3-01 | The block shall hold only `mention`. |
| OBT-FR-3-02 | A decision placed in France that charges French VAT (a `vat_category` other than Z, E, AE, K, G and O) shall name its region in `place_of_supply.region` (Part 3 OBT-RCP-5.5-24): `mainland` or `corsica`. A decision with no French VAT has no rate, so it may leave the region out; where it names one, it is `mainland` or `corsica`. Corsica has rates of its own: «En Corse, la taxe sur la valeur ajoutée est perçue au taux de : 1° 0,90 % pour les opérations visées aux articles 281 quater et 281 sexies» and 2,10 %, 10 % and 13 % for the goods and services that art. 297, I, 1 lists. **[open: design]** The overseas departments. The VAT applies in Guadeloupe, Martinique and La Réunion at rates of their own: «1° a) Au taux réduit de 2,10 % pour les opérations visées aux articles 278-0 bis à 279-0 bis A et à l'article 298 octies ; b) Au taux normal de 8,50 % dans les autres cas» (CGI art. 296). It «n'est provisoirement pas applicable dans les départements de la Guyane et de Mayotte» (art. 294, 1). These departments are outside the EU's VAT territory (Directive Art. 6(1)(c)). A dispatch from the mainland to them is an export (art. 294, 2). Whether a decision placed there names `FR` with a region or the department's own country code is open, as for Spain's Canarias (OBT-ES-3-02). |
| OBT-FR-3-03 | A French act in `law` shall be cited by a code from Annex A of this annex. |
| OBT-FR-3-04 | A French decision carries no national exemption code: `exemption_codes` is empty. A decision with no VAT names the provision of its exemption in `law`, as the invoice names it: «En cas d'exonération, la référence à la disposition pertinente du code général des impôts ou à la disposition correspondante de la directive 2006/112/ CE ... ou à toute autre mention indiquant que l'opération bénéficie d'une mesure d'exonération» (CGI annexe II, art. 242 nonies A, I, 12°). Its `vatex` is a code of the EU list (Part 3 OBT-RCP-5.1-06): a VATEX-EU code where one fits, and where none fits, a VATEX-FR code of Annex B. |
| OBT-FR-3-05 | A decision whose `vatex` is VATEX-FR-CNWVAT (a credit note that carries no VAT, given for a discount the seller grants) shall be on a document of type 381: «Si, dans la facture, il y a un code de motif d'exonération de la TVA ... égal à VATEX-FR-CNWVAT (avoir net de taxe), alors le type de document ... doit être de type avoir» (rule G6.21, Annex 7 V1.9). The code rests on the tax office's text, as the DGFiP's table names it (BOI-TVA-DECLA-30-20-20, §§ 260 to 290). |
| OBT-FR-3-06 | A decision of the franchise en base is an `sme` decision of category E (Part 3 OBT-RCP-5.5-16): «les assujettis établis en France bénéficient d'une franchise qui les dispense du paiement de la taxe sur la valeur ajoutée» (CGI art. 293 B, I), under the turnover limits of that article. The e-invoice of a franchise without a VAT number may carry the category Z (rule G1.47); the receipt states E all the same, because the decision it describes is the exemption. |
| OBT-FR-3-07 | `mention` is optional. When `mention` is present and the document carries words the law fixes, it shall hold them, compared without regard to capital letters, with a typographic apostrophe (’) read as the straight one: «Autoliquidation» for a decision of category AE, whose customer is liable, whatever its law («Lorsque l'acquéreur ou le preneur est redevable de la taxe, la mention : " Autoliquidation "», CGI annexe II, art. 242 nonies A, I, 13°; in the twin, the slot `customer_liable_mention`); for a margin scheme, by its VATEX code, «Régime particulier-Agences de voyages» (VATEX-EU-D, 15°; and VATEX-EU-309, the share of the service performed outside the European Union that the scheme exempts, CGI art. 262 bis, as 15° asks for these words wherever the scheme applies («Lorsque l'assujetti applique le régime particulier des agences de voyage»)), «Régime particulier-Biens d'occasion» (VATEX-EU-F), «Régime particulier-Objets d'art» (VATEX-EU-I) and «Régime particulier-Objets de collection et d'antiquité» (VATEX-EU-J), the three of the scheme of CGI art. 297 A (16°; the slot `margin_scheme_mentions`). The franchise en base has three ways, so this rule fixes no words for it. The seller indicates «la mention : « TVA non applicable, article 293 B du CGI » ou « TVA non applicable, article 293 B bis du CGI » ou une référence à l'article 284 de la directive 2006/112/ CE» (BOI-TVA-DECLA-40-10-20, § 50, version of 1 July 2026). The twin keeps the first two in `national.franchise_mentions`, as data. An exemption has no fixed words (12°). The list is closed. OBT checks no other words that art. 242 nonies A, I fixes, such as «Autofacturation» (14°, OBT-FR-2-05) or «Option pour le paiement de la taxe d'après les débits» (11° bis, OBT-FR-1-06). A receipt's text takes the straight apostrophe only (receipt-v0.schema.json, `$defs/safeText`), so an issuer writes the law's ’ as '. |
| OBT-FR-3-08 | A French article in `law` shall be written in one form only, the form in which French law cites its articles. First the article's number as the code prints it, with its insertions (`262 ter`, `278-0 bis`, `278 sexies-0 A`, `298 sexdecies G`); a CIBS article with its part letter, a full stop and a space (`L. 213-151`, `R. 112-1`, `D. 173-15`, `A. 111-1`). Then each level that the code prints, outside in, each after a comma and a space, by its mark without a closing full stop or bracket: `I`, `II bis`, `A`, `2`, `1 bis`, `a`, `b bis`, `2°`, `1° bis`, `1°-0 bis`. So «le 2 du I de l'article 259 D» is `259 D, I, 2`, «le a du 1° du A de l'article 278-0 bis» is `278-0 bis, A, 1°, a`, and «le 5° du 1 du I de l'article 297» is `297, I, 1, 5°`. A group of marks that the code prints as one level is not a place: «1° à 3°», «5° à 8°» (art. 261), «13°, 13° bis, 13° ter» (art. 262, II), «c, d, e.» (art. 279), «1° ter à 1° sexies» (art. 298, 4), all repealed. The pattern of the twin takes each of the 4,150 places in this form. Of these, 1,629 are the places of the 23 editions of the CGI's VAT articles from 1 January 2025 to 7 December 2026 (187 articles and their levels). The other 2,521 are the places of the CIBS in force from 1 January 2027 (1,207 articles and their levels, read on 7 December 2026). |
| OBT-FR-3-09 | A decision placed in France whose `basis.rate` is `national_list_item` (OBT-RCP-5.5-19) shall cite the item in `law`. For a tax point to 31 December 2026 the item is an `FR-CGI` entry with a place of an article that sets a reduced rate. The day is read from the receipt's own dates, as Part 3 OBT-RCP-5.5-38 reads it: `document.chargeable_date`, else `supply_date`, else the end of `supply_period`. The articles that set a reduced rate are arts. 278-0 bis and 278-0 bis A (5,5 %), 278 bis and 278 quater (10 %), and 278 sexies, 278 sexies-0 A and 278 sexies A (the housing rates). They are also arts. 279, 279-0 bis and 279-0 bis A (10 %), 281 quater, 281 sexies and 281 octies (2,10 %), 297 (Corsica), and 298 septies and 298 octies (the press). An item is the article, where it has no levels (`278 quater`, «La taxe sur la valeur ajoutée est perçue au taux de 10 % en ce qui concerne les livraisons portant sur les préparations magistrales ...»), or a level of it. For a level, «le b quater de l'article 279» is `279, b quater`. The check does not tell an item from a definition in the same article (`278 sexies, I, 1°`, «Un logement locatif social s'entend ...»). The rates of the overseas departments (arts. 296, 296 bis and 296 ter) are not items in version 0 (OBT-FR-3-02). For a tax point from 1 January 2027 the CGI's articles are repealed (clause 1) and the item is an `FR-CIBS` entry: any place of the CIBS is taken, such as art. L. 213-219 for a book («Relève d'un taux dérogatoire le livre ou l'ouvrage assimilé en application de l'article L. 213-220.»). The twin's `national.recodification` gives the day and the act (Annex C). **[open: waits]** The check does not yet read which places of the CIBS are rows of a reduced rate. Art. L. 213-151 gives each rate's level («Taux normal», «Taux intermédiaire», «Taux réduit», «Taux très réduit»), and other articles of the CIBS give its rows. `list_item_pattern` gets the CIBS's rows once LexPin's register gives `fr:cibs` its check day, after the loi de finances pour 2027 is in the Journal officiel. |
| OBT-FR-3-10 | The place that a French `law` entry's `ref` names (Part 3 OBT-RCP-5.5-37; Part 10 OBT-REF-7-04) shall be the path read from its `article`, level by level, by the kinds and the label rule of LexPin (LEXPIN-4-11, LEXPIN-4-12) and LexPin's register for France («An article's parts»). The article is `art`, its number and its insertions (`278-0 bis` is `art_278-0-bis`). A CIBS article's part letter joins its number (`L. 213-151` is `art_l213-151`). A level right under the article is `par` where the code prints it as a structure, a mark with a full stop (`I.`, `A.`, `2.`, `a.`); it is `pnt` where the code prints it as a term of a list, a mark with `°` or a bracket (`1°`, `a)`). Every level under another level is `pnt`. So `259 D, I, 2` is `art_259-d/par_i/pnt_2`, `279, a` is `art_279/par_a` («le a de l'article 279», whose mark is «a.»), and `297, I, 1, 5°` is `art_297/par_i/pnt_1/pnt_5`. The written form drops the closing mark (OBT-FR-3-08). So the reader knows the sort of a small letter right under the article from the twin. The CGI prints such letters with a bracket in art. 296 ter only (`national.term_letter_articles`), and as structures everywhere else (arts. 279, 281 quater and 296 bis), except art. 279, i, which is a term (`national.term_places`, below). LEGI prints four marks with neither a full stop nor a bracket nor `°`. Such a mark takes the sign printed in the Journal officiel by the last act that wrote it (LexPin's register for France, «An article's parts»). The décret n° 93-1127 du 24 septembre 1993 prints «1. Le fait générateur de la taxe se produit :», so art. 269, 1 is a structure: `269, 1` is `art_269/par_1`. The loi n° 2010-853 du 23 juillet 2010, art. 31, prints «i) Les prestations de services fournies à titre exclusif, ou à titre non exclusif». So art. 279, i is a term beside the structures h and j: `279, i` is `art_279/pnt_i` (`national.term_places`). No act gives a sign to «1 ter» (art. 266) or to «e les produits pétroliers ...» (art. 298, 4, 1°, e), so LexPin gives them no label. Those two places and the levels under them, 4 in all, are `national.places_without_path`: their `article` is in the form, and no `ref` names them. Every other place of OBT-FR-3-08 reads into a path that LexPin's parser takes back unchanged, and no two places of one act read into one path. |
| OBT-FR-3-11 | A decision placed in France that charges France's VAT (a category other than Z, E, AE, K, G and O) on a receipt that another State governs (Part 3 OBT-RCP-4-02 and 5.5-18: an OSS supply, which the State of identification governs, Directive Art. 219a(2)(b)) shall cite the article that sets its rate. For a tax point to 31 December 2026 (read as in OBT-FR-3-09) that is `FR-CGI` `278` for the general rate, or the CGI item of a reduced rate. From 1 January 2027 it is `FR-CIBS` `L. 213-151` for the general rate («Taux normal», «20 %»), or, where `basis.rate` is `national_list_item`, the CIBS item of the reduced rate (OBT-FR-3-09). A receipt that holds none of the three dates may cite either code. A decision whose `basis.rate` is `national_provision` (a rate another provision sets) is not read. Part 3 OBT-RCP-5.5-19 makes it cite that provision, and a checker reads no list of those provisions. From 1 January 2027 these are Corsica's particular rates (CIBS art. L. 213-150, «2° Les quatre taux particuliers spécifiques à certaines opérations effectuées en Corse, en Guadeloupe, en Martinique ou à La Réunion.»), whose level is not in the table of L. 213-151: «Les niveaux des taux particuliers mentionnés au 2° du même article L. 213-150, également déterminés en fonction de la localisation de l'opération en cause dans les conditions prévues à l'article L. 213-152, sont ceux prévus par les dispositions des sous-sections 2 à 7 de la présente section qui sont spécifiques aux biens ou services qui en relèvent.» Such a decision cites its row, as L. 213-230 for 0,9 % in Corsica. Another French article may be cited beside it and does not replace it. An example is the place article of an electronic service to a consumer in France (CGI art. `259 D, I, 1`). From 1 January 2027 that article is CIBS art. `L. 211-146`: «Lorsque le destinataire est un particulier, le lieu d'une prestation de services numériques est celui de la résidence de ce particulier.» This rule reads the governing State, not the seller's. A seller of another State that owes France's VAT outside the OSS is on a receipt France governs (Directive Art. 219a(1)), where the rest of this annex holds. In the twin, the general rate's article is the slot `general_rate_article` to 31 December 2026, and `national.recodification.general_rate_article` from 1 January 2027 (Annex C). |

## 4 The `fr` block of `withholding`

No French rule asks the buyer to withhold income tax on the invoice of a seller established in France. So
`withholding_bases` and `withholding_waivers` are empty, and the `fr` block of `withholding` has no member.

A `fr` block of `withholding` is France's on any receipt, whatever State governs it, and so is a withholding with no
block whose payer is in France (Part 3 OBT-RCP-5.6-05).

**[open: country]** A withholding on a payment to a person who is not established in France (CGI art. 182 B) has no
basis in version 0.

| Id | Requirement |
| --- | --- |
| OBT-FR-4-01 | The block shall hold no member. |

## 5 Events the status follows in France

| Event | Status (Part 3 clause 9.7) |
| --- | --- |
| A credit note («avoir», 381) corrects the document | corrected (Part 3 OBT-RCP-5.3-14, clause 9.7), when the same issuer sealed both; the credit note gets its own receipt, whose `preceding` names this one's `address` |
| A corrective invoice («facture rectificative», 384) | **[open: design]**: it gets no receipt in version 0 (OBT-FR-2-02) |
| The platform's status 210 «Refusée» («Le destinataire refuse la facture dans son intégralité») or 213 «Rejetée» («L’un des contrôles fonctionnels réalisés par la plateforme agréée d’émission (PA E) ou de réception (PAR) a détecté une anomalie sur la facture») | **[open: design]**. The DGFiP asks the seller to cancel the invoice in its books with a credit note that goes to no one: «Dans les cas des statuts « Refusée » ou « Rejetée », le fournisseur doit procéder à une annulation comptable (avoir interne). Cette opération ne doit pas générer de flux de données réglementaires (F1) au PPF» (the DGFiP's external specifications, v3.2, general file, after Tableau 8). No text of law that this annex read says that such an invoice counts as never issued. |
| The platform's status 200 «Déposée» or 212 «Encaissée» (the seller received a part or all of the price, CGI art. 290 A) | no change: the document stays as issued |

## 6 The Business Key in France

This clause sets out what a French business's key holds once Part 1 admits France. **[open: build]** In version 0,
Part 1 names a source for keys for Portugal only (Part 1 OBT-KEY-5.3-04, 4-10, Annex A.2). A French business's key of
version 0 carries no `business.tax_id` and none of the facts that only a national source gives, and stands on the EU
sources.

| Id | Requirement |
| --- | --- |
| OBT-FR-6-01 | **[open: country]** The national source code of a key's facts (Part 1 Annex A.2) and its register. An invoice names the business by «le numéro d'identification mentionné au premier alinéa de l'article R. 123-221 du code de commerce» (CGI annexe II, art. 242 nonies A, I, 1°), its SIREN number. |
| OBT-FR-6-02 | **[open: waits]** The form of a French VAT number, its key and the SIREN number's check digit, is not read yet. Until it is read, an issuer shall state `facts.vat_number_valid` (Part 1 OBT-KEY-5.3-05) only from VIES's answer (Part 1 Annex A.3), never from the number's form. |

## 7 A session's invoices in France (informative)

This clause sets out what French law says about the invoices of a session (Part 11 clause 12) when France's invoicing
rules apply (Directive Art. 219a). OBT checks none of it. The seller issues the invoices those rules ask for (Part 11
OBT-TRM-12-04), and its software applies them. The quotes are from the CGI in force on 7 December 2026.

- **When the invoice is due.** «La facture est, en principe, émise dès la réalisation de la livraison ou de la
  prestation de services» (CGI art. 289, I, 3). For a service whose customer is liable under Directive Art. 196, and an
  intra-Community supply exempt under art. 262 ter, I, «la facture est émise au plus tard le 15 du mois suivant celui
  au cours duquel s'est produit le fait générateur» (same).
- **One invoice for a month.** «Elle peut être établie de manière périodique pour plusieurs livraisons de biens ou
  prestations de services distinctes réalisées au profit d'un même acquéreur ou preneur pour lesquelles la taxe devient
  exigible au cours d'un même mois civil. Cette facture est établie au plus tard à la fin de ce même mois» (same).
- **A payment before the units.** The seller issues an invoice for a payment before the supply: «Pour les acomptes
  qui lui sont versés avant que l'une des opérations visées aux a et b ne soit effectuée» (art. 289, I, 1, c), a
  prepayment invoice (386). For a service, the tax is due when the payment is received (art. 269, 2, c, OBT-FR-1-06).
- **A business customer in another Member State** (the service placed there, CGI art. 259, 1°, read a contrario). Its
  invoice is due by the 15th day of the month after the tax point (art. 289, I, 3). The document carries
  «Autoliquidation» (CGI annexe II, art. 242 nonies A, I, 13°).

## Annex A (normative): French act codes

| Code | Act | Act key (LexPin) |
| --- | --- | --- |
| `FR-CGI` | Code général des impôts | `fr:cgi` |
| `FR-CIBS` | Code des impositions sur les biens et services | `fr:cibs` |

The act key is the act part (`jur:act`) of a legal reference (LexPin clause 3). A `law` entry's optional `ref` names
it. A decision cites the CGI for a tax point up to 31 December 2026 and the CIBS for one from 1 January 2027
(clause 1).

The annexes of the CGI (annexe II, III and IV) have no code: a decision cites none of them. The words a document
carries (CGI annexe II, art. 242 nonies A) are this annex's own slots (OBT-FR-3-07). LexPin's register for France gives
the annexes the act keys `fr:cgi-annexe-2`, `fr:cgi-annexe-3` and `fr:cgi-annexe-4`. This annex has no
`approving_acts`: no French VAT act is approved and printed in the annex of another.

## Annex B (informative): the VATEX codes for France

The EU's list of VATEX codes (Part 3 OBT-RCP-5.1-06) holds 26 codes for France. The DGFiP's Annex 7 V1.9 («Règles de
gestion», 30 April 2026, sheet «EN16931 Codelists») republishes them, and marks most of them with «*codes awaiting
validation». Each names the CGI provision of its exemption.

A receipt uses a VATEX-EU code where one fits, and a code below where none does (OBT-FR-3-04). The twin keeps the list
in `national.vatex_fr_codes`, as data, with the table it comes from and whether the DGFiP marks each code
«awaiting validation».

| Code | The CGI provision | Marked «awaiting validation» |
| --- | --- | --- |
| `VATEX-FR-CGI261-1` to `VATEX-FR-CGI261-5`, `VATEX-FR-CGI261-7`, `VATEX-FR-CGI261-8` | art. 261, 1 to 5, 7 and 8 | yes |
| `VATEX-FR-CGI261A` | art. 261 A | yes. Art. 261 A is in the CGI to the edition of 1 January 2026; it is repealed from 21 February 2026 (LOI n° 2026-103 du 19 février 2026, art. 17). |
| `VATEX-FR-CGI261B` | art. 261 B | yes |
| `VATEX-FR-CGI261C-1` to `VATEX-FR-CGI261C-3` | art. 261 C, 1° to 3° | yes |
| `VATEX-FR-CGI261D-1`, `VATEX-FR-CGI261D-1BIS`, `VATEX-FR-CGI261D-2` to `VATEX-FR-CGI261D-4` | art. 261 D, 1°, 1° bis, 2° to 4° | yes |
| `VATEX-FR-CGI261E-1`, `VATEX-FR-CGI261E-2` | art. 261 E, 1° and 2° | yes |
| `VATEX-FR-CGI275`, `VATEX-FR-CGI277A`, `VATEX-FR-CGI295`, `VATEX-FR-298SEXDECIESA` | arts. 275, 277 A, 295 and 298 sexdecies A | yes |
| `VATEX-FR-AE` | art. 283, 2 | no |
| `VATEX-FR-FRANCHISE` | art. 293 B | no |
| `VATEX-FR-CNWVAT` | none: a credit note with no VAT for a discount (BOI-TVA-DECLA-30-20-20, §§ 260 to 290; OBT-FR-3-05) | no |

The DGFiP's table also lists `VATEX-FR-CGI263` («ou VATEX-EU-153») and `VATEX-FR-CGI293B`. They are not in the EU's
list, so a receipt carries neither.

The DGFiP's table gives `VATEX-EU-D` another meaning: «Intra-Community acquisition from second hand means of transport»,
«Second-hand means of transport - Indication that VAT has been paid according to the relevant transitional
arrangements». The CEF VATEX code list (version of 15 May 2026) names it «Travel agents VAT scheme.» A receipt reads
`VATEX-EU-D` as the travel agents' scheme: a `margin_scheme` entry carries it (Part 3 OBT-RCP-5.5-15), and its mention
is «Régime particulier-Agences de voyages» (OBT-FR-3-07).

## Annex C (normative): the members only France has

`national.term_letter_articles` lists, by act code, the articles whose small letters right under the article are terms
of a list (`a)`), not structures (OBT-FR-3-10): `FR-CGI` `296 ter`.

`national.term_places` lists, by act code, the places right under an article that are terms of a list though the code
prints their mark with no sign, because the act that wrote them prints a bracket (OBT-FR-3-10): `FR-CGI` `279, i`.

`national.places_without_path` lists, by act code, the places whose mark has no sort, in the code or in the act that
wrote it, so that no `ref` names them or the levels under them (OBT-FR-3-10): `FR-CGI` `266, 1 ter` and
`298, 4, 1°, e`.

No place is in both lists, or under a place of `places_without_path`: a place of `term_places` takes its sort from the
act that wrote it, and a place of `places_without_path` has a sort in neither. A place in both would read as one with no
path, since `places_without_path` covers it and the levels under it.

`national.franchise_mentions` holds the two fixed wordings for the franchise en base, with their source
(OBT-FR-3-07). No rule reads them.

`national.vatex_fr_codes` holds the codes of Annex B, with their source table (its archive's address, its version and
the archive's SHA-256) and the mark «awaiting validation». No rule reads it.

`national.recodification` holds the day from which France's VAT law is the CIBS (`from`, 1 January 2027), its act code
(`act`, `FR-CIBS`) and the CIBS article that gives the level of each rate (`general_rate_article`, L. 213-151), with
their source (clause 1). OBT-FR-3-09 and 3-11 read it: a tax point before `from` cites the CGI, a tax point on or after
it cites the CIBS.

Only France has these members (Part 7 OBT-ANX-4-03).

## Annex D (normative): the register for France (LexPin)

The register of France's acts for a legal reference is LexPin's register for France (LexPin LEXPIN-5-07,
https://lexpin.org/spec/registers/lexpin-register-fr). It holds the kinds of act, the rule that makes a key from an
act's official number, the codes cited by a name, the rule of an article's parts and the worked examples. Annex A of
this annex gives the act key of each act code. The LexPin rule ids that this annex cites are of LexPin v0
(https://lexpin.org/spec/lexpin-v0).

## Annex E (informative): example

**[open: build]** France's example receipt.

## History

| Version | Date | Change |
| --- | --- | --- |
| v0 working draft | 19 December 2026 | First text: the scope (the CGI, and the CIBS from 1 January 2027; Monaco open), the national currency and the keeping period (10 calendar years, LOI n° 2026-534 art. 36; a document whose six years end by 1 January 2027 open). Also the two reporting regimes and their authority, when a document is final, the receipt's French name and the tax point. The receipt's `fr` block holds nothing. The document types 380, 381 and 386, and the simplified invoice. The `fr` block of a decision holds `mention`. Clause 3's rules cover the regions `mainland` and `corsica` (the overseas departments open), the lack of a national exemption code (the VATEX-FR codes as data), the credit note with no VAT and the franchise en base. They also cover the fixed words, the written form of a French article and its LexPin path, the items of the reduced rates, and the article of the rate on another State's receipt. No withholding. The events. The Business Key and a session's invoices, informative. |
| v0 working draft | 20 December 2026 | Clause 1: the annex applies to the receipt whose `governing_state` is `FR` (Part 3 OBT-RCP-4-02), no longer to one selected by `seller.country`, and the Monaco point says what stays open. New rule OBT-FR-1-07: France's tax representative (CGI art. 289 A, I; from 1 January 2027 CIBS art. L. 215-28 and L. 152-2), with the twin's slot `tax_representative` of Part 7 clause 5. The invoice names the representative, and the countries left out (those of the arrêté du 15 mai 2013) are open. Clause 4: the `fr` block of `withholding` is France's wherever it is (Part 3 OBT-RCP-5.6-05), so OBT-FR-4-01 holds on every receipt that has one; a withholding of CGI art. 182 B is open. |
| v0 working draft | 20 December 2026 | New rule OBT-FR-2-05: a self-billed document (Part 3 OBT-RCP-5.3-23) carries the mention «Autofacturation» (CGI annexe II, art. 242 nonies A, I, 14°, quoted). Such a document is drawn up by the customer under the seller's mandate and accepted by the seller (CGI art. 289, I, 2; from 1 January 2027 CIBS art. L. 216-35; both quoted). The self-billed invoice, its prepayment invoice and its credit note (G1.01 types 389, 500 and 261) are no longer among the documents with no receipt. |
| v0 working draft | 20 December 2026 | OBT-FR-3-11 reads the governing State (Part 3 OBT-RCP-4-02), not the seller's country. A receipt another State governs (an OSS supply) cites the French rate article. A seller of another State that owes France's VAT outside the OSS is on a receipt France governs, where the rest of this annex holds. |
| v0 working draft | 20 December 2026 | OBT-FR-2-02: France has no payment document (Part 3 OBT-RCP-5.3-24), so no kind maps to `payment_document` and a payment document France governs is refused (5.3-25). French law asks an invoice for a supply and for a payment received before it (CGI art. 289, I, 1, c; from 1 January 2027 CIBS art. L. 216-32). It sends as data the payment of a service whose VAT the payment makes chargeable (CGI art. 290 A, I; from 1 January 2027 CIBS art. L. 216-48). These provisions are all quoted. |
| v0 working draft | 20 December 2026 | OBT-FR-3-02 asks the region only of a decision that charges French VAT: a decision with no VAT has no rate, so its region is optional. OBT-FR-2-03 no longer reads the amount from `vat_national`, which is the VAT and not the net: a document in another currency is simplified only under the franchise en base. |
| v0 working draft | 20 December 2026 | The tax point decides the code. The CGI's VAT articles are repealed from 1 January 2027 (ordonnance n° 2025-1247, art. 9). So for a tax point from that day, OBT-FR-3-11 asks CIBS art. L. 213-151 for the general rate and OBT-FR-3-09 a place of the CIBS for a reduced one, read from the twin's new member `national.recodification` (Annex C); clause 1 says the same. OBT-FR-2-03 quotes the whole first paragraph of art. 242 nonies A, II, and takes its third case: a credit note (381) that names the invoice it changes is simplified at any amount (CGI art. 289, I, 5, quoted). The kind 386 joins the simplified kinds. The CIBS's numbers from 1 January 2027 are those of ordonnance n° 2026-671: L. 216-32 (a payment before the supply, OBT-FR-2-02), L. 216-35 (the mandate, 2-05) and L. 216-48 (the payment data, 2-02), here and in the rows above. OBT-FR-1-06 quotes art. 269, 2, a, b bis, c and d. OBT-FR-3-07 reads a typographic apostrophe as the straight one, and says its list of words is closed. OBT-FR-1-02 quotes the NOTA of LPF art. L. 102 B. OBT-FR-1-03 cites art. 26, III, A and B. The pack's place is `fr:cgi@2026-11-21`. Annex C names the archive's SHA-256. Rule G1.01's credit note of a prepayment invoice (503) is named apart. Quotes match their source character for character. In the pack `fr`, an admission to a trade fair takes the reduced rate of 10 % (CGI art. 279, b nonies). |
| v0 working draft | 20 December 2026 | OBT-FR-3-11 does not read a decision whose `basis.rate` is `national_provision`: Part 3 OBT-RCP-5.5-19 makes it cite its provision, and a checker reads no list of those provisions. From 1 January 2027 Corsica's particular rates (CIBS art. L. 213-150, 2°) have their level in the CIBS's rows, not in the table of L. 213-151 (both quoted). |
| v0 working draft | 20 December 2026 | Editorial: plainer words in the text added since 18 December 2026; no rule changed. |
| v0 working draft | 20 December 2026 | OBT-FR-3-07: an issuer writes the law's typographic apostrophe (’) as the straight one ('), the only one a receipt's text takes. No rule changed. |
| v0 working draft | 20 December 2026 | OBT-FR-3-10: a mark the code prints with no sign takes the sign printed by the last act that wrote it, as LexPin's register for France reads it. `269, 1` is `art_269/par_1` (décret n° 93-1127 du 24 septembre 1993) and `279, i` is `art_279/pnt_i` (loi n° 2010-853 du 23 juillet 2010, art. 31), both quoted. New member `national.term_places` (`279, i`). `national.places_without_path` keeps `266, 1 ter` and `298, 4, 1°, e`: 4 places with no path, not 16. |
| v0 working draft | 21 December 2026 | New rule OBT-FR-1-08: for a supply by a member of an «assujetti unique» (CGI art. 256 C; from 1 January 2027 CIBS art. L. 234-12), `seller.tax_id` is the group's number (CGI annexe II, art. 242 nonies A, I, 2°), the one the e-invoice puts in BT-63, not the member's number in BT-31 (the DGFiP's rules G1.76 and G6.13), and `seller.tax_representative` is absent. The group has no représentant fiscal: it is made of persons established in France (art. 256 C, I), so art. 289 A does not apply, and the «représentant» its members name (art. 256 C, III, 2; CIBS art. L. 234-23) is not one. No checker holds it: a receipt does not say that its seller is a member. |
| v0 working draft | 21 December 2026 | Annex B: the DGFiP's table (Annex 7 V1.9) gives `VATEX-EU-D` the meaning of second-hand means of transport, and the CEF VATEX code list (version of 15 May 2026) that of the travel agents' scheme. A receipt reads it as the travel agents' scheme: a `margin_scheme` entry carries it (Part 3 OBT-RCP-5.5-15), with the mention of OBT-FR-3-07. No rule changed. |
| v0 working draft | 28 December 2026 | Clause 1: art. 242 nonies A of the CGI's annexe II stays in force from 1 January 2027, as LEGI records it on 21 December 2026 (its version of 1 January 2025, with no end and no repealing act), so the rules that cite it cite it for a later tax point too. Annex C: no place is in both `term_places` and `places_without_path`, or under a place of `places_without_path`; one in both would read as a place with no path. No rule changed. |
| v0 working draft | 28 December 2026 | OBT-FR-3-07: VATEX-EU-309, the share of a travel agent's service performed outside the European Union that the scheme exempts (CGI art. 262 bis), carries «Régime particulier-Agences de voyages» too, as CGI annexe II, art. 242 nonies A, I, 15° asks for it whenever the travel agents' scheme applies. The twin's slot `margin_scheme_mentions` does not change: the check reads VATEX-EU-D's words for VATEX-EU-309. |
