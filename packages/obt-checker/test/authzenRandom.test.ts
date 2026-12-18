/**
 * DRAFT, version 1. The decision point of OBT Part 2 clause 11.4 (decideAuthzen), on seeded random runs: calls, clock
 * jumps (back too), approvals that arrive, a version approved in one touch with a step, facts the software gathers
 * (some that do not fit the step), lists and both semantics. The pieces are those of
 * fixtures/mandate-replay-vectors.json. After each call:
 *   - a 500 comes only from facts that do not fit, or that cannot be gathered, and writes nothing;
 *   - each step the answer lets the software sign has decision `true` in it, and is signed before it closes;
 *   - an accept is signed only while the quote it accepts is open (Part 11 8.2-02, read here on its own);
 *   - no held step is closed, or checked under an earlier version and no longer fresh, without its `lapsed` entry;
 * and at the end of a run the replay of the record finds no breach (11.3). The expected answers of single cases are in
 * the sequence vectors (authzen.test.ts); this test looks for the orders of calls that nobody wrote down.
 *
 * With `shadow`, each call is also asked of the record from the start the decision point gave last (11.4-12): the
 * answer is the same, and so is what it writes, but for an evaluation of a step that the record from the start does
 * not show checked (all its checks are before the start: the step is no longer fresh, so the record from the start
 * answers `step_stale` or `step_closed`, and signs nothing). At the end, the replay of the export from that start
 * (11.3-06) gives each step the code of the replay of the whole record, or `not_checked`.
 */
import { describe, it, expect } from 'vitest';
import { authzenRequestOf, decideAuthzen } from '../src/authzen.mjs';
import type { AuthzenFact } from '../src/authzen.mjs';
import { replayMandate } from '../src/mandateReplay.mjs';
import { Point, piece, payloadOf, signingInputOf, stepDigestOf, approvalIdOf, mandateDigestOf, rules, stateFrom } from './authzenPoint.js';

type Family = {
  mandate: string; approval: string; quotes: Array<[string, number]>; steps: string[]; approvals: string[]; small?: boolean;
  widen?: { mandate: string; approval: string; step: string };
};
const STANDING: [string, number] = ['a standing step', 1800576060];
const first: Family = {
  mandate: 'first version', approval: 'the first version, by the owner',
  quotes: [['a quote of 900.00', 1801443660], ['a quote of 1500.00', 1801443660], ['a quote of 2500.00', 1801443660], ['a quote of 6000.00', 1801443660], ['a quote of 1400.00 from another business', 1801443060], ['a quote of 1450.00 from a third business', 1801443160], STANDING],
  steps: ['the accept of 900.00', 'the accept of 1500.00', 'the accept of 2500.00', 'the accept of 6000.00', 'a first session order', 'a session order in the second of the accept'],
  approvals: ['the accept of 1500.00, by the owner', 'the accept of 1500.00, by the second person', 'the session a minute after the first, by the owner'],
};
const widen: Family = {
  mandate: 'a first version whose obt:approvalsNeeded is 1', approval: 'the first version whose obt:approvalsNeeded is 1, by the owner',
  quotes: [['a quote of 900.00', 1801443660], ['a quote of 1500.00', 1801443660], ['a quote of 2500.00', 1801443660]],
  steps: ['the accept of 900.00', 'the accept of 1500.00', 'the accept of 2500.00', 'a first session order'],
  approvals: ['the accept of 1500.00, by the owner'],
  widen: { mandate: 'that version, widened in one touch', approval: 'the accept of 1500.00 and the version widened in one touch, by the owner', step: 'the accept of 1500.00' },
};
const session: Family = {
  mandate: 'a version that asks the owner over the month\'s budget', approval: 'the version that asks the owner over the budget, by the owner',
  quotes: [STANDING],
  steps: ['a first session order', 'a session order a minute after the first', 'a second session order', 'a session order at the turn of the month', 'a session order in March'],
  approvals: ['the session a minute after the first, by the owner'],
};
const FAMILIES: Record<string, Family> = {
  first, widen,
  widenFast: { ...widen, small: true, steps: ['the accept of 900.00', 'the accept of 1500.00', 'the accept of 1500.00', 'the accept of 2500.00'] },
  monthly: {
    mandate: 'a version with a monthly limit', approval: 'the version with a monthly limit, by the owner',
    quotes: [['a quote of 900.00 under the monthly limit', 1801443660], ['a quote of 800.00 from another business under the monthly limit', 1801443660], ['a quote of 700.00 in the next month', 1803949260], ['a quote of 6000.00 for the monthly limit', 1801443660]],
    steps: ['the accept of 900.00 under the monthly limit', 'the accept of 800.00 under the monthly limit', 'the accept of 700.00 in the next month', 'the accept of 6000.00 for the monthly limit'],
    approvals: ['the version that asks the owner over the budget, by the owner'],
  },
  session,
  sessionFirst: { ...session, mandate: 'first version', approval: 'the first version, by the owner', approvals: [] },
  decline: { ...first, small: true, steps: ['the accept of 1500.00', 'a decline of the quote of 1500.00', 'the accept of 900.00'], approvals: ['the accept of 1500.00, by the owner'] },
};
const SEEDS = 20;
const CALLS = 14;
const T0 = 1801440000;

