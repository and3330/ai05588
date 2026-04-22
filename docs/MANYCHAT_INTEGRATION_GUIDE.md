# Nocoding AI 大學 ── ManyChat 串接完整設定文件

> 把這份文件交給負責 ManyChat 設定的人，照做就能讓 ManyChat
> 直接從 noncodingai.com 平台**查資料 + AI 智能回覆學員問題**。

---

## 0. 你會做完什麼？

完成後 ManyChat（FB Messenger / IG / WhatsApp / LINE 任一通道）可以：

| 學員問什麼 | ManyChat 自動回什麼 |
|---|---|
| 「我的進度？」 | 「您已完成 8/17 堂（47%）。下一堂：第 9 堂《XXX》」 |
| 「我有多少積分？」 | 「您目前帳號狀態：已啟用，剩餘積分 350 點。」 |
| 「我訂單呢？」 | 「您的最近訂單：課程 NT$6,888 已完成（發票 AB12345678）」 |
| 「課程多少錢？」（AI） | 「這門課程目前售價 NT$6,888，是說明會限定優惠… 🚀」 |
| 「Airwallex 付款失敗怎辦？」（AI） | AI 用課程資料回答，無法回答時會請對方等專人 |

---

## 1. 連線資訊

| 項目 | 值 |
|---|---|
| Base URL | `https://noncodingai.com/api/manychat` |
| 認證 Header | `Authorization: Bearer <MANYCHAT_API_KEY>` |
| MANYCHAT_API_KEY | 由系統管理員提供（請存到 ManyChat 的 Header 設定，**不要分享出去**） |
| 回傳格式 | JSON (UTF-8) |
| 一律有的欄位 | `reply`（可直接顯示給學員的中文回覆） |

> 所有端點都會回一個現成的 `reply` 字串，ManyChat 端**直接拿來顯示給學員即可**，不用再組句子。

---

## 2. API 端點總覽

| 端點 | 方法 | 用途 | ManyChat 變數來源 |
|---|---|---|---|
| `/manychat/health` | GET | 連線測試 | — |
| `/manychat/student/lookup` | GET | 查學員基本資料 + 積分 | `email` |
| `/manychat/student/progress` | GET | 查課程進度 | `email` |
| `/manychat/student/orders` | GET | 查最近訂單 | `email` |
| `/manychat/lessons` | GET | 列出全部課程 | （無需參數）|
| `/manychat/ask` | POST | **AI 智能客服**（重點） | `email` + `question` |

---

## 3. ManyChat 端：通用設定步驟

### 3.1 設定全域 Header（一次就好）

ManyChat → **Settings** → **External Request Authentication** 新增：

```
Type:     Bearer Token
Token:    <MANYCHAT_API_KEY>   ← 貼上系統管理員給的金鑰
```

之後所有 External Request 動作都會自動帶上這個 Token，不用每個都設。

### 3.2 取得學員 Email 的方法（建議）

ManyChat 預設就有 `{{user_email}}` 系統欄位（FB/IG/WhatsApp 不一定有，要先用 Flow 引導學員輸入並存成 Custom User Field）：

1. 新增 Custom User Field：`student_email`（Type: Email）
2. 在第一次互動的歡迎流程加一步：
   ```
   問：「請輸入您在 noncodingai.com 註冊的 Email」
   存到：student_email
   ```
3. 之後所有 API 呼叫都帶 `email = {{student_email}}`

---

## 4. 三個查資料動作（A / B / C）

### A. 「我的進度」按鈕 → 呼叫 `/student/progress`

ManyChat Flow → **Action** → **External Request**

```
Method:    GET
URL:       https://noncodingai.com/api/manychat/student/progress?email={{student_email}}
Headers:   (使用全域 Bearer 即可)
```

**Response Mapping**（把 API 回傳塞到 ManyChat 變數）：

| ManyChat 變數 | JSON Path | Type |
|---|---|---|
| `progress_reply` | `$.reply` | Text |
| `progress_done` | `$.done` | Number |
| `progress_total` | `$.total` | Number |
| `progress_percent` | `$.percent` | Number |
| `next_lesson_title` | `$.nextLessonTitle` | Text |

**下一步動作 (Send Message)：**
```
{{progress_reply}}
```

### B. 「我的積分 / 帳號狀態」 → 呼叫 `/student/lookup`

```
GET https://noncodingai.com/api/manychat/student/lookup?email={{student_email}}
```

| ManyChat 變數 | JSON Path |
|---|---|
| `student_name` | `$.name` |
| `student_credits` | `$.credits` |
| `student_active` | `$.isActive` |
| `lookup_reply` | `$.reply` |

回傳訊息直接用 `{{lookup_reply}}`。

### C. 「我的訂單」 → 呼叫 `/student/orders`

```
GET https://noncodingai.com/api/manychat/student/orders?email={{student_email}}
```

| ManyChat 變數 | JSON Path |
|---|---|
| `orders_reply` | `$.reply` |

回覆直接用 `{{orders_reply}}`。

