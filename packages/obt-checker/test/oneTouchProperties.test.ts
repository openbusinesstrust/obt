/**
 * DRAFT, version 1. A seeded property test of a version approved in one touch with a step (OBT Part 2 12.5, 12-12,
 * 12-13) and of its replay (11.3-08 (4)), on many SMALL records. Each run makes its own keys, versions, passkey
 * records and steps (no fixture piece, no maker), and the decision point of 11.4 (decideAuthzen) writes the record as
 * the reference software. A run draws: 1 to 3 accepts; 1 or 2 versions before the one touch; obt:approvalsNeeded 1 or
 * 2; the owner or the second person as the approver; a second object over the same step and version, before or after
 * the version's `mandate` entry, logged or kept; the version in force named again before a call; a passkey clock
 * behind the record's; the step signed, or lapsed after its `approved` entry; facts of the steps, which an outside rule
 * of each permission with a duty reads, so a fact decides the answer; a plain new version in force after the step's
 * first check, and the step checked again under it; an approval of the step alone before the one touch; a PEP that
 * asks again after the step is signed, with an approval or with none (no access request, 11.4-05); a monthly total in
 * the version that the one touch replaces and one that the approver chose; a later step in the same or the next month.
 * The properties, read against the text, not single answers:
 *   P1 an honest record (the version that `oneTouchOf` makes, as 12-12 says) is `ok` whole; from each start it is
 *      `ok` or `not_checked`, never `bad_mandate` or `breach`; and the decision point answers no 500 on it, nor on the
 *      record from a start that is not after the start it names (11.4-12): there it answers as on the whole record.
 *   P2 a record from a start, or an export with an entry left out (never a `mandate` entry, 11.3-06), is
 *      `bad_mandate`, as the whole record is, outside the gap that 11.3-08 (4) and 11.4-12 name for its class of fault
 *      (`gapOf`): a fault that needs the check (the permission that 12-12 picks, the answer `yes`), an object that no
 *      `approved` entry names, a first `approved` entry after the step's `lapsed` entry; a fault in the members and
 *      the rules has no gap.
 *   P3 a version that 12-12 does not make (each way of `MUTATIONS`) is `bad_mandate` on the whole record, and stops
 *      the decision point; an honest record with an approval record left out, or with the step's check or its first
 *      `approved` entry set aside, is never `ok`; an approval record whose object is not base64url (of the step
 *      alone, or a one-touch object) stops the decision point only where 11.4-08 says, and never while the version
 *      waits (12-13); the reference software writes no entry of a step after its `signed` entry (11.3-04).
 *   P4 an export that meets the remedy of 11.3-08 (4) (`remedyOf`) gets the whole record's verdict, `bad_mandate`,
 *      also with an entry after the version's `mandate` entry left out.
 *   P5 the classifier: on hand-made records, `gapOf` and `remedyOf` give the class that the text gives, and the
 *      replay's verdict agrees with it: a fault whose class is read wrong could be taken for a gap.
 */
import { describe, it, expect } from 'vitest';
import { createHash, randomUUID } from 'node:crypto';
import { authzenRequestOf, decideAuthzen } from '../src/authzen.mjs';
import type { AuthzenFact, AuthzenState } from '../src/authzen.mjs';
import { replayMandate } from '../src/mandateReplay.mjs';
import { rules, stateFrom } from './authzenPoint.js';

const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();
const sha = (x: string | Uint8Array) => createHash('sha256').update(typeof x === 'string' ? Buffer.from(x, 'utf8') : x).digest();
const b64u = (b: Uint8Array) => Buffer.from(b).toString('base64url');
const digestOf = (x: string | Uint8Array) => `sha256:${b64u(sha(x))}`;
const keyDigest = (label: string) => `obt-key:sha256:${b64u(sha(`OBT one touch properties: ${label} (not real)`))}`;
const mandateDigestOf = (b64: string) => `obt-mandate:sha256:${b64u(sha(Buffer.from(b64, 'base64url')))}`;

const CONTEXT = ['http://www.w3.org/ns/odrl.jsonld', 'https://openbusinesstrust.eu/ns/mandate/v0.jsonld'];
const PROFILE = 'https://openbusinesstrust.eu/ns/mandate/v0';
const TARGET = `${PROFILE}/terms#step`;
const EUR = 'http://publications.europa.eu/resource/authority/currency/EUR';
const ORIGIN = 'https://app.buyer.example';
const RP = 'app.buyer.example';
const RULE_IRI = 'https://rules.example/credit-check';
const BUYER = keyDigest('the buyer');
const SELLER = keyDigest('the seller');
const OTHER = keyDigest('another seller');
const T0 = 1801440000; // 2027-02-01T00:00:00Z
const DAY = 86400;
const WEEK = 7 * DAY;
const TOL = 300; // IAT_TOLERANCE (11.3-04)
const ENDPOINT = 'https://app.buyer.example/access'; // the software's own access request endpoint (11.4-05)
const TOTALS = new Set(['obt:monthTotal', 'obt:dayTotal', 'obt:monthCount', 'obt:dayCount', 'obt:hourCount']);
const monthStart = (t: number) => { const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000; };
const iso = (t: number) => new Date(t * 1000).toISOString().replace('.000Z', 'Z');

/** mulberry32: the same numbers for the same seed. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = <T>(r: () => number, a: readonly T[]) => a[Math.floor(r() * a.length)];

// ---- keys: made once for the file, private keys thrown away when it ends ----
type Approver = { uid: string; 'obt:method': 'passkey'; 'obt:publicKey': JsonWebKey; 'obt:origin': string; 'obt:rpId': string };
type Passkey = { name: 'A' | 'B'; pair: CryptoKeyPair; approver: Approver };
const ecKey = () => subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
async function passkey(name: 'A' | 'B'): Promise<Passkey> {
  const pair = await ecKey();
  const j = await subtle.exportKey('jwk', pair.publicKey);
  const uid = `urn:ietf:params:oauth:jwk-thumbprint:sha-256:${b64u(sha(`{"crv":"P-256","kty":"EC","x":"${j.x}","y":"${j.y}"}`))}`;
  return { name, pair, approver: { uid, 'obt:method': 'passkey', 'obt:publicKey': { kty: 'EC', crv: 'P-256', x: j.x, y: j.y }, 'obt:origin': ORIGIN, 'obt:rpId': RP } };
}
const holder: Record<string, CryptoKeyPair> = { [BUYER]: await ecKey(), [SELLER]: await ecKey(), [OTHER]: await ecKey() };
const A = await passkey('A');
const B = await passkey('B');
const APPROVERS = [A, B];
const other = (p: Passkey) => (p === A ? B : A);

// ---- approval records (12-02, 12-07), made with a software passkey ----
const toDer = (raw: Uint8Array) => {
  const int = (v: Uint8Array) => {
    let i = 0; while (i < v.length - 1 && v[i] === 0) i += 1;
    let x = v.slice(i);
    if (x[0] & 0x80) x = Uint8Array.from([0, ...x]);
    return Uint8Array.from([0x02, x.length, ...x]);
  };
  const r = int(raw.slice(0, 32)); const s = int(raw.slice(32));
  return Uint8Array.from([0x30, r.length + s.length, ...r, ...s]);
};
let counter = 0;
type Approval = { record: Record<string, string>; digest: string; who: Passkey; names: string[]; time: number };
async function approve(who: Passkey, names: string[], time: number): Promise<Approval> {
  const entries = names.map((step) => ({ shown: digestOf(`The page the software showed for ${step}`), step })).sort((x, y) => (x.step < y.step ? -1 : x.step > y.step ? 1 : 0));
  const bytes = Buffer.from(`{"steps":[${entries.map((e) => `{"shown":"${e.shown}","step":"${e.step}"}`).join(',')}],"time":${time},"type":"obt-approval-1"}`, 'utf8');
  const client = Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: b64u(sha(bytes)), origin: ORIGIN }), 'utf8');
  counter += 1;
  const auth = Uint8Array.from([...sha(RP), 0x05, (counter >>> 24) & 0xff, (counter >>> 16) & 0xff, (counter >>> 8) & 0xff, counter & 0xff]);
  const raw = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, who.pair.privateKey, Uint8Array.from([...auth, ...sha(client)])));
  const record = { approval: b64u(bytes), credentialId: b64u(sha(`the credential of ${who.approver.uid}`).subarray(0, 16)), authenticatorData: b64u(auth), clientDataJSON: b64u(client), signature: b64u(toDer(raw)) };
  return { record, digest: digestOf(bytes), who, names, time };
}

// ---- mandate versions (11.2), from data: a permission is a name, its constraints, and its duty ----
type Con = { name: string; left: string; op: string; right: unknown; unit?: string };
type Perm = { name: string; cons: Con[]; duty?: Passkey; own?: boolean };
type Made = { digest: string; b64: string; uid: string; json: Record<string, unknown> };
const DECIMALS = new Set(['obt:amount', 'obt:unitPrice', 'obt:cap', 'obt:monthTotal', 'obt:dayTotal', 'obt:quantity']);
const WHOLES = new Set(['obt:paymentDays', 'obt:validity', 'obt:quotesHeld', 'obt:monthCount', 'obt:dayCount', 'obt:hourCount']);
const IDS = new Set(['obt:counterparty', 'obt:payTo', 'obt:outsideRule']);
const valueOf = (left: string, x: unknown) => (DECIMALS.has(left) ? { '@value': String(x), '@type': 'xsd:decimal' }
  : left === 'obt:checkTime' ? { '@value': x, '@type': 'xsd:dateTime' }
    : WHOLES.has(left) ? { '@value': String(x), '@type': 'xsd:integer' }
      : IDS.has(left) ? { '@id': x } : x);
const rightOf = (left: string, x: unknown) => (Array.isArray(x) ? { '@list': x.map((e) => valueOf(left, e)) } : valueOf(left, x));
const con = (name: string, left: string, op: string, right: unknown, unit?: string): Con => ({ name, left, op, right, ...(unit ? { unit } : {}) });
type VersionOptions = { replaces?: Made; needed: number; perms: Perm[]; prohibitions?: Perm[]; onSilence?: string; uid?: string };
function version(o: VersionOptions): Made {
  const uid = o.uid ?? `urn:uuid:${randomUUID()}`;
  const rule = (p: Perm) => {
    const ruleUid = `${uid}#${p.name}`;
    return {
      uid: ruleUid, target: TARGET, action: 'obt:sign',
      ...(p.cons.length ? { constraint: p.cons.map((c) => ({ uid: `${ruleUid}.${c.name}`, leftOperand: c.left, operator: c.op, rightOperand: rightOf(c.left, c.right), ...(c.unit ? { unit: c.unit } : {}) })) } : {}),
      ...(p.duty ? { duty: [{ action: 'obtainConsent', consentingParty: p.duty.approver.uid }] } : {}),
      ...(p.own ? { assignee: { '@type': 'Party', uid: `${PROFILE}/terms#own` } } : {}),
    };
  };
  const m: Record<string, unknown> = { '@context': CONTEXT, '@type': 'obt:Mandate', uid, profile: PROFILE, conflict: 'prohibit', assigner: BUYER };
  if (o.replaces) { m['obt:replaces'] = o.replaces.digest; m['dct:replaces'] = o.replaces.uid; }
  Object.assign(m, { 'obt:approvers': APPROVERS.map((x) => x.approver), 'obt:approvalsNeeded': o.needed, 'obt:onSilence': o.onSilence ?? 'decline', permission: o.perms.map(rule) });
  if (o.prohibitions) m.prohibition = o.prohibitions.map(rule);
  const b64 = b64u(enc.encode(JSON.stringify(m)));
  return { digest: mandateDigestOf(b64), b64, uid, json: m };
}
const deal = () => con('deal', 'obt:stepKind', 'isAnyOf', ['accept', 'order']);
const notSession = () => con('not-session', 'obt:cap', 'eq', '0.00', EUR);
/** The rules of the buyer: free kinds; a deal up to `small` alone; `a-ask` (the owner, up to 5000.00, with a monthly total when `monthA`); `a-ask2` (the owner, up to 4000.00 and 30 days); `b-ask` (the second person, up to 5000.00 and 40 days). */
/** With `facts`, each permission with a duty reads an outside rule: without its fact, it does not hold (11.2-23). */
const credit = (P: Params) => (P.facts ? [con('credit', 'obt:outsideRule', 'eq', RULE_IRI)] : []);
const basePerms = (P: Params, small: string): Perm[] => [
  { name: 'free', cons: [con('free-kinds', 'obt:stepKind', 'isAnyOf', ['request', 'decline', 'confirm'])] },
  { name: 'small', cons: [deal(), notSession(), con('price', 'obt:amount', 'lteq', small, EUR)] },
  { name: 'a-ask', cons: [deal(), notSession(), con('price-ask', 'obt:amount', 'lteq', '5000.00', EUR), ...(P.monthA ? [con('month-cap', 'obt:monthTotal', 'lteq', '10000.00', EUR)] : []), ...credit(P)], duty: A },
  ...(P.askA2 ? [{ name: 'a-ask2', cons: [deal(), notSession(), con('price-ask2', 'obt:amount', 'lteq', '4000.00', EUR), con('days', 'obt:paymentDays', 'lteq', 30), ...credit(P)], duty: A }] : []),
  ...(P.askB ? [{ name: 'b-ask', cons: [deal(), notSession(), con('price-ask', 'obt:amount', 'lteq', '5000.00', EUR), con('days-b', 'obt:paymentDays', 'lteq', 40), ...credit(P)], duty: B }] : []),
];

