// The test issuer list of the OBT issuer test (OBT Part 6 OBT-CHK-7.5-02): "The runner checks with a test issuer
// list that names that authority for that issuer and kind, in the form of [5] clause 4."
// The runner makes one list for one run: one issuer, one service (receipts, or Business Keys with the facts that the
// issuer asks to be listed for, 7.5-06), the issuer's own test certification authority, and the package's test standby
// key (7.5-09, testStandbyKey.mjs) as the list's OBT standby key. It signs the list with a key that it makes for that
// run and drops after it, and reads the list with the reference checker's own reader, so the trust anchors of the test
// come out of the same code as the ones of a real check. The list is never published, and it is no list of OBT: its
// operator is "OBT issuer test runner".
import { ISSUER_LIST_ADDRESS, ISSUER_LIST_FACTS, ISSUER_LIST_SERVICE_TYPES, ISSUER_LIST_TYPE, readIssuerList, trustAnchorsAt } from '@openbusinesstrust/checker/issuer-list';
import { X509Certificate } from 'node:crypto';
import { selfSignedCertificate } from './der.mjs';
import { standbyKeyBytes } from './testStandbyKey.mjs';

/** The name of the operator of a test list: the one organization of its certificate, and its SchemeOperatorName. */
export const TEST_LIST_OPERATOR = 'OBT issuer test runner';
const text = new TextEncoder();
const b64 = (bytes) => Buffer.from(bytes).toString('base64');
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const en = (value) => [{ lang: 'en', value }];
const uri = (uriValue) => ({ lang: 'en', uriValue });
/** A time to the second, as the list writes it: `YYYY-MM-DDTHH:MM:SSZ`. */
const second = (date) => `${date.toISOString().slice(0, 19)}Z`;
const DAY = 86400000;
/**
 * The time from which the list names the service as granted: the start of the test authority's certificate (its
 * notBefore), and never after the list's own time. The issuer's receipts are stamped before the run, and a checker
 * that reads the list itself checks a receipt's chain against the authorities granted at its stamp's time (Part 3
 * OBT-RCP-10-04, Part 5 OBT-REG-5-05): a list that grants the service only from the run's second vouches for no
 * receipt of the test. The checker skips an anchor at a time outside its certificate anyway, so the list vouches for no
 * more than one set of anchors of now would. The status is dated before the list that states it, which Part 5
 * OBT-REG-6-04 forbids a list operator: this list is the runner's own, read by no one else, and only for this run. An
 * authority that is no certificate gives the list's own time, and the checker's reader refuses the list for it.
 */
const grantedFrom = (authority, issued) => {
  let from;
  try { from = new Date(new X509Certificate(Buffer.from(authority)).validFrom); } catch { return issued; }
  if (Number.isNaN(from.getTime()) || from > issued) return issued;
  return new Date(Math.floor(from.getTime() / 1000) * 1000);
};
/** The kinds of credential of the test (OBT Part 6 7.5): receipts, and Business Keys. */
export const TEST_KINDS = Object.freeze(['receipt', 'key']);
const SERVICE_NAMES = Object.freeze({ receipt: 'Compliance Receipts (a test)', key: 'Business Keys (a test)' });
/**
 * The facts that a Business Key service names: 1 or more of ISSUER_LIST_FACTS, each once (Part 5 Table 3, `OBTFacts`).
 */
const isFacts = (facts) => Array.isArray(facts) && facts.length > 0 && facts.every((f) => ISSUER_LIST_FACTS.includes(f)) && new Set(facts).size === facts.length;

