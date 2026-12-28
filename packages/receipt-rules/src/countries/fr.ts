/**
 * FRANCE'S RULES OF THE RECEIPT CHECK (OBT Part 7, `spec/obt-part7-fr-annex.md`: OBT-FR-*).
 *
 * Every receipt rule of France that the check runs is here, with its annex data in `data/fr-annex-v0.json` and its
 * written form of a law reference in `lawEntryRefFr.ts`. A change of France's rules is made in these files, and
 * in no other source file of the check. `countries/index.ts` lists the country, and `receiptCheck.ts` runs its rules at the moments of `CountryRules`
 * (`countryRules.ts`).
 */
import annexJson from '../data/fr-annex-v0.json' with { type: 'json' };
import { pointerPart } from '../formGate.js';
import { FR_LAW_REF_FORM } from '../lawEntryRefFr.js';
import { ZERO_VAT, cents, has, isMoney, readTaxPoint, type Claims, type Decision as AnyDecision, type ReceiptAnnex } from '../receiptCommon.js';
import { say } from '../shownValue.js';
import type { CountryRules, RuleInput } from './countryRules.js';

const annex: ReceiptAnnex = annexJson;

/** The country block `fr`: in a decision, in `withholding` and at the top level. */
type Decision = AnyDecision & { fr?: Record<string, unknown> & { mention?: string } };
type FrInput = RuleInput<Claims & {
  withholding?: { fr?: Record<string, unknown> };
  fr?: Record<string, unknown>;
}, Decision>;

/** OBT-FR-2-03: the most a simplified invoice's net may be, in euro cents (CGI annexe II, art. 242 nonies A, II). */
const FR_SIMPLIFIED_NET_MAX_CENTS = 15000n;

/**
 * Annex FR, Annex C (`national.recodification`): the day France's VAT law moves from the CGI to the CIBS (ordonnance n°
 * 2025-1247, art. 9), the CIBS's act code and the article that gives the general rate's level (CIBS art. L. 213-151).
 */
type FrRecodification = { from: string; act: string; general_rate_article: string };
function frRecodificationOf(annex: ReceiptAnnex): FrRecodification | undefined {
  const r = annex.national?.recodification as Partial<FrRecodification> | undefined;
  return r && typeof r.from === 'string' && typeof r.act === 'string' && typeof r.general_rate_article === 'string' ? (r as FrRecodification) : undefined;
}

/**
 * The French annex's rules that hold on every receipt (OBT-RCP-4-04; obt-part7-fr-annex.md): a decision placed in France
 * that charges French VAT names its region, and any French region is mainland or Corsica (OBT-FR-3-02); a French act is
 * one of the annex's codes (3-03), its article in the annex's form (3-08); a rate read from the CGI's reduced-rate
 * articles cites its item (3-09); a receipt that another State governs (OBT-RCP-4-02) and that charges France's VAT
 * cites the article that sets the rate (3-11). A French entry's `ref` is 5.5-37's, read with France's form of a place
 * (3-10).
 */
