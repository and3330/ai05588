# Course-scoped access levels API contract

This is an opt-in entitlement system for **new product-plan purchases only**. It
does not change legacy course tiers, existing enrollments, student progress, or
lesson content.

## Admin access-level endpoints

All endpoints require an `admin` or `sub_admin` session.

- `GET /api/admin/courses/:courseId/access-levels`
- `POST /api/admin/courses/:courseId/access-levels`
- `PUT /api/admin/courses/:courseId/access-levels/:levelId`
- `POST /api/admin/courses/:courseId/access-levels/:levelId/archive`

Create/update accepts `{ code, title, description?, lessonIds, isActive? }`.
`lessonIds` must be a non-empty, duplicate-free list of lesson IDs belonging to
that exact course. A level may be archived, but archive never deletes it or
revokes snapshots already purchased. Editing affects future purchases only.

Responses include `id`, `courseId`, `code`, `title`, `description`, `lessonIds`,
`isActive`, `archivedAt`, `createdAt`, and `updatedAt`.

## Product-plan mapping

Plans optionally accept `courseAccessLevels`:

```json
[
  { "courseId": 12, "accessLevelId": 34 }
]
```

Each mapping is validated before the plan is written: the level must belong to
the given course, be active and not archived, and a course can occur only once.
Once any mapping is present, mappings must cover every `grantsCourseCodes`
course exactly once; mixed scoped/legacy bundles are rejected. Omitting
`courseAccessLevels` means the plan is legacy/unmapped and preserves current
global-tier behavior exactly. `GET /api/admin/products` and plan CRUD responses
return this field.

For safety, an already sold, previously unmapped legacy plan cannot be
converted into a scoped plan; create a new plan instead. A plan already opted
into scoped levels may be edited for future purchases only because each paid
grant stores its own immutable lesson snapshot. A mapped level that is later
archived rejects a new checkout before payment, but an already-recorded
gateway replay remains a no-op against its immutable snapshot.

## Student-facing fields

`GET /api/courses` and `GET /api/courses/:slug` add:

- `accessLevel`: `null` for legacy/full course access, otherwise the highest
  scoped level metadata (`id`, `code`, `title`).
- `accessibleLessons`: number of lessons currently entitled (public lessons
  included).
- `totalLessons`: total course lessons (on list endpoint, as before).

`GET /api/lessons?courseSlug=...` adds `accessLevel` and
`accessibleLessons` on each lesson response item. The list/detail/complete
endpoints consistently return `403 { code: "ACCESS_LEVEL_LOCKED" }` for a
non-public lesson outside a scoped entitlement.

## Entitlement rules

1. Public lessons always remain public; admin/sub_admin always retain all access.
2. Legacy enrollment uses the existing global `courseTier` rule unchanged.
3. A newly scoped enrollment is evaluated only from immutable purchase
   snapshots. It neither inherits nor is blocked by `users.courseTier`:
   included snapshot lessons are available even when the legacy tier is
   `none`, and excluded lessons stay locked even when it is `full`.
4. Multiple scoped purchases union lesson IDs. An upgrade can only add rights.
   A legacy enrollment is also preserved and is never reduced by a scoped
   purchase: effective access is `legacy tier rights ∪ immutable snapshots`.
   This also applies after a later legacy/manual enrollment grant.
5. The prerequisite chain skips lessons unavailable to the scoped learner, so
   an excluded earlier unit cannot deadlock an entitled later unit.
6. Invalid mapped plans fail closed before any enrollment or entitlement is
   granted. Fulfillment replay is idempotent by gateway source key.

## Fulfillment integration

Every gateway must call `grantCoursesByPlanCode(userId, planCode, source)`.
For a mapped plan that function validates all mappings in one transaction
before a checkout is created (including rejecting archived mapped levels),
records immutable snapshots, and creates scoped course enrollment(s); it does
not run a legacy fallback grant. Unmapped plans retain legacy grant behavior.
Before its existing `users.courseTier` mutation, a gateway must check whether
the paid plan has a scoped mapping; scoped fulfillment skips that mutation for
both new and existing users. Stripe, Airwallex, ECPay, and NewebPay implement
that check. Configured DB plan codes are accepted by their checkout routes;
legacy `seminar`, `direct`, `ai-video`, and global aliases retain their prior
handling.