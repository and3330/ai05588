# 自動通知信

## 範圍
- 新式課程／套裝付款完成：購買者歡迎信，含原訂單方案、金額、課程 banner、選課與登入指引。
- 付款已收到但名額需人工確認：明確說明尚未保證座位，不要求再次付款。
- 後台發券及跨課程加購發券：發券通知與使用範圍、效期、選課入口。
- 學員選課、後台代選實體課：選課成功信，含梯次、時間、授課方式、地點及準備事項。零元券不會變成假付款訂單。
- 同行方案：每位同行者一封邀請，同一人跨多個方案合併通知；新帳號保留設定密碼連結。
- 既有一般交易通知樣板、客服往來通知、後台補寄／自訂交易信改走佇列。
- 電子報仍走既有排程，不改受眾、行銷同意或電子報發送上限。
- 明確的樣板測試端點仍同步呼叫服務商，收件者限制不變。
- 密碼重設與人工催款維持原有即時寄送路徑；避免排隊後連結過期，或已付款仍收到舊催款信。兩者不納入此通知佇列。

**不掃描或批次補寄歷史訂單、歷史選課券、歷史同行者。**

## 寄送與安全
- `notification_emails` 是持久化 outbox。新增課程付款、發券、選課與其通知一併提交／回滾。
- 新式業務事件使用唯一 event key；服務商重試使用固定 `Idempotency-Key` 與不變的內容／收件者。
- 舊版一般樣板每次明確呼叫建立一筆通知，原付款流程自身的防重入規則不變。
- 內文可能含帳號連結，以既有 `SESSION_SECRET` 加密落地；後台 API 不回傳內文或密文。服務商接受後立即清除密文。
- `sent` 僅代表 Resend 接受，不是收件匣送達。退信／抑制／閱讀狀態尚未透過 webhook 回填。
- 全域 PostgreSQL advisory lock 保證不同服務執行個體不會同時批次寄信；逐封間隔至少一秒。
- HTTP 429 遵守 `Retry-After`，冷卻時間存入 DB，其他待寄信也暫停。未改電子報或其他既有速率上限。
- 暫時性錯誤延後重試，預設最多七次；非暫時性錯誤停止自動寄送。
- 每次請求有 30 秒 timeout；程序重啟後可回收逾時的五分鐘 lease。
- Resend 去重保護為 24 小時；本地採 23 小時保守期限。超時或結果不明轉人工核對，不以新 key 盲目重送。
- 人工重試只接受 `failed`、仍在安全期限且總次數少於 12 的通知；每次明確操作只追加一次機會，不重設既有嘗試數。
- 開發環境不啟動自動寄信 worker。測試透過注入的假 transport，不寄真實學員。
- 正式 worker 於 API 啟動與每十秒執行；自動縮容或服務暫停期間不保證準時派送，啟動後繼續處理 DB 佇列。

## 後台
訂單中心 → **通知信紀錄**：每頁十筆、狀態篩選、自動更新與安全的失敗重試。
僅已啟用的管理員／子管理員可使用；重試需同來源驗證，不能傳入自訂收件者或內容。

## 資料庫與發布
Drizzle schema：`lib/db/src/schema/notification-emails.ts`。
開發新增 SQL：`lib/db/drizzle/0045_notification_emails.sql`。
只建立一張新表與其索引／外鍵，不改付款表、權益或既有資料。不在服務啟動時建立正式結構。
正式結構由使用者之後的 Publish 差異預覽確認；本次不發布、不寫正式庫。

## 驗證
```sh
pnpm run typecheck
pnpm --filter @workspace/api-server exec tsx --test src/lib/notificationOutbox.integration.test.ts src/lib/partyPlan.integration.test.ts src/lib/adminVoucherBooking.integration.test.ts src/lib/orderAfterSales.integration.test.ts
pnpm --filter @workspace/student-portal run build
```
測試僅使用 heliumdb 的測試帳號／資料，完成後清除；不建立真實金流、不對外寄信。
