/**
 * HOW THE RECEIPT'S VIEW WRITES AN AMOUNT AND A DATE: the host's choice, passed in (`receiptView.ts`). An issuer's page
 * passes its own money formatter, the one its other pages use; the OBT landing page passes `REFERENCE_RECEIPT_FORMAT`.
 * The first issuer's tests hold the reference equal to its own formatter, so a receipt reads the same on both pages.
 */
export interface ReceiptViewFormat {
  /** An amount with its cents, in the reader's locale: "€1,230.50" in en-US; "€1.230,50" in pt-PT, pt-BR and es. */
  money(amount: number, currency: string, locale: string): string;
  /** The locale a date is written in: English dates are written day first ("25 Nov 2026"), so `en-*` reads as en-GB. */
  dateLocale(locale: string): string;
}

const CURRENCY_SYMBOLS: Readonly<Record<string, string>> = { EUR: '€', USD: '$', GBP: '£' };

/** A currency's symbol: €, $ and £ by name; any other code by Intl's narrow symbol, or the code when Intl knows none. */
function currencySymbol(currency: string | null | undefined): string {
  const code = (currency || 'EUR').toUpperCase();
  if (Object.prototype.hasOwnProperty.call(CURRENCY_SYMBOLS, code)) return CURRENCY_SYMBOLS[code];
  try {
    const part = new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0)
      .find((p) => p.type === 'currency');
    return part?.value ?? code;
  } catch {
    return code;
  }
}

/**
 * The reference format: symbol first, dot-grouped in every locale but en-US, two decimals, by a fixed rule (never
 * toLocaleString, whose grouping differs between runtimes).
 */
export const REFERENCE_RECEIPT_FORMAT: ReceiptViewFormat = Object.freeze({
  money(amount: number, currency: string, locale: string): string {
    const cents = Math.round(Math.abs(amount) * 100);
    const groupSep = locale === 'en-US' ? ',' : '.';
    const decimalSep = locale === 'en-US' ? '.' : ',';
    const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+$)/g, groupSep);
    const fraction = String(cents % 100).padStart(2, '0');
    return `${amount < 0 ? '-' : ''}${currencySymbol(currency)}${whole}${decimalSep}${fraction}`;
  },
  dateLocale(locale: string): string {
    return locale === 'en' || locale.startsWith('en-') ? 'en-GB' : locale;
  },
});
