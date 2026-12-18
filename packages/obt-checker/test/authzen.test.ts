/**
 * DRAFT, version 1. The mandate check as an AuthZEN decision point (OBT Part 2 clause 11.4; Part 6 clause 6.10,
 * OBT-CHK-6.10-05), on its vectors: fixtures/authzen-vectors.json (readAuthzenRequest, stepFreshAt, closingTimeOf,
 * authzenDecisionOf). The
 * vectors were written from the spec's text, each expectation by hand. Then the seam: each step vector of the mandate
 * (fixtures/mandate-step-vectors.json), asked over AuthZEN, is read, checked by the real check and decided, and gives
 * the vector's answer.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import {
  readAuthzenRequest, authzenDecisionOf, closingTimeOf, stepFreshAt, rfc3339Of, AUTHZEN_EVALUATION_CODES, AUTHZEN_REASONS,
  AUTHZEN_APPROVAL_RESULTS, NO_CLOSING_TIME, authzenRequestOf,
} from '../src/authzen.mjs';
import type { AuthzenFact } from '../src/authzen.mjs';
import { Point, piece, payloadOf, signingInputOf as inputOfCompact, stepDigestOf, approvalIdOf, stepNames } from './authzenPoint.js';
import type { AuthzenOutcome } from '../src/authzen.mjs';
import { checkMandate, checkMandateStep, MANDATE_OWN } from '../src/mandate.mjs';
import { claimsOf } from '../src/obtClaim.mjs';
import { checkMandateData } from '../rules/mandate-rules.mjs';
import { applyChanges, mandateBytesOf } from './mandateRunners.mjs';
import type { Change, StepVector } from './mandateRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (name: string) => JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures', name), 'utf8'));

type Expect = { ok: false; code: string } | { ok: true; many: boolean; semantic: string; evaluations: Array<{ ok: boolean; code: string; step?: string; signer?: string; approvalId?: string | null }> };
const file = read('authzen-vectors.json') as {
  assigner: string;
  requests: Array<{ name: string; rule: string; body: unknown; expect: Expect }>;
  fresh: Array<{ name: string; rule: string; members: { iat: number }; at: number; expect: boolean }>;
  closing: Array<{ name: string; rule: string; members: Record<string, unknown> & { kind: string }; answered: Record<string, unknown> | null; ended?: number; expect?: number | null; throws?: true }>;
  decisions: Array<{ name: string; rule: string; outcome: AuthzenOutcome; expect: unknown }>;
  throws: Array<{ name: string; outcome: AuthzenOutcome }>;
  sequences: Sequence[];
};
type Ask = { step: string; approval?: string; approval_id?: string };
type Gathered = { fact: string; key_of?: string; quotes?: string[]; result?: string; rule?: string };
type SeqDecision = { decision: boolean; reason?: string; next_action?: string; access_request?: unknown; error?: string; time?: string; approved_at?: string; approved_until?: string; evaluated_at?: string };
type SeqStep =
  | { do: 'ask'; clock: number; ask: Ask[]; list?: true; semantic?: string; sign?: true; endpoint?: string; gather?: Gathered[] | 'throws'; from?: number; all_not_sent?: true; drop?: true;
      expect: { status: number; error?: string; decisions?: SeqDecision[]; append: string[]; ats?: number[]; held: number; signed: number; same_evaluation?: [number, number]; gather_calls?: number; start?: number } }
  | { do: 'approval'; approval: string }
  | { do: 'version'; mandate: string; approval: string }
  | { do: 'in_force'; mandate: string; at: number }
  | { do: 'keep'; step: string; at: number }
  | { do: 'entry'; at: number; event: 'checked'; step: string; mandate: string; answer: string; because?: string[]; hold?: true };
type Sequence = {
  name: string; rule: string;
  start: { mandates: string[]; approvals: string[]; in_force: Array<[string, number]>; kept: Array<[string, number]> };
  steps: SeqStep[];
  replay: { verdict: string; steps: Array<[string, string]> };
};

/** What a vector expects of an answer: the codes, and for an evaluation read whole its step, signer and approval id. */
function projected(r: Awaited<ReturnType<typeof readAuthzenRequest>>) {
  if (!r.ok) return { ok: false, code: r.code };
  return {
    ok: true, many: r.many, semantic: r.semantic,
    evaluations: r.evaluations.map((e) => (e.ok ? { ok: true, code: e.code, step: e.step, signer: e.signer, approvalId: e.approvalId } : { ok: false, code: e.code })),
  };
}

