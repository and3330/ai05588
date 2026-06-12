---
name: Checkout display currency is decorative
description: How /checkout localises the price by region, and why the displayed currency must never imply a non-TWD charge.
---

The seminar /checkout headline price switches currency by visitor region
(detected via GET /api/geo, same endpoint as the /globalmysg pages).

**Rule:** the currency switch is DISPLAY-ONLY. Every payment gateway wired into
checkout (Stripe, ECPay, NewebPay, Airwallex, pay4u) charges in **TWD** off the
fixed NT$ base. So any non-TWD view MUST keep an explicit note that the actual
charge is in TWD (e.g. "實際以台幣 NT$ 6,888 收款 ／ 約 USD 220"), and analytics
events MUST stay `currency: "TWD"`.

**Why:** showing only a foreign headline (e.g. RM 885) with no TWD disclosure
invites chargebacks/disputes when the card statement shows a TWD amount. The
amounts are equivalent but the buyer must see the real settlement currency.

**How to apply:**
- Resolve currency: `null`/geo-fail → TWD (default, core TW audience); mapped
  countries (TW/HK/MO/MY/SG) → their currency; any other known country → USD
  (the universal "美國金額" fallback when no local rate exists).
- Convert from the TWD base with the rate table; convert headline, strike-through
  original, saving badge, AND partner discount amounts together so the block is
  internally consistent.
- Never convert the values sent to the gateway or to fbq/gtag — those stay TWD.