/**
 * THE REFERENCE OF 12-12, written from its text: the version that the step's check names, with the permissions that
 * can no longer hold at the check taken out, and one more permission, made from the permission with a duty that held
 * for the step and names this approver (of several, the one whose `uid` sorts first), without its duty and with all
 * its constraints under their own names, and with the step's signer as its assignee, its kind, its other side and its
 * currency, the approver's limit (`lteq`, the step pays), an end (`lt`), and the total that the approver chose.
 * `holds` is read from the step by hand: each amount bound and the 30 payment days of a quote; the monthly caps of
 * these rules are far above what a run spends.
 */
function oneTouchOf(base: { made: Made; perms: Perm[]; needed: number }, step: Step, checkAt: number, approver: Passkey, choice: { limit: string; endAt: number; total?: string }, from?: string) {
  const amount = Number(step.answered.amount);
  const ended = (p: Perm) => p.cons.some((c) => c.left === 'obt:checkTime' && ((c.op === 'lt' && Date.parse(String(c.right)) / 1000 <= checkAt) || (c.op === 'lteq' && Date.parse(String(c.right)) / 1000 < checkAt)));
  const holds = (p: Perm) => p.cons.every((c) => (c.left === 'obt:amount' && c.op === 'lteq' ? amount <= Number(c.right) : c.left === 'obt:paymentDays' && c.op === 'lteq' ? 30 <= Number(c.right) : true));
  const kept = base.perms.filter((p) => !ended(p));
  const picked = kept.filter((p) => p.duty === approver && holds(p)).sort((x, y) => (x.name < y.name ? -1 : 1));
  const source = from === undefined ? picked[0] : kept.find((p) => p.name === from);
  if (source === undefined) throw new Error(`no permission for ${approver.name} held for the step: 12-12 offers no version`);
  const added: Perm = {
    name: 'one-touch', own: true,
    cons: [...source.cons.map((c) => ({ ...c })), con('touch-kind', 'obt:stepKind', 'isAnyOf', [step.payload.kind]), con('touch-to', 'obt:counterparty', 'isAnyOf', [step.payload.to]),
      con('touch-currency', 'obt:currency', 'isAnyOf', ['EUR']), con('touch-price', 'obt:amount', 'lteq', choice.limit, EUR), con('touch-end', 'obt:checkTime', 'lt', iso(choice.endAt)),
      ...(choice.total ? [con('touch-month', 'obt:monthTotal', 'lteq', choice.total, EUR)] : [])],
  };
  return { replaces: base.made, needed: base.needed, perms: [...kept.map((p) => ({ ...p, cons: [...p.cons] })), added], source: source.name } as VersionOptions & { perms: Perm[]; source: string };
}

/**
 * The ways a version can differ from the one 12-12 makes, as the replay vectors list them. `rule`: a fault in the
 * members and the rules, which the replay sees from every start; `check`: a fault that needs the check (the answer
 * `yes`, the permission that 12-12 picks), which a record from a start can hide (11.3-08 (4)). `edit` changes the
 * options of the version; `touch` changes the approval object (who signs it, what it names).
 */
/** The class of a fault: what the replay needs to see it (`gapOf`). */
type Cls = 'rule' | 'check' | 'anchor' | 'late';
type Mutation = { cls: Cls; when?: (P: Params) => boolean; edit?: (o: VersionOptions & { perms: Perm[] }, P: Params) => void; from?: (P: Params) => string; touch?: 'other' | 'two' | 'first' | 'noAnchor' | 'late' };
const addedOf = (o: { perms: Perm[] }) => o.perms[o.perms.length - 1];
const conOf = (p: Perm, name: string) => { const c = p.cons.find((x) => x.name === name); if (!c) throw new Error(`no constraint ${name}`); return c; };
const MUTATIONS: Record<string, Mutation> = {
  MORE: { cls: 'rule', edit: (o) => { const s = o.perms.find((p) => p.name === 'small')!; s.cons = s.cons.map((c) => (c.name === 'price' ? { ...c, right: '1200.00' } : c)); } },
  NO_END: { cls: 'rule', edit: (o) => { const a = addedOf(o); a.cons = a.cons.filter((c) => c.name !== 'touch-end'); } },
  HIGH: { cls: 'rule', edit: (o) => { conOf(addedOf(o), 'touch-price').right = '6000.00'; } },
  LOW: { cls: 'check', edit: (o) => { conOf(addedOf(o), 'touch-price').right = '1000.00'; } },
  TO_OTHER: { cls: 'rule', edit: (o) => { conOf(addedOf(o), 'touch-to').right = [OTHER]; } },
  TWO_SIDES: { cls: 'rule', edit: (o) => { conOf(addedOf(o), 'touch-to').right = [SELLER, OTHER]; } },
  ANY_SIGNER: { cls: 'rule', edit: (o) => { addedOf(o).own = false; } },
  ON_SILENCE: { cls: 'rule', edit: (o) => { o.onSilence = 'nothing'; } },
  PROHIBITION: { cls: 'rule', edit: (o) => { o.prohibitions = [{ name: 'no-other', cons: [con('other-side', 'obt:counterparty', 'isAnyOf', [OTHER])] }]; } },
  TWO: { cls: 'rule', edit: (o) => { const a = addedOf(o); o.perms.push({ ...a, name: 'one-touch-again', cons: a.cons.map((c) => ({ ...c })) }); } },
  KINDS: { cls: 'rule', edit: (o) => { conOf(addedOf(o), 'touch-kind').right = ['accept', 'order']; } },
  CURRENCIES: { cls: 'rule', edit: (o) => { conOf(addedOf(o), 'touch-currency').right = ['EUR', 'USD']; } },
  GTEQ: { cls: 'rule', edit: (o) => { const c = conOf(addedOf(o), 'touch-price'); c.op = 'gteq'; c.right = '1000.00'; } },
  END_LTEQ: { cls: 'rule', edit: (o) => { conOf(addedOf(o), 'touch-end').op = 'lteq'; } },
  EXTRA: { cls: 'rule', edit: (o) => { addedOf(o).cons.push(con('touch-days', 'obt:paymentDays', 'lteq', 45)); } },
  KIND_TWICE: { cls: 'rule', edit: (o) => { addedOf(o).cons.push(con('touch-kind-again', 'obt:stepKind', 'isAnyOf', ['accept'])); } },
  DROP: { cls: 'rule', edit: (o) => { const a = addedOf(o); a.cons = a.cons.filter((c) => c.name !== 'not-session'); } },
  DUTY_KEPT: { cls: 'rule', edit: (o, P) => { addedOf(o).duty = P.approver === 'A' ? A : B; } },
  SAME_UID: { cls: 'rule', edit: (o) => { o.uid = o.replaces!.uid; } },
  PICK: { cls: 'check', when: (P) => P.askA2 && P.approver === 'A', from: () => 'a-ask2' },
  WRONG_APPROVER: { cls: 'rule', touch: 'other' },
  TWO_VERSIONS: { cls: 'rule', touch: 'two' },
  FIRST: { cls: 'rule', touch: 'first' },
  // Faults of the record, with the version that 12-12 makes: no `approved` entry names the object (the step is
  // approved alone), or the first one comes after the step lapsed (12-13). The replay needs the record to see them.
  NO_ANCHOR: { cls: 'anchor', touch: 'noAnchor' },
  LATE: { cls: 'late', when: (P) => P.lapse, touch: 'late' },
};
const MUTATION_NAMES = Object.keys(MUTATIONS);

