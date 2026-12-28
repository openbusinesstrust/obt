/**
 * THE COUNTRIES THE RECEIPT CHECK KNOWS, one line each: a new country adds its import, its entry and its file. The order
 * is the order in which the check runs them, so a new country goes last.
 */
import type { NationalLawRefForm } from '../lawEntryRef.js';
import type { CountryRules } from './countryRules.js';
import { PT } from './pt.js';
import { ES } from './es.js';
import { DE } from './de.js';
import { FR } from './fr.js';

export const COUNTRIES: Readonly<Record<string, CountryRules>> = {
  PT,
  ES,
  DE,
  FR,
};

/** The form a `law` entry's `ref` is read with when its act is of no country here (an EU act, a code of no annex): Portugal's. */
export const LAW_REF_FORM_OF_OTHER_ACTS: NationalLawRefForm = PT.lawRefForm;
