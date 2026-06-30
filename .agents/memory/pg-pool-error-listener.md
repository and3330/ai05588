---
name: pg pool error listener
description: shared node-postgres Pool must have an 'error' listener or managed-DB idle drops crash the whole api-server
---

The shared `Pool` in `lib/db` (node-postgres, drizzle node-postgres adapter) MUST register a `pool.on("error", ...)` listener.

**Why:** The managed Postgres server periodically terminates idle connections (log: `terminating connection due to administrator command`). node-postgres emits this as an `error` event on the idle client. With no listener, Node treats it as an unhandled emitter error and crashes the entire api-server process. In production this caused recurring crash+restart cycles; during each window ALL routes failed (incl. `/auth/forgot-password`), so users got no email and reported "忘記密碼無效/收不到信" even though Resend was actually delivering when the server was up.

**How to apply:** Keep the `pool.on("error", ...)` handler (and `keepAlive: true`) at pool construction in `lib/db/src/index.ts`. The handler only needs to log — the pool transparently reconnects on the next query. If you ever see "Unhandled 'error' event" + pg/TLSSocket stack + healthcheck 500 restarts in deployment logs, this listener is missing or was removed.