describe('🔴 OBT-PMT-11.4-02, 11.4-03 and 11.4-08: each request is read as its vector says', () => {
  it('each name once, and every code of an evaluation reached', () => {
    expect(new Set(file.requests.map((v) => v.name)).size).toBe(file.requests.length);
    const reached = new Set(file.requests.flatMap((v) => (v.expect.ok ? v.expect.evaluations.map((e) => e.code) : [v.expect.code])));
    for (const code of [...AUTHZEN_EVALUATION_CODES, 'bad_request']) expect(reached, code).toContain(code);
  });
  it.each(file.requests.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    expect(projected(await readAuthzenRequest(v.body, { assigner: file.assigner })), v.rule).toEqual(v.expect);
  });
  it('a reader with no business to hold a step to is a fault', async () => {
    await expect(readAuthzenRequest({}, {} as { assigner: string })).rejects.toThrow(TypeError);
    await expect(readAuthzenRequest({}, { assigner: 'sha256:x' })).rejects.toThrow(TypeError);
  });
});

describe('🔴 OBT-PMT-11.4-04 and 11.4-07: whether a step may be checked, and when it closes', () => {
  it('each name once', () => {
    expect(new Set(file.fresh.map((v) => v.name)).size).toBe(file.fresh.length);
    expect(new Set(file.closing.map((v) => v.name)).size).toBe(file.closing.length);
  });
  it.each(file.fresh.map((v) => [v.name, v] as const))('fresh: %s', (_name, v) => {
    expect(stepFreshAt(v.members, v.at), v.rule).toBe(v.expect);
  });
  it.each(file.closing.map((v) => [v.name, v] as const))('closing: %s', (_name, v) => {
    if (v.throws) expect(() => closingTimeOf(v.members, v.answered, v.ended ?? null)).toThrow(TypeError);
    else expect(closingTimeOf(v.members, v.answered, v.ended ?? null), v.rule).toBe(v.expect);
  });
});

describe('🔴 OBT-PMT-11.4-04 to 11.4-07: each outcome gets its vector\'s decision', () => {
  it('each name once, and every reason reached', () => {
    expect(new Set(file.decisions.map((v) => v.name)).size).toBe(file.decisions.length);
    const reasons = new Set(file.decisions.map((v) => (v.expect as { context: { reason?: string } }).context.reason).filter(Boolean));
    for (const r of AUTHZEN_REASONS) expect(reasons, r).toContain(r);
    const results = new Set(file.decisions.map((v) => v.outcome.approval?.result).filter(Boolean));
    for (const r of AUTHZEN_APPROVAL_RESULTS) expect(results, r).toContain(r);
  });
  it.each(file.decisions.map((v) => [v.name, v] as const))('%s', (_name, v) => {
    expect(authzenDecisionOf(v.outcome), v.rule).toEqual(v.expect);
  });
  it.each(file.throws.map((v) => [v.name, v] as const))('no decision for an outcome not in the form of 11.4: %s', (_name, v) => {
    expect(() => authzenDecisionOf(v.outcome)).toThrow(TypeError);
  });
  it('a decision is never true for a no or a lapsed step, and true for an ask only with an approval that passes and a step still open', () => {
    for (const v of file.decisions) {
      const d = authzenDecisionOf(v.outcome);
      if (v.outcome.answer === 'no' || v.outcome.lapsed) expect(d.decision, v.name).toBe(false);
      if (v.outcome.answer === 'ask' && d.decision) {
        expect(v.outcome.approval?.result, v.name).toBe('ok');
        expect(v.outcome.closes === null || v.outcome.now < v.outcome.closes, v.name).toBe(true);
      }
      // [32]: an access_request only where the software offers an endpoint; evaluated_at is when the decision is made.
      if (d.context.access_request) expect(v.outcome.endpoint, v.name).toBeDefined();
      expect(d.context.evaluated_at, v.name).toBe(rfc3339Of(v.outcome.now));
    }
  });
});

describe('🔒 the times of a decision (11.4-04)', () => {
  it('UTC, to the second, with a Z; the last NumericDate is the end of a step with none', () => {
    expect(rfc3339Of(0)).toBe('1970-01-01T00:00:00Z');
    expect(rfc3339Of(1799920800)).toBe('2027-01-14T10:00:00Z');
    expect(rfc3339Of(253402300799)).toBe(NO_CLOSING_TIME);
    for (const bad of [-1, 253402300800, 1.5, Number.NaN, '0' as unknown as number]) expect(() => rfc3339Of(bad)).toThrow(TypeError);
  });
});

// ---- the seam: a step vector of the mandate, asked over AuthZEN, gives the vector's answer ----
const steps = read('mandate-step-vectors.json') as { bases: Record<string, unknown>; mandates: Record<string, { base?: string }>; steps: Record<string, unknown>; vectors: StepVector[] };
const b64u = (text: string) => Buffer.from(text, 'utf8').toString('base64url');
/** The signing input of a step that the software would sign: its members in the two levels (Part 0), with a step header. */
function signingInputOf(members: Record<string, unknown>): string {
  const { iat, status, ...own } = members;
  const top = status === undefined ? { iat } : { iat, status }; // STEP_TOP of ./step: the two names of a step's top level
  return `${b64u(JSON.stringify({ alg: 'ES256', typ: 'obt-step+jwt' }))}.${b64u(JSON.stringify(claimsOf(top, own)))}`;
}

