/**
 * A deal step's data rules (OBT Part 11): the JSON Schema of Annex E.1 (data/deal-step-v0.schema.json), then the rules
 * of clause 5 (and 11-01, and the parts of 12-10 and 12-11 one statement shows) that a schema cannot state, for ONE
 * step, each failure named by its rule. Row 9-02 of the check of a step. The rules that need the step it answers are the
 * checker's (`checkStep`, rows 9-06 and later).
 *
 * `currency` (5.3-13) and `unit` (5.3-15) are read against the EN 16931 code lists of the edition
 * `STEP_CODE_LIST_EDITION`: data/en16931-code-lists.json (ISO 4217 as EN 16931 lists it, the receipt's file) and
 * data/en16931-units.json (UN/ECE Recommendations 20 and 21). The schema holds their form only.
 */
import codeListsJson from './data/en16931-code-lists.json' with { type: 'json' };
import unitsJson from './data/en16931-units.json' with { type: 'json' };
import { stepSchemaValidator } from './stepSchemaValidator.js';

export { stepSchemaValidator };

export interface StepCheckResult { ok: boolean; failures: string[] }

/** A step's payload once the schema passed: the members these rules read. */
interface StepPayload {
  kind: string; from: string; iat: number; to?: string; answers?: string; until?: number; sealed_until?: number;
  currency?: string; unit?: string;
  deliver_by?: number; terms_uri?: string; terms_name?: string; terms_version?: string; quantity?: string;
  unit_price?: string; amount?: string; cap?: string; payer?: string;
  payment_methods?: Array<{ means: string; asset?: string; pay_to?: string }>;
  settles?: string[]; period_start?: number; period_end?: number; total?: string; parts?: string[];
}

/** Annex E.2: the number of each payment means, the order of `payment_methods` (5.3-20). */
const MEANS_NUMBER: Record<string, number> = { card: 1, bank_transfer: 2, direct_debit: 3, token: 4 };
const DATES = ['until', 'iat', 'sealed_until', 'deliver_by', 'period_start', 'period_end'] as const;
/** Annex E.2: the order of the words of `settles` (5.3-31). */
const SETTLES_ORDER: readonly string[] = ['each_unit', 'before', 'after'];
const cents = (money: string): bigint => BigInt(money.replace('.', ''));
const utf8 = new TextEncoder();
/** The edition of the EN 16931 code lists a step's `currency` and `unit` are read against (Part 11 5.3-13, 5.3-15). */
export const STEP_CODE_LIST_EDITION = 'v17b';
const CURRENCIES = new Set((codeListsJson as Record<string, { currency: string[] }>)[STEP_CODE_LIST_EDITION].currency);
const UNITS = new Set((unitsJson as Record<string, string[]>)[STEP_CODE_LIST_EDITION]);

