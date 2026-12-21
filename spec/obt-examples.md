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
      "MIICazCCAhGgAwIBAgIQASUEQ72JCyK5MrsO1uWY4zAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMHcxCzAJBgNVBAYTAlBUMSgwJgYDVQQKDB9FeGFtcGxlIElzc3VlciwgTGRhLiAobm90IHJlYWwpMRgwFgYDVQRhEw9WQVRQVC0wMDAwMDAwMDAxJDAiBgNVBAMMG09CVCBFeGFtcGxlIFNlYWwgKG5vdCByZWFsKTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABOQln06n0RPv973Z9gNp+ntLo2fWNRvG95df82tvqmULRvFeEI1tv/CAQvIukl/gQjmpj27e+c8l1YewL6ma0bijgZQwgZEwDAYDVR0TAQH/BAIwADAOBgNVHQ8BAf8EBAMCAMAwIQYDVR0RBBowGIYWaHR0cHM6Ly9pc3N1ZXIuZXhhbXBsZTA8BgNVHR8ENTAzMDGgL6AthitodHRwczovL2NhLmV4YW1wbGUvY3JsL29idC1leGFtcGxlLXJvb3QuY3JsMBAGA1UdIAQJMAcwBQYDiDcBMAoGCCqGSM49BAMCA0gAMEUCIHPZfc0eSO+rsL8weKhkpBPRu4rkQgHd4SlWa4ColEMfAiEA6X174vzS4H44WMZDRjvdWM4/AuChoSP9iurvc4zkHDs="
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
        "x": "YcHHhCQn40Sme0mOb9uhEIGghtPthnHdP74jYTflLaY",
        "y": "Qz9A6tOxn80zYS7ZBZ73I3vyQPju4YjYxpLZepRYMS4"
      }
    },
    "status": {
      "status_list": {
        "idx": 40,
        "uri": "https://openbusinesstrust.eu/status/issuer-example/keys/1"
      }
    },
    "obt": {
      "rev_id": "10457058932336121267",
      "business": {
        "country": "PT",
        "legal_form": "sole_trader",
        "_sd": [
          "9t4RzvHu-dPMTmDUYNlZSj52k3GZDbVGLNlnE-KpEEY",
          "OA3YiGiYEoJHm8UfJSosLGsp5oCBMpoiVFZCSYqSNts",
          "QjM-dIU8WGLS5JAORhMnYMPR2zY7cuG_owpjZnH2lco",
          "V22LQZN5HlKFyPhw58nTVGYfBhK3-1vmw7WDe7R0qZk",
          "Xo-GWbQtyIlM0mgsK_F3YrrAl7be0vcpERc6Cj3Wd80",
          "ZBPfsVyHGr6eR4CmXL3NUXcfniYg_g3H7a0BlBASsMw",
          "sF-1GJWA1KnCqzXmIY18RYcbZSz0IpttQAPTYmLkBbk"
        ]
      },
      "facts": {
        "vat_number_valid": true,
        "activity_registered_at_least_years": 1,
        "tax_portal_access_proven": true,
        "_sd": [
          "BfPNgYlazADpPVmrkN05b5jYH_MUI2UCONdm9gWwBYQ",
          "gWKwMlmDeIGSa4TJqoR0d7fzwfPU6Sf7xKaJ8cUDxfM",
          "oZpzKNknuN5Tra_ANps9L8sYomxa9mtJTDZXnhjaZPE",
          "ohnslB0-GzFG5ECOWNuN5tZr3FqUfd4ZwhBzd6CHPkI"
        ]
      },
      "checked": {
        "business.country": {
          "as_of": "2027-01-10",
          "source": "PT-AT",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:AQwa2IOr0Ug5mK_8Cv4ZaUW_GzG6oVFIPdNDtROo6nc"
          }
        },
        "business.legal_form": {
          "as_of": "2027-01-10",
          "source": "PT-AT",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:AQwa2IOr0Ug5mK_8Cv4ZaUW_GzG6oVFIPdNDtROo6nc"
          }
        },
        "facts.vat_number_valid": {
          "as_of": "2027-01-10",
          "source": "VIES",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/vies/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:2EtYDt8m8YH75hHqDce8aIyX3Vt7ugqXyQB1zCMNG3g"
          }
        },
        "facts.activity_registered_at_least_years": {
          "as_of": "2027-01-10",
          "source": "PT-AT",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/tax-register/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:ZsV22frWeTW1E1rh1Vnh7lm38s4XwHGVwD12ymu8ANQ"
          }
        },
        "facts.tax_portal_access_proven": {
          "as_of": "2027-01-10",
          "source": "PT-AT",
          "evidence": {
            "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
            "by": "VATPT-000000000",
            "proof_digest": "blinded-sha256:AQwa2IOr0Ug5mK_8Cv4ZaUW_GzG6oVFIPdNDtROo6nc"
          }
        },
        "_sd": [
          "0MDPsbFInsX8QpUHCTyytY9M6pmvxI1WuT8Y2LPX3G8",
          "8u2EpzwTv_1eZwnRFQh3KfZ0ylDApaORQjqgu9zCX_0",
          "JMRmSLl-gSXxn67PbXuohIvPtnZrkR64rlLPYwVgziQ",
          "L-XV3MmQSLkp7bv3yQVlHsYiYIBTCQJH9HT6GwABUZI",
          "OrOBCgWOnIJctsPAayWWUSsC9k10e0Rptspuo7htf90",
          "YdRNwFRZpS9KPV1kBlr66KORDpoQ8EX9mTtqxS2rhEw",
          "_Vpg_Lcc1KDyBQuJbrdeiVHqbTNrgZhGgRhqEuIJlnE",
          "zijMOAT5FtIT2glVdFpuDI9nzHvrQjJT-VX4GYxJLwc",
          "zr6WAhUfNSFXSJYOIY-U-n6HFXoYNakWz4YLZo4AGVk"
        ]
      }
    },
    "_sd_alg": "sha-256"
  },
  "disclosures": [
    {
      "digest": "OA3YiGiYEoJHm8UfJSosLGsp5oCBMpoiVFZCSYqSNts",
      "salt": "wYwDfkYcw8AvOA-HETNurw",
      "name": "name",
      "value": "Marta Costa (not real)"
    },
    {
      "digest": "zijMOAT5FtIT2glVdFpuDI9nzHvrQjJT-VX4GYxJLwc",
      "salt": "hl-eRJpzNcX65Q9tZTb07w",
      "name": "business.name",
      "value": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:AQwa2IOr0Ug5mK_8Cv4ZaUW_GzG6oVFIPdNDtROo6nc"
        }
      }
    },
    {
      "digest": "ZBPfsVyHGr6eR4CmXL3NUXcfniYg_g3H7a0BlBASsMw",
      "salt": "UYIKQbSHUMyXweuAppeZEA",
      "name": "tax_id",
      "value": "PT123456780"
    },
    {
      "digest": "8u2EpzwTv_1eZwnRFQh3KfZ0ylDApaORQjqgu9zCX_0",
      "salt": "eZh4SSO_RE9h9LkI1rC9sQ",
      "name": "business.tax_id",
      "value": {
        "as_of": "2027-01-10",
        "source": "PT-AT",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/tax-portal-login/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:AQwa2IOr0Ug5mK_8Cv4ZaUW_GzG6oVFIPdNDtROo6nc"
        }
      }
    },
    {
      "digest": "9t4RzvHu-dPMTmDUYNlZSj52k3GZDbVGLNlnE-KpEEY",
      "salt": "gHUZu9WnC-mnFdV9oJV_hg",
      "name": "vat_id",
      "value": "PT123456780"
    },
    {
      "digest": "0MDPsbFInsX8QpUHCTyytY9M6pmvxI1WuT8Y2LPX3G8",
      "salt": "1kQfMivgAlrba1lwcBDkjQ",
      "name": "business.vat_id",
      "value": {
        "as_of": "2027-01-10",
        "source": "VIES",
        "evidence": {
          "type": "https://openbusinesstrust.eu/evidence/vies/v0",
          "by": "VATPT-000000000",
          "proof_digest": "blinded-sha256:2EtYDt8m8YH75hHqDce8aIyX3Vt7ugqXyQB1zCMNG3g"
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
        "x": "5iX6puFN8oXECG2swIW63OvWvRPd85pvK7c3X5v2-x0",
        "y": "Tj3OwAjMwO3jezSS0VPemH48SKwIoE0erW9cmbqA3DI"
      }
    },
    "status": {
      "status_list": {
        "idx": 1,
        "uri": "https://seller.example/obt/permits/1"
      }
    },
    "subAttrs": [
      {
        "sub_id": "obt-key:sha256:oBZiSOB-wqpOsEoLWDpGPozjhYmItLSFaCvn5YxNR2k",
        "attrs": {
          "country": "PT",
          "legal_form": "sole_trader",
          "_sd": [
            "XcHIPrvwJCnbxwakM4UADIyxSpKQ21d0NSLXNqDpN_c",
            "uRYw-BmzaWUXuKGPjJPrQg-txACrp0F9zs2xTmhS2X0",
            "waVY0xpG-asxl2b3aftxNChGTrvEFHt3IEoblDodABU"
          ]
        }
      }
    ],
    "_sd_alg": "sha-256",
    "obt": {
      "rev_id": "18265503919627308539",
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
      "digest": "waVY0xpG-asxl2b3aftxNChGTrvEFHt3IEoblDodABU",
      "salt": "Sy47JYnW4PF8awgPO9d_QQ",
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
      "deal": "txS4BmHTGeQoaeiMV3IKuQ",
      "from": "obt-key:sha256:o7qmo_dmJ1ernLDd8D3yhuxRnbMpXLEpZ_TjrkupEBU",
      "to": "obt-key:sha256:oBZiSOB-wqpOsEoLWDpGPozjhYmItLSFaCvn5YxNR2k",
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
      "deal": "txS4BmHTGeQoaeiMV3IKuQ",
      "from": "obt-key:sha256:oBZiSOB-wqpOsEoLWDpGPozjhYmItLSFaCvn5YxNR2k",
      "to": "obt-key:sha256:o7qmo_dmJ1ernLDd8D3yhuxRnbMpXLEpZ_TjrkupEBU",
      "answers": "sha256:0BmE_J3DrjIe-i0RcUrzUej0qeb3Ohgs60fRzyN6X5w",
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
      "deal": "txS4BmHTGeQoaeiMV3IKuQ",
      "from": "obt-key:sha256:o7qmo_dmJ1ernLDd8D3yhuxRnbMpXLEpZ_TjrkupEBU",
      "to": "obt-key:sha256:oBZiSOB-wqpOsEoLWDpGPozjhYmItLSFaCvn5YxNR2k",
      "answers": "sha256:UAZf3ttK2piOODLBslUaux6kNg_gp_CIpukRkXcc-rY",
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
      "deal": "txS4BmHTGeQoaeiMV3IKuQ",
      "from": "obt-key:sha256:o7qmo_dmJ1ernLDd8D3yhuxRnbMpXLEpZ_TjrkupEBU",
      "to": "obt-key:sha256:oBZiSOB-wqpOsEoLWDpGPozjhYmItLSFaCvn5YxNR2k",
      "answers": "sha256:e_XU5yq8aqvAF9IKKo7adzVaIFzdqKbT0DYMqBlkBCU",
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
      "deal": "txS4BmHTGeQoaeiMV3IKuQ",
      "from": "obt-key:sha256:oBZiSOB-wqpOsEoLWDpGPozjhYmItLSFaCvn5YxNR2k",
      "to": "obt-key:sha256:o7qmo_dmJ1ernLDd8D3yhuxRnbMpXLEpZ_TjrkupEBU",
      "answers": "sha256:eXflwCrPd203RA_W41fkStEZAMQAqgkz6vdJf5OKQC8"
    }
  }
}
```

## The invoice {#invoice}

The seller's agent (`app_example`) issues the invoice FT 2027/7, as a PDF: €1,000.00, VAT €0.00. Before it seals the receipt, the issuer checks in its own record of connected apps that this app may issue, and it checks the buyer's VAT number in VIES. The receipt's `checks` say so (`buyer_vat_number`, `app_may_issue`). A version 0 receipt names the app, not the [Agent Permit](https://openbusinesstrust.eu/spec/examples#mandate) (Part 2 OBT-PMT-8.5-01, open): the permit is checked on its own, in the check below. The rules: [Part 11 clause 8.6](https://openbusinesstrust.eu/spec/part-11#clause-8.6), [Part 2 clause 8.5](https://openbusinesstrust.eu/spec/part-2#clause-8.5).

| File | Decoded |
| --- | --- |
| [`invoice.pdf`](examples-v0/invoice.pdf) | - |

Its SHA-256 is `b6d0a7851319cf872f71223005d87aa29a3c375f815d0e9a479790288f8989d1`. The receipt names it in `document.file_sha256`, and the acceptance in `document.deal_steps`.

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
      "MIICazCCAhGgAwIBAgIQASUEQ72JCyK5MrsO1uWY4zAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMHcxCzAJBgNVBAYTAlBUMSgwJgYDVQQKDB9FeGFtcGxlIElzc3VlciwgTGRhLiAobm90IHJlYWwpMRgwFgYDVQRhEw9WQVRQVC0wMDAwMDAwMDAxJDAiBgNVBAMMG09CVCBFeGFtcGxlIFNlYWwgKG5vdCByZWFsKTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABOQln06n0RPv973Z9gNp+ntLo2fWNRvG95df82tvqmULRvFeEI1tv/CAQvIukl/gQjmpj27e+c8l1YewL6ma0bijgZQwgZEwDAYDVR0TAQH/BAIwADAOBgNVHQ8BAf8EBAMCAMAwIQYDVR0RBBowGIYWaHR0cHM6Ly9pc3N1ZXIuZXhhbXBsZTA8BgNVHR8ENTAzMDGgL6AthitodHRwczovL2NhLmV4YW1wbGUvY3JsL29idC1leGFtcGxlLXJvb3QuY3JsMBAGA1UdIAQJMAcwBQYDiDcBMAoGCCqGSM49BAMCA0gAMEUCIHPZfc0eSO+rsL8weKhkpBPRu4rkQgHd4SlWa4ColEMfAiEA6X174vzS4H44WMZDRjvdWM4/AuChoSP9iurvc4zkHDs="
    ],
    "iat": 1799924400
  },
  "payload": {
    "iss": "https://issuer.example",
    "iss_reg_id": "VATPT-000000000",
    "vct": "https://openbusinesstrust.eu/vct/receipt/v0",
    "vct#integrity": "sha256-VhQCRs5Omw1xqMA73nCw3kxqCveX/JzOxrYIg1RSzI8=",
    "jti": "aMpTSaqJclOZzSwiB288ow",
    "iat": 1799924400,
    "nbf": 1799924400,
    "exp": 2145916800,
    "status": {
      "status_list": {
        "idx": 37,
        "uri": "https://openbusinesstrust.eu/status/issuer-example/receipts/1"
      }
    },
    "obt": {
      "rev_id": "3832716486307448682",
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
        "file_sha256": "b6d0a7851319cf872f71223005d87aa29a3c375f815d0e9a479790288f8989d1",
        "source": "issued_by_issuer",
        "address": "https://issuer.example/obt/r/p0yWnzgczFt93lyhs5b-6A",
        "line_count": 1,
        "deal_steps": [
          "sha256:ZOlcSjgvr411LJrc0ffBdfcevxUEZJpn-nN2ZHCziT0"
        ]
      },
      "seller": {
        "country": "PT",
        "vat_id_on_document": true,
        "_sd": [
          "-6kJDubCU6kgTuVtD21IdLQf75HM0aQkzMH6FLuX9pU",
          "Uee0hnxVvUVrhP8AHaKiVLtU4KDBj7uMJeAhV6JQNq0",
          "mdMiYsloLyqBu0qzZl2vdY2Ni3WZXp4BhLepyCtYlOA"
        ]
      },
      "buyer": {
        "country": "DE",
        "is_business": true,
        "business_proof": "vies_number_valid",
        "vat_id_on_document": true,
        "_sd": [
          "gY8fXYRNzdvt-bR7KNRu94riMeaOeKEkEdnOoeTbs0M",
          "tCJrVJcgcAQAuIbSCq2J-ePyfimGEV2WK4dC_rScUR4",
          "zCycn2dWIoJQETmccuhjOVxWb9KrgZ04ohYrwsfvf70"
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
          "proof_digest": "blinded-sha256:KlLuc5k6EcWZqfr7bPFGs7SJPafdLOFLd9BtCQkw_Iw",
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
      "digest": "Uee0hnxVvUVrhP8AHaKiVLtU4KDBj7uMJeAhV6JQNq0",
      "salt": "D2wK09GtpQvfLeG4TQ4sOA",
      "name": "tax_id",
      "value": "PT123456780"
    },
    {
      "digest": "zCycn2dWIoJQETmccuhjOVxWb9KrgZ04ohYrwsfvf70",
      "salt": "DlyRkjSlcWWz11WdPgmJvA",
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
      "MIIB7zCCAZagAwIBAgIQAYcmb3j9iFbXxZ+miw+qojAKBggqhkjOPQQDAjBpMQswCQYDVQQGEwJQVDEtMCsGA1UECgwkT0JUIEV4YW1wbGUgTGlzdCBPcGVyYXRvciAobm90IHJlYWwpMSswKQYDVQQDDCJPQlQgZXhhbXBsZSBpc3N1ZXIgbGlzdCAobm90IHJlYWwpMB4XDTI2MTIwMTAwMDAwMFoXDTI4MDEwMTAwMDAwMFowaTELMAkGA1UEBhMCUFQxLTArBgNVBAoMJE9CVCBFeGFtcGxlIExpc3QgT3BlcmF0b3IgKG5vdCByZWFsKTErMCkGA1UEAwwiT0JUIGV4YW1wbGUgaXNzdWVyIGxpc3QgKG5vdCByZWFsKTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABOQhGdcjp4e7pIYIukLoK5PPbDqH87sBQU2HDnZnNE1Kg9SYMuRLnp1MbuJNL/yURRNAeoTG3cND4RMAkN5KkvijIDAeMAwGA1UdEwEB/wQCMAAwDgYDVR0PAQH/BAQDAgCAMAoGCCqGSM49BAMCA0cAMEQCIAMZcD/2/K5sseG+HrP9sYvGnnVDr/E6mRnzlIBTNhkxAiBC1EuqnUcT+vKQk4e5tXsPTHyJuwsyNQ7PgAnxnXKm+g=="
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
                      "val": "MIIB5zCCAYygAwIBAgIQAaRfC/nKF8hsS9eki+BK9zAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMGExCzAJBgNVBAYTAlBUMSkwJwYDVQQKDCBPQlQgRXhhbXBsZSBBdXRob3JpdHkgKG5vdCByZWFsKTEnMCUGA1UEAwweT0JUIEV4YW1wbGUgUm9vdCBDQSAobm90IHJlYWwpMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEFuBm1wgE2ZOpyKyOuPrg0QM5DlGnqgZ110EEJDyuRddgdQFuszcLPZdpcHkZxd4XHm3yM3vGdJ8hzdHQG0YP8KMmMCQwEgYDVR0TAQH/BAgwBgEB/wIBADAOBgNVHQ8BAf8EBAMCAAYwCgYIKoZIzj0EAwIDSQAwRgIhAIuPzcBRCSGZ+/7Vzbsl4fwRipaPFoiP7gSYxv1jtM0gAiEA16Lku615AiE44ELU6VXKVR/dX4eBkIMpngJcswjHTbg="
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
                      "val": "MIIB5zCCAYygAwIBAgIQAaRfC/nKF8hsS9eki+BK9zAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMGExCzAJBgNVBAYTAlBUMSkwJwYDVQQKDCBPQlQgRXhhbXBsZSBBdXRob3JpdHkgKG5vdCByZWFsKTEnMCUGA1UEAwweT0JUIEV4YW1wbGUgUm9vdCBDQSAobm90IHJlYWwpMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEFuBm1wgE2ZOpyKyOuPrg0QM5DlGnqgZ110EEJDyuRddgdQFuszcLPZdpcHkZxd4XHm3yM3vGdJ8hzdHQG0YP8KMmMCQwEgYDVR0TAQH/BAgwBgEB/wIBADAOBgNVHQ8BAf8EBAMCAAYwCgYIKoZIzj0EAwIDSQAwRgIhAIuPzcBRCSGZ+/7Vzbsl4fwRipaPFoiP7gSYxv1jtM0gAiEA16Lku615AiE44ELU6VXKVR/dX4eBkIMpngJcswjHTbg="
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
                      "val": "MIIB5zCCAYygAwIBAgIQAaRfC/nKF8hsS9eki+BK9zAKBggqhkjOPQQDAjBhMQswCQYDVQQGEwJQVDEpMCcGA1UECgwgT0JUIEV4YW1wbGUgQXV0aG9yaXR5IChub3QgcmVhbCkxJzAlBgNVBAMMHk9CVCBFeGFtcGxlIFJvb3QgQ0EgKG5vdCByZWFsKTAeFw0yNjExMDEwMDAwMDBaFw00MTAxMDEwMDAwMDBaMGExCzAJBgNVBAYTAlBUMSkwJwYDVQQKDCBPQlQgRXhhbXBsZSBBdXRob3JpdHkgKG5vdCByZWFsKTEnMCUGA1UEAwweT0JUIEV4YW1wbGUgUm9vdCBDQSAobm90IHJlYWwpMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEFuBm1wgE2ZOpyKyOuPrg0QM5DlGnqgZ110EEJDyuRddgdQFuszcLPZdpcHkZxd4XHm3yM3vGdJ8hzdHQG0YP8KMmMCQwEgYDVR0TAQH/BAgwBgEB/wIBADAOBgNVHQ8BAf8EBAMCAAYwCgYIKoZIzj0EAwIDSQAwRgIhAIuPzcBRCSGZ+/7Vzbsl4fwRipaPFoiP7gSYxv1jtM0gAiEA16Lku615AiE44ELU6VXKVR/dX4eBkIMpngJcswjHTbg="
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
