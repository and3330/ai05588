---
name: Email case-insensitive lookups
description: User emails are stored verbatim (no normalization); every email lookup must be case-insensitive or it silently misses.
---

# Email lookups must be case-insensitive

User emails are persisted **as entered** — registration and the payment/checkout
flows do NOT lowercase before insert. So the same person can be stored as
`Icu001319@gmail.com` (mobile keyboards auto-capitalize the first letter).

**Rule:** any lookup of a user by email must compare case-insensitively, e.g.
`where(sql\`lower(${usersTable.email}) = ${input.trim().toLowerCase()}\`)`.
Never add a new `eq(usersTable.email, x)` exact-match lookup.

**Why:** forgot-password lowercased its input but matched with `eq()` against the
verbatim-stored column, so any user with an uppercase letter in their email never
matched — no reset email was sent, yet the endpoint still returned the generic
"reset link sent" message (silent failure, multiple students affected). Login had
the same exact-match bug, which would re-lock them out even after a successful
reset.

**How to apply:** login and forgot-password are now case-insensitive. If you ever
touch register/checkout, consider normalizing email to lowercase on write AND a
case-insensitive uniqueness guard, so duplicate mixed-case accounts can't be
created. The universal safety net remains: read with `lower(email)`.
