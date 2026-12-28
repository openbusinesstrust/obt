/**
 * ONE SALE, START TO END: the data of the drawing on the OBT landing page (no DOM here, so a test reads it in Node).
 * The engine that draws it is saleFlow.ts. The words here are English and they are the KEY of each word: a page in
 * another language shows `saleWords.ts`'s word for it. `saleStrings()` names every string a page shows.
 *
 * The story: a freelancer in Portugal sells a service to a company in Germany, in four situations (`SaleMode`) and
 * three outcomes (`SaleOut`). Every example is made up.
 */

/** Who acts: two agents bargain, the buying agent orders at a listed price, it pays for each use, or no agent. */
export type SaleMode = 'nego' | 'fixed' | 'use' | 'plain';
/** What happens: all goes well, the invoice is cancelled before it is paid, or an attacker changes it on its way. */
export type SaleOut = 'ok' | 'cancel' | 'attack';
/** A box of the drawing. `software` is the seller's software, `agent` the buyer's. */
export type SaleNode = 'seller' | 'buyer' | 'software' | 'agent' | 'registers' | 'lists';
/** A thing a box holds: its words, its look, and what it is (a key of INFO). */
export type SaleItem = [words: string, look: '' | 'ok' | 'bad', info: string];
export type SaleHeld = Partial<Record<SaleNode, SaleItem[]>>;
/** A document that travels: a sheet of paper, a key card, a short note, or money. */
export interface SaleDoc { kind: 'paper' | 'key' | 'note' | 'money'; title: string; sub?: string; seal?: string; bad?: boolean; info: string }
/** One line of a box at work: what it reads, what it finds, a source, and 'agent' when only the versions with agents show it. */
export type SaleRow = [string, string] | [string, string, string] | [string, string, string, 'agent'];
/** A box at work: its reading, line by line, then its result. */
export interface SaleScreen { title: string; info: string; rows: SaleRow[]; result: string; bad?: boolean }
/**
 * An act of a step. With `leg` ("from>to") a document goes from one box to another; with `screen` one box works;
 * with only `at` a box does a thing by itself. `parts` lights a part of a box; `arrive` is what the boxes hold after.
 */
export interface SaleAct {
  leg?: string; at?: SaleNode; doc?: SaleDoc; swap?: { at: number; doc: SaleDoc }; screen?: SaleScreen;
  parts?: Record<string, '' | 'lit' | 'bad'>; early?: boolean; arrive?: SaleHeld; wait?: number;
}
/**
 * A step. With no `mode` it is in every situation; `agent` is every situation with agents; `not` leaves one out;
 * `out` is the outcome it belongs to. `state` is the part of the spec it shows, and whether that part is a v0 draft.
 * `sm` is the engine's own note: the seller's software holds its agent's mandate in this step. `file` is the anchor of
 * this step's section on the examples page (/spec/examples, made from spec/examples-v0). The sale there is the sale of
 * the two agents that bargain (`nego`, all goes well): only a step of that sale whose text a file there shows has one,
 * in every situation the step is in. So no other situation's own steps have one, nor have the mandates (each stays
 * with its business, so no file shows it).
 */
export interface SaleStep {
  nav: string; mode?: SaleMode | 'agent'; not?: SaleMode; out?: SaleOut; title: string; text: string; plus?: string; file?: string;
  state: [words: string, v0: boolean]; start: SaleHeld; also?: SaleNode[]; acts: SaleAct[]; sm?: boolean;
}
/** What a box, a part or a document is, with a made-up example. */
export interface SaleInfo { title: string; state?: [words: string, v0: boolean]; what: string; ex: Array<[string, string]> }

const K: SaleItem = ['Business Key', '', 'key'];
/** The buyer's own key, and the seller's software's mandate: the engine adds them to each step with agents. */
export const KB: SaleItem = ['Business Key', '', 'bkey'];
const M: SaleItem = ['Private mandate', '', 'mandate'];
export const MS: SaleItem = ['Private mandate', '', 'smandate'];
const INV: SaleItem = ['Invoice', '', 'invoice'];
const VALID: SaleItem = ['Receipt valid', 'ok', 'receipt'];
const INVOICE: SaleDoc = { kind: 'paper', title: 'Invoice', sub: '€1,000.00', info: 'invoice' };
const SEALED: SaleDoc = { kind: 'paper', title: 'Invoice', sub: '€1,000.00', seal: 'Receipt', info: 'receipt' };
const SEALED_S: SaleDoc = { kind: 'paper', title: 'Invoice', sub: 'one month, €21.40', seal: 'Receipt', info: 'sinvoice' };
const SO: SaleItem = ['Standing offer', '', 'standing'];
const OPEN: SaleItem = ['Session: open', 'ok', 'session'];
const CHANGED: SaleDoc = { kind: 'paper', title: 'Invoice', sub: 'bank account changed', seal: 'Receipt', bad: true, info: 'attack' };
const VIES: SaleDoc = { kind: 'note', title: "Buyer's VAT number: valid", info: 'vies' };
const LISTS: SaleDoc = { kind: 'note', title: 'Listed, tested, in force', info: 'answer' };
/** What a side reads on the OBT lists when it checks the other side's Business Key. */
const KEYLISTS: SaleDoc = { kind: 'note', title: 'Issuer listed, key in force', info: 'answer' };
const CHECK: SaleScreen = { title: 'Checker', info: 'check', rows: [['Issuer', 'listed'], ['Seal', 'unchanged'], ['Time stamp', '14 Jan 2027'], ['Status', 'in force'], ['Invoice', 'the same document']], result: 'Valid' };