/** mulberry32: the same numbers for the same seed. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = <T>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];
const approvalTime = (name: string) => (JSON.parse(Buffer.from(piece('approvals', name).approval, 'base64url').toString('utf8')) as { time: number }).time;
type Members = Record<string, unknown> & { kind: string; iat: number; from?: string; deal?: string; answers?: string; until?: number };
const stats = { calls: 0, signed: 0, lapsed: 0, widened: 0, checksUnderWide: 0, badFacts: 0, facts: 0, sessionsSigned: 0, restated: 0 };
const shadowStats = { fromStart: 0, same: 0, stale: 0, replayed: 0, notCheckedOnly: 0, cut: 0, dropped: 0 };
/** The end of a hold (11.4-07): the first second of the second calendar month (UTC) after the check. */
const holdEnd = (t: number) => { const d = new Date(t * 1000); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 1) / 1000; };

/** The steps each check of the record names, by digest -> the seqs of their `checked` entries. */
const checksOf = (record: string[]) => {
  const out = new Map<string, number[]>();
  for (const t of record) { const e = JSON.parse(t) as { seq: number; event: string; step?: string }; if (e.event === 'checked') out.set(e.step!, [...(out.get(e.step!) ?? []), e.seq]); }
  return out;
};

/** A step's closing time by the `until`s alone: its own, and the one of the step it answers, but for a kind that may come after that step closed (Part 11 9-06). */
function untilOf(point: Point, m: Members): number | undefined {
  const q = point.state.kept.find((k) => stepDigestOf(k.step) === m.answers);
  const answered = q && !['decline', 'deliver', 'confirm'].includes(m.kind) ? (payloadOf(q.step) as Members).until : undefined;
  const all = [m.until, answered].filter((x): x is number => x !== undefined);
  return all.length ? Math.min(...all) : undefined;
}

/** Why the quote that `members` accepts is closed at `signedAt`, read here on its own (8.2-02): its until, an answer of the business sent before, a later step of its signer. */
function quoteClosesAt(point: Point, members: Members, signedAt: number, strict = false): string | null {
  const q = point.state.kept.find((k) => stepDigestOf(k.step) === members.answers);
  if (!q) return null;
  const qp = payloadOf(q.step) as Members;
  if (qp.until !== undefined && signedAt >= qp.until) return 'its until';
  for (const k of point.state.kept) {
    const kp = payloadOf(k.step) as Members; const kd = stepDigestOf(k.step);
    if (kd === members.answers || k.at > signedAt || (strict && k.at === signedAt)) continue;
    const later = kp.from === qp.from && kp.deal === qp.deal && kp.kind !== 'sealed' && (kp.iat > qp.iat || (kp.iat === qp.iat && kd > (members.answers as string)));
    const answered = kp.answers === members.answers && kp.from === members.from && kp.kind !== 'request' && k.at < signedAt;
    if (later) return 'a later step of its signer';
    if (answered) return 'an answer the business sent';
  }
  return null;
}

