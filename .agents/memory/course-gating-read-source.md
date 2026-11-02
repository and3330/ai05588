---
name: Course-gating read source of truth
description: How any course-gated feature should decide visibility/access, and the admin+sub_admin all-courses rule.
---

# Course-gating read source of truth

For any course-gated feature (nav menu visibility, tool lists, generate guards, page access),
read enrollment from `artifacts/api-server/src/lib/courseAccess.ts`:
- `getUserEnrolledCourseSlugs(userId)` → `Set<slug>` (use for "does the user have any of these courses").
- `isUserEnrolledInCourse(userId, slug)` → boolean (uses the same set).

**Key non-obvious rule:** this helper grants **all active course slugs to BOTH `admin` AND `sub_admin`**.
So sub-admins are treated as enrolled in every course, not just admins.

**Why:** keeping one enrollment source avoids drift between the tool list (`/api/ai-tools/available`),
the generate guard (`resolveToolForUser`), and any frontend menu gating. Several gates already depend on it.

**How to apply:**
- Frontend menu/page visibility should mirror this by calling `/api/courses` (returns `enrolled` per `slug`)
  rather than inventing a separate role check — otherwise the sidebar and the API disagree.
- If a feature must exclude sub_admin specifically, add an explicit role check at that feature's boundary;
  do NOT edit `getUserEnrolledCourseSlugs`, which would silently change gating app-wide.
- To distinguish course-gated tools on the client, the `/available` response carries `requiredCourseSlug`
  (null for general/built-in/custom tools); filter on it instead of matching category strings.

## Existing-student pricing and archived courses

Monthly-live gifts do not constitute ownership of the host course for purchase
or cross-course upsell decisions. They still grant access to the gifted lessons.

**Why:** student gifts include monthly-live rights under both entrepreneur and
super-owner courses; treating those as main-course ownership hid the unpurchased
super-owner card and rejected legitimate upgrades.

**How to apply:** keep learning authorization and sale ownership separate.
Ordinary enrollment or active recording rights count as main-course ownership;
monthly-only access must retain a learning link and allow eligible upgrades.
Use the same distinction for checkout authorization and post-payment confirmation.

Existing-student pricing eligibility must include ownership of archived courses,
even though the visible course catalog contains only active courses.

**Why:** inferring eligibility from visible cards can send an existing learner to
normal-price checkout while the server considers that same learner eligible for
the configured USD add-on price.

**How to apply:** use server-authoritative eligibility for all student purchase
entry points, separately from which courses are currently displayed for sale.
