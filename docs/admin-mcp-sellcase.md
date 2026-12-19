# 管理員 MCP 與 SellCase

## 狀態與邊界

正式連線前需完成下列環境設定，並與 SellCase 確認回傳契約。是否已發佈以 Publishing 歷史與正式端點驗證為準，不以工作區程式碼判定。
不修改既有登入驗證、推薦碼、金流與舊訂單。登入只額外允許回到同來源 `/oauth/authorize`。
新資料表只做加法，不修改現有商務資料。開發資料庫由 `scripts/admin-integrations.sql` 建立；
正式環境需隨發佈確認新增資料表，勿執行清空或重建既有表。

## MCP 設定

- `MCP_PUBLIC_URL`：本站公開 HTTPS **origin**，正式環境設為 `https://noncodingai.com`，無路徑。
- `MCP_ALLOWED_ORIGINS`：可選，逗號分隔的可信瀏覽器來源；未設定僅允許本站來源。非瀏覽器仍需 Bearer token。
- MCP URL：`${MCP_PUBLIC_URL}/mcp`，Streamable HTTP POST、JSON response，stateless。
- Metadata：`/.well-known/oauth-authorization-server`、`/.well-known/oauth-protected-resource/mcp`。
- 動態註冊：POST `/oauth/register`，支援 `token_endpoint_auth_method: none`（預設）與 `client_secret_post`，忽略未知欄位。
- redirect URI 支援 HTTPS、HTTP localhost／127.0.0.1／[::1]（任意埠）及原生應用自訂 scheme；拒絕執行腳本、資料、檔案等危險 scheme、fragment 與帳密。授權時完整比對註冊字串。
- `client_secret_post` 的 secret 只在註冊回應提供，資料庫僅存雜湊；交換／更新 token 與撤銷時需提供。兩種 client 都必須使用 S256 PKCE 與管理員同意。
- 授權：GET `/oauth/authorize`，`response_type=code`，必須有 state、S256 PKCE 與 `resource=${MCP_PUBLIC_URL}/mcp`。
- token：POST `/oauth/token`，授權碼／refresh grant 均須 client_id、resource；授權碼另需原 redirect_uri、code_verifier。
- 撤銷：POST `/oauth/revoke`，token、client_id；或後台「已連結應用程式」。

授權碼 2 分鐘一次性；access token 15 分鐘；refresh token 30 天並輪替，重放會撤銷整組授權。
資料庫只存 SHA-256 雜湊。每次請求重新確認帳號角色與授權未撤銷。
admin 依 scope 可用全部 13 工具；sub_admin 沿用原訂單權限，只提供 list_orders、get_order、list_purchases。
工具名稱與範圍見 `mcp-tools.ts`。不提供退款、刪除、付款修改或上架工具。
課程單元（`mcp-lessons.ts`，scope `lessons:read`／`lessons:write`，只給 admin）：list_lessons、get_lesson、create_lesson、update_lesson。
create_lesson 指定課程與 Vimeo 網址，帶標題、摘要、影片秒數（存成「N 分鐘」）與可選的重點；編號與代碼自動排在最後，
新單元一律未解鎖、不公開，要到後台確認後再開放；同一門課同一支影片不重複新增。MCP 不能解鎖、公開、改方案層級、改順序或刪除單元。
既有 OAuth 授權不含新 scope，要重新授權才看得到這四個工具；固定管理員金鑰發布後即可用。
梯次更新需當前 version，且只能更新無報名的 draft；回覆須由 admin 在後台明確確認，重複確認不重複發文。
Email／電話在自由文字及結構欄位遮罩；未回傳付款 token、checkout data、內部備註。
稽核記錄動作、操作者、應用與結果，不記錄工具參數或 token。
速率限制儲存在 DB，跨服務實例生效。可定期清理過期 code、state、rate-limit rows；保留稽核依組織政策。

### 固定管理員金鑰（與 OAuth 並存）

- Secrets 名稱：`MCP_ADMIN_API_KEY`。使用至少 32 隨機 bytes 的密鑰（base64url 至少 43 字元）；不可填一般密碼。
- `MCP_ADMIN_USER_ID`：明確指定現有完整管理員的 ID。每次請求重新確認管理員資格，未設定則停用金鑰通道。
- 只供伺服器客戶端透過 Bearer header 使用；不要放在瀏覽器、網址或文件。
- 金鑰比較使用固定長度 SHA-256 雜湊與常數時間比對。稽核 `client_id` 標記 `admin-key`。
- 與 OAuth 使用相同工具，梯次／留言只能建草稿，無退款、刪除或金流寫入。
- 更換 Secret 後需讓正式執行環境載入新值（重新發布／重啟）；載入後舊金鑰失效，不宣稱更新 Secrets 面板即可即時撤銷所有執行中的實例。
- OAuth 同意頁使用綁定登入帳號與 session、十分鐘期限、一次性的表單 nonce，不依賴可能被客戶端移除的 Origin／Referer；其他管理介面的來源檢查不變。

## SellCase 環境變數

全部由伺服器讀取，沒有前端金鑰：

- `SELLCASE_BASE_URL`：SellCase HTTPS origin，正式環境設為 `https://icta-webinar.com`。
- `SELLCASE_AUTHORIZATION_URL`：完整 authorization endpoint。
- `SELLCASE_TOKEN_URL`：完整 token endpoint。
- `SELLCASE_MCP_URL`：完整 Streamable HTTP endpoint，正式環境設為 `https://icta-webinar.com/mcp`。
- `SELLCASE_CLIENT_ID`：SellCase 核發的 client ID。
- `SELLCASE_CLIENT_SECRET`：若 SellCase 要求 confidential client，透過 Secrets 提供；使用 client_secret_post。
- `SELLCASE_TOKEN_ENCRYPTION_KEY`：獨立隨機 32 bytes，64 字元十六進位，透過 Secrets 提供。
- `SELLCASE_SCOPE`：預設 `webinars:read sessions:read registrations:read`。
- `SELLCASE_REGISTRATION_ORIGINS`：可選，允許的額外報名網址 HTTPS origins，逗號分隔。

