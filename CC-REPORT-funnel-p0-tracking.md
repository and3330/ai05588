# CC-REPORT：feat/funnel-p0-tracking（P0 漏斗追蹤，測試隔離）

日期：2026-11-07｜分支：`feat/funnel-p0-tracking`｜未 push、未 Publish、沒有真的扣款、沒碰正式資料、沒做 CAPI、沒改 consent／index.html。

## 一、結論

- 主理人漏斗的事件（RegisterClick／CompleteRegistration／InitiateCheckout／AddPaymentInfo／Purchase／ViewContent…）全部改走新的閘道 `funnelTracking.ts`。
- **只有在 Vite 正式建置、而且沒有設定任何 override 時**，才會打正式 Pixel，而且呼叫方式和原本一樣，只多了 `eventID` 和識別鍵。DEV 環境、`VITE_TRACKING_MODE=test|noop`，或任何判斷不了的環境，一律**不會**呼叫 `fbq`／`gtag`／`dataLayer`，只會印 `console.info('[tracking:test]', …)`。
- 自動測試證明：在非正式建置下，打到正式 Pixel、GA4、GTM 的呼叫次數都是 **0**；pending 不會發 Purchase；每種事件的 event_id 都不同。

## 二、改了哪些檔

| 檔案 | 改了什麼 |
|---|---|
| `artifacts/seminar-landing/src/lib/funnelTracking.ts`（新） | 閘道本體，負責：判斷模式、產生 event_id、journey_id 與 registration_id／order_id、記錄 first-touch UTM、Purchase 守門函式 `isTrackablePurchase`。這支檔案沒有 import 任何東西，可以直接用 `node --test` 跑 |
| `src/lib/staffPixel.ts` | 改成交給 `trackFunnel` 處理。保留原本的 sessionStorage 去重 key（`staff-pixel:<event>:<key>`），正在進行中的 session 不會重複發 |
| `src/main.tsx` | 啟動時呼叫 `initFunnelJourney()`。只在本機產生 journey_id 並存 first-touch，不發任何網路請求 |
| `src/components/StaffWebinarButton.tsx` | 點報名按鈕、打開 SellCase iframe 時，多發一個 `RegisterClick`（原本的 `StaffWebinarClick` 保留） |
| `src/pages/PhysicalClassesThanks.tsx` | `CompleteRegistration` 只在 `loadHandoff()`（伺服器驗證 handoff）成功後、而且是頂層頁面時才發，同時寫入 `registration_id`；Pixel 還沒載入時，用同一個 event_id 重試 |
| `src/pages/PhysicalClassStatus.tsx` | Purchase 改由 `isTrackablePurchase()` 把關（必須是 confirmed、paid、不是 needsReview、金額大於 0），同時寫入 `order_id` |
| `src/pages/PhysicalClassRegister.tsx`、`src/components/StaffPackageRegister.tsx` | 結帳 body 多帶 `attribution`（journey_id 和 first-touch UTM），收到回應後寫入 `order_id` |
| `artifacts/api-server/src/lib/funnelAttribution.ts`（新） | `sanitizeAttribution()`：只收白名單裡的 key，像 email 或電話的值一律丟掉，每個值最多 150 字 |
| `api-server/src/lib/cohortCommerce.ts`、`courseBundleCommerce.ts` | 清洗過的 attribution 寫進既有 jsonb 欄位 `checkoutData.attribution`，也會跟著原本的邏輯進到 `orders.note` 快照。**沒有 migration，沒有新欄位**，不影響價格、權限、金流和狀態 |
| `tests/funnel-tracking.test.ts`、`api-server/src/lib/funnelAttribution.test.ts`（新） | 自動測試 |
| 兩個 `package.json` | 新增 `test:funnel`、`test:funnel-attribution` 兩個 script |
| `ARCHITECTURE.md` | 模組地圖補上新的 lib |

## 三、模式與隔離規則

