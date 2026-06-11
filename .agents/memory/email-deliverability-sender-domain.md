---
name: Email deliverability — verified sender domain
description: Why marketing/transactional mail landed in spam, and the rule for the Resend From address.
---

Mail from this project was landing in spam because the From address used a
domain that was NOT verified in Resend.

**Rule:** the Resend `From` (env `RESEND_FROM_EMAIL`, consumed in
`api-server/src/lib/email.ts`) MUST use a domain that is fully verified in the
Resend dashboard (SPF + DKIM, ideally DMARC). If unset it falls back to the
shared test domain `onboarding@resend.dev`, which always spams.

**Why:** receivers (Gmail/Outlook) reject/junk mail whose From domain fails
SPF/DKIM/DMARC alignment. A pretty-but-unverified domain is worse than useless.

**How to apply:**
- Keep `From` domain == a Resend-verified domain, and keep `replyTo` on the same
  brand domain for alignment.
- Verified domain as of 2026-06: `cms-edu.com` (used `Service@cms-edu.com`).
  `noncodingai.com` was the previous From but was NOT verified → spam.
- Changing `RESEND_FROM_EMAIL` requires restarting api-server (env read at start)
  for dev, and a redeploy for production.
