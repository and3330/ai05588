---
name: Course grant unification
description: Single entrypoint for course enrollment grant/revoke with atomic audit trail.
---

All course enrollment changes must go through `grantCourse` / `revokeCourse` in api-server. Legacy helpers are thin wrappers; webhook callsites' free-form `source` strings are auto-parsed to the enum.

**Why:** Each payment channel previously wrote enrollments with its own ad-hoc `source` string and there was no atomic audit. Without a single entrypoint, revokes were not auditable, channel attribution was inconsistent, and admins could not link an order to the enrollments it produced.

**How to apply:**
- Never insert into the enrollment table directly. Call `grantCourse({ userId, courseSlug, source, reason?, grantSource?, actorId?, tier? })`.
- The enrollment write + audit-event write run inside a single DB transaction; on failure both roll back. Callers must be prepared for `grantCourse` / `revokeCourse` to throw — do not silently swallow.
- An event row is written on every attempt, even idempotent no-ops, so re-grants and failed revokes are still visible. `payload.newEnrollment` / `payload.removed` distinguishes real state changes.
- For new payment channels: extend both the enum (`COURSE_GRANT_SOURCES`) and the prefix parser. Unknown prefixes default to `system_backfill` but preserve the original string in `grant_reason`.
- To attribute an enrollment back to an order, embed the high-entropy gateway id in `grant_reason`. The same purchase column is overloaded across channels (Stripe session id, Airwallex intent id, ECPay MerchantTradeNo, PAY4U storeApplyNo all land in `stripeCheckoutSessionId`), so a single token-substring match per userId covers every paid channel without per-channel logic. Admin/seminar/import grants have no order to link back to and intentionally show "未發課" in the order view.
- Order-status decision must be per-course latest event, not "any grant exists". A user can be re-granted and then revoked again; collapsing on any-grant hides the current revoked state and misleads refunds/disputes.
- Backfill must be per-row idempotent (skip rows that already carry the new fields, dedupe seeded events by a stable key like `(userId, courseId, createdAt)`). A "table is empty" guard is wrong because real events start landing the moment the new code ships — backfill would then silently never run.
- `course_enrollment_events.course_id` is `ON DELETE SET NULL` with `course_slug` snapshotted as text, so the audit survives course deletion.
- Backfill priority for legacy rows with no `source`: parse prefix → fall back to inferring `grantSource` from the user's `purchases.paymentChannel` → only then `system_backfill`.