/** Every step of every situation and outcome, in the order of the drawing. */
export const ALL: SaleStep[] = [
    { nav: 'Key', file: 'key', title: 'The issuer checks the seller, then gives it a key', text: "It reads the seller's registration and VAT number in the official registers. The key says who the seller is, with that proof.", plus: 'The buyer has a key too, from its own issuer.', state: ['Business Key, v0 draft', true],
      start: {},
      acts: [{ leg: 'registers>software', doc: { kind: 'paper', title: 'Register extract', sub: 'registration, VAT number', info: 'extract' }, parts: { issuer: 'lit', breg: 'lit', vies: 'lit' }, early: true },
             { at: 'software', screen: { title: 'Issuer', info: 'issuer', rows: [['Registration', 'found'], ['VAT number', 'valid']], result: 'Business Key' } },
             { leg: 'software>seller', doc: { kind: 'key', title: 'Business Key', sub: 'sealed by the issuer', info: 'key' }, arrive: { seller: [['Business Key', 'ok', 'key']] } }] },
    { nav: 'Mandate', mode: 'agent', not: 'use', title: 'Each business gives its agent a private mandate', text: 'The purveyor may sell: not under €950, paid in 30 days at most. The procurer may buy: up to €1,100, paid in 14 days or more. Each mandate stays on its own side.', state: ['Agent Permit, v0 draft', true],
      start: { seller: [K] },
      acts: [{ leg: 'seller>software', doc: { kind: 'paper', title: 'Mandate', sub: 'price and terms to sell', info: 'smandate' }, parts: { sagent: 'lit' }, arrive: { software: [['Private mandate', 'ok', 'smandate']] } },
             { leg: 'buyer>agent', doc: { kind: 'paper', title: 'Mandate', sub: 'price and terms to buy', info: 'mandate' }, parts: { aiagent: 'lit' }, arrive: { agent: [['Private mandate', 'ok', 'mandate']] } }] },
    { nav: 'Mandate', mode: 'use', title: 'Each business gives its agent a private mandate', text: 'The purveyor may sell at the listed price. The procurer may buy: up to €0.15 a minute, and €50.00 a month at most. Each mandate stays on its own side.', state: ['Agent Permit, v0 draft', true],
      start: { seller: [K] },
      acts: [{ leg: 'seller>software', doc: { kind: 'paper', title: 'Mandate', sub: 'sell at the listed price', info: 'smandate' }, parts: { sagent: 'lit' }, arrive: { software: [['Private mandate', 'ok', 'smandate']] } },
             { leg: 'buyer>agent', doc: { kind: 'paper', title: 'Mandate', sub: 'a price and a cap to buy', info: 'mandate' }, parts: { aiagent: 'lit' }, arrive: { agent: [['Private mandate', 'ok', 'mandate']] } }] },
    { nav: 'Ask', mode: 'nego', file: 'ask', title: 'The procurer asks for a price', text: "The buyer's software signs the call with the buyer's key, for this one receiver. The mandate stays at home.", state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M] },
      acts: [{ leg: 'agent>software', doc: { kind: 'note', title: 'Request, signed by the buyer', info: 'request' }, parts: { aiagent: 'lit' }, early: true, arrive: { software: [['Request', '', 'request']] } },
             { leg: 'lists>software', doc: KEYLISTS, parts: { aiagent: '', issuers: 'lit', status: 'lit' }, early: true },
             { at: 'software', parts: { aiagent: '', sagent: 'lit' }, screen: { title: "Seller's software", info: 'kcheck', rows: [['Business Key', 'valid'], ['The call', 'signed by the buyer, for us, now'], ['Its mandate', 'not shown']], result: 'A checked business asks' }, arrive: { software: [['Buyer: checked', 'ok', 'kcheck']] } }] },
    { nav: 'Quote', mode: 'nego', file: 'quote', title: 'The purveyor quotes, inside its own mandate', text: "The seller's software checks the quote against the private mandate, then signs it with the seller's key. The buyer's side checks who signed.", state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M], software: [['Buyer: checked', '', 'kcheck']] },
      acts: [{ at: 'software', parts: { sagent: 'lit' }, screen: { title: 'Purveyor', info: 'own', rows: [['Quote', '€1,200.00, pay in 14 days'], ['Price', 'not under €950: yes'], ['Payment', 'in 30 days at most: yes']], result: 'Signed by the seller' } },
             { leg: 'software>agent', doc: { kind: 'paper', title: 'Quote', sub: '€1,200.00, 14 days', info: 'quote' }, arrive: { agent: [M, ['Quote: €1,200', '', 'quote']] } },
             { leg: 'lists>agent', doc: KEYLISTS, parts: { sagent: '', issuers: 'lit', status: 'lit' }, early: true },
             { at: 'agent', parts: { sagent: '', checker: 'lit' }, screen: { title: "Buyer's software", info: 'kcheck', rows: [['Business Key', 'valid'], ['The quote', 'signed by the seller, for us, now'], ['Its mandate', 'not shown']], result: 'A checked business sells' }, arrive: { agent: [M, ['Seller: checked', 'ok', 'kcheck']] } }] },
    { nav: 'Bargain', mode: 'nego', file: 'bargain', title: 'The agents bargain over the price and the terms', text: 'Each side checks each offer against its own mandate. No limit goes to the other side. Only signed offers do.', state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M, ['Seller: checked', '', 'kcheck']], software: [['Buyer: checked', '', 'kcheck']] },
      acts: [{ leg: 'agent>software', doc: { kind: 'note', title: 'Offer: €900.00, 60 days', info: 'offer' }, parts: { aiagent: 'lit' }, early: true },
             { at: 'software', parts: { aiagent: '', sagent: 'lit' }, screen: { title: 'Purveyor', info: 'own', rows: [['Offer', '€900.00, pay in 60 days'], ['Price', 'not under €950: no'], ['Payment', 'in 30 days at most: no']], result: 'New quote: €1,000.00, 30 days' } },
             { leg: 'software>agent', doc: { kind: 'paper', title: 'Quote', sub: '€1,000.00, 30 days', info: 'quote' }, arrive: { agent: [M, ['Quote: €1,000', '', 'quote']] } },
             { at: 'agent', parts: { sagent: '', aiagent: 'lit' }, screen: { title: 'Procurer', info: 'own', rows: [['Quote', '€1,000.00, pay in 30 days'], ['Price', 'up to €1,100: yes'], ['Payment', 'in 14 days or more: yes']], result: 'Order, signed by the buyer' }, arrive: { agent: [M, ['Order: signed', 'ok', 'order']] } }] },
    { nav: 'Order', mode: 'nego', file: 'order', title: 'The procurer orders', text: "The order carries the buyer's signature, and no limit. The seller can show who ordered.", state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M, ['Order: signed', '', 'order']], software: [['Buyer: checked', '', 'kcheck']] },
      acts: [{ leg: 'agent>software', doc: { kind: 'note', title: 'Order: €1,000.00, 30 days', info: 'order' }, parts: { aiagent: 'lit' }, early: true, arrive: { agent: [M] } },
             { at: 'software', parts: { aiagent: '', sagent: 'lit' }, screen: { title: "Seller's software", info: 'kcheck', rows: [['The order', 'signed by the buyer, for us, now'], ['Terms', '€1,000.00, pay in 30 days'], ["The buyer's limits", 'not shown']], result: 'The buyer signed the order' }, arrive: { software: [['Order: signed', 'ok', 'order']] } }] },
    { nav: 'Accept', mode: 'nego', file: 'accept', title: 'The purveyor accepts the order', text: "The seller's software checks the order against the private mandate, then signs the answer with the seller's key. The acceptance makes the agreement.", state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M], software: [['Order: signed', '', 'order']] },
      acts: [{ at: 'software', parts: { sagent: 'lit' }, screen: { title: 'Purveyor', info: 'own', rows: [['Order', '€1,000.00, pay in 30 days'], ['Price', 'not under €950: yes'], ['Payment', 'in 30 days at most: yes']], result: 'Accepted, signed by the seller' } },
             { leg: 'software>agent', doc: { kind: 'note', title: 'Order accepted', info: 'accept' } },
             { at: 'agent', parts: { sagent: '', checker: 'lit' }, screen: { title: "Buyer's software", info: 'kcheck', rows: [['The answer', 'signed by the seller, for us, now'], ['Terms', '€1,000.00, pay in 30 days'], ["The seller's limits", 'not shown']], result: 'The agreement is made' }, arrive: { agent: [M, ['Agreed: €1,000', 'ok', 'accept']] } }] },
    { nav: 'Order', mode: 'fixed', title: 'The procurer orders at the listed price', text: "The buyer's software checks the listed offer against the private mandate, then signs the order with the buyer's key. The seller's side checks who signed.", state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M] },
      acts: [{ at: 'agent', parts: { aiagent: 'lit' }, screen: { title: 'Procurer', info: 'own', rows: [['Listed offer', '€1,000.00, pay in 30 days'], ['Price', 'up to €1,100: yes'], ['Payment', 'in 14 days or more: yes']], result: 'Order, signed by the buyer' } },
             { leg: 'agent>software', doc: { kind: 'note', title: 'Order: €1,000.00, 30 days', info: 'order' }, arrive: { software: [['Order: signed', '', 'order']] } },
             { leg: 'lists>software', doc: KEYLISTS, parts: { aiagent: '', issuers: 'lit', status: 'lit' }, early: true },
             { at: 'software', parts: { aiagent: '', sagent: 'lit' }, screen: { title: "Seller's software", info: 'kcheck', rows: [['Business Key', 'valid'], ['The order', 'signed by the buyer, for us, now'], ['Its mandate', 'not shown']], result: 'The buyer signed the order' }, arrive: { software: [['Order: signed', 'ok', 'order']] } }] },
    { nav: 'Accept', mode: 'fixed', title: 'The purveyor accepts the order', text: "The seller's software checks the order against the private mandate, then signs the answer with the seller's key. The buyer's side checks who signed.", state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M], software: [['Order: signed', '', 'order']] },
      acts: [{ at: 'software', parts: { sagent: 'lit' }, screen: { title: 'Purveyor', info: 'own', rows: [['Order', '€1,000.00, pay in 30 days'], ['Price', 'not under €950: yes'], ['Payment', 'in 30 days at most: yes']], result: 'Accepted, signed by the seller' } },
             { leg: 'software>agent', doc: { kind: 'note', title: 'Order accepted', info: 'accept' } },
             { leg: 'lists>agent', doc: KEYLISTS, parts: { sagent: '', issuers: 'lit', status: 'lit' }, early: true },
             { at: 'agent', parts: { sagent: '', checker: 'lit' }, screen: { title: "Buyer's software", info: 'kcheck', rows: [['Business Key', 'valid'], ['The answer', 'signed by the seller, for us, now'], ['Its mandate', 'not shown']], result: 'A checked business sells' }, arrive: { agent: [M, ['Seller: checked', 'ok', 'kcheck']] } }] },
    { nav: 'Offer', mode: 'use', title: 'The purveyor publishes a standing offer', text: 'One signed offer, for anyone: the price for each minute, how it is paid and to which account, the terms and the law. The procurer checks the seller\'s key on the OBT lists.', state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M] },
      acts: [{ at: 'software', parts: { sagent: 'lit' }, screen: { title: 'Purveyor', info: 'standing', rows: [['Price', '€0.10 a minute'], ['Paid', 'each minute'], ['Pay to', "the seller's account"], ['Terms', 'version 2027-01'], ['Law', 'Portugal']], result: 'Standing offer, signed by the seller' }, arrive: { software: [['Standing offer', 'ok', 'standing']] } },
             { leg: 'software>agent', doc: { kind: 'note', title: 'Standing offer: €0.10 a minute', info: 'standing' }, parts: { sagent: '', aiagent: 'lit' }, arrive: { agent: [M, ['Offer: read', '', 'standing']] } },
             { leg: 'lists>agent', doc: KEYLISTS, parts: { issuers: 'lit', status: 'lit' }, early: true, arrive: { agent: [M, ['Offer: read', '', 'standing'], ['Seller: checked', 'ok', 'kcheck']] } }] },
    { nav: 'Order', mode: 'use', title: 'The procurer opens a session with one order', text: "The buyer's software checks the offer against the private mandate. It shows the buyer's Business Key once, and signs one order: the offer's price, its way to pay, and a cap.", state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M], software: [SO] },
      acts: [{ at: 'agent', parts: { aiagent: 'lit' }, screen: { title: 'Procurer', info: 'own', rows: [['Offer', '€0.10 a minute'], ['Price', 'up to €0.15 a minute: yes'], ['Cap', '€30.00, of €50.00 a month: yes'], ['Paid', 'each minute: allowed'], ['Law', 'Portugal: allowed']], result: 'Order, signed by the buyer' } },
             { leg: 'agent>software', doc: { kind: 'note', title: 'Order: €0.10 a minute, cap €30.00', info: 'session' }, arrive: { software: [SO, ['Session: open', '', 'session']] } },
             { leg: 'lists>software', doc: KEYLISTS, parts: { aiagent: '', issuers: 'lit', status: 'lit' }, early: true },
             { at: 'software', parts: { aiagent: '', sagent: 'lit' }, screen: { title: "Seller's software", info: 'kcheck', rows: [['Business Key', 'valid'], ['The order', 'signed by the buyer, for us, now'], ['It answers', 'our standing offer']], result: 'The session is open' }, arrive: { software: [OPEN] } }] },
    { nav: 'Pay', mode: 'use', title: 'Each minute, one small payment', text: 'Each payment names the deal. A token payment goes only to the account in the signed offer. OBT checks no payment, so nothing slows it down. The procurer stops at the cap.', state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M], software: [OPEN] },
      acts: [{ leg: 'agent>seller', doc: { kind: 'money', title: '€0.10', info: 'tick' }, parts: { aiagent: 'lit' }, early: true, arrive: { seller: [K, ['Paid: €0.10', 'ok', 'tick']], agent: [M, ['Spent: €0.10', '', 'tick']] } },
             { leg: 'agent>seller', doc: { kind: 'money', title: '€0.10', info: 'tick' }, arrive: { seller: [K, ['Paid: €0.20', 'ok', 'tick']], agent: [M, ['Spent: €0.20', '', 'tick']] } },
             { leg: 'agent>seller', doc: { kind: 'money', title: '€0.10', info: 'tick' }, arrive: { seller: [K, ['Paid: €0.30', 'ok', 'tick']], agent: [M, ['Spent: €0.30', '', 'tick']] } }] },
    { nav: 'Statement', mode: 'use', title: 'At the end of the month, the purveyor signs a statement', text: 'It states the minutes of the month and their price: 214 minutes, €21.40. The procurer confirms it. Now both sides hold the same count, signed.', state: ['Signed Terms, v0 draft', true],
      start: { seller: [K], agent: [M], software: [OPEN] },
      acts: [{ at: 'software', parts: { sagent: 'lit' }, screen: { title: 'Purveyor', info: 'statement', rows: [['Period', 'February'], ['Minutes', '214'], ['Amount', '€21.40'], ['Total so far', '€21.40, of €30.00']], result: 'Statement, signed by the seller' }, arrive: { software: [['Statement', 'ok', 'statement']] } },
             { leg: 'software>agent', doc: { kind: 'note', title: 'Statement: 214 minutes, €21.40', info: 'statement' }, parts: { sagent: '', aiagent: 'lit' }, arrive: { agent: [M, ['Statement: read', '', 'statement']] } },
             { at: 'agent', parts: { aiagent: 'lit' }, screen: { title: 'Procurer', info: 'confirm', rows: [['Statement', 'signed by the seller, for us'], ['Minutes', '214, as we counted'], ['Total', '€21.40, under the cap']], result: 'Confirmation, signed by the buyer' } },
             { leg: 'agent>software', doc: { kind: 'note', title: 'Confirmation', info: 'confirm' }, parts: { aiagent: '', sagent: 'lit' }, arrive: { software: [['Statement: confirmed', '', 'confirm']], agent: [M] } }] },
    { nav: 'Invoice', mode: 'agent', not: 'use', file: 'invoice', title: 'The purveyor issues the invoice', text: "The issuer checks that this agent may issue, and the buyer's VAT number in VIES, the EU register of VAT numbers.", state: ['', false],
      start: { seller: [K], agent: [M], software: [['Order: signed', '', 'order']] },
      acts: [{ at: 'software', parts: { sagent: 'lit' }, arrive: { software: [INV] }, wait: 1500 },
             { leg: 'registers>software', doc: VIES, parts: { sagent: '', issuer: 'lit', vies: 'lit' }, early: true, arrive: { software: [INV, ['Buyer: a business', 'ok', 'vies']] } }] },
    { nav: 'Invoice', mode: 'use', title: 'An invoice for each period: here, the month', text: "For February, one invoice where the law allows it: 214 minutes, €21.40, as the statement says. The issuer checks that this agent may issue, and the buyer's VAT number in VIES.", state: ['', false],
      start: { seller: [K], agent: [M], software: [['Statement: confirmed', '', 'confirm']] },
      acts: [{ at: 'software', parts: { sagent: 'lit' }, arrive: { software: [INV] }, wait: 1500 },
             { leg: 'registers>software', doc: VIES, parts: { sagent: '', issuer: 'lit', vies: 'lit' }, early: true, arrive: { software: [INV, ['Buyer: a business', 'ok', 'vies']] } }] },
    { nav: 'Invoice', mode: 'plain', title: 'The seller issues the invoice', text: "Its software checks the buyer's VAT number in VIES, the EU register of VAT numbers. The buyer needs no key for this.", state: ['', false],
      start: { seller: [K] },
      acts: [{ leg: 'seller>software', doc: INVOICE, arrive: { software: [INV] } },
             { leg: 'registers>software', doc: VIES, parts: { issuer: 'lit', vies: 'lit' }, early: true, arrive: { software: [INV, ['Buyer: a business', 'ok', 'vies']] } }] },
    { nav: 'Receipt', file: 'receipt', title: 'The VAT engine decides, and the issuer seals it', text: 'The sealed decision, with the law behind it, is the receipt. The invoice carries its address.', state: ['Compliance Receipt, v0 draft', true],
      start: { seller: [K], agent: [M], software: [INV] },
      acts: [{ at: 'software', parts: { engine: 'lit' }, screen: { title: 'VAT engine', info: 'decision', rows: [['The sale', 'a service, to a business'], ['Place of supply', 'Germany', 'Directive, Art. 44'], ['Who owes the VAT', 'the buyer', 'Directive, Art. 196']], result: 'Reverse charge: VAT €0.00' }, arrive: { software: [INV, ['VAT: reverse charge', '', 'decision']] } },
             { at: 'software', parts: { engine: '', issuer: 'lit' }, screen: { title: 'Issuer', info: 'receipt', rows: [['Made by', 'the agent, allowed', '', 'agent'], ['Tax authority', 'accepted'], ['Seal', 'signed'], ['Time stamp', '14 Jan 2027']], result: 'Receipt' }, arrive: { software: [INV, ['Receipt', 'ok', 'receipt']] } }] },
    { nav: 'Check', mode: 'agent', not: 'use', out: 'ok', file: 'check', title: 'The procurer checks the receipt before it pays', text: 'The purveyor sends the invoice. The procurer reads the receipt and the OBT lists, and compares the receipt with the invoice.', state: ['The checker, built', true],
      start: { seller: [K], agent: [M], software: [INV, ['Receipt', '', 'receipt']] },
      acts: [{ leg: 'software>agent', doc: SEALED, parts: { sagent: 'lit' }, early: true, arrive: { agent: [M, ['Invoice + receipt', '', 'receipt']] } },
             { leg: 'lists>agent', doc: LISTS, parts: { sagent: '', issuers: 'lit', engines: 'lit', status: 'lit' }, early: true },
             { at: 'agent', parts: { checker: 'lit' }, screen: CHECK, arrive: { agent: [M, VALID] } }] },
    { nav: 'Check', mode: 'use', title: 'The procurer checks the receipt before the buyer books it', text: 'The money moved first. So the check comes with the invoice: the procurer reads the receipt and the OBT lists, and compares the receipt with the invoice.', state: ['The checker, built', true],
      start: { seller: [K], agent: [M], software: [INV, ['Receipt', '', 'receipt']] },
      acts: [{ leg: 'software>agent', doc: SEALED_S, parts: { sagent: 'lit' }, early: true, arrive: { agent: [M, ['Invoice + receipt', '', 'receipt']] } },
             { leg: 'lists>agent', doc: LISTS, parts: { sagent: '', issuers: 'lit', engines: 'lit', status: 'lit' }, early: true },
             { at: 'agent', parts: { checker: 'lit' }, screen: CHECK, arrive: { agent: [M, VALID] } }] },
    { nav: 'Check', mode: 'plain', out: 'ok', title: "The buyer's software checks the receipt", text: 'It reads the receipt and the OBT lists, and compares the receipt with the invoice it received. A person can do the same check, on this page.', state: ['The checker, built', true],
      start: { seller: [K], software: [INV, ['Receipt', '', 'receipt']] },
      acts: [{ leg: 'software>agent', doc: SEALED, arrive: { agent: [['Invoice + receipt', '', 'receipt']] } },
             { leg: 'lists>agent', doc: LISTS, parts: { issuers: 'lit', engines: 'lit', status: 'lit' }, early: true },
             { at: 'agent', parts: { checker: 'lit' }, screen: CHECK, arrive: { agent: [VALID] } }] },
    { nav: 'Pay', mode: 'plain', out: 'ok', title: 'The buyer books the invoice, and pays', text: 'The buyer accounts for the German VAT itself and keeps the receipt as its proof.', state: ['', false],
      start: { seller: [K], agent: [VALID] },
      acts: [{ leg: 'agent>buyer', doc: SEALED, arrive: { buyer: [VALID], agent: [] } },
             { leg: 'buyer>seller', doc: { kind: 'money', title: '€1,000.00', info: 'moneyp' }, arrive: { seller: [K, ['Paid', 'ok', 'moneyp']] } }] },
    { nav: 'Pay', mode: 'agent', not: 'use', out: 'ok', title: 'The procurer pays, and the buyer books it', text: '€1,000.00, inside its private mandate. The buyer accounts for the German VAT itself and keeps the receipt as its proof.', state: ['', false],
      start: { seller: [K], agent: [M, VALID] },
      acts: [{ leg: 'agent>seller', doc: { kind: 'money', title: '€1,000.00', info: 'money' }, parts: { aiagent: 'lit' }, early: true, arrive: { seller: [K, ['Paid', 'ok', 'money']] } },
             { leg: 'agent>buyer', doc: SEALED, arrive: { buyer: [VALID], agent: [M] } }] },
    { nav: 'Book', mode: 'use', title: 'The buyer books the invoice of the period', text: 'Each period has its statement, its invoice and the receipt of that invoice. The buyer accounts for the German VAT itself and keeps the receipt as its proof.', state: ['', false],
      start: { seller: [K], agent: [M, VALID] },
      acts: [{ leg: 'agent>buyer', doc: SEALED_S, arrive: { buyer: [VALID], agent: [M] } }] },
    { nav: 'Later', not: 'use', out: 'ok', title: 'Later, a correction: a credit note', text: 'Here the invoice is paid, so the seller corrects it with a credit note. The note gets its own receipt, which names the invoice. The invoice\'s receipt now says: corrected.', state: ['Compliance Receipt, v0 draft', true],
      start: { seller: [K], buyer: [VALID], agent: [M] }, also: ['buyer'],
      acts: [{ leg: 'seller>software', doc: { kind: 'note', title: 'Correct the invoice: €200.00 less', info: 'credit' }, parts: { issuer: 'lit' }, arrive: { software: [['Credit note', '', 'credit']] } },
             { at: 'software', parts: { issuer: 'lit' }, screen: { title: 'Issuer', info: 'credit', rows: [['Credit note', '€200.00'], ['It corrects', 'invoice FT 2027/7'], ['VAT', '€0.00, as on the invoice']], result: 'Its own receipt' }, arrive: { software: [['Credit note + receipt', 'ok', 'credit']] } },
             { leg: 'software>agent', doc: { kind: 'paper', title: 'Credit note', sub: '€200.00', seal: 'Receipt', info: 'credit' }, parts: { issuer: '' }, arrive: { software: [], agent: [M, ['Credit note + receipt', '', 'credit']] } },
             { at: 'agent', parts: { checker: 'lit' }, screen: { title: 'Checker', info: 'check', rows: [['Receipt of the credit note', 'valid'], ['It names', 'invoice FT 2027/7'], ['Receipt of the invoice', 'corrected']], result: 'Book the credit note' }, arrive: { agent: [M, ['Credit note: valid', 'ok', 'credit']] } },
             { leg: 'seller>buyer', doc: { kind: 'money', title: '€200.00 back', info: 'refund' }, parts: { checker: '' }, arrive: { buyer: [['Refund: €200.00', 'ok', 'refund']] } }] },
    { nav: 'Cancel', out: 'cancel', title: 'The seller cancels the invoice before it is paid', text: 'The invoice has an error. The seller cancels it. The issuer changes the status of its receipt on the OBT status list.', state: ['Compliance Receipt, v0 draft', true],
      start: { seller: [K], agent: [M], software: [INV, ['Receipt', '', 'receipt']] },
      acts: [{ leg: 'software>agent', doc: SEALED, parts: { sagent: 'lit' }, early: true, arrive: { agent: [M, ['Invoice + receipt', '', 'receipt']] } },
             { leg: 'seller>software', doc: { kind: 'note', title: 'Cancel invoice FT 2027/7', info: 'cancel' }, parts: { sagent: '', issuer: 'lit' }, early: true },
             { at: 'software', parts: { issuer: 'lit' }, screen: { title: 'Issuer', info: 'cancel', rows: [['Invoice', 'FT 2027/7: cancelled'], ['Its receipt', 'status: cancelled'], ['OBT status list', 'to change']], result: 'Every check now says: cancelled' }, arrive: { software: [['Invoice: cancelled', 'bad', 'cancel']] } },
             { leg: 'software>lists', doc: { kind: 'note', title: 'Status: cancelled', bad: true, info: 'status' }, parts: { issuer: '', status: 'bad' } }] },
    { nav: 'Check', out: 'cancel', title: 'The check says: cancelled. Nothing is paid', text: "The buyer's software reads the OBT status list before it pays. The list says: cancelled. The seller issues a new invoice, and its receipt may name the old one.", state: ['The checker, built', true],
      start: { seller: [K], agent: [M, ['Invoice + receipt', '', 'receipt']], software: [['Invoice: cancelled', 'bad', 'cancel']] },
      acts: [{ leg: 'lists>agent', doc: { kind: 'note', title: 'Status: cancelled', bad: true, info: 'status' }, parts: { issuers: 'lit', engines: 'lit', status: 'bad' }, early: true },
             { at: 'agent', parts: { checker: 'bad' }, screen: { title: 'Checker', info: 'check', bad: true, rows: [['Issuer', 'listed'], ['Seal', 'unchanged'], ['Status', 'cancelled']], result: 'Cancelled. Do not pay.' }, arrive: { agent: [M, ['Receipt: cancelled', 'bad', 'cancel']] } },
             { leg: 'agent>buyer', doc: { kind: 'note', title: 'Not paid: the invoice is cancelled', bad: true, info: 'cancel' }, parts: { checker: '' }, arrive: { buyer: [['Not paid', 'bad', 'cancel']], agent: [M] } }] },
    { nav: 'Attack', out: 'attack', title: 'An attacker changes the invoice on its way', text: 'The attacker puts its own bank account on the invoice. It cannot make a new seal: only the issuer has that key.', state: ['Compliance Receipt, v0 draft', true],
      start: { seller: [K], agent: [M], software: [INV, ['Receipt', '', 'receipt']] },
      acts: [{ leg: 'software>agent', doc: SEALED, swap: { at: 0.4, doc: CHANGED }, parts: { sagent: 'lit' }, early: true, arrive: { agent: [M, ['Invoice + receipt', '', 'attack']] } }] },
    { nav: 'Check', out: 'attack', title: 'The check finds the change. Nothing is paid', text: "The receipt holds the fingerprint of the invoice that the issuer sealed. The changed invoice has another fingerprint. So the buyer's software does not pay.", state: ['The checker, built', true],
      start: { seller: [K], agent: [M, ['Invoice + receipt', '', 'attack']], software: [INV, ['Receipt', '', 'receipt']] },
      acts: [{ leg: 'lists>agent', doc: LISTS, parts: { sagent: '', issuers: 'lit', engines: 'lit', status: 'lit' }, early: true },
             { at: 'agent', parts: { checker: 'bad' }, screen: { title: 'Checker', info: 'check', bad: true, rows: [['Issuer', 'listed'], ['Seal', 'unchanged'], ['Status', 'in force'], ['Your document', 'another document']], result: 'Not valid. Do not pay.' }, arrive: { agent: [M, ['Invoice: changed', 'bad', 'attack']] } },
             { leg: 'agent>buyer', doc: { kind: 'note', title: 'Not paid: the invoice was changed', bad: true, info: 'attack' }, parts: { checker: '' }, arrive: { buyer: [['Not paid', 'bad', 'attack']], agent: [M] } }] }
];

