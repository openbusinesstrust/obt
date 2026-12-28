/**
 * PORTUGAL'S RULES OF THE RECEIPT CHECK (OBT Part 7, `spec/obt-part7-pt-annex.md`: OBT-PT-*).
 *
 * Every receipt rule of Portugal that the check runs is here, with its annex data in `data/pt-annex-v0.json` and its
 * written form of a law reference in `lawEntryRefPt.ts`. A change of Portugal's rules is made in these files, and
 * in no other source file of the check. `countries/index.ts` lists the country, and `receiptCheck.ts` runs its rules at the moments of `CountryRules`
 * (`countryRules.ts`).
 * The Business Key's rules of the annex (clause 6) are in `keyCheck.ts`.
 */
import annexJson from '../data/pt-annex-v0.json' with { type: 'json' };
import { pointerPart } from '../formGate.js';
import { PT_LAW_REF_FORM } from '../lawEntryRefPt.js';
import {
  BUYER_ACKNOWLEDGED_CORRECTION, BUYER_ACKNOWLEDGEMENT_PENDING, PAYMENT_DOCUMENT, ZERO_VAT, correctionMayWaitForTheBuyer, has, readTaxPoint,
  type Claims, type Decision as AnyDecision, type ReceiptAnnex,
} from '../receiptCommon.js';
import { say } from '../shownValue.js';
import { utcSecondsOf } from '../utcTime.js';
import type { CountryRules, RuleInput } from './countryRules.js';

const annex: ReceiptAnnex = annexJson;

/** The country block `pt`: in a decision, in `withholding` and at the top level. */
type Decision = AnyDecision & { pt?: Record<string, unknown> & { saft_exemption_code?: string; mention?: string } };
type PtInput = RuleInput<Claims & {
  withholding?: { pt?: Record<string, unknown> & { basis?: string; waiver?: string } };
  pt?: Record<string, unknown> & { kind?: string };
}, Decision>;

/** The article of the Código do IVA that lets the Azores and Madeira fix their own rates (OBT-PT-3-14). */
const PT_REGIONAL_RATE_ARTICLE = '18.º n.º 3';
/**
 * The article of the Código do IVA that says when a rate applies and sets none: «A taxa aplicável é a que vigora no
 * momento em que o imposto se torna exigível» (Art. 18.º n.º 9). Alone, it cites no provision that sets a rate (OBT-PT-3-14).
 */
const PT_RATE_IN_TIME_ARTICLE = '18.º n.º 9';

/**
 * OBT-PT-3-06 and 3-08: a travel agent's share for operations outside the Community (Directive Art. 309, VATEX-EU-309,
 * a `margin_scheme` entry by Part 3 OBT-RCP-5.5-15). DL 221/85 Art. 1.º n.º 3: «Se as operações relativamente às quais
 * a agência de viagens recorre a terceiros forem efectuadas por estes fora da Comunidade, a prestação de serviços da
 * agência é assimilada a uma actividade de intermediário, isenta por força da alínea s) do n.º 1 do artigo 14.º do
 * CIVA». So two of AT's codes have a ground for it: M05 (Artigo 14.º do CIVA, the alínea the act names) and M12
 * (Decreto-Lei n.º 221/85, the whole act, which holds that número), and AT has said neither. Its invoice carries the
 * reason for the exemption («O motivo justificativo da não aplicação do imposto», CIVA Art. 36.º n.º 5 e)) and the
 * travel agents' words: «As faturas respeitantes a prestações de serviços abrangidas pelo presente diploma [...] devem
 * conter a menção 'Regime da margem de lucro - Agências de viagens'» (DL 221/85 Art. 4.º n.º 2; the twin's
 * `margin_scheme_mentions` for VATEX-EU-D). So the receipt's mention may copy AT's words for M05 or the travel agents'
 * words, under either code.
 */
const PT_TRAVEL_OUTSIDE_VATEX = 'VATEX-EU-309';
const PT_TRAVEL_OUTSIDE_CODES: readonly string[] = ['M05', 'M12'];
const PT_TRAVEL_EXEMPTION_CODE = 'M05';
const PT_TRAVEL_AGENTS_VATEX = 'VATEX-EU-D';

/**
 * OBT-PT-3-06, both ways: the codes a margin scheme's VATEX goes with (Annex B). VATEX-EU-D, F, I and J go with the
 * code the twin ties to each (M12 to M15); VATEX-EU-309 with M05 or M12. Any other VATEX: undefined, no tie.
 */
function ptMarginCodesOf(annex: ReceiptAnnex, vatex: unknown): readonly string[] | undefined {
  if (vatex === PT_TRAVEL_OUTSIDE_VATEX) return PT_TRAVEL_OUTSIDE_CODES;
  if (typeof vatex !== 'string' || !has(annex.margin_scheme_mentions, vatex)) return undefined;
  return Object.entries(annex.exemption_codes)
    .filter(([, c]) => Object.values(c.categories).includes(vatex))
    .map(([code]) => code);
}

/**
 * OBT-PT-2-09: what the cash VAT regime leaves out for every supplier (DL 71/2013, Anexo, Art. 1.º n.º 3): «a)
 * Importação, exportação e atividades conexas, previstas nos artigos 13.º, 14.º e 15.º do Código do IVA; b)
 * Transmissões e aquisições intracomunitárias de bens e operações assimiladas nos termos previstos no Regime do IVA nas
 * Transações Intracomunitárias; c) Prestações intracomunitárias de serviços». Such a share bears no Portuguese tax for
 * a buyer in the regime to deduct (Art. 3.º n.º 1), so an RC holds none. A decision of an export or of an
 * intra-Community supply of goods has `vat_category` G or K; AT's codes of those articles are M04 (CIVA Art. 13.º), M05
 * (Art. 14.º), M06 (Art. 15.º) and M16 (RITI Art. 14.º), each of which can come with category E (OBT-PT-3-06). An
 * intra-Community supply of services has its customer liable, which 2-09 refuses on an RC by itself.
 */
const PT_CASH_VAT_LEFT_OUT_CATEGORIES: readonly string[] = ['G', 'K'];
const PT_CASH_VAT_LEFT_OUT_CODES: readonly string[] = ['M04', 'M05', 'M06', 'M16'];

