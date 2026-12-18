/**
 * DRAFT, version 1. A decision point of OBT Part 2 clause 11.4 for the tests: it keeps a business's state (its mandate
 * versions, approval records, kept steps, record and not_sent), asks decideAuthzen, writes what it answers as one write,
 * and gives the record to the replay. The pieces are those of fixtures/mandate-replay-vectors.json, by name: real
 * versions, passkey records and signed steps. It is alone with its record, so each write finds the tail it read.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { decideAuthzen } from '../src/authzen.mjs';
import type { AuthzenFact, AuthzenState } from '../src/authzen.mjs';
import { replayMandate } from '../src/mandateReplay.mjs';
import { checkApproval } from '../src/approval.mjs';
import type { ApprovalRecord } from '../src/approval.mjs';
import * as rules from '../rules/mandate-rules.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PIECES = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/mandate-replay-vectors.json'), 'utf8')).pieces as {
  mandates: Record<string, string>; approvals: Record<string, Record<string, unknown> & { approval: string }>; steps: Record<string, string>;
};
export { rules };
const sha = (data: string | Buffer) => createHash('sha256').update(data).digest('base64url');
/** The signing input of a step in compact form. */
export const signingInputOf = (compact: string) => compact.split('.').slice(0, 2).join('.');
/** A step's digest (Part 11 OBT-TRM-6.2-01), from its compact form or its signing input. */
export const stepDigestOf = (compact: string) => `sha256:${sha(signingInputOf(compact))}`;
export const mandateDigestOf = (b64: string) => `obt-mandate:sha256:${sha(Buffer.from(b64, 'base64url'))}`;
/** The id of an approval (11.4-06): the digest of its approval object. */
export const approvalIdOf = (record: { approval: string }) => `sha256:${sha(Buffer.from(record.approval, 'base64url'))}`;
/** A step's members, with version 1's `obt` members read flat. */
export const payloadOf = (compact: string) => {
  const x = JSON.parse(Buffer.from(compact.split('.')[1], 'base64url').toString('utf8')) as Record<string, unknown> & { obt?: Record<string, unknown> };
  return (x.obt ? { ...x.obt, iat: x.iat } : x) as Record<string, unknown> & { kind: string; iat: number };
};
export const piece = <K extends keyof typeof PIECES>(kind: K, name: string): (typeof PIECES)[K][string] => {
  const p = PIECES[kind][name];
  if (p === undefined) throw new Error(`the replay fixture has no ${kind} piece "${name}"`);
  return p as (typeof PIECES)[K][string];
};
/** The piece name of each step, by its digest. */
export const stepNames = new Map(Object.entries(PIECES.steps).map(([name, compact]) => [stepDigestOf(compact), name]));

type Decided = Awaited<ReturnType<typeof decideAuthzen>>;

/**
 * The business's state from entry `start` (11.4-12, 11.3-06), with no more than the rules ask for: the record from
 * there; the steps not sent whose `checked`, `signed` or `lapsed` entry it holds (a step whose entries are all before
 * the start counts in no total the decision point reads); and of the kept steps, each that an entry names, those of
 * each deal that an entry or a step of the request (`body`) names, each that such a step answers (a standing step is in
 * no deal), and each that a `quotes` fact of the record, or one gathered for the request (`listed`), names. With them,
 * kept or not sent, each step that an approval record names with a version that the record put in force, when the
 * record passes 12-07 for that version (for an approver of the version it replaces, 11-08), and each step that one
 * answers (a one touch, 11.3-06, 11.4-12). `allNotSent`: every step not sent, as a software that breaks that rule gives it.
 */