/** What each box, part and document is, with an example. The examples are made up. */
export const INFO: Record<string, SaleInfo> = {
    bsoft: { title: "The buyer's software", what: "The buyer's own side: its accounting software, or a person with a browser. It checks each receipt by itself, with the open checker, with no OBT account. When an AI agent buys for the buyer, it works here: this software holds the agent's private mandate and signs with the buyer's key.", ex: [['Gets', 'the invoice, with the address of its receipt'], ['Checks with', 'the open checker, as on this page'], ['With an agent', "holds its mandate, signs with the buyer's key"]] },
    seller: { title: 'The seller', what: 'The business that sells. Here: a freelancer in Portugal. It uses software that is an OBT issuer.', ex: [['Business', 'a sole trader, Portugal'], ['Sells', 'a consulting service, €1,000.00'], ['Holds', 'its Business Key']] },
    buyer: { title: 'The buyer', what: 'The business that buys. Here: a company in Germany. It needs no OBT account and no key to get an invoice with a receipt. It needs a Business Key when its agent deals with another agent: the key signs each call.', ex: [['Business', 'a company, Germany'], ['VAT number', 'valid in VIES'], ['To get a receipt', 'no account, no key']] },
    bkey: { title: "The buyer's Business Key", state: ['v0 draft', true], what: "The same thing as the seller's key, from the buyer's own issuer. The buyer's software signs each call with it. So the seller's side knows which business asks and orders.", ex: [['Business', 'a company, Germany'], ['VAT number valid', 'yes: VIES'], ['Signs', 'each request, offer and order']] },
    software: { title: "The seller's software", what: "The invoicing software of the seller. In version 0 it is the issuer: it reads the registers, decides the VAT with its VAT engine, seals the receipt and keeps its status. When an AI agent sells for the seller, it works here: this software holds the agent's private mandate and signs with the seller's key.", ex: [['Issuer', 'named in the OBT issuer list'], ['VAT engine', 'named in every receipt, with its version'], ['With an agent', "holds its mandate, signs with the seller's key"]] },
    agent: { title: 'The procurer', what: "The AI agent that buys for a business: it asks, bargains, orders and pays. It works inside the buyer's software and stays inside its private mandate. It is no party to the sale. The buyer is.", ex: [['May', 'buy and pay'], ['Private limit', 'up to €1,100'], ['Before it pays', 'it checks the receipt']] },
    sagent: { title: 'The purveyor', what: "The AI agent that sells for a business: it quotes, bargains, issues and sends invoices. It works inside the seller's software and stays inside its private mandate. It is no party to the sale. The seller is. In version 0, a receipt already says when an app made the invoice, and that the issuer checked that the app may issue.", ex: [['May', 'quote, issue and send invoices'], ['Private limit', 'not under €950'], ['In the receipt', 'made by a connected app, allowed to issue']] },
    registers: { title: 'Official registers', what: 'Run by the authorities, not by OBT. An issuer reads them when it checks a fact about a business. A checker never needs them. Each fact in a key or a receipt names its register and its date.', ex: [["A State's business register", 'is this business registered?'], ['VIES', 'is this EU VAT number valid?'], ['The tax authority', "the business's tax registration"]] },
    lists: { title: 'OBT lists', what: 'Run by OBT, for anyone to read, with no account. Every checker reads them: for a receipt, and for a Business Key. They hold no fact about a business.', ex: [['Issuers', 'whose seal a checker accepts'], ['Tested engines', 'VAT engine versions with a signed report that they pass the public test sets'], ['Status', "each issuer's list: is this receipt or key still in force"]] },
    issuer: { title: 'The issuer', what: 'The part that checks and seals. It reads the registers, makes the receipt, signs it with its seal and keeps its status. A checker accepts its seal only when the OBT issuer list names it.', ex: [['Gives', 'Business Keys and Compliance Receipts'], ['Signs with', 'its seal certificate'], ['Named in', 'the OBT issuer list']] },
    engine: { title: 'The VAT engine', what: 'The part that decides the VAT of a sale: where it is taxed, how, and who owes the tax. Every receipt names the engine and its version. A version is "tested" when its maker signs a report that it passes the public OBT test sets, and the list accepts that report.', ex: [['Engine', 'example-vat 1.4.0'], ['Decides', 'the place of supply, the treatment, who owes the VAT'], ['Cites', 'the article of the law for each answer']] },
    issuers: { title: 'The issuer list', what: 'The companies whose seal a checker accepts. A receipt sealed by anyone else is "signed by an unknown issuer", never "valid".', ex: [['An entry', "the issuer's name and its certificate authority"], ['Read by', 'every checker'], ['Today', 'empty until the first issuer is listed']] },
    engines: { title: 'Tested engines', what: "The VAT engine versions whose maker signed a report that they pass the public OBT test sets. A check of a receipt says if the receipt's engine version is on this list.", ex: [['An entry', 'the engine, its version, the signed report'], ['The test sets', 'public cases, each with the law it rests on'], ['Today', 'no engine is listed yet']] },
    status: { title: 'The status list', what: 'One entry per receipt. The issuer changes it when an invoice is cancelled, when the receipt is withdrawn, or when a credit or debit note corrects the invoice. A checker reads the whole list, so nobody learns which receipt it checks.', ex: [['valid', 'in force'], ['invalid', 'the document was cancelled'], ['suspended', 'do not rely on it for now: under review'], ['withdrawn', "the issuer's statement was wrong"], ['replaced', 'a newer receipt for the same document exists'], ['corrected', "a credit or debit note corrects the document: read the note's receipt"]] },
    key: { title: 'Business Key', state: ['v0 draft', true], what: 'Who a business is, and the facts an issuer checked, each with its date and its source. The business holds it and shows it.', ex: [['Business', 'Marta Costa (not real), sole trader, Portugal'], ['VAT number valid', 'yes: VIES, 10 Jan 2027'], ['Activity registered', 'at least 1 year: the tax authority, 10 Jan 2027'], ['Sealed by', 'issuer.example (not real)']] },
    extract: { title: 'Register extract', what: 'What the issuer reads in the official registers before it gives a key. Each fact in the key names this source and this date.', ex: [['Registration', 'found: the tax authority, 10 Jan 2027'], ['VAT number', 'valid: VIES, 10 Jan 2027']] },
    mandate: { title: "The procurer's mandate", state: ['Agent Permit, v0 draft', true], what: "The buyer's private instruction to its procurer: what it may agree to. A price is one term; the payment and other terms are others. It stays in the buyer's software. The other side never sees it. The software checks each offer and each order against it before it signs.", ex: [['May', 'buy and pay'], ['Price', 'up to €1,100'], ['Payment', 'in 14 days or more, by bank transfer'], ['Any other term', 'ask a person'], ['Shown to the seller', 'never']] },
    smandate: { title: "The purveyor's mandate", state: ['Agent Permit, v0 draft', true], what: "The seller's private instruction to its purveyor: what it may agree to. A price is one term; the payment and other terms are others. It stays in the seller's software. The other side never sees it. The software checks each quote against it before it signs.", ex: [['May', 'quote, issue and send invoices'], ['Price', 'not under €950'], ['Payment', 'in 30 days at most'], ['Any other term', 'ask a person'], ['Shown to the buyer', 'never']] },
    request: { title: 'The request', state: ['Signed Terms, v0 draft', true], what: "The procurer's call for a price. The buyer's software signs it with the buyer's key, for this one receiver, now. A copied call fails at another receiver, or a second time. The mandate is not in it.", ex: [['The call', 'a price for a consulting service'], ['Shows', "the buyer's Business Key"], ['Signed for', 'this receiver, now']] },
    kcheck: { title: 'How each side checks the other', state: ['Present, minimum', true], what: 'Each side checks who speaks: the Business Key of the other business, and its signature on this call. It does not see the mandate of the other side, and it does not need it: each price comes signed with the other business\'s key. An agent that runs outside the software of its business shows an Agent Permit in its place: who it may act for, until when, and no amounts.', ex: [['Business Key', 'valid: sealed by a listed issuer, in force'], ['The call', 'signed with that key, for this receiver, now'], ['The mandate', 'not shown'], ['An outside agent', 'shows an Agent Permit: no amounts']] },
    own: { title: 'A check on its own side', state: ['Agent Permit, v0 draft', true], what: "Before a quote, an offer or an order leaves, the business's own software checks each of its terms against the private mandate. Only then it signs with the business's key. So an agent cannot go outside its mandate, and the other side learns no limit.", ex: [['Quote €1,200.00, 14 days', 'inside: signed'], ['Offer €900.00, 60 days', 'outside: not taken'], ['Order €1,000.00, 30 days', 'inside: signed']] },
    quote: { title: 'The quote', state: ['Signed Terms, v0 draft', true], what: "The purveyor's terms for the service: a price and when to pay. It is signed with the seller's key for this one receiver. It shows no limit.", ex: [['Service', 'consulting'], ['First quote', '€1,200.00, pay in 14 days'], ['Agreed', '€1,000.00, pay in 30 days']] },
    offer: { title: 'The offer', state: ['Signed Terms, v0 draft', true], what: "The procurer's answer to a quote: other terms, signed with the buyer's key for this one receiver. It shows no limit.", ex: [['First quote', '€1,200.00, pay in 14 days'], ['Offer', '€900.00, pay in 60 days'], ['Agreed', '€1,000.00, pay in 30 days']] },
    accept: { title: 'The acceptance', state: ['Signed Terms, v0 draft', true], what: "The purveyor's answer to an order, signed with the seller's key for this one receiver. So the buyer's side knows that a checked business sells. The acceptance makes the agreement.", ex: [['Order', '€1,000.00'], ['Answer', 'accepted'], ['Signed by', 'the seller']] },
    order: { title: 'The order', state: ['Signed Terms, v0 draft', true], what: "The procurer's order, signed with the buyer's key for this one receiver. It proposes the terms. The purveyor's acceptance makes the agreement. The seller's side sees those terms, never the buyer's limits.", ex: [['Terms', '€1,000.00, pay in 30 days'], ['Signed by', 'the buyer'], ["The buyer's limits", 'not shown']] },
    invoice: { title: 'The invoice', what: "The seller's ordinary invoice. OBT does not change it. The invoice only carries the address of its receipt.", ex: [['Number', 'FT 2027/7'], ['Service supplied', '13 Jan 2027'], ['Net', '€1,000.00'], ['VAT', '€0.00, reverse charge'], ['Payment', 'due in 30 days']] },
    vies: { title: 'The VAT number check', what: "Before the VAT is decided, the issuer checks the buyer's VAT number in VIES, the EU register of VAT numbers. The receipt states the answer. The buyer needs no key.", ex: [['Asked', 'is DE123456789 valid? (not a real number)'], ['Answer', 'valid'], ['In the receipt', 'buyer: a business; proof: VIES']] },
    decision: { title: 'The VAT decision', state: ['Compliance Receipt, v0 draft', true], what: 'The VAT engine decides where the sale is taxed and who owes the tax. It names the article of the law for each answer.', ex: [['Place of supply', 'Germany: Directive 2006/112/EC, Art. 44'], ['Who owes the VAT', 'the buyer: Art. 196'], ['On the invoice', 'no VAT charged (category AE)'], ['In Portugal', 'not taxed: CIVA Art. 6.º n.º 6 a), a contrario']] },
    receipt: { title: 'Compliance Receipt', state: ['v0 draft', true], what: 'The sealed VAT decision for one invoice, with the law behind it, the checks that were made and the report to the tax authority. Anyone can check it against the invoice.', ex: [['Document', 'FT 2027/7, €1,000.00'], ['Decision', 'reverse charge: the buyer owes the VAT'], ['Law', 'Art. 44, Art. 196'], ['Checks', "the buyer's VAT number is valid in VIES"], ['Sealed', '14 Jan 2027, with a time stamp']] },
    check: { title: 'The check', state: ['The checker, built', true], what: 'Five questions, answered from the receipt and the OBT lists. When a step could not be made, the answer says so: "Not fully checked", never "Valid".', ex: [['Issuer', 'is the seal from a listed issuer?'], ['Seal', 'is the receipt unchanged?'], ['Time stamp', 'when was it sealed?'], ['Status', 'is it still in force?'], ['Invoice', 'is it this document?']] },
    answer: { title: 'What the lists say', what: 'A checker reads the OBT lists, for a receipt and for a Business Key. It reads a whole list, so nobody learns which receipt or key it checks.', ex: [['Issuer', 'listed'], ['VAT engine', 'tested, for this version'], ['Status', 'in force']] },
    money: { title: 'The payment', what: 'OBT does not move money. The private mandate says how much the procurer may pay. The procurer checks the receipt before the money moves.', ex: [['Amount', '€1,000.00'], ['Private limit', 'up to €1,100'], ['Checked first', 'the receipt: valid']] },
    moneyp: { title: 'The payment', what: 'OBT does not move money. The buyer checks the receipt before the money moves.', ex: [['Amount', '€1,000.00'], ['Checked first', 'the receipt: valid']] },
    credit: { title: 'The credit note', state: ['Compliance Receipt, v0 draft', true], what: 'Here the invoice is paid, so the seller corrects it with a credit note: a document of its own, with its own receipt. That receipt names the invoice it corrects. The receipt of the invoice now says: corrected. A debit note works the same way, when the amount goes up.', ex: [['Number', 'NC 2027/7'], ['It corrects', 'invoice FT 2027/7'], ['Amount', '€200.00'], ['VAT', '€0.00, reverse charge, as on the invoice'], ['Its own receipt', 'sealed; it names the invoice']] },
    refund: { title: 'The refund', what: 'OBT does not move money. The credit note is the record behind the refund: it says how much goes back, and for which invoice.', ex: [['Amount', '€200.00'], ['For', 'credit note NC 2027/7'], ['Goes back to', 'the buyer']] },
    cancel: { title: 'A cancelled invoice', state: ['Compliance Receipt, v0 draft', true], what: 'When a seller cancels an invoice, the issuer changes the status of its receipt on the OBT status list. Every later check says: do not rely on it. A credit note is not a cancellation: it corrects an invoice, and the receipt of that invoice then says: corrected.', ex: [['Status', 'cancelled'], ['A checker shows', 'The document was cancelled. Do not rely on this receipt.'], ['Then', 'a new invoice; its receipt may name the old one']] },
    attack: { title: 'What an attacker cannot do', state: ['The checker, built', true], what: 'Each proof is sealed or signed, and anyone can check it. So a change shows.', ex: [['Change the invoice', 'This receipt is for another document.'], ['Change the receipt', 'The seal does not match.'], ['Make its own seal', 'its issuer is not on the OBT issuer list.'], ['Copy a signed order', 'it names one receiver and one deal, and it ends at its time limit'], ['Use a cancelled receipt', 'the OBT status list says: cancelled']] },
    standing: { title: 'The standing offer', state: ['Signed Terms, v0 draft', true], what: "The seller's terms for anyone, signed once with the seller's key and published at the seller's own address. An order that answers it is the agreement. OBT keeps no list of terms. It also says how a session is paid, and which account takes a token payment.", ex: [['Price', '€0.10 a minute'], ['Paid', 'each minute'], ['Pay to', "the seller's account"], ['Terms', 'version 2027-01, named by their fingerprint'], ['For', 'anyone'], ['Signed by', 'the seller']] },
    session: { title: 'The session order', state: ['Signed Terms, v0 draft', true], what: "One order for many small payments, signed with the buyer's key. It answers the standing offer, and it names a price for each unit, a cap, and how it is paid. Past the cap there is no agreement: the seller stops, or the buyer signs a new order.", ex: [['Price', '€0.10 a minute'], ['Cap', '€30.00'], ['Paid', 'each minute'], ['Until', 'the end of the month'], ['It answers', "the seller's standing offer"]] },
    tick: { title: 'A small payment', what: 'Each payment names the deal, and nothing more. A token payment goes only to the account that the seller signed in its offer. OBT checks no payment and moves no money. The payment uses a means that the terms allow: a card, a bank transfer, or a euro token.', ex: [['Amount', '€0.10'], ['For', 'one minute'], ['It names', 'the deal'], ['Paid to', 'the account in the signed offer'], ['Checked by OBT', 'no']] },
    sinvoice: { title: 'An invoice for each period', state: ['Compliance Receipt, v0 draft', true], what: "The seller issues an invoice for each period of the session: here, the month. One invoice holds the month's minutes only where the law of the supply allows it. Each invoice gets its receipt, the same as for any invoice. The invoice names the order. It agrees with the statement of its period.", ex: [['Minutes', '214'], ['Amount', '€21.40'], ['VAT', '€0.00, reverse charge'], ['It names', 'the session order'], ['Receipt', 'one, sealed']] },
    statement: { title: 'The statement', state: ['Signed Terms, v0 draft', true], what: "The seller's signed count of one period of a session: the units used, their price, and the total so far. There is one statement for each invoice, and the invoice agrees with it. The total never passes the cap.", ex: [['Period', 'February'], ['Minutes', '214'], ['Amount', '€21.40'], ['Total so far', '€21.40'], ['Signed by', 'the seller']] },
    confirm: { title: 'The confirmation', state: ['Signed Terms, v0 draft', true], what: "The buyer's signed answer to a statement: the buyer received what the statement states. It says nothing of quality, and the buyer gives up no right. The invoice does not wait for it, and silence confirms nothing.", ex: [['It answers', 'the statement of February'], ['Signed by', 'the buyer'], ['Silence', 'confirms nothing']] }
};

