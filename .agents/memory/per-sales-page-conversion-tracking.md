---
name: Per-sales-page conversion tracking
description: How 成交次數 is split per sales page and why it only works for future sales.
---

# Per-sales-page conversion tracking

The 銷售頁總覽 (admin sales-pages overview) counts completed payments per page by matching `purchases.plan_code`. Two pages that sell the same product_name (e.g. /vsl and /global) can only be separated if each persists a distinct plan_code.

Design:
- `sales_pages.match_plan_codes` (text, comma-separated) holds the plan codes that count toward a page. Overview priority: `match_plan_codes` > `default_plan_code` > the product's plan codes.
- `default_plan_code` is deliberately NOT overloaded — it is single and returned to landing pages as their default checkout plan. Use `match_plan_codes` for analytics matching.
- Admin UI uses a FREE-TEXT input for match codes, not a dropdown, because the relevant codes (seminar, global-*) are not rows in `product_plans`.

**Why future-only:** Historical completed purchases stored a blank plan_code and /vsl + /global share product_name, so past sales cannot be retroactively attributed. Fix persists plan_code going forward at every checkout-creation + webhook-finalization site.

**How to apply:** When adding a new sales page that must be tracked separately, ensure its checkout sends a unique `plan` value that gets persisted to plan_code, then set the page's `match_plan_codes` to that value in admin. If the code is not in product_plans, the course-grant fallback (see course-grant-by-plancode-fallback.md) keeps fulfillment working.

**Limitation + complement:** plan_code matching CANNOT separate two pages that sell the same plan — e.g. /vsl and /checkout both send `plan:"seminar"`. To isolate those, use the `purchases.source` tag instead (see landing-source-attribution.md), surfaced in 損益管理 > 總覽 "銷售頁來源成交". So: distinct-plan pages → sales_pages overview; same-plan pages → source tag. Both are future-only.
