// The check of an approval record (OBT Part 2 clause 12, OBT-PMT-12-07): a person's passkey approved one or more deal
// steps (Part 11), or part notes (Part 11 clause 8.8, Part 2 OBT-PMT-11-07), before the business's software signed
// them. The record stays with the business; this check is for its own audit, or for a dispute. It reads no network and asks no server: the challenge is the digest of the approval
// object itself (12-03), so a person may approve while the software is not in touch with the other side.
//
// checkApproval(record, step, { publicKey, origin, rpId? }) answers { ok, code, detail }. `step`: the step's compact JWS
// or its signing input (the header and the payload, with no signature), a part note's compact form, or { mandate: bytes }:
//   ok: true, code 'ok'          the person approved this step, or this part note, as 12-07 says
//   ok: false, code one of        bad_record, bad_approval, step_not_approved, approved_before_step, shown_mismatch,
//                                 bad_client_data, wrong_challenge, wrong_origin, cross_origin, wrong_rp,
//                                 not_verified, bad_signature, bad_step
//
// What the check does not read, and why (Part 6 clause 6.7):
//   - a lone surrogate (I-JSON, RFC 7493 2.1) in the client data: the members the check reads (type, challenge,
//     origin, crossOrigin) are compared exactly with ASCII values, so one there fails that comparison; one in a member
//     the check does not read changes no answer, and the bytes are strict UTF-8 and signed as they are. A member name
//     twice is refused (bad_client_data): two readers could take two values from it.
//   - the backup flags BE and BS of the authenticator data: they say whether the passkey may be copied to another
//     device, not whether the person approved. The record keeps no registration to compare them with; a business that
//     keeps one may compare them itself.
//   - topOrigin: WebAuthn sets it only in another origin's frame, which the check refuses (cross_origin).
import { parseIJson } from './iJson.mjs';
import { b64urlToBytes, bytesToB64url } from './index.mjs';
import { subtleOf } from './webCrypto.mjs';

export const APPROVAL_TYPE = 'obt-approval-1';
const PART_TYP = 'obt-part+jwt';
const DIGEST = /^sha256:[A-Za-z0-9_-]{43}$/;
/** OBT-PMT-12-01: an entry's `step` is a step digest, a part digest or a mandate digest: the prefix tells them apart. */
const STEP_OR_PART = /^(?:obt-part:|obt-mandate:)?sha256:[A-Za-z0-9_-]{43}$/;
const MAX_STEPS = 16;
const MAX_TIME = 253402300799;

const enc = new TextEncoder();
const fail = (code, detail) => ({ ok: false, code, detail });
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
};
const sha256 = async (subtle, bytes) => new Uint8Array(await subtle.digest('SHA-256', bytes));
const sameBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * The exact form of an approval object (OBT-PMT-12-02): its JCS serialization (RFC 8785). Its members are integers and
 * ASCII strings that JSON writes with no escape, so JCS is the object with no white space, members sorted:
 * `steps` (each entry `shown`, `step`), `time`, `type`.
 */
export function approvalBytes(approval) {
  const steps = approval.steps.map((e) => `{"shown":${JSON.stringify(e.shown)},"step":${JSON.stringify(e.step)}}`).join(',');
  return enc.encode(`{"steps":[${steps}],"time":${approval.time},"type":${JSON.stringify(approval.type)}}`);
}

/** Why an approval object does not meet OBT-PMT-12-01, or null. */
export function approvalProblem(a) {
  if (typeof a !== 'object' || a === null || Array.isArray(a)) return 'not an object';
  const keys = Object.keys(a).sort().join(',');
  if (keys !== 'steps,time,type') return `members ${keys}, not steps, time and type`;
  if (a.type !== APPROVAL_TYPE) return `type is not ${APPROVAL_TYPE}`;
  if (!Number.isSafeInteger(a.time) || a.time < 0 || a.time > MAX_TIME) return 'time is not a NumericDate';
  if (!Array.isArray(a.steps) || a.steps.length < 1 || a.steps.length > MAX_STEPS) return `steps holds 1 to ${MAX_STEPS} entries`;
  for (const e of a.steps) {
    if (typeof e !== 'object' || e === null || Array.isArray(e) || Object.keys(e).sort().join(',') !== 'shown,step') return 'an entry holds other members than shown and step';
    if (typeof e.step !== 'string' || !STEP_OR_PART.test(e.step)) return 'an entry\'s step is not a step digest (sha256:), a part digest (obt-part:sha256:) or a mandate digest (obt-mandate:sha256:) with 43 base64url characters';
    if (typeof e.shown !== 'string' || !DIGEST.test(e.shown)) return 'an entry\'s shown is not sha256: and 43 base64url characters';
  }
  for (let i = 1; i < a.steps.length; i += 1) {
    if (!(a.steps[i - 1].step < a.steps[i].step)) return 'steps are not in the order of the bytes of step, or one is there twice';
  }
  return null;
}