// ---- deal steps (Part 11), signed with the test keys ----
const HEADER = b64u(Buffer.from('{"alg":"ES256","typ":"obt-step+jwt"}'));
type Payload = Record<string, unknown> & { kind: string; iat: number; from: string; to?: string };
type Step = { compact: string; si: string; digest: string; payload: Payload; answered: Payload };
async function step(payload: Payload, answered?: Payload): Promise<Step> {
  // A step's members go to their two levels when it is signed (the naming rule, Part 0): `iat` at the top.
  const { iat, ...rest } = payload;
  const si = `${HEADER}.${b64u(Buffer.from(JSON.stringify({ iat, obt: rest }), 'utf8'))}`;
  const sig = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, holder[payload.from].privateKey, Buffer.from(si, 'ascii')));
  return { compact: `${si}.${b64u(sig)}`, si, digest: digestOf(Buffer.from(si, 'ascii')), payload, answered: answered ?? payload };
}
const dealId = (label: string) => b64u(sha(`OBT one touch properties: deal ${label}`).subarray(0, 16));
const quote = (label: string, amount: string, iat: number) => step({ kind: 'quote', deal: dealId(label), from: SELLER, to: BUYER, terms: { digest: digestOf(`Made-up terms: ${label}`), media_type: 'text/plain' }, terms_form: 'obt-text-1', amount, currency: 'EUR', payment_days: 30, payment_methods: [{ means: 'bank_transfer' }], governing_law: 'PT', until: iat + WEEK, iat });
const acceptOf = (q: Step, iat: number) => step({ kind: 'accept', deal: q.payload.deal, answers: q.digest, from: BUYER, to: SELLER, iat }, q.payload);

// ---- the business: its state, and the decision point as its software ----
type Entry = Record<string, unknown> & { seq: number; at: number; event: string; step?: string; mandate?: string; answer?: string; consent?: string[]; approval?: string };
type Gather = (members: Record<string, unknown> & { kind: string }, step: string) => AuthzenFact[];
class Biz {
  state: AuthzenState = { mandates: [], approvals: [], kept: [], record: [], not_sent: [] };
  clock = 0;
  compacts = new Map<string, string>();
  log: string[] = [];
  entries(): Entry[] { return this.state.record.map((t) => JSON.parse(t) as Entry); }
  lastAt() { return this.entries().at(-1)?.at ?? 0; }
  append(members: Record<string, unknown>, at: number) {
    const last = this.state.record[this.state.record.length - 1];
    this.state.record.push(JSON.stringify({ seq: this.state.record.length + 1, ...(last === undefined ? {} : { prev: digestOf(last) }), at, ...members }));
  }
  keep(s: Step, at: number) { this.state.kept.push({ step: s.compact, at }); }
  sign(s: Step) { this.state.not_sent = this.state.not_sent.filter((x) => x !== s.si); this.keep(s, this.clock); }
  async ask(s: Step, o: { approval?: string; sign?: boolean; gather?: Gather; write?: boolean; endpoint?: string } = {}) {
    const body = await authzenRequestOf(s.si, o.approval === undefined ? {} : { approval: o.approval });
    const r = await decideAuthzen(this.state, body, { rules, clock: () => this.clock, sign: o.sign ?? true, ...(o.gather ? { gather: o.gather } : {}), ...(o.endpoint ? { endpoint: o.endpoint } : {}) });
    this.log.push(`ask ${s.payload.kind} ${String(s.answered.amount)}${o.approval ? ' with an approval' : ''} at ${this.clock}: ${r.status} ${r.append.map((t) => (JSON.parse(t) as Entry).event).join(',')}`);
    if (r.status === 500 || o.write === false) return r;
    this.state.record.push(...r.append);
    this.state.not_sent.push(...r.held);
    for (const x of r.signed) {
      this.state.not_sent = this.state.not_sent.filter((y) => y !== x.signingInput);
      const c = this.compacts.get(x.signingInput);
      if (c === undefined) throw new Error(`no signed form of ${x.step}`);
      this.state.kept.push({ step: c, at: x.at });
    }
    return r;
  }
}

type Params = {
  base: number; twoVersions: boolean; needed: 1 | 2; monthA: boolean; askA2: boolean; askB: boolean; amounts: string[]; target: number;
  approver: 'A' | 'B'; stepBack: number; lapse: boolean; total: boolean; facts: boolean; restate: number;
  secondW: 'plain' | 'touch'; second: null | { who: 'A' | 'B'; when: 'before' | 'after'; logged: boolean }; later: null | 'feb' | 'march';
  reask: boolean; recheck: boolean; plainFirst: boolean;
  /** A hand-made record (P5): the version in force named again at each call, at set times. */
  pins?: boolean;
  /** A hand-made record (P5): the first accept in the month before the others. */
  firstEarly?: boolean;
};
function paramsOf(seed: number): Params {
  const r = rng(seed * 7919 + 13);
  const n = 1 + Math.floor(r() * 3);
  const amounts = Array.from({ length: n }, () => pick(r, ['800.00', '1500.00', '2500.00']));
  const asks = amounts.flatMap((a, i) => (Number(a) > 1100 ? [i] : []));
  if (asks.length === 0) { amounts[n - 1] = pick(r, ['1500.00', '2500.00']); asks.push(n - 1); }
  const askB = r() < 0.5;
  const lapse = r() < 0.25;
  let target = pick(r, asks);
  // A step that lapses closes its quote a week on: it is the last accept, so no later accept is checked after it.
  if (lapse && target !== n - 1) { [amounts[target], amounts[n - 1]] = [amounts[n - 1], amounts[target]]; target = n - 1; }
  return {
    base: r() < 0.5 ? T0 - 12 * DAY : T0 + 600, twoVersions: r() < 0.4, needed: r() < 0.35 ? 2 : 1, monthA: r() < 0.5, askA2: r() < 0.5, askB,
    amounts, target, approver: askB && r() < 0.4 ? 'B' : 'A', stepBack: pick(r, [-25, -10, 0]), lapse, total: r() < 0.4,
    facts: r() < 0.4, restate: pick(r, [0, 0.3, 0.7]), secondW: r() < 0.5 ? 'plain' : 'touch',
    second: r() < 0.55 ? { who: r() < 0.5 ? 'A' : 'B', when: r() < 0.5 ? 'before' : 'after', logged: r() < 0.6 } : null,
    later: r() < 0.6 ? (r() < 0.5 ? 'feb' : 'march') : null,
    reask: r() < 0.5, recheck: r() < 0.3, plainFirst: r() < 0.3,
  };
}

/** What a run made, and where: the facts the predicates of the text read. */
type Run = {
  biz: Biz; P: Params; mutation: string | null; chain: Made[]; w: Made; wIndex: number; wSeq: number; target: Step; check: Entry;
  wObjects: Set<string>; needed: Approval[]; all: Approval[]; readsTotal: boolean; probe: Step; probeQuote: Step; fails: string[];
  /** The state just before the new version's `mandate` entry, the version given while it waits (12-13), and its time. */
  beforeW: AuthzenState; wAt: number;
};

/**
 * One run: the reference software writes the record. With `mutation`, the version of the one touch is made in that
 * wrong way (and the approval object, for `touch`); the record is the same up to its `mandate` entry, after which the
 * decision point would stop (P3), so the rest is written by hand: the second object and the version named again.
 */