function frRulesOnEveryReceipt({ claims, governing, decisions, inForm, fail }: FrInput): void {
  const articleForm = new RegExp(annex.national_article_pattern, 'u');
  const listItem = new RegExp(annex.list_item_pattern, 'u');
  // 3-09, 3-11: the tax point decides the code. The CGI's VAT articles are in force to 31 December 2026, the CIBS from
  // 1 January 2027 (Annex C, `national.recodification`). A receipt with no tax point may cite either; a tax point out of
  // its form is not read, so both rules wait (5.1-12).
  const taxPointRead = readTaxPoint(claims.document ?? {}, inForm);
  const taxPoint = taxPointRead.day;
  const recodification = frRecodificationOf(annex);
  const cgiInForce = recodification === undefined || taxPoint === undefined || taxPoint < recodification.from;
  const cibsInForce = recodification !== undefined && (taxPoint === undefined || taxPoint >= recodification.from);
  const inForceWords = recodification === undefined ? `under ${annex.list_item_act}`
    : taxPoint === undefined ? `under ${annex.list_item_act} to ${recodification.from}, under ${recodification.act} from that day`
      : cgiInForce ? `under ${annex.list_item_act} for a tax point before ${recodification.from}` : `under ${recodification.act} for a tax point from ${recodification.from}`;
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const placed = d.place_of_supply?.country === 'FR';
    const chargesVat = !ZERO_VAT.has(d.vat_category as string);
    // 3-02: Corsica has rates of its own (CGI art. 297); a decision with no VAT has no rate, so its region is optional.
    const region = d.place_of_supply?.region;
    if (placed && region !== undefined && !annex.regions.includes(region)) fail('OBT-FR-3-02', say`decision ${i}: a French region is ${annex.regions.join(' or ')}, not ${region}`);
    else if (placed && region === undefined && chargesVat) fail('OBT-FR-3-02', say`decision ${i}: a French place that charges French VAT names its region (${annex.regions.join(' or ')})`);
    const law = Array.isArray(d.law) ? d.law : [];
    for (const l of law) {
      if (typeof l.act === 'string' && l.act.startsWith('FR-') && !has(annex.national_acts, l.act)) fail('OBT-FR-3-03', say`decision ${i}: ${l.act} is not a French act code`);
      if (!has(annex.national_acts, l.act)) continue;
      // 3-08: a French article in one written form only, the form in which French law cites its articles.
      if (!articleForm.test(l.article)) fail('OBT-FR-3-08', say`decision ${i}: ${l.act} "${l.article}" is not in the annex's form (e.g. "297, I, 1, 5°")`);
    }
    // 3-09: a rate read from a list of reduced rates cites its item (OBT-RCP-5.5-19): to 31 December 2026 a place of
    // the CGI's reduced-rate articles; from 1 January 2027 a place of the CIBS, until the rows of its tables are read.
    const basis = d.basis as { rate?: unknown } | undefined;
    const listItemRate = typeof basis === 'object' && basis !== null && basis.rate === 'national_list_item';
    const citesCgiItem = cgiInForce && law.some((l) => l.act === annex.list_item_act && listItem.test(String(l.article)));
    const citesCibsItem = cibsInForce && law.some((l) => l.act === recodification?.act);
    if (placed && listItemRate && !taxPointRead.waits && !citesCgiItem && !citesCibsItem) {
      fail('OBT-FR-3-09', say`decision ${i}: a reduced rate from a list cites its item in law, ${inForceWords} (e.g. ${cgiInForce ? '"279, b quater"' : '"L. 213-219"'})`);
    }
    // 3-11: on a receipt that another State governs (OBT-RCP-4-02: an OSS supply, whose State of identification
    // governs), France's VAT cites the article that sets its rate (OBT-RCP-5.5-18): the general rate's article (CGI art.
    // 278 to 31 December 2026, CIBS art. L. 213-151 from 1 January 2027), or the item of a reduced rate (3-09). Another
    // French article does not replace it. The seller's own State does not decide it: a seller of another State that owes
    // France's VAT outside the OSS is on a receipt France governs (Directive Art. 219a(1)), where the rest of this annex
    // holds. A rate another provision sets (`national_provision`) is not read: 5.5-19 makes the decision cite that
    // provision, and the checker reads no list of them (from 1 January 2027 Corsica's particular rates, CIBS art.
    // L. 213-150, 2°, whose levels are in the CIBS's rows, not in the table of L. 213-151).
    const provisionRate = typeof basis === 'object' && basis !== null && basis.rate === 'national_provision';
    const generalRate = annex.general_rate_article;
    const citesCgiRate = cgiInForce && law.some((l) => l.act === annex.list_item_act && (l.article === generalRate || listItem.test(String(l.article))));
    const citesCibsRate = cibsInForce && (law.some((l) => l.act === recodification?.act && l.article === recodification?.general_rate_article) || (listItemRate && citesCibsItem));
    if (placed && governing !== undefined && governing !== 'FR' && chargesVat && !provisionRate && !taxPointRead.waits && !citesCgiRate && !citesCibsRate) {
      const article = cgiInForce && !cibsInForce ? `CGI art. ${generalRate}` : cibsInForce && !cgiInForce ? `CIBS art. ${recodification?.general_rate_article}` : `CGI art. ${generalRate} or CIBS art. ${recodification?.general_rate_article}`;
      fail('OBT-FR-3-11', say`decision ${i}: France's VAT on a receipt that ${governing} governs cites the French article that sets the rate, ${inForceWords} (${article}, or the item of a reduced rate)`);
    }
  }
}

/**
 * OBT-FR-3-07: the share of a travel agent's service performed outside the Union, which the travel agents' scheme
 * exempts (CGI art. 262 bis; Part 3 OBT-RCP-5.5-15), carries the words of the scheme, VATEX-EU-D's: «Lorsque l'assujetti
 * applique le régime particulier des agences de voyage, la mention " Régime particulier-Agences de voyages "» (CGI
 * annexe II, art. 242 nonies A, I, 15°).
 */
const FR_TRAVEL_OUTSIDE_VATEX = 'VATEX-EU-309';
const FR_TRAVEL_AGENTS_VATEX = 'VATEX-EU-D';

