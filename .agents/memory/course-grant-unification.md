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
- To attribute an enrollment back to an order, embed the gateway id (Stripe session, Airwallex intent) in `grant_reason`. The admin order list joins forward by substring match scoped to userId — safe because gateway IDs are high-entropy.
- `course_enrollment_events.course_id` is `ON DELETE SET NULL` with `course_slug` snapshotted as text, so the audit survives course deletion.
- Backfill priority for legacy rows with no `source`: parse prefix → fall back to inferring `grantSource` from the user's `purchases.paymentChannel` → only then `system_backfill`.
