---
name: Course grant unification
description: Single entrypoint for course enrollment grant/revoke with structured source tracking and full audit trail.
---

All course enrollment changes must go through `grantCourse` / `revokeCourse` in `artifacts/api-server/src/lib/courseAccess.ts`. The legacy `grantCoursesToUser` / `revokeCoursesFromUser` / `grantCoursesByPlanCode` helpers still exist but are thin wrappers that delegate to the unified API.

**Why:** Before this, every webhook (Stripe / Airwallex / ECPay / Pay4U) wrote enrollments with its own free-form `source` string (`"stripe:cs_xxx"`, `"airwallex_upsell:..."`, etc). There was no audit trail of revokes, no way to tell who/what granted a course, and no way to attribute an enrollment back to a specific order. Source strings were also inconsistent — admin tools couldn't filter by channel.

**How to apply:**
- New code must call `grantCourse({ userId, courseSlug, source, reason?, grantSource?, actorId?, tier? })` and never insert into `course_enrollments` directly.
- `grantCourse` always writes a row to `course_enrollment_events` even when the enrollment already exists (audit-on-attempt). Filter via `payload.newEnrollment` to distinguish real grants from idempotent retries.
- For new payment channels: add the prefix to `parseGrantSource()` AND the `COURSE_GRANT_SOURCES` enum in `lib/db/src/schema/courses.ts`. Unknown prefixes fall through to `system_backfill` but preserve the raw string in `grant_reason`.
- To trace which order produced an enrollment, embed the gateway id in `grant_reason` (the webhook callsites already pass `"stripe:<sessionId>"` style which preserves the id). `/admin/orders/:id/enrollments` matches with `LIKE '%<token>%'` scoped to the order's userId — safe because gateway IDs are high-entropy.
- `course_enrollment_events.course_id` is `ON DELETE SET NULL` and `course_slug` is snapshotted as a string so the audit log survives course deletion.
