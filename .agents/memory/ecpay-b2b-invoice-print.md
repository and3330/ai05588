---
name: ECPay B2B (統編) invoice must print
description: Why company tax-ID invoices require Print=1 + address and no carrier in the ECPay issuance flow.
---

# ECPay B2B (統編) invoice rules

When an invoice carries a `CustomerIdentifier` (統一編號/統編, a company tax ID), ECPay
treats it as a B2B (三聯式) invoice. ECPay then enforces:
- `Print` MUST be `"1"` (paper invoice). A B2B invoice cannot be a carrier/B2C e-invoice.
- `CarrierType` / `CarrierNum` MUST be empty.
- `Donation` MUST be `"0"`.
- A paper invoice (`Print=1`) requires `CustomerAddr` for mailing.

**Why:** Sending a 統編 with `Print="0"` (or with a carrier) makes ECPay reject the
request with: `客戶資訊已填入統編，須請選擇載具類別或索取紙本發票`. A previous version
downgraded `Print` to `"0"` whenever the address was blank — which silently produced
exactly this rejection for every B2B invoice issued without an address.

**How to apply:** In the manual issuance flow, validate that a 統編 is 8 chars and that
an address is present BEFORE calling ECPay (return a clear 400 otherwise), and force
`Print="1"`, empty carrier, `Donation="0"` for any invoice that has a 統編. Mirror the
required-address rule in the admin modal UI so admins fix it before submitting.
