---
name: Commerce snapshot completeness
description: Preserve paid course and service rights across catalog edits and delayed payment callbacks.
---

Capture exact course/lesson entitlements alongside service prices when a checkout order is created. A callback must fulfill that snapshot, not reread the current selling plan.

**Why:** Administrators can edit or archive a plan while a customer is paying. Looking up current grants on payment confirmation can change or remove what the customer bought.

**How to apply:** Validate and snapshot the catalog transactionally. Commit payment completion only when every course/service line is fulfilled; a missing target or conflicting output must roll back the transaction rather than silently mark the order complete. Both webhook handling and return-page reconciliation must share the same idempotent fulfillment path.