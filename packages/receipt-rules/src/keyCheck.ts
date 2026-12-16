/**
 * The Business Key's data rules (OBT Part 1): the JSON Schema of Annex A.1 (data/business-key-v0.schema.json), then
 * the rules of clause 5 and Annex A.3 that a schema cannot state, each failure named by its rule. It reads the claims
 * after disclosure processing: a member the holder did not disclose is absent, and an absent member states nothing
 * (OBT-KEY-5.1-03). A holder discloses a member and its `checked` entry together, and the volume fact with its period
 * (6.2-04): shown apart, the check refuses them (5.5-01, 5.4-07).
 *
 * `issued: true` is the issuer's own check of its full claims, every disclosure in place: then the members Part 1 marks
 * M are there too (`business.name` 5.3-03), and `business.tax_id` where the business's country has an annex for keys
 * (5.3-04); for a business of a State with none, at least one EU identifier: `vat_id`, `euid` or `lei` (4-10).
 *
 * `issued: true` also asks for the VAT number with the VIES fact (5.3-05).
 *
 * It checks the claims only. The seal, its chain and its revocation, the disclosures' digests, paths and counts, the
 * type metadata, the status, the dates against now, the key binding and duplicate member names are steps of Part 1
 * clause 8.2 that a checker takes with the signed key. Dates are UTC (5.1-04): `as_of` is the UTC date of the check, a
 * year is a UTC calendar year. A rule reads a member only in its form (5.1-05): a country that is not an ISO code is
 * refused by the schema alone, and a source 5.5-04 refuses is not paired with its evidence kind.
 */
// The schema's data (its country list); its compile is its own module, which a browser build swaps for the schema
// compiled ahead of time (keySchemaValidator.ts).
import schema from './data/business-key-v0.schema.json' with { type: 'json' };
import { formGateOf, pointerPart } from './formGate.js';
import { keySchemaValidator } from './keySchemaValidator.js';
import { say } from './shownValue.js';
import { listedFailures, tooLargeToRead } from './claimSize.js';

export { keySchemaValidator };

export interface KeyCheckResult { ok: boolean; failures: string[] }
export interface KeyCheckOptions {
  /** The issuer's check of its full claims (every disclosure in place): the M members must be there. */
  issued?: boolean;
}

const DAY = 86_400;
/** OBT-KEY-5.2-04: `exp` at most 366 days after `iat`. */
export const KEY_MAX_DAYS = 366;
/** OBT-KEY-5.2-07 (as Part 3): a rev_id is at most 64 bits. */
const REV_ID_MAX = (1n << 64n) - 1n;

/**
 * The prefix a country's tax identifier carries (4-04): its ISO code, except Greece, which writes EL (as VIES does).
 * A Northern Ireland VAT number carries XI; its business's country is GB.
 */
export function taxPrefixesOf(country: string): readonly string[] {
  return country === 'GR' ? ['EL'] : [country];
}

/** OBT-KEY-5.3-01: ISO 3166-1 alpha-2, the schema's list (Annex A.1). A rule that reads the country reads only one of these. */
const ISO_COUNTRIES: ReadonlySet<string> = new Set((schema as { $defs: { isoCountry: { enum: string[] } } }).$defs.isoCountry.enum);
/** BRIS connects the registers of the EU Member States and of Iceland, Liechtenstein and Norway (5.3-06, 5.5-04). */
export const BRIS_COUNTRIES: ReadonlySet<string> = new Set([
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT',
  'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK', 'IS', 'LI', 'NO',
]);

/** Part 7 OBT-PT-6-01 (and each later country annex): the national source codes a key may name, per country. A country
 * listed here has an annex for keys: its businesses' keys carry `business.tax_id` (5.3-04); any other's carry none, and
 * stand on an EU identifier (4-10; Part 7 OBT-ANX-6-02). */
