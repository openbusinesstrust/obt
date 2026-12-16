// The broken copies and the valid variants of the example Business Key (OBT Part 1, obt-part1-business-key.md), in ONE
// place: make-vectors.mjs turns them into vectors.json, and the rules package's test runs them through the key check.
// Each case is [name, mutate]: mutate breaks a copy of the example in ONE way, so that exactly one rule refuses it (the
// rule in its name; OBT-CHK-6.5-02), for the reason cases-expected.json names (its first failure). Each valid variant is
// [name, mutate]: the check must accept it. The issued cases are the issuer's own check of its full claims (Annex A.1):
// a key a holder may show with these members hidden, which no issuer may issue so.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// The example as signed is in two levels (Part 0 clause 9.1): the registered and ETSI TS 119 472-1 names at the top,
// OBT's own members in `obt`. A case mutates the MEMBERS, as one flat object, as the text names them; asSigned puts a
// case back in the two levels for the check and the vectors. A level case (levelCases) breaks the levels themselves.
const signedBase = JSON.parse(readFileSync(join(here, 'example-claims.json'), 'utf8'));
/**
 * The names of the top level; every other member is OBT's own, a member of `obt`. `_sd_alg` and `_sd` are names of
 * SD-JWT, at the top level as signed: a case that leaves one in the processed claims leaves it there.
 */
export const TOP = Object.freeze(['iss', 'iss_reg_id', 'vct', 'vct#integrity', 'iat', 'nbf', 'exp', 'cnf', 'status', '_sd_alg', '_sd']);
/** A case's flat members in their two levels. A name the document does not define goes in `obt` (an own name). */
export const asSigned = (flat) => {
  const top = {};
  const own = {};
  for (const [k, v] of Object.entries(flat)) (TOP.includes(k) ? top : own)[k] = v;
  return { ...top, obt: own };
};
export const base = (() => { const { obt, ...top } = signedBase; return { ...top, ...obt }; })();
export const clone = () => structuredClone(base);
/** The example as signed, for a level case. */
export const cloneSigned = () => structuredClone(signedBase);
/** No member set to undefined survives into the claims. */
export const clean = (o) => JSON.parse(JSON.stringify(o));

const DAY = 86_400;
const ISSUER = 'VATPT-000000000';
/** One check's evidence (5.6): its kind, its checker and the blinded digest of the record the issuer keeps. */
const ev = (kind, digest, by = ISSUER) => ({ type: `https://openbusinesstrust.eu/evidence/${kind}/v0`, by, proof_digest: `blinded-sha256:${digest}` });
const REGISTER = ev('business-register', 'wegWQzj1n817f7ra_h52_mRrbC8_q1rueEOF_GFey_k');
const LEI_CHECK = ev('lei', 'xmFjfvRC4v89oIkjZZL4X9wwe6MvUG_Rk3EmHDYBeag');
const LEDGER = ev('ledger', 'MtxVP_JFQ3WWVHth_EhQcS2QazKh4dU_78wDShl7BBQ');
const entry = (as_of, source, evidence) => ({ as_of, source, evidence: { ...evidence } });

