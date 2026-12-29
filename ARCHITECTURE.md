# 模組地圖：AI創業家／Nocoding AI 大學（noncodingai.com）

> 給所有 AI（Grok、CC、CX、Replit Agent）看的地圖：**先看這份，只打開跟任務有關的模組。**
> 細節規格在 `replit.md`（技術與每個功能的說明）、`docs/`（各功能的合約／規格）、`.agents/memory/`（過去踩過的坑）。
> 知識庫專案卡：`project:ai-entrepreneur`。初版 2026-11-05，依目錄結構、檔名與 replit.md 整理；改了結構請順手更新本檔。

## 一、整體結構

pnpm monorepo（Node 24、TypeScript、Express 5、PostgreSQL + Drizzle、OpenAPI + Orval、React + Vite），部署在 Replit。

| 位置 | 是什麼 | 網址路徑 |
|---|---|---|
| `artifacts/api-server` | 後端 API（全部業務邏輯都在這） | `/api` |
| `artifacts/seminar-landing` | 對外網站：說明會著陸頁、銷售頁、結帳頁、文章 | `/` |
| `artifacts/student-portal` | 學員平台＋管理後台（`pages/admin/`） | `/student-portal/` |
| `artifacts/notionai` | 「雲停駐 Notion 系統設計工作坊」獨立頁 | `/notionai/` |
| `artifacts/mockup-sandbox` | Replit 的設計草稿沙盒，不是正式功能 | — |
| `lib/db` | 資料庫 schema（`src/schema/*.ts`，一個檔一組表） | |
| `lib/api-spec` | OpenAPI 規格 `openapi.yaml`；codegen 產生下面兩個 | |
| `lib/api-zod`、`lib/api-client-react` | **自動產生**的 Zod schema 與 React Query hooks，不要手改 | |
| `lib/integrations-openai-*` | OpenAI 串接共用碼 | |
| `scripts/` | 一次性腳本（seed 等） | |
| `line-integration-kit/`、`google-sheets-integration-kit/` | 給學員的教學範例包，不是網站本身 | |

改 API 的固定流程：改 `lib/api-spec/openapi.yaml` → `pnpm --filter @workspace/api-spec run codegen` → 後端 route 與前端用新產生的型別。改資料表：改 `lib/db/src/schema/` → 開發環境 `pnpm --filter @workspace/db run push`。

## 二、功能模組

自動通知信：`lib/notificationOutbox.ts`、`lib/notificationWorker.ts`、`lib/learnerNotifications.ts`；
管理 API `routes/notification-emails.ts`，資料表 `notification_emails`，訂單中心入口「通知信紀錄」。
開發不自動寄出、只處理新事件；重試與發布規則見 `docs/transactional-notifications.md`。

後端檔案都在 `artifacts/api-server/src/` 底下（`routes/` 是 API，`lib/` 是商業邏輯）；資料表在 `lib/db/src/schema/`。

