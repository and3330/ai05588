# 課程販售盤點（2026-10-30，修改前）

## 統一價格管理更新（2026-10-31，優先於下方歷次紀錄）

- 後台入口：/student-portal/admin/products#commerce-pricing。創業家完整版、入門版、主理人同價兩形式、兩種舊生價、年度直播、合購價格及上架開關皆在此管理。舊售價表單改為導引，避免重複維護。
- 價格來源：現有 product_plans；合購售價／開關／舊生價能否併券放 commerce_settings 的 catalog_pricing。未設定合購時不開放，沒有硬碼售價備援。
- 新 API：GET /api/commerce-pricing、GET/PUT /api/admin/commerce-pricing。管理員儲存採版本比對及交易；同價兩形式同步寫入，未改舊訂單。
- 優惠：既有後台 /student-portal/admin/promo-codes。新增主理人合購可選適用代碼；創業家 seminar 與 vibecoding-single 視為同一適用範圍。好友推薦積分仍是獨立獎勵，不當作現金折價。
- 主理人／合購前台新增優惠碼試算，未套用的輸入會先驗證並要求確認再付款，不默默以原價收款。主理人自動舊生價保留，預設不可與券疊加；可在中央設定改為允許。
- 保存內容權限設定不再建立／重設年度直播價格、上架狀態。內容開放與商品上架仍是不同意義的開關。
- 本次金額未再調整：8888、入門3600、主理人12800、合購16800、年度直播3600；主理人舊生實體8000／直播6888。
- 13項後端測試、三個專案型別與建置通過。390/1280後台儲存與優惠碼瀏覽器測試使用mock API；未用真實管理員帳號操作，未做金流商實際扣款。舊的 staff-package.browser.test.mjs 尚沿用三方案改版前步驟；本次以新版 staff-bundle 與 staff-coupon 測試驗證。
- 未發布，未修改正式資料。正式環境需先核對所需商品SKU及中央設定；發布不會將開發商品資料直接同步。

## 最新規格（本段優先於下方歷次盤點）

開發環境已啟用；未發布、正式資料庫未同步、未刪除既有商品或修改舊訂單。

| 方案 | 識別碼 | 現況 |
|---|---|---|
| 創業家完整版 | seminar / vibecoding-single | 8888，完整課程含每月直播，其他贈品不變 |
| 創業家入門版 | vibecoding-starter-six | 3600，限定課程內 lesson_number 1–6 的六堂錄播 |
| 主理人直播 | ai-staff-package-live-standard | 新生12800／舊生6888 |
| 主理人實體 | ai-staff-package-physical | 新生12800／舊生8000 |
| 舊直播 | ai-staff-package-live | 原9800設定保留，停用 |
| 合購直播／實體 | entrepreneur-staff-live / entrepreneur-staff-physical | 兩者16800，上架；單買21688，省4888 |

- 合購設定：artifacts/api-server/src/lib/staffBundleOffers.ts 的 priceTwd、enabled。贈年度每月直播，依既有 timed snapshot 與原始付款訂單履約。
- 必勾條款：artifacts/api-server/src/lib/staffAttendancePolicy.ts。修改文字會自動產生新版本；前台需提交 attendanceConsent=true 與相同版本，伺服器才接受主理人套餐結帳。
- 同意紀錄含原文、版本、時間、userId、IP，存在 course_bundles.checkout_data、orders.note；立即選班及後續選班的 cohort_registrations.checkout_data 亦保存。
- 入門版：現有後台「課程權限等級」starter-six＋產品方案對應。僅新增這個方案與權限，不修改完整版。首次建立限定實際課程1–6的lesson IDs；付款時快照，禁止權限設定遺失時自動變成完整版。
- 入門付款入口：/course/vibecoding/checkout?plan=vibecoding-starter-six；不列入三欄主方案、不替換現有免費說明會報名按鈕。
- 三欄選購入口：/physical-classes/register?courseSlug=ai-staff-gorkbot；創業家轉至/checkout，主理人／合購在本頁選上課形式及付款。
- 只以現有梯次 remainingSeats 顯示實體名額，不新增顧問／素材贈品、不創造名額數字。

本次已分別唯讀查詢開發與正式資料庫。無刪除商品、方案、訂單；正式資料未修改。

## 現況