| 條件 | mode | 行為 |
|---|---|---|
| `import.meta.env.PROD` 而且沒設 `VITE_TRACKING_MODE` | prod | 用 `fbq(track/trackCustom, name, payload, {eventID})`，和原本的正式行為相同 |
| DEV，或 `VITE_TRACKING_MODE=test`，而且有設合法的 `VITE_TEST_PIXEL_ID`（不能等於正式 ID） | test | 只用 `fbq('trackSingle', 測試ID, …)` 送到測試 Pixel，不會像一般 `track` 那樣連正式 Pixel 一起送 |
| 其他所有情況（DEV 沒設測試 ID、`noop`、在 DEV 設 `VITE_TRACKING_MODE=prod`、沒有 env） | noop | 只印 `console.info('[tracking:test]', event, payload)` |

- **GA4 在 test／noop 模式下完全不呼叫。** 原因是 `gtag()` 會寫進正式 GTM-5NBLHJMK 也在讀的 `dataLayer`，前端沒辦法真正隔開，所以 GA4 測試通道只有 console。prod 模式也維持原狀，**沒有新增 GA4 事件**（避免和 GTM 裡可能已經設定的 ecommerce purchase 重複計算，要不要加請老闆決定）。
- 依提示**沒有改 `index.html`**。所以 DEV 環境裡，index.html 原本就有的 GTM、GA4 config 和 Pixel `PageView` 還是會照舊載入，這是既有行為。本次只保證「漏斗事件」不會從 DEV 打到正式 ID。如果要連 PageView 都隔離，得改 index.html，這屬於 P1，而且需要老闆同意。

## 四、事件清單與 ID 規則

- 識別鍵（有就帶）：`journey_id`（`j_` 加 32 位 hex，存在 localStorage，30 天滑動有效期；換新 journey 時會清掉舊的 registration_id／order_id）、`registration_id`、`order_id`（`bundle:<id>`／`cohort:<id>`）。payload 也會帶 `ft_utm_source/medium/campaign`。
- event_id 的格式是「事件前綴＋雜湊」。有 instanceKey 時用 `<prefix>_<fnv1a64(event|key)>`，同一事件、同一個 key 永遠得到同一個 id，可以給瀏覽器複本、伺服器複本、重試去重用。沒有 key 時用 `<prefix>_<uuid>`，每次點擊都是新的 id，重試要把同一個 id 傳回去（`opts.eventId`）。事件名稱同時當前綴和雜湊材料，所以**不同事件不可能共用同一個 id**。

| 事件 | 觸發點 | instanceKey | 範例 event_id |
|---|---|---|---|
| RegisterClick | 主理人報名按鈕，或打開 SellCase iframe | 沒有（每次點擊一個） | `rc_5087c36196b64a8bbe5ab1e5662e7092` |
| CompleteRegistration | `/physical-classes/thanks`，handoff 驗證成功後 | `registration:<registrationId>` | `cr_7a8d905a0ce2ff0c` |
| InitiateCheckout | 主理人結帳頁 mount | 沒有 | `ic_d961dd5492d14108a34d2ff952492d8d` |
| AddPaymentInfo | 建立付款成功後 | `bundle:42` | `api_12713e422ad66cd4` |
| Purchase | 狀態頁，伺服器回 confirmed 加 paid | `bundle:42`／`cohort:42` | `pu_a8e3c9c27c406a40`／`pu_5a7476692a3ebd4f` |

- 同一筆訂單的 AddPaymentInfo 和 Purchase 用同一個 key，event_id 仍然不同，有測試覆蓋。
- SellCase iframe 傳來的 `livecast:registered` 訊息**不會**觸發 CompleteRegistration。Modal 本來就忽略這個訊息，`isStaffRegistrationMessage` 也已經加註說明。

## 五、UTM first-touch

- 進站時從網址抓 `utm_source/medium/campaign/term/content` 和 `fbclid`，存在第一方 localStorage，90 天內不會被後來的造訪覆蓋。只存 pathname，不存 query string。
- 看起來像 email（`@`、`%40`）或台灣手機、`+` 開頭國際電話的值會被丟掉。Meta 的純數字 campaign id 會保留。
- 會帶進報名結帳 body，存到 `checkoutData.attribution` 和 `orders.note`。後端還會再清洗一次。不會把個資放進 URL。

## 六、測試證據

```
node --test artifacts/seminar-landing/tests/funnel-tracking.test.ts   → pass 10 / fail 0
funnelAttribution.test.ts（Node 原生 TS 執行）                          → pass 2 / fail 0
```