/**
 * What the approval names of a signed thing in compact form, or null (Part 2 OBT-PMT-12-07). A part note (its header
 * is exactly the header of Part 11 OBT-TRM-8.8-05): its part digest (8.8-03) and no `iat`: a part note tells no time
 * but `exp`. A thing whose header is a JSON object that holds the `typ` of a part note and is not that header: null,
 * it is no step and no part note. Each other thing is asked about as a deal step: its step digest (Part 11
 * OBT-TRM-6.2-01) and its `iat`; no header is read for one. The payload is read as a step's is (Part 11
 * OBT-TRM-9-01) and as a part note's is (9-13 rule 1). One signing input has one header, so it has one of the two
 * digests, never both.
 */
async function signedOf(subtle, compact) {
  // A mandate version (Part 2 clause 11.2) is asked about by its bytes: its mandate digest (11.2-02), and no time.
  if (typeof compact === 'object' && compact !== null && compact.mandate instanceof Uint8Array) {
    return { digest: `obt-mandate:sha256:${bytesToB64url(await sha256(subtle, compact.mandate))}`, iat: null };
  }
  if (typeof compact !== 'string') return null;
  // A compact JWS, or its signing input (the header and the payload, no signature): an approval names a step digest,
  // which is over the signing input alone, and a decision point (Part 2 clause 11.4) holds a step before it is signed.
  const parts = compact.split('.');
  if (parts.length !== 3 && parts.length !== 2) return null;
  // A byte order mark is no JSON: the payload and the header are read as the step check and the part check read them.
  const json = (part) => { try { return parseIJson(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(b64urlToBytes(part))); } catch { return null; } };
  const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
  const payload = json(parts[1]);
  if (!isObject(payload)) return null;
  const hash = bytesToB64url(await sha256(subtle, enc.encode(`${parts[0]}.${parts[1]}`)));
  const header = json(parts[0]);
  if (isObject(header) && header.typ === PART_TYP) {
    // A part note has exactly the header of Part 11 OBT-TRM-8.8-05, as the part check holds it (9-13 rule 1): a thing
    // with this `typ` and another header is no step and no part note.
    if (Object.keys(header).sort().join(',') !== 'alg,typ' || header.alg !== 'ES256') return null;
    return { digest: `obt-part:sha256:${hash}`, iat: null };
  }
  if (!Number.isSafeInteger(payload.iat)) return null;
  return { digest: `sha256:${hash}`, iat: payload.iat };
}

/**
 * An ECDSA P-256 signature in DER (as WebAuthn gives it: SEQUENCE of two INTEGERs) as R then S, 32 bytes each; null
 * when it is not strict DER (a needless leading zero, a negative integer, a length that does not fit, bytes left over).
 */
export function derToRaw(der) {
  const read = (at) => {
    if (der[at] !== 0x02) return null;
    const len = der[at + 1];
    if (len < 1 || len > 33 || at + 2 + len > der.length) return null;
    let v = der.slice(at + 2, at + 2 + len);
    if (v[0] & 0x80) return null;
    if (v.length > 1 && v[0] === 0 && (v[1] & 0x80) === 0) return null;
    if (v.length === 33) { if (v[0] !== 0) return null; v = v.slice(1); }
    const out = new Uint8Array(32);
    out.set(v, 32 - v.length);
    return { v: out, next: at + 2 + len };
  };
  if (der[0] !== 0x30 || der[1] !== der.length - 2) return null;
  const r = read(2);
  if (!r) return null;
  const s = read(r.next);
  if (!s || s.next !== der.length) return null;
  return concat(r.v, s.v);
}

/**
 * OBT-PMT-12-07. `record`: { approval, authenticatorData, clientDataJSON, signature } in base64url (the approval as
 * its bytes), and `shown` (optional: the step digest, the part digest or the mandate digest, to the base64url of the bytes shown for it).
 * `step`: the deal step, or the part note, asked about, in compact form; or `{ mandate: <bytes> }` for a mandate
 * version (Part 2 clause 11.2). `publicKey`: the approver's registered public key, an EC P-256 JWK. `origin`: the
 * origin of the business's own software; `rpId`: its relying party id (by default the origin's host name, with no port).
 */
