# 綠界 ECPay 金流整合文檔

本文件說明 CM生活+ 與綠界 ECPay AIO（All-In-One）金流的整合方式，涵蓋一次付清、信用卡分期、付款回調、退款、與本專案實際採用的踩雷規避方式。發票串接請見 `docs/ecpay-invoice-integration.md`。

---

## 1. 模組分布

| 檔案 | 用途 |
| --- | --- |
| `server/payment/ecpay.ts` | 主要金流模組：建立訂單、CheckMacValue 驗章、查詢交易編號、退款、回調驗證 |
| `server/payment/index.ts` | `PaymentProvider` 型別、`getAvailableProviders()`、`getBaseUrl()`、`INSTALLMENT_MIN_AMOUNT` |
| `packages/taiwan-payment/ecpay.ts` | 同邏輯的可攜版本（套件化），對外提供相同 API，用於 starter kit |
| `server/routes.ts` | 付款發起 (`/api/payment/initiate`)、回調 (`/api/payment/ecpay/notify`、`.../return`)、退款入口 |
| `server/payment/ecpay-invoice.ts` | 發票串接（獨立流程，見發票文檔） |
| `server/payment/ecpay-logistics.ts` | 物流串接（與金流同 MerchantID，但 HashKey/IV 可獨立設定） |

---

## 2. 環境變數

| 變數 | 必填 | 說明 |
| --- | --- | --- |
| `ECPAY_MERCHANT_ID` | 正式環境必填 | 綠界特店編號。**未設定即視為測試模式**，自動切換 stage 端點與測試卡 |
| `ECPAY_HASH_KEY` | 正式環境必填 | 特店 HashKey |
| `ECPAY_HASH_IV` | 正式環境必填 | 特店 HashIV |
| `SITE_URL` | 建議 | 對外 callback 網址。未設定則回退 `REPLIT_DEV_DOMAIN` → `REPLIT_DOMAINS` → `https://cmsedu-life.com` |
| `ECPAY_LOGISTICS_HASH_KEY` / `ECPAY_LOGISTICS_HASH_IV` | 物流選填 | 物流獨立金鑰。未設定則回退到金流的 HashKey/HashIV |

**測試環境內建值**（寫死在 `server/payment/ecpay.ts:3-8`）：
- MerchantID `3002607`
- HashKey `pwFHCqoQZGmho4w6`
- HashIV `EkRm7iFT261dpevs`
- API `https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5`

只要 `ECPAY_MERCHANT_ID` 沒設定，整支金流就會用測試特店打 stage。**部署前務必確認三個環境變數都到位**，否則正式網域的訂單會跑進綠界測試帳號。

---

## 3. 付款方式對應

`PaymentProvider` 型別（`server/payment/index.ts:6`）定義所有支援的付款管道，與綠界相關的有：

| Provider id | 顯示名稱 | 綠界 ChoosePayment | CreditInstallment | 最低金額 |
| --- | --- | --- | --- | --- |
| `ecpay` | 綠界 ECPay | `ALL`（信用卡 / ATM / 超商） | — | — |
| `ecpay_installment_3` | 綠界分期 3期 | `Credit` | `3` | `5000` |
| `ecpay_installment_6` | 綠界分期 6期 | `Credit` | `6` | `5000` |

分期門檻常數 `INSTALLMENT_MIN_AMOUNT = 5000` 定義於 `server/payment/index.ts:9`，並在 `routes.ts:4933` 強制檢查。

> 綠界官方支援 3/6/12/18/24/30 期。本專案目前只開 3/6 期；若要擴充：
> 1. 在 `PaymentProvider` 加上 `ecpay_installment_12` 等
> 2. 在 `getAvailableProviders()` 增加對應條目
> 3. `routes.ts:4930` 的 regex `ecpay_installment_(\d+)` 可自動取出期數，不需改
> 4. 後台訂單顯示 / 獎金 `getPaymentLabel` 補上對應 label

---

## 4. 端點

### 4.1 發起付款

```
POST /api/payment/initiate
```

請求由前端送出，需登入。後端會：
1. 把 stale pending 交易標為 abandoned（避免重試造成多筆 pending）
2. 依 `provider` 分流呼叫 `createECPayOrder()` / `createNewebPayOrder()` / Stripe
3. 寫入 `payment_transactions`（`tradeNo`、`orderId`、`orderType`、`provider`、`amount`）
4. 對 ECPay 回傳 `{ type: "form_redirect", apiUrl, params }`，由前端組成隱藏表單 POST 到綠界

