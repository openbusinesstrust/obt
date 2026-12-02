# The live endpoint contract (v0)

For Level 2 of the OBT VAT conformance report: OBT runs the packs against the engine that is live, not a test copy.
The endpoint is **opt-in**. A vendor that wants Level 2 gives OBT a URL, a test key and a rate limit. Levels 0 and 1 need
no endpoint.

## The request

```
POST <the vendor's URL>            (OBT's suggested path: /obt/v0/decide)
Content-Type: application/json
Accept: application/json
Authorization: Bearer <the test key>

{
  "format": "obt-vat-conformance-request/v0",
  "date": "2026-12-01",
  "facts": {
    "seller": { "country": "PT", "region": "mainland" },
    "buyer":  { "country": "DE", "postal_code": "10115", "taxable_person": true, "vat_number": "DE123456789", "vat_number_valid": true },
    "supply": { "rule": "general_service" }
  }
}
```

- `facts` uses only the closed fact words of the README. The request never carries the case id, its title, its
  expected answer or the law it rests on.
- `date` is the tax point the engine decides for.
- The key goes over HTTPS only (the runner refuses to send it over plain HTTP, except to localhost).

## The answer

`200`, `application/json`, in OBT Part 3's words (the README's adapter section):

```json
{
  "engine": { "id": "my-engine", "version": "4.2.0", "data": "rates:2026-12-01" },
  "outcome": "decided",
  "decision": {
    "place_of_supply": { "country": "DE", "rule": "general_service" },
    "treatment": "taxable",
    "liability": { "who": "customer", "basis": "art_196" },
    "vat_category": "AE",
    "law": [{ "act": "http://data.europa.eu/eli/dir/2006/112/oj", "article": "44" }],
    "basis": { "rate": "standard_default", "facts": [] }
  },
  "needs": []
}
```

- `outcome` is `decided`, `provisional` (decided on a presumption) or `needs_facts` (with `needs`, OBT Part 3's fact
  kinds).
- `engine` names the version that answered. It is the same three values a receipt names (OBT Part 3, `engine`), so a
  report ties to receipts by version. A run whose engine changes between cases says so.

## Errors and limits

| The endpoint answers | The runner |
| --- | --- |
| `200` with JSON | compares the answer |
| `422` (a fact word the engine cannot express) or any other `4xx`/`5xx` | fails that case by name; the run goes on |
| `429` with `Retry-After` (seconds or an HTTP date) up to 60 s | waits once, asks again; a second `429` fails the case |
| `429` with no `Retry-After`, or a longer one | fails the case |
| `200` that is not JSON | fails the case |

The runner makes one call at a time, at least 1 second apart (`--min-interval-ms` to slow it more). A run of every pack
today is 51 calls, one per case.

## How often OBT calls

- One full run for each new engine version the vendor names.
- One small sample each month: a few cases. Varying their dates and postal codes within the same rules is planned
  (plan step C5); the runner does not vary them yet.
- Never more than the vendor's stated rate limit.

## What OBT keeps

The facts are made up and name no person. OBT keeps the report (the engine version, each pack's version and SHA-256,
each case's result). OBT does not keep the endpoint's answers beyond the report, and never stores the test key in the
report or in a log.

## Run it

```bash
OBT_ENGINE_KEY=… node src/cli.mjs --endpoint https://engine.example/obt/v0/decide --key-env OBT_ENGINE_KEY
```

The key is read from the named environment variable, never from the command line.

## Tytle's own endpoint

Not built yet. When Tytle's VAT API exists, it serves this route through the VAT engine's one public door. No second
door just for OBT is built.
