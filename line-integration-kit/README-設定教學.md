# LINE 整合教學包 — AI 客服 + 推播通知

將 LINE 官方帳號串接你的系統，實現：
- **AI 客服聊天機器人**：自動回覆學員和潛在客戶的問題
- **推播通知**：課程購買、諮詢預約等事件自動通知管理員和會員

---

## 檔案說明

| 檔案 | 用途 |
|------|------|
| `line-ai-chatbot.ts` | AI 客服聊天機器人（含簽名驗證、OpenAI 對話、群組支援） |
| `line-notification.ts` | LINE 推播通知模組（含 Flex Message 卡片格式） |
| `line-webhook-handler.ts` | LINE Webhook 路由處理器 |
| `express-setup-example.ts` | Express 掛載範例 |
| `env-template.txt` | 環境變數範本 |
| `README-設定教學.md` | 本教學文件 |

---

## 架構總覽

```
LINE 用戶 → LINE 平台 → 你的伺服器 /api/line/webhook
                                ↓
                          簽名驗證 (HMAC-SHA256)
                                ↓
                          判斷：1對1 / 群組
                                ↓
                          OpenAI 生成回覆
                                ↓
                          LINE Reply API → 用戶收到回覆

系統事件 → line-notification.ts → LINE Push API → 管理員/會員收到通知
```

---

## 前置準備

### 必要條件
- 一個 LINE 官方帳號（LINE Official Account）
- 一個 OpenAI 帳號（用於 AI 客服）
- 你的網站需要有 HTTPS 網域（LINE Webhook 必須是 HTTPS）

### 安裝套件

```bash
npm install openai
# 或
pnpm add openai
```

---

## 步驟一：建立 LINE 官方帳號

