---
name: Embedded-iframe session cookies
description: Why session login fails inside Replit preview/canvas iframes and the cookie settings that fix it.
---

Login appears to succeed (POST /auth/login returns 200) but the user is
immediately bounced back to the login screen because the follow-up /auth/me has
no session.

**Cause:** the app is viewed inside an embedded iframe (Replit preview pane AND
the canvas), which is a **third-party / cross-site context**. A session cookie
with `SameSite=Lax` (or `Strict`) is not stored/sent by the browser in that
context, so the session never sticks.

**Fix:** session cookie must be `SameSite=None` + `Secure: true`.
`SameSite=None` *requires* `Secure`. This is safe here because the app is always
served through the Replit HTTPS proxy (dev preview, canvas, production) and the
Express app sets `app.set("trust proxy", 1)`, so secure cookies are honored even
in dev.

**Why not gate `secure`/`sameSite` on NODE_ENV:** dev is still HTTPS via the
proxy and still embedded in an iframe, so dev needs the same None+Secure as prod.

**How to apply:** in the express-session config set
`cookie: { secure: true, sameSite: "none", httpOnly: true, ... }`. Note: testing
over plain `http://localhost` won't carry the cookie (secure) — verify via the
HTTPS dev domain / real browser instead.
