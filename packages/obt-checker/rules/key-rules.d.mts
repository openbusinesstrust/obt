/** The Business Key's data rules (OBT Part 1: Annex A.1, clause 5, Annex A.3), bundled from the one module. */
export function checkKeyClaims(claims: unknown, options?: { issued?: boolean }): { ok: boolean; failures: string[] };
/** OBT-KEY-5.2-04: `exp` at most 366 days after `iat`. */
export const KEY_MAX_DAYS: 366;
/** The prefix a country's tax identifier carries (4-04): its ISO code, except Greece, which writes EL. */
export function taxPrefixesOf(country: string): readonly string[];
/** The States whose registers BRIS connects: the EU Member States, Iceland, Liechtenstein and Norway (5.3-06, 5.5-04). A copy: changing it changes no check. */
export const BRIS_COUNTRIES: ReadonlySet<string>;
/** Part 7 OBT-PT-6-01 (and each later country annex): the national source codes a key may name, per country. */
export const KEY_NATIONAL_SOURCES: Readonly<Record<string, readonly string[]>>;
/** Part 7 OBT-PT-6-02: the countries whose company register number is the company's tax number. A copy: changing it changes no check. */
export const KEY_REGISTER_NUMBER_IS_TAX_ID: ReadonlySet<string>;
/** Part 7 OBT-PT-6-02: the register's EUID code of those countries. */
export const KEY_REGISTER_EUID_CODE: Readonly<Record<string, string>>;
/** Part 7 OBT-PT-6-03: the countries where a key states `company` only from the company's register (BRIS). A copy: changing it changes no check. */
export const KEY_COMPANY_FORM_FROM_REGISTER: ReadonlySet<string>;
/** A source of a key's facts (Annex A.3). */
export type KeySource = 'national' | 'VIES' | 'GLEIF' | 'BRIS' | 'issuer_kyc' | 'issuer_ledger' | 'eudi_wallet_pid';
/** The evidence kinds each source may give (Annex A.3). */
export const KEY_SOURCE_KINDS: Readonly<Record<KeySource, readonly string[]>>;
/** Each fact's profile (Annex A.3): its sources, how fresh it must be, its evidence kinds. */
export const KEY_FACT_PROFILES: Readonly<Record<`business.${string}` | `facts.${string}`, Readonly<{ sources: readonly KeySource[]; freshDays: number | 'period_closed'; evidence: readonly string[]; companyOnly?: true; taxNumberRegister?: true }>>>;
/** OBT-KEY-5.3-03: whether a name holds a code point the rule refuses, or no letter or digit. */
export function nameHasForbiddenCharacter(name: string): boolean;
/** ISO 7064 MOD 97-10 over an LEI (ISO 17442-1): whether its check digits are right. */
export function leiCheckDigitsRight(lei: string): boolean;
/** A real calendar date `YYYY-MM-DD` (Part 3 OBT-RCP-5.1-07): it reads back as itself. */
export function isRealDate(s: string): boolean;