SellCase callback 必須登記為 `${MCP_PUBLIC_URL}/api/admin/sellcase/callback`。
正式 callback 為 `https://noncodingai.com/api/admin/sellcase/callback`。
本站 artifact 已將 `/mcp`、`/oauth`、`/.well-known/oauth-authorization-server`、
`/.well-known/oauth-protected-resource`（含 `/mcp` 子路徑）交由 API 服務處理；
設定須隨下次發佈才可在正式站驗證，不需更動首頁的 SPA fallback。
2026-10-29 檢查 SellCase 公開 metadata 與 `/mcp` 仍回傳 HTML，
因此 authorization/token endpoint 尚未確認，未填入猜測值。
SellCase client ID 與 token 加密金鑰也尚待設定；僅設定網址不代表已完成連線。
所有 provider endpoints 必須與 SELLCASE_BASE_URL 同來源；拒絕非公開 IP 與 HTTP redirect。
token 使用 AES-256-GCM，綁定 user ID 與用途，僅伺服器可解密。金鑰更換會使既有 token 無法解密，需重新連線。

### SellCase 契約

token response 使用 access_token、refresh_token、token_type=Bearer；expires_in 接受數字或數字字串，
未提供時保守設為立即到期，在重用前刷新，不憑空假設長效 token。scope 不要求固定字串或順序。
使用 SDK Streamable HTTP，先 initialize；SDK 管理 session header 與 JSON／SSE。
先呼叫 list_webinars（支援 JSON 陣列或 webinars 陣列），僅自動選擇唯一可用直播間；
多個直播間則明確報 ambiguous_webinar_selection，不任意選第一個。
刷新時依已存 webinar ID 比對。get_registration_link 必須傳入 webinar_id。
回應從 result.content 的 text JSON 解析（亦相容 structuredContent）：

```json
{
  "webinarId": "53d161f6-68b7-4876-b2f3-ebba3f61d752",
  "url": "https://provider.example/register/example",
  "canRegister": true,
  "reason": null
}
```

不符合契約則顯示連線失敗，不猜測欄位或偷偷報名。
SellCase 未提供使用者 ID，sellcase_user_id 因此允許 NULL，不假造身分；
授權仍綁定本站管理員、加密 token 與已選 webinar ID。正式發布需審核此欄位移除 NOT NULL，保留既有資料。
callback 各階段的 start／success／failed:分類均記錄到伺服器 log 與 integration_audit；
不記錄原始 exception message、回傳 body、code、state、token 或金鑰。
log 使用獨立隨機 trace 關聯同一次流程；稽核在交易結束、連線釋放後寫入，失敗階段不因 rollback 消失。
重新選擇會開新 OAuth 授權；callback 需登入同一 admin、一次性 state、PKCE。
連線後按「設為公開報名」才改主理人側欄 CTA；這不是發佈專案。
查詢快取最多 60 秒；到期時更新 token 並重新查詢，失敗隱藏可點擊 CTA，顯示原因。沒有排程依賴。
解除連接會移除本地加密 token、待處理 state 與公開選擇。由於 SellCase 尚未提供 revocation endpoint，
這不等於撤銷 SellCase 端授權，必要時也在 SellCase 移除授權。

## 各課程自己的說明會直播間

主理人／創業家那一場走上面的 OAuth 連線。其他課程（目前是幼幼班 `ai-starter`）不走 OAuth：
管理員在後台課程「銷售方案 → 報名方式」選「說明會（SellCase）」並貼上該直播間的連結或 ID，存進 `course_seminars`。
銷售頁用 `https://icta-webinar.com/embed/register/<直播間 ID>` 開頁內報名表單。
報名完成的交接沿用 `/api/sellcase/handoff/*`，`funnel=course:<課程代碼>`，伺服器查設定取得預期直播間再核對，
回傳的直播間不符就拒絕；課程改回直接購買後不再受理交接。交接金鑰仍是 `SELLCASE_EXTERNAL_SECRET`。

SellCase 端每個直播間要另外設定，本站無法代設：

- 允許 `https://noncodingai.com` 嵌入報名表單，並列入嵌入訊息來源名單。
- 報名完成後的外部導回網址設為 `https://noncodingai.com/seminar-thanks/<課程代碼>`（幼幼班是 `/seminar-thanks/ai-starter`）。

沒設好時表單仍可能顯示，但報名者會停在 SellCase 內建的成功畫面，不會回到本站感謝頁。

## 文件憑證清理

專案說明中的明文 Stripe 測試 API key／webhook secret 與測試帳密已移除。
正式值使用 `STRIPE_SECRET_KEY`、`STRIPE_WEBHOOK_SECRET`；測試環境帳號設定使用環境變數，不將值寫回文件。
刪除文件內容不會消除 Git 歷史或撤銷已曝光的金鑰，原有實際金鑰應由擁有者輪替。

## 驗證

`pnpm --filter @workspace/api-server exec node --import tsx --test src/lib/integrations/integrations.test.ts`
使用新增的臨時 fixture user/client/post，結束刪除，不執行真實付款。
後台 fixture：`pnpm --filter @workspace/student-portal run test:integrations-fixture`。
SellCase 真實 OAuth/選直播間需要其服務上線與設定完成後再驗收；目前沒有宣稱外部服務已連通。