重點斷言：
- `browser singleton outside a Vite production build: 0 calls to production Pixel/GA4/GTM`：每種事件各發一次，`fbq`、`gtag`、`dataLayer.push` 的次數都是 0。
- `test mode … only uses trackSingle`：所有 fbq 呼叫都只有 `init(測試ID)` 和 `trackSingle*(測試ID)`，沒有任何會連正式 Pixel 一起送的呼叫，參數裡也沒有出現 `800026856512330`、`G-GHFET5ZYF3`、`GTM-5NBLHJMK`。
- `mode resolution fails closed`：在 DEV 設 `VITE_TRACKING_MODE=prod` 結果仍是 noop；把測試 Pixel ID 設成正式 ID 會被拒絕。
- `Purchase guard`：held/pending（ATM 等待轉帳）、confirmed 但 pending、needs_review、expired、金額 0 都是 false，只有 confirmed 加 paid 加金額大於 0 是 true。
- `event_id`：五種事件用同一個 key 得到 5 個不同的 id；同一實例重試 id 相同；2000 次 RegisterClick 沒有重複。

Typecheck：
- `artifacts/seminar-landing`：`tsc -p tsconfig.json --noEmit` 通過（exit 0）。
- 根目錄 `pnpm run typecheck`：**失敗，不是本次改動造成的**。`lib/api-zod/src/index.ts(2,1) TS2308`（`ExchangeSellcaseRegistrationBody` 重複 export）出在自動產生的 lib，本分支沒有碰。api-server 的 11 個錯誤都是因為 api-zod 沒建置成功而連帶出現的 TS6305，外加一個既有的 `courseStudentRoster.integration.test.ts` TS7006。**本次改到的檔案沒有任何型別錯誤。** 建議另開工作，重跑 `pnpm --filter @workspace/api-spec run codegen` 修 api-zod。
- 環境限制：lockfile 是 Replit／Linux 用的，Windows 上缺 `@esbuild/win32-x64`，所以 `tsx` 和 vite build 在本機跑不起來，api-server 的測試改用 Node 原生 TS stripping 驗證。Puppeteer 瀏覽器測試寫死 `/repl/tools/bin/chromium`，本機也沒跑。

## 七、沒做的項目與後續

- **CAPI 和伺服器端 Purchase 都沒做**（照指示）。event_id 規則已經可以讓之後的 CAPI 用同一個 id 去重。
- **consent banner、隱私行為、`index.html` 的正式 GTM／Pixel／隱藏 CSS 都沒改。**
- **SellCase 深層串接沒做**：`sellcase_handoffs` 表沒有 metadata 欄位，而且資料是短效加密的，所以 SellCase 報名的 attribution 目前只放在前端的 CompleteRegistration payload 和 localStorage，伺服器端沒有存。要存的話得加欄位（migration），這次沒做。
- `purchases.source` 沒改，attribution 改放在 order 的 `checkoutData` 和 `note`，算是同等的欄位。
- 其他結帳入口（`DualCourseCheckout.tsx`、`CourseCheckout.tsx`）和一般著陸頁的 `tracking.ts` 不在主理人漏斗範圍，沒有走閘道。DEV 環境下它們還是會打正式 Pixel，屬於既有行為，建議 P1 一起收進來。
- 既有的 `tests/staff-pixel.browser.test.mjs` 在 390px 那段還預期 `livecast:registered` 會觸發 1 次 CompleteRegistration，和現在的 Modal 行為（本次改動之前就是這樣）不一致，需要在 Replit 上更新或確認。
- 中央知識庫（Supabase `knowledge`）這個 session 沒有連線工具可用，**沒有查也沒有回寫** `project:ai-entrepreneur`。請之後補寫：last_activity 是 2026-11-07 完成 funnel P0 追蹤（本分支），todo 是 CAPI、index.html 隔離、修 api-zod 的 TS2308。

## 八、上線前請老闆確認

1. 正式環境的 Meta 事件 payload 會多帶 `journey_id`、`registration_id`、`order_id`、`ft_utm_*` 和 `event_id`（都是假名化的第一方 ID，沒有個資）。可以接受嗎？
2. 正式環境要不要新增 GA4 漏斗事件？這次沒加。
3. 要上線的話：在 Replit 合併後再 Publish。測試環境如果要用測試 Pixel，就在 dev 設 `VITE_TEST_PIXEL_ID`；沒設時預設是 console-only。
