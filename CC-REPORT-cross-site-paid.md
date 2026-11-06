# CC-REPORT：跨站 SellCase → AI創業家 成交回傳（feat/funnel-p0-tracking）

> ⚠️ 2026-11-07 更新：第三節的 header／body／Secret 名稱已作廢，改依 SellCase merchant-events 合約，見 `CC-REPORT-contract-align.md`。

在 P0 commit `1b064e8` 之上追加，沒有 revert P0。沒有 Publish、沒有 push、沒有真扣款、沒有改 `approvedOrigins`、沒有改 consent／index.html、沒有做 CAPI、沒有寫入或印出任何密鑰。

## 一、改了哪些檔

| 檔案 | 內容 |
|---|---|
| `artifacts/api-server/src/lib/sellcaseConversion.ts`（新） | 純邏輯，不碰 DB：token 清洗、event_id、Secrets 設定判斷（只允許 DEV）、payload 組裝、HMAC 簽章、有限次重試、dispatcher（冪等判斷） |
| `artifacts/api-server/src/lib/sellcaseConversionDb.ts`（新） | 接 DB：commit 後重新讀訂單列（bundle 優先，否則單班報名；合購內的座位不重複送）、送出成功後寫入 `checkoutData.sellcasePostback` 標記（jsonb `||` 合併，只動這一個 key） |
| `artifacts/api-server/src/lib/cohortCommerce.ts` | `ReserveCohortInput.sellcaseRef` → `checkoutData.sellcase = { ref }`；`finalizeCohortPayment` 在 **transaction commit 之後**、且 `state === "paid"` 時，非同步排入回傳（fire-and-forget，不影響金流回應） |
| `artifacts/api-server/src/lib/courseBundleCommerce.ts` | `BundleInput.sellcaseRef` → `checkoutData.sellcase = { ref }` |
| `artifacts/api-server/src/lib/funnelAttribution.ts` | `looksPersonal` 改成 export（共用 email／電話判斷） |
| `artifacts/api-server/src/lib/sellcaseConversion.test.ts`（新） | 假金流＋mock fetch 測試（10 個） |
| `artifacts/api-server/package.json` | `test:funnel-attribution` 加入新測試 |
| `artifacts/seminar-landing/src/lib/funnelTracking.ts` | `captureSellcaseRef` / `sellcaseRef`：讀 URL `scRef`（或 `sc_ref`），存第一方 localStorage `aiu_sellcase_ref`，7 天到期，新連結覆蓋舊值（last touch）；`initFunnelJourney()` 啟動時抓 |
| `artifacts/seminar-landing/src/components/StaffPackageRegister.tsx`、`src/pages/PhysicalClassRegister.tsx` | 結帳 body 多帶 `sellcaseRef`（沒有就是 `undefined`，JSON 不會送出這個欄位） |
| `artifacts/seminar-landing/tests/funnel-tracking.test.ts` | 新增 scRef 測試 |
| `ARCHITECTURE.md` | 商品與結帳模組加上新 lib |

沒有改資料表、沒有改 OpenAPI（結帳 route 原本就是把 body 展開進 reserve 函式，P0 的 `attribution` 也是這樣走）。

## 二、資料流

1. SellCase CTA 導到 `https://noncodingai.com/physical-classes/checkout/?scRef=<token>`。
2. 前端在任何頁面載入時（`main.tsx` → `initFunnelJourney`）抓 `scRef`，清洗後存 localStorage 7 天。找不到參數就什麼都不做，不擋結帳。
3. 建單（`POST /api/course-bundles/checkout` 或單班 `POST` cohort checkout）body 帶 `sellcaseRef`，後端再清洗一次，存進既有 jsonb `checkoutData.sellcase.ref`。
4. 各金流（藍新 SUCCESS+PayTime、綠界、Stripe、Airwallex、和潤）原本就呼叫 `finalizeCohortPayment`。transaction commit 後，dispatcher **重新從 DB 讀**該筆訂單，只有 `status === "confirmed"`、`paymentStatus === "paid"`、`needsReview` 為 false、金額 > 0、且有合法 token 才送。
5. 成功（2xx）後寫入 `checkoutData.sellcasePostback = { eventId, sentAt }`，之後金流 webhook 重送就不會再送。

**token 規則**（前後端相同）：`^[A-Za-z0-9_-]{8,128}$`，不能是純數字，不能像 email（`@`、`%40`）或台灣手機／國際電話。只接受 `scRef`、`sc_ref` 兩個 query 名稱。token 不會進 Pixel／GA payload，也不會進 `attribution`。

