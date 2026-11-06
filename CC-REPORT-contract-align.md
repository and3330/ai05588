# CC-REPORT：對齊 SellCase merchant-events 合約（feat/funnel-p0-tracking）

- 時間：2026-11-07（Asia/Taipei）
- 基準：在 `df9d799` 之上追加一個 commit；P0 未 revert。SellCase 端未動。未 Publish、未 push、未合併。
- 本報告不含任何密鑰值。

## 一、合約對照表

| 項目 | 舊提案（df9d799） | 現在（照 SellCase 合約） |
|---|---|---|
| URL | `SELLCASE_CONVERSION_WEBHOOK_URL`（整段自訂） | `POST {base}/api/external/merchant-events/:webinarId`（路徑寫死；base 只取 origin） |
| base | — | `SELLCASE_MERCHANT_EVENTS_BASE_URL`（明確 DEV base，優先）→ 否則 `SELLCASE_BASE_URL` |
| webinarId | — | `SELLCASE_WEBINAR_ID`（限 `[A-Za-z0-9_-]{1,100}`，URL encode）；測試固定用 `53d161f6-68b7-4876-b2f3-ebba3f61d752` |
| 時間戳標頭 | `X-SellCase-Timestamp` | `X-External-Timestamp`（Unix 秒） |
| 簽章標頭 | `X-SellCase-Signature: sha256=<hex>` | `X-External-Signature: <hex>`，HMAC-SHA256 of `timestamp + "." + rawBody`，**無前綴** |
| 其他標頭 | `X-Event-Id`、`Idempotency-Key` | 移除（合約沒定義） |
| 事件 | `event: "purchase.paid"` | `status: "paid"`（沒加 `type`，避免兩個欄位互相矛盾） |
| 事件 id | `event_id` | `eventId`（`scp_` + sha256 前 32 碼，同一訂單永遠同一個；跟 Pixel `pu_*` 分開） |
| 訂單 | `order_id` | `orderId` |
| 金額 | `amount`（元） | `amountMinor` = 元 × 100 的整數（跟站內 `amount_minor` 同單位；不是安全整數就不送） |
| 幣別 | `currency` | `currency`（大寫） |
| 關聯 token | `sc_ref` | `scRef` |
| 付款時間 | `paid_at`（可為 null） | `occurredAt`（ISO，沒有就不帶） |
| 其他選填 | — | `webinarId`、`isTest: true` |
| HMAC 密鑰 | `SELLCASE_CONVERSION_HMAC_SECRET` | `SELLCASE_EXTERNAL_SECRET`（=該會員整合密鑰；不讀 `SESSION_SECRET`，舊名已不再讀） |
| 未設定 | 缺 URL/密鑰 → noop | 缺 base、密鑰、webinarId 任一個 → noop（不外呼、不查 DB） |

送出範例（假資料）：

```
POST https://<sellcase-dev>/api/external/merchant-events/53d161f6-68b7-4876-b2f3-ebba3f61d752
Content-Type: application/json
X-External-Timestamp: 1794016800
X-External-Signature: <64 位 hex>

{"eventId":"scp_…","orderId":"COH…","status":"paid","amountMinor":3680000,"currency":"TWD",
 "scRef":"scr_…","webinarId":"53d161f6-…","occurredAt":"2026-11-07T02:00:00.000Z","isTest":true}
```

這些都沒改：只送 confirmed＋paid 的訂單（pending／failed／needs_review 不送）、在 commit 之後才 fire-and-forget、網路錯誤／408／429／5xx 有上限地重試（每次 body 和 eventId 都一樣，只會換 timestamp 和簽章）、成功後寫 `checkoutData.sellcasePostback` 標記防止重送、log 不寫 token 和密鑰、payload 用白名單欄位組出來（不會帶到 PII）。

## 二、需要老闆／SellCase 確認的決定