/**
 * The `PT-CIVA` articles the basis `art_395` is for (OBT-PT-3-15): the rules of the Code that Portugal enacted under
 * Directive Art. 395 to make the customer liable, whether or not a Council decision is in force (a convention, Annex
 * B), by name: the twin's `national.art_395_articles`, each an ECMA-262 pattern of the article as OBT-PT-3-10 writes
 * it. `forestry` is CIVA Art. 2.º n.º 1 m) (cork, wood, pine cones and pine nuts in the shell; Council Implementing
 * Decision (EU) 2019/1592, Art. 1: «Portugal is authorised to designate the taxable person to whom supplies of cork,
 * wood, pine cones or pine nut kernels in their shell are made as the person liable to pay VAT», Art. 2: «It shall
 * apply from 1 January 2020 and shall expire on 31 December 2022»; the annex has found no later decision, Annex B).
 * `fuel` is the fuel chain: CIVA Art. 75.º-A, added by Lei n.º 65/2026 art. 3.º, without a número or with its n.º 1 or
 * n.º 2. «São sujeitos passivos de IVA as pessoas singulares ou coletivas referidas na alínea a) do n.º 1 do artigo 2.º
 * que pratiquem operações que confiram o direito à dedução total ou parcial do imposto, e que, no território nacional,
 * sejam adquirentes de gasolina, gasóleo e petróleo carburante cuja introdução no consumo tenha sido efetuada por um
 * operador com o estatuto de destinatário registado, de destinatário registado temporário ou de destinatário
 * certificado [...]» (n.º 1), «desde a introdução no consumo até ao último operador da cadeia de transmissões» (n.º 2).
 * Its n.º 3 and n.º 4 are the last operator's own sales, outside the chain: «o último operador da cadeia de
 * transmissões não goza do direito à dedução do imposto suportado nas aquisições dos combustíveis abrangidos pelo
 * presente artigo, devendo nas respetivas transmissões aplicar o regime previsto nesta subsecção» (n.º 3: the
 * resellers' regime of Arts. 69.º to 75.º, whose seller charges the tax on its margin), the last operator being «a
 * pessoa singular ou coletiva que adquira os respetivos combustíveis para os revender sem ser novamente para revenda»
 * (n.º 4). Text: CIVA as DRE consolidates it on 5 November 2026.
 */
function ptArt395Articles(annex: ReceiptAnnex): Record<string, RegExp> {
  const named = annex.national?.art_395_articles;
  if (named === null || typeof named !== 'object') return {};
  return Object.fromEntries(Object.entries(named as Record<string, unknown>).flatMap(([k, v]) => (typeof v === 'string' ? [[k, new RegExp(v, 'u')]] : [])));
}

/** Whether a decision placed in Portugal cites, under `PT-CIVA`, an article that one of these patterns matches. */
function citesPtArticle(d: Decision, annex: ReceiptAnnex, patterns: RegExp[]): boolean {
  return d.place_of_supply?.country === 'PT' && (Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && patterns.some((p) => p.test(String(l.article))));
}

/** Whether a decision placed in Portugal cites the fuel chain's article (OBT-PT-3-15). */
function citesPtFuelArticle(d: Decision, annex: ReceiptAnnex): boolean {
  const fuel = ptArt395Articles(annex).fuel;
  return fuel !== undefined && citesPtArticle(d, annex, [fuel]);
}

/**
 * OBT-PT-3-15, on every receipt (OBT-RCP-4-04): the fuel chain of CIVA Art. 75.º-A. Its customer is liable, with the
 * basis `art_395` (Annex B: no Council decision has authorised it yet). The law in force applies the article where the
 * tax becomes chargeable from 1 January 2027: Lei n.º 65/2026 art. 12.º n.º 1, as Declaração de Retificação n.º
 * 39-B/2026/1 reads it, «cuja exigibilidade do imposto ocorra a partir do trimestre seguinte à entrada em vigor» (in
 * force on 6 November 2026). The Orçamento do Estado para 2027 would add an art. 12.º n.º 3, under which the article
 * applies «às transmissões de combustíveis líquidos cuja exigibilidade do imposto ocorra a partir do primeiro dia do
 * trimestre civil seguinte àquele em que ocorra a produção de efeitos da decisão de execução do Conselho da União
 * Europeia que autorize a República Portuguesa, ao abrigo do artigo 395.º da Diretiva 2006/112/CE do Conselho, de 28 de
 * novembro, a derrogar o artigo 193.º da mesma diretiva». That quote is from the decree, not from a law: Decreto da
 * Assembleia da República n.º 124/XVII, Art. 105.º, approved on 24 November 2026 and printed in the Diário da
 * Assembleia da República on 11 December 2026, not yet promulgated nor printed in the Diário da República (its Art.
 * 386.º: in force on 1 January 2027). The first day the article applies is the twin's
 * `national.fuel_reverse_charge_from`: null while it is not known, and then no sale is of the fuel chain. If the Budget
 * is not in force on 1 January 2027, that day is 1 January 2027 (art. 12.º n.º 1), and a later version of the annex
 * sets it. The day is the receipt's tax point (Part 3 OBT-RCP-5.5-38). Only a payment document states none of its
 * dates, and none holds a decision of the chain: an RG has no decision, and an RC holds only the paid shares under the
 * cash VAT regime, none whose buyer owes the tax (OBT-PT-2-09). AT's code for the chain is the twin's
 * `national.fuel_reverse_charge_code`: null while AT's table has none, and then a decision of the chain that carries a
 * code is refused (with none, 3-04 refuses it). On a receipt Portugal governs, the decision lists the e-DICs the
 * invoice names (Art. 75.º-B n.º 1: «O número e data da declaração de introdução no consumo eletrónica (e-DIC)»): the
 * fuel of one line can come from more than one release for consumption («a correspondência entre a e-DIC e as faturas
 * emitidas no âmbito da respetiva cadeia de comercialização», n.º 2). A country block holds only flat members (Part 3,
 * Annex A.1), so `edic` is one text: each e-DIC as its number, a space and its date, two joined by "; "
 * (`patterns.edic`), each date a real day. Lines share a decision only when their e-DICs are the same (Part 3
 * OBT-RCP-5.5-01); one line whose e-DICs pass 120 characters is an open point of the annex. No act fixes the form of
 * the number, so the annex asks only that it has no space at either end and no ";". Only a decision of the fuel chain
 * on a receipt Portugal governs names one: on a receipt that another State governs, a decision carries that State's
 * block, not Portugal's (Part 3 OBT-RCP-5.5-35). A decision placed in Portugal under `art_395` cites the rule of the
 * Code that makes its customer liable (`national.art_395_articles`): else a checker could not tell a sale of the chain
 * from another. It runs before the annex's clause 3, so a fuel sale is refused for its own reason before AT's table is
 * read.
 */
