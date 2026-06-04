---
name: Showcase thumbnail manual upload
description: Why showcase entries support manual image upload alongside auto-screenshot, and the constraints that keep it reliable.
---

# Showcase thumbnail manual upload

Showcase entries (`showcase_websites`) get a thumbnail in `screenshot_url`. The auto-capture path (thum.io → Bunny CDN) is unreliable (bot-blocking, timeouts, rate limits), so manual image upload is the reliable, guaranteed path.

**Rules to keep it working:**
- A manually-provided `screenshotUrl` MUST suppress the auto-capture fallback on create, or the flaky job overwrites the good image. Create flows skip capture when `screenshotUrl` is set; admin PUT only recaptures when `approved && !screenshotUrl`.
- Student-submitted `screenshotUrl` is allowlisted to the Bunny pull-zone host via `isBunnyPublicUrl` — students can't store arbitrary external URLs that later break (defeats reliability) and can't inject foreign URLs.
- The upload endpoint is **logged-in-only** (not admin-only, unlike `/api/storage/bunny/upload`). It validates by file magic-bytes, not just Content-Type (header is spoofable).

**Raw-body route ordering:** image-upload routes that read `req.body` as a Buffer must be registered with `express.raw(...)` BEFORE the global `express.json()` middleware in `app.ts`, or the JSON parser consumes the stream first.

**Why:** screenshots "sometimes fail to load" was the original complaint; manual upload is the 100%-reliable answer. Deferred follow-up: per-user rate-limit / quota on the upload endpoint (abuse/cost vector for any logged-in account).
