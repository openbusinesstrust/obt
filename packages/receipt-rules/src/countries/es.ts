/**
 * SPAIN'S RULES OF THE RECEIPT CHECK (OBT Part 7, `spec/obt-part7-es-annex.md`: OBT-ES-*).
 *
 * Every receipt rule of Spain that the check runs is here, with its annex data in `data/es-annex-v0.json` and its
 * written form of a law reference in `lawEntryRefEs.ts`. A change of Spain's rules is made in these files, and
 * in no other source file of the check. `countries/index.ts` lists the country, and `receiptCheck.ts` runs its rules at the moments of `CountryRules`
 * (`countryRules.ts`).
 */
import annexJson from '../data/es-annex-v0.json' with { type: 'json' };
import { pointerPart, type InForm } from '../formGate.js';
import { ES_DISPOSICION, ES_LAW_REF_FORM } from '../lawEntryRefEs.js';
import { BUYER_ACKNOWLEDGEMENT_PENDING, EU_DIGITAL_REPORTING, ZERO_VAT, has, type Claims, type Decision as AnyDecision, type ReceiptAnnex } from '../receiptCommon.js';
import { say } from '../shownValue.js';
import type { CountryRules, RuleInput } from './countryRules.js';

const annex: ReceiptAnnex = annexJson;

/** The country block `es`: in a decision, in `withholding` and at the top level. */
type Decision = AnyDecision & { es?: Record<string, unknown> & { aeat_code?: string; mention?: string } };
type EsInput = RuleInput<Claims & {
  withholding?: { es?: Record<string, unknown> & { basis?: string; waiver?: string } };
  es?: Record<string, unknown> & { kind?: string; rectification?: string };
}, Decision>;

/** OBT-ES-3-08: the act whose disposiciones adicionales the annex's form covers (the Ley del IVA). */
const ES_DISPOSICION_ACT = 'ES-LIVA';
/** OBT-ES-3-06, Annex B: the AEAT code that, with category E, is a margin scheme. */
const ES_MARGIN_SCHEME_CODE = 'S1';
/**
 * OBT-ES-3-06, Annex B: the VATEX codes of S1 with E, the margin the scheme taxes (Part 3 OBT-RCP-5.5-15 pairs them with
 * `taxable`). VATEX-EU-309 is not one: the share of a travel agent's service that LIVA art. 143 exempts is E6.
 */
const ES_MARGIN_SCHEME_VATEX: ReadonlySet<string> = new Set(['VATEX-EU-D', 'VATEX-EU-F', 'VATEX-EU-I', 'VATEX-EU-J']);
/**
 * OBT-ES-3-06, Annex B: the AEAT code and the VATEX code of the share of a travel agent's service that LIVA art. 143
 * exempts (Part 3 OBT-RCP-5.5-15; Directive Arts. 309, 153). OBT-ES-3-07: it carries the words of the travel agents'
 * scheme, VATEX-EU-D's (invoicing regulation art. 6.1 n)).
 */
const ES_TRAVEL_OUTSIDE_CODE = 'E6';
const ES_TRAVEL_OUTSIDE_VATEX = 'VATEX-EU-309';
const ES_TRAVEL_AGENTS_VATEX = 'VATEX-EU-D';

/**
 * OBT-ES-1-02: the year Spain's keeping period counts from, the later of the document's year and its tax point's year
 * (OBT-ES-1-06). The tax point is `chargeable_date`, else the supply date (or the end of its period). Under the cash
 * accounting scheme with no `chargeable_date`, the payment is not known when the receipt is sealed, so the latest tax
 * point counts: 31 December of the year after the supply (LIVA art. 163 terdecies.Uno).
 */
function esKeepingYear(doc: NonNullable<Claims['document']>, inForm: InForm): number | undefined {
  // The first of the three that is there decides, as for 5.5-38; one that is there out of its form, or a cash
  // accounting flag out of its form, leaves the year unknown, and the rule is silent then (OBT-RCP-5.1-12).
  if (!inForm('/document/cash_accounting')) return undefined;
  const issue = Number(String(doc.issue_date).slice(0, 4));
  for (const [day, at] of [[doc.chargeable_date, '/document/chargeable_date'], [doc.supply_date, '/document/supply_date'], [doc.supply_period?.end, '/document/supply_period/end']] as const) {
    if (!inForm(at)) return undefined;
    if (typeof day !== 'string') continue;
    const point = Number(day.slice(0, 4)) + (at !== '/document/chargeable_date' && doc.cash_accounting === true ? 1 : 0);
    return Math.max(issue, point);
  }
  return issue;
}

