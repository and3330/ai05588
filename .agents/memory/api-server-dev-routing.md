---
name: api-server dev routing
description: Where the api-server is reachable in dev, and how IP geolocation gets the client IP.
---
Path-based routing means `$REPLIT_DEV_DOMAIN/api/...` does NOT reach the api-server — the
raw dev domain root maps to the default web artifact, so curling it returns empty/HTML.
To test api endpoints in dev: curl the api-server's own PORT directly
(`http://localhost:<PORT>/api/...`, grep the workflow log "Server listening on port N"),
or go through a frontend artifact (browser relative `/api` is proxied correctly).

**IP geolocation:** geoip-lite lookup needs a public IP. With `trust proxy` set, the real
visitor IP is the first entry of `x-forwarded-for`; `req.ip` is a fallback. Strip the
`::ffff:` IPv4-mapped prefix before lookup. Private/localhost IPs return null → callers must
default gracefully (e.g. /globalmysg keeps MYR when geo is null).
