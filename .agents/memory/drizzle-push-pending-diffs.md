---
name: drizzle push surfaces unrelated pending diffs
description: why isolated additive columns should be applied with direct ALTER, not drizzle-kit push
---

`pnpm --filter @workspace/db run push` diffs the FULL schema against the DB, so it
bundles ANY drift that has accumulated (e.g. a pending `uq_user_lesson` unique
constraint on `lesson_progress`) and drops into an interactive prompt that can offer
to truncate tables. Answering it blindly risks applying/destroying unrelated things.

**Why:** the dev DB schema and `lib/db` source are not always in lockstep; push is
all-or-nothing across the whole diff, and the prompt blocks non-interactively.

**How to apply:** for a single additive, nullable column, skip push and run the
surgical SQL instead via the executeSql sandbox callback:
`ALTER TABLE <t> ADD COLUMN IF NOT EXISTS <col> <type>;` then verify via
information_schema. Reserve drizzle push for when you intend to reconcile all drift.
Remember the same column must be added to the PRODUCTION DB before/at deploy.
