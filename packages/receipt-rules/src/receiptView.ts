/**
 * THE RECEIPT IN WORDS: the view of one receipt's claims that two pages show, an issuer's receipt address page
 * (rendered by its server) and the OBT checker page (rendered in a browser). One view, so both say the same.
 *
 * Browser-safe: Intl only, no Node module, no code of one country (the caller passes the time zone: a server the seller's
 * country's, a browser the viewer's), and the host's own way of writing an amount and a date
 * (`receiptViewFormat.ts`). Every value is escaped; every code the receipt carries is shown in words
 * (receiptPageWords.ts); no party is named (Part 3 clause 5.1). Its CSS is scoped to `.rv` and reads only the host's colour
 * tokens (--card --line --fg --muted --accent --ok-fg --ok-bg --bad-fg --bad-bg --warn-fg --warn-bg --grey-fg --grey-bg).
 */
import { escapeHtml } from './escapeHtml.js';
import { RECEIPT_ANNEXES } from './receiptCheck.js';
import { RECEIPT_PAGE_WORDS, testSetName, type PageLang, type ReceiptPageWords, type ReceiptStatusWord } from './receiptPageWords.js';
import { engineTestOf, type EngineListingEntry } from './engineTest.js';
import type { ReceiptViewFormat } from './receiptViewFormat.js';
import { notAsSigned } from './members.js';

/**
 * Any value as HTML text: the shared escapeHtml (& < > " '), so a value is safe in text and in a quoted attribute. The
 * receipt pages are public: every value a receipt or its words put into markup goes through this one function.
 */
export const escapeHtmlValue = (v: unknown): string => escapeHtml(v == null ? '' : String(v));

export const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
export const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);


function dayOf(isoDate: string, locale: string, f: ReceiptViewFormat): string {
  const at = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(at.getTime())) return isoDate;
  return new Intl.DateTimeFormat(f.dateLocale(locale), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(at);
}

function momentOf(at: Date, locale: string, f: ReceiptViewFormat, timeZone: string, zoneName = false): string {
  if (Number.isNaN(at.getTime())) return '';
  return new Intl.DateTimeFormat(f.dateLocale(locale), {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone,
    ...(zoneName ? { timeZoneName: 'short' as const } : {}),
  }).format(at);
}

function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

function rateOf(rate: string, locale: string): string {
  const n = Number(rate);
  return Number.isFinite(n) ? new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n) : rate;
}

const moneyOf = (amount: unknown, currency: string, locale: string, f: ReceiptViewFormat): string =>
  (typeof amount === 'string' && Number.isFinite(Number(amount)) ? f.money(Number(amount), currency, locale) : '');

const ELI = /^http:\/\/data\.europa\.eu\/eli\/(dir|reg|reg_impl|dec|dec_impl)\/([0-9]{4})\/([0-9]{1,5})\/(oj|[0-9]{4}-[0-9]{2}-[0-9]{2})$/;

function lawOf(entry: Record<string, unknown>, sellerCountry: string, w: ReceiptPageWords): string {
  const act = str(entry.act) ?? '';
  const reading = entry.reading === 'a_contrario' ? w.aContrario : null;
  const eli = ELI.exec(act);
  if (eli) {
    const [, kind, year, number] = eli;
    const href = `https://eur-lex.europa.eu/eli/${kind}/${year}/${number}/${eli[4]}`;
    return `<a href="${escapeHtmlValue(href)}" rel="noopener noreferrer">${escapeHtmlValue(w.euAct[kind as keyof ReceiptPageWords['euAct']])} ${escapeHtmlValue(year)}/${escapeHtmlValue(number)}</a>, ${escapeHtmlValue(w.art)} ${escapeHtmlValue(entry.article)}${reading ? ' ' + escapeHtmlValue(reading) : ''}`;
  }
  // A national act by its own country's annex (its code's prefix, `ES-LIVA`): a receipt that another State governs, or
  // an OSS supply, cites acts of a State that is not the seller's.
  const own = /^([A-Z]{2})-/.exec(act)?.[1];
  const name = (own !== undefined ? RECEIPT_ANNEXES[own]?.national_acts[act] : undefined) ?? RECEIPT_ANNEXES[sellerCountry]?.national_acts[act] ?? act;
  return `${escapeHtmlValue(name)}, ${escapeHtmlValue(w.art)} ${escapeHtmlValue(entry.article)}${reading ? ' ' + escapeHtmlValue(reading) : ''}`;
}

function linesOf(lines: unknown, w: ReceiptPageWords): string {
  if (lines === 'all' || !Array.isArray(lines)) return w.allLines;
  const list = lines
    .filter((r): r is [number, number] => Array.isArray(r) && r.length === 2)
    .map(([a, b]) => (a === b ? String(a) : `${a}-${b}`))
    .join(', ');
  return w.lines(list);
}

export { RECEIPT_VIEW_STYLE } from './receiptViewStyle.js';


export const SHIELD = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5 4.5-5"/></svg>';

