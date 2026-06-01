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
