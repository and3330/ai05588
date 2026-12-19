---
name: Notification delivery policy
description: Approved notification scope and safeguards against duplicate or stale messages
---

Automatic purchase, voucher and booking notices apply to new business events.
Do not scan historical orders or vouchers and bulk-send missing welcome mail
without a new, explicit approval.

**Why:** The approved rollout intentionally avoids surprising previous learners
with duplicate or old messages.

**How to apply:** Preserve explicit per-order manual resends. A backfill is a
separate action requiring a reviewed recipient scope, not a startup repair job.

Provider acceptance is not inbox delivery. Stop automatic retries before the
provider's idempotency protection expires; ambiguous older sends require manual
verification instead of issuing a fresh dedupe key.

**Why:** A timeout can hide an accepted send. Retrying with an expired or new key
can mail the same learner twice.

**How to apply:** Keep pending, accepted, failed and uncertain states distinct.
Do not label an accepted message as delivered without a verified delivery event.
Development verification must not automatically email real learners.

Password resets and staff-triggered payment reminders retain synchronous
delivery unless expiry and current-payment-state checks are designed first.

**Why:** Delaying those messages can deliver an expired login link or a payment
reminder to someone who has already paid.

**How to apply:** Do not blindly redirect every email helper into a delayed queue.
