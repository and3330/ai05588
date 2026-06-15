---
name: landing-page source attribution for purchases
description: where to inject a per-landing-page source tag so it survives checkout finalization
---

To count sales produced by a specific landing page (e.g. `/vsl`), tag the purchase
with a `source` string. The single durable injection point is the **pre-order**
endpoint (`/stripe/pre-order`), which inserts the pending purchase row.

**Why:** all five TW gateways (stripe/airwallex/ecpay/newebpay/pay4u landing
checkouts) carry `preOrderId` and UPDATE that same row to completion — they do not
insert a fresh row and do not overwrite `source`. So a value set at pre-order
persists through payment finalization and shows up on the completed purchase.
(The global/no-preOrderId Stripe path inserts its own row and is out of scope for
TW landing attribution.)

**How to apply:** frontend passes `source` in the pre-order body (page sets it via a
`<Checkout source="...">` prop, with a `?src=` URL fallback); backend trims + caps to
50 chars and stores on the insert. Report via grouping completed purchases by
`source` (admin finance source-stats, date-range aware). `source` is client-supplied
analytics metadata — sanitize length, and add a backend allowlist only if anti-spoofing matters.