export async function checkApproval(record, step, { publicKey, origin, rpId, subtle = subtleOf() } = {}) {
  if (typeof record !== 'object' || record === null) return fail('bad_record', 'the record is not an object');
  let approvalRaw, authData, clientRaw, signature;
  try {
    approvalRaw = b64urlToBytes(record.approval);
    authData = b64urlToBytes(record.authenticatorData);
    clientRaw = b64urlToBytes(record.clientDataJSON);
    signature = b64urlToBytes(record.signature);
  } catch {
    return fail('bad_record', 'approval, authenticatorData, clientDataJSON and signature are base64url');
  }
  if (typeof origin !== 'string' || !origin) return fail('bad_record', 'no origin given');
  const rp = rpId ?? (() => { try { return new URL(origin).hostname; } catch { return ''; } })();
  if (!rp) return fail('bad_record', 'no relying party id');

  // (1) The approval bytes are the exact form of an object that meets 12-01.
  let approval;
  try { approval = parseIJson(new TextDecoder('utf-8', { fatal: true }).decode(approvalRaw)); } catch (e) {
    return fail('bad_approval', `the approval is not I-JSON: ${e instanceof Error ? e.message : String(e)}`);
  }
  const why = approvalProblem(approval);
  if (why) return fail('bad_approval', why);
  if (!sameBytes(approvalBytes(approval), approvalRaw)) return fail('bad_approval', 'the approval bytes are not its exact form (JCS, OBT-PMT-12-02)');

  // (5), (6) The step, the part note or the mandate version asked about is approved; a step, not before it was
  // signed. A part note and a mandate version have no `iat` to hold `time` against.
  const s = await signedOf(subtle, step);
  if (!s) return fail('bad_step', 'the step is not a compact JWS with an integer iat, no part note, and no { mandate: bytes }');
  const entry = approval.steps.find((e) => e.step === s.digest);
  if (!entry) return fail('step_not_approved', `the approval does not name ${s.digest}`);
  if (s.iat !== null && approval.time < s.iat) return fail('approved_before_step', `approved at ${approval.time}, before the step's iat ${s.iat}`);
  if (record.shown !== undefined) {
    const shown = record.shown?.[s.digest];
    if (shown !== undefined) {
      let bytes;
      try { bytes = b64urlToBytes(shown); } catch { return fail('bad_record', 'shown bytes are not base64url'); }
      if (`sha256:${bytesToB64url(await sha256(subtle, bytes))}` !== entry.shown) return fail('shown_mismatch', 'the bytes kept as shown are not the ones the approval names');
    }
  }

  // (2) The client data.
  let client;
  try { client = parseIJson(new TextDecoder('utf-8', { fatal: true }).decode(clientRaw)); } catch {
    return fail('bad_client_data', 'the client data JSON is not I-JSON');
  }
  if (typeof client !== 'object' || client === null || client.type !== 'webauthn.get') return fail('bad_client_data', 'its type is not webauthn.get');
  if (client.challenge !== bytesToB64url(await sha256(subtle, approvalRaw))) return fail('wrong_challenge', 'its challenge is not the SHA-256 of the approval bytes');
  if (client.origin !== origin) return fail('wrong_origin', `its origin is ${typeof client.origin === 'string' ? client.origin : 'not a text'}, not ${origin}`);
  if (client.crossOrigin !== undefined && client.crossOrigin !== false) return fail('cross_origin', 'it was made in another origin\'s frame');

  // (3) The authenticator data: the relying party, user present and user verified.
  if (authData.length < 37) return fail('bad_record', 'the authenticator data is shorter than 37 bytes');
  if (!sameBytes(authData.slice(0, 32), await sha256(subtle, enc.encode(rp)))) return fail('wrong_rp', `its RP ID hash is not that of ${rp}`);
  const flags = authData[32];
  if ((flags & 0x01) === 0 || (flags & 0x04) === 0) return fail('not_verified', 'the passkey did not say user present and user verified');

  // (4) The signature, ES256, over the authenticator data and the SHA-256 of the client data JSON.
  const raw = derToRaw(signature);
  if (!raw) return fail('bad_signature', 'the signature is not an ECDSA signature in DER');
  let key;
  try {
    if (publicKey?.kty !== 'EC' || publicKey?.crv !== 'P-256') throw new Error('not an EC P-256 key');
    key = await subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: publicKey.x, y: publicKey.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  } catch (e) {
    return fail('bad_record', `the public key: ${e instanceof Error ? e.message : String(e)}`);
  }
  const signed = concat(authData, await sha256(subtle, clientRaw));
  const good = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, signed);
  if (!good) return fail('bad_signature', 'the signature does not verify under the registered public key');
  return { ok: true, code: 'ok', detail: `approved at ${approval.time} with a passkey, user verified, for ${origin}` };
}
