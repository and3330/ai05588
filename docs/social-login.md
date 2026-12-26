# Google 與 LINE 登入（學員）

程式：`api-server/src/lib/socialLogin.ts`（和 Google、LINE 溝通）、`routes/social-auth.ts`（帳號規則）；portal 的 `components/social-login-buttons.tsx`、`pages/login-connect.tsx`。
資料表：`user_identities`（哪個 Google／LINE 對應哪個帳號）、`login_email_codes`（驗證碼，只存雜湊）。

## 規則

- 已連結過的 Google／LINE：直接登入。
- 沒連結過，要先證明 Email 是本人的，才會接到既有帳號：
  - Google 給的是 Gmail 或公司 Workspace 信箱：直接用這個 Email 找帳號。
  - 其他 Google 帳號（例如用 Yahoo 信箱註冊的）和所有 LINE：寄 6 位數驗證碼到 Email。
- 找不到帳號才開新帳號，新帳號等同免費註冊：沒有課程、沒有點數。
- `admin`、`sub_admin` 不能用 Google／LINE 登入，也不會被連結。停用的帳號一樣擋下。
- 第一次連結時，沒買過課的帳號會停用舊密碼並登出其他裝置（免費註冊沒有驗證過 Email），並寄信通知；可用「忘記密碼」重設。
- 驗證碼 10 分鐘有效、最多猜 5 次、用過失效；同一個 Email 每小時最多寄 5 封。
- 這裡不寫入 `users.line_user_id`，不會因為登入就開始推播 LINE 訊息。

## 需要的 Replit Secrets

| 名稱 | 來源 |
|---|---|
| `GOOGLE_LOGIN_CLIENT_ID`、`GOOGLE_LOGIN_CLIENT_SECRET` | Google Cloud 的 OAuth 用戶端（網頁應用程式） |
| `LINE_LOGIN_CHANNEL_ID`、`LINE_LOGIN_CHANNEL_SECRET` | LINE Developers 的 **LINE Login** 頻道，不是官方帳號的 Messaging API 頻道 |

兩個都填了，那一家的按鈕才會出現；沒填就和以前一樣只有 Email 登入。

## 回呼網址（要一字不差）

- Google：`https://noncodingai.com/api/auth/google/callback`
- LINE：`https://noncodingai.com/api/auth/line/callback`

開發環境的網址由 `getBaseUrl()` 決定，要在開發環境試，得另外登記那個網址。

## 申請步驟

LINE（https://developers.line.biz/console/ ）
1. 進入**現有官方帳號所在的 Provider**。頻道建好後不能搬到別的 Provider，選錯只能重建。
2. 建立「LINE Login」頻道：Region 選 Taiwan，App types 選 Web app。頻道名稱不能含「LINE」。
3. 「LINE Login」分頁的 Callback URL 填上面的 LINE 網址。
4. 「Basic settings」分頁有 Channel ID 和 Channel secret。
5. 按頁面上方的 Developing 改成 Published。沒改的話只有管理員和測試者能登入；改了之後不能改回。

Google（https://console.cloud.google.com/auth/ ）
1. 建立或選一個專案，填應用程式名稱和聯絡信箱，對象選「外部」。
2. 建立 OAuth 用戶端，類型「網頁應用程式」，「已授權的重新導向 URI」填上面的 Google 網址。
3. 取得用戶端 ID 和密鑰。
4. 在「目標對象」按「發布應用程式」。這裡只要求姓名、Email 和基本資料。畫面要顯示網站名稱和標誌，可能要另外通過 Google 的品牌驗證。

## 上線順序

1. 把四個值填進 Replit Secrets。
2. Replit 拉 `master`（merge），等開發環境重啟：開機時會建立兩張新資料表。
3. 確認開發資料庫有 `user_identities` 和 `login_email_codes`，再發布。
4. 用真的 LINE 和 Google 各登入一次。

## 測試

`pnpm --filter @workspace/api-server test:social-login`（需要開發資料庫；Google、LINE、寄信都是假的，不會真的連出去）。
