---
name: Server-authoritative urgency/countdown pricing
description: Why a countdown "limited price" must be decided server-side, and the signed-cookie pattern used.
---

# Countdown urgency pricing must be server-authoritative

A checkout countdown that raises the price after it expires (e.g. seminar 6888 →
6988) MUST decide expiry on the server. Sending a client `priceExpired` flag in the
payment body and trusting it lets a tampering client pick the price — this was caught
and **rejected** in code review (validation reviews the whole git diff).

**Current seminar state: perpetual loop, no real expiry.** The seminar countdown was
changed to never end — first window ~39h, then a 3h countdown that loops forever
(client `cyclicRemaining` always returns > 0). To keep client/server price in sync the
offer no longer expires: `isSeminarExpired` always returns false, so all 5 gateways +
`/api/seminar/timer` always charge/return the 6888 base (6988 path is now dormant).
The signed-cookie machinery below is retained only to give the client a stable
`startMs`. If you ever re-enable a real raise, restore expiry in `isSeminarExpired`
AND drop the cyclic loop, or they desync (client shows discount, server charges more).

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