function ptFuelRules({ claims, governing, decisions, inForm, fail }: PtInput): void {
  const from = annex.national?.fuel_reverse_charge_from;
  const code = annex.national?.fuel_reverse_charge_code;
  const art395 = Object.values(ptArt395Articles(annex));
  const edicList = new RegExp(annex.patterns.edic, 'u');
  // One text: each e-DIC as its number, a space and its date, two joined by "; ". The date is the last word of an
  // entry, a real day, and no word of the number has the form of a date (patterns.edic allows no white space in a
  // number but the space, so its words split at a space): else "000123 2027-01-12 000124 2027-01-13", two e-DICs with
  // no "; " between them, would read as one whose number is "000123 2027-01-12 000124".
  const dateWord = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
  const isEdicList = (e: unknown): boolean => typeof e === 'string' && edicList.test(e)
    && e.split('; ').every((entry) => utcSecondsOf(`${entry.slice(-10)}T00:00:00Z`) !== null
      && !entry.slice(0, -11).split(' ').some((w) => dateWord.test(w)));
  const taxPoint = readTaxPoint(claims.document ?? {}, inForm);
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const dp = (d.pt ?? {}) as Record<string, unknown>;
    const fuelSale = citesPtFuelArticle(d, annex);
    if (dp.edic !== undefined) {
      if (inForm('/governing_state') && governing !== undefined && governing !== 'PT') {
        fail('OBT-PT-3-15', say`decision ${i}: pt.edic holds only on a receipt that Portugal governs; this receipt's governing_state is ${governing}`);
      } else if (!fuelSale) {
        fail('OBT-PT-3-15', say`decision ${i}: pt.edic names the e-DICs of a sale of the fuel chain (CIVA Art. 75.º-B n.º 1 b)), and this decision does not cite CIVA Art. 75.º-A, n.º 1 or n.º 2`);
      }
    }
    if (d.place_of_supply?.country === 'PT' && d.liability?.basis === 'art_395' && !citesPtArticle(d, annex, art395)) {
      fail('OBT-PT-3-15', say`decision ${i}: the basis art_395 is for the rules of the Code that national.art_395_articles names (Annex B), and this decision cites none of them under PT-CIVA`);
    }
    if (!fuelSale) continue;
    if (d.vat_category !== 'AE' || d.liability?.who !== 'customer' || d.liability?.basis !== 'art_395') {
      fail('OBT-PT-3-15', say`decision ${i}: a sale of the fuel chain (CIVA Art. 75.º-A) has vat_category AE and its customer liable with liability.basis art_395 (Annex B)`);
    }
    if (inForm('/governing_state') && governing === 'PT' && !isEdicList(dp.edic)) {
      fail('OBT-PT-3-15', say`decision ${i}: an invoice of the fuel chain names the number and date of the e-DIC (CIVA Art. 75.º-B n.º 1 b)), so the decision's pt.edic lists each e-DIC of its lines as its number, a space and its date (YYYY-MM-DD), two joined by "; " (patterns.edic), and no word of a number has the form of a date`);
    }
    if (dp.saft_exemption_code !== undefined) {
      if (typeof code !== 'string') fail('OBT-PT-3-15', say`decision ${i}: AT's table has no code for a sale of the fuel chain yet (national.fuel_reverse_charge_code, Annex B)`);
      else if (dp.saft_exemption_code !== code) fail('OBT-PT-3-15', say`decision ${i}: a sale of the fuel chain carries AT's code for it, ${code} (national.fuel_reverse_charge_code); this decision carries ${dp.saft_exemption_code}`);
    }
    if (typeof from !== 'string') {
      fail('OBT-PT-3-15', say`decision ${i}: the first day CIVA Art. 75.º-A applies is not known (national.fuel_reverse_charge_from, Annex B)`);
    } else if (!taxPoint.waits && taxPoint.day !== undefined && taxPoint.day < from) {
      fail('OBT-PT-3-15', say`decision ${i}: CIVA Art. 75.º-A applies to a tax point from ${from}; this one is ${taxPoint.day}`);
    }
  }
}

/**
 * The Portuguese annex's rules that hold on every receipt (OBT-RCP-4-04): a decision placed in Portugal names its
 * region (OBT-PT-3-02), and a Portuguese act is one of the annex's codes (3-03), its article in the annex's form (3-10);
 * a rate read from one of CIVA's lists cites its item (3-11); Portugal makes the customer liable for gold, or for a
 * supply by a seller not established in Portugal, only when it is a taxable person (3-12); a receipt that another State
 * governs (OBT-RCP-4-02) and that charges Portugal's VAT cites the article of its rate (3-14).
 */