describe('🔴 the seam: request → the real check → decision, for each step vector of the mandate', () => {
  it.each(steps.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const payload = (s: { base: string; changes?: Change[] }) => applyChanges(steps.steps[s.base], s.changes) as Record<string, unknown>;
    const q = v.question as { step: { base: string; changes?: Change[] }; signer: string; time: number; answered?: { base: string; changes?: Change[] }; quotes?: unknown; sameBusiness?: unknown; history?: unknown; outside?: unknown };
    const signingInput = signingInputOf(payload(q.step));
    const digest = `sha256:${createHash('sha256').update(signingInput).digest('base64url')}`;
    const body = {
      subject: { type: 'obt_signer', id: q.signer === 'own' ? MANDATE_OWN : q.signer }, action: { name: 'obt:sign' },
      resource: { type: 'obt_step', id: digest, properties: { signing_input: signingInput } },
    };
    const form = await checkMandate(mandateBytesOf(steps.mandates[v.mandate], { bases: steps.bases }), { rules: checkMandateData });
    if (!form.ok || !form.mandate || !form.digest) throw new Error(form.detail);
    // The step vectors of the mandate test the check, which reads no `from`: some hold a step of another key than the
    // mandate's `assigner`. Here each is the business's own step; the request vectors test `wrong_business`.
    const r = await readAuthzenRequest(body, { assigner: payload(q.step).from as string });
    if (!r.ok) throw new Error(r.detail);
    const e = r.evaluations[0];
    if (!e.ok) throw new Error(`${e.code}: ${e.detail}`);
    expect(e.signer).toBe(q.signer);
    // The decision point reads the rest from its own record (11.4-03): here, from the vector.
    const question = {
      step: e.members, signer: e.signer, time: q.time,
      ...(q.answered ? { answered: payload(q.answered) } : {}), ...(q.quotes ? { quotes: q.quotes } : {}), ...(q.sameBusiness ? { sameBusiness: q.sameBusiness } : {}),
      ...(q.history ? { history: q.history } : {}), ...(q.outside ? { outside: q.outside } : {}),
    } as Parameters<typeof checkMandateStep>[1];
    const answer = checkMandateStep(form.mandate, question);
    expect({ answer: answer.answer, because: answer.because, ...(answer.consent ? { consent: answer.consent } : {}) }).toEqual(v.expect);
    // The closing time, from the step it answers when the vector gives it; a vector that does not give it has none to read.
    let closes: number | null = null;
    try { closes = closingTimeOf(e.members, q.answered ? payload(q.answered) : null); } catch (x) {
      expect(e.members.answers !== undefined && q.answered === undefined, `${String(x)}`).toBe(true);
    }
    const outcome = { ...answer, step: e.step, mandate: form.digest, entry: `sha256:${'A'.repeat(43)}`, at: q.time, now: q.time, closes, lapsed: false, approval: null } as AuthzenOutcome;
    // A log entry's `at` is a NumericDate (11.3-03): a decision point whose clock reads past the year 9999 has a fault.
    if (q.time > 253402300799) { expect(() => authzenDecisionOf(outcome)).toThrow(TypeError); return; }
    const d = authzenDecisionOf(outcome);
    expect(d.decision).toBe(answer.answer === 'yes');
    expect(d.context.obt).toEqual({ step: e.step, mandate: form.digest, ...v.expect });
    const closed = closes !== null && q.time >= closes;
    expect(d.context.reason).toBe(({ yes: undefined, no: 'policy_denied', ask: closed ? 'step_closed' : 'approval_required' } as const)[answer.answer]);
  });
});

/** What a sequence vector expects of a decision: the keys it names; `access_request` and `error` always (none is none). */
function seqProjected(d: Record<string, unknown>, want: SeqDecision) {
  const c = (d.context ?? {}) as Record<string, unknown> & { error?: { code: string; time?: string }; approval?: { approved_at: string; approved_until: string } };
  const all: Record<string, unknown> = {
    decision: d.decision, reason: c.reason, next_action: c.next_action, access_request: c.access_request, error: c.error?.code, time: c.error?.time,
    approved_at: c.approval?.approved_at, approved_until: c.approval?.approved_until, evaluated_at: c.evaluated_at,
  };
  const keys = new Set([...Object.keys(want), 'access_request', 'error']);
  return Object.fromEntries([...keys].map((k) => [k, all[k]]).filter(([, v]) => v !== undefined));
}