| 模組 | 後端 routes | 後端 lib | 資料表 | 前端 |
|---|---|---|---|---|
| **帳號與權限**（學員／admin／sub_admin） | `auth.ts` | `require-same-origin.ts`、`memberAccess.ts`（免費會員與已購課學員的分界）、`signupLimit.ts`（註冊頻率限制） | `users`、`user-timeline` | portal：login、register、forgot/reset-password、settings；`hooks/use-membership.ts`（畫面上判斷免費會員，規則對齊 `memberAccess.ts`）、`components/members-only-notice.tsx`（學員專屬功能的說明） |
| **課程與學習** | `courses.ts`、`lessons.ts`、`assignments.ts`、`cohorts.ts`、`courseBundles.ts`、`userTimedRights.ts` | `courseAccess*.ts`、`courseSeats.ts`、`timedCourseAccess.ts`、`managedCourseCatalog.ts`、`catalogRetirement.ts`、`applyConfirmedCatalog.ts`、`cohort*.ts`、`courseStudentRoster.ts` | `courses`、`lessons`、`lesson-progress`、`assignments`、`cohorts`、`course-bundles`、`course-seat-entitlements`、`timed-course-access` | portal：dashboard、my-courses、course-detail、lesson-detail、assignment、my-cohorts、my-results |
| **商品、價格與結帳** | `products.ts`、`services.ts`、`commercePricing.ts`、`cohortCheckout.ts`、`staffPackages.ts`、`sales-pages.ts`、`admin-promo-codes.ts`、`partner.ts` | `commercePricing.ts`、`cohortCommerce.ts`、`courseBundleCommerce.ts`、`manualOrderSettlement.ts`、`courseVouchers.ts`、`voucher-redemption-policy.ts`、`serviceCommercePolicy.ts`、`crossCourseUpsellPolicy.ts`、`staff*.ts` | `products`、`services`、`orders`、`purchases`、`purchase-agreements`、`partner-codes` | landing：Buy、Checkout、CourseCheckout、GlobalCheckout、Services；portal：upgrade、checkout-* |
| **數位商品／電子書**（賣檔案下載，不是課程；不寫課程、方案、開通任何一張表） | `digital-products.ts`（後台 `/api/admin/digital-products*` 限 admin；買家 `/api/digital-products/*`、`/api/digital-downloads*`） | `digitalProductPolicy.ts`（規則、信件範本、金流模式與開發環境防呆、匯入網址檢查）、`digitalProductCore.ts`（結帳、入帳、下載權限；不直接碰資料庫）、`digitalProductStore.ts`（資料庫）、`digitalProductGateway.ts`（Airwallex 與 Stripe）、`digitalProductFinance.ts`（唯一寫 `purchases` 的地方：付款時記一筆帳、退款時改狀態，讓訂單中心與財報看得到）、`digitalProductReferral.ts`（數位商品唯一讀寫推薦分潤帳的地方：入帳時在同一個交易記一筆 `order_type = digital_product` 的佣金，美金以固定匯率 32 換成台幣、10%；退款時取消還沒確認的佣金。不呼叫課程的 `processReferralCommission`）、`digitalProductImport.ts`（從公司 CDN `gork.b-cdn.net` 匯入檔案到私有儲存）、`digitalPackImport.ts`（員工包 v1.5 的清單與批次匯入流程：每個商品每種語言一個 PDF 加一個 zip，共八個檔案，PDF 排在 zip 前面；預設只預演、可重複跑、只加檔案不建商品不改價格不改狀態，必要時只調整清單內檔案的 `sort_order`；由命令列腳本 `scripts/importDigitalPackFiles.ts` 執行，指令 `pnpm --filter @workspace/api-server run digital:import-pack`）、`digitalProductStorage.ts`（私有儲存）、`digitalProductPublicRoutes.ts`；`airwallexWebhookHandler.ts` 與 `webhookHandler.ts`（Stripe）最前面以 `metadata.kind = digital_product` 分流；`financeReports.ts` 的 `BUILTIN_PROJECTS` 有獨立專案「數位商品／電子書」；`ecpayInvoice.ts` 對數位商品訂單一律拒絕開票（數位商品不開發票）；`seed-digital-products.ts` | `digital-products`（`digital_products`、`digital_product_files`、`digital_product_email_templates`、`digital_purchases`、`digital_download_logs`）；另在 `purchases` 記帳（`plan_code = digital-products`）、在 `referral_commissions` 記佣金（`order_type = digital_product`） | portal admin：admin-digital-products；訂單中心用 `lib/adminOrderInvoice.ts` 判斷不顯示開發票按鈕；portal：my-downloads（有買才出現在選單）；landing：DigitalCheckout（`/digital/:slug/checkout`、`/digital/:slug/success`）、AiEmployeePack |
| **金流閘道**（五家並行） | `stripe.ts`、`airwallex.ts`、`newebpay.ts`（藍新）、`ecpay.ts`（綠界）、`pay4u.ts`（和潤無卡分期） | `cohortGateways.ts` | `orders`、`purchases` | landing／portal 結帳頁 |
| **發票與財務** | `ecpay-invoice.ts`、`tax-lookup.ts` | `hkInvoiceRules.ts`（哪種收款開哪種發票）、`hkInvoice.ts`（Stripe／Airwallex 付款後自動寄 HK Invoice）、`digitalProductInvoice.ts`（數位商品的發票）；台灣收款自動開綠界發票在 `entrepreneurFulfillment.ts` 的 `autoIssueInvoice` | `invoices`、`finance` | portal admin：finance、invoices、hk-invoice |
| **AI 工具與點數** | `ai-tools.ts`、`ark-images.ts`、`ark-videos.ts`、`credits.ts`、`generations.ts`、`shared-tools.ts`、`ai-upgrade.ts`、`openai/` | `credit-billing.ts`（預扣→結算→退款）、`ark-client.ts`、`anthropic-client.ts`、`generationArchive.ts`、`rag.ts` | `ai-tool-results`、`custom-ai-tools`、`ai-tool-overrides`、`shared-ai-tools`、`credit-transactions`、`generation-history`、`conversations`、`messages`、`knowledge-base`、`ai-upgrade-submissions` | portal：ai-chat、ai-tools/、shared-tools/、ai-video-tools、credit-topup、credit-history |
| **社群與內容** | `forum.ts`、`board.ts`、`article-share.ts`、`staffContent.ts` | `articleHtml.ts`、`seoCheck.ts` | `forum`、`announcements`、`resources`、`resource-download-logs`、`showcase-websites` | portal：forum、announcements、resource-downloads、showcase-websites；landing：Article、Showcase、Academy（學院首頁草稿 `/academy`，內容在 `src/config/academy.ts`，價格與學員數讀公開 API）、AiStarter（AI 大學幼幼班介紹頁 `/course/ai-starter`；商品 `ai-starter` 與兩個 3,280 方案由 `seed-products.ts` 建立，預設未上架，上架後頁面才顯示價格並連到共用結帳 `/course/ai-starter/checkout`）；學院首頁「最新知識」讀 `GET /api/public/articles`，文章封面存在 `announcements.cover_image_url`（選填，沒填用內文第一張圖）；學院首頁「開班行事曆」（`components/ClassCalendar.tsx`，月／週切換，錨點 `#schedule`）讀 `GET /api/public/class-calendar`（`routes/cohorts.ts`，唯讀不鎖列，列出開放且未過報名期限的梯次與剩餘席次） |
| **諮詢服務** | `consultation-messages.ts`、`services.ts` | — | `consultations` | portal：consultation、enterprise-support |
| **行銷、推薦與通知** | `newsletter.ts`、`email-templates.ts`、`referral.ts`、`manychat.ts`、`notify.ts`、`seminar-timer.ts`、`geo.ts` | `email.ts`、`emailTemplates.ts`、`slack.ts`、`line.ts`、`line-ai.ts`（LINE 客服小N）、`manychat-api.ts`、`userEvents.ts`、`studentMonthlyGift.ts`、`seminar-timer.ts` | `newsletter`、`referral`、`email-templates` | portal：referral；landing：Vsl、SeminarAd、ThankYou |
| **外部整合與檔案** | `erp.ts`、`mcp.ts`、`mcp-oauth.ts`（SellCase）、`admin-integrations.ts`、`storage.ts`、`bunny-upload-handler.ts`、`*-image-upload-handler.ts` | `objectStorage.ts`、`objectAcl.ts`、`bunnyStorage.ts`、`google-sheets.ts`、`secret-crypto.ts`、`screenshot.ts` | `admin-integrations` | portal admin：integrations |


