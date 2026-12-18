import type { SubtleCrypto } from './webCrypto.mjs';
// EXPERIMENTAL: the types of authzen.mjs (OBT Part 2 clause 11.4; version 1): the mandate check as an AuthZEN decision point.
/** @experimental */
export const AUTHZEN_SUBJECT_TYPE: 'obt_signer';
/** @experimental */
export const AUTHZEN_RESOURCE_TYPE: 'obt_step';
/** @experimental */
export const AUTHZEN_ACTION: 'obt:sign';
/** @experimental */
export const AUTHZEN_SEMANTICS: readonly AuthzenSemantic[];
/** @experimental */
export const AUTHZEN_EVALUATION_CODES: readonly AuthzenEvaluationCode[];
/** @experimental */
export const AUTHZEN_REASONS: readonly AuthzenReason[];
/** @experimental */
export const AUTHZEN_APPROVAL_RESULTS: readonly AuthzenApprovalResult[];
/** @experimental */
export const NO_CLOSING_TIME: '9999-12-31T23:59:59Z';
/** The codes of an evaluation that gets no decision (11.4-08). @experimental */
export const AUTHZEN_ERROR_CODES: readonly AuthzenErrorCode[];
/** The most evaluations in one request (11.4-08). @experimental */
export const AUTHZEN_MAX_EVALUATIONS: 64;
/** The longest signing input (11.4-08): the longest text of `not_sent` (11.3-06). @experimental */
export const AUTHZEN_MAX_SIGNING_INPUT: 65536;
/** @experimental */
export type AuthzenErrorCode = Exclude<AuthzenEvaluationCode, 'ok'> | 'step_stale' | 'step_closed' | 'answered_unknown' | 'bad_entry' | 'total_unknown';
/** @experimental */
export type AuthzenSemantic = 'execute_all' | 'deny_on_first_deny';
/** @experimental */
export type AuthzenEvaluationCode = 'ok' | 'bad_evaluation' | 'not_a_step' | 'wrong_business' | 'wrong_step' | 'wrong_signer' | 'wrong_action';
/** @experimental */
export type AuthzenReason = 'approval_required' | 'step_closed' | 'policy_denied' | 'approval_expired' | 'out_of_scope' | 'approval_unverifiable';
/** @experimental */
export type AuthzenApprovalResult = 'ok' | 'not_found' | 'other_step' | 'other_approver' | 'fails';
/** A NumericDate in the form of RFC 3339 that 11.4-04 gives (UTC, to the second). A TypeError outside 0 to 253402300799. @experimental */
export function rfc3339Of(time: number): string;
/** One evaluation as the reader read it (11.4-02, 11.4-08). @experimental */
export type AuthzenEvaluation =
  | {
      ok: true; code: 'ok';
      /** The step digest the reader computed from the signing input (Part 11 OBT-TRM-6.2-01). */
      step: string;
      signingInput: string;
      /** The step's members as one flat object, held to Part 11 9-01 and 9-02: the check's `question.step`. */
      members: Record<string, unknown> & { kind: string };
      /** The signer the step names, as the check takes it. */
      signer: 'own' | string;
      /** null: the request names no approval. */
      approvalId: string | null;
    }
  | { ok: false; code: Exclude<AuthzenEvaluationCode, 'ok'>; detail: string };
/** `assigner`: the business's Business Key digest, the `assigner` of the mandate version in force (a TypeError without one). @experimental */
export function readAuthzenRequest(body: unknown, options: { assigner: string; subtle?: SubtleCrypto }): Promise<
  | { ok: false; code: 'bad_request'; detail: string }
  | { ok: true; many: boolean; semantic: AuthzenSemantic; evaluations: AuthzenEvaluation[] }
