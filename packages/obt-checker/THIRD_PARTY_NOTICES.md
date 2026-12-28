# Third-party notices

The rule bundles in `rules/` (`receipt-rules.mjs`, `key-rules.mjs`, `permit-rules.mjs`, `step-rules.mjs`,
`mandate-rules.mjs`, `part-rules.mjs`) are built from the OBT rule set and hold small parts of other open-source
code. Their licences follow.

## Ajv

Version 8.18.0, <https://github.com/ajv-validator/ajv>. The bundles hold the runtime helper that counts the code points
of a text (`ajv/dist/runtime/ucs2length`), which the compiled schema checks call. Licence:

```text
The MIT License (MIT)

Copyright (c) 2015-2021 Evgeny Poberezkin

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## LexPin

<https://github.com/lexpin-standard/lexpin>, under the Apache License, Version 2.0, the licence of this package
(`LICENSE`). The receipt rules bundle holds LexPin's parser and checks of a legal reference.

## In the repository only: the ODRL test files

The npm package does not hold the folder `fixtures/`. In the repository, `fixtures/odrl/` holds two files of other
authors: `odrl.jsonld` (World Wide Web Consortium, the W3C Document License) and `odrl-shapes.ttl` (imec, the MIT
License). `fixtures/odrl/README.md` gives their sources and licences.
