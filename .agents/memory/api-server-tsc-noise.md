---
name: API server pre-existing tsc noise
description: Known baseline TypeScript errors in api-server unrelated to current work; do not chase.
---

When running `pnpm --filter @workspace/api-server exec tsc --noEmit`, the following files have pre-existing errors that are NOT caused by current changes and should be left alone unless the task is specifically about them:

- `routes/newsletter.ts` — `string | string[]` query param narrowing and an unreturned code path.
- `routes/pay4u.ts` — `pay4uResult` typed as `unknown` around line 108.
- `routes/products.ts` — `router.handle(...)` (legacy alias routes) flagged because Express types don't expose `handle` on `IRouter`.
- `routes/referral.ts` — `toUpperCase`/`toLowerCase` on `string | string[]` query params.
- `routes/stripe.ts` — drizzle insert overload mismatch for a credit/plan insert.
- `routes/auth.ts` — `phone` not in the destructured body type.

Also on student-portal: `admin-lesson-edit.tsx`, `admin-lesson-new.tsx`, `tool-page.tsx`, `forum.tsx`, `lesson-detail.tsx`, `referral.tsx`, `resource-downloads.tsx`.

**Why:** these existed before the welcome-email-template work and unrelated tasks; treating them as new regressions wastes time. They will surface in every typecheck run.

**How to apply:** after a typecheck, diff the error list against this baseline. New regressions only appear in files the current task touched.