export const KEY_NATIONAL_SOURCES: Readonly<Record<string, readonly string[]>> = { PT: ['PT-AT'] };
/** Part 7 OBT-PT-6-02: the countries whose company register number is the company's tax number, so BRIS backs `tax_id`. */
export const KEY_REGISTER_NUMBER_IS_TAX_ID: ReadonlySet<string> = new Set(['PT']);
/** Part 7 OBT-PT-6-02: the register's EUID code of those countries; a company's EUID is it, a full stop and its tax number. */
export const KEY_REGISTER_EUID_CODE: Readonly<Record<string, string>> = { PT: 'PTIRNMJ' };
/** Part 7 OBT-PT-6-03: the countries where a key states `company` only from the company's register (BRIS), never from the tax authority. */
export const KEY_COMPANY_FORM_FROM_REGISTER: ReadonlySet<string> = new Set(['PT']);

/** A path of `checked`: a member of `business` or `facts`. */
type Path = `business.${string}` | `facts.${string}`;
/** Annex A.2's source codes; `national` is a national code of the country annex of `business.country`. */
export type KeySource = 'national' | 'VIES' | 'GLEIF' | 'BRIS' | 'issuer_kyc' | 'issuer_ledger' | 'eudi_wallet_pid';
/** Annex A.2: the evidence kinds each source gives (5.5-05). */
export const KEY_SOURCE_KINDS: Readonly<Record<KeySource, readonly string[]>> = {
  national: ['tax-register', 'tax-portal-login'], VIES: ['vies'], GLEIF: ['lei'], BRIS: ['business-register'],
  issuer_kyc: ['kyc'], eudi_wallet_pid: ['kyc'], issuer_ledger: ['ledger'],
};

/**
 * Annex A.3, one profile per fact or identifier: its sources, its freshness in whole UTC days before the UTC date of
 * `iat` (`period_closed`: the check is after the end of `volume_period`), and the evidence kinds it keeps.
 * `companyOnly`: BRIS and the business register back the member only for a company (a sole trader is in no business
 * register, 4.4); `taxNumberRegister`: BRIS backs it only where Part 7 says the register number is the tax number.
 */
interface Profile { sources: readonly KeySource[]; freshDays: number | 'period_closed'; evidence: readonly string[]; companyOnly?: true; taxNumberRegister?: true }
const COUNTRY: Profile = { sources: ['national', 'BRIS'], freshDays: 90, evidence: ['tax-portal-login', 'business-register'], companyOnly: true };
const NAME: Profile = { sources: ['national', 'BRIS'], freshDays: 90, evidence: ['tax-register', 'tax-portal-login', 'business-register'], companyOnly: true };
export const KEY_FACT_PROFILES: Readonly<Record<Path, Profile>> = {
  'business.country': COUNTRY,
  'business.tax_id': { ...COUNTRY, taxNumberRegister: true },
  'business.name': NAME,
  'business.legal_form': NAME,
  'business.vat_id': { sources: ['VIES'], freshDays: 1, evidence: ['vies'] },
  'business.euid': { sources: ['BRIS'], freshDays: 90, evidence: ['business-register'] },
  'business.lei': { sources: ['GLEIF'], freshDays: 30, evidence: ['lei'] },
  'facts.vat_number_valid': { sources: ['VIES'], freshDays: 1, evidence: ['vies'] },
  'facts.vat_scheme': { sources: ['national'], freshDays: 30, evidence: ['tax-register'] },
  'facts.activity_registered_at_least_years': { sources: ['national'], freshDays: 30, evidence: ['tax-register'] },
  'facts.holder_identity_assurance': { sources: ['issuer_kyc', 'eudi_wallet_pid'], freshDays: 365, evidence: ['kyc'] },
  'facts.tax_portal_access_proven': { sources: ['national'], freshDays: 90, evidence: ['tax-portal-login'] },
  'facts.invoiced_net_at_least_eur': { sources: ['issuer_ledger'], freshDays: 'period_closed', evidence: ['ledger'] },
  'facts.volume_period': { sources: ['issuer_ledger'], freshDays: 'period_closed', evidence: ['ledger'] },
};

