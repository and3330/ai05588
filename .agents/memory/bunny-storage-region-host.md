---
name: Bunny storage region host
description: BUNNY_STORAGE_REGION must be a bare region code; full hostnames double up and break uploads
---

The Bunny CDN storage host is built from `BUNNY_STORAGE_REGION` by appending
`.storage.bunnycdn.com`. If the secret is set to a full hostname (e.g.
`sg.storage.bunnycdn.com`) instead of the bare region code (`sg`), the host
becomes `sg.storage.bunnycdn.com.storage.bunnycdn.com` → `ENOTFOUND` → every
upload returns 500. This breaks BOTH admin resource file uploads
(`/api/storage/bunny/upload`) and server-side screenshot uploads (they share
`uploadToBunny`).

**Why:** the region secret was once filled with a full hostname; symptoms only
show in server logs as a doubled-hostname DNS failure, not in the UI (UI just
says 上傳失敗).

**How to apply:** `getStorageHost()` in `artifacts/api-server/src/lib/bunnyStorage.ts`
now normalizes the region — strips protocol/trailing slashes and slices off any
`storage.bunnycdn.com` suffix — so `sg`, a full hostname, or even a doubled one
all resolve to `sg.storage.bunnycdn.com`. Empty / `default` / `de` → bare
`storage.bunnycdn.com`. Keep this normalization if touching upload host logic.

## Upload route middleware ordering (separate trap, same feature)

`/api/storage/bunny/upload` in `app.ts` uses its own inline
`express.raw({ type: () => true })` parser (binary file body) and the handler
reads `req.session.userId` for admin auth. It MUST be registered:
- AFTER the `session(...)` middleware — otherwise `req.session` is undefined and
  the handler throws `Cannot read properties of undefined (reading 'userId')`.
- BEFORE the global `express.json()` / `express.urlencoded()` — otherwise an
  uploaded file whose Content-Type is JSON (or any json body) gets consumed by
  the json parser and never reaches the raw handler.
So the order in app.ts is: cors → signature-verified webhooks (raw, no session)
→ session → bunny upload (raw) → express.json/urlencoded → /api router.
**Why:** session was originally placed after this route, so every upload 500'd
even after the host bug was fixed. Both bugs surfaced one after another only in
prod logs, not the UI.
