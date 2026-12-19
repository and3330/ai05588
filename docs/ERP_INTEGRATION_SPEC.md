# Nocoding AI 大學 ─ ERP 對接規格書

> 給 ERP 端開發人員（另一個 Replit 專案）的完整對接文件。
> 你的 ERP 只要照這份文件去呼叫 API、依照科目對照表把資料寫入會計帳冊與銷售訂單即可。

---

## 1. 連線資訊

| 項目 | 值 |
|---|---|
| Production Base URL | `https://noncodingai.com/api/erp` |
| Authentication | HTTP Header：`Authorization: Bearer <ERP_API_KEY>` |
| ERP_API_KEY | 由來源系統管理員提供（請存到 ERP 端的 secret，不要寫死） |
| 回傳格式 | 全部為 JSON (`Content-Type: application/json`) |
| 編碼 | UTF-8 |
| 幣別 | 一律以 **TWD（新台幣）** 結算（`currency` 欄位若顯示 `usd/twd` 一律當 TWD 處理；歷史資料相容） |

> 認證失敗回 `401`；ERP_API_KEY 未設定回 `503`。請在 ERP 端做好 retry/告警。

---

## 2. 同步策略（建議）

ERP 端排程**每小時或每天一次**執行下列拉取：

1. `GET /orders?from={上次拉取時間}&status=completed` → 寫入「課程銷售」科目 + 建立銷售訂單
2. `GET /credit-orders?from={...}&status=paid`        → 寫入「積分充值」科目 + 銷售訂單
3. `GET /consultations?from={...}&status=paid`        → 寫入「顧問諮詢」科目 + 銷售訂單
   （也接受 `confirmed` / `completed` 狀態當作已成立）
4. `GET /expenses?from={...}`                         → 依 `category` 對照支出科目，寫入「費用」分錄
5. （可選）`GET /summary?from=&to=`                    → 對帳用，與 ERP 端帳列總額交叉驗證

**冪等鍵（避免重複入帳）：**

| 來源 | 唯一鍵 |
|---|---|
| `/orders` | `course-{id}` 或 `stripePaymentIntentId` / `airwallexPaymentIntentId` |
| `/credit-orders` | `topup-{orderNumber}` |
| `/consultations` | `consult-{id}` |
| `/expenses` | `expense-{id}` |

ERP 端**寫入前必須先檢查冪等鍵**，已存在則 `skip` 或 `update`，不要重複建單。

---

## 3. API 端點

所有端點皆支援以下通用 query 參數：

| 參數 | 說明 |
|---|---|
| `from` | ISO 日期，例 `2026-04-01` 或 `2026-04-01T00:00:00Z` |
| `to`   | ISO 日期 |
| `limit` | 每頁筆數，預設 100，最大 500 |
| `offset` | 分頁起點 |

### 3.1 `GET /erp/health`
連線 / 金鑰測試。回 `{ ok: true, ... }` 即代表通道正常。

### 3.2 `GET /erp/orders` ─ 課程銷售訂單（最主要收入）
額外參數：`status`（pending / completed / failed / refunded）、`gateway`（stripe / airwallex / pay4u）

回傳欄位：
```json
{
  "data": [{
    "id": 123,
    "orderType": "course",
    "productName": "AI創業家｜用AI打造你的第一個賺錢系統",
    "amount": 6888,                  // 售價（含稅，TWD）
    "currency": "TWD",
    "status": "completed",
    "paymentGateway": "stripe",      // stripe / airwallex / pay4u
    "paymentChannel": "stripe",
    "channelFeeAmount": 200,         // 金流手續費（TWD）
    "taxAmount": 328,                // 5% 營業稅
    "netAmount": 6360,               // 淨收（amount - fee - tax）
    "invoiceNo": "AB12345678",       // 電子發票號碼
    "invoicedAt": "2026-04-15T10:00:00Z",
    "stripePaymentIntentId": "pi_...",
    "airwallexPaymentIntentId": null,
    "customerEmail": "user@example.com",
    "customerName": "王小明",
    "customerPhone": "+886912345678",
    "createdAt": "2026-04-15T09:50:00Z",
    "updatedAt": "2026-04-15T10:00:00Z"
  }],
  "pagination": { "limit": 100, "offset": 0, "total": 250 }
}
```

### 3.3 `GET /erp/credit-orders` ─ 學員積分充值訂單
額外參數：`status`（pending / paid / failed / refunded）、`gateway`

回傳欄位：`orderNumber`、`amount`（TWD）、`status`、`paymentGateway`、`customerEmail` ...