function ptRulesOnEveryReceipt({ claims, governing, decisions, inForm, fail }: PtInput): void {
  const articleForm = new RegExp(annex.national_article_pattern, 'u');
  const listItem = new RegExp(annex.list_item_pattern, 'u');
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    if (d.place_of_supply?.country === 'PT' && !annex.regions.includes(d.place_of_supply?.region as string)) fail('OBT-PT-3-02', say`decision ${i}: a Portuguese place needs its region (mainland, azores, madeira)`);
    for (const l of d.law ?? []) if (/^[A-Z]{2}-/.test(l.act) && l.act.startsWith('PT-') && !has(annex.national_acts, l.act)) fail('OBT-PT-3-03', say`decision ${i}: ${l.act} is not a Portuguese act code`);
    // 3-10: a Portuguese article in one written form only: never a word ("Artigo", "alínea"), a degree sign or a comma.
    for (const l of d.law ?? []) {
      if (has(annex.national_acts, l.act) && !articleForm.test(l.article)) fail('OBT-PT-3-10', say`decision ${i}: ${l.act} "${l.article}" is not in the annex's form (e.g. "18.º n.º 1 c)")`);
    }
    // 3-11: a rate read from one of CIVA's lists cites its item (OBT-RCP-5.5-19).
    const basis = d.basis as { rate?: unknown } | undefined;
    if (d.place_of_supply?.country === 'PT' && typeof basis === 'object' && basis !== null && basis.rate === 'national_list_item'
      && !(Array.isArray(d.law) ? d.law : []).some((l) => l.act === annex.list_item_act && listItem.test(String(l.article)))) {
      fail('OBT-PT-3-11', say`decision ${i}: a rate from one of CIVA's lists cites its item in law (e.g. "Lista I verba 2.27")`);
    }
    // 3-14: on a receipt another State governs (4-02), Portugal's VAT cites CIVA's article of its rate (OBT-RCP-5.5-18).
    // On the mainland, Art. 18.º n.º 1 c) for the general rate («c) Para as restantes importações, transmissões de bens
    // e prestações de serviços, a taxa de 23 %»); in the Azores or Madeira, Art. 18.º n.º 3, which lets the regional
    // assemblies «fixar taxas diminuídas do IVA» (the regional acts that fix them have no code in Annex A yet); or, in
    // any region, the item of Lista I or II for a reduced rate (3-11). Another Portuguese article does not replace it. A
    // rate that another provision sets (`basis.rate` `national_provision`: Art. 18.º n.º 2 for objects of art, n.º 10 for
    // objects of art, collection and antiques under the margin scheme) cites that provision (5.5-19): an article of the
    // CIVA other than Art. 18.º n.º 9, which sets no rate. The checker reads no list of the provisions that set a rate.
    const region = d.place_of_supply?.region;
    const rateArticle = region === 'mainland' ? annex.general_rate_article : region === 'azores' || region === 'madeira' ? PT_REGIONAL_RATE_ARTICLE : undefined;
    const ptLaw = (Array.isArray(d.law) ? d.law : []).filter((l) => l.act === annex.list_item_act);
    if (d.place_of_supply?.country === 'PT' && rateArticle !== undefined && typeof governing === 'string' && governing !== 'PT' && !ZERO_VAT.has(d.vat_category as string)) {
      if (typeof basis === 'object' && basis !== null && basis.rate === 'national_provision') {
        if (!ptLaw.some((l) => l.article !== PT_RATE_IN_TIME_ARTICLE)) {
          fail('OBT-PT-3-14', say`decision ${i}: Portugal's VAT on a receipt that ${governing} governs, at a rate that another provision sets, cites that article of the CIVA (basis.rate national_provision), not Art. ${PT_RATE_IN_TIME_ARTICLE} alone`);
        }
      } else if (!ptLaw.some((l) => l.article === rateArticle || listItem.test(String(l.article)))) {
        const of = region === 'mainland' ? 'that sets the rate' : `that lets ${region === 'azores' ? 'the Azores' : 'Madeira'} fix its rate`;
        fail('OBT-PT-3-14', say`decision ${i}: Portugal's VAT on a receipt that ${governing} governs cites the Portuguese article ${of} (CIVA Art. ${rateArticle}, or the item of Lista I or II)`);
      }
    }
    // 3-12: gold (Directive Art. 198) placed in Portugal makes the customer liable only when it is a taxable person with a
    // right to deduct (DL 362/99, anexo, Art. 10.º n.º 1: "quando este seja um sujeito passivo [...] que tenha direito à
    // dedução total ou parcial do imposto").
    if (d.place_of_supply?.country === 'PT' && d.liability?.basis === 'art_198' && inForm('/buyer/is_business') && claims.buyer?.is_business !== true) {
      fail('OBT-PT-3-12', say`decision ${i}: Portugal makes the customer liable for gold only when it is a taxable person (DL 362/99, anexo, Art. 10.º n.º 1)`);
    }
    // 3-12: a supply placed in Portugal by a seller not established there (Directive Art. 194) makes the customer liable
    // only when it is a taxable person (CIVA Art. 2.º n.º 1 g): «As pessoas singulares ou colectivas referidas na alínea
    // a), que sejam adquirentes [...]»), and only for a seller «que aqui não tenham sede, estabelecimento estável ou
    // domicílio»: a seller of `PT` has its seat there.
    if (d.place_of_supply?.country === 'PT' && d.liability?.basis === 'art_194' && inForm('/buyer/is_business') && claims.buyer?.is_business !== true) {
      fail('OBT-PT-3-12', say`decision ${i}: Portugal makes the customer liable for a supply by a seller not established there only when it is a taxable person (CIVA Art. 2.º n.º 1 g))`);
    }
    if (d.place_of_supply?.country === 'PT' && d.liability?.basis === 'art_194' && inForm('/seller/country') && claims.seller?.country === 'PT') {
      fail('OBT-PT-3-12', say`decision ${i}: Portugal makes the customer liable under Art. 194 only for a seller with no seat, establishment or domicile there (CIVA Art. 2.º n.º 1 g)), and this seller is of PT`);
    }
    // 3-12: gas or electricity through a network (Directive Art. 195) and the goods of Portugal's own rules (Art. 395)
    // make the customer liable only when it is a taxable person: CIVA Art. 2.º n.º 1 h), m) and Art. 75.º-A n.º 1 name
    // the persons of Art. 2.º n.º 1 a). Art. 2.º n.º 5 widens only e) and g). Art. 2.º n.º 1 n) (a dealer of Art. 1.º
    // n.º 2 i)) rests on Directive Art. 199a(1)(e), and `art_199a` needs a taxable customer everywhere (5.4-04).
    const ptTaxableCustomerRule: Partial<Record<string, readonly [string, string]>> = { art_195: ['Art. 195', 'CIVA Art. 2.º n.º 1 h)'], art_395: ['Art. 395', 'CIVA Art. 2.º n.º 1 m), Art. 75.º-A n.º 1'] };
    const ptRule = ptTaxableCustomerRule[d.liability?.basis as string];
    if (d.place_of_supply?.country === 'PT' && ptRule !== undefined && inForm('/buyer/is_business') && claims.buyer?.is_business !== true) {
      fail('OBT-PT-3-12', say`decision ${i}: Portugal makes the customer liable under ${ptRule[0]} only when it is a taxable person (${ptRule[1]})`);
    }
  }
}