// A company of the example's country (made up): its register's data through BRIS, its EUID as the Portuguese register
// writes it (PTIRNMJ and the NIPC, Regulamento do Registo Comercial Art. 8.º n.º 8), and an LEI with right check digits.
const LEI = '9845000EXAMPLE0KEY61';
const company = (c) => {
  Object.assign(c.business, { legal_form: 'company', name: 'Exemplo Comércio, Lda.', tax_id: 'PT500000001', vat_id: 'PT500000001', euid: 'PTIRNMJ.500000001', lei: LEI });
  for (const k of ['business.legal_form', 'business.name', 'business.euid']) c.checked[k] = entry('2027-01-10', 'BRIS', REGISTER);
  c.checked['business.lei'] = entry('2027-01-09', 'GLEIF', LEI_CHECK);
  delete c.facts.holder_identity_assurance;
  delete c.checked['facts.holder_identity_assurance'];
};
// The volume fact the business chose to show: 2026's invoices reached at least 50 000 euro, from the issuer's ledger.
const volume = (c) => {
  Object.assign(c.facts, { invoiced_net_at_least_eur: 50000, volume_period: '2026' });
  c.checked['facts.invoiced_net_at_least_eur'] = entry('2027-01-05', 'issuer_ledger', LEDGER);
  c.checked['facts.volume_period'] = entry('2027-01-05', 'issuer_ledger', LEDGER);
};
// A company of another State, its identity read through BRIS only: no national source of its country exists yet (no
// annex), so no national fact, and no VAT number.
const abroad = (c, business) => {
  c.business = { legal_form: 'company', ...business };
  c.checked = {};
  for (const k of ['business.country', 'business.legal_form', 'business.name', 'business.tax_id']) c.checked[k] = entry('2027-01-10', 'BRIS', REGISTER);
  delete c.facts.vat_number_valid;
  for (const k of ['vat_scheme', 'activity_registered_at_least_years', 'tax_portal_access_proven']) delete c.facts[k];
  c.checked['facts.holder_identity_assurance'] = entry('2027-01-08', 'issuer_kyc', ev('kyc', '_thh69UsTZkHjlIgI1gJw0opZAidf05P5MH3p6Hzojk'));
};
// A company of a State with no annex for keys (OBT-KEY-4-10; made up): no source checks its tax number, so its key
// carries none. It stands on its register's data through BRIS (its name and its EUID, as the German register writes
// one: the register's code, a full stop, the court register number), its LEI and its VAT number through VIES.
const noAnnex = (c) => {
  abroad(c, { country: 'DE', name: 'Beispiel GmbH', vat_id: 'DE123456789', euid: 'DEK1101R.HRB000001', lei: LEI });
  delete c.checked['business.tax_id'];
  c.checked['business.euid'] = entry('2027-01-10', 'BRIS', REGISTER);
  c.checked['business.lei'] = entry('2027-01-09', 'GLEIF', LEI_CHECK);
  c.facts.vat_number_valid = true;
  c.checked['business.vat_id'] = structuredClone(base.checked['business.vat_id']);
  c.checked['facts.vat_number_valid'] = structuredClone(base.checked['facts.vat_number_valid']);
};
/** The holder hides a disclosable member: it and its checked entry are absent (OBT-KEY-6.2-01, 6.2-04). */
const hide = (c, path) => {
  const [group, member] = path.split('.');
  delete c[group][member];
  delete c.checked[path];
};

