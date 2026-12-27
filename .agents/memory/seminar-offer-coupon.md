---
name: 說明會方案優惠碼
description: Which /seminar-offer cards accept discount codes and what price the code applies to.
---
2026-12-27 起頁面改賣小學班、中學班、AI 大學全修班（內容見 ARCHITECTURE.md），三個都不可用優惠碼。以下是單買卡片（預設隱藏）的規則；「大套裝」即現在的 AI 大學全修班。

單堂（AI 創業家、AI 超級員工）可用優惠碼，折抵基準是「說明會價」；大套裝一律不可用。舊生價與優惠碼併用仍受 allowAlumniCouponStack 控制。
**Why:** 老闆 2026-12-17 指示「提供給買單堂可以使用，大套裝不能用」。
**How to apply:** 前後端都要擋大套裝；前端送出前要自動驗證已輸入未套用的碼（見 discount-code-must-auto-apply）。

中學班是線上課＋實體課（老闆 2026-12-27）：一張中學班實體課券，另附小學班與它的券。AI 大學全修班三張券：AI 超級員工、小學班、中學班。

舊版大套裝的選課券（老闆 2026-12-17）：兩張，一張 AI 超級員工（實體或直播，依買家選擇），一張幼幼班。贈送課程若有單人選課券方案（如幼幼班實體課），就隨贈送附一張券；沒有的（如 AI 影音實戰）只開通課程。
