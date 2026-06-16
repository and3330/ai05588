---
name: eWebinar widget path allowlist
description: seminar-landing auto-injects the eWebinar seminar widget based on a path allowlist in index.html; new routes inherit it unless explicitly excluded.
---

The eWebinar registration widget (the shared 說明會 / webinar) is bootstrapped by an inline script in `artifacts/seminar-landing/index.html`, gated by a path allowlist. Funnel/checkout-style paths are excluded; everything else gets the widget + fixed bar automatically.

**Why:** Any NEW marketing/landing route inherits the seminar widget with zero extra wiring — convenient for "lead to the same seminar" requirements. A route that must NOT show it has to be excluded in BOTH the index.html path check AND `EwebinarFixedBar`'s `HIDDEN_PATHS` (in `components/EwebinarButton.tsx`); updating only one leaves an inconsistent UI (index.html only stops the FIRST load — on SPA navigation into the route the already-loaded widget lingers unless the controller hides it).

`ConditionalEwebinarBar` (App.tsx) now ALWAYS mounts `<EwebinarFixedBar />` as a controller (it renders null but show/hides the real widget every navigation) and additionally renders `<StickyCtaBar />` only on home. Home (`/`) is in the hidden set, so the eWebinar bar never shows there — the home custom two-button bar replaces it.

**How to apply:** Adding a seminar-funnel landing route → nothing extra needed (widget shows). Adding a route that must hide the widget → add it to the index.html regex AND `HIDDEN_PATHS`. Currently hidden: `/`, `/vsl`, `/checkout`, `/thank-you`, `/course`, `/global`, `/buy`.

To actually open registration from a CTA, click the embedded register button (URL fallback) rather than linking to an anchor — see `lib/seminar.ts`. Regional currency/CTA behavior lives in `lib/region.tsx` (default keeps existing pages on TWD/checkout; opt-in config funnels CTAs to the seminar). Traditional→Simplified is runtime OpenCC DOM conversion, so text baked into banner images stays Traditional.
