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

## 12. 引流到說明會 Flow（VSL Funnel · 三段式問答）

> **目標**：透過三個有「引導感」的問題，幫顧客自己說出痛點與目標，最後一個選項自然導流到
> 說明會頁面 **`https://noncodingai.com/vsl`**。
>
> **心理設計**：第 1 題挖身份／現況、第 2 題挖痛點與目標、第 3 題拉急迫感。
> 每題的最後一個選項（「了解更多」「我想知道方法」「立即報名」）都銜接到下一題或最終的 VSL CTA。

### 12.1 完整對話腳本

#### 觸發點
- 新訂閱者完成 Welcome 收 Email 之後
- 任意關鍵字觸發：「課程」「賺錢」「AI」「創業」「說明會」「報名」
- Main Menu 新增按鈕：**[🚀 我想用 AI 創業 / 賺錢]**

---

#### 🎯 問題 1：身份切入

**Send Message**
```
嗨！我是 ANDY 老師的 AI 助理 🤖

在我推薦適合你的內容前，可以先讓我了解你嗎？

👉 你目前的狀況比較接近哪一個？
```

**Quick Reply 按鈕（4 選 1）**

| 按鈕文字 | 設定使用者欄位 | 下一步 |
|---|---|---|
| 💼 上班族，想多一份收入 | `vsl_persona = office_worker` | → 問題 2 |
| 🏪 自己開店／做生意 | `vsl_persona = business_owner` | → 問題 2 |
| 🎓 學生／剛畢業 | `vsl_persona = student` | → 問題 2 |
| 🔥 **我已經想學 AI 創業了，直接給我資訊** | `vsl_persona = ready` | → **直接跳到 12.4 VSL CTA** |

> 第 4 個按鈕設「Skip Funnel」標籤 `vsl_intent = high`，直接跳 CTA。
> 前 3 個進下一題。

---

#### 🎯 問題 2：挖痛點 / 目標

**Send Message**（依 `vsl_persona` 動態化開頭，可選）
```
了解！👍

那再請問：阻礙你達成目標最大的原因是什麼？

（選最接近你的那個就好）
```

**Quick Reply 按鈕（4 選 1）**

| 按鈕文字 | 設定使用者欄位 | 下一步 |
|---|---|---|
| 😩 沒技術，看到工具就頭痛 | `vsl_pain = no_tech` | → 問題 3 |
| ⏰ 沒時間，每天都被工作綁住 | `vsl_pain = no_time` | → 問題 3 |
| 💸 試過很多方法，都沒賺到錢 | `vsl_pain = no_results` | → 問題 3 |
| 🚀 **我想知道 AI 怎麼幫我打造賺錢系統** | `vsl_pain = ready` | → **直接跳 12.4 VSL CTA** |

---

#### 🎯 問題 3：拉急迫感 / 直接成交

**Send Message**
```
完全理解你說的 💯

老師的「AI 創業家」課程就是專門設計給{{vsl_persona}}：
✅ 完全不用寫程式
✅ 17 堂課照著做就能上手
✅ 直接給你工具包 + 商業範本
✅ 每期約 NT$ 2,296 起（3 期 0 利率）

🎁 **5 月母親節限定**：輸入優惠碼 `AI520` 折 NT$ 889
原價 NT$ 6,888 → **只要 NT$ 5,999**

請問你想怎麼開始？
```

**Quick Reply 按鈕（3 選 1，全部都導向 VSL）**

| 按鈕文字 | 設定使用者欄位 | 下一步動作 |
|---|---|---|
| 📺 我想先看免費說明會 | `vsl_cta = watch_video` | → **12.4 VSL CTA** |
| 💬 想直接問老師 / 客服 | `vsl_cta = contact` | → 推送 LINE 客服連結 + 12.4 VSL CTA |
| 🔥 **直接報名（已套用 AI520 折 889）** | `vsl_cta = buy_now` | → 直接送 `https://noncodingai.com/vsl#checkout` |

---

### 12.2 ManyChat 設定步驟

#### 步驟 1：建立 4 個 Custom User Field

ManyChat → **Settings** → **Audience & Custom Fields** → **+ New Custom Field**

| Field Name | Type | 說明 |
|---|---|---|
| `vsl_persona` | Text | 使用者身份 (office_worker / business_owner / student / ready) |
| `vsl_pain` | Text | 痛點 (no_tech / no_time / no_results / ready) |
| `vsl_cta` | Text | 最終選擇 (watch_video / contact / buy_now) |
| `vsl_funnel_completed` | Boolean | 是否已完成漏斗（避免重問） |

#### 步驟 2：建立 4 個 Tag（用來追蹤受眾）

