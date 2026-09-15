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

**How to apply:** use case-insensitive lookups, but treat identity normalization
and uniqueness enforcement as a separate, explicitly reviewed change.

## Case-insensitive uniqueness is intentionally deferred

Do not bundle a unique lower(email) index into unrelated commerce migrations.

**Why:** production contains distinct accounts whose email addresses differ only
by casing. Publish validation rejected the stricter index. The user approved
deferring that new constraint, retaining exact-email uniqueness and preserving
every existing account instead of automatically merging or rewriting identities.

**How to apply:** before enforcing normalized uniqueness, inventory collisions
using read-only queries, review account ownership and associated rights, and get
explicit approval for any reconciliation. Audit all registration/payment writers
and race handling together. Production schema changes must still go through Publish.