> ECPay 不支援 JSON / GET 跳轉，**一定要以 HTML form POST 把 params 整包丟到 `apiUrl`**。前端的 `PaymentRedirect` 元件已經處理。

### 4.2 後端對伺服器通知（Server-to-Server）

```
POST /api/payment/ecpay/notify
```

綠界付款成功後，會以 `application/x-www-form-urlencoded` POST 到此端點。流程（`routes.ts:5719-5744`）：

1. `verifyECPayCallback(req.body)` 驗 CheckMacValue
2. 用 `MerchantTradeNo` 查 `payment_transactions`
3. **比對 `TradeAmt` 與 `tx.amount`**，金額不符不入帳（防竄改）
4. 把綠界 `TradeNo` 寫回 `payment_transactions.providerTradeNo`（之後退款用）
5. 呼叫 `handlePaymentSuccess(orderId, orderType, "ecpay", tradeNo)` 觸發訂單側效應
6. 一律回 `1|OK`，失敗回 `0|Error`

> 綠界要求回應字串 `1|OK` 才會停止重試，否則會持續打 24 小時。

### 4.3 用戶瀏覽器導回

```
POST /api/payment/ecpay/return
```

由用戶瀏覽器跳轉，邏輯與 `/notify` 幾乎相同，差別在最後 redirect：
- 成功：`/member/orders?payment=success`
- 失敗：`/member/orders?payment=error`

> 兩個端點都要做完整入帳邏輯，因為 `/return` 偶爾會比 `/notify` 早到（用戶瀏覽器較快），不能假設順序。

---

## 5. CheckMacValue 驗章規則

`server/payment/ecpay.ts:22-41` 實作。陷阱很多，照抄即可，注意：

1. **參數依 key 字典序排序（小寫比較）**：`a-zA-Z` 大小寫不分，先轉小寫再 `localeCompare`
2. 串接格式：`HashKey={hashKey}&{k1}={v1}&{k2}={v2}...&HashIV={hashIV}`
3. **`encodeURIComponent` 後轉小寫**
4. 還原以下字元（綠界規格與 .NET `HttpUtility.UrlEncode` 一致）：
   - `%2d` → `-`
   - `%5f` → `_`
   - `%2e` → `.`
   - `%21` → `!`
   - `%2a` → `*`
   - `%28` → `(`
   - `%29` → `)`
   - `%20` → `+`（空白要變加號，不是 `%20`）
5. SHA256 hash → 全大寫

`verifyECPayCallback` 用相同算法重算後比對 `body.CheckMacValue`。

---

## 6. 建立訂單參數

`createECPayOrder()` 會組出以下 params 並計算 CheckMacValue：

| 參數 | 值 | 備註 |
| --- | --- | --- |
| `MerchantID` | env | |
| `MerchantTradeNo` | `CM` + `Date.now()`，最長 20 字元 | 綠界要求 ≤ 20 字 |
| `MerchantTradeDate` | `YYYY/MM/DD HH:mm:ss`（**台灣時區**） | 用 `Asia/Taipei` 取，避免 UTC 偏差 |
| `PaymentType` | `aio` | |
| `TotalAmount` | 整數字串 | |
| `TradeDesc` | `CM生活+線上付款` | |
| `ItemName` | 商品名，**截斷 400 字** | 多商品用 `#` 分隔 |
| `ReturnURL` | `notifyUrl` | S2S 通知 |
| `OrderResultURL` | `returnUrl` | 用戶導回 |
| `ClientBackURL` | `/member/orders` | 用戶按返回時跳轉 |
| `ChoosePayment` | `Credit`（分期）/ `ALL`（其他） | |
| `EncryptType` | `1` | SHA256 |
| `NeedExtraPaidInfo` | `Y` | 取得授權碼 |
| `CustomField1` | `paymentRefId` | 內部訂單 ID，回調時取回 |
| `SimulatePaid` | `0`（測試模式才帶） | 設為 `1` 會自動模擬已付款 |
| `CreditInstallment` | `3`/`6`/...（分期才帶） | |

> `CustomField1` 是回調時對應內部訂單的關鍵，**改名前要確認 `verifyECPayCallback` 也跟著改**。

---

## 7. 退款流程

`refundECPay(merchantTradeNo, amount, storedProviderTradeNo?)`（`server/payment/ecpay.ts:139`）：