/**
 * OBT-KEY-5.3-03, what a portable pattern cannot say: at least one letter or digit (General Category L or N); no code
 * point of General Category Cc, Cf, Co, Cs (a lone surrogate), Zl or Zp, no Default_Ignorable_Code_Point (variation
 * selectors, the Hangul fillers, the combining grapheme joiner) and no noncharacter, in any plane; but U+200C and
 * U+200D (the joiners some scripts write names with), each between two characters that are not joiners.
 */
export function nameHasForbiddenCharacter(name: string): boolean {
  const chars = [...name];
  if (!chars.some((ch) => LETTER_OR_DIGIT.test(ch))) return true;
  return chars.some((ch, i) => {
    const cp = ch.codePointAt(0)!;
    if (isJoiner(ch)) return i === 0 || i === chars.length - 1 || isJoiner(chars[i - 1]!) || isJoiner(chars[i + 1]!);
    return FORBIDDEN_CATEGORY.test(ch) || DEFAULT_IGNORABLE.test(ch) || (cp >= 0xfdd0 && cp <= 0xfdef) || (cp & 0xfffe) === 0xfffe;
  });
}
const isJoiner = (ch: string): boolean => ch === '\u200c' || ch === '\u200d';
const LETTER_OR_DIGIT = /^[\p{L}\p{N}]$/u;
const FORBIDDEN_CATEGORY = /^[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}]$/u;
const DEFAULT_IGNORABLE = /^\p{Default_Ignorable_Code_Point}$/u;
const EVIDENCE_TYPE = /^https:\/\/openbusinesstrust\.eu\/evidence\/([a-z-]+)\/v0$/;
const NATIONAL_SOURCE = /^([A-Z]{2})-[A-Z]{2,10}$/;

/** ISO 7064 MOD 97-10 over an LEI: letters as 10 to 35, the whole number mod 97 is 1 (ISO 17442-1). */
export function leiCheckDigitsRight(lei: string): boolean {
  if (!/^[0-9A-Z]{18}[0-9]{2}$/.test(lei)) return false;
  let rest = 0;
  for (const ch of lei) {
    const v = ch >= 'A' ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of v) rest = (rest * 10 + Number(d)) % 97;
  }
  return rest === 1;
}

/** A real calendar date `YYYY-MM-DD` (Part 3 OBT-RCP-5.1-07): it reads back as itself. */
export function isRealDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === s;
}