這張表不只有積分充值：梯次報名與課程組合包也在這裡，用 `orderCategory`（`course` / `credit_topup` / `service`）區分。
課程訂單若已開電子發票，會帶 `invoiceNo`（發票號碼）與 `invoiceDate`（發票日期）；還沒開或已作廢則為 `null`。

### 3.4 `GET /erp/consultations` ─ 顧問諮詢預約
額外參數：`status`（pending / paid / confirmed / completed / cancelled）、`gateway`

回傳欄位：`planType`（single_hour / package_3h / package_5h / package_10h / monthly_retainer / free_30min）、`amount`、`status` ...

### 3.5 `GET /erp/expenses` ─ 支出（廣告費等）
額外參數：`category`（ad_spend / tool_cost / service_fee / salary / other）

回傳欄位：
```json
{
  "data": [{
    "id": 45,
    "category": "ad_spend",
    "description": "Meta 廣告 - 4月份",
    "amount": 50000,
    "currency": "TWD",
    "date": "2026-04-10T00:00:00Z",
    "note": "FB + IG 投放",
    "createdAt": "...",
    "updatedAt": "..."
  }]
}
```

### 3.6 `GET /erp/summary` ─ 整體匯總（對帳用）
回傳指定區間內的 gross / channelFees / tax / net、各 orderType 統計、各金流佔比。

---

## 4. 會計科目對照表（核心）

> ERP 端依照以下對照表，把 API 抓回來的資料寫入對應的會計科目。
> 建議在 ERP 內建立一張 `account_mapping` 表，方便日後調整科目代碼。

### 4.1 收入類（Revenue）

| 來源 API | 觸發條件 | 會計科目（建議） | 科目代碼（範例） | 借方 | 貸方 |
|---|---|---|---|---|---|
| `/orders` | `status = completed` | **課程收入** | 4101 | 銀行存款（現金） | 課程收入 |
| `/orders` | 同上，`taxAmount > 0` | **銷項稅額** | 2141 | — | 銷項稅額 |
| `/credit-orders` | `status = paid` | **積分服務收入**（或併入「其他營業收入」） | 4102 | 銀行存款 | 積分服務收入 |
| `/consultations` | `status ∈ (paid, confirmed, completed)` | **顧問諮詢收入** | 4103 | 銀行存款 | 顧問諮詢收入 |

### 4.2 費用類（Expenses）

| 來源 API | `category` | 會計科目（建議） | 科目代碼（範例） | 借方 | 貸方 |
|---|---|---|---|---|---|
| `/expenses` | `ad_spend` | **廣告費** | 6201 | 廣告費 | 銀行存款 |
| `/expenses` | `tool_cost` | **軟體訂閱費 / 雜項購置** | 6213 | 軟體訂閱費 | 銀行存款 |
| `/expenses` | `service_fee` | **業務服務費** | 6214 | 業務服務費 | 銀行存款 |
| `/expenses` | `salary` | **薪資支出** | 6101 | 薪資支出 | 銀行存款 |
| `/expenses` | `other` | **其他營業費用** | 6299 | 其他營業費用 | 銀行存款 |
| `/orders` | `channelFeeAmount > 0`（自動推算） | **金流手續費** | 6215 | 金流手續費 | 銀行存款 |

> **注意：** `/orders` 的 `channelFeeAmount` 是金流商扣的手續費，雖然 API 沒出現在 `/expenses`，
> ERP 端**仍須一併認列為費用**（從同一筆訂單拆分），這樣損益表才會正確。

### 4.3 稅務類

| 欄位 | 會計科目 | 科目代碼 | 備註 |
|---|---|---|---|
| `/orders.taxAmount` | **銷項稅額（5%）** | 2141 | 已內含於 `amount`，需拆分入帳 |
| `/orders.invoiceNo` | 電子發票號碼 | — | 寫入 ERP 銷售訂單的「發票號碼」欄 |

> 上方科目代碼為**範例**，ERP 端請套用自己會計師核准的會計科目表。

---

## 5. 銷售訂單（Sales Order）建立規則

每一筆從 `/orders`、`/credit-orders`、`/consultations` 抓回的「已完成」訂單，
ERP 端應建立一張**銷售訂單**，欄位對照：