1. 優先用 `payment_transactions.providerTradeNo`（綠界 TradeNo），沒有就呼叫 `QueryTradeInfo/V5` 即時查
2. POST `CreditDetail/DoAction`，帶 `Action=R`（Refund）+ `TotalAmount`
3. 解析 `RtnCode === "1"` 為成功

**踩雷**：
- 綠界退款 API **只支援信用卡訂單**。ATM/超商請走銀行手動匯款，不能呼叫此函式
- `Action=R`（請款後退款）跟 `Action=N`（取消授權，未請款）不同。本專案統一用 `R`，因為綠界預設自動請款
- 同一筆訂單**不能多次部分退款**（綠界限制）。要部分退款只能一次到位
- 退款 amount **必須整數新台幣**

退款入口在 `routes.ts:6336`，依 `provider` 分流到對應 refund 函式。

---

## 8. 測試

### 測試模式自動啟用
不設 `ECPAY_MERCHANT_ID` → 自動用測試特店、stage 端點。

### 測試卡號

| 卡號 | 預期結果 |
| --- | --- |
| `4311-9522-2222-2222` | 授權成功 |
| `4000-2211-1111-1111` | 3D 驗證後成功 |
| `4000-0000-0000-0002` | 授權失敗 |

- 有效月：任意未來月份（如 `12/30`）
- CVV：任意三碼
- 3D 驗證碼：`1234`

### 本地測試 callback

綠界要打到公開網址，本機用 `REPLIT_DEV_DOMAIN` 或 ngrok。`getBaseUrl()` 會自動組對外 URL，但**機器睡著時 callback 會失敗**，建議至少跑著 workflow。

---

## 9. 已知踩雷整理

1. **金額不一致就拒收**：notify/return 都要對 `TradeAmt === tx.amount`。曾發生用戶用瀏覽器修改金額的攻擊嘗試
2. **重試/重複入帳防護**：先檢查 `tx.status !== "paid"`，付款狀態切換交給 `handlePaymentSuccess` 內的事務
3. **stale pending 訂單**：用戶按返回再重新付款會留下 pending tx，`/api/payment/initiate` 開頭會把同 orderId 的舊 pending 標為 abandoned
4. **時區**：`MerchantTradeDate` **必須台灣時間**，否則綠界會拒收（`Code 10200052`）
5. **CheckMacValue 不對**：99% 是 URL encode 規則沒照表，特別是空白要 `+` 不是 `%20`
6. **分期最低金額**：低於 5000 元綠界回 `10100229`，後端在發起前先擋
7. **`ChoosePayment=ALL` + `CreditInstallment` 不能同時設**：分期一定要 `ChoosePayment=Credit`
8. **`SimulatePaid=1` 切勿上線**：開了正式環境，所有訂單會直接變成已付款不收錢
9. **獎金抓 `finalAmount` 不是 `originalAmount`**：曾經因抓錯欄位高估獎金，已於 2026-05 修補
10. **發票與金流互相獨立**：發票 API 用 `ECPAY_INVOICE_MERCHANT_ID`（可與金流不同），如未設定則 fallback 到金流的 MerchantID

---

## 10. 切換到正式環境檢查清單

- [ ] `ECPAY_MERCHANT_ID` / `ECPAY_HASH_KEY` / `ECPAY_HASH_IV` 已設為正式特店
- [ ] `SITE_URL` 設為正式網域（HTTPS）
- [ ] 綠界後台「特店資料」內 ReturnURL / OrderResultURL 域名白名單已加入
- [ ] 信用卡分期已向綠界申請開通（預設只開信用卡一次付清）
- [ ] 自動請款開關確認（影響退款用 `R` 還是 `N`）
- [ ] 用 5 元小額測試端對端：發起 → notify → return → 後台看到 `paid` → 退款
- [ ] LINE / Email 通知模板確認金額顯示為 `finalAmount`

---

## 11. 參考連結

- [綠界 AIO API 文件](https://www.ecpay.com.tw/Service/API_Dwnload)
- [信用卡分期 CreditInstallment 參數](https://developers.ecpay.com.tw/?p=2856)
- [CheckMacValue 計算說明](https://developers.ecpay.com.tw/?p=2902)
- [QueryTradeInfo 訂單查詢](https://developers.ecpay.com.tw/?p=2902)
- [信用卡退款 DoAction](https://developers.ecpay.com.tw/?p=5732)
- [測試特店與測試卡號](https://developers.ecpay.com.tw/?p=2856)