/**
 * The Spanish annex's rules that hold on every receipt (OBT-RCP-4-04; obt-part7-es-annex.md): a decision placed in Spain
 * names no region (OBT-ES-3-02); a Spanish act is one of the annex's codes (3-03), its article in the annex's form (3-08);
 * a rate read from the lists of LIVA art. 91 cites its item (3-09); a seller of another State that charges Spain's VAT
 * cites the article that sets the rate (3-11). A Spanish entry's `ref` is 5.5-37's, read with Spain's form of a place
 * (3-10).
 */
function esRulesOnEveryReceipt({ governing, decisions, inForm, fail }: EsInput): void {
  const articleForm = new RegExp(annex.national_article_pattern, 'u');
  const listItem = new RegExp(annex.list_item_pattern, 'u');
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const region = d.place_of_supply?.region;
    if (d.place_of_supply?.country === 'ES' && region !== undefined && !annex.regions.includes(region)) fail('OBT-ES-3-02', say`decision ${i}: Spain has no region with rates of its own, so a Spanish place names none (not ${region})`);
    for (const l of d.law ?? []) {
      if (typeof l.act === 'string' && l.act.startsWith('ES-') && !has(annex.national_acts, l.act)) fail('OBT-ES-3-03', say`decision ${i}: ${l.act} is not a Spanish act code`);
      if (!has(annex.national_acts, l.act)) continue;
      // 3-08: a Spanish article in one written form only, the form in which the acts cite their own articles.
      if (!articleForm.test(l.article)) fail('OBT-ES-3-08', say`decision ${i}: ${l.act} "${l.article}" is not in the annex's form (e.g. "84.Uno.2.º a)")`);
      // The pattern is one for every act; only the Ley del IVA's disposiciones adicionales have their form in it.
      else if (ES_DISPOSICION.test(l.article) && l.act !== ES_DISPOSICION_ACT) fail('OBT-ES-3-08', say`decision ${i}: a disposición adicional is cited under ${ES_DISPOSICION_ACT}, not ${l.act}`);
    }
    // 3-09: a rate read from the lists of LIVA art. 91 cites its item (OBT-RCP-5.5-19).
    const basis = d.basis as { rate?: unknown } | undefined;
    if (d.place_of_supply?.country === 'ES' && typeof basis === 'object' && basis !== null && basis.rate === 'national_list_item'
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && listItem.test(String(l.article)))) {
      fail('OBT-ES-3-09', say`decision ${i}: a rate from the lists of LIVA art. 91 cites its item in law (e.g. "91.Uno.2.1.º")`);
    }
    // 3-11: on a receipt another State governs (4-02), Spain's VAT cites the Ley del IVA's article that sets its rate
    // (OBT-RCP-5.5-18): the general rate's article, or an item of art. 91. Another Spanish article does not replace it. A
    // rate that another provision sets (`basis.rate` `national_provision`, such as the temporary rates of a Real
    // Decreto-ley) cites that provision (5.5-19); the check reads no list of those provisions.
    const generalRate = annex.general_rate_article;
    if (d.place_of_supply?.country === 'ES' && typeof governing === 'string' && governing !== 'ES' && !ZERO_VAT.has(d.vat_category as string)
      && !(typeof basis === 'object' && basis !== null && basis.rate === 'national_provision')
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && (l.article === generalRate || listItem.test(String(l.article))))) {
      fail('OBT-ES-3-11', say`decision ${i}: Spain's VAT on a receipt that ${governing} governs cites the Spanish article that sets the rate (LIVA art. ${generalRate}, or the item of art. 91)`);
    }
    // 3-13: Spain makes no reduction of its VAT wait for the buyer's knowledge of a correction or the refund of its tax
    // (LIVA art. 89.Cinco b); consulta vinculante V2963-14), so a decision placed in Spain does not wait for it
    // (OBT-RCP-5.5-28).
    if (d.place_of_supply?.country === 'ES' && Array.isArray(d.conditions) && d.conditions.includes(BUYER_ACKNOWLEDGEMENT_PENDING)) {
      fail('OBT-ES-3-13', say`decision ${i}: Spain asks no proof that the buyer knew of a correction or was paid back its tax, so a Spanish decision does not carry ${BUYER_ACKNOWLEDGEMENT_PENDING}`);
    }
  }
}