- courses 為教學內容，products 為商品，product_plans 為多方案 SKU；方案提供價格、授課方式、舊生價與課程授權。
- 一般商品支援多課授權，例如 ai-video-startup（影音＋創業家）NT$9,980。
- course_bundles 支援最多兩項、伺服器計價、雙課優惠設定、服務加購與付款快照；金流完成後以快照履約。
- 主理人套裝已包含主理人及創業家錄播一年、一張相應授課方式的選課券。每月直播另購 NT$3,600／年。
- 主理人舊生資格取既有學員紀錄（管理員亦算），不只限同堂課。舊生價格本次不改。
- 一般雙課折扣不能直接套用主理人套餐，主理人亦不接受優惠碼疊加。
- 創業家另有 seminar 舊入口，依倒數狀態使用 NT$6,888／9,800，不能視為所有方案統一 NT$6,888。

| 環境 | 商品／方案 | 修改前新生價 | 舊生價 |
|---|---|---:|---:|
| 正式 | 創業家 vibe-01 / vibe02 / vibe03 / vib03 | 3,280 / 6,888 / 9,888 / 16,800 | 未另設 |
| 開發 | 創業家 vibecoding-single / v02 | 7,980 / 16,800 | 未另設 |
| 正式 | 主理人實體 | 19,800 | 8,000 |
| 開發 | 主理人實體 | 16,800 | 8,000 |
| 正式及開發 | 主理人直播 | 13,800 | 6,888 |
| 正式及開發 | 每月直播年度加購 | 3,600 | — |

以上為首次盤點紀錄；後續更新如下，不重算歷史訂單。

## 本次設定

- 開發主理人實體新生價改 NT$12,800，直播新生價改 NT$9,800。正式資料須另經確認調整；發布程式不等於同步商品資料。
- 新合購採既有主理人雙課錄播＋授課選課券，加贈每月直播一年，避免重複發放創業家權益。
- 設定檔：artifacts/api-server/src/lib/staffBundleOffers.ts，STAFF_BUNDLE_OFFERS 的 physical / live。
- priceTwd 現設 17800，enabled 預設 false；有效範圍為整數 16800–17800，且 enabled=true 才可顯示與結帳。仍需對應主理人及每月直播方案啟用。
- 前台 /physical-classes/register?courseSlug=ai-staff-gorkbot 顯示合購勾選項；贈品不額外收費、不可疊加優惠碼。
- 合購價格為統一總價，不改動既有單買學員價。金額由後端設定決定，不信任客戶端傳價。
- 訂單記錄合購識別、當時總價及錄播／年度直播權益快照；後續改設定不改已建立訂單。

## 使用者後續確認：創業家新客 NT$8,888

- 新客標準入口 seminar／未指定方案的台幣直接購買：伺服器五種金流統一 8888，前台 /checkout、/vsl、/buy 與台幣定價區同步。
- 開發標準 SKU vibecoding-single 改為 8888；保證班 v02（16800）、影音合購 ai-video-startup（9980）、海外美元方案皆不變。
- 不更動既有已建立訂單、付款意圖、購買紀錄；優惠碼仍依原規則另外折抵。
- 主理人 physical 新生 12800／舊生 8000，live 新生 9800／舊生 6888。
- 合購識別 entrepreneur-staff-physical 與 entrepreneur-staff-live 分開設定，目前均為 17800、enabled=false；月直播為合購贈品，不加價。
- 主理人實體方案無既有額外服務綁定；只列「實體現場」差異，未移用其他商品顧問或素材贈品。
- 正式資料庫未修改。正式標準 SKU vibe02 原為 6888，正式主理人實體／直播新生原為 19800／13800。上線時須在正式後台更新這三筆價格，不可假設發布會同步開發資料。

## 最新更正：線上、實體新生同價 NT$12,800

本段取代上述主理人直播 9800 的設定說明。

- 舊 SKU ai-staff-package-live 保留 price=9800，is_active=false，不再接受新訂單；舊訂單照原價快照履約。
- 新直播 SKU ai-staff-package-live-standard：新生 12800，舊生 6888（沿用舊生設定）。
- 實體 SKU ai-staff-package-physical：新生 12800，舊生 8000，不變。
- 合購 entrepreneur-staff-live／entrepreneur-staff-physical 仍各 17800、未上架；直播合購改對應新直播 SKU。
- 創業家標準價 8888，保留完整課程權限（含每月直播），不修改其他贈品。合購的年度直播權益是單獨贈品快照，不取代創業家既有權益。
- 旗艦／實體版只標示「實體現場」；未額外新增顧問、模板權限。
- 正式環境尚未執行資料更新。發布前須建立新直播 SKU、停用舊直播 SKU，並同步正式創業家與實體新生售價；不能只發布程式。
