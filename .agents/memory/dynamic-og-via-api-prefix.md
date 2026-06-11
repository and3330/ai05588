---
name: Dynamic per-page social OG on a static SPA
description: How to give dynamic routes (e.g. /articles/:slug) their own crawler-readable OG tags when the page lives on a static SPA host.
---

# Dynamic per-page social OG on a static SPA

Social crawlers (LINE, Facebook) do NOT run JS. A CSR React page that sets
`<title>`/meta client-side is invisible to them. On the seminar-landing static
host the catch-all rewrite `/* -> /index.html` means every unknown path
(including `/articles/:slug`) serves the HOME page's OG tags.

**Static build-time prerender only works for a fixed, known route list**
(see seminar-landing `vite.config.ts` `ROUTE_META` + per-route rewrites in
`artifact.toml`). It cannot cover DB-driven slugs and would go stale on every
new article until redeploy.

**Solution for dynamic content:** let `api-server` own the path prefix and
server-render the page.
- Add the prefix to api-server `artifact.toml` `services.paths` (e.g.
  `["/api", "/articles"]`). The production `router = "application"` (in `.replit`)
  and the dev proxy both dispatch by path prefix, so this routes `/articles/*`
  to api-server in BOTH dev and prod. No splat/wildcard rewrite needed.
- Mount the page router at app ROOT in `app.ts` (NOT under the `/api` mount),
  ideally before session middleware so crawler hits don't create sessions.
- Return a self-contained HTML doc (own OG/twitter/canonical + readable styled
  content fetched live from DB). Self-contained = no coupling to the SPA's
  hashed asset bundle and works in dev too. In-app client nav still uses the
  SPA's wouter route; only direct/shared loads hit the server page.

**Why:** dynamic content needs request-time rendering; the only dynamic service
on this domain is api-server. New articles then get correct previews with no
redeploy.

**How to apply:** changing artifact paths needs `verifyAndReplaceArtifactToml`
(full TOML, not in-place edit). Always HTML-escape DB-sourced text; restrict
auto-linked URLs to `http(s)`. After deploy, refresh the LINE/FB scraper cache
to see the new preview immediately.
