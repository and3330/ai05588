---
name: Membership expiry (會員有效期限)
description: Durable rules for student membership validity — date policy, why it hooks the grant funnel broadly, and the money-path tradeoff.
---

# Membership expiry (會員有效期限)

A nullable membership-expiry timestamp on the user record holds course-access validity, surfaced via the auth "me" endpoint and shown on the student profile page. Display-only for now (no access gating reads it).

## Date policy
- Base validity: **2027-07-31** (Taipei).
- A grant on/after **2026-07-01** (Taipei) bumps it +1 year → **2028-07-31**.
- Stored as UTC wall-clock instants; Taipei end-of-day is `T15:59:59Z` (= 23:59:59 same day in +08). Column is `timestamp` WITHOUT tz and round-trips the UTC wall-clock; frontend formats with `timeZone: "Asia/Taipei"`. Keep one helper as the single source of these dates.
- Initial cohort (paying tiers) was set via a one-time SQL UPDATE, not code.

## Why the expiry update lives in the lowest-level grant funnel (extends ALL grants, not purchases-only)
**Why:** the gateway grant-source string for one gateway (NewebPay) is unmapped and resolves to `system_backfill`, so a "paid-sources-only" filter silently misses every NewebPay purchase. There is also no short-term/trial-grant concept, so anyone with course access legitimately deserves a validity window.
**How to apply:** put the extend-on-grant logic at the shared grant funnel, and have it only ever extend (read-then-max), never shorten.

## Why the update is non-fatal and runs after the grant commits
**Why:** a membership-expiry write hiccup must NEVER roll back a real paid enrollment. Since the field is display-only and self-heals on the next grant, swallow+log is the safe tradeoff.
**How to apply:** if expiry ever becomes an access *gate*, revisit this — move the update into the grant transaction and stop swallowing errors.

## Schema migration gotcha
Applying the column only via a raw live-DB ALTER is NOT enough — a from-migrations build (production/deploy) will lack it and the auth "me" endpoint will error. Always add the matching migration file (this repo uses plain idempotent SQL files in `lib/db/drizzle`, no journal meta).