## 三、事件與簽章格式（給 SellCase DEV 接收端）

```
POST <SELLCASE_CONVERSION_WEBHOOK_URL>
Content-Type: application/json
X-SellCase-Timestamp: <unix 秒>
X-SellCase-Signature: sha256=<hex(HMAC-SHA256(secret, "<timestamp>.<raw body>"))>
X-Event-Id: <event_id>
Idempotency-Key: <event_id>

{"event":"purchase.paid","event_id":"scp_<32 hex>","order_id":"COH<16 hex>","sc_ref":"<token>",
 "amount":36800,"currency":"TWD","paid_at":"2026-11-07T02:00:00.000Z"}
```

- `amount`：實付金額（整數台幣，就是金流已驗證相符的 `amountTwd`）。
- `order_id`：訂單編號 `orders.orderNumber`（= 金流 reference），不是個資。
- `event_id`：`scp_` + sha256(`sellcase:purchase.paid|<order_id>`) 前 32 碼。**同一筆訂單永遠同一個 id**，所以程序內重試、金流 webhook 重送、重開機後再送都相同；跟瀏覽器 Pixel 的 Purchase（`pu_*`）是不同 id，符合「每個事件實例獨立、同事件重試共用」。
- body 只用固定欄位組出來，訂單列上的姓名／email／電話不可能帶出去。
- 接收端驗章建議：用 raw body 重算 HMAC，constant-time 比對，並拒絕 timestamp 與現在相差超過 5 分鐘的請求；用 `event_id` 去重。
- **此格式是本站提案**，repo 裡沒有 SellCase 的 conversion 接收規格，需要 SellCase 工程師確認或告知要改的欄位／header 名稱。

**重試**：網路錯誤、逾時（10 秒）、408、429、5xx 會重試，最多 4 次，間隔 1s → 5s → 20s。其他 4xx 不重試（記 log）。`redirect: "error"`，不跟隨轉址。
**冪等**：程序內 in-flight 鎖（同一筆不會同時送兩次）＋ DB 標記；接收端再以 `event_id`／`order_id` 去重即可完全冪等。
**不送**：pending（含 ATM 取號、尚未有 PayTime）、failed、cancelled、needs_review、沒有 token 的訂單。

## 四、Secrets（只列名稱，請老闆在 Replit Secrets 填）

| 名稱 | 說明 |
|---|---|
| `SELLCASE_CONVERSION_WEBHOOK_URL` | SellCase **DEV** 接收端完整 URL。必須是 https（只有 `localhost`／`127.0.0.1` 可用 http 做本機 mock）。**程式會拒絕 `icta-webinar.com` 及其子網域**（正式站），設成正式網址等於沒設 |
| `SELLCASE_CONVERSION_HMAC_SECRET` | 與 SellCase DEV 共用的 HMAC 密鑰，至少 16 字元（建議 32 bytes 隨機值） |

兩個任一沒設（或不合格）時：**不發任何外呼、也不查 DB**，啟動後第一次付款時印一行「not configured」。目前兩者都沒設，所以這次改動上線也不會有任何外呼。

沒有重用 `SELLCASE_EXTERNAL_SECRET`：那把是 handoff exchange 的 Bearer 憑證（我們送給 SellCase 證明身分）。拿它當 HMAC key 等於同一把鑰匙兩種用途，一邊外洩兩邊都失守，輪替時也會互相牽動，所以建議用獨立的新密鑰。

日後要切正式 SellCase：需要改程式移除正式網域的封鎖（刻意設計成要改 code，避免只改 Secret 就打到正式），請另案確認。

## 五、`approvedOrigins = []` 的影響（沒有改它）

- 這次的 `scRef` 是**頂層頁面跳轉**：使用者點 SellCase 上的 CTA，整頁導到本站結帳頁，token 在 URL 上。這條路不需要 iframe postMessage，所以 `approvedOrigins` 為空**不影響**本站抓 `scRef` 與 paid 回傳。
- 會受影響的是**嵌入式**情境：如果 SellCase 報名頁是放在本站 iframe 裡、而 CTA／scRef 是透過 postMessage 傳給父頁，SellCase 的 embed JS 會因為 `approvedOrigins`（approvedEmbedOrigins）沒有本站而不送訊息（見 `.agents/memory/sellcase-pixel-boundary.md`），這種情境就拿不到 scRef，訂單會沒有 token，回傳自然 noop。
- 若 SellCase 端的 scRef 歸因有依賴 origin 白名單（例如只接受從允許的 origin 回傳的 conversion，或用它產生 CTA 連結），那可能整批被 SellCase 判為不歸因。這要請 SellCase 確認；**這次沒有改它**。