**MCP（給 AI agent 的管理工具）**：入口 `routes/mcp.ts`、授權 `routes/mcp-oauth.ts`，工具在 `lib/integrations/`：`mcp-tools.ts`（課程、梯次、訂單、討論區）、`mcp-articles.ts`、`mcp-newsletter.ts`、`mcp-finance.ts`、`mcp-lessons.ts`（課程單元：list／get／create／update_lesson，新單元一律未解鎖）。說明見 `docs/admin-mcp-sellcase.md`。

**誰算一門課的學員**：`lib/coursePaidBuyers.ts` 的 `paidCourseBuyer()` 是唯一判斷：本人有付款成功的訂單含這門課，或是付款訂單裡的同行者；手動開通、贈送、沒付款或已退款的不算（不看 `course_enrollments.grant_source`，理由寫在檔案開頭）。課程中心「學員與權益」名單（`lib/courseStudentRoster.ts`）與電子報的課程學員標籤（`lib/courseStudentTags.ts`，標籤「學員：<課程名稱>」，`POST /api/newsletter/subscribers/sync-course-students`）都用它。課程中心學員頁的「發電子報給這門課學員」會先同步標籤，再帶 `?tag=` 開電子報草稿；寄出仍在電子報後台按。測試 `pnpm --filter @workspace/api-server run test:course-students`。