export const cases = [
  // The schema (Annex A.1).
  ['a member the spec does not define (OBT-KEY-5.1-02)', (c) => { c.score = 87; }],
  ['a check dated in another form (OBT-KEY-5.1-01)', (c) => { c.checked['facts.vat_scheme'].as_of = '10/01/2027'; }],
  ['a check with no date (OBT-KEY-5.5-02)', (c) => { delete c.checked['facts.vat_scheme'].as_of; }],
  ['a check with no source (OBT-KEY-5.5-04)', (c) => { delete c.checked['facts.vat_scheme'].source; }],
  ['an issuer that is not an origin (OBT-KEY-5.2-01)', (c) => { c.iss = 'https://issuer.example/keys'; }],
  ['an issuer registration number in lower case, its checks left as they are (OBT-KEY-5.2-01)', (c) => { c.iss_reg_id = 'vatpt-000000000'; }],
  ['a key with no nbf (OBT-KEY-5.2-03)', (c) => { delete c.nbf; }],
  ['an iat past the largest exact JSON integer, so also past the year 9999 (OBT-KEY-5.1-04)', (c) => { c.iat = 2 ** 53; }],
  ['an issuer registration number in another form than VAT (OBT-KEY-5.2-01)', (c) => { c.iss_reg_id = 'NTRPT-000000000'; for (const e of Object.values(c.checked)) e.evidence.by = 'NTRPT-000000000'; }],
  ['the receipt\'s type, not the key\'s (OBT-KEY-5.2-02)', (c) => { c.vct = 'https://openbusinesstrust.eu/vct/receipt/v0'; }],
  ['a type integrity in another form (OBT-KEY-5.2-02)', (c) => { c['vct#integrity'] = 'sha384-' + 'A'.repeat(64); }],
  ['a holder key on another curve (OBT-KEY-5.2-05)', (c) => { c.cnf.jwk.crv = 'P-384'; }],
  ['a holder key with a member other than kty, crv, x and y (OBT-KEY-5.2-05)', (c) => { c.cnf.jwk.kid = 'holder-1'; }],
  ['a status list entry with a member the spec does not define (OBT-KEY-5.2-06)', (c) => { c.status.status_list.bits = 1; }],
  ['a cancel id with a leading zero (OBT-KEY-5.2-07)', (c) => { c.rev_id = `0${c.rev_id}`; }],
  ['Greece written EL in business.country (OBT-KEY-5.3-01)', (c) => { c.business.country = 'EL'; }],
  ['a country ISO 3166-1 does not have (OBT-KEY-5.3-01)', (c) => { c.business.country = 'ZZ'; }],
  ['a legal form the spec does not list (OBT-KEY-5.3-02)', (c) => { c.business.legal_form = 'ltd'; }],
  ['a name with a control character (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta\u0007Costa'; }],
  ['a name that turns the reading direction (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta ‮Costa'; }],
  ['a name that ends in a space (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta Costa (not real) '; }],
  ['a name that ends in an ideographic space (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta Costa (not real)\u3000'; }],
  ['a name with the Arabic letter mark, which turns the reading direction (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta\u061cCosta'; }],
  ['a name of 201 characters (OBT-KEY-5.3-03)', (c) => { c.business.name = `Marta ${'a'.repeat(195)}`; }],
  ['a tax identifier with spaces (OBT-KEY-4-04)', (c) => { c.business.tax_id = 'PT 123 456 780'; }],
  ['a tax identifier with a line feed at its end (OBT-KEY-4-04)', (c) => { c.business.tax_id = 'PT123456780\n'; }],
  ['a Greek VAT number written GR, not EL (OBT-KEY-4-04)', (c) => { c.business.vat_id = 'GR999999999'; }],
  ['a VAT number with a prefix VIES does not know (OBT-KEY-4-04)', (c) => { c.business.vat_id = 'US123456789'; }],
  ['a tax identifier in lower case (OBT-KEY-4-04)', (c) => { c.business.tax_id = 'pt123456780'; }],
  ['an LEI in lower case (OBT-KEY-4-04)', (c) => { company(c); c.business.lei = LEI.toLowerCase(); }],
  ['an EUID with its country in lower case (OBT-KEY-4-04)', (c) => { company(c); c.business.euid = 'ptIRNMJ.500000001'; }],
  ['a legal form in another case, with an EUID (OBT-KEY-5.3-02)', (c) => { company(c); c.business.legal_form = 'Company'; }],
  ['an issue time with a fraction of a second (OBT-KEY-5.1-01)', (c) => { c.iat += 0.5; }],
  ['an EUID with spaces (OBT-KEY-4-04)', (c) => { company(c); c.business.euid = 'PTIRNMJ 500000001'; }],
  ['a customer number of the issuer (OBT-KEY-4-06)', (c) => { c.business.customer_number = 'C-0042'; }],
  ['a fact stated as false (OBT-KEY-5.4-01)', (c) => { c.facts.vat_number_valid = false; }],
  ['a VAT scheme the spec does not list (OBT-KEY-5.4-02)', (c) => { c.facts.vat_scheme = 'reduced'; }],
  ['an activity band the spec does not list (OBT-KEY-5.4-03)', (c) => { c.facts.activity_registered_at_least_years = 2; }],
  ['an identity checked at a level below substantial (OBT-KEY-5.4-04)', (c) => { c.facts.holder_identity_assurance = 'low'; }],
  ['portal access stated as a word (OBT-KEY-5.4-05)', (c) => { c.facts.tax_portal_access_proven = 'yes'; }],
  ['a turnover figure, not a band (OBT-KEY-5.4-06)', (c) => { volume(c); c.facts.invoiced_net_at_least_eur = 61234; }],
  ['a volume year written another way (OBT-KEY-5.4-07)', (c) => { volume(c); c.facts.volume_period = '2026-12'; }],
  ['a fact Annex A.3 does not list: a risk band (OBT-KEY-5.4-08)', (c) => { c.facts.risk_band = 'low'; }],
  ['a source the spec does not list (OBT-KEY-5.5-04)', (c) => { c.checked['facts.vat_scheme'].source = 'a_friend'; }],
  ['a check with no evidence (OBT-KEY-5.5-05)', (c) => { delete c.checked['facts.vat_scheme'].evidence; }],
  ['evidence of a kind the spec does not list (OBT-KEY-5.5-05)', (c) => { c.checked['facts.vat_scheme'].evidence.type = 'https://openbusinesstrust.eu/evidence/phone-call/v0'; }],
  ['evidence with an address to fetch (OBT-KEY-5.6-01)', (c) => { c.checked['facts.vat_number_valid'].evidence.reference = 'https://issuer.example/proof/1'; }],
  ['evidence with the time of its check (OBT-KEY-5.6-01)', (c) => { c.checked['facts.vat_number_valid'].evidence.time = '2027-01-10T09:12:04Z'; }],
  ['an attested check, whose attestation is an address per check (OBT-KEY-5.6-03)', (c) => { c.checked['facts.vat_scheme'].evidence.provenance = { kind: 'tee_attested' }; }],
  ['a proof digest that is not blinded (OBT-KEY-5.6-04)', (c) => { c.checked['facts.vat_scheme'].evidence.proof_digest = 'sha256:HdPvDmm2o68TipxzBR5OhtRG06fmI2zVsaSFa6FJMxA'; }],
  ['a country block no annex defines for keys (OBT-KEY-5.7-01)', (c) => { c.pt = { cae: '62010' }; }],
  // The frame.
  ['a check dated on a day that does not exist (OBT-KEY-5.1-04)', (c) => { c.checked['facts.holder_identity_assurance'].as_of = '2026-02-29'; }],
  // The schema bounds a date (Annex A.1), and a copy that the schema refuses breaks one member: iat alone.
  ['an issue time after the year 9999 (OBT-KEY-5.1-04)', (c) => { c.iat = 253_402_300_800; }],
  ['a start after the year 9999 (OBT-KEY-5.1-04)', (c) => { c.nbf = 253_402_300_800; }],
  ['an end after the year 9999 (OBT-KEY-5.1-04)', (c) => { c.exp = 253_402_300_800; }],
  ['nbf differs from iat (OBT-KEY-5.2-03)', (c) => { c.nbf = c.iat + 60; }],
  ['exp more than 366 days after iat (OBT-KEY-5.2-04)', (c) => { c.exp = c.iat + 367 * DAY; }],
  ['exp not after iat (OBT-KEY-5.2-04)', (c) => { c.exp = c.iat; }],
  ['a cancel id of more than 64 bits (OBT-KEY-5.2-07)', (c) => { c.rev_id = '99999999999999999999'; }],
  // `business`.
  ['a tax identifier of another country (OBT-KEY-5.3-01)', (c) => { c.business.tax_id = 'ESB12345678'; }],
  ['a name not in Unicode NFC (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta Costa Gonçalves'; }],
  ['a name that is one zero-width joiner (OBT-KEY-5.3-03)', (c) => { c.business.name = '\u200d'; }],
  ['a name that is a Hangul filler, which shows nothing (OBT-KEY-5.3-03)', (c) => { c.business.name = '\u3164'; }],
  ['a name with the combining grapheme joiner, which shows nothing (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Mar\u034fta Costa'; }],
  ['a name that ends in a zero-width non-joiner (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta Costa (not real)\u200c'; }],
  ['a name with two joiners side by side (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta\u200c\u200dCosta'; }],
  ['a name with an invisible tag character, a way to hide words an AI agent reads (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta Costa (not real)\u{e0041}\u{e0042}'; }],
  ['a VAT number without the fact that VIES confirmed it (OBT-KEY-5.3-05)', (c) => { delete c.facts.vat_number_valid; delete c.checked['facts.vat_number_valid']; }],
  ['an EUID for a sole trader (OBT-KEY-5.3-06)', (c) => { c.business.euid = 'PTIRNMJ.123456780'; c.checked['business.euid'] = entry('2027-01-10', 'BRIS', REGISTER); }],
  ['an EUID of another country\'s register (OBT-KEY-5.3-06)', (c) => { company(c); c.business.euid = 'DEK1101R.HRB123456'; }],
  ['a Portuguese company\'s EUID that names another NIPC than its own (OBT-PT-6-02)', (c) => { company(c); c.business.euid = 'PTIRNMJ.500000002'; }],
  ['a Portuguese company\'s EUID in another form than PTIRNMJ and its NIPC (OBT-PT-6-02)', (c) => { company(c); c.business.euid = 'PTIRNMJ.5000000011'; }],
  ['an LEI with wrong check digits (OBT-KEY-5.3-07)', (c) => { company(c); c.business.lei = '9845000EXAMPLE0KEY62'; }],
  // `facts`.
  ['a volume fact without its year (OBT-KEY-5.4-07)', (c) => { volume(c); hide(c, 'facts.volume_period'); }],
  ['a volume year that has not closed (OBT-KEY-5.4-07)', (c) => { volume(c); c.facts.volume_period = '2027'; }],
  // `checked`.
  ['a stated member with no checked entry (OBT-KEY-5.5-01)', (c) => { delete c.checked['business.legal_form']; }],
  ['the name disclosed without its checked entry (OBT-KEY-5.5-01)', (c) => { delete c.checked['business.name']; }],
  ['a checked entry for a member the key does not state (OBT-KEY-5.5-01)', (c) => { c.checked['business.lei'] = entry('2027-01-10', 'GLEIF', LEI_CHECK); }],
  ['a VIES check two days before the day of iat (OBT-KEY-5.5-02)', (c) => { c.checked['facts.vat_number_valid'].as_of = '2027-01-08'; }],
  ['a tax registration read 31 days before the day of iat (OBT-KEY-5.5-02)', (c) => { c.checked['facts.vat_scheme'].as_of = '2026-12-10'; }],
  ['a portal login 91 days before the day of iat (OBT-KEY-5.5-02)', (c) => { c.checked['facts.tax_portal_access_proven'].as_of = '2026-10-11'; }],
  ['an identity check 366 days before the day of iat (OBT-KEY-5.5-02)', (c) => { c.checked['facts.holder_identity_assurance'].as_of = '2026-01-09'; }],
  ['a check dated after the day of iat (OBT-KEY-5.5-02)', (c) => { c.checked['facts.vat_scheme'].as_of = '2027-01-11'; }],
  ['a volume counted before its year closed (OBT-KEY-5.5-02)', (c) => { volume(c); for (const k of ['facts.invoiced_net_at_least_eur', 'facts.volume_period']) c.checked[k].as_of = '2026-12-30'; }],
  ['a VAT number confirmed by the tax authority, not VIES (OBT-KEY-5.5-04)', (c) => { c.checked['facts.vat_number_valid'].source = 'PT-AT'; }],
  ['a Portuguese company whose form comes from the tax authority, not its register (Part 7 OBT-PT-6-03)', (c) => {
    const fromTheTaxPortal = structuredClone(c.checked['business.legal_form']);
    company(c);
    c.checked['business.legal_form'] = fromTheTaxPortal;
  }],
  ['a national source of another country (OBT-KEY-5.5-04)', (c) => { c.checked['facts.vat_scheme'].source = 'ES-AEAT'; }],
  ['a national source its country annex does not define (OBT-KEY-5.5-04)', (c) => { c.checked['facts.vat_scheme'].source = 'PT-FOO'; }],
  ['a sole trader\'s name from BRIS (OBT-KEY-5.5-04)', (c) => { c.checked['business.name'].source = 'BRIS'; }],
  ['a German company\'s tax number from its register, whose number is not the tax number (OBT-KEY-5.5-04)', (c) => { abroad(c, { country: 'DE', name: 'Beispiel GmbH', tax_id: 'DE12345678901' }); }],
  ['a business of a State outside BRIS, checked through BRIS (OBT-KEY-5.5-04)', (c) => { abroad(c, { country: 'US', name: 'Example Inc.', tax_id: 'US123456789' }); }],
  ['the VAT scheme backed by a VIES record (OBT-KEY-5.5-05)', (c) => { c.checked['facts.vat_scheme'].evidence = { ...c.checked['facts.vat_number_valid'].evidence }; }],
  ['a sole trader\'s name backed by a business register (OBT-KEY-5.5-05)', (c) => { c.checked['business.name'].evidence = { ...REGISTER }; }],
  ['a company\'s tax number from BRIS with a portal login\'s evidence (OBT-KEY-5.5-05)', (c) => { company(c); c.checked['business.tax_id'] = entry('2027-01-10', 'BRIS', c.checked['business.tax_id'].evidence); }],
  // `evidence`.
  ['a check made by someone other than the issuer (OBT-KEY-5.6-02)', (c) => { c.checked['facts.vat_scheme'].evidence.by = 'VATPT-999999991'; }],
  ['two checkers in a key without iss_reg_id (OBT-KEY-5.6-02)', (c) => { delete c.iss_reg_id; c.checked['facts.vat_scheme'].evidence.by = 'VATES-B12345678'; }],
  ['a checker named in a form ETSI EN 319 412-1 does not have (OBT-KEY-5.6-02)', (c) => { delete c.iss_reg_id; for (const e of Object.values(c.checked)) e.evidence.by = 'PT000000000'; }],
];

