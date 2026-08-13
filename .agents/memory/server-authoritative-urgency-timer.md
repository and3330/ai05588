---
name: Server-authoritative urgency/countdown pricing
description: Why a countdown "limited price" must be decided server-side, and the signed-cookie pattern used.
---

# Countdown urgency pricing must be server-authoritative

A checkout countdown that raises the price after it expires (e.g. seminar 6888 →
6988) MUST decide expiry on the server. Sending a client `priceExpired` flag in the
payment body and trusting it lets a tampering client pick the price — this was caught
and **rejected** in code review (validation reviews the whole git diff).

**Current seminar state (since 2026-08-13): global fixed calendar deadline.** All
countdowns (Home sidebar, StickyCtaBar, Checkout, price-increase banner) tick to ONE
fixed instant — `SEMINAR_DEADLINE_MS` = 2026-08-16T23:59:59+08:00 — duplicated in
client `CountdownTimer.tsx` and server `seminar-timer.ts`. A fixed calendar deadline
is safe to compute client-side because the server independently applies the SAME
constant: `isSeminarExpired` = `Date.now() > SEMINAR_DEADLINE_MS`, and all 5 gateways
charge `expired ? 9800 : 6888`. The signed-cookie machinery remains but no longer
affects pricing. **If the deadline or the raised price changes, update BOTH files and
the gateway literals together** or client display and server charge desync. The old
per-user cyclic loop (perpetual 3h countdown) was removed.

**Pattern used (`api-server/src/lib/seminar-timer.ts`):**
- Per-visitor start time stored in an HMAC-signed (`SESSION_SECRET`) httpOnly + Secure
  + SameSite=None cookie (SameSite=None+Secure is required so it survives the Replit
  preview/canvas iframe — see iframe-session-cookies).
- `isSeminarExpired(req)` verifies the signature and computes expiry from the cookie
  only; the request body is never read for pricing.
- A `GET /api/seminar/timer` endpoint sets the cookie on first visit and returns
  remaining time + base price; the frontend drives the displayed countdown from it.

**Why missing/forged cookie => NOT expired (lower base price):** the threat is a client
trying to *avoid* the raise. Defaulting a missing/forged cookie to "not expired" means a
tamperer can at best look like a fresh visitor who legitimately pays the lower base —
they can never push the price *below* the base floor. A genuinely-expired signed cookie
still yields the higher price.

**How to apply:** any future "limited-time price" must read its state through this
server module (or the same signed-cookie approach), not from client input. Cookie model
is resettable by clearing storage (by design); persist start per user/email only if
expiry must survive device switches.
