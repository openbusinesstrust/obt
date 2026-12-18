/**
 * The form of a mandate version and the fixed check (OBT Part 2 clause 11.2; Part 6 clause 6.10, OBT-CHK-6.10-01), on
 * their vectors: fixtures/mandate-vectors.json (checkMandate) and fixtures/mandate-step-vectors.json
 * (checkMandateStep). The vectors were written from the spec's text; the runners are test/mandateRunners.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { MANDATE_CODES, payCommitmentOf, signerOf, wideningFaultOf } from '../src/mandate.mjs';
import { stepMembersOf } from '../src/step.mjs';
import { runMandateVector, runStepVector } from './mandateRunners.mjs';
import type { MandateVector, StepVector } from './mandateRunners.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (name: string) => JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures', name), 'utf8'));
const forms = read('mandate-vectors.json') as { format: string; bases: Record<string, unknown>; vectors: MandateVector[] };
const steps = read('mandate-step-vectors.json') as { format: string; mandates: Record<string, unknown>; vectors: StepVector[] };

describe('🔴 OBT-PMT-11.2-29: each mandate vector gets its code', () => {
  it('the file is the v0 format, each name once, every code of checkMandate reached', () => {
    expect(forms.format).toBe('obt-mandate-vectors/v0');
    expect(new Set(forms.vectors.map((v) => v.name)).size).toBe(forms.vectors.length);
    const reached = new Set(forms.vectors.map((v) => v.expect.code));
    for (const code of MANDATE_CODES) expect(reached, code).toContain(code);
  });
  it.each(forms.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const { got, expected } = await runMandateVector(v, forms);
    expect(got, v.about).toEqual(expected);
  });
});

describe('🔴 OBT-PMT-11.2-21 to 11.2-27: each step vector gets its answer, because and consent', () => {
  it('the file is the v0 format, each name once, every answer reached, each mandate named exists', () => {
    expect(steps.format).toBe('obt-mandate-step-vectors/v0');
    expect(new Set(steps.vectors.map((v) => v.name)).size).toBe(steps.vectors.length);
    const answers = new Set(steps.vectors.map((v) => v.expect.answer));
    for (const a of ['yes', 'no', 'ask']) expect(answers, a).toContain(a);
    for (const v of steps.vectors) expect(steps.mandates, v.name).toHaveProperty([v.mandate]);
    expect(steps.vectors.filter((v) => v.name.startsWith('C.10 case ')).length).toBe(18);
  });
  it.each(steps.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const { got, expected } = await runStepVector(v, steps);
    expect(got, v.about).toEqual(expected);
  });
  // The rules are picked by who signs (11.2-17), and the step says who signs it: its `permit`, or none.
  it('🔴 a question asked for another signer than the step names gets no answer (a TypeError), never another signer\'s rules', async () => {
    const own = steps.vectors.find((v) => v.question.signer === 'own');
    const agent = steps.vectors.find((v) => v.question.signer !== 'own');
    if (!own || !agent) throw new Error('the file has a vector of each signer');
    const permit = String(agent.question.signer);
    const asked = (v: StepVector, signer: string) => runStepVector({ ...v, question: { ...v.question, signer } }, steps);
    // The controls: each vector as it is gets its answer.
    expect((await asked(own, 'own')).got).toEqual(own.expect);
    expect((await asked(agent, permit)).got).toEqual(agent.expect);
    await expect(asked(agent, 'own'), 'a step of an agent\'s permit, asked as the holder key').rejects.toThrow(TypeError);
    await expect(asked(own, permit), 'a step of the holder key, asked as an agent\'s permit').rejects.toThrow(TypeError);
    await expect(asked(agent, `${permit.slice(0, -1)}${permit.endsWith('A') ? 'B' : 'A'}`), 'asked as another permit').rejects.toThrow(TypeError);
    expect([signerOf({ kind: 'offer', iat: 1 }), signerOf({ kind: 'offer', iat: 1, permit })]).toEqual(['own', permit]);
    // A `permit` that is present and is no permit digest names no signer: it never reads as the holder key.
    for (const bad of [null, 'own', [permit], 7]) expect(() => signerOf({ kind: 'offer', iat: 1, permit: bad as never }), JSON.stringify(bad)).toThrow(TypeError);
    await expect(asked(agent, [permit] as never), 'a signer that is a list').rejects.toThrow(TypeError);
  });
  // A step is asked by its members as one flat object. Its payload as signed holds them in `obt`: read as it is, it
  // would be a step of no kind, with no permit and no amount, and the check would answer from that.
  it('🔴 a step given as its payload as signed gets no answer (a TypeError): not from the check, not from signerOf, not from payCommitmentOf', async () => {
    const mandate = await import('../src/mandate.mjs');
    type Q = { step: Record<string, unknown>; answered?: Record<string, unknown>; signer: string };
    const signedOf = (step: Record<string, unknown> = {}): Record<string, unknown> => { const { iat, status, ...own } = step; return { iat, ...(status === undefined ? {} : { status }), obt: own }; };
    // The runner builds the question from the vector, with the real mandate; `change` changes it on its way to the real check.
    let seen: Q | undefined;
    const asked = (v: StepVector, change: (q: Q) => Q) => runStepVector(v, steps, {
      mandate: { ...mandate, checkMandateStep: (m: never, q: Q) => { seen = q; return mandate.checkMandateStep(m, change(q) as never); } },
    });
    const accept = steps.vectors.find((v) => v.question.answered !== undefined);
    const agent = steps.vectors.find((v) => v.question.signer !== 'own');
    if (!accept || !agent) throw new Error('the file has a step that answers another, and a step of an agent');
    // The control: the vector as it is gets its answer.
    expect((await asked(accept, (q) => q)).got).toEqual(accept.expect);
    const a = seen as Q;
    await expect(asked(accept, (q) => ({ ...q, step: signedOf(q.step) })), 'the step as signed').rejects.toThrow(TypeError);
    await expect(asked(accept, (q) => ({ ...q, answered: signedOf(q.answered) })), 'the answered step as signed').rejects.toThrow(TypeError);
    expect(payCommitmentOf(a.step as never, a.answered as never)).toHaveProperty('pays');
    expect(() => payCommitmentOf(signedOf(a.step) as never, a.answered as never)).toThrow(TypeError);
    expect(() => payCommitmentOf(a.step as never, signedOf(a.answered) as never)).toThrow(TypeError);
    // An agent's step as signed: never read as a step of the holder key.
    expect((await asked(agent, (q) => q)).got).toEqual(agent.expect);
    const b = seen as Q;
    expect(signerOf(b.step as never)).toBe(b.signer);
    expect(() => signerOf(signedOf(b.step) as never)).toThrow(TypeError);
    await expect(asked(agent, (q) => ({ ...q, step: signedOf(q.step), signer: 'own' })), 'an agent\'s step as signed, asked as the holder key').rejects.toThrow(TypeError);
  });
  // obt:quotesHeld counts businesses, and the check sees key digests: the question names the keys that are one business.
  it('🔴 obt:quotesHeld: two keys of one business are one sender, an ended quote is not held, and a group of a wrong form gets no answer', async () => {
    const two = steps.vectors.find((v) => v.name === 'quotesHeld: two quotes from two businesses');
    if (!two) throw new Error('the file has the vector of two quotes from two businesses');
    const quotes = two.question.quotes as Array<{ from: string; keyCheck: string }>;
    const time = Number(two.question.time);
    const asked = (more: Record<string, unknown>) => runStepVector({ ...two, question: { ...two.question, ...more } }, steps);
    const answerOf = async (more: Record<string, unknown>) => ((await asked(more)).got as { answer: string }).answer;
    const [a, b] = quotes.map((x) => x.from);
    // The control: the vector as it is.
    expect(await answerOf({})).toBe('yes');
    expect(await answerOf({ sameBusiness: [[a, b]] }), 'the two senders are one business').toBe('no');
    expect(await answerOf({ quotes: [quotes[0], { ...quotes[1], until: time }] }), 'one quote ended at the second of the check').toBe('no');
    expect(await answerOf({ quotes: [quotes[0], { ...quotes[1], until: time + 1 }] }), 'it ends a second after the check').toBe('yes');
    await expect(asked({ sameBusiness: [[a]] }), 'a group of one key').rejects.toThrow(TypeError);
    await expect(asked({ sameBusiness: [[a, b], [b, 'obt-key:sha256:another']] }), 'a key in two groups').rejects.toThrow(TypeError);
    await expect(asked({ sameBusiness: 'all' }), 'no list of groups').rejects.toThrow(TypeError);
    await expect(asked({ quotes: [quotes[0], { ...quotes[1], until: '2027' }] }), 'an until that is no NumericDate').rejects.toThrow(TypeError);
  });
});

// One touch (Part 2 12.5): wideningFaultOf by itself, on pieces of mandate-replay-vectors.json. The replay vectors hold
// it on whole exports (Part 6 clause 6.10); here, its own answers and the questions it does not answer.
describe('🔴 OBT-PMT-12-12: wideningFaultOf', () => {
  const pieces = read('mandate-replay-vectors.json').pieces as { mandates: Record<string, string>; steps: Record<string, string> };
  const mandate = (name: string) => JSON.parse(Buffer.from(pieces.mandates[name], 'base64url').toString('utf8')) as Record<string, unknown>;
  const members = (name: string) => stepMembersOf(pieces.steps[name]) as Record<string, unknown> & { kind: string; iat: number };
  const before = mandate('a first version whose obt:approvalsNeeded is 1');
  const after = mandate('that version, widened in one touch');
  const more = mandate('the first version whose obt:approvalsNeeded is 1, widened in one touch by a version that also raises the limit of a deal alone to 1200.00');
  const step = members('the accept of 1500.00');
  const question = { step, answered: members('a quote of 1500.00'), time: step.iat, signer: 'own' };
  const approvers = before['obt:approvers'] as Array<{ uid: string }>;
  const owner = approvers.map((a) => a.uid);
  it('the version that 12-12 makes is null; one that changes another rule is why not', () => {
    expect(wideningFaultOf(before, after, { question, approvers: owner })).toBeNull();
    expect(wideningFaultOf(before, more, { question, approvers: owner })).toMatch(/does not keep the permission small/);
    expect(wideningFaultOf(before, before, { question, approvers: owner }), 'the version itself').toMatch(/uid/);
  });
  it('it is made only from a permission whose duty names an approver who approved in one touch', () => {
    const duty = ((before.permission as Array<{ duty?: Array<{ consentingParty: string }> }>).find((r) => r.duty)!.duty![0]).consentingParty;
    expect(wideningFaultOf(before, after, { question, approvers: owner.filter((u) => u !== duty) })).toMatch(/no permission for the step's signer with a duty/);
  });
  it('a question it cannot read is a TypeError, never an answer', () => {
    const ask = (q: unknown, a: unknown = owner) => () => wideningFaultOf(before, after, { question: q as never, approvers: a as never });
    expect(ask(undefined), 'no question').toThrow(TypeError);
    expect(ask({ ...question, step: null }), 'no step').toThrow(TypeError);
    expect(ask({ ...question, time: '2027-02-01' }), 'a time that is no NumericDate').toThrow(TypeError);
    expect(ask(question, 'all'), 'approvers that are no list').toThrow(TypeError);
    expect(ask({ ...question, signer: `obt-permit:sha256:${'A'.repeat(43)}` }), 'another signer than the step names').toThrow(TypeError);
    expect(ask({ ...question, answered: undefined }), 'an accept with no step it answers').toThrow(TypeError);
    expect(ask({ ...question, step: { iat: step.iat, obt: { kind: 'accept' } } }), 'a payload as signed').toThrow(TypeError);
  });
});
