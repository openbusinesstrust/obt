/**
 * The check of an approval record (OBT Part 2 clause 12, OBT-PMT-12-07), on its vectors (fixtures/approval-vectors.json,
 * made with a software passkey whose private key was thrown away), and the exact form of an approval object (12-02).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import { checkApproval, approvalBytes, approvalProblem, derToRaw } from '../src/approval.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
interface Vector { name: string; record: Parameters<typeof checkApproval>[0]; step: string; public_key: JsonWebKey; origin: string; rp_id?: string; expect: string }
const file = JSON.parse(fs.readFileSync(path.join(HERE, '../fixtures/approval-vectors.json'), 'utf8')) as { format: string; vectors: Vector[] };

describe('🔴 OBT-PMT-12-07: each approval vector gets its code', () => {
  it('the file is the v0 format, each name once, every code of the check reached or named', () => {
    expect(file.format).toBe('obt-approval-vectors/v0');
    expect(new Set(file.vectors.map((v) => v.name)).size).toBe(file.vectors.length);
    const reached = new Set(file.vectors.map((v) => v.expect));
    // bad_record and bad_step are the caller's input, tested below.
    for (const code of ['ok', 'bad_approval', 'step_not_approved', 'approved_before_step', 'shown_mismatch', 'bad_client_data', 'wrong_challenge', 'wrong_origin', 'cross_origin', 'wrong_rp', 'not_verified', 'bad_signature']) {
      expect(reached, code).toContain(code);
    }
  });
  it.each(file.vectors.map((v) => [v.name, v] as const))('%s', async (_name, v) => {
    const r = await checkApproval(v.record, v.step, { publicKey: v.public_key, origin: v.origin, ...(v.rp_id ? { rpId: v.rp_id } : {}) });
    expect(r.code).toBe(v.expect);
    expect(r.ok).toBe(v.expect === 'ok');
  });
  it('a record changed in one byte fails; a missing member or a step that is no JWS is the caller\'s error', async () => {
    const v = file.vectors.find((x) => x.expect === 'ok')!;
    const opts = { publicKey: v.public_key, origin: v.origin };
    const sig = Buffer.from(v.record.signature, 'base64url');
    sig[sig.length - 1] ^= 1;
    expect((await checkApproval({ ...v.record, signature: sig.toString('base64url') }, v.step, opts)).code).toBe('bad_signature');
    expect((await checkApproval({ ...v.record, approval: undefined as unknown as string }, v.step, opts)).code).toBe('bad_record');
    expect((await checkApproval(v.record, 'not.a-step', opts)).code).toBe('bad_step');
    expect((await checkApproval(v.record, v.step, { publicKey: v.public_key, origin: '' })).code).toBe('bad_record');
  });

  it('a step\'s signing input (no signature) gets the answer of its compact form: the step digest is over it (Part 2 clause 11.4)', async () => {
    const steps = file.vectors.filter((x) => typeof x.step === 'string' && x.step.split('.').length === 3);
    expect(steps.length).toBeGreaterThan(5);
    for (const v of steps) {
      const opts = { publicKey: v.public_key, origin: v.origin, ...(v.rp_id ? { rpId: v.rp_id } : {}) };
      const signingInput = v.step.split('.').slice(0, 2).join('.');
      expect((await checkApproval(v.record, signingInput, opts)).code, v.name).toBe((await checkApproval(v.record, v.step, opts)).code);
    }
    expect((await checkApproval(file.vectors.find((x) => x.expect === 'ok')!.record, 'one-part', { publicKey: file.vectors[0].public_key, origin: file.vectors[0].origin })).code).toBe('bad_step');
  });
});

describe('🔴 OBT-PMT-12-01 and 12-02: the approval object and its one form', () => {
  const step = `sha256:${'A'.repeat(43)}`;
  const shown = `sha256:${'B'.repeat(43)}`;
  it('the form Part 2 shows: no white space, members in order', () => {
    expect(new TextDecoder().decode(approvalBytes({ steps: [{ shown, step }], time: 1801306800, type: 'obt-approval-1' })))
      .toBe(`{"steps":[{"shown":"${shown}","step":"${step}"}],"time":1801306800,"type":"obt-approval-1"}`);
  });
  it('refuses another member, another type, a time that is no NumericDate, no steps, 17 steps, an entry twice', () => {
    const ok = { steps: [{ shown, step }], time: 1801306800, type: 'obt-approval-1' };
    expect(approvalProblem(ok)).toBeNull();
    expect(approvalProblem({ ...ok, extra: 1 })).not.toBeNull();
    expect(approvalProblem({ ...ok, type: 'obt-approval-2' })).not.toBeNull();
    expect(approvalProblem({ ...ok, time: 1.5 })).not.toBeNull();
    expect(approvalProblem({ ...ok, steps: [] })).not.toBeNull();
    const many = Array.from({ length: 17 }, (_, i) => ({ shown, step: `sha256:${String(i).padStart(2, 'A').padEnd(43, 'A')}` })).sort((a, b) => (a.step < b.step ? -1 : 1));
    expect(approvalProblem({ ...ok, steps: many })).toMatch(/1 to 16/);
    expect(approvalProblem({ ...ok, steps: [{ shown, step }, { shown, step }] })).toMatch(/order|twice/);
  });
});

describe('derToRaw: a WebAuthn ES256 signature as R then S', () => {
  it('pads short integers, drops a sign byte, refuses what is not strict DER', () => {
    const der = Uint8Array.from([0x30, 0x07, 0x02, 0x01, 0x05, 0x02, 0x02, 0x00, 0x80]);
    const raw = derToRaw(der)!;
    expect(raw.length).toBe(64);
    expect(raw[31]).toBe(5);
    expect(raw[63]).toBe(0x80);
    expect(derToRaw(Uint8Array.from([0x31, 0x00]))).toBeNull();
    // Not strict DER: a needless leading zero; a negative integer; a byte left over.
    expect(derToRaw(Uint8Array.from([0x30, 0x08, 0x02, 0x02, 0x00, 0x05, 0x02, 0x02, 0x00, 0x80]))).toBeNull();
    expect(derToRaw(Uint8Array.from([0x30, 0x06, 0x02, 0x01, 0x85, 0x02, 0x01, 0x05]))).toBeNull();
    expect(derToRaw(Uint8Array.from([0x30, 0x07, 0x02, 0x01, 0x05, 0x02, 0x01, 0x05, 0x00]))).toBeNull();
    // A 33-byte integer that is not a sign byte and 32 bytes: too big for P-256.
    const big = [0x02, 0x21, 0x01, ...new Array(32).fill(0x11)];
    expect(derToRaw(Uint8Array.from([0x30, big.length + 3, ...big, 0x02, 0x01, 0x05]))).toBeNull();
    expect(derToRaw(Uint8Array.from([0x30, 0x03, 0x02, 0x01, 0x05]))).toBeNull();
  });
});