export const good = [
  ['a key that ends in the last second of the year 9999 (OBT-KEY-5.1-04)', (c) => {
    const days = (Date.UTC(9998, 11, 31) - Date.parse(`${new Date(c.iat * 1000).toISOString().slice(0, 10)}T00:00:00Z`)) / 86_400_000;
    const moved = (date) => new Date(Date.parse(date.length === 10 ? `${date}T00:00:00Z` : date) + days * 86_400_000).toISOString();
    c.exp = 253_402_300_799; c.iat = c.exp - 365 * DAY; c.nbf = c.iat;
    for (const entry of Object.values(c.checked)) {
      entry.as_of = moved(entry.as_of).slice(0, 10);
      if (entry.evidence?.time !== undefined) entry.evidence.time = moved(entry.evidence.time).replace('.000Z', 'Z');
    }
  }],
  ['a company: its register through BRIS, an EUID and an LEI (OBT-KEY-4-07, 5.3-06, 5.3-07)', company],
  ['the volume fact the business chose to show, with its closed year (OBT-KEY-5.4-06, 5.4-07)', volume],
  ['the name, tax identifier and VAT number hidden: the fact that VIES confirmed the number stands alone (OBT-KEY-5.1-03, 5.3-05, 6.2-01)', (c) => { hide(c, 'business.name'); hide(c, 'business.tax_id'); hide(c, 'business.vat_id'); }],
  ['a company with its LEI and its volume hidden: no trace of either is left (OBT-KEY-6.2-01, 5.6)', (c) => { company(c); volume(c); hide(c, 'business.lei'); hide(c, 'facts.invoiced_net_at_least_eur'); hide(c, 'facts.volume_period'); }],
  ['the identity checked with an EU wallet\'s PID (Annex A.3)', (c) => { c.checked['facts.holder_identity_assurance'].source = 'eudi_wallet_pid'; }],
  ['a business exempt as a small enterprise, with no VAT number (OBT-KEY-5.4-02)', (c) => { c.facts.vat_scheme = 'sme_exempt'; hide(c, 'business.vat_id'); delete c.facts.vat_number_valid; delete c.checked['facts.vat_number_valid']; }],
  ['the name read from the tax registration (Annex A.3)', (c) => { c.checked['business.name'].evidence = { ...c.checked['facts.vat_scheme'].evidence }; }],
  ['a name with a character outside the Basic Multilingual Plane (OBT-KEY-5.3-03)', (c) => { c.business.name = 'Marta \u{20bb7}Costa'; }],
  ['a name written with a zero-width non-joiner, as Persian is (OBT-KEY-5.3-03)', (c) => { c.business.name = '\u0645\u0647\u0631\u200c\u0646\u0648\u0634 Costa'; }],
  ['a company\'s tax number from BRIS, where the register number is the tax number (Part 7 OBT-PT-6-02)', (c) => { company(c); c.checked['business.tax_id'] = entry('2027-01-10', 'BRIS', REGISTER); }],
  ['each check at the end of its freshness (OBT-KEY-5.5-02)', (c) => {
    c.checked['business.vat_id'].as_of = '2027-01-09';
    c.checked['facts.vat_number_valid'].as_of = '2027-01-09';
    c.checked['facts.vat_scheme'].as_of = '2026-12-11';
    c.checked['facts.tax_portal_access_proven'].as_of = '2026-10-12';
    c.checked['facts.holder_identity_assurance'].as_of = '2026-01-10';
  }],
  ['a qualified seal with no iss_reg_id: one checker, named in the seal\'s own form (OBT-KEY-5.6-02)', (c) => { delete c.iss_reg_id; for (const e of Object.values(c.checked)) e.evidence.by = 'NTRPT-500000001'; }],
];

