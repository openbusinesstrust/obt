# Security policy

Report a vulnerability in private. Never put it in a public issue.

## How to report

Use GitHub's private reporting: the **Report a vulnerability** button on this repository's **Security** tab, or
https://github.com/openbusinesstrust/obt/security/advisories/new. Say:

- what is affected: the part, clause and rule id of the specification, or the package and its version;
- how to make it happen, step by step;
- what it lets someone do (for example: a false receipt that the checker reads as valid).

The site gives the same address in https://openbusinesstrust.eu/.well-known/security.txt (RFC 9116), as Part 8 asks
(OBT-SEC-8-03).

## What is in scope

- The specification: a rule that lets a false or changed credential pass the check, or that shows data it should not.
- The packages in `packages/`: the reference checker, the receipt rules, the VAT test sets, the issuer test, the test
  kit and the specification's data.
- The site openbusinesstrust.eu and its checker page.

A credential that a company issued, or that company's systems: report it to that issuer, the editors' own company
included when it issues credentials. This repository holds no issuer's code.

## What happens next

The editors confirm that they have your report, work on it with you in the private advisory, and agree with you when
it is made public. They name you in the advisory if you want. A change to a rule of the specification comes with its
test (Part 9, OBT-GOV-7-01).