**共用結帳頁（進行中，分支 `feature/unified-checkout`）**：全站結帳收斂到 `seminar-landing/src/pages/CourseCheckout.tsx`，網址 `/checkout?course=<商品代碼>`；沒帶 `course` 視為 AI 創業家（`vibecoding`），所以舊的 `/checkout`、`/webout` 連結照常運作，`/course/:productSlug/checkout` 也保留。來源記錄沿用舊值（`webout`、`?src=`），沒有才用 `product_checkout:<代碼>`。和潤現金無卡分期（PAY4U）只在買 AI 創業家主方案 `vibe02`、且沒有加購與梯次時顯示，因為 `pay4u.ts` 只會收創業家統一價；請求內容與舊頁相同（`plan: "seminar"`）。舊的 `pages/Checkout.tsx` 仍被 `/vsl` 內嵌使用，尚未退役；`/checkout` 的入口是 `pages/SharedCheckout.tsx`：`course=ai-staff-gorkbot`（或 `ai-staff-packages`）交給原本的 `StaffPackageRegister`，選課券、選課、舊生價與參加條款的流程完全沒動，`/physical-classes/checkout` 也保留；其他課程都走 `CourseCheckout`。購物車：公開站有一個存在瀏覽器的購物車（`seminar-landing/src/lib/cart.ts`，localStorage `aiu-cart-v1`，只存課程代碼、方案代碼與梯次，價格一律由後端決定）。頂部選單在購物車有東西時顯示圖示（連到 `/checkout?cart=1`），學院首頁課程卡有「加入購物車」。結帳頁第一步就是購物車：頁面開啟的那門課加上購物車裡其他課，各成一列；「我還要加購其他課程」展開課程小卡（`components/AddCoursesPanel.tsx`），在卡片上選方案就加入，總額即時更新。兩列以上時所有付款按鈕把全部方案送到 `/api/course-bundles/checkout`。後端規則（`lib/courseBundleCommerce.ts`）：一張訂單的課程數沒有業務上限（`MAX_ORDER_COURSES` 只是防呆）；多門課折扣存在 `commerce_settings.dual_course_offer`，兩門用 `discountTwd`、三門用 `tripleDiscountTwd`、四門以上（全套）用 `quadDiscountTwd`，沒設定的級距沿用下一級的金額，在後台「方案總覽」設定；多門課不可併用合作碼。幼幼班（`ai-starter`）在多門課訂單裡是加購品（`lib/multiCoursePricing.ts`）：不算進折扣級距的門數，改收加購價 `starterAddonPriceTwd`（預設 1,000），訂單門數（含幼幼班）達 `starterFreeFromCourses`（預設 3）時 0 元；兩個數字同樣存在 `dual_course_offer`、在「方案總覽」設定，單買幼幼班照方案原價。AI 超級主理人套裝（含選課券）可以和其他課同一張訂單：在購物車裡是先付款、之後到學員後台選日期的買法，要勾選參加條款，舊生價由後端判定，每月直播贈品照樣附上；一張訂單仍只能有一個套裝。`/checkout?course=ai-staff-gorkbot` 也是共用結帳頁（載入商品 `ai-staff-packages`，價格以 `/api/staff-packages` 回傳的該買家價格為準）；主理人現在只用選課券這一種買法：`/physical-classes/checkout` 會轉到共用結帳頁（保留 utm 等追蹤參數，連結裡的梯次不再使用），只有 `?offer=monthly-live` 仍顯示舊頁的每月直播說明。舊報名頁的元件 `StaffPackageRegister` 與後端的「購買時選日期」「主理人加創業家固定合購價」算法都還在、沒有改，只是前台不再有入口；舊訂單不受影響。任何課程的方案只要設 `seatDeliveryMode` 就是發選課券（付款後到學員後台選梯次），幼幼班實體課方案預設就是這樣；一張訂單可以有多張不同課程的選課券，但主理人套裝仍只能一個。國際版（`/global/checkout`）尚未搬。

