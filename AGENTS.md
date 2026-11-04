# 給 AI 的守則（AI創業家／noncodingai.com）

1. **先看 `ARCHITECTURE.md`**，找到任務屬於哪個模組，只打開那個模組的檔案。不要整個專案讀一遍。
2. 細節查 `replit.md`、`docs/`、`.agents/memory/`。
3. `routes/admin.ts` 很大，用搜尋找到要改的路由再讀那一段。
4. 這是正式營運的網站（有真實金流）：改金流、發票、點數、權限相關程式前，先列計畫給老闆確認。
5. 金鑰、token 一律放 Replit Secrets，絕不寫進任何檔案（包括 `.replit`）。
6. 公司中央知識庫的專案卡是 `project:ai-entrepreneur`：開工前先查，做完更新卡上的 `last_activity`、`todo`。
7. 改了模組結構（新增或搬移 route、lib、資料表），順手更新 `ARCHITECTURE.md`。
