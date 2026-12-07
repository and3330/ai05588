---
name: AI tools Claude provider policy
description: Learner AI tools must use Claude for both text and image input, with no ARK fallback.
---

學員後台 AI 工具的文字與圖片輸入統一使用 Claude，不再使用或回退 ARK。
範圍包含內建工具、自訂工具與透過相同生成入口使用的課程工具；不代表把全站圖片／影片生成等其他服務一併替換。

**Why:** 正式站「人生定位 × 變現定位」與「自我介紹」曾一起遇到 ARK 上游 HTTP 401。
使用者明確要求「這邊都改成走 CLAUDE 的 API 回應」；原先只有圖片辨識走 Claude 的決策已被取代。

**How to apply:** 沿用既有 Replit AI Integrations 的 Anthropic 連線。
Claude 設定檢查必須先於額度預扣；保留原有串流格式、結果保存、token 計費與失敗退還額度。
不可默默回退 ARK，也不可把生圖／影片供應商一起改掉。