async function run(seed: number, name: string, shadow = false): Promise<string | null> {
  const F = FAMILIES[name]; const r = rng(seed);
  const point = new Point({ mandates: [F.mandate], approvals: [F.approval], kept: [], in_force: [[F.mandate, T0]] });
  point.clock = Math.min(...F.steps.map((n) => payloadOf(piece('steps', n)).iat)) - 10;
  const arrived = new Set<string>();
  const approvalIds = [...F.approvals, ...(F.widen ? [F.widen.approval] : [])].map((a) => approvalIdOf(piece('approvals', a))).concat([`sha256:${'B'.repeat(43)}`]);
  const log: string[] = [];
  const fail = (why: string) => `${name} seed ${seed}: ${why}\n    ${log.join(' ; ')}`;
  let start = 1; // where the decision point said the next state may start (11.4-12)
  // 12-13: the software logs `approved` for the step of a one touch as soon as it receives the object (the next call
  // asks for the step with it), and the wider version comes into force only when the step's latest check before that
  // entry is the check that 12-12 made it from (`widenSource`, the `seq` of that check).
  let pending: { step: string; id: string } | null = null;
  let widenSource: number | null = null;
  // With `shadow`, longer runs over more months: the decision point names the version in force again in each month, and
  // a start is a `mandate` entry before the month of the call (11.4-12).
  for (let i = 0; i < (shadow ? CALLS * 3 : CALLS); i++) {
    const act = pending !== null ? 1 : r();
    for (const [q, at] of F.quotes) if (!arrived.has(q) && at <= point.clock) { point.keep(q, at); arrived.add(q); }
    if (act < 0.25) {
      const jump = pick(r, F.small ? [-1, 1, 5, 20, 60] : [-5, -1, 1, 30, 200, 290, 400, 3600, 86400, 86400 * 8, 86400 * 30, ...(shadow ? [86400 * 30, 86400 * 12] : [])]);
      point.clock += jump; log.push(`+${jump}`); continue;
    }
    if (act < 0.35 && F.approvals.length) {
      const a = pick(r, F.approvals);
      point.clock = Math.max(point.clock, approvalTime(a)); point.addApproval(a); log.push(`approval ${a}`); continue;
    }
    if (F.widen && act < 0.5) {
      const W = F.widen; const wd = mandateDigestOf(piece('mandates', W.mandate));
      if (!point.state.mandates.includes(piece('mandates', W.mandate))) {
        // The approver approves the step and the wider version in one touch (12.5): the version waits. The software
        // offers it only on the page of an `ask` of the step, before the step is signed or lapses (12-12): a version
        // made otherwise is not the one 12-12 makes, and its mandate entry stops the decision point (a sequence of
        // authzen-vectors.json).
        const sd = stepDigestOf(piece('steps', W.step));
        const own = point.entries().filter((e) => e.step === sd);
        const last = own.filter((e) => e.event === 'checked').at(-1) as { answer?: string; consent?: string[] } | undefined;
        if (last?.answer !== 'ask' || (last.consent ?? []).length === 0 || own.some((e) => e.event === 'signed' || e.event === 'lapsed')) continue;
        point.clock = Math.max(point.clock, approvalTime(W.approval)); point.addVersion(W.mandate, W.approval); log.push('approve and widen');
        widenSource = (own.filter((e) => e.event === 'checked').at(-1) as { seq: number }).seq;
        pending = { step: W.step, id: approvalIdOf(piece('approvals', W.approval)) };
      } else if (!point.entries().some((e) => e.mandate === wd)) {
        // 12-13: in force only after the step's signed or lapsed entry, and not before the approval's time.
        const sd = stepDigestOf(piece('steps', W.step));
        const ents = point.entries();
        const id = approvalIdOf(piece('approvals', W.approval));
        const ap = ents.findIndex((e) => e.event === 'approved' && e.step === sd && (e as { approval?: string }).approval === id);
        const source = ap < 0 ? undefined : ents.slice(0, ap).filter((e) => e.event === 'checked' && e.step === sd).at(-1);
        if (source?.seq === widenSource && ents.some((e) => e.step === sd && (e.event === 'signed' || e.event === 'lapsed'))) {
          const lastAt = point.entries().at(-1)!.at;
          point.inForce(W.mandate, Math.max(point.clock, lastAt, approvalTime(W.approval)));
          log.push('wider version in force'); stats.widened++;
        }
      }
      continue;
    }
    if (act < 0.42) { const n = pick(r, F.steps); point.clock = Math.max(point.clock, payloadOf(piece('steps', n)).iat - Math.floor(r() * 250)); log.push(`to ${n}`); continue; }
    const sign = r() < 0.6;
    const request = (n: string) => authzenRequestOf(signingInputOf(piece('steps', n)), r() < 0.4 ? { approval: pick(r, approvalIds) } : {});
    let body: unknown;
    if (pending !== null) {
      const p = pending; pending = null;
      body = await authzenRequestOf(signingInputOf(piece('steps', p.step)), { approval: p.id }); log.push(`ask ${p.step} with the one touch${sign ? ' sign' : ''}`);
    } else if (act < 0.85) {
      const n = pick(r, F.steps); body = await request(n); log.push(`ask ${n}${sign ? ' sign' : ''}`);
    } else {
      const ns = [pick(r, F.steps), pick(r, F.steps), pick(r, F.steps)];
      body = { evaluations: await Promise.all(ns.map(request)), ...(r() < 0.5 ? { options: { evaluations_semantic: 'deny_on_first_deny' } } : {}) };
      log.push(`list ${ns.join(' | ')}${sign ? ' sign' : ''}`);
    }
    if (F.small && F.widen) point.clock = Math.max(point.clock, 1801447150);
    let badFacts = false;
    // One set of facts per step and call: the record from the start, when asked too, gets the same facts.
    const gathered = new Map<string, AuthzenFact[]>();
    const gather = (members: Record<string, unknown> & { kind: string }, step: string): AuthzenFact[] => {
      if (!gathered.has(step)) gathered.set(step, gatherNew(members));
      return gathered.get(step)!;
    };
    const gatherNew = (members: Record<string, unknown> & { kind: string }): AuthzenFact[] => {
      const out: AuthzenFact[] = [];
      const others = point.state.kept.map((k) => ({ c: k.step, at: k.at, p: payloadOf(k.step) as Members }))
        .filter((x) => x.p.kind === 'quote' && x.p.from !== members.from && x.at <= point.clock);
      if (others.length && r() < 0.7) {
        const list = others.filter(() => r() < 0.8);
        if (list.length) {
          out.push({ fact: 'quotes', quotes: list.map((x) => stepDigestOf(x.c)) });
          for (const from of new Set(list.map((x) => x.p.from as string))) out.push({ fact: 'key_check', key: from, result: r() < 0.8 ? 'pass' : 'fail' });
        }
      }
      if (r() < 0.6) out.push({ fact: 'outside_rule', rule: 'https://rules.example/credit-check', result: r() < 0.7 ? 'pass' : 'fail' });
      if (r() < 0.03) { badFacts = true; out.push({ fact: 'quotes', quotes: [`sha256:${'C'.repeat(43)}`] }); }
      return out;
    };
    const lastBefore = point.entries().at(-1)?.at ?? 0;
    // The state from the start, taken before the call; its kept steps are cut to the rule once the facts are known.
    const snapshot = shadow ? { ...point.state, kept: [...point.state.kept], record: [...point.state.record], not_sent: [...point.state.not_sent] } : null;
    // In the longer runs, a write fails now and then (11.4-13): the start given must hold for the record as it stays.
    const drop = shadow && r() < 0.08;
    const res = await point.ask(body, { sign, gather, write: !drop });
    const listed = [...gathered.values()].flat().flatMap((f) => (f.fact === 'quotes' ? (f as { quotes: string[] }).quotes : []));
    const before = snapshot === null ? null : await stateFrom(snapshot, start, { body, listed });
    if (before !== null && start > 1) shadowStats.cut += snapshot!.kept.length - before.kept.length;
    stats.calls++;
    stats.restated += res.append.filter((t) => (JSON.parse(t) as { event: string }).event === 'mandate').length;
    if (shadow && before !== null && start > 1) {
      shadowStats.fromStart++;
      const tail = await decideAuthzen(before, body, { rules, clock: () => point.clock, sign, gather });
      const same = JSON.stringify({ ...tail, start: 0 }) === JSON.stringify({ ...res, start: 0 }) && tail.start === res.start;
      if (same) shadowStats.same++;
      else {
        // The one difference allowed: a step that the record from the start does not show checked, read whole from a
        // check before the start. Every other evaluation gets the same answer, and the record from the start signs no
        // step that the whole record does not.
        const checks = checksOf(point.state.record.slice(0, point.state.record.length - res.append.length));
        const eachOf = (r: typeof res) => (r.status === 200 ? ((r.body as { evaluations?: unknown[] }).evaluations ?? [r.body]) : [r.body]) as unknown[];
        const evs = (body as { evaluations?: Array<{ resource: { id: string } }> }).evaluations ?? [body as { resource: { id: string } }];
        const tailEach = eachOf(tail); const wholeEach = eachOf(res);
        let excepted = 0;
        for (const [i, t] of tailEach.entries()) {
          if (JSON.stringify(t) === JSON.stringify(wholeEach[i])) continue;
          excepted++;
          const d = evs[i].resource.id;
          const code = typeof t === 'string' ? t.split(':')[0] : (t as { context?: { error?: { code?: string } } }).context?.error?.code;
          const allBefore = (checks.get(d) ?? []).every((seq) => seq < start) && (checks.get(d) ?? []).length > 0;
          if (!allBefore || (code !== 'step_stale' && code !== 'step_closed')) return fail(`from entry ${start}, evaluation ${i} answers ${JSON.stringify(t)}; the whole record ${JSON.stringify(wholeEach[i])}`);
        }
        if (tail.status !== res.status && !(tail.status === 400 && res.status === 200 && !Array.isArray((res.body as { evaluations?: unknown }).evaluations))) return fail(`from entry ${start}: status ${tail.status}, the whole record ${res.status}`);
        for (const x of tail.signed) if (!res.signed.some((y) => y.step === x.step)) return fail(`from entry ${start}, it signs ${x.step}, which the whole record does not`);
        // The same answers and other writes, or another start: never allowed.
        if (excepted === 0) return fail(`from entry ${start}: the same answers, and other writes or another start: ${JSON.stringify({ tail: [tail.append.length, tail.start], whole: [res.append.length, res.start] })}`);
        shadowStats.stale++;
      }
    }
    if (res.status !== 500 && res.start !== undefined) start = res.start;
    if (res.status === 500) {
      if (badFacts && res.append.length === 0) { stats.badFacts++; continue; }
      return fail(`500: ${String(res.body)}`);
    }
    if (drop) { shadowStats.dropped++; continue; }
    stats.facts += res.append.filter((t) => (JSON.parse(t) as { event: string }).event === 'fact').length;
    const each = (res.status === 200 ? ((res.body as { evaluations?: unknown[] }).evaluations ?? [res.body]) : []) as Array<{ decision: boolean; context: { obt?: { step: string } } }>;
    stats.signed += res.signed.length;
    for (const s of res.signed) {
      if (!each.some((d) => d.decision === true && d.context.obt?.step === s.step)) return fail(`signed ${s.step} without decision true`);
      const m = payloadOf(`${s.signingInput}.`) as Members;
      if (m.kind === 'order' && m.answers === stepDigestOf(piece('steps', STANDING[0]))) stats.sessionsSigned++;
      const until = untilOf(point, m);
      if (until !== undefined && s.at >= until) return fail(`signed ${s.step} at ${s.at}, at or after its closing time ${until}`);
      if (m.kind === 'accept') { const closed = quoteClosesAt(point, m, s.at); if (closed) return fail(`signed ${s.step} at ${s.at}, after the quote closed (${closed})`); }
    }
    // Holds end (11.4-07, 11.4-04): no held step is closed or stranded without its lapsed entry.
    const sweepAt = Math.max(point.clock, lastBefore);
    const es = point.entries();
    const inForce = es.filter((e) => e.event === 'mandate').at(-1)!.mandate;
    const latest = new Map<string, (typeof es)[number]>(); const done = new Set<string>();
    for (const e of es) { if (e.event === 'checked') latest.set(e.step!, e); if (e.event === 'signed' || e.event === 'lapsed') done.add(e.step!); }
    for (const held of point.state.not_sent) {
      const d = stepDigestOf(held); const c = latest.get(d);
      if (!c || done.has(d)) continue;
      const m = payloadOf(`${held}.`) as Members;
      if (c.answer === 'no') return fail(`held step ${d} was checked no and was not lapsed`);
      const until = untilOf(point, m);
      if (until !== undefined && until <= sweepAt) return fail(`held step ${d} closed at ${until} and was not lapsed by ${sweepAt}`);
      // A close of 8.2-02 by a step kept before the time of this call (one the business signed in this call, the next reads).
      const closed = m.kind === 'accept' ? quoteClosesAt(point, m, sweepAt, true) : null;
      if (closed) return fail(`held step ${d} closed (${closed}) and was not lapsed by ${sweepAt}`);
      if (c.mandate !== inForce && Math.abs(m.iat - sweepAt) > 300) return fail(`held step ${d} is stranded under an earlier version and was not lapsed`);
      if (sweepAt >= holdEnd(c.at)) return fail(`held step ${d}, checked at ${c.at}, was not lapsed by ${sweepAt}, after its hold ended`);
    }
  }
  stats.lapsed += point.entries().filter((e) => e.event === 'lapsed').length;
  if (F.widen) { const wd = mandateDigestOf(piece('mandates', F.widen.mandate)); stats.checksUnderWide += point.entries().filter((e) => e.event === 'checked' && e.mandate === wd).length; }
  const rep = await point.replay();
  const allowed = (s: (typeof rep.steps)[number]) => s.code === 'ok' || s.code === 'approved' || (s.code === 'not_checked' && s.detail === 'an outside rule\'s logged answer decided it');
  if ((rep.verdict !== 'ok' && rep.verdict !== 'not_checked') || !rep.steps.every(allowed)) return fail(`replay ${rep.verdict}: ${JSON.stringify(rep.steps.map((s) => [s.step, s.code, s.detail]))} ${rep.detail ?? ''}`);
  if (shadow && start > 1) {
    // The export from the start (11.3-06): each step it judges gets the whole record's code, or `not_checked`.
    const from = await stateFrom(point.state, start);
    const named = new Set(point.entries().filter((e) => e.event === 'mandate').map((e) => e.mandate));
    const tailRep = await replayMandate({ type: 'obt-mandate-export-1', mandates: point.state.mandates.filter((b) => named.has(mandateDigestOf(b))), approvals: from.approvals, kept: from.kept, record: from.record, timestamps: [], ...(from.not_sent.length ? { not_sent: from.not_sent } : {}) }, { rules });
    shadowStats.replayed++;
    if (tailRep.start?.seq !== start) return fail(`the replay from entry ${start} says it starts at ${JSON.stringify(tailRep.start)}: ${tailRep.verdict} ${tailRep.detail}`);
    for (const s of tailRep.steps) {
      const whole = rep.steps.find((x) => x.step === s.step);
      if (whole === undefined) return fail(`the replay from entry ${start} judges ${s.step}, which the whole replay does not`);
      if (s.code !== whole.code) { if (s.code !== 'not_checked') return fail(`the replay from entry ${start} gives ${s.step} ${s.code}, the whole replay ${whole.code}`); shadowStats.notCheckedOnly++; }
    }
  }
  return null;
}