describe('🔴 the decision point on a business\'s record (decideAuthzen): the sequence vectors', () => {
  it('there are sequences', () => expect(file.sequences.length).toBeGreaterThanOrEqual(15));
  it.each(file.sequences.map((q) => [q.name, q] as const))('%s', async (_n, q) => {
    const point = new Point(q.start);
    const ids: string[][] = [];
    for (const [i, st] of q.steps.entries()) {
      ids.push([]);
      if (st.do === 'approval') { point.addApproval(st.approval); continue; }
      if (st.do === 'version') { point.addVersion(st.mandate, st.approval); continue; }
      if (st.do === 'in_force') { point.inForce(st.mandate, st.at); continue; }
      if (st.do === 'keep') { point.keep(st.step, st.at); continue; }
      if (st.do === 'entry') { point.foreignCheck(st.step, st.mandate, st.answer, st.because, st.at, st.hold === true); continue; }
      const evaluations = await Promise.all(st.ask.map((a) => {
        const approval = a.approval_id ?? (a.approval === undefined ? undefined : approvalIdOf(piece('approvals', a.approval)));
        return authzenRequestOf(inputOfCompact(piece('steps', a.step)), approval === undefined ? {} : { approval });
      }));
      const body = st.list ? { evaluations, ...(st.semantic ? { options: { evaluations_semantic: st.semantic } } : {}) } : evaluations[0];
      let calls = 0;
      const facts = st.gather;
      const gather = facts === undefined ? undefined : (): AuthzenFact[] => {
        calls++;
        if (facts === 'throws') throw new Error('the register cannot be reached');
        return facts.map(({ key_of, quotes, ...f }) => ({
          ...f, ...(key_of ? { key: payloadOf(piece('steps', key_of)).from } : {}), ...(quotes ? { quotes: quotes.map((n) => stepDigestOf(piece('steps', n))) } : {}),
        }) as AuthzenFact);
      };
      point.clock = st.clock;
      const listed = facts === undefined || facts === 'throws' ? [] : facts.flatMap((f) => (f.quotes ?? []).map((n) => stepDigestOf(piece('steps', n))));
      const before = point.state.record.length;
      const r = await point.ask(body, { ...(st.sign ? { sign: true } : {}), ...(st.endpoint ? { endpoint: st.endpoint } : {}), ...(gather ? { gather } : {}), ...(st.from !== undefined ? { from: st.from, allNotSent: st.all_not_sent === true, listed } : {}), ...(st.drop ? { write: false } : {}) });
      const where = `step ${i}`;
      expect(r.status, where).toBe(st.expect.status);
      if (r.status === 400) expect((r.body as string).split(':')[0], where).toBe(st.expect.error);
      // A 500 is a fault (nothing written, the body says why), or one evaluation whose total is unknown (its code first).
      if (r.status === 500) expect(typeof r.body, where).toBe('string');
      if (r.status === 500 && st.expect.error !== undefined) expect((r.body as string).split(':')[0], where).toBe(st.expect.error);
      const each = r.status === 200 ? ((r.body as { evaluations?: Array<Record<string, unknown>> }).evaluations ?? [r.body as Record<string, unknown>]) : [];
      if (st.expect.decisions) expect(each.map((d, k) => seqProjected(d, st.expect.decisions![k] ?? { decision: false })), where).toEqual(st.expect.decisions.map((w) => Object.fromEntries(Object.entries(w).filter(([, v]) => v !== undefined))));
      ids[i] = each.map((d) => ((d.context ?? {}) as { evaluation_id?: string }).evaluation_id ?? '');
      const appended = r.append.map((t) => JSON.parse(t) as { event: string; answer?: string; at: number });
      expect(appended.map((e) => (e.event === 'checked' ? `checked:${e.answer}` : e.event)), where).toEqual(st.expect.append);
      if (st.expect.ats) expect(appended.map((e) => e.at), where).toEqual(st.expect.ats);
      expect(point.state.record.length - before, where).toBe(st.drop ? 0 : st.expect.append.length);
      expect([r.held.length, r.signed.length], where).toEqual([st.expect.held, st.expect.signed]);
      if (st.expect.same_evaluation) {
        const [call, k] = st.expect.same_evaluation;
        for (const id of ids[i]) expect(id, where).toBe(ids[call][k]);
      }
      if (st.expect.gather_calls !== undefined) expect(calls, where).toBe(st.expect.gather_calls);
      if (st.expect.start !== undefined) expect(r.start, where).toBe(st.expect.start);
      // Never signed without a decision `true` for it in this answer (the closing times are in each vector's own expectations).
      for (const s of r.signed) expect(each.some((d) => d.decision === true && ((d.context as { obt: { step: string } }).obt.step === s.step)), where).toBe(true);
    }
    const rep = await point.replay();
    expect({ verdict: rep.verdict, steps: rep.steps.map((s) => [stepNames.get(s.step), s.code]) }).toEqual(q.replay);
  }, 30_000);
});
