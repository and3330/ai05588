---
name: SellCase one-time handoff contract
description: Provider-confirmed exchange semantics and iframe redirect boundary.
---
SellCase handoffs expire after ten minutes and can be consumed only once. The provider marks them consumed before returning the result; a lost successful response cannot be recovered by retrying.

**Why:** The provider engineer confirmed there is no idempotent re-fetch API, and both expired and consumed credentials return 401.

**How to apply:** Claim exchanges atomically before the external request, save verified results bound to the browser session, and never retry ambiguous external failures. Do not count a conversion without a verified result.

The response has registrationId, webinarId, selectedSession (null or UTC ISO string), optional relative watchUrl and optional contact. It has no title or mail delivery status. A non-null timestamp alone cannot distinguish a started session from a future reservation.

**Why:** Provider-supplied response examples explicitly omit those additional fields.

**How to apply:** Resolve watch links against https://icta-webinar.com, validate expected webinar identity, use configured titles, discard contact data, and never claim an email was sent. Deduplicate conversions by registrationId, not webinarId.

SellCase uses window.location.assign inside its iframe and does not emit livecast:registered on the external-thanks branch.

**How to apply:** The same-origin thanks page can notify its parent after verification; the parent checks source/origin and retrieves the session-bound result before navigating. Never transmit handoffs or watch tokens in postMessage or analytics.

AI 創業家報名改用 SellCase；AI 主理人維持獨立直播間與感謝頁。全站停用舊報名服務，不保留舊元件、追蹤或備援連結。

**Why:** 網站主人要求兩門課都使用 SellCase，並完整刪除舊服務內容，但不能把不同課程的報名結果與轉換混在一起。

**How to apply:** 創業家使用 `/thank-you`，主理人使用 `/physical-classes/thanks`；伺服器核對各自直播間，分開保存交接結果。未核准嵌入來源時用直接報名連結。