## 六、測試證據

```
node --test artifacts/seminar-landing/tests/funnel-tracking.test.ts        → pass 11 / fail 0（P0 的 10 個＋新增 1 個）
api-server：sellcaseConversion.test.ts + funnelAttribution.test.ts          → pass 12 / fail 0
```

api-server 新增測試（假金流＝記憶體訂單 pending → paid／failed／needs_review；fetch 全部 mock，不連網、不碰 DB）：
- `fake payment: pending sends nothing, paid sends exactly once, gateway redelivery does not resend`：ATM pending 時 0 次；paid 後 1 次；同一筆再 dispatch 回 `already-sent`，仍是 1 次。並驗證 payload 只有 7 個固定 key、URL／body／header 都沒有 email、電話、`@`、密鑰；`X-SellCase-Signature` 用同一把 secret 獨立重算相符；`Idempotency-Key` = event_id；`redirect: "error"`。
- `fake payment: failed and needs_review orders are never posted`：failed、needs_review、沒 token、找不到訂單，外呼 0 次。
- `retry: network + 5xx retried with backoff, same event_id and body every attempt`：network → 503 → 502 → 200，共 4 次，backoff 依序，4 次的 event_id 與 body 完全相同。
- `retry: bounded attempts; 4xx not retried; unsent order retried later with the same event_id`：500 最多 3 次即停；400 只送 1 次；第一次全失敗未寫標記，之後金流重送再觸發時用**同一個** event_id 成功。
- `not configured: no DB lookup and no outbound call even for a paid order`。
- `logs never contain the token or the secret`。
- `config`：未設、密鑰太短、`icta-webinar.com`／`www.icta-webinar.com`、非 https、URL 帶帳密 → 全部視為未設定。
- `token sanitize`、`event_id`（固定、各訂單不同、與 `pu_*` 不同）、`eligibility`。

前端新增測試：`scRef` 存取與 7 天到期；沒參數 noop；email、`%40`、手機、`+886`、太短、太長都拒絕；Pixel／test 通道 payload 與 `attribution()` 都不含 token。P0 的「dev 不打正式 Pixel／GA4／GTM」測試照樣通過（本次沒動追蹤發送路徑）。

Typecheck：
- `artifacts/seminar-landing`：`tsc --noEmit` 通過（exit 0）。
- `artifacts/api-server`：本次改到的檔案 0 個錯誤。剩下的都是 P0 報告已記錄的既有問題（api-zod 沒建置造成的 10 個 TS6305、`courseStudentRoster.integration.test.ts` 的 TS7006）。

環境限制（與 P0 相同）：Windows 缺 `@esbuild/win32-x64`，`tsx` 跑不起來。api-server 測試改用 Node 原生 TS stripping，加一個暫時的 resolve hook 補副檔名（hook 放在 job 暫存目錄，沒進 repo）。在 Replit 上直接跑 `pnpm --filter @workspace/api-server run test:funnel-attribution` 即可。DB integration 測試（`finalizeCohortPayment` 真正走 DB 後觸發）本機沒有資料庫，沒跑。

## 七、沒做／後續

- 中央知識庫（Supabase `knowledge`）這個 session 沒有可用的連線工具，**沒有查也沒有更新** `project:ai-entrepreneur` 卡，請下次有連線時補 `last_activity`／`todo`。
- 回傳的重試在程序記憶體裡；若重試期間伺服器重開，該次會中斷（訂單沒有標記，下一次金流 webhook 重送會補送；但若金流不再重送就不會補）。如需保證送達，下一步可加「掃描已 paid、有 token、沒標記的訂單」的補送排程或後台按鈕。
- needs_review 訂單之後若被 admin 人工改成 confirmed，目前**不會**觸發回傳（依規定 needs_review 不送；人工確認後是否補送請老闆決定）。
- 退款／取消沒有回傳 SellCase（沒有規格）。
- SellCase DEV 接收端的實際 URL、密鑰、欄位命名需要 SellCase 確認；確認後只要填 Secrets，不用改程式（除非欄位名稱要改）。
- 結帳若是「恢復既有未付款訂單」（`resumed: true`），不會覆寫原本存的 token（沿用第一次建單時的值）。
