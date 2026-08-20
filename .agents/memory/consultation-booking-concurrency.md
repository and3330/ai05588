---
name: Consultation booking concurrency
description: Payment and scheduling state safety for private consultation bookings.
---

Consultation booking mutations that can affect payment or scheduling must advance a booking version and require the caller's expected version. Payment gateways must condition their callback transitions on the saved gateway payment identifier, expected pending state, and booking owner; repeat callbacks must have no effect.

**Why:** A staff cancellation or schedule save can race a successful payment callback, while multiple staff members can edit the same schedule. Unconditional writes can lose a valid paid state or overwrite a colleague's latest confirmation.

**How to apply:** Any new mutation of payment status, cancellation, schedule, duration, timezone, meeting URL, or confirmation metadata must preserve the version check/advance strategy. Treat a 409 response as an authoritative-data refresh, not a retry using stale form fields.

Payment checkout creation has the same race: link the newly created gateway ID only when the booking is still pending at its expected version. If cancellation wins, expire/cancel the gateway object and never return its payable URL or client secret.