/** One receipt to show: its status word (null: not read, so no badge), the seal's holder (from its certificate), its claims. */
export interface ReceiptView {
  status: ReceiptStatusWord | null;
  holder: string;
  /** The receipt's claims as one flat object: the top level and the members of `obt` (never the payload as signed). */
  claims: Record<string, unknown>;
}

/**
 * The receipt in words, inside an element of class `rv`: header, document, decisions, report and promise, footer.
 * `zoneName`: write each time with its zone (a browser shows the viewer's zone, which may not be the seller's);
 * `footer`: false where the host says what the page is (the checker page). `format`: how the host writes an amount and
 * a date (`REFERENCE_RECEIPT_FORMAT`, or an issuer's own). `engineListing`: the tested engine versions, the host's one
 * listing (`engineTest.ts`).
 */
export function renderReceiptBody(
  view: ReceiptView, lang: PageLang, locale: string, timeZone: string,
  opts: {
    format: ReceiptViewFormat; engineListing: readonly EngineListingEntry[];
    downloadHref?: string; stampHref?: string; zoneName?: boolean; footer?: boolean;
  },
): string {
  const f = opts.format;
  const w = RECEIPT_PAGE_WORDS[lang];
  // The claims as one flat object of members (a checker's answer reads them so); a payload as signed is the caller's
  // error, never a receipt drawn with no members (Part 0 clause 9.1).
  const c = notAsSigned(view.claims, 'renderReceiptBody: view.claims');
  const d = obj(c.document);
  const seller = obj(c.seller);
  const buyer = obj(c.buyer);
  const sellerCountry = str(seller.country) ?? '';
  const currency = str(d.currency) ?? 'EUR';
  const kind = w.kind[String(d.type) as keyof ReceiptPageWords['kind']] ?? '';
  const number = str(d.number) ?? '';
  const holder = view.holder;
  const sealedAt = typeof c.iat === 'number' ? momentOf(new Date(c.iat * 1000), locale, f, timeZone, opts.zoneName) : '';

  const supply = obj(d.supply_period);
  const when = [
    str(d.issue_date) ? w.issued(dayOf(String(d.issue_date), locale, f)) : null,
    str(d.supply_date) ? w.supplied(dayOf(String(d.supply_date), locale, f))
      : str(supply.start) && str(supply.end) ? w.suppliedPeriod(dayOf(String(supply.start), locale, f), dayOf(String(supply.end), locale, f)) : null,
  ].filter(Boolean).join(' · ');
  const preceding = Array.isArray(d.preceding) ? d.preceding.map(obj) : [];

  const documentRow = `<dt>${escapeHtmlValue(w.label.document)}</dt><dd><div>${escapeHtmlValue(kind)} ${escapeHtmlValue(number)}</div>`
    + (when ? `<div class="sub">${escapeHtmlValue(when)}</div>` : '')
    + preceding.map((p) => `<div class="sub">${escapeHtmlValue((d.type === 'payment_document' ? w.pays : w.corrects)(String(p.number ?? ''), dayOf(String(p.issue_date ?? ''), locale, f)))}</div>`).join('')
    + (Array.isArray(d.deal_steps) && d.deal_steps.length > 0 ? `<div class="sub">${escapeHtmlValue(w.dealSteps(d.deal_steps.length))}</div>` : '')
    + `<div class="amounts"><span>${escapeHtmlValue(w.amount.net)} ${escapeHtmlValue(moneyOf(d.net, currency, locale, f))}</span>`
    + `<span>${escapeHtmlValue(w.amount.vat)} ${escapeHtmlValue(moneyOf(d.vat, currency, locale, f))}</span>`
    + `<span><b>${escapeHtmlValue(w.amount.total)} ${escapeHtmlValue(moneyOf(d.gross, currency, locale, f))}</b></span></div></dd>`;

  const sellerRow = `<dt>${escapeHtmlValue(w.label.seller)}</dt><dd>${escapeHtmlValue(countryName(sellerCountry, locale))} · ${escapeHtmlValue(w.taxNumberHidden)}</dd>`;
  const proof = w.proof[String(buyer.business_proof) as keyof ReceiptPageWords['proof']];
  const buyerRow = `<dt>${escapeHtmlValue(w.label.buyer)}</dt><dd>${escapeHtmlValue(countryName(String(buyer.country ?? ''), locale))} · `
    + `${escapeHtmlValue(buyer.is_business === true ? w.buyerKind.business : w.buyerKind.consumer)}`
    + (buyer.is_business === true && proof ? `<div class="sub">${escapeHtmlValue(w.treatedAsBusiness(proof))}</div>` : '') + '</dd>';

  const decisions = (Array.isArray(c.decisions) ? c.decisions : []).map(obj);
  /** The engine that decided, and whether that exact version was tested against the OBT VAT test sets. */
  const engineLine = (engine: Record<string, unknown>): string => {
    const id = str(engine.id), version = str(engine.version);
    if (!id || !version) return '';
    const t = engineTestOf(engine, opts.engineListing);
    const tested = t.tested
      ? `${w.engine.tested(t.entry.level, t.entry.company, dayOf(t.entry.run_at.slice(0, 10), locale, f))}: ${t.entry.packs.map((p) => {
        const name = testSetName(w.engine.pack, p.pack, locale);
        const said = p.passed === p.cases ? w.engine.passes(name, p.version) : w.engine.part(name, p.version, p.passed, p.cases);
        return p.current === false ? `${said} ${w.engine.earlier}` : said;
      }).join(' · ')}`
      : w.engine.notTested;
    return `<div class="sub engine">${escapeHtmlValue(w.engine.name(id, version))} · ${escapeHtmlValue(tested)}</div>`;
  };
  const decisionRows = decisions.map((x) => {
    const place = obj(x.place_of_supply);
    const placeWords = [countryName(String(place.country ?? ''), locale), str(place.region) ? (w.region[String(place.region)] ?? '') : '']
      .filter(Boolean).join(', ');
    const rule = w.rule[String(place.rule) as keyof ReceiptPageWords['rule']] ?? '';
    const category = w.category[String(x.vat_category) as keyof ReceiptPageWords['category']];
    const who = w.liability[String(obj(x.liability).who) as keyof ReceiptPageWords['liability']] ?? '';
    const law = (Array.isArray(x.law) ? x.law : []).map((l) => `<li>${lawOf(obj(l), sellerCountry, w)}</li>`).join('');
    return `<dt>${escapeHtmlValue(w.label.decision)}</dt><dd><div><b>${escapeHtmlValue(category ? category(rateOf(String(x.rate ?? ''), locale)) : '')}</b> · ${escapeHtmlValue(linesOf(x.lines, w))}</div>`
      + `<div>${escapeHtmlValue(who)}</div><div class="sub">${escapeHtmlValue(w.placeOfSupply(placeWords))}${rule ? ` · ${escapeHtmlValue(rule)}` : ''}</div>`
      + engineLine(obj(x.engine))
      + (law ? `<details><summary>${escapeHtmlValue(w.label.law)}</summary><ul>${law}</ul></details>` : '') + '</dd>';
  }).join('');

  const wh = obj(c.withholding);
  const withholdingRow = c.withholding === undefined ? '' : `<dt>${escapeHtmlValue(w.label.withholding)}</dt><dd>${escapeHtmlValue(wh.applies === true
    ? w.withholdingApplies(rateOf(String(wh.rate ?? ''), locale), moneyOf(wh.base, currency, locale, f), moneyOf(wh.amount, currency, locale, f))
    : w.withholdingNone)}</dd>`;

  // One row per report (Part 3 clause 5.8: a list; from 1 July 2030 the EU digital reporting can stand beside the national one).
  const reportRow = (Array.isArray(c.report) ? c.report : []).map(obj).filter((r) => str(r.to) && str(r.time))
    .map((r) => `<dt>${escapeHtmlValue(w.label.taxAuthority)}</dt><dd>${escapeHtmlValue(w.reportAccepted(w.authority[String(r.to)] ?? String(r.to), momentOf(new Date(String(r.time)), locale, f, timeZone, opts.zoneName)))}</dd>`)
    .join('');
  const assurance = obj(c.assurance);
  const promise = w.promise[String(assurance.treatment) as keyof ReceiptPageWords['promise']] ?? (c.decisions === undefined ? w.noDecision : '');
  const terms = str(assurance.terms);
  const promiseRow = `<dt>${escapeHtmlValue(w.label.promise)}</dt><dd>${escapeHtmlValue(promise)}`
    + (terms && terms.startsWith('https://') ? ` <a href="${escapeHtmlValue(terms)}" rel="noopener noreferrer">${escapeHtmlValue(w.terms)}</a>` : '') + '</dd>';

  const stateLine = view.status === null || view.status === 'valid' ? '' : `<p class="state">${escapeHtmlValue(w.statusLine[view.status])}</p>`;
  const body = `<header><div><h1>${SHIELD}${escapeHtmlValue(w.title)}</h1><p class="sealed">${escapeHtmlValue(w.sealedBy(holder, sealedAt))}</p></div>`
    + (view.status === null ? '' : `<span class="badge ${escapeHtmlValue(view.status)}">${escapeHtmlValue(w.status[view.status])}</span>`) + `</header>${stateLine}`
    + `<section><dl>${documentRow}${sellerRow}${buyerRow}</dl></section>`
    + `<section><dl>${decisionRows}${withholdingRow}</dl></section>`
    + `<section><dl>${reportRow}${promiseRow}</dl></section>`
    + (opts.footer === false ? '' : `<footer><p>${escapeHtmlValue(w.receiptOnly)}</p>${opts.downloadHref ? `<a class="button" href="${escapeHtmlValue(opts.downloadHref)}">${escapeHtmlValue(w.download)}</a>` : ''}${opts.stampHref ? ` <a class="button" href="${escapeHtmlValue(opts.stampHref)}" download>${escapeHtmlValue(w.downloadStamp)}</a>` : ''}</footer>`);
  return body;
}
