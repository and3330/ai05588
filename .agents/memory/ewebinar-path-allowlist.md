---
name: eWebinar widget path allowlist
description: seminar-landing auto-injects the eWebinar seminar widget based on a path allowlist in index.html; new routes inherit it unless explicitly excluded.
---

The eWebinar registration widget (the shared 說明會 / webinar) is bootstrapped by an inline script in `artifacts/seminar-landing/index.html`, gated by a path allowlist. Funnel/checkout-style paths are excluded; everything else gets the widget + fixed bar automatically.

**Why:** Any NEW marketing/landing route inherits the seminar widget with zero extra wiring — convenient for "lead to the same seminar" requirements. A route that must NOT show it has to be excluded in BOTH the index.html path check AND `ConditionalEwebinarBar`'s hidden list in `App.tsx`; updating only one leaves an inconsistent UI.

**How to apply:** Adding a seminar-funnel landing route → nothing extra needed. Adding a checkout/funnel route that must hide the widget → update both places.

To actually open registration from a CTA, click the embedded register button (URL fallback) rather than linking to an anchor — see `lib/seminar.ts`. Regional currency/CTA behavior lives in `lib/region.tsx` (default keeps existing pages on TWD/checkout; opt-in config funnels CTAs to the seminar). Traditional→Simplified is runtime OpenCC DOM conversion, so text baked into banner images stays Traditional.