/** The Spanish annex (obt-part7-es-annex.md): OBT-ES-*, when Spain governs the receipt. */
function esAnnexRules({ claims, decisions, inForm, fail }: EsInput): void {
  const doc = claims.document ?? {};
  const es = claims.es ?? {};
  const kinds = annex.document_kinds;
  // Clause 2: the top block.
  for (const k of Object.keys(es)) if (!annex.block_members.top.includes(k) && inForm(`/es/${pointerPart(k)}`)) fail('OBT-ES-2-01', say`es.${k} is not a member of the Spanish block`);
  const kindKnown = inForm('/es/kind') && has(kinds, es.kind);
  if (!inForm('/es/kind')) { /* 5.1-12: the schema refused it */ } else if (!kindKnown) fail('OBT-ES-2-02', say`es.kind ${es.kind} is not an AEAT invoice type (F1, F2, F3, R1 to R5)`);
  else if (inForm('/document/type') && !kinds[es.kind as string].includes(doc.type as string)) fail('OBT-ES-2-02', say`es.kind ${es.kind} does not fit document.type ${doc.type}`);
  // 2-03: one way only. A simplified invoice is an F2 or an R5; an F2 may also be a full invoice that names no buyer.
  if (inForm('/es/kind') && inForm('/document/simplified') && doc.simplified === true && !(typeof es.kind === 'string' && annex.simplified_kinds.includes(es.kind))) fail('OBT-ES-2-03', 'document.simplified true goes with an F2 or an R5');
  // 2-04: a rectificativa (a kind of the credit and debit note codes) names its kind of rectification, and only it does.
  if (kindKnown) {
    const rectifying = kinds[es.kind as string].some((c) => c === '381' || c === '383');
    if (rectifying && es.rectification === undefined) fail('OBT-ES-2-04', say`es.kind ${es.kind} is a rectificativa, so es.rectification is I (por diferencias)`);
    if (!rectifying && es.rectification !== undefined && inForm('/es/rectification')) fail('OBT-ES-2-04', say`es.rectification is only for a rectificativa (R1 to R5), not ${es.kind}`);
  }
  const rectification = annex.patterns.rectification;
  if (es.rectification !== undefined && inForm('/es/rectification') && (rectification === undefined || !new RegExp(rectification).test(String(es.rectification)))) {
    fail('OBT-ES-2-04', say`es.rectification is I (por diferencias), not ${es.rectification}: a rectificativa por sustitución gets no receipt in version 0`);
  }
  // 2-05: each report goes to an authority of its regime (Annex C, national.regime_authorities); a report of the EU's
  // digital reporting to one of them all.
  const map = annex.national?.regime_authorities;
  const byRegime = (typeof map === 'object' && map !== null ? map : {}) as Record<string, string[]>;
  const every = [...new Set(Object.values(byRegime).flat())];
  for (const [i, r] of (Array.isArray(claims.report) ? claims.report : []).entries()) {
    if (!inForm(`/report/${i}`)) continue;
    // A regime that is neither Spain's nor the EU's has no authority here: 5.8-06 refuses it.
    const allowed = has(byRegime, r.regime) ? byRegime[r.regime as string] : r.regime === EU_DIGITAL_REPORTING ? every : undefined;
    if (allowed !== undefined && !allowed.includes(r.to as string)) fail('OBT-ES-2-05', say`report ${i}: ${r.regime} goes to ${allowed.join(' or ')}, not ${r.to}`);
  }
  // Clause 3: the block of a decision.
  const fold = (x: string): string => x.normalize('NFC').toLocaleLowerCase('es').replace(/\s+/g, ' ').trim();
  const marginWords = annex.margin_scheme_mentions;
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const de = d.es ?? {};
    for (const k of Object.keys(de)) if (!annex.block_members.decision.includes(k)) fail('OBT-ES-3-01', say`decision ${i}: es.${k} is not a member`);
    const zero = ZERO_VAT.has(d.vat_category as string);
    if (zero && !de.aeat_code) fail('OBT-ES-3-04', say`decision ${i}: a decision with no VAT needs es.aeat_code`);
    if (!zero && de.aeat_code) fail('OBT-ES-3-04', say`decision ${i}: a decision with VAT carries no AEAT code`);
    if (de.aeat_code) {
      const code = de.aeat_code;
      const c = has(annex.exemption_codes, code) ? annex.exemption_codes[code] : undefined;
      if (!c) fail('OBT-ES-3-05', say`decision ${i}: ${code} is not in the AEAT's lists L9 and L10`);
      else {
        const category = d.vat_category as string;
        if (!has(c.categories, category)) fail('OBT-ES-3-06', say`decision ${i}: ${code} goes with ${Object.keys(c.categories).join('/')}, not ${d.vat_category}`);
        else if (c.categories[category] && d.vatex !== undefined && d.vatex !== c.categories[category]) fail('OBT-ES-3-06', say`decision ${i}: ${code} with ${category} goes with ${c.categories[category]}, not ${d.vatex}`);
        // S1 with E is a margin scheme (Annex B): the twin holds one VATEX code per category, so it says E: null, and
        // this rule holds the rest. Part 3's 5.5-15 pairs scheme margin_scheme with VATEX-EU-D, F, I, J or 309, and each of
        // these codes with scheme margin_scheme: a margin code with no scheme stops at the schema, another E code here.
        // S1 is a supply «Sujeta y No exenta», so of the five it takes the four the scheme taxes: VATEX-EU-309, the share
        // of a travel agent's service that LIVA art. 143 exempts, is E6.
        else if (code === ES_MARGIN_SCHEME_CODE && category === 'E' && d.scheme !== 'margin_scheme') fail('OBT-ES-3-06', say`decision ${i}: ${code} with E is a margin scheme, so it carries scheme margin_scheme`);
        else if (code === ES_MARGIN_SCHEME_CODE && category === 'E' && !ES_MARGIN_SCHEME_VATEX.has(d.vatex as string)) fail('OBT-ES-3-06', say`decision ${i}: ${code} with E is the margin the scheme taxes, so its vatex is VATEX-EU-D, F, I or J, not ${d.vatex} (the share LIVA art. 143 exempts is E6)`);
        // Each margin VATEX code goes with the one AEAT code that Annex B names for it: the margin the scheme taxes with
        // S1, the share LIVA art. 143 exempts with E6. The schema gives a margin code category E and the scheme.
        else if (ES_MARGIN_SCHEME_VATEX.has(d.vatex as string) && code !== ES_MARGIN_SCHEME_CODE) fail('OBT-ES-3-06', say`decision ${i}: ${d.vatex} is the margin the scheme taxes, so its code is S1, not ${code}`);
        else if (d.vatex === ES_TRAVEL_OUTSIDE_VATEX && code !== ES_TRAVEL_OUTSIDE_CODE) fail('OBT-ES-3-06', say`decision ${i}: ${d.vatex} is the share of a travel agent's service that LIVA art. 143 exempts, so its code is E6, not ${code}`);
      }
    }
    // 3-07: a mention holds the words the law fixes, capital letters aside: a customer who is liable (invoicing
    // regulation art. 6.1 m)), a margin scheme by its VATEX code (6.1 n) and o)). An exemption has no fixed words (6.1 j)).
    // The share LIVA art. 143 exempts is of the travel agents' scheme, so it has their words (6.1 n)).
    if (typeof de.mention === 'string') {
      const marginKey = d.vatex === ES_TRAVEL_OUTSIDE_VATEX ? ES_TRAVEL_AGENTS_VATEX : d.vatex;
      const fixed = [
        ...(d.vat_category === 'AE' ? [annex.customer_liable_mention] : []),
        ...(typeof marginKey === 'string' && has(marginWords, marginKey) ? [marginWords[marginKey]] : []),
      ];
      for (const words of fixed) if (!fold(de.mention).includes(fold(words))) fail('OBT-ES-3-07', say`decision ${i}: the mention holds "${words}"`);
    }
  }
}