/**
 * Makes the test issuer list of one run: `{ jws, anchor }`. `issuer` is `{ name, organizationIdentifier }`,
 * `authority` the DER certificate of the issuer's test certification authority, `territory` the State of the test
 * (the governing State of the set), `now` the time of the run. The list is issued at `now` (to the second), names
 * the service as granted from the start of the authority's certificate (no later than that second), names the test
 * standby key (TEST_STANDBY_KEY) as the OBT standby key, and is due again a day later. `anchor` is the certificate of
 * the key that signed it; the key is not kept. An issuer reads this list to make its standby certificate for the test
 * (makeStandbyCertificate of `@openbusinesstrust/checker/standby`, with testIssuerList). `kind` is `receipt` (the
 * default) or `key`; for `key`, `facts` are the facts that the service names (OBT Part 6 OBT-CHK-7.5-06), and for
 * `receipt` there are none.
 */
export async function makeTestIssuerList({ issuer, authority, sealPolicies, territory, now, kind = 'receipt', facts, subtle = globalThis.crypto.subtle }) {
  if (!TEST_KINDS.includes(kind)) throw new TypeError(`makeTestIssuerList: kind is ${TEST_KINDS.join(' or ')}`);
  if (kind === 'key' ? !isFacts(facts) : facts !== undefined) throw new TypeError('makeTestIssuerList: facts are 1 or more names of ISSUER_LIST_FACTS, each once, for the kind key, and none for receipts');
  if (!Array.isArray(sealPolicies) || sealPolicies.length === 0 || !sealPolicies.every((oid) => typeof oid === 'string')) throw new TypeError('makeTestIssuerList: sealPolicies is the list of the certificate policy OIDs of the issuer\'s seal certificates');
  if (typeof issuer?.name !== 'string' || issuer.name === '' || typeof issuer.organizationIdentifier !== 'string' || issuer.organizationIdentifier === '') throw new TypeError('makeTestIssuerList: issuer is { name, organizationIdentifier }');
  if (!(authority instanceof Uint8Array) || authority.length === 0) throw new TypeError('makeTestIssuerList: authority is the DER certificate of the test authority');
  if (typeof territory !== 'string' || !/^[A-Z]{2}$/.test(territory)) throw new TypeError('makeTestIssuerList: territory is a country code');
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new TypeError('makeTestIssuerList: now is a Date');
  const issued = new Date(Math.floor(now.getTime() / 1000) * 1000);
  const keys = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
  const anchor = await selfSignedCertificate({
    keys, subject: { country: territory, organization: TEST_LIST_OPERATOR, commonName: 'OBT issuer test list (a test, never published)' },
    notBefore: new Date(issued.getTime() - DAY), notAfter: new Date(issued.getTime() + 2 * DAY), subtle,
  });
  const postal = [{ lang: 'en', StreetAddress: 'No address: a test list', Locality: 'None', PostalCode: '0000', Country: territory }];
  const list = { LoTE: {
    ListAndSchemeInformation: {
      LoTEVersionIdentifier: 1, LoTESequenceNumber: 1, LoTEType: ISSUER_LIST_TYPE,
      SchemeOperatorName: en(TEST_LIST_OPERATOR),
      SchemeOperatorAddress: { SchemeOperatorPostalAddress: postal, SchemeOperatorElectronicAddress: [uri('mailto:runner@issuer-test.example'), uri('https://issuer-test.example/')] },
      // The reader takes one name of a list (Part 5): the list says that it is a test by its operator and its
      // addresses.
      SchemeName: en(`${territory}:OBT issuer list`),
      SchemeInformationURI: [uri('https://openbusinesstrust.eu/spec/part-6'), uri('https://openbusinesstrust.eu/lists/archive/')],
      StatusDeterminationApproach: `${ISSUER_LIST_TYPE}/StatusDetn`,
      SchemeTypeCommunityRules: [uri(`${ISSUER_LIST_TYPE}/schemerules`)],
      SchemeTerritory: territory,
      PolicyOrLegalNotice: [{ LoTEPolicy: uri('https://openbusinesstrust.eu/spec/part-9#clause-12') }],
      HistoricalInformationPeriod: 65535,
      ListIssueDateTime: second(issued), NextUpdate: second(new Date(issued.getTime() + DAY)),
      DistributionPoints: [ISSUER_LIST_ADDRESS],
      // Part 5 Table 1: the OBT standby key. In a test list, the package's test standby key (OBT-CHK-7.5-09).
      SchemeExtensions: [{ OBTStandbyKey: b64(standbyKeyBytes()) }],
    },
    TrustedEntitiesList: [{
      TrustedEntityInformation: {
        TEName: en(issuer.name), TETradeName: en(issuer.organizationIdentifier),
        TEAddress: { TEPostalAddress: postal, TEElectronicAddress: [uri('mailto:issuer@issuer-test.example'), uri('https://issuer-test.example/')] },
        TEInformationURI: [uri('https://issuer-test.example/terms'), uri('https://issuer-test.example/obt-issuer-test-report.jws')],
      },
      TrustedEntityServices: [{ ServiceInformation: {
        ServiceTypeIdentifier: ISSUER_LIST_SERVICE_TYPES[kind], ServiceName: en(SERVICE_NAMES[kind]),
        ServiceDigitalIdentity: { X509Certificates: [{ val: b64(authority) }] },
        ServiceStatus: 'https://openbusinesstrust.eu/ns/lote/v0/SvcStatus/granted', StatusStartingTime: second(grantedFrom(authority, issued)),
        // Part 5 Table 3: the certificate policies of the issuer's seal certificates (Part 3 OBT-RCP-10-08), and for a
        // Business Key service the facts that it names after them (Part 1 OBT-KEY-10-01).
        ServiceInformationExtensions: kind === 'key' ? [{ OBTSealPolicies: [...sealPolicies] }, { OBTFacts: [...facts] }] : [{ OBTSealPolicies: [...sealPolicies] }],
      } }],
    }],
  } };
  const input = `${b64url(text.encode(JSON.stringify({ alg: 'ES256', iat: issued.getTime() / 1000, x5c: [b64(anchor)] })))}.${b64url(text.encode(JSON.stringify(list)))}`;
  const signature = new Uint8Array(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, text.encode(input)));
  return { jws: `${input}.${b64url(signature)}`, anchor };
}

