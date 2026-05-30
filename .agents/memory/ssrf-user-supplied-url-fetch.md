---
name: SSRF guard for user-supplied URL fetches
description: How to safely fetch student/admin-supplied website URLs server-side (SEO check, screenshots) without SSRF.
---

When the server fetches a URL that a user typed (showcase SEO check, screenshot capture), a plain hostname/string blocklist is NOT enough.

**Rule:** before any outbound fetch of a user-supplied URL, DNS-resolve the host and reject if ANY resolved IP is private/reserved; then follow redirects manually (`redirect: "manual"`) and re-run the same guard on every hop, capping hops.

**Why:** a string blocklist is bypassed by (a) public domains that resolve to private/link-local IPs (cloud metadata 169.254.169.254, 10.x, 192.168.x, CGNAT 100.64.x), (b) redirect-to-internal, (c) alt IP encodings the URL parser normalizes (decimal/octal IPv4, IPv4-mapped IPv6 in dotted `::ffff:1.2.3.4` AND hex `::ffff:0102:0304` forms). A prior review FAILED the task on exactly these gaps.

**How to apply:** the implementation lives in `artifacts/api-server/src/lib/seoCheck.ts` — `assertPublicUrl` (async, DNS-validated) is the entry point; `safeFetch` does manual-redirect re-validation; `isPrivateIp` covers both IP families. Reuse `assertPublicUrl` from any new code path that fetches user URLs (screenshot.ts already does). Known residual: DNS-rebinding TOCTOU between the lookup and the socket connect — accepted ceiling unless you pin IPs via a custom dispatcher/agent.
