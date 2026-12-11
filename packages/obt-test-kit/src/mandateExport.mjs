// A TEST MANDATE EXPORT: what a developer of an audit tool needs to try a replay (OBT Part 2 clause 11.3) on its own
// machine. One object in the form of an export, made from a test world:
//   - one mandate version of the test business (a closed set of rules in the form of Part 2 clause 11.2): the software
//     signs an accept alone up to a made-up limit and within a monthly total; above the limit the owner must consent;
//   - a TEST owner's passkey, made inside each call and thrown away: its public key is in the mandate, and its two
//     approvals (of the mandate version, and of the large accept) are in the export. No file holds its private key;
//   - two test deals with the test shop: a small accept (the check says yes) and a large one (the check says ask: it
//     is over the limit for one accept, and with the small one it takes the month over its total);
//   - the decision record as a hash chain, the kept steps, and the shop's got notes for the steps of the first deal.
// THE KIT WRITES NO CHECK OF ITS OWN: the answer of each check in the record is the answer of the reference checker's
// fixed check (`checkMandateStep`), as real software logs it. So the reference replay reads the export as `ok`.
// Everything is made up: the addresses are under `.example`, and the limits are stand-in numbers.
import { ecdsaDer } from './der.mjs';
import { checkerModule } from './checker.mjs';

/** The identifiers of the standard's own mandate form (Part 2 clause 11.2): not addresses of a test world. */
const CONTEXT = Object.freeze(['http://www.w3.org/ns/odrl.jsonld', 'https://openbusinesstrust.eu/ns/mandate/v0.jsonld']);
const PROFILE = 'https://openbusinesstrust.eu/ns/mandate/v0';
const TARGET = `${PROFILE}/terms#step`;
const currencyIri = (code) => `http://publications.europa.eu/resource/authority/currency/${code}`;
/** Where the test owner's passkey is registered: the test business's own software, under the reserved name `.example`. */
export const TEST_OWNER_ORIGIN = 'https://app.business.example';
export const TEST_OWNER_RP_ID = 'app.business.example';
/** The made-up rules of the test mandate: what the software signs alone, the monthly total, and the two prices of the test deals. */
export const TEST_MANDATE = Object.freeze({ currency: 'EUR', alone: '500.00', month: '1000.00', small: '120.00', large: '900.00' });

const enc = new TextEncoder();
const b64u = (bytes) => Buffer.from(bytes).toString('base64url');
const P256 = { name: 'ECDSA', namedCurve: 'P-256' };

/**
 * A test mandate export of a world. `parts`: what the world gives (its two key digests, its life, and its own
 * functions that sign): { keyDigest, shop: { keyDigest, holderJwk }, madeAt, endsAt, signStep, gotNote }.
 *   t            the time of the export, in seconds: every step and every entry is dated before it
 *   unapproved   true: the large accept is signed with NO approval of the owner (a replay says `breach`)
 */
