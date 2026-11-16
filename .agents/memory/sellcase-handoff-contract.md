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

AI 創業家與 AI 超級主理人現在共用主理人的同一場 SellCase 說明會與報名交接。既有創業家感謝頁保留處理歷史交接，不再作為新報名入口。全站停用舊報名服務，不保留舊元件、追蹤或備援連結。

**Why:** 網站主人於 2026-11-17 明確確認「AI創業家就是同一場說明會」，取代先前兩門課分開報名的安排。

**How to apply:** 新報名共用主理人後端核對的直播間設定與 `/physical-classes/thanks`，不可只換 iframe 卻仍拿創業家歷史直播間驗證。網站主人要求報名按鈕開啟頁內純表單彈窗，而非完整介紹頁。嵌入前核對來源授權，不以 `/form/` 可直接開啟推定它允許 iframe。

**Why:** SellCase 的 `/form/` 與 `/embed/register/` 回傳不同的 frame-ancestors；單獨表單頁可瀏覽，不代表可嵌入。已確認嵌入端點允許本站後，才改用彈窗。

SellCase 的 iframe CSP 放行與 `approvedEmbedOrigins` 成功訊息授權是兩個不同條件；表單可顯示，不代表完成後一定能交接或通知父頁。

**Why:** 曾看到嵌入端點的 CSP 允許本站，但公開 external-journey 設定的嵌入訊息來源名單仍為空，報名者停在供應商內建成功畫面。

**How to apply:** 分別確認表單載入、外部成功回應中的安全交接，以及父頁成功訊息授權。沒有經過後端核對的觀看網址時，不自行補造直播間連結或宣稱串接已完成。
