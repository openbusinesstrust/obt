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
import stepSchema from './data/deal-step-v0.schema.json' with { type: 'json' };
import { stepSchemaValidator } from './stepSchemaValidator.js';
import { notAsSigned, ownMembersOf } from './members.js';
import { listedFailures, tooLargeToRead } from './claimSize.js';

export { stepSchemaValidator };

export interface StepCheckResult { ok: boolean; failures: string[] }

/** A step's payload once the schema passed: the members these rules read. */
interface StepPayload {
  kind: string; from: string; iat: number; to?: string; answers?: string; until?: number; sealed_until?: number;
  currency?: string; unit?: string;
  deliver_by?: number; terms_uri?: string; terms_name?: string; terms_version?: string; quantity?: string;
  unit_price?: string; amount?: string; cap?: string; payer?: string;
  payment_methods?: Array<{ means: string; asset?: string; pay_to?: string; account_salt?: string; account_digest?: string }>;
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

/**
 * 5.3-20: is the account (CAIP-10) on the chain that the asset (CAIP-19) names? The CAIP-2 chain of the one is the
 * CAIP-2 chain of the other. For a step's `pay_to`, and for the `refund_to` of a payment note (Part 11 clause 7.3).
 */
export function accountOnChainOf(asset: string, account: string): boolean {
  return account.split(':').slice(0, 2).join(':') === asset.split('/')[0];
}

/**
 * Each rule that a step breaks, as "<requirement id>: <what>", read on the step's members as one flat object
 * (stepMembersOf), once its payload as signed passed the schema. A payload as signed (with `obt`) is the caller's
 * error: a TypeError, never an answer of no problems.
 */
export function stepClaimProblems(p: StepPayload): string[] {
  notAsSigned(p, 'stepClaimProblems: p');
  const out: string[] = [];
  for (const m of DATES) if (m in p && !Number.isSafeInteger(p[m])) out.push(`5.1-04: ${m} is not a whole number a 64-bit integer holds`);
  if (Array.isArray(p.payment_methods)) {
    for (let i = 1; i < p.payment_methods.length; i += 1) {
      const a = p.payment_methods[i - 1]; const b = p.payment_methods[i];
      const order = MEANS_NUMBER[a.means] - MEANS_NUMBER[b.means] || compareBytes(a.asset ?? '', b.asset ?? '') || compareBytes(a.pay_to ?? '', b.pay_to ?? '')
        || compareBytes(a.account_digest ?? '', b.account_digest ?? ''); // version 1 (draft): `bank_transfer` entries in the order of the bytes of `account_digest`
      if (order >= 0) { out.push('5.1-07: payment_methods is not in its order, or holds an entry twice'); break; }
    }
    // 5.3-20, version 1 (draft): up to 4 `bank_transfer` entries, each for its own account (8.3-10); an entry that names
    // no account digest is the only `bank_transfer` entry of its step.
    const bank = p.payment_methods.filter((e) => e.means === 'bank_transfer');
    if (bank.length > 4) out.push('5.3-20: more than 4 bank_transfer entries');
    else if (bank.length > 1 && bank.some((e) => e.account_digest === undefined)) out.push('5.3-20: a bank_transfer entry with no account digest is not the only bank_transfer entry');
    // 8.3-10: the salt is "drawn anew for each entry". Two entries of one step with one salt are not.
    const salts = bank.map((e) => e.account_salt).filter((x) => x !== undefined);
    if (new Set(salts).size !== salts.length) out.push('8.3-10: two bank_transfer entries of the step carry one account_salt');
    // 5.3-20: a token's price is taken on the chain of its asset: the CAIP-2 chain of `pay_to` is the one `asset` names.
    for (const e of p.payment_methods) {
      if (e.asset !== undefined && e.pay_to !== undefined && !accountOnChainOf(e.asset, e.pay_to)) {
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

/**
 * The forms that a payment note (OBT Part 11 clause 7.3, version 1, draft) shares with a step, read from the ONE
 * schema of a step (`$defs` of data/deal-step-v0.schema.json), so that a note and a step never differ on them: Money
 * (5.1-05), a currency (5.3-13: its form, and the EN 16931 list of the edition), an asset and an account as 5.3-20
 * writes them (CAIP-19, CAIP-10), a key digest, a permit digest and a digest of a step.
 * A `$defs` entry is read by the keywords below and by no other. An entry with a keyword more makes this module fail
 * when it loads: a change of the schema cannot make a note pass in a form that a step refuses.
 */
type FormDef = { type?: string; pattern?: string; maxLength?: number; not?: { pattern?: string }; if?: { pattern?: string }; then?: { pattern?: string }; description?: string };
const FORM_KEYWORDS = ['type', 'pattern', 'maxLength', 'not', 'if', 'then', 'description'];
function formOf(name: string): (value: unknown) => boolean {
  const def = (stepSchema as unknown as { $defs: Record<string, FormDef | undefined> }).$defs[name];
  const inner = (x: { pattern?: string } | undefined): RegExp | null => {
    if (x === undefined) return null;
    if (Object.keys(x).length !== 1 || typeof x.pattern !== 'string') throw new Error(`the step schema's $defs.${name} has a form that this reader does not know`);
    return new RegExp(x.pattern, 'u');
  };
  if (def === undefined || def.type !== 'string' || typeof def.pattern !== 'string' || Object.keys(def).some((k) => !FORM_KEYWORDS.includes(k)) || (def.if === undefined) !== (def.then === undefined)) {
    throw new Error(`the step schema's $defs.${name} has a form that this reader does not know`);
  }
  const pattern = new RegExp(def.pattern, 'u'); const not = inner(def.not); const when = inner(def.if); const then = inner(def.then);
  const max = def.maxLength;
  // `maxLength` counts characters (code points), as JSON Schema does.
  return (value) => typeof value === 'string' && (max === undefined || [...value].length <= max) && pattern.test(value)
    && (not === null || !not.test(value)) && (when === null || then === null || !when.test(value) || then.test(value));
}
const STEP_FORMS: Record<string, (value: unknown) => boolean> = {
  money: formOf('money'),
  currency: ((form) => (value: unknown) => form(value) && CURRENCIES.has(value as string))(formOf('currency')),
  asset: formOf('caip19'),
  account: formOf('caip10'),
  keyDigest: formOf('keyDigest'),
  permitDigest: formOf('permitDigest'),
  digest: formOf('sha256Digest'),
};
export type StepForm = 'money' | 'currency' | 'asset' | 'account' | 'keyDigest' | 'permitDigest' | 'digest';
/** Is `value` in the form that a step has for it? A form that this function does not name is the caller's own error. */
export function stepFormHolds(form: StepForm, value: unknown): boolean {
  if (typeof form !== 'string' || !Object.hasOwn(STEP_FORMS, form)) throw new TypeError('stepFormHolds takes the name of a form: money, currency, asset, account, keyDigest, permitDigest, digest');
  return STEP_FORMS[form]!(value);
}

/**
 * A step's payload as signed, in its two levels (Part 0 clause 9.1: `iat` and `status` at the top, every other member in
 * `obt`), read as one flat object of its members, as the text names them. Only for a payload that passed the schema; a payload
 * with no object `obt` (an old flat form) is the caller's error.
 */
export function stepMembersOf(signed: { iat: number; status?: unknown; obt: Record<string, unknown> }): StepPayload {
  const own = ownMembersOf(signed, 'stepMembersOf: signed');
  return { ...own, iat: signed.iat, ...(signed.status !== undefined ? { status: signed.status } : {}) } as unknown as StepPayload;
}

/**
 * OBT-TRM-9-02: the schema of Annex E.1 on the payload as signed (both levels), then the rules of clause 5, 11-01,
 * 12-10 and 12-11 (one statement) a schema cannot state, on its members.
 */
export function checkStepClaims(payload: unknown): StepCheckResult {
  const tooLarge = tooLargeToRead(payload);
  if (tooLarge !== null) return { ok: false, failures: [tooLarge] };
  const validate = stepSchemaValidator();
  // As the receipt check: the schema's own code can end with an error on a hostile value (two entries `{"toString": 0}`
  // of a list that holds no two equal ones); the claims are then refused with fixed words, never the engine's message.
  let inSchema: boolean;
  try {
    inSchema = validate(payload);
  } catch {
    return { ok: false, failures: ['OBT-TRM-9-02: the claims cannot be read by the schema'] };
  }
  if (!inSchema) return { ok: false, failures: listedFailures((validate.errors ?? []).map((e) => `schema: ${e.instancePath || '/'} ${e.message}`)) };
  const failures = stepClaimProblems(stepMembersOf(payload as { iat: number; status?: unknown; obt: Record<string, unknown> }));
  return { ok: failures.length === 0, failures: listedFailures(failures) };
}
