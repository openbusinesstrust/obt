# The files of the mandate's ODRL test

`test/mandateOdrl.test.ts` (OBT Part 6 clause 6.10) reads only these files and fetches nothing.

| File | What | Source | Licence | Bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `odrl.jsonld` | The ODRL 2.2 JSON-LD context, as W3C serves it (Last-Modified 3 September 2025) | http://www.w3.org/ns/odrl.jsonld | none in the file (a W3C namespace document) | 9188 | `bb55ab32bc6041c6ef723cbce89510128a4dfb9bec6024777240791b112c8b6c` |
| `odrl-shapes.ttl` | The SHACL shapes of the ODRL 2.2 information model (R02 to R120), exactly the text the npm package `odrl-validator` 0.2.0 builds in (`dist/shapes/Shapes.js`, `SHAPES`); the test holds it equal to that text | npm `odrl-validator` 0.2.0, repository odrl-force/odrl-validator | "MIT License / Copyright © 2019–2025 imec" | 52937 | `f72ac978626ee37309fa93fc2360fb93ffe9518258e49b9484895a209cb37ef4` |
| `mandate-v0.jsonld` | The mandate profile's JSON-LD context (Part 2 clause 11.2) | this specification, `spec/agent-permit-v0/mandate-v0.jsonld` | as this specification | 430 | `e61f94fc46ae5d0a829620431e8e9077247d5e3430a1048488f525060673f1e0` |
| `mandate-profile-v0.ttl` | The profile document (Part 2 clause 11.2-28) | this specification, `spec/agent-permit-v0/mandate-profile-v0.ttl` | as this specification | 16966 | `089f4140fa8057be99af6aeb49ce8265e914e0032ffc50275803a45fcb9e74d3` |
| `example-mandate.json` | The example mandate of Part 2 Annex C.10 | this specification, `spec/agent-permit-v0/example-mandate.json` | as this specification | 41535 | `1473180e6ead858550896c2ff4183df9de6171fd50e14c4a0b6eb0c381dca057` |

The last three are copies: a change of the specification's file is copied here in the same change.