**同行方案（三人同行一人免費）**：方案欄位 `product_plans.party_size`（預設 1；2 到 10 代表一次買給幾個人，售價填全體總價），在後台方案編輯器「同行人數」設定；同行方案限一門課、TWD，含實體課時必須用選課券。結帳時付款人填另外 N−1 位的姓名與 Email（`items[].companions`），後端（`lib/courseBundleCommerce.ts`）要求同行方案單獨結帳：不能加購其他課、不能用合作碼、不能搭主理人套裝或梯次，同行者 Email 不可重複也不可等於購買人。付款成功時在同一個交易裡：每位同行者有帳號就啟用，沒有就建立（隨機密碼），各自開通課程、各發一張選課券（`course_seat_entitlements` 唯一鍵改為 `bundle_id, plan_code, user_id`），名單記在 `course_bundles.checkout_data.partyMembers`；提交後由 `sendPartyInvites` 寄通知信（新帳號附 14 天有效的設定密碼連結，每人只寄一次）。同行者可用自己的券選日期（`courseSeats.ts` 認 `partyMembers`）。退款沒有自動流程：後台訂單編輯視窗的「同行方案」區塊（`GET/POST /api/admin/orders/:orderId/party[/revoke]`）一鍵收回全部人的課程與未使用的券，已選日期的券要到梯次名單處理，不會自動退款也不改訂單狀態。測試在 `lib/partyPlan.integration.test.ts`。

**手動確認付款**：後台把課程訂單（組合包或單一梯次）改成「已付款」時，`lib/manualOrderSettlement.ts` 會在同一個交易裡走跟金流付款相同的開通流程（全部課程、贈課、上課券、加購服務、500 積分、歡迎信、同行者），任何一項開不了就整筆不改；重複按不會重複給；不會自動開發票。以前只改了狀態文字的舊訂單，訂單列表會標「已付款，尚未開通」並提供「補開通」（`POST /api/admin/orders/:id/fulfill-paid`）。保留的梯次名額若已過期，課照開、座位標成需確認。測試 `pnpm --filter @workspace/api-server run test:manual-paid`（要接測試資料庫）。

**說明會限定方案（收單頁）**：`/seminar-offer`（`seminar-landing/src/pages/SeminarOffer.tsx`，不被搜尋引擎收錄、官網沒有入口）。2026-12-27 起賣三個方案：**小學班** 2,980（卡片 `starter`，課程是 `ai-starter`，課名 2026-12-27 由「幼幼班」改為「AI 小學」，`lib/renameStarterCourse.ts` 只改一次；免費講座仍叫幼幼班）、**中學班** 18,800（`middle`，課程 `ai-middle`，含小學班）、**AI 大學全修班**（原名大學陪跑班） 39,800（`bundle`，AI 創業家＋AI 超級員工＋後台勾選的課，預設小學班、中學班、AI 影音實戰）。單買 AI 創業家、AI 超級員工兩張卡片還在，預設隱藏（`hiddenCards`），隱藏的卡片後端也拒收。價格存在 `commerce_settings` 的 `seminar_offer_v2`；舊鍵 `seminar_offer` 是上一版方案的價格，不再讀取。規則在 `lib/seminarOffer.ts`（純函式）；訂單走 `POST /api/course-bundles/checkout`，請求帶 `seminarOfferCode: "seminar"` 才用這些價格，而且內容必須剛好是其中一張卡片；官網售價、共用結帳頁、統一價格管理都不受影響。小學班、中學班各賣含選課券的方案（`seminarGiftPlan` 挑出，須上架中），三個方案都不能併用優惠碼。中學班只能在這一頁買（共用結帳會拒收，因為小學班是這一頁才附的）；課程與方案由 `seed-courses.ts`、`seed-products.ts` 第一次啟動時建立，之後以後台為準。附帶的課各成一列 0 元訂單明細，付款時一起開通：中學班附的小學班是永久，AI 大學全修班的線上課全部是一年（`timedCourseAccess.ts` 的 `TIMED_COURSES`）。AI 大學全修班送「AI 超級大禮包」（老闆 2026-12-27，取代原本的 12 次陪跑會議），網站只顯示名稱，由工作人員發送。綠界分 12 期只給 AI 大學全修班（老闆 2026-12-27），前後端都擋；其他方案與其他金流最多 3、6 期。公開讀取 `GET /api/seminar-offer`，後台 `GET|PUT /api/admin/seminar-offer`（方案總覽的「說明會限定方案」區塊，`components/products/seminar-offer-panel.tsx`）。測試 `pnpm --filter @workspace/api-server run test:seminar-offer`，含資料庫的在 `lib/courseBundleCommerce.integration.test.ts`。

