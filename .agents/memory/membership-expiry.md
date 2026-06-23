---
name: Membership expiry (會員有效期限)
description: How student membership validity is stored, computed, and extended; why it hooks grantCourse broadly.
---

# Membership expiry (會員有效期限)

`users.membership_expires_at` (nullable timestamp) holds a student's course-access validity.
Surfaced via `/auth/me` (AuthUser in openapi.yaml → regenerated api-zod/api-client-react) and shown on the student profile page.

## Date rule
- Base: access valid to **2027-07-31** (Taipei).
- Grants on/after **2026-07-01** (Taipei) → +1 year → **2028-07-31**.
- Encoded as UTC wall-clock instants (`2027-07-31T15:59:59Z` = Taipei 23:59:59 same day). Column is `timestamp` WITHOUT tz; drizzle round-trips the UTC wall-clock, frontend formats with `timeZone: "Asia/Taipei"`. Cutoff const is `2026-06-30T16:00:00Z`.
- `computeMembershipExpiry(at)` in `courseAccess.ts` is the single source of these dates.

## Why expiry is extended in grantCourse (ALL grants, not purchases-only)
`extendMembershipExpiry` is called inside `grantCourse` (the lowest-level funnel every gateway + admin/import/upsell uses). It only ever **extends** (never shortens) via a read-then-max.

**Why broad, not a paid-source filter:**
- NewebPay's grant source string isn't mapped in `parseGrantSource`, so it resolves to `system_backfill` — a paid-only filter would silently miss every NewebPay purchase.
- There is no "short-term/trial grant" concept; anyone with course access should have a validity window, so admin/seminar/import grants getting an expiry is coherent.

**Why non-fatal + post-commit (errors swallowed/logged):**
- A membership-expiry write hiccup must NEVER roll back a real paid enrollment. The field is display-only (no access gating reads it yet) and self-heals on the next grant.

**How to apply:** if expiry ever becomes an access *gate*, revisit the swallow-on-error tradeoff and consider moving the update into the grant transaction. Initial cohort (course_tier full/starter) was set to 2027-07-31 via one-time SQL, not code.