---

## 5. AI 智能客服 → 呼叫 `/ask`（**核心功能**）

### 5.1 設定 ManyChat「未匹配關鍵字」流程

ManyChat → **Default Reply** 或 **AI Step** → 改成觸發以下流程：

**Action 1：External Request**
```
Method:    POST
URL:       https://noncodingai.com/api/manychat/ask
Headers:   Content-Type: application/json
Body type: JSON
Body:
{
  "email":    "{{student_email}}",
  "question": "{{last_input_text}}"
}
```

> `{{last_input_text}}` 是學員剛剛輸入的那句話。
> 如果 ManyChat 那邊變數名稱不同（例如 `{{message}}`），換成對應名稱。

**Response Mapping：**

| ManyChat 變數 | JSON Path |
|---|---|
| `ai_reply` | `$.reply` |
| `ai_matched_user` | `$.matched_user` |

**Action 2：Send Message**
```
{{ai_reply}}
```

### 5.2 AI 客服可以回答什麼？

| 類型 | 範例 |
|---|---|
| 課程資訊 | 「課程多少錢？」「老師是誰？」「有幾堂？」 |
| 金流問題 | 「信用卡刷不過怎辦？」「可以分期嗎？」「海外卡可以刷嗎？」 |
| 退費 | 「我要退費」「七天鑑賞期？」 |
| 學員專屬 | 「我帳號被停用了？」「忘記密碼？」 |
| 技術 | 「影片打不開」「下載不了講義」 |

AI 已經內建以下知識：
- 課程：17 堂 / NT$6,888 / ANDY 老師 / 平台 noncodingai.com
- 金流：Stripe、Airwallex（含海外）、PAY4U 無卡分期
- 發票：ECPay 自動電子發票
- 退費：7 天鑑賞期內可退
- 不會回答的問題會請學員留 Email，不會亂編造

如果你想加新的 FAQ 內容（例如新方案、新優惠），請通知系統管理員更新 system prompt。

### 5.3 AI 個人化回覆

如果 ManyChat 有抓到學員 Email 並傳給 `/ask`，AI 會在回覆時**參考該學員的進度、積分、訂單狀態**自動個人化。例如：

- 學員問「我課程到哪了？」 → AI 直接回「您目前完成 8/17 堂…」
- 學員問「我帳號 OK 嗎？」 → AI 知道帳號是否啟用、有沒有付款

---

## 6. 完整 Flow 範例（建議架構）

```
┌─ Welcome（首次互動）
│  └─ 收 Email → 存 student_email
│
├─ Main Menu（按鈕選單）
│   ├─ [我的進度]   → 呼叫 /student/progress → 回 {{progress_reply}}
│   ├─ [我的積分]   → 呼叫 /student/lookup   → 回 {{lookup_reply}}
│   ├─ [我的訂單]   → 呼叫 /student/orders   → 回 {{orders_reply}}
│   ├─ [課程列表]   → 呼叫 /lessons          → 回 {{lessons_reply}}
│   └─ [其他問題]   → 進入 AI 對話
│
└─ Default Reply（學員自由輸入時）
   └─ 呼叫 /ask（POST: email + question）
      └─ 回 {{ai_reply}}
      └─（可選）按鈕：[還是聯絡專人] → 通知人工客服
```

---

## 7. 測試清單（上線前必做）

ManyChat 開「Test in Preview」，依序測：

- [ ] 連線測試：手動打 `GET /manychat/health` 應回 `ok: true`
- [ ] 以已註冊 Email 觸發「我的進度」 → 應顯示完成度
- [ ] 以未註冊 Email 觸發 → 應顯示「查無此學員」
- [ ] 不傳 Email 直接問 AI「課程多少錢？」 → 應回 NT$6,888
- [ ] 已註冊學員問 AI「我課程進度？」 → AI 應講出實際完成幾堂
- [ ] 故意輸入錯誤 Token → ManyChat 應 fallback 到「請稍後再試」

---

## 8. 錯誤處理

| HTTP / 回傳 | 意義 | ManyChat 端處理 |
|---|---|---|
| 200 + `found: true` | 成功 | 顯示 `reply` |
| 200 + `found: false` | 查無學員 | 引導補 Email |
| 401 | Token 錯誤 | 通知系統管理員，本地端 fallback 「客服系統暫時無法服務」 |
| 503 | API Key 未設定 | 通知系統管理員 |
| 500 | 系統忙碌 | ManyChat 提示「請稍後再試」 |

無論成功或失敗，API **一定會回 `reply` 欄位**——這是設計成讓你可以無腦顯示，不用判斷。

---

## 9. 安全與隱私

1. **Token 不外流**：只放在 ManyChat 後台 Header 設定，不要貼到任何訊息範本或公開網頁
2. **Email 比對小寫不敏感**：學員打大寫 Email 也能匹配
3. **API 不會回傳密碼**：只回名字、Email、電話（學員主動填的）、積分、訂單摘要
4. **AI 不會編造**：碰到不確定的問題會回「請等候專人回覆」
5. **金流操作走原本平台**：客服機器人**不能**直接退費、改訂單、改密碼，只能查、只能引導