/** The Portuguese annex (obt-part7-pt-annex.md): OBT-PT-*. */
function ptAnnexRules({ claims, decisions, inForm, fail }: PtInput): void {
  const doc = claims.document ?? {};
  const norm = (x: unknown): string => String(x).replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
  // OBT-PT-3-08: a mention is, in the comparison's form (long dashes as "-", runs of spaces as one), AT's words for the
  // code alone; or those words, " - " and a citation; or "Isento de IVA ao abrigo do " or "Isento " and a citation
  // (the per-número sentence an invoice prints for an Art. 9.º line). A citation names a provision the decision cites,
  // and nothing follows it: an article (artigo, Artigo, art.º or Art.º; its number with its inserted-article letter; then, each optional, its número, its alínea,
  // a list item and the act: CIVA, RITI or the act's title) whose number is the whole number of the article of one of
  // its `law` entries of that act ("6.º" is never read inside "16.º"); or the title of an act it cites as Annex A names
  // it, or of the act that approves that act and prints it in its annex (`approving_acts`), with its date or not.
  const ACT_SHORT: Readonly<Record<string, string>> = { CIVA: 'PT-CIVA', RITI: 'PT-RITI' };
  const ARTICLE_CITATION = /^(?:[Aa]rtigo|[Aa]rt\.º) (\d+)\.º(?:-([A-Z]))?(?:,? n\.º \d+)?(?:(?:,? alínea|,? al\.) [a-z]{1,2}\))?(?: - verba \d+(?:\.\d+)*)?(?: d[oa] (.+))?$/u;
  const titleOf = (act: string | undefined): string => (act !== undefined && has(annex.national_acts, act) ? norm(annex.national_acts[act]) : '');
  const actOfWords = (words: string): string | undefined => (has(ACT_SHORT, words) ? ACT_SHORT[words]
    : Object.keys(annex.national_acts).find((k) => norm(annex.national_acts[k]) === words));
  const citationNamesACitedProvision = (citation: string, d: Decision): boolean => {
    const law = Array.isArray(d.law) ? d.law : [];
    const article = ARTICLE_CITATION.exec(citation);
    if (article) {
      const act = article[3] === undefined ? undefined : actOfWords(article[3]);
      if (article[3] !== undefined && act === undefined) return false;
      // The article's whole number and its inserted-article letter (`36.º-A` is not `36.º`).
      return law.some((l) => {
        const cited = /^(\d+)\.º(?:-([A-Z]))?/u.exec(norm(l.article));
        return (act === undefined || l.act === act) && cited !== null && cited[1] === article[1] && cited[2] === article[2];
      });
    }
    const title = citation.replace(/, de \d{1,2} de [a-zç]+(?: de \d{4})?$/u, '');
    return law.some((l) => {
      const approving = annex.approving_acts && has(annex.approving_acts, l.act) ? annex.approving_acts[l.act] : undefined;
      return [titleOf(l.act), titleOf(approving)].some((t) => t !== '' && t === title);
    });
  };
  // AT's table ends a text with «(ou expressão similar)» (M21, "or a similar expression"): with it AT accepts similar
  // wording, and an invoice does not print the phrase. The words before it are AT's words too; a checker never judges
  // whether other wording is similar.
  const withoutLeave = (w: string): string => w.replace(/\s*\(ou (?:expressão )?similar\)$/, '');
  const SENTENCE_HEADS = ['Isento de IVA ao abrigo do ', 'Isento '];
  // `sentences`: whether the exemption sentence may stand for the words; never for a customer who is liable (its
  // expression is required, CIVA Art. 36.º n.º 13).
  const mentionHolds = (mention: unknown, words: readonly string[], d: Decision, sentences: boolean): boolean => {
    if (typeof mention !== 'string' || mention.trim() === '') return false;
    const m = norm(mention);
    const ats = [...new Set(words.flatMap((w) => [norm(w), withoutLeave(norm(w))]))];
    if (ats.some((w) => m === w || (m.startsWith(`${w} - `) && citationNamesACitedProvision(m.slice(w.length + 3), d)))) return true;
    return sentences && SENTENCE_HEADS.some((head) => m.startsWith(head) && citationNamesACitedProvision(m.slice(head.length), d));
  };
  const pt = claims.pt ?? {};
  const kinds = annex.document_kinds;
  const acknowledgedAtIssue = (Array.isArray(claims.checks) ? claims.checks : []).some((c, i) => inForm(`/checks/${i}`) && c.what === BUYER_ACKNOWLEDGED_CORRECTION);
  for (const k of Object.keys(pt)) if (!annex.block_members.top.includes(k) && inForm(`/pt/${pointerPart(k)}`)) fail('OBT-PT-2-01', say`pt.${k} is not a member of the Portuguese block`);
  if (!inForm('/pt/kind')) { /* 5.1-12: the schema refused it */ } else if (!pt.kind || !has(kinds, pt.kind)) fail('OBT-PT-2-02', say`pt.kind ${pt.kind} is not ${Object.keys(kinds).join(', ')}`);
  else if (inForm('/document/type') && !kinds[pt.kind].includes(doc.type as string)) fail('OBT-PT-2-02', say`pt.kind ${pt.kind} does not fit document.type ${doc.type}`);
  if (inForm('/pt/kind') && inForm('/document/simplified') && Boolean(pt.kind && annex.simplified_kinds.includes(pt.kind)) !== (doc.simplified === true)) fail('OBT-PT-2-03', 'document.simplified is true exactly for an FS');
  // One rule per stamp (OBT-GOV-7-02: an id names one rule). A stamp the annex gives no pattern for is malformed.
  const malformed = (m: string): boolean => inForm(`/pt/${m}`) && (pt[m] === undefined || annex.patterns[m] === undefined || !new RegExp(annex.patterns[m]).test(String(pt[m])));
  if (malformed('atcud')) fail('OBT-PT-2-04', 'pt.atcud is missing or malformed');
  // 2-06: a payment document (RC, RG) carries no signature (SAF-T table 4.4 has no Hash), so no signature characters.
  const paymentDocument = inForm('/document/type') && doc.type === PAYMENT_DOCUMENT;
  if (paymentDocument && inForm('/pt/hash_chars') && pt.hash_chars !== undefined) fail('OBT-PT-2-06', 'a payment document (RC, RG) is not signed, so it has no pt.hash_chars');
  else if (!paymentDocument && inForm('/document/type') && malformed('hash_chars')) fail('OBT-PT-2-06', 'pt.hash_chars is missing or malformed');
  if (malformed('certified_program')) fail('OBT-PT-2-07', 'pt.certified_program is missing or malformed');
  for (const [i, r] of (Array.isArray(claims.report) ? claims.report : []).entries()) {
    if (inForm(`/report/${i}`) && r.to !== annex.report_authority) fail('OBT-PT-2-05', say`report ${i}: to must be ${annex.report_authority}`);
  }
  // 2-09: an RC is the receipt of the cash VAT regime (DL 71/2013, Anexo, Art. 6.º n.º 3): it carries the mention «IVA -
  // regime de caixa» (cash_accounting), and the regime is between taxable persons (Art. 1.º n.º 3), so its buyer is a
  // business. An RG is any other receipt: no cash accounting, and never reported to AT (DL 198/2012 Art. 1.º n.º 2 brings
  // in only the cash VAT receipts; OBT-PT-1-03).
  if (paymentDocument && inForm('/pt/kind') && (pt.kind === 'RC' || pt.kind === 'RG') && inForm('/document/cash_accounting')) {
    const rc = pt.kind === 'RC';
    if (rc !== (doc.cash_accounting === true)) fail('OBT-PT-2-09', rc ? 'an RC carries the mention «IVA - regime de caixa»: document.cash_accounting is true' : 'an RG is not a receipt of the cash VAT regime: document.cash_accounting is absent (an RC is)');
    if (rc && inForm('/buyer/is_business') && claims.buyer?.is_business !== true) fail('OBT-PT-2-09', 'an RC is for a buyer that is a taxable person (DL 71/2013, Anexo, Art. 1.º n.º 3): buyer.is_business is true');
    if (!rc && inForm('/report') && (Array.isArray(claims.report) ? claims.report : []).length > 0) fail('OBT-PT-2-09', 'an RG is not communicated to AT (DL 198/2012 Art. 1.º n.º 2): report is absent');
    // An RC holds only the paid shares under the regime (SAF-T, Portaria n.º 302/2016, 4.4.4.6: «Recibo emitido no
    // âmbito do regime de IVA de Caixa»). A supplier in it has none whose buyer owes the tax: the regime leaves out
    // «Operações em que o adquirente seja o devedor do imposto» (Anexo, Art. 1.º n.º 3 d)). A supplier outside it
    // issues an RC for its buyer in the regime to deduct (Art. 3.º n.º 1), and that buyer needs none for the tax it
    // owes itself: «O disposto no n.º 1 não se aplica às operações em que a obrigação de liquidação do imposto compete
    // ao adquirente dos bens e serviços» (Art. 3.º n.º 4). So such a share, paid with others, is not part of the RC:
    // its invoice records it. Nor does it hold a share of an operation the regime leaves out for every supplier
    // (Art. 1.º n.º 3 a) to c): PT_CASH_VAT_LEFT_OUT_CATEGORIES, PT_CASH_VAT_LEFT_OUT_CODES).
    if (rc) {
      for (const [i, d] of decisions.entries()) {
        if (!inForm(`/decisions/${i}`)) continue;
        const code = (d.pt as Record<string, unknown> | undefined)?.saft_exemption_code;
        const leftOut = PT_CASH_VAT_LEFT_OUT_CATEGORIES.includes(d.vat_category as string)
          || PT_CASH_VAT_LEFT_OUT_CODES.includes(code as string);
        if (leftOut) {
          fail('OBT-PT-2-09', say`decision ${i}: an RC holds only the paid shares under the cash VAT regime, which leaves out imports, exports and the activities connected with them (CIVA Arts. 13.º to 15.º) and intra-Community operations (DL 71/2013, Anexo, Art. 1.º n.º 3 a) to c)): its vat_category is not G or K, and its code not M04, M05, M06 or M16`);
        }
        if (d.liability?.who === 'customer') fail('OBT-PT-2-09', say`decision ${i}: an RC holds only the paid shares under the cash VAT regime, and none of them has its buyer owe the tax (DL 71/2013, Anexo, Art. 1.º n.º 3 d), Art. 3.º n.º 4): liability.who is supplier`);
      }
    }
  }
  for (const [i, d] of decisions.entries()) {
    if (!inForm(`/decisions/${i}`)) continue;
    const dp = d.pt ?? {};
    for (const k of Object.keys(dp)) if (!annex.block_members.decision.includes(k)) fail('OBT-PT-3-01', say`decision ${i}: pt.${k} is not a member`);
    const zero = ZERO_VAT.has(d.vat_category as string);
    if (zero && !dp.saft_exemption_code) fail('OBT-PT-3-04', say`decision ${i}: a decision with no VAT needs pt.saft_exemption_code`);
    if (!zero && dp.saft_exemption_code) fail('OBT-PT-3-04', say`decision ${i}: a decision with VAT carries no exemption code`);
    // OBT-PT-3-13: a credit note that lowers Portuguese VAT the seller charged waits for the buyer's knowledge of it or the
    // refund of its tax (CIVA Art. 78.º n.º 5), unless the issuer held that proof at issue (Part 3 OBT-RCP-5.7-19). It
    // reads every check, so it is silent while the schema refuses one (5.1-12). A self-billed note (autofaturação, Part 3
    // OBT-RCP-5.3-23) waits for nothing: the acquirer drew it up, so it knows of it.
    if (d.place_of_supply?.country === 'PT' && inForm('/document/type') && inForm('/checks') && inForm('/document/self_billed')
      && correctionMayWaitForTheBuyer(doc.type, d, doc.self_billed === true)
      && !(Array.isArray(d.conditions) && d.conditions.includes(BUYER_ACKNOWLEDGEMENT_PENDING)) && !acknowledgedAtIssue) {
      fail('OBT-PT-3-13', say`decision ${i}: a credit note lowers Portuguese VAT, so conditions holds ${BUYER_ACKNOWLEDGEMENT_PENDING} or checks holds ${BUYER_ACKNOWLEDGED_CORRECTION} (CIVA Art. 78.º n.º 5)`);
    }
    if (dp.saft_exemption_code) {
      const code = dp.saft_exemption_code;
      const c = has(annex.exemption_codes, code) ? annex.exemption_codes[code] : undefined;
      if (!c) { fail('OBT-PT-3-05', say`decision ${i}: ${code} is not in AT's table`); continue; }
      const category = d.vat_category as string;
      if (!has(c.categories, category)) fail('OBT-PT-3-06', say`decision ${i}: ${code} goes with ${Object.keys(c.categories).join('/')}, not ${d.vat_category}`);
      else if (c.categories[category] && d.vatex !== undefined && d.vatex !== c.categories[category]
        && !(d.vatex === PT_TRAVEL_OUTSIDE_VATEX && PT_TRAVEL_OUTSIDE_CODES.includes(code))) fail('OBT-PT-3-06', say`decision ${i}: ${code} with ${category} goes with ${c.categories[category]}, not ${d.vatex}`);
      else if (ptMarginCodesOf(annex, d.vatex)?.includes(code) === false) {
        fail('OBT-PT-3-06', say`decision ${i}: ${d.vatex} goes with ${(ptMarginCodesOf(annex, d.vatex) ?? []).join(' or ')}, not ${code}`);
      }
      if (c.applies_from && inForm('/document/issue_date') && typeof doc.issue_date === 'string' && doc.issue_date < c.applies_from) fail('OBT-PT-3-07', say`decision ${i}: ${code} applies from ${c.applies_from}`);
      // A decision whose customer is liable carries the words for it, whatever the code (CIVA Art. 36.º n.º 13). One of
      // the fuel chain may carry the words of CIVA Art. 75.º-B n.º 1 a) instead (OBT-PT-3-15): the invoice carries both.
      // A travel agent's share outside the Community, under M05 or M12, carries AT's words for M05 or the travel
      // agents' words (DL 221/85 Art. 4.º n.º 2; CIVA Art. 36.º n.º 5 e)): the invoice carries both.
      const liable = d.vat_category === 'AE' ? annex.customer_liable_mention : undefined;
      const fuelWords = annex.national?.fuel_reverse_charge_mention;
      const travelShare = d.vatex === PT_TRAVEL_OUTSIDE_VATEX && d.scheme === 'margin_scheme'
        && PT_TRAVEL_OUTSIDE_CODES.includes(code);
      const exemptionWords = annex.exemption_codes[PT_TRAVEL_EXEMPTION_CODE]?.mentions ?? [];
      const travelWords = travelShare
        ? [...new Set([...exemptionWords, annex.margin_scheme_mentions[PT_TRAVEL_AGENTS_VATEX]])]
        : undefined;
      const words = liable !== undefined ? [liable, ...(typeof fuelWords === 'string' && citesPtFuelArticle(d, annex) ? [fuelWords] : [])]
        : travelWords ?? c.mentions;
      const whose = liable !== undefined && !c.mentions.includes(liable) ? 'the words for a customer who is liable'
        : travelWords !== undefined ? 'AT\'s for M05 or the travel agents\'' : 'AT\'s';
      if (!mentionHolds(dp.mention, words, d, liable === undefined)) fail('OBT-PT-3-08', say`decision ${i}: the mention of ${code} must be ${whose} (${words.join(' / ')}) ${liable === undefined ? 'alone, or followed by " - " and a citation, or a sentence "Isento ..." with a citation' : 'alone, or followed by " - " and a citation'}, of a provision the decision cites and nothing after it`);
    }
  }
}