1. **正式站仍然封鎖**：只要 base 是 `icta-webinar.com`（或它的子網域）就不送，所以目前所有事件都是 `isTest: true`。`.replit` 裡的 `SELLCASE_BASE_URL` 本來就指向正式站（OAuth／MCP 在用），所以光有它**不會**觸發外呼，要再設 `SELLCASE_MERCHANT_EVENTS_BASE_URL`（SellCase DEV origin）才會送。要上正式站得另外改 code（拿掉封鎖、`isTest` 改成依環境決定），這次刻意沒做，要等老闆確認，因為牽涉金流。
2. **`SELLCASE_EXTERNAL_SECRET` 一鑰兩用**：照合約文件，這把同時給 `routes/sellcase-handoff.ts` 當 Bearer，也拿來做 merchant-events 的 HMAC。這跟 SellCase「同一會員整合密鑰」的設計一致，但輪替時兩條路要一起換。
3. 收到重複事件時 SellCase 回 2xx 才算「已送出」；如果它回 409，目前會被當成 rejected，不重試，也不寫標記。請 SellCase 確認重複事件的回應碼。

## 三、改動的檔案

| 檔案 | 改了什麼 |
|---|---|
| `artifacts/api-server/src/lib/sellcaseConversion.ts` | URL、標頭、簽章（去掉前綴）、body 欄位、`amountMinor`、讀的 env 名稱、webinarId 驗證 |
| `artifacts/api-server/src/lib/sellcaseConversion.test.ts` | 照新合約改斷言，並補上：沒有 `sha256=`、沒有 `X-SellCase-*`、沒有舊欄位、`amountMinor` 是整數、浮點金額拒送、三個 env 缺任一個就 noop、不讀 `SESSION_SECRET`／舊 HMAC 名、路徑固定、DEV base 優先 |
| `artifacts/api-server/src/lib/sellcaseConversionDb.ts` | 未設定時的提示改列新的 env 名稱（只印名稱） |
| `ARCHITECTURE.md` | 商品模組的說明改成 merchant-events |
| `CC-REPORT-cross-site-paid.md` | 開頭加註：舊格式已作廢，請看本報告 |

呼叫的地方（`cohortCommerce.ts` 的 `finalizeCohortPayment`）不用改。

## 四、測試結果

本機是 Windows，`node_modules` 是 Replit（Linux）裝的，缺 `@esbuild/win32-x64`，所以 `tsx` 跑不起來。改用 Node 24 內建的 TS type-stripping，再加一個只負責補 `.ts` 副檔名的 resolve hook（放在 job 暫存目錄，沒進 repo），測試內容完全一樣：

- api `test:funnel-attribution`（`funnelAttribution.test.ts` + `sellcaseConversion.test.ts`）：**12/12 pass**
- landing `test:funnel`（`node --test tests/funnel-tracking.test.ts`）：**11/11 pass**
- `tsc --noEmit`（api-server）：本次改的檔案 0 個錯誤；另有 11 個錯誤在無關檔案（`auth.ts`、`courses.ts`、`health.ts` 等），跟這次的改動無關

到 Replit 上請照原本的 script 再跑一次：`pnpm --filter @workspace/api-server run test:funnel-attribution`、`pnpm --filter @workspace/seminar-landing run test:funnel`。

## 五、缺少的 Secret 名稱（只列名稱）

本機環境下面這些全都沒設：

- `SELLCASE_EXTERNAL_SECRET`
- `SELLCASE_WEBINAR_ID`
- `SELLCASE_MERCHANT_EVENTS_BASE_URL`（SellCase DEV origin；`SELLCASE_BASE_URL` 是正式站，會被封鎖，填了也沒用）
- `SELLCASE_BASE_URL`（本機 shell 沒有，只寫在 `.replit`）

## 六、E2E

**缺 Secret 已停。** 沒有打 SellCase dev，沒有捏造密鑰，也沒有扣款。

Secrets 設好之後要做的 e2e：在 DEV 用假金流讓一筆帶 `scRef` 的訂單變成 paid，確認 SellCase 回 2xx 且收到 `isTest:true` 的事件；然後用同一個 `orderId`／`eventId` 再送一次（可以先手動清掉 `checkoutData.sellcasePostback` 標記），確認 SellCase 只算一筆。
