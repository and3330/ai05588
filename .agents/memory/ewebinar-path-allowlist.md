---
name: eWebinar widget path allowlist
description: seminar-landing auto-injects the eWebinar seminar widget based on a path allowlist in index.html; new routes inherit it unless explicitly excluded.
---

The eWebinar registration widget (the shared 說明會 / webinar) is bootstrapped by an inline script in `artifacts/seminar-landing/index.html`, gated by a path allowlist. Funnel/checkout-style paths are excluded; everything else gets the widget + fixed bar automatically.

**Why:** Any NEW marketing/landing route inherits the seminar widget with zero extra wiring — convenient for "lead to the same seminar" requirements. A route that must NOT show it has to be excluded in BOTH the index.html path check AND `EwebinarFixedBar`'s `HIDDEN_PATHS` (in `components/EwebinarButton.tsx`); updating only one leaves an inconsistent UI (index.html only stops the FIRST load — on SPA navigation into the route the already-loaded widget lingers unless the controller hides it).

`ConditionalEwebinarBar` (App.tsx) ALWAYS mounts `<EwebinarFixedBar />` as a controller (renders null but hides the eWebinar fixed bar on `HIDDEN_PATHS` every navigation) and renders `<StickyCtaBar />` only on home.

**Home is special — it MUST inject the widget but hide only the fixed bar.** The home register cards call `openSeminarRegistration()` which clicks the embedded `.ewebinar__RegisterButton` to open the in-page registration (time-select) popup. That button only exists if the widget is injected. So home (`/`) is included in the index.html injection allowlist, and is NOT in `EwebinarFixedBar`'s `HIDDEN_PATHS` (the broad `[class*='ewebinar']` hide there would also hide the popup modal). Instead, `StickyCtaBar` injects a surgical `<style>` hiding ONLY `.ewebinar__FixedBar` so the custom two-button bar replaces the eWebinar bar while the popup still works. If home is missing from injection (or added back to HIDDEN_PATHS), the register button vanishes and `openSeminarRegistration` falls back to `window.open` → opens a separate webinar page (the bug). Popup only renders on the published domain, not dev preview (CORS).

**How to apply:** Adding a seminar-funnel landing route → nothing extra needed (widget shows). Adding a route that must fully hide the widget → add it to the index.html regex AND `HIDDEN_PATHS`. Currently injection-excluded/fully-hidden: `/vsl`, `/checkout`, `/thank-you`, `/course`, `/global`, `/buy`. Home gets the widget but bar-only hide.

To actually open registration from a CTA, click the embedded register button (URL fallback) rather than linking to an anchor — see `lib/seminar.ts`. Regional currency/CTA behavior lives in `lib/region.tsx` (default keeps existing pages on TWD/checkout; opt-in config funnels CTAs to the seminar). Traditional→Simplified is runtime OpenCC DOM conversion, so text baked into banner images stays Traditional.
