---
name: Admin modal save error surfacing
description: Why admin edit modals must show non-ok fetch responses instead of returning silently
---

Admin edit/save modals (e.g. order/purchase editing) must surface non-ok fetch responses to the user, not `if (!res.ok) { setSaving(false); return; }` with a console-only catch.

**Why:** An admin reported "completed order amount cannot be saved." The backend + DB actually accept the edit (verified via a rolled-back UPDATE on the completed purchase). The real cause was a swallowed non-ok response — most plausibly a 401 from an expired admin session — leaving the spinner to stop with zero feedback, which reads as "無法送出". Silent failure hides the true reason.

**How to apply:** In modal save handlers, on `!res.ok` set a visible error banner; special-case 401/403 with a re-login message and otherwise show the parsed `data.message` / status fallback; in `catch`, set a network-error message. Note manual purchases are stored with status `completed` but the orders list remaps `completed`→`paid` for the frontend (real orders only ever reach `paid`), so a record labelled 已完成 is a purchase, and its save hits `/admin/purchases/:id` (amount sent in dollars, stored ×100 cents).