| ERP 銷售訂單欄位 | 來源欄位 |
|---|---|
| 訂單編號 | `course-{id}` / `topup-{orderNumber}` / `consult-{id}` |
| 訂單日期 | `createdAt` |
| 客戶名稱 | `customerName` |
| 客戶 Email | `customerEmail` |
| 客戶電話 | `customerPhone` |
| 商品名稱 | `productName` 或對應方案中文名 |
| 商品科目 | 依「4.1 收入類」對照 |
| 銷售金額（含稅） | `amount` |
| 稅額 | `taxAmount`（無則 0） |
| 未稅金額 | `amount - taxAmount` |
| 金流 / 付款方式 | `paymentGateway` |
| 金流手續費 | `channelFeeAmount`（同步建立費用分錄） |
| 淨收（落袋） | `netAmount` |
| 發票號碼 | `invoiceNo` |
| 發票開立日 | `invoicedAt` |
| 外部系統參考號 | `stripePaymentIntentId` 或 `airwallexPaymentIntentId` |
| 訂單狀態 | `status` 對應到 ERP 的「已成立 / 已收款 / 已退款」 |

### 諮詢方案中文對照（`planType`）

| API 值 | 中文名稱 |
|---|---|
| `free_30min` | 免費 30 分鐘諮詢 |
| `single_hour` | 單次諮詢 1 小時 |
| `package_3h` | 小時包 A（3 小時） |
| `package_5h` | 小時包 B（5 小時） |
| `package_10h` | 小時包 C（10 小時） |
| `monthly_retainer` | 月費陪跑顧問 |

---

## 6. 實作參考（ERP 端範例 Pseudocode）

```ts
// 每小時排程
const since = lastSyncTimestamp;

// 1. 拉訂單
const { data: orders } = await fetch(
  `https://noncodingai.com/api/erp/orders?from=${since}&status=completed&limit=500`,
  { headers: { Authorization: `Bearer ${ERP_API_KEY}` } },
).then(r => r.json());

for (const o of orders) {
  const externalId = `course-${o.id}`;
  if (await salesOrderExists(externalId)) continue;   // 冪等

  // 建立銷售訂單
  await createSalesOrder({
    externalId,
    date: o.createdAt,
    customer: { name: o.customerName, email: o.customerEmail, phone: o.customerPhone },
    productName: o.productName,
    accountCode: "4101",            // 課程收入
    grossAmount: o.amount,
    taxAmount: o.taxAmount,
    netAmount: o.amount - o.taxAmount,
    invoiceNo: o.invoiceNo,
    paymentGateway: o.paymentGateway,
  });

  // 認列金流手續費
  if (o.channelFeeAmount > 0) {
    await createExpenseEntry({
      externalId: `${externalId}-fee`,
      date: o.createdAt,
      accountCode: "6215",          // 金流手續費
      amount: o.channelFeeAmount,
      note: `${o.paymentGateway} 手續費 / 訂單 ${externalId}`,
    });
  }
}

// 2. 拉支出
const { data: expenses } = await fetch(
  `https://noncodingai.com/api/erp/expenses?from=${since}&limit=500`,
  { headers: { Authorization: `Bearer ${ERP_API_KEY}` } },
).then(r => r.json());

const EXPENSE_ACCOUNT_MAP = {
  ad_spend:    "6201",   // 廣告費
  tool_cost:   "6213",   // 軟體訂閱費
  service_fee: "6214",   // 業務服務費
  salary:      "6101",   // 薪資
  other:       "6299",   // 其他營業費用
};

for (const e of expenses) {
  const externalId = `expense-${e.id}`;
  if (await expenseExists(externalId)) continue;

  await createExpenseEntry({
    externalId,
    date: e.date,
    accountCode: EXPENSE_ACCOUNT_MAP[e.category],
    amount: e.amount,
    description: e.description,
    note: e.note,
  });
}

// 3. 對帳
const summary = await fetch(
  `https://noncodingai.com/api/erp/summary?from=${monthStart}&to=${monthEnd}`,
  { headers: { Authorization: `Bearer ${ERP_API_KEY}` } },
).then(r => r.json());
// 比對 summary.totals.gross 與 ERP 帳列總額
```

---

## 7. 錯誤碼

| HTTP | 意義 | 處理 |
|---|---|---|
| 200 | 成功 | — |
| 401 | Bearer Token 無效 | 檢查 `ERP_API_KEY` |
| 503 | 來源系統未設定 ERP_API_KEY | 通知系統管理員 |
| 500 | 來源系統內部錯誤 | Retry，3 次後告警 |

---

## 8. 變更紀錄

| 版本 | 日期 | 變更 |
|---|---|---|
| 1.0.0 | 2026-04-20 | 首版發行：5 個讀取端點 + 會計科目對照 |