/**
 * The test issuer list of one run, as the reference checker's reader read it: the `list` that `checkReceipt` and
 * `checkKey` take as their option `issuerList` (the checker then takes every anchor from it itself, Part 6 clause
 * 5.5). `kind` and `facts` as makeTestIssuerList takes them. It throws when the checker's reader refuses the list: then
 * the issuer's name, its organization identifier or its authority's certificate is not one that an issuer list takes,
 * and the message says the reader's code and its detail. It throws too when the list names no anchor for the kind at
 * `now`.
 */
export async function testIssuerList({ issuer, authority, sealPolicies, territory, now, kind = 'receipt', facts, subtle = globalThis.crypto.subtle }) {
  const { jws, anchor } = await makeTestIssuerList({ issuer, authority, sealPolicies, territory, now, kind, facts, subtle });
  const read = await readIssuerList(jws, { anchor, fetchedFrom: ISSUER_LIST_ADDRESS, now, subtle });
  if (!read.ok) throw new Error(`the test issuer list is refused (${read.code}, ${read.rule}): ${read.detail}. The issuer's name, its organization identifier or its test authority's certificate is not one that an issuer list takes`);
  const anchors = trustAnchorsAt(read.list, now, kind, now);
  if (anchors.trustAnchors.length !== 1 || anchors.trustAnchorIssuers[0]?.length !== 1 || anchors.trustAnchorIssuers[0][0] !== issuer.organizationIdentifier) throw new Error('the test issuer list names no authority for the issuer at the time of the run');
  return read.list;
}
/**
 * The trust anchors of one run, out of the test issuer list (testIssuerList): `{ trustAnchors, trustAnchorIssuers,
 * trustAnchorPolicies }` (and for the kind `key`, `trustAnchorFacts`), the anchors of `now`, for a checker that takes
 * one set of anchors. It throws as testIssuerList does.
 */
export async function testTrustAnchors(options) {
  return trustAnchorsAt(await testIssuerList(options), options.now, options.kind ?? 'receipt', options.now);
}
