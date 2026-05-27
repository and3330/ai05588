---
name: Test-send endpoints
description: Admin "send test email" endpoints must hard-lock the recipient to the caller's own email to prevent open-relay abuse.
---

Rule: any admin endpoint that sends an email through the system's transactional provider for "testing" purposes must derive the recipient from the authenticated admin's stored email, not from a client-supplied `to` field. If the client supplies `to`, reject (or ignore) when it does not match the admin's own email.

**Why:** even behind an admin-only middleware, a `to`-accepting test endpoint becomes an open relay for anyone with (or who steals) an admin session — they can author arbitrary HTML and blast it via the company's verified sender domain, damaging deliverability/reputation.

**How to apply:** for any new `/admin/.../test` or "send sample" route, look up the caller's email server-side and use that as the recipient. Reject mismatched `to`. Never use the request body as the source of truth for who receives a system-sent email.