export async function stateFrom(state: AuthzenState, start: number, options: { allNotSent?: boolean; body?: unknown; listed?: string[] } = {}): Promise<AuthzenState> {
  const record = state.record.slice(start - 1);
  const entries = record.map((t) => JSON.parse(t) as { event: string; step?: string; fact?: string; quotes?: string[] });
  const named = new Set(entries.map((e) => e.step).filter((x) => x !== undefined));
  // The steps not sent whose check, signing or lapse is in the record (a held step's check is after the start).
  const told = new Set(entries.filter((e) => ['checked', 'signed', 'lapsed'].includes(e.event)).map((e) => e.step));
  const listed = new Set([...(options.listed ?? []), ...entries.filter((e) => e.event === 'fact' && e.fact === 'quotes').flatMap((e) => e.quotes ?? [])]);
  const members = new Map<string, Record<string, unknown>>([
    ...state.kept.map((k) => [stepDigestOf(k.step), payloadOf(k.step)] as const), ...state.not_sent.map((x) => [stepDigestOf(`${x}.`), payloadOf(`${x}.`)] as const),
  ]);
  const body = options.body as { evaluations?: Array<{ resource?: { id?: string } }>; resource?: { id?: string } } | undefined;
  const asked = (body === undefined ? [] : body.evaluations ?? [body]).map((e) => e?.resource?.id).filter((d): d is string => typeof d === 'string' && stepNames.has(d))
    .map((d) => payloadOf(piece('steps', stepNames.get(d)!)));
  const deals = new Set([...[...named].map((d) => members.get(d)?.deal), ...asked.map((p) => p.deal)].filter((x) => typeof x === 'string'));
  const inDeal = (p: Record<string, unknown>) => typeof p.deal === 'string' && deals.has(p.deal);
  const answered = new Set([...members.values(), ...asked].filter(inDeal).map((p) => p.answers).filter((x) => typeof x === 'string'));
  // The steps of each one touch (an approval object that names a step and a version that the record put in force: one
  // up to the last that a `mandate` entry of the record names; a version that waits gives none, 11.4-12), whose record
  // passes 12-07 for that version, for an approver of the version it replaces (11-08), and each that such a step answers.
  const inRecord = new Set(entries.filter((e) => e.event === 'mandate').map((e) => (e as { mandate?: string }).mandate));
  const digests = state.mandates.map(mandateDigestOf);
  const lastNamed = digests.reduce((last, d, i) => (inRecord.has(d) ? i : last), -1);
  const versions = new Map(digests.flatMap((d, i) => (i <= lastNamed ? [[d, i] as const] : [])));
  type Approver = { 'obt:publicKey': JsonWebKey; 'obt:origin': string; 'obt:rpId': string };
  const mandateOf = (b: string) => JSON.parse(Buffer.from(b, 'base64url').toString('utf8')) as { 'obt:approvers': Approver[] };
  const touch = new Set<string>();
  for (const a of state.approvals) {
    const names = ((JSON.parse(Buffer.from(String(a.approval), 'base64url').toString('utf8')) as { steps?: Array<{ step?: unknown }> }).steps ?? []).map((x) => x.step);
    const steps = names.filter((n): n is string => typeof n === 'string' && !versions.has(n));
    let passes = false;
    for (const n of names) {
      const i = typeof n === 'string' ? versions.get(n) : undefined;
      if (i === undefined || steps.length === 0) continue;
      const bytes = Buffer.from(String(state.mandates[i]), 'base64url');
      for (const x of mandateOf(String(state.mandates[i === 0 ? 0 : i - 1]))['obt:approvers']) {
        const r = await checkApproval(a as unknown as ApprovalRecord, { mandate: new Uint8Array(bytes) }, { publicKey: x['obt:publicKey'], origin: x['obt:origin'], rpId: x['obt:rpId'] });
        if ((r as { ok: boolean }).ok) passes = true;
      }
    }
    if (passes) for (const d of steps) touch.add(d);
  }
  for (const d of [...touch]) { const to = members.get(d)?.answers; if (typeof to === 'string') touch.add(to); }
  const kept = state.kept.filter((k) => { const d = stepDigestOf(k.step); return named.has(d) || inDeal(payloadOf(k.step)) || answered.has(d) || listed.has(d) || touch.has(d); });
  return { ...state, kept, record, not_sent: options.allNotSent ? state.not_sent : state.not_sent.filter((x) => { const d = stepDigestOf(`${x}.`); return told.has(d) || touch.has(d); }) };
}
export type Gather = (members: Record<string, unknown> & { kind: string }, step: string) => AuthzenFact[] | Promise<AuthzenFact[]>;