/** The line under the section's title, for each situation. */
export const INTRO: Record<SaleMode, string> = {
    nego: 'A freelancer in Portugal sells a service to a company in Germany. An AI agent acts for each of them: a purveyor sells, a procurer buys. They agree on the price: €1,000. Follow each document.',
    fixed: 'A freelancer in Portugal sells a €1,000 service to a company in Germany. An AI agent acts for each of them: a purveyor sells, a procurer buys. The price is fixed. Follow each document.',
    use: 'A freelancer in Portugal sells a training stream to a company in Germany, at €0.10 a minute. An AI agent acts for each of them: a purveyor sells, a procurer buys. The procurer pays each minute. Each period ends with a statement and an invoice: here, the month. Follow each document.',
    plain: 'A freelancer in Portugal sells a €1,000 service to a company in Germany. Follow each document.'
};

/** The engine's own words. `{name}`, `{n}` and `{title}` are filled by the engine. */
export const UI = { example: 'Example', show: 'Show: {name}', step: 'Step {n}: {title}', file: 'See this step\'s file →' } as const;

/** The situations, in the order of their buttons. The page starts with the first: a listed price is what an agent meets most, and the simplest. */
export const SALE_MODES: readonly SaleMode[] = ['fixed', 'nego', 'use', 'plain'];
export const SALE_OUTS: readonly SaleOut[] = ['ok', 'cancel', 'attack'];

