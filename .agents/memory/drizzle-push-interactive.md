---
name: drizzle-kit push is interactive & not pipe-friendly
description: Adding a new table via `pnpm --filter @workspace/db run push` stalls on a TTY prompt; how to apply schema changes reliably in this env.
---

`drizzle-kit push` asks a TTY select prompt ("table created or renamed from <existing>?") whenever a new table name resembles an existing one. Piping input (`printf '\n' | ... push`) does NOT register the selection — it just re-renders the prompt and exits, so nothing is applied.

**Why:** Wasted two attempts trying to drive the prompt over a pipe.

**How to apply:** Create the new table/index with raw SQL (via the executeSql sandbox callback / database tool) using `CREATE TABLE IF NOT EXISTS` that mirrors the Drizzle schema exactly. After that, a later `push` sees no diff. Separately, api-server typechecks against `lib/db/dist` declarations, so after any schema edit run `pnpm run typecheck:libs` (tsc --build) before typechecking artifacts, or you get phantom "has no exported member" errors.