export class Point {
  state: AuthzenState;
  clock = 0;
  /** The compact form of each step, by its signing input: what the software holds once it signs it. */
  private compacts = new Map(Object.values(PIECES.steps).map((c) => [signingInputOf(c), c]));
  constructor(start: { mandates: string[]; approvals: string[]; kept: Array<[string, number]>; in_force?: Array<[string, number]> }) {
    this.state = {
      mandates: start.mandates.map((m) => piece('mandates', m)),
      approvals: start.approvals.map((a) => piece('approvals', a)),
      kept: start.kept.map(([n, at]) => ({ step: piece('steps', n), at })),
      record: [],
      not_sent: [],
    };
    for (const [m, at] of start.in_force ?? []) this.inForce(m, at);
  }
  /** An entry added at the end of the record, chained (11.3-02). */
  append(members: Record<string, unknown>, at: number) {
    const last = this.state.record[this.state.record.length - 1];
    const head = { seq: this.state.record.length + 1, ...(last === undefined ? {} : { prev: `sha256:${sha(last)}` }) };
    this.state.record.push(JSON.stringify({ ...head, at, ...members }));
  }
  /** A `mandate` entry (12-13): the version comes into force. */
  inForce(name: string, at: number) { this.append({ event: 'mandate', mandate: mandateDigestOf(piece('mandates', name)) }, at); }
  /** A `checked` entry that another writer logged (not the decision point), and, with `hold`, its step in not_sent. */
  foreignCheck(step: string, mandate: string, answer: string, because: string[] | undefined, at: number, hold: boolean) {
    this.append({ event: 'checked', step: stepDigestOf(piece('steps', step)), mandate: mandateDigestOf(piece('mandates', mandate)), answer, because }, at);
    if (hold) this.state.not_sent.push(signingInputOf(piece('steps', step)));
  }
  /** A version that waits (11-08 and 12-13), with the record of its approval. */
  addVersion(name: string, approval: string) { this.state.mandates.push(piece('mandates', name)); this.addApproval(approval); }
  addApproval(name: string) { const a = piece('approvals', name); if (!this.state.approvals.includes(a)) this.state.approvals.push(a); }
  keep(name: string, at: number) { this.state.kept.push({ step: piece('steps', name), at }); }
  /**
   * One call, and its one write: the entries, the steps held, each step signed (kept with its time, out of not_sent).
   * `from`: the decision point is given the state from that entry (11.4-12); the write goes to the whole record.
   */
  async ask(body: unknown, options: { sign?: boolean; endpoint?: string; gather?: Gather; from?: number; allNotSent?: boolean; listed?: string[]; write?: boolean } = {}): Promise<Decided> {
    const { from, allNotSent, listed, write = true, ...rest } = options;
    const r = await decideAuthzen(from === undefined ? this.state : await stateFrom(this.state, from, { allNotSent, body, listed }), body, { rules, clock: () => this.clock, ...rest });
    // A 500 writes nothing; nor does a software whose write fails (11.4-13: it asks again).
    if (r.status === 500 || !write) return r;
    this.state.record.push(...r.append);
    this.state.not_sent.push(...r.held);
    for (const s of r.signed) {
      this.state.not_sent = this.state.not_sent.filter((x) => x !== s.signingInput);
      const compact = this.compacts.get(s.signingInput);
      if (compact === undefined) throw new Error(`no signed form of ${s.step}`);
      this.state.kept.push({ step: compact, at: s.at });
    }
    return r;
  }
  /** The replay of the record (11.3), on the export of the versions that came into force (a `mandate` entry names each). */
  async replay() {
    const named = new Set(this.state.record.map((t) => JSON.parse(t) as { event: string; mandate?: string }).filter((e) => e.event === 'mandate').map((e) => e.mandate));
    const exported = {
      type: 'obt-mandate-export-1',
      mandates: this.state.mandates.filter((b) => named.has(mandateDigestOf(b))),
      approvals: this.state.approvals, kept: this.state.kept, record: this.state.record, timestamps: [],
      ...(this.state.not_sent.length ? { not_sent: this.state.not_sent } : {}),
    };
    return replayMandate(exported, { rules });
  }
  /** Each entry of the record, read. */
  entries() { return this.state.record.map((t) => JSON.parse(t) as Record<string, unknown> & { seq: number; at: number; event: string; step?: string; answer?: string; mandate?: string }); }
}