**學員後台簡易版（長輩大字版）**：學員第一次進首頁或我的課程時選「大字簡易版」或「進階版」，之後在「我的」隨時能換；管理員與子管理員一律是進階版。選擇與字級只存在瀏覽器（localStorage `portal-view:<userId>`，`student-portal/src/lib/easy-mode.ts`），換裝置要再選一次，沒有資料表也沒有新 API。`App.tsx` 的 `ProtectedRoute` 決定用哪個外框：簡易版是 `components/easy/easy-shell.tsx`（三個大分頁），首頁、課程、上課頁、我的、上課日期（`/class-dates`）、問老師（`/ask`）有專用畫面（`pages/easy/`），其他頁沿用原本的頁面，靠 `html[data-easy]` 放大根字級（`index.css`）。根字級由 `hooks/use-easy-text.ts` 量出手機實際顯示的字級後設定：有些手機（尤其 LINE 等 App 內建瀏覽器）會把系統大字再乘上去，所以不能改回固定百分比。新增學員頁面時用 rem 或 Tailwind 字級，不要寫死像素，簡易版才會跟著放大。測試 `pnpm --filter @workspace/student-portal run test:easy-mode`。

**梯次課堂重播**：梯次管理每個梯次有「課堂重播」，管理員或子管理員貼上 Vimeo 連結（網站不存影片檔），一個梯次可放多支、可排序、可隱藏。資料表 `cohort_replays`（在 `lib/db/src/schema/cohorts.ts`，遷移 `lib/db/drizzle/0048_cohort_replays.sql`）。後端 `routes/cohortReplays.ts`、`lib/cohortReplays.ts`：後台 `/api/admin/cohorts/:id/replays`、`/api/admin/cohort-replays/:replayId`；學員 `GET /api/cohort-replays/me` 只回傳「報名已確認、且不在待人工確認」的梯次中沒被隱藏的影片，換班後跟著新梯次，取消、逾期、未付款的拿不到連結。前端：後台 `components/cohorts/cohort-replays-admin.tsx`；學員 `pages/cohort-replays.tsx`（`/cohort-replays/:cohortId`），入口 `components/cohorts/cohort-replay-links.tsx` 放在單元頁的課程單元列表下方、課程頁，以及「選課與報名」的報名成功卡片。測試 `pnpm --filter @workspace/api-server run test:cohort-replays`。

**課程報名方式（直接購買／說明會）**：後台課程工作區「銷售方案」分頁的「報名方式」，管理員可把一門課的銷售頁從購買按鈕改成「免費報名說明會」，並貼上這門課自己的 SellCase 直播間連結（每門課各一間，跟主理人／創業家那一場分開）。資料表 `course_seminars`（`lib/db/src/schema/course-seminars.ts`，遷移 `lib/db/drizzle/0049_course_seminars.sql`），沒有資料列就是直接購買。後端 `routes/course-seminars.ts`、`lib/courseSeminar.ts`：公開 `GET /api/course-seminars/:slug`，後台 `GET|PUT /api/admin/course-seminars/:slug`（只限管理員）。報名完成的核對沿用 `routes/sellcase-handoff.ts`，流程代號 `course:<課程代碼>`，直播間一律由伺服器查設定比對。前端：後台 `components/courses/course-seminar-setting.tsx`；對外站 `lib/courseSeminar.ts`、感謝頁 `/seminar-thanks/:slug`（共用 `pages/PhysicalClassesThanks.tsx`）。目前只有幼幼班頁（`pages/AiStarter.tsx`）接上；要讓別的課程頁也能切換，把代碼加進 `SEMINAR_PAGE_SLUGS` 並在該頁接 `useCourseSeminar`。測試 `pnpm --filter @workspace/api-server run test:course-seminar`。