async function generate(seed: number, mutation: string | null, over: Partial<Params> = {}): Promise<Run> {
  const P: Params = { ...paramsOf(seed), ...over };
  const r = rng(seed * 104729 + 7);
  const M = mutation === null ? null : MUTATIONS[mutation];
  const biz = new Biz();
  const fails: string[] = [];
  const expectThat = (ok: boolean, why: string) => { if (!ok) fails.push(why); };
  const needed: Approval[] = []; const all: Approval[] = [];
  const addApproval = (a: Approval, isNeeded: boolean) => { biz.state.approvals.push(a.record); all.push(a); if (isNeeded) needed.push(a); };
  const approver = P.approver === 'A' ? A : B;
  // The first version, approved by as many as it needs (11-08), in force at `base`.
  const v1Perms = basePerms(P, '1000.00');
  const V1 = version({ needed: P.needed, perms: v1Perms });
  biz.state.mandates.push(V1.b64);
  for (const who of APPROVERS.slice(0, P.needed)) addApproval(await approve(who, [V1.digest], P.base - 100), true);
  biz.append({ event: 'mandate', mandate: V1.digest }, P.base);
  biz.clock = P.base;
  const chain: Made[] = [V1];
  let cur = { made: V1, perms: v1Perms, needed: P.needed };
  if (P.twoVersions) {
    const perms = basePerms(P, '1100.00');
    const V2 = version({ replaces: V1, needed: P.needed, perms });
    biz.state.mandates.push(V2.b64);
    for (const who of APPROVERS.slice(0, P.needed)) addApproval(await approve(who, [V2.digest], P.base + 200), true);
    biz.append({ event: 'mandate', mandate: V2.digest }, P.base + 300);
    biz.clock = P.base + 300;
    chain.push(V2);
    cur = { made: V2, perms, needed: P.needed };
  }
  let inForce = cur.made;
  /**
   * The version in force named again (11.3-03), at a time between the last entry and the clock: a start. A hand-made
   * record (`pins`) names it at each call, at the clock or at the time given.
   */
  const restate = (pin?: number) => {
    if (P.pins) { const at = pin ?? biz.clock; if (at >= biz.lastAt() && at <= biz.clock) biz.append({ event: 'mandate', mandate: inForce.digest }, at); return; }
    if (r() < P.restate) { const at = biz.lastAt() + Math.floor(r() * Math.max(0, biz.clock - biz.lastAt())); biz.append({ event: 'mandate', mandate: inForce.digest }, at); }
  };
  // The quotes and the accepts: the business keeps each quote at its iat.
  const quotes: Step[] = []; const accepts: Step[] = [];
  for (const [j, amount] of P.amounts.entries()) {
    const early = P.firstEarly === true && j === 0;
    const q = await quote(`${seed} ${j}`, amount, early ? T0 - 5 * DAY : T0 + 3000 + j * 10);
    quotes.push(q); biz.keep(q, q.payload.iat);
    const a = await acceptOf(q, early ? T0 - 5 * DAY + 600 : T0 + 3600 + j * 1800);
    accepts.push(a); biz.compacts.set(a.si, a.compact);
  }
  const target = accepts[P.target];
  // The facts of each step: the outside rule that the permissions with a duty read (`credit`) passes.
  const factsOf: Gather = () => (P.facts ? [{ fact: 'outside_rule', rule: RULE_IRI, result: 'pass' }] : []);
  let w: Made | null = null; let check: Entry | null = null; const wObjects = new Set<string>();
  let wSeq = 0; let lapsed = false; let beforeW: AuthzenState | null = null; let wAt = 0;
  for (const [j, a] of accepts.entries()) {
    biz.clock = Math.max(biz.clock, a.payload.iat + 5);
    // A hand-made record names the version again before the month, more than 300 seconds before the step's iat, and
    // within 300 seconds of it: a start of each kind (P5).
    if (P.pins && j === P.target) { if (P.base < T0) restate(T0 - 100); restate(a.payload.iat - 400); restate(a.payload.iat - 100); } else restate();
    const res = await biz.ask(a, { gather: factsOf });
    expectThat(res.status === 200, `the check of accept ${j} answers ${res.status}: ${JSON.stringify(res.body)}`);
    const c = biz.entries().filter((e) => e.event === 'checked' && e.step === a.digest).at(-1);
    if (!c) { expectThat(false, `no check of accept ${j}`); continue; }
    if (c.answer === 'yes') continue;
    expectThat(c.answer === 'ask' && (c.consent ?? []).includes(A.approver.uid), `accept ${j} is checked ${c.answer} ${JSON.stringify(c.consent)}`);
    if (j !== P.target) {
      biz.clock += 10;
      const ap = await approve(A, [a.digest], biz.clock);
      addApproval(ap, true);
      const s = await biz.ask(a, { approval: ap.digest });
      expectThat(s.signed.length === 1, `accept ${j} with the owner's approval is not signed: ${JSON.stringify(s.body)}`);
      continue;
    }
    // The one touch (12.5): the approver asks for the wider version on the page of the `ask`; 12-12 makes it.
    check = c;
    if (P.recheck) {
      // A plain new version comes into force after the step's first check (11-08), and the decision point checks the
      // step again under it (11.4-04), from the facts logged before its first check (11-15). The one touch answers that
      // check (12-12).
      biz.clock += 10;
      const perms = basePerms(P, '1050.00');
      const vr = version({ replaces: cur.made, needed: P.needed, perms });
      biz.state.mandates.push(vr.b64);
      for (const who of APPROVERS.slice(0, P.needed)) addApproval(await approve(who, [vr.digest], biz.clock), true);
      biz.clock += 10;
      biz.append({ event: 'mandate', mandate: vr.digest }, biz.clock);
      chain.push(vr); inForce = vr; cur = { made: vr, perms, needed: P.needed };
      biz.clock += 10;
      const again = await biz.ask(a, { gather: factsOf });
      const c2 = biz.entries().filter((e) => e.event === 'checked' && e.step === a.digest).at(-1);
      expectThat(again.status === 200 && c2?.mandate === vr.digest && c2.answer === 'ask', `the step is not checked again under the plain new version: ${again.status} ${JSON.stringify(again.body)}`);
      if (c2?.mandate === vr.digest) check = c2;
    }
    biz.clock += 20;
    const opts = oneTouchOf(cur, a, check.at, approver, { limit: '3000.00', endAt: T0 + 60 * DAY, ...(P.total ? { total: '20000.00' } : {}) }, M?.from?.(P));
    M?.edit?.(opts, P);
    w = version(opts);
    biz.state.mandates.push(w.b64);
    // The passkey's clock may be behind the record's (12-01): `time` before the check, never before the step's `iat` (12-07 (6)).
    const tau = biz.clock + P.stepBack;
    const signer = M?.touch === 'other' ? other(approver) : approver;
    const names = M?.touch === 'two' ? [a.digest, w.digest, cur.made.digest] : [a.digest, w.digest];
    const obj = await approve(signer, names, tau);
    addApproval(obj, true); wObjects.add(obj.digest);
    if (M?.touch === 'first') addApproval(await approve(A, [a.digest, V1.digest], tau), false);
    restate();
    // 12-13: the software logs `approved` for an object of the step only while it has not signed it, and the step has
    // not closed or lapsed. The objects that come before the version's `mandate` entry come before the signing.
    // The faults of the record: `noAnchor` approves and signs the step with an approval of the step alone, and logs no
    // object of the version; `late` logs the object only after the step lapsed.
    const noAnchor = M?.touch === 'noAnchor'; const late = M?.touch === 'late';
    const later = !noAnchor && !late && (P.second?.when === 'before' || (P.needed === 2 && P.secondW === 'touch' && M?.touch !== 'other'));
    const first = noAnchor ? await approve(approver, [a.digest], tau) : obj;
    if (noAnchor) addApproval(first, true);
    if (P.plainFirst && !noAnchor && !late) {
      // The approver approves the step alone first, through a PEP that does not sign (11.4-06): the decision point logs
      // `approved`, and the step stays held. That entry comes before the one touch's own (11.3-08 (4)).
      const pl = await approve(approver, [a.digest], tau);
      addApproval(pl, true);
      await biz.ask(a, { approval: pl.digest, sign: false });
      if (!biz.entries().some((e) => e.event === 'approved' && e.step === a.digest && e.approval === pl.digest)) {
        // A dishonest object already in the state (TWO_VERSIONS, FIRST: it names a version in force) stops the decision
        // point: the entry by hand, as for the one touch below.
        expectThat(mutation !== null, `the approval of the step alone is not logged: ${biz.log.at(-1)}`);
        biz.clock += 1; biz.append({ event: 'approved', step: a.digest, approval: pl.digest }, biz.clock);
      }
    }
    if (!late) {
      const s = await biz.ask(a, { approval: first.digest, sign: !P.lapse && !later });
      if (!biz.entries().some((e) => e.event === 'approved' && e.step === a.digest && e.approval === first.digest)) {
        // Only a dishonest one touch may meet a decision point that logs no `approved` entry: written by hand, as such a
        // software would (the replay judges the version before the step).
        expectThat(mutation !== null, `the one touch object is not logged: ${JSON.stringify(s.body)}`);
        biz.clock += 1; biz.append({ event: 'approved', step: a.digest, approval: first.digest }, biz.clock);
        if (!P.lapse) { biz.append({ event: 'signed', step: a.digest }, biz.clock); biz.sign(a); }
      } else if (!P.lapse && !later) expectThat(s.signed.length === 1, `the one touch does not sign the step: ${JSON.stringify(s.body)}`);
    }
    const open = () => !noAnchor && !lapsed && !biz.entries().some((e) => e.event === 'signed' && e.step === a.digest);
    if (P.lapse) {
      // The step lapses after its `approved` entry: the quote it accepts closes (11.4-07).
      biz.clock = Number(quotes[j].payload.until) + 10;
      restate();
      await biz.ask(a);
      lapsed = biz.entries().some((e) => e.event === 'lapsed' && e.step === a.digest);
      if (!lapsed) {
        // A decision point stops on a dishonest version that the record already shows (P3): the lapse by hand.
        expectThat(mutation !== null, `the held step is not lapsed after its quote closed: ${biz.log.at(-1)}`);
        biz.append({ event: 'lapsed', step: a.digest, then: 'decline' }, biz.clock);
        biz.state.not_sent = biz.state.not_sent.filter((x) => x !== a.si);
        lapsed = true;
      }
      if (late) { biz.clock += 2; biz.append({ event: 'approved', step: a.digest, approval: obj.digest }, biz.clock); }
    }
    let tau2 = tau;
    if (P.needed === 2) {
      // The second approver approves the version on its own page (11-08, 12-11), or in one touch with the step too.
      biz.clock += 10; tau2 = biz.clock;
      // For a wrong approver, the right one makes no one touch: with it, the version is the one 12-12 makes (11.3-08 (4)).
      const touch = P.secondW === 'touch' && M?.touch !== 'other';
      const ap2 = await approve(other(signer), touch ? [a.digest, w.digest] : [w.digest], tau2);
      addApproval(ap2, true);
      if (touch) { wObjects.add(ap2.digest); if (open()) biz.append({ event: 'approved', step: a.digest, approval: ap2.digest }, biz.clock); }
    }
    const secondWho = M?.touch === 'other' ? signer : P.second?.who === 'A' ? A : B;
    if (P.second?.when === 'before') {
      biz.clock += 5;
      const ap3 = await approve(secondWho, [a.digest, w.digest], biz.clock);
      addApproval(ap3, false); wObjects.add(ap3.digest);
      if (P.second.logged && open()) biz.append({ event: 'approved', step: a.digest, approval: ap3.digest }, biz.clock);
    }
    if (open()) {
      // The step is signed now, with the first object (11.4-06).
      biz.clock += 3;
      const t = await biz.ask(a, { approval: obj.digest });
      if (!biz.entries().some((e) => e.event === 'signed' && e.step === a.digest)) {
        expectThat(mutation !== null, `the one touch does not sign the step: ${JSON.stringify(t.body)}`);
        biz.append({ event: 'signed', step: a.digest }, biz.clock); biz.sign(a);
      }
    }
    // 12-13: in force after the step's `signed` or `lapsed` entry, not before the approval's time.
    restate();
    const at = Math.max(biz.clock, tau, tau2, biz.lastAt());
    biz.clock = at;
    beforeW = Object.fromEntries(Object.entries(biz.state).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])) as unknown as AuthzenState;
    wAt = at;
    biz.append({ event: 'mandate', mandate: w.digest }, at);
    wSeq = biz.state.record.length;
    chain.push(w); inForce = w;
    cur = { made: w, perms: opts.perms, needed: P.needed };
    if (P.second?.when === 'after') {
      biz.clock += 15;
      const ap3 = await approve(secondWho, [a.digest, w.digest], biz.clock);
      addApproval(ap3, false); wObjects.add(ap3.digest); // kept: the step is signed or lapsed (12-13)
    }
    if (mutation === null && P.reask && !P.lapse) {
      // A PEP asks again about the signed step (11.4-07), with the latest object over it: the decision point answers,
      // and writes nothing (12-13: no `approved` entry for a step that the software has signed).
      biz.clock += 5;
      const x = [...all].reverse().find((ap) => ap.names.includes(a.digest))!;
      const re = await biz.ask(a, { approval: x.digest });
      expectThat(re.status !== 500 && re.append.length === 0, `a PEP asks again after the signing, and the decision point answers ${re.status} and writes ${re.append.map((t) => (JSON.parse(t) as Entry).event).join(',') || 'nothing'}`);
      // With no approval, from a software that offers an access request endpoint: no access request, as its approval
      // page would log an `approved` entry after the step's `signed` entry (11.4-05, 12-13).
      biz.clock += 1;
      const none = await biz.ask(a, { endpoint: ENDPOINT });
      const ctx = (none.body as { context?: { reason?: string; access_request?: unknown } }).context;
      expectThat(none.status === 200 && none.append.length === 0 && ctx?.reason === 'approval_required' && ctx.access_request === undefined, `a PEP asks again after the signing with no approval, and the decision point answers ${none.status} ${JSON.stringify(none.body).slice(0, 300)} and writes ${none.append.length} entries`);
    }
    if (mutation !== null) break; // the decision point stops on such a version (P3): no call after it
  }
  if (w === null || check === null) throw new Error(`seed ${seed}: no one touch was made: ${biz.log.join(' ; ')}`);
  // A later step under the new version: in the same month, or in the next (the decision point names the version again).
  if (mutation === null && P.later) {
    const at = P.later === 'feb' ? biz.clock + 600 : T0 + 29 * DAY + 3600;
    const q = await quote(`${seed} later`, '1500.00', at - 600);
    biz.keep(q, q.payload.iat);
    const a = await acceptOf(q, at); biz.compacts.set(a.si, a.compact);
    biz.clock = Math.max(biz.clock, at + 5);
    restate();
    const res = await biz.ask(a, { gather: factsOf });
    expectThat(res.status === 200 && res.signed.length === 1, `the later step under the new version is not signed: ${res.status} ${JSON.stringify(res.body)}`);
  } else if (mutation !== null) {
    biz.clock += 30; restate();
  }
  // The probe: a fresh small accept, asked at the end and never written (P1, P3).
  const probeQuote = await quote(`${seed} probe`, '900.00', biz.clock + 10);
  biz.keep(probeQuote, probeQuote.payload.iat);
  const probe = await acceptOf(probeQuote, biz.clock + 20); biz.compacts.set(probe.si, probe.compact);
  biz.clock += 25;
  const readsTotal = [chain[chain.length - 2], w].some((v) => ((v.json.permission ?? []) as Array<{ constraint?: Array<{ leftOperand: string }> }>).some((p) => (p.constraint ?? []).some((c) => TOTALS.has(c.leftOperand))));
  // 11.3-04: a step's `signed` entry is its last; the reference software writes no entry of a step after it.
  for (const e of biz.entries()) if (e.event === 'signed' && biz.entries().some((x) => x.seq > e.seq && x.step === e.step)) expectThat(mutation !== null, `an entry of a step after its signed entry (${e.seq}): ${biz.log.join(' ; ')}`);
  return { biz, P, mutation, chain, w, wIndex: chain.indexOf(w), wSeq, target, check, wObjects, needed, all, readsTotal, probe, probeQuote, fails, beforeW: beforeW!, wAt };
}

