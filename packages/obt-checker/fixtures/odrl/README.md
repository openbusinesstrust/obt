# The files of the mandate's ODRL test

`test/mandateOdrl.test.ts` (OBT Part 6 clause 6.10) reads only these files and fetches nothing.

| File | What | Source | Licence | Bytes | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `odrl.jsonld` | The ODRL 2.2 JSON-LD context, as W3C serves it (Last-Modified 3 September 2025) | http://www.w3.org/ns/odrl.jsonld | the W3C Document License (below) | 9188 | `bb55ab32bc6041c6ef723cbce89510128a4dfb9bec6024777240791b112c8b6c` |
| `odrl-shapes.ttl` | The SHACL shapes of the ODRL 2.2 information model (R02 to R120), exactly the text the npm package `odrl-validator` 0.2.0 builds in (`dist/shapes/Shapes.js`, `SHAPES`); the test holds it equal to that text | npm `odrl-validator` 0.2.0, repository odrl-force/odrl-validator | "MIT License / Copyright © 2019–2025 imec" | 52937 | `f72ac978626ee37309fa93fc2360fb93ffe9518258e49b9484895a209cb37ef4` |
| `mandate-v0.jsonld` | The mandate profile's JSON-LD context (Part 2 clause 11.2) | this specification, `spec/agent-permit-v0/mandate-v0.jsonld` | as this specification | 430 | `e61f94fc46ae5d0a829620431e8e9077247d5e3430a1048488f525060673f1e0` |
| `mandate-profile-v0.ttl` | The profile document (Part 2 clause 11.2-28) | this specification, `spec/agent-permit-v0/mandate-profile-v0.ttl` | as this specification | 16846 | `6f741220f7393eba5dd81347a7a0b0653b1f48fe142cec890d806ae77b8e0730` |
| `example-mandate.json` | The example mandate of Part 2 Annex C.10 | this specification, `spec/agent-permit-v0/example-mandate.json` | as this specification | 41535 | `1473180e6ead858550896c2ff4183df9de6171fd50e14c4a0b6eb0c381dca057` |

The last three are copies: a change of the specification's file is copied here in the same change.

## The licence of `odrl.jsonld`

The file states no licence. W3C: "Unless otherwise stated, documents on the W3C site are published under the W3C
document license" (<https://www.w3.org/copyright/intellectual-rights/>). That licence lets a copy be shared in any
medium for any purpose, unchanged, with a link to the original and a copyright notice. The copy here is unchanged.

- Original: <http://www.w3.org/ns/odrl.jsonld> (Last-Modified 3 September 2025)
- Copyright © 2025 World Wide Web Consortium. <https://www.w3.org/copyright/document-license-2023/>

## The licence of `odrl-shapes.ttl`

MIT License

Copyright © 2019–2025 imec

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
