# OBT: examples, one file for each step

> This page and the decoded files are made by `site/build/make-examples-page.mjs` from the signed files of `examples-v0/`.
> Do not change them by hand. To check that they are what the files give: `node site/build/make-examples-page.mjs --check`.

One made-up sale, from start to end: the sale of the drawing [One sale, start to end](https://openbusinesstrust.eu/#sale), where two agents bargain. Marta Costa (not real), a freelancer in Portugal, sells a service to Example Buyer GmbH (not real), a company in Germany: 10 hours of consulting, done remotely in January 2027.
Each step has its signed file and the same file decoded as JSON. Every name, number and key is an example, not real.
This page is informative: where it and a Part differ, the Part governs. Part 3 Annex B shows a similar sale with other files, so its numbers differ (its invoice is FT 2027/118).

**[Download all the files (zip)](https://openbusinesstrust.eu/spec/examples-v0/obt-examples-v0.zip)**

## The Business Keys {#key}

A Business Key shows which business a party is: facts that an issuer checked and sealed. The seller, Marta Costa (not real), a sole trader in Portugal, has one from its issuer, which read the tax portal and VIES; its tax number stays hidden in a disclosure until the seller shows it. The buyer, Example Buyer GmbH (not real), a company in Germany, has one from its own issuer, which read its register through BRIS and VIES. Germany has no annex for keys, so that key carries no national tax number (`business.tax_id`): it carries its VAT number, which VIES checked (OBT-KEY-4-10). The rule: [Part 1 clause 5](https://openbusinesstrust.eu/spec/part-1#clause-5).

| File | Decoded |
| --- | --- |
| [`seller-key.sd-jwt`](examples-v0/seller-key.sd-jwt) | [`seller-key.json`](examples-v0/seller-key.json) |
| [`buyer-key.sd-jwt`](examples-v0/buyer-key.sd-jwt) | [`buyer-key.json`](examples-v0/buyer-key.json) |

[`seller-key.json`](examples-v0/seller-key.json):

```json fold
{
  "header": {
    "typ": "dc+sd-jwt",
    "alg": "ES256",
    "x5c": [
      "MIICbDCCAhGgAwIBAgIQAZxLJ28XfChonF9/PLhLKTAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMHcxCzAJBgNVBAYTAlBUMSgwJgYDVQQKDB9FeGFtcGxlIElzc3VlciwgTGRhLiAobm90IHJlYWwpMRgwFgYDVQRhEw9WQVRQVC0wMDAwMDAwMDAxJDAiBgNVBAMMG09CVCBFeGFtcGxlIFNlYWwgKG5vdCByZWFsKTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABPgAm/jW+iMourI8/Dsaq9v99LspvYodbkb/bVCbi8ia78IE2dKrkiNqtd0DDSM2WgVOvfCE7LLHz22msUJiSOmjgZQwgZEwDAYDVR0TAQH/BAIwADAOBgNVHQ8BAf8EBAMCAMAwIQYDVR0RBBowGIYWaHR0cHM6Ly9pc3N1ZXIuZXhhbXBsZTA8BgNVHR8ENTAzMDGgL6AthitodHRwczovL2NhLmV4YW1wbGUvY3JsL29idC1leGFtcGxlLXJvb3QuY3JsMBAGA1UdIAQJMAcwBQYDiDcBMAoGCCqGSM49BAMCA0kAMEYCIQDFSTYRkZzyFnZADtnqKOQISmtqbokdxnG+K7lBJj37mwIhAKMACYU/39krAThcmOOg/KPeTnEQGKLWsWC4iGAFP6tX"
    ],
    "iat": 1799571600
  },
  "payload": {
    "iss": "https://issuer.example",
    "iss_reg_id": "VATPT-000000000",
    "vct": "https://openbusinesstrust.eu/vct/key/v0",
    "vct#integrity": "sha256-B0vaSoLj8DiRzR3lna4JvgtwBQ/oLNQbINs2D+odaNA=",
    "iat": 1799571600,
    "nbf": 1799571600,
    "exp": 1831107600,
    "cnf": {
      "jwk": {
        "kty": "EC",
        "crv": "P-256",
        "x": "KQsImwUUxFZKs0ykRB81NSAce6ivh9YZrmc1oQaA2gE",
        "y": "xKk6PdwwEd-fuG4V0uAnsuQkGGBrATHklIp5KGpzk6s"
      }
    },
    "status": {
      "status_list": {
        "idx": 15,
        "uri": "https://openbusinesstrust.eu/status/issuer-example/keys/1"
      }
    },
    "obt": {
      "rev_id": "15287605662381649487",
      "business": {
        "country": "PT",
        "legal_form": "sole_trader",
        "_sd": [
          "DrE5dupFrJA_pBL6NzJudFbPyRCUWWNH8hw9CfUJAE4",
          "Jk65ELNYeQMKqqDysaA4EOx8ap5PVtmwsSlVR4kuMFw",
          "OuRcwJjRfzcjVfW4RZzdh-rM-6tG7SUnZ1DvEgYlMwM",
          "gxnJWJmQa8sijxqTiwEH_MT_d3P2yQCstsUMLZI_h-s",
          "hbJ-XrAbhuAtE6ni78qlZXrY8wvtGrghYTfSCu68LYM",
          "kMea9au859US-mNCuAToQWcFn4LD7ljCq_gPppuQ2Lo",
          "oxvw4HWBLWFXNz445UZjP7fqqTM14OfM_MvlO2fDOVw"
        ]
      },
      "facts": {
        "vat_number_valid": true,
        "activity_registered_at_least_years": 1,
        "tax_portal_access_proven": true,
        "_sd": [
          "89rhwO4l9YRcOUHfnjdVydNPQFCGM8jjY13e3Z8ZTjc",
          "IoEHbP-RG7nrGX07v7CSq6bVZhUHC0Y6otjeFZ8z2OU",
          "YKdKBhD206AmubF9UatNC-DbfeD-VqyzyrTW-LsOzSE",
          "hGmONGIkmcjB7h3jR0zO4s_S9STGAjuyvihcPOn42do"
        ]
      },
      "checked": {
        "business.country": {
          "as_of": "2027-01-10",
          "source": "PT-AT",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:EXKuqrkOsTiRwNuDPjptbaADGlrWp3lAAtrAm1Ga1FA"
          }
        },
        "business.legal_form": {
          "as_of": "2027-01-10",
          "source": "PT-AT",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:EXKuqrkOsTiRwNuDPjptbaADGlrWp3lAAtrAm1Ga1FA"
          }
        },
        "facts.vat_number_valid": {
          "as_of": "2027-01-10",
          "source": "VIES",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/vies/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:EL1vybexC5Yhqowfzv0B_cjstrG7bpBvd6BC87gW3Bc"
          }
        },
        "facts.activity_registered_at_least_years": {
          "as_of": "2027-01-10",
          "source": "PT-AT",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/tax-register/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:Pk4bn0Mc0gdtkOuDNAkXUOlvAtAZGwLr4KhiLDgRVc0"
          }
        },
        "facts.tax_portal_access_proven": {
          "as_of": "2027-01-10",
          "source": "PT-AT",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:EXKuqrkOsTiRwNuDPjptbaADGlrWp3lAAtrAm1Ga1FA"
          }
        },
        "_sd": [
          "-FX3dW7HE-e8e79h-96xA7BmcaAsQxy8-UdTNy_KPRU",
          "1AhxNRzffWL0fxXW7EdLr-LN_2zYP28dkXKHBROwLCo",
          "BfCr6GyT_Gwwk1kfV1mmGouGrNRUhjG3hkkw9h2Mq0w",
          "LO-xFrdt7qnuG54CohZY8pfgHN32FEKbgtHOvpeAAA8",
          "N_ubBiuVL51FAffcBKkZCcYntLjoEY6OBDdrD7ROLu0",
          "SY4adnWRQ6-lSOOFeOiZvT_9ggqH7IsJQxTefavnTw4",
          "gnzgLPbKJVMFn3H-6t3lmXR0T41l9wexirEzUiTBJNo",
          "kFXFpFQuWB83n2Xr9Pwd-GiQDmtGMApPkF4Qv6yt93k",
          "qpvQv0RUoyevN5l8SF8JQgGxGVPZ6WJCXAPILuzV1Bw"
        ]
      }
    },
    "_sd_alg": "sha-256"
  },
  "disclosures": [
    {
      "digest": "Jk65ELNYeQMKqqDysaA4EOx8ap5PVtmwsSlVR4kuMFw",
      "salt": "c7c3on9WlmPgFq-JjC00dA",
      "name": "name",
      "value": "Marta Costa (not real)"
    },
    {
      "digest": "1AhxNRzffWL0fxXW7EdLr-LN_2zYP28dkXKHBROwLCo",
      "salt": "O5PnNKvv9AWUImPrb9VSrQ",
      "name": "business.name",
      "value": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:EXKuqrkOsTiRwNuDPjptbaADGlrWp3lAAtrAm1Ga1FA"
        }
      }
    },
    {
      "digest": "OuRcwJjRfzcjVfW4RZzdh-rM-6tG7SUnZ1DvEgYlMwM",
      "salt": "TKo6Yt8PonCmEbmLlWu9yw",
      "name": "tax_id",
      "value": "PT123456780"
    },
    {
      "digest": "qpvQv0RUoyevN5l8SF8JQgGxGVPZ6WJCXAPILuzV1Bw",
      "salt": "vO02caYHrG7kuxgEF76VHA",
      "name": "business.tax_id",
      "value": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:EXKuqrkOsTiRwNuDPjptbaADGlrWp3lAAtrAm1Ga1FA"
        }
      }
    },
    {
      "digest": "oxvw4HWBLWFXNz445UZjP7fqqTM14OfM_MvlO2fDOVw",
      "salt": "6GgrvBl-KYf6gCgTH7mcZg",
      "name": "vat_id",
      "value": "PT123456780"
    },
    {
      "digest": "-FX3dW7HE-e8e79h-96xA7BmcaAsQxy8-UdTNy_KPRU",
      "salt": "HSKd6A3L1mvL640ZT95I0w",
      "name": "business.vat_id",
      "value": {
        "as_of": "2027-01-10",
        "source": "VIES",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/vies/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:EL1vybexC5Yhqowfzv0B_cjstrG7bpBvd6BC87gW3Bc"
        }
      }
    }
  ]
}
```

## The Agent Permit {#mandate}

The Agent Permit lets the seller's AI agent act for the seller. It names the agent's key, the seller's Business Key and the acts the agent may do: `issue_invoice` and `send_invoice`. The seller signed it with the holder key of that Business Key. The limits of each business's own mandate (which prices and terms its software may agree) stay with that business: no file here holds them. The rule: [Part 2 clause 7.2](https://openbusinesstrust.eu/spec/part-2#clause-7.2).

| File | Decoded |
| --- | --- |
| [`agent-permit.sd-jwt`](examples-v0/agent-permit.sd-jwt) | [`agent-permit.json`](examples-v0/agent-permit.json) |

[`agent-permit.json`](examples-v0/agent-permit.json):

```json fold
{
  "header": {
    "typ": "dc+sd-jwt",
    "alg": "ES256"
  },
  "payload": {
    "vct": "https://openbusinesstrust.eu/vct/permit/v0",
    "vct#integrity": "sha256-iIHkVBOqmi3S6IpjI4zF96JA+s03+1MEGCUH3wsVBHs=",
    "iat": 1799573400,
    "nbf": 1799573400,
    "exp": 1807315200,
    "adm_nbf": 1799573400,
    "adm_exp": 1806537599,
    "cnf": {
      "jwk": {
        "kty": "EC",
        "crv": "P-256",
        "x": "hVtwHHLSXZgw8HqdmS6_bEviK4rXjhpimTTIN45JOoA",
        "y": "Do8_GAWtMo7D_dLaClqnmADy8S2PkuRqzWmc0G4MlcI"
      }
    },
    "status": {
      "status_list": {
        "idx": 18,
        "uri": "https://seller.example/obt/permits/1"
      }
    },
    "subAttrs": [
      {
        "sub_id": "obt-key:sha256:mjP_VrBXjwxSIUc3Ez7fIN5mxFH8upi2YcDACk6BKr4",
        "attrs": {
          "country": "PT",
          "legal_form": "sole_trader",
          "_sd": [
            "X9rcLHHwvjM6_J08unZfGdHGJU6XBAYdfm-jjx3XPEI",
            "c_ch6XSgDKNtpRJpAhlEZYeN8xUsNJtEY1B7fvegAEo",
            "lSrB8yzKMrvXhk5WhT5NiV91vC3bHvpJJdoDGqapTrU"
          ]
        }
      }
    ],
    "_sd_alg": "sha-256",
    "obt": {
      "rev_id": "7661838053998751309",
      "agent": {
        "app": "app_example",
        "client_id": "cl_ExampleAgent01"
      },
      "acts": [
        "issue_invoice",
        "send_invoice"
      ],
      "ts12": {
        "start_date": "2027-01-10",
        "end_date": "2027-03-31",
        "reference_number": "obt-p-EXAMPLE1",
        "purpose": "Issue and send the invoices of the business (an example, not real)"
      },
      "approval": {
        "how": "holder_key",
        "time": "2027-01-10T09:29:00Z"
      }
    }
  },
  "disclosures": [
    {
      "digest": "c_ch6XSgDKNtpRJpAhlEZYeN8xUsNJtEY1B7fvegAEo",
      "salt": "JSigpot3Dlv8cfMvqC58SA",
      "name": "tax_id",
      "value": "PT123456780"
    }
  ]
}
```

## The request {#ask}

The buyer's software asks the seller for terms. It signs the step with the buyer's holder key, for the seller alone. The step names the text of the request by its digest (`terms-request.txt`). The rule: [Part 11 clause 5.2](https://openbusinesstrust.eu/spec/part-11#clause-5.2).

| File | Decoded |
| --- | --- |
| [`step-1-request.jwt`](examples-v0/step-1-request.jwt) | [`step-1-request.json`](examples-v0/step-1-request.json) |
| [`terms-request.txt`](examples-v0/terms-request.txt) | - |

[`step-1-request.json`](examples-v0/step-1-request.json):

```json fold
{
  "header": {
    "alg": "ES256",
    "typ": "obt-step+jwt"
  },
  "payload": {
    "iat": 1799658000,
    "obt": {
      "kind": "request",
      "deal": "NUlklv5qEIMM8m80NE585Q",
      "from": "obt-key:sha256:Zrf5J3JZLAj6_IZ_-Ahh_H-s_isM15krUFo82b-owpE",
      "to": "obt-key:sha256:mjP_VrBXjwxSIUc3Ez7fIN5mxFH8upi2YcDACk6BKr4",
      "terms": {
        "digest": "sha256:UzWi37a-dckH82byeVQ6yeCMLKeOgIuSBJ1BoRsgv4k",
        "media_type": "text/plain"
      },
      "terms_form": "obt-text-1"
    }
  }
}
```

## The quote {#quote}

The seller's software quotes €1,200.00 before VAT, payment within 14 days. A step may be signed by the business's own software with the holder key of its Business Key (OBT-TRM-6.4-01), or by an agent with the key of its permit (OBT-TRM-6.4-02). In this sale each business's software signs its own steps with its holder key, so no step names a permit. The rule: [Part 11 clause 6.4](https://openbusinesstrust.eu/spec/part-11#clause-6.4).

| File | Decoded |
| --- | --- |
| [`step-2-quote.jwt`](examples-v0/step-2-quote.jwt) | [`step-2-quote.json`](examples-v0/step-2-quote.json) |
| [`terms-quote-1.txt`](examples-v0/terms-quote-1.txt) | - |

[`step-2-quote.json`](examples-v0/step-2-quote.json):

```json fold
{
  "header": {
    "alg": "ES256",
    "typ": "obt-step+jwt"
  },
  "payload": {
    "iat": 1799659200,
    "obt": {
      "kind": "quote",
      "deal": "NUlklv5qEIMM8m80NE585Q",
      "from": "obt-key:sha256:mjP_VrBXjwxSIUc3Ez7fIN5mxFH8upi2YcDACk6BKr4",
      "to": "obt-key:sha256:Zrf5J3JZLAj6_IZ_-Ahh_H-s_isM15krUFo82b-owpE",
      "answers": "sha256:27pxa4Kb2l8PgugbVV8H6sa_tno_CxsJms6T3G3YjeY",
      "terms": {
        "digest": "sha256:lIbqQ2eFp0zDbg3Q7LPxr2Q5dxfgX1flSGywoCfEhGM",
        "media_type": "text/plain"
      },
      "terms_form": "obt-text-1",
      "amount": "1200.00",
      "currency": "EUR",
      "payment_days": 14,
      "payment_methods": [
        {
          "means": "bank_transfer"
        }
      ],
      "governing_law": "PT",
      "until": 1800264000
    }
  }
}
```

## The bargain {#bargain}

The buyer offers €900.00 before VAT, payment within 60 days. The seller's software answers with a new quote: €1,000.00 before VAT, payment within 30 days. Each side checks each step against its own mandate before it signs it. Only the signed steps go to the other side. The rule: [Part 11 clause 8.2](https://openbusinesstrust.eu/spec/part-11#clause-8.2).

| File | Decoded |
| --- | --- |
| [`step-3-offer.jwt`](examples-v0/step-3-offer.jwt) | [`step-3-offer.json`](examples-v0/step-3-offer.json) |
| [`terms-offer.txt`](examples-v0/terms-offer.txt) | - |
| [`step-4-quote.jwt`](examples-v0/step-4-quote.jwt) | [`step-4-quote.json`](examples-v0/step-4-quote.json) |
| [`terms-quote-2.txt`](examples-v0/terms-quote-2.txt) | - |

[`step-3-offer.json`](examples-v0/step-3-offer.json):

```json fold
{
  "header": {
    "alg": "ES256",
    "typ": "obt-step+jwt"
  },
  "payload": {
    "iat": 1799660400,
    "obt": {
      "kind": "offer",
      "deal": "NUlklv5qEIMM8m80NE585Q",
      "from": "obt-key:sha256:Zrf5J3JZLAj6_IZ_-Ahh_H-s_isM15krUFo82b-owpE",
      "to": "obt-key:sha256:mjP_VrBXjwxSIUc3Ez7fIN5mxFH8upi2YcDACk6BKr4",
      "answers": "sha256:p38RVl0ZIdl3_06TwPAtza3WEgPVcD3MOL4bhO12YkY",
      "terms": {
        "digest": "sha256:A-GKN4C7cMxCAIy5gjRQabC2suRl-lNFnJ52Fq_1xgg",
        "media_type": "text/plain"
      },
      "terms_form": "obt-text-1",
      "amount": "900.00",
      "currency": "EUR",
      "payment_days": 60,
      "payment_methods": [
        {
          "means": "bank_transfer"
        }
      ],
      "governing_law": "PT",
      "until": 1799833200
    }
  }
}
```

## The order {#order}

The buyer orders on the quoted terms, by quantity: 10 hours at €100.00 an hour, €1,000.00 before VAT, payment within 30 days, by bank transfer, under the law of Portugal. It names the same terms text as the quote. The rule: [Part 11 clause 5.5](https://openbusinesstrust.eu/spec/part-11#clause-5.5).

| File | Decoded |
| --- | --- |
| [`step-5-order.jwt`](examples-v0/step-5-order.jwt) | [`step-5-order.json`](examples-v0/step-5-order.json) |

[`step-5-order.json`](examples-v0/step-5-order.json):

```json fold
{
  "header": {
    "alg": "ES256",
    "typ": "obt-step+jwt"
  },
  "payload": {
    "iat": 1799661600,
    "obt": {
      "kind": "order",
      "deal": "NUlklv5qEIMM8m80NE585Q",
      "from": "obt-key:sha256:Zrf5J3JZLAj6_IZ_-Ahh_H-s_isM15krUFo82b-owpE",
      "to": "obt-key:sha256:mjP_VrBXjwxSIUc3Ez7fIN5mxFH8upi2YcDACk6BKr4",
      "answers": "sha256:qm1nAk4SBHfCvnUrs9llxgkZ7J_xib_NJus8CK8zTGw",
      "terms": {
        "digest": "sha256:tZZDRFNnQj3R38Od-FSMKnFgZc1OR1Q5GLk20C_PVLY",
        "media_type": "text/plain"
      },
      "terms_form": "obt-text-1",
      "unit_price": "100.000000",
      "unit": "HUR",
      "quantity": "10.000000",
      "amount": "1000.00",
      "currency": "EUR",
      "payment_days": 30,
      "payment_methods": [
        {
          "means": "bank_transfer"
        }
      ],
      "governing_law": "PT",
      "until": 1799834400
    }
  }
}
```

## The acceptance {#accept}

The seller's software accepts the order, signed with the seller's holder key. This step makes the agreement: the invoice and its receipt name it by this step's digest. The rule: [Part 11 clause 8.3](https://openbusinesstrust.eu/spec/part-11#clause-8.3).

| File | Decoded |
| --- | --- |
| [`step-6-accept.jwt`](examples-v0/step-6-accept.jwt) | [`step-6-accept.json`](examples-v0/step-6-accept.json) |

[`step-6-accept.json`](examples-v0/step-6-accept.json):

```json fold
{
  "header": {
    "alg": "ES256",
    "typ": "obt-step+jwt"
  },
  "payload": {
    "iat": 1799661900,
    "obt": {
      "kind": "accept",
      "deal": "NUlklv5qEIMM8m80NE585Q",
      "from": "obt-key:sha256:mjP_VrBXjwxSIUc3Ez7fIN5mxFH8upi2YcDACk6BKr4",
      "to": "obt-key:sha256:Zrf5J3JZLAj6_IZ_-Ahh_H-s_isM15krUFo82b-owpE",
      "answers": "sha256:Qve2kUh3FeX_Us_VDB1tByP3bI1S82ghwxTszj5-hPg"
    }
  }
}
```

## The invoice {#invoice}

The seller's agent (`app_example`) issues the invoice FT 2027/7, as a PDF: €1,000.00, VAT €0.00. Before it seals the receipt, the issuer checks in its own record of connected apps that this app may issue, and it checks the buyer's VAT number in VIES. The receipt's `checks` say so (`buyer_vat_number`, `app_may_issue`). A version 0 receipt names the app, not the [Agent Permit](https://openbusinesstrust.eu/spec/examples#mandate) (Part 2 OBT-PMT-8.5-01, open): the permit is checked on its own, in the check below. The rules: [Part 11 clause 8.6](https://openbusinesstrust.eu/spec/part-11#clause-8.6), [Part 2 clause 8.5](https://openbusinesstrust.eu/spec/part-2#clause-8.5).

| File | Decoded |
| --- | --- |
| [`invoice.pdf`](examples-v0/invoice.pdf) | - |

Its SHA-256 is `dc1f78e7f94f58b19794ae4f9520859964edfbbc35fd8af29c6bb7564a98d4b4`. The receipt names it in `document.file_sha256`, and the acceptance in `document.deal_steps`.

## The Compliance Receipt {#receipt}

The VAT engine decides: a service to a business, so the place of supply is Germany (VAT Directive, Art. 44), and the buyer owes the VAT (Art. 196). So the invoice carries VAT €0.00. The issuer seals that decision, with the law behind it, as the Compliance Receipt; the tax authority's answer is `accepted`. A time stamp of an RFC 3161 authority shows when it was sealed: 11:00 UTC on 14 January 2027. The rule: [Part 3 clause 5](https://openbusinesstrust.eu/spec/part-3#clause-5).

| File | Decoded |
| --- | --- |
| [`receipt.sd-jwt`](examples-v0/receipt.sd-jwt) | [`receipt.json`](examples-v0/receipt.json) |
| [`receipt-time-stamp.tsr`](examples-v0/receipt-time-stamp.tsr) | [`receipt-time-stamp.json`](examples-v0/receipt-time-stamp.json) |

[`receipt.json`](examples-v0/receipt.json):

```json fold
{
  "header": {
    "typ": "dc+sd-jwt",
    "alg": "ES256",
    "x5c": [
      "MIICbDCCAhGgAwIBAgIQAZxLJ28XfChonF9/PLhLKTAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMHcxCzAJBgNVBAYTAlBUMSgwJgYDVQQKDB9FeGFtcGxlIElzc3VlciwgTGRhLiAobm90IHJlYWwpMRgwFgYDVQRhEw9WQVRQVC0wMDAwMDAwMDAxJDAiBgNVBAMMG09CVCBFeGFtcGxlIFNlYWwgKG5vdCByZWFsKTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABPgAm/jW+iMourI8/Dsaq9v99LspvYodbkb/bVCbi8ia78IE2dKrkiNqtd0DDSM2WgVOvfCE7LLHz22msUJiSOmjgZQwgZEwDAYDVR0TAQH/BAIwADAOBgNVHQ8BAf8EBAMCAMAwIQYDVR0RBBowGIYWaHR0cHM6Ly9pc3N1ZXIuZXhhbXBsZTA8BgNVHR8ENTAzMDGgL6AthitodHRwczovL2NhLmV4YW1wbGUvY3JsL29idC1leGFtcGxlLXJvb3QuY3JsMBAGA1UdIAQJMAcwBQYDiDcBMAoGCCqGSM49BAMCA0kAMEYCIQDFSTYRkZzyFnZADtnqKOQISmtqbokdxnG+K7lBJj37mwIhAKMACYU/39krAThcmOOg/KPeTnEQGKLWsWC4iGAFP6tX"
    ],
    "iat": 1799924400
  },
  "payload": {
    "iss": "https://issuer.example",
    "iss_reg_id": "VATPT-000000000",
    "vct": "https://openbusinesstrust.eu/vct/receipt/v0",
    "vct#integrity": "sha256-NPr5igF0o72K7oH9/n6qNDNmZge+4F9642Ww7MC3roo=",
    "jti": "iSDcwfw8rulzjCmPOoNktA",
    "iat": 1799924400,
    "nbf": 1799924400,
    "exp": 2145916800,
    "status": {
      "status_list": {
        "idx": 1,
        "uri": "https://openbusinesstrust.eu/status/issuer-example/receipts/1"
      }
    },
    "obt": {
      "rev_id": "1465120714179534993",
      "governing_state": "PT",
      "code_lists": {
        "en16931": "v17b"
      },
      "document": {
        "type": "380",
        "number": "FT 2027/7",
        "issue_date": "2027-01-14",
        "supply_date": "2027-01-13",
        "currency": "EUR",
        "net": "1000.00",
        "vat": "0.00",
        "gross": "1000.00",
        "file_sha256": "dc1f78e7f94f58b19794ae4f9520859964edfbbc35fd8af29c6bb7564a98d4b4",
        "source": "issued_by_issuer",
        "address": "https://issuer.example/obt/r/wgUC34UHd-aA0_v6K9afwA",
        "line_count": 1,
        "deal_steps": [
          "sha256:i8K09FND_UHFlXhOysi-pIRpvUTRxmcJt3Z-ps2b5ic"
        ]
      },
      "seller": {
        "country": "PT",
        "vat_id_on_document": true,
        "_sd": [
          "M4rot9-Pdchn2XLNs-2UUhgtOghz0_J-UhrbP1mPQqo",
          "PrT_OQtCSlHTg67N_MfJpaobrpeIzG90l--rrwEyftU",
          "zkKZLMQkmnMF32YuKIAG0Xx36bl01SMZGsv9NgWiVgM"
        ]
      },
      "buyer": {
        "country": "DE",
        "is_business": true,
        "business_proof": "vies_number_valid",
        "vat_id_on_document": true,
        "_sd": [
          "44quAU0nWTKMmd-mBm7nKe3PLj4q1o29Ne89csyrzi4",
          "PjDamFvhu5DqshRwH0ZFcK2hukhnx0Y3iMPh3STy4cc",
          "nURl-WbBigheIDs8MsuWQ39zAuuRD_uQHKBnJggvsRM"
        ]
      },
      "made_by": {
        "kind": "connected_app",
        "app": "app_example",
        "may_issue": true
      },
      "decisions": [
        {
          "lines": "all",
          "net": "1000.00",
          "vat": "0.00",
          "place_of_supply": {
            "country": "DE",
            "rule": "general_service"
          },
          "treatment": "taxable",
          "liability": {
            "who": "customer",
            "basis": "art_196"
          },
          "rate": "0",
          "vat_category": "AE",
          "vatex": "VATEX-EU-AE",
          "law": [
            {
              "act": "http://data.europa.eu/eli/dir/2006/112/oj",
              "article": "44"
            },
            {
              "act": "http://data.europa.eu/eli/dir/2006/112/oj",
              "article": "196"
            },
            {
              "act": "PT-CIVA",
              "article": "6.º n.º 6 a)",
              "reading": "a_contrario"
            }
          ],
          "basis": {
            "facts": [
              {
                "kind": "seller_establishment",
                "source": "seller_stated"
              },
              {
                "kind": "buyer_taxable_status",
                "source": "checked"
              },
              {
                "kind": "buyer_location",
                "source": "seller_stated"
              },
              {
                "kind": "supply_nature",
                "source": "seller_stated"
              }
            ]
          },
          "engine": {
            "id": "example-vat",
            "version": "1.4.0",
            "data": "rates:2027-01-01;rules:2027-01-01;thresholds:2026-10-01",
            "decision_id": "vd01JHB2Q9W3kT7mZp4xR2sQ",
            "inputs_commitment": "hmac-sha256:QTFjOWVkMmY0YjZhOGMwZTJkNGY2YThiMGMyZTRmNmE"
          },
          "pt": {
            "saft_exemption_code": "M40",
            "mention": "IVA - autoliquidação"
          }
        }
      ],
      "withholding": {
        "applies": false,
        "known_at": "issue"
      },
      "checks": [
        {
          "what": "buyer_vat_number",
          "source": "VIES",
          "result": {
            "number": "valid",
            "name_address": "not_returned"
          },
          "time": "2027-01-14T10:01:03Z",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:gZEhVxxXoTBzbGDv36T8IMCiY2TauOnKujUNoYn8jQo",
          "reference": "WAPIAAAAX7qPm2Lc"
        },
        {
          "what": "app_may_issue",
          "source": "ISSUER",
          "result": "valid",
          "time": "2027-01-14T10:00:10Z",
          "by": "VATPT-000000000"
        }
      ],
      "report": [
        {
          "to": "PT-AT",
          "regime": "PT-EFATURA",
          "by": "issuer",
          "result": "accepted",
          "time": "2027-01-14T10:01:58Z"
        }
      ],
      "assurance": {
        "treatment": "correct",
        "terms": "https://issuer.example/obt/receipt-terms/v0",
        "terms#integrity": "sha256-Pq9vF3kL0mN2bR7xT4cW1yZ8aE5sD6gH9jK2lQ3uV0o="
      },
      "pt": {
        "atcud": "EXAMPLE1-7",
        "hash_chars": "r8Qe",
        "certified_program": "0000",
        "kind": "FT"
      }
    },
    "_sd_alg": "sha-256"
  },
  "disclosures": [
    {
      "digest": "zkKZLMQkmnMF32YuKIAG0Xx36bl01SMZGsv9NgWiVgM",
      "salt": "BzZ8zYFvu1bQqFOVQKVsOQ",
      "name": "tax_id",
      "value": "PT123456780"
    },
    {
      "digest": "44quAU0nWTKMmd-mBm7nKe3PLj4q1o29Ne89csyrzi4",
      "salt": "rCvUqudZahhlR-88_kouOQ",
      "name": "tax_id",
      "value": "DE123456789"
    }
  ]
}
```

## The check {#check}

What the reference checker answers for each file at 11:30 UTC on 14 January 2027, with the files of this folder and the type metadata of the spec (`../business-key-v0`, `../agent-permit-v0`, `../receipt-v0`). The keys, the permit and the receipt are valid, and each step is valid as its receiver checks it. The holder step of a key or of the permit is not run, because no one presents them here. The rules: [Part 6 clause 5.3](https://openbusinesstrust.eu/spec/part-6#clause-5.3), [Part 2 clause 8](https://openbusinesstrust.eu/spec/part-2#clause-8), [Part 11 clause 9](https://openbusinesstrust.eu/spec/part-11#clause-9), [Part 6 clause 5](https://openbusinesstrust.eu/spec/part-6#clause-5).

| File | Decoded |
| --- | --- |
| [`check-options.json`](examples-v0/check-options.json) | - |
| [`check-seller-key.json`](examples-v0/check-seller-key.json) | - |
| [`check-buyer-key.json`](examples-v0/check-buyer-key.json) | - |
| [`check-agent-permit.json`](examples-v0/check-agent-permit.json) | - |
| [`check-steps.json`](examples-v0/check-steps.json) | - |
| [`check-receipt.json`](examples-v0/check-receipt.json) | - |

Which file is which input of the reference checker:

| Option of the reference checker | In `check-options.json` | File |
| --- | --- | --- |
| `readIssuerList`: the list, `anchor`, `fetchedFrom` | `issuer_list` | [`issuer-list.jws`](examples-v0/issuer-list.jws), [`issuer-list-operator.der`](examples-v0/issuer-list-operator.der), read from `https://openbusinesstrust.eu/lists/issuers.jws` |
| `now` | `now` | `2027-01-14T11:30:00.000Z` |
| `revocationLists` | `revocation_lists` | [`example-authority-crl.der`](examples-v0/example-authority-crl.der) |
| `fetchCrl`: the CRL at each address | `crl_at` | [`example-authority-crl.der`](examples-v0/example-authority-crl.der), [`time-stamp-authority-crl.der`](examples-v0/time-stamp-authority-crl.der) |
| `fetchStatusList`: the list at each address | `status_lists` | [`key-status-list.jwt`](examples-v0/key-status-list.jwt), [`buyer-key-status-list.jwt`](examples-v0/buyer-key-status-list.jwt), [`permit-status-list.jwt`](examples-v0/permit-status-list.jwt), [`receipt-status-list.jwt`](examples-v0/receipt-status-list.jwt) |
| `checkKey`: the key, `typeMetadata` | `keys[]` | [`seller-key.sd-jwt`](examples-v0/seller-key.sd-jwt), [`buyer-key.sd-jwt`](examples-v0/buyer-key.sd-jwt) |
| `checkPermit`: the permit, `key`, `act`, `typeMetadata` | `permit` | [`agent-permit.sd-jwt`](examples-v0/agent-permit.sd-jwt), [`seller-key.sd-jwt`](examples-v0/seller-key.sd-jwt), the act `issue_invoice` |
| `checkStep`: the step, `signer`, `own`, `receivedAt`, `answered`, `terms`, `record` | `steps[]` | [`step-1-request.jwt`](examples-v0/step-1-request.jwt), [`step-2-quote.jwt`](examples-v0/step-2-quote.jwt), [`step-3-offer.jwt`](examples-v0/step-3-offer.jwt), [`step-4-quote.jwt`](examples-v0/step-4-quote.jwt), [`step-5-order.jwt`](examples-v0/step-5-order.jwt), [`step-6-accept.jwt`](examples-v0/step-6-accept.jwt); [`terms-request.txt`](examples-v0/terms-request.txt), [`terms-quote-1.txt`](examples-v0/terms-quote-1.txt), [`terms-offer.txt`](examples-v0/terms-offer.txt), [`terms-quote-2.txt`](examples-v0/terms-quote-2.txt) |
| `checkReceipt`: the receipt, `document`, `timeStamp`, `timeStampAnchors`, `typeMetadata` | `receipt`, `time_stamp_anchors` | [`receipt.sd-jwt`](examples-v0/receipt.sd-jwt), [`invoice.pdf`](examples-v0/invoice.pdf), [`receipt-time-stamp.tsr`](examples-v0/receipt-time-stamp.tsr), [`time-stamp-authority.der`](examples-v0/time-stamp-authority.der) |
| None: a copy for a person to read | `copies` | [`example-authority.der`](examples-v0/example-authority.der), [`example-seal.der`](examples-v0/example-seal.der), [`example-key-issuer-seal.der`](examples-v0/example-key-issuer-seal.der) |

Each `typeMetadata` is a file of the spec, outside this folder: `../business-key-v0/type-metadata.json`, `../agent-permit-v0/type-metadata.json`, `../receipt-v0/type-metadata.json`.

[`check-receipt.json`](examples-v0/check-receipt.json):

```json fold
{
  "checked": "receipt.sd-jwt",
  "at": "2027-01-14T11:30:00.000Z",
  "verdict": "valid",
  "complete": true,
  "time_stamp": {
    "at": "2027-01-14T11:00:05.000Z",
    "tsa": "OBT Example Time-Stamp Authority (not real)"
  },
  "status_as_of": null,
  "steps": [
    {
      "id": "parse",
      "ok": true,
      "code": "ok",
      "detail": "2 disclosure(s)"
    },
    {
      "id": "header",
      "ok": true,
      "code": "ok",
      "detail": "chain to the anchor \"OBT Example Root CA (not real)\""
    },
    {
      "id": "signature",
      "ok": true,
      "code": "ok",
      "detail": "signed by the certificate's key"
    },
    {
      "id": "timestamp",
      "ok": true,
      "code": "ok",
      "detail": "stamped 2027-01-14T11:00:05.000Z by \"OBT Example Time-Stamp Authority (not real)\": the chain is checked at that time"
    },
    {
      "id": "revocation",
      "ok": true,
      "code": "ok",
      "detail": "not revoked at 2027-01-14T11:00:05.000Z (CRL: OBT Example Root CA (not real) 2027-01-14T10:10:00.000Z)"
    },
    {
      "id": "disclosures",
      "ok": true,
      "code": "ok",
      "detail": "2 disclosure(s) match their digests"
    },
    {
      "id": "claims",
      "ok": true,
      "code": "ok",
      "detail": "the claims follow Annex A.1, clause 5 and the country annex"
    },
    {
      "id": "type",
      "ok": true,
      "code": "ok",
      "detail": "type https://openbusinesstrust.eu/vct/receipt/v0"
    },
    {
      "id": "time",
      "ok": true,
      "code": "ok",
      "detail": "in force until 2038-01-01"
    },
    {
      "id": "status",
      "ok": true,
      "code": "ok",
      "detail": "valid, read at 2027-01-14T11:10:00.000Z"
    },
    {
      "id": "binding",
      "ok": true,
      "code": "ok",
      "detail": "the file in hand is the document the receipt names (file_sha256)"
    }
  ]
}
```

## The lists and the certificates {#lists}

What a checker reads to trust the files: the issuer list, which names the two issuers and their services under the example authority; the status lists of each issuer's keys, of the permit and of the receipts; the revocation lists; and the certificates. The rule: [Part 5 clause 4](https://openbusinesstrust.eu/spec/part-5#clause-4).

| File | Decoded |
| --- | --- |
| [`issuer-list.jws`](examples-v0/issuer-list.jws) | [`issuer-list.json`](examples-v0/issuer-list.json) |
| [`issuer-list-operator.der`](examples-v0/issuer-list-operator.der) | [`issuer-list-operator.json`](examples-v0/issuer-list-operator.json) |
| [`key-status-list.jwt`](examples-v0/key-status-list.jwt) | [`key-status-list.json`](examples-v0/key-status-list.json) |
| [`buyer-key-status-list.jwt`](examples-v0/buyer-key-status-list.jwt) | [`buyer-key-status-list.json`](examples-v0/buyer-key-status-list.json) |
| [`permit-status-list.jwt`](examples-v0/permit-status-list.jwt) | [`permit-status-list.json`](examples-v0/permit-status-list.json) |
| [`receipt-status-list.jwt`](examples-v0/receipt-status-list.jwt) | [`receipt-status-list.json`](examples-v0/receipt-status-list.json) |
| [`example-authority.der`](examples-v0/example-authority.der) | [`example-authority.json`](examples-v0/example-authority.json) |
| [`example-seal.der`](examples-v0/example-seal.der) | [`example-seal.json`](examples-v0/example-seal.json) |
| [`example-key-issuer-seal.der`](examples-v0/example-key-issuer-seal.der) | [`example-key-issuer-seal.json`](examples-v0/example-key-issuer-seal.json) |
| [`example-authority-crl.der`](examples-v0/example-authority-crl.der) | [`example-authority-crl.json`](examples-v0/example-authority-crl.json) |
| [`time-stamp-authority.der`](examples-v0/time-stamp-authority.der) | [`time-stamp-authority.json`](examples-v0/time-stamp-authority.json) |
| [`time-stamp-authority-crl.der`](examples-v0/time-stamp-authority-crl.der) | [`time-stamp-authority-crl.json`](examples-v0/time-stamp-authority-crl.json) |

[`issuer-list.json`](examples-v0/issuer-list.json):

```json fold
{
  "header": {
    "alg": "ES256",
    "iat": 1799913600,
    "x5c": [
      "MIIB8DCCAZagAwIBAgIQAQfRnKhaQU+WshzpanDCIDAKBggqhkjOPQQDAjBpMQswCQYDVQQGEwJQVDEtMCsGA1UECgwkT0JUIEV4YW1wbGUgTGlzdCBPcGVyYXRvciAobm90IHJlYWwpMSswKQYDVQQDDCJPQlQgZXhhbXBsZSBpc3N1ZXIgbGlzdCAobm90IHJlYWwpMB4XDTI2MTIwMTAwMDAwMFoXDTI4MDEwMTAwMDAwMFowaTELMAkGA1UEBhMCUFQxLTArBgNVBAoMJE9CVCBFeGFtcGxlIExpc3QgT3BlcmF0b3IgKG5vdCByZWFsKTErMCkGA1UEAwwiT0JUIGV4YW1wbGUgaXNzdWVyIGxpc3QgKG5vdCByZWFsKTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABO8+aQLPbZuMLCT9M0dsnqgWy4VCzp0Y0Wm7S9OWXqhdj4nCJSy1ol4314POX7w34s5L5BD3O4e8nOLFSfsY1HCjIDAeMAwGA1UdEwEB/wQCMAAwDgYDVR0PAQH/BAQDAgCAMAoGCCqGSM49BAMCA0gAMEUCIBrtKxbzGFTriUCc4suUzGEcaCAvuTK/v1KdXZDqjtOgAiEAoK8hIfq8TKRGGswyP9CpHiaGKjP+22m4RgzQ+uzrXa0="
    ]
  },
  "payload": {
    "LoTE": {
      "ListAndSchemeInformation": {
        "LoTEVersionIdentifier": 1,
        "LoTESequenceNumber": 12,
        "LoTEType": "https://openbusinesstrust.eu/ns/lote/v0/IssuersList",
        "SchemeOperatorName": [
          {
            "lang": "en",
            "value": "OBT Example List Operator (not real)"
          }
        ],
        "SchemeOperatorAddress": {
          "SchemeOperatorPostalAddress": [
            {
              "lang": "en",
              "StreetAddress": "Rua do Exemplo 1",
              "Locality": "Lisboa",
              "PostalCode": "1000-001",
              "Country": "PT"
            }
          ],
          "SchemeOperatorElectronicAddress": [
            {
              "lang": "en",
              "uriValue": "mailto:lists@operator.example"
            },
            {
              "lang": "en",
              "uriValue": "https://operator.example/"
            }
          ]
        },
        "SchemeName": [
          {
            "lang": "en",
            "value": "PT:OBT issuer list"
          }
        ],
        "SchemeInformationURI": [
          {
            "lang": "en",
            "uriValue": "https://openbusinesstrust.eu/spec/part-5"
          },
          {
            "lang": "en",
            "uriValue": "https://openbusinesstrust.eu/lists/archive/"
          }
        ],
        "StatusDeterminationApproach": "https://openbusinesstrust.eu/ns/lote/v0/IssuersList/StatusDetn",
        "SchemeTypeCommunityRules": [
          {
            "lang": "en",
            "uriValue": "https://openbusinesstrust.eu/ns/lote/v0/IssuersList/schemerules"
          }
        ],
        "SchemeTerritory": "PT",
        "PolicyOrLegalNotice": [
          {
            "LoTEPolicy": {
              "lang": "en",
              "uriValue": "https://openbusinesstrust.eu/spec/part-9#clause-12"
            }
          }
        ],
        "HistoricalInformationPeriod": 65535,
        "ListIssueDateTime": "2027-01-14T08:00:00Z",
        "NextUpdate": "2027-01-15T08:00:00Z",
        "DistributionPoints": [
          "https://openbusinesstrust.eu/lists/issuers.jws"
        ]
      },
      "TrustedEntitiesList": [
        {
          "TrustedEntityInformation": {
            "TEName": [
              {
                "lang": "en",
                "value": "Example Issuer, Lda. (not real)"
              }
            ],
            "TETradeName": [
              {
                "lang": "en",
                "value": "VATPT-000000000"
              }
            ],
            "TEAddress": {
              "TEPostalAddress": [
                {
                  "lang": "en",
                  "StreetAddress": "Rua do Exemplo 1",
                  "Locality": "Lisboa",
                  "PostalCode": "1000-001",
                  "Country": "PT"
                }
              ],
              "TEElectronicAddress": [
                {
                  "lang": "en",
                  "uriValue": "mailto:credentials@issuer.example"
                },
                {
                  "lang": "en",
                  "uriValue": "https://issuer.example/"
                }
              ]
            },
            "TEInformationURI": [
              {
                "lang": "en",
                "uriValue": "https://issuer.example/terms"
              },
              {
                "lang": "en",
                "uriValue": "https://issuer.example/obt-issuer-test-report.jws"
              }
            ]
          },
          "TrustedEntityServices": [
            {
              "ServiceInformation": {
                "ServiceTypeIdentifier": "https://openbusinesstrust.eu/ns/lote/v0/SvcType/BusinessKey/Issuance",
                "ServiceName": [
                  {
                    "lang": "en",
                    "value": "Business Keys"
                  }
                ],
                "ServiceDigitalIdentity": {
                  "X509Certificates": [
                    {
                      "val": "MIIB5jCCAYygAwIBAgIQAcFrqKWMglnwhvRH3d/BmzAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMGExCzAJBgNVBAYTAlBUMSkwJwYDVQQKDCBPQlQgRXhhbXBsZSBBdXRob3JpdHkgKG5vdCByZWFsKTEnMCUGA1UEAwweT0JUIEV4YW1wbGUgUm9vdCBDQSAobm90IHJlYWwpMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE8T99oS9HYf5/WtBX2g4MIcih3OZ+J1Y5RdS7yqtD0CGWZL36BfxvFwoDx2DOFg3w3T/WjPEDbm/9ujHHQf1FxKMmMCQwEgYDVR0TAQH/BAgwBgEB/wIBADAOBgNVHQ8BAf8EBAMCAAYwCgYIKoZIzj0EAwIDSAAwRQIgLAGaLuqzI8ZTG32XM0oAujKDS/s5/oNtya2YfRIIlSYCIQCZsGwiIRTqmWl+mqRXeF+b1XTLODIkTV7lT5+QU47RqQ=="
                    }
                  ]
                },
                "ServiceStatus": "https://openbusinesstrust.eu/ns/lote/v0/SvcStatus/granted",
                "StatusStartingTime": "2026-11-15T09:00:00Z",
                "ServiceInformationExtensions": [
                  {
                    "OBTSealPolicies": [
                      "2.999.1"
                    ]
                  },
                  {
                    "OBTFacts": [
                      "business.country",
                      "business.tax_id",
                      "business.name",
                      "business.legal_form",
                      "business.vat_id",
                      "facts.vat_number_valid",
                      "facts.activity_registered_at_least_years",
                      "facts.tax_portal_access_proven"
                    ]
                  }
                ]
              }
            },
            {
              "ServiceInformation": {
                "ServiceTypeIdentifier": "https://openbusinesstrust.eu/ns/lote/v0/SvcType/Receipt/Issuance",
                "ServiceName": [
                  {
                    "lang": "en",
                    "value": "Compliance Receipts"
                  }
                ],
                "ServiceDigitalIdentity": {
                  "X509Certificates": [
                    {
                      "val": "MIIB5jCCAYygAwIBAgIQAcFrqKWMglnwhvRH3d/BmzAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMGExCzAJBgNVBAYTAlBUMSkwJwYDVQQKDCBPQlQgRXhhbXBsZSBBdXRob3JpdHkgKG5vdCByZWFsKTEnMCUGA1UEAwweT0JUIEV4YW1wbGUgUm9vdCBDQSAobm90IHJlYWwpMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE8T99oS9HYf5/WtBX2g4MIcih3OZ+J1Y5RdS7yqtD0CGWZL36BfxvFwoDx2DOFg3w3T/WjPEDbm/9ujHHQf1FxKMmMCQwEgYDVR0TAQH/BAgwBgEB/wIBADAOBgNVHQ8BAf8EBAMCAAYwCgYIKoZIzj0EAwIDSAAwRQIgLAGaLuqzI8ZTG32XM0oAujKDS/s5/oNtya2YfRIIlSYCIQCZsGwiIRTqmWl+mqRXeF+b1XTLODIkTV7lT5+QU47RqQ=="
                    }
                  ]
                },
                "ServiceStatus": "https://openbusinesstrust.eu/ns/lote/v0/SvcStatus/granted",
                "StatusStartingTime": "2026-11-15T09:00:00Z",
                "ServiceInformationExtensions": [
                  {
                    "OBTSealPolicies": [
                      "2.999.1"
                    ]
                  }
                ]
              }
            }
          ]
        },
        {
          "TrustedEntityInformation": {
            "TEName": [
              {
                "lang": "en",
                "value": "Example Key Issuer GmbH (not real)"
              }
            ],
            "TETradeName": [
              {
                "lang": "en",
                "value": "VATDE-987654321"
              }
            ],
            "TEAddress": {
              "TEPostalAddress": [
                {
                  "lang": "en",
                  "StreetAddress": "Beispielweg 1",
                  "Locality": "Berlin",
                  "PostalCode": "10115",
                  "Country": "DE"
                }
              ],
              "TEElectronicAddress": [
                {
                  "lang": "en",
                  "uriValue": "mailto:credentials@keys.example"
                },
                {
                  "lang": "en",
                  "uriValue": "https://keys.example/"
                }
              ]
            },
            "TEInformationURI": [
              {
                "lang": "en",
                "uriValue": "https://keys.example/terms"
              },
              {
                "lang": "en",
                "uriValue": "https://keys.example/obt-issuer-test-report.jws"
              }
            ]
          },
          "TrustedEntityServices": [
            {
              "ServiceInformation": {
                "ServiceTypeIdentifier": "https://openbusinesstrust.eu/ns/lote/v0/SvcType/BusinessKey/Issuance",
                "ServiceName": [
                  {
                    "lang": "en",
                    "value": "Business Keys"
                  }
                ],
                "ServiceDigitalIdentity": {
                  "X509Certificates": [
                    {
                      "val": "MIIB5jCCAYygAwIBAgIQAcFrqKWMglnwhvRH3d/BmzAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMGExCzAJBgNVBAYTAlBUMSkwJwYDVQQKDCBPQlQgRXhhbXBsZSBBdXRob3JpdHkgKG5vdCByZWFsKTEnMCUGA1UEAwweT0JUIEV4YW1wbGUgUm9vdCBDQSAobm90IHJlYWwpMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE8T99oS9HYf5/WtBX2g4MIcih3OZ+J1Y5RdS7yqtD0CGWZL36BfxvFwoDx2DOFg3w3T/WjPEDbm/9ujHHQf1FxKMmMCQwEgYDVR0TAQH/BAgwBgEB/wIBADAOBgNVHQ8BAf8EBAMCAAYwCgYIKoZIzj0EAwIDSAAwRQIgLAGaLuqzI8ZTG32XM0oAujKDS/s5/oNtya2YfRIIlSYCIQCZsGwiIRTqmWl+mqRXeF+b1XTLODIkTV7lT5+QU47RqQ=="
                    }
                  ]
                },
                "ServiceStatus": "https://openbusinesstrust.eu/ns/lote/v0/SvcStatus/granted",
                "StatusStartingTime": "2026-11-15T09:00:00Z",
                "ServiceInformationExtensions": [
                  {
                    "OBTSealPolicies": [
                      "2.999.1"
                    ]
                  },
                  {
                    "OBTFacts": [
                      "business.country",
                      "business.name",
                      "business.legal_form",
                      "business.vat_id",
                      "facts.vat_number_valid",
                      "facts.holder_identity_assurance"
                    ]
                  }
                ]
              }
            }
          ]
        }
      ]
    }
  }
}
```