describe('🔴 OBT-PMT-11.4-12 and 11.3-06: the decision point and the replay on the record from a start give the answers of the whole record', () => {
  it(`${SEEDS} seeds of each of ${Object.keys(FAMILIES).length} families, each call asked of both`, async () => {
    const fails: string[] = [];
    for (let seed = 1; seed <= SEEDS; seed++) for (const name of Object.keys(FAMILIES)) { const f = await run(seed + 1000, name, true); if (f) fails.push(f); }
    expect(fails.slice(0, 3)).toEqual([]);
    // The runs reach what they test: calls on a record from a start, the same answers, the replay from a start.
    expect(shadowStats.fromStart).toBeGreaterThan(200);
    expect(shadowStats.same).toBeGreaterThan(200);
    expect(shadowStats.stale).toBeGreaterThan(0);
    expect(shadowStats.replayed).toBeGreaterThan(30);
    expect(stats.restated).toBeGreaterThan(50);
    expect(shadowStats.cut).toBeGreaterThan(100);
    expect(shadowStats.dropped).toBeGreaterThan(20);
  }, 300_000);
});

describe('🔴 the decision point on seeded random runs: no breach, no step signed closed, no hold left open', () => {
  it(`${SEEDS} seeds of each of ${Object.keys(FAMILIES).length} families`, async () => {
    const fails: string[] = [];
    for (let seed = 1; seed <= SEEDS; seed++) for (const name of Object.keys(FAMILIES)) { const f = await run(seed, name); if (f) fails.push(f); }
    expect(fails.slice(0, 3)).toEqual([]);
    // The runs reach what they test: signed steps, lapses, a wider version with checks under it, sessions, facts.
    expect(stats.signed).toBeGreaterThan(20);
    expect(stats.lapsed).toBeGreaterThan(5);
    expect(stats.widened).toBeGreaterThan(0);
    expect(stats.checksUnderWide).toBeGreaterThan(0);
    expect(stats.sessionsSigned).toBeGreaterThan(0);
    expect(stats.facts).toBeGreaterThan(20);
  }, 300_000);
});
