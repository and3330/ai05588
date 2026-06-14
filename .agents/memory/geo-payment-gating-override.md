---
name: Geo-based payment gating needs manual override
description: Why IP geolocation must never hard-lock checkout payment methods, esp. for Taiwan IPv6
---

Checkout currency/payment-method gating is driven by best-effort IP geolocation (`/api/geo` → `geoip-lite`). geoip-lite's bundled DB is accurate for Taiwan IPv4 but mislabels many Taiwan **IPv6** carrier ranges as foreign (verified: TWM `2402:7400`→AU, FET `2001:f70`→JP / `2403:6200`→TH, others→HK/VN/PK). Any non-`TW` result resolves to a non-TWD currency, which flips `isOverseas` and hides all Taiwan-local methods (藍新/綠界分期/和潤).

**Why:** Taiwan home/mobile users are increasingly IPv6-first; mislabeling silently locked real TW customers out of every local payment option (only Stripe/Airwallex showed), hurting conversions. All gateways charge in TWD regardless, so the gate is display/UX-only — there is no payment-correctness reason to make it strict.

**How to apply:** Never let geo detection be the *only* path. Always provide a user-visible manual region override at the point of lockout (the payment modal has a 台灣付款/海外付款 toggle that flips currency TWD↔USD). Treat IP geo as a default hint, not a hard gate. If improving server-side detection, make it additive — do not remove the manual override.
