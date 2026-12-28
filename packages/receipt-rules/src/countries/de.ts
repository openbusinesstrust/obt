/**
 * GERMANY'S RULES OF THE RECEIPT CHECK (OBT Part 7, `spec/obt-part7-de-annex.md`: OBT-DE-*).
 *
 * Every receipt rule of Germany that the check runs is here, with its annex data in `data/de-annex-v0.json` and its
 * written form of a law reference in `lawEntryRefDe.ts`. A change of Germany's rules is made in these files, and
 * in no other source file of the check. `countries/index.ts` lists the country, and `receiptCheck.ts` runs its rules at the moments of `CountryRules`
 * (`countryRules.ts`).
 */
import annexJson from '../data/de-annex-v0.json' with { type: 'json' };
import { pointerPart } from '../formGate.js';
import { DE_LAW_REF_FORM } from '../lawEntryRefDe.js';
import { RATED_CATEGORIES, ZERO_VAT, cents, has, isMoney, type Claims, type Decision as AnyDecision, type ReceiptAnnex } from '../receiptCommon.js';
import { say } from '../shownValue.js';
import type { CountryRules, RuleInput } from './countryRules.js';

const annex: ReceiptAnnex = annexJson;

/** The country block `de`: in a decision, in `withholding` and at the top level. */
type Decision = AnyDecision & { de?: Record<string, unknown> & { mention?: string } };
type DeInput = RuleInput<Claims & {
  withholding?: { de?: Record<string, unknown> };
  de?: Record<string, unknown> & { kind?: string };
}, Decision>;

/**
 * The German annex (obt-part7-de-annex.md) on every receipt (Part 3 OBT-RCP-4-04): a German place names no region
 * (3-02); a German act is cited by its code (3-03), in Germany's one form (3-08); a rate read from the list of UStG § 12
 * Abs. 2 cites its item (3-09); a receipt that another State governs (OBT-RCP-4-02) and that charges Germany's VAT
 * cites the article that sets the rate (3-11). A German entry's `ref` is 5.5-37's, read with Germany's form of a place
 * (3-10).
 */
function deRulesOnEveryReceipt({ governing, decisions, inForm, fail }: DeInput): void {
  const articleForm = new RegExp(annex.national_article_pattern, 'u');
  const listItem = new RegExp(annex.list_item_pattern, 'u');
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const region = d.place_of_supply?.region;
    if (d.place_of_supply?.country === 'DE' && region !== undefined && !annex.regions.includes(region)) fail('OBT-DE-3-02', say`decision ${i}: Germany has no region with rates of its own, so a German place names none (not ${region})`);
    for (const l of d.law ?? []) {
      if (typeof l.act === 'string' && l.act.startsWith('DE-') && !has(annex.national_acts, l.act)) fail('OBT-DE-3-03', say`decision ${i}: ${l.act} is not a German act code`);
      if (!has(annex.national_acts, l.act)) continue;
      // 3-08: a German article in one written form only, the short form of the tax offices' own texts.
      if (!articleForm.test(l.article)) fail('OBT-DE-3-08', say`decision ${i}: ${l.act} "${l.article}" is not in the annex's form (e.g. "3a Abs. 2", "4 Nr. 1 Buchst. a")`);
    }
    // 3-09: a rate read from the list of UStG § 12 Abs. 2 cites its item (OBT-RCP-5.5-19). A category with no rate
    // tier takes no rate basis at all: 5.5-19 refuses it.
    const basis = d.basis as { rate?: unknown } | undefined;
    if (d.place_of_supply?.country === 'DE' && RATED_CATEGORIES.has(d.vat_category as string) && typeof basis === 'object' && basis !== null && basis.rate === 'national_list_item'
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && listItem.test(String(l.article)))) {
      fail('OBT-DE-3-09', say`decision ${i}: a rate from the list of UStG § 12 Abs. 2 cites its item in law (e.g. "Anlage 2 Nr. 1 Buchst. c", "12 Abs. 2 Nr. 11")`);
    }
    // 3-11: on a receipt that another State governs (OBT-RCP-4-02: an OSS supply, whose State of identification
    // governs), Germany's VAT cites the article of the Umsatzsteuergesetz that sets its rate (OBT-RCP-5.5-18): the
    // general rate's article, or an item of the list. Another German article does not replace it. The seller's own
    // State does not decide it: a seller of another State that owes Germany's VAT outside the OSS is on a receipt
    // Germany governs (Directive Art. 219a(1)), where the rest of this annex holds. A rate that another provision sets
    // (`basis.rate` `national_provision`, such as the average rates of § 24 Abs. 1 Satz 1 for a farm) cites that
    // provision (5.5-19), and the rule reads no list of such provisions: it skips that decision, as PT-3-14 does.
    const generalRate = annex.general_rate_article;
    if (d.place_of_supply?.country === 'DE' && governing !== undefined && governing !== 'DE' && !ZERO_VAT.has(d.vat_category as string)
      && !(typeof basis === 'object' && basis !== null && basis.rate === 'national_provision')
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && (l.article === generalRate || listItem.test(String(l.article))))) {
      fail('OBT-DE-3-11', say`decision ${i}: Germany's VAT on a receipt that ${governing} governs cites the German article that sets the rate (UStG § ${generalRate}, or the item of the list of § 12 Abs. 2)`);
    }
  }
}

