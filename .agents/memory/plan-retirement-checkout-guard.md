---
name: Plan retirement requires checkout-side isActive guard
description: Deactivating a crowdfunding/product plan in seed-products is not enough to "cancel" it; checkout endpoints must reject inactive plans.
---

Retiring a crowdfunding plan (e.g. an ai-video tier) has two layers:

1. **Listing layer** — seed-products.ts deactivates plans not in the canonical
   list (sets is_active=false), and the public /api/crowdfunding/:slug (alias of
   /products/:slug) only returns isActive plans. This hides the plan from the UI.

2. **Checkout layer** — the Stripe and ECPay checkout endpoints resolve a
   crowdfunding plan by `code` only. Without an explicit isActive check they will
   still accept a crafted request for a retired plan (e.g. ?plan=ai-video-single),
   letting it be purchased at the old price.

**Why:** Hiding a plan from the listing does NOT cancel it — a deep link or
direct API call bypasses the UI. True retirement needs the checkout endpoints to
return 400 `此募資方案已下架` when the resolved plan row is inactive.

**How to apply:** When asked to cancel/remove a plan, after removing it from the
seed canonical list, also confirm both checkout endpoints reject inactive plan
rows. Existing purchase rows reference planCode and are preserved (deactivate,
don't delete); admin stats aggregate across active+inactive so history stays.