---

## 10. 後續擴充（要做再開）

### 進階：主動推送

平台端事件發生時，主動打 ManyChat API 把學員加到 flow：
- 買課完成 → 觸發「歡迎入群 + 開課提醒」flow
- 7 天沒登入 → 觸發「學習提醒」flow
- 付款失敗 → 推 LINE 重試連結

需要 ManyChat **Pro 方案** + 提供 Subscriber ID。要做時告訴系統管理員，會額外開 webhook 端點。

### 進階：富媒體回覆

把回覆改成卡片（圖 + 按鈕）：
- 「我的進度」→ 顯示課程進度卡 + 「繼續學習」按鈕（直連 noncodingai.com 對應課堂）
- 「我的訂單」→ 顯示訂單卡 + 「下載發票」按鈕

ManyChat 端使用 **Card / Gallery** 元件，內容用 API 回的欄位填入即可。

---

## 11. 反向串接：平台 → ManyChat（已上線）

除了 ManyChat 呼叫我們，**我們也已經串好 ManyChat 官方 API（`api.manychat.com`）**，可以從平台主動推資料到 ManyChat。

### 11.1 Token 設定

- 環境變數：`MANYCHAT_PAGE_TOKEN`（已設定）
- 來源：ManyChat → Settings → API → Generate API Key
- 格式：`<pageId>:<hash>`（綁定**單一 Page**，換 Page 要換 Token）
- 目前綁定的 Page：**國際兒童才藝協會 ICTA**（`@ictaorg`，id=225031131707738）
  > 如果要改綁 Nocoding AI 大學的 Page，到那個 Page 重拿 Token 覆蓋 `MANYCHAT_PAGE_TOKEN` 即可，**程式不用改**。

### 11.2 自動觸發點（已接好，無需手動）

下列事件發生時，平台會**自動**到 ManyChat 找對應 subscriber（用 email/phone 比對）→ 加標籤 + 設欄位：

| 平台事件 | 觸發來源（webhook） | ManyChat 動作 |
|---|---|---|
| 學員買課完成 | Stripe / Airwallex / PAY4U | tag `已購課` + 設欄位 `last_purchase_amount`、`last_purchase_at`、`last_purchase_gateway` |
| 管理員手動開通 | 後台手動操作 | 同上（gateway 標 `manual`）|
| 學員儲值積分 | Stripe / Airwallex | tag `已儲值` + `last_topup_credits`、`last_topup_at` |
| 學員預約諮詢 | Stripe / Airwallex / 免費諮詢 | tag `已預約諮詢` + `last_consultation_plan`、`last_consultation_at` |

**找不到 subscriber 不會出錯**，會 log 一則「skipping」訊息然後跳過。Tags 與 Custom Fields 找不到的話會**自動建立**。

### 11.3 內建管理端點（同樣用 `MANYCHAT_API_KEY` Bearer）

| 端點 | 方法 | 用途 |
|---|---|---|
| `/manychat/page/info` | GET | 確認 Token 綁哪個 Page |
| `/manychat/page/resources` | GET | 列出 Page 所有 tags / custom fields / flows |
| `/manychat/page/cache/clear` | POST | 重新整理快取（剛在 ManyChat 加新 tag 時用）|
| `/manychat/subscriber/find?email=` | GET | 在 ManyChat 找 subscriber |
| `/manychat/subscriber/tag` | POST `{subscriber_id, tag_name}` | 加標籤（不存在會建）|
| `/manychat/subscriber/field` | POST `{subscriber_id, field_name, field_value}` | 設欄位（不存在會建）|
| `/manychat/send/flow` | POST `{subscriber_id, flow_ns}` | 觸發指定 flow |
| `/manychat/send/text` | POST `{subscriber_id, text, message_tag?}` | 直接傳一段文字 |

> `flow_ns` 從 `/manychat/page/resources` 的 `flows` 陣列裡拿。

### 11.4 怎麼把推送變得更主動（選配，要做再開）

如果想在「買課完成」時不只加標籤，而是**直接把人丟進某個 flow**（例如歡迎入群、開課提醒），告訴我 flow 名稱（或 `flow_ns`），我會在程式裡加一行 `sendFlow(subscriberId, flowNs)`。常見幾種：

- 買課完成 → 歡迎入群 flow
- 諮詢預約 → 通知客服「準備聯絡學員」flow
- 7 天沒登入 → 學習提醒 flow（需要排程器，另外建）

---

## 12. 變更紀錄

| 版本 | 日期 | 變更 |
|---|---|---|
| 1.0.0 | 2026-04-21 | 首版發行：6 個端點（5 查詢 + 1 AI 客服） |
| 1.1.0 | 2026-04-22 | 反向串接 ManyChat 官方 API：自動 tag + 設欄位（買課/儲值/諮詢），新增 8 個 outbound 管理端點 |
