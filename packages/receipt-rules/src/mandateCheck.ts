/**
 * The data rules of a mandate version (OBT Part 2 clause 11.2, Annex A.3), of one entry of a record and of an export
 * (clause 11.3, Annex A.4): each schema, then the rules a schema cannot state, as Annex A.3 and A.4 list them. The
 * approvers' thumbprints (11.2-10) need SHA-256, and the chain of a record needs the bytes of each entry: both are
 * steps of the checks themselves (packages/obt-checker src/mandate.mjs and src/mandateReplay.mjs). This module sees one
 * object only and reads no network.
 *
 * A mandate's failures come with a code. `unknown_term`: a member, a left operand or an operator that the profile does
 * not list (11.2: "A member or a term this clause does not list is refused"). `bad_member`: a listed member or term
 * with a value the profile does not allow.
 */
import codeListsJson from './data/en16931-code-lists.json' with { type: 'json' };
import unitsJson from './data/en16931-units.json' with { type: 'json' };
import mandateSchema from './data/mandate-v0.schema.json' with { type: 'json' };
import stepSchema from './data/deal-step-v0.schema.json' with { type: 'json' };
import { mandateSchemaValidator } from './mandateSchemaValidator.js';
import { mandateRecordEntrySchemaValidator } from './mandateRecordEntrySchemaValidator.js';
import { mandateExportSchemaValidator } from './mandateExportSchemaValidator.js';

export { mandateSchemaValidator, mandateRecordEntrySchemaValidator, mandateExportSchemaValidator };
// The replay reads each kept step by Part 11's own data rules (9-02): the same module, so one bundle serves the replay.
export { checkStepClaims } from './stepCheck.js';

export type MandateCode = 'ok' | 'unknown_term' | 'bad_member';
export interface MandateCheckResult { ok: boolean; code: MandateCode; failures: string[] }
export interface DataCheckResult { ok: boolean; failures: string[] }

/** The edition of the EN 16931 currency list a `unit` is read against (11.2-20, as Part 11 5.3-13). */
export const MANDATE_CODE_LIST_EDITION = 'v17b';
const CURRENCIES = new Set((codeListsJson as Record<string, { currency: string[] }>)[MANDATE_CODE_LIST_EDITION].currency);
/** The units of the EN 16931 unit list of the same edition, as Part 11 5.3-15 reads a step's `unit`. */
const UNITS = new Set((unitsJson as Record<string, string[]>)[MANDATE_CODE_LIST_EDITION]);
/** Part 11 5.2: the ten kinds of a step, in the order of its table. */
export const STEP_KINDS: readonly string[] = (stepSchema as { properties: { obt: { properties: { kind: { enum: string[] } } } } }).properties.obt.properties.kind.enum;
/** Part 1 Annex A.1, as the deal step's schema lists them (Part 11 5.3-21). */
const COUNTRIES = new Set((stepSchema as { $defs: { country: { enum: string[] } } }).$defs.country.enum);
const CAIP19 = new RegExp((stepSchema as { $defs: { caip19: { pattern: string } } }).$defs.caip19.pattern, 'u');
const CAIP10 = new RegExp((stepSchema as { $defs: { caip10: { pattern: string } } }).$defs.caip10.pattern, 'u');
/** Part 11 5.3-20: a token entry's asset and pay_to hold any hexadecimal address in lower case. */
const HEX_UPPER = /[:/]0(X|x[0-9a-f]*[^0-9a-f/])/u;

export const UNIT_PREFIX = 'http://publications.europa.eu/resource/authority/currency/';
const D43 = '[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]';
const KEY_DIGEST = new RegExp(`^obt-key:sha256:${D43}$`, 'u');
const STEP_DIGEST = new RegExp(`^sha256:${D43}$`, 'u');
const MONEY2 = /^(0\.00|0\.(0[1-9]|[1-9][0-9])|[1-9][0-9]{0,14}\.[0-9]{2})$/u;
const DECIMAL6 = /^(0|[1-9][0-9]{0,12})\.[0-9]{6}$/u;
const UTC = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/u;
/** OBT-PMT-11.2-24: an outside rule's IRI is an absolute https URI (RFC 3986), 1 to 512 characters, no space,
 * compared as a string. The same pattern as the record entry schema's `rule`. */