// ---- exports (11.3-06) ----
type Export = Record<string, unknown> & { record: Array<string | { left_out: string }> };
/** The export of the whole record (`start` 1) or of the record from a start, as `stateFrom` gives it: no more than the rules ask for. */
async function exportOf(run: Run, start = 1, o: { leftOut?: number; approvalsOut?: string; edit?: (e: Entry) => Record<string, unknown> | undefined } = {}): Promise<Export> {
  const st = start === 1 ? run.biz.state : await stateFrom(run.biz.state, start);
  const named = new Set(run.biz.entries().filter((e) => e.event === 'mandate').map((e) => e.mandate));
  let record: Array<string | { left_out: string }> = st.record;
  if (o.edit) {
    // An entry changed: the chain is made again after it, as a software that wrote it so would.
    const out: string[] = []; let prev: string | undefined;
    for (const t of st.record) {
      const read = JSON.parse(t) as Entry;
      if (prev !== undefined) read.prev = prev;
      const e = o.edit(read) ?? read;
      const text = JSON.stringify(e);
      out.push(text); prev = digestOf(text);
    }
    record = out;
  }
  if (o.leftOut !== undefined) record = record.map((t) => (typeof t === 'string' && (JSON.parse(t) as Entry).seq === o.leftOut ? { left_out: digestOf(t) } : t));
  return {
    type: 'obt-mandate-export-1', mandates: run.biz.state.mandates.filter((b) => named.has(mandateDigestOf(b))),
    approvals: st.approvals.filter((a) => o.approvalsOut === undefined || digestOf(Buffer.from(String(a.approval), 'base64url')) !== o.approvalsOut),
    kept: st.kept, record, timestamps: [], ...(st.not_sent.length ? { not_sent: st.not_sent } : {}),
  };
}
const replay = (x: Export) => replayMandate(x, { rules });
/** The verdicts of an export that the replay refuses whole: it lists nothing set aside. */
const REFUSALS = new Set(['bad_export', 'bad_mandate', 'version_not_approved', 'bad_record', 'no_rules']);
const startsOf = (run: Run) => run.biz.entries().filter((e) => e.event === 'mandate' && e.seq > 1);

/**
 * THE GAP of 11.3-08 (4) and 11.4-12, per class of fault, as a predicate over an export from `start` (null: the whole
 * record) with entry `leftOut` left out. Where it holds, the replay may pass a version that the whole record shows is
 * not the one 12-12 makes; elsewhere it shall not (P2). Read from the text:
 * - an entry left out (never a `mandate` entry, 11.3-06), for its class: for `check`, when the version that the check
 *   names or the new version reads a total or a count, an entry before the check that can lie in its window, as the
 *   `at` of the next entry that the export holds bounds its time (6) (the month of the check holds each window of
 *   these rules); an entry of the step after the check stops no check run again, and an export that lacks the check
 *   or the first `approved` entry is `bad_mandate`; for `late`, the step's `lapsed` entry (the export then lacks it),
 *   or its `approved` entry, which leaves the export as one of the class `anchor`; for `anchor` and `rule`, none;
 * - `check`, a fault that needs the check (the permission that 12-12 picks, the answer `yes`): the step's `iat` is at
 *   most 300 seconds after the start, so an entry of the step, a fact too, may lie before it (the replay runs the
 *   check of such a step again for no step); or, for a version after the start's, the start is in the window of a
 *   total or a count that the check reads (6);
 * - `anchor`, a version that no `approved` entry names with the step: the export holds no such entry and no fact of
 *   the step, the step's `iat` is at most 300 seconds after the start, and the version is the start's, one before it,
 *   or the one that replaces it;
 * - `late`, a first `approved` entry after the step's `lapsed` entry: the export lacks the `lapsed` entry;
 * - `rule`, a fault in the members or the rules: never.
 */
function gapOf(run: Run, cls: Cls, start: Entry | null, leftOut?: number): boolean {
  if (cls === 'rule') return false;
  const entries = run.biz.entries();
  const step = run.target.digest;
  if (leftOut !== undefined) {
    const e = entries.find((x) => x.seq === leftOut);
    if (e === undefined) throw new Error(`no entry ${leftOut}`);
    if (e.event === 'mandate') throw new Error(`entry ${leftOut} is a mandate entry, which an export never leaves out (11.3-06)`);
    const next = entries.find((x) => x.seq > leftOut);
    if (cls === 'check' && run.readsTotal && e.seq < run.check.seq && (next?.at ?? Infinity) >= monthStart(run.check.at)) return true;
    if (cls === 'late' && e.event === 'lapsed' && e.step === step) return true;
    if (cls === 'late' && e.event === 'approved' && e.step === step && !entries.some((x) => x.seq !== leftOut && x.event === 'approved' && x.step === step && run.wObjects.has(String(x.approval)))) return gapOf(run, 'anchor', start, leftOut);
  }
  if (start === null) return false;
  const iS = run.chain.findIndex((v) => v.digest === start.mandate);
  const iatBefore = run.target.payload.iat - TOL <= start.at;
  if (cls === 'check') {
    // A fact of the step after the start, or a version that W replaces put in force after it, puts the step's check
    // after the start (11.3-04, 11.3-08 (4)): an export that lacks it, or the only first `approved` entry, is `bad_mandate`.
    const out = entries.find((x) => x.seq === leftOut);
    const ofW = (x: Entry) => x.event === 'approved' && x.step === step && run.wObjects.has(String(x.approval));
    const lacks = out !== undefined && (out.seq === run.check.seq || (ofW(out) && !entries.some((x) => x.seq !== out.seq && ofW(x))));
    if (lacks && (run.wIndex > iS + 1 || entries.some((e) => e.seq >= start.seq && e.seq !== leftOut && e.event === 'fact' && e.step === step))) return false;
    if (iatBefore) return true;
    // The step's `iat` is more than 300 seconds after the start, so its check and its first `approved` entry are after
    // it (11.3-04): an export that lacks either (with no later `approved` entry of the version to stand in) is
    // `bad_mandate` (11.3-08 (4)), the window of a total or not.
    if (lacks) return false;
    return run.wIndex > iS && run.readsTotal && start.at >= monthStart(run.check.at);
  }
  if (cls === 'anchor') return iatBefore && run.wIndex <= iS + 1 && !entries.some((e) => e.seq >= start.seq && e.seq !== leftOut && e.event === 'fact' && e.step === step);
  const lapsed = entries.find((e) => e.event === 'lapsed' && e.step === step);
  return lapsed !== undefined && start.seq > lapsed.seq;
}
/**
 * THE REMEDY of 11.3-08 (4): an export that starts more than 300 seconds before the `iat` of the step, before the
 * window of each total or count that the version the check names or the new version reads at the check, and leaves
 * out or sets aside no entry before the new version's `mandate` entry (`exportOf` from a start leaves out none).
 */
const remedyOf = (run: Run, start: Entry) => start.at < run.target.payload.iat - TOL && (!run.readsTotal || start.at < monthStart(run.check.at));

// ---- the runs ----
// A wider search on demand: OBT_ONE_TOUCH_SEEDS=400 (and OBT_ONE_TOUCH_FROM, the first seed).
const SEEDS = Number(process.env.OBT_ONE_TOUCH_SEEDS ?? 40);
const FIRST_SEED = Number(process.env.OBT_ONE_TOUCH_FROM ?? 1);
const MUTATIONS_PER_SEED = 3;
const stats = {
  honest: 0, honestStarts: 0, probeStarts: 0, gapOk: 0, gapChecked: 0, remedyStarts: 0, leftOutTried: 0, mutated: 0, lapse: 0, needed2: 0, second: 0,
  secondLogged: 0, march: 0, facts: 0, stepBack: 0, setAsideTried: 0, approvalsOutTried: 0, ruleStarts: 0, mutations: new Set<string>(),
  reask: 0, recheck: 0, plainFirst: 0, damageTried: 0, damageStops: 0, damageTouchTried: 0, damageTouchStops: 0, damageWaitTried: 0,
  /** Per way of MUTATIONS: runs, starts, remedy starts, and starts or left-out entries in its gap. */
  perWay: Object.fromEntries(Object.keys(MUTATIONS).map((n) => [n, { runs: 0, starts: 0, remedyStarts: 0, gapTried: 0 }])) as Record<string, { runs: number; starts: number; remedyStarts: number; gapTried: number }>,
};
const failures: Record<'P1' | 'P2' | 'P3' | 'P4' | 'gen', string[]> = { P1: [], P2: [], P3: [], P4: [], gen: [] };
const say = (run: Run, why: string) => `seed params ${JSON.stringify(run.P)} mutation ${run.mutation}: ${why}\n    ${run.biz.log.join(' ; ')}\n    ${run.biz.state.record.map((t) => { const e = JSON.parse(t) as Entry; return `${e.seq}@${e.at} ${e.event}${e.answer ? `:${e.answer}` : ''}${e.mandate ? ` ${e.mandate.slice(19, 25)}` : ''}${e.step ? ` ${e.step.slice(7, 12)}` : ''}`; }).join(' | ')}`;