// The issuer's own check of its full claims (checkKeyClaims with { issued: true }): each copy is valid as shown, and
// refused as issued, by the one rule in its name.
export const issuedCases = [
  ['an issued key with no name (OBT-KEY-5.3-03)', (c) => { hide(c, 'business.name'); }],
  ['an issued key with no tax identifier (OBT-KEY-5.3-04)', (c) => { hide(c, 'business.tax_id'); }],
  ['an issued key with the VIES fact and no VAT number (OBT-KEY-5.3-05)', (c) => { hide(c, 'business.vat_id'); }],
  ['an issued key of a company of a State with no annex for keys, with no VAT number, EUID or LEI (OBT-KEY-4-10)', (c) => {
    noAnnex(c);
    for (const p of ['business.vat_id', 'business.euid', 'business.lei', 'facts.vat_number_valid']) hide(c, p);
  }],
];

// The issuer's own check that a copy passes (with the example): each is valid as shown too.
export const issuedGood = [
  ['a company of a State with no annex for keys: no tax identifier, its EUID, LEI and VAT number (OBT-KEY-4-10)', noAnnex],
];

// The two levels themselves (Part 0 clause 9.1), each broken in one way on the example AS SIGNED: the schema refuses
// each one. asSigned never makes these, so they are cases of their own.
export const levelCases = [
  // A copy, never a move: the member stays at its own level too, so only the rule of the levels refuses the case.
  ['an own member at the top level too (OBT-KEY-5.1-06, Part 0 clause 9.1)', (s) => { s.rev_id = s.obt.rev_id; }],
  ['a name of the top level in obt too (OBT-KEY-5.1-06, Part 0 clause 9.1)', (s) => { s.obt.iat = s.iat; }],
  ['the form of before the rule: every member at the top level, no obt (OBT-KEY-5.1-06, Part 0 clause 9.1)', (s) => { Object.assign(s, s.obt); delete s.obt; }],
  ['obt is no object (OBT-KEY-5.1-06, Part 0 clause 9.1)', (s) => { s.obt = []; }],
];
