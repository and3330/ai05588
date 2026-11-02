---
name: SellCase conversion evidence
description: Cross-origin registration tracking and provider configuration constraints
---
SellCase must allow the parent site's origin before its embedded registration page sends completion messages. An external thank-you redirect can bypass that message.

**Why:** Inspection of the provider's public embed JavaScript showed an approvedEmbedOrigins check and an early redirect before completion messaging. Merely opening/loading the iframe is not evidence of registration.

**How to apply:** For live conversion verification, check provider embed-origin and thank-you settings; require the exact iframe source, trusted origin and webinar ID. Do not substitute CTA clicks for completed registrations. Check whether SellCase itself uses the same Meta pixel before enabling duplicate conversion tracking.

External completion redirects must use verified server-side handoff exchange before displaying attendee-specific viewing links or tracking registration. Do not treat query parameters as proof.

**Why:** The user confirmed SellCase has a member-level external integration key already; do not generate or rotate it. The webinar exists only in SellCase production, not its development database. Obtain the exchange authentication/body/response contract rather than assuming OAuth tokens work for external handoffs.

**How to apply:** Complete and test the receiving site's exchange before enabling SellCase's external redirect. Keep contact-data sharing off unless explicitly requested. Avoid exposing one-time handoffs to analytics or referrers.
