---
name: SellCase one-time handoff contract
description: Provider-confirmed exchange semantics and iframe redirect boundary.
---
SellCase handoffs expire after ten minutes and can be consumed only once. The provider marks them consumed before returning the result; a lost successful response cannot be recovered by retrying.

**Why:** The provider engineer confirmed there is no idempotent re-fetch API, and both expired and consumed credentials return 401.

**How to apply:** Claim exchanges atomically before the external request, save verified results bound to the browser session, and never retry ambiguous external failures. Do not count a conversion without a verified result.

The response has registrationId, webinarId, selectedSession (null or UTC ISO string), optional relative watchUrl and optional contact. It has no title or mail delivery status. A non-null timestamp alone cannot distinguish a started session from a future reservation.

**Why:** Provider-supplied response examples explicitly omit those additional fields.

**How to apply:** Resolve watch links against https://icta-webinar.com, validate expected webinar identity, use configured titles, discard contact data, and never claim an email was sent. Deduplicate conversions by registrationId, not webinarId.

SellCase uses window.location.assign inside its iframe and does not emit livecast:registered on the external-thanks branch.

**How to apply:** The same-origin thanks page can notify its parent after verification; the parent checks source/origin and retrieves the session-bound result before navigating. Never transmit handoffs or watch tokens in postMessage or analytics.