/**
 * The steps of one situation and one outcome, in order: the ONE place that says which steps a flow has (the engine
 * asks it). Pay per use has the first outcome only: the money moved before the invoice, so nothing is cancelled or
 * changed before a payment.
 */
export function stepsOf(mode: SaleMode, out: SaleOut): SaleStep[] {
  const agents = mode !== 'plain';
  const shown: SaleOut = mode === 'use' ? 'ok' : out;
  return ALL.filter((st) => (!st.mode || st.mode === mode || (st.mode === 'agent' && agents)) && st.not !== mode && (!st.out || st.out === shown));
}

/**
 * Where the middle of a travelling document goes, so that the whole document stays inside the stage. `x` is where its
 * line puts it, `width` is the document's own width and `room` the stage's. Near an edge the document slides along it
 * (a phone, or a longer word of another language); a document as wide as the stage sits in its middle.
 */
export function heldInside(x: number, width: number, room: number): number {
  const edge = width / 2 + 2;
  return width + 4 >= room ? room / 2 : Math.min(Math.max(x, edge), room - edge);
}

/**
 * THE SCROLL AND THE TIME of the scene that stays on the screen (saleFlow.ts): each step has a length of the page's way,
 * a little for the step and more for each thing that happens in it. `from` is where each step starts, in px.
 */