const HTTPS_IRI = /^https:\/\/[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?([/?#][!-~]*)?$/u;

type Kind = 'money2' | 'money6' | 'decimal6' | 'whole' | 'utc' | 'word' | 'iri';
interface OperandRow { ops: readonly string[]; value: Kind; check?: (v: string) => boolean; money?: boolean; permissionOnly?: boolean; iri?: boolean }
const SET = ['isAnyOf', 'isNoneOf'] as const;
const SET3 = ['isAnyOf', 'isNoneOf', 'isPartOf'] as const;
const CMP = ['eq', 'lt', 'lteq', 'gt', 'gteq'] as const;
const LIMIT = ['lt', 'lteq'] as const;
const meansOk = (v: string): boolean => ['card', 'bank_transfer', 'direct_debit'].includes(v)
  || (v.startsWith('token ') && CAIP19.test(v.slice(6)) && !HEX_UPPER.test(v.slice(6)));

/** The table of 11.2-20: each left operand, the operators its row allows, and the form of its right operand. */
export const LEFT_OPERANDS: Readonly<Record<string, OperandRow>> = {
  'obt:stepKind': { ops: SET, value: 'word', check: (v) => STEP_KINDS.includes(v) },
  'obt:counterparty': { ops: SET, value: 'word', iri: true, check: (v) => KEY_DIGEST.test(v) },
  'obt:amount': { ops: CMP, value: 'money2', money: true },
  'obt:unitPrice': { ops: CMP, value: 'money6', money: true },
  'obt:cap': { ops: CMP, value: 'money2', money: true },
  'obt:currency': { ops: SET, value: 'word', check: (v) => CURRENCIES.has(v) },
  'obt:quantity': { ops: CMP, value: 'decimal6' },
  'obt:unit': { ops: SET, value: 'word', check: (v) => UNITS.has(v) },
  'obt:paymentDays': { ops: CMP, value: 'whole' },
  'obt:validity': { ops: CMP, value: 'whole' },
  'obt:governingLaw': { ops: SET, value: 'word', check: (v) => COUNTRIES.has(v) },
  'obt:paymentMeans': { ops: SET3, value: 'word', check: meansOk },
  'obt:payTo': { ops: SET3, value: 'word', iri: true, check: (v) => CAIP10.test(v) && !HEX_UPPER.test(v) },
  'obt:termsDigest': { ops: SET, value: 'word', check: (v) => STEP_DIGEST.test(v) },
  'obt:termsForm': { ops: ['eq', 'neq'], value: 'word', check: (v) => v === 'obt-text-1' },
  'obt:checkTime': { ops: ['lt', 'lteq', 'gt', 'gteq'], value: 'utc' },
  'obt:quotesHeld': { ops: CMP, value: 'whole' },
  'obt:monthTotal': { ops: LIMIT, value: 'money2', money: true },
  'obt:dayTotal': { ops: LIMIT, value: 'money2', money: true },
  'obt:monthCount': { ops: LIMIT, value: 'whole' },
  'obt:dayCount': { ops: LIMIT, value: 'whole' },
  'obt:hourCount': { ops: LIMIT, value: 'whole' },
  'obt:outsideRule': { ops: ['eq'], value: 'iri', iri: true, permissionOnly: true },
};

/** The seconds of a UTC time YYYY-MM-DDThh:mm:ssZ, or null when it is no real time. */
export function utcSecondsOf(s: string): number | null {
  if (!UTC.test(s)) return null;
  const ms = Date.parse(s);
  return Number.isNaN(ms) || `${new Date(ms).toISOString().slice(0, 19)}Z` !== s ? null : ms / 1000;
}

interface Constraint { uid: string; leftOperand: string; operator: string; rightOperand: unknown; unit?: string }
interface Rule { uid: string; assignee?: { '@type': 'Party'; uid: string }; constraint?: Constraint[]; duty?: Array<{ consentingParty: string }> }
interface Mandate {
  uid: string; 'obt:approvers': Array<{ uid: string }>; 'obt:replaces'?: string; 'dct:replaces'?: string; 'obt:approvalsNeeded': number;
  permission?: Rule[]; prohibition?: Rule[];
}

/** The problem with one constraint's operator, right operand and unit, or null (11.2-20, 11.2-24). */
function constraintProblem(c: Constraint, inProhibition: boolean): string | null {
  const row = LEFT_OPERANDS[c.leftOperand];
  if (!row.ops.includes(c.operator)) return `OBT-PMT-11.2-20: ${c.leftOperand} does not take ${c.operator}`;
  if (row.permissionOnly && inProhibition) return 'OBT-PMT-11.2-24: an outside rule is in a prohibition';
  const isSetOp = c.operator === 'isAnyOf' || c.operator === 'isNoneOf' || c.operator === 'isPartOf';
  const list = c.rightOperand !== null && typeof c.rightOperand === 'object' ? (c.rightOperand as { '@list'?: unknown })['@list'] : undefined;
  if (isSetOp !== Array.isArray(list)) return `OBT-PMT-11.2-20: ${c.operator} takes ${isSetOp ? 'a list, { "@list": [...] }' : 'one value'}`;
  const values = isSetOp ? (list as unknown[]) : [c.rightOperand];
  // 11.2-20: each value in its left operand's one form: a typed value, an IRI, or a plain string.
  const type = row.value === 'money2' || row.value === 'money6' || row.value === 'decimal6' ? 'xsd:decimal'
    : row.value === 'utc' ? 'xsd:dateTime' : row.value === 'whole' ? 'xsd:integer' : null;
  for (const v of values) {
    let lexical: string;
    if (type) {
      const t = v as { '@value'?: unknown; '@type'?: unknown };
      if (v === null || typeof v !== 'object' || typeof t['@value'] !== 'string' || t['@type'] !== type) return `OBT-PMT-11.2-20: ${c.leftOperand} takes { "@value", "@type": "${type}" }`;
      lexical = t['@value'];
    } else if (row.iri) {
      const t = v as { '@id'?: unknown };
      if (v === null || typeof v !== 'object' || typeof t['@id'] !== 'string') return `OBT-PMT-11.2-20: ${c.leftOperand} takes { "@id": <IRI> }`;
      lexical = t['@id'];
    } else {
      if (typeof v !== 'string') return `OBT-PMT-11.2-20: ${c.leftOperand} takes a plain string`;
      lexical = v;
    }
    const s = lexical;
    const ok = row.value === 'whole' ? /^(0|[1-9][0-9]{0,8})$/u.test(s)
      : row.value === 'money2' ? MONEY2.test(s)
        : row.value === 'money6' || row.value === 'decimal6' ? DECIMAL6.test(s)
          : row.value === 'utc' ? utcSecondsOf(s) !== null
            : row.value === 'iri' ? HTTPS_IRI.test(s) && s.length <= 512
              : row.check ? row.check(s) : true;
    if (!ok) return `OBT-PMT-11.2-20: ${JSON.stringify(s)} is not a value ${c.leftOperand} takes`;
  }
  if (row.money) {
    if (c.unit === undefined) return `OBT-PMT-11.2-20: money (${c.leftOperand}) needs a unit`;
    if (!CURRENCIES.has(c.unit.slice(UNIT_PREFIX.length))) return 'OBT-PMT-11.2-20: the unit is not a currency of the EN 16931 list';
  } else if (c.unit !== undefined) return `OBT-PMT-11.2-20: ${c.leftOperand} is not money and takes no unit`;
  return null;
}

/** Each rule of 11.2 that the schema of Annex A.3 cannot state and the mandate breaks, as "<requirement id>: <what>". */
export function mandateProblems(m: Mandate): string[] {
  const out: string[] = [];
  const rules: Array<{ rule: Rule; prohibition: boolean }> = [
    ...(m.permission ?? []).map((rule) => ({ rule, prohibition: false })),
    ...(m.prohibition ?? []).map((rule) => ({ rule, prohibition: true })),
  ];
  if (rules.length > 64) out.push('OBT-PMT-11.2-13: more than 64 rules');
  if ((m['obt:replaces'] === undefined) !== (m['dct:replaces'] === undefined)) out.push('OBT-PMT-11.2-09: obt:replaces and dct:replaces come together');
  if (m['obt:approvalsNeeded'] > m['obt:approvers'].length) out.push('OBT-PMT-11.2-11: obt:approvalsNeeded is more than the approvers');
  const approverUids = m['obt:approvers'].map((a) => a.uid);
  if (new Set(approverUids).size !== approverUids.length) out.push('OBT-PMT-11.2-10: an approver is there twice');
  const ruleNames = new Set<string>();
  const constraints = new Map<string, string>(); // name -> the constraint's members, to see that one name is one constraint
  const constraintUids = new Set<string>();
  const prefix = `${m.uid}#`;
  for (const { rule, prohibition } of rules) {
    if (!rule.uid.startsWith(prefix)) out.push(`OBT-PMT-11.2-14: ${rule.uid} is not the policy's uid and a name`);
    const name = rule.uid.slice(prefix.length);
    if (ruleNames.has(name)) out.push(`OBT-PMT-11.2-14: two rules are named ${name}`);
    ruleNames.add(name);
    for (const duty of rule.duty ?? []) {
      if (!approverUids.includes(duty.consentingParty)) out.push(`OBT-PMT-11.2-19: ${duty.consentingParty} is not an approver of this version`);
    }
    for (const c of rule.constraint ?? []) {
      if (!c.uid.startsWith(`${rule.uid}.`)) out.push(`OBT-PMT-11.2-14: ${c.uid} is not its rule's uid, a dot and a name`);
      const problem = constraintProblem(c, prohibition);
      if (problem) out.push(problem);
      const cname = c.uid.slice(c.uid.lastIndexOf('.') + 1);
      const body = JSON.stringify([c.leftOperand, c.operator, c.rightOperand, c.unit ?? null]);
      const seen = constraints.get(cname);
      if (seen !== undefined && seen !== body) out.push(`OBT-PMT-11.2-14: two different constraints are named ${cname}`);
      if (constraintUids.has(c.uid)) out.push(`OBT-PMT-11.2-14: the constraint ${c.uid} is there twice`);
      constraintUids.add(c.uid);
      constraints.set(cname, body);
    }
  }
  for (const cname of constraints.keys()) {
    if (ruleNames.has(cname)) out.push(`OBT-PMT-11.2-14: a rule and a constraint are both named ${cname}`);
  }
  return out;
}

/** Every member name the profile allows somewhere: each property of Annex A.3's schema, at any depth. */
function memberNamesOf(node: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(node)) for (const n of node) memberNamesOf(n, out);
  else if (node !== null && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === 'properties' && v !== null && typeof v === 'object') for (const name of Object.keys(v)) out.add(name);
      memberNamesOf(v, out);
    }
  }
  return out;
}
const LISTED_MEMBERS = memberNamesOf(mandateSchema);
/** The profile's two actions (11.2-16, 11.2-19). */
const LISTED_ACTIONS = new Set(['obt:sign', 'obtainConsent']);
/**
 * Every term the ODRL 2.2 JSON-LD context defines (http://www.w3.org/ns/odrl.jsonld, its prefixes left out): a term of
 * ODRL that this profile does not allow where it stands is `bad_member`, never `unknown_term` (11.2-30; ODRL Profile
 * Best Practices clause 5: a profile does not declare a core term unknown). A drift test holds this list to a copy of
 * that context.
 */