| Tag 名稱 | 加上時機 |
|---|---|
| `VSL_漏斗_進入` | 觸發問題 1 時 |
| `VSL_漏斗_完成` | 看到 12.4 CTA 時 |
| `VSL_高意願` | 任一題選了「最後一個快速通道」按鈕 |
| `VSL_已點擊報名` | 點了「直接報名」按鈕 |

#### 步驟 3：建立 Flow

ManyChat → **Automation** → **+ New Flow** → 命名 `VSL Funnel - 3 Questions`

依序拉 3 個 **Send Message + Quick Reply** 元件，然後 1 個最終 **CTA Card**（見 12.4）。
每個快速回覆按鈕的 Action：
1. **Set Custom Field**：對應寫入 `vsl_persona` / `vsl_pain` / `vsl_cta`
2. **Add Tag**：套用對應標籤
3. **Send Message**：跳到下一題；或跳到 12.4 CTA

---

### 12.3 平台端輔助：可呼叫的 API（可選）

如果想讓對話再個人化一點，呼叫平台 AI 客服把問題包進去：

```
POST https://noncodingai.com/api/manychat/ask
Content-Type: application/json
Authorization: Bearer <MANYCHAT_API_KEY>

{
  "email":    "{{student_email}}",
  "question": "我是{{vsl_persona}}，痛點是{{vsl_pain}}，請給我具體建議"
}
```

回傳的 `$.reply` 直接顯示，AI 會根據身份+痛點給出更貼近的回覆。
**這步驟為選配**，不做也能跑完整個漏斗。

---

### 12.4 最終 VSL CTA（不管走哪條路徑都導向這裡）

**Send Card（Gallery / Single Card 元件）**

| 欄位 | 內容 |
|---|---|
| 圖片 | 上傳 VSL 縮圖（建議 1200×628） |
| 標題 | `🎬 AI 創業家｜用 AI 打造你的第一個賺錢系統` |
| 副標題 | `ANDY 老師親自講解 · 17 堂課 · 完全不用寫程式` |
| Button 1（主） | 文字：`▶ 立即觀看說明會`<br>動作：**Open URL** → `https://noncodingai.com/vsl` |
| Button 2 | 文字：`💬 LINE 聯繫客服`<br>動作：**Open URL** → `https://lin.ee/xTi1XBz` |
| Button 3（選配） | 文字：`🎁 套用 AI520 直接報名`<br>動作：**Open URL** → `https://noncodingai.com/vsl#checkout` |

> 點完 CTA 卡之後：
> - **Add Tag** `VSL_漏斗_完成`
> - **Set Field** `vsl_funnel_completed = true`
> - 24 小時後若沒成單，可再觸發 follow-up flow（提醒倒數）

---

### 12.5 平台端：如何主動推這個 Flow

如果想在某些事件發生時自動把學員丟進這個漏斗（例如：訂閱了但 24 小時沒買、領了贈品但沒下單），
告訴系統管理員 flow 的 `flow_ns`（從 `/manychat/page/resources` 拿），
我就能加一行：

```ts
await sendFlow(subscriberId, "content20260508121234_xxxxx"); // VSL Funnel flow_ns
```

接到任何現有 webhook 後就能自動觸發。

---

### 12.6 上線檢查清單

- [ ] 4 個 Custom User Field 已建立
- [ ] 4 個 Tag 已建立
- [ ] Flow `VSL Funnel - 3 Questions` 三題 + 最終 CTA 都串好
- [ ] 每個按鈕都有設 Custom Field + Add Tag
- [ ] CTA 主按鈕網址正確：`https://noncodingai.com/vsl`
- [ ] LINE 按鈕網址：`https://lin.ee/xTi1XBz`
- [ ] 直接報名按鈕：`https://noncodingai.com/vsl#checkout`
- [ ] 「Test in Preview」實測 4 條路徑：
  - office_worker → no_tech → watch_video
  - business_owner → no_results → buy_now
  - student → no_time → contact
  - 任何題目選最後一個「快速通道」 → 應跳過後續題目直接看 CTA
- [ ] CTA 點擊後有正確加 `VSL_漏斗_完成` 標籤

---

## 13. 變更紀錄

| 版本 | 日期 | 變更 |
|---|---|---|
| 1.0.0 | 2026-04-21 | 首版發行：6 個端點（5 查詢 + 1 AI 客服） |
| 1.1.0 | 2026-04-22 | 反向串接 ManyChat 官方 API：自動 tag + 設欄位（買課/儲值/諮詢），新增 8 個 outbound 管理端點 |
| 1.2.0 | 2026-05-08 | 新增第 12 章「引流到說明會 Flow（VSL Funnel）」三段式問答漏斗，最終導向 `/vsl` 說明會頁面，含 4 個 Custom Field + 4 個 Tag + CTA 卡片設定 |
