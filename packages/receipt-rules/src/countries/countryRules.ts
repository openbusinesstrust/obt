/**
 * WHAT A COUNTRY GIVES THE RECEIPT CHECK. Each country with an annex (OBT Part 7) is one file here, `countries/<cc>.ts`,
 * that exports one `CountryRules`; `countries/index.ts` lists them. `receiptCheck.ts` runs the shared rules of Part 3 and
 * calls every country the same way, so two sessions that work on the rules of two countries change no source file in common.
 * (The made files, the checker's rules bundle and the landing pages, change with every rule: they are built again, never
 * merged by hand.)
 *
 * The four moments, in the order the check runs them:
 *   beforeTheAnnexes  on every receipt, before the governing State's own rules (Portugal's fuel chain: a sale is then
 *                     refused for its own reason first)
 *   whenItGoverns     on a receipt this State governs (`governing_state`, OBT-RCP-4-02): its document rules
 *   onWithholding     on a withholding that this State's block or a payer in this State rules (OBT-RCP-5.6-05)
 *   onEveryReceipt    on every receipt, whatever State governs it (OBT-RCP-4-04): the place rules and the form of its articles
 */
import type { InForm } from '../formGate.js';
import type { NationalLawRefForm } from '../lawEntryRef.js';
import type { Claims, Decision, ReceiptAnnex } from '../receiptCommon.js';

/**
 * What a rule reads and how it refuses. A rule reads a member only in its form (`inForm`, OBT-RCP-5.1-12). A country's file
 * names its own block in `C` and `D`: the shared types hold no country's block.
 */
export interface RuleInput<C extends Claims = Claims, D extends Decision = Decision> {
  claims: C;
  /** `governing_state`, when it is in its form. */
  governing: string | undefined;
  decisions: D[];
  inForm: InForm;
  /** Refuses the receipt: the id of the annex's rule, and why in words. */
  fail: (id: string, text: string) => void;
}

export interface CountryRules {
  /** The annex, machine-readable: the byte-equal copy of the spec's file in `data/`. */
  annex: ReceiptAnnex;
  /** The State's written form for the place of a `law` entry's `ref` (OBT-RCP-5.5-37; Part 10 OBT-REF-7-03, 7-04). */
  lawRefForm: NationalLawRefForm;
  /**
   * The year the keeping period counts from (OBT-RCP-5.2-05). A country that leaves this out takes the document's year.
   * It answers undefined when the year is not known: the rule is then silent.
   */
  keepingYear?: (doc: NonNullable<Claims['document']>, inForm: InForm) => number | undefined;
  beforeTheAnnexes?: (input: RuleInput) => void;
  whenItGoverns: (input: RuleInput) => void;
  onWithholding: (input: RuleInput) => void;
  onEveryReceipt: (input: RuleInput) => void;
}