export async function makeMandateExport(parts, { t, unapproved = false, random, subtle }) {
  const { keyDigest, shop, madeAt, endsAt, signStep, gotNote } = parts;
  const [{ checkMandate, checkMandateStep, payCommitmentOf, thumbprintUriOf }, rules] = await Promise.all([checkerModule('mandate'), checkerModule('mandate-rules')]);
  const sha256 = async (data) => new Uint8Array(await subtle.digest('SHA-256', typeof data === 'string' ? enc.encode(data) : data));
  const digestOf = async (data) => `sha256:${b64u(await sha256(data))}`;
  /** A time `seconds` before the export, and never before the world's start. */
  const before = (seconds) => Math.max(t - seconds, madeAt);

  // ---- the test owner: a passkey that lives for this call only ----
  // Its private key cannot be exported: it signs inside this call, and then nothing holds it.
  const passkey = await subtle.generateKey(P256, false, ['sign', 'verify']);
  const credentialId = b64u(random(16)); // one passkey has one credential id, in each of its approvals
  const jwk = await subtle.exportKey('jwk', passkey.publicKey);
  const publicKey = { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y };
  const approver = { uid: await thumbprintUriOf(publicKey, subtle), 'obt:method': 'passkey', 'obt:publicKey': publicKey, 'obt:origin': TEST_OWNER_ORIGIN, 'obt:rpId': TEST_OWNER_RP_ID };
  let counter = 0;
  /** An approval record (Part 2 clause 12): the owner's passkey approves what `names` names, at `time`. */
  const approve = async (names, time) => {
    const entries = [];
    for (const step of names) entries.push({ shown: await digestOf(`A TEST page of an OBT test world (not real): the owner is asked to approve ${step}`), step });
    entries.sort((x, y) => (x.step < y.step ? -1 : x.step > y.step ? 1 : 0));
    const bytes = enc.encode(`{"steps":[${entries.map((e) => `{"shown":"${e.shown}","step":"${e.step}"}`).join(',')}],"time":${time},"type":"obt-approval-1"}`);
    const client = enc.encode(JSON.stringify({ type: 'webauthn.get', challenge: b64u(await sha256(bytes)), origin: TEST_OWNER_ORIGIN }));
    counter += 1;
    // The authenticator data: the hash of the RP ID, the flags "user present" and "user verified", and a counter.
    const auth = Uint8Array.from([...(await sha256(TEST_OWNER_RP_ID)), 0x05, 0, 0, (counter >> 8) & 0xff, counter & 0xff]);
    const raw = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, passkey.privateKey, Uint8Array.from([...auth, ...(await sha256(client))])));
    return { record: { approval: b64u(bytes), credentialId, authenticatorData: b64u(auth), clientDataJSON: b64u(client), signature: b64u(ecdsaDer(raw)) }, digest: await digestOf(bytes) };
  };

  // ---- the mandate version: a closed set of rules in the form of Part 2 clause 11.2 ----
  // Its name: a random UUID of version 4 (RFC 9562), as the form asks.
  const id = random(16); id[6] = (id[6] & 0x0f) | 0x40; id[8] = (id[8] & 0x3f) | 0x80;
  const hex = Buffer.from(id).toString('hex');
  const uid = `urn:uuid:${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  const rule = (name, constraints, consenter) => ({
    uid: `${uid}#${name}`, target: TARGET, action: 'obt:sign',
    constraint: constraints.map(([constraint, leftOperand, operator, rightOperand, unit]) => ({ uid: `${uid}#${name}.${constraint}`, leftOperand, operator, rightOperand, ...(unit === undefined ? {} : { unit }) })),
    ...(consenter === undefined ? {} : { duty: [{ action: 'obtainConsent', consentingParty: consenter }] }),
  });
  const list = (values) => ({ '@list': values });
  const money = (amount) => ({ '@value': amount, '@type': 'xsd:decimal' });
  const iri = currencyIri(TEST_MANDATE.currency);
  const accept = ['kind', 'obt:stepKind', 'isAnyOf', list(['accept'])];
  const inCurrency = ['currency', 'obt:currency', 'isAnyOf', list([TEST_MANDATE.currency])];
  const mandateBytes = enc.encode(JSON.stringify({
    '@context': [...CONTEXT], '@type': 'obt:Mandate', uid, profile: PROFILE, conflict: 'prohibit', assigner: keyDigest,
    'obt:approvers': [approver], 'obt:approvalsNeeded': 1, 'obt:onSilence': 'decline',
    permission: [
      // What the software signs with no question: a request, a decline, a confirm.
      rule('free', [['kinds', 'obt:stepKind', 'isAnyOf', list(['request', 'decline', 'confirm'])]]),
      // An accept that the software signs alone: up to the limit, and within the monthly total.
      rule('alone', [accept, inCurrency, ['price', 'obt:amount', 'lteq', money(TEST_MANDATE.alone), iri], ['month', 'obt:monthTotal', 'lteq', money(TEST_MANDATE.month), iri]]),
      // Any other accept in that currency: only with the owner's consent.
      rule('with-the-owner', [accept, inCurrency], approver.uid),
    ],
  }));
  const version = await checkMandate(mandateBytes, { rules: rules.checkMandateData, subtle });
  if (!version.ok) throw new Error(`the kit's own test mandate is not in its form: ${version.code} ${version.detail}`);

  // ---- two test deals: the shop quotes, and the business accepts ----
  const termsOf = async (text) => ({ digest: await digestOf(text), media_type: 'text/plain' });
  const dealId = () => b64u(random(16));
  // The three made-up terms documents, as texts. A step names its document by the digest of its bytes.
  const quoteText = (amount) => `A TEST quote of an OBT test world (not real): test widgets for ${amount}.\n`;
  const texts = { request: 'A TEST request of an OBT test world (not real): 10 test widgets.\n', quote: quoteText(TEST_MANDATE.small), largeQuote: quoteText(TEST_MANDATE.large) };
  const quoteOf = async (deal, amount, iat, answers) => signStep({
    kind: 'quote', deal, ...(answers === undefined ? {} : { answers }), from: shop.keyDigest, to: keyDigest, terms: await termsOf(quoteText(amount)), terms_form: 'obt-text-1',
    amount, currency: TEST_MANDATE.currency, payment_days: 30, payment_methods: [{ means: 'bank_transfer' }], governing_law: 'PT', until: Math.min(iat + 7 * 86400, endsAt), iat,
  }, { by: 'shop' });
  const first = dealId(); const second = dealId();
  const request = await signStep({ kind: 'request', deal: first, from: keyDigest, to: shop.keyDigest, terms: await termsOf(texts.request), terms_form: 'obt-text-1', iat: before(480) });
  const quote = await quoteOf(first, TEST_MANDATE.small, before(420), request.digest);
  const smallAccept = await signStep({ kind: 'accept', deal: first, answers: quote.digest, from: keyDigest, to: shop.keyDigest, iat: before(360) });
  const largeQuote = await quoteOf(second, TEST_MANDATE.large, before(240));
  const largeAccept = await signStep({ kind: 'accept', deal: second, answers: largeQuote.digest, from: keyDigest, to: shop.keyDigest, iat: before(120) });

  // ---- the decision record: for each step that the business signs, the check, an approval when the check asks, the signature ----
  const mandateApproval = await approve([version.digest], before(600));
  const entries = [{ at: before(540), event: 'mandate', mandate: version.digest }];
  const approvals = [mandateApproval.record];
  const history = []; // the steps that commit the business to pay, as the fixed check reads them for a total (11.2-22)
  const sign = async (step, answered, { checkedAt, approvedAt, signedAt }) => {
    // The reference checker's own fixed check gives the answer that the software logs.
    // The fixed check reads a step's MEMBERS (one flat object), as the replay gives them to it.
    const got = checkMandateStep(version.mandate, { step: step.members, signer: 'own', ...(answered === undefined ? {} : { answered: answered.members }), time: checkedAt, quotes: [], history: [...history], outside: {} });
    if (got.answer === 'no') throw new Error(`the kit's own test mandate refuses its own test step (${step.members.kind})`);
    entries.push({ at: checkedAt, event: 'checked', step: step.digest, mandate: version.digest, answer: got.answer, because: got.because, ...(got.consent === undefined ? {} : { consent: got.consent }) });
    const pays = payCommitmentOf(step.members, answered?.members);
    if (pays.pays) history.push({ time: checkedAt, amount: pays.amount, currency: pays.currency });
    if (got.answer === 'ask' && !unapproved) {
      const approval = await approve([step.digest], approvedAt);
      approvals.push(approval.record);
      entries.push({ at: approvedAt, event: 'approved', step: step.digest, approval: approval.digest });
    }
    entries.push({ at: signedAt, event: 'signed', step: step.digest });
    return got.answer;
  };
  const answers = {
    request: await sign(request, undefined, { checkedAt: before(480), signedAt: before(479) }),
    accept: await sign(smallAccept, quote, { checkedAt: before(360), signedAt: before(359) }),
    largeAccept: await sign(largeAccept, largeQuote, { checkedAt: before(120), approvedAt: before(60), signedAt: before(30) }),
  };
  // Each entry is one line of JSON; from the second, `prev` is the digest of the bytes of the entry before it.
  const record = []; let prev = null;
  for (const [i, e] of entries.entries()) {
    const text = JSON.stringify({ seq: i + 1, ...(i > 0 ? { prev } : {}), ...e });
    prev = await digestOf(text);
    record.push(text);
  }
  // ---- the kept steps (each with the time that the business sent or got it), and the shop's notes for the first deal ----
  const kept = [
    { step: request.compact, at: before(478) }, { step: quote.compact, at: before(415) }, { step: smallAccept.compact, at: before(358) },
    { step: largeQuote.compact, at: before(235) }, { step: largeAccept.compact, at: before(29) },
  ];
  const notes = [await gotNote(request, { by: 'shop', at: new Date(before(477) * 1000) }), await gotNote(smallAccept, { by: 'shop', at: new Date(before(357) * 1000) })];
  // What a READER holds of the shop after its own check of the shop's Business Key, as data (it can be kept in a
  // file): its name, its public key, and the two ends of its life.
  const shopSigner = { keyDigest: shop.keyDigest, publicKey: { ...shop.holderJwk }, nbf: madeAt, exp: endsAt };
  return {
    export: { type: 'obt-mandate-export-1', mandates: [b64u(mandateBytes)], approvals, kept, notes, record, timestamps: [] },
    // The reader's hook of the replay: the shop's key for a note that the shop's holder key signed, at a time in the
    // life of that key (`at` left out: any time). No key for any other signer.
    signerOf: (payload, at) => (payload !== null && typeof payload === 'object' && payload.from === shop.keyDigest && payload.permit === undefined
      && (at === undefined || (Number.isSafeInteger(at) && at >= madeAt && at < endsAt)) ? { keyDigest: shopSigner.keyDigest, publicKey: { ...shopSigner.publicKey }, exp: shopSigner.exp } : undefined),
    shopSigner,
    mandate: { digest: version.digest, uid }, approver: { uid: approver.uid, publicKey: { ...publicKey }, origin: TEST_OWNER_ORIGIN, rpId: TEST_OWNER_RP_ID },
    steps: { request, quote, accept: smallAccept, largeQuote, largeAccept }, texts, answers,
  };
}
