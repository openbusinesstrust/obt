// EXPERIMENTAL: May the buyer's software send a bank transfer of a deal to the payee account of this invoice (OBT-TRM-8.3-07)? See invoice.mjs.
/** @experimental */
export interface InvoiceMatchOptions {
  /** The claims of the invoice's receipt, from a checkReceipt whose verdict the caller took. */
  receipt?: { document?: { type?: string; number?: string; currency?: string; net?: string; vat?: string; gross?: string; /** The step digests the invoice names (Part 3 OBT-RCP-5.3-22). Read only when it is a list of texts. */ deal_steps?: string[] }; seller?: { tax_id?: string } };
  /** The claims of a Business Key, from a checkKey whose verdict the caller took, and its key digest. */
  key?: { business?: { tax_id?: string; vat_id?: string } };
  keyDigest?: string;
  /** The key digest of the deal's seller. */
  seller: string;
  /** Groups of key digests that the caller's record names as one business (OBT-TRM-8.7-06). Left out: none. */
  sameBusiness?: string[][];
  /** The step digest of the step that made the agreement. */
  agreement: string;
  /** The step with the agreed terms (OBT-TRM-8.3-02), by its members as ONE flat object (what `checkStep` answers in `payload`). The payload as signed is a TypeError. */
  terms: Record<string, unknown>;
  /**
   * What the caller read in BT-12 and BT-13 of the document (EN 16931): one text, or a list of the 1 to 2 texts. Leave it
   * out when it read none. When the receipt has `deal_steps`, a step digest here that the list leaves out is `names_differ`.
   */
  named?: string | string[];
  /** true when the caller read the invoice from the document whose binding to this receipt passed (Part 6 clause 5.2). Anything else: `not_bound`. */
  bound?: boolean;
  /** The key digest of the deal's buyer, and the claims and the key digest of the buyer's own Business Key: the receipt's buyer identifier, when it shows one, is held to them (OBT-TRM-8.3-09). */
  buyer?: string;
  buyerKey?: { business?: { tax_id?: string; vat_id?: string } };
  buyerKeyDigest?: string;
  /** true when the buyer's record holds an earlier transfer of the buyer to this account for this seller. */
  paidBefore?: boolean;
  /** true when bankPayTo (payTo.mjs) passed for the account: the agreed terms name it by its digest, in a step of the seller's holder key (OBT-TRM-8.3-10). */
  accountByHolder?: boolean;
}
/** @experimental */
export type InvoiceCode = 'ok' | 'no_receipt' | 'not_bound' | 'no_key' | 'key_of_another' | 'nothing_to_pay' | 'names_no_agreement' | 'names_differ' | 'names_another'
  | 'seller_id_hidden' | 'key_id_hidden' | 'invoice_not_of_seller' | 'invoice_not_to_buyer' | 'wrong_currency';
/** @experimental */
export type InvoiceMatchResult =
  | { ok: true; code: 'ok'; document: { type: string; number?: string; currency?: string; net?: string; vat?: string; gross?: string };
    /** Why a person of the buyer's business approves the transfer first (OBT-TRM-8.3-07). Empty: no approval is asked. */
    approve: Array<'made_by' | 'new_account'> }
  | { ok: false; code: Exclude<InvoiceCode, 'ok'>; detail: string };
/** @experimental */
export const INVOICE_CODES: readonly InvoiceCode[];
/** @experimental */
export function matchInvoice(options: InvoiceMatchOptions): InvoiceMatchResult;