async function honest(seed: number) {
  const run = await generate(seed, null);
  stats.honest++;
  if (run.P.lapse) stats.lapse++;
  if (run.P.needed === 2) stats.needed2++;
  if (run.P.second) stats.second++;
  if (new Set(run.biz.entries().filter((e) => e.event === 'approved' && e.step === run.target.digest && run.wObjects.has(String(e.approval))).map((e) => e.approval)).size > 1) stats.secondLogged++;
  if (run.P.later === 'march') stats.march++;
  if (run.biz.entries().some((e) => e.event === 'fact' && e.step === run.target.digest)) stats.facts++;
  if (run.P.stepBack < 0) stats.stepBack++;
  if (run.P.reask && !run.P.lapse) stats.reask++;
  if (run.P.recheck) stats.recheck++;
  if (run.P.plainFirst) stats.plainFirst++;
  for (const f of run.fails) failures.gen.push(say(run, f));
  // P1: whole, and from each start. A step whose answer an outside rule's logged answer decided is `not_checked`: the
  // replay rests it on the software's word (11.3-08 (6)), as in authzenRandom.test.ts.
  const whole = await replay(await exportOf(run));
  const outsideOnly = whole.verdict === 'not_checked' && whole.steps.every((x) => x.code === 'ok' || x.code === 'approved' || (x.code === 'not_checked' && x.detail === 'an outside rule\'s logged answer decided it'));
  if (whole.verdict !== 'ok' && !outsideOnly) failures.P1.push(say(run, `the whole honest record is ${whole.verdict}: ${whole.detail} ${JSON.stringify(whole.steps.filter((x) => x.code !== 'ok' && x.code !== 'approved'))}`));
  for (const s of startsOf(run)) {
    stats.honestStarts++;
    const rep = await replay(await exportOf(run, s.seq));
    const bad = rep.steps.filter((x) => !['ok', 'approved', 'not_checked'].includes(x.code));
    if (!['ok', 'not_checked'].includes(rep.verdict) || bad.length) failures.P1.push(say(run, `from entry ${s.seq} the honest record is ${rep.verdict}: ${rep.detail} ${JSON.stringify(bad)}`));
  }
  // P1: the decision point on the whole record, and on the record from each start not after the one it names.
  const body = await authzenRequestOf(run.probe.si);
  const opts = { rules, clock: () => run.biz.clock, sign: false };
  const res = await decideAuthzen(run.biz.state, body, opts);
  if (res.status === 500) failures.P1.push(say(run, `the decision point answers 500 on the whole honest record: ${String(res.body)}`));
  else if (res.start !== undefined) {
    for (const s of startsOf(run).filter((x) => x.seq <= res.start!)) {
      stats.probeStarts++;
      const tail = await decideAuthzen(await stateFrom(run.biz.state, s.seq, { listed: [run.probeQuote.digest] }), body, opts);
      if (tail.status === 500) failures.P1.push(say(run, `the decision point answers 500 from entry ${s.seq}, not after its start ${res.start}: ${String(tail.body)}`));
      else if (JSON.stringify({ ...tail, start: 0 }) !== JSON.stringify({ ...res, start: 0 }) || tail.start !== res.start) failures.P1.push(say(run, `from entry ${s.seq} the decision point answers otherwise: ${JSON.stringify(tail.body)} / ${JSON.stringify(res.body)}`));
    }
  }
  // P3 on the honest record: an approval record it needs left out, the step's check or its first `approved` entry set aside.
  const firstApproved = new Map<string, string>();
  for (const e of run.biz.entries()) if (e.event === 'approved' && !firstApproved.has(String(e.step))) firstApproved.set(String(e.step), String(e.approval));
  for (const a of run.needed) {
    // Needed: the object of a step's first `approved` entry (11.3-08 (4), (7)), and an approval of a version that no
    // other record of the same approver approves (11-08). A later object over the same step and version, whose
    // approver approves the version in another record too, is not: without it, the replay reads the same.
    const first = a.names.some((n) => firstApproved.get(n) === a.digest);
    const versions = a.names.filter((n) => n.startsWith('obt-mandate:'));
    const covered = versions.length > 0 && run.all.some((x) => x !== a && x.who === a.who && versions.every((n) => x.names.includes(n)));
    if (!first && covered) continue;
    stats.approvalsOutTried++;
    const rep = await replay(await exportOf(run, 1, { approvalsOut: a.digest }));
    if (rep.verdict === 'ok') {
      failures.P3.push(say(run, `the honest record with the approval of ${JSON.stringify(a.names)} by ${a.who.name} left out is ok`));
      if (process.env.OBT_ONE_TOUCH_DUMP) (await import('node:fs')).writeFileSync(`${process.env.OBT_ONE_TOUCH_DUMP}/p3-${failures.P3.length}.json`, JSON.stringify({ export: await exportOf(run, 1, { approvalsOut: a.digest }), target: run.target.digest, left: a.digest }));
    }
  }
  const anchor = run.biz.entries().find((e) => e.event === 'approved' && e.step === run.target.digest && run.wObjects.has(String(e.approval)));
  for (const [what, seq, edit] of [['the check', run.check.seq, (e: Entry) => ({ ...e, answer: 'maybe' })], ['the first approved entry', anchor?.seq, (e: Entry) => ({ ...e, approval: 7 })]] as const) {
    if (seq === undefined) continue;
    stats.setAsideTried++;
    const x = await exportOf(run, 1, { edit: (e) => (e.seq === seq ? edit(e) : undefined) });
    const rep = await replay(x);
    if (!REFUSALS.has(rep.verdict) && !rep.setAside.some((y) => y.part === 'record' && y.seq === seq)) failures.gen.push(say(run, `${what} (entry ${seq}) edited is not set aside: ${rep.verdict} ${rep.detail}`));
    if (rep.verdict === 'ok') failures.P3.push(say(run, `the honest record with ${what} (entry ${seq}) set aside is ok`));
  }
  // 11.4-08: an approval record whose object is not base64url is set aside. It stops the decision point (500) only
  // when an `approved` entry of a step that an object names with a version names it, and no `approved` entry before
  // it names an object of that version that can be read: that version cannot be read then (11.3-08 (4)). As for any
  // record set aside, a version that the other records no longer approve, as 11-08 says, by the time of its `mandate`
  // entry, stops it too (11.3-08 (3)). Else the decision point answers as before. Damaged here: each approval of a
  // step alone that an `approved` entry names, each one-touch object, and each approval of the new version alone.
  const wAt = run.biz.entries().find((e) => e.event === 'mandate' && e.mandate === run.w.digest)!.at;
  const stillApproved = (gone: Approval) => {
    const firstBy = new Map<string, number>();
    for (const x of run.all) if (x !== gone && x.names.includes(run.w.digest)) firstBy.set(x.who.name, Math.min(firstBy.get(x.who.name) ?? Infinity, x.time));
    const times = [...firstBy.values()].sort((p, q) => p - q);
    return times.length >= run.P.needed && times[run.P.needed - 1] <= wAt;
  };
  for (const a of run.all.filter((x) => x.names.every((n) => !n.startsWith('obt-mandate:') || n === run.w.digest))) {
    const named = run.biz.entries().filter((e) => e.event === 'approved' && e.approval === a.digest);
    const touch = a.names.includes(run.w.digest);
    if (named.length === 0 && !touch) continue;
    stats.damageTried++;
    if (touch) stats.damageTouchTried++;
    const readable = (x: Entry) => x.event === 'approved' && x.step === run.target.digest && run.wObjects.has(String(x.approval)) && x.approval !== a.digest;
    const first = run.biz.entries().find(readable);
    const stops = !stillApproved(a) || named.some((e) => e.step === run.target.digest && (first === undefined || e.seq < first.seq));
    if (stops) { stats.damageStops++; if (touch) stats.damageTouchStops++; }
    // While the version waits (12-13), the decision point reads no such version: the damage changes no answer (11.4-08).
    if (run.beforeW.approvals.includes(a.record)) {
      stats.damageWaitTried++;
      const ask = await authzenRequestOf(run.target.si);
      const wOpts = { rules, clock: () => run.wAt, sign: false };
      const plain = await decideAuthzen(run.beforeW, ask, wOpts);
      const hurt = await decideAuthzen({ ...run.beforeW, approvals: run.beforeW.approvals.map((x) => (x === a.record ? { ...x, approval: 'AAAAA' } : x)) }, ask, wOpts);
      if (plain.status === 500 || JSON.stringify(hurt) !== JSON.stringify(plain)) failures.P3.push(say(run, `the approval of ${JSON.stringify(a.names)} damaged while the version waits: the decision point answers ${hurt.status} ${JSON.stringify(hurt.body).slice(0, 200)}, and undamaged ${plain.status} ${JSON.stringify(plain.body).slice(0, 200)}`));
    }
    const st = { ...run.biz.state, approvals: run.biz.state.approvals.map((x) => (x === a.record ? { ...x, approval: 'AAAAA' } : x)) };
    const got = await decideAuthzen(st, body, opts);
    if ((got.status === 500) !== stops) failures.P3.push(say(run, `the approval of ${JSON.stringify(a.names)} damaged: the decision point answers ${got.status}, and 11.4-08 says ${stops ? '500' : 'no 500'}: ${JSON.stringify(got.body).slice(0, 300)}`));
    else if (!stops && JSON.stringify({ ...got, start: 0 }) !== JSON.stringify({ ...res, start: 0 })) failures.P3.push(say(run, `the approval of ${JSON.stringify(a.names)} damaged: the decision point answers otherwise: ${JSON.stringify(got.body).slice(0, 300)}`));
  }
}