/** The categories of a decision placed in Germany that leave a Fiskalvertretung standing (OBT-DE-2-05): the tax-free
 * supplies (exempt, intra-Community, export) and a supply outside the scope. A reverse charge (AE) and the 0 % rate
 * of § 12 Abs. 3 (Z) are taxable supplies. */
const DE_FISKALVERTRETUNG_CATEGORIES: ReadonlySet<string> = new Set(['E', 'K', 'G', 'O']);

/** OBT-DE-2-03: the most a KB («Rechnung über Kleinbeträge») may be in all, in euro cents (UStDV § 33 Satz 1). */
const DE_SMALL_AMOUNT_MAX_CENTS = 25000n;

/**
 * A distance sale that UStG § 3c places: a distance sale of goods within the EU (§ 3c Abs. 1; Directive Art. 33(a)) that
 * the threshold does not keep in the seller's State (§ 3c Abs. 4; Art. 59c, `below_union_threshold`), or of goods
 * imported from a third country (§ 3c Abs. 2 and 3; Art. 33(b) and (c)).
 */
function placedBySection3c(d: Decision): boolean {
  const rule = d.place_of_supply?.rule;
  return rule === 'goods_distance_sale_imported' || (rule === 'goods_distance_sale_intra_eu' && d.place_of_supply?.below_union_threshold !== true);
}