/**
 * The Spanish annex's clause 4, the block of `withholding`: it rules a withholding whose payer is in Spain, whatever
 * State governs the receipt (OBT-RCP-4-04, 5.6-05).
 */
function esWithholdingRules({ claims, inForm, fail }: EsInput): void {
  // Clause 4: the block of `withholding` (an individual seller's IRPF, RIRPF arts. 95, 100 and 101; a seller that pays
  // the corporate income tax, RIS art. 66; with `ES-HTN`, the law of Navarra, OBT-ES-4-08).
  const w = claims.withholding;
  if (w) {
    const we = w.es ?? {};
    for (const k of Object.keys(we)) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/es/${pointerPart(k)}`)) fail('OBT-ES-4-01', say`withholding.es.${k} is not a member`);
    // 4-06: a seller whose Spanish NIF starts with a letter of a company that pays the corporate income tax (A, B:
    // Orden EHA/451/2008 art. 3; LIS art. 7.1 a)) names no head of the RIRPF and no exception of the IRPF (Annex C).
    // No number, another country's, another letter: no rule.
    const taxId = inForm('/seller/tax_id') ? claims.seller?.tax_id : undefined;
    const letters = annex.national?.corporate_tax_nif_letters;
    const companyLetter = typeof taxId === 'string' && taxId.slice(0, 2) === 'ES' && Array.isArray(letters) && letters.includes(taxId.charAt(2))
      ? taxId.charAt(2) : undefined;
    if (!inForm('/withholding/applies')) { /* 5.1-12: whether it applies is not known */ } else if (w.applies === true) {
      if (!inForm('/withholding/es/basis')) { /* 5.1-12 */ } else if (!has(annex.withholding_bases, we.basis)) fail('OBT-ES-4-02', 'a withholding that applies names its basis (RIRPF arts. 95, 100 and 101; RIS art. 66; with ES-HTN, the law of Navarra)');
      else if (inForm('/withholding/rate') && annex.withholding_bases[we.basis as string] !== w.rate) fail('OBT-ES-4-02', say`${we.basis} is ${annex.withholding_bases[we.basis as string]} %, not ${w.rate} %`);
      if (we.waiver && inForm('/withholding/es/waiver')) fail('OBT-ES-4-04', 'a withholding that applies has no exception');
      const rirpf = annex.national?.rirpf_withholding_bases;
      if (companyLetter && inForm('/withholding/es/basis') && Array.isArray(rirpf) && rirpf.includes(we.basis)) {
        fail('OBT-ES-4-06', say`a seller whose NIF starts with ${companyLetter} pays the corporate income tax, so ${we.basis}, a head of the IRPF, is not its basis (Orden EHA/451/2008 art. 3; LIS art. 7.1 a))`);
      }
    } else if (we.waiver !== undefined && inForm('/withholding/es/waiver')) {
      const irpf = annex.national?.irpf_withholding_waivers;
      if (!has(annex.withholding_waivers, we.waiver)) fail('OBT-ES-4-04', say`${we.waiver} is not an exception of the annex (RIRPF art. 75.3, art. 95.6.3.º; LIRPF art. 99.2; RIS art. 61)`);
      else if (companyLetter && Array.isArray(irpf) && irpf.includes(we.waiver)) {
        fail('OBT-ES-4-06', say`a seller whose NIF starts with ${companyLetter} pays the corporate income tax, so ${we.waiver} of the IRPF is not its exception (Orden EHA/451/2008 art. 3; LIS art. 7.1 a); RIS art. 61)`);
      }
    }
    if (inForm('/withholding/applies') && w.applies === false && we.basis && inForm('/withholding/es/basis')) fail('OBT-ES-4-02', 'no withholding, no basis');
    // 4-07: the payers Spanish law makes withhold (RIRPF art. 76.1 a) to c); RIS art. 62.1) have their seat or an
    // establishment in Spain. A payer with neither withholds only in a case `payer_case` names, from the annex's
    // `national.withholding_payer_cases`, each with the taxes it reaches: RIRPF art. 76.1 d) (the IRPF only: RIS art.
    // 62.1 has no such case), and an insurer of another EEA State under the freedom to provide services (RIRPF art.
    // 76.2 e); RIS art. 62.8; LIS art. 128.1). The foral regulations of the IRPF list both cases, and Navarra's corporate
    // income tax the insurer's, so a case holds with any `administration` (4-08) for the IRPF, and with ES-AEAT or
    // ES-HTN for the corporate income tax. With a Diputación Foral the check takes the State's insurer case for that
    // tax, as it takes the RIS heads (4-05: the Basque rules of that tax are not read). The check takes the case as
    // stated; it does not judge its facts.
    const payerCountry = claims.buyer?.establishment_country ?? claims.buyer?.country;
    const payerInSpain = claims.buyer?.country === 'ES' || claims.buyer?.establishment_country === 'ES';
    const payerKnown = inForm('/buyer/country') && inForm('/buyer/establishment_country');
    const payerCases = (annex.national?.withholding_payer_cases ?? {}) as Record<string, string[]>;
    const payerCase = inForm('/withholding/es/payer_case') ? we.payer_case : undefined;
    if (payerCase !== undefined) {
      const rirpf = annex.national?.rirpf_withholding_bases;
      if (!has(payerCases, payerCase)) fail('OBT-ES-4-07', say`${payerCase} is not a payer case of the annex (RIRPF art. 76.1 d) and 76.2 e); RIS art. 62.8; LIS art. 128.1)`);
      else if (!inForm('/withholding/applies')) { /* 5.1-12 */ } else if (w.applies !== true) fail('OBT-ES-4-07', 'no withholding, no payer case');
      else if (payerKnown && payerInSpain) fail('OBT-ES-4-07', say`a payer in Spain withholds under RIRPF art. 76.1 a) to c) or RIS art. 62.1, so it states no payer case (not ${payerCase})`);
      else if (inForm('/withholding/es/basis') && has(annex.withholding_bases, we.basis) && Array.isArray(rirpf)) {
        const tax = rirpf.includes(we.basis) ? 'irpf' : 'corporate_income_tax';
        if (!payerCases[payerCase as string].includes(tax)) fail('OBT-ES-4-07', say`${payerCase} is a case of the IRPF only (RIS art. 62.1 has none), and ${we.basis} is a head of the corporate income tax`);
      }
    }
    if (inForm('/withholding/applies') && w.applies === true && inForm('/withholding/es/basis') && we.basis !== undefined
      && payerKnown && !payerInSpain && payerCase === undefined) {
      fail('OBT-ES-4-07', say`a Spanish withholding needs a payer in Spain, not in ${payerCountry}, or the case of the law that makes a payer abroad withhold (payer_case)`);
    }
    // 4-08: `administration` names the administration whose law governs the withholding: the State, a Diputación Foral
    // or the Comunidad Foral de Navarra, as the buyer's facts or the place of leased goods decide (Concierto Económico
    // arts. 8.Uno, 9.Uno and 11.Uno; Convenio Económico arts. 11 to 13). A withholding that a buyer splits between the
    // State and Navarra is made under one law, that of the buyer's corporate income tax (Convenio Económico art. 12.1),
    // and names that law's administration. The annex's `national.withholding_administrations` gives each one the heads
    // and exceptions only its law has (`own`) and those of the State's that its law lacks (`lacks`). A head or an
    // exception that is one administration's own comes only with that administration; an administration takes none
    // that its law lacks. The check takes the administration as stated; it does not judge the facts that decide it.
    const administrations = (annex.national?.withholding_administrations ?? {}) as Record<string, { own: string[]; lacks: string[] }>;
    const administration = inForm('/withholding/es/administration') ? we.administration : undefined;
    const named = [
      ...(inForm('/withholding/es/basis') && typeof we.basis === 'string' ? [we.basis] : []),
      ...(inForm('/withholding/es/waiver') && typeof we.waiver === 'string' ? [we.waiver] : []),
    ];
    if (administration !== undefined) {
      if (!has(administrations, administration)) fail('OBT-ES-4-08', say`${administration} is not an administration of the annex (${Object.keys(administrations).join(', ')})`);
      else {
        if (inForm('/withholding/applies') && w.applies === false && inForm('/withholding/es/waiver') && we.waiver === undefined) fail('OBT-ES-4-08', 'no withholding and no exception, no administration');
        for (const code of named) if (administrations[administration as string].lacks.includes(code)) fail('OBT-ES-4-08', say`the law of ${administration} has no ${code}`);
      }
    }
    for (const code of named) {
      for (const [own, a] of Object.entries(administrations)) {
        if (a.own.includes(code) && administration !== own) fail('OBT-ES-4-08', say`${code} is in the law of ${own} only, so the withholding names ${own} as its administration`);
      }
    }
  }
}

/** Spain, as the receipt check runs it. */
export const ES: CountryRules = {
  annex,
  lawRefForm: ES_LAW_REF_FORM,
  keepingYear: esKeepingYear,
  whenItGoverns: esAnnexRules,
  onWithholding: esWithholdingRules,
  onEveryReceipt: esRulesOnEveryReceipt,
};