/** The French annex (obt-part7-fr-annex.md): OBT-FR-*, when France governs the receipt. */
function frAnnexRules({ claims, decisions, inForm, fail }: FrInput): void {
  const doc = claims.document ?? {};
  const fr = claims.fr ?? {};
  // Clause 2: the top block holds no member in version 0.
  for (const k of Object.keys(fr)) if (!annex.block_members.top.includes(k) && inForm(`/fr/${pointerPart(k)}`)) fail('OBT-FR-2-01', say`fr.${k} is not a member of the French block`);
  // 2-02: the UNTDID 1001 codes a French e-invoice may take that version 0 holds (the DGFiP's rule G1.01): 380, 381, 386.
  const typeKnown = inForm('/document/type') && has(annex.document_kinds, doc.type);
  if (inForm('/document/type') && !typeKnown) fail('OBT-FR-2-02', say`document.type ${doc.type} is not ${Object.keys(annex.document_kinds).join(', ')}`);
  // 2-03: a simplified invoice is a 380, 381 or 386 at most €150 net, of the franchise en base, or a credit note that
  // names the invoice it changes (CGI art. 289, I, 5); never with an intra-Community supply exempt under CGI art. 262
  // ter, I (CGI annexe II, art. 242 nonies A, II, b).
  if (inForm('/document/simplified') && doc.simplified === true) {
    if (typeKnown && !annex.simplified_kinds.includes(doc.type as string)) fail('OBT-FR-2-03', say`a simplified invoice is of the kind ${annex.simplified_kinds.join(' or ')}, not ${doc.type}`);
    // A document in another currency: its net in euro is not on the receipt, so only the franchise, or a credit note that
    // names its invoice, makes it simplified. 5.1-12: a member the schema refused is not read, so the rule waits for it.
    const read = ['/decisions', '/document/currency', '/document/net', '/document/type', '/document/preceding'];
    if (read.every((at) => inForm(at)) && decisions.every((_, i) => inForm(`/decisions/${i}`))) {
      const franchise = decisions.length > 0 && decisions.every((d) => d.scheme === 'sme');
      const small = doc.currency === annex.national_currency && isMoney(doc.net) && cents(doc.net) <= FR_SIMPLIFIED_NET_MAX_CENTS;
      const amends = doc.type === '381' && Array.isArray(doc.preceding) && doc.preceding.length > 0;
      if (!franchise && !small && !amends) fail('OBT-FR-2-03', 'a simplified invoice is at most €150 net in euro, every decision is the franchise en base (sme), or it is a credit note (381) that names the invoice it changes');
    }
    for (const [i, d] of decisions.entries()) {
      if (inForm(`/decisions/${i}`) && d.vatex === 'VATEX-EU-IC') fail('OBT-FR-2-03', say`decision ${i}: an intra-Community supply (VATEX-EU-IC) is never on a simplified invoice (CGI annexe II, art. 242 nonies A, II, b)`);
    }
  }
  // 2-04: each report goes to the DGFiP.
  for (const [i, r] of (Array.isArray(claims.report) ? claims.report : []).entries()) {
    if (inForm(`/report/${i}`) && r.to !== annex.report_authority) fail('OBT-FR-2-04', say`report ${i}: to must be ${annex.report_authority}`);
  }
  // Clause 3: the block of a decision.
  const fold = (x: string): string => x.normalize('NFC').replace(/\u2019/g, "'").toLocaleLowerCase('fr').replace(/\s+/g, ' ').trim();
  const marginWords = annex.margin_scheme_mentions;
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const df = d.fr ?? {};
    for (const k of Object.keys(df)) if (!annex.block_members.decision.includes(k)) fail('OBT-FR-3-01', say`decision ${i}: fr.${k} is not a member`);
    // 3-05: a credit note net of tax (VATEX-FR-CNWVAT) is a credit note (the DGFiP's rule G6.21).
    if (d.vatex === 'VATEX-FR-CNWVAT' && inForm('/document/type') && doc.type !== '381') fail('OBT-FR-3-05', say`decision ${i}: VATEX-FR-CNWVAT is on a credit note (381), not ${doc.type}`);
    // 3-07: a mention holds the words the law fixes, capital letters aside: a customer who is liable (CGI annexe II,
    // art. 242 nonies A, I, 13°), a margin scheme by its VATEX code (15° and 16°). VATEX-EU-309, the share of a travel
    // agent's service that the scheme exempts (CGI art. 262 bis), takes the words of VATEX-EU-D: 15° asks for them
    // whenever the travel agents' scheme applies. An exemption has no fixed words (12°), and the franchise en base has
    // three ways (BOI-TVA-DECLA-40-10-20, § 50), so none is fixed.
    if (typeof df.mention === 'string') {
      const marginKey = d.vatex === FR_TRAVEL_OUTSIDE_VATEX ? FR_TRAVEL_AGENTS_VATEX : d.vatex;
      const fixed = [
        ...(d.vat_category === 'AE' ? [annex.customer_liable_mention] : []),
        ...(typeof marginKey === 'string' && has(marginWords, marginKey) ? [marginWords[marginKey]] : []),
      ];
      for (const words of fixed) if (!fold(df.mention).includes(fold(words))) fail('OBT-FR-3-07', say`decision ${i}: the mention holds "${words}"`);
    }
  }
}

/**
 * Part 7-FR clause 4, France's withholding: the rules of a `fr` block, or of a payer in France with no block
 * (OBT-RCP-5.6-05: the withholding follows the payer's State, whatever State governs the receipt).
 */
function frWithholdingRules({ claims, inForm, fail }: FrInput): void {
  // Clause 4: no withholding in version 0, so the block of `withholding` has no member.
  const wf = claims.withholding?.fr ?? {};
  for (const k of Object.keys(wf)) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/fr/${pointerPart(k)}`)) fail('OBT-FR-4-01', say`withholding.fr.${k} is not a member`);
}

/** France, as the receipt check runs it. */
export const FR: CountryRules = {
  annex,
  lawRefForm: FR_LAW_REF_FORM,
  whenItGoverns: frAnnexRules,
  onWithholding: frWithholdingRules,
  onEveryReceipt: frRulesOnEveryReceipt,
};