>;
/** True when the step's `iat` is within 300 seconds of `at`, the time of a check that would run (11.4-04). @experimental */
export function stepFreshAt(members: { iat: number }, at: number): boolean;
/** The step's closing time (11.4-07), or null; `answered`: the members of the step it answers, or null; `ended`: when the record shows that proposal closed sooner (Part 11 8.2-02), read only when the step it answers is a `quote`, an `offer` or an `order` (a standing step closes at its `until` only, 8.2-04). @experimental */
export function closingTimeOf(members: Record<string, unknown> & { kind: string }, answered: Record<string, unknown> | null, ended?: number | null): number | null;
/** What the decision point gives for one evaluation, from the step's `checked` entry under the version in force (11.4-04 to 11.4-07). @experimental */
export interface AuthzenOutcome {
  answer: 'yes' | 'no' | 'ask';
  because: string[];
  /** For an `ask` only. */
  consent?: string[];
  step: string;
  mandate: string;
  /** `sha256:` and the base64url of the SHA-256 of the bytes of the `checked` entry: `evaluation_id`. */
  entry: string;
  /** The `checked` entry's `at`: the time of the check. */
  at: number;
  /** The time of this evaluation, not before `at`: `evaluated_at`. */
  now: number;
  /** The step's closing time (closingTimeOf), or the end of its hold when that is earlier (11.4-07); null when it has neither. It gives `expires_at` and, the second before it, `approved_until`. */
  closes: number | null;
  /** True when the record holds a `lapsed` entry for the step. */
  lapsed: boolean;
  /** null: the request names no approval. */
  approval: null | { id: string; result: AuthzenApprovalResult; time?: number };
  /** The software's own access request endpoint, an https URL, when it offers one for this step (never for a step that the software has signed, 11.4-05): no `access_request` without it. */
  endpoint?: string;
}
/** @experimental */
export interface AuthzenDecision {
  decision: boolean;
  context: {
    evaluation_id: string;
    evaluated_at: string;
    obt: { step: string; mandate: string; answer: 'yes' | 'no' | 'ask'; because: string[]; consent?: string[] };
    reason?: AuthzenReason;
    next_action?: 'request' | 'none';
    access_request?: { expires_at: string; endpoint: string };
    approval?: { id: string; approved_at: string; approved_until: string };
  };
}
/** A TypeError when the outcome is not in the form above: the decision point then gives no decision. @experimental */
export function authzenDecisionOf(outcome: AuthzenOutcome): AuthzenDecision;
/** The request of one evaluation of 11.4-02 for a step, from its signing input alone. A TypeError for a signing input that is not that of a step. @experimental */
export function authzenRequestOf(signingInput: string, options?: { approval?: string; subtle?: SubtleCrypto }): Promise<{
  subject: { type: 'obt_signer'; id: string };
  action: { name: 'obt:sign' };
  resource: { type: 'obt_step'; id: string; properties: { signing_input: string } };
  context?: { approval: { id: string } };
}>;
/** The business's record in the form of an export (OBT Part 2 11.3-06), with no entry left out. @experimental */
export interface AuthzenState {
  /** Each version approved as 11-08 says, from the first, as base64url. One that waits (12-13) may be there: it is read from its `mandate` entry on. */
  mandates: string[];
  /** The approval records it holds (12-05). */
  approvals: Array<Record<string, unknown>>;
  /** The steps it sent or received, each in compact form with its time. */
  kept: Array<{ step: string; at: number }>;
  /**
   * Every entry's text, from entry 1, or from a `mandate` entry (11.4-12): one before the window of every total at the
   * time of the call, and before the first entry of each held step (the `start` of the last answer is one).
   */
  record: string[];
  /** The signing input of each step checked `yes` or `ask` and not sent. */
  not_sent: string[];
}
/** A fact the software gathers for a step's first check (11-15, 11.3-03). @experimental */
export type AuthzenFact =
  | { fact: 'key_check'; key: string; result: 'pass' | 'fail' }
  | { fact: 'quotes'; quotes: string[]; same_business?: string[][] }
  | { fact: 'outside_rule'; rule: string; result: 'pass' | 'fail' };
/** One evaluation that gets no decision, in a list or in a 200 (11.4-08). @experimental */
export interface AuthzenErrorDecision {
  decision: false;
  context: { error: { status: 400; code: AuthzenErrorCode; message: string; time?: string } };
}
/**
 * The decision point of 11.4 on the business's record: the answer, and the entries to add in one write, only when the
 * record still holds exactly the entries of `state`. A TypeError for a state, body or options not of this form.
 * @experimental
 */
export function decideAuthzen(state: AuthzenState, body: unknown, options: {
  /** The mandate data rules (`@openbusinesstrust/checker/mandate-rules`). */
  rules: Record<string, unknown>;
  /** The software's clock: a NumericDate. */
  clock: () => number;
  /** The facts of a step's first check; left out: none. */
  gather?: (members: Record<string, unknown> & { kind: string }, step: string) => AuthzenFact[] | Promise<AuthzenFact[]>;
  /** The software's access request endpoint, an https URL. */
  endpoint?: string;
  /** True when the caller is the software's own signing (11.4-01). */
  sign?: boolean;
  subtle?: SubtleCrypto;
}): Promise<{
  /** 200: the response of the API; 400: the request, or its one evaluation, gets no decision; 500: no decision, a fault. */
  status: 200 | 400 | 500;
  /** For 200: a decision, or { evaluations }. For 400 and 500: the error message (for 400, the code, `: ` and a text). */
  body: AuthzenDecision | AuthzenErrorDecision | { evaluations: Array<AuthzenDecision | AuthzenErrorDecision> } | string;
  /** The texts of the entries to add, in order. */
  append: string[];
  /** The signing inputs to add to not_sent. */
  held: string[];
  /** For `sign`: the steps to sign, keep with time `at` and take out of not_sent, in the same write. */
  signed: Array<{ step: string; signingInput: string; at: number }>;
  /** For 200 and 400: the `seq` of the entry from which the next call's state may start (11.4-12). */
  start?: number;
}>;