export const ODRL_TERMS: ReadonlySet<string> = new Set([
  'Action', 'Agreement', 'Assertion', 'Asset', 'AssetCollection', 'ConflictTerm', 'Constraint', 'Duty',
  'LeftOperand', 'LogicalConstraint', 'Offer', 'Operator', 'Party', 'PartyCollection', 'PartyScope', 'Permission',
  'Policy', 'Privacy', 'Prohibition', 'Request', 'RightOperand', 'Rule', 'Set', 'Ticket', 'absolutePosition',
  'absoluteSize', 'absoluteSpatialPosition', 'absoluteTemporalPosition', 'acceptTracking', 'action', 'aggregate',
  'and', 'andSequence', 'annotate', 'anonymize', 'archive', 'assignee', 'assigneeOf', 'assigner', 'assignerOf',
  'attribute', 'attributedParty', 'attributingParty', 'compensate', 'compensatedParty', 'compensatingParty',
  'concurrentUse', 'conflict', 'consentedParty', 'consentingParty', 'consequence', 'constraint', 'contractedParty',
  'contractingParty', 'count', 'dataType', 'dateTime', 'delayPeriod', 'delete', 'deliveryChannel', 'derive',
  'digitize', 'display', 'distribute', 'duty', 'elapsedTime', 'ensureExclusivity', 'eq', 'event', 'execute',
  'extract', 'fileFormat', 'function', 'give', 'grantUse', 'gt', 'gteq', 'hasPart', 'hasPolicy', 'implies',
  'include', 'includedIn', 'index', 'industry', 'inform', 'informedParty', 'informingParty', 'inheritFrom',
  'install', 'invalid', 'isA', 'isAllOf', 'isAnyOf', 'isNoneOf', 'isPartOf', 'language', 'leftOperand', 'lt', 'lteq',
  'media', 'meteredTime', 'modify', 'move', 'neq', 'nextPolicy', 'obligation', 'obtainConsent', 'operator', 'or',
  'output', 'partOf', 'payAmount', 'percentage', 'perm', 'permission', 'play', 'policyUsage', 'present', 'print',
  'product', 'profile', 'prohibit', 'prohibition', 'purpose', 'read', 'recipient', 'refinement', 'relation',
  'relativePosition', 'relativeSize', 'relativeSpatialPosition', 'relativeTemporalPosition', 'remedy', 'reproduce',
  'resolution', 'reviewPolicy', 'rightOperand', 'rightOperandReference', 'sell', 'source', 'spatial',
  'spatialCoordinates', 'status', 'stream', 'systemDevice', 'target', 'textToSpeech', 'timeInterval', 'trackedParty',
  'trackingParty', 'transfer', 'transform', 'translate', 'type', 'uid', 'uninstall', 'unit', 'unitOfCount', 'use',
  'version', 'virtualLocation', 'watermark', 'xone',
]);
/** A name ODRL or this profile defines: an ODRL term, its `odrl:` or `dct:` form, or a member this profile lists. */
const known = (name: string): boolean => LISTED_MEMBERS.has(name) || ODRL_TERMS.has(name.replace(/^odrl:/u, '')) || /^dct:/u.test(name);
/** The value an error's instance path names, or undefined. */
function valueAt(data: unknown, pointer: string): unknown {
  let at: unknown = data;
  for (const part of pointer.split('/').slice(1)) {
    if (at === null || typeof at !== 'object') return undefined;
    at = (at as Record<string, unknown>)[part.replace(/~1/gu, '/').replace(/~0/gu, '~')];
  }
  return at;
}
interface SchemaError { keyword: string; instancePath: string; params: Record<string, unknown> }
/**
 * OBT-PMT-11.2-30: the code of the schema's refusal. `unknown_term`: a member name, an action, a left operand or an
 * operator that neither this profile nor ODRL 2.2 defines. `bad_member`: every other refusal, an ODRL term this profile
 * does not allow where it stands included. When both apply, `unknown_term`.
 */