1. 前往 [LINE Official Account Manager](https://manager.line.biz/) 建立官方帳號
2. 完成基本資料設定（名稱、頭像、簡介等）

---

## 步驟二：建立 LINE Messaging API Channel

1. 前往 [LINE Developers Console](https://developers.line.biz/console/)
2. 建立一個新的 Provider（或使用已有的）
3. 在 Provider 中建立一個 **Messaging API** Channel
4. 填寫 Channel 名稱和描述

---

## 步驟三：取得金鑰

### Channel Secret
1. 在 LINE Developers Console，進入你的 Channel
2. 切到「Basic settings」分頁
3. 找到 **Channel secret** → 複製

### Channel Access Token
1. 切到「Messaging API」分頁
2. 在最底部找到 **Channel access token**
3. 點擊「Issue」產生長效權杖 → 複製

### 管理員 LINE User ID
取得管理員 LINE User ID 的方法：

**方法 A：透過 Bot 取得**
1. 用管理員的 LINE 帳號加入你的 LINE 官方帳號好友
2. 傳送一則訊息
3. 在伺服器的 Webhook 日誌中，找到 `event.source.userId` 的值

**方法 B：透過 LINE Login**
如果你的系統有 LINE Login 功能，登入後可從回傳的 profile 取得 userId

---

## 步驟四：設定環境變數

在你的專案中設定以下環境變數（參考 `env-template.txt`）：

| 變數名稱 | 說明 |
|----------|------|
| `LINE_CHANNEL_ACCESS_TOKEN` | Messaging API 的 Channel Access Token |
| `LINE_CHANNEL_SECRET` | Messaging API 的 Channel Secret |
| `LINE_ADMIN_USER_ID` | 管理員的 LINE User ID |
| `OPENAI_API_KEY` | OpenAI API 金鑰 |

**Replit 使用者**：到左側「Secrets」頁籤新增這些環境變數。

---

## 步驟五：整合程式碼

### 1. 將檔案加入專案

將以下檔案複製到你的 API 伺服器的 `src/lib/` 目錄下：
- `line-ai-chatbot.ts`
- `line-notification.ts`

將以下檔案複製到你的 API 伺服器的 `src/` 目錄下：
- `line-webhook-handler.ts`

### 2. 修改系統提示詞

打開 `line-ai-chatbot.ts`，找到 `SYSTEM_PROMPT` 常數，將所有 `YOUR_xxx` 佔位符替換為你自己的資訊：

| 佔位符 | 替換為 |
|--------|--------|
| `YOUR_BRAND_NAME` | 你的品牌名稱 |
| `YOUR_BOT_NAME` | 你的 AI 客服名字 |
| `YOUR_TEACHER_NAME` | 老師的名稱 |
| `YOUR_COURSE_NAME` | 課程名稱 |
| `YOUR_COURSE_DESCRIPTION` | 課程描述 |
| `YOUR_ORIGINAL_PRICE` | 原價 |
| `YOUR_DISCOUNT_PRICE` | 優惠價 |
| `YOUR_WEBSITE_URL` | 官網網址 |

也請填入你的課程大綱和常見問題。

### 3. 修改通知模組

打開 `line-notification.ts`，替換以下佔位符：

| 佔位符 | 替換為 |
|--------|--------|
| `#YOUR_BRAND_COLOR` | 品牌色（如 `#6C5CE7`） |
| `YOUR_PLAN_NAME_A/B/C` | 你的方案名稱 |
| `YOUR_COURSE_NAME` | 課程名稱 |
| `YOUR_PURCHASE_SUCCESS_MESSAGE` | 購買成功後的訊息 |
| `YOUR_CONSULTATION_SUCCESS_MESSAGE` | 諮詢預約成功的訊息 |

### 4. 修改群組觸發關鍵字

打開 `line-ai-chatbot.ts`，找到 `triggerKeywords`，把 `YOUR_BOT_NICKNAME` 改成你的機器人暱稱。

### 5. 掛載 Webhook 路由

參考 `express-setup-example.ts`，在你的 Express app 中掛載：

```typescript
// ⚠ 必須在 express.json() 之前掛載！
app.post(
  "/api/line/webhook",
  express.raw({ type: "application/json" }),
  handleLineWebhook,
);

app.use(express.json());
```

---

## 步驟六：設定 LINE Webhook URL

1. 回到 [LINE Developers Console](https://developers.line.biz/console/)
2. 進入你的 Messaging API Channel
3. 切到「Messaging API」分頁
4. 設定 **Webhook URL**：
   ```
   https://你的網域/api/line/webhook
   ```
5. 開啟 **Use webhook** 開關
6. 點擊「Verify」按鈕測試連線

---

## 步驟七：關閉自動回應

1. 前往 [LINE Official Account Manager](https://manager.line.biz/)
2. 選擇你的官方帳號
3. 進入「設定」→「回應設定」
4. 關閉「自動回應訊息」（Auto-reply messages）
5. 關閉「加入好友的歡迎訊息」（Greeting messages）— 或依需求保留

這樣所有訊息才會轉給你的 Webhook 處理，而不是被 LINE 的內建自動回覆攔截。

---

## 功能說明

### AI 客服行為

| 場景 | 行為 |
|------|------|
| 1 對 1 對話 | 所有文字訊息都會回覆 |
| 群組對話 | 只在被 @mention 或包含觸發關鍵字時回覆 |
| 訊息過長（>1000 字） | 請用戶簡短描述 |
| 非文字訊息（貼圖、圖片等） | 不回覆 |
| 對話記憶 | 記住最近 10 則對話，30 分鐘自動過期 |

### Flex Message 通知

推播通知使用 LINE Flex Message 格式，會顯示為精美的卡片訊息，包含：
- 標題（含 emoji）
- 欄位列表（label + value）
- 品牌色

---

## 常見問題

### Q：Webhook 驗證失敗（403）？
- 確認 `LINE_CHANNEL_SECRET` 設定正確
- 確認 Webhook URL 使用 HTTPS
- 確認 Webhook 路由在 `express.json()` 之前掛載

### Q：機器人沒有回覆？
- 確認「自動回應訊息」已關閉（LINE Official Account Manager）
- 確認 `LINE_CHANNEL_ACCESS_TOKEN` 設定正確
- 查看伺服器日誌是否有錯誤訊息

### Q：群組中機器人不回覆？
- 確認機器人已被邀請進群組
- 確認有使用 @mention 或觸發關鍵字
- 在 LINE Developers Console 開啟群組聊天權限

### Q：AI 回覆品質不好？
- 調整 `SYSTEM_PROMPT` 中的知識庫內容，提供更詳細的課程資訊
- 增加常見問題的 Q&A 範例
- 可嘗試把模型從 `gpt-4o-mini` 改為 `gpt-4o`（更精準但費用較高）

### Q：如何取得用戶的 LINE User ID？
- 用戶傳訊息給你的官方帳號時，Webhook 事件中的 `event.source.userId` 就是
- 可以將此 ID 存入資料庫，之後用 Push API 主動推播

### Q：Push API 有費用嗎？
- LINE 官方帳號的免費方案每月有免費訊息額度
- 超過額度需升級付費方案
- 詳見 [LINE 官方帳號費用方案](https://www.linebiz.com/tw/service/line-official-account/plan/)

---

## 技術規格

- **LINE API**：Messaging API v2（Push + Reply）
- **AI 模型**：OpenAI GPT-4o-mini（可更換）
- **簽名驗證**：HMAC-SHA256 + timing-safe comparison
- **對話記憶**：In-memory Map（10 則 / 30 分鐘 TTL）
- **Flex Message**：Bubble 容器 + Horizontal Box 佈局
- **安全性**：系統提示詞含防護規則，避免 prompt injection
