---
name: Course order after-sales
description: Invoice linkage and uncertain-provider response policy for non-purchase course orders.
---

Keep purchase IDs and course order IDs separate in all after-sales calls. Do not create fake purchase records to make course orders fit the old API.

**Why:** These are independent ID spaces; the same numeric ID can refer to unrelated customers.

Course-order invoices use a reserved invoices.note namespace, `order-invoice:<id>`, with a transaction advisory lock for issuance. Preserve this association during future invoice import/edit features. Voided records keep `void:order-invoice:<id>` for history.

**Why:** This extends existing storage without a production schema migration; the reserved association is also the cross-process duplicate-issue guard.

**How to apply:** Never let generic invoice deletion or note editing remove this guard. An ambiguous gateway response must retain its pending claim until reconciled against the provider, not silently unlock for another invoice.