/** `quantity` times `unit_price` (six decimals each), rounded half up to two decimals (OBT-TRM-5.5-04). */
export function amountOf(quantity: string, unitPrice: string): string {
  const product = BigInt(quantity.replace('.', '')) * BigInt(unitPrice.replace('.', '')); // in 10^-12 units
  const cents = (product + 5_000_000_000n) / 10_000_000_000n;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

const compareBytes = (a: string, b: string): number => {
  const x = utf8.encode(a); const y = utf8.encode(b);
  for (let i = 0; i < Math.min(x.length, y.length); i += 1) if (x[i] !== y[i]) return x[i] - y[i];
  return x.length - y.length;
};

/** Each rule a payload that passed the schema breaks, as "<requirement id>: <what>". */
export function stepClaimProblems(p: StepPayload): string[] {
  const out: string[] = [];
  for (const m of DATES) if (m in p && !Number.isSafeInteger(p[m])) out.push(`5.1-04: ${m} is not a whole number a 64-bit integer holds`);
  if (Array.isArray(p.payment_methods)) {
    for (let i = 1; i < p.payment_methods.length; i += 1) {
      const a = p.payment_methods[i - 1]; const b = p.payment_methods[i];
      const order = MEANS_NUMBER[a.means] - MEANS_NUMBER[b.means] || compareBytes(a.asset ?? '', b.asset ?? '') || compareBytes(a.pay_to ?? '', b.pay_to ?? '');
      if (order >= 0) { out.push('5.1-07: payment_methods is not in its order, or holds an entry twice'); break; }
    }
    // 5.3-20: a token's price is taken on the chain of its asset: the CAIP-2 chain of `pay_to` is the one `asset` names.
    for (const e of p.payment_methods) {
      if (e.asset !== undefined && e.pay_to !== undefined && e.pay_to.split(':').slice(0, 2).join(':') !== e.asset.split('/')[0]) {
        out.push('5.3-20: pay_to is not on the chain of its asset'); break;
      }
    }
  }
  if (p.until !== undefined && !(p.until > p.iat)) out.push('5.1-09: until is not after iat');
  if (p.deliver_by !== undefined && !(p.deliver_by > p.iat)) out.push('5.1-09: deliver_by is not after iat');
  if (p.to !== undefined && p.to === p.from) out.push('5.3-05: to is from');
  if (p.currency !== undefined && !CURRENCIES.has(p.currency)) out.push(`5.3-13: currency ${p.currency} is not on the EN 16931 currency list (${STEP_CODE_LIST_EDITION})`);
  if (p.unit !== undefined && !UNITS.has(p.unit)) out.push(`5.3-15: unit ${p.unit} is not on the EN 16931 unit list (${STEP_CODE_LIST_EDITION})`);
  if (p.terms_uri !== undefined && utf8.encode(p.terms_uri).length > 2048) out.push('5.3-09: terms_uri is over 2048 bytes');
  for (const m of ['terms_name', 'terms_version'] as const) {
    const v = p[m];
    if (v === undefined) continue;
    const bytes = utf8.encode(v).length;
    if (v.normalize('NFC') !== v || bytes < 1 || bytes > 31 || /[\t\n\r]/.test(v) || v !== v.trim()) out.push(`5.3-10: ${m} is not one line of 1 to 31 bytes in Normalization Form C`);
  }
  if (p.kind === 'order') {
    if (p.quantity !== undefined && p.unit_price !== undefined && p.amount !== undefined && p.amount !== amountOf(p.quantity, p.unit_price)) out.push('5.5-04: amount is not quantity times unit_price');
    if (p.payer !== undefined && p.payer !== p.from) out.push('5.5-07: payer is not from');
    // 5.4 C4: only an order over a standing step with no unit price carries no price at all (5.5-05).
    if (p.answers === undefined && p.amount === undefined && p.cap === undefined) out.push('5.4 C4: an order that answers no step has one of the three forms');
  }
  // 5.1-07 with 5.3-35: the part digests in the order of the bytes of their strings, none twice.
  if (Array.isArray(p.parts) && p.parts.some((d, i) => i > 0 && compareBytes(p.parts![i - 1], d) >= 0)) {
    out.push('5.3-35: parts is not in the order of its bytes, or holds an entry twice');
  }
  if (Array.isArray(p.settles) && p.settles.some((w, i) => i > 0 && SETTLES_ORDER.indexOf(p.settles![i - 1]) >= SETTLES_ORDER.indexOf(w))) {
    out.push('5.3-31: settles is not in the order of Annex E.2');
  }
  // 12-10 and 12-11: a session's statement (a deliver with its period, 5.4 C9): a period that is not empty and that
  // ended when the statement was signed, an amount that is the units times the unit price, and a total of the
  // statements so far that holds this one.
  if (p.kind === 'deliver' && p.period_start !== undefined && p.period_end !== undefined) {
    if (!(p.period_start < p.period_end)) out.push('12-10: period_end is not after period_start');
    if (p.iat !== undefined && p.period_end > p.iat) out.push('12-11: period_end is after iat: a statement is signed once its period has ended');
    if (p.quantity !== undefined && p.unit_price !== undefined && p.amount !== undefined && p.amount !== amountOf(p.quantity, p.unit_price)) out.push('12-10: amount is not quantity times unit_price');
    if (p.amount !== undefined && p.total !== undefined && cents(p.total) < cents(p.amount)) out.push('12-10: total is below amount');
  }
  if (p.kind === 'request' && p.sealed_until !== undefined && p.until !== undefined && !(p.sealed_until < p.until)) out.push('11-01: sealed_until is not before until');
  return out;
}

/** OBT-TRM-9-02: the schema of Annex E.1, then the rules of clause 5, 11-01, 12-10 and 12-11 (one statement) a schema cannot state. */
export function checkStepClaims(payload: unknown): StepCheckResult {
  const validate = stepSchemaValidator();
  if (!validate(payload)) return { ok: false, failures: (validate.errors ?? []).map((e) => `schema: ${e.instancePath || '/'} ${e.message}`) };
  const failures = stepClaimProblems(payload as StepPayload);
  return { ok: failures.length === 0, failures };
}
