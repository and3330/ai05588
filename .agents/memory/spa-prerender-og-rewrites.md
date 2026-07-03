---
name: SPA per-route OG titles in production
description: Why per-page social-share titles were all the homepage title, and the rewrite rule that fixes it
---

# Per-route OG/social titles for the static SPA

seminar-landing is a Vite SPA served as `static` in production. A build-time
plugin (`prerenderRouteMetaPlugin` in vite.config.ts, `apply:"build"`) writes
per-route `dist/public/<path>/index.html` files with injected `<title>`/OG meta
for each entry in `ROUTE_META`.

**Trap:** the production static config had a single catch-all rewrite
`from="/*" to="/index.html"`. That serves the HOMEPAGE html (homepage og:title)
for every URL, so the prerendered per-route files were never used — every shared
link showed the homepage title.

**Fix / rule:** add an explicit rewrite per prerendered route
(`from="/<path>" to="/<path>/index.html"`) BEFORE the catch-all in
`.replit-artifact/artifact.toml` (edit via `verifyAndReplaceArtifactToml`, not in
place). When you add a route to `ROUTE_META`, add the matching rewrite too.

**Also:** the dev server (vite dev) does NOT run the prerender plugin, so OG meta
is only correct in a production build — never debug share titles from the dev
preview URL. Changes require a redeploy to take effect.

**Trailing-slash canonical form:** because prerendered routes are directories
(`/<path>/index.html`), production 301s `/vsl` → `/vsl/`. Sitemap `<loc>`,
canonical, and prerendered og:url must ALL use the trailing-slash form or
Search Console flags "URL has redirect".

**Canonical upsert rule:** the inline head script must derive canonical/og:url
from `location.pathname` (normalized to trailing slash), never hardcode
origin+'/' (that claims homepage canonical on every page), and must UPSERT
(querySelector first, create only if missing) so prerender-injected og:url
isn't duplicated.