/** The German annex (obt-part7-de-annex.md): OBT-DE-*, when Germany governs the receipt. */
function deAnnexRules({ claims, decisions, inForm, fail }: DeInput): void {
  const doc = claims.document ?? {};
  const de = claims.de ?? {};
  const kinds = annex.document_kinds;
  // Clause 2: the top block.
  for (const k of Object.keys(de)) if (!annex.block_members.top.includes(k) && inForm(`/de/${pointerPart(k)}`)) fail('OBT-DE-2-01', say`de.${k} is not a member of the German block`);
  if (!inForm('/de/kind')) { /* 5.1-12: the schema refused it */ } else if (!has(kinds, de.kind)) fail('OBT-DE-2-02', say`de.kind ${de.kind} is not a German document kind (${Object.keys(kinds).join(', ')})`);
  else if (inForm('/document/type') && !kinds[de.kind as string].includes(doc.type as string)) fail('OBT-DE-2-02', say`de.kind ${de.kind} does not fit document.type ${doc.type}`);
  // 2-03: a simplified invoice is a KB or an FA (UStDV §§ 33, 34), or an invoice of any kind whose every decision is the
  // small-business exemption of § 19 Abs. 1 (UStDV § 34a; UStAE 14.7a Abs. 1 Satz 1; Directive Art. 220a(1)(c)). One
  // way only: a KB may also carry every item of a full invoice. A KB is at most €250 in all («deren Gesamtbetrag 250 Euro
  // nicht übersteigt», UStDV § 33 Satz 1), read when the document is in euro: a receipt does not hold the gross in euro of
  // a document in another currency. A simplified invoice is never for a supply of §§ 3c, 6a or 13b (UStDV § 33 Satz 3;
  // Directive Art. 220a(2)). 5.1-12: a member the schema refused is not read, so the rule waits for it.
  const allDecisionsRead = inForm('/decisions') && decisions.every((_, i) => inForm(`/decisions/${i}`));
  if (inForm('/document/simplified') && doc.simplified === true) {
    const smallBusiness = allDecisionsRead && decisions.length > 0 && decisions.every((d) => d.scheme === 'sme');
    if (inForm('/de/kind') && allDecisionsRead && !smallBusiness && !(typeof de.kind === 'string' && annex.simplified_kinds.includes(de.kind))) {
      fail('OBT-DE-2-03', 'document.simplified true goes with a KB or an FA, or with an invoice whose every decision is the small-business exemption (sme)');
    }
    for (const [i, d] of decisions.entries()) {
      if (!inForm(`/decisions/${i}`)) continue;
      const barred = d.vat_category === 'K' ? 'an intra-Community supply (K, § 6a)'
        : d.vat_category === 'AE' ? 'a supply whose customer is liable (AE, § 13b)'
          : placedBySection3c(d) ? 'a distance sale that § 3c places' : undefined;
      if (barred !== undefined) fail('OBT-DE-2-03', `decision ${i}: ${barred} is never on a simplified invoice (UStDV § 33 Satz 3; Directive Art. 220a(2))`);
    }
  }
  if (inForm('/de/kind') && de.kind === 'KB' && inForm('/document/currency') && inForm('/document/gross') && doc.currency === annex.national_currency
    && isMoney(doc.gross) && cents(doc.gross) > DE_SMALL_AMOUNT_MAX_CENTS) {
    fail('OBT-DE-2-03', say`a KB is an invoice whose gross is at most €250.00 (UStDV § 33 Satz 1), not €${doc.gross}`);
  }
  // 2-06: the self-billed document is the «Gutschrift» (UStG § 14 Abs. 2 Satz 5), whose mention is «Gutschrift» (§ 14
  // Abs. 4 Satz 1 Nr. 10), and a Gutschrift is self-billed: GS if and only if document.self_billed. A correction the
  // customer issues to its own Gutschrift is one too (UStAE 14.11 Abs. 2 Satz 1: only the issuer corrects an invoice),
  // and so is the customer's correction of the seller's e-invoice (Satz 7); a seller's own Stornierung or
  // Korrektur, though people call it «Gutschrift», is «keine Gutschrift» (UStAE 14.3 Abs. 2 Satz 5): a BE.
  if (inForm('/de/kind') && inForm('/document/self_billed')) {
    const gutschrift = de.kind === 'GS';
    if (gutschrift && doc.self_billed !== true) fail('OBT-DE-2-06', 'de.kind GS is a self-billed document (UStG § 14 Abs. 2 Satz 5), so document.self_billed is true');
    else if (!gutschrift && doc.self_billed === true) fail('OBT-DE-2-06', say`a self-billed document is a «Gutschrift» (UStG § 14 Abs. 4 Satz 1 Nr. 10), so de.kind is GS, not ${de.kind}`);
  }
  // 2-04: a German seller whose document does not state its VAT identification number has its tax number in
  // seller.tax_id, in ELSTER's 13-digit form (UStG § 14 Abs. 4 Satz 1 Nr. 2; Annex C). Another country's number: no rule.
  const taxId = inForm('/seller/tax_id') ? claims.seller?.tax_id : undefined;
  const steuernummer = annex.national?.steuernummer_pattern;
  if (typeof taxId === 'string' && taxId.slice(0, 2) === 'DE' && inForm('/seller/vat_id_on_document') && claims.seller?.vat_id_on_document === false
    && typeof steuernummer === 'string' && !new RegExp(steuernummer, 'u').test(taxId)) {
    fail('OBT-DE-2-04', say`the document does not state the seller's VAT identification number, so seller.tax_id is its tax number: DE and 13 digits, the fifth 0 (not ${taxId})`);
  }
  // 2-05: only a business that makes nothing but tax-free supplies in Germany, and deducts no input VAT, may have a
  // Fiskalvertreter (UStG § 22a Abs. 1); a taxable supply in Germany ends the Fiskalvertretung (UStAE 22a.1 Abs. 4
  // Satz 4). So a receipt that names one has no decision placed in Germany that is a taxable supply: each is exempt
  // (E), an intra-Community supply (K), an export (G) or outside the scope (O). A margin scheme is written E with its
  // VATEX code, yet it taxes the margin (§ 25 Abs. 3, § 25a Abs. 3): a taxable supply too, with `treatment` `taxable`
  // (Part 3 OBT-RCP-5.5-15). The travel agent's share for travel services bought in outside the Community is a margin
  // decision as well, and it is exempt (§ 25 Abs. 2; Directive Art. 309, `zero_rated_credit`): it does not count.
  if (claims.seller?.tax_representative !== undefined && inForm('/seller/tax_representative')) {
    for (const [i, d] of decisions.entries()) {
      if (!inForm(`/decisions/${i}`) || d.place_of_supply?.country !== 'DE') continue;
      const margin = (d.scheme === 'margin_scheme' || (typeof d.vatex === 'string' && has(annex.margin_scheme_mentions, d.vatex))) && d.treatment === 'taxable';
      if (DE_FISKALVERTRETUNG_CATEGORIES.has(d.vat_category as string) && !margin) continue;
      fail('OBT-DE-2-05', say`decision ${i}: ${margin ? 'a margin scheme' : `category ${d.vat_category}`} is a taxable supply in Germany, and only a business whose supplies in Germany are all tax-free may have a Fiskalvertreter (UStG § 22a Abs. 1), so the receipt names no seller.tax_representative`);
    }
  }
  // Clause 3: the block of a decision.
  const fold = (x: string): string => x.normalize('NFC').toLocaleLowerCase('de').replace(/\s+/g, ' ').trim();
  const marginWords = annex.margin_scheme_mentions;
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const dd = d.de ?? {};
    for (const k of Object.keys(dd)) if (!annex.block_members.decision.includes(k)) fail('OBT-DE-3-01', say`decision ${i}: de.${k} is not a member`);
    // 3-07: a mention holds the words the law fixes, capital letters aside: a customer who is liable (UStG § 14a Abs. 1
    // and 5), a margin scheme by its VATEX code (§ 14a Abs. 6). An exemption has no fixed words (§ 14 Abs. 4 Satz 1 Nr. 8).
    // The share of § 25 Abs. 2 (VATEX-EU-309) takes the travel agents' words of VATEX-EU-D: § 14a Abs. 6 Satz 1 asks them
    // «In den Fällen der Besteuerung von Reiseleistungen nach § 25», the whole of § 25 (Directive Art. 226(13); Art. 309
    // is inside the travel agents' scheme), and the twin's slot keys the words to the four codes of the margin schemes.
    if (typeof dd.mention === 'string') {
      const marginKey = d.vatex === 'VATEX-EU-309' ? 'VATEX-EU-D' : d.vatex;
      const fixed = [
        ...(d.vat_category === 'AE' ? [annex.customer_liable_mention] : []),
        ...(typeof marginKey === 'string' && has(marginWords, marginKey) ? [marginWords[marginKey]] : []),
      ];
      for (const words of fixed) if (!fold(dd.mention).includes(fold(words))) fail('OBT-DE-3-07', say`decision ${i}: the mention holds "${words}"`);
    }
  }
}

/**
 * Part 7-DE clause 4, Germany's withholding: the rules of a `de` block, or of a payer in Germany with no block
 * (OBT-RCP-5.6-05: the withholding follows the payer's State, whatever State governs the receipt).
 */
function deWithholdingRules({ claims, inForm, fail }: DeInput): void {
  // Clause 4: no withholding in version 0, so the block of `withholding` has no member.
  const w = claims.withholding;
  if (w) for (const k of Object.keys(w.de ?? {})) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/de/${pointerPart(k)}`)) fail('OBT-DE-4-01', say`withholding.de.${k} is not a member`);
}

/** Germany, as the receipt check runs it. */
export const DE: CountryRules = {
  annex,
  lawRefForm: DE_LAW_REF_FORM,
  whenItGoverns: deAnnexRules,
  onWithholding: deWithholdingRules,
  onEveryReceipt: deRulesOnEveryReceipt,
};