**Meta 廣告追蹤（2026-12-16）**：Pixel 在 `seminar-landing/index.html`（載入時送 PageView）。付款成功頁 `CheckoutSuccess.tsx` 的 Purchase 走 `lib/purchasePixel.ts`：金額一律是「元」、`eventID` 與 `order_id` 都是訂單編號、同一訂單在同一瀏覽器只送一次（localStorage）。`purchases.amount` 存的是「元 × 100」，綠界／藍新的 `purchase-info` 由後端 `lib/landingPurchaseInfo.ts` 換回元（資料庫單位不動）。實體班／組合包的 Purchase 在 `PhysicalClassStatus.tsx`（`lib/staffPixel.ts`，金額本來就是元）。AI 創業家與 AI 超級員工共用同一場 SellCase 直播間（交接流程代號 `staff`）；AI 創業家報名完成落在 `/physical-classes/thanks/vibecoding`（網址需含 `/physical-classes/thanks`，Meta 自訂轉換 1479981350706465 靠這段比對），顯示 AI 創業家內容、CompleteRegistration 用 `vibecoding`；舊的 `/thank-you` 保留。廣告來源：`lib/adAttribution.ts` 進站記 utm_*／fbclid（第一次來源 localStorage 90 天＋本次造訪 sessionStorage），報名時帶進 SellCase 網址與交接 API；後端 `lib/handoffAttribution.ts` 清洗後存進 `sellcase_handoffs` 的 `utm_*`、`fbclid`、`fbc`、`fbp`（遷移 `lib/db/drizzle/0051_sellcase_handoff_attribution.sql`，欄位不存在時只略過、不影響報名）。測試 `pnpm --filter @workspace/api-server run test:meta-tracking`、`seminar-landing/tests/meta-tracking.browser.test.mjs`。**一筆報名只計一次**：SellCase 報名完成後會先在 iframe 裡載入感謝頁，再由外層整頁跳到同一個感謝網址。`index.html` 偵測到「在 iframe 內（讀 `window.top` 丟錯也算）且是感謝頁」時，完全不初始化 Pixel，也不載入 GA4（gtag.js、`gtag('config')`）與 GTM 容器，`window.gtag` 只留一個什麼都不送的空函式；`PhysicalClassesThanks.tsx` 在 iframe 內也不送 GA4 sign_up，只通知外層。PageView、CompleteRegistration、sign_up、GA4 page_view 都只在最上層送一次。外層查交接結果時，網路錯誤或 5xx 會重試，最多 3 次（`lib/handoffResultCheck.ts`）；4xx 或網路研討會不符就直接放棄，不重試。測試 `seminar-landing/tests/pixel-frame-guard.test.mjs`（node）、`seminar-landing/tests/pixel-dedupe.browser.test.mjs`。

**給 AI／搜尋引擎讀的頁面文字（2026-12-25）**：公開站是 SPA，不跑 JavaScript 的 AI 只看得到空白頁。`seminar-landing/vite.config.ts` 的 `writeReadablePages` 在 build 最後把 `src/entry-prerender.tsx` 列出的頁面各渲染一次，用 `prerenderText.ts` 去掉樣式，放進該頁 `index.html` 的 `#root`；瀏覽器在畫面出現前就把它藏起來，React 啟動後取代，訪客看到的畫面不變。文字直接來自頁面元件，不用另外維護。價格、名額、開課日期、倒數、報名人數等即時資料刻意不放（元件裡用 `!import.meta.env.SSR` 包起來），否則會停在上次發布的樣子。某頁渲染失敗只會維持原本的空殼，不會擋發布。新增公開頁時：加 `ROUTE_META`、`artifact.toml` rewrite、`src/entry-prerender.tsx`、`public/sitemap.xml`、`public/llms.txt`。測試 `seminar-landing/tests/prerender-text.test.mjs`（node）。

**訂單的 AI 推薦來源（2026-12-25）**：從 ChatGPT、Gemini、Perplexity、Copilot、Claude、Grok 點進來的訪客記在瀏覽器 30 天（`seminar-landing/src/lib/aiReferral.ts`，之後若從廣告進來就改算廣告），結帳時在原本的來源前面加 `ai_<助理>|`。後台「損益管理」的「銷售頁來源成交」顯示成「AI 推薦（ChatGPT）」（`api-server/src/lib/aiReferralSource.ts`、`financeReports.ts`）；資料表沒有改。只是統計，不影響價格或權限。單買線上課走 Stripe 刷卡、綠界分期，以及 AI 員工包，後端本來就不記來源，所以還算不到。測試 `pnpm --filter @workspace/api-server run test:ai-referral`。

**幼幼班實體說明會感謝頁（2026-12-18）**：`/seminar-thanks/ai-starter-kids`（有無結尾斜線都可，`pages/AiStarterKidsThanks.tsx`，路由排在 `/seminar-thanks/:slug` 前面）。幼幼班實體場走 SellCase 系列活動（`EventSeriesSignup`），沒有交接碼，所以這頁不向伺服器核對、不顯示個資，跟 `/seminar-thanks/ai-starter`（線上說明會，要核對交接）是兩回事。PageView 由 `index.html` 送；CompleteRegistration 由 `lib/aiStarterKidsPixel.ts` 送（`content_ids: ["ai-starter-kids"]`，只在最上層視窗、同一次載入只送一次、不寫 localStorage，重新整理會再送一次方便驗證）。在 iframe 內不送事件，改把最上層視窗導到同一個網址。SellCase 那邊的 successUrl 由廣告投放專員設定，不在這個 repo。測試 `seminar-landing/tests/ai-starter-kids-thanks.test.mjs`（node）。

