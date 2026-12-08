/**
 * DRAFT. The type files of the deal drafts (deal, got, invoice, payTo, replay), used as a caller uses them.
 * For tsc only (`tsc -p .` reads test/**): nothing here runs, and vitest does not take this file.
 */
import { newDeal, applyStep, dealState, recordFor, recordForSent, maySend, summaryOf, LATE_CODES } from '../src/deal.mjs';
import type { DealState, DealAgreement } from '../src/deal.mjs';
import { checkStep, againOrFinal, STEP_AGAIN } from '../src/step.mjs';
import { checkDoor, peekDoor, DOOR_CODES, DOOR_PATH } from '../src/door.mjs';
import type { DoorKind } from '../src/door.mjs';
import { checkGot, GOT_CODES } from '../src/got.mjs';
import { matchInvoice, INVOICE_CODES } from '../src/invoice.mjs';
import { tokenPayTo, PAY_TO_CODES } from '../src/payTo.mjs';
import { replayDeal, DEAL_FILE_FORM, DEAL_FILE_LIMITS } from '../src/replay.mjs';
import type { DealFile } from '../src/replay.mjs';

export async function receive(state: DealState, compact: string, at: number, signer: { keyDigest: string; publicKey: JsonWebKey; exp: number }): Promise<DealState> {
  const r = await recordFor(state, compact, at, { standingInForce: true, railRefHeld: false, answeredSignerValid: true });
  if (r.again) return state;
  const c = await checkStep(compact, { receivedAt: at, signer, own: state.own, answered: r.answered, record: r.record });
  const late = !c.ok && LATE_CODES.includes(c.code);
  if (!c.ok && !late) return state;
  const a = await applyStep(state, compact, at, { refused: late });
  return a.ok ? a.state : state;
}
export function agreedTerms(a: DealAgreement | null): string | null {
  if (a === null) return null;
  return a.state === 'made' ? a.terms : a.needs.length > 0 || a.sentLate === true ? null : a.terms;
}
export async function sentFacts(state: DealState, compact: string, reached?: number): Promise<boolean | undefined> {
  const r = await recordForSent(state, compact, reached, { standingInForce: true });
  return r.again ? undefined : r.record.answeredOpen;
}
export async function whole(entries: Array<{ step: string; at: number; reached?: number }>, own: string[]): Promise<string[]> {
  const r = await dealState(entries, { own });
  if (!r.ok) return [`${r.code} at entry ${r.entry}: ${r.detail}`];
  const s = summaryOf(r.state);
  const pay = tokenPayTo(r.state);
  const accounts = pay.ok ? pay.entries.map((e) => `${e.asset} ${e.pay_to} (${e.signedIn})`) : [pay.code satisfies (typeof PAY_TO_CODES)[number]];
  return [...maySend(newDeal({ own }), 0).map((x) => `${x.kind} ${x.answers}`), ...s.open.map((o) => `${o.by} ${o.step}`), ...accounts];
}
export async function note(n: string, step: string, key: { keyDigest: string; publicKey: JsonWebKey }): Promise<number | null> {
  const g = await checkGot(n, { step, signer: key, sentAt: 1, answeredAt: 2 });
  if (!g.ok) return GOT_CODES[g.code] === g.rule ? null : null;
  return g.complete ? g.at : null;
}
export function invoice(seller: string, agreement: string, terms: Record<string, unknown>): string {
  const m = matchInvoice({ seller, agreement, terms, receipt: { document: { type: '380', currency: 'EUR' }, seller: { tax_id: 'PT123456780' } }, key: { business: { tax_id: 'PT123456780' } }, keyDigest: seller, named: agreement });
  return m.ok ? m.document.type : INVOICE_CODES.includes(m.code) ? m.code : m.detail;
}
export async function shown(entries: DealFile['entries'], own: string[], key: { keyDigest: string; publicKey: JsonWebKey; exp: number }): Promise<string> {
  const file: DealFile = { form: DEAL_FILE_FORM, own, entries };
  if (entries.length > DEAL_FILE_LIMITS.entries || own.length > DEAL_FILE_LIMITS.own) return 'a longer file than a reader takes';
  const r = await replayDeal(file, { signerOf: (p, at) => (p.from === key.keyDigest && at < key.exp ? key : undefined), sameBusiness: [] });
  if (!r.ok) return r.problems.map((x) => `${x.entry ?? 'file'}: ${x.code}`).join(', ');
  const times = r.entries.map((x) => `${x.kind} ${x.code} ${x.time}`).join(', ');
  return r.rests === null ? times : `${times}; the agreement is ${r.rests.agreement} on ${r.rests.on ?? 'nothing yet'} by ${r.rests.by ?? 'no one'} (${r.rests.ownWord.join(', ')}; rows not made: ${r.rests.notChecked.join(' ') || 'none'}); ${r.summary === null ? 0 : r.summary.steps.length} steps`;
}
/** Where a business takes a kind of step: its door, when its door file passes for a reader that fetched it and holds its key. */
export async function doorFor(file: string, kind: DoorKind, key: { keyDigest: string; publicKey: { x: string; y: string } }, host: string, now: number): Promise<string> {
  const peek = peekDoor(file);
  if (!peek.ok) return peek.code;
  const d = await checkDoor(file, { signer: key, fetchedFrom: `https://${host}${DOOR_PATH}`, now });
  if (!d.ok) return `${d.code} (${DOOR_CODES[d.code] ?? ''})`;
  return d.complete && d.door !== null && d.takes.kinds.includes(kind) && d.takes.versions.includes(1) ? d.door : `${peek.from} takes no ${kind} over HTTP`;
}
/** What a sender does with a refusal: the same bytes again, or a new step. */
export async function afterRefusal(step: string, receivedAt: number): Promise<'again' | 'final' | 'passed'> {
  const c = await checkStep(step, { receivedAt });
  if (c.ok) return 'passed';
  const word = againOrFinal(c.code);
  return STEP_AGAIN.some((x) => x === c.code) === (word === 'again') ? word : 'final';
}