async function dishonest(seed: number, name: string) {
  const run = await generate(seed, name);
  const M = MUTATIONS[name];
  stats.mutated++; stats.mutations.add(name);
  const way = stats.perWay[name];
  way.runs++;
  for (const f of run.fails) failures.gen.push(say(run, f));
  // P3: the whole record, and the decision point on it.
  const whole = await replay(await exportOf(run));
  if (whole.verdict !== 'bad_mandate') failures.P3.push(say(run, `the whole record is ${whole.verdict}, not bad_mandate: ${whole.detail}`));
  const res = await decideAuthzen(run.biz.state, await authzenRequestOf(run.probe.si), { rules, clock: () => run.biz.clock, sign: false });
  if (res.status !== 500) failures.P3.push(say(run, `the decision point answers ${res.status} on it, and does not stop: ${JSON.stringify(res.body)}`));
  const entries = run.biz.entries();
  const r = rng(seed * 31 + name.length);
  // P2 and P4: the whole record with an entry left out, and each start with or without one.
  const variants: Array<[Entry | null, number | undefined]> = [];
  for (const s of [null, ...startsOf(run)]) {
    variants.push([s, undefined]);
    const after = entries.filter((e) => e.seq > (s?.seq ?? 1) && e.event !== 'mandate'); // never a `mandate` entry (11.3-06)
    if (after.length) variants.push([s, pick(r, after).seq]);
    const afterW = after.filter((e) => e.seq > run.wSeq);
    if (s !== null && remedyOf(run, s) && afterW.length) variants.push([s, pick(r, afterW).seq]);
  }
  for (const [s, leftOut] of variants) {
    if (leftOut !== undefined) stats.leftOutTried++;
    const rep = await replay(await exportOf(run, s?.seq ?? 1, leftOut === undefined ? {} : { leftOut }));
    const where = `${s === null ? 'the whole record' : `from entry ${s.seq} at ${s.at}`}${leftOut === undefined ? '' : `, entry ${leftOut} left out`}`;
    const gap = gapOf(run, M.cls, s, leftOut);
    if (gap) { stats.gapChecked++; way.gapTried++; }
    if (s !== null) way.starts++;
    if (s !== null && M.cls === 'rule') stats.ruleStarts++;
    // Outside the gap, the export shows the fault as the whole record does: `bad_mandate`, never `ok` and never
    // `not_checked` (a step that is `not_checked` anyway, as one that an outside rule decides, hides nothing).
    if (!gap && rep.verdict !== 'bad_mandate') failures.P2.push(say(run, `${where}: ${rep.verdict} outside the gap of 11.3-08 (4) for a fault of the class ${M.cls}: ${rep.detail}`));
    else if (gap && rep.verdict === 'ok') stats.gapOk++;
    if (s !== null && remedyOf(run, s) && (leftOut === undefined || leftOut > run.wSeq)) {
      stats.remedyStarts++; way.remedyStarts++;
      if (rep.verdict !== 'bad_mandate') failures.P4.push(say(run, `${where} meets the remedy and is ${rep.verdict}: ${rep.detail}`));
    }
  }
}

// ---- P5: the classifier on hand-made records ----
/** A hand-made record: one accept of 1500.00 that asks the owner, the version named again at set times (`pins`). */
const HAND: Params = {
  base: T0 + 600, twoVersions: false, needed: 1, monthA: false, askA2: false, askB: false, amounts: ['1500.00'], target: 0, approver: 'A',
  stepBack: 0, lapse: false, total: false, facts: false, restate: 0, secondW: 'plain', second: null, later: null, reask: false,
  recheck: false, plainFirst: false, pins: true,
};
/** Where a start lies, by what the record shows of the step of the one touch. */
type Role = 'beforeMonth' | 'early' | 'nearIat' | 'afterCheck' | 'afterLapse' | 'w';
function roleOf(run: Run, role: Role): Entry | undefined {
  const iat = run.target.payload.iat;
  const lapsed = run.biz.entries().find((e) => e.event === 'lapsed' && e.step === run.target.digest);
  const firstCheck = run.biz.entries().find((e) => e.event === 'checked' && e.step === run.target.digest)!;
  return startsOf(run).find((s) => {
    switch (role) {
      case 'beforeMonth': return s.at < monthStart(run.check.at);
      case 'early': return s.at >= monthStart(run.check.at) && s.at < iat - TOL;
      case 'nearIat': return s.at >= iat - TOL && s.seq < firstCheck.seq;
      case 'afterCheck': return s.seq > run.check.seq && s.seq < (lapsed?.seq ?? run.wSeq);
      case 'afterLapse': return lapsed !== undefined && s.seq > lapsed.seq && s.seq < run.wSeq;
      case 'w': return s.seq === run.wSeq;
    }
  });
}
/** An entry to leave out (never a `mandate` entry, 11.3-06): the first entry of another step before the check, the
 * step's check, its `lapsed` or `signed` entry, or its first `approved` entry that names a one-touch object. */
type Left = 'otherStep' | 'check' | 'lapsed' | 'approved' | 'signed';
function leftOf(run: Run, left: Left): Entry | undefined {
  const step = run.target.digest;
  const entries = run.biz.entries();
  if (left === 'check') return run.check;
  if (left === 'lapsed') return entries.find((e) => e.event === 'lapsed' && e.step === step);
  if (left === 'signed') return entries.find((e) => e.event === 'signed' && e.step === step);
  if (left === 'approved') return entries.find((e) => e.event === 'approved' && e.step === step && run.wObjects.has(String(e.approval)));
  return entries.find((e) => e.step !== undefined && e.step !== step && e.seq < run.check.seq);
}
/**
 * Each case: a record made by hand (`over`, a way of MUTATIONS or none), a start (or the whole record) and an entry
 * left out; the class that the text gives it (`gap`, `remedy`), and the replay's verdict: `ok`, `pass` (`ok` or
 * `not_checked`), `bad` (`bad_mandate`) or `breach` (the version passes, and another step is a breach). Written from the text, not from what the code answers.
 */
