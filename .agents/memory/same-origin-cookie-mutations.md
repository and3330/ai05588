---
name: Same-origin cookie mutations
description: CSRF boundary for session-authenticated mutations in embedded previews and production.
---

Session cookies use `SameSite=None` so login works inside Replit preview and canvas iframes. Sensitive cookie-authenticated mutations therefore require a server-side same-origin check.

**Why:** UI confirmation does not stop direct cross-site requests. Request-controlled `Host` or `X-Forwarded-*` headers cannot define the allowlist because spoofed forwarding headers can make an attacker origin appear trusted.

**How to apply:** Compare `Origin` or `Referer` only against canonical origins derived from trusted deployment configuration. Reject missing or mismatched origins for destructive and sensitive browser mutations; keep payment/provider webhooks on their signature-authenticated raw-body routes.