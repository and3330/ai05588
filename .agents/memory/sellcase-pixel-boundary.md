---
name: SellCase conversion evidence
description: Cross-origin registration tracking and provider configuration constraints
---
SellCase must allow the parent site's origin before its embedded registration page sends completion messages. An external thank-you redirect can bypass that message.

**Why:** Inspection of the provider's public embed JavaScript showed an approvedEmbedOrigins check and an early redirect before completion messaging. Merely opening/loading the iframe is not evidence of registration.

**How to apply:** For live conversion verification, check provider embed-origin and thank-you settings; require the exact iframe source, trusted origin and webinar ID. Do not substitute CTA clicks for completed registrations. Check whether SellCase itself uses the same Meta pixel before enabling duplicate conversion tracking.
