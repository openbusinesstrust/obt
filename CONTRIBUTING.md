# Contributing to Open Business Trust

OBT is decided in the open, in this repository. Part 9 (governance) holds the rules; this page is the short form.

## Ask, report, propose

- **A question or a mistake:** open an issue. For a mistake in the text, name the part, the clause and the rule id
  (for example `OBT-RCP-5.2-03`).
- **A change:** open a pull request. The editors accept or refuse each one here, and say why when they refuse
  (OBT-GOV-8-01).
- **A vulnerability:** never in an issue. See `SECURITY.md`.

## Sign off every commit

Each commit carries a `Signed-off-by:` line with your name and e-mail address. `git commit -s` adds it. The line is
your statement under the Developer Certificate of Origin 1.1 (https://developercertificate.org) that you wrote the
change, or have the right to submit it, under the licences of this repository (OBT-GOV-6-02). No contributor licence
agreement is asked (OBT-GOV-6-03).

## Patents

By contributing, you grant every implementer the royalty-free patent licence of Part 9 (OBT-GOV-5-02). If you know
of a patent claim of another that an implementation of OBT would infringe, say so in an issue (OBT-GOV-5-03).

## A change to a rule

- It comes with its test in the same pull request: a broken copy that only the new rule refuses, or a vector for a
  new outcome (OBT-GOV-7-01; Part 6).
- A rule's id is never used again for another rule (OBT-GOV-7-02).
- A new member or a new meaning in a credential needs a new version of its type (OBT-GOV-7-03).
- Each part keeps its history: the change, its date, and what it changed (OBT-GOV-7-04).

## Before you open the pull request

- Run the commands of the README's "Run the tests". The same commands run on every pull request.
- The parts follow the ETSI drafting rules: "shall", "should" and "may", EU spelling ("authorisation"), and the
  terms of the glossary (`spec/obt-glossary.md`).
- Examples use sample data only, never a real person or a real company.

## Licences

The text is CC BY 4.0 (`LICENSE-CC-BY-4.0`); the code, the schemas and the test vectors are Apache 2.0 (`LICENSE`).
