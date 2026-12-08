// The mandate as ODRL 2.2, read by independent tools (OBT Part 2 clause 11.2): each mandate of the vectors and of the
// example is read as JSON-LD with LOCAL copies of the ODRL context and the profile's context, in safe mode (no member
// dropped, no term left relative), turned into RDF, and checked by an ODRL validator (`odrl-validator`: the ODRL 2.2
// information model as SHACL shapes, requirements R02 to R120, with the profile document loaded so that the profile's
// own terms are read as its terms). A mandate that the profile's own check passes and an ODRL tool refuses is a bug of
// the profile. The validator's shapes are the ones saved verbatim beside this runner (fixtures/odrl/odrl-shapes.ttl).
//
// OFFLINE by construction: the document loader serves the local copies only, and throws on any other address.
// Plain ESM, so the same runner runs under vitest and under node.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import jsonld from 'jsonld';
import { Parser } from 'n3';
import { ODRLValidator } from 'odrl-validator';
import { SHAPES } from 'odrl-validator/dist/shapes/Shapes.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ODRL_DIR = path.join(HERE, '../fixtures/odrl');
const read = (name) => fs.readFileSync(path.join(ODRL_DIR, name), 'utf8');

/** The only documents a loader may serve: the address a mandate names, to the local copy. */
export const LOCAL_DOCUMENTS = Object.freeze({
  'http://www.w3.org/ns/odrl.jsonld': 'odrl.jsonld',
  'https://openbusinesstrust.eu/ns/mandate/v0.jsonld': 'mandate-v0.jsonld',
});

/** A JSON-LD document loader that serves the local copies and throws on any other address: no network, ever. */
export async function documentLoader(url) {
  const file = LOCAL_DOCUMENTS[url];
  if (!file) throw new Error(`offline: no local copy of ${url}`);
  return { contextUrl: null, documentUrl: url, document: JSON.parse(read(file)) };
}

/** Every key of the expanded form is an absolute IRI or a JSON-LD keyword, at every depth (a @json value is opaque). */
export function relativeTermsIn(expanded) {
  const out = [];
  // An absolute IRI has a scheme (RFC 3987): `obt-key:` and the like are OBT's own schemes, never dereferenced.
  const absolute = (s) => /^[A-Za-z][A-Za-z0-9+.-]*:/.test(s);
  const walk = (v) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (v === null || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (k.startsWith('@')) {
        if (k === '@type') for (const t of [].concat(x)) if (typeof t === 'string' && !absolute(t) && !t.startsWith('@')) out.push(`@type ${t}`);
        if (k === '@id' && typeof x === 'string' && !absolute(x)) out.push(`@id ${x}`);
        if (k === '@value' || (k === '@type' && x === '@json')) continue;
        if (v['@type'] === '@json') continue;
        walk(x);
      } else {
        if (!absolute(k)) out.push(k);
        walk(x);
      }
    }
  };
  walk(expanded);
  return out;
}

/** The profile's IRI, and its document as quads: the validator extends its shapes with the profile's own terms. */
export const PROFILE = 'https://openbusinesstrust.eu/ns/mandate/v0';
export function profileQuads(profileTtl) {
  return new Parser({ format: 'text/turtle' }).parse(profileTtl);
}
/** The validator's built-in shapes, as text: the test holds them equal to the saved copy. */
export const VALIDATOR_SHAPES = SHAPES;

/** A validator that knows the mandate's profile (from its document's text). */
export function validatorFor(profileTtl) {
  return new ODRLValidator({ profiles: [{ uri: PROFILE, quads: profileQuads(profileTtl) }] });
}

/**
 * Read one mandate (its parsed object) as ODRL: { expanded, relative, quads, valid, results }. `expand` and `toRDF`
 * run in jsonld's safe mode, which throws when a member would be dropped.
 */
export async function readAsOdrl(mandate, validator) {
  const expanded = await jsonld.expand(mandate, { documentLoader, safe: true });
  const nquads = await jsonld.toRDF(mandate, { documentLoader, safe: true, format: 'application/n-quads' });
  const quads = new Parser({ format: 'N-Quads' }).parse(nquads);
  const report = await validator.validate(quads);
  return {
    expanded,
    relative: relativeTermsIn(expanded),
    quads: quads.length,
    valid: report.valid,
    results: report.validationResults.map((r) => `${String(r.severity ?? '').replace('http://www.w3.org/ns/shacl#', 'sh:')} ${r.message}`),
  };
}
