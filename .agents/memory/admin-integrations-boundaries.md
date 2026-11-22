---
name: Admin integration boundaries
description: MCP and SellCase safety and compatibility decisions.
---

MCP must not grant broader permissions than the existing admin role. sub_admin authorization is limited to order/purchase reads; full admin may create cohort/reply drafts, never auto-publish those.

**Why:** user requested administrator MCP without changing existing login/payment behavior; adding a new channel cannot become privilege escalation.

**How to apply:** retain per-request role checks, revoked grant checks, explicit in-portal confirmation for replies, and draft-only cohort writes.

Article publishing is an explicitly authorized exception: the fixed admin key may directly publish articles; OAuth clients must neither discover nor invoke article tools. No article deletion tool.

This exception is limited to announcements; cohorts and forum replies still require drafts. Owner authorized HTML rendering on 2026-11-03 at 19:59: server whitelist sanitization, sanitization again on output, and CSP on public HTML article pages. All other surfaces and text articles still escape plain text.

**Why:** rich announcements need images and embedded videos without allowing arbitrary active content.

**How to apply:** use the shared sanitizer for every HTML write and read; never render unsanitized stored HTML. Expanding tags, attributes or iframe hosts requires another review.

Audit actions never contain article bodies: `publish_article:<id|pending|none>:<valid-slug|invalid>:sha256=<16 hex|none>`, `update_article:<id|invalid>:fields=<sorted allowed input fields>:sha256=<16 hex|none>`, and `list_articles`. Hash the caller's original untrimmed content, consistently across attempt/outcome; no shared request state.

**Why:** the owner authorized automated publishing while retaining the draft-only restrictions for cohorts and forum replies.

**How to apply:** keep article output to metadata only (no body or user data), preserve numeric slugs/URLs rather than applying the generic phone mask, and audit validation failures as well as accepted calls. SDK input validation happens before tool callbacks, so callback-only auditing misses malformed inputs.

Owner approved a separate fixed administrator key for Grok Bot; OAuth remains for external clients. Bind the key to an explicitly configured existing admin, never an arbitrary fallback account.

**Why:** automation needs stable authentication without expanding write permissions or losing attributable audit records.

**How to apply:** keep draft-only tools and `admin-key` audit attribution; key rotation takes effect only after the serving processes load the new Secret.

OAuth consent CSP must permit the verified callback origin (or native callback scheme), in addition to the same-origin form POST. Never add arbitrary destinations or remove exact registered redirect validation.

**Why:** Chromium enforces `form-action` on a form submission's redirects. A self-only policy allowed grant creation but blocked the redirect to Cursor, leaving unused authorization codes and no tokens; this was reproduced with a local browser.

**How to apply:** derive the policy only after validating the exact registered redirect URI. Do not copy callback path/query data into CSP; preserve PKCE, state, session nonce, expiry and token checks.

Owner reports OAuth/MCP published on 2026-10-29, but public discovery and MCP probes still returned HTML; treat its response contract as provisional until live acceptance.

**Why:** no verified upstream contract exists yet. Guessing provider fields or falling back to an unrelated webinar/checkout would mislead learners.

**How to apply:** require configuration, fail closed on incompatible responses, never expose encrypted credentials, and require explicit admin selection before switching the public staff-course CTA. Do not publish without owner confirmation.

SellCase owner confirmed token exchange succeeds and its registration tool requires an explicit webinar ID, returns camelCase JSON in MCP text content, and does not supply a provider user ID.

**Why:** the original provisional contract incorrectly assumed implicit webinar selection and required unavailable identity fields.

**How to apply:** never fabricate provider identity or choose arbitrarily among multiple webinars; validate against the authorized listing and retain stage-only diagnostics without payloads.

SellCase registration embeds must always retain a full-page fallback link, including after iframe `load`.

**Why:** cross-origin frame-ancestors rejection can still emit `load`; browsers cannot reliably expose the failure to the parent page.

**How to apply:** allow only https://icta-webinar.com, show the fallback immediately, and add delayed guidance without claiming a loaded frame proves the form is usable.

The owner wants the free-lecture CTA visible immediately, while availability is checked in the background.

**Why:** waiting for the upstream connection before showing the button makes visitors wait unnecessarily.

**How to apply:** keep the CTA visible, show pending/unavailable states inside the dialog, and never bypass server availability checks when loading the registration form.