const TWO_STEPS: Partial<Params> = { amounts: ['800.00', '1500.00'], target: 1 }; // an accept of 800.00 first, which says yes
const CASES: Array<{ what: string; way: string | null; over: Partial<Params>; role: Role | 'whole'; leftOut?: Left; setAside?: 'lapsed'; gap?: boolean; remedy?: boolean; verdict: 'ok' | 'pass' | 'bad' | 'breach' }> = [
  { what: 'an honest record, whole', way: null, over: {}, role: 'whole', verdict: 'ok' },
  { what: 'an honest record, from a start within 300 seconds of the step\'s iat', way: null, over: {}, role: 'nearIat', verdict: 'pass' },
  { what: 'an honest record checked again under a plain later version, a fact deciding the answer, from a start within 300 seconds of the iat', way: null, over: { recheck: true, facts: true }, role: 'nearIat', verdict: 'pass' },
  { what: 'LOW, from a start more than 300 seconds before the iat: the remedy', way: 'LOW', over: {}, role: 'early', gap: false, remedy: true, verdict: 'bad' },
  { what: 'LOW, from a start within 300 seconds of the iat: the gap', way: 'LOW', over: {}, role: 'nearIat', gap: true, remedy: false, verdict: 'pass' },
  { what: 'LOW, from the version\'s own mandate entry: the gap', way: 'LOW', over: {}, role: 'w', gap: true, remedy: false, verdict: 'pass' },
  { what: 'LOW after a re-check under a plain later version, from a start within 300 seconds of the iat: the gap', way: 'LOW', over: { recheck: true, facts: true }, role: 'nearIat', gap: true, remedy: false, verdict: 'pass' },
  { what: 'LOW after a re-check under a plain later version, from a start more than 300 seconds before the iat: the remedy', way: 'LOW', over: { recheck: true, facts: true }, role: 'early', gap: false, remedy: true, verdict: 'bad' },
  { what: 'LOW with a monthly total, from a start before the month: the remedy', way: 'LOW', over: { base: T0 - 12 * DAY, monthA: true }, role: 'beforeMonth', gap: false, remedy: true, verdict: 'bad' },
  { what: 'LOW with a monthly total, from a start in the month, more than 300 seconds before the iat: the gap of (6)', way: 'LOW', over: { base: T0 - 12 * DAY, monthA: true }, role: 'early', gap: true, remedy: false, verdict: 'pass' },
  { what: 'LOW with a monthly total, from the same start, the step\'s check left out: no gap, as the check is after the start and the export lacks it', way: 'LOW', over: { base: T0 - 12 * DAY, monthA: true }, role: 'early', leftOut: 'check', gap: false, verdict: 'bad' },
  { what: 'LOW with a monthly total, from the same start, the first approved entry left out: no gap, as it is after the start and no other stands in', way: 'LOW', over: { base: T0 - 12 * DAY, monthA: true }, role: 'early', leftOut: 'approved', gap: false, verdict: 'bad' },
  { what: 'LOW with a monthly total, whole, an entry of another step in the month before left out: no gap, as it cannot lie in the window (6)', way: 'LOW', over: { ...TWO_STEPS, base: T0 - 12 * DAY, monthA: true, firstEarly: true }, role: 'whole', leftOut: 'otherStep', gap: false, verdict: 'bad' },
  { what: 'LOW with a monthly total, whole, an entry of another step in the month before the check left out: the gap of (6); that step\'s signed entry then has no check before it (5)', way: 'LOW', over: { ...TWO_STEPS, monthA: true }, role: 'whole', leftOut: 'otherStep', gap: true, verdict: 'breach' },
  { what: 'LOW with no total, whole, an entry of another step before the check left out: no gap', way: 'LOW', over: TWO_STEPS, role: 'whole', leftOut: 'otherStep', gap: false, verdict: 'bad' },
  { what: 'LOW, whole, the step\'s check left out: no gap, as an export that lacks that check is bad_mandate', way: 'LOW', over: {}, role: 'whole', leftOut: 'check', gap: false, verdict: 'bad' },
  { what: 'LOW, whole, the step\'s signed entry left out: no gap, as the replay runs the check again', way: 'LOW', over: {}, role: 'whole', leftOut: 'signed', gap: false, verdict: 'bad' },
  { what: 'LOW with a second object logged, whole, the first approved entry left out: no gap, as the second reads the same check', way: 'LOW', over: { second: { who: 'A', when: 'before', logged: true } }, role: 'whole', leftOut: 'approved', gap: false, verdict: 'bad' },
  { what: 'LATE, whole', way: 'LATE', over: { lapse: true }, role: 'whole', gap: false, verdict: 'bad' },
  { what: 'LATE, whole, the step\'s check left out: no gap, as the export holds the lapsed and the approved entry', way: 'LATE', over: { lapse: true }, role: 'whole', leftOut: 'check', gap: false, verdict: 'bad' },
  { what: 'LATE with a monthly total, whole, an entry of another step in the month before the check left out: no gap', way: 'LATE', over: { ...TWO_STEPS, monthA: true, lapse: true }, role: 'whole', leftOut: 'otherStep', gap: false, verdict: 'bad' },
  { what: 'LATE, whole, the step\'s lapsed entry left out: the gap', way: 'LATE', over: { lapse: true }, role: 'whole', leftOut: 'lapsed', gap: true, verdict: 'pass' },
  { what: 'LATE, whole, its approved entry left out: no gap, as for NO_ANCHOR whole', way: 'LATE', over: { lapse: true }, role: 'whole', leftOut: 'approved', gap: false, verdict: 'bad' },
  { what: 'LATE, whole, its lapsed entry set aside: no gap, as the order counts a lapsed entry set aside or not (4)', way: 'LATE', over: { lapse: true }, role: 'whole', setAside: 'lapsed', gap: false, verdict: 'bad' },
  { what: 'LATE, from a start within 300 seconds of the iat, its approved entry left out: the gap of NO_ANCHOR', way: 'LATE', over: { lapse: true }, role: 'nearIat', leftOut: 'approved', gap: true, verdict: 'pass' },
  { what: 'LATE, from a start between the check and the lapse: no gap', way: 'LATE', over: { lapse: true }, role: 'afterCheck', gap: false, verdict: 'bad' },
  { what: 'LATE, from a start within 300 seconds of the iat: no gap', way: 'LATE', over: { lapse: true }, role: 'nearIat', gap: false, verdict: 'bad' },
  { what: 'LATE, from a start after the lapse: the gap', way: 'LATE', over: { lapse: true }, role: 'afterLapse', gap: true, verdict: 'pass' },
  { what: 'NO_ANCHOR, from a start within 300 seconds of the iat: the gap', way: 'NO_ANCHOR', over: {}, role: 'nearIat', gap: true, verdict: 'pass' },
  { what: 'NO_ANCHOR with a fact of the step, from the same start: no gap', way: 'NO_ANCHOR', over: { facts: true }, role: 'nearIat', gap: false, verdict: 'bad' },
  { what: 'LOW with a fact of the step, from a start within 300 seconds of the iat, the step\'s check left out: no gap, as the fact puts the check after the start', way: 'LOW', over: { facts: true }, role: 'nearIat', leftOut: 'check', gap: false, verdict: 'bad' },
  { what: 'NO_ANCHOR, from a start more than 300 seconds before the iat: the remedy', way: 'NO_ANCHOR', over: {}, role: 'early', gap: false, remedy: true, verdict: 'bad' },
  { what: 'NO_ANCHOR, whole, the step\'s check left out: no gap', way: 'NO_ANCHOR', over: {}, role: 'whole', leftOut: 'check', gap: false, verdict: 'bad' },
  { what: 'NO_ANCHOR with a monthly total, whole, an entry of another step in the month before the check left out: no gap', way: 'NO_ANCHOR', over: { ...TWO_STEPS, monthA: true }, role: 'whole', leftOut: 'otherStep', gap: false, verdict: 'bad' },
  { what: 'HIGH (a fault in the rules), from a start within 300 seconds of the iat', way: 'HIGH', over: {}, role: 'nearIat', gap: false, verdict: 'bad' },
  { what: 'HIGH, from the version\'s own mandate entry', way: 'HIGH', over: {}, role: 'w', gap: false, verdict: 'bad' },
];
async function classified(): Promise<string[]> {
  const bad: string[] = [];
  for (const [i, c] of CASES.entries()) {
    const run = await generate(9000 + i, c.way, { ...HAND, ...c.over });
    const no = (why: string) => bad.push(`${c.what}: ${why}\n    ${run.biz.state.record.map((t) => { const e = JSON.parse(t) as Entry; return `${e.seq}@${e.at - T0} ${e.event}${e.answer ? `:${e.answer}` : ''}`; }).join(' | ')}`);
    for (const f of run.fails) no(`the record is not made as the text says: ${f}`);
    const start = c.role === 'whole' ? null : roleOf(run, c.role);
    if (start === undefined) { no(`the hand-made record has no start of the kind ${c.role}`); continue; }
    const left = c.leftOut === undefined ? undefined : leftOf(run, c.leftOut)?.seq;
    if (c.leftOut !== undefined && left === undefined) { no(`the hand-made record has no entry of the kind ${c.leftOut} to leave out`); continue; }
    if (c.gap !== undefined && gapOf(run, c.way === null ? 'rule' : MUTATIONS[c.way].cls, start, left) !== c.gap) no(`gapOf says ${!c.gap}, the text ${c.gap}`);
    if (c.remedy !== undefined && start !== null && remedyOf(run, start) !== c.remedy) no(`remedyOf says ${!c.remedy}, the text ${c.remedy}`);
    // An entry set aside: its `then` is not the obt:onSilence of the version in force, so the replay sets it aside (11.3-12).
    const aside = c.setAside === undefined ? undefined : leftOf(run, c.setAside)?.seq;
    if (c.setAside !== undefined && aside === undefined) { no(`the hand-made record has no entry of the kind ${c.setAside} to set aside`); continue; }
    const rep = await replay(await exportOf(run, start?.seq ?? 1, { ...(left === undefined ? {} : { leftOut: left }), ...(aside === undefined ? {} : { edit: (e: Entry) => (e.seq === aside ? { ...e, then: 'nothing' } : undefined) }) }));
    if (c.setAside !== undefined) {
      // A refusal lists nothing set aside: the same edit on the honest twin of the record shows that it sets the entry aside.
      const twin = await generate(9000 + i, null, { ...HAND, ...c.over });
      const at = leftOf(twin, c.setAside)?.seq;
      const tw = at === undefined ? undefined : await replay(await exportOf(twin, 1, { edit: (e: Entry) => (e.seq === at ? { ...e, then: 'nothing' } : undefined) }));
      if (tw === undefined || REFUSALS.has(tw.verdict) || !tw.setAside.some((y) => y.part === 'record' && y.seq === at)) no(`the edit does not set aside the ${c.setAside} entry of the honest twin: ${tw?.verdict} ${tw?.detail}`);
    }
    const got = rep.verdict === 'ok' ? 'ok' : rep.verdict === 'not_checked' ? 'pass' : rep.verdict === 'bad_mandate' ? 'bad' : rep.verdict;
    if (!(got === c.verdict || (c.verdict === 'pass' && got === 'ok'))) no(`the replay says ${rep.verdict} (${rep.detail}), the text ${c.verdict}`);
  }
  return bad;
}

const done = (async () => {
  for (let seed = FIRST_SEED; seed < FIRST_SEED + SEEDS; seed++) {
    await honest(seed);
    const P = paramsOf(seed);
    // The ways that fit the run, the least run first: each way gets its share of runs.
    const fit = MUTATION_NAMES.filter((n) => MUTATIONS[n].when?.(P) ?? true)
      .sort((x, y) => stats.perWay[x].runs - stats.perWay[y].runs || MUTATION_NAMES.indexOf(x) - MUTATION_NAMES.indexOf(y));
    for (const name of fit.slice(0, MUTATIONS_PER_SEED)) await dishonest(seed, name);
  }
})();

describe('🔴 a version approved in one touch: properties on seeded small records (OBT-PMT-12-12, 12-13, 11.3-08 (4), 11.4-12)', () => {
  it('the runs are made by the reference software as the text says', async () => {
    await done;
    expect(failures.gen.slice(0, 3)).toEqual([]);
  }, 600_000);
  it('P1: an honest record is ok whole, never bad_mandate or breach from a start, and the decision point gives no 500 on it', async () => {
    await done;
    expect(failures.P1.slice(0, 3)).toEqual([]);
  }, 600_000);
  it('P2: a record from a start is ok where the whole record is bad_mandate only in the gap of 11.3-08 (4), and only for a fault that needs the check', async () => {
    await done;
    expect(failures.P2.slice(0, 3)).toEqual([]);
  }, 600_000);
  it('P3: a version that 12-12 does not make is bad_mandate on the whole record and stops the decision point; an approval left out or an entry set aside is never ok', async () => {
    await done;
    expect(failures.P3.slice(0, 3)).toEqual([]);
  }, 600_000);
  it('P4: an export that meets the remedy of 11.3-08 (4) gets the whole record\'s bad_mandate', async () => {
    await done;
    expect(failures.P4.slice(0, 3)).toEqual([]);
  }, 600_000);
  it('P5: on hand-made records, the classifier gives the class that the text gives, and the replay agrees', async () => {
    expect(await classified()).toEqual([]);
  }, 600_000);
  it('the runs reach what they test', async () => {
    await done;
    if (process.env.OBT_ONE_TOUCH_STATS) (await import('node:fs')).writeFileSync(process.env.OBT_ONE_TOUCH_STATS, JSON.stringify({ ...stats, mutations: stats.mutations.size }));
    // Every way of MUTATIONS, honest runs of every kind, starts on both sides of the gap and of the remedy.
    expect([...stats.mutations].sort()).toEqual([...MUTATION_NAMES].sort());
    expect(stats.honestStarts).toBeGreaterThan(60);
    expect(stats.probeStarts).toBeGreaterThan(20);
    expect(stats.gapOk).toBeGreaterThan(0);
    expect(stats.remedyStarts).toBeGreaterThan(20);
    expect(stats.ruleStarts).toBeGreaterThan(60);
    expect(stats.leftOutTried).toBeGreaterThan(60);
    for (const k of ['lapse', 'needed2', 'second', 'secondLogged', 'march', 'facts', 'stepBack', 'setAsideTried', 'approvalsOutTried', 'reask', 'recheck', 'plainFirst', 'damageTried', 'damageStops', 'damageTouchTried', 'damageTouchStops', 'damageWaitTried'] as const) expect(stats[k], k).toBeGreaterThan(0);
    // Each way: runs and starts; a fault that the replay needs the record to see, also a remedy start and a start or a
    // left-out entry in its gap (a fault in the rules is `bad_mandate` from every start).
    for (const [name, w] of Object.entries(stats.perWay)) {
      expect(w.runs, name).toBeGreaterThan(1);
      expect(w.starts, name).toBeGreaterThan(0);
      if (MUTATIONS[name].cls !== 'rule') { expect(w.remedyStarts, name).toBeGreaterThan(0); expect(w.gapTried, name).toBeGreaterThan(0); }
    }
  }, 600_000);
});