## 三、管理後台（最需要注意）

- 後端 **`routes/admin.ts` 約 7,000 行**，幾乎所有 `/api/admin/*` 都在這一個檔案。改後台功能時用搜尋找路徑，不要整檔讀。主要區塊（依路由數）：
  `finance`（18）、`users`（17）、`lessons`（11）、`knowledge-base`（8）、`orders`（7）、`all-tools`、`purchases`、`announcements`、`showcase-websites`、`resources`、`custom-tools`、`invoices`、`consultations`、其餘零星。
- 其他後台 API 已拆在獨立檔：`admin-integrations.ts`、`admin-promo-codes.ts`、`newsletter.ts`、`referral.ts`。
- 電子報收件對象有兩種：訂閱者標籤（`target_tags`），或課程學員（`newsletter_campaigns.target_course_ids`，名單由 `lib/newsletterCourseAudience.ts` 在寄出當下依課程擁有權計算，排除已退訂者，不會把學員加進訂閱者名單）。
- 前端後台頁：`artifacts/student-portal/src/pages/admin/admin-<功能>.tsx`，一頁對一個功能。
- **新建課後台（試用，只給 admin）**：`/student-portal/student-new`（只打 `/student-new` 會由 `seminar-landing` 轉過去），課程和單元在同一頁管理，跟舊課程中心用同一份資料和 API。頁面 `pages/student-new.tsx`、元件 `components/student-new/`、規則 `lib/student-new.ts`。不在 `/admin` 底下，所以權限靠 `lib/admin-nav.ts` 的登記（`App.tsx`、`sidebar-layout.tsx` 都照它擋）。刪除單元走 `DELETE /admin/lessons/:id?onlyIfUnused=1`：有學員進度、作業或權限用到就拒絕，刪完補齊編號（`lib/lessonUsage.ts`）；舊後台不帶參數，行為沒變。
- 將來若要拆 `admin.ts`，照上面的區塊一次拆一塊成 `routes/admin/<區塊>.ts`，先拆 `finance`、`users`。

## 四、改東西前要知道的

- **自動產生的檔案不要手改**：`lib/api-zod/src/generated/`、`lib/api-client-react/src/generated/`。
- **金鑰放 Replit Secrets，不要寫進 `.replit` 或任何檔案。** 程式需要的環境變數清單見 `replit.md`。
- 金流、發票、點數扣款都有冪等與簽章驗證，改之前先讀 `replit.md` 對應段落與 `docs/` 裡的合約文件。
- 型別檢查一律從根目錄跑 `pnpm run typecheck`。
- `.agents/memory/` 有 60 多份過去的經驗筆記，檔名就是主題，碰到相關功能先看。

## AI 圖片工具的出圖來源

學員後台的五個圖片工具（`routes/ark-images.ts`）有兩條路，由 Replit Secret `IMAGE_PROVIDER` 決定：

- `cmai`：交給公司自己的 AI 創意工坊（對外 API，`lib/cmaiPartner.ts`）。每張 5 積分。送出後回 `202`，頁面再查 `GET /api/ark/images/:generationId`；結案與退款只在 `lib/cmaiImageJobs.ts` 的 `close()` 發生一次。需要 `CMAI_PARTNER_URL`、`CMAI_PARTNER_TOKEN`；`CMAI_IMAGE_WATERMARK=true` 會加浮水印。
- 其他值或未設定：維持原本直接呼叫 BytePlus 的做法，每張 3 積分。

影片工具（`routes/ark-videos.ts`）沒有改，仍走原本的路。價格由 `GET /api/ark/images/config` 提供給頁面，頁面不自己寫死。

幼幼班頁「免費實體講座時間」使用 `GET /api/public/starter-calendar`（`routes/cohorts.ts`、`lib/starterCalendar.ts`），唯讀指定 Google 日曆，按需快取 5 分鐘，報名交由 SellCase；學院首頁的付費梯次仍從 `class-calendar` 讀取。