/**
 * The bases OBT-PT-4-05 does not read: income obtained in Portugal whoever pays it, whose debtor the law names as an IRC
 * or IRS taxpayer (CIRC Art. 94.º n.º 1 c) and f)), which a payer abroad can be.
 */
const PAYER_ANYWHERE_BASES: ReadonlySet<string> = new Set(['circ_94_1_c_property', 'circ_94_1_f']);

/**
 * The bases whose rates of a final withholding (OBT-PT-4-02) hold whatever `seller.country` names: the heads of CIRS
 * Art. 71.º n.º 4, whose 35 % (n.º 17 a)) reaches «Todos os rendimentos referidos nos números anteriores» paid into an
 * account for third parties not identified, wherever the establishment is.
 */
const ANY_ESTABLISHMENT_RATE_BASES: ReadonlySet<string> = new Set(['cirs_71_4_a', 'cirs_71_4_b', 'cirs_71_4_d']);

/**
 * The Portuguese annex's clause 4, the block of `withholding`: it rules a withholding whose payer is in Portugal, whatever
 * State governs the receipt (OBT-RCP-4-04, 5.6-05).
 */
function ptWithholdingRules({ claims, inForm, fail }: PtInput): void {
  const w = claims.withholding;
  if (w) {
    const wp = w.pt ?? {};
    for (const k of Object.keys(wp)) if (!annex.block_members.withholding.includes(k) && inForm(`/withholding/pt/${pointerPart(k)}`)) fail('OBT-PT-4-01', say`withholding.pt.${k} is not a member`);
    // A seller not established in Portugal (4-04): `seller.country` names the establishment that makes the supply
    // (OBT-RCP-4-02), so with `PT` the income is attributable to an establishment in Portugal, or the seller is seated
    // there. Not known (5.1-12): a seller abroad is not ruled out.
    const sellerAbroad = !inForm('/seller/country') || claims.seller?.country !== 'PT';
    // The rates a basis allows (4-02): its own (CIRS Art. 71.º n.º 4, Art. 101.º n.º 1; CIRC Art. 94.º n.º 4) and the
    // rates of a final withholding: for a seller abroad, CIRC Art. 87.º n.º 4 (Art. 94.º n.º 3 b), n.º 5); for a head of
    // CIRS Art. 71.º n.º 4, its n.º 17 a), wherever the establishment is.
    const nonResident = annex.national?.non_resident_withholding_rates as Record<string, string[]> | undefined;
    const ratesOf = (basis: string): string[] => [...new Set([annex.withholding_bases[basis], ...(sellerAbroad || ANY_ESTABLISHMENT_RATE_BASES.has(basis) ? nonResident?.[basis] ?? [] : [])])];
    // A waiver that may relieve a withholding in part («no todo ou em parte»: CIRC Art. 98.º n.º 1, CIRS Art. 101.º-C
    // n.º 1), with the bases it reaches (4-03).
    const relief = annex.national?.withholding_relief_bases as Record<string, string[]> | undefined;
    const partial = wp.waiver !== undefined && inForm('/withholding/pt/waiver') && has(relief ?? {}, wp.waiver);
    if (!inForm('/withholding/applies')) { /* 5.1-12: whether it applies is not known */ } else if (w.applies === true) {
      if (!inForm('/withholding/pt/basis')) { /* 5.1-12 */ } else if (!has(annex.withholding_bases, wp.basis)) fail('OBT-PT-4-02', 'a withholding that applies names its basis (CIRS Art. 101.º n.º 1 a) to d) or Art. 71.º n.º 4 a), b) or d), or CIRC Art. 94.º n.º 1 a) to d), f) or g))');
      else if (partial) {
        const reaches = relief![wp.waiver as string];
        const lowest = Math.min(...ratesOf(wp.basis as string).map(Number));
        if (!reaches.includes(wp.basis as string)) fail('OBT-PT-4-03', say`${wp.waiver} does not relieve a withholding under ${wp.basis}`);
        else if (inForm('/withholding/rate') && !(Number(w.rate) > 0 && Number(w.rate) < lowest)) fail('OBT-PT-4-03', say`a withholding that ${wp.waiver} relieves in part is above 0 % and below ${lowest} %, not ${w.rate} %`);
      } else if (inForm('/withholding/rate') && !ratesOf(wp.basis as string).includes(w.rate as string)) {
        fail('OBT-PT-4-02', say`${wp.basis} is ${ratesOf(wp.basis as string).join(' % or ')} %, not ${w.rate} %`);
      }
      if (wp.waiver && inForm('/withholding/pt/waiver') && !partial) fail('OBT-PT-4-03', 'a withholding that applies has no waiver');
    } else if (wp.waiver !== undefined && inForm('/withholding/pt/waiver') && !has(annex.withholding_waivers, wp.waiver)) fail('OBT-PT-4-03', say`${wp.waiver} is not a waiver of CIRS Art. 101.º-B n.º 1, Art. 101.º-C n.º 1 or Art. 71.º n.º 5, or CIRC Art. 97.º or Art. 98.º n.º 1`);
    if (inForm('/withholding/applies') && w.applies === false && wp.basis && inForm('/withholding/pt/basis')) fail('OBT-PT-4-02', 'no withholding, no basis');
    // 4-06: CIRC Art. 98.º n.º 1 relieves the income of an entity «que não tenha a sede nem direção efetiva em território
    // português e aí não possua estabelecimento estável ao qual os mesmos sejam imputáveis».
    if (wp.waiver === 'circ_98_1' && inForm('/withholding/pt/waiver') && inForm('/seller/country') && claims.seller?.country === 'PT') {
      fail('OBT-PT-4-06', 'circ_98_1 relieves the income of a seller with no seat or establishment in Portugal, not one whose establishment in Portugal makes the supply (CIRC Art. 98.º n.º 1)');
    }
    // 4-07: CIRC Art. 94.º n.º 1 f) reaches the income of a performer or sportsperson (Art. 4.º n.º 3 d)) «obtidos por
    // entidades não residentes em território português», and `seller.country` `PT` names an establishment in Portugal that
    // makes the supply (OBT-RCP-4-02).
    if (wp.basis === 'circ_94_1_f' && inForm('/withholding/pt/basis') && inForm('/seller/country') && claims.seller?.country === 'PT') {
      fail('OBT-PT-4-07', 'circ_94_1_f is the income of an entity not resident in Portugal (CIRC Art. 94.º n.º 1 f)), not of a seller whose establishment in Portugal makes the supply');
    }
    // 4-05: only a payer in Portugal withholds: its seat (`country`) or the establishment that receives the supply is there
    // (LGT Art. 13.º n.º 1; for a CIRC basis, CIRC Art. 94.º n.º 2 with Art. 4.º n.º 3 c)). Not read for
    // circ_94_1_c_property and circ_94_1_f: the income is obtained in Portugal whoever pays it (Art. 4.º n.º 3 a), the
    // property; d), the performance), its debtor is an IRC or IRS taxpayer, which a payer abroad can be through income of
    // its own obtained in Portugal, and no member states that, so the checker cannot tell.
    const payerCountry = claims.buyer?.establishment_country ?? claims.buyer?.country;
    const payerInPortugal = claims.buyer?.country === 'PT' || claims.buyer?.establishment_country === 'PT';
    if (inForm('/withholding/applies') && w.applies === true && inForm('/withholding/pt/basis') && !PAYER_ANYWHERE_BASES.has(wp.basis as string)
      && inForm('/buyer/country') && inForm('/buyer/establishment_country') && !payerInPortugal) {
      fail('OBT-PT-4-05', say`a withholding needs a payer in Portugal, not in ${payerCountry}`);
    }
  }
}

/** Portugal, as the receipt check runs it. */
export const PT: CountryRules = {
  annex,
  lawRefForm: PT_LAW_REF_FORM,
  beforeTheAnnexes: ptFuelRules,
  whenItGoverns: ptAnnexRules,
  onWithholding: ptWithholdingRules,
  onEveryReceipt: ptRulesOnEveryReceipt,
};