export interface SaleWay { from: number[]; length: number }
export function wayOfSteps(steps: ReadonlyArray<Pick<SaleStep, 'acts'>>): SaleWay {
  const from: number[] = [];
  let length = 0;
  for (const st of steps) { from.push(length); length += 60 + 84 * st.acts.length; }
  return { from, length };
}
/** Of a step's way, the part in which its things happen. The rest is the pause at its end, where one reads (`rest` ms). */
const DOING = 0.88;
const lengthOf = (w: SaleWay, i: number): number => (i < w.from.length - 1 ? w.from[i + 1] : w.length) - w.from[i];
/** The moment at a place of the way: `t` ms into step `i`. `totals` is how long each step takes. */
export function momentAt(w: SaleWay, totals: readonly number[], rest: number, place: number): { i: number; t: number } {
  let i = 0;
  while (i < w.from.length - 1 && place >= w.from[i + 1]) i += 1;
  const f = Math.max(0, Math.min(1, (place - w.from[i]) / lengthOf(w, i)));
  const busy = totals[i] - rest;
  return { i, t: f < DOING ? (f / DOING) * busy : busy + ((f - DOING) / (1 - DOING)) * rest };
}
/** The place of a moment on the way: the same rule, the other way round. */
export function placeOf(w: SaleWay, totals: readonly number[], rest: number, i: number, t: number): number {
  const busy = totals[i] - rest;
  return w.from[i] + lengthOf(w, i) * (t < busy ? (t / busy) * DOING : DOING + ((t - busy) / rest) * (1 - DOING));
}

/** Every string a page shows from this file, once, in the order of the data: the keys of a translation. */
export function saleStrings(): string[] {
  const seen = new Set<string>();
  const say = (s: string | undefined): void => { if (s) seen.add(s); };
  const held = (m: SaleHeld | undefined): void => { for (const items of Object.values(m ?? {})) for (const it of items) say(it[0]); };
  const doc = (d: SaleDoc | undefined): void => { if (d) { say(d.title); say(d.sub); say(d.seal); } };
  for (const st of ALL) {
    say(st.nav); say(st.title); say(st.text); say(st.plus); say(st.state[0]); held(st.start);
    for (const a of st.acts) {
      doc(a.doc); doc(a.swap?.doc); held(a.arrive);
      if (a.screen) { say(a.screen.title); say(a.screen.result); for (const row of a.screen.rows) { say(row[0]); say(row[1]); say(row[2]); } }
    }
  }
  say(KB[0]); say(MS[0]);
  for (const d of Object.values(INFO)) { say(d.title); say(d.state?.[0]); say(d.what); for (const row of d.ex) { say(row[0]); say(row[1]); } }
  for (const s of Object.values(INTRO)) say(s);
  for (const s of Object.values(UI)) say(s);
  return [...seen];
}
