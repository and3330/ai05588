---
name: Drizzle pg error wrapping
description: Where the Postgres error code lives when using drizzle-orm with node-postgres
---

When catching database errors with drizzle-orm on the node-postgres driver
(`drizzle-orm/node-postgres`), drizzle wraps the original `pg` error in a
`DrizzleQueryError`. The native Postgres error code (e.g. `23505` for a unique
constraint violation) is therefore on `err.cause.code`, NOT `err.code`.

**Why:** A catch that only checked `err?.code === "23505"` silently missed
duplicate-key errors and fell through to a generic 500, instead of returning a
friendly 409. Confirmed on drizzle-orm 0.45.1.

**How to apply:** When detecting a specific pg error code, check BOTH locations:
`err?.code === "23505" || err?.cause?.code === "23505"`. This stays correct
across drizzle versions (older unwrapped vs newer wrapped).