/** Whole days from `from` to `to`, both real `YYYY-MM-DD` dates (UTC). */
const daysBetween = (from: string, to: string): number => (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / (DAY * 1000);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const own = (o: Obj, k: string): unknown => (Object.hasOwn(o, k) ? o[k] : undefined);

/** The names Annex A.1 defines at the top level of a key's claims (5.1-06): every other member is `obt`'s. */
const KEY_TOP_NAMES: ReadonlySet<string> = new Set(Object.keys(schema.properties).filter((name) => name !== 'obt'));

export function checkKeyClaims(input: unknown, options: KeyCheckOptions = {}): KeyCheckResult {
  const tooLarge = tooLargeToRead(input);
  if (tooLarge !== null) return { ok: false, failures: [tooLarge] };
  const validate = keySchemaValidator();
  // As the receipt check: the schema's own code never ends the check with an error.
  let inSchema: boolean;
  try {
    inSchema = validate(input);
  } catch {
    return { ok: false, failures: ['OBT-KEY-5.1-01: the claims cannot be read by the schema'] };
  }
  // 5.1-05 (Part 3 OBT-RCP-5.1-12, by 5.1-01): a rule reads a member only in its form, by the gate the receipt check
  // shares (formGate.ts). The claims as signed, in two levels (5.1-06), are read by the rules below as one flat object;
  // a member that sits only at the other level is out of its form, and never takes the place of the member at its own.
  const gate = formGateOf(input, inSchema ? null : validate.errors, KEY_TOP_NAMES);
  const failures: string[] = [...gate.schemaFailures];
  try {
    keyRules(gate.claims, options, gate.inForm, gate.refuse, (id, text) => failures.push(`${id}: ${text}`));
  } catch {
    failures.push('OBT-KEY-5.1-01: the claims cannot be read past the schema'); // fixed words: never the engine's message (it names the bundle's own code)
  }
  return { ok: failures.length === 0, failures: listedFailures(failures) };
}

/** The members the schema defines: an unknown member is the schema's to refuse (5.1-02), never counted here. */
const KNOWN = new Set(Object.keys(KEY_FACT_PROFILES));

function keyRules(claims: Obj, options: KeyCheckOptions, inForm: (pointer: string) => boolean, refuse: (pointer: string) => void, fail: (id: string, text: string) => void): void {
  const business = isObj(claims.business) ? claims.business : {};
  const facts = isObj(claims.facts) ? claims.facts : {};
  const checked = isObj(claims.checked) ? claims.checked : {};

  // 5.1-04: the frame's numeric dates are whole seconds from 0 to the last second of the year 9999 (Annex A.1's
  // `numericDate`); a date out of that is the schema's to refuse, and out of its form no rule here reads it. Then the
  // day of iat, UTC.
  const iat = typeof claims.iat === 'number' && inForm('/iat') ? claims.iat : undefined;
  const iatDay = iat === undefined ? undefined : new Date(iat * 1000).toISOString().slice(0, 10);

  // 5.2-03 and 5.2-04: the frame's dates.
  if (iat !== undefined && claims.nbf !== undefined && inForm('/nbf') && claims.nbf !== iat) fail('OBT-KEY-5.2-03', 'nbf must equal iat');
  if (iat !== undefined && typeof claims.exp === 'number' && inForm('/exp')) {
    if (claims.exp <= iat) fail('OBT-KEY-5.2-04', 'exp is not after iat');
    else if (claims.exp - iat > KEY_MAX_DAYS * DAY) fail('OBT-KEY-5.2-04', say`exp is more than ${KEY_MAX_DAYS} days after iat`);
  }
  // 5.2-07: at most 64 bits.
  if (typeof claims.rev_id === 'string' && inForm('/rev_id') && BigInt(claims.rev_id) > REV_ID_MAX) {
    fail('OBT-KEY-5.2-07', 'rev_id is more than 64 bits');
  }

  // 5.1-05: a rule reads a member only in its form. So the country is read only when it is one of the ISO list (5.3-01).
  const country = typeof business.country === 'string' && inForm('/business/country') && ISO_COUNTRIES.has(business.country) ? business.country : undefined;
  // The legal form in its form, or unknown: a rule that needs it does not read an unknown one.
  const legalForm = typeof business.legal_form === 'string' && inForm('/business/legal_form') ? business.legal_form : undefined;
  const company = legalForm === 'company';
  const notCompany = legalForm !== undefined && !company;
  const has = (member: string): boolean => business[member] !== undefined && inForm(`/business/${member}`);
  // A member is read as absent only where its place is in its form (Part 3 OBT-RCP-5.1-12, by 5.1-01): of a `business`
  // or `facts` that must be there and is not, has another type or sits only at the other level, no member is absent.
  const lacks = (o: Obj, at: string, member: string): boolean => o[member] === undefined && inForm(`${at}/${member}`);
  // 5.3-01: the tax identifier of the business's country (Greece writes EL).
  if (country && has('tax_id') && !taxPrefixesOf(country).includes(String(business.tax_id).slice(0, 2))) {
    fail('OBT-KEY-5.3-01', say`business.tax_id is ${String(business.tax_id).slice(0, 2)}'s, business.country is ${country}`);
  }
  // 5.3-03, 5.3-04 and 5.3-05 in the issued key: the members a holder may hide, but an issued key always has.
  if (options.issued) {
    if (lacks(business, '/business', 'name')) fail('OBT-KEY-5.3-03', 'the issued key has no business.name');
    // 5.3-04 and 4-10: the national tax identifier where an annex names a source that checks it; with no annex, no
    // source of Annex A.2 can (5.5-04), so the key stands on an identifier of an EU source instead.
    if (country !== undefined && Object.hasOwn(KEY_NATIONAL_SOURCES, country)) {
      if (lacks(business, '/business', 'tax_id')) fail('OBT-KEY-5.3-04', 'the issued key has no business.tax_id');
    } else if (country !== undefined && lacks(business, '/business', 'vat_id') && lacks(business, '/business', 'euid') && lacks(business, '/business', 'lei')) {
      fail('OBT-KEY-4-10', say`the issued key of a business of ${country}, a State with no annex for keys, has no business.vat_id, business.euid or business.lei`);
    }
    if (facts.vat_number_valid !== undefined && inForm('/facts/vat_number_valid') && lacks(business, '/business', 'vat_id')) fail('OBT-KEY-5.3-05', 'the issued key states facts.vat_number_valid without business.vat_id');
  }
  // 5.3-03: the name in Unicode NFC, with no character the rule refuses (the pattern names the rest).
  if (typeof business.name === 'string' && inForm('/business/name') && (nameHasForbiddenCharacter(business.name) || business.name.normalize('NFC') !== business.name)) {
    fail('OBT-KEY-5.3-03', 'business.name is not in Unicode NFC, has no letter or digit, or holds a code point the rule refuses (a control, format, private-use, separator, default-ignorable or noncharacter code point, or a joiner at an end or beside a joiner)');
  }
  // 5.3-05: a VAT number only with the fact that VIES confirmed it (a fact of another value is the schema's, 5.4-01).
  // The fact may stand without the number: the number is disclosable, the fact is not.
  if (has('vat_id') && lacks(facts, '/facts', 'vat_number_valid')) fail('OBT-KEY-5.3-05', 'business.vat_id without facts.vat_number_valid');
  // 5.3-06: an EUID only for a company, from its own State's register. (That BRIS connects the State's registers is
  // 5.5-04's, on the EUID's source.)
  if (has('euid') && legalForm !== undefined) {
    if (!company) fail('OBT-KEY-5.3-06', say`an EUID with legal_form ${String(business.legal_form)}`);
    else if (country && !taxPrefixesOf(country).concat(country).includes(String(business.euid).slice(0, 2))) {
      fail('OBT-KEY-5.3-06', say`the EUID is of ${String(business.euid).slice(0, 2)}, business.country is ${country}`);
    }
  }
  // Part 7 OBT-PT-6-02 (and each later annex that says so): where the register number is the tax number, a company's
  // EUID is the register's code, a full stop and that number: its own `tax_id` when the key shows it.
  const euidCode = country ? KEY_REGISTER_EUID_CODE[country] : undefined;
  // An EUID of another State's register is 5.3-06's.
  if (has('euid') && inForm('/business/euid') && company && euidCode && KEY_REGISTER_NUMBER_IS_TAX_ID.has(country as string)
    && String(business.euid).startsWith(country as string)) {
    const euid = String(business.euid);
    const number = has('tax_id') && typeof business.tax_id === 'string' && business.tax_id.startsWith(country as string) ? business.tax_id.slice(2) : null;
    if (!new RegExp(`^${euidCode}\\.\\d{9}$`).test(euid)) fail('OBT-PT-6-02', say`the EUID ${euid} is not ${euidCode}, a full stop and a nine-digit NIPC`);
    else if (number !== null && euid !== `${euidCode}.${number}`) fail('OBT-PT-6-02', say`the EUID ${euid} does not name the company's own NIPC (${number})`);
  }
  // 5.3-07: the LEI's check digits.
  if (has('lei') && !leiCheckDigitsRight(String(business.lei))) fail('OBT-KEY-5.3-07', say`the LEI ${business.lei} fails its check digits (ISO 7064 MOD 97-10)`);

  // 5.4-07: the volume fact and its period together; the period a calendar year closed at iat (UTC).
  if (inForm('/facts/invoiced_net_at_least_eur') && inForm('/facts/volume_period')
    && (facts.invoiced_net_at_least_eur === undefined) !== (facts.volume_period === undefined)) {
    fail('OBT-KEY-5.4-07', 'facts.invoiced_net_at_least_eur and facts.volume_period go together');
  }
  const volumeYear = typeof facts.volume_period === 'string' && inForm('/facts/volume_period') ? facts.volume_period : undefined;
  const periodClosed = volumeYear !== undefined && iatDay !== undefined && Number(volumeYear) < Number(iatDay.slice(0, 4));
  if (volumeYear !== undefined && iatDay !== undefined && !periodClosed) fail('OBT-KEY-5.4-07', say`volume_period ${volumeYear} is not a closed year at iat`);

  // 5.1-04: the date of each check is a real calendar date. A date that no calendar holds is out of its form (Part 3
  // OBT-RCP-5.1-12, by 5.1-01), and so is its entry: no later rule reads either (5.5-01 and 5.5-02 below).
  for (const p of Object.keys(checked)) {
    const entry = own(checked, p);
    if (!Object.hasOwn(KEY_FACT_PROFILES, p) || !isObj(entry)) continue;
    const at = `/checked/${pointerPart(p)}/as_of`;
    if (typeof entry.as_of === 'string' && inForm(at) && !isRealDate(entry.as_of)) {
      fail('OBT-KEY-5.1-04', say`${p}: as_of ${entry.as_of} is not a real date`);
      refuse(at);
    }
  }

  // 5.5-01: one checked entry per stated member, and no other.
  const stated = new Set<string>([
    ...Object.keys(business).map((k) => `business.${k}`), ...Object.keys(facts).map((k) => `facts.${k}`),
  ].filter((p) => KNOWN.has(p)));
  // A stated member out of its form is its form's alone (5.1-05). `checked` is an object, so an entry is read at its own
  // place (Part 3 OBT-RCP-5.1-12): an entry is absent only where its place is in its form, an entry out of its form is
  // not read, and a member is "not stated" only where its place is in its form.
  const placeOf = (p: string): string => `/${p.replace('.', '/')}`;
  const entryAt = (p: string): string => `/checked/${pointerPart(p)}`;
  for (const p of stated) if (inForm(placeOf(p)) && lacks(checked, '/checked', p) && inForm(entryAt(p))) fail('OBT-KEY-5.5-01', say`${p} has no entry in checked`);
  for (const p of Object.keys(checked)) if (KNOWN.has(p) && !stated.has(p) && inForm(placeOf(p)) && inForm(entryAt(p))) fail('OBT-KEY-5.5-01', say`checked names ${p}, which the key does not state`);

  // 5.5-02, 5.5-04, 5.5-05 and 5.6-02: each entry's date, source, evidence and checker, by its profile.
  const issuer = typeof claims.iss_reg_id === 'string' && inForm('/iss_reg_id') ? claims.iss_reg_id : undefined;
  const checkers = new Set<string>();
  for (const p of Object.keys(checked)) {
    const profile = Object.hasOwn(KEY_FACT_PROFILES, p) ? KEY_FACT_PROFILES[p as Path] : undefined;
    const entry = own(checked, p);
    if (!profile || !isObj(entry)) continue;
    const at = `/checked/${p}`;
    // A date 5.1-04 refused above is out of its form here.
    const asOf = typeof entry.as_of === 'string' && inForm(`${at}/as_of`) ? entry.as_of : undefined;
    if (asOf !== undefined && iatDay) {
      if (asOf > iatDay) fail('OBT-KEY-5.5-02', say`${p}: as_of ${asOf} is after the day of iat`);
      else if (profile.freshDays === 'period_closed') {
        if (periodClosed && asOf <= `${volumeYear}-12-31`) fail('OBT-KEY-5.5-02', say`${p}: as_of ${asOf} is not after volume_period ${volumeYear}`);
      } else if (daysBetween(asOf, iatDay) > profile.freshDays) {
        fail('OBT-KEY-5.5-02', say`${p}: as_of ${asOf} is more than ${profile.freshDays} day${profile.freshDays === 1 ? '' : 's'} before the day of iat`);
      }
    }
    // 5.5-04: a source its profile names, for this business. The source's class: a national code, or the code itself.
    const source = typeof entry.source === 'string' && inForm(`${at}/source`) ? entry.source : undefined;
    const national = source ? NATIONAL_SOURCE.exec(source) : null;
    const sourceClass = (national ? 'national' : source) as KeySource | undefined;
    let sourceFits = false;
    if (source && sourceClass) {
      const fits = profile.sources.includes(sourceClass) && (national
        ? country !== undefined && national[1] === country && (KEY_NATIONAL_SOURCES[country] ?? []).includes(source)
        : sourceClass !== 'BRIS' || ((!profile.companyOnly || !notCompany)
          && (country === undefined || BRIS_COUNTRIES.has(country))
          && (!profile.taxNumberRegister || country === undefined || KEY_REGISTER_NUMBER_IS_TAX_ID.has(country))));
      sourceFits = fits;
      // A national code read with no country in its form is the country's rule alone (5.1-05).
      if (!fits && !(national && country === undefined)) {
        fail('OBT-KEY-5.5-04', say`${p}: source ${source} is not one its profile names for this business (${profile.sources.join(', ')})`);
      }
      // Part 7 OBT-PT-6-03: the first digit of a tax number does not tell a company from an association, so `company`
      // comes from the register only (a source 5.5-04 refuses is that rule's alone).
      if (fits && p === 'business.legal_form' && legalForm === 'company' && sourceClass !== 'BRIS'
        && country !== undefined && KEY_COMPANY_FORM_FROM_REGISTER.has(country)) {
        fail('OBT-PT-6-03', say`${p}: a company's form in ${country} comes from its register (BRIS), not ${source}`);
      }
    }
    // 5.5-05: an evidence kind its profile keeps, for this business, and one its source gives (Annex A.2). A source
    // 5.5-04 refuses is that rule's alone: its kinds are not read (5.1-05).
    const evidence = isObj(entry.evidence) ? entry.evidence : undefined;
    if (evidence) {
      const kind = typeof evidence.type === 'string' && inForm(`${at}/evidence/type`) ? EVIDENCE_TYPE.exec(evidence.type)?.[1] : undefined;
      const sourceGives = sourceFits && sourceClass && Object.hasOwn(KEY_SOURCE_KINDS, sourceClass) ? KEY_SOURCE_KINDS[sourceClass] : undefined;
      if (kind && (!profile.evidence.includes(kind) || (profile.companyOnly && kind === 'business-register' && notCompany))) {
        fail('OBT-KEY-5.5-05', say`${p}: evidence of kind ${kind}, its profile keeps ${profile.evidence.join(' or ')} for this business`);
      } else if (kind && sourceGives && !sourceGives.includes(kind)) {
        fail('OBT-KEY-5.5-05', say`${p}: evidence of kind ${kind} from source ${source}, which gives ${sourceGives.join(' or ')}`);
      }
      if (typeof evidence.by === 'string' && inForm(`${at}/evidence/by`)) {
        checkers.add(evidence.by);
        if (issuer && evidence.by !== issuer) fail('OBT-KEY-5.6-02', say`${p}: checked by ${evidence.by}, not the issuer ${issuer}`);
      }
    }
  }
  // 5.6-02: one checker, the issuer, even when a qualified seal leaves iss_reg_id out (clause 8.2 compares it with the seal).
  if (!issuer && checkers.size > 1) fail('OBT-KEY-5.6-02', say`the checks name ${checkers.size} checkers; in version 0 all are the issuer`);
}
