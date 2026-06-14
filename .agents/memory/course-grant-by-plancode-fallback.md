---
name: Course grant by plan_code needs default fallback
description: Why every payment-fulfillment site must fall back to default course grant when plan_code is not a product_plans code.
---

# Course grant: plan_code-first needs a fallback

Every gateway fulfillment handler (stripe webhook, airwallex webhook, ecpay, newebpay, pay4u) grants courses by reading `purchases.plan_code` and calling `grantCoursesByPlanCode` first, then falling back to a default course (ai-video or vibecoding).

`grantCoursesByPlanCode` only grants when the code exists in `product_plans` AND has `grants_course_codes`; otherwise it no-ops. It returns a boolean — use it: `const granted = code ? await grantCoursesByPlanCode(...) : false; if (granted) {...} else {<default fallback>}`.

**Why:** Landing pages now persist marketing plan codes like `seminar`, `global-starter`, `global-full` onto `purchases.plan_code` (for per-sales-page conversion tracking). These codes are NOT in `product_plans`. The old `if (cfPlanCode) grantByPlanCode else default` form would take the plan branch and silently grant nothing → paid customer with no course access.

**How to apply:** Any time you persist a new plan_code value that is not registered in `product_plans`, OR add a new fulfillment site, keep the boolean-return + default fallback pattern. Product_plans real codes are `ai-video-*` and `vibecoding-single`; marketing codes (`seminar`, `global-*`) are intentionally absent and rely on the fallback.
