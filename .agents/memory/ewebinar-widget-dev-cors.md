---
name: eWebinar widget dev-preview CORS
description: Why eWebinar registration popups can't be verified in the Replit dev preview, and how to trigger them in-page.
---

The eWebinar embed (FixedBar widget, loaded from app.ewebinar.com/widget.js) calls
`api.ewebinar.com/v1/visitors` with credentialed XHR. In the Replit dev preview
(origin `localhost`) this is blocked by CORS (`Access-Control-Allow-Origin: *` is
rejected for credentialed requests) → `Error calling createVisitor` and the
registration form does not load reliably.

**Why:** The widget only works on the published domain (e.g. noncodingai.com), not
on the proxied localhost preview. So any in-page eWebinar registration flow CANNOT
be end-to-end verified in preview — verify on the published site instead.

**How to apply:** To open the same registration modal as the bottom floating bar
from your own button, do NOT open a new window/URL. Programmatically click the
existing widget button: scoped lookup first
(`#<widgetRootId> .ewebinar__RegisterButton`) then global fallback
(`.ewebinar__RegisterButton`), with a `window.open(registerUrl)` fallback if the
widget hasn't mounted. This reuses the already-working widget rather than
re-initializing it.

**Hiding the fixed bar without breaking the modal:** To replace the eWebinar
bottom 導航列 with a custom bar while keeping the registration modal working,
hide ONLY `.ewebinar__FixedBar` (scope it `#<widgetRootId> .ewebinar__FixedBar`).
Never reuse the aggressive `[class*='ewebinar'], [class*='Ewebinar']` hide
(EwebinarButton uses that for /checkout,/buy where the widget should be fully
gone) — it also hides the registration modal, so the in-page card flow breaks.
Keep the widget script loaded; the hidden register button is still clickable via
JS so the modal portal can still open.