function schemaCodeOf(errors: SchemaError[], data: unknown): MandateCode {
  const unknown = errors.some((e) => {
    if (e.keyword === 'additionalProperties') return !known(String(e.params.additionalProperty));
    if (e.keyword === 'unevaluatedProperties') return !known(String(e.params.unevaluatedProperty));
    if ((e.keyword === 'enum' && /\/(leftOperand|operator)$/u.test(e.instancePath)) || (e.keyword === 'const' && /\/action$/u.test(e.instancePath))) {
      const v = valueAt(data, e.instancePath);
      return !(typeof v === 'string' && (LISTED_ACTIONS.has(v) || LEFT_OPERANDS[v] !== undefined || ODRL_TERMS.has(v.replace(/^odrl:/u, ''))));
    }
    return false;
  });
  return unknown ? 'unknown_term' : 'bad_member';
}

/** OBT-PMT-11.2: a mandate version's object against the schema of Annex A.3, then the rules a schema cannot state. */
export function checkMandateData(mandate: unknown): MandateCheckResult {
  const validate = mandateSchemaValidator();
  if (!validate(mandate)) {
    const errors = validate.errors ?? [];
    return { ok: false, code: schemaCodeOf(errors as SchemaError[], mandate), failures: errors.map((e) => `schema: ${e.instancePath || '/'} ${e.message}`) };
  }
  const failures = mandateProblems(mandate as Mandate);
  return { ok: failures.length === 0, code: failures.length ? 'bad_member' : 'ok', failures };
}

/** OBT-PMT-11.3-03: one record entry's object against the schema of Annex A.4; `prev` from entry 2 (11.3-02). */
export function checkRecordEntryData(entry: unknown): DataCheckResult {
  const validate = mandateRecordEntrySchemaValidator();
  if (!validate(entry)) return { ok: false, failures: (validate.errors ?? []).map((e) => `schema: ${e.instancePath || '/'} ${e.message}`) };
  const e = entry as { seq: number; prev?: string };
  const failures: string[] = [];
  if (e.seq === 1 && e.prev !== undefined) failures.push('OBT-PMT-11.3-02: entry 1 has a prev');
  if (e.seq > 1 && e.prev === undefined) failures.push('OBT-PMT-11.3-02: a later entry has no prev');
  return { ok: failures.length === 0, failures };
}

/** OBT-PMT-11.3-06: an export's object against the schema of Annex A.4. */
export function checkExportData(exported: unknown): DataCheckResult {
  const validate = mandateExportSchemaValidator();
  if (!validate(exported)) return { ok: false, failures: (validate.errors ?? []).map((e) => `schema: ${e.instancePath || '/'} ${e.message}`) };
  return { ok: true, failures: [] };
}
