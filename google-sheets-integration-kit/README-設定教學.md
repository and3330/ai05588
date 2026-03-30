# Google Sheets CRM 同步整合 — 設定教學

將你的系統會員資料與訂單資料自動同步到 Google Sheets，方便管理與追蹤。

---

## 檔案說明

| 檔案 | 用途 |
|------|------|
| `google-sheets.ts` | Google Sheets 同步核心程式碼（放入你的 API 伺服器） |
| `google-service-account.template.json` | Service Account 金鑰範本（照著格式填入你的金鑰） |
| `env-template.txt` | 環境變數範本 |
| `README-設定教學.md` | 本教學文件 |

---

## 前置準備

### 必要條件
- 一個 Google 帳號
- 一個 Google Cloud 專案（免費）
- 一個 Google Sheets 試算表

### 安裝套件

在你的 API 專案中安裝 Google APIs 套件：

```bash
npm install googleapis
# 或
pnpm add googleapis
```

---

## 步驟一：建立 Google Cloud 專案

1. 前往 [Google Cloud Console](https://console.cloud.google.com/)
2. 點擊頂部的專案選擇器 → 「新增專案」
3. 輸入專案名稱（例如：`my-crm-sync`）→ 「建立」

---

## 步驟二：啟用 Google Sheets API

1. 在 Google Cloud Console 左側選單，選擇「API 和服務」→「程式庫」
2. 搜尋 `Google Sheets API`
3. 點擊進入 → 「啟用」

---

## 步驟三：建立 Service Account（服務帳號）

1. 左側選單 →「API 和服務」→「憑證」
2. 點擊「建立憑證」→「服務帳號」
3. 填寫服務帳號名稱（例如：`sheets-sync`）→ 「建立並繼續」
4. 角色可以跳過 →「完成」

---

## 步驟四：下載金鑰 JSON

1. 在「憑證」頁面，找到剛建立的服務帳號
2. 點擊服務帳號名稱進入詳情頁
3. 切換到「金鑰」分頁
4. 「新增金鑰」→「建立新金鑰」→ 選擇「JSON」→「建立」
5. 瀏覽器會自動下載一個 JSON 檔案，這就是你的金鑰

**注意：這個金鑰檔案非常重要，請妥善保管，不要上傳到公開的地方！**

---

## 步驟五：建立 Google Sheets 並分享給 Service Account

1. 前往 [Google Sheets](https://sheets.google.com/) 建立一個新的試算表
2. 記下網址中的試算表 ID：
   ```
   https://docs.google.com/spreadsheets/d/【這段就是ID】/edit
   ```
3. 點擊右上角「共用」按鈕
4. 在「新增使用者和群組」欄位中，貼上你的 Service Account Email
   - Email 格式：`你的服務帳號名稱@你的專案ID.iam.gserviceaccount.com`
   - 這個 Email 可以在下載的 JSON 金鑰中的 `client_email` 欄位找到
5. 權限選擇「編輯者」→「傳送」

---

## 步驟六：設定環境變數

### 方法 A：環境變數（推薦）

在你的專案中設定以下兩個環境變數：

| 變數名稱 | 值 |
|----------|-----|
| `GOOGLE_SERVICE_ACCOUNT_KEY` | 你下載的 JSON 金鑰檔案的**完整內容** |
| `GOOGLE_SPREADSHEET_ID` | 試算表網址中的 ID |

**Replit 使用者**：到左側「Secrets」頁籤新增這兩個環境變數。

### 方法 B：金鑰檔案

將下載的 JSON 金鑰檔案重新命名為 `google-service-account.json`，放到專案的 `.credentials/` 資料夾中：

```
你的專案/
├── .credentials/
│   └── google-service-account.json   ← 放這裡
├── src/
│   └── lib/
│       └── google-sheets.ts          ← 程式碼放這裡
└── ...
```

**重要**：請確保 `.credentials/` 資料夾已加入 `.gitignore`，避免金鑰被上傳到 Git：

```gitignore
.credentials/
```

---

## 步驟七：整合程式碼

1. 將 `google-sheets.ts` 複製到你的 API 伺服器的 `src/lib/` 目錄下
2. 修改 `google-sheets.ts` 中的以下內容：
   - `YOUR_MEMBER_SHEET_NAME` → 改成你想要的會員分頁名稱（例如：`會員總覽表`）
   - `YOUR_ORDER_SHEET_NAME` → 改成你想要的訂單分頁名稱（例如：`訂單明細表`）
   - `memberHeaders` → 根據你的資料結構調整欄位標題
   - `orderHeaders` → 根據你的資料結構調整欄位標題
3. 在你的 API 路由中呼叫 `syncToGoogleSheets()` 函式

### 路由範例

```typescript
import { syncToGoogleSheets } from "../lib/google-sheets";

router.post("/admin/sync-google-sheets", requireAdmin, async (req, res) => {
  try {
    // 從資料庫撈取你的會員資料
    const users = await db.select().from(usersTable);

    // 轉換成二維陣列
    const membersData = users.map((u) => [
      String(u.id),
      u.name,
      u.email,
      // ... 其他欄位
    ]);

    // 從資料庫撈取訂單資料
    const orders = await db.select().from(ordersTable);
    const ordersData = orders.map((o) => [
      o.orderNumber,
      o.productName,
      String(o.amount),
      // ... 其他欄位
    ]);

    const result = await syncToGoogleSheets(membersData, ordersData);

    res.json({
      message: `同步完成！已匯出 ${result.membersCount} 筆會員、${result.ordersCount} 筆訂單`,
    });
  } catch (err) {
    console.error("Google Sheets sync error:", err);
    res.status(500).json({ message: "同步失敗" });
  }
});
```

---

## 常見問題

### Q：同步失敗，顯示「權限不足」？
確認你的 Service Account Email 已經被加入 Google Sheets 的共用名單，並且權限為「編輯者」。

### Q：找不到金鑰檔案？
確認 JSON 金鑰已正確設定為環境變數 `GOOGLE_SERVICE_ACCOUNT_KEY`，或放在 `.credentials/google-service-account.json`。

### Q：JSON 金鑰格式錯誤？
環境變數中的值必須是完整的 JSON 字串（包含大括號 `{}`），不能只放部分內容。

### Q：試算表 ID 怎麼找？
打開你的 Google Sheets，網址格式為：
```
https://docs.google.com/spreadsheets/d/【ID在這裡】/edit
```
兩個 `/d/` 和 `/edit` 之間的那段文字就是 ID。

---

## 技術規格

- **套件依賴**：`googleapis`（Google 官方 Node.js SDK）
- **認證方式**：Google Service Account（服務帳號）
- **API**：Google Sheets API v4
- **寫入方式**：先清空再全量覆蓋（適合資料量 < 10,000 筆的場景）
- **安全性**：使用 `RAW` 模式寫入，防止公式注入攻擊
